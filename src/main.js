// COLORBOX - MMORPG
// Um personagem andando num mapa isométrico com formas simples.
// O mundo é cinza (ele perdeu as cores); só o jogador tem cor.

const TILE_W = 64;          // largura do hexágono
const TILE_H = 36;          // altura do hexágono (achatado, visto de cima em ângulo)
const LINHA_H = 27;         // distância vertical entre fileiras (3/4 da altura)
const STEP_MS = 160;        // tempo para andar uma casa

// ---------- Utilidades ----------

// Pixels da tela por pixel CSS (telas de celular e Windows com 125% passam de 1)
const DPR = () => Math.min(3, window.devicePixelRatio || 1);
// Zoom inteiro em pixels reais da tela, o mais perto do tamanho desejado (em pixels CSS)
function zoomInteiro(desejado) { return Math.max(1, Math.round(desejado * DPR())); }
const celular = () => window.innerWidth < 760;
// Zoom do mapa conforme a tela: ~6 casas na largura do celular em pé, ~12 no computador (sempre inteiro)
function zoomDoMundo() {
  const w = window.innerWidth * DPR(), h = window.innerHeight * DPR(), retrato = h > w;
  const z = Math.min(w / ((retrato ? 6 : 12) * TILE_W), h / ((retrato ? 18 : 13) * LINHA_H));
  return Math.max(1, Math.floor(z + 0.4));
}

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

// Ordem de desenho: quem está mais abaixo na tela fica na frente
function prof(x, y) { return y; }

