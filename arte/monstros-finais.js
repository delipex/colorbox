// KROMATIKE: monstros do Nv 50 ao 60 e chefes de Party com desenho próprio (antes eram outros monstros pintados).
// Usado por arte/monstros.js. Olham para +z (frente), y para cima.
const B = require('../src/boneco');
const { v, sdEllipsoid: elip, sdRoundCone: cone, sdRoundBox: caixaR, caixa, gume, material: mat, emissivo, cena } = B.FORMAS;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lim = x => Math.max(0, Math.min(1, x)), PI = Math.PI;
const mistura = (a, b, t) => v(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);

// ---------- formas ----------
// triângulo com espessura (membranas de asa, véus, nadadeiras)
function tri(a, b, c, e) {
  const ba = sub(b, a), cb = sub(c, b), ac = sub(a, c), n = cross(ba, ac), nn = dot(n, n), n1 = cross(ba, n), n2 = cross(cb, n), n3 = cross(ac, n);
  const aresta = (p, q, d) => { const w = sub(p, q), t = lim(dot(d, w) / dot(d, d)), r = [d[0] * t - w[0], d[1] * t - w[1], d[2] * t - w[2]]; return dot(r, r); };
  return p => {
    const pa = sub(p, a), pb = sub(p, b), pc = sub(p, c);
    const lados = Math.sign(dot(n1, pa)) + Math.sign(dot(n2, pb)) + Math.sign(dot(n3, pc));
    return Math.sqrt(Math.abs(lados) < 2.5 ? Math.min(aresta(p, a, ba), aresta(p, b, cb), aresta(p, c, ac)) : dot(n, pa) ** 2 / nn) - e;
  };
}
// anel em pé (plano xy), centro c, raio R, espessura r; deitado = plano xz
const anel = (c, R, r) => p => Math.hypot(Math.hypot(p[0] - c[0], p[1] - c[1]) - R, p[2] - c[2]) - r;
const anelDeitado = (c, R, r) => p => Math.hypot(Math.hypot(p[0] - c[0], p[2] - c[2]) - R, p[1] - c[1]) - r;
const disco = (c, R, e) => p => { const a = Math.hypot(p[0] - c[0], p[1] - c[1]) - R, b = Math.abs(p[2] - c[2]) - e; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - 0.2; };
// cristal: losango comprido entre a e b
const cristal = (a, b, r) => { const m = mistura(a, b, 0.35); const f = cone, g = p => Math.min(f(p, a, m, r * 0.35, r), f(p, m, b, r, 0.12)); return g; };
const corrente = (add_, m, pts, rs, grupo = 'pele') => { for (let i = 0; i < pts.length - 1; i++) add_(grupo, m, p => cone(p, pts[i], pts[i + 1], rs[i], rs[i + 1])); };
const lados = fn => { for (const s of [-1, 1]) fn(s); };
// pontos de estrela espalhados na superfície
const estrelas = (add_, m, lista, r = 0.42) => { for (const [x, y, z] of lista) add_('x', m, p => elip(p, v(x, y, z), v(r, r, r))); };
// asa de couro: braço, três dedos e membrana recortada
function asa(add_, s, o, c, d, q, osso, pele, garra) {
  add_('x', osso, p => cone(p, o, c, 1.8, 1.1));
  for (const [t, r] of [[d[0], 0.95], [d[1], 0.75], [d[2], 0.7]]) add_('x', osso, p => cone(p, c, t, r, 0.25));
  if (garra) add_('x', garra, p => cone(p, c, v(c[0] + s * 0.4, c[1] + 3.6, c[2] + 1.2), 0.75, 0.1));
  const m = (a, b, k) => mistura(mistura(a, b, 0.5), c, k), m1 = m(d[0], d[1], 0.24), m2 = m(d[1], d[2], 0.24), m3 = m(d[2], q, 0.22);
  const peles = Array.isArray(pele) ? pele : [pele];
  [[d[0], m1], [m1, d[1]], [d[1], m2], [m2, d[2]], [d[2], m3], [m3, q], [q, o]].forEach(([a, b], i) => add_('x', peles[(i >> 1) % peles.length], tri(c, a, b, 0.28)));
}
const pata = (add_, x, y, z, r, coxa, perna, garra) => lados(s => {
  add_('pele', coxa, p => elip(p, v(s * x, y, z), v(r * 0.85, r * 1.5, r * 1.15)));
  add_('x', perna, p => cone(p, v(s * (x + 0.6), y - 2.6, z - 0.6), v(s * (x + 0.9), 2, z + 0.6), r * 0.6, r * 0.42));
  add_('x', perna, p => elip(p, v(s * (x + 0.9), 1.2, z + 1.5), v(1.8, 1.1, 2.5)));
  if (garra) for (const d of [-1, 0, 1]) add_('x', garra, p => cone(p, v(s * (x + 0.9) + d * 1.1, 1.1, z + 3.4), v(s * (x + 0.9) + d * 1.3, 0.4, z + 5), 0.5, 0.1));
});
const fim = (S, raio, alto) => { S.raio = raio; S.alto = alto; return S; };

// ---------- cores ----------
const M = {
  noite: mat('#2f4280', { brilho: '#9ab8ff' }), noiteEsc: mat('#1f2b58'), ceu: mat('#4f79b8', { brilho: '#d8f0ff' }), nevoa: mat('#a9d4e2', { brilho: '#ffffff' }), nevoaEsc: mat('#6c9db8'),
  ouro: mat('#e0b450', { brilho: '#fff4c4' }), ouroEsc: mat('#9c7430'), marmore: mat('#e6ddc8', { brilho: '#ffffff' }), marmoreEsc: mat('#a99e88'),
  obs: mat('#4a4060', { brilho: '#b8a6e6', luz: '#75689a' }), obsEsc: mat('#2e263e', { luz: '#50456a' }), vazio: mat('#0e0a14', { luz: '#0e0a14', base: '#0e0a14', sombra: '#0e0a14' }),
  aco: mat('#626b7e', { brilho: '#dbe4f4' }), acoEsc: mat('#3a4050'), osso: mat('#e2d8c2'), ossoEsc: mat('#a99c84'),
  pano: mat('#43305e'), panoEsc: mat('#2b1f40'), carmim: mat('#8a2338'), carmimEsc: mat('#561525'), pele: mat('#c4dfe8'), cabelo: mat('#eef6fa'),
  lava: emissivo('#ff7a2c'), lavaClara: emissivo('#ffd36a'), corona: emissivo('#ff9d3a'), coronaRosa: emissivo('#ff5f8a'), violeta: emissivo('#c98bff'), ciano: emissivo('#7ce8ff'), estrela: emissivo('#e8f8ff'), sol: emissivo('#ffe49a'), verde: emissivo('#7dffce'), rosa: emissivo('#ff86d8'),
  draco: mat('#6b459c', { brilho: '#c9a4ff' }), dracoEsc: mat('#4a2e72'), ventre: mat('#dba36c'), membrana: mat('#b2486f', { brilho: '#ff9a8a' }), ossoAsa: mat('#36224f'),
  leao: mat('#d99a45', { brilho: '#ffe6a8' }), leaoEsc: mat('#9a6428'), abismo: mat('#1f6f78', { brilho: '#8affea' }), abismoEsc: mat('#134650'), abismoVentre: mat('#9ed8b8'),
  cr: mat('#e8596a', { brilho: '#ffd8dc' }), co: mat('#f0be4a', { brilho: '#fff4c8' }), ca: mat('#4f9ce8', { brilho: '#dff2ff' }), cv: mat('#a566e0', { brilho: '#f0d8ff' }), prisma: mat('#c4b4ea', { brilho: '#ffffff', luz: '#e6fbff' }), prismaEsc: mat('#7f6cb0'),
  la: mat('#8a5a3c', { brilho: '#e0b080' }), laEsc: mat('#5c3826'), laClara: mat('#b98456', { brilho: '#ffe0b0' }), neve: mat('#eef6ff', { brilho: '#ffffff' }), gelo: mat('#7cc4ee', { brilho: '#ffffff', luz: '#d8f4ff' }), marfim: mat('#f2e6c8', { brilho: '#ffffff' }),
};

