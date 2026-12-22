// KROMATIKE: monstros antigos (feitos de blocos) redesenhados com corpo, peças e materiais de verdade.
// Olham para +z (frente), y para cima. Mesmas ferramentas de arte/monstros-finais.js.
const B = require('../src/boneco');
const { v, sdEllipsoid: elip, sdRoundCone: cone, sdRoundBox: caixaR, caixa, material: mat, emissivo, cena } = B.FORMAS;
const { M: F, tri, anel, disco, corrente, lados, fim, mistura } = require('./monstros-finais').FERRAMENTAS;
const PI = Math.PI;

// pedra lascada: sólido de faces planas; cada semente dá uma pedra diferente
function pedra(c, r, semente) {
  let s = semente * 7919 + 13; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, faces = [];
  for (let i = 0; i < 13; i++) { const y = 1 - 2 * (i + 0.5) / 13, a = i * 2.39996 + rnd() * 0.7, q = Math.sqrt(1 - y * y); faces.push([Math.cos(a) * q, y, Math.sin(a) * q, 0.78 + rnd() * 0.2]); }
  const m = Math.min(...r);
  return p => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2]; let d = -9; for (const f of faces) { const e = f[0] * x + f[1] * y + f[2] * z - f[3]; if (e > d) d = e; } return d * m; };
}

const M = {
  basalto: mat('#5b4d4a', { luz: '#8a7770' }), basaltoEsc: mat('#3b3130', { luz: '#5f504c' }), cinzaQ: mat('#74655f', { luz: '#a18e84' }),
  lava: emissivo('#ff7a2c'), lavaClara: emissivo('#ffd36a'),
  placa: mat('#e2b44e', { brilho: '#fff6cc', luz: '#f6d98a' }), placaEsc: mat('#a67a30', { luz: '#cfa04a' }), aco: mat('#d9d3c4', { brilho: '#ffffff' }), acoEsc: mat('#9a9382'),
  tabardo: mat('#efe6d2', { tipo: 'pano' }), capa: mat('#b8562e', { tipo: 'pano' }), capaEsc: mat('#7d3420', { tipo: 'pano' }), fresta: mat('#1a1218', { luz: '#1a1218', base: '#1a1218', sombra: '#1a1218' }), sol: emissivo('#ffe28a'), madeira: mat('#7a5230'),
  pelo: mat('#cf9440', { luz: '#eec078' }), peloEsc: mat('#94622a', { luz: '#bd8640' }), penaC: mat('#ead29a', { luz: '#fbeec6' }), penaE: mat('#c79c54', { luz: '#e6c07c' }), creme: mat('#f1e4c6', { luz: '#fffaf0' }), cremeEsc: mat('#c9b48c'), pluma: mat('#e3b65a', { luz: '#f8dc98' }), plumaEsc: mat('#a87832', { luz: '#cf9c4c' }), bico: mat('#e08a2c', { brilho: '#ffe0a0' }), garra: mat('#3a2c28'),
};

