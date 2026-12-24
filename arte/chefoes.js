// KROMATIKE: os quatro chefões de raid (gigantes) e seus filhotes, os mascotes cosméticos.
// Usado por arte/monstros.js. Olham para +z (frente), y para cima. "esc" menor = mais pixels: o gigante não é um monstro pequeno esticado.
const B = require('../src/boneco');
const { v, sdEllipsoid: elip, sdRoundCone: cone, sdRoundBox: caixaR, material: mat, emissivo, cena } = B.FORMAS;
const { tri, anel, anelDeitado, cristal, corrente, lados, fim } = require('./monstros-finais').FERRAMENTAS;
const PI = Math.PI, cos = Math.cos, sin = Math.sin;
const metal = (c, o = {}) => mat(c, { tipo: 'metal', ...o }), couro = (c, o = {}) => mat(c, { tipo: 'couro', ...o });
const girar = (a, r, y = 0) => v(cos(a) * r, y, sin(a) * r);
const pronto = (S, raio, alto) => { S.pessoa = true; return fim(S, raio, alto); };
const VAZIO = mat('#120c16', { luz: '#120c16', base: '#120c16', sombra: '#120c16' });

// ---------- Zenkar, o Escaravelho do Sol ----------
function escaravelho() {
  const { S, add_ } = cena();
  const casca = metal('#8a5a24', { brilho: '#ffe9a0' }), cascaEsc = metal('#54341a'), ouro = metal('#e6b645', { brilho: '#fffbe0' }), ouroEsc = metal('#a3752a'), jade = metal('#2f8a86', { brilho: '#c4fff0' }), jadeEsc = metal('#1c5558');
  const sol = emissivo('#ffc23c'), solClaro = emissivo('#ffe98a'), olho = emissivo('#ff7a2c');
  // abdômen e élitros: cúpula dupla com nervuras de ouro
  add_('x', cascaEsc, p => elip(p, v(0, 17, -8), v(20, 9, 24)));
  lados(s => {
    add_('x', casca, p => Math.max(elip(p, v(s * 1.2, 21, -9), v(20.5, 16, 25)), -s * p[0] + 0.7));
    for (const [x, a, b] of [[6, 17, -29], [11.6, 14, -27], [16.4, 8, -22]]) corrente(add_, ouro, [0, 1, 2, 3, 4, 5, 6].map(i => { const z = a + (b - a) * i / 6, k = 1 - ((x - 1.2) / 20.5) ** 2 - ((z + 9) / 25) ** 2; return v(s * x, 21 + 16 * Math.sqrt(Math.max(0.02, k)), z); }), [0.5, 0.75, 0.85, 0.85, 0.8, 0.65, 0.4], 'x');
    for (const [x, z, r] of [[8.8, 4, 2.1], [9.4, -6, 2.5], [8.8, -16, 2.1]]) { const y = 21 + 16 * Math.sqrt(1 - ((x - 1.2) / 20.5) ** 2 - ((z + 9) / 25) ** 2); add_('x', ouroEsc, p => elip(p, v(s * x, y - 0.4, z), v(r + 0.8, 1.2, r + 0.8))); add_('x', jade, p => elip(p, v(s * x, y + 0.2, z), v(r, 1.5, r))); }
    // borda serrilhada da casca
    for (let i = 0; i < 8; i++) { const a = -0.55 + i * 0.27, x = 21 * cos(a), z = -9 - 25 * sin(a); add_('x', ouroEsc, p => cone(p, v(s * x * 0.96, 17, z * 0.98), v(s * (x + 2.4), 14.4, z * 1.03 - 1.4), 1.5, 0.3)); }
  });
  // tórax: escudo de jade com sol gravado
  add_('x', jade, p => elip(p, v(0, 23, 15.6), v(17.6, 13, 9.4))); add_('x', ouro, p => Math.abs(elip(p, v(0, 23, 15.2), v(18.2, 13.6, 9))) - 0.35 + Math.max(0, Math.abs(p[2] - 10.4) - 1.1));
  add_('x', ouro, p => elip(p, v(0, 32.6, 20.6), v(3.4, 2.6, 2))); add_('x', sol, p => elip(p, v(0, 33.2, 21.4), v(2.2, 1.8, 1.7)));
  for (let i = 0; i < 9; i++) { const a = PI * (0.02 + i * 0.12); add_('x', ouro, p => cone(p, v(cos(a) * 4.6, 31.4 + sin(a) * 2.4, 21.6 - sin(a) * 1.6), v(cos(a) * 8.6, 30.6 + sin(a) * 5, 20.6 - sin(a) * 5), 0.7, 0.15)); }
  lados(s => { add_('x', jadeEsc, p => elip(p, v(s * 13.4, 25, 18.6), v(3.2, 4.8, 3))); add_('x', ouro, p => cone(p, v(s * 15.6, 29, 15), v(s * 21.4, 36.4, 14.4), 2.1, 0.3)); add_('x', ouro, p => cone(p, v(s * 17, 24, 16), v(s * 23.4, 27, 17), 1.7, 0.3)); });
  // cabeça: pá dentada, olhos, mandíbulas e o grande chifre bifurcado
  add_('x', cascaEsc, p => elip(p, v(0, 18.6, 25.6), v(10.4, 7.6, 6.4))); add_('x', casca, p => elip(p, v(0, 20.4, 26.6), v(8.6, 6, 5.8)));
  for (let i = 0; i < 7; i++) { const a = PI * (0.12 + i * 0.1267); add_('x', i % 2 ? ouroEsc : ouro, p => cone(p, v(cos(a) * 7, 16.4, 28 + sin(a) * 2.6), v(cos(a) * 11.6, 14.6, 29 + sin(a) * 8.4), 2.1, 0.5)); }
  lados(s => {
    add_('x', VAZIO, p => elip(p, v(s * 6.2, 22.6, 29.4), v(2.7, 2.2, 2.2))); add_('x', olho, p => elip(p, v(s * 6.5, 22.4, 30.6), v(1.9, 1.1, 1.4))); add_('x', casca, p => cone(p, v(s * 2.6, 23.4, 32), v(s * 9.6, 27, 28), 1.5, 2));
    corrente(add_, cascaEsc, [v(s * 5, 13.6, 29), v(s * 10.6, 11.4, 34.6), v(s * 9.6, 10.8, 40.6), v(s * 4.4, 10.6, 43)], [2.6, 2.2, 1.6, 0.4], 'x'); for (const [x, z] of [[8.6, 36], [7.8, 39.4]]) add_('x', ouro, p => cone(p, v(s * x, 11, z), v(s * (x - 3), 10.6, z + 0.8), 0.9, 0.15));
    corrente(add_, ouroEsc, [v(s * 7.6, 25, 27.4), v(s * 13, 31, 32), v(s * 19, 32.6, 34)], [0.7, 0.6, 0.5], 'x'); for (let i = 0; i < 3; i++) add_('x', ouro, p => cone(p, v(s * 18.6, 32.4, 33.8), v(s * (22 + i), 34.6 - i * 2.4, 35 + i * 0.8), 0.7, 0.3));
  });
  corrente(add_, casca, [v(0, 24, 28), v(0, 30, 34), v(0, 38, 37.4), v(0, 46, 36.6)], [4.2, 3.4, 2.7, 2.2], 'x'); for (const [y, z, r] of [[27, 31, 4.1], [33.6, 35.6, 3.4], [41, 37.3, 2.8]]) add_('x', ouro, p => elip(p, v(0, y, z), v(r, 0.9, r)));
  lados(s => corrente(add_, ouro, [v(0, 45.6, 36.6), v(s * 4.4, 50.6, 34.6), v(s * 5.6, 56.6, 31)], [2.1, 1.6, 0.25], 'x'));
  // seis patas articuladas com espinhos
  for (const [z, zf, x0, xj, yj, xf] of [[17, 29, 13, 25, 21, 31], [2, 2, 17, 31, 23, 38], [-14, -26, 16, 28, 21, 34]]) lados(s => {
    add_('x', cascaEsc, p => cone(p, v(s * x0, 14, z), v(s * xj, yj, (z + zf) / 2), 3.4, 2.5)); add_('x', ouro, p => elip(p, v(s * xj, yj, (z + zf) / 2), v(3.1, 3.1, 3.1))); add_('x', casca, p => cone(p, v(s * xj, yj, (z + zf) / 2), v(s * xf, 3.4, zf), 2.5, 1.5));
    for (const t of [0.35, 0.62]) { const x = xj + (xf - xj) * t, y = yj + (3.4 - yj) * t, zz = (z + zf) / 2 + (zf - z) / 2 * t; add_('x', ouroEsc, p => cone(p, v(s * x, y, zz), v(s * (x + 4), y + 1.6, zz), 1, 0.15)); }
    for (const d of [-1, 1]) add_('x', ouroEsc, p => cone(p, v(s * xf, 3, zf), v(s * (xf + 3.6), 0.5, zf + d * 2.6), 1.3, 0.25));
  });
  // o sol que ele carrega: braços de ouro, anel e disco em chamas
  lados(s => { corrente(add_, ouroEsc, [v(s * 5, 35, -4), v(s * 13, 45, -6), v(s * 15.6, 56, -6), v(s * 12.6, 64, -6)], [2.2, 1.9, 1.7, 1.1], 'x'); add_('x', jade, p => elip(p, v(s * 13.6, 46, -5.6), v(2.4, 2.4, 2.4))); });
  add_('x', ouro, anel(v(0, 58, -6), 13.4, 1.3)); add_('x', sol, p => elip(p, v(0, 58, -6), v(10.4, 10.4, 5.4))); add_('x', solClaro, p => elip(p, v(0, 58, -2.8), v(7.2, 7.2, 3.6)));
  for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, k = i % 2 ? 19.4 : 23.6; add_('x', i % 2 ? ouro : sol, p => cone(p, v(cos(a) * 14, 58 + sin(a) * 14, -6), v(cos(a + 0.06) * k, 58 + sin(a + 0.06) * k, -6), i % 2 ? 1.5 : 1.8, 0.2)); }
  return pronto(S, 46, 83);
}

