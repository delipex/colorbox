// KROMATIKE: brasão da logo em pixel. Escudo de aço sem cor com a Caixa aberta no centro, as 4 cores
// escapando em feixes, coroa, espadas cruzadas e raios de luz atrás. Mais a faixa vinho.
// Uso: node arte/logo.js  → arte/logo/brasao.png e arte/logo/faixa.png
const path = require('path');
const fs = require('fs');
const { Img, salvar } = require('./pixel-util');

function hex(c) { const n = parseInt(c.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, c.length > 7 ? parseInt(c.slice(7, 9), 16) : 255]; }
function tela(w, h) {
  const img = new Img(w, h);
  const px = (x, y, cor) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < h) img.p[y * w + x] = cor ? hex(cor) : null; };
  const rect = (x, y, rw, rh, cor) => { for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) px(x + i, y + j, cor); };
  const tem = (x, y) => x >= 0 && y >= 0 && x < w && y < h && img.p[y * w + x];
  // preenche polígono (lista de [x, y]); cor pode ser função (x, y) → cor
  const poli = (pts, cor) => {
    const ys = pts.map((p) => p[1]), y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
    for (let y = y0; y <= y1; y++) for (let x = 0; x < w; x++) {
      let dentro = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > y + 0.5) !== (yj > y + 0.5) && x + 0.5 < (xj - xi) * (y + 0.5 - yi) / (yj - yi) + xi) dentro = !dentro;
      }
      if (dentro) px(x, y, typeof cor === 'function' ? cor(x, y) : cor);
    }
  };
  return { img, px, rect, poli, tem, w, h };
}
function contorno(T, cor) {
  const f = [];
  for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) {
    if (T.tem(x, y)) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => T.tem(x + a, y + b) && T.img.p[(y + b) * T.w + x + a][3] === 255)) f.push([x, y]);
  }
  for (const [x, y] of f) T.px(x, y, cor);
}
// espada em diagonal: lâmina com fio claro, guarda e cabo dourados
function espada(T, x0, y0, x1, y1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t);
    if (t < 0.78) { T.px(x, y, '#e6ebf0'); T.px(x + 1, y, '#a9b2bc'); T.px(x + 2, y, '#6d7682'); }
    else if (t < 0.81) { for (let k = -4; k <= 6; k++) T.px(x + k, y, k === -4 || k === 6 ? '#8a6424' : '#d8ae4a'); }
    else if (t < 0.95) { T.px(x, y, '#4a3222'); T.px(x + 1, y, '#6a4a34'); T.px(x + 2, y, '#4a3222'); }
    else { T.rect(x - 1, y, 4, 2, '#d8ae4a'); }
  }
}

