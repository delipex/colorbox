/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE — mapa do mundo. Arquivo compartilhado entre o jogo (navegador) e o servidor.
// Tudo aqui é determinístico: com as mesmas sementes, todos veem o mesmo mapa,
// os mesmos monstros e os mesmos veios, e o servidor consegue conferir.

const MAP_SIZE = 84;        // mapa de 84 x 84 casas

// Tipos de casa
const T = { CHAO: 0, PEDRA: 1, ARVORE: 2, AGUA: 3, VEIO: 4, BIGORNA: 5, SAIDA: 6, VENDEDOR: 7, CASA: 8, ESCULTOR: 9, ARTESA: 10, ARMOREIRO: 11, JOALHEIRO: 12 };
const BLOQUEIA = new Set([T.PEDRA, T.ARVORE, T.AGUA, T.VEIO, T.BIGORNA, T.VENDEDOR, T.CASA, T.ESCULTOR, T.ARTESA, T.ARMOREIRO, T.JOALHEIRO]);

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
// Cada região é um mapa 84 x 84. Saídas na borda levam à região vizinha; dungeons têm 6 salas, mini-chefe e chefe.
// Regiões abertas: cada canto do mapa (NO, NL, SO, SL) tem a sua turma e a sua faixa de nível, do mais fraco perto da chegada ao mais forte no fundo.
// "bicho@25" é a versão Nv 25 do bicho da casa (regras.js cria). Em cada nível há pelo menos duas regiões para escolher (tools/testar-jogo.cjs confere).
const ZONAS = {
  clareira: { nome: 'Clareira Cinzenta', faixa: [1, 5], tema: 'campo', semente: 20261217, lagos: 6, florestas: 15, bigorna: true,
    subzonas: { NO: 'Campos Iniciais', NL: 'Ninho dos Corvos', SO: 'Pântano Cinzento', SL: 'Encosta dos Grandes' },
    monstros: { semente: 4242, qtd: 64, tipos: (d, r, q) => q === 'SL' ? (r < 0.45 ? 'grande' : r < 0.78 ? 'lobo_desbotado' : 'borrao') : q === 'NL' ? (r < 0.50 ? 'corvo_cinza' : r < 0.80 ? 'lobo_desbotado' : 'desbotado') : q === 'SO' ? (r < 0.48 ? 'borrao' : r < 0.78 ? 'desbotado' : 'grande') : (d > 22 && r < 0.35 ? 'corvo_cinza' : 'desbotado') },
    veios: { semente: 9090, qtd: 72, tipos: (d, r) => d > 28 && r < 0.35 ? 'cristal' : d > 16 && r < 0.65 ? 'cobre' : 'ferro' },
    saidas: [{ lado: 'leste', para: 'bosque' }, { lado: 'sul', para: 'margem' }, { lado: 'oeste', para: 'brasaforte' }, { lado: 'norte', para: 'solaria' }] },
  bosque: { nome: 'Bosque das Cinzas', faixa: [2, 9], tema: 'bosque', semente: 3131, lagos: 2, florestas: 36,
    subzonas: { NO: 'Copa dos Corvos', NL: 'Arredores da Cripta', SO: 'Toca dos Lobos', SL: 'Mata Profunda' },
    monstros: { semente: 5353, qtd: 72, cantos: {
      NO: 'corvo_cinza corvo_cinza lobo_desbotado', NL: 'espectro_tinta espectro_tinta grande lobo_desbotado@7',
      SO: 'lobo_desbotado lobo_desbotado borrao corvo_cinza', SL: 'grande@7 lobo_desbotado@7 espectro_tinta@9 grande@9' } },
    veios: { semente: 6161, qtd: 48, tipos: (d, r) => r < 0.4 ? 'cobre' : r < 0.6 ? 'cristal' : 'ferro' },
    saidas: [{ lado: 'oeste', para: 'clareira' }, { lado: 'leste', para: 'vesperia' }], entrada: { x: 66, y: 18, para: 'cripta' } },
  margem: { nome: 'Margem Anil', faixa: [3, 9], tema: 'margem', semente: 7171, lagos: 15, florestas: 7,
    subzonas: { NO: 'Margem Norte', NL: 'Lagoa de Tinta', SO: 'Matagal Úmido', SL: 'Estuário Cinza' },
    monstros: { semente: 8383, qtd: 72, cantos: {
      NO: 'borrao lobo_desbotado', NL: 'borrao grande espectro_tinta',
      SO: 'lobo_desbotado grande espectro_tinta', SL: 'lobo_desbotado@7 borrao@7 espectro_tinta@9 grande@9' } },
    veios: { semente: 9191, qtd: 60, tipos: (d, r) => r < 0.45 ? 'cobre' : r < 0.7 ? 'cristal' : 'ferro' },
    saidas: [{ lado: 'norte', para: 'clareira' }, { lado: 'sul', para: 'marefunda' }] },
  // cidades das cores: progressão escalonada de cada refúgio elemental e sua masmorra
  brasaforte: { nome: 'Brasaforte', faixa: [5, 15], tema: 'brasa', cidade: 'rubro', semente: 4141, bigorna: true, pocas: 11, chanceRocha: 0.05, chanceArvore: 0.05, cidadeNova: true,
    subzonas: { NO: 'Cratera da Fornalha', NL: 'Campos de Brasa', SO: 'Fissuras de Magma', SL: 'Estrada Rubra' },
    monstros: { semente: 4343, qtd: 76, longe: 14, cantos: {
      NO: 'golem_brasa salamandra@10 golem_brasa@12', NL: 'salamandra salamandra cao_brasa',
      SO: 'cao_brasa@12 golem_brasa@12 golem_brasa@14 cao_brasa@15', SL: 'cao_brasa cao_brasa golem_brasa' } },
    veios: { semente: 4545, qtd: 40, tipos: (d, r) => r < 0.65 ? 'rubro' : 'ferro' },
    saidas: [{ lado: 'leste', para: 'clareira' }], entrada: { x: 18, y: 18, para: 'fornalha' } },
  marefunda: { nome: 'Maré Funda', faixa: [10, 20], tema: 'mar', cidade: 'anil', semente: 6161, bigorna: true, pocas: 4, chanceRocha: 0.035, chanceArvore: 0.06, templo: true, mar: true, cidadeNova: true,
    subzonas: { NO: 'Recife Raso', NL: 'Costa do Santuário', SO: 'Abismo Gelado', SL: 'Praia de Sal' },
    monstros: { semente: 6363, qtd: 76, longe: 14, cantos: {
      NO: 'espirito espirito caranguejo', NL: 'espirito caranguejo caranguejo serpente_gelo',
      SO: 'caranguejo@17 serpente_gelo@19 caranguejo@20', SL: 'serpente_gelo serpente_gelo espirito@15 caranguejo@17' } },
    veios: { semente: 6565, qtd: 38, tipos: (d, r) => r < 0.65 ? 'sal' : 'ferro' },
    saidas: [{ lado: 'norte', para: 'margem' }], entrada: { x: 64, y: 18, para: 'santuario' } },
  solaria: { nome: 'Solária', faixa: [15, 25], tema: 'sol', cidade: 'aureo', semente: 5151, bigorna: true, pocas: 5, chanceRocha: 0.025, chanceArvore: 0.07, templo: true, cidadeNova: true,
    subzonas: { NO: 'Dunas Douradas', NL: 'Acesso à Cidadela', SO: 'Oásis Solar', SL: 'Mirante dos Falcões' },
    monstros: { semente: 5353, qtd: 78, longe: 14, cantos: {
      NO: 'falcao_solar@21 mariposa@21 cavaleiro_solar@23 sentinela@25', NL: 'sentinela cavaleiro_solar cavaleiro_solar mariposa@21',
      SO: 'mariposa mariposa falcao_solar', SL: 'falcao_solar sentinela' } },
    veios: { semente: 5555, qtd: 38, tipos: (d, r) => r < 0.65 ? 'ambar' : 'cobre' },
    saidas: [{ lado: 'sul', para: 'clareira' }, { lado: 'norte', para: 'serra_prisma' }], entrada: { x: 64, y: 18, para: 'cidadela_sol' } },
  vesperia: { nome: 'Vespéria', faixa: [20, 35], tema: 'vesp', cidade: 'violeta', semente: 7171, bigorna: true, pocas: 14, chanceRocha: 0.035, chanceArvore: 0.08, templo: true, cidadeNova: true,
    subzonas: { NO: 'Bosque dos Esporos', NL: 'Pântano Sombrio', SO: 'Teias da Névoa', SL: 'Beira do Abismo' },
    monstros: { semente: 7373, qtd: 84, longe: 14, cantos: {
      NO: 'sombra sombra cogumelo_esporo', NL: 'tecelao_sombrio coruja_penumbra sapo_devorador',
      SO: 'cogumelo_esporo aranha aranha tecelao_sombrio', SL: 'coruja_penumbra@31 cogumelo_esporo@33 aranha@33 sapo_devorador@35 aranha@35' } },
    veios: { semente: 7575, qtd: 38, tipos: (d, r) => r < 0.65 ? 'ametista' : 'cristal' },
    saidas: [{ lado: 'oeste', para: 'bosque' }], entrada: { x: 64, y: 64, para: 'abismo_vesp' } },
  // terras altas de alto nível (Nv 30–46): planalto prismático ao norte de Solária, com 4 sub-regiões distintas e variantes elite
  serra_prisma: { nome: 'Serra do Prisma', faixa: [25, 45], tema: 'prisma', colorida: true, semente: 8811, lagos: 6, florestas: 14, bigorna: true,
    subzonas: { NO: 'Vale dos Titãs', NL: 'Portão do Núcleo', SO: 'Desfiladeiro das Gárgulas', SL: 'Platô dos Carneiros' },
    monstros: { semente: 8862, qtd: 96, longe: 14, cantos: {
      NO: 'tita_cristal escorpiao_quartzo quimera_cores quimera_cores', NL: 'cacador_cinzento cacador_cinzento monge_vazio monge_vazio cacador_cinzento@43 monge_vazio@45 gargula_prisma_elite tita_cristal_elite cacador_cinzento_elite',
      SO: 'gargula_prisma@25 carneiro_cristal@25 gargula_prisma@28 carneiro_cristal@28 escorpiao_quartzo@29', SL: 'gargula_prisma gargula_prisma carneiro_cristal carneiro_cristal tita_cristal' } },
    veios: { semente: 8833, qtd: 56, tipos: (d, r) => r < 0.38 ? 'cristal' : r < 0.54 ? 'rubro' : r < 0.7 ? 'ambar' : r < 0.85 ? 'sal' : 'ametista' },
    saidas: [{ lado: 'sul', para: 'solaria' }, { lado: 'oeste', para: 'planalto_astral' }, { lado: 'leste', para: 'fronteira_eclipse' }, { lado: 'norte', para: 'picos_silencio' }], entrada: { x: 64, y: 16, para: 'nucleo_cinzento' } },
  // montanha gelada que liga a Serra ao fim do jogo
  picos_silencio: { nome: 'Picos do Silêncio', faixa: [35, 50], tema: 'mar', colorida: true, semente: 9019, lagos: 7, florestas: 20, bigorna: true,
    subzonas: { NO: 'Trilha do Mamute', NL: 'Forte Congelado', SO: 'Encosta dos Linces', SL: 'Vale do Lamento' },
    monstros: { semente: 9029, qtd: 92, longe: 14, cantos: {
      NO: 'lince_neve lince_neve gigante_nevasca gigante_nevasca mamute_ancestral mamute_ancestral tita_cristal_elite', NL: 'carpideira_gelo carpideira_gelo cavaleiro_congelado cavaleiro_congelado mamute_ancestral cacador_cinzento_elite',
      SO: 'lince_neve@36 gigante_nevasca@38 lince_neve@40', SL: 'gigante_nevasca@38 carpideira_gelo@40 mamute_ancestral@42 lince_neve' } },
    veios: { semente: 9039, qtd: 56, tipos: (d, r) => r < 0.42 ? 'cristal' : r < 0.78 ? 'sal' : 'ferro' }, abrir: [[4, 5]],
    saidas: [{ lado: 'sul', para: 'serra_prisma' }] },
  // regiões de expansão endgame (Nv 50–60): conectadas à Serra do Prisma
  planalto_astral: { nome: 'Planalto Astral', faixa: [45, 60], tema: 'prisma', colorida: true, semente: 9211, lagos: 7, florestas: 12, bigorna: true,
    subzonas: { NO: 'Caminho da Bastilha', NL: 'Céu Partido', SO: 'Fenda Estelar', SL: 'Beira do Claustro' },
    monstros: { semente: 9222, qtd: 92, longe: 14, cantos: {
      NO: 'arauto_astral colosso_prisma colosso_prisma serpente_astral serpente_astral sentinela_astral_elite', NL: 'arauto_astral@46 serpente_astral@47 colosso_prisma@49',
      SO: 'quimera_astral serpente_astral@56 quimera_astral@57 arauto_astral@58 colosso_prisma@60 colosso_prisma@60 quimera_abissal_elite', SL: 'colosso_prisma@49 arauto_astral arauto_astral colosso_prisma' } },
    veios: { semente: 9233, qtd: 58, tipos: (d, r) => r < 0.42 ? 'cristal' : r < 0.57 ? 'rubro' : r < 0.72 ? 'ambar' : r < 0.86 ? 'sal' : 'ametista' },
    saidas: [{ lado: 'leste', para: 'serra_prisma' }],
    entradas: [{ x: 20, y: 18, para: 'bastilha_obsidiana' }, { x: 64, y: 64, para: 'claustro_nevoa' }] },
  fronteira_eclipse: { nome: 'Fronteira do Eclipse', faixa: [50, 60], tema: 'vesp', colorida: true, semente: 9611, lagos: 8, florestas: 16, bigorna: true,
    subzonas: { NO: 'Picos do Draco', NL: 'Pátio do Arsenal', SO: 'Névoa do Vazio', SL: 'Trilha da Cinza' },
    monstros: { semente: 9622, qtd: 92, longe: 14, cantos: {
      NO: 'espectro_eclipse@51 executor_cinza@52 draco_crepusculo@53', NL: 'draco_crepusculo draco_crepusculo serafim_caido serafim_caido inquisidor_eclipse_elite',
      SO: 'ceifador_vazio@54 espectro_eclipse espectro_eclipse executor_cinza', SL: 'executor_cinza ceifador_vazio ceifador_vazio draco_crepusculo quimera_abissal_elite' } },
    veios: { semente: 9633, qtd: 58, tipos: (d, r) => r < 0.48 ? 'cristal' : r < 0.74 ? 'ametista' : 'ambar' },
    saidas: [{ lado: 'oeste', para: 'serra_prisma' }], entrada: { x: 64, y: 18, para: 'arsenal_astral' } },
  // dungeons (6 salas: entrada, alas, câmara de veios, mini-chefe e chefe — densas e desafiadoras)
  fornalha: { nome: 'Fornalha Profunda', faixa: [8, 12], tema: 'brasa', corDungeon: 'rubro', colorida: true, semente: 4747, dungeon: true, saiPara: 'brasaforte', layout: 'fornalha', povo: 'rubro',
    monstros: { semente: 4848,
      porSala: [[], ['salamandra', 'cao_brasa', 'salamandra', 'cao_brasa'], ['cao_brasa', 'golem_brasa', 'salamandra', 'cao_brasa', 'golem_brasa'], ['golem_brasa', 'cao_brasa', 'salamandra', 'golem_brasa'], ['golem_brasa', 'golem_brasa', 'salamandra', 'cao_brasa']],
      chefe: 'senhor_brasa' },
    veios: { semente: 4949, qtd: 14, tipos: (d, r) => r < 0.6 ? 'rubro' : 'cristal' } },
  cripta: { nome: 'Cripta Desbotada', faixa: [9, 14], tema: 'cripta', semente: 1111, dungeon: true, saiPara: 'bosque', layout: 'cripta', povo: 'cinza',
    monstros: { semente: 2222,
      porSala: [[], ['lobo_desbotado', 'borrao', 'corvo_cinza', 'lobo_desbotado'], ['grande', 'espectro_tinta', 'borrao', 'lobo_desbotado', 'grande'], ['espectro_tinta', 'lobo_desbotado', 'grande', 'borrao'], ['guardiao_cinza', 'espectro_tinta', 'grande', 'espectro_tinta']],
      chefe: 'arauto' },
    veios: { semente: 3333, qtd: 14, tipos: (d, r) => r < 0.7 ? 'cristal' : 'cobre' } },
  santuario: { nome: 'Santuário Submerso', faixa: [12, 16], tema: 'mar', corDungeon: 'anil', colorida: true, semente: 6767, dungeon: true, saiPara: 'marefunda', layout: 'santuario', povo: 'anil',
    monstros: { semente: 6868,
      porSala: [[], ['espirito', 'caranguejo', 'espirito', 'caranguejo'], ['caranguejo', 'serpente_gelo', 'espirito', 'caranguejo', 'serpente_gelo'], ['serpente_gelo', 'caranguejo', 'espirito', 'serpente_gelo'], ['serpente_gelo', 'serpente_gelo', 'caranguejo', 'espirito']],
      chefe: 'senhora_mare' },
    veios: { semente: 6969, qtd: 14, tipos: (d, r) => r < 0.6 ? 'sal' : 'cristal' } },
  cidadela_sol: { nome: 'Cidadela do Zênite', faixa: [17, 22], tema: 'sol', corDungeon: 'aureo', colorida: true, semente: 5757, dungeon: true, saiPara: 'solaria', layout: 'fornalha', povo: 'aureo',
    monstros: { semente: 5858,
      porSala: [[], ['falcao_solar', 'sentinela', 'cavaleiro_solar', 'falcao_solar'], ['cavaleiro_solar', 'cavaleiro_solar', 'sentinela', 'falcao_solar', 'cavaleiro_solar'], ['cavaleiro_solar', 'falcao_solar', 'sentinela', 'cavaleiro_solar'], ['grifo_dourado', 'cavaleiro_solar', 'sentinela', 'cavaleiro_solar']],
      chefe: 'arconte_solar' },
    veios: { semente: 5959, qtd: 14, tipos: (d, r) => r < 0.6 ? 'ambar' : 'cristal' } },
  abismo_vesp: { nome: 'Fenda de Vespéria', faixa: [23, 28], tema: 'vesp', corDungeon: 'violeta', colorida: true, semente: 7757, dungeon: true, saiPara: 'vesperia', layout: 'santuario', povo: 'violeta',
    monstros: { semente: 7858,
      porSala: [[], ['aranha', 'cogumelo_esporo', 'tecelao_sombrio', 'aranha'], ['tecelao_sombrio', 'tecelao_sombrio', 'aranha', 'cogumelo_esporo', 'tecelao_sombrio'], ['tecelao_sombrio', 'cogumelo_esporo', 'aranha', 'tecelao_sombrio'], ['hidra_esporos', 'tecelao_sombrio', 'aranha', 'tecelao_sombrio']],
      chefe: 'lorde_crepusculo' },
    veios: { semente: 7959, qtd: 14, tipos: (d, r) => r < 0.6 ? 'ametista' : 'cristal' } },
  nucleo_cinzento: { nome: 'Coração do Cinzento', faixa: [40, 50], tema: 'cripta', corDungeon: 'violeta', colorida: false, semente: 9957, dungeon: true, saiPara: 'serra_prisma', layout: 'cripta', povo: 'nucleo', faixaMin: 4,
    monstros: { semente: 9958,
      porSala: [[], ['gargula_prisma', 'cacador_cinzento', 'tita_cristal', 'gargula_prisma'], ['gargula_prisma_elite', 'quimera_cores', 'cacador_cinzento', 'tita_cristal', 'gargula_prisma'], ['tita_cristal_elite', 'quimera_cores', 'cacador_cinzento', 'quimera_cores'], ['inquisidor_cinza', 'cacador_cinzento_elite', 'quimera_cores', 'tita_cristal']],
      chefe: 'vigia_nucleo' },
    veios: { semente: 9959, qtd: 16, tipos: () => 'cristal' } },
  // masmorras temáticas de equipamento (Nv 50–60)
  bastilha_obsidiana: { nome: 'Bastilha de Obsidiana', faixa: [50, 56], tema: 'brasa', corDungeon: 'rubro', colorida: true, semente: 10457, dungeon: true, saiPara: 'planalto_astral', layout: 'fornalha',
    focoEquip: 'pesado', focoNome: 'Armaduras Pesadas & Escudos', faixaMin: 6, faixaNativa: 6,
    monstros: { semente: 10458,
      porSala: [[], ['colosso_prisma', 'arauto_astral', 'colosso_prisma', 'quimera_astral'], ['colosso_prisma', 'colosso_prisma', 'quimera_astral', 'arauto_astral', 'colosso_prisma'], ['quimera_astral', 'colosso_prisma', 'executor_cinza', 'colosso_prisma'], ['sentinela_astral_elite', 'colosso_prisma', 'executor_cinza', 'quimera_astral']],
      chefe: 'soberano_obsidiana' },
    veios: { semente: 10459, qtd: 16, tipos: (d, r) => r < 0.55 ? 'rubro' : 'cristal' } },
  claustro_nevoa: { nome: 'Claustro da Névoa', faixa: [52, 58], tema: 'mar', corDungeon: 'anil', colorida: true, semente: 10657, dungeon: true, saiPara: 'planalto_astral', layout: 'santuario',
    focoEquip: 'leve', focoNome: 'Couro, Tecido & Secundárias Mágicas', faixaMin: 6, faixaNativa: 6,
    monstros: { semente: 10658,
      porSala: [[], ['serpente_astral', 'arauto_astral', 'serpente_astral', 'espectro_eclipse'], ['serpente_astral', 'espectro_eclipse', 'quimera_astral', 'arauto_astral', 'serpente_astral'], ['espectro_eclipse', 'serpente_astral', 'draco_crepusculo', 'quimera_astral'], ['quimera_abissal_elite', 'serpente_astral', 'espectro_eclipse', 'draco_crepusculo']],
      chefe: 'matriarca_nevoa' },
    veios: { semente: 10659, qtd: 16, tipos: (d, r) => r < 0.55 ? 'sal' : 'cristal' } },
  arsenal_astral: { nome: 'Arsenal do Eclipse', faixa: [55, 60], tema: 'cripta', corDungeon: 'aureo', colorida: true, semente: 10857, dungeon: true, saiPara: 'fronteira_eclipse', layout: 'cripta',
    focoEquip: 'armas', focoNome: 'Armas de Todas as Classes', faixaMin: 6, faixaNativa: 6,
    monstros: { semente: 10858,
      porSala: [[], ['executor_cinza', 'espectro_eclipse', 'executor_cinza', 'quimera_astral'], ['executor_cinza', 'draco_crepusculo', 'espectro_eclipse', 'colosso_prisma', 'executor_cinza'], ['draco_crepusculo', 'executor_cinza', 'espectro_eclipse', 'draco_crepusculo'], ['espreita_eclipse', 'draco_crepusculo', 'executor_cinza', 'espectro_eclipse']],
      chefe: 'arquiteto_eclipse' },
    veios: { semente: 10859, qtd: 18, tipos: (d, r) => r < 0.6 ? 'cristal' : 'ametista' } },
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
      if (dentroDoMapa(cx, cy) && ![T.SAIDA, T.BIGORNA, T.VENDEDOR, T.ESCULTOR, T.ARTESA, T.ARMOREIRO, T.JOALHEIRO].includes(mapa[cy][cx])) mapa[cy][cx] = T.CHAO;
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
  // Área inicial livre (praça central ampla o bastante para nenhuma árvore cobrir NPCs)
  const raioPraca = cfg.bigorna ? 5.8 : 3.2;
  // estrada livre: árvore ou pedra em cima dela tampava a placa da saída
  for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) if ((mapa[y][x] === T.ARVORE || mapa[y][x] === T.PEDRA) && estradaDoCampo(x, y, cfg)) mapa[y][x] = T.CHAO;
  for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) if (!longeDoInicio(x, y, raioPraca)) mapa[y][x] = T.CHAO;
  if (cfg.bigorna) {
    mapa[centro - 3][centro + 3] = T.BIGORNA;
    mapa[centro - 3][centro - 3] = T.ESCULTOR;
    mapa[centro + 3][centro + 3] = T.ARTESA;
    mapa[centro + 3][centro - 3] = T.VENDEDOR;
    mapa[centro][centro + 4] = T.ARMOREIRO;
    mapa[centro][centro - 4] = T.JOALHEIRO;
  }
  const acamp = acampamentoDe(Object.keys(ZONAS).find((k) => ZONAS[k] === cfg));
  if (acamp) {
    // clareira do acampamento: sem árvore, pedra, água ou veio dentro da cerca nem logo à frente dela
    for (let dy = -11; dy <= 14; dy++) for (let dx = -9; dx <= 9; dx++) {
      const X = dx + (dy & 1) * 0.5, x = centro + dx, y = centro + dy;
      if (((X / 8.2) ** 2 + (dy / 10.4) ** 2 < 1 || (dy > 0 && Math.abs(X) < 7 && dy < 13)) && [T.PEDRA, T.ARVORE, T.AGUA, T.VEIO].includes(mapa[y][x])) mapa[y][x] = T.CHAO;
    }
    for (const [k, tipo] of acamp.casas) { const [dx, dy] = k.split(',').map(Number); mapa[centro + dy][centro + dx] = tipo; }
  }
  return mapa;
}