// Golem de Brasa: colosso curvado de pedras de basalto soltas, presas por um miolo de lava que aparece nas frestas
function golemBrasa() {
  const { S, add_ } = cena(), P = (m, c, r, k) => add_('x', m, pedra(c, r, k));
  add_('x', M.lava, p => elip(p, v(0, 21, 0.4), v(6.6, 7.4, 5)));
  add_('x', M.lavaClara, p => elip(p, v(0.2, 20.6, 3.6), v(2.3, 2.8, 2.4)));
  P(M.basalto, v(-4.7, 25.2, 1.8), v(5.4, 4.8, 5), 3); P(M.basalto, v(4.9, 24.8, 1.6), v(5.3, 5, 5), 4);
  P(M.basaltoEsc, v(-4.4, 17.6, 1.6), v(4.2, 3.8, 4.4), 5); P(M.basaltoEsc, v(4.6, 17.4, 1.6), v(4, 3.7, 4.4), 6);
  P(M.basaltoEsc, v(0, 12.6, 0), v(5.8, 3.6, 4.8), 7); P(M.cinzaQ, v(0, 27, -4.6), v(8, 6.4, 5), 8);
  // lascas em brasa no dorso
  for (const [x, z, h, r] of [[-5, -5.6, 8, 1.9], [-1.4, -7, 10.5, 2.2], [3, -6.4, 7.6, 1.9], [6, -4.4, 5.4, 1.5]]) { add_('x', M.basaltoEsc, p => cone(p, v(x, 30, z), v(x * 1.24, 30 + h, z - 3.2), r, 0.35)); add_('x', M.lava, p => cone(p, v(x * 1.13, 30 + h * 0.6, z - 1.7), v(x * 1.26, 30.6 + h, z - 3.4), r * 0.5, 0.3)); }
  // cabeça enterrada nos ombros, com queixo pesado
  P(M.cinzaQ, v(0, 31.4, 5.4), v(4.1, 3.5, 3.9), 11); P(M.basalto, v(0, 27.9, 7.4), v(3.5, 2, 2.9), 12); add_('x', M.lava, p => elip(p, v(0, 29.6, 7.4), v(2.6, 0.75, 1.9)));
  add_('x', M.basaltoEsc, p => caixaR(p, v(0, 32.9, 8.2), v(3.3, 0.55, 1), 0.4));
  lados(s => {
    add_('x', M.lavaClara, p => elip(p, v(s * 1.65, 31.6, 8.7), v(0.85, 0.6, 0.6)));
    // braços: ombro, braço e punho enorme
    P(M.cinzaQ, v(s * 10.6, 27.4, 0.2), v(4.8, 4.6, 4.8), 15 + s); add_('x', M.lava, p => elip(p, v(s * 11.8, 21.8, 1.2), v(2.2, 2.6, 2.2)));
    P(M.basaltoEsc, v(s * 12.2, 19, 1.8), v(3.4, 3.8, 3.4), 18 + s); add_('x', M.lava, p => elip(p, v(s * 12.6, 14.6, 3), v(2.4, 1.8, 2.4)));
    P(M.basalto, v(s * 12.8, 9, 4), v(4.9, 5.8, 4.9), 22 + s);
    for (const d of [-2.2, 0.1, 2.3]) P(M.basaltoEsc, v(s * 12.8 + d, 3.4, 6.8), v(1.6, 2.2, 2.1), 30 + d * 3 | 0);
    add_('x', M.lava, p => caixa(v(s * 12.4 - 1.6, 11.6, 8.3), v(s * 12.4 + 1.8, 7.2, 8.7), 0.42, 0.7)(p));
    // pernas curtas
    add_('x', M.lava, p => elip(p, v(s * 4, 8.8, 0.4), v(2.2, 1.8, 2.2))); P(M.basalto, v(s * 4.3, 5.8, 0.4), v(3.5, 3.4, 3.5), 41 + s); P(M.basaltoEsc, v(s * 4.6, 1.9, 1.6), v(3.9, 2.3, 4.6), 44 + s);
  });
  return fim(S, 24, 44);
}

