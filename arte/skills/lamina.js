// KROMATIKE: imagens de skill da Lâmina. Uso: node arte/skills/lamina.js
const path = require('path');
const { N, TAU, PRETO, cena, salvar, mix } = require('./base');
const PASTA = path.join(__dirname, '..', 'habilidades');
const CORES = ['neutra', 'rubro', 'aureo', 'anil', 'violeta'];
const PANO = ['#17131c', '#2b2430', '#463b49', '#6b5a63']; // roupa escura da Lâmina

// ---------- Corte (aprovado): golpe em arco ----------
function corte(cor) {
  const c = cena(cor), { P, tom, R } = c, PX = 14.5, PY = 36.5, LAM = 0.30, FIM = 1.92, arte = c.cam();
  const ponto = (r, a) => [PX + Math.cos(a) * r, PY - Math.sin(a) * r];
  c.pinta(arte, (u, w, x, y) => {
    const dx = u - PX, dy = PY - w, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx), t = (a - LAM) / (FIM - LAM);
    if (t < 0 || t > 1) return null;
    let fora = 31 - t * 1.5, dentro = fora - 14 * Math.min(1, 0.12 + t * 4.2) * Math.pow(1 - t, 0.7) - 0.4;
    if (cor === 'rubro' && t > 0.12) dentro += 6.5 * Math.abs(((a * 4.4) % 1) - 0.5) * 2 * (1 - t);
    if (cor === 'anil') fora += Math.sin(a * 13) * 1.5 * (1 - t * 0.6);
    if (cor === 'violeta') { dentro -= (1 - t) * 1.5; if (t > 0.45 && Math.sin(a * 34 + r * 0.9) > 1.25 - t * 1.2) return null; }
    if (r < dentro || r > fora) return null;
    const k = (r - dentro) / Math.max(1, fora - dentro);
    if (cor === 'violeta') return k > 0.86 ? P[4] : k > 0.7 ? P[3] : tom(2.1 - (1 - k) * 1.7, x, y, 0.7);
    if (cor === 'anil') return k > 0.84 ? P[4] : k > 0.62 && k < 0.72 ? P[3] : tom(0.9 + k * 2.6, x, y, 0.7);
    return tom(0.5 + k * 3.7 - t * 0.7, x, y);
  });
  if (cor === 'neutra') for (const [r, a, l] of [[33.5, 0.62, 3], [34, 0.9, 3], [34, 1.18, 3]]) c.linha(arte, ...ponto(r, a), ...ponto(r + l, a - 0.03), P[3]);
  if (cor === 'rubro') for (const g of [[22, 22, 6], [28, 25, 5], [17, 18, 4]]) c.gota(arte, ...g);
  if (cor === 'aureo') {
    const [cx, cy] = ponto(25.5, 0.88);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, L = i % 2 ? 6 : 11; c.linha(arte, cx, cy, cx + Math.cos(a) * L, cy + Math.sin(a) * L, i % 2 ? P[3] : P[4]); }
    c.disco(arte, cx, cy, 3.6, P[3]); c.disco(arte, cx, cy, 2.5, P[4]);
    for (const [x, y] of [[10, 12], [20, 22], [42, 37], [31, 39]]) c.brilho(arte, x, y);
  }
  if (cor === 'anil') {
    const [cx, cy] = ponto(26.5, 0.74);
    c.disco(arte, cx, cy, 4.8, P[4]); c.disco(arte, cx - 0.6, cy + 0.8, 3.5, P[2]); c.disco(arte, cx - 1.2, cy + 0.2, 1.7, P[4]);
    for (const [r, a, s] of [[34.5, 0.92, 1.3], [35, 1.12, 0.9], [34, 1.32, 1.1], [13, 1.2, 0.9], [13.5, 0.8, 1.2]]) { const [x, y] = ponto(r, a); c.disco(arte, x, y, s, P[3]); arte.set(x, y - 0.6, P[4]); }
  }
  if (cor === 'violeta') for (let i = 0; i < 12; i++) { const [x, y] = ponto(20 + R() * 16, 1.25 + R() * 0.75); arte.set(x, y, P[i % 3 ? 2 : 3]); if (i % 2) arte.set(x + 1, y, P[1]); }
  c.junta(arte);
  if (cor === 'violeta') c.junta(c.espada({ px: PX, py: PY, ang: LAM - 0.42, sombra: true }));
  c.junta(c.espada({ px: PX, py: PY, ang: LAM, sangue: cor === 'rubro' }));
  return c.moldura('base');
}

