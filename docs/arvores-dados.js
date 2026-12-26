// Árvores de habilidades. Fonte única: grava as skills em src/regras.js e gera docs/arvores.html e docs/plano-classes-e-cores.md
// Uso: node docs/arvores-dados.js      Skill: 'nível|nome|elemento|o que faz'  (N neutra, R rubro, A áureo, Z anil, V violeta)
const fs = require('fs'), path = require('path');
const EL = { N: 'Neutra', R: 'Rubro', A: 'Áureo', Z: 'Anil', V: 'Violeta' };
const ELEMENTOS = [
  ['R', 'Brasa', 'Explode', 'Brasas queimam a cada turno. Com 5, explodem, e quem está em volta leva 60% da explosão.', 'Dano rápido, em grupo. Algumas skills gastam a sua própria vida.'],
  ['A', 'Selo', 'Escolhe e protege', 'Só um inimigo fica selado por vez, e você bate 15% mais nele. Algumas skills quebram o selo em troca de escudo ou dano.', 'Foco em um alvo e sobrevivência.'],
  ['Z', 'Frio', 'Controla o tabuleiro', 'Cada frio tira 1 de energia e 10% da força do golpe. Com 3, congela: o alvo perde o turno e fica 2 turnos sem poder congelar. Chefe congelado bate pela metade.', 'Pouco dano, muito controle.'],
  ['V', 'Veneno', 'Desgasta e engana', 'As doses somam até 10, ignoram escudo e não somem sozinhas. Inimigo imune passa a sofrer metade. Também teleporta e cria cópias.', 'Dano lento em alvo forte, e difícil de ser pego.'],
];
const REACOES = [
  ['RA', 'Purgação', 'Quando brasas explodem num alvo selado, você cura 2% da vida.'],
  ['RZ', 'Vapor', 'Fogo e frio no mesmo alvo soltam vapor: ele perde 2 de alcance e bate 15% mais fraco.'],
  ['RV', 'Febre', 'Quando brasas explodem, o veneno do alvo se espalha para os vizinhos.'],
  ['AZ', 'Cristal', 'Congelar um alvo selado dá a você escudo de 12% da vida.'],
  ['AV', 'Eclipse', 'Se o selado morrer, o selo e o veneno pulam para o inimigo mais perto.'],
  ['ZV', 'Pântano', 'Cada frio que você aplica também vira 1 dose de veneno.'],
];
const CLASSES = [
  { nome: 'Lâmina', papel: 'Rápida, ataca pelas costas', tronco: [
    '1|Corte|N|Golpe forte, melhor pelas costas', '1|Avanço|N|Surge nas costas do inimigo', '1|Corte em brasa|R|Golpe que deixa 2 brasas', '1|Ferida marcada|A|Corte leve que sela o alvo', '1|Corte gelado|Z|Corte leve que deixa 2 de frio', '1|Passo sombrio|V|Teleporta até 4 casas, e o próximo golpe leva 2 doses', '4|Faca em brasa|R|Arremessa uma faca que deixa 1 brasa', '8|Redemoinho|N|Acerta todos em volta', '10|Rasteira gelada|Z|O alvo não anda no próximo turno e fica com 1 de frio', '12|Postura de luz|A|Ganha escudo e o próximo golpe sai 25% mais forte', '14|Aparar|N|O próximo golpe vem 40% mais fraco e parte dele volta', '16|Mordida sombria|V|Deixa 1 dose e cura você por parte do dano'], ramos: [
    { nome: 'Duelista', evolui: 'Mestre das Lâminas', par: 'RA', jeito: 'Escolhe um inimigo, incendeia e finaliza de frente.', s: [
      '20|Estocada|A|Avança em linha. No selado, o crítico é certo', '20|Roda de fogo|R|Gira e deixa 1 brasa em cada um em volta', '24|Lâmina acesa|R|Por 2 turnos, seus golpes neutros também deixam 1 brasa', '28|Golpe justo|A|Quebra o selo e ganha escudo', '30|Corte solar|RA|Deixa 1 brasa. Se o alvo estiver selado, deixa 2', '33|Contragolpe|A|Ganha um pouco de escudo. Quem te bater de perto apanha e fica selado', '38|Sangue quente|R|Gasta 3% da vida e ganha 5 de energia', '41|Cinzas sagradas|RA|Por 3 turnos, o fogo no selado vira escudo para você', '44|Guarda do duelo|A|Por 2 turnos, colado no selado, você sofre 25% menos dano dele', '50|Dança carmesim|R|Três golpes seguidos, 1 brasa em cada', '50|Cumprir a sentença|A|Selado com menos de 25% de vida cai na hora. Chefe leva 50% a mais', '54|Ferro quente|R|Gasta 3 brasas do alvo, que sofre 20% a mais por 2 turnos', '57|Espada do sol|RA|Corta uma linha de 4 casas: 2 brasas em todos e selo no primeiro', '60|Juízo em chamas|RA|Explode as brasas do selado na hora e cura você por brasa'] },
    { nome: 'Sombra', evolui: 'Ceifador', par: 'ZV', jeito: 'Envenena, prende e some até o alvo cair.', s: [
      '20|Golpe peçonhento|V|Aplica 3 doses de uma vez', '20|Arpão de gelo|Z|Puxa o alvo até você e deixa 1 de frio', '24|Rastro de gelo|Z|Anda até 4 casas, congela o caminho e o próximo golpe sai 50% mais forte', '28|Duplo|V|Deixa uma cópia que leva o próximo golpe', '30|Gelo negro|ZV|Golpe com 1 de frio e 2 doses', '33|Lâmina oculta|V|Pelas costas, dobra as doses que o alvo já tem', '38|Passo na neve|Z|Desliza até 5 casas. Se parar no gelo, o próximo golpe sai 60% mais forte', '41|Reflexo no gelo|ZV|Teleporta até 5 casas e deixa gelo e uma cópia no lugar', '44|Estilhaço|Z|No congelado, bate 60% mais forte e fere os vizinhos, mas quebra o gelo', '50|Dança das sombras|V|Acerta em volta com 1 dose e você fica invisível', '50|Beijo do inverno|Z|Congela na hora quem já tem frio', '54|Morte anunciada|V|Aplica 2 doses. Se o alvo cair em 2 turnos, você ganha 5 de energia', '57|Névoa fria|ZV|Por 2 turnos, quem fica nela leva frio e veneno. Você fica invisível', '60|Ceifa|ZV|Gasta todas as doses num golpe só, 50% mais forte no congelado'] }] },
  { nome: 'Guardião', papel: 'Aguenta e abre caminho', tronco: [
    '1|Golpe de escudo|N|Bate e empurra 1 casa', '1|Muralha|N|Escudo até o próximo turno', '1|Escudo incandescente|R|Empurra e deixa 2 brasas', '1|Égide|A|Ganha escudo e sela o primeiro que te bater', '1|Ressaca|Z|Puxa 2 casas e deixa 1 de frio', '1|Passo do vazio|V|Surge ao lado do alvo, até 5 casas, com 2 doses', '4|Martelo de luz|A|Golpe que sela o alvo e cura você um pouco. O Templário também cura um aliado', '8|Investida|N|Corre em linha reta e bate', '10|Pisão em brasa|R|Acerta todos em volta e deixa 1 brasa em cada um', '12|Casco de gelo|Z|Ganha escudo e congela o chão em volta', '14|Desafio|N|O alvo bate 20% mais fraco no próximo turno e vem em você', '16|Grilhão sombrio|V|O alvo não anda no próximo turno e leva 1 dose'], ramos: [
    { nome: 'Templário', evolui: 'Paladino', par: 'AZ', jeito: 'Luta na frente, protege o grupo e cura batendo.', s: [
      '20|Onda|Z|Empurra 2 casas, deixa 1 de frio e molha o chão', '20|Represália|A|Quebra o selo e bate também com 60% do seu escudo', '24|Juramento|A|Por 3 turnos, você sofre 20% menos dano e leva 40% dos golpes de aliados a até 3 casas', '28|Correnteza|Z|Arrasta todos de uma linha 1 casa até você, com 1 de frio', '30|Golpe glacial|AZ|Sela o alvo e deixa 1 de frio', '33|Bastião|A|Escudo que devolve 60% do dano de perto', '38|Muro de gelo|Z|Fecha 3 casas por 2 turnos. Inimigo encostado no muro leva 1 de frio', '41|Mão consagrada|AZ|Cura o mais ferido, você ou aliado a até 2 casas. Quem bater nele leva 1 de frio', '44|Estandarte|A|Por 3 turnos, você e aliados a até 2 casas sofrem 15% menos, batem 10% mais e recuperam vida', '50|Absolvição|A|Escudo enorme em você. Limpa os efeitos ruins seus e dos aliados a até 2 casas', '50|Congelar|Z|Congela na hora quem já tem frio', '54|Geada|Z|Acerta até 2 casas em volta com 1 de frio e congela o chão', '57|Espelho d’água|AZ|O próximo golpe vem pela metade, volta inteiro e deixa 2 de frio', '60|Fortaleza de cristal|AZ|Fere e congela em volta, somando 70% do seu escudo'] },
    { nome: 'Vanguarda', evolui: 'Destruidor', par: 'RV', jeito: 'Quanto mais apanha, mais perigoso fica.', s: [
      '20|Rastro de brasas|R|Investida que deixa 1 brasa e o caminho em chamas', '20|Golpe do eclipse|V|Troca de lugar com o alvo e deixa 2 doses', '24|Escudo em chamas|R|Escudo. Por 2 turnos, quem te bater de perto leva 2 brasas', '28|Sede|V|Cura você por dose que o alvo tem', '30|Punho maldito|RV|1 brasa e 1 dose, em dobro se você estiver com menos de metade da vida', '33|Golpe sangrento|R|Gasta 3% da vida para bater muito forte', '38|Véu|V|Escudo. Por 2 turnos, quem te bater de perto leva 2 doses', '41|Sangue fervente|RV|Gasta 3% da vida: 1 brasa e 1 dose em todos em volta', '44|Corrente ardente|R|Puxa o alvo pela corrente e deixa 2 brasas', '50|Terremoto|R|Acerta até 2 casas em volta com 2 brasas', '50|Ruína|V|Cada 3 doses no alvo fazem ele sofrer 10% a mais, até 30%', '54|Sangue ruim|V|Aplica 2 doses e passa para o alvo os efeitos ruins que estão em você', '57|Fogo-fátuo|RV|Chamas em 7 casas que também envenenam, por 2 turnos', '60|Fim do cerco|RV|Transforma doses em brasas e bate até 50% mais com pouca vida'] }] },
  { nome: 'Atirador', papel: 'Longe e com o terreno a favor', tronco: [
    '1|Flecha|N|Tiro de média distância', '1|Recuar|N|Anda até 3 casas para trás', '1|Flecha incendiária|R|Deixa 1 brasa e chamas na casa', '1|Flecha de luz|A|Sela o alvo e cura você um pouco', '1|Flecha gelada|Z|Deixa 2 de frio', '1|Flecha de espinho|V|Aplica 2 doses', '4|Salto em chamas|R|Anda até 3 casas e deixa chamas onde estava', '8|Tiro de impacto|N|Empurra o alvo 2 casas', '10|Flecha de sombra|V|Deixa 1 dose e diminui o alcance do alvo', '12|Chuva de granizo|Z|Acerta 7 casas e deixa 1 de frio em cada alvo', '14|Tiro preciso|N|Tiro forte, só de longe', '16|Luz da caçada|A|Cura você um pouco e o próximo tiro sai 30% mais forte'], ramos: [
    { nome: 'Caçador', evolui: 'Guardião da Caça', par: 'RZ', jeito: 'Prepara o terreno e empurra a presa para dentro.', s: [
      '20|Armadilha de gelo|Z|Prende quem pisar e deixa 2 de frio', '20|Mina|R|Explode quando pisam, com 2 brasas', '24|Poça|Z|Molha 7 casas por 3 turnos. Nelas, o frio vale em dobro', '28|Isca de fogo|R|Puxa os inimigos próximos para um ponto e explode', '30|Flecha térmica|RZ|Quem tem frio leva 2 brasas. Quem tem brasa leva 2 de frio', '33|Arpão|Z|Puxa o alvo 3 casas, até sobre armadilhas, com 1 de frio', '38|Projétil explosivo|R|Acerta o alvo com 1 brasa e fere quem está em volta', '41|Trilha de vapor|RZ|Você some, quem está perto fica cego e o próximo tiro sai 40% mais forte', '44|Rede|Z|Segura o alvo no lugar por 1 turno, com 1 de frio', '50|Prisão de gelo|Z|Congela o alvo e o chão em volta', '50|Chuva de fogo|R|Acerta 7 casas com 1 brasa e deixa chamas', '54|Pólvora|R|Detona de longe todas as suas armadilhas e chamas', '57|Gêiser|RZ|Joga o alvo 2 casas longe, com 1 brasa e 1 de frio', '60|Campo minado|RZ|Arma 3 armadilhas em volta do alvo, de fogo e de gelo'] },
    { nome: 'Atirador de Elite', evolui: 'Olho de Falcão', par: 'AV', jeito: 'Um alvo por vez, de muito longe, sem ser visto.', s: [
      '20|Disparo marcador|A|Sela de longe e diminui o alcance do alvo', '20|Flecha do eclipse|V|Ignora escudo e aplica 2 doses', '24|Cortina de fumaça|V|Você fica invisível e o próximo tiro sai 40% mais forte', '28|Mira firme|A|Sem andar neste turno: mais 2 de alcance e crítico certo', '30|Flecha traiçoeira|AV|Sela o alvo. Se já estiver selado, aplica 3 doses', '33|Rastrear|A|Por 3 turnos, tiros no selado atravessam obstáculos e batem 15% mais', '38|Vulto|V|Foge 3 casas e deixa uma cópia no lugar', '41|Olhar do corvo|AV|Por 3 turnos, mais 1 de alcance e 4% de dano por dose no selado', '44|Tiro de aviso|A|Se o alvo já estiver selado e andar, leva outro tiro', '50|Flecha do horizonte|A|Linha reta de até 10 casas. No selado, o crítico é certo', '50|Nuvem de esporos|V|Por 3 turnos, dá 1 dose por turno a quem ficar em 7 casas', '54|Toxina pura|V|Por 4 turnos, cada dose no alvo dá 3% de chance de crítico', '57|Dois destinos|AV|Sela dois alvos e deixa 2 doses em cada', '60|Último suspiro|AV|Cobra o selo e as doses. Se matar, devolve a energia'] }] },
  { nome: 'Tecelão', papel: 'Cura, controla e invoca', tronco: [
    '1|Fio de cor|N|Ataque à distância', '1|Restaurar|N|Cura quem está mais ferido: você ou um aliado a até 5 casas', '1|Fio de fogo|R|Deixa 1 brasa e chamas na casa', '1|Bênção|A|Cura o mais ferido, você ou aliado, e o que sobrar vira escudo', '1|Fio d’água|Z|Empurra 1 casa e deixa 1 de frio', '1|Fio de musgo|V|Aplica 2 doses', '4|Raio de luz|A|Ataque à distância que sela o alvo', '8|Drenar|N|Causa dano e cura um quarto dele', '10|Salto do vazio|V|Teleporta até 3 casas, e o próximo golpe leva 1 dose', '12|Casulo de gelo|Z|Escudo. Quem te bater leva 1 de frio', '14|Enredar|N|O alvo não anda no próximo turno', '16|Estalo de fogo|R|Explode em 7 casas e deixa 1 brasa em cada alvo'], ramos: [
    { nome: 'Clérigo', evolui: 'Sumo Arcanista', par: 'AZ', jeito: 'Mantém o grupo de pé e acalma a luta.', s: [
      '20|Bruma|Z|Acerta com 1 de frio e esconde você: quem está a mais de 2 casas não te acha', '20|Julgar|A|Sela o alvo. Por 2 turnos, o primeiro golpe nele em cada turno cura você', '24|Barreira prismática|A|Escudo em você e no aliado mais ferido, e limpa efeitos ruins', '28|Fonte|Z|Cura na hora e, por 3 turnos, quem ficar a até 2 casas do centro', '30|Água benta|AZ|Sela e esfria um inimigo, e cura você e o aliado mais ferido', '33|Prece|A|Cura você e aliados próximos um pouco por turno, por 3 turnos', '38|Maré mansa|Z|Afasta todos à sua volta 2 casas e deixa 1 de frio', '41|Orvalho|AZ|Cura você e aliados próximos e congela o chão em volta', '44|Vínculo|A|Por 3 turnos, cada cura sua também vai pela metade ao aliado mais ferido. Sozinho, vira escudo', '50|Santuário de luz|A|Cura o grupo próximo. Por 2 turnos, a área cura e protege 20%', '50|Nevasca|Z|2 de frio em 7 casas', '54|Inverno calmo|Z|Tira um inimigo da luta por 1 turno. Chefe só bate pela metade', '57|Chuva sagrada|AZ|Fere e esfria inimigos na área e cura você e aliados', '60|Convergência|AZ|Cura o grupo e congela quem está até 3 casas'] },
    { nome: 'Invocador', evolui: 'Arquimago Invocador', par: 'RV', jeito: 'Luta com criaturas e as sacrifica na hora certa.', s: [
      '20|Totem de fogo|R|Por 3 turnos, atira no inimigo mais perto com 1 brasa', '20|Espectro|V|Por 3 turnos, persegue o inimigo com 1 dose por turno', '24|Pacto|V|Sua invocação leva o próximo golpe no seu lugar', '28|Sangria|R|Cura você pelo dano, em dobro no alvo com brasas', '30|Fogo maldito|RV|Deixa 1 brasa e 1 dose', '33|Alimentar|R|Gasta 3% da vida, e as invocações batem 80% mais neste turno', '38|Troca espectral|V|Troca de lugar com uma invocação. O próximo golpe sai 25% mais forte, com 1 dose', '41|Cria da peste|RV|Corre até o inimigo e explode, com 1 brasa e 1 dose', '44|Olho do abismo|V|Por 3 turnos, fere e dá 1 dose a todos até 3 casas dele', '50|Sentinela|R|Por 3 turnos, atira em área com 1 brasa', '50|Enxame|V|Aplica 2 doses e copia o veneno para os vizinhos', '54|Fênix|R|A próxima invocação que acabar explode e volta uma vez', '57|Quimera|RV|Funde duas invocações numa só, 50% mais forte, com brasa e dose', '60|Cataclismo|RV|Acerta 7 casas com 2 brasas e 2 doses. Cada invocação gasta soma 40%'] }] },
];
module.exports = { EL, ELEMENTOS, REACOES, CLASSES };
if (require.main !== module) return;