// ---------- Acampamentos dos mapas altos ----------
// Peças: [dx, dy, desenho, virada] a partir do centro (dy é a fileira do meio da base). Cerca: trechos do anel em graus (0 leste, 90 sul, 180 oeste, 270 norte).
// Cada mapa tem o seu conjunto (arte/acampamento.js) e a sua arrumação; estradas, placas, teleporte e mestres ficam livres.
const ACAMPAMENTOS = {
  serra_prisma: { kit: 'prisma', pecas: [[-5, -5, 'tenda', 0], [5, -6, 'barraca', 1], [-5, 5, 'barraca', 0], [3, 6, 'fogueira', 0], [6, 3, 'propria', 0], [4, 5, 'carga', 1], [-2, -8, 'estandarte', 0], [3, -8, 'estandarte', 0]],
    cerca: [[205, 255], [288, 335], [25, 72], [112, 158]] },
  picos_silencio: { kit: 'neve', pecas: [[3, -7, 'tenda', 0], [-3, -7, 'barraca', 0], [5, -3, 'barraca', 1], [-6, -3, 'propria', 0], [-5, 5, 'fogueira', 0], [4, 5, 'carga', 1], [-3, 8, 'estandarte', 0], [3, 8, 'estandarte', 1]],
    cerca: [[200, 340], [18, 66], [118, 150]] },
  planalto_astral: { kit: 'astral', pecas: [[-4, -6, 'tenda', 0], [3, -7, 'barraca', 1], [-6, 3, 'barraca', 0], [0, -8, 'propria', 0], [-2, 6, 'fogueira', 0], [3, 6, 'carga', 1], [6, -4, 'estandarte', 0], [6, 3, 'estandarte', 0]],
    cerca: [[196, 262], [282, 342], [20, 60], [112, 140]] },
  fronteira_eclipse: { kit: 'eclipse', pecas: [[5, -1, 'tenda', 0], [2, -8, 'barraca', 1], [-5, -5, 'barraca', 0], [-6, -3, 'propria', 0], [-2, 7, 'fogueira', 0], [4, 6, 'carga', 1], [-4, 6, 'estandarte', 0], [5, 4, 'estandarte', 0]],
    cerca: [[205, 340], [-4, 70], [120, 154]] },
};
const acampamentosProntos = {};
function acampamentoDe(id) {
  const def = ACAMPAMENTOS[id];
  if (!def) return null;
  return acampamentosProntos[id] ||= (() => {
    const casas = new Map(), dentro = (dx, dy) => ((dx + (dy & 1) * 0.5) / 7.4) ** 2 + (dy / 9.4) ** 2 < 1;
    const cerca = new Set();
    for (let dy = -10; dy <= 10; dy++) for (let dx = -9; dx <= 9; dx++) {
      const g = (Math.atan2(dy / 9.4, (dx + (dy & 1) * 0.5) / 7.4) * 180 / Math.PI + 360) % 360;
      if (dentro(dx, dy) && hexVizinhos({ x: dx, y: dy }).some((v) => !dentro(v.x, v.y)) && def.cerca.some(([a, b]) => (g >= a && g <= b) || (g - 360 >= a && g - 360 <= b))) cerca.add(dx + ',' + dy);
    }
    // mourão sozinho não vira cerca
    for (const k of [...cerca]) { const [x, y] = k.split(',').map(Number); if (!hexVizinhos({ x, y }).some((v) => cerca.has(v.x + ',' + v.y))) cerca.delete(k); }
    for (const k of cerca) casas.set(k, T.PEDRA);
    for (const [dx, dy, nome] of def.pecas) {
      casas.set(dx + ',' + dy, nome === 'barraca' || nome === 'tenda' ? T.CASA : T.PEDRA);
      if (nome !== 'barraca' && nome !== 'tenda') continue;
      // a barraca ocupa a base e as casas que ela esconderia atrás
      const ax = dx * 64 + (dy & 1) * 32;
      for (let v = -2; v <= 1; v++) for (let u = -2; u <= 2; u++) { const px = (dx + u) * 64 + ((dy + v) & 1) * 32 - ax, py = v * 27; if ((px / 66) ** 2 + (py / (py < 0 ? 62 : 28)) ** 2 < 1) casas.set((dx + u) + ',' + (dy + v), T.CASA); }
    }
    for (const k of [...cerca]) if (casas.get(k) !== T.PEDRA || def.pecas.some((q) => q[0] + ',' + q[1] === k)) cerca.delete(k); // a cerca para onde a barraca começa
    return { ...def, casas, anel: cerca };
  })();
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
// ---------- cidade em tamanho de gente (cfg.cidadeNova) ----------
// Lotes: [dx, dy, desenho, virada] a partir do centro; dy é a casa da frente (a quina de baixo da construção).
// Cada cidade tem o seu desenho: marco em lugar diferente, casas em outra ordem e enfeites próprios.
const LOTES_CIDADE = [[0, -6, 'templo_g', 0], [-4, -6, 1, 0], [4, -6, 0, 1], [-8, -6, 2, 0], [8, -6, 1, 1], [-9, 0, 0, 0], [9, 0, 2, 1], [-7, 8, 1, 0], [7, 8, 0, 1], [-4, 10, 2, 0], [4, 10, 1, 1]];
const ENFEITES_CIDADE = [[-3, -4, 'poste'], [3, -4, 'poste'], [-3, 5, 'poste'], [3, 5, 'poste'], [-6, -3, 'canteiro'], [6, -3, 'canteiro'], [-6, 4, 'canteiro'], [6, 4, 'canteiro'], [-10, 4, 'barris'], [10, -4, 'barris'], [-2, -9, 'canteiro'], [2, -9, 'canteiro']];
const POSTES = [[-3, -4, 'poste'], [3, -4, 'poste'], [-3, 5, 'poste'], [3, 5, 'poste']];
const CIDADES_NOVAS = {
  solaria: { lotes: LOTES_CIDADE, enfeites: ENFEITES_CIDADE, rua2: -4.4 },
  // só tem saída a leste: a grande forja fecha o lado oeste
  brasaforte: { lotes: [[-9, 0, 'forja_g', 0], [-1, -8, 2, 0], [-6, -8, 1, 0], [4, -8, 0, 1], [8, -6, 1, 1], [9, 6, 2, 1], [-8, 8, 0, 0], [-4, 10, 1, 0], [5, 8, 0, 1]],
    enfeites: [...POSTES, [-6, 3, 'adorno'], [6, -3, 'adorno'], [-6, -4, 'barris'], [11, 3, 'barris'], [6, 3, 'poste'], [0, 10, 'adorno']], rua2: -5.6 },
  // o farol fica atrás da praça (na frente, cobria quem chegava); ao sul, a vista abre para o mar
  marefunda: { lotes: [[4, -6, 'farol_g', 0], [-4, -6, 0, 0], [-9, -4, 2, 0], [9, -6, 0, 1], [-9, 6, 1, 0], [9, 2, 1, 1], [6, 10, 0, 1], [-5, 10, 2, 0]],
    enfeites: [...POSTES, [-7, 2, 'adorno'], [7, 5, 'adorno'], [3, 10, 'barris'], [-2, 9, 'adorno'], [-3, -9, 'poste'], [2, -9, 'poste'], [10, 7, 'adorno'], [-6, -9, 'barris']], rua2: -4.4 },
  // só tem saída a oeste: a torre fecha o lado leste
  vesperia: { lotes: [[9, 0, 'torre_vesp_g', 0], [-2, -6, 1, 0], [-7, -6, 0, 0], [4, -8, 2, 1], [-9, 6, 1, 0], [-5, 10, 0, 0], [5, 10, 2, 1], [9, 6, 0, 1]],
    enfeites: [...POSTES.slice(0, 3), [-6, -3, 'poste'], [-6, 3, 'adorno'], [6, 4, 'adorno'], [8, -6, 'adorno'], [-10, -4, 'adorno'], [2, 11, 'barris'], [6, -4, 'poste'], [-3, -10, 'adorno']], rua2: -4.4 },
};
// chão ocupado por uma construção: losango de 1, 2, 3 e 2 casas (8 no total)
const baseDaConstrucao = (x, y) => [[x, y], [x - 1, y - 1], [x, y - 1], [x - 1, y - 2], [x, y - 2], [x + 1, y - 2], [x - 1, y - 3], [x, y - 3]];
// muralha: toda casa de dentro que tem vizinha do lado de fora (anel sem falhas), menos nos quatro portões
const dentroDoMuro = (dx, dy) => Math.hypot(dx + (dy & 1) * 0.5, dy) < 13.3;
const muroDaCidade = (dx, dy) => Math.abs(dx) > 1 && Math.abs(dy) > 2 && dentroDoMuro(dx, dy) && hexVizinhos({ x: dx, y: dy }).some((v) => !dentroDoMuro(v.x, v.y));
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
    if (cfg.cidadeNova && (Math.abs(x - c) <= 2 || Math.abs(y - c) <= 1 || dist(x, y + 2) < 14.5 || dist(x, y - 2) < 14.5)) continue; // estradas e entorno da muralha livres
    const r = rnd();
    const cr = cfg.chanceRocha ?? 0.06, ca = cfg.chanceArvore ?? 0.04;
    if (r < cr) mapa[y][x] = T.PEDRA; else if (r < cr + ca) mapa[y][x] = T.ARVORE;
  }
  // casas enfileiradas dos dois lados das ruas (fileiras ímpares), avenida no meio e praça livre
  for (let y = c - 11; y <= c + 11; y++) for (let x = c - 11; x <= c + 11; x++) {
    const d = dist(x, y);
    if (d > 11.2 || d < 4) continue;
    if (cfg.cidadeNova || ruaDaCidade(x, y, c)) continue;
    // Menos casas amontoadas e mais espaçadas para destacar construções maiores e mais proporcionais
    if (((y - c) & 1) === 1 && Math.abs(x - c) % 3 === 1 && rnd() < 0.46) mapa[y][x] = T.CASA;
  }
  // muro de rocha em volta, com portões nos quatro lados
  for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
    const d = dist(x, y);
    if (cfg.cidadeNova ? muroDaCidade(x - c, y - c) : d > 12.6 && d < 13.6 && Math.abs(x - c) > 1 && Math.abs(y - c) > 1) mapa[y][x] = T.PEDRA;
  }
  // veios nas rochas de fora
  let veios = 0;
  for (let t = 0; t < 6000 && veios < cfg.veios.qtd; t++) {
    const x = 1 + Math.floor(rnd() * (MAP_SIZE - 2)), y = 1 + Math.floor(rnd() * (MAP_SIZE - 2));
    if (mapa[y][x] !== T.CHAO || dist(x, y) < 14) continue;
    mapa[y][x] = T.VEIO; veios++;
  }
  for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) if (dist(x, y) < 3.9) mapa[y][x] = T.CHAO;
  if (cfg.bigorna) {
    mapa[c - 2][c + 2] = T.BIGORNA;
    mapa[c - 2][c - 2] = T.ESCULTOR;
    mapa[c + 2][c + 2] = T.ARTESA;
    mapa[c + 2][c - 2] = T.ARMOREIRO;
    mapa[c + 3][c] = T.JOALHEIRO;
  }
  // templo no fim da avenida, ao norte da praça (com margem livre para casas vizinhas não sobreporem o templo)
  if (cfg.cidadeNova) {
    const cid = CIDADES_NOVAS[Object.keys(ZONAS).find((k) => ZONAS[k] === cfg)] || CIDADES_NOVAS.solaria;
    for (const [dx, dy] of cid.lotes) for (const [x, y] of baseDaConstrucao(c + dx, c + dy)) mapa[y][x] = T.CASA;
    for (const [dx, dy] of cid.enfeites) mapa[c + dy][c + dx] = T.PEDRA;
    // mestres espalhados na borda da praça, sem um nome em cima do outro
    for (const [dx, dy, de] of [[4, -2, 2], [-4, -2, -2], [4, 2, 2], [-4, 2, -2]]) { mapa[c + dy][c + dx] = mapa[c + dy][c + de]; mapa[c + dy][c + de] = T.CHAO; }
    mapa[c + 3][c] = T.CHAO; mapa[c + 5][c + 1] = T.JOALHEIRO;
  } else if (cfg.templo) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (dentroDoMapa(c + dx, c - 6 + dy) && mapa[c - 6 + dy][c + dx] === T.CASA) mapa[c - 6 + dy][c + dx] = T.CHAO;
    }
    mapa[c - 6][c] = T.CASA; mapa[c - 6][c - 1] = T.CASA; mapa[c - 6][c + 1] = T.CASA;
  }
  return mapa;
}
// posição do templo (o desenho usa a do meio)
function temploDaCidade(c) { return { x: c, y: c - 6 }; }

