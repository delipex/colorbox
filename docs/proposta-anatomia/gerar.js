process.chdir('E:/Claude/jogo-cores');const fs=require('fs');
const {carrega}=require('E:/Claude/jogo-cores/docs/prototipo/comum.js');const [R]=carrega('src/regras.js');const {Img,salvar}=require('E:/Claude/jogo-cores/arte/pixel-util');
const src=fs.readFileSync('src/boneco.js','utf8').replace(/\r\n/g,'\n'),col=fs.readFileSync('src/colecoes.js','utf8');
const troca=(s,a,b)=>{if(s.split(a).length!==2)throw Error('troca '+a.slice(0,60));return s.replace(a,()=>b)};
function monta(nova){let s=src;
 // roupa do desenho de referência (só nesta proposta)
 s=troca(s,"  function visualDaClasse(",`  ITENS.peitoral.barbaro={manga:'pele',f:(add,M)=>{const pe=M.pele,co=M.couro,E=sdEllipsoid;
   add('x',pe,p=>E(p,v(0,27.2,-.1),v(4.5,4.3,2.7)));for(const s of [-1,1]){add('x',pe,p=>E(p,v(s*1.95,28.9,1.75),v(2.35,1.75,1.45)));add('x',pe,p=>E(p,v(s*4.5,30,-.1),v(1.75,1.7,1.7)));add('x',pe,p=>sdRoundCone(p,v(s*1.1,32,-.7),v(s*3.9,30.6,-.4),1.25,1));for(const y of [26.3,24.9,23.6])add('x',pe,p=>E(p,v(s*.95,y,2.05),v(1.02,.75,.62)));}
   add('x',pe,p=>E(p,v(0,24,0),v(3.6,2.7,2.3)));
   for(const s of [-1,1])add('x',co,p=>{const t=(p[1]-23)/8.5,x=p[0]-s*(3.6-t*7);return Math.max(Math.abs(x)*.77-.62,Math.max(E(p,v(0,27.2,-.1),v(4.85,4.8,3.15)),-E(p,v(0,27.2,-.1),v(4.2,4.1,2.5)))*(1),22.6-p[1])});
   for(const s of [-1,1])add('x',co,p=>{const t=(p[1]-23)/8.5,x=p[0]-s*(3.6-t*7);return Math.max(Math.abs(x)*.77-.62,E(p,v(s*1.95*(t>.5?-1:0),28.9*(t>.5?1:0)+26*(t>.5?0:1),1.75),v(3.2,2.2,1.85)),22.6-p[1])});
   add('x',M.couroEsc||co,p=>E(p,v(0,21.9,0),v(4.25,1.15,2.95)));add('x',M.metal,p=>sdRoundBox(p,v(0,21.9,2.95),v(1.05,.85,.25),.12));add('x',M.metalEsc,p=>sdRoundBox(p,v(0,21.9,3.15),v(.5,.36,.2),.1));add('x',M.metal,p=>E(p,v(.0,27.3,2.85),v(.75,.75,.4)));
   for(const s of [-1,1])add('x',co,p=>sdRoundBox(p,v(s*3.55,20.8,1.7),v(.85,1.05,.8),.25));
   CABECA=true;add('x',M.cabelo,p=>Math.max(E(p,v(0,34.3,1.5),v(4.3,3.5,4.1)),p[1]-35.3-Math.abs(p[0])*.35));CABECA=false;
   for(let i=0;i<10;i++){const a=i*Math.PI/5+.31,c=Math.cos(a),q=Math.sin(a);add('x',i%2?co:(M.couroEsc||co),p=>{const x=p[0]*q-p[2]*1.35*c,z=p[0]*c+p[2]*1.35*q,k=(21.5-p[1])/5.6;return Math.max(Math.abs(x)-1.45-k*.35,Math.abs(z-3.75-k*.75)-.42,-k*5.6,(k-1)*5.6+Math.abs(x)*.45)*.8});}
 }};
  function visualDaClasse(`);
 if(nova){
  const P={guardiao:'.86,1.05,1.52,1.26,1.40,1.84,1.0,.3,.82',lamina:'.90,1.0,1.26,1.02,1.2,1.38,1.02,1.4,.86',atirador:'.92,1.0,1.28,1.1,1.24,1.38,1.03,.6,.86',tecelao:'.9,1.04,1.26,1.14,1.24,1.3,1.04,.1,.88'};
  for(const [k,x] of Object.entries(P))s=s.replace(new RegExp('('+k+':\\s*)perfil\\([^)]*\\)'),'$1perfil('+x+')');
  s=troca(s,"S.raio = arma?.pose === 'ombro' || arma?.pose === 'adagas' ? 19.5 : 16.5;","for(const s of S){const g=s.f,inf=(s.fixo||s.slot==='botas')&&s.slot!=='arma'?(a.base-1)*1.5:0;const K=1+(1-a.cranio)*.5;s.f=p=>(g([p[0]/K,p[1]/K,p[2]/K])-inf)*K;}S.raio = 22;");
  // facetas largas: a luz "quebra" em planos, como no desenho
  s=troca(s,"const n = mundo(normal(S, local(hit.p), lista));","const n = mundo(faceta(normal(S, local(hit.p), lista)));");
  s=troca(s,"  function normal(S, p, lista) {","  const FAC=Array.from({length:44},(_,i)=>{const y=1-2*(i+.5)/44,r=Math.sqrt(1-y*y),t=i*2.399963;return [Math.cos(t)*r,y,Math.sin(t)*r]});\n  const faceta=n=>{let b=FAC[0],m=-2;for(const f of FAC){const d=f[0]*n[0]+f[1]*n[1]+f[2]*n[2];if(d>m){m=d;b=f}}const q=[n[0]*.25+b[0]*.75,n[1]*.25+b[1]*.75,n[2]*.25+b[2]*.75],l=Math.hypot(...q);return q.map(c=>c/l)};\n  function normal(S, p, lista) {");
 }
 const mod={exports:{}};new Function('module','exports','require',s)(mod,mod.exports,require);const B=mod.exports;new Function('BONECO','module',col)(B,undefined);return B}
