// Cena de combate: desenha a arena e anima o que as REGRAS decidem.
// A barra de ações é HTML (#ui-combate), para funcionar bem no celular.

const TEXTURA_MONSTRO = { desbotado: 'desbotado', borrao: 'borrao', grande: 'desbotado' };

class CenaCombate extends Phaser.Scene {
  constructor() { super('combate'); }

  init(dados) {
    this.dados = dados;
    // Mesma semente que o servidor sorteou: ele vai refazer a luta e chegar no mesmo resultado
    this.rnd = mulberry32(dados.semente);
    this.jogadas = [];
    this.estado = REGRAS.criarCombate(dados.mapa, dados.centro, dados.personagem, dados.tipo);
    this.habSelecionada = null;
    this.ocupado = false; // true enquanto anima
  }

  create() {
    const e = this.estado;
    this.cameras.main.setBackgroundColor('#141416');
    for (let y = 0; y < e.tamanho; y++) for (let x = 0; x < e.tamanho; x++) {
      const t = e.casas[y][x];
      const p = isoParaTela(x, y);
      this.add.image(p.x, p.y, t === T.AGUA ? 'agua' : ((x + y) % 2 ? 'chao_a' : 'chao_b')).setDepth(-10000);
      if (t === T.PEDRA || t === T.VEIO || t === T.BIGORNA) this.add.image(p.x, p.y + 6, 'pedra_a').setOrigin(0.5, 1).setDepth(x + y);
      // Na arena as árvores ficam baixas e meio transparentes, para não esconder ninguém
      if (t === T.ARVORE) this.add.image(p.x, p.y + 6, 'arvore_a').setOrigin(0.5, 1).setDepth(x + y).setScale(0.5).setAlpha(0.75);
    }
    const j = e.atores.jogador, m = e.atores.monstro;
    this.sprites = {
      jogador: VISUAL.criar(this, 0, 0, j.classe, j.atrib.primaria || 'neutro'),
      monstro: this.add.image(0, 0, TEXTURA_MONSTRO[m.tipo]).setOrigin(0.5, 1).setFlipX(true)
        .setScale(m.tipo === 'grande' ? 1.6 : 1).setTint(m.tipo === 'grande' ? 0x9a9aa2 : 0xffffff),
    };
    this.escudos = {
      jogador: this.add.ellipse(0, 0, 46, 54).setStrokeStyle(2, 0x9fd3ff, 0.9).setFillStyle(0x9fd3ff, 0.12).setVisible(false),
      monstro: this.add.ellipse(0, 0, 46, 54).setStrokeStyle(2, 0x9fd3ff, 0.9).setFillStyle(0x9fd3ff, 0.12).setVisible(false),
    };
    this.posicionar('jogador'); this.posicionar('monstro');
    VISUAL.virar(this.sprites.jogador, this.sprites.monstro.x - this.sprites.jogador.x, this.sprites.monstro.y - this.sprites.jogador.y);
    this.realces = this.add.group();

    const meio = isoParaTela((e.tamanho - 1) / 2, (e.tamanho - 1) / 2);
    this.cameras.main.centerOn(meio.x, meio.y - 10);
    const largura = e.tamanho * TILE_W, altura = e.tamanho * TILE_H + 120;
    const zoom = Math.min(this.scale.width / largura, (this.scale.height - 170) / altura) * 0.95;
    this.cameras.main.setZoom(Phaser.Math.Clamp(zoom, 0.5, 1.8));

    this.input.on('pointerup', (ptr) => {
      if (Phaser.Math.Distance.Between(ptr.downX, ptr.downY, ptr.upX, ptr.upY) > 12) return;
      this.clicouCasa(telaParaIso(ptr.worldX, ptr.worldY));
    });
    this.input.keyboard.on('keydown', (ev) => {
      const n = Number(ev.key);
      if (n >= 1 && n <= j.habilidades.length) this.selecionar(j.habilidades[n - 1]);
      else if (ev.key === ' ' || ev.key === 'Enter') this.encerrarTurno();
      else if (ev.key === 'Escape') this.selecionar(null);
    });

    this.criarUi();
    document.getElementById('botoes').style.visibility = 'hidden';
    document.getElementById('painel-personagem')?.remove();
    document.getElementById('painel-ferraria')?.remove();
    this.events.once('shutdown', () => {
      this.ui.remove();
      clearInterval(this.relogio);
      document.getElementById('botoes').style.visibility = '';
    });
    this.comecarTurnoJogador();
  }

