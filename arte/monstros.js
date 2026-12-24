// KROMATIKE: monstros no mesmo estilo dos personagens (modelo 3D em pixel, src/boneco.js).
// Criaturas que perderam a cor: cinza, osso e cinza-azulado, com só um brilho fraco nos olhos.
// Uso: node arte/monstros.js draco_crepusculo aranha (só esses; "todos" redesenha a lista inteira)  → arte/monstros/<tipo>.png e src/monstros-arte.js (origem de cada imagem)
const fs = require('fs');
const path = require('path');
const B = require('../src/boneco');
const { Img, salvar } = require('./pixel-util');

const { v, sdEllipsoid: elip, sdRoundCone: cone, sdRoundBox: caixaR, caixa, material: mat, emissivo, cena } = B.FORMAS;

const M = {
  cinza: mat('#9a968f'), cinzaEsc: mat('#77736e'), osso: mat('#cfc8b8'), ossoEsc: mat('#a9a192'),
  vazio: mat('#151219', { luz: '#151219', base: '#151219', sombra: '#151219' }),
  tinta: mat('#4b4954'), tintaEsc: mat('#33313b'), pedra: mat('#6a686e'), pedraEsc: mat('#55535a'),
  pano: mat('#4c4954'), panoEsc: mat('#3a3742'), manto: mat('#5e5a66'), madeira: mat('#a89e8c'),
  estandarte: mat('#6a5a78'),
  olhoPalido: emissivo('#d8d0f0'), olhoBrasa: emissivo('#ffd060'), brasa: emissivo('#f07a32'), brasaEsc: emissivo('#c8502a'),
  arenito: mat('#c8b48a'), arenitoEsc: mat('#9a8662'), luz: emissivo('#ffe08a'), asaLuz: mat('#e8d48a', { brilho: '#fff6d0' }), asaEsc: mat('#b89a50'), corpoMariposa: mat('#6a5a40'),
  casco: mat('#5a7a9a', { brilho: '#dff0ff' }), cascoEsc: mat('#3e5670'), geada: mat('#d8ecf8', { luz: '#ffffff' }), olhoGelo: emissivo('#bfe8ff'),
  agua: mat('#4a8ac0', { brilho: '#e8f6ff' }), aguaClara: mat('#7ab8e0'), espuma: emissivo('#d8f2ff'),
  sombra: mat('#2a2234'), sombraEsc: mat('#1c1624'), olhoVioleta2: emissivo('#d0a0ff'), aranha: mat('#3a2a44'), aranhaEsc: mat('#261c2e'), veneno: emissivo('#8aff9a'),
  pelBasalto: mat('#5a4a44'), carvao: mat('#3a302c'), carvaoEsc: mat('#2a2220'), olhoAzul: emissivo('#a8c0e0'), olhoVioleta: emissivo('#be96e6'),
  pena: mat('#5c5960'), penaEsc: mat('#3c3940'), bico: mat('#b8b0a0'),
  ouro: mat('#e6be58', { brilho: '#fff4c4' }), ouroEsc: mat('#a88232'),
  geloEsc: mat('#355a7e'), geloClaro: mat('#9ad4f5', { brilho: '#ffffff' }),
  cogumelo: mat('#7a4ca0', { brilho: '#d8b4ff' }), cogumeloEsc: mat('#4a2c66'), caule: mat('#d8cfb8'),
  magma: emissivo('#ff8a30'), magmaClaro: emissivo('#ffe070'),
  ferroEsc: mat('#4f5058'), ferroClaro: mat('#888a94'),
  cristalAzul: emissivo('#7ad8ff'), cristalRosa: emissivo('#ff7ad8'), cristalOuro: emissivo('#ffe07a'),
  marmore: mat('#ebe3d0', { brilho: '#ffffff' }), marmoreEsc: mat('#b8ae98'),
  obsidiana: mat('#201c28', { brilho: '#605478' }), carmesim: emissivo('#ff4252'),
};

// Desbotado: criatura pequena e curvada, corpo de cinza e uma máscara de louça rachada
function desbotado() {
  const { S, add_ } = cena();
  add_('pele', M.cinza, p => elip(p, v(0, 10, -1.2), v(5.4, 8, 5)));
  add_('pele', M.cinza, p => elip(p, v(0, 5.4, 0), v(5.8, 4.4, 5.4)));
  add_('pele', M.cinza, p => elip(p, v(0, 16, 0.4), v(4.2, 3.6, 4.4)));
  for (const s of [-1, 1]) {
    add_('pele', M.cinza, p => cone(p, v(s * 4.6, 14, 0.8), v(s * 7.4, 8, 3), 1.5, 1));
    add_('pele', M.cinza, p => cone(p, v(s * 7.4, 8, 3), v(s * 7.2, 1.8, 4.4), 1, 0.7));
    for (const d of [-0.8, 0, 0.8]) add_('x', M.cinzaEsc, p => cone(p, v(s * 7.2, 2, 4.4), v(s * 7.2 + d, 0.2, 5.6), 0.45, 0.15));
    add_('x', M.cinzaEsc, p => cone(p, v(s * 2.6, 5, 0), v(s * 3, 0.9, 1), 1.6, 1.2));
    add_('x', M.cinzaEsc, p => elip(p, v(s * 3.1, 0.8, 1.6), v(1.8, 0.9, 2.4)));
  }
  // tufos de cinza atrás da cabeça
  for (const [x, z, a] of [[-2.4, -2.4, 4], [0, -3.4, 6], [2.4, -2.4, 4.5], [0.8, -1, 3]]) add_('x', M.cinzaEsc, p => cone(p, v(x, 18, z), v(x * 1.4, 18 + a, z * 1.6 - 1), 1.2, 0.2));
  // máscara alongada, com órbitas fundas e uma rachadura
  add_('x', M.osso, p => elip(p, v(0, 16, 3.2), v(3.6, 4.4, 2.8)));
  for (const s of [-1, 1]) {
    add_('x', M.vazio, p => elip(p, v(s * 1.45, 16.8, 5.5), v(1.15, 1.6, 0.9)));
    add_('x', M.olhoPalido, p => elip(p, v(s * 1.45, 16.4, 5.75), v(0.28, 0.32, 0.3)));
  }
  add_('x', M.vazio, p => caixa(v(0.6, 20.2, 5.2), v(1.6, 15.2, 5.7), 0.16, 0.2)(p));
  add_('x', M.vazio, p => caixa(v(-1.4, 13.2, 5.4), v(1.2, 13, 5.5), 0.16, 0.25)(p));
  S.raio = 12; S.alto = 28;
  return S;
}

// Borrão: mancha de tinta que flutua, com a boca aberta para cuspir
function borrao() {
  const { S, add_ } = cena();
  add_('pele', M.tinta, p => elip(p, v(0, 18, 0), v(6.6, 7.6, 6)));
  add_('pele', M.tinta, p => cone(p, v(0, 13, -0.8), v(0.8, 5, -2.6), 4.3, 1.1));
  add_('pele', M.tinta, p => cone(p, v(0.8, 5, -2.6), v(-0.4, 1.4, -2), 1.1, 0.45));
  for (const s of [-1, 1]) add_('pele', M.tinta, p => cone(p, v(s * 5.6, 17, 0.5), v(s * 8.6, 12.5, 2.2), 1.5, 0.5));
  // pingos que caem do corpo
  for (const [x, y, z, r] of [[-3.6, 10.6, 2.4, 0.9], [3.2, 9.6, 1.6, 0.75], [-1.2, 6.2, 1.8, 0.6]]) add_('x', M.tintaEsc, p => elip(p, v(x, y, z), v(r, r * 1.5, r)));
  // boca
  add_('x', M.vazio, p => elip(p, v(0, 15.9, 5.3), v(3.1, 2.1, 1.2)));
  add_('x', M.olhoAzul, p => elip(p, v(0, 15.6, 5.2), v(1.4, 0.7, 0.6)));
  // três olhos tortos
  for (const [x, y, z] of [[-2.2, 20.8, 5.1], [1.9, 21.4, 5.0], [-0.1, 23.4, 4.4]]) {
    add_('x', M.vazio, p => elip(p, v(x, y, z), v(0.95, 0.95, 0.6)));
    add_('x', M.olhoPalido, p => elip(p, v(x, y, z + 0.45), v(0.4, 0.4, 0.3)));
  }
  S.raio = 13; S.alto = 30;
  return S;
}