// Dungeon: 6 salas temáticas (entrada, duas alas, câmara lateral de veios, antecâmara do mini-chefe e santuário do chefe)
const LAYOUTS_DUNGEON = {
  cripta: {
    salas: [
      { x: 8,  y: 66, w: 12, h: 10, tipo: 'entrada' },
      { x: 10, y: 42, w: 15, h: 14, tipo: 'ala' },
      { x: 34, y: 46, w: 16, h: 14, tipo: 'salao' },
      { x: 60, y: 54, w: 14, h: 12, tipo: 'tesouro' },
      { x: 32, y: 22, w: 16, h: 13, tipo: 'guarda' },
      { x: 56, y: 10, w: 18, h: 16, tipo: 'chefe' },
    ],
    ligacoes: [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5]],
  },
  fornalha: {
    salas: [
      { x: 36, y: 68, w: 12, h: 10, tipo: 'entrada' },
      { x: 12, y: 52, w: 15, h: 13, tipo: 'ala' },
      { x: 35, y: 40, w: 16, h: 14, tipo: 'salao' },
      { x: 60, y: 42, w: 14, h: 12, tipo: 'tesouro' },
      { x: 14, y: 18, w: 15, h: 13, tipo: 'guarda' },
      { x: 42, y: 8,  w: 19, h: 16, tipo: 'chefe' },
    ],
    ligacoes: [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5]],
  },
  santuario: {
    salas: [
      { x: 64, y: 66, w: 12, h: 10, tipo: 'entrada' },
      { x: 54, y: 42, w: 15, h: 13, tipo: 'ala' },
      { x: 28, y: 44, w: 16, h: 14, tipo: 'salao' },
      { x: 8,  y: 52, w: 13, h: 12, tipo: 'tesouro' },
      { x: 24, y: 20, w: 16, h: 13, tipo: 'guarda' },
      { x: 48, y: 8,  w: 19, h: 16, tipo: 'chefe' },
    ],
    ligacoes: [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5]],
  },
};

