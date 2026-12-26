/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE: efeitos das habilidades e jeito de andar dos monstros. Tudo aqui é só desenho: não muda regra, dano nem ordem da luta.
// Cada cor tem o próprio elemento (rubro = fogo, anil = gelo, áureo = luz, violeta = sombra, neutra = aço) e cada classe o próprio tiro.
// Pixel de 2 por 2, igual aos golpes dos chefes.

const EFEITOS = (() => {
  // [escuro, médio, vivo, claro, luz]
  const TONS = {
    fogo: [0x7a1c0c, 0xc83a10, 0xff7a1e, 0xffc040, 0xfff0b0],
    gelo: [0x163a6c, 0x2f76c0, 0x6cbcf0, 0xc4ecff, 0xffffff],
    luz: [0x8a5a10, 0xd89020, 0xffd050, 0xfff0a0, 0xffffff],
    sombra: [0x1a0830, 0x4a1880, 0x8a3cd0, 0xc890ff, 0xf4e0ff],
    peste: [0x2a0e44, 0x6a2aa0, 0xa458dc, 0xa8f060, 0xf0ffd0], // violeta com gotas verdes: veneno
    aco: [0x2a2c36, 0x5a5d6b, 0x9a9eac, 0xd4d8e2, 0xffffff],
    sangue: [0x4a0810, 0x8a1020, 0xd02838, 0xff7078, 0xffd8d8],
    cura: [0x14502c, 0x2a8a4c, 0x58d080, 0xb0ffc4, 0xffffff],
  };
  const DA_COR = { rubro: 'fogo', ambar: 'fogo', aureo: 'luz', verdete: 'peste', anil: 'gelo', violeta: 'sombra', neutra: 'aco' };
  const ESTOURO = { fogo: 'fogo', gelo: 'gelo', luz: 'luz', sombra: 'eclipse', peste: 'peste', aco: 'cinza', sangue: 'prisma0', cura: 'luz' }; // desenhos do que sobe do chão (main.js)

  // elemento de uma habilidade (ou do golpe de um monstro)
  function elemento(h, id, cor) {
    const c = (h && h.cor) || (String(id || '').match(/_(rubro|ambar|aureo|verdete|anil|violeta)$/) || [])[1] || cor;
    // a cor manda; dentro dela, sangue e veneno têm desenho próprio
    if (h && (h.sangria || h.rouboPct || h.pacto || h.vidaPct || h.custoVida) && (!h.cor || h.cor === 'rubro')) return 'sangue';
    if (h && (h.veneno || h.espinheiro || h.dose) && (!h.cor || h.cor === 'violeta')) return 'peste';
    return DA_COR[c] || 'aco';
  }

  // ---------- desenhos ----------
  const L = 26, A = 18; // tiro: 26 x 18 pixels grandes, sempre apontando para a direita
  function texturas(cena) {
    if (cena.textures.exists('fx_cruz')) return;
    const g = cena.make.graphics({ add: false });
    const P = (x, y, l, a, cor, alfa = 1) => { if (l > 0 && a > 0) { g.fillStyle(cor, alfa); g.fillRect(Math.round(x) * 2, Math.round(y) * 2, Math.round(l) * 2, Math.round(a) * 2); } };
    const grava = (nome, l, a, fn) => { g.clear(); fn(); g.generateTexture(nome, l * 2, a * 2); };
    const disco = (cx, cy, r, cor) => { for (let j = -Math.ceil(r); j <= r; j++) { const m = Math.sqrt(Math.max(0, r * r - j * j)); if (m >= 0.5) P(cx - m, cy + j, Math.round(m * 2), 1, cor); } };
    const cy = 9;
    for (const [e, T] of Object.entries(TONS)) for (let q = 0; q < 2; q++) {
      // magia: cada elemento tem a própria forma
      grava(`fx_magia_${e}${q}`, L, A, () => {
        if (e === 'gelo') { // lança lapidada
          for (let x = 4; x < 25; x++) { const m = x < 18 ? (x - 4) / 14 * 4 : (25 - x) / 7 * 4; P(x, cy - m, 1, m * 2 + 1, T[1]); P(x, cy - m * 0.6, 1, m * 1.1, T[2]); P(x, cy - m * 0.5, 1, Math.max(1, m * 0.4), T[3]); }
          P(12 + q * 4, cy - 1, 3, 1, T[4]); P(1 + q, cy - 4, 2, 1, T[3]); P(2 - q, cy + 4, 2, 1, T[2]); P(6, cy + 5 - q, 1, 1, T[4]);
        } else if (e === 'luz' || e === 'cura') { // estrela com cauda
          for (let x = 1; x < 17; x++) if ((x + q) % 3) P(x, cy, 1, 1 + (x > 9), T[x > 10 ? 3 : 2]);
          for (let r = 1; r < 8 - q; r++) { P(17 + r, cy, 1, 1, T[3]); P(17 - r, cy, 1, 1, T[3]); P(17, cy - r, 1, 1, T[3]); P(17, cy + r, 1, 1, T[3]); if (r < 4 + q) { P(17 + r, cy - r, 1, 1, T[2]); P(17 - r, cy + r, 1, 1, T[2]); P(17 + r, cy + r, 1, 1, T[2]); P(17 - r, cy - r, 1, 1, T[2]); } }
          disco(17, cy, 4, T[2]); disco(17, cy, 3, T[3]); disco(17, cy, 2, T[4]);
        } else { // bola com cauda que tremula: fogo, sombra, veneno, aço
          for (const [dy, comp, gr] of [[0, 15, 3.4], [-2.5, 11, 2], [2.5, 12, 2]]) for (let i = 0; i < comp; i++) {
            const t = i / comp, m = gr * (1 - t), y = cy + dy * (1 - t * 0.4) + Math.sin(t * 7 + q * 3 + dy) * 1.4 * t;
            P(17 - i, y - m, 1, m * 2 + 1, T[t > 0.6 ? 0 : 1]); if (t < 0.55) P(17 - i, y - m * 0.5, 1, m + 1, T[2]);
          }
          disco(18, cy, 5.4, T[1]); disco(18.6, cy, 4.4, T[e === 'sombra' ? 0 : 2]);
          if (e === 'sombra') { disco(19, cy, 2.4, 0x07020e); P(16, cy - 4, 3, 1, T[3]); P(20, cy + 3, 2, 1, T[2]); P(21, cy - 2, 1, 2, T[4]); } else { disco(19, cy - 0.6, 2.8, T[3]); disco(19.6, cy - 1, 1.4, T[4]); }
          P(3 + q * 2, cy - 5 + q, 1, 1, T[2]); P(6 - q, cy + 5, 1, 1, T[3]);
        }
      });
      // flecha: haste, penas e ponta acesa no elemento
      grava(`fx_flecha_${e}${q}`, L, A, () => {
        if (e !== 'aco') for (let x = 9; x < 24; x++) { const m = (x - 8) / 16 * 2.6 + ((x + q) % 3 === 0 ? 1 : 0); P(x, cy - m, 1, m * 2 + 1, T[1], 0.75); }
        P(3, cy, 18, 1, 0x3a2414); P(3, cy, 15, 1, 0xa8743c);
        for (const s of [-1, 1]) { P(1, cy + s * 2, 3, 1, 0xf0f0f4); P(2, cy + s, 4, 1, 0xc8ccd8); }
        for (let i = 0; i < 5; i++) { const m = (4 - i) * 0.8; P(20 + i, cy - m, 1, m * 2 + 1, T[2]); P(20 + i, cy - m * 0.4, 1, Math.max(1, m), T[4]); }
        P(6 + q * 3, cy - 3, 2, 1, T[3], 0.8); P(8 + q * 2, cy + 3, 2, 1, T[2], 0.8);
      });
      // lâmina arremessada: gira no caminho
      grava(`fx_lamina_${e}${q}`, L, A, () => {
        P(3, cy, 5, 2, 0x2a1a14); P(3, cy, 5, 1, 0x6a4430); P(8, cy - 2, 2, 6, 0x4a4c58); P(8, cy - 2, 1, 6, 0xb8bcc8);
        for (let x = 10; x < 24; x++) { const m = x < 19 ? 2 : (24 - x) * 0.4; P(x, cy - m + 0.5, 1, m * 2 + 1, T[1]); P(x, cy - m + 0.5, 1, m + 0.5, T[3]); }
        P(12 + q * 4, cy - 1, 4, 1, T[4]);
      });
      // meia-lua: o corte do guardião que voa
      grava(`fx_meialua_${e}${q}`, L, A, () => {
        for (let j = -8; j <= 8; j++) { const c = Math.sqrt(81 - j * j), d = Math.sqrt(Math.max(0, 81 - j * j)) * 0.62; const x0 = 12 + d * 0.9, x1 = 14 + c; P(x0 - 3, cy + j, x1 - x0 + 3, 1, T[1], 0.7); P(x0, cy + j, x1 - x0, 1, T[2]); P(x1 - 3, cy + j, 2, 1, T[4]); if ((j + q) % 3 === 0) P(x0 - 7, cy + j, 4, 1, T[2], 0.7); }
      });
    }
    // batida: clarão, pontas, estilhaços e poeira (24 x 24)
    for (const [e, T] of Object.entries(TONS)) for (let q = 0; q < 4; q++) grava(`fx_batida_${e}${q}`, 24, 24, () => {
      const pontas = { gelo: 6, luz: 8, aco: 5, sangue: 7 }[e] || 9, torce = e === 'sombra' ? 0.5 : 0;
      const de = [0, 2, 5, 8][q], ate = [5, 9, 11, 11.5][q];
      for (let i = 0; i < pontas; i++) {
        const an = i * 2 * Math.PI / pontas + 0.4, vai = ate * (i % 2 ? 0.72 : 1);
        for (let r = de; r < vai; r++) {
          const a2 = an + torce * r / 6, gr = Math.max(1, (e === 'gelo' || e === 'aco' ? 2 : 3) * (1 - (r - de) / (vai - de + 0.1)) * (q < 3 ? 1 : 0.5));
          if (q === 3 && (r + i) % 2) continue;
          P(12 + Math.cos(a2) * r - gr / 2, 12 + Math.sin(a2) * r * 0.85 - gr / 2, gr, gr, T[r > vai - 3 ? 1 : r > vai * 0.55 ? 2 : 3]);
        }
      }
      if (q < 2) { disco(12, 12, q ? 4 : 5, T[3]); disco(12, 12, q ? 2.4 : 3.6, T[4]); }
    });
    grava('fx_cruz', 7, 7, () => { P(2, 0, 3, 7, 0x1c6a3a); P(0, 2, 7, 3, 0x1c6a3a); P(3, 1, 1, 5, 0x9affb4); P(1, 3, 5, 1, 0x9affb4); P(3, 3, 1, 1, 0xffffff); });
    grava('fx_cruz_luz', 7, 7, () => { P(2, 0, 3, 7, 0x8a5a10); P(0, 2, 7, 3, 0x8a5a10); P(3, 1, 1, 5, 0xffe070); P(1, 3, 5, 1, 0xffe070); P(3, 3, 1, 1, 0xffffff); });
    // facho de luz: raios de alturas diferentes, que somem para cima e deixam ver quem está dentro
    grava('fx_pilar', 20, 60, () => { for (let i = 0; i < 20; i++) { const d = Math.abs(i - 9.5) / 10, topo = 4 + d * 24 + ((i * 13) % 7) * 2.4, forte = [0.85, 0.45, 0.65, 0.32][(i * 5) % 4] * (1 - d * 0.55); for (let j = Math.round(topo); j < 60; j++) P(i, j, 1, 1, d < 0.3 ? 0xffffff : d < 0.65 ? 0xfff0a0 : 0xffd050, forte * Math.min(1, Math.ceil((j - topo + 1) / 6) / 5)); } });
    grava('fx_seta', 9, 7, () => { for (let i = 0; i < 5; i++) { P(4 - i, i, 1, 3, 0xffffff); P(4 + i, i, 1, 3, 0xffffff); } });
    // redoma de favos: clara, para receber a cor na hora
    grava('fx_redoma', 30, 38, () => {
      for (let j = -18; j <= 18; j++) { const m = Math.sqrt(1 - (j / 18.5) ** 2) * 14; for (const s of [-1, 1]) { P(15 + s * m - (s > 0 ? 1 : 0), 19 + j, 2, 1, 0xffffff); } P(15 - m, 19 + j, m * 2, 1, 0xffffff, 0.16); }
      for (let fila = -3; fila <= 3; fila++) for (let c = -2; c <= 2; c++) {
        const x = 15 + c * 7 + (fila & 1 ? 3.5 : 0), y = 19 + fila * 6; if (((x - 15) / 12) ** 2 + ((y - 19) / 16) ** 2 > 1) continue;
        P(x - 1, y - 3, 2, 1, 0xffffff, 0.75); P(x - 3, y - 2, 2, 1, 0xffffff, 0.75); P(x + 1, y - 2, 2, 1, 0xffffff, 0.75); P(x - 4, y - 1, 1, 4, 0xffffff, 0.75);
      }
    });
    // névoa: a mesma nuvem em tons claros, para receber a cor na hora
    for (let q = 0; q < 3; q++) grava('fx_nevoa' + q, 26, 14, () => { for (const [cor, k, dy] of [[0x8a90a0, 1, 0], [0xc4cad8, 0.8, -1], [0xffffff, 0.5, -2]]) for (let i = 0; i < 4; i++) disco(5 + i * 5.3 + (q - 1) * (i % 2 ? 1 : -1), 8 + dy + (i + q) % 2, [3.6, 5, 4.6, 3.4][i] * k, cor); });
    g.destroy();
  }

  // ---------- peças ----------
  const vai = (cena, cfg) => new Promise((ok) => {
    if (!cena.sys || !cena.sys.isActive()) { ok(); return; }
    let feito = false; const fim = () => { if (!feito) { feito = true; ok(); } };
    cena.tweens.add({ ...cfg, onComplete: fim, onStop: fim });
  });
  const some = (cena, o, cfg) => vai(cena, { targets: o, ...cfg }).then(() => o.destroy());
  function lascas(cena, x, y, elem, n = 6, forca = 26, sobe = 8) {
    const T = TONS[elem];
    for (let i = 0; i < n; i++) {
      const an = i / n * Math.PI * 2 + Math.random(), r = forca * (0.6 + Math.random() * 0.6), t = i % 3 ? 2 : 4;
      const f = cena.add.rectangle(x, y, t, t, T[1 + i % 4]).setDepth(60002);
      some(cena, f, { x: x + Math.cos(an) * r, y: y + Math.sin(an) * r * 0.7 - sobe, alpha: 0, duration: 240 + Math.random() * 160, ease: 'Quad.easeOut' });
    }
  }
  function batida(cena, x, y, elem, forte = false) {
    const o = cena.add.image(x, y, `fx_batida_${elem}0`).setDepth(60002).setScale(forte ? 1.5 : 1.1).setFlipX(Math.random() < 0.5);
    const t = { q: 0 };
    vai(cena, { targets: t, q: 3.99, duration: 230, onUpdate: () => o.scene && o.setTexture(`fx_batida_${elem}${Math.floor(t.q)}`) }).then(() => o.destroy());
    lascas(cena, x, y, elem, forte ? 10 : 6, forte ? 38 : 26);
  }
  // tiro que sai de quem ataca, deixa rastro e estoura no alvo
  async function tiro(cena, de, para, { elem, forma = 'magia', ms = 220, forte = false }) {
    const an = Math.atan2(para.y - de.y, para.x - de.x), base = `fx_${forma}_${elem}`, gira = forma === 'lamina';
    const o = cena.add.image(de.x, de.y, base + '0').setDepth(60001).setRotation(an).setScale(forte ? 1.35 : 1).setOrigin(gira ? 0.5 : 0.62, 0.53);
    let ult = 0, q = 0; const T = TONS[elem], cor = [T[1], T[2], T[3]];
    await vai(cena, { targets: o, x: para.x, y: para.y, duration: ms, ease: forma === 'flecha' ? 'Linear' : 'Sine.easeIn', onUpdate: () => {
      if (!o.scene) return; if (gira) o.rotation += 0.55;
      if (cena.time.now - ult < 26) return; ult = cena.time.now; o.setTexture(base + (++q % 2));
      const f = cena.add.rectangle(o.x - Math.cos(an) * 12, o.y - Math.sin(an) * 12 + (q % 3 - 1) * 4, 4, 4, cor[q % 3]).setDepth(60000);
      some(cena, f, { y: f.y + (elem === 'fogo' ? -8 : 5), alpha: 0, scale: 0.5, duration: 220 });
    } });
    o.destroy();
    batida(cena, para.x, para.y, elem, forte);
  }
  // corrente que estica até o alvo e volta puxando
  async function corrente(cena, de, para, elem) {
    const g = cena.add.graphics().setDepth(60001), T = TONS[elem], t = { k: 0 }, dx = para.x - de.x, dy = para.y - de.y, n = Math.max(3, Math.round(Math.hypot(dx, dy) / 8));
    const pinta = () => {
      g.clear();
      for (let i = 0; i <= n * t.k; i++) { const x = Math.round((de.x + dx * i / n) / 2) * 2, y = Math.round((de.y + dy * i / n) / 2) * 2; g.fillStyle(T[0], 1); g.fillRect(x - 5, y - 4, 10, 8); g.fillStyle(i % 2 ? T[3] : T[2], 1); g.fillRect(x - 4, y - (i % 2 ? 1 : 3), 8, i % 2 ? 2 : 6); if (!(i % 2)) { g.fillStyle(T[0], 1); g.fillRect(x - 2, y - 1, 4, 2); } }
      const x = de.x + dx * t.k, y = de.y + dy * t.k; g.fillStyle(T[4], 1); g.fillRect(x - 4, y - 2, 8, 4); g.fillRect(x - 2, y - 4, 4, 8);
    };
    await vai(cena, { targets: t, k: 1, duration: 150, onUpdate: pinta });
    batida(cena, para.x, para.y, elem);
    vai(cena, { targets: t, k: 0, duration: 190, delay: 40, onUpdate: pinta }).then(() => g.destroy());
  }
  // feixe reto que atravessa a linha toda
  async function feixe(cena, de, para, elem) {
    const T = TONS[elem], an = Math.atan2(para.y - de.y, para.x - de.x), c = Math.hypot(para.x - de.x, para.y - de.y) + 20;
    const tiras = [[14, T[1], 0.55], [9, T[2], 0.9], [4, T[4], 1]].map(([a, cor, alfa]) => cena.add.rectangle(de.x, de.y, c, a, cor, alfa).setOrigin(0, 0.5).setRotation(an).setDepth(60001).setScale(0, 1));
    await vai(cena, { targets: tiras, scaleX: 1, duration: 110, ease: 'Quad.easeOut' });
    batida(cena, para.x, para.y, elem, true);
    vai(cena, { targets: tiras, scaleY: 0, duration: 190, delay: 50 }).then(() => tiras.forEach((o) => o.destroy()));
    await vai(cena, { targets: { t: 0 }, t: 1, duration: 110 });
  }
  // gotas que saem do alvo e voltam para quem bateu: roubo de vida
  function drenar(cena, de, para, elem = 'sangue') {
    const T = TONS[elem];
    for (let i = 0; i < 7; i++) {
      const f = cena.add.rectangle(de.x + (Math.random() - 0.5) * 22, de.y + (Math.random() - 0.5) * 22, 4, 4, T[2 + i % 2]).setDepth(60002), alto = -14 - Math.random() * 18, x0 = f.x, y0 = f.y, t = { k: 0 };
      vai(cena, { targets: t, k: 1, delay: i * 26, duration: 300, ease: 'Sine.easeIn', onUpdate: () => f.scene && f.setPosition(x0 + (para.x - x0) * t.k, y0 + (para.y - y0) * t.k + Math.sin(t.k * Math.PI) * alto) }).then(() => f.destroy());
    }
  }

  // corte corpo a corpo. modo: arco (guardião), duplo (lâmina), garra (monstro), ponta (investida e estocada), giro (em volta)
  function corte(cena, x, y, dx, dy, elem, { modo = 'arco', forte = false } = {}) {
    const T = TONS[elem], base = Math.atan2(dy, dx), g = cena.add.graphics().setDepth(60001), t = { k: 0 }, tam = forte ? 1.25 : 1;
    const px = (a, b, cor, l = 2) => { g.fillStyle(cor, 1); g.fillRect(Math.round(a / 2) * 2, Math.round(b / 2) * 2, l, l); };
    const risco = (ang, abre, raio, gros, k, lado = 1) => { // arco com ponta fina e rastro
      const cx = x - Math.cos(ang) * raio * 0.36, cyy = y - Math.sin(ang) * raio * 0.28;
      for (let i = 0; i <= 56; i++) {
        const s = i / 56; if (s > k * 1.6 || s < k * 1.6 - 0.8) continue;
        const a = ang + lado * (-abre / 2 + s * abre), m = Math.sin(s * Math.PI) * gros;
        for (let r = 0; r <= m; r += 2) px(cx + Math.cos(a) * (raio - r), cyy + Math.sin(a) * (raio - r) * 0.8, T[r < m * 0.25 ? 4 : r < m * 0.5 ? 3 : r < m * 0.8 ? 2 : 1]);
      }
    };
    const pinta = () => {
      g.clear(); const k = t.k;
      if (modo === 'duplo') { risco(base - 0.5, 2.3, 30 * tam, 9 * tam, Math.min(1.2, k * 1.7)); if (k > 0.35) risco(base + 0.5, 2.3, 30 * tam, 9 * tam, (k - 0.35) * 1.7, -1); }
      else if (modo === 'garra') for (const d of [-9, 0, 9]) { const c = d * 1.3 * tam; for (let i = 0; i <= 26; i++) { const s = i / 26; if (s > k * 1.6 || s < k * 1.6 - 0.8) continue; const u = (s - 0.5) * 40 * tam, m = Math.sin(s * Math.PI) * 5 * tam; for (let r = -m; r <= m; r += 2) px(x + u * 0.72 + c + r * 0.7, y + u * 0.72 - c * 0.6 - r * 0.7, T[Math.abs(r) < 1 ? 4 : Math.abs(r) < m * 0.6 ? 3 : 1]); } }
      else if (modo === 'ponta') { const c = Math.min(1, k * 1.5) * 52 * tam; for (let i = -34; i < c - 34; i += 2) { const m = Math.max(0, (1 - Math.abs((i + 8) / 30)) * 6 * tam * (1.3 - k)); for (let r = -m; r <= m; r += 2) px(x + Math.cos(base) * i - Math.sin(base) * r, y + Math.sin(base) * i + Math.cos(base) * r, T[Math.abs(r) < 1 ? 4 : Math.abs(r) < m * 0.6 ? 3 : 1]); } }
      else if (modo === 'giro') for (let i = 0; i < 120; i++) { const s = i / 120; if (s > k * 1.7 || s < k * 1.7 - 0.7) continue; const a = base + s * Math.PI * 2.2, m = 13 * tam * Math.min(1, 1.2 - Math.abs(s - k * 1.7 + 0.2)); for (let r = 0; r < m; r += 2) px(x + Math.cos(a) * (42 * tam - r), y + Math.sin(a) * (24 * tam - r * 0.6), T[r < 2 ? 4 : r < 5 ? 3 : r < 9 ? 2 : 1]); }
      else risco(base, 2.8, 34 * tam, 13 * tam, k);
    };
    vai(cena, { targets: t, k: 1.15, duration: modo === 'giro' ? 280 : modo === 'duplo' ? 240 : 200, onUpdate: pinta }).then(() => g.destroy());
  }

  // ---------- áreas ----------
  // o elemento brota em cada casa, do meio para fora
  function brotar(cena, casas, origem, elem, { tam = 0.72, passo = 55 } = {}) {
    const base = 'estouro_' + ESTOURO[elem], esperas = [];
    for (const c of casas) {
      const p = cena.tela(c.x, c.y), n = (c.x + c.y * 2) % 3, d = Math.min(5, hexDist(c, origem)) * passo;
      const o = cena.add.image(p.x, p.y + 8, base + n).setOrigin(0.5, 1).setScale(tam, 0).setFlipX((c.x + c.y) % 2 === 1).setDepth(prof(c.x, c.y) + 0.7), t = { q: 0 };
      vai(cena, { targets: t, q: 5, delay: d, duration: 400, onUpdate: () => o.scene && o.setTexture(base + ((n + Math.floor(t.q)) % 3)) });
      esperas.push(vai(cena, { targets: o, scaleY: tam * (1 + n * 0.08), delay: d, duration: 110, ease: 'Back.easeOut' }).then(() => { some(cena, o, { scaleY: 0.1, alpha: 0, delay: 130, duration: 200 }); }));
    }
    return Promise.all(esperas);
  }
  // cai do céu em cada casa da área e estoura
  function chuva(cena, casas, centro, elem) {
    return Promise.all(casas.map((c, i) => {
      const p = cena.tela(c.x, c.y), o = cena.add.image(p.x - 46, p.y - 150, `fx_magia_${elem}${i % 2}`).setDepth(60001).setRotation(1.27).setAlpha(0);
      return vai(cena, { targets: o, x: p.x, y: p.y - 6, alpha: { from: 0.4, to: 1 }, delay: i * 32, duration: 170, ease: 'Quad.easeIn' })
        .then(() => { o.destroy(); lascas(cena, p.x, p.y - 6, elem, 4, 20); brotar(cena, [c], c, elem, { tam: 0.62 }); });
    }));
  }

  // nuvem baixa que cobre a área: névoa, bruma e esporos
  async function nevoa(cena, casas, centro, elem) {
    casas.forEach((c, i) => {
      const p = cena.tela(c.x, c.y), lado = i % 2 ? 1 : -1, d = hexDist(c, centro) * 60, t = { q: 0 };
      const o = cena.add.image(p.x - lado * 10, p.y - 4, 'fx_nevoa' + i % 3).setTint(TONS[elem][3]).setAlpha(0).setScale(0.7).setDepth(prof(c.x, c.y) + 0.7);
      cena.tweens.add({ targets: t, q: 6, delay: d, duration: 760, onUpdate: () => o.scene && o.setTexture('fx_nevoa' + (i + Math.floor(t.q)) % 3) });
      vai(cena, { targets: o, x: p.x, alpha: 0.85, scale: 1.25, delay: d, duration: 260 }).then(() => some(cena, o, { x: p.x + lado * 12, y: o.y - 10, alpha: 0, duration: 420 }));
    });
    await vai(cena, { targets: { t: 0 }, t: 1, duration: 340 });
  }

  // ---------- no próprio corpo ----------
  // cura; a de habilidade áurea desce como luz
  function cura(cena, s, luz = false) {
    if (!s?.scene) return;
    if (luz) pilar(cena, s);
    for (let i = 0; i < 6; i++) { const o = cena.add.image(s.x + (i - 2.5) * 9, s.y - 6 - (i % 3) * 8, luz ? 'fx_cruz_luz' : 'fx_cruz').setDepth(60001).setAlpha(0).setScale(i % 2 ? 1 : 0.7); some(cena, o, { y: o.y - 40, alpha: { from: 1, to: 0 }, delay: i * 45, duration: 420, ease: 'Sine.easeOut' }); }
    cena.contorno?.(s, luz ? TONS.luz[2] : TONS.cura[2], 380);
  }
  function pilar(cena, s) {
    const o = cena.add.image(s.x, s.y + 6, 'fx_pilar').setOrigin(0.5, 1).setDepth(s.depth - 0.02).setScale(1.7, 0);
    vai(cena, { targets: o, scaleY: 1.15, duration: 120, ease: 'Quad.easeOut' }).then(() => some(cena, o, { scaleX: 0.4, alpha: 0, delay: 170, duration: 260, ease: 'Quad.easeIn' }));
    lascas(cena, s.x, s.y, 'luz', 7, 26);
  }
  // onda no chão que mostra até onde a habilidade chega nos aliados
  function anel(cena, x, y, casas, elem) {
    const T = TONS[elem], p = cena.tela(x, y), rx = Math.abs(cena.tela(x + 1, y).x - p.x) * (casas + 0.4), ry = Math.abs(cena.tela(x, y + 2).y - p.y) / 2 * (casas + 0.4), g = cena.add.graphics().setDepth(59998), t = { k: 0 }, n = 26 + casas * 18;
    const pinta = () => { g.clear(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = t.k - (i % 3) * 0.03, l = i % 3 ? 2 : 4; if (r > 0) { g.fillStyle(T[3 - i % 3], 1 - Math.max(0, t.k - 0.6) * 2.2); g.fillRect(Math.round((p.x + Math.cos(a) * rx * r) / 2) * 2, Math.round((p.y + Math.sin(a) * ry * r) / 2) * 2, l, l); } } };
    vai(cena, { targets: t, k: 1, duration: 420, ease: 'Quad.easeOut', onUpdate: pinta }).then(() => g.destroy());
  }
  function redoma(cena, s, cor = 0x9fd3ff) {
    if (!s?.scene) return;
    // do tamanho do corpo inteiro, sem cortar a cabeça
    const k = s.visual ? 1.5 : Math.max(0.9, Math.min(3.4, s.displayHeight * s.originY / 62)), o = cena.add.image(s.x, s.y - (s.visual ? 45 : s.displayHeight * s.originY * 0.5), 'fx_redoma').setTint(cor).setDepth(60000).setScale(k * 0.5, k * 0.1).setAlpha(0.95);
    vai(cena, { targets: o, scaleX: k * 0.95, scaleY: k, duration: 150, ease: 'Back.easeOut' }).then(() => some(cena, o, { alpha: 0, scaleX: k * 1.05, scaleY: k * 1.08, delay: 130, duration: 220 }));
  }
  // escudo de pé: a mesma redoma, parada em volta do corpo enquanto o escudo durar (posição dada por quem chama: 22 acima do pé)
  function bolha(cena, s, cor = 0x9fd3ff) {
    const corpo = s.displayHeight * s.originY, k = s.visual ? 1.5 : Math.max(0.9, corpo / 62), alt = s.visual ? 45 : corpo * 0.5;
    const o = cena.add.image(0, 0, 'fx_redoma').setTint(cor).setScale(k * 0.95, k).setAlpha(0.34);
    o.setOrigin(0.5, 0.5 + (alt - 22) / o.displayHeight);
    cena.tweens.add({ targets: o, alpha: 0.56, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return o;
  }
  function impulso(cena, s, elem) {
    if (!s?.scene) return;
    const T = TONS[elem];
    for (let i = 0; i < 5; i++) { const o = cena.add.image(s.x + (i % 2 ? 14 : -14) + (i === 4 ? 14 : 0), s.y - 2, 'fx_seta').setTint(T[2 + i % 2]).setDepth(60001).setAlpha(0); some(cena, o, { y: o.y - 52, alpha: { from: 1, to: 0 }, delay: i * 55, duration: 380 }); }
    cena.contorno?.(s, T[2], 420);
  }
  function fumaca(cena, x, y) {
    // sobe do chão em rolos, cobre o corpo e se abre
    for (let i = 0; i < 7; i++) {
      const lado = i % 2 ? 1 : -1, o = cena.add.image(x + lado * (4 + i * 1.5), y + 16 - i * 10, 'fx_nevoa' + i % 3).setTint([0x5a4a78, 0x8a76b0, 0x403458][i % 3]).setDepth(60001 + i * 0.01).setScale(0.35).setAlpha(0.95).setFlipX(i % 2 === 1);
      vai(cena, { targets: o, scale: 1, x: o.x + lado * 5, delay: i * 14, duration: 130, ease: 'Quad.easeOut' }).then(() => some(cena, o, { x: o.x + lado * 16, y: o.y - 16, scale: 0.7, alpha: 0, duration: 260 }));
    }
  }
  // o monstro vencido se desfaz em pontos da cor dele
  function desfazer(cena, s, elem) {
    const T = TONS[elem], w = s.displayWidth * 0.3, h = s.displayHeight * 0.7;
    for (let i = 0; i < 12; i++) { const f = cena.add.rectangle(s.x + (Math.random() - 0.5) * 2 * w, s.y - Math.random() * h, 4, 4, T[1 + i % 4]).setDepth(60001).setAlpha(0); some(cena, f, { y: f.y - 30 - Math.random() * 26, alpha: { from: 1, to: 0 }, delay: Math.random() * 180, duration: 420 }); }
  }

  // ---------- jeito de andar dos monstros ----------
  // só levanta e inclina o desenho durante o passo; a casa em que ele está e o tempo do passo não mudam
  const JEITOS = [
    ['voa', /corvo|mariposa|falcao|coruja|grifo|draco|espirito|sombra$|espectro|borrao|monge_vazio|carpideira|ceifador_vazio|gargula|arauto/],
    ['pesado', /golem|colosso|tita|sentinela|guardiao|gigante|mamute|senhor_brasa|arconte|devorador|cavaleiro|caranguejo|chefao|leviata|grande|inquisidor|executor/],
    ['rasteja', /serpente|hidra|salamandra|escorpiao|aranha|viuva|cogumelo/],
  ];
  const jeitoDe = (tipo) => { const b = REGRAS.MONSTROS[tipo]?.baseTipo || tipo; if (b === 'sapo_devorador' || b === 'carneiro_cristal') return 'salta'; return (JEITOS.find(([, r]) => r.test(b)) || ['anda'])[0]; };
  function passo(cena, s, dur, tipo) {
    if (!s?.scene || s.visual) return;
    s.passoTw?.stop();
    s.oyBase ??= s.originY; s.sxBase ??= s.scaleX;
    const jeito = jeitoDe(tipo), n = dur > 300 ? 2 : 1, alto = Math.max(1, s.height * Math.abs(s.scaleY)), lado = s.flipX ? 1 : -1, t = { k: 0 };
    s.passoLado = -(s.passoLado || 1);
    let batidas = 0;
    const mexe = () => {
      if (!s.scene) return;
      const k = t.k, onda = Math.abs(Math.sin(Math.PI * k * n)); let sobe = 0, ang = 0;
      if (jeito === 'voa') { sobe = Math.sin(Math.PI * k) * 8; ang = lado * 6 * Math.sin(Math.PI * k); }
      else if (jeito === 'salta') { sobe = Math.sin(Math.PI * k) * 14; ang = -lado * 8 * Math.cos(Math.PI * k) * Math.sin(Math.PI * k); }
      else if (jeito === 'rasteja') s.scaleX = s.sxBase * (1 + 0.07 * Math.sin(2 * Math.PI * k * n));
      else if (jeito === 'pesado') { sobe = onda * 3; ang = 2.8 * s.passoLado * Math.sin(Math.PI * k * n); }
      else { sobe = onda * 5; ang = lado * 4 * Math.sin(2 * Math.PI * k * n); }
      s.setAngle(ang).setOrigin(s.originX, s.oyBase + sobe / alto);
      if (jeito === 'pesado' && Math.floor(k * n) > batidas && s.visible) { batidas++; for (const d of [-1, 1]) { const f = cena.add.rectangle(s.x + d * 10, s.y - 1, 4, 2, 0xb8b0a0, 0.7).setDepth(s.depth - 0.05); some(cena, f, { x: f.x + d * 9, y: f.y - 4, alpha: 0, duration: 260 }); } }
    };
    const fim = () => { if (s.scene) { s.setAngle(0).setOrigin(s.originX, s.oyBase); s.scaleX = s.sxBase; } };
    s.passoTw = cena.tweens.add({ targets: t, k: 1, duration: dur, onUpdate: mexe, onComplete: fim, onStop: fim });
  }

  // ---------- a habilidade inteira ----------
  // que tiro cada um solta
  const FORMA = { atirador: 'flecha', tecelao: 'magia', lamina: 'lamina', guardiao: 'meialua' };
  const monstroElem = (tipo) => { const m = REGRAS.MONSTROS[tipo] || {}, e = m.especial || {}; return (e.veneno || m.ataque?.veneno) && (!m.cor || m.cor === 'violeta') ? 'peste' : DA_COR[m.cor] || 'aco'; };
  // de onde sai e onde bate: peito do personagem ou meio do corpo do monstro
  const alturaDe = (s) => s.visual ? 44 : Math.max(18, Math.min(110, s.displayHeight * s.originY * 0.5));
  // resumo do que mostrar: elemento, forma do tiro e tipo de corte
  function plano(h, id, ator) {
    const elem = ator?.lado === 'jogador' || ator?.classe ? elemento(h, id, h?.cor ? null : ator?.atrib?.primaria) : monstroElem(ator?.tipo);
    const classe = ator?.classe;
    const modo = !classe ? 'garra' : h && (h.avancar || h.linha || h.teleAdj) ? 'ponta' : classe === 'lamina' ? 'duplo' : 'arco';
    return { elem, modo, forma: FORMA[classe] || 'magia', cor: TONS[elem][2] };
  }
  // tiro à distância com a cara da habilidade; termina quando chega no alvo
  async function disparar(cena, de, para, h, pl, forte = false) {
    if (h?.puxar) await corrente(cena, de, para, pl.elem);
    else if (h?.linhaToda) await feixe(cena, de, para, pl.elem);
    else await tiro(cena, de, para, { elem: pl.elem, forma: pl.forma, forte, ms: 210 });
    if (h && (h.rouboPct || h.curaSi || h.drena)) drenar(cena, para, de, h.rouboPct ? 'sangue' : 'cura');
  }
  // efeito em si mesmo ou numa casa vazia, sem segurar a luta
  function emSi(cena, s, h, pl, casa) {
    if (!h) return;
    // apoio ao grupo: a onda parte de quem usou (ou da casa) até onde alcança
    const raio = h.grupo || h.purificarGrupo || (h.estandarte && 2) || (h.fonte && 2) || (h.buff?.juramento && 3);
    if (raio) anel(cena, casa.x, casa.y, raio, h.fonte ? 'gelo' : pl.elem);
    if (h.alvo === 'casa') {
      if (h.teleporte || h.caminhoMax) return; // quem mostra é o próprio movimento
      const elem = h.invocar ? elemento(null, '', h.invocar.cor || 'anil') : pl.elem, p = cena.tela(casa.x, casa.y);
      brotar(cena, [casa], casa, elem, { tam: h.invocar ? 0.95 : 0.6 }); lascas(cena, p.x, p.y - 8, elem, 6, 24);
    } else if (h.invisivel || h.copias) fumaca(cena, s.x, s.y - 26);
    else if (!h.escudo && !h.cura && !h.curaPct) impulso(cena, s, pl.elem);
  }

  // a cura desta habilidade desce como luz?
  const deLuz = (h) => !!h && h.cor === 'aureo';

  return { TONS, texturas, deLuz, anel, elemento, monstroElem, alturaDe, lascas, plano, tiro, corrente, feixe, drenar, corte, batida, brotar, chuva, nevoa, cura, redoma, bolha, impulso, fumaca, desfazer, passo, jeitoDe, disparar, emSi };
})();
