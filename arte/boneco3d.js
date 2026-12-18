// COLORBOX: gera as imagens das classes e subclasses (arte/boneco3d/) a partir do módulo do jogo (src/boneco.js).
// Uso: node arte/boneco3d.js
const fs = require('fs');
const path = require('path');
const B = require('../src/boneco');
const { Img, salvar } = require('./pixel-util');

const PASTA = path.join(__dirname, 'boneco3d');
const SUBCLASSES = {
  guardiao: { nome: 'Guardião', rubro: 'Carrasco', ambar: 'Fornalha', aureo: 'Baluarte', verdete: 'Muro de Espinhos', anil: 'Quebra-mar', violeta: 'Sentinela do Vazio', neutro: 'Guardião' },
  lamina:   { nome: 'Lâmina',   rubro: 'Sanguinária', ambar: 'Incendiária', aureo: 'Juíza', verdete: 'Peçonhenta', anil: 'Lâmina da Maré', violeta: 'Sombra', neutro: 'Lâmina' },
  atirador: { nome: 'Atirador', rubro: 'Caçador', ambar: 'Artilheiro', aureo: 'Arauto', verdete: 'Armadilheiro', anil: 'Arpoador', violeta: 'Fantasma', neutro: 'Atirador' },
  tecelao:  { nome: 'Tecelão',  rubro: 'Hemomante', ambar: 'Piromante', aureo: 'Sacerdote', verdete: 'Druida da Pátina', anil: 'Maremante', violeta: 'Ilusionista', neutro: 'Tecelão' },
};
const paraImg = q => { const i = new Img(q.w, q.h); i.p = q.px.map(p => p && p.slice()); return i; };

if (require.main === module) {
  for (const f of fs.readdirSync(PASTA)) if (f.endsWith('.png')) fs.unlinkSync(path.join(PASTA, f));
  for (const classe of Object.keys(SUBCLASSES)) {
    for (const cor of Object.keys(B.CORES)) {
      const q = B.quadros(B.visualDaClasse(classe, cor));
      for (const [dir, img] of Object.entries(q)) salvar(paraImg(img), 1, `${classe}-${cor}-${dir}`, PASTA);
    }
    console.log('ok', classe);
  }
  fs.writeFileSync(path.join(PASTA, 'dados.js'), `window.DADOS = ${JSON.stringify({ CORES: B.CORES, SUBCLASSES })};`);
}
module.exports = { SUBCLASSES, paraImg };
