// KROMATIKE: miniaturas dos equipamentos, tiradas do mesmo modelo 3D que o personagem veste (src/boneco.js).
// Uso: node arte/itens.js  → arte/ui/itens.png (uma linha por modelo, uma coluna por cor) e src/itens-arte.js
//      node arte/itens.js prova  → só a folha de conferência ampliada em arte/aprovacao/itens.png
const fs = require('fs');
const path = require('path');
const B = require('../src/boneco');
const { Img, salvar, hex, mix: mixar } = require('./pixel-util');

const { v, sdEllipsoid: elip, sdRoundCone: cone, sdRoundBox: caixaR, caixa, material: mat, emissivo, cena } = B.FORMAS;
const LADO = 48;
const COLUNAS = ['neutro', 'rubro', 'aureo', 'anil', 'violeta'];
const INCL = Math.PI / 6, SI = Math.sin(INCL), CO = Math.cos(INCL);
const TELA = { x: [1, 0, 0], y: [0, CO, -SI], z: [0, SI, CO] };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const soma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const uni = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };

// ---------- enquadramento ----------
function nuvem(S, passo = 0.5) {
  const pts = [], R = S.raio || 16, Y1 = S.alto || 60, G = 4, meia = G * 0.87, lim = passo * 0.45;
  // primeiro em cubos grandes, só depois ponto a ponto onde há peça
  for (let gx = -R; gx < R; gx += G) for (let gy = -2; gy < Y1; gy += G) for (let gz = -R; gz < R; gz += G) {
    const m = [gx + G / 2, gy + G / 2, gz + G / 2], perto = S.filter(s => s.f(m) < meia * 1.5 + lim);
    if (perto.length) for (let x = gx; x < gx + G; x += passo) for (let y = gy; y < gy + G; y += passo) for (let z = gz; z < gz + G; z += passo) {
      const q = [x, y, z]; if (perto.some(s => s.f(q) < lim)) pts.push(q);
    }
  }
  return pts;
}
// eixos principais da peça (comprimento, largura, espessura)
function eixos(pts) {
  const c = pts.reduce((a, p) => soma(a, p), [0, 0, 0]).map(x => x / pts.length);
  const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of pts) { const d = soma(p, c, -1); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i][j] += d[i] * d[j]; }
  const potencia = (M, evitar) => { let u = [0.31, 0.83, 0.47]; for (let i = 0; i < 90; i++) { if (evitar) u = soma(u, evitar, -dot(u, evitar)); u = uni(M.map(l => dot(l, u))); } return evitar ? uni(soma(u, evitar, -dot(u, evitar))) : u; };
  const a = potencia(m), b = potencia(m, a);
  return { c, a, b, n: cruz(a, b) };
}
// gira a peça: a, b, n passam a apontar para A, B2, N (bases ortonormais)
function girar(S, c, de, para) {
  const volta = q => { const d = soma(q, c, -1), k = [dot(d, para[0]), dot(d, para[1]), dot(d, para[2])]; return soma(soma(soma(c, de[0], k[0]), de[1], k[1]), de[2], k[2]); };
  for (const s of S) { const f = s.f; s.f = p => f(volta(p)); }
}
// arma na diagonal, com a face larga virada para quem olha
// corte = parte de cima que aparece (cabo comprido); largo = quanto engrossar peças finas demais para uma miniatura
function deitar(S, pontaEmCima, { corte = 1, largo = 1, fundo = largo } = {}) {
  const pts = nuvem(S), e = eixos(pts);
  let a = e.a; if ((a[1] < 0) === pontaEmCima) a = a.map(x => -x);
  let n = e.n; if (dot(n, TELA.z) < 0) n = n.map(x => -x);
  const b = cruz(n, a);
  const A = uni(soma(TELA.x, TELA.y)), N = uni(soma(TELA.z, soma(TELA.x, TELA.y, -1), 0.18));
  const N2 = uni(soma(N, A, -dot(N, A))), B2 = cruz(N2, A);
  // recentraliza dentro do volume que o desenho percorre
  const c2 = [0, 26, 0], de = [a, b, n], para = [A, B2, N2];
  const ks = pts.map(p => dot(soma(p, e.c, -1), a)), kmax = Math.max(...ks), kmin = Math.min(...ks), limite = kmax - (kmax - kmin) * corte;
  for (const s of S) {
    const f = s.f;
    s.f = q => {
      const d = soma(q, c2, -1), k = para.map(u => dot(d, u));
      const r = f(soma(soma(soma(e.c, de[0], k[0]), de[1], k[1] / largo), de[2], k[2] / fundo));
      return corte < 1 ? Math.max(r, limite - k[0]) : r;
    };
  }
  S.raio = 30; S.alto = 52;
}
function desenhar(S, yaw = 0, lado = LADO, margem = 1.6) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), pts = nuvem(S, 0.7);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z = 0;
  for (const p of pts) {
    const m = [cy * p[0] + sy * p[2], p[1], -sy * p[0] + cy * p[2]], X = dot(m, TELA.x), Y = dot(m, TELA.y);
    x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); z += dot(m, TELA.z) / pts.length;
  }
  const esc = Math.max(x1 - x0, y1 - y0) / (lado - margem * 2 - 2);
  const alvo = soma(soma(TELA.x.map(k => k * (x0 + x1) / 2), TELA.y, (y0 + y1) / 2), TELA.z, z);
  delete S.limites;
  S.raio = Math.max(S.raio || 0, 20);
  const img = B.render(S, yaw, { W: lado, H: lado, ESC: esc, CY: lado / 2, alvo, semSombra: true, refino: true });
  return img;
}

