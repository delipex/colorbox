// Ofícios: veios de minério (Minerador) e a bigorna da cidade (Ferreiro).
// Estes métodos são acrescentados à cena do mundo (CenaMundo).

const TEMPO_MINERAR_MS = 1400;

Object.assign(CenaMundo.prototype, {
  criarTexturasOficios() {
    if (this.textures.exists('veio_ferro')) return;
    const g = this.add.graphics();
    const P = (x, y) => new Phaser.Geom.Point(x, y);
    const rocha = (nome, pintas, corPinta) => {
      g.clear();
      g.fillStyle(0x000000, 0.22); g.fillEllipse(26, 32, 44, 12);
      g.fillStyle(0x606066, 1);
      g.fillPoints([P(6, 30), P(4, 18), P(14, 6), P(28, 2), P(42, 8), P(48, 20), P(46, 30)], true);
      g.fillStyle(0x7a7a80, 1);
      g.fillPoints([P(10, 16), P(16, 8), P(28, 4), P(38, 10), P(40, 16), P(26, 20)], true);
      if (pintas) { g.fillStyle(corPinta, 1); for (const [x, y, r] of pintas) g.fillCircle(x, y, r); }
      g.generateTexture(nome, 52, 38);
    };
    rocha('veio_ferro', [[16, 14, 2.5], [30, 10, 2], [36, 22, 2.5], [22, 24, 2]], 0xd8d8de);
    rocha('veio_cobre', [[16, 14, 3], [30, 10, 2.5], [36, 22, 3], [22, 24, 2.5]], 0xb07a52);
    rocha('veio_vazio', null);
    // Cristal: as únicas pedras com cor no mundo cinza
    g.clear();
    g.fillStyle(0x000000, 0.22); g.fillEllipse(26, 40, 44, 12);
    g.fillStyle(0x606066, 1);
    g.fillPoints([P(6, 38), P(6, 28), P(16, 22), P(36, 22), P(46, 28), P(46, 38)], true);
    const cristais = [[14, 0xc8323c], [22, 0xe6c840], [30, 0x3a5fc0], [38, 0x8a4fb0]];
    cristais.forEach(([x, cor], i) => {
      g.fillStyle(cor, 1);
      g.fillTriangle(x - 4, 30, x, 4 + (i % 2) * 8, x + 4, 30);
    });
    g.generateTexture('veio_cristal', 52, 46);
    // Bigorna
    g.clear();
    g.fillStyle(0x000000, 0.25); g.fillEllipse(26, 40, 40, 10);
    g.fillStyle(0x3c3c42, 1);
    g.fillRect(18, 24, 16, 14);
    g.fillStyle(0x55555c, 1);
    g.fillPoints([P(6, 12), P(44, 12), P(48, 18), P(40, 24), P(12, 24), P(4, 18)], true);
    g.fillStyle(0x7a7a82, 1);
    g.fillRect(10, 12, 32, 3);
    g.generateTexture('bigorna', 52, 44);
    g.destroy();
  },

  criarObjetos() {
    this.criarTexturasOficios();
    // Veios vêm de mapa.js, na mesma ordem que o servidor usa
    this.veios = listaVeios(this.mapa, this.zona).map((v, i) => {
      const p = isoParaTela(v.x, v.y);
      const o = ARTE_CENARIO['veio_' + v.tipo] || ARTE_CENARIO.veio_ferro;
      const sprite = this.add.image(p.x, p.y + 4, 'c_veio_' + v.tipo + this.sufixo).setOrigin(o.ox, o.oy).setDepth(prof(v.x, v.y));
      return { ...v, indice: i, sprite, cheio: true };
    });
    for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
      const t = this.mapa[y][x];
      const p = isoParaTela(x, y);
      if (t === T.BIGORNA) {
        this.bigorna = { x, y, sprite: this.add.image(p.x, p.y + 4, 'c_bigorna' + this.sufixo).setOrigin(ARTE_CENARIO.bigorna.ox, ARTE_CENARIO.bigorna.oy).setDepth(prof(x, y)) };
        this.add.text(p.x, p.y - 44, 'Bigorna', {
          fontFamily: 'system-ui, sans-serif', fontSize: '11px', color: '#e0e0e6', stroke: '#111114', strokeThickness: 3,
        }).setOrigin(0.5, 1).setDepth(49000).setResolution(2);
      }
      if (t === T.VENDEDOR) {
        // Mercadora Ilsa: mesmo boneco dos personagens, olhando para quem chega do centro
        const sprite = VISUAL.criar(this, p.x, p.y + 6, 'vendedor', 'aureo', 'SE', { sexo: 'f', pele: '#cf9f78', cabelo: { estilo: 'coque', cor: '#bdb8b0' } })
          .setDepth(prof(x, y) + 0.5);
        this.vendedor = { x, y, sprite };
        this.add.text(p.x, p.y - 100, 'Mercadora Ilsa', {
          fontFamily: 'system-ui, sans-serif', fontSize: '11px', color: '#f2dc96', stroke: '#111114', strokeThickness: 3,
        }).setOrigin(0.5, 1).setDepth(49000).setResolution(2);
      }
    }
  },

  objetoEm(x, y) {
    if (this.bigorna && this.bigorna.x === x && this.bigorna.y === y) return { tipo: 'bigorna', x, y };
    if (this.vendedor && this.vendedor.x === x && this.vendedor.y === y) return { tipo: 'vendedor', x, y };
    const v = this.veios?.find((o) => o.x === x && o.y === y);
    return v ? { tipo: 'veio', x, y, veio: v } : null;
  },

  // Anda até o lado do objeto; ao chegar, chegouInteracao() faz a ação.
  interagir(obj) {
    this.alvoInteracao = obj;
    const ao4 = (a, b) => hexDist(a, b) === 1;
    if (ao4(obj, this.pos) && !this.andando) { this.chegouInteracao(); return; }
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
    if (!obj || hexDist(obj, this.pos) !== 1) return;
    if (obj.tipo === 'bigorna') abrirFerraria(this);
    else if (obj.tipo === 'vendedor') abrirLoja(this);
    else if (obj.tipo === 'veio') this.minerarVeio(obj.veio);
  },

  minerarVeio(v) {
    if (!v.cheio) { this.mostrarAviso('Esse veio está vazio. Volta a encher em instantes.'); return; }
    const info = REGRAS.VEIOS[v.tipo];
    if (this.personagem.profissoes.minerador.nivel < info.nivel) {
      this.mostrarAviso(`${info.nome}: precisa de Minerador nível ${info.nivel}.`);
      return;
    }
    if (this.minerando) return;
    this.minerando = true;
    // Barra de progresso e "marteladas"
    const p = isoParaTela(v.x, v.y);
    const fundo = this.add.rectangle(p.x, p.y - 48, 40, 6, 0x111114).setDepth(60000);
    const barra = this.add.rectangle(p.x - 19, p.y - 48, 0, 4, 0xf2c14e).setOrigin(0, 0.5).setDepth(60001);
    this.tweens.add({ targets: barra, width: 38, duration: TEMPO_MINERAR_MS });
    this.tweens.add({ targets: v.sprite, x: v.sprite.x + 2, duration: 70, yoyo: true, repeat: 8 });
    this.time.delayedCall(TEMPO_MINERAR_MS, async () => {
      fundo.destroy(); barra.destroy();
      const resp = await SERVIDOR.acao(this, 'minerar', { veio: v.indice, zona: this.zona });
      this.minerando = false;
      if (resp.erro) { this.mostrarAviso(resp.erro); return; }
      const r = resp.resposta;
      v.cheio = false;
      v.sprite.setTexture('c_veio_vazio' + this.sufixo);
      this.time.delayedCall(ACOES.RECARGA_VEIO_MS, () => { v.cheio = true; v.sprite.setTexture('c_veio_' + v.tipo + this.sufixo); });
      this.salvarProgresso();
      const nomeMat = REGRAS.MATERIAIS[r.material].nome;
      this.mostrarAviso(`+${r.qtd} ${nomeMat} · +${r.xp} XP de Minerador`
        + (r.subiu ? ` · Minerador subiu para o nível ${this.personagem.profissoes.minerador.nivel}!` : ''));
    });
  },
});

