// KROMATIKE: cenário no estilo dos personagens (modelo 3D em pixel, src/boneco.js) e chão hexagonal colorido.
// Uso: node arte/cenario.js  → arte/cenario/*.png e src/cenario-arte.js (ponto do chão de cada imagem)
const fs = require('fs');
const path = require('path');
const B = require('../src/boneco');
const { Img, salvar } = require('./pixel-util');

const { v, sdEllipsoid: elip, sdRoundCone: cone, sdRoundBox: caixaR, caixa, material: mat, emissivo, cena } = B.FORMAS;

const M = {
  tronco: mat('#6a4a34'), troncoEsc: mat('#523828'),
  folha: mat('#5d7d41'), folhaClara: mat('#7a9a52'), folhaEsc: mat('#47633a'),
  pinho: mat('#3f6142'), pinhoClaro: mat('#4a6e49'),
  pedra: mat('#8d8a84'), pedraEsc: mat('#6c6964'), musgo: mat('#6b8446'),
  grama: mat('#77964f'), gramaEsc: mat('#5d7a3e'),
  ferro: mat('#b9b2a6'), cobre: mat('#c07a48'), cristal: emissivo('#9fd0e8'), rubroMin: emissivo('#e0503c'),
  bigorna: mat('#4c4b52'), madeira: mat('#7a573a'),
  // Brasaforte (Rubro)
  basalto: mat('#4a403c'), basaltoEsc: mat('#2f2826'), brasa: emissivo('#f07a32'), brasaFraca: emissivo('#c8502a'),
  paredeCasa: mat('#9a8a78'), madeiraEsc: mat('#4a3426'), telha: mat('#9a3a2c'), telhaEsc: mat('#7a2a22'),
  porta: mat('#3a2418'), janela: emissivo('#ffb050'), troncoQueimado: mat('#3a2c26'), folhaRubra: mat('#a8402a'), rubro: emissivo('#e0503c'),
  // Solária (Áureo)
  paredeSol: mat('#e6dcc4'), telhaSol: mat('#c89a3a'), telhaSolEsc: mat('#a87a28'), coluna: mat('#efe6d0'), cupula: mat('#d8b04a', { brilho: '#fff3c4' }),
  sol: emissivo('#ffd870'), arenito: mat('#c8b48a'), arenitoEsc: mat('#a8946a'), folhaOuro: mat('#c8a03a'), folhaOuroClara: mat('#e2c45a'), folhaOuroEsc: mat('#9a7a2a'),
  ambar: emissivo('#f0a830'), trigo: mat('#d8bc6a'), trigoEsc: mat('#b0924a'), portaSol: mat('#5a4a30'), janelaSol: mat('#4a6a9a'),
  // Maré Funda (Anil)
  madeiraMar: mat('#4a5a6a'), madeiraMarEsc: mat('#34404c'), telhaMar: mat('#3a4e6e'), neve: mat('#eef2f6', { luz: '#ffffff' }), gelo: mat('#a8d0e8', { brilho: '#f4fbff' }),
  // Vespéria (Violeta)
  madeiraVesp: mat('#3a2e3a'), madeiraVespEsc: mat('#2a2030'), telhaVesp: mat('#4a2e5e'), telhaVespEsc: mat('#34203f'), janelaVesp: emissivo('#b48aff'),
  chapeu: mat('#6a3a7a'), chapeuEsc: mat('#4a2858'), caule: mat('#cfc4d8'), pinta: emissivo('#d8b8ff'), ametista: emissivo('#b070e8'), pedraVesp: mat('#4a4650'), pedraVespEsc: mat('#34303a'),
  cogBrilho: emissivo('#8affd0'),
  geloEsc: mat('#7aa8c8'), farolBranco: mat('#e8eaee'), farolAzul: mat('#2e4e80'), luzFarol: emissivo('#fff0b0'), sal: emissivo('#d8f0ff'), pinhoNeve: mat('#2f4a44'),
};

// árvore de copa redonda
function arvore() {
  const { S, add_ } = cena();
  add_('x', M.tronco, p => cone(p, v(0, 0, 0), v(0.6, 26, -0.4), 3, 2));
  for (const [x, z, a] of [[-3, 1, -0.6], [3, -1, 0.5], [0.4, 3, 0.1]]) add_('x', M.troncoEsc, p => cone(p, v(0, 1.2, 0), v(x * 1.6, 0.2, z * 1.6), 1.6, 0.6));
  add_('x', M.tronco, p => cone(p, v(0.4, 20, 0), v(-6, 30, 2), 1.3, 0.8));
  add_('x', M.tronco, p => cone(p, v(0.4, 22, 0), v(7, 31, -1), 1.3, 0.8));
  for (const [x, y, z, r, m] of [[0, 38, 0, 12, 'folha'], [-8, 32, 2, 8.5, 'folhaEsc'], [8, 33, -1, 8.5, 'folhaEsc'], [-3, 45, -2, 8.5, 'folhaClara'], [5, 43, 3, 8, 'folhaClara'], [1, 31, 6, 7.5, 'folha']]) {
    add_('x', M[m], p => elip(p, v(x, y, z), v(r, r * 0.86, r)));
  }
  S.raio = 22; S.alto = 56;
  return S;
}

// pinheiro: camadas de cone com base reta e borda recortada em pontas de galho
function camadaPinho(c, h, r1, r2, pontas, fase) {
  return (p) => {
    const x = p[0] - c[0], y = p[1] - c[1] - h, z = p[2] - c[2];
    const k = 1 + 0.17 * Math.max(0, Math.cos(Math.atan2(z, x) * pontas + fase));
    const qx = Math.hypot(x, z) / k, qy = y;
    const k1x = r2, k1y = h, k2x = r2 - r1, k2y = 2 * h;
    const cax = qx - Math.min(qx, qy < 0 ? r1 : r2), cay = Math.abs(qy) - h;
    const t = Math.max(0, Math.min(1, ((k1x - qx) * k2x + (k1y - qy) * k2y) / (k2x * k2x + k2y * k2y)));
    const cbx = qx - k1x + k2x * t, cby = qy - k1y + k2y * t;
    return (cbx < 0 && cay < 0 ? -1 : 1) * Math.sqrt(Math.min(cax * cax + cay * cay, cbx * cbx + cby * cby)) * 0.85;
  };
}
function pinheiro() {
  const { S, add_ } = cena();
  add_('x', M.tronco, p => cone(p, v(0, 0, 0), v(0, 14, 0), 1.9, 1.3));
  const n = 5;
  for (let i = 0; i < n; i++) {
    const y = 9 + i * 7.4, r = 11.8 - i * 2, h = 6.4 + (i === n - 1 ? 4.5 : 0);
    add_('x', i % 2 ? M.pinhoClaro : M.pinho, camadaPinho(v(0, y, 0), h, r, i === n - 1 ? 0.3 : r * 0.28, 7, i * 0.9));
  }
  S.raio = 15; S.alto = 60;
  return S;
}

// pedra grande com musgo e pedra pequena
function pedraGrande() {
  const { S, add_ } = cena();
  add_('pele', M.pedra, p => elip(p, v(0, 3.4, 0), v(8, 5.2, 6.5)));
  add_('pele', M.pedra, p => elip(p, v(3.6, 5.4, -1), v(4.6, 4, 4)));
  add_('x', M.pedraEsc, p => elip(p, v(-6.2, 1.6, 3.5), v(3, 2.2, 2.6)));
  add_('x', M.musgo, p => elip(p, v(-1, 7.6, -1.4), v(4, 1.1, 3)));
  S.raio = 13; S.alto = 14;
  return S;
}
function pedrinhas() {
  const { S, add_ } = cena();
  for (const [x, z, r] of [[-3.4, 1, 3], [2.6, -1.4, 3.6], [1, 3.4, 2.2]]) add_('x', r > 3 ? M.pedra : M.pedraEsc, p => elip(p, v(x, r * 0.55, z), v(r, r * 0.75, r * 0.9)));
  S.raio = 9; S.alto = 8;
  return S;
}
function tufo() {
  const { S, add_ } = cena();
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9, x = Math.sin(a) * 1.8, z = Math.cos(a) * 1.4;
    add_('x', i % 2 ? M.grama : M.gramaEsc, p => cone(p, v(x * 0.4, 0, z * 0.4), v(x * 1.6, 4 + (i % 3), z * 1.6), 0.7, 0.15));
  }
  S.raio = 6; S.alto = 9;
  return S;
}
// veio: rocha com pedaços do minério
function veio(tipo) {
  const { S, add_ } = cena();
  add_('pele', M.pedraEsc, p => elip(p, v(0, 3.6, 0), v(6.6, 4.6, 5.6)));
  add_('pele', M.pedraEsc, p => elip(p, v(2.4, 6, -1.2), v(3.8, 3.4, 3.4)));
  const mm = M[tipo] || M.ferro;
  for (const [x, y, z, r] of [[-2.4, 6.2, 3.4, 1.5], [2.6, 8.2, 1.6, 1.3], [4.2, 4.4, 3.2, 1.2], [-4.6, 3.4, 2.4, 1.1]]) {
    if (tipo === 'cristal' || tipo === 'ambar' || tipo === 'sal' || tipo === 'ametista') add_('x', mm, p => cone(p, v(x, y - 1.4, z), v(x * 1.15, y + 2.4, z * 1.1), r * 0.9, 0.2));
    else add_('x', mm, p => elip(p, v(x, y, z), v(r, r * 0.9, r * 0.7)));
  }
  S.raio = 11; S.alto = 14;
  return S;
}
// baú perdido: madeira escura, cintas de ouro e um prisma no fecho
function bau(aberto) {
  const { S, add_ } = cena(), W = M.madeiraEsc, C = M.madeira, O = M.cupula;
  add_('x', C, p => caixaR(p, v(0, 4.4, 0), v(8.4, 3.8, 5.4), 0.5));
  for (const y of [2.4, 5]) add_('x', W, p => caixaR(p, v(0, y, 0), v(8.6, 0.22, 5.6), 0.1));
  for (const x of [-6.2, 6.2]) add_('x', O, p => caixaR(p, v(x, 4.4, 0), v(1, 4, 5.8), 0.3));
  add_('x', O, p => caixaR(p, v(0, 7.9, 0), v(8.9, 0.6, 5.9), 0.3)); add_('x', O, p => caixaR(p, v(0, 0.9, 0), v(8.9, 0.7, 5.9), 0.3));
  const tampa = (mat, f, meia, x0) => add_('x', mat, p => {
    // meio cilindro deitado; aberto, gira para trás na dobradiça
    let y = p[1] - 8.4, z = p[2];
    if (aberto) { const a = 1.75, zz = z + 5.4; z = zz * Math.cos(a) + y * Math.sin(a) - 5.4; y = -zz * Math.sin(a) + y * Math.cos(a); }
    const r = Math.hypot(y * 1.12, z) - f, casca = aberto ? Math.max(r, -(r + 1.4)) : r;
    return Math.max(casca, -y, Math.abs(p[0] - x0) - meia) * 0.85;
  });
  tampa(C, 5.4, 8.3, 0); tampa(O, 5.9, 1, -6.2); tampa(O, 5.9, 1, 6.2);
  if (aberto) {
    add_('x', M.sol, p => elip(p, v(0, 7.6, 0), v(7, 2.1, 4.4)));
    for (const [x, z, m] of [[-3.6, 1.6, O], [0.6, 2.4, O], [3.8, 0.4, O], [-1.2, -1, O]]) add_('x', m, p => elip(p, v(x, 9.4, z), v(1.7, 0.6, 1.7)));
    add_('x', M.cristal, p => cone(p, v(2, 9, -1), v(3, 13, -1.6), 1.3, 0.2)); add_('x', M.rubroMin, p => elip(p, v(-2.6, 10.2, 0.6), v(1.1, 1.2, 1.1)));
  } else add_('x', O, p => caixaR(p, v(0, 7.8, 5.8), v(2, 2.3, 0.7), 0.4));
  add_('x', aberto ? M.ametista : M.cristal, p => elip(p, v(0, aberto ? 5.4 : 7.6, 6.8), v(1.05, 1.4, 0.7)));
  S.raio = 13; S.alto = aberto ? 24 : 16;
  return S;
}
function bigorna() {
  const { S, add_ } = cena();
  add_('x', M.madeira, p => caixaR(p, v(0, 3, 0), v(4.4, 3, 3.6), 0.6));
  add_('x', M.bigorna, p => caixaR(p, v(0, 7.6, 0), v(2.2, 1.8, 1.8), 0.3));
  add_('x', M.bigorna, p => caixaR(p, v(0, 10.4, 0), v(5.2, 1.4, 2.2), 0.4));
  add_('x', M.bigorna, p => cone(p, v(5, 10.6, 0), v(9.4, 10.9, 0), 1.3, 0.3));
  S.raio = 12; S.alto = 16;
  return S;
}

