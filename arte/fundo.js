// PRIZMAK: fundo da tela de entrada, montado com o chão, as construções e as criaturas do próprio jogo.
// O reino cinza no meio e as quatro regiões recuperando a cor nas pontas.
// (o leitor de PNG daqui também serve às correções de arte)
// Uso: node arte/fundo.js  → arte/ui/fundo-entrada.png (960 x 540, paleta de até 255 cores)
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { Img } = require('./pixel-util');
const { cinza, ladrilho } = require('./cenario');

const W = 960, H = 540, CX = W / 2, CY = H / 2, TW = 64, LINHA = 27;
const lerJs = (arq, nome) => new Function(fs.readFileSync(path.join(__dirname, '../src', arq), 'utf8') + ';return ' + nome)();
const CEN = lerJs('cenario-arte.js', 'ARTE_CENARIO'), MON = lerJs('monstros-arte.js', 'ARTE_MONSTROS');

function lerPng(arq) {
  const b = fs.readFileSync(arq), w = b.readUInt32BE(16), h = b.readUInt32BE(20), partes = [];
  if (b[24] !== 8 || b[25] !== 6) throw Error('PNG fora do padrão: ' + arq);
  for (let o = 8; o < b.length;) { const n = b.readUInt32BE(o), t = b.toString('latin1', o + 4, o + 8); if (t === 'IDAT') partes.push(b.subarray(o + 8, o + 8 + n)); o += 12 + n; }
  const r = zlib.inflateSync(Buffer.concat(partes)), L = w * 4, px = Buffer.alloc(L * h), img = new Img(w, h);
  for (let y = 0; y < h; y++) {
    const f = r[y * (L + 1)];
    for (let i = 0; i < L; i++) {
      const a = i > 3 ? px[y * L + i - 4] : 0, c = y ? px[(y - 1) * L + i] : 0, d = y && i > 3 ? px[(y - 1) * L + i - 4] : 0;
      const pa = Math.abs(c - d), pb = Math.abs(a - d), pc = Math.abs(a + c - 2 * d);
      px[y * L + i] = r[y * (L + 1) + 1 + i] + (f === 1 ? a : f === 2 ? c : f === 3 ? (a + c) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? c : d) : 0);
    }
  }
  for (let i = 0; i < w * h; i++) if (px[i * 4 + 3]) img.p[i] = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2], px[i * 4 + 3]];
  return img;
}
let semente = 20261222;
const rnd = () => { semente = (Math.imul(semente, 1664525) + 1013904223) >>> 0; return semente / 4294967296; };

// ---------- quanto de cor existe em cada ponto (0 = reino cinza, 1 = cor inteira) ----------
const onda = (x, y) => Math.sin(x * 0.031 + 1.3) * 0.05 + Math.sin(y * 0.043 + x * 0.017) * 0.05;
const corEm = (x, y) => Math.max(0, Math.min(1, (Math.hypot((x - CX) / 345, (y - CY) / 215) + onda(x, y) - 0.72) / 0.3));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const temCor = (x, y, chaoY = y) => corEm(x, chaoY) > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

const tela = new Img(W, H);
function colar(viva, morta, dx, dy, chaoY) {
  for (let y = 0; y < viva.h; y++) for (let x = 0; x < viva.w; x++) {
    const X = Math.round(dx) + x, Y = Math.round(dy) + y;
    const p = (temCor(X, Y, chaoY == null ? Y : chaoY) ? viva : morta).get(x, y);
    if (p) tela.set(X, Y, p);
  }
}

