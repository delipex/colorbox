/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// Telas separadas do personagem:
//   • Pontos & Atributos (P): status, distribuição de pontos nas cores/matizes e profissões.
//   • Skills / Habilidades (K): escolher as 6 ativas, filtro por cor e subclasses.
//   • Bolsa (B): equipamento 3D, conjuntos, mochila e materiais.

function corCss(n) { return '#' + n.toString(16).padStart(6, '0'); }

function marcarBotaoMenuHud(ativoId) {
  for (const [id] of JANELAS_MENU) document.getElementById(id)?.classList.toggle('ativo', id === ativoId);
}

// Janelas do menu: com uma aberta, a faixa no alto troca direto para outra, sem fechar e procurar o botão de novo.
const JANELAS_MENU = [['btn-personagem', 'painel-pontos', 'Pontos', 0], ['btn-habilidades', 'painel-skills', 'Skills', 1], ['btn-bolsa', 'painel-bolsa', 'Bolsa', 2], ['btn-historia', 'painel-historia', 'Missões', 3],
  ['btn-teleporte', 'painel-teleporte', 'Teleporte', 6], ['btn-mapa', 'mapa-grande', 'Mapa', 5], ['btn-correio', 'painel-correio', 'Correio', 8], ['btn-ranking', 'painel-ranking', 'Ranking', 4]];
function atualizarFaixaDeJanelas() {
  const aberta = JANELAS_MENU.find(([, painel]) => painel !== 'mapa-grande' && document.getElementById(painel));
  let faixa = document.getElementById('faixa-janelas');
  document.body.classList.toggle('com-faixa', !!aberta);
  document.body.classList.toggle('com-painel', !!document.querySelector('.painel-lateral'));
  if (!aberta) { if (faixa) { faixa.remove(); marcarBotaoMenuHud(document.getElementById('mapa-grande') ? 'btn-mapa' : null); } return; }
  if (document.getElementById('mapa-grande')) HUD.fecharMapa();
  if (!faixa) {
    faixa = document.createElement('nav');
    faixa.id = 'faixa-janelas'; faixa.setAttribute('aria-label', 'Trocar de janela');
    faixa.innerHTML = JANELAS_MENU.map(([botao, , nome, i]) => `<button type="button" data-janela="${botao}"><i class="ico-menu" style="--i:${i}"></i><span>${nome}</span></button>`).join('');
    faixa.querySelectorAll('button').forEach((b) => { b.onclick = () => { if (!b.classList.contains('ativa')) document.getElementById(b.dataset.janela)?.click(); }; });
    document.body.appendChild(faixa);
  }
  marcarBotaoMenuHud(aberta[0]);
  faixa.querySelectorAll('button').forEach((b) => {
    const menu = document.getElementById(b.dataset.janela), ativa = b.dataset.janela === aberta[0];
    b.classList.toggle('ativa', ativa); b.setAttribute('aria-current', ativa ? 'page' : 'false');
    b.classList.toggle('aviso', !!menu && (menu.classList.contains('pronta') || menu.classList.contains('novo')));
  });
}
new MutationObserver((mudou) => {
  for (const m of mudou) for (const n of m.removedNodes) n.aoFechar?.();
  atualizarFaixaDeJanelas();
}).observe(document.body, { childList: true });

function fecharPaineisLaterais() {
  document.querySelectorAll('.painel-lateral').forEach((p) => p.remove());
  marcarBotaoMenuHud(null);
}

// ---------- 1. Menu de Pontos & Atributos (tecla P) ----------
function alternarPainelPontos(cena) {
  const existente = document.getElementById('painel-pontos');
  fecharPaineisLaterais();
  if (existente || cena.emCombate) return;

  const painel = document.createElement('div');
  painel.id = 'painel-pontos';
  painel.className = 'painel-lateral';
  document.body.appendChild(painel);
  marcarBotaoMenuHud('btn-personagem');

  // Pontos escolhidos, ainda sem gastar. Só valem depois de confirmar, porque desfazer na praça custa moedas.
  let plano = {}, gastando = false, maisAberto = false;
  const noPlano = () => Object.values(plano).reduce((t, n) => t + n, 0);

  const desenhar = () => {
    const p = cena.personagem;
    if (noPlano() > p.pontos_livres) plano = {};
    const soma = noPlano(), livres = p.pontos_livres - soma;
    const previsto = soma ? { ...p, matizes: { ...p.matizes, ...Object.fromEntries(Object.entries(plano).map(([m, n]) => [m, (p.matizes[m] || 0) + n])) } } : p;
    const a = REGRAS.atributos(p), depois = soma ? REGRAS.atributos(previsto) : a;
    const classe = REGRAS.CLASSES[p.classe], prox = REGRAS.xpParaSubir(p.nivel), max = p.nivel >= REGRAS.NIVEL_MAX;
    const permitidas = REGRAS.coresPermitidas(p), nomeCor = (c) => REGRAS.INFO_MATIZ[c].nome, num = (n) => n.toLocaleString('pt-BR');
    const forca = (at, m) => Math.round(((at.forcaCor[m] || 1) - 1) * 100);
    const subsP = REGRAS.subclassesDe(p.classe, p.nivel, p);
    const subAtualP = subsP.length ? subsP[subsP.length - 1] : null;

    const cartoes = REGRAS.MATIZES.filter((m) => permitidas.includes(m)).map((m) => {
      const info = REGRAS.INFO_MATIZ[m], pts = p.matizes[m] || 0, mais = plano[m] || 0;
      const doItem = Math.max(0, ((a.matizesEfetivas && a.matizesEfetivas[m]) || pts) - pts), antes = forca(a, m), agora = forca(depois, m);
      const pode = livres > 0 && REGRAS.podeInvestir(p, m);
      return `<div class="matiz ${pts + mais ? 'usada' : ''}" style="--c:${corCss(info.cor)}">
        <i class="ico-el g ${m}"></i>
        <div class="cor-topo"><b>${info.nome}</b><em>força +${antes}%${agora !== antes ? ` → <i>+${agora}%</i>` : ''}</em></div>
        <span class="pts" title="${doItem ? `${pts} seus e ${doItem} dos equipamentos` : 'pontos investidos'}">${pts}${mais ? ` <i>+${mais}</i>` : ''}</span>
        <small class="explica">${info.bonus}${doItem ? ` Os equipamentos somam mais ${doItem}.` : ''}</small>
        ${p.pontos_livres ? `<div class="btns-lote">
          <button type="button" data-tira="${m}" ${mais ? '' : 'disabled'} aria-label="Tirar 1 de ${info.nome}">−1</button>
          <button type="button" data-poe="${m}" data-qtd="1" ${pode ? '' : 'disabled'} aria-label="Pôr 1 em ${info.nome}">+1</button>
          ${p.pontos_livres > 5 ? `<button type="button" data-poe="${m}" data-qtd="5" ${pode ? '' : 'disabled'}>+5</button>` : ''}
          <button type="button" data-poe="${m}" data-qtd="999" ${pode ? '' : 'disabled'}>Todos</button>
        </div>` : ''}
      </div>`;
    }).join('');
    const fora = REGRAS.MATIZES.filter((m) => !permitidas.includes(m)).map(nomeCor);
    const eq = a.eq || {}, pct = (v) => `+${Math.round(v * 100)}%`;
    const soma2 = [
      ['Dano pelo seu nível', pct((a.multNivel || 1) - 1)], ['Dano dos equipamentos', pct(eq.dano || 0)], ['Skills sem cor', `+${forca(a, 'neutra')}%`],
      ['Dano que você deixa de levar', `${Math.round((a.reducao || 0) * 100)}%`], eq.vida ? ['Vida dos equipamentos', `+${eq.vida}`] : null, eq.critico ? ['Crítico dos equipamentos', pct(eq.critico)] : null,
    ].filter(Boolean);
    const pr = p.profissoes.minerador || { nivel: 1, xp: 0 }, prof = REGRAS.PROFICIENCIA_CLASSE?.[p.classe];
    const mudaNum = (x, y, suf = '') => (y !== x ? `<b class="sobe">${y}${suf}</b>` : `<b>${x}${suf}</b>`);

    painel.innerHTML = `
      <div class="cabeca">
        <div><h2></h2><small class="linha-ico-cl">${typeof iconeClasseHtml === 'function' ? iconeClasseHtml(subAtualP ? subAtualP.id : p.classe, 16) : ''} ${subAtualP ? `${subAtualP.nome} (${classe.nome})` : classe.nome} · Nível ${p.nivel}</small></div>
        <button class="fechar" aria-label="Fechar">×</button>
      </div>
      <div class="xp"><i style="width:${max ? 100 : (100 * p.xp / prox)}%"></i></div>
      <small class="xp-txt">${max ? 'Nível máximo' : `${Math.floor(100 * p.xp / prox)}% · faltam ${num(prox - p.xp)} XP para o nível ${p.nivel + 1}`}</small>
      <div class="numeros">
        <div>${mudaNum(a.vidaMax, depois.vidaMax)}<small>vida</small></div>
        <div>${mudaNum(a.energiaMax, depois.energiaMax)}<small>energia</small></div>
        <div>${mudaNum(Math.round((a.multDano - 1) * 100), Math.round((depois.multDano - 1) * 100), '%')}<small>dano a mais</small></div>
        <div>${mudaNum(Math.round(a.critico * 100), Math.round(depois.critico * 100), '%')}<small>crítico</small></div>
      </div>
      <h3>Pontos de cor <span class="livres">${p.pontos_livres ? `${livres} para distribuir` : 'tudo distribuído'}</span></h3>
      <p class="nota">${permitidas.length > 2 ? 'Cada ponto dá +1% de força nas skills daquela cor. No nível 20 você escolhe a subclasse, fica com 2 cores e recebe de volta os pontos das outras.'
        : 'Cada ponto dá +1% de força nas skills daquela cor. Usar as duas cores juntas dá +6% nas duas, e a skill mista soma as duas.'}${p.pontos_livres ? '' : ' Você ganha mais pontos ao subir de nível.'}</p>
      <div class="matizes">${cartoes}</div>
      ${fora.length ? `<p class="cores-fora">🔒 ${fora.join(' e ')}: fora da subclasse ${subAtualP ? subAtualP.nome : ''}, que luta com ${permitidas.map(nomeCor).join(' e ')}.</p>` : ''}
      ${soma ? `<div class="barra-plano" role="status"><span>Gastar <b>${soma} ponto${soma > 1 ? 's' : ''}</b>?<br>${Object.entries(plano).filter(([, n]) => n).map(([m, n]) => `${n} em ${nomeCor(m)}`).join(', ')}</span><button type="button" data-desfazer>Desfazer</button><button type="button" class="destaque" data-confirmar ${gastando ? 'disabled' : ''}>Confirmar</button></div>` : ''}
      <details class="mais" ${maisAberto ? 'open' : ''}><summary>De onde vem a sua força</summary><div>
        <table class="tabela-soma">${soma2.map(([n, v]) => `<tr><td>${n}</td><td>${v}</td></tr>`).join('')}<tr><td>Minerador, nível ${pr.nivel}</td><td>${pr.xp}/${REGRAS.xpProfissao(pr.nivel)} XP</td></tr></table>
        ${prof ? `<p class="nota" style="margin:8px 0 0"><b>${classe.nome} usa:</b> ${prof.resumo}, capas e joias.</p>` : ''}
        <p class="nota" style="margin:8px 0 0">Quer refazer os pontos? Fale com a <b>Mercadora Ilsa</b> ou com o <b>Ferreiro</b> na praça. Custa <b>${num(REGRAS.custoResetPontos ? REGRAS.custoResetPontos(p) : 30)} moedas</b>.</p>
      </div></details>`;
    painel.querySelector('h2').textContent = p.nome;
    painel.querySelector('.fechar').onclick = () => fecharPaineisLaterais();
    painel.querySelector('details.mais').ontoggle = (ev) => { maisAberto = ev.target.open; };
    painel.querySelectorAll('[data-poe]').forEach((b) => { b.onclick = () => { const m = b.dataset.poe; plano[m] = (plano[m] || 0) + Math.min(Number(b.dataset.qtd), livres); desenhar(); }; });
    painel.querySelectorAll('[data-tira]').forEach((b) => { b.onclick = () => { const m = b.dataset.tira; plano[m] = Math.max(0, (plano[m] || 0) - 1); desenhar(); }; });
    painel.querySelector('[data-desfazer]')?.addEventListener('click', () => { plano = {}; desenhar(); });
    painel.querySelector('[data-confirmar]')?.addEventListener('click', async () => {
      if (gastando) return;
      gastando = true; painel.querySelectorAll('button:not(.fechar)').forEach((b) => { b.disabled = true; });
      const feito = [];
      for (const [m, n] of Object.entries(plano)) {
        if (!n) continue;
        const r = await SERVIDOR.acao(cena, 'investir', { matiz: m, qtd: n });
        if (r.erro) { cena.mostrarAviso(r.erro); break; }
        feito.push(`${n} em ${nomeCor(m)}`);
      }
      gastando = false; plano = {};
      if (feito.length) cena.mostrarAviso(`Pontos aplicados: ${feito.join(' e ')}.`);
      cena.salvarProgresso(); cena.atualizarHud();
      if (document.body.contains(painel)) desenhar();
    });
  };

  desenhar();
}
// compatibilidade caso algo ainda chame o nome antigo
function alternarPainelPersonagem(cena) { return alternarPainelPontos(cena); }

