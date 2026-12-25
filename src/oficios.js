/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// Ofícios: veios de minério (Minerador) e a bigorna da cidade (Ferreiro).
// Estes métodos são acrescentados à cena do mundo (CenaMundo).

const TEMPO_MINERAR_MS = 3200;

Object.assign(CenaMundo.prototype, {
  // veios e bigorna agora são imagens de arte/cenario (não há mais nada a desenhar aqui)
  criarTexturasOficios() {},

  criarObjetos() {
    // Artesãos têm pose fixa. A folha de caminhada fica reservada para os jogadores.
    const comerciante=(cena,x,y,classe,cor,dir,ap)=>{
      const k='praca_'+classe,d=BONECO.DIM;
      if(!cena.textures.exists(k))return VISUAL.criar(cena,x,y,classe,cor,dir,ap);
      return cena.add.image(x,y,k).setOrigin(.5,(d.CY+21*Math.cos(Math.PI/6)/d.ESC+4)/d.H);
    };
    this.criarTexturasOficios();
    this.bigorna = null;
    this.armoreiro = null;
    this.escultor = null;
    this.artesa = null;
    this.joalheiro = null;
    this.vendedor = null;
    this.teleporte = null;
    // Veios vêm de mapa.js, na mesma ordem que o servidor usa (em dungeons não regeneram durante a incursão!)
    const ehDungV = !!ZONAS[this.zona]?.dungeon;
    const tagDungV = ehDungV && this.sementeDungeon ? `${this.zona}@${this.sementeDungeon}` : this.zona;
    const veiosUsadosRun = ehDungV ? (this.personagem?.estado_servidor?.veios || {}) : null;
    this.veios = listaVeios(this.mapa, this.zona).map((v, i) => {
      const p = isoParaTela(v.x, v.y);
      const o = ARTE_CENARIO['veio_' + v.tipo] || ARTE_CENARIO.veio_ferro;
      const jaEsgotado = !!(veiosUsadosRun && veiosUsadosRun[`${tagDungV}:${i}`]);
      const sprite = this.add.image(p.x, p.y + 4, (jaEsgotado ? 'c_veio_vazio' : 'c_veio_' + v.tipo) + this.sufixoEm(v.x, v.y)).setOrigin(o.ox, o.oy).setDepth(prof(v.x, v.y)).setAlpha(jaEsgotado ? 0.5 : 1);
      return { ...v, indice: i, sprite, cheio: !jaEsgotado };
    });
    this.baus = []; this.abrindoBau = false;
    this.atualizarBaus(true);
    this.time.addEvent({ delay: 3000, loop: true, callback: () => this.atualizarBaus() });
    this.atualizarIncursao(true);
    for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
      const t = this.mapa[y][x];
      const p = isoParaTela(x, y);
      if (t === T.BIGORNA) {
        this.bigorna = { x, y, sprite: this.add.image(p.x, p.y + 4, 'praca_ferreiro').setOrigin(0.5821, 0.8365).setDepth(prof(x, y) + 0.5) };
        this.add.text(p.x, p.y - 88, 'Ferreiro', {
          fontFamily: '"Jersey 15", system-ui, sans-serif', fontSize: '15px', color: '#e8c49a', stroke: '#111114', strokeThickness: 3,
        }).setOrigin(0.5, 1).setDepth(48800).setResolution(2);
      }
      if (t === T.ARMOREIRO) {
        const sprite = comerciante(this, p.x, p.y + 6, 'guardiao', 'rubro', 'SW', { sexo: 'm', pele: '#b88462', cabelo: { estilo: 'curto', cor: '#4a3222' } })
          .setDepth(prof(x, y) + 0.5);
        this.armoreiro = { x, y, sprite };
        this.add.text(p.x, p.y - 108, 'Armoreiro Torin', {
          fontFamily: '"Jersey 15", system-ui, sans-serif', fontSize: '15px', color: '#ffb088', stroke: '#111114', strokeThickness: 3,
        }).setOrigin(0.5, 1).setDepth(48800).setResolution(2);
      }
      if (t === T.ESCULTOR) {
        const sprite = comerciante(this, p.x, p.y + 6, 'escultor', 'anil', 'SE', { sexo: 'm', pele: '#c79772', cabelo: { estilo: 'curto', cor: '#6b4a32' } })
          .setDepth(prof(x, y) + 0.5);
        this.escultor = { x, y, sprite };
        this.add.text(p.x, p.y - 108, 'Escultor Gael', {
          fontFamily: '"Jersey 15", system-ui, sans-serif', fontSize: '15px', color: '#a8d0f8', stroke: '#111114', strokeThickness: 3,
        }).setOrigin(0.5, 1).setDepth(48800).setResolution(2);
      }
      if (t === T.ARTESA) {
        const sprite = comerciante(this, p.x, p.y + 6, 'artesa', 'violeta', 'SW', { sexo: 'f', pele: '#d9b08c', cabelo: { estilo: 'longo', cor: '#7d3a58' } })
          .setDepth(prof(x, y) + 0.5);
        this.artesa = { x, y, sprite };
        this.add.text(p.x - 22, p.y - 100, 'Artesã Lira', {
          fontFamily: '"Jersey 15", system-ui, sans-serif', fontSize: '15px', color: '#e2b8f5', stroke: '#111114', strokeThickness: 3,
        }).setOrigin(0.5, 1).setDepth(48800).setResolution(2);
      }
      if (t === T.JOALHEIRO) {
        const sprite = comerciante(this, p.x, p.y + 6, 'tecelao', 'aureo', 'SE', { sexo: 'f', pele: '#e0b892', cabelo: { estilo: 'coque', cor: '#3c2848' } })
          .setDepth(prof(x, y) + 0.5);
        this.joalheiro = { x, y, sprite };
        this.add.text(p.x, p.y - 108, 'Joalheira Vera', {
          fontFamily: '"Jersey 15", system-ui, sans-serif', fontSize: '15px', color: '#ffe494', stroke: '#111114', strokeThickness: 3,
        }).setOrigin(0.5, 1).setDepth(48800).setResolution(2);
      }
      if (t === T.VENDEDOR) {
        // Mercadora Ilsa: mesmo boneco dos personagens, olhando para quem chega do centro
        const sprite = comerciante(this, p.x, p.y + 6, 'vendedor', 'aureo', 'SE', { sexo: 'f', pele: '#cf9f78', cabelo: { estilo: 'coque', cor: '#bdb8b0' } })
          .setDepth(prof(x, y) + 0.5);
        this.vendedor = { x, y, sprite };
        this.add.text(p.x, p.y - 108, 'Mercadora Ilsa', {
          fontFamily: '"Jersey 15", system-ui, sans-serif', fontSize: '15px', color: '#f2dc96', stroke: '#111114', strokeThickness: 3,
        }).setOrigin(0.5, 1).setDepth(48800).setResolution(2);
      }
    }
    // Ponto de Teleporte (Pedra Prismática) na praça das cidades
    const cfgZ = ZONAS[this.zona];
    if (cfgZ && cfgZ.bigorna && this.inicioZona) {
      const cands = [
        { x: this.inicioZona.x - 1, y: this.inicioZona.y - 5 },
        { x: this.inicioZona.x - 3, y: this.inicioZona.y - 1 },
        { x: this.inicioZona.x + 3, y: this.inicioZona.y - 1 },
        { x: this.inicioZona.x, y: this.inicioZona.y - 3 },
      ];
      const pt = cands.find((c) => dentroDoMapa(c.x, c.y) && this.mapa[c.y][c.x] === T.CHAO) || this.inicioZona;
      const pp = isoParaTela(pt.x, pt.y);
      const halo = this.add.ellipse(pp.x, pp.y + 4, 42, 20, 0x56b8ff, 0.28).setStrokeStyle(2, 0xb8ecff, 0.9).setDepth(prof(pt.x, pt.y) - 0.1);
      this.tweens.add({ targets: halo, scaleX: 1.12, scaleY: 1.12, alpha: 0.55, duration: 950, yoyo: true, repeat: -1 });
      const g = this.add.graphics();
      g.fillStyle(0x2a3444, 1); g.fillEllipse(0, 4, 30, 14);
      g.fillStyle(0x4ea8f0, 0.95);
      g.fillPoints([new Phaser.Geom.Point(0, -38), new Phaser.Geom.Point(10, -14), new Phaser.Geom.Point(0, 2), new Phaser.Geom.Point(-10, -14)], true);
      g.fillStyle(0xd8f4ff, 0.8);
      g.fillPoints([new Phaser.Geom.Point(0, -38), new Phaser.Geom.Point(10, -14), new Phaser.Geom.Point(0, -10), new Phaser.Geom.Point(-4, -18)], true);
      g.lineStyle(1.5, 0xfff5d6, 0.95);
      g.strokePoints([new Phaser.Geom.Point(0, -38), new Phaser.Geom.Point(10, -14), new Phaser.Geom.Point(0, 2), new Phaser.Geom.Point(-10, -14)], true);
      const cont = this.add.container(pp.x, pp.y, [g]).setDepth(prof(pt.x, pt.y) + 0.45);
      this.tweens.add({ targets: cont, y: pp.y - 5, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.add.text(pp.x, pp.y - 46, '✦ Teleporte', {
        fontFamily: '"Jersey 15", system-ui, sans-serif', fontSize: '15px', color: '#9fe2ff', stroke: '#111114', strokeThickness: 3,
      }).setOrigin(0.5, 1).setDepth(48800).setResolution(2);
      this.teleporte = { x: pt.x, y: pt.y, sprite: halo };
    }
  },

  objetoEm(x, y) {
    if (this.bigorna && this.bigorna.x === x && this.bigorna.y === y) return { tipo: 'bigorna', x, y };
    if (this.armoreiro && this.armoreiro.x === x && this.armoreiro.y === y) return { tipo: 'armoreiro', x, y };
    if (this.escultor && this.escultor.x === x && this.escultor.y === y) return { tipo: 'escultor', x, y };
    if (this.artesa && this.artesa.x === x && this.artesa.y === y) return { tipo: 'artesa', x, y };
    if (this.joalheiro && this.joalheiro.x === x && this.joalheiro.y === y) return { tipo: 'joalheiro', x, y };
    if (this.vendedor && this.vendedor.x === x && this.vendedor.y === y) return { tipo: 'vendedor', x, y };
    if (this.teleporte && this.teleporte.x === x && this.teleporte.y === y) return { tipo: 'teleporte', x, y };
    const v = this.veios?.find((o) => o.x === x && o.y === y);
    if (v) return { tipo: 'veio', x, y, veio: v };
    const b = this.baus?.find((o) => !o.aberto && o.x === x && o.y === y);
    return b ? { tipo: 'bau', x, y, bau: b } : null;
  },

  // Anda até o lado do objeto; ao chegar, chegouInteracao() faz a ação.
  interagir(obj) {
    if (this.emCombate || this.iniciandoCombate || this.atravessando) return;
    this.alvoInteracao = obj;
    if (hexDist(obj, this.pos) === 1) {
      if (!this.andando) this.chegouInteracao();
      else { this.fila = []; this.proximoAlvo = null; this.marcasCaminho.clear(true, true); }
      return;
    }
    const opcoes = hexVizinhos(obj)
      .filter((v) => dentroDoMapa(v.x, v.y) && !BLOQUEIA.has(this.mapa[v.y][v.x]))
      .map((v) => ({ v, cam: acharCaminho(this.mapa, this.pos, v) }))
      .filter((o) => o.cam)
      .sort((a, b) => a.cam.length - b.cam.length);
    if (!opcoes.length) { this.alvoInteracao = null; this.mostrarAviso('Não dá para chegar lá.'); return; }
    this.irPara(opcoes[0].v);
  },

  chegouInteracao() {
    const obj = this.alvoInteracao;
    this.alvoInteracao = null;
    if (!obj || hexDist(obj, this.pos) !== 1 || this.emCombate || this.iniciandoCombate) return;
    if (obj.tipo === 'bigorna') abrirOficina(this, 'ferreiro');
    else if (obj.tipo === 'armoreiro') abrirOficina(this, 'armoreiro');
    else if (obj.tipo === 'escultor') abrirOficina(this, 'escultor');
    else if (obj.tipo === 'artesa') abrirOficina(this, 'alfaiate');
    else if (obj.tipo === 'joalheiro') abrirOficina(this, 'joalheiro');
    else if (obj.tipo === 'vendedor') abrirLoja(this);
    else if (obj.tipo === 'teleporte') alternarTeleporte(this);
    else if (obj.tipo === 'veio') this.minerarVeio(obj.veio);
    else if (obj.tipo === 'bau') this.abrirBau(this.baus?.find((b) => b.x === obj.x && b.y === obj.y));
  },

  // Baús perdidos: confere o relógio a cada 3 s e só mexe no que nasceu ou sumiu. Não fala com o servidor.
  atualizarBaus(primeira = false) {
    if (!this.sys?.isActive() && !primeira) return;
    const vistos = this.personagem?.estado_servidor?.baus?.vistos || {};
    const agora = bausDaZona(this.zona, Date.now()).filter((b) => vistos[this.zona + ':' + b.vaga] !== b.turno);
    this.baus = (this.baus || []).filter((b) => {
      if (b.aberto || b.masmorra || agora.some((n) => n.vaga === b.vaga && n.turno === b.turno)) return true;
      b.brilho?.destroy();
      this.tweens.add({ targets: b.sprite, alpha: 0, duration: 500, onComplete: () => b.sprite.destroy() });
      return false;
    });
    for (const n of agora) {
      if (this.baus.some((b) => b.vaga === n.vaga && b.turno === n.turno)) continue;
      const p = isoParaTela(n.x, n.y), o = ARTE_CENARIO.bau;
      const brilho = this.add.ellipse(p.x, p.y + 4, 46, 21, 0xffd86c, 0.26).setStrokeStyle(2, 0xffe9a8, 0.9).setDepth(prof(n.x, n.y) - 0.1);
      this.tweens.add({ targets: brilho, scaleX: 1.2, scaleY: 1.2, alpha: 0.5, duration: 900, yoyo: true, repeat: -1 });
      const sprite = this.add.image(p.x, p.y + 4, 'c_bau').setOrigin(o.ox, o.oy).setDepth(prof(n.x, n.y) + 0.3);
      this.baus.push({ ...n, sprite, brilho });
      if (!primeira) {
        sprite.setAlpha(0); sprite.y -= 70;
        this.tweens.add({ targets: sprite, y: p.y + 4, alpha: 1, duration: 520, ease: 'Bounce.easeOut' });
        if (hexDist(this.pos, n) <= 14) HUD.sistema('✦ Um baú apareceu aqui por perto.');
      }
    }
  },

  // ---------- Fim da dungeon: baú do chefe, saída na sala dele e baú da câmara do tesouro ----------
  // Chamada ao entrar e depois de cada vitória. Só olha o que já caiu nesta incursão; quem confere o prêmio é o servidor.
  atualizarIncursao(primeira = false) {
    if (!this.salasDungeon) return;
    const run = this.personagem?.estado_servidor?.masmorra, baus = run?.zona === this.zona && run.semente === (this.sementeDungeon >>> 0) ? run.baus || {} : {};
    const pt = this.pontosDungeon ||= pontosDungeon(this.mapa, this.salasDungeon), chefe = this.monstros[this.monstros.length - 1];
    const por = (qual, c) => {
      const p = isoParaTela(c.x, c.y), o = ARTE_CENARIO.bau, brilho = this.add.ellipse(p.x, p.y + 4, 50, 23, 0xffd86c, 0.26).setDepth(prof(c.x, c.y) - 0.1);
      const sprite = this.add.image(p.x, p.y + 4, 'c_bau').setOrigin(o.ox, o.oy).setScale(qual === 'chefe' ? 1.35 : 1.1).setDepth(prof(c.x, c.y) + 0.3);
      const b = { x: c.x, y: c.y, masmorra: qual, sprite, brilho };
      this.baus.push(b);
      return b;
    };
    let tesouro = this.baus.find((b) => b.masmorra === 'tesouro');
    if (!tesouro && !baus.tesouro && primeira) tesouro = por('tesouro', pt.tesouro);
    if (tesouro && !tesouro.aberto) {
      const livre = !this.monstros.some((m) => m.sala === 3 && m.vivo), antes = tesouro.livre;
      tesouro.livre = livre;
      tesouro.brilho.setFillStyle(livre ? 0xffd86c : 0x8a8a96, 0.26).setStrokeStyle(2, livre ? 0xffe9a8 : 0x6c6c78, 0.9);
      if (livre && !antes) {
        this.tweens.add({ targets: tesouro.brilho, scaleX: 1.2, scaleY: 1.2, alpha: 0.6, duration: 900, yoyo: true, repeat: -1 });
        if (!primeira) HUD.sistema('✦ Os guardas caíram: o baú da câmara do tesouro está livre.');
      }
    }
    if (chefe && !chefe.vivo && !this.portais.some((o) => o.fimDungeon)) {
      if (!baus.chefe) {
        const b = por('chefe', pt.chefe), py = b.sprite.y;
        b.brilho.setStrokeStyle(2, 0xffe9a8, 0.9);
        this.tweens.add({ targets: b.brilho, scaleX: 1.2, scaleY: 1.2, alpha: 0.6, duration: 900, yoyo: true, repeat: -1 });
        if (!primeira) { b.sprite.setAlpha(0).setY(py - 120); this.tweens.add({ targets: b.sprite, y: py, alpha: 1, duration: 620, ease: 'Bounce.easeOut' }); }
      }
      const s = pt.saida, p = isoParaTela(s.x, s.y), casa = ZONAS[ZONAS[this.zona].saiPara] || {}, tom = casa.cidade || 'cinza', op = ARTE_CENARIO['portal_' + tom];
      this.portais.unshift({ x: s.x, y: s.y, para: ZONAS[this.zona].saiPara, chega: this.portais[0]?.chega, fimDungeon: true });
      const cor = { rubro: 0xff6e4a, aureo: 0xffdc72, anil: 0x6cc8ff, violeta: 0xc28aff }[tom] || 0xf0d898;
      const aura = this.add.ellipse(p.x, p.y + 4, 72, 30, cor, 0.26).setStrokeStyle(2, cor, 0.8).setDepth(prof(s.x, s.y) - 0.05);
      this.tweens.add({ targets: aura, scaleX: 1.12, scaleY: 1.12, alpha: 0.44, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const portal = this.add.image(p.x, p.y + 8, 'c_portal_' + tom).setOrigin(op.ox, op.oy).setScale(1.48).setDepth(prof(s.x, s.y) + 0.2);
      const nome = this.add.text(p.x, p.y - 114, '✦ Saída', { fontFamily: '"Jersey 15", monospace', fontSize: '20px', color: '#fff2cf', stroke: '#120c06', strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(49000).setResolution(2);
      this.arvores.push(portal); portal.alta = 120; portal.meia = 44; // fica transparente quando alguém passa atrás
      if (!primeira) {
        portal.setScale(0.2, 1.48); nome.setAlpha(0);
        this.tweens.add({ targets: portal, scaleX: 1.48, duration: 520, delay: 380, ease: 'Back.easeOut' });
        this.tweens.add({ targets: nome, alpha: 1, duration: 400, delay: 800 });
        const faltam = this.monstros.filter((m) => m.vivo).length;
        HUD.sistema('☠ Chefe derrotado! Um baú caiu e a saída abriu nesta sala.');
        if (faltam) HUD.sistema(`Restam ${faltam} ${faltam > 1 ? 'monstros' : 'monstro'}. Limpe a dungeon antes de abrir o baú do chefe e ele rende mais.`);
      }
    }
    this.game.events.emit('hud:pos', this.pos);
  },

  // Painel da saída: ir embora, repetir com outro mapa ou subir de faixa. Em grupo, os amigos recebem o chamado como na porta.
  abrirFimDungeon() {
    if (this.emCombate || this.iniciandoCombate || this.atravessando) return;
    fecharPaineisLaterais();
    const Z = ZONAS[this.zona], f = this.faixaDungeon || Z.faixaMin || 1, fx = FAIXAS_DUNGEON[f], prox = FAIXAS_DUNGEON[f + 1], total = this.monstros.length, mortos = this.monstros.filter((m) => !m.vivo).length;
    const fechado = (q) => this.baus.some((b) => b.masmorra === q && !b.aberto), linha = (nome, q) => `<small><b>${nome}:</b> ${fechado(q) ? `ainda fechado${q === 'chefe' ? (this.personagem?.estado_servidor?.masmorra?.cheio === false ? ' · só moedas e material' : ' · com prêmio cheio') : ''}` : 'aberto'}</small>`;
    const painel = document.createElement('div');
    painel.id = 'painel-fim-dungeon'; painel.className = 'painel-lateral';
    painel.innerHTML = `<div class="cabeca"><div><h2>☠ ${Z.nome}</h2><small>Chefe derrotado · ${fx.nome}</small></div><button class="fechar" aria-label="Fechar">×</button></div>
      <div class="box-faixa-info" style="border-left:3px solid ${fx.cor}">
        <small><b>Monstros derrotados:</b> ${mortos} de ${total}${mortos === total ? ' · dungeon limpa' : ''}</small>${linha('Baú do chefe', 'chefe')}${linha('Baú do tesouro', 'tesouro')}
      </div>
      ${premioDungeonHtml(this.personagem, this.zona)}
      <button type="button" class="btn-entrar-dung" data-fim="sair">Sair para ${ZONAS[Z.saiPara].nome}</button>
      <button type="button" class="btn-entrar-dung" data-fim="${f}" style="margin-top:6px">Nova incursão · ${fx.nome}</button>
      ${prox && dungeonLiberada(this.personagem, this.zona, f + 1) ? `<button type="button" class="btn-entrar-dung" data-fim="${f + 1}" style="margin-top:6px">Subir para ${prox.nome}</button>` : ''}
      ${fechado('chefe') ? '<p class="nota">Saindo agora, você perde o baú do chefe.</p>' : ''}`;
    document.body.appendChild(painel);
    painel.querySelector('.fechar').onclick = () => painel.remove();
    painel.querySelectorAll('[data-fim]').forEach((b) => b.onclick = () => {
      painel.remove();
      const saida = this.portais.find((o) => o.fimDungeon);
      if (!saida || this.emCombate || this.iniciandoCombate) return;
      this.atravessar(b.dataset.fim === 'sair' ? { para: saida.para, chega: saida.chega } : { para: this.zona, faixaTier: Number(b.dataset.fim) });
    });
  },

  async abrirBau(b) {
    if (!b || b.aberto || this.abrindoBau || this.emCombate || this.iniciandoCombate || this.atravessando) return;
    if (b.masmorra === 'tesouro' && !b.livre) { this.mostrarAviso('Trancado. Derrote os guardas desta sala para abrir.'); return; }
    this.abrindoBau = true;
    this.tweens.add({ targets: b.sprite, angle: 3, duration: 70, yoyo: true, repeat: 5 });
    const resp = b.masmorra ? await SERVIDOR.acao(this, 'abrirBauDungeon', { zona: this.zona, sementeDungeon: this.sementeDungeon, qual: b.masmorra })
      : await SERVIDOR.acao(this, 'abrirBau', { zona: this.zona, vaga: b.vaga, turno: b.turno });
    this.abrindoBau = false;
    if (!this.sys?.isActive()) return;
    if (resp.erro) { this.mostrarAviso(resp.erro); this.atualizarBaus(); return; }
    const r = resp.resposta, o = ARTE_CENARIO.bau_aberto, p = isoParaTela(b.x, b.y);
    b.aberto = true;
    b.brilho?.destroy();
    if (b.sprite?.scene) {
      this.tweens.killTweensOf(b.sprite);
      b.sprite.setAngle(0).setAlpha(1).setPosition(p.x, p.y + 4).setTexture('c_bau_aberto').setOrigin(o.ox, o.oy);
      this.tweens.add({ targets: b.sprite, alpha: 0, delay: 2600, duration: 700, onComplete: () => { b.sprite.destroy(); this.baus = this.baus.filter((x) => x !== b); } });
    }
    for (let i = 0; i < 12; i++) {
      const g = this.add.rectangle(p.x, p.y - 14, 4, 4, i % 3 ? 0xffd86c : 0xfff6d0).setDepth(60000), a = Math.random() * Math.PI;
      this.tweens.add({ targets: g, x: p.x + Math.cos(a) * (18 + Math.random() * 30), y: p.y - 24 - Math.sin(a) * (20 + Math.random() * 26), alpha: 0, duration: 520 + Math.random() * 380, ease: 'Cubic.easeOut', onComplete: () => g.destroy() });
    }
    const partes = [r.moedas && `+${r.moedas} moedas`, r.pocoes && `+${r.pocoes} ${r.pocoes > 1 ? 'poções' : 'poção'}`, ...Object.entries(r.materiais || {}).map(([m, q]) => `${q}x ${REGRAS.MATERIAIS[m]?.nome || m}`), r.runa && (REGRAS.MATERIAIS[r.runa]?.nome || 'uma runa'), r.gotas && `+${r.gotas} gotas de cor`, r.item && `${r.item.nome} (${REGRAS.RARIDADES?.[r.item.raridade]?.nome || r.item.raridade})`].filter(Boolean).join(' · ');
    HUD.sistema((b.masmorra === 'chefe' ? `☠ Baú do chefe${r.cheio === false ? ' (sem prêmio cheio)' : r.limpo ? ' (dungeon limpa)' : ''}: ` : b.masmorra ? 'Baú do tesouro: ' : 'Baú: ') + partes);
    this.mostrarAviso(partes, r.item ? 6000 : 2600);
    if (r.item) { this.cameras.main.flash(450, 255, 225, 140); this.droparLootNoChao(b.x, b.y, '', r.item); }
    this.salvarProgresso();
    this.atualizarHud?.();
  },

  minerarVeio(v) {
    if (this.emCombate || this.iniciandoCombate || this.atravessando) return;
    if (!v.cheio) { this.mostrarAviso('Esse veio está vazio. Volta a encher em instantes.'); return; }
    const info = REGRAS.VEIOS[v.tipo];
    if (this.personagem.profissoes.minerador.nivel < info.nivel) {
      this.mostrarAviso(`${info.nome}: precisa de Minerador nível ${info.nivel}.`);
      return;
    }
    if (this.minerando) return;
    this.minerando = true;
    const posInicio = { x: this.pos.x, y: this.pos.y };
    // Barra de progresso + rótulo de coleta (3.2s; cancela se o jogador andar ou entrar em combate)
    const p = isoParaTela(v.x, v.y);
    const rotulo = this.add.text(p.x, p.y - 58, `Coletando ${info.nome}...`, {
      fontFamily: '"Jersey 15", system-ui, sans-serif', fontSize: '15px', color: '#ffe69e', stroke: '#111114', strokeThickness: 3,
    }).setOrigin(0.5, 1).setDepth(60002).setResolution(2);
    const fundo = this.add.rectangle(p.x, p.y - 48, 52, 7, 0x111114, 0.92).setStrokeStyle(1, 0xc8a35a, 0.9).setDepth(60000);
    const barra = this.add.rectangle(p.x - 25, p.y - 48, 0, 5, 0xf2c14e).setOrigin(0, 0.5).setDepth(60001);
    const twBarra = this.tweens.add({ targets: barra, width: 50, duration: TEMPO_MINERAR_MS });
    const twShake = this.tweens.add({ targets: v.sprite, x: v.sprite.x + 2, duration: 90, yoyo: true, repeat: 15 });
    const limparUiColeta = () => {
      twBarra?.stop(); twShake?.stop();
      if (rotulo && rotulo.scene) rotulo.destroy();
      if (fundo && fundo.scene) fundo.destroy();
      if (barra && barra.scene) barra.destroy();
    };
    const checarCancel = this.time.addEvent({
      delay: 150, loop: true,
      callback: () => {
        if (!this.minerando) { checarCancel.remove(false); return; }
        if (this.emCombate || this.iniciandoCombate || this.atravessando || this.pos.x !== posInicio.x || this.pos.y !== posInicio.y) {
          this.minerando = false;
          checarCancel.remove(false);
          timerColeta.remove(false);
          limparUiColeta();
          this.mostrarAviso('Coleta cancelada.', 1500);
        }
      },
    });
    const timerColeta = this.time.delayedCall(TEMPO_MINERAR_MS, async () => {
      checarCancel.remove(false);
      limparUiColeta();
      if (!this.minerando) return;
      const resp = await SERVIDOR.acao(this, 'minerar', { veio: v.indice, zona: this.zona, sementeDungeon: this.sementeDungeon || 0 });
      this.minerando = false;
      if (!this.sys || !this.sys.isActive()) return;
      if (resp.erro) { this.mostrarAviso(resp.erro); return; }
      const r = resp.resposta;
      v.cheio = false;
      if (v.sprite && v.sprite.scene) v.sprite.setTexture('c_veio_vazio' + this.sufixoEm(v.x, v.y)).setAlpha(0.5);
      if (!ZONAS[this.zona]?.dungeon) {
        this.time.delayedCall(ACOES.RECARGA_VEIO_MS, () => {
          v.cheio = true;
          if (v.sprite && v.sprite.scene) v.sprite.setTexture('c_veio_' + v.tipo + this.sufixoEm(v.x, v.y)).setAlpha(1);
        });
      }
      this.salvarProgresso();
      const nomeMat = REGRAS.MATERIAIS[r.material].nome;
      HUD.sistema(`⛏ +${r.qtd} ${nomeMat} · +${r.xp} XP Minerador${r.subiu ? ` (Nv ${this.personagem.profissoes.minerador.nivel}!)` : ''}`);
      this.mostrarAviso(`+${r.qtd} ${nomeMat} · +${r.xp} XP de Minerador`
        + (r.subiu ? ` · Minerador subiu para o nível ${this.personagem.profissoes.minerador.nivel}!` : ''));
    });
  },
});

// ---------- Ícones de equipamentos, classes e subclasses ----------
const COR_ICONE = { rubro: '#e0503c', aureo: '#f2dc96', anil: '#7da6d8', violeta: '#b892e8', neutro: '#c9c4bc' };

// Ícones de 16x16 (arte/classes.js), sempre no tamanho original ou no dobro, para o pixel não borrar.
function iconeClasseHtml(id, tamanho = 16) {
  const n = Math.max(0, ORDEM_CLASSES.indexOf(id)), k = tamanho >= 28 ? 2 : 1;
  return `<span class="ico-classe" style="width:${16 * k}px;height:${16 * k}px;background-size:auto ${16 * k}px;background-position:-${n * 16 * k}px 0" aria-hidden="true"></span>`;
}

// Ícones SVG detalhados para todos os espólios e materiais (substitui quadrados simples)
const SVG_MATERIAIS = {
  elixir_xp_3h:   { c1: '#ffd166', c2: '#8a5a14', s: '<path d="M9 3h6v5l4 8a4 4 0 0 1-4 5H9a4 4 0 0 1-4-5l4-8z" fill="#cfe6f2" stroke="#1b2028" stroke-width="1.3"/><path d="M7 14h10l1.5 3a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3z" fill="currentColor"/>' },
  pocao_xp_natal: { c1: '#e0333f', c2: '#7d1420', s: '<path d="M9 3h6v5l4 8a4 4 0 0 1-4 5H9a4 4 0 0 1-4-5l4-8z" fill="#f2eee6" stroke="#2a0a06" stroke-width="1.3"/><path d="M7 13h10l1.5 4a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3z" fill="currentColor"/><path d="M8 7h8v2.4H8z" fill="#3c996c"/><circle cx="12" cy="8.2" r="1.5" fill="#e8bc4a"/><circle cx="10" cy="17" r="1" fill="#fff"/><circle cx="14" cy="15.6" r="1" fill="#fff"/>' },
  ferro:    { c1: '#dce2ea', c2: '#7a8494', s: '<polygon points="4,15 8,7 19,7 21,15 17,19 6,19" fill="currentColor" stroke="#1b2028" stroke-width="1.3"/><polygon points="8,7 19,7 16,12 6,12" fill="#fff" opacity="0.38"/>' },
  cobre:    { c1: '#e6975e', c2: '#8c4420', s: '<polygon points="4,16 9,6 18,8 21,15 15,20 7,19" fill="currentColor" stroke="#2c160a" stroke-width="1.3"/><polygon points="9,6 18,8 14,13 8,12" fill="#ffd9b3" opacity="0.45"/>' },
  cristal:  { c1: '#9ce6ff', c2: '#3a86b8', s: '<polygon points="12,2 18,9 15,21 9,21 6,9" fill="currentColor" stroke="#163248" stroke-width="1.2"/><polygon points="12,2 18,9 12,13 9,8" fill="#ffffff" opacity="0.5"/>' },
  po:       { c1: '#cfc8be', c2: '#6e6860', s: '<path d="M4 18 Q12 6 20 18 Z" fill="currentColor" stroke="#262220" stroke-width="1.2"/><circle cx="9" cy="11" r="1.4" fill="#fff" opacity="0.65"/><circle cx="15" cy="9" r="1.1" fill="#fff" opacity="0.6"/><circle cx="12" cy="7" r="1" fill="#fff" opacity="0.5"/>' },
  tinta:    { c1: '#8678a8', c2: '#2d263d', s: '<rect x="9" y="3" width="6" height="3" rx="1" fill="#c8a35a"/><path d="M9 6h6l4 5v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-8l4-5z" fill="currentColor" stroke="#14101c" stroke-width="1.2"/><path d="M8 14h8v5H8z" fill="#cbb8f5" opacity="0.35"/>' },
  nucleo:   { c1: '#c6a4f8', c2: '#5a3b8e', s: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2" opacity="0.7"/><polygon points="12,5 17,12 12,19 7,12" fill="currentColor" stroke="#fff" stroke-width="1"/><circle cx="12" cy="12" r="2.5" fill="#fff"/>' },
  rubro:    { c1: '#ff6e52', c2: '#9a2414', s: '<path d="M12 2c3 4 7 7 7 12a7 7 0 0 1-14 0c0-4 3-7 5-10 0 2 1 3 2 3 0-2 0-4 0-5z" fill="currentColor" stroke="#2a0a06" stroke-width="1.2"/><path d="M12 10c2 2 3 4 3 6a3 3 0 0 1-6 0c0-2 1-4 3-6z" fill="#ffe29a" opacity="0.75"/>' },
  escama:   { c1: '#f09c46', c2: '#8a3e14', s: '<path d="M12 3l8 6-3 11H7L4 9l8-6z" fill="currentColor" stroke="#2c1406" stroke-width="1.2"/><path d="M12 3v17M6 10l6 4 6-4" stroke="#ffe0a6" stroke-width="1.1" opacity="0.6" fill="none"/>' },
  carvao:   { c1: '#d8543a', c2: '#3a1a16', s: '<polygon points="6,7 14,4 20,9 18,18 9,20 4,14" fill="#3a2826" stroke="#180e0c" stroke-width="1.3"/><path d="M8 10l4 3-2 4M13 8l3 4-2 3" stroke="#ff7a40" stroke-width="1.8" stroke-linecap="round" fill="none"/>' },
  ambar:    { c1: '#ffd052', c2: '#b26c14', s: '<path d="M12 3c5 3 7 8 5 14-1 3-4 4-5 4s-4-1-5-4C5 11 7 6 12 3z" fill="currentColor" stroke="#422608" stroke-width="1.2"/><ellipse cx="10" cy="10" rx="2" ry="3.5" fill="#fff8d0" opacity="0.6" transform="rotate(-15 10 10)"/>' },
  po_luz:   { c1: '#fff0a0', c2: '#c89c32', s: '<polygon points="12,2 14,9 21,12 14,15 12,22 10,15 3,12 10,9" fill="currentColor" stroke="#5a4210" stroke-width="1"/><circle cx="12" cy="12" r="3" fill="#fff"/>' },
  lasca:    { c1: '#e8d094', c2: '#8c6d36', s: '<polygon points="5,19 10,4 19,8 14,20" fill="currentColor" stroke="#362812" stroke-width="1.2"/><polygon points="10,4 19,8 14,11 9,9" fill="#fff4cf" opacity="0.55"/>' },
  sal:      { c1: '#d8f4ff', c2: '#6ea8d0', s: '<polygon points="6,10 12,4 18,10 18,17 12,21 6,17" fill="currentColor" stroke="#244864" stroke-width="1.2"/><polygon points="12,4 18,10 12,13 6,10" fill="#ffffff" opacity="0.65"/>' },
  perola:   { c1: '#f6fcff', c2: '#8cb4d8', s: '<circle cx="12" cy="12" r="8" fill="currentColor" stroke="#3b5e7c" stroke-width="1.2"/><circle cx="9.2" cy="9" r="2.6" fill="#ffffff" opacity="0.85"/><circle cx="15" cy="15" r="1.4" fill="#c0e2ff" opacity="0.6"/>' },
  quitina:  { c1: '#78a2c8', c2: '#2e4866', s: '<path d="M5 16C5 9 9 4 12 4s7 5 7 12l-7 4-7-4z" fill="currentColor" stroke="#142232" stroke-width="1.2"/><path d="M6 12h12M7 15h10" stroke="#b8dcff" stroke-width="1.2" opacity="0.6"/>' },
  ametista: { c1: '#cc8aff', c2: '#5c2a8a', s: '<polygon points="8,19 5,11 9,5 12,9 15,3 19,10 16,19" fill="currentColor" stroke="#220e38" stroke-width="1.2"/><polygon points="15,3 19,10 15,12 13,8" fill="#f2d6ff" opacity="0.55"/>' },
  seda:     { c1: '#a884d4', c2: '#462c68', s: '<path d="M5 17c2-7 6-11 14-12-2 6-5 12-14 12z" fill="currentColor" stroke="#1e1030" stroke-width="1.2"/><path d="M7 15c3-4 6-7 10-8" stroke="#e8d0ff" stroke-width="1.3" fill="none" opacity="0.7"/>' },
  essencia: { c1: '#e6b8ff', c2: '#7a3eb8', s: '<path d="M12 3c4 4 6 7 6 11a6 6 0 0 1-12 0c0-4 2-7 6-11z" fill="currentColor" stroke="#2c1048" stroke-width="1.2"/><circle cx="12" cy="14" r="3" fill="#ffffff" opacity="0.75"/>' },
};

function iconeMaterialHtml(matId) {
  const runa=REGRAS.RUNAS_ITEM[matId];
  if(runa) return '<span class="ico-mat" style="color:'+COR_ICONE[runa.cor]+';font-size:21px">◈</span>';
  const m = SVG_MATERIAIS[matId] || SVG_MATERIAIS.ferro;
  return `<span class="ico-mat" style="color:${m.c1};--mc1:${m.c1};--mc2:${m.c2}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">${m.s}</svg></span>`;
}

function corItemHex(obj) {
  if (!obj || (obj.generalista && !obj.runa)) return '#c9c4bc';
  if (obj.matiz && COR_ICONE[obj.matiz]) return COR_ICONE[obj.matiz];
  const at = obj.atributos || {};
  if (at.reducao > 0 || (Array.isArray(at.reducao) && at.reducao[1] > 0)) return COR_ICONE.anil;
  if (at.critico >= 0.04 || (Array.isArray(at.critico) && at.critico[1] >= 0.04)) return COR_ICONE.violeta;
  if (at.dano > 0 || (Array.isArray(at.dano) && at.dano[1] > 0)) return COR_ICONE.rubro;
  if (at.vida > 0 || (Array.isArray(at.vida) && at.vida[1] > 0)) return COR_ICONE.aureo;
  const rec = obj.receita ? REGRAS.RECEITAS[obj.receita] : obj;
  const cor = (obj.visual && obj.visual.cor) || obj.cor || (rec && rec.visual && rec.visual.cor) || (rec && rec.cor) || 'neutro';
  return COR_ICONE[cor] || '#c9c4bc';
}

const SILHUETA_SLOT = {
  elmo: '<path d="M6 15v-3a6 6 0 0 1 12 0v3h-2.5v-2.5h-7V15H6zm3 0h6v3H9v-3z"/>',
  armadura: '<path d="M7 5l3-1h4l3 1 3 3-2 3-2-1v9H8v-9l-2 1-2-3 3-3z"/>',
  capa: '<path d="M8 4h8l3 15-4-2-3 2-3-2-4 2L8 4z"/>',
  botas: '<path d="M6 5h4v9h2v4H5v-3h1V5zm8 0h4v10h1v3h-7v-4h2V5z"/>',
  arma: '<path d="M17 4l3 3-9 9 2 2-1.5 1.5-2-2-2.5 2.5-2-2 2.5-2.5-2-2L8 12l2 2 9-9z"/>',
  secundaria: '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/>',
  anel: '<circle cx="12" cy="14" r="5.5" fill="none" stroke="currentColor" stroke-width="2.4"/><polygon points="12,4 15,7.5 12,10 9,7.5"/>',
  anel2: '<circle cx="12" cy="14" r="5.5" fill="none" stroke="currentColor" stroke-width="2.4"/><polygon points="12,4 15,7.5 12,10 9,7.5"/>',
  amuleto: '<path d="M7 4Q12 10 17 4" fill="none" stroke="currentColor" stroke-width="2"/><polygon points="12,9 16.5,14.5 12,20 7.5,14.5"/>',
};

function iconeSlotVazioHtml(slot, titulo = '') {
  const svg = SILHUETA_SLOT[slot] || '';
  return `<span class="icone-equip vazio" title="${titulo}"><svg viewBox="0 0 24 24" aria-hidden="true">${svg}</svg></span>`;
}

// Ícones SVG isolados por tipo de equipamento (mostra APENAS a peça: capa, elmo, botas, arma, etc. — nunca o boneco todo!)
const SVG_EQUIP_ISOLADO = {
  // Capas
  capaLonga:       (c) => `<path d="M8 4h8l4 16-5-2-3 2-3-2-5 2L8 4z" fill="${c}" stroke="#17120c" stroke-width="1.3"/><path d="M9 4h6l1 13-4 2-4-2 1-13z" fill="#fff" opacity="0.16"/><rect x="8" y="3.5" width="8" height="2.6" rx="1" fill="#d8b56a" stroke="#17120c" stroke-width="0.9"/>`,
  mantoPele:       (c) => `<path d="M7 5h10l4 15-6-2-3 2-3-2-6 2L7 5z" fill="${c}" stroke="#17120c" stroke-width="1.3"/><path d="M6 5.5c2-2 10-2 12 0l1 3.2c-3 1.3-11 1.3-14 0l1-3.2z" fill="#e6dcc8" stroke="#17120c" stroke-width="1.1"/><circle cx="12" cy="7.5" r="1.4" fill="#d8b56a"/>`,
  capaRasgada:     (c) => `<path d="M8 4h8l4 15-3-1-2 3-3-3-3 3-2-3-3 1L8 4z" fill="${c}" stroke="#17120c" stroke-width="1.3"/><path d="M9 4h6l2 12-5-2-5 2 2-12z" fill="#fff" opacity="0.18"/><polygon points="12,5 15,8 12,10 9,8" fill="#ffe08a" stroke="#17120c" stroke-width="0.9"/>`,
  // Elmos
  elmoFerro:       (c) => `<path d="M6 14v-3a6 6 0 0 1 12 0v3l-1.5 5H7.5L6 14z" fill="${c}" stroke="#17120c" stroke-width="1.3"/><path d="M8.5 11.5h7v2.4h-2.5v3.5h-2v-3.5H8.5v-2.4z" fill="#17120c"/><path d="M9 6.5a5 5 0 0 1 6 0" stroke="#fff" stroke-width="1.2" opacity="0.45" fill="none"/>`,
  elmoChifres:     (c) => `<path d="M4 5c-1 4 1 6 3 7M20 5c1 4-1 6-3 7" stroke="#e8dcc4" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M6.5 14v-2.5a5.5 5.5 0 0 1 11 0V14l-1.5 5H8l-1.5-5z" fill="${c}" stroke="#17120c" stroke-width="1.3"/><rect x="8.5" y="12" width="7" height="2.4" rx="0.8" fill="#17120c"/>`,
  elmoColosso:     (c) => `<path d="M12 2l2 4h-4l2-4z" fill="#ffd166" stroke="#17120c" stroke-width="0.9"/><path d="M5.5 13v-2a6.5 6.5 0 0 1 13 0v2l-1.8 7H7.3L5.5 13z" fill="${c}" stroke="#17120c" stroke-width="1.3"/><path d="M8 12h8v2h-3v4h-2v-4H8v-2z" fill="#17120c"/><path d="M7 9h10" stroke="#ffe08a" stroke-width="1.2"/>`,
  capuz:           (c) => `<path d="M12 3c5 0 7.5 4.5 7.5 10l-2 6H6.5l-2-6C4.5 7.5 7 3 12 3z" fill="${c}" stroke="#17120c" stroke-width="1.3"/><path d="M8.5 11.5c1-2 6-2 7 0l-1 5.5h-5l-1-5.5z" fill="#1b1512"/><path d="M12 3c2 2 3 5 3.5 8" stroke="#fff" stroke-width="1" opacity="0.3" fill="none"/>`,
  coroaAlada:      (c) => `<path d="M4 16l1.5-9 4 4L12 5l2.5 6 4-4L20 16H4z" fill="#e6c064" stroke="#17120c" stroke-width="1.2"/><rect x="4.5" y="15.5" width="15" height="3.2" rx="1" fill="#c89a38" stroke="#17120c" stroke-width="1.1"/><polygon points="12,9 14,12 12,15 10,12" fill="${c}" stroke="#17120c" stroke-width="0.8"/>`,
  // Armaduras
  couracaFerro:    (c) => `<path d="M7 4l3-1h4l3 1 3 3-2.5 3.5L16 9.5V20H8V9.5l-1.5 1L4 7l3-3z" fill="${c}" stroke="#17120c" stroke-width="1.3"/><path d="M9 8h6v5l-3 2.5L9 13V8z" fill="#fff" opacity="0.22"/><path d="M8 16h8" stroke="#17120c" stroke-width="1.4"/>`,
  placasEpicas:    (c) => `<path d="M6 4l4-1h4l4 1 3 3.5-3 3.5-1.5-1V20H7.5V10L6 11 3 7.5 6 4z" fill="${c}" stroke="#17120c" stroke-width="1.3"/><path d="M9 7h6v6l-3 3-3-3V7z" fill="#ffe08a" opacity="0.32"/><path d="M7.5 15h9M12 7v9" stroke="#ffe08a" stroke-width="1.2"/>`,
  armaduraColosso: (c) => `<path d="M4 6l4-2h8l4 2 1.5 4-3.5 2-1-1v9H7v-9l-1 1-3.5-2L4 6z" fill="${c}" stroke="#17120c" stroke-width="1.3"/><polygon points="12,7 15,11 12,15 9,11" fill="#ffd166" stroke="#17120c" stroke-width="1"/><path d="M7 16.5h10" stroke="#ffd166" stroke-width="1.5"/>`,
  gibao:           (c) => `<path d="M7 4h10l2.5 4-2 2.5-1.5-.5V20H8V10l-1.5.5-2-2.5L7 4z" fill="${c}" stroke="#17120c" stroke-width="1.3"/><path d="M12 5v15" stroke="#17120c" stroke-width="1.3"/><path d="M9.5 8.5h5M9.5 12h5M8 15.5h8" stroke="#d8b56a" stroke-width="1.2"/>`,
  mantoMago:       (c) => `<path d="M8 4h8l3 4-2 3-1-.5L18 20H6l2-9.5-1 .5-2-3 3-4z" fill="${c}" stroke="#17120c" stroke-width="1.3"/><path d="M10.5 4h3l1.5 16h-6L10.5 4z" fill="#ffe08a" opacity="0.28"/><polygon points="12,8 14,11 12,14 10,11" fill="#fff" opacity="0.65"/>`,
  // Botas
  botasFerro:      (c) => `<path d="M5 4h5v10l2 2v4H4v-4l1-2V4zm9 0h5v10l1 2v4h-8v-4l2-2V4z" fill="${c}" stroke="#17120c" stroke-width="1.2"/><path d="M5 9h5M14 9h5" stroke="#ffe08a" stroke-width="1.3"/>`,
  grevasColosso:   (c) => `<path d="M4.5 3h5.5v11l2 2v4.5H3.5V16l1-2V3zm9.5 0h5.5v11l1 2v4.5H12V16l2-2V3z" fill="${c}" stroke="#17120c" stroke-width="1.2"/><path d="M5 7h5M14 7h5M5 12h5M14 12h5" stroke="#ffd166" stroke-width="1.4"/>`,
  botasCouro:      (c) => `<path d="M5.5 5h4.5v9l2 2.5V20H4.5v-3.5l1-2V5zm8.5 0h4.5v9.5l1 2V20H12v-3.5l2-2.5V5z" fill="${c}" stroke="#17120c" stroke-width="1.2"/><path d="M5.5 6.5h4.5M14 6.5h4.5" stroke="#e6d2b0" stroke-width="1.5"/>`,
  botasTecido:     (c) => `<path d="M5 7h5v7.5l2 2V20H4v-3.5l1-2V7zm9 0h5v7.5l1 2V20h-8v-3.5l2-2V7z" fill="${c}" stroke="#17120c" stroke-width="1.2"/><circle cx="7.5" cy="11" r="1.2" fill="#ffe08a"/><circle cx="16.5" cy="11" r="1.2" fill="#ffe08a"/>`,
  // Armas
  espada:          (c) => `<polygon points="19,3 21,5 10,16 8,14" fill="${c}" stroke="#17120c" stroke-width="1.2"/><polygon points="19,3 21,5 11,15 10,14" fill="#fff" opacity="0.45"/><path d="M6 12l6 6M4.5 19.5l3.5-3.5" stroke="#d8b56a" stroke-width="2.4" stroke-linecap="round"/><circle cx="4.2" cy="19.8" r="1.5" fill="#ffe08a"/>`,
  montante:        (c) => `<polygon points="19.5,2 22,4.5 10.5,16 8,13.5" fill="${c}" stroke="#17120c" stroke-width="1.2"/><path d="M19.5 2L9.5 14" stroke="#fff" stroke-width="1.2" opacity="0.5"/><path d="M5 11l8 8M3.5 20.5l4.5-4.5" stroke="#ffd166" stroke-width="2.6" stroke-linecap="round"/>`,
  machado:         (c) => `<path d="M5 19L17 7" stroke="#8a5a34" stroke-width="2.6" stroke-linecap="round"/><path d="M13 5c4-2 7 0 8 4-2 2-5 3-7 2l-1-6z" fill="${c}" stroke="#17120c" stroke-width="1.2"/><path d="M19 6c1 2 1 3 .5 4.5" stroke="#fff" stroke-width="1.2" opacity="0.55" fill="none"/>`,
  alabarda:        (c) => `<path d="M5 20L18 4" stroke="#8a5a34" stroke-width="2.2" stroke-linecap="round"/><polygon points="18,2 21,6 16,8" fill="${c}" stroke="#17120c" stroke-width="1.1"/><path d="M14 8c3 0 5 2 5 5-2 1-4 1-5-1V8z" fill="${c}" stroke="#17120c" stroke-width="1.1"/>`,
  martelo:         (c) => `<path d="M5 19L15 9" stroke="#8a5a34" stroke-width="2.6" stroke-linecap="round"/><polygon points="11,6 15,2 22,9 18,13" fill="${c}" stroke="#17120c" stroke-width="1.3"/><path d="M13 5l6 6" stroke="#ffe08a" stroke-width="1.4" opacity="0.7"/>`,
  adagas:          (c) => `<polygon points="14,3 16,5 8,13 6,11" fill="${c}" stroke="#17120c" stroke-width="1.1"/><path d="M5 10l4 4M4 15l2.5-2.5" stroke="#d8b56a" stroke-width="1.8" stroke-linecap="round"/><polygon points="20,9 22,11 14,19 12,17" fill="${c}" stroke="#17120c" stroke-width="1.1"/><path d="M11 16l4 4M10 21l2.5-2.5" stroke="#d8b56a" stroke-width="1.8" stroke-linecap="round"/>`,
  arco:            (c) => `<path d="M7 4c9 2 12 6 10 16" fill="none" stroke="${c}" stroke-width="2.8" stroke-linecap="round"/><line x1="7" y1="4" x2="17" y2="20" stroke="#e6dcc4" stroke-width="1.2"/><line x1="5" y1="18" x2="19" y2="6" stroke="#d8b56a" stroke-width="1.8"/><polygon points="20,5 16.5,5.5 18.5,8.5" fill="#fff"/>`,
  cajado:          (c) => `<path d="M5 20L16 8" stroke="#8a5a34" stroke-width="2.4" stroke-linecap="round"/><circle cx="17.5" cy="6.5" r="4" fill="${c}" stroke="#ffe08a" stroke-width="1.4"/><circle cx="16.5" cy="5.5" r="1.4" fill="#fff" opacity="0.8"/>`,
  // Secundárias
  adagasPrismas:   (c) => `<path d="M4 20l4-4 7-11-2 9-5 4z" fill="${c}" stroke="#17120c" stroke-width="1.2"/><path d="M11 21l4-4 6-10-2 8-4 4z" fill="#eef4ff" stroke="#17120c" stroke-width="1.2"/><circle cx="8.5" cy="15.5" r="1.4" fill="#ffe680"/><circle cx="15" cy="17" r="1.4" fill="#ffe680"/>`,
  arcoZenite:      (c) => `<path d="M16 2.5C8 6 8 18 16 21.5" fill="none" stroke="${c}" stroke-width="2.7" stroke-linecap="round"/><path d="M15.5 3.5l2.5-1M15.5 20.5l2.5 1" stroke="#ffe680" stroke-width="1.8"/><line x1="16" y1="3" x2="16" y2="21" stroke="#c8f4ff" stroke-width="1.3"/><line x1="5" y1="12" x2="19.5" y2="12" stroke="#ffe680" stroke-width="1.7"/><polygon points="21,12 17,9.5 17,14.5" fill="#fff"/>`,
  cajadoPrisma:    (c) => `<line x1="6" y1="21" x2="15" y2="9" stroke="#d8c89c" stroke-width="2.4" stroke-linecap="round"/><circle cx="16.8" cy="7.2" r="4.8" fill="none" stroke="${c}" stroke-width="1.8"/><polygon points="16.8,3.2 19.6,7.2 16.8,11.2 14,7.2" fill="#ffe680" stroke="#17120c" stroke-width="0.9"/>`,
  capuzInquisidor: (c) => `<path d="M5 18C5 9 8.5 3.5 12 3c3.5.5 7 6 7 15l-3.5 2.5h-7L5 18z" fill="${c}" stroke="#17120c" stroke-width="1.3"/><path d="M7.5 10.5h9l-4.5 3.2z" fill="#e8d290" stroke="#17120c" stroke-width="1"/><polygon points="12,5 13.4,8.2 12,10.2 10.6,8.2" fill="#fff2a8"/>`,
  gibaoEpico:      (c) => `<path d="M4 6.5l4-2.5 4 2 4-2 4 2.5-2 4.5v9.5H6V11L4 6.5z" fill="${c}" stroke="#17120c" stroke-width="1.3"/><path d="M5.5 6.5L18.5 17" stroke="#e8c870" stroke-width="1.8"/><rect x="10.2" y="13.5" width="3.6" height="3" rx="0.6" fill="#ffe680" stroke="#17120c" stroke-width="0.9"/>`,
  mantoArcano:     (c) => `<path d="M5 5.5L9 3l3 2.5L15 3l4 2.5-1.5 5 2 10.5H4.5l2-10.5-1.5-5z" fill="${c}" stroke="#17120c" stroke-width="1.3"/><path d="M8.5 4.5l3.5 4 3.5-4" fill="none" stroke="#ffe680" stroke-width="1.6"/><polygon points="12,9.5 14,12.5 12,15.5 10,12.5" fill="#fff2a8"/>`,
  escudo:          (c) => `<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 10-4.3-2-7.5-5.5-7.5-10V6L12 3z" fill="${c}" stroke="#17120c" stroke-width="1.3"/><path d="M12 5.5l5 2v4c0 3-2 5.6-5 7.2-3-1.6-5-4.2-5-7.2v-4l5-2z" fill="#fff" opacity="0.18"/><path d="M12 6v13M7.5 11h9" stroke="#ffe08a" stroke-width="1.5"/>`,
  escudoTorre:     (c) => `<rect x="5" y="3" width="14" height="18" rx="3" fill="${c}" stroke="#17120c" stroke-width="1.3"/><rect x="7.5" y="5.5" width="9" height="13" rx="1.5" fill="none" stroke="#ffd166" stroke-width="1.4"/><polygon points="12,8 14.5,12 12,16 9.5,12" fill="#ffe08a"/>`,
  aljava:          (c) => `<path d="M8 7l8 2-3 12-7-2 2-12z" fill="${c}" stroke="#17120c" stroke-width="1.3"/><line x1="10" y1="3" x2="10" y2="8" stroke="#e6dcc4" stroke-width="1.5"/><line x1="13" y1="3.5" x2="12.5" y2="8.5" stroke="#e6dcc4" stroke-width="1.5"/><line x1="16" y1="4.5" x2="14.8" y2="9" stroke="#e6dcc4" stroke-width="1.5"/><path d="M7.5 13l7.5 2" stroke="#d8b56a" stroke-width="1.6"/>`,
  grimorio:        (c) => `<rect x="5" y="3.5" width="14" height="17" rx="2" fill="${c}" stroke="#17120c" stroke-width="1.3"/><line x1="8" y1="3.5" x2="8" y2="20.5" stroke="#17120c" stroke-width="1.4"/><polygon points="13.5,8.5 16,12 13.5,15.5 11,12" fill="#ffe08a" stroke="#17120c" stroke-width="0.9"/>`,
  orbe:            (c) => `<circle cx="12" cy="12" r="7.5" fill="${c}" stroke="#17120c" stroke-width="1.3"/><circle cx="9.5" cy="9.5" r="2.6" fill="#fff" opacity="0.65"/><ellipse cx="12" cy="12" rx="9" ry="3.2" fill="none" stroke="#ffe08a" stroke-width="1.2" transform="rotate(-25 12 12)"/>`,
  // Joias
  anel:            (c) => `<circle cx="12" cy="14" r="6.2" fill="none" stroke="#e0c278" stroke-width="2.6"/><circle cx="12" cy="14" r="6.2" fill="none" stroke="#17120c" stroke-width="0.7"/><polygon points="12,3 16,7.5 12,11 8,7.5" fill="${c}" stroke="#17120c" stroke-width="1"/><polygon points="12,3 16,7.5 12,8 10,6" fill="#fff" opacity="0.45"/>`,
  amuleto:         (c) => `<path d="M6.5 3.5 Q12 11 17.5 3.5" fill="none" stroke="#e0c278" stroke-width="2"/><polygon points="12,8.5 17.5,14.5 12,21 6.5,14.5" fill="${c}" stroke="#e0c278" stroke-width="1.6"/><polygon points="12,8.5 17.5,14.5 12,15 9.5,12" fill="#fff" opacity="0.45"/>`,
};

// As miniaturas das peças PX (quase 800 KB) só baixam depois que o jogador entrou no mundo, ou na primeira vez que alguma aparece.
// Até chegarem, a peça fica com a moldura vazia; depois todas as que estão na tela são preenchidas.
const MINIATURAS = {
  pedido: null,
  carregar() {
    return this.pedido ||= new Promise((ok) => {
      const s = document.createElement('script');
      s.src = 'src/icones-colecoes.js?v=b146';
      s.onload = () => { this.preencher(); ok(true); };
      s.onerror = () => { s.remove(); setTimeout(() => { this.pedido = null; }, 3000); ok(false); };
      document.head.append(s);
    });
  },
  preencher() {
    document.querySelectorAll('img[data-px]').forEach((i) => {
      const png = globalThis.ICONES_PRISMA?.[i.dataset.px];
      if (png) i.src = 'data:image/png;base64,' + png;
      i.removeAttribute('data-px');
    });
  },
};

function iconeEquipamentoHtml(obj) {
  const px=obj?.codigo||obj?.referenciaPX, png=globalThis.ICONES_PRISMA?.[px];
  if(!png&&!globalThis.ICONES_PRISMA&&/^PX\d+$/.test(px||'')){
    MINIATURAS.carregar();
    return '<span class="icone-equip svg rar-'+(obj.raridade||'')+(obj.aprimoramento>=5?' aprim-5':'')+'" style="--c:'+corItemHex(obj)+'"><img data-px="'+px+'" style="width:100%;height:100%;object-fit:contain;image-rendering:pixelated" alt=""></span>';
  }
  if(png) return '<span class="icone-equip svg rar-'+(obj.raridade||'')+(obj.aprimoramento>=5?' aprim-5':'')+'" style="--c:'+corItemHex(obj)+'"><img loading="lazy" style="width:100%;height:100%;object-fit:contain;image-rendering:pixelated" alt="" src="data:image/png;base64,'+png+'"></span>';
  const rec = obj && obj.receita ? REGRAS.RECEITAS[obj.receita] : obj;
  const vis = (obj && obj.visual) || (rec && rec.visual);
  const slot = (obj && obj.slot) || (rec && rec.slot);
  const cor = corItemHex(obj);
  // o desenho da peça que o personagem veste (arte/itens.js); joias são achadas pelo nome de fábrica
  const fonte = rec || REGRAS.RELIQUIAS[obj?.reliquia] || obj;
  const linha = ITENS_ARTE.linhas[vis?.id] ?? ITENS_ARTE.linhas[(REGRAS.RELIQUIAS[obj?.reliquia] || fonte)?.nome];
  if (linha !== undefined) {
    const col = Math.max(0, ITENS_ARTE.colunas.indexOf(REGRAS.RUNAS_ITEM[obj?.runa]?.cor || obj?.matiz || 'neutro'));
    const apr = obj?.aprimoramento || 0;
    return `<span class="icone-equip peca${obj?.raridade ? ` rar-${obj.raridade}` : ''}${apr >= 5 ? ' aprim-5' : apr >= 3 ? ' aprim-3' : ''}" style="--c:${cor}"><i style="background-position:${col * 100 / (ITENS_ARTE.colunas.length - 1)}% ${linha * 100 / (Object.keys(ITENS_ARTE.linhas).length - 1)}%"></i></span>`;
  }
  const chaveVis = vis && vis.id;
  const fn = (chaveVis && SVG_EQUIP_ISOLADO[chaveVis])
    || (slot === 'anel' && SVG_EQUIP_ISOLADO.anel)
    || (slot === 'amuleto' && SVG_EQUIP_ISOLADO.amuleto)
    || (slot === 'capa' && SVG_EQUIP_ISOLADO.capaLonga)
    || (slot === 'elmo' && SVG_EQUIP_ISOLADO.elmoFerro)
    || (slot === 'armadura' && SVG_EQUIP_ISOLADO.couracaFerro)
    || (slot === 'botas' && SVG_EQUIP_ISOLADO.botasCouro)
    || (slot === 'arma' && SVG_EQUIP_ISOLADO.espada)
    || (slot === 'secundaria' && SVG_EQUIP_ISOLADO.escudo);
  if (fn) {
    const rarCls = obj && obj.raridade ? ` rar-${obj.raridade}` : '';
    const apr = (obj && obj.aprimoramento) || 0;
    const aprCls = apr >= 5 ? ' aprim-5' : apr >= 3 ? ' aprim-3' : '';
    return `<span class="icone-equip svg${rarCls}${aprCls}" style="--c:${cor}"><svg viewBox="0 0 24 24" aria-hidden="true">${fn(cor)}</svg></span>`;
  }
  return iconeSlotVazioHtml(slot);
}

// Comparador de atributos: item selecionado (ou média de receita) vs item atualmente equipado no mesmo slot
function compararItensHtml(novo, equipado) {
  if (!novo) return '';
  if (!equipado) return '<div class="comp-item vazio">✦ Slot vazio — equipa direto sem substituir nada.</div>';
  if (novo.id && equipado.id && novo.id === equipado.id) return '<div class="comp-item mesmo">✓ Este item já está equipado.</div>';
  const extrair = (obj) => {
    const out = {};
    for (const [k, v] of Object.entries(obj.atributos || {})) {
      if (Array.isArray(v)) out[k] = (v[0] + v[1]) / 2;
      else out[k==='matiz'&&obj.matiz?'cor_'+obj.matiz:k] = REGRAS.valorItem ? REGRAS.valorItem(obj, k) : v;
    }
    return out;
  };
  const aNovo = extrair(novo), aEq = extrair(equipado);
  const chaves = [...new Set([...Object.keys(aNovo), ...Object.keys(aEq)])];
  const fmt = (k, d) => {
    const s = d > 0 ? '+' : '';
    if (k === 'dano') return `${s}${(d * 100).toFixed(1).replace('.0', '')}% dano`;
    if (k === 'critico') return `${s}${(d * 100).toFixed(1).replace('.0', '')}% crit`;
    if (k === 'reducao') return `${s}${(d * 100).toFixed(1).replace('.0', '')}% def`;
    if (k === 'vida') return `${s}${Math.round(d)} vida`;
    if (k === 'energia') return `${s}${Math.round(d)} EN`;
    if (k === 'vidaPct' || k === 'xpPct') return `${s}${Math.round(d * 100)}% ${k === 'xpPct' ? 'XP' : 'vida'}`;
    if(k.startsWith('cor_'))return s+Math.round(d)+' '+REGRAS.INFO_MATIZ[k.slice(4)].nome;
    if (k === 'matiz') return `${s}${Math.round(d)} matiz`;
    return `${s}${Math.round(d)} ${k}`;
  };
  const chips = [];
  for (const k of chaves) {
    const d = (aNovo[k] || 0) - (aEq[k] || 0);
    if (Math.abs(d) < 0.0005) continue;
    chips.push(`<span class="${d > 0 ? 'comp-up' : 'comp-down'}">${d > 0 ? '▲' : '▼'} ${fmt(k, d)}</span>`);
  }
  const eqNome = `${equipado.nome}${equipado.aprimoramento ? ' +' + equipado.aprimoramento : ''}`;
  return `<div class="comp-item"><small>vs <b>${eqNome}</b>:</small> ${chips.length ? chips.join(' ') : '<span class="comp-eq">≈ equivalente</span>'}</div>`;
}

// ---------- Oficinas (Ferreiro, Escultor, Alfaiate) ----------

function textoCusto(p, custo) {
  return Object.entries(custo).map(([m, q]) => {
    const tem = p.inventario.materiais[m] || 0;
    return `<span class="${tem >= q ? 'ok' : 'falta'}">${q} ${REGRAS.MATERIAIS[m].nome} (${tem})</span>`;
  }).join(' · ');
}

function textoFaixa(r) {
  return Object.entries(r.atributos).map(([k, [a, b]]) => {
    if (k === 'dano') return `+${Math.round(a * 100)} a ${Math.round(b * 100)}% dano`;
    if (k === 'vida') return `+${a} a ${b} vida`;
    if (k === 'critico') return `+${Math.round(a * 100)} a ${Math.round(b * 100)}% crítico`;
    if (k === 'reducao') return `-${Math.round(a * 100)} a ${Math.round(b * 100)}% dano recebido`;
    if (k === 'matiz') return `+${a} a ${b} pontos na sua matiz principal`;
    return k;
  }).join(', ');
}

function etiquetaNivelEquipHtml(obj, nivelJogador) {
  if (!REGRAS.nivelRequeridoEquip) return '';
  const req = REGRAS.nivelRequeridoEquip(obj);
  const ok = !nivelJogador || nivelJogador >= req;
  return `<span class="tag-nivel-equip ${ok ? 'ok' : 'bloq'}" title="${ok ? `Nível requerido: ${req}` : `Precisa de nível ${req} para equipar`}">Nv ${req}</span>`;
}

function blocoResetPontosHtml(p) {
  const custo = REGRAS.custoResetPontos ? REGRAS.custoResetPontos(p) : 30;
  const usados = REGRAS.MATIZES.reduce((s, m) => s + ((p.matizes && p.matizes[m]) || 0), 0);
  const moedas = (p.inventario && p.inventario.moedas) || 0;
  const pode = usados > 0 && moedas >= custo;
  return `<div class="box-reset-pontos">
    <div><b>🔄 Resetar Pontos de Matiz</b><small>${usados} ponto(s) investido(s) · Custo: <b>${custo} moedas</b>${p.estado_servidor?.ramo ? ' · a subclasse não muda' : ''}</small></div>
    <button type="button" data-reset-pontos ${pode ? '' : 'disabled'} title="${usados <= 0 ? 'Nenhum ponto investido' : (moedas < custo ? `Precisa de ${custo} moedas` : `Devolver ${usados} pontos por ${custo} moedas`)}">Resetar (${custo} 🪙)</button>
  </div>`;
}

function etiquetaTipoEquipHtml(obj, classeJogador) {
  if (!REGRAS.tipoEquipDe) return '';
  const tipo = REGRAS.tipoEquipDe(obj);
  const info = REGRAS.TIPOS_EQUIP?.[tipo];
  if (!info) return '';
  const bloq = classeJogador ? REGRAS.motivoBloqueioEquip(classeJogador, obj) : null;
  const classesTxt = tipo === 'livre'
    ? 'Todas'
    : (REGRAS.classesDoTipo ? REGRAS.classesDoTipo(tipo).map((c) => REGRAS.CLASSES[c]?.nome || c).join('/') : '');
  const label = tipo === 'livre' ? 'Livre' : `${info.curto}${classesTxt ? ` · ${classesTxt}` : ''}`;
  return `<span class="tag-tipo-equip ${bloq ? 'bloq' : 'ok'}" title="${bloq || `Compatível: ${info.nome}`}">${label}</span>`;
}

// Loja da Mercadora Ilsa: compra poções e materiais
function abrirLoja(cena) {
  if (cena.emCombate) return;
  if (typeof fecharPaineisLaterais === 'function') fecharPaineisLaterais();
  else document.querySelectorAll('.painel-lateral').forEach((p) => p.remove());
  const painel = document.createElement('div');
  painel.id = 'painel-loja';
  painel.className = 'painel-lateral';
  document.body.appendChild(painel);
  let msg = '';
  const chaveTut = 'kromatike_tut_npc_loja';
  let verTut = (() => { try { return !localStorage.getItem(chaveTut); } catch (_) { return true; } })();
  const desenhar = () => {
    const p = cena.personagem, inv = p.inventario, preco = REGRAS.PRECOS.pocao;
    const mats = Object.entries(inv.materiais || {}).filter(([m, q]) => q > 0 && REGRAS.VENDA[m]);
    const blocoTut = verTut ? `
      <div class="tutorial-npc">
        <div class="tut-topo"><b>📖 Guia da Mercadora</b><button type="button" class="tut-ok" data-fechar-tut>Entendi</button></div>
        <ol class="tut-passos">
          <li><b>Poções de vida:</b> leve sempre algumas antes de entrar em dungeons ou chefes. Cada poção cura <b>${Math.round(REGRAS.POCAO.cura * 100)}% da vida</b> na luta (2 EN, até ${REGRAS.POCAO.maxPorLuta} por combate).</li>
          <li><b>Vender sobras:</b> minere veios e derrote monstros; venda apenas materiais que não vai usar para construir nas 5 oficinas da praça.</li>
          <li><b>Oficinas ao lado:</b> <b>Ferreiro</b> (espadas, martelos e adagas), <b>Armoreiro Torin</b> (armadura pesada e escudos), <b>Escultor Gael</b> (arcos, cajados e orbes), <b>Artesã Lira</b> (couro, tecido e capas) e <b>Joalheira Vera</b> (anéis e amuletos).</li>
        </ol>
      </div>` : '';
    painel.innerHTML = `
      <div class="cabeca">
        <div><b>Mercadora Ilsa</b><small>"Poções frescas. Compro o que você tirar do chão."</small></div>
        <div class="cabeca-acoes">
          <button type="button" class="btn-tut" data-toggle-tut title="Ver ou ocultar guia">📖 Guia</button>
          <button class="fechar" aria-label="Fechar">×</button>
        </div>
      </div>
      <section class="px-contratos">

        ${'<b>Missões do dia</b><small>Contam sozinhas · trocam à meia-noite de Brasília · também em Missões</small>'+REGRAS.contratos(p).map(t=>'<div>'+t.nome+' · '+t.feito+'/'+t.meta+'<small>'+t.moedas+' moedas · 1 gota de cor · '+t.xp+' XP</small><button data-dia="'+t.dia+'" data-tarefa="'+t.id+'" '+(t.pago||t.feito<t.meta?'disabled':'')+'>'+(t.pago?'Entregue':t.feito===t.meta?'Receber':'Em curso')+'</button></div>').join('')}
      </section>
      ${blocoTut}
      <div class="bolsa"><span class="moeda"></span><b>${inv.moedas || 0}</b> moedas <span class="sep">·</span> <b>${inv.pocoes || 0}</b> poções</div>
      <h4>Comprar</h4>
      <div class="receita"><div><b>${REGRAS.POCAO.nome}</b> <small>${preco} moedas</small></div>
        <small>Cura ${Math.round(REGRAS.POCAO.cura * 100)}% da vida, dentro e fora da luta. Gasta ${REGRAS.POCAO.custo} de energia. Até ${REGRAS.POCAO.maxPorLuta} por luta.</small>
        <div class="botoes-loja">${[1, 5].map((q) => `<button data-comprar="${q}" ${(inv.moedas || 0) < preco * q ? 'disabled' : ''}>Comprar ${q} (${preco * q})</button>`).join('')}</div></div>
      <h4>Vender materiais</h4>
      ${mats.length ? mats.map(([m, q]) => `<div class="receita"><div><b>${REGRAS.MATERIAIS[m].nome}</b> <small>você tem ${q} · ${REGRAS.VENDA[m]} cada</small></div>
        <div class="botoes-loja"><button data-vender="${m}" data-qtd="1">Vender 1</button><button data-vender="${m}" data-qtd="${q}">Vender todos (${REGRAS.VENDA[m] * q})</button></div></div>`).join('') : '<p class="vazio">Você não tem materiais para vender. Monstros e veios dão materiais.</p>'}
      <h4>Vender equipamentos (Bolsa)</h4>
      ${(() => {
        const eqSet = new Set(Object.values(p.equipados || {}));
        const vend = (inv.itens || []).filter((it) => !eqSet.has(it.id) && !it.presente);
        if (!vend.length) return '<p class="vazio">Nenhum equipamento livre na bolsa para vender.</p>';
        return vend.map((it) => {
          const val = REGRAS.valorVendaItem(it);
          return `<div class="receita com-icone ${it.raridade || ''}">
            ${iconeEquipamentoHtml(it)}
            <div class="receita-corpo">
              <div><b>${it.nome}${it.aprimoramento ? ' +' + it.aprimoramento : ''}</b> <small>${REGRAS.SLOTS[it.slot] || it.slot}</small></div>
              <small>${REGRAS.descreverItem(it)}</small>
              <button type="button" data-vender-item="${it.id}">Vender (${val} 🪙)</button>
            </div>
          </div>`;
        }).join('');
      })()}
      <h4>Treinamento (Base da Cidade)</h4>
      ${blocoResetPontosHtml(p)}
      <p class="aviso-painel">${msg}</p>`;

    painel.querySelectorAll('[data-tarefa]').forEach(b=>b.onclick=()=>agir('contrato',{id:Number(b.dataset.tarefa),dia:b.dataset.dia}));
    painel.querySelector('.fechar').onclick = () => painel.remove();
    painel.querySelector('[data-toggle-tut]').onclick = () => { verTut = !verTut; desenhar(); };
    const fTut = painel.querySelector('[data-fechar-tut]');
    if (fTut) fTut.onclick = () => { verTut = false; try { localStorage.setItem(chaveTut, '1'); } catch (_) {} desenhar(); };
    painel.querySelectorAll('[data-comprar]').forEach((b) => b.onclick = () => agir('comprar', { item: 'pocao', qtd: Number(b.dataset.comprar) }));
    painel.querySelectorAll('[data-vender]').forEach((b) => b.onclick = () => agir('vender', { material: b.dataset.vender, qtd: Number(b.dataset.qtd) }));
    painel.querySelectorAll('[data-vender-item]').forEach((b) => b.onclick = () => {
      if (confirm('Vender este equipamento por moedas?')) agir('venderItem', { item: b.dataset.venderItem });
    });
    painel.querySelector('[data-reset-pontos]')?.addEventListener('click', () => {
      const custo = REGRAS.custoResetPontos(p);
      if (confirm(`Resetar todos os seus pontos de matiz por ${custo} moedas?`)) agir('redistribuir', { npc: true });
    });
  };
  const agir = async (acao, dados) => {
    painel.querySelectorAll('button').forEach((b) => b.disabled = true);
    const r = await SERVIDOR.acao(cena, acao, dados);
    msg = r.erro ? r.erro : acao === 'contrato'?r.resposta.mensagem:acao === 'comprar' ? `Comprou ${dados.qtd} poção(ões).` : acao === 'venderItem' ? `Vendeu ${r.resposta.nome} por ${r.resposta.ganho} moedas.` : acao === 'redistribuir' ? `Pontos resetados! ${r.resposta.devolvidos} ponto(s) devolvidos por ${r.resposta.custo} moedas.` : `Vendeu e ganhou ${r.resposta.ganho} moedas.`;
    cena.salvarProgresso();
    cena.atualizarHud();
    desenhar();
  };
  desenhar();
}

function abrirFerraria(cena) { abrirOficina(cena, 'ferreiro'); }

function montarEngaste(painel,cena,desenhar) {
  const raiz=painel.querySelector('[data-forja-runa]');
  if(!raiz)return;
  const p=cena.personagem, inv=p.inventario;
  const itens=inv.itens.filter(i=>i.generalista);
  const runas=Object.entries(REGRAS.RUNAS_ITEM).filter(([id])=>inv.materiais[id]>0);
  const estado=painel.selecaoRuna||={item:'',runa:'',aberto:false};
  const item=itens.find(i=>i.id===estado.item);
  const opcao=runas.find(([id])=>id===estado.runa);
  const runa=opcao?.[1],atual=REGRAS.RUNAS_ITEM[item?.runa];
  const mostrar=()=>montarEngaste(painel,cena,desenhar);
  const resumo=i=>descricaoDesmonte(i)+(Object.values(p.equipados).includes(i.id)?' · equipado':'');
  const pedra=r=>'<i style="color:'+COR_ICONE[r.cor]+'">◆</i>';
  const linha=(i,rotulo)=>'<small><strong>'+rotulo+'</strong> '+REGRAS.descreverItem(i)+'</small>';
  raiz.innerHTML='<button class="px-abrir" aria-expanded="'+estado.aberto+'">◆ Engastar runas <span>'+(estado.aberto?'−':'+')+'</span></button>';
  raiz.querySelector('button').onclick=()=>{estado.aberto=!estado.aberto;mostrar()};
  if(!estado.aberto)return;
  raiz.insertAdjacentHTML('beforeend','<div class="px-encaixes"><button data-espaco="item">'+(item?iconeEquipamentoHtml(item):'<i>＋</i>')+'<b>'+(item?resumo(item):'Escolher peça')+'</b></button><span>＋</span><button data-espaco="runa">'+(runa?pedra(runa):'<i>◇</i>')+'<b>'+(runa?runa.nome:'Escolher runa')+'</b></button></div><div class="px-escolhas"></div><div class="px-previa"></div>');
  const escolhas=raiz.querySelector('.px-escolhas'),previa=raiz.querySelector('.px-previa');
  function listar(tipo){
    escolhas.innerHTML='';
    const pecas=tipo==='item',lista=pecas?itens:runas;
    if(!lista.length)escolhas.textContent=pecas?'Nenhuma peça compatível.':'Sem runas na bolsa. Procure as masmorras de cor.';
    for(const obj of lista){
      const b=document.createElement('button');b.type='button';
      b.innerHTML=pecas?iconeEquipamentoHtml(obj)+'<span>'+resumo(obj)+'<small>'+(REGRAS.RARIDADES[obj.raridade]?.nome||'Oficina')+' · '+(REGRAS.RUNAS_ITEM[obj.runa]?.nome||'Encaixe livre')+'</small></span>':pedra(obj[1])+'<span>'+obj[1].nome+' ×'+inv.materiais[obj[0]]+'<small>'+REGRAS.descreverBonus(obj[1].bonus)+'</small></span>';
      b.onclick=()=>{estado[tipo]=pecas?obj.id:obj[0];mostrar()};
      escolhas.append(b);
    }
  }
  raiz.querySelectorAll('[data-espaco]').forEach(b=>b.onclick=()=>listar(b.dataset.espaco));
  if(!item)listar('item');else if(!runa)listar('runa');
  const trocar=item&&runa&&item.runa!==estado.runa;
  previa.innerHTML=(item?linha(item,'Atual'):'')+(trocar?linha(REGRAS.aplicarRuna(item,estado.runa),'Depois'):'')+
    (atual?'<small>A runa atual volta para a bolsa ao trocar ou retirar.</small>':'')+
    '<button data-aplicar '+(trocar?'':'disabled')+'>'+(atual?'Trocar runa':'Engastar')+'</button>'+(atual?' <button data-retirar>Retirar runa</button>':'')+
    '<small>Masmorras de cor · pequena até Nv 19, média do 20 ao 39 e grande do 40 em diante, conforme o inimigo. Chefes sempre deixam uma runa.</small><small role="status"></small>';
  async function aplicar(id){
    painel.querySelectorAll('button:not(.fechar)').forEach(b=>b.disabled=true);
    const resp=await SERVIDOR.acao(cena,'engastar',{oficina:'ferreiro',item:item.id,runa:id});
    if(!resp.erro){estado.runa='';cena.salvarProgresso();cena.atualizarHud()}
    if(!painel.isConnected)return;
    desenhar();
    painel.querySelector('[data-forja-runa] [role=status]').textContent=resp.erro||(id?'Runa engastada.':'Runa devolvida à bolsa.');
  }
  previa.querySelector('[data-aplicar]').onclick=()=>aplicar(estado.runa);
  previa.querySelector('[data-retirar]')?.addEventListener('click',()=>aplicar(null));
}

function descricaoDesmonte(it) {
  const refino = it.aprimoramento ? ' +' + it.aprimoramento : '';
  return it.nome + refino + ' · Nv ' + REGRAS.nivelRequeridoEquip(it);
}

// Janela da peça pronta: aparece ao produzir ou aprimorar, com o que ela dá e o botão de equipar na hora.
function mostrarPecaPronta(cena, { titulo, item, antes = '', nota = '', aoFechar }) {
  document.getElementById('modal-peca')?.remove();
  const p = cena.personagem, eq = p.equipados || {};
  const vestida = Object.values(eq).includes(item.id);
  const idAtual = item.slot === 'anel' && !(eq.anel && eq.anel2) ? null : eq[item.slot];
  const atual = idAtual && (p.inventario?.itens || []).find((i) => i.id === idAtual);
  const bloqueio = REGRAS.motivoBloqueioEquip(p, item);
  const rar = item.raridade && REGRAS.RARIDADES[item.raridade];
  const modal = document.createElement('div');
  modal.id = 'modal-peca';
  modal.className = 'modal-detalhe-item';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-label', titulo);
  modal.innerHTML = `
    <div class="detalhe-caixa pronta">
      <h2>${titulo}</h2>
      <div class="detalhe-icone">${iconeEquipamentoHtml(item)}</div>
      <h3>${item.nome}${item.aprimoramento ? ` +${item.aprimoramento}` : ''}</h3>
      <small>${rar ? rar.nome + ' · ' : ''}${REGRAS.SLOTS[item.slot] || item.slot} · Nv ${REGRAS.nivelRequeridoEquip(item)}</small>
      <p class="detalhe-atributos">${REGRAS.descreverItem(item)}</p>
      ${antes ? `<small>Antes: ${antes}</small>` : vestida || bloqueio ? '' : compararItensHtml(item, atual)}
      ${nota ? `<small>${nota}</small>` : ''}
      ${bloqueio && !vestida ? `<small class="falta">${bloqueio}</small>` : ''}
      <div class="detalhe-acoes">
        <button type="button" data-continuar>Continuar</button>
        ${vestida || bloqueio ? '' : '<button type="button" class="destaque" data-equipar-ja>Equipar agora</button>'}
      </div>
    </div>`;
  document.body.appendChild(modal);
  const fechar = () => { modal.remove(); aoFechar?.(); };
  modal.querySelector('[data-continuar]').onclick = fechar;
  modal.onclick = (ev) => { if (ev.target === modal) fechar(); };
  modal.onkeydown = (ev) => { ev.stopPropagation(); if (ev.key === 'Escape') fechar(); };
  modal.querySelector('[data-equipar-ja]')?.addEventListener('click', async (ev) => {
    ev.target.disabled = true; ev.target.textContent = 'Equipando...';
    const r = await SERVIDOR.acao(cena, 'equipar', { item: item.id });
    if (r.erro) { ev.target.textContent = r.erro; return; }
    cena.salvarProgresso(); cena.atualizarHud();
    fechar();
  });
  (modal.querySelector('.destaque') || modal.querySelector('[data-continuar]')).focus({ preventScroll: true });
}

function abrirOficina(cena, oficina = 'ferreiro') {
  if (cena.emCombate) return;
  if (typeof fecharPaineisLaterais === 'function') fecharPaineisLaterais();
  else document.querySelectorAll('.painel-lateral').forEach((p) => p.remove());
  const info = REGRAS.OFICINAS[oficina] || REGRAS.OFICINAS.ferreiro;
  const painel = document.createElement('div');
  painel.id = 'painel-ferraria';
  painel.className = 'painel-lateral';
  document.body.appendChild(painel);
  let msg = '';
  let filtro = 'classe'; // 'classe' | 'todas'
  const chaveTut = 'kromatike_tut_npc_' + oficina;
  let verTut = (() => {
    try {
      const visto = localStorage.getItem(chaveTut);
      const pr0 = cena.personagem?.profissoes?.[oficina];
      return !visto && (!pr0 || (pr0.nivel <= 1 && pr0.xp === 0));
    } catch (_) { return true; }
  })();

  const desenhar = () => {
    const p = cena.personagem;
    const pr = p.profissoes[oficina] || { nivel: 1, xp: 0 };
    const profClasse = REGRAS.PROFICIENCIA_CLASSE?.[p.classe];
    const nomeClasse = REGRAS.CLASSES?.[p.classe]?.nome || p.classe;

    const todasOficina = Object.entries(REGRAS.RECEITAS)
      .filter(([, r]) => !r.oculta && (r.oficina || 'ferreiro') === oficina)
      .sort((a, b) => REGRAS.nivelRequeridoEquip(a[1]) - REGRAS.nivelRequeridoEquip(b[1]) || a[1].slot.localeCompare(b[1].slot) || a[1].nome.localeCompare(b[1].nome));
    const compativeis = todasOficina.filter(([, r]) => !REGRAS.motivoBloqueioEquip || !REGRAS.motivoBloqueioEquip(p, r, true));
    const listaExibir = filtro === 'todas' ? todasOficina : compativeis;

    const receitas = listaExibir.map(([id, r]) => {
      const bloqClasse = REGRAS.motivoBloqueioEquip ? REGRAS.motivoBloqueioEquip(p, r, true) : null;
      const erro = REGRAS.podeForjar(p, id);
      const bloqueada = !!bloqClasse;
      const cj = r.conjunto && REGRAS.CONJUNTOS[r.conjunto];
      const eqAtual = p.equipados?.[r.slot] ? p.inventario.itens.find((i) => i.id === p.equipados[r.slot]) : null;
      return `<div class="receita com-icone ${bloqueada ? 'bloqueada' : ''} ${bloqClasse ? 'incompativel' : ''}">
        ${iconeEquipamentoHtml(r)}
        <div class="receita-corpo">
          <div><b>${r.nome}</b> ${etiquetaNivelEquipHtml(r, p.nivel)} ${etiquetaTipoEquipHtml(r, p.classe)} <small>${REGRAS.SLOTS[r.slot]}</small>${cj ? ` <small class="tag-conjunto">◆ ${cj.nome}</small>` : ''}</div>
          <small>${textoFaixa(r)}</small>
          ${!bloqClasse ? compararItensHtml(r, eqAtual) : ''}
          <small class="custo">${textoCusto(p, r.custo)}</small>
          ${bloqClasse
            ? `<small class="aviso-classe">⛔ ${bloqClasse}</small>`
            : `<button data-forjar="${id}" ${erro ? 'disabled' : ''} title="${erro || ''}">${info.verbo}</button>`}
        </div>
      </div>`;
    }).join('') || `
      <div class="vazio-oficina">
        <b>Nenhuma receita desta oficina é usável por ${nomeClasse}.</b>
        <p>${info.dicaClasse?.[p.classe] || info.desc}</p>
        <button type="button" data-filtro="todas">Ver catálogo completo (${todasOficina.length})</button>
      </div>`;

    const itensDaOficina = p.inventario.itens.filter((it) => {
      const rec = REGRAS.RECEITAS[it.receita];
      return !it.presente && (it.oficina || (rec && rec.oficina) || 'ferreiro') === oficina;
    });
    const itens = itensDaOficina.map((it) => {
      const max = (it.aprimoramento || 0) >= REGRAS.APRIMORAMENTO_MAX;
      const custo = max ? null : REGRAS.custoAprimorar(it);
      const rar = it.raridade && REGRAS.RARIDADES?.[it.raridade];
      const tagRar = rar ? ` <span class="tag-raridade ${it.raridade}" style="--rc:${rar.cor}">★ ${rar.nome}</span>` : '';
      return `<div class="receita com-icone ${it.raridade || ''}">
        ${iconeEquipamentoHtml(it)}
        <div class="receita-corpo">
          <div><b>${it.nome}${it.aprimoramento ? ' +' + it.aprimoramento : ''}</b>${tagRar} ${etiquetaNivelEquipHtml(it, p.nivel)} ${etiquetaTipoEquipHtml(it, p.classe)} <small>${REGRAS.SLOTS[it.slot]}</small></div>
          <small>${REGRAS.descreverItem(it)}</small>
          ${max ? '<small>Aprimoramento máximo.</small>' : `<small class="custo">${textoCusto(p, custo)}</small>`}
          <button data-aprimorar="${it.id}" ${max || !REGRAS.temMateriais(p, custo || {}) ? 'disabled' : ''}>Aprimorar</button>
        </div>
      </div>`;
    }).join('') || `<p class="nota">Nenhum item desta oficina ainda. Produza o primeiro acima ou traga Relíquias dropadas.</p>`;

    // Progresso vivo do tutorial de construção
    const temMat = Object.values(p.inventario?.materiais || {}).some((q) => q > 0);
    const jaProduziu = pr.nivel > 1 || pr.xp > 0 || itensDaOficina.length > 0;
    const jaEquipou = Object.keys(p.equipados || {}).length > 0;
    const jaAprimorou = (p.inventario?.itens || []).some((i) => (i.aprimoramento || 0) > 0);
    const blocoTut = verTut ? `
      <div class="tutorial-npc">
        <div class="tut-topo"><b>📖 Tutorial de Construção · ${info.npc}</b><button type="button" class="tut-ok" data-fechar-tut>Entendi</button></div>
        <p class="tut-esp"><b>Especialidade:</b> ${info.especialidade || info.desc}</p>
        <ol class="tut-passos">
          <li class="${temMat ? 'feito' : ''}"><b>Reúna materiais:</b> ${info.ondeMateriais || 'Minere veios clicando neles e derrote monstros pelo mapa.'}</li>
          <li class="${jaProduziu ? 'feito' : ''}"><b>${info.verbo} o item:</b> confira os ingredientes (<span class="ok">verde = tem</span> · <span class="falta">vermelho = falta</span>). Cada peça sorteia os atributos dentro da faixa exibida.</li>
          <li class="${jaEquipou ? 'feito' : ''}"><b>Equipe na Bolsa (B):</b> itens prontos vão para sua mochila. Cada classe só usa seu tipo de arma e roupa — combine 2 a 4 peças do mesmo <b>◆ Conjunto</b> para ganhar bônus extras!</li>
          <li class="${jaAprimorou ? 'feito' : ''}"><b>Aprimore até +${REGRAS.APRIMORAMENTO_MAX}:</b> use a seção <b>Aprimorar</b> abaixo para fortalecer equipamentos produzidos ou <b>Relíquias</b> dropadas em +8% por nível.</li>
        </ol>
      </div>` : '';

    const bannerClasse = profClasse ? `
      <div class="banner-classe-oficina">
        <b>Limites de ${nomeClasse}:</b> ${profClasse.resumo} <small>(+ Capas, Anéis e Amuletos)</small>
        <small class="dica-npc">${info.dicaClasse?.[p.classe] || ''}</small>
      </div>` : '';

    painel.innerHTML = `
      <div class="cabeca">
        <div><h2>${info.npc}</h2><small>${info.nome} · Ordenado por nível · Sem nível de craft (use Minerador para coletar)</small></div>
        <div class="cabeca-acoes">
          <button type="button" class="btn-tut ${verTut ? 'ativa' : ''}" data-toggle-tut title="Abrir ou ocultar tutorial de construção">📖 Tutorial</button>
          <button class="fechar" aria-label="Fechar">×</button>
        </div>
      </div>
      ${oficina==='ferreiro'?'<section data-forja-runa></section>':''}
      ${blocoTut}
      ${bannerClasse}
      <p class="msg-painel">${msg}</p>
      <div class="topo-receitas">
        <h3>${info.verbo}</h3>
        <div class="filtro-oficina">
          <button type="button" data-filtro="classe" class="${filtro === 'classe' ? 'ativa' : ''}">Minha classe (${compativeis.length})</button>
          <button type="button" data-filtro="todas" class="${filtro === 'todas' ? 'ativa' : ''}">Todas (${todasOficina.length})</button>
        </div>
      </div>
      <p class="nota">🛠 <b>Equipamentos de oficina são quebra-galhos confiáveis</b> (atributos sorteados na faixa exata exibida). Os melhores itens caem de monstros difíceis, dungeons e chefes. Vestir 6 peças do mesmo conjunto dá +1 de energia.</p>
      <div class="receitas">${receitas}</div>
      <h3>Aprimorar</h3>
      <p class="nota">Cada aprimoramento deixa o item 15% mais forte, até +${REGRAS.APRIMORAMENTO_MAX} (funciona em itens produzidos e Relíquias). Quanto maior o nível da peça, mais material ela pede.</p>
      <div class="receitas">${itens}</div>
      <h3>🔨 Desmontar / Reciclar Itens</h3>
      <p class="nota">Destrua equipamentos não equipados para recuperar parte dos materiais de forja.</p>
      <div class="receitas">${(() => {
        const eqSet = new Set(Object.values(p.equipados || {}));
        const livres = (p.inventario.itens || []).filter((it) => !eqSet.has(it.id) && !it.presente);
        if (!livres.length) return '<p class="nota">Nenhum item livre na bolsa para desmontar.</p>';
        return livres.map((it) => {
          const recup = REGRAS.materiaisDesmonte(it);
          const recTxt = Object.entries(recup).map(([m, q]) => `${q}x ${REGRAS.MATERIAIS[m]?.nome || m}`).join(', ');
          return `<div class="receita com-icone ${it.raridade || ''}">
            ${iconeEquipamentoHtml(it)}
            <div class="receita-corpo">
              <div><b>${descricaoDesmonte(it)}</b> <small>${REGRAS.SLOTS[it.slot] || it.slot}</small></div>
              <small>Recupera: <b>${recTxt}</b>${it.runa?' · '+REGRAS.RUNAS_ITEM[it.runa].nome:''}</small>
              <button type="button" data-desmontar="${it.id}">Desmontar</button>
            </div>
          </div>`;
        }).join('');
      })()}</div>
      ${oficina === 'ferreiro' ? `<h3>Treinamento (Base da Cidade)</h3>${blocoResetPontosHtml(p)}` : ''}`;
    painel.querySelector('.fechar').onclick = () => painel.remove();
    montarEngaste(painel,cena,desenhar);
    painel.querySelectorAll('[data-desmontar]').forEach((b) => b.onclick = async () => {
      const item = cena.personagem.inventario.itens.find(it => it.id === b.dataset.desmontar);
      if (!item) return desenhar();
      if (!confirm('Desmontar ' + descricaoDesmonte(item) + ' e recuperar os materiais?')) return;
      travar();
      const resp = await SERVIDOR.acao(cena, 'desmontarItem', { item: b.dataset.desmontar });
      if (resp.erro) msg = resp.erro;
      else {
        const matsTxt = Object.entries(resp.resposta.materiais || {}).map(([m, q]) => `${q}x ${REGRAS.MATERIAIS[m]?.nome || m}`).join(', ');
        msg = `Desmontou ${resp.resposta.nome} e recuperou: ${matsTxt}.`;
        cena.salvarProgresso(); cena.atualizarHud();
      }
      desenhar();
    });
    painel.querySelector('[data-reset-pontos]')?.addEventListener('click', async () => {
      const custo = REGRAS.custoResetPontos(p);
      if (!confirm(`Resetar todos os seus pontos de matiz por ${custo} moedas?`)) return;
      travar();
      const resp = await SERVIDOR.acao(cena, 'redistribuir', { npc: true });
      msg = resp.erro ? resp.erro : `Pontos resetados! ${resp.resposta.devolvidos} ponto(s) devolvidos por ${resp.resposta.custo} moedas.`;
      cena.salvarProgresso(); cena.atualizarHud();
      desenhar();
    });
    painel.querySelector('[data-toggle-tut]').onclick = () => { verTut = !verTut; desenhar(); };
    const fTut = painel.querySelector('[data-fechar-tut]');
    if (fTut) fTut.onclick = () => { verTut = false; try { localStorage.setItem(chaveTut, '1'); } catch (_) {} desenhar(); };
    painel.querySelectorAll('[data-filtro]').forEach((b) => b.onclick = () => { filtro = b.dataset.filtro; desenhar(); });
    const travar = () => painel.querySelectorAll('button:not(.fechar)').forEach((b) => { b.disabled = true; });
    painel.querySelectorAll('[data-forjar]').forEach((b) => b.onclick = async () => {
      travar(); b.textContent = 'Produzindo...';
      const resp = await SERVIDOR.acao(cena, 'forjar', { receita: b.dataset.forjar });
      if (resp.erro) msg = resp.erro;
      else {
        const r = resp.resposta;
        const profNome = REGRAS.OFICINAS[r.profissao || oficina]?.nome || info.nome;
        const nvNovo = cena.personagem.profissoes[r.profissao || oficina]?.nivel || 1;
        msg = '';
        cena.salvarProgresso(); cena.atualizarHud();
        const guardada = cena.personagem.inventario.itens.find((i) => i.id === r.item.id) || r.item;
        mostrarPecaPronta(cena, { titulo: 'Peça pronta!', item: guardada, aoFechar: desenhar,
          nota: `Guardada na Bolsa · +${r.xp} XP de ${profNome}${r.subiu ? ` · ${profNome} subiu para o nível ${nvNovo}!` : ''}` });
      }
      desenhar();
    });
    painel.querySelectorAll('[data-aprimorar]').forEach((b) => b.onclick = async () => {
      travar(); b.textContent = 'Aprimorando...';
      const resp = await SERVIDOR.acao(cena, 'aprimorar', { item: b.dataset.aprimorar });
      if (resp.erro) msg = resp.erro;
      else {
        const it = cena.personagem.inventario.itens.find((i) => i.id === resp.resposta.item.id) || resp.resposta.item;
        msg = '';
        cena.salvarProgresso(); cena.atualizarHud();
        mostrarPecaPronta(cena, { titulo: 'Peça aprimorada!', item: it, antes: REGRAS.descreverItem({ ...it, aprimoramento: it.aprimoramento - 1 }), aoFechar: desenhar });
      }
      desenhar();
    });
  };
  desenhar();
}

// ---------- Pedra de Teleporte entre Cidades (gasta ouro) ----------
// Situação do teleporte para uma região. null = ali não tem pedra de teleporte.
function estadoTeleporte(cena, zona) {
  const pt = REGRAS.PONTOS_TELEPORTE.find((t) => t.zona === zona), p = cena.personagem;
  if (!pt || !p) return null;
  const aqui = cena.zona === zona, visitada = zona === 'clareira' || !!p.estado_servidor?.tps_desbloqueados?.[zona] || aqui, custo = REGRAS.custoTeleporte(p, zona), falta = custo - (p.inventario?.moedas || 0);
  const motivo = aqui ? 'você está aqui' : (p.nivel || 1) < pt.nivelMin ? `abre no nível ${pt.nivelMin}` : !visitada ? 'vá a pé uma vez para liberar' : falta > 0 ? `faltam ${falta.toLocaleString('pt-BR')} moedas` : '';
  return { pt, aqui, visitada, custo, motivo, pode: !motivo };
}
// Viaja e devolve o erro, se houver
async function viajarPara(cena, dest) {
  let r = await SERVIDOR.acao(cena, 'teleporte', { zona: dest });
  // a primeira resposta se perdeu, mas a viagem já foi paga: segue para a cidade
  if (r.erro === 'Você já está nessa cidade.' && cena.zona !== dest) { const ini = gerarZona(dest).inicio; r = { resposta: { zona: dest, nome: ZONAS[dest].nome, x: ini.x, y: ini.y, custo: 0 } }; }
  if (r.erro) return r.erro;
  fecharPaineisLaterais(); HUD.fecharMapa();
  cena.mostrarAviso(`Teleportado para ${r.resposta.nome} (-${r.resposta.custo} moedas)!`, 2600);
  cena.atravessar({ para: r.resposta.zona, chega: { x: r.resposta.x, y: r.resposta.y } });
  return null;
}
function alternarTeleporte(cena) {
  const antigo = document.getElementById('painel-teleporte');
  fecharPaineisLaterais();
  if (antigo || cena.emCombate) return;
  const painel = document.createElement('div');
  painel.id = 'painel-teleporte';
  painel.className = 'painel-lateral';
  document.body.appendChild(painel);
  let msg = '';

  const desenhar = () => {
    const p = cena.personagem, nv = p.nivel || 1, moedas = p.inventario?.moedas || 0, ideal = HUD.regiaoIdeal(nv);
    const todos = REGRAS.PONTOS_TELEPORTE.map((pt) => ({ ...estadoTeleporte(cena, pt.zona), zona: pt.zona })), longe = (o) => { const f = ZONAS[o.zona].faixa || [1, 1]; return Math.abs((f[0] + f[1]) / 2 - nv); };
    // as cidades onde dá para ir ficam em cima, da que mais combina com o nível para a que menos combina
    const abertas = todos.filter((o) => o.visitada && !o.aqui && nv >= o.pt.nivelMin).sort((a, b) => (b.zona === ideal) - (a.zona === ideal) || longe(a) - longe(b));
    const fechadas = todos.filter((o) => !o.aqui && !abertas.includes(o)), aqui = todos.find((o) => o.aqui);
    const dungeonsDe = (z) => Object.keys(ZONAS).filter((d) => ZONAS[d].dungeon && ZONAS[d].saiPara === z).map((d) => ZONAS[d].nome).join(' e ');
    const linha = (o) => `<div class="tp-linha ${o.zona === ideal ? 'ideal' : ''}" style="--c:${o.pt.cor}"><div><b>${o.pt.nome}</b>${o.zona === ideal ? '<em>boa para o seu nível</em>' : ''}<small>${HUD.faixaTxt(o.zona)}${dungeonsDe(o.zona) ? ` · ☠ ${dungeonsDe(o.zona)}` : ''}</small></div>
        <button type="button" class="${o.zona === ideal ? 'destaque' : ''}" data-tp="${o.zona}" ${o.pode ? '' : 'disabled'} aria-label="Ir para ${o.pt.nome} por ${o.custo} moedas">Ir<small><span class="moeda"></span>${o.custo}</small></button>${o.pode ? '' : `<small class="falta">${o.motivo}</small>`}</div>`;
    painel.innerHTML = `
      <div class="cabeca">
        <div><h2>Teleporte</h2><small>${aqui ? `Você está em ${aqui.pt.nome}.` : `Você está em ${ZONAS[cena.zona]?.nome || ''}.`}</small></div>
        <button class="fechar" aria-label="Fechar">×</button>
      </div>
      <div class="bolsa"><span class="moeda"></span><b>${moedas.toLocaleString('pt-BR')}</b> moedas</div>
      ${msg ? `<p class="msg-painel">${msg}</p>` : ''}
      ${abertas.length ? `<h3>Para onde ir</h3><div class="tp-lista">${abertas.map(linha).join('')}</div>` : '<p class="nota" style="margin-top:12px">Você ainda não liberou outra cidade. Visite uma a pé e ela aparece aqui para sempre.</p>'}
      ${cena.sementeDungeon ? '' : `<button type="button" class="torre-porta" data-torre><img src="arte/ui/torre.png?v=b1" alt=""><span><b>Torre do Prisma</b><small>${nv >= REGRAS.TORRE.NIVEL ? 'Andares sem fim, sozinho. Ranking da semana.' : `Abre no nível ${REGRAS.TORRE.NIVEL}.`}</small></span></button>`}
      ${fechadas.length ? `<h3>Ainda fechadas <span class="livres">${fechadas.length}</span></h3><p class="nota">Ande até a cidade uma vez para liberar o teleporte. Toque para ver o caminho.</p><div class="tp-fechadas">${fechadas.map((o) => `<button type="button" data-caminho="${o.zona}" style="--c:${o.pt.cor}"><b>🔒 ${o.pt.nome}</b><small>${nv < o.pt.nivelMin ? `abre no nível ${o.pt.nivelMin}` : `${HUD.faixaTxt(o.zona)} · ver caminho ›`}</small></button>`).join('')}</div>` : ''}`;
    painel.querySelector('.fechar').onclick = () => painel.remove();
    const bt = painel.querySelector('[data-torre]'); if (bt) bt.onclick = () => TORRE_PRISMA.abrir(cena);
    painel.querySelectorAll('[data-caminho]').forEach((b) => { b.onclick = () => HUD.alternarMapa('mundo', b.dataset.caminho); });
    painel.querySelectorAll('[data-tp]').forEach((b) => {
      b.onclick = async () => {
        painel.querySelectorAll('button:not(.fechar)').forEach((x) => { x.disabled = true; });
        const erro = await viajarPara(cena, b.dataset.tp);
        if (erro && document.body.contains(painel)) { msg = erro; desenhar(); }
      };
    });
  };
  desenhar();
}

// Prêmio cheio de hoje nesta dungeon (3 por dia) e o que muda quando ela é a dungeon do dia
function premioDungeonHtml(p, zona) {
  const h = REGRAS.premiosDeHoje(p, zona, Date.now()), falta = 86400000 - ((Date.now() - 10800000) % 86400000), hr = Math.floor(falta / 3600000), min = Math.max(1, Math.floor((falta % 3600000) / 60000));
  const pinos = Array.from({ length: h.total }, (_, i) => `<i class="${i < h.restam ? 'cheio' : ''}"></i>`).join('');
  const chefe = h.restam ? 'O chefe e o baú dele podem trazer peça e runa.' : 'Nas próximas voltas de hoje aqui, o chefe e o baú dele dão só moedas e material. A experiência é a mesma, e cada dungeon tem a sua conta.';
  const dia = h.doDia && h.restam ? `<p class="dung-dia"><b>✦ Dungeon do dia</b>O baú do chefe traz 50% mais moedas e mais chance de peça.${h.extra ? ` O primeiro ainda dá uma runa certa e ${REGRAS.BAU_DUNGEON.DIA_GOTAS} <i class="gota"></i><span class="so-leitor">gotas de cor</span>, se o chefe não estiver mais de ${REGRAS.BAU_DUNGEON.DIA_ABAIXO} níveis abaixo de você.` : ''}</p>` : '';
  return `<div class="dung-premio ${h.restam ? '' : 'gasto'}"><div class="dung-premio-topo"><b>Prêmio cheio hoje</b><span class="dung-pinos" role="img" aria-label="Restam ${h.restam} de ${h.total}">${pinos}</span><small>${h.restam ? `${h.restam === 1 ? 'resta 1' : `restam ${h.restam}`} de ${h.total}` : `volta em ${hr ? hr + 'h ' : ''}${min}min`}</small></div><small>${chefe}</small>${dia}</div>`;
}

// Faixa liberada: nível mínimo e a faixa anterior concluída (a primeira faixa da dungeon não pede a anterior)
function dungeonLiberada(p, zona, id) {
  const min = ZONAS[zona]?.faixaMin || 1;
  return id >= min && !!FAIXAS_DUNGEON[id] && (p?.nivel || 1) >= FAIXAS_DUNGEON[id].min && (id === min || !!p?.estado_servidor?.dungeons_feitas?.[id - 1]);
}

// ---------- Porta da Dungeon: Seletor de Faixa de Nível (só abre na porta da dungeon; exige nível + concluir faixa anterior) ----------
function alternarSeletorDungeon(cena, dungeonInicial = null) {
  const antigo = document.getElementById('painel-dungeon');
  if (typeof fecharPaineisLaterais === 'function') fecharPaineisLaterais();
  else document.querySelectorAll('.painel-lateral').forEach((p) => p.remove());
  if (antigo || cena.emCombate) return;
  if (!dungeonInicial || !ZONAS[dungeonInicial]?.dungeon) {
    cena.mostrarAviso('Vá até o portal (porta) de uma Dungeon para escolher a faixa e chamar a Party.', 3000);
    return;
  }
  const painel = document.createElement('div');
  painel.id = 'painel-dungeon';
  painel.className = 'painel-lateral';
  document.body.appendChild(painel);

  const zDung = ZONAS[dungeonInicial];
  const nv = (cena.personagem && cena.personagem.nivel) || 1;
  const feitas = (cena.personagem?.estado_servidor?.dungeons_feitas) || {};
  const faixaMinDung = zDung.faixaMin || 1;
  const faixaLiberada = (id) => dungeonLiberada(cena.personagem, dungeonInicial, id);
  let faixaSel = [6, 5, 4, 3, 2, 1].find((id) => faixaLiberada(id)) || faixaMinDung;
  const convidados = new Set();

  const limparOuvintes = () => {
    cena.game?.events?.off('hud:dupla', aoAtualizar);
    cena.game?.events?.off('hud:online', aoAtualizar);
  };
  const aoAtualizar = () => {
    if (!document.body.contains(painel)) { limparOuvintes(); return; }
    desenhar();
  };
  cena.game?.events?.on('hud:dupla', aoAtualizar);
  cena.game?.events?.on('hud:online', aoAtualizar);

  const desenhar = () => {
    const fx = FAIXAS_DUNGEON[faixaSel] || FAIXAS_DUNGEON[1];
    const listaParty = cena.rede?.partyLista ? cena.rede.partyLista() : [];
    const partyN = Math.min(4, listaParty.length + 1);
    const idsParty = new Set(listaParty.map((m) => String(m.id)));
    const onlineOutros = (cena.rede?.onlineLista ? cena.rede.onlineLista() : []).filter((o) => !o.eu);
    const meusAmigos = new Set((cena.personagem?.estado_servidor?.amigos || []).map((a) => String(a.id)));
    const livresParaChamar = onlineOutros.filter((o) => !idsParty.has(String(o.id))).sort((a, b) => meusAmigos.has(String(b.id)) - meusAmigos.has(String(a.id)));

    const botoesFaixa = Object.values(FAIXAS_DUNGEON).map((f) => {
      const lib = faixaLiberada(f.id);
      const concluida = !!feitas[f.id];
      const reqNv = f.min;
      const motivo = !lib ? (f.id < faixaMinDung ? `Só a partir do Nv ${FAIXAS_DUNGEON[faixaMinDung].min}` : nv < reqNv ? `Requer Nv ${reqNv}` : `Conclua a Faixa ${f.id - 1} primeiro`) : '';
      return `<button type="button" data-faixa="${f.id}" class="btn-faixa ${f.id === faixaSel ? 'ativa' : ''} ${!lib ? 'bloqueada' : ''}" style="--fc:${f.cor}" ${!lib ? `disabled title="${motivo}"` : ''}>
        <b>${!lib ? '🔒 ' : concluida ? '✓ ' : ''}${f.nome}</b><small>${!lib ? motivo : f.titulo}</small>
      </button>`;
    }).join('');
    const povo = povoDaDungeon(dungeonInicial, fx.id), nvM = (id) => REGRAS.MONSTROS[id].nivel, comNv = (id) => `${REGRAS.MONSTROS[id].nome} (Nv ${nvM(id)})`, niveis = povo.comuns.map(nvM);
    const nomesMons = [...new Set(povo.comuns.map((id) => REGRAS.MONSTROS[id].nome))].join(', '), nomeMini = comNv(povo.mini), nomeChefe = comNv(povo.chefe);

    const membrosHtml = [
      `<div class="dung-mem eu">${typeof iconeClasseHtml === 'function' ? iconeClasseHtml(cena.personagem.classe, 14) : ''}<b>${cena.personagem.nome} (Você)</b><small>Nv ${nv} · Líder</small></div>`,
      ...listaParty.map((m) => `<div class="dung-mem">${typeof iconeClasseHtml === 'function' ? iconeClasseHtml(m.classe, 14) : ''}<b>${m.nome}</b><small>Nv ${m.nivel} · ${m.ausente ? 'Reconectando' : 'No grupo'}</small></div>`),
    ].join('');

    const amigosHtml = livresParaChamar.length
      ? livresParaChamar.map((o) => {
          const jaChamou = convidados.has(String(o.id));
          const lotado = partyN >= 4;
          return `<div class="dung-amigo">
            ${typeof iconeClasseHtml === 'function' ? iconeClasseHtml(o.classe, 14) : ''}
            <span><b>${meusAmigos.has(String(o.id)) ? '★ ' : ''}${o.nome}</b><small>Nv ${o.nivel || 1}</small></span>
            <button type="button" class="btn-chamar-dung" data-chamar-dung="${o.id}" ${lotado || jaChamou ? 'disabled' : ''}>${lotado ? '4/4' : jaChamou ? '✓ Chamado' : '+ Chamar'}</button>
          </div>`;
        }).join('')
      : '<small class="nota" style="margin:2px 0">Nenhum outro amigo online disponível para chamar agora.</small>';

    painel.innerHTML = `
      <div class="cabeca">
        <div><h2>☠ ${zDung.nome}</h2><small>Porta da Dungeon · Layout aleatorizado · ${partyN > 1 ? `🤝 Grupo (${partyN}/4)` : 'Solo (até 4 jogadores)'}</small></div>
        <button class="fechar" aria-label="Fechar">×</button>
      </div>
      <h3>Escolha a Faixa de Nível</h3>
      <p class="nota">Complete o Chefe de uma faixa (e atinja o nível) para liberar a faixa seguinte.</p>
      <div class="faixa-pills">${botoesFaixa}</div>
      <div class="box-faixa-info" style="border-left:3px solid ${fx.cor}">
        <b>${fx.nome} · ${fx.titulo}${zDung.focoNome ? ` · 🎯 ${zDung.focoNome}` : ''}</b>
        <small><b>Monstros Nv ${Math.min(...niveis)}–${Math.max(...niveis)}:</b> ${nomesMons}</small>
        <small><b>Mini-chefe ★:</b> ${nomeMini} · <b>Chefe ☠:</b> ${nomeChefe}</small>
        <small><b>Baús:</b> um no fim, com o chefe, e um na câmara do tesouro. Limpar a dungeon inteira melhora o do chefe.</small>
        <small class="party-bonus">⚔ Batalha em turnos sequenciais: ${partyN > 1 ? `Grupo (${partyN}/4) entra junto com +${(partyN - 1) * 10}% XP e +${(partyN - 1) * 10}% sorte!` : 'Chame até 3 amigos abaixo para fazer em grupo (4 jogadores)!'}</small>
      </div>
      ${premioDungeonHtml(cena.personagem, dungeonInicial)}
      <h3>Grupo da Dungeon (${partyN}/4)</h3>
      <div class="dung-grupo-box">
        <div class="dung-membros">${membrosHtml}</div>
        <div class="dung-amigos-topo"><span>Chamar amigos online:</span>${listaParty.length ? '<button type="button" class="btn-sair-grp" data-sair-grp>Sair do grupo</button>' : ''}</div>
        <div class="dung-amigos-lista">${amigosHtml}</div>
      </div>
      <button type="button" class="btn-entrar-dung" data-entrar-dung>${partyN > 1 ? `⚔ Entrar com Grupo (${partyN}/4) em ${zDung.nome}` : `Entrar em ${zDung.nome} (${fx.nome})`}</button>`;

    painel.querySelector('.fechar').onclick = () => { limparOuvintes(); painel.remove(); };
    painel.querySelectorAll('[data-faixa]:not([disabled])').forEach((b) => b.onclick = () => { faixaSel = Number(b.dataset.faixa); desenhar(); });
    painel.querySelectorAll('[data-chamar-dung]').forEach((b) => {
      b.onclick = () => {
        const idAlvo = b.dataset.chamarDung;
        if (!idAlvo || partyN >= 4) return;
        convidados.add(String(idAlvo));
        cena.rede?.convidarDupla?.(idAlvo);
        cena.mostrarAviso('Convite para o Grupo da Dungeon enviado!', 2200);
        desenhar();
      };
    });
    painel.querySelector('[data-sair-grp]')?.addEventListener('click', () => {
      cena.rede?.sairDupla?.();
      convidados.clear();
      desenhar();
    });
    painel.querySelector('[data-entrar-dung]').onclick = () => {
      limparOuvintes();
      painel.remove();
      cena.atravessar({ para: dungeonInicial, faixaTier: faixaSel });
    };
  };
  desenhar();
}