// ---------- Thalgor, o Terror da Maré Funda ----------
function polvo() {
  const { S, add_ } = cena();
  const pele = couro('#2d6f9e', { luz: '#5ea6cc' }), peleEsc = couro('#1d4468'), claro = couro('#8fc3d6', { brilho: '#ffffff' }), ventosa = mat('#f0c9b4', { brilho: '#ffffff' }), coral = mat('#e06a5c', { brilho: '#ffd0c0' }), coralEsc = mat('#96393f');
  const olho = emissivo('#ffd84a'), luz = emissivo('#6ff2ff'), espuma = mat('#d6f3fb', { brilho: '#ffffff', luz: '#ffffff' }), agua = mat('#2a7fb4', { brilho: '#dffaff', luz: '#5cb4dc' }), aguaClara = mat('#6cc0e4', { luz: '#b8ecff' }), ferro = metal('#5c6470', { brilho: '#dfe8f4' }), ferrugem = metal('#7c4a34'), concha = metal('#c9b98e', { brilho: '#fff6d8' });
  // poça de onde ele sai
  add_('x', agua, p => { const a = Math.atan2(p[2], p[0]), R = 39 + 2.4 * sin(a * 5 + 1) + 1.6 * sin(a * 9); return Math.max((Math.hypot(p[0], p[2]) - R) * 0.8, Math.abs(p[1]) - 0.7); });
  for (let k = 0; k < 5; k++) for (let i = 0; i < 9; i++) { const g = t => { const a = k / 5 * PI * 2 + t * 0.19, R = 37.5 - t * 2.1; return v(cos(a) * R, 0.75, sin(a) * R); }; add_('x', i < 3 ? espuma : aguaClara, p => cone(p, g(i), g(i + 1), 1.15 - i * 0.1, 1.05 - i * 0.1)); }
  for (const [x, z, r] of [[30, 26, 1.3], [33, 20, 0.9], [-24, 31, 1.2], [-30, 24, 0.8], [8, 40, 1.1], [-38, 6, 1.2]]) add_('x', espuma, p => elip(p, v(x, 1.2, z), v(r, r, r)));
  // corpo e manto
  add_('pele', pele, p => elip(p, v(0, 16, 1), v(17, 14, 16))); add_('pele', pele, p => elip(p, v(0, 33, -2), v(15, 15, 14.6))); add_('pele', pele, p => elip(p, v(0, 51, -9), v(17.6, 20, 17))); add_('pele', pele, p => elip(p, v(0, 65, -17), v(11.4, 11, 12)));
  for (const [x, y, z, r] of [[6, 66, -3.4, 2.6], [-8, 60, 4, 3], [10, 54, 5, 2.4], [-3, 56, 8, 2.2], [12.6, 63, -3, 2], [-13.6, 50, 3.6, 2.2], [2, 71, -8, 2]]) add_('x', peleEsc, p => elip(p, v(x, y, z), v(r, r, r * 0.9)));
  for (const [x, y, z] of [[3.4, 61.4, 7.2], [-6, 66.6, 0], [8, 59.4, 5], [-11.4, 55, 5.2], [0, 67.4, 0]]) add_('x', luz, p => elip(p, v(x, y, z), v(1.1, 1.1, 1)));
  // crista de coral
  for (const [x, y, z, dx, dy, k] of [[0, 74, -16, 0, 13, 1], [-7, 72, -15, -6, 10, 0.9], [7, 72, -15, 6, 10, 0.9], [-12, 66, -14, -10, 7, 0.75], [12, 66, -14, 10, 7, 0.75]]) { add_('x', coral, p => cone(p, v(x, y, z), v(x + dx, y + dy, z - 3), 2.3 * k, 1.1 * k)); lados(s => add_('x', coralEsc, p => cone(p, v(x + dx * 0.55, y + dy * 0.55, z - 1.6), v(x + dx * 0.7 + s * 4 * k, y + dy * 0.95, z), 1.2 * k, 0.6 * k))); }
  // olhos sob pálpebras pesadas
  lados(s => {
    add_('x', peleEsc, p => elip(p, v(s * 9.4, 38.4, 8.8), v(6.6, 6, 5.4))); add_('x', olho, p => elip(p, v(s * 9.8, 38, 11.8), v(4.6, 4, 3.4))); add_('x', VAZIO, p => elip(p, v(s * 10, 38, 14.8), v(3, 0.9, 0.9)));
    add_('x', pele, p => cone(p, v(s * 2.8, 40.4, 13.6), v(s * 14.4, 45, 9.4), 2.6, 2.9)); add_('x', coral, p => cone(p, v(s * 13.4, 46.6, 9), v(s * 19.4, 52, 7), 1.7, 0.3)); add_('x', coral, p => cone(p, v(s * 8.8, 46, 12), v(s * 11.6, 51.4, 12.6), 1.4, 0.3));
  });
  // bico e barba de tentáculos curtos
  add_('x', VAZIO, p => elip(p, v(0, 25, 13), v(6.4, 5.4, 4.4))); add_('x', concha, p => cone(p, v(0, 29.4, 13), v(0, 23, 20.4), 4.2, 0.7)); add_('x', concha, p => cone(p, v(0, 20.6, 13), v(0, 22.4, 18.4), 3, 0.6));
  for (let i = 0; i < 7; i++) { const x = -9 + i * 3; if (Math.abs(x) < 1) continue; corrente(add_, i % 2 ? peleEsc : pele, [v(x, 23, 13.6 - Math.abs(x) * 0.25), v(x * 1.15, 15, 18), v(x * 1.35 + (i % 2 ? 1.4 : -1.2), 8, 19), v(x * 1.5, 4.4, 22)], [2.2, 1.8, 1.3, 0.5], 'x'); }
  // tentáculos: fn devolve o ponto; ventosas do lado de baixo
  const tent = (pts, r0, r1) => {
    const N = 16, at = t => { const k = Math.min(pts.length - 1.001, t * (pts.length - 1)), i = Math.floor(k), f = k - i, P = j => pts[Math.max(0, Math.min(pts.length - 1, j))]; return [0, 1, 2].map(e => { const a = P(i - 1)[e], b = P(i)[e], c = P(i + 1)[e], d = P(i + 2)[e]; return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f); }); };
    const Q = Array.from({ length: N + 1 }, (_, i) => at(i / N)), R = i => r0 + (r1 - r0) * i / N; corrente(add_, pele, Q, Q.map((_, i) => R(i)), 'x');
    for (let i = 2; i < N; i++) { const a = Q[i - 1], b = Q[Math.min(N, i + 1)], d = v(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = Math.hypot(...d) || 1, r = R(i); let n = v(d[1] / L, -d[0] / L, 0.25); const m = Math.hypot(...n) || 1; n = n.map(q => q / m * (Q[N][0] < 0 ? -1 : 1)); const c = v(Q[i][0] + n[0] * r * 0.82, Q[i][1] + n[1] * r * 0.82, Q[i][2] + n[2] * r * 0.82 + r * 0.35); add_('x', ventosa, p => elip(p, c, v(r * 0.42, r * 0.42, r * 0.42))); }
    for (let i = 1; i < N; i += 3) add_('x', peleEsc, p => elip(p, v(Q[i][0], Q[i][1] + R(i) * 0.75, Q[i][2] - R(i) * 0.4), v(R(i) * 0.55, R(i) * 0.4, R(i) * 0.6)));
    return Q[N];
  };
  tent([v(13, 12, 4), v(27, 10, 9), v(38, 24, 9), v(39, 44, 5), v(31, 58, 3), v(24, 57, 4), v(26, 50, 5)], 6, 1.3); tent([v(-13, 12, 4), v(-27, 9, 8), v(-40, 20, 7), v(-43, 40, 2), v(-39, 56, 0), v(-45, 66, 0)], 6, 1.5);
  tent([v(11, 9, 10), v(20, 5, 21), v(28, 4, 29), v(35, 7, 26), v(37, 14, 22), v(33, 17, 21)], 5, 1.1); tent([v(-10, 9, 11), v(-17, 5, 23), v(-15, 4, 33), v(-6, 5, 38), v(-1, 10, 37), v(-4, 14, 35)], 5, 1.1);
  tent([v(14, 12, -8), v(30, 9, -14), v(41, 18, -16), v(46, 32, -14), v(43, 41, -12)], 5.2, 1.2); tent([v(-14, 12, -8), v(-29, 8, -15), v(-37, 13, -20), v(-40, 26, -20), v(-35, 32, -18)], 5.2, 1.2);
  // âncora presa no tentáculo erguido, com corrente
  add_('x', ferro, p => cone(p, v(-45, 68, 1), v(-45, 46, 6), 1.5, 1.7)); add_('x', ferrugem, p => cone(p, v(-50, 64, 1.6), v(-40, 64, 1.6), 1.1, 1.1)); add_('x', ferro, anel(v(-45, 71, 1), 2.8, 0.8));
  corrente(add_, ferro, [v(-55, 53, 5), v(-52, 47.6, 6), v(-45, 45.4, 6.4), v(-38, 47.6, 6), v(-35, 53, 5)], [0.5, 1.7, 2.1, 1.7, 0.5], 'x'); lados(s => add_('x', ferrugem, p => cone(p, v(-45 + s * 9.4, 51.6, 5), v(-45 + s * 6.2, 53.4, 5), 1.5, 0.3)));
  return pronto(S, 60, 90);
}

