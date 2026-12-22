// PRIZMAK: cenário no estilo dos personagens (modelo 3D em pixel, src/boneco.js) e chão hexagonal colorido.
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
};
// telhado de duas águas com fileiras de telha marcadas
const telhas = (base, topo, l, pr, z0 = 0) => { const f = telhado(base, topo, l, pr), n = Math.hypot(topo - base, l); return (p) => { const q = [p[0], p[1], p[2] - z0], desce = (Math.abs(q[0]) * l - (q[1] - topo) * (topo - base)) / n, fila = desce / 4.6, k = fila - Math.floor(fila), col = (q[2] / 4.2 + (Math.floor(fila) & 1) * 0.5), m = Math.abs(col - Math.floor(col) - 0.5) * 2; return f(q) + 0.9 * (1 - k) * 0.55 + (m > 0.86 ? 0.35 : 0); }; };
function casaGrande(tema, tipo) {
  const { S, add_ } = cena(), C = PALETA_CIDADE[tema], a = (m, f) => add_('x', m, f), cx = (m, x, y, z, w, h, d, r = 0.3) => a(m, (p) => caixaR(p, v(x, y, z), v(w, h, d), r));
  const l = tipo === 1 ? 27 : 33, pr = tipo === 1 ? 24 : 23, h = tipo === 1 ? 76 : 48, alto = h + (tipo === 1 ? 22 : 26);
  cx(C.parede, 0, h / 2, 0, l, h / 2, pr, 0.6);
  // empena
  a(C.parede, (p) => Math.max(telhado(h - 1, alto - 1.5, l - 0.5, pr)(p), Math.abs(p[2]) - pr));
  cx(C.base, 0, 3.4, 0, l + 1.1, 3.4, pr + 1.1, 0.4);
  // pedras soltas na base e cantos
  for (const [x, z] of [[-l, pr], [l, pr], [l, -pr]]) for (let y = 9; y < h - 4; y += 9) cx(C.base, x, y, z, (y / 9) & 1 ? 3.2 : 2.2, 2.6, (y / 9) & 1 ? 2.2 : 3.2, 0.4);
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
    c(C.viga, 0, 0, 0.4, 6.2, 7.6, 0.8, 0.2); c(C.vidro, 0, 0, 0.9, 5, 6.4, 0.7, 0.1); c(C.viga, 0, 0, 1.5, 0.45, 6.4, 0.3, 0.1); c(C.viga, 0, 0, 1.5, 5, 0.45, 0.3, 0.1);
    for (const s of [-1, 1]) { c(C.folha, s * 9, 0, 0.6, 2.7, 7.4, 0.7, 0.2); for (const q of [-4, 0, 4]) c(C.vidro, s * 9, q, 1.3, 1.9, 0.4, 0.2, 0.1); }
    if (flores) { c(C.viga, 0, -9.4, 2.6, 7.4, 1.7, 2.2, 0.3); for (let i = 0; i < 7; i++) { const u = -6 + i * 2, m = i % 2 ? C.flor[i % 3] : M.folhaClara, q = lado ? v(-z - 3, y - 6.6 + (i % 3) * 0.8, x + u) : v(x + u, y - 6.6 + (i % 3) * 0.8, z + 3); a(m, (p) => elip(p, q, v(1.6, 1.6, 1.6))); } }
  };
  if (tipo === 0) { janela(13, 26, pr, 0, true); janela(-9, 26, l, 1, false); janela(11, 26, l, 1, true); }
  if (tipo === 1) { janela(-14, 60, pr, 0, true); janela(14, 60, pr, 0, true); janela(0, 60, l, 1, true); janela(0, 24, l, 1, false); }
  if (tipo === 2) { janela(-19, 25, pr, 0, true); janela(19, 25, pr, 0, true); janela(0, 26, l, 1, true); }
  // óculo na empena e placa com o sol
  a(C.viga, (p) => elip(p, v(0, h + 7, pr + 0.6), v(4.6, 4.6, 1))); a(C.vidro, (p) => elip(p, v(0, h + 7, pr + 1.2), v(3.4, 3.4, 0.9)));
  if (tipo === 0) { // toldo listrado sobre a vitrine e caixotes
    for (let i = 0; i < 7; i++) a(C.toldo[i % 2], (p) => { const u = p[0] - (1 + i * 4), t = (p[2] - pr) / 13; return Math.max(Math.abs(u) - 2.05, Math.abs(p[1] - (41 - t * 9)) - 0.8, -t * 13, (t - 1) * 13) * 0.8; });
    for (const [x, z, k] of [[9, pr + 8, 5], [19, pr + 7, 4.4]]) { cx(C.viga, x, k * 0.8, z, k, k * 0.8, k * 0.8, 0.3); for (let i = 0; i < 6; i++) a(C.flor[i % 2], (p) => elip(p, v(x - 2.6 + (i % 3) * 2.6, k * 1.65, z - 1.4 + (i > 2 ? 2.6 : 0)), v(1.7, 1.5, 1.7))); }
  }
  if (tipo === 1) { // sacada
    cx(C.viga, 0, 43.6, pr + 5, 13, 1, 5.4, 0.2); for (let i = 0; i < 9; i++) cx(C.viga, -12 + i * 3, 48.4, pr + 9.6, 0.5, 4.4, 0.5, 0.1); cx(C.viga, 0, 53, pr + 9.6, 13, 0.8, 0.8, 0.2); cx(C.porta, 0, 57, pr + 0.6, 5.6, 12, 0.7, 0.2); cx(C.vidro, 0, 59, pr + 1.2, 4.2, 8, 0.5, 0.1);
  }
  if (tipo === 2) { cx(C.base, 17, h + 18, -9, 4.4, 17, 4.4, 0.5); cx(C.viga, 17, h + 35, -9, 5.4, 1.4, 5.4, 0.3); for (const s of [-1, 1]) cx(C.viga, s * 13, 20, pr + 9, 1.1, 20, 1.1, 0.2); a(C.telha, (p) => Math.max(Math.abs(p[0]) - 16, Math.abs(p[1] - (46 - (p[2] - pr) * 0.5)) - 1.2, pr - p[2], p[2] - pr - 12.5) * 0.85); }
  S.raio = 50; S.alto = alto + 14; return S;
}
// muralha: um pano de muro entre duas casas vizinhas do mapa (direções leste, sudeste e sudoeste) e a torre do portão
const DIR_MURO = { e: [20.6, 20.6], se: [-7.1, 27.7], so: [-27.7, 7.1] };
function panoMuro(tema, dir) {
  const { S, add_ } = cena(), C = PALETA_CIDADE[tema], [X, Z] = DIR_MURO[dir], L = Math.hypot(X, Z), ux = X / L, uz = Z / L, h = 25;
  // coordenadas do muro: u ao longo, w na espessura
  const cx = (m, u, y, w, a, b, d, r = 0.3) => add_('x', m, (p) => { const q = [p[0] * ux + p[2] * uz, p[1], -p[0] * uz + p[2] * ux]; return caixaR(q, v(u, y, w), v(a, b, d), r); });
  cx(C.paredeB, L / 2, h / 2, 0, L / 2 + 3, h / 2, 4.6); cx(C.base, L / 2, 2.4, 0, L / 2 + 3.4, 2.4, 5.4);
  for (const w of [-1, 1]) for (let l = 0; l < 3; l++) for (let k = 0; k < 4; k++) cx(C.base, (k + (l & 1 ? 0.55 : 0.1)) * L / 4 + 2, 8.4 + l * 5.6, w * 4.7, L / 9.5, 0.28, 0.25, 0.1);
  cx(C.base, L / 2, h, 0, L / 2 + 3.2, 1.1, 5.5); for (let k = 0; k < 3; k++) cx(C.parede, (k + 0.5) * L / 3, h + 3.4, 0, L / 11, 2.6, 4.4);
  S.raio = L + 9; S.alto = h + 10; return S;
}
function torrePortao(tema) {
  const { S, add_ } = cena(), C = PALETA_CIDADE[tema], cx = (m, x, y, z, w, h, d) => add_('x', m, (p) => caixaR(p, v(x, y, z), v(w, h, d), 0.4)), r = 13, h = 54;
  cx(C.base, 0, 2.6, 0, r + 1.2, 2.6, r + 1.2); cx(C.paredeB, 0, h / 2, 0, r, h / 2, r); cx(C.base, 0, 30, 0, r + 0.5, 0.9, r + 0.5);
  for (const [x, z] of [[-r, r], [r, r], [-r, -r]]) for (let y = 9; y < h - 2; y += 9) cx(C.base, x, y, z, (y / 9) & 1 ? 2.6 : 1.8, 2.4, (y / 9) & 1 ? 1.8 : 2.6);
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
function canteiro() {
  const { S, add_ } = cena(), C = PALETA_CIDADE.sol;
  add_('x', C.base, p => Math.max(Math.hypot(p[0], p[2]) - 13, p[1] - 5, -p[1])); add_('x', C.parede, p => Math.max(Math.hypot(p[0], p[2]) - 13.8, Math.abs(p[1] - 5) - 0.9));
  for (let i = 0; i < 9; i++) { const t = i * 2.4, r = 2 + i * 1.05; add_('x', i % 2 ? M.folhaClara : M.folha, p => elip(p, v(Math.cos(t) * r, 7.4 + (i % 3), Math.sin(t) * r), v(4.2, 3.6, 4.2))); }
  for (let i = 0; i < 14; i++) { const t = i * 2.4 + 0.8, r = 2.6 * Math.sqrt(i + 0.6); add_('x', C.flor[(i * 7 + (i >> 1)) % 3], p => elip(p, v(Math.cos(t) * r, 12.6 - r * 0.22, Math.sin(t) * r), v(1.15, 1.15, 1.15))); }
  S.raio = 15; S.alto = 15; return S;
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
    salvar(cinza(r.img), 1, nome + '_cinza', PASTA);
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
  fs.writeFileSync(path.join(__dirname, '..', 'src', 'cenario-arte.js'),
    `// gerado por arte/cenario.js: ponto do chão de cada peça do cenário\nconst ARTE_CENARIO = ${JSON.stringify(origens)};\n`);
}
