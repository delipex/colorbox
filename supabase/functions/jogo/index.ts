// @ts-nocheck
// ARQUIVO GERADO por supabase/montar-funcao.js: não edite à mão.
import { createClient } from 'npm:@supabase/supabase-js@2';

// ===== src/mapa.js =====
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


// ===== src/regras.js =====
/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE — regras do jogo, sem nada de desenho.
// Ficam separadas de propósito: mais tarde este mesmo código roda no servidor
// (Supabase Edge Function), e o navegador só mostra o resultado. Assim ninguém trapaceia.

const REGRAS = (() => {
  const ARENA = 11;           // arena de 11 x 11 casas
  const TEMPO_TURNO = 60;     // segundos por turno
  const MAX_ARMADILHAS = 4;   // limite de armadilhas/minas ativas por lado na arena
  const CURA_PROPRIA = 0.4;
  const NIVEL_MAX = 60, COMUM_DANO = 1.4, MINI_DANO = 1.25, CHEFE_DANO = 1.15, CHEFE_CURA_ = 0.5, RAID_DANO_ = 1.8;
  const PONTOS_POR_NIVEL = 3;

  // Tipos de casa (iguais aos do mapa)
  const CHAO = 0, PEDRA = 1, ARVORE = 2, AGUA = 3, VEIO = 4, BIGORNA = 5, VENDEDOR = 7, CASA = 8, ESCULTOR = 9, ARTESA = 10;
  const bloqueiaPasso = (t) => t === PEDRA || t === ARVORE || t === AGUA || t === VEIO || t === BIGORNA || t === VENDEDOR || t === CASA || t === ESCULTOR || t === ARTESA;
  const bloqueiaVisao = (t) => t === PEDRA || t === ARVORE || t === VEIO || t === BIGORNA || t === VENDEDOR || t === CASA || t === ESCULTOR || t === ARTESA;

  // ---------- Moedas, mercadora e poção ----------
  const MOEDAS_MONSTRO = {
    desbotado: [3, 5], corvo_cinza: [4, 6], borrao: [5, 8], lobo_desbotado: [6, 10], grande: [9, 14], espectro_tinta: [11, 16],
    guardiao_cinza: [26, 38], arauto: [55, 75],
    salamandra: [6, 9], cao_brasa: [8, 12], golem_brasa: [14, 21], senhor_brasa: [52, 72],
    espirito: [12, 18], caranguejo: [15, 22], serpente_gelo: [20, 28], senhora_mare: [72, 98],
    mariposa: [18, 26], falcao_solar: [22, 32], sentinela: [26, 38],
    cavaleiro_solar: [30, 42], grifo_dourado: [56, 78], arconte_solar: [115, 155],
    sombra: [26, 38], cogumelo_esporo: [30, 42], aranha: [34, 48],
    tecelao_sombrio: [38, 54], hidra_esporos: [74, 102], lorde_crepusculo: [160, 215],
    gargula_prisma: [38, 56], tita_cristal: [48, 70], quimera_cores: [56, 82], cacador_cinzento: [64, 94],
    gargula_prisma_elite: [110, 155], tita_cristal_elite: [135, 185], cacador_cinzento_elite: [165, 225],
    inquisidor_cinza: [140, 195], cinzento_devorador: [320, 450],
    arauto_astral: [78, 110], colosso_prisma: [86, 122], serpente_astral: [92, 130], quimera_astral: [98, 138],
    espectro_eclipse: [106, 148], executor_cinza: [114, 158], draco_crepusculo: [128, 176],
    sentinela_astral_elite: [210, 285], quimera_abissal_elite: [240, 320], inquisidor_eclipse_elite: [280, 375],
    coruja_penumbra: [42, 60], sapo_devorador: [46, 64], carneiro_cristal: [43, 62], escorpiao_quartzo: [50, 74], monge_vazio: [67, 97], lince_neve: [68, 98], gigante_nevasca: [71, 101], carpideira_gelo: [72, 103], mamute_ancestral: [74, 105], cavaleiro_congelado: [76, 108], ceifador_vazio: [121, 167], serafim_caido: [134, 186],
    soberano_obsidiana: [340, 460], matriarca_nevoa: [380, 510], arquiteto_eclipse: [450, 620],
  };
  const PRECOS = { pocao: 12 };                                   // a mercadora vende
  const VENDA = { ferro: 2, cobre: 3, cristal: 6, po: 1, tinta: 2, nucleo: 5, rubro: 4, escama: 3, carvao: 2, ambar: 4, po_luz: 3, lasca: 2, sal: 4, perola: 5, quitina: 2, ametista: 4, seda: 3, essencia: 5 }; // a mercadora compra
  const POCAO = { nome: 'Poção de vida', cura: 0.15, custo: 2, maxPorLuta: 4 };
  function comprar(p, item, qtd) {
    qtd = Math.floor(qtd);
    if (!Object.hasOwn(PRECOS, item) || !(qtd >= 1 && qtd <= 20)) return { erro: 'Compra inválida.' };
    const custo = PRECOS[item] * qtd, inv = p.inventario;
    if ((inv.moedas || 0) < custo) return { erro: 'Moedas insuficientes.' };
    inv.moedas = (inv.moedas || 0) - custo;
    if (item === 'pocao') inv.pocoes = (inv.pocoes || 0) + qtd;
    return { custo };
  }
  function vender(p, material, qtd) {
    qtd = Math.floor(qtd);
    const tem = (p.inventario.materiais || {})[material] || 0;
    if (!Object.hasOwn(VENDA, material) || !(qtd >= 1) || qtd > tem) return { erro: 'Venda inválida.' };
    p.inventario.materiais[material] = tem - qtd;
    if (!p.inventario.materiais[material]) delete p.inventario.materiais[material];
    const ganho = VENDA[material] * qtd;
    p.inventario.moedas = (p.inventario.moedas || 0) + ganho;
    return { ganho };
  }

  // ---------- Cores (ordem do círculo: a oposta fica a 2 casas) ----------
  // Cada ponto numa cor dá +1% de força nas habilidades dessa cor (+0,35% nas neutras pela cor primária).
  const MATIZES = ['rubro', 'aureo', 'anil', 'violeta'];
  const INFO_MATIZ = {
    rubro:   { nome: 'Rubro',   cor: 0xc8423c, tema: 'fogo e sangue', bonus: 'Brasas que queimam e explodem com 5, ferindo quem está em volta. +1% nas skills rubras por ponto.' },
    aureo:   { nome: 'Áureo',   cor: 0xd9b85a, tema: 'luz e ordem',   bonus: 'Sela um inimigo e bate 15% mais nele. Escudos e curas. +1% nas skills áureas por ponto.' },
    anil:    { nome: 'Anil',    cor: 0x4a72c4, tema: 'gelo e maré',   bonus: 'Frio que tira energia e força e congela com 3. Empurra e puxa. +1% nas skills anis por ponto.' },
    violeta: { nome: 'Violeta', cor: 0x8a5ab8, tema: 'vazio e veneno', bonus: 'Doses de veneno que somam até 10, teleporte e cópias. +1% nas skills violetas por ponto.' },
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
    investida:   { nome: 'Investida',       custo: 3, alvo: 'inimigo', alcance: [2, 4], linha: true, dano: [8, 11], avancar: true, desc: 'Corre em linha reta até o alvo e bate (3 EN).' },
    // Lâmina
    corte:       { nome: 'Corte',           custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [10, 14], desc: 'Golpe forte ao lado. Pelas costas do inimigo ganha +18% dano e +15% crítico!' },
    avanco:      { nome: 'Avanço',          custo: 2, alvo: 'inimigo', alcance: [1, 4], teleAdj: 'costas', dano: [5, 8], desc: 'Teleporta para as costas do inimigo (alc 1–4), causando 5–8 de dano com Flanco (+18% dano, +15% crit) e deixando você atrás dele!' },
    redemoinho:  { nome: 'Redemoinho',      custo: 4, alvo: 'area', dano: [9, 13], desc: 'AoE: acerta todos ao redor (4 EN).' },
    sangrar:     { nome: 'Sangrar',         custo: 4, alvo: 'inimigo', alcance: [1, 1], dano: [5, 7], sangramento: { dano: 5, turnos: 2 }, desc: 'Ferida que causa 5 de dano por 2 turnos.' },
    // Atirador
    flecha:      { nome: 'Flecha',          custo: 3, alvo: 'inimigo', alcance: [1, 5], visao: true, dano: [7, 10], desc: 'Tiro de média distância.' },
    tiroPreciso: { nome: 'Tiro preciso',    custo: 5, alvo: 'inimigo', alcance: [3, 6], visao: true, dano: [11, 15], desc: 'Tiro forte, só de longe.' },
    recuar:      { nome: 'Recuar',          custo: 2, alvo: 'casa', alcance: [1, 3], caminhoMax: 3, recarga: 1, desc: 'Anda até 3 casas por 2 de energia. Recarga de 1 turno.' },
    tiroImpacto: { nome: 'Tiro de impacto', custo: 4, alvo: 'inimigo', alcance: [2, 5], visao: true, dano: [5, 7], empurrar: 2, recarga: 1, desc: 'Empurra o alvo 2 casas. Recarga de 1 turno.' },
    // Tecelão
    fio:         { nome: 'Fio de cor',      custo: 3, alvo: 'inimigo', alcance: [1, 4], visao: true, dano: [7, 10], desc: 'Fio colorido que corta à distância.' },
    restaurar:   { nome: 'Restaurar',       custo: 3, alvo: 'si', cura: [11, 15], desc: 'Recupera vida.' },
    enredar:     { nome: 'Enredar',         custo: 4, alvo: 'inimigo', alcance: [1, 5], visao: true, dano: [4, 6], lentidao: 3, desc: 'Prende: o alvo perde 3 de energia no próximo turno.' },
    drenar:      { nome: 'Drenar',          custo: 4, alvo: 'inimigo', alcance: [1, 3], visao: true, dano: [6, 9], curaPct: 0.5, desc: 'Causa dano e cura metade.' },
    // Novas habilidades exclusivas de Ramo do Tecelão (Clérigo vs Invocador)
    bencaoPrisma:     { nome: 'Bênção Prismática',  custo: 4, alvo: 'si', cura: [16, 22], regeneracao: { cura: 6, turnos: 2 }, purificar: true, recarga: 2, icone: 'restaurar_aureo', desc: 'Cura 16–22, regenera 6/t por 2 turnos e purifica efeitos ruins.' },
    santuarioLuz:     { nome: 'Santuário de Luz',   custo: 5, alvo: 'si', escudo: [22, 28], cura: [14, 18], recarga: 3, icone: 'sub_convergencia_vital', desc: 'Escudo massivo (22–28) + cura imediata (14–18).' },
    invocarTotem:     { nome: 'Totem Prismático',   custo: 4, alvo: 'casa', alcance: [1, 4], recarga: 2, icone: 'sub_pulso_arcano', invocar: { nome: 'Totem Prismático', dano: [10, 14], alcance: 4, turnos: 3, cor: 'anil' }, desc: 'Invoca um Totem por 3 turnos que dispara 10–14 de dano no inimigo próximo (alc 4) a cada turno.' },
    invocarSentinela: { nome: 'Sentinela Elemental',custo: 5, alvo: 'casa', alcance: [1, 4], recarga: 3, icone: 'sub_cataclismo_prismatico', invocar: { nome: 'Sentinela Elemental', dano: [15, 20], alcance: 5, turnos: 3, cor: 'rubro', queimadura: { dano: 5, turnos: 2 } }, desc: 'Invoca uma Sentinela por 3 turnos que dispara 15–20 de dano + Queimadura (5/t) a cada turno.' },
  };

  const CLASSES = {
    guardiao: { nome: 'Guardião', vida: 66, habilidades: ['golpeEscudo', 'muralha', 'desafio', 'investida'] },
    lamina:   { nome: 'Lâmina',   vida: 54, habilidades: ['corte', 'avanco', 'redemoinho', 'sangrar'] },
    atirador: { nome: 'Atirador', vida: 46, habilidades: ['flecha', 'tiroPreciso', 'recuar', 'tiroImpacto'] },
    tecelao:  { nome: 'Tecelão',  vida: 48, habilidades: ['fio', 'restaurar', 'enredar', 'drenar'] },
  };

  // ---------- Subclasses: escolha no Nv 20 (define os 2 elementos) → evolução e reação no Nv 50 ----------
  const OPOSTA = { rubro: 'anil', anil: 'rubro', aureo: 'violeta', violeta: 'aureo' };
  const MAX_ATIVAS = 6;
  const RAMOS_SUBCLASSE = {
    guardiao: {
      A: {
        codigo: 'A', titulo: 'Caminho do Templo', resumo: 'Luta na frente e protege o grupo: escudos fortes, juramento e golpes que curam aliados.',
        sub1: { id: 'baluarte', nome: 'Templário', nivel: 20, passiva: 'Voto de Proteção', desc: 'Recebe 12% menos dano, seus escudos são 15% maiores e o Martelo de luz também cura o aliado mais ferido a até 3 casas.' },
        sub2: { id: 'colosso', nome: 'Paladino', nivel: 50, passiva: 'Inabalável', desc: '+20% de vida máxima, imune a empurrão/puxão e Cristal: congelar um alvo selado dá escudo de 12% da vida.' },
      },
      B: {
        codigo: 'B', titulo: 'Caminho da Fúria', resumo: 'Lutador ofensivo: pressão corpo a corpo, impacto brutal e execução.',
        sub1: { id: 'vanguarda', nome: 'Vanguarda', nivel: 20, passiva: 'Linha de frente', desc: '+6% de dano corpo a corpo e recebe 10% menos dano ao lado de inimigos.' },
        sub2: { id: 'destruidor', nome: 'Destruidor', nivel: 50, passiva: 'Quebra-cerco', desc: '+25% de dano contra alvos abaixo de 40% de vida e Febre: brasas que explodem espalham o veneno do alvo.' },
      },
    },
    lamina: {
      A: {
        codigo: 'A', titulo: 'Caminho da Precisão', resumo: 'Duelista ágil: combos diretos, crítico elevado e sustento em combate.',
        sub1: { id: 'duelista', nome: 'Duelista', nivel: 20, passiva: 'Primeiro sangue', desc: 'O primeiro golpe de cada turno causa +20% de dano. Recebe 15% menos dano de quem está colado e chama menos atenção em grupo.' },
        sub2: { id: 'mestreLaminas', nome: 'Mestre das Lâminas', nivel: 50, passiva: 'Dança Letal', desc: '+8% de crítico e Purgação: brasas que explodem num selado curam 2% da vida.' },
      },
      B: {
        codigo: 'B', titulo: 'Caminho das Sombras', resumo: 'Assassino de desgaste: veneno, frio, mobilidade e execução.',
        sub1: { id: 'sombra', nome: 'Sombra', nivel: 20, passiva: 'Corte Venenoso', desc: '+20% de dano em efeitos contínuos e +8% de crítico.' },
        sub2: { id: 'ceifadora', nome: 'Ceifador', nivel: 50, passiva: 'Colheita', desc: '+30% de dano contra alvos abaixo de 30% de vida e Pântano: cada frio aplicado também vira 1 dose de veneno.' },
      },
    },
    atirador: {
      A: {
        codigo: 'A', titulo: 'Caminho da Caça', resumo: 'Armadilheiro tático: controle de arena, armadilhas e zona.',
        sub1: { id: 'cacador', nome: 'Caçador', nivel: 20, passiva: 'Terreno Preparado', desc: '+14% de dano, mais 20% em habilidades de controle e armadilhas, e +20% de vida.' },
        sub2: { id: 'guardiaoCaca', nome: 'Guardião da Caça', nivel: 50, passiva: 'Mestre da Emboscada', desc: '+12% dano geral, +10% crítico e Vapor: fogo e frio no mesmo alvo tiram 2 de alcance e 15% da força dele.' },
      },
      B: {
        codigo: 'B', titulo: 'Caminho do Sniper', resumo: 'Atirador de Elite: alcance ampliado e disparos críticos devastadores.',
        sub1: { id: 'batedor', nome: 'Atirador de Elite', nivel: 20, passiva: 'Olhos atentos', desc: '+1 de alcance em todas as habilidades à distância. Recebe 15% menos dano de quem está a 3 casas ou mais.' },
        sub2: { id: 'olhoFalcao', nome: 'Olho de Falcão', nivel: 50, passiva: 'Mira certeira', desc: '+15% de chance de crítico à distância e Eclipse: se o selado morrer, selo e veneno pulam para o inimigo mais perto.' },
      },
    },
    tecelao: {
      A: {
        codigo: 'A', titulo: 'Caminho da Luz', resumo: 'Healer e Suporte forte: curas potentes, regeneração, purificação e escudos.',
        sub1: { id: 'clerigo', nome: 'Clérigo', nivel: 20, passiva: 'Mão Serena', desc: '+25% de cura e escudos mágicos. A cura vale inteira nos aliados e 40% em você.' },
        sub2: { id: 'sumoArcanista', nome: 'Sumo Arcanista', nivel: 50, passiva: 'Fluxo Sagrado', desc: '+1 de energia por turno, +15% cura/escudo e Cristal: congelar um alvo selado dá escudo de 8% da vida.' },
      },
      B: {
        codigo: 'B', titulo: 'Caminho das Invocações', resumo: 'Invocador ofensivo: invoca Totens e Sentinelas na arena que atacam todo turno!',
        sub1: { id: 'invocador', nome: 'Invocador', nivel: 20, passiva: 'Vínculo Prismático', desc: 'Suas invocações (Totens/Sentinelas) causam +25% de dano. Com uma delas em campo, você recebe 15% menos dano.' },
        sub2: { id: 'arquimago', nome: 'Arquimago Invocador', nivel: 50, passiva: 'Domínio Arcano', desc: '+15% dano mágico, invocações duram +1 turno e Febre: brasas que explodem espalham o veneno do alvo.' },
      },
    },
  };
  const SUBCLASSES = {
    guardiao: [RAMOS_SUBCLASSE.guardiao.A.sub1, RAMOS_SUBCLASSE.guardiao.A.sub2],
    lamina:   [RAMOS_SUBCLASSE.lamina.A.sub1, RAMOS_SUBCLASSE.lamina.A.sub2],
    atirador: [RAMOS_SUBCLASSE.atirador.B.sub1, RAMOS_SUBCLASSE.atirador.B.sub2],
    tecelao:  [RAMOS_SUBCLASSE.tecelao.A.sub1, RAMOS_SUBCLASSE.tecelao.B.sub2],
  };
  // variantes: [habilidade 1..4 transformadas, assinatura]. Campos herdados da habilidade base.
  const VARIANTES = {
    guardiao: {
      rubro: [
        { nome: 'Golpe sangrento', custoVida: 4, dano: [10, 13], sangramento: { dano: 3, turnos: 2 }, desc: 'Custa também 4 de vida. 10 a 13 de dano, empurra 1 e faz sangrar (3 por turno, 2 turnos).' },
        { nome: 'Pacto de sangue', escudo: [10, 14], pacto: 0.3, desc: 'Escudo de 10 a 14. 30% do que ele absorver vira cura no seu próximo golpe.' },
        { nome: 'Marca da presa', dano: [3, 5], lentidao: 2, rouboTemp: 0.15, desc: '3 a 5 de dano e o alvo perde 2 de energia. Por 2 turnos você rouba 15% do dano que causar.' },
        { nome: 'Investida voraz', dano: [9, 12], curaSeSangra: 6, desc: 'Corre até o alvo: 9 a 12 de dano. Se ele estiver sangrando, você cura 6.' },
        { nome: 'Execução', custo: 5, alvo: 'inimigo', alcance: [1, 1], custoVida: 8, dano: [14, 18], bonusVidaBaixa: { limite: 0.3, mult: 1.5 }, desc: 'Custa 8 de vida. 14 a 18 de dano, +50% contra alvo abaixo de 30% de vida.' },
      ],
      ambar: [
        { nome: 'Escudo incandescente', brasas: 2, desc: '7 a 10 de dano, empurra 1 e deixa 2 brasas.' },
        { nome: 'Fornalha', escudo: [10, 14], chamasVolta: 1, desc: 'Escudo de 10 a 14. As casas em volta pegam fogo por 1 turno (4 de dano para quem estiver nelas).' },
        { nome: 'Provocação ardente', dano: [3, 5], lentidao: 0, brasas: 1, puxar: 1, desc: '3 a 5 de dano, deixa 1 brasa e puxa o alvo 1 casa na sua direção.' },
        { nome: 'Rastro de brasas', chamasRastro: 2, desc: 'Corre até o alvo: 8 a 11 de dano. As casas por onde passou ficam em chamas por 2 turnos.' },
        { nome: 'Erupção', custo: 5, alvo: 'area', dano: [8, 11], detonar: 4, desc: '8 a 11 de dano em todos ao redor e detona as brasas deles (+4 de dano por brasa).' },
      ],
      aureo: [
        { nome: 'Golpe do juízo', bonusSeAtacou: 1.5, desc: '7 a 10 de dano e empurra 1. +50% se o alvo te atacou no último turno.' },
        { nome: 'Égide', escudo: [14, 18], desc: 'Escudo de 14 a 18.' },
        { nome: 'Convocação', dano: [3, 5], lentidao: 0, marcar: true, escudoSi: 6, desc: '3 a 5 de dano, marca o alvo (+15% de dano nele) e você ganha 6 de escudo.' },
        { nome: 'Avanço consagrado', dano: [7, 10], curaSi: 6, desc: 'Corre até o alvo: 7 a 10 de dano e você cura 6.' },
        { nome: 'Sol partido', custo: 5, alvo: 'area', dano: [8, 11], escudoSi: 8, desc: '8 a 11 de dano em todos ao redor e você ganha 8 de escudo.' },
      ],
      verdete: [
        { nome: 'Golpe corrosivo', dano: [6, 9], corrosao: 1, desc: '6 a 9 de dano, empurra 1 e corrói: o alvo recebe +10% de dano por 2 turnos (acumula até 3 vezes).' },
        { nome: 'Casca de espinhos', escudo: [10, 14], reflexo: 0.5, desc: 'Escudo de 10 a 14. Até o seu próximo turno, devolve 50% do dano recebido de perto.' },
        { nome: 'Esporos', dano: [2, 3], lentidao: 2, veneno: 2, desc: '2 a 3 de dano, 2 doses de veneno e o alvo perde 2 de energia.' },
        { nome: 'Raiz', dano: [7, 10], enraizar: 1, desc: 'Corre até o alvo: 7 a 10 de dano. Ele fica enraizado e não anda no próximo turno.' },
        { nome: 'Muralha viva', custo: 4, alvo: 'si', regen: { valor: 8, turnos: 3 }, desc: 'Regenera 8 de vida no início dos seus próximos 3 turnos.' },
      ],
      anil: [
        { nome: 'Onda', empurrar: 2, lentidao: 1, desc: '7 a 10 de dano, empurra 2 casas e tira 1 de energia.' },
        { nome: 'Gelo firme', escudo: [10, 14], gelarAtacante: 2, desc: 'Escudo de 10 a 14. Até o seu próximo turno, quem te atacar de perto perde 2 de energia.' },
        { nome: 'Ressaca', alcance: [1, 4], dano: [3, 5], lentidao: 2, puxar: 2, desc: '3 a 5 de dano, puxa o alvo 2 casas na sua direção e ele perde 2 de energia.' },
        { nome: 'Arrebentação', empurrar: 1, desc: 'Corre até o alvo: 8 a 11 de dano e empurra 1 casa.' },
        { nome: 'Congelar', custo: 4, alvo: 'inimigo', alcance: [1, 3], visao: true, dano: [6, 9], congelar: true, recarga: 3, desc: '6 a 9 de dano e o alvo perde o próximo turno. Recarga de 3 turnos.' },
      ],
      violeta: [
        { nome: 'Golpe do eclipse', empurrar: 0, trocar: true, desc: '7 a 10 de dano e troca de lugar com o alvo.' },
        { nome: 'Véu', escudo: [10, 14], reflexo: 0.5, desc: 'Escudo de 10 a 14. Até o seu próximo turno, devolve 50% do dano recebido de perto.' },
        { nome: 'Maldição', alcance: [1, 4], dano: [1, 2], lentidao: 0, veneno: 2, corrosao: 1, desc: '1 a 2 de dano, 2 doses de veneno e corrosão: +10% de dano recebido por 2 turnos.' },
        { nome: 'Passo do vazio', custo: 3, alcance: [2, 5], linha: false, avancar: false, teleAdj: true, dano: [7, 10], desc: 'Teleporta para o lado do alvo, atravessando obstáculos, e causa 7 a 10 de dano.' },
        { nome: 'Prisão do vazio', custo: 5, alvo: 'inimigo', alcance: [1, 3], visao: true, congelar: true, danoAtrasado: 10, recarga: 3, desc: 'O alvo some e perde o próximo turno. Ao voltar, sofre 10 de dano. Recarga de 3 turnos.' },
      ],
    },
    lamina: {
      rubro: [
        { nome: 'Corte faminto', rouboPct: 0.25, desc: '10 a 14 de dano e rouba 25% como vida.' },
        { nome: 'Salto da presa', proximoBonus: 0.3, desc: 'Teleporta para as costas do inimigo (5–8 de dano com Flanco). O próximo golpe causa +30%.' },
        { nome: 'Redemoinho rubro', dano: [8, 12], sangramento: { dano: 3, turnos: 2 }, desc: '8 a 12 de dano em todos ao redor e faz sangrar (3 por turno, 2 turnos).' },
        { nome: 'Hemorragia', sangramento: { dano: 5, turnos: 2, acumula: 3 }, desc: '5 a 7 de dano. O sangramento acumula até 3 vezes (5 por turno cada).' },
        { nome: 'Banquete', custo: 5, alvo: 'inimigo', alcance: [1, 1], dano: [4, 6], banquete: true, desc: '4 a 6 de dano e consome o sangramento do alvo: o que faltava sai de uma vez, +50%, e você cura metade.' },
      ],
      ambar: [
        { nome: 'Corte em brasa', brasas: 2, desc: '10 a 14 de dano e deixa 2 brasas.' },
        { nome: 'Salto de fagulha', chamasPartida: 2, desc: 'Salta e deixa a casa de partida em chamas por 2 turnos.' },
        { nome: 'Roda de fogo', detonar: 4, desc: '9 a 13 de dano em todos ao redor e detona as brasas deles (+4 por brasa).' },
        { nome: 'Queimadura', sangramento: null, queimadura: { dano: 5, turnos: 2 }, desc: '5 a 7 de dano e queima 5 por turno por 2 turnos. A queima deixa 1 brasa por turno.' },
        { nome: 'Pira', custo: 5, alvo: 'inimigo', alcance: [1, 2], dano: [12, 16], chamasAlvo: { turnos: 2, raio: 1 }, desc: '12 a 16 de dano. O alvo e as casas em volta ficam em chamas por 2 turnos.' },
      ],
      aureo: [
        { nome: 'Corte justo', bonusMarcado: 1.25, desc: '10 a 14 de dano, +25% no marcado.' },
        { nome: 'Passo da lei', escudoSi: 6, desc: 'Teleporta para as costas do inimigo (5–8 de dano com Flanco) e ganha 6 de escudo.' },
        { nome: 'Círculo do juízo', dano: [8, 12], curaPorAlvo: 4, desc: '8 a 12 de dano em todos ao redor e cura 4 para cada inimigo atingido.' },
        { nome: 'Ferida marcada', marcar: true, desc: '5 a 7 de dano, ferida de 5 por turno por 2 turnos e marca o alvo.' },
        { nome: 'Cumprir a sentença', custo: 5, alvo: 'inimigo', alcance: [1, 1], dano: [12, 16], executar: 0.25, desc: '12 a 16 de dano. Se o alvo estiver abaixo de 25% de vida, cai na hora.' },
      ],
      verdete: [
        { nome: 'Corte venenoso', dano: [9, 12], veneno: 2, desc: '9 a 12 de dano e +2 doses de veneno.' },
        { nome: 'Bote', proximoVeneno: 2, desc: 'Salta 2 ou 3 casas. O próximo golpe aplica +2 doses de veneno.' },
        { nome: 'Nuvem de esporos', dano: [7, 10], veneno: 2, desc: '7 a 10 de dano em todos ao redor e 2 doses de veneno.' },
        { nome: 'Gangrena', sangramento: null, veneno: 1, corrosao: 1, desc: '5 a 7 de dano, 1 dose de veneno e corrói: +10% de dano recebido por 2 turnos.' },
        { nome: 'Necrose', custo: 4, alvo: 'inimigo', alcance: [1, 1], dano: [2, 3], dobrarVeneno: true, desc: '2 a 3 de dano e dobra as doses de veneno do alvo (até 10).' },
      ],
      anil: [
        { nome: 'Corte da maré', empurrar: 1, seguir: true, desc: '10 a 14 de dano, empurra 1 e você avança junto.' },
        { nome: 'Deslizar no gelo', alcance: [1, 4], geloPartida: 2, desc: 'Teleporta para as costas do inimigo (5–8 de dano) e congela a casa de partida (-2 EN).' },
        { nome: 'Redemoinho de espuma', dano: [8, 12], empurrar: 1, desc: '8 a 12 de dano em todos ao redor e empurra todos 1 casa.' },
        { nome: 'Corte gelado', sangramento: null, lentidao: 3, desc: '5 a 7 de dano e o alvo perde 3 de energia no próximo turno.' },
        { nome: 'Arpão de gelo', custo: 4, alvo: 'inimigo', alcance: [2, 4], linha: true, dano: [8, 11], puxar: 10, congelar: true, recarga: 3, desc: '8 a 11 de dano, puxa o alvo até você e ele perde o próximo turno. Recarga de 3 turnos.' },
      ],
      violeta: [
        { nome: 'Corte das sombras', critSeTeleportou: true, desc: '10 a 14 de dano. Crítico garantido se você se teleportou neste turno.' },
        { nome: 'Passo sombrio', alvo: 'casa', alcance: [2, 4], linha: false, teleAdj: null, dano: null, teleporte: true, desc: 'Teleporta 2 a 4 casas livres, atravessando obstáculos.' },
        { nome: 'Dança das sombras', dano: [8, 12], invisivel: true, desc: '8 a 12 de dano ao redor. Até o seu próximo turno, ataques à distância não te acham.' },
        { nome: 'Maldição da ferida', sangramento: { dano: 5, turnos: 3 }, desc: '5 a 7 de dano e uma ferida que não fecha: 5 por turno por 3 turnos.' },
        { nome: 'Assassinato', custo: 5, alvo: 'inimigo', alcance: [1, 3], teleAdj: 'costas', dano: [14, 18], critico: true, recarga: 3, desc: 'Teleporta para as costas do alvo: 14 a 18 de dano com crítico garantido. Recarga de 3 turnos.' },
      ],
    },
    atirador: {
      rubro: [
        { nome: 'Flecha farpada', sangramento: { dano: 3, turnos: 2 }, desc: '7 a 10 de dano e sangramento de 3 por turno por 2 turnos.' },
        { nome: 'Tiro na veia', bonusSangrando: 1.4, desc: '12 a 16 de dano, +40% em alvo sangrando.' },
        { nome: 'Recuo do caçador', curaSi: 4, desc: 'Anda até 2 casas e cura 4.' },
        { nome: 'Arpão farpado', empurrar: 0, puxar: 2, sangramento: { dano: 3, turnos: 2 }, desc: '5 a 7 de dano, puxa o alvo 2 casas e faz sangrar.' },
        { nome: 'Abate', custo: 5, alvo: 'inimigo', alcance: [2, 6], visao: true, dano: [10, 14], curaSeMatar: 0.2, desc: '10 a 14 de dano. Se o alvo cair, você cura 20% da sua vida.' },
      ],
      ambar: [
        { nome: 'Flecha incendiária', dano: [6, 9], chamasAlvo: { turnos: 2, raio: 0 }, desc: '6 a 9 de dano e a casa do alvo fica em chamas por 2 turnos.' },
        { nome: 'Projétil explosivo', dano: [10, 14], respingo: [5, 7], desc: '10 a 14 de dano no alvo e 5 a 7 em quem estiver em volta dele.' },
        { nome: 'Recuo com mina', recarga: 2, mina: { dano: 10, turnos: 4 }, desc: 'Anda até 3 casas e deixa uma mina onde estava (10 de dano e chamas, dura 4t, máx. 2 ativas). Recarga 2t.' },
        { nome: 'Tiro de canhão', dano: [6, 9], bonusBatida: 6, desc: '6 a 9 de dano e empurra 2. Se bater em algo, explode (+6).' },
        { nome: 'Chuva de fogo', custo: 6, alvo: 'zona', alcance: [3, 7], visao: true, dano: [8, 11], chamasZona: 2, desc: '8 a 11 de dano em todos na casa e nas 6 em volta e chamas por 2 turnos.' },
      ],
      aureo: [
        { nome: 'Flecha de luz', curaSi: 3, desc: '7 a 10 de dano e você cura 3.' },
        { nome: 'Raio solar', ignoraEscudo: true, desc: '12 a 16 de dano que ignora escudos.' },
        { nome: 'Passo da aurora', escudoSi: 6, desc: 'Anda até 2 casas e ganha 6 de escudo.' },
        { nome: 'Clarão', cegar: 2, desc: '5 a 7 de dano, empurra 2 e cega: o alvo tem -2 de alcance no próximo turno.' },
        { nome: 'Estandarte', custo: 4, alvo: 'casa', alcance: [1, 4], caminhoMax: 0, estandarte: 3, desc: 'Finca um estandarte por 3 turnos: perto dele (1 casa) você cura 5 por turno e causa +10% de dano.' },
      ],
      verdete: [
        { nome: 'Flecha de espinho', dano: [6, 9], veneno: 2, desc: '6 a 9 de dano e 2 doses de veneno.' },
        { nome: 'Tiro envenenado', dano: [10, 14], veneno: 3, desc: '10 a 14 de dano e 3 doses de veneno.' },
        { nome: 'Recuo armado', recarga: 2, armadilha: { dano: 8, enraizar: 1, turnos: 4 }, desc: 'Anda até 3 casas e deixa uma armadilha onde estava (8 de dano e enraíza, dura 4t, máx. 2 ativas). Recarga 2t.' },
        { nome: 'Flecha de cipó', empurrar: 0, enraizar: 1, recarga: 2, desc: '5 a 7 de dano e, em vez de empurrar, enraíza o alvo por 1 turno. Recarga 2t.' },
        { nome: 'Campo de espinhos', custo: 5, alvo: 'zona', alcance: [2, 5], visao: true, dano: [3, 5], espinheiro: 3, desc: '3 a 5 de dano na casa e nas 6 em volta, que vira espinheiro por 3 turnos: 5 de dano e -2 de energia para quem começar o turno nele.' },
      ],
      anil: [
        { nome: 'Flecha gelada', dano: [6, 9], lentidao: 1, desc: '6 a 9 de dano e o alvo perde 1 de energia.' },
        { nome: 'Tiro perfurante', ignoraEscudo: true, desc: '12 a 16 de dano que atravessa escudos.' },
        { nome: 'Mergulho', caminhoMax: 3, desc: 'Anda até 3 casas gastando só 2 de energia.' },
        { nome: 'Arpão', empurrar: 0, puxar: 3, desc: '5 a 7 de dano e puxa o alvo 3 casas.' },
        { nome: 'Prisão de gelo', custo: 4, alvo: 'inimigo', alcance: [2, 6], visao: true, dano: [3, 5], congelar: true, recarga: 3, desc: '3 a 5 de dano e o alvo congela: perde o próximo turno. Recarga de 3 turnos.' },
      ],
      violeta: [
        { nome: 'Flecha fantasma', tiroDuploCopia: true, desc: '7 a 10 de dano. Se você tiver cópia, ela atira junto (+50%).' },
        { nome: 'Tiro do além', visao: false, desc: '12 a 16 de dano, sem precisar de linha de visão.' },
        { nome: 'Troca', alcance: [1, 3], caminhoMax: 0, teleporte: true, copias: 1, recarga: 2, desc: 'Teleporta até 3 casas e deixa 1 cópia ilusória. Recarga 2t.' },
        { nome: 'Flecha da maldição', corrosao: 1, desc: '5 a 7 de dano, empurra 2 e amaldiçoa: +10% de dano recebido por 2 turnos.' },
        { nome: 'Legião', custo: 5, alvo: 'si', copias: 2, tiroDuplo: 2, recarga: 3, desc: 'Cria 2 cópias. Por 2 turnos, seus tiros acertam duas vezes (o segundo com 50%). Recarga 3t.' },
      ],
    },
    tecelao: {
      rubro: [
        { nome: 'Fio de sangue', dano: [8, 11], rouboPct: 0.3, desc: '8 a 11 de dano e rouba 30% como vida.' },
        { nome: 'Transfusão', cura: [16, 20], custoVida: 5, desc: 'Custa 5 de vida e cura 16 a 20.' },
        { nome: 'Coágulo', sangramento: { dano: 3, turnos: 2 }, desc: '4 a 6 de dano, -3 de energia e sangramento (3 por turno, 2 turnos).' },
        { nome: 'Sangria', dano: [8, 11], curaPct: 1, desc: '8 a 11 de dano e cura 100% do dano causado.' },
        { nome: 'Ritual carmesim', custo: 5, alvo: 'inimigo', alcance: [1, 4], visao: true, custoVida: 15, dano: [25, 30], desc: 'Sacrifica 15 de vida e causa 25 a 30 de dano.' },
      ],
      ambar: [
        { nome: 'Fio de fogo', dano: [8, 11], chamasAlvo: { turnos: 2, raio: 0 }, desc: '8 a 11 de dano e a casa do alvo fica em chamas por 2 turnos.' },
        { nome: 'Calor interno', cura: [9, 12], proximoBonus: 0.3, desc: 'Cura 9 a 12 e a próxima magia causa +30%.' },
        { nome: 'Anel de fogo', dano: [5, 7], chamasAlvo: { turnos: 2, raio: 1, semCentro: true }, desc: '5 a 7 de dano, -3 de energia e as casas em volta do alvo pegam fogo por 2 turnos.' },
        { nome: 'Consumir', dano: [7, 10], brasas: 2, desc: '7 a 10 de dano, cura metade e deixa 2 brasas.' },
        { nome: 'Inferno', custo: 7, alvo: 'zona', alcance: [2, 5], visao: true, dano: [14, 18], chamasZona: 3, autoDano: 5, desc: '14 a 18 de dano na casa e nas 6 em volta e chamas por 3 turnos. Você sofre 5 de dano.' },
      ],
      aureo: [
        { nome: 'Fio de luz', dano: [6, 9], curaSi: 5, desc: '6 a 9 de dano e você cura 5.' },
        { nome: 'Bênção', cura: [14, 18], desc: 'Cura 14 a 18.' },
        { nome: 'Selo', dano: [3, 5], lentidao: 0, selo: 1, recarga: 2, desc: '3 a 5 de dano. No próximo turno o alvo não pode atacar, só andar. Recarga de 2 turnos.' },
        { nome: 'Purificar', dano: [5, 8], curaPct: 0, purificar: true, curaSi: 6, desc: '5 a 8 de dano, cura 6 e tira os seus efeitos ruins.' },
        { nome: 'Reerguer', custo: 6, alvo: 'si', reerguer: { pct: 0.4, turnos: 3 }, desc: 'Se você cair nos próximos 3 turnos, volta com 40% de vida.' },
      ],
      verdete: [
        { nome: 'Fio de musgo', dano: [6, 9], veneno: 2, desc: '6 a 9 de dano e 2 doses de veneno.' },
        { nome: 'Regenerar', cura: null, regen: { valor: 6, turnos: 3 }, desc: 'Regenera 6 de vida no início dos seus próximos 3 turnos.' },
        { nome: 'Enraizar', lentidao: 0, enraizar: 2, desc: '4 a 6 de dano e o alvo não anda por 2 turnos.' },
        { nome: 'Murchar', corrosao: 1, desc: '6 a 9 de dano, cura metade e corrói: +10% de dano recebido por 2 turnos.' },
        { nome: 'Bosque', custo: 5, alvo: 'area', dano: [0, 0], bosque: 3, desc: 'O chão em volta vira mato por 3 turnos: você regenera 5 nele e inimigos que começarem o turno nele recebem 2 doses de veneno.' },
      ],
      anil: [
        { nome: 'Fio d’água', empurrar: 1, desc: '7 a 10 de dano e empurra 1 casa.' },
        { nome: 'Água viva', purificar: true, desc: 'Cura 11 a 15 e tira os seus efeitos ruins.' },
        { nome: 'Congelar', dano: [3, 5], lentidao: 0, congelar: true, recarga: 3, desc: '3 a 5 de dano e o alvo perde o próximo turno. Recarga de 3 turnos.' },
        { nome: 'Corrente', puxar: 2, desc: '6 a 9 de dano, cura metade e puxa o alvo 2 casas.' },
        { nome: 'Maremoto', custo: 6, alvo: 'area', dano: [5, 7], raioArea: 3, empurrar: 2, alagar: 2, desc: '5 a 7 de dano em quem estiver a até 3 casas, empurra 2 e alaga o chão em volta de você por 2 turnos.' },
      ],
      violeta: [
        { nome: 'Fio do vazio', lentidao: 1, desc: '7 a 10 de dano e o alvo perde 1 de energia.' },
        { nome: 'Ilusão de cura', cura: [9, 12], copias: 1, desc: 'Cura 9 a 12 e cria 1 cópia ilusória.' },
        { nome: 'Pesadelo', lentidao: 0, confundir: true, desc: '4 a 6 de dano. No próximo turno o alvo anda 2 casas sem rumo antes de agir.' },
        { nome: 'Roubo de alma', curaPct: 0, lentidao: 2, ganharEnergia: 2, desc: '6 a 9 de dano e rouba 2 de energia do alvo para você.' },
        { nome: 'Troca de corpos', custo: 5, alvo: 'inimigo', alcance: [1, 5], visao: false, dano: [4, 6], trocar: true, confundir: true, desc: '4 a 6 de dano, troca de lugar com o alvo e o deixa sem rumo no próximo turno.' },
      ],
    },
  };
  // monta as habilidades a partir das bases (o id guarda de onde veio; a cor nova fica no kit)
  for (const [classe, porCor] of Object.entries(VARIANTES)) for (const [cor, lista] of Object.entries(porCor)) {
    lista.forEach((v, i) => {
      if (i < 4) {
        const base = CLASSES[classe].habilidades[i];
        HABILIDADES[`${base}_${cor}`] = { ...HABILIDADES[base], ...v, base };
      } else {
        HABILIDADES[`assin_${classe}_${cor}`] = { ...v, assinatura: true, classe };
      }
    });
  }
  for (const [classe, c] of Object.entries(CLASSES)) c.habilidades.forEach((id) => { HABILIDADES[id].base = id; });

  // ---------- Habilidades exclusivas de Subclasse (Nv 20 e Nv 50) ----------
  const HABS_SUBCLASSE = {
    // Guardião — Vanguarda (Nv 20) & Colosso (Nv 50)
    sub_bastiao_vanguarda: { nome: 'Bastião da Vanguarda', custo: 4, alvo: 'si', escudo: [16, 22], reflexo: 0.4, recarga: 2, icone: 'muralha_aureo', desc: 'Subclasse Vanguarda: escudo forte e devolve 40% do dano recebido de perto. Recarga 2t.' },
    sub_falange:           { nome: 'Impacto da Falange',   custo: 4, alvo: 'area', dano: [9, 13], empurrar: 2, lentidao: 2, recarga: 2, icone: 'golpeEscudo_anil', desc: 'Subclasse Vanguarda: golpe em área ao redor, empurra 2 casas e tira 2 de energia. Recarga 2t.' },
    sub_terremoto_colosso: { nome: 'Terremoto do Colosso', custo: 5, alvo: 'area', raioArea: 2, dano: [14, 19], enraizar: 1, escudoSi: 14, recarga: 3, icone: 'assin_guardiao_rubro', desc: 'Subclasse Colosso: esmaga até 2 casas ao redor, enraíza 1t e concede +14 escudo. Recarga 3t.' },
    sub_vontade_inabalavel:{ nome: 'Vontade Inabalável',   custo: 4, alvo: 'si', escudo: [22, 30], purificar: true, regen: { valor: 10, turnos: 3 }, recarga: 3, icone: 'assin_guardiao_verdete', desc: 'Subclasse Colosso: purifica debuffs, ganha escudo massivo e regenera vida por 3t. Recarga 3t.' },
    // Lâmina — Duelista (Nv 20) & Ceifador (Nv 50)
    sub_estocada_duelista: { nome: 'Estocada do Duelista', custo: 4, alvo: 'inimigo', alcance: [2, 4], linha: true, avancar: true, dano: [11, 15], critico: true, marcar: true, recarga: 2, icone: 'avanco_aureo', desc: 'Subclasse Duelista: avança em linha com crítico garantido e marca o alvo (+15% dano). Recarga 2t.' },
    sub_esquiva_relampago: { nome: 'Esquiva Relâmpago',    custo: 3, alvo: 'casa', alcance: [2, 3], teleporte: true, proximoBonus: 0.3, escudoSi: 8, recarga: 2, icone: 'avanco_violeta', desc: 'Subclasse Duelista: teleporta 2–3 casas, ganha +8 escudo e +30% dano no próximo golpe. Recarga 2t.' },
    sub_foice_ceifadora:   { nome: 'Foice do Ceifador',    custo: 5, alvo: 'inimigo', alcance: [1, 2], dano: [15, 21], executar: 0.25, curaSeMatar: 0.25, recarga: 3, icone: 'assin_lamina_violeta', desc: 'Subclasse Ceifador: golpe letal que executa abaixo de 25% de vida e cura 25% ao abater. Recarga 3t.' },
    sub_danca_carmesim:    { nome: 'Dança Carmesim',       custo: 5, alvo: 'area', dano: [12, 17], rouboPct: 0.35, sangramento: { dano: 5, turnos: 2, acumula: 3 }, recarga: 2, icone: 'assin_lamina_rubro', desc: 'Subclasse Ceifador: corta todos ao redor com 35% de roubo de vida e sangramento acumulável. Recarga 2t.' },
    // Atirador — Batedor (Nv 20) & Olho de Falcão (Nv 50)
    sub_disparo_marcador:  { nome: 'Disparo Marcador',     custo: 3, alvo: 'inimigo', alcance: [2, 6], visao: true, dano: [8, 12], marcar: true, cegar: 2, recarga: 2, icone: 'tiroImpacto_aureo', desc: 'Subclasse Batedor: marca o alvo (+15% dano) e reduz o alcance inimigo em 2. Recarga 2t.' },
    sub_armadilha_batedor: { nome: 'Armadilha do Batedor', custo: 3, alvo: 'casa', alcance: [1, 3], caminhoMax: 3, armadilha: { dano: 12, enraizar: 1, turnos: 4 }, recarga: 2, icone: 'recuar_verdete', desc: 'Subclasse Batedor: recua até 3 casas deixando armadilha reforçada (12 dano + enraíza, máx. 2). Recarga 2t.' },
    sub_flecha_horizonte:  { nome: 'Flecha do Horizonte',  custo: 5, alvo: 'inimigo', alcance: [3, 7], visao: true, dano: [15, 20], ignoraEscudo: true, critico: true, recarga: 3, icone: 'tiroPreciso_aureo', desc: 'Subclasse Olho de Falcão: disparo de longo alcance que ignora escudo com crítico garantido. Recarga 3t.' },
    sub_rajada_precisa:    { nome: 'Rajada Precisa',       custo: 4, alvo: 'si', tiroDuplo: 2, proximoBonus: 0.2, recarga: 3, icone: 'assin_atirador_violeta', desc: 'Subclasse Olho de Falcão: por 2 turnos seus disparos acertam 2x (2º com 50%) e +20% no próximo tiro. Recarga 3t.' },
    // Tecelão — Arcanista (Nv 20) & Arquimago (Nv 50)
    sub_pulso_arcano:      { nome: 'Pulso Arcano',         custo: 4, alvo: 'zona', alcance: [2, 5], visao: true, dano: [8, 12], ganharEnergia: 2, recarga: 2, icone: 'enredar_anil', desc: 'Subclasse Arcanista: explode em zona de 7 casas e devolve +2 de energia. Recarga 2t.' },
    sub_barreira_prismatica:{ nome: 'Barreira Prismática', custo: 3, alvo: 'si', escudo: [14, 19], purificar: true, recarga: 2, icone: 'restaurar_anil', desc: 'Subclasse Arcanista: remove efeitos negativos e ergue uma barreira arcana. Recarga 2t.' },
    sub_cataclismo_prismatico:{ nome: 'Cataclismo Prismático', custo: 6, alvo: 'zona', alcance: [2, 5], visao: true, dano: [16, 22], chamasZona: 2, corrosao: 2, recarga: 3, icone: 'assin_tecelao_ambar', desc: 'Subclasse Arquimago: devasta 7 casas com chamas e corrosão (+20% dano recebido). Recarga 3t.' },
    sub_convergencia_vital:{ nome: 'Convergência Vital',   custo: 4, alvo: 'si', cura: [18, 24], regen: { valor: 9, turnos: 3 }, proximoBonus: 0.35, recarga: 3, icone: 'assin_tecelao_aureo', desc: 'Subclasse Arquimago: cura alta, regeneração por 3t e +35% dano na próxima magia. Recarga 3t.' },
  };
  Object.assign(HABILIDADES, HABS_SUBCLASSE);

  // <skills>  Bloco gerado por docs/prototipo/montar.js: não edite à mão.
  // Os 2 elementos de cada subclasse
  const PARES = {
    lamina: { A: ['rubro', 'aureo'], B: ['anil', 'violeta'] },
    guardiao: { A: ['aureo', 'anil'], B: ['rubro', 'violeta'] },
    atirador: { A: ['rubro', 'anil'], B: ['aureo', 'violeta'] },
    tecelao: { A: ['aureo', 'anil'], B: ['rubro', 'violeta'] },
  };
  Object.assign(HABILIDADES, {
    // Lâmina
    n_corte: { nome: 'Corte', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [10, 14], desc: 'Golpe forte, melhor pelas costas.' },
    n_avanco: { nome: 'Avanço', custo: 2, alvo: 'inimigo', alcance: [1, 4], dano: [5, 8], recarga: 1, teleAdj: 'costas', desc: 'Surge nas costas do inimigo.' },
    n_corte_em_brasa: { nome: 'Corte em brasa', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [9, 12], recarga: 1, brasas: 2, desc: 'Golpe que deixa 2 brasas.' },
    n_ferida_marcada: { nome: 'Ferida marcada', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [10, 14], recarga: 1, marcar: true, desc: 'Corte leve que sela o alvo.' },
    n_corte_gelado: { nome: 'Corte gelado', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [9, 12], recarga: 1, frio: 2, desc: 'Corte leve que deixa 2 de frio.' },
    n_passo_sombrio: { nome: 'Passo sombrio', custo: 2, alvo: 'casa', alcance: [1, 4], recarga: 1, teleporte: true, proximoVeneno: 2, desc: 'Teleporta até 4 casas, e o próximo golpe leva 2 doses.' },
    n_faca_em_brasa: { nome: 'Faca em brasa', custo: 2, alvo: 'inimigo', alcance: [1, 3], dano: [5, 8], recarga: 1, visao: true, brasas: 1, desc: 'Arremessa uma faca que deixa 1 brasa.' },
    n_redemoinho: { nome: 'Redemoinho', custo: 4, alvo: 'area', dano: [9, 13], desc: 'Acerta todos em volta.' },
    n_rasteira_gelada: { nome: 'Rasteira gelada', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [8, 11], recarga: 2, enraizar: 1, frio: 1, desc: 'O alvo não anda no próximo turno e fica com 1 de frio.' },
    n_postura_de_luz: { nome: 'Postura de luz', custo: 2, alvo: 'si', recarga: 2, escudo: [8, 11], proximoBonus: 0.25, desc: 'Ganha escudo e o próximo golpe sai 25% mais forte.' },
    n_aparar: { nome: 'Aparar', custo: 2, alvo: 'si', recarga: 2, buff: { aparar: 1 }, desc: 'O próximo golpe vem 40% mais fraco e parte dele volta.' },
    n_mordida_sombria: { nome: 'Mordida sombria', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [9, 12], recarga: 1, veneno: 1, curaPct: 0.25, desc: 'Deixa 1 dose e cura você por parte do dano.' },
    // Lâmina: Duelista, depois Mestre das Lâminas
    n_estocada: { nome: 'Estocada', custo: 4, alvo: 'inimigo', alcance: [1, 4], dano: [13, 17], recarga: 1, linha: true, avancar: true, seSelado: { critico: true }, desc: 'Avança em linha. No selado, o crítico é certo.' },
    n_roda_de_fogo: { nome: 'Roda de fogo', custo: 4, alvo: 'area', dano: [11, 15], recarga: 1, brasas: 1, desc: 'Gira e deixa 1 brasa em cada um em volta.' },
    n_lamina_acesa: { nome: 'Lâmina acesa', custo: 1, alvo: 'si', recarga: 3, buff: { acesa: 2 }, desc: 'Por 2 turnos, seus golpes neutros também deixam 1 brasa.' },
    n_golpe_justo: { nome: 'Golpe justo', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [11, 15], recarga: 1, quebra: { escudo: 20 }, desc: 'Quebra o selo e ganha escudo.' },
    n_corte_solar: { nome: 'Corte solar', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [9, 12], recarga: 1, brasas: 1, seSelado: { brasas: 2 }, cor2: 'aureo', desc: 'Deixa 1 brasa. Se o alvo estiver selado, deixa 2.' },
    n_contragolpe: { nome: 'Contragolpe', custo: 2, alvo: 'si', recarga: 2, buff: { contra: 1 }, escudo: [5, 7], desc: 'Ganha um pouco de escudo. Quem te bater de perto apanha e fica selado.' },
    n_sangue_quente: { nome: 'Sangue quente', custo: 0, alvo: 'si', recarga: 2, vidaPct: 0.03, energia: 5, desc: 'Gasta 3% da vida e ganha 5 de energia.' },
    n_cinzas_sagradas: { nome: 'Cinzas sagradas', custo: 1, alvo: 'si', recarga: 3, buff: { cinzas: 3 }, cor2: 'aureo', desc: 'Por 3 turnos, o fogo no selado vira escudo para você.' },
    n_guarda_do_duelo: { nome: 'Guarda do duelo', custo: 2, alvo: 'si', recarga: 3, buff: { guarda: 2 }, desc: 'Por 2 turnos, colado no selado, você sofre 25% menos dano dele.' },
    n_danca_carmesim: { nome: 'Dança carmesim', custo: 5, alvo: 'inimigo', alcance: [1, 1], dano: [6, 8], recarga: 2, golpes: 3, brasas: 1, desc: 'Três golpes seguidos, 1 brasa em cada.' },
    n_cumprir_a_sentenca: { nome: 'Cumprir a sentença', custo: 5, alvo: 'inimigo', alcance: [1, 1], dano: [20, 25], recarga: 2, sentenca: 0.25, desc: 'Selado com menos de 25% de vida cai na hora. Chefe leva 50% a mais.' },
    n_ferro_quente: { nome: 'Ferro quente', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [11, 15], recarga: 2, gastaBrasas: 3, desc: 'Gasta 3 brasas do alvo, que sofre 20% a mais por 2 turnos.' },
    n_espada_do_sol: { nome: 'Espada do sol', custo: 5, alvo: 'inimigo', alcance: [1, 4], dano: [14, 19], recarga: 2, linha: true, linhaToda: true, brasas: 2, marcar: true, cor2: 'aureo', desc: 'Corta uma linha de 4 casas: 2 brasas em todos e selo no primeiro.' },
    n_juizo_em_chamas: { nome: 'Juízo em chamas', custo: 6, alvo: 'inimigo', alcance: [1, 1], dano: [18, 24], recarga: 2, juizo: { porBrasa: 5, cura: 0.01 }, cor2: 'aureo', desc: 'Explode as brasas do selado na hora e cura você por brasa.' },
    // Lâmina: Sombra, depois Ceifador
    n_golpe_peconhento: { nome: 'Golpe peçonhento', custo: 4, alvo: 'inimigo', alcance: [1, 1], dano: [11, 15], recarga: 1, veneno: 3, desc: 'Aplica 3 doses de uma vez.' },
    n_arpao_de_gelo: { nome: 'Arpão de gelo', custo: 3, alvo: 'inimigo', alcance: [1, 4], dano: [13, 17], recarga: 1, linha: true, puxar: 10, frio: 1, desc: 'Puxa o alvo até você e deixa 1 de frio.' },
    n_rastro_de_gelo: { nome: 'Rastro de gelo', custo: 2, alvo: 'casa', alcance: [1, 4], recarga: 1, caminhoMax: 4, rastroGelo: 2, proximoBonus: 0.5, desc: 'Anda até 4 casas, congela o caminho e o próximo golpe sai 50% mais forte.' },
    n_duplo: { nome: 'Duplo', custo: 2, alvo: 'si', recarga: 3, copias: 1, desc: 'Deixa uma cópia que leva o próximo golpe.' },
    n_gelo_negro: { nome: 'Gelo negro', custo: 4, alvo: 'inimigo', alcance: [1, 1], dano: [11, 15], recarga: 1, frio: 1, veneno: 2, cor2: 'violeta', desc: 'Golpe com 1 de frio e 2 doses.' },
    n_lamina_oculta: { nome: 'Lâmina oculta', custo: 4, alvo: 'inimigo', alcance: [1, 1], dano: [14, 18], recarga: 1, dobraCostas: true, desc: 'Pelas costas, dobra as doses que o alvo já tem.' },
    n_passo_na_neve: { nome: 'Passo na neve', custo: 1, alvo: 'casa', alcance: [1, 5], recarga: 1, caminhoMax: 5, bonusNoGelo: 0.6, desc: 'Desliza até 5 casas. Se parar no gelo, o próximo golpe sai 60% mais forte.' },
    n_reflexo_no_gelo: { nome: 'Reflexo no gelo', custo: 3, alvo: 'casa', alcance: [1, 5], recarga: 3, teleporte: true, geloPartida: 2, copias: 1, cor2: 'violeta', desc: 'Teleporta até 5 casas e deixa gelo e uma cópia no lugar.' },
    n_estilhaco: { nome: 'Estilhaço', custo: 4, alvo: 'inimigo', alcance: [1, 1], dano: [18, 23], recarga: 2, estilhaco: 1.6, desc: 'No congelado, bate 60% mais forte e fere os vizinhos, mas quebra o gelo.' },
    n_danca_das_sombras: { nome: 'Dança das sombras', custo: 4, alvo: 'area', dano: [12, 16], recarga: 1, veneno: 1, invisivel: true, desc: 'Acerta em volta com 1 dose e você fica invisível.' },
    n_beijo_do_inverno: { nome: 'Beijo do inverno', custo: 4, alvo: 'inimigo', alcance: [1, 3], dano: [17, 22], recarga: 3, geleiraSeFrio: true, desc: 'Congela na hora quem já tem frio.' },
    n_morte_anunciada: { nome: 'Morte anunciada', custo: 3, alvo: 'inimigo', alcance: [1, 4], dano: [8, 11], recarga: 3, visao: true, veneno: 2, anuncio: 2, desc: 'Aplica 2 doses. Se o alvo cair em 2 turnos, você ganha 5 de energia.' },
    n_nevoa_fria: { nome: 'Névoa fria', custo: 5, alvo: 'zona', alcance: [0, 4], dano: [14, 18], recarga: 2, frio: 1, veneno: 1, chao: { nevoa: 2 }, invisivel: true, cor2: 'violeta', desc: 'Por 2 turnos, quem fica nela leva frio e veneno. Você fica invisível.' },
    n_ceifa: { nome: 'Ceifa', custo: 6, alvo: 'inimigo', alcance: [1, 1], dano: [20, 26], recarga: 2, ceifa: { porDose: 3.6, congelado: 1.5 }, cor2: 'violeta', desc: 'Gasta todas as doses num golpe só, 50% mais forte no congelado.' },
    // Guardião
    n_golpe_de_escudo: { nome: 'Golpe de escudo', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [9, 13], empurrar: 1, desc: 'Bate e empurra 1 casa.' },
    n_muralha: { nome: 'Muralha', custo: 3, alvo: 'si', recarga: 1, escudo: [14, 19], desc: 'Escudo até o próximo turno.' },
    n_escudo_incandescente: { nome: 'Escudo incandescente', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [9, 12], recarga: 1, empurrar: 1, brasas: 2, desc: 'Empurra e deixa 2 brasas.' },
    n_egide: { nome: 'Égide', custo: 3, alvo: 'si', recarga: 1, escudo: [12, 16], buff: { egide: 1 }, desc: 'Ganha escudo e sela o primeiro que te bater.' },
    n_ressaca: { nome: 'Ressaca', custo: 3, alvo: 'inimigo', alcance: [1, 4], dano: [9, 12], recarga: 1, visao: true, puxar: 2, frio: 1, desc: 'Puxa 2 casas e deixa 1 de frio.' },
    n_passo_do_vazio: { nome: 'Passo do vazio', custo: 3, alvo: 'inimigo', alcance: [1, 5], dano: [8, 11], recarga: 1, teleAdj: true, veneno: 2, desc: 'Surge ao lado do alvo, até 5 casas, com 2 doses.' },
    n_martelo_de_luz: { nome: 'Martelo de luz', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [9, 12], recarga: 1, marcar: true, curaPct: 0.2, curaVoto: 0.5, desc: 'Golpe que sela o alvo e cura você um pouco. O Templário também cura um aliado.' },
    n_investida: { nome: 'Investida', custo: 3, alvo: 'inimigo', alcance: [2, 4], dano: [10, 14], recarga: 1, linha: true, avancar: true, desc: 'Corre em linha reta e bate.' },
    n_pisao_em_brasa: { nome: 'Pisão em brasa', custo: 4, alvo: 'area', dano: [9, 12], recarga: 1, brasas: 1, desc: 'Acerta todos em volta e deixa 1 brasa em cada um.' },
    n_casco_de_gelo: { nome: 'Casco de gelo', custo: 3, alvo: 'si', recarga: 2, escudo: [12, 16], chaoVoltaSi: { gelo: 2 }, desc: 'Ganha escudo e congela o chão em volta.' },
    n_desafio: { nome: 'Desafio', custo: 2, alvo: 'inimigo', alcance: [1, 3], dano: [5, 7], recarga: 1, visao: true, provocar: true, desc: 'O alvo bate 20% mais fraco no próximo turno e vem em você.' },
    n_grilhao_sombrio: { nome: 'Grilhão sombrio', custo: 3, alvo: 'inimigo', alcance: [1, 3], dano: [8, 11], recarga: 2, visao: true, enraizar: 1, veneno: 1, desc: 'O alvo não anda no próximo turno e leva 1 dose.' },
    // Guardião: Templário, depois Paladino
    n_onda: { nome: 'Onda', custo: 3, alvo: 'inimigo', alcance: [1, 2], dano: [12, 16], recarga: 1, empurrar: 2, frio: 1, chaoAlvo: { poca: 2 }, desc: 'Empurra 2 casas, deixa 1 de frio e molha o chão.' },
    n_represalia: { nome: 'Represália', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [16, 21], recarga: 1, quebra: { porEscudo: 0.6 }, desc: 'Quebra o selo e bate também com 60% do seu escudo.' },
    n_juramento: { nome: 'Juramento', custo: 2, alvo: 'si', recarga: 3, buff: { juramento: 3 }, desc: 'Por 3 turnos, você sofre 20% menos dano e leva 40% dos golpes de aliados a até 3 casas.' },
    n_correnteza: { nome: 'Correnteza', custo: 3, alvo: 'inimigo', alcance: [1, 4], dano: [13, 17], recarga: 1, linha: true, linhaToda: true, puxar: 1, frio: 1, desc: 'Arrasta todos de uma linha 1 casa até você, com 1 de frio.' },
    n_golpe_glacial: { nome: 'Golpe glacial', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [12, 16], recarga: 1, marcar: true, frio: 1, cor2: 'anil', desc: 'Sela o alvo e deixa 1 de frio.' },
    n_bastiao: { nome: 'Bastião', custo: 4, alvo: 'si', recarga: 2, escudo: [18, 24], reflexo: 0.6, desc: 'Escudo que devolve 60% do dano de perto.' },
    n_muro_de_gelo: { nome: 'Muro de gelo', custo: 2, alvo: 'casa', alcance: [1, 4], recarga: 4, muro: 2, desc: 'Fecha 3 casas por 2 turnos. Inimigo encostado no muro leva 1 de frio.' },
    n_mao_consagrada: { nome: 'Mão consagrada', custo: 3, alvo: 'si', recarga: 3, cura: [8, 11], curaAliado: 2, buffCurado: { muralhaViva: 1 }, cor2: 'anil', desc: 'Cura o mais ferido, você ou aliado a até 2 casas. Quem bater nele leva 1 de frio.' },
    n_estandarte: { nome: 'Estandarte', custo: 3, alvo: 'casa', alcance: [1, 3], recarga: 4, livreDeVisao: true, estandarte: 3, desc: 'Por 3 turnos, você e aliados a até 2 casas sofrem 15% menos, batem 10% mais e recuperam vida.' },
    n_absolvicao: { nome: 'Absolvição', custo: 4, alvo: 'si', recarga: 3, escudo: [24, 32], purificar: true, purificarGrupo: 2, desc: 'Escudo enorme em você. Limpa os efeitos ruins seus e dos aliados a até 2 casas.' },
    n_congelar: { nome: 'Congelar', custo: 4, alvo: 'inimigo', alcance: [1, 3], dano: [17, 22], recarga: 3, geleiraSeFrio: true, desc: 'Congela na hora quem já tem frio.' },
    n_geada: { nome: 'Geada', custo: 4, alvo: 'area', dano: [16, 21], recarga: 2, raioArea: 2, frio: 1, chao: { gelo: 2 }, desc: 'Acerta até 2 casas em volta com 1 de frio e congela o chão.' },
    n_espelho_d_agua: { nome: 'Espelho d’água', custo: 4, alvo: 'si', recarga: 3, buff: { espelho: 1 }, cor2: 'anil', desc: 'O próximo golpe vem pela metade, volta inteiro e deixa 2 de frio.' },
    n_fortaleza_de_cristal: { nome: 'Fortaleza de cristal', custo: 6, alvo: 'area', dano: [20, 26], recarga: 3, porEscudoArea: 0.7, frio: 3, cor2: 'anil', desc: 'Fere e congela em volta, somando 70% do seu escudo.' },
    // Guardião: Vanguarda, depois Destruidor
    n_rastro_de_brasas: { nome: 'Rastro de brasas', custo: 3, alvo: 'inimigo', alcance: [2, 4], dano: [10, 14], recarga: 1, linha: true, avancar: true, chamasRastro: 2, brasas: 1, desc: 'Investida que deixa 1 brasa e o caminho em chamas.' },
    n_golpe_do_eclipse: { nome: 'Golpe do eclipse', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [8, 11], recarga: 1, trocar: true, veneno: 2, desc: 'Troca de lugar com o alvo e deixa 2 doses.' },
    n_escudo_em_chamas: { nome: 'Escudo em chamas', custo: 3, alvo: 'si', recarga: 2, escudo: [13, 18], buff: { escudoChamas: 2 }, desc: 'Escudo. Por 2 turnos, quem te bater de perto leva 2 brasas.' },
    n_sede: { nome: 'Sede', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [11, 14], recarga: 1, sede: 0.003, desc: 'Cura você por dose que o alvo tem.' },
    n_punho_maldito: { nome: 'Punho maldito', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [11, 14], recarga: 1, brasas: 1, veneno: 1, dobraFerido: 0.5, cor2: 'violeta', desc: '1 brasa e 1 dose, em dobro se você estiver com menos de metade da vida.' },
    n_golpe_sangrento: { nome: 'Golpe sangrento', custo: 3, alvo: 'inimigo', alcance: [1, 1], dano: [21, 27], recarga: 1, vidaPct: 0.03, desc: 'Gasta 3% da vida para bater muito forte.' },
    n_veu: { nome: 'Véu', custo: 3, alvo: 'si', recarga: 2, escudo: [10, 14], buff: { veu: 2 }, desc: 'Escudo. Por 2 turnos, quem te bater de perto leva 2 doses.' },
    n_sangue_fervente: { nome: 'Sangue fervente', custo: 4, alvo: 'area', dano: [13, 17], recarga: 1, vidaPct: 0.03, brasas: 1, veneno: 1, cor2: 'violeta', desc: 'Gasta 3% da vida: 1 brasa e 1 dose em todos em volta.' },
    n_corrente_ardente: { nome: 'Corrente ardente', custo: 3, alvo: 'inimigo', alcance: [2, 4], dano: [9, 13], recarga: 1, visao: true, puxar: 3, brasas: 2, desc: 'Puxa o alvo pela corrente e deixa 2 brasas.' },
    n_terremoto: { nome: 'Terremoto', custo: 5, alvo: 'area', dano: [20, 25], recarga: 2, raioArea: 2, brasas: 2, desc: 'Acerta até 2 casas em volta com 2 brasas.' },
    n_ruina: { nome: 'Ruína', custo: 4, alvo: 'inimigo', alcance: [1, 1], dano: [14, 19], recarga: 2, ruina: 3, desc: 'Cada 3 doses no alvo fazem ele sofrer 10% a mais, até 30%.' },
    n_sangue_ruim: { nome: 'Sangue ruim', custo: 3, alvo: 'inimigo', alcance: [1, 3], dano: [9, 12], recarga: 2, visao: true, veneno: 2, sangueRuim: true, desc: 'Aplica 2 doses e passa para o alvo os efeitos ruins que estão em você.' },
    n_fogo_fatuo: { nome: 'Fogo-fátuo', custo: 5, alvo: 'zona', alcance: [0, 3], dano: [15, 20], recarga: 2, brasas: 1, veneno: 1, chao: { fogoFatuo: 2 }, cor2: 'violeta', desc: 'Chamas em 7 casas que também envenenam, por 2 turnos.' },
    n_fim_do_cerco: { nome: 'Fim do cerco', custo: 6, alvo: 'inimigo', alcance: [1, 1], dano: [23, 30], recarga: 2, cerco: 0.5, cor2: 'violeta', desc: 'Transforma doses em brasas e bate até 50% mais com pouca vida.' },
    // Atirador
    n_flecha: { nome: 'Flecha', custo: 3, alvo: 'inimigo', alcance: [1, 5], dano: [8, 11], visao: true, desc: 'Tiro de média distância.' },
    n_recuar: { nome: 'Recuar', custo: 2, alvo: 'casa', alcance: [1, 3], recarga: 1, caminhoMax: 3, desc: 'Anda até 3 casas para trás.' },
    n_flecha_incendiaria: { nome: 'Flecha incendiária', custo: 3, alvo: 'inimigo', alcance: [1, 5], dano: [7, 10], recarga: 1, visao: true, brasas: 1, chamasAlvo: { turnos: 2, raio: 0 }, desc: 'Deixa 1 brasa e chamas na casa.' },
    n_flecha_de_luz: { nome: 'Flecha de luz', custo: 3, alvo: 'inimigo', alcance: [1, 5], dano: [8, 11], recarga: 1, visao: true, marcar: true, curaSi: 5, desc: 'Sela o alvo e cura você um pouco.' },
    n_flecha_gelada: { nome: 'Flecha gelada', custo: 3, alvo: 'inimigo', alcance: [1, 5], dano: [8, 11], recarga: 1, visao: true, frio: 2, desc: 'Deixa 2 de frio.' },
    n_flecha_de_espinho: { nome: 'Flecha de espinho', custo: 3, alvo: 'inimigo', alcance: [1, 5], dano: [9, 12], recarga: 1, visao: true, veneno: 2, desc: 'Aplica 2 doses.' },
    n_salto_em_chamas: { nome: 'Salto em chamas', custo: 2, alvo: 'casa', alcance: [1, 3], recarga: 2, caminhoMax: 3, chamasPartida: 2, desc: 'Anda até 3 casas e deixa chamas onde estava.' },
    n_tiro_de_impacto: { nome: 'Tiro de impacto', custo: 4, alvo: 'inimigo', alcance: [2, 5], dano: [11, 14], recarga: 1, visao: true, empurrar: 2, desc: 'Empurra o alvo 2 casas.' },
    n_flecha_de_sombra: { nome: 'Flecha de sombra', custo: 3, alvo: 'inimigo', alcance: [1, 5], dano: [8, 11], recarga: 1, visao: true, veneno: 1, cegar: 2, desc: 'Deixa 1 dose e diminui o alcance do alvo.' },
    n_chuva_de_granizo: { nome: 'Chuva de granizo', custo: 4, alvo: 'zona', alcance: [2, 5], dano: [9, 12], recarga: 2, visao: true, frio: 1, desc: 'Acerta 7 casas e deixa 1 de frio em cada alvo.' },
    n_tiro_preciso: { nome: 'Tiro preciso', custo: 5, alvo: 'inimigo', alcance: [3, 6], dano: [17, 22], recarga: 1, visao: true, desc: 'Tiro forte, só de longe.' },
    n_luz_da_cacada: { nome: 'Luz da caçada', custo: 2, alvo: 'si', recarga: 2, cura: [6, 9], proximoBonus: 0.3, desc: 'Cura você um pouco e o próximo tiro sai 30% mais forte.' },
    // Atirador: Caçador, depois Guardião da Caça
    n_armadilha_de_gelo: { nome: 'Armadilha de gelo', custo: 2, alvo: 'casa', alcance: [1, 4], recarga: 1, planta: { dano: 27, frio: 2, enraizar: 1 }, desc: 'Prende quem pisar e deixa 2 de frio.' },
    n_mina: { nome: 'Mina', custo: 3, alvo: 'casa', alcance: [1, 4], recarga: 1, planta: { dano: 24, brasas: 2, mina: true }, desc: 'Explode quando pisam, com 2 brasas.' },
    n_poca: { nome: 'Poça', custo: 1, alvo: 'zona', alcance: [1, 5], recarga: 2, visao: true, frio: 2, chao: { poca: 3 }, desc: 'Molha 7 casas por 3 turnos. Nelas, o frio vale em dobro.' },
    n_isca_de_fogo: { nome: 'Isca de fogo', custo: 4, alvo: 'zona', alcance: [1, 5], dano: [14, 18], recarga: 2, visao: true, isca: 3, brasas: 1, desc: 'Puxa os inimigos próximos para um ponto e explode.' },
    n_flecha_termica: { nome: 'Flecha térmica', custo: 3, alvo: 'inimigo', alcance: [1, 5], dano: [11, 14], recarga: 1, visao: true, termica: true, cor2: 'anil', desc: 'Quem tem frio leva 2 brasas. Quem tem brasa leva 2 de frio.' },
    n_arpao: { nome: 'Arpão', custo: 3, alvo: 'inimigo', alcance: [2, 5], dano: [13, 17], recarga: 1, visao: true, puxar: 3, frio: 1, desc: 'Puxa o alvo 3 casas, até sobre armadilhas, com 1 de frio.' },
    n_projetil_explosivo: { nome: 'Projétil explosivo', custo: 4, alvo: 'inimigo', alcance: [1, 6], dano: [13, 17], recarga: 1, visao: true, respingo: [6, 9], brasas: 1, desc: 'Acerta o alvo com 1 brasa e fere quem está em volta.' },
    n_trilha_de_vapor: { nome: 'Trilha de vapor', custo: 2, alvo: 'si', recarga: 2, invisivel: true, cegarPerto: 2, proximoBonus: 0.4, cor2: 'anil', desc: 'Você some, quem está perto fica cego e o próximo tiro sai 40% mais forte.' },
    n_rede: { nome: 'Rede', custo: 3, alvo: 'inimigo', alcance: [1, 5], dano: [15, 19], recarga: 2, visao: true, enraizar: 1, frio: 1, desc: 'Segura o alvo no lugar por 1 turno, com 1 de frio.' },
    n_prisao_de_gelo: { nome: 'Prisão de gelo', custo: 4, alvo: 'inimigo', alcance: [2, 6], dano: [19, 25], recarga: 3, visao: true, frio: 3, chaoVolta: { gelo: 2 }, desc: 'Congela o alvo e o chão em volta.' },
    n_chuva_de_fogo: { nome: 'Chuva de fogo', custo: 6, alvo: 'zona', alcance: [2, 7], dano: [18, 23], recarga: 2, visao: true, brasas: 1, chamasZona: 2, desc: 'Acerta 7 casas com 1 brasa e deixa chamas.' },
    n_polvora: { nome: 'Pólvora', custo: 3, alvo: 'si', recarga: 2, polvora: { fogo: 26 }, desc: 'Detona de longe todas as suas armadilhas e chamas.' },
    n_geiser: { nome: 'Gêiser', custo: 4, alvo: 'inimigo', alcance: [1, 5], dano: [14, 18], recarga: 1, visao: true, empurrar: 2, brasas: 1, frio: 1, cor2: 'anil', desc: 'Joga o alvo 2 casas longe, com 1 brasa e 1 de frio.' },
    n_campo_minado: { nome: 'Campo minado', custo: 5, alvo: 'zona', alcance: [1, 5], recarga: 2, visao: true, campo: { dano: 19, n: 3 }, cor2: 'anil', desc: 'Arma 3 armadilhas em volta do alvo, de fogo e de gelo.' },
    // Atirador: Atirador de Elite, depois Olho de Falcão
    n_disparo_marcador: { nome: 'Disparo marcador', custo: 3, alvo: 'inimigo', alcance: [1, 6], dano: [9, 12], recarga: 1, visao: true, marcar: true, cegar: 2, desc: 'Sela de longe e diminui o alcance do alvo.' },
    n_flecha_do_eclipse: { nome: 'Flecha do eclipse', custo: 3, alvo: 'inimigo', alcance: [1, 6], dano: [11, 15], recarga: 1, visao: true, ignoraEscudo: true, veneno: 2, desc: 'Ignora escudo e aplica 2 doses.' },
    n_cortina_de_fumaca: { nome: 'Cortina de fumaça', custo: 1, alvo: 'si', recarga: 2, invisivel: true, proximoBonus: 0.4, desc: 'Você fica invisível e o próximo tiro sai 40% mais forte.' },
    n_mira_firme: { nome: 'Mira firme', custo: 1, alvo: 'si', recarga: 2, soParado: true, buff: { mira: 1 }, foco: 1, desc: 'Sem andar neste turno: mais 2 de alcance e crítico certo.' },
    n_flecha_traicoeira: { nome: 'Flecha traiçoeira', custo: 3, alvo: 'inimigo', alcance: [1, 5], dano: [9, 12], recarga: 1, visao: true, traicoeira: 3, cor2: 'violeta', desc: 'Sela o alvo. Se já estiver selado, aplica 3 doses.' },
    n_rastrear: { nome: 'Rastrear', custo: 1, alvo: 'si', recarga: 3, buff: { rastrear: 3 }, desc: 'Por 3 turnos, tiros no selado atravessam obstáculos e batem 15% mais.' },
    n_vulto: { nome: 'Vulto', custo: 2, alvo: 'casa', alcance: [1, 3], recarga: 3, teleporte: true, copias: 1, desc: 'Foge 3 casas e deixa uma cópia no lugar.' },
    n_olhar_do_corvo: { nome: 'Olhar do corvo', custo: 2, alvo: 'si', recarga: 3, buff: { corvo: 3 }, cor2: 'violeta', desc: 'Por 3 turnos, mais 1 de alcance e 4% de dano por dose no selado.' },
    n_tiro_de_aviso: { nome: 'Tiro de aviso', custo: 3, alvo: 'inimigo', alcance: [1, 6], dano: [9, 12], recarga: 1, visao: true, aviso: 9, desc: 'Se o alvo já estiver selado e andar, leva outro tiro.' },
    n_flecha_do_horizonte: { nome: 'Flecha do horizonte', custo: 5, alvo: 'inimigo', alcance: [1, 10], dano: [21, 27], recarga: 2, linha: true, seSelado: { critico: true }, desc: 'Linha reta de até 10 casas. No selado, o crítico é certo.' },
    n_nuvem_de_esporos: { nome: 'Nuvem de esporos', custo: 4, alvo: 'zona', alcance: [1, 6], dano: [15, 19], recarga: 2, visao: true, veneno: 1, chao: { nuvem: 3 }, desc: 'Por 3 turnos, dá 1 dose por turno a quem ficar em 7 casas.' },
    n_toxina_pura: { nome: 'Toxina pura', custo: 1, alvo: 'si', recarga: 3, buff: { toxina: 4 }, desc: 'Por 4 turnos, cada dose no alvo dá 3% de chance de crítico.' },
    n_dois_destinos: { nome: 'Dois destinos', custo: 5, alvo: 'inimigo', alcance: [1, 6], dano: [14, 18], recarga: 2, visao: true, dois: 0.6, veneno: 2, marcar: true, cor2: 'violeta', desc: 'Sela dois alvos e deixa 2 doses em cada.' },
    n_ultimo_suspiro: { nome: 'Último suspiro', custo: 6, alvo: 'inimigo', alcance: [1, 7], dano: [18, 24], recarga: 2, visao: true, ceifa: { porDose: 3.2, selado: 1.2 }, energiaSeMatar: 6, cor2: 'violeta', desc: 'Cobra o selo e as doses. Se matar, devolve a energia.' },
    // Tecelão
    n_fio_de_cor: { nome: 'Fio de cor', custo: 3, alvo: 'inimigo', alcance: [1, 4], dano: [8, 11], visao: true, desc: 'Ataque à distância.' },
    n_restaurar: { nome: 'Restaurar', custo: 3, alvo: 'si', recarga: 1, cura: [11, 15], curaAliado: 5, desc: 'Cura quem está mais ferido: você ou um aliado a até 5 casas.' },
    n_fio_de_fogo: { nome: 'Fio de fogo', custo: 3, alvo: 'inimigo', alcance: [1, 4], dano: [7, 10], recarga: 1, visao: true, brasas: 1, chamasAlvo: { turnos: 2, raio: 0 }, desc: 'Deixa 1 brasa e chamas na casa.' },
    n_bencao: { nome: 'Bênção', custo: 3, alvo: 'si', recarga: 1, cura: [9, 13], sobraEscudo: 1, curaAliado: 5, desc: 'Cura o mais ferido, você ou aliado, e o que sobrar vira escudo.' },
    n_fio_d_agua: { nome: 'Fio d’água', custo: 3, alvo: 'inimigo', alcance: [1, 4], dano: [9, 12], recarga: 1, visao: true, empurrar: 1, frio: 1, desc: 'Empurra 1 casa e deixa 1 de frio.' },
    n_fio_de_musgo: { nome: 'Fio de musgo', custo: 3, alvo: 'inimigo', alcance: [1, 4], dano: [7, 10], recarga: 1, visao: true, veneno: 2, desc: 'Aplica 2 doses.' },
    n_raio_de_luz: { nome: 'Raio de luz', custo: 3, alvo: 'inimigo', alcance: [1, 4], dano: [8, 11], recarga: 1, visao: true, marcar: true, desc: 'Ataque à distância que sela o alvo.' },
    n_drenar: { nome: 'Drenar', custo: 4, alvo: 'inimigo', alcance: [1, 3], dano: [11, 14], recarga: 1, visao: true, curaPct: 0.25, desc: 'Causa dano e cura um quarto dele.' },
    n_salto_do_vazio: { nome: 'Salto do vazio', custo: 2, alvo: 'casa', alcance: [1, 3], recarga: 2, teleporte: true, proximoVeneno: 1, desc: 'Teleporta até 3 casas, e o próximo golpe leva 1 dose.' },
    n_casulo_de_gelo: { nome: 'Casulo de gelo', custo: 3, alvo: 'si', recarga: 2, escudo: [10, 14], buff: { muralhaViva: 1 }, desc: 'Escudo. Quem te bater leva 1 de frio.' },
    n_enredar: { nome: 'Enredar', custo: 3, alvo: 'inimigo', alcance: [1, 5], dano: [8, 11], recarga: 2, visao: true, enraizar: 1, desc: 'O alvo não anda no próximo turno.' },
    n_estalo_de_fogo: { nome: 'Estalo de fogo', custo: 4, alvo: 'zona', alcance: [1, 4], dano: [9, 12], recarga: 2, visao: true, brasas: 1, desc: 'Explode em 7 casas e deixa 1 brasa em cada alvo.' },
    // Tecelão: Clérigo, depois Sumo Arcanista
    n_bruma: { nome: 'Bruma', custo: 3, alvo: 'zona', alcance: [0, 4], dano: [9, 12], recarga: 1, frio: 1, invisivel: true, desc: 'Acerta com 1 de frio e esconde você: quem está a mais de 2 casas não te acha.' },
    n_julgar: { nome: 'Julgar', custo: 3, alvo: 'inimigo', alcance: [1, 5], dano: [11, 14], recarga: 1, visao: true, marcar: true, julgar: 2, desc: 'Sela o alvo. Por 2 turnos, o primeiro golpe nele em cada turno cura você.' },
    n_barreira_prismatica: { nome: 'Barreira prismática', custo: 3, alvo: 'si', recarga: 2, escudo: [14, 18], purificar: true, escudoAliado: 5, desc: 'Escudo em você e no aliado mais ferido, e limpa efeitos ruins.' },
    n_fonte: { nome: 'Fonte', custo: 2, alvo: 'casa', alcance: [1, 3], recarga: 3, livreDeVisao: true, fonte: { turnos: 3, cura: 5 }, desc: 'Cura na hora e, por 3 turnos, quem ficar a até 2 casas do centro.' },
    n_agua_benta: { nome: 'Água benta', custo: 3, alvo: 'inimigo', alcance: [1, 5], dano: [9, 12], recarga: 1, visao: true, marcar: true, frio: 1, curaSi: 3, curaFerido: 5, cor2: 'anil', desc: 'Sela e esfria um inimigo, e cura você e o aliado mais ferido.' },
    n_prece: { nome: 'Prece', custo: 2, alvo: 'si', recarga: 3, regen: { valor: 6, turnos: 3 }, grupo: 3, desc: 'Cura você e aliados próximos um pouco por turno, por 3 turnos.' },
    n_mare_mansa: { nome: 'Maré mansa', custo: 4, alvo: 'area', dano: [13, 17], recarga: 1, raioArea: 3, empurrar: 2, frio: 1, desc: 'Afasta todos à sua volta 2 casas e deixa 1 de frio.' },
    n_orvalho: { nome: 'Orvalho', custo: 3, alvo: 'si', recarga: 2, cura: [8, 11], chaoVoltaSi: { gelo: 2 }, grupo: 2, cor2: 'anil', desc: 'Cura você e aliados próximos e congela o chão em volta.' },
    n_vinculo: { nome: 'Vínculo', custo: 1, alvo: 'si', recarga: 3, buff: { vinculo: 3 }, desc: 'Por 3 turnos, cada cura sua também vai pela metade ao aliado mais ferido. Sozinho, vira escudo.' },
    n_santuario_de_luz: { nome: 'Santuário de luz', custo: 5, alvo: 'si', recarga: 3, cura: [10, 14], chaoSi: { santuario: 2 }, grupo: 2, desc: 'Cura o grupo próximo. Por 2 turnos, a área cura e protege 20%.' },
    n_nevasca: { nome: 'Nevasca', custo: 5, alvo: 'zona', alcance: [1, 5], dano: [17, 22], recarga: 1, visao: true, frio: 2, desc: '2 de frio em 7 casas.' },
    n_inverno_calmo: { nome: 'Inverno calmo', custo: 3, alvo: 'inimigo', alcance: [1, 4], recarga: 4, visao: true, banir: true, desc: 'Tira um inimigo da luta por 1 turno. Chefe só bate pela metade.' },
    n_chuva_sagrada: { nome: 'Chuva sagrada', custo: 5, alvo: 'zona', alcance: [0, 4], dano: [18, 23], recarga: 2, frio: 1, curaSi: 7, grupo: 4, cor2: 'anil', desc: 'Fere e esfria inimigos na área e cura você e aliados.' },
    n_convergencia: { nome: 'Convergência', custo: 6, alvo: 'area', dano: [20, 26], recarga: 3, raioArea: 3, frio: 3, curaSi: 12, grupo: 4, cor2: 'anil', desc: 'Cura o grupo e congela quem está até 3 casas.' },
    // Tecelão: Invocador, depois Arquimago Invocador
    n_totem_de_fogo: { nome: 'Totem de fogo', custo: 4, alvo: 'casa', alcance: [1, 4], recarga: 2, invocar: { nome: 'Totem de fogo', dano: [10, 13], alcance: 4, turnos: 3, brasas: 1, cor: 'rubro' }, desc: 'Por 3 turnos, atira no inimigo mais perto com 1 brasa.' },
    n_espectro: { nome: 'Espectro', custo: 4, alvo: 'casa', alcance: [1, 4], recarga: 2, invocar: { nome: 'Espectro', dano: [13, 16], alcance: 7, turnos: 3, veneno: 1, cor: 'violeta' }, desc: 'Por 3 turnos, persegue o inimigo com 1 dose por turno.' },
    n_pacto: { nome: 'Pacto', custo: 1, alvo: 'si', recarga: 3, buff: { pactoInv: 1 }, precisaInv: 1, desc: 'Sua invocação leva o próximo golpe no seu lugar.' },
    n_sangria: { nome: 'Sangria', custo: 4, alvo: 'inimigo', alcance: [1, 4], dano: [13, 17], recarga: 1, visao: true, curaPct: 0.2, sangria: 2, desc: 'Cura você pelo dano, em dobro no alvo com brasas.' },
    n_fogo_maldito: { nome: 'Fogo maldito', custo: 3, alvo: 'inimigo', alcance: [1, 4], dano: [10, 14], recarga: 1, visao: true, brasas: 1, veneno: 1, foco2: true, cor2: 'violeta', desc: 'Deixa 1 brasa e 1 dose.' },
    n_alimentar: { nome: 'Alimentar', custo: 1, alvo: 'si', recarga: 1, vidaPct: 0.03, buff: { alimentar: 1 }, precisaInv: 1, desc: 'Gasta 3% da vida, e as invocações batem 80% mais neste turno.' },
    n_troca_espectral: { nome: 'Troca espectral', custo: 1, alvo: 'si', recarga: 1, trocaInv: true, proximoVeneno: 1, proximoBonus: 0.25, precisaInv: 1, desc: 'Troca de lugar com uma invocação. O próximo golpe sai 25% mais forte, com 1 dose.' },
    n_cria_da_peste: { nome: 'Cria da peste', custo: 3, alvo: 'casa', alcance: [1, 4], recarga: 1, invocar: { nome: 'Cria da peste', dano: [14, 19], alcance: 5, turnos: 1, brasas: 1, veneno: 1, unica: true, cor: 'violeta' }, cor2: 'violeta', desc: 'Corre até o inimigo e explode, com 1 brasa e 1 dose.' },
    n_olho_do_abismo: { nome: 'Olho do abismo', custo: 3, alvo: 'casa', alcance: [1, 4], recarga: 3, invocar: { nome: 'Olho do abismo', dano: [9, 12], alcance: 3, turnos: 3, veneno: 1, todos: true, cor: 'violeta' }, desc: 'Por 3 turnos, fere e dá 1 dose a todos até 3 casas dele.' },
    n_sentinela: { nome: 'Sentinela', custo: 5, alvo: 'casa', alcance: [1, 4], recarga: 3, invocar: { nome: 'Sentinela', dano: [15, 19], alcance: 5, turnos: 3, respingo: true, brasas: 1, cor: 'rubro' }, desc: 'Por 3 turnos, atira em área com 1 brasa.' },
    n_enxame: { nome: 'Enxame', custo: 4, alvo: 'inimigo', alcance: [1, 5], dano: [16, 20], recarga: 1, visao: true, veneno: 2, enxame: true, desc: 'Aplica 2 doses e copia o veneno para os vizinhos.' },
    n_fenix: { nome: 'Fênix', custo: 1, alvo: 'si', recarga: 4, buff: { fenix: 5 }, precisaInv: 1, desc: 'A próxima invocação que acabar explode e volta uma vez.' },
    n_quimera: { nome: 'Quimera', custo: 2, alvo: 'si', recarga: 3, quimera: 1.5, precisaInv: 2, cor2: 'violeta', desc: 'Funde duas invocações numa só, 50% mais forte, com brasa e dose.' },
    n_cataclismo: { nome: 'Cataclismo', custo: 6, alvo: 'zona', alcance: [1, 5], dano: [22, 29], recarga: 3, visao: true, brasas: 2, veneno: 2, cataclismo: 0.4, cor2: 'violeta', desc: 'Acerta 7 casas com 2 brasas e 2 doses. Cada invocação gasta soma 40%.' },
  });
  // Kit de cada classe: [nível, skill, elemento, subclasse (0 base, 1 nível 20, 2 nível 50), ramo]
  const KITS = {
    lamina: [
      [1, 'n_corte', 'neutra', 0, null],
      [1, 'n_avanco', 'neutra', 0, null],
      [1, 'n_corte_em_brasa', 'rubro', 0, null],
      [1, 'n_ferida_marcada', 'aureo', 0, null],
      [1, 'n_corte_gelado', 'anil', 0, null],
      [1, 'n_passo_sombrio', 'violeta', 0, null],
      [4, 'n_faca_em_brasa', 'rubro', 0, null],
      [8, 'n_redemoinho', 'neutra', 0, null],
      [10, 'n_rasteira_gelada', 'anil', 0, null],
      [12, 'n_postura_de_luz', 'aureo', 0, null],
      [14, 'n_aparar', 'neutra', 0, null],
      [16, 'n_mordida_sombria', 'violeta', 0, null],
      // Duelista, depois Mestre das Lâminas
      [20, 'n_estocada', 'aureo', 1, 'A'],
      [20, 'n_roda_de_fogo', 'rubro', 1, 'A'],
      [24, 'n_lamina_acesa', 'rubro', 1, 'A'],
      [28, 'n_golpe_justo', 'aureo', 1, 'A'],
      [30, 'n_corte_solar', 'rubro', 1, 'A'],
      [33, 'n_contragolpe', 'aureo', 1, 'A'],
      [38, 'n_sangue_quente', 'rubro', 1, 'A'],
      [41, 'n_cinzas_sagradas', 'rubro', 1, 'A'],
      [44, 'n_guarda_do_duelo', 'aureo', 1, 'A'],
      [50, 'n_danca_carmesim', 'rubro', 2, 'A'],
      [50, 'n_cumprir_a_sentenca', 'aureo', 2, 'A'],
      [54, 'n_ferro_quente', 'rubro', 2, 'A'],
      [57, 'n_espada_do_sol', 'rubro', 2, 'A'],
      [60, 'n_juizo_em_chamas', 'rubro', 2, 'A'],
      // Sombra, depois Ceifador
      [20, 'n_golpe_peconhento', 'violeta', 1, 'B'],
      [20, 'n_arpao_de_gelo', 'anil', 1, 'B'],
      [24, 'n_rastro_de_gelo', 'anil', 1, 'B'],
      [28, 'n_duplo', 'violeta', 1, 'B'],
      [30, 'n_gelo_negro', 'anil', 1, 'B'],
      [33, 'n_lamina_oculta', 'violeta', 1, 'B'],
      [38, 'n_passo_na_neve', 'anil', 1, 'B'],
      [41, 'n_reflexo_no_gelo', 'anil', 1, 'B'],
      [44, 'n_estilhaco', 'anil', 1, 'B'],
      [50, 'n_danca_das_sombras', 'violeta', 2, 'B'],
      [50, 'n_beijo_do_inverno', 'anil', 2, 'B'],
      [54, 'n_morte_anunciada', 'violeta', 2, 'B'],
      [57, 'n_nevoa_fria', 'anil', 2, 'B'],
      [60, 'n_ceifa', 'anil', 2, 'B'],
    ],
    guardiao: [
      [1, 'n_golpe_de_escudo', 'neutra', 0, null],
      [1, 'n_muralha', 'neutra', 0, null],
      [1, 'n_escudo_incandescente', 'rubro', 0, null],
      [1, 'n_egide', 'aureo', 0, null],
      [1, 'n_ressaca', 'anil', 0, null],
      [1, 'n_passo_do_vazio', 'violeta', 0, null],
      [4, 'n_martelo_de_luz', 'aureo', 0, null],
      [8, 'n_investida', 'neutra', 0, null],
      [10, 'n_pisao_em_brasa', 'rubro', 0, null],
      [12, 'n_casco_de_gelo', 'anil', 0, null],
      [14, 'n_desafio', 'neutra', 0, null],
      [16, 'n_grilhao_sombrio', 'violeta', 0, null],
      // Templário, depois Paladino
      [20, 'n_onda', 'anil', 1, 'A'],
      [20, 'n_represalia', 'aureo', 1, 'A'],
      [24, 'n_juramento', 'aureo', 1, 'A'],
      [28, 'n_correnteza', 'anil', 1, 'A'],
      [30, 'n_golpe_glacial', 'aureo', 1, 'A'],
      [33, 'n_bastiao', 'aureo', 1, 'A'],
      [38, 'n_muro_de_gelo', 'anil', 1, 'A'],
      [41, 'n_mao_consagrada', 'aureo', 1, 'A'],
      [44, 'n_estandarte', 'aureo', 1, 'A'],
      [50, 'n_absolvicao', 'aureo', 2, 'A'],
      [50, 'n_congelar', 'anil', 2, 'A'],
      [54, 'n_geada', 'anil', 2, 'A'],
      [57, 'n_espelho_d_agua', 'aureo', 2, 'A'],
      [60, 'n_fortaleza_de_cristal', 'aureo', 2, 'A'],
      // Vanguarda, depois Destruidor
      [20, 'n_rastro_de_brasas', 'rubro', 1, 'B'],
      [20, 'n_golpe_do_eclipse', 'violeta', 1, 'B'],
      [24, 'n_escudo_em_chamas', 'rubro', 1, 'B'],
      [28, 'n_sede', 'violeta', 1, 'B'],
      [30, 'n_punho_maldito', 'rubro', 1, 'B'],
      [33, 'n_golpe_sangrento', 'rubro', 1, 'B'],
      [38, 'n_veu', 'violeta', 1, 'B'],
      [41, 'n_sangue_fervente', 'rubro', 1, 'B'],
      [44, 'n_corrente_ardente', 'rubro', 1, 'B'],
      [50, 'n_terremoto', 'rubro', 2, 'B'],
      [50, 'n_ruina', 'violeta', 2, 'B'],
      [54, 'n_sangue_ruim', 'violeta', 2, 'B'],
      [57, 'n_fogo_fatuo', 'rubro', 2, 'B'],
      [60, 'n_fim_do_cerco', 'rubro', 2, 'B'],
    ],
    atirador: [
      [1, 'n_flecha', 'neutra', 0, null],
      [1, 'n_recuar', 'neutra', 0, null],
      [1, 'n_flecha_incendiaria', 'rubro', 0, null],
      [1, 'n_flecha_de_luz', 'aureo', 0, null],
      [1, 'n_flecha_gelada', 'anil', 0, null],
      [1, 'n_flecha_de_espinho', 'violeta', 0, null],
      [4, 'n_salto_em_chamas', 'rubro', 0, null],
      [8, 'n_tiro_de_impacto', 'neutra', 0, null],
      [10, 'n_flecha_de_sombra', 'violeta', 0, null],
      [12, 'n_chuva_de_granizo', 'anil', 0, null],
      [14, 'n_tiro_preciso', 'neutra', 0, null],
      [16, 'n_luz_da_cacada', 'aureo', 0, null],
      // Caçador, depois Guardião da Caça
      [20, 'n_armadilha_de_gelo', 'anil', 1, 'A'],
      [20, 'n_mina', 'rubro', 1, 'A'],
      [24, 'n_poca', 'anil', 1, 'A'],
      [28, 'n_isca_de_fogo', 'rubro', 1, 'A'],
      [30, 'n_flecha_termica', 'rubro', 1, 'A'],
      [33, 'n_arpao', 'anil', 1, 'A'],
      [38, 'n_projetil_explosivo', 'rubro', 1, 'A'],
      [41, 'n_trilha_de_vapor', 'rubro', 1, 'A'],
      [44, 'n_rede', 'anil', 1, 'A'],
      [50, 'n_prisao_de_gelo', 'anil', 2, 'A'],
      [50, 'n_chuva_de_fogo', 'rubro', 2, 'A'],
      [54, 'n_polvora', 'rubro', 2, 'A'],
      [57, 'n_geiser', 'rubro', 2, 'A'],
      [60, 'n_campo_minado', 'rubro', 2, 'A'],
      // Atirador de Elite, depois Olho de Falcão
      [20, 'n_disparo_marcador', 'aureo', 1, 'B'],
      [20, 'n_flecha_do_eclipse', 'violeta', 1, 'B'],
      [24, 'n_cortina_de_fumaca', 'violeta', 1, 'B'],
      [28, 'n_mira_firme', 'aureo', 1, 'B'],
      [30, 'n_flecha_traicoeira', 'aureo', 1, 'B'],
      [33, 'n_rastrear', 'aureo', 1, 'B'],
      [38, 'n_vulto', 'violeta', 1, 'B'],
      [41, 'n_olhar_do_corvo', 'aureo', 1, 'B'],
      [44, 'n_tiro_de_aviso', 'aureo', 1, 'B'],
      [50, 'n_flecha_do_horizonte', 'aureo', 2, 'B'],
      [50, 'n_nuvem_de_esporos', 'violeta', 2, 'B'],
      [54, 'n_toxina_pura', 'violeta', 2, 'B'],
      [57, 'n_dois_destinos', 'aureo', 2, 'B'],
      [60, 'n_ultimo_suspiro', 'aureo', 2, 'B'],
    ],
    tecelao: [
      [1, 'n_fio_de_cor', 'neutra', 0, null],
      [1, 'n_restaurar', 'neutra', 0, null],
      [1, 'n_fio_de_fogo', 'rubro', 0, null],
      [1, 'n_bencao', 'aureo', 0, null],
      [1, 'n_fio_d_agua', 'anil', 0, null],
      [1, 'n_fio_de_musgo', 'violeta', 0, null],
      [4, 'n_raio_de_luz', 'aureo', 0, null],
      [8, 'n_drenar', 'neutra', 0, null],
      [10, 'n_salto_do_vazio', 'violeta', 0, null],
      [12, 'n_casulo_de_gelo', 'anil', 0, null],
      [14, 'n_enredar', 'neutra', 0, null],
      [16, 'n_estalo_de_fogo', 'rubro', 0, null],
      // Clérigo, depois Sumo Arcanista
      [20, 'n_bruma', 'anil', 1, 'A'],
      [20, 'n_julgar', 'aureo', 1, 'A'],
      [24, 'n_barreira_prismatica', 'aureo', 1, 'A'],
      [28, 'n_fonte', 'anil', 1, 'A'],
      [30, 'n_agua_benta', 'aureo', 1, 'A'],
      [33, 'n_prece', 'aureo', 1, 'A'],
      [38, 'n_mare_mansa', 'anil', 1, 'A'],
      [41, 'n_orvalho', 'aureo', 1, 'A'],
      [44, 'n_vinculo', 'aureo', 1, 'A'],
      [50, 'n_santuario_de_luz', 'aureo', 2, 'A'],
      [50, 'n_nevasca', 'anil', 2, 'A'],
      [54, 'n_inverno_calmo', 'anil', 2, 'A'],
      [57, 'n_chuva_sagrada', 'aureo', 2, 'A'],
      [60, 'n_convergencia', 'aureo', 2, 'A'],
      // Invocador, depois Arquimago Invocador
      [20, 'n_totem_de_fogo', 'rubro', 1, 'B'],
      [20, 'n_espectro', 'violeta', 1, 'B'],
      [24, 'n_pacto', 'violeta', 1, 'B'],
      [28, 'n_sangria', 'rubro', 1, 'B'],
      [30, 'n_fogo_maldito', 'rubro', 1, 'B'],
      [33, 'n_alimentar', 'rubro', 1, 'B'],
      [38, 'n_troca_espectral', 'violeta', 1, 'B'],
      [41, 'n_cria_da_peste', 'rubro', 1, 'B'],
      [44, 'n_olho_do_abismo', 'violeta', 1, 'B'],
      [50, 'n_sentinela', 'rubro', 2, 'B'],
      [50, 'n_enxame', 'violeta', 2, 'B'],
      [54, 'n_fenix', 'rubro', 2, 'B'],
      [57, 'n_quimera', 'rubro', 2, 'B'],
      [60, 'n_cataclismo', 'rubro', 2, 'B'],
    ],
  };
  // </skills>
  for (const [classe, lista] of Object.entries(KITS)) for (const [nivel, id, cor, sub, ramo] of lista) {
    Object.assign(HABILIDADES[id], { cor, nivel, sub: sub || 0, ramo: ramo || null, classe, icone: HABILIDADES[id].iconeFixo || id });
  }
  function temMissaoSubclasse(personagem, ordemSub) {
    if (!personagem) return true;
    const feitas = personagem?.estado_servidor?.missoes?.feitas || {};
    return ordemSub === 1 ? !!feitas.despertar_sub1 : ordemSub === 2 ? !!(feitas.despertar_sub1 && feitas.despertar_sub2_nv50 && RAMOS_SUBCLASSE[personagem.classe]?.[personagem.estado_servidor?.ramo]) : true;
  }
  // Até escolher a subclasse, os 4 elementos valem. Depois, só os 2 dela.
  function coresPermitidas(p) {
    const ramo = p && p.estado_servidor && p.estado_servidor.ramo;
    return (ramo && (p.nivel || 1) >= 20 && PARES[p.classe] && PARES[p.classe][ramo]) || MATIZES;
  }
  function maxCoresAtivas(p) { return coresPermitidas(p).length; }
  function escolherRamo(p, ramo) {
    if (ramo !== 'A' && ramo !== 'B') return { erro: 'Ramo inválido.' };
    if ((p.nivel || 1) < 20 || !temMissaoSubclasse(p, 1)) return { erro: 'Conclua a Prova da 1ª Subclasse (Nv 20) primeiro.' };
    const est = p.estado_servidor = p.estado_servidor || {};
    if (est.ramo && RAMOS_SUBCLASSE[p.classe]?.[est.ramo]) return { erro: 'Sua subclasse já foi escolhida, e a escolha é para sempre.' };
    est.ramo = ramo;
    // a barra montada continua: saem só as skills dos elementos que fecharam, e as vagas ficam com as novas da subclasse
    const antes = Array.isArray(est.ativas) ? est.ativas : [], tem = aprendidas(p.classe, p.nivel, p), ficam = antes.filter((id) => tem.includes(id));
    delete est.ativas;
    if (ficam.length) est.ativas = [...ficam, ...ativasDe(p).filter((id) => !ficam.includes(id)).reverse()].slice(0, MAX_ATIVAS);
    for (const cor of Object.keys(p.matizes || {})) if (!coresPermitidas(p).includes(cor)) { p.pontos_livres = (p.pontos_livres || 0) + (p.matizes[cor] || 0); delete p.matizes[cor]; }
    const rObj = RAMOS_SUBCLASSE[p.classe]?.[ramo];
    return { ramo, nome: rObj?.sub1?.nome || ramo };
  }
  function subclassesDe(classe, nivel, personagem = null) {
    if (!personagem) return (SUBCLASSES[classe] || []).filter((s) => (nivel || 1) >= s.nivel);
    const ramo = personagem?.estado_servidor?.ramo;
    const rObj = ramo && RAMOS_SUBCLASSE[classe]?.[ramo];
    if (!rObj) return [];
    const res = [];
    if ((nivel || 1) >= 20 && temMissaoSubclasse(personagem, 1)) res.push(rObj.sub1);
    if ((nivel || 1) >= 50 && temMissaoSubclasse(personagem, 2)) res.push(rObj.sub2);
    return res;
  }
  function passivasDe(classe, nivel, personagem = null) {
    const out = {};
    for (const s of subclassesDe(classe, nivel, personagem)) out[s.id] = 1;
    return out;
  }
  function aprendidas(classe, nivel, personagem = null) {
    const ramoAtual = personagem?.estado_servidor?.ramo || null;
    return (KITS[classe] || [])
      .filter(([n, , cor, sub, ramo]) => {
        if ((nivel || 1) < n) return false;
        if (sub && !temMissaoSubclasse(personagem, sub)) return false;
        if (personagem && ramo && ramo !== ramoAtual) return false;
        if (personagem && ramoAtual && (nivel || 1) >= 20 && cor && cor !== 'neutra' && !PARES[classe][ramoAtual].includes(cor)) return false;
        return true;
      })
      .map(([, id]) => id);
  }
  // as 6 habilidades que vão para o combate (escolhidas no menu; sem escolha válida, o golpe básico e as 5 mais novas; com subclasse, as 4 mais novas que ferem e a de apoio mais nova)
  function ativasDe(p) {
    const ok = aprendidas(p.classe, p.nivel, p);
    const escolha = ((p.estado_servidor && p.estado_servidor.ativas) || []).filter((id, i, a) => ok.includes(id) && a.indexOf(id) === i).slice(0, MAX_ATIVAS);
    if (escolha.length || ok.length <= MAX_ATIVAS) return escolha.length ? escolha : ok;
    // sem escolha e sem subclasse: neutras e as cores em que ele pôs pontos vêm antes das outras
    const resto = ok.slice(1), usa = (id) => { const h = HABILIDADES[id]; return h.cor === 'neutra' || !!(p.matizes || {})[h.cor]; };
    const boas = p.estado_servidor?.ramo ? resto : [...resto.filter((id) => !usa(id)), ...resto.filter(usa)], fere = (id) => { const h = HABILIDADES[id]; return !!(h.dano || h.invocar); };
    const barra = new Set(p.estado_servidor?.ramo ? [...boas.filter(fere).slice(2 - MAX_ATIVAS), ...boas.filter((id) => !fere(id)).slice(-1)] : boas.slice(1 - MAX_ATIVAS));
    for (const id of boas.slice().reverse()) if (barra.size < MAX_ATIVAS - 1) barra.add(id); // faltou skill de um dos tipos: completa com as mais novas
    return [ok[0], ...resto.filter((id) => barra.has(id))];
  }
  function definirAtivas(p, lista) {
    const ok = aprendidas(p.classe, p.nivel, p);
    if (!Array.isArray(lista) || !lista.length || lista.length > MAX_ATIVAS) return false;
    if (new Set(lista).size !== lista.length || !lista.every((id) => ok.includes(id))) return false;
    p.estado_servidor = { ...(p.estado_servidor || {}), ativas: lista.slice() };
    return true;
  }

  // res: negativo = fraqueza (+dano recebido), positivo = resistência (-dano recebido)
  const MONSTROS = {
    // Mundo cinza (Nv 1–14)
    desbotado:      { nome: 'Desbotado',          nivel: 1,  vida: 42,   energia: 8,  xp: 26,  ia: 'corpo',
                      res: { aureo: -0.25, violeta: 0.15 },
                      ataque: { nome: 'Mordida', custo: 3, alcance: [1, 1], dano: [6, 10] } },
    corvo_cinza:    { nome: 'Corvo das Cinzas',   nivel: 2,  vida: 44,   energia: 9,  xp: 36,  ia: 'distancia',
                      res: { rubro: -0.30, anil: 0.20 },
                      ataque: { nome: 'Rasante', custo: 3, alcance: [1, 3], visao: true, dano: [6, 9] },
                      especial: { nome: 'Grito cinzento', custo: 4, alcance: [1, 4], visao: true, dano: [5, 8], lentidao: 2, recarga: 3 } },
    borrao:         { nome: 'Borrão',             nivel: 3,  vida: 58,   energia: 8,  xp: 48,  ia: 'distancia',
                      res: { aureo: -0.30, violeta: 0.25 },
                      ataque: { nome: 'Cuspe cinza', custo: 4, alcance: [2, 4], visao: true, dano: [8, 11] },
                      especial: { nome: 'Mancha pegajosa', custo: 4, alcance: [1, 4], visao: true, dano: [6, 9], lentidao: 2, recarga: 3 } },
    lobo_desbotado: { nome: 'Lobo Desbotado',     nivel: 4,  vida: 74,   energia: 9,  xp: 66,  ia: 'corpo',
                      res: { rubro: -0.30, violeta: 0.20 },
                      ataque: { nome: 'Presas cinzas', custo: 3, alcance: [1, 1], dano: [8, 12] },
                      especial: { nome: 'Mordida dilacerante', custo: 4, alcance: [1, 1], dano: [8, 11], sangramento: { dano: 4, turnos: 2 }, recarga: 3 } },
    grande:         { nome: 'Desbotado Grande',   nivel: 5,  vida: 98,   energia: 8,  xp: 92,  ia: 'corpo',
                      res: { anil: -0.25, aureo: -0.20, rubro: 0.20 },
                      ataque: { nome: 'Esmagar', custo: 3, alcance: [1, 1], dano: [9, 14] },
                      especial: { nome: 'Impacto brutal', custo: 4, alcance: [1, 1], dano: [11, 15], empurrar: 2, recarga: 3 } },
    espectro_tinta: { nome: 'Espectro de Tinta',  nivel: 6,  vida: 108,  energia: 8,  xp: 118, ia: 'distancia',
                      res: { aureo: -0.35, violeta: 0.30 },
                      ataque: { nome: 'Lança de tinta', custo: 4, alcance: [2, 4], visao: true, dano: [11, 15] },
                      especial: { nome: 'Dreno sombrio', custo: 4, alcance: [1, 4], visao: true, dano: [9, 13], curaPct: 0.4, lentidao: 2, recarga: 3 } },
    guardiao_cinza: { nome: 'Guardião da Cripta', nivel: 10, vida: 230,  energia: 9,  xp: 260, minichefe: true, ia: 'corpo', furia: 0.2,
                      res: { anil: -0.30, aureo: -0.20, rubro: 0.25, violeta: 0.25 },
                      ataque: { nome: 'Golpe de pedra', custo: 3, alcance: [1, 1], dano: [13, 18] },
                      especial: { nome: 'Muralha rachada', custo: 4, alcance: [1, 2], dano: [12, 16], empurrar: 2, escudoSi: 24, recarga: 3 } },
    arauto:         { nome: 'Arauto Desbotado',   nivel: 13, vida: 390,  energia: 9,  xp: 580, chefe: true, ia: 'tatico', furia: 0.25,
                      res: { aureo: -0.35, rubro: -0.20, violeta: 0.30, anil: 0.15 },
                      ataque: { nome: 'Lamento cinza', custo: 3, alcance: [1, 2], dano: [16, 22] },
                      especial: { nome: 'Decreto do Desbotamento', custo: 4, alcance: [1, 4], visao: false, dano: [17, 23], corrosao: 1, lentidao: 2, escudoSi: 24, recarga: 2 } },
    // 1ª Cidade: Brasaforte (Rubro, Nv 5–12)
    salamandra:     { nome: 'Salamandra de cinza', nivel: 5, vida: 82,   energia: 8,  xp: 62,  cor: 'rubro', ia: 'distancia',
                      res: { anil: -0.45, rubro: 0.35 },
                      ataque: { nome: 'Cuspe de brasa', custo: 4, alcance: [2, 4], visao: true, dano: [10, 13] },
                      especial: { nome: 'Chuva de brasas', custo: 4, alcance: [2, 4], visao: true, dano: [9, 12], chamasAlvo: { turnos: 2, raio: 0 }, brasas: 2, recarga: 3 } },
    cao_brasa:      { nome: 'Cão de brasa',       nivel: 7,  vida: 112,  energia: 9,  xp: 94,  cor: 'rubro', ia: 'corpo',
                      res: { anil: -0.45, rubro: 0.35 },
                      ataque: { nome: 'Mordida em brasa', custo: 3, alcance: [1, 1], dano: [11, 15] },
                      especial: { nome: 'Presas flamejantes', custo: 4, alcance: [1, 1], dano: [12, 17], brasas: 2, recarga: 3 } },
    golem_brasa:    { nome: 'Golem de Basalto',   nivel: 9,  vida: 175,  energia: 8,  xp: 150, cor: 'rubro', ia: 'corpo',
                      res: { anil: -0.45, rubro: 0.40, violeta: 0.15 },
                      ataque: { nome: 'Punho de magma', custo: 3, alcance: [1, 1], dano: [13, 18] },
                      especial: { nome: 'Pele de magma', custo: 4, alcance: [1, 2], dano: [12, 16], escudoSi: 24, chamasAlvo: { turnos: 2, raio: 0 }, recarga: 3 } },
    senhor_brasa:   { nome: 'Senhor da Fornalha', nivel: 12, vida: 365,  energia: 9,  xp: 520, cor: 'rubro', chefe: true, ia: 'corpo', furia: 0.25,
                      res: { anil: -0.45, rubro: 0.40, aureo: 0.15 },
                      ataque: { nome: 'Martelo de brasa', custo: 3, alcance: [1, 2], dano: [15, 21] },
                      especial: { nome: 'Erupção da Fornalha', custo: 4, alcance: [1, 4], visao: false, dano: [26, 35], brasas: 2, recarga: 2 } },
    // 3ª Cidade: Solária (Áureo, Nv 15–22)
    mariposa:       { nome: 'Mariposa de luz',    nivel: 15, vida: 235,  energia: 9,  xp: 255, cor: 'aureo', ia: 'distancia',
                      res: { violeta: -0.45, aureo: 0.35 },
                      ataque: { nome: 'Pó ofuscante', custo: 4, alcance: [2, 4], visao: true, dano: [15, 21] },
                      especial: { nome: 'Clarão dourado', custo: 4, alcance: [1, 4], visao: true, dano: [14, 20], cegar: 2, recarga: 3 } },
    falcao_solar:   { nome: 'Falcão Solar',       nivel: 17, vida: 275,  energia: 9,  xp: 310, cor: 'aureo', ia: 'distancia',
                      res: { violeta: -0.45, aureo: 0.35 },
                      ataque: { nome: 'Raio de pena', custo: 3, alcance: [2, 4], visao: true, dano: [17, 23] },
                      especial: { nome: 'Voo radiante', custo: 4, alcance: [1, 4], visao: true, dano: [16, 22], curaSi: 22, escudoSi: 20, recarga: 3 } },
    sentinela:      { nome: 'Sentinela de pedra', nivel: 19, vida: 350,  energia: 9,  xp: 380, cor: 'aureo', ia: 'corpo',
                      res: { violeta: -0.40, anil: -0.15, aureo: 0.35 },
                      ataque: { nome: 'Golpe de pedra', custo: 3, alcance: [1, 1], dano: [19, 25] },
                      especial: { nome: 'Égide de arenito', custo: 4, alcance: [1, 2], dano: [17, 23], escudoSi: 34, recarga: 3 } },
    cavaleiro_solar:{ nome: 'Cavaleiro Solar',    nivel: 20, vida: 370,  energia: 9,  xp: 410, cor: 'aureo', ia: 'corpo',
                      res: { violeta: -0.45, aureo: 0.40, rubro: 0.15 },
                      ataque: { nome: 'Lança radiante', custo: 3, alcance: [1, 2], dano: [19, 26] },
                      especial: { nome: 'Julgamento solar', custo: 4, alcance: [1, 3], visao: true, dano: [19, 26], escudoSi: 34, marcar: true, recarga: 3 } },
    grifo_dourado:  { nome: 'Grifo Dourado',      nivel: 21, vida: 470,  energia: 10, xp: 680, cor: 'aureo', minichefe: true, ia: 'tatico', furia: 0.2,
                      res: { violeta: -0.45, anil: -0.15, aureo: 0.40 },
                      ataque: { nome: 'Garra celeste', custo: 3, alcance: [1, 2], dano: [21, 28] },
                      especial: { nome: 'Rasante de auréola', custo: 4, alcance: [1, 4], visao: true, dano: [22, 30], cegar: 2, curaSi: 30, recarga: 3 } },
    arconte_solar:  { nome: 'Arconte Solar',      nivel: 22, vida: 720,  energia: 10, xp: 1450, cor: 'aureo', chefe: true, ia: 'tatico', furia: 0.25,
                      res: { violeta: -0.45, aureo: 0.45, rubro: 0.20 },
                      ataque: { nome: 'Fulgor do Zênite', custo: 3, alcance: [1, 4], visao: true, dano: [22, 30] },
                      especial: { nome: 'Coroa Incandescente', custo: 4, alcance: [1, 5], visao: false, dano: [24, 32], ignoraEscudo: true, escudoSi: 42, regen: { valor: 22, turnos: 2 }, recarga: 2 } },
    // 2ª Cidade: Maré Funda (Anil, Nv 10–16)
    espirito:       { nome: 'Espírito da maré',   nivel: 10, vida: 155,  energia: 8,  xp: 145, cor: 'anil', ia: 'distancia',
                      res: { rubro: -0.45, anil: 0.35 },
                      ataque: { nome: 'Jato de maré', custo: 4, alcance: [2, 4], visao: true, dano: [12, 17] },
                      especial: { nome: 'Ressaca fria', custo: 4, alcance: [2, 4], visao: true, dano: [11, 16], empurrar: 2, recarga: 3 } },
    caranguejo:     { nome: 'Caranguejo de geada', nivel: 12, vida: 205, energia: 8,  xp: 185, cor: 'anil', ia: 'corpo',
                      res: { rubro: -0.45, anil: 0.40 },
                      ataque: { nome: 'Pinça gelada', custo: 3, alcance: [1, 1], dano: [14, 19] },
                      especial: { nome: 'Casco glacial', custo: 4, alcance: [1, 1], dano: [13, 18], escudoSi: 26, lentidao: 2, recarga: 3 } },
    serpente_gelo:  { nome: 'Serpente de Geada',  nivel: 14, vida: 245,  energia: 9,  xp: 235, cor: 'anil', ia: 'tatico',
                      res: { rubro: -0.45, anil: 0.40 },
                      ataque: { nome: 'Bote gélido', custo: 3, alcance: [1, 2], dano: [15, 21] },
                      especial: { nome: 'Sopro glacial', custo: 4, alcance: [1, 4], visao: true, dano: [15, 21], lentidao: 2, empurrar: 1, recarga: 3 } },
    senhora_mare:   { nome: 'Senhora da Maré',    nivel: 16, vida: 485,  energia: 9,  xp: 780, cor: 'anil', chefe: true, ia: 'distancia', furia: 0.25,
                      res: { rubro: -0.45, anil: 0.45, aureo: 0.15 },
                      ataque: { nome: 'Lança de gelo', custo: 3, alcance: [1, 3], visao: true, dano: [18, 24] },
                      especial: { nome: 'Maré Congelante', custo: 4, alcance: [1, 4], visao: false, dano: [19, 26], empurrar: 2, lentidao: 3, escudoSi: 32, recarga: 2 } },
    // 4ª Cidade: Vespéria (Violeta, Nv 21–28)
    sombra:         { nome: 'Sombra',             nivel: 21, vida: 330,  energia: 9,  xp: 440, cor: 'violeta', ia: 'distancia',
                      res: { aureo: -0.45, violeta: 0.35 },
                      ataque: { nome: 'Toque do vazio', custo: 4, alcance: [1, 3], visao: true, dano: [20, 27] },
                      especial: { nome: 'Olhar do vazio', custo: 4, alcance: [1, 4], visao: false, dano: [19, 26], corrosao: 1, recarga: 3 } },
    cogumelo_esporo:{ nome: 'Cogumelo Errante',   nivel: 23, vida: 390,  energia: 9,  xp: 495, cor: 'violeta', ia: 'corpo',
                      res: { aureo: -0.40, rubro: -0.20, violeta: 0.35 },
                      ataque: { nome: 'Esporo ácido', custo: 3, alcance: [1, 2], dano: [21, 28] },
                      especial: { nome: 'Nuvem tóxica', custo: 4, alcance: [1, 3], visao: false, dano: [18, 25], veneno: 2, recarga: 2 } },
    aranha:         { nome: 'Aranha de veneno',   nivel: 25, vida: 435,  energia: 9,  xp: 560, cor: 'violeta', ia: 'corpo',
                      res: { aureo: -0.45, violeta: 0.35 },
                      ataque: { nome: 'Picada venenosa', custo: 3, alcance: [1, 1], dano: [23, 31] },
                      especial: { nome: 'Teia peçonhenta', custo: 4, alcance: [1, 3], visao: true, dano: [20, 28], enraizar: 1, veneno: 2, recarga: 3 } },
    tecelao_sombrio:{ nome: 'Tecelão Sombrio',    nivel: 26, vida: 465,  energia: 10, xp: 620, cor: 'violeta', ia: 'distancia',
                      res: { aureo: -0.45, violeta: 0.40, anil: 0.15 },
                      ataque: { nome: 'Agulha do vazio', custo: 3, alcance: [2, 5], visao: true, dano: [23, 31] },
                      especial: { nome: 'Fio do Abismo', custo: 4, alcance: [1, 5], visao: false, dano: [23, 31], curaPct: 0.4, corrosao: 1, trocar: true, recarga: 3 } },
    hidra_esporos:  { nome: 'Hidra de Esporos',   nivel: 27, vida: 680,  energia: 10, xp: 1050, cor: 'violeta', minichefe: true, ia: 'corpo', furia: 0.25,
                      res: { aureo: -0.40, rubro: -0.25, violeta: 0.45 },
                      ataque: { nome: 'Mordida tríplice', custo: 3, alcance: [1, 2], dano: [25, 34] },
                      especial: { nome: 'Maré de esporos', custo: 4, alcance: [1, 4], visao: false, dano: [23, 31], veneno: 3, enraizar: 1, recarga: 2 } },
    lorde_crepusculo:{ nome: 'Lorde do Crepúsculo', nivel: 28, vida: 980, energia: 10, xp: 2400, cor: 'violeta', chefe: true, ia: 'tatico', furia: 0.25,
                      res: { aureo: -0.45, violeta: 0.25, anil: 0.20 },
                      ataque: { nome: 'Foice sombria', custo: 3, alcance: [1, 3], visao: false, dano: [27, 36] },
                      especial: { nome: 'Eclipse Venenoso', custo: 4, alcance: [1, 5], visao: false, dano: [28, 38], corrosao: 2, veneno: 3, escudoSi: 55, recarga: 2 } },
    // Serra do Prisma & Coração do Cinzento (Endgame Nv 30–50 — desafio reforçado para solo forte ou Party até 4!)
    gargula_prisma: { nome: 'Gárgula Prismática', nivel: 31, vida: 700,  energia: 10, xp: 1080, ia: 'distancia',
                      res: { rubro: -0.35, violeta: -0.20, anil: 0.30, aureo: 0.25 },
                      ataque: { nome: 'Estilhaço prismático', custo: 3, alcance: [2, 5], visao: true, dano: [31, 42] },
                      especial: { nome: 'Vendaval de cristal', custo: 4, alcance: [1, 4], visao: true, dano: [32, 44], empurrar: 2, lentidao: 2, recarga: 3 } },
    tita_cristal:   { nome: 'Titã de Cristal',    nivel: 35, vida: 1020, energia: 10, xp: 1480, ia: 'corpo',
                      res: { anil: -0.35, violeta: -0.30, rubro: 0.35, aureo: 0.30 },
                      ataque: { nome: 'Colapso cristalino', custo: 3, alcance: [1, 2], dano: [36, 48] },
                      especial: { nome: 'Armadura de prismas', custo: 4, alcance: [1, 2], dano: [34, 46], escudoSi: 95, reflexo: 0.35, recarga: 3 } },
    quimera_cores:  { nome: 'Quimera das Cores',  nivel: 38, vida: 1120, energia: 11, xp: 1850, ia: 'tatico',
                      res: { aureo: -0.35, anil: -0.25, rubro: 0.30, violeta: 0.30 },
                      ataque: { nome: 'Presas cromáticas', custo: 3, alcance: [1, 2], dano: [40, 53] },
                      especial: { nome: 'Sopro das Quatro Cores', custo: 4, alcance: [1, 4], visao: true, dano: [38, 52], chamasAlvo: { turnos: 2, raio: 1 }, lentidao: 2, brasas: 2, recarga: 2 } },
    cacador_cinzento:{ nome: 'Caçador do Cinzento', nivel: 40, vida: 1180, energia: 11, xp: 2150, ia: 'corpo',
                      res: { aureo: -0.40, rubro: -0.25, violeta: 0.35, anil: 0.20 },
                      ataque: { nome: 'Garras da fenda', custo: 3, alcance: [1, 1], dano: [42, 56] },
                      especial: { nome: 'Gancho devorador', custo: 4, alcance: [2, 5], visao: true, dano: [38, 50], puxar: 3, sangramento: { dano: 15, turnos: 2 }, recarga: 2 } },
    // Variante rara do endgame: estética herdada do monstro normal com recolor/escala proporcional, atributos e drops superiores.
    gargula_prisma_elite:{ nome: 'Gárgula Prismática Ancestral', nivel: 42, vida: 1500, energia: 11, xp: 3100, variante: true, baseTipo: 'gargula_prisma', tint: 0xffe082, escala: 1.22, minichefe: true, ia: 'tatico', furia: 0.25,
                      res: { rubro: -0.40, violeta: -0.25, anil: 0.35, aureo: 0.30 },
                      ataque: { nome: 'Estilhaço ancestral', custo: 3, alcance: [2, 5], visao: true, dano: [48, 64] },
                      especial: { nome: 'Vendaval de prismas raros', custo: 4, alcance: [1, 5], visao: true, dano: [50, 68], empurrar: 2, lentidao: 3, escudoSi: 110, recarga: 2 } },
    tita_cristal_elite:{ nome: 'Titã de Cristal Antigo', nivel: 44, vida: 2100, energia: 11, xp: 3600, variante: true, baseTipo: 'tita_cristal', tint: 0x8ef6ff, escala: 1.28, minichefe: true, ia: 'corpo', furia: 0.25,
                      res: { anil: -0.40, violeta: -0.35, rubro: 0.40, aureo: 0.35 },
                      ataque: { nome: 'Colapso antigo', custo: 3, alcance: [1, 2], dano: [54, 72] },
                      especial: { nome: 'Armadura prismática eterna', custo: 4, alcance: [1, 2], dano: [52, 70], escudoSi: 180, reflexo: 0.45, recarga: 2 } },
    cacador_cinzento_elite:{ nome: 'Caçador do Cinzento Eclipse', nivel: 46, vida: 2600, energia: 12, xp: 4900, variante: true, baseTipo: 'cacador_cinzento', tint: 0xd896ff, escala: 1.26, chefe: true, ia: 'tatico', furia: 0.30,
                      res: { aureo: -0.45, rubro: -0.30, violeta: 0.40, anil: 0.25 },
                      ataque: { nome: 'Garras do eclipse', custo: 3, alcance: [1, 2], dano: [58, 78] },
                      especial: { nome: 'Caçada do vazio', custo: 4, alcance: [2, 5], visao: true, dano: [62, 82], puxar: 3, sangramento: { dano: 20, turnos: 3 }, escudoSi: 140, recarga: 2 } },
    inquisidor_cinza:{ nome: 'Inquisidor sem Cor', nivel: 45, vida: 1950, energia: 12, xp: 4500, chefe: true, ia: 'tatico', furia: 0.25,
                      res: { aureo: -0.40, anil: -0.25, violeta: 0.35, rubro: 0.25 },
                      ataque: { nome: 'Lâmina da anulação', custo: 3, alcance: [1, 2], dano: [48, 63] },
                      especial: { nome: 'Sentença do Cinza', custo: 4, alcance: [1, 4], visao: false, dano: [50, 68], ignoraEscudo: true, escudoSi: 120, lentidao: 3, recarga: 2 } },
    cinzento_devorador:{ nome: 'O Cinzento Devorador', nivel: 50, vida: 6200, energia: 12, xp: 8800, chefe: true, raid: true, minPartyRaid: 3, ia: 'tatico', furia: 0.35,
                      res: { aureo: -0.35, rubro: -0.25, anil: -0.25, violeta: 0.35 },
                      ataque: { nome: 'Garra do Vazio', custo: 3, alcance: [1, 3], visao: false, dano: [60, 81] },
                      especial: { nome: 'Devorar as Cores', custo: 4, alcance: [1, 5], visao: false, dano: [63, 84], curaPct: 0.35, corrosao: 2, lentidao: 3, escudoSi: 240, chamasAlvo: { turnos: 2, raio: 2 }, recarga: 2 } },
    // Expansão Nv 50–60: Planalto Astral, Fronteira do Eclipse e 3 Masmorras Temáticas
    arauto_astral:  { nome: 'Arauto Astral',      nivel: 51, vida: 1450, energia: 11, xp: 3430, baseTipo: 'arauto', tint: 0x9fe8ff, escala: 1.12, cor: 'anil', ia: 'distancia',
                      res: { rubro: -0.40, anil: 0.35, aureo: 0.20 },
                      ataque: { nome: 'Raio estelar', custo: 3, alcance: [2, 5], visao: true, dano: [48, 64] },
                      especial: { nome: 'Pulso astral', custo: 4, alcance: [1, 4], visao: true, dano: [50, 66], lentidao: 2, escudoSi: 90, recarga: 3 } },
    colosso_prisma: { nome: 'Colosso de Obsidiana', nivel: 52, vida: 1780, energia: 11, xp: 3580, baseTipo: 'golem_brasa', tint: 0xffb36b, escala: 1.20, cor: 'rubro', ia: 'corpo',
                      res: { anil: -0.40, rubro: 0.40, aureo: 0.25 },
                      ataque: { nome: 'Marreta de obsidiana', custo: 3, alcance: [1, 2], dano: [52, 68] },
                      especial: { nome: 'Crosta vulcânica', custo: 4, alcance: [1, 2], dano: [50, 66], escudoSi: 135, chamasAlvo: { turnos: 2, raio: 1 }, recarga: 3 } },
    serpente_astral:{ nome: 'Serpente Astral',    nivel: 53, vida: 1620, energia: 11, xp: 3740, baseTipo: 'serpente_gelo', tint: 0x80ffd4, escala: 1.16, cor: 'anil', ia: 'tatico',
                      res: { rubro: -0.40, violeta: -0.20, anil: 0.40 },
                      ataque: { nome: 'Bote etéreo', custo: 3, alcance: [1, 3], visao: true, dano: [53, 70] },
                      especial: { nome: 'Névoa cortante', custo: 4, alcance: [1, 4], visao: true, dano: [54, 72], lentidao: 3, empurrar: 2, recarga: 3 } },
    quimera_astral: { nome: 'Quimera Astral',     nivel: 54, vida: 1850, energia: 12, xp: 3900, baseTipo: 'quimera_cores', tint: 0xffe48f, escala: 1.20, cor: 'aureo', ia: 'tatico',
                      res: { violeta: -0.40, aureo: 0.35, rubro: 0.25 },
                      ataque: { nome: 'Garras radiantes', custo: 3, alcance: [1, 2], dano: [56, 74] },
                      especial: { nome: 'Rugido do horizonte', custo: 4, alcance: [1, 4], visao: true, dano: [55, 73], cegar: 2, brasas: 2, recarga: 2 } },
    espectro_eclipse:{ nome: 'Espectro do Eclipse', nivel: 55, vida: 1760, energia: 12, xp: 4250, baseTipo: 'espectro_tinta', tint: 0xc98bff, escala: 1.16, cor: 'violeta', ia: 'distancia',
                      res: { aureo: -0.40, violeta: 0.40, anil: 0.20 },
                      ataque: { nome: 'Lança penumbral', custo: 3, alcance: [2, 5], visao: true, dano: [58, 76] },
                      especial: { nome: 'Véu de penumbra', custo: 4, alcance: [1, 5], visao: false, dano: [56, 74], curaPct: 0.35, corrosao: 2, recarga: 3 } },
    executor_cinza: { nome: 'Executor do Eclipse', nivel: 56, vida: 2050, energia: 12, xp: 4650, baseTipo: 'cavaleiro_solar', tint: 0x9aa4c8, escala: 1.18, ia: 'corpo',
                      res: { aureo: -0.35, anil: -0.25, violeta: 0.35, rubro: 0.30 },
                      ataque: { nome: 'Talho crepuscular', custo: 3, alcance: [1, 2], dano: [60, 80] },
                      especial: { nome: 'Marca da execução', custo: 4, alcance: [1, 3], visao: true, dano: [62, 82], marcar: true, sangramento: { dano: 18, turnos: 2 }, recarga: 2 } },
    draco_crepusculo:{ nome: 'Draco do Crepúsculo', nivel: 58, vida: 2280, energia: 12, xp: 5250, baseTipo: 'grifo_dourado', tint: 0xd47aff, escala: 1.22, cor: 'violeta', ia: 'tatico',
                      res: { aureo: -0.40, rubro: -0.20, violeta: 0.40, anil: 0.25 },
                      ataque: { nome: 'Asas do crepúsculo', custo: 3, alcance: [1, 3], visao: true, dano: [64, 85] },
                      especial: { nome: 'Tempestade umbral', custo: 4, alcance: [1, 5], visao: true, dano: [65, 86], veneno: 3, empurrar: 2, recarga: 2 } },
    // Reforço das faixas Nv 28–49 e 57–60 (região Picos do Silêncio e monstros novos nas vizinhas)
    coruja_penumbra: {nome: 'Coruja da Penumbra', nivel: 28, vida: 500, energia: 10, xp: 760, baseTipo: 'corvo_cinza', tint: 0xb58cff, escala: 1.15, cor: 'violeta', ia: 'distancia', res: {aureo: -0.45, violeta: 0.4}, ataque: {nome: 'Penas da noite', custo: 3, alcance: [2, 5], visao: true, dano: [25, 34]}, especial: {nome: 'Pio hipnótico', custo: 4, alcance: [1, 4], visao: true, dano: [24, 32], cegar: 2, recarga: 3}},
    sapo_devorador: {nome: 'Sapo Devorador', nivel: 29, vida: 560, energia: 10, xp: 860, baseTipo: 'cogumelo_esporo', tint: 0x9fd07a, escala: 1.2, cor: 'violeta', ia: 'corpo', res: {aureo: -0.4, rubro: -0.25, violeta: 0.35, anil: 0.2}, ataque: {nome: 'Bocarra', custo: 3, alcance: [1, 1], dano: [28, 37]}, especial: {nome: 'Língua pegajosa', custo: 4, alcance: [2, 5], visao: true, dano: [24, 33], puxar: 3, veneno: 2, recarga: 2}},
    carneiro_cristal: {nome: 'Carneiro de Cristal', nivel: 33, vida: 880, energia: 10, xp: 1270, baseTipo: 'tita_cristal', tint: 0xffd9f0, ia: 'corpo', res: {violeta: -0.35, rubro: -0.2, anil: 0.3, aureo: 0.25}, ataque: {nome: 'Cabeçada facetada', custo: 3, alcance: [1, 1], dano: [34, 45]}, especial: {nome: 'Investida da encosta', custo: 4, alcance: [1, 3], visao: true, dano: [34, 46], empurrar: 3, escudoSi: 60, recarga: 3}},
    escorpiao_quartzo: {nome: 'Escorpião de Quartzo', nivel: 36, vida: 1040, energia: 10, xp: 1600, baseTipo: 'aranha', tint: 0x9fe0ff, ia: 'tatico', res: {anil: -0.35, aureo: -0.2, rubro: 0.3, violeta: 0.3}, ataque: {nome: 'Pinças de quartzo', custo: 3, alcance: [1, 2], dano: [37, 49]}, especial: {nome: 'Ferrão prismático', custo: 4, alcance: [1, 4], visao: true, dano: [35, 47], veneno: 3, corrosao: 1, recarga: 2}},
    monge_vazio: {nome: 'Monge sem Cor', nivel: 42, vida: 1160, energia: 11, xp: 2340, baseTipo: 'arauto', tint: 0xd8d4e0, ia: 'distancia', res: {aureo: -0.35, rubro: -0.25, violeta: 0.35, anil: 0.2}, ataque: {nome: 'Palma do vazio', custo: 3, alcance: [2, 5], visao: true, dano: [42, 56]}, especial: {nome: 'Mantra cinzento', custo: 4, alcance: [1, 4], visao: false, dano: [40, 54], curaPct: 0.35, corrosao: 1, recarga: 3}},
    lince_neve: {nome: 'Lince das Neves', nivel: 43, vida: 1190, energia: 12, xp: 2445, baseTipo: 'lobo_desbotado', tint: 0xc8ecff, escala: 1.3, cor: 'anil', ia: 'corpo', res: {rubro: -0.4, anil: 0.4}, ataque: {nome: 'Garras de gelo', custo: 3, alcance: [1, 1], dano: [44, 59]}, especial: {nome: 'Bote silencioso', custo: 4, alcance: [2, 4], visao: true, dano: [43, 57], puxar: 2, sangramento: {dano: 15, turnos: 2}, recarga: 2}},
    gigante_nevasca: {nome: 'Gigante da Nevasca', nivel: 45, vida: 1360, energia: 11, xp: 2660, baseTipo: 'grande', tint: 0xbfe4ff, escala: 1.3, cor: 'anil', ia: 'corpo', res: {rubro: -0.45, anil: 0.4, violeta: 0.15}, ataque: {nome: 'Punho de neve', custo: 3, alcance: [1, 2], dano: [46, 61]}, especial: {nome: 'Avalanche', custo: 4, alcance: [1, 3], visao: false, dano: [45, 60], empurrar: 2, lentidao: 2, recarga: 3}},
    carpideira_gelo: {nome: 'Carpideira do Silêncio', nivel: 46, vida: 1240, energia: 11, xp: 2780, baseTipo: 'espirito', tint: 0xa8d8ff, escala: 1.25, cor: 'anil', ia: 'distancia', res: {rubro: -0.4, aureo: -0.2, anil: 0.35, violeta: 0.25}, ataque: {nome: 'Lamento gélido', custo: 3, alcance: [2, 5], visao: true, dano: [45, 60]}, especial: {nome: 'Grito sem som', custo: 4, alcance: [1, 5], visao: false, dano: [44, 59], cegar: 2, lentidao: 2, recarga: 3}},
    mamute_ancestral: {nome: 'Mamute Ancestral', nivel: 47, vida: 1480, energia: 11, xp: 2900, baseTipo: 'grande', tint: 0xc9a884, escala: 1.4, ia: 'corpo', res: {rubro: -0.35, violeta: -0.25, anil: 0.35, aureo: 0.25}, ataque: {nome: 'Presas de marfim', custo: 3, alcance: [1, 2], dano: [47, 62]}, especial: {nome: 'Pisada do degelo', custo: 4, alcance: [1, 2], visao: false, dano: [46, 61], empurrar: 2, escudoSi: 100, recarga: 3}},
    cavaleiro_congelado: {nome: 'Cavaleiro Congelado', nivel: 49, vida: 1420, energia: 12, xp: 3160, baseTipo: 'cavaleiro_solar', tint: 0x9cd4ff, escala: 1.18, cor: 'anil', ia: 'tatico', res: {rubro: -0.4, anil: 0.4, aureo: 0.15}, ataque: {nome: 'Lança de gelo eterno', custo: 3, alcance: [1, 3], visao: true, dano: [48, 64]}, especial: {nome: 'Juramento congelado', custo: 4, alcance: [1, 3], visao: true, dano: [47, 63], marcar: true, escudoSi: 90, lentidao: 2, recarga: 2}},
    ceifador_vazio: {nome: 'Ceifador do Vazio', nivel: 57, vida: 2120, energia: 12, xp: 4950, baseTipo: 'espectro_tinta', tint: 0xc79bff, escala: 1.25, cor: 'violeta', ia: 'tatico', res: {aureo: -0.4, violeta: 0.4, anil: 0.2}, ataque: {nome: 'Foice do vazio', custo: 3, alcance: [1, 3], visao: true, dano: [62, 82]}, especial: {nome: 'Colheita de cores', custo: 4, alcance: [1, 4], visao: true, dano: [62, 83], curaPct: 0.35, sangramento: {dano: 19, turnos: 2}, recarga: 2}},
    serafim_caido: {nome: 'Serafim Caído', nivel: 60, vida: 2420, energia: 12, xp: 5800, baseTipo: 'arconte_solar', tint: 0xd0a8ff, escala: 1.2, cor: 'aureo', ia: 'distancia', res: {violeta: -0.4, anil: -0.2, aureo: 0.4, rubro: 0.25}, ataque: {nome: 'Raio da queda', custo: 3, alcance: [2, 5], visao: true, dano: [66, 88]}, especial: {nome: 'Asas partidas', custo: 4, alcance: [1, 4], visao: true, dano: [66, 88], cegar: 2, empurrar: 2, brasas: 2, recarga: 2}},
    // Variantes elite raras Nv 55–59
    sentinela_astral_elite:{ nome: 'Sentinela Astral Primordial', nivel: 55, vida: 2950, energia: 12, xp: 6000, variante: true, baseTipo: 'sentinela', tint: 0xffe066, escala: 1.26, cor: 'aureo', minichefe: true, ia: 'corpo', furia: 0.25,
                      res: { violeta: -0.40, aureo: 0.40, rubro: 0.30 },
                      ataque: { nome: 'Pilar primordial', custo: 3, alcance: [1, 2], dano: [64, 84] },
                      especial: { nome: 'Bastião estelar', custo: 4, alcance: [1, 3], dano: [62, 82], escudoSi: 220, reflexo: 0.40, recarga: 2 } },
    quimera_abissal_elite:{ nome: 'Hidra Abissal Prismática', nivel: 57, vida: 3350, energia: 12, xp: 6900, variante: true, baseTipo: 'hidra_esporos', tint: 0x7affea, escala: 1.28, cor: 'anil', minichefe: true, ia: 'tatico', furia: 0.28,
                      res: { rubro: -0.40, anil: 0.40, violeta: 0.30 },
                      ataque: { nome: 'Bote abissal', custo: 3, alcance: [1, 3], visao: true, dano: [68, 90] },
                      especial: { nome: 'Dilúvio prismático', custo: 4, alcance: [1, 5], visao: false, dano: [68, 92], veneno: 3, lentidao: 3, escudoSi: 190, recarga: 2 } },
    inquisidor_eclipse_elite:{ nome: 'Inquisidor do Eclipse Eterno', nivel: 59, vida: 3900, energia: 12, xp: 9200, variante: true, baseTipo: 'inquisidor_cinza', tint: 0xff6ec7, escala: 1.30, chefe: true, ia: 'tatico', furia: 0.30,
                      res: { aureo: -0.40, anil: -0.25, violeta: 0.25, rubro: 0.30 },
                      ataque: { nome: 'Veredito eterno', custo: 3, alcance: [1, 3], visao: false, dano: [72, 96] },
                      especial: { nome: 'Anulação astral', custo: 4, alcance: [1, 5], visao: false, dano: [74, 98], ignoraEscudo: true, corrosao: 2, escudoSi: 210, recarga: 2 } },
    // Chefes das 3 Masmorras Temáticas Nv 56–60
    soberano_obsidiana:{ nome: 'Soberano de Obsidiana', nivel: 56, vida: 3800, energia: 12, xp: 8400, baseTipo: 'senhor_brasa', tint: 0xff7b54, escala: 1.30, cor: 'rubro', chefe: true, focoDrop: 'pesado', ia: 'corpo', furia: 0.30,
                      res: { anil: -0.45, rubro: 0.45, aureo: 0.25 },
                      ataque: { nome: 'Quebra-muralhas', custo: 3, alcance: [1, 2], dano: [66, 88] },
                      especial: { nome: 'Cataclismo de Obsidiana', custo: 4, alcance: [1, 4], visao: false, dano: [68, 92], chamasAlvo: { turnos: 2, raio: 1 }, escudoSi: 240, recarga: 2 } },
    matriarca_nevoa:{ nome: 'Matriarca da Névoa', nivel: 58, vida: 4150, energia: 12, xp: 9600, baseTipo: 'senhora_mare', tint: 0x7af0ff, escala: 1.30, cor: 'anil', chefe: true, focoDrop: 'leve', ia: 'distancia', furia: 0.30,
                      res: { rubro: -0.45, anil: 0.30, violeta: 0.20 },
                      ataque: { nome: 'Agulhas de bruma', custo: 3, alcance: [1, 4], visao: true, dano: [70, 93] },
                      especial: { nome: 'Vórtice Etéreo', custo: 4, alcance: [1, 5], visao: false, dano: [72, 95], empurrar: 2, lentidao: 3, curaSi: 160, escudoSi: 210, recarga: 2 } },
    arquiteto_eclipse:{ nome: 'Arquiteto do Eclipse', nivel: 60, vida: 4950, energia: 12, xp: 11800, baseTipo: 'arconte_solar', tint: 0xe09eff, escala: 1.34, cor: 'violeta', chefe: true, focoDrop: 'armas', ia: 'tatico', furia: 0.32,
                      res: { aureo: -0.40, rubro: -0.25, violeta: 0.25, anil: 0.10 },
                      ataque: { nome: 'Lâmina da criação', custo: 3, alcance: [1, 4], visao: true, dano: [75, 100] },
                      especial: { nome: 'Convergência do Eclipse', custo: 4, alcance: [1, 5], visao: false, dano: [78, 104], ignoraEscudo: true, corrosao: 2, escudoSi: 260, regen: { valor: 90, turnos: 2 }, recarga: 2 } },
  };

  const clonarMonstro = (m, extra) => ({
    ...m,
    ataque: m.ataque ? { ...m.ataque, dano: m.ataque.dano ? [...m.ataque.dano] : undefined } : undefined,
    especial: m.especial ? { ...m.especial, dano: m.especial.dano ? [...m.especial.dano] : undefined } : undefined,
    res: m.res ? { ...m.res } : undefined,
    ...extra,
  });
  MONSTROS.vigia_nucleo = clonarMonstro(MONSTROS.inquisidor_cinza, {
    nome: 'Vigia do Núcleo', nivel: 50, vida: 2650, xp: 5800,
    baseTipo: 'inquisidor_cinza', tint: 0xaebeff, escala: 1.25,
  });
  MOEDAS_MONSTRO.vigia_nucleo = [180, 260];
  // Encontros de campo (Minichefes vagantes em todos os mapas abertos + Boss Raids 3+ separadas das dungeons)
  for (const [id, base, nome, nivel, vida, raid, tint] of [
    ['alfa_cinzento', 'lobo_desbotado', 'Alfa Desbotado', 6, 165, false, 0xd8c8ff],
    ['corvo_ancio', 'corvo_cinza', 'Corvo Ancestral', 8, 210, false, 0xffc88a],
    ['espectro_mare', 'espectro_tinta', 'Espectro da Margem', 9, 250, false, 0x8ce0ff],
    ['colosso_brasa', 'golem_brasa', 'Bruto de Magma', 11, 310, false, 0xff8052],
    ['leviata_geada', 'serpente_gelo', 'Serpente Abissal', 15, 420, false, 0x76f0ff],
    ['guardiao_sol', 'sentinela', 'Guardião Dourado', 20, 620, false, 0xffe478],
    ['viuva_eclipse', 'aranha', 'Viúva do Crepúsculo', 26, 860, false, 0xd48cff],
    ['andarilho_vidro', 'tita_cristal_elite', 'Andarilho de Vidro', 41, 1850, false, 0x78fbe6],
    ['mae_prisma', 'gargula_prisma_elite', 'Matriarca do Prisma', 44, 4700, true, 0xffac68],
    ['errante_astral', 'quimera_astral', 'Errante Astral', 53, 2850, false, 0xa3bfff],
    ['leviata_celeste', 'soberano_obsidiana', 'Leviatã Celeste', 55, 8200, true, 0x93ecff],
    ['espreita_eclipse', 'inquisidor_eclipse_elite', 'Espreita do Eclipse', 58, 3650, false, 0xc187fc],
    ['sol_negro', 'arquiteto_eclipse', 'Soberano do Sol Negro', 60, 10200, true, 0xff77a6],
  ]) {
    const m = MONSTROS[base];
    const xpCalc = raid
      ? Math.round(m.xp * (m.chefe ? 1.5 : 2.2))
      : Math.round(m.xp * (m.chefe ? 0.78 : m.minichefe ? 0.88 : 1.25));
    MONSTROS[id] = clonarMonstro(m, {
      nome, nivel, vida, raid, minPartyRaid: 3, chefe: raid, minichefe: !raid,
      campo: true, tint, baseTipo: m.baseTipo || base, escala: raid ? 1.36 : 1.18,
      focoDrop: null, xp: xpCalc,
    });
    MOEDAS_MONSTRO[id] = [nivel * 4, nivel * 7];
  }

  // ---------- Progressão ----------

  // XP para sair de cada nível, do 1 ao 59. Regra do Felipe: fácil até o 20, médio até o 45 e difícil daí em diante. Como nos jogos grandes,
  // o aumento em porcentagem sobre o nível anterior só diminui, sem voltar a subir: 70% no Nv 2, 16% no 20, 13% no 35 e sempre 12% do 46 ao 59.
  // Os pontos do 20, do 45 e do 59 são os combinados em 25/12/2026; o resto liga um ao outro por igual. No total, cerca de 56 horas só caçando.
  // Mudou o XP de um monstro comum ou entrou um novo? Confira o total em tools/testar-jogo.cjs.
  const XP_NIVEL = [
    90, 153, 225, 306, 396, 506, 645, 810, 1000, 1218, 1465, 1748, 2077, 2460, 2905, 3420, 4015, 4695, 5475, 6390,
    7330, 8400, 9610, 11000, 12570, 14360, 16390, 18690, 21300, 24250, 27580, 31350, 35610, 40420, 45830, 51930, 58790, 66500, 75160, 84890,
    95790, 108000, 121700, 137000, 154080, 172600, 193300, 216500, 242500, 271650, 304250, 340800, 381750, 427550, 478900, 536450, 600850, 673000, 753825,
  ];
  // Os prêmios que são parte da barra (missões do dia, chefões do mundo) contam por esta; a missão do dia usa a menor das duas.
  const XP_BASE = [
    100, 170, 250, 340, 440, 560, 720, 900, 1110, 1350, 1620, 1930, 2290, 2710, 3200, 3780, 4460, 5250, 6100, 7100,
    8150, 9300, 10600, 12000, 13650, 15550, 17800, 20450, 23600, 27400, 31900, 37150, 43200, 50100, 57800, 66300, 75400, 85300, 95800, 106800,
    118300, 130400, 143100, 156600, 171200, 187100, 204500, 224500, 247000, 272500, 301000, 333500, 369000, 408500, 451500, 498000, 547500, 600500, 655500,
  ];
  // Barra que valeu até 25/12/2026. Quem tem XP guardado nela ou na XP_BASE passa para a de hoje com a mesma porcentagem, na primeira vez que entra.
  const XP_ANTES = [100, 240, 385, 535, 705, 930, 1210, 1545, 1930, 2370, 2890, 3520, 4280, 5200, 6270, 7500, 8760, 10060, 11410, 12910, 14610, 16460, 18460, 20610, 22960, 25510, 28260, 31260, 34510, 38060, 41910, 46110, 50660, 55660, 61060, 66960, 73360, 80360, 87960, 96260, 105360, 115260, 126060, 137860, 150760, 164760, 180060, 196760, 214960, 234860, 256360, 279860, 305860, 333860, 364860, 398360, 435360, 475360, 519360];
  function trocarBarra(p) {
    const est = p.estado_servidor;
    if (!est) return { xp: p.xp || 0, est: { barra: 3 } };
    if (est.barra === 3) return { xp: p.xp || 0, est };
    const de = est.barra === 2 ? XP_BASE : XP_ANTES;
    const n = Math.min(p.nivel || 1, NIVEL_MAX), xp = n >= NIVEL_MAX ? 0 : Math.floor(Math.min((p.xp || 0) / de[n - 1], 0.99) * XP_NIVEL[n - 1]);
    return { xp, est: { ...est, barra: 3 } };
  }
  const xpBase = (nivel) => XP_BASE[Math.max(1, Math.min(59, Math.floor(Number(nivel) || 1))) - 1];
  function xpParaSubir(nivel) {
    const n = Math.max(1, Math.floor(Number(nivel) || 1));
    return XP_NIVEL[Math.min(n, XP_NIVEL.length) - 1];
  }

  // XP diminui muito ao farmar conteúdo muito abaixo do nível do personagem.
  // Conteúdo acima do nível paga uma pequena bonificação, sem permitir lvl-up explosivo.
  function xpMonstro(p, monstro) {
    if (!monstro) return 0;
    const nivelPlayer = Math.max(1, Number(p?.nivel) || 1);
    const nivelMonstro = Math.max(1, Number(monstro.nivel) || 1);
    const diferenca = nivelMonstro - nivelPlayer;
    let fator;
    if (diferenca > 8) fator = Math.max(.12,1.25-(diferenca-8)*.1);
    else if (diferenca >= 0) fator = 1 + Math.min(0.25, diferenca * 0.035);
    else fator = Math.max(0.10, 1 + diferenca * 0.055);
    if (monstro.raid) fator *= 1.35;
    if (monstro.variante) fator *= 1.50;
    return Math.max(1, Math.round((Number(monstro.xp) || 1) * fator * 0.75));
  }

  // Em grupo, com até 5 níveis de diferença, todos recebem o mesmo XP (o do nível médio). Acima disso cada um ganha
  // pelo próprio nível, e uma luta alta demais paga no máximo o que daria um monstro comum 5 níveis acima do jogador.
  const GRUPO_DIF = 5;
  // Golpe avisado de cada chefe: marca o chão numa vez e estoura na seguinte. "mult" compensa dar para escapar; "golpe" reforça a pancada comum de quem ficou fácil demais.
  const AVISOS = {
    senhor_brasa: { forma: 'circulo', raio: 1, furia: 2 },
    arauto: { forma: 'leque', raio: 0.5, furia: 0.8, mult: 1.5 },
    senhora_mare: { forma: 'onda', raio: 1, furia: 1.6, mult: 2.86, golpe: 1.8, ataca: true },
    arconte_solar: { forma: 'coroa', raio: 2, furia: 3, mult: 2.73, golpe: 2.08, ataca: true },
    lorde_crepusculo: { forma: 'chuva', raio: 0.4, furia: 0.6, mult: 3, golpe: 2.3, ataca: true },
    mae_prisma: { forma: 'estrela', raio: 2, furia: 2, mult: 2.21, golpe: 1.8, efeito: 'prisma', ataca: true },
    inquisidor_cinza: { forma: 'estrela', raio: 3, furia: 5, mult: 2.28, golpe: 1.88, ataca: true },
    cacador_cinzento_elite: { forma: 'onda', raio: 0.9, furia: 1.3, mult: 1.83, golpe: 1.3, ataca: true },
    cinzento_devorador: { forma: 'perto', raio: 2, furia: 3, mult: 2.21, golpe: 1.9, ataca: true },
    vigia_nucleo: { forma: 'leque', raio: 0.7, furia: 1.05, mult: 2.52, golpe: 2, ataca: true },
    leviata_celeste: { forma: 'onda', raio: 1.3, furia: 2, mult: 2.08, golpe: 2, ataca: true },
    soberano_obsidiana: { forma: 'estrela', noChefe: true, raio: 7, furia: 10, mult: 2.86, golpe: 1.25, corpo: 0.8, ataca: true },
    matriarca_nevoa: { forma: 'vortice', raio: 3, furia: 1, mult: 2.73, golpe: 1.75, corpo: 0.8, ataca: true },
    inquisidor_eclipse_elite: { forma: 'chuva', raio: 0.5, furia: 0.7, mult: 2.07, golpe: 1.8, efeito: 'eclipse', ataca: true },
    arquiteto_eclipse: { forma: 'faixas', raio: 4, furia: 5, mult: 1.84, golpe: 1.44, corpo: 0.85, efeito: 'eclipse', ataca: true },
    sol_negro: { forma: 'coroa', raio: 2, furia: 3, mult: 1.95, golpe: 1.8, efeito: 'eclipse', ataca: true },
  };
  const SAIR_CUSTO = 2, ESCUDO_SEM_DANO = 0.04, ESCUDO_SEM_DANO_RAID = 0.03; // chefes com `ataca` (Nv 16 em diante)
  for (const [tipo, { mult = 1, golpe = 1, corpo = 1, ...avisado }] of Object.entries(AVISOS)) {
    const esp = MONSTROS[tipo].especial;
    MONSTROS[tipo].especial = { ...esp, avisado, dano: esp.dano.map((v) => Math.round(v * mult)) };
    if (avisado.ataca) MONSTROS[tipo].especial.alcance = [1, esp.alcance[1]]; // colar no chefe não impede o golpe
    if (corpo !== 1) MONSTROS[tipo].vida = Math.round(MONSTROS[tipo].vida * corpo); // luta mais curta e mais intensa
    if (golpe !== 1) { const a = MONSTROS[tipo].ataque; MONSTROS[tipo].ataque = { ...a, dano: a.dano.map((v) => Math.round(v * golpe)) }; }
  }
  // Monstros comuns e minichefes, do Nv 16 em diante, também marcam o chão e continuam atacando: quem lê o chão sai ileso, quem só bate paga caro.
  // O Tecelão Sombrio fica de fora: ele já troca de lugar com o alvo. Abaixo do Nv 16 nada muda.
  const AVISOS_COMUNS = {
    falcao_solar: ['estrela', 2], sentinela: ['leque', 0.5], cavaleiro_solar: ['onda', 0.9], guardiao_sol: ['coroa', 2], grifo_dourado: ['circulo', 1],
    sombra: ['estrela', 2], cogumelo_esporo: ['circulo', 1], aranha: ['estrela', 2], viuva_eclipse: ['perto', 2], hidra_esporos: ['leque', 0.6],
    coruja_penumbra: ['chuva', 0.25], sapo_devorador: ['onda', 0.8], gargula_prisma: ['circulo', 1], carneiro_cristal: ['onda', 0.8], tita_cristal: ['perto', 2],
    escorpiao_quartzo: ['onda', 0.6], quimera_cores: ['leque', 0.6], cacador_cinzento: ['estrela', 2], andarilho_vidro: ['estrela', 3], monge_vazio: ['coroa', 2],
    gargula_prisma_elite: ['circulo', 2], lince_neve: ['onda', 0.8], tita_cristal_elite: ['perto', 2], gigante_nevasca: ['perto', 2], carpideira_gelo: ['chuva', 0.3],
    mamute_ancestral: ['onda', 1], cavaleiro_congelado: ['leque', 0.5], arauto_astral: ['estrela', 3], colosso_prisma: ['perto', 2], serpente_astral: ['onda', 0.9],
    errante_astral: ['coroa', 2], quimera_astral: ['leque', 0.6], espectro_eclipse: ['chuva', 0.3], sentinela_astral_elite: ['leque', 0.7], executor_cinza: ['onda', 0.9],
    ceifador_vazio: ['leque', 0.7], quimera_abissal_elite: ['circulo', 2], draco_crepusculo: ['leque', 0.6], espreita_eclipse: ['chuva', 0.4], serafim_caido: ['coroa', 2],
  };
  const FORCA_AVISO = { ate29: 1.8, ate44: 2, depois: 2.2, mini: 1.15 }, FORCA_GOLPE = { ate19: 1, ate29: 1.12, depois: 1.2 };
  for (const [tipo, [forma, raio]] of Object.entries(AVISOS_COMUNS)) {
    const m = MONSTROS[tipo], esp = m.especial;
    const mult = (m.nivel < 30 ? FORCA_AVISO.ate29 : m.nivel < 45 ? FORCA_AVISO.ate44 : FORCA_AVISO.depois) * (m.minichefe ? FORCA_AVISO.mini : 1);
    m.especial = { ...esp, alcance: [1, esp.alcance[1]], avisado: { forma, raio, comum: true }, dano: esp.dano.map((v) => Math.round(v * mult)) };
    if (m.minichefe) continue;
    const golpe = m.nivel < 20 ? FORCA_GOLPE.ate19 : m.nivel < 30 ? FORCA_GOLPE.ate29 : FORCA_GOLPE.depois;
    m.ataque = { ...m.ataque, dano: m.ataque.dano.map((v) => Math.round(v * golpe)) };
  }
  const xpComum = (nivel) => Math.max(1, ...Object.values(MONSTROS).filter((m) => !m.chefe && !m.raid && !m.minichefe && !m.variante && m.nivel <= nivel).map((m) => m.xp));
  // XP de um monstro comum em qualquer nível, inclusive nos que não têm monstro próprio (fica no meio do caminho entre os vizinhos)
  let degrausXp = null;
  function xpDoNivel(nivel) {
    if (!degrausXp) {
      const por = {};
      for (const m of Object.values(MONSTROS)) if (!m.chefe && !m.raid && !m.minichefe && !m.variante && !m.mundial) por[m.nivel] = Math.max(por[m.nivel] || 0, m.xp);
      degrausXp = Object.entries(por).map(([n, xp]) => [Number(n), xp]).sort((a, b) => a[0] - b[0]);
    }
    const i = degrausXp.findIndex(([n]) => n >= nivel);
    if (i < 0) return degrausXp.at(-1)[1];
    const [n2, x2] = degrausXp[i], [n1, x1] = degrausXp[Math.max(0, i - 1)];
    return n2 === n1 ? x2 : x1 + (x2 - x1) * (nivel - n1) / (n2 - n1);
  }
  // Dungeon: dentro da faixa escolhida, o monstro vale pelo nível de quem luta, e quase nada pelo dele. Sem isso a faixa pagava demais
  // quando abria (Nv 20, 30, 40, 50) e quase nada quando acabava. Assim ela rende perto de 25% mais que o mapa, em qualquer nível da faixa
  // (medido em luta simulada). O bicho mais forte ainda vale um pouco mais, porque a luta demora mais. Fora da faixa vale a regra comum.
  const DUNGEON_XP = 0.92, DUNGEON_DIF = 0.025;
  function monstroDaFaixa(p, monstro, niveis, faixaTier) {
    const fx = typeof FAIXAS_DUNGEON !== 'undefined' && FAIXAS_DUNGEON[faixaTier];
    if (!fx || monstro.raid || monstro.mundial) return null;
    const junto = Array.isArray(niveis) && niveis.length > 1 && Math.max(...niveis) - Math.min(...niveis) <= GRUPO_DIF;
    const nivel = junto ? Math.round(niveis.reduce((s, n) => s + n, 0) / niveis.length) : Math.max(1, Number(p?.nivel) || 1);
    const teto = FAIXAS_DUNGEON[Number(faixaTier) + 1] ? FAIXAS_DUNGEON[Number(faixaTier) + 1].min - 1 : NIVEL_MAX;
    if (nivel < fx.min || nivel > teto) return null;
    const dif = Math.max(0.75, Math.min(1.15, 1 + (monstro.nivel - nivel) * DUNGEON_DIF));
    return { nivel, monstro: { ...monstro, nivel, xp: xpDoNivel(nivel) * monstro.xp / xpDoNivel(monstro.nivel) * DUNGEON_XP * dif } };
  }
  function xpMonstroGrupo(p, monstro, niveis, faixaTier = 0) {
    const daFaixa = faixaTier && monstro ? monstroDaFaixa(p, monstro, niveis, faixaTier) : null;
    if (daFaixa) return xpMonstro({ nivel: daFaixa.nivel }, daFaixa.monstro);
    if (monstro?.mundial) {
      const faixa = faixaDoChefao(p, monstro, niveis), teto = (Number(p?.nivel) || 1) + GRUPO_DIF;
      if (faixa === 'carona') return xpMonstro(p, { nivel: teto, xp: xpComum(teto) });
      return Math.round(Math.min(xpMonstro(p, monstro), xpBase(p?.nivel) * CHEFAO_XP_MAX) * (faixa === 'veterano' ? CHEFAO_FRACO : 1));
    }
    if (!Array.isArray(niveis) || niveis.length < 2 || !monstro) return xpMonstro(p, monstro);
    if (Math.max(...niveis) - Math.min(...niveis) <= GRUPO_DIF) return xpMonstro({ nivel: Math.round(niveis.reduce((s, n) => s + n, 0) / niveis.length) }, monstro);
    const xp = xpMonstro(p, monstro), alto = (Number(p?.nivel) || 1) + GRUPO_DIF;
    return monstro.nivel > alto ? Math.min(xp, xpMonstro(p, { nivel: alto, xp: xpComum(alto) })) : xp;
  }

  // Preenche campos que podem faltar (personagens antigos ou SQL ainda não rodado)
  function normalizar(p) {
    const matizes = {};
    let devolver = 0;
    for (const [k, v] of Object.entries(p.matizes || {})) { if (MATIZES.includes(k)) matizes[k] = v; else devolver += v || 0; }
    // Devolve os pontos dos elementos que a subclasse fechou.
    // Após salvar, uma nova normalização encontra apenas as cores permitidas.
    const alocadas = Object.entries(matizes).filter(([,n]) => n > 0).sort((a,b) => b[1]-a[1]);
    for (const [cor, valor] of alocadas.filter(([c]) => !coresPermitidas(p).includes(c))) {
      devolver += Number(valor);
      delete matizes[cor];
    }
    const inventario = { materiais: {}, itens: [], moedas: 0, pocoes: 0, ...(p.inventario || {}) };
    const equipados = { ...(p.equipados || {}) };
    // compatibilidade: anelCobre antigo ficava no slot amuleto; migra para anel
    for (const it of inventario.itens) {
      // Peças do catálogo já neutras ganham o encaixe sem rerrolar os atributos.
      if (!it.generalista && (it.codigo||it.receita||it.reliquia) && !it.atributos?.matiz) it.generalista=true;
      if (it.receita === 'anelCobre' && it.slot === 'amuleto') it.slot = 'anel';
      // Peça de oficina feita antes do reajuste: desce para o máximo atual da receita (runa e melhoria continuam).
      const rec = it.receita && RECEITAS[it.receita];
      if (rec && rec.atributos && it.atributos) for (const [k, [, teto]] of Object.entries(rec.atributos)) {
        const base = (it.baseEngaste || it.atributos)[k], sobra = base - teto;
        if (!(sobra > 0)) continue;
        if (it.baseEngaste) it.baseEngaste[k] = teto;
        it.atributos[k] = Math.round((it.atributos[k] - sobra) * 10000) / 10000;
      }
    }
    if (equipados.amuleto && !equipados.anel) {
      const it = inventario.itens.find((i) => i.id === equipados.amuleto);
      if (it && it.slot === 'anel') { equipados.anel = equipados.amuleto; delete equipados.amuleto; }
    }
    // Remove automaticamente itens equipados incompatíveis com os limites da classe (mantém na mochila)
    if (p.classe && PROFICIENCIA_CLASSE[p.classe]) {
      for (const [slot, id] of Object.entries(equipados)) {
        const it = inventario.itens.find((i) => i.id === id);
        const destino = slot === 'anel2' ? 'anel' : (slot === 'secundaria' && p.classe === 'lamina' && it && tipoEquipDe(it) === 'adagas' ? 'arma' : slot);
        if (!it || it.slot !== destino || motivoBloqueioEquip(p, it)) delete equipados[slot];
      }
    }
    const barra = trocarBarra(p);
    return {
      ...p,
      nivel: p.nivel || 1,
      xp: barra.xp,
      pontos_livres: (p.pontos_livres ?? 0) + devolver,
      matizes,
      inventario,
      equipados,
      estado_servidor: barra.est,
      profissoes: {
        minerador: { nivel: 1, xp: 0 }, ferreiro: { nivel: 1, xp: 0 },
        escultor: { nivel: 1, xp: 0 }, alfaiate: { nivel: 1, xp: 0 },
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
  // Alisa os saltos entre um nível e o seguinte: nos comuns, do Nv 26 ao 31 o golpe quase dobrava e no 33 a vida pulava;
  // nos minichefes, os do Nv 36, 44 e 55 eram mais duros que os vizinhos de cima. [nível, golpe, especial, vida]; entre dois níveis vale o meio do caminho.
  const COMUM_LISO = [[19, 1, 1, 1], [20, 1.05, 1.07, 1], [23, 1.08, 1.2, 1], [25, 1.02, 1.12, 1], [29, 1, 1.05, 1], [31, 0.88, 0.78, 0.9], [33, 0.86, 0.8, 0.75], [35, 0.9, 0.88, 1],
    [38, 0.88, 0.87, 1], [40, 1, 1.05, 1], [43, 1.04, 1.04, 1], [45, 1, 0.95, 1], [49, 1.05, 1.02, 1], [51, 1.04, 0.96, 1], [53, 1.08, 1.06, 1], [54, 1, 1, 1]];
  const MINI_LISO = [[15, 1, 1, 1], [20, 1.1, 1.05, 1], [27, 1, 1, 1], [36, 1, 1, 1], [42, 1.05, 1.02, 1], [44, 0.86, 0.86, 0.88], [53, 1.12, 1.06, 1], [55, 0.86, 0.84, 0.92], [58, 0.92, 0.9, 0.95], [60, 1, 1, 1]];
  const alisar = (tabela, nivel, col) => {
    const i = tabela.findIndex((l) => l[0] >= nivel);
    if (i < 1) return 1; // antes do primeiro ou depois do último
    const a = tabela[i - 1], b = tabela[i];
    return a[col] + (b[col] - a[col]) * (nivel - a[0]) / (b[0] - a[0]);
  };
  // Escalada única de dificuldade dos monstros (sem duplicar referências de ataque/especial)
  for (const [idM, m] of Object.entries(MONSTROS)) {
    if (m._escalado) continue;
    m._escalado = true;
    const chefeOuMini = !!(m.chefe || m.minichefe);
    const fVidaBase = idM === 'desbotado' ? 1.10 : m.raid ? 1.24 : chefeOuMini ? 1.22 : 1.16;
    const fVida = m.raid ? fVidaBase * 2.40
      : m.chefe ? fVidaBase * (m.nivel >= 40 ? 2.20 : 1.45)
      : m.minichefe ? (m.nivel >= 35 ? fVidaBase * 0.90 : fVidaBase)
      : (m.nivel >= 35 ? fVidaBase * 0.68 : fVidaBase);
    const fDanoBase = idM === 'desbotado' ? 1.15 : m.raid ? 1.38 : chefeOuMini ? 1.36 : 1.28;
    const multNivelDano = m.nivel >= 45 ? ((m.chefe || m.raid) ? 1.45 : 1.35)
      : m.nivel >= 30 ? ((m.chefe || m.raid) ? 1.35 : 1.25)
      : m.nivel >= 15 ? 1.15 : 1;
    const fDano = fDanoBase * multNivelDano;
    if (m.raid && (!m.furia || m.furia < 0.35)) m.furia = 0.35;
    else if (m.chefe && (!m.furia || m.furia < 0.25)) m.furia = 0.25;
    const liso = (col) => (m.chefe || m.raid ? 1 : alisar(m.minichefe ? MINI_LISO : COMUM_LISO, m.nivel, col));
    m.vida = Math.round(m.vida * fVida * liso(3));
    const sobe = Math.max(0, Math.min(1, (m.nivel - 10) / 30)), grande = m.chefe || m.raid, fDano2 = 1 + ((m.raid ? RAID_DANO_ : grande ? CHEFE_DANO : m.minichefe ? MINI_DANO : COMUM_DANO) - 1) * sobe;
    if ((grande || m.minichefe) && m.especial) { const e = m.especial, f = 1 - (1 - CHEFE_CURA_) * sobe; for (const k of ['escudoSi', 'curaSi']) if (e[k]) e[k] = Math.round(e[k] * f); if (e.regen) e.regen = { ...e.regen, valor: Math.round(e.regen.valor * f) }; } for (const g of [m.ataque, m.especial]) if (g && g.dano) g.dano = g.dano.map((v) => Math.round(v * fDano2));
    if (m.nivel >= 5 && m.energia < 11) m.energia += 1;
    if (m.ataque && m.ataque.dano) m.ataque.dano = m.ataque.dano.map((v) => Math.round(v * fDano * liso(1)));
    if (m.especial && m.especial.dano) m.especial.dano = m.especial.dano.map((v) => Math.round(v * fDano * liso(2)));
    // Identidade temática de resistências/imunidades por arquétipo (nunca igual para todos)
    if (/(golem|tita|colosso|obsidiana|vigia|guardiao_cinza|gargula)/.test(idM)) { m.resCrit = Math.max(m.resCrit || 0, 0.22); m.imuneSangue = true; }
    if (/(espectro|nevoa|crepusculo|arauto|sombra|devorador|viuva)/.test(idM)) { m.imuneVeneno = true; }
    if (/(brasa|magma|sol_negro|fornalha|obsidiana)/.test(idM)) { m.imuneFogo = true; }
    if (/(leviata_celeste|leviata_geada|grifo)/.test(idM)) { m.imunePreso = true; }
    if (idM === 'mae_prisma') { m.resCrit = 0.18; m.tenacidade = true; }
    else if (idM === 'devorador_cinzento') { m.resCrit = 0.12; m.tenacidade = true; }
    else if (idM === 'leviata_celeste') { m.resCrit = 0.15; m.tenacidade = true; }
    else if (idM === 'soberano_sol_negro') { m.resCrit = 0.25; m.tenacidade = true; }
  }

  // ---------- Povo das dungeons (POVOS, em mapa.js) ----------
  // "cao_brasa_n20" = desenho, cor, fraquezas e materiais do Cão de brasa com a força do monstro comum (ou minichefe, ou chefe) Nv 20.
  // Assim cada dungeon mantém o próprio povo em todas as faixas e nenhum bicho foge da curva do nível dele.
  {
    const vezes = (v, f) => v && v.map((n) => Math.round(n * f));
    const molde = (tipo, nivel, vida, dano) => {
      const m = MONSTROS[tipo];
      return { chave: tipo, ouro: vezes(MOEDAS_MONSTRO[tipo], vida), m: { ...m, nivel, vida: Math.round(m.vida * vida), xp: Math.round(m.xp * vida), campo: undefined,
        ataque: { ...m.ataque, dano: vezes(m.ataque.dano, dano) }, especial: { ...m.especial, dano: vezes(m.especial.dano, dano), escudoSi: m.especial.escudoSi && Math.round(m.especial.escudoSi * vida) } } };
    };
    // Vigia do Núcleo (Nv 50): era mais difícil que o chefe do Nv 60. Medido em luta simulada, volta para perto dos vizinhos.
    { const v = MONSTROS.vigia_nucleo; v.vida = Math.round(v.vida * 0.85); v.ataque.dano = vezes(v.ataque.dano, 0.8); v.especial.dano = vezes(v.especial.dano, 0.8); }
    // níveis em que o mundo não tinha minichefe ou chefe: Nv 8, 10, 36 e 39; o Nv 56 da casa bate um pouco menos porque o golpe marcado cobre mais chão
    const MOLDES = { mini: { 8: molde('guardiao_cinza', 8, 0.84, 0.88), 36: molde('andarilho_vidro', 36, 0.64, 0.68) }, chefe: { 10: molde('arauto', 10, 0.78, 0.85), 39: molde('inquisidor_cinza', 39, 0.7, 0.82), 56: molde('soberano_obsidiana', 56, 1, 0.88) } };
    const naturais = Object.entries(MONSTROS).filter(([, m]) => !m.raid);
    const classe = (m) => m.chefe ? 'chefe' : m.minichefe ? 'mini' : 'comum';
    const TITULO = ['Menor', 'Feroz', 'Selvagem', 'Ancestral', 'Imortal', 'Celeste'], COR = [0xe6e2da, 0xffffff, 0xffe2c4, 0xd2e4ff, 0xffcaca, 0xffeaa6];
    // as regiões abertas também usam bichos da casa em outro nível ("cantos", em mapa.js)
    const campo = typeof ZONAS === 'undefined' ? [] : Object.values(ZONAS).flatMap((z) => Object.values(z.monstros?.cantos || {})).join(' ').split(' ').filter((t) => t.includes('@'));
    const doCampo = [0, 1, 2, 3, 4, 5].map((f) => campo.filter((a) => Math.min(5, Math.floor(a.split('@')[1] / 10)) === f));
    if (typeof POVOS !== 'undefined') for (const faixas of [...Object.values(POVOS), doCampo]) faixas.forEach((linha, f) => {
      for (const alvo of (linha || []).join(' ').split(' ').filter((t) => t.includes('@'))) {
        const [base, n] = alvo.split('@'), nivel = Number(n), b = MONSTROS[base], cl = classe(b), id = `${base}_n${nivel}`;
        if (MONSTROS[id]) continue;
        const iguais = naturais.filter(([, m]) => m.nivel === nivel && classe(m) === cl && !m.variante).concat(naturais.filter(([, m]) => m.nivel === nivel && classe(m) === cl && m.variante));
        const k = MOLDES[cl]?.[nivel] || (([chave, m]) => ({ chave, m, ouro: MOEDAS_MONSTRO[chave] }))(iguais.find(([, m]) => m.ia === b.ia) || iguais[0]);
        const { resCrit, tenacidade, imuneFogo, imuneSangue, imuneVeneno, imunePreso, furia, raid, minPartyRaid, tint, escala, focoDrop, variante, campo, ...forca } = k.m;
        const jeito = Object.fromEntries(['resCrit', 'tenacidade', 'imuneFogo', 'imuneSangue', 'imuneVeneno', 'imunePreso'].filter((c) => b[c] != null).map((c) => [c, b[c]]));
        MONSTROS[id] = { ...forca, ...jeito, ...(furia ? { furia } : {}), nome: b.nome + ' ' + TITULO[f || (nivel > b.nivel ? 1 : 0)], cor: b.cor, res: { ...b.res }, chefe: b.chefe, minichefe: b.minichefe,
          baseTipo: base, conta: nivel >= b.nivel ? base : null, molde: k.chave, tint: COR[f], cresce: 1 + f * 0.04,
          ataque: { ...k.m.ataque, nome: b.ataque.nome }, especial: k.m.especial && { ...k.m.especial, nome: b.especial?.nome || k.m.especial.nome,
            // cada chefe continua marcando o chão do jeito dele: círculo, leque, onda, coroa, chuva...
            ...(cl === 'chefe' && b.especial?.avisado ? { avisado: { ...k.m.especial.avisado, forma: b.especial.avisado.forma, raio: b.especial.avisado.raio, furia: b.especial.avisado.furia } } : {}) } };
        MOEDAS_MONSTRO[id] = k.ouro;
      }
    });
  }

  // Raids em que um grupo de 4 do nível delas, sem refino, quase nunca vencia: batem um pouco menos (força, vida). Medido em luta simulada.
  for (const [id, forca, vida] of [['cinzento_devorador', 0.82, 1], ['leviata_celeste', 0.82, 0.92], ['sol_negro', 0.83, 0.97]]) {
    const m = MONSTROS[id]; m.vida = Math.round(m.vida * vida);
    for (const g of [m.ataque, m.especial]) g.dano = g.dano.map((v) => Math.round(v * forca));
  }
  // ---------- Chefões de raid (os gigantes que aparecem no mundo em duplas) ----------
  const IRA_TURNO = 15, IRA_PASSO = 0.2;
  // Golpe mortal: de tempos em tempos o chefão anuncia um golpe que mata quem não cumprir a tarefa. Escudo e congelamento não seguram.
  // dano: o grupo precisa feri-lo (parte da vida dele por jogador vivo) · ilhas: terminar a vez numa casa segura · vida: estar com vida alta
  // cada: todo jogador precisa feri-lo com as próprias mãos. "rodadas" é o tempo para cumprir.
  // longe: terminar a vez a tantas casas dele · junto: encostado num aliado · separados: longe de todo aliado. Quem luta sozinho usa o chefão como medida.
  const MORTAIS = {
    chefao_solaria: { nome: 'Sol do Meio-Dia', tipo: 'dano', rodadas: 2, parte: 0.02 },
    chefao_mare: { nome: 'Maré Derradeira', tipo: 'ilhas', rodadas: 1 },
    chefao_vesperia: { nome: 'Colheita de Almas', tipo: 'vida', rodadas: 2, parte: 0.7 },
    chefao_brasa: { nome: 'Julgamento da Fornalha', tipo: 'cada', rodadas: 2, parte: 0.012 },
    chefao_serra: { nome: 'Desabamento', tipo: 'longe', rodadas: 1, casas: 4 },
    chefao_picos: { nome: 'Silêncio Absoluto', tipo: 'junto', rodadas: 2, casas: 1 },
    chefao_planalto: { nome: 'Queda das Estrelas', tipo: 'separados', rodadas: 2, casas: 3 },
    chefao_fronteira: { nome: 'Noite Eterna', tipo: 'dano', rodadas: 2, parte: 0.018 },
  };
  const MORTAL_COMECA = 4, MORTAL_INTERVALO = 4;
  // Números finais, já calibrados para 4 jogadores do nível dele: a vida e o dano não mudam com o tamanho do grupo,
  // então quem vai sozinho enfrenta o chefão inteiro. "mundial" é o que separa estes das raids de campo.
  for (const [id, m] of Object.entries({
    chefao_solaria: { nome: 'Zenkar, o Escaravelho do Sol', nivel: 30, vida: 17500, cor: 'aureo', res: { violeta: -0.35, anil: -0.15, aureo: 0.35 }, dano: [120, 160], golpe: [240, 320],
      ataque: { nome: 'Pinças douradas', custo: 3, alcance: [1, 2] },
      especial: { nome: 'Rolar do Sol', custo: 4, alcance: [1, 7], avisado: { forma: 'onda', raio: 1.3, furia: 2, ataca: true }, brasas: 2, empurrar: 1, recarga: 2 } },
    chefao_mare: { nome: 'Thalgor, o Terror da Maré Funda', nivel: 40, vida: 19500, cor: 'anil', res: { rubro: -0.35, violeta: -0.15, anil: 0.35 }, dano: [180, 240], golpe: [360, 480],
      ataque: { nome: 'Chicote de tentáculo', custo: 3, alcance: [1, 4] },
      especial: { nome: 'Redemoinho abissal', custo: 4, alcance: [1, 7], avisado: { forma: 'vortice', raio: 2, furia: 1, ataca: true }, puxar: 2, lentidao: 3, recarga: 2 } },
    chefao_vesperia: { nome: 'Vorgath, o Dragão de Ossos', nivel: 50, vida: 34000, cor: 'violeta', res: { aureo: -0.35, rubro: -0.15, violeta: 0.35 }, dano: [245, 326], golpe: [490, 653],
      ataque: { nome: 'Mordida do além', custo: 3, alcance: [1, 2] },
      especial: { nome: 'Sopro das almas', custo: 4, alcance: [1, 7], avisado: { forma: 'leque', raio: 0.7, furia: 1, ataca: true }, corrosao: 1, curaPct: 0.25, recarga: 2 } },
    chefao_brasa: { nome: 'Ignaroth, o Titã da Fornalha', nivel: 60, vida: 44000, cor: 'rubro', res: { anil: -0.35, aureo: -0.15, rubro: 0.35 }, dano: [225, 300], golpe: [450, 600],
      ataque: { nome: 'Punho de magma', custo: 3, alcance: [1, 2] },
      especial: { nome: 'Queda do vulcão', custo: 4, alcance: [1, 7], avisado: { forma: 'circulo', raio: 1, furia: 2, ataca: true }, chamasAlvo: { turnos: 2, raio: 1 }, recarga: 2 } },
    // os outros quatro: um para cada nível, em outra região, para dar escolha
    chefao_serra: { nome: 'Rubrak, a Montanha Viva', nivel: 30, vida: 17500, cor: 'rubro', res: { anil: -0.35, aureo: -0.15, rubro: 0.35 }, dano: [120, 160], golpe: [240, 320],
      ataque: { nome: 'Bico de rocha', custo: 3, alcance: [1, 2] },
      especial: { nome: 'Pisada de rubi', custo: 4, alcance: [1, 7], avisado: { forma: 'estrela', noChefe: true, raio: 5, furia: 7, ataca: true }, lentidao: 2, recarga: 2 } },
    chefao_picos: { nome: 'Hrimvar, o Louva-a-Deus do Gelo', nivel: 40, vida: 19500, cor: 'violeta', res: { aureo: -0.35, rubro: -0.15, violeta: 0.35 }, dano: [180, 240], golpe: [360, 480],
      ataque: { nome: 'Foice de gelo', custo: 3, alcance: [1, 3] },
      especial: { nome: 'Mil cortes brancos', custo: 4, alcance: [1, 7], avisado: { forma: 'faixas', raio: 3, furia: 4, ataca: true, efeito: 'gelo' }, sangramento: { dano: 45, turnos: 2 }, recarga: 2 } },
    chefao_planalto: { nome: 'Astreon, o Cervo das Estrelas', nivel: 50, vida: 34000, cor: 'aureo', res: { violeta: -0.35, anil: -0.15, aureo: 0.35 }, dano: [245, 326], golpe: [490, 653],
      ataque: { nome: 'Galhada astral', custo: 3, alcance: [1, 2] },
      especial: { nome: 'Chuva de cometas', custo: 4, alcance: [1, 7], avisado: { forma: 'chuva', raio: 0.45, furia: 0.65, ataca: true, efeito: 'prisma' }, cegar: 2, recarga: 2 } },
    chefao_fronteira: { nome: 'Lunara, a Medusa do Eclipse', nivel: 60, vida: 44000, cor: 'anil', res: { rubro: -0.35, violeta: -0.15, anil: 0.35 }, dano: [225, 300], golpe: [450, 600],
      ataque: { nome: 'Fio de luar', custo: 3, alcance: [1, 4] },
      especial: { nome: 'Coroa do eclipse', custo: 4, alcance: [1, 7], avisado: { forma: 'coroa', raio: 2, furia: 3, ataca: true, efeito: 'eclipse' }, corrosao: 1, lentidao: 2, recarga: 2 } },
  })) {
    const { dano, golpe, ...resto } = m;
    MONSTROS[id] = { ...resto, energia: 13, chefe: true, raid: true, mundial: true, mortal: MORTAIS[id], minPartyRaid: 1, ia: 'tatico', furia: 0.35, _escalado: true,
      resCrit: 0.18, tenacidade: true, imunePreso: true, xp: Math.round(xpBase(m.nivel) * (m.nivel === 60 ? 0.17 : 0.2)),
      ataque: { ...m.ataque, dano }, especial: { ...m.especial, dano: golpe } };
    MOEDAS_MONSTRO[id] = [m.nivel * 30, m.nivel * 40];
  }

  // Trava contra carona. Quem está mais de 8 níveis abaixo do chefão, ou quase não jogou na luta, leva só o XP de um monstro
  // comum e um troco. Se alguém do grupo passa do chefão em mais de 9 níveis, o prêmio de todos cai para 30%.
  const CHEFAO_ABAIXO = 8, CHEFAO_ACIMA = 9, CHEFAO_FRACO = 0.3, CHEFAO_JOGADAS = 4;
  const CHEFAO_CHEIO_MS = 3.5 * 3600000; // cada chefão volta de 1h20 em 1h20: prêmio cheio em uma a cada três aparições (4 horas), com folga para quem vencer no fim de uma e no começo da outra; as outras vitórias nesse meio-tempo valem 30%
  const CHEFAO_XP_MAX = 0.22; // no máximo 22% da barra do próprio nível, antes do bônus de Party
  function faixaDoChefao(p, mon, niveis, jogadas) {
    const nivel = Number(p?.nivel) || 1, todos = Array.isArray(niveis) && niveis.length ? niveis : [nivel];
    if (nivel < mon.nivel - CHEFAO_ABAIXO || (jogadas != null && jogadas < CHEFAO_JOGADAS)) return 'carona';
    return Math.max(...todos) > mon.nivel + CHEFAO_ACIMA ? 'veterano' : 'cheio';
  }

  // Cosméticos: só aparência, sem atributo nenhum. Mascotes e marcas saem dos chefões de raid; capas vêm de eventos.
  const COSMETICOS = {
    mascote_solaria: { nome: 'Zenkarinho', tipo: 'mascote', chefao: 'chefao_solaria', cor: 'aureo', desc: 'Um filhote de escaravelho que rola um solzinho atrás de você.' },
    aura_solaria: { nome: 'Marca do Meio-Dia', tipo: 'aura', chefao: 'chefao_solaria', cor: 'aureo', desc: 'Um relógio de sol dourado gira no chão aos seus pés.' },
    mascote_mare: { nome: 'Polvilho', tipo: 'mascote', chefao: 'chefao_mare', cor: 'anil', desc: 'Um polvinho que nada no ar ao seu lado.' },
    aura_mare: { nome: 'Marca do Redemoinho', tipo: 'aura', chefao: 'chefao_mare', cor: 'anil', desc: 'Um redemoinho azul roda no chão aos seus pés.' },
    mascote_vesperia: { nome: 'Ossinho', tipo: 'mascote', chefao: 'chefao_vesperia', cor: 'violeta', desc: 'Um dragãozinho de ossos que bate as asas perto de você.' },
    aura_vesperia: { nome: 'Marca das Almas', tipo: 'aura', chefao: 'chefao_vesperia', cor: 'violeta', desc: 'Um selo violeta com almas acesas aos seus pés.' },
    mascote_brasa: { nome: 'Brasinha', tipo: 'mascote', chefao: 'chefao_brasa', cor: 'rubro', desc: 'Um titãzinho de magma que anda atrás de você.' },
    aura_brasa: { nome: 'Marca da Fornalha', tipo: 'aura', chefao: 'chefao_brasa', cor: 'rubro', desc: 'O chão racha em brasa aos seus pés.' },
    mascote_serra: { nome: 'Rubizito', tipo: 'mascote', chefao: 'chefao_serra', cor: 'rubro', desc: 'Um filhote de tartaruga com rubis brotando do casco.' },
    aura_serra: { nome: 'Marca do Rubi', tipo: 'aura', chefao: 'chefao_serra', cor: 'rubro', desc: 'Um anel de rubis lapidados gira no chão aos seus pés.' },
    mascote_picos: { nome: 'Floquinho', tipo: 'mascote', chefao: 'chefao_picos', cor: 'violeta', desc: 'Um louva-a-deus de gelo que anda na ponta das patas.' },
    aura_picos: { nome: 'Marca do Silêncio', tipo: 'aura', chefao: 'chefao_picos', cor: 'violeta', desc: 'Um floco de gelo violeta se abre no chão aos seus pés.' },
    mascote_planalto: { nome: 'Cometinha', tipo: 'mascote', chefao: 'chefao_planalto', cor: 'aureo', desc: 'Um cervinho com estrelas na ponta dos chifres.' },
    aura_planalto: { nome: 'Marca da Constelação', tipo: 'aura', chefao: 'chefao_planalto', cor: 'aureo', desc: 'Estrelas ligadas por linhas de luz aos seus pés.' },
    mascote_fronteira: { nome: 'Luarzinha', tipo: 'mascote', chefao: 'chefao_fronteira', cor: 'anil', desc: 'Uma água-viva de luar que flutua ao seu lado.' },
    aura_fronteira: { nome: 'Marca do Eclipse', tipo: 'aura', chefao: 'chefao_fronteira', cor: 'anil', desc: 'As fases da lua giram no chão aos seus pés.' },
    // capas de aparência cobrem só o desenho da capa equipada; os atributos dela continuam valendo
    // trocadas por gotas de cor (missões do dia e conquistas)
    capa_brasa: { nome: 'Manto da Fornalha', tipo: 'capa', veste: 'capaBrasa', cor: 'rubro', gotas: 40, desc: 'Pano de carvão com labaredas acesas subindo da barra.' },
    capa_mare: { nome: 'Manto da Maré', tipo: 'capa', veste: 'capaMare', cor: 'anil', gotas: 40, desc: 'Azul profundo, com ondas de espuma e fecho de pérola.' },
    capa_solaria: { nome: 'Manto do Meio-Dia', tipo: 'capa', veste: 'capaSolaria', cor: 'aureo', gotas: 40, desc: 'Linho claro com um sol dourado bordado nas costas.' },
    capa_vesperia: { nome: 'Manto do Crepúsculo', tipo: 'capa', veste: 'capaVesperia', cor: 'violeta', gotas: 40, desc: 'Violeta escuro, com lua e estrelas de prata.' },
    capa_torre: { nome: 'Manto do Prisma', tipo: 'capa', veste: 'capaTorre', cor: 'violeta', torre: true, desc: 'As quatro cores do reino em vidro. Só para quem vence o andar 15 da Torre do Prisma.' },
    capa_noel: { nome: 'Capa do Papai Noel', tipo: 'capa', veste: 'capaNoel', cor: 'rubro', desc: 'Vermelha, com gola de pele branca e guizo dourado. Presente do Natal de 2026.' },
  };
  const CHANCE_MASCOTE = 0.04, CHANCE_AURA = 0.06;
  function sortearCosmetico(p, tipo, rnd, fator = 1) {
    const r = rnd(), quer = r < CHANCE_MASCOTE * fator ? 'mascote' : r < (CHANCE_MASCOTE + CHANCE_AURA) * fator ? 'aura' : null;
    if (!quer) return null;
    const tem = p.estado_servidor?.cosmeticos?.tem || [];
    const falta = Object.keys(COSMETICOS).filter((k) => COSMETICOS[k].chefao === tipo && !tem.includes(k));
    return falta.find((k) => COSMETICOS[k].tipo === quer) || falta[0] || null; // já tem este? vem o outro dele
  }
  function usarCosmetico(p, tipo, id) {
    if (!['mascote', 'aura', 'capa'].includes(tipo)) return { erro: 'Cosmético inválido.' };
    const c = p.estado_servidor.cosmeticos ||= { tem: [], usa: {} };
    c.usa ||= {};
    if (!id) delete c.usa[tipo];
    else if (!Object.hasOwn(COSMETICOS, id) || COSMETICOS[id].tipo !== tipo || !(c.tem || []).includes(id)) return { erro: 'Você ainda não tem esse cosmético.' };
    else c.usa[tipo] = id;
    return { usa: c.usa };
  }

  function matizesUsadas(p) {
    // A prévia também respeita o limite antes da normalização.
    const cores = Object.entries(p.matizes || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    return p.classe ? cores.filter(([c]) => coresPermitidas(p).includes(c)) : cores;
  }

  function podeInvestir(p, matiz) {
    if (p.pontos_livres <= 0 || !MATIZES.includes(matiz)) return false;
    return coresPermitidas(p).includes(matiz);
  }

  function investir(p, matiz, qtd = 1) {
    if (!podeInvestir(p, matiz)) return 0;
    const n = Math.max(1, Math.min(p.pontos_livres, Math.floor(Number(qtd) || 1)));
    p.matizes = { ...p.matizes, [matiz]: (p.matizes[matiz] || 0) + n };
    p.pontos_livres -= n;
    return n;
  }

  function custoResetPontos(p) {
    return 20 + Math.max(1, (p && p.nivel) || 1) * 10;
  }

  function redistribuir(p) {
    const total = Object.values(p.matizes || {}).reduce((s, v) => s + v, 0);
    if (total <= 0) return { erro: 'Você ainda não tem pontos distribuídos para resetar.' };
    const custo = custoResetPontos(p);
    const moedas = (p.inventario && p.inventario.moedas) || 0;
    if (moedas < custo) return { erro: `Precisa de ${custo} moedas de ouro para resetar os pontos (você tem ${moedas}).` };
    p.inventario.moedas = moedas - custo;
    p.matizes = {};
    p.pontos_livres += total; // a subclasse fica: os pontos voltam para os 2 elementos dela
    return { custo, devolvidos: total };
  }

  const PONTOS_TELEPORTE = [
    { zona: 'clareira',          nome: 'Clareira Cinzenta',    desc: 'Praça Central · Oficinas e Mercadora',        nivelMin: 1,  cor: '#c8b896' },
    { zona: 'brasaforte',        nome: 'Brasaforte',           desc: 'Cidade Rubra (Nv 5–15) · Fornalha Profunda',  nivelMin: 5,  cor: '#e0503c' },
    { zona: 'marefunda',         nome: 'Maré Funda',           desc: 'Cidade Anil (Nv 10–20) · Santuário Submerso', nivelMin: 10, cor: '#7da6d8' },
    { zona: 'solaria',           nome: 'Solária',              desc: 'Cidade Áurea (Nv 15–25) · Cidadela do Zênite',nivelMin: 15, cor: '#f2dc96' },
    { zona: 'vesperia',          nome: 'Vespéria',             desc: 'Cidade Violeta (Nv 20–35) · Fenda de Vespéria',nivelMin: 20, cor: '#be96e6' },
    { zona: 'serra_prisma',      nome: 'Serra do Prisma',      desc: 'Terras Altas (Nv 25–45) · Variantes Elite',   nivelMin: 25, cor: '#9fd8ff' },
    { zona: 'picos_silencio',    nome: 'Picos do Silêncio',    desc: 'Montanha Gelada (Nv 35–50) · Norte da Serra', nivelMin: 35, cor: '#cfeaff' },
    { zona: 'planalto_astral',   nome: 'Planalto Astral',      desc: 'Expansão (Nv 45–60) · Bastilha e Claustro',   nivelMin: 45, cor: '#7ef0ff' },
    { zona: 'fronteira_eclipse', nome: 'Fronteira do Eclipse', desc: 'Expansão (Nv 50–60) · Arsenal do Eclipse',    nivelMin: 50, cor: '#e59eff' },
  ];

  function custoTeleporte(p, zonaDestino) {
    const nv = Math.max(1, (p && p.nivel) || 1);
    if (zonaDestino === 'clareira') return 10 + nv * 2;
    if (zonaDestino === 'planalto_astral' || zonaDestino === 'fronteira_eclipse') return 35 + nv * 5;
    if (zonaDestino === 'serra_prisma' || zonaDestino === 'picos_silencio') return 25 + nv * 4;
    return 15 + nv * 3;
  }

  // +1 de energia a cada 5 níveis até o Nv 36; depois só no 46 e no 56, porque no fim do jogo sobrava energia por turno
  const energiaPorNivel = (nv) => Math.floor((Math.min(nv, 40) - 1) / 5) + Math.max(0, Math.floor((nv - 36) / 10));

  // Números do personagem, a partir de classe, nível, subclasses, equipamento e cores
  function atributos(p) {
    p = normalizar(p);
    const eq = bonusEquipamento(p);
    const m = Object.fromEntries(matizesUsadas(p));
    const matizEq = {};
    // Pontos de matiz vindos de equipamentos (anéis, amuletos, vestes, cajados) valem sempre e aparecem entre parênteses na aba Pontos
    for (const [mz, v] of Object.entries(eq.matiz)) {
      if (v > 0 && MATIZES.includes(mz)) { m[mz] = (m[mz] || 0) + v; matizEq[mz] = v; }
    }
    const usadas = matizesUsadas({ matizes: m });
    const [prim, sec] = usadas;
    const sinergia = !!(prim && sec);
    const pas = passivasDe(p.classe, p.nivel, p);
    const forcaCor = {};
    // Curva de matiz controlada com retorno decrescente acima de 60 pts (evita multiplicadores explosivos no endgame)
    for (const c of MATIZES) {
      const pts = m[c] || 0;
      const bonusPts = Math.min(pts, 60) * 0.01 + Math.max(0, pts - 60) * 0.005;
      forcaCor[c] = 1 + bonusPts + (sinergia && (c === prim[0] || c === sec[0]) ? 0.06 : 0);
    }
    const ptsPrim = prim ? prim[1] : 0;
    forcaCor.neutra = 1 + Math.min(ptsPrim, 60) * 0.0035 + Math.max(0, ptsPrim - 60) * 0.0018;
    const multNivel = 1 + 0.02 * (p.nivel - 1);
    const multVidaSub = (pas.colosso ? 1.2 : 1) * (pas.cacador ? 1.2 : 1);
    const hpBaseExtra = p.classe === 'guardiao' ? 40 : p.classe === 'lamina' ? 30 : 25;
    const hpPorNv = p.classe === 'guardiao' ? 16 : p.classe === 'lamina' ? 13 : 12;
    const hpPos30 = p.classe === 'guardiao' ? 8 : p.classe === 'lamina' ? 6 : 5;
    const vidaBase = (CLASSES[p.classe].vida + hpBaseExtra + hpPorNv * (p.nivel - 1) + Math.max(0, p.nivel - 30) * hpPos30) * multVidaSub;
    const vidaEquip = eq.vida * multVidaSub;
    const vida = (vidaBase + vidaEquip) * (1 + eq.vidaPct);
    const critBase = p.classe === 'lamina' ? 0.08 : p.classe === 'atirador' ? 0.07 : 0.05;
    const critNivel = Math.floor((p.nivel - 1) / 3) * 0.004;
    const redNivel = Math.min(0.10, Math.floor((p.nivel - 1) / 4) * 0.01);
    const bonusDanoSub = (pas.vanguarda ? 0.06 : 0) + (pas.guardiaoCaca ? 0.12 : 0) + (pas.cacador ? 0.14 : 0);
    const bonusCritSub = (pas.mestreLaminas ? 0.08 : 0) + (pas.sombra ? 0.08 : 0) + (pas.guardiaoCaca ? 0.10 : 0);
    const bonusRedSub = pas.baluarte ? 0.12 : 0;
    const multCuraSub = (pas.clerigo ? 1.25 : 1) * (pas.sumoArcanista ? 1.15 : 1);
    const multEscSub = (pas.baluarte ? 1.15 : 1) * (pas.clerigo ? 1.25 : 1) * (pas.sumoArcanista ? 1.15 : 1);
    const enBaseMelee = (p.classe === 'guardiao' || p.classe === 'lamina') ? 9 : 10;
    const redMax = p.classe === 'guardiao' ? 0.55 : 0.48;
    return {
      vidaMax: Math.round(vida),
      energiaMax: enBaseMelee + energiaPorNivel(p.nivel) + ((pas.arcanista || pas.sumoArcanista) ? 1 : 0) + (eq.energia || 0),
      multNivel,
      multDano: multNivel + eq.dano + bonusDanoSub,
      danoEquip: eq.dano,
      roubo: 0, critico: Math.min(0.60, critBase + critNivel + eq.critico + bonusCritSub),
      multCura: (multNivel + eq.dano * 0.5) * multCuraSub, multEscudo: (multNivel + eq.dano * 0.5) * multEscSub,
      reducao: Math.min(redMax, redNivel + eq.reducao + bonusRedSub), alcanceExtra: 0, multEfeito: pas.sombra ? 1.2 : 1, forcaCor,
      conjunto:eq.conjunto, matizesEfetivas: m,
      xpPct: eq.xpPct,
      eq: { vida: Math.round(vida - vidaBase), dano: eq.dano, critico: eq.critico, reducao: eq.reducao, energia: eq.energia || 0, matiz: matizEq },
      primaria: prim ? prim[0] : null, pontosPrim: prim ? prim[1] : 0,
      secundaria: sec ? sec[0] : null, pontosSec: sec ? sec[1] : 0, sinergia,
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
    rubro:   { nome: 'Minério rubro' },
    escama:  { nome: 'Escama de brasa' },
    carvao:  { nome: 'Carvão vivo' },
    ambar:   { nome: 'Âmbar' },
    po_luz:  { nome: 'Pó de luz' },
    lasca:   { nome: 'Lasca de arenito' },
    sal:     { nome: 'Sal de geada' },
    perola:  { nome: 'Pérola' },
    quitina: { nome: 'Casca de geada' },
    ametista: { nome: 'Ametista' },
    seda:    { nome: 'Seda de sombra' },
    elixir_xp_3h: { nome: 'Elixir de Experiência (+10% XP · 3h)' },
    pocao_xp_natal: { nome: 'Poção Natalina (+20% XP · 30 min)' },
    essencia: { nome: 'Essência do vazio' },
  };

  // nivel = nível de Minerador necessário
  const VEIOS = {
    ferro:   { nome: 'Veio de ferro',   material: 'ferro',   qtd: [1, 2], nivel: 1, xp: 10 },
    cobre:   { nome: 'Veio de cobre',   material: 'cobre',   qtd: [1, 2], nivel: 4, xp: 18 },
    cristal: { nome: 'Veio de cristal', material: 'cristal', qtd: [1, 1], nivel: 8, xp: 30 },
    rubro:   { nome: 'Veio rubro',      material: 'rubro',   qtd: [1, 2], nivel: 2, xp: 14 },
    ambar:   { nome: 'Veio de âmbar',   material: 'ambar',   qtd: [1, 2], nivel: 2, xp: 14 },
    sal:     { nome: 'Veio de sal',     material: 'sal',     qtd: [1, 2], nivel: 2, xp: 14 },
    ametista: { nome: 'Veio de ametista', material: 'ametista', qtd: [1, 2], nivel: 2, xp: 14 },
  };

  const DROPS = {
    desbotado:      [{ material: 'po', qtd: [1, 2], chance: 1 }],
    corvo_cinza:    [{ material: 'po', qtd: [1, 2], chance: 1 }, { material: 'tinta', qtd: [1, 1], chance: 0.45 }],
    borrao:         [{ material: 'po', qtd: [1, 2], chance: 1 }, { material: 'tinta', qtd: [1, 2], chance: 0.8 }],
    lobo_desbotado: [{ material: 'po', qtd: [2, 3], chance: 1 }, { material: 'tinta', qtd: [1, 2], chance: 0.7 }, { material: 'nucleo', qtd: [1, 1], chance: 0.3 }],
    grande:         [{ material: 'po', qtd: [2, 3], chance: 1 }, { material: 'tinta', qtd: [1, 2], chance: 0.6 }, { material: 'nucleo', qtd: [1, 1], chance: 0.7 }],
    espectro_tinta: [{ material: 'tinta', qtd: [2, 3], chance: 1 }, { material: 'nucleo', qtd: [1, 2], chance: 0.75 }, { material: 'cristal', qtd: [1, 1], chance: 0.25 }],
    guardiao_cinza: [{ material: 'po', qtd: [3, 4], chance: 1 }, { material: 'nucleo', qtd: [1, 2], chance: 1 }, { material: 'cristal', qtd: [1, 1], chance: 0.65 }],
    arauto:         [{ material: 'po', qtd: [4, 6], chance: 1 }, { material: 'tinta', qtd: [2, 4], chance: 1 }, { material: 'nucleo', qtd: [2, 3], chance: 1 }, { material: 'cristal', qtd: [1, 2], chance: 0.85 }],
    salamandra:     [{ material: 'escama', qtd: [1, 2], chance: 1 }, { material: 'po', qtd: [1, 1], chance: 0.5 }],
    cao_brasa:      [{ material: 'carvao', qtd: [1, 2], chance: 1 }, { material: 'escama', qtd: [1, 1], chance: 0.4 }],
    golem_brasa:    [{ material: 'rubro', qtd: [2, 3], chance: 1 }, { material: 'carvao', qtd: [1, 2], chance: 0.8 }, { material: 'escama', qtd: [1, 2], chance: 0.6 }],
    senhor_brasa:   [{ material: 'rubro', qtd: [3, 5], chance: 1 }, { material: 'escama', qtd: [2, 4], chance: 1 }, { material: 'carvao', qtd: [2, 3], chance: 1 }, { material: 'cristal', qtd: [1, 2], chance: 0.8 }],
    mariposa:       [{ material: 'po_luz', qtd: [1, 2], chance: 1 }],
    falcao_solar:   [{ material: 'po_luz', qtd: [1, 2], chance: 1 }, { material: 'ambar', qtd: [1, 2], chance: 0.55 }],
    sentinela:      [{ material: 'lasca', qtd: [1, 3], chance: 1 }, { material: 'ambar', qtd: [1, 1], chance: 0.4 }],
    cavaleiro_solar:[{ material: 'ambar', qtd: [2, 3], chance: 1 }, { material: 'po_luz', qtd: [2, 3], chance: 0.85 }, { material: 'cristal', qtd: [1, 1], chance: 0.35 }],
    grifo_dourado:  [{ material: 'ambar', qtd: [3, 4], chance: 1 }, { material: 'po_luz', qtd: [2, 4], chance: 1 }, { material: 'cristal', qtd: [1, 2], chance: 0.7 }],
    arconte_solar:  [{ material: 'ambar', qtd: [4, 6], chance: 1 }, { material: 'po_luz', qtd: [3, 5], chance: 1 }, { material: 'cristal', qtd: [2, 3], chance: 0.9 }],
    caranguejo:     [{ material: 'quitina', qtd: [1, 3], chance: 1 }, { material: 'perola', qtd: [1, 1], chance: 0.25 }],
    espirito:       [{ material: 'perola', qtd: [1, 1], chance: 0.7 }, { material: 'sal', qtd: [1, 1], chance: 0.4 }],
    serpente_gelo:  [{ material: 'sal', qtd: [2, 3], chance: 1 }, { material: 'perola', qtd: [1, 2], chance: 0.7 }, { material: 'quitina', qtd: [1, 2], chance: 0.6 }],
    senhora_mare:   [{ material: 'sal', qtd: [3, 5], chance: 1 }, { material: 'perola', qtd: [2, 3], chance: 1 }, { material: 'quitina', qtd: [2, 4], chance: 1 }, { material: 'cristal', qtd: [1, 2], chance: 0.9 }],
    sombra:         [{ material: 'essencia', qtd: [1, 1], chance: 0.8 }, { material: 'tinta', qtd: [1, 1], chance: 0.4 }],
    cogumelo_esporo:[{ material: 'seda', qtd: [1, 2], chance: 0.85 }, { material: 'ametista', qtd: [1, 2], chance: 0.55 }],
    aranha:         [{ material: 'seda', qtd: [1, 3], chance: 1 }],
    tecelao_sombrio:[{ material: 'ametista', qtd: [2, 3], chance: 1 }, { material: 'essencia', qtd: [1, 2], chance: 0.85 }, { material: 'cristal', qtd: [1, 1], chance: 0.4 }],
    hidra_esporos:  [{ material: 'ametista', qtd: [3, 4], chance: 1 }, { material: 'seda', qtd: [3, 4], chance: 1 }, { material: 'cristal', qtd: [1, 2], chance: 0.75 }],
    lorde_crepusculo:[{ material: 'ametista', qtd: [4, 6], chance: 1 }, { material: 'essencia', qtd: [3, 4], chance: 1 }, { material: 'cristal', qtd: [2, 3], chance: 0.95 }],
    gargula_prisma: [{ material: 'cristal', qtd: [1, 2], chance: 0.85 }, { material: 'nucleo', qtd: [1, 2], chance: 0.8 }],
    tita_cristal:   [{ material: 'cristal', qtd: [2, 3], chance: 0.95 }, { material: 'rubro', qtd: [2, 3], chance: 0.6 }, { material: 'sal', qtd: [2, 3], chance: 0.6 }],
    quimera_cores:  [{ material: 'cristal', qtd: [2, 3], chance: 1 }, { material: 'ambar', qtd: [2, 3], chance: 0.65 }, { material: 'ametista', qtd: [2, 3], chance: 0.65 }],
    cacador_cinzento:[{ material: 'cristal', qtd: [2, 3], chance: 1 }, { material: 'nucleo', qtd: [2, 3], chance: 1 }, { material: 'essencia', qtd: [1, 2], chance: 0.7 }],
    inquisidor_cinza:[{ material: 'cristal', qtd: [3, 4], chance: 1 }, { material: 'nucleo', qtd: [3, 4], chance: 1 }, { material: 'essencia', qtd: [2, 3], chance: 0.9 }],
    gargula_prisma_elite:[{ material: 'cristal', qtd: [3, 5], chance: 1 }, { material: 'nucleo', qtd: [2, 4], chance: 1 }, { material: 'essencia', qtd: [1, 3], chance: 0.85 }],
    tita_cristal_elite:[{ material: 'cristal', qtd: [4, 6], chance: 1 }, { material: 'rubro', qtd: [3, 5], chance: 0.75 }, { material: 'sal', qtd: [3, 5], chance: 0.75 }, { material: 'nucleo', qtd: [2, 4], chance: 1 }],
    cacador_cinzento_elite:[{ material: 'cristal', qtd: [4, 6], chance: 1 }, { material: 'nucleo', qtd: [3, 5], chance: 1 }, { material: 'essencia', qtd: [2, 4], chance: 1 }],
    cinzento_devorador:[{ material: 'cristal', qtd: [4, 6], chance: 1 }, { material: 'nucleo', qtd: [4, 6], chance: 1 }, { material: 'essencia', qtd: [3, 4], chance: 1 }],
    arauto_astral:   [{ material: 'cristal', qtd: [2, 4], chance: 1 }, { material: 'sal', qtd: [2, 4], chance: 0.8 }, { material: 'perola', qtd: [1, 2], chance: 0.7 }],
    colosso_prisma:  [{ material: 'cristal', qtd: [2, 4], chance: 1 }, { material: 'rubro', qtd: [2, 4], chance: 0.85 }, { material: 'carvao', qtd: [2, 3], chance: 0.7 }],
    serpente_astral: [{ material: 'cristal', qtd: [2, 4], chance: 1 }, { material: 'sal', qtd: [2, 4], chance: 0.85 }, { material: 'quitina', qtd: [2, 3], chance: 0.7 }],
    quimera_astral:  [{ material: 'cristal', qtd: [3, 4], chance: 1 }, { material: 'ambar', qtd: [2, 4], chance: 0.85 }, { material: 'po_luz', qtd: [2, 3], chance: 0.75 }],
    espectro_eclipse:[{ material: 'cristal', qtd: [3, 4], chance: 1 }, { material: 'ametista', qtd: [2, 4], chance: 0.85 }, { material: 'essencia', qtd: [2, 3], chance: 0.8 }],
    executor_cinza:  [{ material: 'cristal', qtd: [3, 5], chance: 1 }, { material: 'nucleo', qtd: [2, 4], chance: 0.9 }, { material: 'ferro', qtd: [3, 5], chance: 0.75 }],
    draco_crepusculo:[{ material: 'cristal', qtd: [3, 5], chance: 1 }, { material: 'ametista', qtd: [3, 4], chance: 0.9 }, { material: 'seda', qtd: [2, 4], chance: 0.8 }],
    sentinela_astral_elite:[{ material: 'cristal', qtd: [4, 7], chance: 1 }, { material: 'ambar', qtd: [3, 6], chance: 1 }, { material: 'po_luz', qtd: [3, 5], chance: 0.9 }],
    quimera_abissal_elite:[{ material: 'cristal', qtd: [5, 7], chance: 1 }, { material: 'sal', qtd: [3, 6], chance: 1 }, { material: 'perola', qtd: [2, 4], chance: 0.9 }],
    inquisidor_eclipse_elite:[{ material: 'cristal', qtd: [5, 8], chance: 1 }, { material: 'ametista', qtd: [4, 6], chance: 1 }, { material: 'essencia', qtd: [3, 5], chance: 1 }],
    coruja_penumbra: [{ material: 'ametista', qtd: [2, 3], chance: 1 }, { material: 'essencia', qtd: [1, 2], chance: 0.8 }, { material: 'cristal', qtd: [1, 1], chance: 0.45 }],
    sapo_devorador: [{ material: 'ametista', qtd: [2, 3], chance: 1 }, { material: 'quitina', qtd: [2, 3], chance: 0.8 }, { material: 'cristal', qtd: [1, 2], chance: 0.5 }],
    carneiro_cristal: [{ material: 'cristal', qtd: [1, 3], chance: 0.9 }, { material: 'ambar', qtd: [1, 2], chance: 0.65 }],
    escorpiao_quartzo: [{ material: 'cristal', qtd: [2, 3], chance: 0.95 }, { material: 'quitina', qtd: [2, 3], chance: 0.7 }, { material: 'nucleo', qtd: [1, 2], chance: 0.6 }],
    monge_vazio: [{ material: 'cristal', qtd: [2, 3], chance: 1 }, { material: 'nucleo', qtd: [2, 3], chance: 1 }, { material: 'essencia', qtd: [1, 3], chance: 0.75 }],
    lince_neve: [{ material: 'cristal', qtd: [2, 3], chance: 1 }, { material: 'sal', qtd: [2, 3], chance: 0.8 }, { material: 'perola', qtd: [1, 2], chance: 0.6 }],
    gigante_nevasca: [{ material: 'cristal', qtd: [2, 3], chance: 1 }, { material: 'sal', qtd: [2, 4], chance: 0.85 }, { material: 'nucleo', qtd: [1, 3], chance: 0.7 }],
    carpideira_gelo: [{ material: 'cristal', qtd: [2, 3], chance: 1 }, { material: 'perola', qtd: [2, 3], chance: 0.8 }, { material: 'essencia', qtd: [1, 3], chance: 0.75 }],
    mamute_ancestral: [{ material: 'cristal', qtd: [2, 4], chance: 1 }, { material: 'nucleo', qtd: [2, 3], chance: 0.9 }, { material: 'sal', qtd: [2, 4], chance: 0.8 }],
    cavaleiro_congelado: [{ material: 'cristal', qtd: [2, 4], chance: 1 }, { material: 'ferro', qtd: [3, 5], chance: 0.8 }, { material: 'perola', qtd: [1, 3], chance: 0.75 }],
    ceifador_vazio: [{ material: 'cristal', qtd: [3, 5], chance: 1 }, { material: 'ametista', qtd: [3, 4], chance: 0.9 }, { material: 'essencia', qtd: [2, 3], chance: 0.8 }],
    serafim_caido: [{ material: 'cristal', qtd: [3, 5], chance: 1 }, { material: 'ambar', qtd: [3, 4], chance: 0.9 }, { material: 'po_luz', qtd: [2, 4], chance: 0.8 }],
    soberano_obsidiana:[{ material: 'cristal', qtd: [5, 8], chance: 1 }, { material: 'rubro', qtd: [4, 7], chance: 1 }, { material: 'escama', qtd: [3, 5], chance: 1 }],
    matriarca_nevoa: [{ material: 'cristal', qtd: [5, 8], chance: 1 }, { material: 'sal', qtd: [4, 7], chance: 1 }, { material: 'seda', qtd: [3, 6], chance: 1 }],
    arquiteto_eclipse:[{ material: 'cristal', qtd: [6, 9], chance: 1 }, { material: 'ametista', qtd: [4, 7], chance: 1 }, { material: 'nucleo', qtd: [4, 6], chance: 1 }, { material: 'essencia', qtd: [3, 5], chance: 1 }],
  };

  // ---------- Tipos de equipamento e limites de uso por classe ----------
  const TIPOS_EQUIP = {
    arma_pesada: { nome: 'Espadas e Pesadas', curto: 'Metal · Dano/Vida', slot: 'arma' },
    adagas:      { nome: 'Adagas',            curto: 'Adagas · Crítico',  slot: 'arma' },
    arco:        { nome: 'Arcos',             curto: 'Arco · Precisão',   slot: 'arma' },
    cajado:      { nome: 'Cajados',           curto: 'Cajado · Arcano',   slot: 'arma' },
    pesada:      { nome: 'Armadura Pesada',   curto: 'Pesada · Tanque',   slot: 'roupa' },
    couro:       { nome: 'Roupa de Couro',    curto: 'Couro · Crítico',   slot: 'roupa' },
    tecido:      { nome: 'Veste de Tecido',   curto: 'Tecido · Matiz',    slot: 'roupa' },
    escudo:      { nome: 'Escudo',            curto: 'Escudo · Defesa',   slot: 'secundaria' },
    aljava:      { nome: 'Aljava',            curto: 'Aljava · Crítico',  slot: 'secundaria' },
    grimorio:    { nome: 'Grimório',          curto: 'Grimório · Matiz',  slot: 'secundaria' },
    orbe:        { nome: 'Orbe',              curto: 'Orbe · Poder',      slot: 'secundaria' },
    livre:       { nome: 'Todas as classes',  curto: 'Livre',             slot: 'livre' },
  };
  const PROFICIENCIA_CLASSE = {
    guardiao: {
      armas: ['arma_pesada'],
      roupas: ['pesada'],
      secundarias: ['escudo'],
      resumo: 'Espadas e Armas Pesadas · Armadura Pesada (Metal) · Escudos',
      oficinas: 'Ferreiro (armas, armaduras pesadas, elmos, botas e escudos), Artesã Lira (capas) e Escultor Gael (anéis e amuletos).',
    },
    lamina: {
      armas: ['adagas'],
      roupas: ['couro'],
      secundarias: ['adagas'],
      resumo: '2x Adagas (1 em cada mão) · Roupas de Couro',
      oficinas: 'Ferreiro (adagas), Artesã Lira (roupas de couro e capas) e Escultor Gael (anéis e amuletos).',
    },
    atirador: {
      armas: ['arco'],
      roupas: ['couro'],
      secundarias: ['aljava'],
      resumo: 'Arcos · Roupas de Couro · Aljavas',
      oficinas: 'Escultor Gael (arcos, anéis e amuletos) e Artesã Lira (roupas de couro, aljavas e capas).',
    },
    tecelao: {
      armas: ['cajado'],
      roupas: ['tecido'],
      secundarias: ['grimorio', 'orbe'],
      resumo: 'Cajados · Vestes de Tecido · Grimórios e Orbes',
      oficinas: 'Escultor Gael (cajados, grimórios, orbes, anéis e amuletos) e Artesã Lira (vestes de tecido e capas).',
    },
  };
  function tipoEquipDe(obj) {
    if (!obj) return 'livre';
    if (obj.tipoEquip) return obj.tipoEquip;
    const src = (obj.receita && RECEITAS[obj.receita]) || (obj.reliquia && RELIQUIAS[obj.reliquia]);
    if (src && src.tipoEquip) return src.tipoEquip;
    const slot = obj.slot || (src && src.slot);
    if (slot === 'capa' || slot === 'anel' || slot === 'amuleto') return 'livre';
    const vid = (obj.visual && obj.visual.id) || (src && src.visual && src.visual.id);
    if (slot === 'arma') {
      if (vid === 'adagas') return 'adagas';
      if (vid === 'arco') return 'arco';
      if (vid === 'cajado') return 'cajado';
      return 'arma_pesada';
    }
    if (slot === 'secundaria') {
      if (vid === 'aljava') return 'aljava';
      if (vid === 'grimorio') return 'grimorio';
      if (vid === 'orbe') return 'orbe';
      return 'escudo';
    }
    if (vid === 'mantoMago' || vid === 'coroaAlada') return 'tecido';
    if (vid === 'gibao' || vid === 'capuz' || vid === 'botasCouro') return 'couro';
    return 'pesada';
  }
  function classesDoTipo(tipo) {
    if (!tipo || tipo === 'livre') return Object.keys(CLASSES);
    return Object.keys(PROFICIENCIA_CLASSE).filter((c) => {
      const pr = PROFICIENCIA_CLASSE[c];
      return pr.armas.includes(tipo) || pr.roupas.includes(tipo) || pr.secundarias.includes(tipo);
    });
  }
  // Escada limpa de crafts de oficina: apenas Nv 5, 15, 25, 35 e 40 (removidos Nv 10, 20, 30, 38 e 42)
  const NIVEL_REQ_TIER = { 1: 5, 2: 5, 3: 15, 4: 15, 5: 25, 6: 25, 7: 35, 8: 40, 9: 40 };
  const NIVEL_REQ_RARIDADE = { comum: 1, incomum: 8, raro: 12, epico: 30, lendario: 40, mitico: 45 };
  const MULT_RARIDADE = { comum: 0.88, incomum: 0.95, raro: 1.00, epico: 1.08, lendario: 1.18, mitico: 1.28 };
  function nivelRequeridoEquip(obj) {
    if (!obj) return 1;
    if (typeof obj.nivelReq === 'number') return Math.max(1, obj.nivelReq);
    const rec = obj.receita && RECEITAS[obj.receita];
    const rel = obj.reliquia && RELIQUIAS[obj.reliquia];
    const src = rec || rel || obj;
    if (typeof src.nivelReq === 'number') return Math.max(1, src.nivelReq);
    if (src.raridade && NIVEL_REQ_RARIDADE[src.raridade]) return NIVEL_REQ_RARIDADE[src.raridade];
    if (typeof src.nivel === 'number') return NIVEL_REQ_TIER[src.nivel] || Math.max(1, (src.nivel - 1) * 3);
    return 1;
  }
  // Antes do Nv 15 existe um conjunto por tipo (pesado, couro, tecido) e um kit de arma por classe, todos das oficinas.
  // A variação começa no Nv 15. Peças antigas do catálogo continuam válidas para quem já tem, só não saem mais.
  const NIVEL_VARIACAO = 15;
  const emUso = (obj) => !obj.oculta && (!!obj.custo || nivelRequeridoEquip(obj) >= NIVEL_VARIACAO);
  function motivoBloqueioEquip(classeOuP, obj, ignorarNivel = false) {
    const classe = typeof classeOuP === 'string' ? classeOuP : (classeOuP && classeOuP.classe);
    const prof = PROFICIENCIA_CLASSE[classe];
    if (!prof || !obj) return null;
    if (obj.classe && obj.classe !== classe) {
      return `Exclusivo de ${CLASSES[obj.classe]?.nome || obj.classe}.`;
    }
    if (!ignorarNivel && typeof classeOuP === 'object') {
      const origem = RECEITAS[obj.receita] || RELIQUIAS[obj.reliquia] || {};
      const sub = obj.subclasseReq || origem.subclasseReq;
      const missao = obj.missaoReq || origem.missaoReq;
      if (sub && !subclassesDe(classe, classeOuP.nivel, classeOuP).some(s => s.id === sub))
        return 'Requer a subclasse e sua prova concluída.';
      if (missao && !classeOuP.estado_servidor?.missoes?.feitas?.[missao])
        return 'Conclua a missão exigida para usar este equipamento.';
    }
    const tipo = tipoEquipDe(obj);
    if (tipo !== 'livre') {
      const ok = prof.armas.includes(tipo) || prof.roupas.includes(tipo) || prof.secundarias.includes(tipo);
      if (!ok) {
        const infoTipo = TIPOS_EQUIP[tipo]?.nome || tipo;
        const permitidas = classesDoTipo(tipo).map((c) => CLASSES[c]?.nome || c).join('/');
        return `${CLASSES[classe]?.nome || classe} não usa ${infoTipo} (somente ${permitidas}).`;
      }
    }
    if (!ignorarNivel && typeof classeOuP === 'object' && classeOuP) {
      const req = nivelRequeridoEquip(obj);
      if ((classeOuP.nivel || 1) < req) return `Requer personagem nível ${req} (você é Nv ${classeOuP.nivel || 1}).`;
    }
    return null;
  }
  function podeEquipar(p, item) { return !motivoBloqueioEquip(p, item); }

  // ---------- Relíquias e Equipamentos Dropáveis (atributos aleatorizados por roll + afixo bônus) ----------
  const RARIDADES = {
    comum:    { nome: 'Comum',    cor: '#a8a298' },
    incomum:  { nome: 'Incomum',  cor: '#6ed888' },
    raro:     { nome: 'Raro',     cor: '#62b2ff' },
    // Do menor para o maior: Épico (roxo), Mítico (vermelho), Lendário (laranja). As chaves gravadas nos itens são antigas:
    // 'lendario' é o Mítico e 'mitico' é o topo, o Lendário. Assim nenhum item já conquistado muda de força.
    epico:    { nome: 'Épico',    cor: '#b970ff' },
    lendario: { nome: 'Mítico',   cor: '#ff4d4d' },
    mitico:   { nome: 'Lendário', cor: '#ff9526' },
  };
  const ORDEM_RARIDADES = ['comum', 'incomum', 'raro', 'epico', 'lendario', 'mitico'];
  const RELIQUIAS = {
    presa_lobo:      { nome: 'Anel Presa Cinza',       slot: 'anel',       tipoEquip: 'livre',       raridade: 'raro',     nivelReq: 10, oficina: 'joalheiro', base: 'cobre',    cor: 'neutro',   conjunto: 'ferro',   atributos: { critico: [0.05, 0.08], dano: [0.04, 0.07] }, origem: 'Cripta Desbotada · Guardião (Nv 10+)' },
    coracao_magma:   { nome: 'Coração de Magma',       slot: 'amuleto',    tipoEquip: 'livre',       raridade: 'raro',     nivelReq: 11, oficina: 'joalheiro', base: 'rubro',    cor: 'rubro',    conjunto: 'brasa',   atributos: { matiz: [5, 8], dano: [0.07, 0.11], vida: [18, 26] }, origem: 'Fornalha Profunda · Senhor (Nv 11+)' },
    veu_arauto:      { nome: 'Véu do Arauto',          slot: 'capa',       tipoEquip: 'livre',       raridade: 'raro',     nivelReq: 13, oficina: 'alfaiate',  base: 'seda',     visual: { id: 'capaRasgada', cor: 'violeta' }, conjunto: 'sombra', atributos: { vida: [26, 36], dano: [0.07, 0.11], critico: [0.03, 0.05] }, origem: 'Chefe Arauto Desbotado (Nv 13+)' },
    coroa_mare:      { nome: 'Coroa da Maré Eterna',   slot: 'elmo',       tipoEquip: 'pesada',      raridade: 'raro',     nivelReq: 15, oficina: 'armoreiro', base: 'sal',      visual: { id: 'elmoColosso', cor: 'anil' }, conjunto: 'mare', atributos: { vida: [30, 42], reducao: [0.05, 0.08] }, origem: 'Santuário Submerso · Senhora (Nv 15+)' },
    egide_zenite:    { nome: 'Égide do Zênite',        slot: 'secundaria', tipoEquip: 'escudo',      raridade: 'raro',     nivelReq: 17, oficina: 'armoreiro', base: 'ambar',    visual: { id: 'escudoTorre', cor: 'aureo' }, conjunto: 'solaria', atributos: { vida: [38, 52], reducao: [0.06, 0.09], dano: [0.05, 0.08] }, origem: 'Cidadela do Zênite · Cavaleiro/Arconte (Nv 17+)' },
    botas_zenite:    { nome: 'Botas do Vento Solar',   slot: 'botas',      tipoEquip: 'couro',       raridade: 'raro',     nivelReq: 19, oficina: 'alfaiate',  base: 'ambar',    visual: { id: 'botasCouro', cor: 'aureo' }, conjunto: 'solaria', atributos: { vida: [22, 32], critico: [0.05, 0.08] }, origem: 'Cidadela do Zênite · Grifo/Arconte (Nv 19+)' },
    aljava_zenite:   { nome: 'Aljava do Zênite',       slot: 'secundaria', tipoEquip: 'aljava',      raridade: 'raro',     nivelReq: 19, oficina: 'alfaiate',  base: 'ambar',    visual: { id: 'aljava', cor: 'aureo' }, conjunto: 'solaria', atributos: { dano: [0.09, 0.14], critico: [0.05, 0.08] }, origem: 'Cidadela do Zênite · Grifo/Arconte (Nv 19+)' },
    orbe_abismo:     { nome: 'Orbe do Abismo',         slot: 'secundaria', tipoEquip: 'orbe',        raridade: 'raro',     nivelReq: 22, oficina: 'escultor',  base: 'ametista', visual: { id: 'orbe', cor: 'violeta' }, conjunto: 'sombra', atributos: { dano: [0.10, 0.15], critico: [0.05, 0.08], matiz: [5, 8] }, origem: 'Fenda de Vespéria · Tecelão/Lorde (Nv 22+)' },
    manto_crepusculo:{ nome: 'Manto do Crepúsculo',    slot: 'armadura',   tipoEquip: 'tecido',      raridade: 'raro',     nivelReq: 25, oficina: 'alfaiate',  base: 'ametista', visual: { id: 'mantoArcano', cor: 'violeta' }, conjunto: 'sombra', atributos: { vida: [42, 56], dano: [0.08, 0.12], critico: [0.05, 0.08] }, origem: 'Fenda de Vespéria · Hidra/Lorde (Nv 25+)' },
    botas_abismo:    { nome: 'Sandálias do Abismo',    slot: 'botas',      tipoEquip: 'tecido',      raridade: 'raro',     nivelReq: 25, oficina: 'alfaiate',  base: 'ametista', visual: { id: 'botasTecido', cor: 'violeta' }, conjunto: 'sombra', atributos: { vida: [28, 40], matiz: [4, 7] }, origem: 'Fenda de Vespéria · Hidra/Lorde (Nv 25+)' },
    botas_prisma:    { nome: 'Grevas Prismáticas',     slot: 'botas',      tipoEquip: 'pesada',      raridade: 'epico',    nivelReq: 30, oficina: 'armoreiro', base: 'cristal',  visual: { id: 'grevasColosso', cor: 'epico' }, conjunto: 'prisma', atributos: { vida: [38, 50], reducao: [0.05, 0.08], dano: [0.06, 0.09] }, origem: 'Serra do Prisma · Gárgula/Titã (Nv 30+)' },
    armadura_prisma: { nome: 'Armadura do Prisma Vivo',slot: 'armadura',   tipoEquip: 'pesada',      raridade: 'lendario', nivelReq: 34, oficina: 'armoreiro', base: 'cristal',  visual: { id: 'armaduraColosso', cor: 'lendario' }, conjunto: 'prisma', atributos: { vida: [65, 85], reducao: [0.08, 0.11], dano: [0.10, 0.14] }, origem: 'Serra do Prisma · Titã/Inquisidor (Nv 34+)' },
    gibao_prisma:    { nome: 'Gibão do Prisma Vivo',   slot: 'armadura',   tipoEquip: 'couro',       raridade: 'lendario', nivelReq: 34, oficina: 'alfaiate',  base: 'cristal',  visual: { id: 'gibaoEpico', cor: 'lendario' }, conjunto: 'prisma', atributos: { vida: [52, 68], dano: [0.12, 0.16], critico: [0.06, 0.09] }, origem: 'Serra do Prisma · Titã/Inquisidor (Nv 34+)' },
    manto_prisma:    { nome: 'Manto do Prisma Vivo',   slot: 'armadura',   tipoEquip: 'tecido',      raridade: 'lendario', nivelReq: 34, oficina: 'alfaiate',  base: 'cristal',  visual: { id: 'mantoArcano', cor: 'lendario' }, conjunto: 'prisma', atributos: { vida: [48, 64], dano: [0.12, 0.16], matiz: [7, 10] }, origem: 'Serra do Prisma · Titã/Inquisidor (Nv 34+)' },
    anel_prisma:     { nome: 'Anel do Prisma Partido', slot: 'anel',       tipoEquip: 'livre',       raridade: 'lendario', nivelReq: 37, oficina: 'joalheiro', base: 'cristal',  cor: 'lendario', conjunto: 'prisma', atributos: { dano: [0.10, 0.14], critico: [0.06, 0.09] }, origem: 'Serra do Prisma · Quimera/Caçador (Nv 37+)' },
    elmo_inquisidor: { nome: 'Coroa do Inquisidor',    slot: 'elmo',       tipoEquip: 'tecido',      raridade: 'lendario', nivelReq: 39, oficina: 'alfaiate',  base: 'cristal',  visual: { id: 'coroaAlada', cor: 'lendario' }, conjunto: 'prisma', atributos: { vida: [44, 58], dano: [0.09, 0.13], critico: [0.06, 0.09] }, origem: 'Coração do Cinzento · Caçador/Inquisidor (Nv 39+)' },
    capuz_inquisidor:{ nome: 'Capuz do Inquisidor',    slot: 'elmo',       tipoEquip: 'couro',       raridade: 'lendario', nivelReq: 39, oficina: 'alfaiate',  base: 'cristal',  visual: { id: 'capuzInquisidor', cor: 'lendario' }, conjunto: 'prisma', atributos: { vida: [44, 58], dano: [0.09, 0.13], critico: [0.07, 0.10] }, origem: 'Coração do Cinzento · Caçador/Inquisidor (Nv 39+)' },
    elmo_prisma_guardiao: { nome: 'Elmo do Prisma Guardado', slot: 'elmo', tipoEquip: 'pesada', raridade: 'lendario', nivelReq: 39, oficina: 'armoreiro', base: 'cristal', visual: { id: 'elmoColosso', cor: 'lendario' }, conjunto: 'prisma', atributos: { vida: [58, 76], reducao: [0.08, 0.11], dano: [0.06, 0.10] }, origem: 'Coração do Cinzento · Inquisidor/Caçador (Nv 39+)' },
    reliquia_caixa:  { nome: 'Fragmento da Caixa',     slot: 'amuleto',    tipoEquip: 'livre',       raridade: 'mitico',   nivelReq: 48, oficina: 'joalheiro', base: 'cristal',  cor: 'mitico',   conjunto: 'prisma', atributos: { matiz: [9, 13], dano: [0.12, 0.16], vida: [36, 48] }, origem: 'Chefe Final · O Cinzento Devorador (Nv 50)' },
    cetro_prisma:    { nome: 'Lâmina do Prisma Eterno',slot: 'arma',       tipoEquip: 'arma_pesada', raridade: 'mitico',   nivelReq: 48, oficina: 'ferreiro',  base: 'cristal',  visual: { id: 'montante', cor: 'mitico' }, conjunto: 'prisma', atributos: { dano: [0.28, 0.36], critico: [0.07, 0.10] }, origem: 'Chefe Final · O Cinzento Devorador (Nv 50)' },
    adagas_prisma:   { nome: 'Adaga do Prisma Eterno', slot: 'arma',       tipoEquip: 'adagas',      raridade: 'mitico',   nivelReq: 48, oficina: 'ferreiro',  base: 'cristal',  visual: { id: 'adagasPrismas', cor: 'mitico' }, conjunto: 'prisma', atributos: { dano: [0.13, 0.17], critico: [0.045, 0.06] }, origem: 'Chefe Final · O Cinzento Devorador (Nv 50)' },
    arco_prisma:     { nome: 'Arco do Prisma Eterno',  slot: 'arma',       tipoEquip: 'arco',        raridade: 'mitico',   nivelReq: 48, oficina: 'escultor',  base: 'cristal',  visual: { id: 'arcoZenite', cor: 'mitico' }, conjunto: 'prisma', atributos: { dano: [0.27, 0.35], critico: [0.08, 0.11] }, origem: 'Chefe Final · O Cinzento Devorador (Nv 50)' },
    cajado_prisma:   { nome: 'Cajado do Prisma Eterno',slot: 'arma',       tipoEquip: 'cajado',      raridade: 'mitico',   nivelReq: 48, oficina: 'escultor',  base: 'cristal',  visual: { id: 'cajadoPrisma', cor: 'mitico' }, conjunto: 'prisma', atributos: { dano: [0.26, 0.34], matiz: [8, 12] }, origem: 'Chefe Final · O Cinzento Devorador (Nv 50)' },
    egide_obsidiana: { nome: 'Bastião de Obsidiana',   slot: 'secundaria', tipoEquip: 'escudo',      raridade: 'lendario', nivelReq: 54, oficina: 'armoreiro', base: 'rubro',    visual: { id: 'escudoTorre', cor: 'lendario' }, conjunto: 'prisma', atributos: { vida: [78, 102], reducao: [0.09, 0.12], dano: [0.08, 0.12] }, origem: 'Bastilha de Obsidiana · Soberano (Nv 56)' },
    manto_nevoa:     { nome: 'Véu da Névoa Astral',    slot: 'capa',       tipoEquip: 'livre',       raridade: 'lendario', nivelReq: 56, oficina: 'alfaiate',  base: 'sal',      visual: { id: 'capaRasgada', cor: 'lendario' }, conjunto: 'prisma', atributos: { vida: [56, 74], dano: [0.11, 0.15], critico: [0.06, 0.09] }, origem: 'Claustro da Névoa · Matriarca (Nv 58)' },
    coroa_eclipse:   { nome: 'Sinete do Eclipse Eterno',slot: 'anel',      tipoEquip: 'livre',       raridade: 'mitico',   nivelReq: 58, oficina: 'joalheiro', base: 'cristal',  cor: 'mitico',   conjunto: 'prisma', atributos: { dano: [0.14, 0.19], critico: [0.08, 0.11], matiz: [7, 11] }, origem: 'Arsenal do Eclipse · Arquiteto (Nv 60)' },
  };
  const RELIQUIA_CLASSE = {
    arma_prisma:     { guardiao: 'cetro_prisma', lamina: 'adagas_prisma', atirador: 'arco_prisma', tecelao: 'cajado_prisma' },
    armadura_prisma: { guardiao: 'armadura_prisma', lamina: 'gibao_prisma', atirador: 'gibao_prisma', tecelao: 'manto_prisma' },
    elmo_inquisidor: { guardiao: 'elmo_prisma_guardiao', lamina: 'capuz_inquisidor', atirador: 'capuz_inquisidor', tecelao: 'elmo_inquisidor' },
  };
  // Regra estrita: monstros só dropam relíquias com nivelReq <= nível do monstro; Épicos, Lendários e Míticos são bem raros!
  const DROP_RELIQUIAS = {
    senhora_mare:     [{ id: 'coroa_mare', chance: 0.025 }],
    cavaleiro_solar:  [{ id: 'egide_zenite', chance: 0.010 }],
    grifo_dourado:    [{ id: 'botas_zenite', chance: 0.028 }, { id: 'aljava_zenite', chance: 0.018 }],
    arconte_solar:    [{ id: 'egide_zenite', chance: 0.024 }, { id: 'botas_zenite', chance: 0.030 }, { id: 'aljava_zenite', chance: 0.020 }],
    tecelao_sombrio:  [{ id: 'orbe_abismo', chance: 0.010 }],
    hidra_esporos:    [{ id: 'manto_crepusculo', chance: 0.018 }, { id: 'botas_abismo', chance: 0.016 }],
    lorde_crepusculo: [{ id: 'manto_crepusculo', chance: 0.024 }, { id: 'orbe_abismo', chance: 0.020 }, { id: 'botas_abismo', chance: 0.020 }],
    gargula_prisma:   [{ id: 'botas_prisma', chance: 0.010 }],
    tita_cristal:     [{ id: 'botas_prisma', chance: 0.010 }, { id: 'armadura_prisma', chance: 0.0045, porClasse: 'armadura_prisma' }],
    quimera_cores:    [{ id: 'anel_prisma', chance: 0.0045 }],
    cacador_cinzento: [{ id: 'anel_prisma', chance: 0.0045 }, { id: 'elmo_inquisidor', chance: 0.0035, porClasse: 'elmo_inquisidor' }],
    inquisidor_cinza: [{ id: 'elmo_inquisidor', chance: 0.009, porClasse: 'elmo_inquisidor' }, { id: 'armadura_prisma', chance: 0.008, porClasse: 'armadura_prisma' }],
    gargula_prisma_elite: [{ id: 'anel_prisma', chance: 0.012 }],
    tita_cristal_elite: [{ id: 'armadura_prisma', chance: 0.012, porClasse: 'armadura_prisma' }, { id: 'botas_prisma', chance: 0.018 }],
    cacador_cinzento_elite: [{ id: 'elmo_inquisidor', chance: 0.012, porClasse: 'elmo_inquisidor' }, { id: 'anel_prisma', chance: 0.012 }],
    cinzento_devorador:[{ id: 'reliquia_caixa', chance: 0.0035 }, { id: 'cetro_prisma', chance: 0.0030, porClasse: 'arma_prisma' }],
    arauto_astral:   [{ id: 'anel_prisma', chance: 0.005 }],
    colosso_prisma:  [{ id: 'armadura_prisma', chance: 0.005, porClasse: 'armadura_prisma' }],
    serpente_astral: [{ id: 'botas_prisma', chance: 0.010 }],
    quimera_astral:  [{ id: 'anel_prisma', chance: 0.006 }],
    espectro_eclipse:[{ id: 'elmo_inquisidor', chance: 0.005, porClasse: 'elmo_inquisidor' }],
    executor_cinza:  [{ id: 'armadura_prisma', chance: 0.006, porClasse: 'armadura_prisma' }],
    draco_crepusculo:[{ id: 'elmo_inquisidor', chance: 0.007, porClasse: 'elmo_inquisidor' }],
    sentinela_astral_elite: [{ id: 'egide_obsidiana', chance: 0.014 }, { id: 'armadura_prisma', chance: 0.014, porClasse: 'armadura_prisma' }],
    quimera_abissal_elite: [{ id: 'manto_nevoa', chance: 0.016 }, { id: 'anel_prisma', chance: 0.014 }],
    inquisidor_eclipse_elite: [{ id: 'coroa_eclipse', chance: 0.006 }, { id: 'elmo_inquisidor', chance: 0.016, porClasse: 'elmo_inquisidor' }],
    carneiro_cristal: [{ id: 'botas_prisma', chance: 0.010 }],
    escorpiao_quartzo: [{ id: 'anel_prisma', chance: 0.0045 }],
    monge_vazio: [{ id: 'elmo_inquisidor', chance: 0.0035, porClasse: 'elmo_inquisidor' }],
    lince_neve: [{ id: 'botas_prisma', chance: 0.010 }],
    gigante_nevasca: [{ id: 'armadura_prisma', chance: 0.0045, porClasse: 'armadura_prisma' }],
    carpideira_gelo: [{ id: 'anel_prisma', chance: 0.005 }],
    mamute_ancestral: [{ id: 'armadura_prisma', chance: 0.005, porClasse: 'armadura_prisma' }],
    cavaleiro_congelado: [{ id: 'elmo_inquisidor', chance: 0.005, porClasse: 'elmo_inquisidor' }],
    ceifador_vazio: [{ id: 'anel_prisma', chance: 0.007 }],
    serafim_caido: [{ id: 'elmo_inquisidor', chance: 0.007, porClasse: 'elmo_inquisidor' }],
    soberano_obsidiana: [{ id: 'egide_obsidiana', chance: 0.024 }, { id: 'armadura_prisma', chance: 0.018, porClasse: 'armadura_prisma' }],
    matriarca_nevoa: [{ id: 'manto_nevoa', chance: 0.024 }, { id: 'elmo_inquisidor', chance: 0.018, porClasse: 'elmo_inquisidor' }],
    arquiteto_eclipse: [{ id: 'coroa_eclipse', chance: 0.010 }, { id: 'cetro_prisma', chance: 0.008, porClasse: 'arma_prisma' }],
  };
  for (const [id, m] of Object.entries(MONSTROS)) if (m.molde && DROP_RELIQUIAS[m.molde]) DROP_RELIQUIAS[id] = DROP_RELIQUIAS[m.molde];
  function sortearEquipamentoMonstro(p, tipoMonstro, rnd, bonusSorte = 1, zonaId = null) {
    const mon = MONSTROS[tipoMonstro];
    if (!mon) return null;
    const nvMon = mon.nivel || 1;
    // Taxa reduzida e equilibrada (drops de equipamento são raros; Raids têm regra própria em premios())
    const chanceBase = mon.chefe ? 0.12 : (mon.minichefe || mon.variante || mon.campo) ? 0.07 : 0.032;
    if (bonusSorte !== Infinity && rnd() >= Math.min(0.25, chanceBase * (bonusSorte || 1))) return null;

    // A raridade é independente do elemento e dos atributos do modelo.
    const rollR = rnd();
    let raridade = 'comum';
    if (nvMon >= 50) {
      const chMit = mon.chefe ? 0.032 : mon.minichefe ? 0.020 : 0.012;
      const chLen = mon.chefe ? 0.095 : mon.minichefe ? 0.068 : 0.045;
      const chEpi = mon.chefe ? 0.34 : mon.minichefe ? 0.25 : 0.18;
      raridade = rollR < chMit ? 'mitico' : rollR < chMit + chLen ? 'lendario' : rollR < chMit + chLen + chEpi ? 'epico' : 'raro';
    } else if (nvMon >= 40) {
      const chMit = mon.chefe ? 0.018 : mon.minichefe ? 0.012 : 0.008;
      const chLen = mon.chefe ? 0.060 : mon.minichefe ? 0.045 : 0.032;
      const chEpi = mon.chefe ? 0.28 : mon.minichefe ? 0.20 : 0.14;
      raridade = rollR < chMit ? 'mitico' : rollR < chMit + chLen ? 'lendario' : rollR < chMit + chLen + chEpi ? 'epico' : 'raro';
    } else if (nvMon >= 30) {
      const chMit = (mon.chefe && nvMon >= 35) ? 0.005 : 0;
      const chLen = mon.chefe ? 0.045 : mon.minichefe ? 0.032 : 0.020;
      const chEpi = mon.chefe ? 0.24 : mon.minichefe ? 0.16 : 0.10;
      raridade = rollR < chMit ? 'mitico' : rollR < chMit + chLen ? 'lendario' : rollR < chMit + chLen + chEpi ? 'epico' : 'raro';
    } else if (nvMon >= 20) {
      raridade = (mon.chefe || mon.minichefe) ? (rollR < 0.70 ? 'raro' : 'incomum') : (rollR < 0.35 ? 'raro' : rollR < 0.80 ? 'incomum' : 'comum');
    } else if (nvMon >= 10) {
      raridade = (mon.chefe || mon.minichefe) ? (rollR < 0.50 ? 'raro' : 'incomum') : (rollR < 0.18 ? 'raro' : rollR < 0.55 ? 'incomum' : 'comum');
    } else {
      raridade = (mon.chefe || mon.minichefe) && rollR < 0.25 ? 'raro' : (rollR < 0.35 ? 'incomum' : 'comum');
    }
    const classe = (p && p.classe) || 'guardiao';
    const foco = (typeof ZONAS !== 'undefined' && zonaId && ZONAS[zonaId]?.focoEquip) || mon.focoDrop || null;
    const casaFoco = (r) => {
      const te = tipoEquipDe(r);
      if (foco === 'armas') return r.slot === 'arma';
      if (foco === 'pesado') return te === 'pesada' || te === 'escudo' || r.slot === 'anel' || r.slot === 'amuleto';
      if (foco === 'leve') return ['couro', 'tecido', 'aljava', 'grimorio', 'orbe'].includes(te) || r.slot === 'capa';
      return true;
    };
    // Filtra receitas compatíveis com a classe e nível <= nível do monstro (priorizando o foco temático da masmorra)
    let cands = Object.entries(RECEITAS).filter(([, r]) => !r.oculta && !motivoBloqueioEquip(classe, r, true) && nivelRequeridoEquip(r) <= Math.max(5, nvMon));
    if (foco) {
      const filtradas = cands.filter(([, r]) => casaFoco(r));
      if (filtradas.length) cands = filtradas;
    }
    if (!cands.length) return null;
    const [idRec,baseRec]=cands[Math.floor(rnd()*cands.length)];
    const nivelReq=Math.min(nvMon,Math.max(1,nivelRequeridoEquip(baseRec)));
    const item={
      id:'gen_'+Date.now().toString(36)+'_'+Math.floor(rnd()*1e9).toString(36),
      slot:baseRec.slot,tipoEquip:tipoEquipDe(baseRec),nivelReq,raridade,
      oficina:baseRec.oficina,base:baseRec.base||'ferro',generalista:true,
      aprimoramento:0,origem:'Drop · '+mon.nome+' (Nv '+nvMon+')'
    };
    if(baseRec.classe)item.classe=baseRec.classe;
    if(baseRec.visual)item.visual={...baseRec.visual};
    if(nvMon<NIVEL_VARIACAO){
      // Mesma peça da oficina; a raridade diz o quanto ela chega perto do máximo da faixa.
      const q=raridade==='comum'?0.3:raridade==='incomum'?0.65:1;
      item.receita=idRec;item.nome=baseRec.nome;
      item.atributos=Object.fromEntries(Object.entries(baseRec.atributos).map(([k,[lo,hi]])=>{const v=lo+(hi-lo)*q;return [k,k==='vida'?Math.round(v):Math.round(v*1000)/1000];}));
    }
    return parearItem(item);
  }

  function sortearReliquia(p, tipoMonstro, rnd, simular = false, bonusSorte = 1, zonaId = null, soReliquia = false) {
    const tab = DROP_RELIQUIAS[tipoMonstro];
    const nvMon = (MONSTROS[tipoMonstro] && MONSTROS[tipoMonstro].nivel) || 1;
    let item = null;
    if (tab && tab.length) {
      let escolhida = null;
      for (const d of tab) {
        const mapaClasse = d.porClasse && RELIQUIA_CLASSE[d.porClasse];
        const candId = (mapaClasse && p && mapaClasse[p.classe]) || d.id;
        const candRel = RELIQUIAS[candId];
        if (!candRel || nivelRequeridoEquip(candRel) > nvMon) continue;
        if (rnd() < Math.min(0.5, d.chance * (bonusSorte || 1)) && !escolhida) {
          escolhida = candId;
        }
      }
      if (escolhida && RELIQUIAS[escolhida]) {
        const r = RELIQUIAS[escolhida];
        const atribBase = {};
        for (const [k, [a, b]] of Object.entries(r.atributos)) {
          const v = a + rnd() * (b - a);
          atribBase[k] = (k === 'vida' || k === 'matiz' || k === 'energia') ? Math.round(v) : Math.round(v * 1000) / 1000;
        }
        const atrib = atribBase;

        const seqRel = (p && p.inventario && Array.isArray(p.inventario.itens)) ? p.inventario.itens.length : 0;
        item = {
          id: 'rel_' + Date.now().toString(36) + '_' + seqRel + '_' + Math.floor(rnd() * 1e9).toString(36) + '_' + escolhida,
          reliquia: escolhida, nome: r.nome, slot: r.slot, tipoEquip: tipoEquipDe(r), raridade: r.raridade, oficina: r.oficina, base: r.base,
          atributos: atrib, aprimoramento: 0, origem: r.origem,
        };
        if (r.visual) item.visual = { ...r.visual };
        item.generalista=true;
        if (r.conjunto) item.conjunto = r.conjunto;
        item=parearItem(item);
      }
    }
    if (!item && !soReliquia) item = sortearEquipamentoMonstro(p, tipoMonstro, rnd, bonusSorte, zonaId);
    if (!item) return null;
    if (!simular && p && p.inventario) {
      if (itensNaMochila(p) >= MAX_MOCHILA) return null; // mochila cheia (30/30)
      p.inventario.itens = p.inventario.itens || [];
      p.inventario.itens.push(item);
    }
    return item;
  }

  const SLOTS = {
    elmo: 'Elmo',
    armadura: 'Armadura',
    capa: 'Capa',
    botas: 'Botas',
    arma: 'Arma',
    secundaria: 'Mão secundária',
    anel: 'Anel I',
    anel2: 'Anel II',
    amuleto: 'Amuleto',
  };

  const OFICINAS = {
    ferreiro: {
      nome: 'Ferreiro', npc: 'Bigorna · Ferreiro', verbo: 'Forjar',
      desc: 'Armas de metal intermediárias (espadas, machados, alabardas, montantes, martelos e adagas).',
      especialidade: 'Guardião (armas pesadas) · Lâmina (adagas)',
      ondeMateriais: 'Minere Ferro, Cobre, Rubro, Âmbar, Sal e Ametista. Monstros soltam Pó cinza, Escamas, Carvão e Núcleos.',
      dicaClasse: {
        guardiao: 'Forje aqui todas as suas Armas Pesadas. Para Armaduras Pesadas e Escudos vá ao Armoreiro Torin.',
        lamina:   'Forje aqui suas Adagas. Para roupas de couro e capas vá à Artesã Lira; joias ficam na Joalheira Vera.',
        atirador: 'O Ferreiro só forja armas de metal. Procure o Escultor Gael (Arcos), Artesã Lira (Couro/Aljavas) e Joalheira Vera.',
        tecelao:  'O Ferreiro só forja armas de metal. Procure o Escultor Gael (Cajados/Focos), Artesã Lira (Tecido) e Joalheira Vera.',
      },
    },
    armoreiro: {
      nome: 'Armoreiro', npc: 'Armoreiro Torin', verbo: 'Forjar',
      desc: 'Armaduras pesadas de metal (couraças, placas, elmos, botas/grevas) e escudos para a linha de frente.',
      especialidade: 'Guardião (armaduras pesadas, elmos, botas de metal e escudos)',
      ondeMateriais: 'Minere Ferro, Cobre, Rubro, Âmbar e Sal nos veios (Minerador) e derrote monstros de metal/rocha.',
      dicaClasse: {
        guardiao: 'Sua oficina de defesa! Forje Couraças, Placas, Elmos pesados, Grevas e Escudos sem precisar upar profissão de craft.',
        lamina:   'Armaduras pesadas são exclusivas de Guardião. Procure a Artesã Lira para roupas de couro.',
        atirador: 'Armaduras pesadas são exclusivas de Guardião. Procure a Artesã Lira para roupas de couro e aljavas.',
        tecelao:  'Armaduras pesadas são exclusivas de Guardião. Procure a Artesã Lira para vestes de tecido.',
      },
    },
    escultor: {
      nome: 'Escultor', npc: 'Escultor Gael', verbo: 'Esculpir',
      desc: 'Armas de madeira e cristal (arcos e cajados) e focos arcanos (grimórios e orbes).',
      especialidade: 'Atirador (arcos) · Tecelão (cajados, grimórios, orbes) · Lâmina (orbes)',
      ondeMateriais: 'Minere Ferro, Âmbar, Sal, Ametista e Cristal. Monstros das cidades e dungeons soltam Pó de luz, Pérolas e Essências.',
      dicaClasse: {
        guardiao: 'O Escultor faz arcos, cajados e focos. Para Joias visite a Joalheira Vera; para armas/escudos vá ao Ferreiro e Armoreiro.',
        lamina:   'Aqui você esculpe Orbes para mão secundária. Suas adagas ficam no Ferreiro e roupas na Artesã Lira.',
        atirador: 'Aqui você esculpe todos os seus Arcos! Para roupas de couro e aljavas visite a Artesã Lira.',
        tecelao:  'Oficina principal de armas! Esculpa Cajados, Grimórios e Orbes. Suas vestes ficam na Artesã Lira e joias na Joalheira Vera.',
      },
    },
    alfaiate: {
      nome: 'Alfaiate', npc: 'Artesã Lira', verbo: 'Costurar',
      desc: 'Roupas de Couro (Lâmina e Atirador), Vestes de Tecido (Tecelão), Aljavas (Atirador) e Capas para todas as classes.',
      especialidade: 'Lâmina e Atirador (couro) · Atirador (aljavas) · Tecelão (tecido) · Todas (capas)',
      ondeMateriais: 'Derrote monstros na Clareira/Bosque (Pó cinza e Tinta), Brasaforte (Escamas), Solária (Lascas e Pó de luz) e Vespéria (Seda e Essência).',
      dicaClasse: {
        guardiao: 'Aqui você costura Capas (para todas as classes). Suas armaduras pesadas ficam no Armoreiro Torin.',
        lamina:   'Sua oficina de armaduras! Costure Gibões de Couro, Capuzes, Botas leves e Capas.',
        atirador: 'Sua oficina de armaduras! Costure Gibões de Couro, Capuzes, Botas leves, Aljavas e Capas.',
        tecelao:  'Sua oficina de vestes! Costure Túnicas, Mantos, Capuzes Arcanos, Coroas, Botas de tecido e Capas.',
      },
    },
    joalheiro: {
      nome: 'Joalheiro', npc: 'Joalheira Vera', verbo: 'Lapidar',
      desc: 'Anéis, Amuletos e Pingentes lapidados com gemas e matizes — utilizáveis por todas as classes.',
      especialidade: 'Todas as classes (Anéis e Amuletos com crítico, vida, defesa e pontos de matiz)',
      ondeMateriais: 'Minere Cobre, Rubro, Âmbar, Sal, Ametista e Cristal (Minerador) e colete Pérolas, Pó de luz e Essências de monstros.',
      dicaClasse: {
        guardiao: 'Lapide Anéis da Maré/Brasa e Amuletos de Âmbar para ganhar vida, redução de dano e pontos de matiz.',
        lamina:   'Lapide Anéis de Ametista/Brasa e Pingentes para turbinar seu crítico e dano.',
        atirador: 'Lapide Anéis de Crítico e Pingentes de Cristal para potencializar seus disparos.',
        tecelao:  'Lapide Amuletos e Anéis de Matiz para ampliar o poder elemental das suas magias.',
      },
    },
  };

  // força das peças de oficina (ver o ajuste depois de RECEITAS): teto e piso sobre o drop raro do mesmo nível
  const OFICINA = { teto: 0.95, piso: 0.86, nivelInicial: 11, conjunto: 0.35 };
  const CONJUNTOS = {
    ferro:   { nome: 'Conjunto de Ferro',     cor: 'neutro',  niveis: [{ pecas: 2, bonus: { vida: 12 } }, { pecas: 3, bonus: { vida: 16, reducao: 0.03 } }, { pecas: 4, bonus: { vida: 24, reducao: 0.05, dano: 0.05 } }, { pecas: 6, bonus: { vida: 24, reducao: 0.05, dano: 0.05, energia: 1 } }] },
    leve:    { nome: 'Conjunto do Viajante',  cor: 'neutro',  niveis: [{ pecas: 2, bonus: { vida: 10, critico: 0.03 } }, { pecas: 3, bonus: { vida: 18, critico: 0.06, dano: 0.05 } }, { pecas: 6, bonus: { vida: 18, critico: 0.06, dano: 0.05, energia: 1 } }] },
    brasa:   { nome: 'Conjunto de Brasaforte', cor: 'rubro',  niveis: [{ pecas: 2, bonus: { dano: 0.06, critico: 0.03 } }, { pecas: 3, bonus: { dano: 0.12, critico: 0.06 } }, { pecas: 6, bonus: { dano: 0.12, critico: 0.06, energia: 1 } }] },
    solaria: { nome: 'Conjunto de Solária',   cor: 'aureo',   niveis: [{ pecas: 2, bonus: { vida: 16, dano: 0.04 } }, { pecas: 3, bonus: { vida: 26, dano: 0.08, energia: 1 } }, { pecas: 6, bonus: { vida: 26, dano: 0.08, energia: 2 } }] },
    mare:    { nome: 'Conjunto da Maré',      cor: 'anil',    niveis: [{ pecas: 2, bonus: { vida: 18, reducao: 0.04 } }, { pecas: 3, bonus: { vida: 30, reducao: 0.07, energia: 1 } }, { pecas: 6, bonus: { vida: 30, reducao: 0.07, energia: 2 } }] },
    sombra:  { nome: 'Conjunto das Sombras',  cor: 'violeta', niveis: [{ pecas: 2, bonus: { critico: 0.04, dano: 0.05 } }, { pecas: 3, bonus: { critico: 0.08, dano: 0.10, energia: 1 } }, { pecas: 6, bonus: { critico: 0.08, dano: 0.10, energia: 2 } }] },
    colosso: { nome: 'Conjunto do Colosso',   cor: 'rubro',    niveis: [{ pecas: 2, bonus: { vida: 28, reducao: 0.04 } }, { pecas: 3, bonus: { vida: 48, reducao: 0.07, energia: 1 } }, { pecas: 6, bonus: { vida: 48, reducao: 0.07, energia: 2 } }] },
    prisma:  { nome: 'Conjunto do Prisma',    cor: 'lendario', niveis: [{ pecas: 2, bonus: { vida: 36, dano: 0.08, critico: 0.04 } }, { pecas: 3, bonus: { vida: 60, dano: 0.14, critico: 0.07, energia: 1 } }, { pecas: 6, bonus: { vida: 60, dano: 0.14, critico: 0.07, energia: 2 } }] },
  };

  // Bônus de conjunto de oficina: pequeno, para somar com as peças sem passar do drop raro. Energia só com 6 peças.
  for (const id of ['ferro','leve','brasa','solaria','mare','sombra','colosso']) for (const n of CONJUNTOS[id].niveis) {
    for (const [k,v] of Object.entries(n.bonus)) {
      if (k==='energia') { if (n.pecas<6) delete n.bonus.energia; else n.bonus.energia=1; }
      else n.bonus[k]=k==='vida'?Math.max(1,Math.round(v*OFICINA.conjunto)):Math.max(.005,Math.round(v*OFICINA.conjunto*200)/200);
    }
  }

  // Arsenal • ordem persistente dos códigos PX e efeitos de 8 peças.
  const seriesPX = [
    [10,"Guardião Silvestre","da Seiva",[{"vida":4},{"vida":8,"reducao":0.03},{"vida":12,"reducao":0.04,"energia":1}],"Ao terminar o turno sem se mover, recupera 3% da vida máxima."],
    [15,"Ossos do Abismo","da Ossada",[{"dano":0.04},{"dano":0.07,"vida":5},{"dano":0.1,"vida":8,"energia":1}],"O primeiro golpe em alvo ferido por turno cura 6% do dano causado."],
    [20,"Glacial Eterno","da Geada",[{"reducao":0.02},{"reducao":0.04,"vida":10},{"reducao":0.06,"vida":13,"energia":1}],"O primeiro ataque por turno contra alvo com frio, congelado ou lento concede escudo de 4% da vida."],
    [25,"Tempestade Celestial","do Trovão",[{"critico":0.02},{"critico":0.04,"dano":0.04},{"critico":0.06,"dano":0.06,"energia":1}],"O primeiro crítico da rodada devolve 1 de energia."],
    [30,"Senhor Carmesim","da Hemorragia",[{"dano":0.04},{"dano":0.07,"vida":10},{"dano":0.1,"vida":16,"energia":1}],"O primeiro golpe de cada turno faz o alvo sangrar: 12% do dano causado por turno, por 2 turnos."],
    [35,"Coração Vulcânico","da Caldeira",[{"dano":0.04},{"dano":0.07,"vida":12},{"dano":0.1,"vida":19,"energia":1}],"A cada três turnos aplica duas brasas aos inimigos adjacentes."],
    [40,"Diamante Imperial","da Lapidação",[{"reducao":0.02},{"reducao":0.04,"vida":20},{"reducao":0.06,"vida":27,"energia":1}],"Uma vez por luta, abaixo de 30% de vida recebe escudo de 25%."],
    [40,"Eclipse Sombrio","do Eclipse",[{"critico":0.02},{"critico":0.04,"dano":0.04},{"critico":0.06,"dano":0.06,"energia":1}],"Causa 12% mais dano direto a inimigos envenenados."],
    [45,"Divindade Solar","da Aurora",[{"vida":18},{"vida":36,"reducao":0.03},{"vida":54,"reducao":0.04,"energia":1}],"A primeira cura efetiva de cada turno concede ao alvo 20% do valor em escudo."],
    [45,"Maré de Mercúrio","da Maré Prateada",[{"reducao":0.02},{"reducao":0.04,"vida":23},{"reducao":0.06,"vida":30,"energia":1}],"Após bloquear, ganha 1 energia no próximo turno, uma vez por rodada."],
    [45,"Espinhos de Jade","do Espinheiro",[{"critico":0.02},{"critico":0.04,"dano":0.04},{"critico":0.06,"dano":0.06,"energia":1}],"O primeiro crítico por turno aplica duas doses de veneno."],
    [47,"Fornalha Negra","do Alto-Forno",[{"reducao":0.02},{"reducao":0.04,"vida":24},{"reducao":0.06,"vida":31,"energia":1}],"Ao sofrer dano corpo a corpo, aplica uma brasa ao agressor uma vez por turno."],
    [47,"Corte da Lua","do Crescente",[{"critico":0.02},{"critico":0.04,"dano":0.04},{"critico":0.06,"dano":0.06,"energia":1}],"Após mover três casas, ganha 10 pontos percentuais de crítico no próximo golpe do turno."],
    [47,"Relicário Coral","do Recife",[{"vida":19},{"vida":38,"reducao":0.03},{"vida":56,"reducao":0.04,"energia":1}],"Ao encerrar o turno perto de um aliado, ambos recuperam 3% da vida máxima."],
    [50,"Dragão Ancestral","da Escama Real",[{"critico":0.02},{"critico":0.04,"dano":0.04},{"critico":0.06,"dano":0.06,"energia":1}],"Críticos causam 15% mais dano contra chefes."],
    [50,"Catedral de Ônix","da Catedral",[{"reducao":0.02},{"reducao":0.04,"vida":25},{"reducao":0.06,"vida":33,"energia":1}],"A cada três turnos, anula a primeira perda de energia causada por inimigo."],
    [50,"Caçador das Dunas","do Vendaval",[{"dano":0.04},{"dano":0.07,"vida":17},{"dano":0.1,"vida":27,"energia":1}],"O primeiro ataque a quatro ou mais casas causa 15% mais dano por turno."],
    [52,"Coração de Rubi","da Pedra Rubra",[{"vida":21},{"vida":42,"reducao":0.03},{"vida":62,"reducao":0.04,"energia":1}],"Uma vez por luta, ao cair abaixo de 40% de vida, regenera 5% por três turnos."],
    [52,"Aranha do Breu","da Teia",[{"dano":0.04},{"dano":0.07,"vida":17},{"dano":0.1,"vida":28,"energia":1}],"A primeira armadilha ativada por rodada aplica duas doses de veneno."],
    [52,"Muralha de Sal","da Salina",[{"reducao":0.02},{"reducao":0.04,"vida":26},{"reducao":0.06,"vida":35,"energia":1}],"Se ficar imóvel, recebe 12% menos dano à distância até o próximo turno."],
    [54,"Trovão Azul","da Descarga",[{"critico":0.02},{"critico":0.04,"dano":0.04},{"critico":0.06,"dano":0.06,"energia":1}],"O primeiro crítico por turno atinge outro inimigo adjacente ao alvo por 20% do dano, sem novos efeitos."],
    [54,"Lótus de Cinzas","da Flor Cinzenta",[{"vida":22},{"vida":43,"reducao":0.03},{"vida":65,"reducao":0.04,"energia":1}],"A cada quatro turnos, a primeira cura remove uma queimadura do alvo."],
    [54,"Leviatã Abissal","da Fossa",[{"dano":0.04},{"dano":0.07,"vida":18},{"dano":0.1,"vida":29,"energia":1}],"Após puxar um alvo, o próximo golpe contra ele no turno causa 18% mais dano."],
    [55,"Vazio Astral","da Nebulosa",[{"dano":0.04},{"dano":0.07,"vida":18},{"dano":0.1,"vida":29,"energia":1}],"Alternar cores em dois ataques consecutivos aumenta o segundo em 15%, uma vez por turno."],
    [55,"Fortaleza de Diamante","do Cristal Azul",[{"reducao":0.02},{"reducao":0.04,"vida":28},{"reducao":0.06,"vida":37,"energia":1}],"Ao perder um escudo por dano, recupera 5% da vida máxima a cada três turnos."],
    [55,"Víbora de Vidro","da Serpente",[{"critico":0.02},{"critico":0.04,"dano":0.04},{"critico":0.06,"dano":0.06,"energia":1}],"Contra alvos com cinco doses de veneno, ganha 12 pontos percentuais de crítico."],
    [57,"Rei da Caldeira","do Magma Branco",[{"dano":0.04},{"dano":0.07,"vida":19},{"dano":0.1,"vida":30,"energia":1}],"Explosões de brasas espalham uma brasa a inimigos adjacentes, sem reação em cadeia."],
    [57,"Oráculo da Meia-Noite","do Presságio",[{"vida":23},{"vida":46,"reducao":0.03},{"vida":68,"reducao":0.04,"energia":1}],"Uma vez a cada três turnos, 30% da cura excedente vira escudo limitado a 8% da vida."],
    [57,"Legião do Cometa","da Estrela Cadente",[{"critico":0.02},{"critico":0.04,"dano":0.04},{"critico":0.06,"dano":0.06,"energia":1}],"Após um salto, o primeiro ataque do turno recupera 1 de energia se acertar."],
    [60,"Soberano do Prisma","do Prisma Real",[{"dano":0.04},{"dano":0.07,"vida":20},{"dano":0.1,"vida":32,"energia":1}],"Usar três cores diferentes concede 15% de dano no próximo turno, com intervalo de três turnos."],
    [60,"Trono da Noite Eterna","da Noite Eterna",[{"reducao":0.02},{"reducao":0.04,"vida":30},{"reducao":0.06,"vida":40,"energia":1}],"Uma vez por luta, ao cair abaixo de 25% de vida reduz o dano recebido pela metade por uma rodada."],
    [60,"Fênix de Diamante","da Fênix",[{"vida":24},{"vida":48,"reducao":0.03},{"vida":72,"reducao":0.04,"energia":1}],"Uma vez por luta, ao sobreviver a um golpe abaixo de 20% de vida, recupera 15% e remove o veneno."]
  ];
  const modelosPX = [
    ["Elmo",{"vida":58,"reducao":0.05}],
    ["Couraça",{"vida":102,"reducao":0.09}],
    ["Grevas",{"vida":50,"dano":0.05}],
    ["Máscara",{"critico":0.05,"vida":36}],
    ["Gibão",{"vida":70,"dano":0.08}],
    ["Botas",{"critico":0.04,"dano":0.05}],
    ["Diadema",{"critico":0.05,"vida":32}],
    ["Túnica",{"vida":55,"dano":0.09}],
    ["Sandálias",{"reducao":0.03,"dano":0.05}],
    ["Montante",{"dano":0.32,"vida":52}],
    ["Adaga",{"dano":0.14,"critico":0.05}],
    ["Arco longo",{"dano":0.31,"critico":0.07}],
    ["Cajado",{"dano":0.3,"critico":0.07}],
    ["Escudo",{"vida":85,"reducao":0.1}],
    ["Orbe",{"dano":0.1,"critico":0.06}],
    ["Aljava",{"dano":0.11,"critico":0.05}],
    ["Grimório",{"vida":44,"dano":0.08}],
    ["Anel",{"dano":0.07,"critico":0.03}],
    ["Capa",{"vida":52,"reducao":0.04}],
    ["Amuleto",{"reducao":0.035,"vida":34}],
    ["Martelo",{"dano":0.28,"reducao":0.07}],
    ["Kukri",{"dano":0.16,"critico":0.03}],
    ["Arco curto",{"dano":0.26,"critico":0.11}],
    ["Cetro",{"dano":0.26,"vida":66}],
    ["Sinete",{"vida":46,"reducao":0.03}],
    ["Aliança",{"critico":0.045,"dano":0.04}],
    ["Solitário",{"critico":0.05,"vida":25}],
    ["Sobreveste",{"reducao":0.03,"dano":0.05}],
    ["Pelerine",{"critico":0.05,"vida":35}],
    ["Medalhão",{"critico":0.04,"dano":0.06}]
  ];
  const ARSENAL = [];
  const tiposPX = 'pesada pesada pesada couro couro couro tecido tecido tecido arma_pesada adagas arco cajado escudo orbe aljava grimorio livre livre livre arma_pesada adagas arco cajado livre livre livre livre livre livre'.split(' ');
  for (const [i,[nivelReq,nome,sufixo,bonus,efeito]] of seriesPX.entries()) {
    const conjunto = 'px'+i;
    const niveis = bonus.map((b,k)=>({pecas:2*k+2,bonus:b}));
    niveis.push({pecas:8,bonus:bonus[2],efeito,indice:i});
    CONJUNTOS[conjunto] = {nome,cor:'neutro',niveis};
    for (const [j,[prefixo,base]] of modelosPX.entries()) {
      if (nivelReq < 45 && j>=20) break;
      const tipoEquip = tiposPX[j];
      const slot = j<9 ? ['elmo','armadura','botas'][j%3] : j<13 || (j>=20 && j<=23) ? 'arma' : j<17 ? 'secundaria' : [18,27,28].includes(j) ? 'capa' : [19,29].includes(j) ? 'amuleto' : 'anel';
      const oficina = ['anel','amuleto'].includes(slot) ? 'joalheiro' : tipoEquip==='pesada' ? 'armoreiro' : j<9 || slot==='capa' ? 'alfaiate' : ['arma_pesada','adagas','escudo'].includes(tipoEquip) ? 'ferreiro' : 'escultor';
      const atributos = {};
      for (const [k,v] of Object.entries(base)) {
        const escala = v<1 ? 100 : 1;
        atributos[k]=Math.max(1,Math.round(v*escala*nivelReq/60))/escala;
      }
      const codigo='PX'+String(ARSENAL.length+1).padStart(3,'0');
      const item={generalista:true,codigo,nome:prefixo+' '+sufixo,conjunto,nivelReq,slot,tipoEquip,oficina,base:'cristal',atributos,aprimoramento:0};

      if (oficina!=='joalheiro') item.visual={id:codigo,cor:'px_'+i};
      ARSENAL.push(item);
    }
  }
  const RUNAS_ITEM = {};
  for (const [cor,nome,k,valores] of [
    ['rubro','Rubra','dano',[.02,.04,.06]],['anil','Anil','reducao',[.015,.03,.045]],
    ['aureo','Áurea','vida',[16,32,48]],['violeta','Violeta','critico',[.015,.03,.045]]
  ]) for(const [i,tamanho] of ['pequena','média','grande'].entries()){
    // A chave original continua válida para runas médias, inclusive no estoque.
    const id='runa_'+cor+(i===1?'':'_'+tamanho);
    RUNAS_ITEM[id]={nome:'Runa '+nome+' '+tamanho,cor,tamanho,bonus:{matiz:[3,5,8][i],[k]:valores[i]}};
  }
  Object.assign(MATERIAIS,RUNAS_ITEM);
  const GENERALISTAS = [
    ['Capa do Vazio','capa',{vida:50,reducao:0.03}],
    ['Anel do Vazio','anel',{dano:0.05,critico:0.025}],
    ['Medalhão do Vazio','amuleto',{vida:34,dano:0.04}]
  ].map(([nome,slot,atributos])=>({nome,slot,atributos,base:'cristal',oficina:slot==='capa'?'alfaiate':'joalheiro',
    tipoEquip:'livre',generalista:true,nivelReq:40,aprimoramento:0,...(slot==='capa'?{visual:{id:'capaLonga',cor:'neutro'}}:{})}));

  function engastar(p,id,runa) {
    const it=p.inventario.itens.find(i=>i.id===id);
    if (!it?.generalista) return 'Escolha um equipamento generalista.';
    if (runa!==null && (typeof runa!=='string'||!Object.hasOwn(RUNAS_ITEM,runa))) return 'Runa inválida.';
    if ((it.runa||null)===runa) return 'O engaste já está assim.';
    if (runa && !(p.inventario.materiais[runa]>=1)) return 'Falta essa runa.';
    const pronto=aplicarRuna(it,runa);
    if(it.runa) adicionarMaterial(p,it.runa,1);
    if(runa) adicionarMaterial(p,runa,-1);
    for(const k of ['matiz','cor','runa','potenciaRuna'])delete it[k];
    Object.assign(it,pronto);
    return null;
  }

  function aplicarRuna(item,runa){
    const baseEngaste={...(item.baseEngaste||item.atributos)};
    delete baseEngaste.matiz;
    const it={...item,generalista:true,baseEngaste,atributos:{...baseEngaste}};
    for(const k of ['matiz','cor','runa','potenciaRuna'])delete it[k];
    if(runa && Object.hasOwn(RUNAS_ITEM,runa)){
      const def=RUNAS_ITEM[runa];
      it.runa=runa;it.matiz=it.cor=def.cor;
      for(const [k,v] of Object.entries(def.bonus))it.atributos[k]=Math.round(((baseEngaste[k]||0)+v)*10000)/10000;
    }
    if(it.visual)it.visual={...it.visual,cor:it.matiz||'neutro'};
    return it;
  }

  // A referência PX só fornece o modelo e os atributos. O drop avulso não completa conjuntos.
  function parearItem(item) {
    const nivel=nivelRequeridoEquip(item),tipo=tipoEquipDe(item);
    const px=item.codigo&&ARSENAL.find(a=>a.codigo===item.codigo);
    const fonte=RECEITAS[item.receita]||RELIQUIAS[item.reliquia];
    const acessorio=!px&&!fonte&&GENERALISTAS.find(i=>i.nome===item.nome&&i.nivelReq===nivel&&i.slot===item.slot);
    const it={...item};
    let base;
    if(px||acessorio)base={...(px||acessorio).atributos};
    else if(fonte){
      base={};
      for(const [k,[lo,hi]] of Object.entries(fonte.atributos)){
        const v=(item.baseEngaste||item.atributos||{})[k];
        base[k]=Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):lo;
      }
    } else {
      const modelos=ARSENAL.filter(a=>a.tipoEquip===tipo&&a.slot===item.slot);
      const ref=modelos.find(a=>a.nivelReq===nivel)||modelos.filter(a=>a.nivelReq<=nivel).at(-1)||modelos[0];
      if(!ref)return item;
      it.referenciaPX=ref.codigo;
      it.nome=ref.nome+' · Avulso';
      if(ref.visual)it.visual={...ref.visual};
      const f=nivel/ref.nivelReq;
      base=Object.fromEntries(Object.entries(ref.atributos).map(([k,v])=>[k,k==='vida'?Math.max(1,Math.round(v*f)):Math.max(.001,Math.round(v*f*1000)/1000)]));
    }
    it.baseEngaste=base;
    return aplicarRuna(it,item.runa);
  }

  // Missões do dia: três por dia, em todos os níveis. O XP vai de 11% do nível (até o Nv 15) a 22% (do 35 em diante), subindo aos poucos. Contam sozinhas e renovam à meia-noite de Brasília.
  // Evento: tipo do monstro vencido, 'minerar', 'bau' ou 'grupo' (venceu uma luta contra 2 ou mais).
  const GOTA_TAREFA = 1, GOTA_TODAS = 2, GOTA_CONQUISTA = 3;
  function contratos(p,agora=Date.now(),evento=null) {
    const dia=new Date(agora-10800000).toISOString().slice(0,10);
    const est=p.estado_servidor ||= {}, indice=Math.floor((agora-10800000)/86400000), nivel=p.nivel||1;
    const d=est.diarias?.dia===dia?est.diarias:{dia,nv:nivel,min:nivel<30?Math.max(1,nivel-5):Math.max(22,nivel-8),cacadas:0,veios:0,tipos:[],pagos:[]};
    if(evento) {
      est.diarias=d;
      const M=MONSTROS[evento];
      if(evento==='minerar') d.veios=Math.min(5,d.veios+1);
      else if(evento==='bau') d.baus=Math.min(2,(d.baus||0)+1);
      else if(evento==='grupo') d.grupos=Math.min(3,(d.grupos||0)+1);
      else if(M?.nivel>=d.min) {
        d.cacadas=Math.min(12,d.cacadas+1);
        if(!d.tipos.includes(evento)&&d.tipos.length<4) d.tipos.push(evento);
        if(M.chefe||M.minichefe) d.chefes=Math.min(2,(d.chefes||0)+1);
      }
    }
    // o nível do dia fica guardado: subir de nível no meio não troca a tarefa
    const nv=d.nv??nivel, cedo=nv<9;
    const segunda=!cedo&&indice%2?['Abra baús no mapa ou em dungeons',d.baus||0,2]:['Extraia minérios',d.veios,3+indice%3];
    const terceira=!cedo&&indice%3===1?['Vença lutas contra 2 ou mais monstros',d.grupos||0,3]
      :!cedo&&indice%3===2?['Derrote minichefes ou chefes · Nv '+d.min+'+',d.chefes||0,nv<30?1:2]
      :['Espécies diferentes · Nv '+d.min+'+',d.tipos.length,cedo?3:3+indice%2];
    return [['Derrote monstros · Nv '+d.min+'+',d.cacadas,8+indice%5],segunda,terceira]
      .map(([nome,feito,meta],id)=>({nome,feito:Math.min(meta,feito),meta,id,dia,pago:d.pagos.includes(id),
        xp:Math.round(Math.min(xpBase(nivel),xpParaSubir(nivel))*[.04,.02,.05][id]*(1+Math.min(1,Math.max(0,(nivel-15)/20)))),moedas:nivel*(id+3),
        }));
  }
  function receberContrato(p,id,dia,agora) {
    const t=contratos(p,agora).find((q)=>q.id===id&&q.dia===dia), est=p.estado_servidor;
    if(!t||t.pago||t.feito<t.meta) return {erro:'Essa missão do dia não está pronta.'};
    est.diarias.pagos.push(t.id);
    const gotas=GOTA_TAREFA+(est.diarias.pagos.length===3?GOTA_TODAS:0);
    est.gotas=(est.gotas||0)+gotas;
    p.inventario.moedas=(p.inventario.moedas||0)+t.moedas;
    registrarProgressoMissao(p,'contrato');
    const subiu=ganharXp(p,t.xp);
    return {mensagem:'Missão do dia entregue · +'+t.xp+' XP · +'+t.moedas+' moedas · +'+gotas+(gotas>1?' gotas de cor':' gota de cor'),xp:t.xp,moedas:t.moedas,gotas,subiu};
  }
  // Gotas de cor: vêm das missões do dia e das conquistas e só compram aparência.
  function trocarGotas(p,id) {
    const k=Object.hasOwn(COSMETICOS,id)?COSMETICOS[id]:null, est=p.estado_servidor ||= {}, c=est.cosmeticos ||= {tem:[],usa:{}};
    if(!k?.gotas) return {erro:'Esse visual não está à venda.'};
    if((c.tem ||= []).includes(id)) return {erro:'Você já tem esse visual.'};
    if((est.gotas||0)<k.gotas) return {erro:'Faltam '+(k.gotas-(est.gotas||0))+' gotas de cor.'};
    est.gotas-=k.gotas; c.tem.push(id); usarCosmetico(p,k.tipo,id);
    return {id,nome:k.nome};
  }

  // ---------- Conquistas: cada uma dá um título e 3 gotas de cor. Nada aqui muda a força do personagem. ----------
  // conta(ev, d, p): quanto somar em cada acontecimento. valor(p): lido direto da ficha, então vale para trás.
  const chefeComum = (M) => !!M?.chefe && !M.raid, temItem = (p, f) => ((p.inventario?.itens || []).some(f) ? 1 : 0), zonas = (p) => p.estado_servidor?.tps_desbloqueados || {};
  const matar = (f = () => true) => (ev, d) => (ev === 'matar' && f(MONSTROS[d.tipo] || {}) ? 1 : 0), acao = (...evs) => (ev) => (evs.includes(ev) ? 1 : 0), vitoria = (f) => (ev, d, p) => (ev === 'luta' && d.venceu && f(d, p) ? 1 : 0);
  const noNivel = (d, p, folga) => d.tipos.some((t) => MONSTROS[t]?.chefe && MONSTROS[t].nivel >= (p.nivel || 1) - folga);
  // antes: na tela, só aparece depois da anterior; a contagem corre desde o começo.
  const CONQUISTAS = [
    { id: 'mata1', nome: 'Primeiras pinceladas', desc: 'Derrote 25 monstros.', meta: 25, titulo: 'Primeira Cor', conta: matar() },
    { id: 'mata2', antes: 'mata1', nome: 'Limpando a tela', desc: 'Derrote 500 monstros.', meta: 500, titulo: 'Contra o Cinza', conta: matar() },
    { id: 'mata3', antes: 'mata2', nome: 'O cinza recua', desc: 'Derrote 2.500 monstros.', meta: 2500, titulo: 'Terror do Cinza', conta: matar() },
    { id: 'mata4', antes: 'mata3', nome: 'Tela limpa', desc: 'Derrote 8.000 monstros.', meta: 8000, titulo: 'Fim do Cinza', conta: matar() },
    { id: 'rubro', nome: 'Brincando com fogo', desc: 'Derrote 300 monstros de Rubro.', meta: 300, titulo: 'Chama Viva', cor: 'rubro', conta: matar((M) => M.cor === 'rubro') },
    { id: 'aureo', nome: 'Contra a luz', desc: 'Derrote 300 monstros de Áureo.', meta: 300, titulo: 'Luz do Meio-Dia', cor: 'aureo', conta: matar((M) => M.cor === 'aureo') },
    { id: 'anil', nome: 'Água fria', desc: 'Derrote 300 monstros de Anil.', meta: 300, titulo: 'Maré Alta', cor: 'anil', conta: matar((M) => M.cor === 'anil') },
    { id: 'violeta', nome: 'Antídoto', desc: 'Derrote 300 monstros de Violeta.', meta: 300, titulo: 'Veneno da Noite', cor: 'violeta', conta: matar((M) => M.cor === 'violeta') },
    { id: 'chefe1', nome: 'O dono da sala', desc: 'Derrote um chefe.', meta: 1, titulo: 'De Volta do Fundo', conta: matar(chefeComum) },
    { id: 'chefe2', antes: 'chefe1', nome: 'Porta por porta', desc: 'Derrote 25 chefes.', meta: 25, titulo: 'Lenda das Masmorras', conta: matar(chefeComum) },
    { id: 'chefe3', antes: 'chefe2', nome: 'Eles que se escondam', desc: 'Derrote 100 chefes.', meta: 100, titulo: 'Pesadelo dos Chefes', conta: matar(chefeComum) },
    { id: 'seco', nome: 'A seco', desc: 'Vença um chefe do seu nível sem usar poção.', meta: 1, titulo: 'Sem Uma Gota', conta: vitoria((d, p) => d.semPocao && noNivel(d, p, 3)) },
    { id: 'so', nome: 'Grupo de um', desc: 'Sem nenhum aliado, vença um chefe do seu nível ou maior.', meta: 1, titulo: 'Vale por Quatro', conta: vitoria((d, p) => d.grupo === 1 && noNivel(d, p, 0)) },
    { id: 'fio', nome: 'Essa foi perto', desc: 'Vença uma luta com menos de 5% da vida.', meta: 1, titulo: 'Por Um Fio', conta: vitoria((d) => d.vida > 0 && d.vida < 0.05) },
    { id: 'teima', nome: 'De novo!', desc: 'Perca 20 lutas e continue tentando.', meta: 20, titulo: 'Teimosia Pura', conta: (ev, d) => (ev === 'luta' && !d.venceu ? 1 : 0) },
    { id: 'cidades', nome: 'As quatro cores', desc: 'Visite Brasaforte, Maré Funda, Solária e Vespéria.', meta: 4, titulo: 'Pé na Estrada', valor: (p) => ['brasaforte', 'marefunda', 'solaria', 'vesperia'].filter((z) => zonas(p)[z]).length },
    { id: 'faixas', nome: 'Do raso ao fundo', desc: 'Vença o chefe das 6 faixas de nível das dungeons.', meta: 6, titulo: 'Mapa na Memória', valor: (p) => Object.keys(p.estado_servidor?.dungeons_feitas || {}).length },
    { id: 'bau1', nome: 'O que tem aqui?', desc: 'Abra 30 baús.', meta: 30, titulo: 'Faro de Tesouro', conta: acao('bau', 'bauDungeon') },
    { id: 'bau2', antes: 'bau1', nome: 'Nem a poeira sobra', desc: 'Abra 200 baús.', meta: 200, titulo: 'Nada Escapa', conta: acao('bau', 'bauDungeon') },
    { id: 'nv20', nome: 'A cor desperta', desc: 'Chegue ao nível 20.', meta: 20, titulo: 'Cor Desperta', valor: (p) => p.nivel || 1 },
    { id: 'nv40', antes: 'nv20', nome: 'A cor se firma', desc: 'Chegue ao nível 40.', meta: 40, titulo: 'Cor Profunda', valor: (p) => p.nivel || 1 },
    { id: 'nv60', antes: 'nv40', nome: 'O topo do reino', desc: 'Chegue ao nível 60.', meta: 60, titulo: 'Coração de Prisma', valor: (p) => p.nivel || 1 },
    { id: 'dias1', nome: 'Voltei', desc: 'Jogue em 7 dias diferentes. Não precisam ser seguidos.', meta: 7, titulo: 'Rosto Conhecido', valor: (p) => p.estado_servidor?.dias?.n || 0 },
    { id: 'dias2', antes: 'dias1', nome: 'Em casa', desc: 'Jogue em 30 dias diferentes. Não precisam ser seguidos.', meta: 30, titulo: 'Parte do Reino', valor: (p) => p.estado_servidor?.dias?.n || 0 },
    { id: 'mina1', nome: 'Primeira pedra', desc: 'Minere 100 veios.', meta: 100, titulo: 'Mão de Pedra', conta: acao('minerar') },
    { id: 'mina2', antes: 'mina1', nome: 'Mais fundo', desc: 'Minere 600 veios.', meta: 600, titulo: 'Coração da Montanha', conta: acao('minerar') },
    { id: 'forja1', nome: 'Cheiro de carvão', desc: 'Fabrique 15 peças.', meta: 15, titulo: 'Mão de Ferro', conta: acao('forjar') },
    { id: 'forja2', antes: 'forja1', nome: 'Fogo que não apaga', desc: 'Fabrique 60 peças.', meta: 60, titulo: 'Martelo de Prisma', conta: acao('forjar') },
    { id: 'mais5', nome: 'Até brilhar', desc: 'Tenha uma peça +5.', meta: 1, titulo: 'Brilho Próprio', valor: (p) => temItem(p, (i) => (i.aprimoramento || 0) >= 5) },
    { id: 'runa', nome: 'Encaixe perfeito', desc: 'Engaste uma runa em uma peça.', meta: 1, titulo: 'Alma de Runa', valor: (p) => temItem(p, (i) => !!i.runa) },
    { id: 'dia1', nome: 'Tarefa feita', desc: 'Receba 10 missões do dia.', meta: 10, titulo: 'Palavra Dada', conta: acao('contrato') },
    { id: 'dia2', antes: 'dia1', nome: 'Pode contar comigo', desc: 'Receba 60 missões do dia.', meta: 60, titulo: 'Palavra Cumprida', conta: acao('contrato') },
    { id: 'grupo1', nome: 'Mais gente, mais cor', desc: 'Vença 10 lutas em grupo.', meta: 10, titulo: 'Boa Companhia', conta: vitoria((d) => d.grupo > 1) },
    { id: 'grupo2', antes: 'grupo1', nome: 'Sempre juntos', desc: 'Vença 150 lutas em grupo.', meta: 150, titulo: 'Nunca a Sós', conta: vitoria((d) => d.grupo > 1) },
    { id: 'amigos', nome: 'Lista cheia', desc: 'Tenha 5 amigos na lista.', meta: 5, titulo: 'Rosto Amigo', valor: (p) => (p.estado_servidor?.amigos || []).length },
    { id: 'raid1', nome: 'Porta arrombada', desc: 'Vença uma raid.', meta: 1, titulo: 'Quebra-Raid', valor: (p) => Object.keys(p.estado_servidor?.conquistas?.raids || {}).length },
    { id: 'raid2', antes: 'raid1', nome: 'As quatro quedas', desc: 'Vença as quatro raids.', meta: 4, titulo: 'Coleção de Coroas', valor: (p) => Object.keys(p.estado_servidor?.conquistas?.raids || {}).length },
    { id: 'torre1', nome: 'Primeiros degraus', desc: 'Vença o andar 5 da Torre do Prisma.', meta: 5, titulo: 'Olhar Para Cima', valor: (p) => p.estado_servidor?.torre?.melhor || 0 },
    { id: 'torre2', antes: 'torre1', nome: 'Sem olhar para baixo', desc: 'Vença o andar 15 da Torre do Prisma.', meta: 15, titulo: 'Acima das Nuvens', valor: (p) => p.estado_servidor?.torre?.melhor || 0 },
    { id: 'torre3', antes: 'torre2', nome: 'Onde a cor nasce', desc: 'Vença o andar 25 da Torre do Prisma.', meta: 25, titulo: 'Topo do Prisma', valor: (p) => p.estado_servidor?.torre?.melhor || 0 },
    { id: 'torre_rei', nome: 'A semana foi sua', desc: 'Termine uma semana em primeiro no ranking da Torre.', meta: 1, titulo: 'Coroa da Torre', valor: (p) => p.estado_servidor?.torre?.coroas || 0 },
    { id: 'reino1', nome: 'Mão na tinta', desc: 'Ajude a devolver toda a cor a uma região cinza e receba o prêmio.', meta: 1, titulo: 'Pincel do Reino', valor: (p) => Object.keys(p.estado_servidor?.reino?.regioes || {}).length },
    { id: 'reino2', antes: 'reino1', nome: 'O cinza perdeu', desc: 'Ajude a devolver toda a cor às três regiões cinzas.', meta: 3, titulo: 'Cor de Volta', valor: (p) => Object.keys(p.estado_servidor?.reino?.regioes || {}).length },
    { id: 'mundo1', nome: 'Olha o tamanho disso', desc: 'Vença um chefão do mundo.', meta: 1, titulo: 'Terra de Gigantes', valor: (p) => Object.keys(p.estado_servidor?.chefoes || {}).length },
    { id: 'mundo2', antes: 'mundo1', nome: 'Um por região', desc: 'Vença os quatro chefões do mundo.', meta: 4, titulo: 'Derruba-Gigantes', valor: (p) => Object.keys(p.estado_servidor?.chefoes || {}).length },
  ];
  const conquistasDe = (p) => (p.estado_servidor ||= {}).conquistas ||= { n: {}, feitas: {} };
  function contarConquistas(p, evento, d = {}) {
    const c = conquistasDe(p); c.n ||= {}; c.feitas ||= {};
    if (evento === 'luta' && d.venceu) for (const t of d.tipos) if (MONSTROS[t]?.raid && !MONSTROS[t].mundial) (c.raids ||= {})[t] = 1;
    for (const k of CONQUISTAS) if (k.conta && !c.feitas[k.id]) { const n = k.conta(evento, d, p); if (n) c.n[k.id] = Math.min(k.meta, (c.n[k.id] || 0) + n); }
  }
  function progressoConquista(p, k) {
    const c = p.estado_servidor?.conquistas, feita = !!c?.feitas?.[k.id];
    return { feita, atual: feita ? k.meta : Math.min(k.meta, k.valor ? k.valor(p) : c?.n?.[k.id] || 0), meta: k.meta };
  }
  // Roda depois de cada ação: conta o dia de jogo e entrega o que ficou pronto.
  function avaliarConquistas(p, agora = Date.now()) {
    const est = p.estado_servidor ||= {}, dia = new Date(agora - 10800000).toISOString().slice(0, 10), novas = [];
    if (est.dias?.dia !== dia) est.dias = { dia, n: (est.dias?.n || 0) + 1 };
    const c = conquistasDe(p); c.feitas ||= {};
    for (const k of CONQUISTAS) if (!c.feitas[k.id] && progressoConquista(p, k).atual >= k.meta) {
      c.feitas[k.id] = dia; if (c.n) delete c.n[k.id];
      est.gotas = (est.gotas || 0) + GOTA_CONQUISTA; novas.push(k.id);
    }
    return novas;
  }
  const tituloTexto = (id) => (typeof id === 'string' && CONQUISTAS.find((k) => k.id === id)?.titulo) || '';
  function usarTitulo(p, id) {
    const est = p.estado_servidor ||= {};
    if (!id) { delete est.titulo; return { titulo: null }; }
    if (!tituloTexto(id) || !est.conquistas?.feitas?.[id]) return { erro: 'Você ainda não ganhou esse título.' };
    est.titulo = id;
    return { titulo: id };
  }
  // Baú perdido: moedas e poções. Equipamento só nos mapas de nível alto e com chance mínima, sempre épico ou mítico.
  // O ganho acompanha o menor entre o nível do mapa e o do jogador (+5): correr até o fim do mundo no Nv 1 não rende.
  const BAU_EPICO = 0.0015, BAU_MITICO = 0.0002, BAU_NV_EPICO = 45, BAU_NV_MITICO = 50;
  function premioBau(p, faixa, rnd) {
    const nivel = Number(p.nivel) || 1, nv = Math.min(faixa[1], nivel + 5);
    const ref = Object.entries(MONSTROS).filter(([k, m]) => MOEDAS_MONSTRO[k] && !m.chefe && !m.raid && !m.minichefe && !m.variante && m.nivel <= Math.max(1, nv)).sort((a, b) => b[1].nivel - a[1].nivel)[0];
    const [lo, hi] = (ref && MOEDAS_MONSTRO[ref[0]]) || [1, 2], media = (lo + hi) / 2;
    const premio = { moedas: 0, pocoes: 0, item: null }, r = rnd();
    if (r < 0.80) premio.moedas = Math.max(3, Math.round(media * (1.2 + rnd() * 1.6)));
    if (r >= 0.55) premio.pocoes = 1 + (rnd() < 0.25 ? 1 : 0);
    const alto = faixa[1] >= BAU_NV_EPICO && nivel >= 25, sorte = rnd();
    const raridade = !alto ? null : faixa[1] >= BAU_NV_MITICO && nivel >= 38 && sorte < BAU_MITICO ? 'lendario' : sorte < BAU_MITICO + BAU_EPICO ? 'epico' : null;
    if (raridade) {
      const L = ARSENAL.filter((it) => !motivoBloqueioEquip(p, it, true) && it.nivelReq >= NIVEL_VARIACAO && it.nivelReq <= nv), topo = Math.max(...L.map((it) => it.nivelReq));
      const bons = L.filter((it) => it.nivelReq >= topo - 5);
      if (bons.length) premio.item = pecaDoArsenal(bons[Math.floor(rnd() * bons.length)], raridade, 'Baú perdido', rnd);
    }
    return premio;
  }
  // Baús da dungeon: o do chefe (aparece onde ele caiu) e o da câmara do tesouro (abre quando os guardas dela caem).
  // Quem limpou a dungeon inteira tira mais do baú do chefe. Bem abaixo do próprio nível, o baú também rende pouco.
  // Prêmio cheio: CHEIOS por dia em cada dungeon, em qualquer nível dela. Depois disso o chefe e o baú dele dão só moedas e material.
  // Dungeon do dia: mais moedas e mais chance de peça; o primeiro baú traz ainda uma runa certa e gotas de cor.
  const BAU_DUNGEON = { PECA: 0.10, PECA_LIMPO: 0.20, PECA_RONDA: 0.06, RUNA: 0.10, LIMPO: 1.5, CHEIOS: 3, DIA_MOEDAS: 1.5, DIA_PECA: 1.5, DIA_GOTAS: 2, DIA_ABAIXO: 10 };
  function premiosDeHoje(p, zona, agora) {
    const dia = new Date(agora - 10800000).toISOString().slice(0, 10), d = p.estado_servidor?.dungeons_dia, hoje = d?.dia === dia ? d : { dia, n: {} };
    const feitos = Math.min(BAU_DUNGEON.CHEIOS, Number(hoje.n?.[zona]) || 0);
    return { hoje, feitos, total: BAU_DUNGEON.CHEIOS, restam: BAU_DUNGEON.CHEIOS - feitos, doDia: zona === dungeonDoDia(agora), extra: !hoje.extra };
  }
  function premioBauDungeon(p, { chefe, qual, limpo, evento, corRuna, cheio = true, doDia = false, primeiro = false }, rnd) {
    const m = MONSTROS[chefe], nv = m.nivel, [lo, hi] = MOEDAS_MONSTRO[chefe], sobra = Math.max(0, p.nivel - nv - 5), fator = Math.max(0.2, 1 - sobra * 0.08);
    const premio = { moedas: 0, pocoes: 0, item: null, runa: null, materiais: {}, gotas: 0 };
    doDia = doDia && cheio; primeiro = primeiro && doDia && nv >= p.nivel - BAU_DUNGEON.DIA_ABAIXO;
    if (qual === 'tesouro') {
      premio.moedas = Math.max(5, Math.round((lo + hi) / 2 * (0.3 + rnd() * 0.2) * (evento === 'cofre' ? 2 : 1) * fator));
      premio.pocoes = rnd() < 0.5 ? 1 : 0;
      return premio;
    }
    premio.moedas = Math.max(10, Math.round((lo + hi) / 2 * (0.6 + rnd() * 0.3) * (limpo ? BAU_DUNGEON.LIMPO : 1) * (evento === 'ronda' ? 1.25 : 1) * (doDia ? BAU_DUNGEON.DIA_MOEDAS : 1) * fator));
    const mat = (DROPS[chefe] || DROPS[m.baseTipo] || [])[0];
    if (mat) premio.materiais[mat.material] = Math.max(1, Math.round(sortear(rnd, mat.qtd) * fator));
    if (!cheio) return premio;
    premio.pocoes = 1 + (limpo ? 1 : 0);
    if (primeiro) { premio.gotas = BAU_DUNGEON.DIA_GOTAS; corRuna ||= MATIZES[Math.floor(rnd() * MATIZES.length)]; }
    if (corRuna && (rnd() < BAU_DUNGEON.RUNA * fator || primeiro)) premio.runa = 'runa_' + corRuna + (nv >= 40 ? '_grande' : nv >= 20 ? '' : '_pequena');
    if (rnd() < ((limpo ? BAU_DUNGEON.PECA_LIMPO : BAU_DUNGEON.PECA) + (evento === 'ronda' ? BAU_DUNGEON.PECA_RONDA : 0)) * (doDia ? BAU_DUNGEON.DIA_PECA : 1) * fator) {
      const teto = Math.min(nv, p.nivel), sorte = rnd();
      const raridade = nv >= 40 ? (sorte < 0.02 ? 'mitico' : sorte < 0.10 ? 'lendario' : sorte < 0.40 ? 'epico' : 'raro') : nv >= 30 ? (sorte < 0.25 ? 'epico' : 'raro') : sorte < 0.6 ? 'raro' : 'incomum';
      const L = ARSENAL.filter((it) => !motivoBloqueioEquip(p, it, true) && it.nivelReq <= teto && (teto < NIVEL_VARIACAO || it.nivelReq >= NIVEL_VARIACAO)), topo = Math.max(...L.map((it) => it.nivelReq));
      const bons = L.filter((it) => it.nivelReq >= topo - 5);
      if (bons.length) premio.item = pecaDoArsenal(bons[Math.floor(rnd() * bons.length)], raridade, 'Baú da dungeon', rnd);
    }
    return premio;
  }
  function pecaDoArsenal(base, raridade, origem, rnd, n = 0) {
    const multR = MULT_RARIDADE[raridade] || 1, atributos = {};
    for (const [k, v] of Object.entries(base.atributos || {})) atributos[k] = k === 'energia' || k === 'matiz' ? v : k === 'vida' ? Math.max(1, Math.round(v * multR)) : Math.round(v * multR * 1000) / 1000;
    return { ...base, atributos, raridade, origem, generalista: true, id: 'px_' + Date.now().toString(36) + '_' + n + '_' + Math.floor(rnd() * 1e9).toString(36) };
  }

  // semRaro: o chefe da dungeon já deu os prêmios cheios de hoje, então ele não solta peça nem runa. O resto da luta rende igual.
  function premios(p,tipos,rnd,sorte,zona,niveis,jogadas=null,repetido=false,semRaro=false,faixaTier=0) {
    const drops={}, reliquias=[];
    let moedas=0, xpBase=0, cosmetico=null, faixa=null, perdidos=0; // perdidos: peça que caiu e não coube na mochila
    const escolher=lista=>lista[Math.floor(rnd()*lista.length)];
    const adicionar=(k,n=1)=>{drops[k]=(drops[k]||0)+n;};
    const vagas=MAX_MOCHILA-itensNaMochila(p);
    for(const tp of tipos) {
      const mon=MONSTROS[tp], nv=mon.nivel, garantido=mon.chefe && nv>=40;
      faixa=mon.mundial?faixaDoChefao(p,mon,niveis,jogadas):null;
      const deNovo=mon.mundial&&repetido&&faixa!=='carona';
      if(deNovo&&faixa==='cheio') faixa='repetido';
      xpBase+=faixa==='carona'?xpMonstroGrupo({nivel:p.nivel},{...mon,nivel:NIVEL_MAX*2},niveis):xpMonstroGrupo(p,mon,niveis,faixaTier)*(deNovo?CHEFAO_FRACO:1);
      for(const [k,n] of Object.entries(sortearDrops(tp,rnd))) adicionar(k,n);
      const ouro=sortear(rnd,MOEDAS_MONSTRO[tp]||[1,2]);
      moedas+=Math.round(ouro*(faixa==='carona'?0.05:faixa==='veterano'||deNovo?CHEFAO_FRACO:1));
      const foco=(typeof ZONAS!=='undefined' && ZONAS[zona]?.focoEquip)||mon.focoDrop;
      const criar=(base,raridade)=>{
        const multR=MULT_RARIDADE[raridade]||1;
        const atribEsc={};
        for(const [k,v] of Object.entries(base.atributos||{})) {
          if(k==='energia'||k==='matiz') atribEsc[k]=v;
          else if(k==='vida') atribEsc[k]=Math.max(1,Math.round(v*multR));
          else atribEsc[k]=Math.round(v*multR*1000)/1000;
        }
        return {...base,atributos:atribEsc,raridade,origem:mon.nome,
          id:'px_'+Date.now().toString(36)+'_'+reliquias.length+'_'+Math.floor(rnd()*1e9).toString(36)};
      };
      const sortearRaridadeEpicoMais=(ehRaid=false)=>{
        const r=rnd();
        return ehRaid?(r<0.08?'mitico':r<0.30?'lendario':'epico'):(r<0.05?'mitico':r<0.22?'lendario':'epico');
      };
      const sortearRaridadeLivre=(nivelItem=1)=>{
        if(nivelItem>=55) return sortearRaridadeEpicoMais(true);
        const r=rnd();
        if(nivelItem<30) return r<0.40?'raro':r<0.78?'incomum':'comum';
        if(nivelItem<40) return r<0.32?'epico':r<0.68?'raro':r<0.90?'incomum':'comum';
        return r<0.04?'mitico':r<0.14?'lendario':r<0.34?'epico':r<0.62?'raro':r<0.86?'incomum':'comum';
      };
      const sortearRaridadeMob=(nivelItem=1)=>{
        if(nivelItem>=55) return sortearRaridadeEpicoMais(false);
        const r=rnd();
        if(nv>=40) {
          if(mon.chefe) return r<0.04?'mitico':r<0.16?'lendario':r<0.48?'epico':'raro';
          if(mon.variante||mon.minichefe||mon.campo) return r<0.02?'mitico':r<0.10?'lendario':r<0.35?'epico':'raro';
          return r<0.008?'mitico':r<0.04?'lendario':r<0.18?'epico':'raro';
        }
        if(nv>=30) {
          if(mon.chefe) return r<0.40?'epico':'raro';
          if(mon.variante||mon.minichefe||mon.campo) return r<0.25?'epico':'raro';
          return r<0.12?'epico':'raro';
        }
        if(nv>=20) {
          if(mon.chefe||mon.variante||mon.minichefe||mon.campo) return r<0.70?'raro':'incomum';
          return r<0.35?'raro':r<0.80?'incomum':'comum';
        }
        if(mon.chefe||mon.variante||mon.minichefe||mon.campo) return r<0.50?'raro':'incomum';
        return r<0.18?'raro':r<0.55?'incomum':'comum';
      };
      function peca(tema,qualquerClasse=false,ehRaid=false) {
        const poolBase=qualquerClasse?[...ARSENAL,...GENERALISTAS]:ARSENAL.filter(it=>!motivoBloqueioEquip(p,it,true));
        const pool=poolBase.filter(it=>it.nivelReq>=NIVEL_VARIACAO && (qualquerClasse||it.nivelReq<=nv) &&
          (!tema || (tema==='armas'?it.slot==='arma':tema==='pesado'?['pesada','escudo'].includes(it.tipoEquip):['couro','tecido','orbe','grimorio','aljava'].includes(it.tipoEquip))));
        if(!pool.length && tema) return peca(null,qualquerClasse,ehRaid);
        if(!pool.length) return;
        const escolhida=qualquerClasse?escolher(pool):(()=>{const topo=pool[pool.length-1].nivelReq;return escolher(pool.filter(i=>i.nivelReq>=topo-5));})();
        const rar=ehRaid?sortearRaridadeLivre(escolhida.nivelReq||1):sortearRaridadeMob(escolhida.nivelReq||1);
        const it=criar(escolhida,rar);
        it.generalista=true;
        reliquias.push(it);
      }
      if(mon.mundial) {
        // Chefão: peça da sua classe, perto do nível dele e sempre épica ou melhor, uma runa da cor dele e a chance do cosmético único.
        if(faixa==='carona') continue;
        const fator=faixa==='veterano'||deNovo?CHEFAO_FRACO:1, i=[30,40,50,60].indexOf(nv);
        const pool=ARSENAL.filter(it=>!motivoBloqueioEquip(p,it,true)&&it.nivelReq>=NIVEL_VARIACAO&&it.nivelReq<=nv), topo=Math.max(...pool.map(it=>it.nivelReq));
        const r=rnd(), base=escolher(pool.filter(it=>it.nivelReq>=topo-5)), rara=rnd();
        if(r<fator&&base) {
          const it=criar(base,rara<[0,0.04,0.08,0.12][i]?'mitico':rara<[0.15,0.24,0.32,0.40][i]?'lendario':'epico');
          it.generalista=true;
          if(reliquias.length<vagas) reliquias.push(it); else perdidos++;
        }
        if(rnd()<fator) adicionar('runa_'+mon.cor+(nv>=40?'_grande':''));
        cosmetico=sortearCosmetico(p,tp,rnd,fator);
      } else if(mon.raid) {
        // Boss Raid: 100% de drop garantido, mas pode vir QUALQUER item, para QUALQUER classe e em QUALQUER raridade (Nv 55+ sempre Épico+)!
        if(reliquias.length<vagas) peca(null,true,true); else perdidos++;
        if(rnd()<0.35) {
          const corR=MATIZES[Math.floor(rnd()*MATIZES.length)];
          adicionar('runa_'+corR+(nv>=40?'_grande':nv>=20?'':'_pequena'));
        }
      } else if(!(semRaro&&mon.chefe)) {
        const chanceEquip=(mon.chefe?0.28:(mon.variante||mon.minichefe||mon.campo)?0.14:0.035)*sorte;
        if(rnd()<Math.min(0.45,chanceEquip)) {
          if(reliquias.length>=vagas) perdidos++;
          else if(nv>=NIVEL_VARIACAO) peca(foco,false,null);
          else {
            const leg=sortearEquipamentoMonstro(p,tp,rnd,Infinity,zona);
            if(leg) reliquias.push(leg);
          }
        }
        // Relíquia fixa de chefe/elite (apenas se cair na tabela própria, sem duplicar sorteio aleatório)
        if(DROP_RELIQUIAS[tp]) {
          const relFixa=sortearReliquia(p,tp,rnd,true,sorte,zona,true);
          if(relFixa && relFixa.reliquia) { if(reliquias.length<vagas) reliquias.push(relFixa); else perdidos++; }
        }
        const zonaRuna=typeof ZONAS!=='undefined'&&ZONAS[zona];
        const corRuna=(zonaRuna?.dungeon&&zonaRuna.corDungeon)||(mon.campo&&mon.cor&&MATIZES.includes(mon.cor)?mon.cor:null);
        const chanceRuna=mon.chefe?0.30:(mon.variante||mon.minichefe||mon.campo)?0.06:0.015;
        if(corRuna && rnd()<chanceRuna){
          const grau=nv>=40?'_grande':nv>=20?'':'_pequena';
          adicionar('runa_'+corRuna+grau);
        }
      }
    }
    return {drops,reliquias,moedas,xpBase,perdidos,cosmetico,faixa};
  }

  // nivel = nível da profissão (oficina) necessário. Atributos: faixa sorteada na hora de produzir.
  const RECEITAS = {
    // --- Legadas (ocultas, mantidas para itens já existentes) ---
    gumeFerro:       { oculta: true, oficina: 'ferreiro', nome: 'Gume de ferro',      slot: 'arma',     tipoEquip: 'arma_pesada', nivel: 1, custo: { ferro: 5, po: 2 },               atributos: { dano: [0.05, 0.10] }, xp: 25, base: 'ferro', visual: { id: 'espada', cor: 'neutro' }, conjunto: 'ferro' },
    gumeCobre:       { oculta: true, oficina: 'ferreiro', nome: 'Gume de cobre',      slot: 'arma',     tipoEquip: 'arma_pesada', nivel: 5, custo: { cobre: 6, tinta: 3, nucleo: 1 }, atributos: { dano: [0.12, 0.18] }, xp: 60, base: 'cobre', visual: { id: 'espada', cor: 'rubro' } },

    // --- FERREIRO: armas de metal (Guardião/Lâmina), armaduras pesadas (Guardião), escudos (Guardião) ---
    machadoFerro:    { oculta: true, oficina: 'ferreiro', nome: 'Machado de guerra',      slot: 'arma',       tipoEquip: 'arma_pesada', classe: 'guardiao', nivel: 2, custo: { ferro: 6, po: 3 },                  atributos: { dano: [0.08, 0.13] }, xp: 35, base: 'ferro',   visual: { id: 'machado', cor: 'neutro' }, conjunto: 'ferro' },
    alabardaRubra:   { oficina: 'ferreiro', nome: 'Alabarda de Brasaforte', slot: 'arma',       tipoEquip: 'arma_pesada', classe: 'guardiao', nivel: 5, custo: { rubro: 6, escama: 3, ferro: 3 },    atributos: { dano: [0.16, 0.22], critico: [0.02, 0.04] }, xp: 70, base: 'rubro', visual: { id: 'alabarda', cor: 'rubro' }, conjunto: 'brasa' },
    montanteColosso: { oficina: 'ferreiro', nome: 'Montante colossal',      slot: 'arma',       tipoEquip: 'arma_pesada', classe: 'guardiao', nivel: 7, custo: { rubro: 7, carvao: 4, nucleo: 2 },   atributos: { dano: [0.20, 0.26], vida: [10, 16] }, xp: 95, base: 'rubro', visual: { id: 'montante', cor: 'rubro' }, conjunto: 'colosso' },
    marteloMare:     { oficina: 'ferreiro', nome: 'Martelo da Maré',        slot: 'arma',       tipoEquip: 'arma_pesada', classe: 'guardiao', nivel: 7, custo: { sal: 7, quitina: 4, perola: 2 },    atributos: { dano: [0.16, 0.22], reducao: [0.04, 0.06] }, xp: 95, base: 'sal', visual: { id: 'martelo', cor: 'anil' }, conjunto: 'mare' },
    adagasEclipse:   { oficina: 'ferreiro', nome: 'Adaga do Eclipse',       slot: 'arma',       tipoEquip: 'adagas',      classe: 'lamina',   nivel: 7, custo: { ametista: 7, essencia: 3, nucleo: 2 }, atributos: { dano: [0.09, 0.13], critico: [0.025, 0.04] }, xp: 95, base: 'ametista', visual: { id: 'adagas', cor: 'violeta' }, conjunto: 'sombra' },

    // --- ARMOREIRO: armaduras pesadas (Guardião) e escudos (Guardião) ---
    couracaFerro:    { oficina: 'armoreiro', nome: 'Couraça de ferro',       slot: 'armadura',   tipoEquip: 'pesada', nivel: 1, custo: { ferro: 6, po: 2 },                    atributos: { vida: [12, 18], reducao: [0.02, 0.03] }, xp: 25, base: 'ferro',   visual: { id: 'couracaFerro', cor: 'neutro' }, conjunto: 'ferro' },
    couracaCobre:    { oficina: 'armoreiro', nome: 'Couraça de cobre',       slot: 'armadura',   tipoEquip: 'pesada', nivel: 4, custo: { cobre: 8, nucleo: 1 },                atributos: { vida: [22, 32], reducao: [0.04, 0.06] }, xp: 60, base: 'cobre', visual: { id: 'couracaFerro', cor: 'rubro' }, conjunto: 'brasa' },
    placasSolaria:   { oficina: 'armoreiro', nome: 'Armadura de placas',     slot: 'armadura',   tipoEquip: 'pesada', nivel: 6, custo: { ambar: 6, lasca: 4, cobre: 4 },       atributos: { vida: [32, 46], reducao: [0.05, 0.07] }, xp: 80, base: 'ambar', visual: { id: 'placasEpicas', cor: 'aureo' }, conjunto: 'solaria' },
    armaduraColosso: { oficina: 'armoreiro', nome: 'Armadura do Colosso',    slot: 'armadura',   tipoEquip: 'pesada', nivel: 9, custo: { rubro: 8, escama: 4, nucleo: 2 },     atributos: { vida: [48, 64], reducao: [0.07, 0.09] }, xp: 110, base: 'rubro', visual: { id: 'armaduraColosso', cor: 'rubro' }, conjunto: 'colosso' },

    elmoFerro:       { oficina: 'armoreiro', nome: 'Elmo de ferro',          slot: 'elmo',       tipoEquip: 'pesada', nivel: 1, custo: { ferro: 4, po: 2 },                    atributos: { vida: [9, 14], reducao: [0.02, 0.03] }, xp: 25, base: 'ferro', visual: { id: 'elmoFerro', cor: 'neutro' }, conjunto: 'ferro' },
    elmoChifres:     { oficina: 'armoreiro', nome: 'Elmo de chifres',        slot: 'elmo',       tipoEquip: 'pesada', nivel: 4, custo: { rubro: 5, escama: 3, ferro: 2 },      atributos: { vida: [18, 26], reducao: [0.03, 0.05] }, xp: 55, base: 'rubro', visual: { id: 'elmoChifres', cor: 'rubro' }, conjunto: 'brasa' },
    elmoColosso:     { oficina: 'armoreiro', nome: 'Grande elmo do Colosso', slot: 'elmo',       tipoEquip: 'pesada', nivel: 8, custo: { sal: 6, quitina: 4, nucleo: 2 },      atributos: { vida: [28, 40], reducao: [0.05, 0.07] }, xp: 95, base: 'sal', visual: { id: 'elmoColosso', cor: 'anil' }, conjunto: 'colosso' },

    botasFerro:      { oficina: 'armoreiro', nome: 'Botas de ferro',         slot: 'botas',      tipoEquip: 'pesada', nivel: 2, custo: { ferro: 5, po: 2 },                    atributos: { vida: [10, 16], reducao: [0.02, 0.04] }, xp: 30, base: 'ferro', visual: { id: 'botasFerro', cor: 'neutro' }, conjunto: 'ferro' },
    grevasColosso:   { oficina: 'armoreiro', nome: 'Grevas do Colosso',      slot: 'botas',      tipoEquip: 'pesada', nivel: 7, custo: { rubro: 6, carvao: 3, nucleo: 1 },     atributos: { vida: [24, 36], reducao: [0.04, 0.06] }, xp: 85, base: 'rubro', visual: { id: 'grevasColosso', cor: 'rubro' }, conjunto: 'colosso' },

    escudoFerro:     { oficina: 'armoreiro', nome: 'Escudo de ferro',        slot: 'secundaria', tipoEquip: 'escudo', nivel: 2, custo: { ferro: 5, po: 3 },                    atributos: { vida: [8, 14], reducao: [0.02, 0.04] }, xp: 35, base: 'ferro', visual: { id: 'escudo', cor: 'neutro' }, conjunto: 'ferro' },
    escudoBrasa:     { oficina: 'armoreiro', nome: 'Escudo de Brasaforte',   slot: 'secundaria', tipoEquip: 'escudo', nivel: 4, custo: { rubro: 5, escama: 3, ferro: 3 },      atributos: { vida: [14, 20], reducao: [0.03, 0.05], dano: [0.03, 0.05] }, xp: 55, base: 'rubro', visual: { id: 'escudo', cor: 'rubro' }, conjunto: 'brasa' },
    escudoTorre:     { oficina: 'armoreiro', nome: 'Escudo torre',           slot: 'secundaria', tipoEquip: 'escudo', nivel: 6, custo: { ambar: 6, lasca: 4, ferro: 4 },       atributos: { vida: [18, 26], reducao: [0.04, 0.06] }, xp: 80, base: 'ambar', visual: { id: 'escudoTorre', cor: 'aureo' }, conjunto: 'solaria' },

    // --- ESCULTOR: armas de madeira (arcos e cajados), orbes e grimórios ---
    arcoZenite:      { oficina: 'escultor', nome: 'Arco do Zênite',         slot: 'arma',       tipoEquip: 'arco',     classe: 'atirador', nivel: 7, custo: { ambar: 7, po_luz: 4, cristal: 2 }, atributos: { dano: [0.18, 0.25], critico: [0.04, 0.07] }, xp: 95, base: 'ambar', visual: { id: 'arco', cor: 'aureo' }, conjunto: 'solaria' },
    cajadoPrisma:    { oficina: 'escultor', nome: 'Cajado Prismático',      slot: 'arma',       tipoEquip: 'cajado',   classe: 'tecelao',  nivel: 7, custo: { sal: 6, ametista: 4, cristal: 2 }, atributos: { dano: [0.18, 0.25], matiz: [4, 7] }, xp: 95, base: 'cristal', visual: { id: 'cajado', cor: 'anil' }, conjunto: 'mare' },

    orbeCinza:       { oficina: 'escultor', nome: 'Orbe de sombra',         slot: 'secundaria', tipoEquip: 'orbe',     nivel: 2, custo: { ferro: 3, po: 3, tinta: 2 },            atributos: { dano: [0.03, 0.06], critico: [0.02, 0.04] }, xp: 35, base: 'ferro', visual: { id: 'orbe', cor: 'neutro' }, conjunto: 'leve' },
    grimorioLuz:     { oficina: 'escultor', nome: 'Grimório de Solária',    slot: 'secundaria', tipoEquip: 'grimorio', nivel: 3, custo: { ambar: 4, po_luz: 3, tinta: 2 },        atributos: { dano: [0.04, 0.08], matiz: [2, 3] }, xp: 50, base: 'ambar', visual: { id: 'grimorio', cor: 'aureo' }, conjunto: 'solaria' },
    orbeVazio:       { oficina: 'escultor', nome: 'Orbe errante',           slot: 'secundaria', tipoEquip: 'orbe',     nivel: 6, custo: { ametista: 5, essencia: 2, cristal: 2 }, atributos: { dano: [0.06, 0.10], critico: [0.03, 0.05] }, xp: 80, base: 'ametista', visual: { id: 'orbe', cor: 'violeta' }, conjunto: 'sombra' },

    // --- JOALHEIRO: anéis, amuletos e pingentes (todas as classes) ---
    anelFerro:       { oficina: 'joalheiro', nome: 'Anel de ferro',          slot: 'anel',       tipoEquip: 'livre', nivel: 1, custo: { ferro: 4, po: 2 },                    atributos: { vida: [6, 10], critico: [0.01, 0.03] }, xp: 25, base: 'ferro', cor: 'neutro', conjunto: 'ferro' },
    anelCobre:       { oculta: true, oficina: 'joalheiro', nome: 'Anel de cobre',          slot: 'anel',       tipoEquip: 'livre', nivel: 2, custo: { cobre: 4, tinta: 2 },                 atributos: { critico: [0.02, 0.04] }, xp: 30, base: 'cobre', cor: 'rubro', conjunto: 'brasa' },
    anelRubro:       { oficina: 'joalheiro', nome: 'Anel de brasa',          slot: 'anel',       tipoEquip: 'livre', nivel: 4, custo: { rubro: 4, carvao: 2, cobre: 2 },      atributos: { dano: [0.04, 0.07], critico: [0.02, 0.04] }, xp: 50, base: 'rubro', cor: 'rubro', conjunto: 'brasa' },
    anelGeada:       { oficina: 'joalheiro', nome: 'Anel da maré',           slot: 'anel',       tipoEquip: 'livre', nivel: 4, custo: { sal: 4, perola: 1, cobre: 2 },        atributos: { vida: [10, 16], reducao: [0.02, 0.04] }, xp: 50, base: 'sal', cor: 'anil', conjunto: 'mare' },
    anelAmetista:    { oficina: 'joalheiro', nome: 'Anel de ametista',       slot: 'anel',       tipoEquip: 'livre', nivel: 6, custo: { ametista: 4, essencia: 1, tinta: 2 }, atributos: { critico: [0.03, 0.05], matiz: [2, 4] }, xp: 70, base: 'ametista', cor: 'violeta', conjunto: 'sombra' },

    amuletoCobre:    { oficina: 'joalheiro', nome: 'Amuleto de cobre',       slot: 'amuleto',    tipoEquip: 'livre', nivel: 1, custo: { cobre: 4, po: 3 },                    atributos: { vida: [8, 12], matiz: [1, 2] }, xp: 25, base: 'cobre', cor: 'neutro', conjunto: 'leve' },
    amuletoAmbar:    { oficina: 'joalheiro', nome: 'Amuleto de âmbar',       slot: 'amuleto',    tipoEquip: 'livre', nivel: 3, custo: { ambar: 4, po_luz: 2, po: 2 },         atributos: { vida: [10, 16], matiz: [2, 3] }, xp: 40, base: 'ambar', cor: 'aureo', conjunto: 'solaria' },
    amuletoSombra:   { oficina: 'joalheiro', nome: 'Amuleto do crepúsculo',  slot: 'amuleto',    tipoEquip: 'livre', nivel: 5, custo: { ametista: 4, seda: 3, essencia: 1 },  atributos: { dano: [0.04, 0.08], critico: [0.03, 0.05], matiz: [2, 4] }, xp: 70, base: 'ametista', cor: 'violeta', conjunto: 'sombra' },
    pingenteCristal: { oficina: 'joalheiro', nome: 'Pingente de cristal',    slot: 'amuleto',    tipoEquip: 'livre', nivel: 7, custo: { cristal: 3, nucleo: 2 },              atributos: { matiz: [3, 5], critico: [0.02, 0.04] }, xp: 90, base: 'cristal', cor: 'anil', conjunto: 'mare' },

    // --- ALFAIATE (COURO, TECIDO, ALJAVAS E CAPAS) ---
    // Roupas de Couro (Lâmina e Atirador — identidade Ágil: alto Crítico + Dano, vida média, sem defesa pesada)
    gibaoCouro:      { oficina: 'alfaiate', nome: 'Gibão de couro',         slot: 'armadura',   tipoEquip: 'couro',  nivel: 1, custo: { po: 4, tinta: 2 },                    atributos: { vida: [5, 9], critico: [0.03, 0.05], dano: [0.02, 0.04] }, xp: 25, base: 'po', visual: { id: 'gibao', cor: 'neutro' }, conjunto: 'leve' },
    gibaoBrasa:      { oficina: 'alfaiate', nome: 'Gibão de escama',        slot: 'armadura',   tipoEquip: 'couro',  nivel: 4, custo: { escama: 5, carvao: 2, po: 2 },        atributos: { vida: [12, 18], dano: [0.06, 0.10], critico: [0.04, 0.06] }, xp: 60, base: 'escama', visual: { id: 'gibao', cor: 'rubro' }, conjunto: 'brasa' },
    gibaoSombra:     { oficina: 'alfaiate', nome: 'Gibão das sombras',      slot: 'armadura',   tipoEquip: 'couro',  nivel: 7, custo: { seda: 6, essencia: 2, nucleo: 2 },    atributos: { vida: [18, 26], dano: [0.09, 0.14], critico: [0.06, 0.09] }, xp: 95, base: 'seda', visual: { id: 'gibao', cor: 'violeta' }, conjunto: 'sombra' },
    capuzSeda:       { oficina: 'alfaiate', nome: 'Capuz de couro e seda',  slot: 'elmo',       tipoEquip: 'couro',  nivel: 1, custo: { po: 3, tinta: 2 },                    atributos: { critico: [0.03, 0.05], dano: [0.03, 0.05] }, xp: 25, base: 'po', visual: { id: 'capuz', cor: 'neutro' }, conjunto: 'leve' },
    capuzCaca:       { oficina: 'alfaiate', nome: 'Capuz do caçador',       slot: 'elmo',       tipoEquip: 'couro',  nivel: 5, custo: { ambar: 4, po_luz: 3, tinta: 2 },      atributos: { vida: [8, 14], dano: [0.06, 0.09], critico: [0.05, 0.07] }, xp: 70, base: 'ambar', visual: { id: 'capuz', cor: 'aureo' }, conjunto: 'solaria' },
    botasCouro:      { oficina: 'alfaiate', nome: 'Botas de couro',         slot: 'botas',      tipoEquip: 'couro',  nivel: 1, custo: { po: 3, tinta: 2 },                    atributos: { critico: [0.03, 0.05], dano: [0.02, 0.04] }, xp: 25, base: 'po', visual: { id: 'botasCouro', cor: 'neutro' }, conjunto: 'leve' },
    botasSombra:     { oficina: 'alfaiate', nome: 'Botas de sombra',        slot: 'botas',      tipoEquip: 'couro',  nivel: 4, custo: { seda: 4, essencia: 1, ametista: 2 },  atributos: { critico: [0.05, 0.07], dano: [0.05, 0.08] }, xp: 60, base: 'seda', visual: { id: 'botasCouro', cor: 'violeta' }, conjunto: 'sombra' },
    botasMare:       { oficina: 'alfaiate', nome: 'Botas da maré',          slot: 'botas',      tipoEquip: 'couro',  nivel: 7, custo: { sal: 5, quitina: 3, perola: 2 },      atributos: { vida: [10, 16], critico: [0.06, 0.09], dano: [0.06, 0.10] }, xp: 90, base: 'sal', visual: { id: 'botasCouro', cor: 'anil' }, conjunto: 'mare' },

    // Vestes de Tecido (Tecelão — identidade Arcana: alto Poder de Matiz + Dano mágico + Energia, baixa vida)
    tunicaTecido:    { oficina: 'alfaiate', nome: 'Túnica de tecelão',      slot: 'armadura',   tipoEquip: 'tecido', nivel: 1, custo: { po: 4, tinta: 2 },                    atributos: { matiz: [2, 3], dano: [0.02, 0.05] }, xp: 25, base: 'po', visual: { id: 'mantoMago', cor: 'neutro' }, conjunto: 'leve' },
    mantoMago:       { oficina: 'alfaiate', nome: 'Manto de mago',          slot: 'armadura',   tipoEquip: 'tecido', nivel: 3, custo: { seda: 4, essencia: 1, tinta: 2 },     atributos: { vida: [6, 10], matiz: [4, 6], dano: [0.04, 0.08] }, xp: 50, base: 'seda', visual: { id: 'mantoMago', cor: 'violeta' }, conjunto: 'sombra' },
    mantoSolaria:    { oficina: 'alfaiate', nome: 'Manto de Solária',       slot: 'armadura',   tipoEquip: 'tecido', nivel: 6, custo: { ambar: 5, po_luz: 4, cristal: 1 },    atributos: { vida: [10, 16], dano: [0.07, 0.10], matiz: [4, 7] }, xp: 85, base: 'ambar', visual: { id: 'mantoMago', cor: 'aureo' }, conjunto: 'solaria' },
    capuzArcano:     { oficina: 'alfaiate', nome: 'Capuz arcano',           slot: 'elmo',       tipoEquip: 'tecido', nivel: 1, custo: { po: 3, tinta: 2 },                    atributos: { matiz: [2, 3], dano: [0.02, 0.04] }, xp: 25, base: 'po', visual: { id: 'capuz', cor: 'anil' }, conjunto: 'leve' },
    coroaAlada:      { oficina: 'alfaiate', nome: 'Coroa alada',            slot: 'elmo',       tipoEquip: 'tecido', nivel: 6, custo: { ambar: 4, po_luz: 4, cristal: 1 },    atributos: { matiz: [5, 7], dano: [0.06, 0.10] }, xp: 85, base: 'ambar', visual: { id: 'coroaAlada', cor: 'aureo' }, conjunto: 'solaria' },
    botasTecido:     { oficina: 'alfaiate', nome: 'Sapatos de tecelão',     slot: 'botas',      tipoEquip: 'tecido', nivel: 1, custo: { po: 3, tinta: 2 },                    atributos: { matiz: [2, 3] }, xp: 25, base: 'po', visual: { id: 'botasTecido', cor: 'neutro' }, conjunto: 'leve' },
    botasArcanas:    { oficina: 'alfaiate', nome: 'Botas arcanas',          slot: 'botas',      tipoEquip: 'tecido', nivel: 5, custo: { sal: 4, perola: 2, seda: 3 },         atributos: { dano: [0.06, 0.10], matiz: [4, 6] }, xp: 70, base: 'sal', visual: { id: 'botasTecido', cor: 'anil' }, conjunto: 'mare' },

    // Aljavas (Atirador)
    aljavaCaca:      { oficina: 'alfaiate', nome: 'Aljava reforçada',       slot: 'secundaria', tipoEquip: 'aljava', nivel: 2, custo: { po: 3, lasca: 3, po_luz: 2 },         atributos: { dano: [0.04, 0.08], critico: [0.02, 0.04] }, xp: 35, base: 'lasca', visual: { id: 'aljava', cor: 'neutro' }, conjunto: 'leve' },
    aljavaSombra:    { oficina: 'alfaiate', nome: 'Aljava das sombras',     slot: 'secundaria', tipoEquip: 'aljava', nivel: 6, custo: { seda: 5, ametista: 4, essencia: 2 },  atributos: { dano: [0.07, 0.11], critico: [0.04, 0.06] }, xp: 80, base: 'seda', visual: { id: 'aljava', cor: 'violeta' }, conjunto: 'sombra' },

    // Capas (Livres para todas as classes)
    capaLonga:       { oficina: 'alfaiate', nome: 'Capa longa',             slot: 'capa',       tipoEquip: 'livre',  nivel: 1, custo: { po: 4, tinta: 1 },                    atributos: { vida: [6, 11], reducao: [0.01, 0.02] }, xp: 25, base: 'po', visual: { id: 'capaLonga', cor: 'neutro' }, conjunto: 'leve' },
    mantoPele:       { oficina: 'alfaiate', nome: 'Manto com gola de pele', slot: 'capa',       tipoEquip: 'livre',  nivel: 4, custo: { escama: 4, carvao: 2, seda: 2 },      atributos: { vida: [14, 22], reducao: [0.02, 0.04] }, xp: 60, base: 'escama', visual: { id: 'mantoPele', cor: 'rubro' }, conjunto: 'brasa' },
    capaRasgada:     { oficina: 'alfaiate', nome: 'Capa do Arauto',         slot: 'capa',       tipoEquip: 'livre',  nivel: 7, custo: { seda: 5, essencia: 2, nucleo: 2 },    atributos: { dano: [0.06, 0.10], critico: [0.03, 0.05] }, xp: 90, base: 'seda', visual: { id: 'capaRasgada', cor: 'violeta' }, conjunto: 'sombra' },
    // --- Cobertura completa dos 3 tipos (Pesada, Couro e Tecido) em TODOS os conjuntos ---
    // Brasaforte (Rubro · Nv 15): Couro e Tecido
    capuzBrasa:        { oficina: 'alfaiate',  nome: 'Capuz de Brasaforte',    slot: 'elmo',     tipoEquip: 'couro',  nivel: 4, custo: { rubro: 4, escama: 3, po: 2 },       atributos: { vida: [8, 12], dano: [0.04, 0.07], critico: [0.03, 0.05] }, xp: 55, base: 'rubro', visual: { id: 'capuz', cor: 'rubro' }, conjunto: 'brasa' },
    botasBrasaCouro:   { oficina: 'alfaiate',  nome: 'Botas de Brasaforte',    slot: 'botas',    tipoEquip: 'couro',  nivel: 4, custo: { rubro: 4, escama: 2, carvao: 2 },   atributos: { dano: [0.04, 0.07], critico: [0.04, 0.06] }, xp: 55, base: 'rubro', visual: { id: 'botasCouro', cor: 'rubro' }, conjunto: 'brasa' },
    mantoBrasa:        { oficina: 'alfaiate',  nome: 'Manto de Brasaforte',    slot: 'armadura', tipoEquip: 'tecido', nivel: 4, custo: { rubro: 5, carvao: 3, seda: 2 },     atributos: { vida: [10, 16], dano: [0.06, 0.09], matiz: [3, 5] }, xp: 60, base: 'rubro', visual: { id: 'mantoMago', cor: 'rubro' }, conjunto: 'brasa' },
    botasBrasaTecido:  { oficina: 'alfaiate',  nome: 'Sapatos de Brasaforte',  slot: 'botas',    tipoEquip: 'tecido', nivel: 4, custo: { rubro: 4, carvao: 2, seda: 2 },     atributos: { dano: [0.04, 0.07], matiz: [3, 5] }, xp: 55, base: 'rubro', visual: { id: 'botasTecido', cor: 'rubro' }, conjunto: 'brasa' },
    // Solária (Áureo · Nv 25): Couro e Pesada
    gibaoSolaria:      { oficina: 'alfaiate',  nome: 'Gibão de Solária',       slot: 'armadura', tipoEquip: 'couro',  nivel: 6, custo: { ambar: 5, po_luz: 4, lasca: 3 },    atributos: { vida: [16, 24], dano: [0.07, 0.11], critico: [0.05, 0.07] }, xp: 80, base: 'ambar', visual: { id: 'gibaoEpico', cor: 'aureo' }, conjunto: 'solaria' },
    botasSolariaCouro: { oficina: 'alfaiate',  nome: 'Botas Solares',          slot: 'botas',    tipoEquip: 'couro',  nivel: 6, custo: { ambar: 4, po_luz: 3, lasca: 2 },    atributos: { vida: [10, 15], critico: [0.05, 0.07], dano: [0.05, 0.08] }, xp: 75, base: 'ambar', visual: { id: 'botasCouro', cor: 'aureo' }, conjunto: 'solaria' },
    botasSolariaPesada:{ oficina: 'armoreiro', nome: 'Grevas de Solária',      slot: 'botas',    tipoEquip: 'pesada', nivel: 6, custo: { ambar: 5, lasca: 4, ferro: 3 },     atributos: { vida: [18, 26], reducao: [0.04, 0.06] }, xp: 75, base: 'ambar', visual: { id: 'botasFerro', cor: 'aureo' }, conjunto: 'solaria' },
    // Maré Funda (Anil · Nv 25): Pesada, Couro e Tecido
    couracaMare:       { oficina: 'armoreiro', nome: 'Couraça da Maré',        slot: 'armadura', tipoEquip: 'pesada', nivel: 6, custo: { sal: 6, quitina: 4, perola: 2 },    atributos: { vida: [30, 42], reducao: [0.05, 0.07] }, xp: 80, base: 'sal', visual: { id: 'placasEpicas', cor: 'anil' }, conjunto: 'mare' },
    gibaoMare:         { oficina: 'alfaiate',  nome: 'Gibão da Maré',          slot: 'armadura', tipoEquip: 'couro',  nivel: 6, custo: { sal: 5, quitina: 4, seda: 2 },      atributos: { vida: [16, 24], dano: [0.07, 0.11], critico: [0.05, 0.07] }, xp: 80, base: 'sal', visual: { id: 'gibaoEpico', cor: 'anil' }, conjunto: 'mare' },
    mantoMare:         { oficina: 'alfaiate',  nome: 'Manto da Maré',          slot: 'armadura', tipoEquip: 'tecido', nivel: 6, custo: { sal: 5, perola: 3, seda: 3 },       atributos: { vida: [14, 22], dano: [0.07, 0.10], matiz: [4, 7] }, xp: 80, base: 'sal', visual: { id: 'mantoArcano', cor: 'anil' }, conjunto: 'mare' },
    // Sombras (Violeta · Nv 25): Pesada
    couracaSombra:     { oficina: 'armoreiro', nome: 'Couraça das Sombras',    slot: 'armadura', tipoEquip: 'pesada', nivel: 6, custo: { ametista: 6, essencia: 2, ferro: 4 }, atributos: { vida: [28, 40], reducao: [0.05, 0.07], critico: [0.03, 0.05] }, xp: 80, base: 'ametista', visual: { id: 'placasEpicas', cor: 'violeta' }, conjunto: 'sombra' },
    elmoSombra:        { oficina: 'armoreiro', nome: 'Elmo das Sombras',       slot: 'elmo',     tipoEquip: 'pesada', nivel: 6, custo: { ametista: 5, essencia: 2, ferro: 3 }, atributos: { vida: [20, 30], reducao: [0.04, 0.06], critico: [0.02, 0.04] }, xp: 75, base: 'ametista', visual: { id: 'elmoChifres', cor: 'violeta' }, conjunto: 'sombra' },
    // Colosso (Nv 40): Couro e Tecido (além da linha Pesada já existente)
    gibaoColosso:      { oficina: 'alfaiate',  nome: 'Gibão do Colosso',       slot: 'armadura', tipoEquip: 'couro',  nivel: 9, custo: { rubro: 7, escama: 4, nucleo: 2 },   atributos: { vida: [26, 36], dano: [0.10, 0.15], critico: [0.06, 0.09] }, xp: 105, base: 'rubro', visual: { id: 'gibaoEpico', cor: 'rubro' }, conjunto: 'colosso' },
    capuzColosso:      { oficina: 'alfaiate',  nome: 'Capuz do Colosso',       slot: 'elmo',     tipoEquip: 'couro',  nivel: 8, custo: { rubro: 6, escama: 3, nucleo: 2 },   atributos: { vida: [18, 26], dano: [0.08, 0.12], critico: [0.05, 0.08] }, xp: 95, base: 'rubro', visual: { id: 'capuzInquisidor', cor: 'rubro' }, conjunto: 'colosso' },
    mantoColosso:      { oficina: 'alfaiate',  nome: 'Manto do Colosso',       slot: 'armadura', tipoEquip: 'tecido', nivel: 9, custo: { rubro: 7, seda: 5, nucleo: 2 },     atributos: { vida: [24, 34], dano: [0.10, 0.15], matiz: [5, 8] }, xp: 105, base: 'rubro', visual: { id: 'mantoArcano', cor: 'rubro' }, conjunto: 'colosso' },
    coroaColosso:      { oficina: 'alfaiate',  nome: 'Coroa do Colosso',       slot: 'elmo',     tipoEquip: 'tecido', nivel: 8, custo: { rubro: 6, seda: 4, nucleo: 2 },     atributos: { vida: [16, 24], dano: [0.08, 0.12], matiz: [5, 7] }, xp: 95, base: 'rubro', visual: { id: 'coroaAlada', cor: 'rubro' }, conjunto: 'colosso' },
  };
  // Armas de cada classe: ferro/madeira e uma por cidade, feita com os materiais daquela cor.
  // Espadas e adagas são feitas no Ferreiro; arcos e cajados (madeira/cristal) no Escultor.
  const ARMAS_CLASSE = {
    guardiao: { visual: 'espada', tipoEquip: 'arma_pesada', oficina: 'ferreiro', nomes: ['Espada de ferro', 'Espada de Brasaforte', 'Espada Solar', 'Espada da Maré', 'Espada Crepuscular'] },
    lamina:   { visual: 'adagas', tipoEquip: 'adagas',      oficina: 'ferreiro', nomes: ['Adaga de ferro', 'Adaga de Brasaforte', 'Adaga Solar', 'Adaga da Maré', 'Adaga Crepuscular'] },
    atirador: { visual: 'arco',   tipoEquip: 'arco',        oficina: 'escultor', nomes: ['Arco de madeira', 'Arco de Brasaforte', 'Arco Solar', 'Arco da Maré', 'Arco Crepuscular'] },
    tecelao:  { visual: 'cajado', tipoEquip: 'cajado',      oficina: 'escultor', nomes: ['Cajado de madeira', 'Cajado de Brasaforte', 'Cajado Solar', 'Cajado da Maré', 'Cajado Crepuscular'] },
  };
  const NIVEIS_ARMA = [
    { cor: 'neutro',  conjunto: 'ferro',   nivel: 1, base: 'ferro',    custo: { ferro: 5, po: 2 },                  atributos: { dano: [0.05, 0.10] }, xp: 25 },
    { cor: 'rubro',   conjunto: 'brasa',   nivel: 3, base: 'rubro',    custo: { rubro: 5, escama: 3, carvao: 2 },   atributos: { dano: [0.14, 0.20] }, xp: 55 },
    { cor: 'aureo',   conjunto: 'solaria', nivel: 3, base: 'ambar',    custo: { ambar: 5, po_luz: 3, lasca: 2 },    atributos: { dano: [0.08, 0.12], vida: [10, 16] }, xp: 55 },
    { cor: 'anil',    conjunto: 'mare',    nivel: 3, base: 'sal',      custo: { sal: 5, quitina: 3, perola: 1 },    atributos: { dano: [0.08, 0.12], reducao: [0.03, 0.05] }, xp: 55 },
    { cor: 'violeta', conjunto: 'sombra',  nivel: 3, base: 'ametista', custo: { ametista: 5, seda: 3, essencia: 1 }, atributos: { dano: [0.08, 0.12], critico: [0.04, 0.06] }, xp: 55 },
  ];
  for (const [classe, a] of Object.entries(ARMAS_CLASSE)) {
    NIVEIS_ARMA.forEach((n, i) => {
      const atribArma = classe === 'lamina'
        ? Object.fromEntries(Object.entries(n.atributos).map(([k, [lo, hi]]) => [k, k === 'vida' ? [Math.max(1, Math.round(lo / 2)), Math.max(1, Math.round(hi / 2))] : [Math.round(lo * 500) / 1000, Math.round(hi * 500) / 1000]]))
        : n.atributos;
      RECEITAS[`arma_${classe}_${n.cor}`] = { oficina: a.oficina, nome: a.nomes[i], slot: 'arma', tipoEquip: a.tipoEquip, classe, visual: { id: a.visual, cor: n.cor },
        conjunto: n.conjunto, nivel: n.nivel, custo: { ...n.custo }, atributos: atribArma, xp: n.xp, base: n.base };
    });
  }
  // Equilíbrio Craft vs Drop:
  // - Sem nível de craft: custos sobem ~50% para valorizar coleta (Minerador).
  // - Itens de oficina são quebra-galhos/intermediários confiáveis (teto controlado para nunca superar drops Raros/Épicos/Lendários/Míticos).
  for (const r of Object.values(RECEITAS)) {
    if (r.custo) {
      const novoCusto = {};
      for (const [m, q] of Object.entries(r.custo)) novoCusto[m] = Math.max(q + 1, Math.ceil(q * 1.5));
      r.custo = novoCusto;
    }
    if (r.atributos && !r.oculta) {
      if (r.atributos.energia) delete r.atributos.energia; // +Energia é exclusivo de drops de monstros/dungeons/bosses!
      if (r.atributos.dano && r.atributos.dano[1] > 0.19) {
        r.atributos.dano = [Math.min(r.atributos.dano[0], 0.14), 0.19];
      }
      if (r.atributos.vida && r.atributos.vida[1] > 44) {
        r.atributos.vida = [Math.min(r.atributos.vida[0], 32), 44];
      }
    }
  }
  for (const modelo of [...Object.values(RECEITAS),...Object.values(RELIQUIAS)]){
    modelo.generalista=true;
    delete modelo.atributos.matiz;
    if(!Object.keys(modelo.atributos).length)modelo.atributos.vida=[3,5];
  }
  // Oficina = no máximo um drop raro do mesmo nível. Cada peça mantém o seu estilo, mas o total de força dela
  // é medido contra a peça de drop do mesmo tipo e reduzido para a faixa entre comum e raro. Nunca aumenta.
  const forcaPeca=(a,nv)=>{const v=(k)=>Array.isArray(a[k])?a[k][1]:(a[k]||0);return v('dano')+v('critico')*.5+v('reducao')*1.1+v('vida')/(60+14*nv);};
  for (const r of Object.values(RECEITAS)) {
    if(!r.atributos)continue;
    const req=nivelRequeridoEquip(r), nv=req<NIVEL_VARIACAO?OFICINA.nivelInicial:req, tipo=tipoEquipDe(r);
    const iguais=ARSENAL.filter(a=>a.slot===r.slot&&a.tipoEquip===tipo), ref=iguais.filter(a=>a.nivelReq<=nv).at(-1)||iguais[0];
    if(!ref)continue;
    const alvo=Math.max(...iguais.filter(a=>a.nivelReq===ref.nivelReq).map(a=>forcaPeca(a.atributos,nv)))*nv/ref.nivelReq*OFICINA.teto;
    const f=Math.min(1,alvo/forcaPeca(r.atributos,nv));
    for(const [k,[lo,hi]] of Object.entries(r.atributos)){
      const h=hi*f,l=Math.min(h,Math.max(lo*f,h*OFICINA.piso));
      r.atributos[k]=k==='vida'?[Math.max(1,Math.round(l)),Math.max(1,Math.round(h))]:[Math.max(.001,Math.round(l*1000)/1000),Math.max(.001,Math.round(h*1000)/1000)];
    }
  }
  const MAX_MOCHILA = 50;
  function itensNaMochila(p) {
    const eq = new Set(Object.values((p && p.equipados) || {}));
    return ((p && p.inventario && p.inventario.itens) || []).filter((i) => !eq.has(i.id)).length;
  }
  const APRIMORAMENTO_MAX = 5;

  const NOME_ATRIBUTO = {
    dano: (v) => `+${(v * 100).toFixed(1).replace('.0', '')}% dano`,
    vida: (v) => `+${Math.round(v)} vida`,
    critico: (v) => `+${(v * 100).toFixed(1).replace('.0', '')}% crítico`,
    reducao: (v) => `-${(v * 100).toFixed(1).replace('.0', '')}% dano recebido`,
    energia: (v) => `+${Math.round(v)} energia`,
    vidaPct: (v) => `+${Math.round(v * 100)}% vida`,
    xpPct: (v) => `+${Math.round(v * 100)}% XP das lutas`,
    matiz: (v, item) => `+${Math.round(v)} pontos em ${INFO_MATIZ[item?.matiz]?.nome || 'matiz'}`,
  };
  function descreverBonus(bonus) {
    return Object.entries(bonus || {}).map(([k, v]) => (NOME_ATRIBUTO[k] ? NOME_ATRIBUTO[k](v) : `${k} +${v}`)).join(', ');
  }

  function xpProfissao(nivel) { return Math.round(40 * Math.pow(1.3, nivel - 1)); }

  function ganharXpProfissao(p, prof, xp) {
    if (!p.profissoes[prof]) p.profissoes[prof] = { nivel: 1, xp: 0 };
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
    for (const d of DROPS[tipoMonstro] || DROPS[MONSTROS[tipoMonstro]?.baseTipo] || []) {
      if (rnd() < d.chance) res[d.material] = (res[d.material] || 0) + sortear(rnd, d.qtd);
    }
    // versão de dungeon: além dos materiais da casa, solta os cristais e afins do monstro que tem a mesma força
    const molde = MONSTROS[tipoMonstro]?.molde;
    for (const d of (molde && DROPS[molde]) || []) if (['cristal', 'nucleo', 'essencia'].includes(d.material) && rnd() < d.chance) res[d.material] = (res[d.material] || 0) + sortear(rnd, d.qtd);
    return res;
  }

  // Valor efetivo de um atributo, contando o aprimoramento (+8% por nível; energia fica fixa)
  function valorItem(item, chave) {
    const total = item.atributos[chave] || 0;
    if (chave === 'energia') return total;
    const base=item.runa&&item.baseEngaste?(item.baseEngaste[chave]||0):total;
    return total + base * .08 * (item.aprimoramento || 0);
  }

  function descreverItem(item) {
    const base=item.baseEngaste||item.atributos;
    const texto=Object.keys(base).map(k=>NOME_ATRIBUTO[k](valorItem({...item,runa:null,atributos:base},k),item)).join(', ');
    const r=RUNAS_ITEM[item.runa];
    const efeito=r&&Object.entries(r.bonus).map(([k,v])=>NOME_ATRIBUTO[k](v,{matiz:r.cor})).join(', ');
    return texto+(r?' · '+r.nome+' ('+efeito+')':item.generalista?' · Engaste vazio':'')+(item.referenciaPX?' · Ref. '+item.referenciaPX:'');
  }

  function podeForjar(p, receitaId) {
    const r = RECEITAS[receitaId];
    if (!r) return 'Receita desconhecida.';
    if (r.oculta) return 'Receita fora de uso.';
    const bloq = motivoBloqueioEquip(p, r, true);
    if (bloq) return bloq;
    // Profissões de craft não exigem nível: basta reunir os materiais e ter espaço na mochila (máx 30)
    if (itensNaMochila(p) >= MAX_MOCHILA) return `Mochila cheia (${MAX_MOCHILA}/${MAX_MOCHILA}). Venda ou desmonte itens.`;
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
    const prof = r.oficina || 'ferreiro';
    const item = {
      id: Date.now().toString(36) + Math.floor(rnd() * 1e6).toString(36),
      receita: receitaId, nome: r.nome, slot: r.slot, tipoEquip: tipoEquipDe(r), nivelReq: nivelRequeridoEquip(r), oficina: prof, atributos: atrib, aprimoramento: 0,
    };
    if (r.classe) item.classe = r.classe;
    if (r.visual) item.visual = { ...r.visual };
    Object.assign(item,parearItem(item));
    p.inventario.itens.push(item);
    const subiu = ganharXpProfissao(p, prof, r.xp);
    return { item, xp: r.xp, subiu, profissao: prof };
  }

  // Aprimorar custa mais a cada + e também sobe com o nível da peça: até o Nv 10 é o custo base, no Nv 30 quase o dobro e no Nv 60 quatro vezes.
  function custoAprimorar(item) {
    const r = RECEITAS[item.receita];
    const base = item.base || (r && r.base) || 'cristal';
    const n = (item.aprimoramento || 0) + 1, f = 1 + 3 * (Math.max(0, Math.min(NIVEL_MAX, nivelRequeridoEquip(item)) - 10) / 50) ** 1.5;
    const c = base === 'po' ? { po: 4 * n } : { [base]: 3 * n, po: n };
    if (n >= 4 && base !== 'cristal') c.cristal = n - 2;
    for (const k in c) c[k] = Math.round(c[k] * f);
    return c;
  }

  function aprimorar(p, itemId) {
    const item = p.inventario.itens.find((i) => i.id === itemId);
    if (!item) return { erro: 'Item não encontrado.' };
    if (item.presente) return { erro: 'Este anel é um presente e não pode ser aprimorado.' };
    if ((item.aprimoramento || 0) >= APRIMORAMENTO_MAX) return { erro: `Já está no máximo (+${APRIMORAMENTO_MAX}).` };
    const custo = custoAprimorar(item);
    if (!temMateriais(p, custo)) return { erro: 'Faltam materiais.' };
    gastarMateriais(p, custo);
    item.aprimoramento = (item.aprimoramento || 0) + 1;
    const r = RECEITAS[item.receita];
    const prof = item.oficina || (r && r.oficina) || 'ferreiro';
    const subiu = ganharXpProfissao(p, prof, 15 * item.aprimoramento);
    return { item, subiu, profissao: prof };
  }

  function equipar(p, itemId) {
    const item = p.inventario.itens.find((i) => i.id === itemId);
    if (!item) return false;
    if (motivoBloqueioEquip(p, item)) return false;
    let slotDestino = item.slot;
    if (item.slot === 'anel') {
      if (p.equipados?.anel === itemId || p.equipados?.anel2 === itemId) return true;
      if (!p.equipados?.anel) slotDestino = 'anel';
      else if (!p.equipados?.anel2) slotDestino = 'anel2';
      else slotDestino = 'anel';
    } else if (p.classe === 'lamina' && tipoEquipDe(item) === 'adagas') {
      if (p.equipados?.arma === itemId || p.equipados?.secundaria === itemId) return true;
      if (!p.equipados?.arma) slotDestino = 'arma';
      else if (!p.equipados?.secundaria) slotDestino = 'secundaria';
      else slotDestino = 'arma';
    }
    p.equipados = { ...p.equipados, [slotDestino]: itemId };
    return true;
  }

  function desequipar(p, slot) {
    const e = { ...p.equipados };
    delete e[slot];
    p.equipados = e;
  }

  function descartar(p, itemId) {
    const item=p.inventario.itens.find(i=>i.id===itemId);
    if(item?.runa)adicionarMaterial(p,item.runa,1);
    p.inventario.itens = p.inventario.itens.filter((i) => i.id !== itemId);
    for (const [slot, id] of Object.entries(p.equipados)) if (id === itemId) desequipar(p, slot);
  }

  const VENDA_RARIDADE = { comum: 1, incomum: 1.4, raro: 2, epico: 3.5, lendario: 6, mitico: 10 };
  const DESMONTE_RARIDADE = { comum: [1, 1, 2], incomum: [1, 1, 3], raro: [2, 1, 4], epico: [3, 2, 6], lendario: [5, 3, 10], mitico: [8, 5, 16] };
  function valorVendaItem(item) {
    if (!item) return 0;
    // sobe com o nível e com a raridade; peça da oficina (sem raridade) vale como comum
    const base = Math.round((10 + nivelRequeridoEquip(item) * 2) * (VENDA_RARIDADE[item.raridade] || 1));
    const apr = (item.aprimoramento || 0) * Math.round(base * 0.25);
    return base + apr;
  }

  function materiaisDesmonte(item) {
    if (!item) return {};
    const res = {};
    const rec = item.receita && RECEITAS[item.receita];
    if (rec && rec.custo) {
      for (const [m, q] of Object.entries(rec.custo)) {
        const recup = Math.max(1, Math.floor(q * 0.5));
        res[m] = (res[m] || 0) + recup;
      }
    } else {
      // Relíquia ou item legado: devolve cristal, núcleo e pó conforme raridade
      [res.cristal, res.nucleo, res.po] = DESMONTE_RARIDADE[item.raridade] || DESMONTE_RARIDADE.comum;
    }
    const apr = item.aprimoramento || 0;
    if (apr > 0) {
      res.po = (res.po || 0) + apr * 2;
      if (apr >= 3) res.cristal = (res.cristal || 0) + (apr - 2);
    }
    return res;
  }

  function venderItem(p, itemId) {
    const inv = p.inventario;
    const item = (inv && inv.itens || []).find((i) => i.id === itemId);
    if (!item) return { erro: 'Item não encontrado.' };
    if (Object.values(p.equipados || {}).includes(itemId)) return { erro: 'Desequipe o item na Bolsa antes de vender.' };
    if (item.presente) return { erro: 'Presentes não podem ser vendidos.' };
    if(item.runa)adicionarMaterial(p,item.runa,1);
    const ganho = valorVendaItem(item);
    inv.itens = inv.itens.filter((i) => i.id !== itemId);
    inv.moedas = (inv.moedas || 0) + ganho;
    return { nome: item.nome, ganho };
  }

  function desmontarItem(p, itemId) {
    const inv = p.inventario;
    const item = (inv && inv.itens || []).find((i) => i.id === itemId);
    if (!item) return { erro: 'Item não encontrado.' };
    if (Object.values(p.equipados || {}).includes(itemId)) return { erro: 'Desequipe o item na Bolsa antes de desmontar.' };
    if (item.presente) return { erro: 'Presentes não podem ser desmontados.' };
    if(item.runa)adicionarMaterial(p,item.runa,1);
    const mats = materiaisDesmonte(item);
    inv.itens = inv.itens.filter((i) => i.id !== itemId);
    for (const [m, q] of Object.entries(mats)) adicionarMaterial(p, m, q);
    return { nome: item.nome, materiais: mats };
  }

  // ---------- Natal de 2026: do dia 24 até 25/12 às 23:59, no horário de Brasília ----------
  const NATAL = { inicio: Date.UTC(2026, 11, 24, 3), fim: Date.UTC(2026, 11, 26, 3) - 1 };
  const ehNatal = (agora = Date.now()) => agora >= NATAL.inicio && agora <= NATAL.fim;

  // ---------- Presentes: um por personagem, entregues pela aba Cartas do Correio (src/correio.js) ----------
  // O anel é fixo: não troca, não vende, não desmonta, não aprimora e não recebe runa. Raridade 'mitico' é o Lendário.
  const PRESENTES = {
    primeiras_cores: {
      titulo: 'Um presente para você', de: 'Equipe KROMATIKE', data: '23/12/2026',
      texto: 'Obrigado por jogar KROMATIKE nesta fase beta! Todo Portador ganha este anel, que serve desde o nível 1.',
      item: { nome: 'Anel das Primeiras Cores', slot: 'anel', tipoEquip: 'livre', nivelReq: 1, raridade: 'mitico', oficina: 'joalheiro', base: 'cristal',
        atributos: { xpPct: 0.05, vidaPct: 0.05 }, aprimoramento: 0, vinculado: true, origem: 'Presente do beta' },
    },
    natal_2026: {
      titulo: 'Feliz Natal, Portador!', de: 'Equipe KROMATIKE', data: '24/12/2026', inicio: NATAL.inicio, fim: NATAL.fim,
      texto: 'As cores também voltam no Natal. Obrigado por jogar com a gente!',
      cosmetico: 'capa_noel', materiais: { pocao_xp_natal: 5 },
    },
  };
  // Presente com data: vale para quem entrar no jogo dentro do prazo (o servidor anota), mesmo que só abra a carta depois.
  const presenteAberto = (p, id, agora) => { const c = PRESENTES[id]; return !c.fim || (agora >= c.inicio && agora <= c.fim) || !!p?.estado_servidor?.direitos?.[id]; };
  const presentesPendentes = (p, agora = Date.now()) => Object.keys(PRESENTES).filter((id) => !p?.estado_servidor?.presentes?.[id] && presenteAberto(p, id, agora));
  function anotarPresenca(p, agora) {
    const est = p.estado_servidor = p.estado_servidor || {};
    for (const [id, c] of Object.entries(PRESENTES)) if (c.fim && agora >= c.inicio && agora <= c.fim && !est.presentes?.[id]) est.direitos = { ...est.direitos, [id]: true };
  }
  const itemPresente = (id) => ({ id: 'presente_' + id, presente: id, ...PRESENTES[id].item, atributos: { ...PRESENTES[id].item.atributos } });
  // Poções de XP: o tempo soma ao usar outra igual; com as duas ativas vale a maior.
  const POCOES_XP = {
    elixir_xp_3h: { pct: 0.10, ms: 3 * 3600000, campo: 'xp_boost_ate' },
    pocao_xp_natal: { pct: 0.20, ms: 30 * 60000, campo: 'xp_natal_ate' },
  };
  const bonusPocaoXp = (est, agora) => Math.max(0, ...Object.values(POCOES_XP).map((c) => ((Number(est?.[c.campo]) || 0) > agora ? c.pct : 0)));
  function usarPocaoXp(p, id, agora) {
    const c = Object.hasOwn(POCOES_XP, id) ? POCOES_XP[id] : null, mats = p.inventario?.materiais || {}, qtd = c ? mats[id] || 0 : 0;
    if (qtd < 1) return { erro: 'Você não tem essa poção na bolsa.' };
    if (qtd > 1) mats[id] = qtd - 1; else delete mats[id];
    const est = p.estado_servidor;
    est[c.campo] = Math.max(Number(est[c.campo]) || 0, agora) + c.ms;
    return { [c.campo]: est[c.campo], restante: qtd - 1 };
  }
  function receberPresente(p, id, agora = Date.now()) {
    if (typeof id !== 'string' || !Object.hasOwn(PRESENTES, id)) return { erro: 'Presente desconhecido.' };
    const est = p.estado_servidor = p.estado_servidor || {};
    if (est.presentes?.[id]) return { erro: 'Você já recebeu este presente.' };
    if (!presenteAberto(p, id, agora)) return { erro: 'O prazo deste presente já passou.' };
    const c = PRESENTES[id];
    if (!c.item) {
      if (c.cosmetico) {
        const cs = est.cosmeticos ||= { tem: [], usa: {} };
        if (!(cs.tem ||= []).includes(c.cosmetico)) cs.tem.push(c.cosmetico);
        usarCosmetico(p, COSMETICOS[c.cosmetico].tipo, c.cosmetico);
      }
      for (const [m, q] of Object.entries(c.materiais || {})) adicionarMaterial(p, m, q);
      est.presentes = { ...est.presentes, [id]: true };
      return { cosmetico: c.cosmetico || null, materiais: { ...c.materiais } };
    }
    const item = itemPresente(id), livre = ['anel', 'anel2'].find((s) => !p.equipados?.[s]);
    if (!livre && itensNaMochila(p) >= MAX_MOCHILA) return { erro: 'Sua mochila está cheia. Libere um espaço e tente de novo.' };
    p.inventario.itens.push(item);
    if (livre) p.equipados = { ...p.equipados, [livre]: item.id };
    est.presentes = { ...est.presentes, [id]: true };
    return { item, equipado: !!livre };
  }

  function conjuntosAtivos(p) {
    const contagem = {}, usados=new Set();
    const itens = (p.inventario && p.inventario.itens) || [];
    for (const [slot, id] of Object.entries(p.equipados || {})) {
      const it = itens.find((i) => i.id === id);
      if (!it) continue;
      const chaveUso = it.codigo ? (slot === 'secundaria' && p.classe === 'lamina' && tipoEquipDe(it) === 'adagas' ? it.codigo + '#2' : it.codigo) : null;
      if (chaveUso && usados.has(chaveUso)) continue;
      if (chaveUso) usados.add(chaveUso);
      const cid = it.conjunto || (RECEITAS[it.receita] && RECEITAS[it.receita].conjunto);
      if (cid && CONJUNTOS[cid]) contagem[cid] = (contagem[cid] || 0) + 1;
    }
    return Object.entries(contagem).map(([id, qtd]) => {
      const c = CONJUNTOS[id];
      const ativo = [...c.niveis].reverse().find((n) => qtd >= n.pecas) || null;
      const proximo = c.niveis.find((n) => qtd < n.pecas) || null;
      return { id, nome: c.nome, cor: c.cor, qtd, maxPecas: c.niveis[c.niveis.length - 1].pecas, ativo, proximo };
    }).sort((a, b) => b.qtd - a.qtd);
  }

  function bonusEquipamento(p) {
    const b = { dano: 0, vida: 0, critico: 0, reducao: 0, energia: 0, vidaPct: 0, xpPct: 0, matiz: {} };
    for (const id of Object.values(p.equipados || {})) {
      const item = (p.inventario?.itens || []).find((i) => i.id === id);
      if (!item) continue;
      for (const k of Object.keys(item.atributos)) {
        const v = valorItem(item, k);
        if (k === 'matiz') b.matiz[item.matiz] = (b.matiz[item.matiz] || 0) + Math.round(v);
        else b[k] += v;
      }
    }
    for (const cj of conjuntosAtivos(p)) {
      if (!cj.ativo) continue;
      if (cj.ativo.efeito) b.conjunto=cj.ativo.indice;
      for (const [k, v] of Object.entries(cj.ativo.bonus)) b[k] = (b[k] || 0) + v;
    }
    return b;
  }

  // ---------- Plano de Up (Nv 1 → Nv 60) ----------
  // Cada faixa tem pelo menos duas regiões abertas e as dungeons: quem joga escolhe para onde ir (conferido em tools/testar-jogo.cjs).
  const PLANO_UP = [
    { faixa: 'Nv 1–5', titulo: 'Despertar no Mundo Cinza', zonas: 'Clareira Cinzenta · Bosque das Cinzas · Margem Anil',
      foco: 'Aprenda a lutar, minere ferro e produza o seu primeiro conjunto na praça.',
      dica: 'Ponha seus pontos de nível nas cores das skills que você mais usa (+1% por ponto).' },
    { faixa: 'Nv 5–10', titulo: 'Primeira cidade', zonas: 'Brasaforte · sudeste do Bosque e da Margem · dungeons na faixa Nv 1–10',
      foco: 'Enfrente os bichos de fogo ou siga nas terras cinzas: os dois lados servem até o Nv 9.',
      dica: 'Habilidades Anil causam +45% de dano em Brasaforte.' },
    { faixa: 'Nv 10–15', titulo: 'Fogo ou gelo', zonas: 'Oeste de Brasaforte · Maré Funda · dungeons na faixa Nv 10–19',
      foco: 'Escolha o lado mais fácil para as suas cores. O Senhor da Fornalha e o Arauto Desbotado esperam no fundo das dungeons.',
      dica: 'Rubro vence Anil, e Anil vence Rubro. As primeiras Relíquias caem nos chefes.' },
    { faixa: 'Nv 15–20', titulo: 'Maré alta ou sol', zonas: 'Sul de Maré Funda · Solária · dungeons na faixa Nv 10–19',
      foco: 'Prepare-se para a Prova da 1ª Subclasse, que abre no Nv 20.',
      dica: 'Do Nv 16 em diante, os monstros marcam o chão e estouram na vez seguinte: saia antes de passar a vez.' },
    { faixa: 'Nv 20–25', titulo: 'Subclasse', zonas: 'Norte de Solária · Vespéria · dungeons na faixa Nv 20–29',
      foco: 'Faça a Prova da 1ª Subclasse e escolha o seu caminho.',
      dica: 'Violeta vence Áureo, e Áureo vence Violeta: escolha a cidade pela cor que você usa.' },
    { faixa: 'Nv 25–30', titulo: 'Pântano ou cristal', zonas: 'Vespéria · sudoeste da Serra do Prisma · dungeons na faixa Nv 20–29',
      foco: 'Derrote a Viúva do Crepúsculo e o Lorde do Crepúsculo, ou suba a Serra mais cedo.',
      dica: 'Leve poções contra veneno e corrosão em Vespéria.' },
    { faixa: 'Nv 30–35', titulo: 'Terras altas', zonas: 'Sudeste de Vespéria · Serra do Prisma · dungeons na faixa Nv 30–39',
      foco: 'Aqui começam os minichefes fortes. No mapa, procure os chefões do mundo Nv 30 com o seu grupo.',
      dica: 'O Coração do Cinzento abre no Nv 30.' },
    { faixa: 'Nv 35–40', titulo: 'Neve no horizonte', zonas: 'Serra do Prisma · sul dos Picos do Silêncio · dungeons na faixa Nv 30–39',
      foco: 'Cace Titãs e Quimeras no cristal, ou Linces e Gigantes na neve.',
      dica: 'Troque o equipamento a cada 5 níveis: a diferença pesa a partir daqui.' },
    { faixa: 'Nv 40–45', titulo: 'Elites', zonas: 'Serra do Prisma · Picos do Silêncio · dungeons na faixa Nv 40–50',
      foco: 'Vença as variantes Elite e a Matriarca do Prisma.',
      dica: 'As Elites da Serra servem para a missão Eco do Prisma Antigo.' },
    { faixa: 'Nv 45–50', titulo: 'Subida final', zonas: 'Picos do Silêncio · leste do Planalto Astral · dungeons na faixa Nv 40–50',
      foco: 'Conquiste o Forte Congelado e derrote o Vigia do Núcleo.',
      dica: 'Junte 3 ou 4 jogadores para o Cinzento Devorador, no Planalto Astral.' },
    { faixa: 'Nv 50–55', titulo: 'Segunda subclasse', zonas: 'Planalto Astral · oeste da Fronteira do Eclipse · dungeons na faixa Nv 50–60',
      foco: 'Faça a Prova da 2ª Subclasse, que abre no Nv 50.',
      dica: 'Bastilha solta armadura pesada; Claustro, couro e tecido; Arsenal, armas.' },
    { faixa: 'Nv 55–60', titulo: 'Fim do mundo', zonas: 'Sudoeste do Planalto Astral · Fronteira do Eclipse · dungeons na faixa Nv 50–60',
      foco: 'Vença o Arquiteto do Eclipse e o Soberano do Sol Negro.',
      dica: 'A última skill da sua subclasse chega no Nv 60.' },
  ];

  // ---------- Missões guiadas (Provas de Prisma — salvas em estado_servidor.missoes) ----------
  // nv: a missão só abre nesse nível. Antes dele, nada conta e não dá para resgatar. O XP é uma fatia da barra daquele nível, igual para
  // missões do mesmo tipo e que diminui aos poucos, sem degrau. Comum: 8% até o Nv 9, 5% no 20, 3,5% no 30 e 2% no 45. Chefe: uma vez e meia a comum.
  // Principal: 22% até o Nv 22, 13% no 30 e 6% no 45. Do 45 em diante a principal paga de 3% a 6% e a comum menos de 2%, para missão não substituir a caça.
  const MISSOES = [
    { id: 'primeira_luta', nv: 1, nome: 'Primeiros Passos no Cinza', desc: 'Derrote 3 monstros em qualquer região.',                        tipo: 'matar',     meta: 3,  rec: { xp: 55,   moedas: 35,  pocoes: 2 } },
    { id: 'primeiro_minerio', nv: 1, nome: 'Sondando o Solo',           desc: 'Minere 3 veios de minério pelo mapa.',                          tipo: 'minerar',   meta: 3,  rec: { xp: 45,   moedas: 30 } },
    { id: 'primeira_forja', nv: 1, nome: 'Mãos à Obra',               desc: 'Produza 1 equipamento em qualquer oficina da praça.',   tipo: 'forjar',    meta: 1,  rec: { xp: 70,   moedas: 45 } },
    { id: 'vestir_conjunto', nv: 1, nome: 'Armado para o Cinza',       desc: 'Vista pelo menos 3 equipamentos ao mesmo tempo na bolsa.',      tipo: 'equipados', meta: 3,  rec: { xp: 90,  moedas: 60,  pocoes: 2 } },
    { id: 'asas_fuligem', nv: 2, nome: 'Asas na Fuligem', desc: 'Derrote 6 Corvos das Cinzas na Clareira ou no Bosque das Cinzas.', tipo: 'matarTipo', tipos: ['corvo_cinza'], meta: 6, rec: { xp: 15, moedas: 15, pocoes: 1 } },
    { id: 'tampa_entreaberta', nv: 2, nome: 'Tampa Entreaberta', desc: 'Abra 1 baú que aparece pelo mapa.', tipo: 'bau', meta: 1, rec: { xp: 15, moedas: 15, pocoes: 1 } },
    { id: 'caca_borroes', nv: 3, nome: 'Fome de Cor',               desc: 'Derrote 3 Borrões, Lobos Desbotados ou Desbotados Grandes.',    tipo: 'matarTipo', tipos: ['borrao', 'lobo_desbotado', 'grande', 'espectro_tinta'], meta: 3, rec: { xp: 120, moedas: 80 } },
    { id: 'fome_margem', nv: 3, nome: 'Fome na Margem', desc: 'Derrote 6 Borrões na Margem Anil ou na Clareira.', tipo: 'matarTipo', tipos: ['borrao'], meta: 6, rec: { xp: 20, moedas: 25, pocoes: 1 } },
    { id: 'matilha_sem_cor', nv: 4, nome: 'Matilha sem Cor', desc: 'Derrote 8 Lobos Desbotados.', tipo: 'matarTipo', tipos: ['lobo_desbotado'], meta: 8, rec: { xp: 25, moedas: 30, pocoes: 1 } },
    { id: 'bolsos_minerio', nv: 4, nome: 'Bolsos de Minério', desc: 'Minere 6 veios de minério.', tipo: 'minerar', meta: 6, rec: { xp: 25, moedas: 30, pocoes: 1 } },
    { id: 'prova_cidades', nv: 5, nome: 'As Quatro Cidades',         desc: 'Derrote 5 monstros nas cidades das cores.',                     tipo: 'matarTipo', tipos: ['salamandra', 'cao_brasa', 'golem_brasa', 'mariposa', 'falcao_solar', 'sentinela', 'caranguejo', 'espirito', 'serpente_gelo', 'sombra', 'cogumelo_esporo', 'aranha'], meta: 5, rec: { xp: 210, moedas: 140, pocoes: 3 } },
    { id: 'mestre_forja', nv: 5, nome: 'Aprimorando o Aço',         desc: 'Aprimore 1 equipamento (+1 ou mais) em uma oficina.',           tipo: 'aprimorar', meta: 1,  rec: { xp: 130,  moedas: 90 } },
    { id: 'rabo_brasa', nv: 5, nome: 'Rabo de Brasa', desc: 'Derrote 6 Salamandras de cinza em Brasaforte.', tipo: 'matarTipo', tipos: ['salamandra'], meta: 6, rec: { xp: 30, moedas: 40, pocoes: 1 } },
    { id: 'tinta_viva', nv: 6, nome: 'Tinta Viva', desc: 'Derrote 9 Espectros de Tinta no Bosque ou na Margem.', tipo: 'matarTipo', tipos: ['espectro_tinta'], meta: 9, rec: { xp: 40, moedas: 50, pocoes: 1 } },
    { id: 'fim_da_trilha', nv: 6, nome: 'Fim da Trilha', desc: 'Derrote 8 criaturas cinzas Ferozes (Nv 7 ou maior) na Mata Profunda, no Bosque das Cinzas, ou no Estuário Cinza, na Margem Anil.', tipo: 'matarTipo', tipos: ['lobo_desbotado_n7', 'grande_n7', 'borrao_n7', 'espectro_tinta_n9', 'grande_n9'], meta: 8, rec: { xp: 40, moedas: 50, pocoes: 1 } },
    { id: 'focinho_chamas', nv: 7, nome: 'Focinho em Chamas', desc: 'Derrote 9 Cães de brasa em Brasaforte.', tipo: 'matarTipo', tipos: ['cao_brasa'], meta: 9, rec: { xp: 50, moedas: 60, pocoes: 1 } },
    { id: 'aprendiz_bancada', nv: 7, nome: 'Aprendiz de Bancada', desc: 'Produza 3 equipamentos nas oficinas.', tipo: 'forjar', meta: 3, rec: { xp: 50, moedas: 60, pocoes: 1 } },
    { id: 'vigias_cinza', nv: 8, nome: 'Os Vigias do Cinza', desc: 'Derrote 2 minichefes que rondam as primeiras regiões: Alfa Cinzento, Corvo Ancião, Espectro da Maré ou Colosso de Brasa (Nv 6–11).', tipo: 'matarTipo', tipos: ['alfa_cinzento', 'corvo_ancio', 'espectro_mare', 'colosso_brasa'], meta: 2, rec: { xp: 180, moedas: 180, pocoes: 3 } },
    { id: 'veia_basalto', nv: 8, nome: 'Veia de Basalto', desc: 'Minere 12 veios de minério.', tipo: 'minerar', meta: 12, rec: { xp: 65, moedas: 70, pocoes: 1 } },
    { id: 'golens_basalto', nv: 9, nome: 'Pedra que Queima', desc: 'Derrote 11 Golens de Basalto em Brasaforte.', tipo: 'matarTipo', tipos: ['golem_brasa'], meta: 11, rec: { xp: 80, moedas: 80, pocoes: 1 } },
    { id: 'primeiro_tesouro', nv: 9, nome: 'Tesouro Guardado', desc: 'Abra 1 baú dentro de uma dungeon.', tipo: 'bauDungeon', meta: 1, rec: { xp: 80, moedas: 80, pocoes: 1 } },
    { id: 'espiritos_mare', nv: 10, nome: 'Vozes da Maré', desc: 'Duas etapas, uma de cada vez.', tipo: 'etapas', chave: 'espiritos_mare_et', meta: 14, etapas: [
      { txt: 'Derrote 9 Espíritos da maré', onde: 'Maré Funda', meta: 9, tipos: ['espirito'] },
      { txt: 'Minere 5 veios de minério', onde: 'qualquer região', meta: 5, tipo: 'minerar' },
    ], rec: { xp: 95, moedas: 90, pocoes: 2 } },
    { id: 'fundo_poco', nv: 10, nome: 'O Primeiro Trono', desc: 'Derrote o chefe de qualquer dungeon.', tipo: 'matarVale', vale: (m) => !!m.chefe && !m.raid && !m.variante && m.nivel >= 10, meta: 1, rec: { xp: 140, moedas: 130, pocoes: 2 } },
    { id: 'brutos_magma', nv: 11, nome: 'Punho de Magma', desc: 'Derrote 3 Brutos de Magma em Brasaforte ou na Fornalha Profunda.', tipo: 'matarTipo', tipos: ['colosso_brasa'], meta: 3, rec: { xp: 160, moedas: 140, pocoes: 2 } },
    { id: 'guardiao_cripta', nv: 11, nome: 'Quem Guarda a Cripta', desc: 'Derrote o Guardião da Cripta, faixa Nv 10–19 da Cripta Desbotada.', tipo: 'matarTipo', tipos: ['guardiao_cinza'], meta: 1, rec: { xp: 160, moedas: 140, pocoes: 2 } },
    { id: 'gelo_mare', chave: 'gelo_mare_v2', antes: ['gelo_mare', 8], nv: 12, nome: 'Gelo que Anda', desc: 'Derrote 13 monstros de Maré Funda ou do Santuário Submerso.', tipo: 'matarTipo', tipos: ['espirito', 'caranguejo', 'serpente_gelo', 'leviata_geada'], meta: 13, rec: { xp: 380, moedas: 260, pocoes: 4 } },
    { id: 'senhor_fornalha', nv: 12, nome: 'Coração da Fornalha',       desc: 'Derrote o Senhor da Fornalha na dungeon sob Brasaforte, faixa Nv 10–19 (Nv 12).', tipo: 'matarTipo', tipos: ['senhor_brasa'], meta: 1, rec: { xp: 410, moedas: 260, pocoes: 4 } },
    { id: 'pincas_geada', nv: 12, nome: 'Pinças de Geada', desc: 'Duas etapas, uma de cada vez.', tipo: 'etapas', chave: 'pincas_geada_et', meta: 11, etapas: [
      { txt: 'Derrote 10 Caranguejos de geada', onde: 'Maré Funda', meta: 10, tipos: ['caranguejo'] },
      { txt: 'Abra 1 baú de dungeon', onde: 'a câmara do tesouro e o chefe deixam um cada', meta: 1, tipo: 'bauDungeon' },
    ], rec: { xp: 120, moedas: 120, pocoes: 2 } },
    { id: 'arauto_cripta', nv: 13, nome: 'O Segredo da Cripta',       desc: 'Derrote o Arauto Desbotado no fundo da Cripta Desbotada, faixa Nv 10–19 (Nv 13).', tipo: 'matarTipo', tipos: ['arauto'], meta: 1, rec: { xp: 510, moedas: 320, pocoes: 5 } },
    { id: 'caca_tesouro', nv: 13, nome: 'Caça ao Tesouro', desc: 'Abra 6 baús que aparecem pelo mapa.', tipo: 'bau', meta: 6, rec: { xp: 140, moedas: 130, pocoes: 2 } },
    { id: 'fissuras_acesas', nv: 13, nome: 'Fissuras Acesas', desc: 'Derrote 11 feras de fogo Ferozes (Nv 12 ou maior) nas Fissuras de Magma, a sudoeste de Brasaforte.', tipo: 'matarTipo', tipos: ['golem_brasa_n12', 'cao_brasa_n12', 'golem_brasa_n14', 'cao_brasa_n15'], meta: 11, rec: { xp: 140, moedas: 130, pocoes: 2 } },
    { id: 'serpentes_geada', nv: 14, nome: 'Escamas de Gelo', desc: 'Duas etapas, uma de cada vez.', tipo: 'etapas', chave: 'serpentes_geada_et', meta: 12, etapas: [
      { txt: 'Derrote 11 Serpentes de Geada', onde: 'Maré Funda', meta: 11, tipos: ['serpente_gelo'] },
      { txt: 'Derrote 1 Serpente Abissal', onde: 'Maré Funda ou Santuário Submerso', meta: 1, tipos: ['leviata_geada'] },
    ], rec: { xp: 160, moedas: 140, pocoes: 2 } },
    { id: 'fio_da_lamina', nv: 14, nome: 'No Fio da Lâmina', desc: 'Aprimore equipamentos 3 vezes nas oficinas.', tipo: 'aprimorar', meta: 3, rec: { xp: 160, moedas: 140, pocoes: 2 } },
    { id: 'mariposas_luz', nv: 15, nome: 'Atraídas pela Luz', desc: 'Duas etapas, uma de cada vez.', tipo: 'etapas', chave: 'mariposas_luz_et', meta: 19, etapas: [
      { txt: 'Derrote 11 Mariposas de luz', onde: 'Solária', meta: 11, tipos: ['mariposa'] },
      { txt: 'Minere 8 veios de minério', onde: 'qualquer região', meta: 8, tipo: 'minerar' },
    ], rec: { xp: 180, moedas: 160, pocoes: 2 } },
    { id: 'abissais', nv: 15, nome: 'O que Nada Embaixo', desc: 'Derrote 3 Serpentes Abissais em Maré Funda ou no Santuário Submerso.', tipo: 'matarTipo', tipos: ['leviata_geada'], meta: 3, rec: { xp: 270, moedas: 220, pocoes: 2 } },
    { id: 'senhora_santuario', nv: 16, nome: 'Trono da Maré Congelada',   desc: 'Derrote a Senhora da Maré no Santuário Submerso, faixa Nv 10–19 (Nv 16).',      tipo: 'matarTipo', tipos: ['senhora_mare'], meta: 1, rec: { xp: 750, moedas: 400, pocoes: 5 } },
    { id: 'saqueador_ruinas', nv: 16, nome: 'Saqueador de Ruínas', desc: 'Abra 4 baús dentro de dungeons.', tipo: 'bauDungeon', meta: 4, rec: { xp: 210, moedas: 170, pocoes: 2 } },
    { id: 'sol_solaria', chave: 'sol_solaria_v2', antes: ['sol_solaria', 10], nv: 17, nome: 'Contra o Sol', desc: 'Derrote 17 monstros de Solária ou da Cidadela do Zênite.', tipo: 'matarTipo', tipos: ['mariposa', 'falcao_solar', 'sentinela', 'cavaleiro_solar', 'guardiao_sol', 'grifo_dourado'], meta: 17, rec: { xp: 880, moedas: 450, pocoes: 5 } },
    { id: 'falcoes_solares', nv: 17, nome: 'Sombra no Trigo', desc: 'Duas etapas, uma de cada vez.', tipo: 'etapas', chave: 'falcoes_solares_et', meta: 15, etapas: [
      { txt: 'Derrote 12 Falcões Solares', onde: 'Solária', meta: 12, tipos: ['falcao_solar'] },
      { txt: 'Abra 3 baús do mapa', onde: 'aparecem de tempos em tempos em cada região', meta: 3, tipo: 'bau' },
    ], rec: { xp: 230, moedas: 190, pocoes: 2 } },
    { id: 'sala_guarda', nv: 18, nome: 'A Sala da Guarda', desc: 'Derrote 4 minichefes de nível 15 ou maior, no mundo ou em dungeons.', tipo: 'matarVale', vale: (m) => !!m.minichefe && m.nivel >= 15, meta: 4, rec: { xp: 390, moedas: 290, pocoes: 2 } },
    { id: 'veio_profundo', nv: 18, nome: 'Veio Profundo', desc: 'Minere 25 veios de minério.', tipo: 'minerar', meta: 25, rec: { xp: 260, moedas: 210, pocoes: 2 } },
    { id: 'sentinelas_pedra', nv: 19, nome: 'Pedra em Vigília', desc: 'Duas etapas, uma de cada vez.', tipo: 'etapas', chave: 'sentinelas_pedra_et', meta: 16, etapas: [
      { txt: 'Derrote 14 Sentinelas de pedra', onde: 'Solária', meta: 14, tipos: ['sentinela'] },
      { txt: 'Derrote 2 Guardiões Dourados', onde: 'Solária', meta: 2, tipos: ['guardiao_sol'] },
    ], rec: { xp: 290, moedas: 220, pocoes: 2 } },
    { id: 'mare_alta', nv: 19, nome: 'Maré Alta', desc: 'Derrote 14 criaturas do gelo (Nv 17 ou maior) no Abismo Gelado, a sudoeste de Maré Funda.', tipo: 'matarTipo', tipos: ['caranguejo_n17', 'serpente_gelo_n19', 'caranguejo_n20'], meta: 14, rec: { xp: 300, moedas: 220, pocoes: 2 } },
    { id: 'despertar_sub1', chave: 'prova1_etapas', nv: 20, nome: 'Prova da 1ª Subclasse', desc: 'Três etapas, uma de cada vez. Só conta o que você derrotar a partir do nível 20. No fim, você escolhe sua subclasse, e a escolha é para sempre.', tipo: 'provas', meta: 15, etapas: [
      { txt: 'Derrote 12 monstros de nível 18 ou maior', onde: 'Solária, Vespéria ou dungeons', meta: 12, vale: (m) => m.nivel >= 18 },
      { txt: 'Derrote 2 minichefes de nível 15 ou maior', onde: 'Guardião do Sol em Solária, Leviatã de Geada em Maré Funda ou a sala da guarda de uma dungeon', meta: 2, vale: (m) => !!m.minichefe && m.nivel >= 15 },
      { txt: 'Derrote o chefe de uma dungeon, nível 16 ou maior', onde: 'faixa Nv 10–19 do Santuário, da Cidadela ou da Fenda, ou qualquer faixa acima', meta: 1, vale: (m) => !!m.chefe && !m.raid && m.nivel >= 16 },
    ], rec: { xp: 1400, moedas: 500, pocoes: 6 } },
    { id: 'cavaleiros_solares', nv: 20, nome: 'Juramento Dourado', desc: 'Duas etapas, uma de cada vez.', tipo: 'etapas', chave: 'cavaleiros_solares_et', meta: 15, etapas: [
      { txt: 'Derrote 14 Cavaleiros Solares', onde: 'Solária', meta: 14, tipos: ['cavaleiro_solar'] },
      { txt: 'Derrote 1 chefe de dungeon de nível 16 ou maior', onde: 'no fundo de qualquer dungeon desse nível', meta: 1, vale: (m) => !!m.chefe && !m.raid && !m.variante && m.nivel >= 16 },
    ], rec: { xp: 330, moedas: 240, pocoes: 2 } },
    { id: 'guardioes_dourados', nv: 20, nome: 'Ouro que Anda', desc: 'Derrote 4 Guardiões Dourados em Solária.', tipo: 'matarTipo', tipos: ['guardiao_sol'], meta: 4, rec: { xp: 490, moedas: 340, pocoes: 2 } },
    { id: 'sombras_vesperia', nv: 21, nome: 'Sem Dono', desc: 'Duas etapas, uma de cada vez.', tipo: 'etapas', chave: 'sombras_vesperia_et', meta: 24, etapas: [
      { txt: 'Derrote 14 Sombras', onde: 'Vespéria', meta: 14, tipos: ['sombra'] },
      { txt: 'Minere 10 veios de minério', onde: 'qualquer região', meta: 10, tipo: 'minerar' },
    ], rec: { xp: 360, moedas: 260, pocoes: 2 } },
    { id: 'grifo_cidadela', nv: 21, nome: 'Asas do Zênite', desc: 'Derrote o Grifo Dourado 2 vezes na Cidadela do Zênite, faixa Nv 20–29.', tipo: 'matarTipo', tipos: ['grifo_dourado'], meta: 2, rec: { xp: 540, moedas: 360, pocoes: 2 } },
    { id: 'arconte_zenite', nv: 22, nome: 'Queda do Zênite', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'arconte_zenite_et', antes: ['arconte_zenite', 1], meta: 16, etapas: [
      { txt: 'Derrote 14 Falcões, Sentinelas ou Cavaleiros Solares', onde: 'Solária ou Cidadela do Zênite', meta: 14, tipos: ['falcao_solar', 'sentinela', 'cavaleiro_solar'] },
      { txt: 'Derrote 1 Grifo Dourado', onde: 'Cidadela do Zênite, faixa Nv 20–29', meta: 1, tipos: ['grifo_dourado'] },
      { txt: 'Derrote o Arconte Solar', onde: 'no fundo da mesma dungeon', meta: 1, tipos: ['arconte_solar'] },
    ], rec: { xp: 1850, moedas: 600, pocoes: 6 } },
    { id: 'mestre_bancada', nv: 22, nome: 'Mestre de Bancada', desc: 'Produza 6 equipamentos nas oficinas.', tipo: 'forjar', meta: 6, rec: { xp: 400, moedas: 280, pocoes: 2 } },
    { id: 'noite_vesperia', chave: 'noite_vesperia_v2', antes: ['noite_vesperia', 10], nv: 23, nome: 'Noite em Vespéria', desc: 'Derrote 22 monstros de Vespéria ou da Fenda.', tipo: 'matarTipo', tipos: ['sombra', 'cogumelo_esporo', 'aranha', 'tecelao_sombrio', 'viuva_eclipse', 'coruja_penumbra', 'sapo_devorador', 'hidra_esporos'], meta: 22, rec: { xp: 2000, moedas: 650, pocoes: 6 } },
    { id: 'cogumelos_errantes', nv: 23, nome: 'Pés de Esporo', desc: 'Duas etapas, uma de cada vez.', tipo: 'etapas', chave: 'cogumelos_errantes_et', meta: 20, etapas: [
      { txt: 'Derrote 16 Cogumelos Errantes', onde: 'Vespéria', meta: 16, tipos: ['cogumelo_esporo'] },
      { txt: 'Abra 4 baús do mapa', onde: 'aparecem de tempos em tempos em cada região', meta: 4, tipo: 'bau' },
    ], rec: { xp: 440, moedas: 300, pocoes: 2 } },
    { id: 'dez_tampas', nv: 24, nome: 'Quinze Tampas', desc: 'Abra 15 baús que aparecem pelo mapa.', tipo: 'bau', meta: 15, rec: { xp: 480, moedas: 320, pocoes: 2 } },
    { id: 'tres_tronos', nv: 24, nome: 'Três Tronos', desc: 'Derrote 3 chefes de dungeon de nível 20 ou maior.', tipo: 'matarVale', vale: (m) => !!m.chefe && !m.raid && !m.variante && m.nivel >= 20, meta: 3, rec: { xp: 730, moedas: 440, pocoes: 2 } },
    { id: 'sol_a_pino', nv: 24, nome: 'Sol a Pino', desc: 'Derrote 16 guardas do sol Selvagens (Nv 21 ou maior) nas Dunas Douradas, a noroeste de Solária.', tipo: 'matarTipo', tipos: ['falcao_solar_n21', 'mariposa_n21', 'cavaleiro_solar_n23', 'sentinela_n25'], meta: 16, rec: { xp: 480, moedas: 320, pocoes: 2 } },
    { id: 'fundo_terra', chave: 'fundo_terra_v2', antes: ['fundo_terra', 25], nv: 25, nome: 'Fundo da Terra', desc: 'Minere 35 veios de minério em qualquer região.', tipo: 'minerar', meta: 35, rec: { xp: 2300, moedas: 700, pocoes: 4 } },
    { id: 'aranhas_veneno', nv: 25, nome: 'Teia Amarga', desc: 'Duas etapas, uma de cada vez.', tipo: 'etapas', chave: 'aranhas_veneno_et', meta: 17, etapas: [
      { txt: 'Derrote 16 Aranhas de veneno', onde: 'Vespéria', meta: 16, tipos: ['aranha'] },
      { txt: 'Derrote 1 Viúva do Crepúsculo', onde: 'Vespéria', meta: 1, tipos: ['viuva_eclipse'] },
    ], rec: { xp: 530, moedas: 340, pocoes: 2 } },
    { id: 'teceloes_sombrios', nv: 26, nome: 'Fios da Noite', desc: 'Duas etapas, uma de cada vez.', tipo: 'etapas', chave: 'teceloes_sombrios_et', meta: 19, etapas: [
      { txt: 'Derrote 17 Tecelões Sombrios', onde: 'Vespéria', meta: 17, tipos: ['tecelao_sombrio'] },
      { txt: 'Abra 2 baús de dungeon', onde: 'a câmara do tesouro e o chefe deixam um cada', meta: 2, tipo: 'bauDungeon' },
    ], rec: { xp: 580, moedas: 360, pocoes: 2 } },
    { id: 'viuvas_crepusculo', nv: 26, nome: 'A Viúva', desc: 'Derrote 4 Viúvas do Crepúsculo em Vespéria.', tipo: 'matarTipo', tipos: ['viuva_eclipse'], meta: 4, rec: { xp: 870, moedas: 500, pocoes: 2 } },
    { id: 'hidras_fenda', nv: 27, nome: 'Muitas Cabeças', desc: 'Derrote 3 Hidras de Esporos na Fenda de Vespéria, faixa Nv 20–29.', tipo: 'matarTipo', tipos: ['hidra_esporos'], meta: 3, rec: { xp: 960, moedas: 530, pocoes: 2 } },
    { id: 'cofres_antigos', nv: 27, nome: 'Cofres Antigos', desc: 'Abra 10 baús dentro de dungeons.', tipo: 'bauDungeon', meta: 10, rec: { xp: 640, moedas: 380, pocoes: 2 } },
    { id: 'pe_da_serra', nv: 27, nome: 'Ao Pé da Serra', desc: 'Derrote 17 criaturas de cristal (Nv 25 a 29) no Desfiladeiro das Gárgulas, a sudoeste da Serra do Prisma.', tipo: 'matarTipo', tipos: ['gargula_prisma_n25', 'carneiro_cristal_n25', 'gargula_prisma_n28', 'carneiro_cristal_n28', 'escorpiao_quartzo_n29'], meta: 17, rec: { xp: 640, moedas: 380, pocoes: 2 } },
    { id: 'lorde_fenda', nv: 28, nome: 'Fim do Crepúsculo', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'lorde_fenda_et', antes: ['lorde_fenda', 1], meta: 18, etapas: [
      { txt: 'Derrote 16 criaturas de Vespéria', onde: 'Vespéria ou Fenda de Vespéria', meta: 16, tipos: ['sombra', 'cogumelo_esporo', 'aranha', 'tecelao_sombrio'] },
      { txt: 'Derrote 1 Hidra de Esporos', onde: 'Fenda de Vespéria, faixa Nv 20–29', meta: 1, tipos: ['hidra_esporos'] },
      { txt: 'Derrote o Lorde do Crepúsculo', onde: 'no fundo da mesma dungeon', meta: 1, tipos: ['lorde_crepusculo'] },
    ], rec: { xp: 2950, moedas: 900, pocoes: 8 } },
    { id: 'corujas_penumbra', nv: 28, nome: 'Olhos na Penumbra', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'corujas_penumbra_et', meta: 29, etapas: [
      { txt: 'Derrote 14 Corujas da Penumbra', onde: 'Vespéria', meta: 14, tipos: ['coruja_penumbra'] },
      { txt: 'Derrote 10 Sapos Devoradores', onde: 'Vespéria', meta: 10, tipos: ['sapo_devorador'] },
      { txt: 'Abra 5 baús do mapa', onde: 'aparecem de tempos em tempos em cada região', meta: 5, tipo: 'bau' },
    ], rec: { xp: 700, moedas: 400, pocoes: 2 } },
    { id: 'sapos_devoradores', nv: 29, nome: 'Língua Comprida', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'sapos_devoradores_et', meta: 20, etapas: [
      { txt: 'Derrote 16 Sapos Devoradores', onde: 'Vespéria', meta: 16, tipos: ['sapo_devorador'] },
      { txt: 'Derrote 2 Viúvas do Crepúsculo', onde: 'Vespéria', meta: 2, tipos: ['viuva_eclipse'] },
      { txt: 'Derrote 2 chefes de dungeon de nível 20 ou maior', onde: 'no fundo de qualquer dungeon desse nível', meta: 2, vale: (m) => !!m.chefe && !m.raid && !m.variante && m.nivel >= 20 },
    ], rec: { xp: 770, moedas: 430, pocoes: 2 } },
    { id: 'fundo_da_fenda', nv: 29, nome: 'Fundo da Fenda', desc: 'Minere 42 veios de minério.', tipo: 'minerar', meta: 42, rec: { xp: 770, moedas: 430, pocoes: 4 } },
    { id: 'rubrak_q', nv: 30, nome: 'A Montanha Viva', desc: 'Derrote o chefão Rubrak na Serra do Prisma. Feito para 4 jogadores. Veja os horários no Mapa.', tipo: 'matarTipo', tipos: ['chefao_serra'], meta: 1, rec: { xp: 1250, moedas: 630, pocoes: 4 } },
    { id: 'zenkar_q', nv: 30, nome: 'O Escaravelho do Sol', desc: 'Derrote o chefão Zenkar em Solária. Feito para 4 jogadores. Veja os horários no Mapa.', tipo: 'matarTipo', tipos: ['chefao_solaria'], meta: 1, rec: { xp: 1250, moedas: 630, pocoes: 4 } },
    { id: 'contratos_ilsa', nv: 30, nome: 'Palavra de Ilsa', desc: 'Receba o prêmio de 5 missões do dia.', tipo: 'contrato', meta: 5, rec: { xp: 840, moedas: 450, pocoes: 4 } },
    { id: 'conquista_serra', nv: 31, nome: 'Guardiões do Prisma', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'conquista_serra_et', antes: ['conquista_serra', 8], meta: 23, etapas: [
      { txt: 'Derrote 18 monstros da Serra do Prisma', onde: 'Serra do Prisma', meta: 18, tipos: ['gargula_prisma', 'carneiro_cristal', 'tita_cristal', 'escorpiao_quartzo', 'quimera_cores'] },
      { txt: 'Abra 3 baús de dungeon', onde: 'a câmara do tesouro e o chefe deixam um cada', meta: 3, tipo: 'bauDungeon' },
      { txt: 'Derrote 2 minichefes de nível 30 ou maior', onde: 'no mundo ou na sala da guarda de uma dungeon', meta: 2, vale: (m) => !!m.minichefe && m.nivel >= 30 },
    ], rec: { xp: 3550, moedas: 1400, pocoes: 8 } },
    { id: 'penumbra_funda', nv: 31, nome: 'Penumbra Funda', desc: 'Derrote 18 criaturas do pântano Ancestrais (Nv 31 ou maior) na Beira do Abismo, a sudeste de Vespéria.', tipo: 'matarTipo', tipos: ['coruja_penumbra_n31', 'cogumelo_esporo_n33', 'aranha_n33', 'sapo_devorador_n35', 'aranha_n35'], meta: 18, rec: { xp: 920, moedas: 490, pocoes: 4 } },
    { id: 'gargulas_prisma', nv: 32, nome: 'Asas de Prisma', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'gargulas_prisma_et', meta: 32, etapas: [
      { txt: 'Derrote 18 Gárgulas Prismáticas', onde: 'Serra do Prisma', meta: 18, tipos: ['gargula_prisma'] },
      { txt: 'Minere 12 veios de minério', onde: 'qualquer região', meta: 12, tipo: 'minerar' },
      { txt: 'Derrote 2 minichefes de nível 30 ou maior', onde: 'no mundo ou na sala da guarda de uma dungeon', meta: 2, vale: (m) => !!m.minichefe && m.nivel >= 30 },
    ], rec: { xp: 1000, moedas: 500, pocoes: 4 } },
    { id: 'tampas_serra', nv: 32, nome: 'Vinte e Duas Tampas', desc: 'Abra 22 baús que aparecem pelo mapa.', tipo: 'bau', meta: 22, rec: { xp: 1000, moedas: 500, pocoes: 4 } },
    { id: 'carneiros_cristal', nv: 33, nome: 'Chifres de Vidro', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'carneiros_cristal_et', meta: 36, etapas: [
      { txt: 'Derrote 18 Carneiros de Cristal', onde: 'Serra do Prisma', meta: 18, tipos: ['carneiro_cristal'] },
      { txt: 'Minere 15 veios de minério', onde: 'qualquer região', meta: 15, tipo: 'minerar' },
      { txt: 'Abra 3 baús de dungeon', onde: 'a câmara do tesouro e o chefe deixam um cada', meta: 3, tipo: 'bauDungeon' },
    ], rec: { xp: 1100, moedas: 520, pocoes: 4 } },
    { id: 'oficio_fino', nv: 33, nome: 'Ofício Fino', desc: 'Produza 8 equipamentos nas oficinas.', tipo: 'forjar', meta: 8, rec: { xp: 1100, moedas: 520, pocoes: 4 } },
    { id: 'sem_passagem', nv: 34, nome: 'Sem Passagem', desc: 'Derrote 6 minichefes de nível 30 ou maior, no mundo ou em dungeons.', tipo: 'matarVale', vale: (m) => !!m.minichefe && m.nivel >= 30, meta: 6, rec: { xp: 1800, moedas: 770, pocoes: 4 } },
    { id: 'cofres_da_serra', nv: 34, nome: 'Cofres da Serra', desc: 'Abra 6 baús dentro de dungeons.', tipo: 'bauDungeon', meta: 6, rec: { xp: 1200, moedas: 560, pocoes: 4 } },
    { id: 'titas_cristal', nv: 35, nome: 'Gigantes que Refletem', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'titas_cristal_et', meta: 32, etapas: [
      { txt: 'Derrote 18 Titãs de Cristal', onde: 'Serra do Prisma', meta: 18, tipos: ['tita_cristal'] },
      { txt: 'Derrote 12 Gárgulas Prismáticas', onde: 'Serra do Prisma', meta: 12, tipos: ['gargula_prisma'] },
      { txt: 'Derrote 2 chefes de dungeon de nível 28 ou maior', onde: 'no fundo de qualquer dungeon desse nível', meta: 2, vale: (m) => !!m.chefe && !m.raid && !m.variante && m.nivel >= 28 },
    ], rec: { xp: 1300, moedas: 580, pocoes: 4 } },
    { id: 'oito_contratos', nv: 35, nome: 'Cliente Antigo de Ilsa', desc: 'Receba o prêmio de 8 missões do dia.', tipo: 'contrato', meta: 8, rec: { xp: 1300, moedas: 580, pocoes: 4 } },
    { id: 'cristal_vivo', nv: 36, nome: 'Cristal Vivo', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'cristal_vivo_et', antes: ['cristal_vivo', 10], meta: 36, etapas: [
      { txt: 'Derrote 20 Titãs, Escorpiões ou Quimeras', onde: 'Serra do Prisma', meta: 20, tipos: ['tita_cristal', 'escorpiao_quartzo', 'quimera_cores', 'andarilho_vidro'] },
      { txt: 'Minere 15 veios de minério', onde: 'qualquer região', meta: 15, tipo: 'minerar' },
      { txt: 'Derrote 1 chefe de dungeon de nível 35 ou maior', onde: 'no fundo de qualquer dungeon desse nível', meta: 1, vale: (m) => !!m.chefe && !m.raid && !m.variante && m.nivel >= 35 },
    ], rec: { xp: 4950, moedas: 1500, pocoes: 8 } },
    { id: 'primeira_neve', nv: 36, nome: 'Primeira Neve', desc: 'Derrote 20 Linces ou Gigantes da Nevasca na Encosta dos Linces, a sudoeste dos Picos do Silêncio.', tipo: 'matarTipo', tipos: ['lince_neve_n36', 'gigante_nevasca_n38', 'lince_neve_n40'], meta: 20, rec: { xp: 1400, moedas: 600, pocoes: 4 } },
    { id: 'escorpioes_quartzo', nv: 37, nome: 'Ferrão de Quartzo', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'escorpioes_quartzo_et', meta: 29, etapas: [
      { txt: 'Derrote 20 Escorpiões de Quartzo', onde: 'Serra do Prisma', meta: 20, tipos: ['escorpiao_quartzo'] },
      { txt: 'Abra 6 baús do mapa', onde: 'aparecem de tempos em tempos em cada região', meta: 6, tipo: 'bau' },
      { txt: 'Derrote 3 minichefes de nível 35 ou maior', onde: 'no mundo ou na sala da guarda de uma dungeon', meta: 3, vale: (m) => !!m.minichefe && m.nivel >= 35 },
    ], rec: { xp: 1550, moedas: 630, pocoes: 4 } },
    { id: 'coracao_pedra', nv: 37, nome: 'Coração de Pedra', desc: 'Minere 50 veios de minério.', tipo: 'minerar', meta: 50, rec: { xp: 1550, moedas: 630, pocoes: 4 } },
    { id: 'mao_mestre', chave: 'mao_mestre_v2', antes: ['mao_mestre', 6], nv: 38, nome: 'Mão de Mestre', desc: 'Aprimore equipamentos 8 vezes nas oficinas.', tipo: 'aprimorar', meta: 8, rec: { xp: 5650, moedas: 1600, pocoes: 6 } },
    { id: 'passo_nevado', nv: 38, nome: 'O Passo Nevado', desc: 'Derrote 20 Carpideiras, Linces ou Mamutes (Nv 40 ou maior) no sul dos Picos do Silêncio.', tipo: 'matarTipo', tipos: ['carpideira_gelo_n40', 'lince_neve_n40', 'mamute_ancestral_n42'], meta: 20, rec: { xp: 1700, moedas: 660, pocoes: 4 } },
    { id: 'quimeras_cores', nv: 39, nome: 'Todas as Cores de Uma Vez', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'quimeras_cores_et', meta: 37, etapas: [
      { txt: 'Derrote 20 Quimeras das Cores', onde: 'Serra do Prisma', meta: 20, tipos: ['quimera_cores'] },
      { txt: 'Minere 15 veios de minério', onde: 'qualquer região', meta: 15, tipo: 'minerar' },
      { txt: 'Derrote 2 chefes de dungeon de nível 35 ou maior', onde: 'no fundo de qualquer dungeon desse nível', meta: 2, vale: (m) => !!m.chefe && !m.raid && !m.variante && m.nivel >= 35 },
    ], rec: { xp: 1900, moedas: 690, pocoes: 4 } },
    { id: 'quatro_tronos', nv: 39, nome: 'Cinco Tronos', desc: 'Derrote 5 chefes de dungeon de nível 35 ou maior.', tipo: 'matarVale', vale: (m) => !!m.chefe && !m.raid && !m.variante && m.nivel >= 35, meta: 5, rec: { xp: 2900, moedas: 970, pocoes: 4 } },
    { id: 'hrimvar_q', nv: 40, nome: 'O Louva-a-Deus do Gelo', desc: 'Derrote o chefão Hrimvar nos Picos do Silêncio. Feito para 4 jogadores. Veja os horários no Mapa.', tipo: 'matarTipo', tipos: ['chefao_picos'], meta: 1, rec: { xp: 2950, moedas: 1010, pocoes: 4 } },
    { id: 'thalgor_q', nv: 40, nome: 'O Terror da Maré', desc: 'Derrote o chefão Thalgor em Maré Funda. Feito para 4 jogadores. Veja os horários no Mapa.', tipo: 'matarTipo', tipos: ['chefao_mare'], meta: 1, rec: { xp: 2950, moedas: 1010, pocoes: 4 } },
    { id: 'cacadores_cinzento', nv: 40, nome: 'Caça ao Caçador', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'cacadores_cinzento_et', meta: 41, etapas: [
      { txt: 'Derrote 27 Caçadores do Cinzento', onde: 'Serra do Prisma', meta: 27, tipos: ['cacador_cinzento'] },
      { txt: 'Derrote 12 Quimeras das Cores', onde: 'Serra do Prisma', meta: 12, tipos: ['quimera_cores'] },
      { txt: 'Derrote 2 Andarilhos de Vidro', onde: 'Serra do Prisma', meta: 2, tipos: ['andarilho_vidro'] },
    ], rec: { xp: 1950, moedas: 720, pocoes: 4 } },
    { id: 'andarilhos_vidro', nv: 41, nome: 'Passos de Vidro', desc: 'Derrote 6 Andarilhos de Vidro na Serra do Prisma.', tipo: 'matarTipo', tipos: ['andarilho_vidro'], meta: 6, rec: { xp: 3200, moedas: 1050, pocoes: 4 } },
    { id: 'vinte_tampas', nv: 41, nome: 'Trinta Tampas', desc: 'Abra 30 baús que aparecem pelo mapa.', tipo: 'bau', meta: 30, rec: { xp: 2150, moedas: 750, pocoes: 4 } },
    { id: 'elite_prisma', chave: 'elite_prisma_v2', antes: ['elite_prisma', 3], nv: 42, nome: 'Eco do Prisma Antigo',      desc: 'Derrote 6 variantes elite raras na Serra do Prisma ou no Coração do Cinzento (Nv 40+).', tipo: 'matarTipo', tipos: ['gargula_prisma_elite', 'tita_cristal_elite', 'cacador_cinzento_elite', 'sentinela_astral_elite', 'quimera_abissal_elite', 'inquisidor_eclipse_elite'], meta: 6, rec: { xp: 7250, moedas: 1800, pocoes: 10 } },
    { id: 'portao_nucleo', nv: 42, nome: 'O Portão do Núcleo', desc: 'Derrote 27 Caçadores ou Monges (Nv 42 ou maior) no Portão do Núcleo, a nordeste da Serra do Prisma.', tipo: 'matarTipo', tipos: ['monge_vazio', 'cacador_cinzento_n43'], meta: 27, rec: { xp: 2300, moedas: 780, pocoes: 4 } },
    { id: 'monges_sem_cor', nv: 43, nome: 'O Voto Vazio', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'monges_sem_cor_et', meta: 32, etapas: [
      { txt: 'Derrote 28 Monges sem Cor', onde: 'Serra do Prisma', meta: 28, tipos: ['monge_vazio'] },
      { txt: 'Derrote 2 Gárgulas Prismáticas Ancestrais', onde: 'Serra do Prisma ou dungeons Nv 40–49', meta: 2, tipos: ['gargula_prisma_elite'] },
      { txt: 'Derrote 2 chefes de dungeon de nível 39 ou maior', onde: 'no fundo de qualquer dungeon desse nível', meta: 2, vale: (m) => !!m.chefe && !m.raid && !m.variante && m.nivel >= 39 },
    ], rec: { xp: 2500, moedas: 810, pocoes: 4 } },
    { id: 'linces_neves', nv: 43, nome: 'Pegadas na Neve', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'linces_neves_et', meta: 50, etapas: [
      { txt: 'Derrote 28 Linces das Neves', onde: 'Picos do Silêncio', meta: 28, tipos: ['lince_neve'] },
      { txt: 'Minere 20 veios de minério', onde: 'qualquer região', meta: 20, tipo: 'minerar' },
      { txt: 'Derrote 2 Titãs de Cristal Antigos', onde: 'Serra do Prisma ou Picos do Silêncio', meta: 2, tipos: ['tita_cristal_elite'] },
    ], rec: { xp: 2500, moedas: 810, pocoes: 4 } },
    { id: 'mae_prisma_q', nv: 44, nome: 'A Mãe do Prisma', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'mae_prisma_q_et', antes: ['mae_prisma_q', 1], meta: 30, etapas: [
      { txt: 'Derrote 26 Caçadores, Monges ou Quimeras', onde: 'Serra do Prisma', meta: 26, tipos: ['cacador_cinzento', 'monge_vazio', 'quimera_cores'] },
      { txt: 'Derrote 3 Titãs de Cristal Antigos', onde: 'Serra do Prisma', meta: 3, tipos: ['tita_cristal_elite'] },
      { txt: 'Derrote a Matriarca do Prisma', onde: 'Serra do Prisma', meta: 1, tipos: ['mae_prisma'] },
    ], rec: { xp: 8150, moedas: 2000, pocoes: 10 } },
    { id: 'silencio_picos', nv: 45, nome: 'O Som que Sumiu', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'silencio_picos_et', antes: ['silencio_picos', 10], meta: 40, etapas: [
      { txt: 'Derrote 30 monstros dos Picos do Silêncio', onde: 'Picos do Silêncio', meta: 30, tipos: ['lince_neve', 'gigante_nevasca', 'carpideira_gelo', 'mamute_ancestral'] },
      { txt: 'Abra 8 baús do mapa', onde: 'aparecem de tempos em tempos em cada região', meta: 8, tipo: 'bau' },
      { txt: 'Derrote 2 Caçadores do Cinzento Eclipse', onde: 'Picos do Silêncio ou Serra do Prisma', meta: 2, tipos: ['cacador_cinzento_elite'] },
    ], rec: { xp: 8600, moedas: 2000, pocoes: 10 } },
    { id: 'dez_cofres', nv: 45, nome: 'Vinte Cofres', desc: 'Abra 20 baús dentro de dungeons.', tipo: 'bauDungeon', meta: 20, rec: { xp: 2900, moedas: 880, pocoes: 5 } },
    { id: 'carpideiras_silencio', nv: 46, nome: 'Choro sem Som', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'carpideiras_silencio_et', meta: 49, etapas: [
      { txt: 'Derrote 30 Carpideiras do Silêncio', onde: 'Picos do Silêncio', meta: 30, tipos: ['carpideira_gelo'] },
      { txt: 'Derrote 15 Gigantes da Nevasca', onde: 'Picos do Silêncio', meta: 15, tipos: ['gigante_nevasca'] },
      { txt: 'Abra 4 baús de dungeon', onde: 'a câmara do tesouro e o chefe deixam um cada', meta: 4, tipo: 'bauDungeon' },
    ], rec: { xp: 3200, moedas: 910, pocoes: 5 } },
    { id: 'cacadores_eclipse', nv: 46, nome: 'A Presa Vira Caçador', desc: 'Derrote 6 Caçadores do Cinzento Eclipse na Serra do Prisma ou nos Picos do Silêncio.', tipo: 'matarTipo', tipos: ['cacador_cinzento_elite'], meta: 6, rec: { xp: 4650, moedas: 1280, pocoes: 5 } },
    { id: 'mamutes_ancestrais', nv: 47, nome: 'Marfim Antigo', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'mamutes_ancestrais_et', meta: 52, etapas: [
      { txt: 'Derrote 30 Mamutes Ancestrais', onde: 'Picos do Silêncio', meta: 30, tipos: ['mamute_ancestral'] },
      { txt: 'Minere 20 veios de minério', onde: 'qualquer região', meta: 20, tipo: 'minerar' },
      { txt: 'Derrote 2 chefes de dungeon de nível 45 ou maior', onde: 'no fundo de qualquer dungeon desse nível', meta: 2, vale: (m) => !!m.chefe && !m.raid && !m.variante && m.nivel >= 45 },
    ], rec: { xp: 3450, moedas: 940, pocoes: 5 } },
    { id: 'borda_astral', nv: 47, nome: 'A Borda Astral', desc: 'Derrote 30 criaturas astrais (Nv 46 a 49) no Céu Partido, a nordeste do Planalto Astral.', tipo: 'matarTipo', tipos: ['arauto_astral_n46', 'serpente_astral_n47', 'colosso_prisma_n49'], meta: 30, rec: { xp: 3450, moedas: 940, pocoes: 5 } },
    { id: 'tronos_altos', nv: 48, nome: 'Tronos Altos', desc: 'Derrote 6 chefes de dungeon de nível 45 ou maior.', tipo: 'matarVale', vale: (m) => !!m.chefe && !m.raid && !m.variante && m.nivel >= 45, meta: 6, rec: { xp: 5600, moedas: 1370, pocoes: 5 } },
    { id: 'dez_contratos', nv: 48, nome: 'A Confiança de Ilsa', desc: 'Receba o prêmio de 12 missões do dia.', tipo: 'contrato', meta: 12, rec: { xp: 3800, moedas: 980, pocoes: 5 } },
    { id: 'forte_congelado', nv: 49, nome: 'O Forte Congelado', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'forte_congelado_et', antes: ['forte_congelado', 6], meta: 44, etapas: [
      { txt: 'Derrote 30 Cavaleiros Congelados', onde: 'Forte Congelado, a nordeste dos Picos do Silêncio', meta: 30, tipos: ['cavaleiro_congelado'] },
      { txt: 'Derrote 12 Mamutes Ancestrais', onde: 'Picos do Silêncio', meta: 12, tipos: ['mamute_ancestral'] },
      { txt: 'Derrote 2 chefes de dungeon de nível 45 ou maior', onde: 'no fundo de qualquer dungeon desse nível', meta: 2, vale: (m) => !!m.chefe && !m.raid && !m.variante && m.nivel >= 45 },
    ], rec: { xp: 9900, moedas: 2200, pocoes: 10 } },
    { id: 'despertar_sub2_nv50', chave: 'prova2_v2', antes: ['prova2_etapas', 16], nv: 50, nome: 'Prova da 2ª Subclasse', desc: 'Três etapas, uma de cada vez, a partir do nível 50 e com a 1ª subclasse já escolhida. Libera a evolução da sua subclasse, a reação dos seus 2 elementos e as skills do Nv 50 ao 60.', tipo: 'provas', meta: 32, etapas: [
      { txt: 'Derrote 25 monstros de nível 50 ou maior', onde: 'Planalto Astral ou Fronteira do Eclipse', meta: 25, vale: (m) => m.nivel >= 50 },
      { txt: 'Derrote 5 minichefes ou elites de nível 50 ou maior', onde: 'Planalto Astral, Fronteira do Eclipse ou a sala da guarda de uma dungeon', meta: 5, vale: (m) => (!!m.minichefe || !!m.variante) && m.nivel >= 50 },
      { txt: 'Derrote 2 chefes de dungeon de nível 50 ou maior', onde: 'Coração do Cinzento, Bastilha, Claustro ou Arsenal', meta: 2, vale: (m) => !!m.chefe && !m.raid && m.nivel >= 50 },
    ], rec: { xp: 9400, moedas: 2000, pocoes: 10 } },
    { id: 'vigia_nucleo_q', nv: 50, nome: 'Quem Guarda o Vazio', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'vigia_nucleo_q_et', antes: ['vigia_nucleo_q', 1], meta: 36, etapas: [
      { txt: 'Derrote 32 monstros do frio e do vazio', onde: 'Coração do Cinzento, Picos do Silêncio ou Serra do Prisma', meta: 32, tipos: ['gigante_nevasca', 'mamute_ancestral', 'cavaleiro_congelado', 'monge_vazio'] },
      { txt: 'Derrote 3 Titãs de Cristal Antigos', onde: 'Coração do Cinzento ou Serra do Prisma', meta: 3, tipos: ['tita_cristal_elite'] },
      { txt: 'Derrote o Vigia do Núcleo', onde: 'Coração do Cinzento, faixa Nv 40–50', meta: 1, tipos: ['vigia_nucleo'] },
    ], rec: { xp: 10300, moedas: 2600, pocoes: 10 } },
    { id: 'devorador_final', nv: 50, nome: 'O Fim do Cinzento',         desc: 'Derrote O Cinzento Devorador com uma Party de 3 ou 4 jogadores no Planalto Astral (Nv 50).',  tipo: 'matarTipo', tipos: ['cinzento_devorador'], meta: 1, rec: { xp: 12000, moedas: 4000, pocoes: 12 } },
    { id: 'astreon_q', nv: 50, nome: 'O Cervo das Estrelas', desc: 'Derrote o chefão Astreon no Planalto Astral. Feito para 4 jogadores. Veja os horários no Mapa.', tipo: 'matarTipo', tipos: ['chefao_planalto'], meta: 1, rec: { xp: 6000, moedas: 1470, pocoes: 5 } },
    { id: 'vorgath_q', nv: 50, nome: 'O Dragão de Ossos', desc: 'Derrote o chefão Vorgath em Vespéria. Feito para 4 jogadores. Veja os horários no Mapa.', tipo: 'matarTipo', tipos: ['chefao_vesperia'], meta: 1, rec: { xp: 6000, moedas: 1470, pocoes: 5 } },
    { id: 'conquista_astral', nv: 51, nome: 'Vanguarda Astral', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'conquista_astral_et', antes: ['conquista_astral', 10], meta: 46, etapas: [
      { txt: 'Derrote 40 monstros do Planalto Astral', onde: 'Planalto Astral', meta: 40, tipos: ['arauto_astral', 'colosso_prisma', 'serpente_astral', 'quimera_astral'] },
      { txt: 'Derrote 4 minichefes de nível 50 ou maior', onde: 'no mundo ou na sala da guarda de uma dungeon', meta: 4, vale: (m) => !!m.minichefe && m.nivel >= 50 },
      { txt: 'Derrote 2 chefes de dungeon de nível 50 ou maior', onde: 'no fundo de qualquer dungeon desse nível', meta: 2, vale: (m) => !!m.chefe && !m.raid && !m.variante && m.nivel >= 50 },
    ], rec: { xp: 10400, moedas: 2600, pocoes: 10 } },
    { id: 'arautos_astrais', nv: 51, nome: 'Mensagem do Alto', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'arautos_astrais_et', meta: 43, etapas: [
      { txt: 'Derrote 37 Arautos Astrais', onde: 'Planalto Astral', meta: 37, tipos: ['arauto_astral'] },
      { txt: 'Abra 4 baús de dungeon', onde: 'a câmara do tesouro e o chefe deixam um cada', meta: 4, tipo: 'bauDungeon' },
      { txt: 'Derrote 2 Errantes Astrais', onde: 'Planalto Astral', meta: 2, tipos: ['errante_astral'] },
    ], rec: { xp: 4500, moedas: 1090, pocoes: 5 } },
    { id: 'colossos_obsidiana', nv: 52, nome: 'Peso da Obsidiana', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'colossos_obsidiana_et', meta: 65, etapas: [
      { txt: 'Derrote 38 Colossos de Obsidiana', onde: 'Planalto Astral', meta: 38, tipos: ['colosso_prisma'] },
      { txt: 'Minere 25 veios de minério', onde: 'qualquer região', meta: 25, tipo: 'minerar' },
      { txt: 'Derrote 2 chefes de dungeon de nível 50 ou maior', onde: 'no fundo de qualquer dungeon desse nível', meta: 2, vale: (m) => !!m.chefe && !m.raid && !m.variante && m.nivel >= 50 },
    ], rec: { xp: 5000, moedas: 1120, pocoes: 5 } },
    { id: 'beira_eclipse', nv: 52, nome: 'À Beira do Eclipse', desc: 'Derrote 38 criaturas do eclipse (Nv 51 a 54) no oeste da Fronteira do Eclipse.', tipo: 'matarTipo', tipos: ['espectro_eclipse_n51', 'executor_cinza_n52', 'draco_crepusculo_n53', 'ceifador_vazio_n54'], meta: 38, rec: { xp: 5000, moedas: 1120, pocoes: 5 } },
    { id: 'serpentes_astrais', nv: 53, nome: 'Rio de Estrelas', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'serpentes_astrais_et', meta: 56, etapas: [
      { txt: 'Derrote 38 Serpentes Astrais', onde: 'Planalto Astral', meta: 38, tipos: ['serpente_astral'] },
      { txt: 'Derrote 15 Arautos Astrais', onde: 'Planalto Astral', meta: 15, tipos: ['arauto_astral'] },
      { txt: 'Derrote 3 Errantes Astrais', onde: 'Planalto Astral', meta: 3, tipos: ['errante_astral'] },
    ], rec: { xp: 5500, moedas: 1160, pocoes: 5 } },
    { id: 'errantes_astrais', nv: 53, nome: 'Longe de Casa', desc: 'Derrote 7 Errantes Astrais no Planalto Astral.', tipo: 'matarTipo', tipos: ['errante_astral'], meta: 7, rec: { xp: 8100, moedas: 1620, pocoes: 5 } },
    { id: 'quimeras_astrais', nv: 54, nome: 'Três Vozes no Vazio', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'quimeras_astrais_et', meta: 52, etapas: [
      { txt: 'Derrote 39 Quimeras Astrais', onde: 'Planalto Astral', meta: 39, tipos: ['quimera_astral'] },
      { txt: 'Abra 10 baús do mapa', onde: 'aparecem de tempos em tempos em cada região', meta: 10, tipo: 'bau' },
      { txt: 'Derrote 3 Sentinelas Astrais Primordiais', onde: 'Planalto Astral', meta: 3, tipos: ['sentinela_astral_elite'] },
    ], rec: { xp: 6100, moedas: 1200, pocoes: 5 } },
    { id: 'mao_lendaria', nv: 54, nome: 'Mão Lendária', desc: 'Aprimore equipamentos 12 vezes nas oficinas.', tipo: 'aprimorar', meta: 12, rec: { xp: 6100, moedas: 1200, pocoes: 5 } },
    { id: 'elites_astrais', chave: 'elites_astrais_v2', antes: ['elites_astrais', 4], nv: 55, nome: 'Caçador de Anomalias',      desc: 'Derrote 8 variantes elite raras das fronteiras Nv 55+.', tipo: 'matarTipo', tipos: ['sentinela_astral_elite', 'quimera_abissal_elite', 'inquisidor_eclipse_elite'], meta: 8, rec: { xp: 14400, moedas: 4200, pocoes: 12 } },
    { id: 'leviata_ceu', nv: 55, nome: 'O Leviatã do Céu', desc: 'Derrote o Leviatã Celeste no Planalto Astral (Nv 55).', tipo: 'matarTipo', tipos: ['leviata_celeste'], meta: 1, rec: { xp: 14400, moedas: 4200, pocoes: 12 } },
    { id: 'bastilha_pesada', nv: 56, nome: 'Muralha de Obsidiana', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'bastilha_pesada_et', antes: ['bastilha_pesada', 1], meta: 39, etapas: [
      { txt: 'Derrote 34 Colossos, Arautos ou Quimeras Astrais', onde: 'Planalto Astral ou Bastilha de Obsidiana', meta: 34, tipos: ['colosso_prisma', 'arauto_astral', 'quimera_astral'] },
      { txt: 'Derrote 3 Sentinelas Astrais Primordiais', onde: 'Planalto Astral ou Bastilha de Obsidiana', meta: 3, tipos: ['sentinela_astral_elite'] },
      { txt: 'Derrote o Soberano de Obsidiana 2 vezes', onde: 'Bastilha de Obsidiana', meta: 2, tipos: ['soberano_obsidiana'] },
    ], rec: { xp: 14900, moedas: 3200, pocoes: 10 } },
    { id: 'executores_eclipse', nv: 56, nome: 'Sentença Cumprida', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'executores_eclipse_et', meta: 60, etapas: [
      { txt: 'Derrote 40 Executores do Eclipse', onde: 'Fronteira do Eclipse', meta: 40, tipos: ['executor_cinza'] },
      { txt: 'Derrote 18 Espectros do Eclipse', onde: 'Fronteira do Eclipse', meta: 18, tipos: ['espectro_eclipse'] },
      { txt: 'Derrote 2 chefes de dungeon de nível 55 ou maior', onde: 'no fundo de qualquer dungeon desse nível', meta: 2, vale: (m) => !!m.chefe && !m.raid && !m.variante && m.nivel >= 55 },
    ], rec: { xp: 7500, moedas: 1280, pocoes: 5 } },
    { id: 'horizonte', nv: 57, nome: 'Horizonte Rasgado', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'horizonte_et', antes: ['horizonte', 12], meta: 51, etapas: [
      { txt: 'Derrote 42 Executores, Dracos, Ceifadores ou Serafins', onde: 'Fronteira do Eclipse', meta: 42, tipos: ['executor_cinza', 'draco_crepusculo', 'ceifador_vazio', 'serafim_caido'] },
      { txt: 'Abra 6 baús de dungeon', onde: 'a câmara do tesouro e o chefe deixam um cada', meta: 6, tipo: 'bauDungeon' },
      { txt: 'Derrote 3 Hidras Abissais Prismáticas', onde: 'Fronteira do Eclipse ou Planalto Astral', meta: 3, tipos: ['quimera_abissal_elite'] },
    ], rec: { xp: 16000, moedas: 3800, pocoes: 12 } },
    { id: 'astros_antigos', nv: 57, nome: 'Astros Antigos', desc: 'Derrote 40 criaturas astrais Celestes (Nv 56 ou maior) na Fenda Estelar, a sudoeste do Planalto Astral.', tipo: 'matarTipo', tipos: ['serpente_astral_n56', 'quimera_astral_n57', 'arauto_astral_n58', 'colosso_prisma_n60'], meta: 40, rec: { xp: 8200, moedas: 1320, pocoes: 5 } },
    { id: 'claustro_etereo', nv: 58, nome: 'Véus da Névoa', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'claustro_etereo_et', antes: ['claustro_etereo', 1], meta: 41, etapas: [
      { txt: 'Derrote 36 Serpentes, Espectros ou Dracos', onde: 'Planalto Astral, Fronteira do Eclipse ou Claustro da Névoa', meta: 36, tipos: ['serpente_astral', 'espectro_eclipse', 'draco_crepusculo'] },
      { txt: 'Derrote 3 Hidras Abissais Prismáticas', onde: 'Fronteira do Eclipse ou Claustro da Névoa', meta: 3, tipos: ['quimera_abissal_elite'] },
      { txt: 'Derrote a Matriarca da Névoa 2 vezes', onde: 'Claustro da Névoa', meta: 2, tipos: ['matriarca_nevoa'] },
    ], rec: { xp: 16200, moedas: 3600, pocoes: 10 } },
    { id: 'dracos_crepusculo', nv: 58, nome: 'Ninho do Crepúsculo', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'dracos_crepusculo_et', meta: 57, etapas: [
      { txt: 'Derrote 40 Dracos do Crepúsculo', onde: 'Fronteira do Eclipse', meta: 40, tipos: ['draco_crepusculo'] },
      { txt: 'Derrote 15 Ceifadores do Vazio', onde: 'Fronteira do Eclipse', meta: 15, tipos: ['ceifador_vazio'] },
      { txt: 'Derrote 2 Espreitas do Eclipse', onde: 'Fronteira do Eclipse', meta: 2, tipos: ['espreita_eclipse'] },
    ], rec: { xp: 9000, moedas: 1360, pocoes: 5 } },
    { id: 'cinco_tronos', nv: 58, nome: 'O Peso das Coroas', desc: 'Derrote 8 chefes de dungeon de nível 55 ou maior.', tipo: 'matarVale', vale: (m) => !!m.chefe && !m.raid && !m.variante && m.nivel >= 55, meta: 8, rec: { xp: 13200, moedas: 1900, pocoes: 5 } },
    { id: 'ceifadores_vazio', nv: 59, nome: 'Colheita Final', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'ceifadores_vazio_et', meta: 65, etapas: [
      { txt: 'Derrote 42 Ceifadores do Vazio', onde: 'Fronteira do Eclipse', meta: 42, tipos: ['ceifador_vazio'] },
      { txt: 'Derrote 20 Executores do Eclipse', onde: 'Fronteira do Eclipse', meta: 20, tipos: ['executor_cinza'] },
      { txt: 'Derrote 3 Inquisidores do Eclipse Eterno', onde: 'Fronteira do Eclipse', meta: 3, tipos: ['inquisidor_eclipse_elite'] },
    ], rec: { xp: 9800, moedas: 1400, pocoes: 5 } },
    { id: 'inquisidores_eternos', nv: 59, nome: 'Julgamento Eterno', desc: 'Derrote 8 Inquisidores do Eclipse Eterno na Fronteira do Eclipse.', tipo: 'matarTipo', tipos: ['inquisidor_eclipse_elite'], meta: 8, rec: { xp: 14500, moedas: 1960, pocoes: 5 } },
    { id: 'arquiteto_final', nv: 60, nome: 'O Arquiteto do Eclipse', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'arquiteto_final_et', antes: ['arquiteto_final', 1], meta: 45, etapas: [
      { txt: 'Derrote 40 Executores, Espectros ou Dracos', onde: 'Fronteira do Eclipse ou Arsenal do Eclipse', meta: 40, tipos: ['executor_cinza', 'espectro_eclipse', 'draco_crepusculo'] },
      { txt: 'Derrote 3 Espreitas do Eclipse', onde: 'Fronteira do Eclipse ou Arsenal do Eclipse', meta: 3, tipos: ['espreita_eclipse'] },
      { txt: 'Derrote o Arquiteto do Eclipse 2 vezes', onde: 'Arsenal do Eclipse', meta: 2, tipos: ['arquiteto_eclipse'] },
    ], rec: { xp: 19700, moedas: 5500, pocoes: 15 } },
    { id: 'sol_negro_q', nv: 60, nome: 'O Sol Negro', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'sol_negro_q_et', antes: ['sol_negro_q', 1], meta: 41, etapas: [
      { txt: 'Derrote 37 Serafins Caídos ou Ceifadores do Vazio', onde: 'Fronteira do Eclipse', meta: 37, tipos: ['serafim_caido', 'ceifador_vazio'] },
      { txt: 'Derrote 3 Inquisidores do Eclipse Eterno', onde: 'Fronteira do Eclipse', meta: 3, tipos: ['inquisidor_eclipse_elite'] },
      { txt: 'Derrote o Soberano do Sol Negro', onde: 'Fronteira do Eclipse', meta: 1, tipos: ['sol_negro'] },
    ], rec: { xp: 19700, moedas: 6000, pocoes: 15 } },
    { id: 'lunara_q', nv: 60, nome: 'A Medusa do Eclipse', desc: 'Derrote o chefão Lunara na Fronteira do Eclipse. Feito para 4 jogadores. Veja os horários no Mapa.', tipo: 'matarTipo', tipos: ['chefao_fronteira'], meta: 1, rec: { xp: 14500, moedas: 2020, pocoes: 5 } },
    { id: 'ignaroth_q', nv: 60, nome: 'O Titã da Fornalha', desc: 'Derrote o chefão Ignaroth em Brasaforte. Feito para 4 jogadores. Veja os horários no Mapa.', tipo: 'matarTipo', tipos: ['chefao_brasa'], meta: 1, rec: { xp: 14500, moedas: 2020, pocoes: 5 } },
    { id: 'serafins_caidos', nv: 60, nome: 'Asas Partidas', desc: 'Três etapas, uma de cada vez.', tipo: 'etapas', chave: 'serafins_caidos_et', meta: 65, etapas: [
      { txt: 'Derrote 42 Serafins Caídos', onde: 'Fronteira do Eclipse', meta: 42, tipos: ['serafim_caido'] },
      { txt: 'Derrote 20 Dracos do Crepúsculo', onde: 'Fronteira do Eclipse', meta: 20, tipos: ['draco_crepusculo'] },
      { txt: 'Derrote 3 chefes de dungeon de nível 56 ou maior', onde: 'no fundo de qualquer dungeon desse nível', meta: 3, vale: (m) => !!m.chefe && !m.raid && !m.variante && m.nivel >= 56 },
    ], rec: { xp: 9800, moedas: 1440, pocoes: 5 } },
    { id: 'ultima_cor', nv: 60, nome: 'A Última Cor', desc: 'Alcance o nível 60 e devolva a última cor ao reino.', tipo: 'nivel', meta: 60, rec: { moedas: 8000, pocoes: 20 } },
  ];

  // Além de XP, moedas e poções: missão principal dá uma peça da classe, missão de chefe dá uma runa e missão comum dá material de aprimorar.
  // Raridade da peça: rara até o Nv 19, épica do 20 em diante e lendária só na última. O material paga perto de três melhorias numa peça do nível.
  const MISSAO_PECA = new Set(['vigias_cinza', 'gelo_mare', 'senhor_fornalha', 'arauto_cripta', 'senhora_santuario', 'sol_solaria', 'despertar_sub1', 'arconte_zenite', 'noite_vesperia', 'fundo_terra',
    'lorde_fenda', 'conquista_serra', 'cristal_vivo', 'mao_mestre', 'elite_prisma', 'mae_prisma_q', 'silencio_picos', 'forte_congelado', 'despertar_sub2_nv50', 'devorador_final', 'conquista_astral',
    'elites_astrais', 'bastilha_pesada', 'horizonte', 'claustro_etereo', 'arquiteto_final', 'ultima_cor']);
  const MISSAO_RUNA = new Set(['fundo_poco', 'brutos_magma', 'guardiao_cripta', 'abissais', 'sala_guarda', 'guardioes_dourados', 'grifo_cidadela', 'tres_tronos', 'viuvas_crepusculo', 'hidras_fenda', 'rubrak_q',
    'zenkar_q', 'sem_passagem', 'quatro_tronos', 'hrimvar_q', 'thalgor_q', 'andarilhos_vidro', 'cacadores_eclipse', 'tronos_altos', 'vigia_nucleo_q', 'astreon_q', 'vorgath_q', 'errantes_astrais',
    'leviata_ceu', 'cinco_tronos', 'inquisidores_eternos', 'sol_negro_q', 'lunara_q', 'ignaroth_q']);
  for (const m of MISSOES) {
    // as moedas ficavam para trás da caça do Nv 30 em diante: sobem aos poucos, até +75% do Nv 50 ao 60
    if (m.nv > 30) m.rec.moedas = Math.round(m.rec.moedas * (1 + 0.75 * Math.min(1, (m.nv - 30) / 20)) / 10) * 10;
    if (MISSAO_PECA.has(m.id)) m.rec.peca = m.id === 'ultima_cor' ? 'mitico' : m.nv >= 20 ? 'epico' : 'raro';
    else if (MISSAO_RUNA.has(m.id)) m.rec.runa = m.nv >= 40 ? '_grande' : m.nv >= 20 ? '' : '_pequena';
    else if (m.nv < 10) m.rec.materiais = { ferro: 3 + Math.floor(m.nv / 3), po: 3 + Math.floor(m.nv / 3) };
    else { const c = custoAprimorar({ base: 'cristal', nivelReq: m.nv, aprimoramento: 2 }); m.rec.materiais = { cristal: 2 * c.cristal, po: 2 * c.po }; }
  }
  // A peça é do nível da missão e sai na parte do corpo em que a pessoa está mais fraca, contando o que ela tem na mochila.
  function pecaDaMissao(p, m, rnd) {
    const teto = Math.max(10, m.nv), L = ARSENAL.filter((it) => !motivoBloqueioEquip(p, it, true) && it.nivelReq <= teto && (teto < NIVEL_VARIACAO || it.nivelReq >= NIVEL_VARIACAO));
    const topo = Math.max(...L.map((it) => it.nivelReq)), todas = L.filter((it) => it.nivelReq >= topo - 5), raras = Object.keys(MULT_RARIDADE);
    const tem = new Set(p.inventario.itens.map((i) => i.codigo)), ineditas = todas.filter((it) => !tem.has(it.codigo)), bons = ineditas.length ? ineditas : todas; // sem repetir a que ela já tem
    const forca = (slot) => Math.max(0, ...p.inventario.itens.filter((i) => i.slot === slot && !motivoBloqueioEquip(p, i, true)).map((i) => nivelRequeridoEquip(i) + raras.indexOf(i.raridade) / 10));
    const slot = [...new Set(bons.map((it) => it.slot))].sort((a, b) => forca(a) - forca(b))[0], daVez = bons.filter((it) => it.slot === slot), alto = Math.max(...daVez.map((it) => it.nivelReq)), servem = daVez.filter((it) => it.nivelReq === alto);
    return pecaDoArsenal(servem[Math.floor(rnd() * servem.length)], m.rec.peca, 'Missão: ' + m.nome, rnd);
  }
  const PECA_TEXTO = { raro: 'rara', epico: 'épica', lendario: 'mítica', mitico: 'lendária' };
  function premioMissaoTexto(m) {
    const r = m.rec, mat = Object.entries(r.materiais || {}).map(([k, q]) => `+${q} ${MATERIAIS[k].nome}`);
    return [r.xp && `+${r.xp} XP`, r.moedas && `+${r.moedas} moedas`, r.pocoes && `+${r.pocoes} ${r.pocoes > 1 ? 'poções' : 'poção'}`,
      r.peca && `1 peça ${PECA_TEXTO[r.peca]} para a sua classe`, r.runa !== undefined && `1 runa ${{ _pequena: 'pequena', _grande: 'grande' }[r.runa] || 'média'}`, ...mat].filter(Boolean);
  }

  // O que a pessoa acabou de receber, com o nome certo da peça e da runa.
  function ganhoMissaoTexto(d) {
    return [d.xp && `+${d.xp} XP`, d.moedas && `+${d.moedas} moedas`, d.pocoes && `+${d.pocoes} ${d.pocoes > 1 ? 'poções' : 'poção'}`,
      d.item && `${d.item.nome} (${RARIDADES[d.item.raridade].nome})`, d.runa && MATERIAIS[d.runa].nome, ...Object.entries(d.materiais || {}).map(([k, q]) => `+${q} ${MATERIAIS[k].nome}`)].filter(Boolean);
  }

  function podeContarMissao(p, m) {
    if ((p.nivel || 1) < m.nv) return false;
    if (m.id !== 'despertar_sub2_nv50') return true;
    return temMissaoSubclasse(p, 1)
      && !!RAMOS_SUBCLASSE[p.classe]?.[p.estado_servidor?.ramo];
  }

  // Missão ou etapa: monstro que serve (lista ou regra) ou outra ação (minerar, forjar, aprimorar, bau, bauDungeon, contrato)
  function valeParaMissao(o, evento, tipo) {
    if (!o.tipos && !o.vale) return o.tipo === evento;
    const M = evento === 'matar' && MONSTROS[tipo];
    return !!M && (o.vale ? !!o.vale(M) : o.tipos.includes(tipo) || o.tipos.includes(M.conta));
  }

  function progressoMissao(p, m) {
    const ms = (p.estado_servidor && p.estado_servidor.missoes) || {};
    const feitas = ms.feitas || {};
    const prog = ms.prog || {};
    const feita = !!feitas[m.id];
    let atual = 0;
    if (m.tipo === 'equipados') atual = Object.keys(p.equipados || {}).length;
    else if (m.tipo === 'nivel') atual = p.nivel || 1;
    // "antes": quem já tinha cumprido a meta antiga não perde o que fez; sem etapas, o que estava no meio continua contando
    else if (m.antes && prog[m.antes[0]] >= m.antes[1]) atual = m.meta;
    else {
      // o que estava no meio na meta antiga vale na mesma proporção dentro da primeira etapa (5 de 6 vira 25 de 30)
      const velho = (m.antes && prog[m.antes[0]]) || 0;
      atual = m.etapas ? Math.max(prog[m.chave || m.id] || 0, velho ? Math.min(m.etapas[0].meta, Math.floor(velho / m.antes[1] * m.etapas[0].meta)) : 0) : prog[m.chave || m.id] ?? velho;
    }
    const clamped = Math.min(m.meta, atual);
    const okNivel = (p.nivel || 1) >= m.nv;
    // Prova em etapas: um só contador, repartido na ordem. A próxima só começa quando a anterior fecha.
    let ini = 0;
    const etapas = m.etapas && m.etapas.map((e) => { const n = feita ? e.meta : Math.max(0, Math.min(e.meta, clamped - ini)); ini += e.meta; return { txt: e.txt, onde: e.onde, atual: n, meta: e.meta, feita: n >= e.meta }; });
    const etapa = etapas ? etapas.findIndex((e) => !e.feita) : -1;
    return { etapas, etapa, atual: clamped, meta: m.meta, feita, pronta: !feita && clamped >= m.meta && podeContarMissao(p, m), okNivel };
  }

  function registrarProgressoMissao(p, evento, dados = {}) {
    const est = p.estado_servidor = p.estado_servidor || {};
    const ms = est.missoes = est.missoes || { prog: {}, feitas: {} };
    ms.prog = ms.prog || {};
    ms.feitas = ms.feitas || {};
    contarConquistas(p, evento, dados);
    for (const m of MISSOES) {
      if (ms.feitas[m.id] || !podeContarMissao(p, m)) continue;
      const st = progressoMissao(p, m), alvo = m.etapas ? m.etapas[st.etapa] : m;
      if (alvo && st.atual < m.meta && valeParaMissao(alvo, evento, dados.tipo)) ms.prog[m.chave || m.id] = st.atual + 1;
    }
  }

  function resgatarMissao(p, id, rnd = Math.random) {
    const m = MISSOES.find((x) => x.id === id);
    if (!m) return { erro: 'Missão desconhecida.' };
    const st = progressoMissao(p, m);
    if (st.feita) return { erro: 'Missão já resgatada.' };
    if (!st.okNivel) return { erro: `Esta missão abre no nível ${m.nv}.` };
    if (!st.pronta) return { erro: 'Missão ainda não concluída.' };
    if (m.rec.peca && itensNaMochila(p) >= MAX_MOCHILA) return { erro: 'Libere um espaço na mochila: esta missão dá uma peça de equipamento.' };
    const est = p.estado_servidor = p.estado_servidor || {};
    const ms = est.missoes = est.missoes || { prog: {}, feitas: {} };
    ms.feitas = ms.feitas || {};
    ms.feitas[id] = true;
    const subiu = ganharXp(p, m.rec.xp || 0);
    if (m.rec.moedas) p.inventario.moedas = (p.inventario.moedas || 0) + m.rec.moedas;
    if (m.rec.pocoes) p.inventario.pocoes = (p.inventario.pocoes || 0) + m.rec.pocoes;
    const item = m.rec.peca ? pecaDaMissao(p, m, rnd) : null, runa = m.rec.runa === undefined ? null : 'runa_' + MATIZES[Math.floor(rnd() * MATIZES.length)] + m.rec.runa;
    if (item) p.inventario.itens.push(item);
    if (runa) adicionarMaterial(p, runa, 1);
    for (const [k, q] of Object.entries(m.rec.materiais || {})) adicionarMaterial(p, k, q);
    return { id, nome: m.nome, xp: m.rec.xp || 0, moedas: m.rec.moedas || 0, pocoes: m.rec.pocoes || 0, item, runa, materiais: { ...m.rec.materiais }, subiu };
  }

  // Missões separadas para o menu: prontas primeiro e depois as mais perto do nível atual; trancadas na ordem em que abrem
  function missoesPorGrupo(p) {
    const g = { abertas: [], trancadas: [], feitas: [] };
    for (const m of MISSOES) { const st = progressoMissao(p, m); g[st.feita ? 'feitas' : st.okNivel ? 'abertas' : 'trancadas'].push({ m, st }); }
    const peso = ({ m, st }) => (st.pronta ? 2000 : 0) + (m.tipo === 'provas' && podeContarMissao(p, m) ? 1000 : 0) + m.nv;
    g.abertas.sort((a, b) => peso(b) - peso(a));
    g.feitas.reverse();
    return g;
  }
  // Missão que aparece no canto da tela: a primeira do menu; sem nenhuma aberta, a próxima que vai abrir
  function missaoEmFoco(p) { const g = missoesPorGrupo(p); return (g.abertas[0] || g.trancadas[0])?.m || null; }

  function missoesProntas(p) { return MISSOES.filter((m) => progressoMissao(p, m).pronta).length; }

  const pas = (ator, id) => (ator && ator.passivas && ator.passivas[id]) || 0;
  const forca = (ator, h) => {
    const fc = ator && ator.atrib && ator.atrib.forcaCor;
    if (!fc) return 1;
    const cor = (h && h.cor) || 'neutra';
    if (h && h.cor2) { const a = fc[cor] || 1, b = fc[h.cor2] || 1; return Math.max(a, b) + (Math.min(a, b) - 1) * MISTA; }
    return fc[cor] || fc.neutra || 1;
  };
  const ATRIB_MONSTRO = { multNivel: 1, multDano: 1, roubo: 0, critico: 0.05, multCura: 1, multEscudo: 1, reducao: 0, alcanceExtra: 0, multEfeito: 1, primaria: null };

  // Fraquezas e resistências elementais: só golpe com cor. O neutro não acerta fraqueza nem esbarra em resistência.
  function fatorElemental(atacante, alvo, h) {
    if (h && h.cor2) { const a = fatorElemental(atacante, alvo, { cor: h.cor }), b = fatorElemental(atacante, alvo, { cor: h.cor2 }); return a.mult >= b.mult ? a : b; }
    const cor = h && h.cor && h.cor !== 'neutra' ? h.cor : null;
    if (!cor || !alvo) return { mult: 1, delta: 0, cor: null };
    let r = 0;
    if (alvo.res && typeof alvo.res[cor] === 'number') r = alvo.res[cor];
    else if (alvo.cor) r = OPOSTA[cor] === alvo.cor ? -0.45 : cor === alvo.cor ? 0.35 : 0;
    return { mult: Math.max(0.4, 1 - r), delta: -r, cor };
  }
  function resumoRes(tipo) {
    const m = MONSTROS[tipo];
    const r = (m && m.res) || {};
    const fraquezas = [], resistencias = [];
    for (const cor of MATIZES) {
      const v = r[cor] || 0;
      if (v < -0.001) fraquezas.push({ cor, pct: Math.round(-v * 100) });
      else if (v > 0.001) resistencias.push({ cor, pct: Math.round(v * 100) });
    }
    fraquezas.sort((a, b) => b.pct - a.pct);
    resistencias.sort((a, b) => b.pct - a.pct);
    return { fraquezas, resistencias };
  }

  const MISTA = 0.6, FRIO_DANO = 0.1, DOSE = 1.6, BRASA_TURNO = 0.8, EXPLOSAO = 14, ESPALHA = 0.6, SELO = 0.15, COMUM = 1.4, MINI = 1.25, CHEFE = 1.15, CHEFE_CURA = 0.5, RAID_ONDA = 0.8, RAID_DANO = 1.8, GUARDA = 0.08;
  const buff = (a, b) => (a && a.buffs && a.buffs[b]) || 0;
  const ehJog = (a) => a && a.lado === 'jogador';
  const chefao = (a) => { const m = MONSTROS[a.tipo] || {}; return !!(m.chefe || m.raid || m.minichefe || m.imunePreso); };
  const quem = (a) => a.uid || a.id;
  // Quem bateu quanto (ranking do fim da luta). O efeito guarda o dono; sem dono, vale quem está na vez.
  const assinar = (alvo, efeito, fonte) => { if (fonte && fonte.uid && ehJog(fonte) && alvo.lado === 'monstro') (alvo.autor ||= {})[efeito] = fonte.uid; };
  function creditar(estado, alvo, dano, extra) {
    if (alvo.lado !== 'monstro' || dano <= 0 || extra.custo || extra.letal || !estado.stats) return;
    const a = alvo.autor || {}, tique = estado.vez !== 'jogador';
    const id = extra.por || (tique && (extra.veneno ? a.veneno : extra.sangue ? a.sangue : extra.fogo ? a.fogo : extra.atraso ? a.atraso : null)) || quem(estado.atores.jogador);
    const por = estado.stats.por ||= {};
    por[id] = (por[id] || 0) + Math.min(dano, alvo.vida); // o que passa da vida que restava não conta
  }
  const colegas = (estado, ator, r) => vivos(estado).filter((a) => a.lado === ator.lado && a !== ator && dist(a, ator) <= r);
  const maisFerido = (l) => l.slice().sort((a, b) => a.vida / a.vidaMax - b.vida / b.vidaMax)[0];
  const RAIO_EST = 2;
  const fixo = (estado, ator, alvo, base, h, ev, extra) => aplicarDano(estado, alvo, Math.max(1, Math.round(base * escalaDoT(ator, h) * fatorElemental(ator, alvo, h).mult)), ev, extra || {});
  const invocs = (estado) => Object.entries(estado.chao).filter(([, c]) => c.invocacao && c.invocacao.lado === 'jogador').sort((a, b) => a[1].invocacao.ord - b[1].invocacao.ord);
  const donoDa = (estado, inv) => Object.values(estado.atores).find((a) => ehJog(a) && quem(a) === inv.dono) || estado.atores.jogador;
  const casaDe = (k) => { const [x, y] = k.split(',').map(Number); return { x, y }; };
  function selar(estado, ator, alvo, ev, manter) {
    if (!manter) for (const o of vivos(estado)) if (o !== alvo && o.marca && o.marca.por === quem(ator)) o.marca = null;
    alvo.marca = { por: quem(ator), bonus: SELO }; ev.push({ tipo: 'status', alvo: alvo.id, texto: 'Selado' });
  }
  function esfriar(estado, ator, alvo, n, ev, h) {
    if (alvo.vida <= 0) return;
    const c = estado.chao[chave(alvo.x, alvo.y)]; if (c && c.poca) n *= 2;
    if (pas(ator, 'ceifadora')) addVeneno(alvo, n, ev, ator, h, estado);
    const jaTeve = (alvo.semGelo || 0) >= estado.turno;
    alvo.frio = Math.min(jaTeve ? 2 : 3, (alvo.frio || 0) + n);
    if (alvo.frio >= 3) congelar(estado, ator, alvo, ev, h); else ev.push({ tipo: 'status', alvo: alvo.id, texto: 'Frio ' + alvo.frio });
  }
  function congelar(estado, ator, alvo, ev, h) {
    if ((alvo.semGelo || 0) >= estado.turno) return false;
    alvo.frio = 0; alvo.semGelo = estado.turno + 2;
    if (chefao(alvo) || alvo.nivel - (ator.nivel || 1) >= 8) alvo.meiaForca = true; else alvo.congelado = true;
    if (alvo.marca && (pas(ator, 'colosso') || pas(ator, 'sumoArcanista'))) ator.escudo += Math.round(ator.vidaMax * (pas(ator, 'colosso') ? 0.12 : 0.08));
    ev.push({ tipo: 'status', alvo: alvo.id, texto: 'Congelado' }); return true;
  }
  function aoMorrer(estado, alvo, ev) {
    const j = estado.atores.jogador; if (!j || j.vida <= 0) return;
    const deles = Object.values(estado.atores).filter((a) => ehJog(a) && a.vida > 0);
    if (alvo.anuncio >= estado.turno) { const a = deles.find((x) => quem(x) === alvo.anuncioDe) || j; a.energiaPX = (a.energiaPX || 0) + 5; }
    const falcao = alvo.marca && deles.find((x) => quem(x) === alvo.marca.por && pas(x, 'olhoFalcao'));
    if (falcao) { const o = vivos(estado).filter((m) => m.lado === 'monstro').sort((a, b) => dist(a, alvo) - dist(b, alvo))[0]; if (o) { selar(estado, falcao, o, ev); if (alvo.veneno) { o.veneno = Math.min(10, o.veneno + alvo.veneno); o.venenoDano = Math.max(o.venenoDano || 0, alvo.venenoDano || 2); } } }
  }

  // ---------- Utilidades ----------
  const chave = (x, y) => x + ',' + y;
  const dist = (a, b) => hexDist(a, b);
  const sortear = (rnd, [min, max]) => min + Math.floor(rnd() * (max - min + 1));

  function dentro(estado, x, y) {
    return x >= 0 && y >= 0 && x < estado.casas.length && y < estado.casas.length;
  }
  function vivos(estado) { return Object.values(estado.atores).filter((a) => a.vida > 0); }
  function atorEm(estado, x, y) { return vivos(estado).find((a) => a.x === x && a.y === y); }
  function ocupada(estado, x, y, ignorar) {
    return vivos(estado).some((a) => a.id !== ignorar && a.x === x && a.y === y);
  }
  function livre(estado, x, y, ignorar) {
    return dentro(estado, x, y) && !bloqueiaPasso(estado.casas[y][x]) && !ocupada(estado, x, y, ignorar) && !alagada(estado, x, y);
  }

  // ---------- Criação do combate ----------

  function novoAtor(dados) {
    return {
      escudo: 0, lentidao: 0, sangramento: null, queimadura: null, veneno: 0, venenoMax: 10, brasas: 0, frio: 0, buffs: {}, corrosao: null,
      enraizado: 0, preso: false, congelado: false, selado: 0, semAtaque: false, confuso: 0, confusoAgora: false, cego: 0, cegoAgora: 0,
      marca: null, reflexo: 0, gelarAtacante: 0, invisivel: false, copias: 0, regen: [], recargas: {}, tiroDuplo: 0,
      proximoBonus: 0, proximoVeneno: 0, rouboTemp: null, pacto: 0, pactoCura: 0, reerguer: null, vigiliaUsada: false,
      teleportou: false, primeiroGolpe: true, correntezaUsada: false, marcouSentenca: false, danoAtrasado: 0, atacou: false,
      combo: 0, ultimaCor: null, ressonanciaTurno: false, atacouTurno: false, passosTurno: 0,
      defendeuTurno: false, guardaAtiva: false, focoCrit: 0,
      passivas: {}, ...dados,
    };
  }

  // Postura tática de Guarda / Foco (1x por turno, acessível a todas as classes)
  const DEFESA = { custo: 2, escudoPct: 0.08, reducaoProx: 0.15, critProx: 0.15, danoProx: 0.12 };
  const RUNAS_INFO = {
    poder:   { nome: 'Runa de Poder',   desc: '+25% dano no próximo ataque', cor: '#e0503c' },
    energia: { nome: 'Runa de Energia', desc: '+2 de energia imediata',      cor: '#f2dc96' },
    escudo:  { nome: 'Runa de Escudo',  desc: '+15% vida máx em escudo',     cor: '#7da6d8' },
  };

  // Vida persistente fora de combate com regeneração natural por tempo (100% sincronizada cliente/servidor)
  function vidaAtual(p, agora = Date.now()) {
    const vMax = atributos(p).vidaMax;
    const est = (p && p.estado_servidor) || {};
    if (typeof est.vida !== 'number' || !Number.isFinite(est.vida)) return vMax;
    const base = Math.max(1, Math.min(vMax, Math.round(est.vida)));
    if (base >= vMax) return vMax;
    const em = typeof est.vida_em === 'number' ? est.vida_em : agora;
    const ticks = Math.max(0, Math.floor((agora - em) / 4000));
    const porTick = Math.max(2, Math.round(vMax * 0.04));
    return Math.min(vMax, base + ticks * porTick);
  }
  function usarPocaoMundo(p, agora = Date.now()) {
    const inv = p.inventario = p.inventario || { moedas: 0, pocoes: 0, materiais: {}, itens: [] };
    if (!((inv.pocoes || 0) > 0)) return { erro: 'Sem poções na bolsa.' };
    const vMax = atributos(p).vidaMax;
    const atual = vidaAtual(p, agora);
    if (atual >= vMax) return { erro: 'Sua vida já está cheia.' };
    const cura = Math.max(10, Math.round(vMax * POCAO.cura));
    const nova = Math.min(vMax, atual + cura);
    inv.pocoes -= 1;
    p.estado_servidor = { ...(p.estado_servidor || {}), vida: nova, vida_em: agora };
    return { vida: nova, vidaMax: vMax, curado: nova - atual };
  }

  function monstrosDe(estado) {
    return Object.values(estado.atores || {}).filter((a) => a && a.lado === 'monstro');
  }
  function monstrosVivos(estado) {
    return monstrosDe(estado).filter((a) => a.vida > 0);
  }

  // Onde cada um começa a luta: sorteado pela semente (cliente e servidor chegam ao mesmo lugar), sempre a uma distância justa.
  // Corpo a corpo começa a 3–5 casas do alvo; à distância, a 4–6. Se o terreno não deixar, devolve null e vale a posição fixa.
  function sortearPosicoes(casas, semente, longe, quantos) {
    const rnd = mulberry32((semente ^ 0x2c1b3c6d) >>> 0), est = { casas, atores: {}, chao: {} }, livres = [];
    const passa = (c) => casas[c.y] && casas[c.y][c.x] !== undefined && !bloqueiaPasso(casas[c.y][c.x]);
    for (let y = 1; y < ARENA - 1; y++) for (let x = 1; x < ARENA - 1; x++) if (passa({ x, y }) && hexVizinhos({ x, y }).filter(passa).length >= 3) livres.push({ x, y });
    const um = (L) => L[Math.floor(rnd() * L.length)];
    for (let t = 0; t < 30 && livres.length; t++) {
      const pj = um(livres), alcanca = (c) => { const r = caminho(est, pj, c, true); return r && r.length <= hexDist(pj, c) + 3; };
      const perto = livres.filter((c) => { const d = hexDist(c, pj); return d >= longe - 1 && d <= longe + 1 && alcanca(c); });
      if (!perto.length) continue;
      const mons = [um(perto)];
      while (mons.length < quantos) {
        const resto = livres.filter((c) => hexDist(c, pj) >= longe - 1 && hexDist(c, mons[0]) <= 3 && mons.every((o) => hexDist(c, o) >= 2) && alcanca(c));
        if (!resto.length) break;
        mons.push(um(resto));
      }
      if (mons.length === quantos) return { pj, mons };
    }
    return null;
  }
  // casa livre mais próxima de quem abriu a luta, para cada aliado do grupo
  function vagaPerto(estado, ancora) {
    const mons = monstrosDe(estado), L = [];
    for (let y = 0; y < estado.tamanho; y++) for (let x = 0; x < estado.tamanho; x++) {
      const c = { x, y }, d = hexDist(c, ancora);
      if (d < 1 || d > 4 || !livre(estado, x, y) || estado.chao[chave(x, y)] || mons.some((m) => hexDist(m, c) < 3)) continue;
      const r = caminho({ ...estado, atores: {} }, c, ancora, true);
      if (r && r.length <= d + 2) L.push({ ...c, d });
    }
    return L.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x)[0] || null;
  }
  // Monstro comum ou minichefe que luta sozinho: fica mais forte aos poucos, do Nv 10 ao 60. No mapa aberto quase toda luta é contra um só,
  // e ela era igualmente fácil em todos os níveis. Dois ou três juntos já apertam, então ficam como estavam.
  const SOZINHO = { de: 10, ate: 60, curva: 0.75, comum: { vida: 0.35, dano: 0.6, furia: 0.3 }, mini: { vida: 0.15, dano: 0.45, furia: 0.3 } };
  function forcaSozinho(m) {
    if (!m || m.chefe || m.raid || m.mundial || !(m.nivel > SOZINHO.de)) return null;
    const s = Math.min(1, (m.nivel - SOZINHO.de) / (SOZINHO.ate - SOZINHO.de)) ** SOZINHO.curva, k = m.minichefe ? SOZINHO.mini : SOZINHO.comum, parte = (v) => Math.round(v * s * 100) / 100;
    return { vida: 1 + parte(k.vida), dano: 1 + parte(k.dano), furia: Math.max(m.furia || 0, parte(k.furia)) };
  }
  function criarCombate(mapaMundo, centro, personagem, tipoMonstro, semente = 0, vidaInicio = null, partyTam = 1) {
    const p = normalizar(personagem);
    const n = mapaMundo.length;
    const meio = Math.floor(ARENA / 2);
    const ox = Math.max(0, Math.min(n - ARENA, centro.x - meio));
    let oy = Math.max(0, Math.min(n - ARENA, centro.y - meio));
    oy -= oy & 1;
    const casas = [];
    for (let y = 0; y < ARENA; y++) casas.push(mapaMundo[oy + y].slice(ox, ox + ARENA));
    const ehMelee = p.classe === 'guardiao' || p.classe === 'lamina';
    const pj = { x: ehMelee ? 4 : 3, y: meio };
    const posMons = [
      { x: ARENA - 3, y: meio },
      { x: ARENA - 3, y: Math.max(1, meio - 2) },
      { x: ARENA - 3, y: Math.min(ARENA - 2, meio + 2) },
    ];
    const listaTipos = (Array.isArray(tipoMonstro) ? tipoMonstro : [tipoMonstro]).filter((t) => MONSTROS[t]).slice(0, 3);
    if (!listaTipos.length) listaTipos.push('desbotado');
    const sorteio = semente ? sortearPosicoes(casas, semente, ehMelee ? 4 : 5, listaTipos.length) : null;
    if (sorteio) { Object.assign(pj, sorteio.pj); sorteio.mons.forEach((c, i) => Object.assign(posMons[i], c)); }
    casas[pj.y][pj.x] = CHAO;
    if (!sorteio) for (let i = 0; i < listaTipos.length; i++) {
      const pm = posMons[i];
      casas[pm.y][pm.x] = CHAO;
      if (!caminho({ casas, atores: {}, chao: {} }, pj, pm, true)) {
        for (let x = 0; x < ARENA; x++) casas[pm.y][x] = CHAO;
        if (pm.y !== meio) {
          const dy = pm.y < meio ? 1 : -1;
          for (let y = pm.y; y !== meio; y += dy) casas[y][ARENA - 3] = CHAO;
        }
      }
    }

    const at = atributos(p);
    const passivas = passivasDe(p.classe, p.nivel, p);
    const subs = subclassesDe(p.classe, p.nivel, p);
    const vidaStart = typeof vidaInicio === 'number' && Number.isFinite(vidaInicio)
      ? Math.max(1, Math.min(at.vidaMax, Math.round(vidaInicio)))
      : vidaAtual(p);
    const atores = {
      jogador: novoAtor({
        id: 'jogador', lado: 'jogador', nome: p.nome, classe: p.classe, nivel: p.nivel,
        habilidades: ativasDe(p), passivas, atrib: at, subclasse: subs.length ? subs[subs.length - 1].nome : null,
        x: pj.x, y: pj.y, vida: vidaStart, vidaMax: at.vidaMax, energia: at.energiaMax, energiaMax: at.energiaMax,
        pocoes: Math.min(POCAO.maxPorLuta, Math.max(0, Math.floor((p.inventario && p.inventario.pocoes) || 0))), pocoesUsadas: 0,
      }),
    };
    const tamP = typeof partyTam === 'number' ? Math.max(1, Math.min(4, Math.floor(partyTam))) : (partyTam ? 2 : 1);
    const extrasP = tamP - 1;
    listaTipos.forEach((tp, idx) => {
      const m = MONSTROS[tp], so = listaTipos.length === 1 ? forcaSozinho(m) : null;
      const mid = idx === 0 ? 'monstro' : `monstro_${idx + 1}`;
      const pm = posMons[idx];
      const vidaM = Math.round(m.vida * (extrasP > 0 && !m.mundial ? 1 + (m.raid || m.chefe ? 0.35 : 0.60) * extrasP : 1) * (so?.vida || 1));
      const danoM = (extrasP > 0 && !m.mundial ? 1 + 0.15 * extrasP : 1) * (so?.dano || 1);
      const atribM = danoM !== 1 ? { ...ATRIB_MONSTRO, multDano: danoM } : ATRIB_MONSTRO;
      atores[mid] = novoAtor({
        id: mid, lado: 'monstro', tipo: tp, nome: m.nome, nivel: m.nivel, atrib: atribM, cor: m.cor || null,
        res: { ...(m.res || {}) }, furia: so?.furia || m.furia || 0, enfurecido: false, partyTam: tamP, ...(so ? { sozinho: so } : {}),
        x: pm.x, y: pm.y, vida: vidaM, vidaMax: vidaM, energia: m.energia, energiaMax: m.energia,
        recargas: m.especial ? { especial: (m.chefe || m.raid) ? 1 : (2 + idx) } : {},
      });
    });
    const estado = {
      tamanho: ARENA, origem: { x: ox, y: oy }, casas, chao: {},
      vez: 'jogador', turno: 1, fim: null,
      stats: { danoCausado: 0, maiorGolpe: 0, danoRecebido: 0, danoAbsorvido: 0, curaTotal: 0, criticos: 0, ataques: 0, habilidades: 0, comboMax: 0, ressonancias: 0, runas: 0, guardas: 0 },
      atores,
    };
    // passivas que agem no começo do combate
    const j = estado.atores.jogador;
    for (const m of monstrosDe(estado)) m.olha = hexDirecao(m, j);
    if (pas(j, 'atirador_violeta')) j.copias = 1;
    if (pas(j, 'atirador_verdete')) {
      // no caminho até o primeiro monstro
      const rota = caminho(estado, pj, posMons[0], true) || [], ate = [rota[1], rota[2], rota[0]].filter((c) => c && livre(estado, c.x, c.y));
      for (const c of ate) { estado.chao[chave(c.x, c.y)] = { armadilha: { dano: Math.round(8 * pas(j, 'atirador_verdete') * (j.atrib?.multDano || 1) * (j.atrib?.multEfeito || 1) * (pas(j, 'cacador') ? 1.2 : 1)), enraizar: 1, lado: 'jogador' } }; break; }
    }
    // 2 Runas Prismáticas em posições ALEATÓRIAS pela semente da luta (determinístico cliente↔servidor)
    const rSeed = (((semente || (ox * 73 + oy * 137)) ^ 0x5f3759df) >>> 0);
    const rndRuna = mulberry32(rSeed);
    const tiposRuna = ['poder', 'energia', 'escudo'];
    const livresRuna = [];
    const monsAtivos = monstrosDe(estado);
    for (let y = 1; y < ARENA - 1; y++) for (let x = 1; x < ARENA - 1; x++) {
      if (!livre(estado, x, y) || estado.chao[chave(x, y)]) continue;
      if (hexDist({ x, y }, pj) < 2 || monsAtivos.some((mo) => hexDist({ x, y }, mo) < 2)) continue;
      livresRuna.push({ x, y });
    }
    const colocadas = [];
    for (let k = 0; k < 2 && livresRuna.length; k++) {
      const candidatas = colocadas.length ? livresRuna.filter((c) => hexDist(c, colocadas[0]) >= 3) : livresRuna;
      const pool = candidatas.length ? candidatas : livresRuna;
      const esc = pool[Math.floor(rndRuna() * pool.length)];
      const tipoR = tiposRuna[Math.floor(rndRuna() * tiposRuna.length)];
      estado.chao[chave(esc.x, esc.y)] = { runa: tipoR };
      colocadas.push(esc);
      const idx = livresRuna.indexOf(esc);
      if (idx >= 0) livresRuna.splice(idx, 1);
    }
    return estado;
  }

  // ---------- Torre do Prisma ----------
  // Subida sozinho, andar por andar, contra monstros ajustados ao nível de quem sobe. A vida não volta entre as lutas,
  // não há poção, e cada andar vencido dá uma bênção à escolha. O desenho e os monstros da semana valem para todo mundo do mesmo nível.
  // CURA: dentro dela, cura e escudo valem menos, senão quem se cura sobe para sempre. FURIA: a partir da rodada FURIA_EM, o golpe cresce a cada rodada.
  const TORRE = { NIVEL: 10, MARCO: 5, GOTAS: 3, MANTO: 15, PODIO: [20, 12, 8], XP: 0.12, VIDA0: 0.6, VIDA: 1.12, DANO0: 0.62, DANO: 1.12, CURA: 0.5, FURIA_EM: 7, FURIA: 0.12, PELA_VIDA: 0.6 };
  const BENCAOS = {
    folego: { nome: 'Fôlego', desc: 'Recupera 30% da vida agora.', cura: 0.3 },
    brasa: { nome: 'Brasa Viva', cor: 'rubro', desc: '+8% de dano até o fim da subida.', dano: 0.08 },
    sol: { nome: 'Olho de Sol', cor: 'aureo', desc: '+6% de chance de crítico.', critico: 0.06 },
    gelo: { nome: 'Casca de Gelo', cor: 'anil', desc: 'Cada luta começa com escudo de 10% da vida.', escudo: 0.1 },
    noite: { nome: 'Sede da Noite', cor: 'violeta', desc: '4% do dano que você causa volta como vida.', roubo: 0.04 },
    impulso: { nome: 'Impulso', cor: 'aureo', desc: '+1 de energia em cada vez. Até duas vezes.', energia: 1, max: 2 },
  };
  // [nível, vida, dano médio] de um monstro comum: a régua da torre, para a semana não ficar mais fácil ou mais difícil pelo monstro sorteado.
  // O quarto número é a resistência média de um jogador (vida contando a redução): o golpe acompanha em parte a de quem sobe, para o ranking não ser só de Guardião.
  const REGUA_TORRE = [[10, 180, 18, 280], [15, 290, 28, 360], [20, 420, 41, 515], [25, 510, 54, 590], [30, 740, 76, 730], [35, 850, 106, 890], [40, 930, 130, 1160], [45, 1060, 153, 1370], [50, 1160, 165, 1450], [55, 1420, 194, 1680], [60, 1850, 222, 1880]];
  function reguaTorre(nivel) {
    const n = Math.max(REGUA_TORRE[0][0], Math.min(NIVEL_MAX, nivel)), i = Math.max(1, REGUA_TORRE.findIndex((r) => r[0] >= n)), a = REGUA_TORRE[i - 1], b = REGUA_TORRE[i], f = (n - a[0]) / (b[0] - a[0]);
    return { vida: a[1] + (b[1] - a[1]) * f, dano: a[2] + (b[2] - a[2]) * f, resiste: a[3] + (b[3] - a[3]) * f };
  }
  // a semana vira na segunda-feira, à meia-noite de Brasília
  const semanaDaTorre = (agora = Date.now()) => Math.floor(((agora - 10800000) / 864e5 + 3) / 7);
  const fimDaSemanaTorre = (agora = Date.now()) => ((semanaDaTorre(agora) + 1) * 7 - 3) * 864e5 + 10800000;
  const sorteTorre = (semana, andar, s) => mulberry32((Math.imul(semana, 0x9e3779b1) ^ Math.imul(andar, 0x85ebca6b) ^ Math.imul(s, 0xc2b2ae35)) >>> 0);
  const CORES_TORRE = ['rubro', 'aureo', 'anil', 'violeta', 'cinza'];
  // [papel de cada monstro, vida, dano] por posição no bloco de cinco andares; o quinto é o guardião
  const FORMACAO_TORRE = [[[1.3, 1]], [[0.85, 0.75], [0.85, 0.75]], [[1.6, 1.1]], [[0.65, 0.6], [0.65, 0.6], [0.65, 0.6]]];
  function andarDaTorre(semana, andar, nivel) {
    const bloco = Math.floor((andar - 1) / 5), lugar = (andar - 1) % 5, ordem = [...CORES_TORRE], sc = sorteTorre(semana, 0, 1);
    for (let i = ordem.length - 1; i > 0; i--) { const j = Math.floor(sc() * (i + 1)); [ordem[i], ordem[j]] = [ordem[j], ordem[i]]; }
    const cor = ordem[bloco % ordem.length], guardiao = lugar === 4, chefe = guardiao && bloco % 2 === 1, rnd = sorteTorre(semana, andar, 2);
    const grupo = (f, n) => {
      const l = Object.entries(MONSTROS).filter(([, m]) => !m.raid && !m.mundial && !m.variante && (m.cor || 'cinza') === cor && f(m) && m.nivel <= nivel + 2).sort((a, b) => b[1].nivel - a[1].nivel || (a[0] < b[0] ? -1 : 1));
      return l.slice(0, n).map((x) => x[0]);
    };
    const comuns = grupo((m) => !m.chefe && !m.minichefe, 5), um = (l) => l[Math.floor(rnd() * l.length)];
    const papeis = guardiao ? [chefe ? [2.8, 1.2] : [2.3, 1.15]] : FORMACAO_TORRE[lugar], tipos = guardiao ? [um(grupo((m) => (chefe ? m.chefe : m.minichefe), 3)) || um(comuns)] : papeis.map(() => um(comuns));
    return { cor, guardiao, chefe, tipos: tipos.map((t) => t || 'desbotado'), papeis };
  }
  // Plataforma redonda, com pedras baixas diferentes em cada andar. Toda casa livre alcança as outras.
  function mapaDaTorre(semana, andar) {
    const meio = { x: Math.floor(ARENA / 2), y: Math.floor(ARENA / 2) };
    for (let t = 0; ; t++) {
      const rnd = sorteTorre(semana, andar, 10 + t), m = Array.from({ length: ARENA }, (_, y) => Array.from({ length: ARENA }, (_, x) => (hexDist({ x, y }, meio) > 5 ? PEDRA : CHAO)));
      const quantas = t > 30 ? 0 : 4 + Math.floor(rnd() * 5), livres = [];
      for (let i = 0; i < quantas; i++) { const x = Math.floor(rnd() * ARENA), y = Math.floor(rnd() * ARENA); if (hexDist({ x, y }, meio) <= 4 && hexDist({ x, y }, meio) > 0) m[y][x] = PEDRA; }
      for (let y = 0; y < ARENA; y++) for (let x = 0; x < ARENA; x++) if (m[y][x] === CHAO) livres.push({ x, y });
      const vistos = new Set([chave(meio.x, meio.y)]), fila = [meio];
      while (fila.length) for (const v of hexVizinhos(fila.shift())) if (m[v.y]?.[v.x] === CHAO && !vistos.has(chave(v.x, v.y))) { vistos.add(chave(v.x, v.y)); fila.push(v); }
      if (vistos.size === livres.length) return m;
    }
  }
  const somaBencaos = (b, campo) => Object.entries(b || {}).reduce((s, [k, n]) => s + (BENCAOS[k]?.[campo] || 0) * n, 0);
  // Fôlego sempre aparece; as outras duas mudam a cada andar
  function bencaosDoAndar(semana, andar, tem = {}) {
    const rnd = sorteTorre(semana, andar, 3), l = Object.keys(BENCAOS).filter((k) => k !== 'folego' && !((tem[k] || 0) >= (BENCAOS[k].max || 99))), r = ['folego'];
    while (r.length < 3 && l.length) r.push(l.splice(Math.floor(rnd() * l.length), 1)[0]);
    return r;
  }
  // t: { semana, andar, nivel, vida (parte da vida, de 0 a 1), bencaos }. O navegador e o servidor montam a mesma luta.
  function criarLutaTorre(p, t, semente) {
    const A = andarDaTorre(t.semana, t.andar, t.nivel), e = criarCombate(mapaDaTorre(t.semana, t.andar), { x: 5, y: 5 }, p, A.tipos, semente, null, 1), j = e.atores.jogador, b = t.bencaos || {}, g = reguaTorre(t.nivel);
    j.vida = Math.max(1, Math.min(j.vidaMax, Math.round(j.vidaMax * t.vida)));
    j.pocoes = 0; j.curaTorre = TORRE.CURA;
    j.atrib = { ...j.atrib, multDano: j.atrib.multDano * (1 + somaBencaos(b, 'dano')), multEscudo: j.atrib.multEscudo * TORRE.CURA, critico: Math.min(0.75, j.atrib.critico + somaBencaos(b, 'critico')), roubo: (j.atrib.roubo || 0) + somaBencaos(b, 'roubo') };
    j.energia = j.energiaMax = j.energiaMax + somaBencaos(b, 'energia');
    j.escudo += Math.round(j.vidaMax * somaBencaos(b, 'escudo'));
    const peso = (j.vidaMax / (1 - j.atrib.reducao) / g.resiste) ** TORRE.PELA_VIDA;
    monstrosDe(e).forEach((m, i) => {
      const [pv, pd] = A.papeis[i], d = MONSTROS[m.tipo].ataque.dano;
      m.nivel = t.nivel; m.furia = MONSTROS[m.tipo].furia || 0; delete m.sozinho; // a torre tem régua própria
      m.vida = m.vidaMax = Math.round(g.vida * pv * TORRE.VIDA0 * TORRE.VIDA ** (t.andar - 1));
      m.atrib = { ...m.atrib, multDano: g.dano * peso * pd * TORRE.DANO0 * TORRE.DANO ** (t.andar - 1) / ((d[0] + d[1]) / 2) };
    });
    e.torre = { andar: t.andar, cor: A.cor, guardiao: A.guardiao };
    return e;
  }
  // Ficha da torre na semana atual. Guarda o recorde de sempre e o que falta receber da semana passada.
  function torreDe(p, agora = Date.now()) {
    const est = p.estado_servidor ||= {}, semana = semanaDaTorre(agora), v = est.torre;
    if (v?.semana !== semana) est.torre = { semana, recorde: 0, marco: 0, melhor: v?.melhor || 0, coroas: v?.coroas || 0, paga: v ? v.paga || 0 : semana - 1 };
    return est.torre;
  }
  function subirTorre(p, escolha, agora, novaSemente) {
    if ((p.nivel || 1) < TORRE.NIVEL) return { erro: `A Torre do Prisma abre no nível ${TORRE.NIVEL}.` };
    const est = p.estado_servidor ||= {}, t = torreDe(p, agora), c = est.combate;
    // a resposta se perdeu no caminho e o jogo pediu de novo: devolve a mesma luta
    if (t.subida?.lutando && c?.torre?.semana === t.semana && agora - c.inicio < 20000) return { semente: c.semente, torre: c.torre };
    if (!t.subida || t.subida.lutando) t.subida = { andar: 1, vida: 1, bencaos: {} }; // luta largada no meio encerra a subida
    const s = t.subida;
    if (s.escolher) {
      if (!bencaosDoAndar(t.semana, s.andar - 1, s.bencaos).includes(escolha)) return { erro: 'Escolha uma das três bênçãos.' };
      const cura = BENCAOS[escolha].cura;
      if (cura) s.vida = Math.min(1, s.vida + cura); else s.bencaos[escolha] = (s.bencaos[escolha] || 0) + 1;
      s.escolher = false;
    }
    s.lutando = true;
    const semente = novaSemente(), torre = { semana: t.semana, andar: s.andar, nivel: p.nivel, vida: s.vida, bencaos: { ...s.bencaos } }, tipos = andarDaTorre(t.semana, s.andar, p.nivel).tipos;
    est.combate = { torre, tipo: tipos[0], tipos, semente, partyTam: 1, inicio: agora };
    return { semente, torre };
  }
  // Fim da luta na torre: não mexe na vida nem na bolsa de fora. Perdeu, recuou ou fechou o jogo: a subida acaba e o recorde fica.
  function fimDoAndar(p, c, estado, agora) {
    const est = p.estado_servidor ||= {}, t = torreDe(p, agora), s = t.subida, nada = { xp: 0, moedas: 0, drops: {}, subiu: 0 };
    if (!s || c.semana !== t.semana) { delete t.subida; return { fim: estado?.fim || 'abandono', ...nada, torre: { andar: c.andar, virou: true } }; }
    if (estado?.fim !== 'vitoria') { delete t.subida; return { fim: estado?.fim || 'abandono', ...nada, torre: { andar: c.andar, recorde: t.recorde } }; }
    const j = estado.atores.jogador, papeis = andarDaTorre(c.semana, c.andar, c.nivel).papeis;
    s.vida = Math.max(0.001, Math.round(Math.max(1, j.vida) / j.vidaMax * 1000) / 1000);
    s.andar = c.andar + 1; s.lutando = false; s.escolher = true;
    const xp = Math.round(xpMonstro(p, { nivel: p.nivel, xp: xpComum(p.nivel) }) * TORRE.XP * papeis.reduce((n, x) => n + x[0], 0)), subiu = ganharXp(p, xp);
    let gotas = 0, manto = false;
    const recorde = c.andar > t.recorde;
    if (recorde) {
      t.recorde = c.andar; t.em = agora; t.melhor = Math.max(t.melhor || 0, c.andar);
      const marco = Math.floor(c.andar / TORRE.MARCO);
      if (marco > (t.marco || 0)) { gotas = (marco - (t.marco || 0)) * TORRE.GOTAS; est.gotas = (est.gotas || 0) + gotas; t.marco = marco; }
      const cs = est.cosmeticos ||= { tem: [], usa: {} };
      if (c.andar >= TORRE.MANTO && !(cs.tem ||= []).includes('capa_torre')) { cs.tem.push('capa_torre'); manto = true; }
    }
    return { fim: 'vitoria', ...nada, xp, subiu, torre: { andar: c.andar, recorde, gotas, manto } };
  }
  // Pódio da semana passada: podio = ids em ordem, lidos pelo servidor. Cada um recebe uma vez.
  function premiarTorre(p, podio, agora) {
    const est = p.estado_servidor ||= {}, t = torreDe(p, agora), semana = t.semana - 1;
    if (t.paga === semana) return { lugar: 0, gotas: 0 };
    const lugar = podio.indexOf(p.id) + 1, gotas = lugar ? TORRE.PODIO[lugar - 1] || 0 : 0;
    t.paga = semana;
    if (gotas) est.gotas = (est.gotas || 0) + gotas;
    if (lugar === 1) t.coroas = (t.coroas || 0) + 1;
    return { lugar: gotas ? lugar : 0, gotas };
  }

  // ---------- O reino recupera a cor: meta da semana de todos os jogadores juntos ----------
  // Uma região cinza por semana. O que cada um vence, em qualquer lugar e nível, vira pinceladas; a cor nasce na praça e se espalha pela região.
  // A região guarda a cor que ganhou até a vez dela voltar. O tamanho da meta é decidido no banco (supabase/etapa18.sql, px_reino_meta).
  const REINO = {
    INICIO: 2974, // semana de 28/12/2026. O que vier antes já conta para ela.
    REGIOES: ['clareira', 'bosque', 'margem'],
    AJUDA: 30, DIA: 150, ABAIXO: 10, LOTE: 10, MINIMO: 1000,
    VALE: { monstro: 1, forte: 3, chefe: 10, gigante: 25, missao: 10, andar: 5 },
    // o que se ganha quando a região chega a cada parte da cor. Sem experiência e sem equipamento: não acelera ninguém.
    MARCOS: [{ parte: 0.25, moedas: 25 }, { parte: 0.5, moedas: 25, pocoes: 2 }, { parte: 0.75, gotas: 3 }, { parte: 1, gotas: 5, runa: true }],
  };
  const semanaDoReino = (agora = Date.now()) => Math.max(REINO.INICIO, semanaDaTorre(agora));
  const fimDaSemanaReino = (agora = Date.now()) => ((semanaDoReino(agora) + 1) * 7 - 3) * 864e5 + 10800000;
  const regiaoDoReino = (semana) => REINO.REGIOES[(((semana - REINO.INICIO) % 3) + 3) % 3];
  const parteDoReino = (resumo, semana) => { const s = resumo?.semanas?.[semana]; return s ? Math.min(1, (Number(s.t) || 0) / Math.max(1, Number(s.meta) || REINO.MINIMO)) : 0; };
  // Quanto de cor a região tem agora (0 a 1). As que não são do rodízio devolvem null.
  function corDaRegiao(resumo, zona, agora = Date.now()) {
    if (!REINO.REGIOES.includes(zona)) return null;
    for (let s = semanaDoReino(agora), i = 0; i < 3; i++, s--) if (s >= REINO.INICIO && regiaoDoReino(s) === zona) return parteDoReino(resumo, s);
    return 0;
  }
  // Ficha da semana: total vale para o banco, "enviado" é o que já foi para lá. Na virada, a semana que passou fica guardada até o prêmio sair.
  function reinoDe(p, agora = Date.now()) {
    const est = p.estado_servidor ||= {}, semana = semanaDoReino(agora), v = est.reino;
    if (v?.semana !== semana) est.reino = { semana, total: 0, enviado: 0, pego: 0, regioes: v?.regioes || {}, ...(v?.total ? { antes: { semana: v.semana, total: v.total, enviado: v.enviado || 0, pego: v.pego || 0 } } : v?.antes ? { antes: v.antes } : {}) };
    return est.reino;
  }
  const pinceladasDeHoje = (p, agora = Date.now()) => { const h = p.estado_servidor?.reino?.hoje; return h?.dia === new Date(agora - 10800000).toISOString().slice(0, 10) ? h.n : 0; };
  function pincelar(p, n, agora) {
    const r = reinoDe(p, agora), ja = pinceladasDeHoje(p, agora), ganho = Math.max(0, Math.min(REINO.DIA - ja, Math.round(n)));
    if (!ganho) return 0;
    r.hoje = { dia: new Date(agora - 10800000).toISOString().slice(0, 10), n: ja + ganho }; r.total += ganho;
    return ganho;
  }
  // Bicho mais de 10 níveis abaixo de quem luta não vale nada: não adianta varrer a primeira região no nível 60.
  function pinceladasDaLuta(p, tipos, nivel = p.nivel || 1) {
    return tipos.reduce((s, t) => {
      const m = MONSTROS[t]; if (!m || m.nivel < nivel - REINO.ABAIXO) return s;
      return s + (m.raid || m.mundial ? REINO.VALE.gigante : m.chefe && !m.variante ? REINO.VALE.chefe : m.chefe || m.minichefe || m.variante ? REINO.VALE.forte : REINO.VALE.monstro);
    }, 0);
  }
  // O que falta mandar para o banco. Vai em lotes, para não gravar a cada luta; quem abre o painel ou entra no jogo manda tudo.
  function enviarReino(p, agora, tudo = false) {
    if (!p.estado_servidor?.reino) return [];
    const r = reinoDe(p, agora), envios = [];
    if (r.antes && r.antes.total > r.antes.enviado) { r.antes.enviado = r.antes.total; envios.push({ semana: r.antes.semana, pontos: r.antes.total }); }
    if (r.total - r.enviado >= (tudo ? 1 : REINO.LOTE)) { r.enviado = r.total; envios.push({ semana: r.semana, pontos: r.total }); }
    return envios;
  }
  // Prêmios que já dá para receber, desta semana e da última em que a pessoa ajudou
  function premiosDoReino(p, resumo, agora = Date.now()) {
    if (!resumo?.semanas) return [];
    const r = reinoDe(p, agora), L = [];
    for (const f of [r.antes, r]) if (f && f.total >= REINO.AJUDA && resumo.semanas[f.semana]) {
      const parte = parteDoReino(resumo, f.semana);
      REINO.MARCOS.forEach((m, i) => { if (i >= f.pego && parte >= m.parte) L.push({ semana: f.semana, i, ...m }); });
    }
    return L;
  }
  function premiarReino(p, resumo, agora, rnd) {
    const L = premiosDoReino(p, resumo, agora), r = reinoDe(p, agora), g = { moedas: 0, pocoes: 0, gotas: 0, runas: [], completas: [] };
    if (!L.length) return { erro: 'Ainda não há prêmio para receber.' };
    for (const m of L) {
      const f = m.semana === r.semana ? r : r.antes;
      f.pego = m.i + 1;
      g.moedas += (m.moedas || 0) * (p.nivel || 1); g.pocoes += m.pocoes || 0; g.gotas += m.gotas || 0;
      if (m.runa) { const nv = p.nivel || 1, id = 'runa_' + MATIZES[Math.floor(rnd() * MATIZES.length)] + (nv >= 40 ? '_grande' : nv >= 20 ? '' : '_pequena'); adicionarMaterial(p, id, 1); g.runas.push(id); }
      if (m.parte >= 1) { const z = regiaoDoReino(m.semana); r.regioes[z] = 1; g.completas.push(z); }
    }
    p.inventario.moedas = (p.inventario.moedas || 0) + g.moedas; p.inventario.pocoes = (p.inventario.pocoes || 0) + g.pocoes;
    const est = p.estado_servidor; est.gotas = (est.gotas || 0) + g.gotas;
    return g;
  }

  // ---------- Movimento e visão ----------

  function alcancaveis(estado, ator) {
    const res = new Map();
    if (ator.preso) return res;
    const fila = [{ x: ator.x, y: ator.y, c: 0 }];
    const vistos = new Set([chave(ator.x, ator.y)]);
    while (fila.length) {
      const a = fila.shift();
      if (a.c >= ator.energia) continue;
      for (const v of hexVizinhos(a)) {
        const nx = v.x, ny = v.y, k = chave(nx, ny);
        if (vistos.has(k) || !livre(estado, nx, ny, ator.id)) continue;
        vistos.add(k);
        res.set(k, a.c + 1);
        fila.push({ x: nx, y: ny, c: a.c + 1 });
      }
    }
    return res;
  }

  function caminho(estado, de, para, ignorarAtores) {
    const passavel = (x, y) => dentro(estado, x, y) && !bloqueiaPasso(estado.casas[y][x]) && !alagada(estado, x, y);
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
      for (const nb of hexVizinhos(a)) {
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
    for (const c of hexLinha(a, b)) {
      if (!dentro(estado, c.x, c.y)) return false;
      if (bloqueiaVisao(estado.casas[c.y][c.x]) || ocupada(estado, c.x, c.y)) return false;
    }
    return true;
  }

  // Linha reta livre entre a e b (sem contar as pontas)
  function linhaLivre(estado, a, b) {
    if (hexEmLinha(a, b) < 0) return false;
    return hexLinha(a, b).every((c) => livre(estado, c.x, c.y));
  }

  // ---------- Área de cada habilidade ----------

  function alcanceReal(ator, h) {
    if (!h.alcance) return [0, 0];
    let extra = h.alcance[1] > 1 && h.visao ? (ator.atrib.alcanceExtra || 0) : 0;
    if (h.alcance[1] > 1 && pas(ator, 'tecelao_anil') >= 1) extra += 1;
    if (h.alcance[1] > 1 && pas(ator, 'batedor')) extra += 1;
    if (h.dano && h.alcance[1] > 1 && buff(ator, 'mira')) extra += 2;
    if (h.dano && h.alcance[1] > 1 && buff(ator, 'corvo')) extra += 1;
    if (h.alcance[1] > 1 && ator.cegoAgora) return [h.alcance[0], Math.max(h.alcance[0], h.alcance[1] + extra - ator.cegoAgora)]; // cego vale para os dois lados
    return [h.alcance[0], h.alcance[1] + extra];
  }
  const cheb = (a, b) => hexDist(a, b);
  const vizinhas8 = (c) => hexVizinhos(c);
  // O monstro olha para quem atacou por último (m.olha = direção 0 a 5) e só se vira na vez dele. As três casas do lado oposto são as costas,
  // sejam elas de que lado forem: quem dá a volta ganha o flanco.
  const viradoPara = (m) => m.olha ?? 3;
  function nasCostas(a, m) {
    const d = Math.abs(hexDirecao(m, a) - viradoPara(m)) % 6;
    return Math.min(d, 6 - d) >= 2;
  }
  // casa livre ao lado do alvo para teleportar (quando costas=true, prioriza a casa bem atrás do monstro)
  function casaAoLado(estado, ator, alvo, costas) {
    const opcoes = hexVizinhos(alvo).filter((c) => livre(estado, c.x, c.y, ator.id));
    if (!opcoes.length) return null;
    if (costas) {
      const tras = hexPasso(alvo, (viradoPara(alvo) + 3) % 6), atrasDir = opcoes.find((c) => c.x === tras.x && c.y === tras.y);
      if (atrasDir) return atrasDir;
      const atrasQualquer = opcoes.filter((c) => nasCostas(c, alvo));
      if (atrasQualquer.length) return atrasQualquer[0];
      const atrasLinha = hexPasso(alvo, dirDe(ator, alvo));
      const achou = opcoes.find((c) => c.x === atrasLinha.x && c.y === atrasLinha.y);
      if (achou) return achou;
    }
    return opcoes.sort((a, b) => dist(a, ator) - dist(b, ator))[0];
  }

  // { alcance: casas destacadas, alvos: casas clicáveis }
  function areaHabilidade(estado, ator, habId) {
    const h = HABILIDADES[habId];
    if (h.alvo === 'si') return { alcance: [{ x: ator.x, y: ator.y }], alvos: [{ x: ator.x, y: ator.y }] };
    if (h.alvo === 'area') {
      const alcance = hexRaio(ator, h.raioArea || 1).filter((c) => (c.x !== ator.x || c.y !== ator.y) && dentro(estado, c.x, c.y));
      return { alcance, alvos: [{ x: ator.x, y: ator.y }] };
    }
    const [amin, amax] = alcanceReal(ator, h);
    const alcance = [], alvos = [];
    const passosMax = h.caminhoMax ? alcancaveis(estado, { ...ator, preso: false, energia: h.caminhoMax }) : null;
    for (let y = 0; y < estado.casas.length; y++) for (let x = 0; x < estado.casas.length; x++) {
      const c = { x, y };
      const d = dist(ator, c);
      if (d < amin || d > amax) continue;
      if (h.linha && hexEmLinha(ator, c) < 0) continue;
      if (h.visao && !temVisao(estado, ator, c) && !(buff(ator, 'rastrear') && (atorEm(estado, x, y) || {}).marca)) continue;
      if (h.alvo === 'zona') { alcance.push(c); alvos.push(c); continue; }
      if (h.alvo === 'casa') {
        if (h.teleporte || h.estandarte || h.planta || h.invocar || h.fonte || h.muro) { if (!livre(estado, x, y) || (h.invocar && estado.chao[chave(x, y)]?.invocacao)) continue; }
        else if (passosMax ? !passosMax.has(chave(x, y)) : !(livre(estado, x, y) && linhaLivre(estado, ator, c))) continue;
        alcance.push(c); alvos.push(c);
        continue;
      }
      if (h.linha && !linhaLivre(estado, ator, c)) continue;
      alcance.push(c);
      const alvo = atorEm(estado, x, y);
      if (alvo && alvo.lado !== ator.lado && !(h.teleAdj && !casaAoLado(estado, ator, alvo, h.teleAdj === 'costas'))) alvos.push(c);
    }
    return { alcance, alvos };
  }

  function verificarFim(estado) {
    if (monstrosVivos(estado).length === 0) estado.fim = 'vitoria';
    else if (!vivos(estado).some(a=>a.lado==='jogador')) estado.fim = 'derrota';
    return estado.fim;
  }

  // ---------- Dano, cura e efeitos ----------

  function veste(a,i) { return a?.atrib?.conjunto===i; }
  function ativarPX(a,i,intervalo=1) {
    if (!veste(a,i) || (a.rodada||1)<(a.proximoPX||0)) return false;
    a.proximoPX=(a.rodada||1)+intervalo;
    return true;
  }
  function escudoPX(a,v,eventos) {
    a.escudo+=Math.round(v);
    eventos.push({tipo:'escudo',alvo:a.id,valor:a.escudo});
  }
  function espalharPX(estado,fonte,alvo,eventos) {
    if (!veste(fonte,26)) return;
    for (const m of monstrosVivos(estado)) if (dist(m,alvo)===1) {
      m.brasas=Math.min(4,(m.brasas||0)+1);
      eventos.push({tipo:'status',alvo:m.id,texto:m.brasas+' brasas'});
    }
  }

    function aplicarDano(estado, alvo, dano, eventos, extra = {}) {
    if (!extra.custo && !extra.letal && alvo.protecaoPX===estado.turno) dano=Math.round(dano/2);
    if (alvo.banido && !extra.letal) return;
    if (alvo.mortal) {
      const g = alvo.mortal, v = dano + (extra.absorvido || 0), a = estado.vez === 'jogador' && estado.atores.jogador;
      g.feito += v;
      if (a) g.por[a.uid || a.id] = (g.por[a.uid || a.id] || 0) + v;
    }
    if (alvo.golpeAvisado && (dano > 0 || extra.absorvido > 0)) alvo.golpeAvisado.ferido = true;
    const eraVivo = alvo.vida > 0;
    creditar(estado, alvo, dano, extra);
    alvo.vida = Math.max(0, alvo.vida - dano);
    if (eraVivo && alvo.vida <= 0 && alvo.lado === 'monstro') aoMorrer(estado, alvo, eventos);
    if (estado.stats) {
      if (alvo.lado === 'monstro') {
        estado.stats.danoCausado += dano;
        if (dano > estado.stats.maiorGolpe) estado.stats.maiorGolpe = dano;
      } else if (!extra.custo) {
        estado.stats.danoRecebido += dano;
      }
      if (extra.absorvido && alvo.lado === 'jogador') estado.stats.danoAbsorvido += extra.absorvido;
    }
    eventos.push({ tipo: 'dano', alvo: alvo.id, dano, critico: false, absorvido: 0, ...extra });
    if (alvo.vida>0 && dano>0 && !extra.custo) {
      const pct=alvo.vida/alvo.vidaMax;
      if(pct<0.30 && ativarPX(alvo,6,99999)) escudoPX(alvo,alvo.vidaMax*0.25,eventos);
      if(pct<0.40 && ativarPX(alvo,17,99999)) alvo.regenPX=3;
      if(pct<0.25 && ativarPX(alvo,30,99999)) alvo.protecaoPX=estado.turno;
      if(pct<0.20 && ativarPX(alvo,31,99999)) {
        alvo.veneno=alvo.venenoDano=0;
        curar(alvo,Math.round(alvo.vidaMax*0.15),eventos,estado);
      }
    }
    const vig = pas(alvo, 'guardiao_violeta');
    if (vig && !alvo.vigiliaUsada && alvo.vida > 0 && alvo.vida < alvo.vidaMax * 0.3) {
      alvo.vigiliaUsada = true; alvo.escudo += Math.round(8 * vig);
      eventos.push({ tipo: 'escudo', alvo: alvo.id, valor: alvo.escudo });
    }
    if (alvo.vida <= 0 && alvo.reerguer) {
      alvo.vida = Math.round(alvo.vidaMax * alvo.reerguer.pct); alvo.reerguer = null;
      eventos.push({ tipo: 'cura', alvo: alvo.id, valor: alvo.vida }, { tipo: 'status', alvo: alvo.id, texto: 'Reergueu!' });
    }
  }

  function multDano(estado, atacante, alvo, h, consumir = true) {
    let m = atacante.atrib.multDano;
    if (atacante.enfurecido && atacante.furia) m *= 1 + atacante.furia;
    if (atacante.combo > 1) m *= 1 + Math.min(4, atacante.combo - 1) * 0.06;
    const sede = pas(atacante, 'guardiao_rubro');
    if (sede) m *= 1 + Math.min(0.2, Math.floor((1 - atacante.vida / atacante.vidaMax) * 25) / 100) * sede;
    if (alvo.marca && alvo.marca.por === quem(atacante)) m *= 1 + alvo.marca.bonus;
    if (alvo.corrosao) m *= 1 + 0.1 * alvo.corrosao.pilhas;
    if (alvo.sangramento && pas(atacante, 'atirador_rubro')) m *= 1 + 0.15 * pas(atacante, 'atirador_rubro');
    if (h) {
      if (h.bonusSangrando && alvo.sangramento) m *= h.bonusSangrando;
      if (h.bonusMarcado && alvo.marca) m *= h.bonusMarcado;
      if (h.bonusSeAtacou && alvo.atacou) m *= h.bonusSeAtacou;
      if (h.bonusVidaBaixa && alvo.vida < alvo.vidaMax * h.bonusVidaBaixa.limite) m *= h.bonusVidaBaixa.mult;
    }
    if (atacante.proximoBonus) { m *= 1 + atacante.proximoBonus; if (consumir) atacante.proximoBonus = 0; }
    m *= forca(atacante, h);
    if (pas(atacante, 'duelista') && atacante.primeiroGolpe) m *= 1.2;
    if (pas(atacante, 'ceifadora') && alvo.vida < alvo.vidaMax * 0.3) m *= 1.3;
    if (pas(atacante, 'cacador') && h && (h.enraizar || h.frio || h.empurrar || h.puxar || h.isca || h.cegar || h.termica)) m *= 1.2;
    if (pas(atacante, 'arquimago') && atacante.classe === 'tecelao') m *= 1.15;
    if (pertoDoEstandarte(estado, atacante)) m *= 1.1;
    m *= fatorElemental(atacante, alvo, h).mult;
    return m;
  }

  // opc: { h, perto, distancia, magia, mult }
  function causarDano(estado, atacante, alvo, faixa, rnd, eventos, opc = {}) {
    const h = opc.h;
    if (alvo.banido) return 0;
    let multN = 1; const ch = estado.chao || {};
    if (atacante.lado === 'monstro') {
      multN *= 1 - FRIO_DANO * (atacante.frio || 0);
      if (atacante.meiaForca) multN *= 0.5;
      if (atacante.vapor >= estado.turno) multN *= 0.85;
      if (atacante.fraco >= estado.turno) multN *= 0.8;
      if (buff(alvo, 'pactoInv')) { const i = invocs(estado)[0]; if (i) { delete ch[i[0]].invocacao; delete alvo.buffs.pactoInv; return 0; } }
      if (buff(alvo, 'aparar')) multN *= 0.6;
      if (buff(alvo, 'espelho')) multN *= 0.5;
      if (buff(alvo, 'juramento')) multN *= 0.8;
      if (alvo.invisivel) multN *= 0.7;
      // defesa própria das subclasses frágeis: colado, de longe ou com invocação em campo
      if (pas(alvo, 'duelista') && dist(atacante, alvo) === 1) multN *= 0.85;
      if (pas(alvo, 'batedor') && dist(atacante, alvo) >= 3) multN *= 0.85;
      if (pas(alvo, 'invocador') && invocs(estado).some(([, c]) => donoDa(estado, c.invocacao) === alvo)) multN *= 0.85;
      if (buff(alvo, 'guarda') && atacante.marca && dist(atacante, alvo) === 1) multN *= 0.75;
      if (pertoDoEstandarte(estado, alvo)) multN *= 0.85;
      if ((ch[chave(alvo.x, alvo.y)] || {}).santuario) multN *= 0.8;
    } else {
      if (buff(atacante, 'corvo') && alvo.marca) multN *= 1 + 0.04 * alvo.veneno;
      if (buff(atacante, 'rastrear') && alvo.marca) multN *= 1.15;
      if (pas(atacante, 'destruidor') && alvo.vida < alvo.vidaMax * 0.4) multN *= 1.25;
    }
    opc = { ...opc, mult: (opc.mult || 1) * multN };
    // ilusões desviam o ataque
    if (alvo.copias > 0) { alvo.copias -= 1; eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Acertou a ilusão' }); return 0; }
    const mir = pas(alvo, 'tecelao_violeta');
    if (mir && rnd() < 0.2 * mir) { eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Miragem: errou' }); return 0; }
    let chance = atacante.atrib.critico + (buff(atacante, 'toxina') ? 0.03 * alvo.veneno : 0);
    if(alvo.veneno>=5 && veste(atacante,25)) chance+=0.12;
    if(atacante.passosTurno>=3 && ativarPX(atacante,12)) chance+=0.10;
    const costas = pas(atacante, 'lamina_violeta');
    if (costas && atacante.primeiroGolpe) chance += 0.25 * costas;
    if (opc.distancia && pas(atacante, 'olhoFalcao')) chance += 0.15;
    if (atacante.focoCrit) { chance += atacante.focoCrit; atacante.focoCrit = 0; }
    // Costas reais: atacar estando atrás do monstro, ou depois de teleporte ou salto, vale como emboscada
    const pelasCostas = !!(atacante.lado === 'jogador' && alvo.lado === 'monstro' && opc.perto && (nasCostas(atacante, alvo) || atacante.teleportou));
    const flanco = !!(pelasCostas || (atacante.lado === 'jogador' && opc.perto && atacante.passosTurno >= 2));
    if (pelasCostas && atacante.classe === 'lamina') chance += 0.15;
    else if (flanco) chance += 0.12;
    // Resistência a Crítico (Anti-Crítico): armaduras pesadas/Guardião, Postura de Guarda e monstros de casca dura/raids
    const resCritAlvo = alvo.lado === 'jogador'
      ? Math.min(0.25, (alvo.atrib?.reducao || 0) * 0.45) + (alvo.guardaAtiva ? 0.20 : 0)
      : ((MONSTROS[alvo.tipo] && MONSTROS[alvo.tipo].resCrit) || 0);
    const chanceEfetiva = Math.max(0.05, chance - resCritAlvo);
    const sorte = rnd();
    const critico = !!(h && (h.critico || (h.critSeTeleportou && atacante.teleportou))) || sorte < chanceEfetiva;
    const elem = fatorElemental(atacante, alvo, h);
    const multCostas = (pelasCostas && atacante.classe === 'lamina') ? 1.18 : 1;
    const multCrit = critico ? (1.5 - Math.min(0.25, resCritAlvo * 0.8)) : 1;
    let dano = sortear(rnd, faixa) * multDano(estado, atacante, alvo, h, true) * multCostas * multCrit * (opc.mult || 1);
    const ferido=alvo.vida<alvo.vidaMax, distanciaPX=dist(atacante,alvo);
    if(veste(atacante,7) && alvo.veneno>0) dano*=1.12;
    if(veste(atacante,14) && critico && MONSTROS[alvo.tipo]?.chefe) dano*=1.15;
    if(distanciaPX>=4 && ativarPX(atacante,16)) dano*=1.15;
    if(alvo.imovelPX && distanciaPX>1) dano*=0.88;
    if(atacante.puxadoPX===alvo.id && veste(atacante,22)) { dano*=1.18; atacante.puxadoPX=null; }
    if(atacante.prismaPX===estado.turno) dano*=1.15;
    if(h?.cor && h.cor!=='neutra') {
      if(atacante.corPX && atacante.corPX!==h.cor && ativarPX(atacante,23)) dano*=1.15;
      atacante.corPX=h.cor;
      if(veste(atacante,29)) {
        const cores=atacante.coresPX ||= [];
        if(!cores.includes(h.cor)) cores.push(h.cor);
        if(cores.length>=3 && ativarPX(atacante,29,3)) { atacante.prismaPX=estado.turno+1; atacante.coresPX=[]; }
      }
    }
    // Proteção de diferença de nível: impede que personagens de nível muito baixo derrotem monstros 10+ níveis acima via kiting
    if (atacante.lado === 'jogador' && alvo.lado === 'monstro' && alvo.nivel - atacante.nivel >= 6) {
      dano *= fatorNivel(atacante, alvo);
    } else if (atacante.lado === 'monstro' && alvo.lado === 'jogador' && atacante.nivel - alvo.nivel >= 6) {
      const diff = atacante.nivel - alvo.nivel;
      dano *= 1 + Math.min(0.60, (diff - 5) * 0.05);
    }
    let red = alvo.atrib.reducao || 0;
    const jur = pas(alvo, 'guardiao_aureo');
    if (jur) red = Math.min(0.6, red + 0.1 * jur);
    if (pas(alvo, 'vanguarda') && vivos(estado).some((o) => o.lado !== alvo.lado && dist(o, alvo) === 1)) red = Math.min(0.6, red + 0.1);
    if (alvo.guardaAtiva) red = Math.min(0.65, red + DEFESA.reducaoProx);
    // Queimadura aplica Fragilidade (-10% redução de dano enquanto queima)
    if (alvo.queimadura) red = Math.max(0, red - 0.10);
    dano = Math.round(dano * (1 - red));
    if (atacante.lado === 'monstro' && ehJog(alvo) && !buff(alvo, 'juramento')) {
      const g = colegas(estado, alvo, 3).find((a) => buff(a, 'juramento'));
      if (g) { const parte = Math.round(dano * 0.4); dano -= parte; let r = Math.round(parte * 0.8); const ab = Math.min(g.escudo, r); g.escudo -= ab; r -= ab; if (r > 0) aplicarDano(estado, g, r, eventos, { absorvido: ab }); }
    }
    let absorvido = 0;
    const ignora = !!(h && h.ignoraEscudo) || !!opc.ignoraEscudo;
    if (alvo.escudo > 0 && !ignora) { absorvido = Math.min(alvo.escudo, dano); alvo.escudo -= absorvido; dano -= absorvido; }
    if (alvo.pacto && absorvido) alvo.pactoCura += Math.round(absorvido * alvo.pacto);
    if (estado.stats && atacante.lado === 'jogador') {
      estado.stats.ataques += 1;
      if (critico) estado.stats.criticos += 1;
    }
    const elemTag = elem.delta >= 0.15 ? 'fraqueza' : elem.delta <= -0.15 ? 'resistido' : null;
    aplicarDano(estado, alvo, dano, eventos, { critico, absorvido, elem: elemTag, flanco });
    if(ferido && dano>0 && ativarPX(atacante,1)) curar(atacante,Math.round(dano*0.06),eventos,estado);
    if((alvo.lentidao || alvo.lentoPX || alvo.frio || alvo.congelado) && ativarPX(atacante,2)) escudoPX(atacante,atacante.vidaMax*0.04,eventos);
    if(h && dano>0 && alvo.vida>0 && !MONSTROS[alvo.tipo]?.imuneSangue && ativarPX(atacante,4)) {
      const s=alvo.sangramento, d=Math.max(1,Math.round(dano*0.12));
      if(!s || s.dano*s.pilhas<=d) { alvo.sangramento={dano:d,turnos:2,pilhas:1}; assinar(alvo,'sangue',atacante); }
      eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Sangrando (-30% cura)' });
    }
    if((critico && ativarPX(atacante,3)) || (atacante.teleportou && ativarPX(atacante,28))) atacante.energia++;
    if(critico && alvo.vida>0 && ativarPX(atacante,10)) addVeneno(alvo,2,eventos,atacante,h);
    if(critico && ativarPX(atacante,20)) {
      const outro=monstrosVivos(estado).find(m=>dist(m,alvo)===1);
      if(outro) aplicarDano(estado,outro,Math.round(dano*0.2),eventos,{});
    }
    if(absorvido && ativarPX(alvo,9)) alvo.energiaPX=1;
    if(absorvido && !alvo.escudo && alvo.vida>0 && ativarPX(alvo,24,3)) curar(alvo,Math.round(alvo.vidaMax*0.05),eventos,estado);
    if(distanciaPX===1 && dano>0 && ativarPX(alvo,11)) addBrasas(estado,atacante,1,eventos,alvo);
    atacante.primeiroGolpe = false;
    if (atacante.lado === 'monstro' && ehJog(alvo) && alvo.vida > 0) {
      const levou = dano + absorvido, perto = dist(atacante, alvo) === 1, dv = (b, cor) => fixo(estado, alvo, atacante, b, { cor }, eventos, { reflexo: true, por: quem(alvo) });
      if (buff(alvo, 'aparar')) { delete alvo.buffs.aparar; aplicarDano(estado, atacante, Math.round(levou / 0.6 * 0.4 + 6 * escalaDoT(alvo, { cor: 'neutra' })), eventos, { reflexo: true, por: quem(alvo) }); }
      if (buff(alvo, 'espelho')) { delete alvo.buffs.espelho; aplicarDano(estado, atacante, levou * 2, eventos, { reflexo: true, por: quem(alvo) }); esfriar(estado, alvo, atacante, 2, eventos); }
      if (buff(alvo, 'contra') && perto) { dv(14, 'aureo'); if (atacante.vida > 0) selar(estado, alvo, atacante, eventos); }
      if (buff(alvo, 'egide')) { delete alvo.buffs.egide; if (atacante.vida > 0) selar(estado, alvo, atacante, eventos); }
      if (buff(alvo, 'escudoChamas') && perto) addBrasas(estado, atacante, 2, eventos, alvo, { cor: 'rubro' });
      if (buff(alvo, 'veu') && perto) addVeneno(atacante, 2, eventos, alvo, { cor: 'violeta' });
      if (buff(alvo, 'muralhaViva')) esfriar(estado, alvo, atacante, 1, eventos);
    }
    if (ehJog(atacante) && buff(atacante, 'acesa') && h && (h.cor || 'neutra') === 'neutra' && alvo.vida > 0) addBrasas(estado, alvo, 1, eventos, atacante, { cor: 'rubro' });
    if (ehJog(atacante) && alvo.marca && atacante.julgou >= estado.turno && !atacante.julgouJa) { atacante.julgouJa = true; curar(atacante, Math.round(atacante.vidaMax * 0.04), eventos, estado); }
    // roubo de vida
    let roubo = atacante.atrib.roubo || 0;
    if (opc.perto) roubo += 0.1 * pas(atacante, 'lamina_rubro');
    if (h && h.rouboPct) roubo += h.rouboPct;
    if (atacante.rouboTemp) roubo += atacante.rouboTemp.pct;
    const r = Math.round(dano * roubo);
    if (r > 0 && atacante.vida > 0) curar(atacante, r, eventos, estado);
    if (atacante.pactoCura > 0 && atacante.vida > 0) { curar(atacante, atacante.pactoCura, eventos, estado); atacante.pactoCura = 0; }
    // reações de quem apanhou de perto
    if (opc.perto && alvo.vida > 0 && atacante.vida > 0) {
      const refl = (alvo.reflexo || 0) + 0.2 * pas(alvo, 'guardiao_verdete');
      const total = dano + absorvido;
      if (refl > 0 && total > 0) aplicarDano(estado, atacante, Math.max(1, Math.round(total * refl)), eventos, { reflexo: true, ...(ehJog(alvo) ? { por: quem(alvo) } : {}) });
      if (alvo.gelarAtacante) { atacante.lentidao += alvo.gelarAtacante; eventos.push({ tipo: 'status', alvo: atacante.id, texto: `-${alvo.gelarAtacante} energia` }); }
      if (pas(alvo, 'guardiao_ambar') && atacante.vida > 0) addBrasas(estado, atacante, 1, eventos, alvo);
    }
    // marcas e efeitos de cada golpe do atacante
    if (alvo.vida > 0) {
      if (opc.perto && pas(atacante, 'lamina_ambar')) addBrasas(estado, alvo, 1, eventos, atacante, h);
      if (opc.distancia && pas(atacante, 'atirador_ambar')) addBrasas(estado, alvo, 1, eventos, atacante, h);
      if (opc.magia && pas(atacante, 'tecelao_ambar')) addBrasas(estado, alvo, 1, eventos, atacante, h);
      if (pas(atacante, 'lamina_verdete')) addVeneno(alvo, 1, eventos, atacante, h);
      if (pas(atacante, 'lamina_anil') && !atacante.correntezaUsada) { atacante.correntezaUsada = true; alvo.lentidao += 1; eventos.push({ tipo: 'status', alvo: alvo.id, texto: '-1 energia' }); }
      if (pas(atacante, 'lamina_aureo') && !atacante.marcouSentenca) { atacante.marcouSentenca = true; alvo.marca = { por: atacante.id, bonus: 0.15 * pas(atacante, 'lamina_aureo') }; eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Marcado' }); }
      if (opc.distancia && pas(atacante, 'atirador_aureo') && !alvo.marca) alvo.marca = { por: atacante.id, bonus: 0.1 * pas(atacante, 'atirador_aureo') };
      if (atacante.proximoVeneno) { addVeneno(alvo, atacante.proximoVeneno, eventos, atacante, h); atacante.proximoVeneno = 0; }
    }
    return dano;
  }

  const fatorNivel = (a, m) => (a.lado === 'jogador' && m.lado === 'monstro' && m.nivel - a.nivel >= 6 ? 1 - Math.min(0.55, (m.nivel - a.nivel - 5) * 0.06) : 1);

  function curar(ator, valor, eventos, estado) {
    if (ator.vida <= 0) return 0; // caiu no próprio golpe (espinhos, reflexo): cura não levanta ninguém
    // Sangramento aplica Ferida Grave (-30% cura recebida enquanto sangra)
    if (ator.curaTorre) valor = Math.max(1, Math.round(valor * ator.curaTorre));
    const valorEf = ator.sangramento ? Math.max(1, Math.round(valor * 0.70)) : valor;
    const antes = ator.vida;
    ator.vida = Math.min(ator.vidaMax, ator.vida + valorEf);
    const ganho = ator.vida - antes;
    if (valorEf > 0 && buff(ator, 'vinculo') && estado) { const f = maisFerido(colegas(estado, ator, 6)), q = Math.round(valorEf * 0.5); if (f && f.vida < f.vidaMax) f.vida = Math.min(f.vidaMax, f.vida + q); else ator.escudo += q; }
    if(ganho>0 && ativarPX(ator,8)) escudoPX(ator,ganho*0.2,eventos);
    if(ator.queimadura && ativarPX(ator,21,4)) ator.queimadura=null;
    if(valor>ganho && ativarPX(ator,27,3)) escudoPX(ator,Math.min((valor-ganho)*0.30,ator.vidaMax*0.08),eventos);
    if (ganho > 0) {
      if (estado && estado.stats && ator.lado === 'jogador') estado.stats.curaTotal += ganho;
      eventos.push({ tipo: 'cura', alvo: ator.id, valor: ganho });
    }
    return ganho;
  }
  // Vínculo de quem cura um aliado: metade vai para o outro mais ferido; sem mais ninguém ferido, vira escudo de quem curou
  function vincular(estado, ator, curado, valor, eventos) {
    if (!buff(ator, 'vinculo')) return;
    const q = Math.round(valor * 0.5), o = maisFerido([ator, ...colegas(estado, ator, 6)].filter((a) => a !== curado && a.vida < a.vidaMax));
    if (o) { const antes = o.vida; o.vida = Math.min(o.vidaMax, o.vida + q); eventos.push({ tipo: 'cura', alvo: o.id, valor: o.vida - antes }); }
    else { ator.escudo += q; eventos.push({ tipo: 'escudo', alvo: ator.id, valor: ator.escudo }); }
  }
  // Conjunto Divindade Solar em quem cura: o escudo vai para o aliado curado
  function escudoDaCura(ator, alvo, ganho, eventos) { if (alvo !== ator && ganho > 0 && ativarPX(ator, 8)) escudoPX(alvo, ganho * 0.2, eventos); }
  // curas de habilidade: passam pelas passivas de cura
  function curaHabilidade(estado, ator, valor, eventos, h = {}) {
    const v0 = Math.round(valor * ator.atrib.multCura);
    if (h.curaAliado) { const f = maisFerido([ator, ...colegas(estado, ator, h.curaAliado)]); if (f !== ator) { const ganho = curar(f, v0, eventos, estado); if (h.sobraEscudo) f.escudo += Math.round((v0 - ganho) * h.sobraEscudo); vincular(estado, ator, f, v0, eventos); escudoDaCura(ator, f, ganho, eventos); return; } }
    if (h.grupo) for (const a of colegas(estado, ator, h.grupo)) escudoDaCura(ator, a, curar(a, v0, eventos, estado), eventos);
    if (h.curaFerido) { const f = maisFerido(colegas(estado, ator, h.curaFerido)); if (f) curar(f, v0, eventos, estado); }
    const hemo = pas(ator, 'tecelao_rubro');
    if (hemo) { valor = Math.round(valor * (1 + 0.4 * hemo)); if (ator.vida > 3) aplicarDano(estado, ator, Math.round(3 * hemo), eventos, { custo: true }); }
    // o Clérigo cura os aliados por inteiro; em si mesmo rende menos
    const curado = curar(ator, Math.round(valor * ator.atrib.multCura * (pas(ator, 'clerigo') ? CURA_PROPRIA : 1)), eventos, estado);
    const graca = pas(ator, 'tecelao_aureo');
    if (graca && curado > 0) { ator.escudo += Math.round(curado * 0.3 * graca); eventos.push({ tipo: 'escudo', alvo: ator.id, valor: ator.escudo }); }
  }

  // Escala progressiva para efeitos contínuos (veneno, sangramento, queimadura, brasas, chamas, armadilhas) e curas/regeneração
  function escalaDoT(ator, h = null) {
    if (!ator) return 1;
    if (ator.lado === 'jogador') {
      const fc = h ? forca(ator, h) : (ator.atrib?.primaria ? (ator.atrib.forcaCor?.[ator.atrib.primaria] || 1) : 1);
      return (ator.atrib?.multDano || 1) * fc * (ator.atrib?.multEfeito || 1);
    }
    return 1 + Math.max(0, (ator.nivel || 1) - 1) * 0.045;
  }
  function escalaCura(ator, h = null) {
    if (!ator || ator.lado !== 'jogador') return 1;
    const fc = h ? forca(ator, h) : (ator.atrib?.primaria ? (ator.atrib.forcaCor?.[ator.atrib.primaria] || 1) : 1);
    return (ator.atrib?.multCura || 1) * fc * (pas(ator, 'arquimago') ? 1.15 : 1);
  }

  function addBrasas(estado, alvo, n, eventos, fonte = null, h = null) {
    const esc = escalaDoT(fonte, h) * (fonte && ehJog(fonte) ? fatorElemental(fonte, alvo, h && h.cor2 ? h : { cor: 'rubro' }).mult : 1);
    alvo.brasaDano = Math.max(alvo.brasaDano || 0, Math.max(6, Math.round(EXPLOSAO * esc)));
    alvo.brasas += n; assinar(alvo, 'fogo', fonte);
    while (alvo.brasas >= 5 && alvo.vida > 0) { alvo.brasas -= 5; explodir(estado, alvo, alvo.brasaDano, eventos, fonte); }
    if (alvo.brasas > 0) eventos.push({ tipo: 'status', alvo: alvo.id, texto: alvo.brasas + ' brasas' });
  }
  function explodir(estado, alvo, dano, eventos, fonte) {
    const selado = !!alvo.marca, frio = alvo.frio || alvo.congelado || alvo.meiaForca; eventos.push({ tipo: 'explosao', alvo: alvo.id });
    const dele = ehJog(fonte) ? { por: quem(fonte) } : {};
    aplicarDano(estado, alvo, dano, eventos, { explosao: true, ...dele }); espalharPX(estado, fonte, alvo, eventos);
    if (!ehJog(fonte)) return;
    const viz = vivos(estado).filter((m) => m.lado === alvo.lado && m !== alvo && dist(m, alvo) === 1);
    for (const v of viz) aplicarDano(estado, v, Math.round(dano * ESPALHA), eventos, { explosao: true, ...dele });
    if (selado && pas(fonte, 'mestreLaminas')) curar(fonte, Math.round(fonte.vidaMax * 0.02), eventos, estado);
    if (selado && buff(fonte, 'cinzas')) fonte.escudo += Math.round(dano);
    if (alvo.veneno && (pas(fonte, 'destruidor') || pas(fonte, 'arquimago'))) for (const v of viz) { v.veneno = Math.min(10, Math.max(v.veneno, alvo.veneno)); v.venenoDano = Math.max(v.venenoDano || 0, alvo.venenoDano || 2); assinar(v, 'veneno', fonte); }
    if (alvo.veneno && !viz.length && (pas(fonte, 'destruidor') || pas(fonte, 'arquimago')) && alvo.vida > 0) alvo.veneno = Math.min(10, alvo.veneno + 1);
  }
  function addVeneno(alvo, n, eventos, fonte = null, h = null) {
    if (alvo.vida <= 0) return;
    const fraco = alvo.lado === 'monstro' && MONSTROS[alvo.tipo] && MONSTROS[alvo.tipo].imuneVeneno ? 0.7 : 1;
    const dDose = Math.max(ehJog(fonte) ? 1.5 : 2, DOSE * fraco * escalaDoT(fonte, h) * (ehJog(fonte) ? fatorElemental(fonte, alvo, h && h.cor2 ? h : { cor: 'violeta' }).mult : 1.4));
    alvo.venenoDano = alvo.veneno > 0 ? Math.max(alvo.venenoDano || 1, dDose) : dDose;
    alvo.veneno = Math.min(ehJog(alvo) ? 5 : 10, alvo.veneno + n); assinar(alvo, 'veneno', fonte);
    eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Veneno ' + alvo.veneno });
  }

  // ---------- Chão: fogo, gelo, espinhos, mato, água, armadilhas e estandarte ----------
  function alagada(estado, x, y) { return !!(estado.chao && estado.chao[chave(x, y)] && (estado.chao[chave(x, y)].agua || estado.chao[chave(x, y)].muro)); }
  function porNoChao(estado, x, y, tipo, valor) {
    if (!dentro(estado, x, y) || bloqueiaPasso(estado.casas[y][x])) return;
    const k = chave(x, y), j = estado.vez === 'jogador' && estado.atores.jogador;
    // em grupo: armadilha e mina guardam o dono; fogo e espinho contam para o último que pôs
    if (j && j.uid && (tipo === 'armadilha' || tipo === 'mina')) valor = { ...valor, por: j.uid };
    if (j && tipo === 'chamas' && !valor.lado) valor = { ...valor, lado: 'jogador' }; // o fogo do grupo não queima o grupo
    if (j && j.uid && (tipo === 'chamas' || tipo === 'espinho')) (estado.donoChao ||= {})[tipo] = j.uid;
    estado.chao[k] = { ...(estado.chao[k] || {}), [tipo]: valor };
  }
  function pertoDoEstandarte(estado, ator) {
    for (const [k, c] of Object.entries(estado.chao || {})) {
      if (!c.estandarte || c.estandarte.lado !== ator.lado) continue;
      const [x, y] = k.split(',').map(Number);
      if (hexDist({ x, y }, ator) <= RAIO_EST) return true;
    }
    return false;
  }
  // entrar numa casa pode disparar armadilha/mina do outro lado ou coletar Runa Prismática
  function pisar(estado, ator, eventos) {
    const k = chave(ator.x, ator.y), c = estado.chao[k];
    if (!c) return false;
    if (c.runa && ator.vida > 0) {
      const tipo = c.runa;
      delete c.runa;
      if (!Object.keys(c).length) delete estado.chao[k];
      if (estado.stats && ator.lado === 'jogador') estado.stats.runas += 1;
      let txt = '';
      if (tipo === 'poder') {
        ator.proximoBonus = Math.max(ator.proximoBonus || 0, 0.25);
        txt = '🔥 Runa de Poder (+25% dano)';
      } else if (tipo === 'energia') {
        ator.energia += 2;
        txt = '⚡ Runa de Energia (+2 EN)';
      } else if (tipo === 'escudo') {
        const ganho = Math.max(5, Math.round(ator.vidaMax * 0.12));
        ator.escudo += ganho;
        eventos.push({ tipo: 'escudo', alvo: ator.id, valor: ator.escudo });
        txt = `🛡 Runa de Escudo (+${ganho})`;
      }
      eventos.push({ tipo: 'runa', alvo: ator.id, runa: tipo, texto: txt });
      eventos.push({ tipo: 'chao' });
    }
    for (const tipo of ['armadilha', 'mina']) {
      const t = c[tipo];
      if (!t || t.lado === ator.lado) continue;
      delete c[tipo];
      eventos.push({ tipo: 'explosao', alvo: ator.id });
      aplicarDano(estado, ator, t.dano, eventos, { armadilha: true, por: t.por });
      if(t.lado==='jogador' && ator.vida>0 && ativarPX(estado.atores.jogador,18)) addVeneno(ator,2,eventos,estado.atores.jogador);
      const jg = estado.atores.jogador;
      if (t.frio && ator.vida > 0) esfriar(estado, jg, ator, t.frio, eventos, { cor: 'anil' });
      if (t.brasas && ator.vida > 0) addBrasas(estado, ator, t.brasas, eventos, jg, { cor: 'rubro' });
      if (t.enraizar) {
        const jNv = (estado.atores.jogador && estado.atores.jogador.nivel) || 1;
        if (ator.lado === 'monstro' && ator.nivel - jNv >= 8) {
          eventos.push({ tipo: 'status', alvo: ator.id, texto: 'Imune a enraizar (Nv alto)' });
        } else {
          ator.enraizado = Math.max(ator.enraizado, t.enraizar); ator.preso = true; eventos.push({ tipo: 'status', alvo: ator.id, texto: 'Enraizado' });
        }
      }
      if (tipo === 'mina' && t.por) (estado.donoChao ||= {}).chamas = t.por;
      if (tipo === 'mina') c.chamas = { lado: t.lado, turnos: 2, dano: Math.max(4, Math.round((t.dano || 10) * 0.45)) };
      eventos.push({ tipo: 'chao' });
      return true;
    }
    return false;
  }
  function moverPor(estado, alvo, dir, casas, eventos, tipoEv) {
    const passos = [];
    let bateu = 0;
    for (let i = 0; i < casas; i++) {
      const prox = hexPasso(alvo, dir), nx = prox.x, ny = prox.y;
      if (!livre(estado, nx, ny, alvo.id)) { bateu = casas - i; break; }
      alvo.x = nx; alvo.y = ny; passos.push({ x: nx, y: ny });
      const c = estado.chao[chave(nx, ny)];
      if (c && ((c.armadilha && c.armadilha.lado !== alvo.lado) || (c.mina && c.mina.lado !== alvo.lado))) {
        eventos.push({ tipo: tipoEv, alvo: alvo.id, passos: passos.splice(0) });
        pisar(estado, alvo, eventos);
        return 0;
      }
    }
    if (passos.length) eventos.push({ tipo: tipoEv, alvo: alvo.id, passos });
    return bateu;
  }
  function dirDe(de, para) { return hexDirecao(de, para); }
  // Chefão do mundo não sai do lugar por golpe de ninguém: nem empurrão, nem puxão, nem troca
  function firme(alvo, eventos) {
    if (!MONSTROS[alvo.tipo]?.mundial) return false;
    eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Pesado demais (imune)' });
    return true;
  }
  function empurrar(estado, atacante, alvo, casas, eventos, h) {
    if (firme(alvo, eventos)) return;
    if (pas(alvo, 'colosso')) { eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Inabalável' }); return; }
    casas += Math.round(pas(atacante, 'atirador_anil'));
    const bateu = moverPor(estado, alvo, dirDe(atacante, alvo), casas, eventos, 'empurrao');
    if (bateu && alvo.vida > 0) {
      const baseBat = 4 * bateu + Math.round(4 * pas(atacante, 'guardiao_anil')) + ((h && h.bonusBatida) || 0);
      const dano = Math.max(1, Math.round(baseBat * (atacante.lado === 'jogador' ? (atacante.atrib?.multDano || 1) : 1)));
      aplicarDano(estado, alvo, dano, eventos, { batida: true });
    }
  }
  function puxar(estado, atacante, alvo, casas, eventos) {
    if (firme(alvo, eventos)) return;
    if (pas(alvo, 'colosso')) { eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Inabalável' }); return; }
    casas += Math.round(pas(atacante, 'atirador_anil'));
    const max = Math.max(0, dist(alvo, atacante) - 1);
    moverPor(estado, alvo, dirDe(alvo, atacante), Math.min(casas, max), eventos, 'empurrao');
  }

  // ---------- Ações. Cada uma valida, altera o estado e devolve eventos para animar. ----------

  function mover(estado, atorId, destino) {
    const ator = estado.atores[atorId];
    if (estado.fim || estado.vez !== ator.lado) return { erro: 'Não é sua vez.' };
    if (ator.preso) return { erro: 'Enraizado: não dá para andar neste turno.' };
    const custo = alcancaveis(estado, ator).get(chave(destino.x, destino.y));
    if (custo === undefined) return { erro: 'Fora do alcance.' };
    const passos = caminho(estado, ator, destino);
    if (!passos || passos.length !== custo) return { erro: 'Sem caminho.' };
    ator.x = destino.x; ator.y = destino.y;
    ator.energia -= custo;
    ator.passosTurno = (ator.passosTurno || 0) + passos.length;
    const eventos = [{ tipo: 'mover', ator: atorId, passos }];
    pisar(estado, ator, eventos);
    verificarFim(estado);
    return { eventos };
  }

  // efeitos que uma habilidade aplica num inimigo atingido
  function efeitosNoAlvo(estado, ator, alvo, h, eventos, ef) {
    if (alvo.vida <= 0) return;
    if (h.lentidao && !ativarPX(alvo,15,3)) { alvo.lentidao = Math.max(alvo.lentidao, Math.round(h.lentidao * ef)); eventos.push({ tipo: 'status', alvo: alvo.id, texto: `-${alvo.lentidao} energia` }); }
    const cfgAlvoM = alvo.lado === 'monstro' ? (MONSTROS[alvo.tipo] || {}) : {};
    if (h.sangramento) {
      if (cfgAlvoM.imuneSangue) {
        eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Imune a Sangramento' });
      } else {
        const s = h.sangramento, atual = alvo.sangramento;
        const multS = ator.lado === 'jogador' ? escalaDoT(ator, h) : (ef || 1);
        const dSangue = Math.max(1, Math.round(s.dano * multS));
        if (atual && s.acumula) { atual.pilhas = Math.min(s.acumula, atual.pilhas + 1); atual.dano = Math.max(atual.dano, dSangue); atual.turnos = Math.max(atual.turnos, s.turnos); }
        else alvo.sangramento = { dano: dSangue, turnos: s.turnos, pilhas: 1 };
        assinar(alvo, 'sangue', ator);
        eventos.push({ tipo: 'status', alvo: alvo.id, texto: alvo.sangramento.pilhas > 1 ? `Sangrando x${alvo.sangramento.pilhas} (-30% cura)` : 'Sangrando (-30% cura)' });
      }
    }
    if (h.queimadura) {
      if (cfgAlvoM.imuneFogo) {
        eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Imune a Queimadura' });
      } else {
        const multQ = ator.lado === 'jogador' ? escalaDoT(ator, h) : (ef || 1);
        alvo.queimadura = { dano: Math.max(1, Math.round(h.queimadura.dano * multQ)), turnos: h.queimadura.turnos, fonte: ator.id }; assinar(alvo, 'fogo', ator);
        eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Queimando (-10% def)' });
      }
    }
    if (h.veneno) addVeneno(alvo, h.veneno, eventos, ator, h);
    if (h.dobrarVeneno && !cfgAlvoM.imuneVeneno) { alvo.venenoMax = 10; alvo.veneno = Math.min(10, alvo.veneno * 2); eventos.push({ tipo: 'status', alvo: alvo.id, texto: `Veneno ${alvo.veneno}` }); }
    if (h.corrosao) { const p = alvo.corrosao ? Math.min(3, alvo.corrosao.pilhas + 1) : 1; alvo.corrosao = { pilhas: p, turnos: 2 }; eventos.push({ tipo: 'status', alvo: alvo.id, texto: `Corroído x${p}` }); }
    const imuneControle = alvo.lado === 'monstro' && alvo.nivel - ((estado.atores.jogador && estado.atores.jogador.nivel) || 1) >= 8;
    const emTenacidade = !!(cfgAlvoM.tenacidade && (alvo.tenacidadeAte || 0) >= estado.turno);
    const marcarTenacidade = () => { if (cfgAlvoM.tenacidade) alvo.tenacidadeAte = estado.turno + 2; };
    if (h.enraizar) {
      if (imuneControle || cfgAlvoM.imunePreso || emTenacidade) eventos.push({ tipo: 'status', alvo: alvo.id, texto: emTenacidade ? 'Tenacidade (imune)' : 'Imune a enraizar' });
      else { alvo.enraizado = Math.max(alvo.enraizado, h.enraizar); marcarTenacidade(); eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Enraizado' }); }
    }
    if (h.congelar) {
      if (imuneControle || cfgAlvoM.imunePreso || emTenacidade) eventos.push({ tipo: 'status', alvo: alvo.id, texto: emTenacidade ? 'Tenacidade (imune)' : 'Imune a congelar' });
      else { alvo.congelado = true; marcarTenacidade(); eventos.push({ tipo: 'status', alvo: alvo.id, texto: h.danoAtrasado ? 'Sumiu no vazio' : 'Congelado' }); }
    }
    if (h.danoAtrasado) { alvo.danoAtrasado += Math.max(1, Math.round(h.danoAtrasado * escalaDoT(ator, h))); assinar(alvo, 'atraso', ator); }
    if (h.selo) {
      if (emTenacidade) eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Tenacidade (imune)' });
      else { alvo.selado = h.selo; marcarTenacidade(); eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Selado' }); }
    }
    if (h.confundir) {
      if (emTenacidade || cfgAlvoM.mundial) eventos.push({ tipo: 'status', alvo: alvo.id, texto: cfgAlvoM.mundial ? 'Imune a ficar sem rumo' : 'Tenacidade (imune)' });
      else { alvo.confuso = 1; marcarTenacidade(); eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Sem rumo' }); }
    }
    if (h.cegar) { alvo.cego = h.cegar; eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Cego' }); }
    if (h.marcar) selar(estado, ator, alvo, eventos);
    const teveFrio = alvo.frio || alvo.congelado || alvo.meiaForca;
    if (h.brasas) { addBrasas(estado, alvo, h.brasas, eventos, ator, h); if (teveFrio && pas(ator, 'guardiaoCaca')) { alvo.cego = 2; alvo.vapor = estado.turno; } }
    if (h.frio) { const tb = alvo.brasas; esfriar(estado, ator, alvo, h.frio, eventos, h); if (tb && pas(ator, 'guardiaoCaca')) { alvo.cego = 2; alvo.vapor = estado.turno; } }
    if (h.detonar && alvo.brasas > 0 && alvo.vida > 0) {
      const d = Math.max(1, Math.round(alvo.brasas * h.detonar * escalaDoT(ator, h))); alvo.brasas = 0; alvo.brasaDano = 0;
      eventos.push({ tipo: 'explosao', alvo: alvo.id });
      aplicarDano(estado, alvo, d, eventos, { explosao: true });
      espalharPX(estado,ator,alvo,eventos);
    }
  }

  // poção de vida: cura parte da vida e gasta energia; até POCAO.maxPorLuta por luta (as que você tem na bolsa)
  function usarPocao(estado, atorId) {
    const ator = estado.atores[atorId];
    if (estado.fim || estado.vez !== ator.lado) return { erro: 'Não é sua vez.' };
    if (!(ator.pocoes > 0)) return { erro: 'Sem poções.' };
    if (ator.energia < POCAO.custo) return { erro: 'Energia insuficiente.' };
    if (ator.vida >= ator.vidaMax) return { erro: 'A vida já está cheia.' };
    ator.energia -= POCAO.custo;
    ator.pocoes--; ator.pocoesUsadas = (ator.pocoesUsadas || 0) + 1;
    const eventos = [];
    curar(ator, Math.round(ator.vidaMax * POCAO.cura), eventos, estado);
    return { eventos };
  }

  // Postura de Guarda / Foco: 1x por turno, gera escudo tático, reduz dano recebido e carrega crítico/dano
  function usarDefesa(estado, atorId) {
    const ator = estado.atores[atorId];
    if (estado.fim || estado.vez !== ator.lado) return { erro: 'Não é sua vez.' };
    if (ator.defendeuTurno) return { erro: 'Você já entrou em guarda neste turno.' };
    if (ator.energia < DEFESA.custo) return { erro: 'Energia insuficiente.' };
    ator.energia -= DEFESA.custo;
    ator.defendeuTurno = true;
    ator.guardaAtiva = true;
    ator.focoCrit = Math.max(ator.focoCrit || 0, DEFESA.critProx);
    ator.proximoBonus = Math.max(ator.proximoBonus || 0, DEFESA.danoProx);
    const ganho = Math.max(5, Math.round(ator.vidaMax * DEFESA.escudoPct));
    ator.escudo += ganho;
    if (estado.stats && ator.lado === 'jogador') estado.stats.guardas += 1;
    const eventos = [
      { tipo: 'uso', ator: atorId, hab: 'defender', nome: 'Postura de Guarda', x: ator.x, y: ator.y },
      { tipo: 'escudo', alvo: atorId, valor: ator.escudo },
      { tipo: 'status', alvo: atorId, texto: '🛡 Guarda -15% · Foco +15% Crit' },
    ];
    return { eventos };
  }

  function usarHabilidade(estado, atorId, habId, alvoPos, rnd) {
    const ator = estado.atores[atorId];
    const h = HABILIDADES[habId];
    if (estado.fim || estado.vez !== ator.lado) return { erro: 'Não é sua vez.' };
    if (!h || (ator.habilidades && !ator.habilidades.includes(habId))) return { erro: 'Habilidade indisponível.' };
    if (ator.energia < h.custo) return { erro: 'Energia insuficiente.' };
    if (ator.recargas[habId] > 0) return { erro: `Em recarga: mais ${ator.recargas[habId]} turno(s).` };
    if (h.custoVida && ator.vida <= h.custoVida) return { erro: 'Vida insuficiente.' };
    if (h.vidaPct && ator.vida <= ator.vidaMax * (h.vidaPct + 0.1)) return { erro: 'Vida insuficiente.' };
    if (h.soParado && ator.passosTurno) return { erro: 'Só sem andar.' };
    if (h.precisaInv && invocs(estado).length < h.precisaInv) return { erro: 'Precisa de invocação.' };
    const { alvos } = areaHabilidade(estado, ator, habId);
    if (!alvos.some((p) => p.x === alvoPos.x && p.y === alvoPos.y)) return { erro: 'Alvo inválido.' };

    ator.energia -= h.custo;
    if (h.recarga) ator.recargas[habId] = h.recarga;
    const eventos = [{ tipo: 'uso', ator: atorId, hab: habId, x: alvoPos.x, y: alvoPos.y, alvo: atorEm(estado, alvoPos.x, alvoPos.y)?.id }]; // o alvo vai junto: um empurrão tira ele da casa antes da animação
    if (h.custoVida) aplicarDano(estado, ator, h.custoVida, eventos, { custo: true });
    if (h.vidaPct) aplicarDano(estado, ator, Math.round(ator.vidaMax * h.vidaPct), eventos, { custo: true });
    ator.buffs = ator.buffs || {};
    if (h.buff) for (const b in h.buff) ator.buffs[b] = h.buff[b];
    if (h.energia) ator.energia += h.energia;
    if (h.foco) ator.focoCrit = h.foco;
    if (h.julgar) { ator.julgou = estado.turno + h.julgar; }
    if (h.invisivel) ator.invisivel = true;
    const ef = ator.atrib.multEfeito || 1;
    const perto = (h.alvo === 'inimigo' && h.alcance && h.alcance[1] <= 1) || (h.alvo === 'area' && !h.raioArea) || !!h.avancar || !!h.teleAdj;
    const opcGolpe = { h, perto, distancia: !perto, magia: ator.classe === 'tecelao' };
    const temDano = h.dano && h.dano[1] > 0;

    const volta = (c, o) => { for (const v of hexVizinhos(c)) for (const t in o) porNoChao(estado, v.x, v.y, t, { turnos: o[t], lado: ator.lado, dano: Math.max(2, Math.round(4 * escalaDoT(ator, h))) }); };
    const chaoEm = (cs, o) => { for (const v of cs) for (const t in o) porNoChao(estado, v.x, v.y, t, { turnos: o[t], lado: ator.lado, dano: Math.max(2, Math.round(4 * escalaDoT(ator, h))), cura: Math.max(3, Math.round(6 * escalaCura(ator, h))) }); };
    if (h.alvo === 'si') {
      if (h.sobraEscudo && !(h.curaAliado && maisFerido([ator, ...colegas(estado, ator, h.curaAliado)]) !== ator)) { const falta = ator.vidaMax - ator.vida, v = Math.round(12 * escalaCura(ator, h) * (pas(ator, 'clerigo') ? CURA_PROPRIA : 1)); if (v > falta) ator.escudo += Math.round((v - falta) * h.sobraEscudo); }
      if (h.cegarPerto) for (const m of monstrosVivos(estado)) if (dist(m, ator) <= 3) { m.cego = h.cegarPerto; m.vapor = estado.turno; }
      if (h.invisivel || h.proximoVeneno) { if (h.proximoVeneno) ator.proximoVeneno = h.proximoVeneno; }
      if (h.chaoVoltaSi) volta(ator, h.chaoVoltaSi);
      if (h.chaoSi) chaoEm([ator, ...hexVizinhos(ator)], h.chaoSi);
      if (h.trocaInv) { const i = invocs(estado)[0], o = casaDe(i[0]); if (livre(estado, o.x, o.y)) { const inv = estado.chao[i[0]].invocacao; delete estado.chao[i[0]].invocacao; porNoChao(estado, ator.x, ator.y, 'invocacao', inv); ator.x = o.x; ator.y = o.y; ator.teleportou = true; eventos.push({ tipo: 'teleporte', ator: atorId, passos: [{ x: o.x, y: o.y }] }); } }
      if (h.quimera) { const [a, b] = invocs(estado), x = estado.chao[a[0]].invocacao, y = estado.chao[b[0]].invocacao; delete estado.chao[a[0]].invocacao; Object.assign(y, { nome: 'Quimera', dano: [0, 1].map((k) => Math.round((x.dano[k] + y.dano[k]) * h.quimera)), alcance: Math.max(x.alcance, y.alcance), turnos: 4, brasas: 1, veneno: 1, respingo: true, unica: false }); }
      if (h.polvora) for (const m of monstrosVivos(estado)) {
        let n = 0; for (const [k, c] of Object.entries(estado.chao)) { const p = casaDe(k), t = c.armadilha || c.mina; if (t && t.lado === ator.lado && dist(p, m) <= 1) { n++; aplicarDano(estado, m, Math.round(t.dano * 1.3), eventos, { explosao: true }); addBrasas(estado, m, 1, eventos, ator, h); } }
        const c = estado.chao[chave(m.x, m.y)]; if (c && c.chamas && m.vida > 0) fixo(estado, ator, m, h.polvora.fogo, h, eventos, { fogo: true });
      }
      if (h.polvora) for (const c of Object.values(estado.chao)) { delete c.armadilha; delete c.mina; delete c.chamas; }
      if (h.escudo) { ator.escudo += Math.round(sortear(rnd, h.escudo) * ef * forca(ator, h) * (ator.atrib.multEscudo || 1)); eventos.push({ tipo: 'escudo', alvo: atorId, valor: ator.escudo }); }
      const curado = h.curaAliado ? maisFerido([ator, ...colegas(estado, ator, h.curaAliado)]) : ator; // quem recebe, antes de a cura mudar a conta
      if (h.cura) curaHabilidade(estado, ator, sortear(rnd, h.cura) * forca(ator, h) * (pas(ator, 'arquimago') ? 1.15 : 1), eventos, h);
      if (h.buffCurado) for (const b in h.buffCurado) (curado.buffs ||= {})[b] = h.buffCurado[b];
      if (h.escudoAliado) { const f = maisFerido(colegas(estado, ator, h.escudoAliado)); if (f) { f.escudo += ator.escudo; limparEfeitosRuins(f, eventos); } }
      if (h.regen && h.grupo) for (const a of colegas(estado, ator, h.grupo)) a.regen.push({ valor: Math.max(1, Math.round(h.regen.valor * escalaCura(ator, h))), turnos: h.regen.turnos });
      if (h.pacto) ator.pacto = h.pacto;
      if (h.reflexo) ator.reflexo = h.reflexo;
      if (h.gelarAtacante) ator.gelarAtacante = h.gelarAtacante;
      const regCfg = h.regen || (h.regeneracao && { valor: h.regeneracao.cura || h.regeneracao.valor || 6, turnos: h.regeneracao.turnos || 2 });
      if (regCfg) { ator.regen.push({ valor: Math.max(1, Math.round(regCfg.valor * escalaCura(ator, h))), turnos: regCfg.turnos }); eventos.push({ tipo: 'status', alvo: atorId, texto: 'Regenerando' }); }
      if (h.copias) { ator.copias += h.copias; eventos.push({ tipo: 'status', alvo: atorId, texto: `${ator.copias} cópia(s)` }); }
      if (h.tiroDuplo) ator.tiroDuplo = h.tiroDuplo;
      if (h.reerguer) { ator.reerguer = { ...h.reerguer }; eventos.push({ tipo: 'status', alvo: atorId, texto: 'Pronto para reerguer' }); }
      if (h.proximoBonus) ator.proximoBonus = h.proximoBonus;
      if (h.purificar) limparEfeitosRuins(ator, eventos);
      if (h.purificarGrupo) for (const a of colegas(estado, ator, h.purificarGrupo)) limparEfeitosRuins(a, eventos);
      const dChama = Math.max(4, Math.round(4 * escalaDoT(ator, h)));
      if (h.chamasVolta) { for (const c of vizinhas8(ator)) porNoChao(estado, c.x, c.y, 'chamas', { turnos: h.chamasVolta, dano: dChama }); eventos.push({ tipo: 'chao' }); }
    } else if (h.alvo === 'casa') {
      if (h.planta) {
        const { mina, ...pl } = h.planta, ativas = Object.entries(estado.chao).filter(([, c]) => (c.armadilha || c.mina) && (c.armadilha || c.mina).lado === ator.lado);
        if (ativas.length >= MAX_ARMADILHAS) { delete ativas[0][1].armadilha; delete ativas[0][1].mina; }
        porNoChao(estado, alvoPos.x, alvoPos.y, mina ? 'mina' : 'armadilha', { ...pl, dano: Math.round(pl.dano * escalaDoT(ator, h) * (pas(ator, 'cacador') ? 1.2 : 1)), turnos: 4, lado: ator.lado });
      } else if (h.fonte) {
        const cf = Math.round(h.fonte.cura * escalaCura(ator, h));
        for (const c of hexRaio(alvoPos, 2)) porNoChao(estado, c.x, c.y, 'fonte', { turnos: h.fonte.turnos, cura: cf });
        for (const a of vivos(estado)) if (a.lado === ator.lado && dist(a, alvoPos) <= 2) curar(a, cf, eventos, estado);
      } else if (h.muro) {
        const alvoM = monstrosVivos(estado).sort((a, b) => dist(a, alvoPos) - dist(b, alvoPos))[0], lados = hexVizinhos(alvoPos).filter((c) => livre(estado, c.x, c.y)).sort((a, b) => Math.abs(dist(a, alvoM) - dist(alvoPos, alvoM)) - Math.abs(dist(b, alvoM) - dist(alvoPos, alvoM))).slice(0, 2);
        for (const c of [alvoPos, ...lados]) porNoChao(estado, c.x, c.y, 'muro', { turnos: h.muro });
      } else if (h.estandarte) {
        porNoChao(estado, alvoPos.x, alvoPos.y, 'estandarte', { turnos: h.estandarte, lado: ator.lado, cura: Math.max(5, Math.round(5 * escalaCura(ator, h))) });
        eventos.push({ tipo: 'chao' });
      } else if (h.invocar) {
        // Invoca Totem/Sentinela na casa livre (máx 2 invocações simultâneas)
        const invs = [];
        for (const [ck, cv] of Object.entries(estado.chao)) {
          if (cv.invocacao && cv.invocacao.lado === ator.lado) invs.push({ k: ck, ord: cv.invocacao.ord || 0 });
        }
        invs.sort((a, b) => a.ord - b.ord);
        while (invs.length >= 3) {
          const velha = invs.shift();
          if (estado.chao[velha.k]) {
            delete estado.chao[velha.k].invocacao;
            if (!Object.keys(estado.chao[velha.k]).length) delete estado.chao[velha.k];
          }
        }
        estado._ordInv = (estado._ordInv || 0) + 1;
        const durExtra = pas(ator, 'arquimago') ? 1 : 0;
        const multInv = (pas(ator, 'invocador') ? 1.25 : 1) * (ator.atrib?.multDano || 1) * forca(ator, h);
        const d0 = Math.round(h.invocar.dano[0] * multInv);
        const d1 = Math.round(h.invocar.dano[1] * multInv);
        const qInv = h.invocar.queimadura ? { dano: Math.max(1, Math.round(h.invocar.queimadura.dano * escalaDoT(ator, h) * (pas(ator, 'invocador') ? 1.25 : 1))), turnos: h.invocar.queimadura.turnos, fonte: ator.id } : null;
        porNoChao(estado, alvoPos.x, alvoPos.y, 'invocacao', {
          nome: h.invocar.nome, dano: [d0, d1], alcance: h.invocar.alcance || 4,
          turnos: (h.invocar.turnos || 3) + durExtra, cor: h.invocar.cor || 'anil',
          queimadura: qInv, brasas: h.invocar.brasas, veneno: h.invocar.veneno, unica: h.invocar.unica, todos: h.invocar.todos, respingo: h.invocar.respingo, hc: { cor: h.cor, cor2: h.cor2 }, lado: ator.lado, ord: estado._ordInv, dono: quem(ator),
        });
        eventos.push({ tipo: 'chao' });
        eventos.push({ tipo: 'status', alvo: atorId, texto: `✦ ${h.invocar.nome}` });
      } else {
        const origem = { x: ator.x, y: ator.y };
        const passos = h.caminhoMax ? caminho(estado, ator, alvoPos) : [alvoPos];
        if (h.rastroGelo) for (const c of [origem, ...passos.slice(0, -1)]) porNoChao(estado, c.x, c.y, 'gelo', { turnos: h.rastroGelo, lado: ator.lado });
        if (h.bonusNoGelo && (estado.chao[chave(alvoPos.x, alvoPos.y)] || {}).gelo) ator.proximoBonus = h.bonusNoGelo;
        ator.x = alvoPos.x; ator.y = alvoPos.y;
        eventos.push({ tipo: h.teleporte ? 'teleporte' : (h.caminhoMax ? 'mover' : 'salto'), ator: atorId, passos });
        if (h.teleporte) ator.teleportou = true;
        if (h.chamasPartida) porNoChao(estado, origem.x, origem.y, 'chamas', { turnos: h.chamasPartida, dano: Math.max(4, Math.round(4 * escalaDoT(ator, h))) });
        if (h.geloPartida) porNoChao(estado, origem.x, origem.y, 'gelo', { turnos: h.geloPartida, lado: ator.lado });
        if (h.mina || h.armadilha) {
          // Limite de armadilhas/minas ativas na arena por lado (substitui a mais antiga se passar de MAX_ARMADILHAS)
          const ativas = [];
          for (const [ck, cv] of Object.entries(estado.chao)) {
            if (cv.armadilha && cv.armadilha.lado === ator.lado) ativas.push({ k: ck, t: 'armadilha', ord: cv.armadilha.ord || 0 });
            if (cv.mina && cv.mina.lado === ator.lado) ativas.push({ k: ck, t: 'mina', ord: cv.mina.ord || 0 });
          }
          ativas.sort((a, b) => a.ord - b.ord);
          while (ativas.length >= MAX_ARMADILHAS) {
            const velha = ativas.shift();
            if (estado.chao[velha.k]) {
              delete estado.chao[velha.k][velha.t];
              if (!Object.keys(estado.chao[velha.k]).length) delete estado.chao[velha.k];
            }
          }
          estado._ordTrap = (estado._ordTrap || 0) + 1;
          const multTrap = escalaDoT(ator, h) * (pas(ator, 'cacador') ? 1.2 : 1);
          if (h.mina) porNoChao(estado, origem.x, origem.y, 'mina', { dano: Math.max(1, Math.round(h.mina.dano * multTrap)), turnos: h.mina.turnos || 4, lado: ator.lado, ord: estado._ordTrap });
          if (h.armadilha) porNoChao(estado, origem.x, origem.y, 'armadilha', { ...h.armadilha, dano: Math.max(1, Math.round(h.armadilha.dano * multTrap)), turnos: h.armadilha.turnos || 4, lado: ator.lado, ord: estado._ordTrap });
        }
        if (h.chamasPartida || h.geloPartida || h.mina || h.armadilha) eventos.push({ tipo: 'chao' });
        pisar(estado, ator, eventos);
      }
      if (h.copias) { ator.copias += h.copias; eventos.push({ tipo: 'status', alvo: atorId, texto: `${ator.copias} cópia(s)` }); }
      if (h.proximoBonus) ator.proximoBonus = h.proximoBonus;
      if (h.proximoVeneno) ator.proximoVeneno = h.proximoVeneno;
      if (h.escudoSi) { ator.escudo += Math.round(h.escudoSi * (ator.lado === 'jogador' ? ef * forca(ator, h) * (ator.atrib.multEscudo || 1) : 1)); eventos.push({ tipo: 'escudo', alvo: atorId, valor: ator.escudo }); }
      if (h.curaSi) curar(ator, Math.round(h.curaSi * escalaCura(ator, h)), eventos, estado);
    } else if (h.alvo === 'area') {
      const r = h.raioArea || 1;
      let atingidos = 0;
      for (const alvo of vivos(estado)) {
        if (alvo.lado === ator.lado || cheb(alvo, ator) > r) continue;
        atingidos++;
        if (temDano) causarDano(estado, ator, alvo, h.dano, rnd, eventos, opcGolpe);
        if (h.porEscudoArea && alvo.vida > 0) aplicarDano(estado, alvo, Math.round(ator.escudo * h.porEscudoArea), eventos, {});
        efeitosNoAlvo(estado, ator, alvo, h, eventos, ef);
        if (h.empurrar && alvo.vida > 0) empurrar(estado, ator, alvo, h.empurrar, eventos, h);
      }
      if (h.chao) chaoEm(hexRaio(ator, r).filter((c) => c.x !== ator.x || c.y !== ator.y), h.chao);
      if (h.curaSi) curaHabilidade(estado, ator, h.curaSi * forca(ator, h), eventos, h);
      if (h.curaPorAlvo && atingidos) curar(ator, Math.round(h.curaPorAlvo * atingidos * escalaCura(ator, h)), eventos, estado);
      if (h.invisivel) { ator.invisivel = true; eventos.push({ tipo: 'status', alvo: atorId, texto: 'Nas sombras' }); }
      if (h.bosque) { for (const c of [{ x: ator.x, y: ator.y }, ...vizinhas8(ator)]) porNoChao(estado, c.x, c.y, 'bosque', { turnos: h.bosque, lado: ator.lado, cura: Math.max(5, Math.round(5 * escalaCura(ator, h))), fonte: atorId }); eventos.push({ tipo: 'chao' }); }
      if (h.alagar) { for (const c of vizinhas8(ator)) if (livre(estado, c.x, c.y)) porNoChao(estado, c.x, c.y, 'agua', { turnos: h.alagar }); eventos.push({ tipo: 'chao' }); }
      if (h.escudoSi) { ator.escudo += Math.round(h.escudoSi * (ator.lado === 'jogador' ? ef * forca(ator, h) * (ator.atrib.multEscudo || 1) : 1)); eventos.push({ tipo: 'escudo', alvo: atorId, valor: ator.escudo }); }
    } else if (h.alvo === 'zona') {
      const casas = [{ x: alvoPos.x, y: alvoPos.y }, ...vizinhas8(alvoPos)];
      if (h.isca) for (const m of monstrosVivos(estado)) if (dist(m, alvoPos) <= h.isca && dist(m, alvoPos) > 1 && !MONSTROS[m.tipo].imunePreso) moverPor(estado, m, dirDe(m, alvoPos), dist(m, alvoPos) - 1, eventos, 'empurrao');
      if (h.chao) chaoEm(casas, h.chao);
      if (h.curaSi) curaHabilidade(estado, ator, h.curaSi * forca(ator, h), eventos, h);
      if (h.campo) { let n = h.campo.n; for (const c of casas) if (n && livre(estado, c.x, c.y)) { n--; porNoChao(estado, c.x, c.y, n % 2 ? 'armadilha' : 'mina', { dano: Math.round(h.campo.dano * escalaDoT(ator, h) * 1.1), ...(n % 2 ? { frio: 2 } : { brasas: 2 }), turnos: 4, lado: ator.lado }); } }
      if (h.cataclismo) { const iv = invocs(estado); opcGolpe.mult = 1 + h.cataclismo * iv.length; for (const [k] of iv) delete estado.chao[k].invocacao; }
      for (const alvo of vivos(estado)) {
        if (alvo.lado === ator.lado || !casas.some((c) => c.x === alvo.x && c.y === alvo.y)) continue;
        if (temDano) causarDano(estado, ator, alvo, h.dano, rnd, eventos, opcGolpe);
        efeitosNoAlvo(estado, ator, alvo, h, eventos, ef);
      }
      const dChamaZ = Math.max(4, Math.round(4 * escalaDoT(ator, h)));
      const dEspZ = Math.max(5, Math.round(5 * escalaDoT(ator, h)));
      for (const c of casas) {
        if (h.chamasZona) porNoChao(estado, c.x, c.y, 'chamas', { turnos: h.chamasZona, dano: dChamaZ });
        if (h.espinheiro) porNoChao(estado, c.x, c.y, 'espinho', { turnos: h.espinheiro, lado: ator.lado, dano: dEspZ });
      }
      eventos.push({ tipo: 'chao' });
    } else {
      const alvo = atorEm(estado, alvoPos.x, alvoPos.y);
      if (!alvo) return { erro: 'Alvo inválido.' };
      if (h.teleAdj) {
        const origemT = { x: ator.x, y: ator.y };
        const destino = casaAoLado(estado, ator, alvo, h.teleAdj === 'costas');
        if (!destino) return { erro: 'Sem espaço ao lado do alvo.' };
        ator.x = destino.x; ator.y = destino.y; ator.teleportou = true;
        eventos.push({ tipo: 'teleporte', ator: atorId, passos: [destino] });
        if (h.chamasPartida) { porNoChao(estado, origemT.x, origemT.y, 'chamas', { turnos: h.chamasPartida, dano: Math.max(4, Math.round(4 * escalaDoT(ator, h))) }); eventos.push({ tipo: 'chao' }); }
        if (h.geloPartida) { porNoChao(estado, origemT.x, origemT.y, 'gelo', { turnos: h.geloPartida, lado: ator.lado }); eventos.push({ tipo: 'chao' }); }
        if (h.proximoBonus) ator.proximoBonus = h.proximoBonus;
        if (h.proximoVeneno) ator.proximoVeneno = h.proximoVeneno;
        if (h.escudoSi) { ator.escudo += Math.round(h.escudoSi * (ator.lado === 'jogador' ? ef * forca(ator, h) * (ator.atrib.multEscudo || 1) : 1)); eventos.push({ tipo: 'escudo', alvo: atorId, valor: ator.escudo }); }
        pisar(estado, ator, eventos);
      }
      if (h.avancar) {
        // Para na casa vizinha ao alvo, vindo pela linha
        const parada = hexPasso(alvo, dirDe(alvo, ator));
        if ((parada.x !== ator.x || parada.y !== ator.y) && livre(estado, parada.x, parada.y, ator.id)) {
          if (h.chamasRastro) for (const c of [{ x: ator.x, y: ator.y }, ...hexLinha(ator, parada)]) porNoChao(estado, c.x, c.y, 'chamas', { turnos: h.chamasRastro, dano: Math.max(4, Math.round(4 * escalaDoT(ator, h))) });
          ator.x = parada.x; ator.y = parada.y;
          eventos.push({ tipo: 'salto', ator: atorId, passos: [parada] });
          if (h.chamasRastro) eventos.push({ tipo: 'chao' });
          pisar(estado, ator, eventos);
        }
      }
      const sangravaAntes = !!alvo.sangramento;
      let dano = 0;
      const antes0 = { selado: !!alvo.marca, brasas: alvo.brasas, veneno: alvo.veneno, congelado: alvo.congelado || alvo.meiaForca, frio: alvo.frio, ferido: ator.vida < ator.vidaMax * (h.dobraFerido || 0), costas: nasCostas(ator, alvo) || ator.teleportou };
      let hx = h, mx = 1;
      if (h.seSelado && antes0.selado) hx = { ...hx, ...h.seSelado };
      if (h.estilhaco && antes0.congelado) { mx *= h.estilhaco; alvo.congelado = false; alvo.meiaForca = false; }
      if (h.cerco) mx *= 1 + h.cerco * (1 - ator.vida / ator.vidaMax);
      if (h.sentenca && antes0.selado && chefao(alvo) && alvo.vida < alvo.vidaMax * h.sentenca) mx *= 1.5;
      if (h.ceifa && h.ceifa.selado && antes0.selado) mx *= h.ceifa.selado;
      if (h.quebra && h.quebra.porEscudo && antes0.selado) fixo0(Math.round(ator.escudo * h.quebra.porEscudo));
      function fixo0(v) { if (v > 0) aplicarDano(estado, alvo, v, eventos, {}); }
      const fila = [alvo];
      let segundo = null;
      if (h.linhaToda) { const dr = dirDe(ator, alvo); for (const m of monstrosVivos(estado)) if (m !== alvo && dist(m, ator) <= h.alcance[1] && hexEmLinha(ator, m) === hexEmLinha(ator, alvo)) fila.push(m); }
      if (h.dois) { const o = monstrosVivos(estado).filter((m) => m !== alvo && dist(m, ator) <= h.alcance[1] + 1)[0]; if (o) { causarDano(estado, ator, o, h.dano, rnd, eventos, opcGolpe); efeitosNoAlvo(estado, ator, o, { ...h, marcar: false }, eventos, ef); segundo = o; } else mx *= 1 + h.dois * 0.5; }
      for (const m of fila.slice(1)) { causarDano(estado, ator, m, h.dano, rnd, eventos, opcGolpe); efeitosNoAlvo(estado, ator, m, h, eventos, ef); if (h.puxar && m.vida > 0) puxar(estado, ator, m, h.puxar, eventos); }
      for (let g = 0; temDano && g < (h.golpes || 1) && alvo.vida > 0; g++) { dano += causarDano(estado, ator, alvo, h.dano, rnd, eventos, { ...opcGolpe, h: hx, mult: mx }); if (h.golpes && g && h.brasas && alvo.vida > 0) addBrasas(estado, alvo, h.brasas, eventos, ator, h); }
      // tiros extras: cópia que atira junto e Legião
      if (temDano && opcGolpe.distancia && alvo.vida > 0 && ((h.tiroDuploCopia && ator.copias > 0) || ator.tiroDuplo > 0)) {
        eventos.push({ tipo: 'status', alvo: atorId, texto: 'Tiro duplo' });
        causarDano(estado, ator, alvo, h.dano, rnd, eventos, { ...opcGolpe, mult: 0.5 });
      }
      if (h.respingo) for (const outro of vivos(estado)) if (outro.lado !== ator.lado && outro.id !== alvo.id && cheb(outro, alvo) === 1) causarDano(estado, ator, outro, h.respingo, rnd, eventos, opcGolpe);
      if (h.curaPct && dano > 0) curar(ator, Math.round(dano * h.curaPct * (h.sangria && antes0.brasas ? h.sangria : 1)), eventos, estado);
      if (h.curaVoto && dano > 0 && pas(ator, 'baluarte')) { const f = maisFerido(colegas(estado, ator, 3)); if (f) escudoDaCura(ator, f, curar(f, Math.round(dano * h.curaVoto), eventos, estado), eventos); } // voto do Templário
      efeitosNoAlvo(estado, ator, alvo, hx, eventos, ef);
      if (segundo?.vida > 0) selar(estado, ator, segundo, eventos, true); // depois do primeiro, que apaga os selos antigos
      if (alvo.vida > 0) {
        if (h.quebra && antes0.selado) { alvo.marca = null; if (h.quebra.escudo) ator.escudo += Math.round(h.quebra.escudo * forca(ator, h) * (ator.atrib.multEscudo || 1)); }
        if (h.termica) { if (antes0.frio || antes0.congelado) addBrasas(estado, alvo, 2, eventos, ator, h); else if (antes0.brasas) esfriar(estado, ator, alvo, 2, eventos, h); else addBrasas(estado, alvo, 1, eventos, ator, h); }
        if (h.traicoeira) { if (antes0.selado) addVeneno(alvo, h.traicoeira, eventos, ator, h); else selar(estado, ator, alvo, eventos); }
        if (h.dobraCostas && antes0.costas) addVeneno(alvo, Math.max(1, alvo.veneno), eventos, ator, h);
        if (h.dobraFerido && antes0.ferido) { addBrasas(estado, alvo, h.brasas, eventos, ator, h); addVeneno(alvo, h.veneno, eventos, ator, h); }
        if (h.geleiraSeFrio) { if (antes0.frio) congelar(estado, ator, alvo, eventos, h); else esfriar(estado, ator, alvo, 1, eventos, h); }
        if (h.sentenca && antes0.selado && !chefao(alvo) && alvo.vida < alvo.vidaMax * h.sentenca) aplicarDano(estado, alvo, alvo.vida, eventos, {});
        if (h.gastaBrasas && antes0.brasas >= h.gastaBrasas) { alvo.brasas = Math.max(0, alvo.brasas - h.gastaBrasas); alvo.corrosao = { pilhas: 2, turnos: 3 }; }
        if (h.ruina && alvo.veneno) alvo.corrosao = { pilhas: Math.min(3, Math.ceil(alvo.veneno / h.ruina)), turnos: 3 };
        if (h.anuncio) { alvo.anuncio = estado.turno + h.anuncio; alvo.anuncioDe = quem(ator); }
        if (h.banir) { if (chefao(alvo)) alvo.meiaForca = true; else { alvo.congelado = true; alvo.banido = true; } }
        if (h.provocar) { alvo.fraco = estado.turno; ator.provocou = estado.turno; }
        if (h.aviso && antes0.selado) { alvo.aviso = Math.round(h.aviso * escalaDoT(ator, h)); assinar(alvo, 'atraso', ator); }
        if (h.sangueRuim) { const br = (ator.queimadura ? 2 : 0) + (ator.brasas || 0); if (ator.veneno) addVeneno(alvo, ator.veneno, eventos, ator, h); if (br) addBrasas(estado, alvo, br, eventos, ator, h); if (ator.lentidao || ator.lentoPX || ator.frio) esfriar(estado, ator, alvo, 1, eventos, h); if (ator.sangramento || ator.corrosao) alvo.corrosao = { pilhas: 1, turnos: 2 }; limparEfeitosRuins(ator, eventos); }
        if (h.cerco && alvo.veneno) { const n = alvo.veneno; alvo.veneno = 0; addBrasas(estado, alvo, n, eventos, ator, h); }
        if (h.enxame) for (const v of monstrosVivos(estado)) if (v !== alvo && dist(v, alvo) <= 2) { v.veneno = Math.max(v.veneno, alvo.veneno); v.venenoDano = Math.max(v.venenoDano || 0, alvo.venenoDano); }
      }
      if (h.sede && antes0.veneno) curar(ator, Math.round(ator.vidaMax * h.sede * antes0.veneno), eventos, estado);
      if (h.juizo && antes0.brasas) { alvo.brasas = 0; if (alvo.vida > 0) fixo(estado, ator, alvo, h.juizo.porBrasa * antes0.brasas * (antes0.selado ? 1 : 0.5), h, eventos, { explosao: true }); curar(ator, Math.round(ator.vidaMax * h.juizo.cura * antes0.brasas), eventos, estado); if (antes0.selado && pas(ator, 'mestreLaminas')) curar(ator, Math.round(ator.vidaMax * 0.02), eventos, estado); }
      if (h.ceifa && alvo.vida > 0 && antes0.veneno) { alvo.veneno = 0; aplicarDano(estado, alvo, Math.round(h.ceifa.porDose / DOSE * (alvo.venenoDano || 1) * antes0.veneno * (h.ceifa.congelado && antes0.congelado ? h.ceifa.congelado : 1)), eventos, { veneno: true }); }
      if (h.energiaSeMatar && alvo.vida <= 0) ator.energia += h.energiaSeMatar;
      if (h.chaoAlvo) for (const t in h.chaoAlvo) porNoChao(estado, alvo.x, alvo.y, t, { turnos: h.chaoAlvo[t] });
      if (h.chaoVolta) volta(alvo, h.chaoVolta);
      if (h.estilhaco && antes0.congelado) for (const v of monstrosVivos(estado)) if (v !== alvo && dist(v, alvo) === 1) aplicarDano(estado, v, Math.round(dano * 0.5), eventos, {});
      if (h.banquete && alvo.vida > 0 && alvo.sangramento) {
        const s = alvo.sangramento, resto = Math.round(s.dano * s.pilhas * s.turnos * 1.5);
        alvo.sangramento = null;
        aplicarDano(estado, alvo, resto, eventos, { sangue: true });
        curar(ator, Math.round(resto / 2), eventos, estado);
      }
      if (h.executar && alvo.vida > 0 && alvo.vida < alvo.vidaMax * h.executar) {
        eventos.push({ tipo: 'status', alvo: alvo.id, texto: 'Sentença cumprida' });
        aplicarDano(estado, alvo, alvo.vida, eventos, {});
      }
      if (h.curaSeSangra && sangravaAntes) curar(ator, Math.round(h.curaSeSangra * escalaCura(ator, h)), eventos, estado);
      if (h.curaSeMatar && alvo.vida <= 0) curar(ator, Math.round(ator.vidaMax * h.curaSeMatar), eventos, estado);
      if (h.chamasAlvo) {
        const r = h.chamasAlvo.raio || 0;
        const dChamaA = Math.max(4, Math.round(4 * escalaDoT(ator, h)));
        for (const c of hexRaio(alvo, r)) {
          if (h.chamasAlvo.semCentro && c.x === alvo.x && c.y === alvo.y) continue;
          porNoChao(estado, c.x, c.y, 'chamas', { turnos: h.chamasAlvo.turnos, dano: dChamaA });
        }
        eventos.push({ tipo: 'chao' });
      }
      if (h.ganharEnergia) { ator.energia += h.ganharEnergia; eventos.push({ tipo: 'status', alvo: atorId, texto: `+${h.ganharEnergia} energia` }); }
      if (h.rouboTemp) ator.rouboTemp = { pct: h.rouboTemp, turnos: 2 };
      if (alvo.vida > 0) {
        if (h.puxar) { puxar(estado, ator, alvo, h.puxar, eventos); if(veste(ator,22)) ator.puxadoPX=alvo.id; }
        if (h.empurrar) {
          const antes = { x: alvo.x, y: alvo.y };
          empurrar(estado, ator, alvo, h.empurrar, eventos, h);
          if (h.seguir && (alvo.x !== antes.x || alvo.y !== antes.y) && livre(estado, antes.x, antes.y, ator.id)) {
            ator.x = antes.x; ator.y = antes.y; eventos.push({ tipo: 'mover', ator: atorId, passos: [antes] });
            pisar(estado, ator, eventos);
          }
        }
        if (h.trocar && !firme(alvo, eventos)) {
          const a = { x: ator.x, y: ator.y };
          ator.x = alvo.x; ator.y = alvo.y; alvo.x = a.x; alvo.y = a.y;
          eventos.push({ tipo: 'troca', a: atorId, b: alvo.id });
          pisar(estado, ator, eventos);
          pisar(estado, alvo, eventos);
        }
      }
      if (h.escudoSi) { ator.escudo += Math.round(h.escudoSi * (ator.lado === 'jogador' ? ef * forca(ator, h) * (ator.atrib.multEscudo || 1) : 1)); eventos.push({ tipo: 'escudo', alvo: atorId, valor: ator.escudo }); }
      if (h.curaSi) curar(ator, Math.round(h.curaSi * escalaCura(ator, h)), eventos, estado);
      if (h.curaSi && h.curaFerido) { const f = maisFerido(colegas(estado, ator, h.curaFerido)); if (f) curar(f, Math.round(h.curaSi * escalaCura(ator, h)), eventos, estado); }
      if (h.purificar) limparEfeitosRuins(ator, eventos);
      if (h.proximoBonus) ator.proximoBonus = h.proximoBonus;
    }
    if (h.autoDano) aplicarDano(estado, ator, h.autoDano, eventos, { custo: true });
    // Combo Prismático & Ressonância Elemental (ao usar habilidades ofensivas do jogador)
    if (ator.lado === 'jogador') {
      if (estado.stats) estado.stats.habilidades += 1;
      if (temDano) {
        ator.atacouTurno = true;
        const corHab = h.cor && h.cor !== 'neutra' ? h.cor + (h.cor2 || '') : null;
        if (corHab && ator.ultimaCor && ator.ultimaCor !== corHab && !ator.ressonanciaTurno) {
          ator.ressonanciaTurno = true;
          ator.combo = Math.min(5, (ator.combo || 0) + 2);
          ator.energia += 1;
          if (estado.stats) estado.stats.ressonancias += 1;
          eventos.push({ tipo: 'ressonancia', alvo: atorId, cor: corHab, texto: '✦ Ressonância Prismática! +1 EN' });
        } else {
          ator.combo = Math.min(5, (ator.combo || 0) + 1);
        }
        if (corHab) ator.ultimaCor = corHab;
        if (estado.stats && ator.combo > estado.stats.comboMax) estado.stats.comboMax = ator.combo;
      }
    }
    verificarFim(estado);
    return { eventos };
  }

  function limparEfeitosRuins(ator, eventos) {
    Object.assign(ator, { lentidao: 0, sangramento: null, queimadura: null, veneno: 0, venenoDano: 0, corrosao: null, enraizado: 0, preso: false, selado: 0, confuso: 0, cego: 0, cegoAgora: 0, brasas: 0, brasaDano: 0, frio: 0, marca: null });
    eventos.push({ tipo: 'status', alvo: ator.id, texto: 'Purificado' });
  }

  // Passa a vez. No começo do turno de cada um: efeitos acabam, venenos e fogo ferem, regeneração cura.
  function passarTurno(estado, parcial=false) {
    if (estado.fim) return { eventos: [] };
    const anterior = estado.atores[estado.vez];
    if (anterior && anterior.lado === 'jogador' && !anterior.atacouTurno && anterior.combo > 0) {
      anterior.combo = Math.max(0, anterior.combo - 1);
      if (anterior.combo === 0) anterior.ultimaCor = null;
    }
    const proximo = estado.vez === 'jogador' ? 'monstro' : 'jogador';
    const eventos = [];
    if(proximo==='monstro' && anterior?.vida>0) {
      const a=anterior, parado=!a.passosTurno && !a.teleportou;
      if(veste(a,0) && parado) curar(a,Math.round(a.vidaMax*0.03),eventos,estado);
      if(veste(a,5) && estado.turno%3===0) for(const m of monstrosVivos(estado)) if(dist(a,m)===1) addBrasas(estado,m,2,eventos,a);
      if(veste(a,13)) {
        const aliado=vivos(estado).find(o=>o.lado===a.lado && dist(a,o)===1);
        const perto=Object.entries(estado.chao).some(([k,c])=>{
          const [x,y]=k.split(',').map(Number);
          return c.invocacao?.lado===a.lado && dist(a,{x,y})===1;
        });
        if(aliado || perto) curar(a,Math.round(a.vidaMax*0.03),eventos,estado);
        if(aliado) curar(aliado,Math.round(aliado.vidaMax*0.03),eventos,estado);
      }
      a.imovelPX=veste(a,19) && parado;
    }
    if(parcial) { verificarFim(estado); return {eventos}; }
    // Fim do turno do jogador: Totens e Sentinelas invocados disparam no inimigo mais próximo!
    if (proximo === 'monstro') {
      const vivos = monstrosVivos(estado);
      if (vivos.length) {
        for (const [k, c] of Object.entries(estado.chao)) {
          if (!c.invocacao || c.invocacao.lado !== 'jogador') continue;
          const [ix, iy] = k.split(',').map(Number);
          const alvoM = vivos.filter((m) => m.vida > 0 && dist({ x: ix, y: iy }, m) <= c.invocacao.alcance)
            .sort((a, b) => dist({ x: ix, y: iy }, a) - dist({ x: ix, y: iy }, b))[0];
          if (alvoM) {
            const danoInv = Math.round((c.invocacao.dano[0] + c.invocacao.dano[1]) / 2);
            eventos.push({ tipo: 'tiroInvocacao', de: { x: ix, y: iy }, alvo: alvoM.id, cor: c.invocacao.cor });
            const inv = c.invocacao, jg = donoDa(estado, inv), ali = buff(jg, 'alimentar') ? 1.8 : 1;
            const lst = inv.todos ? vivos.filter((m) => m.vida > 0 && dist({ x: ix, y: iy }, m) <= inv.alcance) : [alvoM, ...(inv.respingo ? vivos.filter((m) => m.vida > 0 && m !== alvoM && dist(m, alvoM) === 1) : [])];
            for (const m of lst) { aplicarDano(estado, m, Math.round(danoInv * ali * (1 + (m.marca ? SELO : 0)) * fatorElemental(jg, m, inv.hc).mult * (m === alvoM || inv.todos ? 1 : 0.6)), eventos, { por: quem(jg) }); if (m.vida > 0) { if (inv.brasas) addBrasas(estado, m, inv.brasas, eventos, jg, inv.hc); if (inv.veneno) addVeneno(m, inv.veneno, eventos, jg, inv.hc); } }
            if (inv.unica) inv.turnos = 0;
            if (alvoM.vida > 0 && c.invocacao.queimadura) {
              alvoM.queimadura = { ...c.invocacao.queimadura }; assinar(alvoM, 'fogo', jg);
            }
          }
        }
        if (estado.fim) return { eventos };
        for (const a of Object.values(estado.atores)) if (ehJog(a) && a.buffs) delete a.buffs.alimentar;
        for (const [k, c] of Object.entries(estado.chao)) if (c.invocacao && c.invocacao.turnos <= 0) { delete c.invocacao; if (!Object.keys(c).length) delete estado.chao[k]; }
      }
    }
    if (proximo === 'jogador') for (const m of monstrosVivos(estado)) { m.frio = Math.max(0, (m.frio || 0) - 1); m.meiaForca = false; m.banido = false; m.aviso = 0; }
    estado.vez = proximo;
    eventos.push({ tipo: 'turno', vez: proximo });
    if (proximo === 'jogador') {
      estado.turno += 1;
      // efeitos de chão contam por rodada
      for (const [k, c] of Object.entries(estado.chao)) {
        if (c.invocacao && c.invocacao.turnos === 1 && buff(donoDa(estado, c.invocacao), 'fenix')) { const jg = donoDa(estado, c.invocacao); delete jg.buffs.fenix; c.invocacao.turnos = 3; for (const m of monstrosVivos(estado)) if (dist(m, casaDe(k)) <= 3) { fixo(estado, jg, m, 14, { cor: 'rubro' }, eventos, { explosao: true, por: quem(jg) }); addBrasas(estado, m, 1, eventos, jg, { cor: 'rubro' }); } }
        for (const tipo of ['nevoa', 'nuvem', 'poca', 'muro', 'fonte', 'santuario', 'fogoFatuo', 'chamas', 'gelo', 'espinho', 'bosque', 'agua', 'estandarte', 'armadilha', 'mina', 'invocacao']) {
          if (c[tipo] && typeof c[tipo].turnos === 'number' && --c[tipo].turnos <= 0) delete c[tipo];
        }
        if (!Object.keys(c).length) delete estado.chao[k];
      }
      eventos.push({ tipo: 'chao' });
    }
    const alvosTurno = proximo === 'jogador' ? vivos(estado).filter(a=>a.lado==='jogador') : monstrosVivos(estado);
    for (const ator of alvosTurno) {
      if (!ator || ator.vida <= 0) continue;
      ator.escudo = 0; ator.reflexo = 0; ator.gelarAtacante = 0; ator.invisivel = false; ator.pacto = 0;
      ator.teleportou = false; ator.primeiroGolpe = true; ator.correntezaUsada = false; ator.atacou = false;
      ator.rodada=estado.turno; ator.imovelPX=false; ator.puxadoPX=null;
      if(ator.regenPX>0) { ator.regenPX--; curar(ator,Math.round(ator.vidaMax*0.05),eventos,estado); }
      ator.lentoPX=ator.lentidao>0;
    ator.passosTurno = 0; ator.defendeuTurno = false; ator.julgouJa = false; ator.guardaAtiva = false; ator.ressonanciaTurno = false; ator.atacouTurno = false;
      for (const k of Object.keys(ator.recargas)) if (--ator.recargas[k] <= 0) delete ator.recargas[k];
      ator.energia = Math.max(0, ator.energiaMax - ator.lentidao - (ator.frio || 0));
      if (ehJog(ator)) for (const b in ator.buffs) if (--ator.buffs[b] <= 0) delete ator.buffs[b];
      ator.energia+=ator.energiaPX||0; ator.energiaPX=0;
      ator.lentidao = 0;
      if (ator.congelado) { ator.energia = 0; ator.congelado = false; eventos.push({ tipo: 'status', alvo: ator.id, texto: 'Perdeu o turno' }); }
      ator.preso = ator.enraizado > 0; if (ator.enraizado > 0) ator.enraizado -= 1;
      ator.semAtaque = ator.selado > 0; if (ator.selado > 0) ator.selado -= 1;
      ator.confusoAgora = ator.confuso > 0; if (ator.confuso > 0) ator.confuso -= 1;
      ator.cegoAgora = ator.cego; ator.cego = 0;
      if (ator.tiroDuplo > 0) ator.tiroDuplo -= 1;
      if (ator.rouboTemp && --ator.rouboTemp.turnos <= 0) ator.rouboTemp = null;
      if (ator.reerguer && --ator.reerguer.turnos <= 0) ator.reerguer = null;
      if (ator.corrosao && --ator.corrosao.turnos <= 0) ator.corrosao = null;
      if (ator.lado === 'monstro' && ator.brasas > 0) {
        const q = Math.max(1, Math.round((ator.brasaDano || 6) / EXPLOSAO * BRASA_TURNO * ator.brasas)); aplicarDano(estado, ator, q, eventos, { fogo: true });
        if (ator.marca) for (const jg of vivos(estado)) if (ehJog(jg) && buff(jg, 'cinzas')) jg.escudo += q * 3;
      }
      // feridas, queimaduras e veneno
      if (ator.sangramento) {
        const s = ator.sangramento;
        aplicarDano(estado, ator, s.dano * s.pilhas, eventos, { sangue: true });
        if (--s.turnos <= 0) ator.sangramento = null;
      }
      if (ator.queimadura && ator.vida > 0) {
        aplicarDano(estado, ator, ator.queimadura.dano, eventos, { fogo: true });
        if (ator.vida > 0) addBrasas(estado, ator, 1, eventos, ator.queimadura.fonte ? estado.atores[ator.queimadura.fonte] : null);
        if (ator.queimadura && --ator.queimadura.turnos <= 0) ator.queimadura = null;
      }
      if (ator.veneno > 0 && ator.vida > 0) { aplicarDano(estado, ator, Math.round((ator.venenoDano || 2) * ator.veneno), eventos, { veneno: true }); if (ehJog(ator)) ator.veneno -= 1; if (ator.veneno <= 0) ator.venenoDano = 0; }
      if (ator.danoAtrasado && ator.vida > 0) { aplicarDano(estado, ator, ator.danoAtrasado, eventos, { atraso: true }); ator.danoAtrasado = 0; }
      if (ator.lado === 'monstro' && ator.vida > 0 && hexVizinhos(ator).some((v) => (estado.chao[chave(v.x, v.y)] || {}).muro)) esfriar(estado, estado.atores.jogador, ator, 1, eventos, { cor: 'anil' });
      // chão embaixo
      const c = estado.chao[chave(ator.x, ator.y)];
      if (c && ator.vida > 0) {
        const jg = estado.atores.jogador, inimigo = ator.lado === 'monstro';
        if (inimigo && c.nevoa) { esfriar(estado, jg, ator, 1, eventos, { cor: 'anil' }); addVeneno(ator, 1, eventos, jg, { cor: 'violeta' }); }
        if (inimigo && c.nuvem) addVeneno(ator, 1, eventos, jg, { cor: 'violeta' });
        if (inimigo && c.fogoFatuo) { aplicarDano(estado, ator, c.fogoFatuo.dano, eventos, { fogo: true }); addVeneno(ator, 1, eventos, jg, { cor: 'violeta' }); }
        if (inimigo && c.gelo) esfriar(estado, jg, ator, 1, eventos, { cor: 'anil' });
        if (!inimigo && (c.fonte || c.santuario)) curar(ator, (c.fonte || c.santuario).cura || 4, eventos, estado);
        if (c.chamas && !(inimigo === false && c.chamas.lado === 'jogador')) aplicarDano(estado, ator, c.chamas.dano || 4, eventos, { fogo: true, por: estado.donoChao?.chamas });
        if (c.espinho && c.espinho.lado !== ator.lado && ator.vida > 0) { aplicarDano(estado, ator, c.espinho.dano || 5, eventos, { espinho: true, por: estado.donoChao?.espinho }); ator.energia = Math.max(0, ator.energia - 2); }
        if (c.gelo && c.gelo.lado !== ator.lado) { ator.energia = Math.max(0, ator.energia - 1); }
        if (c.bosque && ator.vida > 0) { if (c.bosque.lado === ator.lado) curar(ator, c.bosque.cura || 5, eventos, estado); else addVeneno(ator, 2, eventos, c.bosque.fonte ? estado.atores[c.bosque.fonte] : null); }
      }
      if (ator.vida > 0 && pertoDoEstandarte(estado, ator)) {
        let curaEst = 5;
        for (const cv of Object.values(estado.chao || {})) if (cv.estandarte && cv.estandarte.lado === ator.lado) curaEst = Math.max(curaEst, cv.estandarte.cura || 5);
        curar(ator, curaEst, eventos, estado);
      }
      // regeneração
      for (const r of ator.regen) { if (ator.vida > 0) curar(ator, r.valor, eventos, estado); r.turnos -= 1; }
      ator.regen = ator.regen.filter((r) => r.turnos > 0);
      const escRegPas = ator.lado === 'jogador' ? (ator.atrib?.multCura || 1) * (1 + 0.015 * (ator.atrib?.pontosPrim || 0)) : 1;
      const regenPassiva = Math.round((3 * pas(ator, 'guardiao_verdete') + 3 * pas(ator, 'tecelao_verdete')) * escRegPas);
      if (regenPassiva && ator.vida > 0) curar(ator, regenPassiva, eventos, estado);
    }
    verificarFim(estado);
    return { eventos };
  }

  // IA: chega até poder atacar (perto ou à distância) e usa especial quando pronto.
  function energiaProximoTurno(ator) { return ator.congelado ? 0 : Math.max(0, ator.energiaMax - (ator.lentidao || 0) - (ator.frio || 0)); }
  function especialInfo(m) {
    const esp = m && MONSTROS[m.tipo] && MONSTROS[m.tipo].especial;
    if (!esp) return null;
    const rec = (m.recargas && m.recargas.especial) || 0;
    const faltam = Math.max(0, rec - 1); // no início do turno do monstro a recarga cai 1
    return { nome: esp.nome, pronto: faltam === 0, faltam, custo: esp.custo, alcance: esp.alcance };
  }
  function estimarHabilidade(estado, atorId, habId, alvoId = null) {
    const ator = estado.atores[atorId];
    const alvo = alvoId ? estado.atores[alvoId] : (atorId === 'jogador' ? (monstrosVivos(estado)[0] || estado.atores.monstro) : estado.atores.jogador);
    const h = HABILIDADES[habId];
    if (!ator || !h) return null;
    const res = {};
    const ef = ator.atrib.multEfeito || 1;
    const perto = (h.alvo === 'inimigo' && h.alcance && h.alcance[1] <= 1) || (h.alvo === 'area' && !h.raioArea) || !!h.avancar || !!h.teleAdj;
    if (h.dano && h.dano[1] > 0 && alvo) {
      const m = multDano(estado, ator, alvo, h, false);
      let red = alvo.atrib.reducao || 0;
      if (alvo.guardaAtiva) red = Math.min(0.65, red + DEFESA.reducaoProx);
      // mesma conta do golpe de verdade: costas e resistência a crítico do monstro entram na prévia
      const costas = !!(ator.lado === 'jogador' && alvo.lado === 'monstro' && perto && (nasCostas(ator, alvo) || ator.teleportou || h.teleAdj));
      const resCrit = (alvo.lado === 'monstro' && MONSTROS[alvo.tipo] && MONSTROS[alvo.tipo].resCrit) || 0;
      const base = m * (1 - red) * fatorNivel(ator, alvo) * (costas && ator.classe === 'lamina' ? 1.18 : 1), multCrit = 1.5 - Math.min(0.25, resCrit * 0.8);
      res.dano = [Math.round(h.dano[0] * base), Math.round(h.dano[1] * base)];
      res.danoCrit = [Math.round(h.dano[0] * base * multCrit), Math.round(h.dano[1] * base * multCrit)];
      // veneno com Toxina pura e o conjunto de veneno também contam no golpe de verdade
      let chance = (ator.atrib.critico || 0) + (buff(ator, 'toxina') ? 0.03 * alvo.veneno : 0) + (alvo.veneno >= 5 && veste(ator, 25) ? 0.12 : 0);
      if (pas(ator, 'lamina_violeta') && ator.primeiroGolpe) chance += 0.25 * pas(ator, 'lamina_violeta');
      if (!perto && pas(ator, 'olhoFalcao')) chance += 0.15;
      if (ator.focoCrit) chance += ator.focoCrit;
      const flanco = !!(costas || (ator.lado === 'jogador' && perto && ator.passosTurno >= 2));
      if (flanco) chance += costas && ator.classe === 'lamina' ? 0.15 : 0.12;
      res.costas = costas && ator.classe === 'lamina';
      chance = Math.max(0.05, chance - resCrit);
      if (h.critico || (h.critSeTeleportou && ator.teleportou)) chance = 1;
      res.critPct = Math.min(100, Math.round(chance * 100));
      res.cascaDura = resCrit > 0 && !h.critico;
      res.flanco = flanco;
      const el = fatorElemental(ator, alvo, h);
      res.deltaElem = Math.round(el.delta * 100);
      res.vantagem = el.delta >= 0.1 ? 'forte' : el.delta <= -0.1 ? 'fraco' : null;
      const corHab = h.cor && h.cor !== 'neutra' ? h.cor : null;
      res.ressonancia = !!(corHab && ator.ultimaCor && ator.ultimaCor !== corHab && !ator.ressonanciaTurno);
      res.comboBonus = ator.combo > 1 ? Math.min(4, ator.combo - 1) * 6 : 0;
    }
    if (h.escudo) {
      const me = ef * forca(ator, h) * (ator.atrib.multEscudo || 1);
      res.escudo = [Math.round(h.escudo[0] * me), Math.round(h.escudo[1] * me)];
    }
    if (h.cura) {
      // o Clérigo rende menos em si mesmo; no aliado mais ferido, cura por inteiro
      const emMim = !(h.curaAliado && maisFerido([ator, ...colegas(estado, ator, h.curaAliado)]) !== ator);
      const mc = forca(ator, h) * (pas(ator, 'arquimago') ? 1.15 : 1) * (ator.atrib.multCura || 1) * (emMim && pas(ator, 'clerigo') ? CURA_PROPRIA : 1);
      res.cura = [Math.round(h.cura[0] * mc), Math.round(h.cura[1] * mc)];
    }
    return res;
  }
  // Raid e chefão do mundo em grupo: quem bateu mais, do maior para o menor. Fora disso, nada.
  function rankingDano(estado, membros = {}) {
    const js = Object.values(estado.atores || {}).filter((a) => ehJog(a) && a.uid), chefe = Object.values(estado.atores || {}).find((a) => a.lado === 'monstro' && MONSTROS[a.tipo]?.raid);
    const por = estado.stats?.por || {}, total = Object.values(por).reduce((s, v) => s + v, 0);
    if (js.length < 2 || !chefe || !total) return null;
    const lista = js.map((a) => ({ id: a.uid, nome: a.nome || membros[a.uid]?.nome || 'Aliado', classe: a.classe, dano: por[a.uid] || 0, pct: Math.round((por[a.uid] || 0) / total * 100), caiu: a.vida <= 0, saiu: !!a.saiu })).sort((x, y) => y.dano - x.dano);
    return { chefe: MONSTROS[chefe.tipo].nome, total, rodadas: estado.turno || 1, lista };
  }
  function notaCombate(estado) {
    const s = estado.stats || {};
    const j = estado.atores.jogador;
    const turnos = Math.max(1, estado.turno || 1);
    const dpt = Math.round((s.danoCausado || 0) / turnos);
    const vidaPct = j ? Math.round((j.vida / Math.max(1, j.vidaMax)) * 100) : 0;
    let pontos = vidaPct * 0.6 + (s.comboMax || 0) * 6 + (s.ressonancias || 0) * 10 + (s.criticos || 0) * 4 + (s.runas || 0) * 6;
    if (turnos <= 4) pontos += 18;
    else if (turnos <= 7) pontos += 10;
    const nota = estado.fim !== 'vitoria' ? 'D' : pontos >= 85 ? 'S' : pontos >= 62 ? 'A' : pontos >= 42 ? 'B' : 'C';
    return { nota, turnos, dpt, vidaPct, ...s };
  }
  function zonaPerigo(estado, monstroId = null) {
    const res = new Set();
    const lista = monstroId ? [estado.atores[monstroId]].filter(Boolean) : monstrosVivos(estado);
    for (const m of lista) {
      const cfgM = MONSTROS[m.tipo];
      // na sua vez, preso e selado do monstro ainda são os do turno que passou: o que vale é o que ele vai ter no próximo
      const dele = estado.vez === 'monstro', preso = dele ? m.preso : m.enraizado > 0, mudo = dele ? m.semAtaque : m.selado > 0;
      if (!m || !cfgM || m.vida <= 0 || mudo) continue;
      const golpes = [cfgM.ataque];
      const infoEsp = especialInfo(m);
      const espOfensivo = cfgM.especial && ((cfgM.especial.dano && cfgM.especial.dano[1] > 0) || cfgM.especial.enraizar || cfgM.especial.congelar || cfgM.especial.chamasAlvo || cfgM.especial.puxar || cfgM.especial.empurrar);
      if (infoEsp && infoEsp.pronto && espOfensivo && !cfgM.especial.avisado) golpes.push(cfgM.especial); // o avisado só acerta as casas já marcadas
      const enProx = energiaProximoTurno(m);
      for (const g of golpes) {
        const passos = Math.max(0, enProx - g.custo);
        if (enProx < g.custo) continue;
        const origens = [{ x: m.x, y: m.y }];
        if (!preso && passos > 0) for (const k of alcancaveis(estado, { ...m, energia: passos, preso: false }).keys()) { const [x, y] = k.split(',').map(Number); origens.push({ x, y }); }
        const alcMax = Math.max(g.alcance[0], g.alcance[1] - (m.cego || 0));
        for (const o of origens) for (const c of hexRaio(o, alcMax)) {
          const k = chave(c.x, c.y);
          if (res.has(k) || !dentro(estado, c.x, c.y)) continue;
          if (dist(o, c) < g.alcance[0]) continue;
          if (g.visao && !temVisao(estado, o, c)) continue;
          res.add(k);
        }
      }
    }
    return res;
  }

  // Casas do golpe avisado. "forma" dá o jeito de escapar: sair do círculo, ficar no meio da coroa, chegar perto no vórtice...
  function casasAvisadas(estado, m, alvo, av, rnd) {
    const r = m.enfurecido && av.furia !== undefined ? av.furia : av.raio;
    const pos = (c) => ({ x: c.x + (c.y & 1) / 2, y: c.y * 0.866 });
    const eixo = (a, b) => { const A = paraAxial(a.x, a.y), B = paraAxial(b.x, b.y); return A.q === B.q || A.r === B.r || A.q + A.r === B.q + B.r; };
    const marca = new Set(), n = estado.casas.length;
    const porAlvo = ['circulo', 'coroa', 'chuva'].includes(av.forma) || (av.forma === 'estrela' && !av.noChefe);
    // nas raids, os golpes que miram gente marcam o chão embaixo do alvo e do aliado mais afastado dele
    const alvos = porAlvo && MONSTROS[m.tipo].raid ? [alvo, ...vivos(estado).filter((a) => a.lado === 'jogador' && a !== alvo).sort((a, b) => dist(b, alvo) - dist(a, alvo) || (a.id < b.id ? -1 : 1)).slice(0, 1)] : [alvo];
    for (const j of alvos) {
      // coroa: a única casa segura fica a dois passos do alvo; ele precisa correr até o meio
      const meios = av.forma === 'coroa' ? hexRaio(j, 2).filter((c) => dist(c, j) === 2 && livre(estado, c.x, c.y)) : [];
      const meio = meios.length ? meios[Math.floor(rnd() * meios.length)] : j;
      const M = pos(m), J = pos(j), L = Math.hypot(J.x - M.x, J.y - M.y) || 1, ux = (J.x - M.x) / L, uy = (J.y - M.y) / L;
      const dentroDa = (c) => {
        const C = pos(c), frente = (C.x - M.x) * ux + (C.y - M.y) * uy, lado = Math.abs((C.x - M.x) * uy - (C.y - M.y) * ux);
        switch (av.forma) {
          case 'circulo': return dist(c, j) <= r;
          case 'coroa': return dist(c, meio) >= 1 && dist(c, meio) <= r;
          case 'perto': return dist(c, m) <= r;
          case 'vortice': return dist(c, m) >= r && dist(c, m) <= r + (r > 1 ? 2 : 1);
          case 'estrela': { const o = av.noChefe ? m : j; return dist(c, o) <= r && eixo(c, o) && !(av.noChefe && dist(c, o) < 2); } // rachaduras que saem do chefe não pegam quem está colado nele
          case 'faixas': return dist(c, j) <= r && (((c.y - j.y) % 4) + 4) % 4 !== 2;
          case 'onda': return frente > 0.3 && lado <= r;
          case 'leque': return frente > 0 && dist(c, m) <= 6 && Math.atan2(lado, frente) <= r;
          case 'chuva': return dist(c, j) <= 1 || (dist(c, j) <= 3 && rnd() < r);
        }
        return false;
      };
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        if (bloqueiaPasso(estado.casas[y][x]) || (x === m.x && y === m.y)) continue;
        if (dentroDa({ x, y })) marca.add(chave(x, y));
      }
    }
    return [...marca].map((k) => { const [x, y] = k.split(',').map(Number); return { x, y }; });
  }

  // ---- golpe mortal dos chefões
  function comecarMortal(estado, m, c, eventos) {
    const n = vivos(estado).filter((a) => a.lado === 'jogador').length;
    m.mortal = { nome: c.nome, tipo: c.tipo, vence: estado.turno + c.rodadas, meta: c.casas ? c.casas : c.tipo === 'vida' ? c.parte : Math.round(m.vidaMax * (c.parte || 0) * (c.tipo === 'dano' ? n : 1)), feito: 0, por: {}, casas: [] };
    eventos.push({ tipo: 'mortal', ator: m.id, nome: c.nome });
  }
  // Casas seguras da maré: uma ao alcance de cada jogador e mais uma de sobra. Roda no fim da vez do chefão, com todos já parados.
  function abrirIlhas(estado, m) {
    const g = m.mortal, usadas = new Set(), gente = vivos(estado).filter((a) => a.lado === 'jogador');
    for (const a of [...gente, gente[0]]) {
      if (!a) break;
      const longe = [...alcancaveis(estado, { ...a, preso: false, energia: 4 })].map(([k, custo]) => { const [x, y] = k.split(',').map(Number); return { x, y, k, custo }; })
        .filter((c) => !usadas.has(c.k) && livre(estado, c.x, c.y) && dist(c, a) >= 2 && !g.casas.some((o) => dist(o, c) < 2))
        .sort((p, q) => q.custo - p.custo || ((p.x * 7 + p.y * 13 + estado.turno) % 11) - ((q.x * 7 + q.y * 13 + estado.turno) % 11) || (p.k < q.k ? -1 : 1))[0];
      const c = longe || { x: a.x, y: a.y, k: chave(a.x, a.y) };
      if (!usadas.has(c.k)) { usadas.add(c.k); g.casas.push({ x: c.x, y: c.y }); }
    }
  }
  const aliadosDe = (estado, a) => vivos(estado).filter((o) => o.lado === 'jogador' && o !== a && o.id !== a.id);
  function posicaoMortal(g, a, estado, m) {
    const outros = g.tipo === 'longe' ? [] : aliadosDe(estado, a);
    if (g.tipo === 'junto') return outros.length ? outros.some((o) => dist(o, a) <= g.meta) : dist(m, a) <= g.meta + 1;
    return outros.length ? outros.every((o) => dist(o, a) >= g.meta) : dist(m, a) >= g.meta;
  }
  const PELA_POSICAO = ['longe', 'junto', 'separados'];
  const cumpriuMortal = (g, a, estado, m) => PELA_POSICAO.includes(g.tipo) ? posicaoMortal(g, a, estado, m) : g.tipo === 'dano' ? g.feito >= g.meta : g.tipo === 'ilhas' ? g.casas.some((c) => c.x === a.x && c.y === a.y)
    : g.tipo === 'vida' ? a.vida >= a.vidaMax * g.meta : (g.por[a.uid || a.id] || 0) >= g.meta;
  function resolverMortal(estado, m, eventos) {
    const g = m.mortal, gente = vivos(estado).filter((a) => a.lado === 'jogador'), caem = gente.filter((a) => !cumpriuMortal(g, a, estado, m));
    m.mortal = null; m.proximoMortal = estado.turno + MORTAL_INTERVALO;
    eventos.push({ tipo: 'mortalFim', ator: m.id, nome: g.nome, caem: caem.map((a) => a.id), escaparam: gente.length - caem.length });
    for (const a of caem) aplicarDano(estado, a, a.vida, eventos, { letal: true });
    verificarFim(estado);
  }
  // O que a tela mostra: a tarefa em uma frase, quanto falta e se este jogador já está a salvo
  function situacaoMortal(estado, m, a) {
    const g = m?.mortal;
    if (!g || !a) return null;
    const meu = Math.min(g.meta, g.por[a.uid || a.id] || 0), rodadas = Math.max(1, g.vence - estado.turno + (estado.vez === 'jogador' ? 1 : 0)), n = (v) => Math.round(v).toLocaleString('pt-BR');
    const txt = g.tipo === 'dano' ? `O grupo precisa causar ${n(g.meta)} de dano (${n(Math.min(g.meta, g.feito))} até agora)`
      : g.tipo === 'ilhas' ? 'Termine a vez numa casa dourada, um em cada'
      : PELA_POSICAO.includes(g.tipo) ? fraseDaPosicao(g, a, estado, m)
        : g.tipo === 'vida' ? `Esteja com ${Math.round(g.meta * 100)}% da vida ou mais (você tem ${Math.floor(a.vida / a.vidaMax * 100)}%)`
          : `Cada um precisa causar ${n(g.meta)} de dano (você causou ${n(meu)})`;
    return { nome: g.nome, tipo: g.tipo, txt, ok: cumpriuMortal(g, a, estado, m), rodadas, casas: g.casas };
  }
  function fraseDaPosicao(g, a, estado, m) {
    const outros = aliadosDe(estado, a), perto = outros.length ? Math.min(...outros.map((o) => dist(o, a))) : 0, ate = dist(m, a), casas = (n) => `${n} casa${n === 1 ? '' : 's'}`;
    if (g.tipo === 'longe') return `Fique a ${casas(g.meta)} ou mais do chefão (você está a ${ate})`;
    if (g.tipo === 'junto') return outros.length ? `Termine encostado em um aliado (o mais perto está a ${casas(perto)})` : `Fique a ${casas(g.meta + 1)} ou menos do chefão (você está a ${ate})`;
    return outros.length ? `Fique a ${casas(g.meta)} ou mais de todo aliado (o mais perto está a ${perto})` : `Fique a ${casas(g.meta)} ou mais do chefão (você está a ${ate})`;
  }
  const RESUMO_MORTAL = {
    longe: 'mata quem terminar a rodada a menos de 4 casas dele', junto: 'mata quem não estiver encostado em um aliado', separados: 'mata quem estiver a menos de 3 casas de um aliado',
    dano: 'mata todos se o grupo não causar dano suficiente em 2 rodadas', ilhas: 'mata quem não terminar a vez numa casa dourada',
    vida: 'mata quem estiver com menos de 70% da vida', cada: 'mata quem não ferir o chefão o bastante em 2 rodadas',
  };

  // sair da marca custa pelo menos SAIR_CUSTO passos nos chefes fortes, e ninguém fica sem saída: se não dá para escapar andando pouco, abre a casa livre mais longe do chefe (ou a própria casa).
  // Roda no fim da vez dos monstros, porque eles ainda andam depois de marcar.
  function garantirSaida(estado) {
    for (const m of monstrosVivos(estado)) {
      if (m.mortal?.tipo === 'ilhas' && !m.mortal.casas.length) abrirIlhas(estado, m);
      if (!m.golpeAvisado) continue;
      const marca = new Set(m.golpeAvisado.casas.map((c) => chave(c.x, c.y)));
      const mirados = vivos(estado).filter((o) => o.lado === 'jogador' && marca.has(chave(o.x, o.y)));
      if (MONSTROS[m.tipo].especial.avisado.ataca) for (const a of mirados) for (const c of hexRaio(a, SAIR_CUSTO - 1)) if (dentro(estado, c.x, c.y) && !bloqueiaPasso(estado.casas[c.y][c.x]) && (c.x !== m.x || c.y !== m.y)) marca.add(chave(c.x, c.y));
      for (const a of mirados) {
        const passos = alcancaveis(estado, { ...a, preso: false, energia: Math.max(2, Math.min(4, a.energiaMax - 5)) });
        if ([...passos.keys()].some((k) => !marca.has(k))) continue;
        const v = hexVizinhos(a).filter((c) => livre(estado, c.x, c.y)).sort((p, q) => dist(q, m) - dist(p, m))[0] || a;
        marca.delete(chave(v.x, v.y));
      }
      m.golpeAvisado.casas = [...marca].map((k) => { const [x, y] = k.split(',').map(Number); return { x, y }; });
    }
  }

  function turnoMonstro(estado, rnd) {
    if (estado.torre && estado.turno >= TORRE.FURIA_EM) for (const m of monstrosVivos(estado)) m.atrib = { ...m.atrib, multDano: m.atrib.multDano * (1 + TORRE.FURIA) };
    const alvosEscolhidos = {};
    const escolherAlvo = (m) => {
      const candidatos = vivos(estado).filter((a) => a.lado === 'jogador');
      if (!candidatos.length) return null;
      const cfgM = MONSTROS[m.tipo] || {};
      const atq = cfgM.ataque || { alcance: [1, 1], custo: 2 };
      const alcMax = Math.max(atq.alcance[1], cfgM.especial ? cfgM.especial.alcance[1] : 0);
      const passosDisp = m.preso ? 0 : Math.max(0, m.energia - (atq.custo || 0));
      const prioridade = (a) => {
        const perto = dist(m, a);
        const guarda = a.guardaAtiva ? (a.classe === 'guardiao' ? 190 : 60) : 0;
        const provocacao = a.provocou === estado.turno ? 1000 : 0;
        const alcancavel = perto <= alcMax + passosDisp ? 45 : 0;
        const jaFocado = (!provocacao && !(a.guardaAtiva && a.classe === 'guardiao')) ? (alvosEscolhidos[a.id] || 0) * 35 : 0;
        return provocacao + guarda + alcancavel + Math.min(90, Math.sqrt(a.ameaca || 0) * 4.5) - perto * 18 - jaFocado - (a.invisivel ? 1500 : 0) - (pas(a, 'duelista') ? 30 : 0);
      };
      const escolhido = candidatos.slice().sort((a, b) => prioridade(b) - prioridade(a))[0];
      if (escolhido) alvosEscolhidos[escolhido.id] = (alvosEscolhidos[escolhido.id] || 0) + 1;
      return escolhido;
    };
    const eventos = [];
    for (const m of monstrosVivos(estado)) {
      if (estado.fim || m.vida <= 0) break;
      const mid = m.id;
      let j = escolherAlvo(m);
      if (!j) break;
      const podeVirar = m.energia > 0 && !m.banido; // congelado ou banido não se vira
      const cfgM = MONSTROS[m.tipo], atq = cfgM.ataque, esp = cfgM.especial;
      // Fúria de mini-chefes e chefes abaixo de 50% de vida (ativa uma vez por luta)
      if (m.furia && !m.enfurecido && m.vida > 0 && m.vida <= m.vidaMax * 0.5) {
        m.enfurecido = true;
        eventos.push({ tipo: 'status', alvo: mid, texto: `⚡ FÚRIA! +${Math.round(m.furia * 100)}% dano` });
      }
      // Chefão de raid: quanto mais a luta demora, mais forte ele bate. É isso que pede quatro jogadores: em dois ou três, o dano não chega a tempo.
      if (cfgM.mundial && estado.turno > IRA_TURNO) {
        const ira = (estado.turno - IRA_TURNO) * IRA_PASSO;
        m.atrib = { ...m.atrib, multDano: Math.round((1 + ira) * 100) / 100 };
        eventos.push({ tipo: 'status', alvo: mid, texto: `Ira crescente +${Math.round(ira * 100)}%` });
      }
      // Golpe avisado: as casas marcadas no turno passado estouram agora. Congelar, selar ou banir o chefe interrompe.
      let emenda = false; // na fúria, os chefes fortes emendam um segundo golpe avisado logo depois do primeiro
      if (m.golpeAvisado) {
        const g = m.golpeAvisado; m.golpeAvisado = null;
        if (m.energia <= 0 || m.semAtaque || m.banido) eventos.push({ tipo: 'status', alvo: mid, texto: 'Golpe interrompido!' });
        else {
          if (esp.avisado.ataca && m.enfurecido && !g.segundo) { emenda = true; m.recargas.especial = 0; }
          // só fugiu? quem não fere o chefe durante o aviso dá um escudo a ele
          if (esp.avisado.ataca && !g.ferido) {
            m.escudo += Math.round(m.vidaMax * (cfgM.raid ? ESCUDO_SEM_DANO_RAID : ESCUDO_SEM_DANO));
            eventos.push({ tipo: 'status', alvo: mid, texto: 'Ninguém o feriu!' }, { tipo: 'escudo', alvo: mid, valor: m.escudo });
          }
          eventos.push({ tipo: 'estouro', ator: mid, nome: g.nome, casas: g.casas });
          for (const a of vivos(estado).filter((o) => o.lado === 'jogador' && g.casas.some((c) => c.x === o.x && c.y === o.y))) {
            const dano = causarDano(estado, m, a, esp.dano, rnd, eventos, { distancia: true, ignoraEscudo: !!esp.ignoraEscudo });
            if (esp.curaPct && dano > 0 && m.vida > 0) curar(m, Math.round(dano * esp.curaPct), eventos);
            if (a.vida <= 0) continue;
            efeitosNoAlvo(estado, m, a, esp, eventos, 1);
            if (esp.puxar) puxar(estado, m, a, esp.puxar, eventos);
            if (esp.empurrar) empurrar(estado, m, a, esp.empurrar, eventos, esp);
          }
          if (esp.chamasAlvo) {
            for (const c of g.casas) porNoChao(estado, c.x, c.y, 'chamas', { turnos: esp.chamasAlvo.turnos, dano: Math.max(4, Math.round(4 * escalaDoT(m))) });
            eventos.push({ tipo: 'chao' });
          }
          verificarFim(estado);
          if (estado.fim) break;
          if (j.vida <= 0) j = escolherAlvo(m);
          if (!j) break;
        }
      }
      if (cfgM.mortal) {
        if (m.mortal && estado.turno >= m.mortal.vence) {
          resolverMortal(estado, m, eventos);
          if (estado.fim) break;
          if (j.vida <= 0) j = escolherAlvo(m);
          if (!j) break;
        } else if (!m.mortal && !emenda && estado.turno >= (m.proximoMortal || MORTAL_COMECA)) comecarMortal(estado, m, cfgM.mortal, eventos);
      }
      const passo = (prox) => {
        m.x = prox.x; m.y = prox.y; m.energia -= 1;
        if (m.aviso) { const a = m.aviso; m.aviso = 0; aplicarDano(estado, m, a, eventos, { atraso: true }); if (m.vida <= 0) { verificarFim(estado); return false; } }
        const ultimo = eventos[eventos.length - 1];
        if (ultimo && ultimo.tipo === 'mover' && ultimo.ator === mid) ultimo.passos.push(prox);
        else eventos.push({ tipo: 'mover', ator: mid, passos: [prox] });
        if (pisar(estado, m, eventos)) { verificarFim(estado); return false; }
        return true;
      };
      // sem rumo: anda até 2 casas ao acaso antes de agir
      if (m.confusoAgora && !m.preso) {
        for (let i = 0; i < 2 && m.energia > 0 && m.vida > 0; i++) {
          const op = hexVizinhos(m).filter((c) => livre(estado, c.x, c.y));
          if (!op.length) break;
          if (!passo(op[Math.floor(rnd() * op.length)])) break;
        }
      }
      const podeUsarEm = (g, alvo) => {
        if (!g || !alvo || alvo.vida <= 0 || m.semAtaque) return false;
        const aMax = Math.max(g.alcance[0], g.alcance[1] - (m.cegoAgora || 0));
        if (alvo.invisivel && dist(m, alvo) > 2) return false;
        const d = dist(m, alvo);
        return d >= g.alcance[0] && d <= aMax && (!g.visao || temVisao(estado, m, alvo));
      };
      const podeUsar = (g) => podeUsarEm(g, j);
      const buscarAlvoOportunista = (g) => vivos(estado)
        .filter((a) => a.lado === 'jogador' && a.id !== j.id && podeUsarEm(g, a))
        .sort((a, b) => dist(m, a) - dist(m, b) || (b.ameaca || 0) - (a.ameaca || 0))[0] || null;
      const espPronto = () => !!(esp && !m.mortal && !(m.recargas.especial > 0) && m.energia >= esp.custo);
      let recuos = 0;
      // Cada monstro executa no máximo 1 skill/ataque por turno (justo e legível em lutas 1v2 e 1v3)
      for (let seguranca = 0; seguranca < 30 && !estado.fim && m.vida > 0; seguranca++) {
        // Se o alvo principal não está ao alcance, mas outro jogador está e não há energia para alcançar o principal, ataca o jogador próximo!
        if (!m.atacou && !podeUsar(atq) && !(espPronto() && podeUsar(esp))) {
          const faltaParaJ = Math.max(0, dist(m, j) - atq.alcance[1]);
          const semAlcanceJ = m.preso || (m.energia - atq.custo < faltaParaJ);
          if (semAlcanceJ) {
            const oport = (espPronto() && buscarAlvoOportunista(esp)) || (m.energia >= atq.custo && buscarAlvoOportunista(atq));
            if (oport) j = oport;
          }
        }
        if (!m.atacou && espPronto() && podeUsar(esp)) {
          m.energia -= esp.custo;
          m.recargas.especial = esp.recarga || 3;
          m.atacou = !(esp.avisado && (esp.avisado.ataca || esp.avisado.comum || m.enfurecido)); // do Nv 16 em diante, e todos na fúria, marcam o chão e ainda atacam
          if (esp.avisado) {
            const casas = casasAvisadas(estado, m, j, esp.avisado, rnd);
            // enquanto prepara, o chefe se protege como já fazia
            if (esp.curaSi && !emenda) curar(m, esp.curaSi, eventos);
            if (esp.escudoSi && !emenda) { m.escudo += esp.escudoSi; eventos.push({ tipo: 'escudo', alvo: mid, valor: m.escudo }); }
            if (esp.regen && !emenda) m.regen.push({ ...esp.regen });
            if (esp.reflexo) { m.reflexo = esp.reflexo; eventos.push({ tipo: 'status', alvo: mid, texto: `Espinhos ${Math.round(esp.reflexo * 100)}%` }); }
            m.golpeAvisado = { nome: esp.nome, casas, vez: estado.turno, segundo: emenda };
            eventos.push({ tipo: 'aviso', ator: mid, nome: esp.nome, casas });
            continue;
          }
          eventos.push({ tipo: 'uso', ator: mid, hab: 'especial', nome: esp.nome, especial: true, x: j.x, y: j.y, alvo: j.id, distancia: esp.alcance[1] > 1 });
          let dano = 0;
          if (esp.dano && esp.dano[1] > 0) {
            dano = causarDano(estado, m, j, esp.dano, rnd, eventos, { perto: esp.alcance[1] <= 1, distancia: esp.alcance[1] > 1, ignoraEscudo: !!esp.ignoraEscudo });
          }
          if (cfgM.raid && m.partyTam >= 3 && esp.dano) for (const o of vivos(estado)) if (o.lado === 'jogador' && o !== j && dist(o, j) <= 2) causarDano(estado, m, o, esp.dano.map((v) => Math.round(v * RAID_ONDA)), rnd, eventos, { distancia: true, ignoraEscudo: !!esp.ignoraEscudo });
          if (esp.curaPct && dano > 0 && m.vida > 0) curar(m, Math.round(dano * esp.curaPct), eventos);
          if (esp.curaSi && m.vida > 0) curar(m, esp.curaSi, eventos);
          if (esp.escudoSi && m.vida > 0) { m.escudo += esp.escudoSi; eventos.push({ tipo: 'escudo', alvo: mid, valor: m.escudo }); }
          if (esp.reflexo && m.vida > 0) { m.reflexo = esp.reflexo; eventos.push({ tipo: 'status', alvo: mid, texto: `Espinhos ${Math.round(esp.reflexo * 100)}%` }); }
          if (esp.regen && m.vida > 0) { m.regen.push({ ...esp.regen }); eventos.push({ tipo: 'status', alvo: mid, texto: 'Regenerando' }); }
          efeitosNoAlvo(estado, m, j, esp, eventos, 1);
          if (esp.chamasAlvo) {
            const r = esp.chamasAlvo.raio || 0;
            const dChamaM = Math.max(4, Math.round(4 * escalaDoT(m)));
            for (const c of hexRaio(j, r)) porNoChao(estado, c.x, c.y, 'chamas', { turnos: esp.chamasAlvo.turnos, dano: dChamaM });
            eventos.push({ tipo: 'chao' });
          }
          if (esp.puxar && j.vida > 0) puxar(estado, m, j, esp.puxar, eventos);
          if (esp.empurrar && j.vida > 0) empurrar(estado, m, j, esp.empurrar, eventos, esp);
          if (esp.trocar && j.vida > 0 && m.vida > 0) {
            const a = { x: m.x, y: m.y };
            m.x = j.x; m.y = j.y; j.x = a.x; j.y = a.y;
            eventos.push({ tipo: 'troca', a: mid, b: j.id });
            pisar(estado, m, eventos);
            pisar(estado, j, eventos);
          }
          verificarFim(estado);
          continue;
        }
        if (!m.atacou && podeUsar(atq) && m.energia >= atq.custo) {
          m.energia -= atq.custo;
          m.atacou = true;
          eventos.push({ tipo: 'uso', ator: mid, hab: 'ataque', nome: atq.nome, x: j.x, y: j.y, alvo: j.id, distancia: atq.alcance[1] > 1 });
          causarDano(estado, m, j, atq.dano, rnd, eventos, { perto: atq.alcance[1] <= 1, distancia: atq.alcance[1] > 1 });
          verificarFim(estado);
          continue;
        }
        // Monstro de distância que já atacou e sobrou energia tenta manter distância segura (kiting)
        if ((cfgM.ia === 'distancia' || atq.alcance[0] >= 2) && m.atacou && m.energia >= 1 && !m.preso && recuos < 2 && dist(m, j) <= 2) {
          const recuo = hexVizinhos(m).filter((c) => livre(estado, c.x, c.y) && dist(c, j) > dist(m, j)).sort((a, b) => dist(b, j) - dist(a, j))[0];
          if (recuo) { recuos++; if (!passo(recuo)) break; continue; }
        }
        if (m.atacou || podeUsar(atq) || m.energia < 1 || m.preso) break;
        let prox = null;
        if (dist(m, j) < atq.alcance[0]) {
          prox = hexVizinhos(m)
            .filter((c) => livre(estado, c.x, c.y) && dist(c, j) > dist(m, j)).sort((a, b) => dist(b, j) - dist(a, j))[0];
        } else {
          const passos = caminho(estado, m, j);
          if (passos && passos.length >= 2) prox = passos[0];
        }
        if (!prox) break;
        if (!passo(prox)) break;
      }
      if (podeVirar && m.vida > 0 && j.vida > 0 && !j.invisivel) m.olha = hexDirecao(m, j);
    }
    garantirSaida(estado);
    return { eventos };
  }

  return {
    PARES, FRIO_DANO, RAIO_EST, INVIS_CURTA: true, VENENO_FICA: true, BRASA_QUEIMA: true, K: {"MISTA":0.6,"FRIO_DANO":0.1,"DOSE":1.6,"BRASA_TURNO":0.8,"EXPLOSAO":14,"ESPALHA":0.6,"SELO":0.15,"COMUM":1.4,"MINI":1.25,"CHEFE":1.15,"CHEFE_CURA":0.5,"RAID_ONDA":0.8,"RAID_DANO":1.8,"GUARDA":0.08},
    ARENA, TEMPO_TURNO, MAX_ARMADILHAS, NIVEL_MAX, MATIZES, INFO_MATIZ, HABILIDADES, CLASSES, MONSTROS,
    ORDEM_RARIDADES,
    MOEDAS_MONSTRO, PRECOS, VENDA, POCAO, DEFESA, RUNAS_INFO, comprar, vender, valorVendaItem, materiaisDesmonte, venderItem, desmontarItem, situacaoMortal, RESUMO_MORTAL, CHEFAO_CHEIO_MS, usarPocao, usarPocaoMundo, vidaAtual, usarDefesa,
    REINO, semanaDoReino, fimDaSemanaReino, regiaoDoReino, parteDoReino, corDaRegiao, reinoDe, pinceladasDeHoje, pincelar, pinceladasDaLuta, enviarReino, premiosDoReino, premiarReino,
    TORRE, BENCAOS, semanaDaTorre, fimDaSemanaTorre, andarDaTorre, mapaDaTorre, bencaosDoAndar, criarLutaTorre, torreDe, subirTorre, fimDoAndar, premiarTorre,
    COSMETICOS, usarCosmetico, faixaDoChefao, CHEFAO_ABAIXO, CHEFAO_ACIMA, ARSENAL, GENERALISTAS, RUNAS_ITEM, contratos, receberContrato, trocarGotas, CONQUISTAS, contarConquistas, progressoConquista, avaliarConquistas, tituloTexto, usarTitulo, engastar, aplicarRuna, parearItem, premios, MATERIAIS, VEIOS, DROPS, RARIDADES, RELIQUIAS, DROP_RELIQUIAS, sortearReliquia, MAX_MOCHILA, itensNaMochila,
    TIPOS_EQUIP, PROFICIENCIA_CLASSE, tipoEquipDe, classesDoTipo, nivelRequeridoEquip, emUso, NIVEL_VARIACAO, motivoBloqueioEquip, podeEquipar,
    SLOTS, OFICINAS, CONJUNTOS, RECEITAS, APRIMORAMENTO_MAX, ARMAS_CLASSE, MISSOES, missaoEmFoco, missoesPorGrupo, PLANO_UP,
    xpProfissao, ganharXpProfissao, adicionarMaterial, temMateriais, minerar, sortearDrops, valorItem, descreverItem, descreverBonus, conjuntosAtivos,
    NATAL, ehNatal, POCOES_XP, bonusPocaoXp, usarPocaoXp, PRESENTES, presenteAberto, presentesPendentes, anotarPresenca, itemPresente, receberPresente,
    progressoMissao, registrarProgressoMissao, resgatarMissao, pecaDaMissao, premioMissaoTexto, ganhoMissaoTexto, missoesProntas,
    podeForjar, forjar, custoAprimorar, aprimorar, equipar, desequipar, descartar, bonusEquipamento,
    vizinhas, vagaPerto, premioBau, premioBauDungeon, premiosDeHoje, BAU_DUNGEON, xpParaSubir, xpMonstro, xpMonstroGrupo, normalizar, ganharXp, matizesUsadas, podeInvestir, investir, custoResetPontos, redistribuir, atributos,
    PONTOS_TELEPORTE, custoTeleporte, monstrosDe, monstrosVivos,
    criarCombate, forcaSozinho, alcancaveis, areaHabilidade, temVisao, chave, alcanceReal, zonaPerigo, energiaProximoTurno, especialInfo, estimarHabilidade, notaCombate, rankingDano,
    fatorElemental, resumoRes,
    OPOSTA, SUBCLASSES, RAMOS_SUBCLASSE, KITS, MAX_ATIVAS, subclassesDe, passivasDe, aprendidas, ativasDe, definirAtivas, maxCoresAtivas, coresPermitidas, escolherRamo, temMissaoSubclasse,
    mover, usarHabilidade, passarTurno, turnoMonstro, nasCostas,
  };
})();


// ===== src/acoes.js =====
/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE — ações que mudam o progresso do personagem.
// O MESMO código roda em dois lugares:
//   • no servidor (Supabase Edge Function "jogo"), que é quem vale de verdade;
//   • no navegador, só no modo offline de teste.
// Assim o navegador nunca grava XP, itens ou níveis por conta própria.

const ACOES = (() => {
  const RECARGA_MONSTRO_MS = 40000;
  const RECARGA_VEIO_MS = 90000;
  const LUTA_VELHA_MS = 1800000;
  const MAX_JOGADAS = 1500;

  // Colunas que o servidor grava no banco
  const CAMPOS = ['nivel', 'xp', 'pontos_livres', 'matizes', 'inventario', 'equipados', 'profissoes', 'estado_servidor', 'zona', 'x', 'y'];

  // Refaz a luta jogada a jogada, com a mesma semente que o navegador usou.
  function refazerLuta(p, c, jogadas, mapa) {
    const tipos = Array.isArray(c.tipos) && c.tipos.length ? c.tipos : [c.tipo];
    const tamP = Number(c.partyTam) || (c.emDupla ? 2 : 1);
    const e = c.torre ? REGRAS.criarLutaTorre(p, c.torre, c.semente) : REGRAS.criarCombate(mapa, c.centro, p, tipos, c.semente, c.vidaInicio, tamP);
    const rnd = mulberry32(c.semente);
    for (const j of jogadas.slice(0, MAX_JOGADAS)) {
      if (e.fim) break;
      if (j.a === 'm') REGRAS.mover(e, 'jogador', { x: j.x, y: j.y });
      else if (j.a === 'h') REGRAS.usarHabilidade(e, 'jogador', j.id, { x: j.x, y: j.y }, rnd);
      else if (j.a === 'po') REGRAS.usarPocao(e, 'jogador');
      else if (j.a === 'd') REGRAS.usarDefesa(e, 'jogador');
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

  // dados de uma região: no servidor vêm de ctx.zonas; para dungeons aleatorizadas/faixas usa sementeRun e faixaTier
  function daZona(ctx, zona, sementeRun = 0, faixaTier = 0) {
    const id = ZONAS[zona] ? zona : ZONA_INICIAL;
    if (ZONAS[id]?.dungeon) {
      const gz = gerarZona(id, sementeRun || 0);
      const tag = sementeRun ? `${id}@${sementeRun}` : id;
      return { id, tag, dungeon: true, mapa: gz.mapa, monstros: listaMonstros(gz.mapa, id, sementeRun || 0, faixaTier), veios: listaVeios(gz.mapa, id), chave: (i) => `${tag}:${i}` };
    }
    const z = (ctx.zonas && ctx.zonas[id]) || { mapa: ctx.mapa, monstros: ctx.monstros, veios: ctx.veios };
    return { id, tag: id, dungeon: false, ...z, chave: (i) => (id === ZONA_INICIAL ? String(i) : `${id}:${i}`) };
  }

  // Luta solo que ficou aberta (página fechada no meio): conta como fuga. Fechar o jogo não pode ser melhor que recuar.
  function encerrarAbandonada(p, agora) {
    const est = p.estado_servidor, c = est?.combate;
    if (!c || c.sala) return;
    delete est.combate;
    if (c.torre) { REGRAS.fimDoAndar(p, c.torre, null, agora); return; } // a vida de fora não entra na torre
    const vMax = REGRAS.atributos(p).vidaMax, velha = !(agora - c.inicio < LUTA_VELHA_MS);
    est.vida = Math.max(1, Math.round(Math.min(Number(c.vidaInicio) || vMax, vMax * 0.4)));
    est.vida_em = velha ? Number(c.inicio) || 0 : agora;
  }

  // ctx: { zonas: { id: { mapa, monstros, veios } }, agora, rnd, novaSemente }
  function executar(p, acao, dados, ctx) {
    const r = agir(p, acao, dados, ctx);
    if (!r.erro) REGRAS.avaliarConquistas(p, ctx.agora);
    return r;
  }

  function agir(p, acao, dados, ctx) {
    const est = p.estado_servidor = p.estado_servidor || {};
    est.monstros = est.monstros || {};
    est.veios = est.veios || {};
    if (est.combate && acao !== 'finalizarCombate' && ctx.agora - est.combate.inicio > LUTA_VELHA_MS) encerrarAbandonada(p, ctx.agora);

    switch (acao) {
      // lista de amigos: fica no próprio personagem e vale em qualquer aparelho
      case 'amigo': {
        const id = String(dados.id || ''), nome = String(dados.nome || '').replace(/[^A-Za-zÀ-ÿ0-9_ ]/g, '').trim().slice(0, 16);
        const lista = Array.isArray(est.amigos) ? est.amigos : [];
        if (!/^[a-f0-9-]{36}$/i.test(id) || id === String(p.id)) return { erro: 'Jogador inválido.' };
        if (dados.op === 'tirar') est.amigos = lista.filter((a) => a.id !== id);
        else if (lista.some((a) => a.id === id)) est.amigos = lista.map((a) => a.id === id && nome ? { id, nome } : a);
        else if (!nome) return { erro: 'Jogador inválido.' };
        else if (lista.length >= 50) return { erro: 'Sua lista de amigos está cheia (50).' };
        else est.amigos = [...lista, { id, nome }];
        return { resposta: { amigos: est.amigos } };
      }

      case 'investir': {
        const n = REGRAS.investir(p, dados.matiz, dados.qtd || 1);
        return n ? { resposta: { qtd: n } } : { erro: 'Não dá para investir nessa matiz (limite de cores ativas atingido).' };
      }

      case 'escolherRamo': {
        const r = REGRAS.escolherRamo(p, String(dados?.ramo || ''));
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'ativas':
        // trocar habilidades cancela qualquer luta inacabada (ex.: após recarregar a página)
        delete est.combate;
        return REGRAS.definirAtivas(p, dados.lista) ? { resposta: {} } : { erro: 'Escolha até 6 habilidades que você já aprendeu.' };

      case 'redistribuir': {
        if (!dados || !dados.npc) return { erro: 'Fale com um NPC da praça da cidade para resetar seus pontos.' };
        const r = REGRAS.redistribuir(p);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'usarPocaoMundo': {
        const r = REGRAS.usarPocaoMundo(p, ctx.agora);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'usarElixirXp': {
        const r = REGRAS.usarPocaoXp(p, String(dados?.id || 'elixir_xp_3h'), ctx.agora);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'descobrirTeleporte': {
        const zId = String(dados?.zona || '');
        const pt = REGRAS.PONTOS_TELEPORTE.find((t) => t.zona === zId);
        if (!pt) return { erro: 'Ponto de teleporte inválido.' };
        est.tps_desbloqueados = est.tps_desbloqueados || { clareira: true };
        const novo = !est.tps_desbloqueados[zId];
        est.tps_desbloqueados[zId] = true;
        return { resposta: { zona: zId, nome: pt.nome, novo } };
      }

      case 'teleporte': {
        const destId = String(dados?.zona || '');
        const pt = REGRAS.PONTOS_TELEPORTE.find((t) => t.zona === destId);
        if (!pt || !ZONAS[destId]) return { erro: 'Destino de teleporte inválido.' };
        if (p.zona === destId) return { erro: 'Você já está nessa cidade.' };
        const tps = est.tps_desbloqueados || { clareira: true };
        if (destId !== 'clareira' && !tps[destId]) return { erro: `Visite ${pt.nome} a pé primeiro para liberar o teleporte.` };
        if ((p.nivel || 1) < pt.nivelMin) return { erro: `Precisa de nível ${pt.nivelMin} para teleportar para ${pt.nome}.` };
        const custo = REGRAS.custoTeleporte(p, destId);
        const moedas = (p.inventario && p.inventario.moedas) || 0;
        if (moedas < custo) return { erro: `Precisa de ${custo} moedas de ouro para teleportar (você tem ${moedas}).` };
        p.inventario.moedas = moedas - custo;
        const gz = gerarZona(destId);
        delete est.combate;
        p.zona = destId;
        p.x = gz.inicio.x;
        p.y = gz.inicio.y;
        return { resposta: { zona: destId, nome: pt.nome, x: gz.inicio.x, y: gz.inicio.y, custo } };
      }

      case 'contrato': {
        if(est.combate) return {erro:'Termine o combate primeiro.'};
        const r=REGRAS.receberContrato(p,dados.id,dados.dia,ctx.agora);
        if(!r.erro) r.pinceladas=REGRAS.pincelar(p,REGRAS.REINO.VALE.missao,ctx.agora);
        return r.erro?{erro:r.erro}:{resposta:r};
      }
      case 'trocarGotas': {
        const r=REGRAS.trocarGotas(p,String(dados.id||''));
        return r.erro?{erro:r.erro}:{resposta:r};
      }
      case 'titulo': {
        const r=REGRAS.usarTitulo(p,dados.id?String(dados.id):null);
        return r.erro?{erro:r.erro}:{resposta:r};
      }
      case 'engastar': {
        if (est.combate) return {erro:'Termine o combate antes de engastar.'};
        const mapa=ctx.zonas?.[p.zona]?.mapa||ctx.mapa;
        if(dados.oficina!=='ferreiro'||!ZONAS[p.zona]?.bigorna||!mapa||
           !Number.isInteger(p.x)||!Number.isInteger(p.y)||!hexVizinhos(p).some(q=>mapa[q.y]?.[q.x]===T.BIGORNA))
          return {erro:'Fique junto à bigorna do ferreiro e tente novamente.'};
        const erro=REGRAS.engastar(p,dados.item,dados.runa);
        return erro ? {erro} : {resposta:{}};
      }
      case 'equipar': {
        const it = (p.inventario?.itens || []).find((i) => i.id === dados.item);
        if (!it) return { erro: 'Item não encontrado.' };
        const bloq = REGRAS.motivoBloqueioEquip ? REGRAS.motivoBloqueioEquip(p, it) : null;
        if (bloq) return { erro: bloq };
        return REGRAS.equipar(p, dados.item) ? { resposta: {} } : { erro: 'Não é possível equipar este item.' };
      }

      case 'desequipar':
        if (!REGRAS.SLOTS[dados.slot]) return { erro: 'Espaço inválido.' };
        REGRAS.desequipar(p, dados.slot);
        return { resposta: {} };

      case 'descartar':
        REGRAS.descartar(p, dados.item);
        return { resposta: {} };

      case 'venderItem': {
        delete est.combate;
        const r = REGRAS.venderItem(p, dados.item);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'desmontarItem': {
        delete est.combate;
        const r = REGRAS.desmontarItem(p, dados.item);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'forjar': {
        const r = REGRAS.forjar(p, dados.receita, ctx.rnd);
        if (!r.erro) REGRAS.registrarProgressoMissao(p, 'forjar');
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'aprimorar': {
        const r = REGRAS.aprimorar(p, dados.item);
        if (!r.erro) REGRAS.registrarProgressoMissao(p, 'aprimorar');
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'receberPresente': {
        delete est.combate; // só aparece fora da luta; o que houver aqui é luta abandonada
        const r = REGRAS.receberPresente(p, dados.id, ctx.agora);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }
      case 'resgatarMissao': {
        const r = REGRAS.resgatarMissao(p, String(dados.id || ''), ctx.rnd);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'minerar': {
        // cada mineração leva 3,2 s na tela; a folga é para o caminho até o servidor
        if (ctx.agora - (est.minerou_em || 0) < 2000) return { erro: 'Termine de minerar o veio anterior.' };
        const sementeRun = Number(dados.sementeDungeon) >>> 0;
        const Z = daZona(ctx, dados.zona, sementeRun), k = Z.chave(dados.veio);
        const v = Number.isInteger(dados.veio) ? Z.veios[dados.veio] : null;
        if (!v) return { erro: 'Veio não encontrado.' };
        if (Z.dungeon) {
          for (const ok of Object.keys(est.veios)) if (ok.includes('@') && !ok.startsWith(Z.tag + ':')) delete est.veios[ok];
          if (est.veios[k]) return { erro: 'Esse veio já foi esgotado nesta incursão da dungeon.' };
        } else if (est.veios[k] && ctx.agora - est.veios[k] < RECARGA_VEIO_MS) {
          return { erro: 'Esse veio ainda está vazio para você.' };
        }
        const r = REGRAS.minerar(p, v.tipo, ctx.rnd);
        if (r.erro) return { erro: r.erro };
        est.veios[k] = est.minerou_em = ctx.agora;
        REGRAS.registrarProgressoMissao(p, 'minerar');
        REGRAS.contratos(p,ctx.agora,'minerar');
        return { resposta: r };
      }

      case 'abrirBau': {
        const zona = String(dados.zona), dia = new Date(ctx.agora - 10800000).toISOString().slice(0, 10);
        // 5 s de folga para o baú que some enquanto o pedido viaja
        const achar = (t) => bausDaZona(zona, t).find((b) => b.vaga === Number(dados.vaga) && b.turno === Number(dados.turno));
        const bau = achar(ctx.agora) || achar(ctx.agora - 5000);
        if (!bau) return { erro: 'Esse baú já sumiu.' };
        if (est.baus?.dia !== dia) est.baus = { dia, n: 0, vistos: est.baus?.vistos || {} };
        const k = zona + ':' + bau.vaga;
        if (est.baus.vistos[k] === bau.turno) return { erro: 'Você já abriu esse baú.' };
        if (est.baus.n >= BAU.POR_DIA) return { erro: `Você já abriu ${BAU.POR_DIA} baús hoje. Amanhã tem mais.` };
        const faixa = ZONAS[zona].faixa || [1, 1];
        if (REGRAS.itensNaMochila(p) >= REGRAS.MAX_MOCHILA) return { erro: 'Libere um espaço na mochila para abrir o baú.' };
        const r = REGRAS.premioBau(p, faixa, ctx.rnd);
        p.inventario.moedas = (p.inventario.moedas || 0) + r.moedas;
        p.inventario.pocoes = (p.inventario.pocoes || 0) + r.pocoes;
        if (r.item) (p.inventario.itens ||= []).push(r.item);
        est.baus.vistos[k] = bau.turno; est.baus.n += 1;
        REGRAS.registrarProgressoMissao(p, 'bau');
        REGRAS.contratos(p, ctx.agora, 'bau');
        return { resposta: r };
      }

      // Baús da dungeon: qual = 'chefe' (no lugar em que ele caiu) ou 'tesouro' (depois que os guardas da câmara caem). Um de cada por incursão.
      case 'abrirBauDungeon': {
        const run = est.masmorra, qual = dados.qual === 'tesouro' ? 'tesouro' : 'chefe';
        if (!run || !ZONAS[run.zona]?.dungeon || run.semente !== (Number(dados.sementeDungeon) >>> 0) || run.zona !== dados.zona) return { erro: 'Esse baú ainda está trancado.' };
        const Z = daZona(ctx, run.zona, run.semente, run.faixa), caiu = (i) => !!est.monstros[Z.chave(i)], ultimo = Z.monstros.length - 1;
        if (run.baus[qual]) return { erro: 'Você já abriu esse baú.' };
        if (qual === 'chefe' ? !caiu(ultimo) : !Z.monstros.every((m, i) => m.sala !== 3 || caiu(i))) return { erro: qual === 'chefe' ? 'Derrote o chefe para abrir o baú.' : 'Derrote os guardas desta sala para abrir o baú.' };
        // sem prêmio cheio, o baú do chefe não traz peça: não precisa de espaço
        const cheio = run.cheio !== false;
        if (qual === 'chefe' && cheio && REGRAS.itensNaMochila(p) >= REGRAS.MAX_MOCHILA) return { erro: 'Libere um espaço na mochila para abrir o baú.' };
        const limpo = Z.monstros.every((_, i) => caiu(i));
        const r = REGRAS.premioBauDungeon(p, { chefe: Z.monstros[ultimo].tipo, qual, limpo, evento: eventoDungeon(run.semente), corRuna: ZONAS[run.zona].corDungeon, cheio, doDia: !!run.doDia, primeiro: !est.dungeons_dia?.extra }, ctx.rnd);
        p.inventario.moedas = (p.inventario.moedas || 0) + r.moedas;
        p.inventario.pocoes = (p.inventario.pocoes || 0) + r.pocoes;
        if (r.runa) REGRAS.adicionarMaterial(p, r.runa, 1);
        for (const [mat, q] of Object.entries(r.materiais)) REGRAS.adicionarMaterial(p, mat, q);
        if (r.gotas) { est.gotas = (est.gotas || 0) + r.gotas; est.dungeons_dia.extra = true; }
        if (r.item) (p.inventario.itens ||= []).push(r.item);
        run.baus[qual] = true;
        REGRAS.registrarProgressoMissao(p, 'bauDungeon');
        REGRAS.contratos(p, ctx.agora, 'bau');
        return { resposta: { ...r, qual, limpo, cheio, doDia: !!run.doDia } };
      }

      case 'iniciarCombate': {
        const sementeRun = Number(dados.sementeDungeon) >>> 0;
        const faixaTier = Math.max(0, Math.min(6, Math.floor(Number(dados.faixaTier) || 0)));
        const partyTam = ctx.participantes || 1;
        const Z = daZona(ctx, dados.zona, sementeRun, faixaTier);
        if (Z.dungeon && Number(dados.mapaV) !== DUNGEON_V) return { erro: 'As dungeons mudaram numa atualização. Feche o jogo e abra de novo para entrar nelas.' };
        const indicesBrutos = Array.isArray(dados.monstros) && dados.monstros.length
          ? dados.monstros
          : [dados.monstro];
        const indices = [...new Set(indicesBrutos.map(Number).filter((n) => Number.isInteger(n) && n >= 0))].slice(0, 3);
        if (!indices.length) return { erro: 'Monstro não encontrado.' };
        const selecionados = [];
        let chefao = null;
        if (Z.dungeon) {
          for (const ok of Object.keys(est.monstros)) if (ok.includes('@') && !ok.startsWith(Z.tag + ':')) delete est.monstros[ok];
        }
        for (const idx of indices) {
          const m = Z.monstros[idx];
          if (!m) continue;
          const k = Z.chave(idx);
          const cfgMonstro = REGRAS.MONSTROS[m.tipo];
          if (cfgMonstro?.mundial) {
            // só existe no horário dele, e a luta é só com ele
            const vez = chefoesAgora(ctx.agora, 60000).find((v) => v.tipo === m.tipo);
            if (!vez) return { erro: 'Este chefão já foi embora. Veja o próximo horário no mapa.' };
            if (selecionados.length) continue;
            chefao = vez.turno;
            selecionados.push({ indice: idx, chave: k, tipo: m.tipo, x: m.x, y: m.y });
            break;
          }
          if (cfgMonstro?.raid) {
            const minimo = cfgMonstro.minPartyRaid || 3;
            if (partyTam < minimo) return { erro: `Boss Raid: esta luta exige uma Party com ${minimo} jogadores.` };
          }
          if (Z.dungeon) {
            if (est.monstros[k]) {
              if (selecionados.length === 0) return { erro: 'Esse monstro já foi derrotado nesta incursão da dungeon.' };
              continue;
            }
          } else {
            const recarga = REGRAS.MONSTROS[m.tipo] && REGRAS.MONSTROS[m.tipo].chefe ? RECARGA_MONSTRO_MS * 4 : RECARGA_MONSTRO_MS;
            if (est.monstros[k] && ctx.agora - est.monstros[k] < recarga) {
              if (selecionados.length === 0) return { erro: 'Esse monstro ainda não voltou.' };
              continue;
            }
          }
          selecionados.push({ indice: idx, chave: k, tipo: m.tipo, x: m.x, y: m.y });
        }
        if (!selecionados.length) return { erro: 'Monstro não encontrado.' };
        const m0 = selecionados[0];
        const rx = Number(dados.centro?.x), ry = Number(dados.centro?.y);
        const cx = Math.max(0, Math.min(MAP_SIZE - 1, Math.round(Number.isFinite(rx) ? rx : m0.x)));
        const cy = Math.max(0, Math.min(MAP_SIZE - 1, Math.round(Number.isFinite(ry) ? ry : m0.y)));
        const semente = ctx.novaSemente();
        const vidaInicio = REGRAS.vidaAtual(p, ctx.agora);
        const tipos = selecionados.map((s) => s.tipo);
        const chaves = selecionados.map((s) => s.chave);
        est.combate = { ...(chefao == null ? {} : { chefao }), chefeFinal:Z.dungeon && selecionados.some(s=>s.indice===Z.monstros.length-1), monstro: m0.chave, monstros: chaves, zona: Z.id, tipo: m0.tipo, tipos, centro: { x: cx, y: cy }, semente, sementeRun, faixaTier, partyTam, vidaInicio, inicio: ctx.agora };
        return { resposta: { semente, centro: { x: cx, y: cy }, tipo: m0.tipo, tipos, vidaInicio, partyTam } };
      }

      case 'finalizarCombate': {
        const c = est.combate, feita = est.ultima_luta;
        // a resposta se perdeu no caminho e o jogo mandou de novo: devolve o mesmo resultado, sem premiar duas vezes
        if (dados.semente != null && feita?.semente === dados.semente) return { resposta: feita.resposta };
        if (!c || (dados.semente != null && c.semente !== dados.semente)) return { erro: 'Nenhuma luta em andamento.' };
        const fechar = (resposta) => { if (!ctx.resultadoParty) est.ultima_luta = { semente: c.semente, resposta }; return { resposta }; };
        delete est.combate;
        const jogadas = Array.isArray(dados.jogadas) ? dados.jogadas : [];
        const { estado, rnd } = ctx.resultadoParty || refazerLuta(p, c, jogadas, c.torre ? null : daZona(ctx, c.zona, c.sementeRun || 0, c.faixaTier || 0).mapa);
        if (c.torre) {
          const r = REGRAS.fimDoAndar(p, c.torre, estado, ctx.agora);
          if (r.torre?.recorde === true) r.pinceladas = REGRAS.pincelar(p, REGRAS.REINO.VALE.andar, ctx.agora);
          return fechar(r);
        }
        // poções gastas saem da bolsa, ganhe ou perca
        const usadas = estado.atores.jogador.pocoesUsadas || 0;
        if (usadas) p.inventario.pocoes = Math.max(0, (p.inventario.pocoes || 0) - usadas);
        const tiposLuta = Array.isArray(c.tipos) && c.tipos.length ? c.tipos : [c.tipo], eu = estado.atores.jogador;
        if (estado.fim === 'vitoria' || estado.fim === 'derrota') REGRAS.contarConquistas(p, 'luta', { venceu: estado.fim === 'vitoria', tipos: tiposLuta, semPocao: !usadas, grupo: Number(c.partyTam) || (c.emDupla ? 2 : 1), vida: eu.vida / (eu.vidaMax || 1) });
        if (estado.fim !== 'vitoria') {
          const vMax = REGRAS.atributos(p).vidaMax;
          // fugir não cura: fica com o que restava, até 40%
          const resto = estado.fim !== 'derrota' && estado.atores.jogador.vida > 0 ? estado.atores.jogador.vida : vMax;
          est.vida = Math.max(1, Math.round(Math.min(resto, vMax * 0.4)));
          est.vida_em = ctx.agora;
          return fechar({ fim: estado.fim || 'abandono', xp: 0, drops: {}, subiu: 0, moedas: 0, vida: est.vida });
        }
        const vidaRestante = Math.max(1, estado.atores.jogador.vida);
        const tipos = Array.isArray(c.tipos) && c.tipos.length ? c.tipos : [c.tipo];
        const chaves = Array.isArray(c.monstros) && c.monstros.length ? c.monstros : [c.monstro];
        const multGrupo = tipos.length >= 3 ? 1.4 : tipos.length === 2 ? 1.2 : 1;
        const extrasParty = Math.max(0, (Number(c.partyTam) || (c.emDupla ? 2 : 1)) - 1);
        const multParty = 1 + 0.10 * extrasParty;
        // Chefão de raid: cada personagem ganha uma vez por aparição. Depois disso pode voltar só para ajudar os amigos.
        // Chefe de dungeon: prêmio cheio 3 vezes por dia em cada uma. Conta quando ele cai, e o baú desta incursão segue o que valia nessa hora.
        const naDungeon = !!ZONAS[c.zona]?.dungeon, caiuChefe = naDungeon && c.chefeFinal !== false && tipos.some((t) => REGRAS.MONSTROS[t]?.chefe);
        const vez = caiuChefe ? REGRAS.premiosDeHoje(p, c.zona, ctx.agora) : null;
        const ajuda = c.chefao != null && est.chefoes?.[c.tipo] === c.chefao;
        const {xpBase, moedas, reliquias, drops, perdidos, cosmetico, faixa}=ajuda ? {xpBase:0,moedas:0,reliquias:[],drops:{},perdidos:0,faixa:'ajuda'}
          : REGRAS.premios(p,tipos,rnd,multParty,c.zona,c.niveis,ctx.resultadoParty ? estado.atores.jogador.agiu || 0 : null, c.chefao != null && ctx.agora - (est.chefoesCheio?.[c.tipo] || 0) < REGRAS.CHEFAO_CHEIO_MS, !!vez && !vez.restam, naDungeon ? c.faixaTier || 0 : 0);
        if (c.chefao != null) (est.chefoes ||= {})[c.tipo] = c.chefao;
        if (faixa === 'cheio' || (faixa === 'veterano' && !(ctx.agora - (est.chefoesCheio?.[c.tipo] || 0) < REGRAS.CHEFAO_CHEIO_MS))) (est.chefoesCheio ||= {})[c.tipo] = ctx.agora;
        if (cosmetico) { const cs = est.cosmeticos ||= { tem: [], usa: {} }; (cs.tem ||= []).push(cosmetico); }
        (p.inventario.itens ||= []).push(...reliquias);
        for (const tipo of tipos) REGRAS.registrarProgressoMissao(p,'matar',{tipo});
        for(const tipo of tipos) REGRAS.contratos(p,ctx.agora,tipo);
        if (tipos.length > 1) REGRAS.contratos(p, ctx.agora, 'grupo');
        // o reino recupera a cor: contado pelo nível de antes de a luta dar experiência
        const pinceladas = ajuda || faixa === 'carona' ? 0 : REGRAS.pincelar(p, REGRAS.pinceladasDaLuta(p, tipos), ctx.agora);
        const reliquia = reliquias[0] || null;
        const multElixir = 1 + REGRAS.bonusPocaoXp(est, ctx.agora) + REGRAS.atributos(p).xpPct; // poção e anel somam
        const xp = Math.round(xpBase * multGrupo * multParty * multElixir);
        const subiu = REGRAS.ganharXp(p, xp);
        for (const [mat, q] of Object.entries(drops)) REGRAS.adicionarMaterial(p, mat, q);
        p.inventario.moedas = (p.inventario.moedas || 0) + moedas;
        for (const ch of chaves) est.monstros[ch] = ctx.agora;
        if (naDungeon) {
          const semente = c.sementeRun || 0, faixa = c.faixaTier || 0;
          if (est.masmorra?.zona !== c.zona || est.masmorra.semente !== semente) est.masmorra = { zona: c.zona, semente, faixa, baus: {} };
          else est.masmorra.faixa = Math.min(est.masmorra.faixa, faixa);
        }
        // Registra conclusão da faixa da dungeon ao derrotar o chefe (libera a próxima faixa!)
        if (caiuChefe) {
          est.masmorra.cheio = vez.restam > 0; est.masmorra.doDia = vez.doDia && vez.restam > 0;
          if (vez.restam) { est.dungeons_dia = vez.hoje; vez.hoje.n[c.zona] = vez.feitos + 1; }
          const fxFeita = Math.max(1, Number(c.faixaTier) || 1);
          est.dungeons_feitas = est.dungeons_feitas || {};
          est.dungeons_feitas[fxFeita] = true;
        }
        // Ao sair de combate, mantém a vida restante (e ganha +30% de fôlego ao subir de nível)
        const vMaxNovo = REGRAS.atributos(p).vidaMax;
        est.vida = Math.min(vMaxNovo, vidaRestante + (subiu > 0 ? Math.round(vMaxNovo * 0.3) : 0));
        est.vida_em = ctx.agora;
        return fechar({ fim: 'vitoria', xp, drops, subiu, moedas, reliquia, reliquias, perdidos, vida: est.vida, grupo: tipos.length, pinceladas, ...(vez ? { dungeon: { cheio: vez.restam > 0, feitos: Math.min(vez.total, vez.feitos + 1), total: vez.total, doDia: vez.doDia } } : {}), ...(c.chefao == null ? {} : { chefao: faixa, cosmetico: cosmetico || null }) });
      }

      // Torre do Prisma: subir (começa ou continua), largar a subida e receber o prêmio do pódio da semana passada
      case 'torre': {
        if (dados.op === 'premio') return ctx.podioTorre ? { resposta: REGRAS.premiarTorre(p, ctx.podioTorre, ctx.agora) } : { erro: 'Não consegui ler o ranking agora.' };
        if (dados.op === 'largar') { const t = REGRAS.torreDe(p, ctx.agora); delete t.subida; if (est.combate?.torre) delete est.combate; return { resposta: { recorde: t.recorde } }; }
        if (ZONAS[p.zona]?.dungeon) return { erro: 'Saia da dungeon antes de subir a torre.' };
        const r = REGRAS.subirTorre(p, dados.escolha ? String(dados.escolha) : null, ctx.agora, ctx.novaSemente);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      // O reino recupera a cor: receber os prêmios (ctx.reino é a conta da semana, lida pelo servidor). Sem "premio", só manda as pinceladas guardadas.
      case 'reino': {
        if (dados.op !== 'premio') return { resposta: {} };
        if (!ctx.reino) return { erro: 'Não consegui ler a conta do reino agora.' };
        const r = REGRAS.premiarReino(p, ctx.reino, ctx.agora, ctx.rnd);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'cosmetico': {
        const r = REGRAS.usarCosmetico(p, String(dados.tipo), dados.id ? String(dados.id) : null);
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      case 'comprar': {
        delete est.combate;
        const r = REGRAS.comprar(p, String(dados.item), Number(dados.qtd));
        return r.erro ? { erro: r.erro } : { resposta: r };
      }
      case 'vender': {
        delete est.combate;
        const r = REGRAS.vender(p, String(dados.material), Number(dados.qtd));
        return r.erro ? { erro: r.erro } : { resposta: r };
      }

      default:
        return { erro: 'Ação desconhecida.' };
    }
  }

  return { encerrarAbandonada, CAMPOS, RECARGA_MONSTRO_MS, RECARGA_VEIO_MS, executar, refazerLuta };
})();


// ===== supabase/funcao-entrada.js =====
// ---------- Porta de entrada da Edge Function "jogo" ----------
// Confere quem está pedindo, carrega o personagem do banco, executa a ação
// com as MESMAS regras do jogo e grava o resultado. O navegador nunca grava progresso.

// todas as regiões do mundo, montadas uma vez
const ZONAS_DADOS = {};
for (const id of Object.keys(ZONAS)) {
  const mapa = gerarZona(id).mapa;
  ZONAS_DADOS[id] = { mapa, monstros: listaMonstros(mapa, id), veios: listaVeios(mapa, id) };
}

// Cada conta joga em um lugar só: quem entra por último recebe a posse, gravada em todos os personagens da conta.
// O lugar antigo continua aberto, mas o servidor passa a recusar o que ele pedir.
async function entrarMundo(admin, user, pid, dados) {
  const sessao = dados?.sessao;
  if (typeof sessao !== 'string' || !/^[\w-]{16,64}$/.test(sessao)) return responder({ erro: 'Entrada inválida. Recarregue a página.' }, 400);
  for (let i = 0; i < 4; i++) {
    const { data, error } = await admin.from('personagens').select('*').eq('user_id', user.id);
    const fichas = (error ? [] : data || []).map((l) => REGRAS.normalizar(l)), p = fichas.find((f) => f.id === pid);
    if (error) return responder({ erro: 'Falha de conexão. Tente de novo.' }, 500);
    if (!p) return responder({ erro: 'Personagem não encontrado.' }, 404);
    const agora = Date.now(), envios = REGRAS.enviarReino(p, agora, true);
    for (const f of fichas) { f.estado_servidor.sessao = sessao; ACOES.encerrarAbandonada(f, Date.now()); REGRAS.anotarPresenca(f, Date.now()); }
    try { await salvarPX(admin, null, 0, null, fichas); } catch (_) { continue; } // o outro lugar gravou no meio: lê de novo
    const [aparelho, reino] = await Promise.all([aparelhoPX(user.id), reinoPX(admin, p.id, envios, agora).catch(() => null)]);
    return responder({ resposta: { ids: fichas.map((f) => f.id), aparelho, reino }, personagem: dadosPX(p, true) });
  }
  return responder({ erro: 'Não consegui entrar agora. Tente de novo.' }, 409);
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  // o navegador guarda esta permissão em vez de perguntar antes de cada ação (cada um tem seu teto; no Chrome são 2 horas)
  'Access-Control-Max-Age': '86400',
};

function responder(corpo, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

// Torre do Prisma: uma linha por personagem e por semana, só com o andar mais alto. Quem chegou primeiro fica na frente.
async function anotarTorrePX(admin, p) {
  const t = p.estado_servidor.torre, linha = { semana: t.semana, personagem: p.id, andar: t.recorde, nivel: p.nivel, em: new Date(t.em).toISOString() };
  for (let i = 0; i < 2; i++) {
    const { error } = await admin.from('torre').upsert(linha);
    if (!error) return;
    console.error('ranking da torre não gravado', error.message);
  }
}
async function podioTorrePX(admin, semana) {
  const { data } = await admin.from('torre').select('personagem').eq('semana', semana).order('andar', { ascending: false }).order('em').limit(3);
  return data && data.map((l) => l.personagem);
}

// O reino recupera a cor: uma linha por personagem e por semana, com o total de pinceladas dele. Mandar de novo não conta duas vezes.
async function reinoPX(admin, quem, envios, agora) {
  const s = REGRAS.semanaDoReino(agora);
  let r = null;
  for (const e of envios) for (let i = 0; i < 2; i++) {
    const { data, error } = await admin.rpc('px_reino_somar', { s: e.semana, quem, n: e.pontos, atual: s });
    if (!error) { r = data; break; }
    console.error('pinceladas não gravadas', error.message);
  }
  return r || (await admin.rpc('px_reino', { s })).data || null;
}

// Sessões privadas. O cliente envia apenas intenção e versão observada.
function dadosPX(p, pos=false) {
  return Object.fromEntries(ACOES.CAMPOS.filter(k=>pos||!['zona','x','y'].includes(k)).map(k=>[k,p[k]]));
}
async function salvarPX(admin,id,v,s,fichas,pos=false) {
  const {error}=await admin.rpc('px_salvar',{sala:id,versao_atual:v,conteudo:s,
    fichas:fichas.map(p=>({id:p.id,user_id:p.user_id,revisao_px:p.revisao_px,...dadosPX(p,pos)}))});
  if(error) throw Object.assign(Error('Progresso alterado em outra ação. Atualize e tente novamente.'),{paraJogador:true});
}
function exigirPX(ok,msg='Pedido inválido.') { if(!ok) throw Object.assign(Error(msg),{paraJogador:true}); }
function heroiPX(e,id) {
  const atual=e.atores.jogador;
  if(atual.uid===id) return atual;
  const novo=e.atores[id];
  exigirPX(novo?.uid===id);
  atual.id=atual.uid;
  e.atores[atual.id]=atual;
  delete e.atores[id];
  novo.id='jogador';
  e.atores.jogador=novo;
  return novo;
}
function turnoPX(s,ctx) {
  const e=s.arena, ordem=s.ordem;
  const vivos=()=>ordem.filter(id=>Object.values(e.atores).some(a=>a.uid===id && a.vida>0));
  const prox=vivos().find(id=>ordem.indexOf(id)>ordem.indexOf(s.ativo));
  REGRAS.passarTurno(e,!!prox);
  if(!prox && !e.fim && vivos().length) {
    // Guarda e ameaça são avaliadas por monstro, antes da IA escolher o ataque.
    heroiPX(e,vivos()[0]);
    const rodada=REGRAS.turnoMonstro(e,ctx.rnd);
    for(const ev of rodada.eventos||[]) if(ev.tipo==='uso') {
      (s.efeitos ||= []).push({de:ev.ator,x:ev.x,y:ev.y,nome:ev.nome||'Ataque',v:s.sequencia});
    }
    for(const a of Object.values(e.atores)) if(a.uid) a.ameaca=Math.round((a.ameaca||0)*0.60);
    if(!e.fim) REGRAS.passarTurno(e);
  }
  s.ativo=prox||vivos()[0];
  if(!s.ativo && !e.fim) e.fim='derrota';
  if(!e.fim) heroiPX(e,s.ativo);
  s.ate=ctx.agora+45000;
}
// Manda a jogada pronta para quem está na luta, no lugar de cada um vir ler a sala. Quem escuta: supabase/etapa19.sql.
// Vai sem segurar a resposta; se um aviso se perder, o jogo lê a sala. Prêmio e ficha nunca passam por aqui.
function avisarLutaPX(id,v,s,agora) {
  if(s.tipo!=='party' || !(s.arena || s.fim)) return;
  const payload=s.fim?{v,fim:true}:{v,agora,ativo:s.ativo,ate:s.ate,ordem:s.ordem,efeitos:s.efeitos||[],arena:s.arena};
  const envio=fetch(Deno.env.get('SUPABASE_URL')+'/realtime/v1/api/broadcast',{
    method:'POST',headers:{apikey:segredoPX,'Content-Type':'application/json'},signal:AbortSignal.timeout(4000),
    body:JSON.stringify({messages:[{topic:'px-luta-'+id,event:'e',payload,private:true}]}),
  }).then(r=>{if(!r.ok)console.error('aviso da luta não saiu',r.status);}).catch(err=>console.error('aviso da luta não saiu',err?.message));
  globalThis.EdgeRuntime?.waitUntil?.(envio);
}
async function sessaoPX(admin,p,d,ctx) {
  const u=p.id, agora=ctx.agora, op=d.op;
  const nova=['party','troca'].includes(op);
  const id=nova?crypto.randomUUID():d.sala;
  let v=0,s,gravar=true,fichas=[];
  const membro={id:p.id,nome:p.nome,aparencia:d.aparencia||p.aparencia||null,cor:d.cor||null};
  if(nova) {
    const convites=[...new Set([u,...(Array.isArray(d.destinos)?d.destinos:[])])];
    exigirPX(convites.length>=2 && convites.length<=(op==='troca'?2:4) && convites.every(x=>typeof x==='string' && /^[a-f0-9-]{36}$/i.test(x)));
    s={tipo:op,convites,membros:{[u]:membro},ate:agora+(op==='troca'?120000:20000),ofertas:{},ok:{}};
    if(op==='party') {
      const b=d.batalha;
      exigirPX(b && typeof b.zona==='string' && b.zona===p.zona && Array.isArray(b.monstros) && b.monstros.length<=3,'Zona da Party desatualizada.');
      s.b={zona:b.zona,monstros:b.monstros.map(Number),centro:{x:Number(b.centro?.x),y:Number(b.centro?.y)},sementeDungeon:Number(b.sementeDungeon)||0,faixaTier:Number(b.faixaTier)||0,mapaV:Number(b.mapaV)||0};
      const prova=ACOES.executar(structuredClone(p),'iniciarCombate',s.b,{...ctx,participantes:convites.length});
      exigirPX(!prova.erro,prova.erro);
    }
  } else {
    const {data,error:falhaSala}=await admin.from('prizmax_salas').select('*').eq('id',id).maybeSingle();
    exigirPX(!falhaSala,'Falha de conexão.');
    exigirPX(data && Date.parse(data.expira)>agora,'Sala expirada.');
    s=data.dados; v=data.versao;
    exigirPX(s.convites.includes(u) && (!s.membros[u] || s.membros[u].id===p.id),'Convite inválido.');
    if(op==='entrar') exigirPX(s.tipo===d.tipo,'Tipo de convite inválido.');
    if(!s.membros[u]) {
      exigirPX(op==='entrar' && !s.fim && !s.arena && agora<s.ate,'Convite encerrado.');
      if(s.tipo==='party') exigirPX(s.b.zona===p.zona && s.b.sementeDungeon===(Number(d.sementeDungeon)||0) && s.b.faixaTier===(Number(d.faixaTier)||0),'Entre na mesma zona e faixa da Party.');
      if(s.tipo==='party' && ZONAS[s.b.zona]?.dungeon) exigirPX(Number(d.mapaV)===DUNGEON_V,'As dungeons mudaram numa atualização. Feche o jogo e abra de novo.');
      s.membros[u]=membro;
    } else gravar=false;
  }
  if(s.saidas?.[u])return responder({resposta:{sala:id,v,fim:'abandono',resultado:s.saidas[u]},personagem:dadosPX(p)});
  const ids=s.convites.filter(x=>s.membros[x]&&!s.saidas?.[x]);
  async function carregar(){
    const {data}=await admin.from('personagens').select('*').in('id',ids.map(x=>s.membros[x].id));
    return ids.map(x=>{
      const linha=data?.find(q=>q.id===s.membros[x].id);
      exigirPX(linha,'Personagem indisponível.');
      return REGRAS.normalizar(linha);
    });
  }
  if(!s.fim && op==='cancelar' && !s.arena) {s.fim='Cancelado'; gravar=true;}
  if(!s.fim && s.tipo==='troca') {
    const livre=(q,it)=>it && !Object.values(q.equipados).includes(it.id) && !it.vinculado && !it.intransferivel && !it.missao;
    if(agora>s.ate) {s.fim='Troca expirada'; gravar=true;}
    else if(['ofertar','confirmar'].includes(op)) {
      exigirPX(ids.length===2 && d.v===v,'A oferta mudou. Confira os itens.');
      gravar=true;
      if(op==='ofertar') {
        const itens=[...new Set(d.itens)].map(k=>p.inventario.itens.find(it=>it.id===k));
        exigirPX(itens.length<=6 && itens.every(it=>livre(p,it)),'Selecione até seis equipamentos livres.');
        s.ofertas[u]=itens; s.ok={};
      } else {
        exigirPX(ids.every(x=>s.ofertas[x]?.length),'Os dois precisam oferecer itens.');
        s.ok[u]=true;
        if(ids.every(x=>s.ok[x])) {
          fichas=await carregar();
          for(const q of fichas) {
            const aberta=q.estado_servidor.combate;
            if(aberta && agora-aberta.inicio>1800000) {delete q.estado_servidor.combate;} // luta esquecida não trava a troca
            exigirPX(!q.estado_servidor.combate,(q.nome||'Um dos jogadores')+' ainda está em batalha.');
            const sair=s.ofertas[q.id], entrar=s.ofertas[ids.find(x=>x!==q.id)];
            for(const it of sair) {
              const real=q.inventario.itens.find(a=>a.id===it.id);
              exigirPX(livre(q,real) && JSON.stringify(real)===JSON.stringify(it),'Item alterado. Refazer oferta.');
            }
            exigirPX(REGRAS.itensNaMochila(q)-sair.length+entrar.length<=REGRAS.MAX_MOCHILA,'Falta espaço na mochila.');
            q.inventario.itens=q.inventario.itens.filter(i=>!sair.some(a=>a.id===i.id));
            for(const it of entrar) q.inventario.itens.push({...it,id:crypto.randomUUID()});
          }
          s.fim='Troca concluída';
        }
      }
    }
  }
  if(!s.fim && s.tipo==='party') {
    if(!s.arena && (ids.length===s.convites.length || agora>=s.ate)) {
      gravar=true;
      const grupo=await carregar();
      if(grupo.length<2) s.fim='Nenhum aliado entrou a tempo na sala.';
      else if(new Set(grupo.map(q=>q.user_id)).size!==grupo.length) s.fim='A Party exige personagens de contas diferentes.';
      s.ordem=ids; s.ativo=ids[0];
      for(const [i,q] of grupo.entries()) {
        if(s.fim) break;
        if(q.zona!==s.b.zona || q.estado_servidor.combate?.sala && q.estado_servidor.combate.inicio>agora-1800000) {s.fim='Participante indisponível.';break;}
        const r=ACOES.executar(q,'iniciarCombate',s.b,{...ctx,participantes:ids.length});
        if(r.erro) {s.fim=r.erro;break;}
        const c=q.estado_servidor.combate;
        c.sala=id; c.niveis=grupo.map(x=>x.nivel);
        if(!i) s.inicio=r.resposta;
        if(c.monstros.join()!==s.inicio.indices?.join() && i) {s.fim='Os monstros já foram derrotados por um participante.';break;}
        if(!i) {s.inicio.indices=c.monstros; s.b.monstros=c.monstros.map(k=>Number(k.split(':').pop()));}
        c.semente=s.inicio.semente;
        const mapa=ZONAS[c.zona].dungeon?gerarZona(c.zona,c.sementeRun).mapa:ctx.zonas[c.zona].mapa;
        const e=REGRAS.criarCombate(mapa,c.centro,q,c.tipos,c.semente,c.vidaInicio,ids.length);
        const j=e.atores.jogador;
        j.uid=q.id;
        if(!i) s.arena=e;
        else {
          const vaga=REGRAS.vagaPerto(s.arena,s.arena.atores.jogador);
          j.id=q.id;
          if(vaga) {j.x=vaga.x; j.y=vaga.y;}
          else {
            j.x=3; j.y=5+[0,-1,1,-2][i];
            s.arena.casas[j.y][j.x]=0;
            s.arena.casas[j.y][4]=0;
          }
          s.arena.atores[q.id]=j;
        }
      }
      if(!s.fim) {s.inicio.ordem=ids; fichas=grupo; s.ate=agora+45000; s.limite=agora+(s.inicio && REGRAS.MONSTROS[s.inicio.tipo]?.mundial?2700000:1500000);}
      else delete s.arena;
    } else if(s.arena) {
      const e=s.arena;
      s.sequencia=v+1;
      if(agora>s.limite || (op==='cancelar' && ids.length===1)) {e.fim='abandono';gravar=true;}
      else if(op==='cancelar') {
        const j=heroiPX(e,u), minha=p.estado_servidor.combate?.sala===id;
        const saida=!minha?{resposta:{fim:'abandono',xp:0,drops:{},subiu:0,moedas:0}}:ACOES.executar(p,'finalizarCombate',{}, {...ctx,resultadoParty:{estado:{fim:'abandono',atores:{jogador:j}},rnd:ctx.rnd}});
        exigirPX(!saida.erro,saida.erro);
        (s.saidas ||= {})[u]=saida.resposta;
        j.vida=0; j.saiu=true;
        ids.splice(ids.indexOf(u),1);
        if(minha) fichas.push(p);
        gravar=true;
        if(s.ativo===u) turnoPX(s,ctx);
        else heroiPX(e,s.ativo);
        s.ordem=s.ordem.filter(x=>x!==u);
        if(!s.ordem.some(k=>Object.values(e.atores).some(a=>a.uid===k && a.vida>0))) e.fim='derrota';
      }
      else if(agora>=s.ate) {turnoPX(s,ctx); gravar=true;}
      else if(op==='jogar') {
        exigirPX(s.ativo===u && d.v===v,'Aguarde a vez ou atualize a rodada.');
        const a=d.acao, destino={x:d.x,y:d.y};
        const j=heroiPX(e,u);
        gravar=true;
        if(a==='p') turnoPX(s,ctx);
        else {
          const antes=e.stats.danoCausado, hp=j.vida;
          const r=a==='d'?REGRAS.usarDefesa(e,'jogador'):a==='po'?REGRAS.usarPocao(e,'jogador'):
            a==='m' && Number.isInteger(d.x) && Number.isInteger(d.y) && d.x>=0 && d.y>=0 && d.x<e.tamanho && d.y<e.tamanho?REGRAS.mover(e,'jogador',destino):
            a==='h' && j.habilidades.includes(d.hab)?REGRAS.usarHabilidade(e,'jogador',d.hab,destino,ctx.rnd):null;
          exigirPX(r && !r.erro,r?.erro);
          const dano=Math.max(0,e.stats.danoCausado-antes);
          if(a==='h' || a==='d') j.agiu=(j.agiu||0)+1;
          j.ameaca=(j.ameaca||0)+dano+Math.max(0,j.vida-hp)*0.5;
          if(a==='h' || a==='d' || a==='po'){
            const hab=a==='h'?REGRAS.HABILIDADES[d.hab]:null;
            if(hab?.nome==='Provocação ardente') j.provocou=e.turno;
            (s.efeitos ||= []).push({de:u,x:hab?d.x:j.x,y:hab?d.y:j.y,nome:hab?.nome||(a==='po'?'Poção':'Guarda'),cor:hab?.cor,v:v+1});
          }
          if(!e.fim && j.vida<=0) turnoPX(s,ctx);
        }
      }
      if(e.fim) {
        s.fim=e.fim; s.resultados={};
        // quem perdeu o registro desta luta não pode travar o prêmio dos outros
        const todos=await carregar(), restantes=todos.filter(q=>q.estado_servidor.combate?.sala===id);
        for(const q of todos) if(!restantes.includes(q)) s.resultados[q.id]={fim:'abandono',xp:0,drops:{},subiu:0,moedas:0};
        fichas.push(...restantes);
        for(const q of restantes) {
          heroiPX(e,q.id);
          const r=ACOES.executar(q,'finalizarCombate',{}, {...ctx,resultadoParty:{estado:e,rnd:ctx.rnd}});
          exigirPX(!r.erro,r.erro); s.resultados[q.id]=r.resposta;
        }
      }
    }
  }
  if(s.efeitos) s.efeitos=s.efeitos.slice(-8);
  if(gravar) {await salvarPX(admin,id,v,s,fichas); v++; avisarLutaPX(id,v,s,agora);}
  const eu=fichas.find(q=>q.id===u)||p;
  if(s.arena) heroiPX(s.arena,u);
  const resposta={sala:id,v,mudou:gravar,efeitos:(s.efeitos||[]).filter(f=>f.v>(d.v??v)),tipo:s.tipo,membros:s.membros,ate:s.ate,agora,ativo:s.ativo,
    ofertas:s.ofertas,ok:s.ok,fim:s.saidas?.[u]?'abandono':s.fim,resultado:s.saidas?.[u]||s.resultados?.[u],inicio:s.inicio?{...s.inicio,ordem:s.ordem}:undefined,indices:s.b?.monstros,
    arena:s.arena && (v!==d.v||s.fim||op==='entrar')?s.arena:undefined};
  return responder({resposta,personagem:s.fim||fichas.length||s.arena && op==="entrar"?dadosPX(eu):{}});
}

// ---------- Conta: e-mail, pergunta secreta e troca de senha ----------
const CONTA_ANTIGA_PX = '@jogadores.reino'; // e-mail interno de quem criou conta só com usuário
let segredoPX = ''; // chave do servidor, só para carimbar; nunca sai daqui
// endereço visto pela entrada da rede; o que o próprio navegador escreve não vale quando ela informa o real
const ipPX = (req) => (req.headers.get('cf-connecting-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0] || 'sem-ip').trim().slice(0, 64);
const lerEmailPX = (v) => String(v || '').trim().toLowerCase();
const emailValidoPX = (e) => e.length <= 254 && !e.endsWith(CONTA_ANTIGA_PX) && /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(e);
// maiúscula, acento, ponto e espaço sobrando não contam na resposta
const lerRespostaPX = (v) => String(v || '').slice(0, 200).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const hexPX = (b) => [...new Uint8Array(b)].map((n) => n.toString(16).padStart(2, '0')).join('');
async function embaralharPX(texto, sal) {
  const cod = new TextEncoder();
  const chave = await crypto.subtle.importKey('raw', cod.encode(texto), 'PBKDF2', false, ['deriveBits']);
  return hexPX(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: cod.encode(sal), iterations: 100000 }, chave, 256));
}

// Logado: conta antiga ganha e-mail de verdade, e toda conta cadastra a pergunta. Só vale uma vez.
async function protegerConta(admin, user, d) {
  if (user.app_metadata?.pergunta) return responder({ resposta: { email: user.email } });
  const antiga = user.email?.endsWith(CONTA_ANTIGA_PX);
  const email = antiga ? lerEmailPX(d.email) : user.email;
  if (antiga && !emailValidoPX(email)) return responder({ erro: 'Digite um e-mail válido.' }, 400);
  const pergunta = String(d.pergunta || ''), resposta = lerRespostaPX(d.resposta);
  if (!/^[a-z]{3,12}$/.test(pergunta)) return responder({ erro: 'Escolha uma pergunta.' }, 400);
  if (resposta.length < 3) return responder({ erro: 'A resposta precisa de pelo menos 3 letras.' }, 400);
  if (antiga) {
    const { error } = await admin.auth.admin.updateUserById(user.id, { email, email_confirm: true });
    if (error) {
      const usado = error.code === 'email_exists' || /registered|exists/i.test(error.message);
      return responder({ erro: usado ? 'Esse e-mail já está em outra conta.' : 'Não consegui vincular: ' + error.message }, usado ? 409 : 500);
    }
  }
  const sal = hexPX(crypto.getRandomValues(new Uint8Array(16)));
  const { error: e1 } = await admin.from('recuperacao').upsert({ user_id: user.id, email, pergunta, sal, resposta: await embaralharPX(resposta, sal) });
  if (e1) return responder({ erro: 'Não consegui guardar a pergunta. Tente de novo.' }, 500);
  // a marca fica na conta: é por ela que o jogo sabe que não precisa perguntar de novo
  const { error: e2 } = await admin.auth.admin.updateUserById(user.id, { app_metadata: { pergunta: true } });
  if (e2) return responder({ erro: 'Não consegui concluir. Tente de novo.' }, 500);
  return responder({ resposta: { email } });
}

async function carimboPX(texto) {
  const cod = new TextEncoder(), chave = await crypto.subtle.importKey('raw', cod.encode(segredoPX), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hexPX(await crypto.subtle.sign('HMAC', chave, cod.encode(texto)));
}
// Prova de que o dono já jogou neste aparelho. Só serve para os erros dos outros não prenderem o dono: não entra na conta nem dispensa a resposta.
const aparelhoPX = (id) => carimboPX('aparelho|' + id);

async function acharRecuperacao(admin, d, ip) {
  const email = lerEmailPX(d.email);
  if (!emailValidoPX(email)) return { falha: responder({ erro: 'Digite um e-mail válido.' }, 400) };
  const { data, error } = await admin.from('recuperacao').select('*').eq('email', email).maybeSingle();
  if (error) return { falha: responder({ erro: 'Falha no servidor. Tente de novo.' }, 500) };
  if (!data) {
    // 40 e-mails errados por dia em cada rede: ninguém fica testando listas para descobrir quem tem conta
    const { data: vez } = await admin.rpc('px_tentativa', { quem: null, rede: await carimboPX('busca|' + ip), conta: null });
    if (vez?.espera) return { falha: responder({ erro: 'Muitas buscas. Tente de novo mais tarde.' }, 429) };
  }
  if (!data) return { falha: responder({ erro: 'Não achei pergunta secreta para esse e-mail.' }, 404) };
  return { r: data };
}

async function perguntaSecreta(admin, d, ip) {
  const { r, falha } = await acharRecuperacao(admin, d, ip);
  return falha || responder({ resposta: { pergunta: r.pergunta } });
}

// Os erros contam para quem errou (5 = 1 hora; do 10º em diante, 24 horas), não para o e-mail: ninguém prende a conta de outra pessoa.
async function trocarSenha(admin, d, ip) {
  const senha = String(d.senha || ''), email = lerEmailPX(d.email);
  if (senha.length < 8 || senha.length > 64 || !/[A-Za-zÀ-ÿ]/.test(senha) || !/[0-9]/.test(senha) || [email, email.split('@')[0]].includes(senha.toLowerCase())) return responder({ erro: 'A senha nova não segue as regras.' }, 400);
  const { r, falha } = await acharRecuperacao(admin, d, ip);
  if (falha) return falha;
  const conhecido = typeof d.aparelho === 'string' && d.aparelho === await aparelhoPX(r.user_id);
  const quem = await carimboPX(conhecido ? 'dono|' + r.user_id : `quem|${ip}|${r.user_id}`), conta = conhecido ? null : await carimboPX('conta|' + r.user_id);
  // gasta a tentativa antes de conferir: pedidos ao mesmo tempo não ganham chutes de graça
  const { data: vez, error: eg } = await admin.rpc('px_tentativa', { quem, rede: await carimboPX('rede|' + ip), conta });
  if (eg || !vez) return responder({ erro: 'Falha no servidor. Tente de novo.' }, 500);
  if (vez.espera) return responder({ erro: `Muitas respostas erradas. Tente de novo em ${vez.espera > 3600 ? Math.ceil(vez.espera / 3600) + ' horas' : Math.ceil(vez.espera / 60) + ' min'}.` }, 429);
  const n = vez.n, espera = n >= 10 ? 24 : n === 5 ? 1 : 0;
  if (await embaralharPX(lerRespostaPX(d.resposta), r.sal) !== r.resposta) {
    const restam = (n < 5 ? 5 : 10) - n;
    return responder({ erro: espera ? `Resposta errada. Tente de novo em ${espera === 1 ? '1 hora' : '24 horas'}.` : `Resposta errada. ${restam === 1 ? 'Resta 1 tentativa' : `Restam ${restam} tentativas`}.` }, 403);
  }
  const { data: dono } = await admin.auth.admin.getUserById(r.user_id);
  if (dono?.user?.email !== email) return responder({ erro: 'Não achei pergunta secreta para esse e-mail.' }, 404);
  const { error } = await admin.auth.admin.updateUserById(r.user_id, { password: senha });
  await admin.from('recuperacao_limite').delete().in('chave', conta ? [quem, conta] : [quem]);
  if (error) return responder({ erro: /weak|password/i.test(error.message) ? 'O servidor achou essa senha fraca. Escolha outra.' : 'Não consegui trocar a senha. Tente de novo.' }, 400);
  // quem estava dentro com a senha antiga sai agora, em todos os aparelhos
  const { error: es } = await admin.rpc('px_encerrar_sessoes', { dono: r.user_id });
  if (es) console.error('sessões não encerradas', es.message);
  return responder({ resposta: { trocada: true } });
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
    segredoPX = chave;
    const admin = createClient(url, chave, { auth: { persistSession: false } });

    const texto = await req.text();
    if (texto.length > 300000) return responder({ erro: 'Pedido grande demais.' }, 413);
    let corpo; try { corpo = JSON.parse(texto); } catch (_) { return responder({ erro: 'Pedido inválido.' }, 400); }
    const { acao, dados, personagem: pid, sessao } = corpo || {};
    // quem esqueceu a senha ainda não tem sessão: estas duas valem sem login
    if (acao === 'perguntaSecreta') return await perguntaSecreta(admin, dados || {}, ipPX(req));
    if (acao === 'trocarSenha') return await trocarSenha(admin, dados || {}, ipPX(req));

    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: auth } = await admin.auth.getUser(token);
    const user = auth?.user;
    if (!user) return responder({ erro: 'Sessão expirada. Entre de novo.' }, 401);

    if (acao === 'protegerConta') return await protegerConta(admin, user, dados || {});
    // Excluir personagem do lobby (apenas o próprio dono da conta pode excluir)
    if (acao === 'excluirPersonagem') {
      const {data:alvo}=await admin.from('personagens').select('estado_servidor').eq('id',pid).eq('user_id',user.id).maybeSingle();
      const partida=alvo?.estado_servidor?.combate;
      if(partida?.sala && partida.inicio>Date.now()-1800000) return responder({erro:'Termine a Party antes de excluir.'},400);
      if (!pid) return responder({ erro: 'Personagem inválido.' }, 400);
      const { error: erroDel } = await admin.from('personagens').delete().eq('id', pid).eq('user_id', user.id);
      if (erroDel) return responder({ erro: 'Não consegui excluir. Tente de novo.' }, 500);
      return responder({ resposta: { excluido: pid } });
    }
    // Edição única permanente de nick e aparência no lobby
    if (acao === 'editarPersonagem') {
      if (!pid) return responder({ erro: 'Personagem inválido.' }, 400);
      const { data: alvo, error: erroAlvo } = await admin.from('personagens').select('id, nome, aparencia').eq('id', pid).eq('user_id', user.id).maybeSingle();
      if (erroAlvo || !alvo) return responder({ erro: 'Personagem não encontrado.' }, 404);
      if (alvo.aparencia?.editado_uma_vez) return responder({ erro: 'Este personagem já utilizou a edição única.' }, 400);
      const cru = String(dados?.nome || '').normalize('NFD').replace(/[^A-Za-z]/g, ''), nome = cru.charAt(0).toUpperCase() + cru.slice(1).toLowerCase();
      if (!/^[A-Z][a-z]{4,13}$/.test(nome)) return responder({ erro: 'O nick tem de 5 a 14 letras, sem números, acentos ou espaços.' }, 400);
      const apIn = dados?.aparencia || {};
      const sexo = apIn.sexo === 'f' ? 'f' : 'm';
      const pele = typeof apIn.pele === 'string' && /^#[0-9a-fA-F]{6}$/.test(apIn.pele) ? apIn.pele : (alvo.aparencia?.pele || '#e5b896');
      const cabIn = apIn.cabelo || {};
      const cabelo = {
        estilo: typeof cabIn.estilo === 'string' && cabIn.estilo.length <= 24 ? cabIn.estilo : (alvo.aparencia?.cabelo?.estilo || 'curto'),
        cor: typeof cabIn.cor === 'string' && /^#[0-9a-fA-F]{6}$/.test(cabIn.cor) ? cabIn.cor : (alvo.aparencia?.cabelo?.cor || '#4a3426'),
      };
      const aparencia = { sexo, pele, cabelo, editado_uma_vez: true };
      const { data: atualizado, error: erroUpd } = await admin.from('personagens').update({ nome, aparencia }).eq('id', pid).eq('user_id', user.id).select().single();
      if (erroUpd) {
        return responder({ erro: erroUpd.code === '23505' ? 'Esse nome já está em uso.' : 'Erro ao salvar. Tente de novo.' }, erroUpd.code === '23505' ? 409 : 500);
      }
      return responder({ resposta: { personagem: atualizado } });
    }
    if (acao === 'entrarMundo') return await entrarMundo(admin, user, pid, dados);
    // a conta pode ter até 2 personagens: usa o escolhido no lobby (sempre da própria conta)
    let consulta = admin.from('personagens').select('*').eq('user_id', user.id);
    if (pid) consulta = consulta.eq('id', pid);
    const { data: linhas, error: erroLer } = await consulta.order('criado_em').limit(1);
    const linha = linhas && linhas[0];
    if (erroLer || !linha) return responder({ erro: 'Personagem não encontrado.' }, 404);

    const posse = linha.estado_servidor?.sessao;
    if (posse && posse !== sessao) return responder({ erro: 'Sua conta entrou em outro lugar. Recarregue a página para jogar por aqui.', outroLugar: true }, 409);

    const p = REGRAS.normalizar(linha);
    const ctx = {
      zonas: ZONAS_DADOS,
      agora: Date.now(), rnd: Math.random,
      novaSemente: () => crypto.getRandomValues(new Uint32Array(1))[0],
    };
    if(acao==='sessaoPX') return await sessaoPX(admin,p,dados||{},ctx);
    if(acao==='torre' && dados?.op==='premio') ctx.podioTorre=await podioTorrePX(admin,REGRAS.semanaDaTorre(ctx.agora)-1);
    // o prêmio do reino depende da conta de todos: manda as pinceladas desta pessoa e lê o total antes
    if(acao==='reino') ctx.reino=await reinoPX(admin,p.id,REGRAS.enviarReino(p,ctx.agora,true),ctx.agora);
    const luta=p.estado_servidor.combate;
    if(luta?.sala) {
      if(luta.inicio>ctx.agora-1800000) return responder({erro:'Batalha de Party em andamento.'},400);
      delete p.estado_servidor.combate;
    }
    const r = ACOES.executar(p, acao, dados || {}, ctx);
    if (r.erro) return responder({ erro: r.erro }, 400);

    const envios = REGRAS.enviarReino(p, ctx.agora), atualizar = {};
    for (const campo of ACOES.CAMPOS) atualizar[campo] = p[campo];
    await salvarPX(admin,null,0,null,[p],acao==='teleporte'); // só o teleporte muda a região; o resto não pode levar o boneco de volta
    if (r.resposta?.torre?.recorde === true) await anotarTorrePX(admin, p);
    const reino = ctx.reino || (envios.length ? await reinoPX(admin, p.id, envios, ctx.agora).catch(() => null) : null);
    return responder({ personagem: atualizar, resposta: reino ? { ...r.resposta, reino } : r.resposta });
  } catch (e) {
    if (e?.paraJogador) return responder({ erro: e.message }, 500);
    console.error('erro no servidor', e); // o detalhe fica só no registro do servidor
    return responder({ erro: 'Erro no servidor. Tente de novo.' }, 500);
  }
});