// Desbotado Grande: brutamontes curvado, punhos no chão e placas de pedra nas costas
function grande() {
  const { S, add_ } = cena();
  add_('pele', M.cinzaEsc, p => elip(p, v(0, 21, -1.5), v(10.5, 9.6, 8.2)));
  add_('pele', M.cinzaEsc, p => elip(p, v(0, 14.5, 0.5), v(8.4, 6.4, 7)));
  for (const s of [-1, 1]) {
    add_('pele', M.cinzaEsc, p => cone(p, v(s * 9.4, 25, 0.6), v(s * 13.4, 15, 3.6), 4.3, 3.5));
    add_('pele', M.cinzaEsc, p => cone(p, v(s * 13.4, 15, 3.6), v(s * 13.8, 5.5, 5.8), 3.5, 3.9));
    add_('x', M.pedraEsc, p => elip(p, v(s * 13.9, 3.6, 6.4), v(4.6, 3.6, 4.6)));
    add_('pele', M.cinzaEsc, p => cone(p, v(s * 4.8, 11, -1.5), v(s * 5.6, 2.6, -0.6), 3.6, 3));
    add_('x', M.pedraEsc, p => elip(p, v(s * 5.8, 1.4, 0.2), v(3.4, 1.6, 3.8)));
  }
  // placas de pedra nas costas
  for (const [x, y, z, rx] of [[0, 29.5, -6.5, 6.4], [-5.6, 25, -8.2, 3.6], [5.4, 25.4, -8, 3.8], [0, 22.6, -9.3, 4.4]]) {
    add_('x', M.pedra, p => caixaR(p, v(x, y, z), v(rx, 2.4, 1.4), 0.9));
  }
  // cabeça pequena e afundada
  add_('x', M.osso, p => elip(p, v(0, 25.6, 6.6), v(4.2, 4, 3.4)));
  for (const s of [-1, 1]) {
    add_('x', M.vazio, p => elip(p, v(s * 1.55, 26.4, 9.2), v(1.25, 1.5, 0.9)));
    add_('x', M.olhoPalido, p => elip(p, v(s * 1.55, 26, 9.6), v(0.3, 0.32, 0.3)));
  }
  add_('x', M.vazio, p => caixa(v(-1.4, 29.4, 9), v(-0.3, 24.4, 9.8), 0.18, 0.2)(p));
  add_('x', M.vazio, p => caixa(v(-2, 23.6, 9.3), v(2, 23.4, 9.4), 0.16, 0.25)(p));
  S.raio = 21; S.alto = 36;
  return S;
}

// Arauto Desbotado: arauto alto de capuz e máscara, com um estandarte sem cor
function arauto() {
  const { S, add_ } = cena();
  // túnica e barra rasgada
  add_('x', M.pano, p => cone(p, v(0, 4.5, 0), v(0, 34, 0), 9, 5.4));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, x = Math.sin(a) * 8.4, z = Math.cos(a) * 8.4;
    add_('x', M.panoEsc, p => caixa(v(x, 5, z), v(x * 1.06, 0.6 + (i % 3) * 0.9, z * 1.06), 1.6, 0.5, 0.2, [0, 0, 1])(p));
  }
  // manto nos ombros
  add_('x', M.manto, p => elip(p, v(0, 37, -0.4), v(9.2, 4.6, 6.6)));
  add_('x', M.manto, p => cone(p, v(0, 36, -3), v(0, 16, -7.5), 6.5, 4.6));
  // capuz e máscara
  add_('x', M.panoEsc, p => elip(p, v(0, 45.2, -0.8), v(5.7, 6.6, 5.8)));
  add_('x', M.panoEsc, p => cone(p, v(0, 50, -1.6), v(0, 54.5, -4.2), 2.2, 0.4));
  add_('x', M.osso, p => elip(p, v(0, 44.4, 3.4), v(3.6, 4.6, 2.4)));
  for (const s of [-1, 1]) {
    add_('x', M.vazio, p => caixa(v(s * 0.6, 45.6, 5.5), v(s * 2.3, 45.2, 5.3), 0.45, 0.3)(p));
    add_('x', M.olhoVioleta, p => elip(p, v(s * 1.45, 45.35, 5.75), v(0.75, 0.26, 0.25)));
  }
  add_('x', M.vazio, p => caixa(v(0, 42.4, 5.6), v(0, 40.6, 5.3), 0.18, 0.2)(p));
  // mangas e mãos
  for (const s of [-1, 1]) {
    const mao = s < 0 ? v(-8.4, 26, 3.2) : v(9.4, 29.5, 3.8);
    add_('x', M.manto, p => cone(p, v(s * 7.4, 36.5, 0), mao, 2.4, 1.9));
    add_('x', M.ossoEsc, p => elip(p, mao, v(1.3, 1.5, 1.3)));
  }
  // estandarte: haste de madeira clara e uma flâmula desbotada com uma runa
  add_('x', M.madeira, p => caixa(v(9.4, 0, 3.8), v(9.4, 60, 3.8), 0.55, 0.55, 0.25)(p));
  add_('x', M.madeira, p => caixa(v(12.6, 57.4, 3.8), v(4.4, 57.4, 3.8), 0.45, 0.45, 0.2)(p));
  add_('x', M.estandarte, p => caixaR(p, v(8.5, 50.5, 4.4), v(3.6, 6.2, 0.25), 0.2));
  add_('x', M.estandarte, p => caixa(v(10.6, 44.5, 4.4), v(10.2, 41.4, 4.4), 1.4, 0.25, 0.2)(p));
  add_('x', M.estandarte, p => caixa(v(6.6, 44.5, 4.4), v(6.9, 41.8, 4.4), 1.4, 0.25, 0.2)(p));
  add_('x', M.olhoVioleta, p => caixaR(p, v(8.5, 51, 4.75), v(0.3, 2.6, 0.15), 0.1));
  add_('x', M.olhoVioleta, p => caixaR(p, v(8.5, 51.6, 4.75), v(1.6, 0.3, 0.15), 0.1));
  S.raio = 16; S.alto = 62;
  return S;
}

// Salamandra de cinza: lagarto de pele de basalto com brasas nas costas
function salamandra() {
  const { S, add_ } = cena();
  add_('pele', M.pelBasalto, p => elip(p, v(0, 4.2, 0), v(3.4, 2.6, 7)));
  add_('pele', M.pelBasalto, p => elip(p, v(0, 5.4, 7.6), v(2.7, 2.2, 3.4)));
  add_('pele', M.pelBasalto, p => cone(p, v(0, 4, -6), v(1.5, 2, -16), 2.3, 0.4));
  for (const [x, z] of [[-1, 4.5], [1, 4.5], [-1, -3.5], [1, -3.5]]) add_('x', M.pelBasalto, p => cone(p, v(x * 2.6, 3.4, z), v(x * 4.6, 0.4, z + 1), 1.0, 0.7));
  for (let i = 0; i < 6; i++) add_('x', i % 2 ? M.brasa : M.brasaEsc, p => cone(p, v(0, 6.2, 5 - i * 2.4), v(0, 8.2 - i * 0.2, 4.4 - i * 2.4), 0.8, 0.2));
  for (const s of [-1, 1]) add_('x', M.olhoBrasa, p => elip(p, v(s * 1.9, 6.4, 9.6), v(0.5, 0.45, 0.4)));
  add_('x', M.brasa, p => elip(p, v(0, 4.6, 10.9), v(1.1, 0.5, 0.4)));
  S.raio = 18; S.alto = 14;
  return S;
}
// Cão de brasa: cão de carvão com rachaduras acesas e juba de fogo
function caoBrasa() {
  const { S, add_ } = cena();
  add_('pele', M.carvao, p => elip(p, v(0, 9.5, -0.5), v(3.6, 3.4, 7)));
  add_('pele', M.carvao, p => elip(p, v(0, 11, 4.5), v(3.8, 3.8, 3.6)));
  add_('pele', M.carvao, p => elip(p, v(0, 14, 7.8), v(2.8, 2.7, 3.2)));
  add_('pele', M.carvao, p => cone(p, v(0, 13.2, 9.5), v(0, 12.4, 12.6), 1.7, 1.1));
  for (const [x, z] of [[-1, 4.5], [1, 4.5], [-1, -4.5], [1, -4.5]]) add_('pele', M.carvao, p => cone(p, v(x * 2.2, 8, z), v(x * 2.4, 0.6, z + 0.6), 1.3, 0.9));
  for (const s of [-1, 1]) add_('x', M.carvaoEsc, p => cone(p, v(s * 1.8, 16, 7.2), v(s * 2.4, 19, 6.2), 0.9, 0.2));
  add_('x', M.carvao, p => cone(p, v(0, 10.5, -7), v(0, 14, -11), 1.0, 0.3));
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.45; add_('x', i % 2 ? M.brasa : M.brasaEsc, p => cone(p, v(Math.sin(a) * 2.6, 13.5, 4.6 + Math.cos(a) * 0.6 - 1), v(Math.sin(a) * 3.6, 17.5 - Math.abs(i - 3) * 0.6, 3.2), 0.9, 0.2)); }
  for (const [a, b] of [[v(-3.4, 9, 2), v(-3.3, 11, -3)], [v(3.4, 8.5, -1), v(3.2, 10.5, -5)]]) add_('x', M.brasa, caixa(a, b, 0.3, 0.3, 0.1, [0, 1, 0]));
  for (const s of [-1, 1]) add_('x', M.olhoBrasa, p => elip(p, v(s * 1.4, 14.8, 10.4), v(0.45, 0.4, 0.35)));
  S.raio = 17; S.alto = 22;
  return S;
}

