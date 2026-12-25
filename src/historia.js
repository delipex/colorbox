/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE — Crônicas de Prisma (história do mundo dentro do jogo, baseada em docs/historia.md).
// Abre pelo botão "História" no HUD, pela tecla H, ou automaticamente como prólogo na primeira entrada.

const HISTORIA = (() => {
  const REGIOES = {
    clareira: 'Ruínas de Lúmen, a antiga capital de Prisma. Aqui ficava a Caixa das Cores — agora vazia no centro do cinza.',
    bosque: 'Árvores esvaziadas pelo Desbotamento. Sob estas raízes cinzentas esconde-se a entrada da Cripta Desbotada.',
    margem: 'Estrada úmida e fria que liga o cinza ao sul congelado de Maré Funda. Borrões famintos rondam as margens.',
    brasaforte: 'Refúgio do Rubro: cidade de forjas numa encosta de rocha quente, ruas de pedra escura, brasas e carvão vivo.',
    marefunda: 'Refúgio do Anil: porto num mar meio congelado, faróis antigos, sal de geada e pérolas.',
    solaria: 'Refúgio do Áureo: cidade de templos claros, campos de trigo dourado, sinos e Cavaleiros Solares nas fronteiras.',
    vesperia: 'Refúgio do Violeta: cidade no crepúsculo eterno de um pântano de cogumelos, ametistas e Tecelões Sombrios.',
    cripta: 'O refúgio selado do Arauto Desbotado. Aqui a verdade sobre a abertura da Caixa aguarda quem sobreviver.',
    fornalha: 'Fornalha Profunda sob Brasaforte: túneis de basalto, magma vivo e o trono do Senhor da Fornalha.',
    santuario: 'Santuário Submerso sob Maré Funda: galerias de gelo eterno guardadas pela Senhora da Maré.',
    cidadela_sol: 'Cidadela do Zênite sob Solária: salões dourados de mármore guardados pelo Grifo Dourado e pelo Arconte Solar.',
    abismo_vesp: 'Fenda de Vespéria sob a cidade: cavernas venenosas do crepúsculo sob o domínio do Lorde do Crepúsculo.',
    serra_prisma: 'Serra do Prisma ao norte de Solária: planalto cristalino com variantes elite ancestrais e caminhos para as fronteiras astrais.',
    picos_silencio: 'Picos do Silêncio ao norte da Serra: a neve engoliu até o som. Mamutes antigos vagam por aqui, e um forte inteiro congelou de pé, com a guarda ainda no posto.',
    nucleo_cinzento: 'Coração do Cinzento sob a Serra do Prisma: derrote o Vigia do Núcleo. O Cinzento Devorador aguarda no Planalto Astral.',
    planalto_astral: 'Planalto Astral a oeste da Serra: falésias prismáticas suspensas com portais para a Bastilha de Obsidiana e o Claustro da Névoa.',
    fronteira_eclipse: 'Fronteira do Eclipse a leste da Serra: horizonte rasgado entre luz e vazio que guarda o Arsenal do Eclipse.',
    bastilha_obsidiana: 'Bastilha de Obsidiana (Armaduras Pesadas & Escudos): fortaleza vulcânica governada pelo Soberano de Obsidiana.',
    claustro_nevoa: 'Claustro da Névoa (Couro, Tecido & Secundárias): santuário etéreo guardado pela Matriarca da Névoa.',
    arsenal_astral: 'Arsenal do Eclipse (Armas): forja ancestral no fim do mundo vigiada pelo Arquiteto do Eclipse.',
  };

  const CIDADES = [
    { id: 'brasaforte', cor: '#d9573f', matiz: 'Rubro', nome: 'Brasaforte', tema: 'Fogo e sangue',
      desc: 'Cidade de forjas numa encosta de rocha quente, com ruas de pedra escura, brasas e acesso à Fornalha Profunda.',
      farma: 'Minério rubro, carvão vivo, escama de brasa', monstros: 'Salamandras, Cães de brasa, Golens de Basalto' },
    { id: 'solaria', cor: '#e2c77e', matiz: 'Áureo', nome: 'Solária', tema: 'Luz e ordem',
      desc: 'Cidade de templos claros, muros dourados, sinos e campos de trigo ao sol.',
      farma: 'Âmbar, pó de luz, lasca de arenito', monstros: 'Mariposas de luz, Falcões Solares, Sentinelas de pedra' },
    { id: 'marefunda', cor: '#7da6d8', matiz: 'Anil', nome: 'Maré Funda', tema: 'Gelo e maré',
      desc: 'Porto num mar meio congelado, faróis antigos, névoa fria e a entrada do Santuário Submerso.',
      farma: 'Sal de geada, pérolas, casca de geada', monstros: 'Espíritos da maré, Caranguejos de geada, Serpentes de Geada' },
    { id: 'vesperia', cor: '#a88ad0', matiz: 'Violeta', nome: 'Vespéria', tema: 'Vazio e veneno',
      desc: 'Cidade erguida no crepúsculo eterno de um pântano de cogumelos brilhantes.',
      farma: 'Ametista, seda de sombra, essência do vazio', monstros: 'Cogumelos Errantes, Sombras, Aranhas de veneno' },
  ];

  const COR_CONQ = { rubro: '#e0503c', aureo: '#f2dc96', anil: '#7da6d8', violeta: '#be96e6' };
  // Cartão da dungeon do dia: onde fica e quantos prêmios cheios ainda há nela
  function dungeonDoDiaHtml(p) {
    const z = dungeonDoDia(Date.now()), Z = ZONAS[z], h = REGRAS.premiosDeHoje(p, z, Date.now());
    return `<div class="card-missao dia-dung" style="--c:${COR_CONQ[Z.corDungeon] || '#c8a35a'}">
        <div class="mis-topo"><b>✦ Dungeon do dia: ${Z.nome}</b><small>${h.restam ? `${h.feitos}/${h.total}` : 'Feita ✓'}</small></div>
        <p>${h.restam ? `Entrada em ${ZONAS[Z.saiPara].nome}. O baú do chefe traz 50% mais moedas e mais chance de peça.${h.extra ? ` O primeiro ainda dá uma runa certa e ${REGRAS.BAU_DUNGEON.DIA_GOTAS} gotas de cor.` : ''}` : 'Você já pegou os prêmios cheios dela hoje. Amanhã é outra.'}</p>
      </div>`;
  }
  // Missões do dia e, logo abaixo, o que as gotas de cor compram
  function painelDoDia(p, lista) {
    const est = p.estado_servidor || {}, gotas = est.gotas || 0, tem = est.cosmeticos?.tem || [];
    const falta = 86400000 - ((Date.now() - 10800000) % 86400000), h = Math.floor(falta / 3600000), min = Math.max(1, Math.floor((falta % 3600000) / 60000));
    return `<p class="nota">Contam sozinhas enquanto você joga. Trocam em ${h ? h + 'h ' : ''}${min}min. Fazer as três dá mais 2 gotas.</p>
      <div class="lista-missoes">${lista.map((t) => `<div class="card-missao ${t.pago ? 'feita' : t.feito >= t.meta ? 'pronta' : ''}">
        <div class="mis-topo"><b>${t.nome}</b><small>${t.pago ? 'Recebida ✓' : `${t.feito}/${t.meta}`}</small></div>
        <div class="mis-barra"><i style="width:${Math.round((t.feito / t.meta) * 100)}%"></i></div>
        <div class="mis-rodape"><small class="mis-rec">+${t.moedas} moedas · +${t.xp} XP · <span class="gota-txt">+1 <i class="gota"></i><span class="so-leitor">gota de cor</span></span></small>${t.pago || t.feito < t.meta ? '' : `<button type="button" data-do-dia="${t.id}" data-dia="${t.dia}">Receber</button>`}</div>
      </div>`).join('')}</div>
      ${dungeonDoDiaHtml(p)}
      ${REINO_COR.cartao(p)}
      <div class="gotas-topo"><b>Ateliê das cores</b><span><i class="gota"></i>${gotas} ${gotas === 1 ? 'gota' : 'gotas'}</span></div>
      <p class="nota">As gotas compram só aparência.</p>
      <div class="gotas-loja">${Object.entries(REGRAS.COSMETICOS).filter(([, k]) => k.gotas).map(([id, k]) => `<div class="gota-item" style="--c:${COR_CONQ[k.cor]}"><i style="background-image:url(arte/cosmeticos/${id}.png?v=b1)"></i><b>${k.nome}</b><small>${k.desc}</small>${tem.includes(id) ? '<span class="ja-tem">Já é seu ✓</span>' : `<button type="button" data-gotas="${id}" ${gotas < k.gotas ? 'disabled' : ''}><i class="gota"></i>${k.gotas}</button>`}</div>`).join('')}</div>`;
  }

  function abrir(cena, abaInicial) {
    const antigo = document.getElementById('painel-historia');
    document.querySelectorAll('.painel-lateral').forEach((p) => p.remove());
    if (antigo || cena.emCombate) return;

    const painel = document.createElement('div');
    painel.id = 'painel-historia';
    painel.className = 'painel-lateral';
    document.body.appendChild(painel);

    let aba = abaInicial || 'missoes';
    const deHoje = (p) => REGRAS.contratos(p).filter((t) => !t.pago && t.feito >= t.meta).length + (REINO_COR.premios(p).length ? 1 : 0);
    let msg = '', filtroMis = cena.personagem && !REGRAS.missoesProntas(cena.personagem) && deHoje(cena.personagem) ? 'dia' : 'abertas', pagMis = 0, filtroConq = 'abertas', pagConq = 0;
    const desenhar = () => {
      const p = cena.personagem;
      const zona = cena.zona || 'clareira';
      const desbloqueouVirada = (p && p.nivel >= 9) || zona === 'cripta';
      const corPrim = p ? REGRAS.atributos(p).primaria : null;
      const nomeCor = corPrim ? REGRAS.INFO_MATIZ[corPrim].nome : 'ainda sem cor definida';
      const est = p?.estado_servidor || {}, hoje = p ? deHoje(p) : 0;
      const prontas = p ? REGRAS.missoesProntas(p) + hoje : 0;
      const paginas = (n, total, chave, rotulo) => total > 1 ? `<nav class="pag-missoes" aria-label="${rotulo}"><button type="button" data-${chave}="-1" ${n ? '' : 'disabled'}>◀ Anterior</button><span>${n + 1} de ${total}</span><button type="button" data-${chave}="1" ${n < total - 1 ? '' : 'disabled'}>Próxima ▶</button></nav>` : '';

      let corpo = '';
      if (aba === 'missoes') {
        const POR_PAG = 5, grupos = REGRAS.missoesPorGrupo(p), doDia = REGRAS.contratos(p), daVez = grupos[filtroMis] || [];
        const totalPag = Math.max(1, Math.ceil(daVez.length / POR_PAG));
        pagMis = Math.max(0, Math.min(pagMis, totalPag - 1));
        const cartao = ({ m, st }) => {
          const rec = [
            m.rec.xp ? `+${m.rec.xp} XP` : '',
            m.rec.moedas ? `+${m.rec.moedas} moedas` : '',
            m.rec.pocoes ? `+${m.rec.pocoes} poções` : '',
          ].filter(Boolean).join(' · ');
          const estado = st.feita ? 'Concluída ✓' : !st.okNivel ? `🔒 Abre no Nv ${m.nv}` : `Nv ${m.nv} · ${m.etapas ? `etapa ${st.etapa < 0 ? st.etapas.length : st.etapa + 1} de ${st.etapas.length}` : `${st.atual}/${st.meta}`}`;
          return `<div class="card-missao ${st.feita ? 'feita' : !st.okNivel ? 'trancada' : st.pronta ? 'pronta' : ''}">
            <div class="mis-topo"><b>${m.nome}</b><small>${estado}</small></div>
            <p>${m.desc}</p>${m.etapas && !st.feita ? etapasProvaHtml(st) : ''}
            ${st.okNivel && !st.feita ? `<div class="mis-barra"><i style="width:${Math.round((st.atual / st.meta) * 100)}%"></i></div>` : ''}
            <div class="mis-rodape">
              <small class="mis-rec">${rec}</small>
              ${st.pronta ? `<button data-resgatar="${m.id}">Resgatar</button>` : ''}
            </div>
          </div>`;
        };
        const filtros = [['dia', 'Do dia'], ['abertas', 'Disponíveis'], ['trancadas', 'Bloqueadas'], ['feitas', 'Concluídas']];
        const vazio = { abertas: 'Você fez todas as missões do seu nível. Suba de nível para abrir as próximas.', trancadas: 'Nenhuma missão bloqueada. Você já abriu todas.', feitas: 'Nenhuma missão concluída ainda.' };
        const nota = { abertas: 'Só conta o que você fizer depois que a missão abrir.', trancadas: 'Estas abrem quando você chegar ao nível indicado. Antes disso, nada conta.', feitas: '' };
        corpo = `
          ${msg ? `<p class="msg-painel">${msg}</p>` : ''}
          <div class="filtro-missoes" role="group" aria-label="Filtrar missões">${filtros.map(([id, nome]) => `<button type="button" data-filtro-mis="${id}" class="${filtroMis === id ? 'ativa' : ''}" aria-pressed="${filtroMis === id}">${nome}<small>${id === 'dia' ? `${doDia.filter((t) => t.pago).length}/3` : grupos[id].length}</small></button>`).join('')}</div>
          ${filtroMis === 'dia' ? painelDoDia(p, doDia) : ''}${nota[filtroMis] && daVez.length ? `<p class="nota">${nota[filtroMis]}</p>` : ''}
          ${filtroMis === 'dia' ? '' : `<div class="lista-missoes">${daVez.slice(pagMis * POR_PAG, (pagMis + 1) * POR_PAG).map(cartao).join('') || `<p class="nota">${vazio[filtroMis]}</p>`}</div>`}
          ${totalPag > 1 ? `<nav class="pag-missoes" aria-label="Páginas de missões"><button type="button" data-pag-mis="-1" ${pagMis ? '' : 'disabled'}>◀ Anterior</button><span>${pagMis + 1} de ${totalPag}</span><button type="button" data-pag-mis="1" ${pagMis < totalPag - 1 ? '' : 'disabled'}>Próxima ▶</button></nav>` : ''}`;
      } else if (aba === 'conquistas') {
        const POR_PAG = 5, todas = REGRAS.CONQUISTAS.map((k) => ({ k, st: REGRAS.progressoConquista(p, k) }));
        const listas = { abertas: todas.filter((c) => !c.st.feita && (!c.k.antes || est.conquistas?.feitas?.[c.k.antes])).sort((a, b) => b.st.atual / b.st.meta - a.st.atual / a.st.meta), feitas: todas.filter((c) => c.st.feita).reverse() };
        const lista = listas[filtroConq], total = Math.max(1, Math.ceil(lista.length / POR_PAG)), emUso = est.titulo;
        pagConq = Math.max(0, Math.min(pagConq, total - 1));
        const num = (n) => n.toLocaleString('pt-BR');
        corpo = `
          ${msg ? `<p class="msg-painel" role="status">${msg}</p>` : ''}
          <div class="titulo-uso"><div><small>Embaixo do seu nome</small><b>${REGRAS.tituloTexto(emUso) || 'Nenhum título em uso'}</b></div>${emUso ? '<button type="button" data-titulo="">Tirar</button>' : ''}</div>
          <div class="filtro-missoes dois" role="group" aria-label="Filtrar conquistas">${[['abertas', 'Em andamento'], ['feitas', 'Conquistadas']].map(([id, nome]) => `<button type="button" data-filtro-conq="${id}" class="${filtroConq === id ? 'ativa' : ''}" aria-pressed="${filtroConq === id}">${nome}<small>${id === 'feitas' ? `${listas.feitas.length} de ${todas.length}` : listas[id].length}</small></button>`).join('')}</div>
          <p class="nota">${filtroConq === 'feitas' ? 'Escolha um título para todo mundo ver.' : 'Cada conquista dá um título e 3 gotas de cor. Não muda a sua força.'}</p>
          <div class="lista-missoes">${lista.slice(pagConq * POR_PAG, (pagConq + 1) * POR_PAG).map(({ k, st }) => `<div class="card-missao card-conq ${st.feita ? 'ganha' : ''}" style="--c:${COR_CONQ[k.cor] || '#c8a35a'}">
            <div class="mis-topo"><b>${k.nome}</b><small>${st.feita ? '✓' : `${num(st.atual)}/${num(st.meta)}`}</small></div>
            <p>${k.desc}</p>${st.feita ? '' : `<div class="mis-barra"><i style="width:${Math.floor((st.atual / st.meta) * 100)}%"></i></div>`}
            <div class="mis-rodape"><small class="conq-titulo">${k.titulo}</small>${st.feita ? `<button type="button" data-titulo="${k.id}" ${emUso === k.id ? 'disabled' : ''}>${emUso === k.id ? 'Em uso' : 'Usar título'}</button>` : ''}</div>
          </div>`).join('') || `<p class="nota">${filtroConq === 'feitas' ? 'Nenhuma ainda. As primeiras vêm logo: derrote 25 monstros.' : 'Você ganhou todas as conquistas.'}</p>`}</div>
          ${paginas(pagConq, total, 'pag-conq', 'Páginas de conquistas')}`;
      } else if (aba === 'plano') {
        const nvAtual = (p && p.nivel) || 1;
        const etapasUp = (REGRAS.PLANO_UP || []).map((u) => {
          const [a, b] = u.faixa.replace('Nv ', '').split('–').map(Number);
          const atual = nvAtual >= a && nvAtual <= b;
          const feita = nvAtual > b;
          return `<div class="card-cidade ${atual ? 'atual' : ''}" style="--c:${atual ? '#f2c14e' : feita ? '#64a86e' : '#7a5f2e'}">
            <div class="cid-topo"><b>${u.faixa} · ${u.titulo}</b><small>${atual ? '★ Sua faixa' : feita ? 'Concluída ✓' : ''}</small></div>
            <small><b>Onde upar:</b> ${u.zonas}</small>
            <p>${u.foco}</p>
            <small><b>Dica:</b> ${u.dica}</small>
          </div>`;
        }).join('');
        const rels = Object.values(REGRAS.RELIQUIAS || {}).filter(REGRAS.emUso).map((r) => {
          const rar = REGRAS.RARIDADES?.[r.raridade];
          const tipo = REGRAS.tipoEquipDe ? REGRAS.tipoEquipDe(r) : 'livre';
          const infoTipo = REGRAS.TIPOS_EQUIP?.[tipo];
          const cls = tipo === 'livre' ? 'Todas' : (REGRAS.classesDoTipo ? REGRAS.classesDoTipo(tipo).map((c) => REGRAS.CLASSES[c]?.nome || c).join('/') : '');
          const tagTipo = infoTipo ? ` <span class="tag-tipo-equip ${p && REGRAS.motivoBloqueioEquip?.(p, r) ? 'bloq' : 'ok'}">${tipo === 'livre' ? 'Livre' : `${infoTipo.curto} · ${cls}`}</span>` : '';
          return `<div class="rel-linha"><span class="tag-raridade ${r.raridade}" style="--rc:${rar?.cor || '#ffd166'}">★ ${rar?.nome || ''}</span> <b>${r.nome}</b>${tagTipo} <small>(${REGRAS.SLOTS[r.slot]}) · ${r.origem}</small></div>`;
        }).join('');
        corpo = `
          <p class="nota">Rota completa de evolução do Nv 1 ao Nv 60 — e onde caçar Relíquias exclusivas (não craftáveis).</p>
          <div class="lista-cidades">${etapasUp}</div>
          <h3>Relíquias Exclusivas de Drop</h3>
          <p class="nota">Caem com baixa chance (3,5% a 16%) em monstros fortes, mini-chefes e chefes. Não podem ser forjadas — apenas aprimoradas (+1 a +5).</p>
          <div class="lista-rels">${rels}</div>`;
      } else if (aba === 'notas') {
        const dropRelLinhas = Object.entries(REGRAS.DROP_RELIQUIAS || {}).filter(([mid]) => !REGRAS.MONSTROS[mid]?.molde).map(([mid, arr]) => {
          const m = REGRAS.MONSTROS[mid];
          if (!m) return '';
          const lista = arr.map((d) => {
            const rel = REGRAS.RELIQUIAS[d.id];
            const rar = rel && REGRAS.RARIDADES[rel.raridade];
            const pct = (d.chance * 100).toFixed(1).replace('.0', '');
            return `<span class="drop-pill" style="--rc:${rar?.cor || '#ffd166'}">★ ${rel ? rel.nome : d.id} (${pct}%)</span>`;
          }).join(' ');
          return `<div class="drop-row"><b>${m.chefe ? '☠ ' : m.minichefe ? '★ ' : ''}${m.nome} <small>Nv ${m.nivel}</small></b><div class="drop-pills">${lista}</div></div>`;
        }).join('');
        const dropMatLinhas = Object.entries(REGRAS.DROPS || {}).map(([mid, arr]) => {
          const m = REGRAS.MONSTROS[mid];
          if (!m) return '';
          const lista = arr.map((d) => {
            const mat = REGRAS.MATERIAIS[d.material];
            const pct = Math.round(d.chance * 100);
            const qTxt = d.qtd[0] === d.qtd[1] ? `${d.qtd[0]}x` : `${d.qtd[0]}–${d.qtd[1]}x`;
            return `${qTxt} ${mat ? mat.nome : d.material} (${pct}%)`;
          }).join(' · ');
          return `<div class="drop-row compacto"><b>${m.nome} <small>Nv ${m.nivel}</small></b><small>${lista}</small></div>`;
        }).join('');
        corpo = `
          <div class="historia-texto">
            <h4>📋 Notas de Atualização · KROMATIKE</h4>
            <div class="card-cidade" style="--c:#ff9526">
              <div class="cid-topo"><b>KROMATIKE · Oficina e raridades</b></div>
              <p>• <b>Oficina:</b> as peças fabricadas agora ficam no nível de um drop Comum a Raro do mesmo nível. As que você já tinha foram ajustadas; runas e melhorias continuam.</p>
              <p>• <b>Raridades, da menor para a maior:</b> <b style="color:#b970ff">Épico</b>, <b style="color:#ff4d4d">Mítico</b> e <b style="color:#ff9526">Lendário</b>. O que se chamava Mítico agora é Lendário, e vice-versa. Nenhum item dropado perdeu força.</p>
            </div>
            <div class="card-cidade" style="--c:#ff5ea8">
              <div class="cid-topo"><b>Dungeons e grupo</b></div>
              <p>• <b>Dungeons sempre diferentes:</b> cada entrada sorteia salas, pilares, posições e, às vezes, um acontecimento. Cada dungeon tem o próprio povo em todas as faixas, dos mais fracos na entrada aos mais fortes perto do chefe. Dá para entrar sozinho ou com até <b>4 jogadores</b>, e todos do grupo recebem o mesmo XP.</p>
              <p>• <b>Baús da dungeon:</b> o chefe derrotado deixa um baú e abre a saída na sala dele. A câmara do tesouro tem outro, que destranca quando os guardas dela caem. Limpar tudo antes de abrir o do chefe dá mais moedas, mais uma poção e o dobro de chance de equipamento.</p>
              <p>• <b>Prova da subclasse:</b> abre no Nv 20 e tem 3 etapas em ordem: 12 monstros, 2 minichefes e o chefe de uma dungeon. Ao entregar, você compara as duas subclasses e escolhe uma <b>para sempre</b>. Resetar os pontos não troca a subclasse.</p>
              <p>• <b>Drops por nível:</b> um monstro só solta relíquia do nível dele ou menor.</p>
              <p>• <b>Quem entra na luta:</b> só os monstros colados no alvo (até 3 casas) ou os que já viram você na dungeon, no máximo 3.</p>
              <p>• <b>Pontos de equipamento:</b> os pontos de cor que vêm dos itens (ex.: +6 Anil) contam e aparecem entre parênteses na aba Pontos.</p>
            </div>
            <h4>★ Drop Rate · Relíquias Exclusivas</h4>
            <div class="tabela-drops">${dropRelLinhas}</div>
            <h4>💎 Drop Rate · Materiais por Monstro</h4>
            <div class="tabela-drops">${dropMatLinhas}</div>
          </div>`;
      } else if (aba === 'caixa') {
        corpo = `
          <div class="historia-texto">
            <div class="gemas-linha"><i class="g-rubro"></i><i class="g-aureo"></i><i class="g-anil"></i><i class="g-violeta"></i></div>
            <h4>A Caixa Aberta</h4>
            <p>O <b>Reino de Prisma</b> tinha cor porque guardava as cores. No coração da capital, <b>Lúmen</b>, ficava a <b>Caixa das Cores</b>: um baú de pedra-luz onde as quatro cores do mundo descansavam e de onde saíam, todo amanhecer, para pintar as coisas.</p>
            <p>Quem cuidava dela era a <b>Ordem dos Portadores</b> — gente que nasce com cor nos olhos e consegue carregá-la no corpo.</p>
            <p>Na <b>Festa da Primeira Luz</b>, o <b>Arauto</b>, a voz do rei e o homem mais confiável de Prisma, abriu a Caixa diante de todos. As cores fugiram de uma vez. O que ficou para trás desbotou: o céu, as árvores, as pessoas que não eram Portadoras. Foi o <b>Desbotamento</b>.</p>
            <p>Do que perdeu a cor nasceram criaturas: os <b>Desbotados</b>, os <b>Borrões</b> famintos de cor e os <b>Desbotados Grandes</b>. O Arauto também desbotou, mas não morreu — virou o <b>Arauto Desbotado</b> e se trancou na <b>Cripta</b> sob o Bosque das Cinzas.</p>
            <div class="historia-box">
              <b>Você, Portador (${p ? p.nome : 'Viajante'})</b>
              <small>Sua cor principal hoje: <b>${nomeCor}</b>. A cor que você carrega move suas habilidades — por isso cada cor luta de um jeito.</small>
            </div>
          </div>`;
      } else if (aba === 'cidades') {
        corpo = `
          <p class="nota">Cada cor fugiu para um lugar parecido com ela e ali fez um refúgio. São as únicas partes do mundo que ainda têm cor.</p>
          <div class="lista-cidades">
            ${CIDADES.map((c) => `
              <div class="card-cidade ${zona === c.id ? 'atual' : ''}" style="--c:${c.cor}">
                <div class="cid-topo"><b>${c.nome}</b><small>${c.matiz} · ${c.tema}${zona === c.id ? ' · Você está aqui' : ''}</small></div>
                <p>${c.desc}</p>
                <small><b>Materiais:</b> ${c.farma}</small>
                <small><b>Monstros:</b> ${c.monstros}</small>
              </div>`).join('')}
          </div>`;
      } else if (aba === 'cinza') {
        corpo = `
          <div class="historia-texto">
            <h4>O Mundo Cinza</h4>
            <p>Entre as quatro cidades estende-se o mundo dessaturado — onde os monstros do Desbotamento vagam e deixam <b>pó cinza</b>, <b>tinta escura</b> e <b>núcleos desbotados</b>.</p>
            <div class="card-cidade ${zona === 'clareira' ? 'atual' : ''}" style="--c:#a8a29a">
              <div class="cid-topo"><b>Clareira Cinzenta</b><small>Ruínas de Lúmen</small></div>
              <p>${REGIOES.clareira}</p>
            </div>
            <div class="card-cidade ${zona === 'bosque' ? 'atual' : ''}" style="--c:#8a857c">
              <div class="cid-topo"><b>Bosque das Cinzas</b><small>Leste da Clareira</small></div>
              <p>${REGIOES.bosque}</p>
            </div>
            <div class="card-cidade ${zona === 'margem' ? 'atual' : ''}" style="--c:#7a8a9a">
              <div class="cid-topo"><b>Margem Anil</b><small>Sul da Clareira</small></div>
              <p>${REGIOES.margem}</p>
            </div>
            <div class="card-cidade ${zona === 'cripta' ? 'atual' : ''}" style="--c:#a88ad0">
              <div class="cid-topo"><b>Cripta Desbotada ☠</b><small>Sob o Bosque das Cinzas · escolha o nível na porta</small></div>
              <p>${REGIOES.cripta}</p>
            </div>
            <div class="card-cidade ${zona === 'fornalha' ? 'atual' : ''}" style="--c:#d9573f">
              <div class="cid-topo"><b>Fornalha Profunda ☠</b><small>Sob Brasaforte · escolha o nível na porta</small></div>
              <p>${REGIOES.fornalha}</p>
            </div>
            <div class="card-cidade ${zona === 'santuario' ? 'atual' : ''}" style="--c:#7da6d8">
              <div class="cid-topo"><b>Santuário Submerso ☠</b><small>Sob Maré Funda · escolha o nível na porta</small></div>
              <p>${REGIOES.santuario}</p>
            </div>
            <div class="historia-box">
              <b>Mercadora Ilsa</b>
              <small>Uma andarilha de Solária — uma das poucas pessoas sem cor que ainda viajam pelo cinza. Fica na Clareira vendendo poções e comprando o que você traz do caminho.</small>
            </div>
          </div>`;
      } else {
        const etapas = [
          { n: 1, tit: 'O Despertar do Portador', ok: !!(p && p.nivel >= 1),
            txt: 'Escolha suas cores, forje seus primeiros equipamentos na praça e domine as lutas táticas.' },
          { n: 2, tit: 'O Cinza e a Caixa Vazia', ok: zona === 'clareira' || !!(p && p.nivel >= 3),
            txt: 'Percorra a Clareira Cinzenta, o Bosque das Cinzas e a Margem Anil reunindo materiais do Desbotamento.' },
          { n: 3, tit: 'As Quatro Cidades', ok: ['brasaforte', 'solaria', 'marefunda', 'vesperia'].includes(zona) || !!(p && p.nivel >= 5),
            txt: 'Visite Brasaforte, Solária, Maré Funda e Vespéria para coletar os fragmentos e materiais das quatro cores.' },
          { n: 4, tit: 'A Cripta Desbotada', ok: zona === 'cripta' || !!(p && p.nivel >= 9),
            txt: 'Encontre a entrada no Bosque das Cinzas e enfrente o Arauto Desbotado no fundo da Cripta (Nv 9+).' },
          { n: 5, tit: desbloqueouVirada ? 'A Virada: O Cinzento' : 'Capítulo V · Selado', ok: desbloqueouVirada, selado: !desbloqueouVirada,
            txt: desbloqueouVirada
              ? 'O Arauto não abriu a Caixa por inveja. Abriu para salvar as cores de algo que vinha de dentro dela: o Cinzento, a coisa que come cor. O Desbotamento foi o preço da fuga — e a Caixa, agora, está vazia, mas não está fechada.'
              : 'Alcance o nível 9 ou adentre a Cripta Desbotada para descobrir por que o Arauto realmente abriu a Caixa.' },
        ];
        corpo = `
          <p class="nota">Acompanhe os capítulos da sua jornada pelo Reino de Prisma.</p>
          <div class="lista-jornada">
            ${etapas.map((e) => `
              <div class="etapa-jornada ${e.ok ? 'feita' : ''} ${e.selado ? 'selada' : ''}">
                <span class="etapa-num">${e.n}</span>
                <div><b>${e.tit}</b><p>${e.txt}</p></div>
              </div>`).join('')}
          </div>`;
      }

      painel.innerHTML = `
        <div class="cabeca">
          <div><h2>Crônicas de Prisma</h2><small>A história de KROMATIKE</small></div>
          <button class="fechar" aria-label="Fechar">×</button>
        </div>
        <div class="abas-historia abas-hist7">
          <button data-aba="missoes" class="${aba === 'missoes' ? 'ativa' : ''}">Missões${prontas ? ` (${prontas})` : ''}</button>
          <button data-aba="conquistas" class="${aba === 'conquistas' ? 'ativa' : ''}">Conquistas</button>
          <button data-aba="plano" class="${aba === 'plano' ? 'ativa' : ''}">Plano Up</button>
          <button data-aba="notas" class="${aba === 'notas' ? 'ativa' : ''}">Notas/Drops</button>
          <button data-aba="caixa" class="${aba === 'caixa' ? 'ativa' : ''}">A Caixa</button>
          <button data-aba="cidades" class="${aba === 'cidades' ? 'ativa' : ''}">Cidades</button>
          <button data-aba="cinza" class="${aba === 'cinza' ? 'ativa' : ''}">O Cinza</button>
          <button data-aba="jornada" class="${aba === 'jornada' ? 'ativa' : ''}">Jornada</button>
        </div>
        ${corpo}`;
      painel.querySelector('.fechar').onclick = () => painel.remove();
      painel.querySelectorAll('[data-aba]').forEach((b) => b.onclick = () => { aba = b.dataset.aba; msg = ''; desenhar(); });
      const irLista = () => { msg = ''; desenhar(); painel.scrollTop = 0; };
      painel.querySelectorAll('[data-filtro-mis]').forEach((b) => b.onclick = () => { filtroMis = b.dataset.filtroMis; pagMis = 0; irLista(); });
      painel.querySelectorAll('[data-pag-mis]').forEach((b) => b.onclick = () => { pagMis += Number(b.dataset.pagMis); irLista(); });
      painel.querySelectorAll('[data-filtro-conq]').forEach((b) => b.onclick = () => { filtroConq = b.dataset.filtroConq; pagConq = 0; irLista(); });
      painel.querySelectorAll('[data-pag-conq]').forEach((b) => b.onclick = () => { pagConq += Number(b.dataset.pagConq); irLista(); });
      const pedir = async (acao, dados, texto) => {
        painel.querySelectorAll('button:not(.fechar)').forEach((x) => { x.disabled = true; });
        const r = await SERVIDOR.acao(cena, acao, dados);
        msg = r.erro || texto(r.resposta);
        if (!r.erro) { if (acao === 'contrato') HUD.sistema('◆ ' + msg + (r.resposta.subiu ? ` · Subiu para Nv ${cena.personagem.nivel}!` : '')); cena.salvarProgresso(); cena.atualizarHud(); }
        if (document.body.contains(painel)) desenhar();
      };
      painel.querySelectorAll('[data-do-dia]').forEach((b) => b.onclick = () => pedir('contrato', { id: Number(b.dataset.doDia), dia: b.dataset.dia }, (d) => d.mensagem + (d.pinceladas ? ` · +${d.pinceladas} pinceladas` : '')));
      painel.querySelectorAll('[data-reino]').forEach((b) => b.onclick = () => REINO_COR.abrir(cena));
      painel.querySelectorAll('[data-gotas]').forEach((b) => b.onclick = () => pedir('trocarGotas', { id: b.dataset.gotas }, (d) => `${d.nome} já está vestido. Para trocar ou tirar, abra a Bolsa.`));
      painel.querySelectorAll('[data-titulo]').forEach((b) => b.onclick = () => pedir('titulo', { id: b.dataset.titulo || null }, (d) => d.titulo ? `Título em uso: ${REGRAS.tituloTexto(d.titulo)}` : 'Título tirado.'));
      painel.querySelectorAll('[data-resgatar]').forEach((b) => b.onclick = async () => {
        painel.querySelectorAll('button:not(.fechar)').forEach((x) => { x.disabled = true; });
        const r = await SERVIDOR.acao(cena, 'resgatarMissao', { id: b.dataset.resgatar });
        if (r.erro) msg = r.erro;
        else {
          const d = r.resposta;
          msg = `Missão "${d.nome}" resgatada! +${d.xp} XP${d.moedas ? `, +${d.moedas} moedas` : ''}${d.pocoes ? `, +${d.pocoes} poções` : ''}${d.subiu ? ` · Subiu para o nível ${cena.personagem.nivel}!` : ''}`;
          HUD.sistema(`📜 Missão "${d.nome}": +${d.xp} XP${d.moedas ? ` · +${d.moedas} moedas` : ''}${d.subiu ? ` · Subiu para Nv ${cena.personagem.nivel}!` : ''}`);
          cena.salvarProgresso(); cena.atualizarHud();
          if (d.id === 'despertar_sub1') { painel.remove(); alternarPainelSkills(cena); return; } // entregou a prova: vai direto escolher
        }
        if (document.body.contains(painel)) desenhar();
      });
    };
    desenhar();
  }

  function mostrarPrologoSeNovo(cena) {
    const p = cena && cena.personagem;
    if (!p) return;
    const chave = 'kromatike_prologo_v1_' + (p.id || p.nome || 'offline');
    try { if (localStorage.getItem(chave)) return; } catch (_) { return; }
    if (document.getElementById('modal-prologo')) return;

    const modal = document.createElement('div');
    modal.id = 'modal-prologo';
    modal.innerHTML = `
      <div class="prologo-caixa moldura">
        <div class="gemas-linha"><i class="g-rubro"></i><i class="g-aureo"></i><i class="g-anil"></i><i class="g-violeta"></i></div>
        <h2>A Caixa Aberta</h2>
        <p>No coração de <b>Prisma</b> descansava a <b>Caixa das Cores</b> — até que o <b>Arauto</b> a abriu diante de todos na Festa da Primeira Luz. As quatro cores fugiram para os confins do reino, e tudo o que ficou para trás desbotou no cinza.</p>
        <p>Você é um <b>Portador</b>: nasceu com cor nos olhos. Explore o mundo cinza, visite as quatro cidades das cores, forje seu equipamento e descubra o que se esconde na <b>Cripta Desbotada</b>.</p>
        <div class="prologo-acoes">
          <button class="btn-prologo-ler" type="button">Ler Crônicas</button>
          <button class="btn-prologo-ir" type="button">Começar jornada</button>
        </div>
      </div>`;
    document.body.appendChild(modal);
    const fechar = () => { try { localStorage.setItem(chave, '1'); } catch (_) {} modal.remove(); };
    modal.querySelector('.btn-prologo-ir').onclick = fechar;
    modal.querySelector('.btn-prologo-ler').onclick = () => { fechar(); abrir(cena, 'caixa'); };
  }

  // ---------- Hall dos Portadores (Ranking — 1 leitura com cache de 30s, zero Edge Function) ----------
  let cacheRanking = null, cacheRankingEm = 0;
  async function abrirRanking(cena) {
    const antigo = document.getElementById('painel-ranking');
    document.querySelectorAll('.painel-lateral').forEach((p) => p.remove());
    if (antigo || cena.emCombate) return;

    const painel = document.createElement('div');
    painel.id = 'painel-ranking';
    painel.className = 'painel-lateral';
    document.body.appendChild(painel);

    let aba = 'nivel';
    let linhas = [];
    let carregando = true;
    let erro = '';

    const desenhar = () => {
      const p = cena.personagem;
      const ordenar = (a, b) => {
        if (aba === 'nivel') return (b.nivel || 1) - (a.nivel || 1) || (b.xp || 0) - (a.xp || 0);
        const pa = (a.profissoes && a.profissoes[aba]) || { nivel: 1, xp: 0 };
        const pb = (b.profissoes && b.profissoes[aba]) || { nivel: 1, xp: 0 };
        return pb.nivel - pa.nivel || pb.xp - pa.xp;
      };
      const top = [...linhas].sort(ordenar).slice(0, 20);
      const listaHtml = carregando ? '<p class="nota">Consultando o Hall dos Portadores...</p>'
        : erro ? `<p class="nota">${erro}</p>`
        : top.length ? top.map((r, i) => {
          const meu = p && r.nome === p.nome;
          const cor = REGRAS.matizesUsadas(r)[0]?.[0];
          const corHex = cor && REGRAS.INFO_MATIZ[cor] ? '#' + REGRAS.INFO_MATIZ[cor].cor.toString(16).padStart(6, '0') : '#8a857c';
          const valor = aba === 'nivel' ? `Nv ${r.nivel || 1}` : `Nv ${(r.profissoes && r.profissoes[aba]?.nivel) || 1}`;
          const cls = REGRAS.CLASSES[r.classe]?.nome || r.classe;
          return `<div class="rank-linha ${meu ? 'eu' : ''}">
            <span class="rank-pos">${i + 1}º</span>
            <i class="rank-cor" style="background:${corHex}"></i>
            <div class="rank-info"><b>${String(r.nome || '?').replace(/</g, '&lt;')}</b><small>${cls}</small></div>
            <span class="rank-val">${valor}</span>
          </div>`;
        }).join('') : '<p class="nota">Nenhum Portador encontrado ainda.</p>';

      painel.innerHTML = `
        <div class="cabeca">
          <div><h2>Hall dos Portadores</h2><small>Top 20 de KROMATIKE</small></div>
          <button class="fechar" aria-label="Fechar">×</button>
        </div>
        <div class="abas-historia abas-rank">
          <button data-aba="nivel" class="${aba === 'nivel' ? 'ativa' : ''}">Nível</button>
          <button data-aba="minerador" class="${aba === 'minerador' ? 'ativa' : ''}">Minerador</button>
          <button data-aba="torre" class="${aba === 'torre' ? 'ativa' : ''}">Torre</button>
        </div>
        <div class="lista-rank">${aba === 'torre' ? '' : listaHtml}</div>`;
      if (aba === 'torre') TORRE_PRISMA.mostrarRanking(cena, painel.querySelector('.lista-rank'));
      painel.querySelector('.fechar').onclick = () => painel.remove();
      painel.querySelectorAll('[data-aba]').forEach((b) => b.onclick = () => { aba = b.dataset.aba; desenhar(); });
    };

    desenhar();
    const sb = cena.rede && cena.rede.sb;
    if (!sb) {
      linhas = cena.personagem ? [cena.personagem] : [];
      carregando = false;
      desenhar();
      return;
    }
    if (cacheRanking && Date.now() - cacheRankingEm < 30000) {
      linhas = cacheRanking;
      carregando = false;
      desenhar();
      return;
    }
    try {
      const { data, error } = await sb.from('personagens').select('nome, classe, nivel, xp, profissoes, matizes').order('nivel', { ascending: false }).limit(50);
      if (error) erro = 'Não foi possível carregar o ranking agora.';
      else { linhas = data || []; cacheRanking = linhas; cacheRankingEm = Date.now(); }
    } catch (_) { erro = 'Sem conexão para carregar o ranking.'; }
    carregando = false;
    if (document.body.contains(painel)) desenhar();
  }

  return { REGIOES, CIDADES, abrir, abrirRanking, mostrarPrologoSeNovo };
})();
