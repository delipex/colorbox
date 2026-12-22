// KROMATIKE: ícone do aplicativo (cristal alado + K), recortado da logo em pixel. Rodar depois de logo-kromatike.js.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { Img, salvar } = require('./pixel-util');
const pasta = path.join(__dirname, 'logo');
// lê o PNG gravado por pixel-util (RGBA, sem filtro de linha)
function ler(arq) {
  const b = fs.readFileSync(arq), w = b.readUInt32BE(16), h = b.readUInt32BE(20), dados = [];
  for (let i = 8; i < b.length;) { const n = b.readUInt32BE(i); if (b.toString('latin1', i + 4, i + 8) === 'IDAT') dados.push(b.subarray(i + 8, i + 8 + n)); i += n + 12; }
  const r = zlib.inflateSync(Buffer.concat(dados)), img = new Img(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 4 + 1) + 1 + x * 4; if (r[o + 3]) img.p[y * w + x] = [r[o], r[o + 1], r[o + 2], r[o + 3]]; }
  return img;
}
const logo = ler(path.join(pasta, 'kromatike.png'));
const K = { x: 0, y: 28, w: 27, h: 34 }, ASAS = { x: 46, y: 0, w: 78, h: 29 };
function icone(lado) {
  const img = new Img(lado, lado), m = lado / 2, topo = Math.round(m - 46);
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
    const d = Math.hypot(x - m, y - m) / lado, faixa = d < 0.3 ? 0 : d < 0.45 ? 1 : 2;
    img.set(x, y, ['#3a3044', '#2a2433', '#1c1c1f'][faixa]);
  }
  for (let y = 0; y < K.h * 2; y++) for (let x = 0; x < K.w * 2; x++) { const c = logo.get(K.x + (x >> 1), K.y + (y >> 1)); if (c) img.set(m - K.w + x, topo + 25 + y, c); }
  for (let y = 0; y < K.h * 2; y++) if (logo.get(K.x + K.w - 1, K.y + (y >> 1))) for (const a of [0, 1]) img.set(m + K.w + a, topo + 25 + y, "#120c06");
  for (let y = 0; y < ASAS.h; y++) for (let x = 0; x < ASAS.w; x++) { const c = logo.get(ASAS.x + x, ASAS.y + y); if (c) img.set(m - ASAS.w / 2 + x, topo + y, c); }
  return img;
}
salvar(icone(128), 4, 'app-512', pasta);
salvar(icone(96), 2, 'app-192', pasta);
salvar(icone(90), 2, 'app-180', pasta);
console.log('ok');
