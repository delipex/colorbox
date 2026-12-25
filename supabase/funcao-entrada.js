// ---------- Porta de entrada da Edge Function "jogo" ----------
// Confere quem está pedindo, carrega o personagem do banco, executa a ação
// com as MESMAS regras do jogo e grava o resultado. O navegador nunca grava progresso.

// todas as regiões do mundo, montadas uma vez
const ZONAS_DADOS = {};
for (const id of Object.keys(ZONAS)) {
  const mapa = gerarZona(id).mapa;
  ZONAS_DADOS[id] = { mapa, monstros: listaMonstros(mapa, id), veios: listaVeios(mapa, id) };
}

// Cada conta joga em um lugar só: quem entra por último recebe a posse, gravada em todos os personagens da conta.
// O lugar antigo continua aberto, mas o servidor passa a recusar o que ele pedir.
async function entrarMundo(admin, user, pid, dados) {
  const sessao = dados?.sessao;
  if (typeof sessao !== 'string' || !/^[\w-]{16,64}$/.test(sessao)) return responder({ erro: 'Entrada inválida. Recarregue a página.' }, 400);
  for (let i = 0; i < 4; i++) {
    const { data, error } = await admin.from('personagens').select('*').eq('user_id', user.id);
    const fichas = (error ? [] : data || []).map((l) => REGRAS.normalizar(l)), p = fichas.find((f) => f.id === pid);
    if (error) return responder({ erro: 'Falha de conexão. Tente de novo.' }, 500);
    if (!p) return responder({ erro: 'Personagem não encontrado.' }, 404);
    const agora = Date.now(), envios = REGRAS.enviarReino(p, agora, true);
    for (const f of fichas) { f.estado_servidor.sessao = sessao; ACOES.encerrarAbandonada(f, Date.now()); REGRAS.anotarPresenca(f, Date.now()); }
    try { await salvarPX(admin, null, 0, null, fichas); } catch (_) { continue; } // o outro lugar gravou no meio: lê de novo
    const [aparelho, reino] = await Promise.all([aparelhoPX(user.id), reinoPX(admin, p.id, envios, agora).catch(() => null)]);
    return responder({ resposta: { ids: fichas.map((f) => f.id), aparelho, reino }, personagem: dadosPX(p, true) });
  }
  return responder({ erro: 'Não consegui entrar agora. Tente de novo.' }, 409);
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  // o navegador guarda esta permissão em vez de perguntar antes de cada ação (cada um tem seu teto; no Chrome são 2 horas)
  'Access-Control-Max-Age': '86400',
};