// telhado de duas águas (prisma), em coordenadas locais
function telhado(base, topo, meiaLarg, meiaProf) {
  return (p) => {
    const x = Math.abs(p[0]), y = p[1], z = Math.abs(p[2]);
    const sobe = topo - base, n = Math.hypot(sobe, meiaLarg);
    const plano = (x * sobe + (y - topo) * meiaLarg) / n;
    return Math.max(plano, base - y, z - meiaProf) * 0.9;
  };
}
// casa de Brasaforte: pedra clara, vigas escuras, telhado vermelho, janelas acesas e chaminé com brasa
function casa(alta, sol) {
  const { S, add_ } = cena();
  const h = alta ? 24 : 17, l = alta ? 10 : 12, pr = alta ? 10 : 9;
  if (sol) return casaSol(S, add_, alta, h, l, pr);
  add_('x', M.paredeCasa, p => caixaR(p, v(0, h / 2, 0), v(l, h / 2, pr), 0.4));
  for (const x of [-l, l]) add_('x', M.madeiraEsc, p => caixaR(p, v(x, h / 2, pr), v(0.8, h / 2, 0.6), 0.2));
  add_('x', M.madeiraEsc, p => caixaR(p, v(0, h - 0.6, pr), v(l, 0.7, 0.6), 0.2));
  add_('x', M.porta, p => caixaR(p, v(alta ? 0 : -4, 4.2, pr + 0.3), v(2.2, 4.2, 0.4), 0.3));
  for (const [x, y] of alta ? [[-4.5, 12], [4.5, 12], [-4.5, 19], [4.5, 19]] : [[4.5, 9]]) add_('x', M.janela, p => caixaR(p, v(x, y, pr + 0.2), v(1.4, 1.6, 0.3), 0.15));
  add_('x', M.telha, telhado(h - 0.5, h + (alta ? 9 : 10), l + 2, pr + 2));
  add_('x', M.telhaEsc, p => caixaR(p, v(0, h + (alta ? 9 : 10) - 0.4, 0), v(0.8, 0.8, pr + 2.2), 0.3));
  add_('x', M.basalto, p => caixaR(p, v(l - 3.5, h + 8, -3), v(1.6, 4.5, 1.6), 0.3));
  add_('x', M.brasa, p => elip(p, v(l - 3.5, h + 12.8, -3), v(1.2, 0.6, 1.2)));
  S.raio = 22; S.alto = alta ? 40 : 34;
  return S;
}
// casa de Solária: paredes claras, telhado baixo dourado, janelas azuis e um sol sobre a porta
function casaSol(S, add_, alta, h, l, pr) {
  add_('x', M.paredeSol, p => caixaR(p, v(0, h / 2, 0), v(l, h / 2, pr), 0.6));
  add_('x', M.arenito, p => caixaR(p, v(0, 1, 0), v(l + 0.6, 1, pr + 0.6), 0.3));
  add_('x', M.portaSol, p => Math.max(caixaR(p, v(alta ? 0 : -4, 4.6, pr + 0.3), v(2.2, 4.6, 0.4), 0.3), -elip(p, v(alta ? 0 : -4, 9.6, pr + 0.3), v(2.6, 2.4, 2))));
  add_('x', M.portaSol, p => elip(p, v(alta ? 0 : -4, 9.1, pr + 0.3), v(2.2, 1.6, 0.4)));
  add_('x', M.sol, p => elip(p, v(alta ? 0 : -4, 12.2, pr + 0.4), v(0.9, 0.9, 0.3)));
  for (const [x, y] of alta ? [[-5, 12], [5, 12], [-5, 19], [5, 19]] : [[4.5, 9]]) {
    add_('x', M.janelaSol, p => caixaR(p, v(x, y, pr + 0.2), v(1.4, 1.8, 0.3), 0.15));
    add_('x', M.arenitoEsc, p => caixaR(p, v(x, y - 2.1, pr + 0.4), v(1.8, 0.3, 0.4), 0.1));
  }
  add_('x', M.telhaSol, telhado(h - 0.5, h + (alta ? 6 : 7), l + 1.5, pr + 1.5));
  add_('x', M.telhaSolEsc, p => caixaR(p, v(0, h + (alta ? 6 : 7) - 0.3, 0), v(0.7, 0.7, pr + 1.7), 0.3));
  S.raio = 22; S.alto = alta ? 34 : 28;
  return S;
}
// templo do sol: escadaria, colunas, frontão e cúpula dourada
function templo() {
  const { S, add_ } = cena();
  for (let i = 0; i < 3; i++) add_('x', i % 2 ? M.arenito : M.arenitoEsc, p => caixaR(p, v(0, 0.8 + i * 1.6, 1.5 - i * 0.6), v(17 - i * 1.2, 0.8, 14 - i * 1.2), 0.2));
  add_('x', M.paredeSol, p => caixaR(p, v(0, 13, -2), v(12, 8.5, 9), 0.5));
  for (const x of [-12, -7.2, -2.4, 2.4, 7.2, 12]) add_('x', M.coluna, p => cone(p, v(x, 4.6, 10), v(x, 20.5, 10), 1.25, 1.05));
  add_('x', M.arenito, p => caixaR(p, v(0, 21.4, 2), v(14, 1.1, 10), 0.3));
  add_('x', M.telhaSol, telhado(22, 28, 14.5, 10.5));
  add_('x', M.sol, p => elip(p, v(0, 24.6, 10.6), v(2, 2, 0.4)));
  add_('x', M.cupula, p => Math.max(elip(p, v(0, 24, -3), v(7.5, 9.5, 7.5)), 24 - p[1]));
  add_('x', M.cupula, p => cone(p, v(0, 33, -3), v(0, 37, -3), 0.8, 0.3));
  add_('x', M.sol, p => elip(p, v(0, 37.6, -3), v(1, 1, 1)));
  S.raio = 24; S.alto = 42;
  return S;
}
function arvoreOuro() {
  const { S, add_ } = cena();
  add_('x', M.tronco, p => cone(p, v(0, 0, 0), v(0.6, 22, -0.4), 2.6, 1.8));
  add_('x', M.tronco, p => cone(p, v(0.4, 17, 0), v(-5, 26, 2), 1.1, 0.7));
  add_('x', M.tronco, p => cone(p, v(0.4, 19, 0), v(6, 27, -1), 1.1, 0.7));
  for (const [x, y, z, r, m] of [[0, 33, 0, 10, 'folhaOuro'], [-7, 28, 2, 7, 'folhaOuroEsc'], [7, 29, -1, 7, 'folhaOuroEsc'], [-2.5, 39, -2, 7, 'folhaOuroClara'], [4.5, 37, 3, 6.5, 'folhaOuroClara']]) add_('x', M[m], p => elip(p, v(x, y, z), v(r, r * 0.86, r)));
  S.raio = 20; S.alto = 48;
  return S;
}
function pedraSol() {
  const { S, add_ } = cena();
  add_('pele', M.arenito, p => elip(p, v(0, 3.4, 0), v(8, 5.2, 6.5)));
  add_('pele', M.arenito, p => elip(p, v(3.6, 5.6, -1), v(4.6, 4, 4)));
  add_('x', M.arenitoEsc, p => elip(p, v(-6.2, 1.6, 3.5), v(3, 2.2, 2.6)));
  S.raio = 13; S.alto = 14;
  return S;
}
function tufoTrigo() {
  const { S, add_ } = cena();
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7, x = Math.sin(a) * 2.2, z = Math.cos(a) * 1.8, alt = 7 + (i % 3) * 1.2;
    add_('x', M.trigoEsc, p => cone(p, v(x * 0.5, 0, z * 0.5), v(x * 1.2, alt, z * 1.2), 0.3, 0.2));
    add_('x', M.trigo, p => elip(p, v(x * 1.25, alt + 1, z * 1.25), v(0.55, 1.3, 0.55)));
  }
  S.raio = 7; S.alto = 12;
  return S;
}

// casa de Maré Funda: madeira azulada, telhado de ardósia com neve e janelas quentes
function casaMar(alta) {
  const { S, add_ } = cena();
  const h = alta ? 22 : 16, l = alta ? 10 : 12, pr = alta ? 10 : 9, topo = h + (alta ? 11 : 11);
  add_('x', M.madeiraMar, p => caixaR(p, v(0, h / 2, 0), v(l, h / 2, pr), 0.3));
  for (let y = 3; y < h; y += 3) add_('x', M.madeiraMarEsc, p => caixaR(p, v(0, y, pr + 0.05), v(l, 0.18, 0.2), 0.05));
  add_('x', M.porta, p => caixaR(p, v(alta ? 0 : -4, 4.2, pr + 0.3), v(2.2, 4.2, 0.4), 0.3));
  for (const [x, y] of alta ? [[-5, 11], [5, 11], [-5, 17], [5, 17]] : [[4.5, 8.5]]) add_('x', M.janela, p => caixaR(p, v(x, y, pr + 0.2), v(1.3, 1.6, 0.3), 0.15));
  add_('x', M.telhaMar, telhado(h - 0.5, topo, l + 2, pr + 2));
  add_('x', M.neve, p => Math.max(telhado(h + 3, topo + 0.6, l + 2.2, pr + 2.2)(p), p[1] - topo - 1));
  add_('x', M.madeiraMarEsc, p => caixaR(p, v(-l + 3.5, topo - 2, -3), v(1.5, 4, 1.5), 0.3));
  add_('x', M.neve, p => caixaR(p, v(-l + 3.5, topo + 2.2, -3), v(1.8, 0.5, 1.8), 0.4));
  S.raio = 22; S.alto = topo + 6;
  return S;
}
// farol: torre listrada de branco e azul, com a luz no alto
function farol() {
  const { S, add_ } = cena();
  add_('x', M.pedraEsc, p => caixaR(p, v(0, 1.5, 0), v(9, 1.5, 9), 0.6));
  for (let i = 0; i < 6; i++) add_('x', i % 2 ? M.farolAzul : M.farolBranco, p => Math.max(cone(p, v(0, 3, 0), v(0, 40, 0), 7, 4.4), Math.abs(p[1] - (6 + i * 6)) - 3));
  add_('x', M.madeiraMarEsc, p => caixaR(p, v(0, 41, 0), v(6, 0.8, 6), 0.3));
  add_('x', M.luzFarol, p => cone(p, v(0, 42, 0), v(0, 47.5, 0), 3.6, 3.6));
  add_('x', M.farolAzul, p => cone(p, v(0, 48, 0), v(0, 53, 0), 4.6, 0.4));
  add_('x', M.porta, p => caixaR(p, v(0, 6, 6.4), v(1.8, 3.4, 0.6), 0.3));
  S.raio = 14; S.alto = 56;
  return S;
}
function pinhoNeve() {
  const { S, add_ } = cena();
  add_('x', M.tronco, p => cone(p, v(0, 0, 0), v(0, 14, 0), 1.9, 1.3));
  for (let i = 0; i < 5; i++) {
    const y = 9 + i * 7.4, r = 11.8 - i * 2, h = 6.4 + (i === 4 ? 4.5 : 0);
    add_('x', M.pinhoNeve, camadaPinho(v(0, y, 0), h, r, i === 4 ? 0.3 : r * 0.28, 7, i * 0.9));
    // neve na borda de cima de cada camada (a parte que aparece embaixo da camada seguinte)
    const camada = camadaPinho(v(0, y + 0.5, 0), h, r + 0.3, i === 4 ? 0.3 : (r + 0.3) * 0.28, 7, i * 0.9);
    add_('x', M.neve, p => Math.max(camada(p), (r - 3.2) - Math.hypot(p[0], p[2]) * 1, y + 1.6 - p[1]));
  }
  S.raio = 15; S.alto = 60;
  return S;
}
function pedraGelo() {
  const { S, add_ } = cena();
  add_('pele', M.gelo, p => elip(p, v(0, 3.6, 0), v(7, 5, 6)));
  add_('pele', M.gelo, p => cone(p, v(3, 3, -1), v(4, 11, -2), 3, 0.6));
  add_('x', M.neve, p => Math.max(elip(p, v(-1, 6.2, 0.5), v(6, 2.6, 5)), 6.6 - p[1]));
  S.raio = 12; S.alto = 14;
  return S;
}