// Pontos do hexágono com centro (cx, cy); "m" encolhe as bordas
function pontosHex(cx, cy, m = 0) {
  const w = TILE_W / 2 - m, h = TILE_H / 2 - m * 0.6, q = h / 2;
  return [[cx, cy - h], [cx + w, cy - q], [cx + w, cy + q], [cx, cy + h], [cx - w, cy + q], [cx - w, cy - q]]
    .map(([x, y]) => new Phaser.Geom.Point(x, y));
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

// ---------- Cena principal ----------

const CORES_CLASSE = {
  guardiao: { corpo: 0x3a6fb8, cinto: 0x1f3f6e },
  lamina:   { corpo: 0xb8323a, cinto: 0x7a1f25 },
  atirador: { corpo: 0x3f9a5a, cinto: 0x225a33 },
  tecelao:  { corpo: 0x8a4fb0, cinto: 0x52296b },
};

class CenaMundo extends Phaser.Scene {
  constructor() { super('mundo'); }

  preload() {
    for (const tipo of Object.keys(ARTE_MONSTROS)) this.load.image('mon_' + tipo, `arte/monstros/${tipo}.png?v=b7`);
    // cenário no estilo dos personagens (arte/cenario.js)
    // cada peça tem a versão com cor (cidades) e a cinza (o mundo desbotado)
    for (const nome of [...Object.keys(ARTE_CENARIO), 'veio_vazio']) for (const s of ['', '_cinza']) this.load.image('c_' + nome + s, `arte/cenario/${nome}${s}.png?v=b12`);
    for (const tema of ['campo', 'terra', 'bosque', 'margem', 'cripta', 'agua', 'brasa', 'lava', 'rua', 'trigo', 'calcario', 'neve', 'gelo', 'tabuas', 'musgo', 'pantano', 'ardosia']) for (let i = 0; i < 3; i++) for (const s of ['', '_cinza']) this.load.image(`c_chao_${tema}_${i}${s}`, `arte/cenario/chao_${tema}_${i}${s}.png?v=b12`);
  }

  create() {
    this.personagem = REGRAS.normalizar(this.registry.get('personagem'));
    this.rede = this.registry.get('rede');
    this.zona = ZONAS[this.personagem.zona] ? this.personagem.zona : ZONA_INICIAL;
    const zona = gerarZona(this.zona);
    this.mapa = zona.mapa;
    this.portais = zona.portais;
    this.inicioZona = zona.inicio;
    this.tema = zona.cfg.tema;
    // só as cidades das cores têm cor; o resto do mundo é desbotado
    this.sufixo = zona.cfg.cidade ? '' : '_cinza';
    this.atravessando = false;
    this.criarTexturas();
    this.desenharMapa();
    this.criarJogador();
    this.criarCursor();
    this.criarHud();
    this.configurarControles();
    this.configurarRede();
    this.criarMonstros();
    this.criarObjetos();

    this.cameras.main.startFollow(this.jogador, true, 0.12, 0.12);
    // a câmera não sai do mapa (ao chegar pela borda de uma região, não aparece o vazio)
    this.prenderCamera();
    this.cameras.main.setZoom(zoomDoMundo());
  }

  // Todas as formas são desenhadas por código (arte provisória).
  criarTexturas() {
    const g = this.add.graphics();
    const losango = (cor, borda, nome) => {
      g.clear();
      g.fillStyle(cor, 1);
      g.lineStyle(1, borda, 1);
      const pts = pontosHex(TILE_W / 2, TILE_H / 2, 0.5);
      g.fillPoints(pts, true);
      g.strokePoints(pts, true);
      g.generateTexture(nome, TILE_W, TILE_H);
    };
    losango(0x6b6b70, 0x5a5a5f, 'chao_a');
    losango(0x737378, 0x5a5a5f, 'chao_b');
    losango(0x4a4f57, 0x3f444b, 'agua');
    losango(0x5c605a, 0x4c4f4a, 'bosque_a');
    losango(0x62665f, 0x4c4f4a, 'bosque_b');
    losango(0x6c727c, 0x5a606a, 'margem_a');
    losango(0x747a84, 0x5a606a, 'margem_b');
    losango(0x3f3d46, 0x302e36, 'cripta_a');
    losango(0x45434c, 0x302e36, 'cripta_b');
    // parede da cripta: bloco de pedra com topo e duas faces
    {
      const PT = (x, y) => new Phaser.Geom.Point(x, y), H = 34;
      g.clear();
      g.fillStyle(0x2a2830, 1); g.fillPoints([PT(0, 27), PT(32, 36), PT(32, 36 + H), PT(0, 27 + H)], true);
      g.fillStyle(0x34323b, 1); g.fillPoints([PT(32, 36), PT(64, 27), PT(64, 27 + H), PT(32, 36 + H)], true);
      g.fillStyle(0x4a4854, 1); g.fillPoints(pontosHex(32, 18), true);
      g.lineStyle(1, 0x1c1a20, 1); g.strokePoints([PT(32, 0), PT(64, 9), PT(64, 27 + H), PT(32, 36 + H), PT(0, 27 + H), PT(0, 9)], true);
      g.lineStyle(1, 0x26242c, 0.8); g.lineBetween(4, 44, 28, 51); g.lineBetween(36, 52, 60, 45);
      g.generateTexture('parede', 64, 36 + H + 1);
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

    // Proporções: personagem ~44 px, pedra ~26 px, árvore ~120 a 135 px.

    // Pedra grande: rocha irregular baixa
    g.clear();
    g.fillStyle(0x000000, 0.22);
    g.fillEllipse(26, 30, 44, 12);
    g.fillStyle(0x6e6e74, 1);
    g.fillPoints([P(6, 28), P(4, 18), P(12, 8), P(26, 4), P(40, 8), P(48, 18), P(46, 28)], true);
    g.fillStyle(0x8c8c92, 1);
    g.fillPoints([P(10, 16), P(14, 9), P(26, 5), P(38, 9), P(42, 16), P(28, 19)], true);
    g.generateTexture('pedra_a', 52, 36);

    // Pedras pequenas agrupadas
    g.clear();
    g.fillStyle(0x000000, 0.22);
    g.fillEllipse(24, 26, 40, 10);
    g.fillStyle(0x6e6e74, 1);
    g.fillPoints([P(6, 25), P(6, 16), P(14, 10), P(24, 13), P(24, 25)], true);
    g.fillPoints([P(22, 26), P(24, 18), P(32, 14), P(42, 18), P(42, 26)], true);
    g.fillStyle(0x8c8c92, 1);
    g.fillPoints([P(8, 16), P(14, 11), P(22, 14), P(15, 17)], true);
    g.fillPoints([P(26, 18), P(32, 15), P(40, 18), P(33, 20)], true);
    g.generateTexture('pedra_b', 48, 32);

    // Árvore de copa redonda
    g.clear();
    g.fillStyle(0x000000, 0.22);
    g.fillEllipse(40, 118, 44, 14);
    g.fillStyle(0x4a4a4e, 1);
    g.fillRect(36, 78, 9, 40);
    g.fillStyle(0x55595a, 1);
    g.fillCircle(24, 66, 20); g.fillCircle(56, 66, 20); g.fillCircle(40, 72, 22);
    g.fillStyle(0x616566, 1);
    g.fillCircle(40, 48, 28);
    g.fillStyle(0x6e7273, 1);
    g.fillCircle(34, 34, 18); g.fillCircle(50, 42, 14);
    g.generateTexture('arvore_a', 80, 126);

    // Pinheiro alto
    g.clear();
    g.fillStyle(0x000000, 0.22);
    g.fillEllipse(32, 132, 36, 12);
    g.fillStyle(0x4a4a4e, 1);
    g.fillRect(28, 104, 8, 28);
    g.fillStyle(0x525655, 1);
    g.fillTriangle(32, 50, 2, 112, 62, 112);
    g.fillStyle(0x5d6160, 1);
    g.fillTriangle(32, 24, 8, 80, 56, 80);
    g.fillStyle(0x6a6e6d, 1);
    g.fillTriangle(32, 2, 14, 50, 50, 50);
    g.generateTexture('arvore_b', 64, 140);

    // Tufo de grama (só decoração, não bloqueia)
    g.clear();
    g.fillStyle(0x7e7e83, 1);
    g.fillTriangle(2, 10, 4, 0, 7, 10);
    g.fillTriangle(6, 10, 9, 1, 11, 10);
    g.fillTriangle(10, 10, 13, 3, 15, 10);
    g.generateTexture('grama', 16, 10);

    // Desbotado: criatura cinza e translúcida, sem cor como o mundo
    g.clear();
    g.fillStyle(0x000000, 0.25);
    g.fillEllipse(18, 34, 26, 8);
    g.fillStyle(0xbdbdc4, 0.85);
    g.fillEllipse(18, 22, 28, 24);
    g.fillTriangle(4, 24, 10, 34, 14, 24);
    g.fillTriangle(22, 24, 26, 34, 32, 24);
    g.fillStyle(0x2a2a2e, 1);
    g.fillCircle(12, 19, 3); g.fillCircle(24, 19, 3);
    g.generateTexture('desbotado', 36, 38);

    // Borrão: mancha escura e alongada que cospe à distância
    g.clear();
    g.fillStyle(0x000000, 0.25);
    g.fillEllipse(18, 40, 24, 8);
    g.fillStyle(0x6a6a72, 0.9);
    g.fillEllipse(18, 26, 22, 28);
    g.fillCircle(18, 12, 9);
    g.fillStyle(0xe8e8ee, 1);
    g.fillCircle(14, 11, 2.5); g.fillCircle(22, 11, 2.5);
    g.fillStyle(0x2a2a2e, 1);
    g.fillEllipse(18, 19, 8, 4);
    g.generateTexture('borrao', 36, 44);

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

    // Jogadores: sombra + corpo + cabeça, uma cor por classe.
    // São as únicas coisas coloridas do mundo.
    for (const [classe, cores] of Object.entries(CORES_CLASSE)) {
      g.clear();
      g.fillStyle(0x000000, 0.28);
      g.fillEllipse(16, 40, 22, 8);
      g.fillStyle(cores.corpo, 1);
      g.fillRoundedRect(7, 14, 18, 24, 6);
      g.fillStyle(0xe8c9a0, 1);
      g.fillCircle(16, 9, 7.5);
      g.fillStyle(cores.cinto, 1);
      g.fillRect(7, 27, 18, 3);
      g.generateTexture('jogador_' + classe, 32, 44);
    }

    // Marcadores
    g.clear();
    g.lineStyle(2, 0xffffff, 0.9);
    g.strokePoints(pontosHex(TILE_W / 2, TILE_H / 2, 1.5), true, true);
    g.generateTexture('cursor', TILE_W, TILE_H);

    g.clear();
    g.fillStyle(0xffffff, 0.8);
    g.fillEllipse(8, 4, 14, 7);
    g.generateTexture('passo', 16, 8);

    g.destroy();
  }

  desenharMapa() {
    const rnd = mulberry32(777);
    this.arvores = [];
    // O chão inteiro vira UMA imagem (em vez de ~3.000 peças): muito mais leve.
    const minX = -TILE_W / 2, minY = -TILE_H / 2;
    const chao = this.add.renderTexture(minX, minY, MAP_SIZE * TILE_W + TILE_W / 2, (MAP_SIZE - 1) * LINHA_H + TILE_H)
      .setOrigin(0, 0).setDepth(-10000);
    // fundo na cor do chão, para não sobrar fresta entre os hexágonos
    chao.fill({ campo: 0x6f7468, bosque: 0x60655c, margem: 0x83827a, cripta: 0x4a4752, brasa: 0x3d3532, sol: 0xb49a52, mar: 0xd8dfe6, vesp: 0x3e3a48 }[this.tema] || 0x6f7468);
    // peças de cada cidade (o resto do mundo usa as normais)
    const ARTE_TEMA = {
      brasa: { chao: 'brasa', agua: 'lava', rua: 'rua', pedra: ['rocha_brasa'], arvore: ['arvore_queimada'], casa: ['casa_a', 'casa_b'], tufo: null },
      sol: { chao: 'trigo', agua: 'agua', rua: 'calcario', pedra: ['pedra_sol'], arvore: ['arvore_ouro'], casa: ['casa_sol_a', 'casa_sol_b'], tufo: 'trigo', templo: 'templo' },
      vesp: { chao: 'musgo', agua: 'pantano', rua: 'ardosia', pedra: ['pedra_ametista'], arvore: ['cogumelo'], casa: ['casa_vesp_a', 'casa_vesp_b'], tufo: 'cogumelinhos', templo: 'torre_vesp' },
      mar: { chao: 'neve', agua: 'gelo', rua: 'tabuas', pedra: ['pedra_gelo'], arvore: ['pinho_neve'], casa: ['casa_mar_a', 'casa_mar_b'], tufo: null, templo: 'farol' },
    }[this.tema];
    const templo = ARTE_TEMA && ARTE_TEMA.templo ? temploDaCidade(Math.floor(MAP_SIZE / 2)) : null;
    const centroMapa = Math.floor(MAP_SIZE / 2);
    const rua = (x, y) => ruaDaCidade(x, y, centroMapa) && Math.hypot(x - centroMapa, y - centroMapa) < 12.4;
    chao.beginDraw();
    // manchas de terra no campo e na margem (ruído grosso, sempre igual)
    const terra = (x, y) => { const h = Math.sin(Math.floor(x / 3) * 12.9898 + Math.floor(y / 3) * 78.233) * 43758.5453; return h - Math.floor(h) < 0.13; };
    const gramas = [];
    for (let y = 0; y < MAP_SIZE; y++) {
      for (let x = 0; x < MAP_SIZE; x++) {
        const tipo = this.mapa[y][x];
        const p = isoParaTela(x, y);
        const variante = (x * 7 + y * 13) % 3;
        let tema = tipo === T.AGUA ? 'agua' : (this.tema !== 'cripta' && this.tema !== 'bosque' && terra(x, y)) ? 'terra' : this.tema;
        if (ARTE_TEMA) tema = tipo === T.AGUA ? ARTE_TEMA.agua : rua(x, y) ? ARTE_TEMA.rua : ARTE_TEMA.chao;
        const textura = `c_chao_${tema}_${variante}${this.sufixo}`;
        chao.batchDraw(textura, p.x - TILE_W / 2 - minX, p.y - TILE_H / 2 - minY);
        const sorte = rnd();
        if (tipo === T.PEDRA && this.tema === 'cripta') {
          this.add.image(p.x, p.y + TILE_H / 2 + 34, 'parede').setOrigin(0.5, 1).setDepth(prof(x, y));
        } else if (tipo === T.SAIDA) {
          const portal = this.portais.find((o) => o.x === x && o.y === y);
          const meio = !portal || this.portais.filter((o) => o.para === portal.para).length < 2 || this.portais.filter((o) => o.para === portal.para)[1] === portal;
          if (meio) {
            const img = this.add.image(p.x, p.y + 8, 'portal').setOrigin(0.5, 1).setDepth(prof(x, y) + 0.2);
            this.tweens.add({ targets: img, alpha: 0.75, duration: 900, yoyo: true, repeat: -1 });
            this.add.text(p.x, p.y - 56, '→ ' + (ZONAS[portal.para] || {}).nome, {
              fontFamily: 'Cinzel, Georgia, serif', fontSize: '12px', color: '#f2dc96', stroke: '#111114', strokeThickness: 3,
            }).setOrigin(0.5, 1).setDepth(49000).setResolution(2);
          }
        } else if (tipo === T.CASA) {
          if (templo && y === templo.y && Math.abs(x - templo.x) === 1) continue; // o templo ocupa as 3 casas
          const lista = ARTE_TEMA ? ARTE_TEMA.casa : ['casa_a', 'casa_b'];
          const n = templo && x === templo.x && y === templo.y ? ARTE_TEMA.templo : lista[sorte < 0.55 ? 0 : 1], o = ARTE_CENARIO[n];
          const casa = this.add.image(p.x, p.y + 6, 'c_' + n + this.sufixo).setOrigin(o.ox, o.oy).setDepth(prof(x, y)).setFlipX(sorte < 0.3);
          this.arvores.push(casa);
        } else if (tipo === T.PEDRA) {
          const n = ARTE_TEMA ? ARTE_TEMA.pedra[0] : sorte < 0.5 ? 'pedra_a' : 'pedra_b', o = ARTE_CENARIO[n];
          this.add.image(p.x, p.y + 4, 'c_' + n + this.sufixo).setOrigin(o.ox, o.oy).setDepth(prof(x, y)).setFlipX(sorte < 0.25);
        } else if (tipo === T.ARVORE) {
          const n = ARTE_TEMA ? ARTE_TEMA.arvore[0] : sorte < 0.55 ? 'arvore_a' : 'arvore_b', o = ARTE_CENARIO[n];
          const arv = this.add.image(p.x + Math.round((rnd() - 0.5) * 8), p.y + 4, 'c_' + n + this.sufixo)
            .setOrigin(o.ox, o.oy).setDepth(prof(x, y)).setFlipX(rnd() < 0.5);
          this.arvores.push(arv);
        } else if (tipo === T.CHAO && sorte < (this.tema === 'sol' ? 0.3 : 0.12) && this.tema !== 'cripta' && !(ARTE_TEMA && !ARTE_TEMA.tufo) && !(ARTE_TEMA && rua(x, y))) {
          gramas.push([p.x + (rnd() - 0.5) * 30, p.y + (rnd() - 0.5) * 12]);
        }
      }
    }
    // Grama por cima do chão, na mesma imagem
    const tufo = (ARTE_TEMA && ARTE_TEMA.tufo) || 'grama', og = ARTE_CENARIO[tufo];
    for (const [gx, gy] of gramas) chao.batchDraw('c_' + tufo + this.sufixo, Math.round(gx - og.w * og.ox - minX), Math.round(gy - og.h * og.oy - minY));
    chao.endDraw();
  }

  // Árvores na frente do personagem ficam transparentes para ele não sumir.
  update() {
    if (!this.jogador) return;
    this.andarPeloTeclado();
    // Nomes acompanham os personagens
    this.meuNome.setPosition(this.jogador.x, this.jogador.y - 94);
    for (const o of this.outros.values()) o.nome.setPosition(o.sprite.x, o.sprite.y - 94);

    const jx = this.jogador.x, jy = this.jogador.y, jd = this.jogador.depth;
    for (const a of this.arvores) {
      const dy = a.y - jy;
      const naFrente = a.depth > jd && dy > 0 && dy < 130 && Math.abs(a.x - jx) < 40;
      const alvo = naFrente ? 0.4 : 1;
      if (a.alpha !== alvo) a.setAlpha(Phaser.Math.Linear(a.alpha, alvo, 0.25));
      if (Math.abs(a.alpha - alvo) < 0.02) a.setAlpha(alvo);
    }
  }

  // Casa livre mais próxima (caso a posição salva tenha ficado bloqueada)
  casaLivre(x, y) {
    const c = this.inicioZona || { x: Math.floor(MAP_SIZE / 2), y: Math.floor(MAP_SIZE / 2) };
    if (!dentroDoMapa(x, y) || BLOQUEIA.has(this.mapa[y][x]) || this.mapa[y][x] === T.SAIDA) return { x: c.x, y: c.y };
    return { x, y };
  }

  prenderCamera() {
    const cam = this.cameras.main;
    cam.setBounds(-TILE_W / 2, -TILE_H / 2 - 110, MAP_SIZE * TILE_W + TILE_W / 2, (MAP_SIZE - 1) * LINHA_H + TILE_H + 110);
    cam.setBackgroundColor({ campo: 0x6f7468, bosque: 0x60655c, margem: 0x83827a, cripta: 0x2a2830, brasa: 0x3d3532, sol: 0xb49a52, mar: 0xd8dfe6, vesp: 0x3e3a48 }[this.tema] || 0x1c1c1f);
  }

  // passa para a região vizinha (ou entra/sai da dungeon)
  atravessar(portal) {
    if (this.atravessando) return;
    this.atravessando = true;
    this.fila = [];
    this.marcasCaminho?.clear(true, true);
    const p = { ...this.personagem, zona: portal.para, x: portal.chega.x, y: portal.chega.y };
    this.registry.set('personagem', p);
    this.rede?.mudarZona(portal.para, portal.chega.x, portal.chega.y);
    this.cameras.main.fadeOut(260, 10, 8, 12);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart());
  }

  criarRotulo(texto, eu) {
    return this.add.text(0, 0, texto, {
      fontFamily: 'system-ui, sans-serif', fontSize: '12px',
      color: eu ? '#ffffff' : '#e0e0e0', stroke: '#111114', strokeThickness: 3,
    }).setOrigin(0.5, 1).setDepth(50000).setResolution(2);
  }

  criarJogador() {
    this.pos = this.casaLivre(this.personagem.x, this.personagem.y);
    const p = isoParaTela(this.pos.x, this.pos.y);
    this.jogador = VISUAL.criar(this, p.x, p.y + 6, this.personagem.classe, VISUAL.corPrincipal(this.personagem), 'S', this.personagem.aparencia || null);
    this.jogador.setDepth(prof(this.pos.x, this.pos.y) + 0.5);
    this.meuNome = this.criarRotulo(`${this.personagem.nome} · Nv ${this.personagem.nivel}`, true);
    this.andando = false;
    this.fila = [];
    this.outros = new Map(); // id → { sprite, nome, pos, fila, andando }
  }

  // ---------- Monstros no mundo ----------
  // Por enquanto cada jogador vê os próprios monstros. Na versão com servidor eles serão compartilhados.

  criarMonstros() {
    // A lista vem de mapa.js: o servidor conhece o mesmo número de cada monstro
    this.monstros = listaMonstros(this.mapa, this.zona).map((m, i) => ({ ...this.novoMonstro(m.x, m.y, m.tipo), indice: i }));
    // Passeiam devagar perto de casa
    this.time.addEvent({ delay: 1400, loop: true, callback: () => this.passearMonstros() });
  }

  novoMonstro(x, y, tipo) {
    const p = isoParaTela(x, y);
    const grande = tipo === 'grande' || tipo === 'arauto';
    const sprite = this.add.image(p.x, p.y + 4, TEXTURA_MONSTRO[tipo]).setOrigin(origemMonstro(tipo).ox, origemMonstro(tipo).oy).setDepth(prof(x, y) + 0.3)
      .setFlipX(Math.random() < 0.5);
    const escala = sprite.scaleY;
    this.tweens.add({ targets: sprite, scaleY: escala * 0.94, duration: 700, yoyo: true, repeat: -1, delay: Math.random() * 700 });
    const info = REGRAS.MONSTROS[tipo];
    const rotulo = this.add.text(p.x, p.y - alturaMonstro(tipo) - 4, info.chefe ? `${info.nome} · Nv ${info.nivel}` : `Nv ${info.nivel}`, {
      fontFamily: 'system-ui, sans-serif', fontSize: '11px', color: info.nivel > this.personagem.nivel + 1 ? '#ff9a9a' : '#d0d0d6',
      stroke: '#111114', strokeThickness: 3,
    }).setOrigin(0.5, 1).setDepth(49000).setResolution(2);
    return { casa: { x, y }, pos: { x, y }, sprite, rotulo, tipo, vivo: true };
  }

  // Monstro bem acima do seu nível fica com o número em vermelho
  atualizarRotulosMonstros() {
    for (const m of this.monstros) {
      m.rotulo.setColor(REGRAS.MONSTROS[m.tipo].nivel > this.personagem.nivel + 1 ? '#ff9a9a' : '#d0d0d6');
    }
  }

  passearMonstros() {
    if (this.emCombate) return;
    for (const m of this.monstros) {
      if (!m.vivo || Math.random() < 0.6 || m === this.alvoCombate) continue;
      const n = hexVizinhos(m.pos)[Math.floor(Math.random() * 6)];
      if (!dentroDoMapa(n.x, n.y) || BLOQUEIA.has(this.mapa[n.y][n.x])) continue;
      if (hexDist(n, m.casa) > 3) continue;
      if (n.x === this.pos.x && n.y === this.pos.y) continue;
      m.pos = n;
      const p = isoParaTela(n.x, n.y);
      m.sprite.setDepth(prof(n.x, n.y) + 0.3);
      this.tweens.add({ targets: m.sprite, x: p.x, y: p.y + 4, duration: 500 });
      this.tweens.add({ targets: m.rotulo, x: p.x, y: p.y - alturaMonstro(m.tipo) - 4, duration: 500 });
    }
  }

  monstroEm(x, y) {
    return this.monstros.find((m) => m.vivo && m.pos.x === x && m.pos.y === y);
  }

  // Clicou num monstro: anda até o lado dele e a luta começa.
  atacarMonstro(m) {
    this.alvoCombate = m;
    if (hexDist(m.pos, this.pos) === 1 && !this.andando) {
      this.iniciarCombate(m);
      return;
    }
    const vizinhos = hexVizinhos(m.pos)
      .filter((v) => dentroDoMapa(v.x, v.y) && !BLOQUEIA.has(this.mapa[v.y][v.x]))
      .map((v) => ({ v, cam: acharCaminho(this.mapa, this.pos, v) }))
      .filter((o) => o.cam)
      .sort((a, b) => a.cam.length - b.cam.length);
    if (!vizinhos.length) { this.alvoCombate = null; this.mostrarAviso('Não dá para chegar nele.'); return; }
    this.irPara(vizinhos[0].v, true);
  }

  // A luta só começa depois que o servidor sorteia a semente (assim ele consegue refazê-la depois).
  async iniciarCombate(m) {
    if (this.emCombate || this.iniciandoCombate) return;
    this.iniciandoCombate = true;
    this.alvoCombate = null;
    this.marcasCaminho.clear(true, true);
    const centro = { x: Math.round((m.pos.x + this.pos.x) / 2), y: Math.round((m.pos.y + this.pos.y) / 2) };
    const r = await SERVIDOR.acao(this, 'iniciarCombate', { monstro: m.indice, centro, zona: this.zona });
    this.iniciandoCombate = false;
    if (r.erro) { this.mostrarAviso(r.erro); return; }
    this.emCombate = true;
    document.getElementById('painel-personagem')?.remove();
    document.getElementById('painel-ferraria')?.remove();
    document.getElementById('painel-loja')?.remove();
    this.scene.sleep('hud');
    // a luta acontece aqui mesmo: some o boneco e o monstro do mapa (a luta desenha os seus)
    HUD.fecharMapa();
    this.zoomMundo = this.cameras.main.zoom;
    this.cameras.main.stopFollow();
    this.cameras.main.removeBounds();
    for (const o of [this.jogador, this.meuNome, m.sprite, m.rotulo]) o.setVisible(false);
    this.scene.pause();
    this.scene.launch('combate', {
      mapa: this.mapa,
      centro: r.resposta.centro,
      semente: r.resposta.semente,
      personagem: this.personagem,
      tipo: m.tipo,
      aoTerminar: (resultado) => this.terminarCombate(m, resultado),
    });
  }

  // O navegador manda as jogadas; o servidor refaz a luta e decide XP e itens.
  async terminarCombate(m, resultado) {
    this.scene.stop('combate');
    this.scene.resume();
    this.scene.wake('hud');
    this.emCombate = false;
    for (const o of [this.jogador, this.meuNome, m.sprite, m.rotulo]) o.setVisible(true);
    this.cameras.main.setZoom(this.zoomMundo || this.cameras.main.zoom);
    this.cameras.main.startFollow(this.jogador, true, 0.12, 0.12);
    this.prenderCamera();
    const r = await SERVIDOR.acao(this, 'finalizarCombate', { jogadas: resultado.jogadas });
    if (r.erro) { this.mostrarAviso('Erro ao registrar a luta: ' + r.erro); return; }
    const res = r.resposta;
    if (res.fim === 'vitoria') {
      m.vivo = false;
      m.sprite.setVisible(false);
      m.rotulo.setVisible(false);
      this.salvarProgresso();
      this.meuNome.setText(`${this.personagem.nome} · Nv ${this.personagem.nivel}`);
      this.atualizarRotulosMonstros();
      this.atualizarHud();
      const itens = Object.entries(res.drops || {}).map(([mat, q]) => `${q}x ${REGRAS.MATERIAIS[mat].nome}`).join(', ');
      this.mostrarAviso((res.subiu
        ? `Vitória! +${res.xp} XP. Subiu para o nível ${this.personagem.nivel}! Abra o personagem (P) e distribua os pontos.`
        : `Vitória! +${res.xp} XP`) + (res.moedas ? ` · +${res.moedas} moedas` : '') + (itens ? ` · ${itens}` : ''));
      if (res.subiu) this.cameras.main.flash(400, 255, 230, 160);
      // Renasce em casa depois do tempo de recarga
      this.time.delayedCall(ACOES.RECARGA_MONSTRO_MS, () => {
        const p = isoParaTela(m.casa.x, m.casa.y);
        m.pos = { ...m.casa };
        m.sprite.setPosition(p.x, p.y + 4).setDepth(prof(m.casa.x, m.casa.y) + 0.3).setVisible(true);
        m.rotulo.setPosition(p.x, p.y - alturaMonstro(m.tipo) - 4).setVisible(true);
        m.vivo = true;
      });
    } else {
      if (resultado.fim === 'vitoria') this.mostrarAviso('O servidor não confirmou a vitória.');
      // Derrota: volta ao começo da região, sem perder nada
      const c = this.inicioZona;
      this.pos = { x: c.x, y: c.y };
      const p = isoParaTela(c.x, c.y);
      this.jogador.setPosition(p.x, p.y + 6).setDepth(prof(c.x, c.y) + 0.5);
      this.atualizarHud();
      this.rede?.parou(c.x, c.y);
      if (resultado.fim !== 'vitoria') this.mostrarAviso('Você foi derrotado e voltou ao começo da região.');
    }
  }

  // O progresso agora é gravado pelo servidor. Aqui só avisamos os outros jogadores do nível.
  salvarProgresso() {
    this.rede?.atualizarNivel(this.personagem.nivel);
    // a cor principal muda o visual do personagem (para mim e para os outros)
    const cor = VISUAL.corPrincipal(this.personagem);
    VISUAL.trocarCor(this, this.jogador, cor);
    this.rede?.atualizarCor?.(cor);
    window.dispatchEvent(new CustomEvent('personagem-mudou', { detail: this.personagem }));
  }

  // ---------- Outros jogadores ----------

  configurarRede() {
    const aoAviso = (e) => this.mostrarAviso(e.detail);
    window.addEventListener('aviso-jogo', aoAviso);
    this.events.once('shutdown', () => window.removeEventListener('aviso-jogo', aoAviso));
    if (!this.rede) return;
    this.rede.on('entrou', (id, d) => this.adicionarOutro(id, d));
    this.rede.on('saiu', (id) => this.removerOutro(id));
    this.rede.on('passo', (id, x, y, zona) => { if (zona === this.zona) this.passoDoOutro(id, x, y); });
    this.rede.on('chat', (msg) => HUD.chat(msg));
    this.rede.on('atualizou', (id, d) => {
      if ((d.zona || ZONA_INICIAL) !== this.zona) { this.removerOutro(id); return; }
      if (!this.outros.has(id)) { this.adicionarOutro(id, d); return; }
      const o = this.outros.get(id);
      // Corrige a posição quando ele para, se algum passo se perdeu
      if (o && !o.andando && o.fila.length === 0 && (o.pos.x !== d.x || o.pos.y !== d.y)) this.passoDoOutro(id, d.x, d.y);
      if (o && d.cor && o.sprite.visual && o.sprite.visual.cor !== d.cor) VISUAL.trocarCor(this, o.sprite, d.cor);
    });
    this.rede.parou(this.pos.x, this.pos.y);
  }

  adicionarOutro(id, d) {
    if (this.outros.has(id) || (d.zona || ZONA_INICIAL) !== this.zona) return;
    const pos = this.casaLivre(d.x, d.y);
    const p = isoParaTela(pos.x, pos.y);
    const classe = CORES_CLASSE[d.classe] ? d.classe : 'lamina';
    const sprite = VISUAL.criar(this, p.x, p.y + 6, classe, d.cor || 'neutro', 'S', d.aparencia || null).setDepth(prof(pos.x, pos.y) + 0.4);
    const nome = this.criarRotulo((d.nome || '?') + (d.nivel ? ' · Nv ' + d.nivel : ''), false);
    this.outros.set(id, { sprite, nome, pos, fila: [], andando: false });
    this.atualizarOnline();
  }

  removerOutro(id) {
    const o = this.outros.get(id);
    if (!o) return;
    o.sprite.destroy();
    o.nome.destroy();
    this.outros.delete(id);
    this.atualizarOnline();
  }

  passoDoOutro(id, x, y) {
    const o = this.outros.get(id);
    if (!o) return;
    o.fila.push({ x, y });
    if (!o.andando) this.andarOutro(o);
  }

  andarOutro(o) {
    const prox = o.fila.shift();
    if (!prox) { o.andando = false; VISUAL.parar(o.sprite); return; }
    o.andando = true;
    const atual = isoParaTela(o.pos.x, o.pos.y);
    const destino = isoParaTela(prox.x, prox.y);
    const longe = hexDist(prox, o.pos) > 1;
    VISUAL.andar(o.sprite, destino.x - atual.x, destino.y - atual.y);
    o.pos = prox;
    o.sprite.setDepth(prof(prox.x, prox.y) + 0.4);
    // Se acumulou passos (aba em segundo plano, rede lenta), anda mais rápido para alcançar
    const dur = longe ? 0 : STEP_MS / Math.min(3, 1 + o.fila.length * 0.5);
    this.tweens.add({ targets: o.sprite, x: destino.x, y: destino.y + 6, duration: dur, onComplete: () => this.andarOutro(o) });
  }

  atualizarOnline() {
    this.game.events.emit('hud:online', this.outros.size + 1);
  }

  criarCursor() {
    this.cursor = this.add.image(0, 0, 'cursor').setDepth(-9000).setVisible(false);
    this.marcasCaminho = this.add.group();
  }

  // O texto fica numa cena separada, para não sofrer com o zoom da câmera.
  criarHud() {
    this.scene.launch('hud');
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
    // Mouse e toque
    this.input.on('pointermove', (ptr) => {
      const t = telaParaIso(ptr.worldX, ptr.worldY);
      if (!dentroDoMapa(t.x, t.y)) { this.cursor.setVisible(false); return; }
      const p = isoParaTela(t.x, t.y);
      const bloqueado = BLOQUEIA.has(this.mapa[t.y][t.x]);
      this.cursor.setPosition(p.x, p.y).setVisible(true).setTint(bloqueado ? 0xff6666 : 0xffffff);
    });

    this.input.on('pointerup', (ptr) => {
      // Ignora se foi um arraste longo
      if (Phaser.Math.Distance.Between(ptr.downX, ptr.downY, ptr.upX, ptr.upY) > 14 * DPR()) return;
      const alvo = telaParaIso(ptr.worldX, ptr.worldY);
      const objeto = this.objetoEm(alvo.x, alvo.y);
      if (objeto) { this.alvoCombate = null; this.interagir(objeto); return; }
      this.alvoInteracao = null;
      const monstro = this.monstroEm(alvo.x, alvo.y);
      if (monstro) this.atacarMonstro(monstro);
      else { this.alvoCombate = null; this.irPara(alvo); }
    });

    // Zoom com a rodinha
    this.input.on('wheel', (_p, _o, _dx, dy) => {
      const cam = this.cameras.main;
      const passo = dy > 0 ? -1 : 1;
      cam.setZoom(Phaser.Math.Clamp(Math.round(cam.zoom) + passo, 1, Math.max(3, zoomDoMundo() + 2)));
      this.zoomManual = true;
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
      if (e.key === 'Enter') { document.getElementById('hud-chat')?.classList.add('aberto'); document.getElementById('hud-chat-texto')?.focus(); return; }
      const k = e.key.toLowerCase();
      if (DIRECOES[k]) { this.teclas.add(k); this.alvoCombate = null; this.alvoInteracao = null; }
      else if (k === 'p') alternarPainelPersonagem(this);
      else if (k === 'm') HUD.alternarMapa();
      else if (k === 'escape') HUD.fecharMapa();
    });
    this.input.keyboard.on('keyup', (e) => this.teclas.delete(e.key.toLowerCase()));
    this.game.events.on('blur', () => this.teclas.clear());
    this.direcaoTeclado = () => {
      let dx = 0, dy = 0;
      for (const k of this.teclas) { dx += DIRECOES[k][0]; dy += DIRECOES[k][1]; }
      return { dx: Math.sign(dx), dy: Math.sign(dy) };
    };
  }

  // Chamado a cada quadro: se há tecla segurada e o boneco está parado, dá mais um passo.
  andarPeloTeclado() {
    if (this.pararPendente && !this.andando && !this.teclas?.size) {
      this.pararPendente = false;
      VISUAL.parar(this.jogador);
      this.rede?.parou(this.pos.x, this.pos.y);
    }
    if (!this.teclas || !this.teclas.size || this.andando || this.emCombate) return;
    const { dx, dy } = this.direcaoTeclado();
    if (!dx && !dy) return;
    // só cima/baixo: zigue-zague pela mesma coluna; senão, o vizinho mais alinhado na tela
    let alvo;
    if (!dx) alvo = { x: this.pos.x, y: this.pos.y + dy };
    else {
      const o = isoParaTela(this.pos.x, this.pos.y);
      alvo = hexVizinhos(this.pos).map((v) => { const p = isoParaTela(v.x, v.y); return { v, s: (p.x - o.x) / TILE_W * dx + (p.y - o.y) / LINHA_H * dy * 0.9 }; })
        .sort((a, b) => b.s - a.s)[0].v;
    }
    if (!dentroDoMapa(alvo.x, alvo.y) || BLOQUEIA.has(this.mapa[alvo.y][alvo.x])) return;
    this.fila = [alvo];
    this.darPasso();
  }

  irPara(alvo) {
    if (alvo.x === this.pos.x && alvo.y === this.pos.y) return;
    if (!dentroDoMapa(alvo.x, alvo.y)) return;
    if (BLOQUEIA.has(this.mapa[alvo.y][alvo.x])) { this.mostrarAviso('Não dá para andar aí.'); return; }
    if (this.andando) { this.proximoAlvo = alvo; return; } // troca o destino no meio do caminho
    const caminho = acharCaminho(this.mapa, this.pos, alvo);
    if (!caminho) { this.mostrarAviso('Sem caminho até lá.'); return; }
    this.mostrarCaminho(caminho);
    this.fila = caminho;
    this.darPasso();
  }

  mostrarCaminho(caminho) {
    this.marcasCaminho.clear(true, true);
    caminho.forEach((c) => {
      const p = isoParaTela(c.x, c.y);
      this.marcasCaminho.add(this.add.image(p.x, p.y, 'passo').setDepth(-9500).setAlpha(0.6));
    });
  }

  darPasso() {
    const portal = this.portais && this.portais.find((o) => o.x === this.pos.x && o.y === this.pos.y);
    if (portal) { this.atravessar(portal); return; }
    if (this.proximoAlvo) {
      const novo = this.proximoAlvo;
      this.proximoAlvo = null;
      const caminho = acharCaminho(this.mapa, this.pos, novo);
      if (caminho) { this.fila = caminho; this.mostrarCaminho(caminho); }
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
      if (m && m.vivo && hexDist(m.pos, this.pos) === 1) this.iniciarCombate(m);
      else if (m) this.atacarMonstro(m); // ele se mexeu: tenta de novo
      else if (this.alvoInteracao) this.chegouInteracao();
      return;
    }
    this.andando = true;
    this.rede?.enviarPasso(prox.x, prox.y);
    // Vira o personagem para o lado em que anda
    const telaAtual = isoParaTela(this.pos.x, this.pos.y);
    const telaProx = isoParaTela(prox.x, prox.y);
    VISUAL.andar(this.jogador, telaProx.x - telaAtual.x, telaProx.y - telaAtual.y);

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
      onComplete: () => this.darPasso(),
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
    if (cena) alternarPainelPersonagem(cena);
  };
  window.jogo = new Phaser.Game({
    // ?canvas no endereço força o desenho sem WebGL (útil em navegadores com placa de vídeo fraca)
    type: location.search.includes('canvas') ? Phaser.CANVAS : Phaser.AUTO,
    parent: 'jogo',
    backgroundColor: '#1c1c1f',
    pixelArt: true,
    // desenha na resolução real da tela (ver ajustarTela), para os pixels ficarem iguais
    scale: { mode: Phaser.Scale.NONE, width: Math.round(window.innerWidth * DPR()), height: Math.round(window.innerHeight * DPR()) },
    scene: [CenaMundo, CenaHud, CenaCombate],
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
    // girou a tela ou mudou o tamanho: o mapa volta ao zoom certo (se o jogador não escolheu outro)
    const m = window.jogo.scene.getScene('mundo');
    if (m && m.cameras && m.cameras.main && !m.zoomManual && !m.emCombate) m.cameras.main.setZoom(zoomDoMundo());
  };
  window.jogo.events.once('ready', ajustarTela);
  window.addEventListener('resize', ajustarTela);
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
    iniciarJogo({ nome: 'Teste', classe, x: 28, y: 28, nivel, xp: 0, pontos_livres: 0, matizes }, null);
  });
}
