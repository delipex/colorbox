/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE: o que as habilidades deixam no chão da luta (chamas, gelo, água, armadilhas, estandarte, criaturas), em pixel art.
// Só desenho: fica embaixo dos personagens e não muda regra nenhuma. Cada desenho é feito na primeira vez que aparece e fica guardado.

const CHAO = (() => {
  const W = 72, H = 88, CX = 36, CY = 62, QUADROS = 4; // a casa fica centrada em (CX, CY)
  const LX = 29, LY = 16; // meia casa, com folga para a grade continuar à vista
  const cor = (n) => [n >> 16 & 255, n >> 8 & 255, n & 255];
  const acaso = (x, y, s = 0) => { let n = Math.imul(x * 374761 + y * 668265 + s * 9824517 + 77, 1274126177); n ^= n >>> 15; n = Math.imul(n, 2246822519); n ^= n >>> 13; return (n >>> 0) / 4294967296; };
  const manchas = (x, y, s = 0) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, w = y - b, k = u * u * (3 - 2 * u), l = w * w * (3 - 2 * w); return (acaso(a, b, s) * (1 - k) + acaso(a + 1, b, s) * k) * (1 - l) + (acaso(a, b + 1, s) * (1 - k) + acaso(a + 1, b + 1, s) * k) * l; };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], trama = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5;

  // paletas do escuro ao claro
  const P = {
    fogo: [0x3a0e08, 0x8a2410, 0xe0561a, 0xffa030, 0xffeaa0], queimado: [0x160c0a, 0x2a1510, 0x43201a, 0x7a2c14, 0xd8581c],
    fatuo: [0x240838, 0x5a1f8c, 0xa848f0, 0xff8ad8, 0xffe4fa], breu: [0x100818, 0x1e0f30, 0x32184c, 0x552a7c, 0x8a48c0],
    gelo: [0x2c5f94, 0x5c9ad0, 0x94cbee, 0xcbeaff, 0xffffff], agua: [0x122c54, 0x1f4a80, 0x3470ae, 0x64a6dc, 0xd6f2ff],
    luz: [0x6a430c, 0xb87c1c, 0xf0bc3c, 0xffe684, 0xfffdec], bruma: [0x4a5688, 0x7482b8, 0xa2b0dc, 0xccd6f4, 0xf4f8ff],
    peste: [0x22093a, 0x46186c, 0x7434a8, 0xa868dc, 0xdcb4ff], verde: [0x12300e, 0x2a6420, 0x58a834, 0xa4ec5c, 0xeeffc4],
    mato: [0x14301c, 0x245430, 0x3e8448, 0x74bc68, 0xc4eca0], espinho: [0x1c1a14, 0x3a3a26, 0x5c6a3c, 0x92a864, 0xdce8b0],
    aco: [0x16181f, 0x383d4a, 0x6b7282, 0xa8b0be, 0xf0f4fa], pau: [0x24140c, 0x4a2c1a, 0x7a4c2c, 0xaa7444, 0xdcaa74],
    pedra: [0x18161e, 0x34303e, 0x565060, 0x827a8c, 0xbab2c0], pano: [0x6a5c4a, 0xa89878, 0xd8c8a4, 0xf4e8cc, 0xffffff], azul: [0x14285a, 0x24468c, 0x3c6cc4, 0x78a8ec, 0xcce4ff],
  };

  function tela() {
    const d = new Uint8ClampedArray(W * H * 4);
    const S = (x, y, c, a = 1) => {
      x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
      const i = (y * W + x) * 4, b = d[i + 3] / 255, n = a + b * (1 - a), k = cor(c);
      for (let q = 0; q < 3; q++) d[i + q] = (k[q] * a + d[i + q] * b * (1 - a)) / n; d[i + 3] = n * 255;
    };
    const ret = (x, y, l, a, c, f = 1) => { for (let j = 0; j < a; j++) for (let i = 0; i < l; i++) S(x + i, y + j, c, f); };
    const elipse = (cx, cy, rx, ry, fn) => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const u = (x - cx) / rx, w = (y - cy) / ry, r = Math.hypot(u, w); if (r <= 1) fn(x, y, u, w, r); } };
    const linha = (x0, y0, x1, y1, fn) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) fn(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, i / n); };
    return { d, S, ret, elipse, linha };
  }
  // distância até a borda da casa, de 0 (borda) a 1 (centro)
  const borda = (x, y) => { const u = Math.abs(x - CX) / LX, w = Math.abs(y - CY) / LY; return Math.min(1 - u, (1 - w) * 1 + (0 - u) * 0.5 + 0); };
  // chão da casa: manchas em tons quebrados, borda acesa e o terreno de baixo ainda visível
  function piso(t, T, { alfa = 0.7, sx = 7, sy = 4, s = 1, clareia = 0, beira = 3, corre = 0 } = {}) {
    for (let y = CY - LY; y <= CY + LY; y++) for (let x = CX - LX; x <= CX + LX; x++) {
      const b = borda(x, y); if (b < 0) continue;
      const v = manchas((x + corre) / sx, y / sy, s) * 0.7 + manchas((x - corre) / (sx * 0.45), y / (sy * 0.5), s + 5) * 0.3;
      const k = Math.max(0, Math.min(4, Math.round(v * 3.6 - 0.2 + clareia + trama(x, y) * 0.5)));
      if (b < 0.045) t.S(x, y, T[beira], Math.min(1, alfa + 0.25)); else t.S(x, y, T[b < 0.1 ? Math.max(0, k - 1) : k], alfa * (0.75 + 0.25 * Math.min(1, b * 3)));
    }
  }
  function chama(t, bx, by, h, w, T, q, s) {
    for (let j = 0; j <= h; j++) {
      const k = j / h, m = w * Math.pow(1 - k, 0.72) * Math.min(1, 0.62 + k * 2.4), dx = Math.sin(k * 4.6 + q * Math.PI / 2 + s) * 1.9 * k;
      for (let i = -Math.ceil(m); i <= m; i++) { const e = Math.abs(i) / Math.max(0.6, m); t.S(bx + i + dx, by - j, T[e > 0.86 || k > 0.9 ? 1 : e > 0.52 || k > 0.66 ? 2 : e > 0.24 || k > 0.36 ? 3 : 4]); }
    }
    if ((q + s) % 3 === 0) t.S(bx + Math.sin(s) * 3, by - h - 3, T[3]);
  }
  function cristal(t, bx, by, h, w, T, tomba = 0) {
    for (let j = 0; j <= h; j++) {
      const k = j / h, m = k < 0.7 ? w * (0.72 + 0.28 * k / 0.7) : w * (1 - (k - 0.7) / 0.3), c = bx + tomba * j;
      for (let i = -Math.ceil(m); i <= Math.ceil(m); i++) { const u = i / Math.max(0.5, m); if (Math.abs(i) > m + 0.5) continue; t.S(c + i, by - j, T[Math.abs(i) >= m - 0.4 ? 0 : u < -0.3 ? 3 : u < 0.02 ? 4 : u < 0.55 ? 2 : 1]); }
    }
  }
  const sombra = (t, rx, ry, a = 0.38, x = CX, y = CY + 1) => t.elipse(x, y, rx, ry, (u, w, _a, _b, r) => t.S(u, w, 0x0a0810, r > 0.8 ? a * 0.55 : a));
  // aro no chão, com pontos que andam: diz de que cor é a criatura
  const aro = (t, rx, ry, T, q, y = CY + 1) => { const n = 64; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, f = (i + q * 4) % 16; t.S(CX + Math.cos(a) * rx, y + Math.sin(a) * ry, T[f < 3 ? 4 : 3], f < 8 ? 0.95 : 0.55); } };
  const estrela = (t, x, y, r, T) => { for (let i = -r; i <= r; i++) { const m = Math.round((1 - Math.abs(i) / r) * r * 0.34); for (let j = -m; j <= m; j++) { t.S(x + i, y + j, T[Math.abs(i) > r * 0.6 ? 2 : 3]); t.S(x + j, y + i, T[Math.abs(i) > r * 0.6 ? 2 : 3]); } } t.S(x, y, T[4]); };
  const brilho = (t, x, y, T, g = 1) => { for (let i = -g; i <= g; i++) { t.S(x + i, y, T[i ? 3 : 4]); t.S(x, y + i, T[i ? 3 : 4]); } };

  const D = {
    chamas: (t, q) => { piso(t, P.queimado, { alfa: 0.82, s: 3, beira: 4 }); for (let i = 0; i < 16; i++) { const x = CX - 24 + acaso(i, 1) * 48, y = CY - 11 + acaso(i, 2) * 22; if (borda(x, y) > 0.1) t.S(x, y, P.fogo[(i + q) % 4 ? 2 : 4]); } for (const [x, y, h, w, s] of [[-4, -7, 13, 3.4, 1], [13, -4, 15, 3.6, 2], [-17, -1, 14, 3.6, 3], [21, 3, 10, 2.8, 4], [3, 3, 20, 4.8, 5], [-9, 8, 13, 3.4, 6], [12, 9, 12, 3.2, 7]]) chama(t, CX + x, CY + y, h, w, P.fogo, q, s); },
    fogoFatuo: (t, q) => { piso(t, P.breu, { alfa: 0.82, s: 4, beira: 4 }); for (const [x, y, h, w, s] of [[7, -7, 14, 3.4, 1], [-15, -3, 16, 3.8, 3], [18, 2, 13, 3.4, 4], [-1, 5, 20, 4.6, 6], [-13, 8, 10, 2.8, 2]]) chama(t, CX + x, CY + y, h, w, P.fatuo, q, s); for (const [x, y] of [[-22, -9], [10, -22], [23, -14]]) brilho(t, CX + x, CY + y - q, P.fatuo); },
    gelo: (t, q) => {
      piso(t, P.gelo, { alfa: 0.74, s: 6, sx: 10, sy: 5, clareia: 0.5, beira: 4 });
      for (const pts of [[[-22, -2], [-11, 1], [-5, -4], [4, -3], [9, -9]], [[-5, -4], [-7, 4], [-15, 9]], [[4, -3], [12, 3], [23, 4]], [[12, 3], [9, 10]]]) for (let i = 1; i < pts.length; i++) t.linha(CX + pts[i - 1][0], CY + pts[i - 1][1], CX + pts[i][0], CY + pts[i][1], (x, y) => { t.S(x, y, P.gelo[0], 0.75); t.S(x, y + 1, P.gelo[4], 0.8); });
      for (const [x, y, l] of [[-14, -6, 7], [14, -3, 8], [-2, 9, 6]]) t.linha(CX + x, CY + y, CX + x + l, CY + y - l / 2, (a, b) => t.S(a, b, P.gelo[4], 0.9));
      cristal(t, CX - 20, CY + 5, 8, 2.4, P.gelo, -0.15); cristal(t, CX + 19, CY - 2, 9, 2.4, P.gelo, 0.18); brilho(t, CX + [-18, 6, 17, 1][q], CY + [-3, 5, -7, -8][q], P.gelo);
    },
    agua: (t, q) => { piso(t, P.agua, { alfa: 0.9, s: 8, sx: 11, sy: 4, corre: q * 1.5, beira: 3 }); for (let y = CY - 12; y <= CY + 12; y += 4) for (let x = CX - 25; x <= CX + 25; x++) if (borda(x, y) > 0.12 && Math.sin(x * 0.3 + y * 1.7 + q * Math.PI / 2) > 0.72) t.S(x, y + Math.round(Math.sin(x * 0.5 + y) * 0.6), P.agua[Math.sin(x * 0.3 + y * 1.7 + q * Math.PI / 2) > 0.92 ? 4 : 3], 0.9); },
    poca: (t, q) => {
      const raio = (a) => 0.86 + 0.1 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5);
      t.elipse(CX, CY, 27, 14, (x, y, u, w, r) => { const m = raio(Math.atan2(w, u)); if (r > m) return; const e = r / m; t.S(x, y, P.agua[e > 0.93 ? 4 : e > 0.84 ? 1 : Math.round(1.6 + manchas(x / 8 + q * 0.2, y / 3, 2) * 1.7 + trama(x, y) * 0.5)], e > 0.93 ? 0.85 : 0.8); });
      for (const [x, y, f] of [[-7, 2, 0], [9, -4, 2]]) { const r = (q + f) % 4; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; t.S(CX + x + Math.cos(a) * (3 + r * 2.4), CY + y + Math.sin(a) * (1.4 + r * 1.1), P.agua[4], 0.95 - r * 0.24); } }
    },
    fonte: (t, q) => {
      piso(t, P.agua, { alfa: 0.5, s: 9, clareia: 0.8, beira: 4 });
      for (const f of [0, 2]) { const r = (q + f) % 4; for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; t.S(CX + Math.cos(a) * (9 + r * 4), CY + 2 + Math.sin(a) * (4.4 + r * 2), P.agua[4], 0.9 - r * 0.2); } }
      t.elipse(CX, CY + 2, 10, 5, (x, y, u, w, r) => t.S(x, y, r > 0.8 ? P.pedra[w < 0 ? 2 : 4] : r > 0.62 ? P.pedra[1] : P.agua[Math.round(2.4 + trama(x, y))]));
      for (const l of [-1, 1]) for (let i = 0; i < 14; i++) { const k = i / 13; t.S(CX + l * k * 7, CY - Math.sin(k * Math.PI * 0.86 + 0.25) * 15 + 1, P.agua[(i + q * 2) % 5 < 2 ? 4 : 3]); }
      for (let j = 0; j < 17; j++) { t.S(CX, CY - j, P.agua[(j + q * 2) % 4 ? 3 : 4]); if (j < 12) t.S(CX + 1, CY - j, P.agua[2]); }
      for (const [x, h, f] of [[-18, 20, 0], [17, 16, 1], [-9, 26, 2], [11, 28, 3]]) { const r = (q + f) % 4; brilho(t, CX + x, CY - r * h / 4, P.gelo); }
    },
    santuario: (t, q) => {
      piso(t, P.luz, { alfa: 0.4, s: 10, clareia: 0.4, beira: 3 });
      for (const [rx, ry, d] of [[23, 11.5, 0], [17, 8.5, 1]]) for (let i = 0; i < 88; i++) { const a = i / 88 * Math.PI * 2; if (d && i % 11 > 7) continue; t.S(CX + Math.cos(a) * rx, CY + Math.sin(a) * ry, P.luz[(i + q * 3) % 12 < 4 ? 4 : 3], 0.95); }
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; t.linha(CX + Math.cos(a) * 18, CY + Math.sin(a) * 9, CX + Math.cos(a) * 21, CY + Math.sin(a) * 10.5, (x, y) => t.S(x, y, P.luz[4])); }
      for (const [x, y, a] of [[-14, 2, 16], [-5, 7, 22], [6, -4, 20], [15, 3, 15]]) for (let j = 0; j < a; j++) t.S(CX + x, CY + y - j, P.luz[3], (1 - j / a) * ((x + q) % 2 ? 0.6 : 0.34));
      estrela(t, CX, CY, 7, P.luz);
    },
    nevoa: (t, q) => { piso(t, P.bruma, { alfa: 0.3, s: 11, beira: 3 }); for (const [x, y, rx, ry, f] of [[-13, -5, 13, 4.5, 0], [12, -6, 13, 4, 2], [-3, 0, 16, 5, 1], [16, 4, 11, 4, 3], [-15, 6, 13, 4.4, 2], [3, 9, 13, 3.6, 0]]) { const dx = [0, 1.4, 2, 1][(q + f) % 4]; t.elipse(CX + x + dx, CY + y - 3, rx, ry, (a, b, u, w, r) => t.S(a, b, P.bruma[w < -0.35 ? 4 : r + trama(a, b) * 0.3 > 0.75 ? 2 : 3], r + trama(a, b) * 0.35 > 0.86 ? 0.28 : 0.58)); } },
    nuvem: (t, q) => {
      piso(t, P.peste, { alfa: 0.5, s: 12, beira: 3 });
      for (const [x, y, r, f] of [[-15, -3, 9, 0], [0, -7, 10, 1], [15, -2, 9, 2], [-8, 5, 9, 3], [8, 5, 10, 0]]) { const m = r + [0, 0.7, 1, 0.5][(q + f) % 4]; t.elipse(CX + x, CY + y - 3, m, m * 0.62, (a, b, u, w, e) => t.S(a, b, P.peste[e > 0.88 ? 1 : w < -0.3 && u < 0.3 ? 4 : e + trama(a, b) * 0.3 > 0.6 ? 2 : 3], e > 0.88 ? 0.6 : 0.68)); }
      for (const [x, y, f] of [[-17, 6, 0], [-4, 2, 2], [9, 8, 1], [19, 1, 3]]) { const s = (q + f) % 4, g = s < 2 ? 2 : 1; t.elipse(CX + x, CY + y - s * 4, g + 0.6, g + 0.6, (a, b, u, w, e) => t.S(a, b, P.verde[e > 0.75 ? 1 : w < 0 ? 4 : 3])); }
    },
    muro: (t, q) => { piso(t, P.gelo, { alfa: 0.7, s: 13, clareia: 0.2, beira: 4 }); sombra(t, 24, 9, 0.25, CX, CY + 3); for (const [x, y, h, w, i] of [[-12, -4, 27, 4.4, -0.1], [2, -5, 36, 5.6, 0.02], [14, -3, 26, 4.4, 0.12], [-20, 2, 17, 3.6, -0.2], [21, 2, 16, 3.6, 0.2], [-6, 4, 25, 5, -0.04], [8, 5, 21, 4.6, 0.08], [-14, 8, 11, 3, -0.12], [1, 9, 12, 3.2, 0]]) cristal(t, CX + x, CY + y, h, w, P.gelo, i); brilho(t, CX + [2, -7, 14, -12][q], CY + [-38, -20, -26, -28][q], P.gelo, 2); },
    espinho: (t) => {
      piso(t, P.espinho, { alfa: 0.45, s: 14, beira: 3 });
      for (const [x0, y0, x1, y1, a] of [[-24, 3, 2, -2, 13], [-10, 9, 18, 6, 15], [-3, -7, 23, 0, 12], [-20, -4, -2, 9, 9]]) {
        const pt = (k) => [CX + x0 + (x1 - x0) * k, CY + y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * a];
        for (let i = 0; i <= 44; i++) { const [x, y] = pt(i / 44); t.S(x, y + 1, P.espinho[0]); t.S(x + 1, y + 1, P.espinho[0]); t.S(x, y, P.espinho[2]); t.S(x, y - 1, P.espinho[1]); }
        for (let i = 1; i < 8; i++) { const [x, y] = pt(i / 8), l = i % 2 ? 1 : -1; t.S(x, y - 2, P.espinho[3]); t.S(x + l, y - 3, P.espinho[4]); t.S(x + l, y - 4, P.espinho[4]); if (i % 3 === 0) t.S(x - l, y + 2, P.espinho[3]); }
      }
    },
    bosque: (t, q) => {
      piso(t, P.mato, { alfa: 0.55, s: 15, beira: 3 });
      for (const [i, [x, y]] of [[-19, -3], [-6, -9], [9, -8], [20, -2], [0, -1], [-13, 4], [12, 4], [-3, 9], [8, 11], [-21, 5]].entries()) for (let f = -3; f <= 3; f++) { const h = 9 - Math.abs(f) * 1.5 + acaso(i, f + 9) * 3, vento = Math.sin(q * Math.PI / 2 + i) * 0.8; for (let j = 0; j <= h; j++) { const k = j / h; t.S(CX + x + f * (0.7 + k * 0.9) + vento * k * k, CY + y - j, P.mato[k > 0.8 ? 4 : k > 0.45 ? 3 : (f + i) % 2 ? 2 : 1]); } }
    },
    mina: (t, q) => {
      sombra(t, 12, 5); const y = CY - 4;
      for (const [a, b] of [[-9, 0], [9, 0], [-6, -6], [6, -6], [0, -9], [-6, 5], [6, 5]]) t.linha(CX + a * 0.6, y + b * 0.6, CX + a, y + b, (u, w, k) => t.S(u, w, P.aco[k > 0.7 ? 4 : 2]));
      t.elipse(CX, y, 7.4, 6.6, (a, b, u, w, r) => t.S(a, b, r > 0.88 ? P.aco[0] : P.aco[Math.max(0, Math.min(3, Math.round(1.6 - u * 1.1 - w * 1.4 + trama(a, b) * 0.6)))]));
      t.elipse(CX, y, 3, 2.6, (a, b, u, w, r) => t.S(a, b, P.fogo[r > 0.8 ? 1 : [2, 3, 4, 3][q]])); if (q === 2) for (const [a, b] of [[-3, -3], [3, -3], [0, -4]]) t.S(CX + a, y + b, P.fogo[3]);
    },
    armadilha: (t) => {
      sombra(t, 17, 7.5); const dentes = (frente) => { for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI + (frente ? 0 : Math.PI), x = CX + Math.cos(a) * 14, y = CY + Math.sin(a) * 6.4; for (let j = 0; j < 3; j++) t.S(x, y + j - 1, P.aco[j === 0 ? 4 : j === 1 ? 2 : 0]); if (i % 7 === 3) for (let j = 1; j < 7; j++) for (let l = -Math.floor((6 - j) / 3); l <= (6 - j) / 3; l++) t.S(x + l + (CX - x) * 0.025 * j, y - 1 - j, P.aco[l < 0 ? 4 : j > 4 ? 4 : 3]); } };
      dentes(false); t.linha(CX - 13, CY, CX + 13, CY, (x, y) => { t.S(x, y, P.aco[2]); t.S(x, y + 1, P.aco[0]); });
      t.elipse(CX, CY, 5, 2.6, (x, y, u, w, r) => t.S(x, y, r > 0.8 ? P.verde[0] : P.verde[w < 0 ? 3 : 2])); dentes(true);
      for (const l of [-1, 1]) for (let i = 0; i < 3; i++) t.elipse(CX + l * (17 + i * 4), CY + 1 + i, 2, 1.4, (x, y, u, w, r) => r > 0.45 && t.S(x, y, P.aco[w < 0 ? 3 : 1]));
    },
    estandarte: (t, q) => {
      piso(t, P.luz, { alfa: 0.26, s: 16, beira: 3 }); aro(t, 20, 9.6, P.luz, q); sombra(t, 7, 3, 0.4, CX, CY + 2);
      for (const [x, y] of [[-3, 2], [2, 3], [0, 1], [4, 1]]) t.elipse(CX + x, CY + y, 2.4, 1.8, (a, b, u, w) => t.S(a, b, P.pedra[w < 0 ? 3 : 1]));
      const topo = CY - 52; for (let y = topo; y <= CY + 1; y++) { t.S(CX - 1, y, P.pau[3]); t.S(CX, y, P.pau[2]); t.S(CX + 1, y, P.pau[0]); if ((y - topo) % 13 === 9) for (const x of [-1, 0, 1]) t.S(CX + x, y, P.luz[x < 0 ? 3 : 1]); }
      for (let i = 0; i <= 26; i++) { // pano ao vento, com barra azul e ponta partida
        const k = i / 26, onda = Math.sin(i * 0.36 - q * Math.PI / 2) * 2.2 * k, luz = Math.cos(i * 0.36 - q * Math.PI / 2), alto = 21, corte = i > 19 ? (i - 19) * 1.1 : 0;
        for (let j = 0; j <= alto; j++) { if (Math.abs(j - alto / 2) < corte) continue; const beira = j === 0 || j === alto || (corte && Math.abs(j - alto / 2) < corte + 1.2), T = i > 16 ? P.azul : P.pano; t.S(CX + 2 + i, topo + 4 + j + onda, beira ? P.luz[luz > 0 ? 3 : 2] : T[Math.max(1, Math.min(4, Math.round(2.9 + luz * 0.9 - (j / alto) * 0.7 + trama(i, j) * 0.5)))]); }
      }
      estrela(t, CX + 10, topo + 14 + Math.sin(3.6 - q * Math.PI / 2) * 0.9, 6, P.luz);
      for (let j = 0; j < 7; j++) { const m = j < 3 ? j : (6 - j) * 0.75; for (let i = -Math.round(m); i <= m; i++) t.S(CX + i, topo - 6 + j, P.luz[i < 0 ? 4 : i ? 1 : 3]); } t.ret(CX - 3, topo + 1, 7, 2, P.luz[2]); t.ret(CX - 3, topo + 1, 7, 1, P.luz[4]);
    },
    // ---------- criaturas ----------
    totemFogo: (t, q) => {
      sombra(t, 14, 6); aro(t, 17, 8, P.fogo, q); const y0 = CY + 3;
      for (const [y, l, a] of [[0, 9, 14], [-14, 8, 13]]) { for (let j = 0; j < a; j++) for (let i = -l; i <= l; i++) { const e = Math.abs(i) === l || j === 0 || j === a - 1; t.S(CX + i, y0 + y - j, e ? P.pau[0] : P.pau[i < -l * 0.4 ? 3 : i < l * 0.45 ? 2 : 1]); if (!e && (j + (i >> 2)) % 5 === 0 && acaso(i, j) > 0.5) t.S(CX + i, y0 + y - j, P.pau[1]); }
        for (const s of [-1, 1]) { t.ret(CX + (s < 0 ? -6 : 3), y0 + y - 9, 4, 3, P.pau[0]); t.ret(CX + (s < 0 ? -5 : 3), y0 + y - 8, 3, 1, P.fogo[q % 2 ? 4 : 3]); t.ret(CX + (s < 0 ? -5 : 3), y0 + y - 7, 3, 1, P.fogo[2]); } t.ret(CX - 4, y0 + y - 4, 9, 2, P.pau[0]); for (const x of [-3, 0, 3]) t.S(CX + x, y0 + y - 4, P.fogo[3]); }
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) t.ret(CX + s * (9 + i) - (s < 0 ? 0 : 0), y0 - 25 - i, 1, 4, P.pau[i % 2 ? 2 : 3]);
      t.elipse(CX, y0 - 28, 8, 2.6, (x, y, u, w, r) => t.S(x, y, P.pedra[r > 0.75 ? 3 : 0])); chama(t, CX - 4, y0 - 27, 11, 2.8, P.fogo, q, 2); chama(t, CX + 4, y0 - 27, 10, 2.6, P.fogo, q, 5); chama(t, CX, y0 - 26, 18, 4.4, P.fogo, q, 1);
    },
    totemGelo: (t, q) => { sombra(t, 14, 6); aro(t, 17, 8, P.gelo, q); for (let j = 0; j < 9; j++) { const l = 10 - Math.floor(j / 3) * 2; for (let i = -l; i <= l; i++) t.S(CX + i, CY + 3 - j, Math.abs(i) === l || j % 3 === 0 ? P.pedra[0] : P.pedra[i < 0 ? 3 : 2]); } const b = [0, 1, 2, 1][q]; cristal(t, CX - 8, CY - 5, 13, 3, P.gelo, -0.25); cristal(t, CX + 8, CY - 5, 13, 3, P.gelo, 0.25); cristal(t, CX, CY - 7 - b, 30, 6, P.gelo); brilho(t, CX - 2, CY - 27 - b, P.gelo, 2); },
    espectro: (t, q) => {
      sombra(t, 11, 4.6, 0.32); aro(t, 16, 7.6, P.peste, q); const b = [0, 1, 2, 1][q], y0 = CY - 5 - b;
      for (let j = 0; j < 38; j++) { const k = j / 38, m = k > 0.62 ? 8 * Math.sqrt(Math.max(0, 1 - Math.pow((k - 0.7) / 0.31, 2))) : 7 + (0.62 - k) * 7, dx = Math.sin(k * 5 + q * Math.PI / 2) * (1 - k) * 2; for (let i = -Math.round(m); i <= m; i++) { const u = i / m; if (j < 7 && Math.sin(i * 1.05 + q) * 3 + 3 > j) continue; t.S(CX + i + dx, y0 - j, Math.abs(u) > 0.9 ? P.peste[0] : P.peste[u < -0.45 ? 3 : u < 0.1 ? 2 : 1], k < 0.25 ? 0.75 : 1); } }
      t.elipse(CX, y0 - 27, 5.2, 5.4, (x, y) => t.S(x, y, 0x0c0414)); for (const s of [-1, 1]) { t.ret(CX + s * 2 - (s < 0 ? 1 : 0), y0 - 28, 2, 2, P.verde[q % 2 ? 4 : 3]); t.linha(CX + s * 8, y0 - 18, CX + s * 14, y0 - 13 + Math.sin(q * Math.PI / 2 + s) * 1.6, (x, y, k) => { t.S(x, y, P.peste[3]); t.S(x, y + 1, P.peste[1]); if (k > 0.8) t.S(x, y - 1, P.peste[4]); }); }
    },
    cria: (t, q) => {
      sombra(t, 13, 5); aro(t, 16, 7.6, P.verde, q); const a = [13, 14, 15, 14][q], l = [13, 12.4, 12, 12.4][q];
      for (let j = 0; j <= a; j++) { const m = l * Math.sqrt(1 - Math.pow(j / a, 2) * 0.96); for (let i = -Math.round(m); i <= m; i++) { const u = i / m; t.S(CX + i, CY + 3 - j, Math.abs(u) > 0.92 || j === a ? P.peste[0] : P.peste[Math.max(1, Math.min(4, Math.round(1.7 - u * 0.9 + j / a * 1.4 + trama(i, j) * 0.6)))]); } }
      for (const [x, y, r] of [[-7, -2, 2], [6, -6, 1.8], [2, 1, 1.6], [-2, -9, 1.6]]) t.elipse(CX + x, CY + y, r, r, (u, w, _a, b) => t.S(u, w, P.verde[b < 0 ? 4 : 2])); for (const x of [-4, 3]) { t.ret(CX + x, CY - 6, 3, 3, P.verde[4]); t.S(CX + x + 1, CY - 5, 0x10041a); t.S(CX + x + 1, CY - 4, 0x10041a); }
      for (let i = -3; i <= 3; i++) t.S(CX + i, CY - 1 + (i % 2 ? 1 : 0), 0x10041a);
    },
    olho: (t, q) => {
      sombra(t, 11, 4.6, 0.3); aro(t, 16, 7.6, P.peste, q); const y0 = CY - 24 - [0, 1, 2, 1][q];
      for (const x of [-7, -3, 1, 5, 8]) for (let j = 0; j < 13 - Math.abs(x) * 0.5; j++) { const k = CX + x + Math.sin(j * 0.6 + q * Math.PI / 2 + x) * 1.4; t.S(k, y0 + 7 + j, P.peste[2]); t.S(k + 1, y0 + 7 + j, P.peste[0]); }
      t.elipse(CX, y0, 13, 11.4, (x, y, u, w, r) => t.S(x, y, r > 0.92 ? P.peste[0] : r > 0.74 ? P.peste[w < -0.2 ? 3 : 1] : Math.abs(w) > 0.58 ? P.peste[w < 0 ? 2 : 1] : 0xf4ecff)); t.elipse(CX, y0, 5.4, 6, (x, y, u, w, r) => t.S(x, y, r > 0.8 ? P.verde[1] : P.verde[w < 0 ? 3 : 2])); t.ret(CX - 1, y0 - 4, 2, 9, 0x0c0414); t.ret(CX - 4, y0 - 4, 2, 2, 0xffffff);
      for (const [x, y] of [[-10, -9], [0, -13], [10, -9]]) t.linha(CX + x * 0.8, y0 + y * 0.8, CX + x * 1.2, y0 + y * 1.2, (a, b, k) => t.S(a, b, P.peste[k > 0.6 ? 4 : 3]));
    },
    sentinela: (t, q) => {
      sombra(t, 15, 6.4); aro(t, 18, 8.4, P.fogo, q); const y0 = CY + 3, T = P.aco;
      for (const s of [-1, 1]) t.ret(CX + (s < 0 ? -7 : 2), y0 - 9, 6, 10, T[1]), t.ret(CX + (s < 0 ? -7 : 2), y0 - 9, 2, 10, T[2]), t.ret(CX + (s < 0 ? -8 : 2), y0, 7, 2, T[0]);
      for (let j = 0; j < 19; j++) { const m = 7 + j * 0.24; for (let i = -Math.round(m); i <= m; i++) t.S(CX + i, y0 - 9 - j, Math.abs(i) >= m - 0.8 ? T[0] : T[i < -m * 0.4 ? 3 : i < m * 0.3 ? 2 : 1]); }
      for (const s of [-1, 1]) t.elipse(CX + s * 11, y0 - 26, 5.4, 4.6, (x, y, u, w, r) => t.S(x, y, r > 0.86 ? T[0] : T[w < -0.2 ? 4 : w < 0.4 ? 2 : 1])), t.ret(CX + s * 11 - 2, y0 - 22, 5, 12, T[0]), t.ret(CX + s * 11 - 1, y0 - 22, 3, 11, T[1]), t.ret(CX + s * 11 - 1, y0 - 22, 1, 11, T[3]);
      t.elipse(CX, y0 - 18, 4, 4, (x, y, u, w, r) => t.S(x, y, r > 0.8 ? T[0] : P.fogo[r > 0.5 ? 2 : q % 2 ? 4 : 3])); for (let j = 0; j < 12; j++) { const m = j > 8 ? 12 - j + 2 : 5.4; for (let i = -Math.round(m); i <= m; i++) t.S(CX + i, y0 - 28 - j, Math.abs(i) >= m - 0.6 ? T[0] : T[i < -1 ? 3 : i < 3 ? 2 : 1]); }
      t.ret(CX - 4, y0 - 34, 9, 2, 0x0c0808); t.ret(CX - 3, y0 - 34, 2, 1, P.fogo[4]); t.ret(CX + 2, y0 - 34, 2, 1, P.fogo[4]); t.ret(CX, y0 - 34, 1, 5, 0x0c0808); chama(t, CX, y0 - 39, 12, 3.2, P.fogo, q, 1);
    },
  };
  const PARADO = { espinho: 1, armadilha: 1 }; // sem animação: um quadro só
  const CRIATURA = [[/olho/i, 'olho'], [/cria/i, 'cria'], [/sentinela/i, 'sentinela'], [/espectro/i, 'espectro']];
  const criatura = (i) => (CRIATURA.find(([r]) => r.test(i.nome || '')) || [0, i.cor === 'rubro' ? 'totemFogo' : i.cor === 'violeta' ? 'espectro' : 'totemGelo'])[1];
  const ORDEM = ['agua', 'bosque', 'espinho', 'poca', 'gelo', 'fonte', 'santuario', 'nevoa', 'nuvem', 'fogoFatuo', 'muro', 'chamas'];
  // o que aparece numa casa, do fundo para a frente; armadilha e mina só para o lado que armou
  function tipos(c) {
    const l = ORDEM.filter((k) => c[k]);
    for (const k of ['armadilha', 'mina']) if (c[k]?.lado === 'jogador') l.push(k);
    if (c.estandarte) l.push('estandarte'); if (c.invocacao) l.push(criatura(c.invocacao));
    return l;
  }
  function pinta(tipo, q) { const t = tela(); D[tipo](t, q); return t.d; }
  function textura(cena, tipo, q) {
    const nome = `chao_${tipo}_${PARADO[tipo] ? 0 : q}`;
    if (!cena.textures.exists(nome)) { const tx = cena.textures.createCanvas(nome, W, H), x = tx.getContext(), im = x.createImageData(W, H); im.data.set(pinta(tipo, PARADO[tipo] ? 0 : q)); x.putImageData(im, 0, 0); tx.refresh(); }
    return nome;
  }
  // põe na tela o que a luta tem agora no chão e tira o que acabou; quem já estava continua sem piscar
  function mostrar(cena, chao) {
    const vis = cena.chaoVis, vivos = new Set();
    for (const [k, c] of Object.entries(chao || {})) {
      const l = tipos(c); if (!l.length) continue;
      const [x, y] = k.split(',').map(Number), p = cena.tela(x, y);
      l.forEach((tipo, i) => {
        const id = k + ':' + tipo; vivos.add(id);
        let o = vis.get(id);
        if (!o?.scene) {
          o = cena.add.image(p.x, p.y, textura(cena, tipo, 0)).setOrigin(CX / W, CY / H).setDepth(-9500 + y * 0.1 + i * 0.01).setAlpha(0);
          o.tipoChao = tipo; o.passoChao = (x * 3 + y * 5) % QUADROS; vis.set(id, o);
          cena.tweens.add({ targets: o, alpha: 1, duration: 180 });
        } else o.setPosition(p.x, p.y);
      });
    }
    for (const [id, o] of vis) if (!vivos.has(id)) { vis.delete(id); if (o.scene) cena.tweens.add({ targets: o, alpha: 0, duration: 200, onComplete: () => o.destroy() }); }
    if (vis.size && !cena.chaoRelogio) { let n = 0; cena.chaoRelogio = cena.time.addEvent({ delay: 170, loop: true, callback: () => { n++; for (const o of vis.values()) if (o.scene && !PARADO[o.tipoChao]) o.setTexture(textura(cena, o.tipoChao, (n + o.passoChao) % QUADROS)); } }); }
  }
  return { W, H, CX, CY, QUADROS, TIPOS: Object.keys(D), tipos, criatura, pinta, textura, mostrar };
})();
if (typeof module !== 'undefined') module.exports = CHAO;
