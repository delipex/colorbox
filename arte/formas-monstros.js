// Peças prontas para montar monstros: pedra lascada, manto com dobras, capuz, braço, bicho de quatro patas, asa de penas.
// Usado por arte/monstros-refeitos*.js. Tudo olha para +z (frente), y para cima.
const B = require('../src/boneco');
const { v, sdEllipsoid: elip, sdRoundCone: cone, sdRoundBox: caixaR, caixa, gume, material: mat, emissivo, cena } = B.FORMAS;
const T = require('./monstros-finais').FERRAMENTAS;
const { corrente, lados, mistura } = T;
const lim = x => Math.max(0, Math.min(1, x)), PI = Math.PI;
const chapado = c => mat(c, { luz: c, base: c, sombra: c });
const VAZIO = chapado('#120d18');

// sólido de faces planas; cada semente dá uma pedra diferente
function pedra(c, r, semente) {
  let s = Math.abs(semente | 0) * 7919 + 13; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, faces = [];
  for (let i = 0; i < 13; i++) { const y = 1 - 2 * (i + 0.5) / 13, a = i * 2.39996 + rnd() * 0.7, q = Math.sqrt(1 - y * y); faces.push([Math.cos(a) * q, y, Math.sin(a) * q, 0.78 + rnd() * 0.2]); }
  const m = Math.min(...r);
  return p => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2]; let d = -9; for (const f of faces) { const e = f[0] * x + f[1] * y + f[2] * z - f[3]; if (e > d) d = e; } return d * m; };
}
// saia/manto com dobras e barra irregular
function manto(y0, y1, r0, r1, o = {}) {
  const { n = 7, amp = 0.12, achata = 0.86, fase = 0.4, rasgo = 1.4, cauda = 0, x: cx = 0, z: cz = 0 } = o;
  return p => {
    const t = lim((p[1] - y0) / (y1 - y0)), x = p[0] - cx, z = (p[2] - cz + cauda * (1 - t) * (1 - t)) / achata, a = Math.atan2(z, x);
    const r = (r0 + (r1 - r0) * Math.pow(t, 0.7)) * (1 + amp * (1 - t * 0.8) * Math.cos(n * a + fase));
    return Math.max(Math.hypot(x, z) - r, y0 + rasgo * (1 + Math.cos((2 * n + 1) * a)) * 0.5 - p[1], p[1] - y1) * 0.6;
  };
}
// pano pendurado (faixa, estola, capa): largura muda de cima para baixo, com ondas
function faixa(y1, y0, l1, l0, z1, z0, o = {}) {
  const { x = 0, e = 0.4, onda = 0.4, freq = 1.5, curva = 0 } = o;
  return p => { const t = lim((y1 - p[1]) / (y1 - y0)), q = p[0] - x; return Math.max(Math.abs(p[2] - (z1 + (z0 - z1) * t) + curva * q * q - onda * t * Math.sin(q * freq + 1)) - e, Math.abs(q) - (l1 + (l0 - l1) * t), p[1] - y1, y0 + 0.8 * (1 + Math.sin(q * freq * 2.3)) * 0.5 - p[1]) * 0.62; };
}
function capuz(add_, m, c, r, o = {}) {
  const [x, y, z] = c, { ponta = 3, olho = null, dentro = VAZIO, tomba = 0.9 } = o;
  add_('x', m, p => Math.max(elip(p, c, v(r, r * 1.14, r * 1.06)), -elip(p, v(x, y - r * 0.12, z + r * 0.98), v(r * 0.64, r * 0.82, r * 0.7))));
  if (ponta) add_('x', m, p => cone(p, v(x, y + r * 0.66, z - r * 0.25), v(x, y + r * 0.7 + ponta, z - r * tomba), r * 0.66, 0.35));
  add_('x', dentro, p => elip(p, v(x, y - r * 0.08, z + r * 0.2), v(r * 0.78, r * 0.92, r * 0.72)));
  if (olho) lados(s => add_('x', olho, p => elip(p, v(x + s * r * 0.3, y + r * 0.02, z + r * 0.84), v(r * 0.17, r * 0.13, r * 0.16))));
}
// braço com manga larga e mão (ou garras)
function braco(add_, manga, mao, o, c, m, o2 = {}) {
  const { r = 1.7, boca = 2.4, garras = null, rm = 1.3 } = o2;
  corrente(add_, manga, [o, c], [r * 1.1, r], 'x'); add_('x', manga, p => cone(p, c, mistura(c, m, 0.82), r, boca)); add_('x', mao, p => elip(p, m, v(rm, rm * 1.05, rm)));
  if (garras) { const d = mistura(c, m, 1.42); for (const k of [-1, 0, 1]) add_('x', garras, p => cone(p, v(m[0] + k * 0.75, m[1], m[2]), v(d[0] + k * 1.5, d[1] - 1.2, d[2] + 1), 0.55, 0.1)); }
}
// pena achatada de a até b
function pena(add_, m, a, b, w, normal = [0, 0.2, 0.98], e = 0.32) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), u = d.map(q => q / L), dt = normal[0] * u[0] + normal[1] * u[1] + normal[2] * u[2], n = normal.map((q, i) => q - dt * u[i]), nl = Math.hypot(...n) || 1; n.forEach((q, i) => (n[i] = q / nl));
  add_('x', m, p => { const q = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], t = q[0] * u[0] + q[1] * u[1] + q[2] * u[2], h = q[0] * n[0] + q[1] * n[1] + q[2] * n[2], l = Math.sqrt(Math.max(0, q[0] ** 2 + q[1] ** 2 + q[2] ** 2 - t * t - h * h)), g = lim(t / L), W = w * (g < 0.7 ? 0.75 + g * 0.36 : Math.sqrt(Math.max(0, 1 - ((g - 0.7) / 0.3) ** 2))); return Math.max(l - W, Math.abs(h) - e, -t, t - L) * 0.7; });
}
// asa de penas: osso o→c→k, penas grandes (g1, g2) e cobertura (c1, c2)
function asaPenas(add_, s, o, c, k, cores, o2 = {}) {
  const { L0 = 11, L1 = 18, n = 8, w = 1.9, a0 = -1.25, a1 = 0.5, r = 1.6, recuo = 1.4, normal } = o2, [osso, g1, g2, c1, c2] = cores;
  add_('x', osso, p => cone(p, o, c, r * 1.2, r)); add_('x', osso, p => cone(p, c, k, r, r * 0.55));
  const ponto = t => t < 0.5 ? mistura(o, c, 0.22 + t * 1.56) : mistura(c, k, (t - 0.5) * 2);
  for (let i = 0; i < n; i++) { const t = i / (n - 1), a = ponto(t), g = a0 + t * (a1 - a0), L = L0 + t * (L1 - L0); pena(add_, i & 1 ? g1 : g2, a, v(a[0] + s * Math.cos(g) * L * 0.8, a[1] + Math.sin(g) * L, a[2] - recuo - (i & 1) * 0.5), w, normal); }
  for (let i = 0; i < n - 1; i++) { const t = i / (n - 2), a = ponto(t * 0.96), g = a0 + 0.1 + t * (a1 - a0 - 0.15), L = (L0 + t * (L1 - L0)) * 0.52; pena(add_, i & 1 ? c1 : c2, v(a[0], a[1] + 0.4, a[2] + 0.8), v(a[0] + s * Math.cos(g) * L * 0.8, a[1] + Math.sin(g) * L, a[2] - 0.6), w * 0.95, normal); }
}
// bicho de quatro patas com ombro, jarrete e patas de verdade; devolve onde fica a cabeça
function quadrupede(add_, c) {
  const { pele: P, esc: E, claro: C = P, garra: G, olho: O, h = 14, comp = 9, larg = 4, forca = 1, pesc = 6, foc = 5, cab = 3, boca = E, perna = 1, dentes = null, nariz = VAZIO } = c, zf = comp * 0.62, zt = -comp * 0.72;
  add_('pele', P, p => elip(p, v(0, h + 1, zf - 0.6), v(larg * 1.12 * forca, 5 * forca, 5))); add_('pele', P, p => elip(p, v(0, h, 0), v(larg * 0.86, 3.8 * forca, comp * 0.8))); add_('pele', P, p => elip(p, v(0, h + 0.3, zt), v(larg, 4.3 * forca, 4.6))); add_('x', C, p => elip(p, v(0, h - 2.3 * forca, zf - 1), v(larg * 0.72, 2.8, 4.6)));
  lados(s => {
    const zp = zf + (s > 0 ? 1.4 : -1), zr = zt + (s > 0 ? -1 : 1.2), R = perna;
    add_('pele', P, p => cone(p, v(s * larg * 0.82, h, zf - 0.4), v(s * larg * 0.95, h * 0.5, zp - 0.6), 2.5 * R, 1.4 * R)); add_('x', P, p => cone(p, v(s * larg * 0.95, h * 0.5, zp - 0.6), v(s * larg * 0.95, 1.7, zp), 1.35 * R, 1.05 * R)); add_('x', E, p => elip(p, v(s * larg * 0.95, 1, zp + 0.9), v(1.5 * R, 1, 2 * R)));
    add_('pele', P, p => elip(p, v(s * larg * 0.8, h - 1.6, zt), v(2.1 * R, 4 * R, 3.1 * R))); add_('x', P, p => cone(p, v(s * larg * 0.95, h * 0.62, zt + 0.6), v(s * larg * 0.95, h * 0.36, zr - 2), 1.6 * R, 1.1 * R)); add_('x', P, p => cone(p, v(s * larg * 0.95, h * 0.36, zr - 2), v(s * larg * 0.95, 1.5, zr - 0.6), 1.05 * R, 0.95 * R)); add_('x', E, p => elip(p, v(s * larg * 0.95, 1, zr + 0.4), v(1.5 * R, 1, 2 * R)));
    if (G) for (const [zz, d] of [[zp + 2.7 * R, 0], [zr + 2.2 * R, 0]]) for (const k of [-0.8, 0.8]) add_('x', G, p => cone(p, v(s * larg * 0.95 + k + d, 0.9, zz - 0.4), v(s * larg * 0.95 + k * 1.2, 0.3, zz + 0.9), 0.42, 0.1));
  });
  const nx = v(0, h + 2, zf + 1.6), hc = v(0, h + 2 + pesc * 0.78, zf + 1.6 + pesc * 0.66); add_('pele', P, p => cone(p, nx, hc, 3.5 * forca, cab * 0.92));
  add_('pele', P, p => elip(p, hc, v(cab, cab * 0.94, cab * 1.12)));
  const f1 = v(0, hc[1] - cab * 0.24, hc[2] + cab * 0.6), f2 = v(0, hc[1] - cab * 0.5, hc[2] + cab * 0.6 + foc);
  add_('x', C, p => cone(p, f1, f2, cab * 0.6, cab * 0.36)); add_('x', boca, p => cone(p, v(0, f1[1] - cab * 0.55, f1[2]), v(0, f2[1] - cab * 0.62, f2[2] - 0.9), cab * 0.42, cab * 0.22)); add_('x', nariz, p => elip(p, v(0, f2[1] + cab * 0.2, f2[2] + cab * 0.24), v(cab * 0.24, cab * 0.2, cab * 0.2)));
  lados(s => { add_('x', VAZIO, p => elip(p, v(s * cab * 0.62, hc[1] + cab * 0.16, hc[2] + cab * 0.76), v(cab * 0.3, cab * 0.25, cab * 0.3))); add_('x', O, p => elip(p, v(s * cab * 0.7, hc[1] + cab * 0.16, hc[2] + cab * 0.9), v(cab * 0.2, cab * 0.17, cab * 0.22))); if (dentes) add_('x', dentes, p => cone(p, v(s * cab * 0.3, f2[1] - cab * 0.25, f2[2] - 0.6), v(s * cab * 0.32, f2[1] - cab * 0.85, f2[2] - 0.4), 0.4, 0.08)); });
  return { hc, cab, zt, h, rabo: v(0, h + 2.2, zt - 3.8) };
}
module.exports = { ...T, B, v, elip, cone, caixaR, caixa, gume, mat, emissivo, cena, lim, PI, chapado, VAZIO, pedra, manto, faixa, capuz, braco, pena, asaPenas, quadrupede };
