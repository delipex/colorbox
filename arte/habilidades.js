// KROMATIKE: livro de habilidades (4 classes x 6 cores) e ícones no estilo pixel 3D.
// Uso: node arte/habilidades.js  ->  arte/habilidades/ (ícones PNG, dados.js e livro.html)
const fs = require('fs');
const path = require('path');
const B = require('../src/boneco');
const { Img, salvar, mix } = require('./pixel-util');
const { v, add, sdEllipsoid, sdRoundCone, sdRoundBox, caixa, gume, casca, cena, material } = B.FORMAS;

const PASTA = path.join(__dirname, 'habilidades');
const COR_IDS = ['rubro', 'aureo', 'anil', 'violeta'];

// ---------- textos vindos das regras do jogo (src/regras.js) ----------
function carregarRegras() {
  const raiz = path.join(__dirname, '..', 'src');
  const codigo = fs.readFileSync(path.join(raiz, 'mapa.js'), 'utf8') + '\n' + fs.readFileSync(path.join(raiz, 'regras.js'), 'utf8') + '\n;return REGRAS;';
  return new Function(codigo)();
}
const R = carregarRegras();
const REGRAS_COR = [
  'A classe e a subclasse são quem o personagem é. A primeira subclasse chega no nível 20 e a segunda no nível 40.',
  'Cada habilidade é neutra ou de uma das 4 cores. A cor define o tipo de efeito que ela tem.',
  'Nível 1: 6 habilidades (2 neutras e 1 de cada cor). Até o nível 20 são 16. Cada subclasse traz mais 4 (1 de cada cor) e uma passiva.',
  `O jogador escolhe ${R.MAX_ATIVAS} habilidades ativas no painel do personagem e só pode trocar fora do combate.`,
  'Os 3 pontos ganhos por nível vão para as cores (até 2): cada ponto deixa as habilidades daquela cor 2% mais fortes. Cores vizinhas no círculo dão +5% nas duas.',
  'Monstros com cor recebem +50% de dano da cor oposta e -50% da mesma cor. Opostas: Rubro × Anil e Áureo × Violeta.',
];
function alcanceTexto(h) {
  if (h.alvo === 'si') return 'em si';
  if (h.alvo === 'area') return h.raioArea ? `até ${h.raioArea} casas` : 'em volta';
  const [a0, a1] = h.alcance || [0, 0];
  let t = a0 === a1 ? `${a0}` : `${a0} a ${a1}`;
  if (h.alvo === 'zona') t = `área de 7 casas a ${t}`;
  if (h.alvo === 'casa' && h.caminhoMax) t = `até ${h.caminhoMax} casas`;
  if (h.linha) t += ', em linha';
  if (h.visao) t += ', com visão';
  if ((h.teleAdj || h.teleporte) && !h.linha) t += ', atravessa obstáculos';
  if (h.recarga) t += `, recarga ${h.recarga}`;
  return t;
}
const deH = (h) => ({ n: h.nome, c: h.custo, a: alcanceTexto(h), e: h.desc });
const LIVRO = {};
const PAPEIS = {
  guardiao: 'Segura a linha de frente, protege e controla quem chega perto.',
  lamina: 'Dano alto de perto, mobilidade e golpes que acumulam efeitos.',
  atirador: 'Dano à distância, posicionamento e controle do campo.',
  tecelao: 'Magia à distância, cura e controle.',
};
for (const [classe, C] of Object.entries(R.CLASSES)) {
  LIVRO[classe] = {
    nome: C.nome, papel: PAPEIS[classe], subclasses: R.SUBCLASSES[classe],
    kit: R.KITS[classe].map(([nivel, id, cor, sub]) => ({ id, nivel, cor, sub: sub || 0, ...deH(R.HABILIDADES[id]) })),
  };
}