// ---------- peças que o personagem veste ----------
const ESPACO = { elmo: 'elmo', armadura: 'peitoral', capa: 'capa', botas: 'botas', arma: 'arma', secundaria: 'secundaria' };
const PONTA_BAIXO = new Set(['espada', 'adagas']);
const FINO = { alabarda: { corte: 0.5, largo: 1.5 }, cajado: { corte: 0.42, largo: 1.5 }, cajadoPrisma: { corte: 0.42, largo: 1.5 }, arco: { largo: 2, fundo: 1.6 }, arcoZenite: { largo: 1.8, fundo: 1.6 } };
const DIAGONAL = new Set([...PONTA_BAIXO, 'montante', 'adagasPrismas', 'machado', 'alabarda', 'martelo', 'arco', 'arcoZenite', 'cajado', 'cajadoPrisma', 'aljava']);
const GIRO = { capa: Math.PI * 0.86, secundaria: 0.35, peitoral: 0.12, elmo: 0.6, botas: 0.7 };
// partes luminosas grandes ganham volume na miniatura
const volume = m => m.emissivo ? { ...mat(m.base, { brilho: '#ffffff', sombra: mixar(m.base, '#1c1830', 0.55) }), luz: mixar(m.base, '#ffffff', 0.45) } : m;
function peca(espaco, id, cor, base = id) {
  const S0 = B.montar({ equip: { [espaco]: { id, cor } } });
  // armaduras levam junto as mangas e o forro que o personagem mostra ao vesti-las
  const manga = espaco === 'peitoral' && B.materiais(B.ITENS.peitoral[id].corFixa || cor)[B.ITENS.peitoral[id].manga || 'pano'].base;
  const S = S0.filter(s => s.slot === espaco || (manga && !s.slot && s.mat.base === manga));
  S.pessoa = true; // mesmo sombreado do personagem
  if (base === 'adagas' || base === 'adagasPrismas' || base === 'kukri') for (const s of S) { const f = s.f; s.f = p => Math.max(f(p), p[0] - 0.1); }
  if (base === 'orbe') for (const s of S) s.mat = volume(s.mat);
  if (base === 'coroaAlada') {
    // de cima só se veria a tampa: aqui a coroa vira um aro aberto, com a mesma peça de metal
    S.shift();
    S.push({ grupo: 'x', mat: B.materiais(cor).metal, f: p => { const q = Math.hypot(p[0], p[2] + 0.5); return Math.max(Math.abs(q - 5.4) - 0.45, Math.abs(p[1] - 40.9) - 1.5) - 0.15; } });
    for (const x of [-3, 0, 3]) S.push({ grupo: 'x', mat: B.materiais(cor).metal, f: octa([x, 43, 4.9 - Math.abs(x) * 0.35], 1.1, 3.2, 0.7) });
    return { S, yaw: 0.45 };
  }
  if (base === 'grimorio') return { S, yaw: -0.75 };
  if (DIAGONAL.has(base)) { deitar(S, !PONTA_BAIXO.has(base), FINO[base]); return { S, yaw: 0 }; }
  return { S, yaw: GIRO[espaco] || 0 };
}

