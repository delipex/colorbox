// Ofícios: veios de minério (Minerador) e a bigorna da cidade (Ferreiro).
// Estes métodos são acrescentados à cena do mundo (CenaMundo).

const TEMPO_MINERAR_MS = 1400;

Object.assign(CenaMundo.prototype, {
  // veios e bigorna agora são imagens de arte/cenario (não há mais nada a desenhar aqui)
  criarTexturasOficios() {},

  criarObjetos() {
    this.criarTexturasOficios();
    this.bigorna = null;
    this.escultor = null;
    this.artesa = null;
    this.vendedor = null;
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
        this.add.text(p.x, p.y - 44, 'Ferreiro (Bigorna)', {
          fontFamily: 'system-ui, sans-serif', fontSize: '11px', color: '#e8c49a', stroke: '#111114', strokeThickness: 3,
        }).setOrigin(0.5, 1).setDepth(49000).setResolution(2);
      }
      if (t === T.ESCULTOR) {
        const sprite = VISUAL.criar(this, p.x, p.y + 6, 'escultor', 'anil', 'SE', { sexo: 'm', pele: '#c79772', cabelo: { estilo: 'curto', cor: '#6b4a32' } })
          .setDepth(prof(x, y) + 0.5);
        this.escultor = { x, y, sprite };
        this.add.text(p.x, p.y - 100, 'Escultor Gael', {
          fontFamily: 'system-ui, sans-serif', fontSize: '11px', color: '#a8d0f8', stroke: '#111114', strokeThickness: 3,
        }).setOrigin(0.5, 1).setDepth(49000).setResolution(2);
      }
      if (t === T.ARTESA) {
        const sprite = VISUAL.criar(this, p.x, p.y + 6, 'artesa', 'violeta', 'SW', { sexo: 'f', pele: '#d9b08c', cabelo: { estilo: 'longo', cor: '#7d3a58' } })
          .setDepth(prof(x, y) + 0.5);
        this.artesa = { x, y, sprite };
        this.add.text(p.x, p.y - 100, 'Artesã Lira (Leves)', {
          fontFamily: 'system-ui, sans-serif', fontSize: '11px', color: '#e2b8f5', stroke: '#111114', strokeThickness: 3,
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
    if (this.escultor && this.escultor.x === x && this.escultor.y === y) return { tipo: 'escultor', x, y };
    if (this.artesa && this.artesa.x === x && this.artesa.y === y) return { tipo: 'artesa', x, y };
    if (this.vendedor && this.vendedor.x === x && this.vendedor.y === y) return { tipo: 'vendedor', x, y };
    const v = this.veios?.find((o) => o.x === x && o.y === y);
    return v ? { tipo: 'veio', x, y, veio: v } : null;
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
    else if (obj.tipo === 'escultor') abrirOficina(this, 'escultor');
    else if (obj.tipo === 'artesa') abrirOficina(this, 'alfaiate');
    else if (obj.tipo === 'vendedor') abrirLoja(this);
    else if (obj.tipo === 'veio') this.minerarVeio(obj.veio);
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
    // Barra de progresso e "marteladas"
    const p = isoParaTela(v.x, v.y);
    const fundo = this.add.rectangle(p.x, p.y - 48, 40, 6, 0x111114).setDepth(60000);
    const barra = this.add.rectangle(p.x - 19, p.y - 48, 0, 4, 0xf2c14e).setOrigin(0, 0.5).setDepth(60001);
    this.tweens.add({ targets: barra, width: 38, duration: TEMPO_MINERAR_MS });
    this.tweens.add({ targets: v.sprite, x: v.sprite.x + 2, duration: 70, yoyo: true, repeat: 8 });
    this.time.delayedCall(TEMPO_MINERAR_MS, async () => {
      if (fundo && fundo.scene) fundo.destroy();
      if (barra && barra.scene) barra.destroy();
      const resp = await SERVIDOR.acao(this, 'minerar', { veio: v.indice, zona: this.zona });
      this.minerando = false;
      if (!this.sys || !this.sys.isActive()) return;
      if (resp.erro) { this.mostrarAviso(resp.erro); return; }
      const r = resp.resposta;
      v.cheio = false;
      if (v.sprite && v.sprite.scene) v.sprite.setTexture('c_veio_vazio' + this.sufixo);
      this.time.delayedCall(ACOES.RECARGA_VEIO_MS, () => {
        v.cheio = true;
        if (v.sprite && v.sprite.scene) v.sprite.setTexture('c_veio_' + v.tipo + this.sufixo);
      });
      this.salvarProgresso();
      const nomeMat = REGRAS.MATERIAIS[r.material].nome;
      this.mostrarAviso(`+${r.qtd} ${nomeMat} · +${r.xp} XP de Minerador`
        + (r.subiu ? ` · Minerador subiu para o nível ${this.personagem.profissoes.minerador.nivel}!` : ''));
    });
  },
});

// ---------- Ícones de equipamentos (compartilhado entre oficinas e bolsa) ----------
const COR_ICONE = { rubro: '#e0503c', aureo: '#f2dc96', anil: '#7da6d8', violeta: '#b892e8', neutro: '#c9c4bc' };

function corItemHex(obj) {
  const rec = obj && obj.receita ? REGRAS.RECEITAS[obj.receita] : obj;
  const cor = (obj && obj.visual && obj.visual.cor) || (obj && obj.cor) || (rec && rec.visual && rec.visual.cor) || (rec && rec.cor) || 'neutro';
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
  amuleto: '<path d="M7 4Q12 10 17 4" fill="none" stroke="currentColor" stroke-width="2"/><polygon points="12,9 16.5,14.5 12,20 7.5,14.5"/>',
};

function iconeSlotVazioHtml(slot, titulo = '') {
  const svg = SILHUETA_SLOT[slot] || '';
  return `<span class="icone-equip vazio" title="${titulo}"><svg viewBox="0 0 24 24" aria-hidden="true">${svg}</svg></span>`;
}

function iconeEquipamentoHtml(obj) {
  const rec = obj && obj.receita ? REGRAS.RECEITAS[obj.receita] : obj;
  const vis = (obj && obj.visual) || (rec && rec.visual);
  const cor = corItemHex(obj);
  if (vis && vis.id) {
    return `<span class="icone-equip" style="--c:${cor}"><img src="arte/equip/item-${vis.id}.png" alt=""></span>`;
  }
  const slot = (obj && obj.slot) || (rec && rec.slot);
  if (slot === 'anel') {
    return `<span class="icone-equip svg" style="--c:${cor}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="14" r="6.5" fill="none" stroke="#d8c39a" stroke-width="2.6"/><polygon points="12,3 15.5,7.5 12,10.5 8.5,7.5" fill="${cor}" stroke="#1c1610" stroke-width="1"/></svg></span>`;
  }
  if (slot === 'amuleto') {
    return `<span class="icone-equip svg" style="--c:${cor}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4 Q12 11 17 4" fill="none" stroke="#d8c39a" stroke-width="2"/><polygon points="12,9 17,15 12,21 7,15" fill="${cor}" stroke="#d8c39a" stroke-width="1.6"/></svg></span>`;
  }
  return iconeSlotVazioHtml(slot);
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

// Loja da Mercadora Ilsa: compra poções e materiais
function abrirLoja(cena) {
  if (cena.emCombate) return;
  document.querySelectorAll('.painel-lateral').forEach((p) => p.remove());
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

function abrirFerraria(cena) { abrirOficina(cena, 'ferreiro'); }

function abrirOficina(cena, oficina = 'ferreiro') {
  if (cena.emCombate) return;
  document.querySelectorAll('.painel-lateral').forEach((p) => p.remove());
  const info = REGRAS.OFICINAS[oficina] || REGRAS.OFICINAS.ferreiro;
  const painel = document.createElement('div');
  painel.id = 'painel-ferraria';
  painel.className = 'painel-lateral';
  document.body.appendChild(painel);
  let msg = '';

  const desenhar = () => {
    const p = cena.personagem;
    const pr = p.profissoes[oficina] || { nivel: 1, xp: 0 };
    const receitas = Object.entries(REGRAS.RECEITAS)
      .filter(([, r]) => !r.oculta && (r.oficina || 'ferreiro') === oficina && (!r.classe || r.classe === p.classe))
      .sort((a, b) => a[1].nivel - b[1].nivel || a[1].slot.localeCompare(b[1].slot))
      .map(([id, r]) => {
        const erro = REGRAS.podeForjar(p, id);
        const bloqueada = pr.nivel < r.nivel;
        const cj = r.conjunto && REGRAS.CONJUNTOS[r.conjunto];
        return `<div class="receita com-icone ${bloqueada ? 'bloqueada' : ''}">
          ${iconeEquipamentoHtml(r)}
          <div class="receita-corpo">
            <div><b>${r.nome}</b> <small>${REGRAS.SLOTS[r.slot]} · ${info.nome} ${r.nivel}</small>${cj ? ` <small class="tag-conjunto">◆ ${cj.nome}</small>` : ''}</div>
            <small>${textoFaixa(r)}</small>
            <small class="custo">${textoCusto(p, r.custo)}</small>
            <button data-forjar="${id}" ${erro ? 'disabled' : ''}>${info.verbo}</button>
          </div>
        </div>`;
      }).join('');

    const itensDaOficina = p.inventario.itens.filter((it) => {
      const rec = REGRAS.RECEITAS[it.receita];
      return (it.oficina || (rec && rec.oficina) || 'ferreiro') === oficina;
    });
    const itens = itensDaOficina.map((it) => {
      const max = (it.aprimoramento || 0) >= REGRAS.APRIMORAMENTO_MAX;
      const custo = max ? null : REGRAS.custoAprimorar(it);
      const rar = it.raridade && REGRAS.RARIDADES?.[it.raridade];
      const tagRar = rar ? ` <span class="tag-raridade ${it.raridade}" style="--rc:${rar.cor}">★ ${rar.nome}</span>` : '';
      return `<div class="receita com-icone ${it.raridade || ''}">
        ${iconeEquipamentoHtml(it)}
        <div class="receita-corpo">
          <div><b>${it.nome}${it.aprimoramento ? ' +' + it.aprimoramento : ''}</b>${tagRar} <small>${REGRAS.SLOTS[it.slot]}</small></div>
          <small>${REGRAS.descreverItem(it)}</small>
          ${max ? '<small>Aprimoramento máximo.</small>' : `<small class="custo">${textoCusto(p, custo)}</small>`}
          <button data-aprimorar="${it.id}" ${max || !REGRAS.temMateriais(p, custo || {}) ? 'disabled' : ''}>Aprimorar</button>
        </div>
      </div>`;
    }).join('') || `<p class="nota">Nenhum item desta oficina ainda. Produza o primeiro acima ou traga Relíquias dropadas.</p>`;

    painel.innerHTML = `
      <div class="cabeca">
        <div><h2>${info.npc}</h2><small>${info.nome} nível ${pr.nivel} · ${pr.xp}/${REGRAS.xpProfissao(pr.nivel)} XP</small></div>
        <button class="fechar" aria-label="Fechar">×</button>
      </div>
      <p class="nota">${info.desc}</p>
      <p class="msg-painel">${msg}</p>
      <h3>${info.verbo}</h3>
      <p class="nota">Os atributos são sorteados dentro da faixa. Itens produzidos vão para a bolsa (B).</p>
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
        const profNome = REGRAS.OFICINAS[r.profissao || oficina]?.nome || info.nome;
        const nvNovo = cena.personagem.profissoes[r.profissao || oficina]?.nivel || 1;
        msg = `Produziu ${r.item.nome}: ${REGRAS.descreverItem(r.item)}. +${r.xp} XP de ${profNome}`
          + (r.subiu ? `. ${profNome} subiu para o nível ${nvNovo}!` : '.');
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
