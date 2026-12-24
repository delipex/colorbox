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

  // Ao entrar: só um recado curto; quem quiser abre o Correio.
  let avisado = null;
  function avisarAoEntrar(cena) {
    const p = cena.personagem, quem = p?.id || p?.nome;
    atualizarBotao(p);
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

    const carta = (id) => {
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
        ? Object.keys(REGRAS.PRESENTES).reverse().map(carta).join('')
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
        msg = r.erro || `${r.resposta.item.nome} ${r.resposta.equipado ? 'recebido e já equipado!' : 'recebido! Está na sua mochila.'}`;
        if (!r.erro) { cena.salvarProgresso(); cena.atualizarHud(); }
        if (document.body.contains(painel)) desenhar();
      });
    };
    desenhar();
  }

  return { NOVIDADES, abrir, atualizarBotao, avisarAoEntrar };
})();
