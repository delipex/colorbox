// PRIZMAX — mapa do mundo. Arquivo compartilhado entre o jogo (navegador) e o servidor.
// Tudo aqui é determinístico: com as mesmas sementes, todos veem o mesmo mapa,
// os mesmos monstros e os mesmos veios, e o servidor consegue conferir.

const MAP_SIZE = 84;        // mapa de 84 x 84 casas

// Tipos de casa
const T = { CHAO: 0, PEDRA: 1, ARVORE: 2, AGUA: 3, VEIO: 4, BIGORNA: 5, SAIDA: 6, VENDEDOR: 7, CASA: 8, ESCULTOR: 9, ARTESA: 10 };
const BLOQUEIA = new Set([T.PEDRA, T.ARVORE, T.AGUA, T.VEIO, T.BIGORNA, T.VENDEDOR, T.CASA, T.ESCULTOR, T.ARTESA]);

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

// ---------- Grade hexagonal ----------
// Casas guardadas em linhas e colunas (x, y); as fileiras ímpares ficam deslocadas meia casa
// para a direita. Para contas de distância e linha usamos coordenadas axiais (q, r).
const HEX_DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]; // leste, nordeste, noroeste, oeste, sudoeste, sudeste
function paraAxial(x, y) { return { q: x - (y - (y & 1)) / 2, r: y }; }
function deAxial(q, r) { return { x: q + (r - (r & 1)) / 2, y: r }; }
function hexDist(a, b) {
  const A = paraAxial(a.x, a.y), B = paraAxial(b.x, b.y);
  const dq = A.q - B.q, dr = A.r - B.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}
function hexPasso(c, d, n = 1) {
  const A = paraAxial(c.x, c.y);
  return deAxial(A.q + HEX_DIRS[d][0] * n, A.r + HEX_DIRS[d][1] * n);
}
function hexVizinhos(c) { return HEX_DIRS.map((_, d) => hexPasso(c, d)); }
// direção (0 a 5) que mais aponta de "de" para "para"
function hexDirecao(de, para) {
  const A = paraAxial(de.x, de.y), B = paraAxial(para.x, para.y);
  const dq = B.q - A.q, dr = B.r - A.r;
  const vx = dq + dr / 2, vy = dr * 0.866;
  let melhor = 0, maior = -Infinity;
  HEX_DIRS.forEach(([q, r], i) => {
    const v = (q + r / 2) * vx + r * 0.866 * vy;
    if (v > maior + 1e-9) { maior = v; melhor = i; }
  });
  return melhor;
}
// a e b na mesma reta (um dos 6 eixos)? devolve a direção, ou -1
function hexEmLinha(a, b) {
  const A = paraAxial(a.x, a.y), B = paraAxial(b.x, b.y);
  const dq = B.q - A.q, dr = B.r - A.r;
  if (!dq && !dr) return -1;
  return (dq === 0 || dr === 0 || dq + dr === 0) ? hexDirecao(a, b) : -1;
}
function hexArredondar(q, r) {
  const s = -q - r;
  let rq = Math.round(q), rr = Math.round(r);
  const rs = Math.round(s);
  const eq = Math.abs(rq - q), er = Math.abs(rr - r), es = Math.abs(rs - s);
  if (eq > er && eq > es) rq = -rr - rs;
  else if (er > es) rr = -rq - rs;
  return deAxial(rq, rr);
}
// casas entre a e b, sem as pontas (para linha de visão)
function hexLinha(a, b) {
  const n = hexDist(a, b), A = paraAxial(a.x, a.y), B = paraAxial(b.x, b.y), res = [];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    res.push(hexArredondar(A.q + (B.q - A.q) * t + 1e-6, A.r + (B.r - A.r) * t + 2e-6));
  }
  return res;
}
// todas as casas até "raio" de distância (com o centro)
function hexRaio(c, raio) {
  const A = paraAxial(c.x, c.y), res = [];
  for (let dq = -raio; dq <= raio; dq++) {
    for (let dr = Math.max(-raio, -dq - raio); dr <= Math.min(raio, -dq + raio); dr++) res.push(deAxial(A.q + dq, A.r + dr));
  }
  return res;
}

