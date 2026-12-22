// Jogador simulado: escolhe a melhor jogada por tentativa. Serve para luta sozinho e em grupo de até 4.
const {carrega,heroi}=require('./comum.js');
module.exports=(arq)=>{const [R,Z]=carrega(arq),H=R.HABILIDADES;
let sd=1;const rnd=()=>((sd=Math.imul(sd,1664525)+1013904223>>>0)/4294967296);
let q=7;const rq=()=>((q=Math.imul(q,1103515245)+12345>>>0)/4294967296);
const FIXO=new Set(['casas','atrib','passivas','habilidades','res','origem']);
const cl=o=>{if(o===null||typeof o!=='object')return o;if(Array.isArray(o))return o.map(cl);const r={};for(const k in o)r[k]=FIXO.has(k)?o[k]:cl(o[k]);return r};
const mist=(nv,...cs)=>{const pts=(nv-1)*3,m={};cs.forEach((c,i)=>m[c]=Math.floor(pts/cs.length)+(i<pts%cs.length?1:0));return m};
const lista=(f)=>{const l=[];for(const z of Object.values(Z))for(const m of z.monstros||[]){const c=R.MONSTROS[m.tipo];if(c&&f(c)&&!l.some(x=>x.m.tipo===m.tipo))l.push({z,m})}return l.sort((a,b)=>R.MONSTROS[a.m.tipo].nivel-R.MONSTROS[b.m.tipo].nivel)};
const alvos=(nv)=>({com:lista(c=>!c.raid&&!c.chefe&&!c.minichefe&&Math.abs(c.nivel-nv)<=(nv>=30?6:3)),mini:lista(c=>c.minichefe&&!c.raid&&c.nivel<=nv+3&&c.nivel>=nv-7),che:lista(c=>c.chefe&&!c.raid&&c.nivel<=nv+3&&c.nivel>=nv-7),raid:lista(c=>c.raid&&c.nivel<=nv+3&&c.nivel>=nv-11)});
const DH=(a,b)=>{const X=a.x-(a.y-(a.y&1))/2,Y=b.x-(b.y-(b.y&1))/2;return Math.max(Math.abs(X-Y),Math.abs(a.y-b.y),Math.abs(X+a.y-Y-b.y))};
const vivo=e=>Object.values(e.atores).filter(a=>a.lado==='monstro'&&a.vida>0),her=e=>Object.values(e.atores).filter(a=>a.lado==='jogador'&&!a.saiu);
const golpe=m=>{const c=R.MONSTROS[m.tipo];return (c.ataque.dano[0]+c.ataque.dano[1])/2*(m.enfurecido?1+(m.furia||0):1)*(m.atrib&&m.atrib.multDano||1)};
const longe=j=>j.classe==='atirador'||j.classe==='tecelao';
const valor=e=>{const j=e.atores.jogador,hs=her(e),ms=vivo(e),grupo=hs.length>1;if(!grupo&&j.vida<=0)return -20;let v=j.energia*(grupo?.0002:.001);const est=[];
 for(const [k,c] of Object.entries(e.chao)){if(c.invocacao&&c.invocacao.lado==='jogador')v+=.03*c.invocacao.turnos;if((c.armadilha||c.mina)&&(c.armadilha||c.mina).lado==='jogador')v+=.04;if(c.estandarte){const [x,y]=k.split(',').map(Number);est.push({x,y,t:c.estandarte.turnos})}
  if(c.fonte||c.santuario){const [x,y]=k.split(',').map(Number);for(const h of hs)if(h.vida>0&&h.x===x&&h.y===y){const f=c.fonte||c.santuario;v+=Math.min(h.vidaMax-h.vida,(f.cura||0)*Math.min(2,f.turnos||1))/h.vidaMax*.9}}
  if(c.muro){const [x,y]=k.split(',').map(Number);for(const m of ms)if(DH(m,{x,y})===1)v+=.02}}
 const am=new Map();for(const h of hs){if(h.vida<=0){v-=2.5;continue}v+=h.vida/h.vidaMax*1.1;am.set(h,0)}
 const prot=hs.find(h=>h.vida>0&&h.buffs&&h.buffs.juramento);
 for(const m of ms){const cf=R.MONSTROS[m.tipo],alc=cf.ataque.alcance[1],an=m.enraizado?0:Math.max(0,m.energiaMax-(m.lentidao||0)-3);
  let al=j;if(grupo){const pr=a=>{const d=DH(m,a);return(a.provocou===e.turno?1000:0)+(a.guardaAtiva?(a.classe==='guardiao'?190:60):0)+(d<=alc+an?45:0)+Math.min(90,Math.sqrt(a.ameaca||0)*4.5)-d*18-(a.invisivel?1500:0)};let bp=-1e9;for(const h of am.keys()){const p=pr(h);if(p>bp){bp=p;al=h}}}
  let g=golpe(m)*(1-(al.atrib.reducao||0))*(1-(m.frio||0)*(R.FRIO_DANO||0));if(m.congelado||m.selado||m.banido)g=0;const d0=DH(m,al);if(d0>alc+an)g=0;else if(longe(al)&&d0>alc)g*=.85;if(al.copias>0)g*=.35;if(m.cego)g*=.8;if(m.meiaForca)g*=.5;if(m.fraco>=e.turno)g*=.8;if(m.vapor>=e.turno)g*=.85;if(al.invisivel)g*=!R.INVIS_CURTA?(alc>1?.15:.7):d0-an>2?.1:.7;if(al.reflexo)v+=.02;
  const b=al.buffs;if(b){if(b.aparar)g*=.6;if(b.espelho)g*=.5;if(b.juramento)g*=.8;if(b.guarda&&m.marca&&d0<=2)g*=.65;if(b.pactoInv)g*=.1}
  if(est.some(s=>DH(s,al)<=(R.RAIO_EST||1)))g*=.85;if((e.chao[al.x+','+al.y]||{}).santuario)g*=.8;
  if(prot&&prot!==al&&DH(prot,al)<=3){am.set(prot,am.get(prot)+g*.32);g*=.6}am.set(al,am.get(al)+g);if(m.golpeAvisado&&!cego)for(const o of am.keys())if(marcada(m,o))am.set(o,am.get(o)+(cf.especial.dano[0]+cf.especial.dano[1])/2*(m.enfurecido?1+(m.furia||0):1)*(m.atrib&&m.atrib.multDano||1)*(1-(o.atrib.reducao||0)));if(grupo&&cf.raid&&R.K&&R.K.RAID_ONDA&&!((m.recargas||{}).especial>1))for(const o of am.keys())if(o!==al&&DH(o,al)<=2)am.set(o,am.get(o)+golpe(m)*(1-(o.atrib.reducao||0))*R.K.RAID_ONDA*(m.meiaForca?.5:1)*(1-(m.frio||0)*.1)*(d0>alc+an?0:1));
  let d=0;const s=m.sangramento;if(s)d+=s.dano*(s.pilhas||1)*s.turnos;if(m.queimadura)d+=m.queimadura.dano*m.queimadura.turnos;if(m.veneno)d+=m.veneno*(m.venenoDano||2)*(R.VENENO_FICA?2.2:1+m.veneno*.25);if(m.brasas)d+=m.brasas*(m.brasaDano||12)*(R.BRASA_QUEIMA?.45:.16);
  const c=e.chao[m.x+','+m.y];if(c?.chamas)d+=c.chamas.dano*1.3;v-=.45+1.1*Math.max(0,m.vida-d*.8)/m.vidaMax*Math.min(grupo?6:2.5,m.vidaMax/(R._ref||(R._ref=m.vidaMax)))*(grupo?12:1.2);
  if(m.marca)v+=.07;if(m.corrosao)v+=.03*m.corrosao.pilhas;if(m.frio)v+=.02*m.frio;v-=Math.max(0,DH(m,j)-(longe(j)?3:1))*.004}
 if(j.criaturas)v+=j.criaturas.length*.05;v+=Math.min(.5,j.proximoBonus||0)*(grupo?.01:.02);
 for(const [h,a] of am){const esc=Math.min(h.escudo*(h.guardaAtiva?1.15:1),a),r=(a-esc)/h.vidaMax;v-=Math.max(0,r)*1.1;if(h.vida<(a-esc)*1.15)v-=.8;v+=Math.min(h.vidaMax-h.vida,(h.regen||[]).reduce((s,r)=>s+r.valor*r.turnos,0))/h.vidaMax*.6;if(h.buffs)for(const b in h.buffs)v+=.025*Math.min(3,h.buffs[b])}
 for(const s of est)for(const h of am.keys())if(DH(s,h)<=(R.RAIO_EST||1))v+=.02*s.t;
 return v};
const marcada=(m,c)=>!!m.golpeAvisado&&m.golpeAvisado.casas.some(q=>q.x===c.x&&q.y===c.y);
const uso={};
// desvio do jogador simulado: IGNORA=1 nunca desvia; ERRO=0.33 deixa de ver o aviso em um turno a cada três
let cego=!!process.env.IGNORA,chanceErro=Number(process.env.ERRO)||0,er=11;const rerr=()=>((er=Math.imul(er,1664525)+1013904223>>>0)/4294967296);
const perfil=(nome)=>{cego=nome==='ignora';chanceErro=nome==='erra'?1/3:0};
function agir(e,nome,conta){if(chanceErro)cego=rerr()<chanceErro;let mv=0,df=0;
 const M0=c=>vivo(e).some(m=>marcada(m,c)),j0=e.atores.jogador;const saida=()=>{const j=e.atores.jogador;if(cego||!M0(j))return 0;let c=99;for(const [k,v] of R.alcancaveis(e,j)){const [x,y]=k.split(',').map(Number);if(v<c&&!M0({x,y}))c=v}return c===99?0:c};
 // corpo a corpo já colado bate primeiro e guarda energia para sair; os outros saem antes
 if(!cego&&j0.vida>0&&M0(j0)&&(longe(j0)||!vivo(e).some(a=>DH(a,j0)<=1))){const a0=vivo(e).sort((a,b)=>DH(a,j0)-DH(b,j0))[0],id=longe(j0)?3:1,cu=c=>DH(c,j0)+Math.abs(DH(c,a0)-id)*1.2;const l=[...R.alcancaveis(e,j0).keys()].map(k=>{const [x,y]=k.split(',').map(Number);return{x,y}}).filter(c=>!M0(c)).sort((a,b)=>cu(a)-cu(b));if(l[0])R.mover(e,'jogador',l[0])}
 for(let k=0;k<14&&!e.fim;k++){const j=e.atores.jogador;if(j.vida<=0)break;const g=sd;let best=valor(e)+.002,ac=null;const testa=(f,a)=>{const c=cl(e);sd=g;const r=f(c);if(!r||r.erro)return;const v=valor(c)+(c.fim==='vitoria'?5:0);if(v>best){best=v;ac=a}};
  const alv=vivo(e).sort((a,b)=>DH(a,j)-DH(b,j))[0];if(!alv)break;const lg=longe(j),rs=saida();
  for(const h of j.habilidades){const D=H[h];if(j.energia<D.custo+rs||j.recargas[h]>0)continue;let al=R.areaHabilidade(e,j,h).alvos;if(D.alvo==='casa')al=D.fonte||D.estandarte?al.sort((a,b)=>her(e).reduce((s,p)=>s+DH(a,p)-DH(b,p),0)).slice(0,3):al.sort((a,b)=>DH(a,alv)-DH(b,alv)).filter((_,i,a)=>i<2||i===a.length-1);if(D.alvo==='zona'){const ms=vivo(e);al=al.filter(a=>ms.some(m=>DH(a,m)<=1)).slice(0,6)}for(const a of al)testa(c=>R.usarHabilidade(c,'jogador',h,a,rnd),['h',h,a])}
  if(!df)testa(c=>R.usarDefesa(c,'jogador'),['d']);
  sd=g;if(ac){const d0=e.stats.danoCausado,v0=j.vida;if(ac[0]==='d'){R.usarDefesa(e,'jogador');df=1}else{if(conta){const n=nome+ac[1];uso[n]=(uso[n]||0)+1}R.usarHabilidade(e,'jogador',ac[1],ac[2],rnd)}j.ameaca=(j.ameaca||0)+Math.max(0,e.stats.danoCausado-d0)+Math.max(0,j.vida-v0)*.5;continue}
  // golpe avisado: sai da área marcada antes de passar a vez
  const mk=c=>vivo(e).some(m=>marcada(m,c));if(!cego&&mk(j)){const l=[...R.alcancaveis(e,j).keys()].map(k=>{const [x,y]=k.split(',').map(Number);return{x,y}}).filter(c=>!mk(c)).sort((a,b)=>DH(a,j)-DH(b,j));if(l[0]&&!R.mover(e,'jogador',l[0]).erro)continue}
  if(mv<2){const ks=[...R.alcancaveis(e,j).keys()].map(k=>{const [x,y]=k.split(',').map(Number);return{x,y}}).filter(c=>cego||!mk(c));const id=lg?3:1,cu=c=>Math.abs(DH(c,alv)-id);ks.sort((a,b)=>cu(a)-cu(b));mv++;if(ks[0]&&cu(ks[0])<cu(j)&&!R.mover(e,'jogador',ks[0]).erro)continue}break}}
const fimDe=(e,hs0)=>{const m=vivo(e),tot=Object.values(e.atores).filter(a=>a.lado==='monstro');return{v:e.fim==='vitoria'?1:0,hp:her(e).reduce((s,a)=>s+Math.max(0,a.vida)/a.vidaMax,0)/hs0,d:1-m.reduce((s,a)=>s+a.vida,0)/tot.reduce((s,a)=>s+a.vidaMax,0)}};
function joga(p,l,tipos,s,conta,lim){sd=s;R._ref=0;const e=R.criarCombate(l.z.mapa,l.m,p,tipos,s,null,1),c0=R.MONSTROS[tipos[0]],max=lim||(c0.chefe||c0.minichefe||c0.raid?60:30);let t=0;for(;t<max&&!e.fim;t++){agir(e,'',conta);if(e.fim)break;R.passarTurno(e);if(!e.fim)R.turnoMonstro(e,rnd);if(!e.fim)R.passarTurno(e)}return{t:t+1,...fimDe(e,1)}}
// grupo: mesma ordem de vez, ameaça e troca de herói do servidor
function jogaGrupo(ps,l,tipos,s,conta,max=45){sd=s;R._ref=0;let e;ps.forEach((p,i)=>{const x=R.criarCombate(l.z.mapa,l.m,p,tipos,s,null,ps.length),j=x.atores.jogador;j.uid='h'+i;if(!i)e=x;else{j.id=j.uid;j.x=3;j.y=Math.max(0,Math.min(e.casas.length-1,e.atores.jogador.y+[0,-1,1,-2][i]));e.casas[j.y][j.x]=0;e.casas[j.y][4]=0;e.atores[j.id]=j}});
 const ativa=id=>{const a=e.atores.jogador;if(a.uid===id)return;const n=e.atores[id];a.id=a.uid;e.atores[a.id]=a;delete e.atores[id];n.id='jogador';e.atores.jogador=n};
 const vs=()=>ps.map((_,i)=>'h'+i).filter(id=>Object.values(e.atores).some(a=>a.uid===id&&a.vida>0));let t=0;
 for(;t<max&&!e.fim;t++){for(const id of vs()){if(e.fim||!vs().includes(id))continue;ativa(id);agir(e,ps[+id[1]].classe+':',conta);if(e.fim)break;const ult=!vs().some(o=>o>id);R.passarTurno(e,!ult)}
  if(e.fim||!vs().length)break;ativa(vs()[0]);R.turnoMonstro(e,rnd);for(const a of her(e))a.ameaca=Math.round((a.ameaca||0)*.6);if(e.fim||!vs().length)break;R.passarTurno(e)}
 return{t:t+1,...fimDe(e,ps.length)}}
const soma=(rs)=>{const a={n:rs.length,v:0,t:0,hp:0,d:0};for(const r of rs)for(const k of ['v','t','hp','d'])a[k]+=r[k]/rs.length;return a};
const serie=(p,L,n,ini,conta,dup)=>{const rs=[];if(L.length)for(let i=ini;i<ini+n;i++){const l=L[i%L.length];rs.push(joga(p,l,dup&&i%3===2?[l.m.tipo,l.m.tipo]:[l.m.tipo],1000+i*7,conta))}return soma(rs)};
return{perfil,R,Z,H,rq,mist,alvos,joga,jogaGrupo,serie,soma,uso,heroi:(c,nv,m,r)=>heroi(R,c,nv,m,r)}};
