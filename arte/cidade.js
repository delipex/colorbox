// KROMATIKE: piso das cidades novas (calçamento, praça, gramado e canteiros), pintado de uma vez para não aparecer o hexágono.
// Uso: node arte/cidade.js  → arte/cenario/piso_solaria.png
const fs = require('fs');
const path = require('path');
const { Img } = require('./pixel-util');
const { CIDADES_NOVAS } = new Function(fs.readFileSync(path.join(__dirname, '../src/mapa.js'), 'utf8') + ';return { CIDADES_NOVAS };')();
const { salvarPaleta } = require('./paleta');
const TW = 64, LH = 27, W = 1728, H = 784, CX = W / 2, CY = H / 2;
const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => a.map((c, i) => c + (b[i] - c) * t);
const r2 = (x, y, s = 0) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s + 1, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const ruido = (x, y, e, s) => { x /= e; y /= e; const X = Math.floor(x), Y = Math.floor(y), f = (t) => t * t * (3 - 2 * t), u = f(x - X), w = f(y - Y); return (r2(X, Y, s) * (1 - u) + r2(X + 1, Y, s) * u) * (1 - w) + (r2(X, Y + 1, s) * (1 - u) + r2(X + 1, Y + 1, s) * u) * w; };
const PISOS = {
  solaria: { pedra: ['#d8ccb0', '#cdbf9f', '#e2d7bd', '#c4b592', '#d3c4a2'], junta: '#a8977a', guia: '#ece2ca', guiaEsc: '#8c7a5c', grama: ['#9c9a4e', '#8b8b45', '#aba85a', '#7d7f3e'], terra: '#b99b62', flor: ['#f4e8b0', '#e07a4a', '#f4f0ff'], sol: '#dcae44', solEsc: '#b5842c', anel: '#4f76a8', anelEsc: '#3c5c88' },
  brasaforte: { pedra: ['#5f544e', '#574c47', '#6a5e56', '#4e4440', '#625650'], junta: '#332b28', guia: '#7d7066', guiaEsc: '#2a2321', grama: ['#4a3d36', '#40352f', '#554740', '#352b27'], terra: '#6e4a36', flor: ['#f07a32', '#c8502a', '#ffb050'], sol: '#d8642c', solEsc: '#7e2c1c', anel: '#8a3626', anelEsc: '#64261c', brilho: '#f07a32', fundo: '#3c3431', luzPedra: [150, 130, 112] },
  marefunda: { pedra: ['#8a7058', '#7d644e', '#957a60', '#715a46', '#866b54'], junta: '#4a392c', guia: '#a88c70', guiaEsc: '#4e3c2e', grama: ['#e2e9f0', '#d2dce8', '#f0f4f8', '#bccada'], terra: '#c4cfdc', flor: ['#a8d0e8', '#ffffff', '#8fb4c8'], sol: '#f0d890', solEsc: '#2e5a8a', anel: '#2e5a8a', anelEsc: '#1f4068', tabua: true, fundo: '#a9bccd', luzPedra: [205, 180, 150] },
  vesperia: { pedra: ['#5c566a', '#524c60', '#676076', '#494456', '#5e5870'], junta: '#2e2a38', guia: '#7a7288', guiaEsc: '#28232f', grama: ['#3e4c40', '#354238', '#495a4a', '#2b362f'], terra: '#54445a', flor: ['#8affd0', '#b488ff', '#8affd0'], sol: '#b98cf0', solEsc: '#5a3a72', anel: '#63407c', anelEsc: '#472c5c', brilho: '#7a58b0', fundo: '#373142', luzPedra: [140, 128, 164] },
};
// desenho no centro de cada praça (x, y já "em pé", raio até 118)
const MOTIVOS = {
  brasaforte: (x, y, r, a, C) => { // chama de três línguas sobre anel de ferro
    if (r > 97) return r < 110 ? (Math.floor((a + Math.PI) * 12 / Math.PI) % 2 ? C.anel : C.anelEsc) : C.guiaEsc;
    const lingua = (cx, topo, l) => { const t = (y - topo) / (66 - topo); return t > 0 && t < 1 && Math.abs(x - cx * (0.35 + 0.65 * (1 - t) ** 0.5 + 0.2 * t) - Math.sin(t * 6) * 7 * (1 - t)) < l * 1.5 * t ** 1.25 * (1 - t ** 4) ** 0.6; };
    return lingua(2, -12, 17) ? C.flor[2] : lingua(0, -80, 31) ? C.sol : lingua(-46, -40, 25) || lingua(46, -52, 25) ? mix(C.sol, C.solEsc, 0.45) : r > 88 ? C.guiaEsc : C.fundo;
  },
  marefunda: (x, y, r, a, C) => { // rosa dos ventos sobre ondas
    if (r > 104) return C.guiaEsc; if (r > 90) return Math.floor((a + Math.PI) * 16 / Math.PI) % 2 ? C.guia : C.solEsc;
    const p = (n, g, R) => { const s = Math.PI * 2 / n, d = Math.abs(((a - g) % s + s * 1.5) % s - s / 2); return r * (Math.cos(d) + Math.sin(d) * 3.4) < R; };
    const meio = Math.floor((a + Math.PI * 2) / (Math.PI / 4)) % 2; return r < 12 ? C.sol : p(4, 0, 84) ? (meio ? C.flor[1] : C.grama[3]) : p(4, Math.PI / 4, 58) ? C.sol : Math.sin(y * 0.34 + Math.sin(x * 0.12) * 2.2) > 0.72 ? mix(C.anel, C.flor[0], 0.5) : C.anelEsc;
  },
  vesperia: (x, y, r, a, C) => { // lua crescente, estrelas e fases em volta
    if (r > 106) return C.guiaEsc; if (r > 86) { const k = Math.round(a / (Math.PI / 6)) * Math.PI / 6, dx = x - Math.cos(k) * 96, dy = y - Math.sin(k) * 96; return Math.hypot(dx, dy) < 6.4 ? (dx * Math.cos(k * 3) > 0 ? C.sol : C.solEsc) : C.anelEsc; }
    if (Math.hypot(x + 8, y) < 58 && Math.hypot(x - 18, y - 8) > 48) return C.sol; for (const [u, w, q] of [[24, -10, 13], [44, 20, 9], [12, 26, 8], [50, -26, 7]]) if (Math.abs(x - u) ** 0.6 + Math.abs(y - w) ** 0.6 < q ** 0.6) return C.flor[0]; return r > 80 ? C.sol : C.fundo;
  },
};
// distância até um trecho de rua, com o chão "deitado" (a vertical vale mais)
const K = 1.72;
const seg = (x, y, a, b) => { const ax = a[0], ay = a[1] * K, bx = b[0] - ax, by = b[1] * K - ay, px = x - ax, py = y * K - ay, t = Math.max(0, Math.min(1, (px * bx + py * by) / (bx * bx + by * by || 1))); return Math.hypot(px - bx * t, py - by * t); };
function piso(nome) {
  const P = PISOS[nome], C = {}; for (const [k, v] of Object.entries(P)) if (k !== 'tabua' && k !== 'luzPedra') C[k] = Array.isArray(v) ? v.map(hx) : hx(v);
  const img = new Img(W, H), c = (dx, dy) => [dx * TW, dy * LH];
  const CID = CIDADES_NOVAS[nome], LOTES_CIDADE = CID.lotes, R2 = CID.rua2;
  const ruas = [[c(0, -13.6), c(0, 13.6), 84], [c(-13.6, 0), c(13.6, 0), 78], [c(-8.6, R2), c(8.6, R2), 48]];
  const claro = P.luzPedra || [255, 252, 238], motivo = MOTIVOS[nome];
  // caminho de cada porta até a rua mais perto
  for (const [dx, dy, tipo] of LOTES_CIDADE) if (typeof tipo === 'number') { const s = dx < 0 ? 1 : -1, porta = [dx * TW + s * 46, dy * LH - 14]; ruas.push([porta, dy >= 8 ? [porta[0] + s * Math.max(40, Math.abs(dx) * TW - 130), porta[1] + 6] : dy > 1 ? [porta[0] + s * 74, 8] : dy < -5 ? [porta[0] + s * 8, R2 * LH] : [porta[0] + s * 40, 4], 25]); }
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
      if (P.tabua) { // passarela de tábuas, com pregos e neve acumulada
        const L = 74, f = Math.floor(Y / 8), dd = r2(f, 1, 60) * L, q = Math.floor((X + dd) / L), ax = (X + dd) - q * L, ay = Y - f * 8, tb = Math.floor(r2(q, f, 61) * 5);
        cor = ay < 1 || ax < 1 ? C.junta : mix(C.pedra[tb], C.junta, (r2(Math.floor((X + dd) / 9), Math.floor(Y), 62) > 0.7 ? 0.2 : 0));
        if (ay >= 1 && ay < 2.1 && ax >= 1) cor = mix(cor, claro, 0.35); if ((ax > 2 && ax < 4 || ax > L - 3) && Math.floor(ay) === 4) cor = mix(C.junta, [20, 16, 14], 0.4);
        const nv = ruido(x, y, 46, 63) * 0.7 + ruido(x, y, 11, 64) * 0.3; if (nv > 0.63 + (raio < 118 ? 0.2 : 0)) cor = mix(C.grama[r2(x >> 1, y >> 1, 65) > 0.6 ? 2 : 0], cor, nv < 0.66 ? 0.4 : 0);
      }
      else if (!j && rw < 2.4) cor = mix(cor, claro, 0.35); else if (!j && rw > 8.4) cor = mix(cor, C.junta, 0.35);
      const gasto = ruido(x, y, 60, 21); if (gasto > 0.62) cor = mix(cor, C.terra, (gasto - 0.62) * 0.9);
      if (r2(x, y, 22) > 0.985) cor = mix(cor, C.junta, 0.6);
      // rachaduras acesas (brasa em Brasaforte, violeta em Vespéria)
      if (P.brilho && j && ruido(x, y, 38, 70) > 0.7) cor = mix(C.brilho, C.junta, 0.25);
      // mosaico do sol no centro da praça
      if (raio < 118 && motivo) { const m = motivo(X, Y * K, raio, Math.atan2(Y * K, X), C); cor = mix((x + (Math.floor(y / 4) & 1) * 3) % 6 === 0 || y % 4 === 0 ? mix(m, C.junta, 0.3) : m, claro, r2(x >> 1, y >> 1, 30) * 0.12); }
      else if (raio < 118) {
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
