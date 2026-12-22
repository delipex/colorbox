// Rode na raiz com Node 22+ usando node tools/testar-jogo.cjs
// A função jogo usa aqui um banco em memória. Não abre sessão nem altera contas.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),read=f=>fs.readFileSync(f,'utf8');
for(const f of fs.readdirSync('src').filter(f=>f.endsWith('.js'))) new vm.Script(read('src/'+f),{filename:f});
const ctx=vm.createContext({console,structuredClone,crypto,Response,URL,Date, Deno:{serve(){}}});
vm.runInContext(['src/mapa.js','src/regras.js','src/acoes.js','supabase/funcao-entrada.js'].map(read).join('\n')+'\nglobalThis.reg=REGRAS;globalThis.z=ZONAS_DADOS;globalThis.ac=ACOES;',ctx);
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
  assert.ok(chamar(ini).resposta);assert.ok(chamar(ini).erro);
  for(let n=0;n<5;n++)R.contratos(q,opts.agora,'minerar');
  const t=R.contratos(q,opts.agora)[1];
  assert.ok(chamar(t).resposta);assert.ok(chamar(t).erro);
  assert.equal(R.contratos(q,opts.agora+86400000)[1].feito,0);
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
  assert.ok(gen>100&&runas>120&&runas<300);
  for(let n=1;n<60;n++)assert.ok(R.xpParaSubir(n)<R.xpParaSubir(n+1));
  console.log('Contratos, curva e masmorras OK');
}
async function post(i,d){
const res=await ctx.sessaoPX(admin,copy(rows.get(ids[i])),d,opts);
const json=await res.json();assert.ok(json.resposta,JSON.stringify(json).slice(0,200));return json.resposta;}
let total=0;
for(const id of ids)for(let i=0;i<32;i++){
 const p=copy(rows.get(id));p.nivel=60;p.equipados={};p.inventario.itens=[];
 for(const it of R.ARSENAL.filter(x=>x.conjunto==='px'+i && !R.motivoBloqueioEquip(p,x))){
 if(p.equipados[it.slot])continue;
 p.inventario.itens.push({...it,id:it.codigo});p.equipados[it.slot]=it.codigo;
 }
 const a=R.atributos(p);assert.equal(a.conjunto,i,p.classe+' set '+i+' '+JSON.stringify(p.equipados));assert.ok(Number.isFinite(a.vidaMax)&&Number.isFinite(a.multDano));
 total++;
}
console.log(total,'combinações de classe e conjunto OK');
(async()=>{
for(const id of ids){
const p=rows.get(id);
for(const mon of Object.keys(R.MONSTROS)){
const item=R.premios(p,[mon],()=>.5,1,zona);
if(R.MONSTROS[mon].chefe && R.MONSTROS[mon].nivel>=40)assert.ok(item.reliquias.some(it=>it.atributos.matiz && ['lendario','mitico'].includes(it.raridade)),mon);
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
console.log('Troca OK');
const batalha={zona,monstros:[idx]};
await assert.rejects(post(0,{op:'party',destinos:[ids[1]],batalha}),/Raid/);
r=await post(0,{op:'party',destinos:ids.slice(1),batalha});
for(let i=1;i<4;i++)await enviar(i,'entrar');
assert.ok(r.arena,'sem arena '+r.fim);await assert.rejects(enviar(2,'jogar',{acao:'p'}),/vez/);
await enviar(0,'jogar',{acao:'d'});await enviar(0,'jogar',{acao:'p'});assert.equal(r.ativo,ids[1]);
await enviar(1,'cancelar');assert.equal(r.fim,'abandono');assert.ok(!rows.get(ids[1]).estado_servidor.combate);
r=await post(2,{op:'ler',sala:r.sala});assert.equal(r.ativo,ids[2]);
await enviar(2,'jogar',{acao:'p'});await enviar(3,'jogar',{acao:'p'});
console.log('Party rodada',r.arena.turno,'jogadores',r.inicio.ordem.length,'alvos',r.efeitos);
opts.agora+=46000; await enviar(0,'ler');assert.equal(r.ativo,ids[2]);
opts.agora+=1500000; await enviar(0,'ler');assert.equal(r.fim,'abandono');
console.log('Raid, fuga e prazos OK');
})().catch(e=>{console.error(e);process.exitCode=1})