// @ts-nocheck
// ARQUIVO GERADO por supabase/montar-funcao.js: não edite à mão.
import { createClient } from 'npm:@supabase/supabase-js@2';

// ===== src/mapa.js =====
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


// ===== src/regras.js =====
// COLORBOX — regras do jogo, sem nada de desenho.
// Ficam separadas de propósito: mais tarde este mesmo código roda no servidor
// (Supabase Edge Function), e o navegador só mostra o resultado. Assim ninguém trapaceia.

const REGRAS = (() => {
  const ARENA = 11;           // arena de 11 x 11 casas
  const TEMPO_TURNO = 30;     // segundos
  const NIVEL_MAX = 20;
  const PONTOS_POR_NIVEL = 3;

  // Tipos de casa (iguais aos do mapa)
  const CHAO = 0, PEDRA = 1, ARVORE = 2, AGUA = 3, VEIO = 4, BIGORNA = 5;
  const bloqueiaPasso = (t) => t === PEDRA || t === ARVORE || t === AGUA || t === VEIO || t === BIGORNA;
  const bloqueiaVisao = (t) => t === PEDRA || t === ARVORE || t === VEIO || t === BIGORNA;

  // ---------- Matizes (ordem do círculo cromático) ----------
  const MATIZES = ['rubro', 'ambar', 'aureo', 'verdete', 'anil', 'violeta'];
  const INFO_MATIZ = {
    rubro:   { nome: 'Rubro',   cor: 0xc8323c, bonus: 'Roubo de vida (+1,5% por ponto)' },
    ambar:   { nome: 'Âmbar',   cor: 0xe08a2c, bonus: 'Chance de crítico (+1% por ponto)' },
    aureo:   { nome: 'Áureo',   cor: 0xe6c840, bonus: 'Cura (+3% por ponto)' },
    verdete: { nome: 'Verdete', cor: 0x3f9a6a, bonus: 'Menos dano recebido (+1% por ponto, até 30%)' },
    anil:    { nome: 'Anil',    cor: 0x3a5fc0, bonus: 'Alcance (+1 a cada 10 pontos)' },
    violeta: { nome: 'Violeta', cor: 0x8a4fb0, bonus: 'Efeitos: sangramento, lentidão e escudo (+2% por ponto)' },
  };
  function vizinhas(a, b) {
    const d = Math.abs(MATIZES.indexOf(a) - MATIZES.indexOf(b));
    return d === 1 || d === MATIZES.length - 1;
  }

  // ---------- Classes e habilidades ----------
  // alvo: 'inimigo' (um inimigo), 'si' (o próprio), 'casa' (casa livre), 'area' (todos ao redor)
  const HABILIDADES = {
    // Guardião
    golpeEscudo: { nome: 'Golpe de escudo', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [7, 10], empurrar: 1, desc: 'Bate e empurra 1 casa.' },
    muralha:     { nome: 'Muralha',         custo: 3, alvo: 'si', escudo: [12, 16], desc: 'Escudo que absorve dano até seu próximo turno.' },
    desafio:     { nome: 'Desafio',         custo: 2, alvo: 'inimigo', alcance: [1, 3], visao: true, dano: [3, 5], lentidao: 3, desc: 'O alvo perde 3 de energia no próximo turno.' },
    investida:   { nome: 'Investida',       custo: 4, alvo: 'inimigo', alcance: [2, 4], linha: true, dano: [8, 11], avancar: true, desc: 'Corre em linha reta até o alvo e bate.' },
    // Lâmina
    corte:       { nome: 'Corte',           custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [10, 14], desc: 'Golpe forte ao lado.' },
    avanco:      { nome: 'Avanço',          custo: 2, alvo: 'casa', alcance: [2, 3], linha: true, desc: 'Salta 2 ou 3 casas em linha reta.' },
    redemoinho:  { nome: 'Redemoinho',      custo: 5, alvo: 'area', dano: [9, 13], desc: 'Acerta todos ao redor, diagonais incluídas.' },
    sangrar:     { nome: 'Sangrar',         custo: 4, alvo: 'inimigo', alcance: [1, 1], dano: [5, 7], sangramento: { dano: 5, turnos: 2 }, desc: 'Ferida que causa 5 de dano por 2 turnos.' },
    // Atirador
    flecha:      { nome: 'Flecha',          custo: 3, alvo: 'inimigo', alcance: [1, 6], visao: true, dano: [7, 10], desc: 'Tiro de média distância.' },
    tiroPreciso: { nome: 'Tiro preciso',    custo: 5, alvo: 'inimigo', alcance: [3, 7], visao: true, dano: [12, 16], desc: 'Tiro forte, só de longe.' },
    recuar:      { nome: 'Recuar',          custo: 2, alvo: 'casa', alcance: [1, 2], caminhoMax: 2, desc: 'Anda até 2 casas por 2 de energia.' },
    tiroImpacto: { nome: 'Tiro de impacto', custo: 4, alvo: 'inimigo', alcance: [2, 5], visao: true, dano: [5, 7], empurrar: 2, desc: 'Empurra o alvo 2 casas.' },
    // Tecelão
    fio:         { nome: 'Fio de cor',      custo: 3, alvo: 'inimigo', alcance: [1, 4], visao: true, dano: [7, 10], desc: 'Fio colorido que corta à distância.' },
    restaurar:   { nome: 'Restaurar',       custo: 3, alvo: 'si', cura: [11, 15], desc: 'Recupera vida.' },
    enredar:     { nome: 'Enredar',         custo: 4, alvo: 'inimigo', alcance: [1, 5], visao: true, dano: [4, 6], lentidao: 3, desc: 'Prende: o alvo perde 3 de energia no próximo turno.' },
    drenar:      { nome: 'Drenar',          custo: 4, alvo: 'inimigo', alcance: [1, 3], visao: true, dano: [6, 9], curaPct: 0.5, desc: 'Causa dano e cura metade.' },
  };

  const CLASSES = {
    guardiao: { nome: 'Guardião', vida: 60, habilidades: ['golpeEscudo', 'muralha', 'desafio', 'investida'] },
    lamina:   { nome: 'Lâmina',   vida: 50, habilidades: ['corte', 'avanco', 'redemoinho', 'sangrar'] },
    atirador: { nome: 'Atirador', vida: 52, habilidades: ['flecha', 'tiroPreciso', 'recuar', 'tiroImpacto'] },
    tecelao:  { nome: 'Tecelão',  vida: 50, habilidades: ['fio', 'restaurar', 'enredar', 'drenar'] },
  };

  const MONSTROS = {
    desbotado: { nome: 'Desbotado',        nivel: 1, vida: 45,  energia: 8, xp: 20,
                 ataque: { nome: 'Mordida',   custo: 3, alcance: [1, 1], dano: [7, 11] } },
    borrao:    { nome: 'Borrão',           nivel: 3, vida: 58,  energia: 8, xp: 35,
                 ataque: { nome: 'Cuspe cinza', custo: 4, alcance: [2, 4], visao: true, dano: [9, 12] } },
    grande:    { nome: 'Desbotado Grande', nivel: 5, vida: 95,  energia: 8, xp: 70,
                 ataque: { nome: 'Esmagar',   custo: 3, alcance: [1, 1], dano: [10, 14] } },
  };

  // ---------- Progressão ----------

  function xpParaSubir(nivel) { return Math.round(50 * Math.pow(1.35, nivel - 1)); }

  // Preenche campos que podem faltar (personagens antigos ou SQL ainda não rodado)
  function normalizar(p) {
    return {
      ...p,
      nivel: p.nivel || 1,
      xp: p.xp || 0,
      pontos_livres: p.pontos_livres ?? 0,
      matizes: p.matizes || {},
      inventario: { materiais: {}, itens: [], ...(p.inventario || {}) },
      equipados: p.equipados || {},
      estado_servidor: p.estado_servidor || {},
      profissoes: {
        minerador: { nivel: 1, xp: 0 }, ferreiro: { nivel: 1, xp: 0 },
        ...(p.profissoes || {}),
      },
    };
  }

  function ganharXp(p, xp) {
    let subiu = 0;
    p.xp += xp;
    while (p.nivel < NIVEL_MAX && p.xp >= xpParaSubir(p.nivel)) {
      p.xp -= xpParaSubir(p.nivel);
      p.nivel += 1;
      p.pontos_livres += PONTOS_POR_NIVEL;
      subiu += 1;
    }
    if (p.nivel >= NIVEL_MAX) p.xp = 0;
    return subiu;
  }

  // Matizes com pontos, da maior para a menor
  function matizesUsadas(p) {
    return Object.entries(p.matizes || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  }

  function podeInvestir(p, matiz) {
    if (p.pontos_livres <= 0 || !MATIZES.includes(matiz)) return false;
    const usadas = matizesUsadas(p).map(([m]) => m);
    return usadas.includes(matiz) || usadas.length < 2; // limite de 2 matizes
  }

  function investir(p, matiz) {
    if (!podeInvestir(p, matiz)) return false;
    p.matizes = { ...p.matizes, [matiz]: (p.matizes[matiz] || 0) + 1 };
    p.pontos_livres -= 1;
    return true;
  }

  function redistribuir(p) {
    const total = Object.values(p.matizes || {}).reduce((s, v) => s + v, 0);
    p.matizes = {};
    p.pontos_livres += total;
  }

  // Números do personagem, a partir de classe, nível e matizes
  function atributos(p) {
    p = normalizar(p);
    const eq = bonusEquipamento(p);
    const m = { ...p.matizes };
    // Pingente: pontos extras só valem numa matiz que você já usa
    for (const [mz, v] of Object.entries(eq.matiz)) if (m[mz] > 0) m[mz] += v;
    const usadas = matizesUsadas({ matizes: m });
    const [prim, sec] = usadas;
    const sinergia = prim && sec && vizinhas(prim[0], sec[0]);
    const pPrim = prim ? prim[1] : 0, pSec = sec ? sec[1] : 0;
    return {
      vidaMax: CLASSES[p.classe].vida + 5 * (p.nivel - 1) + eq.vida,
      energiaMax: 10 + Math.floor((p.nivel - 1) / 5),
      multDano: (1 + 0.03 * pPrim + 0.015 * pSec + eq.dano) * (sinergia ? 1.1 : 1),
      roubo: 0.015 * (m.rubro || 0),
      critico: 0.05 + 0.01 * (m.ambar || 0) + eq.critico,
      multCura: 1 + 0.03 * (m.aureo || 0),
      reducao: Math.min(0.35, 0.01 * (m.verdete || 0) + eq.reducao),
      alcanceExtra: Math.floor((m.anil || 0) / 10),
      multEfeito: 1 + 0.02 * (m.violeta || 0),
      primaria: prim ? prim[0] : null,
      sinergia: !!sinergia,
    };
  }

  // ---------- Materiais, profissões e itens (etapa 5) ----------

  const MATERIAIS = {
    ferro:   { nome: 'Minério de ferro' },
    cobre:   { nome: 'Minério de cobre' },
    cristal: { nome: 'Cristal de cor' },
    po:      { nome: 'Pó cinza' },
    tinta:   { nome: 'Tinta escura' },
    nucleo:  { nome: 'Núcleo desbotado' },
  };

  // nivel = nível de Minerador necessário
  const VEIOS = {
    ferro:   { nome: 'Veio de ferro',   material: 'ferro',   qtd: [1, 2], nivel: 1, xp: 10 },
    cobre:   { nome: 'Veio de cobre',   material: 'cobre',   qtd: [1, 2], nivel: 4, xp: 18 },
    cristal: { nome: 'Veio de cristal', material: 'cristal', qtd: [1, 1], nivel: 8, xp: 30 },
  };

  const DROPS = {
    desbotado: [{ material: 'po', qtd: [1, 2], chance: 1 }],
    borrao:    [{ material: 'po', qtd: [1, 2], chance: 1 }, { material: 'tinta', qtd: [1, 2], chance: 0.8 }],
    grande:    [{ material: 'po', qtd: [2, 3], chance: 1 }, { material: 'tinta', qtd: [1, 2], chance: 0.6 }, { material: 'nucleo', qtd: [1, 1], chance: 0.7 }],
  };

  const SLOTS = { arma: 'Arma', armadura: 'Armadura', amuleto: 'Amuleto' };

  // nivel = nível de Ferreiro necessário. Atributos: faixa sorteada na hora de forjar.
  const RECEITAS = {
    gumeFerro:       { nome: 'Gume de ferro',      slot: 'arma',     nivel: 1, custo: { ferro: 5, po: 2 },               atributos: { dano: [0.05, 0.10] }, xp: 25, base: 'ferro' },
    couracaFerro:    { nome: 'Couraça de ferro',   slot: 'armadura', nivel: 1, custo: { ferro: 6, po: 2 },               atributos: { vida: [6, 12] }, xp: 25, base: 'ferro' },
    anelCobre:       { nome: 'Anel de cobre',      slot: 'amuleto',  nivel: 3, custo: { cobre: 4, tinta: 2 },            atributos: { critico: [0.02, 0.04] }, xp: 40, base: 'cobre' },
    gumeCobre:       { nome: 'Gume de cobre',      slot: 'arma',     nivel: 5, custo: { cobre: 6, tinta: 3, nucleo: 1 }, atributos: { dano: [0.12, 0.18] }, xp: 60, base: 'cobre' },
    couracaCobre:    { nome: 'Couraça de cobre',   slot: 'armadura', nivel: 5, custo: { cobre: 8, nucleo: 1 },           atributos: { vida: [14, 22], reducao: [0.02, 0.04] }, xp: 60, base: 'cobre' },
    pingenteCristal: { nome: 'Pingente de cristal', slot: 'amuleto', nivel: 8, custo: { cristal: 3, nucleo: 2 },         atributos: { matiz: [3, 5], critico: [0.01, 0.02] }, xp: 90, base: 'cristal' },
  };
  const APRIMORAMENTO_MAX = 3;

  const NOME_ATRIBUTO = {
    dano: (v) => `+${Math.round(v * 100)}% dano`,
    vida: (v) => `+${Math.round(v)} vida`,
    critico: (v) => `+${(v * 100).toFixed(1).replace('.0', '')}% crítico`,
    reducao: (v) => `-${(v * 100).toFixed(1).replace('.0', '')}% dano recebido`,
    matiz: (v, item) => `+${Math.round(v)} pontos em ${INFO_MATIZ[item.matiz]?.nome || 'matiz'}`,
  };

  function xpProfissao(nivel) { return Math.round(40 * Math.pow(1.3, nivel - 1)); }

  function ganharXpProfissao(p, prof, xp) {
    const pr = p.profissoes[prof];
    let subiu = 0;
    pr.xp += xp;
    while (pr.nivel < NIVEL_MAX && pr.xp >= xpProfissao(pr.nivel)) {
      pr.xp -= xpProfissao(pr.nivel);
      pr.nivel += 1;
      subiu += 1;
    }
    return subiu;
  }

  function adicionarMaterial(p, material, qtd) {
    p.inventario.materiais[material] = (p.inventario.materiais[material] || 0) + qtd;
  }

  function temMateriais(p, custo) {
    return Object.entries(custo).every(([m, q]) => (p.inventario.materiais[m] || 0) >= q);
  }

  function gastarMateriais(p, custo) {
    for (const [m, q] of Object.entries(custo)) p.inventario.materiais[m] -= q;
  }

  // Minerar um veio: devolve { material, qtd, xp, subiu } ou { erro }
  function minerar(p, tipoVeio, rnd) {
    const v = VEIOS[tipoVeio];
    if (p.profissoes.minerador.nivel < v.nivel) return { erro: `Precisa de Minerador nível ${v.nivel}.` };
    const qtd = sortear(rnd, v.qtd);
    adicionarMaterial(p, v.material, qtd);
    const subiu = ganharXpProfissao(p, 'minerador', v.xp);
    return { material: v.material, qtd, xp: v.xp, subiu };
  }

  function sortearDrops(tipoMonstro, rnd) {
    const res = {};
    for (const d of DROPS[tipoMonstro] || []) {
      if (rnd() < d.chance) res[d.material] = (res[d.material] || 0) + sortear(rnd, d.qtd);
    }
    return res;
  }

  // Valor efetivo de um atributo, contando o aprimoramento (+15% por nível)
  function valorItem(item, chave) {
    return (item.atributos[chave] || 0) * (1 + 0.15 * (item.aprimoramento || 0));
  }

  function descreverItem(item) {
    return Object.keys(item.atributos).map((k) => NOME_ATRIBUTO[k](valorItem(item, k), item)).join(', ');
  }

  function podeForjar(p, receitaId) {
    const r = RECEITAS[receitaId];
    if (!r) return 'Receita desconhecida.';
    if (p.profissoes.ferreiro.nivel < r.nivel) return `Precisa de Ferreiro nível ${r.nivel}.`;
    if (!temMateriais(p, r.custo)) return 'Faltam materiais.';
    return null;
  }

  function forjar(p, receitaId, rnd) {
    const erro = podeForjar(p, receitaId);
    if (erro) return { erro };
    const r = RECEITAS[receitaId];
    gastarMateriais(p, r.custo);
    const atrib = {};
    for (const [k, [a, b]] of Object.entries(r.atributos)) {
      const v = a + rnd() * (b - a);
      atrib[k] = k === 'vida' || k === 'matiz' ? Math.round(v) : Math.round(v * 1000) / 1000;
    }
    const usadas = matizesUsadas(p).map(([m]) => m);
    const item = {
      id: Date.now().toString(36) + Math.floor(rnd() * 1e6).toString(36),
      receita: receitaId, nome: r.nome, slot: r.slot, atributos: atrib, aprimoramento: 0,
    };
    if (atrib.matiz) item.matiz = usadas[0] || MATIZES[Math.floor(rnd() * MATIZES.length)];
    p.inventario.itens.push(item);
    const subiu = ganharXpProfissao(p, 'ferreiro', r.xp);
    return { item, xp: r.xp, subiu };
  }

  function custoAprimorar(item) {
    const r = RECEITAS[item.receita];
    const n = (item.aprimoramento || 0) + 1;
    return { [r.base]: 3 * n, po: n };
  }

  function aprimorar(p, itemId) {
    const item = p.inventario.itens.find((i) => i.id === itemId);
    if (!item) return { erro: 'Item não encontrado.' };
    if ((item.aprimoramento || 0) >= APRIMORAMENTO_MAX) return { erro: 'Já está no máximo (+3).' };
    const custo = custoAprimorar(item);
    if (!temMateriais(p, custo)) return { erro: 'Faltam materiais.' };
    gastarMateriais(p, custo);
    item.aprimoramento = (item.aprimoramento || 0) + 1;
    const subiu = ganharXpProfissao(p, 'ferreiro', 15 * item.aprimoramento);
    return { item, subiu };
  }

  function equipar(p, itemId) {
    const item = p.inventario.itens.find((i) => i.id === itemId);
    if (!item) return false;
    p.equipados = { ...p.equipados, [item.slot]: itemId };
    return true;
  }

  function desequipar(p, slot) {
    const e = { ...p.equipados };
    delete e[slot];
    p.equipados = e;
  }

  function descartar(p, itemId) {
    p.inventario.itens = p.inventario.itens.filter((i) => i.id !== itemId);
    for (const [slot, id] of Object.entries(p.equipados)) if (id === itemId) desequipar(p, slot);
  }

  function bonusEquipamento(p) {
    const b = { dano: 0, vida: 0, critico: 0, reducao: 0, matiz: {} };
    for (const id of Object.values(p.equipados || {})) {
      const item = (p.inventario?.itens || []).find((i) => i.id === id);
      if (!item) continue;
      for (const k of Object.keys(item.atributos)) {
        const v = valorItem(item, k);
        if (k === 'matiz') b.matiz[item.matiz] = (b.matiz[item.matiz] || 0) + Math.round(v);
        else b[k] += v;
      }
    }
    return b;
  }

  const ATRIB_MONSTRO = { multDano: 1, roubo: 0, critico: 0.05, multCura: 1, reducao: 0, alcanceExtra: 0, multEfeito: 1, primaria: null };

  // ---------- Utilidades ----------
  const chave = (x, y) => x + ',' + y;
  const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const sortear = (rnd, [min, max]) => min + Math.floor(rnd() * (max - min + 1));
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function dentro(estado, x, y) {
    return x >= 0 && y >= 0 && x < estado.casas.length && y < estado.casas.length;
  }
  function vivos(estado) { return Object.values(estado.atores).filter((a) => a.vida > 0); }
  function atorEm(estado, x, y) { return vivos(estado).find((a) => a.x === x && a.y === y); }
  function ocupada(estado, x, y, ignorar) {
    return vivos(estado).some((a) => a.id !== ignorar && a.x === x && a.y === y);
  }
  function livre(estado, x, y, ignorar) {
    return dentro(estado, x, y) && !bloqueiaPasso(estado.casas[y][x]) && !ocupada(estado, x, y, ignorar);
  }

  // ---------- Criação do combate ----------

  function criarCombate(mapaMundo, centro, personagem, tipoMonstro) {
    const p = normalizar(personagem);
    const n = mapaMundo.length;
    const meio = Math.floor(ARENA / 2);
    const ox = Math.max(0, Math.min(n - ARENA, centro.x - meio));
    const oy = Math.max(0, Math.min(n - ARENA, centro.y - meio));
    const casas = [];
    for (let y = 0; y < ARENA; y++) casas.push(mapaMundo[oy + y].slice(ox, ox + ARENA));
    const pj = { x: 1, y: meio }, pm = { x: ARENA - 2, y: meio };
    casas[pj.y][pj.x] = CHAO;
    casas[pm.y][pm.x] = CHAO;
    if (!caminho({ casas, atores: {} }, pj, pm, true)) {
      for (let x = 0; x < ARENA; x++) casas[meio][x] = CHAO;
    }

    const at = atributos(p);
    const m = MONSTROS[tipoMonstro];
    const base = { escudo: 0, lentidao: 0, sangramento: null };
    return {
      tamanho: ARENA, origem: { x: ox, y: oy }, casas,
      vez: 'jogador', turno: 1, fim: null,
      atores: {
        jogador: {
          ...base, id: 'jogador', lado: 'jogador', nome: p.nome, classe: p.classe, nivel: p.nivel,
          habilidades: CLASSES[p.classe].habilidades, atrib: at,
          x: pj.x, y: pj.y, vida: at.vidaMax, vidaMax: at.vidaMax, energia: at.energiaMax, energiaMax: at.energiaMax,
        },
        monstro: {
          ...base, id: 'monstro', lado: 'monstro', tipo: tipoMonstro, nome: m.nome, nivel: m.nivel, atrib: ATRIB_MONSTRO,
          x: pm.x, y: pm.y, vida: m.vida, vidaMax: m.vida, energia: m.energia, energiaMax: m.energia,
        },
      },
    };
  }

  // ---------- Movimento e visão ----------

  function alcancaveis(estado, ator) {
    const res = new Map();
    const fila = [{ x: ator.x, y: ator.y, c: 0 }];
    const vistos = new Set([chave(ator.x, ator.y)]);
    while (fila.length) {
      const a = fila.shift();
      if (a.c >= ator.energia) continue;
      for (const [dx, dy] of DIRS) {
        const nx = a.x + dx, ny = a.y + dy, k = chave(nx, ny);
        if (vistos.has(k) || !livre(estado, nx, ny, ator.id)) continue;
        vistos.add(k);
        res.set(k, a.c + 1);
        fila.push({ x: nx, y: ny, c: a.c + 1 });
      }
    }
    return res;
  }

  function caminho(estado, de, para, ignorarAtores) {
    const passavel = (x, y) => dentro(estado, x, y) && !bloqueiaPasso(estado.casas[y][x]);
    const veio = new Map([[chave(de.x, de.y), null]]);
    const fila = [de];
    while (fila.length) {
      const a = fila.shift();
      if (a.x === para.x && a.y === para.y) {
        const passos = [];
        let k = chave(a.x, a.y), p = a;
        while (veio.get(k)) { passos.unshift(p); p = veio.get(k); k = chave(p.x, p.y); }
        return passos;
      }
      for (const [dx, dy] of DIRS) {
        const nb = { x: a.x + dx, y: a.y + dy };
        const k = chave(nb.x, nb.y);
        if (veio.has(k) || !passavel(nb.x, nb.y)) continue;
        const destino = nb.x === para.x && nb.y === para.y;
        if (!destino && !ignorarAtores && ocupada(estado, nb.x, nb.y)) continue;
        veio.set(k, a);
        fila.push(nb);
      }
    }
    return null;
  }

  function temVisao(estado, a, b) {
    let x0 = a.x, y0 = a.y;
    const x1 = b.x, y1 = b.y;
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    while (!(x0 === x1 && y0 === y1)) {
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
      if (x0 === x1 && y0 === y1) break;
      if (bloqueiaVisao(estado.casas[y0][x0]) || ocupada(estado, x0, y0)) return false;
    }
    return true;
  }

  // Linha reta livre entre a e b (sem contar as pontas)
  function linhaLivre(estado, a, b) {
    if (a.x !== b.x && a.y !== b.y) return false;
    const sx = Math.sign(b.x - a.x), sy = Math.sign(b.y - a.y);
    let x = a.x + sx, y = a.y + sy;
    while (x !== b.x || y !== b.y) {
      if (!livre(estado, x, y)) return false;
      x += sx; y += sy;
    }
    return true;
  }

  // ---------- Área de cada habilidade ----------

  function alcanceReal(ator, h) {
    if (!h.alcance) return [0, 0];
    const extra = h.alcance[1] > 1 && h.visao ? (ator.atrib.alcanceExtra || 0) : 0;
    return [h.alcance[0], h.alcance[1] + extra];
  }

  // { alcance: casas destacadas, alvos: casas clicáveis }
  function areaHabilidade(estado, ator, habId) {
    const h = HABILIDADES[habId];
    if (h.alvo === 'si') return { alcance: [{ x: ator.x, y: ator.y }], alvos: [{ x: ator.x, y: ator.y }] };
    if (h.alvo === 'area') {
      const alcance = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((dx || dy) && dentro(estado, ator.x + dx, ator.y + dy)) alcance.push({ x: ator.x + dx, y: ator.y + dy });
      }
      return { alcance, alvos: [{ x: ator.x, y: ator.y }] };
    }
    const [amin, amax] = alcanceReal(ator, h);
    const alcance = [], alvos = [];
    const passosMax = h.caminhoMax ? alcancaveis(estado, { ...ator, energia: h.caminhoMax }) : null;
    for (let y = 0; y < estado.casas.length; y++) for (let x = 0; x < estado.casas.length; x++) {
      const c = { x, y };
      const d = dist(ator, c);
      if (d < amin || d > amax) continue;
      if (h.linha && (x !== ator.x && y !== ator.y)) continue;
      if (h.visao && !temVisao(estado, ator, c)) continue;
      if (h.alvo === 'casa') {
        if (passosMax ? !passosMax.has(chave(x, y)) : !(livre(estado, x, y) && linhaLivre(estado, ator, c))) continue;
        alcance.push(c); alvos.push(c);
        continue;
      }
      if (h.linha && !linhaLivre(estado, ator, c)) continue;
      alcance.push(c);
      const alvo = atorEm(estado, x, y);
      if (alvo && alvo.lado !== ator.lado) alvos.push(c);
    }
    return { alcance, alvos };
  }

  function verificarFim(estado) {
    if (estado.atores.monstro.vida <= 0) estado.fim = 'vitoria';
    else if (estado.atores.jogador.vida <= 0) estado.fim = 'derrota';
    return estado.fim;
  }

  // ---------- Dano, cura e efeitos ----------

  function causarDano(atacante, alvo, faixa, rnd, eventos, extra = {}) {
    const critico = rnd() < atacante.atrib.critico;
    let dano = sortear(rnd, faixa) * atacante.atrib.multDano * (critico ? 1.5 : 1);
    dano = Math.round(dano * (1 - (alvo.atrib.reducao || 0)));
    let absorvido = 0;
    if (alvo.escudo > 0) { absorvido = Math.min(alvo.escudo, dano); alvo.escudo -= absorvido; dano -= absorvido; }
    alvo.vida = Math.max(0, alvo.vida - dano);
    eventos.push({ tipo: 'dano', alvo: alvo.id, dano, critico, absorvido, ...extra });
    const roubo = Math.round(dano * (atacante.atrib.roubo || 0));
    if (roubo > 0 && atacante.vida > 0) curar(atacante, roubo, eventos);
    return dano;
  }

  function curar(ator, valor, eventos) {
    const antes = ator.vida;
    ator.vida = Math.min(ator.vidaMax, ator.vida + valor);
    if (ator.vida > antes) eventos.push({ tipo: 'cura', alvo: ator.id, valor: ator.vida - antes });
  }

  function empurrar(estado, atacante, alvo, casas, eventos) {
    const dx = alvo.x - atacante.x, dy = alvo.y - atacante.y;
    const sx = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0;
    const sy = sx === 0 ? Math.sign(dy) : 0;
    const passos = [];
    let bateu = 0;
    for (let i = 0; i < casas; i++) {
      const nx = alvo.x + sx, ny = alvo.y + sy;
      if (!livre(estado, nx, ny, alvo.id)) { bateu = casas - i; break; }
      alvo.x = nx; alvo.y = ny; passos.push({ x: nx, y: ny });
    }
    if (passos.length) eventos.push({ tipo: 'empurrao', alvo: alvo.id, passos });
    if (bateu && alvo.vida > 0) {
      const dano = 4 * bateu;
      alvo.vida = Math.max(0, alvo.vida - dano);
      eventos.push({ tipo: 'dano', alvo: alvo.id, dano, critico: false, absorvido: 0, batida: true });
    }
  }

  // ---------- Ações. Cada uma valida, altera o estado e devolve eventos para animar. ----------

  function mover(estado, atorId, destino) {
    const ator = estado.atores[atorId];
    if (estado.fim || estado.vez !== ator.lado) return { erro: 'Não é sua vez.' };
    const custo = alcancaveis(estado, ator).get(chave(destino.x, destino.y));
    if (custo === undefined) return { erro: 'Fora do alcance.' };
    const passos = caminho(estado, ator, destino);
    if (!passos || passos.length !== custo) return { erro: 'Sem caminho.' };
    ator.x = destino.x; ator.y = destino.y;
    ator.energia -= custo;
    return { eventos: [{ tipo: 'mover', ator: atorId, passos }] };
  }

  function usarHabilidade(estado, atorId, habId, alvoPos, rnd) {
    const ator = estado.atores[atorId];
    const h = HABILIDADES[habId];
    if (estado.fim || estado.vez !== ator.lado) return { erro: 'Não é sua vez.' };
    if (!h || (ator.habilidades && !ator.habilidades.includes(habId))) return { erro: 'Habilidade indisponível.' };
    if (ator.energia < h.custo) return { erro: 'Energia insuficiente.' };
    const { alvos } = areaHabilidade(estado, ator, habId);
    if (!alvos.some((p) => p.x === alvoPos.x && p.y === alvoPos.y)) return { erro: 'Alvo inválido.' };

    ator.energia -= h.custo;
    const eventos = [{ tipo: 'uso', ator: atorId, hab: habId, x: alvoPos.x, y: alvoPos.y }];
    const ef = ator.atrib.multEfeito || 1;

    if (h.alvo === 'si') {
      if (h.escudo) {
        ator.escudo += Math.round(sortear(rnd, h.escudo) * ef);
        eventos.push({ tipo: 'escudo', alvo: atorId, valor: ator.escudo });
      }
      if (h.cura) curar(ator, Math.round(sortear(rnd, h.cura) * ator.atrib.multCura), eventos);
    } else if (h.alvo === 'casa') {
      const passos = h.caminhoMax ? caminho(estado, ator, alvoPos) : [alvoPos];
      ator.x = alvoPos.x; ator.y = alvoPos.y;
      eventos.push({ tipo: h.caminhoMax ? 'mover' : 'salto', ator: atorId, passos });
    } else if (h.alvo === 'area') {
      for (const alvo of vivos(estado)) {
        if (alvo.lado === ator.lado) continue;
        if (Math.max(Math.abs(alvo.x - ator.x), Math.abs(alvo.y - ator.y)) === 1) causarDano(ator, alvo, h.dano, rnd, eventos);
      }
    } else {
      const alvo = atorEm(estado, alvoPos.x, alvoPos.y);
      if (h.avancar) {
        // Para na casa vizinha ao alvo, vindo pela linha
        const sx = Math.sign(alvo.x - ator.x), sy = Math.sign(alvo.y - ator.y);
        const parada = { x: alvo.x - sx, y: alvo.y - sy };
        if (parada.x !== ator.x || parada.y !== ator.y) {
          ator.x = parada.x; ator.y = parada.y;
          eventos.push({ tipo: 'salto', ator: atorId, passos: [parada] });
        }
      }
      const dano = causarDano(ator, alvo, h.dano, rnd, eventos);
      if (h.curaPct && dano > 0) curar(ator, Math.round(dano * h.curaPct * ator.atrib.multCura), eventos);
      if (h.lentidao && alvo.vida > 0) {
        alvo.lentidao = Math.round(h.lentidao * ef);
        eventos.push({ tipo: 'status', alvo: alvo.id, texto: `-${alvo.lentidao} energia` });
      }
      if (h.sangramento && alvo.vida > 0) {
        alvo.sangramento = { dano: Math.round(h.sangramento.dano * ef), turnos: h.sangramento.turnos };
        eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Sangrando' });
      }
      if (h.empurrar && alvo.vida > 0) empurrar(estado, ator, alvo, h.empurrar, eventos);
    }
    verificarFim(estado);
    return { eventos };
  }

  // Passa a vez. No começo do turno: escudo acaba, lentidão tira energia, sangramento fere.
  function passarTurno(estado) {
    if (estado.fim) return { eventos: [] };
    const proximo = estado.vez === 'jogador' ? 'monstro' : 'jogador';
    estado.vez = proximo;
    if (proximo === 'jogador') estado.turno += 1;
    const ator = estado.atores[proximo];
    const eventos = [{ tipo: 'turno', vez: proximo }];
    ator.escudo = 0;
    ator.energia = Math.max(0, ator.energiaMax - ator.lentidao);
    ator.lentidao = 0;
    if (ator.sangramento) {
      ator.vida = Math.max(0, ator.vida - ator.sangramento.dano);
      eventos.push({ tipo: 'dano', alvo: ator.id, dano: ator.sangramento.dano, critico: false, absorvido: 0, sangue: true });
      ator.sangramento.turnos -= 1;
      if (ator.sangramento.turnos <= 0) ator.sangramento = null;
      verificarFim(estado);
    }
    return { eventos };
  }

  // IA: chega até poder atacar (perto ou à distância) e ataca enquanto tiver energia.
  function turnoMonstro(estado, rnd) {
    const m = estado.atores.monstro, j = estado.atores.jogador;
    const atq = MONSTROS[m.tipo].ataque;
    const eventos = [];
    const podeAtacar = () => {
      const d = dist(m, j);
      return d >= atq.alcance[0] && d <= atq.alcance[1] && (!atq.visao || temVisao(estado, m, j));
    };
    for (let seguranca = 0; seguranca < 30 && !estado.fim && m.vida > 0; seguranca++) {
      if (podeAtacar() && m.energia >= atq.custo) {
        m.energia -= atq.custo;
        eventos.push({ tipo: 'uso', ator: 'monstro', hab: 'ataque', x: j.x, y: j.y, distancia: atq.alcance[1] > 1 });
        causarDano(m, j, atq.dano, rnd, eventos);
        verificarFim(estado);
        continue;
      }
      if (podeAtacar() || m.energia < 1) break;
      // Quem ataca de longe e está colado recua um passo; os outros se aproximam
      let prox = null;
      if (dist(m, j) < atq.alcance[0]) {
        prox = DIRS.map(([dx, dy]) => ({ x: m.x + dx, y: m.y + dy }))
          .filter((c) => livre(estado, c.x, c.y)).sort((a, b) => dist(b, j) - dist(a, j))[0];
      } else {
        const passos = caminho(estado, m, j);
        if (passos && passos.length >= 2) prox = passos[0];
      }
      if (!prox) break;
      m.x = prox.x; m.y = prox.y; m.energia -= 1;
      const ultimo = eventos[eventos.length - 1];
      if (ultimo && ultimo.tipo === 'mover' && ultimo.ator === 'monstro') ultimo.passos.push(prox);
      else eventos.push({ tipo: 'mover', ator: 'monstro', passos: [prox] });
    }
    return { eventos };
  }

  return {
    ARENA, TEMPO_TURNO, NIVEL_MAX, MATIZES, INFO_MATIZ, HABILIDADES, CLASSES, MONSTROS,
    MATERIAIS, VEIOS, DROPS, SLOTS, RECEITAS, APRIMORAMENTO_MAX,
    xpProfissao, ganharXpProfissao, adicionarMaterial, temMateriais, minerar, sortearDrops, valorItem, descreverItem,
    podeForjar, forjar, custoAprimorar, aprimorar, equipar, desequipar, descartar, bonusEquipamento,
    vizinhas, xpParaSubir, normalizar, ganharXp, matizesUsadas, podeInvestir, investir, redistribuir, atributos,
    criarCombate, alcancaveis, areaHabilidade, temVisao, chave,
    mover, usarHabilidade, passarTurno, turnoMonstro,
  };
})();


