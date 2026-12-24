// KROMATIKE: sombra de chão dos monstros, calculada pelo formato de cada um (o corpo projetado de cima para baixo no chão).
// Troca só a sombra das imagens prontas, sem redesenhar o monstro. Uso: node arte/sombra-monstros.js todos | nome...
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { Img, salvar } = require('./pixel-util'), { MONSTROS } = require('./monstros'), B = require('../src/boneco');
const SI = 0.5, COR = [20, 16, 26], ANTIGA = 70, PERTO = 96, LONGE = 58;

function lerPng(arq) {
  const b = fs.readFileSync(arq), d = []; let i = 8, W, H, ct;
  while (i < b.length) { const n = b.readUInt32BE(i), t = b.toString('latin1', i + 4, i + 8); if (t === 'IHDR') { W = b.readUInt32BE(i + 8); H = b.readUInt32BE(i + 12); ct = b[i + 17]; } if (t === 'IDAT') d.push(b.subarray(i + 8, i + 8 + n)); i += 12 + n; }
  if (ct !== 6) throw Error(arq + ': esperava PNG RGBA');
  const r = zlib.inflateSync(Buffer.concat(d)), L = W * 4, o = new Img(W, H); let ant = Buffer.alloc(L);
  for (let y = 0; y < H; y++) {
    const f = r[y * (L + 1)], c = Buffer.from(r.subarray(y * (L + 1) + 1, (y + 1) * (L + 1)));
    for (let x = 0; x < L; x++) { const a = x > 3 ? c[x - 4] : 0, u = ant[x], q = x > 3 ? ant[x - 4] : 0, p = a + u - q, pa = Math.abs(p - a), pu = Math.abs(p - u), pq = Math.abs(p - q); c[x] = c[x] + [0, a, u, (a + u) >> 1, pa <= pu && pa <= pq ? a : pu <= pq ? u : q][f]; }
    for (let x = 0; x < W; x++) if (c[x * 4 + 3]) o.p[y * W + x] = [...c.subarray(x * 4, x * 4 + 4)];
    ant = c;
  }
  return o;
}

// Mapa { 'dx,dy': transparência } em volta do ponto do chão. Escura onde o corpo toca ou quase toca o chão, clara sob o que está no alto.
function pegada(tipo) {
  const ESC = MONSTROS[tipo].esc || B.DIM.ESC; // os chefões de raid têm mais pixels por medida
  const S = MONSTROS[tipo].f(), c = Math.SQRT1_2, R = Math.ceil((S.raio || 30) / ESC), topo = S.alto || 60, m = new Map();
  const lista = S.map(s => s.f), dist = p => { let d = 1e9; for (const f of lista) { const q = f(p); if (q < d) d = q; } return d; };
  for (let dy = -Math.ceil(R * SI); dy <= R * SI; dy++) for (let dx = -R; dx <= R; dx++) {
    const x = -(dx + 0.5) * ESC, z = (dy + 0.5) * ESC / SI, px = c * x - c * z, pz = c * x + c * z; // a imagem é espelhada
    for (let y = 0.1; y < topo;) { const d = dist([px, y, pz]); if (d < 0.05) { m.set(dx + ',' + dy, y < 7 ? PERTO : LONGE); break; } y += Math.max(d * 0.7, 0.35); }
  }
  return arrumar(m, MONSTROS[tipo].sombra[0]);
}

