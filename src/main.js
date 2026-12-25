/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE - MMORPG
// Um personagem andando num mapa isométrico com formas simples.
// O mundo é cinza (ele perdeu as cores); só o jogador tem cor.

const TILE_W = 64;          // largura do hexágono
const TILE_H = 36;          // altura do hexágono (achatado, visto de cima em ângulo)
const LINHA_H = 27;         // distância vertical entre fileiras (3/4 da altura)
const STEP_MS = 160;        // tempo para andar uma casa
const OUTRO_RESPIRO = 200;  // respiro que emenda os passos dos outros jogadores

// ---------- Utilidades ----------

// Pixels da tela por pixel CSS (limitado a 2x para manter FPS alto em celulares 3x sem perder nitidez em pixel art)
const DPR = () => Math.min(2, window.devicePixelRatio || 1);
// Zoom inteiro em pixels reais da tela, o mais perto do tamanho desejado (em pixels CSS)
function zoomInteiro(desejado) { return Math.max(1, Math.round(desejado * DPR())); }
const celular = () => window.innerWidth < 760;
// Zoom do mapa conforme a tela: ~6 casas na largura do celular em pé, ~12 no computador (sempre inteiro)
function zoomDoMundo() {
  const w = window.innerWidth * DPR(), h = window.innerHeight * DPR(), retrato = h > w;
  const z = Math.min(w / ((retrato ? 6 : 12) * TILE_W), h / ((retrato ? 18 : 13) * LINHA_H));
  return Math.max(1, Math.floor(z + 0.4));
}
// Limite máximo de afastamento (zoom out): no máximo ~16 casas na largura (desktop) ou ~9 (celular em pé)
function zoomMinMundo() {
  const w = window.innerWidth * DPR(), h = window.innerHeight * DPR(), retrato = h > w;
  const maxCasas = retrato ? 9 : 16;
  const porTela = w / (maxCasas * TILE_W);
  const base = zoomDoMundo();
  return Math.max(1, Math.min(base, Math.max(base - 0.5, Math.ceil(porTela * 2) / 2)));
}
function zoomMaxMundo() { return zoomDoMundo() + 1; }

// Grade hexagonal "pontuda": fileiras ímpares deslocadas meia casa para a direita.
// Casa (x, y) → posição na tela (centro do hexágono)
function isoParaTela(x, y) {
  const desloca = (Math.round(y) & 1) ? 0.5 : 0;
  return { x: (x + desloca) * TILE_W, y: y * LINHA_H };
}

// Posição no mundo → casa (x, y): o centro mais perto (com a altura achatada)
function telaParaIso(wx, wy) {
  const fy = Math.round(wy / LINHA_H);
  let melhor = null, menor = Infinity;
  for (let y = fy - 1; y <= fy + 1; y++) {
    const desloca = (y & 1) ? 0.5 : 0;
    for (const x of [Math.floor(wx / TILE_W - desloca), Math.ceil(wx / TILE_W - desloca)]) {
      const c = isoParaTela(x, y);
      const d = (c.x - wx) ** 2 + ((c.y - wy) * (TILE_W / TILE_H)) ** 2;
      if (d < menor) { menor = d; melhor = { x, y }; }
    }
  }
  return melhor;
}

// Ordem de desenho: quem está mais abaixo na tela fica na frente (com desempate estável por coluna)
function prof(x, y) { return y * 10 + (x & 1) * 0.01; }

// Pontos do hexágono com centro (cx, cy); "m" encolhe as bordas
function pontosHex(cx, cy, m = 0) {
  const w = TILE_W / 2 - m, h = TILE_H / 2 - m * 0.6, q = h / 2;
  return [[cx, cy - h], [cx + w, cy - q], [cx + w, cy + q], [cx, cy + h], [cx - w, cy + q], [cx - w, cy - q]]
    .map(([x, y]) => new Phaser.Geom.Point(x, y));
}

// ---------- Golpes avisados dos chefes: marca no chão e estouro, um desenho por elemento ----------
// marca_<efeito> cobre a casa; estouro_<efeito>0 a 2 são os quadros do que sobe dela (44 x 64, pixel de 2)
function texturasGolpes(g) {
  const cx = TILE_W / 2, cy = TILE_H / 2;
  const marca = (_, fundo, borda, fio, tracos, cores) => {
    g.clear();
    g.fillStyle(fundo, 0.72); g.fillPoints(pontosHex(cx, cy, 2), true);
    g.lineStyle(3, borda, 1); g.strokePoints(pontosHex(cx, cy, 4), true, true);
    g.lineStyle(1, fio, 1); g.strokePoints(pontosHex(cx, cy, 6), true, true);
    cores.forEach(([cor, larg]) => {
      g.lineStyle(larg, cor, 1);
      for (const l of tracos) { g.beginPath(); l.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](cx + x, cy + y)); g.strokePath(); }
    });
  };
  const fecha = (nome) => g.generateTexture('marca_' + nome, TILE_W, TILE_H);
  const rachado = [[[0, 0], [-7, -3], [-11, 1], [-17, 0]], [[0, 0], [5, -4], [12, -3], [16, -6]], [[0, 0], [3, 4], [10, 5], [13, 8]], [[-7, -3], [-6, -8]], [[3, 4], [-3, 8]]];
  marca('fogo', 0x3a0d08, 0xff7a1e, 0xffe08a, rachado, [[0xff5a14, 3], [0xffd060, 1]]); fecha('fogo');
  // gelo: floco
  const floco = [];
  for (let i = 0; i < 6; i++) {
    const an = i * Math.PI / 3, X = (r, d = 0) => [Math.cos(an + d) * r, Math.sin(an + d) * r * 0.55];
    floco.push([[0, 0], X(16)], [X(9), X(14, 0.32)], [X(9), X(14, -0.32)]);
  }
  marca('gelo', 0x0c2440, 0x5cc0ff, 0xe8f8ff, floco, [[0x3d8fdc, 3], [0xe0f6ff, 1]]); fecha('gelo');
  // luz: sol com raios
  const raios = [];
  for (let i = 0; i < 10; i++) { const an = i * Math.PI / 5; raios.push([[Math.cos(an) * 8, Math.sin(an) * 4.4], [Math.cos(an) * (i % 2 ? 13 : 18), Math.sin(an) * (i % 2 ? 7 : 9.6)]]); }
  marca('luz', 0x3c2a08, 0xffc83c, 0xfff6c8, raios, [[0xe09a20, 3], [0xfff0a0, 1]]);
  g.fillStyle(0xffd860, 1); g.fillEllipse(cx, cy, 12, 7); g.fillStyle(0xfffbe0, 1); g.fillEllipse(cx - 1, cy - 1, 6, 3); fecha('luz');
  // peste: poça borbulhando
  marca('peste', 0x1e0c30, 0x9a4ce0, 0xdcb0ff, [], []);
  for (const [x, y, r] of [[-8, 1, 5], [5, -3, 4], [9, 4, 3], [-1, 6, 3], [-3, -5, 2.4]]) {
    g.fillStyle(0x6a2aa0, 1); g.fillEllipse(cx + x, cy + y, r * 2.2, r * 1.4);
    g.lineStyle(1, 0xc88af4, 1); g.strokeEllipse(cx + x, cy + y, r * 2.2, r * 1.4);
    g.fillStyle(0xa8f060, 1); g.fillRect(cx + x - 1, cy + y - 1, 2, 2);
  }
  fecha('peste');
  // cinza: lajes quebradas saindo do lugar
  marca('cinza', 0x1a1a20, 0xc8ccd8, 0xffffff, [], []);
  for (const [cor, dy] of [[0x08080c, 2], [0x6e7280, 0], [0xa8acb8, -1]]) {
    g.fillStyle(cor, 1);
    for (const p of [[-16, 0, -8, -5, -3, 0, -9, 4], [-1, -7, 8, -7, 10, -2, 1, -1], [2, 2, 14, 0, 11, 6, 3, 7]]) {
      const k = cor === 0xa8acb8 ? 0.72 : 1, mx = (p[0] + p[2] + p[4] + p[6]) / 4, my = (p[1] + p[3] + p[5] + p[7]) / 4, pts = [];
      for (let i = 0; i < 8; i += 2) pts.push(new Phaser.Geom.Point(cx + mx + (p[i] - mx) * k, cy + my + (p[i + 1] - my) * k + dy));
      g.fillPoints(pts, true);
    }
  }
  fecha('cinza');
  // eclipse: disco negro com coroa de luz
  marca('eclipse', 0x0c0616, 0xc060ff, 0xffd8ff, [], []);
  for (const [cor, l, a] of [[0x7a2ac0, 28, 15], [0xf0b0ff, 23, 12], [0x05020a, 20, 10]]) { g.fillStyle(cor, 1); g.fillEllipse(cx, cy, l, a); }
  g.fillStyle(0xffffff, 1); g.fillRect(cx + 7, cy - 5, 3, 2); fecha('eclipse');
  // prisma: losango lapidado em quatro cores
  marca('prisma', 0x1c1a2c, 0xf0f0ff, 0xffb8e8, [], []);
  [[-1, -1, 0xff6a5c], [1, -1, 0xffd45c], [1, 1, 0x5cc0ff], [-1, 1, 0xb878ff]].forEach(([x, y, cor]) => { g.fillStyle(cor, 1); g.fillTriangle(cx, cy, cx + x * 15, cy, cx, cy + y * 9); });
  g.lineStyle(1, 0xffffff, 1); g.lineBetween(cx - 15, cy, cx + 15, cy); g.lineBetween(cx, cy - 9, cx, cy + 9); fecha('prisma');

  // ---- o que sobe do chão. P desenha um pixel da grade de 22 x 32, com y contado de baixo para cima
  const P = (x, y, l, a, cor, alfa = 1) => { g.fillStyle(cor, alfa); g.fillRect(Math.round(x) * 2, 62 - Math.round(y) * 2, l * 2, a * 2); };
  const quadros = (nome, desenha) => { for (let q = 0; q < 3; q++) { g.clear(); desenha(q); g.generateTexture('estouro_' + nome + q, 44, 64); } };
  // labareda com pontas soltas e miolo claro
  quadros('fogo', (q) => {
    [[0x7a1c0c, 1, 0], [0xc83a10, 0.8, 2], [0xff7a1e, 0.6, 5], [0xffc040, 0.38, 9], [0xfff0b0, 0.18, 14]].forEach(([cor, larg, baixa]) => {
      for (const [mx, alto, base] of [[9, 27, 8], [4, 16, 4.5], [14, 19, 5]]) {
        const h = alto - baixa * alto / 27 + [0, -3, 2][(q + mx) % 3];
        for (let y = 0; y < h; y++) {
          const t = y / h, meia = base * larg * Math.pow(1 - t, 0.75) * (0.8 + 0.35 * Math.sin(t * 5 + 0.6));
          const x0 = Math.round(mx + Math.sin(t * 6 + q * 2.1 + mx) * 2.2 * t - meia), l = Math.round(meia * 2);
          if (l > 0) P(x0 + 2, y, l, 1, cor);
        }
      }
      if (larg > 0.7) for (const [x, y] of [[6 + q, 28], [13 - q, 24 + q], [2 + q, 19]]) P(x + 2, y, 1, larg === 1 ? 2 : 1, cor);
    });
  });
  // cristais lapidados: face clara, face média e face escura, com brilho que passeia
  const cristais = (nome, [borda, escura, media, clara, luz]) => quadros(nome, (q) => {
    for (const [mx, base, alto, inc] of [[5, 3, 17, -0.18], [16, 3, 20, 0.16], [10, 4.4, 29, 0.03], [13, 2.4, 11, 0.3], [7, 2.2, 9, -0.3]]) {
      for (let y = 0; y < alto; y++) {
        const t = y / alto, meia = t < 0.6 ? base * (0.8 + t * 0.33) : base * (1 - t) * 2.5, x0 = Math.round(mx + inc * y - meia), l = Math.max(1, Math.round(meia * 2));
        P(x0, y, l, 1, borda);
        if (l > 2) { P(x0 + 1, y, l - 2, 1, escura); P(x0 + 1, y, Math.max(1, Math.round((l - 2) * 0.66)), 1, media); P(x0 + 1, y, Math.max(1, Math.round((l - 2) * 0.3)), 1, clara); }
      }
      const yb = Math.round(alto * (0.25 + q * 0.24)); P(mx + inc * yb - base * 0.4, yb, 1, 2, luz);
    }
    for (const [x, y] of [[2 + q, 23 - q * 2], [19 - q, 26 + q], [6, 27 + q]]) P(x, y, 1, 1, luz);
  });
  cristais('gelo', [0x163a6c, 0x2f76c0, 0x6cbcf0, 0xc4ecff, 0xffffff]);
  cristais('prisma0', [0x5a1420, 0xc03a40, 0xff7a6a, 0xffc8b8, 0xffffff]);
  cristais('prisma1', [0x5a3a08, 0xc88a1c, 0xffd050, 0xfff0b0, 0xffffff]);
  cristais('prisma2', [0x163a6c, 0x2f76c0, 0x6cbcf0, 0xc4ecff, 0xffffff]);
  cristais('prisma3', [0x32105a, 0x7a34c0, 0xb878ff, 0xe8ccff, 0xffffff]);
  // feixe: tiras de altura desigual que se desfazem em pontos no alto
  const feixe = (nome, cores, chao) => quadros(nome, (q) => {
    for (let x = -9; x <= 9; x++) {
      const d = Math.abs(x), alto = Math.round(30 - d * 1.5 - ((x * 7 + q * 5 + 70) % 6)), cor = cores[Math.min(cores.length - 1, Math.floor(d / 9.5 * cores.length))];
      for (let y = 0; y < alto; y++) if (y < alto * 0.6 || (x + y + q) % 2 === 0) P(11 + x, y, 1, 1, cor, d > 7 ? 0.75 : 1);
    }
    for (const [x, y] of [[3, 20 + q * 3], [18, 14 + q * 4], [7, 28 - q], [15, 27 + q]]) { P(x, y, 1, 1, cores[0]); P(x - 1, y - 1, 3, 1, cores[1], 0.7); P(x, y - 2, 1, 1, cores[1]); }
    chao(q);
  });
  feixe('luz', [0xffffff, 0xfff6c0, 0xffe070, 0xf4b030, 0xb87414], (q) => { for (let x = -10; x <= 10; x += 2) P(11 + x, Math.abs(x) % 4 === q ? 1 : 0, 1, 2 + (10 - Math.abs(x)) / 4, 0xfff0a0); });
  // eclipse: sombras finas sobem torcidas e sustentam o disco negro com a coroa de luz
  quadros('eclipse', (q) => {
    for (const [mx, alto, base, inc] of [[11, 20, 4.6, 0], [4, 15, 2.6, 0.22], [18, 16, 2.8, -0.2], [8, 11, 2, -0.12], [15, 10, 2, 0.14]]) for (let y = 0; y < alto; y++) {
      const t = y / alto, meia = base * Math.pow(1 - t, 0.8), x0 = mx + inc * y + Math.sin(t * 7 + q * 2.1 + mx) * 1.5 * t, l = Math.max(1, Math.round(meia * 2));
      P(x0 - meia - 1, y, l + 2, 1, t > 0.7 ? 0xc060ff : 0x5a1c94); P(x0 - meia, y, l, 1, 0x1a0830);
      if (l > 3) { P(x0 - meia * 0.6, y, Math.round(l * 0.6), 1, 0x06020c); if ((y + q) % 5 === 0) P(x0 + meia * 0.3, y, 1, 1, 0xa048e8); }
    }
    const oy = 20;
    for (let i = 0; i < 12; i++) { const an = i * Math.PI / 6 + q * 0.17, r1 = (i + q) % 3 ? 8 : 10.5; for (let r = 6; r <= r1; r++) P(11 + Math.cos(an) * r, oy + Math.sin(an) * r, 1, 1, r > 8 ? 0x8a30d8 : 0xe0a0ff); }
    for (const [r, cor] of [[6.8, 0x8a30d8], [6, 0xffe6ff], [5.1, 0x2a0c48], [4.5, 0x030106]]) for (let y = -7; y <= 7; y++) { const m = Math.sqrt(Math.max(0, r * r - y * y)); if (m > 0.6) P(11 - m, oy + y, Math.round(m * 2), 1, cor); }
    P(14, oy + 4, 2, 1, 0xffffff); P(15, oy + 3, 1, 1, 0xffffff);
  });
  // peste: coluna de bolhas que incham e estouram em gotas verdes
  quadros('peste', (q) => {
    const bolha = (x, y, r) => {
      for (const [k, cor, dx, dy] of [[1, 0x2a0e44, 0, 0], [0.84, 0x6a2aa0, 0, 0], [0.6, 0xa458dc, -0.18, 0.18], [0.26, 0xf0d0ff, -0.36, 0.38]]) {
        const R = r * k; for (let j = -Math.ceil(R); j <= R; j++) { const m = Math.sqrt(Math.max(0, R * R - j * j)); if (m >= 0.5) P(x + dx * r - m, y + dy * r + j, Math.max(1, Math.round(m * 2)), 1, cor); }
      }
    };
    [[4, 3, 3.6], [17, 3, 4], [11, 4, 5.4], [7, 10, 4.2], [15, 11, 3.8], [10, 17, 3.6], [14, 21, 2.4], [8, 24, 1.8]].forEach(([x, y, r], i) => bolha(x + ((i + q) % 3 - 1) * 0.8, y + (i > 2 ? q * 1.4 : 0), r + ((i + q) % 2) * 0.5));
    for (const [x, y] of [[3, 15 + q * 2], [18, 19 + q * 2], [12, 27 + q], [5, 22 - q], [19, 9 + q]]) { P(x, y, 2, 2, 0x4c9a28); P(x, y, 1, 1, 0xc0ff70); }
  });
  // cinza: lajes tortas rompem o chão, com lascas voando e poeira na base
  quadros('cinza', (q) => {
    const laje = (mx, base, alto, inc, corte) => {
      for (let y = 0; y < alto; y++) {
        // topo cortado na diagonal: some primeiro de um lado
        const sobra = Math.max(0, y - (alto - corte)), l = Math.round(base - sobra * base / corte), dente = (y * 7 + mx * 3) % 5 === 0 ? 1 : 0;
        const x0 = Math.round(mx + inc * y + (inc < 0 ? 0 : sobra * base / corte)) + dente;
        if (l < 1) continue;
        P(x0 - 1, y, l + 2, 1, 0x101016); P(x0, y, l, 1, 0x5a5d6b);
        P(x0, y, Math.ceil(l * 0.55), 1, (y * 3 + mx) % 7 === 0 ? 0x74788a : 0x8f93a3); P(x0, y, 1, 1, 0xd4d8e2);
        if (y > alto - corte - 2) P(inc < 0 ? x0 + l - 1 : x0, y, 1, 1, 0xffffff);
        if (l > 4 && y > 3 && y < alto - corte && (y + mx) % 6 < 3) P(x0 + Math.floor(l / 2) + (y % 2), y, 1, 1, 0x24252e);
      }
    };
    laje(3, 5, 13 + q % 2, -0.22, 6); laje(14, 5, 16 - q % 2, 0.2, 7); laje(8, 7, 23, 0.05, 9); laje(12, 4, 8, 0.1, 4); laje(5, 4, 7, -0.05, 4);
    for (const [x, y, l] of [[3, 19 + q, 3], [17, 23 - q, 3], [6, 26 - q, 2], [15, 28 + q, 2], [20, 17 + q, 2]]) { P(x - 1, y, l + 2, l, 0x101016); P(x, y + 1, l, l, 0x7c8090); P(x, y + l, 1, 1, 0xf0f2f8); }
    for (let x = 0; x < 22; x++) { const h = 1 + ((x * 5 + q * 3) % 3); P(x, h - 1, 1, h, x % 3 ? 0x8a8e9c : 0xc4c8d4, 0.8); }
  });
}

// ---------- Caminho na exploração (A*, 6 vizinhos do hexágono) ----------

function acharCaminho(mapa, inicio, fim) {
  if (!dentroDoMapa(fim.x, fim.y) || BLOQUEIA.has(mapa[fim.y][fim.x])) return null;
  const chave = (p) => p.x + ',' + p.y;
  const h = (p) => hexDist(p, fim);
  const abertos = [{ ...inicio, g: 0, f: h(inicio) }];
  const veioDe = new Map();
  const custo = new Map([[chave(inicio), 0]]);
  const livre = (x, y) => dentroDoMapa(x, y) && !BLOQUEIA.has(mapa[y][x]);

  while (abertos.length) {
    abertos.sort((a, b) => a.f - b.f);
    const atual = abertos.shift();
    if (atual.x === fim.x && atual.y === fim.y) {
      const caminho = [];
      let k = chave(atual);
      let p = { x: atual.x, y: atual.y };
      while (veioDe.has(k)) {
        caminho.unshift(p);
        p = veioDe.get(k);
        k = chave(p);
      }
      return caminho; // sem a casa inicial
    }
    for (const n of hexVizinhos(atual)) {
      if (!livre(n.x, n.y)) continue;
      const g = atual.g + 1;
      const kn = chave(n);
      if (g < (custo.get(kn) ?? Infinity)) {
        custo.set(kn, g);
        veioDe.set(kn, { x: atual.x, y: atual.y });
        abertos.push({ ...n, g, f: g + h(n) });
      }
    }
  }
  return null;
}

