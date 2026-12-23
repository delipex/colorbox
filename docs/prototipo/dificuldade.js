// node docs/prototipo/dificuldade.js <regras> <nivel> [json]: quem pensa x quem só bate, em lutas comuns, minichefes e chefes
// "pensa" erra um aviso a cada três; "só bate" usa sempre o golpe mais forte, sem recuar, defender nem desviar.
const [,,arq,nvS,json]=process.argv,nv=+nvS,S=require('./luta.js')(arq),{R,H,mist}=S;S.perfil('erra');
let q=7;const rq=()=>((q=Math.imul(q,1103515245)+12345>>>0)/4294967296);let sd=1;const rnd=()=>((sd=Math.imul(sd,1664525)+1013904223>>>0)/4294967296);
const DH=(a,b)=>{const X=a.x-(a.y-(a.y&1))/2,Y=b.x-(b.y-(b.y&1))/2;return Math.max(Math.abs(X-Y),Math.abs(a.y-b.y),Math.abs(X+a.y-Y-b.y))};
function soBate(p,l,tipos,s){sd=s;const e=R.criarCombate(l.z.mapa,l.m,p,tipos,s,null,1),c0=R.MONSTROS[tipos[0]],max=c0.chefe||c0.minichefe?60:30;let t=0;
 const ms=()=>Object.values(e.atores).filter(a=>a.lado==='monstro'&&a.vida>0);
 for(;t<max&&!e.fim;t++){for(let k=0;k<14&&!e.fim;k++){const j=e.atores.jogador;if(j.vida<=0)break;const al=ms().sort((a,b)=>DH(a,j)-DH(b,j))[0];if(!al)break;
   const g=j.habilidades.filter(h=>H[h].dano&&H[h].alvo==='inimigo'&&j.energia>=H[h].custo&&!(j.recargas[h]>0)).sort((a,b)=>H[b].dano[0]-H[a].dano[0]);let fez=false;
   for(const h of g){if(R.areaHabilidade(e,j,h).alvos.some(c=>c.x===al.x&&c.y===al.y)&&!R.usarHabilidade(e,'jogador',h,{x:al.x,y:al.y},rnd).erro){fez=true;break}}
   if(fez)continue;const c=[...R.alcancaveis(e,j).keys()].map(k=>{const [x,y]=k.split(',').map(Number);return{x,y}}).sort((a,b)=>DH(a,al)-DH(b,al))[0];
   if(!c||DH(c,al)>=DH(j,al)||R.mover(e,'jogador',c).erro)break}
  if(e.fim)break;R.passarTurno(e);if(!e.fim)R.turnoMonstro(e,rnd);if(!e.fim)R.passarTurno(e)}
 const j=e.atores.jogador;return{t:t+1,v:e.fim==='vitoria'?1:0,hp:Math.max(0,j.vida)/j.vidaMax,d:0}}
const A=S.alvos(nv),lin=[];const tot={};
for(const classe of ['guardiao','lamina','atirador','tecelao'])for(const ramo of nv<20?['A']:['A','B']){
 const par=nv<20?['rubro','anil']:R.PARES[classe][ramo],p=S.heroi(classe,nv,mist(nv,...par),ramo),ap=R.aprendidas(classe,nv,p).filter(i=>nv>=20||!H[i].cor||H[i].cor==='neutra'||par.includes(H[i].cor));
 let best=null;for(let i=0;i<(ap.length>6?7:1);i++){const l=ap.slice(),b=[];while(b.length<6&&l.length)b.push(l.splice(Math.floor(rq()*l.length),1)[0]);p.estado_servidor.ativas=b;const a=S.serie(p,A.com,4,10,0,1),s=a.v*2+a.hp-.05*a.t+b.filter(i=>H[i].dano).length*.02;if(!best||s>best.s)best={b,s}}
 p.estado_servidor.ativas=best.b;const f={};
 for(const [g,n] of [['com',12],['mini',6],['che',6]]){const L=A[g];if(!L.length)continue;const a=[],b=[];for(let i=0;i<n;i++){const l=L[i%L.length],tp=g==='com'&&i%3===2?[l.m.tipo,l.m.tipo]:[l.m.tipo];a.push(S.joga(p,l,tp,3000+i*7));b.push(soBate(p,l,tp,3000+i*7))}f[g]=[S.soma(a),S.soma(b)];(tot[g]??=[[],[]])[0].push(...a);tot[g][1].push(...b)}
 lin.push([classe+' '+ramo,f])}
const x=(a)=>`${String(Math.round(a.v*100)).padStart(3)}% ${a.t.toFixed(1).padStart(4)}t sobra ${String(Math.round(a.hp*100)).padStart(2)}%`,li=(n,f)=>`nv${String(nv).padStart(2)} ${n.padEnd(11)}`+['com','mini','che'].map(g=>f[g]?` | ${g} pensa ${x(f[g][0])} / só bate ${x(f[g][1])}`:'').join('');
const T={};for(const g in tot)T[g]=tot[g].map(S.soma);if(json)for(const [n,f] of lin)console.log(li(n,f));console.log(li('TODOS',T));