// ---------- monstros ----------
function draco() {
  const { S, add_ } = cena(), C = M.draco, E = M.dracoEsc, V = M.ventre, K = M.osso, L = emissivo('#ffb24a');
  add_('pele', C, p => elip(p, v(0, 13.5, -3), v(5.2, 5.2, 8.6))); add_('pele', C, p => elip(p, v(0, 16, 4.4), v(5.2, 5.8, 5)));
  add_('x', V, p => elip(p, v(0, 14.6, 6), v(3.7, 5.6, 4.6))); add_('x', V, p => elip(p, v(0, 11.4, -1), v(3.6, 3.9, 7)));
  corrente(add_, C, [v(0, 19, 6.5), v(0, 25.5, 10.6), v(0, 31.5, 11)], [3.7, 2.6, 2.3]);
  for (let i = 0; i < 5; i++) add_('x', V, p => elip(p, v(0, 19.5 + i * 2.5, 9.6 + Math.min(i, 2) * 1.7), v(1.9 - i * 0.12, 1.05, 1.7)));
  add_('pele', C, p => elip(p, v(0, 33.4, 12.6), v(3, 2.7, 3.6))); add_('x', C, p => cone(p, v(0, 33.4, 14.6), v(0, 32.6, 20.4), 2.1, 1.25));
  add_('x', E, p => cone(p, v(0, 30.6, 13.6), v(0, 29, 19), 1.35, 0.7)); add_('x', L, p => cone(p, v(0, 31.4, 14), v(0, 30.9, 18.6), 0.8, 0.45));
  lados(s => {
    add_('x', K, p => cone(p, v(s * 1.7, 35.2, 11.4), v(s * 3.4, 38.6, 6.8), 1, 0.55)); add_('x', K, p => cone(p, v(s * 3.4, 38.6, 6.8), v(s * 3.7, 42.4, 4.6), 0.55, 0.12)); add_('x', K, p => cone(p, v(s * 2.6, 32.4, 11), v(s * 4.8, 32, 7.6), 0.7, 0.1));
    add_('x', M.ossoAsa, p => elip(p, v(s * 1.9, 34.9, 14.6), v(1, 0.7, 1.5))); add_('x', M.sol, p => elip(p, v(s * 2.2, 34.1, 14.9), v(0.62, 0.62, 0.8)));
    add_('x', M.ossoAsa, p => elip(p, v(s * 0.7, 33.6, 20.6), v(0.35, 0.3, 0.4))); add_('x', K, p => cone(p, v(s * 0.9, 31.7, 19.2), v(s * 0.9, 30.2, 19.5), 0.38, 0.08));
    asa(add_, s, v(s * 3.4, 19, 1.4), v(s * 9.6, 32, -2.6), [v(s * 23.4, 38.5, -6), v(s * 23, 25.5, -9.5), v(s * 15.6, 15.6, -11.6)], v(s * 3.6, 15.4, -8.4), M.ossoAsa, M.membrana, K);
  });
  for (const [y, z, h] of [[36.4, 10, 2.6], [32.6, 8.4, 3], [28.4, 7.8, 3], [24.4, 5.2, 3], [21.8, 1, 3.2], [19.4, -3.4, 3], [17.6, -7.6, 2.6]]) add_('x', L, p => cone(p, v(0, y - 1.2, z), v(0, y + h * 0.65, z - h * 0.75), 0.85, 0.12));
  pata(add_, 3.6, 11.6, 5.4, 2.5, C, E, K); pata(add_, 3.8, 11.6, -6.4, 3.3, C, E, K);
  const t = [v(0, 13, -10), v(-2, 9, -16), v(-7, 5.4, -20), v(-13, 4.6, -20.5), v(-18, 6.6, -17.6)], r = [3.4, 2.4, 1.7, 1.15, 0.7]; corrente(add_, C, t, r);
  add_('x', L, p => cone(p, t[4], v(-21.2, 9.8, -14.6), 1.7, 0.15)); for (let i = 1; i < 4; i++) add_('x', L, p => cone(p, v(t[i][0], t[i][1] + r[i] - 0.3, t[i][2]), v(t[i][0], t[i][1] + r[i] + 1.7, t[i][2] - 0.9), 0.6, 0.1));
  return fim(S, 28, 46);
}

// Arauto Astral: mensageiro encapuzado que flutua, manto de céu estrelado, auréola e cajado de estrela
function arautoAstral() {
  const { S, add_ } = cena();
  add_('x', M.noite, p => cone(p, v(0, 8, 0), v(0, 29, 0), 7.4, 4.2));
  for (const [x, z, y] of [[-5, 2, 1.5], [0, 4.6, 0.6], [5, 2, 2], [-3, -4, 1.2], [3.4, -4, 0.4]]) add_('x', M.noiteEsc, p => cone(p, v(x * 0.9, 9, z), v(x * 1.25, y + 1, z * 1.3), 2.6, 0.3));
  add_('x', M.ouro, p => cone(p, v(0, 10, 4.4), v(0, 29, 3), 1.7, 1.1)); add_('x', M.noiteEsc, p => elip(p, v(0, 31.5, 0), v(6.6, 3.4, 4.6)));
  lados(s => { add_('x', M.ouro, p => elip(p, v(s * 6.2, 32.6, 0), v(2.8, 1.9, 3))); add_('x', M.noite, p => cone(p, v(s * 6.2, 31, 0), v(s * 8.2, 23.5, 4.6), 2, 2.9)); add_('x', M.pele, p => elip(p, v(s * 8.4, 22.4, 6), v(1.2, 1.2, 1.2))); });
  add_('x', M.noite, p => elip(p, v(0, 39.4, -0.4), v(4.7, 5.6, 4.8))); add_('x', M.noite, p => cone(p, v(0, 43.6, -1), v(0, 48.4, -4.4), 2.4, 0.3)); add_('x', M.vazio, p => elip(p, v(0, 38.6, 2.6), v(3.2, 3.9, 2.6)));
  lados(s => add_('x', M.ciano, p => elip(p, v(s * 1.4, 39.2, 5), v(0.75, 0.42, 0.4))));
  add_('x', M.sol, anel(v(0, 40.5, -4.6), 9.4, 0.5)); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; add_('x', M.ouro, p => cone(p, v(Math.cos(a) * 9.6, 40.5 + Math.sin(a) * 9.6, -4.6), v(Math.cos(a) * 12.6, 40.5 + Math.sin(a) * 12.6, -4.6), 0.75, 0.1)); }
  add_('x', M.ouroEsc, p => cone(p, v(-8.6, 4, 7), v(-8.6, 42, 5.4), 0.6, 0.6)); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, k = i % 2 ? 2.8 : 5; add_('x', M.ciano, p => cone(p, v(-8.6, 46, 5.2), v(-8.6 + Math.cos(a) * k, 46 + Math.sin(a) * k, 5.2), 1.1, 0.12)); }
  estrelas(add_, M.estrela, [[-3, 14, 6.4], [4, 18, 5.2], [3.2, 11, 7], [-5.6, 20, 3.4], [6.6, 13, 3.4], [-2.8, 25, 4.8], [6.8, 8, 4.4]], 0.5); estrelas(add_, M.ciano, [[11, 32, 4], [12, 20, -2], [-13, 27, -3]], 0.9);
  return fim(S, 17, 53);
}

// Colosso de Obsidiana: gigante de blocos de vidro vulcânico, rachado por lava
function colossoObsidiana() {
  const { S, add_ } = cena();
  add_('x', M.obs, p => caixaR(p, v(0, 28.4, 0), v(8, 5.4, 4.6), 1.4)); add_('x', M.obsEsc, p => caixaR(p, v(0, 18.6, 0), v(4.8, 4, 3.6), 1.2));
  add_('x', M.lava, p => elip(p, v(0, 28, 6), v(3.6, 3.9, 1.7))); add_('x', M.lavaClara, p => elip(p, v(0, 28, 7.4), v(2, 2.2, 1.1))); for (const y of [16.4, 20]) add_('x', M.lava, caixa(v(-3, y, 5), v(3, y + 1, 5), 0.5, 0.5, 0.15, [0, 1, 0]));
  add_('x', M.obs, p => caixaR(p, v(0, 41, 2.4), v(3.2, 3.4, 3), 0.9)); add_('x', M.obsEsc, p => caixaR(p, v(0, 43.4, 3), v(3.9, 0.7, 3.6), 0.5)); add_('x', M.obsEsc, p => caixaR(p, v(0, 38, 4), v(2.6, 1, 2.4), 0.6)); lados(s => add_('x', M.lavaClara, p => caixaR(p, v(s * 1.9, 41.2, 6.4), v(1, 0.6, 0.4), 0.15)));
  for (const [x, h] of [[-2.4, 5], [0, 8], [2.4, 5]]) add_('x', M.obs, cristal(v(x, 44, 0.4), v(x * 1.5, 44 + h, -2), 1.4));
  lados(s => {
    add_('x', M.obsEsc, p => caixaR(p, v(s * 12.6, 31.4, 0), v(3, 3, 3.6), 1.4)); for (const [x, y, z, h] of [[11.4, 34, -1, 8.4], [14.6, 33, 1.4, 5.6]]) add_('x', M.obs, cristal(v(s * x, y, z), v(s * (x + 2.4), y + h, z - 2), 1.9));
    add_('x', M.obs, p => cone(p, v(s * 13.8, 28, 0.6), v(s * 15.4, 18, 2.4), 2.6, 2.9)); add_('x', M.obsEsc, p => caixaR(p, v(s * 15.6, 11.4, 3.4), v(2.9, 3.6, 2.9), 1.4)); for (const d of [-2, 0.2, 2.4]) add_('x', M.lava, p => caixaR(p, v(s * 15.6 + d, 9.8, 7.7), v(0.35, 2, 0.4), 0.1)); add_('x', M.lava, p => caixaR(p, v(-15.6 - 4.3, 11.6, 3.2), v(0.35, 2.4, 0.5), 0.1));
    add_('x', M.obs, p => cone(p, v(s * 4.4, 15, 0), v(s * 5.6, 6, 0.6), 3, 3)); add_('x', M.obsEsc, p => caixaR(p, v(s * 5.8, 2.6, 1.6), v(2.7, 1.5, 3.4), 1.1));
    add_('x', M.lava, caixa(v(s * 3.6, 31, 5.9), v(s * 8.4, 34, 5.7), 0.5, 0.6)); add_('x', M.lava, caixa(v(s * 3.4, 25.4, 5.9), v(s * 7.6, 22.8, 5.7), 0.5, 0.6)); add_('x', M.lava, caixa(v(s * 5, 12.4, 3.2), v(s * 5.8, 6.4, 3.9), 0.5, 0.6)); add_('x', M.lava, caixa(v(s * 14, 26, 3.2), v(s * 15, 19, 5.3), 0.5, 0.6));
  });
  return fim(S, 23, 54);
}

