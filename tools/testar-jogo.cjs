// Rode na raiz com Node 22+ usando node tools/testar-jogo.cjs
// A função jogo usa aqui um banco em memória. Não abre sessão nem altera contas.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),read=f=>fs.readFileSync(f,'utf8');
for(const f of fs.readdirSync('src').filter(f=>f.endsWith('.js'))) new vm.Script(read('src/'+f),{filename:f});
const avisos=[]; // o que o servidor manda pronto para quem está na luta em grupo
const ctx=vm.createContext({console,structuredClone,crypto,Response,URL,Date,AbortSignal,Deno:{serve(){},env:{get:()=>'https://x.test'}},
  fetch:async(url,o)=>{assert.equal(url,'https://x.test/realtime/v1/api/broadcast');avisos.push(...JSON.parse(o.body).messages);return {ok:true}}});
vm.runInContext(['src/mapa.js','src/regras.js','src/acoes.js','supabase/funcao-entrada.js'].map(read).join('\n')+'\nglobalThis.reg=REGRAS;globalThis.mb=mulberry32;globalThis.z=ZONAS_DADOS;globalThis.ac=ACOES;',ctx);
const R=ctx.reg;
console.log('Catálogo',R.ARSENAL.length,'Zonas',Object.keys(ctx.z).length);
for(const [id,z] of Object.entries(ctx.z))for(const m of z.monstros)assert.ok(R.MONSTROS[m.tipo],id+' '+m.tipo);
for(const tipo of ['gargula_prisma_elite','tita_cristal_elite','cacador_cinzento_elite'])assert.ok(ctx.z.serra_prisma.monstros.some(m=>m.tipo===tipo),tipo);
assert.equal(new Set(R.ARSENAL.map(it=>it.codigo)).size,880);
const rows=new Map(), rooms=new Map(),copy=structuredClone;
const admin={from(t){let key;return {select(){return this},eq(k,v){key=v;return this},maybeSingle(){return {data:copy(rooms.get(key))}},in(k,ids){return {data:ids.map(id=>copy(rows.get(id)))}}}},rpc(name,{sala,versao_atual,conteudo,fichas}){
assert.equal(rooms.get(sala)?.versao||0,versao_atual);rooms.set(sala,JSON.parse(JSON.stringify({versao:versao_atual+1,dados:conteudo,expira:new Date(Date.now()+1800000)})));
for(let f of fichas)Object.assign(rows.get(f.id),copy(f));return {}}};
const zona='serra_prisma',idx=ctx.z[zona].monstros.findIndex(m=>m.tipo==='mae_prisma');
const ids=['guardiao','lamina','atirador','tecelao'].map((classe,i)=>{
const id=crypto.randomUUID(),p=R.normalizar({id,user_id:crypto.randomUUID(),zona,classe,nome:'QA'+i,nivel:55,matizes:{anil:20}});
rows.set(id,p);return id});
let opts={zonas:ctx.z,rnd:()=>.32,agora:Date.now(),novaSemente:()=>4321};

