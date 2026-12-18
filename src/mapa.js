// COLORBOX — mapa do mundo. Arquivo compartilhado entre o jogo (navegador) e o servidor.
// Tudo aqui é determinístico: com as mesmas sementes, todos veem o mesmo mapa,
// os mesmos monstros e os mesmos veios, e o servidor consegue conferir.

const MAP_SIZE = 56;        // mapa de 56 x 56 casas

// Tipos de casa
const T = { CHAO: 0, PEDRA: 1, ARVORE: 2, AGUA: 3, VEIO: 4, BIGORNA: 5 };
const BLOQUEIA = new Set([T.PEDRA, T.ARVORE, T.AGUA, T.VEIO, T.BIGORNA]);

// Gerador aleatório com semente: o mapa sai sempre igual.
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dentroDoMapa(x, y) {
  return x >= 0 && y >= 0 && x < MAP_SIZE && y < MAP_SIZE;
}

// ---------- Mapa ----------

function gerarMapa() {
  const rnd = mulberry32(20261217);
  const centro = Math.floor(MAP_SIZE / 2);
  const mapa = Array.from({ length: MAP_SIZE }, () => Array(MAP_SIZE).fill(T.CHAO));
  const longeDoInicio = (x, y, r) => Math.hypot(x - centro, y - centro) > r;

  // Lagos: alguns círculos irregulares
  for (let i = 0; i < 4; i++) {
    let cx, cy;
    do { cx = 6 + rnd() * (MAP_SIZE - 12); cy = 6 + rnd() * (MAP_SIZE - 12); }
    while (!longeDoInicio(cx, cy, 12));
    const raio = 3 + rnd() * 4;
    for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
      const ang = Math.atan2(y - cy, x - cx);
      const borda = raio * (1 + 0.25 * Math.sin(ang * 3 + i));
      if (Math.hypot(x - cx, y - cy) < borda) mapa[y][x] = T.AGUA;
    }
  }

  // Florestas: manchas densas no centro e ralas na borda
  for (let i = 0; i < 9; i++) {
    let cx, cy;
    do { cx = rnd() * MAP_SIZE; cy = rnd() * MAP_SIZE; } while (!longeDoInicio(cx, cy, 9));
    const raio = 3 + rnd() * 5;
    for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
      if (mapa[y][x] !== T.CHAO) continue;
      const d = Math.hypot(x - cx, y - cy) / raio;
      if (d < 1 && rnd() < 0.55 * (1 - d * 0.6)) mapa[y][x] = T.ARVORE;
    }
  }

  // Árvores e pedras soltas pelo campo
  for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
    if (mapa[y][x] !== T.CHAO) continue;
    const r = rnd();
    if (r < 0.025) mapa[y][x] = T.PEDRA;
    else if (r < 0.055) mapa[y][x] = T.ARVORE;
  }

  // Veios de minério: em casas livres, de preferência ao lado de pedras
  let veios = 0;
  for (let t = 0; t < 6000 && veios < 48; t++) {
    const x = 1 + Math.floor(rnd() * (MAP_SIZE - 2)), y = 1 + Math.floor(rnd() * (MAP_SIZE - 2));
    if (mapa[y][x] !== T.CHAO || !longeDoInicio(x, y, 4)) continue;
    const pertoDePedra = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => mapa[y + dy][x + dx] === T.PEDRA);
    if (!pertoDePedra && rnd() < 0.8) continue;
    mapa[y][x] = T.VEIO;
    veios++;
  }

  // Área inicial livre
  for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
    if (!longeDoInicio(x, y, 2.5)) mapa[y][x] = T.CHAO;
  }
  // Bigorna da cidade, perto de onde todos começam
  mapa[centro - 2][centro + 2] = T.BIGORNA;
  return mapa;
}

// Monstros: posição de origem e tipo. Quanto mais longe do centro, mais perigoso.
function listaMonstros(mapa) {
  const rnd = mulberry32(4242);
  const c = Math.floor(MAP_SIZE / 2);
  const lista = [];
  let tentativas = 0;
  while (lista.length < 16 && tentativas++ < 2000) {
    const x = 2 + Math.floor(rnd() * (MAP_SIZE - 4));
    const y = 2 + Math.floor(rnd() * (MAP_SIZE - 4));
    if (BLOQUEIA.has(mapa[y][x]) || Math.hypot(x - c, y - c) < 6) continue;
    if (lista.some((m) => Math.abs(m.x - x) + Math.abs(m.y - y) < 5)) continue;
    const d = Math.hypot(x - c, y - c), r = rnd();
    const tipo = d > 20 && r < 0.45 ? 'grande' : d > 13 && r < 0.6 ? 'borrao' : 'desbotado';
    lista.push({ x, y, tipo });
  }
  return lista;
}

// Veios: posição e tipo de minério
function listaVeios(mapa) {
  const rnd = mulberry32(9090);
  const c = Math.floor(MAP_SIZE / 2);
  const lista = [];
  for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
    if (mapa[y][x] !== T.VEIO) continue;
    const d = Math.hypot(x - c, y - c), r = rnd();
    lista.push({ x, y, tipo: d > 20 && r < 0.35 ? 'cristal' : d > 12 && r < 0.65 ? 'cobre' : 'ferro' });
  }
  return lista;
}