// corpo em investida (usado no Avanço e na Esquiva)
function corredor(c, dx, dy, fantasma) {
  const l = c.cam(), { P } = c, T = fantasma ? (i) => P[Math.min(2, i)] : (i) => PANO[i];
  const pano = (t, s) => s < -0.45 ? T(3) : s < 0.15 ? T(2) : s < 0.65 ? T(1) : T(0), pl = (...a) => c.membro(l, a[0] + dx, a[1] + dy, a[2] + dx, a[3] + dy, a[4], a[5], a[6]);
  pl(20, 28, 11, 31, 3.4, 2.6, pano); pl(11, 31, 4.5, 36, 2.6, 1.9, pano);          // perna de trás
  pl(27, 19, 20.5, 28, 5, 3.8, pano);                                              // tronco
  pl(20.5, 28, 29, 31.5, 3.6, 2.9, pano); pl(29, 31.5, 27, 40, 2.8, 2, pano); pl(27, 40.6, 31, 41, 1.7, 1.4, fantasma ? P[1] : '#5e4440'); // perna da frente e bota
  // lenço com a cor da skill
  c.pinta(l, (u, w, x, y) => { const t = (26 + dx - u) / 21; if (t < 0 || t > 1) return null; const m = 15.5 + dy + Math.sin(t * 6.5) * 2.2 + t * 1.5, h = 2.6 * (1 - t * 0.55); return Math.abs(w - m) < h ? (w < m - h * 0.35 ? P[3] : w < m + h * 0.4 ? P[2] : P[1]) : null; });
  c.disco(l, 30.5 + dx, 13 + dy, 5.4, (x, y, a, b) => a + b < -0.7 ? T(3) : a + b < 0.35 ? T(2) : T(1));   // capuz
  if (!fantasma) { c.pinta(l, (u, w) => u > 31.5 + dx && u < 35.4 + dx && Math.abs(w - 14 - dy) < 2.2 ? PRETO : null); l.set(33 + dx, 13 + dy, P[4]); l.set(34 + dx, 13 + dy, P[3]); } // olho aceso
  return l;
}

// ---------- Avanço: investida para as costas do alvo ----------
function avanco(cor) {
  const c = cena(cor, [30, 22]), { P, tom } = c, f = c.cam();
  // rastro
  const faixas = [[9, 1, 17], [21, 1, 12], [25.5, 2, 9], [39, 6, 22]];
  if (cor !== 'violeta') for (const [y, x0, x1] of faixas) c.pinta(f, (u, w, x, yy) => { const t = (u - x0) / (x1 - x0), h = 1.5 * t; return t > 0 && t < 1 && Math.abs(w - y - 0.5) < Math.max(0.5, h) ? tom(0.6 + t * 2.4, x, yy) : null; });
  if (cor === 'rubro') for (const g of [[8, 20, 5], [14, 37, 5], [37, 30, 6]]) c.gota(f, ...g);
  if (cor === 'aureo') { // escudo de luz em volta
    c.pinta(f, (u, w, x, y) => { const d = Math.hypot((u - 25) / 20, (w - 25) / 19.5); return d > 0.88 && d < 1 ? tom(w < 25 ? 3.4 : 2.2, x, y) : null; });
    for (const [x, y] of [[7, 13], [41, 38], [10, 40]]) c.brilho(f, x, y, 2);
  }
  if (cor === 'anil') { // chão congelado e lascas atrás
    c.pinta(f, (u, w, x, y) => { const d = Math.hypot((u - 19) / 18, (w - 41.5) / 4.2); return d < 1 ? (d > 0.8 ? P[4] : tom(1.4 + (41.5 - w) * 0.35 + ((x + y) % 7 === 0 ? 1.4 : 0), x, y)) : null; });
    for (const [x, h, k] of [[5, 13, 3], [11, 18, 3.6], [17, 10, 2.8]]) c.poli(f, [[x - k, 42], [x - 0.6, 42 - h], [x + k, 42]], (a) => a < x - 0.6 ? P[4] : a < x + 1 ? P[3] : P[1]);
  }
  c.junta(f);
  if (cor === 'violeta') { // duas sombras ficam para trás
    for (const [dx, k] of [[-13, 0], [-7, 1]]) { const g = corredor(c, dx, 0, true); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g.get(x, y) && (x * 3 + y) % (k ? 7 : 3) === 0) g.p[y * N + x] = null; c.junta(g, !!k); }
  }
  c.junta(corredor(c, 0, 0));
  c.junta(c.espada({ px: 33, py: 24.5, ang: 0.22, esc: 0.44, luva: 'mao', sangue: false }));
  c.junta(c.membro(c.cam(), 27.5, 20, 31.4, 24, 2.6, 2.2, (t, s) => s < -0.2 ? PANO[3] : PANO[2]));
  if (cor === 'rubro') { const b = c.cam(); for (const y of [9, 14, 19]) c.pinta(b, (u, w) => { const t = (u - 36) / 9; return t > 0 && t < 1 && Math.abs(w - y - Math.sin(t * 3) * -2 - t * 5) < 1.3 * Math.sin(t * Math.PI) ? (w < y + t * 5 ? P[4] : P[3]) : null; }); c.junta(b); } // garras
  return c.moldura('base');
}

