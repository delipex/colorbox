// node medir.js <regras> <classe> <nivel> <segundos> [antes|depois]  (sozinho; minichefe e chefe em separado)
const [,,arq,classe,nvS,seg,modo='antes']=process.argv,nv=+nvS,{R,H,rq,mist,alvos,serie,uso,heroi}=require('./luta.js')(arq),A=alvos(nv);
const builds=[],nome=r=>nv<20?'base':R.RAMOS_SUBCLASSE[classe][r][nv>=50?'sub2':'sub1'].nome;
for(const r of nv<20?['A']:['A','B']){if(modo==='antes'||nv<20){for(const c of R.MATIZES)builds.push([nome(r)+' '+c,heroi(classe,nv,mist(nv,c),r),modo==='antes'?null:c])}
 else{const par=R.PARES[classe][r];for(const c of par)builds.push([nome(r)+' só '+c,heroi(classe,nv,mist(nv,c),r),c]);builds.push([nome(r)+' meio a meio',heroi(classe,nv,mist(nv,...par),r),null])}}
const nota=a=>a.n?a.v*2+a.d+a.hp-.03*a.t:0,porB=seg*1000/builds.length;
for(const [n,p,foco] of builds){const ini=Date.now(),ap=R.aprendidas(classe,nv,p).filter(i=>!foco||!H[i].cor||H[i].cor==='neutra'||H[i].cor===foco||H[i].cor2===foco);
 const poe=b=>{p.estado_servidor.ativas=b;return p},sorteia=()=>{const l=ap.slice(),o=[];while(o.length<6&&l.length)o.push(l.splice(Math.floor(rq()*l.length),1)[0]);return o},av=b=>nota(serie(poe(b),A.com,3,0))+nota(serie(p,A.mini,1,0))+nota(serie(p,A.che,2,0));let best=null;
 while(Date.now()-ini<porB*.2||!best){const b=sorteia(),s=av(b);if(!best||s>best.s)best={b,s}}
 while(Date.now()-ini<porB*.6&&ap.length>6){const b=best.b.slice(),f=ap.filter(i=>!b.includes(i));b[Math.floor(rq()*6)]=f[Math.floor(rq()*f.length)];const s=av(b);if(s>best.s)best={b,s}}
 poe(best.b);for(const k in uso)delete uso[k];const c=serie(p,A.com,18,50,1,1),m=serie(p,A.mini,12,50,1),x=serie(p,A.che,20,50,1),f=a=>a.n?`${String(Math.round(a.v*100)).padStart(3)}% ${a.t.toFixed(1)}t vida ${Math.round(a.hp*100)}%`:'-';
 console.log(`nv${nv} ${n.padEnd(32)} comum: ${f(c)} | mini: ${f(m)} | chefe: ${f(x)} | ${best.b.map(i=>H[i].nome+' '+(uso[i]||0)).join(', ')}`)}
