// KROMATIKE: propostas para as costas das subclasses do Nv 50 (no lugar das pontas soltas). Não muda o jogo.
// Uso: node docs/proposta-costas/gerar.js <pasta> [subclasse...]
process.chdir(require('path').join(__dirname, '../..'));
const fs = require('fs'), { Img, salvar } = require('../../arte/pixel-util');
// as propostas partem do desenho antigo; as escolhidas já estão em src/boneco.js
let s = require('child_process').execSync('git show 33f3b29:src/boneco.js', { encoding: 'utf8', maxBuffer: 1e8 }).replace(/\r\n/g, '\n');
const troca = (a, b) => { if (s.split(a).length !== 2) throw Error('troca ' + a.slice(0, 70)); s = s.replace(a, () => b); };
// opcao 0 = como está hoje
troca("    const k=subclasse;\n", "    const k=subclasse, op=globalThis.OPCAO||0;\n");
troca("          if (k==='mestreLaminas') {\n            rod(g,P(4.8", "          if (k==='mestreLaminas'&&!op) {\n            rod(g,P(4.8");
troca("      if (k==='mestreLaminas')for (let j=0", "      if (k==='mestreLaminas'&&!op)for (let j=0");
troca("          // Meia-capa assimétrica de duelista caindo do ombro esquerdo\n          add_('x',red,", "          if (!op) add_('x',red,");
troca("          add_('x',g,caixa(v(-4.4,29.8,-2.45)", "          if (!op) add_('x',g,caixa(v(-4.4,29.8,-2.45)");
troca("        if (k==='olhoFalcao') {\n          for", "        if (k==='olhoFalcao'&&!op) {\n          for");
troca("        if (falc) {", "        if (falc&&!op) {");
troca("          add_('x',dark,caixa(v(-4.0,30.4,-2.1)", "          if(!op)add_('x',dark,caixa(v(-4.0,30.4,-2.1)");
troca("          add_('x',g,caixa(v(-4.2,30.0,-2.35)", "          if(!op)add_('x',g,caixa(v(-4.2,30.0,-2.35)");
troca("          add_('x',ice,caixa(v(-3.1,29.6,-2.35)", "          if(!op)add_('x',ice,caixa(v(-3.1,29.6,-2.35)");
troca("        for (let i=0;i<3;i++) {\n          rod(dark,P(2.2+i*0.6", "        if(!op||!gc)for (let i=0;i<3;i++) {\n          rod(dark,P(2.2+i*0.6");
troca("        if (gc) {\n          rod(bone,P(3.2,31.5", "        if (gc&&!op) {\n          rod(bone,P(3.2,31.5");
troca("        if (k==='ceifadora') {\n          rod(bone,P(2.8", "        if (k==='ceifadora'&&!op) {\n          rod(bone,P(2.8");
troca("        rod(dark,P(2.4,30.8,-3.0)", "        if(!op||!ceif)rod(dark,P(2.4,30.8,-3.0)");
troca("        rod(vio,P(2.7,30.4,-3.3)", "        if(!op||!ceif)rod(vio,P(2.7,30.4,-3.3)");
troca("        rod(dark,P(1.2,29.5,-3.3)", "        if(!op||!ceif)rod(dark,P(1.2,29.5,-3.3)");
troca("        if (ceif) {\n          rod(pur,P(3.6", "        if (ceif&&!op) {\n          rod(pur,P(3.6");
troca("    if (['clerigo','sumoArcanista','invocador','arquimago'].includes(k)) {", "    if(op)COSTAS[k]?.[op-1]?.({add_,rod,box,gem,halo,disk,F,cor:{g,steel,dark,fire,ice,pur,jade,light,red,bone,vio}});\n    if (['clerigo','sumoArcanista','invocador','arquimago'].includes(k)) {");
troca("  function marcasDaSubclasse(", `  const pn=(c,o={})=>material(c,{tipo:'pano',...o}),cl=(c,o={})=>material(c,{tipo:'couro',...o}),mt=(c)=>material(c,{tipo:'metal',brilho:mix(c,'#ffffff',.65)});
  // folha de pano atrás do corpo: topo e barra (y, z), centro, meia largura, abraço (curva), espessura e recorte da barra
  const folhaP=(o)=>{const {y0,y1,z0:za,z1:zb,cx=[0,0],w,abraca=.05,esp=.34,barra=()=>0,onda=.35,meio=0}=o,z0=za-(o.dentro?0:1.1),z1=zb-(o.dentro?0:1.9);return p=>{
    const t=Math.max(0,Math.min(1,(y0-p[1])/(y0-y1))),x=p[0]-(cx[0]+(cx[1]-cx[0])*t),L=w.length-1,i=Math.min(L-1,Math.floor(t*L)),W=w[i]+(w[i+1]-w[i])*(t*L-i);
    const zc=z0+(z1-z0)*Math.pow(t,1.15)+abraca*x*x+onda*t*Math.sin(x*1.25+t*3);
    return Math.max(Math.abs(p[2]-zc)-esp,Math.abs(x)-W,p[1]-y0,y1+barra(x)-p[1],meio?meio*t-Math.abs(x):-9)*.62;}};
  const rasgo=x=>1.7*Math.abs(Math.sin(x*1.05+.6))+1.1*Math.abs(Math.sin(x*2.3)),pena=(f,h)=>x=>h*(1-Math.abs(Math.cos(x*f)));
  // lua (lâmina curva): disco menos disco, no plano das costas
  const lua=(cx,cy,z,R,dx,dy,r,e=.3)=>p=>Math.max(Math.hypot(p[0]-cx,p[1]-cy)-R,r-Math.hypot(p[0]-cx-dx,p[1]-cy-dy),Math.abs(p[2]-z)-e)*.8;
  const COSTAS={
   mestreLaminas:[
    ({add_,rod,box,cor})=>{ // A: duas espadas embainhadas em X
      const bai=cl('#5a1f2c'),aco=mt('#a9b6c6'),cabo=cl('#2a2338');
      for(const s of [-1,1]){const z=-6-(s>0?1:0),L=t=>v(s*(5.2-11.4*t),12+24*t,z);
        add_('x',bai,caixa(L(0),L(.76),.95,.42,.3,[0,0,1]));add_('x',cor.g,caixa(L(-.02),L(.07),1.12,.6,.15,[0,0,1]));add_('x',cor.g,caixa(L(.42),L(.47),1.12,.6,.15,[0,0,1]));add_('x',cor.g,caixa(L(.7),L(.76),1.12,.6,.15,[0,0,1]));
        const g0=L(.79);add_('x',cor.g,caixa(v(g0[0]-1.9*.9,g0[1]-1.9*s*.43,z),v(g0[0]+1.9*.9,g0[1]+1.9*s*.43,z),.42,.5,.2,[0,0,1]));
        rod(cabo,L(.8),L(1),.62);add_('x',cor.red,p=>sdEllipsoid(p,L(1.02),v(.85,.85,.85)));}
      add_('x',bai,caixa(v(-3.6,30.6,3.1),v(3,23,3.2),.55,.25,.12,[0,0,1]));},
    ({add_,rod,F,cor})=>{ // B: cachecol escarlate comprido
      const r=pn('#c02a3e'),r2=pn('#8e1c30');
      add_('x',r,p=>{const q=Math.hypot(p[0],(p[2]+.2)*1.12);return Math.hypot(q-(F?3.3:3.8),(p[1]-31.4-.22*p[2])*.8)-1.25;});
      add_('x',r,folhaP({y0:32,y1:7.5,z0:-3.8,z1:-10.5,cx:[-1.6,-6.4],w:[1.3,1.9,2.3,1.9],abraca:0,onda:1.1,barra:x=>x*.9}));
      add_('x',r2,folhaP({y0:32,y1:13,z0:-3.6,z1:-9,cx:[-.6,1.2],w:[1.2,1.7,2,1.6],abraca:0,onda:1,barra:x=>-x*.8}));
      add_('x',cor.g,folhaP({y0:9.9,y1:9,z0:-9.8,z1:-10.2,cx:[-6,-6.2],w:[2.1,2.1],abraca:0,onda:0,esp:.8}));
      add_('x',cor.g,p=>sdEllipsoid(p,v(-3.4,31.2,2.6),v(.95,.95,.7)));},
    ({add_,rod,F,cor})=>{ // C: casaca de mestre, com barra dourada
      const c=pn('#3a2348'),b=pn('#a8283c'),k=F?.9:1,o={y0:31.4,y1:8.5,z0:-3.3,z1:-6.8,w:[3.6*k,3.7*k,4.3*k,5.1*k],abraca:.07,onda:.3,meio:.7};
      add_('x',b,folhaP({...o,esp:.24,z1:-6.4,y1:8.2}));add_('x',c,folhaP({...o,esp:.36}));
      add_('x',cor.g,p=>Math.max(folhaP({...o,esp:.5})(p),p[1]-10));
      add_('x',cor.g,p=>Math.max(folhaP({...o,esp:.46})(p),Math.abs(p[0])-1.15*(31.4-p[1])/22-.35));
      for(const [y,q] of [[26,1.6],[23.4,1.1]])add_('x',cor.g,p=>sdRoundBox(p,v(0,y,-4.25-(26-y)*.12),v(q,.28,.3),.1));}],
   ceifadora:[
    ({add_,rod,cor})=>{ // A: foice presa nas costas
      const cabo=cl('#3b2b4c'),aco=mt('#b4b9d2');const a=v(-5.4,9,-7.2),b=v(5.6,41,-5.6);rod(cabo,a,b,.62);
      for(const t of [.06,.5,.94])rod(cor.vio,v(a[0]+11*t-.15,a[1]+32*t-.5,-7.2+1.6*t),v(a[0]+11*t+.15,a[1]+32*t+.5,-7.2+1.6*t),.95);
      add_('x',cor.pur,lua(-1.4,35.4,-5.9,9.7,1.5,-3.4,9.1,.2));add_('x',aco,lua(-1.2,35.1,-5.8,9.2,1.5,-3.2,8.9,.42));
      add_('x',cor.vio,p=>sdEllipsoid(p,v(5.6,40.8,-5.7),v(1.35,1.5,1.1)));add_('x',cor.pur,p=>sdEllipsoid(p,v(5.7,40.9,-4.7),v(.6,.7,.4)));},
    ({add_,rod,F,cor})=>{ // B: manto de sombra rasgado, com forro violeta
      const k=F?.92:1;add_('x',pn('#6d3fb0'),folhaP({y0:30.8,y1:4.6,z0:-3.1,z1:-6.6,w:[4.4*k,4.9*k,5.9*k,6.9*k],abraca:.075,esp:.3,barra:rasgo}));
      add_('x',pn('#262038'),folhaP({y0:31.2,y1:6.2,z0:-3.6,z1:-7.6,w:[4.3*k,4.7*k,5.5*k,6.3*k],abraca:.07,esp:.42,barra:x=>rasgo(x+1.3)}));
      add_('x',pn('#262038'),p=>{const q=Math.hypot(p[0]*.86,(p[2]+.3)*1.05);return Math.hypot(q-(F?3.5:4),(p[1]-31-.3*p[2]*-.3)*.75)-1.35;});
      add_('x',cor.pur,p=>sdEllipsoid(p,v(0,30.6,F?3.9:4.5),v(.8,1.05,.6)));
      for(const s of [-1,1])add_('x',cor.pur,folhaP({y0:21,y1:12.5,z0:-5.9,z1:-7,cx:[s*1.6,s*2.6],w:[.28,.2],abraca:0,onda:0,esp:.5}));},
    ({add_,F,cor})=>{ // C: asas de corvo fechadas
      const n=['#2a2342','#3a3058','#51437a'].map(c=>pn(c));for(const s of [-1,1]){
        add_('x',n[0],folhaP({y0:33.5,y1:6,z0:-4.2,z1:-7.4,cx:[s*3.6,s*3],w:[1.9,3.4,3.2,2.3,.9],abraca:.05,esp:.36,barra:pena(1.7,1.7),onda:.1}));
        add_('x',n[1],folhaP({y0:34.2,y1:17.5,z0:-4.7,z1:-6.6,cx:[s*3.8,s*3.9],w:[1.7,3.4,3.5,2.7],abraca:.05,esp:.4,barra:pena(1.7,2),onda:.1}));
        add_('x',n[2],folhaP({y0:34.8,y1:26,z0:-5.1,z1:-6,cx:[s*3.9,s*4.2],w:[1.4,3.1,3.3],abraca:.05,esp:.45,barra:pena(1.7,1.8),onda:.1}));
        add_('x',n[2],p=>sdRoundCone(p,v(s*2,32.4,-4),v(s*5.4,35.2,-5),.9,1.05));add_('x',cor.pur,p=>sdEllipsoid(p,v(s*5.7,35.4,-4.6),v(.6,.75,.6)));}}],
   olhoFalcao:[
    ({add_,rod,cor})=>{ // A: falcão pousado no ombro
      const p1=material('#8a5a34',{tipo:'pano'}),p2=material('#5a3a26',{tipo:'pano'}),cr=material('#e8d8b8',{tipo:'pano'}),X=6.6,K=1.18,O=v(X,32,0),ad=(g_,m,f)=>add_(g_,m,p=>f([O[0]+(p[0]-O[0])/K,O[1]+(p[1]-O[1])/K,O[2]+(p[2]-O[2])/K])*K),E=(m,c,r)=>ad('x',m,p=>sdEllipsoid(p,c,r));
      E(cr,v(X,35.6,.5),v(1.75,2.7,1.8));E(p1,v(X,35.9,-.7),v(1.95,2.7,1.75));for(const s of [-1,1])ad('x',p2,p=>sdRoundCone(p,v(X+s*1.55,36.9,-.3),v(X+s*1.05,32.4,-2.7),1.05,.3));
      ad('x',p2,p=>sdRoundCone(p,v(X,33.6,-2),v(X,30.4,-3.9),.95,.6));E(p1,v(X,39,.4),v(1.6,1.5,1.65));E(cr,v(X,38.5,1.2),v(1.05,.85,1.1));
      ad('x',cor.g,p=>sdRoundCone(p,v(X,38.9,1.9),v(X,37.6,3.3),.62,.16));for(const s of [-1,1]){E(material('#15101a'),v(X+s*.95,39.3,1.4),v(.5,.55,.45));rod(cor.g,v(X+s*.6,33.1,.7),v(X+s*.7,32.1,1.3),.36);}},
    ({add_,F,cor})=>{ // B: manto de penas de falcão
      const n=[['#5a3c28',7.5,22,-6.6],['#7a5434',13.5,26,-6],['#a47a48',19.5,29.5,-5.4],['#d8bd8a',25.2,31.4,-4.7]];const k=F?.9:1;
      n.forEach(([c,y1,y0,z],i)=>add_('x',pn(c),folhaP({y0,y1,z0:-3.1-(3-i)*.45-(31.4-y0)*.1,z1:z,w:[(4.5-i*.1)*k,(5.7-i*.28)*k],abraca:.07,esp:.36+i*.06,barra:pena(1.75,1.9),onda:.1})));
      for(const s of [-1,1])for(let j=0;j<3;j++)add_('x',pn(['#d8bd8a','#a47a48','#7a5434'][j]),p=>sdEllipsoid(p,v(s*((F?4.6:5.4)+j*.55),31.2-j*1.15,-.3),v(1.9,1,2.3-j*.2)));
      add_('x',cor.ice,p=>sdEllipsoid(p,v(0,30.4,F?3.4:3.8),v(.7,.9,.5)));},
    ({add_,rod,F,cor})=>{ // C: asas de falcão fechadas, em metal dourado
      const n=[mt('#6f86a4'),mt('#a8c0d6'),mt('#dcae4c')];for(const s of [-1,1]){
        add_('x',n[0],folhaP({y0:33,y1:10,z0:-4,z1:-6.4,cx:[s*3.5,s*3.2],w:[1.7,3.1,2.9,1.9,.8],abraca:.05,esp:.34,barra:pena(1.75,1.6),onda:0}));
        add_('x',n[1],folhaP({y0:33.6,y1:19,z0:-4.5,z1:-6,cx:[s*3.7,s*3.8],w:[1.5,3.1,3.1,2.3],abraca:.05,esp:.38,barra:pena(1.75,1.9),onda:0}));
        add_('x',n[2],folhaP({y0:34,y1:26.6,z0:-4.9,z1:-5.6,cx:[s*3.8,s*4],w:[1.2,2.8,2.9],abraca:.05,esp:.44,barra:pena(1.75,1.7),onda:0}));
        add_('x',n[2],p=>sdRoundCone(p,v(s*1.8,31.8,-3.8),v(s*5,34.3,-4.8),.8,.95));add_('x',cor.ice,p=>sdEllipsoid(p,v(s*5.2,34.5,-4.3),v(.6,.7,.6)));}}],
   guardiaoCaca:[
    ({add_,rod,F,cor})=>{ // A: pele de lobo
      const p1=material('#8b7c6c',{tipo:'cabelo'}),p2=material('#5d5148',{tipo:'cabelo'}),E=(m,c,r)=>add_('x',m,p=>sdEllipsoid(p,c,r)),k=F?.9:1;
      add_('x',p2,folhaP({y0:31,y1:9,z0:-3.4,z1:-6.2,w:[4.5*k,4.7*k,5*k,4.1*k,2.8*k],abraca:.07,esp:.7,barra:x=>1.6*Math.abs(Math.sin(x*1.6)),onda:.2}));
      add_('x',p1,folhaP({y0:31.4,y1:11.5,z0:-3.9,z1:-6.9,w:[2.8*k,2.7*k,3*k,2.3*k],abraca:.05,esp:.75,barra:x=>1.4*Math.abs(Math.sin(x*1.9)),onda:.2}));
      const o=[[-5.2,31.8],[-3.4,32.4],[3.4,32.4],[5.2,31.6]];for(const [x,y] of o)E(p1,v(x*k,y-.6,-.9),v(1.9,1.5,2.5));
      const X=-5.9*k;E(p1,v(X,32.8,1.2),v(2.35,1.95,2.3));add_('x',p1,p=>sdRoundCone(p,v(X,32.2,2.6),v(X,31,5),1.35,.8));E(material('#1b1518'),v(X,31.4,5.7),v(.6,.5,.45));for(const s of [-1,1]){add_('x',p2,p=>sdRoundCone(p,v(X+s*1.35,34,.6),v(X+s*1.75,35.9,.1),.85,.25));E(cor.jade,v(X+s*1,33.1,3.1),v(.42,.36,.4));}
      rod(cor.bone,v(-2.6*k,29.6,3.4),v(2.6*k,29.6,3.4),.4);},
    ({add_,F,cor})=>{ // B: manto de folhas da mata
      const n=[['#234c38',7.5,21,-6.8],['#2f6a4a',13.2,25.4,-6.2],['#4a8c58',18.9,28.8,-5.5],['#86b064',24.6,31.3,-4.7]],k=F?.9:1;
      n.forEach(([c,y1,y0,z],i)=>add_('x',pn(c),folhaP({y0,y1,z0:-3.1-(3-i)*.45-(31.3-y0)*.1,z1:z,w:[(4.5-i*.1)*k,(5.9-i*.3)*k],abraca:.07,esp:.36+i*.06,barra:x=>2.3*Math.abs(((x*.55+(i&1)*.5)%1+1)%1-.5)*2,onda:.1})));
      for(const s of [-1,1])for(let j=0;j<3;j++)add_('x',pn(['#86b064','#4a8c58','#2f6a4a'][j]),p=>sdEllipsoid(p,v(s*((F?4.5:5.3)+j*.6),31.3-j*1.2,-.3),v(1.9,.95,2.3-j*.2)));},
    ({add_,F,cor})=>{ // C: capa curta de caçador, com gola de pele e fecho de osso
      const pe=material('#a08c74',{tipo:'cabelo'}),k=F?.9:1;add_('x',pn('#2c5a44'),folhaP({y0:30.6,y1:11.5,z0:-3.3,z1:-6.2,w:[4.5*k,4.9*k,5.6*k],abraca:.075,esp:.38}));
      add_('x',cor.g,folhaP({y0:13,y1:11.8,z0:-6,z1:-6.2,w:[5.5*k,5.6*k],abraca:.075,esp:.52}));
      for(let i=0;i<9;i++){const a=Math.PI*(.12+i*.22);add_('x',pe,p=>sdEllipsoid(p,v(Math.cos(a+Math.PI*.38+Math.PI/2)*4.9*k,31.2,Math.sin(a+Math.PI*.38+Math.PI/2)*3.7-.4),v(1.85,1.5,1.7)));}
      add_('x',cor.bone,p=>sdRoundCone(p,v(-1.7,30,3.9),v(1.7,30,3.9),.5,.5));add_('x',cor.jade,p=>sdEllipsoid(p,v(0,30,4.4),v(.7,.8,.5)));}],
  };
  function marcasDaSubclasse(`);