// ---------- joias (o personagem não as mostra: modelos próprios, no mesmo material das armaduras) ----------
const METAL = { ferro: '#8f8a82', cobre: '#b0744a', prata: '#b9bfc8', ouro: '#c9a24a', escuro: '#5a5260', osso: '#d6c9aa' };
const PEDRA = { neutro: '#b9b2a4', rubro: '#d8452f', aureo: '#f0b83a', anil: '#4f9fe0', violeta: '#a45ce0' };
const material = (nome) => mat(METAL[nome], { brilho: '#fff8e6' });
const gema = (cor) => mat(PEDRA[cor], { brilho: '#ffffff', luz: B.CORES[cor].brilho });
const gemaEsc = (cor) => mat(PEDRA[cor], { brilho: '#ffffff', luz: PEDRA[cor] });
// aro em pé, visto de três quartos
const aro = (r, larg, esp) => p => { const q = Math.hypot(p[0], p[1] - 20) - r; const dx = Math.abs(q) - esp, dz = Math.abs(p[2]) - larg; return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - 0.35; };
const octa = (c, rx, ry, rz) => p => { const k = Math.abs(p[0] - c[0]) / rx + Math.abs(p[1] - c[1]) / ry + Math.abs(p[2] - c[2]) / rz - 1; return k * Math.min(rx, ry, rz) * 0.55; };
const toro = (c, r, e, achat = 1) => p => Math.hypot(Math.hypot(p[0] - c[0], p[1] - c[1]) - r, (p[2] - c[2]) * achat) - e;

