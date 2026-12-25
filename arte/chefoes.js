// KROMATIKE: os oito chefões de raid (gigantes) e seus filhotes, os mascotes cosméticos.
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

// ---------- Rubrak, a Montanha Viva ----------
// gema: prisma de seis faces planas com ponta, de a (base) até b (ponta)
function gema(a, b, r, corpo = 0.68) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), u = d.map(q => q / L), ref = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let e = [u[1] * ref[2] - u[2] * ref[1], u[2] * ref[0] - u[0] * ref[2], u[0] * ref[1] - u[1] * ref[0]]; const m = Math.hypot(...e); e = e.map(q => q / m);
  const g = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]], faces = [0, 1, 2].map(i => [cos(i * PI / 3 + 0.26), sin(i * PI / 3 + 0.26)]);
  return p => {
    const q = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], t = q[0] * u[0] + q[1] * u[1] + q[2] * u[2], x = q[0] * e[0] + q[1] * e[1] + q[2] * e[2], y = q[0] * g[0] + q[1] * g[1] + q[2] * g[2];
    let lado = 0; for (const [c, s] of faces) lado = Math.max(lado, Math.abs(x * c + y * s));
    const k = t / L, raio = k < corpo ? r * (0.86 + 0.14 * k / corpo) : r * Math.max(0, (1 - k) / (1 - corpo));
    return Math.max(lado - raio, -t, t - L) * 0.62;
  };
}
function tartaruga() {
  const { S, add_ } = cena();
  const pedra = mat('#7d6455', { luz: '#b3937a', tipo: 'couro' }), pedraEsc = mat('#54423d', { luz: '#7d655a', tipo: 'couro' }), casco = mat('#5b4540', { luz: '#8b6d60' }), placa = mat('#8a6a58', { luz: '#c29b80' }), veio = emissivo('#ff5a48');
  const rubi = mat('#c3203a', { luz: '#ff6a62', sombra: '#6d1034', brilho: '#ffe0d8' }), rubiClaro = mat('#ea4350', { luz: '#ffa394', sombra: '#961a3c', brilho: '#ffffff' }), rubiEsc = mat('#8a1534', { luz: '#cf3a4e', sombra: '#4c0c2a', brilho: '#ffc0b8' });
  const cores = [mat('#8a4fd0', { luz: '#cfa4ff', brilho: '#ffffff' }), mat('#3f8fd8', { luz: '#a4dcff', brilho: '#ffffff' }), mat('#e0a838', { luz: '#ffe08a', brilho: '#ffffff' })];
  const pinho = mat('#3c6b46', { luz: '#76a45c' }), pinhoEsc = mat('#274a38', { luz: '#4a7a4c' }), tronco = mat('#4e362a'), olho = emissivo('#ffb03a'), garra = mat('#3b2c2e', { luz: '#6b5450' }), neve = mat('#e8eef6', { luz: '#ffffff' });
  // ventre e casco: cúpula com placas de rocha e veios acesos entre elas
  add_('x', pedraEsc, p => elip(p, v(0, 15, -3), v(23, 10, 28)));
  add_('x', casco, p => Math.max(elip(p, v(0, 19, -5), v(30, 23, 34)), 15 - p[1]));
  add_('x', placa, p => { const a = Math.atan2(p[2] + 5, p[0]), k = 1 + 0.035 * sin(a * 14); return Math.max(Math.abs(Math.hypot(p[0] / 30, (p[2] + 5) / 34) * 32 - 32.6 * k) - 2.2, Math.abs(p[1] - 17.4) - 2.8) * 0.8; });
  const topo = (x, z) => 19 + 23 * Math.sqrt(Math.max(0, 1 - (x / 30) ** 2 - ((z + 5) / 34) ** 2));
  for (const [n, R, r0, off] of [[8, 0.63, 8.2, 0], [13, 0.89, 6, 0.24]]) for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + off, x = cos(a) * 30 * R, z = -5 + sin(a) * 34 * R, y = topo(x, z); const nx = x / 900, ny = (y - 19) / 529, nz = (z + 5) / 1156, m = Math.hypot(nx, ny, nz), k = q => v(x + nx / m * q, y + ny / m * q, z + nz / m * q); add_('x', i % 3 ? placa : pedra, gema(k(-5), k(R < 0.8 ? 7 : 6), r0 * 1.12, 0.52)); if (i % 2) add_('x', casco, gema(k(0), k(R < 0.8 ? 8.4 : 7.4), r0 * 0.5, 0.5)); }
  for (let i = 0; i < 13; i++) { const a = i / 13 * PI * 2, P = R => { const x = cos(a) * 30 * R, z = -5 + sin(a) * 34 * R; return v(x, topo(x, z) + 0.9, z); }; add_('x', veio, p => cone(p, P(0.72), P(0.98), 1.5, 1)); }
  // montanha de rubi nas costas
  for (const [x, z, dx, h, dz, r, m] of [[0, -8, 1, 60, -4, 9.6, rubi], [-9, -2, -9, 42, 2, 7.2, rubiClaro], [10, -4, 10, 45, -1, 7.4, rubiEsc], [-6, -17, -8, 45, -10, 7, rubiEsc], [8, -18, 9, 38, -11, 6.6, rubi], [1, 5, 0, 34, 9, 6.4, rubiClaro], [-16, -10, -15, 27, -3, 5.4, rubi], [17, -12, 15, 28, -4, 5.4, rubiClaro], [-9, 9, -9, 23, 9, 4.6, rubi], [10, 8, 9, 24, 9, 4.8, rubiEsc], [0, -27, -1, 29, -13, 5.8, rubi], [-15, 2, -12, 18, 5, 3.8, rubiEsc], [16, 1, 13, 18, 5, 3.8, rubi]]) { const y = topo(x, z) - 4; add_('x', m, gema(v(x, y, z), v(x + dx, y + h, z + dz), r)); }
  // lascas das outras três cores, na beira do casco
  for (const [x, z, k, h] of [[-24, 5, 0, 12], [27, 3, 1, 12], [-25, -14, 2, 12], [25, -18, 0, 12], [-3, 21, 2, 10], [2, 22, 0, 7]]) { const y = topo(x, z) - 1.5, L = Math.hypot(x, z + 5); add_('x', cores[k], gema(v(x, y, z), v(x + x / L * h * 0.55, y + h, z + (z + 5) / L * h * 0.55), 2.3)); }
  // pinheiros na encosta: dão o tamanho dele
  for (const [x, z, h] of [[-21, -4, 1.5], [-12, 17, 1.5], [15, 15, 1.4], [23, -4, 1.6], [-22, -20, 1.3], [16, -26, 1.5], [-17, 11, 1.1], [26, -11, 1.1], [9, 19, 1.05], [19, 9, 1.1]]) { const y = topo(x, z) + 1; add_('x', tronco, p => cone(p, v(x, y - 1, z), v(x, y + 3, z), 0.8, 0.7)); for (let i = 0; i < 3; i++) add_('x', i % 2 ? pinhoEsc : pinho, p => cone(p, v(x, y + (2.4 + i * 2.6) * h, z), v(x, y + (6 + i * 2.6) * h, z), (3 - i * 0.7) * h, 0.25)); add_('x', neve, p => cone(p, v(x, y + 9.4 * h, z), v(x, y + 11.6 * h, z), 0.8 * h, 0.15)); }
  // pernas de pilar, com unhas de pedra e rubis nos joelhos
  for (const [x, z, xf, zf, r] of [[19, 17, 25, 24, 9], [20, -22, 26, -26, 8.6]]) lados(s => {
    add_('x', pedra, p => cone(p, v(s * x, 16, z), v(s * xf, 6.4, zf), r, r * 0.86)); add_('x', pedraEsc, p => elip(p, v(s * xf, 3, zf + 1), v(r * 0.98, 3.4, r * 1.04))); add_('x', placa, p => elip(p, v(s * (xf + 2.6), 13, zf + 1), v(r * 0.66, 4.6, r * 0.7)));
    for (const k of [-1, 0, 1]) add_('x', garra, p => cone(p, v(s * xf + k * 4.6, 3, zf + r * 0.86), v(s * xf + k * 5.4, 1, zf + r * 1.34), 2.3, 1)); add_('x', rubi, gema(v(s * (xf + 3), 13, zf + 1), v(s * (xf + 10), 20, zf + 3), 2.6)); add_('x', rubiClaro, gema(v(s * (xf + 2), 15, zf - 3), v(s * (xf + 6), 22, zf - 5), 1.9));
  });
  // cauda com clava de cristal
  corrente(add_, pedra, [v(0, 13, -33), v(3, 10, -42), v(9, 8, -48)], [5, 3.8, 3], 'x'); add_('x', rubi, gema(v(9, 7, -47), v(17, 13, -56), 3.4)); add_('x', rubiEsc, gema(v(9, 8, -48), v(10, 19, -54), 2.6));
  // pescoço enrugado e cabeça de bico, com sobrancelha pesada
  corrente(add_, pedra, [v(0, 18, 24), v(0, 21, 33), v(0, 26, 41)], [9.6, 8, 7.4], 'x'); for (let i = 0; i < 4; i++) add_('x', pedraEsc, p => elip(p, v(0, 18.6 + i * 1.9, 27 + i * 3.5), v(9.6 - i * 0.55, 9.4 - i * 0.5, 1.2)));
  add_('x', pedra, p => elip(p, v(0, 28.4, 45), v(9.8, 8.6, 10))); add_('x', placa, gema(v(0, 31, 38), v(0, 36, 55), 7, 0.5)); add_('x', pedraEsc, p => elip(p, v(0, 25, 50), v(7.4, 4.4, 6)));
  add_('x', garra, p => cone(p, v(0, 27.4, 52), v(0, 21.6, 60.4), 6, 1)); add_('x', garra, p => cone(p, v(0, 20.4, 49), v(0, 18.6, 55.4), 5, 2)); add_('x', veio, p => cone(p, v(-5.6, 22.4, 51.6), v(5.6, 22.4, 51.6), 0.9, 0.9));
  lados(s => {
    add_('x', VAZIO, p => elip(p, v(s * 7.4, 29.6, 50), v(2.6, 2.6, 2.8))); add_('x', olho, p => elip(p, v(s * 8.2, 29.4, 51.4), v(2.1, 2, 2.1))); add_('x', VAZIO, p => elip(p, v(s * 8.8, 29.2, 53), v(0.6, 1.5, 0.7))); add_('x', garra, p => cone(p, v(s * 3, 31.4, 54.6), v(s * 10.4, 35, 47.6), 1.2, 1.6)); add_('x', pedraEsc, p => elip(p, v(s * 8, 23.4, 47), v(2.6, 3, 4)));
    add_('x', rubi, gema(v(s * 6.6, 34.6, 43), v(s * 13, 47, 38), 3)); add_('x', rubiClaro, gema(v(s * 3.4, 36, 42), v(s * 5.4, 45.6, 37), 2.2)); add_('x', rubiEsc, gema(v(s * 8.6, 28, 42), v(s * 17, 32, 38), 2.2));
    add_('x', garra, p => elip(p, v(s * 1.6, 26.8, 58.4), v(0.9, 0.7, 0.9)));
  });
  add_('x', rubiClaro, gema(v(0, 36, 47), v(0, 46, 48), 2.6));
  // pedras soltas em volta das patas
  for (const [x, z, r] of [[36, 32, 2.6], [-37, 30, 2], [-39, -20, 2.4], [38, -30, 2], [13, 44, 1.8], [-16, 42, 2.2]]) add_('x', r > 2.1 ? pedraEsc : rubiEsc, gema(v(x, 0, z), v(x + r * 0.4, r * 2.2, z), r, 0.4));
  return pronto(S, 66, 104);
}