// casa de Vespéria: madeira escura, telhado pontudo violeta e janelas redondas acesas
function casaVesp(alta) {
  const { S, add_ } = cena();
  const h = alta ? 21 : 15, l = alta ? 9 : 11, pr = alta ? 9 : 8, topo = h + (alta ? 16 : 14);
  add_('x', M.madeiraVesp, p => caixaR(p, v(0, h / 2, 0), v(l, h / 2, pr), 0.3));
  for (const x of [-l, 0, l]) add_('x', M.madeiraVespEsc, p => caixaR(p, v(x, h / 2, pr), v(0.7, h / 2, 0.5), 0.2));
  add_('x', M.porta, p => caixaR(p, v(alta ? 0 : -5, 4.2, pr + 0.3), v(2, 4.2, 0.4), 0.3));
  for (const [x, y] of alta ? [[-5, 11], [5, 11], [-5, 17], [5, 17]] : [[5, 8.5]]) add_('x', M.janelaVesp, p => elip(p, v(x, y, pr + 0.25), v(1.5, 1.5, 0.3)));
  add_('x', M.telhaVesp, telhado(h - 0.5, topo, l + 2.5, pr + 2.5));
  add_('x', M.telhaVespEsc, p => caixaR(p, v(0, topo - 0.3, 0), v(0.7, 0.7, pr + 2.7), 0.3));
  add_('x', M.ametista, p => cone(p, v(0, topo, pr + 2), v(0, topo + 4, pr + 2.4), 0.6, 0.1));
  S.raio = 22; S.alto = topo + 6;
  return S;
}
// torre do crepúsculo: agulha de pedra escura com uma ametista acesa no alto
function torreVesp() {
  const { S, add_ } = cena();
  add_('x', M.pedraVespEsc, p => caixaR(p, v(0, 2, 0), v(10, 2, 10), 0.6));
  add_('x', M.pedraVesp, p => cone(p, v(0, 3, 0), v(0, 36, 0), 7.5, 4.2));
  for (const y of [12, 22, 31]) add_('x', M.janelaVesp, p => elip(p, v(0, y, 6.4 - (y - 3) * 0.1), v(1.3, 2, 0.4)));
  add_('x', M.telhaVesp, p => cone(p, v(0, 35, 0), v(0, 52, 0), 6.2, 0.3));
  add_('x', M.ametista, p => cone(p, v(0, 52, 0), v(0, 58, 0), 1.8, 0.2));
  add_('x', M.porta, p => caixaR(p, v(0, 7, 7.2), v(2, 3.6, 0.5), 0.3));
  S.raio = 15; S.alto = 60;
  return S;
}
// cogumelo gigante (as árvores de Vespéria), com pintas que brilham
function cogumelo() {
  const { S, add_ } = cena();
  add_('x', M.caule, p => cone(p, v(0, 0, 0), v(0.8, 22, 0.4), 3.2, 2.2));
  add_('x', M.chapeu, p => Math.max(elip(p, v(0.8, 23, 0.4), v(12, 7, 12)), 22 - p[1]));
  add_('x', M.chapeuEsc, p => elip(p, v(0.8, 22.4, 0.4), v(11.5, 1.2, 11.5)));
  for (const [x, z] of [[-5, 4], [4, 6], [0, -2], [7, -3], [-6, -5], [2, 9]]) add_('x', M.pinta, p => elip(p, v(x * 0.9 + 0.8, 23 + Math.sqrt(Math.max(0, 1 - (x * x + z * z) / 140)) * 6.6, z * 0.9 + 0.4), v(1.3, 0.6, 1.3)));
  S.raio = 15; S.alto = 32;
  return S;
}
function pedraAmetista() {
  const { S, add_ } = cena();
  add_('pele', M.pedraVesp, p => elip(p, v(0, 3.4, 0), v(7.5, 5, 6.2)));
  add_('pele', M.pedraVesp, p => elip(p, v(3.4, 5.4, -1), v(4.4, 4, 4)));
  for (const [a, b, r] of [[v(-2, 6, 3), v(-3, 12, 4), 1.3], [v(1, 7, 2), v(1.5, 14, 2.6), 1.5], [v(3.6, 6, 1), v(5.6, 11, 1.8), 1]]) add_('x', M.ametista, p => cone(p, a, b, r, 0.2));
  S.raio = 12; S.alto = 16;
  return S;
}
function cogumelinhos() {
  const { S, add_ } = cena();
  for (const [x, z, h] of [[-1.6, 0.6, 3.4], [1.4, -0.4, 4.6], [0.2, 1.8, 2.6]]) {
    add_('x', M.caule, p => cone(p, v(x, 0, z), v(x, h, z), 0.45, 0.35));
    add_('x', M.cogBrilho, p => Math.max(elip(p, v(x, h, z), v(1.3, 0.8, 1.3)), h - 0.1 - p[1]));
  }
  S.raio = 6; S.alto = 8;
  return S;
}

// portal de saída: arco de pedra com um véu de luz na cor do destino
const COR_PORTAL = { rubro: '#e0603c', aureo: '#f2d070', anil: '#8ac4f0', violeta: '#c08aff', cinza: '#d8d4cc', cripta: '#8a6aa8' };
function portal(tom) {
  const { S, add_ } = cena();
  const pedra = tom === 'cripta' ? M.pedraVespEsc : M.pedra, pedraEsc = tom === 'cripta' ? M.basaltoEsc : M.pedraEsc;
  const veu = emissivo(COR_PORTAL[tom]), veuClaro = emissivo('#ffffff');
  for (const s of [-1, 1]) {
    add_('x', pedraEsc, p => caixaR(p, v(s * 8, 1.2, 0), v(3.2, 1.2, 3.2), 0.3));
    add_('x', pedra, p => caixaR(p, v(s * 8, 12, 0), v(2.4, 10, 2.4), 0.5));
    add_('x', pedraEsc, p => caixaR(p, v(s * 8, 22.6, 0), v(2.9, 0.8, 2.9), 0.3));
  }
  // arco: blocos em semicírculo
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI * i / 6, x = Math.cos(a) * 8, y = 23 + Math.sin(a) * 6;
    add_('x', i === 3 ? pedraEsc : pedra, p => caixaR(p, v(x, y, 0), v(1.9, 1.7, 2.6), 0.4));
  }
  add_('x', veu, p => Math.max(caixaR(p, v(0, 13, 0), v(5.6, 11, 0.35), 0.2), -elip(p, v(0, 24, 0), v(1, 1, 3)) * 0 - 100));
  add_('x', veuClaro, p => caixaR(p, v(-2.2, 14, 0.4), v(0.5, 7, 0.2), 0.15));
  add_('x', veu, p => elip(p, v(0, 29.6, 0.6), v(1.3, 1.3, 1.3)));
  S.raio = 14; S.alto = 34;
  return S;
}

