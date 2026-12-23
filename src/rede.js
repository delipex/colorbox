/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// Rede: mostra quem está online e transmite os passos em tempo real (Supabase Realtime).
// Presence = quem está no mapa e onde parou. Broadcast = cada passo dado.

// O que chega de outro jogador é texto dele: sai qualquer caractere que viraria código na página.
function semCodigo(v, fundo = 0) {
  if (typeof v === 'string') return v.replace(/[<>&"'`]/g, '').slice(0, 400);
  if (!v || typeof v !== 'object') return v;
  if (fundo > 8) return null;
  if (Array.isArray(v)) return v.slice(0, 200).map((x) => semCodigo(x, fundo + 1));
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [semCodigo(k), semCodigo(x, fundo + 1)]));
}

function criarRede(sb, userId, personagem, posse = null) { // posse: { sessao, ids } desta entrada
  const ZONA_PADRAO = typeof ZONA_INICIAL !== 'undefined' ? ZONA_INICIAL : 'clareira';
  const jogadores = new Map(); // id → { nome, classe, x, y, zona, nivel, cor, aparencia, vistoEm }
  const ouvintes = { entrou: null, saiu: null, passo: null, atualizou: null, chat: null, online: null, dupla: null, combate: null };
  let meusDados = { nome: personagem.nome, classe: personagem.classe, nivel: personagem.nivel || 1, x: personagem.x ?? 42, y: personagem.y ?? 42, zona: personagem.zona || ZONA_PADRAO, aparencia: (typeof VISUAL !== 'undefined' && VISUAL.aparenciaDe(personagem)) || personagem.aparencia || null,
    cor: typeof VISUAL !== 'undefined' ? VISUAL.corPrincipal(personagem) : 'neutro' };
  let timerSalvar = null;
  let timerPresenca = null;
  const saidas = new Map();
  let ultimoPassoMs = 0;
  let conectado = false;
  let encerrado = false;
  const party = new Map(); // id → { id, nome, nivel, classe, zona, ausente } (até 3 parceiros = Party de 4)
  // O grupo fica guardado neste aparelho: recarregar a página ou perder a internet não desfaz a Party.
  // Quem some continua como "ausente" por 10 minutos e volta sozinho.
  const AUSENTE_MS = 600000, chaveParty = 'kromatike_party_' + userId, ausencias = new Map();
  const guardarParty = () => {
    try {
      if (party.size) localStorage.setItem(chaveParty, JSON.stringify({ em: Date.now(), membros: [...party.values()].map(({ ausente, ...m }) => m) }));
      else localStorage.removeItem(chaveParty);
    } catch (_) { /* sem armazenamento */ }
  };
  const tirarDaParty = (id) => { clearTimeout(ausencias.get(id)); ausencias.delete(id); const tinha = party.delete(id); if (tinha) guardarParty(); return tinha; };
  const ausentar = (id, avisar = true) => {
    const m = party.get(id);
    if (!m || m.ausente) return;
    m.ausente = true;
    ausencias.set(id, setTimeout(() => { if (tirarDaParty(id)) ouvintes.dupla?.({ tipo: 'saiu', nome: m.nome }); }, AUSENTE_MS));
    if (avisar) ouvintes.dupla?.({ tipo: 'ausente', nome: m.nome });
  };
  const presente = (id) => {
    const m = party.get(id);
    if (!m?.ausente) return;
    clearTimeout(ausencias.get(id)); ausencias.delete(id);
    m.ausente = false;
    ouvintes.dupla?.({ tipo: 'voltou', de: id, nome: m.nome });
  };
  try {
    const g = JSON.parse(localStorage.getItem(chaveParty) || 'null');
    if (g && Date.now() - g.em < AUSENTE_MS) for (const m of (g.membros || []).slice(0, 3)) if (m?.id && String(m.id) !== String(userId)) { party.set(String(m.id), { ...m, id: String(m.id) }); ausentar(String(m.id), false); }
  } catch (_) { /* guardado inválido */ }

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
    const sid = semCodigo(String(id || ''));
    if (!sid || sid === meuId || !dados) return;
    const novo = { ...semCodigo(dados), vistoEm: Date.now() };
    if(party.has(sid)) { Object.assign(party.get(sid),{zona:novo.zona,nivel:novo.nivel}); setTimeout(()=>presente(sid),0); }
    if (!jogadores.has(sid)) {
      jogadores.set(sid, novo);
      ouvintes.entrou?.(sid, novo);
    } else {
      jogadores.set(sid, novo);
      ouvintes.atualizou?.(sid, novo);
    }
    emitirOnline();
  };
  let mapaCanal, prontoMapa=false, timerPasso, ultimoEnviado='', contador=Date.now();
  const referencias=new Map();
  const trackSeguro=()=>{
    clearTimeout(timerPresenca);
    timerPresenca=setTimeout(()=>{
      if(conectado&&!encerrado) canal.track({...meusDados,seq:++contador}).catch(()=>{});
    },220);
  };
  function presenca(id,d) {
    clearTimeout(saidas.get(id));saidas.delete(id);
    const ref=d.presence_ref||d.seq;
    if(jogadores.has(id)&&ref!=null && referencias.get(id)===ref)return;
    referencias.set(id,ref);
    const atual=jogadores.get(id);
    if(atual?.zona===d.zona && atual.seq>d.seq)return;
    registrarOutro(id,d);
  }
  function assinarMapa(){
    if(encerrado)return;
    const zona=meusDados.zona;
    if(mapaCanal?.topic==='realtime:px-mapa-'+zona)return;
    if(mapaCanal) sb.removeChannel(mapaCanal);
    clearTimeout(timerPasso);
    prontoMapa=false;ultimoEnviado='';ultimoPassoMs=0;
    const ch=mapaCanal=sb.channel('px-mapa-'+zona,{config:{broadcast:{self:false}}});
    ch.on('broadcast',{event:'passo'},({payload:d})=>{
      if(ch!==mapaCanal||encerrado||!d||d.zona!==meusDados.zona||!Number.isSafeInteger(d.seq)||
        ![d.x,d.y].every(n=>Number.isInteger(n)&&n>=0&&n<MAP_SIZE))return;
      const id=String(d.id),o=jogadores.get(id);
      if(!o||o.zona!==zona||d.seq<=(o.seq||0))return;
      Object.assign(o,{x:d.x,y:d.y,seq:d.seq,vistoEm:Date.now()});
      ouvintes.passo?.(id,d.x,d.y,zona);
    }).subscribe(status=>{
      if(ch!==mapaCanal)return;
      prontoMapa=status==='SUBSCRIBED';
      if(prontoMapa){ultimoEnviado='';enfileirar(meusDados.x,meusDados.y);}
    });
  }
  function locais(){let n=1;for(const o of jogadores.values())if(o.zona===meusDados.zona)n++;return n;}
  function enfileirar(x,y){
    meusDados={...meusDados,x,y};
    clearTimeout(timerPasso);
    if(!prontoMapa||encerrado||ultimoEnviado===x+','+y)return;
    const n=locais();
    // Em regiões lotadas, os clientes consultam lotes de posições, sem difundir cada passo.
    if(n>10)return;
    const intervalo=Math.max(350,Math.ceil(n*Math.max(n,jogadores.size+1)*1000/60));
    timerPasso=setTimeout(()=>{
      if(encerrado||!prontoMapa)return;
      ultimoPassoMs=Date.now();ultimoEnviado=x+','+y;
      mapaCanal.send({type:'broadcast',event:'passo',payload:{id:meuId,x,y,zona:meusDados.zona,seq:++contador}}).catch(()=>{ultimoEnviado='';});
    },Math.max(0,ultimoPassoMs+intervalo-Date.now()));
  }

  canal.on('presence', { event: 'sync' }, () => {
    const estado = canal.presenceState();
    const online = new Set();
    for (const [id, lista] of Object.entries(estado)) {
      if (id === userId || !lista.length) continue;
      online.add(id);
      presenca(id, lista[lista.length - 1]);
    }
    const agora = Date.now();
    for (const [id, d] of [...jogadores.entries()]) {
      if (!online.has(id) && !saidas.has(id) && (!d.vistoEm || agora - d.vistoEm > 35000)) {
        jogadores.delete(id);
        ausentar(id);
        ouvintes.saiu?.(id);
      }
    }
    emitirOnline();
  });

  canal.on('presence', { event: 'join' }, ({ key, newPresences }) => {
    const id = String(key || '');
    if (!id || id === String(userId) || !newPresences || !newPresences.length) return;
    presenca(id, newPresences[newPresences.length - 1]);
  });

  canal.on('presence', { event: 'leave' }, ({ key }) => {
    const id = String(key || '');
    if (!id || id === String(userId)) return;
    clearTimeout(saidas.get(id));
    // O Presence também emite leave durante atualização de aparência ou reconexão.
    saidas.set(id,setTimeout(()=>{
      saidas.delete(id);
      if(encerrado||!conectado||canal.presenceState()[id]?.length)return;
      referencias.delete(id);
      if(!jogadores.delete(id))return;
      ausentar(id);
      ouvintes.saiu?.(id);
      emitirOnline();
    },11000));
  });

  canal.on('broadcast', { event: 'presenca' }, ({ payload }) => {
    if (!payload || String(payload.id) === String(userId) || !payload.dados) return;
    registrarOutro(String(payload.id), payload.dados);

  });

  // Convites, entradas e saídas do grupo e pedidos de troca passam pelo banco, que põe quem mandou e o nome da ficha.
  const avisarGrupo = async (tipo, para, mais = {}) => {
    const falha = await pedirGrupo(tipo, para, mais);
    if (falha && (tipo === 'convite' || tipo === 'troca')) ouvintes.dupla?.({ tipo: 'falha', texto: falha });
  };
  const pedirGrupo = async (tipo, para, mais) => {
    try {
      const { data, error } = await sb.rpc('px_grupo', { quem: personagem.id, para: [].concat(para), tipo, ...mais });
      return error ? 'O convite não saiu. Confira sua internet e tente de novo.' : data || null;
    } catch (_) { return 'O convite não saiu. Confira sua internet e tente de novo.'; }
  };
  const convidados = new Map(); // quem eu chamei → até quando a resposta vale
  // a chamada para a dungeon segue direto entre os jogadores do grupo
  canal.on('broadcast', { event: 'dupla' }, ({ payload }) => { if (payload?.tipo === 'dungeon' && party.has(String(payload.de))) receberGrupo(payload); });
  const receberGrupo = (payload) => {
    payload = semCodigo(payload);
    if (!payload || String(payload.de) === meuId) return;
    if (payload.para && String(payload.para) !== meuId) return;
    const deId = String(payload.de);
    // alguém recarregou a página e pergunta se ainda está no grupo
    if (payload.tipo === 'voltei') {
      if (party.has(deId)) presente(deId);
      else avisarGrupo('sair', deId);
      return;
    }
    if (payload.tipo === 'troca') { ouvintes.combate?.(payload); return; }
    if (payload.tipo === 'aceite') {
      if (!party.has(deId) && !(convidados.get(deId) > Date.now())) { avisarGrupo('sair', deId); return; } // ninguém entra sem ter sido chamado
      convidados.delete(deId);
      if (party.size < 3 || party.has(deId)) {
        const j = jogadores.get(deId) || {};
        party.set(deId, { id: deId, nome: payload.nome || j.nome || 'Parceiro', nivel: payload.nivel || j.nivel || 1, classe: payload.classe || j.classe || 'lamina', zona: payload.zona || j.zona || 'clareira' });
        // Propaga a lista completa da Party (até 4 jogadores) para todos os membros se enxergarem
        const listaCompleta = [
          { id: meuId, nome: meusDados.nome, nivel: meusDados.nivel, classe: meusDados.classe, zona: meusDados.zona },
          ...[...party.values()],
        ];
        avisarGrupo('sync_party', [...party.keys()], { membros: listaCompleta.map(({ id, nome, nivel, classe, zona }) => ({ id, nome, nivel, classe, zona })) });
      }
    } else if (payload.tipo === 'sync_party') {
      if (!party.has(deId) || !Array.isArray(payload.membros)) return; // só quem já é do grupo apresenta os outros
      for (const m of payload.membros) {
        const sid = String(m.id || '');
        if (!sid || sid === meuId || party.size >= 3) continue;
        const j = jogadores.get(sid) || {};
        party.set(sid, { id: sid, nome: m.nome || j.nome || 'Parceiro', nivel: m.nivel || j.nivel || 1, classe: m.classe || j.classe || 'lamina', zona: m.zona || j.zona || 'clareira' });
      }
    } else if (payload.tipo === 'sair') {
      if (!tirarDaParty(deId)) return;
    } else if (payload.tipo === 'dungeon' && party.has(deId)) {
      const m = party.get(deId);
      party.set(deId, { ...m, zona: payload.zona });
    }
    guardarParty();
    ouvintes.dupla?.(payload);
  };



  // O chat vem do banco, que põe o nome da ficha de quem escreveu. Neste canal o navegador só escuta.
  const chatCanal = sb.channel('px-chat', { config: { private: true } });
  chatCanal.on('broadcast', { event: 'grupo' }, ({ payload }) => receberGrupo(payload));
  chatCanal.on('broadcast', { event: 'chat' }, ({ payload }) => {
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
    payload = semCodigo(payload);
    if (!payload || String(payload.de) === meuId) return;
    if (payload.tipo === 'troca' || (payload.para && String(payload.para) !== meuId)) return;
    ouvintes.combate?.(payload);
  });

  // Outro lugar avisou que entrou com esta conta. O aviso só faz perguntar: quem decide é o que está gravado no banco.
  let conferidoEm = 0;
  const conferirPosse = async () => {
    if (!posse || encerrado || Date.now() - conferidoEm < 3000) return;
    conferidoEm = Date.now();
    try {
      const { data } = await sb.rpc('px_posse', { quem: personagem.id });
      if (data && data !== posse.sessao && !encerrado) ouvintes.outroLugar?.();
    } catch (_) { /* sem internet: a próxima ação confere */ }
  };
  canal.on('broadcast', { event: 'posse' }, ({ payload }) => {
    if (posse && Array.isArray(payload?.ids) && payload.ids.includes(meuId) && payload.sessao !== posse.sessao) conferirPosse();
  });

  const assinarCanal = async () => {
    if (encerrado) return;
    try {
      const { data } = await sb.auth.getSession();
      if (data?.session?.access_token && sb.realtime?.setAuth) {
        await sb.realtime.setAuth(data.session.access_token);
      }
    } catch (_) {}
    if(encerrado)return;
    chatCanal.subscribe((s, e) => {
      if (s === 'SUBSCRIBED' && party.size) avisarGrupo('voltei', [...party.keys()]);
      if (s === 'CHANNEL_ERROR') console.warn('chat fora do ar', e?.message);
    });
    canal.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        conectado = true;
        if(encerrado)return;
        trackSeguro();
        assinarMapa();
        emitirOnline();
        if (posse) { canal.send({ type: 'broadcast', event: 'posse', payload: posse }); conferirPosse(); }
      } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        conectado = false;
        clearInterval(timerPresenca);
        // O SDK já reinscreve o canal após falhas de conexão.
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
        .limit(110);
      if (error || !Array.isArray(data)) return;
      const vistosBanco = new Set();
      for (const row of data) {
        const sid = String(row.id || '');
        if (!sid || sid === meuId) continue;
        vistosBanco.add(sid);
        const existente = jogadores.get(sid);
        // Uma leitura atrasada do banco não deve desfazer um passo já recebido.
        if(conectado&&existente&&referencias.has(sid)&&canal.presenceState()[sid]?.length&&Date.now()-existente.vistoEm<15000)continue;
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
          registrarOutro(sid, {...existente,...dadosBanco});
          if (existente && existente.zona === dadosBanco.zona && (existente.x !== dadosBanco.x || existente.y !== dadosBanco.y)) {
            ouvintes.passo?.(sid, dadosBanco.x, dadosBanco.y, dadosBanco.zona);
          }
        }
      }
      const agora = Date.now();
      for (const [id, d] of [...jogadores.entries()]) {
        if (!vistosBanco.has(id) && !(conectado && canal.presenceState()[id]?.length) && (!d.vistoEm || agora - d.vistoEm > 45000)) {
          jogadores.delete(id);
          ausentar(id);
          ouvintes.saiu?.(id);
          emitirOnline();
        }
      }
    } catch (_) {}
  };
  gravarPresencaBanco();
  setTimeout(sincronizarBanco, 600);
  timerPingBanco = setInterval(()=>{if(!document.hidden)gravarPresencaBanco();},16000);
  let lendo=false,ultimaBusca=Date.now(),ultimaGravacao='';
  timerBanco=setInterval(async()=>{
    if(document.hidden||lendo||encerrado)return;
    const cheio=conectado&&locais()>10;
    if(Date.now()-ultimaBusca>(conectado?90000:8500)){
      ultimaBusca=Date.now();lendo=true;
      try{await sincronizarBanco();}finally{lendo=false;}
    } else if(cheio){
      lendo=true;
      const {x,y,zona}=meusDados,chave=[x,y,zona].join();
      try{
        if(ultimaGravacao!==chave){ultimaGravacao=chave;gravarPresencaBanco();}
        const {data}=await sb.from('personagens').select('id,x,y').eq('zona',zona)
          .gt('visto_em',new Date(Date.now()-40000).toISOString()).limit(110);
        if(encerrado||zona!==meusDados.zona)return;
        for(const d of data||[]){
          const o=jogadores.get(String(d.id));
          if(!o||o.zona!==zona||o.x===d.x&&o.y===d.y)continue;
          Object.assign(o,{x:d.x,y:d.y,vistoEm:Date.now()});
          ouvintes.passo?.(String(d.id),d.x,d.y,zona);
        }
      }catch(_){}finally{lendo=false;}
    }
  },4300+Math.random()*700);

  assinarCanal();
  const aoVisibilidade = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      conferirPosse();
      gravarPresencaBanco();
      sincronizarBanco();
      if (conectado) { trackSeguro(); }
    }
  };
  if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', aoVisibilidade); document.addEventListener('visibilitychange', guardarParty); }
  if (typeof window !== 'undefined') window.addEventListener?.('pagehide', guardarParty);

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
    // devolve o motivo quando a mensagem não saiu
    async enviarChat(texto, canalChat = 'global') {
      try {
        const { data, error } = await sb.rpc('px_falar', { quem: personagem.id, texto: String(texto).slice(0, 120), onde: canalChat, matiz: meusDados.cor || 'neutro' });
        return error ? 'Mensagem não enviada. Confira sua internet e tente de novo.' : data || null;
      } catch (_) { return 'Mensagem não enviada. Confira sua internet e tente de novo.'; }
    },
    enviarDestino:enfileirar,
    enviarPasso:enfileirar,
    parou(x,y){
      enfileirar(x,y);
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

      emitirOnline();
    },
    // mudou de região: os outros passam a ver você lá
    mudarZona(zona, x, y) {
      clearTimeout(timerSalvar);
      meusDados = { ...meusDados, zona, x, y };
      assinarMapa();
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
        res.push({ id, nome: vivo.nome || m.nome, nivel: vivo.nivel || m.nivel || 1, classe: vivo.classe || m.classe || 'lamina', zona: vivo.zona || m.zona || 'clareira', ausente: !!m.ausente });
      }
      return res;
    },
    partyTamanho(zonaAtual) {
      if (!party.size) return 1;
      let n = 1;
      for (const [id, m] of party) {
        if (m.ausente) continue;
        const vivo = jogadores.get(id) || m;
        if (!zonaAtual || (vivo.zona || m.zona) === zonaAtual) n++;
      }
      return Math.min(4, n);
    },
    duplaAtual() { const l = this.partyLista(); return l.length ? l[0] : null; },
    convidarDupla(paraId) {
      const alvo = String(paraId || '');
      if (!alvo || alvo === meuId || party.size >= 3) return;
      convidados.set(alvo, Date.now() + 120000);
      avisarGrupo('convite', alvo);
    },
    aceitarDupla(deId, nome, nivel = 1, classe = 'lamina') {
      const de = String(deId || '');
      if (!de || party.size >= 3) return;
      const j = jogadores.get(de) || {};
      party.set(de, { id: de, nome: nome || j.nome || 'Parceiro', nivel: nivel || j.nivel || 1, classe: classe || j.classe || 'lamina', zona: j.zona || meusDados.zona });
      avisarGrupo('aceite', de);
      guardarParty();
      ouvintes.dupla?.({ tipo: 'atualizou' });
    },
    sairDupla() {
      if (!party.size) return;
      avisarGrupo('sair', [...party.keys()]);
      for (const id of [...party.keys()]) tirarDaParty(id);
      ouvintes.dupla?.({ tipo: 'atualizou' });
    },
    enviarDuplaDungeon(zona, sementeDungeon, faixaTier = 0, soPara = null) {
      if (!party.size) return;
      for (const id of party.keys()) {
        if (soPara && String(soPara) !== id) continue;
        canal.send({ type: 'broadcast', event: 'dupla', payload: { tipo: 'dungeon', de: meuId, para: id, nome: meusDados.nome, zona, sementeDungeon, faixaTier } });
      }
    },
    convidarTroca(para,sala) {
      avisarGrupo('troca', String(para), { sala });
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

    },
    // perdeu a posse: sai da rede sem gravar posição. No mesmo aparelho o grupo fica guardado e segue na outra aba.
    largar(mesmoAparelho) {
      if (mesmoAparelho) party.clear();
      return this.sair(false).catch(() => {});
    },
    async sair(gravar = true) {
      encerrado = true;
      clearTimeout(timerPasso);
      if(mapaCanal)await sb.removeChannel(mapaCanal);
      await sb.removeChannel(chatCanal);
      clearTimeout(timerSalvar);
      for(const t of saidas.values())clearTimeout(t);saidas.clear();
      clearInterval(timerPresenca);
      clearInterval(timerBanco);
      clearInterval(timerPingBanco);
      if (typeof document !== 'undefined') { document.removeEventListener('visibilitychange', aoVisibilidade); document.removeEventListener('visibilitychange', guardarParty); }
      if (typeof window !== 'undefined') window.removeEventListener?.('pagehide', guardarParty);
      if (party.size) this.sairDupla();
      if (gravar) await sb.from('personagens').update({ x: meusDados.x, y: meusDados.y, zona: meusDados.zona, visto_em: null }).eq('id', personagem.id);
      await canal.untrack();
      await sb.removeChannel(canal);
    },
  };
}