// ---------- Vorgath, o Dragão de Ossos ----------
function dragaoDeOssos() {
  const { S, add_ } = cena();
  const osso = mat('#ddd0b4', { brilho: '#fffaf0' }), ossoEsc = mat('#a08c72'), ossoVelho = mat('#75624f'), chifre = metal('#4a3a5c', { brilho: '#c8a8ff' }), memb = couro('#5b2f86', { brilho: '#d9a6ff' }), membEsc = couro('#3b1c5c');
  const alma = emissivo('#c06cff'), almaClara = emissivo('#f0d0ff'), ferro = metal('#6a6478', { brilho: '#ece4ff' });
  // coluna: do rabo ao pescoço
  const espinha = [v(-20, 4, -34), v(-12, 7, -34), v(-4, 14, -28), v(0, 24, -20), v(0, 32, -9), v(0, 37, 3), v(0, 43, 13), v(0, 52, 19), v(0, 61, 20), v(0, 67, 23)];
  for (let i = 0; i < espinha.length - 1; i++) for (const t of [0, 0.5]) {
    const a = espinha[i], b = espinha[i + 1], c = v(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t), g = i < 1 ? 1.5 : i < 3 ? 2.4 : i < 6 ? 3.6 : 2.9;
    add_('x', osso, p => elip(p, c, v(g, g * 0.92, g))); add_('x', ossoEsc, p => cone(p, c, v(c[0], c[1] + g * 1.5, c[2] - g * (i < 6 ? 1.1 : 1.5)), g * 0.62, 0.25)); lados(s => add_('x', ossoEsc, p => cone(p, c, v(c[0] + s * g * 1.7, c[1] + 0.4, c[2]), g * 0.45, 0.3)));
  }
  corrente(add_, ossoVelho, espinha, [1, 1.4, 1.9, 2.4, 2.6, 2.6, 2.2, 1.9, 1.9, 1.9], 'x');
  corrente(add_, osso, [v(-20, 4, -34), v(-28, 4, -30), v(-34, 7, -24)], [1.5, 1.2, 0.8], 'x'); for (const [a, b] of [[v(-34, 7, -24), v(-42, 14, -20)], [v(-34, 7, -24), v(-41, 5, -16)], [v(-34, 7, -24), v(-36, 15, -26)]]) add_('x', chifre, p => cone(p, a, b, 1.8, 0.2));
  // caixa torácica com a alma acesa dentro
  for (let i = 0; i < 6; i++) { const z = -11 + i * 4.4, y = 31.4 + i * 1.35, w = [10, 12.6, 14, 14, 12.4, 9.6][i], h = [15, 18, 20, 20.6, 19, 15][i]; lados(s => corrente(add_, i % 2 ? osso : ossoEsc, [v(s * 1.6, y, z), v(s * w * 0.86, y - 2, z + 0.6), v(s * w, y - h * 0.5, z + 2), v(s * w * 0.72, y - h * 0.88, z + 3.6), v(s * 1.2, y - h, z + 4.4)], [1.6, 1.6, 1.45, 1.25, 0.9], 'x')); }
  corrente(add_, ossoEsc, [v(0, 17, -5), v(0, 18, 5), v(0, 24, 16)], [1.4, 1.9, 2.2], 'x');
  add_('x', alma, p => elip(p, v(0, 26, 3), v(6, 6.6, 8.4))); add_('x', almaClara, p => elip(p, v(0, 26.4, 5), v(3.6, 4.2, 6.8))); for (const [x, y, z, r] of [[5, 33, 0, 1.6], [-6, 21, 9, 1.4], [-4, 33, 9, 1.2], [6, 20, -3, 1.3]]) add_('x', alma, p => elip(p, v(x, y, z), v(r, r * 1.5, r)));
  // crânio
  add_('x', osso, p => elip(p, v(0, 70, 25), v(7.4, 6, 7.4))); add_('x', osso, p => cone(p, v(0, 69, 28), v(0, 64.4, 45), 5.6, 2.5)); add_('x', osso, p => cone(p, v(0, 64.6, 44.6), v(0, 60.6, 48.4), 2.4, 0.5)); for (const [y, z, h] of [[74, 28, 5], [71.6, 34, 4.2], [68.6, 40, 6.4]]) add_('x', chifre, p => cone(p, v(0, y, z), v(0, y + h, z - h * 0.35), 1.5, 0.15));
  add_('x', ossoEsc, p => cone(p, v(0, 61.6, 27), v(0, 54.4, 39.6), 4, 2.4)); add_('x', alma, p => cone(p, v(0, 64, 28), v(0, 59.6, 39), 3, 1.8)); add_('x', almaClara, p => elip(p, v(0, 60.6, 40), v(2.4, 2, 2.6)));
  lados(s => {
    add_('x', VAZIO, p => cone(p, v(s * 4.4, 70, 33), v(s * 6.2, 72, 28.4), 1.7, 2.1)); add_('x', alma, p => cone(p, v(s * 5.7, 69.8, 33.4), v(s * 7.7, 71.6, 29.6), 1.1, 1.6)); add_('x', almaClara, p => elip(p, v(s * 7.6, 70.8, 32), v(0.9, 0.8, 1))); add_('x', ossoEsc, p => cone(p, v(s * 2.6, 72, 34.6), v(s * 7.4, 75.2, 27), 1.3, 1.5)); corrente(add_, chifre, [v(s * 7, 75, 27), v(s * 11, 77.4, 21), v(s * 12, 78, 17)], [1.5, 1, 0.2], 'x'); add_('x', ossoEsc, p => cone(p, v(s * 5.6, 66, 27), v(s * 3, 63.4, 40), 1.7, 1)); add_('x', VAZIO, p => cone(p, v(s * 1.9, 66.2, 44.4), v(s * 2.3, 67, 42.4), 0.5, 0.35));
    for (let i = 0; i < 5; i++) { const z = 32 + i * 2.8; add_('x', ossoEsc, p => cone(p, v(s * (4.5 - i * 0.42), 64.4 - i * 0.75, z), v(s * (4.6 - i * 0.42), 60.4 - i * 0.75 - (i === 3 ? 2 : 0), z + 0.7), 0.95, 0.12)); if (i < 4) add_('x', osso, p => cone(p, v(s * (3.6 - i * 0.4), 58.8 - i * 1.7, z - 0.8), v(s * (3.8 - i * 0.4), 62.2 - i * 1.5, z), 0.8, 0.1)); }
    corrente(add_, chifre, [v(s * 5, 74.4, 23), v(s * 10.4, 80, 16), v(s * 15, 83, 8), v(s * 16.4, 89, 1)], [2.7, 2.3, 1.7, 0.25], 'x'); corrente(add_, chifre, [v(s * 6.6, 69, 21), v(s * 12.4, 69, 14.6), v(s * 14.6, 72, 8)], [2, 1.5, 0.25], 'x'); for (const t of [0.25, 0.45, 0.65]) add_('x', ferro, p => elip(p, v(s * (5 + 10 * t), 74.4 + 9 * t, 23 - 15 * t), v(2.8 - t, 1, 2.8 - t)));
    // asas rasgadas
    const o = v(s * 5, 37, 0), c = v(s * 24, 62, -9), d = [v(s * 49, 74, -14), v(s * 52, 50, -19), v(s * 42, 28, -23), v(s * 27, 17, -22)], q = v(s * 6, 24, -14);
    add_('x', osso, p => cone(p, o, v(s * 15, 46, -8), 3.4, 2.5)); add_('x', osso, p => cone(p, v(s * 15, 46, -8), c, 2.6, 2.3)); add_('x', ossoEsc, p => elip(p, v(s * 15, 46, -8), v(3.3, 3.3, 3.3))); add_('x', chifre, p => cone(p, c, v(s * 24, 72, -4), 2, 0.2));
    d.forEach((t, i) => { const m = v((c[0] + t[0]) / 2 + s * 1.4, (c[1] + t[1]) / 2 + 2.4, (c[2] + t[2]) / 2); add_('x', i % 2 ? ossoEsc : osso, p => cone(p, c, m, 1.7, 1.4)); add_('x', i % 2 ? ossoEsc : osso, p => cone(p, m, t, 1.4, 0.35)); add_('x', osso, p => elip(p, m, v(1.8, 1.8, 1.8))); });
    const mix3 = (a, b, k, w) => v((a[0] + b[0]) / 2 * k + c[0] * (1 - k) * 1 + (w || 0) * s, (a[1] + b[1]) / 2 * k + c[1] * (1 - k), (a[2] + b[2]) / 2 * k + c[2] * (1 - k));
    const pts = [...d, q]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], m = mix3(a, b, [0.62, 0.5, 0.66, 0.6][i]), a2 = mix3(a, a, 0.86), b2 = mix3(b, b, 0.8); add_('x', i % 2 ? membEsc : memb, tri(c, a2, m, 0.4)); add_('x', i % 2 ? membEsc : memb, tri(c, m, b2, 0.4)); }
    // patas
    add_('x', ossoVelho, p => elip(p, v(s * 9, 27, 11), v(4.6, 5, 4.6))); add_('x', osso, p => cone(p, v(s * 9.6, 27, 11), v(s * 16.6, 17.6, 9), 2.4, 2)); add_('x', ossoEsc, p => elip(p, v(s * 16.6, 17.4, 9), v(2.9, 2.9, 2.9))); add_('x', osso, p => cone(p, v(s * 16.6, 17, 9), v(s * 17.6, 4, 17), 2, 1.6)); add_('x', ossoEsc, p => elip(p, v(s * 17.6, 3.2, 17.6), v(3.2, 2.4, 3.4)));
    for (const k of [-1, 0, 1]) { add_('x', osso, p => cone(p, v(s * 17.6 + k * 2, 2.8, 19), v(s * 17.6 + k * 3.8, 3, 24), 1.4, 1.1)); add_('x', chifre, p => cone(p, v(s * 17.6 + k * 3.8, 3.2, 24), v(s * 17.6 + k * 4.4, 0.4, 28), 1.2, 0.15)); }
    add_('x', ossoVelho, p => elip(p, v(s * 7, 21, -20), v(5, 5, 5.4))); add_('x', osso, p => cone(p, v(s * 7.6, 21, -20), v(s * 18, 18, -12), 3, 2.3)); add_('x', ossoEsc, p => elip(p, v(s * 18, 18, -12), v(3.2, 3.2, 3.2))); add_('x', osso, p => cone(p, v(s * 18, 17, -12), v(s * 18.6, 5, -21), 2.2, 1.7)); add_('x', osso, p => cone(p, v(s * 18.6, 4.4, -21), v(s * 19.6, 2, -12.6), 1.9, 1.5));
    for (const k of [-1, 0, 1]) add_('x', chifre, p => cone(p, v(s * 19.6 + k * 2, 2.4, -12.4), v(s * 19.6 + k * 3.2, 0.4, -6.6), 1.4, 0.15));
  });
  for (const [y, z, h] of [[72, 17, 9], [65, 14, 10], [57, 13, 10], [49, 11, 9], [43, 6, 8]]) for (const k of [-1, 0, 1]) add_('x', k ? alma : almaClara, p => cone(p, v(k * 1.6, y, z), v(k * 3.4, y + h * (k ? 0.45 : 0.6), z - h * (k ? 0.8 : 0.95)), k ? 1.5 : 1.2, 0.15));
  // correntes partidas de quem tentou prendê-lo
  add_('x', ferro, anelDeitado(v(0, 54.6, 19), 5.6, 1.3)); for (let i = 0; i < 4; i++) add_('x', ferro, i % 2 ? anel(v(5.4 + i * 0.6, 50 - i * 3.4, 22), 1.9, 0.6) : (p => elip(p, v(5.4 + i * 0.6, 50 - i * 3.4, 22), v(0.7, 2.2, 1.4))));
  return pronto(S, 56, 92);
}