// ---------- Regiões do mundo ----------
// Cada região é um mapa 84 x 84. Saídas na borda levam à região vizinha; a Cripta é uma dungeon.
const ZONAS = {
  clareira: { nome: 'Clareira Cinzenta', tema: 'campo', semente: 20261217, lagos: 6, florestas: 15, bigorna: true,
    monstros: { semente: 4242, qtd: 28, tipos: (d, r) => d > 28 && r < 0.45 ? 'grande' : d > 18 && r < 0.6 ? 'borrao' : 'desbotado' },
    veios: { semente: 9090, qtd: 72, tipos: (d, r) => d > 28 && r < 0.35 ? 'cristal' : d > 16 && r < 0.65 ? 'cobre' : 'ferro' },
    saidas: [{ lado: 'leste', para: 'bosque' }, { lado: 'sul', para: 'margem' }, { lado: 'oeste', para: 'brasaforte' }, { lado: 'norte', para: 'solaria' }] },
  bosque: { nome: 'Bosque das Cinzas', tema: 'bosque', semente: 3131, lagos: 2, florestas: 36,
    monstros: { semente: 5353, qtd: 30, tipos: (d, r) => r < 0.4 ? 'grande' : r < 0.8 ? 'borrao' : 'desbotado' },
    veios: { semente: 6161, qtd: 48, tipos: (d, r) => r < 0.4 ? 'cobre' : r < 0.6 ? 'cristal' : 'ferro' },
    saidas: [{ lado: 'oeste', para: 'clareira' }, { lado: 'leste', para: 'vesperia' }], entrada: { x: 66, y: 18, para: 'cripta' } },
  margem: { nome: 'Margem Anil', tema: 'margem', semente: 7171, lagos: 15, florestas: 7,
    monstros: { semente: 8383, qtd: 24, tipos: (d, r) => r < 0.55 ? 'borrao' : r < 0.8 ? 'desbotado' : 'grande' },
    veios: { semente: 9191, qtd: 60, tipos: (d, r) => r < 0.45 ? 'cobre' : r < 0.7 ? 'cristal' : 'ferro' },
    saidas: [{ lado: 'norte', para: 'clareira' }, { lado: 'sul', para: 'marefunda' }] },
  // cidades das cores: as únicas partes do mundo que ainda têm cor
  brasaforte: { nome: 'Brasaforte', tema: 'brasa', cidade: 'rubro', semente: 4141, bigorna: true, pocas: 11,
    monstros: { semente: 4343, qtd: 24, longe: 15, tipos: (d, r) => r < 0.5 ? 'salamandra' : 'cao_brasa' },
    veios: { semente: 4545, qtd: 40, tipos: (d, r) => r < 0.65 ? 'rubro' : 'ferro' },
    saidas: [{ lado: 'leste', para: 'clareira' }] },
  solaria: { nome: 'Solária', tema: 'sol', cidade: 'aureo', semente: 5151, bigorna: true, pocas: 5, chanceRocha: 0.025, chanceArvore: 0.07, templo: true,
    monstros: { semente: 5353, qtd: 24, longe: 15, tipos: (d, r) => r < 0.55 ? 'mariposa' : 'sentinela' },
    veios: { semente: 5555, qtd: 38, tipos: (d, r) => r < 0.65 ? 'ambar' : 'cobre' },
    saidas: [{ lado: 'sul', para: 'clareira' }] },
  marefunda: { nome: 'Maré Funda', tema: 'mar', cidade: 'anil', semente: 6161, bigorna: true, pocas: 4, chanceRocha: 0.035, chanceArvore: 0.06, templo: true, mar: true,
    monstros: { semente: 6363, qtd: 24, longe: 15, tipos: (d, r) => r < 0.5 ? 'caranguejo' : 'espirito' },
    veios: { semente: 6565, qtd: 38, tipos: (d, r) => r < 0.65 ? 'sal' : 'ferro' },
    saidas: [{ lado: 'norte', para: 'margem' }] },
  vesperia: { nome: 'Vespéria', tema: 'vesp', cidade: 'violeta', semente: 7171, bigorna: true, pocas: 14, chanceRocha: 0.035, chanceArvore: 0.08, templo: true,
    monstros: { semente: 7373, qtd: 24, longe: 15, tipos: (d, r) => r < 0.5 ? 'sombra' : 'aranha' },
    veios: { semente: 7575, qtd: 38, tipos: (d, r) => r < 0.65 ? 'ametista' : 'cristal' },
    saidas: [{ lado: 'oeste', para: 'bosque' }] },
  cripta: { nome: 'Cripta Desbotada', tema: 'cripta', semente: 1111, dungeon: true,
    monstros: { semente: 2222 }, veios: { semente: 3333, qtd: 10, tipos: () => 'cristal' } },
};
const ZONA_INICIAL = 'clareira';

