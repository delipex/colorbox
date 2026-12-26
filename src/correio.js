/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE — Correio: cartas (com presentes) e novidades do jogo.
// Os presentes são definidos em REGRAS.PRESENTES e entregues pelo servidor, uma vez por personagem.
// Novidades: um resumo por DIA, com o dia mais novo no topo. Publicou de novo no mesmo dia? Atualize o resumo dele e troque o número do id
// (d25-1 vira d25-2), para o aviso voltar a aparecer. No máximo 9 linhas curtas por dia.
const CORREIO = (() => {
  const NOVIDADES = [
    { id: 'd26-1', data: '26/12/2026', titulo: 'Templário e o chão das lutas', itens: [
      'Guardião: o Baluarte agora é Templário, e no nível 50 vira Paladino. Ele luta na frente e também cura aliados.',
      'Habilidades novas do Templário: Mão consagrada (nível 41) e Absolvição (nível 50). Armadura, símbolo e efeitos também são novos.',
      'Lutas: chamas, gelo, água, armadilhas, estandarte e criaturas invocadas ganharam desenho novo.',
    ] },
    { id: 'd25-4', data: '25/12/2026', titulo: 'Missões, Torre, reino e telas novas', itens: [
      'Lutas: ficam mais difíceis aos poucos, do nível 10 ao 60. Monstro sozinho tem mais vida, bate mais e entra em fúria. Em grupo, a jogada dos aliados aparece bem mais rápido.',
      'Habilidades: cada cor e cada classe tem o próprio efeito. Os personagens armam o golpe, e os monstros pulam, voam ou pisam firme ao andar.',
      'Missões: dão peça, runa e material. Todo dia há três missões novas, e as conquistas dão títulos.',
      'Experiência: a barra sobe lisa. Fácil até o 20, médio até o 45 e difícil daí ao 60. O que você já tinha foi recontado.',
      'Torre do Prisma, para nível ' + REGRAS.TORRE.NIVEL + ' ou mais: suba sozinho, andar por andar. A entrada fica no Teleporte.',
      'O reino recupera a cor: todos juntos pintam uma região por semana, com prêmio para quem ajudar.',
      'Dungeons: prêmio cheio ' + REGRAS.BAU_DUNGEON.CHEIOS + ' vezes por dia em cada uma, e um bônus na dungeon do dia.',
      'Mundo: os quatro mapas de nível alto ganharam acampamento, agora são oito chefões gigantes, e os outros jogadores andam no passo normal.',
      'Bolsa, skills, pontos, mapa e teleporte ganharam telas novas, e 43 habilidades ganharam ícone novo.',
    ] },
    { id: 'd24-1', data: '24/12/2026', titulo: 'Natal, chefões mortais e dungeons', itens: [
      'Presente de Natal na aba Cartas: capa e cinco poções de experiência.',
      'Os chefões nascem em dupla, ficam 30 minutos e têm um golpe mortal. O aviso diz como sobreviver.',
      'Missões com etapas, do nível 1 ao 60. Cada uma abre no nível dela.',
      'Nas dungeons, o chefe derrotado deixa um baú e abre a saída.',
      'A prova da subclasse começa no nível 20, e a escolha é para sempre.',
      'A poção cura 15% da vida, até 4 por luta.',
    ] },
    { id: 'd23-1', data: '23/12/2026', titulo: 'E-mail, Correio e chefões gigantes', itens: [
      'Agora se entra com e-mail, e a pergunta secreta recupera a senha.',
      'Chegou o Correio, com cartas, presentes e novidades.',
      'Chefões gigantes aparecem no mundo, feitos para 4 jogadores.',
      'Do nível 16 em diante, os monstros marcam o chão antes do golpe forte: saia da área.',
      'Cada conta joga em um lugar por vez.',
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
        : NOVIDADES.map((n, i) => `<details class="carta dia ${ineditas.includes(n.id) ? 'nova' : 'lida'}" ${i ? '' : 'open'}>
            <summary><b>${n.data}</b><span>${n.titulo}</span></summary><ul>${n.itens.map((t) => `<li>${t}</li>`).join('')}</ul></details>`).join('');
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
