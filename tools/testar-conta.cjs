// E-mail, pergunta secreta e troca de senha, com o servidor de verdade e um Supabase de mentira.
const vm=require('vm'),assert=require('assert/strict'),fs=require('fs');
const usuarios={velho:{id:'1',email:'velho@jogadores.reino',app_metadata:{}},outro:{id:'2',email:'ja@existe.com',app_metadata:{}}};
const senhas={},tabela=[],fichas=[];let atrapalhar=0;let atender,agora=Date.now();
const achar=id=>Object.values(usuarios).find(u=>u.id===id);
const from=(nome)=>{let novo=null;const filtros=[];const linhas=()=>(nome==='personagens'?fichas:tabela).filter(l=>filtros.every(([k,v])=>l[k]===v));
  const q={select:()=>q,order:()=>q,limit:()=>q,eq:(k,v)=>(filtros.push([k,v]),q),update:d=>(novo=d,q),
    async upsert(d){const i=tabela.findIndex(l=>l.user_id===d.user_id);if(i<0)tabela.push({livre_em:new Date(0).toISOString(),...d});else Object.assign(tabela[i],d);return {error:null}},
    async maybeSingle(){return {data:linhas()[0]?{...linhas()[0]}:null,error:null}},
    then(ok){const l=linhas();if(novo)l.forEach(x=>Object.assign(x,novo));ok({data:l.map(x=>structuredClone(x)),error:null})}};return q};
// igual ao px_salvar do banco: só grava se ninguém gravou no meio
const rpc=async(_,{fichas:novas})=>{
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
vm.runInContext(fonte,vm.createContext({console,createClient,crypto,Response,TextEncoder,Uint8Array,Date:Data,setTimeout,clearTimeout,Deno:{env:{get:()=>'x'},serve:f=>{atender=f}}}));
const pedir=async(acao,dados,token='',mais={})=>{const r=await atender({method:'POST',headers:{get:()=>token&&'Bearer '+token},json:async()=>({acao,dados,...mais})});return {s:r.status,...await r.json()}};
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
  // troca
  const T=(resposta,senha='novasenha1',e=email)=>pedir('trocarSenha',{email:e,resposta,senha});
  for(const s of ['curta1','semnumero','12345678',email,'x1'.repeat(40)])assert.equal((await T('toto da silva',s)).s,400);
  assert.equal(tabela[0].tentativas,0,'senha ruim gastou tentativa');
  assert.match((await T('rex')).erro,/Restam 4/);assert.equal(senhas['1'],undefined);
  assert.equal((await T(' TOTO  da silva. ')).resposta.trocada,true);assert.equal(senhas['1'],'novasenha1');assert.equal(tabela[0].tentativas,0);
  // chutes ao mesmo tempo gastam uma tentativa só, e os outros nem são conferidos
  const juntos=await Promise.all(Array.from({length:20},(_,i)=>T('chute'+i)));
  assert.equal(juntos.filter(r=>r.s===403).length,tabela[0].tentativas);assert.ok(tabela[0].tentativas<=5);
  while(tabela[0].tentativas<5)await T('nada');
  assert.equal((await T('toto da silva','outrasenha1')).s,429);assert.equal(senhas['1'],'novasenha1');
  assert.equal((await pedir('perguntaSecreta',{email})).s,429);
  agora+=3600001;while(tabela[0].tentativas<9)assert.equal((await T('nada')).s,403);
  assert.match((await T('nada')).erro,/24 horas/);agora+=3600001*2;assert.equal((await T('toto da silva')).s,429);
  agora+=3600001*23;assert.match((await T('nada')).erro,/24 horas/);agora+=3600001*25;
  assert.equal((await T('toto da silva','outrasenha1')).s,200);assert.equal(senhas['1'],'outrasenha1');assert.equal(tabela[0].tentativas,0);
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
  console.log('Conta em um lugar só OK');
  console.log('Conta: e-mail, pergunta e troca de senha OK');
})().catch(e=>{console.error(e);process.exit(1)});
