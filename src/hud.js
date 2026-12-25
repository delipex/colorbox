/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// Interface do mundo (HTML por cima do jogo): retrato com vida e XP, minimapa, barra das 6 habilidades,
// chat, menu e avisos. Pensada primeiro para o celular; no computador ganha mais espaço.

const HUD = (() => {
  const $ = (id) => document.getElementById(id);
  const COR_HAB = { neutra: '#8a857c', rubro: '#d9573f', anil: '#7da6d8', aureo: '#e2c77e', violeta: '#a88ad0' };
  // cores do mapa por tipo de casa (alto contraste entre terra e água/mar/lava/pântano)
  const COR_MINI = { 0: '#6f7468', 1: '#8d8a84', 2: '#4f5a50', 3: '#1e4b72', 4: '#c07a48', 5: '#d8b48a', 6: '#f2c14e', 7: '#e2c77e', 8: '#9a3a2c', 9: '#8ab8e6', 10: '#d49ce8', 11: '#ff9a76', 12: '#ffe494' };
  const CHAO_TEMA = { campo: '#6f7468', bosque: '#60655c', margem: '#83827a', cripta: '#4a4752', brasa: '#3d3532', sol: '#b49a52', mar: '#e2e8ee', vesp: '#423d4e', prisma: '#5a5e78' };
  const corCasa = (c, t, x, y) => {
    if (c.parteCor && t !== 1 && t < 4) { const estrada = t === 0 && estradaDoCampo(x, y, ZONAS[c.zona]); if (!c.sufixoEm(x, y)) return estrada ? '#a08555' : t === 3 ? '#2c6a9c' : REINO_COR.corMapa(c.tema, t === 2) || COR_MINI[t]; }
    if (t === 0 && typeof estradaDoCampo === 'function' && estradaDoCampo(x, y, ZONAS[c.zona])) return '#8b8374';
    if (t === 1 && ZONAS[c.zona]?.dungeon) return { brasa: '#2a1a16', mar: '#223a54', sol: '#6c5424', vesp: '#221632' }[c.tema] || '#2a2830';
    return (t === 0 ? CHAO_TEMA[c.tema] || COR_MINI[0] : t === 3 && c.tema === 'brasa' ? '#d44c1c' : t === 2 && c.tema === 'brasa' ? '#5a3a2c' : t === 2 && c.tema === 'sol' ? '#c8a03a' : t === 8 && c.tema === 'sol' ? '#e6dcc4' : t === 3 && c.tema === 'mar' ? '#1e5078' : t === 2 && c.tema === 'mar' ? '#2f4a44' : t === 8 && c.tema === 'mar' ? '#3a4e6e' : t === 3 && c.tema === 'vesp' ? '#211938' : t === 2 && c.tema === 'vesp' ? '#6a3a7a' : t === 8 && c.tema === 'vesp' ? '#4a2e5e' : t === 3 && c.tema === 'prisma' ? '#1a2038' : COR_MINI[t] || COR_MINI[0]);
  };
  let jogo = null, personagem = null, timerAviso = null, timerMini = null, ultimoChat = 0, zonaMostrada = false, ligado = false, naoLidas = 0, canalChatAtivo = 'global', abaChatAtiva = 'chat';
  let sessaoLoot = (() => {
    try { return JSON.parse(sessionStorage.getItem('px_loot_sessao') || 'null') || { xp: 0, moedas: 0, itens: 0, lutas: 0, hist: [] }; }
    catch (_) { return { xp: 0, moedas: 0, itens: 0, lutas: 0, hist: [] }; }
  })();
  let ultimoRosto = '', ultimasAtivas = '', abrirChat = () => {};
  const COR_MATIZ = { rubro: '#e0503c', aureo: '#f2dc96', anil: '#7da6d8', violeta: '#be96e6', neutro: '#c4b89e' };

  const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cena = () => jogo && jogo.scene.getScene('mundo');

  function ligar(game) {
    jogo = game;
    if (ligado) return;
    ligado = true;
    game.events.on('hud:personagem', atualizarPersonagem);
    game.events.on('hud:online', (n) => {
      $('hud-online').textContent = `${n} online`;
      const co = $('hud-chat-online');
      if (co) co.textContent = `${n} online`;
    });
    game.events.on('hud:onlineLista', (lista) => {
      const box = $('hud-online-lista');
      if (!box) return;
      const c = cena();
      const listaParty = c?.rede?.partyLista ? c.rede.partyLista() : [];
      const idsParty = new Set(listaParty.map((m) => m.id));
      const cabDupla = listaParty.length
        ? `<div class="on-dupla"><span>🤝 Party (${listaParty.length + 1}/4): <b>${listaParty.map((m) => escapar(m.nome)).join(', ')}</b></span><button type="button" data-sair-dupla>Sair</button></div>`
        : '';
      const amigos = c?.personagem?.estado_servidor?.amigos || [], idsAmigos = new Set(amigos.map((a) => String(a.id)));
      const item = (o) => {
        const nomeZ = (ZONAS[o.zona] && ZONAS[o.zona].nome) || o.zona || '';
        const corG = COR_MATIZ[o.cor] || COR_MATIZ.neutro;
        const naParty = !o.eu && idsParty.has(String(o.id));
        const tagParty = naParty ? '<span class="tag-na-party">🤝 Party</span>' : '';
        const btnVer = !o.eu ? `<button type="button" class="btn-dupla" data-ver-jog="${escapar(o.id)}" title="Ver equipamentos e perfil">👁</button>` : '';
        const btnDup = (!o.eu && !naParty && listaParty.length < 3)
          ? `<button type="button" class="btn-dupla" data-conv-dupla="${escapar(o.id)}" title="Convidar para Party (até 4 jogadores)">🤝</button>`
          : '';
        const amigo = idsAmigos.has(String(o.id));
        const btnAmigo = !o.eu && c?.rede ? `<button type="button" class="btn-dupla btn-amigo ${amigo ? 'sim' : ''}" data-amigo="${escapar(o.id)}" title="${amigo ? 'Tirar da lista de amigos' : 'Adicionar aos amigos'}" aria-label="${amigo ? 'Tirar da lista de amigos' : 'Adicionar aos amigos'}">${amigo ? '★' : '☆'}</button>` : '';
        return `<div class="on-item ${o.eu ? 'eu' : ''} ${naParty ? 'na-party' : ''}"><i class="ico-el ${COR_MATIZ[o.cor] ? o.cor : ''}"></i><b>${escapar(o.nome || 'Portador')}${o.eu ? ' (você)' : ''}</b>${tagParty}<small>Nv ${o.nivel || 1} · ${escapar(nomeZ)}</small>${btnAmigo}${btnVer}${btnDup}</div>`;
      };
      const online = new Set((lista || []).map((o) => String(o.id))), daLista = (lista || []).filter((o) => idsAmigos.has(String(o.id)));
      const fora = amigos.filter((a) => !online.has(String(a.id))).map((a) => `<div class="on-item fora"><i class="ico-el"></i><b>${escapar(a.nome)}</b><small>offline</small><button type="button" class="btn-dupla btn-amigo sim" data-amigo="${escapar(a.id)}" title="Tirar da lista de amigos" aria-label="Tirar da lista de amigos">★</button></div>`);
      const secaoAmigos = amigos.length ? `<div class="on-titulo">Amigos · ${daLista.length} de ${amigos.length} online</div>${daLista.map(item).join('')}${fora.join('')}<div class="on-titulo">No mundo agora</div>` : '';
      const itens = (lista || []).filter((o) => !idsAmigos.has(String(o.id))).map(item).join('');
      box.innerHTML = cabDupla + secaoAmigos + (itens || '<small class="on-vazio">Apenas você online.</small>') + (!amigos.length && (lista || []).length > 1 ? '<small class="on-vazio">Toque em ☆ para guardar alguém como amigo.</small>' : '');
      box.querySelectorAll('[data-amigo]').forEach((b) => {
        b.onclick = async (ev) => {
          ev.stopPropagation();
          b.disabled = true;
          const id = b.dataset.amigo, quem = (lista || []).find((x) => String(x.id) === id) || amigos.find((x) => String(x.id) === id);
          await c?.mudarAmigo?.(id, quem?.nome || 'Jogador', idsAmigos.has(id));
        };
      });
      box.querySelector('[data-sair-dupla]')?.addEventListener('click', (ev) => { ev.stopPropagation(); c?.rede?.sairDupla?.(); c?.atualizarOnline?.(); });
      box.querySelectorAll('[data-ver-jog]').forEach((b) => {
        b.onclick = (ev) => {
          ev.stopPropagation();
          const alvo = (lista || []).find((x) => String(x.id) === b.dataset.verJog);
          if (alvo && typeof abrirInspecaoJogador === 'function') abrirInspecaoJogador(alvo, c);
        };
      });
      box.querySelectorAll('[data-conv-dupla]').forEach((b) => {
        b.onclick = (ev) => {
          ev.stopPropagation();
          c?.rede?.convidarDupla?.(b.dataset.convDupla);
          aviso('Convite de Party enviado!', 2200);
        };
      });
      // Atualiza também o mini-card de Party na HUD principal (com ícone de classe, zona e inspeção)
      const hudP = $('hud-party');
      if (hudP) {
        hudP.hidden = !listaParty.length;
        if (listaParty.length) {
          hudP.innerHTML = `<div class="hp-topo"><b>🤝 Party (${listaParty.length + 1}/4)</b><button type="button" id="btn-sair-party-hud" title="Sair da Party">×</button></div>`
            + listaParty.map((m) => {
              const nmZ = (ZONAS[m.zona] && ZONAS[m.zona].nome) || '';
              return `<div class="hp-mem">${typeof iconeClasseHtml === 'function' ? iconeClasseHtml(m.classe, 13) : ''}<span>${escapar(m.nome)}</span><small>${m.ausente ? 'reconectando' : `Nv ${m.nivel}${nmZ ? ' · ' + escapar(nmZ.split(' ')[0]) : ''}`}</small><button type="button" class="hp-ver" data-hp-ver="${escapar(m.id)}" title="Ver itens de ${escapar(m.nome)}">👁</button></div>`;
            }).join('');
          $('btn-sair-party-hud')?.addEventListener('click', () => { c?.rede?.sairDupla?.(); c?.atualizarOnline?.(); });
          hudP.querySelectorAll('[data-hp-ver]').forEach((b) => {
            b.onclick = () => {
              const alvo = (lista || []).find((x) => String(x.id) === b.dataset.hpVer) || listaParty.find((x) => String(x.id) === b.dataset.hpVer);
              if (alvo && typeof abrirInspecaoJogador === 'function') abrirInspecaoJogador(alvo, c);
            };
          });
        }
      }
    });
    game.events.on('hud:dupla', () => cena()?.atualizarOnline?.());
    const toggleOnline = (ev) => {
      ev.stopPropagation();
      const box = $('hud-online-lista');
      if (!box) return;
      box.hidden = !box.hidden;
    };
    $('hud-chat-online')?.addEventListener('click', toggleOnline);
    $('hud-online')?.addEventListener('click', toggleOnline);
    $('btn-pocao-mundo')?.addEventListener('click', async () => {
      const c = cena();
      if (!c || c.emCombate || !personagem) return;
      const btn = $('btn-pocao-mundo');
      if (btn.disabled) return;
      btn.disabled = true;
      const r = await SERVIDOR.acao(c, 'usarPocaoMundo', {});
      if (r.erro) aviso(r.erro, 2200);
      else aviso(`Poção usada: +${r.resposta.curado} vida (${r.resposta.vida}/${r.resposta.vidaMax}).`, 2200);
      c.atualizarHud();
    });
    game.events.on('hud:pos', (p) => {
      const c = cena(), sz = c && ZONAS[c.zona]?.subzonas;
      const meio = Math.floor(MAP_SIZE / 2);
      const canto = (p.y < meio ? 'N' : 'S') + (p.x < meio ? 'O' : 'L'), nv = sz && cantosDe(c)[canto];
      const nomeSub = sz ? sz[canto] + (nv ? ` · Nv ${nv[0]}${nv[1] > nv[0] ? '–' + nv[1] : ''}` : '') : '';
      const bichos = c?.salasDungeon && c.monstros, conta = bichos ? `☠ ${bichos.filter((m) => !m.vivo).length}/${bichos.length} · ` : ''; // quantos já caíram nesta incursão
      $('hud-coord').textContent = conta + `${nomeSub ? nomeSub + ' · ' : ''}${p.x}, ${p.y}`;
    });
    game.events.on('hud:aviso', aviso);
    // o nome da região só aparece quando você chega nela (antes piscava a cada passo)
    game.events.on('hud:zona', (nome) => {
      const c = cena();
      const fx = c?.faixaDungeon && typeof FAIXAS_DUNGEON !== 'undefined' && ZONAS[c.zona]?.dungeon ? FAIXAS_DUNGEON[c.faixaDungeon] : null;
      const rotulo = fx ? `${nome} · ${fx.nome}` : nome;
      if ($('hud-zona').textContent === rotulo && zonaMostrada) return;
      zonaMostrada = true;
      $('hud-zona').textContent = rotulo;
      aviso(rotulo, 1800);
      sistema(`Você chegou em ${rotulo}.`);
    });
    $('btn-habilidades').onclick = () => { const c = cena(); if (c) alternarPainelSkills(c); };
    $('hud-pontos').onclick = () => { const c = cena(); if (c) alternarPainelPontos(c); };
    $('btn-chat').onclick = () => {
      trocarAbaChat('chat');
      $('btn-chat').classList.remove('novo');
      const boxChat = $('hud-chat');
      boxChat.classList.remove('minimizado');
      boxChat.classList.toggle('aberto');
      limparNaoLidas();
      if (boxChat.classList.contains('aberto')) $('hud-chat-texto').focus();
    };
    $('btn-chat-min')?.addEventListener('click', () => {
      const boxChat = $('hud-chat');
      if (window.innerWidth < 1220) { boxChat.classList.remove('aberto'); return; }
      const min = boxChat.classList.toggle('minimizado');
      $('btn-chat-min').textContent = min ? '▴' : '▾';
      $('btn-chat-min').title = min ? 'Expandir chat' : 'Recolher chat';
      $('hud-chat-emotes')?.setAttribute('hidden', '');
      if (!min) limparNaoLidas();
    });
    $('btn-chat-emotes')?.addEventListener('click', () => {
      const em = $('hud-chat-emotes');
      if (!em) return;
      $('hud-chat').classList.remove('minimizado');
      if ($('btn-chat-min')) $('btn-chat-min').textContent = '▾';
      em.hidden = !em.hidden;
    });
    document.querySelectorAll('#hud-chat-emotes button').forEach((btn) => {
      btn.onclick = () => {
        const frase = btn.dataset.msg || btn.textContent;
        $('hud-chat-emotes').hidden = true;
        enviarChat(frase);
      };
    });
    $('btn-mapa').onclick = alternarMapa;
    $('btn-teleporte')?.addEventListener('click', () => { const c = cena(); if (c && typeof alternarTeleporte === 'function') alternarTeleporte(c); });
    $('btn-dungeons')?.addEventListener('click', () => { const c = cena(); if (c && typeof alternarSeletorDungeon === 'function') alternarSeletorDungeon(c); });
    $('btn-bolsa').onclick = () => { const c = cena(); if (c) alternarBolsa(c); };
    $('btn-historia').onclick = () => { const c = cena(); if (c) { fecharPaineisLaterais?.(); HISTORIA.abrir(c); } };
    $('btn-correio').onclick = () => { const c = cena(); if (c) CORREIO.abrir(c); };
    $('btn-ranking').onclick = () => { const c = cena(); if (c) { fecharPaineisLaterais?.(); HISTORIA.abrirRanking(c); } };
    $('hud-missao').onclick = () => { const c = cena(); if (c && $('hud-missao').dataset.escolher) alternarPainelSkills(c); else if (c) { fecharPaineisLaterais?.(); HISTORIA.abrir(c, 'missoes'); } };
    document.querySelector('.hud-mapa').onclick = alternarMapa;
    // zoom: os botões ficam dentro do minimapa, então não deixam o clique abrir o mapa grande
    $('btn-zoom-menos').onclick = (ev) => { ev.stopPropagation(); cena()?.mudarZoom(-1); };
    $('btn-zoom-mais').onclick = (ev) => { ev.stopPropagation(); cena()?.mudarZoom(+1); };
    $('btn-chat-canal')?.addEventListener('click', () => {
      const c = cena();
      if (canalChatAtivo === 'global') {
        if (!(c?.rede?.partyLista?.().length)) { aviso('Entre em uma Party para falar no chat do grupo.'); return; }
        canalChatAtivo = 'party';
      } else {
        canalChatAtivo = 'global';
      }
      const btn = $('btn-chat-canal');
      const inp = $('hud-chat-texto');
      if (btn) { btn.textContent = canalChatAtivo === 'party' ? 'Party' : 'Global'; btn.classList.toggle('party', canalChatAtivo === 'party'); }
      if (inp) { inp.placeholder = canalChatAtivo === 'party' ? 'Falar na Party... (Enter)' : 'Falar com todos... (Enter)'; inp.focus(); }
    });
    abrirChat = () => { trocarAbaChat('chat'); $('hud-chat').classList.add('aberto'); $('hud-chat-texto').focus(); };
    const trocarAbaChat = (aba) => {
      abaChatAtiva = aba;
      $('btn-aba-chat')?.classList.toggle('ativa', aba === 'chat');
      $('btn-aba-loot')?.classList.toggle('ativa', aba === 'loot');
      if (aba === 'loot') $('btn-aba-loot')?.classList.remove('novo');
      if ($('hud-mensagens')) $('hud-mensagens').hidden = aba !== 'chat';
      if ($('hud-loot')) $('hud-loot').hidden = aba !== 'loot';
      if ($('hud-form-chat')) $('hud-form-chat').style.display = aba === 'chat' ? '' : 'none';
      $('hud-chat-emotes')?.setAttribute('hidden', '');
      $('hud-chat')?.classList.remove('minimizado');
      if ($('btn-chat-min')) $('btn-chat-min').textContent = '▾';
      if (aba === 'loot') renderizarLoot();
    };
    $('btn-aba-chat')?.addEventListener('click', () => trocarAbaChat('chat'));
    $('btn-aba-loot')?.addEventListener('click', () => trocarAbaChat('loot'));
    renderizarLoot();
    $('hud-form-chat').onsubmit = (ev) => { ev.preventDefault(); enviarChat(); };
    clearInterval(timerMini);
    timerMini = setInterval(desenharMinimapa, 400);
    setTimeout(() => cena()?.atualizarOnline?.(), 150);
    aviso('Toque no chão para andar. Toque num Desbotado para lutar.');
  }

  function atualizarPersonagem(p) {
    personagem = p;
    const a = REGRAS.atributos(p);
    const cor = a.primaria || 'neutro';
    $('hud-nome').textContent = p.nome;
    $('hud-nivel').textContent = p.nivel;
    $('hud-moedas').textContent = (p.inventario && p.inventario.moedas) || 0;
    $('hud-pocoes').textContent = (p.inventario && p.inventario.pocoes) || 0;
    const apHud = VISUAL.aparenciaDe(p);
    const rosto = apHud ? `url(${VISUAL.imagemURL(p.classe, cor, apHud, 0)})` : `url(arte/boneco3d/${p.classe}-${cor}-S.png?v=b17)`;
    if (rosto !== ultimoRosto) { ultimoRosto = rosto; $('hud-rosto').style.backgroundImage = rosto; }
    const subs = REGRAS.subclassesDe(p.classe, p.nivel, p);
    const subAt = subs.length ? subs[subs.length - 1] : null;
    const icoClHud = typeof iconeClasseHtml === 'function' ? iconeClasseHtml(subAt ? subAt.id : p.classe, 13) : '';
    $('hud-classe').innerHTML = `${icoClHud} ${escapar(subAt ? subAt.nome : REGRAS.CLASSES[p.classe].nome)}`;
    const vidaAtual = REGRAS.vidaAtual ? REGRAS.vidaAtual(p) : a.vidaMax;
    $('hud-vida').style.width = Math.max(0, Math.min(100, 100 * vidaAtual / Math.max(1, a.vidaMax))) + '%';
    $('hud-vida-txt').textContent = `${vidaAtual} / ${a.vidaMax}`;
    const btnPoc = $('btn-pocao-mundo');
    if (btnPoc) {
      const podeBeber = vidaAtual < a.vidaMax && ((p.inventario && p.inventario.pocoes) || 0) > 0;
      btnPoc.disabled = !podeBeber;
      btnPoc.classList.toggle('pronta', podeBeber);
      btnPoc.title = podeBeber ? `Beber Poção de Vida (+${Math.round(REGRAS.POCAO.cura * 100)}% da vida, fora de combate)` : (vidaAtual >= a.vidaMax ? 'Vida cheia' : 'Sem poções na bolsa');
    }
    const prox = REGRAS.xpParaSubir(p.nivel);
    const max = p.nivel >= REGRAS.NIVEL_MAX;
    $('hud-xp').style.width = (max ? 100 : Math.min(100, 100 * p.xp / prox)) + '%';
    $('hud-xp-txt').textContent = max ? 'nível máximo' : `${p.xp} / ${prox} XP`;
    const pontos = $('hud-pontos');
    pontos.hidden = !p.pontos_livres;
    pontos.textContent = `+${p.pontos_livres}`;
    $('btn-personagem')?.classList.toggle('pronta', p.pontos_livres > 0);
    // rastreador de missão ativa + alerta dourado quando pronta para resgatar
    const prontas = REGRAS.missoesProntas(p) + (REINO_COR.premios(p).length ? 1 : 0);
    $('btn-historia')?.classList.toggle('pronta', prontas > 0);
    CORREIO.atualizarBotao(p);
    const pill = $('hud-missao');
    if (pill) {
      const mAtiva = REGRAS.missaoEmFoco(p), escolher = (p.nivel || 1) >= 20 && REGRAS.temMissaoSubclasse(p, 1) && !p.estado_servidor?.ramo;
      pill.dataset.escolher = escolher ? '1' : '';
      if (escolher) { pill.hidden = false; pill.classList.add('pronta'); pill.innerHTML = '<b>★ Escolha sua subclasse</b><small>Prova entregue. Clique para comparar</small>'; }
      else if (!mAtiva) { pill.hidden = true; }
      else {
        const st = REGRAS.progressoMissao(p, mAtiva);
        pill.hidden = false;
        pill.classList.toggle('pronta', st.pronta);
        pill.innerHTML = !st.okNivel ? `<b>🔒 ${escapar(mAtiva.nome)}</b><small>Abre no Nv ${mAtiva.nv}</small>` : st.pronta
          ? `<b>★ ${escapar(mAtiva.nome)}</b><small>Pronta! Clique para resgatar</small>`
          : st.etapas?.[st.etapa] ? `<b>${escapar(mAtiva.nome)}</b><small>Etapa ${st.etapa + 1} de ${st.etapas.length} · ${st.etapas[st.etapa].atual}/${st.etapas[st.etapa].meta}</small>`
            : `<b>${escapar(mAtiva.nome)}</b><small>${st.atual}/${st.meta}</small>`;
      }
    }
    avisarConquistas(p);
    if(pill){
      const diarias=REGRAS.contratos(p),receber=diarias.filter(t=>t.feito===t.meta&&!t.pago).length;
      if(pill.hidden){pill.innerHTML='';pill.hidden=false;}
      const d=document.createElement('small');
      d.className='px-diarias';
      d.textContent=receber?'◆ '+receber+(receber>1?' do dia prontas':' do dia pronta'):'◆ Do dia '+diarias.filter(t=>t.pago).length+'/3';
      pill.append(d);
    }
    // barra das 6 habilidades ativas (só refaz quando a lista muda: antes era a cada passo)
    const ativas = REGRAS.ativasDe(p).join(',');
    if (ativas === ultimasAtivas) return;
    ultimasAtivas = ativas;
    $('hud-slots').innerHTML = REGRAS.ativasDe(p).map((id, i) => {
      const h = REGRAS.HABILIDADES[id];
      return `<button class="slot" style="--c:${COR_HAB[h.cor] || COR_HAB.neutra}" data-dica="${escapar(h.nome)} · ${h.custo} energia · ${escapar(h.desc)}">
        <img src="arte/habilidades/${h.icone}.png" alt="${escapar(h.nome)}"><kbd>${i + 1}</kbd></button>`;
    }).join('') + '<button class="slot editar" title="Escolher habilidades" aria-label="Escolher habilidades">+</button>';
    document.querySelectorAll('#hud-slots .slot:not(.editar)').forEach((b) => b.onclick = () => aviso(b.dataset.dica, 5000));
    document.querySelector('#hud-slots .editar').onclick = () => $('btn-habilidades').click();
  }

  // Conquista nova: faixa curta no alto da tela, que não recebe toque, e o registro no chat
  let conqDe = null, conqVistas = null, timerConq = null;
  function avisarConquistas(p) {
    const feitas = Object.keys(p.estado_servidor?.conquistas?.feitas || {}), dono = String(p.id || p.nome);
    if (conqDe !== dono) { conqDe = dono; conqVistas = new Set(feitas); return; }
    const novas = feitas.filter((id) => !conqVistas.has(id)).map((id) => REGRAS.CONQUISTAS.find((k) => k.id === id)).filter(Boolean);
    if (!novas.length) return;
    for (const k of novas) { conqVistas.add(k.id); sistema(`🏆 Conquista: ${k.nome}. Novo título: ${k.titulo}`); }
    document.getElementById('conquista-nova')?.remove();
    const el = document.createElement('div');
    el.id = 'conquista-nova'; el.setAttribute('role', 'status');
    el.innerHTML = novas.length > 1 ? `<small>${novas.length} conquistas</small><b>${novas.slice(0, 2).map((k) => k.nome).join(' e ')}${novas.length > 2 ? ` e mais ${novas.length - 2}` : ''}</b><span>Veja os títulos em Missões</span>`
      : `<small>Conquista</small><b>${novas[0].nome}</b><span>Novo título: ${novas[0].titulo}</span>`;
    document.body.appendChild(el);
    clearTimeout(timerConq); timerConq = setTimeout(() => el.remove(), 5200);
  }

  function aviso(txt, ms) {
    const el = $('hud-aviso');
    if (!el || !txt) return;
    el.textContent = txt;
    el.classList.add('visivel');
    clearTimeout(timerAviso);
    timerAviso = setTimeout(() => el.classList.remove('visivel'), ms || Math.max(2200, txt.length * 60));
  }

  // minimapa otimizado: pré-renderiza o terreno estático da zona em canvas offscreen (1x por zona) e só desenha pontos móveis
  let cacheMini = { chave: '', canvas: null, escala: 4 };
  function garantirCacheMinimapa(c) {
    const chave = `${c.zona}:${c.sementeDungeon || 0}:${c.tema}:${c.parteCor || 0}`;
    if (cacheMini.chave === chave && cacheMini.canvas) return cacheMini;
    const N = c.mapa.length, esc = 4;
    const off = document.createElement('canvas');
    off.width = Math.ceil((N + 0.5) * esc);
    off.height = N * esc;
    const octx = off.getContext('2d');
    octx.fillStyle = '#16141a';
    octx.fillRect(0, 0, off.width, off.height);
    for (let y = 0; y < N; y++) {
      const offX = (y & 1) * 0.5 * esc;
      for (let x = 0; x < N; x++) {
        octx.fillStyle = corCasa(c, c.mapa[y][x], x, y);
        octx.fillRect(x * esc + offX, y * esc, esc + 0.5, esc + 0.5);
      }
    }
    cacheMini = { chave, canvas: off, escala: esc };
    return cacheMini;
  }

  function desenharMinimapa() {
    const c = cena(), cv = $('hud-minimapa');
    if (!c || !c.mapa || !cv || !c.pos) return;
    const ctx = cv.getContext('2d'), R = 16; // mostra 33 x 33 casas em volta
    const t = cv.width / (2 * R + 1);
    const cache = garantirCacheMinimapa(c);
    const esc = cache.escala;
    ctx.fillStyle = '#16141a';
    ctx.fillRect(0, 0, cv.width, cv.height);
    const sx = (c.pos.x - R + ((c.pos.y & 1) * 0.5)) * esc;
    const sy = (c.pos.y - R) * esc;
    const sw = (2 * R + 1) * esc;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cache.canvas, sx, sy, sw, sw, 0, 0, cv.width, cv.height);
    const ponto = (x, y, cor, r) => {
      const dx = x - c.pos.x, dy = y - c.pos.y;
      if (Math.abs(dx) > R || Math.abs(dy) > R) return;
      ctx.fillStyle = cor; ctx.beginPath(); ctx.arc((dx + R + 0.5 + ((y & 1) - (c.pos.y & 1)) * 0.5) * t, (dy + R + 0.5) * t, r, 0, Math.PI * 2); ctx.fill();
    };
    // Portais / saídas no minimapa (losango dourado dentro do raio, ou indicador na borda apontando a direção)
    const saidasVistas = new Set();
    for (const pt of c.portais || []) {
      if (saidasVistas.has(pt.para)) continue;
      saidasVistas.add(pt.para);
      const dx = pt.x - c.pos.x, dy = pt.y - c.pos.y;
      const corS = ZONAS[pt.para]?.dungeon ? '#d69cff' : '#ffe7a0';
      if (Math.abs(dx) <= R && Math.abs(dy) <= R) {
        const px = (dx + R + 0.5 + ((pt.y & 1) - (c.pos.y & 1)) * 0.5) * t;
        const py = (dy + R + 0.5) * t;
        ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#120c06'; ctx.fillRect(-4.5, -4.5, 9, 9);
        ctx.fillStyle = corS; ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
        ctx.restore();
      } else {
        const ang = Math.atan2(dy, dx);
        const bx = cv.width / 2 + Math.cos(ang) * (cv.width / 2 - 7);
        const by = cv.height / 2 + Math.sin(ang) * (cv.height / 2 - 7);
        ctx.save(); ctx.translate(bx, by); ctx.rotate(ang);
        ctx.fillStyle = '#120c06'; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, -5); ctx.lineTo(-4, 5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = corS; ctx.beginPath(); ctx.moveTo(4.5, 0); ctx.lineTo(-3, -3.5); ctx.lineTo(-3, 3.5); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    for (const b of c.baus || []) if (!b.aberto) { ponto(b.x, b.y, '#3a2408', 5); ponto(b.x, b.y, '#ffd34d', 3.4); }
    for(const npc of [c.vendedor,c.artesa,c.escultor,c.bigorna])if(npc)ponto(npc.x,npc.y,'#ffdc91',3);
    const lista = c.monstros ? (Array.isArray(c.monstros) ? c.monstros : [...c.monstros.values()]) : [];
    for (const m of lista) if (m.vivo && m.pos) {
        const info=REGRAS.MONSTROS[m.tipo],especial=info.raid||info.chefe||info.minichefe||info.variante;
        if(especial)ponto(m.pos.x,m.pos.y,'#211632',info.raid?6:4.4);
        ponto(m.pos.x,m.pos.y,info.raid?'#ff4675':info.chefe?'#ffb856':especial?'#c58aff':'#e0503c',info.raid?4.6:especial?3.2:2);
        if(info.raid)ponto(m.pos.x,m.pos.y,'#ffedcb',1.6);
      }
    const idsP = new Set((c.rede?.partyLista ? c.rede.partyLista() : []).map((m) => String(m.id)));
    if (c.outros) for (const [id, o] of c.outros.entries()) {
      const ehP = idsP.has(String(id));
      ponto(o.pos.x, o.pos.y, ehP ? '#5ef2a0' : '#f4efe6', ehP ? 3.2 : 2.4);
    }
    ponto(c.pos.x, c.pos.y, '#f2c14e', 3.4);
  }

  // chat: mensagens em tempo real com hora, gema da matiz, balão no mundo e avisos de sistema
  const horaAgora = () => {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };
  function limparNaoLidas() {
    naoLidas = 0;
    const b = $('chat-nao-lidas');
    if (b) { b.hidden = true; b.textContent = ''; }
  }
  function chat(msg) {
    const box = $('hud-mensagens');
    if (!box) return;
    const linha = document.createElement('div');
    if (msg.sistema) {
      linha.className = 'msg sistema';
      linha.innerHTML = `<time>${horaAgora()}</time><span>✦ ${escapar(msg.texto)}</span>`;
    } else {
      const corGem = COR_MATIZ[msg.cor] || COR_MATIZ.neutro;
      const ehParty = msg.canal === 'party';
      linha.className = 'msg' + (msg.meu ? ' minha' : '') + (ehParty ? ' party' : '');
      linha.innerHTML = `<time>${horaAgora()}</time>${ehParty ? '<em class="tag-chat-party">[Party]</em>' : `<i class="ico-el ${COR_MATIZ[msg.cor] ? msg.cor : ''}"></i>`}<b>${escapar(msg.nome)}</b><span>${escapar(msg.texto)}</span>`;
    }
    box.appendChild(linha);
    while (box.children.length > 50) box.firstChild.remove();
    box.scrollTop = box.scrollHeight;
    const chatEl = $('hud-chat');
    chatEl.classList.add('novo');
    const escondido = getComputedStyle(chatEl).display === 'none' || chatEl.classList.contains('minimizado');
    if (!msg.meu && !msg.sistema && escondido) {
      naoLidas = Math.min(99, naoLidas + 1);
      const b = $('chat-nao-lidas');
      if (b) { b.hidden = false; b.textContent = String(naoLidas); }
      if (getComputedStyle(chatEl).display === 'none') $('btn-chat').classList.add('novo');
    }
    setTimeout(() => chatEl.classList.remove('novo'), 1400);
  }
  function sistema(texto) {
    if (!texto) return;
    chat({ sistema: true, texto });
  }
  // fim de raid ou chefão em grupo: quem bateu mais
  function rankingDano(r, eu, venceu) {
    document.getElementById('ranking-dano')?.remove();
    const n = (v) => Number(v).toLocaleString('pt-BR'), maior = Math.max(1, r.lista[0].dano);
    const el = document.createElement('div');
    el.id = 'ranking-dano'; el.className = 'fim-combate';
    el.innerHTML = `<h2>Quem bateu mais</h2>
      <p>${venceu ? 'Vitória contra' : 'Derrota para'} ${escapar(r.chefe)} · ${r.rodadas} rodada${r.rodadas > 1 ? 's' : ''}</p>
      <ol>${r.lista.map((a, i) => `<li class="${String(a.id) === eu ? 'eu' : ''}${i ? '' : ' topo'}"><i style="width:${Math.round(a.dano / maior * 100)}%"></i>
        <span class="rd-pos">${i + 1}º</span>${typeof iconeClasseHtml === 'function' ? iconeClasseHtml(a.classe, 18) : ''}<span class="rd-nome">${escapar(a.nome)}${a.saiu ? '<small>saiu</small>' : a.caiu ? '<small>caiu</small>' : ''}</span><b>${n(a.dano)}</b><em>${a.pct}%</em></li>`).join('')}</ol>
      <p class="rd-total">Dano do grupo: <b>${n(r.total)}</b></p><button type="button">Continuar</button>`;
    el.querySelector('button').onclick = () => el.remove();
    document.body.appendChild(el);
    sistema('⚔ Dano contra ' + r.chefe + ': ' + r.lista.map((a, i) => `${i + 1}º ${a.nome} ${n(a.dano)} (${a.pct}%)`).join(' · '));
  }
  function enviarChat(textoPronto) {
    const campo = $('hud-chat-texto');
    const texto = String(textoPronto !== undefined ? textoPronto : campo.value).trim().slice(0, 120);
    if (!texto) { campo.blur(); return; }
    if (Date.now() - ultimoChat < 1200) { aviso('Calma: espere um instante para mandar outra mensagem.'); return; }
    ultimoChat = Date.now();
    if (textoPronto === undefined) campo.value = '';
    const c = cena();
    const cor = (typeof VISUAL !== 'undefined' && personagem) ? VISUAL.corPrincipal(personagem) : 'neutro';
    const prefixoParty = /^\/p\s+/i.test(texto);
    const ehParty = prefixoParty || canalChatAtivo === 'party';
    const corpo = prefixoParty ? texto.replace(/^\/p\s+/i, '').trim() : texto;
    if (!corpo) return;
    if (ehParty && !(c?.rede?.partyLista?.().length)) {
      canalChatAtivo = 'global';
      const btn = $('btn-chat-canal');
      if (btn) { btn.textContent = 'Global'; btn.classList.remove('party'); }
      aviso('Você não está em uma Party. Canal voltou para Global.');
      return;
    }
    c?.rede?.enviarChat(corpo, ehParty ? 'party' : 'global').then((falha) => { if (falha) sistema(falha); });
    c?.mostrarBalaoFala?.('eu', corpo, cor);
    chat({ nome: personagem ? personagem.nome : 'Você', texto: corpo, cor, meu: true, canal: ehParty ? 'party' : 'global' });
    $('hud-chat')?.classList.remove('minimizado');
    if ($('btn-chat-min')) $('btn-chat-min').textContent = '▾';
    limparNaoLidas();
  }

  // nível dos monstros comuns em cada canto da região, para a pessoa escolher onde caçar
  let cantosZona = null;
  function cantosDe(c) {
    if (cantosZona?.zona !== c.zona || !cantosZona.n) {
      const lista = (c.monstros || []).filter((m) => m.pos).map((m) => ({ tipo: m.tipo, x: m.pos.x, y: m.pos.y }));
      cantosZona = { zona: c.zona, n: lista.length, v: niveisDosCantos(c.zona, lista) };
    }
    return cantosZona.v;
  }

  // ---------- mapa grande: a região inteira; tocar num lugar leva você até lá ----------
  // O desenho e o lugar de cada região vêm de arte/mapa-mundo.js.
  const NOME_MUNDO = { bastilha_obsidiana: 'Bastilha', claustro_nevoa: 'Claustro', nucleo_cinzento: 'Coração do Cinzento', arsenal_astral: 'Arsenal', cidadela_sol: 'Cidadela', fornalha: 'Fornalha', cripta: 'Cripta', santuario: 'Santuário', abismo_vesp: 'Fenda' };
  // de dungeon ainda sem lugar no desenho, o mapa simplesmente não mostra
  function mundoHtml(aqui, nivel, inteiro) {
    const pinos = Object.keys(ZONAS).filter((z) => MAPA_MUNDO[z]).map((z) => {
      const Z = ZONAS[z], [x, y] = MAPA_MUNDO[z], cor = Z.cidade || (Z.dungeon && Z.corDungeon), fx = Z.dungeon ? [FAIXAS_DUNGEON[Z.faixaMin || 1].min, 60] : Z.faixa || [1, 1];
      if (!inteiro && z !== aqui) return '';
      const eu = z === aqui ? '<i class="eu" aria-hidden="true"></i>' : '';
      if (!inteiro) return `<span class="reg aqui" style="left:${x}%;top:${y}%">${eu}</span>`;
      const risco = fx[0] > nivel + 4 ? 'alto' : fx[1] < nivel - 5 ? 'baixo' : 'bom';
      return `<button type="button" class="reg ${Z.dungeon ? 'dung' : ''} ${z === aqui ? 'aqui' : ''}" data-reg="${z}" style="left:${x}%;top:${y}%${cor ? ';--c:#' + REGRAS.INFO_MATIZ[cor].cor.toString(16).padStart(6, '0') : ''}">${eu}<b>${escapar(NOME_MUNDO[z] || Z.nome)}</b><small class="${risco}">${Z.dungeon ? `${z === dungeonDoDia(Date.now()) ? '<u title="Dungeon do dia">✦ do dia</u> ' : ''}☠ Nv ${fx[0]}+` : `Nv ${fx[0]}–${fx[1]}${z === REINO_COR.regiao() ? ` <u title="A região desta semana">✦ ${REINO_COR.pct(REINO_COR.parte(z))}% da cor</u>` : ''}`}</small></button>`;
    }).join('');
    // o que já recuperou a cor aparece por cima do desenho cinza, abrindo a partir do meio da região
    const cores = REGRAS.REINO.REGIOES.map((z) => { const f = REINO_COR.parte(z), [x, y] = MAPA_MUNDO[z] || []; if (!f || x == null) return ''; const r = Math.sqrt(f) * 25, m = f >= 1 ? '' : `mask-image:radial-gradient(circle at ${x}% ${y}%, #000 ${r}%, transparent ${r + 2}%)`; return `<img class="mundo-cor" src="arte/ui/mundo-cor-${z}.png?v=b1" alt="" draggable="false" style="${m && `-webkit-${m};${m}`}">`; }).join('');
    return `<div class="mundo-arte"><img src="arte/ui/mapa-mundo.png?v=b27" alt="Mapa do mundo" draggable="false">${cores}${pinos}</div>`;
  }
  let timerMapa = null;
  function alternarMapa() {
    if ($('mapa-grande')) { fecharMapa(); return; }
    const c = cena(); if (!c || !c.mapa || c.emCombate) return;
    const N = c.mapa.length, TW = N > 64 ? 6 : 8, TH = N > 64 ? 5 : 7;
    const div = document.createElement('div');
    div.id = 'mapa-grande';
    const loreZona = (typeof HISTORIA !== 'undefined' && HISTORIA.REGIOES[c.zona]) || '';
    div.innerHTML = `<div class="janela moldura">
      <div class="cabeca"><div><h2>${escapar(ZONAS[c.zona].nome)}${ZONAS[c.zona].faixa && !ZONAS[c.zona].dungeon ? ` <small class="faixa-zona">Nv ${ZONAS[c.zona].faixa[0]}–${ZONAS[c.zona].faixa[1]}</small>` : ''}</h2>${loreZona ? `<small class="lore-mapa">${escapar(loreZona)}</small>` : ''}</div><div class="abas-mapa"><button type="button" data-aba="regiao" class="ativa">Região</button><button type="button" data-aba="mundo">Mundo</button></div><button class="fechar" aria-label="Fechar">×</button></div>
      <div class="mundo-inteiro" hidden><div class="rolagem">${mundoHtml(c.zona, c.personagem?.nivel || 1, true)}</div><p class="ficha-reg"></p></div>
      <canvas class="regiao" width="${N * TW + TW / 2}" height="${N * TH}"></canvas>
      <div class="lado">
        <div><h3>Mundo</h3><button type="button" class="mundo-mini" title="Abrir o mapa do mundo">${mundoHtml(c.zona, c.personagem?.nivel || 1, false)}</button></div>
        <div class="agenda-chefoes"><h3>Chefões do mundo</h3>${agendaDeChefoes(Date.now()).map((a) => {
          const m = REGRAS.MONSTROS[a.tipo], ja = a.nasce <= Date.now();
          return `<div class="${ja ? 'agora' : ''}"><img src="arte/monstros/${a.tipo}.png?v=b31" alt="" loading="lazy"><span><b>${escapar(m.nome)}</b><small>Nv ${m.nivel} · ${escapar(ZONAS[a.zona].nome)} · ${ja ? `agora, até ${horaDoChefao(a.some)}` : `às ${horaDoChefao(a.nasce)}`}</small></span></div>`;
        }).join('')}<p class="nota">Um de cada nível por vez, por 30 minutos. Os outros quatro nascem 10 minutos depois. O prêmio cheio de cada um vale uma vez a cada 4 horas.</p></div>
        <div><h3>Saídas desta região</h3><div class="legenda" style="display:flex;flex-direction:column;gap:4px">${(() => {
          const vistos = new Set(), itensS = [];
          for (const pt of c.portais || []) {
            if (vistos.has(pt.para)) continue;
            vistos.add(pt.para);
            const zD = ZONAS[pt.para] || {};
            const corD = zD.dungeon ? '#d69cff' : '#ffe7a0';
            const fx = zD.dungeon ? (zD.faixaMin ? ` (Nv ${FAIXAS_DUNGEON[zD.faixaMin].min}+)` : ' (escolha o nível)') : zD.faixa ? ` (Nv ${zD.faixa[0]}–${zD.faixa[1]})` : '';
            itensS.push(`<button type="button" data-ir-portal="${pt.x},${pt.y}" style="display:flex;align-items:center;gap:6px;padding:4px 7px;background:#1c1610;border:1px solid #5a4628;color:${corD};font-size:12px;cursor:pointer;text-align:left">${zD.dungeon ? '☠' : '✦'} ${escapar(zD.nome || pt.para)}${escapar(fx)}${pt.para === dungeonDoDia(Date.now()) ? ' · dungeon do dia' : ''}</button>`);
          }
          return itensS.join('') || '<small>Nenhuma saída marcada.</small>';
        })()}</div></div>
        <div><h3>Legenda</h3><div class="legenda"><i style="background:#f2c14e"></i>Você<i style="background:#f4efe6"></i>Outros jogadores<i style="background:#e0503c"></i>Monstros<i style="background:#c58aff"></i>Elite<i style="background:#ffb856"></i>Chefe<i style="background:#ff4675"></i>Raid 3+<i style="background:#ffe7a0;transform:rotate(45deg)"></i>Saída / Portal<i style="background:#d69cff;transform:rotate(45deg)"></i>Entrada de Dungeon<i style="background:#e2c77e;border-radius:50%"></i>Mercadora · Oficinas</div>
          <p class="nota">Toque num lugar, saída ou oficina do mapa para ir até lá.</p></div>
      </div></div>`;
    document.body.appendChild(div);
    div.onclick = (ev) => { if (ev.target === div) fecharMapa(); };
    div.querySelector('.fechar').onclick = fecharMapa;
    const ficha = (z) => {
      const Z = ZONAS[z]; if (!Z) return;
      div.querySelectorAll('[data-reg]').forEach((b) => b.classList.toggle('escolhida', b.dataset.reg === z));
      const vizinhas = (Z.saidas || []).map((s) => ZONAS[s.para]?.nome).filter(Boolean).join(', ');
      div.querySelector('.ficha-reg').innerHTML = `<b>${escapar(Z.nome)}</b> ${Z.dungeon ? `☠ dungeon · ${Z.faixaMin ? `Nv ${FAIXAS_DUNGEON[Z.faixaMin].min}+` : 'escolha o nível na porta'}${z === dungeonDoDia(Date.now()) ? ' · <em>✦ dungeon do dia</em>' : ''}${c.personagem ? ` · prêmio cheio hoje: ${((h) => h.restam ? `${h.restam === 1 ? 'resta 1' : 'restam ' + h.restam} de ${h.total}` : 'acabou')(REGRAS.premiosDeHoje(c.personagem, z, Date.now()))}` : ''}` : `Nv ${Z.faixa?.[0] || 1}–${Z.faixa?.[1] || 1}`}${z === c.zona ? ' · <em>você está aqui</em>' : ''}<br>${escapar((typeof HISTORIA !== 'undefined' && HISTORIA.REGIOES[z]) || '')}${vizinhas ? ` <small>Liga com ${escapar(vizinhas)}.</small>` : ''}${REINO_COR.parte(z) == null ? '' : `<br><em>${z === REINO_COR.regiao() ? 'Região desta semana' : 'Recupera a cor'}: ${REINO_COR.pct(REINO_COR.parte(z))}%.</em> <button type="button" class="ver-reino">Ver a meta do reino</button>`}`;
      const vr = div.querySelector('.ver-reino'); if (vr) vr.onclick = () => { fecharMapa(); REINO_COR.abrir(c); };
    };
    const aba = (nome) => {
      const mundo = nome === 'mundo';
      div.querySelector('.janela').classList.toggle('ver-mundo', mundo);
      div.querySelector('.mundo-inteiro').hidden = !mundo;
      div.querySelectorAll('[data-aba]').forEach((b) => b.classList.toggle('ativa', b.dataset.aba === nome));
      if (mundo) { ficha(c.zona); const r = div.querySelector('.rolagem'); r.scrollLeft = (MAPA_MUNDO[c.zona]?.[0] || 50) / 100 * r.scrollWidth - r.clientWidth / 2; }
    };
    div.querySelectorAll('[data-aba]').forEach((b) => { b.onclick = () => aba(b.dataset.aba); });
    div.querySelector('.mundo-mini').onclick = () => aba('mundo');
    div.querySelectorAll('[data-reg]').forEach((b) => { b.onclick = () => ficha(b.dataset.reg); });
    div.querySelectorAll('[data-ir-portal]').forEach((btn) => {
      btn.onclick = () => {
        const [px, py] = btn.dataset.irPortal.split(',').map(Number);
        fecharMapa();
        c.alvoCombate = null; c.alvoInteracao = null;
        c.irPara({ x: px, y: py });
      };
    });
    const cv = div.querySelector('canvas.regiao');
    cv.onclick = (ev) => {
      // em janela baixa o desenho encolhe e sobra margem em volta: a conta do toque tem que descontar essa margem
      const r = cv.getBoundingClientRect(), esc = Math.min(r.width / cv.width, r.height / cv.height);
      const px = (ev.clientX - r.left - (r.width - cv.width * esc) / 2) / esc, py = (ev.clientY - r.top - (r.height - cv.height * esc) / 2) / esc;
      const y = Math.max(0, Math.min(N - 1, Math.floor(py / TH))), x = Math.max(0, Math.min(N - 1, Math.floor(px / TW - ((y & 1) ? 0.5 : 0))));
      const obj = c.objetoEm ? c.objetoEm(x, y) : null;
      if (obj) { fecharMapa(); c.alvoCombate = null; c.interagir(obj); return; }
      // tocou em parede, água ou árvore: vai para a casa livre mais perto que dê para alcançar
      const vale = casasAlcancaveis(c.mapa, c.pos);
      let alvo = null, perto = 7;
      for (let ay = Math.max(0, y - 6); ay <= Math.min(N - 1, y + 6); ay++) for (let ax = Math.max(0, x - 6); ax <= Math.min(N - 1, x + 6); ax++) {
        const d = hexDist({ x: ax, y: ay }, { x, y });
        if (d < perto && vale.has(ax + ',' + ay)) { perto = d; alvo = { x: ax, y: ay }; }
      }
      if (!alvo) { c.mostrarAviso('Não dá para chegar aí.'); return; }
      fecharMapa();
      c.alvoCombate = null; c.alvoInteracao = null;
      c.irPara(alvo);
    };
    const desenhar = () => {
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#0e0b09'; ctx.fillRect(0, 0, cv.width, cv.height);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        ctx.fillStyle = corCasa(c, c.mapa[y][x], x, y);
        ctx.fillRect(x * TW + ((y & 1) ? TW / 2 : 0), y * TH, TW, TH);
      }
      const centro = (x, y) => [x * TW + ((y & 1) ? TW / 2 : 0) + TW / 2, y * TH + TH / 2];
      const ponto = (x, y, cor, r) => { const [px, py] = centro(x, y); ctx.fillStyle = '#120c06'; ctx.fillRect(px - r - 1, py - r - 1, 2 * r + 2, 2 * r + 2); ctx.fillStyle = cor; ctx.fillRect(px - r, py - r, 2 * r, 2 * r); };
      // monstros primeiro: os nomes das saídas e dos cantos ficam por cima deles
      for (const m of c.monstros || []) if (m.vivo && m.pos) {
        const info=REGRAS.MONSTROS[m.tipo],especial=info.raid||info.chefe||info.minichefe||info.variante;
        if(especial)ponto(m.pos.x,m.pos.y,'#211632',info.raid?6:4.4);
        ponto(m.pos.x,m.pos.y,info.raid?'#ff4675':info.chefe?'#ffb856':especial?'#c58aff':'#e0503c',info.raid?4.6:especial?3.2:2);
        if(info.raid)ponto(m.pos.x,m.pos.y,'#ffedcb',1.6);
      }
      // saídas destacadas com losango brilhante e etiqueta legível
      const feitos = new Set();
      ctx.font = 'bold 17px "Jersey 15", monospace'; ctx.textAlign = 'center';
      for (const p of c.portais || []) {
        const zD = ZONAS[p.para] || {};
        const corS = zD.dungeon ? '#d69cff' : '#ffe7a0';
        const [px, py] = centro(p.x, p.y);
        ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#120c06'; ctx.fillRect(-5.5, -5.5, 11, 11);
        ctx.fillStyle = corS; ctx.fillRect(-4, -4, 8, 8);
        ctx.restore();
        if (feitos.has(p.para)) continue; feitos.add(p.para);
        const nome = (zD.dungeon ? '☠ ' : '✦ ') + (zD.nome || '');
        const wTxt = Math.ceil(ctx.measureText(nome).width) + 10;
        const tx = Math.max(wTxt / 2 + 4, Math.min(cv.width - wTxt / 2 - 4, px));
        const ty = Math.max(20, Math.min(cv.height - 8, py + (py < 34 ? 22 : -10)));
        ctx.fillStyle = 'rgba(18,12,6,0.84)'; ctx.fillRect(tx - wTxt / 2, ty - 14, wTxt, 18);
        ctx.strokeStyle = corS; ctx.lineWidth = 1; ctx.strokeRect(tx - wTxt / 2, ty - 14, wTxt, 18);
        ctx.fillStyle = corS; ctx.fillText(nome, tx, ty);
      }
      // nome e nível de cada canto: verde combina com você, vermelho está acima, cinza já ficou fraco
      const nvJog = c.personagem?.nivel || 1;
      for (const [q, [a, b]] of Object.entries(cantosDe(c))) {
        const nome = ZONAS[c.zona].subzonas?.[q] || '', nv = `Nv ${a}${b > a ? '–' + b : ''}`, tx = cv.width * (q[1] === 'O' ? 0.25 : 0.75), ty = cv.height * (q[0] === 'N' ? 0.3 : 0.74);
        const w = Math.ceil(Math.max(ctx.measureText(nome).width, ctx.measureText(nv).width)) + 14;
        ctx.fillStyle = 'rgba(18,12,6,0.82)'; ctx.fillRect(tx - w / 2, ty - 16, w, 36);
        ctx.fillStyle = '#f2e6c8'; ctx.fillText(nome, tx, ty - 1);
        ctx.fillStyle = a > nvJog + 4 ? '#ff8a78' : b < nvJog - 5 ? '#cfc4ae' : '#9be28a'; ctx.fillText(nv, tx, ty + 15);
      }
      if (c.vendedor) ponto(c.vendedor.x, c.vendedor.y, '#e2c77e', 3);
      if (c.bigorna) ponto(c.bigorna.x, c.bigorna.y, '#d8b48a', 3);
      if (c.escultor) ponto(c.escultor.x, c.escultor.y, '#8ab8e6', 3);
      if (c.artesa) ponto(c.artesa.x, c.artesa.y, '#d49ce8', 3);
      const idsP = new Set((c.rede?.partyLista ? c.rede.partyLista() : []).map((m) => String(m.id)));
      if (c.outros) for (const [id, o] of c.outros.entries()) {
        const ehP = idsP.has(String(id));
        ponto(o.pos.x, o.pos.y, ehP ? '#5ef2a0' : '#f4efe6', ehP ? 3 : 2);
      }
      const pisca = Math.floor(Date.now() / 400) % 2;
      ponto(c.pos.x, c.pos.y, pisca ? '#f2c14e' : '#fff3c4', 4);
    };
    desenhar();
    clearInterval(timerMapa);
    timerMapa = setInterval(() => { if (!$('mapa-grande')) { clearInterval(timerMapa); return; } desenhar(); }, 400);
    $('btn-mapa').classList.add('ativo');
  }
  function fecharMapa() { $('mapa-grande')?.remove(); clearInterval(timerMapa); $('btn-mapa')?.classList.remove('ativo'); }

  function salvarLootSessao() {
    try { sessionStorage.setItem('px_loot_sessao', JSON.stringify(sessaoLoot)); } catch (_) {}
  }
  function renderizarLoot() {
    const box = $('hud-loot');
    if (!box) return;
    const resumo = `<div class="loot-resumo"><span>Sessão: <b>+${sessaoLoot.xp} XP</b> · +${sessaoLoot.moedas}🪙 · ${sessaoLoot.itens} itens (${sessaoLoot.lutas}L)</span><button type="button" id="btn-limpar-loot">Limpar</button></div>`;
    const cards = sessaoLoot.hist.length ? sessaoLoot.hist.map((h, i) => {
      const dropsHtml = (h.reliquias || []).map((it) => {
        const cor = REGRAS.RARIDADES?.[it.raridade]?.cor || '#e8dab8';
        return `<span class="loot-drop" style="--rc:${cor}">★ ${escapar(it.nome)}${it.nivel ? ` Nv${it.nivel}` : ''}</span>`;
      }).join('');
      const matsHtml = h.mats ? `<div class="loot-mats">📦 ${escapar(h.mats)}</div>` : '';
      return `<div class="loot-card ${i === 0 ? 'ultimo' : ''}">
        <header><b>${i === 0 ? '⚔ Última: ' : ''}${escapar(h.titulo)}</b><time>${escapar(h.hora)}</time></header>
        <div class="loot-nums">+${h.xp} XP${h.moedas ? ` · +${h.moedas} moedas` : ''}${h.subiu ? ` · ★ Nv ${h.nivel}!` : ''}</div>
        ${dropsHtml ? `<div class="loot-itens">${dropsHtml}</div>` : ''}
        ${matsHtml}
      </div>`;
    }).join('') : '<p class="nota" style="padding:8px 4px;margin:0">Vença um combate para ver aqui o XP e os drops recebidos.</p>';
    box.innerHTML = resumo + cards;
    $('btn-limpar-loot')?.addEventListener('click', () => {
      sessaoLoot = { xp: 0, moedas: 0, itens: 0, lutas: 0, hist: [] };
      salvarLootSessao();
      renderizarLoot();
    });
  }
  function registrarCombateLoot(dados) {
    if (!dados) return;
    const rels = (dados.reliquias || []).map((it) => ({ nome: it.nome, raridade: it.raridade, nivel: it.nivelReq || it.nivel || 0 }));
    const mats = Object.entries(dados.drops || {}).map(([k, q]) => `${q}x ${REGRAS.MATERIAIS?.[k]?.nome || k}`).join(', ');
    sessaoLoot.xp += Number(dados.xp) || 0;
    sessaoLoot.moedas += Number(dados.moedas) || 0;
    sessaoLoot.itens += rels.length;
    sessaoLoot.lutas += 1;
    sessaoLoot.hist.unshift({
      hora: horaAgora(),
      titulo: (dados.monstros || []).slice(0, 3).join(', ') || 'Combate',
      xp: Number(dados.xp) || 0,
      moedas: Number(dados.moedas) || 0,
      reliquias: rels,
      mats,
      subiu: !!dados.subiu,
      nivel: dados.nivel || 0,
    });
    if (sessaoLoot.hist.length > 20) sessaoLoot.hist.length = 20;
    salvarLootSessao();
    renderizarLoot();
    if (abaChatAtiva !== 'loot') $('btn-aba-loot')?.classList.add('novo');
  }

  return { ligar, abrirChat: () => abrirChat(), aviso, chat, sistema, rankingDano, registrarCombateLoot, alternarMapa, fecharMapa };
})();
