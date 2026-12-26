/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE: bonecos 3D feitos de formas (SDF) desenhados em pixel art, nas 8 direções (5 desenhadas + 3 espelhadas).
// Proporção inspirada no Dofus; acabamento pixel com sombra em faixas. Roda no navegador (num Worker) e no Node (arte/).
// Corpo proporcional à classe e subclasse + equipamentos em peças (elmo, peitoral, capa, botas, arma, mão secundária).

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
  // Manto comum das capas de visual: ombros, pano, forro, beirada bordada e fecho. Devolve a inclinação das costas para o bordado acompanhar.
  function mantoBase(a, ctx, c) {
    const F = !!ctx.F, k = F ? 0.88 : 1, z = (y) => -3.4 - (30 - y) * 0.1276 - 0.27;
    const pano = material(c.pano, { tipo: 'pano' }), forro = material(c.forro, { tipo: 'pano' }), borda = material(c.borda, { tipo: 'pano' }), fecho = material(c.fecho, { tipo: 'metal', brilho: '#ffffff' });
    // longe das costas não vale a conta: devolve só a distância até lá
    const faixa = (f) => (p) => (p[2] > -1.5 ? p[2] + 2.6 : p[1] > 30 ? p[1] - 28.5 : f(p));
    a('x', pano, p => sdEllipsoid(p, v(0, 30.6, -0.75), F ? v(4.35, 1.7, 3.7) : v(5.0, 1.85, 4.05)));
    a('x', pano, caixa(v(0, 30.0, -3.4), v(0, 10.4, -5.9), F ? 4.05 : 4.5, 0.3, 0.27, [0, 0, 1]));
    a('x', forro, caixa(v(0, 28.6, -3.0), v(0, 10.6, -5.35), F ? 3.75 : 4.2, 0.16, 0.12, [0, 0, 1]));
    a('x', borda, faixa(p => Math.min(
      sdRoundCone(p, v(-4.35 * k, 28.4, z(28.4) + 0.1), v(-4.6 * k, 10.6, z(10.6) + 0.1), 0.42, 0.48), sdRoundCone(p, v(4.35 * k, 28.4, z(28.4) + 0.1), v(4.6 * k, 10.6, z(10.6) + 0.1), 0.42, 0.48),
      sdRoundCone(p, v(-4.6 * k, 10.4, z(10.4) + 0.1), v(4.6 * k, 10.4, z(10.4) + 0.1), 0.5, 0.5))));
    for (const s of [-1, 1]) a('x', borda, p => sdRoundCone(p, v(s * 4.3 * k, 31.3, 0.4), v(s * 1.2 * k, 30.2, F ? 3.2 : 3.5), 0.55, 0.42));
    a('x', fecho, p => sdEllipsoid(p, v(0, 29.9, F ? 3.5 : 3.8), v(0.9, 0.9, 0.7)));
    return { k, z, faixa };
  }
  const casca = (c, r, e) => p => Math.max(sdEllipsoid(p, c, r), -sdEllipsoid(p, c, [r[0] - e, r[1] - e, r[2] - e]));

  // ---------- materiais ----------
  function material(base, o = {}) {
    return {
      luz: o.luz || mix(base, '#fff4e0', o.tipo && o.tipo !== 'metal' ? 0.26 + 0.12 * Math.max(0, 1 - (hex(base)[0] + hex(base)[1] + hex(base)[2]) / 300) : 0.26), base, sombra: o.sombra || mix(mix(base, '#262040', 0.34), '#000000', 0.1),
      linha: o.linha || mix(base, '#100a12', 0.7), brilho: o.brilho || null, emissivo: false, tipo: o.tipo || null,
    };
  }
  const emissivo = c => ({ luz: c, base: c, sombra: c, linha: mix(c, '#ffffff', 0.25), brilho: null, emissivo: true });

  // identidade das cores: 4 matizes vivas + neutro + 3 paletas nobres exclusivas (Épico, Lendário e Mítico)
  const CORES = {
    rubro:    { nome: 'Rubro',    pano: '#7c2428', metal: '#8a403e', couro: '#542d26', brilho: '#ff5c44' },
    aureo:    { nome: 'Áureo',    pano: '#d8c594', metal: '#c8a64c', couro: '#6a4e2c', brilho: '#ffe88a' },
    anil:     { nome: 'Anil',     pano: '#243c64', metal: '#88a8cc', couro: '#2c3244', brilho: '#8cd4ff' },
    violeta:  { nome: 'Violeta',  pano: '#42285c', metal: '#7e669c', couro: '#342444', brilho: '#d296ff' },
    neutro:   { nome: 'Sem cor',  pano: '#5c564e', metal: '#858078', couro: '#42382f', brilho: '#d8d0be' },
    epico:    { nome: 'Épico',    pano: '#3a2058', metal: '#6a5290', couro: '#2d1c42', brilho: '#d896ff' },
    lendario: { nome: 'Mítico', pano: '#7a4f18', metal: '#e8bc4a', couro: '#523414', brilho: '#fff2a4' },
    mitico:   { nome: 'Lendário', pano: '#54204c', metal: '#e8e4f6', couro: '#3a2042', brilho: '#ff66b8' },
  };
  function materiais(cor, cabelo = '#4a3426', pele = '#e6bc98') {
    const C = CORES[cor] || CORES.neutro;
    return {
      pele: material(pele),
      olho: material('#1c1622', { luz: '#1c1622', sombra: '#1c1622' }),
      brilhoOlho: emissivo('#f4f0ea'),
      sobrancelha: material(mix(cabelo, '#140e0a', 0.45), { luz: mix(cabelo, '#140e0a', 0.35) }),
      cabelo: material(cabelo, { tipo: 'cabelo' }),
      boca: material(mix(pele, '#8c2436', 0.5)),
      pano: material(C.pano, { tipo: 'pano' }),
      panoEsc: material(mix(C.pano, '#1a1820', 0.45), { tipo: 'pano' }),
      calca: material(mix(C.pano, '#26242e', 0.7), { tipo: 'calca' }),
      metal: material(C.metal, { tipo: 'metal', brilho: mix(C.metal, '#ffffff', 0.7) }),
      metalEsc: material(mix(C.metal, '#1a1820', 0.35), { tipo: 'metal', brilho: mix(C.metal, '#ffffff', 0.5) }),
      couro: material(C.couro, { tipo: 'couro' }),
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
    M.pano = material('#7d7568', { tipo: 'pano' }); M.panoEsc = material('#5e584f', { tipo: 'pano' }); M.calca = material('#4a4640', { tipo: 'calca' });
    M.couro = material('#4a3a2e', { tipo: 'couro' }); M.metalEsc = material('#5e5a54');
    return M;
  }

  // ---------- pose (andar) ----------
  let POSE = null; // fase 0..1 do passo; null = parado; 'armar' e 'golpe' = os dois tempos do ataque
  const atacando = () => typeof POSE === 'string';
  function perna(s) {
    if (POSE === null) return { frente: 0, ergue: 0 };
    if (atacando()) return { frente: POSE === 'armar' ? (s < 0 ? -2.4 : 1.6) : (s < 0 ? 3.4 : -2.8), ergue: 0 };
    const a = 2 * Math.PI * POSE + (s < 0 ? 0 : Math.PI);
    return { frente: Math.sin(a) * 3.3, ergue: Math.max(0, Math.cos(a)) * 1.7 };
  }
  // braço do lado s: vai para a frente com a perna do outro lado. Quem carrega peso balança menos.
  const BALANCO_BRACO = { baixo: 2.4, livre: 2.9, adagas: 2.4, haste: 1, arco: 1.1, frente: 0.7, escudo: 0.8, ombro: 0.4 };
  function bracoAndando(B, pose) {
    if (POSE === null || atacando()) return B;
    const s = Math.sign(B.ombro[0]) || 1, z = -Math.sin(2 * Math.PI * POSE + (s < 0 ? 0 : Math.PI)) * (BALANCO_BRACO[pose] ?? 1.5), sobe = Math.abs(z) * 0.16;
    const leva = (p, k) => v(p[0], p[1] + sobe * k, p[2] + z * k);
    return { ...B, cotovelo: leva(B.cotovelo, 0.45), pulso: leva(B.pulso, 0.9), mao: leva(B.mao, 1) };
  }
  const balanco = () => POSE === null ? 0 : atacando() ? (POSE === 'golpe' ? -0.5 : 0) : 0.45 * Math.cos(4 * Math.PI * POSE);

  // Os dois tempos do ataque, por jeito de segurar a arma. D e E: cotovelo, pulso e mão de cada braço. aponta: para onde a ponta vai,
  // em graus, de 0 (para baixo) a 90 (para a frente) e 180 (para cima). nasce: para onde ela já aponta no desenho parado.
  const ATAQUES = {
    baixo: { nasce: 23, armar: { D: [[-7.6, 31.4, -1.6], [-7.6, 35.2, -2], [-7.5, 36.6, -1.8]], E: [[6.4, 25.4, 2], [5.4, 23.6, 5.4], [5.2, 23.4, 6.2]], aponta: 212 }, golpe: { D: [[-5.8, 27.4, 4.2], [-3.8, 26.8, 8.2], [-3.2, 26.8, 9.4]], E: [[7, 25, -1.6], [7.2, 21.2, -2.6], [7.2, 20.2, -2.4]], aponta: 84 } },
    adagas: { nasce: 18, armar: { D: [[-7.4, 27.8, -3.4], [-7, 29, 0], [-6.8, 29.2, 1.2]], E: [[6.2, 26, 2.4], [4.8, 26.4, 6], [4.5, 26.5, 7.2]], aponta: 92 }, golpe: { D: [[-5.4, 27.6, 4.4], [-3.4, 27.8, 8.6], [-2.8, 27.9, 9.9]], E: [[7, 25.4, -2.2], [6.8, 24.2, 1], [6.7, 24.2, 2.2]], aponta: 86 } },
    haste: { nasce: 180, armar: { D: [[-7.2, 28.6, 0.6], [-7, 31, 3], [-6.9, 31.8, 3.6]], E: [[6.6, 25.4, 1.4], [6, 26.4, 4.8], [5.8, 27, 5.6]], aponta: 194 }, golpe: { D: [[-6, 27.6, 4.2], [-4.8, 27.8, 8.2], [-4.5, 27.9, 9.4]], E: [[5.8, 27.4, 4], [4.6, 28.8, 7.8], [4.4, 29.2, 9]], aponta: 142 } },
    ombro: { nasce: 220, armar: { D: [[-6.8, 31.4, 0.8], [-3.8, 34.6, 2], [-2.9, 35.6, 2.4]], E: [[6.2, 30.6, 2], [2.6, 33.2, 3.6], [1.4, 33.8, 3.8]], aponta: 208 }, golpe: { D: [[-5.6, 26.4, 4.4], [-2.8, 24.4, 8], [-2.2, 24.1, 9]], E: [[5.6, 26, 4.2], [2.4, 23.6, 7.2], [1.6, 23.3, 8.2]], aponta: 88 } },
    arco: { nasce: 0, armar: { D: [[-7.8, 29.8, 0.6], [-4.6, 30.4, 3.2], [-3.4, 30.6, 4]], E: [[5.4, 28.6, 4.8], [4.4, 28.8, 9], [4.1, 28.9, 10.2]], aponta: 0 }, golpe: { D: [[-8, 30.4, -1.8], [-8.4, 32, -5], [-8.3, 32.4, -6]], E: [[5.4, 28.6, 4.8], [4.4, 28.8, 9], [4.1, 28.9, 10.2]], aponta: 0 } },
  };
  const NASCE = { adagasPrismas: 109, montante: 222, martelo: 217 };
  const jeitoDeAtacar = (arma) => ATAQUES[arma?.poseE === 'arco' ? 'arco' : arma?.pose] || ATAQUES.baixo;
  const giroDaArma = (arma) => { if (!atacando()) return 0; const j = jeitoDeAtacar(arma); return (j[POSE].aponta - (NASCE[arma?.baseVisual || arma?.desenho] ?? j.nasce)) * Math.PI / 180; };
  function bracoAtacando(B, arma, F) {
    if (!atacando()) return B;
    const [cotovelo, pulso, mao] = jeitoDeAtacar(arma)[POSE][B.ombro[0] < 0 ? 'D' : 'E'].map(([x, y, z]) => v(F ? x * 0.94 : x, y, z));
    return { ...B, cotovelo, pulso, mao };
  }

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

  function bracoParaSexo(B, F) {
    if (!F) return B;
    const s = Math.sign(B.ombro[0]) || 1;
    return {
      ombro: v(s * 4.25, B.ombro[1] - 0.15, B.ombro[2]),
      cotovelo: v(B.cotovelo[0] * 0.91, B.cotovelo[1], B.cotovelo[2]),
      pulso: v(B.pulso[0] * 0.96, B.pulso[1], B.pulso[2]),
      mao: v(B.mao[0] * 0.97, B.mao[1], B.mao[2]),
    };
  }
  const pernaX = (F) => F ? 2.12 : 2.38;

  // ---------- corpo-base (y para cima, z para a frente, x = lado esquerdo do personagem) ----------
  let CABECA = false; // peças da cabeça (diminuem no refino, para proporção mais adulta)
  function cena() {
    const S = [];
    const add_ = (grupo, mat, f, fixo = false) => S.push({ grupo, mat, f, fixo, cabeca: CABECA });
    return { S, add_ };
  }
  function corpo(M, o, { add_ }) {
    const F = !!o.feminino;
    CABECA = true;
    add_('pele', M.pele, p => sdEllipsoid(p, v(0, 37, 0.2), F ? v(4.95, 5.2, 4.75) : v(5.15, 5.3, 4.95)));
    add_('pele', M.pele, p => sdEllipsoid(p, v(0, 34.15, 1.1), F ? v(2.95, 2.55, 3.25) : v(3.4, 2.8, 3.45)));
    CABECA = false;
    add_('pele', M.pele, p => sdRoundCone(p, v(0, 30, -0.2), v(0, 33, 0), F ? 1.08 : 1.32, F ? 1.0 : 1.2));
    CABECA = true;
    if (!o.semOrelhas) for (const s of [-1, 1]) add_('pele', M.pele, p => sdRoundCone(p, v(s * (F ? 4.55 : 4.7), 36.4, -0.2), v(s * (F ? 6.55 : 6.8), 38.9, -1.6), F ? 0.88 : 0.95, 0.2));
    for (const s of [-1, 1]) add_('olho', M.olho, p => sdEllipsoid(p, v(s * (F ? 1.9 : 1.98), 36.5, F ? 4.62 : 4.78), F ? v(0.7, 1.2, 0.45) : v(0.62, 1.04, 0.45)));
    if (o.rosto) for (const s of [-1, 1]) {
      add_('olho', M.brilhoOlho, p => sdEllipsoid(p, v(s * (F ? 1.66 : 1.72), 36.98, F ? 4.92 : 5.08), v(0.24, 0.27, 0.2)));
      add_('x', M.sobrancelha, caixa(v(s * 1.12, 38.12 + (F ? 0.22 : 0), F ? 4.62 : 4.78), v(s * 2.72, 38.4 + (F ? 0.34 : 0), F ? 4.22 : 4.38), F ? 0.17 : 0.22, 0.22, 0.08, [0, 1, 0]));
      if (F) add_('x', M.olho, p => sdRoundCone(p, v(s * 1.5, 37.72, 4.72), v(s * 3.1, 37.62, 4.12), 0.2, 0.26));
    }
    if (o.rosto) add_('x', M.boca, p => sdEllipsoid(p, v(0, 33.45, 4.2), F ? v(0.85, 0.36, 0.5) : v(1.0, 0.26, 0.5)));
    CABECA = false;
    // tronco: quando há peitoral equipado, ele molda o torso e busto no próprio material da armadura (sem vazamento cinza)
    if (!o.temPeitoral) {
      add_('x', M.pano, p => sdEllipsoid(p, v(0, 27.05, 0.12), F ? v(3.65, 3.9, 2.55) : v(4.55, 4.1, 3.05)));
      if (F) add_('x', M.pano, p => sdEllipsoid(p, v(0, 27.0, 1.15), v(3.15, 1.8, 1.95)));
      add_('x', M.panoEsc, p => sdEllipsoid(p, v(0, 23.25, 0), F ? v(2.55, 2.5, 1.95) : v(3.35, 2.55, 2.35)));
      add_('x', M.couro, p => sdEllipsoid(p, v(0, 22.1, 0), F ? v(2.9, 0.66, 2.2) : v(3.6, 0.72, 2.58)));
      add_('x', M.metalEsc, p => sdRoundBox(p, v(0, 22.1, F ? 2.18 : 2.56), v(0.58, 0.46, 0.16), 0.1));
    } else {
      // núcleo interno compacto de segurança (menor que qualquer peitoral, evita frestas sem jamais vazar)
      add_('x', o.matManga || M.panoEsc, p => sdEllipsoid(p, v(0, 26.8, 0.05), F ? v(3.2, 3.7, 2.25) : v(4.0, 3.9, 2.65)));
      add_('x', o.matManga || M.panoEsc, p => sdEllipsoid(p, v(0, 23.2, 0), F ? v(2.3, 2.4, 1.8) : v(3.05, 2.45, 2.15)));
    }
    add_('x', M.calca, p => sdEllipsoid(p, v(0, 19.55, 0), F ? v(3.95, 2.95, 2.62) : v(3.6, 2.7, 2.45)));
    const px = pernaX(F), kx = F ? 2.02 : 2.25, hx = F ? 1.82 : 2.0;
    for (const s of [-1, 1]) {
      const { frente: f, ergue: e } = perna(s);
      const joelho = v(s * kx, 11 + e * 0.6, 0.3 + f * 0.5 + e * 0.8), tornozelo = v(s * px, 4.5 + e, f);
      if (!o.semPernas) {
        add_('x', M.calca, p => sdRoundCone(p, v(s * hx, 19, 0), joelho, F ? 1.72 : 1.88, F ? 1.18 : 1.32), true);
        add_('x', M.calca, p => sdRoundCone(p, joelho, tornozelo, F ? 1.18 : 1.32, F ? 0.92 : 1.04), true);
      }
      if (REFINO.ligado) {
        add_('x', M.couro, p => sdRoundCone(p, v(s * px, 1.6 + e, 0.2 + f), v(s * px, 4.6 + e, f), F ? 1.12 : 1.28, F ? 1.02 : 1.16), true);
        add_('x', M.couro, p => sdEllipsoid(p, v(s * px, 1.05 + e, 1.3 + f), F ? v(1.08, 0.95, 1.82) : v(1.22, 1.02, 1.98)), true);
      } else add_('x', M.couro, p => sdRoundBox(p, v(s * px, 2.3 + e, 0.9 + f), v(1.35, 1.95, 2.35), 0.85), true);
    }
    if (o.anatomia) return; // Braços articulados em ajustarAnatomia.
    const manga = o.matManga || M.pano;
    for (const B of [o.bracoD || POSES_D.baixo, o.bracoE || POSES_E.livre]) {
      add_('x', manga, p => sdRoundCone(p, B.ombro, B.cotovelo, F ? 1.04 : 1.28, F ? 0.86 : 1.04));
      add_('x', M.pele, p => sdRoundCone(p, B.cotovelo, B.pulso, F ? 0.86 : 1.02, F ? 0.76 : 0.92));
      add_('x', M.pele, p => sdEllipsoid(p, B.mao, F ? v(1.12, 1.22, 1.12) : v(1.32, 1.4, 1.32)));
    }
  }
  // franja repartida de lado: deixa a testa aparecer e emoldura o rosto
  const repartido = (a, M) => {
    for (const [x, y, z, r] of [[-4.7, 37.2, 3.4, 1.35], [-3.6, 39, 4.2, 1.2], [4.9, 37.4, 3, 1.3], [3.9, 39.4, 3.9, 1.05]]) a('x', M.cabelo, p => sdRoundCone(p, v(1.1, 42.4, 2), v(x, y, z), 1.3, r * 0.42));
  };
  const CABELOS = {
    raspado:(a,M)=>{
      a('x',M.cabelo,p=>sdEllipsoid(p,v(0,39.1,-.85),v(5.14,4.12,4.86)));
    },
    cachos:(a,M)=>{
      CABELOS.raspado(a,M);
      for(let j=0;j<10;j++){
        const t=j*Math.PI/5;
        a('x',M.cabelo,p=>sdEllipsoid(p,v(4.48*Math.cos(t),40.2+.72*Math.sin(t),4.4*Math.sin(t)-.7),v(1.93,2.2,1.96)));
      }
      a('x',M.cabelo,p=>sdEllipsoid(p,v(0,42,-.7),v(4.8,2.98,4.64)));
    },
    crista:(a,M)=>{
      CABELOS.raspado(a,M);
      for(let i=-2;i<=2;i++)a('x',M.cabelo,p=>sdRoundCone(p,v(0,42-i*i*.52,i*1.85-.7),v(0,46-i*i*.65,i*2.32-1.75),1.58,.38));
    },
    trancas:(a,M)=>{
      CABELOS.curto(a,M);
      for(const s of [-1,1])for(let i=0;i<6;i++)a('x',i===4?M.brilho:M.cabelo,p=>sdEllipsoid(p,v(s*(4.45+.32*(i%2)),37-i*1.7,1+i*.33),v(1.04-i*.064,1.38,1.12)));
    },
    lateral:(a,M)=>{
      CABELOS.raspado(a,M);
      for(let i=0;i<4;i++)a('x',M.cabelo,p=>sdRoundCone(p,v(1.7,42.25,2.1-i*1.6),v(-5.35,37.3-i*.42,3.15-i*1.55),1.75,.7));
      a('x',M.cabelo,p=>sdRoundCone(p,v(1,42,2.3),v(-3.5,37.8,4.6),1.48,.3));
    },
    curto: (a, M) => {
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 38.9, -0.8), v(5.45, 4.95, 5.15)));
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 36.3, -1.9), v(5.1, 4.3, 3.65)));
      for (const [x, y0, q] of [[-3.4, 41, 3.2], [-1.6, 42, 2.4], [0.4, 42.3, 3], [2.2, 42, 2], [3.7, 41, 3]]) a('x', M.cabelo, p => sdRoundCone(p, v(x + 0.8, y0, 2.4), v(x * 1.12 - 0.5, y0 - q, 4.5), 1.0, 0.22));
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
      repartido(a, M);
      a('x', M.brilho, p => sdEllipsoid(p, v(0, 40.6, -5.6), v(1.2, 1.2, 0.8)));
      a('x', M.cabelo, p => sdRoundCone(p, v(0, 40.6, -6), v(0.9, 35, -8), 1.5, 1.7));
      a('x', M.cabelo, p => sdRoundCone(p, v(0.9, 35, -8), v(2.2, 26, -6.4), 1.7, 0.35));
    },
    longo: (a, M) => {
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 38.9, -0.8), v(5.45, 4.95, 5.15)));
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 32, -2.9), v(5, 9, 2.9)));
      repartido(a, M);
      for (const s of [-1, 1]) {
        a('x', M.cabelo, p => sdRoundCone(p, v(s * 4.7, 38, 1.4), v(s * 4.9, 32, 2.6), 1.15, 1.2));
        a('x', M.cabelo, p => sdRoundCone(p, v(s * 4.9, 32, 2.6), v(s * 3.9, 25.6, 4.6), 1.2, 0.35));
      }
    },
    coque: (a, M) => {
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 38.9, -0.8), v(5.4, 4.9, 5.1)));
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 36.6, -1.9), v(5.05, 4.0, 3.55)));
      repartido(a, M);
      a('x', M.cabelo, p => sdEllipsoid(p, v(0, 43.2, -4), v(2.7, 2.5, 2.5)));
      a('x', M.brilho, p => sdRoundCone(p, v(-3.4, 44.4, -4.2), v(3.4, 42.4, -4.2), 0.32, 0.32));
    },
  };

  // ---------- catálogo de equipamentos ----------
  // a(grupo, material, forma, fixo) ; M = materiais na cor do item
  const botaPerna = (s, fn) => { const { frente: f, ergue: e } = perna(s); return p => fn(p, f, e); };
  const ITENS = {
    arma: {
      espada: { nome: 'Espada longa', nivel: 'comum', pose: 'baixo', f: (a, M) => {
        a('x', M.lamina, gume(v(-6, 16.8, 2.1), v(-6.4, 3.6, 7.8), 0.95, 0.4));
        a('x', M.metalEsc, caixa(v(-8, 17.3, 1.4), v(-4, 17.5, 2.6), 0.45, 0.45, 0.2, [0, 1, 0]));
        a('x', M.couro, p => sdRoundCone(p, v(-5.9, 17.5, 1.6), v(-5.8, 20.4, 1.1), 0.42, 0.42));
        a('x', M.brilho, p => sdEllipsoid(p, v(-5.8, 20.9, 1.05), v(0.6, 0.6, 0.6)));
      } },
      adagas: { nome: 'Par de adagas', nivel: 'comum', pose: 'adagas', poseE: 'adagas', f: (a, M, ctx = {}) => {
        const kx = ctx.F ? 0.97 : 1;
        for (const s of [-1, 1]) {
          a('x', M.lamina, gume(v(s * 5.4 * kx, 18.4, 4.1), v(s * 6.3 * kx, 11.2, 6.4), 0.68, 0.3, [1, 0, 0]));
          a('x', M.metalEsc, caixa(v(s * 4.1 * kx, 18.7, 3.95), v(s * 6.7 * kx, 18.7, 3.95), 0.34, 0.32, 0.12, [0, 1, 0]));
          a('x', M.couro, p => sdRoundCone(p, v(s * 5.4 * kx, 18.7, 3.95), v(s * 5.35 * kx, 20.8, 3.8), 0.36, 0.36));
          a('x', M.brilho, p => sdEllipsoid(p, v(s * 5.35 * kx, 21.1, 3.8), v(0.5, 0.5, 0.5)));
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
        // as duas faces de bater: chapa rebaixada, cravos nos cantos e a cor no meio
        for (const [cy, cz, s] of [[42.95, -2.98, 1], [38.75, -9.72, -1]]) {
          const ny = 0.53 * s, nz = 0.85 * s, face = (x, h, e) => v(-5.5 + x, cy + h * 0.85 + ny * e, cz - h * 0.53 + nz * e);
          a('x', M.metalEsc, caixa(face(0, 0, -0.2), face(0, 0, 0.3), 2.15, 1.7, 0.3, [1, 0, 0]));
          a('x', M.metal, caixa(face(0, 0, 0.1), face(0, 0, 0.5), 1.45, 1.1, 0.3, [1, 0, 0]));
          a('x', M.brilho, p => sdEllipsoid(p, face(0, 0, 0.7), v(0.62, 0.62, 0.62)));
          for (const x of [-2.5, 2.5]) for (const h of [-2, 2]) a('x', M.metalEsc, p => sdEllipsoid(p, face(x, h, 0.2), v(0.42, 0.42, 0.42)));
        }
      } },
      adagasPrismas: { nome: 'Adagas Prismáticas', nivel: 'épico', pose: 'adagas', poseE: 'adagas', f: (a, M, ctx = {}) => {
        const sx = ctx.F ? 5.15 : 5.45;
        for (const s of [-1, 1]) {
          a('x', M.couro, p => sdRoundCone(p, v(s * sx, 19.6, 3.8), v(s * sx, 18.0, 2.3), 0.42, 0.38));
          a('x', M.metal, caixa(v(s * (sx - 1.1), 19.8, 4.3), v(s * (sx + 1.1), 19.8, 4.3), 0.42, 0.32, 0.14, [0, 1, 0]));
          a('x', M.lamina, gume(v(s * sx, 20.0, 4.4), v(s * (sx + 0.9), 22.8, 12.6), 0.92, 0.28, [0, 1, 0]));
          a('x', M.brilho, caixa(v(s * sx, 20.4, 5.2), v(s * (sx + 0.65), 22.2, 10.8), 0.22, 0.32, 0.08, [0, 1, 0]));
          a('x', M.brilho, p => sdEllipsoid(p, v(s * sx, 19.8, 4.5), v(0.45, 0.45, 0.45)));
        }
      } },
      arcoZenite: { nome: 'Arco Alado do Zênite', nivel: 'épico', pose: 'baixo', poseE: 'arco', f: (a, M) => {
        a('x', M.metal, p => sdRoundCone(p, v(5.9, 21.0, 4.2), v(6.1, 31.0, 5.6), 0.56, 0.44));
        a('x', M.metal, p => sdRoundCone(p, v(6.1, 31.0, 5.6), v(6.1, 38.5, 2.2), 0.44, 0.22));
        a('x', M.metal, p => sdRoundCone(p, v(5.9, 21.0, 4.2), v(6.1, 11.5, 5.4), 0.56, 0.44));
        a('x', M.metal, p => sdRoundCone(p, v(6.1, 11.5, 5.4), v(6.1, 4.8, 2.2), 0.44, 0.22));
        a('x', M.brilho, p => sdRoundCone(p, v(6.1, 37.8, 2.2), v(6.1, 5.2, 2.2), 0.14, 0.14));
        a('x', M.brilho, p => sdEllipsoid(p, v(6.1, 31.0, 6.0), v(0.55, 1.35, 0.55)));
        a('x', M.brilho, p => sdEllipsoid(p, v(6.1, 11.5, 5.8), v(0.55, 1.35, 0.55)));
        a('x', M.brilho, p => sdEllipsoid(p, v(5.95, 21.2, 4.7), v(0.62, 0.62, 0.62)));
      } },
      cajadoPrisma: { nome: 'Cajado do Prisma', nivel: 'épico', pose: 'haste', f: (a, M) => {
        a('x', M.metal, p => sdRoundCone(p, v(-6.7, 2.2, 3.2), v(-6.2, 41.2, 1.8), 0.58, 0.46));
        a('x', M.metalEsc, p => sdEllipsoid(p, v(-6.2, 39.6, 1.8), v(1.3, 0.65, 1.3)));
        for (const s of [-1, 1]) {
          a('x', M.metal, p => sdRoundCone(p, v(-6.2 + s * 0.9, 40.2, 1.8), v(-6.2 + s * 2.5, 44.0, 1.8), 0.42, 0.24));
          a('x', M.metal, p => sdRoundCone(p, v(-6.2 + s * 2.5, 44.0, 1.8), v(-6.2 + s * 1.1, 47.6, 1.8), 0.28, 0.14));
        }
        a('x', M.brilho, p => sdEllipsoid(p, v(-6.2, 44.2, 1.8), v(1.35, 2.45, 1.35)));
        a('x', M.brilho, p => sdEllipsoid(p, v(-6.2, 48.2, 1.8), v(0.6, 0.6, 0.6)));
      } },
    },
    secundaria: {
      escudo: { nome: 'Escudo', nivel: 'comum', pose: 'escudo', f: (a, M, ctx = {}) => {
        const sx = ctx.F ? 5.65 : 6.1;
        a('x', M.metal, p => sdEllipsoid(p, v(sx, 21.2, 4.45), v(3.65, 5.05, 0.48)));
        a('x', M.pano, p => sdEllipsoid(p, v(sx, 21.2, 4.75), v(3.15, 4.55, 0.42)));
        a('x', M.metalEsc, p => sdRoundBox(p, v(sx, 21.2, 5.1), v(0.3, 3.5, 0.14), 0.1));
        a('x', M.brilho, p => sdEllipsoid(p, v(sx, 22.6, 5.2), v(0.78, 0.78, 0.28)));
      } },
      escudoTorre: { nome: 'Escudo torre colossal', nivel: 'colossal', pose: 'escudo', f: (a, M, ctx = {}) => {
        const sx = ctx.F ? 5.8 : 6.25;
        a('x', M.metal, p => sdRoundBox(p, v(sx, 20.6, 4.65), v(3.6, 7.6, 0.45), 0.55));
        a('x', M.pano, p => sdRoundBox(p, v(sx, 20.6, 5.0), v(2.85, 6.85, 0.28), 0.45));
        a('x', M.metalEsc, p => sdRoundBox(p, v(sx, 20.6, 5.38), v(3.0, 0.42, 0.15), 0.1));
        a('x', M.metalEsc, p => sdRoundBox(p, v(sx, 20.6, 5.38), v(0.42, 6.7, 0.15), 0.1));
        a('x', M.brilho, p => sdEllipsoid(p, v(sx, 20.6, 5.62), v(1.1, 1.1, 0.32)));
        for (const y of [14.0, 27.2]) for (const s of [-1, 1]) a('x', M.metalEsc, p => sdEllipsoid(p, v(sx + s * 2.8, y, 5.2), v(0.45, 0.45, 0.28)));
      } },
      orbe: { nome: 'Orbe errante', nivel: 'épico', pose: 'frente', f: (a, M, ctx = {}) => {
        const sx = ctx.F ? 5.55 : 5.8;
        a('x', M.brilho, p => sdEllipsoid(p, v(sx, 25.4, 5.5), v(1.3, 1.3, 1.3)));
        for (const [x, y, z] of [[sx - 2.1, 27.6, 6.5], [sx + 2.3, 26.6, 4.4], [sx + 0.6, 29, 3.2]]) a('x', M.brilho, p => sdEllipsoid(p, v(x, y, z), v(0.45, 0.45, 0.45)));
      } },
      grimorio: { nome: 'Grimório', nivel: 'comum', pose: 'frente', f: (a, M, ctx = {}) => {
        const sx = ctx.F ? 5.55 : 5.8;
        a('x', M.couro, caixa(v(sx, 21, 5.2), v(sx, 24.6, 5.6), 1.65, 0.55, 0.2, [1, 0, 0]));
        a('x', M.osso, caixa(v(sx, 21.2, 5.75), v(sx, 24.4, 6.1), 1.4, 0.3, 0.1, [1, 0, 0]));
        a('x', M.brilho, p => sdEllipsoid(p, v(sx, 22.8, 6.3), v(0.58, 0.78, 0.24)));
      } },
      aljava: { nome: 'Aljava', nivel: 'comum', f: (a, M, ctx = {}) => {
        const z0 = ctx.temCapa ? -4.75 : -3.65, z1 = ctx.temCapa ? -5.65 : -3.85;
        a('x', M.couro, p => sdRoundCone(p, v(2.5, 30.2, z0), v(-1.5, 19.2, z1), 1.25, 1.0));
        for(const i of [-1,0,1]){
          const fim=v(3.05+i,33.3-Math.abs(i)*.6,z0+.14);
          a('x',M.couro,p=>sdRoundCone(p,v(2.4+i*.52,29.6,z0),fim,.17,.14));
          a('x',M.brilho,p=>sdEllipsoid(p,fim,v(.36,.86,.32)));
        }
        const f=ctx.F, w=f ? .86 : 1;
        const pontos=[v(2.6,30,z0),v(3.6*w,31.05,-1.5),v(3.8*w,31.12,.72),v(3.2*w,29.7,2.16),
          v(1.4*w,27.7,3.22),v(-.6,26,3.22),v(-2.17*w,24,2.32),v(-3.28*w,22.3,.7),v(-2.8*w,21.6,-1.85),v(-1,21,z1)];
        for(let j=1;j<pontos.length;j++)a('x',M.couro,p=>sdRoundCone(p,pontos[j-1],pontos[j],.44,.44));
        a('x',M.brilho,p=>sdEllipsoid(p,v(1.4*w,27.7,3.5),v(.6,.58,.27)));
      } },
    },
    elmo: {
      elmoFerro: { nome: 'Elmo de ferro', nivel: 'comum', esconde: ['cabelo', 'orelhas'], f: (a, M) => {
        // Calota aberta com crista central
        a('x', M.metal, p => Math.max(sdEllipsoid(p, v(0, 37.65, -0.2), v(5.74, 6.23, 5.92)), -sdRoundBox(p, v(0, 35.6, 4.6), v(2.85, 2.55, 2.4), 0.5)));
        a('x', M.metalEsc, p => sdRoundBox(p, v(0, 37.8, 4.95), v(0.32, 1.85, 0.28), 0.1));
        a('x', M.metalEsc, p => sdRoundBox(p, v(0, 42.9, -0.4), v(0.55, 1.15, 3.85), 0.2));
        a('x', M.brilho, p => sdRoundBox(p, v(0, 40.9, 4.3), v(2.6, 0.28, 0.28), 0.1));
      } },
      capuz: { nome: 'Capuz', nivel: 'comum', esconde: ['cabelo', 'orelhas'], f: (a, M) => {
        // Capuz pontudo e angular atrás, sem parecer bolinha
        a('x', M.pano, p => Math.max(Math.min(sdEllipsoid(p, v(0, 37.3, -0.55), v(6.1, 6.3, 6.14)), sdRoundCone(p,v(0,38,-1),v(0,44.5,-4),4.8,.42)), -sdRoundBox(p, v(0, 36.0, 4.65), v(3.05, 3.25, 2.8), 0.8)));
        a('x', M.pano, p => sdRoundCone(p, v(0, 41.2, -3.2), v(0, 35.8, -8.2), 1.85, 0.32));
        a('x', M.panoEsc, p => sdEllipsoid(p, v(0, 32.1, 0.05), v(4.0, 1.35, 3.65)));
      } },
      elmoChifres: { nome: 'Elmo de chifres', nivel: 'épico', esconde: ['cabelo', 'orelhas'], f: (a, M) => {
        a('x', M.metal, p => Math.max(Math.min(sdEllipsoid(p,v(0,37.3,-.3),v(5.8,6.4,6)),sdRoundCone(p,v(0,39,0),v(0,45,0),4.85,.35)), -sdRoundBox(p, v(0, 35.4, 4.7), v(2.85, 2.45, 2.4), 0.5)));
        a('x', M.metalEsc, p => sdRoundBox(p, v(0, 37.8, 5.0), v(0.34, 1.85, 0.28), 0.1));
        a('x', M.brilho, p => sdRoundBox(p, v(0, 41.1, 4.4), v(2.9, 0.34, 0.28), 0.1));
        for (const s of [-1, 1]) {
          a('x', M.osso, p => sdRoundCone(p, v(s * 4.8, 40.5, -0.2), v(s * 8, 43.5, -1.4), 1.15, 0.68));
          a('x', M.osso, p => sdRoundCone(p, v(s * 8, 43.5, -1.4), v(s * 8.6, 48.2, -3), 0.68, 0.2));
        }
      } },
      elmoColosso: { nome: 'Grande elmo do Colosso', nivel: 'colossal', esconde: ['cabelo', 'orelhas'], f: (a, M) => {
        a('x', M.metal, p => Math.max(sdEllipsoid(p,v(0,37.7,0),v(6.18,6.92,5.56)),(Math.abs(p[0])+.48*Math.abs(p[1]-38)+.75*Math.abs(p[2])-7.32)*.66));
        a('x', M.metalEsc, p => sdRoundBox(p, v(0, 36.9, 5.45), v(2.95, 0.36, 0.24), 0.1));
        a('x', M.brilho, p => sdRoundBox(p, v(0, 36.9, 5.58), v(2.2, 0.19, 0.16), 0.05));
        a('x', M.metalEsc, p => sdRoundBox(p, v(0, 35.5, 5.48), v(0.34, 1.9, 0.22), 0.1));
        a('x', M.pano, p => sdEllipsoid(p, v(0, 44.8, -1.3), v(0.82, 2.6, 4.1)));
        a('x', M.metalEsc, p => sdEllipsoid(p, v(0, 32.5, 0.15), v(4.5, 1.15, 4.3)));
      } },
      coroaAlada: { nome: 'Coroa alada', nivel: 'épico', f: (a, M) => {
        a('x', M.metal, casca(v(0, 40.7, -0.5), v(5.75, 1.2, 5.55), 0.68));
        for (const s of [-1, 1]) {
          a('x', M.metal, p => sdEllipsoid(p, v(s * 5.95, 42.5, -1.1), v(0.42, 2.5, 1.55)));
          a('x', M.metal, p => sdEllipsoid(p, v(s * 6.45, 45.0, -2.2), v(0.36, 1.95, 1.15)));
        }
        a('x', M.brilho, p => sdEllipsoid(p, v(0, 41.6, 4.95), v(0.72, 0.9, 0.34)));
      } },
      capuzInquisidor: { nome: 'Capuz do Inquisidor', nivel: 'épico', esconde: ['cabelo', 'orelhas'], f: (a, M) => {
        a('x', M.pano, p => Math.max(Math.min(sdEllipsoid(p,v(0,37.3,-.55),v(6.14,6.2,6.1)),sdRoundCone(p,v(0,38,-1),v(0,46.55,-1.5),5.48,.5)), -sdRoundBox(p, v(0, 35.6, 4.75), v(2.95, 2.6, 2.6), 0.6)));
        a('x', M.panoEsc, p => sdRoundCone(p, v(0, 41.8, -2.8), v(0, 36.2, -9.2), 2.0, 0.25));
        a('x', M.metal, p => sdRoundBox(p, v(0, 40.4, 4.55), v(3.3, 0.55, 0.65), 0.16));
        a('x', M.metal, p => sdRoundCone(p, v(0, 40.4, 4.85), v(0, 38.3, 5.35), 0.52, 0.16));
        a('x', M.brilho, p => sdEllipsoid(p, v(0, 40.7, 5.1), v(0.58, 0.72, 0.28)));
        a('x', M.metalEsc, p => sdEllipsoid(p, v(0, 32.1, 0.1), v(4.25, 1.25, 3.85)));
      } },
      elmoPato: { nome: 'Elmo do Pato Dourado', nivel: 'lendário', esconde: ['cabelo', 'orelhas'], f: (a) => {
        const matP = material('#ffd836'), matPE = material('#d49e16'), matB = material('#ff7e1a'), matO = material('#16141a'), matBr = emissivo('#fff08a');
        a('x', matP, p => Math.max(sdEllipsoid(p, v(0, 38.8, -0.35), v(5.95, 5.3, 6.0)), -sdRoundBox(p, v(0, 35.2, 4.9), v(3.3, 2.5, 2.8), 0.6)));
        a('x', matPE, p => sdRoundCone(p, v(0, 43.6, -0.4), v(0.4, 46.6, -1.7), 1.4, 0.25));
        a('x', matP, p => sdRoundCone(p, v(-1.1, 43.2, -0.5), v(-2.1, 45.5, -1.5), 1.0, 0.2));
        a('x', matB, p => sdEllipsoid(p, v(0, 38.9, 5.75), v(3.0, 1.15, 2.4)));
        a('x', matB, p => sdEllipsoid(p, v(0, 38.2, 5.2), v(2.35, 0.75, 1.9)));
        for (const s of [-1, 1]) {
          a('x', matO, p => sdEllipsoid(p, v(s * 2.65, 40.6, 4.75), v(0.76, 0.82, 0.58)));
          a('x', matBr, p => sdEllipsoid(p, v(s * 2.45, 40.9, 5.18), v(0.26, 0.26, 0.2)));
          a('x', matPE, p => sdEllipsoid(p, v(s * 5.75, 39.0, -0.9), v(0.95, 2.0, 2.5)));
        }
      } },
    },
    peitoral: {
      gibao: { nome: 'Gibão de couro', nivel: 'comum', manga: 'couro', f: (a, M, ctx = {}) => {
        const F = !!ctx.F;
        a('x', M.couro, p => sdEllipsoid(p, v(0, 26.9, 0.15), F ? v(3.95, 4.0, 2.8) : v(4.75, 4.2, 3.2)));
        if (F) a('x', M.couro, p => sdEllipsoid(p, v(0, 27.0, 1.25), v(3.25, 1.85, 2.0)));
        a('x', M.couro, p => sdEllipsoid(p, v(0, 22.8, 0), F ? v(2.85, 2.25, 2.2) : v(3.65, 2.25, 2.65)));
        a('x', M.metalEsc, caixa(v(F ? -2.9 : -3.4, 29.8, F ? 2.55 : 2.75), v(F ? 2.2 : 2.6, 22.6, F ? 2.5 : 2.9), 0.32, 0.18, 0.1, [0, 0, 1]));
        for (const s of [-1, 1]) {
          a('x', M.couro, p => sdEllipsoid(p, v(s * (F ? 4.35 : 5.05), 29.7, 0), F ? v(1.6, 1.25, 1.85) : v(2.05, 1.48, 2.25)));
          a('x', M.brilho, p => sdEllipsoid(p, v(s * (F ? 4.7 : 5.4), 30.0, 0.9), v(0.36, 0.36, 0.36)));
        }
        a('x', M.pano, p => sdEllipsoid(p, v(0, 22.4, 0), F ? v(3.05, 0.85, 2.38) : v(3.85, 0.92, 2.8)));
        a('x', M.brilho, p => sdRoundBox(p, v(0, 22.4, F ? 2.48 : 2.88), v(0.65, 0.55, 0.2), 0.12));
      } },
      couracaFerro: { nome: 'Couraça de ferro', nivel: 'comum', manga: 'metalEsc', f: (a, M, ctx = {}) => {
        const F = !!ctx.F;
        a('x', M.metal, p => sdEllipsoid(p, v(0, 27.0, 0.15), F ? v(4.05, 4.05, 2.88) : v(4.8, 4.25, 3.25)));
        if (F) a('x', M.metal, p => sdEllipsoid(p, v(0, 27.05, 1.25), v(3.3, 1.85, 2.05)));
        a('x', M.metalEsc, p => sdEllipsoid(p, v(0, 22.7, 0), F ? v(2.95, 2.2, 2.28) : v(3.7, 2.25, 2.7)));
        a('x', M.couro, p => sdEllipsoid(p, v(0, 21.8, 0), F ? v(3.15, 0.72, 2.42) : v(3.9, 0.78, 2.82)));
        for (const s of [-1, 1]) a('x', M.metal, p => sdEllipsoid(p, v(s * (F ? 4.5 : 5.2), 29.9, 0), F ? v(2.1, 1.55, 2.2) : v(2.75, 1.92, 2.75)));
        a('x', M.pano, p => sdRoundBox(p, v(0, 16.4, F ? 2.78 : 2.6), v(F ? 1.95 : 2.15, 4.9, 0.18), 0.22));
        a('x', M.pano, p => sdRoundBox(p, v(0, 16.8, F ? -2.72 : -2.55), v(F ? 2.1 : 2.3, 4.5, 0.18), 0.22));
        a('x', M.brilho, p => sdEllipsoid(p, v(0, 27.5, F ? 3.22 : 3.28), v(0.7, 0.9, 0.28)));
      } },
      placasEpicas: { nome: 'Armadura de placas', nivel: 'épico', manga: 'metal', f: (a, M, ctx = {}) => {
        const F = !!ctx.F;
        a('x', M.metal, p => sdEllipsoid(p, v(0, 27.0, 0.2), F ? v(4.2, 4.2, 3.05) : v(5.05, 4.5, 3.45)));
        if (F) a('x', M.metal, p => sdEllipsoid(p, v(0, 27.1, 1.35), v(3.35, 1.9, 2.1)));
        a('x', M.metalEsc, p => sdEllipsoid(p, v(0, 22.5, 0), F ? v(3.15, 2.25, 2.45) : v(4.1, 2.4, 3.0)));
        a('x', M.metal, p => sdEllipsoid(p, v(0, 19.5, 0), F ? v(4.2, 2.15, 2.9) : v(4.05, 2.05, 2.95)));
        for (const s of [-1, 1]) {
          a('x', M.metal, p => sdEllipsoid(p, v(s * (F ? 4.8 : 5.6), 30.3, 0), F ? v(2.55, 1.85, 2.55) : v(3.35, 2.3, 3.25)));
          a('x', M.metalEsc, p => sdEllipsoid(p, v(s * (F ? 5.45 : 6.45), 28.6, 0), F ? v(2.05, 1.25, 2.1) : v(2.6, 1.5, 2.6)));
          a('x', M.metalEsc, p => sdRoundCone(p, v(s * (F ? 5.2 : 6.0), 31.8, 0), v(s * (F ? 6.6 : 7.6), 34.6, -0.4), F ? 0.58 : 0.7, 0.15));
        }
        a('x', M.brilho, p => sdEllipsoid(p, v(0, 27.7, F ? 3.45 : 3.58), v(0.85, 1.05, 0.34)));
      } },
      armaduraColosso: { nome: 'Armadura do Colosso', nivel: 'colossal', manga: 'metalEsc', f: (a, M, ctx = {}) => {
        const F = !!ctx.F;
        a('x', M.metal, p => sdEllipsoid(p, v(0, 26.8, 0.3), F ? v(4.5, 4.45, 3.3) : v(5.35, 4.8, 3.7)));
        if (F) a('x', M.metal, p => sdEllipsoid(p, v(0, 27.0, 1.45), v(3.55, 2.0, 2.25)));
        a('x', M.metalEsc, p => sdEllipsoid(p, v(0, 31.5, 0), F ? v(3.45, 1.55, 3.2) : v(3.85, 1.7, 3.5)));
        a('x', M.metalEsc, p => sdEllipsoid(p, v(0, 22.3, 0), F ? v(3.45, 2.4, 2.75) : v(4.4, 2.6, 3.3)));
        a('x', M.metal, p => sdEllipsoid(p, v(0, 19.4, 0), F ? v(4.35, 2.25, 3.05) : v(4.4, 2.3, 3.2)));
        for (const s of [-1, 1]) {
          a('x', M.metal, p => sdEllipsoid(p, v(s * (F ? 5.4 : 6.4), 30.8, 0), F ? v(3.2, 2.45, 3.15) : v(4.1, 3.0, 3.9)));
          a('x', M.metalEsc, p => sdEllipsoid(p, v(s * (F ? 6.2 : 7.4), 28.4, 0), F ? v(2.55, 1.5, 2.55) : v(3.2, 1.8, 3.2)));
          a('x', M.metalEsc, p => sdRoundCone(p, v(s * (F ? 5.9 : 7.0), 33.0, 0.5), v(s * (F ? 7.8 : 9.1), 36.8, 0.2), F ? 0.78 : 0.95, 0.15));
          a('x', M.metalEsc, p => sdRoundCone(p, v(s * (F ? 6.4 : 7.6), 32.3, -1.6), v(s * (F ? 8.1 : 9.5), 35.2, -3.0), F ? 0.65 : 0.8, 0.12));
        }
        const zCruz = F ? 3.7 : 3.92;
        a('x', M.brilho, caixa(v(0, 23.8, zCruz), v(0, 30.2, zCruz - 0.2), 0.26, 0.2, 0.05, [1, 0, 0]));
        a('x', M.brilho, caixa(v(F ? -2.0 : -2.4, 28.3, zCruz - 0.15), v(F ? 2.0 : 2.4, 28.3, zCruz - 0.15), 0.26, 0.2, 0.05, [0, 1, 0]));
      } },
      mantoMago: { nome: 'Manto de mago', nivel: 'comum', manga: 'pano', f: (a, M, ctx = {}) => {
        const F = !!ctx.F;
        // Túnica arcana ajustada e encorpada (mostra pernas e botas, com abas abertas estilo casaco de mago)
        a('x', M.pano, p => sdEllipsoid(p, v(0, 27.0, 0.15), F ? v(4.5, 4.2, 3.2) : v(4.85, 4.25, 3.3)));
        if (F) a('x', M.pano, p => sdEllipsoid(p, v(0, 27.05, 1.35), v(3.7, 2.05, 2.25)));
        // Faixa/cinto escuro na cintura + fivela brilhante
        a('x', M.panoEsc, p => sdEllipsoid(p, v(0, 22.4, 0), F ? v(3.65, 1.48, 2.75) : v(3.95, 1.45, 2.88)));
        a('x', M.metal, p => sdRoundBox(p, v(0, 22.4, F ? 2.78 : 2.92), v(1.12, 0.76, 0.3), 0.14));
        a('x', M.brilho, p => sdEllipsoid(p, v(0, 22.4, F ? 3.05 : 3.18), v(0.45, 0.45, 0.24)));
        // Abas do casaco abertas na frente (laterais + costas) deixando as pernas/botas visíveis
        a('x', M.pano, caixa(v(0, 21.8, -2.65), v(0, 10.2, -4.4), F ? 4.0 : 4.2, 0.4, 0.24, [0, 0, 1]));
        a('x', M.panoEsc, caixa(v(0, 11.0, -4.3), v(0, 9.8, -4.5), F ? 4.1 : 4.3, 0.44, 0.2, [0, 0, 1]));
        for (const s of [-1, 1]) {
          a('x', M.pano, caixa(v(s * (F ? 3.25 : 3.55), 21.8, 0.45), v(s * (F ? 4.25 : 4.55), 11.4, -0.3), 1.55, 0.38, 0.2, [1, 0, 0]));
          a('x', M.panoEsc, caixa(v(s * (F ? 4.15 : 4.45), 12.1, -0.25), v(s * (F ? 4.35 : 4.65), 11.0, -0.35), 1.6, 0.42, 0.18, [1, 0, 0]));
          // Ombreiras estruturadas de tecido com fecho metálico
          a('x', M.panoEsc, p => sdEllipsoid(p, v(s * (F ? 4.75 : 5.1), 30.2, 0), F ? v(2.05, 1.42, 2.15) : v(2.25, 1.5, 2.35)));
          a('x', M.metal, p => sdEllipsoid(p, v(s * (F ? 4.85 : 5.2), 30.5, 0.9), v(0.6, 0.6, 0.48)));
          a('x', M.brilho, p => sdEllipsoid(p, v(s * (F ? 4.85 : 5.2), 30.5, 1.25), v(0.34, 0.34, 0.26)));
        }
        // Gola/estola estruturada + detalhe arcano no peito
        a('x', M.panoEsc, casca(v(0, 31.2, -0.45), F ? v(4.4, 2.35, 3.9) : v(4.55, 2.4, 4.05), 0.58));
        a('x', M.brilho, p => sdEllipsoid(p, v(0, 27.6, F ? 3.4 : 3.35), v(0.6, 0.9, 0.3)));
        a('x', M.metal, caixa(v(0, 29.8, F ? 3.1 : 3.1), v(0, 23.2, F ? 2.98 : 3.02), 0.24, 0.2, 0.06, [1, 0, 0]));
      } },
      gibaoEpico: { nome: 'Gibão do Caçador Épico', nivel: 'épico', manga: 'couro', f: (a, M, ctx = {}) => {
        const F = !!ctx.F;
        a('x', M.couro, p => sdEllipsoid(p, v(0, 27.0, 0.2), F ? v(4.1, 4.15, 2.95) : v(4.9, 4.35, 3.35)));
        if (F) a('x', M.couro, p => sdEllipsoid(p, v(0, 27.05, 1.32), v(3.32, 1.9, 2.08)));
        a('x', M.panoEsc, p => sdEllipsoid(p, v(0, 22.7, 0), F ? v(2.95, 2.3, 2.3) : v(3.8, 2.35, 2.75)));
        a('x', M.metal, caixa(v(F ? -3.1 : -3.7, 30.2, F ? 2.68 : 2.95), v(F ? 2.5 : 3.0, 22.4, F ? 2.62 : 3.05), 0.42, 0.22, 0.12, [0, 0, 1]));
        for (const s of [-1, 1]) {
          a('x', M.metal, p => sdEllipsoid(p, v(s * (F ? 4.6 : 5.35), 30.1, 0), F ? v(2.15, 1.6, 2.25) : v(2.75, 1.95, 2.7)));
          a('x', M.metalEsc, p => sdRoundCone(p, v(s * (F ? 5.0 : 5.8), 31.3, -0.3), v(s * (F ? 6.4 : 7.4), 33.8, -1.2), 0.52, 0.14));
          a('x', M.brilho, p => sdEllipsoid(p, v(s * (F ? 4.9 : 5.7), 30.3, 1.15), v(0.48, 0.48, 0.48)));
        }
        a('x', M.pano, p => sdRoundBox(p, v(0, 17.6, F ? 2.72 : 2.65), v(F ? 1.65 : 1.9, 3.8, 0.18), 0.2));
        a('x', M.brilho, p => sdRoundBox(p, v(0, 22.4, F ? 2.62 : 3.02), v(0.85, 0.65, 0.24), 0.14));
      } },
      mantoArcano: { nome: 'Manto Arcano Real', nivel: 'épico', semPernas: true, manga: 'pano', f: (a, M, ctx = {}) => {
        const F = !!ctx.F;
        a('x', M.pano, p => sdEllipsoid(p, v(0, 27.0, 0.2), F ? v(4.05, 4.1, 2.9) : v(4.8, 4.25, 3.3)));
        if (F) a('x', M.pano, p => sdEllipsoid(p, v(0, 27.05, 1.3), v(3.3, 1.88, 2.05)));
        a('x', M.panoEsc, p => sdEllipsoid(p, v(0, 22.6, 0), F ? v(3.0, 1.45, 2.38) : v(3.7, 1.45, 2.78)));
        // saia com pregas que abrem até a barra (a ponta do pé aparece embaixo)
        const saia = (p, folga) => { const t = Math.max(0, Math.min(1, (22.6 - p[1]) / 20.6)), z = p[2] - 0.2; return (Math.hypot(p[0], z * 1.08) - (F ? 3.15 : 3.65) - Math.pow(t, 1.25) * 2.75 - folga - 0.42 * t * Math.cos(Math.atan2(p[0], z) * 11)) * 0.8; };
        a('x', M.pano, p => Math.max(saia(p, 0), 2 - p[1], p[1] - 22.8));
        a('x', M.metal, p => Math.max(saia(p, 0.22), 1.8 - p[1], p[1] - 3.3));
        a('x', M.panoEsc, p => Math.max(saia(p, 0.12), 4 - p[1], p[1] - 4.7));
        // Gola alta erguida + ombreiras rúnicas + cristal no peito
        a('x', M.metal, casca(v(0, 32.8, -0.8), F ? v(4.6, 3.6, 4.1) : v(5.05, 3.85, 4.4), 0.72));
        for (const s of [-1, 1]) {
          a('x', M.metal, p => sdEllipsoid(p, v(s * (F ? 4.55 : 5.25), 30.4, 0), F ? v(2.15, 1.55, 2.15) : v(2.65, 1.85, 2.6)));
          a('x', M.brilho, p => sdEllipsoid(p, v(s * (F ? 4.85 : 5.6), 31.1, 0.75), v(0.62, 0.62, 0.62)));
        }
        a('x', M.brilho, p => sdEllipsoid(p, v(0, 27.4, F ? 3.32 : 3.48), v(0.85, 1.25, 0.35)));
        a('x', M.brilho, caixa(v(0, 21.5, F ? 3.55 : 4.02), v(0, 5.5, F ? 6.2 : 6.48), 0.42, 0.24, 0.08, [1, 0, 0]));
      } },
      couracaGuardiaoPro: { nome: 'Couraça do Guardião', nivel: 'comum', manga: 'metal', f: (a, M, ctx = {}) => {
        ITENS.peitoral.couracaFerro.f(a, M, ctx);
        const F = !!ctx.F;
        a('x', M.metal, casca(v(0, 31.6, -0.4), F ? v(4.5, 2.3, 4.0) : v(5.1, 2.5, 4.4), 0.65));
        for (const s of [-1, 1]) {
          a('x', M.metal, p => sdEllipsoid(p, v(s * (F ? 4.9 : 5.7), 30.6, 0), F ? v(2.2, 1.7, 2.3) : v(2.8, 2.0, 2.75)));
          a('x', M.brilho, p => sdEllipsoid(p, v(s * (F ? 5.1 : 6.0), 31.2, 0.9), v(0.55, 0.55, 0.45)));
        }
        a('x', M.brilho, p => sdRoundBox(p, v(0, 27.6, F ? 3.25 : 3.55), v(1.1, 1.5, 0.35), 0.16));
      } },
      gibaoLaminaPro: { nome: 'Gibão do Lâmina', nivel: 'comum', manga: 'couro', f: (a, M, ctx = {}) => {
        ITENS.peitoral.gibao.f(a, M, ctx);
        const F = !!ctx.F;
        const zf = F ? 2.85 : 3.15;
        // Gola alta / lenço envolvente em camadas
        a('x', M.panoEsc, p => sdEllipsoid(p, v(0, 31.7, 0.25), F ? v(4.35, 1.85, 3.95) : v(4.75, 2.0, 4.25)));
        a('x', M.pano, p => sdEllipsoid(p, v(0, 32.4, 0.55), F ? v(3.9, 1.05, 3.55) : v(4.25, 1.15, 3.8)));
        // Duas pontas de cachecol esvoaçantes dinâmicas nas costas (sem capa: com ela, furariam o pano)
        if (!ctx.temCapa) a('x', M.panoEsc, caixa(v(1.4, 31.0, -2.7), v(3.3, 16.0, -6.2), 1.75, 0.34, 0.22, [0, 0, 1]));
        if (!ctx.temCapa) a('x', M.pano, caixa(v(-0.4, 30.8, -2.8), v(0.9, 20.0, -5.2), 1.35, 0.28, 0.18, [0, 0, 1]));
        // Bandoleira cruzada (X) no peito com fivela central brilhante
        a('x', M.couro, caixa(v(-3.2, 30.2, zf), v(2.8, 22.8, zf), 0.58, 0.28, 0.12, [0, 0, 1]));
        a('x', M.couro, caixa(v(3.2, 30.2, zf), v(-2.8, 22.8, zf), 0.52, 0.24, 0.1, [0, 0, 1]));
        a('x', M.brilho, caixa(v(-3.0, 30.0, zf + 0.12), v(2.6, 22.8, zf + 0.12), 0.22, 0.16, 0.08, [0, 0, 1]));
        a('x', M.metal, p => sdRoundBox(p, v(0, 26.6, zf + 0.18), v(0.95, 0.95, 0.28), 0.16));
        a('x', M.brilho, p => sdEllipsoid(p, v(0, 26.6, zf + 0.38), v(0.42, 0.42, 0.25)));
        // Ombreira assimétrica em 2 camadas (esquerda) + placa leve no ombro direito
        const ox = F ? 4.65 : 5.35;
        a('x', M.couro, p => sdEllipsoid(p, v(-ox, 30.3, 0), v(2.25, 1.5, 2.35)));
        a('x', M.metal, p => sdEllipsoid(p, v(-ox - 0.25, 30.85, 0.15), v(1.95, 1.15, 2.05)));
        a('x', M.brilho, p => sdEllipsoid(p, v(-ox - 0.35, 31.1, 1.1), v(0.46, 0.46, 0.35)));
        a('x', M.couro, p => sdEllipsoid(p, v(ox - 0.15, 30.2, 0), v(1.6, 1.05, 1.7)));
        // Cinto com fivela + abas laterais fendidas (casaco curto de assassino/espadachim)
        a('x', M.metal, p => sdRoundBox(p, v(0, 22.5, zf - 0.05), v(1.05, 0.68, 0.26), 0.14));
        for (const s of [-1, 1]) {
          a('x', M.panoEsc, caixa(v(s * (F ? 2.9 : 3.3), 22.3, -0.3), v(s * (F ? 3.8 : 4.2), 14.2, -1.2), 1.45, 0.34, 0.2, [1, 0, 0]));
          a('x', M.couro, caixa(v(s * (F ? 3.2 : 3.6), 21.8, 0.9), v(s * (F ? 3.6 : 4.0), 18.6, 1.2), 0.55, 0.35, 0.16, [1, 0, 0]));
        }
      } },
      gibaoAtiradorPro: { nome: 'Gibão do Atirador', nivel: 'comum', manga: 'couro', f: (a, M, ctx = {}) => {
        ITENS.peitoral.gibao.f(a, M, ctx);
        const F = !!ctx.F;
        a('x', M.pano, p => sdEllipsoid(p, v(0, 30.9, -0.4), F ? v(4.6, 1.8, 3.9) : v(5.2, 1.95, 4.2)));
        a('x', M.panoEsc, caixa(v(-1.8, 30.5, -2.5), v(-3.2, 15.5, -4.8), 2.4, 0.34, 0.22, [0, 0, 1]));
        a('x', M.brilho, p => sdEllipsoid(p, v(F ? 3.8 : 4.4, 30.5, 1.2), v(0.65, 0.65, 0.45)));
        a('x', M.metal, p => sdRoundBox(p, v(0, 22.6, F ? 2.7 : 3.0), v(1.1, 0.72, 0.26), 0.14));
      } },
      mantoTecelaoPro: { nome: 'Casaco do Tecelão', nivel: 'comum', manga: 'pano', f: (a, M, ctx = {}) => {
        ITENS.peitoral.mantoMago.f(a, M, ctx);
        const F = !!ctx.F;
        a('x', M.metal, casca(v(0, 32.2, -0.7), F ? v(4.7, 2.8, 4.1) : v(4.9, 3.0, 4.3), 0.62));
        for (const s of [-1, 1]) {
          a('x', M.brilho, caixa(v(s * (F ? 2.1 : 2.3), 30.4, F ? 2.9 : 3.1), v(s * (F ? 2.2 : 2.4), 17.0, F ? 2.9 : 3.1), 0.48, 0.22, 0.08, [0, 0, 1]));
        }
      } },
    },
    capa: {
      // mantos trocados por gotas de cor: mesma base, cada um com o bordado da sua cidade
      capaBrasa: { nome: 'Manto da Fornalha', nivel: 'cosmético', f: (a, M, ctx = {}) => {
        const { k, z, faixa } = mantoBase(a, ctx, { pano: '#3a2a2c', forro: '#8c2f1c', fecho: '#ffb347', borda: '#6b3a2a' });
        const lar = material('#e2571e', { luz: '#ff8a3c', sombra: '#a8331a' }), ama = material('#ffb52e', { luz: '#ffe07a', sombra: '#e07a1c' });
        for (const [x, topo, r] of [[-3.7, 17.5, 1.05], [-1.9, 21.5, 1.2], [0, 18.2, 1.05], [1.9, 23.0, 1.2], [3.7, 18.6, 1.05]]) a('x', lar, faixa(p => sdRoundCone(p, v(x * k, 11.2, z(11.2) - 0.1), v((x + 0.35) * k, topo, z(topo) - 0.1), r, 0.22)));
        for (const [x, topo] of [[-2.8, 14.0], [-1.0, 15.4], [0.95, 14.2], [2.85, 15.6]]) a('x', ama, faixa(p => sdRoundCone(p, v(x * k, 10.9, z(10.9) - 0.42), v((x + 0.2) * k, topo, z(topo) - 0.42), 0.82, 0.2)));
        for (const [x, y] of [[-2.6, 25.0], [0.4, 26.4], [3.0, 25.6]]) a('x', ama, faixa(p => sdEllipsoid(p, v(x * k, y, z(y) - 0.3), v(0.34, 0.42, 0.24))));
      } },
      capaMare: { nome: 'Manto da Maré', nivel: 'cosmético', f: (a, M, ctx = {}) => {
        const { k, z, faixa } = mantoBase(a, ctx, { pano: '#24507e', forro: '#16304f', fecho: '#eef4ff', borda: '#8fc4e0' });
        const onda = material('#4f9ac4', { luz: '#8fd0ea', sombra: '#2f6f9c' }), espuma = material('#e6f4fa', { luz: '#ffffff', sombra: '#a9cbdc' });
        const crista = (y, i, h) => p => { const t = y + Math.sin((p[0] / k + i) * 1.12) * 0.85; return Math.max(Math.abs(p[1] - t) - h, Math.abs(p[0]) - 4.25 * k, Math.abs(p[2] - z(p[1]) + 0.22) - 0.24) * 0.7; };
        a('x', onda, faixa(crista(13.2, 0, 1.5))); a('x', espuma, faixa(crista(14.9, 0, 0.42)));
        a('x', onda, faixa(crista(19.6, 1.7, 0.85))); a('x', espuma, faixa(crista(20.7, 1.7, 0.36)));
        a('x', espuma, faixa(crista(25.2, 0.6, 0.3)));
      } },
      capaSolaria: { nome: 'Manto do Meio-Dia', nivel: 'cosmético', f: (a, M, ctx = {}) => {
        const { k, z, faixa } = mantoBase(a, ctx, { pano: '#e6d9b8', forro: '#b98a3a', fecho: '#ffd75a', borda: '#cf9f3e' });
        const ouro = material('#dba03a', { tipo: 'metal', luz: '#ffd974', sombra: '#a36d20', brilho: '#fff2a4' }), miolo = material('#f6c445', { luz: '#ffe89a', sombra: '#d08f2a' }), cy = 20.4;
        for (let i = 0; i < 12; i++) { const an = i * Math.PI / 6, l = i % 2 ? 3.35 : 4.0, x = Math.cos(an), y = Math.sin(an); a('x', ouro, faixa(p => sdRoundCone(p, v(x * 2.0 * k, cy + y * 2.0, z(cy + y * 2.0) - 0.2), v(x * l * k, cy + y * l, z(cy + y * l) - 0.2), 0.52, 0.2))); }
        a('x', miolo, faixa(p => sdEllipsoid(p, v(0, cy, z(cy) - 0.25), v(1.95 * k, 1.95, 0.5))));
        a('x', ouro, faixa(caixa(v(-4.0 * k, 12.6, z(12.6) - 0.2), v(4.0 * k, 12.6, z(12.6) - 0.2), 0.32, 0.2, 0.1, [0, 1, 0])));
      } },
      capaVesperia: { nome: 'Manto do Crepúsculo', nivel: 'cosmético', f: (a, M, ctx = {}) => {
        const { k, z, faixa } = mantoBase(a, ctx, { pano: '#4a3070', forro: '#2a1b42', fecho: '#e4ddf6', borda: '#9a8cc0' });
        const prata = material('#dcd6ee', { luz: '#ffffff', sombra: '#9d93bd' }), nevoa = material('#7c56a8', { tipo: 'pano', luz: '#a27fcb', sombra: '#5a3b82' }), cy = 21.2;
        a('x', nevoa, faixa(p => { const t = 14.2 + Math.sin(p[0] / k * 1.15 + 0.6) * 1.1; return Math.max(p[1] - t, 10.6 - p[1], Math.abs(p[0]) - 4.2 * k, Math.abs(p[2] - z(p[1]) + 0.18) - 0.22) * 0.6; }));
        a('x', prata, faixa(p => Math.max(sdEllipsoid(p, v(-0.3 * k, cy, z(cy) - 0.25), v(2.75 * k, 2.75, 0.5)), -sdEllipsoid(p, v(1.05 * k, cy + 0.7, z(cy) - 0.25), v(2.35 * k, 2.35, 2)))));
        for (const [x, y, r] of [[2.7, 25.6, 0.5], [-3.0, 26.0, 0.4], [3.1, 17.6, 0.42], [-2.9, 16.0, 0.46], [0.9, 13.2, 0.36], [1.7, 21.8, 0.5]]) a('x', prata, faixa(p => sdEllipsoid(p, v(x * k, y, z(y) - 0.3), v(r, r * 1.35, 0.25))));
      } },
      // prêmio do andar 15 da Torre do Prisma: vitral com as quatro cores, chumbo dourado e cacos na barra
      capaTorre: { nome: 'Manto do Prisma', nivel: 'cosmético', f: (a, M, ctx = {}) => {
        const { k, z, faixa } = mantoBase(a, ctx, { pano: '#26243a', forro: '#4a3f78', fecho: '#f4f0ff', borda: '#d8a840' });
        const ouro = material('#d8a840', { tipo: 'metal', luz: '#ffe08a', sombra: '#8f6420', brilho: '#fff2a4' });
        const vidro = [['#d8402c', '#ff8a66', '#8f1f18'], ['#f0b52c', '#ffe58c', '#b87a18'], ['#3a86d0', '#9ad6ff', '#1f4f8c'], ['#9a52d0', '#d8a4ff', '#5c2c8c']].map(([c, luz, sombra]) => material(c, { tipo: 'metal', luz, sombra, brilho: '#ffffff' }));
        const cy = 20.6, L = 3.75, A = 7.6, chapa = (p, d, fora, h) => Math.max(d, Math.abs(p[2] - z(p[1]) + fora) - h) * 0.55;
        const losango = (x, y, l, h) => (Math.abs(x) / l + Math.abs(y) / h - 1) * Math.min(l, h) * 0.85;
        a('x', ouro, faixa(p => chapa(p, losango(p[0] / k, p[1] - cy, L + 0.5, A + 0.75), 0.16, 0.2)));
        [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], i) => a('x', vidro[i], faixa(p => { const x = p[0] / k, y = p[1] - cy; return chapa(p, Math.max(losango(x, y, L, A), 0.24 - x * sx, 0.24 - y * sy), 0.34, 0.24); })));
        a('x', material('#ffffff', { luz: '#ffffff', sombra: '#cfd8ff' }), faixa(p => sdEllipsoid(p, v(0, cy, z(cy) - 0.5), v(0.85 * k, 1.15, 0.4))));
        [-3.75, -2.25, 2.25, 3.75].forEach((x, i) => a('x', vidro[[2, 0, 1, 3][i]], faixa(p => chapa(p, losango(p[0] / k - x, p[1] - (Math.abs(x) > 3 ? 13.6 : 11.9), 0.72, 1.9), 0.24, 0.24))));
        for (const [x, y, i] of [[-3.6, 26.6, 3], [3.6, 26.6, 2]]) a('x', vidro[i], faixa(p => chapa(p, losango(p[0] / k - x, p[1] - y, 0.62, 1.3), 0.24, 0.24)));
      } },
      capaNoel: { nome: 'Capa do Papai Noel', nivel: 'cosmético', f: (a, M, ctx = {}) => {
        const F = !!ctx.F, k = F ? 0.88 : 1;
        const verm = material('#c0202c', { tipo: 'pano' }), forro = material('#7d1420', { tipo: 'pano' }), pele = material('#f2eee6', { luz: '#ffffff', sombra: '#b9b6c4' }), ouro = material('#e8bc4a', { tipo: 'metal', brilho: '#fff2a4' });
        a('x', verm, p => sdEllipsoid(p, v(0, 30.6, -0.75), F ? v(4.35, 1.7, 3.7) : v(5.0, 1.85, 4.05)));
        a('x', verm, caixa(v(0, 30.0, -3.4), v(0, 10.4, -5.9), F ? 4.05 : 4.5, 0.3, 0.27, [0, 0, 1]));
        a('x', forro, caixa(v(0, 28.6, -3.0), v(0, 10.6, -5.35), F ? 3.75 : 4.2, 0.16, 0.12, [0, 0, 1]));
        // barra e beiradas de pele branca
        const bolinhas = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => v(i * 1.08 * k, 9.9 + (i & 1 ? 0.12 : -0.12), -5.95));
        a('x', pele, p => {
          if (p[2] > 0) return p[2] + 2; // longe das costas: distância mínima, sem a conta toda
          let d = Math.min(sdRoundCone(p, v(-4.35 * k, 28.4, -3.7), v(-4.6 * k, 10.6, -5.95), 0.62, 0.72), sdRoundCone(p, v(4.35 * k, 28.4, -3.7), v(4.6 * k, 10.6, -5.95), 0.62, 0.72));
          if (p[1] < 14) for (const b of bolinhas) d = Math.min(d, sdEllipsoid(p, b, v(1.0, 1.25, 0.95)));
          return d;
        });
        // gola fofa, fechada na frente por um guizo dourado
        const gola = [[-4.1, 31.7, 1.2], [4.1, 31.7, 1.2], [-4.2, 32.1, -1.4], [4.2, 32.1, -1.4], [-2.4, 32.3, -3.4], [2.4, 32.3, -3.4], [0, 32.4, -4.0], [-2.5, 30.9, 2.9], [2.5, 30.9, 2.9]].map(([x, y, z]) => v(x * k, y, z * k)), rg = F ? v(1.35, 1.15, 1.3) : v(1.55, 1.3, 1.5);
        a('x', pele, p => {
          if (p[1] < 27) return 28.5 - p[1];
          if (p[1] > 36) return p[1] - 34;
          let d = 99; for (const g of gola) d = Math.min(d, sdEllipsoid(p, g, rg));
          return d;
        });
        a('x', ouro, p => sdEllipsoid(p, v(0, 29.9, F ? 3.5 : 3.8), v(0.95, 1.0, 0.85)));
      } },
      capaLonga: { nome: 'Capa longa', nivel: 'comum', f: (a, M, ctx = {}) => {
        const F = !!ctx.F;
        a('x', M.pano, p => sdEllipsoid(p, v(0, 30.6, -0.75), F ? v(4.15, 1.55, 3.55) : v(4.8, 1.7, 3.95)));
        // caimento largo e inclinado para trás (dica [0,0,1] → largura em X, espessura em Z)
        a('x', M.pano, caixa(v(0, 30.0, -3.25), v(0, 11.4, -5.6), F ? 3.85 : 4.25, 0.28, 0.25, [0, 0, 1]));
        a('x', M.panoEsc, caixa(v(0, 12.1, -5.5), v(0, 10.9, -5.7), F ? 3.9 : 4.3, 0.32, 0.22, [0, 0, 1]));
      } },
      capaRasgada: { nome: 'Capa rasgada do Arauto', nivel: 'épico', f: (a, M, ctx = {}) => {
        const F = !!ctx.F;
        a('x', M.pano, p => sdEllipsoid(p, v(0, 30.7, -0.75), F ? v(4.45, 1.75, 3.75) : v(5.05, 1.9, 4.1)));
        a('x', M.pano, caixa(v(0, 30.0, -3.45), v(0, 9.6, -6.1), F ? 4.3 : 4.8, 0.28, 0.28, [0, 0, 1]));
        for (const [x, y] of [[-3.5, 4.5], [-1.1, 2.7], [1.3, 5.1], [3.6, 3.5]]) a('x', M.pano, p => sdRoundCone(p, v(x * (F ? 0.9 : 1), 9.6, -6.1), v(x * (F ? 0.95 : 1.05), y, -6.7), 1.15, 0.24));
        a('x', M.brilho, caixa(v(F ? -3.9 : -4.4, 26.8, -4.1), v(F ? 3.9 : 4.4, 26.8, -4.1), 0.2, 0.16, 0.05, [0, 1, 0]));
      } },
      mantoPele: { nome: 'Manto com gola de pele', nivel: 'épico', f: (a, M, ctx = {}) => {
        const F = !!ctx.F;
        a('x', M.pelo, p => sdEllipsoid(p, v(0, 31.0, -0.55), F ? v(4.95, 2.05, 4.1) : v(5.6, 2.3, 4.5)));
        const k = F ? 0.88 : 1;
        for (const [x, z] of [[-4, 2], [4, 2], [-2.4, -3.5], [2.4, -3.5], [0, -4.1]]) a('x', M.pelo, p => sdEllipsoid(p, v(x * k, 32.0, z * k), F ? v(1.22, 1.15, 1.22) : v(1.4, 1.3, 1.4)));
        a('x', M.pano, caixa(v(0, 30.0, -3.5), v(0, 8.8, -6.2), F ? 4.15 : 4.6, 0.32, 0.3, [0, 0, 1]));
      } },
    },
    botas: {
      botasTecido: { nome: 'Sapatos arcanos', nivel: 'comum', f: (a, M, ctx = {}) => {
        const F = !!ctx.F, px = pernaX(F);
        for (const s of [-1, 1]) {
          a('x', M.pano, botaPerna(s, (p, f, e) => sdRoundCone(p, v(s * px, 1.5 + e, 0.15 + f), v(s * px, 4.9 + e, f), F ? 1.15 : 1.30, F ? 1.08 : 1.22)), true);
          a('x', M.panoEsc, botaPerna(s, (p, f, e) => sdEllipsoid(p, v(s * px, 1.05 + e, 1.45 + f), F ? v(1.08, 0.92, 1.92) : v(1.22, 0.98, 2.08))), true);
          // tornozeleira brilhante arcana (diferencia visualmente de botas de couro e ferro)
          a('x', M.brilho, botaPerna(s, (p, f, e) => sdEllipsoid(p, v(s * px, 4.8 + e, f + 0.3), F ? v(1.26, 0.45, 1.26) : v(1.42, 0.5, 1.42))), true);
        }
      } },
      botasCouro: { nome: 'Botas de couro', nivel: 'comum', f: (a, M, ctx = {}) => {
        const F = !!ctx.F, px = pernaX(F);
        for (const s of [-1, 1]) {
          if (REFINO.ligado) {
            a('x', M.couro, botaPerna(s, (p, f, e) => sdRoundCone(p, v(s * px, 1.6 + e, 0.2 + f), v(s * px, 5.6 + e, f), F ? 1.25 : 1.42, F ? 1.16 : 1.32)), true);
            a('x', M.couro, botaPerna(s, (p, f, e) => sdEllipsoid(p, v(s * px, 1.1 + e, 1.35 + f), F ? v(1.18, 1.0, 1.92) : v(1.32, 1.06, 2.08))), true);
          } else a('x', M.couro, botaPerna(s, (p, f, e) => sdRoundBox(p, v(s * px, 2.35 + e, 0.95 + f), v(1.45, 2.05, 2.45), 0.85)), true);
          a('x', M.couro, botaPerna(s, (p, f, e) => sdEllipsoid(p, v(s * px, 6.4 + e, f), F ? v(1.58, 0.72, 1.56) : v(1.85, 0.8, 1.8))), true);
        }
      } },
      botasFerro: { nome: 'Botas de ferro', nivel: 'comum', f: (a, M, ctx = {}) => {
        const F = !!ctx.F, px = pernaX(F);
        for (const s of [-1, 1]) {
          if (REFINO.ligado) {
            a('x', M.metalEsc, botaPerna(s, (p, f, e) => sdRoundCone(p, v(s * px, 1.6 + e, 0.2 + f), v(s * px, 5.4 + e, f), F ? 1.34 : 1.52, F ? 1.24 : 1.42)), true);
            a('x', M.metalEsc, botaPerna(s, (p, f, e) => sdEllipsoid(p, v(s * px, 1.1 + e, 1.4 + f), F ? v(1.26, 1.04, 1.98) : v(1.42, 1.1, 2.12))), true);
          } else a('x', M.couro, botaPerna(s, (p, f, e) => sdRoundBox(p, v(s * px, 2.4 + e, 0.95 + f), v(1.55, 2.15, 2.5), 0.9)), true);
          a('x', M.metal, botaPerna(s, (p, f, e) => sdEllipsoid(p, v(s * px, 5.9 + e, f), F ? v(1.7, 0.78, 1.68) : v(2.0, 0.85, 1.95))), true);
        }
      } },
      grevasColosso: { nome: 'Grevas do Colosso', nivel: 'colossal', f: (a, M, ctx = {}) => {
        const F = !!ctx.F, px = pernaX(F), kx = F ? 2.05 : 2.3;
        for (const s of [-1, 1]) {
          // sabatons esculpidos separados (sem fundir os dois pés em um bloco quadrado)
          a('x', M.metalEsc, botaPerna(s, (p, f, e) => sdRoundCone(p, v(s * px, 1.6 + e, 0.25 + f), v(s * px, 5.2 + e, f), F ? 1.42 : 1.62, F ? 1.32 : 1.52)), true);
          a('x', M.metalEsc, botaPerna(s, (p, f, e) => sdEllipsoid(p, v(s * px, 1.15 + e, 1.55 + f), F ? v(1.36, 1.12, 2.15) : v(1.52, 1.2, 2.32))), true);
          a('x', M.metal, botaPerna(s, (p, f, e) => sdRoundCone(p, v(s * px, 5 + e, f + 0.2), v(s * kx, 10.6 + e * 0.6, 0.6 + f * 0.5 + e * 0.8), F ? 1.55 : 1.78, F ? 1.32 : 1.52)), true);
          a('x', M.metalEsc, botaPerna(s, (p, f, e) => sdRoundCone(p, v(s * kx, 11.4 + e * 0.6, 1.2 + f * 0.5 + e * 0.8), v(s * (kx + 0.1), 13.4 + e * 0.6, 2.8 + f * 0.5 + e * 0.8), F ? 0.72 : 0.85, 0.15)), true);
        }
      } },
    },
  };
  const ORDEM_ESPACOS = ['botas', 'peitoral', 'capa', 'elmo', 'arma', 'secundaria'];
  const NOME_ESPACO = { botas: 'Botas', peitoral: 'Peitoral', capa: 'Capa', elmo: 'Elmo', arma: 'Arma', secundaria: 'Mão secundária' };

  // kit inicial de cada classe (o visual que ela tem antes de trocar equipamento)
  const KITS = {
    guardiao: { cabelo: { estilo: 'espetado', cor: '#d6b25c' }, equip: { botas: 'botasFerro', peitoral: 'couracaGuardiaoPro', arma: 'espada', secundaria: 'escudo' } },
    lamina:   { cabelo: { estilo: 'curto', cor: '#2a2026' }, equip: { botas: 'botasCouro', peitoral: 'gibaoLaminaPro', elmo: 'capuz', arma: 'adagas', secundaria: 'adagas' } },
    atirador: { cabelo: { estilo: 'rabo', cor: '#8a3c22' }, equip: { botas: 'botasCouro', peitoral: 'gibaoAtiradorPro', capa: 'capaLonga', arma: 'arco', secundaria: 'aljava' } },
    tecelao:  { cabelo: { estilo: 'longo', cor: '#c9c4cf' }, equip: { botas: 'botasTecido', peitoral: 'mantoTecelaoPro', arma: 'cajado', secundaria: 'orbe' } },
    vendedor: { cabelo: { estilo: 'coque', cor: '#bdb8b0' }, equip: { botas: 'botasCouro', peitoral: 'gibao', capa: 'capaLonga' } },
    escultor: { cabelo: { estilo: 'curto', cor: '#6b4a32' }, equip: { botas: 'botasCouro', peitoral: 'gibao', arma: 'cajado', secundaria: 'grimorio' } },
    artesa:   { cabelo: { estilo: 'longo', cor: '#7d3a58' }, equip: { botas: 'botasCouro', peitoral: 'mantoMago', capa: 'mantoPele', elmo: 'coroaAlada' } },
  };
  // Proporções relativas ao molde das peças. A sola fica em y=0.
  //                  perna tronco peito cintura base braço alcance inclinação cabeça
  function perfil(perna, tronco, peito, cintura, base, braco, alcance, inclinacao, cranio) {
    return { perna, tronco, peito, cintura, base, braco, alcance, inclinacao, cranio };
  }
  // Corpo heroico: cabeça menor, ombro e braço fortes. O desenho de cada subclasse sai da classe dela.
  const ANATOMIA = {
    guardiao:      perfil(.93, 1.04, 1.46, 1.18, 1.2, 1.62, 1, .4, .86),
    baluarte:      perfil(.91, 1.05, 1.57, 1.27, 1.29, 1.75, 1.01, .24, .87),
    colosso:       perfil(1, 1.12, 1.72, 1.36, 1.39, 1.94, 1.03, .56, .89),
    vanguarda:     perfil(.98, 1.03, 1.51, 1.1, 1.19, 1.67, .99, 1.6, .84),
    destruidor:    perfil(.94, 1.07, 1.68, 1.18, 1.28, 1.95, 1.1, 2.56, .85),
    lamina:        perfil(.98, 1, 1.24, .98, 1.05, 1.28, 1.02, 1.4, .86),
    duelista:      perfil(1.04, 1.02, 1.29, .96, 1.04, 1.35, 1.02, .36, .85),
    mestreLaminas: perfil(1.08, 1.05, 1.38, .97, 1.09, 1.52, 1.07, .6, .86),
    sombra:        perfil(.94, .98, 1.18, .94, 1.11, 1.23, 1.06, 2.52, .85),
    ceifadora:     perfil(1.1, 1.06, 1.19, .92, 1, 1.26, 1.16, 2.76, .84),
    atirador:      perfil(1, 1, 1.26, 1.04, 1.09, 1.28, 1.03, .6, .87),
    cacador:       perfil(.97, 1.02, 1.34, 1.11, 1.17, 1.36, 1, 1.24, .88),
    guardiaoCaca:  perfil(.99, 1.06, 1.47, 1.17, 1.25, 1.53, 1.05, 1.64, .89),
    batedor:       perfil(1.04, 1.01, 1.2, .99, 1.02, 1.26, 1.07, .12, .86),
    olhoFalcao:    perfil(1.08, 1.04, 1.29, .99, 1.02, 1.32, 1.1, -.28, .85),
    tecelao:       perfil(.99, 1.04, 1.22, 1.06, 1.09, 1.16, 1.04, .1, .89),
    clerigo:       perfil(.96, 1.03, 1.22, 1.07, 1.06, 1.15, .98, -.22, .9),
    sumoArcanista: perfil(1.05, 1.09, 1.31, 1.05, 1.09, 1.16, 1.01, -.54, .9),
    invocador:     perfil(.98, 1.07, 1.07, .92, .94, 1.05, 1.09, 1.54, .87),
    arquimago:     perfil(1.07, 1.09, 1.06, .89, .93, 1.05, 1.16, 1.86, .85),
  };
  // Mulher: ombro mais estreito, cintura marcada, quadril e pernas longas; atlética, sem virar o corpo do homem encolhido.
  const ANATOMIA_F = {
    guardiao:      perfil(.99, 1, 1.27, .98, 1.17, 1.26, .99, .4, .86),
    baluarte:      perfil(.97, 1.01, 1.37, 1.05, 1.25, 1.36, 1, .24, .87),
    colosso:       perfil(1.07, 1.07, 1.5, 1.13, 1.35, 1.51, 1.02, .56, .89),
    vanguarda:     perfil(1.04, .99, 1.31, .91, 1.16, 1.3, .98, 1.6, .84),
    destruidor:    perfil(1, 1.03, 1.47, .98, 1.25, 1.51, 1.09, 2.56, .85),
    lamina:        perfil(1.04, .97, 1.11, .86, 1.1, 1.06, 1, 1.2, .86),
    duelista:      perfil(1.11, .99, 1.16, .85, 1.09, 1.12, 1, .16, .85),
    mestreLaminas: perfil(1.14, 1.02, 1.24, .85, 1.14, 1.26, 1.05, .4, .86),
    sombra:        perfil(1, .95, 1.05, .82, 1.16, 1.02, 1.04, 2.32, .85),
    ceifadora:     perfil(1.16, 1.03, 1.07, .8, 1.04, 1.04, 1.14, 2.56, .84),
    atirador:      perfil(1.05, .98, 1.13, .9, 1.12, 1.08, 1.02, .6, .87),
    cacador:       perfil(1.02, 1, 1.21, .96, 1.21, 1.14, .99, 1.24, .88),
    guardiaoCaca:  perfil(1.04, 1.04, 1.32, 1.01, 1.29, 1.29, 1.04, 1.64, .89),
    batedor:       perfil(1.09, .99, 1.08, .86, 1.05, 1.07, 1.06, .12, .86),
    olhoFalcao:    perfil(1.14, 1.02, 1.16, .85, 1.04, 1.12, 1.09, -.28, .85),
    tecelao:       perfil(1.05, 1, 1.09, .9, 1.12, 1.02, 1.02, .1, .89),
    clerigo:       perfil(1.02, .99, 1.09, .91, 1.09, 1.01, .97, -.22, .9),
    sumoArcanista: perfil(1.11, 1.05, 1.17, .89, 1.12, 1.02, .99, -.54, .9),
    invocador:     perfil(1.04, 1.03, .96, .78, .97, .93, 1.07, 1.54, .87),
    arquimago:     perfil(1.13, 1.05, .95, .76, .95, .92, 1.14, 1.86, .85),
  };

  // Os volumes 3D são campos de distância. Convertemos a amostra para o
  // molde original da região antes de avaliar a superfície e a iluminação.
  function ajustarAnatomia(S, a, F, arma, membros) {
    if (atacando()) a = { ...a, inclinacao: a.inclinacao + (POSE === 'armar' ? -0.9 : 1.6) }; // o tronco acompanha o golpe
    const giro = giroDaArma(arma);
    const sy = REFINO.ligado ? (F ? 1.04 : 1.08) : 1;
    const kh = (REFINO.ligado ? (F ? .82 : .84) : 1) * a.cranio;
    const quadril = 19 * a.perna;
    const pescoco = quadril + 13.4 * a.tronco;
    const altura = y => y < 19 ? y * a.perna : quadril + (y - 19) * a.tronco;
    const avancar = y => a.inclinacao * Math.min(1, Math.max(0, (y - 19) / 13.4));
    const interp = (x,y,t) => x + (y-x) * Math.min(1,Math.max(0,t));
    const ombro = 1 + (a.peito - 1) * .92;
    const palma = 1 + (a.braco - 1) * .58;
    const abertura = 1 + (ombro - 1) * .78;
    // B.parada é a mão sem o balanço do andar: é onde as armas foram desenhadas
    const maoNova = B => [
      B.mao[0] * abertura,
      altura(B.ombro[1]) + (B.mao[1] - B.ombro[1]) * a.alcance,
      B.mao[2] + avancar(B.ombro[1]) + (a.braco - 1) * 1.2,
    ];
    // Translada cada objeto rígido pelo ponto de empunhadura.
    function presa(B, tamanho, gira = 0) {
      const origem = B.parada || B.mao, alvo = maoNova(B);
      // Evita que hastes longas atravessem o piso em poses baixas.
      const k = Math.min(tamanho, alvo[1] / origem[1]);
      if (gira) {
        const c = Math.cos(gira), n = Math.sin(gira);
        return p => { const y = (p[1]/sy-alvo[1])/k, z = (p[2]-alvo[2])/k; return [origem[0]+(p[0]-alvo[0])/k, origem[1]+y*c-z*n, origem[2]+z*c+y*n]; };
      }
      return p => [origem[0]+(p[0]-alvo[0])/k, origem[1]+(p[1]/sy-alvo[1])/k, origem[2]+(p[2]-alvo[2])/k];
    }
    const [D,E] = membros;
    const escalaArma = 1 + (palma - 1) * .32;
    const direita = presa(D, escalaArma, giro), esquerda = presa(E, escalaArma, giro);
    const armaLocal = arma?.pose === 'adagas' ? p => p[0]<0 ? direita(p) : esquerda(p)
      : arma?.poseE === 'arco' ? esquerda : direita;
    const secundaria = presa(E, 1 + (a.peito-1)*.33);
    const cabeca = p => [p[0]/kh, 32.4+(p[1]/sy-pescoco)/kh, .3+(p[2]-a.inclinacao-.3)/kh];
    const tronco = p => {
      const y0 = p[1]/sy;
      const y = y0 < quadril ? y0/a.perna : 19+(y0-quadril)/a.tronco;
      const yc = F ? 23.2 : 22, largura = y < yc ? interp(a.base,a.cintura,(y-17)/(yc-17)) : interp(a.cintura,a.peito,(y-yc)/(29-yc));
      return [p[0]/largura, y, (p[2]-avancar(y))/(1+(largura-1)*.69)];
    };
    const flexao = Math.max(0,a.inclinacao-.8)*.94;
    const inferior = p => {
      const y = p[1]/(sy*a.perna);
      const joelho = Math.max(0,Math.min((y-4)/7,(19-y)/8));
      return [p[0]/(a.base+flexao*.045*joelho),y,(p[2]-flexao*joelho)/(1+(a.base-1)*.69)];
    };
    const seguro = Math.min(1,a.perna,a.tronco,a.cintura,a.base,a.peito);
    for (const s of S) {
      const f = s.f;
      const mapa = s.cabeca ? cabeca : s.slot === 'arma' ? armaLocal
        : s.slot === 'secundaria' && s.modelo !== 'aljava' ? secundaria
        : s.fixo || s.slot === 'botas' ? inferior : tronco;
      const escala = s.cabeca ? kh : seguro;
      // coxa e panturrilha com volume; o tornozelo continua fino
      const perna_ = mapa === inferior && s.slot !== 'arma' ? (F ? .34 : .42) * a.base : 0;
      s.f = perna_ ? p => { const y = p[1]/(sy*a.perna); return f(mapa(p))*escala - perna_*Math.max(0, 1-Math.abs(y-16)/6, .75-Math.abs(y-8.6)/4); } : p => f(mapa(p))*escala;
    }
    // Ombros e cotovelos são articulações, sem distorcer a arma ao inclinar o corpo.
    for (const B of membros) {
      const m = maoNova(B);
      const ponto = (p,w) => [p[0]*w, (altura(B.ombro[1])+(p[1]-B.ombro[1])*a.alcance)*sy,
        p[2]+avancar(B.ombro[1])+(a.braco-1)*1.2*(p===B.ombro?0:1)];
      const o = ponto(B.ombro,ombro), e = ponto(B.cotovelo,(ombro+abertura)/2), u = ponto(B.pulso,abertura);
      m[1]*=sy;
      const raio = mul(F ? v(1.12,1.22,1.12) : v(1.32,1.4,1.32),palma);
      const b = a.braco, no = (i,j,t) => add(i, mul(sub(j,i),t)), lado = Math.sign(B.ombro[0]) || 1;
      // braço: deltoide, bíceps e antebraço que afina até o pulso, numa superfície só
      const delt = add(o,[lado*.18*b,-.35,0]), bic = add(no(o,e,.52),[0,0,.22*b]), ante = add(no(e,u,.3),[lado*.12*b,0,0]);
      const rD = (F?1.2:1.52)*b, rB = (F?.94:1.2)*b, rA = (F?.9:1.14)*b;
      S.push({ grupo:'x', mat:B.manga, f:p=>smin(smin(sdRoundCone(p,o,e,(F?.98:1.16)*b,(F?.8:.94)*b), sdEllipsoid(p,delt,[rD,rD*1.12,rD*1.02]),.9), sdEllipsoid(p,bic,[rB,rB*1.45,rB*1.06]),.8) },
        { grupo:'x', mat:B.pele, f:p=>smin(sdRoundCone(p,e,u,(F?.8:.94)*b,(F?.7:.84)*palma), sdEllipsoid(p,ante,[rA,rA*1.5,rA]),.8) },
        { grupo:'x', mat:B.pele, f:p=>smin(sdEllipsoid(p,m,mul(raio,.94)), sdRoundCone(p,add(m,[-lado*.5*palma,.5,.7*palma]),add(m,[-lado*.7*palma,-.7*palma,1.25*palma]),.46*palma,.36*palma),.5) });
      // braçadeira no tom da roupa: quebra o antebraço nu
      if (B.bracal) { const i = no(e,u,.34), j = no(e,u,.92), k = (F?.98:1.2)*b, l = (F?.86:1.02)*palma;
        S.push({ grupo:'x', mat:B.bracal, f:p=>sdRoundCone(p,i,j,k,l) }, { grupo:'x', mat:B.bracalBorda, f:p=>sdRoundCone(p,i,no(i,j,.12),k*1.1,k*1.1) }, { grupo:'x', mat:B.bracalBorda, f:p=>sdRoundCone(p,no(i,j,.9),j,l*1.12,l*1.12) }); }
    }
    // corpo um pouco maior no todo, para a cabeça menor não encolher o personagem
    const G = 1 + (1 - a.cranio) * .42;
    for (const s of S) { const g = s.f; s.f = p => g([p[0]/G,p[1]/G,p[2]/G])*G; }
    S.raio = atacando() ? 30 : 21;
    S.alto = 64;
  }

  // visual de um personagem: classe + cor principal (pode ser 'neutro')
  // aparencia: { sexo: 'm' | 'f', pele: '#hex', cabelo: { estilo, cor }, equip: { espaco: { id, cor } } } (opcional)
  function visualDaClasse(classe, cor, aparencia) {
    const k = KITS[classe] || KITS.guardiao, ap = aparencia || {};
    const equip = Object.fromEntries(Object.entries(k.equip).map(([esp, id]) => [esp, { id, cor }]));
    if (ap.arma && ITENS.arma[ap.arma.id]) equip.arma = { id: ap.arma.id, cor: ap.arma.cor || cor, rar: ap.arma.rar || '', apr: ap.arma.apr || 0, runa: ap.arma.runa };
    if (ap.equip) {
      for (const [esp, v] of Object.entries(ap.equip)) {
        // a segunda adaga fica na mão secundária, mas o desenho dela está em ITENS.arma
        const existe = v && (ITENS[esp]?.[v.id] || (esp === 'secundaria' && ITENS.arma[v.id]?.pose === 'adagas'));
        if (existe) equip[esp] = { id: v.id, cor: v.cor || cor, rar: v.rar || '', apr: v.apr || 0, runa: v.runa };
      }
    }
    // Também remove o capuz do kit inicial, sem mudar os itens do personagem.
    if (ap.ocultarElmo) delete equip.elmo;
    if (equip.arma && ITENS.arma[equip.arma.id]?.duasMaos) delete equip.secundaria;
    return { classe, cabelo: ap.cabelo || k.cabelo, sexo: ap.sexo || 'm', pele: ap.pele, equip, subclasse: ap.subclasse || null, corSub: cor || 'neutro', raridadeTopo: ap.raridadeTopo || null };
  }

  // Pano solto (cachecol, pele): topo e barra (y, z), centro, meia largura, curva em volta do corpo e recorte da barra.
  const panoSolto = ({ y0, y1, z0, z1, cx = [0, 0], w, abraca = 0.05, esp = 0.34, barra = () => 0, onda = 0.35 }) => p => {
    const t = Math.max(0, Math.min(1, (y0 - p[1]) / (y0 - y1))), x = p[0] - (cx[0] + (cx[1] - cx[0]) * t), L = w.length - 1, i = Math.min(L - 1, Math.floor(t * L));
    const zc = z0 + (z1 - z0) * Math.pow(t, 1.15) + abraca * x * x + onda * t * Math.sin(x * 1.25 + t * 3);
    return Math.max(Math.abs(p[2] - zc) - esp, Math.abs(x) - w[i] - (w[i + 1] - w[i]) * (t * L - i), p[1] - y0, y1 + barra(x) - p[1]) * 0.62;
  };
  // Lâmina curva: disco menos disco, no plano das costas.
  const lua = (cx, cy, z, R, dx, dy, r, e) => p => Math.max(Math.hypot(p[0] - cx, p[1] - cy) - R, r - Math.hypot(p[0] - cx - dx, p[1] - cy - dy), Math.abs(p[2] - z) - e) * 0.8;
  // Nada aqui pode tampar a capa equipada: com capa, o que cai nas costas encolhe ou some (temCapa).
  function marcasDaSubclasse(subclasse, add_, F, temCapa) {
    const k=subclasse;
    const g=material('#efb24e');
    const steel=material('#8ebed9');
    const dark=material('#242039');
    const fire=emissivo('#ff6732');
    const ice=emissivo('#79f4ff');
    const pur=emissivo('#be79ff');
    const jade=material('#3c996c');
    const light=emissivo('#ffdf8b');
    const red=material('#bd233b');
    const bone=material('#ffe3af');
    const marfim=material('#e9e2d0',{tipo:'metal',brilho:'#ffffff'});
    const scar=material('#982424',{luz:'#b8342d',linha:'#61182c'});
    const vio=material('#57358f');
    const rod=(m,a,b,r,t=r)=>add_('x',m,p=>sdRoundCone(p,a,b,r,t));
    const box=(m,x,y,z,w,h,d)=>add_('x',m,p=>sdRoundBox(p,v(x,y,z),v(w,h,d),.12));
    const gem=(m,x,y,z,r)=>add_('x',m,p=>sdEllipsoid(p,v(x,y,z),v(r,r*1.35,r)));
    function halo(m,x,y,z,r,th=.34) {add_('x',m,p=>Math.hypot(Math.hypot(p[0]-x,p[1]-y)-r,p[2]-z)-th)}
    function disk(m,x,y,z,r) {add_('x',m,p=>sdEllipsoid(p,v(x,y,z),v(r,r,.34)))}
    // Rosto e chifres seguem o mesmo encaixe do cabelo e do elmo.
    CABECA=true;
    for (const s of [-1,1]) {
      const P=(x,y,z)=>v(s*x,y,z);
      switch(k) {
      case 'vanguarda':
      case 'destruidor':
        if (s===1) {
          rod(scar,v(3.1,38.5,4.15),v(1.1,34.6,4.85),.32,.17);
          rod(scar,v(2.7,35.1,4.32),v(1.45,35.65,4.94),.15);
          rod(scar,v(2.15,37,4.98),v(3,38.7,4.22),.22);
        }
        if (k==='destruidor') {
          rod(dark,P(4,39,0),P(9.4,41,1),2,1.3);
          rod(bone,P(9.4,41,1),P(10.3,45,1.8),1.36,.85);
          rod(bone,P(10.3,45,1.8),P(8,48,2),.9,.06);
          rod(fire,P(7.6,40.4,.65),P(8,40.6,.7),1.62,1.58)}
        break;
      case 'baluarte':
      case 'colosso':
        // Templário: tiara de aço claro. Paladino: diadema de ouro com pontas baixas e luz
        rod(k==='colosso'?g:marfim,P(.1,38.7,5),P(5.1,39.5,2.2),.55,.72);
        rod(g,P(5.1,39.5,2.2),P(6,39.6,-1.4),.62,.4);
        if (k==='colosso') {rod(g,P(1.9,39.4,4.9),P(2.2,41.9,4.7),.62,.16);
          rod(g,P(4.3,39.7,3.2),P(4.9,41.6,3.1),.6,.14);
          rod(light,P(3.1,39.9,4.35),P(3.1,40.5,4.35),.42)}
        break;
      case 'duelista':
      case 'mestreLaminas':
        // Bandana escarlate de duelista com broche dourado e fitas longas esvoaçantes
        rod(red,P(0,39.1,5.45),P(5.65,39.0,1.9),.82,.92);
        rod(g,P(0,39.55,5.55),P(4.8,39.4,2.6),.24,.22);
        gem(g,s*4.5,39.0,3.55,.52);
        if (s===-1) {
          rod(red,P(5.5,39.0,1.0),P(9.2,34.2,-7.2),.95,.32);
          rod(red,P(5.5,39.0,1.0),P(10.2,39.5,-6.2),.9,.26);
          rod(g,P(5.5,39.0,1.0),P(8.6,35.6,-5.8),.28,.14);
        }
        break;
      case 'sombra':
      case 'ceifadora':
        // Máscara ninja sombria com filetes violetas luminosos e brilho sutil nos olhos
        rod(dark,P(.05,34.0,5.25),P(3.85,34.9,3.2),1.75,1.25);
        rod(dark,P(.05,32.7,4.9),P(3.4,33.3,3.1),1.25,.95);
        rod(vio,P(0,35.55,5.55),P(3.65,35.85,4.1),.28);
        rod(pur,P(1.85,36.8,5.35),P(3.15,37.2,4.55),.22,.08);
        rod(k==='ceifadora'?bone:pur,P(1.95,34.6,5.45),P(.42,32.9,6.48),.28,.12);
        break;
      case 'batedor':
      case 'olhoFalcao':
        // Visor tático de precisão com faixa aerodinâmica e plumas metálicas
        rod(dark,P(2,36.65,5.4),P(5.5,37.1,0.1),.55);
        rod(g,P(2.2,37.2,5.3),P(5.2,37.5,0.6),.22,.16);
        disk(dark,s*2.04,36.6,5.18,1.94);
        disk(material('#14869f'),s*2.04,36.6,5.56,1.59);
        halo(g,s*2.04,36.6,5.67,1.63,.24);
        rod(ice,P(1.5,37.52,5.86),P(2.46,37.03,5.95),.22);
        break;
      case 'cacador':
      case 'guardiaoCaca':
        // Marcas tribais jade + galhada de cervo/osso imponente com brilho natural
        rod(jade,P(1.2,35.4,4.8),P(3.8,35.1,3.5),.36);
        rod(jade,P(1.5,34.4,4.6),P(3.3,34.0,3.4),.26);
        rod(bone,P(3.8,39.6,0.2),P(7.8,44.6,-1.2),1.22,.22);
        rod(jade,P(5.2,41.4,-0.2),P(7.4,43.8,-1.0),.32,.08);
        if (k==='guardiaoCaca') {
          rod(bone,P(6.8,43.4,-1.0),P(11.6,45.8,-2.2),.88,.48);
          rod(bone,P(11.6,45.8,-2.2),P(12.8,50.4,-2.4),.62,.06);
          rod(bone,P(9.2,44.4,-1.6),P(8.2,49.2,-1.0),.62,.06);
          gem(jade,s*7.4,44.2,-1.1,.52);
          gem(jade,s*11.6,46.0,-2.1,.45);
        }
        break;
      }
    }
    if (['batedor','olhoFalcao'].includes(k))box(g,0,36.6,5.4,.6,.24,.28);
    if (k==='olhoFalcao') {halo(ice,2.04,36.6,6,1.08,.1);
      box(ice,2.04,36.6,6,.14,.14,.15)}
    if (['baluarte','colosso'].includes(k)) {gem(light,0,39.1,5.7,k==='colosso'?.86:.68);
      if (k==='colosso')rod(g,v(0,39.8,5.2),v(0,43.1,4.9),.78,.18)}
    CABECA=false;
    // Acessórios do tronco e auréolas dorsais.
    for (const s of [-1,1]) {
      const P=(x,y,z)=>v(s*x,y,z);
      const torre=['baluarte','colosso'].includes(k);
      if(torre||(['vanguarda','destruidor'].includes(k)&&s===-1)){
        const x=F?4.52:5.28,w=F?2.38:2.85,z=F?2.5:2.98;
        const calota=(m,y,h,raio,base)=>add_('x',m,p=>Math.max(base-p[1],sdEllipsoid(p,P(x,y,0),v(w*raio,h,z*raio))));
        calota(dark,29.44,1.68,1,28.35);
        calota(torre?g:steel,29.94,1.74,1.04,29.14);
        calota(torre?marfim:red,30.25,2.03,1,29.78);
        disk(torre?g:dark,x*s,30.12,z,.84);
        gem(torre?light:fire,x*s,30.15,z+.15,.46);
        if(k==='destruidor')for(let j=0;j<2;j++)rod(fire,P(x+1.4,30.5,-j),P(x+3.5+j,33.8-j*2,-j),.72,.06);
      }
      // Templário & Paladino: tabardo claro do cinto para baixo, com o prisma de luz, barra azul e livro no cinto
      if (torre&&s===1) {
        const pal=k==='colosso', q=F?.86:1, pano=material('#ece3cf',{tipo:'pano'}), azul=material('#2f5f9e',{tipo:'pano'}), couro=material('#6b3f25',{tipo:'couro'}), z0=F?3.3:3.75, y1=pal?6.5:9;
        if (pal) add_('x',azul,panoSolto({y0:21.6,y1:y1-1.6,z0:z0-.5,z1:4.7,w:[2.9*q,3.5*q,3.9*q],abraca:-.07,onda:.15,barra:x=>-Math.abs(x)*.42}));
        add_('x',pano,panoSolto({y0:22,y1,z0,z1:5.3,w:[2.3*q,2.7*q,3*q],abraca:-.07,onda:.15,barra:x=>-Math.abs(x)*.5}));
        add_('x',pal?g:azul,panoSolto({y0:y1+2.4,y1:y1+1.1,z0:5.15,z1:5.35,w:[2.95*q,3*q],abraca:-.07,onda:.15,esp:.42,barra:x=>-Math.abs(x)*.5}));
        // prisma com quatro raios, na altura da coxa
        for (const [a,b] of [[0,2.3],[0,-2.3],[1.5,0],[-1.5,0]]) rod(g,v(0,15.6,z0+1.25),v(a*q,15.6+b,z0+1.2),.46,.2);
        gem(light,0,15.6,z0+1.55,.62);
        // sem capa, o tabardo também cai nas costas
        if (!temCapa) {
          const zc=F?-3.75:-4.25, yc=pal?8.5:11;
          if (pal) add_('x',azul,panoSolto({y0:21.4,y1:yc-1.5,z0:zc+.4,z1:-5.2,w:[2.7*q,3.3*q,3.6*q],abraca:.07,onda:-.15,barra:x=>-Math.abs(x)*.42}));
          add_('x',pano,panoSolto({y0:21.8,y1:yc,z0:zc,z1:-5.8,w:[2.1*q,2.5*q,2.8*q],abraca:.07,onda:-.15,barra:x=>-Math.abs(x)*.5}));
          add_('x',pal?g:azul,panoSolto({y0:yc+2.3,y1:yc+1.1,z0:-5.65,z1:-5.85,w:[2.75*q,2.8*q],abraca:.07,onda:-.15,esp:.42,barra:x=>-Math.abs(x)*.5}));
          for (const [a,b] of [[0,2.1],[0,-2.1],[1.4,0],[-1.4,0]]) rod(g,v(0,16.4,zc-1.35),v(a*q,16.4+b,zc-1.3),.44,.2);
        }
        // cinto com fivela de luz e livro preso do lado
        for (const d of [-1,1]) rod(couro,v(0,22.3,F?2.95:3.35),v(d*(F?3.6:4.2),22.1,.3),.74,.68);
        gem(g,0,22.3,F?3.45:3.85,.74); gem(light,0,22.3,F?3.95:4.35,.36);
        box(couro,F?4.1:4.9,18.9,1.3,.75,1.75,1.45); box(pano,F?4.25:5.05,18.9,1.45,.6,1.5,1.3); box(g,F?4.75:5.6,18.9,1.3,.2,.5,.5);
      }
      // Paladino: medalhão redondo em pé em cada ombro, com aro de ouro e o prisma de luz
      if (k==='colosso') {const x=F?5.1:6; add_('x',marfim,p=>sdEllipsoid(p,v(s*x,32.7,-1.2),v(1.75,1.85,.55))); halo(g,s*x,32.7,-1.2,1.8,.36); for (const [z,m] of [[-.55,1],[-1.85,-1]]) gem(light,s*x,32.7,z,.5);}
      // Duelista & Mestre das Lâminas: ombreira de esgrima, meia-capa assimétrica e faixa escarlate
      if (k==='duelista'||k==='mestreLaminas') {
        if (s===-1) {
          const x=F?4.6:5.3, w=F?2.35:2.75, z=F?2.45:2.85;
          const calota=(m,y,h,raio,base)=>add_('x',m,p=>Math.max(base-p[1],sdEllipsoid(p,P(x,y,0),v(w*raio,h,z*raio))));
          calota(steel,29.9,1.72,1.04,29.0);
          calota(g,30.35,1.88,0.98,29.85);
          gem(red,x*s,30.2,z+.12,.52);
        }
        // Faixa de cintura escarlate + fivela dourada
        rod(red,P(0.2,22.4,F?2.95:3.25),P(F?3.6:4.1,22.1,0.2),.72,.68);
        if (s===1) {
          gem(g,0,22.4,F?3.4:3.7,.55);
          rod(red,P(3.3,22.0,-0.4),P(4.8,15.2,-2.4),.68,.24);
        }
      }
      // Cachecol escarlate: uma ponta curta no Duelista, duas compridas no Mestre das Lâminas
      if ((k==='duelista'||k==='mestreLaminas')&&s===1) {
        const m=k==='mestreLaminas', r=material('#c02a3e',{tipo:'pano'}), r2=material('#8e1c30',{tipo:'pano'});
        add_('x',r,p=>{const q=Math.hypot(p[0],(p[2]+.2)*1.12);return Math.hypot(q-(F?3.3:3.8),(p[1]-31.4-.22*p[2])*.8)-(m?1.25:1.05);});
        gem(g,-3.4,31.2,2.7,.72);
        if (temCapa) {
          // a ponta voa para o lado, por cima do ombro, e deixa a capa livre
          add_('x',r,panoSolto({y0:32,y1:m?20.5:24,z0:-3.6,z1:-8.6,cx:[-3,m?-9.6:-7.6],w:[1.1,1.5,1.4],abraca:0,onda:.8,barra:x=>x*.9}));
          if (m) add_('x',r2,panoSolto({y0:32,y1:24.5,z0:-3.8,z1:-8,cx:[-2.6,-8.8],w:[1,1.2,1],abraca:0,onda:.8,barra:x=>x*.9}));
        } else {
          add_('x',r,panoSolto({y0:32,y1:m?7.5:17,z0:-4.7,z1:m?-12.2:-9,cx:[-1.6,m?-6.4:-4.6],w:[1.3,1.9,m?2.3:1.9,m?1.9:1.6],abraca:0,onda:1.1,barra:x=>x*.9}));
          if (m) {
            add_('x',r2,panoSolto({y0:32,y1:13,z0:-4.6,z1:-10.8,cx:[-.6,1.2],w:[1.2,1.7,2,1.6],abraca:0,onda:1,barra:x=>-x*.8}));
            add_('x',g,panoSolto({y0:10.2,y1:9.2,z0:-11.5,z1:-11.8,cx:[-5.9,-6.1],w:[2.1,2.1],abraca:0,onda:0,esp:.9}));
          }
        }
      }
      // Atirador de Elite & Olho de Falcão: ombreira tática, poncho assimétrico, bandoleira de energia e asas de falcão (Nv 50)
      if (k==='batedor'||k==='olhoFalcao') {
        const falc = k==='olhoFalcao';
        if (s===-1) {
          const x=F?4.6:5.3, w=F?2.35:2.75, z=F?2.45:2.85;
          const calota=(m,y,h,raio,base)=>add_('x',m,p=>Math.max(base-p[1],sdEllipsoid(p,P(x,y,0),v(w*raio,h,z*raio))));
          calota(dark,29.7,1.65,1.02,28.8);
          calota(steel,30.15,1.72,1.04,29.35);
          calota(g,30.45,1.82,0.92,30.0);
          gem(ice,x*s,30.25,z+.14,.52);
          // Poncho curto de franco-atirador, só quando não há capa
          if (!temCapa) {
            add_('x',material('#27324a',{tipo:'pano'}),panoSolto({y0:30.6,y1:falc?13:16,z0:-3.3,z1:-5.6,cx:[-.6,-1.2],w:[3.6,4,4.4],abraca:.06}));
            add_('x',g,panoSolto({y0:falc?14.3:17.3,y1:falc?13:16,z0:-5.4,z1:-5.7,cx:[-1.15,-1.2],w:[4.35,4.4],abraca:.06,esp:.5}));
          }
          // Bandoleira diagonal com cartuchos luminosos no peito
          const zf = F ? 3.05 : 3.35;
          add_('x',dark,caixa(v(-3.4,30.0,zf),v(2.9,22.5,zf),0.62,0.28,0.12,[0,0,1]));
          for (let j=0;j<3;j++) {
            const t = 0.22 + j * 0.28;
            gem(ice, -3.4 + 6.3 * t, 30.0 - 7.5 * t, zf + 0.25, .42);
          }
        }
        // Atirador de Elite: três penas de falcão presas à ombreira (o Olho de Falcão tem o falcão inteiro)
        if (!falc&&s===-1) for (let j=0;j<3;j++) add_('x',material(['#d8bd8a','#a47a48','#7a5434'][j],{tipo:'pano'}),p=>sdRoundCone(p,P((F?5.4:6.2)+j*.35,31-j*.3,-.6-j*.7),P((F?6.6:7.5)+j*.4,26.8-j*.4,-1.6-j*.8),.62,.28));
        if (falc&&s===1) {
          const X=F?5.9:6.6, K=1.18, O=[X,32,0], p1=material('#8a5a34',{tipo:'pano'}), p2=material('#5a3a26',{tipo:'pano'}), cr=material('#e8d8b8',{tipo:'pano'});
          const ad=(m,f)=>add_('x',m,p=>f([O[0]+(p[0]-O[0])/K,O[1]+(p[1]-O[1])/K,O[2]+(p[2]-O[2])/K])*K), bola=(m,c,r)=>ad(m,p=>sdEllipsoid(p,c,r));
          bola(cr,v(X,35.6,.5),v(1.75,2.7,1.8)); bola(p1,v(X,35.9,-.7),v(1.95,2.7,1.75));
          ad(p2,p=>sdRoundCone(p,v(X,33.6,-2),v(X,30.4,-3.9),.95,.6)); // cauda
          bola(p1,v(X,39,.4),v(1.6,1.5,1.65)); bola(cr,v(X,38.5,1.2),v(1.05,.85,1.1));
          ad(g,p=>sdRoundCone(p,v(X,38.9,1.9),v(X,37.6,3.3),.62,.16)); // bico
          for (const q of [-1,1]) {
            ad(p2,p=>sdRoundCone(p,v(X+q*1.55,36.9,-.3),v(X+q*1.05,32.4,-2.7),1.05,.3)); // asa fechada
            bola(material('#15101a'),v(X+q*.95,39.3,1.4),v(.5,.55,.45));
            ad(g,p=>sdRoundCone(p,v(X+q*.6,33.1,.7),v(X+q*.7,32.1,1.3),.36,.36));
          }
        }
      }
      // Caçador & Guardião da Caça: manto de pele/folhas, ombreiras de osso + jade, cinto de presas e folhagem luminosa
      if (k==='guardiaoCaca'||k==='cacador') {
        const gc = k==='guardiaoCaca';
        const ox = F ? 4.5 : 5.2;
        // Ombreiras de pele/osso com crista jade
        add_('x',dark,p=>sdEllipsoid(p,P(ox,30.0,0),v(2.25,1.55,2.35)));
        rod(bone,P(ox-0.3,30.6,0.4),P(ox+2.3,32.6,-1.2),1.05,.18);
        rod(jade,P(ox+0.2,30.8,0.6),P(ox+2.6,32.9,-1.4),.38,.08);
        // Pele de caça nos ombros: gola no Caçador, pele de lobo com a cabeça no ombro no Guardião da Caça
        if (s===1) {
          const p1=material('#8b7c6c',{tipo:'cabelo'}), p2=material('#5d5148',{tipo:'cabelo'}), q=F?.9:1, E_=(m,c,r)=>add_('x',m,p=>sdEllipsoid(p,c,r));
          for (const [x,y] of [[-5.2,31.2],[-3.4,31.8],[3.4,31.8],[5.2,31]]) E_(p1,v(x*q,y,-.9),v(1.9,gc?1.5:1.2,2.5));
          for (const x of [-2,0,2]) E_(p1,v(x*q,31.6,-3.2),v(1.8,1.35,1.5));
          if (!temCapa) {
            const y1=gc?9:17, dz=gc?0:1.2;
            add_('x',p2,panoSolto({y0:31,y1,z0:-3.6,z1:-6.6+dz,w:[4.5*q,4.7*q,5*q,4.1*q,2.8*q],abraca:.07,esp:.7,barra:x=>1.6*Math.abs(Math.sin(x*1.6)),onda:.2}));
            add_('x',p1,panoSolto({y0:31.4,y1:y1+2.5,z0:-4.1,z1:-7.3+dz,w:[2.8*q,2.7*q,3*q,2.3*q],abraca:.05,esp:.75,barra:x=>1.4*Math.abs(Math.sin(x*1.9)),onda:.2}));
          }
          if (gc) {
            const X=-5.9*q;
            E_(p1,v(X,32.8,1.2),v(2.35,1.95,2.3)); add_('x',p1,p=>sdRoundCone(p,v(X,32.2,2.6),v(X,31,5),1.35,.8)); E_(material('#1b1518'),v(X,31.4,5.7),v(.6,.5,.45));
            for (const d of [-1,1]) { add_('x',p2,p=>sdRoundCone(p,v(X+d*1.35,34,.6),v(X+d*1.75,35.9,.1),.85,.25)); gem(jade,X+d,33.1,3.1,.38); }
          }
        }
        // Cinto de rastreador com presas de osso e gema jade
        rod(dark,P(0.2,22.4,F?2.95:3.25),P(F?3.6:4.1,22.1,0.2),.72,.68);
        rod(bone,P(1.9,22.2,F?2.85:3.15),P(2.3,19.4,F?3.1:3.4),.42,.08);
        if (s===1) gem(jade,0,22.4,F?3.45:3.75,.56);
      }
      // Sombra & Ceifadora: ombreiras pontiagudas sombrias + véus/fitas de sombra em camadas
      if (k==='sombra'||k==='ceifadora') {
        const ceif = k==='ceifadora';
        const ox = F ? 4.45 : 5.1;
        // Ombreiras pontiagudas sombrias com gume violeta
        rod(dark,P(ox-0.8,30.1,0.2),P(ox+2.2,31.8,-1.8),1.45,.28);
        rod(ceif?pur:vio,P(ox+0.2,30.6,0.3),P(ox+2.7,32.4,-2.1),.46,.08);
        // Sombra leva uma foicinha na cintura; o Ceifador, a foice grande presa nas costas (passa por fora da capa)
        if (s===1) {
          const cabo=material('#3b2b4c',{tipo:'couro'}), aco=material('#b4b9d2',{tipo:'metal',brilho:'#f4f6ff'});
          if (ceif) {
            const no=t=>v(-5.4+11*t,9+32*t,-7.2+1.6*t);
            rod(cabo,no(0),no(1),.62);
            for (const t of [.06,.5,.94]) rod(vio,no(t-.015),no(t+.015),.95);
            add_('x',pur,lua(-1.4,35.4,-5.9,9.7,1.5,-3.4,9.1,.2)); add_('x',aco,lua(-1.2,35.1,-5.8,9.2,1.5,-3.2,8.9,.42));
            add_('x',vio,p=>sdEllipsoid(p,v(5.6,40.8,-5.7),v(1.35,1.5,1.1))); gem(pur,5.7,40.9,-4.7,.55);
          } else {
            const X=F?-4.3:-4.9;
            rod(cabo,v(X,23.4,-2.4),v(X-.3,14.2,-4.6),.6);
            add_('x',aco,lua(X-2.2,15,-4.6,3.6,.5,1.35,2.85,.36)); add_('x',vio,p=>sdEllipsoid(p,v(X,23.7,-2.3),v(.75,.75,.75)));
          }
        }
        // Cinto sombrio com gema violeta
        rod(dark,P(0.2,22.3,F?2.85:3.15),P(F?3.5:3.9,22.1,0.1),.65,.62);
        if (s===1) gem(ceif?pur:vio,0,22.3,F?3.3:3.6,.5);
      }
    }
    if (['clerigo','sumoArcanista','invocador','arquimago'].includes(k)) {
       const sol=k==='clerigo'||k==='sumoArcanista',top=k==='sumoArcanista'||k==='arquimago',cor=sol?light:pur,mat=sol?g:vio,R=top?9.8:7.65;
       const pos=(t,r,z=-6.8)=>v(Math.sin(t)*r,32+Math.cos(t)*r,z);
       if (sol) {halo(mat,0,32,-6.8,R,.66);
        halo(cor,0,32,-6.1,R,.24)}
       else {for (let j=0;j<6;j++) {const a=Math.PI*j/3;
          rod(mat,pos(a,R),pos(a+2*Math.PI/3,R),.43);
          rod(cor,pos(a,R,-6.3),pos(a+2*Math.PI/3,R,-6.3),.18)}
      }
       if (top||!sol)halo(cor,0,32,-6.8,sol?R-1.65:R+.84,.29);
       for (let j=0;j<(sol?12:6);j++) {const t=j*Math.PI/(sol?6:3),p=pos(t,R);
         if (top&&sol)rod(g,p,pos(t,R+(j%3?1.55:3.7)),.65,.04);
         if (!sol||j%3===0)gem(cor,p[0],p[1],p[2],sol?.66:.86);
         if (!sol&&top) {const q=pos(t,R+2.9);
          gem(pur,q[0],q[1],q[2],.88)}
         }
       for (const s of [-1,1])rod(mat,v(s*3.6,30,2),v(0,26,3.4),.45);
       gem(cor,0,26,3.7,.86);
    }
  }

  const RUNA_HALO = { rubro: '#ff3b26', aureo: '#ffb300', anil: '#1f8bff', violeta: '#a03cff' };
  // monta o boneco: base + itens equipados { espaco: { id, cor } } + ornamento 3D da subclasse e aura de raridade
  function montar({ classe = null, equip = {}, cabelo = { estilo: 'curto', cor: '#4a3426' }, sexo = 'm', pele, subclasse = null, corSub = 'neutro', raridadeTopo = null } = {}) {
    const F = sexo === 'f';
    const M = materiaisBase(cabelo.cor, pele);
    const c = cena(), { add_ } = c;
    const itens = Object.entries(equip).map(([espaco, e]) => {
      const def = (ITENS[espaco] && ITENS[espaco][e.id]) || (espaco === 'secundaria' && ITENS.arma[e.id]?.pose === 'adagas' ? ITENS.arma[e.id] : null);
      return def ? { espaco, desenho: e.id, ...def, cor: e.cor, rar: e.rar || '', apr: e.apr || 0, runa: e.runa } : null;
    }).filter(Boolean);
    const escondidos = new Set(itens.flatMap(i => i.esconde || []));
    const arma = itens.find(i => i.espaco === 'arma'), sec = itens.find(i => i.espaco === 'secundaria');
    const temDuasAdagas = !!(arma?.pose === 'adagas' && sec?.pose === 'adagas');
    const peit = itens.find(i => i.espaco === 'peitoral');
    const temCapa = itens.some(i => i.espaco === 'capa');
    const bracoD = bracoParaSexo(POSES_D[arma?.pose || 'baixo'], F);
    const bracoE = bracoParaSexo(POSES_E[arma?.poseE || sec?.pose || 'livre'], F);
    const MP = peit ? materiais(CORES[peit.runa] ? peit.runa : peit.corFixa || peit.cor, cabelo.cor, pele) : null, matManga = peit ? MP[peit.manga || 'pano'] : null;
    const perfis = F ? ANATOMIA_F : ANATOMIA;
    const anatomia = Object.hasOwn(perfis,subclasse) ? perfis[subclasse]
      : Object.hasOwn(perfis,classe) ? perfis[classe] : null;
    const ctx = { F, passo: perna, bracoD, bracoE, temCapa, temPeitoral: !!peit };
    corpo(M, { anatomia, rosto: REFINO.ligado, feminino: F, bracoD, bracoE, matManga, temPeitoral: !!peit, semPernas: itens.some(i => i.semPernas), semOrelhas: escondidos.has('orelhas') }, c);
    CABECA = true;
    if (!escondidos.has('cabelo')) (CABELOS[cabelo.estilo] || CABELOS.curto)(add_, M);
    CABECA = false;
    for (const it of itens) {
      CABECA = it.espaco === 'elmo';
      // Dois brilhos que se somam: refinamento (contorno colado na peça, na cor da raridade) e runa (halo por fora, na cor da runa).
      const runa = ['rubro','aureo','anil','violeta'].includes(it.runa) ? RUNA_HALO[it.runa] : null;
      const temAura = !!runa || it.rar === 'epico' || it.rar === 'lendario' || it.rar === 'mitico' || (it.apr || 0) >= 3;
      const auraItem = temAura ? { runa, rar: it.rar || '', apr: it.apr || 0, slot: it.espaco } : null;
      const addItem = auraItem
        ? (grupo, mat, f, fixo = false) => c.S.push({ grupo, mat, f, fixo, cabeca: CABECA, aura: auraItem })
        : add_;
      const inicio = c.S.length;
      const ladoRecorte = (it.pose === 'adagas' && (temDuasAdagas || it.espaco === 'secundaria')) ? (it.espaco === 'secundaria' ? 1 : -1) : 0;
      const addRecortado = ladoRecorte
        ? (grupo, mat, f, fixo = false) => addItem(grupo, mat, ladoRecorte < 0 ? (p => Math.max(f(p), p[0] - 0.1)) : (p => Math.max(f(p), -p[0] - 0.1)), fixo)
        : addItem;
      it.f(addRecortado, materiais(it.cor, cabelo.cor, pele), {...ctx,corRuna:it.runa});
      for (let j=inicio; j<c.S.length; j++) {
        c.S[j].slot = it.espaco;
        c.S[j].modelo = it.baseVisual || it.id;
      }
    }
    c.S.pessoa = true; // sombreado com dobras, fios e reflexo (cenário e monstros ficam como estão)
    CABECA = false;
    if (subclasse) marcasDaSubclasse(subclasse, add_, F, temCapa);
    // Coroa de cristal sutil no topo apenas para Mítico (a borda luminosa principal agora envolve cada peça no render!)
    if (raridadeTopo === 'mitico') {
      const mAura = emissivo('#ff9526');
      add_('x', mAura, p => sdEllipsoid(p, v(0, 46.5, -1.6), v(0.85, 1.2, 0.85)));
    }
    // refino: proporção mais adulta e diferenciação natural de altura/cabeça homem vs mulher
    if (anatomia) {
      const membros = [[bracoD, arma?.pose || 'baixo'], [bracoE, arma?.poseE || sec?.pose || 'livre']].map(([B, pose]) => ({ ...bracoAtacando(bracoAndando(B, arma?.duasMaos ? 'ombro' : pose), arma, F), parada: B.mao, manga: matManga || M.pano, pele: M.pele, bracal: peit && peit.manga !== 'pele' ? MP.couro : null, bracalBorda: peit ? MP.metalEsc : null }));
      ajustarAnatomia(c.S, anatomia, F, arma, membros);
    } else if (REFINO.ligado) {
      const kh = F ? 0.82 : 0.84, sy = F ? 1.04 : 1.08, pc = [0, 32.4, 0.3];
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
      // primeiro em cubos grandes; só nos que estão perto da peça olha ponto a ponto
      for (let gx = -R; gx <= R; gx += 6) for (let gy = -1; gy <= Y1; gy += 6) for (let gz = -R; gz <= R; gz += 6) {
        if (s.f([gx + 2, gy + 2, gz + 2]) > 11) continue;
        for (let x = gx; x < gx + 6 && x <= R; x += 2) for (let y = gy; y < gy + 6 && y <= Y1; y += 2) for (let z = gz; z < gz + 6 && z <= R; z += 2) {
          if (s.f([x, y, z]) < 1.8) { mn = [Math.min(mn[0], x), Math.min(mn[1], y), Math.min(mn[2], z)]; mx = [Math.max(mx[0], x), Math.max(mx[1], y), Math.max(mx[2], z)]; }
        }
      }
      if (mn[0] > mx[0]) { s.c = [0, 0, 0]; s.r = 1e9; continue; }
      s.c = mul(add(mn, mx), 0.5); s.r = len(sub(mx, s.c)) + 1.9;
    }
    S.limites = true;
  }
  function avaliar(S, p, lista = S) {
    let dPele = 1e9, matPele = null, bd = 1e9, bm = null, ba = null;
    const b = S.bob || 0, pc = b ? [p[0], p[1] - b, p[2]] : p;
    for (let i = 0; i < lista.length; i++) {
      const s = lista[i], q = s.fixo ? p : pc;
      // peça cuja esfera inteira está mais longe que a melhor já achada não precisa ser medida
      if (s.r < 1e8) { const lim = (s.grupo === 'pele' ? dPele + 1.2 : bd) + s.r; if (lim < 1e8) { const x = q[0] - s.c[0], y = q[1] - s.c[1], z = q[2] - s.c[2]; if (x * x + y * y + z * z > lim * lim) continue; } }
      const d = s.f(q);
      if (s.grupo === 'pele') { dPele = smin(dPele, d, 1.2); matPele = s.mat; }
      else if (d < bd) { bd = d; bm = s.mat; ba = s.aura || null; }
    }
    return dPele < bd ? { d: dPele, mat: matPele, aura: null } : { d: bd, mat: bm, aura: ba };
  }
  function normal(S, p, lista) {
    const e = 0.03, k = [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]];
    let n = [0, 0, 0];
    for (const kk of k) n = add(n, mul(kk, avaliar(S, add(p, mul(kk, e)), lista).d));
    return norm(n);
  }
  // Tons de cada material, do reflexo à sombra funda (guardados no próprio material).
  const tons = (m) => m.tons || (m.tons = [mix(m.luz, '#fff8e8', 0.3), m.luz, mix(m.base, m.luz, 0.48), m.base, mix(m.base, m.sombra, 0.55), m.sombra, mix(m.sombra, '#0e0a1c', 0.3)]);
  // Relevo fino por tipo de material: dobras no pano, vincos na calça, fios no cabelo, grão no couro.
  function relevo(tipo, n, p) {
    const a = Math.atan2(p[0], p[2]);
    if (tipo === 'pano') { const k = 0.56 * Math.cos(a * 8 + Math.sin(p[1] * 0.42 + a) * 1.7); return norm([n[0] + k * Math.cos(a), n[1] + 0.12 + 0.14 * Math.sin(p[1] * 1.3 + a * 3), n[2] - k * Math.sin(a)]); }
    if (tipo === 'calca') { const k = 0.2 * Math.sin(p[1] * 1.25 + Math.abs(p[0]) * 1.1 + Math.sin(p[1] * 0.5) * 2); return norm([n[0] + 0.14 * Math.sin(p[1] * 0.7 + p[2] * 2), n[1] + k, n[2]]); }
    if (tipo === 'cabelo') { const k = 0.36 * Math.sin(a * 15 + p[1] * 0.35); return norm([n[0] + k * Math.cos(a), n[1], n[2] - k * Math.sin(a)]); }
    if (tipo === 'couro') { const g = Math.sin(p[0] * 2.3 + Math.sin(p[1] * 1.7) * 2) * Math.sin(p[1] * 2.1 + p[2] * 1.9); return norm([n[0] + g * 0.16, n[1] + g * 0.16, n[2]]); }
    return n;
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
    const corAuraDe = (a) => {
      if (!a) return null;
      if (a.rar === 'mitico') return '#ff9526';
      if (a.rar === 'lendario') return '#ff4d4d';
      if (a.rar === 'epico') return '#b970ff';
      if ((a.apr || 0) >= 3) return a.rar === 'raro' ? '#4f9dff' : a.rar === 'incomum' ? '#7ff09a' : '#f2fbff';
      return null;
    };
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
        if (r.d < 0.02) { hit = { p, mat: r.mat, t, aura: r.aura || null }; break; }
        t += Math.max(r.d * 0.8, 0.02);
      }
      if (!hit) continue;
      let cor;
      if (hit.mat.emissivo && S.pessoa) {
        // luz própria também tem volume: miolo claro e borda na cor cheia
        const q = local(hit.p), dn = dot(mundo(normal(S, q, lista)), PARA_CAM) + 0.16 * Math.sin(q[1] * 1.5 + q[0]);
        cor = dn > 0.9 ? mix(hit.mat.base, '#ffffff', 0.42) : dn > 0.68 ? mix(hit.mat.base, '#ffffff', 0.14) : dn > 0.4 ? hit.mat.base : mix(hit.mat.base, '#1a1020', 0.24);
      } else if (hit.mat.emissivo) cor = hit.mat.base;
      else {
        const pl = local(hit.p), n0 = normal(S, pl, lista), n = mundo(S.pessoa && hit.mat.tipo ? relevo(hit.mat.tipo, n0, pl) : n0);
        const dif = dot(n, LUZ);
        const d2 = dim.refino ? dif + (((px + py) & 1) ? 0.035 : -0.035) : dif;
        if (S.pessoa) {
          // sombra de contato: escurece embaixo do queixo, do cinto, do braço
          const oc = Math.max(0, Math.min(1, avaliar(S, add(pl, mul(n0, 1.5)), lista).d / 1.5)), T = tons(hit.mat);
          let l = d2 - (1 - oc) * 0.55; const ny = n[1];
          if (hit.mat.tipo === 'metal') { if (ny > -0.12 && ny < 0.1) l += 0.34; else if (ny <= -0.12) l -= 0.12; } // linha do horizonte refletida
          if (((px & 1) + (py & 1) * 2) === 0) l += 0.03;
          cor = l > 0.86 ? T[0] : l > 0.62 ? T[1] : l > 0.4 ? T[2] : l > 0.14 ? T[3] : l > -0.12 ? T[4] : l > -0.42 ? T[5] : T[6];
        } else cor = d2 > 0.62 ? hit.mat.luz : d2 > 0.22 ? hit.mat.base : d2 > -0.18 ? mix(hit.mat.base, hit.mat.sombra, 0.55) : hit.mat.sombra;
        const spec = dot(n, norm(add(LUZ, PARA_CAM)));
        if (hit.mat.brilho && spec > 0.95) cor = hit.mat.brilho;
        // Brilho metálico estilo MU Online na superfície da peça (raridade + aprimoramento +5)
        if (hit.aura) {
          const corRar = hit.aura.rar === 'mitico' ? '#ffa040' : hit.aura.rar === 'lendario' ? '#ff5a52' : hit.aura.rar === 'epico' ? '#cf8eff' : null, cor5 = corAuraDe(hit.aura);
          if (corRar) {
            if (spec > 0.86) cor = mix(cor, '#fff9df', 0.55);
            else if (d2 > 0.35) cor = mix(cor, corRar, 0.30);
            else cor = mix(cor, corRar, 0.14);
          }
          if ((hit.aura.apr || 0) >= 5) {
            // Brilho +5 (estilo MU +13/+15): reflexo cristalino branco-ciano vivo nas faces iluminadas
            if (spec > 0.80) cor = mix(cor, '#ffffff', 0.78);
            else if (d2 > 0.42) cor = mix(cor, cor5, 0.36);
            else if (d2 > 0.05) cor = mix(cor, cor5, 0.17);
          } else if ((hit.aura.apr || 0) >= 3) {
            if (spec > 0.88) cor = mix(cor, '#fff3d0', 0.42);
          }
        }
      }
      buf[py * W + px] = { cor, mat: hit.mat, t: hit.t, aura: hit.aura };
    }
    const out = new Array(W * H).fill(null);
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? null : buf[y * W + x];
    const misturarPx = (dst, r, g, b, alpha) => {
      if (!dst) return [r, g, b, alpha];
      const a = alpha / 255;
      return [
        Math.min(255, Math.round(dst[0] * (1 - a) + r * a)),
        Math.min(255, Math.round(dst[1] * (1 - a) + g * a)),
        Math.min(255, Math.round(dst[2] * (1 - a) + b * a)),
        Math.min(255, Math.max(dst[3], alpha)),
      ];
    };
    // sombra no chão
    const fx = W / 2, fy = centroY + (dim.alvo || v(0, 21, 0))[1] * CO / escala, [srx, sry] = dim.sombra || [8.5, 3.2];
    if (!dim.semSombra) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x + 0.5 - fx) / srx, dy = (y + 0.5 - fy) / sry;
      if (dx * dx + dy * dy < 1 && !at(x, y)) out[y * W + x] = [20, 16, 26, 70];
    }
    // halo de 1-2 pixels nas partes emissivas e ao redor de peças Épicas/Lendárias/Míticas/+5 (estilo MU)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = at(x, y); if (!c) continue;
      if (c.mat.emissivo) {
        const [r, g, b] = rgb(c.mat.base);
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const X = x + dx, Y = y + dy;
          if (X >= 0 && Y >= 0 && X < W && Y < H && !at(X, Y)) out[Y * W + X] = misturarPx(out[Y * W + X], r, g, b, 115);
        }
      }
      const hexAura = corAuraDe(c.aura);
      if (hexAura) {
        const ehP5 = (c.aura.apr || 0) >= 5;
        const degrau = ehP5 ? 1 : (c.aura.apr || 0) >= 3 ? 0.62 : 0.36; // o refinamento acende aos poucos: +0 (só épico para cima), +3 e +5
        const [r, g, b] = rgb(hexAura);
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const X = x + dx, Y = y + dy;
          if (X >= 0 && Y >= 0 && X < W && Y < H && !at(X, Y)) {
            out[Y * W + X] = misturarPx(out[Y * W + X], r, g, b, Math.round(170 * degrau));
            if (ehP5) out[Y * W + X] = misturarPx(out[Y * W + X], r, g, b, 120);
          }
        }
        if (ehP5) {
          for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [-2, 0], [2, 0], [0, -2], [0, 2]]) {
            const X = x + dx, Y = y + dy;
            if (X >= 0 && Y >= 0 && X < W && Y < H && !at(X, Y)) {
              const al = (Math.abs(dx) + Math.abs(dy) === 2) ? 70 : 52;
              out[Y * W + X] = misturarPx(out[Y * W + X], r, g, b, al);
            }
          }
        }
      }
    }
    // halo da runa: começa onde termina o do refinamento, por isso os dois aparecem juntos
    const temRuna = buf.some((c) => c && c.aura && c.aura.runa);
    if (temRuna) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (at(x, y)) continue;
      let perto = 99, dono = null;
      for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const d = i * i + j * j; if (d < perto) { const c = at(x + i, y + j); if (c && c.aura && c.aura.runa) { perto = d; dono = c.aura; } } }
      if (!dono || perto > 16) continue;
      const comRefino = !!corAuraDe(dono), forte = (dono.apr || 0) >= 5;
      if (comRefino && perto < 3) continue;
      const alfa = perto <= (comRefino ? 6 : 2) ? (forte ? 215 : 165) : perto <= 10 ? (forte ? 120 : 70) : forte ? 50 : 0;
      if (alfa) out[y * W + x] = [...rgb(dono.runa), alfa];
    }
    // contorno: borda da silhueta escura; peças com aura/raridade ou +5 ganham borda luminosa ao redor do item!
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = at(x, y); if (!c) continue;
      let cor = c.cor;
      if (!c.mat.emissivo) {
        const viz = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)];
        const hexAura = corAuraDe(c.aura);
        const ehBordaExterna = viz.some(n => !n);
        const ehBordaPeca = hexAura && viz.some(n => !n || n.aura !== c.aura || n.t > c.t + 1.4);
        if (ehBordaPeca) {
          const ehP5 = (c.aura.apr || 0) >= 5;
          const corRim = ehP5
            ? (((x + y) % 5 === 0) ? '#ffffff' : mix(hexAura, '#ffffff', .15))
            : mix(hexAura, '#fff8dc', c.aura.rar === 'lendario' || c.aura.rar === 'mitico' ? 0.32 : 0.18);
          const degrau = ehP5 ? 1 : (c.aura.apr || 0) >= 3 ? 0.62 : 0.36;
          cor = ehBordaExterna ? mix(c.mat.linha, corRim, degrau) : mix(cor, corRim, 0.78 * degrau);
        } else if (ehBordaExterna) cor = dim.refino && (!viz[0] || !viz[2]) && viz[1] && viz[3] ? mix(c.mat.sombra, c.mat.linha, 0.45) : c.mat.linha;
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
  // ataque: quadro mais largo e mais alto, para caber a arma esticada
  const GOLPES = ['armar', 'golpe'], DIM_GOLPE = { ...DIM, W: 122, H: 144, CY: 92 };
  // folha de sprites: linhas = DIRS, colunas = fases. Devolve RGBA (Uint8ClampedArray).
  function folha(visual, dim = DIM, fases = FASES) {
    const W = dim.W * fases.length, H = dim.H * DIRS.length;
    const data = new Uint8ClampedArray(W * H * 4);
    fases.forEach((fase, col) => {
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

  const PELES = ['#f1d2b6', '#e6bc98', '#cf9f78', '#aa7a54', '#82573a', '#5c3d29','#ffdfca','#d59269','#ba7650','#935638','#6c4235','#402a25'];
  const CORES_CABELO = ['#241b17', '#4a3426', '#7a3f24', '#b0743a', '#d8bf86', '#bdb8b0', '#e9e5dd','#10121b','#80243e','#e15830','#ffcd56','#4567be','#2c9289','#854ac4','#f0a2bd','#91ddee'];
  const ESTILOS_CABELO = { curto: 'Curto', espetado: 'Espetado', rabo: 'Rabo de cavalo', longo: 'Longo', coque: 'Coque', raspado:'Raspado', cachos:'Cachos', crista:'Crista', trancas:'Tranças', lateral:'Lateral' };
  const FORMAS = { v, add, sdEllipsoid, sdRoundCone, sdRoundBox, caixa, gume, casca, cena, material, emissivo };
  return { ANATOMIA, REFINO, DIM_BASE, DIM_REFINO, FORMAS, PELES, CORES_CABELO, ESTILOS_CABELO, materiais, CORES, ITENS, KITS, ORDEM_ESPACOS, NOME_ESPACO, DIRS, FASES, DIM, GOLPES, DIM_GOLPE, visualDaClasse, montar, render, quadros, folha, espelhar };
})();

if (typeof module !== 'undefined') module.exports = BONECO;
