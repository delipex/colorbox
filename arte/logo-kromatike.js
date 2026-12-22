// KROMATIKE: logo em pixel (cristal com asas e o nome em ouro).
// Uso: node arte/logo-kromatike.js  → arte/logo/kromatike.png (mostrar em múltiplos inteiros do tamanho)
const path = require('path');
const { Img, salvar } = require('./pixel-util');

const W = 172, H = 68, E = 1 / 3, img = new Img(W, H);
const FUNDO = '#120c06';
// polígonos no desenho de 512 de largura; cada forma pode ter furos
const dentroDe = (formas, x, y) => {
  let d = false;
  for (const P of formas) for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) d = !d;
  }
  return d;
};
function mascara(formas, dx = 0, dy = 1, limite = 0.5) {
  const m = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let n = 0;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (dentroDe(formas, (x + (i + .5) / 4 - dx) / E, (y + (j + .5) / 4 - dy) / E)) n++;
    if (n >= limite * 16) m[y * W + x] = 1;
  }
  return m;
}
const em = (m, x, y) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x];
function contorno(m, cor, cheio = true) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (em(m, x, y)) continue;
    let v = em(m, x - 1, y) || em(m, x + 1, y) || em(m, x, y - 1) || em(m, x, y + 1);
    if (cheio) v = v || em(m, x - 1, y - 1) || em(m, x + 1, y - 1) || em(m, x - 1, y + 1) || em(m, x + 1, y + 1);
    if (v) img.set(x, y, cor);
  }
}
// metal em faixas duras, com luz na borda de cima e sombra na de baixo
function metal(m, y0, y1, tons) {
  const [luz, a, b, c, d, sombra] = tons;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!em(m, x, y)) continue;
    const t = (y - y0) / (y1 - y0);
    let cor = t < .28 ? a : t < .5 ? b : t < .8 ? c : d;
    if (!em(m, x, y - 1) || (!em(m, x - 1, y) && t < .5)) cor = luz;
    else if (!em(m, x, y + 1) || (!em(m, x + 1, y) && t >= .5)) cor = sombra;
    img.set(x, y, cor);
  }
}
const OURO = ['#fff6cc', '#ffe08a', '#f2c14e', '#c98a2e', '#e0a53e', '#7a4a18'];

// asas: três penas de cada lado
const PENAS = [
  [[222, 62], [176, 50], [126, 18], [138, 42], [160, 58], [222, 78]],
  [[222, 74], [178, 64], [146, 50], [158, 66], [180, 76], [222, 86]],
  [[222, 84], [190, 80], [166, 72], [180, 86], [200, 92], [222, 94]],
];
const espelho = (P) => P.map(([x, y]) => [512 - x, y]);
for (const P of PENAS) for (const lado of [P, espelho(P)]) {
  const m = mascara([lado]);
  contorno(m, FUNDO);
  const ys = lado.map((p) => p[1] * E + 1);
  metal(m, Math.min(...ys), Math.max(...ys), OURO);
}
// cristal: aro de ouro e facetas nas cores do reino
const losango = [[256, 0], [302, 50], [256, 108], [210, 50]];
const aro = mascara([losango]); contorno(aro, FUNDO); metal(aro, 1, 37, OURO);
const F = (pts, cor) => { const m = mascara([pts]); for (let i = 0; i < m.length; i++) if (m[i]) img.set(i % W, (i / W) | 0, cor); };
F([[256, 9], [293, 50], [256, 97], [219, 50]], FUNDO);
F([[256, 13], [222, 50], [245, 47]], '#e8505a'); F([[256, 13], [245, 47], [267, 47]], '#ffd166');
F([[256, 13], [267, 47], [290, 50]], '#58d0f0'); F([[222, 50], [245, 47], [256, 93]], '#a8325a');
F([[290, 50], [267, 47], [256, 93]], '#3a78e0'); F([[245, 47], [267, 47], [256, 93]], '#8a52e8');
F([[256, 13], [245, 47], [253, 47]], '#fff2b8'); F([[245, 47], [251, 47], [256, 93]], '#c8a0ff');
// brilho em cruz no centro
const cx = 85, cy = 16;
for (let k = -4; k <= 4; k++) { const cor = Math.abs(k) < 3 ? '#ffffff' : '#ffe9ff'; img.set(cx + k, cy, cor); img.set(cx + 1, cy + k, cor); }
for (const [a, b] of [[0, -1], [0, 1], [2, -1], [2, 1]]) img.set(cx + a, cy + b, '#ffffff');

// letras: cada uma no seu espaço (altura 86 a 183), postas lado a lado e apertadas para caber na largura
const GLIFOS = {
  K: [76, 'M0 91H31L25 100V121L53 96L46 86H90L75 98L49 124L70 154L84 183L52 170L29 136V157L31 165H0L6 157V100Z'],
  k: [77, 'M0 91H31L25 100V121L50 97L45 91H80L68 101L49 124L66 150L79 166H54L29 136V157L31 165H0L6 157V100Z'],
  R: [70, 'M0 91H51L63 103V125L52 136L71 166H45L29 139H23V160L28 166H2L6 159V99ZM23 106V124H40L44 120V110L40 106Z'],
  O: [64, 'M14 91H46L60 105V151L46 165H14L0 151V105ZM21 109V147L25 151H36L40 147V109L36 105H25Z'],
  M: [80, 'M0 94H20L40 120L60 94H80L76 101V157L81 164H52L58 157V123L40 146L21 123V157L26 164H0L4 157V101Z'],
  A: [63, 'M0 165L22 99L17 92H51L47 99L69 165H45L48 159L44 147H23L19 159L22 165ZM27 133H40L33 111Z'],
  T: [61, 'M0 91H60V113L52 107H41V157L46 165H14L19 157V107H8L0 113Z'],
  I: [34, 'M0 93H31L25 101V157L31 164H0L6 157V101Z'],
  E: [54, 'M0 91H52V112L45 107H25V119H40L45 115V139L40 135H25V149H46L54 144V165H0L6 157V99Z'],
};
const ORDEM = 'KROMATIkE', LARGO = 494 / [...ORDEM].reduce((s, l) => s + GLIFOS[l][0], 0);
let caneta = 11;
const formas = [...ORDEM].flatMap((l) => {
  const [avanco, desenho] = GLIFOS[l], x0 = caneta; caneta += avanco * LARGO;
  return desenho.split('Z').filter(Boolean).map((s) => {
    const P = []; let x = 0, y = 0;
    for (const [, c, n] of s.matchAll(/([MLHV])([^MLHV]*)/g)) { const v = n.trim().split(/[ ,]+/).map(Number); if (c === 'H') x = v[0]; else if (c === 'V') y = v[0]; else [x, y] = v; P.push([x0 + x * LARGO, y]); }
    return P;
  });
});
const letras = mascara(formas, 0.6, 2);
const gorda = letras.slice();
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!em(letras, x, y)) for (const [a, b] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2]]) if (em(letras, x - a, y - b)) gorda[y * W + x] = 1;
contorno(gorda, FUNDO);
for (let i = 0; i < gorda.length; i++) if (gorda[i]) img.set(i % W, (i / W) | 0, em(letras, i % W, ((i / W) | 0) - 2) && !letras[i] ? '#4a2a10' : FUNDO);
metal(letras, 31, 58, OURO);

salvar(img, 1, 'kromatike', path.join(__dirname, 'logo'));
if (process.argv[2]) salvar(img, 4, 'logo-4x', process.argv[2]);
console.log('ok');
