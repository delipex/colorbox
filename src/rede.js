// Rede: mostra quem está online e transmite os passos em tempo real (Supabase Realtime).
// Presence = quem está no mapa e onde parou. Broadcast = cada passo dado.

function criarRede(sb, userId, personagem) {
  const jogadores = new Map(); // id → { nome, classe, x, y, zona, nivel, cor, aparencia }
  const ouvintes = { entrou: null, saiu: null, passo: null, atualizou: null, chat: null, online: null };
  let meusDados = { nome: personagem.nome, classe: personagem.classe, nivel: personagem.nivel || 1, x: personagem.x ?? 42, y: personagem.y ?? 42, zona: personagem.zona || 'clareira', aparencia: (typeof VISUAL !== 'undefined' && VISUAL.aparenciaDe(personagem)) || personagem.aparencia || null,
    cor: typeof VISUAL !== 'undefined' ? VISUAL.corPrincipal(personagem) : 'neutro' };
  let timerSalvar = null;
  let ultimoPassoMs = 0;
  let conectado = false;

  const canal = sb.channel('mundo', {
    config: { presence: { key: userId }, broadcast: { self: false } },
  });

  const emitirOnline = () => {
    const lista = [{ id: userId, ...meusDados, eu: true }];
    for (const [id, d] of jogadores) lista.push({ id, ...d, eu: false });
    ouvintes.online?.(lista);
  };
  const trackSeguro = () => {
    if (!conectado) return;
    try { canal.track(meusDados); } catch (_) { /* reconecta no próximo sync */ }
  };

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
    emitirOnline();
  });

  canal.on('broadcast', { event: 'passo' }, ({ payload }) => {
    if (!payload || payload.id === userId) return;
    ouvintes.passo?.(payload.id, payload.x, payload.y, payload.zona || 'clareira');
  });

  canal.on('broadcast', { event: 'chat' }, ({ payload }) => {
    if (!payload || payload.id === userId || typeof payload.texto !== 'string') return;
    ouvintes.chat?.({ id: payload.id, nome: String(payload.nome || '?').slice(0, 16), texto: payload.texto.slice(0, 120), cor: String(payload.cor || 'neutro') });
  });

  canal.on('broadcast', { event: 'nivel' }, ({ payload }) => {
    if (!payload || payload.id === userId || !payload.nivel) return;
    const d = jogadores.get(payload.id);
    if (d) {
      const novo = { ...d, nivel: Number(payload.nivel) };
      jogadores.set(payload.id, novo);
      ouvintes.atualizou?.(payload.id, novo);
      emitirOnline();
    }
  });

  canal.subscribe(async (status) => {
    if (status === 'SUBSCRIBED') {
      conectado = true;
      await canal.track(meusDados);
      emitirOnline();
    } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
      conectado = false;
    }
  });

  return {
    sb,
    userId,
    on(evento, fn) {
      ouvintes[evento] = fn;
      // Quem já estava online antes da cena ficar pronta
      if (evento === 'entrou') for (const [id, d] of jogadores) fn(id, d);
      if (evento === 'online') emitirOnline();
    },
    onlineLista() {
      const lista = [{ id: userId, ...meusDados, eu: true }];
      for (const [id, d] of jogadores) lista.push({ id, ...d, eu: false });
      return lista;
    },
    enviarChat(texto) {
      canal.send({ type: 'broadcast', event: 'chat', payload: { id: userId, nome: meusDados.nome, cor: meusDados.cor || 'neutro', texto: String(texto).slice(0, 120) } });
    },
    enviarDestino(x, y) {
      meusDados = { ...meusDados, x, y };
      ultimoPassoMs = Date.now();
      canal.send({ type: 'broadcast', event: 'passo', payload: { id: userId, x, y, zona: meusDados.zona } });
    },
    enviarPasso(x, y) {
      meusDados = { ...meusDados, x, y };
      const agora = Date.now();
      if (agora - ultimoPassoMs < 450) return; // economiza ~80% de mensagens no Realtime Free Tier
      ultimoPassoMs = agora;
      canal.send({ type: 'broadcast', event: 'passo', payload: { id: userId, x, y, zona: meusDados.zona } });
    },
    parou(x, y) {
      meusDados = { ...meusDados, x, y };
      trackSeguro();
      clearTimeout(timerSalvar);
      timerSalvar = setTimeout(() => {
        sb.from('personagens').update({ x, y, zona: meusDados.zona }).eq('id', personagem.id).then(({ error }) => {
          if (error) console.warn('Não salvou a posição:', error.message);
        });
      }, 1200);
    },
    // O progresso é gravado pelo servidor; aqui só atualizamos o nível que os outros veem.
    atualizarNivel(nivel) {
      if (meusDados.nivel === nivel) return;
      meusDados = { ...meusDados, nivel };
      trackSeguro();
      try { canal.send({ type: 'broadcast', event: 'nivel', payload: { id: userId, nivel } }); } catch (_) {}
      emitirOnline();
    },
    // mudou de região: os outros passam a ver você lá
    mudarZona(zona, x, y) {
      meusDados = { ...meusDados, zona, x, y };
      trackSeguro();
      emitirOnline();
      sb.from('personagens').update({ x, y, zona }).eq('id', personagem.id).then(({ error }) => {
        if (error) console.warn('Não salvou a região:', error.message);
      });
    },
    // cor principal: muda o visual que os outros veem
    // aparência (arma equipada): os outros passam a ver a arma nova
    atualizarAparencia(ap) {
      if (JSON.stringify(meusDados.aparencia || null) === JSON.stringify(ap || null)) return;
      meusDados = { ...meusDados, aparencia: ap || null };
      trackSeguro();
    },
    atualizarCor(cor) {
      if (meusDados.cor === cor) return;
      meusDados = { ...meusDados, cor };
      trackSeguro();
    },
    async sair() {
      clearTimeout(timerSalvar);
      await sb.from('personagens').update({ x: meusDados.x, y: meusDados.y, zona: meusDados.zona }).eq('id', personagem.id);
      await canal.untrack();
      await sb.removeChannel(canal);
    },
  };
}