// mata variada: árvore alta e fina, árvore jovem, árvore seca, arbusto, toco, tronco caído e rocha pontuda
function arvoreAlta() {
  const { S, add_ } = cena();
  add_('x', M.tronco, p => cone(p, v(0, 0, 0), v(-0.6, 26, 0), 1.9, 1.1));
  add_('x', M.tronco, p => cone(p, v(-0.3, 17, 0), v(4.6, 24, 1), 0.8, 0.5));
  for (const [x, y, z, a, b, m] of [[-0.6, 38, 0, 7.6, 11, M.folha], [2.6, 30, 2.4, 6.4, 5.4, M.folhaEsc], [-4.2, 32, 1.6, 5, 5.6, M.folhaEsc], [-1.6, 45, 1, 5, 6, M.folhaClara]]) add_('x', m, p => elip(p, v(x, y, z), v(a, b, a)));
  S.raio = 14; S.alto = 54; return S;
}
function arvoreJovem() {
  const { S, add_ } = cena();
  add_('x', M.tronco, p => cone(p, v(0, 0, 0), v(0.6, 11, 0), 1.2, 0.7));
  add_('x', M.tronco, p => cone(p, v(0.3, 7, 0), v(-3.6, 13, 0.6), 0.6, 0.4));
  for (const [x, y, z, r, m] of [[1.2, 16, 0, 5.4, M.folha], [-4, 14, 1, 3.7, M.folhaClara], [4, 12.4, 2.4, 3.3, M.folhaEsc]]) add_('x', m, p => elip(p, v(x, y, z), v(r, r * 0.86, r)));
  S.raio = 11; S.alto = 24; return S;
}
function arvoreSeca() {
  const { S, add_ } = cena(), T = M.troncoEsc;
  add_('x', T, p => cone(p, v(0, 0, 0), v(-1.2, 15, 0), 2.6, 1.6)); add_('x', T, p => cone(p, v(-1.2, 15, 0), v(1.6, 30, 0.5), 1.6, 0.5));
  for (const [a, b, r] of [[v(-1.1, 14, 0), v(-9, 23, 2), 1], [v(-9, 23, 2), v(-10.4, 30, 1.6), 0.6], [v(-5.4, 19, 1), v(-7, 27, 0), 0.5], [v(0, 21, 0), v(8, 28, -1), 0.8], [v(8, 28, -1), v(11, 27, 0), 0.4], [v(4.6, 25, -0.4), v(5.4, 33, 0), 0.5], [v(0, 1.6, 0), v(4.4, 0.4, 2.6), 1.1], [v(0, 1.6, 0), v(-4.4, 0.4, 2), 1.1]]) add_('x', T, p => cone(p, a, b, r, r * 0.45));
  S.raio = 14; S.alto = 36; return S;
}
function arbusto() {
  const { S, add_ } = cena();
  for (const [x, y, z, r, m] of [[0, 4.2, 0, 5.2, M.folhaEsc], [-4.8, 3, 1.6, 3.7, M.folha], [4.6, 3.2, 1.2, 4, M.folha], [0.8, 6.4, 2, 3.4, M.folhaClara]]) add_('x', m, p => elip(p, v(x, y, z), v(r, r * 0.8, r)));
  for (const [x, y, z] of [[-3, 5.4, 4.4], [3.4, 5.6, 4.6], [0.4, 8, 4.6]]) add_('x', M.rubroMin, p => elip(p, v(x, y, z), v(0.7, 0.7, 0.7)));
  S.raio = 11; S.alto = 12; return S;
}
function toco() {
  const { S, add_ } = cena();
  add_('x', M.tronco, p => Math.max(cone(p, v(0, 0, 0), v(0, 9, 0), 5, 4), p[1] - 6 - p[0] * 0.18));
  add_('x', M.paredeCasa, p => Math.max(cone(p, v(0, 0, 0), v(0, 9, 0), 4.1, 3.1), Math.abs(p[1] - 6.05 - p[0] * 0.18) - 0.35));
  for (const [x, z] of [[6.4, 2.4], [-6, 3], [0.6, 6.4]]) add_('x', M.troncoEsc, p => cone(p, v(x * 0.4, 1.8, z * 0.4), v(x, 0.4, z), 1.5, 0.6));
  add_('x', M.musgo, p => elip(p, v(-3.2, 4.4, 2.8), v(2, 1.5, 1.4)));
  S.raio = 10; S.alto = 10; return S;
}
function troncoCaido() {
  const { S, add_ } = cena();
  add_('x', M.tronco, p => cone(p, v(-11, 3, 2), v(10, 2.6, -2), 3, 2.3)); add_('x', M.paredeCasa, p => elip(p, v(-13.6, 3, 2.5), v(0.8, 2.2, 2.1)));
  add_('x', M.troncoEsc, p => cone(p, v(3, 4, -0.6), v(5.4, 9, 0), 0.9, 0.4));
  for (const [x, y, z, r] of [[-5, 5.4, 1.4, 2.6], [1.4, 4.9, 0.4, 2.1]]) add_('x', M.musgo, p => elip(p, v(x, y, z), v(r * 1.3, r * 0.5, r)));
  S.raio = 17; S.alto = 11; return S;
}
function rochaPontuda() {
  const { S, add_ } = cena();
  const facetas = (p, x, z, n) => Math.sin(Math.atan2(p[2] - z, p[0] - x) * n) * 0.7;
  add_('x', M.pedra, p => (cone(p, v(-1, 0, 0), v(-2.4, 15, -0.4), 5.4, 1.3) + facetas(p, -1.6, 0, 5)) * 0.82); add_('x', M.pedraEsc, p => (cone(p, v(5, 0, 1.6), v(5.8, 7.4, 1), 3.6, 1) + facetas(p, 5.3, 1.4, 4)) * 0.82);
  S.raio = 12; S.alto = 18; return S;
}
// ---------- cidade em tamanho de gente ----------
// Casas com a porta na altura do personagem (3 casas de largura). O mesmo molde serve a todas as cidades: muda só a paleta.
const PALETA_CIDADE = {
  sol: { parede: mat('#eadfc6'), paredeB: mat('#dcc9a2'), base: mat('#b09a72'), viga: mat('#8a6a3e'), telha: mat('#d0a040'), cume: mat('#a87a28'), porta: mat('#5a4a30'), vidro: mat('#4a6a9a', { brilho: '#cfe6ff' }), folha: mat('#3f6ea8'), toldo: [mat('#c8503a'), mat('#f0e4c8')], metal: M.cupula, flor: [emissivo('#e0503c'), emissivo('#ffd870'), emissivo('#f4f0ff')] },
  // Brasaforte: pedra escura, enxaimel e chaminés acesas
  brasa: { parede: mat('#a08d78'), paredeB: mat('#5a4d47'), base: mat('#4a403c'), viga: mat('#3c2a20'), telha: mat('#8a3626', { luz: '#a4492f' }), cume: mat('#6a241c'), porta: mat('#4a2c1c'), vidro: emissivo('#ffb050'), folha: mat('#6e2a20'), toldo: [mat('#3a3230'), mat('#b04a2e')], metal: M.ferro, flor: null, caixote: [emissivo('#f07a32'), mat('#3a3436')] },
  // Maré Funda: tábuas azuladas, telhado de ardósia com neve
  mar: { parede: mat('#6e8294'), paredeB: mat('#5a4a3c'), base: mat('#7c8894'), viga: mat('#d4dce4'), telha: mat('#35507a'), cume: mat('#263a5a'), porta: mat('#8a4a34'), vidro: emissivo('#ffd88a'), folha: mat('#e4eaf0'), toldo: [mat('#2e5a8a'), mat('#eef2f6')], metal: M.cupula, flor: null, caixote: [mat('#8fb4c8'), mat('#c87a5a')], neve: true, tabua: mat('#52647a') },
  // Vespéria: madeira escura, telhado pontudo violeta, janelas redondas
  vesp: { parede: mat('#5c4c62'), paredeB: mat('#4c4656'), base: mat('#3a3542'), viga: mat('#2c2230'), telha: mat('#5a3a72', { luz: '#745092' }), cume: mat('#3c2650'), porta: mat('#38242e'), vidro: emissivo('#c79bff'), folha: mat('#2c2230'), toldo: [mat('#4a2e5e'), mat('#8a6aa0')], metal: M.ametista, flor: [emissivo('#8affd0'), emissivo('#d8b8ff'), emissivo('#8affd0')], caixote: [emissivo('#b070e8'), emissivo('#8affd0')], pico: 15, redonda: true },
};
// telhado de duas águas com fileiras de telha marcadas
const telhas = (base, topo, l, pr, z0 = 0) => { const f = telhado(base, topo, l, pr), n = Math.hypot(topo - base, l); return (p) => { const q = [p[0], p[1], p[2] - z0], desce = (Math.abs(q[0]) * l - (q[1] - topo) * (topo - base)) / n, fila = desce / 4.6, k = fila - Math.floor(fila), col = (q[2] / 4.2 + (Math.floor(fila) & 1) * 0.5), m = Math.abs(col - Math.floor(col) - 0.5) * 2; return f(q) + 0.9 * (1 - k) * 0.55 + (m > 0.86 ? 0.35 : 0); }; };
function casaGrande(tema, tipo) {
  const { S, add_ } = cena(), C = PALETA_CIDADE[tema], a = (m, f) => add_('x', m, f), cx = (m, x, y, z, w, h, d, r = 0.3) => a(m, (p) => caixaR(p, v(x, y, z), v(w, h, d), r));
  const l = tipo === 1 ? 27 : 33, pr = tipo === 1 ? 24 : 23, h = tipo === 1 ? 76 : 48, alto = h + (tipo === 1 ? 22 : 26) + (C.pico || 0);
  cx(C.parede, 0, h / 2, 0, l, h / 2, pr, 0.6);
  // empena
  a(C.parede, (p) => Math.max(telhado(h - 1, alto - 1.5, l - 0.5, pr)(p), Math.abs(p[2]) - pr));
  cx(C.base, 0, 3.4, 0, l + 1.1, 3.4, pr + 1.1, 0.4);
  // pedras soltas na base e cantos
  for (const [x, z] of [[-l, pr], [l, pr], [l, -pr]]) for (let y = 9; y < h - 4; y += 9) cx(C.base, x, y, z, (y / 9) & 1 ? 3.2 : 2.2, 2.6, (y / 9) & 1 ? 2.2 : 3.2, 0.4);
  if (C.tabua) for (let y = 11; y < h - 3; y += 6) cx(C.tabua, 0, y, 0, l + 0.3, 0.45, pr + 0.3, 0.1);
  // enxaimel: vigas em diagonal na fachada e na lateral
  if (tema === 'brasa') for (const [u, lado] of [[-l + 9, 0], [l - 9, 0], [-12, 1], [13, 1]]) for (const s of [-1, 1]) a(C.viga, (p) => { const x = lado ? p[2] - u : p[0] - u, z = lado ? -p[0] - l : p[2] - pr, y = p[1] - (h - 13); return Math.max(Math.abs(x * 0.72 + s * y * 0.7) - 1, Math.abs(y) - 11, Math.abs(z) - 0.7); });
  // vigas
  cx(C.viga, 0, h - 1, 0, l + 0.8, 1.5, pr + 0.8, 0.2); if (tipo === 1) cx(C.viga, 0, 42, 0, l + 0.8, 1.5, pr + 0.8, 0.2);
  a(C.telha, telhas(h - 2.4, alto, l + 5, pr + 4.4)); cx(C.cume, 0, alto - 0.6, 0, 1.6, 1.4, pr + 5, 0.6);
  for (const s of [-1, 1]) a(C.viga, (p) => { const q = [s * p[0], p[1], p[2]]; const hh = alto - h + 1.8, ll = l + 4.6, plano = (Math.abs(q[0]) * hh + (q[1] - alto + 1.2) * ll) / Math.hypot(hh, ll); return Math.max(Math.abs(plano) - 1.1, Math.abs(p[2] - pr - 4.2) - 0.7, h - 3 - p[1], -q[0]); });
  // porta em arco, com degrau, batente e maçaneta (frente: z positivo)
  const px = tipo === 0 ? -14 : 0, F = pr + 0.5, arco = (m, w, hh, d, z) => a(m, (p) => Math.max(Math.min(caixaR(p, v(px, hh / 2, z), v(w, hh / 2, d), 0.2), elip(p, v(px, hh, z), v(w, w * 0.75, d * 1.6))), Math.abs(p[2] - z) - d));
  arco(C.base, 10.4, 31, 1.1, F); arco(C.porta, 8, 30.5, 1.6, F); for (const x of [-4, 0, 4]) cx(C.viga, px + x, 16, F + 1.6, 0.35, 15, 0.3, 0.1);
  a(C.metal, (p) => elip(p, v(px + 5.4, 16, F + 2.2), v(1.1, 1.1, 0.8))); cx(C.base, px, 1.4, F + 5, 11.5, 1.4, 5, 0.4);
  const janela = (x, y, z, lado, flores) => { // lado 0: frente; 1: lateral que a câmera vê
    const c = (m, u, w, t, A, B, D, r) => (lado ? cx(m, -z - t, y + w, x + u, D, B, A, r) : cx(m, x + u, y + w, z + t, A, B, D, r));
    if (C.redonda) {
      const e = (m, t, r, dd) => a(m, (p) => elip(p, lado ? v(-z - t, y, x) : v(x, y, z + t), lado ? v(dd, r, r) : v(r, r, dd)));
      e(C.viga, 0.4, 7.6, 1.2); e(C.vidro, 1.2, 5.8, 1); c(C.viga, 0, 0, 2.1, 0.5, 5.8, 0.3, 0.1); c(C.viga, 0, 0, 2.1, 5.8, 0.5, 0.3, 0.1);
      if (flores) for (let i = 0; i < 3; i++) { const u = -4 + i * 4, q = lado ? v(-z - 2, y - 8.6, x + u) : v(x + u, y - 8.6, z + 2); a(M.caule, (p) => elip(p, q, v(0.8, 2.4, 0.8))); a(C.flor[i], (p) => Math.max(elip(p, [q[0], q[1] + 1.6, q[2]], v(2.4, 1.7, 2.4)), q[1] + 1.4 - p[1])); }
      return;
    }
    c(C.viga, 0, 0, 0.4, 6.2, 7.6, 0.8, 0.2); c(C.vidro, 0, 0, 0.9, 5, 6.4, 0.7, 0.1); c(C.viga, 0, 0, 1.5, 0.45, 6.4, 0.3, 0.1); c(C.viga, 0, 0, 1.5, 5, 0.45, 0.3, 0.1);
    for (const s of [-1, 1]) { c(C.folha, s * 9, 0, 0.6, 2.7, 7.4, 0.7, 0.2); for (const q of [-4, 0, 4]) c(tema === 'sol' ? C.vidro : C.cume, s * 9, q, 1.3, 1.9, 0.4, 0.2, 0.1); }
    if (flores && !C.flor) { c(C.neve ? M.neve : C.base, 0, -8.8, 1.8, 7.6, C.neve ? 1.5 : 1, 1.8, 0.8); if (C.neve) c(M.neve, 0, 8.4, 1.4, 7, 1.1, 1.4, 0.8); }
    else if (flores) { c(C.viga, 0, -9.4, 2.6, 7.4, 1.7, 2.2, 0.3); for (let i = 0; i < 7; i++) { const u = -6 + i * 2, m = i % 2 ? C.flor[i % 3] : M.folhaClara, q = lado ? v(-z - 3, y - 6.6 + (i % 3) * 0.8, x + u) : v(x + u, y - 6.6 + (i % 3) * 0.8, z + 3); a(m, (p) => elip(p, q, v(1.6, 1.6, 1.6))); } }
  };
  if (tipo === 0) { janela(13, 26, pr, 0, true); janela(-9, 26, l, 1, false); janela(11, 26, l, 1, true); }
  if (tipo === 1) { janela(-14, 60, pr, 0, true); janela(14, 60, pr, 0, true); janela(0, 60, l, 1, true); janela(0, 24, l, 1, false); }
  if (tipo === 2) { janela(-19, 25, pr, 0, true); janela(19, 25, pr, 0, true); janela(0, 26, l, 1, true); }
  // óculo na empena e placa com o sol
  a(C.viga, (p) => elip(p, v(0, h + 7, pr + 0.6), v(4.6, 4.6, 1))); a(C.vidro, (p) => elip(p, v(0, h + 7, pr + 1.2), v(3.4, 3.4, 0.9)));
  if (tipo === 0) { // toldo listrado sobre a vitrine e caixotes
    for (let i = 0; i < 7; i++) a(C.toldo[i % 2], (p) => { const u = p[0] - (1 + i * 4), t = (p[2] - pr) / 13; return Math.max(Math.abs(u) - 2.05, Math.abs(p[1] - (41 - t * 9)) - 0.8, -t * 13, (t - 1) * 13) * 0.8; });
    for (const [x, z, k] of [[9, pr + 8, 5], [19, pr + 7, 4.4]]) { cx(C.viga, x, k * 0.8, z, k, k * 0.8, k * 0.8, 0.3); for (let i = 0; i < 6; i++) a((C.caixote || C.flor)[i % 2], (p) => elip(p, v(x - 2.6 + (i % 3) * 2.6, k * 1.65, z - 1.4 + (i > 2 ? 2.6 : 0)), v(1.7, 1.5, 1.7))); }
  }
  if (tipo === 1) { // sacada
    cx(C.viga, 0, 43.6, pr + 5, 13, 1, 5.4, 0.2); for (let i = 0; i < 9; i++) cx(C.viga, -12 + i * 3, 48.4, pr + 9.6, 0.5, 4.4, 0.5, 0.1); cx(C.viga, 0, 53, pr + 9.6, 13, 0.8, 0.8, 0.2); cx(C.porta, 0, 57, pr + 0.6, 5.6, 12, 0.7, 0.2); cx(C.vidro, 0, 59, pr + 1.2, 4.2, 8, 0.5, 0.1);
  }
  if (tipo === 2) { cx(C.base, 17, h + 18, -9, 4.4, 17, 4.4, 0.5); cx(C.viga, 17, h + 35, -9, 5.4, 1.4, 5.4, 0.3); for (const s of [-1, 1]) cx(C.viga, s * 13, 20, pr + 9, 1.1, 20, 1.1, 0.2); a(C.telha, (p) => Math.max(Math.abs(p[0]) - 16, Math.abs(p[1] - (46 - (p[2] - pr) * 0.5)) - 1.2, pr - p[2], p[2] - pr - 12.5) * 0.85); }
  if (C.neve) { // neve grossa na parte alta do telhado, com a borda irregular, e pingentes de gelo
    const f = telhado(h - 2.4, alto + 1.6, l + 5.4, pr + 5.2);
    a(M.neve, (p) => Math.max(f(p), h + (alto - h) * (0.36 + 0.13 * Math.sin(p[2] * 0.33 + (p[0] > 0 ? 2 : 0)) + 0.07 * Math.sin(p[2] * 0.9)) - p[1]) * 0.8);
    for (let i = 0; i < 9; i++) a(M.gelo, (p) => cone(p, v(-l - 4.6, h - 5.4, -20 + i * 5), v(-l - 4.6, h - 9 - (i * 7 % 4) * 1.5, -20 + i * 5), 0.9, 0.15));
  }
  if (tema === 'brasa') { // chaminé larga com brasa no alto
    const [x, z] = tipo === 1 ? [13, -10] : tipo === 0 ? [-15, -10] : [17, -9], y = alto + 9;
    cx(C.base, x, (h + y) / 2, z, 5.6, (y - h) / 2, 5.6, 0.4); cx(C.viga, x, y, z, 6.8, 1.3, 6.8, 0.3); cx(M.brasa, x, y + 1.4, z, 4.4, 0.8, 4.4, 0.3); for (const d of [-5.7]) cx(M.brasaFraca, x + d, y - 7, z, 0.3, 2.4, 1, 0.1);
  }
  if (tema === 'vesp') { // cristal no cume e cogumelos no pé da parede
    a(M.ametista, (p) => cone(p, v(0, alto, pr + 3), v(0, alto + 8, pr + 4), 1.5, 0.2));
    for (const [x, z, k] of [[-l - 3, 12, 7], [-l - 4, 5, 4.6], [l - 4, pr + 5, 6], [l - 10, pr + 4, 4]]) { a(M.caule, (p) => cone(p, v(x, 0, z), v(x, k, z), 1.5, 1.1)); a(M.cogBrilho, (p) => Math.max(elip(p, v(x, k, z), v(k * 0.62, k * 0.5, k * 0.62)), k - 0.3 - p[1])); }
    if (tipo === 1) { // torreão na quina
      a(C.parede, (p) => cone(p, v(-l + 2, 40, pr - 2), v(-l + 2, h + 8, pr - 2), 9.4, 9.4)); a(C.base, (p) => cone(p, v(-l + 2, 30, pr - 2), v(-l + 2, 41, pr - 2), 2, 9.8)); a(C.telha, (p) => cone(p, v(-l + 2, h + 12, pr - 2), v(-l + 2, h + 40, pr - 2), 11.6, 0.6));
      a(C.vidro, (p) => elip(p, v(-l + 2, h - 6, pr + 7), v(3, 5, 1.4))); a(C.vidro, (p) => elip(p, v(-l - 7, h - 6, pr - 2), v(1.4, 5, 3)));
    }
  }
  S.raio = 52; S.alto = alto + 16; return S;
}
// ---------- marcos das cidades (o que o templo é para Solária) ----------
function forjaGrande() {
  const { S, add_ } = cena(), C = PALETA_CIDADE.brasa, a = (m, f) => add_('x', m, f), cx = (m, x, y, z, w, h, d, r = 0.4) => a(m, (p) => caixaR(p, v(x, y, z), v(w, h, d), r));
  cx(C.base, 0, 2, 0, 44, 2, 36); cx(M.basaltoEsc, 0, 5, 0, 41, 1.6, 33);
  cx(C.paredeB, 0, 30, -2, 37, 26, 27); for (const [x, z] of [[-37, 25], [37, 25], [37, -29]]) for (let y = 11; y < 54; y += 9) cx(C.base, x, y, z, (y / 9) & 1 ? 4 : 2.8, 3, (y / 9) & 1 ? 2.8 : 4);
  for (let y = 14; y < 54; y += 8) cx(C.base, 0, y, -2, 37.3, 0.4, 27.3, 0.1);
  a(C.telha, telhas(54, 84, 43, 32, -2)); cx(C.cume, 0, 83.4, -2, 2, 1.6, 33); cx(C.viga, 0, 54.6, -2, 38, 1.8, 28);
  a(C.paredeB, (p) => Math.max(telhado(54, 82, 37, 27)([p[0], p[1], p[2] + 2]), Math.abs(p[2] + 2) - 27));
  // boca da fornalha: arco de pedra, ferro derretido e grade
  const arco = (m, w, h, z, d) => a(m, (p) => Math.max(Math.min(caixaR(p, v(-6, h / 2 + 5, z), v(w, h / 2, d), 0.2), elip(p, v(-6, h + 5, z), v(w, w * 0.9, d * 3))), Math.abs(p[2] - z) - d));
  arco(C.base, 19, 22, 25.6, 2.4); arco(M.brasaFraca, 15, 21, 26.6, 2); arco(M.brasa, 11.5, 17, 27.4, 1.8); a(M.janela, (p) => elip(p, v(-6, 10, 29.2), v(8, 6, 1.4)));
  for (const x of [-15, -9, -3, 3]) cx(M.bigorna, x, 13, 29.6, 0.8, 8.5, 0.6, 0.2); cx(M.bigorna, -6, 21, 29.6, 12, 0.8, 0.7, 0.2);
  // martelo e escudo na empena, porta lateral
  cx(M.ferro, 0, 66, 26.5, 7, 3, 1.4); cx(C.viga, 0, 58, 26.3, 1.2, 9, 1); a(C.porta, (p) => caixaR(p, v(25, 17, 25.6), v(6.5, 12, 0.8), 0.3)); cx(C.base, 25, 30.5, 25.8, 8, 1.6, 1.2); cx(M.brasa, 25, 36, 25.8, 3.6, 2.4, 0.7);
  for (const z of [-16, 0, 14]) { cx(C.base, -37.3, 32, z, 0.8, 9, 5); cx(M.janela, -37.9, 32, z, 0.6, 7.4, 3.6); cx(C.viga, -38.4, 32, z, 0.4, 7.4, 0.5, 0.1); }
  // duas chaminés altas com cintas de ferro
  for (const [x, z, h, r] of [[20, -16, 124, 9], [-22, -18, 104, 7.4]]) { a(C.paredeB, (p) => cone(p, v(x, 50, z), v(x, h, z), r + 1.8, r)); for (let y = 66; y < h; y += 13) a(C.base, (p) => cone(p, v(x, y, z), v(x, y + 1, z), r + 1.4, r + 1.4)); a(C.base, (p) => Math.max(Math.hypot(p[0] - x, p[2] - z) - r - 2.6, Math.abs(p[1] - h - 6) - 2.4)); a(M.brasa, (p) => elip(p, v(x, h + 8.4, z), v(r - 0.6, 3.4, r - 0.6))); }
  cx(M.bigorna, 33, 9, 32, 5, 2.2, 3); a(M.brasa, (p) => elip(p, v(20, 7, 33), v(4, 3, 3)));
  S.raio = 58; S.alto = 142; return S;
}
function farolGrande() {
  const { S, add_ } = cena(), C = PALETA_CIDADE.mar, a = (m, f) => add_('x', m, f), cx = (m, x, y, z, w, h, d, r = 0.4) => a(m, (p) => caixaR(p, v(x, y, z), v(w, h, d), r));
  // rochedo com neve
  for (const [x, z, r, h] of [[-4, 2, 34, 9], [20, 14, 17, 6], [-24, -8, 16, 7], [14, -18, 18, 7]]) { a(C.base, (p) => elip(p, v(x, 0, z), v(r, h, r * 0.86))); a(M.neve, (p) => Math.max(elip(p, v(x, 1, z), v(r - 1, h, r * 0.86 - 1)), h * 0.45 + 1.4 * Math.sin(p[0] * 0.3 + p[2] * 0.4) - p[1])); }
  // casinha do faroleiro
  cx(C.parede, 22, 20, 8, 15, 14, 14); for (let y = 12; y < 32; y += 5) cx(C.tabua, 22, y, 8, 15.3, 0.4, 14.3, 0.1); a(C.telha, (p) => telhas(33, 49, 19, 17)([p[0] - 22, p[1], p[2] - 8])); a(M.neve, (p) => Math.max(telhado(33, 50.4, 19.4, 17.6)([p[0] - 22, p[1], p[2] - 8]), 40 + 1.6 * Math.sin(p[2] * 0.5) - p[1])); cx(C.porta, 17, 16, 22.6, 4.6, 9.4, 0.7); cx(C.vidro, 29, 20, 22.6, 3.8, 4.4, 0.6); cx(C.viga, 29, 20, 23.2, 0.4, 4.4, 0.4, 0.1); cx(M.neve, 29, 14.8, 23.4, 5, 1, 1.4);
  // torre listrada
  const tx = -9, tz = -2; for (let i = 0; i < 7; i++) a(i % 2 ? M.farolAzul : M.farolBranco, (p) => Math.max(cone(p, v(tx, 4, tz), v(tx, 116, tz), 19, 11.6), Math.abs(p[1] - (14 + i * 15)) - 7.52));
  for (const y of [40, 70, 98]) { const r = 19 - (y - 4) * 0.066; a(C.viga, (p) => elip(p, v(tx, y, tz + r - 0.4), v(3.6, 5.4, 1.4))); a(C.vidro, (p) => elip(p, v(tx, y, tz + r + 0.4), v(2.4, 4, 1.2))); }
  cx(C.porta, tx, 17, tz + 18, 5, 11, 1.4); a(C.viga, (p) => elip(p, v(tx, 29, tz + 18), v(6, 3, 1.4)));
  // varanda, lanterna acesa e cúpula
  a(C.base, (p) => Math.max(Math.hypot(p[0] - tx, p[2] - tz) - 17, Math.abs(p[1] - 117) - 1.6)); a(M.bigorna, (p) => Math.max(Math.abs(Math.hypot(p[0] - tx, p[2] - tz) - 15.8) - 0.5, Math.abs(p[1] - 125) - 0.6)); for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6; cx(M.bigorna, tx + Math.cos(t) * 15.8, 121, tz + Math.sin(t) * 15.8, 0.5, 4.4, 0.5, 0.1); }
  a(M.luzFarol, (p) => Math.max(Math.hypot(p[0] - tx, p[2] - tz) - 9, Math.abs(p[1] - 127) - 8.4)); for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4 + 0.2; cx(M.farolAzul, tx + Math.cos(t) * 9.2, 127, tz + Math.sin(t) * 9.2, 0.8, 8.6, 0.8, 0.1); }
  a(M.farolAzul, (p) => cone(p, v(tx, 137, tz), v(tx, 150, tz), 13, 1)); a(M.neve, (p) => Math.max(cone(p, v(tx, 138.4, tz), v(tx, 151.6, tz), 13, 1), 142 + 1.6 * Math.sin(p[0] * 0.7) - p[1])); a(M.cupula, (p) => elip(p, v(tx, 154, tz), v(2.2, 2.6, 2.2)));
  S.raio = 46; S.alto = 160; return S;
}
function torreVespGrande() {
  const { S, add_ } = cena(), C = PALETA_CIDADE.vesp, a = (m, f) => add_('x', m, f), cx = (m, x, y, z, w, h, d, r = 0.4) => a(m, (p) => caixaR(p, v(x, y, z), v(w, h, d), r));
  for (let i = 0; i < 3; i++) a(i % 2 ? C.paredeB : C.base, (p) => Math.max(Math.hypot(p[0], p[2]) - 40 + i * 5, Math.abs(p[1] - 1.6 - i * 3.2) - 1.6));
  const torre = (x, z, r0, r1, y0, y1, bico, dx) => {
    a(C.paredeB, (p) => cone(p, v(x, y0, z), v(x, y1, z), r0, r1)); for (let y = y0 + 12; y < y1; y += 14) a(C.base, (p) => { const t = (y - y0) / (y1 - y0), r = r0 + (r1 - r0) * t; return Math.max(Math.hypot(p[0] - x, p[2] - z) - r - 0.7, Math.abs(p[1] - y) - 0.8); });
    a(C.base, (p) => Math.max(Math.hypot(p[0] - x, p[2] - z) - r1 - 3, Math.abs(p[1] - y1) - 2));
    // telhado em agulha, com a ponta torta
    a(C.telha, (p) => { const t = Math.max(0, p[1] - y1) / bico, k = Math.floor((p[1] - y1) / 4.4), q = (p[1] - y1) / 4.4 - k; return Math.max(cone([p[0] - dx * t * t, p[1], p[2]], v(x, y1 + 5, z), v(x, y1 + bico, z), r1 + 5, 0.7) + (1 - q) * 0.5, y1 + 1 - p[1]) * 0.85; });
    a(M.ametista, (p) => cone(p, v(x + dx, y1 + bico - 1, z), v(x + dx * 1.1, y1 + bico + 11, z), 2.4, 0.3));
  };
  torre(-3, -5, 24, 17, 8, 104, 54, 7); torre(22, 10, 11, 9.4, 8, 62, 32, 3); torre(-25, 6, 10, 8.4, 8, 46, 28, -3);
  for (const [x, y, z, w, h] of [[-3, 56, 14.6, 4, 7], [-3, 86, 12.6, 3.6, 6], [22, 46, 20, 2.8, 5], [-25, 34, 15, 2.4, 4.4]]) { a(C.viga, (p) => elip(p, v(x, y, z - 0.4), v(w + 1.6, h + 1.6, 2))); a(C.vidro, (p) => elip(p, v(x, y, z + 0.6), v(w, h, 1.8))); cx(C.viga, x, y, z + 2.2, 0.5, h, 0.5, 0.1); }
  for (const [y, z] of [[60, -5], [88, -5]]) a(C.vidro, (p) => elip(p, v(-3 - 24 + (y - 8) * 0.073 + 0.6, y, z), v(1.6, 5.4, 3.2)));
  // porta com degraus e o olho violeta sobre ela
  cx(C.base, -3, 18, 18.6, 9.4, 14, 1.6); a(C.base, (p) => elip(p, v(-3, 32, 18.6), v(9.4, 6, 1.8))); cx(C.porta, -3, 18, 20.4, 7, 13.4, 1); a(C.porta, (p) => elip(p, v(-3, 31, 20.4), v(7, 4.6, 1))); cx(C.metal, 1.6, 18, 21.6, 0.8, 0.8, 0.6); cx(C.paredeB, -3, 5, 32, 12, 2, 8); cx(C.base, -3, 3, 38, 14, 2, 8);
  // cristais no chão e pedras flutuando
  for (const [x, z, h, r, q] of [[30, 26, 17, 3.6, 3], [35, 20, 11, 2.6, 4], [-32, 22, 14, 3.2, -4], [-36, 14, 9, 2.2, -3], [16, 32, 8, 2, 1]]) a(M.ametista, (p) => cone(p, v(x, 2, z), v(x + q, h, z), r, 0.4));
  for (const [x, y, z, r] of [[14, 118, 12, 3.4], [-26, 96, 8, 2.8], [26, 104, -6, 2.4]]) { a(M.ametista, (p) => cone(p, v(x, y, z), v(x, y + r * 2.4, z), r, 0.3)); a(M.ametista, (p) => cone(p, v(x, y - r * 2, z), v(x, y, z), 0.3, r)); }
  S.raio = 46; S.alto = 174; return S;
}
// muralha: um pano de muro entre duas casas vizinhas do mapa (direções leste, sudeste e sudoeste) e a torre do portão
const DIR_MURO = { e: [20.6, 20.6], se: [-7.1, 27.7], so: [-27.7, 7.1] };
function panoMuro(tema, dir) {
  const { S, add_ } = cena(), C = PALETA_CIDADE[tema], [X, Z] = DIR_MURO[dir], L = Math.hypot(X, Z), ux = X / L, uz = Z / L, h = 25;
  if (tema === 'mar') { // paliçada de troncos com neve nas pontas
    const n = Math.round(L / 6), P = (p) => [p[0] * ux + p[2] * uz, p[1], -p[0] * uz + p[2] * ux];
    for (let k = 0; k < n; k++) { const u = (k + 0.5) * L / n, y = h + 3 + (k * 7 + (dir === 'e' ? 0 : 3)) % 4, m = k % 2 ? mat('#6a5442') : C.paredeB; add_('x', m, (p) => { const q = P(p); return Math.max(Math.hypot(q[0] - u, q[2]) - 3.3, q[1] - y, -q[1]); }); add_('x', m, (p) => cone(P(p), v(u, y, 0), v(u, y + 5, 0), 3.2, 0.5)); add_('x', M.neve, (p) => cone(P(p), v(u, y + 2.2, 0), v(u, y + 6, 0), 2.6, 0.7)); }
    for (const y of [9, 20]) for (const w of [-1, 1]) add_('x', C.viga === undefined ? C.base : mat('#4a3a2e'), (p) => caixaR(P(p), v(L / 2, y, w * 3.4), v(L / 2 + 1, 1.3, 0.8), 0.3)); add_('x', M.neve, (p) => caixaR(P(p), v(L / 2, 0.8, 0), v(L / 2 + 3, 1.6, 5.6), 1.4));
    S.raio = L + 9; S.alto = h + 16; return S;
  }
  // coordenadas do muro: u ao longo, w na espessura
  const cx = (m, u, y, w, a, b, d, r = 0.3) => add_('x', m, (p) => { const q = [p[0] * ux + p[2] * uz, p[1], -p[0] * uz + p[2] * ux]; return caixaR(q, v(u, y, w), v(a, b, d), r); });
  cx(C.paredeB, L / 2, h / 2, 0, L / 2 + 3, h / 2, 4.6); cx(C.base, L / 2, 2.4, 0, L / 2 + 3.4, 2.4, 5.4);
  for (const w of [-1, 1]) for (let l = 0; l < 3; l++) for (let k = 0; k < 4; k++) cx(C.base, (k + (l & 1 ? 0.55 : 0.1)) * L / 4 + 2, 8.4 + l * 5.6, w * 4.7, L / 9.5, 0.28, 0.25, 0.1);
  cx(C.base, L / 2, h, 0, L / 2 + 3.2, 1.1, 5.5); 
  if (tema === 'vesp') for (let k = 0; k < 4; k++) add_('x', k % 2 ? C.base : C.paredeB, (p) => { const q = [p[0] * ux + p[2] * uz, p[1], -p[0] * uz + p[2] * ux]; return cone(q, v((k + 0.5) * L / 4, h, 0), v((k + 0.5) * L / 4, h + (k % 2 ? 7 : 12), 0), 3, 0.3); });
  else for (let k = 0; k < 3; k++) cx(tema === 'brasa' ? C.paredeB : C.parede, (k + 0.5) * L / 3, h + 3.4, 0, L / 11, 2.6, 4.4);
  if (tema === 'brasa') for (const w of [-1, 1]) cx(M.brasaFraca, L / 2, 14, w * 4.8, 1.2, 4, 0.3, 0.1);
  if (tema === 'vesp') for (const w of [-1, 1]) cx(M.ametista, L / 2, 14, w * 4.8, 1, 1.6, 0.3, 0.1);
  S.raio = L + 9; S.alto = h + 10; return S;
}
function torrePortao(tema) {
  const { S, add_ } = cena(), C = PALETA_CIDADE[tema], cx = (m, x, y, z, w, h, d) => add_('x', m, (p) => caixaR(p, v(x, y, z), v(w, h, d), 0.4)), r = 13, h = 54;
  cx(C.base, 0, 2.6, 0, r + 1.2, 2.6, r + 1.2); cx(C.paredeB, 0, h / 2, 0, r, h / 2, r); cx(C.base, 0, 30, 0, r + 0.5, 0.9, r + 0.5);
  for (const [x, z] of [[-r, r], [r, r], [-r, -r]]) for (let y = 9; y < h - 2; y += 9) cx(C.base, x, y, z, (y / 9) & 1 ? 2.6 : 1.8, 2.4, (y / 9) & 1 ? 1.8 : 2.6);
  if (tema !== 'sol') {
    const T = (m, f) => add_('x', m, f); cx(C.base, 0, h, 0, r + 2, 1.6, r + 2); cx(C.folha, 0, h - 17, r + 0.5, 5, 12, 0.4);
    if (tema === 'brasa') { for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (a || b) cx(C.paredeB, a * (r - 0.4), h + 4.2, b * (r - 0.4), 2.8, 2.8, 2.8); T(M.bigorna, (p) => cone(p, v(0, h + 2, 0), v(0, h + 9, 0), 4, 8.4)); T(M.brasaFraca, (p) => elip(p, v(0, h + 11, 0), v(7.4, 3, 7.4))); for (const [x, z, y, q] of [[0, 0, 26, 4.4], [-3.4, 2, 20, 3], [3.4, 1, 21, 3.2], [1, -3, 18, 3]]) T(q > 4 ? M.brasa : M.janela, (p) => cone(p, v(x, h + 11, z), v(x * 0.6, h + y, z * 0.6), q, 0.4)); T(M.brasa, (p) => elip(p, v(0, h - 15, r + 1), v(2.6, 3.6, 0.5))); }
    if (tema === 'mar') { T(C.telha, (p) => cone(p, v(0, h + 2, 0), v(0, h + 27, 0), 16.6, 0.8)); T(M.neve, (p) => Math.max(cone(p, v(0, h + 3.6, 0), v(0, h + 29, 0), 16.6, 0.9), h + 11 + 2 * Math.sin(Math.atan2(p[2], p[0]) * 5) - p[1])); T(M.farolBranco, (p) => Math.max(elip(p, v(0, h - 14, r + 1), v(3, 3, 0.6)))); cx(M.farolBranco, 0, h - 20, r + 1, 0.8, 5, 0.4); }
    if (tema === 'vesp') { T(C.telha, (p) => { const k = (p[1] - h) / 4.4, q = k - Math.floor(k); return (cone(p, v(0, h + 3, 0), v(0, h + 40, 0), 16, 0.6) + (1 - q) * 0.5) * 0.85; }); T(M.ametista, (p) => cone(p, v(0, h + 39, 0), v(0, h + 48, 0), 2.2, 0.3)); T(M.ametista, (p) => elip(p, v(0, h - 15, r + 1), v(2.2, 3.6, 0.6))); }
    T(C.vidro, (p) => elip(p, v(-r - 0.3, h - 14, 0), v(0.9, 5, 2.4)));
    S.raio = 24; S.alto = h + 50; return S;
  }
  cx(C.base, 0, h, 0, r + 2, 1.6, r + 2); for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (a || b) cx(C.parede, a * (r - 0.4), h + 4.2, b * (r - 0.4), 2.8, 2.8, 2.8);
  add_('x', C.telha, (p) => { const q = Math.max(Math.abs(p[0]), Math.abs(p[2])), t = (p[1] - h - 3) / 24; return Math.max((q - 10.6 * (1 - t)) * 0.85, h + 3 - p[1]); });
  add_('x', M.sol, (p) => elip(p, v(0, h + 28, 0), v(1.8, 1.8, 1.8)));
  cx(C.folha, 0, h - 17, r + 0.5, 5, 12, 0.4); add_('x', M.sol, (p) => elip(p, v(0, h - 14, r + 1), v(3, 3, 0.5)));
  cx(C.vidro, -r - 0.3, h - 14, 0, 0.4, 5, 1.6);
  S.raio = 22; S.alto = h + 32; return S;
}
function poste() {
  const { S, add_ } = cena(), F = M.bigorna;
  add_('x', M.arenitoEsc, p => cone(p, v(0, 0, 0), v(0, 3, 0), 3.6, 2.4)); add_('x', F, p => cone(p, v(0, 2, 0), v(0, 46, 0), 1.2, 0.8)); add_('x', F, p => caixaR(p, v(0, 47, 0), v(3.4, 0.8, 3.4), 0.3));
  add_('x', M.sol, p => caixaR(p, v(0, 51.6, 0), v(2.5, 3.8, 2.5), 0.6)); add_('x', F, p => cone(p, v(0, 56, 0), v(0, 60, 0), 3.4, 0.5));
  S.raio = 7; S.alto = 64; return S;
}
function posteCidade(tema) {
  const { S, add_ } = cena(), F = tema === 'mar' ? M.madeira : M.bigorna, a = (m, f) => add_('x', m, f), cx = (m, x, y, z, w, h, d, r = 0.3) => a(m, (p) => caixaR(p, v(x, y, z), v(w, h, d), r));
  if (tema === 'brasa') { a(M.basalto, p => cone(p, v(0, 0, 0), v(0, 5, 0), 5, 3)); for (const s of [-1, 0, 1]) a(F, p => cone(p, v(s * 3.4, 2, s ? -1.6 : 3), v(0, 34, 0), 0.9, 0.9)); a(F, p => cone(p, v(0, 32, 0), v(0, 39, 0), 2, 6)); a(M.brasaFraca, p => elip(p, v(0, 40, 0), v(5.2, 2.2, 5.2))); for (const [x, z, y, r] of [[0, 0, 56, 3.4], [-2.6, 1, 50, 2.2], [2.6, 0.6, 51, 2.4]]) a(r > 3 ? M.brasa : M.janela, p => cone(p, v(x, 41, z), v(x * 0.5, y, z), r, 0.3)); }
  if (tema === 'mar') { a(M.neve, p => elip(p, v(0, 0, 0), v(6, 2.6, 6))); a(F, p => cone(p, v(0, 0, 0), v(0, 54, 0), 2, 1.6)); cx(F, 4, 51, 0, 7, 1, 1); a(M.neve, p => caixaR(p, v(4, 52.6, 0), v(7, 0.8, 1.3), 0.7)); cx(M.bigorna, 9, 48, 0, 0.3, 2.4, 0.3); cx(M.luzFarol, 9, 42, 0, 2.6, 3.6, 2.6, 0.6); cx(M.bigorna, 9, 46, 0, 3.2, 0.7, 3.2); cx(M.bigorna, 9, 38, 0, 3.2, 0.7, 3.2); a(M.neve, p => elip(p, v(0, 54.6, 0), v(2.4, 1.6, 2.4))); }
  if (tema === 'vesp') { a(M.pedraVespEsc, p => cone(p, v(0, 0, 0), v(0, 4, 0), 4.4, 2.6)); a(F, p => cone(p, v(0, 2, 0), v(0, 44, 0), 1.3, 1)); for (let i = 0; i < 6; i++) { const t0 = i * Math.PI / 6, t1 = (i + 1) * Math.PI / 6; a(F, p => cone(p, v(5 - Math.cos(t0) * 5, 44 + Math.sin(t0) * 9, 0), v(5 - Math.cos(t1) * 5, 44 + Math.sin(t1) * 9, 0), 0.9, 0.9)); } a(M.ametista, p => cone(p, v(10, 36, 0), v(10, 43, 0), 3.2, 1)); a(M.ametista, p => cone(p, v(10, 31, 0), v(10, 36, 0), 0.4, 3.2)); }
  S.raio = 14; S.alto = 64; return S;
}
function adornoCidade(tema) {
  const { S, add_ } = cena(), a = (m, f) => add_('x', m, f), cx = (m, x, y, z, w, h, d, r = 0.3) => a(m, (p) => caixaR(p, v(x, y, z), v(w, h, d), r));
  if (tema === 'brasa') { // tanque de ferro derretido com lingotes
    a(M.basalto, p => Math.max(Math.hypot(p[0], p[2]) - 14, Math.abs(p[1] - 4) - 4)); a(M.basaltoEsc, p => Math.max(Math.hypot(p[0], p[2]) - 15, Math.abs(p[1] - 8) - 1)); a(M.brasaFraca, p => Math.max(Math.hypot(p[0], p[2]) - 11.6, Math.abs(p[1] - 8.4) - 1)); for (const [x, z, r] of [[-3, 2, 4], [4, -2, 3.4], [2, 5, 2.4], [-5, -5, 2.6]]) a(M.janela, p => elip(p, v(x, 9.2, z), v(r, 0.7, r)));
    for (let i = 0; i < 4; i++) cx(M.ferro, 9 - (i % 2) * 5, 9.8 + (i >> 1) * 2.4, 9 + (i % 2) * 2, 2.6, 1, 1.2);
  }
  if (tema === 'mar') { // barco a remo emborcado de lado, com neve
    const casco = (k) => (p) => elip(p, v(0, 6.5, 0), v(7.4 - k, 7 - k, 18 - k)); a(M.porta, p => Math.max(casco(0)(p), -casco(1.3)([p[0], p[1] - 1.4, p[2]]), p[1] - 7.4)); a(M.farolAzul, p => Math.max(casco(-0.4)(p), -casco(0.9)([p[0], p[1] - 1, p[2]]), Math.abs(p[1] - 6.6) - 1)); for (const z of [-6, 4]) cx(M.madeira, 0, 5.6, z, 6, 0.6, 1.6); a(M.neve, p => elip(p, v(0.6, 3.6, -1), v(4.6, 2.2, 9))); a(M.madeira, p => cone(p, v(-9, 1, 10), v(5, 9.6, -12), 0.7, 0.7)); a(M.madeira, p => elip(p, v(5.6, 10, -13), v(1.6, 0.7, 3))); a(M.neve, p => elip(p, v(0, 0, 0), v(10, 1.6, 15)));
  }
  if (tema === 'vesp') { // canteiro de cogumelos que brilham
    a(M.pedraVespEsc, p => Math.max(Math.hypot(p[0], p[2]) - 13.6, p[1] - 4.4, -p[1])); a(M.pedraVesp, p => Math.max(Math.hypot(p[0], p[2]) - 14.4, Math.abs(p[1] - 4.6) - 0.9)); a(M.musgo, p => elip(p, v(0, 4, 0), v(12, 2.6, 12)));
    for (const [x, z, h, r, m] of [[-4, -2, 20, 6.4, 'chapeu'], [5, -4, 14, 4.8, 'cogBrilho'], [1, 6, 11, 4, 'chapeuEsc'], [8, 4, 9, 3, 'cogBrilho'], [-8, 5, 8.4, 3, 'cogBrilho'], [-2, 9, 6.6, 2, 'pinta']]) { a(M.caule, p => cone(p, v(x, 4, z), v(x, h, z), r * 0.28, r * 0.2)); a(M[m], p => Math.max(elip(p, v(x, h, z), v(r, r * 0.72, r)), h - 0.4 - p[1])); if (r > 6) for (const [u, w] of [[-3, 2], [2, 3.6], [2, -2]]) a(M.pinta, p => elip(p, v(x + u, h + 3.6, z + w), v(1.1, 0.8, 1.1))); }
  }
  S.raio = 20; S.alto = 32; return S;
}
function canteiro() {
  const { S, add_ } = cena(), C = PALETA_CIDADE.sol;
  add_('x', C.base, p => Math.max(Math.hypot(p[0], p[2]) - 13, p[1] - 5, -p[1])); add_('x', C.parede, p => Math.max(Math.hypot(p[0], p[2]) - 13.8, Math.abs(p[1] - 5) - 0.9));
  for (let i = 0; i < 9; i++) { const t = i * 2.4, r = 2 + i * 1.05; add_('x', i % 2 ? M.folhaClara : M.folha, p => elip(p, v(Math.cos(t) * r, 7.4 + (i % 3), Math.sin(t) * r), v(4.2, 3.6, 4.2))); }
  for (let i = 0; i < 14; i++) { const t = i * 2.4 + 0.8, r = 2.6 * Math.sqrt(i + 0.6); add_('x', C.flor[(i * 7 + (i >> 1)) % 3], p => elip(p, v(Math.cos(t) * r, 12.6 - r * 0.22, Math.sin(t) * r), v(1.15, 1.15, 1.15))); }
  S.raio = 15; S.alto = 15; return S;
}
// ---------- peças das dungeons (pedra neutra: o jogo pinta com o tom de cada uma) ----------
const PD = mat('#b4b0ac'), PDE = mat('#8a8682'), OSSO = mat('#d8d0bc');
function coluna(quebrada) {
  const { S, add_ } = cena(), a = (m, f) => add_('x', m, f), cx = (m, x, y, z, w, h, d, r = 0.4) => a(m, (p) => caixaR(p, v(x, y, z), v(w, h, d), r)), h = quebrada ? 27 : 60;
  cx(PDE, 0, 2.4, 0, 9.6, 2.4, 9.6); cx(PD, 0, 6, 0, 8, 1.6, 8);
  a(PD, (p) => { const t = Math.atan2(p[2], p[0]), f = 6 - 0.45 * Math.max(0, Math.cos(t * 10)), alto = quebrada ? h + 3.4 * Math.sin(p[0] * 0.5) + 2.4 * Math.sin(p[2] * 0.7 + 1) : h; return Math.max(Math.hypot(p[0], p[2]) - f, 6 - p[1], p[1] - alto) * 0.8; });
  if (!quebrada) { cx(PDE, 0, h + 1, 0, 7.4, 1.4, 7.4); cx(PD, 0, h + 4, 0, 9.4, 2, 9.4); cx(PDE, 0, 34, 0, 6.6, 1, 6.6, 0.8); }
  else { a(PD, (p) => Math.max(Math.hypot(p[1] - 4.6, p[2] - 10 + p[0] * 0.2) - 4.8, Math.abs(p[0] - 9) - 6)); a(PDE, (p) => elip(p, v(-9, 1.6, 9), v(3, 2.4, 2.6))); }
  S.raio = 18; S.alto = h + 9; return S;
}
function ossos(caveira) {
  const { S, add_ } = cena(), a = (f) => add_('x', OSSO, f), osso = (A, B, r) => { a((p) => cone(p, A, B, r, r)); for (const q of [A, B]) { a((p) => elip(p, [q[0] + 0.5, q[1], q[2] + 0.5], v(r * 1.6, r * 1.4, r * 1.6))); } };
  osso(v(-7, 0.9, 2), v(-1, 0.9, 6), 0.8); osso(v(2, 0.9, 6), v(8, 1.2, 2), 0.8); if (caveira) osso(v(-6, 1.6, -3), v(4, 1, -5), 0.8);
  for (let i = 0; i < 3; i++) a((p) => { const R = Math.hypot(p[0] + 1 + i * 0.4, p[1] + 1) - 4.4 + i * 0.3; return Math.max(Math.abs(R) - 0.5, Math.abs(p[2] + 1 - i * 2) - 0.5, -p[1]); });
  if (caveira) { a((p) => elip(p, v(5, 3.4, -1), v(3.2, 3, 3.4))); a((p) => caixaR(p, v(5, 1.2, 1.2), v(1.8, 1.2, 1.6), 0.5)); for (const s of [-1, 1]) add_('olho', M.porta, (p) => elip(p, v(5 + s * 1.2, 3.4, 2), v(0.8, 0.9, 0.6))); }
  S.raio = 13; S.alto = 9; return S;
}
function entulho() {
  const { S, add_ } = cena();
  for (const [x, z, r, h, m] of [[-6, -2, 4.6, 3.6, PD], [1, 1, 5.4, 5, PDE], [7, 3, 3.4, 2.8, PD], [-3, 7, 2.8, 2.2, PDE], [5, -5, 3, 3, PD], [-9, 4, 1.8, 1.4, PD]]) add_('x', m, (p) => { const c = Math.cos(x), s = Math.sin(x), q = [(p[0] - x) * c - (p[2] - z) * s, p[1] - h * 0.6, (p[0] - x) * s + (p[2] - z) * c]; return caixaR(q, v(0, 0, 0), v(r * 0.8, h * 0.7, r * 0.6), 0.8); });
  S.raio = 14; S.alto = 12; return S;
}
function tochaParede() {
  const { S, add_ } = cena(), a = (m, f) => add_('x', m, f);
  a(M.bigorna, (p) => elip(p, v(0.6, 6, 0.6), v(1.5, 2.4, 1.5))); a(M.bigorna, (p) => cone(p, v(0.6, 5.4, 0.6), v(4.4, 9, 4.4), 0.7, 0.7)); a(M.madeira, (p) => cone(p, v(4.6, 4, 4.6), v(4.6, 13, 4.6), 0.9, 1.4)); a(M.bigorna, (p) => cone(p, v(4.6, 12, 4.6), v(4.6, 15, 4.6), 1.8, 2.8));
  S.raio = 9; S.alto = 18; return S;
}
function chama() {
  const { S, add_ } = cena(), C1 = emissivo('#c8c8c8'), C2 = emissivo('#ffffff');
  add_('x', C1, (p) => cone(p, v(0, 2.6, 0), v(0.4, 13, 0), 3, 0.3)); add_('x', C1, (p) => cone(p, v(-1.6, 2.6, 1), v(-2.2, 8.6, 1), 1.8, 0.3)); add_('x', C2, (p) => elip(p, v(0, 3.4, 2.6), v(1.9, 2.9, 1.4)));
  S.raio = 6; S.alto = 16; return S;
}
function barris() {
  const { S, add_ } = cena();
  for (const [x, z, h] of [[-6, 0, 17], [6, -3, 17], [1, 8, 13]]) { add_('x', M.madeira, p => { const t = p[1] / h - 0.5; return Math.max(Math.hypot(p[0] - x, p[2] - z) - (6.2 - t * t * 5), p[1] - h, -p[1]) * 0.8; }); for (const y of [0.22, 0.78]) add_('x', M.bigorna, p => Math.max(Math.abs(Math.hypot(p[0] - x, p[2] - z) - 6) - 0.45, Math.abs(p[1] - h * y) - 0.8)); }
  S.raio = 15; S.alto = 19; return S;
}
// montanhas e cristais grandes: os mesmos do mapa do mundo
function montanha(neve, cores = ['#7d7a78', '#5c5a5c']) {
  const { S, add_ } = cena(), P = mat(cores[0]), E = mat(cores[1]), N = mat('#eef2f6', { luz: '#ffffff' });
  for (const [x, z, h, r] of [[0, 0, 34, 15], [-13, 3, 21, 10], [12, 4, 24, 11]]) {
    const dobra = (p) => Math.sin(Math.atan2(p[2] - z, p[0] - x) * 5 + h) * 1.1;
    const f = (p) => (cone(p, v(x, 0, z), v(x + 1, h, z), r, 1.2) + dobra(p) * 0.7) * 0.8;
    add_('x', h > 30 ? P : E, (p) => f(p));
    if (neve) add_('x', N, (p) => Math.max(f(p) - 0.5, h * 0.56 + Math.sin(p[0] * 1.3 + p[2]) * 2.2 - p[1]));
  }
  S.raio = 28; S.alto = 40; return S;
}
function cristais() {
  const { S, add_ } = cena();
  for (const [x, z, h, r, c] of [[0, 0, 30, 5, '#8ad4ff'], [-9, 3, 18, 3.8, '#d4a4ff'], [9, 2, 21, 4, '#ff9a88'], [3, 7, 12, 3, '#ffe28a']]) add_('x', mat(c, { brilho: '#ffffff' }), (p) => cone(p, v(x, 0, z), v(x * 1.35, h, z), r, 0.3));
  S.raio = 18; S.alto = 34; return S;
}
function arvoreQueimada() {
  const { S, add_ } = cena();
  add_('x', M.troncoQueimado, p => cone(p, v(0, 0, 0), v(0.8, 24, 0), 2.6, 1.2));
  for (const [a, b, r] of [[v(0.4, 14, 0), v(-7, 24, 2), 1.1], [v(0.6, 18, 0), v(7, 28, -1), 1], [v(0.8, 22, 0), v(-3, 31, -2), 0.8], [v(-7, 24, 2), v(-10, 27, 3), 0.6]]) add_('x', M.troncoQueimado, p => cone(p, a, b, r, r * 0.5));
  for (const [x, y, z] of [[-9, 27, 3], [7, 28, -1], [-3, 31, -2], [3, 26, 2]]) add_('x', M.folhaRubra, p => elip(p, v(x, y, z), v(2.4, 1.8, 2.2)));
  S.raio = 15; S.alto = 36;
  return S;
}
function rochaBrasa() {
  const { S, add_ } = cena();
  add_('pele', M.basalto, p => cone(p, v(0, 0, 0), v(0.6, 16, 0.4), 6.5, 1.6));
  add_('pele', M.basalto, p => cone(p, v(3.5, 0, 1), v(4, 8, 1), 3.4, 1));
  for (const [a, b] of [[v(-2.2, 3, 4), v(-0.6, 11, 1.8)], [v(4.6, 2, 3.4), v(4.4, 6, 2)]]) add_('x', M.brasa, caixa(a, b, 0.35, 0.35, 0.1, [0, 0, 1]));
  S.raio = 11; S.alto = 20;
  return S;
}