// mais três desenhos: dois caminhos até o fim, salão no centro e corredor em zigue-zague (a ordem das salas nunca muda)
Object.assign(LAYOUTS_DUNGEON, {
  anel: {
    salas: [
      { x: 36, y: 68, w: 12, h: 10, tipo: 'entrada' },
      { x: 10, y: 50, w: 15, h: 13, tipo: 'ala' },
      { x: 58, y: 48, w: 16, h: 14, tipo: 'salao' },
      { x: 8,  y: 24, w: 14, h: 12, tipo: 'tesouro' },
      { x: 34, y: 28, w: 16, h: 13, tipo: 'guarda' },
      { x: 55, y: 8,  w: 19, h: 16, tipo: 'chefe' },
    ],
    ligacoes: [[0, 1], [0, 2], [1, 3], [3, 4], [2, 4], [4, 5]],
  },
  cruz: {
    salas: [
      { x: 36, y: 68, w: 12, h: 10, tipo: 'entrada' },
      { x: 8,  y: 40, w: 15, h: 13, tipo: 'ala' },
      { x: 34, y: 40, w: 16, h: 14, tipo: 'salao' },
      { x: 62, y: 42, w: 13, h: 12, tipo: 'tesouro' },
      { x: 9,  y: 12, w: 16, h: 13, tipo: 'guarda' },
      { x: 46, y: 8,  w: 19, h: 16, tipo: 'chefe' },
    ],
    ligacoes: [[0, 2], [2, 1], [2, 3], [1, 4], [4, 5]],
  },
  zigue: {
    salas: [
      { x: 8,  y: 66, w: 12, h: 10, tipo: 'entrada' },
      { x: 36, y: 62, w: 15, h: 13, tipo: 'ala' },
      { x: 58, y: 40, w: 16, h: 14, tipo: 'salao' },
      { x: 62, y: 66, w: 13, h: 11, tipo: 'tesouro' },
      { x: 28, y: 32, w: 16, h: 13, tipo: 'guarda' },
      { x: 8,  y: 8,  w: 19, h: 16, tipo: 'chefe' },
    ],
    ligacoes: [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5]],
  },
});

