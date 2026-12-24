/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE — Neve e luzinhas de Natal por cima do mapa e das lutas. Liga e desliga sozinha pela data (REGRAS.NATAL).
// É só enfeite: uma cena própria, com poucos quadradinhos na mesma placa de vídeo do jogo, sem toque e sem falar com o servidor.
class CenaNatal extends Phaser.Scene {
  constructor() { super('natal'); }

  create() {
    const textura = (nome, linhas, cor) => {
      if (this.textures.exists(nome)) return;
      const t = this.textures.createCanvas(nome, linhas[0].length, linhas.length), c = t.getContext();
      c.fillStyle = cor;
      linhas.forEach((l, y) => [...l].forEach((p, x) => { if (p === '#') c.fillRect(x, y, 1, 1); }));
      t.refresh();
    };
    textura('floco1', ['##', '##'], '#ffffff');
    textura('floco2', ['.#.', '###', '.#.'], '#ffffff');
    textura('floco3', ['#..#..#', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '#..#..#'], '#ffffff');
    textura('luzNatal', ['.#.', '###', '.#.'], '#ffffff');
    this.scale.on('resize', this.espalhar, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.espalhar, this));
    this.espalhar();
  }

  espalhar() {
    const d = DPR(), w = this.scale.width, h = this.scale.height;
    for (const p of this.pontos || []) p.o.destroy();
    this.pontos = [];
    this.vista = null;
    const n = Math.min(90, Math.round((w * h) / (d * d) / 6000)), sorte = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < n; i++) {
      const perto = i % 9 === 0 ? 3 : i % 3 === 0 ? 2 : 1; // poucos flocos grandes, muitos pequenos ao fundo
      const o = this.add.image(sorte(0, w), sorte(0, h), 'floco' + perto).setScale(perto === 3 ? 2 * d : perto === 2 ? 2 * d : 1.5 * d).setAlpha([0, 0.5, 0.7, 0.75][perto]);
      if (perto === 1) o.setTint(0xcfe4ff);
      this.pontos.push({ o, vy: sorte(16, 26) * (0.7 + perto * 0.35) * d, vx: sorte(-7, 3) * d, fase: sorte(0, 6.28), prof: perto * 0.3, floco: true });
    }
    const cores = [0xffd166, 0xff5c5c, 0x6fe08a, 0xffd166];
    for (let i = 0; i < Math.max(5, Math.round(n / 6)); i++) {
      const o = this.add.image(sorte(0, w), sorte(0, h), 'luzNatal').setScale(2 * d).setTint(cores[i % 4]).setAlpha(0);
      this.pontos.push({ o, vy: sorte(-9, -3) * d, vx: sorte(-4, 4) * d, fase: sorte(0, 6.28), prof: 0.8, floco: false });
    }
  }

  update(tempo, dt) {
    if (tempo > (this.proximaConta || 0)) {
      this.proximaConta = tempo + 1000;
      if (!REGRAS.ehNatal()) { this.scene.stop(); return; }
      this.coberto = !!ZONAS[this.scene.get('mundo')?.zona]?.dungeon; // debaixo da terra não neva: ficam só as luzinhas
    }
    const w = this.scale.width, h = this.scale.height, s = Math.min(dt, 50) / 1000;
    // acompanha um pouco a câmera, para a neve parecer do mundo e não grudada na tela
    const cam = (this.scene.isActive('combate') ? this.scene.get('combate') : this.scene.get('mundo'))?.cameras?.main;
    let mx = 0, my = 0;
    if (cam) {
      const v = this.vista;
      if (v && v.cam === cam && Math.abs(cam.scrollX - v.x) < 60 && Math.abs(cam.scrollY - v.y) < 60) { mx = (cam.scrollX - v.x) * cam.zoom; my = (cam.scrollY - v.y) * cam.zoom; }
      this.vista = { cam, x: cam.scrollX, y: cam.scrollY };
    }
    for (const p of this.pontos) {
      const o = p.o;
      if (p.floco) o.visible = !this.coberto;
      else o.alpha = Math.max(0, Math.sin(tempo / 900 + p.fase)) * 0.8;
      o.x += (p.vx + Math.sin(tempo / 1100 + p.fase) * 12) * s - mx * p.prof;
      o.y += p.vy * s - my * p.prof;
      if (o.x < -10) o.x += w + 20; else if (o.x > w + 10) o.x -= w + 20;
      if (o.y < -10) o.y += h + 20; else if (o.y > h + 10) o.y -= h + 20;
    }
  }
}

function ligarNatal(cena) {
  if (!REGRAS.ehNatal() || cena.scene.isActive('natal') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  cena.scene.launch('natal');
}