  posicionar(id) {
    const a = this.estado.atores[id];
    const p = isoParaTela(a.x, a.y);
    this.sprites[id].setPosition(p.x, p.y + 6).setDepth(a.x + a.y + 0.5);
    this.escudos[id].setPosition(p.x, p.y - 16).setDepth(a.x + a.y + 0.6);
  }

  // ---------- Interface HTML ----------

  criarUi() {
    const e = this.estado, j = e.atores.jogador;
    const ui = document.createElement('div');
    ui.id = 'ui-combate';
    const botoes = j.habilidades.map((id, i) => {
      const h = REGRAS.HABILIDADES[id];
      const alc = h.alcance ? (h.alcance[0] === h.alcance[1] ? `alcance ${h.alcance[0]}` : `alcance ${h.alcance[0]} a ${h.alcance[1]}`)
        : (h.alvo === 'area' ? 'ao redor' : 'em si');
      return `<button data-hab="${id}" title="${h.desc}"><b><kbd>${i + 1}</kbd> ${h.nome}</b><small>${h.custo} energia · ${alc}</small></button>`;
    }).join('');
    ui.innerHTML = `
      <div class="topo">
        <div class="lado"><span class="nome" data-n="jogador"></span><div class="barra"><i data-v="jogador"></i></div><small data-t="jogador"></small></div>
        <div class="centro"><strong data-vez></strong><span data-relogio></span></div>
        <div class="lado direita"><span class="nome" data-n="monstro"></span><div class="barra monstro"><i data-v="monstro"></i></div><small data-t="monstro"></small></div>
      </div>
      <div class="base">
        <div class="energia" data-energia></div>
        <div class="acoes">${botoes}<button data-fim class="fim"><b>Passar turno</b><small>espaço</small></button></div>
        <p class="msg" data-msg></p>
      </div>`;
    document.body.appendChild(ui);
    this.ui = ui;
    ui.querySelector('[data-n="jogador"]').textContent = `${j.nome} · Nv ${j.nivel}`;
    ui.querySelector('[data-n="monstro"]').textContent = `${e.atores.monstro.nome} · Nv ${e.atores.monstro.nivel}`;
    ui.querySelectorAll('[data-hab]').forEach((b) => b.addEventListener('click', () => this.selecionar(b.dataset.hab)));
    ui.querySelector('[data-fim]').addEventListener('click', () => this.encerrarTurno());
    this.atualizarUi();
  }

  statusTexto(a) {
    const s = [`${a.vida} / ${a.vidaMax} vida`];
    if (a.escudo > 0) s.push(`escudo ${a.escudo}`);
    if (a.lentidao > 0) s.push(`lento -${a.lentidao}`);
    if (a.sangramento) s.push(`sangrando ${a.sangramento.turnos}t`);
    return s.join(' · ');
  }

  atualizarUi() {
    const e = this.estado, ui = this.ui;
    for (const id of ['jogador', 'monstro']) {
      const a = e.atores[id];
      ui.querySelector(`[data-v="${id}"]`).style.width = (100 * a.vida / a.vidaMax) + '%';
      ui.querySelector(`[data-t="${id}"]`).textContent = this.statusTexto(a);
      this.escudos[id].setVisible(a.escudo > 0 && a.vida > 0);
    }
    const j = e.atores.jogador;
    const minhaVez = e.vez === 'jogador' && !e.fim;
    ui.querySelector('[data-vez]').textContent = e.fim ? '' : (minhaVez ? 'Seu turno' : 'Turno do monstro');
    ui.querySelector('[data-energia]').innerHTML =
      Array.from({ length: j.energiaMax }, (_, i) => `<span class="${i < j.energia ? 'cheia' : ''}"></span>`).join('')
      + `<em>${j.energia} energia</em>`;
    ui.querySelectorAll('[data-hab]').forEach((b) => {
      const h = REGRAS.HABILIDADES[b.dataset.hab];
      b.classList.toggle('ativa', this.habSelecionada === b.dataset.hab);
      b.disabled = !minhaVez || j.energia < h.custo || this.ocupado;
    });
    ui.querySelector('[data-fim]').disabled = !minhaVez || this.ocupado;
  }

