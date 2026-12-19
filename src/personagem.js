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

    // subclasses (níveis 20 e 40) e o kit da classe; o jogador escolhe 6 ativas
    const COR_HAB = { neutra: '#8a857c', rubro: '#d9573f', anil: '#7da6d8', aureo: '#e2c77e', violeta: '#a88ad0' };
    const NOME_COR = { neutra: 'neutra', rubro: 'Rubro', anil: 'Anil', aureo: 'Áureo', violeta: 'Violeta' };
    const subclasses = (REGRAS.SUBCLASSES[p.classe] || []).map((sc) => {
      const tem = p.nivel >= sc.nivel;
      return `<li class="${tem ? '' : 'trancada'}"><b>${sc.nome}</b> <small>nível ${sc.nivel}${tem ? '' : ' · ainda não'}</small><br><span>Passiva ${sc.passiva}: ${sc.desc}</span></li>`;
    }).join('');
    const ativas = REGRAS.ativasDe(p);
    const kit = REGRAS.KITS[p.classe] || [];
    const habilidades = kit.map(([nv, id, cor]) => {
      const h = REGRAS.HABILIDADES[id], tem = p.nivel >= nv;
      const icone = `<img src="arte/habilidades/${h.icone}.png" alt="">`;
      return `<label class="hab ${tem ? '' : 'trancada'}" style="--c:${COR_HAB[cor]}">
        <input type="checkbox" data-ativa="${id}" ${ativas.includes(id) ? 'checked' : ''} ${tem ? '' : 'disabled'}>
        ${icone}<span><b>${h.nome}</b> <small class="tagcor">${NOME_COR[cor]}</small><small>${tem ? `${h.custo} energia${h.recarga ? ` · recarga ${h.recarga}` : ''}` : `aprende no nível ${nv}`}</small><em>${h.desc}</em></span></label>`;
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

    let notaMatiz = 'Cada ponto deixa as habilidades dessa cor 2% mais fortes. Até 2 cores; vizinhas no círculo dão +5% a mais nas duas.';
    if (usadas.length === 2) {
      notaMatiz = a.sinergia
        ? `Sinergia ativa: ${REGRAS.INFO_MATIZ[usadas[0][0]].nome} e ${REGRAS.INFO_MATIZ[usadas[1][0]].nome} são vizinhas (+5% de força nas duas).`
        : 'Cores opostas: sem bônus de sinergia, mas com mais variedade.';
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
      <h3>Habilidades ativas <span class="livres" data-cont>${ativas.length}/${REGRAS.MAX_ATIVAS}</span></h3>
      <p class="nota">Marque até ${REGRAS.MAX_ATIVAS} para levar ao combate. Só dá para trocar fora da luta.</p>
      <div class="kit">${habilidades}</div>
      <button class="salvar-ativas" disabled>Salvar habilidades ativas</button>
      <h3>Subclasses</h3>
      <ul class="habs">${subclasses}</ul>
      <h3>Cores <span class="livres">${p.pontos_livres} ponto${p.pontos_livres === 1 ? '' : 's'} para distribuir</span></h3>
      <p class="nota">${notaMatiz}</p>
      <div class="matizes">${matizes}</div>
      <button class="redistribuir" ${usadas.length ? '' : 'disabled'}>Redistribuir pontos</button>
      <h3>Equipamento e bolsa</h3>
      <button class="abrir-bolsa">Abrir a bolsa (B)</button>
      <h3>Profissões</h3>
      <div class="lista">${prof('minerador', 'Minerador')}${prof('ferreiro', 'Ferreiro')}</div>
      <p class="nota">Minere os veios clicando neles. Forje na bigorna, perto do centro.</p>
      `;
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
    painel.querySelector('.abrir-bolsa').onclick = () => { painel.remove(); alternarBolsa(cena); };
    // menu de ativas: até 6 marcadas; salvar só quando mudou
    const caixas = [...painel.querySelectorAll('[data-ativa]')];
    const salvar = painel.querySelector('.salvar-ativas');
    const marcadas = () => caixas.filter((c) => c.checked).map((c) => c.dataset.ativa);
    const atualizarMenu = () => {
      const m = marcadas();
      painel.querySelector('[data-cont]').textContent = `${m.length}/${REGRAS.MAX_ATIVAS}`;
      caixas.forEach((c) => { if (!c.checked) c.disabled = c.closest('.hab').classList.contains('trancada') || m.length >= REGRAS.MAX_ATIVAS; });
      salvar.disabled = !m.length || m.join() === ativas.join();
    };
    caixas.forEach((c) => c.addEventListener('change', atualizarMenu));
    atualizarMenu();
    salvar.onclick = () => pedir('ativas', { lista: marcadas() });
  };

  desenhar();
}

// ---------- Bolsa: moedas e poções, equipamento vestido, mochila e materiais ----------
const COR_MATERIAL = {
  ferro: '#b9b2a6', cobre: '#c07a48', cristal: '#9fd0e8', po: '#a8a29a', tinta: '#4a4652', nucleo: '#8a7a9a',
  rubro: '#e0503c', escama: '#e88a40', carvao: '#7a2a22', ambar: '#f0a830', po_luz: '#f2e2a0', lasca: '#c8b48a',
  sal: '#d8f0ff', perola: '#eef6ff', quitina: '#5a7a9a', ametista: '#b070e8', seda: '#6a4a8a', essencia: '#d0a0ff',
};
const ORIGEM_MATERIAL = { rubro: 'Brasaforte', escama: 'Brasaforte', carvao: 'Brasaforte', ambar: 'Solária', po_luz: 'Solária', lasca: 'Solária',
  sal: 'Maré Funda', perola: 'Maré Funda', quitina: 'Maré Funda', ametista: 'Vespéria', seda: 'Vespéria', essencia: 'Vespéria' };

function alternarBolsa(cena) {
  const antigo = document.getElementById('painel-bolsa');
  if (antigo) { antigo.remove(); return; }
  document.getElementById('painel-personagem')?.remove();
  document.getElementById('painel-ferraria')?.remove();
  document.getElementById('painel-loja')?.remove();
  const painel = document.createElement('div');
  painel.id = 'painel-bolsa';
  painel.className = 'painel-lateral';
  document.body.appendChild(painel);

  const desenhar = () => {
    const p = cena.personagem, inv = p.inventario;
    const equipados = new Set(Object.values(p.equipados || {}));
    const slots = Object.entries(REGRAS.SLOTS).map(([slot, nomeSlot]) => {
      const item = inv.itens.find((i) => i.id === p.equipados[slot]);
      const cor = item && item.visual ? (REGRAS.INFO_MATIZ[item.visual.cor] ? '#' + REGRAS.INFO_MATIZ[item.visual.cor].cor.toString(16).padStart(6, '0') : '#c9c4bc') : '#5a4f40';
      return `<div class="vaga-equip ${item ? '' : 'vazia'}" style="--c:${cor}"><small>${nomeSlot}</small>
        <b>${item ? item.nome + (item.aprimoramento ? ' +' + item.aprimoramento : '') : 'vazio'}</b>
        ${item ? `<small>${REGRAS.descreverItem(item)}</small><button data-tirar="${slot}">Tirar</button>` : '<small>forje na bigorna</small>'}</div>`;
    }).join('');
    const mochila = inv.itens.filter((i) => !equipados.has(i.id)).map((it) => {
      const outra = it.classe && it.classe !== p.classe;
      return `<div class="linha"><div class="txt"><b>${it.nome}${it.aprimoramento ? ' +' + it.aprimoramento : ''}</b>
        <small>${REGRAS.SLOTS[it.slot]} · ${REGRAS.descreverItem(it)}${outra ? ' · de outra classe' : ''}</small></div>
        <div class="acoes-item"><button data-equipar="${it.id}" ${outra ? 'disabled' : ''}>Equipar</button><button data-descartar="${it.id}" title="Jogar fora">×</button></div></div>`;
    }).join('') || '<p class="nota">Nada guardado. As armas da sua classe são forjadas na bigorna de qualquer cidade.</p>';
    const mats = Object.entries(inv.materiais || {}).filter(([, q]) => q > 0).map(([m, q]) => `<div class="mat" style="--c:${COR_MATERIAL[m] || '#a8a29a'}">
        <i></i><b>${q}</b><span>${REGRAS.MATERIAIS[m] ? REGRAS.MATERIAIS[m].nome : m}<small>${ORIGEM_MATERIAL[m] || 'mundo cinza'}</small></span></div>`).join('')
      || '<p class="nota">Nenhum material. Monstros e veios dão materiais.</p>';
    painel.innerHTML = `
      <div class="cabeca"><div><h2>Bolsa</h2><small>${p.nome}</small></div><button class="fechar" aria-label="Fechar">×</button></div>
      <div class="tesouro"><div><span class="moeda grande"></span><b>${inv.moedas || 0}</b><small>moedas</small></div><div><span class="frasco grande"></span><b>${inv.pocoes || 0}</b><small>poções de vida</small></div></div>
      <h3>Equipado</h3>
      <div class="vagas-equip">${slots}</div>
      <h3>Mochila</h3>
      <div class="lista">${mochila}</div>
      <h3>Materiais</h3>
      <div class="grade-mats">${mats}</div>
      <p class="nota">Venda materiais e compre poções com a Mercadora Ilsa, na Clareira. Os materiais das cidades fazem as armas da sua classe na bigorna.</p>`;
    painel.querySelector('.fechar').onclick = () => painel.remove();
    const pedir = async (acao, dados) => {
      painel.querySelectorAll('button:not(.fechar)').forEach((b) => { b.disabled = true; });
      const r = await SERVIDOR.acao(cena, acao, dados);
      if (r.erro) cena.mostrarAviso(r.erro);
      cena.salvarProgresso(); cena.atualizarHud();
      if (document.body.contains(painel)) desenhar();
    };
    painel.querySelectorAll('[data-equipar]').forEach((b) => b.onclick = () => pedir('equipar', { item: b.dataset.equipar }));
    painel.querySelectorAll('[data-tirar]').forEach((b) => b.onclick = () => pedir('desequipar', { slot: b.dataset.tirar }));
    painel.querySelectorAll('[data-descartar]').forEach((b) => b.onclick = () => {
      if (confirm('Jogar este item fora? Não dá para desfazer.')) pedir('descartar', { item: b.dataset.descartar });
    });
  };
  desenhar();
}