// ---------- chão ----------
const REGIOES = {
  rubro: { chao: 'brasa', extra: 'lava' }, aureo: { chao: 'campo', extra: 'trigo' },
  anil: { chao: 'neve', extra: 'gelo' }, violeta: { chao: 'musgo', extra: 'pantano' },
};
const regiaoEm = (x, y) => (y + Math.sin(x * 0.02) * 14 < CY ? (x + Math.sin(y * 0.05) * 16 < CX ? 'rubro' : 'aureo') : (x + Math.sin(y * 0.05) * 16 < CX ? 'anil' : 'violeta'));
// manchas de lava, trigo, mar e pântano; praças e caminhos calçados
const MANCHAS = [['rubro', 40, 40, 95, 46], ['rubro', 330, 28, 60, 26], ['aureo', 905, 205, 95, 44], ['aureo', 610, 30, 70, 30], ['anil', 60, 505, 190, 62], ['anil', 330, 520, 90, 30], ['violeta', 900, 330, 80, 30], ['violeta', 640, 520, 90, 30]];
const PRACAS = [[190, 120, 92, 40, 'rua'], [770, 125, 105, 44, 'calcario'], [225, 395, 88, 36, 'tabuas'], [770, 425, 95, 40, 'ardosia']];
const CAMINHOS = [[CX, CY, 190, 120, 'rua'], [CX, CY, 770, 125, 'calcario'], [CX, CY, 225, 395, 'tabuas'], [CX, CY, 770, 425, 'ardosia']];
const distSeg = (x, y, [ax, ay, bx, by]) => { const vx = bx - ax, vy = (by - ay) * 1.7, wx = x - ax, wy = (y - ay) * 1.7, t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / (vx * vx + vy * vy))); return Math.hypot(wx - vx * t, wy - vy * t); };
const ocupado = (x, y) => PRACAS.some(([a, b, rx, ry]) => Math.hypot((x - a) / rx, (y - b) / ry) < 1) || CAMINHOS.some(c => distSeg(x, y, c) < 34) || MANCHAS.some(([, a, b, rx, ry]) => Math.hypot((x - a) / rx, (y - b) / ry) < 1.05);
function temaEm(x, y) {
  for (const [a, b, rx, ry, t] of PRACAS) if (Math.hypot((x - a) / rx, (y - b) / ry) < 1) return t;
  for (const c of CAMINHOS) if (distSeg(x, y, c) < 27) return Math.hypot((x - CX) / 330, (y - CY) / 200) < 0.72 ? 'terra' : c[4];
  for (const [r, a, b, rx, ry] of MANCHAS) if (Math.hypot((x - a) / rx, (y - b) / ry) < 1) return REGIOES[r].extra;
  if (Math.hypot((x - CX) / 330, (y - CY) / 200) < 0.7) return rnd() < 0.3 ? 'bosque' : 'campo';
  return REGIOES[regiaoEm(x, y)].chao;
}
const cache = {};
const chao = (tema, v) => cache[tema + v] ??= (() => { const viva = ladrilho(tema, v); return { viva, morta: cinza(viva, 0.82) }; })();
for (let l = -1; l * LINHA < H + 40; l++) for (let c = -1; c * TW < W + 80; c++) {
  const x = (c + (l & 1 ? 0.5 : 0)) * TW, y = l * LINHA, t = chao(temaEm(x, y), Math.floor(rnd() * 3));
  colar(t.viva, t.morta, x - TW / 2, y - 18);
}