// ---------- Ferraria (painel HTML) ----------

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

// Loja da Mercadora Ilsa: compra poções e materiais
function abrirLoja(cena) {
  document.getElementById('painel-personagem')?.remove();
  document.getElementById('painel-ferraria')?.remove();
  document.getElementById('painel-loja')?.remove();
  const painel = document.createElement('div');
  painel.id = 'painel-loja';
  painel.className = 'painel-lateral';
  document.body.appendChild(painel);
  let msg = '';
  const desenhar = () => {
    const p = cena.personagem, inv = p.inventario, preco = REGRAS.PRECOS.pocao;
    const mats = Object.entries(inv.materiais || {}).filter(([m, q]) => q > 0 && REGRAS.VENDA[m]);
    painel.innerHTML = `
      <div class="cabeca"><div><b>Mercadora Ilsa</b><small>"Poções frescas. Compro o que você tirar do chão."</small></div><button class="fechar" aria-label="Fechar">×</button></div>
      <div class="bolsa"><span class="moeda"></span><b>${inv.moedas || 0}</b> moedas <span class="sep">·</span> <b>${inv.pocoes || 0}</b> poções</div>
      <h4>Comprar</h4>
      <div class="receita"><div><b>${REGRAS.POCAO.nome}</b> <small>${preco} moedas</small></div>
        <small>Cura 35% da vida na luta. Gasta ${REGRAS.POCAO.custo} de energia. Até ${REGRAS.POCAO.maxPorLuta} por luta.</small>
        <div class="botoes-loja">${[1, 5].map((q) => `<button data-comprar="${q}" ${(inv.moedas || 0) < preco * q ? 'disabled' : ''}>Comprar ${q} (${preco * q})</button>`).join('')}</div></div>
      <h4>Vender materiais</h4>
      ${mats.length ? mats.map(([m, q]) => `<div class="receita"><div><b>${REGRAS.MATERIAIS[m].nome}</b> <small>você tem ${q} · ${REGRAS.VENDA[m]} cada</small></div>
        <div class="botoes-loja"><button data-vender="${m}" data-qtd="1">Vender 1</button><button data-vender="${m}" data-qtd="${q}">Vender todos (${REGRAS.VENDA[m] * q})</button></div></div>`).join('') : '<p class="vazio">Você não tem materiais para vender. Monstros e veios dão materiais.</p>'}
      <p class="aviso-painel">${msg}</p>`;
    painel.querySelector('.fechar').onclick = () => painel.remove();
    painel.querySelectorAll('[data-comprar]').forEach((b) => b.onclick = () => agir('comprar', { item: 'pocao', qtd: Number(b.dataset.comprar) }));
    painel.querySelectorAll('[data-vender]').forEach((b) => b.onclick = () => agir('vender', { material: b.dataset.vender, qtd: Number(b.dataset.qtd) }));
  };
  const agir = async (acao, dados) => {
    painel.querySelectorAll('button').forEach((b) => b.disabled = true);
    const r = await SERVIDOR.acao(cena, acao, dados);
    msg = r.erro ? r.erro : acao === 'comprar' ? `Comprou ${dados.qtd} poção(ões).` : `Vendeu e ganhou ${r.resposta.ganho} moedas.`;
    cena.atualizarHud();
    desenhar();
  };
  desenhar();
}

