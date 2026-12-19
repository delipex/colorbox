// COLORBOX: cenário no estilo dos personagens (modelo 3D em pixel, src/boneco.js) e chão hexagonal colorido.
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
  ferro: mat('#b9b2a6'), cobre: mat('#c07a48'), cristal: emissivo('#9fd0e8'),
  bigorna: mat('#4c4b52'), madeira: mat('#7a573a'),
  // Brasaforte (Rubro)
  basalto: mat('#4a403c'), basaltoEsc: mat('#2f2826'), brasa: emissivo('#f07a32'), brasaFraca: emissivo('#c8502a'),
  paredeCasa: mat('#9a8a78'), madeiraEsc: mat('#4a3426'), telha: mat('#9a3a2c'), telhaEsc: mat('#7a2a22'),
  porta: mat('#3a2418'), janela: emissivo('#ffb050'), troncoQueimado: mat('#3a2c26'), folhaRubra: mat('#a8402a'), rubro: emissivo('#e0503c'),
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
    if (tipo === 'cristal') add_('x', mm, p => cone(p, v(x, y - 1.4, z), v(x * 1.15, y + 2.4, z * 1.1), r * 0.9, 0.2));
    else add_('x', mm, p => elip(p, v(x, y, z), v(r, r * 0.9, r * 0.7)));
  }
  S.raio = 11; S.alto = 14;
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
function casa(alta) {
  const { S, add_ } = cena();
  const h = alta ? 24 : 17, l = alta ? 10 : 12, pr = alta ? 10 : 9;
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
  arvore_a: { f: arvore, sombra: [20, 7] },
  arvore_b: { f: pinheiro, sombra: [13, 5] },
  pedra_a: { f: pedraGrande, sombra: [12, 4.5] },
  pedra_b: { f: pedrinhas, sombra: [9, 3.5] },
  grama: { f: tufo, sombra: [0.01, 0.01] },
  veio_ferro: { f: () => veio('ferro'), sombra: [10, 4] },
  veio_cobre: { f: () => veio('cobre'), sombra: [10, 4] },
  veio_cristal: { f: () => veio('cristal'), sombra: [10, 4] },
  bigorna: { f: bigorna, sombra: [10, 4] },
  casa_a: { f: () => casa(false), sombra: [26, 9] },
  casa_b: { f: () => casa(true), sombra: [24, 9] },
  arvore_queimada: { f: arvoreQueimada, sombra: [12, 4.5] },
  rocha_brasa: { f: rochaBrasa, sombra: [12, 4.5] },
  veio_rubro: { f: () => veio('rubro'), sombra: [10, 4] },
};

function desenharPeca(nome, yaw = Math.PI / 4) {
  const cfg = PECAS[nome];
  const dim = { W: 160, H: 200, ESC: B.DIM.ESC, CY: 180, alvo: v(0, 0, 0), sombra: cfg.sombra, refino: true };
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
  agua:   { base: '#3f6a8e', claro: '#5786ab', escuro: '#33597a', borda: '#2d4f6c', flor: [] },
  brasa:  { base: '#3d3532', claro: '#4a403c', escuro: '#2e2826', borda: '#262020', flor: ['#e06a2a', '#c8502a'] },
  lava:   { base: '#c84a1e', claro: '#f08a2a', escuro: '#7a2a14', borda: '#5a1e10', flor: [] },
  rua:    { base: '#6e625a', claro: '#7d7068', escuro: '#564c46', borda: '#463e3a', flor: [] },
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
    if (tema === 'lava') { const crosta = ((x * 7 + y * 13 + variante * 5) % 17) < 3; c = crosta ? escuro : ((y + Math.floor(x / 7) + variante) % 6 === 0 && r < 0.6) ? claro : base; }
    else if (tema === 'rua') { const gx = (x + (Math.floor(y / 6) % 2) * 5) % 10, gy = y % 6; c = gx === 0 || gy === 0 ? escuro : r < 0.15 ? claro : base; }
    else if (tema === 'agua') { if ((y + Math.floor(x / 9) + variante) % 7 === 0 && r < 0.5) c = claro; else if (r < 0.08) c = escuro; }
    else if (tema === 'cripta') { if ((x + y * 2) % 13 === 0) c = escuro; else if (r < 0.1) c = claro; else if (r < 0.18) c = escuro; }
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
    return [Math.round(p[0] + (l - p[0]) * quanto - 2), Math.round(p[1] + (l - p[1]) * quanto), Math.round(p[2] + (l - p[2]) * quanto + 5), p[3]];
  });
  return out;
}

module.exports = { cinza, PECAS, desenharPeca, ladrilho, TEMAS, TW, TH };

if (require.main === module) {
  const PASTA = path.join(__dirname, 'cenario');
  fs.mkdirSync(PASTA, { recursive: true });
  const origens = {};
  for (const nome of Object.keys(PECAS)) {
    const r = desenharPeca(nome);
    salvar(r.img, 1, nome, PASTA);
    salvar(cinza(r.img), 1, nome + '_cinza', PASTA);
    origens[nome] = { ox: +r.ox.toFixed(4), oy: +r.oy.toFixed(4), w: r.img.w, h: r.img.h };
    console.log(nome, r.img.w + 'x' + r.img.h);
  }
  salvar(desenharPeca('pedra_b').img, 1, 'veio_vazio', PASTA);
  salvar(cinza(desenharPeca('pedra_b').img), 1, 'veio_vazio_cinza', PASTA);
  for (const tema of Object.keys(TEMAS)) for (let i = 0; i < 3; i++) {
    const t = ladrilho(tema, i);
    salvar(t, 1, `chao_${tema}_${i}`, PASTA);
    salvar(cinza(t, 0.7), 1, `chao_${tema}_${i}_cinza`, PASTA);
  }
  fs.writeFileSync(path.join(__dirname, '..', 'src', 'cenario-arte.js'),
    `// gerado por arte/cenario.js: ponto do chão de cada peça do cenário\nconst ARTE_CENARIO = ${JSON.stringify(origens)};\n`);
}