// ---------- Redemoinho: giro completo com as duas lâminas ----------
function redemoinho(cor) {
  const c = cena(cor, [24, 24], 30), { P, tom, R } = c, f = c.cam(), A0 = 0.62;
  c.pinta(f, (u, w, x, y) => {
    const dx = u - 24, dy = 24 - w, r = Math.hypot(dx, dy); let a = Math.atan2(dy, dx) - A0; a = ((a % Math.PI) + Math.PI) % Math.PI;
    const t = a / Math.PI; let fora = 21 - t * 2.6, dentro = fora - 10.5 * Math.min(1, 0.2 + t * 5) * Math.pow(1 - t, 0.75) - 0.5;
    if (cor === 'rubro' && t > 0.08) dentro += 5 * Math.abs(((a * 3.2) % 1) - 0.5) * 2 * (1 - t);
    if (cor === 'anil') fora += Math.sin(a * 12) * 1.3;
    if (cor === 'violeta' && t > 0.4 && Math.sin(a * 30 + r) > 1.2 - t * 1.2) return null;
    if (r < dentro || r > fora) return null;
    const k = (r - dentro) / Math.max(1, fora - dentro);
    if (cor === 'violeta') return k > 0.84 ? P[4] : k > 0.66 ? P[3] : tom(2 - (1 - k) * 1.6, x, y, 0.7);
    if (cor === 'anil') return k > 0.82 ? P[4] : k > 0.55 && k < 0.68 ? P[3] : tom(0.9 + k * 2.5, x, y, 0.7);
    return tom(0.6 + k * 3.6 - t * 0.8, x, y);
  });
  if (cor === 'rubro') for (const g of [[10, 7, 5], [38, 35, 5], [21, 8, 4], [28, 35, 5]]) c.gota(f, ...g);
  if (cor === 'aureo') for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + 0.1, L = i % 2 ? 12 : 16; c.linha(f, 24, 24, 24 + Math.cos(a) * L, 24 + Math.sin(a) * L, i % 2 ? P[2] : P[4]); }
  if (cor === 'anil') for (const [x, y, s] of [[5, 9, 1.6], [9, 4.5, 1.1], [42, 39, 1.7], [38, 43.5, 1.1], [43, 8, 1.2], [5, 39, 1.2]]) { c.disco(f, x, y, s, P[3]); f.set(x, y - 0.6, P[4]); }
  if (cor === 'violeta') for (let i = 0; i < 16; i++) { const a = R() * TAU, r = 12 + R() * 11; f.set(24 + Math.cos(a) * r, 24 + Math.sin(a) * r, P[i % 3 ? 2 : 3]); }
  c.junta(f);
  if (cor === 'violeta') for (const a of [A0 - 0.55, A0 - 0.55 + Math.PI]) c.junta(c.espada({ px: 24 + Math.cos(a) * 5, py: 24 - Math.sin(a) * 5, ang: a, esc: 0.5, luva: false, sombra: true }));
  for (const a of [A0, A0 + Math.PI]) c.junta(c.espada({ px: 24 + Math.cos(a) * 6, py: 24 - Math.sin(a) * 6, ang: a, esc: 0.52, luva: 'mao', sangue: cor === 'rubro' }));
  // a Lâmina vista de cima
  const g = c.cam();
  c.pinta(g, (u, w) => { const d = Math.hypot(((u - 24) * 0.8 - (w - 24) * 0.6) / 8.2, ((u - 24) * 0.6 + (w - 24) * 0.8) / 5); return d < 1 ? (u + w < 45 ? PANO[3] : u + w < 50 ? PANO[2] : PANO[1]) : null; });
  c.disco(g, 24, 24, 4.4, (x, y, a, b) => a + b < -0.5 ? P[3] : a + b < 0.5 ? P[2] : P[1]); c.disco(g, 23.4, 23.4, 1.6, P[4]);
  c.junta(g);
  return c.moldura('base');
}

