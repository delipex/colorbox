// Rede: mostra quem está online e transmite os passos em tempo real (Supabase Realtime).
// Presence = quem está no mapa e onde parou. Broadcast = cada passo dado.

function criarRede(sb, userId, personagem) {
  const ZONA_PADRAO = typeof ZONA_INICIAL !== 'undefined' ? ZONA_INICIAL : 'clareira';
  const jogadores = new Map(); // id → { nome, classe, x, y, zona, nivel, cor, aparencia, vistoEm }
  const ouvintes = { entrou: null, saiu: null, passo: null, atualizou: null, chat: null, online: null, dupla: null };
  let meusDados = { nome: personagem.nome, classe: personagem.classe, nivel: personagem.nivel || 1, x: personagem.x ?? 42, y: personagem.y ?? 42, zona: personagem.zona || ZONA_PADRAO, aparencia: (typeof VISUAL !== 'undefined' && VISUAL.aparenciaDe(personagem)) || personagem.aparencia || null,
    cor: typeof VISUAL !== 'undefined' ? VISUAL.corPrincipal(personagem) : 'neutro' };
  let timerSalvar = null;
  let timerPresenca = null;
  let timerReconn = null;
  let ultimoPassoMs = 0;
  let conectado = false;
  let encerrado = false;
  const party = new Map(); // id → { id, nome, nivel, classe, zona } (até 3 parceiros = Party de 4)

  const canal = sb.channel('mundo', {
    config: { presence: { key: String(userId) }, broadcast: { self: false, ack: false } },
  });

  const meuId = String(userId);
  const emitirOnline = () => {
    const lista = [{ id: meuId, ...meusDados, eu: true }];
    for (const [id, d] of jogadores) lista.push({ id, ...d, eu: false });
    ouvintes.online?.(lista);
  };
  const registrarOutro = (id, dados) => {
    const sid = String(id || '');
    if (!sid || sid === meuId || !dados) return;
    const novo = { ...dados, vistoEm: Date.now() };
    if (!jogadores.has(sid)) {
      jogadores.set(sid, novo);
      ouvintes.entrou?.(sid, novo);
    } else {
      jogadores.set(sid, novo);
      ouvintes.atualizou?.(sid, novo);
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
        if (party.has(id)) { party.delete(id); ouvintes.dupla?.({ tipo: 'saiu' }); }
        ouvintes.saiu?.(id);
      }
    }
    emitirOnline();
  });

  canal.on('presence', { event: 'join' }, ({ key, newPresences }) => {
    const id = String(key || '');
    if (!id || id === String(userId) || !newPresences || !newPresences.length) return;
    registrarOutro(id, newPresences[newPresences.length - 1]);
  });

  canal.on('presence', { event: 'leave' }, ({ key }) => {
    const id = String(key || '');
    if (!id || id === String(userId)) return;
    const d = jogadores.get(id);
    if (d && Date.now() - (d.vistoEm || 0) > 12000) {
      jogadores.delete(id);
      if (party.has(id)) { party.delete(id); ouvintes.dupla?.({ tipo: 'saiu' }); }
      ouvintes.saiu?.(id);
      emitirOnline();
    }
  });

  canal.on('broadcast', { event: 'presenca' }, ({ payload }) => {
    if (!payload || String(payload.id) === String(userId) || !payload.dados) return;
    registrarOutro(String(payload.id), payload.dados);
    if (payload.pedir) anunciarPresenca(false);
  });

  canal.on('broadcast', { event: 'dupla' }, ({ payload }) => {
    if (!payload || payload.de === userId) return;
    if (payload.para && payload.para !== userId) return;
    if (payload.tipo === 'aceite') {
      if (party.size < 3) {
        const j = jogadores.get(payload.de) || {};
        party.set(payload.de, { id: payload.de, nome: payload.nome || j.nome || 'Parceiro', nivel: payload.nivel || j.nivel || 1, classe: payload.classe || j.classe || 'lamina', zona: payload.zona || j.zona || 'clareira' });
      }
    } else if (payload.tipo === 'sair') {
      party.delete(payload.de);
    } else if (payload.tipo === 'dungeon' && party.has(payload.de)) {
      const m = party.get(payload.de);
      party.set(payload.de, { ...m, zona: payload.zona });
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

  const assinarCanal = async () => {
    if (encerrado) return;
    try {
      const { data } = await sb.auth.getSession();
      if (data?.session?.access_token && sb.realtime?.setAuth) {
        sb.realtime.setAuth(data.session.access_token);
      }
    } catch (_) {}
    canal.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        conectado = true;
        clearTimeout(timerReconn);
        try { await canal.track(meusDados); } catch (_) {}
        anunciarPresenca(true);
        setTimeout(() => anunciarPresenca(true), 1500);
        setTimeout(() => anunciarPresenca(false), 4000);
        clearInterval(timerPresenca);
        timerPresenca = setInterval(() => anunciarPresenca(false), 12000);
        emitirOnline();
      } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        conectado = false;
        clearInterval(timerPresenca);
        if (!encerrado) {
          clearTimeout(timerReconn);
          timerReconn = setTimeout(() => { if (!encerrado && !conectado) assinarCanal(); }, 4000);
        }
      }
    });
  };
  assinarCanal();
  const aoVisibilidade = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible' && conectado) {
      trackSeguro();
      anunciarPresenca(true);
    }
  };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', aoVisibilidade);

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
    partyLista() {
      const res = [];
      for (const [id, m] of party) {
        const vivo = jogadores.get(id) || m;
        res.push({ id, nome: vivo.nome || m.nome, nivel: vivo.nivel || m.nivel || 1, classe: vivo.classe || m.classe || 'lamina', zona: vivo.zona || m.zona || 'clareira' });
      }
      return res;
    },
    partyTamanho(zonaAtual) {
      if (!party.size) return 1;
      let n = 1;
      for (const [id, m] of party) {
        const vivo = jogadores.get(id) || m;
        if (!zonaAtual || (vivo.zona || m.zona) === zonaAtual) n++;
      }
      return Math.min(4, n);
    },
    duplaAtual() { const l = this.partyLista(); return l.length ? l[0] : null; },
    convidarDupla(paraId) {
      if (!paraId || paraId === userId || party.size >= 3) return;
      canal.send({ type: 'broadcast', event: 'dupla', payload: { tipo: 'convite', de: userId, para: paraId, nome: meusDados.nome, nivel: meusDados.nivel, classe: meusDados.classe, zona: meusDados.zona } });
    },
    aceitarDupla(deId, nome, nivel = 1, classe = 'lamina') {
      if (party.size >= 3) return;
      const j = jogadores.get(deId) || {};
      party.set(deId, { id: deId, nome: nome || j.nome || 'Parceiro', nivel: nivel || j.nivel || 1, classe: classe || j.classe || 'lamina', zona: j.zona || meusDados.zona });
      canal.send({ type: 'broadcast', event: 'dupla', payload: { tipo: 'aceite', de: userId, para: deId, nome: meusDados.nome, nivel: meusDados.nivel, classe: meusDados.classe, zona: meusDados.zona } });
      ouvintes.dupla?.({ tipo: 'atualizou' });
    },
    sairDupla() {
      if (!party.size) return;
      for (const id of [...party.keys()]) {
        canal.send({ type: 'broadcast', event: 'dupla', payload: { tipo: 'sair', de: userId, para: id, nome: meusDados.nome } });
      }
      party.clear();
      ouvintes.dupla?.({ tipo: 'atualizou' });
    },
    enviarDuplaDungeon(zona, sementeDungeon, faixaTier = 0) {
      if (!party.size) return;
      for (const id of party.keys()) {
        canal.send({ type: 'broadcast', event: 'dupla', payload: { tipo: 'dungeon', de: userId, para: id, nome: meusDados.nome, zona, sementeDungeon, faixaTier } });
      }
    },
    anunciarAgora() {
      trackSeguro();
      anunciarPresenca(true);
    },
    async sair() {
      encerrado = true;
      clearTimeout(timerSalvar);
      clearTimeout(timerReconn);
      clearInterval(timerPresenca);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', aoVisibilidade);
      if (party.size) this.sairDupla();
      await sb.from('personagens').update({ x: meusDados.x, y: meusDados.y, zona: meusDados.zona }).eq('id', personagem.id);
      await canal.untrack();
      await sb.removeChannel(canal);
    },
  };
}