// ---------- construções, plantas e criaturas (x, y do pé) ----------
const pecas = [];
const por = (nome, x, y, tipo = 'cenario') => pecas.push({ nome, x, y, tipo });
// Brasaforte
por('casa_b', 150, 92); por('casa_a', 246, 108); por('casa_a', 84, 176); por('casa_b', 318, 64); por('portal_rubro', 178, 160); por('veio_rubro', 292, 152);
por('golem_brasa', 60, 250, 'monstros'); por('salamandra', 232, 178, 'monstros'); por('cao_brasa', 118, 226, 'monstros');
// Solária
por('templo', 780, 116); por('casa_sol_b', 684, 82); por('casa_sol_a', 880, 122); por('casa_sol_a', 600, 60); por('portal_aureo', 744, 172); por('veio_ambar', 662, 146);
por('grifo_dourado', 868, 232, 'monstros'); por('falcao_solar', 700, 214, 'monstros');
// Maré Funda
por('farol', 92, 408); por('casa_mar_b', 186, 382); por('casa_mar_a', 276, 408); por('casa_mar_a', 338, 486); por('portal_anil', 216, 446); por('veio_sal', 128, 442);
por('caranguejo', 60, 446, 'monstros'); por('serpente_gelo', 150, 508, 'monstros');
// Vespéria
por('torre_vesp', 848, 416); por('casa_vesp_b', 752, 398); por('casa_vesp_a', 664, 432); por('casa_vesp_a', 612, 498); por('portal_violeta', 778, 460); por('veio_ametista', 860, 470);
por('cogumelo_esporo', 700, 500, 'monstros'); por('mariposa', 906, 388, 'monstros');
// quem anda entre o cinza e a cor
por('guardiao-neutro-SE', 268, 238, 'boneco3d'); por('atirador-neutro-SW', 704, 330, 'boneco3d'); por('lamina-neutro-SW', 688, 262, 'boneco3d'); por('tecelao-neutro-SE', 292, 318, 'boneco3d');
por('desbotado', 336, 282, 'monstros'); por('desbotado', 634, 300, 'monstros'); por('borrao', 420, 72, 'monstros'); por('borrao', 534, 486, 'monstros'); por('lobo_desbotado', 470, 494, 'monstros'); por('desbotado', 500, 60, 'monstros');
// mata espalhada
const MATA = { rubro: ['arvore_queimada', 'rocha_brasa', 'arvore_queimada', 'pedra_b'], aureo: ['arvore_ouro', 'pedra_sol', 'arvore_ouro', 'trigo', 'trigo'], anil: ['pinho_neve', 'pinho_neve', 'pedra_gelo'], violeta: ['cogumelo', 'pedra_ametista', 'cogumelinhos', 'cogumelo'], cinza: ['arvore_a', 'arvore_b', 'arvore_b', 'pedra_a', 'grama', 'grama'] };
for (let i = 0, n = 0; i < 4000 && n < 82; i++) {
  const x = rnd() * (W + 40) - 20, y = 24 + rnd() * (H + 30), meio = Math.hypot((x - CX) / 330, (y - CY) / 200) < 0.74;
  if (ocupado(x, y)) continue;
  const lista = MATA[meio ? 'cinza' : regiaoEm(x, y)], nome = lista[Math.floor(rnd() * lista.length)];
  const pequeno = /grama|trigo|pedra_b|cogumelinhos/.test(nome), folga = pequeno ? 24 : 46;
  if (pecas.some(p => Math.hypot(p.x - x, (p.y - y) * 1.6) < folga || (!pequeno && p.tipo !== 'cenario' && Math.abs(p.x - x) < 44 && y > p.y && y - p.y < 90))) continue;
  if (!pequeno && pecas.some(p => /casa|templo|torre|farol|portal/.test(p.nome) && Math.abs(p.x - x) < 52 && y > p.y - 12 && y - p.y < 84)) continue;
  por(nome, x, y); n++;
}
pecas.sort((a, b) => a.y - b.y);
for (const p of pecas) {
  const viva = lerPng(path.join(__dirname, p.tipo, p.nome + '.png'));
  const morta = p.tipo === 'cenario' ? lerPng(path.join(__dirname, 'cenario', p.nome + '_cinza.png')) : cinza(viva, p.tipo === 'boneco3d' ? 0.25 : 0.8);
  const a = p.tipo === 'cenario' ? CEN[p.nome] : p.tipo === 'monstros' ? MON[p.nome] : { ox: 0.5, oy: 0.905 };
  colar(viva, morta, p.x - viva.w * a.ox, p.y - viva.h * a.oy, Math.round(p.y));
}