// ---------- Sangrar: a lâmina abre uma ferida ----------
function sangrar(cor) {
  const c = cena(cor, [24, 22]), { P, tom, R } = c;
  if (cor === 'aureo') { // mira da sentença atrás da ferida
    const m = c.cam();
    c.pinta(m, (u, w) => { const d = Math.hypot(u - 23, w - 21); return (d > 15.5 && d < 17.6) ? (w < 21 ? P[3] : P[2]) : null; });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; c.membro(m, 23 + Math.cos(a) * 13, 21 + Math.sin(a) * 13, 23 + Math.cos(a) * 20, 21 + Math.sin(a) * 20, 1.1, 1.1, P[4]); }
    c.junta(m);
  }
  if (cor === 'violeta') { const m = c.cam(); for (const [x, s] of [[13, 1], [22, -1], [32, 1]]) c.pinta(m, (u, w, a, b) => { const t = (30 - w) / 26; if (t < 0 || t > 1) return null; const k = x + Math.sin(t * 7) * 3.4 * s; return Math.abs(u - k) < 2.6 * (1 - t) + 0.5 ? tom(2.3 - t * 1.4, a, b) : null; }); c.junta(m); } // fumaça da maldição
  c.junta(c.espada({ px: 38.5, py: 38.5, ang: Math.PI * 0.745, esc: 0.66, luva: true }));
  const f = c.cam(), x0 = 6, y0 = 33, x1 = 41, y1 = 9, L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
  const noFio = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
  // o que escorre (ou congela)
  for (const [t, h] of cor === 'rubro' ? [[0.16, 7], [0.32, 14], [0.48, 9], [0.64, 13], [0.8, 8]] : [[0.2, 7], [0.42, 13], [0.66, 9]]) {
    const [x, y] = noFio(t), hh = Math.min(h, 43 - Math.floor(y) - 3);
    if (cor === 'anil') c.poli(f, [[x - 3, y], [x + 0.4, y + h + 4], [x + 3, y]], (a) => a < x - 1 ? P[4] : a < x + 1 ? P[3] : P[1]); else c.gota(f, Math.floor(x), Math.floor(y) + 3, hh);
  }
  c.pinta(f, (u, w, x, y) => {
    const l = ((u - x0) * ux + (w - y0) * uy) / L, d = -(u - x0) * uy + (w - y0) * ux; if (l < 0 || l > 1) return null;
    let h = 5.4 * Math.pow(Math.sin(l * Math.PI), 0.8); if (cor === 'rubro') h += Math.sin(l * 40) * 0.9 * Math.sin(l * Math.PI);
    if (Math.abs(d) > h) return null; const k = d / h;
    return k < -0.55 ? P[4] : k < -0.25 ? P[3] : k < 0.45 ? (Math.abs(k - 0.1) < 0.22 ? P[0] : P[1]) : k < 0.75 ? P[2] : P[3];
  });
  if (cor === 'violeta') { const [x, y] = noFio(0.5); c.disco(f, x, y, 3.4, P[3]); c.disco(f, x, y, 2.3, P[4]); c.pinta(f, (u, w) => Math.abs(u - x) < 0.8 && Math.abs(w - y) < 2.6 ? PRETO : null); } // olho na ferida
  if (cor === 'aureo') { const [x, y] = noFio(0.5); c.brilho(f, Math.floor(x), Math.floor(y), 3); }
  c.junta(f);
  if (cor === 'anil') { const e = c.cam(); for (const [x, y] of [[9, 11], [16, 7], [39, 24]]) { for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) e.set(x + a, y + b, P[3]); e.set(x, y, P[4]); } c.junta(e); } // flocos
  return c.moldura('base');
}

