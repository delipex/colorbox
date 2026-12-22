const vm=require('vm'),assert=require('assert/strict'),fs=require('fs');
const sleep=t=>new Promise(r=>setTimeout(r,t));
const ctx=vm.createContext({console,document:{addEventListener(){},removeEventListener(){}},setTimeout,setInterval,clearInterval,clearTimeout,MAP_SIZE:84});
vm.runInContext(fs.readFileSync('src/rede.js','utf8'),ctx);
const channels=[],sent=[];
const sb={auth:{async getSession(){return {}}},channel(name){const handlers={};let ch={topic:'realtime:'+name,on(t,{event},fn){handlers[event]=fn;return this},subscribe(fn){fn('SUBSCRIBED');return this},handlers,async track(d){this.d=d},async untrack(){},async send(pkt){sent.push([name,pkt]);for(const c of channels)if(c!==ch&&ch.topic===c.topic)c.handlers[pkt.event]?.(pkt)},presenceState(){return {}}};channels.push(ch);return ch},async removeChannel(ch){channels.splice(channels.indexOf(ch),1)},from(){return {update(){return this},select(){return this},gt(){return this},limit(){return {data:[]}},eq(){return Promise.resolve({})}}}};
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
console.log('Rede simulada OK');
}finally{await a.sair();await b.sair();assert.equal(channels.length,0)}})()