const LADOS = {
  leste: (m) => ({ portal: [[MAP_SIZE - 1, m - 1], [MAP_SIZE - 1, m], [MAP_SIZE - 1, m + 1]], chega: { x: MAP_SIZE - 5, y: m } }),
  oeste: (m) => ({ portal: [[0, m - 1], [0, m], [0, m + 1]], chega: { x: 4, y: m } }),
  sul: (m) => ({ portal: [[m - 1, MAP_SIZE - 1], [m, MAP_SIZE - 1], [m + 1, MAP_SIZE - 1]], chega: { x: m, y: MAP_SIZE - 5 } }),
  norte: (m) => ({ portal: [[m - 1, 0], [m, 0], [m + 1, 0]], chega: { x: m, y: 4 } }),
};
const OPOSTO = { leste: 'oeste', oeste: 'leste', norte: 'sul', sul: 'norte' };

// abre um caminho livre (2 casas de largura) entre dois pontos
function abrirCaminho(mapa, de, para) {
  let x = de.x, y = de.y;
  for (let i = 0; i < 800 && (x !== para.x || y !== para.y); i++) {
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) {
      const cx = x + dx, cy = y + dy;
      if (dentroDoMapa(cx, cy) && ![T.SAIDA, T.BIGORNA, T.VENDEDOR, T.ESCULTOR, T.ARTESA].includes(mapa[cy][cx])) mapa[cy][cx] = T.CHAO;
    }
    if (x !== para.x && (y === para.y || i % 2)) x += Math.sign(para.x - x); else y += Math.sign(para.y - y);
  }
}

function gerarCampo(cfg) {
  const rnd = mulberry32(cfg.semente);
  const centro = Math.floor(MAP_SIZE / 2);
  const mapa = Array.from({ length: MAP_SIZE }, () => Array(MAP_SIZE).fill(T.CHAO));
  const longeDoInicio = (x, y, r) => Math.hypot(x - centro, y - centro) > r;

  // Lagos: alguns círculos irregulares
  for (let i = 0; i < cfg.lagos; i++) {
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
  // Florestas: manchas densas
  for (let i = 0; i < cfg.florestas; i++) {
    let cx, cy;
    do { cx = rnd() * MAP_SIZE; cy = rnd() * MAP_SIZE; } while (!longeDoInicio(cx, cy, 9));
    const raio = 3 + rnd() * 5;
    for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
      if (mapa[y][x] !== T.CHAO) continue;
      const d = Math.hypot(x - cx, y - cy) / raio;
      if (d < 1 && rnd() < 0.55 * (1 - d * 0.6)) mapa[y][x] = T.ARVORE;
    }
  }
  // Árvores e pedras soltas
  for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
    if (mapa[y][x] !== T.CHAO) continue;
    const r = rnd();
    if (r < 0.025) mapa[y][x] = T.PEDRA;
    else if (r < 0.055) mapa[y][x] = T.ARVORE;
  }
  // Veios de minério: em casas livres, de preferência ao lado de pedras
  let veios = 0;
  for (let t = 0; t < 6000 && veios < cfg.veios.qtd; t++) {
    const x = 1 + Math.floor(rnd() * (MAP_SIZE - 2)), y = 1 + Math.floor(rnd() * (MAP_SIZE - 2));
    if (mapa[y][x] !== T.CHAO || !longeDoInicio(x, y, 4)) continue;
    const pertoDePedra = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => mapa[y + dy][x + dx] === T.PEDRA);
    if (!pertoDePedra && rnd() < 0.8) continue;
    mapa[y][x] = T.VEIO;
    veios++;
  }
  // Área inicial livre (praça central mais ampla)
  const raioPraca = cfg.bigorna ? 4.3 : 2.8;
  for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) if (!longeDoInicio(x, y, raioPraca)) mapa[y][x] = T.CHAO;
  if (cfg.bigorna) {
    mapa[centro - 3][centro + 3] = T.BIGORNA;
    mapa[centro - 3][centro - 3] = T.ESCULTOR;
    mapa[centro + 3][centro + 3] = T.ARTESA;
    mapa[centro + 3][centro - 3] = T.VENDEDOR;
  }
  return mapa;
}

