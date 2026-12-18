// Tela de personagem: nível, XP, atributos, habilidades e distribuição de pontos nas matizes.
// Abre com a tecla P ou com o botão "Personagem".

function corCss(n) { return '#' + n.toString(16).padStart(6, '0'); }

function alternarPainelPersonagem(cena) {
  document.getElementById('painel-ferraria')?.remove();
  const existente = document.getElementById('painel-personagem');
  if (existente) { existente.remove(); return; }
  if (cena.emCombate) return;

  const painel = document.createElement('div');
  painel.id = 'painel-personagem';
  painel.className = 'painel-lateral';
  document.body.appendChild(painel);

  const desenhar = () => {
    const p = cena.personagem;
    const a = REGRAS.atributos(p);
    const classe = REGRAS.CLASSES[p.classe];
    const prox = REGRAS.xpParaSubir(p.nivel);
    const usadas = REGRAS.matizesUsadas(p);

    const matizes = REGRAS.MATIZES.map((m) => {
      const info = REGRAS.INFO_MATIZ[m];
      const pts = p.matizes[m] || 0;
      const pode = REGRAS.podeInvestir(p, m);
      return `<div class="matiz ${pts ? 'usada' : ''}">
        <span class="cor" style="background:${corCss(info.cor)}"></span>
        <div class="txt"><b>${info.nome}</b><small>${info.bonus}</small></div>
        <span class="pts">${pts}</span>
        <button data-matiz="${m}" ${pode ? '' : 'disabled'} aria-label="Investir em ${info.nome}">+</button>
      </div>`;
    }).join('');

    const habilidades = classe.habilidades.map((id, i) => {
      const h = REGRAS.HABILIDADES[id];
      return `<li><b>${i + 1}. ${h.nome}</b> <small>${h.custo} energia</small><br><span>${h.desc}</span></li>`;
    }).join('');

    const inv = p.inventario;
    const slots = Object.entries(REGRAS.SLOTS).map(([slot, nomeSlot]) => {
      const item = inv.itens.find((i) => i.id === p.equipados[slot]);
      return `<div class="linha"><div class="txt"><small>${nomeSlot}</small>
        <b>${item ? item.nome + (item.aprimoramento ? ' +' + item.aprimoramento : '') : 'vazio'}</b>
        ${item ? `<small>${REGRAS.descreverItem(item)}</small>` : ''}</div>
        ${item ? `<button data-tirar="${slot}">Tirar</button>` : ''}</div>`;
    }).join('');
    const equipados = new Set(Object.values(p.equipados));
    const mochila = inv.itens.filter((i) => !equipados.has(i.id)).map((it) => `<div class="linha">
        <div class="txt"><b>${it.nome}${it.aprimoramento ? ' +' + it.aprimoramento : ''}</b>
        <small>${REGRAS.SLOTS[it.slot]} · ${REGRAS.descreverItem(it)}</small></div>
        <div class="acoes-item"><button data-equipar="${it.id}">Equipar</button><button data-descartar="${it.id}" title="Jogar fora">×</button></div>
      </div>`).join('') || '<p class="nota">Nenhum item guardado. Forje na bigorna da cidade.</p>';
    const mats = Object.entries(inv.materiais).filter(([, q]) => q > 0)
      .map(([m, q]) => `<span>${q}x ${REGRAS.MATERIAIS[m].nome}</span>`).join('') || '<span>nenhum</span>';
    const prof = (id, nome) => { const pr = p.profissoes[id]; return `<div class="linha"><div class="txt"><b>${nome} · nível ${pr.nivel}</b><small>${pr.xp}/${REGRAS.xpProfissao(pr.nivel)} XP</small></div></div>`; };

    let notaMatiz = 'Escolha até 2 matizes. Vizinhas no círculo dão +10% de dano.';
    if (usadas.length === 2) {
      notaMatiz = a.sinergia
        ? `Sinergia ativa: ${REGRAS.INFO_MATIZ[usadas[0][0]].nome} e ${REGRAS.INFO_MATIZ[usadas[1][0]].nome} são vizinhas (+10% de dano).`
        : 'Matizes opostas: sem bônus de sinergia, mas com mais variedade.';
    }

    painel.innerHTML = `
      <div class="cabeca">
        <div><h2></h2><small>${classe.nome} · Nível ${p.nivel}</small></div>
        <button class="fechar" aria-label="Fechar">×</button>
      </div>
      <div class="xp"><i style="width:${p.nivel >= REGRAS.NIVEL_MAX ? 100 : (100 * p.xp / prox)}%"></i></div>
      <small class="xp-txt">${p.nivel >= REGRAS.NIVEL_MAX ? 'Nível máximo' : `${p.xp} / ${prox} XP para o nível ${p.nivel + 1}`}</small>
      <div class="numeros">
        <div><b>${a.vidaMax}</b><small>vida</small></div>
        <div><b>${a.energiaMax}</b><small>energia</small></div>
        <div><b>${Math.round((a.multDano - 1) * 100)}%</b><small>dano extra</small></div>
        <div><b>${Math.round(a.critico * 100)}%</b><small>crítico</small></div>
      </div>
      <h3>Matizes <span class="livres">${p.pontos_livres} ponto${p.pontos_livres === 1 ? '' : 's'} para distribuir</span></h3>
      <p class="nota">${notaMatiz}</p>
      <div class="matizes">${matizes}</div>
      <button class="redistribuir" ${usadas.length ? '' : 'disabled'}>Redistribuir pontos</button>
      <h3>Equipamento</h3>
      <div class="lista">${slots}</div>
      <h3>Mochila</h3>
      <div class="lista">${mochila}</div>
      <h3>Materiais</h3>
      <div class="mats">${mats}</div>
      <h3>Profissões</h3>
      <div class="lista">${prof('minerador', 'Minerador')}${prof('ferreiro', 'Ferreiro')}</div>
      <p class="nota">Minere os veios clicando neles. Forje na bigorna, perto do centro.</p>
      <h3>Habilidades</h3>
      <ul class="habs">${habilidades}</ul>`;
    painel.querySelector('h2').textContent = p.nome;

    painel.querySelector('.fechar').onclick = () => painel.remove();
    // Cada mudança é pedida ao servidor; os botões ficam travados até a resposta
    const pedir = async (acao, dados) => {
      painel.querySelectorAll('button:not(.fechar)').forEach((b) => { b.disabled = true; });
      const r = await SERVIDOR.acao(cena, acao, dados);
      if (r.erro) cena.mostrarAviso(r.erro);
      cena.salvarProgresso(); cena.atualizarHud();
      if (document.body.contains(painel)) desenhar();
    };
    painel.querySelectorAll('[data-matiz]').forEach((b) => b.onclick = () => pedir('investir', { matiz: b.dataset.matiz }));
    painel.querySelectorAll('[data-equipar]').forEach((b) => b.onclick = () => pedir('equipar', { item: b.dataset.equipar }));
    painel.querySelectorAll('[data-tirar]').forEach((b) => b.onclick = () => pedir('desequipar', { slot: b.dataset.tirar }));
    painel.querySelectorAll('[data-descartar]').forEach((b) => b.onclick = () => {
      if (confirm('Jogar este item fora? Não dá para desfazer.')) pedir('descartar', { item: b.dataset.descartar });
    });
    painel.querySelector('.redistribuir').onclick = () => pedir('redistribuir', {});
  };

  desenhar();
}
