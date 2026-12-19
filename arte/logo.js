// COLORBOX: brasão da logo (escudo nas 4 cores, espada e cajado cruzados) e a faixa, em pixel.
// Uso: node arte/logo.js  → arte/logo/brasao.png e arte/logo/faixa.png
const path = require('path');
const fs = require('fs');
const { Img, salvar } = require('./pixel-util');

function tela(w, h) {
  const img = new Img(w, h);
  const px = (x, y, cor) => { if (x >= 0 && y >= 0 && x < w && y < h) img.p[y * w + x] = cor.length === 7 ? [...hex(cor), 255] : null; };
  const rect = (x, y, rw, rh, cor) => { for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) px(x + i, y + j, cor); };
  return { img, px, rect, w, h };
}
function hex(c) { const n = parseInt(c.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function contorno(T, cor) {
  const f = [];
  for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) {
    if (T.img.p[y * T.w + x]) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const X = x + a, Y = y + b; return X >= 0 && Y >= 0 && X < T.w && Y < T.h && T.img.p[Y * T.w + X]; })) f.push([x, y]);
  }
  for (const [x, y] of f) T.px(x, y, cor);
}
function lamina(T, x0, y0, x1, y1, larg, cor, brilho) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); for (let k = 0; k < larg; k++) T.px(x + k, y, k === 0 ? brilho : cor); }
}

function brasao() {
  const T = tela(98, 64), cx = 49, oy = 2;
  lamina(T, 15, 2 + oy, 71, 56 + oy, 4, '#aeb6c0', '#eef2f6'); T.rect(10, oy - 1, 8, 4, '#c99a32'); T.rect(7, oy - 3, 4, 4, '#5a3f2a');
  lamina(T, 83, 2 + oy, 27, 58 + oy, 3, '#8e6640', '#b08a5a'); T.rect(81, oy, 6, 6, '#7d5ea6'); T.px(83, oy + 1, '#c9a9f0'); T.px(84, oy + 2, '#c9a9f0');
  const largura = (y) => y < 12 ? 21 - (12 - y) : y < 36 ? 21 : Math.max(0, Math.round(21 * Math.cos((y - 36) / 22 * Math.PI / 2)));
  for (let y = 6; y < 58; y++) {
    const m = largura(y);
    for (let x = cx - m; x < cx + m; x++) {
      const esq = x < cx, cima = y < 30;
      const base = cima ? (esq ? ['#b5483e', '#c9604f'] : ['#c4a452', '#dcc171']) : (esq ? ['#4a69a0', '#6283bd'] : ['#735699', '#8c6fb2']);
      const luz = (esq ? x - (cx - m) : x - cx) < 4 || (cima ? y - 6 : y - 31) < 3;
      T.px(x, y + oy, luz ? base[1] : base[0]);
    }
  }
  T.rect(cx - 2, 6 + oy, 4, 50, '#c99a32'); T.rect(cx - 21, 28 + oy, 42, 4, '#c99a32'); T.rect(cx - 2, 6 + oy, 1, 50, '#f2dc96'); T.rect(cx - 21, 28 + oy, 42, 1, '#f2dc96');
  T.rect(cx - 4, 26 + oy, 8, 8, '#f2c14e'); T.rect(cx - 3, 27 + oy, 6, 6, '#8d8a84'); T.rect(cx - 2, 28 + oy, 2, 2, '#c9c4bc');
  contorno(T, '#2a180a');
  return T.img;
}
function faixa() {
  const F = tela(82, 13);
  F.rect(5, 2, 72, 9, '#d9c08a'); F.rect(5, 2, 72, 1, '#f3e2b0'); F.rect(5, 10, 72, 1, '#a58a52');
  F.rect(1, 4, 5, 7, '#b89c62'); F.rect(76, 4, 5, 7, '#b89c62'); F.px(1, 10, '#000000'); F.img.p[10 * 82 + 1] = null; F.img.p[10 * 82 + 80] = null;
  contorno(F, '#2a180a');
  return F.img;
}

if (require.main === module) {
  const PASTA = path.join(__dirname, 'logo');
  fs.mkdirSync(PASTA, { recursive: true });
  salvar(brasao(), 1, 'brasao', PASTA);
  salvar(faixa(), 1, 'faixa', PASTA);
  console.log('ok');
}