// estradas visuais nos mapas de campo/bosque/margem: ligam a praça central aos portais
function estradaDoCampo(x, y, cfg) {
  if (!cfg || cfg.cidade || cfg.dungeon) return false;
  const c = Math.floor(MAP_SIZE / 2);
  if (cfg.bigorna && Math.hypot(x - c, y - c) <= 4.3) return true;
  for (const s of cfg.saidas || []) {
    if (s.lado === 'norte' && y <= c && Math.abs(x - c) <= 1) return true;
    if (s.lado === 'sul'   && y >= c && Math.abs(x - c) <= 1) return true;
    if (s.lado === 'oeste' && x <= c && Math.abs(y - c) <= 1) return true;
    if (s.lado === 'leste' && x >= c && Math.abs(y - c) <= 1) return true;
  }
  return false;
}

// ruas da cidade: praça, avenida no meio e ruas a cada 4 fileiras (o desenho usa a mesma regra)
function ruaDaCidade(x, y, c) {
  const d = Math.hypot(x - c, y - c);
  return d < 3.5 || (d < 12.4 && ((y - c) % 4 === 0 || Math.abs(x - c) <= 1));
}
function gerarCidade(cfg) {
  const rnd = mulberry32(cfg.semente);
  const c = Math.floor(MAP_SIZE / 2);
  const mapa = Array.from({ length: MAP_SIZE }, () => Array(MAP_SIZE).fill(T.CHAO));
  const dist = (x, y) => Math.hypot(x - c, y - c);
  // lava em poças fora da cidade
  for (let i = 0; i < (cfg.pocas ?? 7); i++) {
    let cx, cy;
    do { cx = 5 + rnd() * (MAP_SIZE - 10); cy = 5 + rnd() * (MAP_SIZE - 10); } while (dist(cx, cy) < 16);
    const raio = 2.5 + rnd() * 3.5;
    for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
      const ang = Math.atan2(y - cy, x - cx);
      if (Math.hypot(x - cx, y - cy) < raio * (1 + 0.3 * Math.sin(ang * 3 + i))) mapa[y][x] = T.AGUA;
    }
  }
  // mar ao sul: gelo que ninguém atravessa, com a costa recortada
  if (cfg.mar) for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
    const costa = MAP_SIZE - 13 + Math.round(2 * Math.sin(x * 0.45) + Math.sin(x * 1.3));
    if (y >= costa) mapa[y][x] = T.AGUA;
  }
  // rochas e árvores
  for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
    if (mapa[y][x] !== T.CHAO || dist(x, y) < 14.5) continue;
    const r = rnd();
    const cr = cfg.chanceRocha ?? 0.06, ca = cfg.chanceArvore ?? 0.04;
    if (r < cr) mapa[y][x] = T.PEDRA; else if (r < cr + ca) mapa[y][x] = T.ARVORE;
  }
  // casas enfileiradas dos dois lados das ruas (fileiras ímpares), avenida no meio e praça livre
  for (let y = c - 11; y <= c + 11; y++) for (let x = c - 11; x <= c + 11; x++) {
    const d = dist(x, y);
    if (d > 11.2 || d < 4) continue;
    if (ruaDaCidade(x, y, c)) continue;
    if (((y - c) & 1) === 1 && ((x - c) & 1) === 0 && rnd() < 0.88) mapa[y][x] = T.CASA;
  }
  // muro de rocha em volta, com portões nos quatro lados
  for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
    const d = dist(x, y);
    if (d > 12.6 && d < 13.6 && Math.abs(x - c) > 1 && Math.abs(y - c) > 1) mapa[y][x] = T.PEDRA;
  }
  // veios nas rochas de fora
  let veios = 0;
  for (let t = 0; t < 6000 && veios < cfg.veios.qtd; t++) {
    const x = 1 + Math.floor(rnd() * (MAP_SIZE - 2)), y = 1 + Math.floor(rnd() * (MAP_SIZE - 2));
    if (mapa[y][x] !== T.CHAO || dist(x, y) < 14) continue;
    mapa[y][x] = T.VEIO; veios++;
  }
  for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) if (dist(x, y) < 3.2) mapa[y][x] = T.CHAO;
  if (cfg.bigorna) {
    mapa[c - 2][c + 2] = T.BIGORNA;
    mapa[c - 2][c - 2] = T.ESCULTOR;
    mapa[c + 2][c + 2] = T.ARTESA;
  }
  // templo no fim da avenida, ao norte da praça
  if (cfg.templo) { mapa[c - 6][c] = T.CASA; mapa[c - 6][c - 1] = T.CASA; mapa[c - 6][c + 1] = T.CASA; }
  return mapa;
}
// posição do templo (o desenho usa a do meio)
function temploDaCidade(c) { return { x: c, y: c - 6 }; }