// Sentinela de pedra: estátua de arenito que ainda guarda Solária, com uma fresta de luz no rosto
function sentinela() {
  const { S, add_ } = cena();
  add_('x', M.arenito, p => caixaR(p, v(0, 15, 0), v(5.6, 6.5, 3.8), 1.2));
  add_('x', M.arenitoEsc, p => caixaR(p, v(0, 7, 0), v(4.4, 2.4, 3.2), 0.9));
  for (const s of [-1, 1]) {
    add_('x', M.arenito, p => caixaR(p, v(s * 2.4, 2.6, 0), v(1.8, 2.6, 2.4), 0.7));
    add_('x', M.arenito, p => caixaR(p, v(s * 7.6, 17.5, 0.4), v(2.2, 2.6, 2.4), 0.8));
    add_('x', M.arenitoEsc, p => caixaR(p, v(s * 8, 10.8, 1.2), v(1.9, 4.2, 2), 0.7));
    add_('x', M.arenito, p => elip(p, v(s * 8.1, 6, 1.8), v(2.3, 2, 2.3)));
  }
  add_('x', M.arenito, p => caixaR(p, v(0, 24.4, 0.4), v(3, 3.2, 2.8), 0.9));
  add_('x', M.luz, p => caixaR(p, v(0, 24.8, 3.75), v(2.1, 0.4, 0.25), 0.1));
  add_('x', M.luz, p => elip(p, v(0, 15.5, 5.0), v(1.4, 1.4, 0.35)));
  for (const [a, b] of [[v(-3, 19, 4.95), v(-1, 13, 5.0)], [v(3.6, 12, 4.95), v(1.6, 17, 5.0)]]) add_('x', M.arenitoEsc, caixa(a, b, 0.25, 0.2, 0.05, [0, 0, 1]));
  S.raio = 13; S.alto = 30;
  return S;
}
// Mariposa de luz: inseto grande que flutua, com asas douradas que soltam pó brilhante
function mariposa() {
  const { S, add_ } = cena();
  add_('x', M.corpoMariposa, p => elip(p, v(0, 13, 0), v(1.6, 4.2, 1.6)));
  add_('x', M.corpoMariposa, p => elip(p, v(0, 17.6, 0.6), v(1.5, 1.5, 1.5)));
  for (const s of [-1, 1]) {
    add_('x', M.asaLuz, p => Math.max(elip(p, v(s * 6.4, 16, -0.4), v(6.2, 4.6, 0.6)), -elip(p, v(s * 11.5, 12, -0.4), v(2.4, 2.4, 2))));
    add_('x', M.asaEsc, p => elip(p, v(s * 4.6, 10.4, -0.2), v(3.8, 3, 0.5)));
    add_('x', M.luz, p => elip(p, v(s * 6.6, 16.6, 0.15), v(1.3, 1.3, 0.2)));
    add_('x', M.corpoMariposa, p => cone(p, v(s * 0.6, 18.8, 1.4), v(s * 2.8, 22, 2.6), 0.25, 0.15));
  }
  for (const [x, y, z] of [[-3, 6.6, 1], [2.4, 4.6, -0.6], [0.6, 2.4, 1.2]]) add_('x', M.luz, p => elip(p, v(x, y, z), v(0.45, 0.45, 0.45)));
  S.raio = 15; S.alto = 26;
  return S;
}

// Caranguejo de geada: casco azul com crosta de gelo e garras grandes
function caranguejo() {
  const { S, add_ } = cena();
  add_('x', M.casco, p => elip(p, v(0, 6, 0), v(8, 3.6, 6.2)));
  add_('x', M.geada, p => Math.max(elip(p, v(0, 6.6, -0.6), v(7.4, 3.4, 5.6)), 8 - p[1]));
  for (const [x, z] of [[-2.4, 1], [2.4, 0.4], [0, -2.6], [-4, -1.6]]) add_('x', M.geada, p => cone(p, v(x, 8.6, z), v(x * 1.1, 10.8, z), 0.8, 0.2));
  for (const s of [-1, 1]) {
    for (const k of [-1, 0, 1]) add_('x', M.cascoEsc, p => cone(p, v(s * 6, 4.6, k * 2.6), v(s * 10, 0.4, k * 3.4), 0.8, 0.5));
    add_('x', M.cascoEsc, p => cone(p, v(s * 5.4, 6, 4.4), v(s * 7.4, 7.4, 8.4), 1.1, 0.9));
    add_('x', M.casco, p => elip(p, v(s * 7.6, 8.2, 10), v(2.6, 2.2, 3)));
    add_('x', M.cascoEsc, p => cone(p, v(s * 7.2, 9.2, 12.2), v(s * 6.4, 10.4, 14.2), 0.9, 0.3));
    add_('x', M.cascoEsc, p => cone(p, v(s * 1.6, 8.4, 5.2), v(s * 1.8, 11, 6), 0.3, 0.25));
    add_('x', M.olhoGelo, p => elip(p, v(s * 1.8, 11.3, 6.1), v(0.6, 0.6, 0.6)));
  }
  S.raio = 17; S.alto = 16;
  return S;
}
// Espírito da maré: corpo de água que flutua, com uma onda de espuma na cabeça
function espirito() {
  const { S, add_ } = cena();
  add_('pele', M.agua, p => elip(p, v(0, 15, 0), v(5.2, 7, 4.6)));
  add_('pele', M.agua, p => cone(p, v(0, 10, -0.5), v(1.2, 2, -3), 4.4, 0.8));
  for (const s of [-1, 1]) add_('pele', M.agua, p => cone(p, v(s * 4.4, 15, 0.8), v(s * 7.6, 10.6, 2.8), 1.5, 0.6));
  add_('x', M.aguaClara, p => elip(p, v(-1.4, 17, 3.2), v(2.4, 3.2, 1.4)));
  add_('x', M.espuma, p => cone(p, v(-3.4, 21, -0.5), v(3.6, 23.6, -2.4), 1.6, 0.4));
  add_('x', M.espuma, p => cone(p, v(3.6, 23.6, -2.4), v(5, 21, -1), 0.6, 0.3));
  for (const s of [-1, 1]) add_('x', M.olhoGelo, p => elip(p, v(s * 1.7, 16.6, 4.3), v(0.55, 0.8, 0.4)));
  for (const [x, y, z] of [[-3.2, 5.2, 1.6], [2.6, 3.4, 0.8], [0, 1.6, 2]]) add_('x', M.espuma, p => elip(p, v(x, y, z), v(0.5, 0.5, 0.5)));
  S.raio = 13; S.alto = 28;
  return S;
}

// Sombra: vulto de capa rasgada que flutua, só os olhos acesos
function sombraM() {
  const { S, add_ } = cena();
  add_('x', M.sombra, p => cone(p, v(0, 6, 0), v(0, 22, 0), 6.4, 3.6));
  add_('x', M.sombra, p => elip(p, v(0, 24.5, 0.2), v(4, 4.4, 4)));
  add_('x', M.sombraEsc, p => elip(p, v(0, 24, 2.4), v(2.8, 3, 1.8)));
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, x = Math.sin(a) * 5.4, z = Math.cos(a) * 5.4; add_('x', M.sombraEsc, p => cone(p, v(x, 7, z), v(x * 1.2, 1 + (i % 3) * 1.4, z * 1.2), 1.3, 0.2)); }
  for (const s of [-1, 1]) { add_('x', M.sombra, p => cone(p, v(s * 4.6, 19, 0.6), v(s * 8.6, 12, 3), 1.6, 0.6)); add_('x', M.olhoVioleta2, p => elip(p, v(s * 1.3, 24.4, 3.9), v(0.6, 0.35, 0.3))); }
  S.raio = 13; S.alto = 30;
  return S;
}
// Aranha de veneno: corpo violeta escuro, oito patas e manchas verdes acesas
function aranhaM() {
  const { S, add_ } = cena();
  add_('x', M.aranha, p => elip(p, v(0, 6.5, -3), v(5, 4.2, 5.6)));
  add_('x', M.aranha, p => elip(p, v(0, 6, 3.4), v(3.2, 2.8, 3)));
  for (const [x, z] of [[-1.6, -4], [1.4, -2], [0, -6]]) add_('x', M.veneno, p => elip(p, v(x, 10.4, z), v(0.9, 0.5, 0.9)));
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const z = 4 - k * 2.4, joelho = v(s * 7.5, 9.5, z + 0.6), pe = v(s * 10.5, 0.4, z * 1.25);
    add_('x', M.aranhaEsc, p => cone(p, v(s * 2.6, 6, z * 0.6 + 1), joelho, 0.75, 0.55));
    add_('x', M.aranhaEsc, p => cone(p, joelho, pe, 0.55, 0.25));
  }
  for (const s of [-1, 1]) { add_('x', M.veneno, p => elip(p, v(s * 1.1, 7, 6.1), v(0.45, 0.45, 0.35))); add_('x', M.aranhaEsc, p => cone(p, v(s * 0.8, 5, 6), v(s * 0.6, 3, 7.4), 0.45, 0.2)); }
  S.raio = 15; S.alto = 14;
  return S;
}