// Serpente Astral: cobra de corpo enrolado, capuz aberto e escamas de céu
function serpenteAstral() {
  const { S, add_ } = cena(), pts = [], rs = [];
  for (let i = 0; i <= 16; i++) { const a = i / 16 * PI * 3.3 + 0.5, R = 11.5 - i * 0.42; pts.push(v(Math.cos(a) * R, 3 + i * 0.52, Math.sin(a) * R * 0.92 - 1)); rs.push(i < 3 ? 1 + i * 0.75 : 3.2); }
  corrente(add_, M.noite, pts, rs); for (let i = 4; i < 16; i += 2) add_('x', i % 4 ? M.ciano : M.ouro, p => elip(p, v(pts[i][0] * 1.02, pts[i][1] + 2.9, pts[i][2] * 1.02), v(1.5, 0.6, 1.5)));
  const n = [pts[16], v(0, 18, -3), v(0, 27, -1.4), v(0, 35, 2)]; corrente(add_, M.noite, n, [3.2, 3.5, 3.3, 2.7]);
  for (let i = 0; i < 6; i++) add_('x', M.ouro, p => elip(p, v(0, 16.5 + i * 3.1, 0.4 + i * 0.85), v(2.3, 1.2, 1.5)));
  lados(s => { add_('x', M.noiteEsc, tri(v(0, 38, 0), v(s * 9.4, 32.5, -1.6), v(0, 20, -3), 0.7)); add_('x', M.ciano, tri(v(s * 2.4, 34, 0.2), v(s * 7.4, 32, -0.8), v(s * 1.8, 24, -1.6), 0.75)); add_('x', M.ouro, p => cone(p, v(0, 38, 0), v(s * 9.4, 32.5, -1.6), 0.8, 0.5)); });
  add_('pele', M.noite, p => elip(p, v(0, 38.4, 4), v(3.7, 2.9, 5))); add_('x', M.noiteEsc, p => cone(p, v(0, 35.6, 4), v(0, 34.6, 8.6), 1.6, 0.8)); add_('x', M.rosa, p => cone(p, v(0, 36.4, 7), v(0, 35.8, 13), 0.5, 0.12));
  lados(s => { add_('x', M.sol, p => elip(p, v(s * 2.7, 39.4, 6), v(0.8, 0.7, 0.9))); add_('x', M.osso, p => cone(p, v(s * 1.3, 36.8, 8), v(s * 1.3, 34, 8.3), 0.45, 0.08)); add_('x', M.ouro, cristal(v(s * 2, 40, 2), v(s * 5, 46, -2.6), 1)); }); add_('x', M.ciano, cristal(v(0, 40.6, 2.4), v(0, 48.4, -2), 1.5));
  estrelas(add_, M.estrela, [[2.6, 22, 0.8], [-2.6, 28, 1.4], [2.4, 31, 2.4], [-3, 19, -0.6]], 0.42);
  return fim(S, 17, 51);
}

// Quimera Astral: leão de juba solar, cabeça de bode nas costas e cauda de serpente
function quimeraAstral() {
  const { S, add_ } = cena(), C = M.leao, E = M.leaoEsc;
  add_('pele', C, p => elip(p, v(0, 13, -3), v(4.8, 4.8, 8.8))); add_('pele', C, p => elip(p, v(0, 15.4, 4.6), v(5.2, 5.6, 5))); pata(add_, 3.4, 11.4, 6, 2.5, C, E, M.osso); pata(add_, 3.6, 11.4, -7, 3, C, E, M.osso);
  for (let k = 0; k < 2; k++) for (let i = 0; i < 13; i++) { const a = i / 13 * PI * 2 + k * 0.24, R = k ? 8.6 : 6.6, z = k ? 6 : 8.4; add_('x', k ? M.corona : M.sol, p => cone(p, v(Math.cos(a) * 3, 21.4 + Math.sin(a) * 3, z), v(Math.cos(a) * R, 21.4 + Math.sin(a) * R, z - 3.4), 1.7, 0.2)); }
  add_('pele', C, p => elip(p, v(0, 21.6, 10.4), v(3.9, 3.8, 3.8))); add_('x', M.marmore, p => elip(p, v(0, 20.2, 13.6), v(2.2, 1.7, 2))); add_('x', M.vazio, p => elip(p, v(0, 21.2, 15.3), v(0.9, 0.55, 0.5))); add_('x', M.vazio, p => elip(p, v(0, 18.6, 13.8), v(1.5, 0.7, 1.2)));
  lados(s => { add_('x', M.ciano, p => elip(p, v(s * 1.8, 22.9, 13.5), v(0.75, 0.6, 0.5))); add_('x', M.osso, p => cone(p, v(s * 0.9, 18.9, 14.8), v(s * 0.9, 17.2, 15), 0.4, 0.08)); add_('x', E, p => elip(p, v(s * 3, 25.4, 9), v(1.2, 1.4, 0.8))); });
  corrente(add_, M.noite, [v(0, 16.5, -3), v(1.6, 22, -3.4), v(2.6, 27, -1.4)], [3, 2.2, 1.9]); add_('x', M.noite, p => cone(p, v(2.6, 28.4, -1), v(3.2, 26.6, 4), 2.3, 1.2)); add_('x', M.marmore, p => cone(p, v(3, 26, 3), v(3.1, 22.8, 3.2), 0.8, 0.12));
  lados(s => { corrente(add_, M.ouro, [v(2.6 + s * 1.3, 30.2, -1.4), v(2.6 + s * 3.8, 34, -3.4), v(2.6 + s * 5.6, 32.4, -7), v(2.6 + s * 5.4, 28.8, -7.4)], [0.95, 0.8, 0.5, 0.12], 'x'); add_('x', M.sol, p => elip(p, v(2.8 + s * 1.6, 28.8, 1.1), v(0.6, 0.5, 0.6))); });
  corrente(add_, M.abismo, [v(0, 14, -11), v(-3, 17, -16), v(-6, 23, -16), v(-6.4, 28, -12)], [1.8, 1.6, 1.4, 1.3]); add_('x', M.abismo, p => elip(p, v(-6.6, 29.2, -10), v(1.9, 1.5, 2.8))); lados(s => add_('x', M.rosa, p => elip(p, v(-6.6 + s * 1.3, 29.8, -8.4), v(0.45, 0.4, 0.5))));
  estrelas(add_, M.estrela, [[4.4, 15, -3], [-4.4, 14, -5], [4.2, 12, -8], [-4.6, 16.6, 0], [4.8, 17, 2]], 0.5);
  return fim(S, 20, 39);
}

// Espectro do Eclipse: caveira envolta em trapos, garras longas e um eclipse às costas
function espectroEclipse() {
  const { S, add_ } = cena();
  add_('x', M.vazio, disco(v(0, 33, -5.4), 8.8, 0.3)); add_('x', M.corona, anel(v(0, 33, -5.2), 9.6, 0.75)); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2, k = i % 2 ? 12.2 : 14.6; add_('x', i % 2 ? M.lavaClara : M.corona, p => cone(p, v(Math.cos(a) * 10, 33 + Math.sin(a) * 10, -5.4), v(Math.cos(a) * k, 33 + Math.sin(a) * k, -5.6), 0.85, 0.1)); }
  add_('x', M.pano, p => cone(p, v(0, 15, 0), v(0, 28, 0), 5.4, 4)); for (const [x, z, y, r] of [[-5, 1.6, 4, 2.4], [-1.6, 4, 1.2, 2.5], [2.6, 3, 5, 2.3], [5.4, 0, 2, 2.3], [2, -4, 3, 2.5], [-3, -4, 0.8, 2.5]]) add_('x', x > 0 ? M.panoEsc : M.pano, p => cone(p, v(x * 0.8, 16, z * 0.8), v(x * 1.5, y, z * 1.5 - 1), r, 0.2));
  for (let i = 0; i < 4; i++) add_('x', M.osso, p => caixaR(p, v(0, 20.6 + i * 2.2, 4.3 - i * 0.1), v(3 - i * 0.1, 0.5, 0.7), 0.3)); add_('x', M.violeta, p => elip(p, v(0, 24.6, 3.4), v(1.7, 3, 1.5)));
  add_('x', M.panoEsc, p => elip(p, v(0, 29.6, -0.4), v(6.2, 2.9, 4.2))); add_('x', M.panoEsc, p => elip(p, v(0, 35, -0.8), v(4.5, 5, 4.4))); add_('x', M.osso, p => elip(p, v(0, 35.2, 2), v(3.1, 3.5, 2.8))); add_('x', M.osso, p => caixaR(p, v(0, 31.9, 3.2), v(1.7, 1.2, 1.3), 0.4)); add_('x', M.vazio, p => elip(p, v(0, 34, 4.9), v(0.5, 0.75, 0.4)));
  lados(s => { add_('x', M.vazio, p => elip(p, v(s * 1.35, 35.6, 4.3), v(1.05, 1.15, 0.8))); add_('x', M.violeta, p => elip(p, v(s * 1.35, 35.5, 4.9), v(0.5, 0.5, 0.4)));
    corrente(add_, M.panoEsc, [v(s * 5.6, 29.4, 0), v(s * 9.4, 24, 2.6)], [2.1, 2.3], 'x'); corrente(add_, M.osso, [v(s * 9.4, 23.6, 3), v(s * 10.6, 17.4, 7)], [0.95, 0.75], 'x'); for (const d of [-1.5, 0, 1.5]) add_('x', M.osso, p => cone(p, v(s * 10.6 + d * 0.5, 17.4, 7), v(s * 11 + d * 1.5, 11, 9.4), 0.6, 0.1)); });
  return fim(S, 18, 49);
}