{
  const q=R.normalizar({classe:'guardiao',nivel:30,matizes:{anil:12}});
  const chamar=dados=>ctx.ac.executar(q,'contrato',dados,opts);
  const ini={id:'inicial',runa:'runa_anil'};
  assert.ok(chamar(ini).erro);
  const optsAntes=opts;opts={...opts,agora:Math.floor(Date.now()/172800000)*172800000+15*36e5};if(!R.contratos(q,opts.agora)[1].nome.includes('minério'))opts.agora+=864e5; // num dia de minério
  for(let n=0;n<5;n++)R.contratos(q,opts.agora,'minerar');
  const t=R.contratos(q,opts.agora)[1];
  assert.ok(chamar(t).resposta);assert.ok(chamar(t).erro);
  assert.equal(R.contratos(q,opts.agora+86400000)[1].feito,0);opts=optsAntes;
  assert.ok(ctx.z.planalto_astral.monstros.some(m=>m.tipo==='cinzento_devorador'));
  assert.ok(vm.runInContext("Object.keys(ZONAS).filter(k=>ZONAS[k].dungeon).every(k=>[0,1,2,3,4,5,6].every(f=>listaMonstros(gerarZona(k,342).mapa,k,342,f).every(m=>!REGRAS.MONSTROS[m.tipo].raid)))",ctx));
  let seed=12;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  let runas=0,gen=0;
  for(let n=0;n<5000;n++){
    const d=R.premios(q,['desbotado'],rnd,1,'clareira');
    if(Object.keys(d.drops).some(k=>k.startsWith('runa_')))runas++;
    for(const it of d.reliquias)if(it.generalista){gen++;assert.ok(!it.matiz&&!it.cor&&!it.conjunto);}
  }
  console.log('5000 desbotados',runas,'runas',gen,'generalistas');
  assert.ok(gen>80&&gen<300&&runas===0,'Taxa esperada ~3.5%: '+gen);
  // antes do Nv 15: um conjunto por tipo e um kit de arma por classe, tanto na oficina quanto nos monstros
  const iniciais=Object.values(R.RECEITAS).filter(r=>R.emUso(r)&&R.nivelRequeridoEquip(r)<15);
  assert.equal(new Set(iniciais.map(r=>r.slot+(r.classe||R.tipoEquipDe(r)))).size,iniciais.length,'peça inicial repetida');
  for(const classe of ['lamina','guardiao','atirador','tecelao'])for(const [t,m] of Object.entries(R.MONSTROS))for(let i=0;i<60;i++)
    for(const it of R.premios({...copy(q),classe,nivel:m.nivel},[t],rnd,3,'clareira').reliquias)
      assert.ok(m.nivel<15?iniciais.includes(R.RECEITAS[it.receita]):R.nivelRequeridoEquip(it)>=15,t+' soltou '+it.nome);
  assert.equal(Object.keys(R.RUNAS_ITEM).length,12);
  for(const def of [...R.ARSENAL,...Object.values(R.RECEITAS),...Object.values(R.RELIQUIAS)]){
    assert.ok(def.generalista&&!def.matiz&&!def.atributos.matiz&&Object.keys(def.atributos).length,def.nome);
  }
  for(const [zona,cor] of Object.entries({fornalha:'rubro',santuario:'anil',abismo_vesp:'violeta',cidadela_sol:'aureo'})){
    for(const [mob,suf] of [['senhor_brasa','_pequena'],['arconte_solar',''],['vigia_nucleo','_grande']]){
      assert.equal(R.premios(q,[mob],()=>0.05,1,zona).drops['runa_'+cor+suf],1);
      assert.equal(R.premios(q,[mob],()=>0.90,1,zona).drops['runa_'+cor+suf],undefined);
    }
  }
  const lamina=R.parearItem({id:'teste',tipoEquip:'adagas',slot:'arma',nivelReq:35,raridade:'raro',aprimoramento:4,
    atributos:{dano:.394,critico:.066,matiz:5},runa:'runa_rubro'});
  assert.equal(lamina.referenciaPX,'PX111');assert.equal(lamina.baseEngaste.dano,.08);
  assert.equal(R.valorItem(lamina,'matiz'),5);assert.equal(Math.round(1000*R.valorItem(lamina,'dano')),146);
  q.inventario.itens=[lamina];
  assert.ok(ctx.ac.executar(q,'engastar',{item:'teste',oficina:'ferreiro',runa:null},opts).erro);
  console.log('Neutralidade, equivalência PX e 12 runas OK');
  // curva: sempre sobe, com acréscimo cada vez maior, fácil no começo e difícil só no fim: umas 20 lutas no Nv 20, 60 no 40 e 160 no 59, contra o melhor monstro comum dos mapas abertos
  const abertos=[...new Set(Object.values(ctx.z).filter(z=>!z.dungeon).flatMap(z=>z.monstros.map(m=>m.tipo)))].map(t=>R.MONSTROS[t]).filter(m=>!m.raid&&!m.chefe&&!m.minichefe&&!m.variante);
  let lutas=0;const fez=[];
  for(let n=1;n<60;n++){
    if(n<59)assert.ok(R.xpParaSubir(n)<R.xpParaSubir(n+1),'curva cai no '+n);
    if(n>1&&n<59)assert.ok(R.xpParaSubir(n+1)-R.xpParaSubir(n)>R.xpParaSubir(n)-R.xpParaSubir(n-1),'acréscimo não cresce no '+(n+1));
    if(n>1&&n<59)assert.ok(R.xpParaSubir(n+1)/R.xpParaSubir(n)<R.xpParaSubir(n)/R.xpParaSubir(n-1)+.0015,'o aumento em porcentagem volta a subir no '+(n+1));
    const l=R.xpParaSubir(n)/Math.max(...abertos.filter(m=>m.nivel<=n+2).map(m=>R.xpMonstro({nivel:n},m)));lutas+=l;fez[n]=l;
    if(n>=20)assert.ok(l>=18&&l<=180,'nivel '+n+' pede '+l+' lutas');
    if(n>5)assert.ok(l>fez[n-5]*1.03,'do '+(n-5)+' ao '+n+' não ficou mais demorado: '+fez[n-5]+' → '+l);
  }
  assert.ok(lutas>2600&&lutas<3200,'lutas até o 60: '+lutas);
  // grupo: até 5 níveis de diferença, mesmo XP; acima disso ninguém é carregado
  const mam=R.MONSTROS.mamute_ancestral,xpG=(ns,m)=>ns.map(nivel=>R.xpMonstroGrupo({nivel},m,ns));
  assert.equal(new Set(xpG([44,46,49],mam)).size,1);
  assert.notEqual(...xpG([40,47],mam));
  assert.ok(xpG([10,60],R.MONSTROS.serafim_caido)[0]<R.xpMonstro({nivel:10},R.MONSTROS.serafim_caido));
  assert.equal(R.xpMonstroGrupo({nivel:47},mam,[47]),R.xpMonstro({nivel:47},mam));
  // dungeon: dentro da faixa o monstro vale pelo nível de quem luta, sem salto quando a faixa abre nem queda quando ela acaba
  const pm=(nv,t,f)=>R.xpMonstroGrupo({nivel:nv},R.MONSTROS[t],null,f)/R.xpParaSubir(nv);
  {const antes=pm(29,'lobo_desbotado_n25',3),depois=pm(30,'gargula_prisma',4);assert.ok(depois/antes>.7&&depois/antes<1.35,'salto do 29 para o 30: '+depois/antes)}
  {const antes=pm(49,'lobo_desbotado_n43',5),depois=pm(50,'lobo_desbotado_n53',6);assert.ok(depois/antes>.7&&depois/antes<1.35,'salto do 49 para o 50: '+depois/antes)}
  assert.equal(R.xpMonstroGrupo({nivel:12},R.MONSTROS.gargula_prisma,null,4),R.xpMonstroGrupo({nivel:12},R.MONSTROS.gargula_prisma,null),'abaixo da faixa vale a regra comum');
  assert.equal(R.xpMonstroGrupo({nivel:45},R.MONSTROS.gargula_prisma,null,4),R.xpMonstroGrupo({nivel:45},R.MONSTROS.gargula_prisma,null),'acima da faixa vale a regra comum');
  assert.equal(new Set([31,33,35].map(nivel=>R.xpMonstroGrupo({nivel},R.MONSTROS.gargula_prisma,[31,33,35],4))).size,1,'grupo junto recebe igual');
  // barra nova: quem já jogava fica com a mesma porcentagem e o mesmo nível, uma vez só
  {const v={classe:'lamina',nivel:20,xp:6455,estado_servidor:{ramo:'A'}},n=R.normalizar(v);assert.equal(n.nivel,20);assert.ok(Math.abs(n.xp/R.xpParaSubir(20)-.5)<.002);assert.equal(n.estado_servidor.ramo,'A');assert.equal(R.normalizar(n).xp,n.xp);
   // quem já tinha passado para a barra da manhã também leva a porcentagem
   for(const [nv,xp] of [[34,25050],[45,85600],[57,273750],[59,327750]]){const b=R.normalizar({classe:'lamina',nivel:nv,xp,estado_servidor:{barra:2}});assert.equal(b.nivel,nv);assert.ok(Math.abs(b.xp/R.xpParaSubir(nv)-.5)<.002,nv+' '+b.xp);assert.equal(b.estado_servidor.barra,3)}assert.equal(v.estado_servidor.barra,undefined);
   assert.ok(R.normalizar({classe:'lamina',nivel:5,xp:704,estado_servidor:{}}).xp<R.xpParaSubir(5));assert.equal(R.normalizar({classe:'lamina',nivel:60,xp:5,estado_servidor:{}}).xp,0);assert.equal(R.normalizar({classe:'lamina',nivel:1,xp:0}).xp,0)}
  // vida por aliado: +60% no comum, +35% nos chefes
  for(const [t,k] of [['mamute_ancestral',.6],['arquiteto_eclipse',.35],['mae_prisma',.35]]){
    const e=R.criarCombate(ctx.z.serra_prisma.mapa,{x:8,y:8},R.normalizar({classe:'guardiao',nivel:50}),[t],1,null,4);
    assert.equal(Object.values(e.atores).find(a=>a.tipo===t).vidaMax,Math.round(R.MONSTROS[t].vida*(1+k*3)*(R.forcaSozinho(R.MONSTROS[t])?.vida||1)),t);
  }
  // monstro sozinho: mais forte aos poucos, nada até o Nv 10, nunca um salto; chefes, grupos e Torre ficam de fora
  {let a={vida:1,dano:1,furia:0};assert.equal(R.forcaSozinho({nivel:10}),null);
   for(let n=11;n<=60;n++){const f=R.forcaSozinho({nivel:n});for(const k of ['vida','dano','furia'])assert.ok(f[k]>=a[k]&&f[k]-a[k]<=.05,n+k);a=f}
   assert.ok(a.dano>=1.5&&a.dano<=1.7);assert.equal(R.forcaSozinho({nivel:50,chefe:true}),null);assert.equal(R.forcaSozinho({nivel:50,raid:true}),null);
   const p=R.normalizar({classe:'guardiao',nivel:50}),mons=(tipos)=>Object.values(R.criarCombate(ctx.z.serra_prisma.mapa,{x:8,y:8},p,tipos,1,null,1).atores).filter(o=>o.lado==='monstro'),t='mamute_ancestral',M=R.MONSTROS[t];
   const [s]=mons([t]),[d]=mons([t,t]);assert.ok(s.vidaMax>M.vida&&s.atrib.multDano>1&&s.furia>0&&s.sozinho);assert.equal(d.vidaMax,M.vida);assert.equal(d.atrib.multDano,1);assert.equal(d.sozinho,undefined);
   for(let andar=1;andar<=5;andar++)for(const m of Object.values(R.criarLutaTorre(p,{semana:1,andar,nivel:50,vida:1,bencaos:{}},9).atores).filter(o=>o.lado==='monstro')){assert.equal(m.sozinho,undefined);assert.equal(m.furia,R.MONSTROS[m.tipo].furia||0)}
   // comuns: o golpe e a vida de um nível para o seguinte não pulam mais
   const por={};for(const m of Object.values(R.MONSTROS))if(!m.chefe&&!m.minichefe&&!m.raid&&!m.mundial&&!m.variante&&m.ataque?.dano)(por[m.nivel]||=[]).push(m);
   const ns=Object.keys(por).map(Number).filter(n=>n>=20).sort((a,b)=>a-b),md=(n,f)=>por[n].reduce((s,m)=>s+f(m),0)/por[n].length;
   for(let i=1;i<ns.length;i++)for(const f of [m=>m.vida,m=>m.ataque.dano[1]]){const r=md(ns[i],f)/md(ns[i-1],f),passo=ns[i]-ns[i-1];assert.ok(r<=1+.23*passo&&r>=.85,ns[i]+' '+r)}}
  // Picos do Silêncio: ida e volta com a Serra
  for(const [de,para] of [['serra_prisma','picos_silencio'],['picos_silencio','serra_prisma']]){
    const mapaZ=vm.runInContext(`(()=>{const g=gerarZona('${de}',0),a=casasAlcancaveis(g.mapa,g.inicio);return g.portais.filter(p=>p.para==='${para}').map(p=>!a||(a.has?a.has(p.x+','+p.y):true))})()`,ctx);
    assert.ok(mapaZ.length&&mapaZ.every(Boolean),de+' sem passagem para '+para);
  }
  // baús: só em região aberta, uma vez por baú, limite por dia, e equipamento só nos mapas altos
  {
    const baus=vm.runInContext('bausDaZona',ctx),ZN=vm.runInContext('ZONAS',ctx),lim=vm.runInContext('BAU',ctx),t=1.8e12;
    for(const id of Object.keys(ZN)){let n=0;for(let i=0;i<60;i++)n+=baus(id,t+i*lim.TURNO_MS).length;assert.equal(n>0,!ZN[id].dungeon,id);}
    let g=t;while(!baus('bosque',g).length)g+=lim.TURNO_MS;
    const b=baus('bosque',g)[0],h=R.normalizar({classe:'lamina',nivel:60,inventario:{itens:[]}}),abre=(zona,x,agora)=>ctx.ac.executar(h,'abrirBau',{zona,vaga:x.vaga,turno:x.turno},{agora,rnd:Math.random});
    assert.ok(abre('bosque',b,g).resposta);assert.ok(abre('bosque',b,g).erro);assert.ok(abre('bosque',{...b,turno:b.turno+9},g).erro);assert.ok(abre('cripta',b,g).erro);
    let n=1;for(let i=1;i<80;i++)for(const id of ['bosque','margem'])for(const x of baus(id,g+i*60000))if(abre(id,x,g+i*60000).resposta)n++;
    assert.ok(n<=lim.POR_DIA);
    const cheia=R.normalizar({classe:'lamina',nivel:60,inventario:{itens:Array.from({length:R.MAX_MOCHILA},(_,i)=>({id:'m'+i,slot:'anel',nome:'x',atributos:{}}))}});
    assert.match(ctx.ac.executar(cheia,'abrirBau',{zona:'bosque',vaga:b.vaga,turno:b.turno},{agora:g,rnd:Math.random}).erro,/mochila/);
    const sorte=v=>{const l=[.7,.5,.5,v];return()=>l.length?l.shift():.5},item=(faixa,nivel,v)=>R.premioBau({classe:'guardiao',nivel},faixa,sorte(v)).item?.raridade||null;
    assert.equal(item([45,60],55,.0001),'lendario');assert.equal(item([45,60],55,.001),'epico');assert.equal(item([45,60],55,.01),null);
    assert.equal(item([25,45],40,.0001),'epico');assert.equal(item([20,35],60,.0001),null);assert.equal(item([45,60],10,.0001),null);
  }
  // amigos: guarda, não repete, não aceita a si mesmo nem lixo, tira
  {
    const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),h=R.normalizar({id:uid(1),classe:'lamina',nivel:5,inventario:{itens:[]}}),faz=d=>ctx.ac.executar(h,'amigo',d,{agora:1,rnd:Math.random});
    assert.equal(faz({op:'add',id:uid(2),nome:'<b>Lia</b>'}).resposta.amigos[0].nome,'bLiab');faz({op:'add',id:uid(2),nome:'Lia'});
    assert.equal(R.normalizar(h).estado_servidor.amigos.length,1);assert.equal(h.estado_servidor.amigos[0].nome,'Lia');
    assert.ok(faz({op:'add',id:uid(1),nome:'Eu'}).erro);assert.ok(faz({op:'add',id:'x',nome:'Eu'}).erro);
    for(let i=3;i<60;i++)faz({op:'add',id:uid(i),nome:'N'+i});assert.equal(h.estado_servidor.amigos.length,50);
    faz({op:'tirar',id:uid(2)});assert.ok(!h.estado_servidor.amigos.some(a=>a.id===uid(2)));
  }
  // venda: sobe com raridade e nível, e forjar só para vender não dá lucro exagerado
  {
    // oficina nunca passa do drop raro do mesmo nível, e a peça antiga desce para o teto sem perder a runa
    {
      const F=(a,nv)=>{const v=k=>Array.isArray(a[k])?a[k][1]:(a[k]||0);return v('dano')+v('critico')*.5+v('reducao')*1.1+v('vida')/(60+14*nv);};
      for(const [id,r] of Object.entries(R.RECEITAS)){const nv=R.nivelRequeridoEquip(r);if(!R.emUso(r)||nv<15)continue;
        const L=R.ARSENAL.filter(a=>a.slot===r.slot&&a.tipoEquip===r.tipoEquip&&a.nivelReq<=nv),top=L.at(-1).nivelReq,m=Math.max(...L.filter(a=>a.nivelReq===top).map(a=>F(a.atributos,nv)));
        assert.ok(F(r.atributos,nv)<=m*1.06+.004,id+' oficina acima do drop raro '+F(r.atributos,nv).toFixed(3)+' '+m.toFixed(3));}
      const teto=R.RECEITAS.arma_guardiao_rubro.atributos.dano[1];
      const p={classe:'guardiao',nivel:20,equipados:{arma:'a'},inventario:{itens:[{id:'a',receita:'arma_guardiao_rubro',slot:'arma',tipoEquip:'arma_pesada',classe:'guardiao',nivelReq:15,generalista:true,runa:'runa_rubro',atributos:{dano:.23,matiz:5},baseEngaste:{dano:.19},aprimoramento:3}]}};
      const a=structuredClone(R.normalizar(p).inventario.itens[0]),b=R.normalizar(p).inventario.itens[0];
      assert.ok(teto<.19&&a.baseEngaste.dano===teto&&Math.abs(a.atributos.dano-teto-.04)<1e-6&&a.aprimoramento===3);assert.deepEqual(a,structuredClone(b));
      assert.equal(R.ORDEM_RARIDADES.map(k=>R.RARIDADES[k].nome).join(),'Comum,Incomum,Raro,Épico,Mítico,Lendário');
    }
    const O=['comum','incomum','raro','epico','lendario','mitico'],V=(n,r,a=0)=>R.valorVendaItem({nivelReq:n,raridade:r,atributos:{},aprimoramento:a});
    for(const n of [1,15,30,60])for(let i=1;i<O.length;i++)assert.ok(V(n,O[i])>V(n,O[i-1]),n+O[i]);
    assert.ok(V(60,'comum')>V(15,'comum')&&V(30,'raro',5)>V(30,'raro'));
    const D=O.map(r=>R.materiaisDesmonte({nivelReq:30,raridade:r}).po);for(let i=1;i<6;i++)assert.ok(D[i]>D[i-1]);
  }
  // Glacial Eterno (frio vira escudo) e Senhor Carmesim (golpe faz sangrar) ativam de verdade
  for(const ix of [2,4]){
    const p=R.normalizar({classe:'lamina',nivel:30,inventario:{itens:[]}});
    let ok=0;
    for(let s=1;s<=12&&!ok;s++){
      const c=R.criarCombate(ctx.z.serra_prisma.mapa,{x:8,y:8},p,['lobo_desbotado'],s,null,1),j=c.atores.jogador,m=Object.values(c.atores).find(a=>a.lado==='monstro');
      j.atrib.conjunto=ix;j.energia=20;j.escudo=0;m.x=j.x+1;m.y=j.y;m.frio=1;m.vida=m.vidaMax=999;
      R.usarHabilidade(c,'jogador',(p.estado_servidor?.ativas||R.aprendidas('lamina',30,p)).find(h=>R.HABILIDADES[h].dano&&R.HABILIDADES[h].alvo==='inimigo'),{x:m.x,y:m.y},()=>0.9);
      ok=ix===2?j.escudo:m.sangramento?.dano;
    }
    assert.ok(ok>0,'efeito do conjunto '+ix+' não ativou');
  }
  console.log('Contratos, curva e masmorras OK');
}
async function post(i,d){
const res=await ctx.sessaoPX(admin,copy(rows.get(ids[i])),d,opts);
const json=await res.json();assert.ok(json.resposta,JSON.stringify(json).slice(0,200));return json.resposta;}
let total=0;
for(const id of ids)for(let i=0;i<32;i++){
 const p=copy(rows.get(id));p.nivel=60;p.equipados={};p.inventario.itens=[];
 for(const it of R.ARSENAL.filter(x=>x.conjunto==='px'+i && !R.motivoBloqueioEquip(p,x))){
 if(p.classe==='lamina' && it.tipoEquip==='adagas' && p.equipados.arma && !p.equipados.secundaria){
   p.inventario.itens.push({...it,id:it.codigo+'_2'});p.equipados.secundaria=it.codigo+'_2';continue;
 }
 if(p.equipados[it.slot])continue;
 p.inventario.itens.push({...it,id:it.codigo});p.equipados[it.slot]=it.codigo;
 if(p.classe==='lamina' && it.tipoEquip==='adagas' && !p.equipados.secundaria){
   p.inventario.itens.push({...it,id:it.codigo+'_2'});p.equipados.secundaria=it.codigo+'_2';
 }
 }
 const a=R.atributos(p);assert.equal(a.conjunto,i,p.classe+' set '+i+' '+JSON.stringify(p.equipados));assert.ok(Number.isFinite(a.vidaMax)&&Number.isFinite(a.multDano));
 total++;
}
console.log(total,'combinações de classe e conjunto OK');
(async()=>{
for(const id of ids){
const p=rows.get(id);
for(const mon of Object.keys(R.MONSTROS)){
const item=R.premios(p,[mon],()=>.02,1,zona);
if(R.MONSTROS[mon].raid)assert.equal(item.reliquias.length,1,mon+' raid deve dar 100% 1 item');
}
// Verifica que Raid varia raridade e classe, e Nv 55+ é sempre Épico+
const rarsRaid=new Set(), tiposRaid=new Set();
let sr=99;const rndR=()=>((sr=Math.imul(sr,1664525)+1013904223>>>0)/4294967296);
for(let k=0;k<300;k++){
  const d=R.premios(p,['mae_prisma'],rndR,1,'serra_prisma');
  assert.equal(d.reliquias.length,1);
  const itR=d.reliquias[0];
  rarsRaid.add(itR.raridade);tiposRaid.add(itR.tipoEquip);
  if((itR.nivelReq||0)>=55) assert.ok(['epico','lendario','mitico'].includes(itR.raridade),'Nv 55+ deve ser Épico+: '+itR.nome+' '+itR.raridade);
  if((itR.nivelReq||0)<30) assert.ok(['comum','incomum','raro'].includes(itR.raridade),'Nv <30 não pode ser Épico+: '+itR.nome+' '+itR.raridade);
}
assert.ok(rarsRaid.size>=5 && tiposRaid.size>=5,'Raid deve variar raridade e classe');
// Monstros Nv <30 nunca dropam Épico+
for(let k=0;k<150;k++){
  const d=R.premios(p,['arconte_solar'],rndR,1,'cidadela_sol');
  for(const itL of d.reliquias) assert.ok(['comum','incomum','raro'].includes(itL.raridade),'Arconte Nv 22 não pode dropar Épico+: '+itL.raridade);
}
const it=copy(R.GENERALISTAS[0]);it.id=id;p.inventario.itens.push(it);
for(const r of Object.keys(R.RUNAS_ITEM)){p.inventario.materiais[r]=1;assert.equal(R.engastar(p,id,r),null);assert.equal(it.matiz,R.RUNAS_ITEM[r].cor)}
assert.equal(R.engastar(p,id,null),null);assert.ok(!it.matiz);assert.deepEqual(copy(it.atributos),copy(R.GENERALISTAS[0].atributos));
}
console.log('Drops e engaste OK');
let r=await post(0,{op:'troca',destinos:[ids[1]]});
let enviar=async(i,op,extra={})=>r=await post(i,{sala:r.sala,v:r.v,op,tipo:r.tipo,...extra});
await enviar(1,'entrar');for(let i of [0,1]) await enviar(i,'ofertar',{itens:[ids[i]]});
await enviar(0,'confirmar'); await enviar(1,'ofertar',{itens:[ids[1]]});assert.ok(!r.ok[ids[0]]);
await enviar(0,'confirmar');await enviar(1,'confirmar');assert.equal(r.fim,'Troca concluída');
assert.equal(avisos.length,0,'a troca não vai pelo canal da luta');
console.log('Troca OK');
const batalha={zona,monstros:[idx]};
await assert.rejects(post(0,{op:'party',destinos:[ids[1]],batalha}),/Raid/);
r=await post(0,{op:'party',destinos:ids.slice(1),batalha});
for(let i=1;i<4;i++)await enviar(i,'entrar');
assert.ok(r.arena,'sem arena '+r.fim);await assert.rejects(enviar(2,'jogar',{acao:'p'}),/vez/);
{ // a jogada chega pronta: mesma versão, mesma vez e a mesma luta que cada um leria
  avisos.length=0;await enviar(0,'jogar',{acao:'d'});assert.equal(avisos.length,1);
  const a=avisos[0],n=a.payload;assert.deepEqual([a.topic,a.event,a.private],['px-luta-'+r.sala,'e',true]);
  const lida=await post(2,{op:'ler',sala:r.sala,v:n.v-1}),porUid=e=>Object.fromEntries(Object.values(e.atores).filter(x=>x.uid).map(x=>[x.uid,{...x,id:0}]));
  assert.deepEqual([n.v,n.ativo,n.ate,n.ordem],[lida.v,lida.ativo,lida.ate,lida.inicio.ordem]);
  assert.deepEqual(porUid(n.arena),porUid(lida.arena));assert.deepEqual(n.arena.casas,lida.arena.casas);assert.deepEqual(n.efeitos.filter(f=>f.v>=n.v),lida.efeitos);
  assert.ok(JSON.stringify(a).length<120000,'aviso grande demais');assert.ok(!/inventario|user_id|estado_servidor|equipados/.test(JSON.stringify(a)),'a ficha não pode ir no aviso');
  avisos.length=0;await post(3,{op:'ler',sala:r.sala,v:n.v});assert.equal(avisos.length,0,'ler não avisa ninguém');
  await enviar(0,'ler');
}
await enviar(0,'jogar',{acao:'p'});assert.equal(r.ativo,ids[1]);
await enviar(1,'cancelar');assert.equal(r.fim,'abandono');assert.ok(!rows.get(ids[1]).estado_servidor.combate);
r=await post(2,{op:'ler',sala:r.sala});assert.equal(r.ativo,ids[2]);
await enviar(2,'jogar',{acao:'p'});await enviar(3,'jogar',{acao:'p'});
console.log('Party rodada',r.arena.turno,'jogadores',r.inicio.ordem.length,'alvos',r.efeitos);
opts.agora+=46000; await enviar(0,'ler');assert.equal(r.ativo,ids[2]);
opts.agora+=1500000; await enviar(0,'ler');assert.equal(r.fim,'abandono');
{ // quatro contas contra o chefão, pelo servidor inteiro: convite, turnos, vitória e prêmio de cada um
  const guarda=opts.agora,antes=new Map([...rows].map(([k,v])=>[k,copy(v)])),M=vm.runInContext('({chefoesAgora,CHEFAO})',ctx);
  let t=Math.floor(opts.agora/24e5)*24e5+108e5;while(t+18e5>opts.agora||!M.chefoesAgora(t).some(c=>c.zona==='solaria'))t-=24e5;opts.agora=t+6e4;
  const i=ctx.z.solaria.monstros.findIndex(m=>m.tipo==='chefao_solaria');
  ids.forEach((id,n)=>Object.assign(rows.get(id),{zona:'solaria',nivel:n===3?15:30}));
  for(const id of ids)rows.get(id).estado_servidor={};
  r=await post(0,{op:'party',destinos:ids.slice(1),batalha:{zona:'solaria',monstros:[i]}});for(let n=1;n<4;n++)await enviar(n,'entrar');
  assert.ok(r.arena,'sem arena '+r.fim);assert.deepEqual([r.arena.atores.monstro.tipo,r.inicio.ordem.length],['chefao_solaria',4]);
  const arena=()=>rooms.get(r.sala).dados.arena;
  for(const a of Object.values(arena().atores))if(a.uid)a.vida=a.vidaMax=1e5;
  for(let volta=0;volta<4;volta++)for(let n=0;n<4;n++){await enviar(n,'jogar',{acao:'d'});await enviar(n,'jogar',{acao:'p'})}
  const sala=arena();sala.atores.monstro.vida=1;sala.atores.monstro.escudo=0;const eu=Object.values(sala.atores).find(a=>a.uid===ids[0]),mo=sala.atores.monstro;
  Object.assign(eu,{x:mo.x-1,y:mo.y,energia:30});sala.casas[eu.y][eu.x]=0;
  for(const h of eu.habilidades){if(r.fim)break;try{await enviar(0,'jogar',{acao:'h',hab:h,x:mo.x,y:mo.y})}catch{}}
  assert.deepEqual(avisos.at(-1).payload,{v:r.v,fim:true},'no fim vai só o aviso: o prêmio é de cada um');
  { // ranking: chega junto com o fim, soma certo e põe quem bateu em primeiro
    const rk=R.rankingDano(r.arena,r.membros);assert.equal(rk.lista.length,4);assert.equal(rk.lista[0].id,ids[0]);assert.ok(rk.lista[0].dano>=1&&rk.lista.every(a=>a.nome));
    assert.equal(rk.lista.reduce((s,a)=>s+a.dano,0),rk.total);assert.equal(R.rankingDano({atores:{},stats:{}}),null);
    // o veneno e o fogo contam para quem pôs, mesmo com outro na vez
    const e2=copy(r.arena),m2=e2.atores.monstro;e2.fim=null;m2.vida=m2.vidaMax=9e5;m2.escudo=0;m2.congelado=false;m2.banido=0;m2.brasas=0;m2.queimadura=m2.sangramento=null;m2.veneno=3;m2.venenoDano=10;m2.autor={veneno:ids[2]};
    const jog=e2.atores.jogador.uid;assert.notEqual(jog,ids[2]);const a0=(e2.stats.por[ids[2]]||0),b0=(e2.stats.por[jog]||0);e2.vez='jogador';R.passarTurno(e2);
    assert.equal(e2.stats.por[ids[2]]-a0,30,'veneno do aliado');assert.equal(e2.stats.por[jog]||0,b0);
  }
  assert.equal(r.fim,'vitoria');const pr=[];for(let n=0;n<4;n++){await enviar(n,'ler');pr.push(r.resultado)}
  assert.deepEqual(pr.map(x=>x.chefao),['cheio','cheio','cheio','carona']);assert.ok(pr[0].reliquias.length&&!pr[3].reliquias.length&&pr[3].xp<pr[0].xp);
  console.log('Chefão com 4 jogadores OK',pr.map(x=>x.xp+' XP '+x.moedas+' moedas').join(' | '));
  opts.agora=guarda;for(const [k,v2] of antes)rows.set(k,v2);
}
// Regressão: monstro em grupo ataca aliado adjacente em vez de ignorar e focar só o líder distante
{
  const eTest=R.criarCombate(ctx.z[zona].mapa,{x:8,y:8},R.normalizar(rows.get(ids[0])),['desbotado'],42,null,2);
  eTest.atores.jogador.x=1; eTest.atores.jogador.y=5; eTest.atores.jogador.ameaca=120;
  const ali=copy(eTest.atores.jogador); ali.id='ali2'; ali.uid='ali2'; ali.x=6; ali.y=5; ali.ameaca=0; ali.vida=ali.vidaMax;
  eTest.atores.ali2=ali;
  eTest.atores.monstro.x=7; eTest.atores.monstro.y=5; eTest.atores.monstro.energia=6;
  eTest.casas[5][6]=0; eTest.casas[5][7]=0;
  const rM=R.turnoMonstro(eTest,()=>0.5);
  assert.ok(rM.eventos.some(ev=>ev.tipo==='dano' && ev.alvo==='ali2'),'Monstro deve atacar aliado próximo em vez de ignorá-lo');
}
// golpe avisado: marca num turno, acerta no outro só quem ficou, e congelar interrompe
{
  const monta=()=>{
    const e=R.criarCombate(ctx.z[zona].mapa,{x:8,y:8},R.normalizar(rows.get(ids[0])),['senhor_brasa'],42,null,1),j=e.atores.jogador,m=e.atores.monstro;
    for(const l of e.casas)l.fill(0);
    Object.assign(j,{x:5,y:5});Object.assign(m,{x:7,y:5});
    R.passarTurno(e);const r=R.turnoMonstro(e,()=>.5);
    assert.ok(r.eventos.some(v=>v.tipo==='aviso')&&!r.eventos.some(v=>v.tipo==='dano'),'o aviso não pode ferir');
    assert.equal(m.golpeAvisado.casas.length,7);
    R.passarTurno(e);return {e,j,m};
  };
  const fim=({e})=>{R.passarTurno(e);return R.turnoMonstro(e,()=>.5).eventos};
  const parado=monta(),v0=parado.j.vida,ev=fim(parado);
  assert.ok(ev.findIndex(v=>v.tipo==='estouro')<ev.findIndex(v=>v.tipo==='dano')&&parado.j.vida<v0,'quem fica leva a explosão');
  const saiu=monta();Object.assign(saiu.j,{x:0,y:0});Object.assign(saiu.m,{enraizado:2});
  const vida=saiu.j.vida,ev2=fim(saiu);
  assert.ok(ev2.some(v=>v.tipo==='estouro')&&saiu.j.vida===vida,'quem sai não leva nada');
  const gelo=monta();gelo.m.congelado=true;const ev3=fim(gelo);
  assert.ok(!ev3.some(v=>v.tipo==='estouro')&&!gelo.m.golpeAvisado,'congelar interrompe');
  assert.equal(JSON.stringify(JSON.parse(JSON.stringify(saiu.e)).atores.monstro.golpeAvisado),JSON.stringify(saiu.m.golpeAvisado));
  // todo chefe com golpe avisado: marca, não fere ao marcar e sempre deixa saída a poucos passos, calmo ou em fúria
  let sd=77;const sorte=()=>((sd=Math.imul(sd,1664525)+1013904223>>>0)/4294967296);
  const chefes=Object.entries(R.MONSTROS).filter(([,m])=>m.chefe||m.raid);
  for(const [tipo,cf] of chefes){
    assert.ok(cf.especial.avisado,tipo+' sem golpe avisado');let vezes=0,maior=0;
    for(let n=0;n<120;n++){
      const e=R.criarCombate(ctx.z[zona].mapa,{x:8+n%40,y:8+n%31},R.normalizar(rows.get(ids[n%4])),[tipo],n+1,null,1),j=e.atores.jogador,m=e.atores.monstro;
      m.vida=m.vidaMax=1e6;j.vida=j.vidaMax=1e6;if(n%2)m.vida=4e5;
      R.passarTurno(e);const ev=R.turnoMonstro(e,sorte).eventos,ia=ev.findIndex(v=>v.tipo==='aviso');
      if(ia<0)continue;vezes++;
      assert.ok(ev[ia].casas.length&&!ev.slice(0,ia).some(v=>v.tipo==='dano'),tipo+' feriu ao marcar');
      const marca=new Set(m.golpeAvisado.casas.map(c=>c.x+','+c.y));maior=Math.max(maior,marca.size);
      R.passarTurno(e);if(e.fim||!marca.has(j.x+','+j.y))continue;
      const livres=[...R.alcancaveis(e,{...j,preso:false,energia:Math.max(4,j.energia)}).keys()].filter(k=>!marca.has(k));
      assert.ok(livres.length,tipo+' sem saída na semente '+(n+1));
    }
    assert.ok(vezes>8,tipo+' quase nunca avisa: '+vezes);assert.ok(maior<=75,tipo+' marca casas demais: '+maior);
  }
  // chefes fortes (Nv 16 em diante): sair custa 2 ou mais, a fúria emenda dois golpes, e quem só foge dá escudo ao chefe
  for(const [tipo,cf] of chefes){
    const forte=!!cf.especial.avisado.ataca;assert.equal(forte,cf.nivel>=16,tipo+' na faixa errada');let vistos=0;
    const luta=(n,vida)=>{const e=R.criarCombate(ctx.z[zona].mapa,{x:8,y:8},R.normalizar(rows.get(ids[0])),[tipo],n,null,1),j=e.atores.jogador,m=e.atores.monstro;
      for(const l of e.casas)l.fill(0);Object.assign(j,{x:3,y:5,vida:1e6,vidaMax:1e6});Object.assign(m,{x:6,y:5,vida,vidaMax:1e6});R.passarTurno(e);return {e,j,m}};
    for(let n=1;n<=12;n++){
      const {e,j,m}=luta(n,1e6);R.turnoMonstro(e,sorte);if(!m.golpeAvisado)continue;
      const marca=new Set(m.golpeAvisado.casas.map(c=>c.x+','+c.y));if(!marca.has(j.x+','+j.y))continue;vistos++;
      const custo=Math.min(...[...R.alcancaveis(e,{...j,preso:false,energia:9})].filter(([k])=>!marca.has(k)).map(([,c])=>c));
      if(forte)assert.ok(custo>=2&&custo<=4,tipo+' saída custa '+custo);
    }
    if(!forte)continue;
    for(const fere of [false,true]){
      const {e,j,m}=luta(5,4e5);for(let i=0;i<6&&!m.golpeAvisado;i++){R.turnoMonstro(e,sorte);R.passarTurno(e);if(!m.golpeAvisado)R.passarTurno(e)}
      assert.ok(m.golpeAvisado&&m.enfurecido,tipo+' não marcou na fúria');const g=m.golpeAvisado;assert.equal(g.segundo,false);
      if(fere)g.ferido=true;
      R.passarTurno(e);const ev=R.turnoMonstro(e,sorte).eventos;
      assert.equal(ev.some(v=>v.texto==='Ninguém o feriu!'),!fere,tipo+' escudo de quem foge');
      assert.ok(ev.some(v=>v.tipo==='estouro'),tipo+' não estourou');
      if(m.golpeAvisado){assert.equal(m.golpeAvisado.segundo,true);R.passarTurno(e);R.passarTurno(e);R.turnoMonstro(e,sorte);assert.ok(!m.golpeAvisado?.segundo,tipo+' emendou três');vistos+=100}
    }
    assert.ok(vistos>=100,tipo+' não emendou na fúria');
  }
  console.log('Golpe avisado OK',chefes.length,'chefes');
}
// monstros comuns e minichefes do Nv 16 em diante: marcam o chão, atacam, deixam saída e não matam de um golpe. O começo do jogo não tem marca.
{
  let sd=41;const sorte=()=>((sd=Math.imul(sd,1664525)+1013904223>>>0)/4294967296);let n16=0;
  for(const [tipo,cf] of Object.entries(R.MONSTROS)){
    if(cf.chefe||cf.raid)continue;const av=cf.especial?.avisado;
    if(cf.nivel<16){assert.ok(!av,tipo+' é do começo e não pode marcar o chão');continue}
    if(tipo==='tecelao_sombrio')continue;assert.ok(av?.comum&&!av.ataca,tipo+' não marca o chão');n16++;let vezes=0,bateu=0;
    for(let n=0;n<30;n++){
      const e=R.criarCombate(ctx.z[zona].mapa,{x:8,y:8},R.normalizar(rows.get(ids[0])),[tipo],n+1,null,1),j=e.atores.jogador,m=e.atores.monstro;
      Object.assign(j,{vida:1e6,vidaMax:1e6});R.passarTurno(e);
      for(let k=0;k<4&&!m.golpeAvisado;k++){const ev=R.turnoMonstro(e,sorte).eventos;if(m.golpeAvisado&&ev.some(v=>v.tipo==='uso'))bateu++;R.passarTurno(e);if(!m.golpeAvisado)R.passarTurno(e)}
      if(!m.golpeAvisado)continue;vezes++;const marca=new Set(m.golpeAvisado.casas.map(c=>c.x+','+c.y));if(!marca.has(j.x+','+j.y))continue;
      assert.ok([...R.alcancaveis(e,{...j,preso:false,energia:Math.max(4,j.energia)}).keys()].some(k=>!marca.has(k)),tipo+' sem saída na semente '+(n+1));
    }
    assert.ok(vezes>10,tipo+' quase nunca marca: '+vezes);assert.ok(bateu>0,tipo+' marca mas não ataca junto');
  }
  console.log('Chão marcado OK',n16,'monstros do Nv 16 em diante');
}
// golpe neutro não acerta fraqueza nem resistência, qualquer que seja a cor do personagem; golpe com cor continua acertando
{
  const monta=(cor,classe='lamina',nivel=19)=>{
    const p=R.normalizar({nome:'x',classe,nivel,matizes:cor?{[cor]:30}:{},inventario:{itens:[],materiais:{},pocoes:0},equipados:{},estado_servidor:{}});
    const e=R.criarCombate(ctx.z[zona].mapa,{x:8,y:8},p,['desbotado'],3,null,1),j=e.atores.jogador,m=e.atores.monstro;for(const l of e.casas)l.fill(0);
    Object.assign(j,{x:5,y:5});Object.assign(m,{x:6,y:5,vida:1e6,vidaMax:1e6});e.vez='jogador';return {e,j,m,p};
  };
  for(const cor of R.MATIZES)for(const res of [-0.45,0.45]){
    const {e,j,m}=monta(cor);m.res={[cor]:res};
    assert.equal(R.estimarHabilidade(e,'jogador','n_corte').vantagem,null,'golpe neutro com cor principal '+cor);
    const ev=R.usarHabilidade(e,'jogador','n_corte',{x:m.x,y:m.y},()=>.5).eventos.find(v=>v.tipo==='dano');assert.ok(ev&&!ev.elem,'neutro marcou '+(ev&&ev.elem));
    const id={rubro:'n_corte_em_brasa',aureo:'n_ferida_marcada',anil:'n_corte_gelado',violeta:'n_mordida_sombria'}[cor];
    assert.equal(R.estimarHabilidade(e,'jogador',id).vantagem,res<0?'forte':'fraco',id);
  }
  // a prévia do golpe mostra a chance de crítico e o dano que saem de verdade, de frente e pelas costas
  for(const [classe,hab] of [['lamina','n_corte'],['guardiao','n_golpe_de_escudo'],['atirador','n_flecha']])for(const lado of [5,7]){
    let c=0,mn=1e9,mx=0,pre;for(let s=1;s<=3000;s++){const {e,j,m}=monta('rubro',classe);j.x=lado;pre=R.estimarHabilidade(e,'jogador',hab);const d=R.usarHabilidade(e,'jogador',hab,{x:m.x,y:m.y},ctx.mb(s*7919)).eventos.find(v=>v.tipo==='dano');if(d.critico)c++;else{mn=Math.min(mn,d.dano);mx=Math.max(mx,d.dano)}}
    assert.ok(Math.abs(c/30-pre.critPct)<3,classe+' '+lado+' crítico '+c/30+' x tela '+pre.critPct);assert.ok(Math.abs(mn-pre.dano[0])<=1&&Math.abs(mx-pre.dano[1])<=1,classe+' '+lado+' dano '+mn+'-'+mx+' x tela '+pre.dano);
  }
  // flanco: vale atrás do monstro para qualquer lado que ele olhe; ele começa de frente e só se vira na vez dele
  for(let olha=0;olha<6;olha++){let atras=0;for(const c of vm.runInContext('hexVizinhos',ctx)({x:5,y:5})){const {e,j,m}=monta('rubro');Object.assign(m,{x:5,y:5,olha});j.x=c.x;j.y=c.y;const est=R.estimarHabilidade(e,'jogador','n_corte');assert.equal(est.costas,R.nasCostas(j,m));if(est.costas)atras++}assert.equal(atras,3,'costas olhando para '+olha)}
  {const {e,j,m}=monta('rubro');Object.assign(m,{olha:3,energia:11});j.x=7;assert.ok(R.nasCostas(j,m));R.usarHabilidade(e,'jogador','n_corte',{x:m.x,y:m.y},()=>.5);assert.ok(R.nasCostas(j,m),'virou fora da vez');R.passarTurno(e);R.turnoMonstro(e,()=>.5);assert.ok(!R.nasCostas(j,m),'não se virou para quem bateu');}
  // base: 4 neutras e 2 de cada cor em cada classe até o Nv 18; as 16 novas funcionam; a subclasse fecha as outras duas cores
  let novas=0;
  for(const [classe,kit] of Object.entries(R.KITS)){
    const base=kit.filter(k=>k[3]===0);assert.equal(base.length,12,classe);assert.ok(base.every(k=>k[0]<=18));
    for(const c of R.MATIZES)assert.equal(base.filter(k=>k[2]===c).length,2,classe+' '+c);
    for(const [nv,id,c] of base.filter(k=>k[0]>1&&k[2]!=='neutra')){
      assert.ok(fs.existsSync('arte/habilidades/'+R.HABILIDADES[id].icone+'.png'),'sem ícone '+id);
      const h=R.HABILIDADES[id],{e,j,m}=monta(c,classe);j.habilidades=[id];j.vida=Math.round(j.vidaMax*.5);const a=h.alcance?h.alcance[1]:1;
      if(h.alvo==='inimigo'||h.alvo==='zona')m.x=5+Math.min(a,h.alvo==='zona'?a:2);
      const alvos=R.areaHabilidade(e,j,id).alvos,onde=h.alvo==='si'||h.alvo==='area'?j:h.alvo==='casa'?alvos[0]:m,v0=m.vida,r=R.usarHabilidade(e,'jogador',id,{x:onde.x,y:onde.y},()=>.5);
      assert.ok(!r.erro,id+': '+r.erro);if(h.dano)assert.ok(m.vida<v0,id+' não feriu');if(h.escudo)assert.ok(j.escudo>0,id);if(h.enraizar)assert.ok(m.enraizado>0,id);if(h.frio&&h.alvo!=='si')assert.ok(m.frio>0,id);if(h.veneno)assert.ok(m.veneno>0,id);if(h.brasas)assert.ok(m.brasas>0,id);if(h.marcar)assert.ok(m.marca,id);novas++;
    }
    for(const ramo of ['A','B']){
      const p=R.normalizar({nome:'x',classe,nivel:20,matizes:{rubro:5,aureo:5,anil:5,violeta:5},pontos_livres:0,inventario:{itens:[],materiais:{},pocoes:0},equipados:{},estado_servidor:{missoes:{feitas:{despertar_sub1:true}}}});
      const livres=p.pontos_livres||0;assert.equal(R.escolherRamo(p,ramo).ramo,ramo);const par=R.PARES[classe][ramo],tem=R.aprendidas(classe,20,p),fora=base.filter(k=>k[2]!=='neutra'&&!par.includes(k[2])).map(k=>k[1]);
      assert.equal(fora.length,4);assert.ok(fora.every(id=>!tem.includes(id)&&!R.definirAtivas(p,[id])),classe+ramo+' deixou usar cor fechada');
      assert.deepEqual(Object.keys(p.matizes).filter(c=>p.matizes[c]).sort(),[...par].sort());assert.equal(p.pontos_livres,livres+10,'os pontos das cores fechadas voltam');
      const barra=R.ativasDe(p);assert.ok(barra.length===6&&barra.every(id=>tem.includes(id)));
      assert.ok(barra.slice(1).filter(id=>!R.HABILIDADES[id].dano&&!R.HABILIDADES[id].invocar).length<=1,classe+ramo+' barra automática com apoio demais: '+barra);
      // quem já tinha montado a barra fica com ela: só saem as skills dos elementos que fecharam
      const q=R.normalizar({nome:'x',classe,nivel:20,matizes:{},inventario:{itens:[],materiais:{},pocoes:0},equipados:{},estado_servidor:{missoes:{feitas:{despertar_sub1:true}}}});
      const minha=[...base.filter(k=>k[2]==='neutra').slice(0,2).map(k=>k[1]),...base.filter(k=>k[2]===par[0]).slice(0,2).map(k=>k[1]),fora[0],fora[1]];assert.ok(R.definirAtivas(q,minha));R.escolherRamo(q,ramo);
      const nova=[...R.ativasDe(q)];assert.deepEqual(nova.slice(0,4),minha.slice(0,4),classe+ramo+' perdeu a barra montada');assert.ok(nova.length===6&&new Set(nova).size===6&&nova.every(id=>tem.includes(id)),classe+ramo+' '+nova);
    }
  }
  const s=R.normalizar({nome:'x',classe:'tecelao',nivel:16,matizes:{rubro:40},inventario:{itens:[],materiais:{},pocoes:0},equipados:{},estado_servidor:{}});
  assert.ok(R.ativasDe(s).every(id=>['neutra','rubro'].includes(R.HABILIDADES[id].cor)),'barra automática usa as cores com pontos: '+R.ativasDe(s));
  console.log('Dano neutro e skills da base OK',novas,'novas');
}
// A página tem <div id="jogo">, então window.jogo existe antes de o jogo abrir: perguntar só por ele dá sempre "sim".
for(const f of fs.readdirSync('src').filter(f=>f.endsWith('.js')))
  assert.ok(!/(!|\|\| |&& |if ?\()window\.jogo\s*[)&|]/.test(read('src/'+f)),f+': use window.jogo?.scene para saber se o jogo abriu');
// Presente do Correio: um por personagem, +5% de vida e de XP das lutas, sem venda, troca, runa nem melhoria.
{
  const novo=()=>R.normalizar({nome:'Teste',classe:'guardiao',nivel:20,xp:0,matizes:{},inventario:{},equipados:{},estado_servidor:{}}),ID='primeiras_cores';
  const p=novo(),antes=R.atributos(p).vidaMax,op={agora:1e12,rnd:()=>.5};
  assert.equal(R.presentesPendentes(p,1e12).length,1);
  const r=ctx.ac.executar(p,'receberPresente',{id:ID},op);
  assert.ok(r.resposta?.equipado,'não equipou');assert.equal(p.inventario.itens.length,1);
  assert.equal(R.atributos(p).vidaMax,Math.round(antes*1.05));assert.equal(R.atributos(p).xpPct,.05);
  assert.ok(ctx.ac.executar(p,'receberPresente',{id:ID},op).erro,'recebeu duas vezes');assert.equal(p.inventario.itens.length,1);
  for(const ruim of ['constructor','__proto__','outro',null,{},[ID]])assert.ok(ctx.ac.executar(novo(),'receberPresente',{id:ruim},op).erro,'aceitou '+ruim);
  const it=p.inventario.itens[0];assert.ok(it.vinculado&&!it.generalista);assert.equal(R.RARIDADES[it.raridade].nome,'Lendário');
  assert.ok(R.engastar(p,it.id,'x'));assert.ok(R.aprimorar(p,it.id).erro);
  // aprimorar custa mais a cada + e a cada faixa de nível da peça
  {let antes=0;for(const nv of [1,10,20,30,40,50,60]){let soma=0,ult=0;for(let a=0;a<5;a++){const q=R.custoAprimorar({nivelReq:nv,aprimoramento:a}).cristal;assert.ok(q>ult);ult=q;soma+=q}assert.ok(nv<=10?soma===45:soma>antes,'Nv '+nv);antes=soma}}
  const v=R.normalizar(JSON.parse(JSON.stringify(p)));assert.deepEqual(JSON.parse(JSON.stringify(v.inventario.itens)),JSON.parse(JSON.stringify(p.inventario.itens)),'mudou ao recarregar');
  v.equipados={};assert.ok(R.venderItem(v,it.id).erro&&R.desmontarItem(v,it.id).erro);assert.equal(v.inventario.itens.length,1);
  const cheio=novo();cheio.equipados={};for(let i=0;i<R.MAX_MOCHILA+2;i++)cheio.inventario.itens.push({id:'a'+i,nome:'x',slot:'anel',tipoEquip:'livre',nivelReq:1,atributos:{vida:1},aprimoramento:0});
  cheio.equipados={anel:'a0',anel2:'a1'};assert.ok(ctx.ac.executar(cheio,'receberPresente',{id:ID},op).erro);assert.equal(R.presentesPendentes(cheio,1e12).length,1,'perdeu o presente');
  const luta=(com)=>{const q=novo();if(com)R.receberPresente(q,ID);q.estado_servidor.combate={tipo:'borrao',tipos:['borrao'],monstro:'0',monstros:['0'],zona:'clareira',semente:1};
    const c={...op,resultadoParty:{estado:{fim:'vitoria',atores:{jogador:{vida:10}}},rnd:()=>.99}};q.nivel=1;return ctx.ac.executar(q,'finalizarCombate',{},c).resposta.xp;};
  const sem=luta(false),com=luta(true);assert.ok(sem>0&&com===Math.round(sem*1.05),'XP '+sem+' -> '+com);
  console.log('Presente do Correio OK · XP',sem,'->',com);
}
{ // poção de vida: 15% da vida dentro e fora da luta, no máximo 4 por luta
  const p=R.normalizar({nome:'x',classe:'guardiao',nivel:20,matizes:{},inventario:{pocoes:9},equipados:{},estado_servidor:{}}),z=ctx.z.clareira,e=R.criarCombate(z.mapa,z.monstros[0],p,[z.monstros[0].tipo],7,null,1),j=e.atores.jogador,q=Math.round(j.vidaMax*.15);
  assert.equal(j.pocoes,4);let n=0;for(let i=0;i<9;i++){j.energia=9;j.vida=1;if(!R.usarPocao(e,'jogador').erro){n++;assert.equal(j.vida,1+q)}}assert.equal(n,4);
  const m=R.atributos(p).vidaMax;p.estado_servidor={vida:1,vida_em:1e12};assert.equal(R.usarPocaoMundo(p,1e12).vida,1+Math.round(m*.15));assert.equal(p.inventario.pocoes,8);console.log('Poção OK');
}
{ // Natal: capa cosmética e poções para quem entrou até 25/12 às 23:59 (Brasília), uma vez, mesmo abrindo a carta depois
  const novo=()=>R.normalizar({nome:'Teste',classe:'guardiao',nivel:20,xp:0,matizes:{},inventario:{},equipados:{},estado_servidor:{}}),ID='natal_2026',N=R.NATAL,A=ctx.ac;
  assert.equal(new Date(N.inicio).toISOString(),'2026-12-24T03:00:00.000Z');assert.equal(new Date(N.fim).toISOString(),'2026-12-26T02:59:59.999Z');
  const abre=(p,agora)=>A.executar(p,'receberPresente',{id:ID},{agora,rnd:()=>.5});
  for(const t of [N.inicio-1,N.fim+1]){const p=novo();R.anotarPresenca(p,t);assert.ok(abre(p,t).erro);assert.ok(!R.presentesPendentes(p,t).includes(ID));assert.ok(!p.inventario.materiais?.pocao_xp_natal)}
  const p=novo();R.anotarPresenca(p,N.fim);const volta=R.normalizar(JSON.parse(JSON.stringify(p)));assert.ok(!abre(volta,N.fim+864e5).erro,'entrou no prazo e perdeu');
  assert.ok(R.presentesPendentes(p,N.inicio).includes(ID));assert.ok(!abre(p,N.inicio).erro);assert.ok(abre(p,N.inicio).erro,'recebeu duas vezes');
  assert.equal(p.inventario.materiais.pocao_xp_natal,5);assert.deepEqual([...p.estado_servidor.cosmeticos.tem],['capa_noel']);assert.equal(p.estado_servidor.cosmeticos.usa.capa,'capa_noel');
  assert.equal(R.atributos(p).vidaMax,R.atributos(novo()).vidaMax,'capa só muda a aparência');
  assert.ok(!A.executar(p,'cosmetico',{tipo:'capa',id:null},{agora:1}).erro);assert.ok(!p.estado_servidor.cosmeticos.usa.capa);assert.ok(A.executar(novo(),'cosmetico',{tipo:'capa',id:'capa_noel'},{agora:1}).erro);
  const usa=(q,id,agora)=>A.executar(q,'usarElixirXp',id?{id}:{},{agora}),T=N.fim+5e9;
  assert.ok(!usa(p,'pocao_xp_natal',T).erro);usa(p,'pocao_xp_natal',T+1000);assert.equal(p.estado_servidor.xp_natal_ate,T+36e5);assert.equal(p.inventario.materiais.pocao_xp_natal,3);
  assert.equal(R.bonusPocaoXp(p.estado_servidor,T+36e5-1),.2);assert.equal(R.bonusPocaoXp(p.estado_servidor,T+36e5+1),0);
  p.inventario.materiais.elixir_xp_3h=1;assert.ok(!usa(p,null,T).erro);assert.equal(R.bonusPocaoXp(p.estado_servidor,T+1),.2,'vale a maior');assert.equal(R.bonusPocaoXp(p.estado_servidor,T+2*36e5),.1);
  for(const ruim of ['ferro','__proto__','constructor','elixir_xp_3h'])assert.ok(usa(p,ruim,T).erro);
  const luta=(com)=>{const q=novo();if(com)q.estado_servidor.xp_natal_ate=2e12;q.estado_servidor.combate={tipo:'borrao',tipos:['borrao'],monstro:'0',monstros:['0'],zona:'clareira',semente:1};q.nivel=1;
    return A.executar(q,'finalizarCombate',{},{agora:1e12,rnd:()=>.5,resultadoParty:{estado:{fim:'vitoria',atores:{jogador:{vida:10}}},rnd:()=>.99}}).resposta.xp};
  assert.equal(luta(true),Math.round(luta(false)*1.2));console.log('Natal OK');
}
{ // prova da subclasse: só conta do Nv 20 em diante, uma etapa por vez, e a escolha é para sempre
  const M=R.MISSOES,ids=Object.keys(R.MONSTROS),q=R.normalizar({nome:'x',classe:'lamina',nivel:19,matizes:{rubro:10,aureo:10,anil:10,violeta:10},pontos_livres:0,inventario:{itens:[],materiais:{},pocoes:0,moedas:9000},equipados:{},estado_servidor:{missoes:{prog:{despertar_sub1:5},feitas:{}}}});
  const m=M.find(x=>x.id==='despertar_sub1'),st=()=>R.progressoMissao(q,m),mata=(t,n)=>{for(let i=0;i<n;i++)R.registrarProgressoMissao(q,'matar',{tipo:t})};
  const comum=ids.find(i=>{const c=R.MONSTROS[i];return c.nivel===20&&!c.chefe&&!c.minichefe&&!c.raid});assert.ok(comum);
  mata(comum,30);assert.equal(st().atual,0,'contou antes do Nv 20');q.nivel=20;assert.equal(st().pronta,false);
  mata('senhora_mare',3);mata('guardiao_sol',1);mata('borrao',9);const j=st().atual;mata(comum,11-j);assert.equal(st().etapa,0);mata(comum,5);assert.deepEqual([st().etapa,st().atual],[1,12]);
  mata('senhora_mare',4);assert.equal(st().atual,12);mata('guardiao_sol',5);assert.deepEqual([st().etapa,st().atual],[2,14]);mata('chefao_solaria',1);mata('arauto',1);assert.equal(st().pronta,false);
  assert.ok(R.resgatarMissao(q,m.id).erro);assert.ok(R.escolherRamo(q,'A').erro);mata('lorde_crepusculo_n16',1);assert.ok(st().pronta);
  assert.ok(!R.resgatarMissao(q,m.id).erro);assert.equal(R.temMissaoSubclasse(q,1),true);
  assert.equal(R.escolherRamo(q,'A').ramo,'A');assert.ok(R.escolherRamo(q,'B').erro);q.nivel=20;assert.ok(!R.redistribuir(q).erro);assert.equal(q.estado_servidor.ramo,'A');assert.ok(R.escolherRamo(q,'B').erro);
  const fora=R.MATIZES.find(c=>!R.PARES.lamina.A.includes(c));assert.ok(!R.investir(q,fora,1));assert.ok(R.investir(q,R.PARES.lamina.A[0],5));
  const m2=M.find(x=>x.id==='despertar_sub2_nv50');q.nivel=50;const n50=ids.find(i=>{const c=R.MONSTROS[i];return c.nivel>=50&&!c.chefe&&!c.minichefe&&!c.raid});mata(n50,25);mata('errante_astral',5);mata('vigia_nucleo',1);assert.ok(!R.progressoMissao(q,m2).pronta);mata('vigia_nucleo',1);assert.ok(R.progressoMissao(q,m2).pronta);
  // as três etapas têm alvo no mundo ou em dungeon que o nível alcança
  console.log('Prova da subclasse em etapas e escolha definitiva OK');
}
// Escolha: em cada nível há pelo menos duas regiões abertas com monstros de Nv-2 a Nv+2, e o mapa anuncia a faixa que tem de verdade.
{
  const comum=(m)=>!m.chefe&&!m.raid&&!m.minichefe&&!m.variante,Z=vm.runInContext('ZONAS',ctx),abertas=Object.keys(Z).filter(z=>!Z[z].dungeon);
  for(let n=1;n<=60;n++){const l=abertas.filter(z=>ctx.z[z].monstros.filter(m=>comum(R.MONSTROS[m.tipo])&&Math.abs(R.MONSTROS[m.tipo].nivel-n)<=2).length>=8);assert.ok(l.length>=2,'Nv '+n+' só tem '+l)}
  for(const z of abertas){const nv=ctx.z[z].monstros.map(m=>R.MONSTROS[m.tipo]).filter(comum).map(m=>m.nivel),[a,b]=Z[z].faixa;assert.ok(Math.min(...nv)>=a&&Math.max(...nv)<=b&&Math.min(...nv)<=a+2&&Math.max(...nv)>=b-2,z+' anuncia '+a+'–'+b+' e tem '+Math.min(...nv)+'–'+Math.max(...nv))}
  R.PLANO_UP.forEach((u,i,l)=>{const [a,b]=u.faixa.replace('Nv ','').split('–').map(Number);assert.equal(a,i?i*5:1);assert.equal(b,(i+1)*5)});
  console.log('Escolha de região OK: duas ou mais em cada nível, do 1 ao 60');
}
// Missões: vão do 1 ao 60 sem buraco, com monstros que existem, e o XP das altas não substitui a caça.
{
  const M=R.MISSOES,vivos=new Set(Object.values(ctx.z).flatMap(z=>z.monstros.map(m=>m.tipo)));
  vm.runInContext('Object.keys(ZONAS).filter(z=>ZONAS[z].dungeon).flatMap(z=>[1,2,3,4,5,6].filter(f=>f>=(ZONAS[z].faixaMin||1)).map(f=>povoDaDungeon(z,f)))',ctx).forEach(p=>[...p.comuns,p.mini,p.chefe].forEach(t=>vivos.add(t)));
  assert.equal(new Set(M.map(m=>m.id)).size,M.length,'missão repetida');
  M.forEach((m,i)=>{assert.ok(m.nv>=1&&m.nv<=60,m.id+' sem nível');if(i)assert.ok(m.nv-M[i-1].nv<=6,'buraco antes de '+m.id);
    if(m.etapas)assert.equal(m.meta,m.etapas.reduce((s,e)=>s+e.meta,0),m.id+' soma das etapas');
    for(const t of [m,...m.etapas||[]].flatMap(e=>e.tipos||[]))assert.ok(R.MONSTROS[t]&&vivos.has(t),m.id+' pede '+t+', que não aparece no mundo');
    // XP: fatia da barra do nível, que diminui aos poucos e sem degrau (comum 8% → 2% no 45, principal 22% → 6%); do 45 em diante nunca passa de 6%
    const fatia=(m.rec.xp||0)/R.xpParaSubir(Math.min(59,m.nv)),comumXp=m.nv<=9?.08:.08*Math.pow(.019/.08,(m.nv-9)/36);
    if(m.nv>5&&m.nv<45)assert.ok(fatia>=comumXp*.95&&fatia<=(m.nv<=22?.25:.23*Math.pow(.056/.22,(m.nv-22)/23)),m.id+' fora da curva: '+(100*fatia).toFixed(1)+'%');
    if(m.nv>=45)assert.ok(fatia<=.06,m.id+' dá XP demais')});
  // nenhum nível fica só com uma missão pequena, e a parte das missões na barra só cai, de dez em dez níveis
  {const fx=[];for(let a=1;a<60;a+=10){let x=0,b=0;for(let n=a;n<Math.min(60,a+10);n++){x+=M.filter(m=>m.nv===n).reduce((s,m)=>s+(m.rec.xp||0),0);b+=R.xpParaSubir(n)}fx.push(x/b)}fx.forEach((f,i)=>i&&assert.ok(f<fx[i-1],'missões voltam a pesar mais: '+fx.map(v=>(100*v).toFixed(1))));console.log('Parte das missões na barra',fx.map(v=>(100*v).toFixed(1)+'%').join(' → '))}
  let preciso=0;for(let n=31;n<60;n++)preciso+=R.xpParaSubir(n);
  const dado=M.filter(m=>m.nv>30).reduce((s,m)=>s+(m.rec.xp||0),0);assert.ok(dado<preciso*.065,'missões altas dão '+(100*dado/preciso).toFixed(1)+'%');
  assert.equal(M.at(-1).nv,60);
  assert.ok(R.missaoEmFoco(R.normalizar({nome:'x',classe:'lamina',nivel:50,matizes:{},estado_servidor:{ramo:'A',missoes:{feitas:{despertar_sub1:true}}}})).nv>=44,'Nv 50 vê missão de iniciante');
  for(const e of M.flatMap(m=>m.etapas||[m]))if(e.vale)assert.ok([...vivos].some(t=>e.vale(R.MONSTROS[t])),'nada serve para '+(e.txt||e.nome));
  // trancada até o nível: antes dele nada conta, nem dá para resgatar com progresso antigo
  const novo=(nivel,prog={},feitas={})=>R.normalizar({nome:'x',classe:'lamina',nivel,matizes:{},inventario:{},equipados:{},estado_servidor:{missoes:{prog,feitas}}});
  for(const m of M){const q=novo(m.nv-1||1,{[m.chave||m.id]:999});if(m.nv>1){assert.ok(R.resgatarMissao(q,m.id).erro,m.id+' resgatou antes do nível');assert.ok(!R.progressoMissao(q,m).pronta)}}
  for(let n=1;n<=60;n++){const g=R.missoesPorGrupo(novo(n));assert.equal(g.abertas.length+g.trancadas.length+g.feitas.length,M.length);assert.ok(g.abertas.every(x=>x.m.nv<=n)&&g.trancadas.every(x=>x.m.nv>n));assert.ok(M.some(m=>m.nv===n),'sem missão no Nv '+n)}
  // cada missão, feita do começo ao fim, na ordem, fica pronta e paga uma vez só
  const alvoDe=(e)=>e.tipos?e.tipos[0]:e.vale?[...vivos].find(t=>e.vale(R.MONSTROS[t])):null;
  for(const m of M.filter(m=>!['equipados','nivel'].includes(m.tipo)&&m.id!=='despertar_sub2_nv50')){const q=novo(m.nv);
    (m.etapas||[m]).forEach((e,i)=>{const t=alvoDe(e);for(let k=0;k<e.meta;k++){assert.ok(!R.progressoMissao(q,m).pronta,m.id);if(m.etapas)assert.equal(R.progressoMissao(q,m).etapa,i);t?R.registrarProgressoMissao(q,'matar',{tipo:t}):R.registrarProgressoMissao(q,e.tipo,{})}});
    assert.ok(R.progressoMissao(q,m).pronta,m.id+' não fecha');assert.ok(!R.resgatarMissao(q,m.id).erro);assert.ok(R.resgatarMissao(q,m.id).erro)}
  // dificuldade: a caça comum pede cada vez mais; quem já tinha cumprido a meta antiga não perde
  const caca=(a,b)=>{const l=M.filter(m=>m.nv>=a&&m.nv<=b).filter(m=>{const t=(m.etapas||[m])[0].tipos;return t&&m.meta>=5&&!R.MONSTROS[t[0]].minichefe&&!R.MONSTROS[t[0]].chefe}).map(m=>m.meta);return l.reduce((x,y)=>x+y,0)/l.length};
  const cs=[[1,9],[10,19],[20,29],[30,39],[40,49],[50,60]].map(f=>caca(...f));cs.forEach((c,i)=>i&&assert.ok(c>cs[i-1],'dificuldade cai: '+cs));console.log('Meta média por faixa',cs.map(Math.round).join(' → '));
  for(const m of M.filter(m=>m.antes)){const [k,n]=m.antes;assert.ok(R.progressoMissao(novo(m.nv,{[k]:n},{despertar_sub1:true}),m).atual===m.meta,m.id);if(!m.etapas)assert.equal(R.progressoMissao(novo(m.nv,{[k]:1}),m).atual,1)}
  { // meta antiga pela metade entra na mesma proporção na primeira etapa, e o próximo monstro soma em cima
    const m=M.find(x=>x.id==='forte_congelado'),q=novo(49,{forte_congelado:5,forte_congelado_et:2});assert.equal(R.progressoMissao(q,m).atual,25);R.registrarProgressoMissao(q,'matar',{tipo:'cavaleiro_congelado'});assert.equal(R.progressoMissao(q,m).atual,26);
  }
  // prêmio além do XP: principal dá peça que a classe usa, chefe dá runa, comum dá material; mochila cheia não perde a peça
  { const conta={peca:0,runa:0,materiais:0};
    for(const m of M){const t=['peca','runa','materiais'].filter(k=>m.rec[k]!==undefined);assert.equal(t.length,1,m.id+' '+t);conta[t[0]]++;assert.ok(R.premioMissaoTexto(m).length>=2)}
    for(const classe of ['guardiao','lamina','atirador','tecelao'])for(const m of M.filter(m=>m.rec.peca)){const q=R.normalizar({nome:'x',classe,nivel:Math.max(10,m.nv),matizes:{},inventario:{},equipados:{},estado_servidor:{ramo:'A',missoes:{feitas:{}}}}),vistos=new Set();
      for(let i=0;i<7;i++){const it=R.pecaDaMissao(q,m,()=>(i*.37)%1);assert.equal(it.raridade,m.rec.peca);assert.ok(!R.motivoBloqueioEquip(q,it),m.id+' '+classe+' '+it.nome);assert.ok(it.nivelReq<=Math.max(10,m.nv)&&it.nivelReq>=Math.min(45,m.nv-10),m.id+' Nv '+it.nivelReq);vistos.add(it.slot);q.inventario.itens.push(it)}
      assert.ok(vistos.size>=6,m.id+' repete a parte: '+[...vistos])}
    const m=M.find(x=>x.id==='gelo_mare'),q=novo(12,{[m.chave||m.id]:99});while(R.itensNaMochila(q)<R.MAX_MOCHILA)q.inventario.itens.push({id:'c'+q.inventario.itens.length,nome:'x',slot:'elmo'});
    assert.ok(/mochila/.test(R.resgatarMissao(q,m.id).erro));assert.ok(!q.estado_servidor.missoes.feitas[m.id]);q.inventario.itens.pop();const r=R.resgatarMissao(q,m.id,()=>.3);assert.equal(q.inventario.itens.at(-1),r.item);assert.ok(R.ganhoMissaoTexto(r).some(t=>t.includes(r.item.nome)));
    const c=M.find(x=>x.id==='fundo_poco'),z=novo(10,{[c.chave||c.id]:99}),rr=R.resgatarMissao(z,c.id,()=>.3);assert.equal(z.inventario.materiais[rr.runa],1);assert.ok(/_pequena$/.test(rr.runa));
    console.log('Prêmios das missões',conta) }
  console.log('Missões OK',M.length,'XP do Nv 31 ao 60:',(100*dado/preciso).toFixed(1)+'%');
}
// Revisão geral: o que já falhou uma vez não volta.
{
  const novo=(x={})=>R.normalizar({nome:'Teste',classe:'guardiao',nivel:20,xp:0,matizes:{},inventario:{},equipados:{},estado_servidor:{},...x}),A=ctx.ac,op={agora:1e12,rnd:()=>.5};
  const aberta=(p,x={})=>{p.estado_servidor.combate={tipo:'borrao',tipos:['borrao'],monstro:'0',monstros:['0'],zona:'clareira',semente:7,vidaInicio:900,inicio:1e12-1000,...x};return p};
  const fim=(f,vida)=>({...op,resultadoParty:{estado:{fim:f,atores:{jogador:{vida}}},rnd:()=>.99}});
  // resposta perdida: repetir devolve o mesmo resultado e não premia de novo
  const z={...op,zonas:ctx.z,novaSemente:()=>7},p=novo(),i=A.executar(p,'iniciarCombate',{zona:'clareira',monstro:0},z);assert.ok(!i.erro,i.erro);
  const um=A.executar(p,'finalizarCombate',{jogadas:[],semente:7},z),foto=JSON.stringify([p.xp,p.nivel,p.inventario]),q=R.normalizar(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(JSON.stringify(A.executar(q,'finalizarCombate',{jogadas:[],semente:7},z)),JSON.stringify(um));assert.equal(JSON.stringify([q.xp,q.nivel,q.inventario]),foto);
  assert.ok(A.executar(q,'finalizarCombate',{jogadas:[],semente:8},z).erro);
  // fugir não cura; derrota continua em 40%
  const v=novo(),max=R.atributos(v).vidaMax;
  assert.equal(A.executar(aberta(v),'finalizarCombate',{},fim('abandono',5)).resposta.vida,5);
  assert.equal(A.executar(aberta(v),'finalizarCombate',{},fim('abandono',max)).resposta.vida,Math.round(max*.4));
  assert.equal(A.executar(aberta(v),'finalizarCombate',{},fim('derrota',0)).resposta.vida,Math.round(max*.4));
  // luta esquecida: some sozinha e nunca fica melhor que fugir; a da Party não é mexida
  const e=aberta(novo(),{vidaInicio:9});A.encerrarAbandonada(e,1e12);assert.ok(!e.estado_servidor.combate&&e.estado_servidor.vida===9);
  const pt=aberta(novo(),{sala:'x'});A.encerrarAbandonada(pt,1e12);assert.ok(pt.estado_servidor.combate);
  const velha=aberta(novo(),{inicio:1e12-36e5});assert.ok(!/combate/.test(A.executar(velha,'contrato',{id:'x',dia:'y'},op).erro));
  // mochila cheia avisa
  const chefe=Object.keys(R.MONSTROS).find(k=>R.MONSTROS[k].raid),c=novo({nivel:60}),v0=novo({nivel:60});for(let n=0;n<R.MAX_MOCHILA;n++)c.inventario.itens.push({id:'a'+n,nome:'x',slot:'anel',nivelReq:1,atributos:{}});
  assert.equal(R.premios(c,[chefe],()=>.5,1,'clareira').perdidos,1);assert.equal(R.premios(v0,[chefe],()=>.5,1,'clareira').perdidos,0);
  // minerar tem intervalo; nomes internos não viram mercadoria
  const mi=novo({profissoes:{minerador:{nivel:60,xp:0}}}),idx=ctx.z.clareira.veios.map((_,n)=>n);
  const ok=idx.find(n=>!A.executar(mi,'minerar',{zona:'clareira',veio:n},z).erro);assert.notEqual(ok,undefined);
  assert.match(A.executar(mi,'minerar',{zona:'clareira',veio:idx.find(n=>n!==ok)},z).erro,/Termine de minerar/);
  for(const ruim of ['constructor','__proto__','toString']){assert.ok(R.comprar(mi,ruim,1).erro);assert.ok(R.vender(mi,ruim,1).erro)}
  // combate
  const mapa=Array.from({length:40},()=>Array(40).fill(0)),H=(cl,ramo,nv,at)=>{const cs=ramo?R.PARES[cl][ramo]:R.MATIZES;return R.normalizar({nome:'x',classe:cl,nivel:nv,matizes:{[cs[0]]:60,[cs[1]]:40},inventario:{itens:[],materiais:{},pocoes:0},equipados:{},estado_servidor:{ramo,ativas:at}})};
  const L=(h,t,pos)=>{const e=R.criarCombate(structuredClone(mapa),{x:20,y:20},h,t,0,null,1);e.chao={};for(const k in pos)Object.assign(e.atores[k],{x:pos[k][0],y:pos[k][1]});e.atores.jogador.energia=50;return e},meio=()=>.5;
  const usar=(e,id,x,y)=>{if(!e.atores.jogador.habilidades.includes(id))e.atores.jogador.habilidades.push(id);const r=R.usarHabilidade(e,'jogador',id,{x,y},meio);assert.ok(!r.erro,id+': '+r.erro);return r};
  let l=L(H('atirador','B',60,[]),['mamute_ancestral','mamute_ancestral'],{jogador:[3,5],monstro:[6,5],monstro_2:[6,7]});usar(l,'n_dois_destinos',6,5);assert.ok(l.atores.monstro.marca&&l.atores.monstro_2.marca,'sela dois');
  l=L(H('tecelao','A',60,[]),['mamute_ancestral'],{jogador:[3,5],monstro:[6,5]});const al=structuredClone(l.atores.jogador);Object.assign(al,{id:'B',uid:'B',x:3,y:6,vida:50});l.atores.B=al;usar(l,'n_agua_benta',6,5);assert.ok(al.vida>50||l.atores.B.vida>50,'água benta cura o aliado');
  l=L(H('lamina',null,18,[]),['sentinela'],{jogador:[4,5],monstro:[5,5]});const antes=R.zonaPerigo(l).size;usar(l,'n_rasteira_gelada',5,5);assert.ok(R.zonaPerigo(l).size<antes,'preso encolhe a zona de perigo');
  l.atores.monstro.enraizado=0;l.atores.monstro.preso=true;l.atores.monstro.frio=0;l.atores.monstro.lentidao=0;assert.equal(R.zonaPerigo(l).size,antes,'quem se solta volta a ameaçar');
  l=L(H('atirador',null,18,[]),['sentinela'],{jogador:[3,5],monstro:[8,5]});const j=l.atores.jogador,fl=R.HABILIDADES.n_flecha||Object.values(R.HABILIDADES).find(h=>h.visao&&h.dano&&h.alcance?.[1]>=5),livre=R.alcanceReal(j,fl)[1];j.cegoAgora=2;assert.equal(R.alcanceReal(j,fl)[1],livre-2,'cego encurta o tiro');
  l=L(H('tecelao','B',60,[]),['mamute_ancestral'],{jogador:[1,5],monstro:[9,9]});usar(l,'n_totem_de_fogo',2,5);const inv=()=>Object.values(l.chao).find(c=>c.invocacao)?.invocacao;assert.ok(inv(),'totem');usar(l,'n_fenix',1,5);
  let voltou=0,ant=inv().turnos;for(let n=0;n<6&&!l.fim;n++){l.atores.jogador.vida=l.atores.jogador.vidaMax;R.passarTurno(l);R.passarTurno(l);const t=inv()?.turnos||0;if(t>ant)voltou++;ant=t}assert.equal(voltou,1,'Fênix devolve a invocação uma vez');
  console.log('Revisão geral OK');
}
{ // chefões de raid: relógio, sozinho ou em grupo, um prêmio por aparição, carona e cosméticos
  const M=vm.runInContext('({chefoesAgora,agendaDeChefoes,CHEFOES,CHEFAO})',ctx),MIN=6e4,CIC=40*MIN,base=Math.floor(1.8e12/(2*CIC))*2*CIC+180*MIN;
  const vistos=[];for(let n=0;n<24;n++){const cs=M.chefoesAgora(base+n*CIC);assert.equal(cs.length,4,'quatro por vez');assert.equal(cs.map(c=>R.MONSTROS[c.tipo].nivel).join(),'30,40,50,60','um de cada nível');assert.equal(new Set(cs.map(c=>c.zona)).size,4);for(const c of cs){assert.equal(c.some-c.nasce,30*MIN);if(n)assert.ok(!vistos[n-1].includes(c.tipo))}vistos.push(cs.map(c=>c.tipo));assert.equal(M.chefoesAgora(base+n*CIC+31*MIN).length,0)}
  assert.equal(new Set(vistos.slice(0,2).flat()).size,8,'cada um volta de 1h20 em 1h20');assert.equal(M.agendaDeChefoes(base).length,8);
  const A=ctx.ac,novo=(nivel,x={})=>R.normalizar({nome:'T',classe:'guardiao',nivel,xp:0,matizes:{},inventario:{},equipados:{},estado_servidor:{},...x});
  for(const c of M.CHEFOES){
    const agora=base+vistos.findIndex(v=>v.includes(c.tipo))*CIC+6e4,nv=R.MONSTROS[c.tipo].nivel,ms=ctx.z[c.zona].monstros,i=ms.findIndex(m=>m.tipo===c.tipo),o={agora,zonas:ctx.z,novaSemente:()=>7,rnd:()=>.5};
    assert.equal(i,ms.length-1,'fica por último, para não mudar o número dos outros');
    const p=novo(nv),r=A.executar(p,'iniciarCombate',{zona:c.zona,monstros:[i,0]},o);assert.ok(!r.erro,r.erro);assert.deepEqual([...p.estado_servidor.combate.tipos],[c.tipo]);
    assert.match(A.executar(novo(nv),'iniciarCombate',{zona:c.zona,monstro:i},{...o,agora:agora+31*MIN}).erro,/já foi embora/);
    const vence=(q,agiu,rnd=.5,mais=0)=>{const ag=agora+mais;assert.ok(!A.executar(q,'iniciarCombate',{zona:c.zona,monstro:i},{...o,agora:ag,participantes:4}).erro);q.estado_servidor.combate.niveis||=[nv,nv,nv,nv];return A.executar(q,'finalizarCombate',{},{...o,agora:ag+5e4,resultadoParty:{rnd:()=>rnd,estado:{fim:'vitoria',atores:{jogador:{vida:50,agiu}}}}}).resposta};
    const a=novo(nv),v=vence(a,10,.01);assert.equal(v.chefao,'cheio');assert.ok(v.xp>0&&v.moedas>0&&v.reliquias.length,c.tipo);assert.ok(v.xp<R.xpParaSubir?.(nv)*.6||!R.xpParaSubir);
    assert.ok(R.COSMETICOS[v.cosmetico]?.chefao===c.tipo);assert.ok(!A.executar(a,'cosmetico',{tipo:'mascote',id:v.cosmetico},o).erro);assert.equal(a.estado_servidor.cosmeticos.usa.mascote,v.cosmetico);
    assert.ok(A.executar(a,'cosmetico',{tipo:'aura',id:'aura_brasa'},o).erro,'não usa o que não tem');assert.ok(A.executar(a,'cosmetico',{tipo:'mascote',id:'__proto__'},o).erro);
    a.estado_servidor.monstros={};const v2=vence(a,10);assert.equal(v2.chefao,'ajuda');assert.equal(v2.xp+v2.moedas+v2.reliquias.length,0);
    { a.nivel=nv;const v3=vence(a,10,.5,2*CIC);assert.equal(v3.chefao,'repetido');assert.ok(v3.xp>0&&v3.xp<v.xp*.5&&!v3.reliquias.length,'30% entre um prêmio cheio e outro');a.nivel=nv;assert.equal(vence(a,10,.5,6*CIC).chefao,'cheio','volta cheio depois de 4 horas'); }
    const parado=vence(novo(nv),1),fraco=vence(novo(nv-12),10);for(const f of [parado,fraco]){assert.equal(f.chefao,'carona');assert.equal(f.reliquias.length,0);assert.equal(f.cosmetico,null)}
  }
  console.log('Chefões de raid OK');
}
{ // golpe mortal dos chefões: cumpriu a tarefa, vive; não cumpriu, cai. Escudo não segura.
  const V={guardiao:'escudo'},luta=tipo=>{const m=R.MONSTROS[tipo],p=R.normalizar({nome:'T',classe:'guardiao',nivel:m.nivel,xp:0,matizes:{},inventario:{},equipados:{},estado_servidor:{}}),z=ctx.z.solaria,l=R.criarCombate(z.mapa,z.monstros[0],p,[tipo],7,null,4),j=l.atores.jogador,mo=l.atores.monstro;mo.vida=mo.vidaMax=1e6;j.vida=j.vidaMax=1e6;
    const roda=()=>{R.passarTurno(l);const x=R.turnoMonstro(l,()=>.5).eventos;R.passarTurno(l);return x};let ev=[],n=0;while(!mo.mortal&&n++<12)ev=roda();assert.ok(mo.mortal,tipo+' anuncia');assert.ok(l.turno>=4&&ev.some(e=>e.tipo==='mortal'));return{l,j,mo,roda}};
  const fim=(q)=>{let ev=[],n=0;while(q.mo.mortal&&n++<6)ev=q.roda();return ev.find(e=>e.tipo==='mortalFim')};
  const bate=(q,v)=>{q.mo.mortal.feito+=v;q.mo.mortal.por[q.j.uid||q.j.id]=v};
  for(const [tipo,cumpre] of [['chefao_solaria',q=>bate(q,q.mo.mortal.meta)],['chefao_brasa',q=>bate(q,q.mo.mortal.meta)],['chefao_fronteira',q=>bate(q,q.mo.mortal.meta)],['chefao_vesperia',q=>{q.j.vida=q.j.vidaMax}],['chefao_mare',q=>{const c=q.mo.mortal.casas[0];assert.ok(R.hexDist?R.hexDist(c,q.j)>=1:true);q.j.x=c.x;q.j.y=c.y}]]){
    let q=luta(tipo);assert.ok(!R.situacaoMortal(q.l,q.mo,q.j).ok||tipo==='chefao_vesperia');assert.equal(R.situacaoMortal(q.l,q.mo,q.j).rodadas,R.MONSTROS[tipo].mortal.rodadas);
    if(tipo==='chefao_vesperia')q.j.vida=q.j.vidaMax*.5;q.j.escudo=1e9;let f=fim(q);assert.deepEqual([...f.caem],['jogador'],tipo+' mata');assert.equal(q.j.vida,0);assert.equal(q.l.fim,'derrota');
    q=luta(tipo);cumpre(q);assert.ok(R.situacaoMortal(q.l,q.mo,q.j).ok,tipo+' cumprido');q.j.vida=q.j.vidaMax;q.mo.congelado=false;
    if(tipo==='chefao_mare'){const x=q.roda();f=x.find(e=>e.tipo==='mortalFim')}else f=fim(q);assert.equal(f.caem.length,0,tipo+' poupa');assert.ok(q.j.vida>0);
  }
  { // o dano do jogador conta para a tarefa, e a maré abre uma casa por pessoa e mais uma
    const q=luta('chefao_brasa'),h=q.j.habilidades.find(k=>R.HABILIDADES[k].dano?.[1]>0&&R.HABILIDADES[k].alcance[1]===1);q.j.x=q.mo.x-1;q.j.y=q.mo.y;q.l.casas[q.j.y][q.j.x]=0;q.j.energia=30;q.mo.escudo=0;const v=q.mo.vida;R.usarHabilidade(q.l,'jogador',h,{x:q.mo.x,y:q.mo.y},()=>.5);if(v>q.mo.vida)assert.ok(q.mo.mortal.por[q.j.uid||q.j.id]>0,'conta por jogador');
    assert.ok(luta('chefao_mare').mo.mortal.casas.length>=2);
  }
  { // golpes que se resolvem pela posição: sozinho mede pelo chefão, em grupo pelos aliados
    for(const [tipo,sozinhoBom,sozinhoRuim,juntoBom,juntoRuim] of [['chefao_serra',4,3,[4,9],[2,9]],['chefao_picos',2,3,[6,7],[6,9]],['chefao_planalto',3,2,[2,6],[2,4]]]){
      const prova=(xs,ok)=>{const q=luta(tipo);q.mo.vida=q.mo.vidaMax;const pos=()=>{Object.assign(q.mo,{x:0,y:5,congelado:false,energia:0});for(let x=0;x<10;x++)q.l.casas[5][x]=0;Object.assign(q.j,{x:xs[0],y:5,vida:q.j.vidaMax});if(xs[1]!=null){const o=q.l.atores.B||={...structuredClone(q.j),id:'B',uid:'B'};Object.assign(o,{x:xs[1],y:5,vida:o.vidaMax})}};
        let f,n=0;while(q.mo.mortal&&n++<6){pos();assert.equal(R.situacaoMortal(q.l,q.mo,q.j).ok,ok,tipo+' '+xs);assert.ok(R.situacaoMortal(q.l,q.mo,q.j).txt.length>10);f=q.roda().find(e=>e.tipo==='mortalFim')||f}assert.equal(f.caem.includes('jogador'),!ok,tipo+' '+xs+' resolve')};
      prova([sozinhoBom],true);prova([sozinhoRuim],false);prova(juntoBom,true);prova(juntoRuim,false);
      const c=luta(tipo);assert.equal(R.situacaoMortal(c.l,c.mo,c.j).rodadas,R.MONSTROS[tipo].mortal.rodadas);assert.ok(R.RESUMO_MORTAL[R.MONSTROS[tipo].mortal.tipo]);
    }
  }
  { // chefão não sai do lugar: empurrão, puxão, troca, raiz, gelo e sem rumo não pegam; veneno e brasas pegam
    let provou=0;for(const [k,h] of Object.entries(R.HABILIDADES)){if(!(h.empurrar||h.puxar||h.trocar||h.confundir||h.enraizar||h.congelar)||h.alvo!=='inimigo')continue;const q=luta('chefao_brasa'),d=h.alcance[0]||1;q.mo.mortal=null;Object.assign(q.mo,{x:6,y:5});Object.assign(q.j,{x:6-d,y:5,energia:40,habilidades:[k],recargas:{}});for(let x=0;x<10;x++)q.l.casas[5][x]=0;const r=R.usarHabilidade(q.l,'jogador',k,{x:6,y:5},()=>.5);if(r.erro)continue;provou++;assert.deepEqual([q.mo.x,q.mo.y,!!q.mo.congelado,q.mo.enraizado||0,q.mo.confuso||0],[6,5,false,0,0],k)}
    assert.ok(provou>=5,'habilidades provadas '+provou);
  }
  console.log('Golpes mortais OK');
}
{ // dungeons: cada uma com o próprio povo, dentro da faixa, do mais fraco ao mais forte e com o chefe no topo
  const D=vm.runInContext('({gerarZona,listaMonstros,povoDaDungeon,pontosDungeon,casasAlcancaveis,hexDist,FAIXAS_DUNGEON,ZONAS,T,DUNGEON_V,eventoDungeon})',ctx),A=ctx.ac,M=R.MONSTROS;
  const dun=Object.keys(D.ZONAS).filter(z=>D.ZONAS[z].dungeon);let casos=0;
  for(const z of dun)for(let f=D.ZONAS[z].faixaMin||1;f<=6;f++){
    const fx=D.FAIXAS_DUNGEON[f],teto=[10,19,29,39,50,60][f-1],p=D.povoDaDungeon(z,f),nv=t=>M[t].nivel;
    for(const t of [...p.comuns,p.mini,p.chefe]){assert.ok(M[t],z+f+t);assert.ok(nv(t)>=fx.min-(f===2?1:0)&&nv(t)<=teto,`${z} ${f} ${t} Nv ${nv(t)}`)}
    assert.ok(p.comuns.every(t=>!M[t].chefe&&!M[t].minichefe&&!M[t].variante),z+f+' comum');assert.ok(M[p.mini].minichefe&&!M[p.mini].chefe,z+f+' mini');assert.ok(M[p.chefe].chefe,z+f+' chefe');
    assert.ok([...p.comuns,p.mini].every(t=>nv(t)<=nv(p.chefe)+(z==='claustro_nevoa'?0:0)),z+f+' chefe no topo');
    for(let s=1;s<=6;s++){const seed=Math.imul(s*7+f,2654435769)>>>0,g=D.gerarZona(z,seed),l=D.listaMonstros(g.mapa,z,seed,f),livre=D.casasAlcancaveis(g.mapa,g.inicio),pt=D.pontosDungeon(g.mapa,g.salas);casos++;
      assert.equal(l.at(-1).tipo,p.chefe);assert.equal(l.filter(m=>M[m.tipo].chefe).length,1);assert.equal(l.filter(m=>m.tipo===p.mini).length,D.eventoDungeon(seed)==='ronda'?2:1);
      for(const m of l)assert.ok(livre.has(m.x+','+m.y));for(const c of Object.values(pt)){assert.ok(livre.has(c.x+','+c.y));assert.equal(g.mapa[c.y][c.x],D.T.CHAO)}assert.ok(D.hexDist(pt.chefe,pt.saida)>1);}
  }
  // as missões continuam possíveis, e a versão mais forte do mesmo chefe também conta
  for(const [z,f,t] of [['fornalha',2,'senhor_brasa'],['cripta',2,'arauto'],['santuario',2,'senhora_mare'],['cidadela_sol',3,'arconte_solar'],['abismo_vesp',3,'lorde_crepusculo'],['nucleo_cinzento',5,'vigia_nucleo']])assert.equal(D.povoDaDungeon(z,f).chefe,t);
  assert.equal(M.lorde_crepusculo_n39.conta,'lorde_crepusculo');assert.equal(M.lorde_crepusculo_n10.conta,null);
  // baús: trancados até cair quem guarda, um de cada por incursão, e a dungeon limpa rende mais
  const z='abismo_vesp',seed=987654321,agora=Date.now(),o={...opts,rnd:()=>.5,agora},g=D.gerarZona(z,seed),l=D.listaMonstros(g.mapa,z,seed,3),ult=l.length-1;
  const novo=()=>R.normalizar({id:crypto.randomUUID(),classe:'guardiao',nivel:28,matizes:{anil:20},inventario:{itens:[],materiais:{},pocoes:0,moedas:0}});
  const vence=(q,i)=>{const r=A.executar(q,'iniciarCombate',{zona:z,monstro:i,sementeDungeon:seed,faixaTier:3,mapaV:D.DUNGEON_V},o);assert.ok(!r.erro,r.erro);return A.executar(q,'finalizarCombate',{},{...o,resultadoParty:{rnd:()=>.9,estado:{fim:'vitoria',atores:{jogador:{vida:50}}}}})};
  const bau=(q,qual,mais={})=>A.executar(q,'abrirBauDungeon',{zona:z,sementeDungeon:seed,qual,...mais},o);
  const q=novo();assert.match(A.executar(q,'iniciarCombate',{zona:z,monstro:0,sementeDungeon:seed,faixaTier:3},o).erro,/atualização/);
  assert.ok(bau(q,'chefe').erro);vence(q,0);assert.ok(bau(q,'chefe').erro);assert.ok(bau(q,'tesouro').erro);
  vence(q,ult);const b1=bau(q,'chefe');assert.ok(b1.resposta.moedas>0&&b1.resposta.pocoes===1&&!b1.resposta.limpo);assert.ok(bau(q,'chefe').erro);assert.ok(bau(q,'chefe',{sementeDungeon:seed+1}).erro);
  l.forEach((m,i)=>{if(m.sala===3)vence(q,i)});assert.ok(bau(q,'tesouro').resposta.moedas>0);assert.ok(bau(q,'tesouro').erro);
  const w=novo();l.forEach((m,i)=>i===0||vence(w,i));vence(w,0);const b2=bau(w,'chefe');assert.ok(b2.resposta.limpo&&b2.resposta.moedas>b1.resposta.moedas&&b2.resposta.pocoes===2);
  // o baú não vira fábrica de equipamento nem de ouro
  let sd=5,peca=0,ouro=0;const rn=()=>((sd=Math.imul(sd,1664525)+1013904223>>>0)/4294967296),N=4000,[lo,hi]=[160,215];
  for(let i=0;i<N;i++){const r=R.premioBauDungeon(novo(),{chefe:'lorde_crepusculo',qual:'chefe',limpo:true,evento:null,corRuna:'violeta'},rn);peca+=!!r.item;ouro+=r.moedas;if(r.item)assert.ok(r.item.nivelReq<=28&&['raro','incomum'].includes(r.item.raridade))}
  assert.ok(peca/N>.16&&peca/N<.24);assert.ok(ouro/N<hi*1.3);
  assert.ok(R.premioBauDungeon({...novo(),nivel:60},{chefe:'senhor_brasa_n10',qual:'chefe',limpo:true},()=>.5).moedas<20);
  console.log('Dungeons por povo, faixa e baús OK',casos,'mapas');
}
{ // prêmio cheio 3 vezes por dia em cada dungeon, e a dungeon do dia
  const D=vm.runInContext('({gerarZona,listaMonstros,DUNGEON_V,dungeonDoDia,RODA_DUNGEONS,eventoDungeon,ZONAS})',ctx),A=ctx.ac,H=36e5,meia=Math.floor(Date.now()/864e5)*864e5+3*H; // meia-noite de Brasília
  const roda=[0,1,2,3,4].map(d=>D.dungeonDoDia(meia+d*864e5));assert.equal(new Set(roda).size,5);assert.ok(roda.every(z=>D.ZONAS[z].dungeon&&!D.ZONAS[z].faixaMin&&(D.ZONAS[z].faixa[0]<50)),'todo nível entra na dungeon do dia');
  assert.equal(D.dungeonDoDia(meia+24*H-1),roda[0]);assert.equal(D.dungeonDoDia(meia+24*H),roda[1]);
  let sem=5e5;const novo=(nivel=28)=>R.normalizar({id:crypto.randomUUID(),nome:'T',classe:'guardiao',nivel,matizes:{anil:20},inventario:{itens:[],materiais:{},pocoes:0,moedas:0},estado_servidor:{}});
  const chefe=(q,z,agora,{f=3,rnd=()=>0,soOutro=false}={})=>{while(D.eventoDungeon(++sem));const seed=sem,g=D.gerarZona(z,seed),l=D.listaMonstros(g.mapa,z,seed,f),o={...opts,agora,rnd},i=soOutro?0:l.length-1;
    let r=A.executar(q,'iniciarCombate',{zona:z,monstro:i,sementeDungeon:seed,faixaTier:f,mapaV:D.DUNGEON_V},o);assert.ok(!r.erro,r.erro);
    r=A.executar(q,'finalizarCombate',{},{...o,resultadoParty:{rnd,estado:{fim:'vitoria',atores:{jogador:{vida:50}}}}}).resposta;
    return{r,bau:(ag=agora)=>A.executar(q,'abrirBauDungeon',{zona:z,sementeDungeon:seed,qual:'chefe'},{...o,agora:ag})}};
  const outra=roda[1],q=novo(),t=meia+10*H;let xp=null,raros=0;
  for(let n=1;n<=5;n++){
    assert.equal(chefe(q,outra,t,{soOutro:true}).r.dungeon,undefined,'monstro comum não gasta prêmio');
    q.nivel=28;q.xp=0;q.inventario.itens=[];const v=chefe(q,outra,t),b=v.bau().resposta,runas=o=>Object.keys(o).filter(k=>k.startsWith('runa_')).length;
    assert.equal(v.r.dungeon.cheio,n<=3,'vez '+n);assert.equal(v.r.dungeon.feitos,Math.min(n,3));assert.equal(b.cheio,n<=3);xp??=v.r.xp;assert.equal(v.r.xp,xp,'experiência igual');assert.ok(v.r.moedas>0&&b.moedas>0&&Object.values(b.materiais)[0]>0);assert.ok(Object.keys(v.r.drops).some(k=>!k.startsWith('runa_')),'material do chefe continua');
    if(n<=3){assert.ok(v.r.reliquias.length&&b.item&&b.pocoes>0);raros++}else{assert.equal(v.r.reliquias.length+runas(v.r.drops)+b.pocoes+b.gotas,0);assert.ok(!b.item&&!b.runa)}
  }
  assert.equal(raros,3);assert.ok(chefe(q,roda[2],t).r.dungeon.cheio,'outra dungeon tem a conta dela');
  assert.ok(chefe(q,outra,t,{f:2}).r.dungeon.cheio===false,'outra faixa da mesma dungeon não abre conta nova');
  assert.ok(chefe(q,outra,meia+24*H+1).r.dungeon.cheio,'à meia-noite volta');
  { // mochila cheia só atrapalha quem ainda tem prêmio cheio
    const w=novo();for(let n=0;n<3;n++)chefe(w,outra,t);const c4=chefe(w,outra,t);while(R.itensNaMochila(w)<R.MAX_MOCHILA)w.inventario.itens.push({id:'x'+w.inventario.itens.length,nome:'x',slot:'anel',atributos:{}});assert.ok(!c4.bau().erro);
    const y=novo(),c1=chefe(y,outra,t);while(R.itensNaMochila(y)<R.MAX_MOCHILA)y.inventario.itens.push({id:'x'+y.inventario.itens.length,nome:'x',slot:'anel',atributos:{}});assert.match(c1.bau().erro,/espaço/);
  }
  { // dungeon do dia: runa certa e gotas só no primeiro baú; chefe muito abaixo do nível não conta; vale a hora em que o chefe caiu
    const alto=()=>.999;for(const z of D.RODA_DUNGEONS){const dia=meia+D.RODA_DUNGEONS.map((_,d)=>d).find(d=>D.dungeonDoDia(meia+d*864e5)===z)*864e5,w=novo();
      const a=chefe(w,z,dia+5*H,{rnd:alto}).bau().resposta;assert.ok(R.MATERIAIS[a.runa],z+' '+a.runa);assert.equal(a.gotas,2);assert.equal(w.estado_servidor.gotas>=2,true);
      const b=chefe(w,z,dia+6*H,{rnd:alto}).bau().resposta;assert.ok(!b.runa&&!b.gotas&&b.doDia);
      const c=novo(),d=chefe(c,z,dia-24*H+5*H,{rnd:alto}).bau().resposta;assert.ok(!d.doDia&&!d.runa&&b.moedas>=Math.floor(d.moedas*1.45),z);
      const e=novo(60);assert.equal(chefe(e,z,dia+H,{f:2,rnd:alto}).bau().resposta.gotas,0);assert.equal(chefe(e,z,dia+H,{f:6,rnd:alto}).bau().resposta.gotas,2,'o primeiro que vale continua guardado');
      const n=novo(),v=chefe(n,z,dia+24*H-1000,{rnd:alto});assert.equal(v.bau(dia+24*H+60000).resposta.gotas,2,'chefe caiu antes da meia-noite')}
  }
  { // incursão que estava aberta quando o jogo atualizou: o baú sai cheio
    const w=novo(),v=chefe(w,outra,t);delete w.estado_servidor.masmorra.cheio;delete w.estado_servidor.masmorra.doDia;delete w.estado_servidor.dungeons_dia;const b=v.bau().resposta;assert.ok(b.cheio&&b.item&&!b.gotas);
  }
  { // conta do dia: quanto a dungeon do dia melhora o baú
    let sd=9;const rn=()=>((sd=Math.imul(sd,1664525)+1013904223>>>0)/4294967296),N=6000,m=(x)=>{let p=0,o=0;for(let i=0;i<N;i++){const r=R.premioBauDungeon(novo(),{chefe:'lorde_crepusculo',qual:'chefe',limpo:true,evento:null,corRuna:'violeta',...x},rn);p+=!!r.item;o+=r.moedas}return[p/N,o/N]},[p0,o0]=m({}),[p1,o1]=m({doDia:true}),[p2]=m({cheio:false,doDia:true});
    assert.ok(p1>.26&&p1<.34&&p0<.23&&p2===0,p0+' '+p1);assert.ok(Math.abs(o1/o0-1.5)<.05);
  }
  console.log('Prêmio cheio e dungeon do dia OK');
}
{ // missões do dia, conquistas, títulos e gotas de cor
  const A=ctx.ac,M=R.MONSTROS,D0=Math.floor(Date.now()/864e5)*864e5+15*36e5,op=(d=0)=>({...opts,agora:D0+d*864e5});
  const novo=(nivel,mais={})=>R.normalizar({id:crypto.randomUUID(),nome:'QA',classe:'lamina',nivel,matizes:{},inventario:{itens:[],materiais:{},pocoes:0,moedas:0},estado_servidor:{},...mais});
  const noMapa=new Set(Object.values(ctx.z).flatMap(z=>z.monstros.map(m=>m.tipo)));
  // todo nível, 12 dias seguidos: três tarefas possíveis perto do nível, sem peso demais na experiência
  let tarefas=new Set(),diaXp=[];
  for(let nv=1;nv<=60;nv++)for(let d=0;d<12;d++){
    const q=novo(nv),l=R.contratos(q,D0+d*864e5);assert.equal(l.length,3);
    const min=nv<30?Math.max(1,nv-5):Math.max(22,nv-8),perto=[...noMapa].filter(t=>M[t].nivel>=min&&M[t].nivel<=nv+4&&!M[t].raid);
    assert.ok(perto.filter(t=>!M[t].chefe&&!M[t].minichefe).length>=l[2].meta||!l[2].nome.includes('Espécies'),'espécies Nv '+nv);
    const xp=l.reduce((s,t)=>s+t.xp,0)/R.xpParaSubir(nv);assert.ok(xp<=(nv<=15?.13:.11*(1+Math.min(1,(nv-15)/20))+.012),nv+' '+xp);diaXp[nv]=xp;if(nv>2&&nv<45)assert.ok(Math.abs(xp-diaXp[nv-1])<.012,'missão do dia salta no '+nv);
    for(const t of l){tarefas.add(t.nome.replace(/ · .*/,''));assert.ok(t.meta>=1&&t.moedas>0&&t.feito===0)}
  }
  assert.equal(tarefas.size,6);
  // cumprir e receber: uma vez só, 5 gotas no dia, e subir de nível não troca as tarefas
  for(let d=0;d<6;d++){
    const q=novo(24),o=op(d),nomes=R.contratos(q,o.agora).map(t=>t.nome).join();
    for(const t of [...noMapa].filter(t=>M[t].nivel>=19&&M[t].nivel<=30))for(let i=0;i<4;i++)R.contratos(q,o.agora,t);
    for(let i=0;i<6;i++)for(const e of ['minerar','bau','grupo'])R.contratos(q,o.agora,e);
    const l=R.contratos(q,o.agora);assert.ok(l.every(t=>t.feito===t.meta),JSON.stringify(l));
    assert.ok(A.executar(q,'contrato',{id:l[0].id,dia:'2020-01-01'},o).erro);
    let g=0;for(const t of l){const r=A.executar(q,'contrato',{id:t.id,dia:t.dia},o);g+=r.resposta.gotas;assert.ok(A.executar(q,'contrato',{id:t.id,dia:t.dia},o).erro)}
    assert.equal(g,5);assert.equal(q.estado_servidor.gotas,5+3*Object.keys(q.estado_servidor.conquistas.feitas).length);q.nivel=31;assert.equal(R.contratos(q,o.agora).map(t=>t.nome).join(),nomes);
    assert.equal(R.contratos(q,o.agora+864e5).filter(t=>t.feito||t.pago).length,0);
  }
  { // quem estava no meio do dia quando o jogo atualizou não quebra
    const q=novo(40),o=op();q.estado_servidor.diarias={dia:R.contratos(q,o.agora)[0].dia,min:32,cacadas:5,veios:2,tipos:['lobo'],pagos:[1]};
    const l=R.contratos(q,o.agora);assert.ok(l[1].pago&&l[0].feito===5);R.contratos(q,o.agora,'bau');R.contratos(q,o.agora,'grupo');
  }
  // gotas só compram o que está à venda, uma vez, com saldo
  { const q=novo(10),o=op(),compra=id=>A.executar(q,'trocarGotas',{id},o);q.estado_servidor.gotas=90;
    for(const ruim of ['mascote_brasa','capa_noel','nada','__proto__',''])assert.ok(compra(ruim).erro,ruim);
    assert.ok(compra('capa_mare').resposta);assert.ok(compra('capa_mare').erro);assert.equal(q.estado_servidor.gotas,50);assert.equal(q.estado_servidor.cosmeticos.usa.capa,'capa_mare');
    assert.ok(compra('capa_brasa').resposta);assert.ok(compra('capa_solaria').erro);assert.equal(q.estado_servidor.gotas,10);assert.ok(A.executar(q,'cosmetico',{tipo:'capa',id:null},o).resposta);
    const ant=JSON.stringify(R.atributos(novo(10)));assert.equal(JSON.stringify(R.atributos(q)),ant);for(const [id,k] of Object.entries(R.COSMETICOS))if(k.gotas)assert.ok(fs.existsSync('arte/cosmeticos/'+id+'.png')&&read('src/boneco.js').includes(k.veste+': {'),id);
  }
  // conquistas: catálogo sem repetição, título só depois de ganhar, prêmio uma vez só
  const C=R.CONQUISTAS;assert.equal(new Set(C.map(k=>k.id)).size,C.length);assert.equal(new Set(C.map(k=>k.titulo)).size,C.length);
  for(const k of C){assert.ok(!!k.conta!==!!k.valor,k.id);if(k.antes)assert.ok(C.find(a=>a.id===k.antes)?.meta<k.meta,k.id);for(const n of Object.values(R.RAMOS_SUBCLASSE).flatMap(r=>[r.A,r.B]).flatMap(r=>[r.sub1.nome,r.sub2.nome]))assert.ok(!k.titulo.includes(n),k.titulo)}
  { const q=novo(30),o=op(),luta=(tipo,{fim='vitoria',vida=500,pocoes=0,party=1}={})=>{q.estado_servidor.combate={zona:'clareira',tipo,tipos:[].concat(tipo),monstro:'x',monstros:['x'],semente:1,partyTam:party,inicio:o.agora};
      return A.executar(q,'finalizarCombate',{semente:1},{...o,rnd:()=>.99,resultadoParty:{rnd:()=>.99,estado:{fim,atores:{jogador:{vida,vidaMax:1000,pocoesUsadas:pocoes,agiu:9}}}}})},tem=id=>!!q.estado_servidor.conquistas.feitas[id];
    assert.ok(A.executar(q,'titulo',{id:'seco'},o).erro);
    luta('desbotado');assert.ok(tem('nv20')&&!tem('nv40')&&!tem('seco'));const g0=q.estado_servidor.gotas;
    luta('lorde_crepusculo',{pocoes:1,party:2});assert.ok(tem('chefe1')&&!tem('seco')&&!tem('so'));q.nivel=40;luta('lorde_crepusculo');assert.ok(!tem('seco'));q.nivel=28;
    luta('lorde_crepusculo',{vida:40});assert.ok(tem('seco')&&tem('so')&&tem('fio'));
    luta('mae_prisma',{party:4});assert.ok(tem('raid1')&&!tem('raid2'));for(const t of ['cinzento_devorador','leviata_celeste','sol_negro'])luta(t,{party:4});assert.ok(tem('raid2'));
    for(let i=0;i<20;i++)luta('sombra',{fim:'derrota',vida:0});assert.ok(tem('teima'));luta('sombra',{fim:'fuga'});
    for(let i=0;i<25;i++)luta(['sombra','aranha']);assert.ok(tem('mata1')&&tem('grupo1')===false);assert.ok(q.estado_servidor.conquistas.n.violeta>=50);
    const feitas=Object.keys(q.estado_servidor.conquistas.feitas).length,g=q.estado_servidor.gotas;A.executar(q,'titulo',{id:'seco'},o);assert.equal(q.estado_servidor.gotas,g);assert.ok(g>g0);
    assert.equal(q.estado_servidor.titulo,'seco');assert.equal(R.tituloTexto('seco'),'Sem Uma Gota');for(const ruim of ['mata4','x','__proto__',{a:1}])assert.ok(A.executar(q,'titulo',{id:ruim},o).erro);
    A.executar(q,'titulo',{id:null},o);assert.equal(q.estado_servidor.titulo,undefined);
    // dias de jogo: um por dia, sem precisar ser seguido
    for(const d of [1,1,2,5,9,12,20])A.executar(q,'titulo',{id:null},op(d));assert.equal(q.estado_servidor.dias.n,7);assert.ok(tem('dias1'));
  }
  { // vale para trás: ficha antiga ganha o que a ficha já prova
    const q=novo(60,{estado_servidor:{tps_desbloqueados:{clareira:1,brasaforte:1,marefunda:1,solaria:1,vesperia:1},dungeons_feitas:{1:1,2:1,3:1,4:1,5:1,6:1},chefoes:{chefao_brasa:1}},inventario:{itens:[{id:'a',nome:'x',slot:'anel',aprimoramento:5,runa:'runa_anil',atributos:{}}],materiais:{},pocoes:0,moedas:0}});
    A.executar(q,'titulo',{id:null},op());const f=Object.keys(q.estado_servidor.conquistas.feitas).sort().join();assert.equal(f,'cidades,faixas,mais5,mundo1,nv20,nv40,nv60,runa');assert.equal(q.estado_servidor.gotas,24);
    assert.equal(JSON.stringify(R.normalizar(structuredClone(q)).estado_servidor),JSON.stringify(q.estado_servidor));console.log('Tamanho das conquistas na ficha',JSON.stringify(q.estado_servidor.conquistas).length,'letras');
  }
  console.log('Missões do dia, conquistas e gotas OK',C.length,'conquistas');
}
{ // Torre do Prisma: andares, limites, prêmios e ranking da semana
  const A=ctx.ac,T=R.TORRE,J=JSON.stringify,seg=Date.parse('2026-12-28T03:00:00Z'); // segunda-feira, 0h de Brasília
  assert.equal(R.semanaDaTorre(seg),R.semanaDaTorre(seg-1)+1);assert.equal(R.semanaDaTorre(seg+7*864e5-1),R.semanaDaTorre(seg));assert.equal(R.fimDaSemanaTorre(seg),seg+7*864e5);
  const W=R.semanaDaTorre(seg),novo=(nivel,mais={})=>R.normalizar({id:crypto.randomUUID(),nome:'QA',classe:'lamina',nivel,matizes:{},inventario:{itens:[],materiais:{},pocoes:3,moedas:0},estado_servidor:{},...mais});
  for(const nv of [10,19,33,47,60])for(let s=W;s<W+3;s++){let antes=0;const p=novo(nv);
    for(let a=1;a<=30;a++){const k=R.andarDaTorre(s,a,nv),t={semana:s,andar:a,nivel:nv,vida:.5,bencaos:{gelo:1,impulso:1}},e=R.criarLutaTorre(p,t,99),ms=R.monstrosDe(e),j=e.atores.jogador;
      assert.equal(J(e),J(R.criarLutaTorre(p,t,99)),'o navegador e o servidor montam a mesma luta');assert.equal(ms.length,k.tipos.length);assert.equal(k.guardiao,a%5===0);
      for(const m of ms){const c=R.MONSTROS[m.tipo];assert.ok(c&&!c.raid&&!c.mundial&&c.nivel<=nv+2,m.tipo);assert.equal(m.nivel,nv);assert.equal(e.casas[m.y][m.x],0);assert.ok(m.vida>0&&m.atrib.multDano>0)}
      assert.equal(e.casas[j.y][j.x],0);assert.equal(j.vida,Math.round(j.vidaMax*.5));assert.equal(j.pocoes,0);assert.ok(j.escudo>=j.vidaMax*.09);
      if(a%5===1){const v=ms[0].vida;assert.ok(v>antes);antes=v}
      const b=R.bencaosDoAndar(s,a,{impulso:2});assert.equal(new Set(b).size,3);assert.ok(b.includes('folego')&&!b.includes('impulso'))}}
  // subir pelo servidor: vence, escolhe a bênção, recebe uma vez por semana e não mexe na vida nem na bolsa de fora
  let sem=70;const p=novo(20),op=(d=0)=>({...opts,agora:seg+d,novaSemente:()=>++sem}),faz=(dados,d)=>A.executar(p,'torre',dados,op(d)),est=()=>p.estado_servidor;
  assert.ok(A.executar(novo(9),'torre',{op:'subir'},op()).erro);
  const vence=(d,vida=.8)=>{const c=est().combate;return A.executar(p,'finalizarCombate',{semente:c.semente,jogadas:[]},{...op(d),resultadoParty:{estado:{fim:'vitoria',atores:{jogador:{vida:vida*100,vidaMax:100}},stats:{}},rnd:()=>.5}}).resposta};
  est().vida=123;let xp=0;const poc=p.inventario.pocoes,moedas=p.inventario.moedas;p.nivel=20;
  for(let a=1;a<=15;a++){const o=a===1?null:R.bencaosDoAndar(W,a-1,est().torre.subida.bencaos)[1];
    if(a>1)assert.ok(faz({op:'subir',escolha:'nada'},a*6e4).erro,'bênção fora da lista');
    const r=faz({op:'subir',escolha:o},a*6e4);assert.equal(r.resposta?.torre.andar,a,J(r));assert.equal(J(faz({op:'subir',escolha:o},a*6e4+5e3).resposta),J(r.resposta),'pedido repetido devolve a mesma luta');
    const f=vence(a*6e4+3e4);assert.equal(f.fim,'vitoria');assert.equal(f.moedas,0);assert.equal(f.torre.recorde,true);assert.equal(f.torre.gotas,a%5?0:T.GOTAS);assert.equal(f.torre.manto,a===T.MANTO);xp+=f.xp}
  assert.ok(xp>0&&xp<R.xpParaSubir(20)*.2,'quase sem XP: '+xp+' de '+R.xpParaSubir(20));assert.equal(p.inventario.pocoes,poc);assert.equal(p.inventario.moedas,moedas);assert.equal(est().vida,123);
  assert.ok(est().cosmeticos.tem.includes('capa_torre'));assert.equal(est().torre.recorde,15);const g=est().gotas;
  // luta sem jogadas não vence: a subida acaba e o recorde fica
  faz({op:'subir',escolha:'folego'},2e6);const perdeu=A.executar(p,'finalizarCombate',{semente:sem,jogadas:[]},op(2e6+1)).resposta;assert.equal(perdeu.fim,'abandono');assert.equal(perdeu.xp,0);assert.ok(!est().torre.subida);assert.equal(est().torre.recorde,15);assert.equal(est().vida,123);
  // de novo na mesma semana: sem gotas nem recorde repetidos
  assert.equal(faz({op:'subir'},3e6).resposta.torre.andar,1);const f2=vence(3e6+1);assert.equal(f2.torre.recorde,false);assert.equal(est().gotas,g);
  // fechar o jogo no meio da luta também encerra
  faz({op:'subir',escolha:'folego'},4e6);A.encerrarAbandonada(p,seg+4e6+1);assert.ok(!est().torre.subida&&!est().combate);assert.equal(est().vida,123);
  // semana nova: zera o recorde, guarda o melhor, e o pódio paga uma vez
  const S=7*864e5;assert.equal(J(A.executar(p,'torre',{op:'premio'},{...op(S),podioTorre:['x',p.id]}).resposta),J({lugar:2,gotas:T.PODIO[1]}));assert.equal(est().gotas,g+T.PODIO[1]);assert.equal(A.executar(p,'torre',{op:'premio'},{...op(S),podioTorre:['x',p.id]}).resposta.gotas,0);
  assert.equal(est().torre.recorde,0);assert.equal(est().torre.melhor,15);assert.ok(A.executar(p,'torre',{op:'premio'},op(S)).erro);
  // a semana virou no meio da luta: não conta para a nova
  faz({op:'subir'},S+1);faz({op:'largar'},S+2);assert.ok(!est().combate);faz({op:'subir'},2*S-6e4);const virou=vence(2*S+6e4);assert.ok(virou.torre.virou);assert.equal(virou.xp,0);assert.equal(est().torre.recorde,0);
  // cura vale metade e, da rodada de fúria em diante, o golpe cresce
  {const e=R.criarLutaTorre(novo(20),{semana:W,andar:1,nivel:20,vida:1,bencaos:{}},5),m=e.atores.monstro,d=m.atrib.multDano;assert.equal(e.atores.jogador.curaTorre,T.CURA);e.turno=T.FURIA_EM-1;R.turnoMonstro(e,()=>.5);assert.equal(m.atrib.multDano,d);e.turno=T.FURIA_EM;R.turnoMonstro(e,()=>.5);assert.ok(m.atrib.multDano>d*1.1)}
  // ranking no banco: uma linha por semana, com o recorde
  let linha,pedidos=[];const banco={from(t){assert.equal(t,'torre');const q={upsert(l){linha=l;return {}},select(){return q},eq(...a){pedidos.push(a);return q},order(...a){pedidos.push(a);return q},limit(n){return {data:[{personagem:'a'},{personagem:'b'}].slice(0,n)}}};return q}};
  p.estado_servidor.torre={semana:W,recorde:7,em:seg+5};await vm.runInContext('anotarTorrePX',ctx)(banco,p);assert.equal(J(linha),J({semana:W,personagem:p.id,andar:7,nivel:p.nivel,em:new Date(seg+5).toISOString()}));
  assert.equal((await vm.runInContext('podioTorrePX',ctx)(banco,W)).join(),'a,b');assert.equal(J(pedidos),J([['semana',W],['andar',{ascending:false}],['em']]));
  console.log('Torre do Prisma OK · 15 andares no Nv 20 dão',Math.round(xp/R.xpParaSubir(20)*100)+'% do nível');
}
console.log('Raid, fuga e prazos OK');
{ // O reino recupera a cor: rodízio, pinceladas, limite do dia, virada da semana e prêmios
  const A=ctx.ac,K=R.REINO,J=JSON.stringify,D=864e5,seg=Date.parse('2026-12-28T03:00:00Z'),W=K.INICIO; // segunda-feira, 0h de Brasília
  const novo=(nivel,mais={})=>R.normalizar({id:crypto.randomUUID(),nome:'QA',classe:'lamina',nivel,matizes:{},inventario:{itens:[],materiais:{},pocoes:3,moedas:0},estado_servidor:{},...mais});
  const conta=(o)=>({semana:W,semanas:Object.fromEntries(Object.entries(o).map(([s,t])=>[s,{t,p:1,meta:1000}])),top:[]});
  assert.equal(R.semanaDaTorre(seg),W,'a primeira semana é a de 28/12');assert.equal(R.semanaDoReino(seg-3*D),W,'o que vier antes já conta para ela');assert.equal(R.semanaDoReino(seg+7*D-1),W);assert.equal(R.semanaDoReino(seg+7*D),W+1);
  assert.equal(R.fimDaSemanaReino(seg-3*D),seg+7*D);assert.equal(R.fimDaSemanaReino(seg+7*D),seg+14*D);
  assert.equal(J([0,1,2,3,4].map(i=>R.regiaoDoReino(W+i))),J(['clareira','bosque','margem','clareira','bosque']));for(const z of K.REGIOES)assert.ok(ctx.z[z]&&!ctx.z[z].colorida&&!ctx.z[z].cidade,z);
  // a região guarda a cor até a vez dela voltar
  {const c=conta({[W]:420,[W+1]:1500,[W+2]:90,[W+3]:0}),cor=(z,s)=>R.corDaRegiao(c,z,seg+s*7*D);
    assert.equal(cor('clareira',0),.42);assert.equal(cor('bosque',0),0);assert.equal(cor('clareira',2),.42);assert.equal(cor('clareira',3),0,'na volta dela o cinza toma tudo');assert.equal(cor('bosque',3),1,'nunca passa de 100%');assert.equal(cor('margem',3),.09);assert.equal(cor('solaria',0),null);assert.equal(R.corDaRegiao(null,'clareira',seg),0);}
  // quanto vale cada bicho
  {const M=Object.entries(R.MONSTROS),um=f=>M.find(([,m])=>f(m))[0],p=novo(60),vale=(t,nv=1)=>R.pinceladasDaLuta(p,[t],nv);
    assert.equal(vale(um(m=>!m.chefe&&!m.minichefe&&!m.variante&&!m.raid&&!m.mundial)),K.VALE.monstro);assert.equal(vale(um(m=>m.minichefe)),K.VALE.forte);assert.equal(vale(um(m=>m.chefe&&!m.variante&&!m.raid&&!m.mundial)),K.VALE.chefe);
    assert.equal(vale(um(m=>m.mundial)),K.VALE.gigante);assert.equal(vale(um(m=>m.raid)),K.VALE.gigante);
    assert.equal(vale('desbotado',R.MONSTROS.desbotado.nivel+K.ABAIXO),1);assert.equal(vale('desbotado',R.MONSTROS.desbotado.nivel+K.ABAIXO+1),0,'bicho muito fraco não vale');assert.equal(R.pinceladasDaLuta(p,['desbotado','desbotado','nada'],1),2);}
  // limite do dia, que volta à meia-noite, e envio em lotes de 10
  const p=novo(20);assert.equal(R.pincelar(p,9,seg),9);assert.equal(J(R.enviarReino(p,seg)),'[]');assert.equal(R.pincelar(p,1,seg),1);
  assert.equal(J(R.enviarReino(p,seg)),J([{semana:W,pontos:10}]));assert.equal(J(R.enviarReino(p,seg,true)),'[]','nada novo para mandar');
  assert.equal(R.pincelar(p,500,seg+1e6),K.DIA-10);assert.equal(J(R.enviarReino(p,seg+1e6)),J([{semana:W,pontos:K.DIA}]));assert.equal(R.pincelar(p,5,seg+D-1),0);assert.equal(R.pinceladasDeHoje(p,seg+D-1),K.DIA);assert.equal(R.pinceladasDeHoje(p,seg+D),0);assert.equal(R.pincelar(p,5,seg+D),5);
  assert.equal(J(R.enviarReino(p,seg+D)),'[]','menos de um lote espera');assert.equal(J(R.enviarReino(p,seg+D,true)),J([{semana:W,pontos:155}]),'manda o total, não a diferença');
  // prêmio: só o que a região já alcançou, uma vez, e só para quem ajudou
  const op=(d,c,rnd=()=>0)=>({agora:seg+d,zonas:ctx.z,rnd,reino:c}),pega=(q,d,c)=>A.executar(q,'reino',{op:'premio'},op(d,c));
  assert.ok(pega(novo(20),0,conta({[W]:1000})).erro,'quem não ajudou não recebe');assert.ok(pega(p,D,null).erro);assert.ok(pega(p,D,conta({[W]:249})).erro);assert.equal(J(A.executar(p,'reino',{},op(D)).resposta),'{}');
  {const q=novo(20);R.pincelar(q,K.AJUDA-1,seg);assert.ok(pega(q,0,conta({[W]:1000})).erro);R.pincelar(q,1,seg);assert.ok(pega(q,0,conta({[W]:1000})).resposta);}
  const xp=p.xp;let r=pega(p,D,conta({[W]:500})).resposta;assert.equal(J([r.moedas,r.pocoes,r.gotas,r.runas,r.completas]),J([1000,2,0,[],[]]));assert.equal(p.inventario.moedas,1000);assert.equal(p.inventario.pocoes,5);
  assert.ok(pega(p,D,conta({[W]:749})).erro,'não paga de novo');r=pega(p,D,conta({[W]:1200})).resposta;assert.equal(J([r.moedas,r.gotas,r.completas]),J([0,8,['clareira']]));assert.ok(p.estado_servidor.conquistas.feitas.reino1);assert.equal(p.estado_servidor.gotas,8+3*Object.keys(p.estado_servidor.conquistas.feitas).length);assert.equal(p.inventario.materiais[r.runas[0]],1);assert.equal(p.xp,xp,'não dá experiência');
  assert.ok(pega(p,2*D,conta({[W]:5000})).erro);for(const [nv,fim] of [[5,'_pequena'],[25,''],[45,'_grande']]){const q=novo(nv);R.pincelar(q,30,seg);const id=pega(q,0,conta({[W]:1000})).resposta.runas[0];assert.ok(id.endsWith(fim)&&R.MATERIAIS[id],id);if(!fim)assert.ok(!/_(pequena|grande)$/.test(id));}
  // conquistas
  for(const id of ['reino1','reino2'])assert.ok(R.CONQUISTAS.some(c=>c.id===id),id);
  // virada: o que faltava mandar vai na semana certa e o prêmio da semana passada espera a pessoa
  const v=novo(10);R.pincelar(v,40,seg);R.enviarReino(v,seg);R.pincelar(v,4,seg+D);const L=seg+8*D;
  assert.equal(J(R.enviarReino(v,L)),J([{semana:W,pontos:44}]),'o resto da semana velha não se perde');assert.equal(v.estado_servidor.reino.total,0);assert.equal(R.pincelar(v,12,L),12);assert.equal(J(R.enviarReino(v,L)),J([{semana:W+1,pontos:12}]));
  const c2=conta({[W]:1000,[W+1]:900});assert.equal(R.premiosDoReino(v,c2,L).length,4,'só a semana passada: nesta ainda faltam pinceladas');r=pega(v,8*D,c2).resposta;assert.equal(J([r.moedas,r.pocoes,r.gotas,r.completas]),J([500,2,8,['clareira']]));assert.ok(pega(v,8*D,c2).erro);
  R.pincelar(v,30,L);assert.equal(R.premiosDoReino(v,c2,L).length,3);R.reinoDe(v,seg+22*D);assert.equal(v.estado_servidor.reino.semana,W+3);assert.equal(v.estado_servidor.reino.antes.semana,W+1,'semana sem jogar não apaga o prêmio antigo');
  // dentro do jogo: vitória, missão do dia e ficha aceita pelo servidor
  assert.ok(A.CAMPOS.includes('estado_servidor'));
  {const q=novo(3),Z=ctx.z.clareira,iM=Z.monstros.findIndex(m=>m.tipo==='desbotado'),luta=(d,fim,mais={},nivel=3)=>{q.nivel=nivel;const o={...op(d),novaSemente:()=>5,participantes:mais.party||1};assert.ok(!A.executar(q,'iniciarCombate',{zona:'clareira',monstro:iM},o).erro);const sem=q.estado_servidor.combate.semente;if(mais.niveis)q.estado_servidor.combate.niveis=mais.niveis;
      return A.executar(q,'finalizarCombate',{semente:sem},{...o,resultadoParty:{rnd:()=>.99,estado:{fim,atores:{jogador:{vida:50,vidaMax:100,agiu:mais.agiu??9}},stats:{}}}}).resposta};
    assert.equal(luta(0,'vitoria').pinceladas,1);assert.equal(q.estado_servidor.reino.total,1);assert.ok(!luta(1e6,'derrota').pinceladas);assert.equal(q.estado_servidor.reino.total,1);
    assert.equal(luta(2e6,'vitoria',{},40).pinceladas,0,'bicho fraco no nível 40');const x=luta(3e6,'vitoria',{party:2,niveis:[3,3]});assert.equal(x.pinceladas,1,'em grupo cada um pinta a sua');
    q.nivel=20;const t=q.estado_servidor.reino.total;A.executar(q,'torre',{op:'subir'},{...op(4e6),novaSemente:()=>9});const f=A.executar(q,'finalizarCombate',{semente:q.estado_servidor.combate.semente,jogadas:[]},{...op(4e6+1e5),resultadoParty:{rnd:()=>.5,estado:{fim:'vitoria',atores:{jogador:{vida:80,vidaMax:100}},stats:{}}}}).resposta;assert.equal(f.pinceladas,K.VALE.andar);assert.equal(q.estado_servidor.reino.total,t+5);
    for(const ev of ['minerar','bau','grupo','mae_prisma','desbotado','lobo_desbotado','borrao'])for(let i=0;i<12;i++)R.contratos(q,seg+5e6,ev);const pronta=R.contratos(q,seg+5e6).find(c=>!c.pago&&c.feito>=c.meta);assert.ok(pronta);const e=A.executar(q,'contrato',{id:pronta.id,dia:pronta.dia},op(5e6)),depois=q.estado_servidor.reino.total;assert.equal(e.resposta.pinceladas,K.VALE.missao);assert.ok(A.executar(q,'contrato',{id:pronta.id,dia:pronta.dia},op(5e6)).erro);assert.equal(q.estado_servidor.reino.total,depois);}
  console.log('O reino recupera a cor OK');
}
})().catch(e=>{console.error(e);process.exitCode=1})