// ---------- Hrimvar, o Louva-a-Deus do Gelo ----------
function louvaDeus() {
  const { S, add_ } = cena();
  const gelo = mat('#8fc6e6', { luz: '#e2f6ff', sombra: '#4a6fa6', brilho: '#ffffff' }), geloEsc = mat('#5a8fc0', { luz: '#a6d8f4', sombra: '#35518a', brilho: '#ffffff' }), roxo = mat('#5c3f96', { luz: '#a583dc', sombra: '#33235c', brilho: '#f0d8ff' }), roxoEsc = mat('#3c2a6c', { luz: '#6b51a4', sombra: '#221740' });
  const lamina = mat('#c9ecff', { luz: '#ffffff', sombra: '#7fb0dc', brilho: '#ffffff' }), olho = emissivo('#c86bff'), olhoClaro = emissivo('#f2ccff'), frio = emissivo('#a8ecff'), asaA = mat('#b9def2', { luz: '#f0fbff', sombra: '#7a9cc8' }), neve = mat('#eef5fc', { luz: '#ffffff', sombra: '#b4c8e0' });
  // abdômen erguido em gomos
  const ab = [[0, 27, -8, 8.4], [0, 27, -16, 10.2], [0, 27.6, -25, 11], [0, 29.6, -34, 10.2], [0, 33, -42, 8], [0, 38, -48, 5], [0, 44, -52, 2.4]];
  ab.forEach(([x, y, z, r], i) => { add_('x', i % 2 ? roxo : gelo, p => elip(p, v(x, y, z), v(r, r * 0.94, r * 0.72))); if (i < 6) lados(s => add_('x', lamina, p => cone(p, v(s * r * 0.86, y - r * 0.2, z), v(s * (r + 3.6), y - r * 0.5, z - 3), 1.5, 0.2))); add_('x', roxoEsc, p => cone(p, v(x, y + r * 0.8, z), v(x, y + r * 0.8 + 5, z - 5), 1.6, 0.2)); });
  for (const [z, y, h] of [[-14, 18.4, 7], [-20, 17, 10], [-27, 17.4, 8], [-34, 20.4, 7]]) lados(s => add_('x', frio, p => cone(p, v(s * 3, y, z), v(s * 3.4, y - h, z), 1.3, 0.12)));
  // asas dobradas para trás, em placas de gelo
  lados(s => { for (const [a, b, c, m] of [[v(s * 4, 42, -4), v(s * 22, 47, -42), v(s * 7, 33, -52), asaA], [v(s * 4, 42, -4), v(s * 27, 36, -34), v(s * 22, 47, -42), geloEsc], [v(s * 3, 43, -4), v(s * 10, 58, -46), v(s * 4, 40, -58), asaA]]) { add_('x', m, tri(a, b, c, 0.5)); add_('x', roxo, p => cone(p, a, b, 1.2, 0.3)); } for (const [x, y, z] of [[12, 45, -24], [16, 41, -28], [8, 50, -30]]) add_('x', roxoEsc, p => cone(p, v(s * 4, 42, -4), v(s * x, y, z), 0.7, 0.3)); });
  // tórax fino e ereto
  corrente(add_, gelo, [v(0, 28, -4), v(0, 37, 2), v(0, 47, 8), v(0, 57, 12)], [7.4, 6.2, 5.2, 4.2], 'x');
  for (let i = 0; i < 5; i++) { const t = i / 4, y = 33 + t * 22, z = 4.4 + t * 11; add_('x', i % 2 ? geloEsc : roxo, p => elip(p, v(0, y, z), v(5.6 - t * 1.4, 2.5, 3.4))); lados(s => add_('x', lamina, p => cone(p, v(s * (5 - t), y + 1, z - 4), v(s * (9 - t), y + 6, z - 7), 1.4, 0.15))); }
  add_('x', olho, p => elip(p, v(0, 43, 11.4), v(2.3, 3, 1.6))); add_('x', olhoClaro, p => elip(p, v(0, 43.6, 12.6), v(1.2, 1.6, 0.9)));
  // cabeça triangular com olhos enormes, coroa de pingentes e antenas
  add_('x', gelo, p => elip(p, v(0, 64, 16), v(8.4, 6, 6))); add_('x', gelo, p => cone(p, v(0, 62, 18), v(0, 54.6, 24), 4.8, 2)); add_('x', roxo, p => cone(p, v(0, 67, 19), v(0, 58, 24.6), 1.8, 0.9));
  lados(s => {
    add_('x', roxoEsc, p => elip(p, v(s * 9.4, 66, 16.6), v(5.8, 6.4, 5.6))); add_('x', olho, p => elip(p, v(s * 10.2, 66, 18.2), v(4.8, 5.4, 4.6))); add_('x', olhoClaro, p => elip(p, v(s * 9, 68, 21.6), v(1.7, 1.9, 1.3))); add_('x', roxoEsc, p => elip(p, v(s * 9.6, 64.6, 22.4), v(0.9, 1.3, 0.6)));
    corrente(add_, roxoEsc, [v(s * 3, 69, 19), v(s * 8, 79, 24), v(s * 16, 87, 24), v(s * 26, 90, 19)], [1.1, 0.8, 0.65, 0.35], 'x'); for (let i = 1; i < 7; i++) add_('x', frio, p => elip(p, v(s * (4 + i * 3.4), 70 + i * 3.6 - i * i * 0.05, 20 + i * 0.8 - i * i * 0.12), v(0.75, 0.75, 0.75)));
    add_('x', lamina, p => cone(p, v(s * 2.2, 55, 23.6), v(s * 0.8, 50, 27), 1.3, 0.2)); add_('x', roxo, p => cone(p, v(s * 4.4, 57.4, 21.6), v(s * 3, 52, 26), 1.3, 0.3));
  });
  for (const [x, h, r] of [[0, 15, 2.6], [-4, 11, 2.1], [4, 11, 2.1], [-7.6, 7.6, 1.6], [7.6, 7.6, 1.6]]) add_('x', x ? geloEsc : lamina, gema(v(x, 68, 13.6), v(x * 1.55, 68 + h, 9.6), r));
  // foices: braço dobrado e lâmina de gelo serrilhada
  lados(s => {
    const o = v(s * 5, 51, 11), c = v(s * 17, 42, 22), j = v(s * 27, 60, 25), f = v(s * 25, 29, 45);
    add_('x', roxo, p => cone(p, o, c, 3.4, 3)); add_('x', gelo, p => cone(p, c, j, 4.4, 3.2)); add_('x', roxoEsc, p => elip(p, c, v(3.8, 3.8, 3.8))); add_('x', roxoEsc, p => elip(p, j, v(3.9, 3.9, 3.9)));
    for (let i = 0; i < 4; i++) { const t = 0.2 + i * 0.2; add_('x', lamina, p => cone(p, v(c[0] + (j[0] - c[0]) * t, c[1] + (j[1] - c[1]) * t, c[2] + 3), v(c[0] + (j[0] - c[0]) * t - s * 1, c[1] + (j[1] - c[1]) * t - 1.6, c[2] + 8.4), 1.3, 0.15)); }
    const m1 = v(s * 31, 51, 38), m2 = v(s * 29, 39, 45); add_('x', geloEsc, p => cone(p, j, m1, 2.9, 2.3)); add_('x', geloEsc, p => cone(p, m1, m2, 2.3, 1.6)); add_('x', lamina, p => cone(p, m2, f, 1.6, 0.15));
    add_('x', lamina, tri(j, v(s * 25, 46, 34), m1, 0.8)); add_('x', lamina, tri(m1, v(s * 25, 46, 34), m2, 0.8)); add_('x', lamina, tri(m2, v(s * 25, 46, 34), f, 0.7)); add_('x', frio, p => cone(p, v(s * 25.4, 47, 34), v(s * 25, 31, 44.4), 0.75, 0.3));
    for (let i = 0; i < 4; i++) { const t = i / 4; add_('x', lamina, p => cone(p, v(s * 25.2, 47 - t * 15, 34 + t * 9), v(s * 22.8, 45 - t * 15, 32 + t * 9), 0.9, 0.12)); }
  });
  // quatro pernas finas de agulha
  for (const [z0, xk, yk, zk, xf, zf] of [[-1, 27, 37, 8, 36, 16], [-7, 26, 38, -22, 37, -34]]) lados(s => {
    add_('x', roxo, p => cone(p, v(s * 5, 30, z0), v(s * xk, yk, zk), 3, 2)); add_('x', gelo, p => elip(p, v(s * xk, yk, zk), v(3, 3, 3))); add_('x', geloEsc, p => cone(p, v(s * xk, yk, zk), v(s * xf, 1, zf), 2.2, 0.6)); add_('x', lamina, p => cone(p, v(s * xk, yk, zk), v(s * (xk + 4), yk + 9, zk - 1), 1.6, 0.15));
    for (const t of [0.35, 0.6]) add_('x', lamina, p => cone(p, v(s * (xk + (xf - xk) * t), yk * (1 - t), zk + (zf - zk) * t), v(s * (xk + (xf - xk) * t + 3.6), yk * (1 - t) + 2.6, zk + (zf - zk) * t), 1, 0.12));
    for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + 0.5; add_('x', i % 2 ? neve : gelo, gema(v(s * xf + cos(a) * 2, 0, zf + sin(a) * 2), v(s * xf + cos(a) * 5.4, 4.4 + (i % 3), zf + sin(a) * 5.4), 1.3, 0.4)); }
  });
  return pronto(S, 66, 96);
}

