// KROMATIKE: mapa do mundo ilustrado, montado com as peças do próprio cenário em miniatura.
// Cidades e regiões das cores aparecem coloridas; o resto do reino, desbotado.
// Uso: node arte/mapa-mundo.js  → arte/ui/mapa-mundo.png (480 x 320) e src/mundo-arte.js (lugar de cada região)
// Também grava arte/ui/mundo-cor-<região>.png: só o que muda quando uma região cinza recupera a cor, para o jogo pôr por cima.
const fs = require('fs');
const path = require('path');
const B = require('../src/boneco');
const { Img, salvar } = require('./pixel-util');
const { cinza, PECAS, TEMAS } = require('./cenario');
const { v } = B.FORMAS;

const W = 480, H = 320;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((c, i) => Math.round(c + (b[i] - c) * t));
// ruído fixo: o mapa sai igual toda vez
const h2 = (x, y, s = 0) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s + 1, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
function ruido(x, y, e, s) {
  x /= e; y /= e; const X = Math.floor(x), Y = Math.floor(y), f = (t) => t * t * (3 - 2 * t), u = f(x - X), w = f(y - Y);
  return (h2(X, Y, s) * (1 - u) + h2(X + 1, Y, s) * u) * (1 - w) + (h2(X, Y + 1, s) * (1 - u) + h2(X + 1, Y + 1, s) * u) * w;
}
const fractal = (x, y, e, s) => ruido(x, y, e, s) * 0.55 + ruido(x, y, e / 2, s + 7) * 0.3 + ruido(x, y, e / 4, s + 13) * 0.15;

// lugar de cada região (centro) e tamanho do território; segue as saídas de src/mapa.js (norte em cima)
const REG = {
  picos_silencio:    { x: 246, y: 50, r: 42, tema: 'neve', cor: true },
  planalto_astral:   { x: 140, y: 90, r: 50, tema: 'prisma', cor: true, tom: '#5e6f8c' },
  serra_prisma:      { x: 246, y: 98, r: 50, tema: 'prisma', cor: true },
  fronteira_eclipse: { x: 356, y: 92, r: 52, tema: 'musgo', cor: true, tom: '#4a3f63' },
  solaria:           { x: 246, y: 150, r: 42, tema: 'trigo', cor: true },
  brasaforte:        { x: 118, y: 208, r: 48, tema: 'brasa', cor: true },
  clareira:          { x: 232, y: 210, r: 50, tema: 'campo' },
  bosque:            { x: 330, y: 204, r: 48, tema: 'bosque' },
  vesperia:          { x: 416, y: 212, r: 42, tema: 'musgo', cor: true },
  margem:            { x: 226, y: 252, r: 38, tema: 'margem', nome: [194, 238] },
  marefunda:         { x: 226, y: 284, r: 36, tema: 'neve', cor: true, tom: '#c6d6e2' },
};
const DUNG = {
  bastilha_obsidiana: { x: 82, y: 66, de: 'planalto_astral', tom: 'rubro' }, claustro_nevoa: { x: 152, y: 52, de: 'planalto_astral', tom: 'anil' },
  nucleo_cinzento: { x: 298, y: 68, de: 'serra_prisma', tom: 'violeta' }, arsenal_astral: { x: 416, y: 68, de: 'fronteira_eclipse', tom: 'aureo' },
  cidadela_sol: { x: 168, y: 148, de: 'solaria', tom: 'aureo' }, fornalha: { x: 66, y: 178, de: 'brasaforte', tom: 'rubro' },
  cripta: { x: 340, y: 156, de: 'bosque', tom: 'cripta' }, abismo_vesp: { x: 424, y: 262, de: 'vesperia', tom: 'violeta' },
  santuario: { x: 304, y: 274, de: 'marefunda', tom: 'anil' },
};
const ESTRADAS = [['picos_silencio', 'serra_prisma'], ['planalto_astral', 'serra_prisma'], ['serra_prisma', 'fronteira_eclipse'], ['serra_prisma', 'solaria'], ['solaria', 'clareira'],
  ['brasaforte', 'clareira'], ['clareira', 'bosque'], ['bosque', 'vesperia'], ['clareira', 'margem'], ['margem', 'marefunda'], ...Object.entries(DUNG).map(([k, d]) => [d.de, k])];