// Executor do Eclipse: carrasco de armadura negra com machado de duas lâminas
function executorEclipse() {
  const { S, add_ } = cena();
  lados(s => { add_('x', M.acoEsc, p => cone(p, v(s * 2.9, 17, 0), v(s * 3.7, 5, 0.4), 2.5, 2.2)); add_('x', M.aco, p => caixaR(p, v(s * 3.8, 2, 1.5), v(2.4, 2, 3.7), 0.9)); add_('x', M.aco, p => elip(p, v(s * 3.4, 10.4, 1.8), v(2.2, 2.4, 1.8))); });
  add_('x', M.panoEsc, tri(v(-6, 31, -3.6), v(6, 31, -3.6), v(-8, 3, -8), 0.7)); add_('x', M.panoEsc, tri(v(6, 31, -3.6), v(8.4, 4.4, -8), v(-8, 3, -8), 0.7)); add_('x', M.carmim, p => caixaR(p, v(0, 13, 3.2), v(2.5, 6, 0.5), 0.3)); add_('x', M.corona, p => elip(p, v(0, 14.6, 3.9), v(1, 1, 0.4)));
  add_('x', M.acoEsc, p => elip(p, v(0, 21, 0), v(4.7, 4, 3.8))); add_('x', M.aco, p => caixaR(p, v(0, 27.6, 0.2), v(4.6, 3.2, 2.8), 1.8)); add_('x', M.ouroEsc, p => caixaR(p, v(0, 20.2, 0.2), v(4.9, 0.8, 4.1), 0.5)); add_('x', M.corona, caixa(v(0, 24.4, 4.9), v(0, 30.6, 4.9), 0.6, 0.4));
  add_('x', M.carmim, p => elip(p, v(0, 37, -0.4), v(4.2, 4.7, 4.3))); add_('x', M.carmim, p => cone(p, v(0, 40.4, -1), v(0, 44, -3.6), 2, 0.3)); add_('x', M.carmimEsc, p => elip(p, v(0, 32.6, 0), v(5, 1.9, 4.2))); add_('x', M.acoEsc, p => elip(p, v(0, 36.2, 1.7), v(3, 3.6, 2.7))); add_('x', M.corona, p => caixaR(p, v(0, 37, 4.6), v(2.1, 0.55, 0.45), 0.1));
  lados(s => { add_('x', M.acoEsc, p => elip(p, v(s * 8, 31, 0), v(3.7, 3.3, 3.9))); add_('x', M.aco, p => cone(p, v(s * 9, 33, 0), v(s * 12.6, 37.4, -1), 1.3, 0.12)); });
  corrente(add_, M.acoEsc, [v(-8.2, 29, 0.4), v(-10.4, 21, 1), v(-10, 15, 3.6)], [2.2, 1.9, 1.8], 'x'); corrente(add_, M.acoEsc, [v(8.2, 29, 0.4), v(11, 22.6, 3), v(12.4, 23.6, 8)], [2.2, 1.9, 1.8], 'x');
  add_('x', M.ouroEsc, p => cone(p, v(12.4, 3, 8.4), v(12.4, 43, 8.4), 0.8, 0.8)); add_('x', M.acoEsc, p => elip(p, v(12.4, 38, 8.4), v(1.7, 2.6, 1.7))); add_('x', M.corona, cristal(v(12.4, 42, 8.4), v(12.4, 48, 8.4), 1));
  for (const s of [-1, 1]) { const u = v(s * 0.7071, 0, s * 0.7071), at = (d, y) => v(12.4 + u[0] * d, y, 8.4 + u[2] * d); add_('x', M.aco, tri(at(1, 38), at(8.4, 45), at(8.4, 31), 0.6)); add_('x', M.estrela, p => cone(p, at(8.4, 45), at(9.2, 38), 0.55, 0.75)); add_('x', M.estrela, p => cone(p, at(9.2, 38), at(8.4, 31), 0.75, 0.55)); add_('x', M.corona, p => elip(p, at(4.8, 38), v(1.1, 1.3, 1.1))); }
  return fim(S, 24, 51);
}

// Sentinela Astral Primordial: guardião-relíquia que flutua, olho único, anéis e lâminas de cristal
function sentinelaAstral() {
  const { S, add_ } = cena(), y = 25;
  add_('x', M.marmore, p => elip(p, v(0, y, 0), v(7, 7.6, 6.6))); add_('x', M.ouro, p => Math.max(elip(p, v(0, y, 0.2), v(7.5, 8.1, 7.1)), Math.abs(p[1] - y) - 1.2)); add_('x', M.ouroEsc, p => elip(p, v(0, y + 0.4, 5), v(4.7, 4.7, 2.8))); add_('x', M.vazio, p => elip(p, v(0, y + 0.4, 6.4), v(3.6, 3.6, 2.2))); add_('x', M.ciano, p => elip(p, v(0, y + 0.4, 7.6), v(2.2, 2.2, 1.5))); add_('x', M.estrela, p => elip(p, v(0.6, y + 1.2, 8.7), v(0.85, 0.85, 0.7)));
  add_('x', M.ouro, p => cone(p, v(0, y + 7, 0), v(0, y + 13, 0), 2.6, 0.6)); add_('x', M.ciano, cristal(v(0, y + 12, 0), v(0, y + 21, 0), 1.9)); add_('x', M.marmoreEsc, p => cone(p, v(0, y - 6, 0), v(0, y - 13, 0), 4.2, 1.5)); add_('x', M.ouro, p => cone(p, v(0, y - 12, 0), v(0, y - 20, 0), 1.9, 0.2));
  add_('x', M.ouro, anelDeitado(v(0, y - 1, 0), 13.6, 0.85)); add_('x', M.sol, anel(v(0, y, -2), 11.8, 0.55));
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; add_('x', i % 2 ? M.ciano : M.marmore, p => elip(p, v(Math.cos(a) * 13.6, y - 1, Math.sin(a) * 13.6), v(1.3, 1.6, 1.3))); }
  lados(s => { for (const [dy, l, h] of [[7, 11, 12], [0, 14, 2], [-7, 10, -8]]) { const a = v(s * 9.4, y + dy * 0.8, -3), b = v(s * (9.4 + l), y + dy * 0.8 + h, -6); add_('x', M.ouroEsc, p => cone(p, a, mistura(a, b, 0.3), 1.3, 1.5)); add_('x', M.marmore, cristal(mistura(a, b, 0.2), b, 1.9)); } });
  return fim(S, 26, 48);
}

// Hidra Abissal: cinco cabeças que saem de um corpo com nadadeiras e luzes do fundo do mar
function hidraAbissal() {
  const { S, add_ } = cena(), C = M.abismo, E = M.abismoEsc;
  add_('pele', C, p => elip(p, v(0, 10, -4), v(7.8, 7, 9.6))); add_('x', M.abismoVentre, p => elip(p, v(0, 8.4, 2), v(5.4, 5.6, 5))); pata(add_, 6, 8, 3, 2.9, C, E, M.osso); pata(add_, 6.4, 8, -9, 3.3, C, E, M.osso);
  const cab = (b, m, h, d, k) => { corrente(add_, C, [b, m, h], [3 * k, 2.2 * k, 1.9 * k]); const f = v(h[0] + d[0] * 6 * k, h[1] + d[1] * 6 * k, h[2] + d[2] * 6 * k), l = v(d[2], 0, -d[0]);
    add_('pele', C, p => elip(p, v(h[0] + d[0], h[1] + 0.8, h[2] + d[2]), v(2.6 * k, 2.2 * k, 2.8 * k))); add_('x', C, p => cone(p, v(h[0] + d[0] * 2, h[1] + 0.8, h[2] + d[2] * 2), f, 1.8 * k, 1 * k)); add_('x', E, p => cone(p, v(h[0] + d[0], h[1] - 1.7 * k, h[2] + d[2]), v(f[0], f[1] - 3 * k, f[2]), 1.1 * k, 0.55 * k)); add_('x', M.verde, p => cone(p, v(h[0] + d[0], h[1] - 0.8 * k, h[2] + d[2]), v(f[0] - d[0], f[1] - 1.6 * k, f[2] - d[2]), 0.7 * k, 0.4 * k));
    for (const s of [-1, 1]) { add_('x', M.sol, p => elip(p, v(h[0] + d[0] * 2.4 + l[0] * s * 1.8 * k, h[1] + 1.8 * k, h[2] + d[2] * 2.4 + l[2] * s * 1.8 * k), v(0.65, 0.6, 0.65))); add_('x', M.verde, p => cone(p, v(h[0] + l[0] * s * 1.6 * k, h[1] + 1.6, h[2] + l[2] * s * 1.6 * k), v(h[0] - d[0] * 3 + l[0] * s * 3.6 * k, h[1] + 5 * k, h[2] - d[2] * 3 + l[2] * s * 3.6 * k), 0.8, 0.1)); } };
  cab(v(0, 14, 2), v(0, 24, 4), v(0, 32, 5), [0, -0.12, 0.99], 1.2); cab(v(-3.6, 13, 2), v(-9, 20, 5), v(-11, 26, 6), [-0.4, -0.12, 0.9], 1); cab(v(3.6, 13, 2), v(9, 20, 5), v(11, 26, 6), [0.4, -0.12, 0.9], 1); cab(v(-4, 13, -4), v(-13, 20, -3), v(-17, 18, 1), [-0.6, -0.1, 0.8], 0.85); cab(v(4, 13, -4), v(13, 20, -3), v(17, 18, 1), [0.6, -0.1, 0.8], 0.85);
  for (const [y, z, h] of [[17, -2, 6], [16.4, -6, 5.4], [14.4, -10, 4.4]]) add_('x', M.verde, tri(v(0, y - 1, z + 2), v(0, y - 1, z - 2), v(0, y + h, z - 3), 0.5));
  corrente(add_, C, [v(0, 9, -12), v(4, 6, -18), v(11, 4.6, -19), v(17, 7, -16)], [4, 2.7, 1.7, 0.9]); add_('x', M.verde, tri(v(16, 6.6, -16.4), v(21.6, 13, -13), v(21, 4, -13.6), 0.5));
  return fim(S, 26, 41);
}

