// KROMATIKE: ícones dos botões da tela e símbolos dos elementos, em pixel.
// Uso: node arte/icones-tela.js  → arte/ui/menu.png (9 ícones de 28) e arte/ui/elementos.png (5 de 24 em cima, 5 de 12 embaixo)
const path = require('path');
const { Img, salvar } = require('./pixel-util');
const hex = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255, 255]; };
const H = Math.hypot, lim = (v, a, b) => Math.max(a, Math.min(b, v));
// formas (distância em pixels, negativo = dentro)
const disco = (x, y, r, ry = r) => p => (H((p[0] - x) / r, (p[1] - y) / ry) - 1) * Math.min(r, ry);
const caixa = (x0, y0, x1, y1, r = 0) => p => { const dx = Math.abs(p[0] - (x0 + x1) / 2) - (x1 - x0) / 2 + r, dy = Math.abs(p[1] - (y0 + y1) / 2) - (y1 - y0) / 2 + r; return H(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r; };
const linha = (a, b, r0, r1 = r0) => p => { const ux = b[0] - a[0], uy = b[1] - a[1], t = lim(((p[0] - a[0]) * ux + (p[1] - a[1]) * uy) / (ux * ux + uy * uy), 0, 1); return H(p[0] - a[0] - ux * t, p[1] - a[1] - uy * t) - r0 - (r1 - r0) * t; };
const poli = v => p => { let d = 1e9, s = 1; for (let i = 0, j = v.length - 1; i < v.length; j = i++) { const e = [v[j][0] - v[i][0], v[j][1] - v[i][1]], w = [p[0] - v[i][0], p[1] - v[i][1]], t = lim((w[0] * e[0] + w[1] * e[1]) / (e[0] * e[0] + e[1] * e[1]), 0, 1); d = Math.min(d, H(w[0] - e[0] * t, w[1] - e[1] * t)); const a = p[1] >= v[i][1], b = p[1] < v[j][1], c = e[0] * w[1] > e[1] * w[0]; if ((a && b && c) || (!a && !b && !c)) s = -s; } return s * d; };
const uniao = (...f) => p => Math.min(...f.map(g => g(p))), menos = (f, g) => p => Math.max(f(p), -g(p)), anel = (x, y, r, e, ry = r) => p => Math.abs(disco(x, y, r, ry)(p)) - e;
// camada: [forma, sombra, meio, luz, sem volume]
function pinta(img, X, Y, n, camadas, base = n) {
  const k = base / n, cob = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const p = [(x + 0.5) * k, (y + 0.5) * k];
    for (const [f, a, b, c, chapa] of camadas) {
      const d = f(p); if (d > 0) continue;
      let cor = b;
      if (!chapa) { const gx = f([p[0] + 0.4, p[1]]) - f([p[0] - 0.4, p[1]]), gy = f([p[0], p[1] + 0.4]) - f([p[0], p[1] - 0.4]), l = -(gx * 0.55 + gy) / (H(gx, gy) || 1); if (d > -1.7 * k || d > -1.2) cor = l > 0.45 ? c : l < -0.35 ? a : b; }
      img.set(X + x, Y + y, hex(cor)); cob[y * n + x] = 1;
    }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!cob[y * n + x] && ((x && cob[y * n + x - 1]) || (x < n - 1 && cob[y * n + x + 1]) || (y && cob[(y - 1) * n + x]) || (y < n - 1 && cob[(y + 1) * n + x]))) img.set(X + x, Y + y, hex('#120c0a'));
}
const OURO = ['#8a5a1e', '#d9a43a', '#ffe79a'], COURO = ['#4a2a1a', '#8a5230', '#c08150'], PAPEL = ['#a8875a', '#e2cb98', '#fff3d0'], ACO = ['#4c5568', '#8e9bb2', '#dbe5f4'], ROXO = ['#3c2466', '#6e47ac', '#b08ae6'], RUBRO = ['#7a1f22', '#c23a34', '#ff8064'], AZUL = ['#1f4c86', '#4b9ae0', '#c4ecff'], PELE = ['#a8694a', '#e0a27c', '#ffd2ae'];
const estrela = (x, y, R, r, n) => poli(Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / n, q = i & 1 ? r : R; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }));
const MENU = {
  personagem: [[poli([[3, 27], [4, 20], [9, 17], [19, 17], [24, 20], [25, 27]]), ...RUBRO], [poli([[11, 17], [17, 17], [14, 23]]), ...PELE], [disco(5.6, 20.4, 3.4, 3), ...ACO], [disco(22.4, 20.4, 3.4, 3), ...ACO], [disco(14, 10.6, 6, 6.8), ...PELE], [menos(disco(14, 8.6, 7.6, 7.2), poli([[8.6, 10], [12, 8], [20, 10.4], [20, 20], [8, 20]])), '#2a1c1a', '#5a3a2a', '#8e6242'], [caixa(10.4, 11, 11.8, 13), '', '#241818', '', 1], [caixa(16, 11, 17.4, 13), '', '#241818', '', 1]],
  skills: [[poli([[2, 7], [13, 9], [14, 10], [15, 9], [26, 7], [26, 23], [15, 25.4], [14, 26], [13, 25.4], [2, 23]]), ...ROXO], [poli([[4, 6], [12.6, 8], [13.6, 9.4], [13.6, 23.6], [4, 21]]), ...PAPEL], [poli([[24, 6], [15.4, 8], [14.4, 9.4], [14.4, 23.6], [24, 21]]), ...PAPEL], [uniao(linha([6, 12], [11, 13], 0.5), linha([6, 15], [11, 16], 0.5), linha([6, 18], [11, 19], 0.5)), '', '#9a7a50', '', 1], [estrela(19, 12.4, 5.6, 2.2, 4), ...OURO]],
  bolsa: [[anel(14, 8, 4.4, 1.2, 4.6), ...COURO], [poli([[6, 10], [22, 10], [25.6, 21], [23, 26], [5, 26], [2.4, 21]]), ...COURO], [poli([[5, 9], [23, 9], [22, 16], [14, 19.4], [6, 16]]), '#5e3620', '#a5683e', '#dca06a'], [caixa(11.4, 15.4, 16.6, 21, 1), ...OURO], [caixa(13.2, 17.4, 14.8, 19.4), '', '#3a2210', '', 1]],
  missoes: [[caixa(6, 4, 22, 24), ...PAPEL], [linha([5, 4.6], [22, 4.6], 2.4), ...PAPEL], [linha([6, 24], [23.4, 24], 2.4), ...PAPEL], [uniao(linha([9, 10], [19, 10], 0.5), linha([9, 13], [18, 13], 0.5), linha([9, 16], [15, 16], 0.5)), '', '#8c6a42', '', 1], [disco(18.4, 19, 3.6), ...RUBRO], [disco(18.4, 19, 1.2), '', '#7a1f22', '', 1]],
  ranking: [[anel(14, 8.6, 9.4, 1.2, 4.4), ...OURO], [poli([[7, 3], [21, 3], [20, 12], [16.4, 16], [11.6, 16], [8, 12]]), ...OURO], [caixa(12.6, 15, 15.4, 21), ...OURO], [caixa(9.4, 20, 18.6, 22.6), ...OURO], [caixa(7.4, 22.4, 20.6, 26, 0.6), ...COURO], [estrela(14, 8.6, 3.6, 1.5, 5), '#b8322c', '#e0503c', '#ffa07a']],
  mapa: [[poli([[2, 6], [10, 3], [10, 22], [2, 25]]), ...PAPEL], [poli([[10, 3], [18, 6], [18, 25], [10, 22]]), '#8e7048', '#c4a672', '#e8d2a0'], [poli([[18, 6], [26, 3], [26, 22], [18, 25]]), ...PAPEL], [disco(6, 9.4, 2.4, 2), '', '#7ea860', '', 1], [disco(13.6, 16.6, 2.4, 2.8), '', '#5d9ac2', '', 1], [uniao(linha([20, 10], [24, 15], 0.9), linha([24, 9.4], [20, 15.4], 0.9)), '', '#c8342c', '', 1], [uniao(disco(7, 15, 0.8), disco(9, 18, 0.8), disco(16.4, 11, 0.8)), '', '#7a5430', '', 1]],
  teleporte: [[anel(14, 22.6, 10, 1.3, 3.2), ...AZUL], [poli([[14, 1.4], [20, 9], [14, 23], [8, 9]]), ...AZUL], [poli([[14, 1.4], [14, 23], [8, 9]]), '', '#8fd0ff', '', 1], [poli([[14, 2.6], [15.4, 9], [14, 14], [12, 9]]), '', '#ecfaff', '', 1]],
  chat: [[uniao(caixa(2.6, 4, 25.4, 19, 3), poli([[7, 17], [14, 17], [6.4, 25.6]])), ...PAPEL], [uniao(disco(8.6, 11.6, 1.5), disco(14, 11.6, 1.5), disco(19.4, 11.6, 1.5)), '', '#7a5430', '', 1]],
  correio: [[caixa(2, 6.4, 26, 23, 1), ...PAPEL], [uniao(linha([3.4, 22], [11, 14.6], 0.45), linha([24.6, 22], [17, 14.6], 0.45)), '', '#b08f5c', '', 1], [poli([[2, 6.4], [26, 6.4], [14, 17.4]]), '#a8875a', '#f3dfb0', '#fff8e0'], [disco(14, 15.6, 3.7), ...RUBRO], [poli([[14, 13.4], [16, 15.6], [14, 17.8], [12, 15.6]]), '', '#ffd9b0', '', 1]],
};
const raios = (n, r0, r1, e) => uniao(...Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return linha([12 + Math.cos(a) * r0, 12 + Math.sin(a) * r0], [12 + Math.cos(a) * r1, 12 + Math.sin(a) * r1], e, 0.3); }));
const ELEM = {
  rubro: [[poli([[12, 1], [15, 6], [16.4, 8.4], [18, 5.6], [21, 13], [20, 19], [15.6, 23], [8.4, 23], [4, 19], [3, 13.4], [6.4, 8], [8.4, 10.6]]), '#a02818', '#e8502c', '#ff9a4c'], [poli([[12, 9], [15, 13.6], [16.6, 17.4], [14.6, 22], [9.4, 22], [7.6, 17.6], [9.8, 15.4]]), '#f08a2a', '#ffc548', '#fff0a4']],
  aureo: [[raios(8, 7, 11.6, 1.6), '#b07a1e', '#f0b838', '#ffe690'], [disco(12, 12, 6.2), '#c08a26', '#ffd55c', '#fff8cc'], [disco(12, 12, 2.4), '#fff2ae', '#fffbe4', '#ffffff']],
  anil: [[uniao(...[0, 1, 2].map(i => { const a = i * Math.PI / 3 + Math.PI / 6, c = Math.cos(a), s = Math.sin(a); return uniao(linha([12 - c * 10.6, 12 - s * 10.6], [12 + c * 10.6, 12 + s * 10.6], 1.05), ...[-1, 1].flatMap(k => [-0.7, 0.7].map(d => linha([12 + c * 6.2 * k, 12 + s * 6.2 * k], [12 + Math.cos(a + d) * 10 * k, 12 + Math.sin(a + d) * 10 * k], 0.8)))); })), '#3a7cc8', '#74bdf4', '#dcf6ff'], [disco(12, 12, 2.6), '#8fd2ff', '#e6faff', '#ffffff']],
  violeta: [[menos(disco(11.4, 12, 10.2), disco(16, 9.4, 8)), '#5a2c98', '#9a5ce0', '#dcb2ff'], [poli([[16.6, 7.4], [19.6, 12.8], [18.6, 16], [16.6, 17], [14.6, 16], [13.6, 12.8]]), '#3c8a4c', '#6cd07c', '#caffc4']],
  neutro: [[poli([[12, 2], [21, 12], [12, 22], [3, 12]]), '#6c665e', '#aaa396', '#ece6d8'], [poli([[12, 7], [16.4, 12], [12, 17], [7.6, 12]]), '#8a8378', '#d6cfc0', '#ffffff']],
};
// o gelo pequeno perde os galhos para continuar legível
const GELO12 = [[uniao(...[0, 1, 2].map(i => { const a = i * Math.PI / 3 + Math.PI / 6, c = Math.cos(a), s = Math.sin(a); return linha([12 - c * 10, 12 - s * 10], [12 + c * 10, 12 + s * 10], 1.6); }), disco(12, 12, 4.4)), '#3a7cc8', '#74bdf4', '#dcf6ff'], [disco(12, 12, 2.2), '#c8ecff', '#f2fcff', '#ffffff', 1]];
if (require.main === module) {
  const m = new Img(28 * Object.keys(MENU).length, 28), e = new Img(24 * 5, 36), dir = path.join(__dirname, 'ui');
  Object.values(MENU).forEach((c, i) => pinta(m, i * 28, 0, 28, c)); Object.entries(ELEM).forEach(([n, c], i) => { pinta(e, i * 24, 0, 24, c); pinta(e, i * 12, 24, 12, n === 'anil' ? GELO12 : c, 24); });
  salvar(m, 1, 'menu', dir); salvar(e, 1, 'elementos', dir); console.log('ok');
}
module.exports = { pinta, disco, caixa, linha, poli, uniao, menos, anel, estrela };