function brasao() {
  const W = 132, H = 104, T = tela(W, H), cx = 66;
  // raios de luz atrás (dourado bem apagado)
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI + (i + 0.5) * Math.PI / 14;
    const ponta = [cx + Math.cos(a) * 70, 50 + Math.sin(a) * 60], lado = 0.06;
    T.poli([[cx, 52], [cx + Math.cos(a - lado) * 70, 50 + Math.sin(a - lado) * 62], [cx + Math.cos(a + lado) * 70, 50 + Math.sin(a + lado) * 62]], i % 2 ? '#3a2c1488' : '#4a381888');
    void ponta;
  }
  // espadas cruzadas atrás do escudo
  espada(T, 108, 4, 18, 98);
  espada(T, 22, 4, 112, 98);
  // escudo: aço sem cor, com bisel claro em cima e à esquerda
  const esc = [[cx - 30, 22], [cx + 30, 22], [cx + 30, 58], [cx + 24, 74], [cx + 12, 86], [cx, 93], [cx - 12, 86], [cx - 24, 74], [cx - 30, 58]];
  T.poli(esc, '#2a160c');
  const dentro = esc.map(([x, y]) => [cx + (x - cx) * 0.93, 22 + 3 + (y - 22) * 0.93]);
  T.poli(dentro, (x, y) => {
    const luz = (x - cx) * -0.4 + (60 - y) * 0.6;
    return luz > 14 ? '#9a9a9e' : luz > 0 ? '#7d7c80' : luz > -12 ? '#65646a' : '#4f4e54';
  });
  // filete dourado
  const filete = esc.map(([x, y]) => [cx + (x - cx) * 0.965, 22 + 1.5 + (y - 22) * 0.965]);
  for (let i = 0; i < filete.length; i++) {
    const [x0, y0] = filete[i], [x1, y1] = filete[(i + 1) % filete.length], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) T.px(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, y0 < 40 ? '#f2d27a' : '#c99a32');
  }
  // a Caixa aberta no centro (isométrica, pedra escura) com as 4 cores escapando
  const bx = cx, by = 66;
  T.poli([[bx - 14, by - 4], [bx, by + 3], [bx, by + 17], [bx - 14, by + 10]], '#5a4a36');
  T.poli([[bx, by + 3], [bx + 14, by - 4], [bx + 14, by + 10], [bx, by + 17]], '#433728');
  for (let k = 0; k <= 14; k++) { T.px(bx - 14 + k, by - 4 + k / 2, '#d8ae4a'); T.px(bx + k, by + 3 - k / 2, '#a87c2a'); }
  T.poli([[bx - 14, by - 4], [bx, by - 11], [bx + 14, by - 4], [bx, by + 3]], '#120e0c'); // boca aberta
  T.rect(bx - 1, by + 7, 3, 4, '#c99a32'); // fechadura
  // tampa aberta, para trás
  T.poli([[bx - 14, by - 5], [bx, by - 12], [bx - 4, by - 24], [bx - 18, by - 17]], '#4a443e');
  T.poli([[bx - 14, by - 5], [bx - 18, by - 17], [bx - 17, by - 17], [bx - 13, by - 5]], '#c99a32');
  // feixes das 4 cores subindo da caixa
  const feixes = [['#d9573f', -9, -6], ['#e2c77e', -3, -2], ['#7da6d8', 3, 2], ['#a88ad0', 9, 6]];
  for (const [cor, dx, abre] of feixes) {
    for (let y = by - 4; y > 28; y--) {
      const t = (by - 4 - y) / (by - 32), x = bx + dx + abre * t * 2.2;
      T.px(x, y, cor); T.px(x + 1, y, cor);
      if (t > 0.25) T.px(x + (abre >= 0 ? 2 : -1), y, cor + '88');
    }
    T.px(bx + dx + abre * 2.2, 28, '#fff3c4');
  }
  // coroa em cima do escudo
  const cy = 12;
  T.poli([[cx - 16, cy + 10], [cx + 16, cy + 10], [cx + 14, cy + 4], [cx + 9, cy + 7], [cx + 5, cy], [cx, cy + 5], [cx - 5, cy], [cx - 9, cy + 7], [cx - 14, cy + 4]], '#d8ae4a');
  T.rect(cx - 16, cy + 10, 33, 3, '#a87c2a');
  T.rect(cx - 16, cy + 8, 33, 1, '#f2d27a');
  for (const [x, cor] of [[cx - 9, '#d9573f'], [cx - 3, '#e2c77e'], [cx + 3, '#7da6d8'], [cx + 9, '#a88ad0']]) T.rect(x - 1, cy + 10, 2, 2, cor);
  for (const x of [cx - 14, cx - 5, cx + 5, cx + 14]) T.px(x, cy - 1 + (Math.abs(x - cx) > 10 ? 4 : 0), '#fff3c4');
  contorno(T, '#120a04');
  return T.img;
}

function faixa() {
  const W = 120, H = 18, F = tela(W, H);
  // pontas dobradas atrás
  F.poli([[0, 6], [12, 6], [12, 17], [0, 17], [4, 11.5]], '#4a1418');
  F.poli([[W, 6], [W - 12, 6], [W - 12, 17], [W, 17], [W - 4, 11.5]], '#4a1418');
  // corpo da faixa, vinho com fio de ouro
  F.poli([[8, 2], [W - 8, 2], [W - 8, 14], [8, 14]], (x, y) => (y < 4 ? '#8a2a2a' : y > 12 ? '#4e161a' : '#6e1e22'));
  F.rect(8, 3, W - 16, 1, '#d8ae4a'); F.rect(8, 13, W - 16, 1, '#a87c2a');
  contorno(F, '#120a04');
  return F.img;
}

if (require.main === module) {
  const PASTA = path.join(__dirname, 'logo');
  fs.mkdirSync(PASTA, { recursive: true });
  salvar(brasao(), 1, 'brasao', PASTA);
  salvar(faixa(), 1, 'faixa', PASTA);
  console.log('ok');
}
