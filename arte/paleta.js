const fs = require('fs');
const zlib = require('zlib');
// ---------- PNG com paleta (corte mediano), bem menor que o colorido ----------
function salvarPaleta(img, arq, n = 255) {
  const cont = new Map();
  const vazio = (p) => !p || !p[3]; // pixel transparente: uma cor a mais no fim da paleta
  for (const p of img.p) { if (vazio(p)) continue; const k = (p[0] >> 2) << 12 | (p[1] >> 2) << 6 | (p[2] >> 2); cont.set(k, (cont.get(k) || 0) + 1); }
  let caixas = [[...cont].map(([k, q]) => ({ c: [(k >> 12 & 63) * 4 + 2, (k >> 6 & 63) * 4 + 2, (k & 63) * 4 + 2], q, k }))];
  const faixa = cx => { let m = 0, e = 0; for (let i = 0; i < 3; i++) { let a = 255, b = 0; for (const p of cx) { a = Math.min(a, p.c[i]); b = Math.max(b, p.c[i]); } if (b - a > m) { m = b - a; e = i; } } return [m, e]; };
  const peso = cx => faixa(cx)[0] * Math.sqrt(cx.reduce((s, p) => s + p.q, 0));
  let notas = caixas.map(peso);
  while (caixas.length < n) {
    const i = notas.indexOf(Math.max(...notas)); if (caixas[i].length < 2) break;
    const cx = caixas[i], e = faixa(cx)[1]; cx.sort((a, b) => a.c[e] - b.c[e]);
    const tot = cx.reduce((s, p) => s + p.q, 0); let s = 0, j = 0; while (j < cx.length - 1 && s + cx[j].q <= tot / 2) s += cx[j++].q; j = Math.max(1, j);
    const a = cx.slice(0, j), b = cx.slice(j); caixas[i] = a; caixas.push(b); notas[i] = a.length > 1 ? peso(a) : 0; notas.push(b.length > 1 ? peso(b) : 0);
  }
  const temVazio = img.p.some(vazio), pal = Buffer.alloc((caixas.length + (temVazio ? 1 : 0)) * 3), indice = new Map();
  caixas.forEach((cx, i) => { const t = cx.reduce((s, p) => s + p.q, 0); for (let e = 0; e < 3; e++) pal[i * 3 + e] = Math.round(cx.reduce((s, p) => s + p.c[e] * p.q, 0) / t); for (const p of cx) indice.set(p.k, i); });
  const raw = Buffer.alloc((img.w + 1) * img.h);
  img.p.forEach((p, i) => { raw[Math.floor(i / img.w) * (img.w + 1) + 1 + i % img.w] = vazio(p) ? caixas.length : indice.get((p[0] >> 2) << 12 | (p[1] >> 2) << 6 | (p[2] >> 2)); });
  const crcT = Array.from({ length: 256 }, (_, k) => { let c = k; for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const bloco = (t, d) => { const td = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), f = Buffer.alloc(4); l.writeUInt32BE(d.length); let c = 0xffffffff; for (const b of td) c = crcT[(c ^ b) & 255] ^ (c >>> 8); f.writeUInt32BE((c ^ 0xffffffff) >>> 0); return Buffer.concat([l, td, f]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(img.w, 0); ih.writeUInt32BE(img.h, 4); ih[8] = 8; ih[9] = 3;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', ih), bloco('PLTE', pal), ...(temVazio ? [bloco('tRNS', Buffer.from([...caixas.map(() => 255), 0]))] : []), bloco('IDAT', zlib.deflateSync(raw, { level: 9 })), bloco('IEND', Buffer.alloc(0))]);
  fs.writeFileSync(arq, png); return png.length;
}
module.exports = { salvarPaleta };
