// KROMATIKE: o Ferreiro da praça, com avental, martelo, tenaz e a bigorna na frente.
// Uso: node arte/ferreiro.js  → grava arte/boneco3d/praca-ferreiro.png e mostra o ponto do chão
const path=require('path');
const B=require('../src/boneco'),{Img,salvar}=require('./pixel-util');
const {v,sdEllipsoid:elip,sdRoundCone:cone,sdRoundBox:caixaR,material:mat,emissivo}=B.FORMAS;
function ferreiro(){
 const I=B.ITENS,aco=mat('#7f8794',{brilho:'#e8eef6'}),acoE=mat('#4c525e'),cb=mat('#7a573a'),couro=mat('#7d4a2c'),couroE=mat('#54301d'),barba=mat('#8c3f22'),quente=emissivo('#ff9a3c'),quente2=emissivo('#ffe08a');
 I.arma._martelo={nome:'x',pose:'ombro',f:a=>{a('x',cb,p=>cone(p,v(-5.6,26.6,4.2),v(-12.6,37.2,1.6),.5,.45));a('x',aco,p=>caixaR(p,v(-12.8,37.6,2.4),v(1.8,1.8,3.2),.35));a('x',acoE,p=>caixaR(p,v(-12.8,37.6,-.6),v(1.95,1.95,.55),.2))}};
 I.secundaria._tenaz={nome:'x',pose:'frente',f:a=>{for(const s of [-1,1])a('x',acoE,p=>cone(p,v(5.6+s*.5,22.4,4.6),v(3.2-s*.25,20.6,11),.32,.28));a('x',quente,p=>caixaR(p,v(1.6,20.6,12.6),v(2.6,.7,1),.2));a('x',quente2,p=>caixaR(p,v(.6,21,12.8),v(1,.5,.6),.15))}};
 I.elmo._barba={nome:'x',f:a=>{a('x',barba,p=>elip(p,v(0,32.6,3.4),v(3.5,3.3,2.2)));a('x',barba,p=>cone(p,v(0,31.4,3.6),v(0,27.6,3.8),2.3,.8));for(const s of [-1,1]){a('x',barba,p=>cone(p,v(s*.4,34.5,5),v(s*2.9,33.7,4.2),.62,.3));a('x',barba,p=>elip(p,v(s*4,34.6,1.2),v(1.1,2.6,1.8)))}a('x',couroE,p=>Math.max(elip(p,v(0,39.8,.1),v(5.35,1.25,5.15)),-elip(p,v(0,39.8,.1),v(4.4,3,4.3))))}};
 I.peitoral._avental={nome:'x',manga:'pele',f:a=>{const pano=mat('#8f867a');a('x',pano,p=>elip(p,v(0,27,.1),v(4.9,4.4,3.2)));a('x',pano,p=>elip(p,v(0,22.6,.1),v(4.2,3,2.9)));
  a('x',couro,p=>caixaR(p,v(0,26.6,3),v(2.9,2.9,.45),.3));a('x',couro,p=>cone(p,v(0,21.6,1.2),v(0,11.4,1.7),3.4,3.9));a('x',couroE,p=>elip(p,v(0,22.4,.2),v(4.5,.75,3.3)));a('x',mat('#d8b45a'),p=>caixaR(p,v(0,22.4,3.5),v(.8,.65,.25),.1));for(const s of [-1,1])a('x',couroE,p=>cone(p,v(s*2.5,29.2,3.1),v(s*3.3,31.2,0),.5,.5));a('x',couroE,p=>caixaR(p,v(1.6,17,4.9),v(1.3,1.4,.35),.15))}};
 const S=B.montar({classe:'guardiao',sexo:'m',pele:'#cf9f78',cabelo:{estilo:'raspado',cor:'#8c3f22'},equip:{arma:{id:'_martelo',cor:'neutro'},secundaria:{id:'_tenaz',cor:'neutro'},peitoral:{id:'_avental',cor:'neutro'},elmo:{id:'_barba',cor:'neutro'},botas:{id:'botasCouro',cor:'neutro'}}});
 const M=(m,f)=>S.push({grupo:'x',mat:m,f}),z=13.5,x=1;
 M(cb,p=>cone(p,v(x,1.5,z),v(x,9.4,z),4.6,4.2));M(acoE,p=>caixaR(p,v(x,2.6,z),v(4.75,.5,4.75),.4));M(acoE,p=>caixaR(p,v(x,12.6,z),v(3.4,1,2.4),.4));M(acoE,p=>caixaR(p,v(x,15,z),v(2.1,1.9,1.7),.4));M(aco,p=>caixaR(p,v(x,18.2,z),v(5.2,1.6,2.5),.4));M(aco,p=>cone(p,v(x-5,18.4,z),v(x-9.8,19.1,z),1.5,.3));
 for(const [a,b,c] of [[-2,23,14.5],[4.6,23.5,15],[2,24.6,16.4]])M(quente2,p=>elip(p,v(a,b,c),v(.36,.36,.36)));
 S.raio=21;S.alto=58;return S}
const CY=165,img=B.espelhar(B.render(ferreiro(),Math.PI/4,{W:170,H:190,ESC:B.DIM.ESC,CY,alvo:v(0,0,0),sombra:[15,6],refino:true}));
let x0=999,y0=999,x1=-1,y1=-1;
img.px.forEach((p,i)=>{if(!p)return;const x=i%img.w,y=Math.floor(i/img.w);x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)});
x0--;y0--;x1++;y1++;
const w=x1-x0+1,h=y1-y0+1,o=new Img(w,h);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=img.px[(y+y0)*img.w+x+x0];if(p)o.p[y*w+x]=p.slice()}
salvar(o,1,'praca-ferreiro',path.join(__dirname,'boneco3d'));
console.log(w+'x'+h,'origem',((img.w/2-x0)/w).toFixed(4),((CY-y0)/h).toFixed(4));