// Corvo das Cinzas: ave cinzenta que paira com asas abertas e olhos pálidos
function corvoCinza() {
  const { S, add_ } = cena();
  add_('pele', M.pena, p => elip(p, v(0, 15, 0), v(3.2, 4.2, 5.2)));
  add_('pele', M.penaEsc, p => elip(p, v(0, 19.6, 3.6), v(2.4, 2.5, 2.8)));
  add_('x', M.bico, p => cone(p, v(0, 19.2, 6), v(0, 18.2, 9.6), 1.1, 0.25));
  add_('pele', M.penaEsc, p => cone(p, v(0, 13.5, -4.5), v(0, 11.5, -10.5), 2.4, 0.8));
  for (const s of [-1, 1]) {
    add_('pele', M.pena, p => caixaR(p, v(s * 8.2, 17.5, -0.5), v(5.8, 1.1, 3.2), 0.7));
    add_('pele', M.penaEsc, p => cone(p, v(s * 12, 17.5, -0.8), v(s * 15.5, 19.5, -2), 1.4, 0.3));
    add_('x', M.olhoPalido, p => elip(p, v(s * 1.4, 20.1, 5.6), v(0.45, 0.45, 0.35)));
    add_('x', M.penaEsc, p => cone(p, v(s * 1.4, 11, 0.5), v(s * 1.8, 7.5, 1.6), 0.5, 0.3));
  }
  S.raio = 18; S.alto = 25;
  return S;
}

// Lobo Desbotado: fera magra de cinza com máscara de osso e espinhos nas costas
function loboDesbotado() {
  const { S, add_ } = cena();
  add_('pele', M.cinzaEsc, p => elip(p, v(0, 10.5, -1), v(3.6, 3.8, 8.2)));
  add_('pele', M.cinza, p => elip(p, v(0, 12.2, 5.2), v(4.1, 4.2, 3.8)));
  add_('x', M.osso, p => elip(p, v(0, 15.2, 9), v(2.8, 2.8, 3.4)));
  add_('x', M.osso, p => cone(p, v(0, 14.2, 11.2), v(0, 13.4, 14.8), 1.6, 0.9));
  for (const [x, z] of [[-1, 5.2], [1, 5.2], [-1, -5.5], [1, -5.5]]) add_('pele', M.cinzaEsc, p => cone(p, v(x * 2.4, 9, z), v(x * 2.5, 0.6, z + 0.5), 1.35, 0.85));
  for (const s of [-1, 1]) {
    add_('x', M.cinzaEsc, p => cone(p, v(s * 1.8, 17.4, 8.2), v(s * 2.4, 21.4, 7.4), 0.9, 0.2));
    add_('x', M.vazio, p => elip(p, v(s * 1.4, 15.8, 11.5), v(0.75, 0.7, 0.55)));
    add_('x', M.olhoAzul, p => elip(p, v(s * 1.4, 15.8, 11.9), v(0.35, 0.32, 0.3)));
  }
  add_('pele', M.cinza, p => cone(p, v(0, 11.5, -8.5), v(0, 15.5, -13.5), 1.3, 0.35));
  for (let i = 0; i < 5; i++) add_('x', M.ossoEsc, p => cone(p, v(0, 14.4 - i * 0.4, 4 - i * 2.5), v(0, 17.2 - i * 0.4, 3 - i * 2.5), 0.7, 0.15));
  S.raio = 18; S.alto = 24;
  return S;
}

// Espectro de Tinta: vulto alto que escorre tinta e carrega uma coroa quebrada
function espectroTinta() {
  const { S, add_ } = cena();
  add_('pele', M.tinta, p => cone(p, v(0, 5, 0), v(0, 26, 0), 6.2, 3.8));
  add_('pele', M.tintaEsc, p => elip(p, v(0, 29, 0.4), v(4.2, 4.8, 4.2)));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add_('x', M.osso, p => cone(p, v(Math.sin(a) * 3.4, 32.5, Math.cos(a) * 3.4 + 0.4), v(Math.sin(a) * 3.8, 36.2 + (i % 2) * 1.4, Math.cos(a) * 3.8 + 0.4), 0.65, 0.18));
  }
  for (const s of [-1, 1]) {
    add_('pele', M.tinta, p => cone(p, v(s * 4.5, 22, 0.6), v(s * 9.5, 16, 4.2), 1.7, 0.7));
    add_('x', M.olhoAzul, p => elip(p, v(s * 1.5, 29.4, 4.2), v(0.8, 0.45, 0.35)));
  }
  for (const [x, y, z] of [[-4.2, 4.2, 2], [3.6, 3.2, -1], [0.4, 2.2, 3.4]]) add_('x', M.tintaEsc, p => elip(p, v(x, y, z), v(1.1, 1.8, 1.1)));
  S.raio = 14; S.alto = 40;
  return S;
}

// Golem de Basalto: colosso de rocha vulcânica com núcleo de magma exposto
function golemBrasa() {
  const { S, add_ } = cena();
  add_('x', M.carvao, p => caixaR(p, v(0, 19, 0), v(7.4, 7.6, 5.4), 1.8));
  add_('x', M.magma, p => elip(p, v(0, 19.5, 5.2), v(2.6, 2.8, 1.1)));
  add_('x', M.magmaClaro, p => elip(p, v(0, 19.5, 5.8), v(1.3, 1.4, 0.6)));
  add_('x', M.carvaoEsc, p => caixaR(p, v(0, 9.5, 0), v(5.4, 3.2, 4.2), 1.2));
  for (const s of [-1, 1]) {
    add_('x', M.carvao, p => caixaR(p, v(s * 3.4, 3.4, 0), v(2.4, 3.4, 3), 0.9));
    add_('x', M.pelBasalto, p => elip(p, v(s * 10.2, 23, 0.4), v(3.6, 3.8, 3.6)));
    add_('x', M.carvao, p => cone(p, v(s * 10.6, 20, 0.8), v(s * 11.4, 8, 3.2), 3.1, 3.6));
    add_('x', M.brasa, p => elip(p, v(s * 11.6, 5.5, 4.4), v(2.8, 2.4, 2.8)));
  }
  add_('x', M.carvao, p => caixaR(p, v(0, 29.5, 0.8), v(3.6, 3.2, 3.2), 1));
  for (const s of [-1, 1]) add_('x', M.olhoBrasa, p => elip(p, v(s * 1.4, 30, 4.1), v(0.75, 0.45, 0.35)));
  S.raio = 18; S.alto = 36;
  return S;
}

// Falcão Solar: ave radiante de Solária com penas douradas e aura luminosa
function falcaoSolar() {
  const { S, add_ } = cena();
  add_('x', M.ouro, p => elip(p, v(0, 16, 0), v(3.4, 4.6, 5.4)));
  add_('x', M.ouro, p => elip(p, v(0, 21.2, 3.2), v(2.4, 2.5, 2.8)));
  add_('x', M.luz, p => cone(p, v(0, 22.8, 2.4), v(0, 26.2, 0.2), 1.3, 0.2));
  add_('x', M.ouroEsc, p => cone(p, v(0, 20.6, 5.6), v(0, 19.6, 9), 1, 0.2));
  add_('x', M.ouroEsc, p => cone(p, v(0, 13.8, -4.6), v(0, 12, -11), 2.8, 0.9));
  for (const s of [-1, 1]) {
    add_('x', M.asaLuz, p => caixaR(p, v(s * 8.4, 18.2, -0.4), v(6.2, 1.1, 3.6), 0.7));
    add_('x', M.luz, p => cone(p, v(s * 12.6, 18.4, -0.6), v(s * 16.5, 21.4, -2), 1.5, 0.3));
    add_('x', M.luz, p => elip(p, v(s * 1.4, 21.6, 5.4), v(0.45, 0.45, 0.35)));
  }
  S.raio = 19; S.alto = 29;
  return S;
}