const { execFileSync } = require('child_process');
execFileSync(process.execPath, [path.join(__dirname, 'prototipo/montar.js')]);
const { carrega, heroi } = require('./prototipo/comum.js'), [REG] = carrega(path.join(__dirname, '../src/regras.js'));
const NUM = require('./prototipo/numeros.js'), COR = { R: 'rubro', A: 'aureo', Z: 'anil', V: 'violeta' }, CL = { 'Lâmina': 'lamina', 'Guardião': 'guardiao', 'Atirador': 'atirador', 'Tecelão': 'tecelao' };
// números reais no nível em que a skill chega, com equipamento raro do nível e pontos divididos
const nums = (s, classe, par) => {
  const [nv, nome, el] = s.split('|'), n = NUM[nome], pts = (nv - 1) * 3, cs = par ? [...par] : ['R', 'A', 'Z', 'V'], m = {}; cs.forEach((c, i) => { m[COR[c]] = Math.floor(pts / cs.length) + (i < pts % cs.length ? 1 : 0); });
  const a = REG.atributos(heroi(REG, CL[classe], +nv, m, par && par === CLASSES.find((c) => c.nome === classe).ramos[1].par ? 'B' : 'A')), f = (e) => a.forcaCor[COR[e] || 'neutra'];
  const fc = el[1] ? Math.max(f(el[0]), f(el[1])) + (Math.min(f(el[0]), f(el[1])) - 1) * 0.6 : f(el[0]), fx = (v, k) => v.map((x) => Math.round(x * k * fc)).join(' a '), o = [];
  o.push(n.c + ' energia', n.r === 1 ? '1 vez por turno' : n.r ? 'espera ' + n.r + ' turnos' : 'pode repetir');
  if (n.t !== 'si') o.push(n.t === 'area' ? 'em volta' + (n.raio > 1 ? ', ' + n.raio + ' casas' : '') : 'alcance ' + (n.al[0] === n.al[1] || n.al[0] === 0 ? n.al[1] : n.al.join(' a ')));
  if (n.d) o.push('dano ' + fx(n.d, a.multDano) + (n.golpes ? ' por golpe' : ''));
  const e = n.planta || n.campo; if (e) o.push('dano ' + fx([e.dano], a.multDano));
  if (n.invocar) o.push('dano ' + fx(n.invocar.dano, a.multDano));
  if (n.escudo) o.push('escudo ' + fx(n.escudo, a.multEscudo)); if (n.quebra && n.quebra.escudo) o.push('escudo ' + fx([n.quebra.escudo], a.multEscudo));
  if (n.cura) o.push('cura ' + fx(n.cura, a.multCura)); if (n.regen) o.push('cura ' + fx([n.regen.valor], a.multCura) + ' por turno'); if (n.curaSi) o.push('cura ' + fx([n.curaSi], a.multCura));
  return o.join(' · ');
};
const q = (s) => { const [nv, nome, el, txt] = s.split('|'); return { nv, nome, el: [...el], txt }; };
const REA = Object.fromEntries(REACOES.map(([p, n, t]) => [p, { n, t }]));
// conferências: nada repetido, skill sempre dentro do par da subclasse
const nomes = new Set(), pares = new Set(); let total = 0;
for (const c of CLASSES) {
  if (c.tronco.length !== 12 || c.tronco.filter((s) => q(s).el[0] === 'N').length !== 4) throw 'tronco ' + c.nome;
  if ([...c.ramos[0].par + c.ramos[1].par].sort().join('') !== 'ARVZ') throw 'elementos ' + c.nome;
  for (const r of c.ramos) { pares.add(r.par); if (r.s.length !== 14) throw r.nome; for (const s of r.s) for (const e of q(s).el) if (!r.par.includes(e)) throw r.nome + ' ' + s; for (const e of r.par) if (r.s.filter((s) => q(s).el.join('') === e).length !== 5) throw r.nome + ' desequilibrada em ' + e;
    // quem quiser um elemento só enche a barra de 6: 5 da subclasse e 2 da base
    for (const e of r.par) if (r.s.concat(c.tronco).filter((s) => q(s).el.join('') === e).length !== 7) throw r.nome + ' não enche a barra só com ' + e; }
  for (const s of [...c.tronco, ...c.ramos.flatMap((r) => r.s)]) { const n = q(s).nome; if (nomes.has(n)) throw 'repetida ' + n; nomes.add(n); total++; }
}
if (pares.size !== 6) throw 'faltam pares';

