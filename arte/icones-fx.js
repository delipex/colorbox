// KROMATIKE: ícones pequenos dos efeitos e avisos (14x14), no lugar dos emojis do aparelho.
// Uso: node arte/icones-fx.js  → arte/ui/fx.png (uma faixa). A ordem é a de LISTA em src/icones.js.
const path = require('path');
const { Img, salvar } = require('./pixel-util');
const { pinta, disco, caixa, linha, poli, uniao, menos, anel, estrela } = require('./icones-tela');
const OURO = ['#8a5a1e', '#d9a43a', '#ffe79a'], COURO = ['#4a2a1a', '#8a5230', '#c08150'], PAPEL = ['#a8875a', '#e2cb98', '#fff3d0'], ACO = ['#5a6478', '#9aa7be', '#e6eefa'], ROXO = ['#5a2c98', '#9a5ce0', '#dcb2ff'], RUBRO = ['#8a1f22', '#d8403a', '#ff9474'],
  AZUL = ['#2a5ea8', '#5aa8ee', '#d4f0ff'], VERDE = ['#2c6a34', '#58b85a', '#bdf59a'], OSSO = ['#8d8296', '#d8d0dc', '#ffffff'], FOGO = ['#b02e18', '#f06a2c', '#ffc060'], CINZA = ['#5c5866', '#918c9c', '#cfcbd6'];