  mensagem(txt) { this.ui.querySelector('[data-msg]').textContent = txt || ''; }

  // ---------- Turnos ----------

  comecarTurnoJogador() {
    this.restante = REGRAS.TEMPO_TURNO;
    clearInterval(this.relogio);
    const rel = this.ui.querySelector('[data-relogio]');
    rel.textContent = this.restante + 's';
    rel.classList.remove('acabando');
    this.relogio = setInterval(() => {
      if (this.estado.vez !== 'jogador' || this.estado.fim) return;
      this.restante -= 1;
      rel.textContent = Math.max(0, this.restante) + 's';
      rel.classList.toggle('acabando', this.restante <= 5);
      if (this.restante <= 0 && !this.ocupado) this.encerrarTurno();
    }, 1000);
    this.habSelecionada = null;
    this.ocupado = false;
    this.mostrarRealces();
    this.atualizarUi();
    this.mensagem('Toque numa casa clara para andar, ou escolha uma habilidade (1 a 4).');
  }

  async encerrarTurno() {
    const e = this.estado;
    if (e.vez !== 'jogador' || e.fim || this.ocupado) return;
    this.ocupado = true;
    this.limparRealces();
    this.habSelecionada = null;
    this.ui.querySelector('[data-relogio]').textContent = '';
    this.mensagem('');
    this.jogadas.push({ a: 'p' });
    // Vez do monstro
    let r = REGRAS.passarTurno(e);
    this.atualizarUi();
    for (const ev of r.eventos) await this.animar(ev);
    if (await this.checarFim()) return;
    await this.esperar(350);
    r = REGRAS.turnoMonstro(e, this.rnd);
    for (const ev of r.eventos) await this.animar(ev);
    if (await this.checarFim()) return;
    // Volta para o jogador
    r = REGRAS.passarTurno(e);
    for (const ev of r.eventos) await this.animar(ev);
    if (await this.checarFim()) return;
    this.comecarTurnoJogador();
  }

  // ---------- Ações do jogador ----------

  selecionar(habId) {
    const e = this.estado;
    if (e.vez !== 'jogador' || e.fim || this.ocupado) return;
    if (habId && e.atores.jogador.energia < REGRAS.HABILIDADES[habId].custo) {
      this.mensagem('Energia insuficiente.');
      return;
    }
    this.habSelecionada = this.habSelecionada === habId ? null : habId;
    this.mostrarRealces();
    this.atualizarUi();
    if (!this.habSelecionada) { this.mensagem(''); return; }
    const h = REGRAS.HABILIDADES[this.habSelecionada];
    const dica = { inimigo: 'Toque no alvo em vermelho.', si: 'Toque no seu personagem para usar.',
      casa: 'Toque numa casa destacada.', area: 'Toque no seu personagem para girar.' }[h.alvo];
    this.mensagem(`${h.nome}: ${h.desc} ${dica} Esc cancela.`);
  }

  limparRealces() { this.realces.clear(true, true); }

  mostrarRealces() {
    this.limparRealces();
    const e = this.estado, j = e.atores.jogador;
    if (e.vez !== 'jogador' || e.fim) return;
    const marcar = (x, y, tex) => {
      const p = isoParaTela(x, y);
      this.realces.add(this.add.image(p.x, p.y, tex).setDepth(-9000));
    };
    if (this.habSelecionada) {
      const h = REGRAS.HABILIDADES[this.habSelecionada];
      const { alcance, alvos } = REGRAS.areaHabilidade(e, j, this.habSelecionada);
      alcance.forEach((c) => marcar(c.x, c.y, 'realce_alcance'));
      alvos.forEach((c) => marcar(c.x, c.y, h.alvo === 'inimigo' ? 'realce_alvo' : 'realce_mov'));
    } else {
      for (const k of REGRAS.alcancaveis(e, j).keys()) {
        const [x, y] = k.split(',').map(Number);
        marcar(x, y, 'realce_mov');
      }
    }
  }

