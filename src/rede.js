// Rede: mostra quem está online e transmite os passos em tempo real (Supabase Realtime).
// Presence = quem está no mapa e onde parou. Broadcast = cada passo dado.

function criarRede(sb, userId, personagem) {
  const ZONA_PADRAO = typeof ZONA_INICIAL !== 'undefined' ? ZONA_INICIAL : 'clareira';
  const jogadores = new Map(); // id → { nome, classe, x, y, zona, nivel, cor, aparencia, vistoEm }
  const ouvintes = { entrou: null, saiu: null, passo: null, atualizou: null, chat: null, online: null, dupla: null, combate: null };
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
    if (!payload || String(payload.de) === meuId) return;
    if (payload.para && String(payload.para) !== meuId) return;
    const deId = String(payload.de);
    if (payload.tipo === 'aceite') {
      if (party.size < 3) {
        const j = jogadores.get(deId) || {};
        party.set(deId, { id: deId, nome: payload.nome || j.nome || 'Parceiro', nivel: payload.nivel || j.nivel || 1, classe: payload.classe || j.classe || 'lamina', zona: payload.zona || j.zona || 'clareira' });
        // Propaga a lista completa da Party (até 4 jogadores) para todos os membros se enxergarem
        const listaCompleta = [
          { id: meuId, nome: meusDados.nome, nivel: meusDados.nivel, classe: meusDados.classe, zona: meusDados.zona },
          ...[...party.values()],
        ];
        for (const mid of party.keys()) {
          canal.send({ type: 'broadcast', event: 'dupla', payload: { tipo: 'sync_party', de: meuId, para: mid, membros: listaCompleta } });
        }
      }
    } else if (payload.tipo === 'sync_party' && Array.isArray(payload.membros)) {
      for (const m of payload.membros) {
        const sid = String(m.id || '');
        if (!sid || sid === meuId || party.size >= 3) continue;
        const j = jogadores.get(sid) || {};
        party.set(sid, { id: sid, nome: m.nome || j.nome || 'Parceiro', nivel: m.nivel || j.nivel || 1, classe: m.classe || j.classe || 'lamina', zona: m.zona || j.zona || 'clareira' });
      }
    } else if (payload.tipo === 'sair') {
      party.delete(deId);
    } else if (payload.tipo === 'dungeon' && party.has(deId)) {
      const m = party.get(deId);
      party.set(deId, { ...m, zona: payload.zona });
    }
    ouvintes.dupla?.(payload);
  });

  canal.on('broadcast', { event: 'passo' }, ({ payload }) => {
    if (!payload || String(payload.id) === meuId) return;
    const outro=jogadores.get(String(payload.id));
    if(outro)Object.assign(outro,{x:payload.x,y:payload.y,zona:payload.zona||outro.zona,vistoEm:Date.now()});
    ouvintes.passo?.(String(payload.id), payload.x, payload.y, payload.zona || 'clareira');
  });

  canal.on('broadcast', { event: 'chat' }, ({ payload }) => {
    if (!payload || String(payload.id) === meuId || typeof payload.texto !== 'string') return;
    if (payload.canal === 'party' && !party.has(String(payload.id))) return;
    ouvintes.chat?.({
      id: String(payload.id),
      nome: String(payload.nome || '?').slice(0, 16),
      texto: payload.texto.slice(0, 120),
      cor: String(payload.cor || 'neutro'),
      canal: payload.canal === 'party' ? 'party' : 'global',
    });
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

  canal.on('broadcast', { event: 'combate' }, ({ payload }) => {
    if (!payload || String(payload.de) === meuId) return;
    if (payload.para && String(payload.para) !== meuId) return;
    ouvintes.combate?.(payload);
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
        timerPresenca = setInterval(()=>{if(!document.hidden)anunciarPresenca(false);},20000);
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
  let timerBanco = null;
  let timerPingBanco = null;
  const corDeMatizes = (matizes) => {
    if (!matizes || typeof matizes !== 'object') return 'neutro';
    let best = 'neutro', max = 0;
    for (const [k, v] of Object.entries(matizes)) {
      if ((Number(v) || 0) > max) { max = Number(v); best = k; }
    }
    return best;
  };
  const gravarPresencaBanco = () => {
    if (encerrado || !personagem?.id) return;
    sb.from('personagens')
      .update({ x: meusDados.x, y: meusDados.y, zona: meusDados.zona, visto_em: new Date().toISOString() })
      .eq('id', personagem.id)
      .then(() => {});
  };
  const sincronizarBanco = async () => {
    if (encerrado) return;
    try {
      const limite = new Date(Date.now() - 40000).toISOString();
      const { data, error } = await sb
        .from('personagens')
        .select('id, nome, classe, nivel, x, y, zona, aparencia, matizes, visto_em')
        .gt('visto_em', limite)
        .limit(40);
      if (error || !Array.isArray(data)) return;
      const vistosBanco = new Set();
      for (const row of data) {
        const sid = String(row.id || '');
        if (!sid || sid === meuId) continue;
        vistosBanco.add(sid);
        const existente = jogadores.get(sid);
        // Uma leitura atrasada do banco não deve desfazer um passo já recebido.
        if(existente && existente.vistoEm>Date.parse(row.visto_em) && Date.now()-existente.vistoEm<20000)continue;
        const dadosBanco = {
          nome: row.nome || 'Portador',
          classe: row.classe || 'lamina',
          nivel: row.nivel || 1,
          x: typeof row.x === 'number' ? row.x : 42,
          y: typeof row.y === 'number' ? row.y : 42,
          zona: row.zona || ZONA_PADRAO,
          aparencia: row.aparencia || null,
          cor: corDeMatizes(row.matizes),
        };
        if (!existente || Date.now() - (existente.vistoEm || 0) > 4000 || existente.zona !== dadosBanco.zona || existente.x !== dadosBanco.x || existente.y !== dadosBanco.y) {
          registrarOutro(sid, dadosBanco);
          if (existente && existente.zona === dadosBanco.zona && (existente.x !== dadosBanco.x || existente.y !== dadosBanco.y)) {
            ouvintes.passo?.(sid, dadosBanco.x, dadosBanco.y, dadosBanco.zona);
          }
        }
      }
      const agora = Date.now();
      for (const [id, d] of [...jogadores.entries()]) {
        if (!vistosBanco.has(id) && (!d.vistoEm || agora - d.vistoEm > 45000)) {
          jogadores.delete(id);
          if (party.has(id)) { party.delete(id); ouvintes.dupla?.({ tipo: 'saiu' }); }
          ouvintes.saiu?.(id);
          emitirOnline();
        }
      }
    } catch (_) {}
  };
  gravarPresencaBanco();
  setTimeout(sincronizarBanco, 600);
  timerPingBanco = setInterval(()=>{if(!document.hidden)gravarPresencaBanco();},16000);
  let ultimaBusca=Date.now();
  timerBanco = setInterval(()=>{
    if(document.hidden || conectado && Date.now()-ultimaBusca<29000)return;
    ultimaBusca=Date.now();
    sincronizarBanco();
  },7500);

  assinarCanal();
  const aoVisibilidade = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      gravarPresencaBanco();
      sincronizarBanco();
      if (conectado) { trackSeguro(); anunciarPresenca(true); }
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
    enviarChat(texto, canalChat = 'global') {
      canal.send({ type: 'broadcast', event: 'chat', payload: { id: meuId, nome: meusDados.nome, cor: meusDados.cor || 'neutro', texto: String(texto).slice(0, 120), canal: canalChat } });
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
        sb.from('personagens').update({ x, y, zona: meusDados.zona, visto_em: new Date().toISOString() }).eq('id', personagem.id).then(({ error }) => {
          if (error) console.warn('Não salvou a posição:', error.message);
        });
      }, 900);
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
      sb.from('personagens').update({ x, y, zona, visto_em: new Date().toISOString() }).eq('id', personagem.id).then(({ error }) => {
        if (error) console.warn('Não salvou a região:', error.message);
        sincronizarBanco();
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
      const alvo = String(paraId || '');
      if (!alvo || alvo === meuId || party.size >= 3) return;
      canal.send({ type: 'broadcast', event: 'dupla', payload: { tipo: 'convite', de: meuId, para: alvo, nome: meusDados.nome, nivel: meusDados.nivel, classe: meusDados.classe, zona: meusDados.zona } });
    },
    aceitarDupla(deId, nome, nivel = 1, classe = 'lamina') {
      const de = String(deId || '');
      if (!de || party.size >= 3) return;
      const j = jogadores.get(de) || {};
      party.set(de, { id: de, nome: nome || j.nome || 'Parceiro', nivel: nivel || j.nivel || 1, classe: classe || j.classe || 'lamina', zona: j.zona || meusDados.zona });
      canal.send({ type: 'broadcast', event: 'dupla', payload: { tipo: 'aceite', de: meuId, para: de, nome: meusDados.nome, nivel: meusDados.nivel, classe: meusDados.classe, zona: meusDados.zona } });
      ouvintes.dupla?.({ tipo: 'atualizou' });
    },
    sairDupla() {
      if (!party.size) return;
      for (const id of [...party.keys()]) {
        canal.send({ type: 'broadcast', event: 'dupla', payload: { tipo: 'sair', de: meuId, para: String(id), nome: meusDados.nome } });
      }
      party.clear();
      ouvintes.dupla?.({ tipo: 'atualizou' });
    },
    enviarDuplaDungeon(zona, sementeDungeon, faixaTier = 0) {
      if (!party.size) return;
      for (const id of party.keys()) {
        canal.send({ type: 'broadcast', event: 'dupla', payload: { tipo: 'dungeon', de: meuId, para: id, nome: meusDados.nome, zona, sementeDungeon, faixaTier } });
      }
    },
    convidarTroca(para,sala) {
      canal.send({type:'broadcast',event:'combate',payload:{tipo:'troca',de:meuId,para,sala,nome:meusDados.nome}});
    },
    convidarCombateParty(dados) {
      if (!party.size) return;
      for (const id of party.keys()) {
        canal.send({
          type: 'broadcast', event: 'combate',
          payload: {
            tipo: 'convite', de: meuId, para: id,
            nome: meusDados.nome, classe: meusDados.classe, nivel: meusDados.nivel,
            cor: meusDados.cor || 'neutro', aparencia: meusDados.aparencia || null,
            ...dados,
          },
        });
      }
    },
    enviarCombate(salaId, tipo, dados = {}) {
      if (!salaId) return;
      canal.send({
        type: 'broadcast', event: 'combate',
        payload: {
          salaId, tipo, de: meuId,
          nome: meusDados.nome, classe: meusDados.classe, nivel: meusDados.nivel,
          cor: meusDados.cor || 'neutro', aparencia: meusDados.aparencia || null,
          ...dados,
        },
      });
    },
    anunciarAgora() {
      gravarPresencaBanco();
      sincronizarBanco();
      trackSeguro();
      anunciarPresenca(true);
    },
    async sair() {
      encerrado = true;
      clearTimeout(timerSalvar);
      clearTimeout(timerReconn);
      clearInterval(timerPresenca);
      clearInterval(timerBanco);
      clearInterval(timerPingBanco);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', aoVisibilidade);
      if (party.size) this.sairDupla();
      await sb.from('personagens').update({ x: meusDados.x, y: meusDados.y, zona: meusDados.zona, visto_em: null }).eq('id', personagem.id);
      await canal.untrack();
      await sb.removeChannel(canal);
    },
  };
}