const lugar = (k) => REG[k] || DUNG[k];

const mini = {};
function peca(nome, esc) {
  const k = nome + esc; if (mini[k]) return mini[k];
  const f = PECAS[nome].f;
  const dim = { W: 90, H: 100, ESC: B.DIM.ESC * esc, CY: 80, alvo: v(0, 0, 0), semSombra: true };
  const im = B.render(f(), Math.PI / 4, dim), L = [];
  im.px.forEach((p, i) => { if (p && p[3] > 120) L.push([i % im.w - 45, Math.floor(i / im.w) - 80, p]); });
  return (mini[k] = L);
}

const chao = new Array(W * H), dono = new Array(W * H).fill(null), nomes = Object.keys(REG);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const n = (fractal(x, y, 46, 3) - 0.5) * 46, jx = (fractal(x, y, 26, 21) - 0.5) * 30, jy = (fractal(x, y, 26, 40) - 0.5) * 30;
  let melhor = null, md = 1e9, terra = -1e9;
  for (const k of nomes) { const r = REG[k], d = Math.hypot((x + jx - r.x) * 0.86, (y + jy - r.y) * 1.12); if (d - r.r < md) { md = d - r.r; melhor = k; } terra = Math.max(terra, r.r - Math.hypot((x - r.x) * 0.82, (y - r.y) * 1.08) + n); }
  // as entradas de dungeon também ficam em terra firme
  for (const d of Object.values(DUNG)) { const q = 20 - Math.hypot(x - d.x, (y - d.y) * 1.15) + n * 0.4; terra = Math.max(terra, q); if (q > 5 && md > -6) { melhor = d.de; } }
  // mar em toda a volta
  terra -= Math.max(0, 24 - Math.min(x, y, W - 1 - x, H - 1 - y) - n * 0.2) * 2.2;
  // lagos
  for (const [lx, ly, lr] of [[196, 192, 9], [274, 238, 8], [366, 224, 7]]) terra = Math.min(terra, Math.hypot(x - lx, (y - ly) * 1.6) - lr + n * 0.25);
  chao[y * W + x] = terra; dono[y * W + x] = terra > 0 ? melhor : null;
}
function pintar(recuperada) {
const out = new Img(W, H), temCor = (k) => !!REG[k].cor || k === recuperada;
const base = new Img(W, H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, k = dono[i], t = chao[i]; let c;
  if (!k) {
    c = t > -4 ? [88, 146, 176] : t > -10 ? [50, 98, 136] : t > -20 ? [34, 72, 108] : [24, 52, 84];
    if (t > -20 && ((x + y) & 1) && [-4, -10, -20].some((q) => t < q + 1.6 && t > q)) c = mix(c, [24, 52, 84], 0.3);
    // ondinhas
    if (t < -12) { const bx = Math.floor(x / 22), by = Math.floor(y / 12), ox = Math.floor(h2(bx, by, 5) * 14), oy = Math.floor(h2(bx, by, 6) * 8), dx = x - bx * 22 - ox, dy = y - by * 12 - oy; if (h2(bx, by, 7) < 0.42 && ((dy === 0 && (dx === 1 || dx === 2 || dx === 5 || dx === 6)) || (dy === 1 && (dx === 0 || dx === 3 || dx === 4 || dx === 7)))) c = [58, 104, 142]; }
  } else {
    const r = REG[k], T = TEMAS[r.tema], b = r.tom ? rgb(r.tom) : rgb(T.base), cl = r.tom ? mix(b, [255, 255, 255], 0.13) : rgb(T.claro), es = r.tom ? mix(b, [10, 10, 24], 0.2) : rgb(T.escuro), g = fractal(x, y, 14, 60), q = h2(x, y, 9);
    c = g > 0.6 ? cl : g < 0.38 ? es : b;
    if (q < 0.06) c = cl; else if (q > 0.95) c = es;
    if (r.tema === 'brasa' && Math.abs(fractal(x, y, 20, 77) - 0.5) < 0.012) c = [224, 98, 40];
    // divisa entre regiões e praia
    if ((x < W - 1 && dono[i + 1] && dono[i + 1] !== k) || (y < H - 1 && dono[i + W] && dono[i + W] !== k)) c = mix(c, [18, 14, 20], (x + y) % 4 < 2 ? 0.5 : 0.15);
    if (t < 2) c = r.cor && r.tema === 'neve' ? [240, 246, 250] : [206, 190, 148]; else if (t < 3.4) c = mix(c, [206, 190, 148], 0.45);
    if (!temCor(k)) { const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; c = [c[0] + (l - c[0]) * 0.62, c[1] + (l - c[1]) * 0.62, c[2] + (l - c[2]) * 0.62 + 4].map(Math.round); }
  }
  // costa: linha escura do lado do mar, embaixo da terra
  if (!k && y > 0 && dono[i - W]) c = [70, 58, 52]; else if (!k && y > 1 && dono[i - 2 * W]) c = [44, 42, 52];
  base.p[i] = [...c, 255];
}
out.p = base.p.map((p) => p.slice());

// estradas: pontilhado claro levemente curvo
const naEstrada = new Set();
for (const [a, b] of ESTRADAS) {
  const A = lugar(a), C = lugar(b), dx = C.x - A.x, dy = C.y - A.y, L = Math.hypot(dx, dy), s = (h2(A.x, C.y, 2) - 0.5) * 18;
  for (let d = 0; d <= L; d += 0.5) {
    const t = d / L, o = Math.sin(t * Math.PI) * s, x = Math.round(A.x + dx * t - dy / L * o), y = Math.round(A.y + dy * t + dx / L * o);
    for (let j = -4; j <= 4; j++) for (let i = -5; i <= 5; i++) naEstrada.add((x + i) + ',' + (y + j));
    if (Math.floor(d) % 6 < 4) for (const [i, j, c] of [[0, 0, [244, 226, 178, 255]], [1, 0, [244, 226, 178, 255]], [0, 1, [96, 74, 50, 255]], [1, 1, [96, 74, 50, 255]]]) out.set(x + i, y + j, c);
  }
}

// miniaturas espalhadas por território, da de trás para a da frente
const itens = [], ocupado = [];
const por = (x, y, nome, esc, cor, raio) => { itens.push({ x, y, nome, esc, cor }); ocupado.push([x, y, raio]); };
const cidade = (k, a, b, marco) => { const { x, y } = REG[k]; por(x - 11, y - 3, b, 4.4, true, 10); por(x + 11, y - 4, a, 4.4, true, 10); por(x, y - 8, marco || b, marco ? 3.8 : 4.4, true, 12); por(x - 4, y + 5, a, 4.4, true, 10); por(x + 13, y + 6, b, 4.6, true, 9); };
cidade('brasaforte', 'casa_a', 'casa_b'); cidade('solaria', 'casa_sol_a', 'casa_sol_b', 'templo'); cidade('marefunda', 'casa_mar_a', 'casa_mar_b', 'farol'); cidade('vesperia', 'casa_vesp_a', 'casa_vesp_b', 'torre_vesp');
for (const d of Object.values(DUNG)) por(d.x, d.y + 6, 'portal_' + d.tom, 3, true, 12);
for (const k of nomes) if (!ocupado.some((o) => o[0] === REG[k].x)) ocupado.push([REG[k].x, REG[k].y, 9]);
const DECOR = {
  picos_silencio: [['montanha_neve', 4.2, 15], ['montanha_neve', 5.2, 12], ['pinho_neve', 4.8, 8]], planalto_astral: [['cristais', 3.6, 14], ['montanha', 5, 15], ['pedra_ametista', 4, 9]], serra_prisma: [['montanha', 4.4, 15], ['cristais', 4.2, 12], ['arvore_ouro', 6, 9]],
  fronteira_eclipse: [['montanha_vesp', 4.6, 15], ['cogumelo', 5.4, 9], ['pedra_ametista', 4, 9]], solaria: [['arvore_ouro', 5.6, 9], ['trigo', 3.4, 6]], brasaforte: [['montanha_brasa', 4.8, 15], ['arvore_queimada', 5, 9], ['rocha_brasa', 4, 9]],
  clareira: [['arvore_a', 5.8, 10], ['pedra_a', 5, 9], ['arvore_b', 5.6, 9]], bosque: [['arvore_b', 5.2, 6], ['arvore_a', 5.6, 7]], vesperia: [['cogumelo', 5, 8], ['cogumelinhos', 2.6, 6]], margem: [['pedra_b', 4, 9], ['arvore_a', 6, 10]], marefunda: [['pinho_neve', 5, 8], ['pedra_gelo', 4.6, 9]],
};
for (let n = 0; n < 9000; n++) {
  const x = Math.floor(h2(n, 1, 90) * W), y = Math.floor(h2(n, 2, 91) * H), i = y * W + x, k = dono[i];
  if (!k || chao[i] < 7 || naEstrada.has(x + ',' + y)) continue;
  const D = DECOR[k], [nome, esc, raio] = D[Math.floor(h2(n, 3, 92) * D.length)];
  if (ocupado.some(([a, b, r]) => Math.hypot(x - a, (y - b) * 1.35) < (r + raio) * 0.86)) continue;
  // não esconder o nome escrito embaixo de cada lugar
  if ([...Object.values(REG), ...Object.values(DUNG)].some((l) => Math.abs(x - l.x) < 30 && y - l.y > 6 && y - l.y < 26)) continue;
  por(x, y, nome, esc, temCor(k), raio);
}
itens.sort((a, b) => a.y - b.y);
for (const o of itens) {
  const L = peca(o.nome, o.esc), larg = Math.max(...L.map((p) => p[0])) - 1;
  for (let j = -1; j <= 1; j++) for (let i = -larg; i <= larg; i++) if ((i / (larg + 0.5)) ** 2 + (j / 1.6) ** 2 < 1) out.set(o.x + i, o.y + j, [16, 14, 26, 90]);
  for (const [dx, dy, p] of L) { let c = p; if (!o.cor) { const t = new Img(1, 1); t.p[0] = p; c = cinza(t, 0.7).p[0]; } out.set(o.x + dx, o.y + dy, [c[0], c[1], c[2], 255]); }
}
// rosa dos ventos, no canto do mar
for (let y = -15; y <= 15; y++) for (let x = -15; x <= 15; x++) {
  const a = Math.abs(x), b = Math.abs(y), r = Math.hypot(x, y); let c = null;
  if (a + b < 9 && Math.abs(a - b) < 2.2) c = [150, 116, 62, 255];
  if (b < 15 && a <= (15 - b) / 4.2) c = x < 0 ? [240, 214, 140, 255] : [178, 134, 64, 255];
  if (a < 15 && b <= (15 - a) / 4.2) c = y < 0 ? [240, 214, 140, 255] : [178, 134, 64, 255];
  if (!c && r > 10.4 && r < 11.6) c = [96, 116, 134, 255];
  if (c) out.set(32 + x, 288 + y, c);
}
// vinheta nas bordas
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.min(x, y, W - 1 - x, H - 1 - y); if (d < 9) { const p = out.p[y * W + x], t = (9 - d) / 9 * 0.55; out.p[y * W + x] = [...mix(p.slice(0, 3), [12, 14, 26], t), 255]; } }
return out;
}
const mundo = pintar();
salvar(mundo, 1, 'mapa-mundo', path.join(__dirname, 'ui'));
for (const k of nomes) if (!REG[k].cor) { const o = pintar(k); o.p = o.p.map((p, i) => (p.some((c, j) => Math.round(c) !== Math.round(mundo.p[i][j])) ? p : null)); salvar(o, 1, 'mundo-cor-' + k, path.join(__dirname, 'ui')); }
const pos = {}; for (const [k, l] of [...Object.entries(REG), ...Object.entries(DUNG)]) { const [x, y] = l.nome || [l.x, l.y]; pos[k] = [+(x / W * 100).toFixed(1), +(y / H * 100).toFixed(1)]; };
fs.writeFileSync(path.join(__dirname, '..', 'src', 'mundo-arte.js'), `// gerado por arte/mapa-mundo.js: lugar de cada região no mapa do mundo, em % da imagem\nconst MAPA_MUNDO = ${JSON.stringify(pos)};\n`);