// ---------- Ignaroth, o Titã da Fornalha ----------
function tita() {
  const { S, add_ } = cena();
  const rocha = mat('#5e484a', { luz: '#94736a' }), rochaEsc = mat('#3a2d33', { luz: '#5e4850' }), basalto = mat('#241c22', { luz: '#41333a' }), ferro = metal('#6c5a52', { brilho: '#ffd9b0' }), ferroEsc = metal('#40322f'), ouro = metal('#d89a3c', { brilho: '#fff0c0' });
  const lava = emissivo('#ff6a22'), clara = emissivo('#ffc84a'), branca = emissivo('#fff0b0');
  const veia = (...q) => corrente(add_, lava, q, q.map((_, i) => 0.95 - i * 0.08), 'x');
  // pernas curtas e grossas
  lados(s => {
    add_('x', rocha, p => cone(p, v(s * 9, 27, -2), v(s * 13.4, 13, 0), 7.6, 6.6)); add_('x', rochaEsc, p => caixaR(p, v(s * 14, 6, 2), v(7.6, 5.4, 9), 2.4)); add_('x', ferro, p => caixaR(p, v(s * 14, 13.4, 1.4), v(7.8, 1.5, 8.2), 1)); for (const k of [-4.6, 0, 4.6]) add_('x', basalto, p => cone(p, v(s * 14 + k, 3.6, 11), v(s * 14 + k * 1.2, 1.4, 16), 2.3, 1));
    veia(v(s * 11, 25, 5.8), v(s * 14, 20, 7), v(s * 12.4, 15.6, 7.4));
  });
  add_('x', ferroEsc, p => caixaR(p, v(0, 29, 0), v(13, 4, 9), 2)); add_('x', ouro, p => caixaR(p, v(0, 29, 9.6), v(4.6, 4.6, 1.2), 1)); add_('x', lava, p => elip(p, v(0, 29, 11), v(2.4, 2.4, 1)));
  lados(s => { for (let i = 0; i < 3; i++) add_('x', ferro, p => caixaR(p, v(s * (4 + i * 4.4), 22.6 - (i % 2), 9.4 - i * 1.6), v(1.9, 5.4, 0.8), 0.7)); });
  // tronco: fornalha com grade
  add_('x', rocha, p => elip(p, v(0, 41, -1), v(16.6, 12.6, 12))); add_('x', rocha, p => elip(p, v(0, 54, -3), v(24, 14, 14))); add_('x', rochaEsc, p => elip(p, v(0, 62, -9), v(20, 11, 12)));
  add_('x', ferroEsc, p => { const a = Math.hypot(p[0], (p[1] - 47) * 1.05) - 11.6; return Math.max(a, Math.abs(p[2] - 9) - 4) * 0.8; }); add_('x', lava, p => { const a = Math.hypot(p[0], (p[1] - 47) * 1.05) - 9.2; return Math.max(a, Math.abs(p[2] - 10) - 3.8) * 0.8; }); add_('x', clara, p => elip(p, v(0, 45, 13.2), v(6.6, 5.8, 1.6))); add_('x', branca, p => elip(p, v(0, 43.4, 14), v(3.8, 3, 1.5)));
  for (const x of [-6, -2, 2, 6]) add_('x', ferro, p => cone(p, v(x, 47 - Math.sqrt(100 - x * x), 15), v(x, 47 + Math.sqrt(100 - x * x), 14.6), 0.8, 0.8)); add_('x', ferro, p => cone(p, v(-9.4, 47, 15.2), v(9.4, 47, 15.2), 0.9, 0.9));
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; add_('x', ouro, p => elip(p, v(cos(a) * 11.4, 47 + sin(a) * 10.8, 13), v(1.2, 1.2, 1))); }
  veia(v(12, 52, 10), v(17, 56, 8.6), v(20, 53, 8)); veia(v(-12, 54, 10), v(-15.6, 60, 7.4), v(-20, 59, 7)); veia(v(-9, 34, 9.4), v(-12, 38, 8.6), v(-14.6, 36, 7)); veia(v(9, 33, 9.4), v(13, 37, 8));
  // ombros-vulcão
  lados(s => {
    add_('x', rocha, p => elip(p, v(s * 27, 61, -3), v(11.6, 10.6, 11))); add_('x', rochaEsc, p => cone(p, v(s * 27, 66, -4), v(s * 28.6, 77, -6), 9, 5)); add_('x', lava, p => elip(p, v(s * 28.8, 80.8, -6.2), v(4.2, 1.8, 4.2))); add_('x', clara, p => elip(p, v(s * 28.8, 82, -6.2), v(2.8, 1.4, 2.8)));
    for (const [a, l] of [[0.4, 12], [1.6, 15], [2.7, 10]]) corrente(add_, lava, [v(s * 28.8 + cos(a) * 4.4, 80, -6.2 + sin(a) * 4.4), v(s * 28.4 + cos(a) * 7.4, 80 - l * 0.55, -5.4 + sin(a) * 7.4), v(s * 27.6 + cos(a) * 10, 80 - l, -4.4 + sin(a) * 10)], [1.6, 1.3, 0.8], 'x');
    for (const [dx, dz, h] of [[0, 0, 15], [2.4, 1.6, 9.6], [-2.4, 1, 10.6], [0.6, -2.4, 8.4]]) { add_('x', lava, p => cone(p, v(s * 28.8 + dx, 81, -6.2 + dz), v(s * 28.8 + dx * 1.7, 81 + h, -7 + dz), 2.2, 0.2)); add_('x', clara, p => cone(p, v(s * 28.8 + dx * 0.8, 81, -5 + dz), v(s * 28.8 + dx * 1.3, 81 + h * 0.55, -5.4 + dz), 1.5, 0.2)); } for (const [x, y, z] of [[24, 87, -3], [34.6, 86, -3], [31, 95.6, -5]]) add_('x', clara, p => elip(p, v(s * x, y, z), v(0.8, 0.9, 0.8)));
    for (const [x, y, z] of [[36, 64, 3], [35.4, 56, 5], [37.4, 59, -6]]) add_('x', basalto, p => cone(p, v(s * (x - 5), y, z), v(s * (x + 4), y + 5, z + 1), 3, 0.4));
    // braços e manoplas
    add_('x', rocha, p => cone(p, v(s * 31, 54, 0), v(s * 36, 39, 5), 7.4, 6.4)); veia(v(s * 33.6, 52, 7.4), v(s * 37, 46, 9.6), v(s * 35, 41, 11.4)); add_('x', ferro, p => cone(p, v(s * 36.4, 37.4, 6), v(s * 37.4, 23, 13), 7.6, 9)); add_('x', ouro, p => cone(p, v(s * 36.5, 36, 6.6), v(s * 36.6, 34.6, 7.4), 8.2, 8.4)); add_('x', ouro, p => cone(p, v(s * 37.3, 24, 12.6), v(s * 37.4, 22.6, 13.2), 9.4, 9.4));
    for (const k of [-1, 0, 1]) add_('x', ouro, p => cone(p, v(s * 40 + k * 3, 32 - k, 13 - k), v(s * 46 + k * 3, 36, 16), 1.7, 0.2));
    // punho fechado: dorso, quatro dedos dobrados com brasa entre eles e o polegar
    add_('x', rochaEsc, p => elip(p, v(s * 37.6, 15.4, 16.4), v(9, 7.6, 8.4))); for (let i = 0; i < 4; i++) { const x = s * 37.6 - 6 + i * 4; add_('x', rocha, p => cone(p, v(x, 17.6, 21.4), v(x * 1.005, 13.6, 25.2), 2.3, 2.2)); add_('x', rochaEsc, p => cone(p, v(x, 12.6, 24.6), v(x, 9, 20), 2.1, 1.8)); add_('x', ouro, p => cone(p, v(x, 18.6, 22.6), v(x, 20.6, 25), 1.5, 0.25)); if (i) add_('x', lava, p => cone(p, v(x - 2, 17.8, 20.6), v(x - 2, 11.4, 24.6), 0.8, 0.7)); }
    corrente(add_, rocha, [v(s * 30, 16.6, 16), v(s * 29.4, 13, 21), v(s * 33, 10.6, 25.6)], [3, 2.6, 2], 'x');
  });
  // lascas de basalto quebram as partes lisas
  for (const [x, y, z, a, b, c] of [[10, 63, 8, 5, 3, 3], [18, 62, 7, 4, 3.4, 3], [17, 46, 9, 3, 4.4, 2.4], [27, 68, 6, 4.6, 3, 3], [33, 65, 6, 3.4, 4, 3], [25, 57, 8.4, 3.6, 3.2, 2.4], [15, 38, 8.4, 3.2, 3, 2.4], [35, 47, 8, 2.8, 4, 2.6]]) lados(s => add_('x', basalto, p => caixaR(p, v(s * x, y, z), v(a * 0.7, b * 0.7, c * 0.7), 0.9)));
  // cabeça afundada, chifres e mandíbula de forja
  add_('x', rochaEsc, p => elip(p, v(0, 70, 7), v(9.4, 9.4, 9))); add_('x', ferro, p => cone(p, v(0, 62.4, 9), v(0, 60.4, 16.6), 7, 4.6)); add_('x', lava, p => elip(p, v(0, 66, 14), v(5.8, 1.7, 3.6))); add_('x', branca, p => elip(p, v(0, 66, 16.8), v(3.6, 0.8, 1.2))); add_('x', rocha, p => cone(p, v(0, 79, 6), v(0, 73, 16), 4.2, 2)); add_('x', rocha, p => cone(p, v(0, 73.6, 15.6), v(0, 69.4, 18), 1.7, 1.5));
  for (const x of [-5.4, -2.7, 0, 2.7, 5.4]) add_('x', ouro, p => cone(p, v(x, 63.2, 17), v(x * 1.04, 67.2 - Math.abs(x) * 0.12, 17.4), 1.1, 0.25));
  lados(s => { add_('x', VAZIO, p => elip(p, v(s * 4.4, 71.4, 14.6), v(3.2, 2, 1.8))); add_('x', clara, p => cone(p, v(s * 3, 70.6, 16.2), v(s * 6.2, 72.2, 14.8), 0.9, 1.1)); add_('x', rocha, p => cone(p, v(s * 1.4, 72.4, 17), v(s * 8.6, 77, 12.4), 1.5, 2.2)); add_('x', rocha, p => cone(p, v(s * 7, 68, 13), v(s * 5.4, 64.6, 15), 2.4, 1.6));
    corrente(add_, basalto, [v(s * 7, 73, 5), v(s * 15, 76, 5), v(s * 19, 83, 9), v(s * 17, 91, 14)], [4, 3.4, 2.5, 0.4], 'x'); for (const [x, y, z, r] of [[11, 74.6, 5, 4], [17, 79.4, 7, 3.3]]) add_('x', ouro, p => elip(p, v(s * x, y, z), v(r * 0.45, r, r))); add_('x', lava, p => cone(p, v(s * 17.9, 86.6, 11.6), v(s * 17, 91, 14), 1.5, 0.35)); });
  for (let i = 0; i < 5; i++) add_('x', i % 2 ? lava : basalto, p => cone(p, v(0, 76.6 - i * 0.6, 6 - i * 4.4), v(0, 85 - i * 1.8, 2 - i * 5.4), 2.5, 0.3));
  // chão rachado em volta dos pés
  for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + 0.3, r = 20 + (i % 3) * 3; corrente(add_, lava, [v(cos(a) * 12, 0, sin(a) * 12), v(cos(a + 0.14) * r, 0, sin(a + 0.14) * r), v(cos(a - 0.04) * (r + 9), 0, sin(a - 0.04) * (r + 9))], [1.1, 0.95, 0.3], 'x'); }
  return pronto(S, 50, 103);
}