function gerarDungeon(cfg, sementeRun = 0) {
  const seedBase = ((cfg.semente ^ (Math.imul(Number(sementeRun) || 0, 2654435761))) >>> 0) || cfg.semente;
  const rnd = mulberry32(seedBase);
  const mapa = Array.from({ length: MAP_SIZE }, () => Array(MAP_SIZE).fill(T.PEDRA));
  const nomesLay = Object.keys(LAYOUTS_DUNGEON);
  const layBase = sementeRun
    ? LAYOUTS_DUNGEON[nomesLay[Math.floor(rnd() * nomesLay.length)]]
    : (LAYOUTS_DUNGEON[cfg.layout] || LAYOUTS_DUNGEON.cripta);
  const espelharX = sementeRun ? rnd() < 0.5 : false, espelharY = sementeRun ? rnd() < 0.5 : false;
  const salas = layBase.salas.map((s) => ({ ...s,
    x: espelharX ? Math.max(2, Math.min(MAP_SIZE - s.w - 2, MAP_SIZE - s.x - s.w)) : s.x,
    y: espelharY ? Math.max(2, Math.min(MAP_SIZE - s.h - 2, MAP_SIZE - s.y - s.h)) : s.y }));
  const lay = { salas, ligacoes: layBase.ligacoes };
  for (const s of salas) for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) mapa[y][x] = T.CHAO;
  const meio = (s) => ({ x: s.x + Math.floor(s.w / 2), y: s.y + Math.floor(s.h / 2) });
  for (const [a, b] of lay.ligacoes) abrirCaminho(mapa, meio(salas[a]), meio(salas[b]));
  // pilares e poças aleatorizados por semente da run
  for (const s of salas.slice(1)) {
    const m = meio(s);
    const cantos = [
      [s.x + 2, s.y + 2], [s.x + s.w - 3, s.y + 2],
      [s.x + 2, s.y + s.h - 3], [s.x + s.w - 3, s.y + s.h - 3],
    ];
    for (const [px, py] of cantos) {
      if (Math.abs(px - m.x) > 2 && Math.abs(py - m.y) > 2 && (!sementeRun || rnd() < 0.75)) mapa[py][px] = T.PEDRA;
    }
    if (s.tipo === 'salao' || s.tipo === 'chefe' || (sementeRun && rnd() < 0.35)) {
      const pocas = [[s.x + 1, s.y + 1], [s.x + s.w - 2, s.y + 1], [s.x + 1, s.y + s.h - 2], [s.x + s.w - 2, s.y + s.h - 2]];
      for (const [px, py] of pocas) if (!sementeRun || rnd() < 0.8) mapa[py][px] = T.AGUA;
    }
  }
  // veios preciosos concentrados na câmara de tesouro (sala 3) e nas paredes das salas do meio
  let v = 0;
  const salaTesouro = salas[3];
  for (let t = 0; t < 600 && v < Math.min(6, cfg.veios.qtd); t++) {
    const x = salaTesouro.x + 1 + Math.floor(rnd() * (salaTesouro.w - 2));
    const y = salaTesouro.y + 1 + Math.floor(rnd() * (salaTesouro.h - 2));
    const m = meio(salaTesouro);
    if (mapa[y][x] === T.CHAO && Math.abs(x - m.x) + Math.abs(y - m.y) > 2) { mapa[y][x] = T.VEIO; v++; }
  }
  for (let t = 0; t < 2400 && v < cfg.veios.qtd; t++) {
    const s = salas[1 + Math.floor(rnd() * 3)];
    const x = s.x + 1 + Math.floor(rnd() * (s.w - 2)), y = s.y;
    if (mapa[y][x] === T.CHAO && mapa[y - 1][x] === T.PEDRA) { mapa[y][x] = T.VEIO; v++; }
  }
  // garante corredores livres após decoração
  for (const [a, b] of lay.ligacoes) abrirCaminho(mapa, meio(salas[a]), meio(salas[b]));
  return { mapa, salas };
}
function gerarCripta(cfg) { return gerarDungeon(cfg); }

