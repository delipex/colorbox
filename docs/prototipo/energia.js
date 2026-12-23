// node docs/prototipo/energia.js <classe> <nivel> <regras> [regras...]: mesmas 3 barras de skills em cada versão das regras
const [,,classe,nvS,...arqs]=process.argv,nv=+nvS,sims=arqs.map(a=>require('./luta.js')(a)),L0=sims[0],{R,H,mist}=L0;
let q=3;const rq=()=>((q=Math.imul(q,1103515245)+12345>>>0)/4294967296);
for(const ramo of nv<20?['A']:['A','B']){const par=nv<20?['rubro','anil']:R.PARES[classe][ramo],pt=()=>mist(nv,...par),nome=nv<20?'base':R.RAMOS_SUBCLASSE[classe][ramo][nv>=50?'sub2':'sub1'].nome;
 const p0=L0.heroi(classe,nv,pt(),ramo),ap=R.aprendidas(classe,nv,p0).filter(i=>nv>=20||!H[i].cor||H[i].cor==='neutra'||par.includes(H[i].cor)),vistos=new Set(),sets=[];
 for(let i=0;i<40&&sets.length<10;i++){const l=ap.slice(),o=[];while(o.length<6&&l.length)o.push(l.splice(Math.floor(rq()*l.length),1)[0]);const k=o.slice().sort().join();if(!vistos.has(k)){vistos.add(k);sets.push(o)}}
 const nota=a=>a.n?a.v*2+a.d+a.hp-.03*a.t:0,A=L0.alvos(nv);p0.estado_servidor.ativas=[];
 const top=sets.map(s=>{p0.estado_servidor.ativas=s;return{s,n:nota(L0.serie(p0,A.com,5,10,0,1))+nota(L0.serie(p0,A.che,3,10,0))}}).sort((a,b)=>b.n-a.n).slice(0,3);
 sims.forEach((S,i)=>{const p=S.heroi(classe,nv,pt(),ramo),B=S.alvos(nv),en=S.R.atributos(p).energiaMax,m={c:[],x:[]};for(const {s} of top){p.estado_servidor.ativas=s;m.c.push(S.serie(p,B.com,12,50,0,1));m.x.push(S.serie(p,B.che,8,50,0))}
  const f=l=>{const s=S.soma(l);return l[0].n?`${String(Math.round(s.v*100)).padStart(3)}% ${s.t.toFixed(1)}t vida ${Math.round(s.hp*100)}%`:'-'};
  console.log(`nv${String(nv).padStart(2)} ${classe.padEnd(9)} ${nome.padEnd(20)} energia ${en} | comum ${f(m.c)} | chefe ${f(m.x)}`)})}
