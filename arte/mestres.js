// KROMATIKE: os mestres da praça, em pose fixa, com o mesmo corpo e sombreado dos jogadores (o Ferreiro sai de arte/ferreiro.js).
// Uso: node arte/mestres.js  → arte/boneco3d/praca-<quem>.png
const path = require('path'), B = require('../src/boneco'), { salvar } = require('./pixel-util'), { paraImg } = require('./boneco3d');
const MESTRES = [
  ['guardiao', 'rubro', 'SW', { sexo: 'm', pele: '#b88462', cabelo: { estilo: 'curto', cor: '#4a3222' } }],
  ['escultor', 'anil', 'SE', { sexo: 'm', pele: '#c79772', cabelo: { estilo: 'curto', cor: '#6b4a32' } }],
  ['artesa', 'violeta', 'SW', { sexo: 'f', pele: '#d9b08c', cabelo: { estilo: 'longo', cor: '#7d3a58' } }],
  ['tecelao', 'aureo', 'SE', { sexo: 'f', pele: '#e0b892', cabelo: { estilo: 'coque', cor: '#3c2848' } }],
  ['vendedor', 'aureo', 'SE', { sexo: 'f', pele: '#cf9f78', cabelo: { estilo: 'coque', cor: '#bdb8b0' } }],
];
// escultor, artesã e vendedora usam o corpo da classe mais parecida com o ofício
const CORPO = { escultor: 'guardiao', artesa: 'tecelao', vendedor: 'atirador' };
for (const [quem, cor, dir, ap] of MESTRES) {
  const v = B.visualDaClasse(quem, cor, ap); v.classe = CORPO[quem] || quem;
  const img = B.render(B.montar(v), Math.PI / 4);
  salvar(paraImg(dir === 'SW' ? B.espelhar(img) : img), 1, 'praca-' + quem, path.join(__dirname, 'boneco3d'));
}