function responder(corpo, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

// Torre do Prisma: uma linha por personagem e por semana, só com o andar mais alto. Quem chegou primeiro fica na frente.
async function anotarTorrePX(admin, p) {
  const t = p.estado_servidor.torre, linha = { semana: t.semana, personagem: p.id, andar: t.recorde, nivel: p.nivel, em: new Date(t.em).toISOString() };
  for (let i = 0; i < 2; i++) {
    const { error } = await admin.from('torre').upsert(linha);
    if (!error) return;
    console.error('ranking da torre não gravado', error.message);
  }
}
async function podioTorrePX(admin, semana) {
  const { data } = await admin.from('torre').select('personagem').eq('semana', semana).order('andar', { ascending: false }).order('em').limit(3);
  return data && data.map((l) => l.personagem);
}

// O reino recupera a cor: uma linha por personagem e por semana, com o total de pinceladas dele. Mandar de novo não conta duas vezes.
async function reinoPX(admin, quem, envios, agora) {
  const s = REGRAS.semanaDoReino(agora);
  let r = null;
  for (const e of envios) for (let i = 0; i < 2; i++) {
    const { data, error } = await admin.rpc('px_reino_somar', { s: e.semana, quem, n: e.pontos, atual: s });
    if (!error) { r = data; break; }
    console.error('pinceladas não gravadas', error.message);
  }
  return r || (await admin.rpc('px_reino', { s })).data || null;
}

// Sessões privadas. O cliente envia apenas intenção e versão observada.
function dadosPX(p, pos=false) {
  return Object.fromEntries(ACOES.CAMPOS.filter(k=>pos||!['zona','x','y'].includes(k)).map(k=>[k,p[k]]));
}
async function salvarPX(admin,id,v,s,fichas,pos=false) {
  const {error}=await admin.rpc('px_salvar',{sala:id,versao_atual:v,conteudo:s,
    fichas:fichas.map(p=>({id:p.id,user_id:p.user_id,revisao_px:p.revisao_px,...dadosPX(p,pos)}))});
  if(error) throw Object.assign(Error('Progresso alterado em outra ação. Atualize e tente novamente.'),{paraJogador:true});
}
function exigirPX(ok,msg='Pedido inválido.') { if(!ok) throw Object.assign(Error(msg),{paraJogador:true}); }
function heroiPX(e,id) {
  const atual=e.atores.jogador;
  if(atual.uid===id) return atual;
  const novo=e.atores[id];
  exigirPX(novo?.uid===id);
  atual.id=atual.uid;
  e.atores[atual.id]=atual;
  delete e.atores[id];
  novo.id='jogador';
  e.atores.jogador=novo;
  return novo;
}
function turnoPX(s,ctx) {
  const e=s.arena, ordem=s.ordem;
  const vivos=()=>ordem.filter(id=>Object.values(e.atores).some(a=>a.uid===id && a.vida>0));
  const prox=vivos().find(id=>ordem.indexOf(id)>ordem.indexOf(s.ativo));
  REGRAS.passarTurno(e,!!prox);
  if(!prox && !e.fim && vivos().length) {
    // Guarda e ameaça são avaliadas por monstro, antes da IA escolher o ataque.
    heroiPX(e,vivos()[0]);
    const rodada=REGRAS.turnoMonstro(e,ctx.rnd);
    for(const ev of rodada.eventos||[]) if(ev.tipo==='uso') {
      (s.efeitos ||= []).push({de:ev.ator,x:ev.x,y:ev.y,nome:ev.nome||'Ataque',v:s.sequencia});
    }
    for(const a of Object.values(e.atores)) if(a.uid) a.ameaca=Math.round((a.ameaca||0)*0.60);
    if(!e.fim) REGRAS.passarTurno(e);
  }
  s.ativo=prox||vivos()[0];
  if(!s.ativo && !e.fim) e.fim='derrota';
  if(!e.fim) heroiPX(e,s.ativo);
  s.ate=ctx.agora+45000;
}
// Manda a jogada pronta para quem está na luta, no lugar de cada um vir ler a sala. Quem escuta: supabase/etapa19.sql.
// Vai sem segurar a resposta; se um aviso se perder, o jogo lê a sala. Prêmio e ficha nunca passam por aqui.
function avisarLutaPX(id,v,s,agora) {
  if(s.tipo!=='party' || !(s.arena || s.fim)) return;
  const payload=s.fim?{v,fim:true}:{v,agora,ativo:s.ativo,ate:s.ate,ordem:s.ordem,efeitos:s.efeitos||[],arena:s.arena};
  const envio=fetch(Deno.env.get('SUPABASE_URL')+'/realtime/v1/api/broadcast',{
    method:'POST',headers:{apikey:segredoPX,'Content-Type':'application/json'},signal:AbortSignal.timeout(4000),
    body:JSON.stringify({messages:[{topic:'px-luta-'+id,event:'e',payload,private:true}]}),
  }).then(r=>{if(!r.ok)console.error('aviso da luta não saiu',r.status);}).catch(err=>console.error('aviso da luta não saiu',err?.message));
  globalThis.EdgeRuntime?.waitUntil?.(envio);
}
async function sessaoPX(admin,p,d,ctx) {
  const u=p.id, agora=ctx.agora, op=d.op;
  const nova=['party','troca'].includes(op);
  const id=nova?crypto.randomUUID():d.sala;
  let v=0,s,gravar=true,fichas=[];
  const membro={id:p.id,nome:p.nome,aparencia:d.aparencia||p.aparencia||null,cor:d.cor||null};
  if(nova) {
    const convites=[...new Set([u,...(Array.isArray(d.destinos)?d.destinos:[])])];
    exigirPX(convites.length>=2 && convites.length<=(op==='troca'?2:4) && convites.every(x=>typeof x==='string' && /^[a-f0-9-]{36}$/i.test(x)));
    s={tipo:op,convites,membros:{[u]:membro},ate:agora+(op==='troca'?120000:20000),ofertas:{},ok:{}};
    if(op==='party') {
      const b=d.batalha;
      exigirPX(b && typeof b.zona==='string' && b.zona===p.zona && Array.isArray(b.monstros) && b.monstros.length<=3,'Zona da Party desatualizada.');
      s.b={zona:b.zona,monstros:b.monstros.map(Number),centro:{x:Number(b.centro?.x),y:Number(b.centro?.y)},sementeDungeon:Number(b.sementeDungeon)||0,faixaTier:Number(b.faixaTier)||0,mapaV:Number(b.mapaV)||0};
      const prova=ACOES.executar(structuredClone(p),'iniciarCombate',s.b,{...ctx,participantes:convites.length});
      exigirPX(!prova.erro,prova.erro);
    }
  } else {
    const {data,error:falhaSala}=await admin.from('prizmax_salas').select('*').eq('id',id).maybeSingle();
    exigirPX(!falhaSala,'Falha de conexão.');
    exigirPX(data && Date.parse(data.expira)>agora,'Sala expirada.');
    s=data.dados; v=data.versao;
    exigirPX(s.convites.includes(u) && (!s.membros[u] || s.membros[u].id===p.id),'Convite inválido.');
    if(op==='entrar') exigirPX(s.tipo===d.tipo,'Tipo de convite inválido.');
    if(!s.membros[u]) {
      exigirPX(op==='entrar' && !s.fim && !s.arena && agora<s.ate,'Convite encerrado.');
      if(s.tipo==='party') exigirPX(s.b.zona===p.zona && s.b.sementeDungeon===(Number(d.sementeDungeon)||0) && s.b.faixaTier===(Number(d.faixaTier)||0),'Entre na mesma zona e faixa da Party.');
      if(s.tipo==='party' && ZONAS[s.b.zona]?.dungeon) exigirPX(Number(d.mapaV)===DUNGEON_V,'As dungeons mudaram numa atualização. Feche o jogo e abra de novo.');
      s.membros[u]=membro;
    } else gravar=false;
  }
  if(s.saidas?.[u])return responder({resposta:{sala:id,v,fim:'abandono',resultado:s.saidas[u]},personagem:dadosPX(p)});
  const ids=s.convites.filter(x=>s.membros[x]&&!s.saidas?.[x]);
  async function carregar(){
    const {data}=await admin.from('personagens').select('*').in('id',ids.map(x=>s.membros[x].id));
    return ids.map(x=>{
      const linha=data?.find(q=>q.id===s.membros[x].id);
      exigirPX(linha,'Personagem indisponível.');
      return REGRAS.normalizar(linha);
    });
  }
  if(!s.fim && op==='cancelar' && !s.arena) {s.fim='Cancelado'; gravar=true;}
  if(!s.fim && s.tipo==='troca') {
    const livre=(q,it)=>it && !Object.values(q.equipados).includes(it.id) && !it.vinculado && !it.intransferivel && !it.missao;
    if(agora>s.ate) {s.fim='Troca expirada'; gravar=true;}
    else if(['ofertar','confirmar'].includes(op)) {
      exigirPX(ids.length===2 && d.v===v,'A oferta mudou. Confira os itens.');
      gravar=true;
      if(op==='ofertar') {
        const itens=[...new Set(d.itens)].map(k=>p.inventario.itens.find(it=>it.id===k));
        exigirPX(itens.length<=6 && itens.every(it=>livre(p,it)),'Selecione até seis equipamentos livres.');
        s.ofertas[u]=itens; s.ok={};
      } else {
        exigirPX(ids.every(x=>s.ofertas[x]?.length),'Os dois precisam oferecer itens.');
        s.ok[u]=true;
        if(ids.every(x=>s.ok[x])) {
          fichas=await carregar();
          for(const q of fichas) {
            const aberta=q.estado_servidor.combate;
            if(aberta && agora-aberta.inicio>1800000) {delete q.estado_servidor.combate;} // luta esquecida não trava a troca
            exigirPX(!q.estado_servidor.combate,(q.nome||'Um dos jogadores')+' ainda está em batalha.');
            const sair=s.ofertas[q.id], entrar=s.ofertas[ids.find(x=>x!==q.id)];
            for(const it of sair) {
              const real=q.inventario.itens.find(a=>a.id===it.id);
              exigirPX(livre(q,real) && JSON.stringify(real)===JSON.stringify(it),'Item alterado. Refazer oferta.');
            }
            exigirPX(REGRAS.itensNaMochila(q)-sair.length+entrar.length<=REGRAS.MAX_MOCHILA,'Falta espaço na mochila.');
            q.inventario.itens=q.inventario.itens.filter(i=>!sair.some(a=>a.id===i.id));
            for(const it of entrar) q.inventario.itens.push({...it,id:crypto.randomUUID()});
          }
          s.fim='Troca concluída';
        }
      }
    }
  }
  if(!s.fim && s.tipo==='party') {
    if(!s.arena && (ids.length===s.convites.length || agora>=s.ate)) {
      gravar=true;
      const grupo=await carregar();
      if(grupo.length<2) s.fim='Nenhum aliado entrou a tempo na sala.';
      else if(new Set(grupo.map(q=>q.user_id)).size!==grupo.length) s.fim='A Party exige personagens de contas diferentes.';
      s.ordem=ids; s.ativo=ids[0];
      for(const [i,q] of grupo.entries()) {
        if(s.fim) break;
        if(q.zona!==s.b.zona || q.estado_servidor.combate?.sala && q.estado_servidor.combate.inicio>agora-1800000) {s.fim='Participante indisponível.';break;}
        const r=ACOES.executar(q,'iniciarCombate',s.b,{...ctx,participantes:ids.length});
        if(r.erro) {s.fim=r.erro;break;}
        const c=q.estado_servidor.combate;
        c.sala=id; c.niveis=grupo.map(x=>x.nivel);
        if(!i) s.inicio=r.resposta;
        if(c.monstros.join()!==s.inicio.indices?.join() && i) {s.fim='Os monstros já foram derrotados por um participante.';break;}
        if(!i) {s.inicio.indices=c.monstros; s.b.monstros=c.monstros.map(k=>Number(k.split(':').pop()));}
        c.semente=s.inicio.semente;
        const mapa=ZONAS[c.zona].dungeon?gerarZona(c.zona,c.sementeRun).mapa:ctx.zonas[c.zona].mapa;
        const e=REGRAS.criarCombate(mapa,c.centro,q,c.tipos,c.semente,c.vidaInicio,ids.length);
        const j=e.atores.jogador;
        j.uid=q.id;
        if(!i) s.arena=e;
        else {
          const vaga=REGRAS.vagaPerto(s.arena,s.arena.atores.jogador);
          j.id=q.id;
          if(vaga) {j.x=vaga.x; j.y=vaga.y;}
          else {
            j.x=3; j.y=5+[0,-1,1,-2][i];
            s.arena.casas[j.y][j.x]=0;
            s.arena.casas[j.y][4]=0;
          }
          s.arena.atores[q.id]=j;
        }
      }
      if(!s.fim) {s.inicio.ordem=ids; fichas=grupo; s.ate=agora+45000; s.limite=agora+(s.inicio && REGRAS.MONSTROS[s.inicio.tipo]?.mundial?2700000:1500000);}
      else delete s.arena;
    } else if(s.arena) {
      const e=s.arena;
      s.sequencia=v+1;
      if(agora>s.limite || (op==='cancelar' && ids.length===1)) {e.fim='abandono';gravar=true;}
      else if(op==='cancelar') {
        const j=heroiPX(e,u), minha=p.estado_servidor.combate?.sala===id;
        const saida=!minha?{resposta:{fim:'abandono',xp:0,drops:{},subiu:0,moedas:0}}:ACOES.executar(p,'finalizarCombate',{}, {...ctx,resultadoParty:{estado:{fim:'abandono',atores:{jogador:j}},rnd:ctx.rnd}});
        exigirPX(!saida.erro,saida.erro);
        (s.saidas ||= {})[u]=saida.resposta;
        j.vida=0; j.saiu=true;
        ids.splice(ids.indexOf(u),1);
        if(minha) fichas.push(p);
        gravar=true;
        if(s.ativo===u) turnoPX(s,ctx);
        else heroiPX(e,s.ativo);
        s.ordem=s.ordem.filter(x=>x!==u);
        if(!s.ordem.some(k=>Object.values(e.atores).some(a=>a.uid===k && a.vida>0))) e.fim='derrota';
      }
      else if(agora>=s.ate) {turnoPX(s,ctx); gravar=true;}
      else if(op==='jogar') {
        exigirPX(s.ativo===u && d.v===v,'Aguarde a vez ou atualize a rodada.');
        const a=d.acao, destino={x:d.x,y:d.y};
        const j=heroiPX(e,u);
        gravar=true;
        if(a==='p') turnoPX(s,ctx);
        else {
          const antes=e.stats.danoCausado, hp=j.vida;
          const r=a==='d'?REGRAS.usarDefesa(e,'jogador'):a==='po'?REGRAS.usarPocao(e,'jogador'):
            a==='m' && Number.isInteger(d.x) && Number.isInteger(d.y) && d.x>=0 && d.y>=0 && d.x<e.tamanho && d.y<e.tamanho?REGRAS.mover(e,'jogador',destino):
            a==='h' && j.habilidades.includes(d.hab)?REGRAS.usarHabilidade(e,'jogador',d.hab,destino,ctx.rnd):null;
          exigirPX(r && !r.erro,r?.erro);
          const dano=Math.max(0,e.stats.danoCausado-antes);
          if(a==='h' || a==='d') j.agiu=(j.agiu||0)+1;
          j.ameaca=(j.ameaca||0)+dano+Math.max(0,j.vida-hp)*0.5;
          if(a==='h' || a==='d' || a==='po'){
            const hab=a==='h'?REGRAS.HABILIDADES[d.hab]:null;
            if(hab?.nome==='Provocação ardente') j.provocou=e.turno;
            (s.efeitos ||= []).push({de:u,x:hab?d.x:j.x,y:hab?d.y:j.y,nome:hab?.nome||(a==='po'?'Poção':'Guarda'),cor:hab?.cor,v:v+1});
          }
          if(!e.fim && j.vida<=0) turnoPX(s,ctx);
        }
      }
      if(e.fim) {
        s.fim=e.fim; s.resultados={};
        // quem perdeu o registro desta luta não pode travar o prêmio dos outros
        const todos=await carregar(), restantes=todos.filter(q=>q.estado_servidor.combate?.sala===id);
        for(const q of todos) if(!restantes.includes(q)) s.resultados[q.id]={fim:'abandono',xp:0,drops:{},subiu:0,moedas:0};
        fichas.push(...restantes);
        for(const q of restantes) {
          heroiPX(e,q.id);
          const r=ACOES.executar(q,'finalizarCombate',{}, {...ctx,resultadoParty:{estado:e,rnd:ctx.rnd}});
          exigirPX(!r.erro,r.erro); s.resultados[q.id]=r.resposta;
        }
      }
    }
  }
  if(s.efeitos) s.efeitos=s.efeitos.slice(-8);
  if(gravar) {await salvarPX(admin,id,v,s,fichas); v++; avisarLutaPX(id,v,s,agora);}
  const eu=fichas.find(q=>q.id===u)||p;
  if(s.arena) heroiPX(s.arena,u);
  const resposta={sala:id,v,mudou:gravar,efeitos:(s.efeitos||[]).filter(f=>f.v>(d.v??v)),tipo:s.tipo,membros:s.membros,ate:s.ate,agora,ativo:s.ativo,
    ofertas:s.ofertas,ok:s.ok,fim:s.saidas?.[u]?'abandono':s.fim,resultado:s.saidas?.[u]||s.resultados?.[u],inicio:s.inicio?{...s.inicio,ordem:s.ordem}:undefined,indices:s.b?.monstros,
    arena:s.arena && (v!==d.v||s.fim||op==='entrar')?s.arena:undefined};
  return responder({resposta,personagem:s.fim||fichas.length||s.arena && op==="entrar"?dadosPX(eu):{}});
}

// ---------- Conta: e-mail, pergunta secreta e troca de senha ----------
const CONTA_ANTIGA_PX = '@jogadores.reino'; // e-mail interno de quem criou conta só com usuário
let segredoPX = ''; // chave do servidor, só para carimbar; nunca sai daqui
// endereço visto pela entrada da rede; o que o próprio navegador escreve não vale quando ela informa o real
const ipPX = (req) => (req.headers.get('cf-connecting-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0] || 'sem-ip').trim().slice(0, 64);
const lerEmailPX = (v) => String(v || '').trim().toLowerCase();
const emailValidoPX = (e) => e.length <= 254 && !e.endsWith(CONTA_ANTIGA_PX) && /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(e);
// maiúscula, acento, ponto e espaço sobrando não contam na resposta
const lerRespostaPX = (v) => String(v || '').slice(0, 200).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const hexPX = (b) => [...new Uint8Array(b)].map((n) => n.toString(16).padStart(2, '0')).join('');
async function embaralharPX(texto, sal) {
  const cod = new TextEncoder();
  const chave = await crypto.subtle.importKey('raw', cod.encode(texto), 'PBKDF2', false, ['deriveBits']);
  return hexPX(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: cod.encode(sal), iterations: 100000 }, chave, 256));
}

// Logado: conta antiga ganha e-mail de verdade, e toda conta cadastra a pergunta. Só vale uma vez.
async function protegerConta(admin, user, d) {
  if (user.app_metadata?.pergunta) return responder({ resposta: { email: user.email } });
  const antiga = user.email?.endsWith(CONTA_ANTIGA_PX);
  const email = antiga ? lerEmailPX(d.email) : user.email;
  if (antiga && !emailValidoPX(email)) return responder({ erro: 'Digite um e-mail válido.' }, 400);
  const pergunta = String(d.pergunta || ''), resposta = lerRespostaPX(d.resposta);
  if (!/^[a-z]{3,12}$/.test(pergunta)) return responder({ erro: 'Escolha uma pergunta.' }, 400);
  if (resposta.length < 3) return responder({ erro: 'A resposta precisa de pelo menos 3 letras.' }, 400);
  if (antiga) {
    const { error } = await admin.auth.admin.updateUserById(user.id, { email, email_confirm: true });
    if (error) {
      const usado = error.code === 'email_exists' || /registered|exists/i.test(error.message);
      return responder({ erro: usado ? 'Esse e-mail já está em outra conta.' : 'Não consegui vincular: ' + error.message }, usado ? 409 : 500);
    }
  }
  const sal = hexPX(crypto.getRandomValues(new Uint8Array(16)));
  const { error: e1 } = await admin.from('recuperacao').upsert({ user_id: user.id, email, pergunta, sal, resposta: await embaralharPX(resposta, sal) });
  if (e1) return responder({ erro: 'Não consegui guardar a pergunta. Tente de novo.' }, 500);
  // a marca fica na conta: é por ela que o jogo sabe que não precisa perguntar de novo
  const { error: e2 } = await admin.auth.admin.updateUserById(user.id, { app_metadata: { pergunta: true } });
  if (e2) return responder({ erro: 'Não consegui concluir. Tente de novo.' }, 500);
  return responder({ resposta: { email } });
}

async function carimboPX(texto) {
  const cod = new TextEncoder(), chave = await crypto.subtle.importKey('raw', cod.encode(segredoPX), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hexPX(await crypto.subtle.sign('HMAC', chave, cod.encode(texto)));
}
// Prova de que o dono já jogou neste aparelho. Só serve para os erros dos outros não prenderem o dono: não entra na conta nem dispensa a resposta.
const aparelhoPX = (id) => carimboPX('aparelho|' + id);

async function acharRecuperacao(admin, d, ip) {
  const email = lerEmailPX(d.email);
  if (!emailValidoPX(email)) return { falha: responder({ erro: 'Digite um e-mail válido.' }, 400) };
  const { data, error } = await admin.from('recuperacao').select('*').eq('email', email).maybeSingle();
  if (error) return { falha: responder({ erro: 'Falha no servidor. Tente de novo.' }, 500) };
  if (!data) {
    // 40 e-mails errados por dia em cada rede: ninguém fica testando listas para descobrir quem tem conta
    const { data: vez } = await admin.rpc('px_tentativa', { quem: null, rede: await carimboPX('busca|' + ip), conta: null });
    if (vez?.espera) return { falha: responder({ erro: 'Muitas buscas. Tente de novo mais tarde.' }, 429) };
  }
  if (!data) return { falha: responder({ erro: 'Não achei pergunta secreta para esse e-mail.' }, 404) };
  return { r: data };
}

async function perguntaSecreta(admin, d, ip) {
  const { r, falha } = await acharRecuperacao(admin, d, ip);
  return falha || responder({ resposta: { pergunta: r.pergunta } });
}

// Os erros contam para quem errou (5 = 1 hora; do 10º em diante, 24 horas), não para o e-mail: ninguém prende a conta de outra pessoa.
async function trocarSenha(admin, d, ip) {
  const senha = String(d.senha || ''), email = lerEmailPX(d.email);
  if (senha.length < 8 || senha.length > 64 || !/[A-Za-zÀ-ÿ]/.test(senha) || !/[0-9]/.test(senha) || [email, email.split('@')[0]].includes(senha.toLowerCase())) return responder({ erro: 'A senha nova não segue as regras.' }, 400);
  const { r, falha } = await acharRecuperacao(admin, d, ip);
  if (falha) return falha;
  const conhecido = typeof d.aparelho === 'string' && d.aparelho === await aparelhoPX(r.user_id);
  const quem = await carimboPX(conhecido ? 'dono|' + r.user_id : `quem|${ip}|${r.user_id}`), conta = conhecido ? null : await carimboPX('conta|' + r.user_id);
  // gasta a tentativa antes de conferir: pedidos ao mesmo tempo não ganham chutes de graça
  const { data: vez, error: eg } = await admin.rpc('px_tentativa', { quem, rede: await carimboPX('rede|' + ip), conta });
  if (eg || !vez) return responder({ erro: 'Falha no servidor. Tente de novo.' }, 500);
  if (vez.espera) return responder({ erro: `Muitas respostas erradas. Tente de novo em ${vez.espera > 3600 ? Math.ceil(vez.espera / 3600) + ' horas' : Math.ceil(vez.espera / 60) + ' min'}.` }, 429);
  const n = vez.n, espera = n >= 10 ? 24 : n === 5 ? 1 : 0;
  if (await embaralharPX(lerRespostaPX(d.resposta), r.sal) !== r.resposta) {
    const restam = (n < 5 ? 5 : 10) - n;
    return responder({ erro: espera ? `Resposta errada. Tente de novo em ${espera === 1 ? '1 hora' : '24 horas'}.` : `Resposta errada. ${restam === 1 ? 'Resta 1 tentativa' : `Restam ${restam} tentativas`}.` }, 403);
  }
  const { data: dono } = await admin.auth.admin.getUserById(r.user_id);
  if (dono?.user?.email !== email) return responder({ erro: 'Não achei pergunta secreta para esse e-mail.' }, 404);
  const { error } = await admin.auth.admin.updateUserById(r.user_id, { password: senha });
  await admin.from('recuperacao_limite').delete().in('chave', conta ? [quem, conta] : [quem]);
  if (error) return responder({ erro: /weak|password/i.test(error.message) ? 'O servidor achou essa senha fraca. Escolha outra.' : 'Não consegui trocar a senha. Tente de novo.' }, 400);
  // quem estava dentro com a senha antiga sai agora, em todos os aparelhos
  const { error: es } = await admin.rpc('px_encerrar_sessoes', { dono: r.user_id });
  if (es) console.error('sessões não encerradas', es.message);
  return responder({ resposta: { trocada: true } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const url = Deno.env.get('SUPABASE_URL');
    // Projetos novos usam SUPABASE_SECRET_KEYS; os antigos, SUPABASE_SERVICE_ROLE_KEY
    let chave = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!chave) {
      try { const ks = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); chave = ks.default || Object.values(ks)[0]; } catch (_) { /* sem chaves */ }
    }
    if (!chave) return responder({ erro: 'Servidor sem chave secreta configurada.' }, 500);
    segredoPX = chave;
    const admin = createClient(url, chave, { auth: { persistSession: false } });

    const texto = await req.text();
    if (texto.length > 300000) return responder({ erro: 'Pedido grande demais.' }, 413);
    let corpo; try { corpo = JSON.parse(texto); } catch (_) { return responder({ erro: 'Pedido inválido.' }, 400); }
    const { acao, dados, personagem: pid, sessao } = corpo || {};
    // quem esqueceu a senha ainda não tem sessão: estas duas valem sem login
    if (acao === 'perguntaSecreta') return await perguntaSecreta(admin, dados || {}, ipPX(req));
    if (acao === 'trocarSenha') return await trocarSenha(admin, dados || {}, ipPX(req));

    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: auth } = await admin.auth.getUser(token);
    const user = auth?.user;
    if (!user) return responder({ erro: 'Sessão expirada. Entre de novo.' }, 401);

    if (acao === 'protegerConta') return await protegerConta(admin, user, dados || {});
    // Excluir personagem do lobby (apenas o próprio dono da conta pode excluir)
    if (acao === 'excluirPersonagem') {
      const {data:alvo}=await admin.from('personagens').select('estado_servidor').eq('id',pid).eq('user_id',user.id).maybeSingle();
      const partida=alvo?.estado_servidor?.combate;
      if(partida?.sala && partida.inicio>Date.now()-1800000) return responder({erro:'Termine a Party antes de excluir.'},400);
      if (!pid) return responder({ erro: 'Personagem inválido.' }, 400);
      const { error: erroDel } = await admin.from('personagens').delete().eq('id', pid).eq('user_id', user.id);
      if (erroDel) return responder({ erro: 'Não consegui excluir. Tente de novo.' }, 500);
      return responder({ resposta: { excluido: pid } });
    }
    // Edição única permanente de nick e aparência no lobby
    if (acao === 'editarPersonagem') {
      if (!pid) return responder({ erro: 'Personagem inválido.' }, 400);
      const { data: alvo, error: erroAlvo } = await admin.from('personagens').select('id, nome, aparencia').eq('id', pid).eq('user_id', user.id).maybeSingle();
      if (erroAlvo || !alvo) return responder({ erro: 'Personagem não encontrado.' }, 404);
      if (alvo.aparencia?.editado_uma_vez) return responder({ erro: 'Este personagem já utilizou a edição única.' }, 400);
      const cru = String(dados?.nome || '').normalize('NFD').replace(/[^A-Za-z]/g, ''), nome = cru.charAt(0).toUpperCase() + cru.slice(1).toLowerCase();
      if (!/^[A-Z][a-z]{4,13}$/.test(nome)) return responder({ erro: 'O nick tem de 5 a 14 letras, sem números, acentos ou espaços.' }, 400);
      const apIn = dados?.aparencia || {};
      const sexo = apIn.sexo === 'f' ? 'f' : 'm';
      const pele = typeof apIn.pele === 'string' && /^#[0-9a-fA-F]{6}$/.test(apIn.pele) ? apIn.pele : (alvo.aparencia?.pele || '#e5b896');
      const cabIn = apIn.cabelo || {};
      const cabelo = {
        estilo: typeof cabIn.estilo === 'string' && cabIn.estilo.length <= 24 ? cabIn.estilo : (alvo.aparencia?.cabelo?.estilo || 'curto'),
        cor: typeof cabIn.cor === 'string' && /^#[0-9a-fA-F]{6}$/.test(cabIn.cor) ? cabIn.cor : (alvo.aparencia?.cabelo?.cor || '#4a3426'),
      };
      const aparencia = { sexo, pele, cabelo, editado_uma_vez: true };
      const { data: atualizado, error: erroUpd } = await admin.from('personagens').update({ nome, aparencia }).eq('id', pid).eq('user_id', user.id).select().single();
      if (erroUpd) {
        return responder({ erro: erroUpd.code === '23505' ? 'Esse nome já está em uso.' : 'Erro ao salvar. Tente de novo.' }, erroUpd.code === '23505' ? 409 : 500);
      }
      return responder({ resposta: { personagem: atualizado } });
    }
    if (acao === 'entrarMundo') return await entrarMundo(admin, user, pid, dados);
    // a conta pode ter até 2 personagens: usa o escolhido no lobby (sempre da própria conta)
    let consulta = admin.from('personagens').select('*').eq('user_id', user.id);
    if (pid) consulta = consulta.eq('id', pid);
    const { data: linhas, error: erroLer } = await consulta.order('criado_em').limit(1);
    const linha = linhas && linhas[0];
    if (erroLer || !linha) return responder({ erro: 'Personagem não encontrado.' }, 404);

    const posse = linha.estado_servidor?.sessao;
    if (posse && posse !== sessao) return responder({ erro: 'Sua conta entrou em outro lugar. Recarregue a página para jogar por aqui.', outroLugar: true }, 409);

    const p = REGRAS.normalizar(linha);
    const ctx = {
      zonas: ZONAS_DADOS,
      agora: Date.now(), rnd: Math.random,
      novaSemente: () => crypto.getRandomValues(new Uint32Array(1))[0],
    };
    if(acao==='sessaoPX') return await sessaoPX(admin,p,dados||{},ctx);
    if(acao==='torre' && dados?.op==='premio') ctx.podioTorre=await podioTorrePX(admin,REGRAS.semanaDaTorre(ctx.agora)-1);
    // o prêmio do reino depende da conta de todos: manda as pinceladas desta pessoa e lê o total antes
    if(acao==='reino') ctx.reino=await reinoPX(admin,p.id,REGRAS.enviarReino(p,ctx.agora,true),ctx.agora);
    const luta=p.estado_servidor.combate;
    if(luta?.sala) {
      if(luta.inicio>ctx.agora-1800000) return responder({erro:'Batalha de Party em andamento.'},400);
      delete p.estado_servidor.combate;
    }
    const r = ACOES.executar(p, acao, dados || {}, ctx);
    if (r.erro) return responder({ erro: r.erro }, 400);

    const envios = REGRAS.enviarReino(p, ctx.agora), atualizar = {};
    for (const campo of ACOES.CAMPOS) atualizar[campo] = p[campo];
    await salvarPX(admin,null,0,null,[p],acao==='teleporte'); // só o teleporte muda a região; o resto não pode levar o boneco de volta
    if (r.resposta?.torre?.recorde === true) await anotarTorrePX(admin, p);
    const reino = ctx.reino || (envios.length ? await reinoPX(admin, p.id, envios, ctx.agora).catch(() => null) : null);
    return responder({ personagem: atualizar, resposta: reino ? { ...r.resposta, reino } : r.resposta });
  } catch (e) {
    if (e?.paraJogador) return responder({ erro: e.message }, 500);
    console.error('erro no servidor', e); // o detalhe fica só no registro do servidor
    return responder({ erro: 'Erro no servidor. Tente de novo.' }, 500);
  }
});
