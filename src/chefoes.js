/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE — Chefões de raid no mapa (aparecem e somem pelo relógio) e os cosméticos que eles dão (mascotes e marcas no chão).
// Nada aqui fala com o servidor: a hora de cada chefão sai da mesma conta em mapa.js, igual para todos.
const ARTE_MASCOTES = {"mascote_solaria":{"ox":0.3778,"oy":0.7949,"w":45,"h":39},"mascote_mare":{"ox":0.5,"oy":0.902,"w":38,"h":51},"mascote_vesperia":{"ox":0.3778,"oy":1,"w":45,"h":45},"mascote_brasa":{"ox":0.5714,"oy":0.898,"w":35,"h":49},"mascote_serra":{"ox":0.4884,"oy":0.8043,"w":43,"h":46},"mascote_picos":{"ox":0.5106,"oy":0.8571,"w":47,"h":56},"mascote_planalto":{"ox":0.5333,"oy":0.9444,"w":30,"h":54},"mascote_fronteira":{"ox":0.425,"oy":0.9839,"w":40,"h":62}};
const COR_CHEFAO = { rubro: 0xff7a2c, aureo: 0xffcf4a, anil: 0x57c8f5, violeta: 0xb46cff };

const COSMETICO = (() => {
  const valido = (id, tipo) => (id && Object.hasOwn(REGRAS.COSMETICOS, id) && REGRAS.COSMETICOS[id].tipo === tipo ? id : null);
  // baixa a imagem só quando alguém na tela usa
  function comImagem(cena, id, pronto) {
    const k = 'cos_' + id;
    if (cena.textures.exists(k)) { pronto(k); return; }
    const tira = id.startsWith('aura_');
    cena.load.once('filecomplete-' + (tira ? 'spritesheet' : 'image') + '-' + k, () => pronto(k));
    const url = `arte/cosmeticos/${id}.png?v=b1`;
    if (tira) cena.load.spritesheet(k, url, { frameWidth: 116, frameHeight: 58 }); else cena.load.image(k, url);
    cena.load.start();
  }
  // s = boneco (meu ou de outro jogador); usa = { mascote, aura }
  function vestir(cena, s, usa) {
    const c = s.cosm ||= {}, m = valido(usa?.mascote, 'mascote'), a = valido(usa?.aura, 'aura');
    if (c.idM !== m) {
      c.mascote?.destroy(); c.mascote = null; c.idM = m;
      if (m) comImagem(cena, m, (k) => {
        if (!s.scene || c.idM !== m || c.mascote) return;
        const arte = ARTE_MASCOTES[m];
        c.mascote = cena.add.image(s.x + 34, s.y + 4, k).setOrigin(arte.ox, arte.oy).setVisible(s.visible);
        c.mascote.sombra = cena.add.ellipse(s.x + 34, s.y + 4, 24, 9, 0x100c14, 0.32).setVisible(s.visible);
        c.mascote.once('destroy', () => c.mascote_s?.destroy());
        c.mascote_s = c.mascote.sombra;
      });
    }
    if (c.idA !== a) {
      c.aura?.destroy(); c.aura = null; c.idA = a;
      if (a) comImagem(cena, a, (k) => {
        if (!s.scene || c.idA !== a || c.aura) return;
        c.aura = cena.add.image(s.x, s.y - 2, k, 0).setAlpha(0.9).setVisible(s.visible);
      });
    }
    if (!s.cosmLigado) { s.cosmLigado = true; s.once('destroy', () => { c.idM = c.idA = null; c.mascote?.destroy(); c.aura?.destroy(); }); }
  }
  // a cada quadro: a marca fica nos pés e o mascote vem atrás, sem grudar
  function seguir(s, agora, dt) {
    const c = s.cosm; if (!c) return;
    if (c.aura) c.aura.setPosition(s.x, s.y - 2).setDepth(s.depth - 0.3).setVisible(s.visible).setFrame(Math.floor(agora / 110) % 12);
    const m = c.mascote; if (!m) return;
    if (c.ux !== undefined && Math.abs(s.x - c.ux) > 0.2) c.lado = s.x > c.ux ? -1 : 1; // fica do lado de onde o dono veio
    c.ux = s.x;
    const ax = s.x + (c.lado || 1) * 36, ay = s.y + 5, dx = ax - c.mx, dy = ay - c.my;
    if (!(Math.hypot(dx, dy) < 260)) { c.mx = ax; c.my = ay; }
    else { const k = Math.min(1, dt / 190); c.mx += dx * k; c.my += dy * k; }
    const andando = Math.hypot(dx, dy) > 6;
    if (andando && Math.abs(dx) > 3) { const dir = dx > 0, o = ARTE_MASCOTES[c.idM].ox; m.setFlipX(dir).setOrigin(dir ? 1 - o : o, m.originY); }
    m.setPosition(Math.round(c.mx), Math.round(c.my - (andando ? Math.abs(Math.sin(agora / 90)) * 5 : 0))).setDepth(s.depth + (c.my > s.y ? 0.02 : -0.02)).setVisible(s.visible);
    m.sombra.setPosition(c.mx, c.my).setDepth(s.depth - 0.25).setVisible(s.visible);
  }
  const esconder = (s) => { for (const o of [s?.cosm?.aura, s?.cosm?.mascote, s?.cosm?.mascote?.sombra]) o?.setVisible(false); };
  return { vestir, seguir, esconder, valido };
})();

