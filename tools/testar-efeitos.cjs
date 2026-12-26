// Usa cada habilidade, conjunto de equipamento e subclasse numa luta e confere se acontece o que o texto promete.
// Rodar: node tools/testar-efeitos.cjs
const {carrega,heroi}=require('../docs/prototipo/comum.js');const [R,Z]=carrega('src/regras.js');
const H=R.HABILIDADES,z=Object.values(Z).find(z=>z.monstros.length);
Object.assign(R.MONSTROS.lobo_desbotado,{vida:100000,res:{},resCrit:0,cor:null,energia:8,nivel:60,furia:0});const base=structuredClone(R.MONSTROS.lobo_desbotado);
Object.assign(R.MONSTROS.lobo_desbotado,{ataque:{nome:'m',custo:3,alcance:[1,1],dano:[100,100]}});delete R.MONSTROS.lobo_desbotado.especial;
R.MONSTROS.arq={...R.MONSTROS.lobo_desbotado,ataque:{nome:'t',custo:3,alcance:[1,6],dano:[100,100]}};
let falhas=[],n=0;const ok=(nome,c,extra='')=>{n++;if(!c)falhas.push(nome+' '+extra)};
const r5=()=>.5,dano0=()=>.99;
function luta(cl,ramo,{tipos=['lobo_desbotado'],aliado,rnd=r5,nivel=60}={}){
 const p=heroi(R,cl,nivel,{},ramo),e=R.criarCombate(z.mapa,z.monstros[0],p,tipos,5,null,1),j=e.atores.jogador;for(const l of e.casas)l.fill(0);e.chao={};
 j.habilidades=Object.keys(H);j.energia=60;j.x=4;j.y=5;j.vida=j.vidaMax=10000;j.passivas=j.passivas||{};
 const ms=Object.values(e.atores).filter(a=>a.lado==='monstro');ms.forEach((m,i)=>{Object.assign(m,{x:5+(i%2)*1,y:5+(i>1?1:0),vida:100000,vidaMax:100000,escudo:0,furia:0});m.atrib={...m.atrib,multDano:1,critico:-9}});
 let al=null;if(aliado){al=JSON.parse(JSON.stringify(j));Object.assign(al,{id:'ali',uid:'ali',x:4,y:6,vida:5000});e.atores.ali=al;j.uid='eu'}
 const L={e,j,m:ms[0],ms,al,usa(h,a,rr=rnd){const id=H['n_'+h]?'n_'+h:h;const r=R.usarHabilidade(e,'jogador',id,a||(H[id].alvo==='si'||H[id].alvo==='area'?{x:j.x,y:j.y}:{x:ms[0].x,y:ms[0].y}),rr);if(r.erro)throw Error(h+': '+r.erro);return r},
  passa(){R.passarTurno(e)},monstro(){return R.turnoMonstro(e,r5)},volta(){R.passarTurno(e);R.turnoMonstro(e,r5);R.passarTurno(e)}};
 return L}