// ---------- Astreon, o Cervo das Estrelas ----------
function cervo() {
  const { S, add_ } = cena();
  const pelo = mat('#c08f3e', { luz: '#f3d088', sombra: '#6b4a34' }), peloEsc = mat('#8b6230', { luz: '#c4924a', sombra: '#4c3330' }), creme = mat('#f0dfb4', { luz: '#fffbe8', sombra: '#b39468' }), noite = mat('#2f3a78', { luz: '#6478c4', sombra: '#1c2148', brilho: '#c8d8ff' }), noiteEsc = mat('#222a5a', { luz: '#4a5a9c', sombra: '#14183a' });
  const ouro = metal('#e8bc4c', { brilho: '#fffbe0' }), ouroEsc = metal('#a87c30'), luz = emissivo('#ffd64a'), clara = emissivo('#fff6c4'), azul = emissivo('#a9d8ff');
  // corpo: dourado em cima, céu noturno embaixo
  add_('pele', pelo, p => elip(p, v(0, 40, -6), v(11.4, 12.4, 21))); add_('pele', pelo, p => elip(p, v(0, 43, 11), v(11, 14, 11))); add_('pele', pelo, p => elip(p, v(0, 41, -22), v(11.4, 12.4, 11)));
  add_('x', noite, p => elip(p, v(0, 34.6, -6), v(10.4, 9.4, 20))); add_('x', noite, p => elip(p, v(0, 33, 12), v(8, 7, 8)));
  // manto de céu com barra de ouro, preso no peito
  const manto = (o) => p => { const z = p[2], a = Math.atan2(p[0], p[1] - 38), dobra = 0.5 * sin(z * 0.9 + a * 2); return Math.max(elip(p, v(0, 40.6, -8), v(12.6 + o + dobra, 13.4 + o + dobra, 22.6)), Math.abs(z + 11) - (15.4 - Math.abs(a) * 2.4), 37.4 + 1.6 * sin(z * 0.62) + (o ? 0 : 0) - p[1]); };
  add_('x', noite, manto(0)); add_('x', ouro, p => Math.max(manto(0.5)(p), Math.min(Math.abs(p[1] - 38.4 - 1.6 * sin(p[2] * 0.62)) - 1, Math.abs(Math.abs(p[2] + 11) - (14.4 - Math.abs(Math.atan2(p[0], p[1] - 38)) * 2.4)) - 0.9)));
  // pescoço e cabeça
  corrente(add_, pelo, [v(0, 49, 15), v(0, 60, 22), v(0, 69, 26)], [9.4, 7, 5.6]); add_('pele', pelo, p => elip(p, v(0, 73, 29), v(5.6, 5.4, 6.4))); add_('x', pelo, p => cone(p, v(0, 72.4, 32), v(0, 66, 43), 4.4, 2.7)); add_('x', creme, p => cone(p, v(0, 68.4, 33), v(0, 64, 42), 3.1, 2.1)); add_('x', noiteEsc, p => elip(p, v(0, 66.4, 45), v(2.2, 1.7, 1.4))); add_('x', creme, p => cone(p, v(0, 76.4, 33), v(0, 71, 40), 1.6, 0.9));
  // peitoral e juba de luz
  for (let i = 0; i < 7; i++) for (const k of [-1, 0, 1]) { const t = i / 6, y = 66 - t * 26, z = 27.6 - t * 6 + (k ? -2 : 0.6); add_('x', (i + k) % 2 ? creme : ouro, p => cone(p, v(k * (3.6 + t * 3), y, z), v(k * (5 + t * 4.4), y - 8 - t * 3, z + 2.6), 2.9 + t, 0.3)); }
  for (let i = 0; i < 6; i++) { const t = i / 5; add_('x', i % 2 ? clara : luz, p => cone(p, v(0, 78 - t * 22, 24 - t * 12), v(0, 82 - t * 20, 13 - t * 13), 2.6, 0.2)); lados(s => add_('x', luz, p => cone(p, v(s * 2.6, 76 - t * 21, 24 - t * 12), v(s * 6.4, 78 - t * 21, 15 - t * 12), 1.7, 0.15))); }
  lados(s => {
    add_('x', noiteEsc, p => cone(p, v(s * 4.6, 73.6, 33.4), v(s * 5.2, 74.6, 30.6), 1.4, 1.7)); add_('x', azul, p => cone(p, v(s * 5.2, 73.6, 34), v(s * 6, 74.6, 31.2), 0.9, 1.1)); add_('x', peloEsc, p => cone(p, v(s * 2.4, 75.6, 35.4), v(s * 6.2, 77, 30.4), 1.1, 1.3)); add_('x', noiteEsc, p => elip(p, v(s * 1.4, 66.8, 45.4), v(0.7, 0.6, 0.7)));
    add_('x', pelo, p => cone(p, v(s * 4.6, 76, 27), v(s * 13.4, 78, 22), 2.6, 0.5)); add_('x', creme, p => cone(p, v(s * 5.6, 75.8, 28.4), v(s * 11.6, 77.4, 24), 1.4, 0.4));
    // galhada: tronco curvo com pontas e estrelas
    const G = [v(s * 2.8, 78, 28), v(s * 9.6, 86, 21), v(s * 20, 92, 17), v(s * 28.6, 101, 18), v(s * 29.6, 112, 22)]; corrente(add_, ouro, G, [2.7, 2.4, 2.1, 1.6, 0.3], 'x');
    const pontas = [[v(s * 6, 82, 24.6), v(s * 7, 90, 33)], [v(s * 11, 87, 20), v(s * 9.6, 101, 23)], [v(s * 16, 89.8, 18.4), v(s * 16.6, 106, 17)], [v(s * 21, 93, 17), v(s * 32.4, 90.6, 12)], [v(s * 25, 97.4, 17.4), v(s * 23, 112, 14)], [v(s * 28.6, 101, 18), v(s * 38, 103, 15)]];
    for (const [a, b] of pontas) { add_('x', ouro, p => cone(p, a, b, 1.8, 0.35)); }
    for (const q of [G[4], ...pontas.map(o => o[1])]) { add_('x', clara, p => elip(p, q, v(1.7, 1.7, 1.7))); for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) add_('x', luz, p => cone(p, q, v(q[0] + a * 3.6, q[1] + b * 3.6, q[2]), 0.85, 0.1)); }
    // constelação no flanco
    const sobre = (y, z) => v(s * 12.9 * Math.sqrt(Math.max(0.05, 1 - ((y - 40.6) / 13.7) ** 2 - ((z + 8) / 22.6) ** 2)), y, z), C = [sobre(47, 1), sobre(43.4, -4), sobre(48.6, -8.6), sobre(43, -14), sobre(47.4, -19), sobre(42.6, -23)]; C.forEach((q, i) => { add_('x', clara, p => elip(p, q, v(1.2, 1.5, 1.5))); if (i) add_('x', luz, p => cone(p, C[i - 1], q, 0.55, 0.55)); }); for (const [y, z] of [[50.6, -3], [51, -14], [41.6, -9.4], [46.6, -12], [41, -18.6]]) add_('x', azul, p => elip(p, sobre(y, z), v(0.8, 0.8, 0.8)));
    // tufos no ombro, na anca e na barriga
    for (const [x, y, z, dy, dz, r, m] of [[8.6, 40, 17, -8, 3, 2.6, creme], [10, 38, 12, -8, 1, 2.8, pelo], [9.8, 36, 7, -7, 0, 2.4, peloEsc], [9.6, 32, -24, -8, -3, 2.8, peloEsc], [9.4, 33, -16, -7, 2, 2.4, pelo], [8, 30, -29, -7, -3, 2.4, creme], [5, 27.4, 2, -5, 1, 2.2, noiteEsc], [5, 26.8, -5, -5, 1, 2.2, noite], [5, 27.4, -12, -5, 1, 2.2, noiteEsc]]) add_('x', m, p => cone(p, v(s * x, y, z), v(s * (x + 0.8), y + dy, z + dz), r, 0.3));
    // pernas: a da frente (lado da câmera) erguida
    const ergue = s > 0, bota = (a, b) => { for (let i = 0; i < 5; i++) { const g = i / 5 * PI * 2; add_('x', i % 2 ? pelo : peloEsc, p => cone(p, v(a[0] + cos(g) * 1.6, a[1] + 1, a[2] + sin(g) * 1.6), v(a[0] + (b[0] - a[0]) * 0.34 + cos(g) * 2.5, a[1] + (b[1] - a[1]) * 0.34, a[2] + (b[2] - a[2]) * 0.34 + sin(g) * 2.5), 2, 0.2)); } for (const k of [0.5, 0.72]) add_('x', azul, p => elip(p, v(a[0] + (b[0] - a[0]) * k + s * 2.2, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k + 1.2), v(0.7, 0.7, 0.7))); };
    if (ergue) bota([s * 7.6, 27, 24], [s * 7.8, 14, 19.6]); else bota([s * 7.6, 25, 14], [s * 7.8, 8, 13]); bota([s * 9.4, 18, -27.6], [s * 9.2, 7, -25]);
    add_('pele', pelo, p => cone(p, v(s * 6.6, 38, 13), v(s * 7.6, ergue ? 27 : 25, ergue ? 24 : 14), 6, 3.4));
    if (ergue) { add_('x', noite, p => cone(p, v(s * 7.6, 27, 24), v(s * 7.8, 14, 19.6), 3.2, 2.1)); add_('x', pelo, p => elip(p, v(s * 7.6, 27, 24), v(3.7, 3.6, 3.6))); add_('x', ouro, p => cone(p, v(s * 7.8, 12.6, 19), v(s * 7.8, 8.6, 20.4), 2.7, 3.2)); }
    else { add_('x', noite, p => cone(p, v(s * 7.6, 25, 14), v(s * 7.8, 8, 13), 3.2, 2.1)); add_('x', pelo, p => elip(p, v(s * 7.6, 25, 14), v(3.7, 3.6, 3.6))); add_('x', ouro, p => cone(p, v(s * 7.8, 6, 13), v(s * 7.8, 2.2, 14.6), 2.7, 3.4)); }
    add_('pele', pelo, p => cone(p, v(s * 7, 39, -22), v(s * 8.8, 25, -19), 8, 4.4)); add_('pele', pelo, p => cone(p, v(s * 8.8, 25, -19), v(s * 9.4, 17, -28), 4, 2.8)); add_('x', noite, p => cone(p, v(s * 9.4, 17, -28), v(s * 9.2, 7, -25), 2.6, 2)); add_('x', pelo, p => elip(p, v(s * 9.4, 17.4, -27.8), v(3.1, 3.1, 3.1))); add_('x', ouro, p => cone(p, v(s * 9.2, 5.6, -25), v(s * 9.2, 2.2, -23.6), 2.6, 3.3));
  });
  // cauda de cometa
  for (const [dx, dy, L] of [[0, 5, 30], [4, 0, 24], [-4, 1, 25], [2, 9, 21], [-2, -5, 20]]) add_('x', dx ? luz : clara, p => cone(p, v(dx * 0.4, 47, -31), v(dx * 1.6, 47 + dy, -31 - L), 2.6, 0.15)); for (const [x, y, z] of [[4, 56, -52], [-6, 50, -58], [2, 44, -62], [7, 47, -44]]) add_('x', clara, p => elip(p, v(x, y, z), v(1, 1, 1)));
  // estrela entre os chifres, com o anel dela
  add_('x', ouro, anel(v(0, 104, 19), 8.6, 0.8)); add_('x', clara, p => elip(p, v(0, 104, 19), v(3.4, 3.4, 2.4))); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, k = i % 2 ? 5.4 : 12; add_('x', i % 2 ? luz : clara, p => cone(p, v(0, 104, 19), v(cos(a) * k, 104 + sin(a) * k, 19), 1.7, 0.12)); }
  return pronto(S, 72, 120);
}