// Serpente de Geada: serpente marinha erguida de escamas azuis e crista de gelo
function serpenteGelo() {
  const { S, add_ } = cena();
  add_('x', M.geloEsc, p => elip(p, v(0, 3.6, 0), v(7.2, 3.2, 6.8)));
  add_('x', M.casco, p => cone(p, v(2.6, 5, -1), v(-1.6, 15, 0.6), 3.2, 2.6));
  add_('x', M.casco, p => cone(p, v(-1.6, 15, 0.6), v(0.4, 24, 3.2), 2.6, 2.2));
  add_('x', M.geloClaro, p => elip(p, v(0.4, 25.4, 5.6), v(3.1, 2.5, 4.2)));
  for (const s of [-1, 1]) {
    add_('x', M.geada, p => cone(p, v(s * 2.4, 26.2, 3.6), v(s * 5.2, 30.2, 1), 1.1, 0.2));
    add_('x', M.olhoGelo, p => elip(p, v(s * 1.7, 26.2, 8.6), v(0.6, 0.5, 0.4)));
  }
  for (let i = 0; i < 4; i++) add_('x', M.geada, p => cone(p, v(-1 + i * 0.4, 11 + i * 3.8, -1.6 + i * 0.8), v(-1 + i * 0.4, 12.2 + i * 3.8, -4.6 + i * 0.8), 0.9, 0.2));
  S.raio = 13; S.alto = 33;
  return S;
}

// Cogumelo Errante: fungo de Vespéria com chapéu violeta brilhante e esporos verdes
function cogumeloEsporo() {
  const { S, add_ } = cena();
  add_('pele', M.caule, p => cone(p, v(0, 3.6, 0), v(0, 14, 0), 4.2, 3));
  for (const s of [-1, 1]) {
    add_('pele', M.caule, p => cone(p, v(s * 2.2, 4, 0.4), v(s * 2.8, 0.6, 1.2), 1.4, 1.1));
    add_('pele', M.caule, p => cone(p, v(s * 3.6, 10, 0.6), v(s * 6.4, 7.6, 2.2), 1.1, 0.6));
    add_('x', M.veneno, p => elip(p, v(s * 1.3, 10.6, 3.2), v(0.55, 0.65, 0.4)));
  }
  add_('x', M.cogumelo, p => Math.max(elip(p, v(0, 15.5, 0), v(9.2, 6.2, 9.2)), 14.2 - p[1]));
  add_('x', M.cogumeloEsc, p => elip(p, v(0, 14.3, 0), v(8.2, 1.2, 8.2)));
  for (const [x, y, z, r] of [[-4.2, 19, 3.6, 1.3], [4.4, 18.6, 3.2, 1.2], [0, 21.2, 1, 1.4], [-2.5, 19.8, -4.4, 1.1], [3.2, 19.2, -3.8, 1.2]]) {
    add_('x', M.veneno, p => elip(p, v(x, y, z), v(r, r * 0.7, r)));
  }
  S.raio = 13; S.alto = 25;
  return S;
}

// Guardião da Cripta (Mini-Chefe): cavaleiro de pedra cinza com elmo rachado e escudo pesado
function guardiaoCinza() {
  const { S, add_ } = cena();
  add_('x', M.ferroEsc, p => caixaR(p, v(0, 21, 0), v(6.6, 7.8, 4.6), 1.4));
  add_('x', M.panoEsc, p => cone(p, v(0, 10, 0), v(0, 15, 0), 6.2, 5.2));
  for (const s of [-1, 1]) {
    add_('x', M.ferroEsc, p => caixaR(p, v(s * 2.8, 4.6, 0), v(2.1, 4.6, 2.5), 0.7));
    add_('x', M.ferroClaro, p => elip(p, v(s * 8.4, 26, 0), v(3.2, 3.2, 3.2)));
    add_('x', M.ferroEsc, p => cone(p, v(s * 8.8, 24, 0.5), v(s * 9.6, 14, 3.2), 2.2, 1.8));
  }
  // elmo com fenda luminosa
  add_('x', M.ferroClaro, p => caixaR(p, v(0, 33.4, 0.2), v(3.6, 4.2, 3.6), 1.1));
  add_('x', M.olhoVioleta, p => caixaR(p, v(0, 33.8, 4), v(2.5, 0.45, 0.3), 0.1));
  // escudo grande na esquerda
  add_('x', M.pedra, p => caixaR(p, v(-10.5, 16, 4.8), v(1.2, 9.6, 5.2), 0.6));
  add_('x', M.olhoVioleta, p => caixaR(p, v(-11.6, 16.5, 4.8), v(0.25, 3.8, 0.5), 0.1));
  // espada pesada na direita
  add_('x', M.ferroClaro, p => caixa(v(10, 14, 3.6), v(11.2, 40, 5.2), 1.4, 0.4, 0.2)(p));
  add_('x', M.osso, p => caixa(v(7.4, 15.5, 3.6), v(12.8, 15.5, 3.6), 0.6, 0.6, 0.2)(p));
  S.raio = 16; S.alto = 44;
  return S;
}

// Senhor da Fornalha (Chefe de Brasaforte): colosso demoníaco de carvão, chifres e martelo de brasa
function senhorBrasa() {
  const { S, add_ } = cena();
  add_('x', M.carvao, p => caixaR(p, v(0, 26, 0), v(9.4, 9.8, 6.4), 2.2));
  add_('x', M.magma, p => elip(p, v(0, 26.5, 6.4), v(3.8, 4.2, 1.2)));
  add_('x', M.magmaClaro, p => elip(p, v(0, 26.5, 7.1), v(2, 2.2, 0.7)));
  add_('x', M.carvaoEsc, p => caixaR(p, v(0, 13, 0), v(6.8, 4.2, 5), 1.4));
  for (const s of [-1, 1]) {
    add_('x', M.carvao, p => caixaR(p, v(s * 4.2, 4.8, 0), v(2.8, 4.8, 3.6), 1));
    add_('x', M.carvaoEsc, p => elip(p, v(s * 12.4, 32, 0.4), v(4.4, 4.6, 4.4)));
    add_('x', M.brasa, p => cone(p, v(s * 13.6, 35.6, 0), v(s * 16.4, 41.2, -1), 1.5, 0.25));
    add_('x', M.carvao, p => cone(p, v(s * 13, 28, 0.8), v(s * 14, 14, 4.2), 3.6, 3.2));
    add_('x', M.brasa, p => elip(p, v(s * 14.2, 12.2, 5), v(3, 2.6, 3)));
  }
  // cabeça e chifres
  add_('x', M.carvao, p => elip(p, v(0, 39.5, 1), v(4.6, 4.8, 4.6)));
  for (const s of [-1, 1]) {
    add_('x', M.brasa, p => cone(p, v(s * 3.6, 42, 0.6), v(s * 9.5, 49.5, -1.2), 1.8, 0.3));
    add_('x', M.magmaClaro, p => elip(p, v(s * 1.8, 40.2, 5.2), v(1.1, 0.55, 0.4)));
  }
  // martelo de forja em brasa
  add_('x', M.carvaoEsc, p => caixa(v(14.5, 6, 5), v(14.5, 50, 5), 0.9, 0.9, 0.3)(p));
  add_('x', M.magma, p => caixaR(p, v(14.5, 48, 5), v(5.8, 3.6, 3.6), 0.8));
  S.raio = 22; S.alto = 55;
  return S;
}

// Senhora da Maré (Chefe de Maré Funda): figura alta coroada de cristais de gelo e manto de água
function senhoraMare() {
  const { S, add_ } = cena();
  add_('x', M.geloEsc, p => cone(p, v(0, 4, 0), v(0, 34, 0), 9.6, 4.8));
  add_('x', M.agua, p => cone(p, v(0, 12, -1), v(0, 32, -0.5), 7.8, 5.4));
  add_('x', M.geloClaro, p => elip(p, v(0, 36.5, 0), v(7.4, 3.6, 5.2)));
  add_('x', M.geloClaro, p => elip(p, v(0, 44.5, 0.4), v(3.8, 4.4, 3.8)));
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.42;
    add_('x', M.geada, p => cone(p, v(Math.sin(a) * 3.4, 48.2, Math.cos(a) * 2 + 0.2), v(Math.sin(a) * 4.8, 54.8 - Math.abs(i - 2) * 1.2, Math.cos(a) * 1.6), 0.95, 0.18));
  }
  for (const s of [-1, 1]) {
    add_('x', M.aguaClara, p => cone(p, v(s * 6.8, 34.5, 0.6), v(s * 11, 25, 4), 2.1, 1.2));
    add_('x', M.olhoGelo, p => elip(p, v(s * 1.4, 44.8, 4), v(0.75, 0.4, 0.35)));
  }
  // cetro de gelo e orbe
  add_('x', M.geada, p => caixa(v(11.2, 2, 4), v(11.2, 53, 4), 0.55, 0.55, 0.2)(p));
  add_('x', M.olhoGelo, p => elip(p, v(11.2, 55.5, 4), v(2.6, 2.8, 2.6)));
  for (const [x, y, z] of [[-7, 6, 4], [6, 8, -3], [0, 3, 7]]) add_('x', M.espuma, p => elip(p, v(x, y, z), v(1.2, 1.2, 1.2)));
  S.raio = 18; S.alto = 60;
  return S;
}