// ---------- fim de tarde: tudo um tom mais fundo, com luz perto dos portais e janelas ----------
const LUZES = pecas.filter(p => /portal|casa|templo|torre|farol/.test(p.nome)).map(p => {
  const c = /rubro|casa_[ab]$/.test(p.nome) ? [255, 130, 60] : /sol|aureo|templo/.test(p.nome) ? [255, 210, 110] : /mar|anil|farol/.test(p.nome) ? [120, 200, 255] : [180, 120, 255];
  return { x: p.x, y: p.y - 18, r: /portal|farol|templo|torre/.test(p.nome) ? 84 : 58, c, f: /portal/.test(p.nome) ? 0.34 : 0.22 };
});
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const p = tela.p[y * W + x] || [30, 28, 40, 255];
  const borda = Math.hypot((x - CX) / (W * 0.62), (y - CY) / (H * 0.68)), esc = 0.86 - Math.max(0, borda - 0.62) * 0.5;
  let r = p[0] * esc * 0.95, g = p[1] * esc * 0.93, b = p[2] * esc * 1.04;
  for (const l of LUZES) {
    const d = Math.hypot(x - l.x, (y - l.y) * 1.5) / l.r; if (d >= 1) continue;
    const k = Math.floor((1 - d) * 5 + BAYER[(y & 3) * 4 + (x & 3)] / 16) / 5 * l.f * corEm(x, y);
    r += (l.c[0] * (0.35 + r / 255)) * k * 0.8; g += (l.c[1] * (0.35 + g / 255)) * k * 0.8; b += (l.c[2] * (0.35 + b / 255)) * k * 0.8;
  }
  tela.p[y * W + x] = [Math.min(255, r), Math.min(255, g), Math.min(255, b), 255];
}

// ---------- PNG com paleta (corte mediano), bem menor que o colorido ----------
function salvarPaleta(img, arq, n = 255) {
  const cont = new Map();
  for (const p of img.p) { const k = (p[0] >> 2) << 12 | (p[1] >> 2) << 6 | (p[2] >> 2); cont.set(k, (cont.get(k) || 0) + 1); }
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
  const pal = Buffer.alloc(caixas.length * 3), indice = new Map();
  caixas.forEach((cx, i) => { const t = cx.reduce((s, p) => s + p.q, 0); for (let e = 0; e < 3; e++) pal[i * 3 + e] = Math.round(cx.reduce((s, p) => s + p.c[e] * p.q, 0) / t); for (const p of cx) indice.set(p.k, i); });
  const raw = Buffer.alloc((img.w + 1) * img.h);
  img.p.forEach((p, i) => { raw[Math.floor(i / img.w) * (img.w + 1) + 1 + i % img.w] = indice.get((p[0] >> 2) << 12 | (p[1] >> 2) << 6 | (p[2] >> 2)); });
  const crcT = Array.from({ length: 256 }, (_, k) => { let c = k; for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const bloco = (t, d) => { const td = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), f = Buffer.alloc(4); l.writeUInt32BE(d.length); let c = 0xffffffff; for (const b of td) c = crcT[(c ^ b) & 255] ^ (c >>> 8); f.writeUInt32BE((c ^ 0xffffffff) >>> 0); return Buffer.concat([l, td, f]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(img.w, 0); ih.writeUInt32BE(img.h, 4); ih[8] = 8; ih[9] = 3;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', ih), bloco('PLTE', pal), bloco('IDAT', zlib.deflateSync(raw, { level: 9 })), bloco('IEND', Buffer.alloc(0))]);
  fs.writeFileSync(arq, png); return png.length;
}
for (const p of tela.p) for (let i = 0; i < 3; i++) p[i] = Math.max(0, Math.round(p[i]));
console.log('ok', salvarPaleta(tela, path.join(__dirname, 'ui', 'fundo-entrada.png')), 'bytes', pecas.length, 'peças');