// Junta partes separadas numa sombra só, engrossa um pouco o contato e dá uma base oval a quem voa ou é fino.
function arrumar(m, raio) {
  let P = [...m].map(([k, a]) => [...k.split(',').map(Number), a]);
  const C = P.filter(p => p[2] === PERTO), alto = C.length < P.length * 0.07;
  if (!alto) { // asas e caudas longe do corpo não esticam a sombra
    const X = C.map(p => p[0]), Y = C.map(p => p[1]), a0 = Math.min(...X), a1 = Math.max(...X), b0 = Math.min(...Y), b1 = Math.max(...Y), mx = (a0 + a1) / 2, my = (b0 + b1) / 2, hx = (a1 - a0) / 2 + 6, hy = Math.max((b1 - b0) / 2 + 3, hx * 0.42);
    P = P.filter(p => ((p[0] - mx) / hx) ** 2 + ((p[1] - my) / hy) ** 2 < 1.25);
  }
  const xs = P.map(p => p[0]).sort((a, b) => a - b), ys = P.map(p => p[1]).sort((a, b) => a - b), q = (l, t) => l[Math.floor((l.length - 1) * t)] || 0;
  const cx = (q(xs, 0.06) + q(xs, 0.94)) / 2, cy = (q(ys, 0.06) + q(ys, 0.94)) / 2, rx = Math.max(raio * 0.8, (q(xs, 0.94) - q(xs, 0.06)) * (alto ? 0.42 : 0.3)), ry = rx * 0.46;
  const cheio = new Set(alto ? [] : P.map(p => p[0] + ',' + p[1]));
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) cheio.add(x + ',' + y);
  const D = []; for (let y = -4; y <= 4; y++) for (let x = -8; x <= 8; x++) if ((x / 8.4) ** 2 + (y / 4.3) ** 2 <= 1) D.push([x, y]);
  const gordo = new Set(); for (const k of cheio) { const [x, y] = k.split(',').map(Number); for (const [a, b] of D) gordo.add((x + a) + ',' + (y + b)); }
  const o = new Map();
  for (const k of gordo) { const [x, y] = k.split(',').map(Number); if (D.every(([a, b]) => gordo.has((x + a) + ',' + (y + b)))) o.set(k, LONGE); }
  // tapa buracos no meio da sombra
  const X = [...o.keys()].map(k => +k.split(',')[0]), Y = [...o.keys()].map(k => +k.split(',')[1]), l = Math.min(...X) - 1, r = Math.max(...X) + 1, t = Math.min(...Y) - 1, b = Math.max(...Y) + 1, fora = new Set([l + ',' + t]), fila = [[l, t]];
  while (fila.length) { const [x, y] = fila.pop(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + i, w = y + j, k = u + ',' + w; if (u >= l && u <= r && w >= t && w <= b && !o.has(k) && !fora.has(k)) { fora.add(k); fila.push([u, w]); } } }
  for (let y = t; y <= b; y++) for (let x = l; x <= r; x++) if (!o.has(x + ',' + y) && !fora.has(x + ',' + y)) o.set(x + ',' + y, LONGE);
  if (!alto) for (const [x, y, a] of P) if (a === PERTO) for (let b = -1; b <= 1; b++) for (let c = -2; c <= 2; c++) if (Math.abs(c) + Math.abs(b) * 2 < 4) o.set((x + c) + ',' + (y + b), PERTO);
  return o;
}

function trocar(img, origem, tipo) {
  const cx = Math.round(origem.ox * img.w), cy = Math.round(origem.oy * img.h), m = pegada(tipo);
  let x0 = 0, y0 = 0, x1 = img.w - 1, y1 = img.h - 1;
  for (const k of m.keys()) { const [dx, dy] = k.split(',').map(Number); x0 = Math.min(x0, cx + dx - 1); x1 = Math.max(x1, cx + dx + 1); y0 = Math.min(y0, cy + dy - 1); y1 = Math.max(y1, cy + dy + 1); }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, o = new Img(w, h);
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) { const p = img.p[y * img.w + x]; if (p && p[3] && !(p[3] >= ANTIGA - 1 && p[3] <= PERTO && p[0] < 40 && p[1] < 40 && p[2] < 50)) o.p[(y - y0) * w + x - x0] = p; }
  for (const [k, a] of m) { const [dx, dy] = k.split(',').map(Number), i = (cy + dy - y0) * w + cx + dx - x0; if (!o.p[i] || !o.p[i][3]) o.p[i] = [...COR, a]; }
  return { img: o, ox: +((origem.ox * img.w - x0) / w).toFixed(4), oy: +((origem.oy * img.h - y0) / h).toFixed(4), w, h };
}
module.exports = { lerPng, pegada, trocar };

if (require.main === module) {
  const PASTA = path.join(__dirname, 'monstros'), DADOS = path.join(__dirname, '..', 'src', 'monstros-arte.js'), A = process.argv.slice(2);
  const O = new Function(fs.readFileSync(DADOS, 'utf8') + ';return ARTE_MONSTROS;')(), lista = A[0] === 'todos' ? Object.keys(O) : A;
  for (const t of lista) {
    if (!MONSTROS[t]) { console.log('sem modelo:', t); continue; }
    const r = trocar(lerPng(path.join(PASTA, t + '.png')), O[t], t);
    salvar(r.img, 1, t, PASTA); O[t] = { ox: r.ox, oy: r.oy, w: r.w, h: r.h };
  }
  fs.writeFileSync(DADOS, `// gerado por arte/monstros.js: ponto do chão (pés) de cada imagem de monstro\nconst ARTE_MONSTROS = ${JSON.stringify(O)};\n`);
  console.log(lista.length, 'sombras trocadas');
}
