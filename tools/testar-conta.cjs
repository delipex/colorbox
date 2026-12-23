// E-mail, pergunta secreta e troca de senha, com o servidor de verdade e um Supabase de mentira.
const vm=require('vm'),assert=require('assert/strict'),fs=require('fs');
const usuarios={velho:{id:'1',email:'velho@jogadores.reino',app_metadata:{}},outro:{id:'2',email:'ja@existe.com',app_metadata:{}}};
const senhas={},tabela=[];let atender,agora=Date.now();
const achar=id=>Object.values(usuarios).find(u=>u.id===id);
const from=()=>{let novo=null;const filtros=[];const linhas=()=>tabela.filter(l=>filtros.every(([k,v])=>l[k]===v));
  const q={select:()=>q,eq:(k,v)=>(filtros.push([k,v]),q),update:d=>(novo=d,q),
    async upsert(d){const i=tabela.findIndex(l=>l.user_id===d.user_id);if(i<0)tabela.push({livre_em:new Date(0).toISOString(),...d});else Object.assign(tabela[i],d);return {error:null}},
    async maybeSingle(){return {data:linhas()[0]?{...linhas()[0]}:null,error:null}},
    then(ok){const l=linhas();if(novo)l.forEach(x=>Object.assign(x,novo));ok({data:l.map(x=>({...x})),error:null})}};return q};
const createClient=()=>({from,auth:{
  async getUser(t){return {data:{user:usuarios[t]?structuredClone(usuarios[t]):null}}},
  admin:{async getUserById(id){return {data:{user:achar(id)}}},async updateUserById(id,d){
    if(d.email&&Object.values(usuarios).some(u=>u.id!==id&&u.email===d.email))return {data:{user:null},error:{code:'email_exists',message:'x'}};
    const u=achar(id);if(d.email)u.email=d.email;if(d.password)senhas[id]=d.password;if(d.app_metadata)Object.assign(u.app_metadata,d.app_metadata);
    return {data:{user:structuredClone(u)},error:null};
  }}}});
class Data extends Date{constructor(...a){a.length?super(...a):super(agora)}static now(){return agora}}
const fonte=fs.readFileSync('supabase/functions/jogo/index.ts','utf8').replace(/^import .*createClient.*$/m,'');
vm.runInContext(fonte,vm.createContext({console,createClient,crypto,Response,TextEncoder,Uint8Array,Date:Data,setTimeout,clearTimeout,Deno:{env:{get:()=>'x'},serve:f=>{atender=f}}}));
const pedir=async(acao,dados,token='')=>{const r=await atender({method:'POST',headers:{get:()=>token&&'Bearer '+token},json:async()=>({acao,dados})});return {s:r.status,...await r.json()}};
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
  console.log('Conta: e-mail, pergunta e troca de senha OK');
})().catch(e=>{console.error(e);process.exit(1)});