const A=monta(false),N=monta(true),D=A.DIM,FY=[78,84,74];
const mapa={elmo:'elmo',armadura:'peitoral',capa:'capa',botas:'botas',arma:'arma',secundaria:'secundaria'},conj={};
for(const i of R.ARSENAL.filter(i=>i.nivelReq===40)){const s=mapa[i.slot];if(s&&!conj[s]&&i.visual&&!R.motivoBloqueioEquip({classe:'guardiao',nivel:60},i,true))conj[s]={id:i.visual.id,cor:'anil'}}
const barb={peitoral:{id:'barbaro',cor:'neutro'},botas:{id:'botasCouro',cor:'neutro'}};
function pinta(img,B,vis,yaw,x,y){const im=B.render(B.montar(vis),yaw,D);for(let j=0;j<im.h;j++)for(let i=0;i<im.w;i++){const p=im.px[j*im.w+i];if(p&&x+i>=0&&x+i<img.w)img.set(x+i,y+j,p)}}
function folha(nome,colunas,linhas,f,z=4){const W=74,H=D.H,o=new Img(W*colunas,H*linhas);for(let i=0;i<o.p.length;i++){const cx=Math.floor(i%o.w/W);o.p[i]=[...(cx&1?[88,94,86]:[78,83,77]),255]}for(let l=0;l<linhas;l++)for(let c=0;c<colunas;c++){const [B,v,y]=f(c,l);pinta(o,B,v,y,c*W+Math.round((W-D.W)/2),l*H)}salvar(o,z,nome,process.argv[2])}
const bb=(B)=>{const v=B.visualDaClasse('guardiao','neutro',{sexo:'m',pele:'#d39a6c',cabelo:{estilo:'curto',cor:'#4a2c1c'}});v.equip={...barb,arma:v.equip.arma};return v};
const pl=(B)=>B.visualDaClasse('guardiao','anil',{sexo:'m',equip:conj});
const g=Math.PI/4;
folha('1-guardiao',4,2,(c,l)=>{const B=c%2?N:A,v=c<2?bb(B):pl(B);return [B,v,l?-g*.0+g:0]});
const CL=['guardiao','lamina','atirador','tecelao'];
folha('2-classes',8,1,(c)=>{const B=c%2?N:A,k=CL[c>>1];return [B,B.visualDaClasse(k,['anil','violeta','aureo','rubro'][c>>1],{sexo:c>>1===1||c>>1===3?'f':'m'}),0]},3);
console.log(D);
