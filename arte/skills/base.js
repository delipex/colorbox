// KROMATIKE: base das imagens de skill no estilo aprovado (48x48, paleta de 5 tons, contorno escuro, moldura por tipo).
const { Img, mix, salvar } = require('../pixel-util');
const N = 48, PRETO = '#0c0a10', TAU = Math.PI * 2;
const PAL = {
  neutra:  ['#2a2830', '#5d5a62', '#98949a', '#d3cfc9', '#ffffff'],
  rubro:   ['#3d0a12', '#8a1420', '#cf2b2b', '#ff6a4a', '#ffd9b8'],
  aureo:   ['#4a2d0a', '#a86a14', '#e8b02e', '#ffe070', '#fffbe0'],
  anil:    ['#0c1f4a', '#1d4fa0', '#3d8fdc', '#8fd4ff', '#f2fcff'],
  violeta: ['#1a0a30', '#43207a', '#7c3fc4', '#c084ff', '#f4e2ff'],
  // tons próprios das subclasses
  aco:     ['#1a2430', '#3c5468', '#7590a4', '#b9d0dc', '#f6fdff'],
  veneno:  ['#0f2a12', '#23602a', '#4aa83a', '#9be85a', '#f0ffc8'],
  raio:    ['#10203a', '#2a5a7a', '#4fb8c8', '#b6f4e8', '#fffde0'],
  osso:    ['#1c1430', '#3d3058', '#7d6c98', '#c9bcd4', '#fbf4ff'],
};
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const dit = (x, y) => (BAYER[y & 3][x & 3] + 0.5) / 16 - 0.5;
const semente = (s) => () => ((s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296);

// tela de desenho de um ícone; luz = centro do brilho do fundo
function cena(cor, luz = [27, 20], raio = 34) {
  const P = PAL[cor], im = new Img(N, N), neutra = cor === 'neutra';
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.hypot(x - luz[0], y - luz[1]) / raio, q = Math.round(Math.max(0, 1 - d + dit(x, y) * 0.16) * 5) / 5;
    im.set(x, y, mix('#121016', neutra ? '#3b3841' : P[1], q * (neutra ? 0.8 : 0.62)));
  }
  const c = { im, P, cor, R: semente(77), tom: (t, x, y, f = 0.9) => P[Math.max(0, Math.min(4, Math.round(t + dit(x, y) * f)))] };
  c.cam = () => new Img(N, N);
  // pinta cada pixel em que fn devolve uma cor
  c.pinta = (l, fn) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = fn(x + 0.5, y + 0.5, x, y); if (k) l.set(x, y, k); } return l; };
  c.disco = (l, cx, cy, r, f) => c.pinta(l, (u, w, x, y) => Math.hypot(u - cx, w - cy) <= r ? (typeof f === 'function' ? f(x, y, (u - cx) / r, (w - cy) / r) : f) : null);
  c.linha = (l, x0, y0, x1, y1, k) => { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)); for (let i = 0; i <= n; i++) l.set(Math.floor(x0 + (x1 - x0) * i / n), Math.floor(y0 + (y1 - y0) * i / n), k); };
  // membro: cápsula que afina de r0 para r1; f(t, w, x, y) com w de -1 (cima) a 1 (baixo)
  c.membro = (l, x0, y0, x1, y1, r0, r1, f) => {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, vira = dx < 0 ? -1 : 1;
    return c.pinta(l, (u, w, x, y) => {
      const t = Math.max(0, Math.min(1, ((u - x0) * dx + (w - y0) * dy) / (L * L))), r = r0 + (r1 - r0) * t;
      if (Math.hypot(u - x0 - dx * t, w - y0 - dy * t) > r) return null;
      const s = vira * ((w - y0) * dx - (u - x0) * dy) / L / Math.max(0.5, r);
      return typeof f === 'function' ? f(t, s, x, y) : f;
    });
  };
  c.poli = (l, pts, f) => c.pinta(l, (u, w, x, y) => {
    let d = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [e, g] = pts[j]; if ((b > w) !== (g > w) && u < (e - a) * (w - b) / (g - b) + a) d = !d; }
    return d ? (typeof f === 'function' ? f(x, y) : f) : null;
  });
  c.gota = (l, x, y, h, gelo) => {
    for (let i = 0; i < h; i++) { l.set(x, y + i, P[2]); if (gelo ? i < h - 3 : i > h - 5) { l.set(x - 1, y + i, gelo ? P[3] : P[1]); l.set(x + 1, y + i, gelo ? P[1] : P[2]); } }
    l.set(x, y + h, gelo ? P[3] : P[1]); l.set(x, y + Math.max(0, h - 2), P[4]);
  };
  c.brilho = (l, x, y, g = 1) => { l.set(x, y, P[4]); for (let i = 1; i <= g; i++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) l.set(x + a * i, y + b * i, i === g ? P[2] : P[3]); };
  // espada da Lâmina: px,py = punho; ang em radianos (0 = direita, positivo = para cima)
  c.espada = ({ px, py, ang, esc = 1, luva = true, sombra = false, sangue = false, lamina = null }) => {
    const esp = new Img(N, N), ux = Math.cos(ang), uy = -Math.sin(ang), n = cor === 'neutra';
    const metal = lamina ? lamina.slice(1) : n ? ['#4a4852', '#8f8d98', '#d9d8de', '#ffffff'] : [mix('#3a3844', P[1], 0.45), mix('#8f8d98', P[2], 0.35), mix('#dcdbe2', P[4], 0.4), '#ffffff'];
    const lado = ux < 0 ? -1 : 1;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = (x + 0.5 - px) / esc, dy = (y + 0.5 - py) / esc, l = dx * ux + dy * uy, w = (-dx * uy + dy * ux) * lado;
      const larg = l > 24.5 ? 3.1 * (32 - l) / 7.5 : 3.1;
      if (l > 6 && l < 32 && Math.abs(w) <= larg) esp.set(x, y, w < -larg + 1.3 ? metal[3] : w < -0.1 ? metal[2] : w < 1.0 ? metal[1] : metal[0]);
      if (l > 3.4 && l < 6.6 && Math.abs(w) <= 6.2) esp.set(x, y, l > 5.4 ? '#f0cf7a' : w > 2 ? '#7a5420' : '#c08a34');
      if (l > -7.5 && l <= 3.4 && Math.abs(w) <= 1.8) esp.set(x, y, Math.floor(l) % 2 ? '#3a2430' : '#5c3a44');
      if (Math.hypot(l + 8.2, w) < 2.4) esp.set(x, y, w < 0 ? P[3] : P[2]);
      if (!luva) continue;
      const g = Math.hypot((l + 1.2) / 4.6, (w - 0.2) / 4.3);
      if (g < 1) { const dedo = Math.abs(((l + 5.4) % 2.6) - 0.2) < 0.55 && w < 1.8; esp.set(x, y, dedo ? '#1e1822' : w < -1.6 ? '#8a6a5a' : w < 1.4 ? '#5e4440' : '#3a2a2e'); }
      const br = Math.abs(l + 1.5 + (w - 3) * 0.55);
      if (luva !== 'mao' && w > 3 && w < 13 && br < 3.4) esp.set(x, y, w < 5 ? '#c08a34' : br > 2.2 ? '#2a2230' : '#443648');
    }
    if (sangue) for (const l of [11, 16, 21, 26]) for (let k = 0; k < 3; k++) esp.set(px + (ux * l - uy * (0.6 + k)) * esc, py + (uy * l + ux * (0.6 + k)) * esc, k ? P[1] : P[2]);
    if (sombra) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (esp.get(x, y)) { const w = -(x + 0.5 - px) * uy + (y + 0.5 - py) * ux; esp.set(x, y, w < -1.6 ? P[3] : w < 0.6 ? P[2] : P[1]); }
    return esp;
  };
  // cola uma camada no ícone com contorno escuro
  c.junta = (l, contorno = true) => {
    if (contorno) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!l.get(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => l.get(x + a, y + b))) im.set(x, y, PRETO);
    im.blit(l, 0, 0);
  };
  // moldura diz o tipo: 'base' simples, 'sub' dupla, 'supremo' de cristal
  c.moldura = (tipo) => {
    const b1 = neutra ? '#a19c93' : P[3], b2 = neutra ? '#5b5750' : P[1];
    const anel = (o, a, b) => { for (let i = o; i < N - o; i++) { im.set(i, o, a); im.set(o, i, a); im.set(i, N - 1 - o, b); im.set(N - 1 - o, i, b); } };
    for (let i = 0; i < N; i++) for (const [x, y, k] of [[i, 0, 0], [i, N - 1, 0], [0, i, 0], [N - 1, i, 0], [i, 1, 1], [1, i, 1], [i, N - 2, 2], [N - 2, i, 2]]) if (k === 0 || (i > 0 && i < N - 1)) im.set(x, y, k === 0 ? PRETO : k === 1 ? b1 : b2);
    if (tipo === 'sub') { anel(2, PRETO, PRETO); anel(3, '#e8c878', '#8a6428'); for (const [x, y] of [[3, 3], [N - 5, 3], [3, N - 5], [N - 5, N - 5]]) for (let a = -1; a < 3; a++) for (let b = -1; b < 3; b++) im.set(x + a, y + b, a < 0 || b < 0 || a > 1 || b > 1 ? PRETO : a + b === 0 ? '#fff0c0' : '#d8a848'); }
    if (tipo === 'supremo') {
      anel(2, P[4], P[2]); anel(3, PRETO, PRETO);
      const gema = (cx, cy, r) => { for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) { const d = Math.abs(x) + Math.abs(y); if (d <= r + 1) im.set(cx + x, cy + y, d === r + 1 ? PRETO : x + y < -1 && x <= 0 ? P[4] : x <= 0 ? P[3] : y < 0 ? P[2] : P[1]); } };
      for (const [x, y] of [[5, 5], [42, 5], [5, 42], [42, 42]]) gema(x, y, 4);
      for (const [x, y] of [[24, 2], [24, 45], [2, 24], [45, 24]]) gema(x, y, 2);
    }
    return im;
  };
  return c;
}
module.exports = { N, PRETO, TAU, PAL, dit, semente, cena, mix, salvar, Img };