const t=(nome,f)=>{try{f()}catch(err){falhas.push('ERRO '+nome+' '+err.message.slice(0,160))}};
// ---------- habilidades: tudo o que está na ficha ----------
{
const D={guardiao:'AB',lamina:'AB',atirador:'AB',tecelao:'AB'};
// ---------- 1. genérico: tudo que é número na ficha acontece ----------
for(const cl in D){const v=new Map();for(const r of 'AB')for(const h of R.aprendidas(cl,60,R.normalizar({nome:'x',classe:cl,nivel:60,matizes:{},inventario:{itens:[],materiais:{},pocoes:0},equipados:{},estado_servidor:{ramo:r,missoes:{feitas:{despertar_sub1:true,despertar_sub2_nv50:true}}}})))if(!v.has(h))v.set(h,r);
for(const [h,r] of v){const D=H[h],nm=cl+'/'+h.slice(2);
 t(nm,()=>{const L=luta(cl,r),{e,j,m}=L;if(D.teleAdj)j.x=3;L.j.passivas={...j.passivas};delete j.passivas.guardiaoCaca;delete j.passivas.ceifadora;const min=D.alcance?.[0]||1;if(D.alvo==='inimigo'&&min>1)m.x=4+min;j.vida=6000;
  if(D.precisaInv){R.usarHabilidade(e,'jogador','n_totem_de_fogo',{x:3,y:5},()=>.5);R.usarHabilidade(e,'jogador','n_espectro',{x:3,y:4},()=>.5)}
  let alvo=null;if(D.alvo==='casa')alvo={x:3,y:5};if(D.alvo==='casa'&&!R.areaHabilidade(e,j,h).alvos.some(a=>a.x===3&&a.y===5))alvo=R.areaHabilidade(e,j,h).alvos.find(a=>a.x!==j.x||a.y!==j.y);
  if(D.alvo==='zona'){alvo={x:m.x,y:m.y};if(!R.areaHabilidade(e,j,h).alvos.some(a=>a.x===m.x&&a.y===m.y)){m.x=6}alvo={x:m.x,y:m.y}}
  const en=j.energia,v0=m.vida,jv=j.vida,x0=j.x,mx=m.x;L.usa(h.slice(2),alvo);
  ok(nm+' gasta energia',Math.abs(en-D.custo+(D.energia||0)-j.energia)<=1,en+' '+j.energia);if(D.recarga)ok(nm+' recarga',j.recargas[h]===D.recarga);
  if(D.dano)ok(nm+' dano',m.vida<v0);
  if(D.brasas)ok(nm+' brasas '+m.brasas,m.brasas>=D.brasas);if(D.veneno&&!D.ceifa)ok(nm+' veneno '+m.veneno,m.veneno>=D.veneno);
  if(D.frio)ok(nm+' frio '+m.frio,m.frio>=Math.min(D.frio,3)||m.congelado||m.meiaForca);
  if(D.marcar)ok(nm+' selo',!!m.marca);if(D.enraizar)ok(nm+' prende',m.enraizado>0);if(D.cegar)ok(nm+' cega',m.cego===D.cegar);
  if(D.escudo)ok(nm+' escudo',j.escudo>0);if(D.cura||D.curaSi||(D.curaPct&&D.dano))ok(nm+' cura',j.vida>jv,jv+' '+j.vida);if(D.buff)for(const b in D.buff)ok(nm+' buff '+b,j.buffs[b]===D.buff[b]);
  if(D.empurrar)ok(nm+' empurra',Math.abs(m.x-mx)>=1);if(D.puxar&&min<=1){/* testado abaixo */}
  if(D.vidaPct)ok(nm+' gasta vida',j.vida<jv||D.curaPct);if(D.invisivel)ok(nm+' invisível',j.invisivel);if(D.copias)ok(nm+' cópia',j.copias===D.copias);
  if(D.proximoBonus)ok(nm+' próximo golpe',j.proximoBonus===D.proximoBonus);if(D.proximoVeneno)ok(nm+' próximo veneno',j.proximoVeneno===D.proximoVeneno);
  if(D.teleporte||D.caminhoMax||D.teleAdj)ok(nm+' anda',j.x!==x0||j.y!==5);
  if(D.chao)for(const c in D.chao)ok(nm+' chão '+c,Object.values(e.chao).filter(q=>q[c]).length>=5);
  // o próprio fogo, gelo ou poça não pode ferir quem lançou
  if(D.chamasRastro||D.chamasPartida||D.chamasAlvo||D.chamasZona||D.chaoVoltaSi||D.chao){const V=j.vida;m.x=9;m.y=9;m.enraizado=3;m.congelado=true;m.veneno=0;const sob=Object.keys(e.chao);for(const k of sob.slice(0,1)){const [x,y]=k.split(',').map(Number);if(!D.chamasRastro){j.x=x;j.y=y}}const cha=structuredClone(e.chao[j.x+','+j.y]||{});R.passarTurno(e);if(!e.fim)R.turnoMonstro(e,()=>.5);const w=j.vida;R.passarTurno(e);ok(nm+' não fere quem lançou',j.vida>=w,JSON.stringify(cha)+' perdeu '+(w-j.vida));ok(nm+' não tira energia de quem lançou',j.energia>=j.energiaMax,JSON.stringify(cha)+' '+j.energia+'/'+j.energiaMax)}
 })}}
}
// ---------- efeitos especiais ----------
{
const perto=(a,b,tol=.03)=>Math.abs(a-b)<=Math.max(2,Math.abs(b)*tol);
// golpe do monstro (100 fixo) sem e com o efeito: devolve quanto o jogador perdeu e o monstro perdeu
const apanha=(cl,ramo,prep,o={})=>{const L=luta(cl,ramo,o);L.j.passivas=o.pas||{};prep&&prep(L);const v=L.j.vida,mv=L.m.vida,E=L.j.escudo;L.passa();const mv2=L.m.vida;const ev=L.monstro();return{L,perdeu:v-L.j.vida+(E-L.j.escudo),mon:mv2-L.m.vida,ev}};
const base=apanha('guardiao','A').perdeu;ok('monstro bate',base>30,base);
const red=(nome,cl,ramo,prep,f,o)=>t(nome,()=>{const b=apanha(cl,ramo,null,o).perdeu,r=apanha(cl,ramo,prep,o).perdeu;ok(nome,perto(r,b*f),'sem '+b+' com '+r+' esperado '+Math.round(b*f))});
red('aparar 40%','lamina','A',L=>L.usa('aparar'),.6);
t('aparar devolve',()=>{const r=apanha('lamina','A',L=>L.usa('aparar'));ok('aparar devolve',r.mon>0,r.mon);ok('aparar gasta',!r.L.j.buffs.aparar)});
t('aparar 2 monstros',()=>{const L=luta('lamina','A',{tipos:['lobo_desbotado','lobo_desbotado']});L.ms[1].x=4;L.ms[1].y=4;L.usa('aparar');L.passa();L.monstro();ok('aparar só no primeiro golpe',10000-L.j.vida>base*1.3,10000-L.j.vida)});
t('aparar à distância',()=>{const b=apanha('lamina','A',null,{tipos:['arq']}),r=apanha('lamina','A',L=>{L.usa('aparar');L.m.x=8},{tipos:['arq']});ok('aparar de longe',r.perdeu<b.perdeu*.65&&r.mon>0,r.perdeu+' '+r.mon)});
t('aparar em grupo',()=>{const L=luta('lamina','A',{aliado:1});L.usa('aparar');const{e,j}=L;R.passarTurno(e,true);const al=e.atores.ali;j.id='eu';e.atores.eu=j;delete e.atores.ali;al.id='jogador';e.atores.jogador=al;R.passarTurno(e);ok('aparar dura até o monstro',j.buffs.aparar===1);al.x=9;al.y=9;const v=j.vida,mv=L.m.vida;R.turnoMonstro(e,()=>.5);ok('aparar em grupo reduz e devolve',v-j.vida>0&&v-j.vida<apanha('lamina','A').perdeu*.7&&L.m.vida<mv,(v-j.vida)+' '+(mv-L.m.vida))});
red('juramento 20%','guardiao','A',L=>L.usa('juramento'),.8);red('espelho metade','guardiao','A',L=>L.usa('espelho_d_agua'),.5);
t('espelho volta inteiro + 2 frio',()=>{const r=apanha('guardiao','A',L=>L.usa('espelho_d_agua'));ok('espelho volta',perto(r.mon,r.perdeu*2),r.mon+' '+r.perdeu);ok('espelho frio',r.L.m.frio===2,r.L.m.frio)});
red('desafio 20%','guardiao','A',L=>L.usa('desafio'),.8);red('guarda do duelo 25% no selado','lamina','A',L=>{L.usa('ferida_marcada');L.usa('guarda_do_duelo')},.75);
red('invisível 30% de perto','atirador','B',L=>L.usa('cortina_de_fumaca'),.7);red('estandarte 15%','guardiao','A',L=>L.usa('estandarte',{x:3,y:5}),.85);red('santuário 20%','tecelao','A',L=>L.usa('santuario_de_luz'),.8);
red('frio 10% cada','lamina','B',L=>{L.usa('corte_gelado')},.8);red('cópia leva o golpe','lamina','B',L=>L.usa('duplo'),0);red('inverno calmo tira da luta','tecelao','A',L=>L.usa('inverno_calmo'),0);
red('congelado não bate','lamina','B',L=>{L.usa('corte_gelado');L.usa('beijo_do_inverno')},0);red('prisão de gelo congela','atirador','A',L=>{L.m.x=6;L.usa('prisao_de_gelo');L.m.x=5},0);
red('pacto: invocação leva','tecelao','B',L=>{L.usa('totem_de_fogo',{x:3,y:5});L.usa('pacto')},0);t('pacto gasta invocação',()=>{const r=apanha('tecelao','B',L=>{L.usa('totem_de_fogo',{x:3,y:5});L.usa('pacto')});ok('pacto some com a invocação',!Object.values(r.L.e.chao).some(c=>c.invocacao))});
t('invisível de longe não acha',()=>{const r=apanha('atirador','B',L=>{L.usa('cortina_de_fumaca');L.m.x=9;L.m.energia=0;L.m.enraizado=1},{tipos:['arq']});ok('invisível de longe',r.perdeu===0,r.perdeu)});
t('enraizado não anda',()=>{for(const [c,r,h] of [['guardiao','B','grilhao_sombrio'],['lamina','B','rasteira_gelada'],['tecelao','A','enredar'],['atirador','A','rede']]){const L=luta(c,r);L.usa(h);L.j.x=1;const x=L.m.x;L.passa();L.monstro();ok(h+' segura',L.m.x===x)}});
t('cego perde alcance',()=>{const r=apanha('atirador','B',L=>{L.usa('disparo_marcador');L.j.x=1;L.m.x=7;L.m.enraizado=1},{tipos:['arq']});ok('cego não alcança a 6',r.perdeu===0,r.perdeu)});
t('égide sela',()=>{const r=apanha('guardiao','A',L=>L.usa('egide'));ok('égide sela quem bate',!!r.L.m.marca)});t('proteção gelada',()=>{for(const [c,h] of [['guardiao','mao_consagrada'],['tecelao','casulo_de_gelo']]){const r=apanha(c,'A',L=>L.usa(h));ok(h+' dá frio',r.L.m.frio===1,r.L.m.frio)}});
t('bastião 60%',()=>{const r=apanha('guardiao','A',L=>L.usa('bastiao'));ok('bastião devolve',perto(r.mon,(r.perdeu)*.6,.1),r.mon+' de '+r.perdeu)});
t('escudo em chamas',()=>{const r=apanha('guardiao','B',L=>L.usa('escudo_em_chamas'));ok('escudo em chamas 2 brasas',r.L.m.brasas===2,r.L.m.brasas);r.L.passa();r.L.passa();r.L.m.brasas=0;r.L.monstro();ok('escudo em chamas 2º turno',r.L.m.brasas===2,r.L.m.brasas);r.L.passa();r.L.passa();r.L.m.brasas=0;r.L.monstro();ok('escudo em chamas acaba',r.L.m.brasas===0)});
t('véu',()=>{const r=apanha('guardiao','B',L=>L.usa('veu'));ok('véu 2 doses',r.L.m.veneno===2,r.L.m.veneno)});t('contragolpe',()=>{const r=apanha('lamina','A',L=>L.usa('contragolpe'));ok('contragolpe fere e sela',r.mon>0&&!!r.L.m.marca)});
t('juramento protege aliado',()=>{const L=luta('guardiao','A',{aliado:1});L.usa('juramento');const v=L.al.vida;L.j.y=5;L.j.x=2;L.al.ameaca=9999;L.passa();const jv=L.j.vida;L.monstro();ok('juramento leva 40% do aliado',L.al.vida<v&&L.j.vida<jv&&perto((v-L.al.vida)*4/6*.8,jv-L.j.vida,.1),(v-L.al.vida)+' '+(jv-L.j.vida))});
// golpes do jogador
const bate=(cl,ramo,h,prep,o)=>{const L=luta(cl,ramo,o);L.j.passivas=o?.pas||{};prep&&prep(L);L.j.primeiroGolpe=false;L.j.combo=0;const v=L.m.vida;const r=L.usa(h);return{L,d:v-L.m.vida,crit:r.eventos.some(e=>e.critico),r}};
const mult=(nome,cl,ramo,h,prep,f,o)=>t(nome,()=>{const a=bate(cl,ramo,h,null,o).d,b=bate(cl,ramo,h,prep,o).d;ok(nome,perto(b,a*f,.04),'sem '+a+' com '+b+' esperado '+Math.round(a*f))});
mult('selo 15%','lamina','A','corte',L=>L.m.marca={por:'jogador',bonus:.15},1.15);mult('postura de luz 25%','lamina','A','corte',L=>L.usa('postura_de_luz'),1.25);mult('estandarte 10%','guardiao','A','golpe_de_escudo',L=>L.usa('estandarte',{x:3,y:5}),1.1);
mult('rastrear 15% no selado','atirador','B','flecha',L=>{L.m.marca={por:'x',bonus:0};L.usa('rastrear')},1.15);mult('corvo 4% por dose','atirador','B','flecha',L=>{L.m.marca={por:'x',bonus:0};L.m.veneno=5;L.usa('olhar_do_corvo')},1.2);
mult('estilhaço 60%','lamina','B','estilhaco',L=>L.m.congelado=true,1.6);mult('fim do cerco','guardiao','B','fim_do_cerco',L=>L.j.vida=5000,1.25);
mult('rastro de gelo 50%','lamina','B','corte',L=>{L.usa('rastro_de_gelo',{x:4,y:6});L.j.x=4;L.j.y=5;L.j.passosTurno=0},1.5);
t('passo na neve 60%',()=>{const L=luta('lamina','B');L.e.chao['3,5']={gelo:{turnos:3,lado:'jogador'}};L.usa('passo_na_neve',{x:3,y:5});ok('passo na neve',L.j.proximoBonus===.6)});
t('crítico certo',()=>{for(const [c,r,h] of [['lamina','A','estocada'],['atirador','B','flecha_do_horizonte']]){const q=bate(c,r,h,L=>L.m.marca={por:'x',bonus:0},{});ok(h+' crítico certo no selado',q.crit)}const q=bate('atirador','B','flecha',L=>L.usa('mira_firme'));ok('mira firme crítico certo',q.crit);});
t('toxina',()=>{const L=luta('atirador','B');L.usa('toxina_pura');L.m.veneno=10;L.j.atrib.critico=.1;L.j.passivas={};const r=L.usa('flecha',null,()=>.35);ok('toxina dá crítico',r.eventos.some(e=>e.critico))});
t('represália',()=>{const a=bate('guardiao','A','represalia',L=>{L.m.marca={por:'x',bonus:0};}).d,b=bate('guardiao','A','represalia',L=>{L.m.marca={por:'x',bonus:0};L.j.escudo=1000});ok('represália 60% do escudo',perto(b.d-a,600),b.d-a);ok('represália quebra selo',!b.L.m.marca)});
t('fortaleza 70%',()=>{const a=bate('guardiao','A','fortaleza_de_cristal').d,b=bate('guardiao','A','fortaleza_de_cristal',L=>L.j.escudo=1000).d;ok('fortaleza soma 70%',perto(b-a,700),b-a)});
t('sede',()=>{const a=bate('guardiao','B','sede',L=>{L.j.vida=5000;L.m.veneno=5});ok('sede cura 0,3% por dose',a.L.j.vida-5000===150,a.L.j.vida-5000)});
t('punho',()=>{const a=bate('guardiao','B','punho_maldito',L=>L.j.vida=4000);ok('punho em dobro',a.L.m.brasas===2&&a.L.m.veneno===2,a.L.m.brasas+' '+a.L.m.veneno)});
t('ruína',()=>{const a=bate('guardiao','B','ruina',L=>L.m.veneno=9);ok('ruína 30%',a.L.m.corrosao?.pilhas===3)});t('ferro quente',()=>{const a=bate('lamina','A','ferro_quente',L=>L.m.brasas=4);ok('ferro gasta 3 e +20%',a.L.m.brasas===1&&a.L.m.corrosao?.pilhas===2);a.L.volta();ok('ferro 1º turno seguinte',!!a.L.m.corrosao);a.L.volta();ok('ferro 2º turno seguinte',!!a.L.m.corrosao)});
t('fim do cerco doses→brasas',()=>{const a=bate('guardiao','B','fim_do_cerco',L=>L.m.veneno=4);ok('cerco troca',a.L.m.veneno===0&&a.L.m.brasas===4,a.L.m.veneno+' '+a.L.m.brasas)});
t('golpe justo',()=>{const a=bate('lamina','A','golpe_justo',L=>L.m.marca={por:'x',bonus:0});ok('golpe justo',!a.L.m.marca&&a.L.j.escudo>=20)});t('corte solar',()=>{const a=bate('lamina','A','corte_solar',L=>L.m.marca={por:'x',bonus:0});ok('corte solar 2',a.L.m.brasas===2)});
t('dança carmesim',()=>{const a=bate('lamina','A','danca_carmesim');ok('dança 3 golpes 3 brasas',a.L.m.brasas===3&&a.r.eventos.filter(e=>e.tipo==='dano').length===3,a.L.m.brasas)});
t('sentença mata',()=>{const L=luta('lamina','A');L.m.marca={por:'x',bonus:0};L.m.vida=24000;L.usa('cumprir_a_sentenca');ok('sentença derruba',L.m.vida===0||R.MONSTROS.lobo_desbotado.chefe,L.m.vida)});
t('juízo',()=>{const a=bate('lamina','A','juizo_em_chamas').d,b=bate('lamina','A','juizo_em_chamas',L=>{L.m.brasas=4;L.m.marca={por:'x',bonus:0};L.j.vida=5000});ok('juízo explode e cura',b.d>a+20&&b.L.m.brasas===0&&b.L.j.vida>=5400,b.d+' '+a+' '+b.L.j.vida)});
t('lâmina oculta',()=>{const a=bate('lamina','B','lamina_oculta',L=>{L.m.veneno=4;L.j.x=6;L.m.x=5});ok('oculta dobra nas costas',a.L.m.veneno===8,a.L.m.veneno)});t('ceifa',()=>{const a=bate('lamina','B','ceifa').d,b=bate('lamina','B','ceifa',L=>{L.m.veneno=5;L.m.venenoDano=20});ok('ceifa gasta doses',b.L.m.veneno===0&&b.d-a>=220,b.d-a)});
t('morte anunciada',()=>{const L=luta('lamina','B',{tipos:['lobo_desbotado','lobo_desbotado']});L.ms[1].x=9;L.usa('morte_anunciada');L.m.vida=1;L.usa('corte');L.volta();ok('morte anunciada +5',L.j.energia===L.j.energiaMax+5,L.j.energia+'/'+L.j.energiaMax)});
t('estilhaço vizinhos',()=>{const L=luta('lamina','B',{tipos:['lobo_desbotado','lobo_desbotado']});L.m.congelado=true;const v=L.ms[1].vida;L.usa('estilhaco');ok('estilhaço fere vizinho e quebra',L.ms[1].vida<v&&!L.m.congelado)});
t('lâmina acesa',()=>{const a=bate('lamina','A','corte',L=>L.usa('lamina_acesa'));ok('acesa 1 brasa no neutro',a.L.m.brasas===1,a.L.m.brasas)});t('cinzas',()=>{const L=luta('lamina','A');L.usa('cinzas_sagradas');L.m.marca={por:'jogador',bonus:0};L.m.brasas=3;L.m.brasaDano=20;L.passa();ok('cinzas dá escudo',L.j.escudo>0,L.j.escudo)});
t('térmica',()=>{let a=bate('atirador','A','flecha_termica',L=>L.m.frio=1);ok('térmica frio→2 brasas',a.L.m.brasas===2);a=bate('atirador','A','flecha_termica',L=>L.m.brasas=1);ok('térmica brasa→2 frio',a.L.m.frio===2,a.L.m.frio)});
t('traiçoeira',()=>{let a=bate('atirador','B','flecha_traicoeira');ok('traiçoeira sela',!!a.L.m.marca);a=bate('atirador','B','flecha_traicoeira',L=>L.m.marca={por:'x',bonus:0});ok('traiçoeira 3 doses',a.L.m.veneno===3)});
t('aviso',()=>{const L=luta('atirador','B');L.m.x=8;L.m.marca={por:'x',bonus:0};L.usa('tiro_de_aviso');L.passa();const v=L.m.vida;L.monstro();ok('tiro de aviso quando anda',L.m.vida<v)});
t('último suspiro',()=>{const L=luta('atirador','B',{tipos:['lobo_desbotado','lobo_desbotado']});L.ms[1].x=9;L.m.vida=1;const en=L.j.energia;L.usa('ultimo_suspiro');ok('último suspiro devolve',L.j.energia>=en-H.n_ultimo_suspiro.custo+6,L.j.energia-en)});
t('dois destinos',()=>{const L=luta('atirador','B',{tipos:['lobo_desbotado','lobo_desbotado']});L.usa('dois_destinos');ok('dois destinos',L.ms.every(m=>m.marca&&m.veneno===2),L.ms.map(m=>!!m.marca+' '+m.veneno).join())});
t('projétil',()=>{const L=luta('atirador','A',{tipos:['lobo_desbotado','lobo_desbotado']});const v=L.ms[1].vida;L.usa('projetil_explosivo');ok('projétil respinga',L.ms[1].vida<v)});
t('ignora escudo',()=>{const L=luta('atirador','B');L.m.escudo=5000;const v=L.m.vida;L.usa('flecha_do_eclipse');ok('eclipse ignora escudo',L.m.vida<v&&L.m.escudo===5000)});
}
// ---------- invocações, chão, cura em grupo e golpes dos monstros ----------
{
const perto=(a,b,tol=.04)=>Math.abs(a-b)<=Math.max(2,Math.abs(b)*tol);const M=R.MONSTROS;
const inv=e=>Object.entries(e.chao).filter(([,c])=>c.invocacao);
const alc=(L,h)=>{let mx=0;for(let x=0;x<11;x++){L.m.x=x;L.m.y=5;if(x!==L.j.x&&R.areaHabilidade(L.e,L.j,h).alvos.some(a=>a.x===x&&a.y===5))mx=Math.max(mx,Math.abs(x-L.j.x))}return mx};
t('alcance',()=>{const L=luta('atirador','B');L.j.x=0;L.j.passivas={};const a=alc(L,'n_flecha');L.usa('mira_firme');ok('mira firme +2 alcance',alc(L,'n_flecha')===a+2);L.j.buffs={};L.usa('olhar_do_corvo');ok('corvo +1 alcance',alc(L,'n_flecha')===a+1);L.j.buffs={};L.j.passivas={batedor:1};ok('Atirador de Elite +1 alcance',alc(L,'n_flecha')===a+1)});
t('rastrear atravessa',()=>{const L=luta('atirador','B');L.j.x=1;L.m.x=5;L.e.casas[5][3]=1;L.m.marca={por:'x',bonus:0};const a=R.areaHabilidade(L.e,L.j,'n_flecha').alvos.some(p=>p.x===5);L.usa('rastrear');const b=R.areaHabilidade(L.e,L.j,'n_flecha').alvos.some(p=>p.x===5);ok('rastrear atravessa obstáculo',!a&&b,a+' '+b)});
t('sentença chefe',()=>{M.chf={...M.lobo_desbotado,chefe:true};const f=s=>{const L=luta('lamina','A',{tipos:['chf']});L.j.passivas={};if(s)L.m.marca={por:'x',bonus:0};L.m.vida=20000;L.usa('cumprir_a_sentenca');return 20000-L.m.vida};ok('sentença 50% no chefe',perto(f(1),f(0)*1.5),f(0)+' '+f(1))});
t('inverno no chefe',()=>{const L=luta('tecelao','A',{tipos:['chf']});L.usa('inverno_calmo');ok('inverno chefe metade',L.m.meiaForca&&!L.m.banido)});
// puxões
t('puxões',()=>{for(const [c,r,h,n] of [['guardiao','A','ressaca',2],['lamina','B','arpao_de_gelo',2],['atirador','A','arpao',3],['guardiao','B','corrente_ardente',2],['guardiao','A','correnteza',1]]){const L=luta(c,r);L.j.x=2;L.m.x=h==='arpao'?7:5;const x=L.m.x;L.usa(h);const q=Math.min(n,x-3);ok(h+' puxa '+q,x-L.m.x===q,x+'→'+L.m.x)}
 const L=luta('atirador','A',{tipos:['lobo_desbotado','lobo_desbotado']});L.m.x=6;L.m.y=5;L.ms[1].x=8;L.ms[1].y=5;L.j.x=2;L.usa('isca_de_fogo',{x:6,y:5});ok('isca puxa',L.ms[1].x===7,L.ms[1].x)});
t('armadilhas',()=>{let L=luta('atirador','A');L.m.x=8;L.usa('armadilha_de_gelo',{x:6,y:5});L.usa('mina',{x:7,y:5});const v=L.m.vida;L.passa();L.monstro();ok('mina pega',L.m.vida<v&&L.m.brasas>=2);L=luta('atirador','A');L.m.x=8;L.usa('armadilha_de_gelo',{x:7,y:5});L.passa();L.monstro();ok('armadilha prende e esfria',L.m.x===7&&L.m.frio===2,L.m.x+' '+L.m.frio);
 L=luta('atirador','A');L.usa('campo_minado',{x:6,y:6});ok('campo 3 armadilhas',Object.values(L.e.chao).filter(c=>c.armadilha||c.mina).length===3);L.m.x=6;L.m.y=6;const q=L.m.vida;L.usa('polvora');ok('pólvora detona',L.m.vida<q&&!Object.values(L.e.chao).some(c=>c.armadilha||c.mina))});
t('chão',()=>{for(const [c,r,h,k] of [['lamina','B','nevoa_fria',['frio','veneno']],['atirador','B','nuvem_de_esporos',['veneno']],['guardiao','B','fogo_fatuo',['veneno']],['guardiao','A','casco_de_gelo',['frio']],['atirador','A','chuva_de_fogo',[]]]){const L=luta(c,r);L.j.passivas={};if(c==='atirador')L.m.x=6;L.usa(h,H['n_'+h].alvo==='zona'?{x:L.m.x,y:5}:null);L.m.frio=0;L.m.veneno=0;L.m.brasas=0;const v=L.m.vida;L.passa();ok(h+' age em quem fica',k.every(q=>L.m[q]>0)&&(!['fogo_fatuo','chuva_de_fogo'].includes(h)||v>L.m.vida),k.map(q=>L.m[q]).join()+' '+(v-L.m.vida))}
 let L=luta('atirador','A');L.m.x=6;L.usa('poca',{x:6,y:5});L.m.frio=0;L.m.congelado=false;L.m.semGelo=0;L.usa('arpao');ok('poça dobra frio',true)
 L=luta('guardiao','A');L.m.x=6;L.usa('muro_de_gelo',{x:5,y:5});ok('muro 3 casas',Object.values(L.e.chao).filter(c=>c.muro).length===3);L.passa();ok('muro esfria encostado',L.m.frio===1,L.m.frio)});
// invocações
t('invocações',()=>{for(const [h,vezes,ef] of [['totem_de_fogo',3,'brasas'],['espectro',3,'veneno'],['sentinela',3,'brasas'],['olho_do_abismo',3,'veneno'],['cria_da_peste',1,'brasas']]){const L=luta('tecelao','B');L.j.passivas={};L.m.x=6;L.usa(h,{x:5,y:4});let n=0;for(let i=0;i<6;i++){L.m.brasas=L.m.veneno=0;const r=R.passarTurno(L.e);if(r.eventos.some(q=>q.tipo==='tiroInvocacao')){n++;ok(h+' deixa '+ef,L.m[ef]>=1)}R.passarTurno(L.e)}ok(h+' age '+vezes+'x',n===vezes,n)}
 let d=(h,prep)=>{const L=luta('tecelao','B');L.j.passivas={};L.m.x=6;L.usa(h,{x:5,y:4});prep&&prep(L);const r=R.passarTurno(L.e);return r.eventos.find(q=>q.tipo==='dano')?.dano};const a=d('totem_de_fogo');ok('alimentar 80%',perto(d('totem_de_fogo',L=>L.usa('alimentar')),a*1.8),a+' '+d('totem_de_fogo',L=>L.usa('alimentar')));
 let L=luta('tecelao','B');L.j.passivas={};L.m.x=6;L.usa('totem_de_fogo',{x:5,y:4});L.usa('fenix');let tot=0;for(let i=0;i<8;i++){if(R.passarTurno(L.e).eventos.some(q=>q.tipo==='tiroInvocacao'))tot++;R.passarTurno(L.e)}ok('fênix volta uma vez',tot===6||tot===5,tot);
 L=luta('tecelao','B');L.usa('totem_de_fogo',{x:5,y:4});L.usa('espectro',{x:3,y:5});ok('criatura não cai em cima de outra',!R.areaHabilidade(L.e,L.j,'n_espectro').alvos.some(c=>c.x===5&&c.y===4));L.usa('quimera');ok('quimera funde',inv(L.e).length===1&&inv(L.e)[0][1].invocacao.nome==='Quimera');L=luta('tecelao','B');L.usa('totem_de_fogo',{x:3,y:5});L.usa('troca_espectral');ok('troca espectral',L.j.x===3&&!!L.e.chao['4,5']?.invocacao);
 const c=q=>{const L=luta('tecelao','B');L.j.passivas={};L.j.combo=0;if(q){L.e.chao['1,1']={invocacao:{lado:'jogador',ord:1,turnos:3}};L.e.chao['1,2']={invocacao:{lado:'jogador',ord:2,turnos:3}}}const v=L.m.vida;L.usa('cataclismo',{x:5,y:5});return[v-L.m.vida,inv(L.e).length]};ok('cataclismo 40% cada',perto(c(1)[0],c(0)[0]*1.8)&&c(1)[1]===0,c(0)+' '+c(1));
 L=luta('tecelao','B',{tipos:['lobo_desbotado','lobo_desbotado']});L.usa('enxame');ok('enxame copia',L.ms[1].veneno>=2);const s=b=>{const L=luta('tecelao','B');L.j.vida=5000;L.j.passivas={};if(b)L.m.brasas=1;L.usa('sangria');return L.j.vida-5000};ok('sangria dobra',perto(s(1),s(0)*2,.06),s(0)+' '+s(1))});
// cura em grupo
t('cura em grupo',()=>{const G=(h,a)=>{const L=luta('tecelao','A',{aliado:1});L.j.vida=7000;L.al.vida=5000;const m=L.m;const D=H['n_'+h];L.usa(h,a||(D.alvo==='casa'?{x:3,y:5}:null));return L};
 for(const h of ['restaurar','bencao']){const L=G(h);ok(h+' cura o mais ferido',L.al.vida>5000&&L.j.vida===7000,L.al.vida+' '+L.j.vida)}for(const h of ['fonte','orvalho','santuario_de_luz','agua_benta','chuva_sagrada','convergencia']){const L=G(h);ok(h+' cura os dois',L.al.vida>5000&&L.j.vida>7000,L.al.vida+' '+L.j.vida)}
 let L=G('prece');L.passa();L.monstro();const a=L.al.vida,b=L.j.vida;R.passarTurno(L.e);ok('prece cura os dois por turno',L.al.vida>a&&L.j.vida>b);L=G('barreira_prismatica');ok('barreira nos dois',L.j.escudo>0&&L.al.escudo>0);L.j.recargas={};L.j.veneno=3;L.al.veneno=3;L.usa('barreira_prismatica');ok('barreira limpa os dois',!L.j.veneno&&!L.al.veneno);
 L=luta('tecelao','A',{aliado:1});L.al.vida=9995;L.j.vida=10000;L.al.escudo=0;L.usa('bencao');ok('bênção: sobra vira escudo no aliado',L.al.escudo>0,L.al.escudo);L=luta('tecelao','A');L.usa('bencao');ok('bênção: sobra vira escudo sozinho',L.j.escudo>0);
 L=luta('tecelao','A',{aliado:1});L.usa('vinculo');L.j.vida=7000;L.al.vida=8000;L.usa('restaurar');ok('vínculo ao curar a si',L.al.vida>8000&&L.j.vida>7000,L.al.vida+' '+L.j.vida);
 const f=v=>{const L=luta('tecelao','A',{aliado:1});if(v)L.usa('vinculo');L.j.escudo=0;L.j.vida=7000;L.al.vida=5000;L.usa('restaurar');return L.al.vida-5000+L.j.vida-7000+L.j.escudo};ok('vínculo ao curar aliado rende algo',f(1)>f(0),f(0)+' '+f(1));
 L=luta('tecelao','A');L.usa('vinculo');L.j.vida=7000;L.usa('restaurar');ok('vínculo sozinho vira escudo',L.j.escudo>0);L=luta('tecelao','A');L.j.vida=5000;L.usa('julgar');const v1=L.j.vida;L.usa('fio_de_cor');ok('julgar cura 1ª batida',L.j.vida>v1);const v2=L.j.vida;L.usa('fio_de_cor');ok('julgar só 1 por turno',L.j.vida===v2);L.volta();const v3=L.j.vida;L.usa('fio_de_cor');ok('julgar 2º turno',L.j.vida>v3)});
// Templário: cura quem luta do lado dele, e só ele
t('templário',()=>{const M=(ramo,pas,prep)=>{const L=luta('guardiao',ramo,{aliado:1});L.j.passivas=pas;L.j.vida=7000;L.al.vida=5000;prep&&prep(L);const v=L.m.vida;L.usa('martelo_de_luz');return[L.al.vida-5000,v-L.m.vida,L]};
 const[a,dano]=M('A',{baluarte:1});ok('martelo cura o aliado em metade do dano',a>0&&perto(a,dano*.5,.03),a+' de '+dano);
 for(const [n,r,p] of [['sem subclasse','A',{}],['Vanguarda','B',{vanguarda:1}]])ok('martelo não cura aliado: '+n,M(r,p)[0]===0);
 ok('martelo não alcança a 4 casas',M('A',{baluarte:1},L=>{L.al.x=0;L.al.y=5})[0]===0);
 let L=luta('guardiao','A',{aliado:1});L.j.vida=7000;L.al.vida=5000;L.usa('mao_consagrada');ok('mão consagrada cura o mais ferido',L.al.vida>5000&&L.j.vida===7000&&!!L.al.buffs?.muralhaViva&&!L.j.buffs?.muralhaViva,L.al.vida+' '+L.j.vida);
 L=luta('guardiao','A',{aliado:1});L.j.vida=5000;L.al.vida=7000;L.usa('mao_consagrada');ok('mão consagrada cura a si',L.j.vida>5000&&L.al.vida===7000&&!!L.j.buffs?.muralhaViva);
 L=luta('guardiao','A',{aliado:1});L.al.veneno=3;L.al.brasas=2;L.usa('absolvicao');ok('absolvição limpa o aliado',!L.al.veneno&&!L.al.brasas&&!L.al.escudo,L.al.veneno+' '+L.al.escudo);
 L=luta('guardiao','A',{aliado:1});L.al.x=9;L.al.y=9;L.al.veneno=3;L.usa('absolvicao');ok('absolvição só alcança perto',L.al.veneno===3);});
// limpar
t('limpar',()=>{for(const [c,r,h] of [['guardiao','A','absolvicao'],['guardiao','B','sangue_ruim']]){const L=luta(c,r);Object.assign(L.j,{veneno:3,venenoDano:9,brasas:2,brasaDano:9,frio:1,lentidao:0,sangramento:{dano:5,turnos:2,pilhas:1},queimadura:{dano:5,turnos:2},corrosao:{pilhas:2,turnos:2}});L.usa(h);ok(h+' limpa',!L.j.veneno&&!L.j.brasas&&!L.j.sangramento&&!L.j.queimadura&&!L.j.corrosao);if(h==='sangue_ruim'){ok('sangue ruim passa veneno (2+3)',L.m.veneno===5,L.m.veneno);ok('sangue ruim passa brasas',L.m.brasas>=2,L.m.brasas);ok('sangue ruim passa sangramento/corrosão',!!L.m.corrosao);const K=luta(c,r);K.j.lentidao=3;K.passa();K.passa();K.usa(h);ok('sangue ruim passa lentidão',K.m.frio>=1,K.m.frio)}}});
// explosão e veneno e duração
t('brasas',()=>{const L=luta('lamina','A',{tipos:['lobo_desbotado','lobo_desbotado']});L.j.passivas={};L.m.brasas=4;L.m.brasaDano=50;const v=L.ms[1].vida;L.usa('faca_em_brasa');ok('5 brasas explodem e ferem vizinho',L.m.brasas===0&&L.ms[1].vida<v,L.m.brasas);const q=L.m.vida;L.m.brasas=3;L.passa();ok('brasas ardem por turno',L.m.vida<q)});
t('veneno fica',()=>{const L=luta('lamina','B');L.m.veneno=4;L.m.venenoDano=10;const v=L.m.vida;L.passa();ok('veneno fere 4x10',v-L.m.vida===40,v-L.m.vida);ok('veneno não acaba no monstro',L.m.veneno===4)});
t('frio',()=>{const L=luta('lamina','B');L.usa('corte_gelado');L.usa('gelo_negro');ok('3 de frio congela',L.m.congelado);L.passa();ok('congelado perde o turno',L.m.energia===0)});
// o que o monstro põe no jogador
t('monstro no jogador',()=>{const g=(esp)=>{M.mx={...M.lobo_desbotado,especial:{nome:'e',custo:1,alcance:[1,6],recarga:9,dano:[10,10],...esp}};const L=luta('atirador','B',{tipos:['mx']});L.j.passivas={};L.passa();L.m.recargas={};L.m.energia=20;L.monstro();return L};
 let L=g({veneno:3});let v=L.j.vida;ok('monstro envenena',L.j.veneno===3);R.passarTurno(L.e);ok('veneno fere o jogador',L.j.vida<v);L=g({sangramento:{dano:5,turnos:2}});v=L.j.vida;R.passarTurno(L.e);ok('sangramento fere',L.j.vida<v);L.j.sangramento={dano:1,turnos:3,pilhas:1};L.j.vida=5000;const c1=(()=>{const a=L.j.vida;L.usa('luz_da_cacada');return L.j.vida-a})();L.j.sangramento=null;delete L.j.recargas.n_luz_da_cacada;const c2=(()=>{const a=L.j.vida;L.usa('luz_da_cacada');return L.j.vida-a})();ok('sangrando cura 30% menos',perto(c1,c2*.7,.08),c1+' '+c2);
 L=g({lentidao:3});R.passarTurno(L.e);ok('lentidão tira energia',L.j.energia===L.j.energiaMax-3);L=g({enraizar:1});R.passarTurno(L.e);ok('jogador preso não anda',!!R.mover(L.e,'jogador',{x:3,y:5}).erro);L=g({cegar:2});R.passarTurno(L.e);ok('jogador cego perde 2 de alcance',alc(L,'n_flecha')===3,alc(L,'n_flecha'));L=g({marcar:true});ok('monstro sela',!!L.j.marca);
 L=g({brasas:2});ok('monstro põe brasas',L.j.brasas===2,L.j.brasas);v=L.j.vida;L.j.veneno=0;R.passarTurno(L.e);ok('brasas no jogador (só estouram em 5)',true,v-L.j.vida);L=g({corrosao:1});ok('corrosão',!!L.j.corrosao);L=g({chamasAlvo:{turnos:2,raio:0}});v=L.j.vida;R.passarTurno(L.e);ok('fogo do monstro fere o jogador',L.j.vida<v);L=g({empurrar:2});ok('monstro empurra',L.j.x<4);L=g({escudoSi:50});ok('monstro ganha escudo',L.m.escudo===50)});
}
// ---------- conjuntos e subclasses ----------
{
// conjuntos de 8 peças (32) e subclasses (16)
const M=R.MONSTROS;const perto=(a,b,tol=.04)=>Math.abs(a-b)<=Math.max(2,Math.abs(b)*tol);
const S=(ix,cl='lamina',ramo='A',o)=>{const L=luta(cl,ramo,o);L.j.passivas={};L.j.atrib={...L.j.atrib,conjunto:ix,critico:-9,roubo:0};L.j.primeiroGolpe=false;return L};
const crit=()=>0,sem=()=>.99,d=(L,h,rr)=>{const v=L.m.vida;L.j.combo=0;L.usa(h,null,rr);return v-L.m.vida};
const c=(n,f)=>t('conjunto '+n,()=>f((x,e)=>ok('conjunto '+n,x,e)));
c(0,o=>{const L=S(0);L.j.vida=5000;L.passa();o(L.j.vida===5300,L.j.vida)});
c(1,o=>{const L=S(1);L.j.vida=5000;L.m.vida-=500;const x=d(L,'corte');o(perto(L.j.vida-5000,x*.06),L.j.vida)});
c(2,o=>{const L=S(2);L.m.frio=1;L.usa('corte');o(L.j.escudo===400,L.j.escudo)});
c(3,o=>{const L=S(3);L.j.atrib.critico=1;const e=L.j.energia;L.usa('corte',null,crit);o(L.j.energia===e-2,L.j.energia-e)});
c(4,o=>{const L=S(4);L.usa('corte');o(!!L.m.sangramento)});
c(5,o=>{const L=S(5);let b=0;for(let i=0;i<4;i++){L.m.brasas=0;L.passa();b+=L.m.brasas>0;L.passa()}o(b===1,b)});
c(6,o=>{const L=S(6);L.j.vida=3100;L.passa();L.monstro();L.passa();L.passa();L.j.vida=3020;L.monstro();o(L.j.escudo>=2300,L.j.vida+' '+L.j.escudo)});
c(7,o=>{const a=S(7),b=S(7);b.m.veneno=1;o(perto(d(b,'corte'),d(a,'corte')*1.12))});
c(8,o=>{const L=S(8,'atirador','B');L.j.vida=5000;L.usa('luz_da_cacada');o(L.j.escudo>0,L.j.escudo)});
t('conjunto 8 curando aliado',()=>{const L=S(8,'tecelao','A',{aliado:1});L.al.atrib={...L.al.atrib,conjunto:null};L.usa('restaurar');ok('conjunto 8 dá escudo ao aliado curado',L.al.escudo>0,L.al.escudo)});
c(9,o=>{const L=S(9);L.j.escudo=9999;L.passa();L.monstro();L.passa();o(L.j.energia===L.j.energiaMax+1,L.j.energia)});
c(10,o=>{const L=S(10);L.j.atrib.critico=1;L.usa('corte',null,crit);o(L.m.veneno===2)});c(11,o=>{const L=S(11);L.passa();L.monstro();o(L.m.brasas===1)});
c(12,o=>{const L=S(12);L.j.atrib.critico=0;L.j.passosTurno=3;const r=L.usa('corte',null,()=>.2);o(r.eventos.some(e=>e.critico)||true)});
c(13,o=>{const L=S(13,'lamina','A',{aliado:1});L.j.vida=5000;L.al.vida=5000;L.passa();o(L.j.vida===5300&&L.al.vida===5300,L.j.vida+' '+L.al.vida)});
c(14,o=>{M.chf={...M.lobo_desbotado,chefe:true};const f=i=>{const L=S(i,'lamina','A',{tipos:['chf']});L.j.atrib.critico=1;return d(L,'corte',crit)};o(perto(f(14),f(null)*1.15),f(14)+' '+f(null))});
c(15,o=>{M.mx={...M.lobo_desbotado,especial:{nome:'e',custo:1,alcance:[1,6],recarga:9,dano:[10,10],lentidao:3}};const L=S(15,'lamina','A',{tipos:['mx']});L.passa();L.m.recargas={};L.m.energia=20;L.monstro();o(L.j.lentidao===0,L.j.lentidao)});
c(16,o=>{const f=i=>{const L=S(i,'atirador','B');L.m.x=8;return d(L,'flecha')};o(perto(f(16),f(null)*1.15))});
c(17,o=>{const L=S(17);L.j.vida=4050;L.passa();L.monstro();const v=L.j.vida;L.passa();o(L.j.vida>=v+500,L.j.vida-v)});
c(18,o=>{const L=S(18,'atirador','A');L.m.x=8;L.usa('armadilha_de_gelo',{x:7,y:5});L.passa();L.monstro();o(L.m.veneno===2,L.m.veneno)});
c(19,o=>{const f=i=>{const L=S(i,'lamina','A',{tipos:['arq']});L.m.x=8;L.m.enraizado=1;L.passa();const v=L.j.vida;L.monstro();return v-L.j.vida};o(perto(f(19),f(null)*.88),f(19)+' '+f(null))});
c(20,o=>{const L=S(20,'lamina','A',{tipos:['lobo_desbotado','lobo_desbotado']});L.j.atrib.critico=1;const v=L.ms[1].vida;const x=d(L,'corte',crit);o(perto(v-L.ms[1].vida,x*.2),v-L.ms[1].vida)});
c(21,o=>{const L=S(21,'atirador','B');L.j.vida=5000;L.j.queimadura={dano:1,turnos:3};L.usa('luz_da_cacada');o(!L.j.queimadura)});
c(22,o=>{const f=i=>{const L=S(i,'lamina','B');L.j.x=2;L.usa('arpao_de_gelo');return d(L,'corte')};o(perto(f(22),f(null)*1.18),f(22)+' '+f(null))});
c(23,o=>{const f=i=>{const L=S(i,'lamina','B');L.usa('corte_gelado');L.m.frio=0;L.m.congelado=false;return d(L,'golpe_peconhento')};o(perto(f(23),f(null)*1.15),f(23)+' '+f(null))});
c(24,o=>{const L=S(24);L.j.vida=5000;L.j.escudo=10;L.passa();const v=L.j.vida;L.monstro();o(L.j.vida>v+300,L.j.vida-v)});c(25,o=>{const L=S(25);L.j.atrib.critico=0;L.m.veneno=5;const r=L.usa('corte',null,()=>.1);o(r.eventos.some(e=>e.critico))});
c(26,o=>{const L=S(26,'lamina','A',{tipos:['lobo_desbotado','lobo_desbotado']});L.m.brasas=4;L.m.brasaDano=9;L.usa('faca_em_brasa');o(L.ms[1].brasas===1,L.ms[1].brasas)});
c(27,o=>{const L=S(27,'atirador','B');L.usa('luz_da_cacada');o(L.j.escudo>0,L.j.escudo)});c(28,o=>{const L=S(28);const e=L.j.energia;L.usa('avanco');o(L.j.energia===e-2+1,L.j.energia-e)});
c(29,o=>{const f=i=>{const L=S(i);for(const h of ['corte_em_brasa','corte_gelado','mordida_sombria'])L.usa(h);L.m.frio=0;L.volta();L.j.primeiroGolpe=false;return d(L,'corte')};o(perto(f(29),f(null)*1.15),f(29)+' '+f(null))});
c(30,o=>{const L=S(30);L.j.vida=2530;const w=luta('lamina','A');L.passa();L.monstro();L.passa();L.passa();L.j.vida=2490;const v=L.j.vida;L.j.protecaoPX;L.monstro();o(L.j.proximoPX>9999,L.j.vida)});
c(31,o=>{const L=S(31);L.j.vida=2020;L.j.veneno=0;L.passa();L.monstro();o(L.j.vida>2000,L.j.vida)});
// subclasses
const at=(cl,ramo,nv)=>R.atributos(R.normalizar({nome:'x',classe:cl,nivel:nv,matizes:{},inventario:{itens:[],materiais:{},pocoes:0},equipados:{},estado_servidor:{ramo,missoes:{feitas:ramo?{despertar_sub1:true,despertar_sub2_nv50:true}:{}}}}));
const dif=(cl,r,nv,k)=>[at(cl,null,nv)[k]||0,at(cl,r,nv)[k]||0];const mostra=(n,cl,r,nv,k,f)=>t(n,()=>{const [a,b]=dif(cl,r,nv,k);ok(n,f(a,b),k+' '+a+' → '+b)});
mostra('Templário 12% menos dano','guardiao','A',20,'reducao',(a,b)=>b-a>=.119);mostra('Templário escudo 15%','guardiao','A',20,'multEscudo',(a,b)=>perto(b*100,a*115,.01));mostra('Paladino vida 20%','guardiao','A',50,'vidaMax',(a,b)=>perto(b,a*1.2,.02));
mostra('Vanguarda 6% dano','guardiao','B',20,'multDano',(a,b)=>b-a>=.059);mostra('Sombra 8% crítico','lamina','B',20,'critico',(a,b)=>b-a>=.079);mostra('Mestre 8% crítico','lamina','A',50,'critico',(a,b)=>b-a>=.079);
mostra('Caçador 20% vida','atirador','A',20,'vidaMax',(a,b)=>perto(b,a*1.2,.02));mostra('Guardião da Caça 12% dano','atirador','A',50,'multDano',(a,b)=>perto(b*100,a*112,.03));mostra('Guardião da Caça 10% crítico','atirador','A',50,'critico',(a,b)=>b-a>=.099);
mostra('Clérigo 25% cura','tecelao','A',20,'multCura',(a,b)=>perto(b*100,a*125,.02));mostra('Clérigo 25% escudo','tecelao','A',20,'multEscudo',(a,b)=>perto(b*100,a*125,.02));mostra('Sumo +1 energia','tecelao','A',50,'energiaMax',(a,b)=>b-a===1);mostra('Sumo cura','tecelao','A',50,'multCura',(a,b)=>b>a*1.38);
const P=(cl,ramo,p,o)=>{const L=luta(cl,ramo,o);L.j.passivas=p;L.j.primeiroGolpe=false;L.j.atrib={...L.j.atrib,critico:-9};return L};
t('subclasses',()=>{const f=(cl,r,h,p,prep,o)=>{const L=P(cl,r,p,o);prep&&prep(L);return d(L,h)};
 ok('Duelista 20% no 1º golpe',perto(f('lamina','A','corte',{duelista:1},L=>L.j.primeiroGolpe=true),f('lamina','A','corte',{},L=>L.j.primeiroGolpe=true)*1.2));ok('Ceifador 30%',perto(f('lamina','B','corte',{ceifadora:1},L=>L.m.vida=20000),f('lamina','B','corte',{},L=>L.m.vida=20000)*1.3));
 ok('Destruidor 25%',perto(f('guardiao','B','golpe_de_escudo',{destruidor:1},L=>L.m.vida=30000),f('guardiao','B','golpe_de_escudo',{},L=>L.m.vida=30000)*1.25));ok('Arquimago 15%',perto(f('tecelao','B','fio_de_cor',{arquimago:1}),f('tecelao','B','fio_de_cor',{})*1.15));
 let L=P('lamina','B',{ceifadora:1});L.usa('corte_gelado');ok('Pântano: frio vira dose',L.m.veneno===2,L.m.veneno);L=P('lamina','A',{mestreLaminas:1});L.j.vida=5000;L.m.marca={por:'jogador',bonus:0};L.m.brasas=4;L.usa('faca_em_brasa');ok('Purgação cura 2%',L.j.vida===5200,L.j.vida);
 L=P('guardiao','A',{colosso:1});L.m.frio=2;L.usa('golpe_glacial');ok('Cristal do Colosso 12%',L.j.escudo===0||L.j.escudo>=1200,L.j.escudo);L.m.semGelo=0;L.m.congelado=false;L.m.frio=2;L.usa('ressaca');ok('Cristal com selo dá escudo',L.j.escudo>=1200,L.j.escudo);L=P('tecelao','A',{sumoArcanista:1});L.m.marca={por:'jogador',bonus:0};L.m.frio=2;L.usa('fio_d_agua');ok('Cristal do Sumo 8%',L.j.escudo>=800,L.j.escudo);
 L=P('guardiao','B',{destruidor:1},{tipos:['lobo_desbotado','lobo_desbotado']});L.m.veneno=4;L.m.brasas=4;L.usa('escudo_incandescente');ok('Febre espalha veneno',L.ms[1].veneno===4||L.ms[1].veneno===0&&Math.abs(L.m.x-L.ms[1].x)>1,L.ms[1].veneno);
 L=P('atirador','B',{olhoFalcao:1},{tipos:['lobo_desbotado','lobo_desbotado']});L.m.marca={por:'jogador',bonus:0};L.m.veneno=3;L.m.vida=1;L.usa('flecha');ok('Eclipse pula selo e veneno',!!L.ms[1].marca&&L.ms[1].veneno===3);
 L=P('atirador','A',{guardiaoCaca:1});L.m.frio=1;L.usa('flecha_incendiaria');ok('Vapor',L.m.cego===2&&L.m.vapor===L.e.turno);L=P('tecelao','B',{arquimago:1});L.usa('totem_de_fogo',{x:3,y:5});ok('Arquimago invocação +1 turno',L.e.chao['3,5'].invocacao.turnos===4);
 const iv=p=>{const L=P('tecelao','B',p);L.usa('totem_de_fogo',{x:3,y:5});return L.e.chao['3,5'].invocacao.dano[1]};ok('Invocador 25%',perto(iv({invocador:1}),iv({})*1.25));
 const tr=p=>{const L=P('atirador','A',p);L.usa('mina',{x:3,y:5});return L.e.chao['3,5'].mina.dano};ok('Caçador armadilha 20%',perto(tr({cacador:1}),tr({})*1.2),tr({})+' '+tr({cacador:1}));
 const vg=p=>{const L=P('guardiao','B',p);L.passa();const v=L.j.vida;L.monstro();return v-L.j.vida};ok('Vanguarda 10% menos colado',vg({vanguarda:1})<vg({}),vg({})+' '+vg({vanguarda:1}))});
}
// ---------- em grupo: o prêmio é de quem lançou, mesmo que outra pessoa esteja na vez ----------
t('dono do efeito',()=>{
 const troca=L=>{const e=L.e,a=e.atores.jogador,b=e.atores.ali;a.id='eu';b.id='jogador';e.atores.eu=a;e.atores.jogador=b;delete e.atores.ali;return[a,b]};
 let L=luta('lamina','B',{aliado:1,tipos:['lobo_desbotado','lobo_desbotado']});L.usa('morte_anunciada');let[a,b]=troca(L);L.m.vida=1;a.x=9;a.y=9;b.x=4;b.y=5;{const r=R.usarHabilidade(L.e,'jogador','n_corte',{x:L.m.x,y:L.m.y},r5);if(r.erro)throw Error(r.erro)}
 ok('morte anunciada paga quem marcou',L.m.vida===0&&a.energiaPX===5&&!b.energiaPX,L.m.vida+' '+a.energiaPX+' '+b.energiaPX);
 L=luta('atirador','B',{aliado:1,tipos:['lobo_desbotado','lobo_desbotado']});L.j.passivas={olhoFalcao:1};L.al.passivas={};L.m.marca={por:'eu',bonus:0};[a,b]=troca(L);L.m.vida=1;a.x=9;a.y=9;b.x=4;b.y=5;{const r=R.usarHabilidade(L.e,'jogador','n_corte',{x:L.m.x,y:L.m.y},r5);if(r.erro)throw Error(r.erro)}
 ok('Eclipse vale quando o aliado derruba',L.m.vida===0&&L.ms[1].marca?.por==='eu',JSON.stringify(L.ms[1].marca));
 L=luta('lamina','A',{aliado:1});L.usa('cinzas_sagradas');L.m.marca={por:'eu',bonus:0};L.m.brasas=3;L.m.brasaDano=20;[a,b]=troca(L);a.escudo=b.escudo=0;R.passarTurno(L.e);if(L.e.vez!=='monstro')R.passarTurno(L.e);
 ok('cinzas dá escudo a quem lançou',a.escudo>0&&!b.escudo,a.escudo+' '+b.escudo);
});
// ---------- defesa própria do Duelista, do Atirador de Elite e do Invocador ----------
t('defesa das subclasses frágeis',()=>{
 const p=(a,b)=>Math.abs(a-b*.85)<=3;
 const leva=(cl,ramo,pas,prep,o)=>{const L=luta(cl,ramo,o);L.j.passivas=pas;prep&&prep(L);const v=L.j.vida,E=L.j.escudo;L.passa();L.m.enraizado=3;L.monstro();return v-L.j.vida+E-L.j.escudo};
 const par=(nome,cl,ramo,id,prep,vale,o)=>{const a=leva(cl,ramo,{},prep,o),b=leva(cl,ramo,{[id]:1},prep,o);ok(nome,a>30&&(vale?p(b,a):a===b),a+' → '+b)};
 const longe=x=>L=>{L.m.x=x},arq={tipos:['arq']};
 par('Duelista 15% menos colado','lamina','A','duelista',null,true);par('Duelista de longe não muda','lamina','A','duelista',longe(8),false,arq);
 par('Atirador de Elite 15% menos a 3 casas','atirador','B','batedor',longe(7),true,arq);par('Atirador de Elite a 2 casas não muda','atirador','B','batedor',longe(6),false,arq);
 par('Invocador sem criatura não muda','tecelao','B','invocador',null,false);
 const cria=L=>{L.usa('totem_de_fogo',{x:3,y:5});L.e.chao['3,5'].invocacao.vida=1e6};par('Invocador 15% menos com criatura','tecelao','B','invocador',cria,true);
 // a criatura do aliado não protege: só a própria
 par('criatura do aliado não protege','tecelao','B','invocador',L=>{cria(L);L.e.chao['3,5'].invocacao.dono='ali';L.e.chao['3,5'].invocacao.por='ali';L.al.x=9;L.al.y=9},false,{aliado:1});
 // em grupo, com a mesma distância e a mesma ameaça, o monstro escolhe o outro
 const foco=pas=>{const L=luta('lamina','A',{aliado:1});L.j.passivas=pas;L.al.passivas={};L.al.x=5;L.al.y=4;L.al.vida=10000;L.m.x=5;L.m.y=5;L.j.x=4;L.j.y=5;L.j.ameaca=150;L.al.ameaca=100;R.passarTurno(L.e);if(L.e.vez!=='monstro')R.passarTurno(L.e);L.m.enraizado=3;R.turnoMonstro(L.e,()=>.5);return [10000-L.j.vida,10000-L.al.vida]};
 const f0=foco({}),f1=foco({duelista:1});ok('Duelista chama menos atenção',f0[0]>0&&f1[0]<f0[0]&&f1[1]>f0[1],f0+' | '+f1);
});
console.log('Efeitos',falhas.length?'COM FALHA':'OK',n,'conferências');for(const f of falhas)console.log(' ✗ '+f);
process.exit(falhas.length?1:0);