// Onde aparecem o baú do chefe (no lugar em que ele caiu), a saída da sala dele e o baú da câmara do tesouro
function pontosDungeon(mapa, salas) {
  const meio = (s) => ({ x: s.x + Math.floor(s.w / 2), y: s.y + Math.floor(s.h / 2) }), c = meio(salas[5]);
  const perto = (alvo, longeDe) => {
    let melhor = null;
    for (let y = alvo.y - 4; y <= alvo.y + 4; y++) for (let x = alvo.x - 4; x <= alvo.x + 4; x++) {
      const d = hexDist({ x, y }, alvo);
      if (dentroDoMapa(x, y) && mapa[y][x] === T.CHAO && (!longeDe || hexDist({ x, y }, longeDe) > 1) && (!melhor || d < melhor.d)) melhor = { x, y, d };
    }
    return melhor ? { x: melhor.x, y: melhor.y } : { ...alvo };
  };
  return { chefe: perto(c), saida: perto({ x: c.x, y: c.y - 3 }, c), tesouro: perto(meio(salas[3])) };
}

// Acontecimento da incursão: sai da semente, então o grupo inteiro e o servidor veem o mesmo
const EVENTOS_DUNGEON = {
  ronda: { nome: 'Ronda dobrada', texto: 'Há um minichefe a mais no salão. O baú do chefe vai render mais.' },
  cofre: { nome: 'Cofre cheio', texto: 'A câmara do tesouro guarda o dobro de moedas.' },
};
function eventoDungeon(sementeRun) {
  if (!sementeRun) return null;
  const r = mulberry32((Number(sementeRun) ^ 0x5bd1e995) >>> 0)();
  return r < 0.28 ? 'ronda' : r < 0.56 ? 'cofre' : null;
}
// Dungeon do dia: a mesma para todo mundo, troca à meia-noite de Brasília. Só entram na roda as que abrem em qualquer nível.
const RODA_DUNGEONS = ['santuario', 'fornalha', 'abismo_vesp', 'cripta', 'cidadela_sol'];
const dungeonDoDia = (agora) => RODA_DUNGEONS[Math.floor((agora - 10800000) / 86400000) % RODA_DUNGEONS.length];
// Muda quando o desenho ou os monstros das dungeons mudam: página antiga não entra em luta trocada
const DUNGEON_V = 2;

// Gera a região: mapa, portais (saídas) e o ponto de chegada padrão
function gerarZona(id, sementeRun = 0) {
  const cfg = ZONAS[id] || ZONAS[ZONA_INICIAL];
  const m = Math.floor(MAP_SIZE / 2);
  const portais = [];
  let mapa, inicio = { x: m, y: m }, salas = null;
  if (cfg.dungeon) {
    const d = gerarDungeon(cfg, sementeRun);
    mapa = d.mapa; salas = d.salas;
    const e = d.salas[0];
    inicio = { x: e.x + Math.floor(e.w / 2), y: e.y + Math.floor(e.h / 2) };
    // portal de volta à região de origem, no canto da sala de entrada
    const px = e.x + 1, py = e.y + e.h - 2;
    const volta = cfg.saiPara || 'bosque';
    mapa[py][px] = T.SAIDA;
    portais.push({ x: px, y: py, para: volta, chega: entradaDe(volta, id).saida });
  } else {
    mapa = cfg.cidade ? gerarCidade(cfg) : gerarCampo(cfg);
    for (const s of cfg.saidas || []) {
      const l = LADOS[s.lado](m);
      for (const [x, y] of l.portal) { mapa[y][x] = T.SAIDA; portais.push({ x, y, para: s.para, chega: LADOS[OPOSTO[s.lado]](m).chega }); }
      abrirCaminho(mapa, { x: m, y: m }, l.chega);
      abrirCaminho(mapa, l.chega, { x: l.portal[1][0], y: l.portal[1][1] });
    }
    for (const [x, y] of cfg.abrir || []) mapa[y][x] = T.CHAO; // casas que prendiam um veio de minério
    const entradas = cfg.entradas || (cfg.entrada ? [cfg.entrada] : []);
    for (const ent of entradas) {
      const { x, y } = ent;
      for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) mapa[y + dy][x + dx] = T.CHAO;
      mapa[y][x] = T.SAIDA;
      abrirCaminho(mapa, { x: m, y: m }, { x, y: y + 1 });
      const destino = gerarDungeon(ZONAS[ent.para]).salas[0];
      portais.push({ x, y, para: ent.para, chega: { x: destino.x + Math.floor(destino.w / 2), y: destino.y + Math.floor(destino.h / 2) }, dungeon: true });
    }
  }
  return { id, cfg, mapa, portais, inicio, salas };
}
// onde se chega ao sair da dungeon para a região de origem (ao lado da entrada correspondente)
function entradaDe(id, dungId = null) {
  const cfg = ZONAS[id] || {};
  const entradas = cfg.entradas || (cfg.entrada ? [cfg.entrada] : []);
  const e = (dungId && entradas.find((x) => x.para === dungId)) || entradas[0] || { x: Math.floor(MAP_SIZE / 2), y: Math.floor(MAP_SIZE / 2) };
  return { saida: { x: e.x, y: e.y + 2 } };
}

// mapa da região inicial (compatibilidade)
function gerarMapa(id = ZONA_INICIAL) { return gerarZona(id).mapa; }

// Conjunto de casas alcançáveis a partir de um ponto inicial (garante que nenhum monstro nasça preso em ilhas/obstáculos)
function casasAlcancaveis(mapa, inicio) {
  const vis = new Set();
  if (!inicio || !dentroDoMapa(inicio.x, inicio.y)) return vis;
  let sx = inicio.x, sy = inicio.y;
  if (BLOQUEIA.has(mapa[sy][sx])) {
    const v = hexVizinhos(inicio).find((n) => dentroDoMapa(n.x, n.y) && !BLOQUEIA.has(mapa[n.y][n.x]));
    if (!v) return vis;
    sx = v.x; sy = v.y;
  }
  const fila = [[sx, sy]];
  vis.add(`${sx},${sy}`);
  for (let i = 0; i < fila.length; i++) {
    const [x, y] = fila[i];
    for (const nb of hexVizinhos({ x, y })) {
      if (!dentroDoMapa(nb.x, nb.y) || BLOQUEIA.has(mapa[nb.y][nb.x])) continue;
      const k = `${nb.x},${nb.y}`;
      if (vis.has(k)) continue;
      vis.add(k);
      fila.push([nb.x, nb.y]);
    }
  }
  return vis;
}

// Faixas selecionáveis de nível para Dungeons (reaproveita mapas/sprites com variações de monstros e clima!)
const FAIXAS_DUNGEON = {
  1: { id: 1, min: 1,  nome: 'Nv 1–10',  titulo: 'Iniciante', cor: '#b8b2a8', tinta: 0xf4f0ea },
  2: { id: 2, min: 10, nome: 'Nv 10–19', titulo: 'Veterano',  cor: '#e0503c', tinta: 0xffdcd0 },
  3: { id: 3, min: 20, nome: 'Nv 20–29', titulo: 'Campeão',   cor: '#be96e6', tinta: 0xe6d6ff },
  4: { id: 4, min: 30, nome: 'Nv 30–39', titulo: 'Mestre',    cor: '#7ec8ff', tinta: 0xd4ecff },
  5: { id: 5, min: 40, nome: 'Nv 40–50', titulo: 'Mítico',    cor: '#ff4d4d', tinta: 0xffd2ea },
  6: { id: 6, min: 50, nome: 'Nv 50–60', titulo: 'Lendário',  cor: '#ff9526', tinta: 0xfff0c2 },
};