function anel(estilo, metal, cor) {
  const { S, add_ } = cena(), M = material(metal), M2 = material(metal === 'escuro' ? 'prata' : metal), G = gema(cor);
  add_('x', M, aro(7, 1.5, 0.75));
  if (estilo === 'liso') {
    add_('x', M, p => caixaR(p, [0, 27.6, 0], [2.6, 0.7, 2], 0.5));
    add_('x', G, p => elip(p, [0, 28.8, 0], [2, 1.2, 1.7]));
  } else if (estilo === 'garra') {
    add_('x', M, p => cone(p, [0, 26.8, 0], [0, 28.6, 0], 2.1, 2.9));
    add_('x', G, octa([0, 31.2, 0], 3.7, 4.2, 3.4));
    for (const [x, z] of [[-2.7, 1.6], [2.7, 1.6], [-2.7, -1.6], [2.7, -1.6]]) add_('x', M2, p => cone(p, [x * 0.7, 28, z * 0.7], [x, 31.8, z], 0.62, 0.42));
  } else if (estilo === 'trio') {
    add_('x', M, p => cone(p, [0, 26.8, 0], [0, 28, 0], 2, 2.5));
    add_('x', G, p => elip(p, [0, 29.8, 0], [2.5, 2.5, 2.2]));
    for (const s of [-1, 1]) { add_('x', M, p => elip(p, [s * 4.2, 26.6, 0], [1.9, 1.6, 1.7])); add_('x', gemaEsc(cor), p => elip(p, [s * 4.6, 27.9, 0], [1.35, 1.35, 1.3])); }
  } else if (estilo === 'presa') {
    add_('x', M, p => caixaR(p, [0, 27.4, 0], [3.2, 0.8, 2], 0.5));
    for (const s of [-1, 1]) add_('x', material('osso'), p => cone(p, [s * 2.1, 27.8, 0.4], [s * 0.9, 33.4, 0.8], 1.35, 0.3));
    add_('x', G, p => elip(p, [0, 28.6, 1.3], [1.3, 1.3, 1.1]));
  } else if (estilo === 'sinete') {
    add_('x', M, p => cone(p, [0, 26.6, 0], [0, 28.6, 0], 2.4, 3.6));
    add_('x', M2, p => caixaR(p, [0, 29.9, 0], [3.7, 0.7, 3.2], 0.5));
    add_('x', G, p => Math.max(elip(p, [0, 31.4, 0], [2.9, 1.5, 2.5]), -elip(p, [1.5, 32, 0.6], [2, 1.7, 2])));
  } else if (estilo === 'prisma') {
    add_('x', M, p => cone(p, [0, 26.8, 0], [0, 28.4, 0], 2.2, 3));
    add_('x', G, octa([0, 33, 0], 3, 6.4, 2.8));
    for (const s of [-1, 1]) add_('x', gemaEsc(cor), octa([s * 3.6, 30, 0.4], 1.6, 3.4, 1.5));
  }
  if (estilo === 'cores') { // Anel das Primeiras Cores: as quatro pedras em losango, como no símbolo do jogo
    add_('x', M, p => cone(p, [0, 25.8, 0], [0, 28, 0], 2.2, 3.2));
    add_('x', M, p => { const k = Math.abs(p[0]) + Math.abs(p[1] - 33.4); return Math.max((k - 8.4) * 0.7, Math.abs(p[2]) - 1.1) - 0.3; });
    [['rubro', -3.15, 33.4], ['aureo', 0, 36.6], ['anil', 3.15, 33.4], ['violeta', 0, 30.2]].forEach(([c, x, y]) => add_('x', gemaEsc(c), octa([x, y, 1.5], 2.9, 2.9, 1.7)));
  }
  S.raio = 20; S.alto = 44;
  return { S, yaw: estilo === 'cores' ? 0.24 : 0.62 };
}
function amuleto(estilo, metal, cor) {
  const { S, add_ } = cena(), M = material(metal), G = gema(cor);
  // corrente: elos ao longo de uma curva pendurada
  const N = 11, topo = 9.5, larg = 7;
  for (let i = 0; i <= N; i++) {
    const t = i / N * 2 - 1, x = larg * Math.sin(t * Math.PI / 2) * (1 - 0.12 * t * t), y = 24.5 + topo * Math.pow(Math.abs(t), 1.75);
    add_('x', M, p => elip(p, [x, y, i % 2 ? 0.35 : -0.2], [1.05, 1.05, 0.8]));
  }
  add_('x', M, toro([0, 22.8, 0.4], 1.3, 0.5));
  const cy = 15.6;
  if (estilo === 'disco') {
    add_('x', M, p => elip(p, [0, cy, 0], [6, 6, 1.5]));
    add_('x', M, toro([0, cy, 1], 5.3, 0.7));
    add_('x', G, p => elip(p, [0, cy, 1.5], [2.5, 2.5, 1.3]));
  } else if (estilo === 'gota') {
    add_('x', M, p => cone(p, [0, 21, -0.4], [0, 14, -0.4], 1.5, 5.4));
    add_('x', G, p => cone(p, [0, 19.6, 1.7], [0, 14.2, 1.7], 0.8, 4));
  } else if (estilo === 'lua') {
    add_('x', M, p => { const y = cy, k = Math.max(Math.hypot(p[0], p[1] - y) - 6.4, 5.2 - Math.hypot(p[0], p[1] - y - 2.9)); return Math.max(k, Math.abs(p[2]) - 1.1) - 0.3; });
    add_('x', G, octa([0, 17.4, 0.4], 2.4, 3.7, 1.9));
  } else if (estilo === 'cristal') {
    add_('x', M, p => cone(p, [0, 21.4, 0], [0, 19.4, 0], 1.3, 2.7));
    add_('x', G, octa([0, 14.2, 0], 3.7, 7.4, 3.2));
  } else if (estilo === 'coracao') {
    for (const s of [-1, 1]) add_('pele', mat('#4a403c'), p => cone(p, [s * 2.7, 17.4, 0], [0, 11.6, 0], 3.5, 1.4));
    add_('x', G, p => cone(p, [-1.2, 18.4, 2.9], [0.8, 15.6, 3.1], 0.6, 0.75));
    add_('x', G, p => cone(p, [0.8, 15.6, 3.1], [-0.6, 12.6, 2], 0.75, 0.5));
    add_('x', G, p => cone(p, [0.8, 15.6, 3.1], [3.6, 17.2, 2.7], 0.55, 0.4));
  } else if (estilo === 'fragmento') {
    add_('x', M, toro([0, cy, 0], 6.2, 0.75));
    for (const [x, y, w, h] of [[-1.6, 0.8, 2.2, 4.8], [2, -0.6, 2, 4.2], [0.4, -3.4, 1.5, 2.6]]) add_('x', x < 0 ? G : gemaEsc(cor), octa([x, cy + y, 0.6], w, h, 1.8));
  } else if (estilo === 'medalhao') {
    add_('x', M, p => { const a = Math.atan2(p[1] - cy, p[0]), r = 5.6 + 0.75 * Math.cos(a * 8); return Math.max((Math.hypot(p[0], p[1] - cy) - r) * 0.8, Math.abs(p[2]) - 0.9) - 0.3; });
    add_('x', mat('#2c2834'), p => elip(p, [0, cy, 1], [4, 4, 1.1]));
    add_('x', G, octa([0, cy, 2], 2.2, 3.3, 1.5));
  }
  // pingente maior que a corrente: é ele que identifica a peça
  S.slice(N + 1).forEach(s => { const f = s.f, k = 1.35; s.f = p => f([p[0] / k, 23.6 + (p[1] - 23.6) / k, p[2] / k]) * k; });
  S.raio = 18; S.alto = 44;
  return { S, yaw: 0.16 };
}
// nome do item → modelo da joia
const JOIAS = {
  'Anel de ferro': ['anel', 'liso', 'ferro'], 'Anel de cobre': ['anel', 'liso', 'cobre'], 'Anel de brasa': ['anel', 'garra', 'cobre'],
  'Anel da maré': ['anel', 'trio', 'prata'], 'Anel de ametista': ['anel', 'garra', 'escuro'], 'Anel Presa Cinza': ['anel', 'presa', 'ferro'],
  'Anel do Prisma Partido': ['anel', 'prisma', 'ouro'], 'Sinete do Eclipse Eterno': ['anel', 'sinete', 'escuro'], 'Anel do Vazio': ['anel', 'sinete', 'prata'],
  'Amuleto de cobre': ['amuleto', 'disco', 'cobre'], 'Amuleto de âmbar': ['amuleto', 'gota', 'ouro'], 'Amuleto do crepúsculo': ['amuleto', 'lua', 'prata'],
  'Pingente de cristal': ['amuleto', 'cristal', 'prata'], 'Coração de Magma': ['amuleto', 'coracao', 'ferro'], 'Fragmento da Caixa': ['amuleto', 'fragmento', 'ouro'],
  'Medalhão do Vazio': ['amuleto', 'medalhao', 'escuro'], 'Anel das Primeiras Cores': ['anel', 'cores', 'ouro'],
};