// Cavaleiro Solar: templário de Solária em armadura inteira, tabardo branco, escudo de sol e lança
function cavaleiroSolar() {
  const { S, add_ } = cena();
  // capa atrás
  add_('x', M.capa, p => { const t = Math.max(0, Math.min(1, (31 - p[1]) / 26)); return Math.max(Math.abs(p[2] + 3.6 + t * 4 - 0.05 * p[0] * p[0] * (1 - t * 0.5) - 0.5 * t * Math.sin(p[0] * 1.2)) - 0.4, Math.abs(p[0]) - 5 - t * 2.4, p[1] - 31, 4.4 - p[1]) * 0.65; });
  // pernas
  lados(s => {
    const z = s > 0 ? 1.6 : -1.2;
    add_('x', M.acoEsc, p => cone(p, v(s * 2.5, 17, 0), v(s * 3, 9.4, z * 0.7), 2.4, 1.8)); add_('x', M.aco, p => cone(p, v(s * 3, 8.6, z), v(s * 3.2, 2.8, z * 0.8), 1.95, 1.45));
    add_('x', M.placa, p => elip(p, v(s * 3, 9.4, z + 1), v(1.7, 1.7, 1.5))); add_('x', M.placaEsc, p => elip(p, v(s * 3.3, 1.3, z + 1.4), v(1.9, 1.4, 3.1)));
    add_('x', M.placa, p => cone(p, v(s * 3.2, 6.8, z + 1.5), v(s * 3.3, 3, z + 1.3), 0.7, 0.4));
    // saiote de placas
    for (const [y, w] of [[17.6, 2.7], [15.4, 2.9]]) add_('x', y > 16 ? M.placa : M.placaEsc, p => elip(p, v(s * 4.2, y, 0.4), v(w, 1.9, 3.6)));
  });
  // tronco
  add_('x', M.aco, p => elip(p, v(0, 21.4, 0), v(4.4, 4.4, 3.2))); add_('x', M.aco, p => elip(p, v(0, 26.6, 0.4), v(5.7, 5, 3.9)));
  add_('x', M.tabardo, p => { const t = Math.max(0, Math.min(1, (24 - p[1]) / 16)); return Math.max(Math.abs(p[2] - 3.4 - t * 0.9 - 0.2 * Math.sin(p[0] * 1.7) * t) - 0.35, Math.abs(p[0]) - 2.5 - t * 0.5, p[1] - 24, 8.4 - p[1]) * 0.7; });
  add_('x', M.placaEsc, p => Math.max(elip(p, v(0, 19.6, 0), v(4.9, 1.2, 3.9)), -9)); add_('x', M.placa, p => elip(p, v(0, 19.6, 3.9), v(1.2, 1.2, 0.6)));
  add_('x', M.placa, p => elip(p, v(0, 27, 4), v(2, 2, 0.8))); add_('x', M.sol, p => elip(p, v(0, 27, 4.6), v(1.05, 1.05, 0.5)));
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; add_('x', M.placa, p => cone(p, v(Math.cos(a) * 1.8, 27 + Math.sin(a) * 1.8, 3.9), v(Math.cos(a) * 3.3, 27 + Math.sin(a) * 3.1, 3.5), 0.45, 0.12)); }
  add_('x', M.placaEsc, p => elip(p, v(0, 31, 0.3), v(3.4, 1.5, 3.1)));
  // ombreiras em três placas e braços
  lados(s => {
    add_('x', M.placaEsc, p => elip(p, v(s * 7.4, 26.4, 0.2), v(2.7, 1.9, 2.9))); add_('x', M.placa, p => elip(p, v(s * 7.1, 28.4, 0.2), v(3.2, 2.3, 3.4))); add_('x', M.aco, p => elip(p, v(s * 5.9, 30.2, 0.1), v(2.4, 1.6, 2.7)));
  });
  corrente(add_, M.acoEsc, [v(7.8, 26, 0.3), v(9.4, 21, 0.6), v(9.6, 19.4, 4.6)], [1.75, 1.45, 1.4], 'x'); add_('x', M.placa, p => cone(p, v(9.5, 20, 2), v(9.6, 19.4, 4.4), 1.8, 1.6)); add_('x', M.placaEsc, p => elip(p, v(9.6, 19.4, 5.8), v(1.6, 1.6, 1.5)));
  corrente(add_, M.acoEsc, [v(-7.8, 26, 0.3), v(-9.2, 21, 2), v(-7.4, 19.6, 5.4)], [1.75, 1.45, 1.4], 'x');
  // elmo fechado, com viseira em cruz e crista de sol
  add_('x', M.aco, p => elip(p, v(0, 35.6, 0.2), v(3.3, 3.9, 3.5))); add_('x', M.placa, p => Math.max(elip(p, v(0, 35, 0.5), v(3.6, 3.6, 3.9)), 0.4 - p[2], p[1] - 36.4)); add_('x', M.placaEsc, p => Math.max(elip(p, v(0, 35.8, 0.2), v(3.6, 4.2, 3.8)), Math.abs(p[0]) - 0.5));
  add_('x', M.fresta, p => Math.max(elip(p, v(0, 35.1, 0.5), v(3.85, 3.85, 4.15)), Math.abs(p[1] - 35.7) - 0.5, Math.abs(p[0]) - 2.5, 1 - p[2]));
  add_('x', M.fresta, p => Math.max(elip(p, v(0, 35, 0.5), v(3.85, 3.85, 4.15)), Math.abs(p[0]) - 0.34, Math.abs(p[1] - 33.8) - 1.3, 1 - p[2])); lados(s => add_('x', M.sol, p => elip(p, v(s * 1.2, 35.7, 4.4), v(0.6, 0.42, 0.5))));
  // penacho macio na crista e disco de sol atrás do elmo
  for (let i = 0; i < 6; i++) { const a = PI * (0.3 + 0.62 * i / 5), y = 35.6 + Math.sin(a) * 5, z = Math.cos(a) * 4.9; add_('pele', i & 1 ? M.capa : M.capaEsc, p => elip(p, v(0, y, z), v(0.95, 1.7, 1.7))); }
  // escudo: gota com borda dourada e sol em relevo
  const esc = (r, z, e) => p => { const x = p[0] + 8.2, y = p[1] - 18.4, w = y > 0 ? 1 : 1 + 0.42 * (-y / 8); const q = Math.hypot(x * w, y > 0 ? y * 1.12 : y * 0.72); return Math.max(q - r, Math.abs(p[2] - z + 0.045 * x * x) - e) * 0.72; };
  add_('x', M.placaEsc, esc(6.4, 7, 0.5)); add_('x', M.tabardo, esc(5.4, 7.3, 0.5)); add_('x', M.placa, p => elip(p, v(-8.2, 18.8, 7.9), v(2, 2, 0.8))); add_('x', M.sol, p => elip(p, v(-8.2, 18.8, 8.5), v(1, 1, 0.5)));
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; add_('x', M.placa, p => cone(p, v(-8.2 + Math.cos(a) * 2, 18.8 + Math.sin(a) * 2, 7.8), v(-8.2 + Math.cos(a) * 4, 18.8 + Math.sin(a) * 4, 7.4), 0.5, 0.12)); }
  // lança
  add_('x', M.madeira, p => caixa(v(9.6, 1.4, 5.8), v(9.6, 41, 5.8), 0.5, 0.5, 0.3)(p)); add_('x', M.placa, p => elip(p, v(9.6, 41, 5.8), v(1.3, 1.1, 1.3))); add_('x', M.placaEsc, p => elip(p, v(9.6, 1.6, 5.8), v(0.8, 1.2, 0.8)));
  add_('x', M.aco, p => cone(p, v(9.6, 42.4, 5.8), v(9.6, 50, 5.8), 1.35, 0.12)); add_('x', M.sol, p => cone(p, v(9.6, 43, 6.6), v(9.6, 47.4, 6.2), 0.5, 0.12)); lados(s => add_('x', M.placa, p => cone(p, v(9.6 + s * 0.8, 41.6, 5.8), v(9.6 + s * 3, 43.8, 5.8), 0.6, 0.12)));
  return fim(S, 19, 52);
}