// Etapas da prova da subclasse, usadas em Skills e em Missões
function etapasProvaHtml(st) {
  if (!st.etapas) return '';
  return `<ol class="etapas-prova">${st.etapas.map((e, i) => `<li class="${e.feita ? 'ok' : i === st.etapa && st.okNivel ? 'atual' : ''}"><span>${e.feita ? '✓ ' : ''}${e.txt} <b>${e.atual}/${e.meta}</b></span>${i === st.etapa && st.okNivel ? `<small>${e.onde}</small>` : ''}</li>`).join('')}</ol>`;
}

// ---------- 2. Menu de Skills / Habilidades (tecla K) ----------
function alternarPainelSkills(cena) {
  const existente = document.getElementById('painel-skills');
  fecharPaineisLaterais();
  if (existente || cena.emCombate) return;

  const painel = document.createElement('div');
  painel.id = 'painel-skills';
  painel.className = 'painel-lateral';
  document.body.appendChild(painel);
  marcarBotaoMenuHud('btn-habilidades');

  let filtroCor = 'todas';
  let confirmarRamo = null; // subclasse esperando o "para sempre"
  let ramoAba = cena.personagem?.estado_servidor?.ramo || 'A';
  let skillAberta = null, abrirTodas = false; // consulta das skills na árvore
  let ordemAtivas = REGRAS.ativasDe(cena.personagem).slice();
  let vaga = null;    // vaga tocada na barra
  let entrando = null; // skill esperando você tocar na que vai sair
  let skillLida = null, subAberta = null, travadasAbertas = false, salvando = false;
  const barraMudou = () => ordemAtivas.length > 0 && ordemAtivas.join() !== REGRAS.ativasDe(cena.personagem).join();
  const salvarBarra = async () => {
    if (salvando || !barraMudou()) return;
    salvando = true;
    const envio = SERVIDOR.acao(cena, 'ativas', { lista: ordemAtivas.slice() });
    cena.salvandoBarra = Promise.race([envio, new Promise((ok) => setTimeout(ok, 4000))]);
    const r = await envio;
    cena.salvandoBarra = null; salvando = false;
    if (r.erro) cena.mostrarAviso(r.erro); else cena.mostrarAviso('Barra de skills salva.');
    ordemAtivas = REGRAS.ativasDe(cena.personagem).slice(); vaga = null; entrando = null;
    cena.salvarProgresso(); cena.atualizarHud();
    if (document.body.contains(painel)) desenhar();
  };
  // fechou ou trocou de janela sem salvar: a barra nova vale assim mesmo. Com uma luta começando, não mexe em nada.
  painel.aoFechar = () => { if (!cena.emCombate && !cena.iniciandoCombate) salvarBarra(); };

  const desenhar = () => {
    const p = cena.personagem;
    const a = REGRAS.atributos(p);
    const classe = REGRAS.CLASSES[p.classe];
    const ativasSalvas = REGRAS.ativasDe(p);
    const kit = REGRAS.KITS[p.classe] || [];
    const pasAtivas = REGRAS.passivasDe(p.classe, p.nivel, p);
    const COR_HAB = { neutra: '#8a857c', rubro: '#d9573f', anil: '#7da6d8', aureo: '#e2c77e', violeta: '#a88ad0' };
    const NOME_COR = { neutra: 'neutra', rubro: 'Rubro', anil: 'Anil', aureo: 'Áureo', violeta: 'Violeta' };
    const vagas = Array.from({ length: REGRAS.MAX_ATIVAS }, (_, i) => {
      const h = REGRAS.HABILIDADES[ordemAtivas[i]];
      if (!h) return `<button type="button" class="vaga-skill livre" data-vaga="${i}" disabled aria-label="Vaga ${i + 1}, livre"><kbd>${i + 1}</kbd></button>`;
      return `<button type="button" class="vaga-skill ${vaga === i ? 'ativa' : ''} ${entrando ? 'troca' : ''}" data-vaga="${i}" style="--c:${COR_HAB[h.cor] || COR_HAB.neutra}" title="${h.nome}" aria-label="Vaga ${i + 1}: ${h.nome}"><img src="arte/habilidades/${h.icone}.png" alt=""><kbd>${i + 1}</kbd></button>`;
    }).join('');
    const hVaga = vaga !== null && REGRAS.HABILIDADES[ordemAtivas[vaga]];
    const linhaVaga = entrando
      ? `<div class="linha-vaga chama" role="status"><span>Toque na skill que vai sair para entrar <b>${REGRAS.HABILIDADES[entrando].nome}</b>.</span><button type="button" data-cancelar-troca>Cancelar</button></div>`
      : hVaga ? `<div class="linha-vaga"><span><b>${hVaga.nome}</b> na tecla ${vaga + 1}</span><button type="button" data-mover="-1" ${vaga ? '' : 'disabled'} aria-label="Mover para a esquerda">◀</button><button type="button" data-mover="1" ${vaga < ordemAtivas.length - 1 ? '' : 'disabled'} aria-label="Mover para a direita">▶</button><button type="button" data-tirar-vaga ${ordemAtivas.length > 1 ? '' : 'disabled'}>Tirar</button></div>`
        : `<p class="nota">${ordemAtivas.length < REGRAS.MAX_ATIVAS ? `${((n) => n > 1 ? `Há ${n} vagas livres` : 'Há 1 vaga livre')(REGRAS.MAX_ATIVAS - ordemAtivas.length)}. Escolha uma skill na lista abaixo.` : 'Toque numa skill da barra para mudar de lugar ou tirar.'}</p>`;

    const aprendidasSet = new Set(REGRAS.aprendidas(p.classe, p.nivel, p));
    const permitidas = REGRAS.coresPermitidas(p);
    const tagsCor = (h) => [h.cor, h.cor2].filter(Boolean).map((c) => `<small class="tagcor" style="color:${COR_HAB[c]}">${NOME_COR[c]}</small>`).join(' ');
    const ramoAtual = p.estado_servidor?.ramo || null;
    const ramosClasse = REGRAS.RAMOS_SUBCLASSE?.[p.classe] || {};
    // Números da skill com os atributos de agora
    const numerosDe = (h, cor) => {
      const f1 = a.forcaCor[cor] || a.forcaCor.neutra || 1, f2 = h.cor2 ? a.forcaCor[h.cor2] || 1 : 0;
      const fc = h.cor2 ? Math.max(f1, f2) + (Math.min(f1, f2) - 1) * REGRAS.K.MISTA : f1; // skill mista: a maior inteira e 60% da outra
      const mArq = (pasAtivas.arquimago && p.classe === 'tecelao') ? 1.15 : 1;
      const prevs = [];
      if (h.dano && h.dano[1] > 0) prevs.push(`Dano: ${Math.round(h.dano[0] * a.multDano * fc * mArq)}–${Math.round(h.dano[1] * a.multDano * fc * mArq)}${h.golpes > 1 ? ` ×${h.golpes}` : ''}`);
      const inv = h.invocar && h.invocar.dano, arm = h.planta || h.campo;
      if (inv) prevs.push(`Dano: ${Math.round(inv[0] * a.multDano * fc)}–${Math.round(inv[1] * a.multDano * fc)} por turno`);
      if (arm) prevs.push(`Dano: ${Math.round(arm.dano * a.multDano * fc)}`);
      if (h.escudo) prevs.push(`Escudo: ${Math.round(h.escudo[0] * fc * (a.multEscudo || 1))}–${Math.round(h.escudo[1] * fc * (a.multEscudo || 1))}`);
      if (h.cura) prevs.push(`Cura: ${Math.round(h.cura[0] * fc * (a.multCura || 1) * mArq)}–${Math.round(h.cura[1] * fc * (a.multCura || 1) * mArq)}`);
      return prevs;
    };
    // Explica só os efeitos que a skill cita
    const EFEITOS = [
      [/brasa/i, 'rubro', 'Brasa', 'queima a cada turno. Com 5, explode e fere quem está em volta.'],
      [/\bsel(o|a|ado|ados)\b/i, 'aureo', 'Selo', 'o alvo selado sofre 15% mais dano.'],
      [/\bfrio\b|congela|esfria/i, 'anil', 'Frio', 'cada um tira 1 de energia e 10% da força. Com 3, congela e o alvo perde o turno. Chefe só bate pela metade.'],
      [/\bdoses?\b|veneno|envenena/i, 'violeta', 'Dose de veneno', 'fere a cada turno e acumula até 10.'],
    ];
    const ALVO_TXT = { inimigo: 'em um inimigo', area: 'em volta de você', si: 'em você', casa: 'em uma casa do chão', zona: 'em área' };
    const detalheSkill = (h, cor) => {
      const nums = numerosDe(h, cor);
      const alc = h.alcance ? (h.alcance[0] === h.alcance[1] ? `${h.alcance[1]}` : `${h.alcance[0]} a ${h.alcance[1]}`) : '';
      return `<p>${h.desc}</p>
        <div class="dados"><span>${h.custo} de energia</span><span>${ALVO_TXT[h.alvo] || ''}</span>${alc ? `<span>alcance ${alc}</span>` : ''}${h.recarga ? `<span>recarga de ${h.recarga} turno${h.recarga > 1 ? 's' : ''}</span>` : ''}</div>
        ${nums.length ? `<div class="agora">${nums.join(' · ')} <small>com seus atributos de hoje</small></div>` : ''}
        ${EFEITOS.filter(([re]) => re.test(h.desc)).map(([, c, n, t]) => `<div class="efeito"><b style="color:${COR_HAB[c]}">${n}:</b> ${t}</div>`).join('')}`;
    };
    // Lista: primeiro as que você já sabe, depois as próximas e, fechadas, as que nunca serão suas
    const ficha = ([nv, id, cor, sub, ramo]) => {
      const rObj = ramo && ramosClasse[ramo], sc = rObj ? (sub === 2 ? rObj.sub2 : rObj.sub1) : null;
      const outroRamo = !!(ramo && ramoAtual && ramo !== ramoAtual), outraCor = cor !== 'neutra' && !permitidas.includes(cor);
      const tem = aprendidasSet.has(id);
      let falta = '';
      if (!tem) {
        if (outroRamo) falta = `Só para ${sc?.nome || 'a outra subclasse'}`;
        else if (outraCor) falta = `Fora das suas cores (${permitidas.map((c) => NOME_COR[c]).join(' e ')})`;
        else if (p.nivel < nv) falta = `Aprende no nível ${nv}`;
        else if (ramo && !ramoAtual) falta = `Precisa da subclasse ${ramosClasse[ramo].sub1.nome}`;
        else if (sub) falta = `Precisa da prova da ${sub}ª subclasse`;
      }
      return { nv, id, cor, h: REGRAS.HABILIDADES[id], sc, tem, falta, nunca: !tem && (outroRamo || outraCor) };
    };
    const todas = kit.map(ficha), sabe = todas.filter((o) => o.tem), proximas = todas.filter((o) => !o.tem && !o.nunca).sort((x, y) => x.nv - y.nv), nunca = todas.filter((o) => o.nunca);
    const cartaoSkill = ({ id, cor, h, sc, tem, falta }) => {
      const na = ordemAtivas.indexOf(id), aberta = skillLida === id, nums = numerosDe(h, cor);
      return `<div class="sk ${tem ? '' : 'fechada'} ${na >= 0 ? 'na-barra' : ''}" style="--c:${COR_HAB[cor]}">
        <button type="button" class="sk-corpo" data-ler="${id}" aria-expanded="${aberta}"><img src="arte/habilidades/${h.icone}.png" alt="">
          <span><b>${h.nome}</b><small>${h.cor === 'neutra' ? 'sem cor' : tagsCor(h)}${tem ? ` · ${h.custo} de energia` : sc ? ` · ${sc.nome}` : ''}</small>${tem ? '' : `<small>🔒 ${falta}</small>`}${aberta ? '' : `<small class="sk-desc">${h.desc}</small>`}${tem && nums.length ? `<small class="dano-live">${nums.join(' · ')}</small>` : ''}</span></button>
        ${tem ? `<button type="button" class="sk-por" data-usar="${id}" aria-pressed="${na >= 0}">${na >= 0 ? `✓ Tecla ${na + 1}` : 'Pôr na barra'}</button>` : ''}
        ${aberta ? `<div class="ver-skill" style="--c:${COR_HAB[cor]}">${detalheSkill(h, cor)}</div>` : ''}
      </div>`;
    };
    const filtros = [['todas', 'Todas'], ['neutra', 'Sem cor'], ...permitidas.map((c) => [c, NOME_COR[c]])];
    if (!filtros.some(([id]) => id === filtroCor)) filtroCor = 'todas';
    const passa = (o) => filtroCor === 'todas' || o.cor === filtroCor || o.h.cor2 === filtroCor;

    const m1 = REGRAS.MISSOES.find((m) => m.id === 'despertar_sub1');
    const m2 = REGRAS.MISSOES.find((m) => m.id === 'despertar_sub2_nv50');
    const st1 = m1 ? REGRAS.progressoMissao(p, m1) : null;
    const st2 = m2 ? REGRAS.progressoMissao(p, m2) : null;
    const prova1Feita = !!st1?.feita;
    const prova2Feita = !!st2?.feita;
    const blocoProva = (m, st, nv, id) => `<div class="sub-missao"><small>${st.okNivel ? '📜' : '🔒'} <b>${m.nome}:</b> ${st.okNivel ? m.desc : `abre no nível ${nv}. O que você derrotar antes não conta.`}</small>${etapasProvaHtml(st)}${st.pronta ? `<button type="button" class="btn-resgatar-sub" data-resgatar-sub="${id}">★ Entregar a prova</button>` : ''}</div>`;
    const bannerProvas = `
      ${!prova1Feita && m1 && st1 ? blocoProva(m1, st1, 20, 'despertar_sub1') : ''}
      ${prova1Feita && !ramoAtual ? '<div class="sub-missao"><small>★ <b>Prova entregue.</b> Compare as duas subclasses abaixo, toque nas skills para ler e escolha uma. A escolha é para sempre.</small></div>' : ''}
      ${prova1Feita && ramoAtual && !prova2Feita && m2 && st2 ? blocoProva(m2, st2, 50, 'despertar_sub2_nv50') : ''}`;

    const abasRamos = ['A', 'B'].map((cod) => {
      const r = ramosClasse[cod];
      if (!r) return '';
      const ativo = ramoAba === cod;
      const esc = ramoAtual === cod;
      const ico1 = typeof iconeClasseHtml === 'function' ? iconeClasseHtml(r.sub1.id, 15) : '';
      return `<button type="button" data-aba-ramo="${cod}" class="${ativo ? 'ativa' : ''}">${ico1}<span>${r.sub1.nome}${esc ? ' ✓' : ''}</span></button>`;
    }).join('');
    const cardRamoAtivo = (() => {
      const cod = ramosClasse[ramoAba] ? ramoAba : 'A';
      const r = ramosClasse[cod];
      if (!r) return '';
      const escolhido = ramoAtual === cod;
      const outroEscolhido = ramoAtual && ramoAtual !== cod;
      const ico1 = typeof iconeClasseHtml === 'function' ? iconeClasseHtml(r.sub1.id, 18) : '';
      const ico2 = typeof iconeClasseHtml === 'function' ? iconeClasseHtml(r.sub2.id, 18) : '';
      const podeEscolher = prova1Feita && !ramoAtual;
      const ficam = REGRAS.PARES[p.classe][cod], saem = REGRAS.MATIZES.filter((c) => !ficam.includes(c)), voltam = saem.reduce((s, c) => s + (p.matizes?.[c] || 0), 0);
      const cores = (l) => l.map((c) => `<b style="color:${COR_HAB[c]}">${NOME_COR[c]}</b>`).join(' e ');
      const nosTrilha = (ordem) => kit
        .filter(([, , , sub, ramo]) => sub === ordem && ramo === cod)
        .sort((a, b) => a[0] - b[0])
        .map(([nv, id, cor]) => {
          const h = REGRAS.HABILIDADES[id];
          const aberta = abrirTodas || skillAberta === id;
          const liberada = aprendidasSet.has(id);
          const marco = nv === 20 || nv === 50;
          const estadoNo = ramoAtual && ramoAtual !== cod ? 'fora' : liberada ? 'liberada' : 'trancada';
          return `<button type="button" class="no-trilha ${estadoNo} ${marco ? 'marco' : ''}" data-ver-skill="${id}" aria-expanded="${aberta}" aria-controls="ver-${id}">
            <img src="arte/habilidades/${h.icone}.png" alt="">
            <span><b>${h.nome}</b><small>Nv ${nv}${liberada ? ' · ✓' : ''} ${h.cor === 'neutra' ? '' : tagsCor(h)}</small></span>
          </button><div class="ver-skill" id="ver-${id}" style="--c:${COR_HAB[cor]}" ${aberta ? '' : 'hidden'}>${detalheSkill(h, cor)}</div>`;
        }).join('');
      return `<div class="ramo-card ${escolhido ? 'ativo' : ''} ${outroEscolhido ? 'fechado' : ''}">
        <div class="sub-linha-ico">${ico1}<b>${r.sub1.nome}</b> ${REGRAS.PARES[p.classe][cod].map((c) => `<small class="tagcor" style="color:${COR_HAB[c]}">${NOME_COR[c]}</small>`).join(' + ')} <small>${escolhido ? '✓ Ativo' : outroEscolhido ? 'Fechado' : 'Nv 20'}</small></div>
        <small class="ramo-resumo">${r.resumo}</small>
        <div class="ramo-etapa"><b>Nv 20 · ${r.sub1.nome}:</b> ${r.sub1.passiva} — ${r.sub1.desc}</div>
        <div class="ramo-etapa">${ico2} <b>Nv 50 · ${r.sub2.nome}:</b> ${r.sub2.passiva} — ${r.sub2.desc}</div>
        <div class="dica-trilha"><span>Toque numa skill para ver o que ela faz.</span><button type="button" data-abrir-todas>${abrirTodas ? 'Fechar todas' : 'Abrir todas'}</button></div>
        <div class="trilhas-subclasse">
          <section><h4>${ico1} ${r.sub1.nome} · Nv 20–49</h4><div class="nos-trilha">${nosTrilha(1)}</div></section>
          <section><h4>${ico2} ${r.sub2.nome} · Nv 50–60</h4><div class="nos-trilha">${nosTrilha(2)}</div></section>
        </div>
        ${!podeEscolher ? '' : confirmarRamo !== cod ? `<button type="button" class="btn-escolher-ramo" data-pedir-ramo="${cod}">★ Escolher ${r.sub1.nome}</button>`
          : `<div class="confirma-ramo" role="alertdialog" aria-label="Confirmar subclasse"><b>${r.sub1.nome} para sempre?</b>
            <p>Ficam com você: ${cores(ficam)}, as skills de ${r.sub1.nome} agora e as de ${r.sub2.nome} depois da prova do Nv 50.</p>
            <p>Travam: ${cores(saem)} e todas as skills deles.${voltam ? ` Os ${voltam} pontos que você pôs neles voltam para você distribuir.` : ''}</p>
            <p>Não dá para trocar depois, nem resetando os pontos na praça.</p>
            <div><button type="button" data-voltar-ramo>Pensar mais</button><button type="button" class="btn-escolher-ramo" data-escolher-ramo="${cod}">Sim, ser ${r.sub1.nome}</button></div></div>`}
      </div>`;
    })();
    const subclasses = `${bannerProvas}<div class="abas-ramo">${abasRamos}</div>${cardRamoAtivo}`;

    const subAt = REGRAS.subclassesDe(p.classe, p.nivel, p).at(-1), mudou = barraMudou();
    const escolher = prova1Feita && !ramoAtual, provaPronta = st1?.pronta || (prova1Feita && ramoAtual && st2?.pronta);
    if (subAberta === null) subAberta = !!(escolher || provaPronta);
    const chamada = escolher ? ['Sua prova foi entregue', 'Compare as duas subclasses e escolha a sua.'] : provaPronta ? ['Prova concluída', 'Entregue para liberar as skills novas.'] : null;

    painel.innerHTML = `
      <div class="cabeca">
        <div><h2>Skills</h2><small>${subAt ? `${subAt.nome} (${classe.nome})` : classe.nome} · Nível ${p.nivel}</small></div>
        <button class="fechar" aria-label="Fechar">×</button>
      </div>
      ${chamada ? `<button type="button" class="chama-sub" data-ir-sub><b>★ ${chamada[0]}</b><small>${chamada[1]}</small></button>` : ''}
      <h3>Sua barra <span class="livres">${ordemAtivas.length} de ${REGRAS.MAX_ATIVAS}</span></h3>
      <div class="barra-skills">${vagas}</div>
      ${linhaVaga}
      ${mudou ? `<div class="barra-plano" role="status"><span>Você mudou a barra.</span><button type="button" data-desfazer-barra>Desfazer</button><button type="button" class="destaque" data-salvar-barra>Salvar</button></div>` : ''}
      <h3>Skills que você sabe <span class="livres">${sabe.length}</span></h3>
      <div class="filtros-skills">${filtros.map(([id, nome]) => `<button type="button" data-fcor="${id}" class="${filtroCor === id ? 'ativa' : ''}" aria-pressed="${filtroCor === id}">${nome}</button>`).join('')}</div>
      <div class="lista-sk">${sabe.filter(passa).map(cartaoSkill).join('') || '<p class="nota">Você ainda não sabe nenhuma skill desta cor.</p>'}</div>
      ${proximas.length ? `<h3>Próximas <span class="livres">${proximas.length}</span></h3><div class="lista-sk">${proximas.slice(0, 3).map(cartaoSkill).join('')}</div>` : ''}
      <details class="mais" data-det="sub" ${subAberta ? 'open' : ''}><summary>${ramoAtual ? `Subclasse: ${ramosClasse[ramoAtual].sub1.nome}` : 'Subclasses do nível 20'}</summary><div class="habs-ramos">${subclasses}</div></details>
      ${nunca.length ? `<details class="mais" data-det="nunca" ${travadasAbertas ? 'open' : ''}><summary>Fora do seu caminho (${nunca.length})</summary><div class="lista-sk">${nunca.map(cartaoSkill).join('')}</div></details>` : ''}`;

    painel.querySelectorAll('details[data-det]').forEach((d) => { d.ontoggle = () => { if (d.dataset.det === 'sub') subAberta = d.open; else travadasAbertas = d.open; }; });
    painel.querySelector('[data-ir-sub]')?.addEventListener('click', () => { const d = painel.querySelector('[data-det=sub]'); d.open = subAberta = true; d.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
    painel.querySelector('[data-salvar-barra]')?.addEventListener('click', salvarBarra);
    painel.querySelector('[data-desfazer-barra]')?.addEventListener('click', () => { ordemAtivas = ativasSalvas.slice(); vaga = entrando = null; desenhar(); });
    painel.querySelector('[data-cancelar-troca]')?.addEventListener('click', () => { entrando = null; desenhar(); });
    painel.querySelectorAll('[data-vaga]').forEach((b) => { b.onclick = () => {
      const i = Number(b.dataset.vaga);
      if (entrando) { ordemAtivas[i] = entrando; entrando = null; vaga = i; } else vaga = vaga === i ? null : i;
      desenhar();
    }; });
    painel.querySelectorAll('[data-mover]').forEach((b) => { b.onclick = () => { const j = vaga + Number(b.dataset.mover); [ordemAtivas[vaga], ordemAtivas[j]] = [ordemAtivas[j], ordemAtivas[vaga]]; vaga = j; desenhar(); }; });
    painel.querySelector('[data-tirar-vaga]')?.addEventListener('click', () => { ordemAtivas.splice(vaga, 1); vaga = null; desenhar(); });
    painel.querySelectorAll('[data-ler]').forEach((b) => { b.onclick = () => { skillLida = skillLida === b.dataset.ler ? null : b.dataset.ler; desenhar(); }; });
    painel.querySelectorAll('[data-usar]').forEach((b) => { b.onclick = () => {
      const id = b.dataset.usar, i = ordemAtivas.indexOf(id);
      entrando = null;
      if (i >= 0) { vaga = i; painel.scrollTop = 0; } // já está na barra: mostra onde, para mover ou tirar
      else if (ordemAtivas.length < REGRAS.MAX_ATIVAS) { ordemAtivas.push(id); vaga = null; }
      else { entrando = id; vaga = null; painel.scrollTop = 0; }
      desenhar();
    }; });
    painel.querySelector('.fechar').onclick = () => fecharPaineisLaterais();
    painel.querySelectorAll('[data-aba-ramo]').forEach((b) => b.onclick = () => { ramoAba = b.dataset.abaRamo; desenhar(); });
    // Consulta: abre a explicação no lugar, sem redesenhar o painel (a rolagem não pula)
    const mostrarSkills = () => {
      painel.querySelectorAll('[data-ver-skill]').forEach((b) => {
        const sim = abrirTodas || skillAberta === b.dataset.verSkill;
        b.setAttribute('aria-expanded', sim); b.nextElementSibling.hidden = !sim;
      });
      const t = painel.querySelector('[data-abrir-todas]'); if (t) t.textContent = abrirTodas ? 'Fechar todas' : 'Abrir todas';
    };
    painel.querySelectorAll('[data-ver-skill]').forEach((b) => b.onclick = () => {
      const id = b.dataset.verSkill;
      skillAberta = !abrirTodas && skillAberta === id ? null : id; abrirTodas = false;
      mostrarSkills();
      if (skillAberta) b.nextElementSibling.scrollIntoView({ block: 'nearest' });
    });
    painel.querySelector('[data-abrir-todas]')?.addEventListener('click', () => { abrirTodas = !abrirTodas; skillAberta = null; mostrarSkills(); });
    painel.querySelectorAll('[data-fcor]').forEach((b) => b.onclick = () => { filtroCor = b.dataset.fcor; desenhar(); });
    painel.querySelectorAll('[data-pedir-ramo]').forEach((b) => b.onclick = () => { confirmarRamo = b.dataset.pedirRamo; desenhar(); painel.querySelector('.confirma-ramo')?.scrollIntoView({ block: 'nearest' }); painel.querySelector('[data-voltar-ramo]')?.focus({ preventScroll: true }); });
    painel.querySelector('[data-voltar-ramo]')?.addEventListener('click', () => { confirmarRamo = null; desenhar(); });
    painel.querySelectorAll('[data-escolher-ramo]').forEach((b) => {
      b.onclick = async () => {
        const cod = b.dataset.escolherRamo;
        b.disabled = true;
        const r = await SERVIDOR.acao(cena, 'escolherRamo', { ramo: cod });
        if (r.erro) cena.mostrarAviso(r.erro);
        else cena.mostrarAviso(`★ Subclasse escolhida: ${r.resposta.nome}! Suas novas skills foram liberadas.`, 4200);
        cena.salvarProgresso(); cena.atualizarHud();
        if (document.body.contains(painel)) desenhar();
      };
    });
    painel.querySelectorAll('[data-resgatar-sub]').forEach((b) => {
      b.onclick = async () => {
        b.disabled = true;
        const r = await SERVIDOR.acao(cena, 'resgatarMissao', { id: b.dataset.resgatarSub });
        if (r.erro) cena.mostrarAviso(r.erro);
        else {
          cena.mostrarAviso(`★ Subclasse desbloqueada! (+${r.resposta.xp} XP · +${r.resposta.moedas} moedas)`, 4000);
          HUD.sistema(`★ Subclasse desbloqueada: +${r.resposta.xp} XP${r.resposta.moedas ? ` · +${r.resposta.moedas} moedas` : ''}`);
        }
        cena.salvarProgresso(); cena.atualizarHud();
        if (document.body.contains(painel)) desenhar();
      };
    });
  };

  desenhar();
}

// ---------- Bolsa: moedas e poções, equipamento vestido, mochila e materiais ----------
const COR_MATERIAL = {
  elixir_xp_3h: '#ffd166', pocao_xp_natal: '#ff5c5c',
  ferro: '#b9b2a6', cobre: '#c07a48', cristal: '#9fd0e8', po: '#a8a29a', tinta: '#4a4652', nucleo: '#8a7a9a',
  rubro: '#e0503c', escama: '#e88a40', carvao: '#7a2a22', ambar: '#f0a830', po_luz: '#f2e2a0', lasca: '#c8b48a',
  sal: '#d8f0ff', perola: '#eef6ff', quitina: '#5a7a9a', ametista: '#b070e8', seda: '#6a4a8a', essencia: '#d0a0ff',
};
const ORIGEM_MATERIAL = { elixir_xp_3h: 'use na Bolsa', pocao_xp_natal: 'presente de Natal', rubro: 'Brasaforte', escama: 'Brasaforte', carvao: 'Brasaforte', ambar: 'Solária', po_luz: 'Solária', lasca: 'Solária',
  sal: 'Maré Funda', perola: 'Maré Funda', quitina: 'Maré Funda', ametista: 'Vespéria', seda: 'Vespéria', essencia: 'Vespéria' };

function alternarBolsa(cena) {
  const antigo = document.getElementById('painel-bolsa');
  fecharPaineisLaterais();
  if (antigo || cena.emCombate) return;
  const painel = document.createElement('div');
  painel.id = 'painel-bolsa';
  painel.className = 'painel-lateral';
  document.body.appendChild(painel);
  marcarBotaoMenuHud('btn-bolsa');

  const abrirDetalheItem = (item, titulo = 'Detalhes do item') => {
    if (!item) return;
    document.getElementById('modal-detalhe-item')?.remove();
    const rar = item.raridade && REGRAS.RARIDADES?.[item.raridade];
    const req = REGRAS.nivelRequeridoEquip ? REGRAS.nivelRequeridoEquip(item) : 1;
    const modal = document.createElement('div');
    modal.id = 'modal-detalhe-item';
    modal.className = 'modal-detalhe-item';
    modal.innerHTML = `
      <div class="detalhe-caixa ${item.raridade || ''}">
        <button type="button" class="detalhe-fechar" aria-label="Fechar">×</button>
        <div class="detalhe-icone">${iconeEquipamentoHtml(item)}</div>
        <h3>${item.nome}${item.aprimoramento ? ` +${item.aprimoramento}` : ''}</h3>
        ${rar ? `<small class="detalhe-raro">${rar.nome}</small>` : ''}
        <p>${REGRAS.descreverItem(item)}</p>
        <p><b>Slot:</b> ${REGRAS.SLOTS[item.slot] || item.slot} · <b>Requer:</b> Nv ${req}</p>
        ${item.origem ? `<small>${item.origem}</small>` : ''}
      </div>`;
    document.body.appendChild(modal);
    modal.querySelector('.detalhe-fechar').onclick = () => modal.remove();
    modal.onclick = (ev) => { if (ev.target === modal) modal.remove(); };
  };

  const ANGULOS = [0, 0.78, Math.PI, -0.78];
  const dicaSlotClasse = (classe, slot) => {
    if (slot === 'capa') return 'Capas · Artesã Lira (todas as classes)';
    if (slot === 'anel' || slot === 'anel2' || slot === 'amuleto') return 'Joias · Joalheira Vera (você pode equipar 2 anéis!)';
    const porClasse = {
      guardiao: { arma: 'Armas Pesadas · Ferreiro', secundaria: 'Escudos · Armoreiro Torin', elmo: 'Armadura Pesada · Armoreiro Torin', armadura: 'Armadura Pesada · Armoreiro Torin', botas: 'Botas Pesadas · Armoreiro Torin' },
      lamina:   { arma: 'Adaga (mão dir.) · Ferreiro', secundaria: 'Adaga (mão esq.) · Ferreiro', elmo: 'Couro · Artesã Lira', armadura: 'Couro · Artesã Lira', botas: 'Couro · Artesã Lira' },
      atirador: { arma: 'Arcos · Escultor Gael', secundaria: 'Aljavas · Artesã Lira', elmo: 'Couro · Artesã Lira', armadura: 'Couro · Artesã Lira', botas: 'Couro · Artesã Lira' },
      tecelao:  { arma: 'Cajados · Escultor Gael', secundaria: 'Grimórios e Orbes · Escultor Gael', elmo: 'Tecido · Artesã Lira', armadura: 'Tecido · Artesã Lira', botas: 'Tecido · Artesã Lira' },
    };
    return (porClasse[classe] && porClasse[classe][slot]) || 'Oficinas da praça';
  };
  let idxAng = 0;
  let slotFoco = null, itemMochilaFoco = null; // um dos dois: peça vestida ou peça da mochila
  let aba = 'itens', filtro = 'tudo', ordem = 'novas', conjAberto = false;
  const GRUPO_SLOT = { arma: 'armas', secundaria: 'armas', elmo: 'roupas', armadura: 'roupas', botas: 'roupas', capa: 'roupas', anel: 'joias', anel2: 'joias', amuleto: 'joias' };
  const PESO_RARO = { incomum: 1, raro: 2, epico: 3, lendario: 4, mitico: 5 };
  // Só marca como melhor o que ganha sem perder nada: nenhum atributo menor e pelo menos um maior.
  const forcaItem = (it) => Object.fromEntries(Object.keys(it.atributos || {}).map((k) => [k === 'matiz' && it.matiz ? 'cor_' + it.matiz : k, Array.isArray(it.atributos[k]) ? (it.atributos[k][0] + it.atributos[k][1]) / 2 : REGRAS.valorItem(it, k)]));
  const superaItem = (novo, atual) => { if (!atual) return true; const n = forcaItem(novo), v = forcaItem(atual); return Object.keys(v).every((k) => (n[k] || 0) >= v[k] - 1e-9) && Object.keys(n).some((k) => n[k] > (v[k] || 0) + 1e-9); };

  const desenhar = () => {
    const p = cena.personagem, inv = p.inventario;
    const equipados = new Set(Object.values(p.equipados || {}));
    const cor = VISUAL.corPrincipal(p);
    const ap = VISUAL.aparenciaDe(p);
    const imgBoneco = VISUAL.imagemURL(p.classe, cor, ap, ANGULOS[idxAng]);
    const subsB = REGRAS.subclassesDe(p.classe, p.nivel, p);
    const subAtualB = subsB.length ? subsB[subsB.length - 1] : null;
    const icoClB = typeof iconeClasseHtml === 'function' ? iconeClasseHtml(subAtualB ? subAtualB.id : p.classe, 15) : '';

    const itemNoSlot = (slot) => inv.itens.find((i) => i.id === p.equipados[slot]);
    const badgeRaridade = (it) => {
      if (!it || !it.raridade || !REGRAS.RARIDADES?.[it.raridade]) return '';
      const r = REGRAS.RARIDADES[it.raridade];
      return ` <span class="tag-raridade ${it.raridade}" style="--rc:${r.cor}">★ ${r.nome}</span>`;
    };
    const corBordaItem = (it) => (it && it.raridade && REGRAS.RARIDADES?.[it.raridade]?.cor) || corItemHex(it);
    const desenharSlot = (slot, area) => {
      const nomeSlot = REGRAS.SLOTS[slot];
      const item = itemNoSlot(slot);
      const corBorda = item ? corBordaItem(item) : '#4a3f31';
      const ativo = slotFoco === slot ? 'ativo' : '';
      const titulo = item ? `${item.nome}${item.aprimoramento ? ' +' + item.aprimoramento : ''} — ${REGRAS.descreverItem(item)}` : `${nomeSlot} (vazio) — ${dicaSlotClasse(p.classe, slot)}`;
      const aprCls = item && (item.aprimoramento || 0) >= 5 ? 'aprim-5' : '';
      return `<button type="button" class="doll-slot ${item ? '' : 'vazia'} ${item?.raridade || ''} ${aprCls} ${ativo}" data-slot="${slot}" style="grid-area:${area};--c:${corBorda}" title="${titulo}" aria-pressed="${slotFoco === slot}">
        ${item ? iconeEquipamentoHtml(item) : iconeSlotVazioHtml(slot, nomeSlot)}
        ${item && item.aprimoramento ? `<em class="aprim">+${item.aprimoramento}</em>` : ''}
        <span class="rotulo-slot">${nomeSlot === 'Mão secundária' ? 'Secund.' : nomeSlot}</span>
      </button>`;
    };

    const focoItem = slotFoco && itemNoSlot(slotFoco);
    const livresMochila = inv.itens.filter((i) => !equipados.has(i.id)), maxMochila = REGRAS.MAX_MOCHILA || 50;
    if (itemMochilaFoco && !livresMochila.some((i) => i.id === itemMochilaFoco)) itemMochilaFoco = null;
    const bloqueio = (it) => (REGRAS.motivoBloqueioEquip ? REGRAS.motivoBloqueioEquip(p, it) : (it.classe && it.classe !== p.classe ? 'De outra classe.' : null));
    // onde a peça entraria, para comparar com o que está vestido (anel e adaga têm dois lugares)
    const lugaresDe = (it) => (it.slot === 'anel' ? ['anel', 'anel2'] : p.classe === 'lamina' && REGRAS.tipoEquipDe?.(it) === 'adagas' ? ['arma', 'secundaria'] : [it.slot]);
    const cabeNo = (it, slot) => lugaresDe(it).includes(slot);
    const melhor = (it) => !bloqueio(it) && lugaresDe(it).some((sl) => superaItem(it, itemNoSlot(sl)));
    const noFiltro = (it) => (slotFoco ? cabeNo(it, slotFoco) : filtro === 'tudo' || (filtro === 'uso' ? !bloqueio(it) : filtro === 'melhor' ? melhor(it) : GRUPO_SLOT[it.slot] === filtro));
    const nivelDe = (it) => (REGRAS.nivelRequeridoEquip ? REGRAS.nivelRequeridoEquip(it) : 1);
    const mostrados = livresMochila.map((it, i) => ({ it, i })).filter(({ it }) => noFiltro(it))
      .sort((x, y) => (ordem === 'raras' ? (PESO_RARO[y.it.raridade] || 0) - (PESO_RARO[x.it.raridade] || 0) || nivelDe(y.it) - nivelDe(x.it) : ordem === 'nivel' ? nivelDe(y.it) - nivelDe(x.it) : 0) || y.i - x.i).map(({ it }) => it);
    const quantosMelhores = livresMochila.filter(melhor).length;
    const vazias = Math.max(0, Math.max(5, Math.ceil(mostrados.length / 5) * 5) - mostrados.length);
    const slotsMochilaHtml = mostrados.map((it) => {
      const bloq = bloqueio(it), req = nivelDe(it);
      return `<button type="button" class="mochila-slot ${it.raridade || ''} ${(it.aprimoramento || 0) >= 5 ? 'aprim-5' : ''} ${bloq ? 'incompativel' : ''} ${itemMochilaFoco === it.id ? 'ativo' : ''}" data-mslot="${it.id}" aria-pressed="${itemMochilaFoco === it.id}" style="--c:${corBordaItem(it)}" title="${it.nome}${it.aprimoramento ? ' +' + it.aprimoramento : ''} (${REGRAS.descreverItem(it)})">
        ${iconeEquipamentoHtml(it)}
        ${it.aprimoramento ? `<em class="aprim">+${it.aprimoramento}</em>` : ''}
        ${melhor(it) ? '<span class="sobe" title="Melhor que a peça vestida">▲</span>' : ''}
        <span class="mini-nv ${p.nivel < req ? 'bloq' : ''}">${req}</span>
        ${bloq ? '<span class="mini-lock" title="Você não pode usar">🔒</span>' : ''}
      </button>`;
    }).join('') + '<div class="mochila-slot vazia"></div>'.repeat(vazias);

    const itemSel = itemMochilaFoco && livresMochila.find((i) => i.id === itemMochilaFoco);
    const eqSlotSel = itemSel ? (lugaresDe(itemSel).some((sl) => !itemNoSlot(sl)) ? null : itemNoSlot(lugaresDe(itemSel)[0])) : null;
    const bloqSel = itemSel ? bloqueio(itemSel) : null;
    const runaDe = (it) => (it?.generalista ? `<small class="runa-item">◆ ${REGRAS.RUNAS_ITEM[it.runa]?.nome || 'Encaixe de runa livre: engaste na bigorna do ferreiro'}</small>` : '');
    const tituloItem = (it) => `<b>${it.nome}${it.aprimoramento ? ' +' + it.aprimoramento : ''}${badgeRaridade(it)}</b><div class="etiquetas">${etiquetaNivelEquipHtml(it, p.nivel)} ${etiquetaTipoEquipHtml(it, p.classe)}</div>`;
    // folha presa embaixo: sempre à vista, sem rolar para achar o botão
    const folha = itemSel ? `<div class="folha-item ${itemSel.raridade || ''}" style="--c:${corBordaItem(itemSel)}">
          <button type="button" class="folha-fechar" data-soltar aria-label="Fechar detalhes">×</button>
          <div class="folha-topo">${iconeEquipamentoHtml(itemSel)}<div class="insp-txt">${tituloItem(itemSel)}</div></div>
          <small class="folha-bonus">${REGRAS.SLOTS[itemSel.slot] || itemSel.slot} · ${REGRAS.descreverItem(itemSel)}${itemSel.origem ? ` · ${itemSel.origem}` : ''}</small>${runaDe(itemSel)}
          ${bloqSel ? `<small class="aviso-classe">⛔ ${bloqSel}</small>` : typeof compararItensHtml === 'function' ? compararItensHtml(itemSel, eqSlotSel) : ''}
          <div class="folha-botoes"><button type="button" data-descartar="${itemSel.id}">Jogar fora</button><button type="button" class="destaque" data-equipar="${itemSel.id}" ${bloqSel ? 'disabled' : ''}>${eqSlotSel ? 'Trocar' : 'Equipar'}</button></div>
        </div>`
      : slotFoco ? `<div class="folha-item ${focoItem?.raridade || ''}" style="--c:${focoItem ? corBordaItem(focoItem) : '#4a3f31'}">
          <button type="button" class="folha-fechar" data-soltar aria-label="Fechar detalhes">×</button>
          <div class="folha-topo">${focoItem ? iconeEquipamentoHtml(focoItem) : iconeSlotVazioHtml(slotFoco, REGRAS.SLOTS[slotFoco])}<div class="insp-txt">${focoItem ? tituloItem(focoItem) : `<b>${REGRAS.SLOTS[slotFoco]}: vazio</b><small>${dicaSlotClasse(p.classe, slotFoco)}</small>`}</div></div>
          ${focoItem ? `<small class="folha-bonus">${REGRAS.descreverItem(focoItem)}${focoItem.origem ? ` · ${focoItem.origem}` : ''}</small>${runaDe(focoItem)}` : ''}
          ${focoItem ? `<div class="folha-botoes"><button type="button" data-tirar="${slotFoco}">Tirar</button></div>` : ''}
        </div>` : '';
    const chips = [['tudo', 'Tudo'], ['uso', 'Posso usar'], ...(quantosMelhores ? [['melhor', `▲ Melhores (${quantosMelhores})`]] : []), ['armas', 'Armas'], ['roupas', 'Roupas'], ['joias', 'Joias']];
    const NOME_ORDEM = { novas: 'mais novas', raras: 'mais raras', nivel: 'maior nível' };
    const blocoMochila = `<h3>Mochila <span class="livres ${livresMochila.length >= maxMochila - 5 ? 'cheia' : ''}">${livresMochila.length} de ${maxMochila}</span></h3>
      ${slotFoco ? `<div class="so-slot"><span>Mostrando só: <b>${REGRAS.SLOTS[slotFoco]}</b></span><button type="button" data-soltar>Ver tudo</button></div>`
        : !livresMochila.length ? '' : `<div class="filtros-skills">${chips.map(([id, nome]) => `<button type="button" data-fbolsa="${id}" class="${filtro === id ? 'ativa' : ''}" aria-pressed="${filtro === id}">${nome}</button>`).join('')}<button type="button" class="ordem-bolsa" data-ordem title="Trocar a ordem">⇅ ${NOME_ORDEM[ordem]}</button></div>`}
      ${mostrados.length ? `<div class="mochila-grid">${slotsMochilaHtml}</div>` : `<p class="nota">${livresMochila.length ? 'Nada na mochila com esse filtro.' : 'A mochila está vazia. Monstros e baús dão peças.'}</p>`}`;
    const mats = Object.entries(inv.materiais || {}).filter(([, q]) => q > 0).map(([m, q]) => `<div class="mat" style="--c:${COR_MATERIAL[m] || '#a8a29a'}">
        ${typeof iconeMaterialHtml === 'function' ? iconeMaterialHtml(m) : '<i></i>'}<b>${q}</b><span>${REGRAS.MATERIAIS[m] ? REGRAS.MATERIAIS[m].nome : m}<small>${ORIGEM_MATERIAL[m] || 'mundo cinza'}</small></span></div>`).join('')
      || '<p class="nota">Nenhum material. Monstros e veios dão materiais.</p>';

    const conjuntos = REGRAS.conjuntosAtivos(p);
    const blocoConjuntos = conjuntos.length ? `
      <div class="conjuntos-ativos">
        ${conjuntos.map((cj) => {
          const corCj = COR_ICONE[cj.cor] || '#c9c4bc';
          const txtAtivo = cj.ativo ? `<span class="cj-on">Ativo (${cj.ativo.pecas}p): ${REGRAS.descreverBonus(cj.ativo.bonus) + (cj.ativo.efeito ? ' · ' + cj.ativo.efeito : '')}</span>` : '';
          const txtProx = cj.proximo ? `<small class="cj-prox">Próximo (${cj.proximo.pecas}p): ${REGRAS.descreverBonus(cj.proximo.bonus) + (cj.proximo.efeito ? ' · ' + cj.proximo.efeito : '')}</small>` : '';
          return `<div class="cj-item ${cj.ativo ? 'ativo' : ''}" style="--c:${corCj}">
            <div class="cj-topo"><b>◆ ${cj.nome}</b><small>${Math.min(cj.qtd, cj.maxPecas)}/${cj.maxPecas} peças</small></div>
            ${txtAtivo}${txtProx}
          </div>`;
        }).join('')}
      </div>` : '';

    const cosm = p.estado_servidor?.cosmeticos || {}, meusCosm = (cosm.tem || []).filter((id) => REGRAS.COSMETICOS[id]);
    const blocoCosmeticos = meusCosm.length ? `<h3>Cosméticos <small>só mudam a aparência</small></h3><div class="cosmeticos">${meusCosm.map((id) => {
      const k = REGRAS.COSMETICOS[id], em = cosm.usa?.[k.tipo] === id;
      return `<button type="button" data-cosm="${id}" aria-pressed="${em}" title="${k.desc}"><i class="${k.tipo}" style="background-image:url(arte/cosmeticos/${id}.png?v=b1)"></i><span>${k.nome}<small>${em ? 'Em uso · toque para tirar' : { mascote: 'Mascote', aura: 'Marca no chão', capa: 'Capa' }[k.tipo]}</small></span></button>`;
    }).join('')}</div>` : '';

    const vidaAtual = REGRAS.vidaAtual ? REGRAS.vidaAtual(p) : REGRAS.atributos(p).vidaMax;
    const vidaMax = REGRAS.atributos(p).vidaMax;
    const podeBeberBolsa = vidaAtual < vidaMax && (inv.pocoes || 0) > 0;
    const NOME_POCAO_XP = { elixir_xp_3h: ['🧪 Elixir', '+3h'], pocao_xp_natal: ['🎄 Poção Natalina', '+30 min'] };
    const blocoElixir = Object.entries(REGRAS.POCOES_XP).map(([id, c]) => {
      const qtd = inv.materiais?.[id] || 0, falta = Math.max(0, (Number(p.estado_servidor?.[c.campo]) || 0) - Date.now()), min = Math.ceil(falta / 60000);
      if (!qtd && !falta) return '';
      const [nome, mais] = NOME_POCAO_XP[id], tempo = min >= 60 ? `${Math.floor(min / 60)}h ${min % 60}min` : `${min} min`;
      return `<div class="linha-xp"><span>${nome} ${falta ? `<b>+${c.pct * 100}% XP ativo</b> (${tempo})` : `+${c.pct * 100}% XP das lutas`}${qtd ? ` · <b>${qtd}x</b>` : ''}</span>${qtd ? `<button type="button" class="btn-beber-bolsa" data-usar-xp="${id}">Usar (${mais})</button>` : ''}</div>`;
    }).join('');

    const cjAtivos = conjuntos.filter((cj) => cj.ativo).length;
    const abas = [['itens', 'Equipamento'], ['materiais', 'Materiais'], ['visual', 'Aparência']];
    painel.innerHTML = `
      <div class="cabeca"><div><h2>Bolsa</h2><small class="linha-ico-cl">${icoClB} ${p.nome} · ${subAtualB ? subAtualB.nome : (REGRAS.CLASSES[p.classe]?.nome || p.classe)} · Nv ${p.nivel}</small></div><div class="cabeca-acoes"><button type="button" class="btn-tut" data-abrir-compendio title="Todos os itens do jogo e onde conseguir">📚 Catálogo</button><button class="fechar" aria-label="Fechar">×</button></div></div>
      <div class="tesouro"><div><span class="moeda grande"></span><b>${(inv.moedas || 0).toLocaleString('pt-BR')}</b><small>moedas</small></div><div><span class="frasco grande"></span><b>${inv.pocoes || 0}</b>${podeBeberBolsa ? '<button type="button" class="btn-beber-bolsa" data-beber-pocao>Beber</button>' : '<small>poções</small>'}</div></div>
      ${blocoElixir || ''}
      <div class="abas-bolsa" role="group" aria-label="Partes da bolsa">${abas.map(([id, nome]) => `<button type="button" data-aba-bolsa="${id}" class="${aba === id ? 'ativa' : ''}" aria-pressed="${aba === id}">${nome}</button>`).join('')}</div>
      ${aba === 'materiais' ? `<h3>Materiais</h3><div class="grade-mats">${mats}</div>`
        : aba === 'visual' ? `<div class="linha" style="margin-top:10px"><div class="txt"><b>Elmo</b><small>Só muda a aparência. Os bônus continuam.</small></div><button type="button" data-elmo-visual>${ap?.ocultarElmo ? 'Mostrar elmo' : 'Ocultar elmo'}</button></div>
          ${blocoCosmeticos || '<p class="nota" style="margin-top:10px">Você ainda não tem capas, mascotes nem auras. O Ateliê das cores, em Missões, troca gotas por eles, e os chefões do mundo dão os mais raros.</p>'}`
          : `<div class="doll-grid">
        ${desenharSlot('capa', 'capa')}
        ${desenharSlot('elmo', 'elmo')}
        ${desenharSlot('amuleto', 'amuleto')}
        ${desenharSlot('arma', 'arma')}
        <div class="doll-centro" style="grid-area:boneco">
          <img class="img-boneco" src="${imgBoneco}" alt="${p.nome}" title="Clique para girar">
        </div>
        ${desenharSlot('secundaria', 'sec')}
        ${desenharSlot('armadura', 'armadura')}
        ${desenharSlot('anel', 'anel')}
        ${desenharSlot('anel2', 'anel2')}
        ${desenharSlot('botas', 'botas')}
        <div class="doll-giro" style="grid-area:dir"><button class="girar-esq" type="button" title="Girar esquerda" aria-label="Girar esquerda">◀</button><button class="girar-dir" type="button" title="Girar direita" aria-label="Girar direita">▶</button></div>
      </div>
      ${conjuntos.length ? `<details class="mais" ${conjAberto ? 'open' : ''}><summary>Conjuntos ${cjAtivos ? `(${cjAtivos} ativo${cjAtivos > 1 ? 's' : ''})` : ''}</summary><div>${blocoConjuntos}</div></details>` : ''}
      ${blocoMochila}`}
      ${aba === 'itens' ? folha : ''}`;
    const vestir = (it) => { slotFoco = null; itemMochilaFoco = null; pedir('equipar', { item: it.id }, `${it.nome} equipada.`); };
    painel.querySelectorAll('[data-aba-bolsa]').forEach((b) => { b.onclick = () => { aba = b.dataset.abaBolsa; slotFoco = itemMochilaFoco = null; painel.scrollTop = 0; desenhar(); }; });
    painel.querySelectorAll('[data-fbolsa]').forEach((b) => { b.onclick = () => { filtro = b.dataset.fbolsa; itemMochilaFoco = null; desenhar(); }; });
    painel.querySelectorAll('[data-soltar]').forEach((b) => { b.onclick = () => { slotFoco = itemMochilaFoco = null; desenhar(); }; });
    painel.querySelector('[data-ordem]')?.addEventListener('click', () => { const l = Object.keys(NOME_ORDEM); ordem = l[(l.indexOf(ordem) + 1) % l.length]; desenhar(); });
    const det = painel.querySelector('details.mais'); if (det) det.ontoggle = () => { conjAberto = det.open; };
    painel.querySelector('.fechar').onclick = () => fecharPaineisLaterais();
    painel.querySelector('[data-abrir-compendio]').onclick = () => abrirCompendio(cena);
    painel.querySelectorAll('[data-usar-xp]').forEach((b) => { b.onclick = () => { b.disabled = true; pedir('usarElixirXp', { id: b.dataset.usarXp }); }; });
    const girar = (d) => { idxAng = (idxAng + d + ANGULOS.length) % ANGULOS.length; desenhar(); };
    painel.querySelector('[data-elmo-visual]')?.addEventListener('click', () => {
      const salvo = VISUAL.definirElmoOculto(p, !VISUAL.elmoOculto(p));
      const aparencia = VISUAL.aparenciaDe(p);
      if (cena.jogador?.visual) VISUAL.trocarAparencia(cena, cena.jogador, aparencia);
      cena.rede?.atualizarAparencia?.(aparencia);
      if (!salvo) cena.mostrarAviso('Preferência de elmo válida só nesta sessão.');
      desenhar();
      painel.querySelector('[data-elmo-visual]').focus({ preventScroll: true });
    });
    for (const [sel, d] of [['.girar-esq', -1], ['.girar-dir', 1], ['.img-boneco', 1]]) painel.querySelector(sel)?.addEventListener('click', () => girar(d));
    const pedir = async (acao, dados, deuCerto) => {
      painel.querySelectorAll('button:not(.fechar)').forEach((b) => { b.disabled = true; });
      const r = await SERVIDOR.acao(cena, acao, dados);
      if (r.erro) cena.mostrarAviso(r.erro); else if (deuCerto) cena.mostrarAviso(deuCerto);
      cena.salvarProgresso(); cena.atualizarHud();
      if (document.body.contains(painel)) desenhar();
    };

    painel.querySelectorAll('[data-cosm]').forEach((b) => { b.onclick = () => pedir('cosmetico', { tipo: REGRAS.COSMETICOS[b.dataset.cosm].tipo, id: b.getAttribute('aria-pressed') === 'true' ? null : b.dataset.cosm }); });
    painel.querySelectorAll('.doll-slot').forEach((b) => {
      b.onclick = () => { slotFoco = slotFoco === b.dataset.slot ? null : b.dataset.slot; itemMochilaFoco = null; desenhar(); };
      b.ondblclick = () => { if (itemNoSlot(b.dataset.slot)) pedir('desequipar', { slot: b.dataset.slot }); };
      let longPress = null;
      b.onpointerdown = () => {
        clearTimeout(longPress);
        longPress = setTimeout(() => abrirDetalheItem(itemNoSlot(b.dataset.slot), 'Equipamento equipado'), 520);
      };
      b.onpointerup = b.onpointerleave = () => clearTimeout(longPress);
      b.oncontextmenu = (ev) => {
        ev.preventDefault();
        abrirDetalheItem(itemNoSlot(b.dataset.slot), 'Equipamento equipado');
      };
    });
    painel.querySelectorAll('[data-mslot]').forEach((b) => {
      b.onclick = () => { itemMochilaFoco = itemMochilaFoco === b.dataset.mslot ? null : b.dataset.mslot; desenhar(); };
      b.ondblclick = () => {
        const it = livresMochila.find((i) => i.id === b.dataset.mslot);
        if (it && !bloqueio(it)) vestir(it);
      };
      let longPress = null;
      b.onpointerdown = () => {
        clearTimeout(longPress);
        longPress = setTimeout(() => abrirDetalheItem(livresMochila.find((i) => i.id === b.dataset.mslot), 'Item da mochila'), 520);
      };
      b.onpointerup = b.onpointerleave = () => clearTimeout(longPress);
      b.oncontextmenu = (ev) => {
        ev.preventDefault();
        abrirDetalheItem(livresMochila.find((i) => i.id === b.dataset.mslot), 'Item da mochila');
      };
    });
    painel.querySelectorAll('[data-equipar]').forEach((b) => b.onclick = () => {
      const it = inv.itens.find((i) => i.id === b.dataset.equipar);
      if (it) vestir(it);
    });
    painel.querySelectorAll('[data-tirar]').forEach((b) => b.onclick = () => { slotFoco = null; pedir('desequipar', { slot: b.dataset.tirar }); });
    painel.querySelector('[data-beber-pocao]')?.addEventListener('click', () => pedir('usarPocaoMundo', {}));
    painel.querySelectorAll('[data-descartar]').forEach((b) => b.onclick = () => {
      if (confirm('Jogar este item fora? Não dá para desfazer.')) pedir('descartar', { item: b.dataset.descartar });
    });
  };
  desenhar();
}

function abrirCompendio(cena) {
  if (cena.emCombate) return;
  document.getElementById('painel-bolsa')?.remove();
  document.getElementById('painel-compendio')?.remove();
  const painel = document.createElement('div');
  painel.id = 'painel-compendio';
  painel.className = 'painel-lateral';
  document.body.appendChild(painel);

  const receitas = Object.entries(REGRAS.RECEITAS)
    .filter(([, r]) => !r.oculta)
    .map(([id, r]) => ({ ...r, receita: id, aquisicao: `Forja · ${r.oficina || 'Oficina'}` }));
  const reliquias = Object.entries(REGRAS.RELIQUIAS)
    .filter(([, r]) => REGRAS.emUso(r))
    .map(([id, r]) => ({ ...r, reliquia: id, aquisicao: r.origem || 'Drop de monstro/boss' }));
  const itens = [...receitas, ...reliquias,
    ...REGRAS.ARSENAL.filter(REGRAS.emUso).map(it=>({...it,aquisicao:it.codigo+' · Monstros de nível próximo ou superior · '+REGRAS.descreverItem(it)})),
    ...REGRAS.GENERALISTAS.map(it=>({...it,aquisicao:'Generalista · Chefes 40+ e raids · '+REGRAS.descreverItem(it)}))];
  const escapar = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let pagina=0; const lote=24;
  let filtro = 'itens';
  let busca = '';

  const desenhar = () => {
    const achou = (s) => String(s || '').toLocaleLowerCase('pt-BR').includes(busca.toLocaleLowerCase('pt-BR'));
    const encontrados = itens.filter((it) => {
      const cj = REGRAS.CONJUNTOS[it.conjunto]?.nome || '';
      return filtro !== 'conjuntos' && (filtro === 'itens' || (filtro === 'reliquias' && it.reliquia) || (filtro==='runas' && it.generalista)) && (achou(it.nome) || achou(it.aquisicao) || achou(cj));
    });
    const pags=Math.ceil(encontrados.length/lote);
    const itensHtml=encontrados.slice(pagina*lote,(pagina+1)*lote).map((it) => {
      const rar = REGRAS.RARIDADES[it.raridade];
      const cj = it.conjunto && REGRAS.CONJUNTOS[it.conjunto]?.nome;
      const req = REGRAS.nivelRequeridoEquip(it);
      const custos = it.custo ? Object.entries(it.custo).map(([m, q]) => `${q} ${m}`).join(' · ') : '';
      return `<article class="compendio-card" style="--c:${rar?.cor || '#8a857c'}">
        <div class="compendio-icone">${iconeEquipamentoHtml(it)}</div>
        <div class="compendio-info"><b>${escapar(it.nome)}</b>
          <small>${escapar(REGRAS.SLOTS[it.slot] || it.slot)} · Nv ${req}${rar ? ` · ${escapar(rar.nome)}` : ''}</small>
          ${cj ? `<small>Conjunto: ${escapar(cj)}</small>` : ''}
          <small>${escapar(it.aquisicao)}${custos ? ` · ${escapar(custos)}` : ''}</small>
        </div>
      </article>`;
    }).join('');
    const setsHtml = filtro!=='conjuntos'?'':Object.entries(REGRAS.CONJUNTOS).filter(([id]) => itens.some((it) => it.conjunto === id)).filter(([id, cj]) => achou(cj.nome) || itens.some((it) => it.conjunto === id && achou(it.nome)))
      .map(([id, cj]) => {
        const pecas = itens.filter((it) => it.conjunto === id);
        const bonus = cj.niveis.map((n) => `${n.pecas} peças: ${REGRAS.descreverBonus(n.bonus) + (n.efeito ? ' · ' + n.efeito : '')}`).join(' · ');
        return `<article class="compendio-set" style="--c:${REGRAS.RARIDADES[cj.cor]?.cor || '#c8a35a'}">
          <b>${escapar(cj.nome)}</b><small>${pecas.length ? pecas.map((it) => escapar(it.nome)).join(' · ') : 'Peças obtidas por drops aleatórios de equipamento.'}</small>
          <small>${escapar(bonus)}</small>
        </article>`;
      }).join('');

    painel.innerHTML = `<div class="cabeca"><div><h2>Catálogo de itens</h2><small>Comum–Raro (Nv 1–29) · Épico (Nv 30+) · Mítico (Nv 40+) · Lendário (Nv 45+) · Conjuntos Nv 55+ sempre Épico+</small></div><div class="cabeca-acoes"><button type="button" class="btn-tut" data-voltar-bolsa>← Bolsa</button><button class="fechar" aria-label="Fechar">×</button></div></div>
      <input class="compendio-busca" type="search" placeholder="Buscar item, conjunto ou origem" value="${escapar(busca)}">
      <div class="compendio-filtros"><button type="button" data-filtro-comp="itens" class="${filtro === 'itens' ? 'ativa' : ''}">Todos</button><button type="button" data-filtro-comp="reliquias" class="${filtro === 'reliquias' ? 'ativa' : ''}">Relíquias</button><button type="button" data-filtro-comp="conjuntos" class="${filtro === 'conjuntos' ? 'ativa' : ''}">Conjuntos</button><button type="button" data-filtro-comp="runas" class="${filtro==='runas'?'ativa':''}">Runas</button></div>
      ${filtro==='runas'?'<section class="engaste-px"><b>Runas das masmorras · Engaste na bigorna</b><small>Um encaixe por peça. A remoção devolve a runa. Boss Raid 35%, Chefes de Dungeon 30%, Elites/Errantes 6%, Comuns 0%. Pequena até Nv 19, média do 20 ao 39 e grande a partir do 40. A cor depende da masmorra.</small>'+Object.values(REGRAS.RUNAS_ITEM).filter(r=>achou(r.nome)).map(r=>'<small><span style="color:'+({rubro:'#ff8175',aureo:'#ffd476',anil:'#71ccff',violeta:'#cd9aff'})[r.cor]+'">◆ '+r.nome+'</span>'+' · '+REGRAS.descreverBonus(r.bonus)+' · '+Object.values(ZONAS).filter(z=>z.dungeon&&z.corDungeon===r.cor).map(z=>z.nome).join(', ')+'</small>').join('')+'</section>':''}
      ${filtro === 'conjuntos' ? `<div class="compendio-sets">${setsHtml || '<p class="nota">Nenhum conjunto corresponde à busca.</p>'}</div>` : `${pags>1?'<nav class="compendio-pag"><button class="btn-tut" data-pag="-1" '+(pagina?'':'disabled')+'>← Anterior</button><span>'+(pagina+1)+' / '+pags+' · '+encontrados.length+' itens</span><button class="btn-tut" data-pag="1" '+(pagina+1<pags?'':'disabled')+'>Próxima →</button></nav>':''}<div class="compendio-lista">${itensHtml || '<p class="nota">Nenhum equipamento corresponde à busca.</p>'}</div>`}`;
    painel.querySelector('.fechar').onclick = () => painel.remove();
    painel.querySelector('[data-voltar-bolsa]').onclick = () => { painel.remove(); alternarBolsa(cena); };
    painel.querySelectorAll('[data-pag]').forEach(b=>b.onclick=()=>{pagina+=Number(b.dataset.pag);desenhar();painel.scrollTop=0;});
    painel.querySelector('.compendio-busca').oninput = (ev) => { pagina=0; busca = ev.target.value; const pos = ev.target.selectionStart; desenhar(); const input = painel.querySelector('.compendio-busca'); input.focus(); input.setSelectionRange(pos, pos); };
    painel.querySelectorAll('[data-filtro-comp]').forEach((b) => b.onclick = () => { pagina=0; filtro = b.dataset.filtroComp; desenhar(); });
  };
  desenhar();
}

// ---------- Inspecionar outro jogador online (carrega os 9 slots reais de equipamento do banco!) ----------
async function abrirInspecaoJogador(d, cena = null) {
  if (!d) return;
  document.getElementById('painel-inspecao')?.remove();
  document.getElementById('painel-ranking')?.remove();
  const painel = document.createElement('div');
  painel.id = 'painel-inspecao';
  painel.className = 'painel-lateral';
  document.body.appendChild(painel);

  const classe = REGRAS.CLASSES[d.classe] ? d.classe : 'lamina';
  const cor = d.cor || 'neutro';
  const nomeCor = REGRAS.INFO_MATIZ[cor] ? REGRAS.INFO_MATIZ[cor].nome : 'Sem cor';
  const img = VISUAL.imagemURL(classe, cor, d.aparencia || null, 0);

  const renderizar = (dadosBanco) => {
    const pReal = dadosBanco ? REGRAS.normalizar(dadosBanco) : null;
    const eqMap = (pReal && pReal.equipados) || {};
    const itensReal = (pReal && pReal.inventario && pReal.inventario.itens) || [];
    const subs = pReal ? REGRAS.subclassesDe(pReal.classe, pReal.nivel, pReal) : [];
    const subAt = subs.length ? subs[subs.length - 1] : null;
    const icoCl = typeof iconeClasseHtml === 'function' ? iconeClasseHtml(subAt ? subAt.id : classe, 16) : '';
    const imgFinal = pReal ? VISUAL.imagemURL(pReal.classe, VISUAL.corPrincipal(pReal), VISUAL.aparenciaDe(pReal), 0) : img;

    const slotsOrdem = [
      ['arma', 'Arma'], ['secundaria', 'Secundária'], ['elmo', 'Elmo'],
      ['armadura', 'Armadura'], ['capa', 'Capa'], ['botas', 'Botas'],
      ['anel', 'Anel I'], ['anel2', 'Anel II'], ['amuleto', 'Amuleto'],
    ];
    const pecas = slotsOrdem.map(([sl, nomeSl]) => {
      const it = eqMap[sl] ? itensReal.find((i) => i.id === eqMap[sl]) : null;
      const rar = it && it.raridade && REGRAS.RARIDADES?.[it.raridade];
      const corB = (rar && rar.cor) || (it ? corItemHex(it) : '#4a3f31');
      const tagRar = rar ? ` <span class="tag-raridade ${it.raridade}" style="--rc:${rar.cor}">★ ${rar.nome}</span>` : '';
      const aprCls = it && (it.aprimoramento || 0) >= 5 ? 'aprim-5' : '';
      return `<div class="insp-peca ${it ? (it.raridade || '') : 'vazia'} ${aprCls}" style="--c:${corB}">
        ${it ? iconeEquipamentoHtml(it) : iconeSlotVazioHtml(sl, nomeSl)}
        <div class="txt">
          <small>${nomeSl}${tagRar}</small>
          <b>${it ? `${it.nome}${it.aprimoramento ? ' +' + it.aprimoramento : ''}` : 'Vazio'}</b>
          ${it ? `<small class="insp-stats">${REGRAS.descreverItem(it)}</small>` : ''}
        </div>
      </div>`;
    }).join('');

    const podeParty = cena?.rede && d.id && String(d.id) !== String(cena.rede.userId);
    painel.innerHTML = `
      <div class="cabeca">
        <div><h2 class="linha-ico-cl">${icoCl} <span class="insp-nome"></span></h2><small>${subAt ? `${subAt.nome} (${REGRAS.CLASSES[classe].nome})` : REGRAS.CLASSES[classe].nome} · Nível ${pReal?.nivel || d.nivel || 1} · ${nomeCor}</small>${REGRAS.tituloTexto(d.aparencia?.titulo) ? `<small class="insp-titulo">${REGRAS.tituloTexto(d.aparencia.titulo)}</small>` : ''}</div>
        <button class="fechar" aria-label="Fechar">×</button>
      </div>
      <div class="insp-hero">
        <img src="${imgFinal}" alt="">
      </div>
      ${podeParty ? '<button type="button" class="btn-entrar-dung" data-insp-party style="margin:6px 0">🤝 Convidar para Party</button><button type="button" class="btn-entrar-dung" data-insp-amigo style="margin:0 0 6px">' + ((cena.personagem?.estado_servidor?.amigos || []).some((a) => String(a.id) === String(d.id)) ? '★ Tirar dos amigos' : '☆ Adicionar aos amigos') + '</button><button type="button" class="btn-entrar-dung" data-troca>⇄ Trocar equipamentos</button>' : ''}
      <h3>Equipamentos Vestidos (9 slots)</h3>
      <div class="insp-grade">${dadosBanco === undefined ? '<p class="nota">Carregando itens do jogador...</p>' : pecas}</div>`;
    painel.querySelector('h2 .insp-nome').textContent = (pReal && pReal.nome) || d.nome || 'Portador';
    painel.querySelector('.fechar').onclick = () => painel.remove();
    painel.querySelector('[data-troca]')?.addEventListener('click',()=>SOCIAL.troca(cena,d.id));
    painel.querySelector('[data-insp-amigo]')?.addEventListener('click', async (ev) => {
      const b = ev.currentTarget, ja = (cena.personagem?.estado_servidor?.amigos || []).some((a) => String(a.id) === String(d.id));
      b.disabled = true;
      const deu = await cena.mudarAmigo(d.id, d.nome, ja);
      b.disabled = false;
      if (deu) b.textContent = ja ? '☆ Adicionar aos amigos' : '★ Tirar dos amigos';
    });
    painel.querySelector('[data-insp-party]')?.addEventListener('click', () => {
      cena.rede.convidarDupla(d.id);
      cena.mostrarAviso(`Convite de Party enviado para ${d.nome}!`, 2400);
    });
  };

  renderizar(undefined);
  const sb = cena?.rede?.sb || window.jogo?.registry?.get('rede')?.sb;
  if (sb && d.id) {
    try {
      const { data } = await sb.rpc('px_ver_jogador', { quem: d.id }); // só as peças vestidas
      if (document.body.contains(painel)) renderizar(data || null);
    } catch (_) {
      if (document.body.contains(painel)) renderizar(null);
    }
  } else {
    renderizar(null);
  }
}