function modelos(R) {
  const lista = [], vistos = new Set();
  for (const o of [...Object.values(R.RECEITAS), ...Object.values(R.RELIQUIAS), ...R.GENERALISTAS, ...Object.values(R.PRESENTES).map(p => p.item)]) {
    if (JOIAS[o.nome]) { if (!vistos.has(o.nome)) { vistos.add(o.nome); lista.push({ chave: o.nome, faz: cor => (JOIAS[o.nome][0] === 'anel' ? anel : amuleto)(JOIAS[o.nome][1], JOIAS[o.nome][2], cor) }); } continue; }
    const id = o.visual?.id, esp = ESPACO[o.slot];
    if (!id || vistos.has(id)) { if (!id) console.log('sem modelo:', o.nome); continue; }
    vistos.add(id); lista.push({ chave: id, faz: cor => peca(esp, id, cor) });
  }
  return lista;
}
const paraImg = q => { const i = new Img(q.w, q.h); i.p = q.px.map(p => p && p.slice()); return i; };

// peças das coleções (PX): mesma miniatura do corpo atual, regravada em src/icones-colecoes.js
const ANEIS_PX = ['liso', 'garra', 'trio', 'sinete', 'prisma'], AMULETOS_PX = ['disco', 'gota', 'lua', 'cristal', 'fragmento', 'medalhao'];
function armasPX() {
  const C = require('../src/colecoes')(B);
  return C.rows.map(r => ({ codigo: r.code, slot: r.slot, set: r.set, indice: r.indice, espaco: r.espaco, base: B.ITENS[r.espaco]?.[r.code]?.baseVisual, cor: r.cor }));
}
function pecaPX(r) {
  if (r.base) return peca(r.espaco, r.codigo, r.cor, r.base);
  const c = B.CORES[r.cor]; PEDRA[r.cor] = c.brilho; METAL[r.cor] = c.metal;
  return r.slot === 'Anel' ? anel(ANEIS_PX[(r.set + r.indice) % ANEIS_PX.length], r.cor, r.cor) : amuleto(AMULETOS_PX[(r.set + r.indice) % AMULETOS_PX.length], r.cor, r.cor);
}
if (require.main === module && process.argv[2] === 'px') {
  const { fork } = require('child_process'), partes = 6, arq = path.join(__dirname, '../src/icones-colecoes.js');
  const novos = {};
  Promise.all(Array.from({ length: partes }, (_, i) => new Promise((ok, erro) => { const f = fork(__filename, ['px-parte', i, partes, ...process.argv.slice(3)]); f.on('error', erro); f.on('message', m => { Object.assign(novos, m); ok(); }); }))).then(() => {
    if (process.argv[3]) { for (const [k, v] of Object.entries(novos)) fs.writeFileSync(path.join(__dirname, 'aprovacao', k + '.png'), Buffer.from(v, 'base64')); return console.log('prova', Object.keys(novos).join(' ')); }
    const txt = fs.readFileSync(arq, 'utf8'), ini = txt.indexOf('{'), fim = txt.lastIndexOf('}') + 1, atual = JSON.parse(txt.slice(ini, fim));
    for (const k of Object.keys(novos)) if (!atual[k]) throw Error('código desconhecido ' + k);
    fs.writeFileSync(arq, txt.slice(0, ini) + JSON.stringify({ ...atual, ...novos }) + txt.slice(fim)); console.log('ok', Object.keys(novos).length, 'peças');
  });
} else if (require.main === module && process.argv[2] === 'px-parte') {
  const [i, n, ...so] = process.argv.slice(3), out = {}, os = require('os');
  armasPX().filter(r => !so.length || so.includes(r.codigo)).filter((_, k) => k % n === +i).forEach(r => {
    const { S, yaw } = pecaPX(r);
    salvar(paraImg(desenhar(S, yaw, 64)), 1, 'kromatike-' + r.codigo, os.tmpdir());
    const f = path.join(os.tmpdir(), 'kromatike-' + r.codigo + '.png'); out[r.codigo] = fs.readFileSync(f).toString('base64'); fs.unlinkSync(f);
  });
  process.send(out);
} else if (require.main === module && process.argv[2] === 'coluna') {
  const { carrega } = require('../docs/prototipo/comum.js'), [R] = carrega('src/regras.js'), cor = process.argv[3];
  process.send(modelos(R).map(m => { const { S, yaw } = m.faz(cor); return desenhar(S, yaw).px; }));
} else if (require.main === module) {
  const { carrega } = require('../docs/prototipo/comum.js');
  const [R] = carrega('src/regras.js');
  const prova = process.argv[2] === 'prova', cores = prova ? ['neutro'] : COLUNAS, so = process.argv.slice(3), lista = modelos(R).filter(m => !so.length || so.includes(m.chave));
  const porLinha = prova ? 10 : 1, W = prova ? porLinha * 52 : LADO * cores.length, H = prova ? Math.ceil(lista.length / porLinha) * 52 : LADO * lista.length;
  const folha = new Img(W, H);
  if (!prova) return Promise.all(cores.map((cor, c) => new Promise((ok, erro) => {
    const f = require('child_process').fork(__filename, ['coluna', cor]);
    f.on('error', erro); f.on('message', col => { col.forEach((px, i) => { const im = new Img(LADO, LADO); im.p = px; folha.blit(im, c * LADO, i * LADO); }); ok(); });
  }))).then(() => {
    salvar(folha, 1, 'itens', path.join(__dirname, 'ui'));
    fs.writeFileSync(path.join(__dirname, '../src/itens-arte.js'), `// Gerado por arte/itens.js: linha de cada modelo e coluna de cada cor em arte/ui/itens.png\nconst ITENS_ARTE = ${JSON.stringify({ lado: LADO, colunas: COLUNAS, linhas: Object.fromEntries(lista.map((m, i) => [m.chave, i])) })};\n`);
    console.log('ok', lista.length, 'modelos');
  });
  if (prova) folha.p.fill(hex('#1a1512'));
  lista.forEach((m, i) => cores.forEach((cor, c) => {
    const { S, yaw } = m.faz(cor), img = paraImg(desenhar(S, yaw));
    folha.blit(img, prova ? (i % porLinha) * 52 + 2 : c * LADO, prova ? Math.floor(i / porLinha) * 52 + 2 : i * LADO);
  }));
  salvar(folha, 2, 'itens', path.join(__dirname, 'aprovacao')); console.log(lista.map((m, i) => i + ':' + m.chave).join(' '));
}
module.exports = { peca, desenhar, deitar, nuvem, paraImg, LADO };