const chapa = (f, c) => [f, '', c, '', 1], raio = (n, x, y, r0, r1, e, g = 0) => uniao(...Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + g, c = Math.cos(a), s = Math.sin(a); return linha([x + c * r0, y + s * r0], [x + c * r1, y + s * r1], e, 0.3); }));
const gota = (x, y, r) => uniao(disco(x, y, r), poli([[x, y - r * 2.1], [x + r * 0.92, y - r * 0.3], [x - r * 0.92, y - r * 0.3]]));
const coracao = (x, y, e = 1) => uniao(disco(x - 2.5 * e, y - 1.6 * e, 2.7 * e), disco(x + 2.5 * e, y - 1.6 * e, 2.7 * e), poli([[x - 4.9 * e, y - 0.6 * e], [x + 4.9 * e, y - 0.6 * e], [x, y + 5 * e]]));
const chama = (x, y, h) => uniao(disco(x, y - h * 0.3, h * 0.32, h * 0.3), poli([[x + h * 0.06, y - h], [x + h * 0.33, y - h * 0.36], [x - h * 0.33, y - h * 0.32], [x - h * 0.2, y - h * 0.62]]));
const escudo = (x, y, e = 1) => poli([[x, y - 6 * e], [x + 5 * e, y - 4.4 * e], [x + 5 * e, y + 0.6 * e], [x, y + 6 * e], [x - 5 * e, y + 0.6 * e], [x - 5 * e, y - 4.4 * e]]);
const olho = poli([[0.8, 7], [4, 4.2], [7, 3.2], [10, 4.2], [13.2, 7], [10, 9.8], [7, 10.8], [4, 9.8]]), cabeca = (x, y, e = 1) => uniao(disco(x, y - 2.6 * e, 2.3 * e), poli([[x - 3.6 * e, y + 4.4 * e], [x - 2.6 * e, y + 0.8 * e], [x + 2.6 * e, y + 0.8 * e], [x + 3.6 * e, y + 4.4 * e]]));
const caveira = [[uniao(disco(7, 5.8, 5, 4.6), caixa(4.4, 8, 9.6, 12.4, 0.6)), ...OSSO], chapa(uniao(disco(5, 6.4, 1.25), disco(9, 6.4, 1.25), linha([6.1, 10.6], [6.1, 12.6], 0.3), linha([7.9, 10.6], [7.9, 12.6], 0.3)), '#1a1220')];
const espadas = [[linha([3, 11.4], [11.4, 2.6], 1), ...ACO], [linha([11, 11.4], [2.6, 2.6], 1), ...ACO], [uniao(linha([2, 8.6], [5.4, 12], 0.8), linha([12, 8.6], [8.6, 12], 0.8)), ...OURO]];
const FX = {
  espadas, caveira,
  grupo: [[cabeca(9.6, 6.4, 0.95), ...AZUL], [cabeca(4.8, 8.4, 0.95), ...OURO]],
  energia: [[poli([[8.6, 0.8], [2.8, 7.8], [6.4, 7.8], [5, 13.2], [11.4, 5.8], [7.6, 5.8]]), ...OURO]],
  escudo: [[escudo(7, 7), ...ACO], [escudo(7, 7, 0.55), ...AZUL]],
  chama: [[chama(7, 13.4, 12.4), ...FOGO], chapa(chama(7, 13, 6), '#fff0b0')],
  cadeado: [[menos(uniao(disco(7, 5, 3.6), caixa(3.4, 5, 10.6, 8)), uniao(disco(7, 5, 1.7), caixa(5.3, 5, 8.7, 8))), ...ACO], [caixa(2.4, 6.6, 11.6, 12.8, 0.8), ...OURO], chapa(uniao(disco(7, 9, 1), caixa(6.5, 9, 7.5, 11.4)), '#4a2a10')],
  olho: [[olho, ...OSSO], [disco(7, 7, 2.9), ...ROXO], chapa(disco(7, 7, 1.2), '#120c1a')],
  cego: [[olho, ...CINZA], chapa(disco(7, 7, 2.4), '#3a3644'), [linha([2, 12], [12, 2], 0.9), ...RUBRO]],
  estouro: [[estrela(7, 7, 6.4, 3, 8), ...FOGO], chapa(estrela(7, 7, 3.4, 1.8, 8), '#fff2b8')],
  aviso: [[poli([[7, 0.9], [13.4, 12.8], [0.6, 12.8]]), ...OURO], chapa(uniao(caixa(6.3, 4.6, 7.7, 8.8), disco(7, 10.8, 0.9)), '#3a2008')],
  gema: [[poli([[4, 1.8], [10, 1.8], [13.2, 5.6], [7, 13], [0.8, 5.6]]), ...AZUL], chapa(poli([[5, 5.6], [9, 5.6], [7, 11]]), '#d4f0ff')],
  livro: [[caixa(1.4, 2, 12.6, 12.6, 0.8), ...ROXO], [caixa(3, 1.4, 12, 11.2, 0.4), ...PAPEL], chapa(uniao(linha([5, 4], [10, 4], 0.4), linha([5, 6.4], [10, 6.4], 0.4), linha([5, 8.8], [8.4, 8.8], 0.4)), '#8c6a42')],
  pergaminho: [[caixa(3, 2, 11, 12), ...PAPEL], [uniao(linha([2.6, 2.2], [11.4, 2.2], 1.3), linha([2.6, 11.8], [11.4, 11.8], 1.3)), ...PAPEL], chapa(uniao(linha([5, 5.4], [9, 5.4], 0.4), linha([5, 7.6], [9, 7.6], 0.4)), '#8c6a42')],
  mira: [[uniao(anel(7, 7, 4.4, 0.8), linha([7, 0.8], [7, 3.4], 0.6), linha([7, 10.6], [7, 13.2], 0.6), linha([0.8, 7], [3.4, 7], 0.6), linha([10.6, 7], [13.2, 7], 0.6)), ...RUBRO], chapa(disco(7, 7, 1.2), '#ffd0b8')],
  vida: [[coracao(7, 7.4, 1.05), ...VERDE], chapa(uniao(caixa(6.3, 4.6, 7.7, 9.6), caixa(4.5, 6.4, 9.5, 7.8)), '#f4ffe8')],
  floco: [[uniao(raio(6, 7, 7, 0, 6.4, 0.75, Math.PI / 6), disco(7, 7, 2.2)), ...AZUL], chapa(disco(7, 7, 1), '#ffffff')],
  frasco: [[uniao(caixa(5.4, 1, 8.6, 6), disco(7, 9, 4.4)), ...ACO], [disco(7, 9.4, 3.2), ...VERDE], [caixa(4.6, 0.8, 9.4, 2.6, 0.4), ...COURO]],
  gelo: [[poli([[7, 1], [12.8, 4], [12.8, 10], [7, 13], [1.2, 10], [1.2, 4]]), ...AZUL], chapa(poli([[7, 1.8], [11.6, 4.2], [7, 6.6], [2.4, 4.2]]), '#e6f8ff'), chapa(linha([7, 6.6], [7, 12.4], 0.35), '#2a5ea8')],
  moeda: [[disco(7, 7, 5.8), ...OURO], [disco(7, 7, 3.4), '#8a5a1e', '#c08a2c', '#e8bc50'], chapa(poli([[7, 4.6], [9, 7], [7, 9.4], [5, 7]]), '#fff0b0')],
  brilho: [[poli([[7, 0.4], [8.6, 5.4], [13.6, 7], [8.6, 8.6], [7, 13.6], [5.4, 8.6], [0.4, 7], [5.4, 5.4]]), ...OURO], chapa(disco(7, 7, 1.4), '#ffffff')],
  passos: [[uniao(disco(4.4, 3.8, 2.1, 2.8), disco(4.6, 8, 1.3)), ...PAPEL], [uniao(disco(9.6, 7.6, 2.1, 2.8), disco(9.4, 11.8, 1.3)), ...PAPEL]],
  sangue: [[gota(7, 8.6, 4), ...RUBRO], chapa(disco(5.6, 8.4, 0.9, 1.4), '#ffd2c4')],
  agua: [[gota(7, 8.6, 4), ...AZUL], chapa(disco(5.6, 8.4, 0.9, 1.4), '#ffffff')],
  espiral: [[uniao(menos(anel(7, 7, 4.9, 0.95), caixa(7, 7, 14, 10)), anel(8, 7.6, 2.1, 0.8)), ...ROXO]],
  raiz: [[uniao(linha([7, 13], [7, 4], 1.1, 0.6), linha([7, 10], [2.6, 12.6], 0.8, 0.4), linha([7, 10], [11.4, 12.6], 0.8, 0.4)), ...COURO], [uniao(disco(4.4, 4.6, 2.9, 1.7), disco(9.8, 3.4, 2.9, 1.7)), ...VERDE]],
  sol: [[raio(8, 7, 7, 4, 6.5, 1), ...OURO], [disco(7, 7, 3.7), '#c08a26', '#ffd55c', '#fff8cc'], chapa(anel(7, 7, 1.9, 0.5), '#a8701c')],
  carta: [[caixa(0.8, 2.6, 13.2, 11.6, 0.8), ...PAPEL], [poli([[0.8, 2.6], [13.2, 2.6], [7, 8.2]]), '#a8875a', '#f3dfb0', '#fff8e0'], [disco(7, 7.6, 1.9), ...RUBRO]],
  trofeu: [[anel(7, 4.4, 5, 0.8, 2.4), ...OURO], [poli([[3.4, 1], [10.6, 1], [10, 6.4], [8, 8.4], [6, 8.4], [4, 6.4]]), ...OURO], [caixa(6.1, 8, 7.9, 11), ...OURO], [caixa(3.6, 10.8, 10.4, 13), ...COURO]],
  caixa: [[poli([[7, 1], [13, 3.8], [13, 10.4], [7, 13.2], [1, 10.4], [1, 3.8]]), ...COURO], chapa(poli([[7, 1.8], [12, 4], [7, 6.4], [2, 4]]), '#dca06a'), chapa(linha([7, 6.4], [7, 12.6], 0.4), '#4a2a1a')],
  picareta: [[linha([3, 12.4], [9.4, 4.4], 0.95), ...COURO], [menos(disco(8.6, 5.6, 6.2, 5), disco(6.4, 8, 6.4, 5.2)), ...ACO]],
  proibido: [[anel(7, 7, 5, 1.2), ...RUBRO], [linha([3.6, 3.6], [10.4, 10.4], 1.1), ...RUBRO]],
  tonto: [[anel(7, 9, 5.6, 0.8, 2.6), ...ROXO], [estrela(3.6, 4.6, 2.9, 1.3, 5), ...OURO], [estrela(10.4, 4, 2.9, 1.3, 5), ...OURO]],
  reflexo: [[escudo(5.6, 7, 0.95), ...ROXO], [uniao(linha([6, 7], [11, 3], 0.9), poli([[13.4, 1], [12.2, 5.6], [8.8, 2.2]])), ...OURO]],
  copias: [[cabeca(9.8, 7, 1.1), '#3c2466', '#6a4a96', '#9a7ac4'], [cabeca(4.6, 7, 1.1), ...ROXO]],
  vapor: [[uniao(disco(4, 5.6, 2.8), disco(8, 4.2, 3.2), disco(10.8, 6.6, 2.4), caixa(3, 5, 11, 8.4, 1)), ...CINZA], chapa(uniao(linha([4, 10.4], [3.4, 12.8], 0.55), linha([7.2, 10.4], [6.6, 12.8], 0.55), linha([10.4, 10.4], [9.8, 12.8], 0.55)), '#cfe8f8')],
  fonte: [[uniao(caixa(1.6, 9, 12.4, 12, 1), caixa(6, 5, 8, 10)), ...ACO], [uniao(linha([7, 5], [3.4, 2.6], 0.8), linha([3.4, 2.6], [2.6, 7.4], 0.7), linha([7, 5], [10.6, 2.6], 0.8), linha([10.6, 2.6], [11.4, 7.4], 0.7)), ...AZUL]],
  bandeira: [[linha([3, 1], [3, 13], 0.8), ...COURO], [poli([[3.8, 1.6], [12.8, 2.4], [10.2, 5], [12.8, 7.8], [3.8, 8.2]]), ...OURO]],
  bota: [[poli([[3, 1.4], [8, 1.4], [8, 7], [12.6, 9.2], [12.6, 12], [2.6, 12], [3, 7]]), ...COURO], [caixa(2.6, 1, 8.4, 3.4), ...OURO], chapa(caixa(2.4, 11.6, 13, 12.8), '#2a1810')],
  presente: [[caixa(1.6, 5, 12.4, 12.8, 0.4), ...RUBRO], [caixa(1, 3.8, 13, 6.6, 0.4), ...RUBRO], [uniao(caixa(6, 3.8, 8, 12.8), linha([7, 3.6], [4, 1.4], 1), linha([7, 3.6], [10, 1.4], 1)), ...OURO]],
  mochila: [[anel(7, 3, 2.6, 0.8), ...COURO], [caixa(2, 3, 12, 13, 2.4), ...COURO], [caixa(3.8, 7.6, 10.2, 12, 0.8), '#5e3620', '#a5683e', '#dca06a'], [caixa(6.2, 6.8, 7.8, 9), ...OURO]],
  girar: [[menos(anel(7, 7, 4.6, 1), poli([[7, 7], [14, 1], [14, 7.6]])), ...AZUL], [poli([[8.6, 6.8], [13.8, 6.8], [11.4, 2.6]]), ...AZUL]],
  martelo: [[linha([2.8, 12.4], [8, 6.4], 1.05), ...COURO], [poli([[5.2, 3.6], [8, 0.8], [13.2, 6], [10.4, 8.8]]), ...ACO]],
  pinheiro: [[caixa(6, 10, 8, 13), ...COURO], [uniao(poli([[7, 1], [10.4, 5.6], [3.6, 5.6]]), poli([[7, 3.4], [12.2, 11], [1.8, 11]])), ...VERDE], chapa(uniao(disco(5.4, 8.8, 0.8), disco(9, 7.4, 0.8)), '#ff6a5a')],
  baixa: [[poli([[5, 1.4], [9, 1.4], [9, 6.6], [12.6, 6.6], [7, 13], [1.4, 6.6], [5, 6.6]]), ...RUBRO]],
  ampulheta: [[uniao(poli([[3.4, 2.4], [10.6, 2.4], [7, 7.4]]), poli([[3.4, 11.6], [10.6, 11.6], [7, 6.6]])), ...ACO], chapa(uniao(poli([[5.2, 4.2], [8.8, 4.2], [7, 6.8]]), poli([[4.6, 11.4], [9.4, 11.4], [7, 9.4]])), '#ffd55c'), [uniao(caixa(2.4, 1, 11.6, 2.8), caixa(2.4, 11.2, 11.6, 13)), ...COURO]],
  pocao: [[uniao(caixa(5.2, 1.6, 8.8, 6), disco(7, 9, 4.7)), ...ACO], [disco(7, 9.3, 3.6), ...RUBRO], chapa(disco(5.4, 8.2, 0.9), '#ffe0d4'), [caixa(4.4, 0.6, 9.6, 2.6, 0.4), ...COURO]],
  mao: [[uniao(caixa(3.4, 6.4, 10, 12.8, 1.6), linha([4.2, 8], [3.6, 3], 0.75), linha([6.2, 7], [6, 1.6], 0.75), linha([8.2, 7], [8.4, 1.8], 0.75), linha([9.6, 8], [10.6, 3.4], 0.7), linha([9.6, 11], [12.6, 8], 0.8)), '#a8694a', '#e0a27c', '#ffd2ae']],
  festa: [[poli([[1, 13], [4.2, 5.4], [8.6, 9.8]]), ...OURO], [linha([6.4, 7.2], [9.6, 3.6], 0.6), ...RUBRO], chapa(uniao(disco(11.4, 2.4, 0.9), disco(5.4, 1.8, 0.9)), '#5aa8ee'), chapa(uniao(disco(12.4, 6.8, 0.9), disco(8.4, 1.2, 0.8)), '#58b85a'), chapa(uniao(disco(11.4, 10.6, 0.9), disco(2.4, 3.2, 0.8)), '#dcb2ff')],
};
if (require.main === module) {
  const n = Object.keys(FX).length, im = new Img(16 * n, 16);
  Object.values(FX).forEach((c, i) => pinta(im, i * 16 + 1, 1, 14, c)); salvar(im, 1, 'fx', path.join(__dirname, 'ui')); console.log(n, Object.keys(FX).join(' '));
}
module.exports = { FX };