// ---------- mascotes: filhotes dos quatro ----------
function filhoteEscaravelho() {
  const { S, add_ } = cena(), casca = metal('#a86c2a', { brilho: '#ffe9a0' }), esc = metal('#5c3a1c'), jade = metal('#2f9a92', { brilho: '#c4fff0' }), ouro = metal('#e6b645', { brilho: '#fffbe0' }), sol = emissivo('#ffc23c'), claro = emissivo('#fff0b4');
  add_('x', casca, p => elip(p, v(0, 6.6, -2.6), v(5.6, 5, 6.2))); add_('x', esc, p => cone(p, v(0, 11.4, 1), v(0, 9, -8), 0.45, 0.3)); add_('x', jade, p => elip(p, v(0, 6.6, 3), v(4.9, 4, 2.6))); add_('x', esc, p => elip(p, v(0, 6.4, 6), v(4, 3.6, 3)));
  lados(s => { add_('x', VAZIO, p => elip(p, v(s * 2, 7.4, 8.2), v(1.3, 1.5, 0.9))); add_('x', claro, p => elip(p, v(s * 1.7, 8, 9), v(0.5, 0.55, 0.4))); add_('x', ouro, p => cone(p, v(s * 0.9, 9.4, 7), v(s * 1.5, 13.2, 7.6), 0.9, 0.2)); for (const z of [3, -1.4, -5.6]) { add_('x', esc, p => cone(p, v(s * 4.4, 4, z), v(s * 7.6, 0.8, z + 0.6), 1.1, 0.7)); } });
  add_('x', sol, p => elip(p, v(0, 5.4, -13), v(5, 5, 5))); add_('x', claro, p => elip(p, v(-1.4, 7, -11), v(2.6, 2.6, 2.6))); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; add_('x', ouro, p => cone(p, v(0, 5.6 + sin(a) * 4.8, -13 + cos(a) * 4.8), v(0, 5.6 + sin(a) * 7.4, -13 + cos(a) * 7.4), 0.9, 0.15)); }
  return pronto(S, 23, 16);
}
function filhotePolvo() {
  const { S, add_ } = cena(), pele = mat('#3f8fc4', { luz: '#8ccdea' }), esc = mat('#24567e'), coral = mat('#ee7a6a', { brilho: '#ffd8cc' }), ventosa = mat('#ffd9c8'), claro = emissivo('#ffffff');
  add_('pele', pele, p => elip(p, v(0, 15.4, -0.6), v(6.4, 6.6, 6))); add_('pele', pele, p => elip(p, v(0, 9.8, 0.6), v(4.6, 3.6, 4.4)));
  for (const [x, y, z, r] of [[3, 20, 1.4, 1.1], [-3.6, 19, 1.6, 0.9], [0.6, 21, -1, 0.9]]) add_('x', esc, p => elip(p, v(x, y, z), v(r, r, r))); for (const x of [-1, 0, 1]) add_('x', coral, p => cone(p, v(x * 3, 20.4 + (x ? 0 : 1), -1.6), v(x * 5, 24 + (x ? 0 : 1.4), -2.4), 0.95, 0.45));
  lados(s => { add_('x', VAZIO, p => elip(p, v(s * 2.4, 12.8, 5.2), v(1.5, 1.9, 1.1))); add_('x', claro, p => elip(p, v(s * 2, 13.6, 6.2), v(0.6, 0.7, 0.4))); add_('x', coral, p => elip(p, v(s * 4.4, 10.8, 4.2), v(0.9, 0.6, 0.6))); });
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + 0.5, c = cos(a), z = sin(a); corrente(add_, pele, [v(c * 3, 8, z * 3), v(c * 6.4, 5, z * 6.4), v(c * 8, 2.6, z * 8), v(c * 9.8, 4.6, z * 9.8)], [1.7, 1.3, 1, 0.45], 'x'); add_('x', ventosa, p => elip(p, v(c * 7, 3, z * 7 + 0.6), v(0.7, 0.6, 0.7))); }
  return pronto(S, 13, 28);
}
function filhoteDragao() {
  const { S, add_ } = cena(), osso = mat('#ece0c6', { brilho: '#ffffff' }), esc = mat('#a8947a'), roxo = mat('#6b3a9a', { brilho: '#d9a6ff' }), alma = emissivo('#c878ff'), clara = emissivo('#f6e0ff');
  add_('x', osso, p => elip(p, v(0, 16.8, 3), v(4.7, 4.2, 4.6))); add_('x', osso, p => cone(p, v(0, 15.6, 6), v(0, 14.6, 10), 2.5, 1.6)); lados(s => { add_('x', VAZIO, p => elip(p, v(s * 2.7, 17.2, 6.2), v(1.6, 1.7, 1.4))); add_('x', alma, p => elip(p, v(s * 2.8, 17.2, 7.1), v(0.95, 1.05, 0.7))); add_('x', roxo, p => cone(p, v(s * 2.8, 20, 1.6), v(s * 5, 24.4, -2), 1.3, 0.2));
    const o = v(s * 2.4, 11, -1), c = v(s * 8.6, 17.4, -3), a = v(s * 15.4, 17, -5), b = v(s * 12.6, 9.4, -5); add_('x', osso, p => cone(p, o, c, 0.95, 0.8)); add_('x', osso, p => cone(p, c, a, 0.75, 0.25)); add_('x', osso, p => cone(p, c, b, 0.65, 0.25)); add_('x', roxo, tri(c, a, b, 0.35)); add_('x', roxo, tri(c, b, o, 0.35));
    add_('x', osso, p => cone(p, v(s * 2, 6.4, 1.6), v(s * 2.8, 3.4, 3.4), 1.1, 0.9)); for (const y of [8, 10.2]) add_('x', osso, p => cone(p, v(s * 0.6, y + 1.2, 3.4), v(s * 3.4, y, 0), 0.7, 0.6)); });
  add_('x', alma, p => elip(p, v(0, 9, 0), v(2, 2.5, 2))); add_('x', clara, p => elip(p, v(0, 9.2, 1.4), v(1, 1.3, 1))); corrente(add_, esc, [v(0, 12, -1.6), v(0, 7.6, -3), v(0, 5, -7), v(0, 7, -11)], [1.4, 1.4, 1, 0.5], 'x'); add_('x', roxo, p => cone(p, v(0, 7, -11), v(0, 10.4, -13), 1.2, 0.15));
  return pronto(S, 18, 27);
}
function filhoteTita() {
  const { S, add_ } = cena(), rocha = mat('#6e5452', { luz: '#a88278' }), esc = mat('#3a2c32', { luz: '#5e4850' }), ouro = metal('#e0a03c', { brilho: '#fff0c0' }), lava = emissivo('#ff6a22'), clara = emissivo('#ffd35a');
  add_('x', rocha, p => elip(p, v(0, 10, -0.4), v(5.6, 5.2, 4.4))); add_('x', lava, p => elip(p, v(0, 8.8, 3.4), v(2.7, 2.6, 1.5))); add_('x', clara, p => elip(p, v(0, 8.4, 4.8), v(1.5, 1.4, 0.7))); for (const x of [-1.6, 0, 1.6]) add_('x', esc, p => cone(p, v(x, 6.4, 5.2), v(x, 11.2, 5.2), 0.35, 0.35));
  add_('x', esc, p => elip(p, v(0, 16.6, 1.4), v(4.3, 3.7, 3.9))); add_('x', lava, p => cone(p, v(0, 19, 0), v(0.6, 25, -1.4), 2.3, 0.2)); add_('x', clara, p => cone(p, v(0, 19.4, 1.2), v(0.3, 22.8, 0.8), 1.4, 0.2));
  lados(s => { add_('x', clara, p => elip(p, v(s * 1.8, 16.6, 5), v(1, 1, 0.6))); add_('x', ouro, p => cone(p, v(s * 3.6, 18, 0.6), v(s * 6.4, 22, 1.4), 1.2, 0.2)); add_('x', rocha, p => elip(p, v(s * 7.4, 12, 0), v(2.7, 2.7, 2.7))); add_('x', ouro, p => elip(p, v(s * 8.6, 8.2, 1), v(2.4, 1.2, 2.4))); add_('x', esc, p => elip(p, v(s * 8.8, 5.6, 1.6), v(2.8, 2.5, 2.8))); add_('x', esc, p => caixaR(p, v(s * 3, 2.4, 0.8), v(1.3, 1.6, 1.9), 0.9)); });
  return pronto(S, 14, 28);
}

const MASCOTES = { mascote_solaria: { f: filhoteEscaravelho, sombra: [17, 6] }, mascote_mare: { f: filhotePolvo, sombra: [12, 4.5] }, mascote_vesperia: { f: filhoteDragao, sombra: [12, 4.5] }, mascote_brasa: { f: filhoteTita, sombra: [14, 5] } };
const G = { W: 520, H: 560, CY: 455 };
module.exports = {
  chefao_solaria: { f: escaravelho, esc: 0.2, sombra: [150, 62], dim: G }, chefao_mare: { f: polvo, esc: 0.235, sombra: [150, 60], dim: G },
  chefao_vesperia: { f: dragaoDeOssos, esc: 0.225, sombra: [130, 52], dim: G }, chefao_brasa: { f: tita, esc: 0.215, sombra: [155, 62], dim: G },
};
// os mascotes ficam fora da lista de monstros: quem usa é arte/cosmeticos.js
Object.defineProperty(module.exports, 'MASCOTES', { value: MASCOTES });
