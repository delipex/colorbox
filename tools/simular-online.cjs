// Simula o jogo online neste computador: o servidor de verdade (supabase/functions/jogo) com um banco de mentira na memória.
// Uso: node tools/simular-online.cjs → http://localhost:8090/?u=1 (abra duas abas; ?u=2, ?u=3... são outras contas)
// http://localhost:8090/quatro abre quatro contas lado a lado. ATRASO=1 imita a distância até o servidor; AVISO=nao perde de propósito a jogada pronta.
// Nada aqui fala com o Supabase nem com o jogo no ar. Rode "node supabase/montar-funcao.js" antes, se mudou o servidor.
const http=require('http'),fs=require('fs'),path=require('path'),vm=require('vm');
const RAIZ=path.join(__dirname,'..'),PORTA=Number(process.env.PORTA)||8090;
const T={personagens:[],prizmax_salas:[],seguranca_conta:[]};let n=0;
const usuario=t=>({id:'u'+t,email:`jogador${t}@exemplo.com`,app_metadata:{pergunta:true}});
const uuid=()=>`00000000-0000-4000-8000-${String(++n).padStart(12,'0')}`;
const novo=(d)=>({id:uuid(),nivel:1,xp:0,matizes:{},pontos_livres:0,inventario:{},equipados:{},profissoes:{},estado_servidor:{},revisao_px:0,zona:'clareira',x:42,y:42,visto_em:null,criado_em:new Date(Date.now()+n).toISOString(),...d});
for(let u=1;u<5;u++)['lamina','tecelao'].forEach((classe,i)=>T.personagens.push(novo({user_id:'u'+u,nome:['Alfa','Beta','Gama','Delta'][u-1]+(i?'Dois':'Um'),classe,slot:i+1,nivel:20,pontos_livres:38,matizes:{}})));
function consulta({tabela,op='select',filtros=[],dados,limite}){
  const t=T[tabela]||(T[tabela]=[]);
  let l=t.filter(x=>filtros.every(([o,k,v])=>o==='eq'?x[k]===v:o==='gt'?x[k]&&x[k]>v:o==='in'?v.includes(x[k]):true));
  if(op==='upsert'){const v=t.find(x=>x.semana===dados.semana&&x.personagem===dados.personagem);if(v)Object.assign(v,dados);else t.push({...dados});}
  if(op==='insert'){const x=novo(dados);t.push(x);l=[x];}
  if(op==='update')l.forEach(x=>{if(['inventario','equipados','estado_servidor','nivel','xp','matizes','pontos_livres','profissoes'].some(k=>k in dados))x.revisao_px++;Object.assign(x,structuredClone(dados));});
  if(op==='delete')T[tabela]=t.filter(x=>!l.includes(x));
  return structuredClone(limite?l.slice(0,limite):l).map(x=>({...x,sessao:x.estado_servidor?.sessao}));
}
function pxSalvar({sala,versao_atual,conteudo,fichas}){
  const pares=fichas.map(f=>[T.personagens.find(p=>p.id===f.id&&p.user_id===f.user_id&&p.revisao_px===f.revisao_px),f]);
  const s=sala&&T.prizmax_salas.find(x=>x.id===sala&&x.versao===versao_atual);
  if(pares.some(([p])=>!p)||(sala&&versao_atual!==0&&!s))return {error:{message:'Conflito'}};
  if(sala&&versao_atual===0)T.prizmax_salas.push({id:sala,dados:structuredClone(conteudo),versao:1,expira:new Date(Date.now()+18e5).toISOString()});
  else if(s)Object.assign(s,{dados:structuredClone(conteudo),versao:s.versao+1});
  for(const [p,f] of pares){const rev=p.revisao_px;for(const [k,v] of Object.entries(structuredClone(f)))if(v!=null)p[k]=v;p.revisao_px=rev+1;}
  return {error:null};
}
// o mesmo jeito de consultar do Supabase; "rodar" decide se é direto (servidor) ou pela rede (navegador)
const CLIENTE=`(rodar)=>(tabela)=>{const c={tabela,filtros:[]};const um=(f)=>rodar(c).then(l=>({data:l[0]??null,error:!l[0]&&f?{message:'nada'}:null}));
 const q={select:()=>q,order:()=>q,or:()=>q,neq:()=>q,ilike:()=>q,is:()=>q,not:()=>q,gte:()=>q,limit:(x)=>(c.limite=x,q),eq:(k,v)=>(c.filtros.push(['eq',k,v]),q),gt:(k,v)=>(c.filtros.push(['gt',k,v]),q),in:(k,v)=>(c.filtros.push(['in',k,v]),q),
 update:(d)=>(c.op='update',c.dados=d,q),insert:(d)=>(c.op='insert',c.dados=d,q),upsert:(d)=>(c.op='upsert',c.dados=d,q),delete:()=>(c.op='delete',q),single:()=>um(1),maybeSingle:()=>um(0),then:(ok,ru)=>rodar(c).then(l=>ok({data:l,error:null}),ru)};return q}`;