// mecânicas que o combate passou a ter
const NOVAS_MECANICAS = ['brasas que explodem', 'chamas no chão', 'veneno em doses', 'corrosão (mais dano recebido)', 'enraizar', 'congelar (perder o turno)', 'puxar', 'trocar de lugar', 'teleporte', 'cópias ilusórias e miragem', 'armadilhas e minas', 'marca e execução', 'refletir dano', 'regeneração por turno', 'reerguer', 'selo (sem atacar)', 'roubar energia', 'escudo e cura em si', 'recarga em turnos', 'alagar, gelo, espinheiro, mato e estandarte'];

// ---------- ícones ----------
const ICONE = { W: 40, H: 40, ESC: 0.35, CY: 20, alvo: v(0, 21, 0), semSombra: true };
const YAW = 0.5;
// símbolos base de cada habilidade (formas 3D em volta de (0, 21, 0))
const C = (x, y, z) => v(x, 21 + y, z);
const escudo = (a, M, cx = 0, cy = 0) => {
  a('x', M.metal, p => sdEllipsoid(p, C(cx, cy, 0), v(4.6, 6, 0.7)));
  a('x', M.pano, p => sdEllipsoid(p, C(cx, cy, 0.35), v(3.9, 5.3, 0.6)));
  a('x', M.brilho, p => sdEllipsoid(p, C(cx, cy + 0.6, 0.9), v(1.1, 1.1, 0.4)));
};
const lamina = (a, M, de, ate, larg = 0.9) => a('x', M.lamina, gume(de, ate, larg, 0.4, [0, 0, 1]));
const rastro = (a, M, pts) => pts.forEach(([d, t]) => a('x', M.brilho, caixa(d, t, 0.25, 0.25, 0.1, [0, 0, 1])));
const bota = (a, M) => {
  a('x', M.couro, p => sdRoundBox(p, C(1, -3, 0.5), v(2.4, 3.2, 2.2), 1.2));
  a('x', M.couro, p => sdRoundBox(p, C(2.6, -5.6, 2.4), v(2.4, 1.2, 2.6), 1.0));
  a('x', M.metal, p => sdEllipsoid(p, C(1, 0.8, 0.5), v(3.2, 1.2, 2.8)));
};
const flecha = (a, M, de, ate) => {
  a('x', M.madeira, p => sdRoundCone(p, de, ate, 0.4, 0.4));
  const d = [ate[0] - de[0], ate[1] - de[1], ate[2] - de[2]], L = Math.hypot(...d), u = d.map(k => k / L);
  a('x', M.lamina, p => sdRoundCone(p, ate, add(ate, u.map(k => k * 2.6)), 1.3, 0.1));
  for (const s of [-1, 1]) a('x', M.pano, p => sdEllipsoid(p, add(de, [u[1] * s * 0.9, -u[0] * s * 0.9, 0]), v(0.9, 0.9, 0.3)));
};
const SIMBOLOS = {
  guardiao: [
    (a, M) => { escudo(a, M, -1.5, 0); rastro(a, M, [[C(3.6, 3, 1), C(7.4, 4.6, 1)], [C(4.2, 0, 1), C(8, 0, 1)], [C(3.6, -3, 1), C(7.4, -4.6, 1)]]); },
    (a, M) => { escudo(a, M, 0, -0.6); for (const ang of [20, 55, 90, 125, 160]) { const r = ang * Math.PI / 180; a('x', M.brilho, p => sdEllipsoid(p, C(Math.cos(r) * 6.8, Math.sin(r) * 6.8 - 1.4, -0.5), v(0.75, 0.75, 0.75))); } },
    (a, M) => {
      a('x', M.metal, p => sdRoundBox(p, C(0, 0, 0), v(3.6, 4.2, 3.6), 1.3));
      a('x', M.metalEsc, p => sdRoundBox(p, C(0, 0.6, 5.0), v(3.0, 0.5, 0.3), 0.1));
      for (const s of [-1, 1]) a('x', M.brilho, p => sdRoundBox(p, C(s * 1.4, 0.6, 5.2), v(0.8, 0.25, 0.2), 0.05));
      a('x', M.pano, p => sdEllipsoid(p, C(0, 6.6, -0.8), v(0.8, 2.6, 3.8)));
    },
    (a, M) => { bota(a, M); rastro(a, M, [[C(-7, 1, -1), C(-3.4, 1, -1)], [C(-7.6, -2, -1), C(-3.8, -2, -1)], [C(-7, -5, -1), C(-3.4, -5, -1)]]); },
  ],
  lamina: [
    (a, M) => { lamina(a, M, C(-4.5, -5, 0), C(4.5, 5.5, 0), 1.1); a('x', M.couro, p => sdRoundCone(p, C(-4.5, -5, 0), C(-6.4, -7.2, 0), 0.6, 0.6)); rastro(a, M, [[C(-3, 6, 1), C(1, 7.4, 1)], [C(1, 7.4, 1), C(5.6, 6, 1)]]); },
    (a, M) => { lamina(a, M, C(-1, -3, 0), C(3.6, 5, 0), 0.8); rastro(a, M, [[C(-7.5, -4, -1), C(-3, -4, -1)], [C(-8, -1, -1), C(-3.4, -1, -1)], [C(-7.5, 2, -1), C(-3, 2, -1)]]); },
    (a, M) => { lamina(a, M, C(-5, -5, 0), C(5, 5, 0), 0.8); lamina(a, M, C(5, -5, 0), C(-5, 5, 0), 0.8); a('x', M.brilho, casca(C(0, 0, -0.5), v(7.4, 7.4, 0.6), 0.5)); },
    (a, M) => { lamina(a, M, C(-4, -5, 0), C(3, 4.5, 0), 0.9); rastro(a, M, [[C(1.8, -4.5, 1), C(5.6, -2.6, 1)], [C(2.6, -1.8, 1), C(6.4, 0.1, 1)], [C(3.4, 0.9, 1), C(7.2, 2.8, 1)]]); },
  ],
  atirador: [
    (a, M) => flecha(a, M, C(-6, -5, 0), C(3.4, 3.5, 0)),
    (a, M) => { a('x', M.brilho, casca(C(1.5, 1.5, -1), v(5.2, 5.2, 0.5), 0.6)); a('x', M.brilho, p => sdEllipsoid(p, C(1.5, 1.5, -1), v(1.2, 1.2, 0.5))); flecha(a, M, C(-7, -6, 1.5), C(-0.4, 0, 1.5)); },
    (a, M) => { bota(a, M); rastro(a, M, [[C(4, 1, -1), C(7.6, 1, -1)], [C(4.4, -2, -1), C(8, -2, -1)], [C(4, -5, -1), C(7.6, -5, -1)]]); },
    (a, M) => { flecha(a, M, C(-6, -5, 0), C(2, 2.4, 0)); a('x', M.metal, p => sdRoundBox(p, C(4.2, 4.6, 0), v(1.8, 1.8, 1.8), 0.6)); rastro(a, M, [[C(6.4, 5, 1), C(8.6, 7, 1)], [C(6.6, 2.6, 1), C(9, 2.4, 1)]]); },
  ],
  tecelao: [
    (a, M) => { for (let i = 0; i <= 8; i++) { const t = i / 8, x = -6 + 12 * t, y = Math.sin(t * Math.PI * 1.5) * 2.6; a('x', M.brilho, p => sdEllipsoid(p, C(x, y, 0), v(0.65, 0.65, 0.65))); } a('x', M.brilho, p => sdEllipsoid(p, C(-6.4, 0, 0), v(1.3, 1.3, 1.3))); },
    (a, M) => { a('x', M.brilho, p => sdEllipsoid(p, C(0, 1.5, 0), v(2.6, 2.6, 2.6))); for (const [x, y] of [[-4.4, -2], [4.2, -3.4], [-2.6, 5.6], [3.6, 5]]) a('x', M.brilho, p => sdEllipsoid(p, C(x, y, 1), v(0.55, 0.55, 0.55))); a('x', M.pano, p => sdEllipsoid(p, C(0, -4.6, 0), v(4.6, 1.4, 2.6))); },
    (a, M) => { for (const k of [-4, -1.4, 1.4, 4]) { a('x', M.brilho, caixa(C(k, -6, 0), C(k * 0.6, 6, 0), 0.25, 0.25, 0.1, [0, 0, 1])); a('x', M.brilho, caixa(C(-6, k, 0), C(6, k * 0.6, 0), 0.25, 0.25, 0.1, [0, 0, 1])); } },
    (a, M) => { a('x', M.brilho, p => sdEllipsoid(p, C(-4.4, -3.4, 0), v(2, 2, 2))); a('x', M.panoEsc, p => sdEllipsoid(p, C(4.4, 3.6, 0), v(2.2, 2.2, 2.2))); for (let i = 1; i <= 4; i++) { const t = i / 5; a('x', M.brilho, p => sdEllipsoid(p, C(4.4 - 8.8 * t, 3.6 - 7 * t, 0.5), v(0.55, 0.55, 0.55))); } },
  ],
};
// emblema de cada cor (marca nas variantes e ícone das passivas)
const EMBLEMA = {
  rubro: (a, M, c, k) => { a('x', M.brilho, p => sdEllipsoid(p, add(c, v(0, -0.4 * k, 0)), v(1.1 * k, 1.2 * k, 1 * k))); a('x', M.brilho, p => sdRoundCone(p, add(c, v(0, -0.2 * k, 0)), add(c, v(0, 2.1 * k, 0)), 1.0 * k, 0.12 * k)); },
  ambar: (a, M, c, k) => { a('x', M.brilho, p => sdRoundCone(p, add(c, v(0, -1 * k, 0)), add(c, v(0, 2.4 * k, 0)), 1.2 * k, 0.1 * k)); for (const s of [-1, 1]) a('x', M.brilho, p => sdRoundCone(p, add(c, v(s * 0.9 * k, -0.8 * k, 0)), add(c, v(s * 1.4 * k, 1.1 * k, 0)), 0.7 * k, 0.1 * k)); },
  aureo: (a, M, c, k) => { a('x', M.brilho, p => sdEllipsoid(p, c, v(1.2 * k, 1.2 * k, 0.6 * k))); for (let i = 0; i < 8; i++) { const r = i * Math.PI / 4; a('x', M.brilho, p => sdRoundCone(p, add(c, v(Math.cos(r) * 1.6 * k, Math.sin(r) * 1.6 * k, 0)), add(c, v(Math.cos(r) * 2.5 * k, Math.sin(r) * 2.5 * k, 0)), 0.35 * k, 0.08 * k)); } },
  verdete: (a, M, c, k) => { for (const s of [-1, 1]) a('x', M.brilho, caixa(add(c, v(0, -1.6 * k, 0)), add(c, v(s * 1.6 * k, 1.8 * k, 0)), 0.6 * k, 0.25 * k, 0.4 * k, [0, 0, 1])); a('x', M.brilho, p => sdRoundCone(p, add(c, v(0, -2 * k, 0)), add(c, v(0, 1.6 * k, 0)), 0.25 * k, 0.15 * k)); },
  anil: (a, M, c, k) => { a('x', M.brilho, p => sdRoundCone(p, add(c, v(0, -0.2 * k, 0)), add(c, v(0, 2.4 * k, 0)), 0.8 * k, 0.1 * k)); a('x', M.brilho, p => sdRoundCone(p, add(c, v(0, 0.2 * k, 0)), add(c, v(0, -2.2 * k, 0)), 0.8 * k, 0.1 * k)); for (const s of [-1, 1]) a('x', M.brilho, p => sdRoundCone(p, c, add(c, v(s * 1.8 * k, 0.4 * k, 0)), 0.5 * k, 0.1 * k)); },
  violeta: (a, M, c, k) => { a('x', M.brilho, p => sdEllipsoid(p, c, v(1.7 * k, 0.95 * k, 0.5 * k))); a('x', M.olho, p => sdEllipsoid(p, add(c, v(0, 0, 0.35 * k)), v(0.5 * k, 0.6 * k, 0.3 * k))); },
};
const ARMA_CLASSE = {
  guardiao: (a, M) => escudo(a, M, -2.8, -1.8),
  lamina: (a, M) => lamina(a, M, C(-6.5, -6, 0), C(0, 1.5, 0), 0.8),
  atirador: (a, M) => flecha(a, M, C(-7, -6, 0), C(-0.6, 0.4, 0)),
  tecelao: (a, M) => { a('x', M.madeira, p => sdRoundCone(p, C(-4, -7, 0), C(-2.4, 3, 0), 0.5, 0.45)); a('x', M.brilho, p => sdEllipsoid(p, C(-2.2, 4.4, 0), v(1, 1.6, 1))); },
};

