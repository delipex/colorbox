// KROMATIKE: utilidades de pixel (imagem em memória, mistura de cores e gravação de PNG), sem dependências.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function hex(c) {
  const n = parseInt(c.slice(1, 7), 16);
  const a = c.length > 7 ? parseInt(c.slice(7, 9), 16) : 255;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
}
function toHex(r, g, b) {
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
function mix(a, b, t) {
  const x = hex(a), y = hex(b);
  return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
}

class Img {
  constructor(w, h) { this.w = w; this.h = h; this.p = new Array(w * h).fill(null); }
  get(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null; return this.p[y * this.w + x]; }
  set(x, y, c) {
    x = Math.round(x); y = Math.round(y);
    if (!c || x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const s = typeof c === 'string' ? hex(c) : c;
    const i = y * this.w + x, d = this.p[i];
    if (s[3] >= 255 || !d) { this.p[i] = s.slice(); return; }
    const a = s[3] / 255;
    this.p[i] = [d[0] * (1 - a) + s[0] * a, d[1] * (1 - a) + s[1] * a, d[2] * (1 - a) + s[2] * a, Math.max(d[3], s[3])];
  }
  blit(o, dx, dy) { for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) { const p = o.get(x, y); if (p) this.set(dx + x, dy + y, p); } }
}

const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(tipo, dados) {
  const len = Buffer.alloc(4); len.writeUInt32BE(dados.length);
  const td = Buffer.concat([Buffer.from(tipo), dados]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function salvar(img, escala, nome, pasta) {
  const W = img.w * escala, H = img.h * escala;
  const raw = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W * 4 + 1)] = 0;
    for (let x = 0; x < W; x++) {
      const p = img.get(Math.floor(x / escala), Math.floor(y / escala));
      const o = y * (W * 4 + 1) + 1 + x * 4;
      if (p) { raw[o] = p[0]; raw[o + 1] = p[1]; raw[o + 2] = p[2]; raw[o + 3] = p[3]; }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.mkdirSync(pasta, { recursive: true });
  fs.writeFileSync(path.join(pasta, nome + '.png'), png);
}
module.exports = { Img, hex, mix, salvar };