  async clicouCasa(c) {
    const e = this.estado;
    if (e.vez !== 'jogador' || e.fim || this.ocupado) return;
    let r;
    if (this.habSelecionada) {
      r = REGRAS.usarHabilidade(e, 'jogador', this.habSelecionada, c, this.rnd);
      if (!r.erro) this.jogadas.push({ a: 'h', id: this.habSelecionada, x: c.x, y: c.y });
    } else {
      const m = e.atores.monstro;
      if (c.x === m.x && c.y === m.y) { this.mensagem('Escolha uma habilidade primeiro (1 a 4).'); return; }
      r = REGRAS.mover(e, 'jogador', c);
      if (!r.erro) this.jogadas.push({ a: 'm', x: c.x, y: c.y });
    }
    if (r.erro) { this.mensagem(r.erro); return; }
    this.ocupado = true;
    this.limparRealces();
    this.atualizarUi();
    for (const ev of r.eventos) await this.animar(ev);
    if (await this.checarFim()) return;
    this.ocupado = false;
    this.habSelecionada = null;
    this.mostrarRealces();
    this.atualizarUi();
    this.mensagem(e.atores.jogador.energia === 0 ? 'Sem energia. Passe o turno.' : '');
  }

  // ---------- Animações ----------

  esperar(ms) { return new Promise((ok) => this.time.delayedCall(ms, ok)); }
  tween(cfg) { return new Promise((ok) => this.tweens.add({ ...cfg, onComplete: ok })); }

  corDoAtor(id) {
    const a = this.estado.atores[id];
    if (a.lado !== 'jogador') return 0xbdbdc4;
    const prim = a.atrib.primaria;
    return prim ? REGRAS.INFO_MATIZ[prim].cor : CORES_CLASSE[a.classe].corpo;
  }

  async andarPor(id, passos, dur) {
    const s = this.sprites[id];
    for (const passo of passos) {
      const p = isoParaTela(passo.x, passo.y);
      if (s.visual) VISUAL.andar(s, p.x - s.x, p.y - s.y);
      else if (p.x !== s.x) s.setFlipX(p.x < s.x);
      s.setDepth(passo.x + passo.y + 0.5);
      this.escudos[id].setDepth(passo.x + passo.y + 0.6);
      await this.tween({ targets: [s], x: p.x, y: p.y + 6, duration: dur,
        onUpdate: () => this.escudos[id].setPosition(s.x, s.y - 22) });
    }
    if (s.visual) VISUAL.parar(s);
  }