function desenharIcone(fn, cor) {
  const { S, add_ } = cena();
  fn(add_, B.materiais(cor));
  const img = B.render(S, YAW, ICONE);
  const W = 44, Hh = 44, out = new Img(W, Hh);
  const tom = B.CORES[cor].brilho, neutro = cor === 'neutro';
  const borda = neutro ? '#8a857c' : mix(tom, '#ffffff', 0.1);
  const topo = neutro ? '#2e2b30' : mix(tom, '#0e0c10', 0.62), baixo = neutro ? '#17161a' : mix(tom, '#0e0c10', 0.86);
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const ext = x === 0 || y === 0 || x === W - 1 || y === Hh - 1, int = x === 1 || y === 1 || x === W - 2 || y === Hh - 2;
    // fundo em degradê radial: mais claro no centro
    const r = Math.hypot(x - W / 2, y - Hh * 0.45) / (W * 0.62);
    out.set(x, y, ext ? '#0c0b0e' : int ? borda : mix(topo, baixo, Math.min(1, r)));
  }
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) { const p = img.px[y * img.w + x]; if (p) out.set(x + 2, y + 2, p); }
  return out;
}

// ---------- símbolos dos efeitos ----------
const C0 = v(0, 21, 0);
// desenha formas menores e deslocadas (k = escala)
const menor = (a, k, d) => (g, mat, f, fixo) => a(g, mat, (p) => f(add(C0, [(p[0] - C0[0] - d[0]) / k, (p[1] - C0[1] - d[1]) / k, (p[2] - C0[2] - d[2]) / k])) * k, fixo);
const G = (x, y, z) => v(x, 21 + y, z);
// anel (rosca): de frente (plano xy) ou deitado (plano xz)
const anel = (c, R, r, deitado) => (p) => { const dx = p[0] - c[0], dy = p[1] - c[1], dz = p[2] - c[2]; const q = deitado ? Math.hypot(dx, dz) - R : Math.hypot(dx, dy) - R; return Math.hypot(q, deitado ? dy : dz) - r; };
const GLIFOS = {
  chamas: (a, M) => {
    for (const [x, z, h, r] of [[0, 1, 9, 2.6], [-2.8, 0, 6, 1.8], [2.8, 0.5, 6.5, 1.9]]) {
      a('x', M.brilho, (p) => sdRoundCone(p, G(x, -3.5, z), G(x * 1.05, -3.5 + h, z), r, 0.15));
    }
    a('x', material('#fff3c0'), (p) => sdRoundCone(p, G(0, -2.6, 2.6), G(0, 2.2, 2.6), 1.2, 0.1));
  },
  gelo: (a, M) => {
    for (const [x, y, ang, L] of [[0, 0, 0, 8], [-2.6, -1, 0.5, 5.5], [2.6, -1, -0.5, 5.5]]) {
      const top = G(x + Math.sin(ang) * L, y - 4 + Math.cos(ang) * L, 1);
      a('x', M.metal, (p) => sdRoundCone(p, G(x, y - 4, 1), top, 1.6, 0.1));
    }
    a('x', M.brilho, (p) => sdEllipsoid(p, G(0, -1, 2.2), v(0.9, 2.2, 0.9)));
  },
  sangue: (a, M) => {
    for (const [x, y, k] of [[0, 0.5, 1.4], [-3.4, -2.4, 0.9], [3.2, -2.8, 0.8]]) {
      a('x', M.brilho, (p) => sdEllipsoid(p, G(x, y - 1, 1), v(1.6 * k, 1.8 * k, 1.5 * k)));
      a('x', M.brilho, (p) => sdRoundCone(p, G(x, y - 0.8, 1), G(x, y + 3 * k, 1), 1.5 * k, 0.1));
    }
  },
  veneno: (a, M) => {
    a('x', M.panoEsc, (p) => sdEllipsoid(p, G(0, -3, 0), v(4.2, 1.6, 2.4)));
    for (const [x, y, r] of [[-1.6, -0.4, 1.4], [1.4, 1.2, 1.1], [-0.2, 3.4, 0.9], [2.2, 4.8, 0.6]]) a('x', M.brilho, (p) => sdEllipsoid(p, G(x, y, 1.2), v(r, r, r)));
  },
  puxar: (a, M) => {
    // gancho: haste e curva voltando
    a('x', M.lamina, (p) => sdRoundCone(p, G(-4.5, 3.5, 1), G(2.5, 3.5, 1), 0.55, 0.55));
    a('x', M.lamina, (p) => sdRoundCone(p, G(2.5, 3.5, 1), G(4, 0.5, 1), 0.55, 0.5));
    a('x', M.lamina, (p) => sdRoundCone(p, G(4, 0.5, 1), G(1.8, -1.8, 1), 0.5, 0.2));
    for (const y of [-3.2, -5.4]) a('x', M.brilho, (p) => sdRoundCone(p, G(4, y, 1.5), G(-3, y, 1.5), 0.35, 0.1));
  },
  empurrar: (a, M) => {
    a('x', M.brilho, (p) => sdRoundCone(p, G(-4.5, -1, 1), G(1.5, 1.4, 1), 0.7, 0.7));
    a('x', M.brilho, (p) => sdRoundCone(p, G(1.5, 1.4, 1), G(5, 2.8, 1), 2.6, 0.1));
    for (const y of [-4, 4.6]) a('x', M.lamina, (p) => sdRoundCone(p, G(-5, y, 0.5), G(-1, y + 1.4, 0.5), 0.3, 0.1));
  },
  teleporte: (a, M) => {
    a('x', M.brilho, anel(G(0, 0, 0), 4.8, 0.7));
    a('x', M.brilho, anel(G(0, 0, 0.3), 2.6, 0.55));
    a('x', material('#ffffff'), (p) => sdEllipsoid(p, G(0, 0, 0.5), v(1.1, 1.1, 1.1)));
    for (const [x, y] of [[5.4, 4], [-5.2, -3.6], [4.2, -4.6]]) a('x', M.brilho, (p) => sdEllipsoid(p, G(x, y, 1), v(0.55, 0.55, 0.55)));
  },
  escudo: (a, M) => {
    a('x', M.metal, (p) => sdEllipsoid(p, G(0, 0, 0), v(4.6, 5.6, 0.8)));
    a('x', M.brilho, (p) => sdEllipsoid(p, G(0, 0.4, 0.5), v(3.4, 4.2, 0.6)));
    a('x', material('#ffffff'), (p) => sdEllipsoid(p, G(-1.2, 1.8, 1), v(0.8, 1.2, 0.3)));
  },
  cura: (a, M) => {
    a('x', M.brilho, (p) => sdRoundBox(p, G(0, 0, 1), v(1.1, 3.8, 0.8), 0.4));
    a('x', M.brilho, (p) => sdRoundBox(p, G(0, 0.4, 1), v(3.8, 1.1, 0.8), 0.4));
    for (const [x, y] of [[-4.6, 3.6], [4.4, -3.4], [3.6, 4.6]]) a('x', material('#fff6d8'), (p) => sdEllipsoid(p, G(x, y, 1.5), v(0.6, 0.6, 0.6)));
  },
  marca: (a, M) => {
    a('x', M.brilho, anel(G(0, 0, 0), 5, 0.6));
    a('x', M.brilho, anel(G(0, 0, 0), 2.6, 0.5));
    a('x', M.brilho, (p) => sdEllipsoid(p, G(0, 0, 0.3), v(0.9, 0.9, 0.6)));
    for (const [x, y] of [[0, 7], [0, -7], [7, 0], [-7, 0]]) a('x', M.lamina, (p) => sdRoundCone(p, G(x * 0.62, y * 0.62, 0.5), G(x, y, 0.5), 0.35, 0.35));
  },
  ilusao: (a, M) => {
    for (const [x, k, m] of [[-3, 0.8, M.panoEsc], [3, 0.8, M.panoEsc], [0, 1, M.brilho]]) {
      a('x', m, (p) => sdEllipsoid(p, G(x, 2.2 * k, x ? -1 : 1), v(1.6 * k, 1.6 * k, 1.6 * k)));
      a('x', m, (p) => sdRoundCone(p, G(x, -0.2 * k, x ? -1 : 1), G(x, -4.6 * k, x ? -1 : 1), 1.4 * k, 2.4 * k));
    }
  },
  armadilha: (a, M) => {
    a('x', M.metalEsc, (p) => sdEllipsoid(p, G(0, -3.6, 0), v(5.4, 0.9, 3)));
    for (const x of [-3.6, -1.2, 1.2, 3.6]) a('x', M.lamina, (p) => sdRoundCone(p, G(x, -3.4, 0.5), G(x * 1.1, 2.2, 0.8), 0.9, 0.1));
    a('x', M.brilho, (p) => sdEllipsoid(p, G(0, -3, 2.6), v(1, 0.6, 0.6)));
  },
  lento: (a, M) => {
    for (const [x, y, ang] of [[-3.4, -1.6, 0], [0, 0.2, 1], [3.4, 2, 0]]) a('x', M.metal, anel(G(x, y, 0), 1.7, 0.55, !ang));
    a('x', M.brilho, (p) => sdEllipsoid(p, G(0, 0.2, 1.2), v(0.8, 0.8, 0.8)));
  },
  golpe: (a, M) => {
    for (let i = 0; i < 8; i++) { const r = i * Math.PI / 4, L = i % 2 ? 3.4 : 5.6; a('x', M.brilho, (p) => sdRoundCone(p, G(0, 0, 1), G(Math.cos(r) * L, Math.sin(r) * L, 1), 0.9, 0.1)); }
    a('x', material('#fff6d8'), (p) => sdEllipsoid(p, G(0, 0, 1.6), v(1.4, 1.4, 1)));
  },
  area: (a, M) => {
    a('x', M.brilho, anel(G(0, -2.4, 0), 5.6, 0.7, true));
    for (let i = 0; i < 6; i++) { const r = i * Math.PI / 3; a('x', M.brilho, (p) => sdRoundCone(p, G(Math.cos(r) * 2, -2, Math.sin(r) * 2), G(Math.cos(r) * 5.4, 1.2, Math.sin(r) * 5.4), 0.6, 0.15)); }
  },
  invocar: (a, M) => {
    // Obelisco/totem rúnico flutuante com anel arcano na base
    a('x', M.metal, (p) => sdRoundCone(p, G(0, -4.4, 0), G(0, 4.8, 0), 2.3, 0.25));
    a('x', M.brilho, anel(G(0, -3.4, 0), 4.6, 0.65, true));
    a('x', material('#fff6d8'), (p) => sdEllipsoid(p, G(0, 1.4, 1.6), v(1.15, 1.65, 0.9)));
  },
};
// efeito principal de cada habilidade (a primeira regra que bater)
function glifoDe(h) {
  if (h.invocar) return 'invocar';
  if (h.teleporte || h.teleAdj || h.trocar) return 'teleporte';
  if (h.congelar) return 'gelo';
  if (h.brasas || h.queimadura || h.detonar || h.chamasAlvo || h.chamasZona || h.chamasRastro || h.chamasPartida || h.chamasVolta || h.mina) return 'chamas';
  if (h.copias || h.confundir || h.invisivel || h.tiroDuplo || h.tiroDuploCopia) return 'ilusao';
  if (h.armadilha || h.espinheiro || h.estandarte || h.bosque) return 'armadilha';
  if (h.veneno || h.dobrarVeneno || h.corrosao) return 'veneno';
  if (h.sangramento || h.banquete || h.custoVida || h.rouboPct || h.rouboTemp) return 'sangue';
  if (h.puxar) return 'puxar';
  if (h.marcar || h.executar || h.bonusMarcado || h.selo || h.cegar || h.ignoraEscudo) return 'marca';
  if (h.escudo || h.escudoSi || h.reflexo || h.gelarAtacante || h.pacto) return 'escudo';
  if (h.cura || h.regen || h.curaSi || h.reerguer || h.purificar || h.curaPorAlvo || h.curaPct) return 'cura';
  if (h.lentidao || h.enraizar || h.alagar || h.geloPartida) return 'lento';
  if (h.empurrar) return 'empurrar';
  if (h.alvo === 'area' || h.alvo === 'zona') return 'area';
  return 'golpe';
}