// Cavaleiro Solar: templário dourado de Solária com escudo solar e lança radiante
function cavaleiroSolar() {
  const { S, add_ } = cena();
  add_('x', M.marmore, p => caixaR(p, v(0, 20, 0), v(6, 7.4, 4.2), 1.2));
  add_('x', M.ouro, p => caixaR(p, v(0, 21.5, 4.3), v(3.6, 3.6, 0.5), 0.3));
  add_('x', M.luz, p => elip(p, v(0, 21.5, 4.9), v(1.4, 1.4, 0.4)));
  for (const s of [-1, 1]) {
    add_('x', M.marmoreEsc, p => caixaR(p, v(s * 2.5, 4.5, 0), v(2, 4.5, 2.4), 0.7));
    add_('x', M.ouro, p => elip(p, v(s * 7.8, 25.5, 0), v(3, 3.1, 3)));
    add_('x', M.marmore, p => cone(p, v(s * 8.2, 23, 0.6), v(s * 8.8, 13, 3.2), 2, 1.6));
  }
  add_('x', M.ouro, p => caixaR(p, v(0, 32, 0.2), v(3.2, 3.8, 3.2), 1));
  add_('x', M.luz, p => caixaR(p, v(0, 32.6, 3.6), v(2.2, 0.45, 0.25), 0.1));
  add_('x', M.ouroEsc, p => cone(p, v(0, 35.8, -0.4), v(0, 41.5, -3), 1.4, 0.25));
  add_('x', M.ouro, p => caixaR(p, v(-9.6, 16, 4.6), v(1.1, 8.6, 4.6), 0.5));
  add_('x', M.luz, p => elip(p, v(-10.8, 16.5, 4.6), v(0.3, 2.4, 2.4)));
  add_('x', M.ouroEsc, p => caixa(v(9.2, 4, 3.6), v(9.6, 42, 4.4), 0.55, 0.55, 0.2)(p));
  add_('x', M.luz, p => cone(p, v(9.6, 41, 4.4), v(9.8, 49, 4.6), 1.5, 0.15));
  S.raio = 16; S.alto = 51;
  return S;
}

// Grifo Dourado (Mini-Chefe de Solária): besta alada de corpo leonino e asas de luz
function grifoDourado() {
  const { S, add_ } = cena();
  add_('x', M.ouroEsc, p => elip(p, v(0, 12, -2), v(5, 4.6, 9)));
  add_('x', M.ouro, p => elip(p, v(0, 15.5, 5.2), v(5.4, 5.2, 4.8)));
  add_('x', M.marmore, p => elip(p, v(0, 21.5, 8.4), v(3.4, 3.4, 3.8)));
  add_('x', M.ouro, p => cone(p, v(0, 20.6, 11.4), v(0, 19.2, 15.6), 1.5, 0.3));
  for (const [x, z] of [[-1, 5.6], [1, 5.6], [-1, -6.4], [1, -6.4]]) add_('x', M.ouroEsc, p => cone(p, v(x * 3.2, 10.5, z), v(x * 3.4, 0.8, z + 0.8), 1.6, 1.1));
  add_('x', M.ouroEsc, p => cone(p, v(0, 12.5, -10.5), v(0, 16.5, -16), 1.2, 0.35));
  for (const s of [-1, 1]) {
    add_('x', M.asaLuz, p => caixaR(p, v(s * 10.2, 22, 1), v(7.2, 1.4, 4.6), 0.9));
    add_('x', M.luz, p => cone(p, v(s * 15, 22.8, 0.2), v(s * 19.5, 28, -2), 2.1, 0.35));
    add_('x', M.luz, p => elip(p, v(s * 1.9, 22.4, 11.2), v(0.6, 0.55, 0.4)));
  }
  S.raio = 22; S.alto = 32;
  return S;
}

// Arconte Solar (Chefe de Solária): ser celeste flutuante com auréola solar e 4 asas radiantes
function arconteSolar() {
  const { S, add_ } = cena();
  add_('x', M.marmore, p => cone(p, v(0, 6, 0), v(0, 35, 0), 8.6, 4.8));
  add_('x', M.ouro, p => elip(p, v(0, 36.5, 0), v(8.2, 4.2, 5.4)));
  add_('x', M.ouro, p => elip(p, v(0, 45.5, 0.4), v(3.8, 4.4, 3.8)));
  add_('x', M.luz, p => caixaR(p, v(0, 45.8, 4.2), v(2.6, 0.6, 0.3), 0.15));
  // auréola radiante
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add_('x', M.luz, p => cone(p, v(Math.cos(a) * 6.4, 46 + Math.sin(a) * 6.4, -3.2), v(Math.cos(a) * 11, 46 + Math.sin(a) * 11, -3.6), 1.1, 0.2));
  }
  for (const s of [-1, 1]) {
    add_('x', M.asaLuz, p => caixaR(p, v(s * 11.5, 39, -3.4), v(7.2, 2.2, 1.1), 0.7));
    add_('x', M.ouro, p => caixaR(p, v(s * 9.8, 30, -3.6), v(5.8, 1.8, 1), 0.6));
    add_('x', M.marmoreEsc, p => cone(p, v(s * 7.2, 34, 0.8), v(s * 11.2, 24, 4.2), 2, 1.2));
  }
  add_('x', M.ouroEsc, p => caixa(v(11.4, 4, 4.2), v(11.4, 54, 4.2), 0.6, 0.6, 0.2)(p));
  add_('x', M.luz, p => elip(p, v(11.4, 57, 4.2), v(3.2, 3.2, 3.2)));
  S.raio = 21; S.alto = 62;
  return S;
}

// Tecelão Sombrio: feiticeiro do vazio de Vespéria com orbes orbitando
function tecelaoSombrio() {
  const { S, add_ } = cena();
  add_('x', M.sombraEsc, p => cone(p, v(0, 4, 0), v(0, 29, 0), 7.2, 4.2));
  add_('x', M.cogumeloEsc, p => elip(p, v(0, 30, 0), v(7, 3.2, 4.8)));
  add_('x', M.sombra, p => elip(p, v(0, 36.5, 0.2), v(3.8, 4.2, 3.8)));
  add_('x', M.cogumelo, p => cone(p, v(0, 39.5, -0.6), v(0, 47, -4), 3.6, 0.35));
  for (const s of [-1, 1]) {
    add_('x', M.sombra, p => cone(p, v(s * 5.8, 28, 0.6), v(s * 10, 20, 4.4), 1.9, 1));
    add_('x', M.olhoVioleta2, p => elip(p, v(s * 1.4, 36.8, 3.9), v(0.8, 0.45, 0.35)));
    add_('x', M.olhoVioleta2, p => elip(p, v(s * 11, 28, 2), v(2.2, 2.2, 2.2)));
  }
  S.raio = 16; S.alto = 49;
  return S;
}

// Hidra de Esporos (Mini-Chefe de Vespéria): besta de 3 cabeças fúngicas venenosas
function hidraEsporos() {
  const { S, add_ } = cena();
  add_('x', M.aranha, p => elip(p, v(0, 10, -2), v(9.4, 7.6, 8.6)));
  for (const s of [-1, 1]) {
    add_('x', M.aranhaEsc, p => cone(p, v(s * 6.5, 8, 3), v(s * 9.5, 1, 6), 2.4, 1.5));
    add_('x', M.aranhaEsc, p => cone(p, v(s * 6.5, 8, -5), v(s * 9.2, 1, -7.5), 2.4, 1.5));
  }
  for (const [hx, hy, hz] of [[-7.2, 27, 6.2], [0, 33, 5], [7.2, 26.5, 6.2]]) {
    add_('x', M.cogumeloEsc, p => cone(p, v(hx * 0.4, 14, 1), v(hx, hy, hz), 2.4, 1.8));
    add_('x', M.cogumelo, p => elip(p, v(hx, hy + 2.4, hz + 1.8), v(3.2, 2.8, 3.6)));
    add_('x', M.veneno, p => elip(p, v(hx, hy + 4.8, hz + 1.4), v(2.4, 1, 2.4)));
    for (const s of [-1, 1]) add_('x', M.veneno, p => elip(p, v(hx + s * 1.2, hy + 2.8, hz + 5), v(0.55, 0.5, 0.4)));
  }
  S.raio = 17; S.alto = 39;
  return S;
}

