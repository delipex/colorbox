/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE • biblioteca de pré-visualização. Não concede itens nem modifica atributos.
function registrarColecoes(B) {
const sets="10|Guardião Silvestre|da Seiva|79c883|Folhas em camadas, nós de madeira e brotos|vida|Ao terminar o turno sem se mover, recupera 3% da vida máxima.\n15|Ossos do Abismo|da Ossada|ddc5a8|Costelas curvas, marfim quebrado e couro costurado|dano|O primeiro golpe em alvo ferido por turno cura 6% do dano causado.\n20|Glacial Eterno|da Geada|8adff8|Pontas de gelo, bordas translúcidas e neve|redução|O primeiro ataque por turno contra alvo com frio, congelado ou lento concede escudo de 4% da vida.\n25|Tempestade Celestial|do Trovão|ffd75b|Aletas de prata, cabos e faíscas amarelas|crítico|O primeiro crítico da rodada devolve 1 de energia.\n30|Senhor Carmesim|da Hemorragia|ed4967|Placas serrilhadas e fitas de veludo rubro|dano|O primeiro golpe de cada turno faz o alvo sangrar: 12% do dano causado por turno, por 2 turnos.\n35|Coração Vulcânico|da Caldeira|ff7436|Basalto rachado e rios de lava laranja|dano|A cada três turnos aplica duas brasas aos inimigos adjacentes.\n40|Diamante Imperial|da Lapidação|a6f5ed|Facetas largas, cristal incolor e reflexos ciano|redução|Uma vez por luta, abaixo de 30% de vida recebe escudo de 25%.\n40|Eclipse Sombrio|do Eclipse|9558d9|Pontas de ametista negra, fumaça violeta e garras|crítico|Causa 12% mais dano direto a inimigos envenenados.\n45|Divindade Solar|da Aurora|ffd889|Penas de ouro branco e disco solar aberto|vida|A primeira cura efetiva de cada turno concede ao alvo 20% do valor em escudo.\n45|Maré de Mercúrio|da Maré Prateada|9cb9de|Escamas espelhadas e gotas de metal suspensas|redução|Após bloquear, ganha 1 energia no próximo turno, uma vez por rodada.\n45|Espinhos de Jade|do Espinheiro|57ca99|Galhos recurvados, vidro verde e pequenos espinhos|crítico|O primeiro crítico por turno aplica duas doses de veneno.\n47|Fornalha Negra|do Alto-Forno|ff5533|Chaminés de ferro, rebites e grelhas incandescentes|redução|Ao sofrer dano corpo a corpo, aplica uma brasa ao agressor uma vez por turno.\n47|Corte da Lua|do Crescente|c3a9fb|Meias-luas de prata e véus lilases em camadas|crítico|Após mover três casas, ganha 10 pontos percentuais de crítico no próximo golpe do turno.\n47|Relicário Coral|do Recife|ff997c|Coral ramificado, conchas e pérolas rosadas|vida|Ao encerrar o turno perto de um aliado, ambos recuperam 3% da vida máxima.\n50|Dragão Ancestral|da Escama Real|ffb550|Chifres de bronze, presas e escamas de fogo|crítico|Críticos causam 15% mais dano contra chefes.\n50|Catedral de Ônix|da Catedral|9b86cc|Arcos góticos, ônix fosco e vitrais roxos escuros|redução|A cada três turnos, anula a primeira perda de energia causada por inimigo.\n50|Caçador das Dunas|do Vendaval|e7b478|Tiras de linho, lentes de âmbar e lâminas de areia|dano|O primeiro ataque a quatro ou mais casas causa 15% mais dano por turno.\n52|Coração de Rubi|da Pedra Rubra|ff547c|Pedras lapidadas em losangos e garras douradas|vida|Uma vez por luta, ao cair abaixo de 40% de vida, regenera 5% por três turnos.\n52|Aranha do Breu|da Teia|bb77fd|Pernas articuladas, seda negra e olhos violetas|dano|A primeira armadilha ativada por rodada aplica duas doses de veneno.\n52|Muralha de Sal|da Salina|c1e5e1|Cristais cúbicos, metal oxidado e crostas brancas|redução|Se ficar imóvel, recebe 12% menos dano à distância até o próximo turno.\n54|Trovão Azul|da Descarga|509aff|Bobinas de cobre, condutores e eletricidade azul|crítico|O primeiro crítico por turno atinge outro inimigo adjacente ao alvo por 20% do dano, sem novos efeitos.\n54|Lótus de Cinzas|da Flor Cinzenta|f596b8|Pétalas queimadas com centro rosa e pontas de carvão|vida|A cada quatro turnos, a primeira cura remove uma queimadura do alvo.\n54|Leviatã Abissal|da Fossa|29c3c6|Barbatanas largas, dentes e luzes turquesa|dano|Após puxar um alvo, o próximo golpe contra ele no turno causa 18% mais dano.\n55|Vazio Astral|da Nebulosa|9262ea|Constelações, vazios no metal e poeira de estrelas|dano|Alternar cores em dois ataques consecutivos aumenta o segundo em 15%, uma vez por turno.\n55|Fortaleza de Diamante|do Cristal Azul|70dcff|Torres de diamante azul, prismas e ombreiras em degraus|redução|Ao perder um escudo por dano, recupera 5% da vida máxima a cada três turnos.\n55|Víbora de Vidro|da Serpente|b9f05d|Presas ocas, vidro ácido e espirais de veneno|crítico|Contra alvos com cinco doses de veneno, ganha 12 pontos percentuais de crítico.\n57|Rei da Caldeira|do Magma Branco|ff9e45|Lava branca, coroa de basalto e elos derretidos|dano|Explosões de brasas espalham uma brasa a inimigos adjacentes, sem reação em cadeia.\n57|Oráculo da Meia-Noite|do Presságio|8964cf|Olhos de safira violeta, luas invertidas e tecido negro|vida|Uma vez a cada três turnos, 30% da cura excedente vira escudo limitado a 8% da vida.\n57|Legião do Cometa|da Estrela Cadente|9bebff|Ferro meteórico e rastros de gelo curvos|crítico|Após um salto, o primeiro ataque do turno recupera 1 de energia se acertar.\n60|Soberano do Prisma|do Prisma Real|fff2a4|Coroa vazada e quatro cristais orbitais de cores distintas|dano|Usar três cores diferentes concede 15% de dano no próximo turno, com intervalo de três turnos.\n60|Trono da Noite Eterna|da Noite Eterna|ac6aff|Obsidiana roxa, espinhos longos e eclipse nas costas|redução|Uma vez por luta, ao cair abaixo de 25% de vida reduz o dano recebido pela metade por uma rodada.\n60|Fênix de Diamante|da Fênix|ffb9cb|Asas de diamante rosa com fogo dourado entre as facetas|vida|Uma vez por luta, ao sobreviver a um golpe abaixo de 20% de vida, recupera 15% e remove o veneno.".split('\n').map((s,i)=>{
let [lvl,name,suffix,color,style,spec,bonus]=s.split('|');
return {lvl:+lvl,name,suffix,color,style,spec,bonus,i}
});
const profiles={
vida:['+24 de vida','+48 de vida e +3% de redução','+72 de vida, +4% de redução e +1 energia'],
redução:['+2% de redução','+4% de redução e +30 de vida','+6% de redução, +40 de vida e +1 energia'],
crítico:['+2% de crítico','+4% de crítico e +4% de dano','+6% de crítico, +6% de dano e +1 energia'],
dano:['+4% de dano','+7% de dano e +20 de vida','+10% de dano, +32 de vida e +1 energia']};
const rows=[];
for(const s of sets){
 const {lvl:l,suffix:suf,i}=s;
 const late=l>=45;
 const buff=(v)=>Math.round(v*l/60);
 const p=(v,k)=>'+'+Math.max(1,buff(v))+'% '+k;
 const h=v=>'+'+buff(v)+' vida',d=v=>p(v,'dano'),c=v=>p(v,'crítico'),r=v=>p(v,'redução'),m=v=>'+'+Math.max(1,buff(v))+' matiz';
 const all='GLAT',types=['Rubro','Anil','Áureo','Violeta'];
 function add(n,cat,slot,cls,a,b,shape){
 const code='PX'+String(rows.length+1).padStart(3,'0');
 const stats=[a,b].join(' · ').replace('matiz','matiz '+types[(i+rows.length)%4]);
 rows.push({code,name:n+' '+suf,set:i,cat,slot,cls,stats,shape})
 }
 for(const [cat,cls,names,attrs,shapes] of [
 ['Pesada','G',['Elmo','Couraça','Grevas'],[[h(58),r(5)],[h(102),r(9)],[h(50),d(5)]],['Viseira estreita','Ombreiras sobrepostas','Placas articuladas']],
 ['Couro','LA',['Máscara','Gibão','Botas'],[[c(5),h(36)],[h(70),d(8)],[c(4),d(5)]],['Meia máscara','Peitoral assimétrico','Fivelas laterais']],
 ['Tecido','T',['Diadema','Túnica','Sandálias'],[[m(7),h(32)],[h(55),m(9)],[r(3),m(5)]],['Tiara aberta','Mangas compridas','Faixas cruzadas']]]){
 names.forEach((name,j)=>add(name,cat,['Cabeça','Torso','Pés'][j],cls,...attrs[j],shapes[j]))}
 const list=[
 ['Montante','Armas','Arma','G',d(32),h(52),'Lâmina larga'],
 ['Adagas','Armas','Arma','L',d(27),c(10),'Duas lâminas curvas'],
 ['Arco longo','Armas','Arma','A',d(31),c(7),'Pontas recurvadas'],
 ['Cajado','Armas','Arma','T',d(30),m(11),'Cristal suspenso'],
 ['Escudo','Secundárias','Secundária','G',h(85),r(10),'Escudo torre'],
 ['Orbe','Secundárias','Secundária','LT',m(7),c(6),'Esfera em anéis'],
 ['Aljava','Secundárias','Secundária','A',d(11),c(5),'Flechas de ponta dupla'],
 ['Grimório','Secundárias','Secundária','T',h(44),m(10),'Livro com fecho'],
 ['Anel','Anéis','Anel',all,d(7),c(3),'Aro dentado'],
 ['Capa','Capas','Capa',all,h(52),r(4),'Manto longo com gola'],
 ['Amuleto','Amuletos','Amuleto',all,m(6),h(34),'Gema em gota'],
 ['Martelo','Armas','Arma','G',d(28),r(7),'Cabeça dupla'],
 ['Kukris','Armas','Arma','L',d(31),m(8),'Par de lâminas anguladas'],
 ['Arco curto','Armas','Arma','A',d(26),m(10),'Arco compacto com duas cordas'],
 ['Cetro','Armas','Arma','T',m(14),h(66),'Haste curta com cetro vazado'],
 ['Sinete','Anéis','Anel',all,h(46),r(3),'Selo quadrado'],
 ['Aliança','Anéis','Anel',all,m(6),d(4),'Aro duplo'],
 ['Solitário','Anéis','Anel',all,c(5),h(25),'Pedra alta'],
 ['Sobreveste','Capas','Capa',all,m(7),d(5),'Dois painéis flutuantes'],
 ['Pelerine','Capas','Capa',all,c(5),h(35),'Capa curta de um ombro'],
 ['Medalhão','Amuletos','Amuleto',all,c(4),d(6),'Disco gravado']];
 list.slice(0,late?21:11).forEach(a=>add(...a));
 s.levels=profiles[s.spec].map(v=>v.replace(/\d+(?= de vida)/g,x=>buff(+x))).concat(s.bonus);
}
const clsName={G:'Guardião',L:'Lâmina',A:'Atirador',T:'Tecelão'};
rows.forEach(r=>r.classes=r.cls==='GLAT'?'Todas':[...r.cls].map(k=>clsName[k]).join(' / '));

// Direção de arte por coleção. A cor do acabamento é independente da matiz de combate.
const design = [
 ['folha','244536','986741',3],['osso','3f3040','c9ae85',2],['cristal','275586','acdafa',3],['raio','344276','abb8d9',2],
 ['garra','56152e','a03545',3],['lava','29212a','5b3b39',2],['cristal','488699','d2faff',2],['lua','221936','532978',2],
 ['asa','875320','f5dfac',4],['onda','2d455d','afbfd5',2],['folha','153e3b','39987d',4],['lava','241921','61443e',3],
 ['lua','342652','c8beff',1],['coral','7d3855','ff9988',3],['garra','722826','d79036',4],['torre','160e28','5b4181',3],
 ['onda','784433','d8af68',3],['cristal','681630','db3556',1],['teia','211b37','745197',3],['torre','38525a','daece2',2],
 ['raio','132f55','c7844e',3],['folha','4a3047','d685a0',5],['onda','143751','288487',4],['orbita','1e163e','7653b9',3],
 ['torre','235584','81d8ff',4],['garra','243d25','92b34a',2],['lava','391c18','c85425',4],['lua','201832','8651cb',3],
 ['asa','273157','7bc7ea',3],['orbita','7a4f18','e8bc4a',4],['teia','181029','693699',5],['asa','983b59','ffd2bc',5]
];
const bases=['elmoFerro','placasEpicas','grevasColosso','capuz','gibaoEpico','botasCouro','coroaAlada','mantoArcano','botasTecido','montante','adagas','arcoZenite','cajadoPrisma','escudoTorre','orbe','aljava','grimorio',null,'mantoPele',null,'martelo','adagasPrismas','arco','cajado',null,null,null,'capaLonga','capaLonga',null];
const slots=['elmo','peitoral','botas','elmo','peitoral','botas','elmo','peitoral','botas','arma','arma','arma','arma','secundaria','secundaria','secundaria','secundaria','anel','capa','amuleto','arma','arma','arma','arma','anel','anel','anel','capa','capa','amuleto'];
const {v,sdRoundCone,sdEllipsoid,sdRoundBox,material,emissivo,caixa}=B.FORMAS;
const joias={};
// Soberano do Prisma (Nv 60): armaduras com o visual aprovado, dourado e com cristais flutuando.
const SOBERANO=29,moldesSoberano={0:'elmoColosso',1:'armaduraColosso',3:'capuzInquisidor',18:'capaRasgada'};
function criar(r,n) {
 const s=sets[r.set],slot=slots[n],soberano=s.i===SOBERANO,id=soberano&&moldesSoberano[n]||bases[n],molde=B.ITENS[slot]?.[id]||{};
 const [tema,escuro,metal,q]=design[s.i];
 const cor='px_'+s.i,acento='#'+s.color;
 B.CORES[cor]??={nome:s.name,pano:'#'+escuro,couro:'#'+metal,metal:'#'+metal,brilho:acento};
 Object.assign(r,{modelo:r.code,espaco:slot,cor,indice:n});
 const luz2=runa=>emissivo(B.CORES[runa]?.brilho||acento);
 const base=material('#'+escuro),borda=material('#'+metal),gema=material(acento),luz=emissivo(acento);
 function f(a,_,ctx={}){
   const M=B.materiais(ctx.corRuna||cor);
   Object.assign(M,{lamina:borda,arco:borda,madeira:base,pelo:gema,osso:gema});
   const linha=(m,A,C,u,t=u,fixo=false)=>a('x',m,p=>sdRoundCone(p,A,C,u,t),fixo);
   const bloco=(m,x,y,z,w,h,d)=>a('x',m,p=>sdRoundBox(p,[x,y,z],[w,h,d],.1));
   const bola=(m,x,y,z,t)=>a('x',m,p=>sdEllipsoid(p,[x,y,z],[t,t,t]));
   const anel=(m,x,y,z,R,t)=>a('x',m,p=>Math.hypot(Math.hypot(p[0]-x,p[1]-y)-R,p[2]-z)-t);
   function pedra(x,y,z,t,m=gema){
     a('x',m,p=>(Math.abs(p[0]-x)+.7*Math.abs(p[1]-y)+1.25*Math.abs(p[2]-z)-t)*.56);
   }
   // O mesmo emblema reaparece nos fechos, canos, punhos e joias.
   function selo(x,y,z,t){
     if(tema==='lua'||tema==='orbita'){anel(borda,x,y,z,t,.22*t);bola(luz,x+t*.6,y+t*.65,z,.32*t)}
     else if(tema==='torre'||tema==='lava')bloco(borda,x,y,z,t*.82,t,.25*t);
     else pedra(x,y,z,t,borda);
     pedra(x,y,z+Math.sign(z)*.39*t,t*.55,luz);
   }
   function coroa(x,y,z,k,d){
     const P=(u,h,w=0)=>[x+d*k*u,y+k*h,z+k*w];
     switch(tema){
       case 'orbita': case 'lua':
         anel(borda,...P(1.2,1),1.85*k,.38*k);
         for(let j=0;j<q;j++){const t=j*Math.PI*2/q;bola(luz,...P(1.2+1.85*Math.cos(t),1+1.85*Math.sin(t)),k*.46)}
         if(tema==='lua')linha(gema,P(.5,1.5),P(1.3,4.5),k*.68,.05);
         break;
       case 'raio':
         for(let j=0;j<q;j++){let A=P(j,0,-j*.5),C=P(j+2,2.8-j,-j*.5);linha(borda,A,C,.6*k,.32*k);linha(luz,C,P(j+1,4.5-j,-j*.5),.32*k,.03)}break;
       case 'teia':
         for(let j=0;j<q;j++){let C=P(2.2+j*.4,3.2-j*.9,-1);linha(borda,P(0,0),C,k*.38,k*.26);linha(gema,C,P(4+j*.3,1-j,-.3),.3*k,.03)}break;
       case 'coral':
         linha(borda,P(0,0),P(1,3),k,.45*k);
         for(let j=0;j<q;j++){const A=P(j,2+j*.75);linha(gema,P(1,1+j*.5),A,k*.55,k*.3);bola(luz,...A,.38*k)}break;
       case 'torre':case 'lava':
         for(let j=0;j<q;j++){const h=1.8+(j%2)*1.45;bloco(tema==='lava'?base:borda,...P(j*1.15,h*.4),k*.57,k*h*.6,k*.86);linha(luz,P(j*1.15,.4,1),P(j*1.15,h,1),.16*k)}
         break;
       case 'osso':case 'garra':
         for(let j=0;j<q;j++){const A=P(1.8+j*.7,1-j*.55,-.5);linha(borda,P(.1,-j*.48),A,1.05*k,.59*k);linha(gema,A,P(2.3+j*.8,4-j,-1),.63*k,.05)}
         break;
       default:
         for(let j=0;j<q;j++){
           const L=tema==='asa'?5.4:tema==='onda'?4.5:3.9;
           const C=P(.55+j*(tema==='cristal'?.85:1.1),L-j*(tema==='onda'?1.6:.87),-1.2);
           const A=P(j*.55,-j*.29);
           a('x',j%2?gema:borda,B.FORMAS.gume(A,C,k*(tema==='folha'?1.05:.72),.36*k,[0,0,1]));
           linha(luz,P(j*.55,-j*.29,.42),C,.17*k,.05);
         }
     }
   }
   // Cascos esculpidos no espaço da cabeça, com aberturas próprias.
   function elmo(){
     const forma=['bosque','cranio','agulha','falcon','gladiador','vulcao','gema','eclipse','sol','mergulho','bosque','forja','eclipse','coral','dragao','agulha','falcon','gema','aranha','forja','gladiador','coral','dragao','sol','gema','cranio','vulcao','eclipse','falcon','sol','aranha','dragao'][s.i];
     const fechado=['cranio','vulcao','dragao','aranha','forja','mergulho'].includes(forma);
     const ponteira=['agulha','dragao','forja'].includes(forma);
     const W=5.65+(s.i%3)*.22, H=5.4+(s.i%4)*.24;
     a('x',borda,p=>{
       const [x,y,z]=p,u=Math.abs(x),h=y-37.6;
       const d=sdEllipsoid(p,[0,37.6,-.48],[W,H,5.88]);
       const casco=forma==='gema' ? Math.max(d*.72-.7,(u+.65*Math.abs(h)+.8*Math.abs(z)-7.9)*.65)
         : ponteira?Math.min(d,sdRoundCone(p,[0,39,-1],[0,46.8,-2],5.3,.34)):d;
       const abertura=fechado ? Math.max(Math.abs(h+1.05-.19*u)-.62,2-z,u-4.4)
         :Math.max(h-1.2+.18*u,1.3-z,u-3.7+.13*Math.max(0,-h));
       return Math.max(casco,-abertura,32.2-y);
     });
     for(const d of [-1,1]){
       const P=(x,y,z)=>[x*d,y,z];
       if(fechado)linha(luz,P(.4,36.55,5.28),P(3.85,37.25,4.18),.18);
       else linha(base,P(.1,39.2,5.42),P(4.7,38.35,3.4),.52);
       if(forma==='bosque'||forma==='coral'){
         linha(borda,P(4,38,0),P(8,44,-2),1.3,.65);
         for(let j=0;j<q;j++)linha(gema,P(6+j*.64,41+j,-1),P(4+j*2,45+(j%2)*2,-2),.64,.06);
       }else if(forma==='cranio'||forma==='dragao'){
         linha(borda,P(4,39,0),P(9,41,1),1.68,1.05);linha(gema,P(9,41,1),P(8,46,-1),1.1,.08);
         linha(gema,P(3,35,4),P(2,30,5),.86,.04);
       }else if(forma==='falcon'||forma==='sol'){
         linha(borda,P(3,38,4),P(0,35.3,7),.72,.18);
         for(let j=0;j<q;j++)a('x',j%2?gema:borda,B.FORMAS.gume(P(4,38-j*.45,0),P(8+j,45-j*1.7,-4),1,.42,[0,0,1]));
       }else if(forma==='eclipse'){
         linha(borda,P(4,38,0),P(8,42,0),1.86,1.2);linha(gema,P(8,42,0),P(5,48,1),1.2,.05);
         linha(gema,P(4.6,37,2),P(5.6,30,4),1.1,.12);
       }else if(forma==='mergulho'){
         anel(base,d*2.3,37,5,1.95,.48);bola(gema,d*2.3,37,4.85,1.74);
       }else if(forma==='aranha'){
         for(let j=0;j<3;j++)bola(luz,d*(1+j*1.37),39+j*.7,5.23-j*.8,.59);
         linha(base,P(3.3,35,4),P(1.6,30,6),1.16,.06);
       }else if(forma==='gladiador'){
         linha(borda,P(4.5,37,2),P(3,31,4),1.29,.57);
       }else coroa(4.6,39.6,0,1.2,d);
     }
     if(forma==='gladiador')for(let j=-3;j<=3;j++)linha(gema,[0,42,j],[0,48-Math.abs(j),j*2.4],1,.67);
     if(s.i===1)for(let d=-2;d<=2;d++)linha(borda,[d*.85,34,4.8],[d*.86,31.8,4.1],.36);
     if(s.i===5)for(let j=-1;j<=1;j++)linha(luz,[j*1.3,41,4],[j*2,45-Math.abs(j),3],.65,.06);
     if(s.i===6)for(const d of [-1,1])pedra(4*d,42,1,2.7);
     if(s.i===10)for(const d of [-1,1])linha(gema,[d*4,38,1],[d*11,39,2],1.4,.08);
     if(s.i===12)anel(gema,0,41,-3,7.4,.45);
     if(s.i===14)for(const d of [-1,1])linha(gema,[d*3,42,0],[d*5,49,-3],1.3,.07);
     if(s.i===15)for(const d of [-1,1])linha(borda,[d*3,41,-1],[d*4,48,0],1.6,.06);
     if(s.i===17)pedra(0,46,-1,3.1);
     if(s.i===19)for(const d of [-1,1])bloco(borda,d*4.8,34,1,1,4.3,2.25);
     if(s.i===20)for(const d of [-1,1])coroa(d*5,38,1,1,d);
     if(s.i===21)for(let j=-2;j<=2;j++)linha(gema,[j,42,1],[j*2.7,45.5-Math.abs(j),1],1.25,.09);
     if(s.i===23)for(let j=0;j<6;j++)bola(luz,Math.sin(j*Math.PI/3)*9,39+Math.cos(j*Math.PI/3)*9,-3,.85);
     if(s.i===25)for(const d of [-1,1])linha(gema,[d*4,38,0],[d*8,32,-1],1.7,.05);
     if(s.i===26)for(const d of [-1,1])linha(borda,[d*4,40,0],[d*7,49,-1],1.9,.06);
     if(s.i===27)for(const d of [-1,1])bola(luz,d*7,32,3,1.1);
     if(s.i===28)for(let j=0;j<3;j++)linha(gema,[0,42,-1],[0,45-j*2,-11],.96,.08);
     if(s.i===30)for(const d of [-1,1])coroa(d*5,40,0,1.35,d);
     if(s.i===31)for(const d of [-1,1])coroa(d*4,42,-1,1.45,d);
     if(forma==='sol')anel(luz,0,39,-3,7.44,.38);
     if(forma==='vulcao'||forma==='forja')for(let j=-2;j<=2;j++)linha(luz,[j,35,5.15],[j*.7,33,4.1],.22);
     if(forma==='gema'||forma==='agulha')pedra(0,43,0,3.4);
     selo(0,40,5.07,1.37)
   }
   if(soberano && molde.f && ['elmo','peitoral','botas','capa'].includes(slot) && n<20){
     // Sem runa fica dourado; com runa, a peça e os cristais assumem a cor dela.
     molde.f(a,{...B.materiais(ctx.corRuna||cor),pele:_.pele,cabelo:_.cabelo},ctx);
     const cristal=(x,y,z,w,h)=>a('x',luz2(ctx.corRuna),p=>(Math.abs(p[0]-x)/w+Math.abs(p[1]-y)/h+Math.abs(p[2]-z)/w-1)*w*.55);
     if(slot==='peitoral')for(const d of [-1,1]){
       const k=d*(ctx.F?.84:n===1?.78:.9); // cabe no quadro com o ombro largo
       cristal(k*10.8,38.4,-.8,1.7,3.8);cristal(k*13.4,32.6,.2,1.3,2.8);cristal(k*11.8,27.4,.6,.95,2);
     }
     if(slot==='elmo'){
       cristal(0,52.6,.4,1.4,3.2);
       for(const d of [-1,1]){cristal(d*3.4,51,0,1,2.2);cristal(d*6.2,49,-.8,.8,1.7)}
     }
     return;
   }
   if(n===0){elmo();return}
   if(!id){
     if(slot==='anel'){
       anel(borda,0,20,0,3,n===25?.38:.63);
       if(n===25)anel(gema,0,20,.9,3,.35);
       if(n===24)bloco(base,0,23,0,2,1.5,1);
       for(const d of [-1,1])coroa(2*d,22,0,.48,d);
       selo(0,23,1,n===26?2.45:1.5);
     } else {
       for(const d of [-1,1]){linha(borda,[d*4.5,26,0],[0,20.5,0],.27);coroa(d*1.3,19.8,0,.66,d)}
       if(n===29)anel(gema,0,19,0,2.7,.57);else pedra(0,18.8,0,3,base);
       selo(0,19,1.35,2.1)
     }
     return;
   }
   if(n===27||n===28){
     for(const d of [-1,1]){
       const bottom=n===27?6:d===1?20:14;
       a('x',base,caixa([d*2,31,-3.5],[d*3.45,bottom,-6],2.12,.38,.26,[0,0,1]));
       linha(borda,[d*4,31,-3.8],[d*5.4,bottom,-6.4],.42);
       linha(luz,[d*2,30,-4.1],[d*3.45,bottom,-6.6],.22)
     }
   }else if(n===23){
     linha(base,[-6.4,9,3],[-6.2,33,2],.66,.53);anel(borda,-6.2,35,2,2.6,.53);
   }else if(n===3){
     for(const d of [-1,1]){linha(base,[0,35,5],[d*4.9,36,1.5],.92,.68);linha(gema,[0,35.7,5.4],[d*3.8,36.2,3.45],.19)}
   }else molde.f(a,M,ctx);
   for(const d of [-1,1]){
     switch(slot){
       case 'elmo': coroa(d*4.4,n===3?36.8:40,.4,n===3?.94:1.42,d);break;
       case 'peitoral': coroa(d*(ctx.F?4.3:5),30,0,n===1?1.25:n===4?.96:1.05,d);
         linha(borda,[d*4,30,2],[0,26,3.6],.43);
         if(n===7)linha(gema,[0,24,3],[d*3.7,5,4],.33);
         break;
       case 'capa': coroa(d*3.4,29,-4,.91,d);
         if(n===18)linha(gema,[d*4,29,-4.45],[d*4,9,-6.9],.37);break;
       case 'botas': {
         const {frente,ergue}=(ctx.passo || (()=>({frente:0,ergue:0})))(d),x=d*(ctx.F?2.12:2.38);
         linha(gema,[x,4.3+ergue,frente+1.4],[x+d*1.45,6.7+ergue,frente],.48,.09,true);
         for(let j=0;j<q;j++)linha(j%2?borda:gema,[x,4+ergue,frente+j*.3],[x+d*(1.8+j*.31),6.3-j*.75+ergue,frente-.4],.48,.07,true);
         linha(luz,[x,2+ergue,frente+2.65],[x,3.9+ergue,frente+1.6],.22,.22,true);
         break;
       }
     }
     if(n===10||n===21)coroa(5.4*d,19.5,4,.44,d);
     if(n===9||n===20)coroa(-6+d,30,3,.64,d);
     if(n===11||n===22)coroa(6,21+d*(n===11?11:7),5,.72,d);
     if(n===12||n===23)coroa(-6+d,n===12?40:35,2,.81,d);
     if(n===13)coroa(6+d*2,27,5,.66,d);
     if(n===14)coroa(5.7+d,25,5.4,.44,d);
     if(n===15)coroa(2+d,30,-5,.48,d);
     if(n===16)coroa(5.8+d,23,5.75,.37,d);
   }
   // Acabamentos no plano frontal e no eixo da lâmina.
   if(n===9){
     const C=t=>[-6.5-4.3*t,30.5+15*t,3.2-13.7*t];
     for(let j=0;j<q;j++){
       const t=.12+.52*j/q,P=C(t),Q=C(t+.12);
       const dx=tema==='asa'||tema==='garra'?2.9:1.9;
       linha(gema,P,[P[0]+dx,P[1]+2,P[2]+.6],.76,.02);
       linha(luz,[P[0]+.55,P[1]+.45,P[2]+.55],[Q[0]+.55,Q[1]+.45,Q[2]+.55],.23);
     }
   }
   if(n===20)for(const d of [-1,1])coroa(-5.4+d,41,-5,.95,d);
   if(n===6){
     for(const d of [-1,1]){
       const h=tema==='lava'||tema==='torre'?2:tema==='asa'?4:3;
       linha(borda,[0,40,5.35],[d*4,41,4],.5);
       if(tema==='lua'||tema==='orbita'||tema==='teia'){if(d===1)anel(luz,0,43,-2,5.45,.29)}
       else for(let j=0;j<q;j++){
         const x=d*(j+.5)*4/q;
         linha(j%2?gema:borda,[x,41,3],[x*1.45,43+h*(1-j/q),2],1.05,.08);
       }
     }
   }
   if(tema==='lava'||tema==='raio'||tema==='cristal'){
     for(const d of [-1,1]){
       if(slot==='peitoral'){
         linha(luz,[0,27,4],[d*3,25,2.94],.23);
         linha(luz,[d*3,25,2.94],[d*1.3,23,3.16],.24);
         if(n===7)linha(luz,[d*1.3,23,3.16],[d*3,10,3.5],.2)
       }
       
     }
   }
   if(n===14)anel(borda,5.8,25.4,5.5,2,.26);
   if(n===11||n===22){
     const length=n===11?16:11;
     for(const d of [-1,1])linha(luz,[6,21,4.5],[6,21+d*length,2.4],.25);
   }
   if(slot==='capa')selo(0,26,-4.9,2.35);
   if(slot==='peitoral')selo(0,27,3.75,1.48);
   if(n===3&&['osso','cristal','garra','teia'].includes(tema))for(const d of [-1,1])linha(borda,[d*2.6,35,4],[d*1.4,31.5,5.77],.64,.08);
   if(slot==='elmo')selo(0,n===3?35:40,n===3?5.6:5.25,n===3?.58:1.14);
   if(n===13)selo(6,21,5.95,2.4);
   if(n===12||n===23)selo(-6.2,n===12?43:35,2.4,1.48);
   if(n===9||n===20)selo(-6,30,4.6,1.27);
 }
 const def={...molde,nome:r.name,f,baseVisual:id,colecao:s.i,corFixa:cor};
 if(n===3&&!soberano)delete def.esconde;
 if(id)B.ITENS[slot][r.code]=def;else joias[r.code]=def;
}
const contadores=sets.map(()=>0);
for(const r of rows)criar(r,contadores[r.set]++);
return {sets,rows,joias,clsName};

}
if(typeof module!=='undefined')module.exports=registrarColecoes;
else globalThis.COLECOES_KROMATIKE=registrarColecoes(BONECO);