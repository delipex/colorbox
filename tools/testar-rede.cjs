const vm=require('vm'),assert=require('assert/strict'),fs=require('fs');
const sleep=t=>new Promise(r=>setTimeout(r,t));
const guardado=new Map(),localStorage={getItem:k=>guardado.get(k)??null,setItem:(k,v)=>guardado.set(k,v),removeItem:k=>guardado.delete(k)};
const DataTeste=class extends Date{static now(){return Date.now()+(ctx.__pular||0)}};
const ctx=vm.createContext({console,Date:DataTeste,localStorage,document:{addEventListener(){},removeEventListener(){}},setTimeout,setInterval,clearInterval,clearTimeout,MAP_SIZE:84});
vm.runInContext(fs.readFileSync('src/rede.js','utf8'),ctx);
const channels=[],sent=[];
const sb={auth:{async getSession(){return {}}},channel(name){const handlers={};let ch={topic:'realtime:'+name,on(t,{event},fn){handlers[event]=fn;return this},subscribe(fn){fn?.('SUBSCRIBED');return this},handlers,async track(d){this.d=d},async untrack(){},async send(pkt){sent.push([name,pkt]);for(const c of channels)if(c!==ch&&ch.topic===c.topic)c.handlers[pkt.event]?.(pkt)},presenceState(){return {}}};channels.push(ch);return ch},async removeChannel(ch){channels.splice(channels.indexOf(ch),1)},from(){return {update(){return this},select(){return this},gt(){return this},limit(){return {data:[]}},eq(){return Promise.resolve({})}}}};
(async()=>{const a=ctx.criarRede(sb,'a',{id:'a',zona:'solaria'}),b=ctx.criarRede(sb,'b',{id:'b',zona:'solaria'});
try{
await sleep(270);
const [ca,cb]=channels.filter(c=>c.topic==='realtime:mundo');
cb.handlers.join({key:'a',newPresences:[ca.d]});ca.handlers.join({key:'b',newPresences:[cb.d]});
const passos=[];b.on('passo',(id,x,y)=>passos.push([id,x,y]));
a.enviarPasso(5,5);a.enviarPasso(6,5);a.parou(7,5);await sleep(420);
assert.deepEqual(passos.at(-1),['a',7,5]);assert.equal(passos.length,1);
channels.filter(c=>c.topic.endsWith('solaria'))[1].handlers.passo({payload:{id:'a',zona:'solaria',seq:1,x:2,y:2}});
assert.equal(passos.length,1);
cb.handlers.leave({key:'a'});cb.handlers.join({key:'a',newPresences:[ca.d]});
assert.equal(b.onlineLista().length,2);
a.mudarZona('serra_prisma',10,10);a.enviarPasso(12,15);await sleep(400);assert.equal(passos.length,1);
assert.ok(sent.every(([n])=>n.startsWith('px-mapa-')));
// Party: sobrevive a recarregar a página e a quedas de internet, mas quem saiu de verdade não volta
{
const mundo=ch=>channels.filter(c=>c.topic==='realtime:mundo')[ch],para=(ch,p)=>ch.handlers.dupla({payload:p});
const ev=[];b.on('dupla',e=>ev.push(e.tipo));
para(ca,{tipo:'aceite',de:'b',para:'a',nome:'B',nivel:5,classe:'lamina',zona:'serra_prisma'});b.aceitarDupla('a','A',5,'lamina');
assert.equal(a.partyLista().length,1);assert.equal(b.partyLista().length,1);
cb.handlers.join({key:'a',newPresences:[{...ca.d,seq:9e15,zona:'serra_prisma'}]});b.mudarZona('serra_prisma',3,3);
assert.equal(b.partyTamanho('serra_prisma'),2);
b.partyLista();const antes=sent.length;
const a2=ctx.criarRede(sb,'a',{id:'a',zona:'serra_prisma'});await sleep(300);
assert.equal(a2.partyLista()[0]?.id,'b','grupo perdido ao recarregar');assert.equal(a2.partyLista()[0].ausente,true);
const ca2=channels.filter(c=>c.topic==='realtime:mundo').at(-1);
ca2.handlers.join({key:'b',newPresences:[{...cb.d,seq:9e15}]});await sleep(20);
assert.equal(a2.partyLista()[0].ausente,false,'não voltou a contar');
para(cb,{tipo:'voltei',de:'a',para:'b'});assert.equal(b.partyLista().length,1);
b.sairDupla();para(ca2,{tipo:'sair',de:'b',para:'a',nome:'B'});assert.equal(a2.partyLista().length,0);
assert.equal(guardado.has('kromatike_party_a'),false);
await a2.sair();
}
// Conta em um lugar só: o aviso faz perguntar ao banco; só fecha se a posse mudou mesmo
{
let noBanco='S1',gravou=0;const ids=['z','y'],banco={...sb,rpc:async()=>({data:noBanco}),from(){const q={select:()=>q,eq:()=>q,gt:()=>q,limit:()=>q,update:()=>(gravou++,q),maybeSingle:async()=>({data:null}),then:ok=>ok({data:[],error:null})};return q}};
const velho=ctx.criarRede(banco,'z',{id:'z',zona:'solaria'},{sessao:'S1',ids});await sleep(60);
const cv=channels.filter(c=>c.topic==='realtime:mundo').at(-1);let fechou=0;velho.on('outroLugar',()=>{fechou++;velho.largar(false)});
const avisa=async p=>{ctx.__pular=(ctx.__pular||0)+4000;cv.handlers.posse({payload:p});await sleep(20)};
await avisa({ids,sessao:'S2'});assert.equal(fechou,0,'aviso falso derrubou o jogador');
await avisa({ids:['outro'],sessao:'S2'});await avisa(null);await avisa({ids:'z'});noBanco='S2';await avisa({ids:['outro'],sessao:'S2'});assert.equal(fechou,0);
gravou=0;await avisa({ids:['y','z'],sessao:'S2'});assert.equal(fechou,1);await sleep(40);assert.equal(gravou,0,'gravou posição depois de perder a posse');
}
// nome e nível de outro jogador nunca viram código na página
{
const t=ctx.criarRede(sb,'san',{id:'san',zona:'solaria'},null);await sleep(60);let conv;t.on('dupla',e=>conv=e);
const cs=channels.filter(c=>c.topic==='realtime:mundo').at(-1);cs.handlers.dupla({payload:{tipo:'convite',para:'san',de:'m',nome:'<img src=x onerror=1>',nivel:'<b>9'}});await sleep(20);
assert.ok(conv,'convite não chegou');assert.ok(!/[<>"'&]/.test(JSON.stringify([conv.nome,conv.nivel]).replace(/"/g,'')),JSON.stringify(conv));await t.sair();
}
// chat: só vale o que o banco entrega no canal próprio; o que outro navegador manda direto é ignorado
{
const pedidos=[],bc={...sb,rpc:async(n,d)=>(pedidos.push([n,d]),{data:d.texto==='demais'?'Espere um pouco.':null})};
const t=ctx.criarRede(bc,'fala',{id:'fala',nome:'Fala',zona:'solaria'},null);await sleep(60);const lidas=[];t.on('chat',m=>lidas.push(m));
const mundo=channels.filter(c=>c.topic==='realtime:mundo').at(-1),cc=channels.filter(c=>c.topic==='realtime:px-chat').at(-1);
assert.equal(mundo.handlers.chat,undefined,'o canal aberto ainda aceita chat');
cc.handlers.chat({payload:{id:'x',nome:'Fulano',texto:'oi',cor:'anil',canal:'global'}});cc.handlers.chat({payload:{id:'fala',nome:'Fala',texto:'eco'}});cc.handlers.chat({payload:{id:'x',nome:'F',texto:'segredo',canal:'party'}});
assert.deepEqual(lidas.map(m=>m.nome+m.texto),['Fulanooi']);
const antes=sent.length;assert.equal(await t.enviarChat('olá'),null);assert.equal(await t.enviarChat('demais'),'Espere um pouco.');
assert.equal(sent.length,antes,'mandou direto pelo navegador');assert.deepEqual(Object.keys(pedidos.find(p=>p[0]==='px_falar')[1]),['quem','texto','onde','matiz']);
bc.rpc=async()=>{throw 1};assert.match(await t.enviarChat('x'),/internet/);await t.sair();
}
console.log('Rede simulada OK');
}finally{await a.sair();await b.sair();assert.equal(channels.length,0)}})()