// Quem mora em cada dungeon, faixa por faixa: [comuns do mais fraco ao mais forte, minichefe, chefe].
// "bicho@25" é o bicho da casa numa versão Nv 25 (regras.js cria), com a força de um monstro comum desse nível.
// O chefe é sempre o mais forte da dungeon, e nenhum minichefe entra no sorteio dos comuns.
const POVOS = {
  rubro: [
    ['salamandra@3 cao_brasa@4 salamandra cao_brasa golem_brasa', 'colosso_brasa@8', 'senhor_brasa@10'],
    ['salamandra@10 cao_brasa@12 golem_brasa@12', 'colosso_brasa', 'senhor_brasa'],
    ['cao_brasa@20 salamandra@21 golem_brasa@23 cao_brasa@25 salamandra@28', 'colosso_brasa@26', 'senhor_brasa@28'],
    ['salamandra@31 cao_brasa@33 golem_brasa@35 cao_brasa@36', 'colosso_brasa@36', 'senhor_brasa@39'],
    ['cao_brasa@40 salamandra@42 cao_brasa@43 golem_brasa@45', 'colosso_brasa@44', 'senhor_brasa@45'],
    ['salamandra@51 colosso_prisma cao_brasa@53 golem_brasa@52 cao_brasa@54', 'colosso_brasa@55', 'senhor_brasa@56']],
  cinza: [
    ['corvo_cinza borrao lobo_desbotado grande espectro_tinta', 'guardiao_cinza@8', 'arauto@10'],
    ['espectro_tinta@10 grande@12 lobo_desbotado@12', 'guardiao_cinza', 'arauto'],
    ['lobo_desbotado@20 espectro_tinta@21 grande@23 lobo_desbotado@25 corvo_cinza@28', 'guardiao_cinza@26', 'arauto@28'],
    ['gargula_prisma carneiro_cristal tita_cristal escorpiao_quartzo quimera_cores', 'guardiao_cinza@36', 'arauto@39'],
    ['cacador_cinzento monge_vazio lobo_desbotado@43 grande@45', 'gargula_prisma_elite', 'arauto@45'],
    ['espectro_tinta@51 grande@52 lobo_desbotado@53 quimera_astral espectro_tinta@55', 'guardiao_cinza@55', 'arauto@56']],
  anil: [
    ['espirito@3 caranguejo@4 espirito@5 serpente_gelo@7', 'leviata_geada@8', 'senhora_mare@10'],
    ['espirito caranguejo serpente_gelo espirito@15', 'leviata_geada', 'senhora_mare'],
    ['caranguejo@20 espirito@21 serpente_gelo@23 caranguejo@25 espirito@28', 'leviata_geada@27', 'senhora_mare@28'],
    ['espirito@31 caranguejo@33 serpente_gelo@36 caranguejo@38', 'leviata_geada@36', 'senhora_mare@39'],
    ['serpente_gelo@40 espirito@42 lince_neve gigante_nevasca', 'leviata_geada@42', 'senhora_mare@45'],
    ['arauto_astral caranguejo@52 serpente_astral espirito@55', 'leviata_geada@53', 'senhora_mare@56']],
  aureo: [
    ['mariposa@3 sentinela@4 falcao_solar@5 cavaleiro_solar@7', 'guardiao_sol@8', 'arconte_solar@10'],
    ['falcao_solar@10 cavaleiro_solar@12 mariposa', 'guardiao_sol@15', 'arconte_solar@16'],
    ['sentinela@20 cavaleiro_solar falcao_solar@21 mariposa@21', 'grifo_dourado', 'arconte_solar'],
    ['mariposa@31 cavaleiro_solar@33 sentinela@35 cavaleiro_solar@38', 'guardiao_sol@36', 'arconte_solar@39'],
    ['cavaleiro_solar@40 mariposa@42 cavaleiro_solar@43 sentinela@45', 'grifo_dourado@42', 'arconte_solar@45'],
    ['falcao_solar@51 sentinela@52 cavaleiro_solar@53 quimera_astral', 'guardiao_sol@55', 'arconte_solar@56']],
  violeta: [
    ['sombra@3 cogumelo_esporo@4 sombra@5 aranha@7', 'viuva_eclipse@8', 'lorde_crepusculo@10'],
    ['sombra@10 cogumelo_esporo@12 aranha@14 sombra@15', 'viuva_eclipse@15', 'lorde_crepusculo@16'],
    ['sombra cogumelo_esporo aranha tecelao_sombrio', 'hidra_esporos', 'lorde_crepusculo'],
    ['coruja_penumbra@31 cogumelo_esporo@33 aranha@35 sapo_devorador@38', 'viuva_eclipse@36', 'lorde_crepusculo@39'],
    ['aranha@40 sombra@42 sapo_devorador@43 cogumelo_esporo@45', 'hidra_esporos@44', 'lorde_crepusculo@45'],
    ['coruja_penumbra@51 aranha@52 sapo_devorador@53 espectro_eclipse', 'viuva_eclipse@55', 'lorde_crepusculo@56']],
  nucleo: [null, null, null,
    ['gargula_prisma carneiro_cristal tita_cristal escorpiao_quartzo quimera_cores', 'gargula_prisma_elite@36', 'inquisidor_cinza@39'],
    ['cacador_cinzento monge_vazio gigante_nevasca mamute_ancestral cavaleiro_congelado', 'tita_cristal_elite', 'vigia_nucleo'],
    ['tita_cristal@52 cacador_cinzento@53 monge_vazio@55 executor_cinza', 'tita_cristal_elite@55', 'inquisidor_cinza@56']],
};
const idDoPovo = (t) => t.replace('@', '_n');
const CANTOS_MAPA = ['NO', 'NL', 'SO', 'SL'];
// menor e maior nível dos monstros comuns de cada canto de uma região aberta
function niveisDosCantos(id, monstros) {
  const comuns = (lista) => lista.map((m) => REGRAS.MONSTROS[m.tipo]).filter((m) => m && !m.chefe && !m.raid && !m.minichefe && !m.variante).map((m) => m.nivel), c = Math.floor(MAP_SIZE / 2), res = {};
  if (ZONAS[id]?.dungeon) return res;
  for (const q of CANTOS_MAPA) {
    const n = comuns(monstros.filter((m) => (m.y < c ? 'N' : 'S') + (m.x < c ? 'O' : 'L') === q));
    if (n.length) res[q] = [Math.min(...n), Math.max(...n)];
  }
  return res;
}
// comuns, minichefe e chefe de uma dungeon na faixa escolhida (as três do Nv 50+ têm elenco próprio, sala por sala)
function povoDaDungeon(id, faixaTier) {
  const cfg = ZONAS[id] || {}, f = Number(faixaTier) || 0, sala = cfg.monstros?.porSala;
  const linha = f && cfg.faixaNativa !== f && POVOS[cfg.povo]?.[f - 1];
  if (linha) return { comuns: linha[0].split(' ').map(idDoPovo), mini: idDoPovo(linha[1]), chefe: idDoPovo(linha[2]) };
  if (!sala) return null;
  return { porSala: sala, comuns: [...new Set([...sala.slice(0, 4).flat(), ...sala[4].slice(1)])], mini: sala[4][0], chefe: cfg.monstros.chefe };
}

