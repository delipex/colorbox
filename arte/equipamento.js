// COLORBOX: gera o catálogo de equipamentos (arte/equip/) a partir do módulo do jogo (src/boneco.js).
// Uso: node arte/equipamento.js
const fs = require('fs');
const path = require('path');
const B = require('../src/boneco');
const { salvar } = require('./pixel-util');
const { paraImg } = require('./boneco3d');

const PASTA = path.join(__dirname, 'equip');
const CONJUNTOS = {
  colossoRubro: { nome: 'Colosso Rubro', desc: 'Armadura do Colosso, elmo de chifres, capa rasgada e montante colossal.', equip: {
    botas: { id: 'grevasColosso', cor: 'rubro' }, peitoral: { id: 'armaduraColosso', cor: 'rubro' }, capa: { id: 'capaRasgada', cor: 'rubro' },
    elmo: { id: 'elmoChifres', cor: 'rubro' }, arma: { id: 'montante', cor: 'rubro' } } },
  bastiaoMare: { nome: 'Bastião da Maré', desc: 'Grande elmo, placas, manto de pele, alabarda e escudo torre.', equip: {
    botas: { id: 'grevasColosso', cor: 'anil' }, peitoral: { id: 'placasEpicas', cor: 'anil' }, capa: { id: 'mantoPele', cor: 'anil' },
    elmo: { id: 'elmoColosso', cor: 'anil' }, arma: { id: 'alabarda', cor: 'anil' }, secundaria: { id: 'escudoTorre', cor: 'anil' } } },
  arquimagoVazio: { nome: 'Arquimago do Vazio', desc: 'Coroa alada, manto de mago, capa rasgada, cajado e orbe errante.', equip: {
    peitoral: { id: 'mantoMago', cor: 'violeta' }, capa: { id: 'capaRasgada', cor: 'violeta' },
    elmo: { id: 'coroaAlada', cor: 'violeta' }, arma: { id: 'cajado', cor: 'violeta' }, secundaria: { id: 'orbe', cor: 'violeta' } } },
};
const COR_CATALOGO = { comum: ['anil', 'ambar', 'verdete', 'rubro', 'aureo', 'violeta'], 'épico': ['violeta', 'aureo', 'rubro'], colossal: ['rubro', 'anil', 'verdete'] };

if (require.main === module) {
  for (const f of fs.readdirSync(PASTA)) if (f.endsWith('.png')) fs.unlinkSync(path.join(PASTA, f));
  const catalogo = [], cont = { comum: 0, 'épico': 0, colossal: 0 };
  for (const esp of B.ORDEM_ESPACOS) for (const [id, it] of Object.entries(B.ITENS[esp])) {
    const lista = COR_CATALOGO[it.nivel], cor = lista[cont[it.nivel]++ % lista.length];
    const S = B.montar({ equip: { [esp]: { id, cor } } });
    const yaw = (esp === 'capa' || id === 'aljava') ? 3 * Math.PI / 4 : Math.PI / 4;
    salvar(paraImg(B.render(S, yaw)), 1, `item-${id}`, PASTA);
    catalogo.push({ esp, id, nome: it.nome, nivel: it.nivel, cor });
  }
  for (const [k, cj] of Object.entries(CONJUNTOS)) for (const [d, img] of Object.entries(B.quadros({ equip: cj.equip }))) salvar(paraImg(img), 1, `conjunto-${k}-${d}`, PASTA);
  for (const [d, img] of Object.entries(B.quadros({}))) salvar(paraImg(img), 1, `base-${d}`, PASTA);
  fs.writeFileSync(path.join(PASTA, 'dados.js'), `window.EQUIP = ${JSON.stringify({ ORDEM_ESPACOS: B.ORDEM_ESPACOS, NOME_ESPACO: B.NOME_ESPACO, catalogo, CONJUNTOS: Object.fromEntries(Object.entries(CONJUNTOS).map(([k, c]) => [k, { nome: c.nome, desc: c.desc }])), CORES: B.CORES })};`);
  console.log('ok', catalogo.length, 'peças');
}