// Inquisidor do Eclipse Eterno: juiz de mitra alta, máscara de ferro e espada em chamas
function inquisidorEclipse() {
  const { S, add_ } = cena();
  add_('x', M.carmim, p => cone(p, v(0, 3.4, 0), v(0, 27, 0), 9.4, 5)); add_('x', M.obsEsc, p => cone(p, v(0, 4, 5), v(0, 28, 2.6), 3.8, 2.9)); add_('x', M.ouro, caixa(v(0, 4, 9), v(0, 24, 5.7), 0.7, 0.4)); add_('x', M.ouro, caixa(v(-2.4, 17.4, 6.6), v(2.4, 17.4, 6.6), 0.6, 0.5, 0.15, [0, 1, 0]));
  add_('x', M.obs, p => caixaR(p, v(0, 30.4, 0), v(5.6, 2.6, 2.8), 1.6)); lados(s => { add_('x', M.obs, p => elip(p, v(s * 9, 33, 0), v(4, 3, 4.2))); add_('x', M.ouro, p => cone(p, v(s * 10, 34.6, 0), v(s * 14.4, 40.4, -1.4), 1.2, 0.12)); add_('x', M.ouro, p => cone(p, v(s * 7, 35, -1), v(s * 9.4, 41.6, -3), 1, 0.12)); corrente(add_, M.carmimEsc, [v(s * 9, 31, 0), v(s * 9.4, 24, 5), v(s * 2, 25.4, 10)], [2.4, 2.7, 1.8], 'x'); });
  add_('x', M.vazio, disco(v(0, 43, -4.4), 8, 0.3)); add_('x', M.coronaRosa, anel(v(0, 43, -4.2), 8.8, 0.7)); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2 + 0.3; add_('x', M.coronaRosa, p => cone(p, v(Math.cos(a) * 9, 43 + Math.sin(a) * 9, -4.4), v(Math.cos(a) * 12.6, 43 + Math.sin(a) * 12.6, -4.6), 0.8, 0.1)); }
  add_('x', M.acoEsc, p => elip(p, v(0, 39.4, 0.6), v(3.7, 4.6, 3.8))); add_('x', M.aco, p => caixaR(p, v(0, 39, 3.6), v(2, 3, 0.5), 0.6)); add_('x', M.coronaRosa, p => caixaR(p, v(0, 40.2, 4.9), v(1.9, 0.6, 0.4), 0.1)); for (const y of [36.6, 37.8]) add_('x', M.vazio, p => caixaR(p, v(0, y, 4.6), v(1.1, 0.22, 0.3), 0.08));
  add_('x', M.carmim, p => cone(p, v(0, 43.4, 0), v(0, 55, -1.4), 4, 1)); add_('x', M.ouro, p => Math.max(elip(p, v(0, 43.4, 0), v(4.4, 1.6, 4.4)), -p[1] + 42)); add_('x', M.ouro, caixa(v(0, 45, 3.7), v(0, 52, 1.6), 0.55, 0.4)); add_('x', M.ouro, caixa(v(-1.8, 49, 2.8), v(1.8, 49, 2.8), 0.5, 0.5, 0.15, [0, 1, 0]));
  add_('x', M.coronaRosa, gume(v(0, 23, 11.4), v(0, 1.4, 12.6), 1.9, 0.55)); add_('x', M.estrela, caixa(v(0, 22, 12), v(0, 5, 13), 0.4, 0.3)); add_('x', M.ouro, caixa(v(-4.6, 23.8, 11.2), v(4.6, 23.8, 11.2), 0.8, 0.8, 0.2, [0, 1, 0])); add_('x', M.ouroEsc, p => cone(p, v(0, 24, 11.2), v(0, 30, 10.6), 0.7, 0.7)); add_('x', M.coronaRosa, p => elip(p, v(0, 31, 10.5), v(1.2, 1.2, 1.2)));
  return fim(S, 19, 57);
}

// Soberano de Obsidiana: rei colossal, coroa de lava e marreta de muralha
function soberanoObsidiana() {
  const { S, add_ } = cena();
  lados(s => { add_('x', M.obsEsc, p => cone(p, v(s * 4.4, 17, 0), v(s * 5.6, 5, 0.6), 3.6, 3.2)); add_('x', M.obs, p => caixaR(p, v(s * 5.8, 2.6, 2), v(3.7, 2.6, 5), 1)); add_('x', M.ouroEsc, p => elip(p, v(s * 5.2, 11, 2.8), v(2.9, 3, 2))); });
  add_('x', M.carmim, tri(v(-9, 36, -4.6), v(9, 36, -4.6), v(-13, 2, -11), 0.9)); add_('x', M.carmimEsc, tri(v(9, 36, -4.6), v(13, 2, -11), v(-13, 2, -11), 0.9)); add_('x', M.obs, p => caixaR(p, v(0, 13.6, 4.2), v(3.4, 6.6, 0.8), 0.5)); add_('x', M.lava, caixa(v(0, 9, 5.2), v(0, 18, 5.2), 0.55, 0.35));
  add_('x', M.obsEsc, p => elip(p, v(0, 21.4, 0), v(6.6, 5, 5.2))); add_('x', M.ouro, p => caixaR(p, v(0, 20.4, 0.2), v(6.4, 1, 5.6), 0.6)); add_('x', M.obs, p => caixaR(p, v(0, 30.2, 0), v(6.6, 3.9, 3.4), 2.2)); add_('x', M.lava, p => elip(p, v(0, 30.4, 5.7), v(2.5, 2.7, 1.2))); add_('x', M.lavaClara, p => elip(p, v(0, 30.4, 6.6), v(1.3, 1.4, 0.7)));
  lados(s => { add_('x', M.lava, caixa(v(s * 2.8, 32.4, 6.2), v(s * 7.8, 35, 5.8), 0.42, 0.5)); add_('x', M.lava, caixa(v(s * 2.4, 27.6, 6.2), v(s * 6.6, 25.4, 5.8), 0.42, 0.5)); add_('x', M.obsEsc, p => elip(p, v(s * 12.4, 35.4, 0), v(5.6, 4.6, 5.8))); add_('x', M.ouro, p => Math.max(elip(p, v(s * 12.4, 35.2, 0), v(6, 4.9, 6.2)), Math.abs(p[1] - 32.8) - 0.8)); for (const [x, h] of [[10, 7], [13, 9.6], [16, 6.4]]) add_('x', M.obs, cristal(v(s * x, 38, -0.6), v(s * (x + 1.6), 38 + h, -2.4), 1.6)); });
  add_('x', M.obsEsc, p => elip(p, v(0, 41, 1.4), v(4.4, 4.8, 4.4))); add_('x', M.obs, p => caixaR(p, v(0, 41, 4.2), v(2.2, 2.7, 0.8), 0.8)); lados(s => add_('x', M.lavaClara, p => caixaR(p, v(s * 1.5, 42, 6), v(0.9, 0.6, 0.45), 0.15))); for (const x of [-1.6, 0, 1.6]) add_('x', M.acoEsc, p => cone(p, v(x, 38, 5.4), v(x * 0.7, 33.4 + Math.abs(x), 6.4), 1, 0.2));
  add_('x', M.ouro, p => Math.max(elip(p, v(0, 44.4, 1.2), v(4.9, 2, 4.9)), -elip(p, v(0, 46.4, 1.2), v(3.6, 2, 3.6)))); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + PI / 2; add_('x', i ? M.lava : M.lavaClara, p => cone(p, v(Math.cos(a) * 4.5, 45, 1.2 + Math.sin(a) * 4.5), v(Math.cos(a) * 5.4, i ? 50 : 53, 1.2 + Math.sin(a) * 5.4), 1.1, 0.12)); }
  corrente(add_, M.obs, [v(13, 32, 0.6), v(16, 24, 4), v(16, 21, 9)], [3, 2.7, 2.5], 'x'); corrente(add_, M.obs, [v(-13, 32, 0.6), v(-15.6, 23, 0), v(-15, 15.6, 2.6)], [3, 2.7, 2.5], 'x'); add_('x', M.obsEsc, p => elip(p, v(-15, 13.6, 3), v(2.9, 3.1, 2.9))); for (const y of [17.4, 20.4]) add_('x', M.lava, p => elip(p, v(-18, y, 2), v(0.6, 0.6, 1.4)));
  add_('x', M.ouroEsc, p => cone(p, v(16, 3, 10), v(16, 38, 10), 0.95, 0.95)); add_('x', M.obs, p => caixaR(p, v(16, 41.6, 10), v(2.6, 3.4, 5.6), 1.2)); add_('x', M.ouro, p => caixaR(p, v(16, 41.6, 10), v(3, 3.8, 0.9), 1.1)); for (const z of [3.2, 16.8]) add_('x', M.lava, p => caixaR(p, v(16, 41.6, z), v(2, 2.6, 0.4), 0.4)); add_('x', M.lava, p => caixaR(p, v(12.1, 41.6, 13.6), v(0.4, 1.8, 0.8), 0.2));
  return fim(S, 30, 55);
}

