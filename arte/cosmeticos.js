// KROMATIKE: desenha os cosméticos dos chefões de raid (mascotes e marcas de chão) em arte/cosmeticos/. Uso: node arte/cosmeticos.js
const path = require('path'), B = require('../src/boneco'), { Img, salvar, mix } = require('./pixel-util'), { MASCOTES } = require('./chefoes');
const PASTA = path.join(__dirname, 'cosmeticos'), v = B.FORMAS.v, dados = {};

for (const [id, m] of Object.entries(MASCOTES)) {
  const dim = { W: 90, H: 90, CY: 70, ESC: 0.52, alvo: v(0, 0, 0), sombra: m.sombra, refino: true, semSombra: true }, img = B.espelhar(B.render(m.f(), Math.PI / 4, dim));
  let x0 = 99, y0 = 99, x1 = 0, y1 = 0; img.px.forEach((p, i) => { if (p) { const x = i % 90, y = Math.floor(i / 90); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } });
  const w = x1 - x0 + 1, h = y1 - y0 + 1, out = new Img(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = img.px[(y + y0) * 90 + x + x0]; if (p) out.p[y * w + x] = p; }
  salvar(out, 1, id, PASTA); dados[id] = { ox: +((45 - x0) / w).toFixed(4), oy: +((70 - y0) / h).toFixed(4), w, h };
}

// Marca de chão: 12 quadros de 116 x 58 em tira. Só linhas e pontos acesos; o chão continua aparecendo.
const W = 116, H = 58, N = 12, TAU = Math.PI * 2;
const CORES = { solaria: ['#ffcf4a', '#fff3b8', '#c47a1e'], mare: ['#57c8f5', '#e2fbff', '#2472b0'], vesperia: ['#b46cff', '#f0d8ff', '#6a2fa8'], brasa: ['#ff7a2c', '#ffe08a', '#b0301a'] };
// devolve 0 (nada) a 1 (aceso); r = distância do centro (1 = borda), a = ângulo, g = giro de 0 a 1
const perto = (x, alvo, e) => Math.max(0, 1 - Math.abs(x - alvo) / e), vai = (a, n) => { const k = a / TAU * n; return Math.abs(k - Math.round(k)) * TAU / n; };
const FORMAS = {
  solaria: (r, a, g) => { const b = a + g * TAU / 12; let k = Math.max(perto(r, 0.95, 0.045), perto(r, 0.62, 0.035) * 0.8); if (r > 0.62 && r < 0.95) { const larg = 0.16 * (0.95 - r) / 0.33; if (vai(b, 12) < larg) k = 0.85; } if (r > 0.4 && r < 0.56 && vai(a - g * TAU / 24, 24) * r < 0.02) k = 0.6; const p = ((a + g * TAU) % TAU + TAU) % TAU; if (r < 0.6 && p < 0.55) k = Math.max(k, 0.55 * (1 - p / 0.55)); return k; },
  mare: (r, a, g) => { let k = perto(r, 0.95 + 0.02 * Math.sin(a * 7 + g * TAU), 0.045) * 0.9; const e = ((a / TAU * 4 + Math.log(r + 0.12) * 1.5 + g) % 1 + 1) % 1; if (r < 0.92 && r > 0.2) k = Math.max(k, e < 0.13 ? 1 - r * 0.25 : e < 0.24 ? 0.5 : 0); return k; },
  vesperia: (r, a, g) => { let k = Math.max(perto(r, 0.95, 0.04), perto(r, 0.78, 0.028) * 0.7); const b = a - g * TAU / 7; if (r < 0.79) for (let i = 0; i < 7; i++) k = Math.max(k, perto(r * Math.cos(b - i * TAU / 7), 0.78 * Math.cos(TAU / 7), 0.026) * 0.9); if (Math.hypot(r - 0.865, vai(b, 7) * 0.865) < 0.06) k = 1; if (r < 0.1) k = 0.9; return k; },
  brasa: (r, a, g) => { let k = 0; for (let i = 0; i < 7; i++) { const base = i / 7 * TAU + 0.3, on = 0.16 * Math.sin(r * 9 + i * 2.1) + 0.07 * Math.sin(r * 23 + i), d = Math.abs(((a - base - on + Math.PI) % TAU + TAU) % TAU - Math.PI) * r, fim = 0.72 + 0.26 * ((i * 37 % 10) / 10); if (r > 0.16 && r < fim) k = Math.max(k, d < 0.05 * (1.15 - r) ? 1 : d < 0.085 * (1.15 - r) ? 0.55 : 0); } const s = Math.sin(a * 5 + 1) * 0.05 + Math.sin(a * 11) * 0.03; k = Math.max(k, perto(r, 0.5 + s, 0.03) * 0.9); return k * (0.72 + 0.28 * Math.sin(g * TAU + r * 7)); },
};
for (const [id, f] of Object.entries(FORMAS)) {
  const out = new Img(W * N, H), [cor, clara, esc] = CORES[id];
  for (let q = 0; q < N; q++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = (x + 0.5 - W / 2) / (W / 2), Y = (y + 0.5 - H / 2) / (H / 2), r = Math.hypot(X, Y); if (r > 1) continue;
    const k = f(r, Math.atan2(Y, X), q / N); if (k < 0.12) { if (r < 0.95) out.p[y * W * N + q * W + x] = [...rgb(esc), 26]; continue; }
    out.p[y * W * N + q * W + x] = [...rgb(k > 0.86 ? clara : k > 0.45 ? cor : mix(cor, esc, 0.5)), Math.round(110 + 135 * k)];
  }
  salvar(out, 1, 'aura_' + id, PASTA);
}
function rgb(c) { return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); }
console.log('const ARTE_MASCOTES = ' + JSON.stringify(dados) + ';');