// ===== src/acoes.js =====
// COLORBOX — ações que mudam o progresso do personagem.
// O MESMO código roda em dois lugares:
//   • no servidor (Supabase Edge Function "jogo"), que é quem vale de verdade;
//   • no navegador, só no modo offline de teste.
// Assim o navegador nunca grava XP, itens ou níveis por conta própria.

const ACOES = (() => {
  const RECARGA_MONSTRO_MS = 40000;
  const RECARGA_VEIO_MS = 90000;
  const MAX_JOGADAS = 400;

  // Colunas que o servidor grava no banco
  const CAMPOS = ['nivel', 'xp', 'pontos_livres', 'matizes', 'inventario', 'equipados', 'profissoes', 'estado_servidor'];

  // Refaz a luta jogada a jogada, com a mesma semente que o navegador usou.
  function refazerLuta(p, c, jogadas, mapa) {
    const e = REGRAS.criarCombate(mapa, c.centro, p, c.tipo);
    const rnd = mulberry32(c.semente);
    for (const j of jogadas.slice(0, MAX_JOGADAS)) {
      if (e.fim) break;
      if (j.a === 'm') REGRAS.mover(e, 'jogador', { x: j.x, y: j.y });
      else if (j.a === 'h') REGRAS.usarHabilidade(e, 'jogador', j.id, { x: j.x, y: j.y }, rnd);
      else if (j.a === 'p') {
        if (e.vez !== 'jogador') continue;
        REGRAS.passarTurno(e);
        if (e.fim) break;
        REGRAS.turnoMonstro(e, rnd);
        if (e.fim) break;
        REGRAS.passarTurno(e);
      }
    }
    return { estado: e, rnd };
  }

  // ctx: { mapa, monstros, veios, agora, rnd, novaSemente }
  function executar(p, acao, dados, ctx) {
    const est = p.estado_servidor = p.estado_servidor || {};
    est.monstros = est.monstros || {};
    est.veios = est.veios || {};

    switch (acao) {
      case 'investir':
        return REGRAS.investir(p, dados.matiz) ? { resposta: {} } : { erro: 'Não dá para investir nessa matiz.' };

      case 'redistribuir':
        REGRAS.redistribuir(p);
        return { resposta: {} };

      case 'equipar':
        return REGRAS.equipar(p, dados.item) ? { resposta: {} } : { erro: 'Item não encontrado.' };

      case 'desequipar':
        if (!REGRAS.SLOTS[dados.slot]) return { erro: 'Espaço inválido.' };
        REGRAS.desequipar(p, dados.slot);
        return { resposta: {} };

      case 'descartar':
        REGRAS.descartar(p, dados.item);
        return { resposta: {} };

      case 'forjar': {
        const r = REGRAS.forjar(p, dados.receita, ctx.rnd);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'aprimorar': {
        const r = REGRAS.aprimorar(p, dados.item);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'minerar': {
        const v = ctx.veios[dados.veio];
        if (!v) return { erro: 'Veio não encontrado.' };
        if (est.veios[dados.veio] && ctx.agora - est.veios[dados.veio] < RECARGA_VEIO_MS) {
          return { erro: 'Esse veio ainda está vazio para você.' };
        }
        const r = REGRAS.minerar(p, v.tipo, ctx.rnd);
        if (r.erro) return { erro: r.erro };
        est.veios[dados.veio] = ctx.agora;
        return { resposta: r };
      }

      case 'iniciarCombate': {
        const m = ctx.monstros[dados.monstro];
        if (!m) return { erro: 'Monstro não encontrado.' };
        if (est.monstros[dados.monstro] && ctx.agora - est.monstros[dados.monstro] < RECARGA_MONSTRO_MS) {
          return { erro: 'Esse monstro ainda não voltou.' };
        }
        const cx = Math.max(0, Math.min(MAP_SIZE - 1, Math.round(Number(dados.centro?.x) || m.x)));
        const cy = Math.max(0, Math.min(MAP_SIZE - 1, Math.round(Number(dados.centro?.y) || m.y)));
        const semente = ctx.novaSemente();
        est.combate = { monstro: dados.monstro, tipo: m.tipo, centro: { x: cx, y: cy }, semente, inicio: ctx.agora };
        return { resposta: { semente, centro: { x: cx, y: cy }, tipo: m.tipo } };
      }

      case 'finalizarCombate': {
        const c = est.combate;
        if (!c) return { erro: 'Nenhuma luta em andamento.' };
        delete est.combate;
        const jogadas = Array.isArray(dados.jogadas) ? dados.jogadas : [];
        const { estado, rnd } = refazerLuta(p, c, jogadas, ctx.mapa);
        if (estado.fim !== 'vitoria') return { resposta: { fim: estado.fim || 'abandono', xp: 0, drops: {}, subiu: 0 } };
        const xp = REGRAS.MONSTROS[c.tipo].xp;
        const drops = REGRAS.sortearDrops(c.tipo, rnd);
        const subiu = REGRAS.ganharXp(p, xp);
        for (const [mat, q] of Object.entries(drops)) REGRAS.adicionarMaterial(p, mat, q);
        est.monstros[c.monstro] = ctx.agora;
        return { resposta: { fim: 'vitoria', xp, drops, subiu } };
      }

      default:
        return { erro: 'Ação desconhecida.' };
    }
  }

  return { CAMPOS, RECARGA_MONSTRO_MS, RECARGA_VEIO_MS, executar, refazerLuta };
})();


// ===== supabase/funcao-entrada.js =====
// ---------- Porta de entrada da Edge Function "jogo" ----------
// Confere quem está pedindo, carrega o personagem do banco, executa a ação
// com as MESMAS regras do jogo e grava o resultado. O navegador nunca grava progresso.

const MAPA = gerarMapa();
const LISTA_MONSTROS = listaMonstros(MAPA);
const LISTA_VEIOS = listaVeios(MAPA);

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function responder(corpo, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const url = Deno.env.get('SUPABASE_URL');
    // Projetos novos usam SUPABASE_SECRET_KEYS; os antigos, SUPABASE_SERVICE_ROLE_KEY
    let chave = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!chave) {
      try { const ks = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); chave = ks.default || Object.values(ks)[0]; } catch (_) { /* sem chaves */ }
    }
    if (!chave) return responder({ erro: 'Servidor sem chave secreta configurada.' }, 500);
    const admin = createClient(url, chave, { auth: { persistSession: false } });

    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: auth } = await admin.auth.getUser(token);
    const user = auth?.user;
    if (!user) return responder({ erro: 'Sessão expirada. Entre de novo.' }, 401);

    const { acao, dados } = await req.json();
    const { data: linha, error: erroLer } = await admin.from('personagens').select('*').eq('user_id', user.id).single();
    if (erroLer || !linha) return responder({ erro: 'Personagem não encontrado.' }, 404);

    const p = REGRAS.normalizar(linha);
    const r = ACOES.executar(p, acao, dados || {}, {
      mapa: MAPA, monstros: LISTA_MONSTROS, veios: LISTA_VEIOS,
      agora: Date.now(), rnd: Math.random,
      novaSemente: () => crypto.getRandomValues(new Uint32Array(1))[0],
    });
    if (r.erro) return responder({ erro: r.erro }, 400);

    const atualizar = {};
    for (const campo of ACOES.CAMPOS) atualizar[campo] = p[campo];
    const { error: erroGravar } = await admin.from('personagens').update(atualizar).eq('user_id', user.id);
    if (erroGravar) return responder({ erro: 'Não consegui salvar: ' + erroGravar.message }, 500);

    return responder({ personagem: atualizar, resposta: r.resposta });
  } catch (e) {
    return responder({ erro: 'Erro no servidor: ' + (e?.message || String(e)) }, 500);
  }
});