// peças de cada cidade e terras altas (o resto do mundo usa as normais, em cinza)
const MATA = {
  // [peça, peso, tamanho mínimo, variação]; as três últimas são baixas e não tapam ninguém
  bosque: [['arvore_b', 26, 1.05, 0.55], ['arvore_a', 14, 1.15, 0.4], ['arvore_alta', 15, 1.1, 0.45], ['arvore_jovem', 13, 1.1, 0.5], ['arvore_seca', 8, 1.1, 0.4], ['arbusto', 12, 1.05, 0.4], ['toco', 6, 1, 0.25], ['tronco_caido', 6, 1.05, 0.25]],
  campo: [['arvore_a', 26, 1.1, 0.5], ['arvore_alta', 20, 1.05, 0.5], ['arvore_b', 10, 1.05, 0.4], ['arvore_jovem', 18, 1.1, 0.5], ['arvore_seca', 4, 1.1, 0.3], ['arbusto', 14, 1.05, 0.4], ['toco', 5, 1, 0.25], ['tronco_caido', 3, 1.05, 0.25]],
  brasa: [['arvore_queimada', 44, 1.15, 0.5], ['arvore_seca', 16, 1.1, 0.4], ['montanha_brasa', 15, 0.95, 0.4], ['toco', 9, 1, 0.3], ['tronco_caido', 9, 1.05, 0.3]],
  sol: [['arvore_ouro', 56, 1, 0.65], ['arvore_seca', 8, 1.1, 0.3], ['arbusto', 16, 1.05, 0.4], ['toco', 8, 1, 0.3], ['tronco_caido', 7, 1.05, 0.3]],
  mar: [['pinho_neve', 60, 0.95, 0.75], ['montanha_neve', 12, 0.95, 0.4], ['arvore_seca', 12, 1.1, 0.4], ['toco', 7, 1, 0.3], ['tronco_caido', 9, 1.05, 0.3]],
  vesp: [['cogumelo', 54, 0.85, 0.95], ['arvore_seca', 18, 1.1, 0.5], ['montanha_vesp', 12, 0.95, 0.4], ['toco', 7, 1, 0.3], ['tronco_caido', 9, 1.05, 0.3]],
  prisma: [['arvore_ouro', 55, 1, 0.6], ['arvore_seca', 25, 1.1, 0.4], ['tronco_caido', 20, 1.05, 0.3]],
};
// tom das peças comuns (tronco, toco, pedra) em cada terra, para combinarem com o chão
const TOM_COMUM = { brasa: 0x9a7c70, sol: 0xffe6a8, mar: 0xdce8f6, vesp: 0xa492bc, prisma: 0xa8a6ca };
const COMUNS = new Set(['arvore_seca', 'arbusto', 'toco', 'tronco_caido', 'pedra_b', 'rocha_ponta']);
const BAIXAS = new Set(['arbusto', 'toco', 'tronco_caido']);
// sorteio fixo por casa: o mapa é sempre o mesmo, mas vizinhas não repetem o desenho
const sorteCasa = (x, y, s = 0) => { let n = Math.imul(x + 11, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(s + 1, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
function pecaDaMata(lista, x, y) {
  const total = lista.reduce((a, l) => a + l[1], 0), escolhe = (cx, cy, s) => { let r = sorteCasa(cx, cy, s) * total; return lista.find((l) => (r -= l[1]) < 0) || lista[0]; };
  const e = escolhe(x, y, 1), viz = [escolhe(x - 1, y, 1), escolhe(x, y - 1, 1)];
  return viz.some((q) => q[0] === e[0]) ? escolhe(x, y, 2) : e;
}
// dungeons: qual piso e parede cada tema usa, o tom das peças de pedra e a cor do fogo
const PISO_DUNGEON = { brasa: 'brasa', mar: 'mar', sol: 'sol', vesp: 'vesp', cripta: 'cripta' };
const TOM_DUNGEON = { brasa: [0x9c7868, 0xff9a3a], mar: [0xa4c4dc, 0x8fe0ff], sol: [0xf0d8a4, 0xffc84a], vesp: [0x9080b0, 0xc080ff], cripta: [0x908ca4, 0x8affc0] };
const ARTE_TEMAS = {
  brasa: { chao: 'brasa', agua: 'lava', rua: 'rua', pedra: ['rocha_brasa', 'pedra_b', 'rocha_ponta'], arvore: ['arvore_queimada'], casa: [], tufo: null, cidade: { casas: ['casa_g_brasa_0', 'casa_g_brasa_1', 'casa_g_brasa_2'], muro: 'muro_brasa', torre: 'portao_brasa', piso: 'piso_brasaforte', poste: 'poste_brasa', adorno: 'adorno_brasa' } },
  sol: { chao: 'trigo', agua: 'agua', rua: 'calcario', pedra: ['pedra_sol', 'pedra_b', 'rocha_ponta'], arvore: ['arvore_ouro'], casa: [], tufo: 'trigo', cidade: { casas: ['casa_g_sol_0', 'casa_g_sol_1', 'casa_g_sol_2'], muro: 'muro_sol', torre: 'torre_sol', piso: 'piso_solaria' } },
  vesp: { chao: 'musgo', agua: 'pantano', rua: 'ardosia', pedra: ['pedra_ametista', 'pedra_b', 'rocha_ponta'], arvore: ['cogumelo'], casa: [], tufo: 'cogumelinhos', cidade: { casas: ['casa_g_vesp_0', 'casa_g_vesp_1', 'casa_g_vesp_2'], muro: 'muro_vesp', torre: 'portao_vesp', piso: 'piso_vesperia', poste: 'poste_vesp', adorno: 'adorno_vesp' } },
  mar: { chao: 'neve', agua: 'gelo', rua: 'tabuas', pedra: ['pedra_gelo', 'pedra_b', 'rocha_ponta'], arvore: ['pinho_neve'], casa: [], tufo: null, cidade: { casas: ['casa_g_mar_0', 'casa_g_mar_1', 'casa_g_mar_2'], muro: 'muro_mar', torre: 'portao_mar', piso: 'piso_marefunda', poste: 'poste_mar', adorno: 'adorno_mar' } },
  prisma: { chao: 'prisma', agua: 'abismo', rua: 'ardosia', pedra: ['pedra_ametista', 'pedra_b', 'rocha_ponta'], arvore: ['arvore_ouro'], relevo: ['montanha', 'cristais'], casa: [], tufo: 'cogumelinhos' },
};

// ---------- Cena principal ----------

const CORES_CLASSE = {
  guardiao: { corpo: 0x3a6fb8, cinto: 0x1f3f6e },
  lamina:   { corpo: 0xb8323a, cinto: 0x7a1f25 },
  atirador: { corpo: 0x3f9a5a, cinto: 0x225a33 },
  tecelao:  { corpo: 0x8a4fb0, cinto: 0x52296b },
};

const pecasDoAcampamento = (a) => [...a.pecas.map((q) => q[2] + '_' + a.kit), ...['e', 'se', 'so'].map((d) => `cerca_${a.kit}_${d}`)];
// Imagens que uma região usa: [chave, endereço]. O jogo carrega por aqui, e o lobby adianta a mesma lista.
function imagensDaRegiao(zona) {
    const lista = new Map(), p = { zona };
    const cfg = ZONAS[p.zona] || ZONAS[ZONA_INICIAL], sufs = REINO_COR.sufixos(ZONAS[p.zona] ? p.zona : ZONA_INICIAL), T = ARTE_TEMAS[cfg.tema];
    const V = '?v=b31';
    const carregar = (k, url) => { if (!lista.has(k)) lista.set(k, url); };
    if(cfg.bigorna)for(const classe of ['guardiao','escultor','artesa','tecelao','vendedor','ferreiro'])carregar('praca_'+classe,'arte/boneco3d/praca-'+classe+'.png?v=b64');
    for (const tipo of Object.keys(ARTE_MONSTROS)) if (!REGRAS.MONSTROS[tipo]?.mundial || CHEFOES.some((c) => c.tipo === tipo && c.zona === zona)) carregar('mon_' + tipo, `arte/monstros/${tipo}.png${V}`);
    const pecas = T ? [...T.casa, ...T.pedra, ...T.arvore, ...(T.relevo || []), ...(cfg.dungeon ? [] : MATA[cfg.tema] || []).map((l) => l[0]), T.tufo] : ['arvore_a', 'arvore_b', 'arvore_alta', 'arvore_jovem', 'arvore_seca', 'arbusto', 'toco', 'tronco_caido', 'pedra_a', 'pedra_b', 'rocha_ponta', 'grama'];
    carregar('c_bau', 'arte/cenario/bau.png' + V); carregar('c_bau_aberto', 'arte/cenario/bau_aberto.png' + V);
    if (cfg.cidadeNova) { pecas.push(...new Set([...T.cidade.casas, ...['_e', '_se', '_so'].map((d) => T.cidade.muro + d), T.cidade.torre, ...CIDADES_NOVAS[p.zona].lotes.filter((l) => typeof l[2] === 'string').map((l) => l[2]), ...CIDADES_NOVAS[p.zona].enfeites.map((e) => T.cidade[e[2]] || e[2])])); carregar('c_piso_cidade_' + p.zona, `arte/cenario/${T.cidade.piso}.png?v=b146`); }
    if (cfg.dungeon) { const t = PISO_DUNGEON[cfg.tema] || 'cripta'; carregar('dg_piso_' + t, `arte/dungeon/piso_${t}.png${V}`); carregar('dg_parede_' + t, `arte/dungeon/parede_${t}.png${V}`); carregar('dg_selo', 'arte/dungeon/selo.png' + V); for (const n of ['coluna', 'coluna_quebrada', 'ossos', 'caveira', 'entulho', 'tocha', 'chama']) carregar('c_' + n, `arte/cenario/${n}.png${V}`); }
    const acamp = acampamentoDe(p.zona);
    if (acamp) { for (const n of new Set(pecasDoAcampamento(acamp))) carregar('c_' + n, `arte/cenario/${n}.png?v=b146`); carregar('c_chama', 'arte/cenario/chama.png' + V); }
    pecas.push('veio_vazio', ...Object.keys(REGRAS.VEIOS).map((v) => 'veio_' + v));
    for (const suf of sufs) for (const n of pecas.filter(Boolean)) carregar('c_' + n + suf, `arte/cenario/${n}${suf}.png${V}`);
    for (const t of ['rubro', 'aureo', 'anil', 'violeta', 'cinza', 'cripta']) carregar('c_portal_' + t, `arte/cenario/portal_${t}.png${V}`);
    const chaos = T ? [T.chao, T.agua, T.rua] : [cfg.tema, 'terra', 'agua'];
    // chão das regiões vizinhas, para a borda do mapa continuar na terra ao lado
    if (!cfg.dungeon) for (const s of cfg.saidas || []) { const z = ZONAS[s.para] || {}, t = ARTE_TEMAS[z.tema]?.chao || z.tema, sv = REINO_COR.vizinha(s.para); for (let i = 0; i < 3; i++) carregar(`c_chao_${t}_${i}${sv}`, `arte/cenario/chao_${t}_${i}${sv}.png${V}`); }
    for (const suf of sufs) for (const t of chaos) for (let i = 0; i < 3; i++) carregar(`c_chao_${t}_${i}${suf}`, `arte/cenario/chao_${t}_${i}${suf}.png${V}`);
    return [...lista];
}
// Antes de jogar (login, lobby e criação), deixa as imagens guardadas no navegador, poucas por vez.
const imagensAdiantadas = new Set();
async function adiantarImagens(zona, soComuns = false) {
  const fila = imagensDaRegiao(zona).filter(([k]) => !soComuns || /^(mon_|praca_|c_portal_|c_bau)/.test(k)).map(([, u]) => u).filter((u) => !imagensAdiantadas.has(u));
  fila.forEach((u) => imagensAdiantadas.add(u));
  const puxar = async () => { while (fila.length && !window.jogo?.scene) await fetch(fila.shift(), { priority: 'low' }).then((r) => r.blob()).catch(() => {}); };
  await Promise.all([1, 2, 3, 4, 5, 6].map(puxar));
}

class CenaMundo extends Phaser.Scene {
  constructor() { super('mundo'); }

  preload() {
    // só as imagens que esta região usa; ao trocar de região, o que já está na memória não é baixado de novo
    const p = this.registry.get('personagem') || {};
    const faltam = imagensDaRegiao(p.zona).filter(([k]) => !this.textures.exists(k));
    for (const [k, url] of faltam) this.load.image(k, url);
    if (faltam.length) this.avisarCarga((ZONAS[p.zona] || ZONAS[ZONA_INICIAL]).nome);
  }

  // no lugar da tela escura: o nome da região e quanto falta
  avisarCarga(nome) {
    document.getElementById('carga')?.remove();
    const c = document.createElement('div');
    c.id = 'carga'; c.setAttribute('role', 'status');
    c.innerHTML = '<b></b><div class="trilho"><i></i></div>';
    c.firstChild.textContent = 'Entrando em ' + nome;
    document.getElementById('jogo').after(c);
    this.load.on('progress', (v) => { c.querySelector('i').style.width = Math.round(v * 100) + '%'; });
  }

  create() {
    this.personagem = REGRAS.normalizar(this.registry.get('personagem'));
    this.rede = this.registry.get('rede');
    this.zona = ZONAS[this.personagem.zona] ? this.personagem.zona : ZONA_INICIAL;
    const ehDung = !!ZONAS[this.zona]?.dungeon;
    let seedSalva = 0, faixaSalva = 0;
    if (ehDung) {
      try {
        const st = JSON.parse(sessionStorage.getItem('kromatike_dung') || 'null');
        if (st && st.zona === this.zona && st.semente) { seedSalva = Number(st.semente) || 0; faixaSalva = Number(st.faixa) || 0; }
      } catch (_) {}
    }
    this.sementeDungeon = ehDung ? (this.registry.get('sementeDungeon') || seedSalva || ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0) || 1) : 0;
    this.faixaDungeon = ehDung ? (Number(this.registry.get('faixaDungeon')) || faixaSalva || 0) : 0;
    if (ehDung) {
      this.registry.set('sementeDungeon', this.sementeDungeon);
      this.registry.set('faixaDungeon', this.faixaDungeon);
      try { sessionStorage.setItem('kromatike_dung', JSON.stringify({ zona: this.zona, semente: this.sementeDungeon, faixa: this.faixaDungeon })); } catch (_) {}
    } else {
      this.registry.set('sementeDungeon', 0);
      this.registry.set('faixaDungeon', 0);
      try { sessionStorage.removeItem('kromatike_dung'); } catch (_) {}
    }
    const zona = gerarZona(this.zona, this.sementeDungeon);
    this.mapa = zona.mapa;
    this.portais = zona.portais;
    this.salasDungeon = zona.salas;
    this.pontosDungeon = null;
    this.inicioZona = zona.inicio;
    this.alcancaveis = typeof casasAlcancaveis === 'function' ? casasAlcancaveis(this.mapa, this.inicioZona) : null;
    this.tema = zona.cfg.tema;
    // só as cidades das cores (e suas dungeons) têm cor; o resto do mundo é desbotado
    this.sufixo = (zona.cfg.cidade || zona.cfg.colorida) ? '' : '_cinza';
    // as regiões cinzas do rodízio recuperam a cor aos poucos (src/reino.js): cada casa sabe se já tem cor
    this.parteCor = (this.sufixo && REINO_COR.parte(this.zona, this.personagem)) || 0;
    this.sufixoEm = (x, y) => (this.sufixo && REINO_COR.pintada(this.zona, x, y, this.parteCor) ? '' : this.sufixo);
    this.pecasCor = []; this.rtsChao = [];
    this.atravessando = false;
    this.emCombate = false;
    this.iniciandoCombate = false;
    this.finalizandoCombate = false;
    this.imuneAggroAte = 0;
    this.alvoCombate = null;
    this.alvoInteracao = null;
    this.minerando = false;
    this.espadaAlvo = null;
    this.proximoAlvo = null;
    this.pararPendente = false;
    this.zoomManual = false;
    this.baloes = new Map();
    this.lootChao = [];
    this.pincaEm = -9999;
    this.criarTexturas();
    this.desenharMapa();
    this.criarJogador();
    this.criarCursor();
    this.criarHud();
    this.configurarControles();
    this.configurarRede();
    this.criarMonstros();
    this.criarObjetos();
    document.getElementById('carga')?.remove();

    this.cameras.main.startFollow(this.jogador, true, 0.12, 0.12);
    this.cameras.main.setZoom(zoomDoMundo());
    // a câmera respeita as bordas do mapa com folga para a HUD nunca tampar a extremidade inferior/superior/lateral
    this.prenderCamera();
    // Atualiza barra de vida fora de combate conforme a regeneração natural de descanso
    this.time.addEvent({ delay: 4000, loop: true, callback: () => { if (!this.emCombate) this.atualizarHud(); } });
    if (typeof HISTORIA !== 'undefined') this.time.delayedCall(600, () => HISTORIA.mostrarPrologoSeNovo(this));
    this.time.delayedCall(1800, () => CORREIO.avisarAoEntrar(this));
    this.time.delayedCall(4000, () => TORRE_PRISMA.receberPremio(this));
    this.time.delayedCall(2600, () => REINO_COR.aoEntrar(this));
    this.time.addEvent({ delay: 4000, loop: true, callback: () => REINO_COR.vigiar(this) });
    const evento = ehDung && EVENTOS_DUNGEON[eventoDungeon(this.sementeDungeon)];
    if (evento && this.monstros.every((m) => m.vivo)) this.time.delayedCall(2200, () => { this.mostrarAviso(`☠ ${evento.nome}: ${evento.texto}`, 5000); HUD.sistema(`☠ ${evento.nome}: ${evento.texto}`); });
    // Descobre automaticamente o ponto de Teleporte ao visitar uma cidade pela primeira vez
    const ptAqui = REGRAS.PONTOS_TELEPORTE?.find((t) => t.zona === this.zona);
    const tpsAtuais = this.personagem?.estado_servidor?.tps_desbloqueados || { clareira: true };
    if (ptAqui && this.zona !== 'clareira' && !tpsAtuais[this.zona]) {
      SERVIDOR.acao(this, 'descobrirTeleporte', { zona: this.zona }).then((r) => {
        if (r && !r.erro && r.resposta?.novo) this.mostrarAviso(`✦ Ponto de Teleporte de ${ptAqui.nome} desbloqueado!`, 3200);
      });
    }
  }

  // Todas as formas são desenhadas por código (arte provisória).
  criarTexturas() {
    if (this.textures.exists('passo')) return; // já feitas (a cena reinicia a cada região)
    const g = this.add.graphics();
    // paredes das dungeons: 3 variações 3D texturizadas por tema (pedra esculpida, veios luminosos e pilares altos)
    {
      const PT = (x, y) => new Phaser.Geom.Point(x, y);
      const blocoParede = (nome, esq, dir, topo, linha, rach, luzTopo, variacao = 0) => {
        const H = variacao === 2 ? 44 : 34;
        const offY = variacao === 2 ? 10 : 0;
        g.clear();
        // face esquerda e direita
        g.fillStyle(esq, 1); g.fillPoints([PT(0, 27), PT(32, 36), PT(32, 36 + H), PT(0, 27 + H)], true);
        g.fillStyle(dir, 1); g.fillPoints([PT(32, 36), PT(64, 27), PT(64, 27 + H), PT(32, 36 + H)], true);
        // alvenaria / camadas de pedra nas faces
        g.fillStyle(linha, 0.28);
        g.fillPoints([PT(0, 27 + Math.round(H * 0.48)), PT(32, 36 + Math.round(H * 0.48)), PT(32, 36 + Math.round(H * 0.56)), PT(0, 27 + Math.round(H * 0.56))], true);
        g.fillPoints([PT(32, 36 + Math.round(H * 0.52)), PT(64, 27 + Math.round(H * 0.52)), PT(64, 27 + Math.round(H * 0.60)), PT(32, 36 + Math.round(H * 0.60))], true);
        // juntas verticais de blocos
        g.lineStyle(1, linha, 0.55);
        g.lineBetween(14, 31, 14, 31 + Math.round(H * 0.48));
        g.lineBetween(23, 34 + Math.round(H * 0.48), 23, 34 + H);
        g.lineBetween(46, 32, 46, 32 + Math.round(H * 0.52));
        g.lineBetween(54, 30 + Math.round(H * 0.52), 54, 30 + H);
        // topo hexagonal com chanfro iluminado e textura de pedra
        g.fillStyle(topo, 1); g.fillPoints(pontosHex(32, 18), true);
        g.fillStyle(luzTopo, 0.22); g.fillPoints([PT(32, 2), PT(58, 10), PT(32, 17), PT(6, 10)], true);
        g.fillStyle(linha, 0.20);
        g.fillRect(18, 13, 8, 3); g.fillRect(38, 16, 10, 3); g.fillRect(26, 22, 9, 3);
        if (variacao === 1) {
          // variação 1: veios luminosos / runas da dungeon na pedra
          g.lineStyle(2, rach, 0.92);
          g.lineBetween(6, 38, 18, 46); g.lineBetween(18, 46, 28, 43);
          g.lineBetween(38, 49, 50, 42); g.lineBetween(50, 42, 59, 45);
          g.fillStyle(rach, 0.85); g.fillCircle(32, 18, 3.2); g.fillCircle(24, 15, 1.6); g.fillCircle(41, 20, 1.6);
        } else if (variacao === 2) {
          // variação 2: monólito/pilar mais alto com cristal/coroa no topo
          g.fillStyle(luzTopo, 0.45); g.fillPoints([PT(32, 5), PT(45, 12), PT(32, 20), PT(19, 12)], true);
          g.fillStyle(rach, 0.9); g.fillTriangle(28, 16, 32, 4, 36, 16);
          g.lineStyle(1.5, rach, 0.8); g.lineBetween(10, 44, 26, 54); g.lineBetween(38, 56, 56, 46);
        } else {
          // variação 0: rachaduras clássicas de pedra talhada
          g.lineStyle(1.2, rach, 0.78); g.lineBetween(4, 44, 28, 51); g.lineBetween(36, 52, 60, 45);
        }
        // contorno externo nítido
        g.lineStyle(1, linha, 0.95);
        g.strokePoints([PT(32, 0), PT(64, 9), PT(64, 27 + H), PT(32, 36 + H), PT(0, 27 + H), PT(0, 9)], true);
        g.lineStyle(1, luzTopo, 0.35); g.lineBetween(1, 9, 32, 1); g.lineBetween(32, 1, 63, 9);
        g.generateTexture(nome + (variacao ? '_' + variacao : ''), 64, 36 + H + 1 + (offY ? 0 : 0));
      };
      const temasP = [
        ['parede',       0x2a2834, 0x363442, 0x4f4c5e, 0x181620, 0x8e7cc8, 0x9c98b4],
        ['parede_brasa', 0x2e1e1a, 0x3d2822, 0x563930, 0x1a0f0c, 0xff6e2e, 0xd88860],
        ['parede_mar',   0x244260, 0x335a7e, 0x74aed4, 0x15273a, 0xa8ecff, 0xc8f2ff],
        ['parede_sol',   0x8a6e34, 0xa68742, 0xdfc278, 0x4a3818, 0xfff0a8, 0xfff6cc],
        ['parede_vesp',  0x241a36, 0x34254e, 0x5a3f80, 0x120c1c, 0xc88cff, 0xb896e8],
      ];
      for (const [nm, e1, d1, t1, l1, r1, lz] of temasP) {
        blocoParede(nm, e1, d1, t1, l1, r1, lz, 0);
        blocoParede(nm, e1, d1, t1, l1, r1, lz, 1);
        blocoParede(nm, e1, d1, t1, l1, r1, lz, 2);
      }
    }
    // portal: arco de pedra com luz dourada
    {
      g.clear();
      g.fillStyle(0xf2c14e, 0.18); g.fillEllipse(26, 52, 52, 18);
      g.fillStyle(0x4a4854, 1); g.fillRect(6, 10, 9, 44); g.fillRect(37, 10, 9, 44);
      g.fillStyle(0x5a5864, 1); g.fillRoundedRect(3, 2, 46, 11, 4);
      g.fillStyle(0xf8e2a0, 0.85); g.fillRoundedRect(15, 13, 22, 40, 8);
      g.fillStyle(0xffffff, 0.9); g.fillRoundedRect(20, 18, 12, 30, 6);
      g.lineStyle(1, 0x1c1a20, 1); g.strokeRect(6, 10, 9, 44); g.strokeRect(37, 10, 9, 44);
      g.generateTexture('portal', 52, 60);
    }

    const P = (x, y) => new Phaser.Geom.Point(x, y);

    // Realces da arena de combate
    // destaque: preenchimento leve e borda forte (aparece em chão claro e escuro)
    const realce = (nome, cor, alfa, borda) => {
      g.clear();
      g.fillStyle(cor, alfa);
      g.fillPoints(pontosHex(TILE_W / 2, TILE_H / 2, 3), true);
      if (borda) { g.lineStyle(2, borda, 0.85); g.strokePoints(pontosHex(TILE_W / 2, TILE_H / 2, 4), true, true); }
      g.generateTexture(nome, TILE_W, TILE_H);
    };
    realce('realce_mov', 0xbfe8a0, 0.28, 0x3f8a2e);
    realce('realce_alcance', 0xffb070, 0.3, 0xc0601a);
    realce('realce_alvo', 0xff4040, 0.5, 0x9a1010);
    realce('realce_perigo', 0xe04030, 0.3, 0xc0281a);
    texturasGolpes(g);

    // espadinha de alvo (em pixel): fica sobre o monstro que você escolheu atacar
    {
      const PX = (x, y, w, h, cor) => { g.fillStyle(cor, 1); g.fillRect(x, y, w, h); };
      g.clear();
      PX(5, 0, 3, 1, '0x120c06' | 0); // ponta
      PX(4, 1, 5, 12, 0x120c06); PX(5, 1, 3, 11, 0xd8dee6); PX(5, 1, 1, 11, 0xffffff); PX(7, 1, 1, 11, 0x9aa4b0);
      PX(0, 12, 13, 4, 0x120c06); PX(1, 13, 11, 2, 0xd8ae4a); PX(1, 13, 11, 1, 0xf2d27a);
      PX(4, 16, 5, 6, 0x120c06); PX(5, 16, 3, 5, 0x6a4a34);
      PX(3, 21, 7, 4, 0x120c06); PX(4, 22, 5, 2, 0xd8ae4a);
      g.generateTexture('espada_alvo', 13, 25);
    }

    // Marcadores (chão livre e bloqueado com X)
    g.clear();
    g.lineStyle(2, 0xffffff, 0.9);
    g.strokePoints(pontosHex(TILE_W / 2, TILE_H / 2, 1.5), true, true);
    g.generateTexture('cursor', TILE_W, TILE_H);

    g.clear();
    g.fillStyle(0xff4030, 0.22);
    g.fillPoints(pontosHex(TILE_W / 2, TILE_H / 2, 2), true);
    g.lineStyle(2, 0xff6655, 0.95);
    g.strokePoints(pontosHex(TILE_W / 2, TILE_H / 2, 2), true, true);
    g.lineBetween(TILE_W / 2 - 7, TILE_H / 2 - 5, TILE_W / 2 + 7, TILE_H / 2 + 5);
    g.lineBetween(TILE_W / 2 + 7, TILE_H / 2 - 5, TILE_W / 2 - 7, TILE_H / 2 + 5);
    g.generateTexture('cursor_bloq', TILE_W, TILE_H);

    g.clear();
    g.fillStyle(0xffffff, 0.8);
    g.fillEllipse(8, 4, 14, 7);
    g.generateTexture('passo', 16, 8);

    // placa de madeira em pixel art (marcos de direção na praça)
    {
      g.clear();
      g.fillStyle(0x120c06, 0.45); g.fillEllipse(14, 34, 16, 6);
      g.fillStyle(0x120c06, 1); g.fillRect(12, 13, 5, 22);
      g.fillStyle(0x6e4a2b, 1); g.fillRect(13, 14, 3, 20);
      g.fillStyle(0x120c06, 1); g.fillRect(2, 4, 24, 12);
      g.fillStyle(0x9a6d42, 1); g.fillRect(3, 5, 22, 10);
      g.fillStyle(0xc49562, 1); g.fillRect(3, 5, 22, 2);
      g.fillStyle(0x5a3b20, 1); g.fillRect(6, 9, 16, 2);
      g.generateTexture('placa', 28, 38);
    }

    g.destroy();
  }

  // Em volta do mapa: a terra da região vizinha onde há saída, mar aberto onde não há (como no mapa do mundo)
  desenharBorda(cfg, totalW, totalH, corFundo) {
    const F = 900, x0 = -TILE_W / 2, y0 = -TILE_H / 2, PX = 192, PY = 6 * LINHA_H;
    const padrao = (k, pinta) => { if (!this.textures.exists(k)) { const t = this.textures.createCanvas(k, PX, PY); pinta(t.getContext()); t.refresh(); } return k; };
    const mar = padrao('borda_mar', (g) => {
      g.fillStyle = '#183454'; g.fillRect(0, 0, PX, PY); g.fillStyle = '#3a6890';
      for (const [x, y] of [[20, 14], [96, 40], [150, 78], [48, 96], [118, 130], [8, 144]]) for (const [a, b] of [[2, 0], [4, 0], [10, 0], [12, 0], [0, 2], [6, 2], [8, 2], [14, 2]]) g.fillRect(x + a, y + b, 2, 2);
    });
    this.add.tileSprite(x0 - F, y0 - F, totalW + 2 * F, totalH + 2 * F, mar).setOrigin(0, 0).setDepth(-10005);
    const lados = Object.fromEntries((cfg.saidas || []).map((s) => [s.lado, { ...ZONAS[s.para], id: s.para }])), g = this.add.graphics().setDepth(-10004);
    // praia e águas rasas nos lados que dão para o mar; sobem pelas quinas
    const casas = [];
    for (let i = 0; i < MAP_SIZE; i++) { if (!lados.norte) casas.push([i, 0]); if (!lados.sul) casas.push([i, MAP_SIZE - 1]); if (!lados.oeste) casas.push([0, i]); if (!lados.leste) casas.push([MAP_SIZE - 1, i]); }
    const jogo = (x, y) => { const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return h - Math.floor(h); };
    for (const [r, cor] of [[108, 0x22486c], [72, 0x32628a], [44, 0x5892b0]]) { g.fillStyle(cor, 1); for (const [x, y] of casas) { const p = isoParaTela(x, y), k = r * (0.75 + jogo(x >> 1, y >> 1) * 0.5); g.fillEllipse(p.x, p.y, k * 2, k * 1.15, 14); } }
    g.fillStyle(0xcebe94, 1); for (const [x, y] of casas) { const p = isoParaTela(x, y); g.fillPoints(pontosHex(p.x, p.y, -9 - jogo(x, y) * 7), true); }
    // terra vizinha: mesmo ladrilho da região ao lado, escurecendo para longe
    const nevoa = this.add.graphics().setDepth(-10002);
    for (const [lado, z] of Object.entries(lados)) {
      const tema = ARTE_TEMAS[z.tema]?.chao || z.tema, suf = REINO_COR.vizinha(z.id), nome = `c_chao_${tema}_`;
      if (!this.textures.exists(nome + 0 + suf)) continue;
      const k = padrao('borda_' + tema + suf, (c) => { for (let l = -1; l <= 6; l++) for (let q = -1; q <= 3; q++) c.drawImage(this.textures.get(nome + (((q + 3) % 3 + (l + 6) * 2) % 3) + suf).getSourceImage(), q * TILE_W + ((l & 1) ? TILE_W / 2 : 0), l * LINHA_H); });
      const nx = Math.ceil(F / PX) * PX, ny = Math.ceil(F / PY) * PY;
      const [bx, by, bw, bh] = lado === 'norte' ? [x0, y0 - ny, totalW, ny + TILE_H] : lado === 'sul' ? [x0, y0 + (MAP_SIZE - 6) * LINHA_H, totalW, ny + 6 * LINHA_H] : lado === 'oeste' ? [x0 - nx, y0, nx + TILE_W, totalH] : [x0 + (MAP_SIZE - 3) * TILE_W, y0, nx + 3 * TILE_W, totalH];
      this.add.tileSprite(bx, by, bw, bh, k).setOrigin(0, 0).setDepth(-10003);
      for (let i = 0; i < 8; i++) { nevoa.fillStyle(0x0c0c16, 0.13); const d = 60 + i * 42; nevoa.fillRect(...(lado === 'norte' ? [bx, by, bw, y0 - d - by] : lado === 'sul' ? [bx, y0 + totalH + d, bw, F] : lado === 'oeste' ? [bx, by, x0 - d - bx, bh] : [x0 + totalW + d, by, F, bh])); }
    }
    // base sob o chão, para nenhuma emenda entre ladrilhos mostrar o que está embaixo
    this.add.rectangle(x0 + TILE_W, y0 + TILE_H, totalW - 2 * TILE_W, totalH - 2 * TILE_H, corFundo).setOrigin(0, 0).setDepth(-10001);
  }

  // Manchas suaves no chão (mato mais escuro, mais claro, terra batida) e trilhas: quebram o ladrilho repetido
  manchasDoChao(cfg) {
    const cores = { sol: [0x8d8a3c, 0xc9b268, 0xa88448, 0xb8935a], prisma: [0x3a4a5c, 0x5a5c80, 0x34384e, 0x6a6474], mar: [0xc4d4e4, 0xf4f8fc, 0xb4c4d8, 0xa8a49a], vesp: [0x2e3a34, 0x4e4460, 0x2a2834, 0x5a4a58], brasa: [0x2c2422, 0x54402e, 0x3a2420, 0x5c4a3e], campo: [0x5a6650, 0x84887a, 0x6c665a, 0x7c7468], bosque: [0x4a584a, 0x6a7462, 0x565a4e, 0x6a645a], margem: [0x687878, 0x9a9a90, 0x747268, 0x8a8274] }[this.tema];
    if (!cores || cfg.dungeon) return [];
    const moldes = [0, 1, 2].map((n) => {
      const k = 'mancha_' + n; if (this.textures.exists(k)) return k;
      const W = 240, H = 116, t = this.textures.createCanvas(k, W, H), g = t.getContext(); g.fillStyle = '#fff';
      // borda pontilhada em pixels de 2, como no resto da arte
      for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
        const a = Math.atan2((y - H / 2) * 2, x - W / 2), r = Math.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2)), b = 0.74 + 0.13 * Math.sin(a * 3 + n * 2) + 0.09 * Math.sin(a * 5 + n * 4);
        if (sorteCasa(x, y, 20 + n) > (r - b + 0.24) / 0.34) g.fillRect(x, y, 2, 2);
      }
      t.refresh(); return k;
    });
    const L = [], c = Math.floor(MAP_SIZE / 2), seco = (px, py) => { for (const a of [-100, -50, 0, 50, 100]) for (const b of [-44, 0, 44]) { const l = Math.round((py + b) / LINHA_H), k = Math.round((px + a) / TILE_W - (l & 1 ? 0.5 : 0)); if (this.mapa[l]?.[k] === T.AGUA) return false; } return true; }, por = (px, py, cor, alfa, s) => seco(px, py) && L.push({ tex: moldes[Math.floor(s * 3)], wx: Math.round(px - 120), wy: Math.round(py - 58), cor, alfa });
    for (let i = 0; i < 150; i++) { const p = isoParaTela(Math.floor(sorteCasa(i, 1, 21) * MAP_SIZE), Math.floor(sorteCasa(i, 2, 22) * MAP_SIZE)); por(p.x, p.y, cores[i % 3], 0.3 + sorteCasa(i, 3, 23) * 0.18, sorteCasa(i, 4, 24)); }
    // beira da estrada gasta nas regiões abertas
    if (!cfg.cidade) for (const s of cfg.saidas || []) for (let k = 4; k < c + 1; k += 1.5) for (const l of [-1, 1]) { const [vx, vy] = { norte: [0, -1], sul: [0, 1], leste: [1, 0], oeste: [-1, 0] }[s.lado], q = sorteCasa(Math.round(k * 2), l + 3, 26), p = isoParaTela(c, c); if (q > 0.25) por(p.x + vx * k * TILE_W + (vx ? 0 : l * (96 + q * 34)), p.y + vy * k * LINHA_H + (vy ? 0 : l * (42 + q * 20)), cores[3], 0.34, sorteCasa(Math.round(k * 2), l + 5, 27)); }
    if (cfg.cidadeNova) for (const s of cfg.saidas || []) for (let k = 13; k < c + 1; k++) {
      const [vx, vy] = { norte: [0, -1], sul: [0, 1], leste: [1, 0], oeste: [-1, 0] }[s.lado], p = isoParaTela(c + vx * k, c + vy * k);
      for (const j of [-0.4, 0.4]) por(p.x + (vx ? 0 : Math.sin(k * 0.7) * 14 + j * 60), p.y + (vy ? 0 : Math.sin(k * 0.7) * 8 + j * 26), cores[3], 0.3, sorteCasa(k, j > 0 ? 1 : 2, 25));
    }
    return L;
  }

  // Dungeon: colunas e tochas nas paredes de fundo, ossos e entulho no chão, selo na sala do chefe. Só desenho: nada bloqueia o caminho.
  decorarDungeon() {
    const [tom, fogo] = TOM_DUNGEON[this.tema] || TOM_DUNGEON.cripta, em = (x, y) => (dentroDoMapa(x, y) ? this.mapa[y][x] : T.PEDRA), sombra = this.add.graphics().setDepth(-9890);
    const por = (n, x, y, dy, prf, esc = 1) => { const o = ARTE_CENARIO[n], p = isoParaTela(x, y); return this.add.image(p.x, p.y + dy, 'c_' + n).setOrigin(o.ox, o.oy).setDepth(prf).setScale(esc).setTint(tom); };
    const luzes = [], usados = [];
    for (let y = 1; y < MAP_SIZE - 1; y++) for (let x = 1; x < MAP_SIZE - 1; x++) {
      const imp = y & 1, p = isoParaTela(x, y), s = sorteCasa(x, y, 31);
      if (this.mapa[y][x] === T.PEDRA) {
        // parede de fundo: as duas casas da frente são chão
        const se = em(x + imp, y + 1) !== T.PEDRA, so = em(x + imp - 1, y + 1) !== T.PEDRA;
        if (se || so) { sombra.fillStyle(0x05040a, 0.34); sombra.fillPoints([[-32, 8], [0, 17], [32, 8], [32, 18], [0, 29], [-32, 18]].map(([a, b]) => new Phaser.Geom.Point(p.x + a, p.y + b)), true); }
        if (!(se && so)) continue;
        // bloco solto no meio da sala é baixo: leva entulho ou coluna quebrada em cima, para não parecer buraco
        if (hexVizinhos({ x, y }).every((v) => em(v.x, v.y) !== T.PEDRA)) { const c = por(s < 0.35 ? 'coluna_quebrada' : 'entulho', x, y, s < 0.35 ? 2 : -4, prof(x, y) + 0.3, s < 0.35 ? 0.9 : 1.5); this.arvores.push(c); c.alta = c.displayHeight; c.meia = 26; continue; }
        const fundo = em(x, y - 1) === T.PEDRA && em(x, y - 2) === T.PEDRA; // pilar solto no meio da sala fica sem enfeite
        if (fundo && x % 5 === 2) { const c = por(s < 0.28 ? 'coluna_quebrada' : 'coluna', x, y, 14, prof(x, y) + 0.3); this.arvores.push(c); c.alta = c.displayHeight - 16; c.meia = 14; }
        else if (fundo && x % 5 === 0 && !usados.some(([a, b]) => Math.abs(a - x) < 4 && Math.abs(b - y) < 4)) { usados.push([x, y]); por('tocha', x, y, 4, prof(x, y) + 0.35, 1.3).setTint(0xffffff); luzes.push([p.x + 18, p.y - 35, prof(x, y) + 0.4]); }
      } else if (this.mapa[y][x] === T.CHAO) {
        const junto = hexVizinhos({ x, y }).some((v) => em(v.x, v.y) === T.PEDRA), n = s < (junto ? 0.035 : 0.004) ? 'entulho' : s < (junto ? 0.06 : 0.009) ? 'ossos' : s < (junto ? 0.075 : 0.013) ? 'caveira' : null;
        if (n) { const o = por(n, x, y, 2, -9800 + y, 0.9 + sorteCasa(x, y, 32) * 0.4).setFlipX(s * 1000 % 2 < 1); if (n !== 'entulho') o.setTint(0xe6e0d4); }
      }
    }
    const co = ARTE_CENARIO.chama;
    this.prepararClarao();
    for (const [x, y, d] of luzes) {
      const chao = this.add.image(x - 8, y + 79, 'clarao').setDisplaySize(290, 132).setTint(fogo).setAlpha(0.24).setBlendMode('ADD').setDepth(-9870), aura = this.add.image(x, y - 6, 'clarao').setDisplaySize(118, 118).setTint(fogo).setAlpha(0.34).setBlendMode('ADD').setDepth(d - 0.01), f = this.add.image(x, y, 'c_chama').setOrigin(co.ox, co.oy).setDepth(d).setTint(fogo).setScale(1.2);
      this.tweens.add({ targets: f, scaleY: 1.42, scaleX: 1.1, duration: 260 + (x * 7 + y) % 170, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: [aura, chao], alpha: '+=0.06', duration: 700 + (x + y) % 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    const salas = this.salasDungeon; if (salas?.length) { const c = salas[salas.length - 1], p = isoParaTela(Math.floor(c.x + c.w / 2), Math.floor(c.y + c.h / 2)), se = this.add.image(p.x, p.y, 'dg_selo').setDepth(-9880).setTint(fogo).setAlpha(0.42); this.tweens.add({ targets: se, alpha: 0.66, duration: 1900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); }
  }

  // Cidade nova: piso pintado, construções grandes, muro com torres nos portões e enfeites
  desenharCidade(cx, cy, arte) {
    const o = isoParaTela(cx, cy);
    this.add.image(o.x, o.y, 'c_piso_cidade_' + this.zona).setDepth(-9950);
    const por = (nome, dx, dy, vira, esc = 1) => {
      const p = isoParaTela(cx + dx, cy + dy), a = ARTE_CENARIO[nome];
      const s = this.add.image(p.x, p.y + 4, 'c_' + nome + this.sufixo).setOrigin(vira ? 1 - a.ox : a.ox, a.oy).setDepth(prof(cx + dx, cy + dy)).setFlipX(!!vira).setScale(esc);
      s.meia = s.displayWidth / 2 - 6; s.alta = s.displayHeight - 20; s.baixa = false;
      this.arvores.push(s);
      return s;
    };
    const cid = CIDADES_NOVAS[this.zona];
    for (const [dx, dy, tipo, vira] of cid.lotes) {
      const nome = typeof tipo === 'string' ? tipo : arte.casas[tipo], s = por(nome, dx, dy, vira), a = ARTE_CENARIO[nome];
      // a peça é ancorada no meio da base; o lote conta da quina da frente
      s.y -= 30; s.setDepth(prof(cx + dx, cy + dy) - 0.4); if (typeof tipo === 'string') s.y -= 6;
    }
    const LUZ = { brasa: [0, -88, 0xff8a3a], mar: [24, -88, 0xffe6a0], vesp: [28, -84, 0xb884ff] }[this.tema] || [0, -98, 0xffd870];
    for (const [dx, dy, nome] of cid.enfeites) { const s = por(arte[nome] || nome, dx, dy); if (nome === 'poste') { const luz = this.add.ellipse(s.x + LUZ[0], s.y + LUZ[1], 40, 40, LUZ[2], 0.16).setDepth(s.depth + 0.1); this.tweens.add({ targets: luz, alpha: 0.28, scale: 1.12, duration: 1400, yoyo: true, repeat: -1 }); } }
    for (let dy = -14; dy <= 14; dy++) for (let dx = -14; dx <= 14; dx++) if (muroDaCidade(dx, dy)) {
      if ((Math.abs(dx) === 2 && Math.abs(dy) > 8) || (Math.abs(dy) === 3 && Math.abs(dx) > 8)) por(arte.torre, dx, dy, false).setDepth(prof(cx + dx, cy + dy) + 0.2);
      // um pano de muro até cada vizinho da direita e de baixo
      const imp = (cy + dy) & 1, tem = (a, b) => muroDaCidade(dx + a, dy + b);
      const e = tem(1, 0), se = tem(imp, 1), so = tem(imp - 1, 1);
      if (e) por(arte.muro + '_e', dx, dy, false);
      if (se && !(e && tem(1, 0) && so)) por(arte.muro + '_se', dx, dy, false).setDepth(prof(cx + dx, cy + dy) + 0.1);
      if (so) por(arte.muro + '_so', dx, dy, false).setDepth(prof(cx + dx, cy + dy) + 0.1);
    }
  }

  // clarão macio, em degraus pontilhados (tochas das dungeons e fogueira dos acampamentos)
  prepararClarao() {
    if (this.textures.exists('clarao')) return;
    const t = this.textures.createCanvas('clarao', 128, 128), g = t.getContext(); g.fillStyle = '#fff';
    for (let y = 0; y < 128; y += 2) for (let x = 0; x < 128; x += 2) { const r = Math.hypot(x - 63, y - 63) / 63, f = Math.max(0, 1 - r) ** 1.3; g.globalAlpha = Math.max(0, Math.floor(f * 6 + sorteCasa(x, y, 40) * 0.9) / 6); if (g.globalAlpha > 0) g.fillRect(x, y, 2, 2); }
    t.refresh();
  }

  // Acampamento dos mapas altos: barracas, estandartes, carga, fogueira acesa e a cerca baixa em volta
  desenharAcampamento(cx, cy, acamp) {
    this.prepararClarao();
    const por = (nome, dx, dy, vira, alto) => {
      const p = isoParaTela(cx + dx, cy + dy), a = ARTE_CENARIO[nome];
      const s = this.add.image(p.x, p.y, 'c_' + nome).setOrigin(vira ? 1 - a.ox : a.ox, a.oy).setDepth(prof(cx + dx, cy + dy)).setFlipX(!!vira);
      if (alto) { s.meia = s.displayWidth / 2 - 8; s.alta = s.displayHeight - 30; this.arvores.push(s); }
      return s;
    };
    for (const [dx, dy, tipo, vira] of acamp.pecas) {
      const s = por(tipo + '_' + acamp.kit, dx, dy, vira, tipo === 'barraca' || tipo === 'tenda' || tipo === 'estandarte');
      if (tipo !== 'fogueira') continue;
      const [cor, luz] = { prisma: [0xffa040, 0xffb060], neve: [0xff9a3a, 0xffb060], astral: [0x6adcff, 0x6adcff], eclipse: [0xc27aff, 0xb060ff] }[acamp.kit];
      const chao = this.add.image(s.x, s.y + 6, 'clarao').setDisplaySize(300, 150).setTint(luz).setAlpha(0.3).setBlendMode('ADD').setDepth(-9870), aura = this.add.image(s.x, s.y - 16, 'clarao').setDisplaySize(110, 110).setTint(luz).setAlpha(0.32).setBlendMode('ADD').setDepth(s.depth + 0.02);
      const f = this.add.image(s.x, s.y - 3, 'c_chama').setOrigin(0.5, 1).setTint(cor).setScale(1.15, 1.25).setDepth(s.depth + 0.01);
      this.tweens.add({ targets: f, scaleY: 1.5, scaleX: 1.05, duration: 290, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: [aura, chao], alpha: '+=0.07', duration: 820, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    for (const k of acamp.anel) {
      const [dx, dy] = k.split(',').map(Number), imp = dy & 1, tem = (a, b) => acamp.anel.has((dx + a) + ',' + (dy + b)), e = tem(1, 0), se = tem(imp, 1), so = tem(imp - 1, 1);
      if (e) por(`cerca_${acamp.kit}_e`, dx, dy);
      if (se && !(e && so)) por(`cerca_${acamp.kit}_se`, dx, dy).setDepth(prof(cx + dx, cy + dy) + 0.1);
      if (so) por(`cerca_${acamp.kit}_so`, dx, dy).setDepth(prof(cx + dx, cy + dy) + 0.1);
    }
  }

  desenharMapa() {
    const rnd = mulberry32(777);
    this.arvores = [];
    // O chão é dividido em blocos de no máximo 2048x2048 px e desenhado UM bloco por vez
    // (abrir beginDraw em vários RenderTextures ao mesmo tempo descarta o batch WebGL dos demais blocos).
    const minX = -TILE_W / 2, minY = -TILE_H / 2;
    const totalW = MAP_SIZE * TILE_W + TILE_W / 2, totalH = (MAP_SIZE - 1) * LINHA_H + TILE_H;
    const MAX_RT = 2048;
    const colsRT = Math.ceil(totalW / MAX_RT), linsRT = Math.ceil(totalH / MAX_RT);
    const cw = Math.ceil(totalW / colsRT), ch = Math.ceil(totalH / linsRT);
    const corFundo = ZONAS[this.zona].dungeon ? { cripta: 0x282630, brasa: 0x2a1e1b, mar: 0x233445, sol: 0x51412b, vesp: 0x231c2e }[this.tema] || 0x282630 : { campo: 0x6f7468, bosque: 0x60655c, margem: 0x83827a, cripta: 0x4a4752, brasa: 0x3d3532, sol: 0xb49a52, mar: 0xd4dfe9, vesp: 0x3e3a48, prisma: 0x454860 }[this.tema] || 0x6f7468;
    // peças de cada cidade (o resto do mundo usa as normais)
    const ARTE_TEMA = ARTE_TEMAS[this.tema];
    const cfgZona = ZONAS[this.zona] || ZONAS[ZONA_INICIAL];
    const ehCidade = !!cfgZona.cidade;
    const nova = !!cfgZona.cidadeNova, acamp = acampamentoDe(this.zona);
    const templo = !nova && ehCidade && ARTE_TEMA && ARTE_TEMA.templo ? temploDaCidade(Math.floor(MAP_SIZE / 2)) : null;
    const centroMapa = Math.floor(MAP_SIZE / 2);
    const rua = (x, y) => ehCidade && !nova && ruaDaCidade(x, y, centroMapa) && Math.hypot(x - centroMapa, y - centroMapa) < 12.4;
    // manchas de terra no campo e na margem (ruído grosso, sempre igual)
    const terra = (x, y) => { const h = Math.sin(Math.floor(x / 3) * 12.9898 + Math.floor(y / 3) * 78.233) * 43758.5453; return h - Math.floor(h) < 0.13; };
    // em dungeons, ignora paredes maciças muito distantes de qualquer sala (evita milhares de sprites fora da tela)
    let paredeVisivel = null;
    if (cfgZona.dungeon) {
      paredeVisivel = Array.from({ length: MAP_SIZE }, () => new Uint8Array(MAP_SIZE));
      const R = 10;
      for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
        if (this.mapa[y][x] === T.PEDRA) continue;
        const y0 = Math.max(0, y - R), y1 = Math.min(MAP_SIZE - 1, y + R);
        const x0 = Math.max(0, x - R), x1 = Math.min(MAP_SIZE - 1, x + R);
        for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) paredeVisivel[yy][xx] = 1;
      }
    }
    const tilesChao = [];
    // dungeon: recorta o piso contínuo e a folha de blocos em quadros
    const dg = PISO_DUNGEON[this.tema] || 'cripta', texPiso = 'dg_piso_' + dg, texDg = 'dg_parede_' + dg;
    if (cfgZona.dungeon) {
      const tp = this.textures.get(texPiso), td = this.textures.get(texDg);
      if (!td.has('37')) for (let i = 0; i < 38; i++) td.add(i, 0, i * 64, 0, 64, 71);
      if (!tp.has('0_0')) for (let fx = 0; fx < 512; fx += 32) for (let fy = 0; fy < 432; fy += 27) tp.add(fx + '_' + fy, 0, fx, fy, TILE_W, TILE_H);
    }
    // franja: o mesmo chão de terra desmanchando em pontinhos, para a beira não mostrar o hexágono
    const franjas = [], ehTerra = (x, y) => dentroDoMapa(x, y) && this.mapa[y][x] !== T.AGUA && (estradaDoCampo(x, y, cfgZona) || (!ARTE_TEMA && this.tema !== 'cripta' && this.tema !== 'bosque' && terra(x, y)));
    const franja = (tex) => {
      const k = 'franja_' + tex; if (this.textures.exists(k)) return k;
      const W = 128, H = 72, t = this.textures.createCanvas(k, W, H), g = t.getContext(), im = this.textures.get(tex).getSourceImage();
      for (let l = -1; l <= 3; l++) for (let q = -1; q <= 2; q++) g.drawImage(im, q * TILE_W + (l & 1 ? 0 : 32), l * LINHA_H - 9);
      for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const r = Math.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2)); if (sorteCasa(x, y, 50) < (r - 0.5) / 0.46) g.clearRect(x, y, 2, 2); }
      t.refresh(); return k;
    };
    const gramas = [];
    const reflexos=this.add.graphics().setDepth(-9880);
    const [luz,meio,sombra]=({brasa:[0xffe895,0xff6c31,0x921748],mar:[0xbdffff,0x34b0da,0x28588e],
      vesp:[0xf9d4ff,0xc380fd,0x6332a4],prisma:[0xd4fffc,0x66d8dc,0x6750db],cripta:[0xc3caff,0x826dee,0x4f3190],
      sol:[0xfff5be,0xffbd54,0xaa542d]})[this.tema]||[0xcefff3,0x75d2be,0x3b7692];
    for (let y = 0; y < MAP_SIZE; y++) {
      for (let x = 0; x < MAP_SIZE; x++) {
        const tipo = this.mapa[y][x], suf = this.sufixoEm(x, y);
        const guardar = (img, nome) => { if (this.sufixo) this.pecasCor.push({ img, nome, x, y }); return img; };
        const p = isoParaTela(x, y);
        const variante = (x * 7 + y * 13) % 3;
        const emEstrada = !ehCidade && !cfgZona.dungeon && estradaDoCampo(x, y, cfgZona);
        let tema = tipo === T.AGUA ? 'agua' : (emEstrada || (this.tema !== 'cripta' && this.tema !== 'bosque' && terra(x, y))) ? 'terra' : this.tema;
        if (ARTE_TEMA) tema = tipo === T.AGUA ? ARTE_TEMA.agua : (rua(x, y) || emEstrada) ? ARTE_TEMA.rua : ARTE_TEMA.chao;
        const lote=Math.abs(Math.imul(x+1,7919)^Math.imul(y+5,3571)^Math.imul(x*y,167));
        if(tipo===T.CHAO && !emEstrada && !ehCidade && lote%39===0) {
          const u=p.x-8,h=p.y+3;
          reflexos.fillStyle(0x130e2b,.24).fillEllipse(u,h,21,6);
          reflexos.fillStyle(meio,.14).fillEllipse(u,h,26,10);
          for(const [dx,k] of [[-5,6],[4,8],[0,11+lote%5]]){
            const a=u+dx,b=h-k,c=a+dx*.62;
            reflexos.fillStyle(sombra,.94).fillTriangle(a-3,h-1,c,b,a+3,h-1);
            reflexos.fillStyle(meio,1).fillTriangle(a-3,h-1,c,b,a,h);
            reflexos.fillStyle(luz,1).fillTriangle(a-2,b+k*.52,c,b,a,b+k*.33);
          }
          reflexos.fillStyle(luz,.86).fillRect(u+7,h-12,2,2).fillRect(u-8,h-6,1,2);
        }else if(tipo===T.AGUA && lote%6===0){
          reflexos.fillStyle(luz,.38).fillRect(p.x-9,p.y,7,1).fillRect(p.x+1,p.y-2,4,1);
        }
        const base = `c_chao_${tema}_${variante}`;
        const wx = p.x - TILE_W / 2, wy = p.y - TILE_H / 2;
        if (cfgZona.dungeon && tipo !== T.AGUA) { if (!paredeVisivel || paredeVisivel[y][x]) tilesChao.push({ tex: texPiso, quadro: `${((wx % 512) + 512) % 512}_${(y * LINHA_H) % 432}`, wx, wy }); }
        else tilesChao.push({ base, x, y, wx, wy });
        if (!ehCidade && !cfgZona.dungeon && ehTerra(x, y)) { const viz = hexVizinhos({ x, y }); if (viz.some((q) => dentroDoMapa(q.x, q.y) && !ehTerra(q.x, q.y)) && !viz.some((q) => dentroDoMapa(q.x, q.y) && this.mapa[q.y][q.x] === T.AGUA)) franjas.push({ base, x, y, wx: Math.round(p.x - 64), wy: Math.round(p.y - 36) }); }
        const sorte = rnd();
        if (tipo === T.PEDRA && cfgZona.dungeon) {
          if (paredeVisivel && !paredeVisivel[y][x]) continue;
          // na beira das salas, blocos de pedra; no miolo da rocha, só o topo escuro
          const beira = hexVizinhos({ x, y }).some((q) => dentroDoMapa(q.x, q.y) && this.mapa[q.y][q.x] !== T.PEDRA), hVar = sorteCasa(x, y, 30);
          // parede na frente de um chão vira mureta baixa: nunca esconde o piso, o personagem, monstro ou baú
          const im = y & 1, ch = (a, b) => dentroDoMapa(a, b) && this.mapa[b][a] !== T.PEDRA, no = ch(x + im - 1, y - 1), ne = ch(x + im, y - 1), baixa = no || ne || ch(x - 1, y - 2) || ch(x, y - 2) || ch(x + 1, y - 2);
          const quadro = baixa ? 6 + (no ? 1 : 0) + (ne ? 2 : 0) + (ch(x - 1, y) ? 4 : 0) + (ch(x + 1, y) ? 8 : 0) + (ch(x + im - 1, y + 1) || ch(x + im, y + 1) ? 16 : 0) : beira ? (hVar < 0.58 ? 0 : hVar < 0.74 ? 1 : hVar < 0.9 ? 2 : 3) : hVar < 0.7 ? 4 : 5;
          // base do bloco 3D encaixada exatamente na ponta inferior do hexágono
          const imgP = this.add.image(p.x, p.y + TILE_H / 2, texDg, quadro).setOrigin(0.5, 1).setDepth(prof(x, y));
          const tintaFx = this.faixaDungeon && typeof FAIXAS_DUNGEON !== 'undefined' && FAIXAS_DUNGEON[this.faixaDungeon]?.tinta;
          if (tintaFx && tintaFx !== 0xffffff) imgP.setTint(tintaFx);
        } else if (tipo === T.SAIDA) {
          const portal = this.portais.find((o) => o.x === x && o.y === y);
          const meio = !portal || this.portais.filter((o) => o.para === portal.para).length < 2 || this.portais.filter((o) => o.para === portal.para)[1] === portal;
          if (meio) {
            // portal maior e chamativo na cor do destino, com aura luminosa no chão
            const dest = ZONAS[portal.para] || {}, tom = dest.cidade || dest.corDungeon || (dest.dungeon ? 'cripta' : 'cinza');
            const op = ARTE_CENARIO['portal_' + tom];
            const corAura = { rubro: 0xff6e4a, aureo: 0xffdc72, anil: 0x6cc8ff, violeta: 0xc28aff, cripta: 0xa878e8 }[tom] || 0xf0d898;
            const auraP = this.add.ellipse(p.x, p.y + 4, 72, 30, corAura, 0.24).setStrokeStyle(2, corAura, 0.75).setDepth(prof(x, y) - 0.05);
            this.tweens.add({ targets: auraP, scaleX: 1.12, scaleY: 1.12, alpha: 0.42, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            this.add.image(p.x, p.y + 8, 'c_portal_' + tom).setOrigin(op.ox, op.oy).setScale(1.48).setDepth(prof(x, y) + 0.2);
            const corTexto = { rubro: '#ff9a7a', aureo: '#ffe08a', anil: '#b8dcff', violeta: '#dcb8ff', cripta: '#c8a8e8' }[tom] || '#fff2cf';
            const prefDest = dest.dungeon ? '☠\uFE0E ' : '✦ ';
            const faixaDest = dest.dungeon ? (dest.faixaMin ? ` · Nv ${FAIXAS_DUNGEON[dest.faixaMin].min}+` : ' · escolha o nível') : dest.faixa ? ` · Nv ${dest.faixa[0]}–${dest.faixa[1]}` : '';
            if (dest.dungeon && portal.para === dungeonDoDia(Date.now())) {
              this.add.text(p.x, p.y - 137, '✦ Dungeon do dia', { fontFamily: '"Jersey 15", monospace', fontSize: '18px', color: '#ffd86c', stroke: '#120c06', strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(49000).setResolution(2);
            }
            this.add.text(p.x, p.y - 114, prefDest + (dest.nome || '') + faixaDest, {
              fontFamily: '"Jersey 15", monospace', fontSize: '20px', color: corTexto, stroke: '#120c06', strokeThickness: 4,
            }).setOrigin(0.5, 1).setDepth(49000).setResolution(2);
          }
        } else if (nova && (tipo === T.CASA || (tipo === T.PEDRA && Math.hypot(x - centroMapa, y - centroMapa) < 13.7))) {
          continue; // desenhado de uma vez em desenharCidade
        } else if (acamp && acamp.casas.has((x - centroMapa) + ',' + (y - centroMapa))) {
          continue; // desenhado de uma vez em desenharAcampamento
        } else if (tipo === T.CASA) {
          if (templo && y === templo.y && Math.abs(x - templo.x) === 1) continue; // o templo ocupa as 3 casas
          const lista = ARTE_TEMA ? ARTE_TEMA.casa : ['casa_a', 'casa_b'];
          const ehTemplo = !!(templo && x === templo.x && y === templo.y);
          const n = ehTemplo ? ARTE_TEMA.templo : lista[sorte < 0.55 ? 0 : 1], o = ARTE_CENARIO[n];
          const casa = guardar(this.add.image(p.x, p.y + 6, 'c_' + n + suf), 'c_' + n).setOrigin(o.ox, o.oy).setDepth(prof(x, y)).setScale(ehTemplo ? 1.38 : 1.24).setFlipX(sorte < 0.3);
          this.arvores.push(casa);
        } else if (tipo === T.PEDRA) {
          const n = ARTE_TEMA ? ARTE_TEMA.pedra[sorte < 0.46 ? 0 : sorte < 0.78 ? 1 : 2] : sorte < 0.36 ? 'pedra_a' : sorte < 0.74 ? 'pedra_b' : 'rocha_ponta', o = ARTE_CENARIO[n];
          guardar(this.add.image(p.x, p.y + 4, 'c_' + n + suf), 'c_' + n).setOrigin(o.ox, o.oy).setDepth(prof(x, y)).setScale(0.95 + sorteCasa(x, y, 5) * 0.6).setFlipX(sorteCasa(x, y, 6) < 0.5).setTint(ARTE_TEMA && COMUNS.has(n) ? TOM_COMUM[this.tema] : 0xffffff);
        } else if (tipo === T.ARVORE && ARTE_TEMA?.relevo && sorte > 0.62) {
          // montanhas onde a mata é fechada, cristais grandes no resto: só muda o desenho, a casa continua bloqueada igual
          const cheia = hexVizinhos({ x, y }).filter((q) => dentroDoMapa(q.x, q.y) && BLOQUEIA.has(this.mapa[q.y][q.x])).length >= 2;
          const n = ARTE_TEMA.relevo[cheia || sorte > 0.86 ? 0 : 1], o = ARTE_CENARIO[n];
          this.arvores.push(guardar(this.add.image(p.x, p.y + 6, 'c_' + n + suf), 'c_' + n).setOrigin(o.ox, o.oy).setDepth(prof(x, y)).setFlipX(((x * 5 + y * 3) & 3) < 2).setScale(0.75 + sorteCasa(x, y, 7) * 0.6).setTint(n === 'cristais' ? 0xffffff : [0xb4b4dc, 0xa8a4c8, 0xc4bce0][Math.floor(sorteCasa(x, y, 8) * 3)]));
        } else if (tipo === T.ARVORE) {
          const mata = pecaDaMata(MATA[this.tema] || MATA.campo, x, y), n = mata[0], o = ARTE_CENARIO[n];
          const arv = guardar(this.add.image(p.x + Math.round((rnd() - 0.5) * 4), p.y + 4, 'c_' + n + suf), 'c_' + n)
            .setOrigin(o.ox, o.oy).setDepth(prof(x, y)).setScale(1.42 + rnd() * 0.22).setFlipX(rnd() < 0.5);
          if (mata) { arv.setScale(mata[2] + sorteCasa(x, y, 3) * mata[3]).setTint(ARTE_TEMA && COMUNS.has(n) ? TOM_COMUM[this.tema] : [0xffffff, 0xe9efe6, 0xd6dfdc, 0xf4ecdc][Math.floor(sorteCasa(x, y, 4) * 4)]); arv.baixa = BAIXAS.has(n); }
          this.arvores.push(arv);
        } else if (tipo === T.CHAO && !emEstrada && !(nova && Math.hypot(x - centroMapa, y - centroMapa) < 14) && sorte < (cfgZona.dungeon ? (this.tema === 'vesp' ? 0.03 : 0) : this.tema === 'prisma' ? 0.04 : this.tema === 'vesp' ? 0.06 : 0.12) && this.tema !== 'cripta' && !(ARTE_TEMA && !ARTE_TEMA.tufo) && !(ARTE_TEMA && rua(x, y))) {
          gramas.push([p.x + (rnd() - 0.5) * 26, p.y + (rnd() - 0.5) * 10, x, y]);
        }
      }
    }
    if (cfgZona.dungeon) this.decorarDungeon();
    if (nova) this.desenharCidade(centroMapa, centroMapa, ARTE_TEMA.cidade);
    if (acamp) this.desenharAcampamento(centroMapa, centroMapa, acamp);
    // Renderiza cada bloco do chão isoladamente (beginDraw → tiles + tufos → endDraw) para nunca falhar em WebGL
    const tufo = (ARTE_TEMA && ARTE_TEMA.tufo) || 'grama', og = ARTE_CENARIO[tufo];
    const tufosPos = gramas.map(([gx, gy, x, y]) => ({ x, y, wx: Math.round(gx - og.w * og.ox), wy: Math.round(gy - og.h * og.oy) }));
    const temBorda = !cfgZona.dungeon;
    if (temBorda) this.desenharBorda(cfgZona, totalW, totalH, corFundo);
    const manchas = this.manchasDoChao(cfgZona);
    // na beira da cor, o ladrilho colorido desmancha em pontinhos por cima do cinza
    const beiraDaCor = () => (!(this.parteCor > 0 && this.parteCor < 1) ? [] : tilesChao.filter((t) => {
      if (!t.base || this.sufixoEm(t.x, t.y)) return false;
      const viz = hexVizinhos(t).filter((q) => dentroDoMapa(q.x, q.y)), agua = this.mapa[t.y][t.x] === T.AGUA;
      return viz.some((q) => this.sufixoEm(q.x, q.y)) && viz.every((q) => (this.mapa[q.y][q.x] === T.AGUA) === agua);
    }).map((t) => ({ ...t, wx: t.wx - 32, wy: t.wy - 18 })));
    // desenha o chão inteiro; quando a cor avança com o mapa aberto, roda de novo nos mesmos blocos
    this.pintarChao = () => {
    const nome = (t) => t.tex || t.base + this.sufixoEm(t.x, t.y), chaoDaVez = tilesChao.map((t) => ({ ...t, tex: nome(t) }));
    const beiras = [...beiraDaCor(), ...franjas].map((f) => ({ tex: franja(nome(f)), wx: f.wx, wy: f.wy })), tufosDaVez = tufosPos.map((t) => ({ ...t, tex: 'c_' + tufo + this.sufixoEm(t.x, t.y) }));
    for (let ly = 0; ly < linsRT; ly++) for (let cx = 0; cx < colsRT; cx++) {
      const bx = Math.floor(minX + cx * cw), by = Math.floor(minY + ly * ch);
      const w = Math.min(cw, totalW - cx * cw) + 2, h = Math.min(ch, totalH - ly * ch) + 2;
      const n = ly * colsRT + cx, rt = this.rtsChao[n] ? this.rtsChao[n].clear() : (this.rtsChao[n] = this.add.renderTexture(bx, by, w, h).setOrigin(0, 0).setDepth(-10000));
      if (!temBorda) rt.fill(corFundo);
      rt.beginDraw();
      for (let i = 0; i < chaoDaVez.length; i++) {
        const t = chaoDaVez[i];
        if (t.wx + TILE_W <= bx || t.wy + TILE_H <= by || t.wx >= bx + w || t.wy >= by + h) continue;
        if (t.quadro) rt.batchDrawFrame(t.tex, t.quadro, Math.round(t.wx - bx), Math.round(t.wy - by)); else rt.batchDraw(t.tex, Math.round(t.wx - bx), Math.round(t.wy - by));
      }
      for (const f of beiras) if (f.wx + 128 > bx && f.wy + 72 > by && f.wx < bx + w && f.wy < by + h) rt.batchDraw(f.tex, f.wx - bx, f.wy - by);
      for (const m of manchas) if (m.wx + 240 > bx && m.wy + 116 > by && m.wx < bx + w && m.wy < by + h) rt.batchDraw(m.tex, m.wx - bx, m.wy - by, m.alfa, m.cor);
      for (let i = 0; i < tufosDaVez.length; i++) {
        const g = tufosDaVez[i];
        if (g.wx + og.w <= bx || g.wy + og.h <= by || g.wx >= bx + w || g.wy >= by + h) continue;
        rt.batchDraw(g.tex, g.wx - bx, g.wy - by);
      }
      rt.endDraw();
      const tintaChao = cfgZona.dungeon && this.faixaDungeon && typeof FAIXAS_DUNGEON !== 'undefined' && FAIXAS_DUNGEON[this.faixaDungeon]?.tinta;
      if (tintaChao && tintaChao !== 0xffffff) rt.setTint(tintaChao);
    }
    };
    this.pintarChao();

    // Margens bem definidas entre terra e água/mar/lava/pântano (para nunca confundir mar com chão)
    const gMargem = this.add.graphics().setDepth(-9900);
    const corBordaEsc = { brasa: 0x2a0c06, mar: 0x0d2842, vesp: 0x120a24, prisma: 0x0d1228 }[this.tema] || 0x162430;
    const espumaDoTema = { brasa: 0xffaa44, mar: 0xd8f4ff, vesp: 0x9a70e0, prisma: 0x8cc8ff }[this.tema];
    // Índice da aresta do hexágono correspondente a cada direção em HEX_DIRS: [E, NE, NW, W, SW, SE]
    const ARESTA_DIR = [[1, 2], [0, 1], [5, 0], [4, 5], [3, 4], [2, 3]];
    this.pintarMargens = () => { gMargem.clear(); for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
      if (this.mapa[y][x] !== T.AGUA) continue;
      const p = isoParaTela(x, y), corEspuma = espumaDoTema || (this.sufixoEm(x, y) ? 0xaabac6 : 0xb8e4ff);
      const pts = pontosHex(p.x, p.y, 0.5);
      const ptsIn = pontosHex(p.x, p.y, 3.2);
      const viz = hexVizinhos({ x, y });
      for (let d = 0; d < 6; d++) {
        const nb = viz[d];
        if (!dentroDoMapa(nb.x, nb.y) || this.mapa[nb.y][nb.x] === T.AGUA) continue;
        const [i0, i1] = ARESTA_DIR[d];
        gMargem.lineStyle(3.5, corBordaEsc, 0.92);
        gMargem.lineBetween(pts[i0].x, pts[i0].y, pts[i1].x, pts[i1].y);
        gMargem.lineStyle(1.6, corEspuma, 0.78);
        gMargem.lineBetween(ptsIn[i0].x, ptsIn[i0].y, ptsIn[i1].x, ptsIn[i1].y);
      }
    } };
    this.pintarMargens();

    // Placas de direção perto da praça central: busca uma casa livre sem árvore/casa na frente ou atrás
    const dPlaca = cfgZona.cidade ? 14 : 6;
    const PLACAS = {
      norte: { dx: 2, dy: -dPlaca, seta: '↑' },
      sul:   { dx: -2, dy: dPlaca, seta: '↓' },
      leste: { dx: dPlaca, dy: -2, seta: '→' },
      oeste: { dx: -dPlaca, dy: 2, seta: '←' },
    };
    const usadasPlacas = new Set();
    const temAlto = (x, y) => dentroDoMapa(x, y) && (this.mapa[y][x] === T.ARVORE || this.mapa[y][x] === T.CASA || this.mapa[y][x] === T.PEDRA);
    const acharCasaPlaca = (bx, by) => {
      let melhor = null, melhorNota = Infinity;
      for (let r = 0; r <= 4; r++) {
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          const x = bx + dx, y = by + dy;
          if (!dentroDoMapa(x, y) || this.mapa[y][x] !== T.CHAO || usadasPlacas.has(x + ',' + y)) continue;
          const nota = Math.hypot(dx, dy) + (temAlto(x, y + 1) ? 12 : 0) + (temAlto(x, y - 1) ? 6 : 0) + (temAlto(x - 1, y) || temAlto(x + 1, y) ? 2 : 0);
          if (nota < melhorNota) { melhorNota = nota; melhor = { x, y }; }
        }
        if (melhor && melhorNota < 3) break;
      }
      return melhor;
    };
    for (const s of cfgZona.saidas || []) {
      const o = PLACAS[s.lado];
      if (!o) continue;
      const posPlaca = acharCasaPlaca(centroMapa + o.dx, centroMapa + o.dy);
      if (!posPlaca) continue;
      usadasPlacas.add(posPlaca.x + ',' + posPlaca.y);
      const pp = isoParaTela(posPlaca.x, posPlaca.y);
      const dest = ZONAS[s.para] || {};
      const corTxt = dest.cidade ? { rubro: '#ff9a7a', aureo: '#ffe08a', anil: '#b8dcff', violeta: '#dcb8ff' }[dest.cidade] : '#efe4cc';
      this.add.image(pp.x, pp.y + 4, 'placa').setOrigin(0.5, 0.92).setDepth(prof(posPlaca.x, posPlaca.y) + 0.1);
      this.add.text(pp.x, pp.y - 34, `${o.seta} ${dest.nome || s.para}`, {
        fontFamily: '"Jersey 15", monospace', fontSize: '15px', color: corTxt, stroke: '#120c06', strokeThickness: 3,
      }).setOrigin(0.5, 1).setDepth(48500).setResolution(2);
    }
  }

  // O reino recupera a cor: com o mapa aberto, o pedaço novo ganha cor ali mesmo, com pingos de tinta onde ela acabou de chegar.
  avancarCor(parte) {
    const antes = this.parteCor; this.parteCor = parte;
    const cam = this.cameras.main.worldView, cores = [0xe0503c, 0xf2dc96, 0x7da6d8, 0xbe96e6], calmo = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.pintarChao(); this.pintarMargens();
    for (const p of this.pecasCor) { const k = p.nome + this.sufixoEm(p.x, p.y); if (p.img.scene && p.img.texture.key !== k) p.img.setTexture(k); }
    for (const v of this.veios || []) { const k = (v.cheio ? 'c_veio_' + v.tipo : 'c_veio_vazio') + this.sufixoEm(v.x, v.y); if (v.sprite?.scene && v.sprite.texture.key !== k) v.sprite.setTexture(k); }
    if (calmo) return;
    const novas = [];
    for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
      const p = isoParaTela(x, y);
      if (cam.contains(p.x, p.y) && !this.sufixoEm(x, y) && !REINO_COR.pintada(this.zona, x, y, antes)) novas.push({ x, y, p });
    }
    // no máximo 90 pingos, espalhados pela tela toda
    for (const { x, y, p } of novas.filter((c) => sorteCasa(c.x, c.y, 78) < 90 / novas.length)) {
      const g = this.add.image(p.x, p.y, 'passo').setTint(cores[(x * 7 + y * 3) & 3]).setDepth(-9860).setScale(0.6).setAlpha(0);
      this.tweens.add({ targets: g, scale: 4.4, alpha: { from: 0.85, to: 0 }, delay: sorteCasa(x, y, 77) * 700, duration: 900, ease: 'Quad.easeOut', onComplete: () => g.destroy() });
    }
  }

  // Árvores na frente do personagem ficam transparentes para ele não sumir.
  update(tempo, dt) {
    if (!this.jogador) return;
    COSMETICO.seguir(this.jogador, tempo, dt);
    this.clarearChefao();
    if (this.espadaAlvo && this.espadaAlvo.scene) {
      const m = this.alvoCombate;
      if (!m || !m.vivo || this.emCombate) this.espadaAlvo.setVisible(false);
      else this.espadaAlvo.setVisible(true).setPosition(m.sprite.x, m.sprite.y - alturaMonstro(m.tipo) - 22);
    }
    this.andarPeloTeclado();
    // Nomes e balões de fala acompanham os personagens
    // Coleta automática de loot dropado no chão quando o jogador se aproxima (<= 2 casas)
    if (this.lootChao && this.lootChao.length) {
      for (let i = this.lootChao.length - 1; i >= 0; i--) {
        const lt = this.lootChao[i];
        if (hexDist(this.pos, lt) <= 2) this.coletarLootChao(lt);
      }
    }
    this.meuNome.setPosition(this.jogador.x, this.jogador.y - 94);
    this.meuNome.titulo?.setPosition(this.meuNome.x, this.meuNome.y).setVisible(this.meuNome.visible);
    if (this.auraRaridade && this.auraRaridade.cont && this.auraRaridade.cont.scene) {
      this.auraRaridade.cont.setPosition(this.jogador.x, this.jogador.y - 2).setDepth(this.jogador.depth - 0.2).setVisible(this.jogador.visible);
    }
    if (this.haloImune && this.haloImune.scene) this.haloImune.setPosition(this.jogador.x, this.jogador.y - 2);
    for (const o of this.outros.values()) {
      o.nome.setPosition(o.sprite.x, o.sprite.y - 94);
      o.nome.titulo?.setPosition(o.nome.x, o.nome.y).setVisible(o.nome.visible);
      if (o.aura) o.aura.setPosition(o.sprite.x, o.sprite.y - 2);
      COSMETICO.seguir(o.sprite, tempo, dt);
    }
    if (this.baloes && this.baloes.size) {
      for (const [id, b] of this.baloes.entries()) {
        const sp = id === 'eu' ? this.jogador : this.outros.get(id)?.sprite;
        if (!sp || !sp.scene || !b.cont || !b.cont.scene) { b.cont?.destroy(); this.baloes.delete(id); continue; }
        b.cont.setPosition(sp.x, sp.y - 116);
      }
    }

    const jx = this.jogador.x, jy = this.jogador.y, jd = this.jogador.depth;
    // Otimização: só recalcula transparência de árvores quando o personagem se move ou enquanto alguma árvore está em transição
    if (jx !== this._ultJx || jy !== this._ultJy || this._arvAnimando) {
      this._ultJx = jx; this._ultJy = jy;
      let animando = false;
      for (const a of this.arvores) {
        const dy = a.y - jy;
        const naFrente = a.depth > jd && dy > 0 && dy < (a.alta || 130) && Math.abs(a.x - jx) < (a.meia || 40);
        const alvo = naFrente ? 0.4 : 1;
        if (a.alpha !== alvo) {
          a.setAlpha(Phaser.Math.Linear(a.alpha, alvo, 0.25));
          if (Math.abs(a.alpha - alvo) < 0.02) a.setAlpha(alvo);
          else animando = true;
        }
      }
      this._arvAnimando = animando;
    }
  }

  // Casa livre e alcançável mais próxima (impede qualquer personagem de nascer ou parar em água, casa, pedra ou ilha isolada)
  casaLivre(x, y) {
    const c = this.inicioZona || { x: Math.floor(MAP_SIZE / 2), y: Math.floor(MAP_SIZE / 2) };
    const valida = (tx, ty) => dentroDoMapa(tx, ty)
      && !BLOQUEIA.has(this.mapa[ty][tx])
      && this.mapa[ty][tx] !== T.SAIDA
      && (!this.alcancaveis || this.alcancaveis.has(`${tx},${ty}`));
    if (valida(x, y)) return { x, y };
    for (let r = 1; r <= 6; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (valida(x + dx, y + dy)) return { x: x + dx, y: y + dy };
      }
    }
    return { x: c.x, y: c.y };
  }

  // zoom em passos de 0.5 com limite de afastamento (zoom out) para o mapa não ficar distante demais
  mudarZoom(passo) {
    const cam = this.cameras.main;
    const min = zoomMinMundo(), max = zoomMaxMundo();
    const novo = Math.round(Phaser.Math.Clamp(cam.zoom + passo * 0.5, min, max) * 2) / 2;
    if (novo === cam.zoom) return;
    cam.setZoom(novo);
    this.zoomManual = true;
    this.prenderCamera();
  }

  prenderCamera() {
    const cam = this.cameras.main;
    const z = Math.max(0.5, cam.zoom || 1);
    const d = DPR();
    // Folga em coordenadas do mundo proporcional ao zoom/DPR para que a HUD (barra inferior, chat, retrato, menu)
    // NUNCA tampe a extremidade inferior, superior ou lateral do mapa nem impeça cliques nos portais da borda.
    const folgaTopo = Math.max(140, Math.round(145 * d / z));
    const folgaBaixo = Math.max(115, Math.round(135 * d / z));
    const folgaLado = Math.max(70, Math.round(85 * d / z));
    const mapW = MAP_SIZE * TILE_W + TILE_W / 2;
    const mapH = (MAP_SIZE - 1) * LINHA_H + TILE_H;
    cam.setBounds(-TILE_W / 2 - folgaLado, -TILE_H / 2 - folgaTopo, mapW + folgaLado * 2, mapH + folgaTopo + folgaBaixo);
    cam.setBackgroundColor(0x161412);
  }

  // passa para a região vizinha (ou entra/sai da dungeon)
  atravessar(portal) {
    if (this.atravessando) return;
    // um monstro pegou você antes da resposta do teleporte ou do convite: a viagem sai quando a luta acabar
    if (this.emCombate || this.iniciandoCombate) { this.viagemPendente = portal; return; }
    this.viagemPendente = null;
    this.atravessando = true;
    this.fila = [];
    this.proximoAlvo = null;
    this.alvoCombate = null;
    this.alvoInteracao = null;
    this.andando = false;
    this.pararPendente = false;
    this.teclas?.clear();
    if (this.jogador) { this.tweens.killTweensOf(this.jogador); VISUAL.parar(this.jogador); }
    this.marcasCaminho?.clear(true, true);
    let chegada = portal.chega;
    if (ZONAS[portal.para]?.dungeon) {
      const seed = portal.sementeDungeon || (((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0) || 1);
      const faixa = Number(portal.faixaTier) || 0;
      this.registry.set('sementeDungeon', seed);
      this.registry.set('faixaDungeon', faixa);
      chegada = gerarZona(portal.para, seed).inicio;
      if (!portal.sementeDungeon) this.rede?.enviarDuplaDungeon?.(portal.para, seed, faixa);
    } else {
      this.registry.set('sementeDungeon', 0);
      this.registry.set('faixaDungeon', 0);
    }
    const p = { ...this.personagem, zona: portal.para, x: chegada.x, y: chegada.y };
    this.registry.set('personagem', p);
    this.rede?.mudarZona(portal.para, chegada.x, chegada.y);
    this.cameras.main.fadeOut(260, 10, 8, 12);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart());
  }

  criarRotulo(texto, eu) {
    return this.add.text(0, 0, texto, {
      fontFamily: '"Jersey 15", system-ui, sans-serif', fontSize: '15px',
      color: eu ? '#ffffff' : '#b8ecff', stroke: '#111114', strokeThickness: 3,
    }).setOrigin(0.5, 1).setDepth(50000).setResolution(2);
  }

  // Título de conquista: linha dourada logo abaixo do nome. O nome sobe só o espaço dela.
  porTitulo(rotulo, id) {
    const txt = REGRAS.tituloTexto(id);
    if (!rotulo?.scene || (rotulo.titulo?.text || '') === txt) return;
    rotulo.titulo?.destroy(); rotulo.titulo = null;
    rotulo.setOrigin(0.5, txt ? 1 + 13 / rotulo.height : 1);
    if (!txt) return;
    rotulo.titulo = this.add.text(rotulo.x, rotulo.y, txt, {
      fontFamily: '"Jersey 15", system-ui, sans-serif', fontSize: '15px', color: '#ffd98a', stroke: '#111114', strokeThickness: 3,
    }).setOrigin(0.5, 1).setDepth(50000).setResolution(2).setVisible(rotulo.visible);
    if (!rotulo.tituloLigado) { rotulo.tituloLigado = true; rotulo.once('destroy', () => rotulo.titulo?.destroy()); }
  }

  criarJogador() {
    this.pos = this.casaLivre(this.personagem.x, this.personagem.y);
    const p = isoParaTela(this.pos.x, this.pos.y);
    this.jogador = VISUAL.criar(this, p.x, p.y + 6, this.personagem.classe, VISUAL.corPrincipal(this.personagem), 'S', VISUAL.aparenciaDe(this.personagem));
    this.jogador.setDepth(prof(this.pos.x, this.pos.y) + 0.5);
    this.meuNome = this.criarRotulo(`${this.personagem.nome} · Nv ${this.personagem.nivel}`, true);
    this.atualizarAuraJogador();
    this.atualizarCosmeticos();
    // com o mapa já aberto, adianta as poses de ataque para a primeira luta
    this.time.delayedCall(8000, () => VISUAL.prepararGolpe(this, this.personagem.classe, VISUAL.corPrincipal(this.personagem), VISUAL.aparenciaDe(this.personagem)));
    this.andando = false;
    this.fila = [];
    this.outros = new Map(); // id → { sprite, nome, pos, fila, andando }
  }

  atualizarAuraJogador() {
    if (this.auraRaridade) {
      this.auraRaridade.timer?.remove(false);
      this.auraRaridade.cont?.destroy();
      this.auraRaridade = null;
    }
    if (!this.jogador || !this.personagem) return;
    const ap = VISUAL.aparenciaDe(this.personagem);
    const rar = ap && ap.raridadeTopo;
    if (rar !== 'epico' && rar !== 'lendario' && rar !== 'mitico') return;
    const cfg = rar === 'mitico'
      ? { c1: 0xff9526, c2: 0xffe0a0, r1: 40, r2: 28, a1: 0.28, part: 500 }
      : rar === 'lendario'
        ? { c1: 0xff4d4d, c2: 0xffb8a8, r1: 36, r2: 25, a1: 0.26, part: 620 }
        : { c1: 0xb874ff, c2: 0xe6c8ff, r1: 30, r2: 20, a1: 0.20, part: 950 };
    const anelExt = this.add.ellipse(0, 0, cfg.r1, cfg.r1 * 0.46, cfg.c1, cfg.a1)
      .setStrokeStyle(1.6, cfg.c2, 0.88);
    const anelInt = this.add.ellipse(0, 0, cfg.r2, cfg.r2 * 0.44, cfg.c2, 0.18)
      .setStrokeStyle(1.2, 0xffffff, 0.72);
    const filhos = [anelExt, anelInt];
    if (rar === 'lendario' || rar === 'mitico') {
      const pilar = this.add.rectangle(0, -22, rar === 'mitico' ? 16 : 13, rar === 'mitico' ? 44 : 38, cfg.c1, rar === 'mitico' ? 0.13 : 0.10);
      filhos.push(pilar);
      this.tweens.add({ targets: pilar, alpha: 0.22, scaleX: 1.12, duration: 950, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    const cont = this.add.container(this.jogador.x, this.jogador.y - 2, filhos).setDepth(prof(this.pos.x, this.pos.y) + 0.1);
    this.tweens.add({ targets: anelExt, scaleX: 1.10, scaleY: 1.10, alpha: cfg.a1 + 0.16, duration: 850, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: anelInt, scaleX: 0.92, scaleY: 0.92, alpha: 0.36, duration: 680, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // Faíscas luminosas proporcionais ao redor do boneco
    const timer = this.time.addEvent({
      delay: cfg.part, loop: true,
      callback: () => {
        if (!this.jogador || !this.jogador.visible || this.emCombate || !this.sys.isActive()) return;
        const fx = this.jogador.x + (Math.random() - 0.5) * 24;
        const fy = this.jogador.y - 3 - Math.random() * 12;
        const corP = (rar === 'mitico' && Math.random() < 0.45) ? 0xffd166 : cfg.c2;
        const sp = this.add.circle(fx, fy, rar === 'epico' ? 1.4 : 1.8, corP, 0.92).setDepth(this.jogador.depth + 0.3);
        this.tweens.add({ targets: sp, y: fy - 28 - Math.random() * 14, x: fx + (Math.random() - 0.5) * 8, alpha: 0, scale: 0.25, duration: 720, onComplete: () => sp.destroy() });
      },
    });
    this.auraRaridade = { cont, timer, rar };
  }

  soltarRastroConjunto(x, y) {
    if (!this.personagem || !REGRAS.conjuntosAtivos) return;
    const ativos = REGRAS.conjuntosAtivos(this.personagem).filter((c) => c.ativo);
    if (!ativos.length) return;
    const cj = ativos[0];
    const completo = cj.qtd >= 3;
    const COR_CJ = { rubro: 0xff5e3a, aureo: 0xffd166, anil: 0x5ebfff, violeta: 0xc882ff, neutro: 0xd8d2c4 };
    const cor = COR_CJ[cj.cor] || 0xf2dc96;
    const p = isoParaTela(x, y);
    const halo = this.add.ellipse(p.x, p.y + 3, completo ? 30 : 22, completo ? 14 : 10, cor, completo ? 0.34 : 0.24)
      .setStrokeStyle(completo ? 1.5 : 1, cor, 0.85).setDepth(-9350);
    this.tweens.add({ targets: halo, scaleX: 1.35, scaleY: 1.35, alpha: 0, duration: 640, onComplete: () => halo.destroy() });
    const nPart = completo ? 3 : 1;
    for (let i = 0; i < nPart; i++) {
      const sx = p.x + (Math.random() - 0.5) * 18;
      const sy = p.y + (Math.random() - 0.5) * 8;
      const pt = this.add.circle(sx, sy, completo ? 2.2 : 1.7, cor, 0.92).setDepth(prof(x, y) + 0.2);
      this.tweens.add({ targets: pt, y: sy - 16 - Math.random() * 10, alpha: 0, scale: 0.2, duration: 560, onComplete: () => pt.destroy() });
    }
  }

  // ---------- Monstros no mundo ----------
  // Por enquanto cada jogador vê os próprios monstros. Na versão com servidor eles serão compartilhados.

  criarMonstros() {
    const ehDung = !!ZONAS[this.zona]?.dungeon;
    const tagDung = ehDung && this.sementeDungeon ? `${this.zona}@${this.sementeDungeon}` : this.zona;
    const mortosRun = ehDung ? (this.personagem?.estado_servidor?.monstros || {}) : null;
    // A lista vem de mapa.js: nas dungeons usa a mesma semente aleatorizada e faixa de nível da run (sem respawn até sair!)
    this.monstros = listaMonstros(this.mapa, this.zona, this.sementeDungeon, this.faixaDungeon).map((m, i) => {
      const obj = { ...this.novoMonstro(m.x, m.y, m.tipo), indice: i, sala: m.sala };
      if (mortosRun && mortosRun[`${tagDung}:${i}`]) {
        obj.vivo = false;
        obj.sprite?.setVisible(false);
        obj.rotulo?.setVisible(false);
        obj.aura?.setVisible(false);
      }
      return obj;
    });
    // Chefão de raid desta região: existe na lista o tempo todo, mas só aparece na hora dele
    this.chefao = this.monstros.find((m) => REGRAS.MONSTROS[m.tipo]?.mundial) || null;
    this.atualizarChefoes(true);
    this.time.addEvent({ delay: 3000, loop: true, callback: () => this.atualizarChefoes() });
    // Passeiam devagar perto de casa
    this.time.addEvent({ delay: 1400, loop: true, callback: () => this.passearMonstros() });
    // Atualiza barras de carregamento de respawn de monstros derrotados (leve: 4x/s)
    this.time.addEvent({ delay: 250, loop: true, callback: () => this.atualizarRespawnsMonstros() });
  }

  aplicarImunidadeAggro(ms = 6000) {
    this.imuneAggroAte = this.time.now + ms;
    if (this.haloImune && this.haloImune.scene) this.haloImune.destroy();
    if (!this.jogador) return;
    this.haloImune = this.add.ellipse(this.jogador.x, this.jogador.y - 2, 46, 22, 0x6ec8ff, 0.22)
      .setStrokeStyle(2, 0xb8ecff, 0.85).setDepth(prof(this.pos.x, this.pos.y) + 0.15);
    this.tweens.add({ targets: this.haloImune, scaleX: 1.15, scaleY: 1.15, alpha: 0.48, duration: 500, yoyo: true, repeat: -1 });
    this.time.delayedCall(ms, () => {
      if (this.haloImune && this.haloImune.scene && this.time.now >= this.imuneAggroAte - 50) {
        this.haloImune.destroy();
        this.haloImune = null;
      }
    });
  }

  atualizarRespawnsMonstros() {
    if (!this.monstros || !this.monstros.length) return;
    const agora = this.time.now;
    for (const gm of this.monstros) {
      if (gm.vivo || !gm.respawnFim) continue;
      const total = Math.max(1, gm.respawnFim - gm.respawnInicio);
      const frac = Math.max(0, Math.min(1, (agora - gm.respawnInicio) / total));
      const faltam = Math.max(0, Math.ceil((gm.respawnFim - agora) / 1000));
      if (gm.barraRespFill && gm.barraRespFill.scene) gm.barraRespFill.width = Math.round(38 * frac);
      if (gm.rotulo && gm.rotulo.scene) gm.rotulo.setText(`⏳ ${faltam}s`);
      if (agora >= gm.respawnFim) {
        // Nunca renasce em cima do jogador: com ele por perto, volta em outra casa da mesma área
        const volta = this.casaDeVolta(gm);
        if (!volta) { gm.respawnInicio = agora; gm.respawnFim = agora + 5000; continue; }
        gm.respawnFim = 0;
        gm.respawnInicio = 0;
        if (gm.barraRespBg && gm.barraRespBg.scene) { gm.barraRespBg.destroy(); gm.barraRespBg = null; }
        if (gm.barraRespFill && gm.barraRespFill.scene) { gm.barraRespFill.destroy(); gm.barraRespFill = null; }
        if (!gm.sprite || !gm.sprite.scene) continue;
        const p = isoParaTela(volta.x, volta.y);
        gm.pos = volta;
        gm.alertado = false;
        const infoResp = REGRAS.MONSTROS[gm.tipo];
        gm.sprite.setPosition(p.x, p.y + 4).setDepth(prof(volta.x, volta.y) + 0.3).setAlpha(1).setVisible(true);
        if (tintaMonstro(gm.tipo)) gm.sprite.setTint(tintaMonstro(gm.tipo)); else gm.sprite.clearTint();
        gm.rotulo.setPosition(p.x, p.y - alturaMonstro(gm.tipo) - 4).setText(gm.rotuloOriginal || gm.rotulo.text).setAlpha(1).setVisible(true);
        if (gm.aura && gm.aura.scene) gm.aura.setPosition(p.x, p.y + 4).setDepth(prof(volta.x, volta.y) - 0.1).setAlpha(0.22).setVisible(true);
        gm.vivo = true;
      }
    }
  }

  // Onde o monstro volta: na casa dele ou, se houver jogador a 2 casas ou menos dela, na casa livre mais perto dali
  casaDeVolta(gm) {
    const serve = (c) => dentroDoMapa(c.x, c.y) && !BLOQUEIA.has(this.mapa[c.y][c.x]) && this.mapa[c.y][c.x] !== T.SAIDA
      && (!this.alcancaveis || this.alcancaveis.has(`${c.x},${c.y}`)) && hexDist(c, this.pos) > 2
      && !this.monstros.some((o) => o !== gm && o.vivo && o.pos.x === c.x && o.pos.y === c.y);
    if (hexDist(gm.casa, this.pos) > 2) return { ...gm.casa };
    const perto = [];
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const c = { x: gm.casa.x + dx, y: gm.casa.y + dy };
      if (hexDist(c, gm.casa) <= 4 && serve(c)) perto.push(c);
    }
    return perto.sort((a, b) => hexDist(a, gm.casa) - hexDist(b, gm.casa))[0] || null;
  }

  novoMonstro(x, y, tipo) {
    const p = isoParaTela(x, y);
    const info = REGRAS.MONSTROS[tipo];
    const escM = typeof escalaMonstro === 'function' ? escalaMonstro(tipo) : 1;
    let aura = null;
    if (info.chefe || info.minichefe || info.variante) {
      const corAura = info.raid ? 0xff455c : info.variante ? 0xe066ff : info.chefe ? 0xf2c14e : 0x88c8ff;
      const bordaAura = info.raid ? 0xff8294 : info.variante ? 0xff9ef5 : info.chefe ? 0xffd166 : 0x9fd8ff;
      const multAura = info.mundial ? 4.6 : info.raid ? Math.min(2.4, escM) : Math.min(1.35, escM);
      aura = this.add.ellipse(p.x, p.y + 4, (info.raid ? 50 : info.chefe ? 42 : 35) * multAura, (info.raid ? 22 : info.chefe ? 19 : 16) * multAura, corAura, info.raid ? 0.30 : 0.22)
        .setStrokeStyle(info.raid ? 2.6 : 1.7, bordaAura, 0.9).setDepth(prof(x, y) - 0.1);
      this.tweens.add({ targets: aura, scaleX: 1.08, scaleY: 1.08, alpha: 0.45, duration: 900, yoyo: true, repeat: -1 });
    }
    const sprite = this.add.image(p.x, p.y + 4, texturaDeCriatura(this,tipo)).setOrigin(origemMonstro(tipo).ox, origemMonstro(tipo).oy).setDepth(prof(x, y) + 0.3)
      .setScale(escM);
    virarMonstro(sprite, Math.random() < 0.5);
    if (tintaMonstro(tipo)) sprite.setTint(tintaMonstro(tipo));
    const escala = sprite.scaleY;
    if (!info.mundial) this.tweens.add({ targets: sprite, scaleY: escala * 0.94, duration: 700, yoyo: true, repeat: -1, delay: Math.random() * 700 });
    const rotuloTxt = ICONES.tela(info.mundial ? `⚔ CHEFÃO · ${info.nome} · Nv ${info.nivel}` : info.raid ? `⚔ RAID 3+ · ${info.nome} · Nv ${info.nivel}` : info.chefe ? `☠ ${info.nome} · Nv ${info.nivel}` : info.minichefe ? `★ ${info.nome} · Nv ${info.nivel}` : `${info.nome} · Nv ${info.nivel}`);
    const corRotulo = info.chefe ? '#ffd166' : info.minichefe ? '#9fd8ff' : info.nivel > this.personagem.nivel + 2 ? '#ff9a9a' : '#d0d0d6';
    const rotulo = this.add.text(p.x, p.y - alturaMonstro(tipo) - 4, rotuloTxt, {
      fontFamily: '"Jersey 15", system-ui, sans-serif', fontSize: info.mundial ? '20px' : '15px', color: corRotulo, align: 'center',
      stroke: '#111114', strokeThickness: 3,
    }).setOrigin(0.5, 1).setDepth(49000).setResolution(2);
    const marca = info.mundial ? marcaDoGigante(this).por(p.x, p.y, prof(x, y)) : null; // onde ele pisa, sempre à vista
    return { casa: { x, y }, pos: { x, y }, sprite, rotulo, rotuloOriginal: rotuloTxt, aura, marca, tipo, vivo: true, respawnInicio: 0, respawnFim: 0 };
  }

  // Monstro bem acima do seu nível fica com o número em vermelho (mantém cor de chefes e mini-chefes)
  atualizarRotulosMonstros() {
    for (const m of this.monstros) {
      const info = REGRAS.MONSTROS[m.tipo];
      m.rotulo.setColor(info.chefe ? '#ffd166' : info.minichefe ? '#9fd8ff' : info.nivel > this.personagem.nivel + 2 ? '#ff9a9a' : '#d0d0d6');
    }
  }

  passearMonstros() {
    if (this.emCombate || this.iniciandoCombate || this.finalizandoCombate || this.atravessando) return;
    const ehDungeon = !!(ZONAS[this.zona] && ZONAS[this.zona].dungeon);
    const podeAggro = ehDungeon && this.time.now >= (this.imuneAggroAte || 0);
    for (const m of this.monstros) {
      if (!m.vivo || m === this.chefao) continue;
      // Nas dungeons, monstros são agressivos (exceto durante a graça de 6s pós-combate!)
      if (podeAggro && !(m.recusadoAte > this.time.now)) {
        const dJog = hexDist(m.pos, this.pos);
        if (dJog <= 1) {
          this.iniciarCombate(m);
          return;
        }
        if (dJog <= 4) {
          const cam = acharCaminho(this.mapa, m.pos, this.pos);
          if (cam && cam.length) {
            const prox = cam[0];
            const ocupado = this.monstros.some((o) => o !== m && o.vivo && o.pos.x === prox.x && o.pos.y === prox.y);
            if (!ocupado && !(prox.x === this.pos.x && prox.y === this.pos.y)) {
              if (!m.alertado) {
                m.alertado = true;
                const al = this.add.text(m.sprite.x, m.sprite.y - alturaMonstro(m.tipo) - 22, '!', {
                  fontFamily: 'system-ui, sans-serif', fontSize: '18px', fontStyle: 'bold', color: '#ff4444', stroke: '#111', strokeThickness: 4,
                }).setOrigin(0.5, 1).setDepth(51000).setResolution(2);
                this.tweens.add({ targets: al, y: al.y - 14, alpha: 0, duration: 750, onComplete: () => al.destroy() });
              }
              m.pos = prox;
              const p = isoParaTela(prox.x, prox.y);
              if (Math.abs(p.x - m.sprite.x) > 1) virarMonstro(m.sprite, p.x > m.sprite.x);
              m.sprite.setDepth(prof(prox.x, prox.y) + 0.3);
              this.tweens.add({ targets: m.sprite, x: p.x, y: p.y + 4, duration: 420 });
              EFEITOS.passo(this, m.sprite, 420, m.tipo);
              this.tweens.add({ targets: m.rotulo, x: p.x, y: p.y - alturaMonstro(m.tipo) - 4, duration: 420 });
              if (m.aura) { m.aura.setDepth(prof(prox.x, prox.y) - 0.1); this.tweens.add({ targets: m.aura, x: p.x, y: p.y + 4, duration: 420 }); }
              if (hexDist(m.pos, this.pos) <= 1) {
                this.time.delayedCall(430, () => { if (!this.emCombate && !this.iniciandoCombate && m.vivo && hexDist(m.pos, this.pos) <= 1) this.iniciarCombate(m); });
              }
              continue;
            }
          }
        } else {
          m.alertado = false;
        }
      }
      if(m===this.alvoCombate)continue;
      let n;
      if(!ehDungeon){
        // Rota comum por janela de tempo sem enviar cada passo de NPC pela rede.
        const viz=hexVizinhos(m.casa).filter(v=>dentroDoMapa(v.x,v.y) && !BLOQUEIA.has(this.mapa[v.y][v.x]) && this.mapa[v.y][v.x]!==T.SAIDA);
        const fase=Math.floor(Date.now()/5200)+m.indice*7;
        n=fase%2 && viz.length?viz[Math.floor(fase/2)%viz.length]:m.casa;
        if(n.x===m.pos.x && n.y===m.pos.y)continue;
        n={x:n.x,y:n.y};
      }else{
        if(Math.random()<0.6)continue;
        n=hexVizinhos(m.pos)[Math.floor(Math.random()*6)];
      }
      if (!dentroDoMapa(n.x, n.y) || BLOQUEIA.has(this.mapa[n.y][n.x]) || this.mapa[n.y][n.x] === T.SAIDA) continue;
      if (hexDist(n, m.casa) > 3) continue;
      if (n.x === this.pos.x && n.y === this.pos.y) continue;
      if (this.monstros.some((o) => o !== m && o.vivo && o.pos.x === n.x && o.pos.y === n.y)) continue;
      m.pos = n;
      const p = isoParaTela(n.x, n.y);
      // vira o monstro para o lado em que está andando (sprites olham para a esquerda por padrão)
      if (Math.abs(p.x - m.sprite.x) > 1) virarMonstro(m.sprite, p.x > m.sprite.x);
      m.sprite.setDepth(prof(n.x, n.y) + 0.3);
      this.tweens.add({ targets: m.sprite, x: p.x, y: p.y + 4, duration: 500 });
      EFEITOS.passo(this, m.sprite, 500, m.tipo);
      this.tweens.add({ targets: m.rotulo, x: p.x, y: p.y - alturaMonstro(m.tipo) - 4, duration: 500 });
      if (m.aura) { m.aura.setDepth(prof(n.x, n.y) - 0.1); this.tweens.add({ targets: m.aura, x: p.x, y: p.y + 4, duration: 500 }); }
    }
  }

  monstroEm(x, y) {
    return this.monstros.find((m) => m.vivo && m.pos.x === x && m.pos.y === y);
  }

  // Clique preciso no corpo do monstro (evita errar o clique quando o monstro é alto)
  monstroNoPonto(wx, wy) {
    let achado = null;
    for (const m of this.monstros || []) {
      if (!m.vivo || !m.sprite || !m.sprite.visible) continue;
      const b = m.sprite.getBounds();
      if (wx >= b.left - 6 && wx <= b.right + 6 && wy >= b.top - 4 && wy <= b.bottom + 4) {
        // gigante: só vale tocar no corpo dele, não no vazio em volta
        if (m === this.chefao) { const s = m.sprite; if (s.alpha < 0.6 && (Math.abs(wx - s.x) > 110 || Math.abs(wy - s.y) > 60)) continue; // estou atrás dele: tocar no chão é andar
          const x = Math.floor((wx - b.left) / s.scaleX), y = Math.floor((wy - b.top) / s.scaleY); if (!(this.textures.getPixelAlpha(s.flipX ? s.width - 1 - x : x, y, s.texture.key) > 120)) continue; }
        if (!achado || m.sprite.depth > achado.sprite.depth) achado = m;
      }
    }
    return achado;
  }

  // pessoas vizinhas na praça têm imagens que se sobrepõem: vale a mais perto do ponto tocado
  objetoNoPonto(wx, wy) {
    let perto = null;
    const checar = (o, tipo) => {
      if (!o || !o.sprite || !o.sprite.visible) return null;
      const b = o.sprite.getBounds();
      if (wx >= b.left - 6 && wx <= b.right + 6 && wy >= b.top - 4 && wy <= b.bottom + 4) return { tipo, x: o.x, y: o.y, longe: Math.abs(wx - b.centerX) + Math.abs(wy - b.centerY) * 0.5, veio: tipo === 'veio' ? o : undefined };
      return null;
    };
    for (const [o, t] of [[this.vendedor, 'vendedor'], [this.armoreiro, 'armoreiro'], [this.escultor, 'escultor'], [this.artesa, 'artesa'], [this.joalheiro, 'joalheiro'], [this.bigorna, 'bigorna'], [this.teleporte, 'teleporte']]) {
      const r = checar(o, t); if (r && (!perto || r.longe < perto.longe)) perto = r;
    }
    if (perto) return perto;
    for (const b of this.baus || []) if (!b.aberto) { const r = checar(b, 'bau'); if (r) return r; }
    for (const v of this.veios || []) { const r = checar(v, 'veio'); if (r) return r; }
    return null;
  }

  // espadinha sobre o monstro escolhido (segue o monstro até a luta começar)
  marcarAlvo(m) {
    if (!this.espadaAlvo || !this.espadaAlvo.scene) {
      this.espadaAlvo = this.add.image(0, 0, 'espada_alvo').setOrigin(0.5, 1).setDepth(49500).setScale(2);
      this.tweens.add({ targets: this.espadaAlvo, scaleY: 1.75, duration: 420, yoyo: true, repeat: -1 });
    }
    this.espadaAlvo.setVisible(!!m);
  }

  // Clicou num monstro: anda até o lado dele e a luta começa.
  atacarMonstro(m) {
    if (this.emCombate || this.iniciandoCombate || this.atravessando || !m || !m.vivo) return;
    this.alvoCombate = m;
    if (m.sprite && this.jogador) virarMonstro(m.sprite, this.jogador.x > m.sprite.x);
    this.marcarAlvo(m);
    if (hexDist(m.pos, this.pos) <= 1) {
      if (!this.andando) this.iniciarCombate(m);
      else { this.fila = []; this.proximoAlvo = null; this.marcasCaminho.clear(true, true); }
      return;
    }
    const vizinhos = hexVizinhos(m.pos)
      .filter((v) => dentroDoMapa(v.x, v.y) && !BLOQUEIA.has(this.mapa[v.y][v.x]))
      .map((v) => ({ v, cam: acharCaminho(this.mapa, this.pos, v) }))
      .filter((o) => o.cam)
      .sort((a, b) => a.cam.length - b.cam.length);
    if (!vizinhos.length) { this.alvoCombate = null; this.marcarAlvo(null); this.mostrarAviso('Não dá para chegar nele.'); return; }
    this.irPara(vizinhos[0].v, true);
  }

  // A luta só começa depois que o servidor sorteia a semente (assim ele consegue refazê-la depois).
  async iniciarCombate(m, conviteParty = null) {
    if (this.emCombate || this.iniciandoCombate || this.atravessando || !m || (!m.vivo && !conviteParty)) return;
    if(document.getElementById('px-troca')) return;
    this.iniciandoCombate = true;
    this.alvoCombate = null;
    this.alvoInteracao = null;
    this.fila = [];
    this.proximoAlvo = null;
    this.andando = false;
    this.pararPendente = false;
    this.teclas?.clear();
    if (this.jogador) {
      this.tweens.killTweensOf(this.jogador);
      const pj = isoParaTela(this.pos.x, this.pos.y);
      this.jogador.setPosition(pj.x, pj.y + 6);
      VISUAL.parar(this.jogador);
    }
    this.marcasCaminho.clear(true, true);
    // Aggro real e transparente: só entra no grupo quem está colado ao alvo (<= 3 casas) OU já agrou você na dungeon (alertado <= 5 casas), máx. 3
    const ehChefeAlvo = !!(REGRAS.MONSTROS[m.tipo] && REGRAS.MONSTROS[m.tipo].chefe);
    const extras = (this.monstros || [])
      .filter((o) => o !== m && o.vivo && (hexDist(o.pos, m.pos) <= 3 || (o.alertado && hexDist(o.pos, this.pos) <= 5)) && (ehChefeAlvo || !(REGRAS.MONSTROS[o.tipo] && REGRAS.MONSTROS[o.tipo].chefe)))
      .sort((a, b) => hexDist(a.pos, m.pos) - hexDist(b.pos, m.pos))
      .slice(0, 2);
    const mundial = !!REGRAS.MONSTROS[m.tipo]?.mundial; // o chefão luta sozinho, e quem quiser pode ir sem grupo
    let grupo = mundial ? [m] : [m, ...extras.filter(o=>!REGRAS.MONSTROS[o.tipo]?.raid)];
    const partyTam = this.rede?.partyTamanho ? this.rede.partyTamanho(this.zona) : 1;
    if(!conviteParty&&!mundial&&REGRAS.MONSTROS[m.tipo]?.raid&&partyTam<3){this.iniciandoCombate=false;this.marcarAlvo(null);this.lutaRecusada(m);this.mostrarAviso('Raid de campo · reúna 3 ou 4 jogadores nesta região.');return;}
    let salaId = null;
    this.mostrarAviso((partyTam > 1 ? `🤝 Party (${partyTam}) · ` : '') + (grupo.length > 1 ? `Combate em grupo: ${grupo.length} monstros!` : 'Entrando em combate...'), 2500);
    const centro = conviteParty?.centro || { x: Math.round((m.pos.x + this.pos.x) / 2), y: Math.round((m.pos.y + this.pos.y) / 2) };
    let r;
    try {
      const batalha={monstro:m.indice,monstros:grupo.map(x=>x.indice),centro,zona:this.zona,sementeDungeon:this.sementeDungeon||0,faixaTier:this.faixaDungeon||0,mapaV:DUNGEON_V};
      if (this.salvandoBarra) await this.salvandoBarra; // trocou as skills agora há pouco: a luta já começa com elas
      r=conviteParty||partyTam>1 ? await SOCIAL.reunir(this,batalha,conviteParty) : await SERVIDOR.acao(this,'iniciarCombate',batalha);
      if(r.resposta?.sessao){
        salaId=r.resposta.sessao.sala;
        grupo=r.resposta.sessao.indices.map(i=>this.monstros.find(o=>o.indice===i)).filter(Boolean);
      }
    } finally {
      this.iniciandoCombate = false;
    }
    if (!this.sys || !this.sys.isActive() || this.atravessando) return;
    if (!r || r.erro) {
      this.marcarAlvo(null);
      // Se o servidor disse que o monstro ainda está em recarga, coloca-o em respawn visual no cliente para nunca travar em loop de aggro!
      if (r && /(ainda não voltou|já foi derrotado)/i.test(r.erro || '') && m) {
        m.vivo = false;
        m.alertado = false;
        if (ZONAS[this.zona]?.dungeon) {
          m.respawnFim = 0;
          m.sprite?.setVisible(false);
          m.rotulo?.setVisible(false);
          m.aura?.setVisible(false);
          return;
        }
        const pCasa = isoParaTela(m.casa.x, m.casa.y);
        m.pos = { ...m.casa };
        m.respawnInicio = this.time.now;
        m.respawnFim = this.time.now + 30000;
        if (m.sprite && m.sprite.scene) m.sprite.setPosition(pCasa.x, pCasa.y + 4).setAlpha(0.28).setTint(0x7c8496).setVisible(true);
        if (m.rotulo && m.rotulo.scene) m.rotulo.setPosition(pCasa.x, pCasa.y - alturaMonstro(m.tipo) - 10).setText('⏳ 30s').setAlpha(0.75).setVisible(true);
        if (m.aura && m.aura.scene) m.aura.setVisible(false);
        return;
      }
      this.lutaRecusada(m);
      this.mostrarAviso((r && r.erro) || 'Não foi possível iniciar o combate.');
      return;
    }
    this.emCombate = true;
    document.getElementById('convite-combate')?.remove();
    document.getElementById('convite-dungeon')?.remove();
    document.querySelectorAll('.painel-lateral, .modal-detalhe-item:not(.outro-lugar)').forEach((p) => p.remove());
    document.getElementById('modal-prologo')?.remove();
    document.getElementById('modal-natal')?.remove();
    document.getElementById('ui-combate')?.remove();
    this.scene.sleep('hud');
    // a luta acontece aqui mesmo: some o boneco e os monstros engajados do mapa (a luta desenha os seus)
    HUD.fecharMapa();
    if (this.espadaAlvo && this.espadaAlvo.scene) this.espadaAlvo.setVisible(false);
    this.zoomMundo = this.cameras.main.zoom;
    this.cameras.main.stopFollow();
    this.cameras.main.removeBounds();
    for (const o of [this.jogador, this.meuNome]) if (o) o.setVisible(false);
    for (const s of [this.jogador, ...[...this.outros.values()].map((o) => o.sprite)]) COSMETICO.esconder(s); // voltam sozinhos quando o mapa volta a andar
    for (const gm of grupo) for (const o of [gm.sprite, gm.rotulo, gm.aura, gm.marca]) if (o) o.setVisible(false);
    // O fundo da arena compartilha a cena do mapa. Ocultar rótulos, monstros e outros jogadores fora da luta.
    this.rotulosDaPraca=this.children.list.filter(o=>o.type==='Text' && o.visible);
    for(const m of this.monstros)for(const o of [m.sprite,m.aura,m.marca])if(o?.visible)this.rotulosDaPraca.push(o);
    for(const op of this.outros.values())for(const o of [op.sprite,op.aura,op.nome])if(o?.visible)this.rotulosDaPraca.push(o);
    if(this.baloes)for(const b of this.baloes.values())if(b.cont?.visible)this.rotulosDaPraca.push(b.cont);
    for(const txt of this.rotulosDaPraca)txt.setVisible(false);
    this.scene.pause();
    this.sementeLuta = r.resposta.semente;
    this.scene.launch('combate', {
      mapa: this.mapa,
      centro: r.resposta.centro,
      semente: r.resposta.semente,
      vidaInicio: r.resposta.vidaInicio,
      personagem: this.personagem,
      tipo: m.tipo,
      tipos: r.resposta.tipos || grupo.map((x) => x.tipo),
      zona:this.zona, partyTam: r.resposta.partyTam || 1,
      salaId,
      rede: this.rede,
      mundo:this,sessaoPX:r.resposta.sessao, aliadoInicial: conviteParty || null,
      aoTerminar: (resultado) => this.terminarCombate(grupo, resultado),
    });
  }

  // A luta não começou: o monstro para de puxar por um tempo e o jogador consegue sair andando
  lutaRecusada(m) {
    m.recusadoAte = this.time.now + 30000;
    m.alertado = false;
    this.aplicarImunidadeAggro(6000);
  }

  // O navegador manda as jogadas; o servidor refaz a luta e decide XP e itens.
  async terminarCombate(grupo, resultado) {
    if (!this.emCombate) return;
    const lista = Array.isArray(grupo) ? grupo : [grupo];
    this.finalizandoCombate = true;
    this.emCombate = false;
    this.iniciandoCombate = false;
    this.andando = false;
    this.fila = [];
    this.proximoAlvo = null;
    this.alvoCombate = null;
    this.alvoInteracao = null;
    this.minerando = false;
    this.teclas?.clear(); // tecla solta durante a luta não chega ao mapa
    const monstrosDaRegiao = this.monstros;
    // o relógio do mapa parou durante a luta: sem acertar, o monstro renasce na hora e a proteção já nasce vencida
    this.time.now = Math.max(this.time.now, this.scene.get('combate')?.time?.now || 0);
    this.scene.stop('combate');
    for(const txt of this.rotulosDaPraca||[])if(txt.scene)txt.setVisible(true);
    this.rotulosDaPraca=[];
    this.scene.resume();
    this.scene.wake('hud');
    // Re-sincroniza outros jogadores online que se moveram enquanto a cena estava pausada no combate
    this.sincronizarOutrosPosCombate?.();
    for (const o of [this.jogador, this.meuNome]) if (o) o.setVisible(true);
    // Não reexibe imediatamente os monstros derrotados antes do servidor confirmar (evita flicker e re-aggro!)
    if (resultado.fim !== 'vitoria') {
      for (const gm of lista) for (const o of [gm.sprite, gm.rotulo, gm.aura, gm.marca]) if (o) o.setVisible(true);
    }
    this.cameras.main.setZoom(this.zoomMundo || this.cameras.main.zoom);
    this.cameras.main.startFollow(this.jogador, true, 0.12, 0.12);
    this.prenderCamera();
    // Concede 6s de proteção contra aggro ao sair de qualquer combate
    this.aplicarImunidadeAggro(6000);
    let r;
    try {
      r = resultado.gravacao || (resultado.oficial ? {resposta:resultado.oficial} : await SERVIDOR.finalizarLuta(this, resultado.jogadas, 3));
    } finally {
      this.finalizandoCombate = false;
    }
    // O mapa só acorda no próximo quadro, então isActive() ainda diz que não. Só desiste se a cena foi encerrada.
    if (!this.sys || this.sys.settings.status >= Phaser.Scenes.SHUTDOWN) return;
    // mudou de região enquanto o servidor respondia: a ficha já veio atualizada, o mapa da luta não existe mais
    if (this.monstros !== monstrosDaRegiao) { this.atualizarHud(); if (r?.resposta?.xp) this.mostrarAviso(`Vitória! +${r.resposta.xp} XP`); return; }
    if (!r || r.erro) {
      for (const gm of lista) for (const o of [gm.sprite, gm.rotulo, gm.aura, gm.marca]) if (o) o.setVisible(true);
      this.atualizarHud();
      this.mostrarAviso('Erro ao registrar a luta: ' + ((r && r.erro) || 'falha de rede'));
      return;
    }
    const res = r.resposta;
    if(resultado.oficial) this.mostrarAviso(res.fim==='vitoria'?'Vitória da Party · +'+res.xp+' XP · '+res.moedas+' moedas · '+(res.reliquias||[]).map(i=>i.nome).join(', '):'Party · '+res.fim,6500);
    if (resultado.ranking) HUD.rankingDano(resultado.ranking, String(this.personagem.id), res.fim === 'vitoria');
    if (res.fim === 'vitoria') {
      const ehDung = !!ZONAS[this.zona]?.dungeon;
      for (const gm of lista) {
        if (gm === this.chefao) { for (const o of [gm.sprite, gm.rotulo, gm.aura, gm.marca]) o?.setVisible(gm.vivo); continue; } // fica até a hora dele, para os outros grupos
        gm.vivo = false;
        gm.alertado = false;
        if (ehDung) {
          gm.respawnInicio = 0;
          gm.respawnFim = 0;
          gm.sprite?.setVisible(false);
          gm.rotulo?.setVisible(false);
          gm.aura?.setVisible(false);
          if (gm.barraRespBg && gm.barraRespBg.scene) { gm.barraRespBg.destroy(); gm.barraRespBg = null; }
          if (gm.barraRespFill && gm.barraRespFill.scene) { gm.barraRespFill.destroy(); gm.barraRespFill = null; }
          continue;
        }
        const recarga = REGRAS.MONSTROS[gm.tipo]?.chefe ? ACOES.RECARGA_MONSTRO_MS * 4 : ACOES.RECARGA_MONSTRO_MS;
        const pCasa = isoParaTela(gm.casa.x, gm.casa.y);
        gm.pos = { ...gm.casa };
        gm.respawnInicio = this.time.now;
        gm.respawnFim = this.time.now + recarga;
        // Mostra o monstro em opacidade baixa + barra de carregamento de respawn na casa original
        gm.sprite.setPosition(pCasa.x, pCasa.y + 4).setDepth(prof(gm.casa.x, gm.casa.y) + 0.1).setAlpha(0.28).setTint(0x7c8496).setVisible(true);
        gm.rotulo.setPosition(pCasa.x, pCasa.y - alturaMonstro(gm.tipo) - 10).setText(`⏳ ${Math.ceil(recarga / 1000)}s`).setAlpha(0.75).setVisible(true);
        if (gm.aura && gm.aura.scene) gm.aura.setVisible(false);
        if (gm.barraRespBg && gm.barraRespBg.scene) gm.barraRespBg.destroy();
        if (gm.barraRespFill && gm.barraRespFill.scene) gm.barraRespFill.destroy();
        gm.barraRespBg = this.add.rectangle(pCasa.x, pCasa.y - alturaMonstro(gm.tipo) - 3, 40, 5, 0x111114, 0.9).setStrokeStyle(1, 0x4a5060, 0.9).setDepth(49100);
        gm.barraRespFill = this.add.rectangle(pCasa.x - 19, pCasa.y - alturaMonstro(gm.tipo) - 3, 0, 3, 0x7ac8ff, 0.95).setOrigin(0, 0.5).setDepth(49101);
      }
      this.atualizarIncursao();
      this.salvarProgresso();
      this.meuNome.setText(`${this.personagem.nome} · Nv ${this.personagem.nivel}`);
      this.atualizarRotulosMonstros();
      this.atualizarHud();
      const itens = Object.entries(res.drops || {}).map(([mat, q]) => `${q}x ${REGRAS.MATERIAIS[mat].nome}`).join(', ');
      const todosDrops=res.reliquias||[res.reliquia].filter(Boolean);
      const relTxt=todosDrops.map(i=>' · ★ '+i.nome).join('');
      const grpTxt=lista.length>1?' ('+lista.length+' monstros)':'';
      HUD.sistema(`Vitória${grpTxt}: +${res.xp} XP${res.moedas ? ` · +${res.moedas} moedas` : ''}${res.pinceladas ? ` · +${res.pinceladas} ${res.pinceladas === 1 ? 'pincelada' : 'pinceladas'}` : ''}${res.subiu ? ` · Subiu para Nv ${this.personagem.nivel}!` : ''}`);
      HUD.registrarCombateLoot?.({
        monstros: lista.map((gm) => REGRAS.MONSTROS[gm.tipo]?.nome || gm.tipo),
        xp: res.xp || 0, moedas: res.moedas || 0, reliquias: todosDrops, drops: res.drops || {},
        subiu: !!res.subiu, nivel: this.personagem.nivel,
      });
      for (const it of todosDrops) {
        const rar = REGRAS.RARIDADES?.[it.raridade]?.nome || it.raridade || 'Item';
        HUD.sistema(`★ Drop [${rar}]: ${it.nome}${it.nivel ? ` (Nv ${it.nivel})` : ''}`);
      }
      const TXT_CHEFAO = { carona: 'Você ganhou pouco: estava mais de 8 níveis abaixo do chefão ou agiu menos de 4 vezes na luta.', veterano: 'Prêmio reduzido: havia alguém no grupo mais de 9 níveis acima do chefão.', repetido: 'Prêmio de 30%: o prêmio cheio deste chefão vale uma vez a cada 4 horas.', ajuda: 'Você já tinha ganhado o prêmio desta aparição. Valeu a ajuda!' };
      if (TXT_CHEFAO[res.chefao]) HUD.sistema(`⚔ ${TXT_CHEFAO[res.chefao]}`);
      if (res.dungeon) HUD.sistema(res.dungeon.cheio ? `☠ Prêmio cheio desta dungeon hoje: ${res.dungeon.feitos} de ${res.dungeon.total}${res.dungeon.doDia ? ' · é a dungeon do dia, o baú rende mais' : ''}.` : '☠ Os prêmios cheios de hoje nesta dungeon acabaram: chefe e baú dão só moedas e material. As outras dungeons ainda têm os delas.');
      const cosm = REGRAS.COSMETICOS[res.cosmetico];
      if (cosm) {
        HUD.sistema(`✨ Cosmético raríssimo: ${cosm.nome}! Use pela Bolsa.`);
        this.rede?.enviarChat?.(`✨ ${this.personagem.nome} ganhou o cosmético ${cosm.nome}`);
      }
      if (itens) HUD.sistema(`📦 Materiais: ${itens}`);
      if (res.perdidos) HUD.sistema(`🎒 Mochila cheia: ${res.perdidos === 1 ? 'uma peça ficou' : res.perdidos + ' peças ficaram'} para trás. Venda ou desmonte itens antes do próximo chefe.`);
      const miticos=todosDrops.filter(i=>i.raridade==='mitico');
      if(miticos.length) this.rede?.enviarChat?.('★ '+this.personagem.nome+' obteve '+miticos.map(i=>i.nome).join(', '));
      this.mostrarAviso((res.subiu
        ? `Vitória${grpTxt}! +${res.xp} XP. Subiu para o nível ${this.personagem.nivel}! Abra Pontos (P) e distribua.`
        : `Vitória${grpTxt}! +${res.xp} XP`) + (res.moedas ? ` · +${res.moedas} moedas` : '') + (itens ? ` · ${itens}` : '') + relTxt + (cosm ? ` · ✨ ${cosm.nome}` : ''));
      if (res.subiu || res.reliquia) this.cameras.main.flash(450, 255, 225, 140);
    } else {
      if (resultado.fim === 'vitoria') this.mostrarAviso('O servidor não confirmou a vitória.');
      // Derrota: volta ao começo da região, sem perder nada
      const c = this.inicioZona;
      this.tweens.killTweensOf(this.jogador); // já estava andando: o passo antigo não pode puxar de volta
      VISUAL.parar(this.jogador);
      this.fila = []; this.proximoAlvo = null; this.andando = false; this.alvoCombate = null; this.alvoInteracao = null; this.marcarAlvo(null);
      this.marcasCaminho?.clear(true, true);
      this.pos = { x: c.x, y: c.y };
      const p = isoParaTela(c.x, c.y);
      this.jogador.setPosition(p.x, p.y + 6).setDepth(prof(c.x, c.y) + 0.5);
      this.atualizarHud();
      this.rede?.parou(c.x, c.y);
      if (resultado.fim === 'abandono') this.mostrarAviso('Você recuou da luta e voltou ao começo da região.');
      else if (resultado.fim !== 'vitoria') this.mostrarAviso('Você foi derrotado e voltou ao começo da região.');
    }
  }

  // ---------- Loot dropado no chão após vitória ----------
  droparLootNoChao(x, y, textoDrops, reliquia) {
    const p = isoParaTela(x, y);
    const ehRel = !!reliquia;
    const corHex = ehRel ? (reliquia.raridade === 'mitico' ? 0xff9526 : reliquia.raridade === 'lendario' ? 0xff4d4d : reliquia.raridade === 'epico' ? 0xc878ff : 0x62b2ff) : 0xf2c14e;
    const halo = this.add.ellipse(p.x, p.y + 4, ehRel ? 32 : 24, ehRel ? 14 : 11, corHex, 0.25)
      .setStrokeStyle(1.4, corHex, 0.88).setDepth(prof(x, y) + 0.05);
    const g = this.add.graphics();
    if (ehRel) {
      g.fillStyle(corHex, 0.20); g.fillRect(-3.5, -32, 7, 32);
      g.fillStyle(corHex, 0.98);
      g.fillPoints([new Phaser.Geom.Point(0, -15), new Phaser.Geom.Point(6.5, -7), new Phaser.Geom.Point(0, 1), new Phaser.Geom.Point(-6.5, -7)], true);
      g.lineStyle(1.3, 0xffffff, 0.95);
      g.strokePoints([new Phaser.Geom.Point(0, -15), new Phaser.Geom.Point(6.5, -7), new Phaser.Geom.Point(0, 1), new Phaser.Geom.Point(-6.5, -7)], true);
    } else {
      g.fillStyle(0x7a5430, 1); g.fillRoundedRect(-7, -11, 14, 12, 4);
      g.fillStyle(0xf2c14e, 1); g.fillRect(-5, -13, 10, 3);
      g.lineStyle(1.2, 0xffe8a0, 0.95); g.strokeRoundedRect(-7, -11, 14, 12, 4);
    }
    const cont = this.add.container(p.x, p.y + 2, [g]).setDepth(prof(x, y) + 0.25);
    this.tweens.add({ targets: cont, y: p.y - 4, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: halo, scaleX: 1.18, scaleY: 1.18, alpha: 0.5, duration: 750, yoyo: true, repeat: -1 });
    const labelTxt = ehRel ? `★ ${reliquia.nome}` : ICONES.tela(textoDrops);
    const rotulo = this.add.text(p.x, p.y - (ehRel ? 26 : 18), labelTxt, {
      fontFamily: '"Jersey 15", system-ui, sans-serif', fontSize: '15px', color: ehRel ? '#ffe28a' : '#f2e6c8',
      stroke: '#111114', strokeThickness: 3,
    }).setOrigin(0.5, 1).setDepth(49200).setResolution(2);
    const lt = { x, y, halo, cont, rotulo, labelTxt, coletado: false };
    this.lootChao.push(lt);
    // Desaparece suavemente após 45s se o jogador não passar por cima (itens já foram salvos na bolsa)
    this.time.delayedCall(45000, () => this.coletarLootChao(lt, true));
  }

  coletarLootChao(lt, silencioso = false) {
    if (!lt || lt.coletado) return;
    lt.coletado = true;
    const idx = this.lootChao.indexOf(lt);
    if (idx >= 0) this.lootChao.splice(idx, 1);
    if (lt.halo && lt.halo.scene) lt.halo.destroy();
    if (lt.rotulo && lt.rotulo.scene) lt.rotulo.destroy();
    if (!lt.cont || !lt.cont.scene) return;
    if (silencioso || !this.jogador) { lt.cont.destroy(); return; }
    this.tweens.killTweensOf(lt.cont);
    this.tweens.add({
      targets: lt.cont, x: this.jogador.x, y: this.jogador.y - 24, alpha: 0, scale: 0.4, duration: 280,
      onComplete: () => { if (lt.cont && lt.cont.scene) lt.cont.destroy(); },
    });
    this.mostrarAviso(`Coletado: ${lt.labelTxt}`, 2000);
  }

  // O progresso agora é gravado pelo servidor. Aqui só avisamos os outros jogadores do nível.
  salvarProgresso() {
    this.rede?.atualizarNivel(this.personagem.nivel);
    // a cor principal muda o visual do personagem (para mim e para os outros)
    const cor = VISUAL.corPrincipal(this.personagem);
    VISUAL.trocarCor(this, this.jogador, cor);
    this.rede?.atualizarCor?.(cor);
    // a arma equipada aparece no boneco (e os outros jogadores veem)
    const ap = VISUAL.aparenciaDe(this.personagem);
    if (this.jogador && this.jogador.visual) VISUAL.trocarAparencia(this, this.jogador, ap);
    this.atualizarAuraJogador();
    this.atualizarCosmeticos();
    this.rede?.atualizarAparencia?.(ap);
    window.dispatchEvent(new CustomEvent('personagem-mudou', { detail: this.personagem }));
  }

  // ---------- Outros jogadores ----------

  configurarRede() {
    const aoAviso = (e) => this.mostrarAviso(e.detail);
    window.addEventListener('aviso-jogo', aoAviso);
    this.events.once('shutdown', () => window.removeEventListener('aviso-jogo', aoAviso));
    if (!this.rede) return;
    this.rede.on('entrou', (id, d) => { if (!this.emCombate) this.adicionarOutro(id, d); });
    this.rede.on('saiu', (id) => this.removerOutro(id));
    this.rede.on('passo', (id, x, y, zona) => { if (!this.emCombate && zona === this.zona) this.passoDoOutro(id, x, y); });
    const encontro=this.personagem.estado_servidor?.combate;
    if(encontro?.sala && encontro.inicio>Date.now()-1800000) this.time.delayedCall(600,()=>{
      const idx=Number(encontro.monstro.split(':').pop());
      const m=this.monstros.find(o=>o.indice===idx && o.vivo);
      if(m && encontro.zona===this.zona && (this.sementeDungeon||0)===(encontro.sementeRun||0)) this.iniciarCombate(m,{salaId:encontro.sala,centro:encontro.centro});
      else this.mostrarConviteFlutuante({id:'px-retomar',titulo:'Party em andamento',desc:'Você está fora da arena. Sair da luta sem encerrar a Party?',txtSim:'Sair da luta',aoAceitar:()=>SOCIAL.pedir(this,{op:'cancelar',sala:encontro.sala})});
    });
    this.rede.on('combate', (ev) => {
      if(ev?.tipo==='troca'){
        if(!this.emCombate && !this.iniciandoCombate)this.mostrarConviteFlutuante({id:'px-convite',titulo:'Trocar equipamentos?',desc:String(ev.nome).replace(/[^a-zA-ZÀ-ÿ0-9_ ]/g,'').slice(0,16)+' quer abrir uma oferta.',txtSim:'Ver oferta',aoAceitar:()=>SOCIAL.troca(this,ev.de,ev.sala)});
        return;
      }
      if(ev?.tipo==='convite' && !this.estaNaParty(ev.de))return;
      if (!ev) return;
      if (this.emCombate) {
        this.scene.getScene('combate')?.receberEventoParty?.(ev);
        return;
      }
      if (ev.tipo === 'convite' && !this.iniciandoCombate && ev.zona === this.zona) {
        const alvoM = (this.monstros || []).find((x) => x.indice === ev.monstroIdx)
          || (this.monstros || []).find((x) => x.vivo);
        if (!alvoM) return;
        // na dungeon o grupo entra sozinho, com 3 s para recusar; quem está quase sem vida decide
        const vMax = REGRAS.atributos(this.personagem).vidaMax, junto = !!ZONAS[this.zona]?.dungeon && REGRAS.vidaAtual(this.personagem, Date.now()) >= vMax * 0.3;
        this.mostrarConviteFlutuante({
          id: 'convite-combate',
          classe: 'combate',
          titulo: `⚔ ${ev.nome} entrou em combate!`,
          desc: 'Junte-se na mesma arena em turnos sequenciais com a Party',
          txtSim: 'Entrar junto',
          auto: junto ? 3 : 0,
          ms: 15000,
          aoAceitar: () => this.iniciarCombate(alvoM, ev),
        });
      }
    });
    this.rede.on('chat', (msg) => { HUD.chat(msg); if (msg.id) this.mostrarBalaoFala(msg.id, msg.texto, msg.cor); });
    this.rede.on('online', (lista) => {
      this.game.events.emit('hud:online', lista.length);
      this.game.events.emit('hud:onlineLista', lista);
    });
    this.rede.on('dupla', (ev) => {
      if (ev.tipo === 'falha') { this.mostrarAviso(ev.texto, 3500); return; }
      if (ev.tipo === 'convite') {
        HUD.sistema?.(`🤝 ${ev.nome} (Nv ${ev.nivel || 1}) convidou você para a Party!`);
        this.mostrarConviteFlutuante({
          id: `convite-party-${ev.de}`,
          classe: 'party',
          titulo: `🤝 Convite de Party · ${ev.nome}`,
          desc: `Nível ${ev.nivel || 1} · Até 4 jogadores (+10% XP e +10% sorte por aliado)`,
          txtSim: 'Aceitar',
          ms: 22000,
          aoAceitar: () => {
            this.rede.aceitarDupla(ev.de, ev.nome, ev.nivel, ev.classe);
            this.mostrarAviso(`🤝 Você entrou na Party com ${ev.nome}!`, 3600);
            HUD.sistema?.(`🤝 Você entrou na Party com ${ev.nome}. Use /p para falar só com o grupo!`);
            this.atualizarMarcadoresParty();
          },
        });
      } else if (ev.tipo === 'aceite') {
        this.mostrarAviso(`🤝 ${ev.nome} entrou na sua Party!`, 3500);
        HUD.sistema?.(`🤝 ${ev.nome} entrou na sua Party!`);
        this.chamarParaMinhaDungeon(ev.de);
      } else if (ev.tipo === 'ausente') {
        HUD.sistema?.(`🤝 ${ev.nome || 'Um membro'} caiu. O lugar na Party fica guardado por 10 minutos.`);
      } else if (ev.tipo === 'voltou') {
        HUD.sistema?.(`🤝 ${ev.nome || 'Um membro'} voltou para a Party.`);
        this.chamarParaMinhaDungeon(ev.de);
      } else if (ev.tipo === 'sync_party') {
        this.atualizarMarcadoresParty();
      } else if (ev.tipo === 'sair') {
        this.mostrarAviso(`${ev.nome || 'Um membro'} saiu da Party.`, 2400);
        HUD.sistema?.(`🤝 ${ev.nome || 'Um membro'} saiu da Party.`);
      } else if (ev.tipo === 'dungeon' && ev.zona && ZONAS[ev.zona]?.dungeon && !this.emCombate && !(this.zona === ev.zona && this.sementeDungeon === ev.sementeDungeon)) {
        const nomeD = ZONAS[ev.zona].nome;
        const fxNome = ev.faixaTier && FAIXAS_DUNGEON[ev.faixaTier] ? ` (${FAIXAS_DUNGEON[ev.faixaTier].nome})` : '';
        HUD.sistema?.(`☠ ${ev.nome} chamou a Party para ${nomeD}${fxNome}!`);
        this.mostrarConviteFlutuante({
          id: 'convite-dungeon',
          classe: 'dungeon',
          titulo: `☠ Chamado para Dungeon · ${nomeD}${fxNome}`,
          desc: `${ev.nome} entrou com a Party — entre junto na mesma instância!`,
          txtSim: 'Ir junto',
          ms: 25000,
          aoAceitar: () => this.atravessar({ para: ev.zona, sementeDungeon: ev.sementeDungeon, faixaTier: ev.faixaTier || 0 }),
        });
      }
      this.atualizarMarcadoresParty();
      this.game.events.emit('hud:dupla', this.rede.partyLista ? this.rede.partyLista() : []);
    });
    this.rede.on('atualizou', (id, d) => {
      if ((d.zona || ZONA_INICIAL) !== this.zona) { this.removerOutro(id); return; }
      if (!this.outros.has(id)) { this.adicionarOutro(id, d); return; }
      const o = this.outros.get(id);
      if (o) {
        o.dados = d;
        this.aplicarEstiloNomeOutro(id, o);
      }
      // Corrige a posição quando ele para, se algum passo se perdeu
      if (o && !o.andando && o.fila.length === 0 && (o.pos.x !== d.x || o.pos.y !== d.y)) this.passoDoOutro(id, d.x, d.y);
      if (o && d.cor && o.sprite.visual && o.sprite.visual.cor !== d.cor) VISUAL.trocarCor(this, o.sprite, d.cor);
      if (o && o.sprite.visual) VISUAL.trocarAparencia(this, o.sprite, d.aparencia || null);
      if (o) COSMETICO.vestir(this, o.sprite, d.aparencia?.cosm);
    });
    this.rede.parou(this.pos.x, this.pos.y);
    this.rede.anunciarAgora?.();
    this.atualizarOnline();
  }

  sincronizarOutrosPosCombate() {
    if (!this.rede || !this.rede.onlineLista) return;
    const lista = this.rede.onlineLista();
    for (const d of lista) {
      if (d.eu) continue;
      if ((d.zona || ZONA_INICIAL) !== this.zona) { this.removerOutro(d.id); continue; }
      if (!this.outros.has(d.id)) { this.adicionarOutro(d.id, d); continue; }
      const o = this.outros.get(d.id);
      if (o && o.sprite && o.sprite.scene) {
        this.porOutro(o, this.casaLivre(d.x, d.y));
      }
    }
    this.rede.anunciarAgora?.();
  }

  // quem entra no grupo (ou volta) enquanto estou na dungeon recebe o chamado para a mesma masmorra
  chamarParaMinhaDungeon(id) {
    if (!id || !ZONAS[this.zona]?.dungeon || !this.sementeDungeon) return;
    const m = this.rede?.partyLista?.().find((x) => x.id === String(id));
    if (m) this.rede.enviarDuplaDungeon(this.zona, this.sementeDungeon, this.faixaDungeon || 0, id);
  }

  async mudarAmigo(id, nome, tirar) {
    const r = await SERVIDOR.acao(this, 'amigo', { op: tirar ? 'tirar' : 'add', id: String(id), nome });
    this.mostrarAviso(r.erro || (tirar ? `${nome} saiu da sua lista de amigos.` : `★ ${nome} agora está na sua lista de amigos.`), 2600);
    this.atualizarOnline();
    return !r.erro;
  }

  mostrarConviteFlutuante({ id, classe = 'party', titulo, desc, txtSim = 'Aceitar', ms = 20000, auto = 0, aoAceitar }) {
    let stack = document.getElementById('stack-convites');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'stack-convites';
      document.body.appendChild(stack);
    }
    document.getElementById(id)?.remove();
    const box = document.createElement('div');
    box.id = id;
    box.className = `convite-card ${classe}`;
    const bTxt = document.createElement('div');
    const bTit = document.createElement('b');
    bTit.textContent = titulo;
    const bDesc = document.createElement('small');
    bDesc.textContent = desc;
    bTxt.append(bTit, bDesc);
    const acoes = document.createElement('div');
    acoes.className = 'cc-acoes';
    const btnSim = document.createElement('button');
    btnSim.type = 'button';
    btnSim.textContent = txtSim;
    const btnNao = document.createElement('button');
    btnNao.type = 'button';
    btnNao.dataset.ccNao = '1';
    btnNao.textContent = '×';
    acoes.append(btnSim, btnNao);
    box.append(bTxt, acoes);
    stack.appendChild(box);
    let falta = auto, conta = null;
    const timer = setTimeout(() => box.remove(), ms);
    const fechar = () => { clearTimeout(timer); clearInterval(conta); box.remove(); };
    btnNao.onclick = fechar;
    btnSim.onclick = () => { fechar(); aoAceitar?.(); };
    if (auto) {
      btnNao.textContent = 'Agora não';
      const mostrar = () => { bDesc.textContent = `Entrando com o grupo em ${falta}…`; };
      mostrar();
      conta = setInterval(() => { if (!box.isConnected) return clearInterval(conta); if (--falta > 0) mostrar(); else btnSim.click(); }, 1000);
    }
  }

  estaNaParty(id) {
    const lista = this.rede?.partyLista ? this.rede.partyLista() : [];
    return lista.some((m) => String(m.id) === String(id));
  }

  aplicarEstiloNomeOutro(id, o) {
    if (!o || !o.nome || !o.nome.scene) return;
    const d = o.dados || {};
    const naParty = this.estaNaParty(id);
    o.nome.setText((naParty ? '✦ ' : '◆ ') + (d.nome || '?') + (d.nivel ? ' · Nv ' + d.nivel : ''));
    o.nome.setColor(naParty ? '#7ef5b5' : '#b8ecff');
    this.porTitulo(o.nome, d.aparencia?.titulo);
    if (o.aura && o.aura.scene && !d.aparencia?.raridadeTopo) {
      o.aura.setFillStyle(naParty ? 0x4ae092 : 0x78d8ff, naParty ? 0.30 : 0.22);
      o.aura.setStrokeStyle(1.6, naParty ? 0x8ef8c0 : 0x78d8ff, 0.9);
    }
  }

  atualizarMarcadoresParty() {
    if (!this.outros) return;
    for (const [id, o] of this.outros.entries()) this.aplicarEstiloNomeOutro(id, o);
  }

  adicionarOutro(id, d) {
    if (this.outros.has(id) || (d.zona || ZONA_INICIAL) !== this.zona) return;
    const pos = this.casaLivre(d.x, d.y);
    const p = isoParaTela(pos.x, pos.y);
    const classe = CORES_CLASSE[d.classe] ? d.classe : 'lamina';
    const corAuraOutro = d.aparencia?.raridadeTopo === 'mitico' ? 0xff9526 : d.aparencia?.raridadeTopo === 'lendario' ? 0xff4d4d : d.aparencia?.raridadeTopo === 'epico' ? 0xb874ff : 0x78d8ff;
    const aura = this.add.ellipse(p.x, p.y + 4, d.aparencia?.raridadeTopo ? 46 : 34, d.aparencia?.raridadeTopo ? 22 : 16, corAuraOutro, d.aparencia?.raridadeTopo ? 0.32 : 0.22)
      .setStrokeStyle(1.8, corAuraOutro, 0.9).setDepth(prof(pos.x, pos.y) - 0.1);
    const sprite = VISUAL.criar(this, p.x, p.y + 6, classe, d.cor || 'neutro', 'S', d.aparencia || null).setDepth(prof(pos.x, pos.y) + 0.4);
    const nome = this.criarRotulo('◆ ' + (d.nome || '?') + (d.nivel ? ' · Nv ' + d.nivel : ''), false);
    this.outros.set(id, { sprite, nome, aura, pos, dados: { ...d, id }, fila: [], andando: false });
    this.aplicarEstiloNomeOutro(id, this.outros.get(id));
    if (this.emCombate) {
      this.rotulosDaPraca = this.rotulosDaPraca || [];
      for (const o of [sprite, aura, nome]) if (o) { o.setVisible(false); this.rotulosDaPraca.push(o); }
    }
    COSMETICO.vestir(this, sprite, d.aparencia?.cosm);
    this.atualizarOnline();
  }

  mostrarBalaoFala(alvoId, texto, corNome = 'neutro') {
    const sp = alvoId === 'eu' ? this.jogador : this.outros.get(alvoId)?.sprite;
    if (!sp || !sp.scene || !texto) return;
    const ant = this.baloes?.get(alvoId);
    if (ant) { ant.timer?.remove(false); ant.cont?.destroy(); this.baloes.delete(alvoId); }
    const cores = { rubro: 0xe0503c, aureo: 0xf2dc96, anil: 0x7da6d8, violeta: 0xbe96e6, neutro: 0xc8a35a };
    const corBorda = cores[corNome] || 0xc8a35a;
    const msg = String(texto).trim().slice(0, 96);
    const txt = this.add.text(0, 0, msg, {
      fontFamily: 'system-ui, -apple-system, sans-serif', fontSize: '12px', color: '#f6ecd8',
      align: 'center', wordWrap: { width: 170, useAdvancedWrap: true },
    }).setOrigin(0.5, 1).setResolution(2);
    const padX = 9, padY = 6;
    const w = Math.max(44, Math.ceil(txt.width) + padX * 2);
    const h = Math.ceil(txt.height) + padY * 2;
    txt.setPosition(0, -padY - 6);
    const g = this.add.graphics();
    // sombra sutil
    g.fillStyle(0x000000, 0.42);
    g.fillRoundedRect(-w / 2 + 2, -h - 4, w, h, 6);
    // corpo pergaminho escuro + borda dourada + acento da matiz no topo
    g.fillStyle(0x1a140f, 0.94);
    g.fillRoundedRect(-w / 2, -h - 6, w, h, 6);
    g.fillStyle(corBorda, 0.9);
    g.fillRect(-w / 2 + 6, -h - 6, w - 12, 2);
    g.lineStyle(1.5, 0xc8a35a, 0.95);
    g.strokeRoundedRect(-w / 2, -h - 6, w, h, 6);
    // pontinha apontando para o personagem
    g.fillStyle(0x1a140f, 0.94);
    g.fillTriangle(-5, -6, 5, -6, 0, 0);
    g.lineStyle(1.5, 0xc8a35a, 0.95);
    g.lineBetween(-5, -6, 0, 0);
    g.lineBetween(5, -6, 0, 0);
    const cont = this.add.container(sp.x, sp.y - 116, [g, txt]).setDepth(52000).setScale(0.84).setAlpha(0);
    this.tweens.add({ targets: cont, scale: 1, alpha: 1, duration: 160, ease: 'Back.easeOut' });
    const timer = this.time.delayedCall(4600, () => {
      if (!cont.scene) return;
      this.tweens.add({
        targets: cont, alpha: 0, y: cont.y - 8, duration: 360,
        onComplete: () => { cont.destroy(); if (this.baloes.get(alvoId)?.cont === cont) this.baloes.delete(alvoId); },
      });
    });
    this.baloes.set(alvoId, { cont, timer });
  }

  removerOutro(id) {
    const o = this.outros.get(id);
    if (!o) return;
    const b = this.baloes?.get(id);
    if (b) { b.timer?.remove(false); b.cont?.destroy(); this.baloes.delete(id); }
    o.espera?.remove(false);
    o.sprite.destroy();
    o.nome.destroy();
    o.aura?.destroy();
    this.outros.delete(id);
    this.atualizarOnline();
  }

  passoDoOutro(id, x, y) {
    const o = this.outros.get(id);
    if (!o) return;
    const dest = this.casaLivre(x, y);
    const d = hexDist(o.pos, dest);
    if (d === 0) {o.fila=[];return;}
    const cam = d > 1 ? acharCaminho(this.mapa, o.pos, dest) : [dest];
    // sem caminho, longe demais ou jogo em segundo plano: aparece no lugar certo, em vez de atravessar o mapa correndo
    if (!cam?.length || cam.length > 40 || document.hidden) { this.porOutro(o, dest); return; }
    o.fila = cam;
    if (o.andando) return;
    // Quem anda pelo teclado chega aos poucos: um respiro antes do primeiro passo emenda os próximos.
    // Quem toca no chão manda o destino inteiro e sai na hora.
    if (cam.length > 1 || o.espera?.fim) this.andarOutro(o);
    else if (!o.espera) o.espera = this.time.delayedCall(OUTRO_RESPIRO, () => this.andarOutro(o));
  }

  // põe outro jogador direto numa casa, sem caminhar
  porOutro(o, pos) {
    const p = isoParaTela(pos.x, pos.y);
    o.espera?.remove(false); o.espera = null;
    o.pos = pos; o.fila = []; o.andando = false;
    this.tweens.killTweensOf(o.sprite);
    o.sprite.setPosition(p.x, p.y + 6).setDepth(prof(pos.x, pos.y) + 0.4);
    o.aura?.setDepth(prof(pos.x, pos.y) - 0.1);
    VISUAL.parar(o.sprite);
  }

  outroEm(x, y) {
    for (const o of this.outros.values()) {
      if (o.pos && o.pos.x === x && o.pos.y === y) return o;
    }
    return null;
  }

  andarOutro(o) {
    o.espera?.remove(false); o.espera = null;
    if (!o.sprite.scene) return;
    const prox = o.fila.shift();
    if (!prox) {
      // segura a pose por um instante: se o próximo passo vier logo, a caminhada não pisca
      o.andando = false;
      o.espera = this.time.delayedCall(OUTRO_RESPIRO, () => { o.espera = null; if (o.sprite.scene && !o.andando) VISUAL.parar(o.sprite); });
      o.espera.fim = true;
      return;
    }
    o.andando = true;
    const atual = isoParaTela(o.pos.x, o.pos.y);
    const destino = isoParaTela(prox.x, prox.y);
    VISUAL.andar(o.sprite, destino.x - atual.x, destino.y - atual.y);
    o.pos = prox;
    o.sprite.setDepth(prof(prox.x, prox.y) + 0.4);
    o.aura?.setDepth(prof(prox.x, prox.y) - 0.1);
    // sempre no passo normal do jogo, para ninguém passar correndo
    this.tweens.add({ targets: o.sprite, x: destino.x, y: destino.y + 6, duration: STEP_MS, onComplete: () => this.andarOutro(o) });
  }

  atualizarOnline() {
    const lista = this.rede?.onlineLista ? this.rede.onlineLista() : [];
    const total = lista.length || (this.outros.size + 1);
    this.game.events.emit('hud:online', total);
    if (lista.length) this.game.events.emit('hud:onlineLista', lista);
  }

  criarCursor() {
    this.cursor = this.add.image(0, 0, 'cursor').setDepth(-9000).setVisible(false);
    this.marcasCaminho = this.add.group();
  }

  // O texto fica numa cena separada, para não sofrer com o zoom da câmera.
  criarHud() {
    this.scene.launch('hud');
    ligarNatal(this);
    this.time.delayedCall(0, () => this.atualizarHud());
  }

  atualizarHud() {
    this.game.events.emit('hud:pos', this.pos);
    const p = this.personagem;
    this.game.events.emit('hud:personagem', this.personagem);
    this.game.events.emit('hud:zona', ZONAS[this.zona].nome);
    this.game.events.emit('hud:nivel', { nivel: p.nivel, xp: p.xp, prox: REGRAS.xpParaSubir(p.nivel), pontos: p.pontos_livres });
  }

  mostrarAviso(txt) {
    this.game.events.emit('hud:aviso', txt);
  }

  configurarControles() {
    // Mouse e toque: mostra hex livre ou bloqueado (com X vermelho sobre água/mar/obstáculos)
    this.input.on('pointermove', (ptr) => {
      const t = telaParaIso(ptr.worldX, ptr.worldY);
      if (!dentroDoMapa(t.x, t.y)) { this.cursor.setVisible(false); return; }
      const p = isoParaTela(t.x, t.y);
      const bloqueado = BLOQUEIA.has(this.mapa[t.y][t.x]);
      this.cursor.setTexture(bloqueado ? 'cursor_bloq' : 'cursor').setPosition(p.x, p.y).setVisible(true).clearTint();
      HUD.dicaDoMouse(this, ptr);
    });
    this.input.on('gameout', () => HUD.esconderDica());

    // pinça com dois dedos: afasta e aproxima o mapa
    this.input.addPointer(1);
    // Celular: se o aviso de "dedo saiu" se perdeu, o próximo toque (dedo único) solta os que ficaram presos
    const tela = this.game.canvas;
    const soltarDedos = (ev) => {
      if (ev.touches.length !== 1) return;
      for (const d of this.input.manager.pointers) if (d !== this.input.mousePointer && (d.isDown || d.active)) { d.reset(); d.active = false; }
    };
    tela.addEventListener('touchstart', soltarDedos, { capture: true, passive: true });
    this.events.once('shutdown', () => tela.removeEventListener('touchstart', soltarDedos, { capture: true }));
    let pinca = null;
    this.input.on('pointermove', () => {
      const a = this.input.pointer1, b = this.input.pointer2;
      if (!(a && b && a.isDown && b.isDown)) { pinca = null; return; }
      const d = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
      if (!pinca) { pinca = d; return; }
      if (Math.abs(d - pinca) > 10 * DPR()) this.pincaEm = this.time.now; // dedo parado na tela não anula o toque do outro
      if (d / pinca > 1.3) { this.mudarZoom(+1); pinca = d; }
      else if (d / pinca < 0.77) { this.mudarZoom(-1); pinca = d; }
    });

    this.input.on('pointerup', (ptr) => {
      if (this.emCombate || this.iniciandoCombate || this.atravessando) return;
      // Ignora se foi um arraste longo ou o fim de uma pinça
      if (Phaser.Math.Distance.Between(ptr.downX, ptr.downY, ptr.upX, ptr.upY) > 14 * DPR()) return;
      if (this.time.now - (this.pincaEm || -9999) < 500) return;
      const alvo = telaParaIso(ptr.worldX, ptr.worldY);
      const outro = this.outroEm(alvo.x, alvo.y);
      if (outro && typeof abrirInspecaoJogador === 'function') { abrirInspecaoJogador({ ...outro.dados, id: outro.dados?.id }, this); return; }
      // Primeiro testa clique direto no corpo de monstros ou objetos/NPCs (mais preciso para sprites altos)
      const monstroHit = this.monstroNoPonto(ptr.worldX, ptr.worldY);
      // Colado nele, o corpo do monstro cobre as casas em volta. Se estão na mesma casa ou a luta foi recusada, tocar em outra casa é andar.
      const noChao = monstroHit && (alvo.x !== monstroHit.pos.x || alvo.y !== monstroHit.pos.y)
        && (hexDist(monstroHit.pos, this.pos) === 0 || (hexDist(monstroHit.pos, this.pos) <= (monstroHit === this.chefao ? 7 : 3) && monstroHit.recusadoAte > this.time.now));
      if (monstroHit && !noChao) { this.alvoInteracao = null; this.atacarMonstro(monstroHit); return; }
      const objetoHit = this.objetoNoPonto(ptr.worldX, ptr.worldY) || this.objetoEm(alvo.x, alvo.y);
      if (objetoHit) { this.alvoCombate = null; this.marcarAlvo(null); this.interagir(objetoHit); return; }
      this.alvoInteracao = null;
      const monstro = this.monstroEm(alvo.x, alvo.y);
      if (monstro) this.atacarMonstro(monstro);
      else { this.alvoCombate = null; this.marcarAlvo(null); this.irPara(alvo); }
    });

    // Zoom com a rodinha
    this.input.on('wheel', (_p, _o, _dx, dy) => {
      const cam = this.cameras.main;
      const passo = dy > 0 ? -1 : 1;
      this.mudarZoom(passo);
    });

    // Teclado: WASD ou setas, seguindo a direção da TELA.
    // Segurar anda sem parar; duas teclas juntas (W+D, S+A...) andam na diagonal.
    this.teclas = new Set();
    const DIRECOES = {
      w: [0, -1], arrowup: [0, -1],
      s: [0, 1], arrowdown: [0, 1],
      a: [-1, 0], arrowleft: [-1, 0],
      d: [1, 0], arrowright: [1, 0],
    };
    this.input.keyboard.on('keydown', (e) => {
      if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return; // copiar, imprimir etc. são do navegador
      if (e.key === 'Enter') { HUD.abrirChat(); return; }
      const k = e.key.toLowerCase();
      if (DIRECOES[k]) {
        this.teclas.add(k);
        this.alvoCombate = null; this.marcarAlvo(null);
        this.alvoInteracao = null;
        this.proximoAlvo = null;
        this.fila = [];
        this.marcasCaminho?.clear(true, true);
      }
      else if (k === 'e') HUD.agir();
      else if (k === 'p') alternarPainelPontos(this);
      else if (k === 'k') alternarPainelSkills(this);
      else if (k === 'm') HUD.alternarMapa();
      else if (k === 't' && typeof alternarTeleporte === 'function') alternarTeleporte(this);
      else if (k === 'b') alternarBolsa(this);
      else if (k === 'h' && typeof HISTORIA !== 'undefined') HISTORIA.abrir(this);
      else if (k === 'c') CORREIO.abrir(this);
      else if (k === 'escape') { HUD.fecharMapa(); document.querySelectorAll('.modal-detalhe-item:not(.outro-lugar)').forEach((m) => m.remove()); if (typeof fecharPaineisLaterais === 'function') fecharPaineisLaterais(); else document.querySelectorAll('.painel-lateral').forEach((p) => p.remove()); }
    });
    this.input.keyboard.on('keyup', (e) => this.teclas.delete(e.key.toLowerCase()));
    const aoBlur = () => this.teclas.clear();
    this.game.events.on('blur', aoBlur);
    this.events.once('shutdown', () => this.game.events.off('blur', aoBlur));
    this.direcaoTeclado = () => {
      let dx = 0, dy = 0;
      for (const k of this.teclas) { dx += DIRECOES[k][0]; dy += DIRECOES[k][1]; }
      return { dx: Math.sign(dx), dy: Math.sign(dy) };
    };
  }

  // Rede de segurança: um passo dura STEP_MS. Se passou muito disso e o boneco não saiu do lugar, solta o jogador na casa em que ele está.
  soltarSePreso() {
    if (!this.andando) { this.presoDesde = 0; return; }
    const casa = this.pos.x + ',' + this.pos.y, p = this.jogador;
    if (this.presoCasa !== casa || this.presoX !== p.x || this.presoY !== p.y || !this.presoDesde) {
      this.presoCasa = casa; this.presoX = p.x; this.presoY = p.y; this.presoDesde = this.time.now;
      return;
    }
    if (this.time.now - this.presoDesde < 1500) return;
    console.warn('Passo preso em', casa, 'e solto.');
    this.presoDesde = 0;
    this.tweens.killTweensOf(p);
    const c = isoParaTela(this.pos.x, this.pos.y);
    p.setPosition(c.x, c.y + 6).setAlpha(1);
    this.andando = false; this.fila = []; this.proximoAlvo = null;
    this.marcasCaminho?.clear(true, true);
    VISUAL.parar(p);
    this.rede?.parou(this.pos.x, this.pos.y);
  }

  // Chamado a cada quadro: se há tecla segurada e o boneco está parado, dá mais um passo.
  andarPeloTeclado() {
    this.soltarSePreso();
    if (this.viagemPendente && !this.emCombate && !this.iniciandoCombate && !this.atravessando) { this.atravessar(this.viagemPendente); return; }
    if (this.pararPendente && !this.andando && !this.teclas?.size) {
      this.pararPendente = false;
      VISUAL.parar(this.jogador);
      this.rede?.parou(this.pos.x, this.pos.y);
    }
    if (!this.teclas || !this.teclas.size || this.andando || this.emCombate || this.iniciandoCombate || this.atravessando) return;
    const { dx, dy } = this.direcaoTeclado();
    if (!dx && !dy) return;
    // Escolhe o vizinho hexagonal mais alinhado com a direção; se estiver bloqueado, desliza para o 2º melhor
    const o = isoParaTela(this.pos.x, this.pos.y);
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const candidatos = hexVizinhos(this.pos)
      .filter((v) => dentroDoMapa(v.x, v.y) && !BLOQUEIA.has(this.mapa[v.y][v.x]) && (!this.alcancaveis || this.alcancaveis.has(`${v.x},${v.y}`)))
      .map((v) => {
        const p = isoParaTela(v.x, v.y);
        const vx = p.x - o.x, vy = (p.y - o.y) * (TILE_W / TILE_H);
        const vl = Math.hypot(vx, vy) || 1;
        return { v, s: (vx / vl) * ux + (vy / vl) * uy };
      })
      .filter((c) => c.s > 0.2)
      .sort((a, b) => b.s - a.s);
    if (!candidatos.length) return;
    this.fila = [candidatos[0].v];
    this.darPasso();
  }

  abrirPortaDungeon(portal) {
    if (portal.fimDungeon) { this.abrirFimDungeon(); return; }
    if (!document.getElementById('painel-dungeon')) alternarSeletorDungeon(this, portal.para);
  }

  irPara(alvo) {
    if (!dentroDoMapa(alvo.x, alvo.y)) return;
    document.getElementById('painel-fim-dungeon')?.remove(); // saiu andando: o painel da saída não fica tampando a sala
    if (alvo.x === this.pos.x && alvo.y === this.pos.y) {
      const porta = !this.andando && this.portais?.find((o) => o.x === alvo.x && o.y === alvo.y && (o.fimDungeon || ZONAS[o.para]?.dungeon));
      if (porta) this.abrirPortaDungeon(porta); // tocar na porta em que está parado abre de novo
      this.fila = []; this.proximoAlvo = null; this.marcasCaminho?.clear(true, true);
      return;
    }
    const tipoAlvo = this.mapa[alvo.y][alvo.x];
    if (BLOQUEIA.has(tipoAlvo)) {
      const msgBloq = tipoAlvo === T.AGUA
        ? ({ brasa: 'Lava — não dá para atravessar.', mar: 'Mar congelado — não dá para atravessar.', vesp: 'Pântano fundo — não dá para atravessar.' }[this.tema] || 'Água — não dá para atravessar.')
        : 'Obstáculo no caminho.';
      this.mostrarAviso(msgBloq, 1400);
      return;
    }
    if (this.andando) { this.proximoAlvo = alvo; return; } // troca o destino no meio do caminho
    const caminho = acharCaminho(this.mapa, this.pos, alvo);
    if (!caminho) { this.mostrarAviso('Sem caminho até lá.'); return; }
    this.mostrarCaminho(caminho);
    this.fila = caminho;
    this.rede?.enviarDestino?.(alvo.x, alvo.y);
    this.darPasso();
  }

  mostrarCaminho(caminho) {
    this.marcasCaminho.clear(true, true);
    caminho.forEach((c) => {
      const p = isoParaTela(c.x, c.y);
      this.marcasCaminho.add(this.add.image(p.x, p.y, 'passo').setDepth(-9500).setAlpha(0.6));
    });
  }

  // chegou: true só quando o passo terminou na casa atual (quem está parado na porta precisa poder sair dela)
  darPasso(chegou = false) {
    const portal = this.portais && this.portais.find((o) => o.x === this.pos.x && o.y === this.pos.y);
    if (portal) {
      // Na porta de uma Dungeon, abre o seletor de Faixas ali mesmo (não entra direto sem escolher)
      if (!portal.fimDungeon && !ZONAS[portal.para]?.dungeon) { this.atravessar(portal); return; }
      // A saída da sala do chefe também pergunta antes, e só para quem parou nela (passar por cima não tira ninguém da dungeon)
      if (chegou && !(portal.fimDungeon && (this.fila.length || this.proximoAlvo))) {
        this.andando = false;
        this.fila = [];
        this.proximoAlvo = null;
        this.teclas?.clear();
        this.marcasCaminho.clear(true, true);
        VISUAL.parar(this.jogador);
        this.rede?.parou(this.pos.x, this.pos.y);
        this.abrirPortaDungeon(portal);
        return;
      }
    }
    if (this.proximoAlvo) {
      const novo = this.proximoAlvo;
      this.proximoAlvo = null;
      const caminho = acharCaminho(this.mapa, this.pos, novo);
      if (caminho) { this.fila = caminho; this.mostrarCaminho(caminho); this.rede?.enviarDestino?.(novo.x, novo.y); }
    }
    const prox = this.fila.shift();
    if (!prox) {
      this.andando = false;
      this.marcasCaminho.clear(true, true);
      // Segurando tecla: o próximo passo vem logo, então só avisa a rede quando soltar
      if (this.teclas?.size) { this.pararPendente = true; return; }
      VISUAL.parar(this.jogador);
      this.rede?.parou(this.pos.x, this.pos.y);
      // Chegou ao lado do monstro escolhido: começa a luta
      const m = this.alvoCombate;
      if (m && !m.vivo) { this.alvoCombate = null; this.marcarAlvo(null); }
      else if (m && hexDist(m.pos, this.pos) <= 1) this.iniciarCombate(m);
      else if (m) this.atacarMonstro(m); // ele se mexeu: tenta de novo
      else if (this.alvoInteracao) this.chegouInteracao();
      return;
    }
    this.andando = true;
    if (this.teclas?.size) this.rede?.enviarPasso(prox.x, prox.y);
    // Vira o personagem para o lado em que anda
    const telaAtual = isoParaTela(this.pos.x, this.pos.y);
    const telaProx = isoParaTela(prox.x, prox.y);
    VISUAL.andar(this.jogador, telaProx.x - telaAtual.x, telaProx.y - telaAtual.y);

    this.soltarRastroConjunto(this.pos.x, this.pos.y);
    this.pos = prox;
    this.jogador.setDepth(prof(prox.x, prox.y) + 0.5);
    this.atualizarHud();
    // Remove a marca da casa alcançada
    const marca = this.marcasCaminho.getChildren()[0];
    if (marca) marca.destroy();

    this.tweens.add({
      targets: this.jogador,
      x: telaProx.x,
      y: telaProx.y + 6,
      duration: STEP_MS,
      onComplete: () => this.darPasso(true),
    });
  }
}

class CenaHud extends Phaser.Scene {
  constructor() { super('hud'); }

  create() {
    // a interface do mundo é HTML (src/hud.js); esta cena só liga os eventos
    HUD.ligar(this.game);
  }
}

// Chamado por conta.js depois do login.
function iniciarJogo(personagem, rede) {
  const botoes = document.getElementById('botoes');
  botoes.style.display = 'block';
  document.getElementById('btn-personagem').onclick = () => {
    const cena = window.jogo.scene.getScene('mundo');
    if (cena) alternarPainelPontos(cena);
  };
  window.jogo = new Phaser.Game({
    // ?canvas no endereço força o desenho sem WebGL (útil em navegadores com placa de vídeo fraca)
    type: location.search.includes('canvas') ? Phaser.CANVAS : Phaser.AUTO,
    parent: 'jogo',
    backgroundColor: '#1c1c1f',
    pixelArt: true,
    // desenha na resolução real da tela (ver ajustarTela), para os pixels ficarem iguais
    scale: { mode: Phaser.Scale.NONE, width: Math.round(window.innerWidth * DPR()), height: Math.round(window.innerHeight * DPR()) },
    scene: [CenaMundo, CenaHud, CenaCombate, CenaNatal],
    callbacks: {
      preBoot: (game) => {
        game.registry.set('personagem', personagem);
        game.registry.set('rede', rede);
      },
    },
  });
  const ajustarTela = () => {
    const d = DPR(), w = window.innerWidth, h = window.innerHeight;
    window.jogo.scale.resize(Math.round(w * d), Math.round(h * d));
    window.jogo.canvas.style.width = w + 'px';
    window.jogo.canvas.style.height = h + 'px';
    window.jogo.scale.updateBounds();
    // o canvas tem a resolução real da tela, mas o CSS tem o tamanho da janela: o toque/mouse precisa
    // ser convertido pela razão entre os dois (sem isto, no celular o toque caía no lugar errado)
    const sm = window.jogo.scale;
    sm.displayScale.set(sm.baseSize.width / sm.canvasBounds.width, sm.baseSize.height / sm.canvasBounds.height);
    // girou a tela ou mudou o tamanho: o mapa volta ao zoom certo (se o jogador não escolheu outro)
    const m = window.jogo.scene.getScene('mundo');
    if (m && m.cameras && m.cameras.main && !m.emCombate) {
      if (!m.zoomManual) m.cameras.main.setZoom(zoomDoMundo());
      m.prenderCamera?.();
    }
  };
  window.jogo.events.once('ready', ajustarTela);
  window.addEventListener('resize', ajustarTela);
  // com o mundo já aberto, baixa as miniaturas para a bolsa abrir pronta
  setTimeout(() => MINIATURAS.carregar(), 8000);
}

// Modo de teste sem servidor: abra com ?offline no endereço.
if (location.search.includes('offline')) {
  window.addEventListener('DOMContentLoaded', () => {
    document.getElementById('tela').style.display = 'none';
    // ?offline&classe=guardiao&cor=rubro&pontos=25&sec=ambar testa uma subclasse
    const q = new URLSearchParams(location.search);
    const classe = q.get('classe') || 'lamina';
    const matizes = {};
    if (q.get('cor')) matizes[q.get('cor')] = Number(q.get('pontos') || 25);
    if (q.get('sec')) matizes[q.get('sec')] = 10;
    const nivel = q.get('cor') ? 12 : 1;
    const x0 = q.has('x') ? Number(q.get('x')) : Math.floor(MAP_SIZE / 2);
    const y0 = q.has('y') ? Number(q.get('y')) : Math.floor(MAP_SIZE / 2);
    iniciarJogo({ nome: 'Teste', classe, x: x0, y: y0, nivel, xp: 0, pontos_livres: 0, matizes }, null);
  });
}