if (require.main === module) {
  fs.mkdirSync(PASTA, { recursive: true });
  for (const f of fs.readdirSync(PASTA)) if (f.endsWith('.png')) fs.unlinkSync(path.join(PASTA, f));
  let n = 0;
  const COR_GLIFO = {
    cura: 'aureo', escudo: 'aureo', invocar: 'rubro', chamas: 'rubro', sangue: 'rubro', area: 'rubro',
    gelo: 'anil', lento: 'anil', puxar: 'anil', empurrar: 'anil',
    teleporte: 'violeta', veneno: 'violeta', marca: 'violeta', ilusao: 'violeta', armadilha: 'violeta', golpe: 'aureo',
  };
  for (const [classe, lista] of Object.entries(R.KITS)) for (const [, id, cor] of lista) {
    const h = R.HABILIDADES[id];
    const i = R.CLASSES[classe].habilidades.indexOf(h.base);
    const ehSub = i < 0;
    const glifo = glifoDe(h);
    const corMat = cor === 'neutra' ? (ehSub ? (COR_GLIFO[glifo] || 'aureo') : 'neutro') : cor;
    const classeFn = h.assinatura || ehSub ? ARMA_CLASSE[classe] : SIMBOLOS[classe][i];
    const fn = cor === 'neutra' && !h.assinatura && !ehSub ? classeFn : (a, M) => {
      classeFn(menor(a, 0.45, v(-4.8, -4.6, -3)), M);
      GLIFOS[glifo](menor(a, h.assinatura || ehSub ? 1.12 : 1, v(1, 1, 2)), M);
    };
    salvar(desenharIcone(fn, corMat), 1, id, PASTA); n++;
  }
  for (const cor of COR_IDS) { salvar(desenharIcone((a, M) => EMBLEMA[cor](a, M, C(0, 0, 0), 2.3), cor), 1, `cor-${cor}`, PASTA); n++; }
  fs.writeFileSync(path.join(PASTA, 'dados.js'), `window.LIVRO = ${JSON.stringify({ LIVRO, REGRAS_COR, NOVAS_MECANICAS, CORES: B.CORES, COR_IDS, INFO: R.INFO_MATIZ })};`);
  console.log('ok', n, 'ícones');
}
module.exports = { LIVRO, REGRAS_COR };