// o que o banco deixa o navegador ler (supabase/etapa13.sql)
const PUBLICO=['id','nome','classe','nivel','xp','x','y','zona','slot','aparencia','matizes','profissoes','visto_em'];
const publico=x=>Object.fromEntries(PUBLICO.map(k=>[k,x[k]]));
// a soma do reino, igual a supabase/etapa18.sql
function rpcReino(nome,d){
  const R=T.reino||=[],M=T.reino_semanas||={},ajuda=s=>R.filter(l=>l.semana===s&&l.pontos>=30).length,soma=s=>R.filter(l=>l.semana===s).reduce((a,l)=>a+l.pontos,0);
  const meta=s=>M[s]??Math.max(1000,Math.ceil(Math.max(250*ajuda(s-1),.7*soma(s-1))/50)*50);
  if(nome==='px_reino_somar'){M[d.s]??=meta(d.s);const l=R.find(x=>x.semana===d.s&&x.personagem===d.quem);if(l)l.pontos=Math.max(l.pontos,d.n);else R.push({semana:d.s,personagem:d.quem,pontos:d.n});}
  const s=d.atual??d.s,semanas={};for(let i=0;i<4;i++)semanas[s-i]={t:soma(s-i),p:ajuda(s-i),meta:meta(s-i)};
  return {semana:s,semanas,top:R.filter(l=>l.semana===s).sort((a,b)=>b.pontos-a.pontos).slice(0,5).map(l=>{const p=T.personagens.find(x=>x.id===l.personagem);return {nome:p.nome,classe:p.classe,nivel:p.nivel,pontos:l.pontos}})};
}
function rpcNavegador(uid,nome,d){
  if(nome==='px_reino')return rpcReino(nome,d);
  if(nome==='px_minhas_fichas')return T.personagens.filter(p=>p.user_id===uid);
  const p=T.personagens.find(x=>x.id===d.quem);
  if(nome==='px_falar')return p&&p.user_id===uid?{__envio:{id:p.id,nome:p.nome,texto:String(d.texto).slice(0,120),cor:d.matiz,canal:d.onde}}:'Personagem não encontrado.';
  if(nome==='px_grupo')return p&&p.user_id===uid?{__envio:d.para.map(para=>({tipo:d.tipo,de:p.id,para,nome:p.nome,nivel:p.nivel,classe:p.classe,zona:p.zona,sala:d.sala,membros:d.membros})),__evento:'grupo'}:'Personagem não encontrado.';
  if(!p)return null;
  if(nome==='px_posse')return p.user_id===uid?p.estado_servidor.sessao||null:null;
  if(nome==='px_ver_jogador')return {...publico(p),equipados:p.equipados,inventario:{materiais:{},itens:(p.inventario.itens||[]).filter(i=>Object.values(p.equipados).includes(i.id))},estado_servidor:{ramo:p.estado_servidor.ramo}};
  return null;
}
// a jogada pronta da luta em grupo: do servidor para quem está na sala (supabase/etapa19.sql)
const ouvintes=new Set(),LONGE=process.env.ATRASO?70:0,espera=ms=>new Promise(ok=>setTimeout(ok,ms));
const naLuta=(uid,topico)=>T.prizmax_salas.some(s=>'px-luta-'+s.id===topico&&T.personagens.some(p=>p.user_id===uid&&s.dados.convites.includes(p.id)));
async function avisar(url,{body}){
  if(!url.endsWith('/realtime/v1/api/broadcast'))throw Error('endereço desconhecido: '+url);
  if(process.env.AVISO!=='nao')for(const m of JSON.parse(body).messages)setTimeout(()=>{for(const o of ouvintes)if(m.private&&naLuta(o.uid,m.topic))o.res.write('data: '+JSON.stringify(m)+'\n\n')},LONGE+LONGE/2);
  return {ok:true};
}
let atender;
const createClient=()=>({from:vm.runInNewContext(CLIENTE)(async c=>consulta(c)),rpc:async(nome,d)=>nome==='px_salvar'?pxSalvar(d):{data:/^px_reino/.test(nome)?rpcReino(nome,d):null,error:null},auth:{async getUser(t){return {data:{user:/^\d+$/.test(t)?usuario(t):null}}},admin:{async getUserById(id){return {data:{user:usuario(id.slice(1))}}}}}});
vm.runInContext(fs.readFileSync(path.join(RAIZ,'supabase/functions/jogo/index.ts'),'utf8').replace(/^import .*createClient.*$/m,''),
  vm.createContext({console,createClient,fetch:avisar,AbortSignal,crypto,Response,TextEncoder,Uint8Array,Uint32Array,structuredClone,setTimeout,clearTimeout,Deno:{env:{get:()=>'x'},serve:f=>{atender=f}}}));
