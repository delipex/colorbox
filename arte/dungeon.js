// KROMATIKE: piso e paredes das dungeons, em pixel. O piso é um desenho contínuo (sem hexágono aparecendo) e as paredes são de blocos.
// Uso: node arte/dungeon.js [tema...]  → arte/dungeon/piso_<tema>.png, parede_<tema>.png e selo.png
const fs = require('fs'), path = require('path');
const { Img } = require('./pixel-util');
const { salvarPaleta } = require('./paleta');
const PASTA = path.join(__dirname, 'dungeon');
const LW = 512, LH = 432, TW = 64, TH = 36, H = 34;
const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => a.map((c, i) => c + (b[i] - c) * t);
const m = (a, n) => ((a % n) + n) % n;
const r2 = (x, y, s = 0) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s + 1, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
// ruído que emenda nas bordas: nx e ny são quantas células cabem no desenho
const ruido = (x, y, nx, ny, s) => { x = x / LW * nx; y = y / LH * ny; const X = Math.floor(x), Y = Math.floor(y), f = (t) => t * t * (3 - 2 * t), u = f(x - X), w = f(y - Y), g = (a, b) => r2(m(a, nx), m(b, ny), s); return (g(X, Y) * (1 - u) + g(X + 1, Y) * u) * (1 - w) + (g(X, Y + 1) * (1 - u) + g(X + 1, Y + 1) * u) * w; };
const TEMAS = {
  cripta: { pedra: ['#55525f', '#4d4a57', '#5e5b69', '#484552', '#585564'], junta: '#2b2934', luz: '#7b788a', po: '#5a6450', brilho: null, face: ['#6a6778', '#4c4958'], topo: '#7a7788', fundo: '#24222c' },
  brasa: { pedra: ['#574740', '#4d3f39', '#614f47', '#463833', '#5a4a42'], junta: '#271c19', luz: '#826a5e', po: '#33292a', brilho: '#f07a32', face: ['#76594c', '#543e36'], topo: '#8a6a5a', fundo: '#251a18' },
  mar: { pedra: ['#5c7890', '#526c84', '#66839c', '#4a637a', '#5f7c94'], junta: '#2a3f54', luz: '#93b2c8', po: '#c4d8e6', brilho: null, face: ['#6e90ac', '#4c6a86'], topo: '#a4c0d4', fundo: '#1c2c3e' },
  sol: { pedra: ['#b7a27a', '#ab966e', '#c2ae86', '#a08b64', '#b9a57d'], junta: '#6e5a3a', luz: '#dccaa2', po: '#d0b06c', brilho: null, face: ['#c8b080', '#9a8258'], topo: '#dcc898', fundo: '#4a3a22' },
  vesp: { pedra: ['#504863', '#473f59', '#5a516e', '#403850', '#534b67'], junta: '#231d30', luz: '#786c94', po: '#3c5048', brilho: '#a878f0', face: ['#66587e', '#483c5c'], topo: '#7c6c96', fundo: '#1e1829' },
};
function piso(nome, P) {
  const C = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, Array.isArray(v) ? v.map(hx) : v && hx(v)])), img = new Img(LW + TW, LH + TH);
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    const X = x % LW, Y = y % LH, torto = Math.round((ruido(X, Y, 14, 12, 1) - 0.5) * 5), fil = Math.floor(m(Y + torto, LH) / 18), v_ = m(Y + torto, LH) - fil * 18;
    // lajes de larguras diferentes: cada fileira tem 16 marcas, algumas somem e duas lajes viram uma
    const des = Math.floor(r2(fil, 3, 2) * 32), xx = m(X + des + Math.round((ruido(X, Y, 20, 16, 4) - 0.5) * 3), LW); let col = Math.floor(xx / 32), u = xx - col * 32;
    if (r2(col, fil, 5) > 0.58 && r2(m(col - 1, 16), fil, 5) <= 0.58) { col = m(col - 1, 16); u += 32; }
    const larg = r2(m(col + 1, 16), fil, 5) > 0.58 && r2(col, fil, 5) <= 0.58 ? 64 : 32;
    const junta = u < 1.5 || v_ < 1.5, tom = C.pedra[Math.floor(r2(col, fil, 6) * 5)], jeito = r2(col, fil, 7);
    let c = junta ? C.junta : tom;
    if (!junta) {
      if (v_ < 3 || u < 2.6) c = mix(c, C.luz, 0.42); else if (v_ > 16.4 || u > larg - 1.6) c = mix(c, C.junta, 0.42);
      if (jeito > 0.9) c = mix(c, C.junta, 0.34); // laje afundada
      if (jeito < 0.13) { const f = 4 + v_ * 0.9 + Math.sin(v_ * 1.1 + col) * 2.4 + larg * 0.2; if (Math.abs(u - f) < 0.8) c = C.junta; else if (Math.abs(u - f - 1.3) < 0.6) c = mix(c, C.luz, 0.3); } // rachada
      const g = r2(X, Y, 8); if (g > 0.965) c = mix(c, C.junta, 0.4); else if (g < 0.03) c = mix(c, C.luz, 0.3);
    }
    // pó, musgo, geada ou areia que se junta em cantos e cobre as juntas
    const po = ruido(X, Y, 9, 8, 9) * 0.66 + ruido(X, Y, 40, 34, 10) * 0.34; if (po > 0.6) c = mix(c, C.po, Math.min(0.72, (po - 0.6) * 5) * (r2(X >> 1, Y >> 1, 11) > 0.35 ? 1 : 0.45));
    if (C.brilho && junta && ruido(X, Y, 7, 7, 12) > 0.66) c = mix(C.brilho, C.junta, 0.2);
    // luz desigual, em manchas largas
    c = mix(c, C.fundo, Math.max(0, ruido(X, Y, 5, 5, 13) - 0.42) * 0.62);
    img.p[y * img.w + x] = [...c.map(Math.round), 255];
  }
  salvarPaleta(img, path.join(PASTA, 'piso_' + nome + '.png'), 64);
}
// folha de 10 blocos: 0 a 3 na beira das salas; 4 e 5 no miolo da rocha (escuros, para a sala se destacar);
// 6 a 37 são muretas baixas para a parede da frente, que não pode esconder o chão nem quem está atrás.
// O número diz de que lado há chão: +1 noroeste, +2 nordeste, +4 oeste, +8 leste, +16 embaixo
const BAIXA = 7;
function parede(nome, P) {
  const C = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, Array.isArray(v) ? v.map(hx) : v && hx(v)])), ALT = TH + H + 1, img = new Img(64 * 38, ALT);
  for (let b = 6; b < 38; b++) for (let y = 0; y < ALT; y++) for (let x = 0; x < 64; x++) {
    const q = b - 6, ex = x < 32 ? x : 63 - x, k = Math.abs(x + 0.5 - 32) / 32, ini = H - BAIXA + k * 9, fim = H - BAIXA + 36 - k * 9, n = r2(x >> 1, y >> 1, 60 + b); let c = null;
    if (y >= ini && y < fim) {
      c = mix(C.fundo, C.topo, 0.05 + (n > 0.93 ? 0.08 : 0));
      // fiada de pedra em toda beira que dá para o chão; d = distância até a beira mais próxima
      const cima = q & (x < 32 ? 1 : 2) ? y - ini : 99, lado = q & (x < 32 ? 4 : 8) ? ex : 99, baixo = q & 16 ? fim - y : 99, d = Math.min(cima, lado * 1.15, baixo);
      if (d < 1.5) c = C.luz; else if (d < 6) { const p = lado * 1.15 < Math.min(cima, baixo) ? y : x; c = p % 11 < 1 ? C.junta : mix(C.topo, C.fundo, 0.22 + r2(Math.floor(p / 11), b & 3, 61) * 0.2); } else if (d < 7.2) c = C.junta; else if (d < 12) c = mix(c, C.junta, 0.3);
    } else if (y >= fim && y < fim + BAIXA) c = q & 16 ? mix(x < 32 ? C.face[0] : C.face[1], C.fundo, 0.2 + (y - fim) / BAIXA * 0.4) : mix(C.fundo, C.topo, 0.05);
    img.p[y * img.w + b * 64 + x] = c ? [...c.map(Math.round), 255] : [0, 0, 0, 0];
  }
  for (let b = 0; b < 6; b++) for (let y = 0; y < ALT; y++) for (let x = 0; x < 64; x++) {
    const k = Math.abs(x + 0.5 - 32) / 32, topoC = k * 9, topoB = 36 - k * 9; let c = null;
    if (y >= topoC && y < topoB) {
      const n = r2(x >> 1, y >> 1, 20 + b);
      if (b > 3) c = mix(C.fundo, C.topo, 0.05 + (n > 0.93 ? 0.08 : 0) + (b === 5 && Math.hypot(x - 28, (y - 18) * 2) < 11 && n > 0.4 ? 0.06 : 0));
      else {
        c = mix(C.topo, C.fundo, 0.46 + (n - 0.5) * 0.12); const f = topoB - y;
        if (f < 1.4) c = mix(C.topo, C.luz, 0.5); else if (f < 6) c = mix(C.topo, C.fundo, 0.08 + (Math.floor((x + b * 7) / 16) & 1) * 0.08); else if (f < 7) c = C.junta; // fiada da beira
        if (f >= 7 && (Math.abs(x - 20 - b * 9 - (y - 12) * 0.7) < 0.8 && y < 20)) c = C.junta;
      }
    } else if (y >= topoB && y < topoB + H) {
      const esq = x < 32, vv = y - topoB, fil = Math.floor(vv / 8.5), w = vv - fil * 8.5, uu = x + (fil & 1 ? 8 : 0), col = Math.floor(uu / 16), u = uu - col * 16, base = esq ? C.face[0] : C.face[1];
      c = mix(base, C.fundo, r2(m(col, 4), fil, 30 + b) * 0.26);
      if (w < 1.1 || u < 1) c = mix(C.junta, C.fundo, 0.3); else if (w < 2.1) c = mix(c, C.luz, 0.34);
      if (vv < 4) c = vv < 1 ? C.luz : vv > 3 ? C.junta : mix(base, C.luz, 0.4); // pedra de remate
      if (r2(x, y, 40 + b) > 0.96) c = mix(c, C.junta, 0.5);
      if (b === 1 && Math.abs(x - 16 - Math.sin(vv * 0.5) * 3 - vv * 0.2) < 0.9 && vv > 6) c = C.brilho && vv > 12 ? C.brilho : C.junta;
      if (b === 2 && vv > 5 && vv < 7 + 15 * Math.abs(Math.sin(x * 0.42)) * r2(x >> 2, 1, 50)) c = mix(C.po, base, 0.2); // musgo ou gelo escorrido
      if (b === 3 && fil === 2 && col === (esq ? 1 : 3)) c = C.brilho ? mix(C.brilho, C.junta, w < 2 || u < 2 ? 0.7 : 0.15) : mix(C.junta, C.fundo, 0.5); // bloco que falta
      c = mix(c, C.fundo, Math.max(0, vv - 18) / H * 0.75);
      if (x === 31 || x === 32) c = mix(c, C.luz, 0.22);
      if (b > 3) c = mix(C.fundo, C.topo, 0.05); // miolo da rocha: sem face, senão vira linha clara
    }
    img.p[y * img.w + b * 64 + x] = c ? [...c.map(Math.round), 255] : [0, 0, 0, 0];
  }
  salvarPaleta(img, path.join(PASTA, 'parede_' + nome + '.png'), 64);
}
// selo no chão da sala do chefe: círculos, raios e runas, em branco (o jogo pinta na cor da dungeon)
function selo() {
  const W = 420, A = 232, img = new Img(W, A);
  for (let y = 0; y < A; y++) for (let x = 0; x < W; x++) {
    const X = (x >> 1) * 2 - W / 2, Y = ((y >> 1) * 2 - A / 2) * W / A, r = Math.hypot(X, Y), a = Math.atan2(Y, X), s = (n) => { const k = Math.PI * 2 / n; return ((a % k) + k) % k; };
    let on = Math.abs(r - 202) < 4 || Math.abs(r - 160) < 3 || Math.abs(r - 66) < 3;
    if (r > 168 && r < 194) { const k = Math.floor((a + Math.PI) / (Math.PI / 12)), u = s(24) * 180, w = (r - 168) / 26; on = on || (u > 14 && u < 34 && ((Math.floor(u / 5) * 7 + Math.floor(w * 4) * 3 + k * 5) % 5 < 2)); }
    // estrela de seis pontas
    for (let i = 0; i < 6; i++) { const t0 = i * Math.PI / 3, t1 = t0 + Math.PI * 2 / 3, ax = Math.cos(t0) * 158, ay = Math.sin(t0) * 158, bx = Math.cos(t1) * 158 - ax, by = Math.sin(t1) * 158 - ay, q = Math.max(0, Math.min(1, ((X - ax) * bx + (Y - ay) * by) / (bx * bx + by * by))); if (Math.hypot(X - ax - bx * q, Y - ay - by * q) < 2.6) on = true; }
    if (on && r2(x >> 1, y >> 1, 60) > 0.16 + 0.3 * r2(x >> 5, y >> 4, 61)) img.p[y * W + x] = [255, 255, 255, 255]; else img.p[y * W + x] = [0, 0, 0, 0];
  }
  salvarPaleta(img, path.join(PASTA, 'selo.png'), 2);
}
if (require.main === module) {
  if (!fs.existsSync(PASTA)) fs.mkdirSync(PASTA);
  const q = process.argv.slice(2); for (const [n, P] of Object.entries(TEMAS)) if (!q.length || q.includes(n)) { piso(n, P); parede(n, P); }
  if (!q.length || q.includes('selo')) selo();
}