const PECAS = {
  coluna: { f: () => coluna(false), W: 120, H: 220, CY: 200, sombra: [9, 4] }, coluna_quebrada: { f: () => coluna(true), W: 140, H: 200, CY: 180, sombra: [11, 5] }, ossos: { f: () => ossos(false), sombra: [7, 3] }, caveira: { f: () => ossos(true), sombra: [8, 3] }, entulho: { f: entulho, sombra: [10, 4] }, tocha: { f: tochaParede, sombra: [0.1, 0.1] }, chama: { f: chama, sombra: [0.1, 0.1] },
  ...Object.fromEntries(['brasa', 'mar', 'vesp'].flatMap((t) => [
    ...[0, 1, 2].map((n) => ['casa_g_' + t + '_' + n, { f: () => casaGrande(t, n), W: 320, H: 420, CY: 350, sombra: n === 1 ? [38, 19] : [44, 21] }]),
    ...['e', 'se', 'so'].map((d) => ['muro_' + t + '_' + d, { f: () => panoMuro(t, d), W: 220, sombra: [1, 1] }]),
    ['portao_' + t, { f: () => torrePortao(t), W: 180, H: 300, CY: 260, sombra: [19, 9] }],
    ['poste_' + t, { f: () => posteCidade(t), sombra: [6, 2.4] }], ['adorno_' + t, { f: () => adornoCidade(t), sombra: [15, 6] }],
  ])),
  forja_g: { f: forjaGrande, W: 380, H: 460, CY: 380, sombra: [52, 26] }, farol_g: { f: farolGrande, W: 340, H: 520, CY: 440, sombra: [40, 20] }, torre_vesp_g: { f: torreVespGrande, W: 340, H: 560, CY: 470, sombra: [42, 21] },
  casa_g_sol_0: { f: () => casaGrande('sol', 0), W: 300, H: 330, CY: 270, sombra: [44, 21] },
  casa_g_sol_1: { f: () => casaGrande('sol', 1), W: 300, H: 380, CY: 310, sombra: [38, 19] },
  casa_g_sol_2: { f: () => casaGrande('sol', 2), W: 300, H: 340, CY: 280, sombra: [44, 21] },
  templo_g: { f: templo, amp: 2.5, W: 380, H: 400, CY: 300, sombra: [24, 11] },
  muro_sol_e: { f: () => panoMuro('sol', 'e'), W: 220, sombra: [1, 1] }, muro_sol_se: { f: () => panoMuro('sol', 'se'), W: 220, sombra: [1, 1] }, muro_sol_so: { f: () => panoMuro('sol', 'so'), W: 220, sombra: [1, 1] },
  torre_sol: { f: () => torrePortao('sol'), W: 180, H: 260, CY: 220, sombra: [19, 9] },
  poste: { f: poste, sombra: [5, 2] }, canteiro: { f: canteiro, sombra: [15, 6] }, barris: { f: barris, sombra: [14, 5.4] },
  arvore_alta: { f: arvoreAlta, sombra: [13, 5] },
  arvore_jovem: { f: arvoreJovem, sombra: [9, 3.4] },
  arvore_seca: { f: arvoreSeca, sombra: [12, 4.4] },
  arbusto: { f: arbusto, sombra: [11, 4] },
  toco: { f: toco, sombra: [9, 3.6] },
  tronco_caido: { f: troncoCaido, sombra: [16, 5] },
  rocha_ponta: { f: rochaPontuda, sombra: [11, 4.2] },
  montanha: { f: () => montanha(false), sombra: [30, 11] },
  montanha_neve: { f: () => montanha(true), sombra: [30, 11] },
  montanha_brasa: { f: () => montanha(false, ['#4c403c', '#332a28']), sombra: [30, 11] },
  montanha_vesp: { f: () => montanha(false, ['#5a4a72', '#40345a']), sombra: [30, 11] },
  cristais: { f: cristais, sombra: [18, 6.5] },
  arvore_a: { f: arvore, sombra: [20, 7] },
  arvore_b: { f: pinheiro, sombra: [13, 5] },
  pedra_a: { f: pedraGrande, sombra: [12, 4.5] },
  pedra_b: { f: pedrinhas, sombra: [9, 3.5] },
  grama: { f: tufo, sombra: [0.01, 0.01] },
  bau: { f: () => bau(false), sombra: [12, 4.6] },
  bau_aberto: { f: () => bau(true), sombra: [12, 4.6] },
  veio_ferro: { f: () => veio('ferro'), sombra: [10, 4] },
  veio_cobre: { f: () => veio('cobre'), sombra: [10, 4] },
  veio_cristal: { f: () => veio('cristal'), sombra: [10, 4] },
  bigorna: { f: bigorna, sombra: [10, 4] },
  casa_a: { f: () => casa(false), sombra: [26, 9] },
  casa_b: { f: () => casa(true), sombra: [24, 9] },
  arvore_queimada: { f: arvoreQueimada, sombra: [12, 4.5] },
  rocha_brasa: { f: rochaBrasa, sombra: [12, 4.5] },
  veio_rubro: { f: () => veio('rubro'), sombra: [10, 4] },
  casa_sol_a: { f: () => casa(false, true), sombra: [26, 9] },
  casa_sol_b: { f: () => casa(true, true), sombra: [24, 9] },
  templo: { f: templo, sombra: [30, 11] },
  arvore_ouro: { f: arvoreOuro, sombra: [18, 6.5] },
  pedra_sol: { f: pedraSol, sombra: [12, 4.5] },
  trigo: { f: tufoTrigo, sombra: [0.01, 0.01] },
  veio_ambar: { f: () => veio('ambar'), sombra: [10, 4] },
  casa_mar_a: { f: () => casaMar(false), sombra: [26, 9] },
  casa_mar_b: { f: () => casaMar(true), sombra: [24, 9] },
  farol: { f: farol, sombra: [16, 6] },
  pinho_neve: { f: pinhoNeve, sombra: [13, 5] },
  pedra_gelo: { f: pedraGelo, sombra: [11, 4] },
  veio_sal: { f: () => veio('sal'), sombra: [10, 4] },
  casa_vesp_a: { f: () => casaVesp(false), sombra: [26, 9] },
  casa_vesp_b: { f: () => casaVesp(true), sombra: [24, 9] },
  torre_vesp: { f: torreVesp, sombra: [18, 7] },
  cogumelo: { f: cogumelo, sombra: [14, 5] },
  pedra_ametista: { f: pedraAmetista, sombra: [11, 4] },
  cogumelinhos: { f: cogumelinhos, sombra: [0.01, 0.01] },
  veio_ametista: { f: () => veio('ametista'), sombra: [10, 4] },
  portal_rubro: { f: () => portal('rubro'), sombra: [16, 5] },
  portal_aureo: { f: () => portal('aureo'), sombra: [16, 5] },
  portal_anil: { f: () => portal('anil'), sombra: [16, 5] },
  portal_violeta: { f: () => portal('violeta'), sombra: [16, 5] },
  portal_cinza: { f: () => portal('cinza'), sombra: [16, 5] },
  portal_cripta: { f: () => portal('cripta'), sombra: [16, 5] },
};
Object.assign(PECAS, require('./acampamento')({ v, elip, cone, caixaR, mat, emissivo, cena, DIR_MURO }));