  async animar(ev) {
    if (ev.tipo === 'mover') {
      await this.andarPor(ev.ator, ev.passos, 150);
    } else if (ev.tipo === 'salto') {
      const s = this.sprites[ev.ator];
      this.tweens.add({ targets: s, scaleY: 1.15, duration: 90, yoyo: true });
      await this.andarPor(ev.ator, ev.passos, 140);
    } else if (ev.tipo === 'empurrao') {
      await this.andarPor(ev.alvo, ev.passos, 90);
    } else if (ev.tipo === 'uso') {
      const de = this.sprites[ev.ator];
      const alvoAtor = Object.values(this.estado.atores).find((a) => a.x === ev.x && a.y === ev.y && a.id !== ev.ator);
      const h = REGRAS.HABILIDADES[ev.hab];
      if (h) this.texto(de, h.nome, '#e8e8ee', 13, -62);
      const distancia = ev.distancia || (h && h.visao);
      if (alvoAtor && distancia) {
        const para = this.sprites[alvoAtor.id];
        const bola = this.add.circle(de.x, de.y - 22, 6, this.corDoAtor(ev.ator)).setDepth(60000);
        await this.tween({ targets: bola, x: para.x, y: para.y - 18, duration: 240 });
        bola.destroy();
      } else if (alvoAtor) {
        const para = this.sprites[alvoAtor.id];
        const ox = de.x, oy = de.y;
        await this.tween({ targets: de, x: ox + (para.x - ox) * 0.35, y: oy + (para.y - oy) * 0.35, duration: 90, yoyo: true });
        de.setPosition(ox, oy);
      } else if (h && h.alvo === 'area') {
        const anel = this.add.circle(de.x, de.y - 14, 10).setStrokeStyle(3, this.corDoAtor(ev.ator)).setDepth(60000);
        await this.tween({ targets: anel, radius: 60, alpha: 0, duration: 300 });
        anel.destroy();
      }
    } else if (ev.tipo === 'dano') {
      const s = this.sprites[ev.alvo];
      const txt = (ev.critico ? 'CRÍTICO -' : '-') + ev.dano + (ev.absorvido ? ` (escudo ${ev.absorvido})` : '')
        + (ev.sangue ? ' sangue' : '') + (ev.batida ? ' batida' : '');
      this.texto(s, txt, ev.critico ? '#ffd166' : '#ff6b6b', ev.critico ? 22 : 20, -48);
      this.tweens.add({ targets: s, alpha: 0.3, duration: 70, yoyo: true, repeat: 1 });
      this.atualizarUi();
      await this.esperar(320);
    } else if (ev.tipo === 'cura') {
      this.texto(this.sprites[ev.alvo], '+' + ev.valor, '#7ee08a', 20, -48);
      this.atualizarUi();
      await this.esperar(300);
    } else if (ev.tipo === 'escudo') {
      this.texto(this.sprites[ev.alvo], 'Escudo ' + ev.valor, '#9fd3ff', 16, -48);
      this.atualizarUi();
      await this.esperar(300);
    } else if (ev.tipo === 'status') {
      this.texto(this.sprites[ev.alvo], ev.texto, '#c9a7ff', 15, -66);
      this.atualizarUi();
      await this.esperar(250);
    }
  }

  texto(sprite, conteudo, cor, tamanho, dy) {
    const t = this.add.text(sprite.x, sprite.y + dy, conteudo, {
      fontFamily: 'system-ui, sans-serif', fontSize: tamanho + 'px', color: cor, stroke: '#111', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(70000).setResolution(2);
    this.tweens.add({ targets: t, y: t.y - 30, alpha: 0, duration: 1000, onComplete: () => t.destroy() });
  }

  async checarFim() {
    const e = this.estado;
    if (!e.fim) return false;
    clearInterval(this.relogio);
    this.limparRealces();
    this.atualizarUi();
    const vitoria = e.fim === 'vitoria';
    if (vitoria) await this.tween({ targets: this.sprites.monstro, alpha: 0, scaleY: 0.2, duration: 500 });
    else await this.tween({ targets: this.sprites.jogador, alpha: 0.2, angle: 80, duration: 500 });
    const xp = vitoria ? REGRAS.MONSTROS[e.atores.monstro.tipo].xp : 0;
    const drops = vitoria ? REGRAS.sortearDrops(e.atores.monstro.tipo, this.rnd) : {};
    const textoDrops = Object.entries(drops).map(([m, q]) => `${q}x ${REGRAS.MATERIAIS[m].nome}`).join(', ');
    const painel = document.createElement('div');
    painel.className = 'fim-combate';
    painel.innerHTML = `<h2>${vitoria ? 'Vitória!' : 'Derrota'}</h2>
      <p>${vitoria ? `+${xp} XP${textoDrops ? `<br>Pegou: ${textoDrops}` : ''}` : 'Você volta ao centro do reino, sem perder nada.'}</p>
      <button>Continuar</button>`;
    this.ui.appendChild(painel);
    painel.querySelector('button').addEventListener('click', () => this.dados.aoTerminar({ fim: e.fim, xp, drops, jogadas: this.jogadas }));
    return true;
  }
}