// ---------- Lunara, a Medusa do Eclipse ----------
function medusa() {
  const { S, add_ } = cena();
  const lua = mat('#a9c9e4', { luz: '#f2fbff', sombra: '#5d7db4', brilho: '#ffffff' }), luaEsc = mat('#7fa3cc', { luz: '#bcd8ee', sombra: '#4a669c' }), eclipse = mat('#241f4c', { luz: '#4a4488', sombra: '#120f2a', brilho: '#a8b4ff' }), veu = mat('#5a78c0', { luz: '#a8c8f4', sombra: '#34477f', brilho: '#ffffff' }), veuEsc = mat('#3c4f92', { luz: '#6f8ccc', sombra: '#232f60' });
  const corona = emissivo('#ffca6a'), coronaClara = emissivo('#fff2c0'), brilho = emissivo('#9fe6ff'), branco = emissivo('#eefcff'), ouro = metal('#d8b25a', { brilho: '#fffbe0' });
  const CY = 74;
  // coroa do eclipse: anel em pé atrás do sino, com raios
  add_('x', corona, anel(v(0, CY + 4, -14), 39, 1.5)); add_('x', ouro, anel(v(0, CY + 4, -14), 35.6, 0.8));
  for (let i = 0; i < 28; i++) { const a = i / 28 * PI * 2, k = i % 4 === 0 ? 53 : i % 2 ? 44.6 : 48; add_('x', i % 2 ? corona : coronaClara, p => cone(p, v(cos(a) * 40, CY + 4 + sin(a) * 40, -14), v(cos(a + 0.03) * k, CY + 4 + sin(a + 0.03) * k, -14), 1.4, 0.15)); }
  // sino: metade lua, metade sombra
  const sino = (r, h) => p => Math.max(elip(p, v(0, CY - 8, 0), v(r, h, r)), CY - 9 - p[1]), corte = p => (p[0] * 0.62 + (p[1] - CY - 4) * 0.5 + p[2] * 0.6) - 5.4 + 7 * (Math.hypot(p[0] * 0.8 - p[2] * 0.6, p[1] - CY - 4) / 30) ** 2;
  add_('x', lua, sino(31, 27)); add_('x', eclipse, p => Math.max(sino(31.7, 27.7)(p), -corte(p)) ); add_('x', brilho, p => Math.max(sino(32, 28)(p), Math.abs(corte(p)) - 0.7));
  for (const [a, e, r] of [[2.5, 0.75, 4], [3.2, 0.42, 3], [2.9, 1.08, 2.4], [2.1, 0.4, 2.6], [3.7, 0.8, 2.6]]) { const q = v(cos(a) * cos(e) * 30.6, CY - 8 + sin(e) * 26.6, sin(a) * cos(e) * 30.6); add_('x', luaEsc, p => Math.max(elip(p, q, v(r, r, r)), sino(31.4, 27.4)(p))); }
  for (const [a, e] of [[0.5, 0.5], [0.95, 0.85], [1.2, 0.35], [0.2, 0.95], [1.5, 0.7], [0.75, 0.2], [1.75, 1.05]]) { const q = v(cos(a) * cos(e) * 31.8, CY - 8 + sin(e) * 27.8, sin(a) * cos(e) * 31.8); add_('x', branco, p => elip(p, q, v(0.85, 0.85, 0.85))); }
  // barra ondulada do sino
  for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2; add_('x', i % 2 ? veu : lua, p => elip(p, v(cos(a) * 30, CY - 10 - (i % 2) * 1.6, sin(a) * 30), v(4.8, 3.6, 4.8))); if (i % 2) add_('x', brilho, p => elip(p, v(cos(a) * 32.6, CY - 12.4, sin(a) * 32.6), v(1.3, 1.3, 1.3))); }
  add_('x', veuEsc, p => elip(p, v(0, CY - 11, 0), v(27, 4, 27)));
  // olhar aceso na frente do sino, sob uma tiara de ouro
  const casca = (a, e, o = 0) => v(sin(a) * cos(e) * (31.6 + o), CY - 8 + sin(e) * (27.6 + o), cos(a) * cos(e) * (31.6 + o));
  lados(s => {
    corrente(add_, eclipse, [casca(s * 0.1, 0.16, 0.6), casca(s * 0.26, 0.24, 0.8), casca(s * 0.46, 0.36, 0.6)], [2.2, 3, 1.6], 'x'); corrente(add_, corona, [casca(s * 0.14, 0.17, 2), casca(s * 0.26, 0.23, 2.4), casca(s * 0.42, 0.34, 1.6)], [1.1, 1.9, 0.6], 'x'); add_('x', coronaClara, p => elip(p, casca(s * 0.25, 0.23, 4), v(1.1, 1.1, 1.1)));
    corrente(add_, ouro, [casca(0, 0.44, 1.2), casca(s * 0.24, 0.56, 1), casca(s * 0.54, 0.62, 0.8), casca(s * 0.86, 0.52, 0.6)], [1.7, 1.4, 1.1, 0.5], 'x'); for (const [a, e, h] of [[0.24, 0.56, 7], [0.54, 0.62, 5]]) add_('x', ouro, p => cone(p, casca(s * a, e, 0.6), casca(s * a * 1.05, e + 0.06, h), 1.4, 0.2));
  });
  add_('x', ouro, p => cone(p, casca(0, 0.44, 0.6), casca(0, 0.62, 9), 2, 0.25)); add_('x', corona, p => elip(p, casca(0, 0.42, 1.8), v(2.2, 2.6, 2.2)));
  // braços de véu, com babado
  const onda = (a0, R0, y0, R1, y1, f, amp, N = 12) => Array.from({ length: N + 1 }, (_, i) => { const t = i / N, a = a0 + amp * sin(t * f + a0 * 2), R = R0 + (R1 - R0) * t; return v(cos(a) * R, y0 + (y1 - y0) * t, sin(a) * R); });
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + 0.3, P = onda(a, 9, CY - 13, 17, 10 + (i % 3) * 3, 7, 0.32); corrente(add_, i % 2 ? veu : veuEsc, P, P.map((_, k) => 5.2 - k * 0.36), 'x'); P.forEach((q, k) => { if (k && k < 12) { const d = (k % 2 ? 1 : -1) * (4.2 - k * 0.26); add_('x', k % 3 ? lua : veu, p => elip(p, v(q[0] + cos(a + 1.57) * d, q[1], q[2] + sin(a + 1.57) * d), v(2.6 - k * 0.1, 2.9 - k * 0.1, 2.6 - k * 0.1))); } }); }
  // fios longos da borda, com contas de luz
  for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2 + 0.1, P = onda(a, 29, CY - 11, 33 + (i % 3) * 4, 3 + (i % 4) * 3.4, 5.6, 0.2, 14); corrente(add_, i % 2 ? veu : luaEsc, P, P.map((_, k) => 1.75 - k * 0.09), 'x'); P.forEach((q, k) => { if (k % 3 === 2) add_('x', k % 2 ? branco : brilho, p => elip(p, q, v(1.75, 1.75, 1.75))); }); }
  add_('x', brilho, p => elip(p, v(0, CY - 16, 0), v(9, 7, 9)));
  return pronto(S, 62, 132);
}

