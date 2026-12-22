// KROMATIKE: peças da interface em pixel (molduras de 9 partes para CSS border-image).
// Uso: node arte/ui.js  → arte/ui/moldura.png, slot.png, botao.png, botao-ativo.png, botao-ouro.png
const path = require('path');
const fs = require('fs');
const { Img, salvar } = require('./pixel-util');

const hex = (c) => { const n = parseInt(c.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, c.length > 7 ? parseInt(c.slice(7, 9), 16) : 255]; };
function nova(w, h) { const img = new Img(w, h); const px = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) img.p[y * w + x] = c ? hex(c) : null; }; return { img, px, w, h }; }

// moldura dos painéis: madeira escura por dentro, borda de ouro com luz em cima e sombra embaixo, rebites nos cantos
function moldura() {
  const T = nova(24, 24);
  let s = 7;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
    const borda = Math.min(x, y, 23 - x, 23 - y);
    let c;
    if (borda === 0) c = '#120c06';
    else if (borda === 1) c = (y <= 1 || x <= 1) ? '#f2dc96' : '#8a6424';
    else if (borda === 2) c = '#c99a32';
    else if (borda === 3) c = '#5a3f1a';
    else c = rnd() < 0.12 ? '#251e18' : rnd() < 0.1 ? '#1a1511' : '#1f1915';
    T.px(x, y, c);
  }
  // cantos recortados (sem pixel na ponta) e rebites
  for (const [x, y] of [[0, 0], [23, 0], [0, 23], [23, 23]]) T.px(x, y, null);
  for (const [x, y] of [[4, 4], [19, 4], [4, 19], [19, 19]]) { T.px(x, y, '#e8cf7c'); T.px(x + 1, y + 1, '#6a4a1a'); }
  return T.img;
}
// encaixe da habilidade: pedra escura afundada
function slot() {
  const T = nova(12, 12);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
    const borda = Math.min(x, y, 11 - x, 11 - y);
    let c = '#141110';
    if (borda === 0) c = '#0a0806';
    else if (borda === 1) c = (y === 1 || x === 1) ? '#2c2620' : '#4a4036';
    else if (borda === 2) c = '#0f0c0a';
    T.px(x, y, c);
  }
  for (const [x, y] of [[0, 0], [11, 0], [0, 11], [11, 11]]) T.px(x, y, null);
  return T.img;
}
// botão: placa de bronze com relevo
function botao(ativo) {
  const T = nova(12, 12);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
    const borda = Math.min(x, y, 11 - x, 11 - y);
    let c;
    if (borda === 0) c = '#120c06';
    else if (borda === 1) c = (y === 1 || x === 1) ? (ativo ? '#fff0c0' : '#c9a75e') : (ativo ? '#8a6424' : '#4e3a1c');
    else c = ativo ? (y < 6 ? '#5a4626' : '#4a3a20') : (y < 6 ? '#3a3026' : '#2a231c');
    T.px(x, y, c);
  }
  for (const [x, y] of [[0, 0], [11, 0], [0, 11], [11, 11]]) T.px(x, y, null);
  return T.img;
}

// botão principal: placa de ouro polido, para a ação mais importante da tela
function botaoOuro() {
  const T = nova(12, 12);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
    const borda = Math.min(x, y, 11 - x, 11 - y);
    let c = y < 5 ? '#f2c14e' : y < 6 ? '#e6b040' : '#d69a34';
    if (borda === 0) c = '#120c06';
    else if (borda === 1) c = (y === 1 || x === 1) ? '#fff0c0' : '#7a4a18';
    T.px(x, y, c);
  }
  for (const [x, y] of [[0, 0], [11, 0], [0, 11], [11, 11]]) T.px(x, y, null);
  return T.img;
}

if (require.main === module) {
  const PASTA = path.join(__dirname, 'ui');
  fs.mkdirSync(PASTA, { recursive: true });
  salvar(moldura(), 1, 'moldura', PASTA);
  salvar(slot(), 1, 'slot', PASTA);
  salvar(botao(false), 1, 'botao', PASTA);
  salvar(botao(true), 1, 'botao-ativo', PASTA);
  salvar(botaoOuro(), 1, 'botao-ouro', PASTA);
  console.log('ok');
}