// Matriarca da Névoa: dama etérea de galhada, cabelos longos e véus de bruma
function matriarcaNevoa() {
  const { S, add_ } = cena();
  add_('x', M.nevoaEsc, p => cone(p, v(0, 5, 0), v(0, 24, 0), 9.6, 2.8)); add_('x', M.nevoa, p => cone(p, v(0, 4.6, 3), v(0, 24, 1), 7.8, 2.4)); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; add_('x', i % 2 ? M.nevoa : M.nevoaEsc, p => cone(p, v(Math.cos(a) * 7.6, 6, Math.sin(a) * 7.6), v(Math.cos(a + 0.5) * 14, 1.6 + (i % 3) * 1.2, Math.sin(a + 0.5) * 14), 2.7, 0.3)); }
  add_('x', M.ceu, p => elip(p, v(0, 25, 0), v(2.9, 3.4, 2.4))); add_('x', M.nevoa, p => elip(p, v(0, 29.4, 0.3), v(4, 3.6, 2.9))); add_('x', M.ciano, p => elip(p, v(0, 29.6, 3.3), v(0.95, 1.3, 0.5))); add_('x', M.pele, p => cone(p, v(0, 32, 0), v(0, 35, 0.2), 1.3, 1.2));
  add_('x', M.pele, p => elip(p, v(0, 38, 0.8), v(3.3, 4, 3.3))); lados(s => { add_('x', M.ciano, p => elip(p, v(s * 1.4, 38, 3.8), v(0.75, 0.55, 0.4))); add_('x', M.cabelo, p => elip(p, v(s * 2.9, 37.6, 0.4), v(1.4, 4.6, 2.6))); });
  add_('x', M.cabelo, p => elip(p, v(0, 40, -1), v(4.2, 3.9, 3.7))); corrente(add_, M.cabelo, [v(0, 38, -3), v(0, 28, -5.4), v(0, 16, -8), v(1.6, 7, -12)], [3.7, 3.4, 2.8, 0.6], 'x'); lados(s => corrente(add_, M.cabelo, [v(s * 3, 36, -1.6), v(s * 5.6, 26, -4.4), v(s * 8, 15, -8)], [1.8, 1.7, 0.4], 'x'));
  lados(s => { const g = [v(s * 2, 42.4, 0), v(s * 5.6, 47, -1.2), v(s * 8, 53, -1), v(s * 7.4, 58, 0.4)]; corrente(add_, M.osso, g, [0.95, 0.8, 0.6, 0.12], 'x'); for (const [a, b] of [[g[1], v(s * 10.4, 48.6, 0.4)], [g[2], v(s * 12.4, 55.6, -1.4)], [mistura(g[0], g[1], 0.6), v(s * 3.8, 50.4, 1.4)]]) add_('x', M.osso, p => cone(p, a, b, 0.6, 0.1)); add_('x', M.ciano, p => elip(p, v(s * 10.4, 48.2, 0.4), v(0.75, 1, 0.75))); });
  add_('x', M.ciano, cristal(v(0, 42.4, 3.4), v(0, 47.4, 2.8), 1));
  lados(s => { corrente(add_, M.pele, [v(s * 4, 30.6, 0.4), v(s * 9, 27, 3), v(s * 13, 31, 6)], [1.3, 1.05, 0.85], 'x'); add_('x', M.nevoa, tri(v(s * 7, 28.4, 1.6), v(s * 13, 30.4, 5.4), v(s * 12.4, 13, 3), 0.5)); add_('x', M.nevoaEsc, tri(v(s * 5, 29.6, 0), v(s * 9, 27, 3), v(s * 10, 15, -2), 0.5)); add_('x', M.ciano, p => elip(p, v(s * 13.6, 35, 6.6), v(2.2, 2.2, 2.2))); add_('x', M.estrela, p => elip(p, v(s * 13.2, 35.8, 7.6), v(1.2, 1.2, 1.4))); });
  return fim(S, 19, 60);
}

// Arquiteto do Eclipse: criador sem rosto diante de um eclipse, quatro braços e blocos do mundo em órbita
function arquitetoEclipse() {
  const { S, add_ } = cena();
  add_('x', M.vazio, disco(v(0, 40, -6), 14, 0.4)); add_('x', M.violeta, anel(v(0, 40, -5.6), 15, 0.9)); add_('x', M.corona, anel(v(0, 40, -5.8), 16.6, 0.5)); for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, k = i % 2 ? 19.4 : 23; add_('x', i % 2 ? M.violeta : M.corona, p => cone(p, v(Math.cos(a) * 16.4, 40 + Math.sin(a) * 16.4, -6), v(Math.cos(a) * k, 40 + Math.sin(a) * k, -6.2), 1.05, 0.12)); }
  add_('x', M.panoEsc, p => cone(p, v(0, 9, 0), v(0, 32, 0), 7.2, 4.2)); add_('x', M.pano, p => cone(p, v(0, 8, 3), v(0, 32, 1.4), 4.8, 3.1)); for (const [x, z] of [[-5, 2], [5, 2], [0, 5], [-3, -5], [3, -5]]) add_('x', M.panoEsc, p => cone(p, v(x, 10, z), v(x * 1.3, 1.4, z * 1.3), 2.8, 0.2)); add_('x', M.ouro, caixa(v(0, 8, 7.8), v(0, 30, 4.6), 0.75, 0.4)); for (const y of [13, 18, 23]) add_('x', M.violeta, p => elip(p, v(0, y, 7.6 - (y - 13) * 0.12), v(1, 1, 0.5)));
  add_('x', M.obs, p => caixaR(p, v(0, 34.2, 0), v(4.6, 2, 2), 1.6)); add_('x', M.ouro, p => elip(p, v(0, 38.6, 0), v(4.4, 1.3, 3.8))); add_('x', M.marmore, p => elip(p, v(0, 45, 0.6), v(3.5, 5, 3.5))); add_('x', M.ouro, caixa(v(0, 47.4, 4), v(0, 40.6, 3.6), 0.35, 0.4)); add_('x', M.violeta, p => elip(p, v(0, 45.6, 3.9), v(1.8, 1.1, 0.7))); add_('x', M.estrela, p => elip(p, v(0, 45.6, 4.5), v(0.65, 0.8, 0.4)));
  for (const x of [-2.6, -1.3, 0, 1.3, 2.6]) add_('x', M.ouro, p => cone(p, v(x, 48.6 - Math.abs(x) * 0.3, 0.4), v(x * 2.1, 56 - Math.abs(x) * 1.6, -0.6), 0.75, 0.1));
  lados(s => { add_('x', M.ouro, p => elip(p, v(s * 7.6, 37, 0), v(3, 2.4, 3.2))); corrente(add_, M.obs, [v(s * 7.6, 36, 0.4), v(s * 13.4, 34, s < 0 ? -2 : 3.4), v(s * 15.6, 41.4, s < 0 ? -3 : 6.6)], [1.8, 1.5, 1.2], 'x'); corrente(add_, M.obs, [v(s * 6.4, 32, 1), v(s * 11, 25.4, 4), v(s * 7.4, 22.6, 9.6)], [1.7, 1.4, 1.2], 'x'); add_('x', M.marmore, p => elip(p, v(s * 15.7, 42.8, s < 0 ? -3 : 7), v(1.4, 1.6, 1.4))); add_('x', M.marmore, p => elip(p, v(s * 6.6, 22.4, 10.6), v(1.4, 1.4, 1.4)));
    add_('x', s < 0 ? M.corona : M.violeta, p => caixaR(p, v(s * 16, 48.6, s < 0 ? -3 : 7.2), v(1.9, 1.9, 1.9), 0.3)); });
  add_('x', M.violeta, gume(v(0, 24, 12.4), v(0, 7, 13.4), 1.3, 0.45)); add_('x', M.ouro, caixa(v(-6, 23, 11.6), v(6, 23, 11.6), 0.55, 0.55, 0.2, [0, 1, 0]));
  for (const [x, y, z, t, m] of [[-19, 26, 2, 2.2, M.marmore], [19.6, 29, 0, 1.9, M.obs], [-17, 14, 4, 1.5, M.obs], [17.6, 15, 3, 1.7, M.marmore]]) add_('x', m, p => caixaR(p, v(x, y, z), v(t, t, t), 0.3));
  return fim(S, 25, 65);
}

