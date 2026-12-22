// Grava os dados das skills em src/regras.js, entre as marcas <skills> e </skills>.
// Fontes: docs/arvores-dados.js (nome, nível, elemento, texto) e numeros.js (custo, dano, efeitos).
// Uso: node docs/prototipo/montar.js   (depois, node supabase/montar-funcao.js)
const fs = require('fs'), path = require('path');
const { CLASSES } = require('../arvores-dados.js'), NUM = require('./numeros.js');
const ARQ = path.join(__dirname, '../../src/regras.js');
const COR = { N: 'neutra', R: 'rubro', A: 'aureo', Z: 'anil', V: 'violeta' }, CL = { 'Lâmina': 'lamina', 'Guardião': 'guardiao', 'Atirador': 'atirador', 'Tecelão': 'tecelao' };
const idDe = (nome) => 'n_' + nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '_');
const js = (v) => Array.isArray(v) ? `[${v.map(js).join(', ')}]` : v && typeof v === 'object' ? `{ ${Object.entries(v).map(([k, x]) => `${k}: ${js(x)}`).join(', ')} }` : typeof v === 'string' ? `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'` : String(v);

const hab = [], kits = [], pares = [], usados = new Set();
for (const c of CLASSES) {
  const cl = CL[c.nome], kit = [];
  const poe = (txt, sub, ramo) => {
    const [nv, nome, el, desc] = txt.split('|'), n = NUM[nome]; if (!n) throw new Error('sem número: ' + nome); usados.add(nome);
    const { c: custo, r, d, al, t, raio, ...x } = n;
    hab.push(`    ${idDe(nome)}: ${js({ nome, custo, alvo: t || 'inimigo', ...(al ? { alcance: al } : {}), ...(d ? { dano: d } : {}), ...(r ? { recarga: r } : {}), ...(raio > 1 ? { raioArea: raio } : {}), ...x, ...(el[1] ? { cor2: COR[el[1]] } : {}), desc: desc + '.' })},`);
    kit.push(`      ${js([+nv, idDe(nome), COR[el[0]], sub, ramo])},`);
  };
  hab.push(`    // ${c.nome}`); c.tronco.forEach((x) => poe(x, 0, null));
  c.ramos.forEach((r, i) => { hab.push(`    // ${c.nome}: ${r.nome}, depois ${r.evolui}`); kit.push(`      // ${r.nome}, depois ${r.evolui}`); r.s.forEach((x) => poe(x, +x.split('|')[0] >= 50 ? 2 : 1, 'AB'[i])); });
  kits.push(`    ${cl}: [`, ...kit, '    ],');
  pares.push(`    ${cl}: ${js(Object.fromEntries(c.ramos.map((r, i) => ['AB'[i], [...r.par].map((e) => COR[e])])))},`);
}
for (const n of Object.keys(NUM)) if (!usados.has(n)) throw new Error('número sobrando: ' + n);

const bloco = `  // <skills>  Bloco gerado por docs/prototipo/montar.js: não edite à mão.
  // Os 2 elementos de cada subclasse
  const PARES = {
${pares.join('\n')}
  };
  Object.assign(HABILIDADES, {
${hab.join('\n')}
  });
  // Kit de cada classe: [nível, skill, elemento, subclasse (0 base, 1 nível 20, 2 nível 50), ramo]
  const KITS = {
${kits.join('\n')}
  };
  // </skills>`;
const orig = fs.readFileSync(ARQ, 'utf8'), crlf = orig.includes('\r\n'), s = orig.replace(/\r\n/g, '\n');
const a = s.indexOf('  // <skills>'), b = s.indexOf('  // </skills>'); if (a < 0 || b < a) throw new Error('marcas <skills> não encontradas em src/regras.js');
const novo = s.slice(0, a) + bloco + s.slice(b + '  // </skills>'.length);
fs.writeFileSync(ARQ, crlf ? novo.replace(/\n/g, '\r\n') : novo);
console.log(hab.filter((l) => l.startsWith('    n_')).length + ' skills gravadas em src/regras.js');