// Grifo Dourado: corpo de leão, peito e cabeça de águia, asas meio abertas feitas de penas
function grifoDourado() {
  const { S, add_ } = cena();
  // corpo de leão
  add_('pele', M.pelo, p => elip(p, v(0, 13.4, -7), v(4.5, 4.7, 5.6))); add_('pele', M.pelo, p => elip(p, v(0, 13.6, -1), v(4, 4.1, 6))); add_('pele', M.pelo, p => elip(p, v(0, 15.2, 4.4), v(4.9, 5.4, 4.8)));
  corrente(add_, M.pelo, [v(0, 14.6, -11.6), v(1, 12.4, -16), v(2.4, 14.6, -19.4), v(3, 19, -20)], [1.2, 0.9, 0.75, 0.7], 'x'); add_('x', M.peloEsc, p => elip(p, v(3.1, 21, -20), v(1.7, 2.6, 1.7)));
  lados(s => {
    add_('pele', M.pelo, p => elip(p, v(s * 3.6, 11.4, -7.6), v(2.5, 4.4, 3.8))); add_('x', M.pelo, p => cone(p, v(s * 4.2, 8, -9), v(s * 4.2, 3.6, -10.6), 1.7, 1.15)); add_('x', M.pelo, p => cone(p, v(s * 4.2, 3.6, -10.6), v(s * 4.3, 1.4, -8.8), 1.15, 1.2)); add_('x', M.peloEsc, p => elip(p, v(s * 4.3, 1.1, -7.8), v(1.7, 1.1, 2.3)));
    // patas de águia na frente
    const z = s > 0 ? 7.4 : 5; add_('pele', M.pluma, p => cone(p, v(s * 3.4, 13, 5.2), v(s * 3.9, 7.4, z - 0.6), 2.5, 1.5)); add_('x', M.bico, p => cone(p, v(s * 3.9, 7, z - 0.6), v(s * 3.9, 1.6, z), 0.95, 0.8));
    for (const [d, q] of [[-1.5, 2.6], [0, 3.2], [1.5, 2.6]]) { add_('x', M.bico, p => cone(p, v(s * 3.9, 1.3, z), v(s * 3.9 + d, 0.8, z + q), 0.8, 0.55)); add_('x', M.garra, p => cone(p, v(s * 3.9 + d, 0.9, z + q), v(s * 3.9 + d * 1.3, 0.2, z + q + 1.4), 0.45, 0.1)); }
  });
  // peito e pescoço emplumados: fileiras de penas claras
  add_('pele', M.creme, p => cone(p, v(0, 16.6, 6), v(0, 25, 8.4), 4.3, 3)); add_('pele', M.creme, p => elip(p, v(0, 27, 9.2), v(3.2, 3.1, 3.5)));
  for (let r = 0; r < 4; r++) for (let i = -2; i <= 2; i++) { const a = (i + (r & 1) * 0.5) * 0.5, R = 4.5 - r * 0.32, y = 15.4 + r * 2.4, z = 5.9 + r * 0.7; add_('x', r & 1 ? M.creme : M.cremeEsc, p => cone(p, v(Math.sin(a) * R, y + 1.4, z + Math.cos(a) * R - 0.5), v(Math.sin(a) * R * 1.12, y - 1.3, z + Math.cos(a) * R * 1.02), 1.05, 0.3)); }
  for (const [x, y, z, h] of [[0, 29, 6.6, 3.8], [-1.6, 28.2, 6.6, 3.2], [1.6, 28.2, 6.6, 3.2], [0, 26, 5.2, 3.4]]) add_('pele', M.creme, p => cone(p, v(x, y, z), v(x * 1.4, y - h * 0.1, z - h), 1.35, 0.6));
  // cabeça: sobrancelha brava, olho e bico em gancho
  lados(s => { add_('x', M.garra, p => elip(p, v(s * 2.3, 27.6, 11.2), v(0.75, 0.8, 0.8))); add_('x', M.sol, p => elip(p, v(s * 2.55, 27.6, 11.6), v(0.5, 0.52, 0.5))); add_('x', M.cremeEsc, p => cone(p, v(s * 2.7, 29, 9.6), v(s * 1.3, 28.5, 12.6), 0.75, 0.4)); add_('x', M.pluma, p => cone(p, v(s * 2, 29.2, 7.8), v(s * 2.7, 31.6, 6), 1, 0.4)); });
  add_('x', M.bico, p => cone(p, v(0, 26.9, 12), v(0, 26, 14.6), 1.75, 1.05)); add_('x', M.bico, p => cone(p, v(0, 26, 14.6), v(0, 23.9, 15.4), 1, 0.12)); add_('x', M.placaEsc, p => cone(p, v(0, 25.4, 12), v(0, 24.7, 13.8), 1.05, 0.4));
  // asas erguidas: osso, coberteiras e penas compridas em leque
  lados(s => {
    const o = v(s * 3.8, 18.6, 1.4), c = v(s * 9.6, 28, 1), k = v(s * 15, 32.6, 0.4);
    add_('x', M.pluma, p => cone(p, o, c, 2, 1.5)); add_('x', M.pluma, p => cone(p, c, k, 1.5, 0.9));
    const pena = (a, b, w, m) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), u = d.map(q => q / L), n0 = [0, 0.2, 0.98], dt = n0[0] * u[0] + n0[1] * u[1] + n0[2] * u[2], n = n0.map((q, i) => q - dt * u[i]), nl = Math.hypot(...n); n.forEach((q, i) => (n[i] = q / nl));
      add_('x', m, p => { const q = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], t = q[0] * u[0] + q[1] * u[1] + q[2] * u[2], e = q[0] * n[0] + q[1] * n[1] + q[2] * n[2], l = Math.sqrt(Math.max(0, q[0] ** 2 + q[1] ** 2 + q[2] ** 2 - t * t - e * e)), g = Math.max(0, Math.min(1, t / L)), W = w * (g < 0.7 ? 0.75 + g * 0.36 : 1 * Math.sqrt(Math.max(0, 1 - ((g - 0.7) / 0.3) ** 2))); return Math.max(l - W, Math.abs(e) - 0.32, -t, t - L) * 0.7; }); };
    for (let i = 0; i < 8; i++) { const t = i / 7, a = t < 0.5 ? mistura(o, c, 0.25 + t * 1.5) : mistura(c, k, (t - 0.5) * 2), g = -1.25 + t * 1.75, L = 11.5 + t * 6.5; pena(a, v(a[0] + s * Math.cos(g) * L * 0.8, a[1] + Math.sin(g) * L, a[2] - 1.4 - (i & 1) * 0.5), 1.9, i & 1 ? M.penaC : M.penaE); }
    for (let i = 0; i < 7; i++) { const t = i / 6, a = t < 0.5 ? mistura(o, c, 0.2 + t * 1.6) : mistura(c, k, (t - 0.5) * 1.9), g = -1.15 + t * 1.6, L = 6.4 + t * 2.4; pena(v(a[0], a[1] + 0.4, a[2] + 0.8), v(a[0] + s * Math.cos(g) * L * 0.8, a[1] + Math.sin(g) * L, a[2] - 0.6), 1.8, i & 1 ? M.pluma : M.plumaEsc); }
  });
  return fim(S, 33, 54);
}

module.exports = {
  golem_brasa: { f: golemBrasa, sombra: [18, 6.5] }, cavaleiro_solar: { f: cavaleiroSolar, sombra: [13, 5] }, grifo_dourado: { f: grifoDourado, sombra: [20, 7] },
};