// Dungeon: salas em sequência ligadas por corredores, cercadas de paredes de pedra
function gerarCripta(cfg) {
  const rnd = mulberry32(cfg.semente);
  const mapa = Array.from({ length: MAP_SIZE }, () => Array(MAP_SIZE).fill(T.PEDRA));
  const salas = [
    { x: 10, y: 62, w: 12, h: 10 },  // entrada
    { x: 14, y: 34, w: 15, h: 13 },
    { x: 42, y: 44, w: 16, h: 13 },
    { x: 50, y: 12, w: 18, h: 15 },  // sala do chefe
  ];
  for (const s of salas) for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) mapa[y][x] = T.CHAO;
  const meio = (s) => ({ x: s.x + Math.floor(s.w / 2), y: s.y + Math.floor(s.h / 2) });
  for (let i = 0; i < salas.length - 1; i++) abrirCaminho(mapa, meio(salas[i]), meio(salas[i + 1]));
  // pilares e escombros dentro das salas
  for (const s of salas.slice(1)) for (let k = 0; k < 5; k++) {
    const x = s.x + 1 + Math.floor(rnd() * (s.w - 2)), y = s.y + 1 + Math.floor(rnd() * (s.h - 2));
    const m = meio(s);
    if (Math.abs(x - m.x) + Math.abs(y - m.y) > 2) mapa[y][x] = T.PEDRA;
  }
  // veios de cristal nas paredes das salas do meio
  let v = 0;
  for (let t = 0; t < 2000 && v < cfg.veios.qtd; t++) {
    const s = salas[1 + Math.floor(rnd() * 2)];
    const x = s.x + Math.floor(rnd() * s.w), y = s.y;
    if (mapa[y][x] === T.CHAO && mapa[y - 1][x] === T.PEDRA) { mapa[y][x] = T.VEIO; v++; }
  }
  return { mapa, salas };
}