// Casa do gigante: o hex onde ele pisa, cheio no chão e com o contorno por cima do corpo, para nunca sumir atrás do desenho
function marcaDoGigante(cena) {
  const chao = cena.add.graphics(), topo = cena.add.graphics();
  chao.fillStyle(0xff3524, 0.62); chao.fillPoints(pontosHex(0, 0, 0), true);
  chao.lineStyle(7, 0x1a0806, 0.9); chao.strokePoints(pontosHex(0, 0, 0), true);
  topo.fillStyle(0xff3524, 0.55); topo.fillPoints(pontosHex(0, 0, 1), true);
  topo.lineStyle(5, 0x1a0806, 0.85); topo.strokePoints(pontosHex(0, 0, 1), true);
  topo.lineStyle(3, 0xffe08a, 1); topo.strokePoints(pontosHex(0, 0, 1), true);
  topo.lineStyle(2, 0xffffff, 0.95); topo.strokePoints(pontosHex(0, 0, 13), true);
  cena.tweens.add({ targets: topo, alpha: 0.72, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  return {
    por(x, y, prof) { chao.setPosition(x, y).setDepth(-8920); topo.setPosition(x, y).setDepth(prof + 0.55); return this; },
    get visible() { return chao.visible; },
    setVisible(v) { chao.setVisible(v); topo.setVisible(v); return this; },
  };
}

const horaDoChefao = (ms) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

Object.assign(CenaMundo.prototype, {
  // Mostra ou guarda o chefão desta região conforme o relógio, e avisa quando um deles aparece no mundo
  atualizarChefoes(primeira = false) {
    if (!this.monstros) return;
    const agora = Date.now(), vezes = chefoesAgora(agora), m = this.chefao;
    if (m) {
      const vez = vezes.find((v) => v.tipo === m.tipo), aqui = !!vez;
      if (aqui && !m.vivo) {
        m.vivo = true;
        const p = isoParaTela(m.casa.x, m.casa.y);
        for (const o of [m.sprite, m.rotulo, m.aura, m.marca]) o?.setVisible(true);
        if (!primeira) {
          m.sprite.setAlpha(0).setY(p.y + 60);
          this.tweens.add({ targets: m.sprite, y: p.y + 4, alpha: 1, duration: 1400, ease: 'Back.easeOut' });
          this.cameras.main.shake(700, 0.004);
        }
      } else if (!aqui && m.vivo) {
        m.vivo = false;
        if (this.alvoCombate === m) { this.alvoCombate = null; this.marcarAlvo(null); }
        m.rotulo.setVisible(false); m.aura?.setVisible(false); m.marca?.setVisible(false);
        if (primeira) m.sprite.setVisible(false);
        else this.tweens.add({ targets: m.sprite, alpha: 0, duration: 1200, onComplete: () => { if (!m.vivo) m.sprite.setVisible(false).setAlpha(1); } });
      }
      if (m.vivo) m.rotulo.setText(`${m.rotuloOriginal}\nvai embora às ${horaDoChefao(vez.some)}`);
    }
    const anterior = this.registry.get('avisoChefao');
    const marca = vezes.length ? vezes[0].turno : -1;
    if (anterior !== marca) {
      this.registry.set('avisoChefao', marca);
      if (vezes.length) {
        const info = (v) => REGRAS.MONSTROS[v.tipo], nv = this.personagem?.nivel || 1;
        HUD.sistema(`⚔ Chefões no mundo até ${horaDoChefao(vezes[0].some)}, feitos para 4 jogadores: ${vezes.map((v) => `${info(v).nome.split(',')[0]} (Nv ${info(v).nivel}) em ${ZONAS[v.zona].nome}`).join('; ')}.`);
        // o aviso grande fala só do que serve para o nível de quem está jogando
        const meu = vezes.filter((v) => nv >= info(v).nivel - REGRAS.CHEFAO_ABAIXO && nv <= info(v).nivel + REGRAS.CHEFAO_ACIMA).sort((a, b) => Math.abs(info(a).nivel - nv) - Math.abs(info(b).nivel - nv))[0];
        if (meu) this.mostrarAviso(`⚔ ${info(meu).nome.split(',')[0]} (Nv ${info(meu).nivel}) chegou em ${ZONAS[meu.zona].nome}!`);
      } else if (anterior !== undefined) {
        const todos = agendaDeChefoes(agora), prox = todos.filter((v) => v.nasce === todos[0].nasce);
        HUD.sistema(`Os chefões foram embora. Às ${horaDoChefao(prox[0].nasce)} nascem ${prox.map((v) => `${REGRAS.MONSTROS[v.tipo].nome.split(',')[0]} em ${ZONAS[v.zona].nome}`).join('; ')}.`);
      }
    }
  },

  // O gigante não pode esconder quem está atrás dele: fica transparente quando cobre algum jogador
  clarearChefao() {
    const m = this.chefao;
    if (!m?.vivo || !m.sprite.visible || this.tweens.isTweening(m.sprite)) return;
    const s = m.sprite, L = s.displayWidth * 0.42, A = s.displayHeight * 0.86;
    const cobre = (o) => o.depth < s.depth && o.y > s.y - A && Math.abs(o.x - s.x) < L;
    for (const o of this.monstros) if (o !== m && o.rotulo) o.rotulo.setAlpha(o.vivo && cobre(o.sprite) ? 0 : 1); // nome de bicho escondido atrás não aparece por cima
    const alvo = cobre(this.jogador) ? 0.42 : [...this.outros.values()].some((o) => cobre(o.sprite)) ? 0.62 : 1;
    if (Math.abs(s.alpha - alvo) > 0.01) s.setAlpha(s.alpha + (alvo - s.alpha) * 0.2);
  },

  atualizarCosmeticos() {
    if (this.jogador) COSMETICO.vestir(this, this.jogador, this.personagem?.estado_servidor?.cosmeticos?.usa);
    this.porTitulo(this.meuNome, this.personagem?.estado_servidor?.titulo);
  },
});
