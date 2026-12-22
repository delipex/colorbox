// Gera automaticamente:
// 1. MAPA_CODIGO.md — índice de linhas de todas as seções/funções de src/*.js (evita varrer código e economiza tokens!)
// 2. docs/catalogo-itens.md — mapeamento completo de todos os itens craftáveis, relíquias e drops por categoria, visual, raridade e nível.
// Uso: node tools/gerar-catalogo-e-indice.js

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.join(__dirname, '..');

// ---------- 1. Gerar MAPA_CODIGO.md ----------
const arquivosSrc = fs.readdirSync(path.join(raiz, 'src')).filter((f) => f.endsWith('.js')).sort();
const linhasMapa = [
  '# MAPA DO CÓDIGO — KROMATIKE (Índice Rápido para Economia de Tokens)',
  '',
  '> Consulte este índice antes de ler arquivos grandes (`regras.js`, `main.js`, `combate.js`, `oficios.js`).',
  '> Atualize com `node tools/gerar-catalogo-e-indice.js` após mudanças estruturais.',
  '',
];

for (const arq of arquivosSrc) {
  const texto = fs.readFileSync(path.join(raiz, 'src', arq), 'utf8');
  const ls = texto.split(/\r?\n/);
  const marcos = [];
  ls.forEach((l, idx) => {
    const n = idx + 1;
    const sec = l.match(/^\s*\/\/\s*-{3,}\s*(.+?)\s*-{3,}/);
    if (sec) { marcos.push(`L${n}: [${sec[1]}]`); return; }
    const fn = l.match(/^\s*(?:async\s+)?function\s+([A-Za-z0-9_]+)\s*\(/);
    if (fn) { marcos.push(`L${n}: fn ${fn[1]}()`); return; }
    const cls = l.match(/^\s*class\s+([A-Za-z0-9_]+)/);
    if (cls) { marcos.push(`L${n}: class ${cls[1]}`); return; }
    const cst = l.match(/^\s*const\s+([A-Z][A-Z0-9_]{2,})\s*=/);
    if (cst) { marcos.push(`L${n}: ${cst[1]}`); return; }
    const met = (arq === 'main.js' || arq === 'combate.js') && l.match(/^  (?:async\s+)?([a-zA-Z][a-zA-Z0-9_]+)\s*\([^)]*\)\s*\{/);
    if (met && !['if', 'for', 'while', 'switch', 'catch'].includes(met[1])) {
      marcos.push(`L${n}: .${met[1]}()`);
    }
  });
  linhasMapa.push(`## src/${arq} (${ls.length} linhas)`);
  linhasMapa.push(marcos.join(' · ') || '*(módulo compacto)*');
  linhasMapa.push('');
}
fs.writeFileSync(path.join(raiz, 'MAPA_CODIGO.md'), linhasMapa.join('\n'), 'utf8');

// ---------- 2. Gerar docs/catalogo-itens.md ----------
const ctx = { console, Math, Date, Object, Array, Number, String, Boolean, Set, Map, RegExp, JSON, Infinity, NaN, parseInt, parseFloat, isNaN };
ctx.window = ctx;
vm.createContext(ctx);
for (const f of ['src/mapa.js', 'src/regras.js']) {
  vm.runInContext(fs.readFileSync(path.join(raiz, f), 'utf8') + '\nthis.__REGRAS = typeof REGRAS !== "undefined" ? REGRAS : null;', ctx);
}
const R = ctx.__REGRAS;

const fmtAtrib = (at) => Object.entries(at || {}).map(([k, v]) => {
  const f = (x) => (k === 'vida' || k === 'matiz' || k === 'energia') ? `${x}` : `${Math.round(x * 1000) / 10}%`;
  return Array.isArray(v) ? `${k}: ${f(v[0])}–${f(v[1])}` : `${k}: ${f(v)}`;
}).join(', ');

const rarDeRec = (r) => {
  const nv = R.nivelRequeridoEquip(r);
  return r.raridade || (nv >= 30 ? 'epico' : nv >= 18 ? 'raro' : nv >= 8 ? 'incomum' : 'comum');
};

const todos = [];
for (const [id, r] of Object.entries(R.RECEITAS)) {
  const te = R.tipoEquipDe(r);
  const nv = R.nivelRequeridoEquip(r);
  todos.push({
    id, nome: r.nome + (r.oculta ? ' *(legado/oculta)*' : ''), modo: 'Craft (' + r.oficina + ' · prof Nv ' + r.nivel + ')',
    slot: r.slot, tipo: te, nvReq: nv, raridade: `${rarDeRec(r)} (roll até épico)`,
    conjunto: r.conjunto || '—',
    visual: r.visual ? `${r.visual.id} (${r.visual.cor || 'neutro'})` : (r.cor ? `cor: ${r.cor}` : '—'),
    atrib: fmtAtrib(r.atributos),
    classes: R.classesDoTipo(te).join(', '),
  });
}

const dropFontes = {};
for (const [mon, arr] of Object.entries(R.DROP_RELIQUIAS)) {
  for (const d of arr) {
    const mNome = R.MONSTROS[mon] ? `${R.MONSTROS[mon].nome} (Nv ${R.MONSTROS[mon].nivel}, ${(d.chance * 100).toFixed(2)}%)` : mon;
    (dropFontes[d.id] = dropFontes[d.id] || []).push(mNome);
  }
}

for (const [id, r] of Object.entries(R.RELIQUIAS)) {
  if (!R.emUso(r)) continue;
  const te = R.tipoEquipDe(r);
  todos.push({
    id, nome: r.nome, modo: 'Drop Relíquia · ' + (r.origem || (dropFontes[id] || []).join('; ')),
    slot: r.slot, tipo: te, nvReq: R.nivelRequeridoEquip(r), raridade: r.raridade,
    conjunto: r.conjunto || '—',
    visual: r.visual ? `${r.visual.id} (${r.visual.cor || 'neutro'})` : (r.cor ? `cor: ${r.cor}` : '—'),
    atrib: fmtAtrib(r.atributos),
    classes: R.classesDoTipo(te).join(', '),
  });
}

const CATEGORIAS = [
  { titulo: '1. Armaduras Pesadas (Elmo, Armadura e Botas)', filtro: (i) => i.tipo === 'pesada' },
  { titulo: '2. Equipamentos de Couro (Elmo, Armadura e Botas)', filtro: (i) => i.tipo === 'couro' },
  { titulo: '3. Vestes de Tecido (Elmo, Armadura e Botas)', filtro: (i) => i.tipo === 'tecido' },
  { titulo: '4. Armas de 1ª Mão (Espadas/Pesadas, Adagas, Arcos e Cajados)', filtro: (i) => i.slot === 'arma' },
  { titulo: '5. Armas e Itens de 2ª Mão (Escudos, Aljavas, Grimórios e Orbes)', filtro: (i) => i.slot === 'secundaria' },
  { titulo: '6. Capas', filtro: (i) => i.slot === 'capa' },
  { titulo: '7. Anéis e Amuletos', filtro: (i) => i.slot === 'anel' || i.slot === 'amuleto' },
];

const md = [
  '# Catálogo Completo de Equipamentos — KROMATIKE',
  '',
  `Total mapeado: **${Object.keys(R.RECEITAS).length} receitas de craft** + **${Object.keys(R.RELIQUIAS).length} relíquias de drop fixo** (+ drops procedurais de conjuntos de cor baseados nas receitas acima, escalando de Comum até Mítico conforme o nível do monstro).`,
  '',
  '> Para visualizar todos os sprites 3D e ícones lado a lado no navegador: abra `http://localhost:8080/arte/catalogo-itens.html`.',
  '',
];

for (const cat of CATEGORIAS) {
  const lista = todos.filter(cat.filtro).sort((a, b) => a.nvReq - b.nvReq || a.slot.localeCompare(b.slot) || a.id.localeCompare(b.id));
  md.push(`## ${cat.titulo} (${lista.length} itens)`);
  md.push('');
  md.push('| ID | Nome | Slot / Subtipo | Nv Req | Raridade | Conjunto | Visual Previsto | Classes | Atributos Base | Origem |');
  md.push('|---|---|---|---:|---|---|---|---|---|---|');
  for (const it of lista) {
    md.push(`| \`${it.id}\` | **${it.nome}** | ${it.slot} · \`${it.tipo}\` | ${it.nvReq} | ${it.raridade} | \`${it.conjunto}\` | \`${it.visual}\` | ${it.classes} | ${it.atrib} | ${it.modo} |`);
  }
  md.push('');
}

md.push('## 8. Drops Procedurais de Monstros (Conjuntos de Cor)');
md.push('- Qualquer monstro pode dropar versões procedurais (Comum → Incomum → Raro → Épico → Lendário → Mítico) usando a base das receitas compatíveis com a classe e nível do monstro.');
md.push('- **Visuais especiais em raridade Rara+**: `arma_pesada` → `alabarda` (Raro/Épico) ou `montante` (Lendário/Mítico); `adagas` → `adagasPrismas`; `arco` → `arcoZenite`; `cajado` → `cajadoPrisma`; `escudo` → `escudoTorre`; `pesada` → `placasEpicas`/`elmoChifres` (Raro/Épico) ou `armaduraColosso`/`elmoColosso`/`grevasColosso` (Lendário/Mítico); `couro` → `gibaoEpico`/`capuzInquisidor`; `tecido` → `mantoArcano`/`coroaAlada`; `capa` → `capaRasgada`.');
md.push('- **Masmorras Temáticas Nv 50–60**: *Bastilha de Obsidiana* prioriza `pesada` + `escudo` + joias; *Claustro da Névoa* prioriza `couro` + `tecido` + 2ª mão mágica/aljava + capas; *Arsenal do Eclipse* prioriza `arma`.');
md.push('');

fs.writeFileSync(path.join(raiz, 'docs', 'catalogo-itens.md'), md.join('\n'), 'utf8');
console.log(`Gerado MAPA_CODIGO.md e docs/catalogo-itens.md (${todos.length} itens mapeados).`);