// ---------- mascotes: filhotes dos oito ----------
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

function filhoteTartaruga() {
  const { S, add_ } = cena(), pele = mat('#a08468', { luz: '#d8bb98' }), casco = mat('#6e524a', { luz: '#a58070' }), borda = mat('#8d6d5c', { luz: '#c29b80' }), rubi = mat('#d22a44', { luz: '#ff8074', sombra: '#7a1238', brilho: '#ffffff' }), claro = emissivo('#ffffff'), bico = mat('#5a4240');
  add_('x', casco, p => Math.max(elip(p, v(0, 6, -2.4), v(7.8, 7, 8.2)), 5 - p[1])); add_('x', borda, p => elip(p, v(0, 5.4, -2.4), v(8.6, 1.7, 9)));
  for (const [x, z, dx, h, dz, r] of [[0, -2.6, 0.4, 10.4, -1.4, 2.7], [-3.6, -1, -3, 6.6, 0.6, 2], [3.6, -3, 3, 6.8, -1.6, 2], [0.4, 2.4, 0.2, 5.4, 2.4, 1.7]]) add_('x', rubi, gema(v(x, 10.4, z), v(x + dx, 10.4 + h, z + dz), r));
  lados(s => { for (const [x, z] of [[6, 3.4], [6, -7]]) { add_('x', pele, p => cone(p, v(s * x, 4.6, z), v(s * (x + 1.2), 1.4, z + 0.8), 2.3, 2)); } });
  add_('x', pele, p => elip(p, v(0, 7, 8.6), v(4, 3.8, 3.8))); add_('x', bico, p => elip(p, v(0, 5.8, 12), v(1.7, 1.2, 1))); add_('x', rubi, gema(v(0, 9.8, 8.4), v(0, 13.6, 7.6), 1.2));
  lados(s => { add_('x', VAZIO, p => elip(p, v(s * 2.3, 7.8, 11), v(1.2, 1.4, 1))); add_('x', claro, p => elip(p, v(s * 2, 8.4, 11.9), v(0.5, 0.5, 0.4))); });
  return pronto(S, 15, 24);
}
function filhoteLouva() {
  const { S, add_ } = cena(), gelo = mat('#a4d6f0', { luz: '#eefaff', sombra: '#5e88bc', brilho: '#ffffff' }), roxo = mat('#7650b8', { luz: '#b896ec', sombra: '#432e7c' }), olho = emissivo('#c86bff'), claro = emissivo('#ffffff'), lam = mat('#e2f6ff', { luz: '#ffffff', sombra: '#94c0e4' });
  corrente(add_, roxo, [v(0, 7.6, 1), v(0, 7, -4), v(0, 8, -9), v(0, 11, -12)], [2.6, 3.4, 2.6, 0.7], 'x'); corrente(add_, gelo, [v(0, 7.6, 1), v(0, 12, 2.4), v(0, 15.6, 3)], [2.4, 1.9, 1.6], 'x');
  add_('x', gelo, p => elip(p, v(0, 18.6, 4), v(4.2, 3.4, 3.4))); add_('x', roxo, p => elip(p, v(0, 16.4, 7), v(1.4, 1.2, 1.2)));
  lados(s => {
    add_('x', olho, p => elip(p, v(s * 3.9, 19.4, 5), v(2.3, 2.6, 2.2))); add_('x', claro, p => elip(p, v(s * 3.7, 20.4, 7), v(0.8, 0.9, 0.5))); corrente(add_, roxo, [v(s * 1.4, 21.4, 4), v(s * 3.4, 25.4, 4.4), v(s * 7, 26.6, 3)], [0.6, 0.5, 0.35], 'x');
    corrente(add_, gelo, [v(s * 1.8, 13.4, 3.4), v(s * 5, 11, 6), v(s * 6, 15, 8)], [1, 1.1, 1.1], 'x'); add_('x', lam, p => cone(p, v(s * 6, 15, 8), v(s * 5.4, 9, 12), 1.4, 0.15));
    for (const [z, zf] of [[0.6, 4], [-3.4, -8]]) { add_('x', roxo, p => cone(p, v(s * 2, 8, z), v(s * 6.6, 10, (z + zf) / 2), 0.85, 0.7)); add_('x', gelo, p => cone(p, v(s * 6.6, 10, (z + zf) / 2), v(s * 8.4, 0.6, zf), 0.75, 0.4)); }
    add_('x', lam, tri(v(s * 1.2, 11.6, 0), v(s * 5.4, 13, -10), v(s * 1, 8.4, -11), 0.35));
  });
  for (const x of [-1.6, 0, 1.6]) add_('x', lam, gema(v(x, 21, 3), v(x * 1.6, x ? 24 : 25.6, 2), 0.8));
  return pronto(S, 14, 28);
}
function filhoteCervo() {
  const { S, add_ } = cena(), pelo = mat('#cf9c48', { luz: '#f8dca0', sombra: '#7c5638' }), creme = mat('#f6e8c4', { luz: '#ffffff', sombra: '#c0a070' }), noite = mat('#33407e', { luz: '#6a7ecc' }), ouro = metal('#e8bc4c', { brilho: '#fffbe0' }), luz = emissivo('#ffe07a'), claro = emissivo('#ffffff');
  add_('x', pelo, p => elip(p, v(0, 10.4, -2.4), v(3.7, 3.7, 5.6))); add_('x', creme, p => elip(p, v(0, 9.4, 3), v(2.6, 3.4, 2))); add_('x', pelo, p => cone(p, v(0, 12, 2), v(0, 16.4, 4), 2.5, 2)); add_('x', pelo, p => elip(p, v(0, 18.4, 5), v(3.5, 3.3, 3.5))); add_('x', creme, p => elip(p, v(0, 17, 8), v(1.9, 1.5, 1.8))); add_('x', noite, p => elip(p, v(0, 17.6, 9.8), v(0.8, 0.6, 0.5)));
  add_('x', creme, p => cone(p, v(0, 12, -7.4), v(0, 15, -10), 1.5, 0.4)); for (const [x, y, z] of [[2.9, 12.6, -1], [2.8, 11.6, -4.4], [-2.9, 12.6, -2]]) add_('x', luz, p => elip(p, v(x * 1.12, y, z), v(0.7, 0.7, 0.7)));
  lados(s => {
    add_('x', VAZIO, p => elip(p, v(s * 2.4, 18.8, 7.2), v(1.1, 1.4, 0.9))); add_('x', claro, p => elip(p, v(s * 2.1, 19.4, 8), v(0.45, 0.5, 0.4))); add_('x', pelo, p => cone(p, v(s * 2.6, 20, 4), v(s * 6.4, 21.4, 2.6), 1.3, 0.3));
    corrente(add_, ouro, [v(s * 1.4, 21, 4.4), v(s * 3, 24.6, 3.4), v(s * 5.4, 27.4, 3.6)], [0.75, 0.65, 0.4], 'x'); add_('x', ouro, p => cone(p, v(s * 3, 24.6, 3.4), v(s * 1.8, 28, 3.6), 0.6, 0.3)); for (const [x, y] of [[5.6, 28], [1.7, 28.8]]) add_('x', luz, p => elip(p, v(s * x, y, 3.6), v(1.1, 1.1, 1.1)));
    for (const z of [1.4, -5.6]) { add_('x', pelo, p => cone(p, v(s * 2, 8.4, z), v(s * 2.3, 5, z), 1.35, 1)); add_('x', noite, p => cone(p, v(s * 2.3, 5, z), v(s * 2.3, 1.6, z), 0.95, 0.85)); add_('x', ouro, p => elip(p, v(s * 2.3, 0.9, z + 0.3), v(1.2, 0.9, 1.4))); }
  });
  return pronto(S, 14, 31);
}
function filhoteMedusa() {
  const { S, add_ } = cena(), lua = mat('#bcd8f0', { luz: '#ffffff', sombra: '#6f90c4', brilho: '#ffffff' }), noite = mat('#322b66', { luz: '#5f58a8', sombra: '#191538' }), veu = mat('#6c8cd4', { luz: '#b8d4fa', sombra: '#40589c' }), corona = emissivo('#ffca6a'), claro = emissivo('#fff6d8'), brilho = emissivo('#a8ecff');
  const sino = r => p => Math.max(elip(p, v(0, 18, 0), v(r, r * 0.92, r)), 16.6 - p[1]); add_('x', noite, sino(7.2)); add_('x', lua, p => Math.max(sino(7.5)(p), 1.6 - (p[0] * 0.7 + (p[1] - 18) * 0.5 - p[2] * 0.2)));
  add_('x', corona, anel(v(0, 21, -4), 9.4, 0.65)); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; add_('x', corona, p => cone(p, v(cos(a) * 9.6, 21 + sin(a) * 9.6, -4), v(cos(a) * 12.2, 21 + sin(a) * 12.2, -4), 0.7, 0.12)); }
  lados(s => { add_('x', corona, p => elip(p, v(s * 2.4, 19, 6.8), v(1.15, 1.5, 0.8))); add_('x', claro, p => elip(p, v(s * 2.1, 19.6, 7.6), v(0.5, 0.6, 0.4))); });
  for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; add_('x', i % 2 ? veu : lua, p => elip(p, v(cos(a) * 6.6, 16, sin(a) * 6.6), v(2, 1.4, 2))); }
  for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2 + 0.3, c = cos(a), z = sin(a), b = i % 2 ? 1 : -1; corrente(add_, veu, [v(c * 5, 15.6, z * 5), v(c * 6 - z * b, 11.6, z * 6 + c * b), v(c * 5.4 + z * b, 7.6, z * 5.4 - c * b), v(c * 7, 4 + (i % 3), z * 7)], [1, 0.85, 0.7, 0.45], 'x'); add_('x', brilho, p => elip(p, v(c * 7, 4 + (i % 3), z * 7), v(0.9, 0.9, 0.9))); }
  add_('x', veu, p => cone(p, v(0, 15, 0), v(0, 8, 0), 2.8, 1));
  return pronto(S, 14, 34);
}

