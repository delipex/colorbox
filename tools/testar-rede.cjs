const vm=require('vm'),assert=require('assert/strict'),fs=require('fs');
const sleep=t=>new Promise(r=>setTimeout(r,t));
const guardado=new Map(),localStorage={getItem:k=>guardado.get(k)??null,setItem:(k,v)=>guardado.set(k,v),removeItem:k=>guardado.delete(k)};
const DataTeste=class extends Date{static now(){return Date.now()+(ctx.__pular||0)}};
const ctx=vm.createContext({console,Date:DataTeste,localStorage,document:{addEventListener(){},removeEventListener(){}},setTimeout,setInterval,clearInterval,clearTimeout,MAP_SIZE:84});
vm.runInContext(fs.readFileSync('src/rede.js','utf8'),ctx);
const channels=[],sent=[];
// o que o banco faz (supabase/etapa15.sql, com teste próprio): põe quem mandou e entrega a todos no canal que só escuta
const banco15=(n,d)=>{if(n==='px_grupo')for(const para of d.para)for(const c of [...channels])if(c.topic==='realtime:px-chat')c.handlers.grupo({payload:JSON.parse(JSON.stringify({tipo:d.tipo,de:d.quem,para,nome:d.quem.toUpperCase(),nivel:5,classe:'lamina',zona:'serra_prisma',sala:d.sala,membros:d.membros}))});return {data:null,error:null}};
const sb={rpc:async(n,d)=>banco15(n,d),auth:{async getSession(){return {}}},channel(name){const handlers={};let ch={topic:'realtime:'+name,on(t,{event},fn){handlers[event]=fn;return this},subscribe(fn){fn?.('SUBSCRIBED');return this},handlers,async track(d){this.d=d},async untrack(){},async send(pkt){sent.push([name,pkt]);for(const c of channels)if(c!==ch&&ch.topic===c.topic)c.handlers[pkt.event]?.(pkt)},presenceState(){return {}}};channels.push(ch);return ch},async removeChannel(ch){channels.splice(channels.indexOf(ch),1)},from(){return {update(){return this},select(){return this},gt(){return this},limit(){return {data:[]}},eq(){return Promise.resolve({})}}}};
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
const mundo=ch=>channels.filter(c=>c.topic==='realtime:mundo')[ch],para=(ch,p)=>ch.handlers.dupla({payload:p}),so=channels.filter(c=>c.topic==='realtime:px-chat');
const ev=[];b.on('dupla',e=>ev.push(e.tipo));
// pelo canal aberto ninguém convida, entra, apresenta nem tira ninguém
for(const tipo of ['convite','aceite','sync_party','sair','voltei'])para(ca,{tipo,de:'b',para:'a',nome:'Falso',membros:[{id:'x',nome:'X'}]});
assert.equal(a.partyLista().length,0);assert.deepEqual(ev,[]);
// e pelo banco só entra quem foi chamado; estranho não apresenta outros
so[0].handlers.grupo({payload:{tipo:'aceite',de:'q',para:'a',nome:'Q'}});so[0].handlers.grupo({payload:{tipo:'sync_party',de:'q',para:'a',membros:[{id:'x',nome:'X'}]}});assert.equal(a.partyLista().length,0);
a.convidarDupla('b');await sleep(10);assert.deepEqual(ev,['convite']);b.aceitarDupla('a','A',5,'lamina');await sleep(20);
assert.equal(a.partyLista().length,1);assert.equal(b.partyLista().length,1);
cb.handlers.join({key:'a',newPresences:[{...ca.d,seq:9e15,zona:'serra_prisma'}]});b.mudarZona('serra_prisma',3,3);
assert.equal(b.partyTamanho('serra_prisma'),2);
b.partyLista();const antes=sent.length;
const a2=ctx.criarRede(sb,'a',{id:'a',zona:'serra_prisma'});await sleep(300);
assert.equal(a2.partyLista()[0]?.id,'b','grupo perdido ao recarregar');assert.equal(a2.partyLista()[0].ausente,true);
const ca2=channels.filter(c=>c.topic==='realtime:mundo').at(-1);
ca2.handlers.join({key:'b',newPresences:[{...cb.d,seq:9e15}]});await sleep(20);
assert.equal(a2.partyLista()[0].ausente,false,'não voltou a contar');
assert.equal(b.partyLista().length,1);
// chamada de dungeon segue direto, mas só de quem é do grupo
const dg=[];a2.on('dupla',e=>e.tipo==='dungeon'&&dg.push(e.de));para(ca2,{tipo:'dungeon',de:'q',para:'a',zona:'cripta'});para(ca2,{tipo:'dungeon',de:'b',para:'a',zona:'cripta'});assert.deepEqual(dg,['b']);
// troca: só vale pelo banco
const tr=[];a2.on('combate',e=>tr.push(e.tipo+e.nome));ca2.handlers.combate({payload:{tipo:'troca',de:'x',para:'a',nome:'Falso'}});b.convidarTroca('a','s1');await sleep(10);assert.deepEqual(tr,['trocaB']);
b.sairDupla();await sleep(20);assert.equal(a2.partyLista().length,0);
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
const cs=channels.filter(c=>c.topic==='realtime:mundo').at(-1);channels.filter(c=>c.topic==='realtime:px-chat').at(-1).handlers.grupo({payload:{tipo:'convite',para:'san',de:'m',nome:'<img src=x onerror=1>',nivel:'<b>9'}});await sleep(20);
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
// luta em grupo: tocar no corpo do monstro vale a casa dele, e o toque dado enquanto a tela só confere a sala não se perde
{
const fs=require('fs'),c={console,structuredClone,TILE_W:64,TILE_H:36,DPR:()=>1,Phaser:{Scene:class{}}};vm.createContext(c);
vm.runInContext(['mapa','regras','combate'].map(f=>fs.readFileSync(__dirname+'/../src/'+f+'.js','utf8')).join('\n')+';this.C=CenaCombate;this.R=REGRAS',c);
const p=c.R.normalizar({nome:'x',classe:'lamina',nivel:30,estado_servidor:{}}),plano=Array.from({length:c.gerarZona('serra_prisma').mapa.length},(_,i,a)=>Array(a?.length||80).fill(0));
const e=c.R.criarCombate(plano,{x:40,y:40},p,['carneiro_cristal'],7,null,2),j=e.atores.jogador,m=e.atores.monstro;j.x=5;j.y=7;m.x=5;m.y=6;j.energia=20;j.habilidades=['corte'];
const k=Object.create(c.C.prototype),pt=(x,y)=>({x:x*64+(y&1?32:0),y:y*27});k.estado=e;k.tela=pt;k.casa=(x,y)=>{const Y=Math.round(y/27);return{x:Math.round((x-(Y&1?32:0))/64),y:Y}};
const s=pt(m.x,m.y);k.sprites={monstro:{visible:true,getBounds:()=>({left:s.x-40,right:s.x+40,top:s.y-110,bottom:s.y+8,width:80,height:118,centerX:s.x,centerY:s.y-51})}};k.aliados=new Map();
k.habSelecionada='corte';for(const dy of [0,-30,-60,-100]){const q=k.casaDoToque(s.x,s.y+dy);assert.equal(q.x+','+q.y,'5,6','tocar no corpo a '+dy+' mirou outra casa')}
const fila=[],avisos=[];Object.assign(k,{sessaoPX:{},ocupado:false,pxOcupado:true,pxLeitura:true,esperandoAliado:false,mensagem:t=>avisos.push(t),atualizarUi(){},sincronizarPX:x=>fila.push(x)});
await k.clicouCasa({x:5,y:6});assert.equal(fila.length,1,'o golpe dado durante a conferência se perdeu');
k.pxLeitura=false;await k.clicouCasa({x:5,y:6});assert.equal(fila.length,1,'mandou dois golpes de uma vez');
k.pxOcupado=false;m.y=1;await k.clicouCasa({x:5,y:1});assert.match(avisos.at(-1),/está longe: chegue 5 casas/);
}
// luta em grupo: a jogada chega pronta, cada um se vê como "jogador", e só o que faltar é lido da sala
{
const doc={hidden:false,addEventListener(){},removeEventListener(){}},c={console,structuredClone,setTimeout,clearTimeout,document:doc,window:{addEventListener(){},removeEventListener(){}},TILE_W:64,TILE_H:36,DPR:()=>1,Phaser:{Scene:class{}}};vm.createContext(c);
vm.runInContext(['mapa','regras','social','combate'].map(f=>fs.readFileSync(__dirname+'/../src/'+f+'.js','utf8')).join('\n')+';this.C=CenaCombate;this.S=SOCIAL',c);
const luta=(v,ativo='A',ef=[])=>({v,ativo,ate:2e4,agora:1e4,ordem:['A','B'],efeitos:ef,arena:{atores:{jogador:{id:'jogador',uid:'A',vida:v},B:{id:'B',uid:'B',vida:9},monstro:{id:'monstro',lado:'monstro'}}}});
const k=Object.create(c.C.prototype),feitas=[];let lidas=0;
Object.assign(k,{rede:{userId:'B'},sessaoPX:{sala:'s',v:5,ativo:'A',membros:{A:{},B:{}},inicio:{ordem:['A','B']}},canalPX:{conectado:()=>true},lutaPX:{entregando:()=>true},esperandoAliado:true,aplicarPX(r){feitas.push(r);k.sessaoPX=r},sincronizarPX(){lidas++}});
k.receberPX(luta(6,'A',[{nome:'velho',v:5},{nome:'novo',v:6}]));
assert.equal(feitas.length,1);const f=feitas[0];assert.equal(f.arena.atores.jogador.uid,'B');assert.equal(f.arena.atores.jogador.id,'jogador');assert.equal(f.arena.atores.A.id,'A');assert.equal(Object.keys(f.arena.atores).length,3);
assert.equal(f.efeitos.map(e=>e.nome).join(),'novo');assert.ok(f.membros.A&&f.sala==='s'&&!f.mudou);
k.receberPX(luta(6));k.receberPX(luta(4));assert.equal(feitas.length,1,'aplicou jogada repetida ou antiga');
k.pxOcupado=true;k.receberPX(luta(7));k.receberPX(luta(9));k.receberPX(luta(8));assert.equal(feitas.length,1,'passou por cima da minha ação');assert.equal(k.pxAviso.v,9);
k.pxOcupado=false;k.pxAviso=null;doc.hidden=true;k.receberPX(luta(9));assert.equal(feitas.length,1);doc.hidden=false;assert.equal(lidas,0);
k.receberPX({v:10,fim:true});assert.equal(lidas,1,'no fim precisa ler o prêmio');k.receberPX({v:11,arena:{atores:{jogador:{uid:'A'}}}});assert.equal(lidas,2);assert.equal(feitas.length,1);
assert.equal(k.folgaPX(),5000);k.lutaPX.entregando=()=>false;assert.equal(k.folgaPX(),2500);k.canalPX.conectado=()=>false;assert.equal(k.folgaPX(),1500);
// canal: o aviso de versão só gera leitura quando a jogada pronta não veio
const canais={},sb={channel(n,o){const h={};return canais[n]={o,h,on(t,e,x){h[e.event]=x;return this},subscribe(x){h.st=x;return this},send:async()=>{}}},removeChannel:async()=>{}};
let v=5,leu=0,veio=0;const ob=c.S.observar({rede:{sb}},'s',()=>v,()=>leu++,()=>30),ac=c.S.acompanhar({rede:{sb}},'s',n=>{veio++;v=n.v});
assert.equal(canais['px-luta-s'].o.config.private,true);assert.equal(ac.entregando(),false);canais['px-luta-s'].h.st('SUBSCRIBED');assert.equal(ac.entregando(),false);
canais['px-sala-s'].h.v({payload:{v:6}});canais['px-luta-s'].h.e({payload:{v:6}});await new Promise(r=>setTimeout(r,160));assert.deepEqual([veio,leu],[1,0],'leu a sala à toa');assert.equal(ac.entregando(),true);
canais['px-sala-s'].h.v({payload:{v:7}});await new Promise(r=>setTimeout(r,160));assert.equal(leu,1,'a jogada perdida não foi lida');
canais['px-sala-s'].h.v({payload:{v:8}});canais['px-sala-s'].h.v({payload:{v:7}});v=7;await new Promise(r=>setTimeout(r,160));assert.equal(leu,2,'aviso velho apagou o novo');
canais['px-sala-s'].h.st('SUBSCRIBED');canais['px-sala-s'].h.v({payload:{v:9}});v=9;await new Promise(r=>setTimeout(r,160));assert.equal(leu,3,'voltar à conexão precisa ler');
canais['px-luta-s'].h.st('CHANNEL_ERROR');assert.equal(ac.entregando(),false);ob.fechar();ac.fechar();canais['px-luta-s'].h.e({payload:{v:20}});assert.equal(veio,1);
}
// outros jogadores: sempre no passo normal, nunca correndo para alcançar; longe demais ou em segundo plano, aparecem no lugar
{
const doc={hidden:false,addEventListener(){}},c={console,structuredClone,document:doc,window:{addEventListener(){}},location:{search:''},navigator:{},localStorage,DPR:()=>1,Phaser:{Scene:class{}}};vm.createContext(c);
vm.runInContext(['mapa','main'].map(f=>fs.readFileSync(__dirname+'/../src/'+f+'.js','utf8')).join('\n')+';var VISUAL={andar(s){s.anda=true},parar(s){s.anda=false}};this.M=CenaMundo;this.S=STEP_MS',c);
const tw=[],esp=[],k=Object.create(c.M.prototype),s={scene:{},setDepth(){return this},setPosition(){return this}},o={sprite:s,pos:{x:5,y:40},fila:[],andando:false};
Object.assign(k,{mapa:Array.from({length:84},()=>Array(84).fill(0)),outros:new Map([['a',o]]),casaLivre:(x,y)=>({x,y}),tweens:{add:t=>tw.push(t),killTweensOf(){}},time:{delayedCall:(t,f)=>{const e={t,f,remove(){e.f=()=>{}}};esp.push(e);return e}}});
k.passoDoOutro('a',17,40);for(let i=0;i<tw.length;i++)tw[i].onComplete();
assert.equal(tw.length,12);assert.ok(tw.every(t=>t.duration===c.S),'outro jogador correu');assert.equal(o.pos.x,17);assert.equal(s.anda,true);esp.at(-1).f();assert.equal(s.anda,false);
o.espera=null;tw.length=0;k.passoDoOutro('a',18,40);assert.equal(tw.length,0,'saiu sem o respiro');k.passoDoOutro('a',19,40);esp.at(-1).f();assert.equal(tw.length,1);tw[0].onComplete();tw[1].onComplete();assert.equal(o.pos.x,19);
tw.length=0;k.passoDoOutro('a',75,40);assert.equal(tw.length,0,'atravessou o mapa correndo');assert.equal(o.pos.x,75);doc.hidden=true;k.passoDoOutro('a',70,40);assert.equal(tw.length,0);assert.equal(o.pos.x,70);
}
// o navegador guarda a permissão do servidor em vez de perguntar a cada ação
assert.match(fs.readFileSync(__dirname+'/../supabase/funcao-entrada.js','utf8').match(/const CORS = \{[\s\S]*?\};/)[0],/'Access-Control-Max-Age': '\d{4,}'/);
console.log('Rede simulada OK');
}finally{await a.sair();await b.sair();assert.equal(channels.length,0)}})()