const NAVEGADOR=`window.cena=n=>jogo.scene.getScene(n);window.supabase={createClient(){const u=new URLSearchParams(location.search).get('u')||'1',user={id:'u'+u,email:'jogador'+u+'@exemplo.com',app_metadata:{pergunta:true}},session={access_token:u,user};
 const from=(${CLIENTE})(c=>fetch('/__db',{method:'POST',body:JSON.stringify({...c,dados:c.op==='insert'?{...c.dados,user_id:user.id}:c.dados})}).then(r=>r.json()));
 const rpc=(nome,d)=>fetch('/__rpc',{method:'POST',body:JSON.stringify({uid:user.id,nome,d})}).then(r=>r.json()).then(data=>{if(data?.__envio){const b=new BroadcastChannel('sim:'+'px-chat');for(const payload of [].concat(data.__envio))b.postMessage({t:'b',p:{event:data.__evento||'chat',payload}});b.close();data=null}return {data,error:null}});
 const abertos=new Set();new EventSource('/__avisos?u='+u).onmessage=({data})=>{const m=JSON.parse(data);for(const c of abertos)if(c.nome===m.topic&&c.privado)c.disp('broadcast',m.event,{event:m.event,payload:m.payload})};
 return {from,rpc,realtime:{setAuth(){}},auth:{getSession:async()=>({data:{session}}),refreshSession:async()=>({data:{session,user}}),getUser:async()=>({data:{user}}),signOut:async()=>{},onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},
 functions:{async invoke(nome,{body}){const r=await fetch('/functions/v1/'+nome,{method:'POST',headers:{Authorization:'Bearer '+u},body:JSON.stringify(body)});return r.ok?{data:await r.json(),error:null}:{data:null,error:{name:'FunctionsHttpError',context:r}}}},
 channel(nome,op={}){const eu=Math.random().toString(36).slice(2),chave=op.config?.presence?.key||eu,bc=new BroadcastChannel('sim:'+nome),ou=[],est=new Map();let meu=null;
  const disp=(t,e,p)=>ou.filter(o=>o.t===t&&(o.e===e||o.e==='*')).forEach(o=>o.f(p));
  const estado=()=>{const r={};for(const v of est.values())(r[v.k]||(r[v.k]=[])).push(v.d);return r};
  const muda=(id,k,d)=>{if(d)est.set(id,{k,d});else est.delete(id);disp('presence',d?'join':'leave',{key:k,newPresences:d?[d]:[]});disp('presence','sync',{})};
  bc.onmessage=({data:m})=>{if(m.t==='b')disp('broadcast',m.p.event,m.p);else if(m.t==='oi'){if(meu)bc.postMessage({t:'p',id:eu,k:chave,d:meu})}else muda(m.id,m.k,m.d)};
  const reg={nome,disp,privado:!!op.config?.private};abertos.add(reg);
  const c={topic:'realtime:'+nome,on(t,{event},f){ou.push({t,e:event,f});return c},subscribe(f){setTimeout(()=>{bc.postMessage({t:'oi'});f&&f('SUBSCRIBED')},60);return c},async send(p){if(op.config?.private)return 'error';await new Promise(ok=>setTimeout(ok,${LONGE*2}));bc.postMessage({t:'b',p});return 'ok'},
   async track(d){meu=d;muda(eu,chave,d);bc.postMessage({t:'p',id:eu,k:chave,d})},async untrack(){meu=null;bc.postMessage({t:'p',id:eu,k:chave,d:null})},presenceState:estado,async unsubscribe(){c.fim()},fim(){abertos.delete(reg);try{bc.close()}catch{}}};
  addEventListener('pagehide',()=>{if(meu)bc.postMessage({t:'p',id:eu,k:chave,d:null})});return c},async removeChannel(c){await c.untrack();c.fim()}}}};`;