function abrirFerraria(cena) {
  document.getElementById('painel-personagem')?.remove();
  document.getElementById('painel-ferraria')?.remove();
  const painel = document.createElement('div');
  painel.id = 'painel-ferraria';
  painel.className = 'painel-lateral';
  document.body.appendChild(painel);
  let msg = '';

  const desenhar = () => {
    const p = cena.personagem;
    const f = p.profissoes.ferreiro;
    const receitas = Object.entries(REGRAS.RECEITAS).map(([id, r]) => {
      const erro = REGRAS.podeForjar(p, id);
      const bloqueada = f.nivel < r.nivel;
      return `<div class="receita ${bloqueada ? 'bloqueada' : ''}">
        <div><b>${r.nome}</b> <small>${REGRAS.SLOTS[r.slot]} · Ferreiro ${r.nivel}</small></div>
        <small>${textoFaixa(r)}</small>
        <small class="custo">${textoCusto(p, r.custo)}</small>
        <button data-forjar="${id}" ${erro ? 'disabled' : ''}>Forjar</button>
      </div>`;
    }).join('');
    const itens = p.inventario.itens.map((it) => {
      const max = (it.aprimoramento || 0) >= REGRAS.APRIMORAMENTO_MAX;
      const custo = max ? null : REGRAS.custoAprimorar(it);
      return `<div class="receita">
        <div><b>${it.nome}${it.aprimoramento ? ' +' + it.aprimoramento : ''}</b> <small>${REGRAS.SLOTS[it.slot]}</small></div>
        <small>${REGRAS.descreverItem(it)}</small>
        ${max ? '<small>Aprimoramento máximo.</small>' : `<small class="custo">${textoCusto(p, custo)}</small>`}
        <button data-aprimorar="${it.id}" ${max || !REGRAS.temMateriais(p, custo || {}) ? 'disabled' : ''}>Aprimorar</button>
      </div>`;
    }).join('') || '<p class="nota">Você ainda não tem itens. Forje o primeiro acima.</p>';

    painel.innerHTML = `
      <div class="cabeca">
        <div><h2>Bigorna</h2><small>Ferreiro nível ${f.nivel} · ${f.xp}/${REGRAS.xpProfissao(f.nivel)} XP</small></div>
        <button class="fechar" aria-label="Fechar">×</button>
      </div>
      <p class="msg-painel">${msg}</p>
      <h3>Forjar</h3>
      <p class="nota">Os atributos são sorteados dentro da faixa. Itens forjados vão para o inventário (P).</p>
      <div class="receitas">${receitas}</div>
      <h3>Aprimorar</h3>
      <p class="nota">Cada aprimoramento deixa o item 15% mais forte, até +3.</p>
      <div class="receitas">${itens}</div>`;
    painel.querySelector('.fechar').onclick = () => painel.remove();
    const travar = () => painel.querySelectorAll('button:not(.fechar)').forEach((b) => { b.disabled = true; });
    painel.querySelectorAll('[data-forjar]').forEach((b) => b.onclick = async () => {
      travar();
      const resp = await SERVIDOR.acao(cena, 'forjar', { receita: b.dataset.forjar });
      if (resp.erro) msg = resp.erro;
      else {
        const r = resp.resposta;
        msg = `Forjou ${r.item.nome}: ${REGRAS.descreverItem(r.item)}. +${r.xp} XP de Ferreiro`
          + (r.subiu ? `. Ferreiro subiu para o nível ${cena.personagem.profissoes.ferreiro.nivel}!` : '.');
        cena.salvarProgresso();
      }
      desenhar();
    });
    painel.querySelectorAll('[data-aprimorar]').forEach((b) => b.onclick = async () => {
      travar();
      const resp = await SERVIDOR.acao(cena, 'aprimorar', { item: b.dataset.aprimorar });
      if (resp.erro) msg = resp.erro;
      else { const r = resp.resposta; msg = `${r.item.nome} agora é +${r.item.aprimoramento}: ${REGRAS.descreverItem(r.item)}.`; cena.salvarProgresso(); }
      desenhar();
    });
  };
  desenhar();
}