// Matriarca do Prisma: gárgula de cristal com asas de vitral nas quatro cores
function maePrisma() {
  const { S, add_ } = cena(), C = M.prisma, E = M.prismaEsc, Q = [M.cr, M.co, M.ca, M.cv];
  lados(s => { add_('pele', C, p => elip(p, v(s * 4.6, 13.4, 1), v(3.2, 5, 4))); add_('x', E, p => cone(p, v(s * 5.2, 10, 3), v(s * 5.6, 3, 0.6), 2, 1.5)); add_('x', E, p => elip(p, v(s * 5.8, 1.5, 3), v(2.4, 1.5, 3.6))); for (const d of [-1.5, 0, 1.5]) add_('x', M.osso, p => cone(p, v(s * 5.8 + d, 1.4, 5.8), v(s * 5.8 + d * 1.3, 0.4, 8.4), 0.65, 0.1)); });
  add_('pele', C, p => elip(p, v(0, 18, 0), v(5.2, 5, 4.6))); add_('pele', C, p => elip(p, v(0, 26, 1), v(6.4, 6, 5))); add_('x', M.cv, p => elip(p, v(0, 26, 5), v(2.4, 3, 1.6))); add_('x', M.estrela, p => elip(p, v(0, 26.4, 6.3), v(1.1, 1.5, 0.6)));
  add_('pele', C, p => cone(p, v(0, 30, 1.4), v(0, 35, 4), 2.8, 2.3)); add_('pele', C, p => elip(p, v(0, 37, 5.4), v(3.5, 3.3, 3.8))); add_('x', C, p => cone(p, v(0, 36.2, 8), v(0, 35, 11.6), 1.9, 1.1)); add_('x', E, p => cone(p, v(0, 34, 7), v(0, 32.8, 10.4), 1.2, 0.6));
  lados(s => { add_('x', M.ciano, p => elip(p, v(s * 2, 37.8, 8.2), v(0.85, 0.6, 0.6))); for (const [k, x, y, z, q] of [[0, 1.6, 48.6, 1.4, 3], [1, 5.4, 46, -0.6, 0], [2, 8, 41.6, -1.4, 1]]) add_('x', Q[q], cristal(v(s * (1.2 + k), 39 - k * 0.8, 4 - k), v(s * x, y, z), 1.3)); });
  lados(s => { corrente(add_, C, [v(s * 6, 28.6, 1.4), v(s * 10.4, 21.6, 4), v(s * 9.4, 15, 9)], [2.5, 2, 1.6]); for (const d of [-1.3, 0, 1.3]) add_('x', M.osso, p => cone(p, v(s * 9.4 + d * 0.7, 14.4, 9.6), v(s * 9.4 + d * 1.5, 9.6, 12), 0.7, 0.1)); asa(add_, s, v(s * 4, 29, -3), v(s * 12, 42, -6), [v(s * 27, 47, -8), v(s * 27, 31, -10), v(s * 18.6, 18, -11)], v(s * 4, 21, -5), E, [Q[0], Q[1], Q[2], Q[3]], M.osso); });
  for (const [y, z, h, q] of [[31, -3, 8, 3], [26, -4, 7, 2], [21, -4.4, 6, 0]]) add_('x', Q[q], cristal(v(0, y, z), v(0, y + h * 0.7, z - h), 1.7)); corrente(add_, C, [v(0, 15, -4), v(3, 8, -11), v(9, 4, -14), v(15, 4.6, -11)], [3.2, 2.3, 1.6, 0.9]); add_('x', M.co, cristal(v(14.4, 4.6, -11.4), v(20, 8.6, -7), 1.8));
  return fim(S, 30, 52);
}

// Leviatã Celeste: baleia-dragão que nada no ar, dorso estrelado e barriga clara
function leviataCeleste() {
  const { S, add_ } = cena(), C = M.noite, y = 22;
  add_('pele', C, p => elip(p, v(0, y, 5), v(8.6, 8, 12.6))); corrente(add_, C, [v(0, y + 0.6, -4), v(0, y + 3, -14), v(0, y + 8.4, -21), v(0, y + 14.4, -24)], [7, 4.4, 2.6, 1.5]);
  add_('x', M.nevoa, p => elip(p, v(0, y - 3, 6.4), v(7.6, 5.8, 11.4))); for (const x of [-4.4, -2.2, 0, 2.2, 4.4]) add_('x', M.nevoaEsc, p => { const q = [p[0] - x, p[1], p[2]]; return Math.max(Math.abs(q[0]) - 0.28, elip(p, v(0, y - 3, 6.4), v(7.9, 6.1, 11.7)), p[1] - (y - 4)); });
  add_('x', M.vazio, p => Math.max(elip(p, v(0, y - 0.6, 6.4), v(8.3, 7.4, 11.9)), Math.abs(p[1] - (y - 1.2)) - 0.4, 6 - p[2]));
  lados(s => { add_('x', M.vazio, p => elip(p, v(s * 7.2, y + 1.6, 9.6), v(1.2, 1.5, 1.7))); add_('x', M.sol, p => elip(p, v(s * 7.9, y + 1.8, 10), v(0.8, 0.95, 1)));
    add_('x', M.ceu, tri(v(s * 7, y - 2, 6), v(s * 6.6, y - 2, -2), v(s * 24, y - 7, -8), 0.9)); add_('x', M.noiteEsc, p => cone(p, v(s * 7, y - 2, 6), v(s * 24, y - 7, -8), 1.4, 0.4));
    add_('x', M.ceu, tri(v(0, y + 13, -22.6), v(0, y + 15.6, -24.6), v(s * 13, y + 19, -24), 0.8)); add_('x', M.noiteEsc, p => cone(p, v(0, y + 14.4, -24), v(s * 13, y + 19, -24), 1.2, 0.3)); corrente(add_, M.ciano, [v(s * 3, y - 1.6, 17), v(s * 6, y - 6, 20.6), v(s * 8, y - 13, 19)], [0.6, 0.45, 0.12], 'x');
    add_('x', M.ouro, p => cone(p, v(s * 4, y + 6.4, 9), v(s * 7.6, y + 12.4, 3), 1.3, 0.15)); });
  for (const [z, h] of [[8, 5], [3, 7.4], [-2.6, 6.6], [-8, 5], [-13, 3.8]]) { const b = y + 7.4 - Math.max(0, z - 5) * 0.2 - Math.max(0, -z) * 0.06; add_('x', M.ciano, tri(v(0, b - 1.6, z + 2.2), v(0, b - 1.6, z - 1.8), v(0, b + h, z - 4), 0.5)); } add_('x', M.ouro, cristal(v(0, y + 5.4, 14), v(0, y + 13.4, 16), 1.5));
  estrelas(add_, M.estrela, [[6.6, 26.6, 3], [5, 28.4, -1], [7.8, 24, 0], [-6.6, 26.6, 4], [-5, 28.4, 0], [-7.8, 24.6, 1], [5.4, 26, -7], [-5.2, 26, -7], [3, 27.6, -12], [-3.4, 26.4, -13], [6.2, 26.6, 10.4], [-5.8, 27, 9.8], [2.6, 32, -19]], 0.6); estrelas(add_, M.ciano, [[7.6, 26, 6.4], [-7.4, 26, 7], [6.4, 24.6, -4.6]], 0.8);
  return fim(S, 29, 46);
}