// ---------- Golpes supremos (moldura de cristal) ----------
function banquete() { // coração atravessado: o sangue volta para a lâmina
  const c = cena('rubro', [24, 24], 28), { P, tom } = c, CX = 22.5, CY = 26, E = 10.6;
  const cor = (u, w, x, y) => { const X = (u - CX) / E, Y = (CY - w) / E, q = X * X + Y * Y - 1; if (q * q * q - X * X * Y * Y * Y > 0) return null; return Math.hypot(u - CX + 6, w - CY + 6.5) < 2.6 ? P[4] : tom(1.9 - X * 0.8 + Y * 0.9, x, y, 0.7); };
  const h = c.cam(); c.pinta(h, cor); c.junta(h);
  c.junta(c.espada({ px: 37, py: 11.5, ang: -Math.PI * 0.755, esc: 1.16, luva: false }));
  // meio do coração por cima da lâmina: ela entra em cima e sai embaixo
  const d = c.cam(); c.pinta(d, (u, w, x, y) => { const k = (w - u) - (CY - CX); return k > -6 && k < 30 ? cor(u, w, x, y) : null; });
  c.pinta(d, (u, w, x, y) => { const k = (w - u) - (CY - CX), e = (u + w) - (CX + CY); return Math.abs(k + 5) < 2.4 && Math.abs(e) < 7 && cor(u, w, x, y) ? P[0] : null; });
  c.junta(d);
  const g = c.cam(); for (const a of [[29, 34, 5], [23, 39, 3], [10, 37, 4]]) c.gota(g, ...a);
  c.membro(g, 8, 30, 6.5, 20, 1.2, 0.8, P[3]); c.membro(g, 6.5, 20, 12, 12, 0.9, 0.6, P[3]); c.poli(g, [[10, 10], [15, 9], [13.5, 14]], P[4]); // volta como vida
  c.junta(g); return c.moldura('supremo');
}
function sentenca() { // espada do juízo descendo na luz
  const c = cena('aureo', [24, 26], 32), { P, tom } = c, f = c.cam();
  c.pinta(f, (u, w, x, y) => { const h = 4 + w * 0.24; return Math.abs(u - 24) < h && w < 41 ? tom(1.1 + (1 - Math.abs(u - 24) / h) * 1.5, x, y) : null; });
  for (let i = 0; i < 10; i++) { const a = Math.PI + (i + 0.5) * Math.PI / 10, L = i % 2 ? 13 : 19; c.membro(f, 24, 40, 24 + Math.cos(a) * L, 40 + Math.sin(a) * L * 0.55, 1.5, 0.5, i % 2 ? P[2] : P[3]); }
  c.pinta(f, (u, w) => { const d = Math.hypot((u - 24) / 16, (w - 40.5) / 3.4); return d < 1 ? (d > 0.7 ? P[3] : P[4]) : null; });
  c.junta(f);
  const b = c.cam(); // balança: braço e pratos
  c.membro(b, 9, 14.5, 39, 14.5, 1, 1, P[2]); for (const x of [10, 38]) { c.linha(b, x, 15, x - 3, 22, P[3]); c.linha(b, x, 15, x + 3, 22, P[3]); c.pinta(b, (u, w) => w > 22 && Math.hypot((u - x) / 4.8, (w - 22) / 3.6) < 1 ? (w < 23.4 ? P[4] : P[2]) : null); }
  c.junta(b); c.junta(c.espada({ px: 24, py: 12.5, ang: -Math.PI / 2 + 0.001, esc: 0.86, luva: false }));
  return c.moldura('supremo');
}
function arpao() { // arpão de gelo preso por corrente
  const c = cena('anil', [30, 18], 32), { P, tom } = c;
  for (let i = 4; i >= 0; i--) { const x = 9 + i * 4.3, y = 39 - i * 4.3, e = c.cam(); c.pinta(e, (u, w) => { const a = (u - x + w - y) * 0.7, b = (u - x - (w - y)) * 0.7, d = Math.hypot(b / 4, a / 2.9); return i % 2 ? (Math.abs(a) < 1 && Math.abs(b) < 3.2 ? '#dfe9f2' : null) : d < 1 && Math.hypot(b / 2.3, a / 1.2) > 1 ? (a < 0 ? '#f2f8fc' : '#8fa5ba') : null; }); c.junta(e); }
  const g = c.cam(), q = (l, w) => [26 + (l + w) * 0.707, 22 - (l - w) * 0.707]; // l: ao longo da ponta, w: para o lado
  c.poli(g, [q(-4, -2), q(9, -2), q(9, 2), q(-4, 2)], (x, y) => tom(2.4 - (x + y - 48) * 0.25, x, y));
  c.poli(g, [q(21, 0), q(9, -6.4), q(1, -9.5), q(6, -2), q(6, 0)], (x, y) => (x + y) % 9 < 2 ? P[4] : P[3]);
  c.poli(g, [q(21, 0), q(6, 0), q(6, 2), q(1, 9.5), q(9, 6.4)], (x, y) => (x + y) % 9 < 2 ? P[2] : P[1]);
  c.poli(g, [q(21, 0), q(8, -1), q(8, 1)], P[4]);
  c.junta(g);
  const e = c.cam(); for (const [x, y, s] of [[13, 13, 2], [36, 34, 2], [20, 8.5, 1], [41, 25, 1]]) for (let k = -s; k <= s; k++) { e.set(x + k, y, P[3]); e.set(x, y + k, P[3]); if (Math.abs(k) === 1) { e.set(x + k, y + k, P[4]); e.set(x + k, y - k, P[4]); } }
  c.junta(e); return c.moldura('supremo');
}
function assassinato() { // capuz com olhos acesos e a lâmina na frente
  const c = cena('violeta', [24, 18], 30), { P, tom } = c, f = c.cam();
  c.pinta(f, (u, w, x, y) => { const X = Math.abs(u - 24), topo = Math.hypot(X / 12.5, (w - 20) / 14.5) < 1 && w < 24, om = w >= 21 && w < 44 && X < 11.5 + (w - 21) * 0.62; return topo || om ? tom(1.6 - (u - 24) * 0.06 - (w - 14) * 0.03, x, y, 0.6) : null; });
  c.junta(f);
  const v = c.cam(); c.pinta(v, (u, w) => Math.hypot((u - 24) / 8, (w - 21) / 9.4) < 1 ? '#07050c' : null); c.pinta(v, (u, w) => { const d = Math.hypot((u - 24) / 8, (w - 21) / 9.4); return d >= 1 && d < 1.14 && w < 24 ? P[3] : null; });
  for (const s of [-1, 1]) c.poli(v, [[24 + s * 1.4, 21.6], [24 + s * 6.2, 17.6], [24 + s * 5.6, 21.8], [24 + s * 2.6, 23]], P[4]);
  c.im.blit(v, 0, 0);
  const t = c.cam(); c.pinta(t, (u, w) => { const d = Math.hypot(u - 24, w - 58), k = (u - 7) / 34; return k > 0 && k < 1 && Math.abs(d - 27.5) < 1.9 * Math.sin(k * Math.PI) ? P[3] : null; }); c.junta(t); // rastro do corte
  c.junta(c.espada({ px: 12.5, py: 37.5, ang: 0.24, esc: 0.86, luva: 'mao' }));
  return c.moldura('supremo');
}

