// COLORBOX: bonecos 3D feitos de formas (SDF) desenhados em pixel art, nas 8 direções (5 desenhadas + 3 espelhadas).
// Proporção inspirada no Dofus; acabamento pixel com sombra em faixas. Roda no navegador (num Worker) e no Node (arte/).
// Corpo-base igual para todos + equipamentos em peças (elmo, peitoral, capa, botas, arma, mão secundária).

const BONECO = (() => {
  // ---------- vetores e cores ----------
  const v = (x, y, z) => [x, y, z];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const norm = a => mul(a, 1 / (len(a) || 1));
  function hex(c) { const n = parseInt(c.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) {
    const x = hex(a), y = hex(b);
    return '#' + [0, 1, 2].map(i => Math.max(0, Math.min(255, Math.round(x[i] + (y[i] - x[i]) * t))).toString(16).padStart(2, '0')).join('');
  }

  // ---------- formas (distância com sinal) ----------
  function sdEllipsoid(p, c, r) {
    const q = [(p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]];
    const k0 = len(q), k1 = len([q[0] / r[0], q[1] / r[1], q[2] / r[2]]);
    return k0 * (k0 - 1) / (k1 || 1e-6);
  }
  function sdRoundCone(p, a, b, r1, r2) {
    const ba = sub(b, a), l2 = dot(ba, ba), rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
    const pa = sub(p, a), y = dot(pa, ba), z = y - l2;
    const xv = sub(mul(pa, l2), mul(ba, y)), x2 = dot(xv, xv);
    const y2 = y * y * l2, z2 = z * z * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
  }
  function sdRoundBox(p, c, b, r) {
    const q = [Math.abs(p[0] - c[0]) - b[0], Math.abs(p[1] - c[1]) - b[1], Math.abs(p[2] - c[2]) - b[2]];
    return len([Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)]) + Math.min(Math.max(q[0], Math.max(q[1], q[2])), 0) - r;
  }
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  // caixa orientada ao longo de a→b (lâminas, cabos, cabeças de arma)
  function caixa(a, b, larg, esp, r = 0.15, dica = [1, 0, 0]) {
    const u = norm(sub(b, a)), c = mul(add(a, b), 0.5), hu = len(sub(b, a)) / 2;
    let w = cross(dica, u); if (len(w) < 1e-3) w = cross([0, 0, 1], u); w = norm(w);
    const n = cross(u, w);
    return p => { const d = sub(p, c); return sdRoundBox([dot(d, u), dot(d, w), dot(d, n)], [0, 0, 0], [hu, larg, esp], r); };
  }
  // lâmina que afina até a ponta
  function gume(a, b, larg, esp, dica) {
    const u = norm(sub(b, a)), L = len(sub(b, a));
    const base = caixa(a, b, larg, esp, 0.12, dica);
    return p => { const t = Math.max(0, Math.min(1, dot(sub(p, a), u) / L)); return base(p) + (t > 0.7 ? (t - 0.7) * larg * 2.6 : 0); };
  }
  const casca = (c, r, e) => p => Math.max(sdEllipsoid(p, c, r), -sdEllipsoid(p, c, [r[0] - e, r[1] - e, r[2] - e]));

  // ---------- materiais ----------
  function material(base, o = {}) {
    return {
      luz: o.luz || mix(base, '#fff4e0', 0.26), base, sombra: o.sombra || mix(mix(base, '#262040', 0.34), '#000000', 0.1),
      linha: o.linha || mix(base, '#100a12', 0.7), brilho: o.brilho || null, emissivo: false,
    };
  }
  const emissivo = c => ({ luz: c, base: c, sombra: c, linha: mix(c, '#ffffff', 0.25), brilho: null, emissivo: true });

  // identidade das cores: paletas sóbrias, a cor forte só no brilho
  const CORES = {
    rubro:   { nome: 'Rubro',   pano: '#6a2428', metal: '#5f5658', couro: '#46302a', brilho: '#e0503c' },
    aureo:   { nome: 'Áureo',   pano: '#cfc3a4', metal: '#a4905c', couro: '#5a4632', brilho: '#f2dc96' },
    anil:    { nome: 'Anil',    pano: '#24324f', metal: '#8f9bb0', couro: '#2e2b33', brilho: '#92c4f0' },
    violeta: { nome: 'Violeta', pano: '#30243c', metal: '#6c6678', couro: '#2a2332', brilho: '#be96e6' },
    neutro:  { nome: 'Sem cor', pano: '#57524a', metal: '#7c7872', couro: '#3e352d', brilho: '#d2cab8' },
  };
  function materiais(cor, cabelo = '#4a3426', pele = '#e6bc98') {
    const C = CORES[cor] || CORES.neutro;
    return {
      pele: material(pele),
      olho: material('#1c1622', { luz: '#1c1622', sombra: '#1c1622' }),
      brilhoOlho: emissivo('#f4f0ea'),
      sobrancelha: material(mix(cabelo, '#140e0a', 0.45), { luz: mix(cabelo, '#140e0a', 0.35) }),
      cabelo: material(cabelo),
      pano: material(C.pano),
      panoEsc: material(mix(C.pano, '#1a1820', 0.45)),
      calca: material(mix(C.pano, '#26242e', 0.7)),
      metal: material(C.metal, { brilho: mix(C.metal, '#ffffff', 0.7) }),
      metalEsc: material(mix(C.metal, '#1a1820', 0.35), { brilho: mix(C.metal, '#ffffff', 0.5) }),
      couro: material(C.couro),
      madeira: material('#7a573a'),
      arco: material('#8e6640', { linha: '#a27a4c' }),
      lamina: material('#b8bfc8', { brilho: '#f4f6fa', linha: '#4e5664' }),
      osso: material('#d6c9aa'),
      pelo: material('#7e6e5c'),
      brilho: emissivo(C.brilho),
    };
  }
  // roupa de baixo neutra da base (a mesma para todos)
  function materiaisBase(cabelo, pele) {
    const M = materiais('neutro', cabelo, pele);
    M.pano = material('#7d7568'); M.panoEsc = material('#5e584f'); M.calca = material('#4a4640');
    M.couro = material('#4a3a2e'); M.metalEsc = material('#5e5a54');
    return M;
  }

  // ---------- pose (andar) ----------
  let POSE = null; // fase 0..1 do passo; null = parado
  function perna(s) {
    if (POSE === null) return { frente: 0, ergue: 0 };
    const a = 2 * Math.PI * POSE + (s < 0 ? 0 : Math.PI);
    return { frente: Math.sin(a) * 2.8, ergue: Math.max(0, Math.cos(a)) * 1.1 };
  }
  const balanco = () => POSE === null ? 0 : 0.45 * Math.cos(4 * Math.PI * POSE);

  const POSES_D = {
    baixo: { ombro: v(-5, 29.4, 0), cotovelo: v(-5.8, 24.2, 0.2), pulso: v(-5.9, 19.8, 1.1), mao: v(-5.95, 18.5, 1.45) },
    ombro: { ombro: v(-5, 29.4, 0), cotovelo: v(-6.9, 25.2, 1.6), pulso: v(-6.2, 27.4, 3.4), mao: v(-5.9, 28.2, 3.9) },
    haste: { ombro: v(-5, 29.4, 0), cotovelo: v(-6.2, 24.4, 0.8), pulso: v(-6.4, 21.6, 2.2), mao: v(-6.4, 20.8, 2.6) },
    adagas: { ombro: v(-4.8, 29.2, 0), cotovelo: v(-6.1, 24.3, 1.3), pulso: v(-5.6, 20.6, 3.3), mao: v(-5.4, 19.6, 3.9) },
  };
  const POSES_E = {
    livre: { ombro: v(5, 29.4, 0), cotovelo: v(5.8, 24.2, 0.2), pulso: v(5.9, 19.8, 1.1), mao: v(5.95, 18.5, 1.45) },
    escudo: { ombro: v(5, 29.4, 0), cotovelo: v(6, 24.4, 0.8), pulso: v(5.5, 21, 3), mao: v(5.3, 20.4, 3.6) },
    frente: { ombro: v(5, 29.4, 0), cotovelo: v(6.4, 25, 1.4), pulso: v(6, 22.6, 4.2), mao: v(5.8, 22.2, 4.8) },
    arco: { ombro: v(5, 29.4, 0), cotovelo: v(6.4, 24.6, 1.4), pulso: v(6, 21.6, 3.6), mao: v(5.8, 21, 4.1) },
    adagas: { ombro: v(4.8, 29.2, 0), cotovelo: v(6.1, 24.3, 1.3), pulso: v(5.6, 20.6, 3.3), mao: v(5.4, 19.6, 3.9) },
  };

  // ---------- corpo-base (y para cima, z para a frente, x = lado esquerdo do personagem) ----------
  let CABECA = false; // peças da cabeça (diminuem no refino, para proporção mais adulta)
  function cena() {
    const S = [];
    const add_ = (grupo, mat, f, fixo = false) => S.push({ grupo, mat, f, fixo, cabeca: CABECA });
    return { S, add_ };
  }
  function corpo(M, o, { add_ }) {
    CABECA = true;
    add_('pele', M.pele, p => sdEllipsoid(p, v(0, 37, 0.2), v(5.1, 5.3, 4.9)));
    add_('pele', M.pele, p => sdEllipsoid(p, v(0, 34.2, 1.1), v(3.3, 2.8, 3.4)));
    CABECA = false;
    add_('pele', M.pele, p => sdRoundCone(p, v(0, 30, -0.2), v(0, 33, 0), 1.25, 1.15));
    CABECA = true;
    if (!o.semOrelhas) for (const s of [-1, 1]) add_('pele', M.pele, p => sdRoundCone(p, v(s * 4.7, 36.4, -0.2), v(s * 6.8, 38.9, -1.6), 0.95, 0.2));
    for (const s of [-1, 1]) add_('olho', M.olho, p => sdEllipsoid(p, v(s * 1.95, 36.5, 4.75), o.feminino ? v(0.66, 1.15, 0.45) : v(0.62, 1.05, 0.45)));
    const F = o.feminino;
    if (o.rosto) for (const s of [-1, 1]) {
      add_('olho', M.brilhoOlho, p => sdEllipsoid(p, v(s * 1.7, 36.95, 5.05), v(0.24, 0.26, 0.2)));
      add_('x', M.sobrancelha, caixa(v(s * 1.15, 38.15 + (F ? 0.15 : 0), 4.75), v(s * 2.75, 38.45 + (F ? 0.25 : 0), 4.35), 0.2, 0.22, 0.08, [0, 1, 0]));
    }
    CABECA = false;
    add_('x', M.pano, p => sdEllipsoid(p, v(0, 27, 0.15), F ? v(3.8, 4.0, 2.8) : v(4.4, 4.0, 3.0)));
    if (F) add_('x', M.pano, p => sdEllipsoid(p, v(0, 27.2, 1.5), v(3.4, 1.9, 2.2)));
    add_('x', M.panoEsc, p => sdEllipsoid(p, v(0, 23.2, 0), F ? v(2.6, 2.6, 2.0) : v(3.3, 2.6, 2.35)));
    add_('x', M.couro, p => sdEllipsoid(p, v(0, 22.1, 0), v(3.7, 0.72, 2.7)));
    add_('x', M.metalEsc, p => sdRoundBox(p, v(0, 22.1, 2.66), v(0.65, 0.5, 0.18), 0.12));
    add_('x', M.calca, p => sdEllipsoid(p, v(0, 19.6, 0), F ? v(4.3, 3.0, 2.75) : v(3.5, 2.7, 2.45)));
    for (const s of [-1, 1]) {
      const { frente: f, ergue: e } = perna(s);
      const joelho = v(s * 2.2, 11 + e * 0.6, 0.3 + f * 0.5 + e * 0.8), tornozelo = v(s * 2.35, 4.5 + e, f);
      if (!o.semPernas) {
        add_('x', M.calca, p => sdRoundCone(p, v(s * 1.9, 19, 0), joelho, 1.8, 1.28), true);
        add_('x', M.calca, p => sdRoundCone(p, joelho, tornozelo, 1.28, 1.02), true);
      }
      if (REFINO.ligado) {
        add_('x', M.couro, p => sdRoundCone(p, v(s * 2.35, 1.6 + e, 0.2 + f), v(s * 2.35, 4.6 + e, f), 1.25, 1.15), true);
        add_('x', M.couro, p => sdEllipsoid(p, v(s * 2.35, 1.05 + e, 1.35 + f), v(1.2, 1.0, 1.95)), true);
      } else add_('x', M.couro, p => sdRoundBox(p, v(s * 2.4, 2.3 + e, 0.9 + f), v(1.35, 1.95, 2.35), 0.85), true);
    }
    for (const B of [o.bracoD || POSES_D.baixo, o.bracoE || POSES_E.livre]) {
      add_('x', M.pano, p => sdRoundCone(p, B.ombro, B.cotovelo, 1.22, 0.98));
      add_('x', M.pele, p => sdRoundCone(p, B.cotovelo, B.pulso, 1.0, 0.9));
      add_('x', M.pele, p => sdEllipsoid(p, B.mao, v(1.3, 1.4, 1.3)));
    }
  }
  const CABELOS = {
    curto: (a, M) => {
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 38.9, -0.8), v(5.45, 4.95, 5.15)));
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 36.3, -1.9), v(5.1, 4.3, 3.65)));
      for (const [x, y0] of [[-2.4, 41.4], [0.2, 41.9], [2.6, 41.2]]) a('x', M.cabelo, p => sdRoundCone(p, v(x, y0, 2.6), v(x * 1.2, y0 - 1.9, 4.4), 1.0, 0.3));
    },
    espetado: (a, M) => {
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 38.9, -0.8), v(5.5, 5.0, 5.2)));
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 36.2, -1.9), v(5.15, 4.4, 3.7)));
      for (const [x, y0] of [[-2.6, 41.4], [-0.6, 42], [1.6, 41.6], [3.4, 40.8]]) a('x', M.cabelo, p => sdRoundCone(p, v(x, y0, 2.6), v(x * 1.15, y0 - 1.9, 4.4), 1.0, 0.3));
      for (const [x, z] of [[-3.2, -3.2], [0, -4.2], [3.2, -3.2]]) a('x', M.cabelo, p => sdRoundCone(p, v(x, 40, z), v(x * 1.2, 36.5, z * 1.35), 1.1, 0.3));
    },
    rabo: (a, M) => {
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 38.9, -0.8), v(5.45, 4.9, 5.15)));
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 36.4, -1.9), v(5.1, 4.2, 3.6)));
      for (const [x, y0] of [[-2.8, 41.2], [-0.4, 41.9], [2.2, 41.4]]) a('x', M.cabelo, p => sdRoundCone(p, v(x, y0, 2.5), v(x * 1.3 - 0.8, y0 - 2.2, 4.4), 1.05, 0.3));
      a('x', M.cabelo, p => sdRoundCone(p, v(0, 38.5, -4.8), v(0.4, 31.5, -6.6), 1.35, 0.4));
    },
    longo: (a, M) => {
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 38.9, -0.8), v(5.45, 4.95, 5.15)));
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 32.6, -2.4), v(4.7, 7.8, 2.7)));
      for (const [x, y0] of [[-2.4, 41.4], [0.2, 41.9], [2.6, 41.2]]) a('x', M.cabelo, p => sdRoundCone(p, v(x, y0, 2.6), v(x * 1.2, y0 - 2.0, 4.4), 1.0, 0.3));
      for (const s of [-1, 1]) a('x', M.cabelo, p => sdRoundCone(p, v(s * 4.4, 37.5, 1.2), v(s * 4.0, 30.5, 1.6), 1.0, 0.45));
    },
    coque: (a, M) => {
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 38.9, -0.8), v(5.4, 4.9, 5.1)));
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 36.6, -1.9), v(5.05, 4.0, 3.55)));
      for (const [x, y0] of [[-2.2, 41.3], [0.4, 41.8], [2.6, 41.1]]) a('x', M.cabelo, p => sdRoundCone(p, v(x, y0, 2.6), v(x * 1.25, y0 - 1.6, 4.3), 0.95, 0.3));
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 41.6, -4.6), v(2.4, 2.3, 2.2)));
    },
  };

  // ---------- catálogo de equipamentos ----------
  // a(grupo, material, forma, fixo) ; M = materiais na cor do item
  const botaPerna = (s, fn) => p => { const { frente: f, ergue: e } = perna(s); return fn(p, f, e); };
  const ITENS = {
    arma: {
      espada: { nome: 'Espada longa', nivel: 'comum', pose: 'baixo', f: (a, M) => {
        a('x', M.lamina, gume(v(-6, 16.8, 2.1), v(-6.4, 3.6, 7.8), 0.95, 0.4));
        a('x', M.metalEsc, caixa(v(-8, 17.3, 1.4), v(-4, 17.5, 2.6), 0.45, 0.45, 0.2, [0, 1, 0]));
        a('x', M.couro, p => sdRoundCone(p, v(-5.9, 17.5, 1.6), v(-5.8, 20.4, 1.1), 0.42, 0.42));
        a('x', M.brilho, p => sdEllipsoid(p, v(-5.8, 20.9, 1.05), v(0.6, 0.6, 0.6)));
      } },
      adagas: { nome: 'Par de adagas', nivel: 'comum', pose: 'adagas', poseE: 'adagas', f: (a, M) => {
        for (const s of [-1, 1]) {
          a('x', M.lamina, gume(v(s * 5.5, 18.6, 3.6), v(s * 6, 12.6, 1.2), 0.62, 0.32, [1, 0, 0]));
          a('x', M.metalEsc, caixa(v(s * 4.2, 18.8, 3.8), v(s * 6.7, 18.8, 3.8), 0.32, 0.32, 0.12, [0, 1, 0]));
          a('x', M.brilho, p => sdEllipsoid(p, v(s * 5.35, 20.9, 4.1), v(0.5, 0.5, 0.5)));
        }
      } },
      arco: { nome: 'Arco longo', nivel: 'comum', pose: 'baixo', poseE: 'arco', f: (a, M) => {
        const pts = [v(5.7, 32.5, 3.1), v(6.1, 26.8, 4.8), v(5.8, 21, 4.5), v(6.1, 15.2, 4.8), v(5.7, 9.6, 3.1)];
        for (let i = 0; i < pts.length - 1; i++) a('x', M.arco, p => sdRoundCone(p, pts[i], pts[i + 1], i === 0 ? 0.45 : 0.68, i === pts.length - 2 ? 0.45 : 0.68));
        a('x', M.lamina, p => sdRoundCone(p, v(5.7, 32.5, 3.1), v(5.7, 9.6, 3.1), 0.17, 0.17));
        a('x', M.brilho, p => sdEllipsoid(p, v(5.95, 22.6, 4.9), v(0.48, 0.48, 0.48)));
      } },
      cajado: { nome: 'Cajado de cristal', nivel: 'comum', pose: 'haste', f: (a, M) => {
        a('x', M.madeira, p => sdRoundCone(p, v(-6.7, 2.5, 3.2), v(-6.2, 40, 1.8), 0.55, 0.48));
        for (const s of [-1, 1]) a('x', M.madeira, p => sdRoundCone(p, v(-6.2, 39.6, 1.8), v(-6.2 + s * 1.5, 43.8, 1.8), 0.38, 0.18));
        a('x', M.brilho, p => sdEllipsoid(p, v(-6.2, 42.8, 1.8), v(1.1, 1.9, 1.1)));
      } },
      machado: { nome: 'Machado de guerra', nivel: 'comum', pose: 'baixo', f: (a, M) => {
        a('x', M.madeira, p => sdRoundCone(p, v(-5.9, 21, 1.2), v(-6.4, 6.5, 6), 0.5, 0.45));
        a('x', M.metal, p => sdEllipsoid(p, v(-7.9, 8.6, 5.4), v(2.3, 2.9, 0.55)));
        a('x', M.metalEsc, caixa(v(-6.7, 7, 5.8), v(-6.1, 10.6, 4.6), 0.7, 0.75));
        a('x', M.brilho, p => sdEllipsoid(p, v(-8.6, 8.6, 5.75), v(0.5, 1.2, 0.2)));
      } },
      alabarda: { nome: 'Alabarda', nivel: 'épico', pose: 'haste', f: (a, M) => {
        a('x', M.madeira, p => sdRoundCone(p, v(-6.7, 1.5, 3.2), v(-6.2, 44, 1.8), 0.5, 0.45));
        a('x', M.lamina, gume(v(-6.2, 43.5, 1.8), v(-6.1, 51.5, 1.6), 1.0, 0.42, [0, 0, 1]));
        a('x', M.metal, p => sdEllipsoid(p, v(-8.6, 41.6, 1.8), v(2.6, 3.0, 0.55)));
        a('x', M.metalEsc, p => sdRoundCone(p, v(-5.6, 41.6, 1.8), v(-4, 43.4, 1.8), 0.45, 0.15));
        a('x', M.brilho, p => sdEllipsoid(p, v(-6.2, 39.6, 1.8), v(0.7, 0.7, 0.7)));
      } },
      montante: { nome: 'Montante colossal', nivel: 'colossal', pose: 'ombro', duasMaos: true, f: (a, M) => {
        a('x', M.lamina, gume(v(-6.5, 30.5, 3.2), v(-10.8, 45.5, -10.5), 1.75, 0.5, [1, 0, 0]));
        a('x', M.brilho, caixa(v(-7.1, 32.5, 1.4), v(-9.6, 41.4, -7.2), 0.25, 0.56, 0.1, [1, 0, 0]));
        a('x', M.metalEsc, caixa(v(-6, 28.6, 5.6), v(-6, 31.4, 1.3), 0.6, 0.6, 0.25, [1, 0, 0]));
        a('x', M.metalEsc, caixa(v(-10.4, 30.2, 3.3), v(-2.8, 30.2, 3.3), 0.6, 0.7, 0.3, [0, 1, 0]));
        a('x', M.couro, p => sdRoundCone(p, v(-5.9, 28.6, 4.6), v(-5.7, 25.2, 6.8), 0.48, 0.48));
        a('x', M.brilho, p => sdEllipsoid(p, v(-5.6, 24.6, 7.2), v(0.7, 0.7, 0.7)));
      } },
      martelo: { nome: 'Martelo colossal', nivel: 'colossal', pose: 'ombro', duasMaos: true, f: (a, M) => {
        a('x', M.madeira, p => sdRoundCone(p, v(-5.7, 24, 6.4), v(-5.4, 40, -5.8), 0.6, 0.55));
        a('x', M.metalEsc, caixa(v(-5.3, 39, -9.2), v(-5.6, 42.6, -3.6), 2.7, 2.2, 0.5, [1, 0, 0]));
        a('x', M.metal, caixa(v(-5.3, 38.9, -9.5), v(-5.35, 39.7, -8.3), 3, 2.5, 0.3, [1, 0, 0]));
        a('x', M.metal, caixa(v(-5.6, 42, -4.4), v(-5.6, 42.8, -3.2), 3, 2.5, 0.3, [1, 0, 0]));
        a('x', M.brilho, p => sdEllipsoid(p, v(-8.2, 40.7, -6.4), v(0.4, 1.3, 1.3)));
      } },
    },
    secundaria: {
      escudo: { nome: 'Escudo', nivel: 'comum', pose: 'escudo', f: (a, M) => {
        a('x', M.metal, p => sdEllipsoid(p, v(6.2, 21.2, 4.55), v(3.75, 5.15, 0.5)));
        a('x', M.pano, p => sdEllipsoid(p, v(6.2, 21.2, 4.85), v(3.25, 4.65, 0.45)));
        a('x', M.metalEsc, p => sdRoundBox(p, v(6.2, 21.2, 5.2), v(0.3, 3.6, 0.14), 0.1));
        a('x', M.brilho, p => sdEllipsoid(p, v(6.2, 22.6, 5.3), v(0.8, 0.8, 0.3)));
      } },
      escudoTorre: { nome: 'Escudo torre colossal', nivel: 'colossal', pose: 'escudo', f: (a, M) => {
        a('x', M.metal, p => sdRoundBox(p, v(6.6, 20.5, 5), v(3.9, 8.2, 0.45), 0.6));
        a('x', M.pano, p => sdRoundBox(p, v(6.6, 20.5, 5.35), v(3.1, 7.4, 0.3), 0.5));
        a('x', M.metalEsc, p => sdRoundBox(p, v(6.6, 20.5, 5.75), v(3.3, 0.45, 0.15), 0.1));
        a('x', M.metalEsc, p => sdRoundBox(p, v(6.6, 20.5, 5.75), v(0.45, 7.2, 0.15), 0.1));
        a('x', M.brilho, p => sdEllipsoid(p, v(6.6, 20.5, 6), v(1.2, 1.2, 0.35)));
        for (const y of [13.5, 27.5]) for (const s of [-1, 1]) a('x', M.metalEsc, p => sdEllipsoid(p, v(6.6 + s * 3.1, y, 5.6), v(0.5, 0.5, 0.3)));
      } },
      orbe: { nome: 'Orbe errante', nivel: 'épico', pose: 'frente', f: (a, M) => {
        a('x', M.brilho, p => sdEllipsoid(p, v(5.8, 25.4, 5.6), v(1.3, 1.3, 1.3)));
        for (const [x, y, z] of [[3.6, 27.6, 6.6], [8.2, 26.6, 4.4], [6.4, 29, 3.2]]) a('x', M.brilho, p => sdEllipsoid(p, v(x, y, z), v(0.45, 0.45, 0.45)));
      } },
      grimorio: { nome: 'Grimório', nivel: 'comum', pose: 'frente', f: (a, M) => {
        a('x', M.couro, caixa(v(5.8, 21, 5.4), v(5.8, 24.6, 5.8), 1.7, 0.55, 0.2, [1, 0, 0]));
        a('x', M.osso, caixa(v(5.8, 21.2, 5.95), v(5.8, 24.4, 6.3), 1.45, 0.3, 0.1, [1, 0, 0]));
        a('x', M.brilho, p => sdEllipsoid(p, v(5.8, 22.8, 6.5), v(0.6, 0.8, 0.25)));
      } },
      aljava: { nome: 'Aljava', nivel: 'comum', f: (a, M) => {
        a('x', M.couro, p => sdRoundCone(p, v(2.6, 30.5, -3.8), v(-1.4, 19.5, -3.8), 1.35, 1.1));
        for (const [x, y] of [[2.6, 32.6], [3.7, 32.1], [1.6, 32.3]]) a('x', M.brilho, p => sdEllipsoid(p, v(x, y, -3.8), v(0.5, 1.0, 0.5)));
      } },
    },
    elmo: {
      elmoFerro: { nome: 'Elmo de ferro', nivel: 'comum', esconde: ['cabelo'], f: (a, M) => {
        a('x', M.metal, p => Math.max(sdEllipsoid(p, v(0, 38.7, -0.3), v(5.75, 5.45, 5.55)), -sdEllipsoid(p, v(0, 35.6, 4.9), v(3.7, 3.6, 3.1))));
        a('x', M.metalEsc, p => sdRoundBox(p, v(0, 37.6, 5.15), v(0.3, 1.6, 0.28), 0.12));
        a('x', M.metalEsc, p => sdEllipsoid(p, v(0, 43.3, -0.5), v(0.6, 1.0, 4.4)));
        a('x', M.brilho, p => sdEllipsoid(p, v(0, 41.6, 4.4), v(0.6, 0.6, 0.3)));
      } },
      capuz: { nome: 'Capuz', nivel: 'comum', esconde: ['cabelo', 'orelhas'], f: (a, M) => {
        a('x', M.pano, p => Math.max(sdEllipsoid(p, v(0, 38.1, -0.5), v(5.95, 5.9, 5.75)), -sdEllipsoid(p, v(0, 36.6, 4.6), v(4.0, 4.4, 3.6))));
        a('x', M.pano, p => sdRoundCone(p, v(0, 41, -3.6), v(0, 36.5, -7.4), 1.6, 0.4));
        a('x', M.panoEsc, p => sdEllipsoid(p, v(0, 34.1, 1.5), v(3.65, 2.5, 3.6)));
      } },
      elmoChifres: { nome: 'Elmo de chifres', nivel: 'épico', esconde: ['cabelo'], f: (a, M) => {
        a('x', M.metal, p => Math.max(sdEllipsoid(p, v(0, 38.7, -0.3), v(5.85, 5.55, 5.65)), -sdEllipsoid(p, v(0, 35.4, 5), v(3.5, 3.3, 3))));
        a('x', M.metalEsc, p => sdRoundBox(p, v(0, 37.4, 5.25), v(0.35, 1.9, 0.3), 0.12));
        for (const s of [-1, 1]) {
          a('x', M.osso, p => sdRoundCone(p, v(s * 4.8, 40.6, -0.2), v(s * 8, 43.6, -1.4), 1.2, 0.7));
          a('x', M.osso, p => sdRoundCone(p, v(s * 8, 43.6, -1.4), v(s * 8.6, 48.4, -3), 0.7, 0.2));
          a('x', M.brilho, p => sdEllipsoid(p, v(s * 2.4, 36.9, 5.0), v(0.7, 0.35, 0.3)));
        }
      } },
      elmoColosso: { nome: 'Grande elmo do Colosso', nivel: 'colossal', esconde: ['cabelo'], f: (a, M) => {
        a('x', M.metal, p => sdRoundBox(p, v(0, 38.2, 0.2), v(3.75, 4.3, 3.8), 1.4));
        a('x', M.metalEsc, p => sdRoundBox(p, v(0, 37.2, 5.45), v(3.0, 0.38, 0.25), 0.1));
        a('x', M.brilho, p => sdRoundBox(p, v(0, 37.2, 5.6), v(2.3, 0.2, 0.18), 0.05));
        a('x', M.metalEsc, p => sdRoundBox(p, v(0, 35.8, 5.5), v(0.35, 2.0, 0.22), 0.1));
        a('x', M.pano, p => sdEllipsoid(p, v(0, 45, -1.4), v(0.85, 2.8, 4.2)));
        a('x', M.metalEsc, p => sdEllipsoid(p, v(0, 32.6, 0.2), v(4.6, 1.1, 4.4)));
      } },
      coroaAlada: { nome: 'Coroa alada', nivel: 'épico', f: (a, M) => {
        a('x', M.metal, casca(v(0, 40.4, -0.4), v(5.55, 1.3, 5.35), 0.7));
        for (const s of [-1, 1]) {
          a('x', M.metal, p => sdEllipsoid(p, v(s * 6.1, 42.4, -1.2), v(0.45, 2.8, 1.7)));
          a('x', M.metal, p => sdEllipsoid(p, v(s * 6.6, 45.2, -2.4), v(0.4, 2.2, 1.3)));
        }
        a('x', M.brilho, p => sdEllipsoid(p, v(0, 41.4, 4.9), v(0.75, 0.95, 0.35)));
      } },
    },
    peitoral: {
      gibao: { nome: 'Gibão de couro', nivel: 'comum', f: (a, M) => {
        a('x', M.couro, p => sdEllipsoid(p, v(0, 26.8, 0.15), v(4.55, 4.15, 3.1)));
        a('x', M.couro, p => sdEllipsoid(p, v(0, 22.6, 0), v(3.7, 2.2, 2.7)));
        a('x', M.metalEsc, caixa(v(-3.4, 30, 2.6), v(2.6, 22.6, 2.9), 0.35, 0.18, 0.1, [0, 0, 1]));
        for (const s of [-1, 1]) a('x', M.couro, p => sdEllipsoid(p, v(s * 4.9, 29.8, 0), v(2.0, 1.45, 2.2)));
        a('x', M.pano, p => sdEllipsoid(p, v(0, 23, 0), v(3.8, 0.95, 2.8)));
      } },
      couracaFerro: { nome: 'Couraça de ferro', nivel: 'comum', f: (a, M) => {
        a('x', M.metal, p => sdEllipsoid(p, v(0, 27, 0.15), v(4.6, 4.2, 3.15)));
        for (const s of [-1, 1]) a('x', M.metal, p => sdEllipsoid(p, v(s * 5.1, 30, 0), v(2.7, 1.9, 2.7)));
        a('x', M.pano, p => sdRoundBox(p, v(0, 16.4, 2.45), v(2.1, 5, 0.18), 0.22));
        a('x', M.pano, p => sdRoundBox(p, v(0, 16.8, -2.4), v(2.3, 4.6, 0.18), 0.22));
        a('x', M.brilho, p => sdEllipsoid(p, v(0, 27.6, 3.12), v(0.72, 0.92, 0.3)));
      } },
      placasEpicas: { nome: 'Armadura de placas', nivel: 'épico', f: (a, M) => {
        a('x', M.metal, p => sdEllipsoid(p, v(0, 27, 0.2), v(4.9, 4.5, 3.35)));
        a('x', M.metalEsc, p => sdEllipsoid(p, v(0, 22.4, 0), v(4.1, 2.4, 3.0)));
        a('x', M.metal, p => sdEllipsoid(p, v(0, 19.6, 0), v(4.0, 2.0, 2.95)));
        for (const s of [-1, 1]) {
          a('x', M.metal, p => sdEllipsoid(p, v(s * 5.5, 30.5, 0), v(3.3, 2.3, 3.2)));
          a('x', M.metalEsc, p => sdEllipsoid(p, v(s * 6.4, 28.6, 0), v(2.6, 1.5, 2.6)));
          a('x', M.metalEsc, p => sdRoundCone(p, v(s * 6, 32, 0), v(s * 7.6, 35, -0.4), 0.7, 0.15));
        }
        a('x', M.brilho, p => sdEllipsoid(p, v(0, 27.8, 3.45), v(0.9, 1.1, 0.35)));
      } },
      armaduraColosso: { nome: 'Armadura do Colosso', nivel: 'colossal', f: (a, M) => {
        a('x', M.metal, p => sdEllipsoid(p, v(0, 26.8, 0.3), v(5.3, 4.8, 3.7)));
        a('x', M.metalEsc, p => sdEllipsoid(p, v(0, 31.6, 0), v(3.8, 1.7, 3.5)));
        a('x', M.metalEsc, p => sdEllipsoid(p, v(0, 22.2, 0), v(4.4, 2.6, 3.3)));
        a('x', M.metal, p => sdEllipsoid(p, v(0, 19.4, 0), v(4.4, 2.3, 3.2)));
        for (const s of [-1, 1]) {
          a('x', M.metal, p => sdEllipsoid(p, v(s * 6.4, 31, 0), v(4.1, 3.0, 3.9)));
          a('x', M.metalEsc, p => sdEllipsoid(p, v(s * 7.4, 28.4, 0), v(3.2, 1.8, 3.2)));
          a('x', M.metalEsc, p => sdRoundCone(p, v(s * 7, 33.4, 0.6), v(s * 9.2, 37.6, 0.2), 0.95, 0.15));
          a('x', M.metalEsc, p => sdRoundCone(p, v(s * 7.6, 32.6, -1.8), v(s * 9.6, 35.8, -3.2), 0.8, 0.12));
        }
        a('x', M.brilho, caixa(v(0, 23.6, 3.95), v(0, 30.4, 3.7), 0.28, 0.2, 0.05, [1, 0, 0]));
        a('x', M.brilho, caixa(v(-2.4, 28.4, 3.7), v(2.4, 28.4, 3.7), 0.28, 0.2, 0.05, [0, 1, 0]));
      } },
      mantoMago: { nome: 'Manto de mago', nivel: 'comum', semPernas: true, f: (a, M) => {
        a('x', M.pano, p => sdEllipsoid(p, v(0, 27, 0.15), v(4.45, 4.05, 3.05)));
        a('x', M.pano, p => sdRoundCone(p, v(0, 22.5, 0), v(0, 3, 0.2), 3.6, 6.4));
        a('x', M.panoEsc, p => sdRoundCone(p, v(0, 4.2, 0.2), v(0, 2.2, 0.2), 6.3, 6.7));
        a('x', M.panoEsc, casca(v(0, 31.6, -0.4), v(4.2, 2.6, 3.9), 0.6));
        a('x', M.brilho, caixa(v(0, 21.5, 3.9), v(0, 6, 6.2), 0.28, 0.2, 0.05, [1, 0, 0]));
      } },
    },
    capa: {
      capaLonga: { nome: 'Capa longa', nivel: 'comum', f: (a, M) => {
        a('x', M.pano, p => sdEllipsoid(p, v(0, 30.7, -0.8), v(4.7, 1.7, 3.95)));
        a('x', M.pano, p => sdRoundBox(p, v(0, 20.6, -3.5), v(4.2, 9.4, 0.25), 0.35));
        a('x', M.panoEsc, p => sdRoundBox(p, v(0, 11.6, -3.5), v(4.25, 0.6, 0.28), 0.3));
      } },
      capaRasgada: { nome: 'Capa rasgada do Arauto', nivel: 'épico', f: (a, M) => {
        a('x', M.pano, p => sdEllipsoid(p, v(0, 30.8, -0.8), v(5.0, 1.9, 4.1)));
        a('x', M.pano, p => sdRoundBox(p, v(0, 19.4, -3.7), v(4.8, 10.4, 0.25), 0.35));
        for (const [x, y] of [[-3.6, 4.5], [-1.2, 2.6], [1.4, 5.2], [3.7, 3.4]]) a('x', M.pano, p => sdRoundCone(p, v(x, 9.5, -3.7), v(x * 1.05, y, -3.9), 1.25, 0.25));
        a('x', M.brilho, caixa(v(-4.5, 27, -4.05), v(4.5, 27, -4.05), 0.2, 0.15, 0.05, [0, 1, 0]));
      } },
      mantoPele: { nome: 'Manto com gola de pele', nivel: 'épico', f: (a, M) => {
        a('x', M.pelo, p => sdEllipsoid(p, v(0, 31.2, -0.6), v(5.6, 2.3, 4.5)));
        for (const [x, z] of [[-4, 2], [4, 2], [-2.4, -3.6], [2.4, -3.6], [0, -4.2]]) a('x', M.pelo, p => sdEllipsoid(p, v(x, 32.2, z), v(1.4, 1.3, 1.4)));
        a('x', M.pano, p => sdRoundBox(p, v(0, 18.6, -3.8), v(4.6, 11, 0.3), 0.4));
      } },
    },
    botas: {
      botasCouro: { nome: 'Botas de couro', nivel: 'comum', f: (a, M) => {
        for (const s of [-1, 1]) {
          if (REFINO.ligado) {
            a('x', M.couro, botaPerna(s, (p, f, e) => sdRoundCone(p, v(s * 2.38, 1.6 + e, 0.2 + f), v(s * 2.38, 5.6 + e, f), 1.4, 1.3)), true);
            a('x', M.couro, botaPerna(s, (p, f, e) => sdEllipsoid(p, v(s * 2.38, 1.1 + e, 1.4 + f), v(1.3, 1.05, 2.05))), true);
          } else a('x', M.couro, botaPerna(s, (p, f, e) => sdRoundBox(p, v(s * 2.42, 2.35 + e, 0.95 + f), v(1.45, 2.05, 2.45), 0.85)), true);
          a('x', M.couro, botaPerna(s, (p, f, e) => sdEllipsoid(p, v(s * 2.38, 6.4 + e, f), v(1.85, 0.8, 1.8))), true);
        }
      } },
      botasFerro: { nome: 'Botas de ferro', nivel: 'comum', f: (a, M) => {
        for (const s of [-1, 1]) {
          if (REFINO.ligado) {
            a('x', M.metalEsc, botaPerna(s, (p, f, e) => sdRoundCone(p, v(s * 2.4, 1.6 + e, 0.2 + f), v(s * 2.4, 5.4 + e, f), 1.5, 1.4)), true);
            a('x', M.metalEsc, botaPerna(s, (p, f, e) => sdEllipsoid(p, v(s * 2.4, 1.1 + e, 1.45 + f), v(1.4, 1.1, 2.1))), true);
          } else a('x', M.couro, botaPerna(s, (p, f, e) => sdRoundBox(p, v(s * 2.45, 2.4 + e, 0.95 + f), v(1.55, 2.15, 2.5), 0.9)), true);
          a('x', M.metal, botaPerna(s, (p, f, e) => sdEllipsoid(p, v(s * 2.4, 5.9 + e, f), v(2.0, 0.85, 1.95))), true);
        }
      } },
      grevasColosso: { nome: 'Grevas do Colosso', nivel: 'colossal', f: (a, M) => {
        for (const s of [-1, 1]) {
          a('x', M.metalEsc, botaPerna(s, (p, f, e) => sdRoundBox(p, v(s * 2.55, 2.5 + e, 1.1 + f), v(1.85, 2.4, 2.9), 1.0)), true);
          a('x', M.metal, botaPerna(s, (p, f, e) => sdRoundCone(p, v(s * 2.4, 5 + e, f + 0.2), v(s * 2.3, 10.6 + e * 0.6, 0.6 + f * 0.5 + e * 0.8), 1.9, 1.6)), true);
          a('x', M.metalEsc, botaPerna(s, (p, f, e) => sdRoundCone(p, v(s * 2.3, 11.4 + e * 0.6, 1.2 + f * 0.5 + e * 0.8), v(s * 2.4, 13.6 + e * 0.6, 3 + f * 0.5 + e * 0.8), 0.9, 0.15)), true);
        }
      } },
    },
  };
  const ORDEM_ESPACOS = ['botas', 'peitoral', 'capa', 'elmo', 'arma', 'secundaria'];
  const NOME_ESPACO = { botas: 'Botas', peitoral: 'Peitoral', capa: 'Capa', elmo: 'Elmo', arma: 'Arma', secundaria: 'Mão secundária' };

  // kit inicial de cada classe (o visual que ela tem antes de trocar equipamento)
  const KITS = {
    guardiao: { cabelo: { estilo: 'espetado', cor: '#d6b25c' }, equip: { botas: 'botasFerro', peitoral: 'couracaFerro', arma: 'espada', secundaria: 'escudo' } },
    lamina:   { cabelo: { estilo: 'curto', cor: '#2a2026' }, equip: { botas: 'botasCouro', peitoral: 'gibao', elmo: 'capuz', arma: 'adagas' } },
    atirador: { cabelo: { estilo: 'rabo', cor: '#8a3c22' }, equip: { botas: 'botasCouro', peitoral: 'gibao', capa: 'capaLonga', arma: 'arco', secundaria: 'aljava' } },
    tecelao:  { cabelo: { estilo: 'longo', cor: '#c9c4cf' }, equip: { peitoral: 'mantoMago', arma: 'cajado', secundaria: 'orbe' } },
    vendedor: { cabelo: { estilo: 'coque', cor: '#bdb8b0' }, equip: { botas: 'botasCouro', peitoral: 'gibao', capa: 'capaLonga' } },
    escultor: { cabelo: { estilo: 'curto', cor: '#6b4a32' }, equip: { botas: 'botasCouro', peitoral: 'gibao', arma: 'cajado', secundaria: 'grimorio' } },
    artesa:   { cabelo: { estilo: 'longo', cor: '#7d3a58' }, equip: { botas: 'botasCouro', peitoral: 'mantoMago', capa: 'mantoPele', elmo: 'coroaAlada' } },
  };
  // visual de um personagem: classe + cor principal (pode ser 'neutro')
  // aparencia: { sexo: 'm' | 'f', pele: '#hex', cabelo: { estilo, cor }, equip: { espaco: { id, cor } } } (opcional)
  function visualDaClasse(classe, cor, aparencia) {
    const k = KITS[classe] || KITS.guardiao, ap = aparencia || {};
    const equip = Object.fromEntries(Object.entries(k.equip).map(([esp, id]) => [esp, { id, cor }]));
    if (ap.arma && ITENS.arma[ap.arma.id]) equip.arma = { id: ap.arma.id, cor: ap.arma.cor || cor };
    if (ap.equip) {
      for (const [esp, v] of Object.entries(ap.equip)) {
        if (v && ITENS[esp] && ITENS[esp][v.id]) equip[esp] = { id: v.id, cor: v.cor || cor };
      }
    }
    if (equip.arma && ITENS.arma[equip.arma.id]?.duasMaos) delete equip.secundaria;
    return { cabelo: ap.cabelo || k.cabelo, sexo: ap.sexo || 'm', pele: ap.pele, equip };
  }

  // monta o boneco: base + itens equipados { espaco: { id, cor } }
  function montar({ equip = {}, cabelo = { estilo: 'curto', cor: '#4a3426' }, sexo = 'm', pele } = {}) {
    const M = materiaisBase(cabelo.cor, pele);
    const c = cena(), { add_ } = c;
    const itens = Object.entries(equip).filter(([esp, e]) => ITENS[esp] && ITENS[esp][e.id]).map(([espaco, e]) => ({ espaco, ...ITENS[espaco][e.id], cor: e.cor }));
    const escondidos = new Set(itens.flatMap(i => i.esconde || []));
    const arma = itens.find(i => i.espaco === 'arma'), sec = itens.find(i => i.espaco === 'secundaria');
    const bracoD = POSES_D[arma?.pose || 'baixo'];
    const bracoE = POSES_E[sec?.pose || arma?.poseE || 'livre'];
    corpo(M, { rosto: REFINO.ligado, feminino: sexo === 'f', bracoD, bracoE, semPernas: itens.some(i => i.semPernas), semOrelhas: escondidos.has('orelhas') }, c);
    CABECA = true;
    if (!escondidos.has('cabelo')) (CABELOS[cabelo.estilo] || CABELOS.curto)(add_, M);
    CABECA = false;
    for (const it of itens) { CABECA = it.espaco === 'elmo'; it.f(add_, materiais(it.cor, cabelo.cor, pele)); }
    CABECA = false;
    // refino: cabeça 16% menor e corpo 7% mais alto (proporção mais adulta)
    if (REFINO.ligado) {
      const kh = 0.84, sy = 1.07, pc = [0, 32.4, 0.3];
      for (const s of c.S) {
        const f0 = s.f;
        const f1 = s.cabeca ? (p) => f0([pc[0] + (p[0] - pc[0]) / kh, pc[1] + (p[1] - pc[1]) / kh, pc[2] + (p[2] - pc[2]) / kh]) * kh : f0;
        s.f = (p) => f1([p[0], p[1] / sy, p[2]]);
      }
    }
    return c.S;
  }

  // ---------- desenho ----------
  // esfera que envolve cada peça (amostragem grossa), para pular peças longe do raio
  function limites(S) {
    for (const s of S) {
      let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      const R = S.raio || 15, Y1 = S.alto || 57;
      for (let x = -R; x <= R; x += 2) for (let y = -1; y <= Y1; y += 2) for (let z = -R; z <= R; z += 2) {
        if (s.f([x, y, z]) < 1.8) { mn = [Math.min(mn[0], x), Math.min(mn[1], y), Math.min(mn[2], z)]; mx = [Math.max(mx[0], x), Math.max(mx[1], y), Math.max(mx[2], z)]; }
      }
      if (mn[0] > mx[0]) { s.c = [0, 0, 0]; s.r = 1e9; continue; }
      s.c = mul(add(mn, mx), 0.5); s.r = len(sub(mx, s.c)) + 1.9;
    }
    S.limites = true;
  }
  function avaliar(S, p, lista = S) {
    let dPele = 1e9, matPele = null, bd = 1e9, bm = null;
    const b = S.bob || 0, pc = b ? [p[0], p[1] - b, p[2]] : p;
    for (let i = 0; i < lista.length; i++) {
      const s = lista[i], q = s.fixo ? p : pc;
      const d = s.f(q);
      if (s.grupo === 'pele') { dPele = smin(dPele, d, 1.2); matPele = s.mat; }
      else if (d < bd) { bd = d; bm = s.mat; }
    }
    return dPele < bd ? { d: dPele, mat: matPele } : { d: bd, mat: bm };
  }
  function normal(S, p, lista) {
    const e = 0.03, k = [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]];
    let n = [0, 0, 0];
    for (const kk of k) n = add(n, mul(kk, avaliar(S, add(p, mul(kk, e)), lista).d));
    return norm(n);
  }
  // câmera ortográfica isométrica (inclinação de 30°, losango 2:1)
  const INCL = 30 * Math.PI / 180, SI = Math.sin(INCL), CO = Math.cos(INCL);
  const PARA_CAM = v(0, SI, CO), DIR = v(1, 0, 0), CIMA = v(0, CO, -SI);
  const LUZ = norm(add(add(mul(DIR, -0.55), mul(CIMA, 0.72)), mul(PARA_CAM, 0.5)));
  // REFINO: mais pixels por boneco (ESC menor), pontilhado, contorno seletivo e rosto com sobrancelha
  const REFINO = { ligado: true };
  const DIM_BASE = { W: 64, H: 96, ESC: 0.62, CY: 58 };
  const DIM_REFINO = { W: 86, H: 130, ESC: 0.46, CY: 78, refino: true };
  const DIM = { ...DIM_REFINO };
  const CIL = { R: 15, Y0: -1, Y1: 56 }; // cilindro que envolve o boneco (pula raios vazios)
  const rgb = c => hex(c);

  // devolve uma imagem { w, h, px: Array de [r,g,b,a] ou null }
  function render(S, yaw, dim = DIM) {
    if (!S.limites) limites(S);
    const { W, H, ESC: escala, CY: centroY } = dim;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const local = p => [cy * p[0] - sy * p[2], p[1], sy * p[0] + cy * p[2]];
    const mundo = p => [cy * p[0] + sy * p[2], p[1], -sy * p[0] + cy * p[2]];
    const buf = new Array(W * H).fill(null);
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      const sx = (px + 0.5 - W / 2) * escala, syv = (centroY - (py + 0.5)) * escala;
      const CR = S.raio || CIL.R, CY1 = S.alto || CIL.Y1;
      if (Math.abs(sx) >= CR) continue;
      const o = add(add(add(dim.alvo || v(0, 21, 0), mul(DIR, sx)), mul(CIMA, syv)), mul(PARA_CAM, 150));
      // trecho do raio dentro do cilindro (raio desce em y e entra em z)
      const Rz = Math.sqrt(CR * CR - sx * sx);
      let t0 = Math.max((o[2] - Rz) / CO, (o[1] - CY1) / SI), t1 = Math.min((o[2] + Rz) / CO, (o[1] - CIL.Y0) / SI);
      if (t0 >= t1) continue;
      const d = mul(PARA_CAM, -1);
      // só as peças cuja esfera o raio atravessa
      const ol = local(o), dl = local(d), folga = Math.abs(S.bob || 0);
      const lista = S.filter(s => { const w = sub(s.c, ol), proj = dot(w, dl); const q = sub(w, mul(dl, proj)); return dot(q, q) < (s.r + folga) * (s.r + folga); });
      if (!lista.length) continue;
      let t = Math.max(0, t0), hit = null;
      for (let i = 0; i < 120 && t < t1; i++) {
        const p = add(o, mul(d, t));
        const r = avaliar(S, local(p), lista);
        if (r.d < 0.02) { hit = { p, mat: r.mat, t }; break; }
        t += Math.max(r.d * 0.8, 0.02);
      }
      if (!hit) continue;
      let cor;
      if (hit.mat.emissivo) cor = hit.mat.base;
      else {
        const n = mundo(normal(S, local(hit.p), lista));
        const dif = dot(n, LUZ);
        const d2 = dim.refino ? dif + (((px + py) & 1) ? 0.035 : -0.035) : dif;
        cor = d2 > 0.62 ? hit.mat.luz : d2 > 0.22 ? hit.mat.base : d2 > -0.18 ? mix(hit.mat.base, hit.mat.sombra, 0.55) : hit.mat.sombra;
        if (hit.mat.brilho && dot(n, norm(add(LUZ, PARA_CAM))) > 0.95) cor = hit.mat.brilho;
      }
      buf[py * W + px] = { cor, mat: hit.mat, t: hit.t };
    }
    const out = new Array(W * H).fill(null);
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? null : buf[y * W + x];
    // sombra no chão
    const fx = W / 2, fy = centroY + (dim.alvo || v(0, 21, 0))[1] * CO / escala, [srx, sry] = dim.sombra || [8.5, 3.2];
    if (!dim.semSombra) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x + 0.5 - fx) / srx, dy = (y + 0.5 - fy) / sry;
      if (dx * dx + dy * dy < 1 && !at(x, y)) out[y * W + x] = [20, 16, 26, 70];
    }
    // halo de 1 pixel nas partes que brilham
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = at(x, y); if (!c || !c.mat.emissivo) continue;
      const [r, g, b] = rgb(c.mat.base);
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const X = x + dx, Y = y + dy;
        if (X >= 0 && Y >= 0 && X < W && Y < H && !at(X, Y)) out[Y * W + X] = [r, g, b, 110];
      }
    }
    // contorno: borda da silhueta escura; borda sobre o que está atrás em tom médio
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = at(x, y); if (!c) continue;
      let cor = c.cor;
      if (!c.mat.emissivo) {
        const viz = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)];
        if (viz.some(n => !n)) cor = dim.refino && (!viz[0] || !viz[2]) && viz[1] && viz[3] ? mix(c.mat.sombra, c.mat.linha, 0.45) : c.mat.linha;
        else if (viz.some(n => n.t > c.t + (dim.refino ? 1.6 : 2.2))) cor = mix(c.mat.linha, c.mat.sombra, dim.refino ? 0.2 : 0.4);
        else if (dim.refino && [viz[1], viz[3]].some(n => n && n.mat !== c.mat && !n.mat.emissivo && n.mat.base !== c.mat.base)) cor = mix(cor, c.mat.linha, 0.5);
      }
      out[y * W + x] = [...rgb(cor), 255];
    }
    return { w: W, h: H, px: out };
  }
  const espelhar = img => ({ w: img.w, h: img.h, px: img.px.map((_, i) => { const y = Math.floor(i / img.w), x = i % img.w; return img.px[y * img.w + (img.w - 1 - x)]; }) });

  const VISTAS = { S: 0, SE: Math.PI / 4, E: Math.PI / 2, NE: 3 * Math.PI / 4, N: Math.PI };
  const DIRS = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];
  const FASES = [null, 0, 0.25, 0.5, 0.75]; // parado + 4 quadros de andar
  // as 8 direções de uma pose
  function quadros(visual, fase = null, dim = DIM) {
    POSE = fase;
    const S = montar(visual); S.bob = balanco();
    POSE = null;
    const q = {};
    for (const [k, yaw] of Object.entries(VISTAS)) q[k] = render(S, yaw, dim);
    q.SW = espelhar(q.SE); q.W = espelhar(q.E); q.NW = espelhar(q.NE);
    return q;
  }
  // folha de sprites: linhas = DIRS, colunas = FASES. Devolve RGBA (Uint8ClampedArray).
  function folha(visual, dim = DIM) {
    const W = dim.W * FASES.length, H = dim.H * DIRS.length;
    const data = new Uint8ClampedArray(W * H * 4);
    FASES.forEach((fase, col) => {
      const q = quadros(visual, fase, dim);
      DIRS.forEach((d, lin) => {
        const img = q[d];
        for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
          const p = img.px[y * img.w + x]; if (!p) continue;
          const i = ((lin * dim.H + y) * W + col * dim.W + x) * 4;
          data[i] = p[0]; data[i + 1] = p[1]; data[i + 2] = p[2]; data[i + 3] = p[3];
        }
      });
    });
    return { w: W, h: H, data };
  }

  const PELES = ['#f1d2b6', '#e6bc98', '#cf9f78', '#aa7a54', '#82573a', '#5c3d29'];
  const CORES_CABELO = ['#241b17', '#4a3426', '#7a3f24', '#b0743a', '#d8bf86', '#bdb8b0', '#e9e5dd'];
  const ESTILOS_CABELO = { curto: 'Curto', espetado: 'Espetado', rabo: 'Rabo de cavalo', longo: 'Longo', coque: 'Coque' };
  const FORMAS = { v, add, sdEllipsoid, sdRoundCone, sdRoundBox, caixa, gume, casca, cena, material, emissivo };
  return { REFINO, DIM_BASE, DIM_REFINO, FORMAS, PELES, CORES_CABELO, ESTILOS_CABELO, materiais, CORES, ITENS, KITS, ORDEM_ESPACOS, NOME_ESPACO, DIRS, FASES, DIM, visualDaClasse, montar, render, quadros, folha, espelhar };
})();

if (typeof module !== 'undefined') module.exports = BONECO;