// Soberano do Sol Negro: imperador esquelético que ergue um sol apagado sobre a coroa
function soberanoSolNegro() {
  const { S, add_ } = cena(), y = 60;
  add_('x', M.vazio, p => elip(p, v(0, y, 0), v(9.4, 9.4, 9.4))); add_('x', M.coronaRosa, anel(v(0, y, 0), 10.2, 0.9)); add_('x', M.lavaClara, anelDeitado(v(0, y, 0), 13, 0.6)); for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2, k = i % 2 ? 14 : 17.6; add_('x', i % 2 ? M.corona : M.coronaRosa, p => cone(p, v(Math.cos(a) * 10.4, y + Math.sin(a) * 10.4, 0), v(Math.cos(a) * k, y + Math.sin(a) * k, -0.4), 1.3, 0.12)); }
  add_('x', M.obsEsc, p => cone(p, v(0, 4, 0), v(0, 22, 0), 10, 4.6)); add_('x', M.carmim, p => cone(p, v(0, 3.6, 4), v(0, 23, 1.8), 6, 3)); add_('x', M.ouro, caixa(v(0, 3, 10), v(0, 20, 5), 0.8, 0.4)); for (const [x, z] of [[-8, 3], [8, 3], [-6, -7], [6, -7], [0, 9.4], [0, -9.4]]) add_('x', M.obsEsc, p => cone(p, v(x * 0.8, 7, z * 0.8), v(x * 1.45, 0.8, z * 1.4), 3.2, 0.3));
  add_('x', M.obsEsc, p => elip(p, v(0, 25, 0), v(3.8, 4, 3))); for (let i = 0; i < 4; i++) add_('x', M.osso, p => caixaR(p, v(0, 24.4 + i * 2.2, 2.4 + i * 0.3), v(2.6 + i * 0.4, 0.3, 1), 0.3)); add_('x', M.coronaRosa, p => elip(p, v(0, 28.4, 1.8), v(2, 3, 1.9)));
  add_('x', M.obs, p => elip(p, v(0, 33.2, -0.6), v(8, 2.8, 4.6))); lados(s => { add_('x', M.ouro, p => elip(p, v(s * 8.6, 34, 0), v(3.7, 2.9, 3.9))); for (const [dx, dy] of [[4, 5], [6, 1.4]]) add_('x', M.ouro, p => cone(p, v(s * 9.4, 34.4, 0), v(s * (9.4 + dx), 34.4 + dy, -1), 1.3, 0.12)); corrente(add_, M.osso, [v(s * 9.4, 34, 0.6), v(s * 14, 42, 3), v(s * 9.4, 50.4, 4)], [1.5, 1.2, 1], 'x'); add_('x', M.obs, p => cone(p, v(s * 13.4, 41, 2.8), v(s * 10.4, 48.6, 3.8), 2, 1.8)); for (const d of [-1.5, 0, 1.5]) add_('x', M.osso, p => cone(p, v(s * 9.2 + d * 0.5, 50.6, 4), v(s * 7.8 + d, 55, 5.6), 0.65, 0.12)); add_('x', M.carmimEsc, tri(v(s * 8.4, 33, -3), v(s * 2, 33, -4), v(s * 13, 4, -11), 0.7)); });
  add_('x', M.osso, p => elip(p, v(0, 39.6, 1.6), v(3.9, 4.2, 3.8))); add_('x', M.osso, p => caixaR(p, v(0, 35.8, 3.4), v(2.2, 1.5, 1.6), 0.5)); add_('x', M.vazio, p => elip(p, v(0, 38, 5.5), v(0.6, 0.85, 0.5))); lados(s => { add_('x', M.vazio, p => elip(p, v(s * 1.7, 40, 4.6), v(1.25, 1.3, 0.9))); add_('x', M.coronaRosa, p => elip(p, v(s * 1.7, 39.9, 5.3), v(0.6, 0.6, 0.45))); });
  add_('x', M.ouro, p => Math.max(elip(p, v(0, 42.8, 1.2), v(4.5, 1.7, 4.5)), -elip(p, v(0, 44.6, 1.2), v(3.4, 1.8, 3.4)))); for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2 + PI / 2; add_('x', M.ouro, p => cone(p, v(Math.cos(a) * 4.2, 43.4, 1.2 + Math.sin(a) * 4.2), v(Math.cos(a) * 5, 47.6, 1.2 + Math.sin(a) * 5), 0.95, 0.12)); }
  return fim(S, 22, 79);
}

// Mamute Ancestral: montanha de lã com presas enormes, neve no lombo e cristais de gelo antigos
function mamuteAncestral() {
  const { S, add_ } = cena(), C = M.la, E = M.laEsc, L = M.laClara;
  for (const [x, z] of [[5.4, 8], [5.6, -8.6]]) lados(s => { add_('pele', C, p => cone(p, v(s * x, 16, z), v(s * (x + 0.6), 5, z + 0.4), 4.6, 3.5)); add_('x', E, p => cone(p, v(s * (x + 0.6), 5.4, z + 0.4), v(s * (x + 0.6), 1.9, z + 0.6), 3.7, 3.7)); for (const d of [-2, 0, 2]) add_('x', M.marfim, p => elip(p, v(s * (x + 0.6) + d, 1.2, z + 4), v(0.95, 1, 0.8))); });
  add_('pele', C, p => elip(p, v(0, 21, -5), v(9.6, 9, 12))); add_('pele', C, p => elip(p, v(0, 26, 4), v(9.4, 9.4, 9)));
  // saia de lã comprida
  for (let i = 0; i < 9; i++) lados(s => { const z = 9 - i * 2.9, b = 11 - (i % 3) * 1.9; add_('x', i % 2 ? E : L, p => cone(p, v(s * 8.2, 19, z), v(s * (9.3 - (i > 6 ? 1.4 : 0)), b, z - 0.8), 2.3, 0.4)); });
  // cabeça alta, topete e orelhas
  add_('pele', C, p => elip(p, v(0, 32, 12.6), v(6.8, 8, 6.6))); add_('pele', C, p => elip(p, v(0, 38.6, 10.6), v(5, 4.4, 4.8)));
  for (const [x, z, y] of [[0, 14.6, 34.6], [-2.8, 14, 35.6], [2.8, 14, 35.6], [-4.8, 12, 36], [4.8, 12, 36]]) add_('x', L, p => cone(p, v(x * 0.8, 42, 10.6), v(x * 1.35, y, z + 2.6), 2, 0.35));
  lados(s => { add_('x', E, p => elip(p, v(s * 7.8, 32.6, 9), v(1.4, 4.6, 3.6))); add_('x', L, p => elip(p, v(s * 8.7, 32.2, 9.6), v(0.7, 3, 2.3))); add_('x', M.vazio, p => elip(p, v(s * 4.2, 32.6, 17.6), v(1.5, 1.4, 1))); add_('x', M.ciano, p => elip(p, v(s * 4.4, 32.6, 18.4), v(0.85, 0.8, 0.6))); });
  // tromba enrolada para cima
  corrente(add_, C, [v(0, 29.6, 17.6), v(0, 22, 20.6), v(0, 14.6, 21), v(0, 9.4, 23.4), v(0, 9.4, 27), v(0, 12.6, 28.6)], [3.7, 3, 2.5, 2.1, 1.7, 1.4]); for (const [y, z, r] of [[25, 21.6, 2.4], [21, 23, 2.1], [17, 23, 1.9]]) add_('x', E, p => elip(p, v(0, y, z), v(r, 0.5, 1.2)));
  // presas: descem, abrem e voltam em curva
  lados(s => { add_('x', E, p => elip(p, v(s * 3.8, 26, 16.6), v(2.5, 2.6, 2.4))); corrente(add_, M.marfim, [v(s * 3.9, 25.4, 17), v(s * 7, 16.6, 22), v(s * 9.4, 12, 28), v(s * 8.6, 13.4, 33.4), v(s * 5.2, 18.4, 35)], [2, 1.9, 1.6, 1.15, 0.25], 'x'); add_('x', M.gelo, p => cone(p, v(s * 6.6, 17.6, 21.4), v(s * 7.5, 15.4, 23.4), 2.35, 2.25)); });
  // neve e cristais no lombo
  add_('x', M.neve, p => elip(p, v(0, 33.4, 2.4), v(6.6, 2.7, 5.8))); add_('x', M.neve, p => elip(p, v(0, 29, -7), v(6.8, 1.9, 6.6))); add_('x', M.neve, p => elip(p, v(0, 42.4, 9.6), v(3.2, 1.3, 2.8)));
  for (const [x, y, z, h, a, r] of [[0, 34, 1, 11, 0, 2.2], [-4, 32.6, 0, 7.6, -3, 1.7], [4, 32.6, 0, 7.6, 3, 1.7], [0, 29.4, -7, 8.6, 0, 1.9], [-3.6, 28.6, -9, 5.6, -2.4, 1.4], [3.6, 28.6, -9, 5.6, 2.4, 1.4]]) add_('x', M.gelo, cristal(v(x, y, z), v(x + a, y + h, z - 3.4), r));
  corrente(add_, C, [v(0, 23, -16), v(0, 16, -19.4), v(0, 11, -19.8)], [1.7, 1.1, 0.9]); add_('x', E, p => cone(p, v(0, 11.4, -19.8), v(0, 6.6, -20.4), 1.5, 0.3));
  return fim(S, 36, 48);
}

const G = { W: 190, H: 230, CY: 200 };
module.exports = {
  draco_crepusculo: { f: draco, sombra: [22, 7.5], dim: G }, arauto_astral: { f: arautoAstral, sombra: [13, 4.6], dim: G }, colosso_prisma: { f: colossoObsidiana, sombra: [25, 8.5], dim: G }, serpente_astral: { f: serpenteAstral, sombra: [20, 7], dim: G },
  quimera_astral: { f: quimeraAstral, sombra: [19, 6.5], dim: G }, espectro_eclipse: { f: espectroEclipse, sombra: [12, 4.2], dim: G }, executor_cinza: { f: executorEclipse, sombra: [17, 6], dim: G }, sentinela_astral_elite: { f: sentinelaAstral, sombra: [16, 5.5], dim: G },
  quimera_abissal_elite: { f: hidraAbissal, sombra: [25, 8.5], dim: G }, inquisidor_eclipse_elite: { f: inquisidorEclipse, sombra: [18, 6.2], dim: G }, soberano_obsidiana: { f: soberanoObsidiana, sombra: [26, 9], dim: G }, matriarca_nevoa: { f: matriarcaNevoa, sombra: [22, 7.5], dim: G },
  arquiteto_eclipse: { f: arquitetoEclipse, sombra: [17, 6], dim: G }, mae_prisma: { f: maePrisma, sombra: [22, 7.5], dim: G }, leviata_celeste: { f: leviataCeleste, sombra: [26, 8.5], dim: G }, sol_negro: { f: soberanoSolNegro, sombra: [22, 7.5], dim: G },
  mamute_ancestral: { f: mamuteAncestral, sombra: [27, 9], dim: G },
};
// ferramentas para arte/monstros-refeitos.js (fora da lista de monstros)
Object.defineProperty(module.exports, 'FERRAMENTAS', { value: { M, tri, anel, anelDeitado, disco, cristal, corrente, lados, estrelas, asa, pata, fim, mistura, G } });
