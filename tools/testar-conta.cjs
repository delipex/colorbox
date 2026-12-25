// E-mail, pergunta secreta e troca de senha, com o servidor de verdade e um Supabase de mentira.
const vm=require('vm'),assert=require('assert/strict'),fs=require('fs');
const usuarios={velho:{id:'1',email:'velho@jogadores.reino',app_metadata:{}},outro:{id:'2',email:'ja@existe.com',app_metadata:{}}};
const limite={},encerradas=[],reino=[];let reinoFora=false;const senhas={},tabela=[],fichas=[];let atrapalhar=0;let atender,agora=Date.now();
const achar=id=>Object.values(usuarios).find(u=>u.id===id);
const from=(nome)=>{let novo=null;const filtros=[];const linhas=()=>(nome==='personagens'?fichas:tabela).filter(l=>filtros.every(([k,v])=>l[k]===v));
  const q={select:()=>q,delete:()=>q,in:(_,v)=>(v.forEach(k=>delete limite[k]),q),order:()=>q,limit:()=>q,eq:(k,v)=>(filtros.push([k,v]),q),update:d=>(novo=d,q),
    async upsert(d){const i=tabela.findIndex(l=>l.user_id===d.user_id);if(i<0)tabela.push({livre_em:new Date(0).toISOString(),...d});else Object.assign(tabela[i],d);return {error:null}},
    async maybeSingle(){return {data:linhas()[0]?{...linhas()[0]}:null,error:null}},
    then(ok){const l=linhas();if(novo)l.forEach(x=>Object.assign(x,novo));ok({data:l.map(x=>structuredClone(x)),error:null})}};return q};
// igual ao px_salvar do banco: só grava se ninguém gravou no meio
const rpc=async(nome,d)=>{
  // a soma de todos fica no banco (supabase/etapa18.sql), que tem o seu próprio teste
  if(/^px_reino/.test(nome)){reino.push([nome,{...d}]);return reinoFora?{data:null,error:{message:'fora do ar'}}:{data:{semana:d.atual??d.s,semanas:{[d.atual??d.s]:{t:700,p:3,meta:1000}},top:[]},error:null};}
  if(nome==='px_encerrar_sessoes'){encerradas.push(d.dono);return {error:null};}
  // o mesmo que a função do banco (supabase/etapa12.sql), que tem o seu próprio teste
  if(nome==='px_tentativa'){const ks=[d.quem,d.rede,d.conta].filter(Boolean).map(k=>limite[k]||={erros:0,livre:0}),preso=Math.max(...ks.map(l=>l.livre))-agora;
    if(preso>0)return {data:{espera:Math.ceil(preso/1000)},error:null};ks.forEach(l=>l.erros++);const l=limite[d.quem]||{};if(l.erros===5||l.erros>=10)l.livre=agora+(l.erros>=10?24:1)*36e5;
    if(limite[d.conta]?.erros>=30)limite[d.conta].livre=agora+864e5;if(limite[d.rede]?.erros>=40)limite[d.rede].livre=agora+864e5;return {data:{n:l.erros},error:null};}
  const novas=d.fichas;
  if(atrapalhar>0){atrapalhar--;fichas.forEach(f=>f.revisao_px++);}
  const pares=novas.map(n=>[fichas.find(f=>f.id===n.id&&f.user_id===n.user_id&&f.revisao_px===n.revisao_px),n]);
  if(pares.some(([f])=>!f))return {error:{message:'Conflito'}};
  for(const [f,n] of pares)Object.assign(f,JSON.parse(JSON.stringify(n)),{revisao_px:f.revisao_px+1});
  return {error:null};
};
const createClient=()=>({from,rpc,auth:{
  async getUser(t){return {data:{user:usuarios[t]?structuredClone(usuarios[t]):null}}},
  admin:{async getUserById(id){return {data:{user:achar(id)}}},async updateUserById(id,d){
    if(d.email&&Object.values(usuarios).some(u=>u.id!==id&&u.email===d.email))return {data:{user:null},error:{code:'email_exists',message:'x'}};
    const u=achar(id);if(d.email)u.email=d.email;if(d.password)senhas[id]=d.password;if(d.app_metadata)Object.assign(u.app_metadata,d.app_metadata);
    return {data:{user:structuredClone(u)},error:null};
  }}}});
