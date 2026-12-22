// PRIZMAK: piso das cidades novas (calçamento, praça, gramado e canteiros), pintado de uma vez para não aparecer o hexágono.
// Uso: node arte/cidade.js  → arte/cenario/piso_solaria.png
const fs = require('fs');
const path = require('path');
const { Img } = require('./pixel-util');
const { LOTES_CIDADE, ENFEITES_CIDADE } = new Function(fs.readFileSync(path.join(__dirname, '../src/mapa.js'), 'utf8') + ';return { LOTES_CIDADE, ENFEITES_CIDADE };')();
const { salvarPaleta } = require('./paleta');
const TW = 64, LH = 27, W = 1728, H = 784, CX = W / 2, CY = H / 2;
const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => a.map((c, i) => c + (b[i] - c) * t);
const r2 = (x, y, s = 0) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s + 1, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const ruido = (x, y, e, s) => { x /= e; y /= e; const X = Math.floor(x), Y = Math.floor(y), f = (t) => t * t * (3 - 2 * t), u = f(x - X), w = f(y - Y); return (r2(X, Y, s) * (1 - u) + r2(X + 1, Y, s) * u) * (1 - w) + (r2(X, Y + 1, s) * (1 - u) + r2(X + 1, Y + 1, s) * u) * w; };
const PISOS = {
  solaria: { pedra: ['#d8ccb0', '#cdbf9f', '#e2d7bd', '#c4b592', '#d3c4a2'], junta: '#a8977a', guia: '#ece2ca', guiaEsc: '#8c7a5c', grama: ['#9c9a4e', '#8b8b45', '#aba85a', '#7d7f3e'], terra: '#b99b62', flor: ['#f4e8b0', '#e07a4a', '#f4f0ff'], sol: '#dcae44', solEsc: '#b5842c', anel: '#4f76a8', anelEsc: '#3c5c88' },
};
// distância até um trecho de rua, com o chão "deitado" (a vertical vale mais)
const K = 1.72;
const seg = (x, y, a, b) => { const ax = a[0], ay = a[1] * K, bx = b[0] - ax, by = b[1] * K - ay, px = x - ax, py = y * K - ay, t = Math.max(0, Math.min(1, (px * bx + py * by) / (bx * bx + by * by || 1))); return Math.hypot(px - bx * t, py - by * t); };
function piso(nome) {
  const P = PISOS[nome], C = {}; for (const [k, v] of Object.entries(P)) C[k] = Array.isArray(v) ? v.map(hx) : hx(v);
  const img = new Img(W, H), c = (dx, dy) => [dx * TW, dy * LH];
  const ruas = [[c(0, -13.6), c(0, 13.6), 84], [c(-13.6, 0), c(13.6, 0), 78], [c(-9, -4.4), c(9, -4.4), 48]];
  // caminho de cada porta até a rua mais perto
  for (const [dx, dy, tipo] of LOTES_CIDADE) if (typeof tipo === 'number') { const s = dx < 0 ? 1 : -1, porta = [dx * TW + s * 46, dy * LH - 14]; ruas.push([porta, dy > 2 ? [porta[0] + s * Math.max(40, Math.abs(dx) * TW - 130), porta[1] + 6] : dy < -2 ? [porta[0] + s * 8, -4.4 * LH] : [porta[0] + s * 40, 4], 25]); }
  const praca = 292;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x - CX, Y = y - CY, cel = Math.hypot(X / TW, Y / LH), borda = 13.1 - cel + (ruido(x, y, 34, 5) - 0.5) * 0.9;
    const onda = (ruido(x, y, 22, 2) - 0.5) * 9 + (ruido(x, y, 7, 3) - 0.5) * 4;
    let d = -1e9; for (const [a, b, l] of ruas) d = Math.max(d, l - seg(X, Y, a, b)); 
    const raio = Math.hypot(X, Y * K); d = Math.max(d, praca - raio) + onda;
    const naRua = d > 0 && r2(x >> 1, y >> 1, 48) > (cel - 13.3) / 1.6;
    if (!naRua && borda < 0) continue;
    let cor;
    if (naRua) {
      // paralelepípedos: fileiras desencontradas com juntas irregulares
      const naPraca = raio < praca - 16, u = naPraca && raio > 118 ? Math.atan2(Y * K, X) * (Math.floor(raio / 17) * 17) : X, w = naPraca && raio > 118 ? raio / K : Y;
      const lin = Math.floor(w / 9.9), des = r2(lin, 0, 11) * 17, col = Math.floor((u + des) / 17), ru = (u + des) - col * 17, rw = w - lin * 9.9, meio = 8.5 + (r2(col, lin, 12) - 0.5) * 3;
      const j = ru < 1 || rw < 1.1 || (r2(col, lin, 13) > 0.55 && Math.abs(ru - meio) < 0.6), tom = Math.floor(r2(col + (ru > meio && r2(col, lin, 13) > 0.55 ? 500 : 0), lin, 14) * 5);
      cor = j ? C.junta : C.pedra[tom];
      if (!j && rw < 2.4) cor = mix(cor, [255, 252, 238], 0.35); else if (!j && rw > 8.4) cor = mix(cor, C.junta, 0.35);
      const gasto = ruido(x, y, 60, 21); if (gasto > 0.62) cor = mix(cor, C.terra, (gasto - 0.62) * 0.9);
      if (r2(x, y, 22) > 0.985) cor = mix(cor, C.junta, 0.6);
      // mosaico do sol no centro da praça
      if (raio < 118) {
        const a = Math.atan2(Y * K, X), ponta = Math.abs(((a / (Math.PI / 8)) % 2 + 2) % 2 - 1), raioSol = 44 + ponta * 44;
        const pastilha = ((x + (Math.floor(y / 4) & 1) * 3) % 6 === 0 || y % 4 === 0);
        let m = raio < 38 ? C.sol : raio < 42 ? C.solEsc : raio < raioSol ? C.sol : raio < 96 ? C.guia : raio < 110 ? C.anel : C.guiaEsc;
        if (raio >= 42 && raio < raioSol && a * 16 / Math.PI % 1 < 0) m = C.sol;
        if (raio > 97 && raio < 109 && Math.floor((a + Math.PI) * 18 / Math.PI) % 2) m = C.anelEsc;
        cor = pastilha ? mix(m, [60, 48, 34], 0.17) : mix(m, [255, 250, 230], r2(x >> 1, y >> 1, 30) * 0.13);
      } else if (raio > 196 && raio < 206) cor = j ? C.anelEsc : mix(C.anel, C.pedra[tom], 0.2);
      // guia clara na beira da rua
      if (d < 8) { const g = Math.floor((X * 0.8 + Y * 1.4) / 13), bj = ((X * 0.8 + Y * 1.4) % 13 + 13) % 13 < 1.2; cor = d < 1.3 || bj ? C.guiaEsc : d > 6.8 ? mix(C.guiaEsc, C.guia, 0.4) : mix(C.guia, C.pedra[Math.abs(g) % 5], 0.35); }
    } else {
      const g = ruido(x, y, 40, 40) * 0.6 + ruido(x, y, 13, 41) * 0.4, q = r2(x, y, 42);
      cor = g > 0.6 ? C.grama[2] : g < 0.36 ? C.grama[1] : C.grama[0];
      // lâminas de grama: risquinhos de dois pixels
      if (r2(x, y >> 1, 43) > 0.93) cor = C.grama[3]; else if (r2(x, y >> 1, 44) > 0.94) cor = C.grama[2];
      const fl = r2(x >> 1, y >> 1, 45); if (fl > 0.9965 && ruido(x, y, 50, 46) > 0.5) cor = C.flor[Math.floor(q * 3)];
      if (d > -5) cor = mix(cor, [58, 48, 30], 0.34); else if (d > -14 && q > 0.5) cor = mix(cor, C.terra, 0.55);
      if (borda < 0.55) { if (r2(x >> 1, y >> 1, 47) > borda / 0.55) continue; }
    }
    // sombra macia no pé das construções e enfeites
    let s = 0; for (const [dx, dy, tipo] of LOTES_CIDADE) { const e = Math.hypot((X - dx * TW - 8) / (typeof tipo === 'string' ? 138 : 118), (Y - dy * LH + 34) / (typeof tipo === 'string' ? 70 : 60)); const k = Math.min(1, (1.04 - e) / 0.42) + (r2(x >> 1, y >> 1, 49) - 0.5) * 0.22; if (k > 0) s = Math.max(s, Math.round(k * 5) / 5 * 0.36); }
    if (s > 0) cor = mix(cor, [30, 24, 40], s);
    img.p[y * W + x] = [...cor.map(Math.round), 255];
  }
  salvarPaleta(img, path.join(__dirname, 'cenario', 'piso_' + nome + '.png'), 96);
}
if (require.main === module) for (const n of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PISOS)) piso(n);
