// KROMATIKE: gera as imagens das classes e subclasses (arte/boneco3d/) a partir do módulo do jogo (src/boneco.js).
// Uso: node arte/boneco3d.js [classe]  (as imagens praca-* são dos mestres e ficam como estão)
const fs = require('fs');
const path = require('path');
const B = require('../src/boneco');
const { Img, salvar } = require('./pixel-util');

const PASTA = path.join(__dirname, 'boneco3d');
// nome mostrado em cada combinação de classe e cor (a cor não define subclasse)
const NOMES = { guardiao: 'Guardião', lamina: 'Lâmina', atirador: 'Atirador', tecelao: 'Tecelão' };
const SUBCLASSES = Object.fromEntries(Object.entries(NOMES).map(([k, nome]) => [k, { nome, ...Object.fromEntries(Object.keys(B.CORES).map((c) => [c, c === 'neutro' ? nome : nome + ' ' + B.CORES[c].nome])) }]));
const paraImg = q => { const i = new Img(q.w, q.h); i.p = q.px.map(p => p && p.slice()); return i; };

if (require.main === module) {
  for (const classe of process.argv[2] ? [process.argv[2]] : Object.keys(SUBCLASSES)) {
    for (const cor of Object.keys(B.CORES)) {
      const q = B.quadros(B.visualDaClasse(classe, cor));
      for (const [dir, img] of Object.entries(q)) salvar(paraImg(img), 1, `${classe}-${cor}-${dir}`, PASTA);
    }
    console.log('ok', classe);
  }
  fs.writeFileSync(path.join(PASTA, 'dados.js'), `window.DADOS = ${JSON.stringify({ CORES: B.CORES, SUBCLASSES })};`);
}
module.exports = { SUBCLASSES, paraImg };