function desenharPeca(nome, yaw = Math.PI / 4) {
  const cfg = PECAS[nome];
  const dim = { W: cfg.W || 160, H: cfg.H || 200, ESC: B.DIM.ESC / (cfg.amp || 1), CY: cfg.CY || 180, alvo: v(0, 0, 0), sombra: cfg.sombra, refino: true };
  const img = B.render(cfg.f(), yaw, dim);
  let x0 = img.w, y0 = img.h, x1 = -1, y1 = -1;
  img.px.forEach((p, i) => { if (!p) return; const x = i % img.w, y = Math.floor(i / img.w); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
  x0 -= 1; y0 -= 1; x1 += 1; y1 += 1;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, out = new Img(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = img.px[(y + y0) * img.w + x + x0]; if (p) out.p[y * w + x] = p.slice(); }
  return { img: out, ox: (img.w / 2 - x0) / w, oy: (dim.CY - y0) / h };
}

// ---------- chão: hexágonos 64 x 36 com textura de pixels ----------
const TW = 64, TH = 36;
function dentroHex(x, y, m = 0) {
  const cx = TW / 2, cy = TH / 2, w = TW / 2 - m, h = TH / 2 - m * 0.6, q = h / 2;
  const dx = Math.abs(x + 0.5 - cx), dy = Math.abs(y + 0.5 - cy);
  if (dx > w) return false;
  return dy <= q + (h - q) * (1 - dx / w);
}
function rgb(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mistura(a, b, t) { return a.map((v, i) => Math.round(v + (b[i] - v) * t)); }
const TEMAS = {
  campo:  { base: '#68834a', claro: '#789454', escuro: '#58703e', borda: '#4c6434', flor: ['#c9c07a', '#d9d4c4'] },
  terra:  { base: '#7d6a4c', claro: '#8c7856', escuro: '#6a5940', borda: '#5a4c36', flor: ['#9a9a8a'] },
  bosque: { base: '#566f3e', claro: '#66803f', escuro: '#465d33', borda: '#3d512d', flor: ['#a89a62'] },
  margem: { base: '#8c8a5c', claro: '#a09c68', escuro: '#77764e', borda: '#666442', flor: ['#d6cca0'] },
  cripta: { base: '#4a4752', claro: '#57535f', escuro: '#3c3a44', borda: '#2f2d36', flor: [] },
  agua:   { base: '#1e4b72', claro: '#5ea4d4', escuro: '#143656', borda: '#0d263e', flor: [] },
  brasa:  { base: '#3d3532', claro: '#4a403c', escuro: '#2e2826', borda: '#262020', flor: ['#e06a2a', '#c8502a'] },
  lava:   { base: '#d44c1c', claro: '#ffba42', escuro: '#7a220e', borda: '#521508', flor: [] },
  trigo:  { base: '#b49a52', claro: '#c8b064', escuro: '#9a8244', borda: '#806a36', flor: ['#e8d48a', '#7a9a4a'] },
  calcario: { base: '#d6cbb2', claro: '#e4dac4', escuro: '#b8ac92', borda: '#a89c84', flor: [] },
  neve:   { base: '#e2e8ee', claro: '#f4f8fc', escuro: '#c4ced8', borda: '#aebbc8', flor: ['#9aa8b4'] },
  gelo:   { base: '#1e5078', claro: '#7ec4ee', escuro: '#143858', borda: '#0e2842', flor: [] },
  tabuas: { base: '#6a5440', claro: '#7c6450', escuro: '#4e3c2e', borda: '#40322a', flor: [] },
  musgo:  { base: '#423d4e', claro: '#504b5e', escuro: '#353140', borda: '#2c2836', flor: ['#8affd0', '#b48aff'] },
  pantano: { base: '#211938', claro: '#6a48a0', escuro: '#150f26', borda: '#0e0a1a', flor: [] },
  ardosia: { base: '#4e4a58', claro: '#5c5866', escuro: '#3a3644', borda: '#302c38', flor: [] },
  rua:    { base: '#6e625a', claro: '#7d7068', escuro: '#564c46', borda: '#463e3a', flor: [] },
  prisma: { base: '#5a5e78', claro: '#747aa0', escuro: '#454860', borda: '#36384d', flor: ['#ff8878', '#ffe28a', '#8ad4ff', '#d4a4ff'] },
  abismo: { base: '#1a2038', claro: '#5a7ad0', escuro: '#101428', borda: '#0a0d1c', flor: [] },
};
function ladrilho(tema, variante) {
  const T = TEMAS[tema], img = new Img(TW, TH);
  let s = (variante + 1) * 9301 + tema.length * 49297;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const base = rgb(T.base), claro = rgb(T.claro), escuro = rgb(T.escuro), borda = rgb(T.borda);
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
    if (!dentroHex(x, y)) continue;
    let c = base;
    const r = rnd();
    if (tema === 'lava') { const crosta = ((x * 7 + y * 13 + variante * 5) % 17) < 3; c = crosta ? escuro : ((y + Math.floor(x / 6) + variante) % 5 === 0 && r < 0.72) ? claro : base; }
    else if (tema === 'trigo') { const sulco = (x + y * 2 + variante) % 7 === 0; c = sulco ? escuro : r < 0.2 ? claro : r < 0.3 ? escuro : base; }
    else if (tema === 'calcario') { const gx = (x + (Math.floor(y / 6) % 2) * 6) % 12, gy = y % 6; c = gx === 0 || gy === 0 ? escuro : r < 0.12 ? claro : base; }
    else if (tema === 'gelo') {
      // mar gelado: ondas azuis profundas com placas de gelo e brilho de espuma para diferenciar 100% da neve
      const onda = ((y + Math.round(Math.sin((x + variante * 11) * 0.28) * 1.4)) % 7 === 0) && ((x + variante * 7) % 14 < 8);
      const fundo = ((x * 5 + y * 9 + variante * 3) % 19) < 2;
      c = onda ? claro : fundo ? escuro : r < 0.12 ? escuro : base;
    }
    else if (tema === 'tabuas') { const junta = y % 5 === 0 || (x + (Math.floor(y / 5) % 2) * 9) % 18 === 0; c = junta ? escuro : r < 0.15 ? claro : base; }
    else if (tema === 'pantano') {
      const onda = ((y + Math.round(Math.sin((x + variante * 9) * 0.32))) % 6 === 0) && ((x + variante * 5) % 11 < 5);
      c = onda ? claro : r < 0.18 ? escuro : base;
    }
    else if (tema === 'abismo') {
      const onda = ((y + Math.round(Math.sin((x + variante * 13) * 0.26))) % 7 === 0) && ((x + variante * 5) % 13 < 6);
      c = onda ? claro : r < 0.2 ? escuro : base;
    }
    else if (tema === 'ardosia') { const gx = (x + (Math.floor(y / 6) % 2) * 4) % 8, gy = y % 6; c = gx === 0 || gy === 0 ? escuro : r < 0.1 ? claro : base; }
    else if (tema === 'rua') { const gx = (x + (Math.floor(y / 6) % 2) * 5) % 10, gy = y % 6; c = gx === 0 || gy === 0 ? escuro : r < 0.15 ? claro : base; }
    else if (tema === 'agua') {
      const onda = ((y + Math.round(Math.sin((x + variante * 10) * 0.26) * 1.3)) % 6 === 0) && ((x + variante * 9) % 14 < 8);
      c = onda ? claro : r < 0.16 ? escuro : base;
    }
    else if (tema === 'cripta') { if ((x + y * 2) % 13 === 0) c = escuro; else if (r < 0.1) c = claro; else if (r < 0.18) c = escuro; }
    else if (tema === 'prisma') { if ((x + y * 2) % 14 === 0) c = claro; else if (r < 0.12) c = claro; else if (r < 0.24) c = escuro; }
    else if (r < 0.14) c = claro; else if (r < 0.26) c = escuro;
    img.p[y * TW + x] = [...c, 255];
  }
  // pequenas flores e pedrinhas nos campos
  if (T.flor.length) for (let i = 0; i < 2 + variante; i++) {
    const x = 8 + Math.floor(rnd() * (TW - 16)), y = 8 + Math.floor(rnd() * (TH - 16));
    if (rnd() < 0.5) img.p[y * TW + x] = [...rgb(T.flor[i % T.flor.length]), 255];
  }
  return img;
}

// versão dessaturada (o mundo cinza): mistura com a luminância e puxa um pouco para o frio
function cinza(img, quanto = 0.72) {
  const out = new Img(img.w, img.h);
  out.p = img.p.map((p) => {
    if (!p) return null;
    const l = 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2];
    return [Math.round(p[0] + (l - p[0]) * quanto - 2), Math.round(p[1] + (l - p[1]) * quanto), Math.min(255, Math.round(p[2] + (l - p[2]) * quanto + 5)), p[3]];
  });
  return out;
}

module.exports = { cinza, PECAS, desenharPeca, ladrilho, TEMAS, TW, TH };

if (require.main === module) {
  const PASTA = path.join(__dirname, 'cenario');
  fs.mkdirSync(PASTA, { recursive: true });
  // com nomes, redesenha só essas peças e mantém o resto como está: node arte/cenario.js bau bau_aberto
  const pedidas = process.argv.slice(2), DADOS = path.join(__dirname, '..', 'src', 'cenario-arte.js');
  const origens = pedidas.length ? new Function(fs.readFileSync(DADOS, 'utf8') + ';return ARTE_CENARIO;')() : {};
  for (const nome of pedidas.length ? pedidas : Object.keys(PECAS)) {
    const r = desenharPeca(nome);
    salvar(r.img, 1, nome, PASTA);
    if (!PECAS[nome].semCinza) salvar(cinza(r.img), 1, nome + '_cinza', PASTA);
    origens[nome] = { ox: +r.ox.toFixed(4), oy: +r.oy.toFixed(4), w: r.img.w, h: r.img.h };
    console.log(nome, r.img.w + 'x' + r.img.h);
  }
  if (!pedidas.length) salvar(desenharPeca('pedra_b').img, 1, 'veio_vazio', PASTA);
  if (!pedidas.length) salvar(cinza(desenharPeca('pedra_b').img), 1, 'veio_vazio_cinza', PASTA);
  if (!pedidas.length) for (const tema of Object.keys(TEMAS)) for (let i = 0; i < 3; i++) {
    const t = ladrilho(tema, i);
    salvar(t, 1, `chao_${tema}_${i}`, PASTA);
    const desat = (tema === 'agua' || tema === 'gelo' || tema === 'abismo') ? 0.42 : 0.7;
    salvar(cinza(t, desat), 1, `chao_${tema}_${i}_cinza`, PASTA);
  }
  const aviso = fs.existsSync(DADOS) ? (fs.readFileSync(DADOS, 'utf8').match(/^\/\*![\s\S]*?\*\/\r?\n/) || [''])[0] : '';
  fs.writeFileSync(DADOS,
    aviso + `// gerado por arte/cenario.js: ponto do chão de cada peça do cenário\nconst ARTE_CENARIO = ${JSON.stringify(origens)};\n`);
}
