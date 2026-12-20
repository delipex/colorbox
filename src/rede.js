// Rede: mostra quem está online e transmite os passos em tempo real (Supabase Realtime).
// Presence = quem está no mapa e onde parou. Broadcast = cada passo dado.

function criarRede(sb, userId, personagem) {
  const jogadores = new Map(); // id → { nome, classe, x, y, zona, nivel, cor, aparencia, vistoEm }
  const ouvintes = { entrou: null, saiu: null, passo: null, atualizou: null, chat: null, online: null, dupla: null };
  let meusDados = { nome: personagem.nome, classe: personagem.classe, nivel: personagem.nivel || 1, x: personagem.x ?? 42, y: personagem.y ?? 42, zona: personagem.zona || 'clareira', aparencia: (typeof VISUAL !== 'undefined' && VISUAL.aparenciaDe(personagem)) || personagem.aparencia || null,
    cor: typeof VISUAL !== 'undefined' ? VISUAL.corPrincipal(personagem) : 'neutro' };
  let timerSalvar = null;
  let timerPresenca = null;
  let ultimoPassoMs = 0;
  let conectado = false;
  let dupla = null; // { id, nome, zona, sementeDungeon }

  const canal = sb.channel('mundo', {
    config: { presence: { key: userId }, broadcast: { self: false } },
  });

  const emitirOnline = () => {
    const lista = [{ id: userId, ...meusDados, eu: true }];
    for (const [id, d] of jogadores) lista.push({ id, ...d, eu: false });
    ouvintes.online?.(lista);
  };
  const registrarOutro = (id, dados) => {
    if (!id || id === userId || !dados) return;
    const novo = { ...dados, vistoEm: Date.now() };
    if (!jogadores.has(id)) {
      jogadores.set(id, novo);
      ouvintes.entrou?.(id, novo);
    } else {
      jogadores.set(id, novo);
      ouvintes.atualizou?.(id, novo);
    }
    emitirOnline();
  };
  const anunciarPresenca = (pedirResposta = false) => {
    if (!conectado) return;
    try { canal.send({ type: 'broadcast', event: 'presenca', payload: { id: userId, dados: meusDados, pedir: !!pedirResposta } }); } catch (_) {}
  };
  const trackSeguro = () => {
    if (!conectado) return;
    try { canal.track(meusDados); } catch (_) { /* reconecta no próximo sync */ }
    anunciarPresenca(false);
  };

  canal.on('presence', { event: 'sync' }, () => {
    const estado = canal.presenceState();
    const online = new Set();
    for (const [id, lista] of Object.entries(estado)) {
      if (id === userId || !lista.length) continue;
      online.add(id);
      registrarOutro(id, lista[lista.length - 1]);
    }
    const agora = Date.now();
    for (const [id, d] of [...jogadores.entries()]) {
      if (!online.has(id) && (!d.vistoEm || agora - d.vistoEm > 35000)) {
        jogadores.delete(id);
        if (dupla && dupla.id === id) { dupla = null; ouvintes.dupla?.({ tipo: 'saiu' }); }
        ouvintes.saiu?.(id);
      }
    }
    emitirOnline();
  });

  canal.on('broadcast', { event: 'presenca' }, ({ payload }) => {
    if (!payload || payload.id === userId || !payload.dados) return;
    registrarOutro(payload.id, payload.dados);
    if (payload.pedir) anunciarPresenca(false);
  });

  canal.on('broadcast', { event: 'dupla' }, ({ payload }) => {
    if (!payload || payload.de === userId) return;
    if (payload.para && payload.para !== userId) return;
    if (payload.tipo === 'aceite') dupla = { id: payload.de, nome: payload.nome || 'Parceiro', zona: payload.zona || 'clareira', sementeDungeon: payload.sementeDungeon || 0 };
    else if (payload.tipo === 'sair') { if (dupla && dupla.id === payload.de) dupla = null; }
    else if (payload.tipo === 'dungeon' && dupla && dupla.id === payload.de) {
      dupla = { ...dupla, zona: payload.zona, sementeDungeon: payload.sementeDungeon };
    }
    ouvintes.dupla?.(payload);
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
      anunciarPresenca(true);
      clearInterval(timerPresenca);
      timerPresenca = setInterval(() => anunciarPresenca(false), 15000);
      emitirOnline();
    } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
      conectado = false;
      clearInterval(timerPresenca);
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
    duplaAtual() { return dupla; },
    convidarDupla(paraId) {
      if (!paraId || paraId === userId) return;
      canal.send({ type: 'broadcast', event: 'dupla', payload: { tipo: 'convite', de: userId, para: paraId, nome: meusDados.nome, nivel: meusDados.nivel, zona: meusDados.zona } });
    },
    aceitarDupla(deId, nome) {
      dupla = { id: deId, nome: nome || 'Parceiro', zona: meusDados.zona, sementeDungeon: 0 };
      canal.send({ type: 'broadcast', event: 'dupla', payload: { tipo: 'aceite', de: userId, para: deId, nome: meusDados.nome, zona: meusDados.zona } });
      ouvintes.dupla?.({ tipo: 'atualizou', dupla });
    },
    sairDupla() {
      if (!dupla) return;
      const para = dupla.id;
      dupla = null;
      canal.send({ type: 'broadcast', event: 'dupla', payload: { tipo: 'sair', de: userId, para, nome: meusDados.nome } });
      ouvintes.dupla?.({ tipo: 'atualizou', dupla: null });
    },
    enviarDuplaDungeon(zona, sementeDungeon) {
      if (!dupla) return;
      dupla = { ...dupla, zona, sementeDungeon };
      canal.send({ type: 'broadcast', event: 'dupla', payload: { tipo: 'dungeon', de: userId, para: dupla.id, nome: meusDados.nome, zona, sementeDungeon } });
    },
    async sair() {
      clearTimeout(timerSalvar);
      clearInterval(timerPresenca);
      if (dupla) this.sairDupla();
      await sb.from('personagens').update({ x: meusDados.x, y: meusDados.y, zona: meusDados.zona }).eq('id', personagem.id);
      await canal.untrack();
      await sb.removeChannel(canal);
    },
  };
}
