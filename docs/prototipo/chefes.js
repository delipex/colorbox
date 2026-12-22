// node chefes.js <regras> <classe> <nivel> <segundos> [antes|depois]
// Para cada chefe: em quantos turnos cai e quanto da própria vida se gasta até lá (100% = morre junto).
const [,,arq,classe,nvS,seg,modo='depois',soRamo]=process.argv,nv=+nvS,L=require('./luta.js')(arq),{R,H,rq,mist,alvos,joga,uso,heroi}=L,A=alvos(nv),X=[...A.che];
const builds=[],nome=r=>nv<20?'base':R.RAMOS_SUBCLASSE[classe][r][nv>=50?'sub2':'sub1'].nome;
for(const r of nv<20?['A']:soRamo?[soRamo]:['A','B'])for(const c of modo==='antes'||nv<20?R.MATIZES:[...R.PARES[classe][r],null])builds.push([nome(r)+' '+(c||'meio a meio'),heroi(classe,nv,c?mist(nv,c):mist(nv,...R.PARES[classe][r]),r),modo==='antes'?null:c]);
const T=10,um=(p,l,s,conta,t)=>{const r=joga(p,l,[l.m.tipo],s,conta,t),n=Math.min(r.t,t);const tk=r.v?r.t:n/Math.max(.004,r.d),g=(1-r.hp)/(r.v?1:Math.max(.004,r.d));return{tk:Math.min(99,tk),g:Math.min(5,g)}};
const nota=(p,s,t)=>{let v=0;for(const l of X){const r=um(p,l,s,0,t);v-=Math.log(r.tk)+.9*Math.log(.35+r.g)}return v/X.length};
const porB=seg*1000/builds.length;
for(const [n,p,foco] of builds){const ini=Date.now(),ap=R.aprendidas(classe,nv,p).filter(i=>!foco||!H[i].cor||H[i].cor==='neutra'||H[i].cor===foco||H[i].cor2===foco),poe=b=>{p.estado_servidor.ativas=b;return p};let best=null,k=0;
 const sorteia=()=>{const l=ap.slice(),o=[];while(o.length<6&&l.length)o.push(l.splice(Math.floor(rq()*l.length),1)[0]);return o};
 while(Date.now()-ini<porB*.25||!best){const b=sorteia(),s=nota(poe(b),1000,T);k++;if(!best||s>best.s)best={b,s}}
 while(Date.now()-ini<porB*.72&&ap.length>6){const b=best.b.slice(),f=ap.filter(i=>!b.includes(i));b[Math.floor(rq()*6)]=f[Math.floor(rq()*f.length)];const s=nota(poe(b),1000,T);k++;if(s>best.s)best={b,s}}
 poe(best.b);for(const u in uso)delete uso[u];const rs=X.map((l,i)=>{const a=[2001,2008].map(s=>um(p,l,s,1,60));return[a.reduce((s,r)=>s+r.tk,0)/2,a.reduce((s,r)=>s+r.g,0)/2]}),md=i=>rs.reduce((s,r)=>s+r[i],0)/rs.length;
 console.log(`nv${nv} ${n.padEnd(33)} ${md(0).toFixed(0).padStart(3)}t gasta ${String(Math.round(md(1)*100)).padStart(3)}% | ${rs.map((r,i)=>X[i].m.tipo.slice(0,9)+' '+r[0].toFixed(0)+'t '+Math.round(r[1]*100)+'%').join(' | ')} | ${k} barras | ${best.b.map(i=>H[i].nome+' '+(uso[i]||0)).join(', ')}`)}
