// Rede: mostra quem está online e transmite os passos em tempo real (Supabase Realtime).
// Presence = quem está no mapa e onde parou. Broadcast = cada passo dado.

function criarRede(sb, userId, personagem) {
  const jogadores = new Map(); // id → { nome, classe, x, y }
  const ouvintes = { entrou: null, saiu: null, passo: null, atualizou: null };
  let meusDados = { nome: personagem.nome, classe: personagem.classe, nivel: personagem.nivel || 1, x: personagem.x, y: personagem.y,
    cor: typeof VISUAL !== 'undefined' ? VISUAL.corPrincipal(personagem) : 'neutro' };
  let timerSalvar = null;

  const canal = sb.channel('mundo', {
    config: { presence: { key: userId }, broadcast: { self: false } },
  });

  canal.on('presence', { event: 'sync' }, () => {
    const estado = canal.presenceState();
    const online = new Set();
    for (const [id, lista] of Object.entries(estado)) {
      if (id === userId || !lista.length) continue;
      online.add(id);
      const dados = lista[lista.length - 1];
      if (!jogadores.has(id)) {
        jogadores.set(id, dados);
        ouvintes.entrou?.(id, dados);
      } else {
        jogadores.set(id, dados);
        ouvintes.atualizou?.(id, dados);
      }
    }
    for (const id of [...jogadores.keys()]) {
      if (!online.has(id)) {
        jogadores.delete(id);
        ouvintes.saiu?.(id);
      }
    }
  });

  canal.on('broadcast', { event: 'passo' }, ({ payload }) => {
    if (!payload || payload.id === userId) return;
    ouvintes.passo?.(payload.id, payload.x, payload.y);
  });

  canal.subscribe(async (status) => {
    if (status === 'SUBSCRIBED') await canal.track(meusDados);
  });

  return {
    sb,
    userId,
    on(evento, fn) {
      ouvintes[evento] = fn;
      // Quem já estava online antes da cena ficar pronta
      if (evento === 'entrou') for (const [id, d] of jogadores) fn(id, d);
    },
    enviarPasso(x, y) {
      meusDados = { ...meusDados, x, y };
      canal.send({ type: 'broadcast', event: 'passo', payload: { id: userId, x, y } });
    },
    parou(x, y) {
      meusDados = { ...meusDados, x, y };
      canal.track(meusDados);
      clearTimeout(timerSalvar);
      timerSalvar = setTimeout(() => {
        sb.from('personagens').update({ x, y }).eq('user_id', userId).then(({ error }) => {
          if (error) console.warn('Não salvou a posição:', error.message);
        });
      }, 1200);
    },
    // O progresso é gravado pelo servidor; aqui só atualizamos o nível que os outros veem.
    atualizarNivel(nivel) {
      if (meusDados.nivel === nivel) return;
      meusDados = { ...meusDados, nivel };
      canal.track(meusDados);
    },
    // cor principal: muda o visual que os outros veem
    atualizarCor(cor) {
      if (meusDados.cor === cor) return;
      meusDados = { ...meusDados, cor };
      canal.track(meusDados);
    },
    async sair() {
      clearTimeout(timerSalvar);
      await sb.from('personagens').update({ x: meusDados.x, y: meusDados.y }).eq('user_id', userId);
      await canal.untrack();
      await sb.removeChannel(canal);
    },
  };
}