class Data extends Date{constructor(...a){a.length?super(...a):super(agora)}static now(){return agora}}
const fonte=fs.readFileSync('supabase/functions/jogo/index.ts','utf8').replace(/^import .*createClient.*$/m,'');
const contexto=vm.createContext({console,createClient,crypto,Response,TextEncoder,Uint8Array,Date:Data,setTimeout,clearTimeout,Deno:{env:{get:()=>'x'},serve:f=>{atender=f}}});vm.runInContext(fonte,contexto);
let ip="1.1.1.1",bruto;
const pedir=async(acao,dados,token='',mais={})=>{const r=await atender({method:'POST',headers:{get:h=>/^auth/i.test(h)?token&&'Bearer '+token:h==='cf-connecting-ip'?ip:null},text:async()=>bruto??JSON.stringify({acao,dados,...mais})});return {s:r.status,...await r.json()}};
(async()=>{
  const bom={pergunta:'bicho',resposta:'Totó da Silva'},P=(d,t='velho')=>pedir('protegerConta',{...bom,...d},t);
  // cadastro
  assert.equal((await P({email:'a@b.com'},'ninguem')).s,401);
  for(const ruim of ['','abc','a@b','a b@c.com','x@jogadores.reino','<b>@c.com',{},null,'a'.repeat(260)+'@c.com'])assert.equal((await P({email:ruim})).s,400,String(ruim));
  for(const d of [{pergunta:''},{pergunta:'<b>'},{resposta:' . '},{resposta:'ab'},{resposta:null}])assert.equal((await P({email:'fulano@gmail.com',...d})).s,400);
  assert.equal((await P({email:'JA@existe.com'})).s,409);
  assert.equal(usuarios.velho.email,'velho@jogadores.reino');assert.equal(tabela.length,0);
  assert.equal((await P({email:'  Fulano+1@Gmail.com '})).resposta.email,'fulano+1@gmail.com');
  assert.equal(usuarios.velho.email,'fulano+1@gmail.com');assert.equal(usuarios.velho.app_metadata.pergunta,true);
  assert.ok(!/tot/i.test(JSON.stringify(tabela)),'resposta guardada em texto');
  const antes=JSON.stringify(tabela);
  await P({email:'novo@gmail.com',resposta:'invasor'});assert.equal(JSON.stringify(tabela),antes,'cadastro trocado depois de pronto');assert.equal(usuarios.velho.email,'fulano+1@gmail.com');
  assert.equal((await P({email:'ignorado@x.com'},'outro')).resposta.email,'ja@existe.com');
  // pergunta
  const email='fulano+1@gmail.com';
  assert.deepEqual((await pedir('perguntaSecreta',{email:'FULANO+1@gmail.com'})).resposta,{pergunta:'bicho'});
  assert.equal((await pedir('perguntaSecreta',{email:'nada@gmail.com'})).s,404);
  // ninguém testa uma lista de e-mails; quem tem conta continua achando a sua pergunta
  ip='5.5.5.5';let achados=0;for(let i=0;i<60;i++)if((await pedir('perguntaSecreta',{email:'lista'+i+'@gmail.com'})).s===404)achados++;
  assert.equal(achados,40);assert.equal((await pedir('perguntaSecreta',{email})).s,200);ip='1.1.1.1';for(const k in limite)delete limite[k];
  // pedidos tortos não derrubam nem mostram detalhe interno
  for(const [b,s] of [['{',400],['null',401],['[]',401],['x'.repeat(300001),413]]){bruto=b;assert.equal((await pedir()).s,s,b.slice(0,9));}bruto=undefined;
  // troca
  const T=(resposta,senha='novasenha1',e=email,aparelho)=>pedir('trocarSenha',{email:e,resposta,senha,aparelho}),gastas=()=>Math.max(0,...Object.values(limite).map(l=>l.erros));
  for(const s of ['curta1','semnumero','12345678',email,'x1'.repeat(40)])assert.equal((await T('toto da silva',s)).s,400);
  assert.equal(gastas(),0,'senha ruim gastou tentativa');
  assert.match((await T('rex')).erro,/Restam 4/);assert.equal(senhas['1'],undefined);
  assert.equal((await T(' TOTO  da silva. ')).resposta.trocada,true);assert.equal(senhas['1'],'novasenha1');assert.deepEqual(encerradas,['1'],'sessões antigas continuaram abertas');
  assert.ok(!Object.keys(limite).some(k=>/1\.1\.1|fulano/.test(k)),'IP ou e-mail guardado');for(const k in limite)delete limite[k];
  // chutes ao mesmo tempo gastam uma tentativa só, e os outros nem são conferidos
  const juntos=await Promise.all(Array.from({length:20},(_,i)=>T('chute'+i)));
  assert.equal(juntos.filter(r=>r.s===403).length,5);assert.equal(gastas(),5);
  assert.equal((await T('toto da silva','outrasenha1')).s,429);assert.equal(senhas['1'],'novasenha1');
  // quem erra não prende o dono, que está em outra rede; e o dono não limpa o castigo de quem errou
  ip='2.2.2.2';assert.equal((await pedir('perguntaSecreta',{email})).s,200);assert.equal((await T('toto da silva','donosenha1')).s,200);assert.equal(senhas['1'],'donosenha1');
  ip='1.1.1.1';assert.equal((await T('toto da silva')).s,429);
  agora+=3600001;for(let i=6;i<10;i++)assert.equal((await T('nada')).s,403);
  assert.match((await T('nada')).erro,/24 horas/);agora+=3600001*2;assert.equal((await T('toto da silva')).s,429);
  agora+=3600001*23;assert.match((await T('nada')).erro,/24 horas/);agora+=3600001*25;
  assert.equal((await T('toto da silva','outrasenha1')).s,200);assert.equal(senhas['1'],'outrasenha1');
  // muitas redes contra a mesma conta: há um teto, mas o aparelho em que o dono já jogou continua podendo
  fichas.push({id:'d1',user_id:'1',nome:'Dono',classe:'lamina',nivel:1,estado_servidor:{},revisao_px:0,zona:'clareira',x:1,y:1});
  const prova=(await pedir('entrarMundo',{sessao:'d'.repeat(20)},'velho',{personagem:'d1'})).resposta.aparelho;fichas.length=0;assert.match(prova,/^[a-f0-9]{64}$/);
  for(let i=0;i<30;i++){ip='9.9.9.'+i;await T('chute')}ip='3.3.3.3';assert.equal((await T('toto da silva')).s,429);
  for(const falsa of ['x',null,{},prova.replace(/./,c=>c==='a'?'b':'a')])assert.equal((await T('toto da silva','novasenha1',email,falsa)).s,429);
  assert.equal((await T('errada','novasenha1',email,prova)).s,403);assert.equal((await T('toto da silva','novasenha1',email,prova)).s,200);ip='1.1.1.1';
  // uma conta em um lugar só: a última entrada vale, nos dois personagens da conta
  for(const [id,dono] of [['p1','1'],['p2','1'],['q1','2']])fichas.push({id,user_id:dono,nome:'Teste'+id,classe:'lamina',nivel:20,xp:0,matizes:{},inventario:{},equipados:{},profissoes:{},estado_servidor:{},revisao_px:0,zona:'clareira',x:42,y:42});
  const A='a'.repeat(20),B='b'.repeat(20),entra=(s,id='p1',t='velho')=>pedir('entrarMundo',{sessao:s},t,{personagem:id}),age=(s,id='p1',t='velho')=>pedir('ativas',{lista:[]},t,{personagem:id,sessao:s});
  assert.notEqual((await age(undefined)).s,409,'página antiga não pode parar antes da primeira entrada');
  for(const ruim of [undefined,'','curta','x y'.repeat(9),{},[A],'a'.repeat(65)])assert.equal((await entra(ruim)).s,400);
  assert.equal((await entra(A,'q1')).s,404,'entrou com personagem de outra conta');assert.equal(fichas[2].estado_servidor.sessao,undefined);
  const r1=await entra(A);assert.equal(r1.s,200);assert.deepEqual(r1.resposta.ids,['p1','p2']);assert.equal(r1.personagem.zona,'clareira');
  assert.ok(!(await age(A)).outroLugar);assert.equal((await entra(B,'p2')).s,200);
  for(const [s,id] of [[A,'p1'],[A,'p2'],[undefined,'p1']]){const r=await age(s,id);assert.equal(r.s,409);assert.equal(r.outroLugar,true);}
  assert.equal((await pedir('sessaoPX',{op:'party'},'velho',{personagem:'p1',sessao:A})).outroLugar,true);
  assert.ok(!(await age(B)).outroLugar&&!(await age(undefined,'q1','outro')).outroLugar);
  atrapalhar=2;assert.equal((await entra(A)).s,200,'não insistiu quando o outro lugar gravou no meio');assert.equal((await age(B)).outroLugar,true);
  atrapalhar=9;assert.equal((await entra(B)).s,409);atrapalhar=0;assert.ok(!(await age(A)).outroLugar);
  // O reino recupera a cor: ao entrar no jogo, o que faltava mandar vai para o banco; a soma volta na resposta. Banco fora do ar não impede ninguém de entrar.
  {const f=fichas[0],s=vm.runInContext('REGRAS.semanaDoReino()',contexto);f.estado_servidor.reino={semana:s,total:37,enviado:30,pego:0,regioes:{}};reino.length=0;
    let r=await entra(A);assert.equal(r.resposta.reino.semanas[s].t,700);assert.deepEqual(reino,[['px_reino_somar',{s,quem:'p1',n:37,atual:s}]]);assert.equal(fichas[0].estado_servidor.reino.enviado,37);
    reino.length=0;r=await entra(A);assert.deepEqual(reino,[['px_reino',{s}]],'nada novo: só lê');
    reino.length=0;r=await pedir('reino',{op:'premio'},'velho',{personagem:'p1',sessao:A});assert.equal(r.s,200,JSON.stringify(r));assert.equal(r.resposta.moedas,2*25*fichas[0].nivel);assert.ok(r.resposta.reino);assert.equal(fichas[0].estado_servidor.reino.pego,2);
    assert.equal((await pedir('reino',{op:'premio',reino:{semanas:{[s]:{t:9e9,p:1,meta:1}}}},'velho',{personagem:'p1',sessao:A})).s,400,'a conta não pode vir do navegador');
    reinoFora=true;r=await entra(A);assert.equal(r.s,200);assert.equal(r.resposta.reino,null);assert.equal((await pedir('reino',{op:'premio'},'velho',{personagem:'p1',sessao:A})).s,400);reinoFora=false;}
  console.log('Conta em um lugar só OK');
  console.log('Conta: e-mail, pergunta e troca de senha OK');
})().catch(e=>{console.error(e);process.exit(1)});