const m = { exports: {} }; new Function('module', 'exports', 'require', s)(m, m.exports, require);
const B = m.exports, D = B.DIM, g = Math.PI / 4;
const LETRA = { H: '10001 10001 11111 10001 10001', O: '01110 10001 10001 10001 01110', J: '00111 00010 00010 10010 01100', E: '11111 10000 11110 10000 11111', A: '01110 10001 11111 10001 10001', B: '11110 10001 11110 10001 11110', C: '01111 10000 10000 10000 01111' };
const [, , pasta, ...so] = process.argv, Z = 3, W = 82;
const QUEM = { mestreLaminas: ['lamina', 'violeta', 'm'], ceifadora: ['lamina', 'rubro', 'f'], olhoFalcao: ['atirador', 'aureo', 'm'], guardiaoCaca: ['atirador', 'anil', 'f'] };
for (const [sub, [cl, cor, sexo]] of Object.entries(QUEM)) {
  if (so.length && !so.includes(sub)) continue;
  const ys = [0, g, 3 * g], alt = 116, topo = 14, o = new Img(W * 4, alt * ys.length + topo);
  for (let i = 0; i < o.p.length; i++) o.p[i] = (Math.floor((i % o.w) / W) & 1) ? [92, 98, 90, 255] : [80, 85, 79, 255];
  for (let c = 0; c < 4; c++) {
    globalThis.OPCAO = c;
    const S = B.montar(B.visualDaClasse(cl, cor, { sexo, subclasse: sub, ...(sexo === 'f' ? { cabelo: { estilo: 'rabo', cor: '#7a3f24' } } : {}) }));
    ys.forEach((y, l) => { const im = B.render(S, y); for (let j = 0; j < D.H; j++) for (let i = 0; i < D.W; i++) { const p = im.px[j * D.W + i], x = i - (D.W - W) / 2; if (p && x >= 0 && x < W) o.set(c * W + x, topo + l * alt + j - 10, p); } });
    [...(c ? 'ABC'[c - 1] : 'HOJE')].forEach((ch, n, a) => LETRA[ch].split(' ').forEach((r, y) => [...r].forEach((b, x) => { if (b === '1') o.set(c * W + W / 2 - a.length * 3 + n * 6 + x, 5 + y, [255, 226, 150, 255]); })));
  }
  salvar(o, Z, sub, pasta); console.log(sub);
}
