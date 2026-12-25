/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE — Correio: cartas (com presentes) e novidades do jogo.
// Os presentes são definidos em REGRAS.PRESENTES e entregues pelo servidor, uma vez por personagem.
// Novidade nova: acrescente no TOPO da lista abaixo, com um id que nunca foi usado.
const CORREIO = (() => {
  const NOVIDADES = [
    { id: 'n14', data: '25/12/2026', titulo: 'Missões agora dão peça, runa e material', itens: [
      'As missões principais dão uma peça para a sua classe: rara até o nível 19, épica do 20 em diante e lendária na última. Ela sai na parte em que você está mais fraco.',
      'As missões de chefe dão uma runa. As outras dão material para aprimorar.',
      'Do nível 31 em diante, as missões pagam mais moedas.',
      'Quem já tinha cumprido recebeu os prêmios novos. E as missões criadas depois que você já tinha passado do nível contaram como cumpridas, com XP e tudo.',
    ] },
    { id: 'n13', data: '25/12/2026', titulo: 'Experiência recontada e missões niveladas', itens: [
      'Todo o XP que você já tinha juntado foi recontado na barra nova. Muita gente subiu de nível e ganhou os pontos. Ninguém perdeu nada.',
      'A barra de XP ficou mais lisa: cada nível pede um pouco mais que o anterior, sem solavanco. Fácil até o 20, médio até o 45 e difícil daí até o 60.',
      'Do nível 4 ao 44, 69 missões passaram a pagar mais XP. Quem já tinha cumprido recebeu a diferença.',
      'O XP das missões do dia agora cresce aos poucos, do nível 15 ao 35. Antes dobrava de uma vez no 30.',
      'Chegaram três missões novas, nos níveis 29, 32 e 35.',
    ] },
    { id: 'n12', data: '25/12/2026', titulo: 'Telas novas: bolsa, skills, pontos, mapa e teleporte', itens: [
      'Com uma janela aberta, a faixa de botões no alto leva direto para as outras, sem fechar e abrir de novo.',
      'Bolsa: a mochila tem filtros e ordem, e a seta verde marca a peça que é melhor que a sua. Toque na peça e os botões aparecem embaixo.',
      'Skills: a sua barra aparece no alto. Toque nela para mudar de lugar ou tirar, e toque em "Pôr na barra" para trocar. Salva ao fechar.',
      'Pontos: escolha quantos quer pôr em cada cor, veja quanto melhora e só então confirme.',
      'Mapa: mostra a região certa para o seu nível, por onde se chega e, se já liberou, deixa teleportar dali mesmo.',
      'Perto de gente, baú, minério ou saída aparece um botão com o que dá para fazer. No teclado é a tecla E.',
      'Experiência: até o nível 45 ficou 10% mais rápido. Do 55 ao 59 ficou 10% mais difícil, e do 59 para o 60, 15%. Sua porcentagem não muda.',
    ] },
    { id: 'n11', data: '25/12/2026', titulo: 'Experiência mais justa', itens: [
      'Subir de nível ficou rápido no começo e vai ficando mais demorado aos poucos. O difícil mesmo fica para os últimos níveis.',
      'Seu nível não mudou, e a sua barra continua na mesma porcentagem.',
      'As dungeons agora pagam bem do primeiro ao último nível de cada faixa, sempre um pouco mais que o mapa. Antes pagavam demais quando a faixa abria e quase nada no fim.',
      'O prêmio das missões acompanhou a barra nova.',
    ] },
    { id: 'n10', data: '25/12/2026', titulo: 'O reino recupera a cor', itens: [
      'Toda semana uma região cinza volta a ter cor, com a ajuda de todos os jogadores juntos. A primeira é a Clareira Cinzenta, até 3 de janeiro.',
      'Vencer lutas em qualquer lugar, entregar missões do dia e subir na Torre dá pinceladas. Monstro muito abaixo do seu nível não conta.',
      'A cor nasce na praça e se espalha pelo mapa conforme a barra enche.',
      'Há prêmio em 25%, 50%, 75% e 100% para quem deu pelo menos ' + REGRAS.REINO.AJUDA + ' pinceladas na semana: moedas, poções, gotas de cor e uma runa.',
      'O painel fica em Missões, na parte Do dia, e no mapa do mundo.',
    ] },
    { id: 'n9', data: '25/12/2026', titulo: 'Dungeon do dia e prêmio cheio', itens: [
      'Cada dungeon dá prêmio cheio ' + REGRAS.BAU_DUNGEON.CHEIOS + ' vezes por dia, contadas quando o chefe cai. Trocou de dungeon, a conta é outra.',
      'Depois disso o chefe e o baú dele dão só moedas e material. Experiência, monstros e baú do tesouro continuam iguais.',
      'Toda meia-noite muda a dungeon do dia. O baú do chefe dela traz 50% mais moedas e mais chance de peça.',
      'O primeiro baú do dia nela dá também uma runa certa e ' + REGRAS.BAU_DUNGEON.DIA_GOTAS + ' gotas de cor.',
      'Para saber qual é a de hoje, abra as Missões, na parte Do dia, ou o mapa do mundo.',
    ] },
    { id: 'n8', data: '25/12/2026', titulo: 'Torre do Prisma e quatro chefões novos', itens: [
      'A Torre do Prisma abriu para quem é nível ' + REGRAS.TORRE.NIVEL + ' ou mais. A entrada fica no menu Teleporte. É sozinho, sem poção, e a vida não volta entre os andares.',
      'A cada andar vencido você escolhe uma bênção. O ranking da semana zera toda segunda, e o andar ' + REGRAS.TORRE.MANTO + ' dá o Manto do Prisma.',
      'Quatro chefões novos: Rubrak (30), Hrimvar (40), Astreon (50) e Lunara (60). Agora são oito, e sempre há um de cada nível no mapa.',
      'Cada região avisa os níveis de cada canto no mapa grande, e as missões acompanham os novos níveis.',
      'O golpe pelas costas vale dos dois lados: as casas douradas atrás do monstro mostram onde ficar.',
      'Aprimorar uma peça custa mais conforme o nível dela. Até o nível 10 continua igual.',
    ] },
    { id: 'n7', data: '25/12/2026', titulo: 'Missões do dia, conquistas e títulos', itens: [
      'Três missões do dia para todos os níveis, no livro de Missões. Contam sozinhas e trocam à meia-noite.',
      'São ' + REGRAS.CONQUISTAS.length + ' conquistas. Cada uma dá um título, que aparece embaixo do seu nome para todo mundo.',
      'O que a sua ficha já prova vale desde já: nível, cidades visitadas, peça +5 e outras.',
      'Missões do dia e conquistas dão gotas de cor, que compram quatro mantos novos. Só mudam a aparência.',
      'Duelista, Atirador de Elite e Invocador ficaram mais resistentes.',
    ] },
    { id: 'n6', data: '24/12/2026', titulo: 'Missões, poções e chefões mortais', itens: [
      'São 114 missões do nível 1 ao 60. Muitas agora têm duas ou três etapas: caçar, minerar, abrir baús e enfrentar chefes.',
      'Cada missão abre no nível dela. Antes disso, nada conta e não dá para resgatar.',
      'As metas crescem com o nível. Quem já tinha cumprido a meta antiga não perde o que fez.',
      'O menu separa disponíveis, bloqueadas e concluídas, com páginas.',
      'A poção de vida passou a curar 15% da vida, e o limite agora é de 4 por luta.',
      'Os chefões do mundo têm mais vida e um golpe mortal. O aviso diz o que fazer para sobreviver: ferir, correr para a casa dourada ou manter a vida alta.',
      'Eles ficam 30 minutos e a outra dupla nasce 10 minutos depois. O prêmio cheio de cada um vale uma vez a cada 4 horas; nas outras vitórias, 30%.',
    ] },
    { id: 'n5', data: '24/12/2026', titulo: 'Natal, chefões em dupla e dungeons', itens: [
      'Quem entrar até 25/12 às 23:59 ganha a Capa do Papai Noel e 5 Poções Natalinas. O presente está na aba Cartas.',
      'Cada Poção Natalina dá +20% de experiência nas lutas por 30 minutos. Use pela Bolsa.',
      'Agora nascem dois chefões do mundo a cada 2 horas, em regiões diferentes. Cada um volta de 4 em 4 horas.',
      'Nas dungeons, o chefe derrotado deixa um baú e abre a saída na sala dele. Os monstros seguem o nível da dungeon.',
      'A prova da subclasse começa no nível 20, em três etapas, e a escolha é para sempre.',
      'Nas lutas, tocar no corpo do monstro agora acerta ele, e o toque não se perde mais nas lutas em grupo.',
    ] },
    { id: 'n4', data: '23/12/2026', titulo: 'Chefões gigantes no mundo', itens: [
      'A cada 2 horas um chefão gigante aparece em uma região e fica 1h30: Solária (Nv 30), Maré Funda (Nv 40), Vespéria (Nv 50) e Brasaforte (Nv 60).',
      'Eles foram feitos para 4 jogadores. Quem quiser pode tentar sozinho.',
      'Dão muita experiência e ouro, uma peça épica ou melhor e uma runa. Com muita sorte, um mascote ou uma marca de chão que só eles têm.',
      'O prêmio vale uma vez por aparição. Quem está muito abaixo do nível do chefão, ou quase não age na luta, ganha pouco.',
      'Os horários ficam no mapa (M).',
    ] },
    { id: 'n3', data: '23/12/2026', titulo: 'Conta em um lugar só e correções', itens: [
      'Cada conta joga em um lugar por vez: ao entrar em outro aparelho, o anterior fecha com um aviso.',
      'Se a internet cair na hora da vitória, dá para tentar de novo sem perder o prêmio.',
      'A porta da masmorra não prende mais quem fecha a janela dela.',
      'Fugir da luta não cura mais, e ficar cego agora encurta o seu alcance.',
      'Fênix, Alimentar, Dois destinos e Água benta fazem o que a descrição promete.',
      'Se a mochila estiver cheia e cair uma peça, o jogo avisa.',
    ] },
    { id: 'n2', data: '23/12/2026', titulo: 'Correio e níveis mais justos', itens: [
      'Chegou o Correio: cartas, presentes e as novidades do jogo ficam aqui.',
      'A experiência pedida agora cresce aos poucos a cada nível, sem saltos.',
      'As recompensas de experiência das missões acompanham a mudança.',
      'Quem já tinha personagem ganhou 1 nível de presente.',
      'O progresso acima do nível 50 agora é salvo normalmente, até o 60.',
    ] },
    { id: 'n1', data: '23/12/2026', titulo: 'Entrada por e-mail e combate novo', itens: [
      'Agora se entra com e-mail. Contas antigas entram uma última vez com o usuário e vinculam o e-mail.',
      '“Esqueci a senha” funciona com a sua pergunta secreta.',
      'Do nível 16 em diante, os monstros marcam o chão antes do golpe forte: saia da área.',
      '16 habilidades novas para as classes até o nível 16.',
      'Missões do nível 1 ao 60.',
    ] },
  ];
  const CHAVE = 'kromatike_novidades_vistas';
  const vistas = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || []; } catch (_) { return []; } };
  const novas = () => { const v = vistas(); return NOVIDADES.filter((n) => !v.includes(n.id)); };
  const marcarVistas = () => { try { localStorage.setItem(CHAVE, JSON.stringify(NOVIDADES.map((n) => n.id))); } catch (_) { /* sem armazenamento */ } };
  const cartasNovas = (p) => REGRAS.presentesPendentes(p).length;

  function atualizarBotao(p) {
    const b = document.getElementById('btn-correio');
    if (!b || !p) return;
    const n = cartasNovas(p) + novas().length;
    b.classList.toggle('novo', n > 0);
    b.dataset.n = n > 9 ? '9+' : n || '';
    b.setAttribute('aria-label', n ? `Correio, ${n} ${n === 1 ? 'nova' : 'novas'}` : 'Correio');
  }

  const anexosHtml = (c, k) => `
        <div class="carta-anexo"><i class="anexo-cosm" style="background-image:url(arte/cosmeticos/${c.cosmetico}.png?v=b1)"></i><div><b>${k.nome}</b><small class="carta-raridade">Cosmético</small><span>${k.desc}</span></div></div>
        ${Object.entries(c.materiais || {}).map(([m, q]) => `<div class="carta-anexo">${iconeMaterialHtml(m)}<div><b>${q}x ${REGRAS.MATERIAIS[m].nome}</b><span>Use pela Bolsa. O tempo soma se usar mais de uma.</span></div></div>`).join('')}`;
  const textoRecebido = (r) => `Feliz Natal! ${REGRAS.COSMETICOS[r.cosmetico]?.nome || 'Presente'} já vestida. As poções estão na Bolsa.`;

  // Presente de Natal: abre sozinho ao entrar, uma vez por sessão (quem fechar encontra no Correio)
  let natalVisto = null;
  function abrirNatal(cena) {
    const id = 'natal_2026', p = cena.personagem, quem = p?.id || p?.nome;
    if (!p || natalVisto === quem || cena.emCombate || cena.iniciandoCombate || !cena.scene?.isActive() || !REGRAS.presentesPendentes(p).includes(id)) return;
    if (document.getElementById('modal-prologo') || document.querySelector('.painel-lateral, #mapa-grande')) { cena.time.delayedCall(1500, () => abrirNatal(cena)); return; }
    natalVisto = quem;
    const c = REGRAS.PRESENTES[id], m = document.createElement('div');
    m.id = 'modal-natal';
    m.innerHTML = `<div class="prologo-caixa moldura" role="dialog" aria-label="${c.titulo}">
        <h2>${c.titulo}</h2><p>${c.texto}</p>${anexosHtml(c, REGRAS.COSMETICOS[c.cosmetico])}
        <p class="msg-painel" role="status"></p>
        <div class="prologo-acoes"><button type="button" data-depois>Depois</button><button type="button" class="btn-prologo-ir" data-abrir>Receber presente</button></div></div>`;
    document.body.appendChild(m);
    m.querySelector('[data-depois]').onclick = () => m.remove();
    m.querySelector('[data-abrir]').onclick = async (ev) => {
      ev.target.disabled = true; ev.target.textContent = 'Recebendo...';
      const r = await SERVIDOR.acao(cena, 'receberPresente', { id });
      if (r.erro) { m.querySelector('.msg-painel').textContent = r.erro; ev.target.disabled = false; ev.target.textContent = 'Tentar de novo'; return; }
      m.remove();
      cena.salvarProgresso(); cena.atualizarHud(); atualizarBotao(cena.personagem);
      cena.mostrarAviso?.('🎁 ' + textoRecebido(r.resposta), 5200);
    };
  }

  // Ao entrar: só um recado curto; quem quiser abre o Correio.
  let avisado = null;
  function avisarAoEntrar(cena) {
    const p = cena.personagem, quem = p?.id || p?.nome;
    atualizarBotao(p);
    abrirNatal(cena);
    if (!p || avisado === quem) return;
    avisado = quem;
    const n = cartasNovas(p);
    if (n) cena.mostrarAviso?.(`✉ Você tem ${n === 1 ? 'um presente' : n + ' presentes'} no Correio!`, 4200);
    else if (novas().length) cena.mostrarAviso?.('✉ Há novidades do jogo no Correio.', 3600);
  }

  function abrir(cena, abaInicial) {
    const antigo = document.getElementById('painel-correio');
    fecharPaineisLaterais();
    if (antigo || cena.emCombate || !cena.personagem) return;
    const painel = document.createElement('div');
    painel.id = 'painel-correio';
    painel.className = 'painel-lateral';
    document.body.appendChild(painel);
    let aba = abaInicial || (!cartasNovas(cena.personagem) && novas().length ? 'novidades' : 'cartas'), msg = '', erro = false;
    let ineditas = novas().map((n) => n.id);

    const cartaDeEvento = (id, c) => {
      const recebida = !!cena.personagem.estado_servidor?.presentes?.[id], k = REGRAS.COSMETICOS[c.cosmetico];
      return `<article class="carta ${recebida ? 'lida' : 'nova'}" style="--rc:#e0333f">
        <header><b>${c.titulo}</b><small>${c.de} · ${c.data}</small></header>
        <p>${c.texto}</p>${anexosHtml(c, k)}
        <button type="button" class="${recebida ? '' : 'destaque'}" data-receber="${id}" ${recebida ? 'disabled' : ''}>${recebida ? '✓ Recebido' : 'Receber'}</button>
      </article>`;
    };
    const carta = (id) => {
      if (!REGRAS.PRESENTES[id].item) return cartaDeEvento(id, REGRAS.PRESENTES[id]);
      const c = REGRAS.PRESENTES[id], item = REGRAS.itemPresente(id), rar = REGRAS.RARIDADES[item.raridade];
      const recebida = !!cena.personagem.estado_servidor?.presentes?.[id];
      return `<article class="carta ${recebida ? 'lida' : 'nova'}" style="--rc:${rar.cor}">
        <header><b>${c.titulo}</b><small>${c.de} · ${c.data}</small></header>
        <p>${c.texto}</p>
        <div class="carta-anexo">${iconeEquipamentoHtml(item)}
          <div><b>${item.nome}</b><small class="carta-raridade">★ ${rar.nome} · Nv ${item.nivelReq}</small><span>${REGRAS.descreverItem(item)}</span></div></div>
        <small>É só seu: não pode ser trocado nem vendido.</small>
        <button type="button" class="${recebida ? '' : 'destaque'}" data-receber="${id}" ${recebida ? 'disabled' : ''}>${recebida ? '✓ Recebido' : 'Receber'}</button>
      </article>`;
    };
    const desenhar = () => {
      const nCartas = cartasNovas(cena.personagem), nNov = novas().length;
      const corpo = aba === 'cartas'
        ? Object.keys(REGRAS.PRESENTES).filter((id) => cena.personagem.estado_servidor?.presentes?.[id] || REGRAS.presenteAberto(cena.personagem, id, Date.now())).reverse().map(carta).join('')
        : NOVIDADES.map((n) => `<article class="carta ${ineditas.includes(n.id) ? 'nova' : 'lida'}">
            <header><b>${n.titulo}</b><small>${n.data}</small></header><ul>${n.itens.map((i) => `<li>${i}</li>`).join('')}</ul></article>`).join('');
      painel.innerHTML = `
        <div class="cabeca"><div><h2>Correio</h2><small>Cartas e novidades de KROMATIKE</small></div><button class="fechar" aria-label="Fechar">×</button></div>
        <div class="abas-historia abas-correio">
          <button data-aba="cartas" class="${aba === 'cartas' ? 'ativa' : ''}">Cartas${nCartas ? ` (${nCartas})` : ''}</button>
          <button data-aba="novidades" class="${aba === 'novidades' ? 'ativa' : ''}">Novidades${nNov && aba !== 'novidades' ? ` (${nNov})` : ''}</button>
        </div>
        <p class="msg-painel${erro ? ' falta' : ''}" role="status">${msg}</p>${corpo}`;
      if (aba === 'novidades') marcarVistas();
      atualizarBotao(cena.personagem);
      painel.querySelector('.fechar').onclick = () => fecharPaineisLaterais();
      painel.querySelectorAll('[data-aba]').forEach((b) => b.onclick = () => { aba = b.dataset.aba; msg = ''; desenhar(); });
      painel.querySelectorAll('[data-receber]').forEach((b) => b.onclick = async () => {
        b.disabled = true; b.textContent = 'Recebendo...';
        const r = await SERVIDOR.acao(cena, 'receberPresente', { id: b.dataset.receber });
        erro = !!r.erro;
        msg = r.erro || (!r.resposta.item && textoRecebido(r.resposta)) || `${r.resposta.item.nome} ${r.resposta.equipado ? 'recebido e já equipado!' : 'recebido! Está na sua mochila.'}`;
        if (!r.erro) { cena.salvarProgresso(); cena.atualizarHud(); }
        if (document.body.contains(painel)) desenhar();
      });
    };
    desenhar();
  }

  return { NOVIDADES, abrir, atualizarBotao, avisarAoEntrar };
})();