// ---------- Subclasses (moldura dupla) ----------
function estocada() { // ponta em linha reta furando o ar
  const c = cena('aco', [36, 22], 32), { P, tom } = c, f = c.cam();
  for (const [r, o] of [[15, 0], [9.5, 4]]) c.pinta(f, (u, w, x, y) => { const X = u - 39 - o + 0, Y = (w - 23) / 1; const d = Math.hypot(X / 0.52, Y); return X < 1 && d > r - 2.4 * Math.max(0.15, 1 - Math.abs(Y) / r) && d < r ? tom(3.6 - Math.abs(Y) * 0.12, x, y) : null; });
  for (const [y, a, b] of [[12, 6, 22], [16.5, 9, 18], [31, 13, 25], [35, 7, 21]]) c.pinta(f, (u, w) => { const t = (u - a) / (b - a); return t > 0 && t < 1 && Math.abs(w - y) < 1.2 * t ? P[2] : null; });
  c.junta(f); c.junta(c.espada({ px: 13.5, py: 24, ang: 0.02, esc: 0.92, luva: true }));
  const s = c.cam(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, L = i % 2 ? 3.4 : 6; c.linha(s, 41, 23.5, Math.min(43, 41 + Math.cos(a) * L), 23.5 + Math.sin(a) * L, P[4]); } c.junta(s);
  return c.moldura('sub');
}
function guarda() { // duas espadas cruzadas e o brilho do bloqueio
  const c = cena('aco', [24, 20], 30), { P, tom } = c, f = c.cam();
  c.poli(f, [[24, 5.5], [38, 10], [37, 25], [31, 35], [24, 41], [17, 35], [11, 25], [10, 10]], (x, y) => tom(2.2 - (x - 24) * 0.05 - (y - 20) * 0.04, x, y, 0.8));
  c.poli(f, [[24, 9], [34.6, 12.6], [33.8, 24.4], [28.7, 33], [24, 37], [19.3, 33], [14.2, 24.4], [13.4, 12.6]], (x, y) => x < 24 ? P[1] : P[0]);
  c.junta(f);
  c.junta(c.espada({ px: 12.6, py: 36, ang: 0.86, esc: 0.98, luva: 'mao' })); c.junta(c.espada({ px: 35.4, py: 36, ang: Math.PI - 0.86, esc: 0.98, luva: 'mao' }));
  const s = c.cam(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, L = i % 2 ? 5 : 9; c.linha(s, 24, 22.6, 24 + Math.cos(a) * L, 22.6 + Math.sin(a) * L, i % 2 ? '#ffe070' : '#fffbe0'); } c.disco(s, 24.4, 23, 2.6, '#ffffff'); c.junta(s);
  return c.moldura('sub');
}
function danca() { // três cortes seguidos no mesmo giro, com pétalas
  const c = cena('rubro', [26, 20], 32), { P, tom } = c, PX = 12.5, PY = 37, f = c.cam();
  for (const [R0, g] of [[31, 5], [22.5, 4.4], [14.5, 3.8]]) c.pinta(f, (u, w, x, y) => {
    const dx = u - PX, dy = PY - w, r = Math.hypot(dx, dy), t = (Math.atan2(dy, dx) - 0.42) / 1.35; if (t < 0 || t > 1) return null;
    const m = g * Math.pow(Math.sin(Math.min(1, t * 1.15 + 0.1) * Math.PI * 0.93), 0.7), k = (r - R0 + m) / Math.max(1, m); return k > 0 && r < R0 ? tom(0.8 + k * 3.5 - t * 0.5, x, y) : null;
  });
  c.junta(f);
  const p = c.cam(); for (const [x, y, a] of [[12, 13, 0.5], [39, 33, 2.2], [34, 39, 0.6], [39.5, 9.5, 2.4], [22, 24, 0.9]]) { c.pinta(p, (u, w) => { const s = (u - x) * Math.cos(a) + (w - y) * Math.sin(a), t = -(u - x) * Math.sin(a) + (w - y) * Math.cos(a); return Math.hypot(s / 3.2, t / 1.8) < 1 ? (t < 0 ? P[4] : P[3]) : null; }); } c.junta(p);
  c.junta(c.espada({ px: PX, py: PY, ang: 0.2, esc: 0.92, luva: 'mao', sangue: true }));
  return c.moldura('sub');
}
function esquiva() { // metade do corpo já virou raio
  const c = cena('raio', [22, 24], 32), { P } = c;
  c.junta(corredor(c, 6, 0)); c.junta(c.espada({ px: 38.5, py: 25.5, ang: 1.05, esc: 0.42, luva: 'mao' }));
  const raio = [[13, 5.5], [25, 5.5], [19.5, 17], [27, 17], [10, 43], [14, 26.5], [6, 26.5]], r = c.cam();
  c.poli(r, raio, P[3]); c.poli(r, raio.map(([x, y]) => [16.6 + (x - 16.6) * 0.55, 20 + (y - 20) * 0.72]), P[4]); c.junta(r);
  const s = c.cam(); for (const l of [[30, 7, 34, 9, 37, 6, 41, 9], [20, 42, 25, 39, 29, 43, 34, 42], [5, 12, 9, 14, 6, 18, 8, 20]]) for (let i = 0; i < 6; i += 2) c.linha(s, l[i], l[i + 1], l[i + 2], l[i + 3], i % 4 ? P[4] : P[3]); c.junta(s);
  return c.moldura('sub');
}
function peconha() { // adaga coberta de veneno
  const c = cena('veneno', [24, 24], 32), { P, tom } = c, n = c.cam();
  for (const [x, y, r] of [[14, 33, 6.5], [22, 37, 6], [31, 34, 7], [37, 38, 4.5], [10, 38, 4.5]]) c.disco(n, x, y, r, (a, b, u, w) => tom(1.7 - (u + w) * 0.9, a, b)); c.junta(n);
  c.junta(c.espada({ px: 35.5, py: 11.5, ang: -Math.PI * 0.74, esc: 0.98, luva: 'mao' }));
  const f = c.cam(); c.pinta(f, (u, w, x, y) => { const l = ((35.5 - u) * 0.684 + (w - 11.5) * 0.729), d = (35.5 - u) * 0.729 - (w - 11.5) * 0.684; return l > 13 + Math.sin(d * 1.8) * 2.2 && l < 32 && Math.abs(d) < 3.2 * Math.min(1, (33 - l) / 7) ? (d > 1 ? P[4] : d > -0.8 ? P[3] : P[2]) : null; });
  for (const g of [[24, 26, 7], [18, 34, 5]]) c.gota(f, ...g); c.junta(f);
  const b = c.cam(); for (const [x, y, r] of [[12, 13, 3.2], [18.5, 8.5, 1.8], [36, 27, 2.6], [40, 21, 1.5], [10, 22, 1.7]]) { c.disco(b, x, y, r, P[2]); c.disco(b, x, y, r - 1.1, P[1]); b.set(x - r * 0.4, y - r * 0.4, P[4]); } c.junta(b);
  return c.moldura('sub');
}
function foice() { // lâmina curva da morte
  const c = cena('osso', [24, 18], 32), { P, tom } = c, h = c.cam();
  c.membro(h, 12, 42, 33, 9.5, 1.7, 1.7, (t, s) => s < -0.2 ? '#8a6a5a' : s < 0.4 ? '#5e4440' : '#3a2a2e'); for (const t of [0.25, 0.33, 0.41]) c.membro(h, 12 + 21 * t, 42 - 32.5 * t, 12.6 + 21 * t, 41 - 32.5 * t, 2.2, 2.2, '#c08a34'); c.junta(h);
  const l = c.cam(); c.pinta(l, (u, w, x, y) => { const d1 = Math.hypot(u - 24, w - 26.5), d2 = Math.hypot(u - 26.5, w - 31.5); if (d1 > 18.8 || d2 < 17.6 || w > 31 || u > 37.5) return null; const k = d2 - 17.6; return k < 1.5 ? P[4] : k < 2.8 ? P[3] : tom(2.6 - (d1 / 18.8) * 1.5, x, y); }); c.junta(l);
  const g = c.cam(); c.disco(g, 33, 10.5, 3.6, (x, y, a, b) => a + b < 0 ? '#f0cf7a' : '#a8742c'); c.disco(g, 33, 10.5, 1.6, '#c084ff'); c.junta(g);
  const s = c.cam(); for (const [x, y, k] of [[34, 30, 1], [28, 38, -1], [38, 37, 1]]) c.pinta(s, (u, w, a, b) => { const t = (y + 6 - w) / 13; if (t < 0 || t > 1) return null; return Math.abs(u - x - Math.sin(t * 6) * 1.8 * k) < 2.3 * Math.sin(Math.min(1, 1.15 - t) * 1.5) ? (t < 0.45 ? '#c084ff' : '#7c3fc4') : null; }); c.junta(s); // almas
  return c.moldura('sub');
}

const ICONES = {};
for (const [id, fn] of Object.entries({ corte, avanco, redemoinho, sangrar })) for (const cor of CORES) ICONES[cor === 'neutra' ? id : `${id}_${cor}`] = () => fn(cor);
Object.assign(ICONES, {
  assin_lamina_rubro: banquete, assin_lamina_aureo: sentenca, assin_lamina_anil: arpao, assin_lamina_violeta: assassinato,
  sub_estocada_duelista: estocada, sub_guarda_duelista: guarda, sub_danca_carmesim: danca, sub_esquiva_relampago: esquiva, sub_golpe_peconhento: peconha, sub_foice_ceifadora: foice,
});
function gerar(pasta = PASTA) { for (const [id, fn] of Object.entries(ICONES)) salvar(fn(), 1, id, pasta); return Object.keys(ICONES).length; }
if (require.main === module) console.log('ok', gerar(process.argv[2]), 'imagens');
module.exports = { gerar, ICONES };