const TIPOS={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.css':'text/css','.webmanifest':'application/json','.woff2':'font/woff2'};
http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://x');let corpo='';for await(const p of req)corpo+=p;
  const manda=(s,t,b)=>{res.writeHead(s,{'Content-Type':t,'Cache-Control':'no-store'});res.end(b)};
  try{
    if(u.pathname==='/__db')return manda(200,'application/json',JSON.stringify(consulta(JSON.parse(corpo)).map(publico)));
    if(u.pathname==='/__rpc'){const {uid,nome,d}=JSON.parse(corpo);return manda(200,'application/json',JSON.stringify(rpcNavegador(uid,nome,d||{})));}
    if(u.pathname.startsWith('/functions/v1/')){
      if(req.method==='OPTIONS')return manda(200,'text/plain','ok');
      if(LONGE)await espera(LONGE*2);
      const r=await atender({method:'POST',headers:{get:h=>req.headers[h.toLowerCase()]||''},text:async()=>corpo});
      const texto=await r.text();if(LONGE)await espera(LONGE);
      return manda(r.status,'application/json',texto);
    }
    if(u.pathname==='/__avisos'){
      res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store'});res.write(':\n\n');
      const o={uid:'u'+(u.searchParams.get('u')||'1'),res};ouvintes.add(o);req.on('close',()=>ouvintes.delete(o));return;
    }
    if(u.pathname==='/quatro')return manda(200,TIPOS['.html'],'<body style="margin:0;display:grid;grid-template:1fr 1fr/1fr 1fr;height:100vh">'+[1,2,3,4].map(n=>'<iframe style="border:0;width:100%;height:100%" src="/?u='+n+'"></iframe>').join(''));
    if(u.pathname==='/__navegador.js')return manda(200,TIPOS['.js'],NAVEGADOR);
    if(u.pathname==='/config.js')return manda(200,TIPOS['.js'],fs.readFileSync(path.join(RAIZ,'config.js'),'utf8').replace(/SUPABASE_URL\s*:\s*(['"]).*?\1/,`SUPABASE_URL:'http://localhost:${PORTA}'`).replace(/SUPABASE_KEY\s*:\s*(['"]).*?\1/,"SUPABASE_KEY:'simulado'"));
    const arq=path.join(RAIZ,decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));
    if(!arq.startsWith(RAIZ+path.sep)||!fs.existsSync(arq))return manda(404,'text/plain','não achei');
    let b=fs.readFileSync(arq);
    if(u.pathname==='/')b=b.toString('utf8').replace(/<script[^>]*supabase-js[^>]*><\/script>/,'<script src="/__navegador.js"></script>');
    manda(200,TIPOS[path.extname(arq)]||'application/octet-stream',b);
  }catch(e){console.error(e);manda(500,'text/plain',String(e))}
}).listen(PORTA,'127.0.0.1',()=>console.log('Simulador em http://localhost:'+PORTA+'/?u=1'));