// Lorde do Crepúsculo (Chefe de Vespéria): soberano sombrio com coroa de ametista e foice do vazio
function lordeCrepusculo() {
  const { S, add_ } = cena();
  add_('x', M.obsidiana, p => cone(p, v(0, 4, 0), v(0, 36, 0), 9.6, 5.2));
  add_('x', M.cogumeloEsc, p => elip(p, v(0, 38, -0.4), v(9.6, 4.6, 6.4)));
  add_('x', M.obsidiana, p => elip(p, v(0, 46.5, 0.4), v(4.2, 4.8, 4.2)));
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.45;
    add_('x', M.olhoVioleta2, p => cone(p, v(Math.sin(a) * 3.6, 50, Math.cos(a) * 2), v(Math.sin(a) * 5.6, 58 - Math.abs(i - 2) * 1.6, Math.cos(a) * 1.6), 1.1, 0.2));
  }
  for (const s of [-1, 1]) {
    add_('x', M.cogumelo, p => cone(p, v(s * 7.8, 36.5, 0.6), v(s * 12.2, 26, 4.2), 2.3, 1.4));
    add_('x', M.veneno, p => elip(p, v(s * 1.6, 46.8, 4.4), v(0.95, 0.45, 0.35)));
  }
  // foice do vazio
  add_('x', M.madeira, p => caixa(v(12.4, 2, 4.2), v(12.4, 55, 4.2), 0.6, 0.6, 0.2)(p));
  add_('x', M.olhoVioleta2, p => cone(p, v(12.4, 53.5, 4.2), v(2.2, 47.5, 5.4), 2.8, 0.3));
  S.raio = 20; S.alto = 61;
  return S;
}

// Gárgula Prismática (Serra do Prisma): guardião alado de pedra clara com cristais coloridos
function gargulaPrisma() {
  const { S, add_ } = cena();
  add_('x', M.pedra, p => elip(p, v(0, 16, 0), v(5.2, 6.4, 4.6)));
  add_('x', M.pedraEsc, p => elip(p, v(0, 24.5, 2.2), v(3.6, 3.6, 3.8)));
  for (const s of [-1, 1]) {
    add_('x', M.pedraEsc, p => cone(p, v(s * 2.2, 27.5, 1.6), v(s * 4.4, 32.5, 0), 1, 0.2));
    add_('x', M.pedra, p => cone(p, v(s * 4.8, 17, 1.2), v(s * 7.8, 9, 4.2), 1.8, 1.1));
    add_('x', M.pedraEsc, p => cone(p, v(s * 3.2, 10, -0.5), v(s * 4, 1, 1), 2, 1.2));
    add_('x', M.pedra, p => caixaR(p, v(s * 10.6, 23, -2.4), v(7, 4.8, 1.1), 0.8));
    add_('x', s < 0 ? M.cristalAzul : M.cristalRosa, p => cone(p, v(s * 11, 26, -2.2), v(s * 15, 31, -3), 1.4, 0.25));
    add_('x', M.cristalOuro, p => elip(p, v(s * 1.5, 25, 5.6), v(0.6, 0.45, 0.35)));
  }
  S.raio = 19; S.alto = 35;
  return S;
}

// Titã de Cristal (Serra do Prisma): colosso de cristal prismático de 4 cores
function titaCristal() {
  const { S, add_ } = cena();
  add_('x', M.marmore, p => caixaR(p, v(0, 22, 0), v(8.6, 9, 6), 1.8));
  add_('x', M.cristalAzul, p => elip(p, v(0, 22.5, 6), v(3.2, 3.6, 1.2)));
  add_('x', M.marmoreEsc, p => caixaR(p, v(0, 10.5, 0), v(6.2, 3.6, 4.6), 1.2));
  for (const s of [-1, 1]) {
    add_('x', M.marmore, p => caixaR(p, v(s * 3.8, 3.8, 0), v(2.6, 3.8, 3.2), 0.9));
    add_('x', s < 0 ? M.cristalRosa : M.cristalOuro, p => cone(p, v(s * 10.6, 26, 0), v(s * 14.5, 36, -1), 3.4, 0.4));
    add_('x', M.marmore, p => cone(p, v(s * 11.4, 23, 0.8), v(s * 12.6, 9.5, 3.6), 3.4, 3.8));
    add_('x', s < 0 ? M.cristalAzul : M.carmesim, p => elip(p, v(s * 12.8, 6.8, 4.6), v(3, 2.8, 3)));
  }
  add_('x', M.marmore, p => caixaR(p, v(0, 34, 0.6), v(4, 3.6, 3.6), 1));
  add_('x', M.cristalOuro, p => caixaR(p, v(0, 34.4, 4.4), v(2.8, 0.7, 0.4), 0.15));
  S.raio = 20; S.alto = 40;
  return S;
}

// Quimera das Cores (Serra do Prisma): fera feroz de crina prismática com chamas e gelo
function quimeraCores() {
  const { S, add_ } = cena();
  add_('x', M.obsidiana, p => elip(p, v(0, 12.5, -1.5), v(5.4, 5, 9.6)));
  add_('x', M.ferroClaro, p => elip(p, v(0, 16, 6), v(5.8, 5.4, 5.2)));
  add_('x', M.obsidiana, p => elip(p, v(0, 20.5, 9.6), v(3.6, 3.6, 4.2)));
  add_('x', M.obsidiana, p => cone(p, v(0, 19.2, 12.6), v(0, 18.4, 16.2), 2, 1.2));
  for (const [x, z] of [[-1, 5.8], [1, 5.8], [-1, -6.5], [1, -6.5]]) add_('x', M.obsidiana, p => cone(p, v(x * 3.4, 11, z), v(x * 3.6, 0.8, z + 0.8), 1.8, 1.2));
  const crina = [M.carmesim, M.cristalOuro, M.cristalAzul, M.cristalRosa, M.carmesim, M.cristalAzul];
  for (let i = 0; i < crina.length; i++) {
    const a = (i - 2.5) * 0.42;
    add_('x', crina[i], p => cone(p, v(Math.sin(a) * 4.2, 20, 6.2), v(Math.sin(a) * 7.2, 27 - Math.abs(i - 2.5) * 0.8, 3.4), 1.3, 0.25));
  }
  add_('x', M.cristalRosa, p => cone(p, v(0, 13, -10.5), v(2.5, 22, -16), 1.5, 0.4));
  for (const s of [-1, 1]) add_('x', s < 0 ? M.carmesim : M.cristalAzul, p => elip(p, v(s * 1.8, 21.6, 13), v(0.65, 0.5, 0.4)));
  S.raio = 20; S.alto = 30;
  return S;
}

// Caçador do Cinzento: predador esguio de garras longas que caça Portadores
function cacadorCinzento() {
  const { S, add_ } = cena();
  add_('x', M.panoEsc, p => cone(p, v(0, 8, 0), v(0, 26, 1), 5.4, 4.4));
  add_('x', M.osso, p => elip(p, v(0, 31.5, 2.2), v(3.4, 4, 3.4)));
  for (const s of [-1, 1]) {
    add_('x', M.ferroEsc, p => cone(p, v(s * 2.4, 9, 0), v(s * 3.2, 0.8, 1.2), 1.8, 1.2));
    add_('x', M.pano, p => cone(p, v(s * 5.2, 24.5, 1), v(s * 9.8, 16, 4.8), 1.9, 1.1));
    add_('x', M.carmesim, p => caixa(v(s * 9.8, 16, 4.8), v(s * 11.4, 6, 9.6), 0.7, 0.3, 0.15)(p));
    add_('x', M.carmesim, p => elip(p, v(s * 1.4, 32, 5.4), v(0.75, 0.35, 0.3)));
  }
  add_('x', M.panoEsc, p => cone(p, v(0, 26, -2), v(0, 12, -9.5), 5.6, 3));
  S.raio = 16; S.alto = 38;
  return S;
}