const idImg = (n) => 'n_' + n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '_');
const tag = (e) => `<i class="t ${e}">${EL[e]}</i>`, lin = (c, par) => (s) => { const k = q(s); return `<li><small>${k.nv}</small><img src="../arte/habilidades/${idImg(k.nome)}.png" alt=""><div><b>${k.nome}</b>${k.el.map(tag).join('')}<p>${k.txt}</p><p class="n">${nums(s, c.nome, par)}</p></div></li>`; };
const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KROMATIKE: árvores de habilidades</title><style>
@import url('https://fonts.googleapis.com/css2?family=Jersey+15&display=swap');
*{box-sizing:border-box}body{margin:0;background:#17141b;color:#e9e1d2;font:15px/1.45 system-ui,sans-serif}main{max-width:1080px;margin:0 auto;padding:24px 18px 60px}
h1,h2,h3{font-family:'Jersey 15',system-ui,sans-serif;font-weight:400;line-height:1.05;margin:0;color:#ffe7a8}h1{font-size:38px}h2{font-size:32px;margin-top:44px}h3{font-size:24px}p{margin:4px 0}
.sub{color:#b9ae9c}.g{display:grid;gap:14px;margin-top:14px}.g4{grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr))}.g3{grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))}.g2{grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr))}
.b{background:#211c26;border:1px solid #3d3444;padding:14px 16px}.b.R{border-top:4px solid #e2543f}.b.A{border-top:4px solid #e8b02e}.b.Z{border-top:4px solid #3d8fdc}.b.V{border-top:4px solid #9a5ce0}
ul{list-style:none;margin:10px 0 0;padding:0}li img{width:48px;height:48px;image-rendering:pixelated}li{display:grid;grid-template-columns:24px 48px 1fr;gap:8px;padding:7px 0;border-top:1px solid #352d3b}li small{color:#b9ae9c;font-size:14px;padding-top:1px}li p{margin:1px 0 0;color:#cfc5b5;font-size:14px}li p.n{color:#ffe7a8;font-size:13px}
.tr ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));column-gap:28px}.marco{margin:12px 0 0;padding:8px 10px;background:#2e2633;color:#ffe7a8;font-size:14px}.marco+ul{margin-top:0}
.t{display:inline-block;font:12px/1.5 system-ui,sans-serif;padding:0 7px;margin-left:6px;vertical-align:1px}.t.N{background:#55505c;color:#fff}.t.R{background:#f3a99b;color:#3d0a12}.t.A{background:#f2cf6a;color:#3a2405}.t.Z{background:#a3d2ff;color:#0c1f4a}.t.V{background:#d3b1ff;color:#250d45}
</style></head><body><main><h1>Árvores de habilidades</h1><p class="sub">As skills que estão no jogo. Dano, cura e escudo aparecem no nível em que a skill chega, com equipamento raro daquele nível e pontos divididos entre os elementos.</p>
<h2>Como cada elemento se comporta</h2><div class="g g4">${ELEMENTOS.map(([e, est, r, t, u]) => `<section class="b ${e}"><h3>${EL[e]}</h3><p><b>${est}.</b> ${r}</p><p class="sub">${t}</p><p>${u}</p></section>`).join('')}</div>
<h2>O que acontece quando dois elementos se juntam</h2><p class="sub">A reação do seu par é liberada na evolução do nível 50.</p><div class="g g3">${REACOES.map(([p, n, t]) => `<section class="b"><h3>${n}</h3><p style="margin-left:-6px">${[...p].map(tag).join('')}</p><p class="sub">${t}</p></section>`).join('')}</div>
${CLASSES.map((c) => `<h2>${c.nome}</h2><p class="sub">${c.papel}</p><div class="g"><section class="b tr"><h3>Base, níveis 1 a 19</h3><ul>${c.tronco.map(lin(c)).join('')}</ul></section></div><div class="g g2">${c.ramos.map((r) => `<section class="b"><h3>${r.nome}</h3><p style="margin-left:-6px">${[...r.par].map(tag).join('')}</p><p class="sub">${r.jeito}</p><ul>${r.s.slice(0, 9).map(lin(c, r.par)).join('')}</ul><p class="marco">Nível 50: vira <b>${r.evolui}</b> e libera ${REA[r.par].n}</p><ul>${r.s.slice(9).map(lin(c, r.par)).join('')}</ul></section>`).join('')}</div>`).join('')}
</main></body></html>`;
fs.writeFileSync(path.join(__dirname, 'arvores.html'), html);

const L = (c, par) => (s) => { const k = q(s); return `| ${k.nv} | ${k.nome} | ${k.el.map((e) => EL[e]).join(' + ')} | ${k.txt} | ${nums(s, c.nome, par)} |`; }, T = '| Nível | Skill | Elemento | O que faz | Números |\n|---|---|---|---|---|\n';
fs.writeFileSync(path.join(__dirname, 'plano-classes-e-cores.md'), `# KROMATIKE: plano de classes, subclasses e elementos (versão 8, no jogo)

Gerado por \`node docs/arvores-dados.js\`. Não editar aqui: mudar os dados e gerar de novo. Versão para ler: \`docs/arvores.html\`.

**Situação em 22/12/2026:** aprovado e aplicado nas 4 classes, com as 144 imagens. **Aplicado sem teste, a pedido do Felipe: os testes ficam para quando ele pedir.** Os 11 reforços da versão 8 (Violeta do Arquimago, Anil do Guardião da Caça e Violeta do Olho de Falcão) também não foram medidos. A versão 1 (pintar skills) foi recusada e está em \`git stash\`.

## Decidido pelo Felipe
- Cada classe tem 2 subclasses no nível 20, e cada uma evolui no nível 50.
- A subclasse limita o personagem a 2 elementos, que são os das habilidades dela.
- Subclasse meio a meio: o jogador pode usar um elemento, o outro ou os dois, com skills mistas.
- Cada skill tem elemento fixo e mecânica própria. Cada elemento se comporta de um jeito.

## Como ficou
- Base com 4 skills neutras e 1 de cada elemento. Ao escolher a subclasse ficam as neutras e as dos 2 elementos dela, e as outras 2 fecham.
- Cada subclasse tem 14 skills: 5 de um elemento, 5 do outro e 4 mistas (níveis 30, 41, 57 e 60).
- Com um elemento só já dá para encher a barra: 5 da subclasse e 2 da base.
- Skill mista soma a cor mais forte inteira e 60% da outra. Por isso dividir pontos não prejudica.
- Os 2 elementos da subclasse sempre têm sinergia (+6%), em qualquer par.
- Toda skill com cor sai no máximo 1 vez por turno. Só os golpes neutros básicos repetem.

## Consertos na conta do jogo (o "hoje" abaixo é o jogo antes desta versão)
- Postura de Guarda: hoje multiplica a vida duas vezes (nível 60: 422 de escudo contra golpe de 85). Passa a 8% da vida.
- Runa de Escudo: mesmo defeito. Passa a 12% da vida.
- Destruidor: a passiva de +25% em alvo abaixo de 40% de vida está escrita, mas nunca foi programada.
- Energia do monstro: ele só ataca 1 vez por turno, então tirar energia quase não muda o golpe. O frio passa a tirar também 10% da força.
- Monstros batem igual até o nível 10 e sobem aos poucos até o 40: comum +40%, minichefe +25%, chefe +15%.
- Cura e escudo próprios de chefe e minichefe caem aos poucos até a metade no nível 40. Hoje alguns se recuperam mais rápido do que o Guardião e o Tecelão batem, e a luta não acaba.
- Invisível: hoje nenhum chefe te acerta. Passa a esconder só de quem está a mais de 2 casas. De perto, o golpe sai 30% mais fraco.
- Raid com 3 ou 4 jogadores: bate até 80% mais forte e o golpe especial também pega quem está a até 2 casas do alvo. Hoje só um jogador apanha, e tanque e curandeiro não fazem falta.
- Mestre das Lâminas: sai o roubo de vida da passiva (hoje 12%). Ele se curava quase tanto quanto apanhava.
- Execução (Cumprir a sentença): deixa de derrubar chefe na hora.
- Custo em vida passa a ser porcentagem. Número fixo não pesava nada no nível 60.

## Ferramentas
docs/prototipo/numeros.js é a tabela. montar.js grava as skills em src/regras.js (depois, rodar \`node supabase/montar-funcao.js\`). arte/skills/todas.js desenha as imagens. medir.js (comuns, minis e chefes), chefes.js (chefe a chefe), grupo.js (raids em grupo) e valeskill.js (valor de cada skill) medem.
- Depois do nível 60 são 20 skills para escolher 6. No total, ${total} skills e ${total} imagens.
- Pontos de cor: livres nos 4 elementos até o 20. Na escolha, os pontos dos elementos que fecharam voltam. Depois, a divisão é entre os 2 elementos.

## Elementos
${ELEMENTOS.map(([e, est, r, t, u]) => `- **${EL[e]} (${est}):** ${r}. ${t} ${u}`).join('\n')}

## Reações do nível 50
${REACOES.map(([p, n, t]) => `- **${n} (${[...p].map((e) => EL[e]).join(' + ')}):** ${t}`).join('\n')}

${CLASSES.map((c) => `## ${c.nome}\n${c.papel}.\n\n### Base\n${T}${c.tronco.map(L(c)).join('\n')}\n\n${c.ramos.map((r) => `### ${r.nome}, depois ${r.evolui} (${[...r.par].map((e) => EL[e]).join(' + ')})\n${r.jeito}\n\n${T}${r.s.map(L(c, r.par)).join('\n')}`).join('\n\n')}`).join('\n\n')}
`);
console.log('ok', total, 'skills,', nomes.size, 'nomes diferentes,', pares.size, 'pares');