const MASCOTES = { mascote_solaria: { f: filhoteEscaravelho, sombra: [17, 6] }, mascote_mare: { f: filhotePolvo, sombra: [12, 4.5] }, mascote_vesperia: { f: filhoteDragao, sombra: [12, 4.5] }, mascote_brasa: { f: filhoteTita, sombra: [14, 5] },
  mascote_serra: { f: filhoteTartaruga, sombra: [15, 5.5] }, mascote_picos: { f: filhoteLouva, sombra: [12, 4.5] }, mascote_planalto: { f: filhoteCervo, sombra: [11, 4] }, mascote_fronteira: { f: filhoteMedusa, sombra: [11, 4] } };
const G = { W: 520, H: 560, CY: 455 };
module.exports = {
  chefao_solaria: { f: escaravelho, esc: 0.2, sombra: [150, 62], dim: G }, chefao_mare: { f: polvo, esc: 0.235, sombra: [150, 60], dim: G },
  chefao_vesperia: { f: dragaoDeOssos, esc: 0.225, sombra: [130, 52], dim: G }, chefao_brasa: { f: tita, esc: 0.215, sombra: [155, 62], dim: G },
  chefao_serra: { f: tartaruga, esc: 0.245, sombra: [170, 74], dim: G }, chefao_picos: { f: louvaDeus, esc: 0.215, sombra: [150, 62], dim: G },
  chefao_planalto: { f: cervo, esc: 0.24, sombra: [130, 50], dim: G }, chefao_fronteira: { f: medusa, esc: 0.27, sombra: [130, 54], dim: G },
};
// os mascotes ficam fora da lista de monstros: quem usa é arte/cosmeticos.js
Object.defineProperty(module.exports, 'MASCOTES', { value: MASCOTES });