// Inquisidor sem Cor (Mini-Chefe Nv 45): executor gigante do Núcleo do Cinzento
function inquisidorCinza() {
  const { S, add_ } = cena();
  add_('x', M.obsidiana, p => caixaR(p, v(0, 24, 0), v(7.4, 9, 5), 1.6));
  add_('x', M.panoEsc, p => cone(p, v(0, 4, 0), v(0, 18, 0), 8.2, 6));
  for (const s of [-1, 1]) {
    add_('x', M.ferroClaro, p => elip(p, v(s * 9.8, 30.5, 0), v(3.8, 3.8, 3.8)));
    add_('x', M.obsidiana, p => cone(p, v(s * 10.2, 28, 0.6), v(s * 11.4, 15, 4), 2.5, 1.9));
  }
  add_('x', M.osso, p => caixaR(p, v(0, 38.5, 0.4), v(3.8, 4.8, 3.8), 1.1));
  add_('x', M.carmesim, p => caixaR(p, v(0, 39, 4.3), v(2.8, 0.55, 0.3), 0.1));
  add_('x', M.ferroClaro, p => caixa(v(11.6, 4, 4.2), v(12.2, 52, 5), 1.6, 0.5, 0.2)(p));
  add_('x', M.carmesim, p => caixa(v(11.8, 18, 4.8), v(12.2, 48, 5.4), 0.45, 0.25, 0.1)(p));
  S.raio = 18; S.alto = 54;
  return S;
}

// O Cinzento Devorador (Chefe Final Nv 50): entidade colossal que devora todas as cores
function cinzentoDevorador() {
  const { S, add_ } = cena();
  add_('x', M.vazio, p => cone(p, v(0, 4, 0), v(0, 38, 0), 12, 7.2));
  add_('x', M.obsidiana, p => elip(p, v(0, 36, 0), v(11.4, 8.6, 8)));
  // núcleo prismático devorado no peito
  add_('x', M.carmesim, p => elip(p, v(-2.4, 36, 7.6), v(2.2, 2.2, 1.2)));
  add_('x', M.cristalAzul, p => elip(p, v(2.4, 36, 7.6), v(2.2, 2.2, 1.2)));
  add_('x', M.cristalOuro, p => elip(p, v(0, 39, 7.8), v(2, 2, 1.2)));
  add_('x', M.cristalRosa, p => elip(p, v(0, 33, 7.8), v(2, 2, 1.2)));
  // cabeça colossal com chifres de coroa vazia
  add_('x', M.osso, p => elip(p, v(0, 48.5, 1.2), v(5.2, 5.8, 4.6)));
  for (const s of [-1, 1]) {
    add_('x', M.obsidiana, p => cone(p, v(s * 4.2, 51, 0), v(s * 11, 61, -2), 2.2, 0.3));
    add_('x', M.vazio, p => elip(p, v(s * 1.9, 49.4, 5.4), v(1.5, 1.8, 0.9)));
    add_('x', M.carmesim, p => elip(p, v(s * 1.9, 49.4, 6), v(0.75, 0.45, 0.35)));
    add_('x', M.obsidiana, p => cone(p, v(s * 10.6, 37, 0.8), v(s * 16.5, 22, 5.2), 3.4, 2.2));
    add_('x', M.vazio, p => cone(p, v(s * 16.5, 22, 5.2), v(s * 15, 11, 9.2), 2.2, 0.6));
  }
  S.raio = 23; S.alto = 64;
  return S;
}

const MONSTROS = {
  desbotado: { f: desbotado, sombra: [10, 3.6] },
  borrao: { f: borrao, sombra: [8, 3] },
  grande: { f: grande, sombra: [20, 6.5] },
  arauto: { f: arauto, sombra: [14, 5] },
  salamandra: { f: salamandra, sombra: [16, 5] },
  cao_brasa: { f: caoBrasa, sombra: [15, 5.5] },
  sentinela: { f: sentinela, sombra: [14, 5] },
  mariposa: { f: mariposa, sombra: [9, 3.2] },
  caranguejo: { f: caranguejo, sombra: [16, 5.5] },
  espirito: { f: espirito, sombra: [9, 3.2] },
  sombra: { f: sombraM, sombra: [9, 3.2] },
  aranha: { f: aranhaM, sombra: [15, 5] },
  corvo_cinza: { f: corvoCinza, sombra: [12, 3.8] },
  lobo_desbotado: { f: loboDesbotado, sombra: [16, 5.2] },
  espectro_tinta: { f: espectroTinta, sombra: [11, 3.8] },
  golem_brasa: { f: golemBrasa, sombra: [18, 6] },
  falcao_solar: { f: falcaoSolar, sombra: [12, 3.8] },
  serpente_gelo: { f: serpenteGelo, sombra: [14, 4.8] },
  cogumelo_esporo: { f: cogumeloEsporo, sombra: [13, 4.2] },
  guardiao_cinza: { f: guardiaoCinza, sombra: [15, 5.2] },
  senhor_brasa: { f: senhorBrasa, sombra: [20, 6.8] },
  senhora_mare: { f: senhoraMare, sombra: [16, 5.5] },
  cavaleiro_solar: { f: cavaleiroSolar, sombra: [15, 5] },
  grifo_dourado: { f: grifoDourado, sombra: [20, 6.5] },
  arconte_solar: { f: arconteSolar, sombra: [17, 5.8] },
  tecelao_sombrio: { f: tecelaoSombrio, sombra: [13, 4.5] },
  hidra_esporos: { f: hidraEsporos, sombra: [18, 6] },
  lorde_crepusculo: { f: lordeCrepusculo, sombra: [17, 5.8] },
  gargula_prisma: { f: gargulaPrisma, sombra: [16, 5.2] },
  tita_cristal: { f: titaCristal, sombra: [20, 6.8] },
  quimera_cores: { f: quimeraCores, sombra: [18, 6] },
  cacador_cinzento: { f: cacadorCinzento, sombra: [14, 4.8] },
  inquisidor_cinza: { f: inquisidorCinza, sombra: [17, 5.8] },
  cinzento_devorador: { f: cinzentoDevorador, sombra: [22, 7.2] },
  ...require('./monstros-finais'), ...require('./chefoes'),
  ...require('./monstros-refeitos'), ...require('./monstros-refeitos-gente'), ...require('./monstros-refeitos-bichos'),
};

module.exports = { MONSTROS, desenhar: (t) => desenhar(t) };

// desenha numa tela folgada, olhando para a esquerda (sudoeste), e corta nas bordas
function desenhar(tipo) {
  const cfg = MONSTROS[tipo];
  const dim = { W: 160, H: 190, CY: 170, ...cfg.dim, ESC: cfg.esc || B.DIM.ESC, alvo: v(0, 0, 0), sombra: cfg.sombra, refino: true };
  const img = B.espelhar(B.render(cfg.f(), Math.PI / 4, dim));
  let x0 = img.w, y0 = img.h, x1 = -1, y1 = -1;
  img.px.forEach((p, i) => { if (!p) return; const x = i % img.w, y = Math.floor(i / img.w); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
  x0 -= 1; y0 -= 1; x1 += 1; y1 += 1;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, out = new Img(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = img.px[(y + y0) * img.w + x + x0]; if (p) out.p[y * w + x] = p.slice(); }
  return { img: out, ox: (img.w / 2 - x0) / w, oy: (dim.CY - y0) / h };
}

// Várias imagens do repositório receberam retoques depois de geradas: por isso é preciso dizer quais redesenhar.
if (require.main === module) {
  const PASTA = path.join(__dirname, 'monstros'), DADOS = path.join(__dirname, '..', 'src', 'monstros-arte.js');
  fs.mkdirSync(PASTA, { recursive: true });
  const pedidos = process.argv.slice(2);
  if (pedidos[0] === '--um') {
    const r = desenhar(pedidos[1]);
    salvar(r.img, 1, pedidos[1], PASTA);
    console.log(JSON.stringify({ ox: +r.ox.toFixed(4), oy: +r.oy.toFixed(4), w: r.img.w, h: r.img.h }));
  } else if (!pedidos.length) console.log('Diga quais monstros redesenhar, ou "todos".');
  else (async () => {
    const { execFile } = require('child_process');
    const fila = pedidos[0] === 'todos' ? Object.keys(MONSTROS) : pedidos.slice(), novos = {};
    const origens = new Function(fs.readFileSync(DADOS, 'utf8') + ';return ARTE_MONSTROS;')();
    const operario = async () => {
      for (let t; (t = fila.shift());) novos[t] = JSON.parse(await new Promise((ok, erro) => execFile(process.execPath, [__filename, '--um', t], (e, out) => e ? erro(e) : ok(out.trim().split('\n').pop()))));
    };
    await Promise.all(Array.from({ length: 8 }, operario));
    for (const t of Object.keys(MONSTROS)) if (novos[t]) { origens[t] = novos[t]; console.log(t, novos[t].w + 'x' + novos[t].h); }
    fs.writeFileSync(DADOS, `// gerado por arte/monstros.js: ponto do chão (pés) de cada imagem de monstro\nconst ARTE_MONSTROS = ${JSON.stringify(origens)};\n`);
  })();
}