// Monstros da região: posição e tipo. Nas dungeons, por sala (ou pela faixa de nível escolhida), com chefe na última.
function listaMonstros(mapa, id = ZONA_INICIAL, sementeRun = 0, faixaTier = 0) {
  const cfg = ZONAS[id] || ZONAS[ZONA_INICIAL];
  const seedM = ((cfg.monstros.semente ^ (Math.imul(Number(sementeRun) || 0, 2246822519)) ^ (Math.imul(Number(faixaTier) || 0, 3266489917))) >>> 0) || cfg.monstros.semente;
  const rnd = mulberry32(seedM);
  const lista = [];
  if (cfg.dungeon) {
    const salas = gerarDungeon(cfg, sementeRun).salas;
    const meio = (s) => ({ x: s.x + Math.floor(s.w / 2), y: s.y + Math.floor(s.h / 2) });
    const alc = casasAlcancaveis(mapa, meio(salas[0]));
    const povo = povoDaDungeon(id, faixaTier), n = povo.comuns.length, f = Number(faixaTier) || 0;
    // os mais fracos ficam perto da entrada e os mais fortes perto do chefe
    const TRECHO = { 1: [0, 0.5], 2: [0.2, 0.8], 3: [0.45, 1], 4: [0.6, 1] };
    const sorteia = (i, q) => Array.from({ length: q }, () => povo.comuns[Math.min(n - 1, Math.floor((TRECHO[i][0] + rnd() * (TRECHO[i][1] - TRECHO[i][0])) * n))]);
    const ponto = pontosDungeon(mapa, salas), porSala = f >= 4 ? 5 : 4, extra = eventoDungeon(sementeRun) === 'ronda';
    salas.forEach((s, i) => {
      if (i === 0 || i === 5) return;
      const listaSala = povo.porSala ? [...(povo.porSala[i] || [])] : i === 4 ? [povo.mini, ...sorteia(4, porSala - 1)] : sorteia(i, porSala);
      if (extra && i === 2) listaSala.unshift(povo.mini);
      for (const tipo of listaSala) {
        for (let t = 0; t < 250; t++) {
          const x = s.x + 2 + Math.floor(rnd() * Math.max(1, s.w - 4)), y = s.y + 2 + Math.floor(rnd() * Math.max(1, s.h - 4));
          if (BLOQUEIA.has(mapa[y][x]) || !alc.has(`${x},${y}`) || (i === 3 && x === ponto.tesouro.x && y === ponto.tesouro.y) || lista.some((m) => hexDist(m, { x, y }) < 3)) continue;
          lista.push({ x, y, tipo, sala: i }); break;
        }
      }
    });
    const chefe = meio(salas[5]);
    lista.push({ x: chefe.x, y: chefe.y, tipo: povo.chefe, sala: 5 }); // o chefe é sempre o último da lista
    return lista;
  }
  const c = Math.floor(MAP_SIZE / 2);
  const alc = casasAlcancaveis(mapa, { x: c, y: c });
  const minLonge = cfg.bigorna ? Math.max(cfg.monstros.longe || 6, 8) : (cfg.monstros.longe || 6);
  let tentativas = 0;
  while (lista.length < cfg.monstros.qtd && tentativas++ < 14000) {
    const x = 2 + Math.floor(rnd() * (MAP_SIZE - 4));
    const y = 2 + Math.floor(rnd() * (MAP_SIZE - 4));
    if (BLOQUEIA.has(mapa[y][x]) || mapa[y][x] === T.SAIDA || Math.hypot(x - c, y - c) < minLonge) continue;
    if (!alc.has(`${x},${y}`)) continue;
    const vizLivres = hexVizinhos({ x, y }).filter((v) => dentroDoMapa(v.x, v.y) && !BLOQUEIA.has(mapa[v.y][v.x])).length;
    if (vizLivres < 2) continue;
    if (lista.some((m) => hexDist(m, { x, y }) < 4)) continue;
    const d = Math.hypot(x - c, y - c), r = rnd();
    const q = (y < c ? 'N' : 'S') + (x < c ? 'O' : 'L');
    const povo = cfg.monstros.cantos?.[q]?.split(' ');
    lista.push({ x, y, tipo: povo ? idDoPovo(povo[Math.floor(r * povo.length)]) : cfg.monstros.tipos(d, r, q) });
  }
  // Minichefes vagantes em todos os mapas abertos + Boss Raids 3+ separadas das dungeons nos mapas endgame
  const campo = {
    clareira: ['alfa_cinzento'],
    bosque: ['corvo_ancio'],
    margem: ['espectro_mare'],
    brasaforte: ['colosso_brasa'],
    marefunda: ['leviata_geada'],
    solaria: ['guardiao_sol'],
    vesperia: ['viuva_eclipse'],
    serra_prisma: ['andarilho_vidro', 'mae_prisma'],
    planalto_astral: ['errante_astral', 'leviata_celeste'],
    fronteira_eclipse: ['espreita_eclipse', 'sol_negro'],
  }[id];
  if (campo) {
    const opcoes = lista.filter((m) => !m.tipo.includes('elite')).sort((a, b) => hexDist(b, { x: c, y: c }) - hexDist(a, { x: c, y: c }));
    if (campo.length === 2) {
      if (id === 'planalto_astral' && opcoes[3]) opcoes[3].tipo = 'cinzento_devorador';
      if (opcoes.length >= 3) { opcoes[0].tipo = campo[1]; opcoes[1].tipo = opcoes[2].tipo = campo[0]; }
    } else if (opcoes.length >= 2) {
      // 1 a 2 minichefes vagantes espalhados nas bordas do mapa
      opcoes[0].tipo = campo[0];
      if (opcoes.length >= 6 && rnd() < 0.65) opcoes[Math.min(5, opcoes.length - 1)].tipo = campo[0];
    }
  }
  // o chefão de raid é sempre o último da lista: o número dele não muda, e o relógio diz se ele está lá
  for (const o of CHEFOES) if (o.zona === id) lista.push({ x: o.x, y: o.y, tipo: o.tipo, chefao: true });
  return lista;
}

// ---------- Chefões de raid ----------
// Quatro chefões gigantes, um de cada nível, ficam 30 minutos no mundo e vão embora, vencidos ou não. Dez minutos depois nascem os outros quatro.
// Cada um tem o seu lugar fixo. Quem é a vez sai só do relógio: servidor e navegadores concordam sem trocar mensagem.
// Uma vez é Solária 30 + Picos 40 + Vespéria 50 + Fronteira 60; na outra, Serra 30 + Maré Funda 40 + Planalto 50 + Brasaforte 60. Cada um volta de 1h20 em 1h20.
const CHEFAO = { CICLO_MS: 2400000, DURA_MS: 1800000, FUSO_MS: 10800000 };
// a posição par ou ímpar na lista diz em qual das duas vezes ele nasce
const CHEFOES = [
  { tipo: 'chefao_solaria', zona: 'solaria', x: 40, y: 20 },
  { tipo: 'chefao_serra', zona: 'serra_prisma', x: 16, y: 63 },
  { tipo: 'chefao_picos', zona: 'picos_silencio', x: 20, y: 53 },
  { tipo: 'chefao_mare', zona: 'marefunda', x: 66, y: 38 },
  { tipo: 'chefao_vesperia', zona: 'vesperia', x: 43, y: 21 },
  { tipo: 'chefao_planalto', zona: 'planalto_astral', x: 49, y: 73 },
  { tipo: 'chefao_fronteira', zona: 'fronteira_eclipse', x: 56, y: 52 },
  { tipo: 'chefao_brasa', zona: 'brasaforte', x: 39, y: 14 },
];
function chefoesDoTurno(turno) {
  const nasce = turno * CHEFAO.CICLO_MS + CHEFAO.FUSO_MS, par = Math.abs(turno % 2);
  return CHEFOES.filter((_, i) => i % 2 === par).map((c) => ({ ...c, turno, nasce, some: nasce + CHEFAO.DURA_MS }));
}
const turnoDeChefao = (agora) => Math.floor((agora - CHEFAO.FUSO_MS) / CHEFAO.CICLO_MS);
// Os chefões que estão no mundo agora (ou lista vazia). "folga" aceita o pedido que viajou enquanto eles iam embora.
function chefoesAgora(agora, folga = 0) {
  return chefoesDoTurno(turnoDeChefao(agora)).filter((c) => agora < c.some + folga);
}
// Próxima aparição de cada chefão (a que está acontecendo conta), na ordem do relógio
function agendaDeChefoes(agora) {
  const lista = [];
  for (let t = turnoDeChefao(agora); lista.length < CHEFOES.length; t++) {
    for (const c of chefoesDoTurno(t)) if (c.some > agora && !lista.some((o) => o.tipo === c.tipo)) lista.push(c);
  }
  return lista;
}

// Veios da região: posição e tipo de minério
// ---------- Baús perdidos ----------
// Nascem ao acaso nas regiões abertas (nunca em dungeon). O lugar sai do relógio e da região, então servidor e
// navegadores chegam ao mesmo baú sem trocar mensagem nenhuma. Cada região tem 3 vagas; cada vaga vira a cada 10 min.
const BAU = { TURNO_MS: 600000, VAGAS: 3, CHANCE: 0.5, POR_DIA: 30 };
const casasDeBau = {};
function bausDaZona(id, agora) {
  const cfg = ZONAS[id];
  if (!cfg || cfg.dungeon) return [];
  const casas = casasDeBau[id] ||= (() => {
    const z = gerarZona(id), livre = casasAlcancaveis(z.mapa, z.inicio), L = [], longe = (o, x, y, d) => Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) >= d;
    const bichos = listaMonstros(z.mapa, id);
    for (let y = 4; y < MAP_SIZE - 5; y++) for (let x = 4; x < MAP_SIZE - 4; x++) {
      if (z.mapa[y][x] !== T.CHAO || !livre.has(x + ',' + y) || !longe(z.inicio, x, y, 9)) continue;
      // lugar aberto, sem árvore ou pedra na frente escondendo o baú
      let aberto = true;
      for (let dy = -1; dy <= 3 && aberto; dy++) for (let dx = -1; dx <= 1; dx++) if (BLOQUEIA.has(z.mapa[y + dy][x + dx])) aberto = false;
      if (aberto && z.portais.every((o) => longe(o, x, y, 4)) && bichos.every((o) => longe(o, x, y, 2))) L.push({ x, y });
    }
    return L;
  })();
  const lista = [], base = [...id].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
  for (let i = 0; i < BAU.VAGAS && casas.length; i++) {
    const t = agora + i * BAU.TURNO_MS / BAU.VAGAS, turno = Math.floor(t / BAU.TURNO_MS), rnd = mulberry32(base ^ Math.imul(turno * BAU.VAGAS + i, 0x9e3779b1));
    if (rnd() >= BAU.CHANCE) continue;
    const c = casas[Math.floor(rnd() * casas.length)];
    if (!lista.some((b) => b.x === c.x && b.y === c.y)) lista.push({ ...c, vaga: i, turno, some: agora + BAU.TURNO_MS - (t % BAU.TURNO_MS) });
  }
  return lista;
}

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