// Gera a região: mapa, portais (saídas) e o ponto de chegada padrão
function gerarZona(id) {
  const cfg = ZONAS[id] || ZONAS[ZONA_INICIAL];
  const m = Math.floor(MAP_SIZE / 2);
  const portais = [];
  let mapa, inicio = { x: m, y: m }, salas = null;
  if (cfg.dungeon) {
    const d = gerarCripta(cfg);
    mapa = d.mapa; salas = d.salas;
    const e = d.salas[0];
    inicio = { x: e.x + 4, y: e.y + 3 };
    // portal de volta ao Bosque, no canto da sala de entrada
    const px = e.x + 1, py = e.y + e.h - 2;
    mapa[py][px] = T.SAIDA;
    portais.push({ x: px, y: py, para: 'bosque', chega: entradaDe('bosque').saida });
  } else {
    mapa = cfg.cidade ? gerarCidade(cfg) : gerarCampo(cfg);
    for (const s of cfg.saidas || []) {
      const l = LADOS[s.lado](m);
      for (const [x, y] of l.portal) { mapa[y][x] = T.SAIDA; portais.push({ x, y, para: s.para, chega: LADOS[OPOSTO[s.lado]](m).chega }); }
      abrirCaminho(mapa, { x: m, y: m }, l.chega);
      abrirCaminho(mapa, l.chega, { x: l.portal[1][0], y: l.portal[1][1] });
    }
    if (cfg.entrada) {
      const { x, y } = cfg.entrada;
      for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) mapa[y + dy][x + dx] = T.CHAO;
      mapa[y][x] = T.SAIDA;
      abrirCaminho(mapa, { x: m, y: m }, { x, y: y + 1 });
      const destino = gerarCripta(ZONAS[cfg.entrada.para]).salas[0];
      portais.push({ x, y, para: cfg.entrada.para, chega: { x: destino.x + 4, y: destino.y + 3 }, dungeon: true });
    }
  }
  return { id, cfg, mapa, portais, inicio, salas };
}
// onde se chega ao sair da dungeon para o Bosque (ao lado da entrada)
function entradaDe(id) {
  const e = ZONAS[id].entrada;
  return { saida: { x: e.x, y: e.y + 2 } };
}

// mapa da região inicial (compatibilidade)
function gerarMapa(id = ZONA_INICIAL) { return gerarZona(id).mapa; }

// Monstros da região: posição e tipo. Na Cripta, por sala, com o chefe na última.
function listaMonstros(mapa, id = ZONA_INICIAL) {
  const cfg = ZONAS[id] || ZONAS[ZONA_INICIAL];
  const rnd = mulberry32(cfg.monstros.semente);
  const lista = [];
  if (cfg.dungeon) {
    const salas = gerarCripta(cfg).salas;
    const meio = (s) => ({ x: s.x + Math.floor(s.w / 2), y: s.y + Math.floor(s.h / 2) });
    const porSala = [[], ['grande', 'borrao', 'borrao'], ['grande', 'grande', 'borrao', 'borrao']];
    salas.forEach((s, i) => {
      for (const tipo of porSala[i] || []) {
        for (let t = 0; t < 200; t++) {
          const x = s.x + 1 + Math.floor(rnd() * (s.w - 2)), y = s.y + 1 + Math.floor(rnd() * (s.h - 2));
          if (BLOQUEIA.has(mapa[y][x]) || lista.some((m) => hexDist(m, { x, y }) < 3)) continue;
          lista.push({ x, y, tipo }); break;
        }
      }
    });
    const chefe = meio(salas[salas.length - 1]);
    lista.push({ x: chefe.x, y: chefe.y, tipo: 'arauto' });
    return lista;
  }
  const c = Math.floor(MAP_SIZE / 2);
  let tentativas = 0;
  while (lista.length < cfg.monstros.qtd && tentativas++ < 6000) {
    const x = 2 + Math.floor(rnd() * (MAP_SIZE - 4));
    const y = 2 + Math.floor(rnd() * (MAP_SIZE - 4));
    if (BLOQUEIA.has(mapa[y][x]) || mapa[y][x] === T.SAIDA || Math.hypot(x - c, y - c) < (cfg.monstros.longe || 6)) continue;
    if (lista.some((m) => hexDist(m, { x, y }) < 5)) continue;
    const d = Math.hypot(x - c, y - c), r = rnd();
    lista.push({ x, y, tipo: cfg.monstros.tipos(d, r) });
  }
  return lista;
}

// Veios da região: posição e tipo de minério
function listaVeios(mapa, id = ZONA_INICIAL) {
  const cfg = ZONAS[id] || ZONAS[ZONA_INICIAL];
  const rnd = mulberry32(cfg.veios.semente);
  const c = Math.floor(MAP_SIZE / 2);
  const lista = [];
  for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
    if (mapa[y][x] !== T.VEIO) continue;
    const d = Math.hypot(x - c, y - c), r = rnd();
    lista.push({ x, y, tipo: cfg.veios.tipos(d, r) });
  }
  return lista;
}
