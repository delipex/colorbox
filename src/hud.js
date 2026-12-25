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
    $('btn-mapa').onclick = () => alternarMapa();
    $('btn-teleporte')?.addEventListener('click', () => { const c = cena(); if (c && typeof alternarTeleporte === 'function') alternarTeleporte(c); });
    $('btn-dungeons')?.addEventListener('click', () => { const c = cena(); if (c && typeof alternarSeletorDungeon === 'function') alternarSeletorDungeon(c); });
    $('btn-bolsa').onclick = () => { const c = cena(); if (c) alternarBolsa(c); };
    $('btn-historia').onclick = () => { const c = cena(); if (c) { fecharPaineisLaterais?.(); HISTORIA.abrir(c); } };
    $('btn-correio').onclick = () => { const c = cena(); if (c) CORREIO.abrir(c); };
    $('btn-ranking').onclick = () => { const c = cena(); if (c) { fecharPaineisLaterais?.(); HISTORIA.abrirRanking(c); } };
    $('hud-missao').onclick = () => { const c = cena(); if (c && $('hud-missao').dataset.escolher) alternarPainelSkills(c); else if (c) { fecharPaineisLaterais?.(); HISTORIA.abrir(c, 'missoes'); } };
    document.querySelector('.hud-mapa').onclick = () => alternarMapa();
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
    timerMini = setInterval(() => { desenharMinimapa(); atualizarAcao(); }, 400);
    $('hud-acao').onclick = agir;
    setTimeout(() => cena()?.atualizarOnline?.(), 150);
    aviso('Toque no chão para andar. Toque num Desbotado para lutar.');
  }

  function atualizarPersonagem(p) {
    personagem = p;
    const a = REGRAS.atributos(p);
    const cor = a.primaria || 'neutro';
    $('hud-nome').textContent = p.nome;
    $('hud-nivel').textContent = p.nivel;
    $('hud-moedas').textContent = ((p.inventario && p.inventario.moedas) || 0).toLocaleString('pt-BR');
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
      btnPoc.disabled = btnPoc.hidden = !podeBeber; // só aparece quando serve para alguma coisa
      btnPoc.classList.toggle('pronta', podeBeber);
      btnPoc.title = podeBeber ? `Beber Poção de Vida (+${Math.round(REGRAS.POCAO.cura * 100)}% da vida, fora de combate)` : (vidaAtual >= a.vidaMax ? 'Vida cheia' : 'Sem poções na bolsa');
    }
    const prox = REGRAS.xpParaSubir(p.nivel);
    const max = p.nivel >= REGRAS.NIVEL_MAX;
    $('hud-xp').style.width = (max ? 100 : Math.min(100, 100 * p.xp / prox)) + '%';
    $('hud-xp-txt').textContent = max ? 'nível máximo' : `XP ${Math.floor(100 * p.xp / prox)}%`;
    $('hud-xp').parentElement.title = max ? 'Nível máximo' : `${p.xp.toLocaleString('pt-BR')} de ${prox.toLocaleString('pt-BR')} XP para o nível ${p.nivel + 1}`;
    const pontos = $('hud-pontos');
    pontos.hidden = !p.pontos_livres;
    pontos.textContent = p.pontos_livres === 1 ? '1 ponto' : `${p.pontos_livres} pontos`;
    $('btn-personagem')?.classList.toggle('pronta', p.pontos_livres > 0);
    // rastreador de missão ativa + alerta dourado quando pronta para resgatar
    const prontas = REGRAS.missoesProntas(p) + (REINO_COR.premios(p).length ? 1 : 0);
    $('btn-historia')?.classList.toggle('pronta', prontas > 0);
    CORREIO.atualizarBotao(p);
    const pill = $('hud-missao');
    if (pill) {
      const mAtiva = REGRAS.missaoEmFoco(p), escolher = (p.nivel || 1) >= 20 && REGRAS.temMissaoSubclasse(p, 1) && !p.estado_servidor?.ramo;
      pill.dataset.escolher = escolher ? '1' : '';
      if (escolher) { pill.hidden = false; pill.classList.add('pronta'); pill.innerHTML = '<b>★ Escolha sua subclasse</b><small>Prova entregue. Toque para comparar</small>'; }
      else if (!mAtiva) { pill.hidden = true; }
      else {
        const st = REGRAS.progressoMissao(p, mAtiva);
        pill.hidden = false;
        pill.classList.toggle('pronta', st.pronta);
        pill.innerHTML = !st.okNivel ? `<b>🔒 ${escapar(mAtiva.nome)}</b><small>Abre no Nv ${mAtiva.nv}</small>` : st.pronta
          ? `<b>★ ${escapar(mAtiva.nome)}</b><small>Pronta! Toque para receber</small>`
          : st.etapas?.[st.etapa] ? `<b>${escapar(mAtiva.nome)}</b><small class="tarefa">${escapar(st.etapas[st.etapa].txt)}</small><small><em>${st.etapas[st.etapa].atual}/${st.etapas[st.etapa].meta}</em> · etapa ${st.etapa + 1} de ${st.etapas.length}</small>`
            : `<b>${escapar(mAtiva.nome)}</b><small class="tarefa">${escapar(mAtiva.desc)}</small><small><em>${st.atual}/${st.meta}</em></small>`;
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
      linha.innerHTML = `<time>${horaAgora()}</time><span>${escapar(ICONES.comMarca(msg.texto))}</span>`;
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
  // regiões vizinhas, contando as portas de dungeon, para dizer por onde se chega
  const vizinhasDe = (z) => { const Z = ZONAS[z] || {}; return [...(Z.saidas || []).map((o) => o.para), Z.entrada?.para, ...(Z.entradas || []).map((o) => o.para), Z.saiPara].filter((v) => ZONAS[v]); };
  function caminhoAte(de, para) {
    const veio = { [de]: null }, fila = [de];
    for (const z of fila) { if (z === para) break; for (const v of vizinhasDe(z)) if (!(v in veio)) { veio[v] = z; fila.push(v); } }
    if (!(para in veio)) return null;
    const l = []; for (let z = para; z; z = veio[z]) l.unshift(z);
    return l;
  }
  // região de caça que combina com o nível: dentro da faixa e o mais perto possível do meio dela
  function regiaoIdeal(nivel) {
    const abertas = Object.keys(ZONAS).filter((z) => !ZONAS[z].dungeon && ZONAS[z].faixa && MAPA_MUNDO[z]), meio = (z) => Math.abs((ZONAS[z].faixa[0] + ZONAS[z].faixa[1]) / 2 - nivel);
    const dentro = abertas.filter((z) => nivel >= ZONAS[z].faixa[0] && nivel <= ZONAS[z].faixa[1]);
    return (dentro.length ? dentro : abertas).sort((a, b) => meio(a) - meio(b))[0] || null;
  }
  const faixaTxt = (z) => { const Z = ZONAS[z]; return Z.dungeon ? (Z.faixaMin ? `Nv ${FAIXAS_DUNGEON[Z.faixaMin].min} ou mais` : 'você escolhe o nível') : `Nv ${Z.faixa?.[0] || 1} a ${Z.faixa?.[1] || 1}`; };
  function alternarMapa(abaInicial, zonaInicial) {
    if ($('mapa-grande')) { fecharMapa(); return; }
    const c = cena(); if (!c || !c.mapa || c.emCombate) return;
    const N = c.mapa.length, TW = N > 64 ? 6 : 8, TH = N > 64 ? 5 : 7;
    if (typeof fecharPaineisLaterais === 'function') fecharPaineisLaterais();
    const nv = c.personagem?.nivel || 1, ideal = regiaoIdeal(nv), aqui = ZONAS[c.zona];
    const div = document.createElement('div');
    div.id = 'mapa-grande';
    const loreZona = (typeof HISTORIA !== 'undefined' && HISTORIA.REGIOES[c.zona]) || '';
    const saidas = [...new Map((c.portais || []).map((pt) => [pt.para, pt])).values()], [LW, LH] = [N * TW + TW / 2, N * TH];
    const pos = (x, y) => `left:${((x * TW + ((y & 1) ? TW / 2 : 0) + TW / 2) / LW * 100).toFixed(2)}%;top:${((y * TH + TH / 2) / LH * 100).toFixed(2)}%`;
    // nomes por cima do desenho em texto de verdade: não borram quando o mapa estica
    const etiquetas = saidas.map((pt) => { const Z = ZONAS[pt.para] || {}, borda = pt.y < N * 0.12 ? 'baixo' : 'cima', lado = pt.x < N * 0.15 ? 'dir' : pt.x > N * 0.85 ? 'esq' : ''; return `<button type="button" class="et saida ${Z.dungeon ? 'dung' : ''} ${borda} ${lado}" data-ir-portal="${pt.x},${pt.y}" style="${pos(pt.x, pt.y)}">${Z.dungeon ? '☠' : '✦'} ${escapar(NOME_MUNDO[pt.para] || Z.nome || pt.para)}</button>`; }).join('')
      + Object.entries(cantosDe(c)).map(([q, [a, b]]) => `<span class="et canto ${a > nv + 4 ? 'alto' : b < nv - 5 ? 'baixo-nv' : 'bom'}" style="left:${q[1] === 'O' ? 25 : 75}%;top:${q[0] === 'N' ? 27 : 73}%"><b>${escapar(aqui.subzonas?.[q] || '')}</b><small>Nv ${a}${b > a ? ' a ' + b : ''}</small></span>`).join('');
    const chefes = agendaDeChefoes(Date.now()), cartaoChefe = (a) => {
      const m = REGRAS.MONSTROS[a.tipo], ja = a.nasce <= Date.now();
      return `<div class="${ja ? 'agora' : ''}"><img src="arte/monstros/${a.tipo}.png?v=b31" alt="" loading="lazy"><span><b>${escapar(m.nome)}</b><small>Nv ${m.nivel} · ${escapar(ZONAS[a.zona].nome)}<br>${ja ? `agora, até ${horaDoChefao(a.some)}` : `às ${horaDoChefao(a.nasce)}`}</small></span></div>`;
    };
    // primeiro os que combinam com o nível de quem olha; o resto fica guardado
    const porPerto = chefes.slice().sort((a, b) => Math.abs(REGRAS.MONSTROS[a.tipo].nivel - nv) - Math.abs(REGRAS.MONSTROS[b.tipo].nivel - nv) || a.nasce - b.nasce), doNivel = porPerto.slice(0, 2), resto = porPerto.slice(2);
    div.innerHTML = `<div class="janela moldura">
      <div class="cabeca"><div><h2>${escapar(aqui.nome)}${aqui.faixa && !aqui.dungeon ? ` <small class="faixa-zona">Nv ${aqui.faixa[0]} a ${aqui.faixa[1]}</small>` : ''}</h2>${loreZona ? `<small class="lore-mapa">${escapar(loreZona)}</small>` : ''}</div><div class="abas-mapa"><button type="button" data-aba="regiao" class="ativa">Região</button><button type="button" data-aba="mundo">Mundo</button></div><button class="fechar" aria-label="Fechar">×</button></div>
      <div class="mundo-inteiro" hidden><div class="rolagem">${mundoHtml(c.zona, nv, true)}</div><div class="ficha-reg"></div></div>
      <div class="col-regiao">
        <div class="quadro" style="aspect-ratio:${LW} / ${LH};--prop:${(LW / LH).toFixed(4)}"><canvas class="regiao" width="${LW}" height="${LH}"></canvas>${etiquetas}<i class="eu-aqui" aria-label="Você está aqui"><span>Você</span></i></div>
        <div class="legenda-mapa"><span><i style="background:#e0503c"></i>Monstro</span><span><i style="background:#c58aff"></i>Elite</span><span><i style="background:#ffb856"></i>Chefe</span><span><i style="background:#ff4675"></i>Chefão do mundo</span><span><i style="background:#e2c77e"></i>Loja e oficinas</span><span><i style="background:#f4efe6"></i>Outro jogador</span><span><i style="background:#5ef2a0"></i>Seu grupo</span></div>
        <p class="nota">Toque em qualquer lugar do mapa para andar até lá.</p>
      </div>
      <div class="lado">
        ${ideal ? `<button type="button" class="ideal" data-ver-ideal><small>Para o seu nível (${nv})</small><b>${escapar(ZONAS[ideal].nome)}</b><span>${ideal === c.zona ? 'Você já está na região certa.' : `${faixaTxt(ideal)} · ver como chegar`}</span></button>` : ''}
        <div><h3>Saídas daqui</h3><div class="lista-saidas">${saidas.map((pt) => { const Z = ZONAS[pt.para] || {}; return `<button type="button" data-ir-portal="${pt.x},${pt.y}" class="${Z.dungeon ? 'dung' : ''}"><b>${Z.dungeon ? '☠' : '✦'} ${escapar(Z.nome || pt.para)}</b><small>${faixaTxt(pt.para)}${pt.para === dungeonDoDia(Date.now()) ? ' · dungeon do dia' : ''}</small></button>`; }).join('') || '<small>Nenhuma saída marcada.</small>'}</div></div>
        <div class="agenda-chefoes"><h3>Chefões do mundo</h3>${doNivel.map(cartaoChefe).join('')}${resto.length ? `<details><summary>Ver os outros ${resto.length}</summary>${resto.map(cartaoChefe).join('')}<p class="nota">Um de cada nível por vez, por 30 minutos. Os outros nascem 10 minutos depois. O prêmio cheio de cada um vale uma vez a cada 4 horas.</p></details>` : ''}</div>
      </div></div>`;
    document.body.appendChild(div);
    div.onclick = (ev) => { if (ev.target === div) fecharMapa(); };
    div.querySelector('.fechar').onclick = fecharMapa;
    const ficha = (z) => {
      const Z = ZONAS[z]; if (!Z) return;
      div.querySelectorAll('[data-reg]').forEach((b) => b.classList.toggle('escolhida', b.dataset.reg === z));
      const vizinhas = vizinhasDe(z).map((v) => ZONAS[v].nome).join(', '), rota = caminhoAte(c.zona, z), tp = typeof estadoTeleporte === 'function' ? estadoTeleporte(c, z) : null;
      const premio = Z.dungeon && c.personagem ? ((h) => `Prêmio cheio hoje: ${h.restam ? `${h.restam === 1 ? 'resta 1' : 'restam ' + h.restam} de ${h.total}` : 'acabou'}.`)(REGRAS.premiosDeHoje(c.personagem, z, Date.now())) : '';
      const risco = Z.dungeon || !Z.faixa ? '' : nv < Z.faixa[0] - 1 ? '<em class="alto">acima do seu nível</em>' : nv > Z.faixa[1] + 2 ? '<em class="baixo">fraca para você</em>' : '<em class="bom">boa para o seu nível</em>';
      div.querySelector('.ficha-reg').innerHTML = `<div class="ficha-txt"><p><b>${Z.dungeon ? '☠ ' : ''}${escapar(Z.nome)}</b> <span>${Z.dungeon ? 'Dungeon · ' : ''}${faixaTxt(z)}</span> ${risco}${z === dungeonDoDia(Date.now()) ? ' <em>✦ dungeon do dia</em>' : ''}</p>
        <p>${escapar((typeof HISTORIA !== 'undefined' && HISTORIA.REGIOES[z]) || '')} ${premio}${REINO_COR.parte(z) == null ? '' : ` ${z === REINO_COR.regiao() ? 'Região desta semana' : 'Recupera a cor'}: ${REINO_COR.pct(REINO_COR.parte(z))}%. <button type="button" class="ver-reino">Ver a meta do reino</button>`}</p>
        ${z === c.zona ? `<p><em>Você está aqui.</em>${vizinhas ? ` Liga com ${escapar(vizinhas)}.` : ''}</p>` : rota ? `<p class="rota"><span>A pé:</span> ${rota.map((r, i) => `<i class="${i ? '' : 'aqui'}">${escapar(NOME_MUNDO[r] || ZONAS[r].nome)}</i>`).join(' › ')}</p>` : ''}</div>
        ${z === c.zona ? '' : `<div class="ficha-botoes">${rota && c.portais?.some((o) => o.para === rota[1]) ? `<button type="button" data-ir-rota>Andar até a saída para ${escapar(NOME_MUNDO[rota[1]] || ZONAS[rota[1]].nome)}</button>` : ''}${tp ? (tp.pode ? `<button type="button" class="destaque" data-tp-mapa>Teleportar · ${tp.custo} moedas</button>` : `<small>Teleporte: ${escapar(tp.motivo)}</small>`) : ''}</div>`}`;
      const passo = rota && c.portais?.find((o) => o.para === rota[1]);
      div.querySelector('[data-ir-rota]')?.addEventListener('click', () => { fecharMapa(); c.alvoCombate = null; c.alvoInteracao = null; c.irPara({ x: passo.x, y: passo.y }); });
      div.querySelector('[data-tp-mapa]')?.addEventListener('click', async (ev) => { ev.target.disabled = true; ev.target.textContent = 'Viajando...'; const erro = await viajarPara(c, z); if (erro) { aviso(erro); ficha(z); } });
      const vr = div.querySelector('.ver-reino'); if (vr) vr.onclick = () => { fecharMapa(); REINO_COR.abrir(c); };
    };
    // no celular a ficha fica presa embaixo: rola até a região escolhida aparecer acima dela
    const mostrarReg = (z) => { const j = div.querySelector('.janela'), b = div.querySelector(`[data-reg="${z}"]`), f = div.querySelector('.ficha-reg'); if (!b) return; const rb = b.getBoundingClientRect(), rj = j.getBoundingClientRect(), teto = rj.top + 60, chao = Math.min(rj.bottom, f.getBoundingClientRect().top) - 12; if (rb.bottom > chao || rb.top < teto) j.scrollTop += (rb.top + rb.bottom) / 2 - (teto + chao) / 2; };
    const aba = (nome, zona = c.zona) => {
      const mundo = nome === 'mundo';
      div.querySelector('.janela').classList.toggle('ver-mundo', mundo);
      div.querySelector('.mundo-inteiro').hidden = !mundo;
      div.querySelectorAll('[data-aba]').forEach((b) => b.classList.toggle('ativa', b.dataset.aba === nome));
      if (mundo) { ficha(zona); const r = div.querySelector('.rolagem'); r.scrollLeft = (MAPA_MUNDO[zona]?.[0] || 50) / 100 * r.scrollWidth - r.clientWidth / 2; mostrarReg(zona); }
    };
    div.querySelectorAll('[data-aba]').forEach((b) => { b.onclick = () => aba(b.dataset.aba); });
    div.querySelector('[data-ver-ideal]')?.addEventListener('click', () => aba('mundo', ideal));
    div.querySelectorAll('[data-reg]').forEach((b) => { b.onclick = () => { ficha(b.dataset.reg); mostrarReg(b.dataset.reg); }; });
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
      for (const p of c.portais || []) {
        const [px, py] = centro(p.x, p.y);
        ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#120c06'; ctx.fillRect(-5.5, -5.5, 11, 11);
        ctx.fillStyle = ZONAS[p.para]?.dungeon ? '#d69cff' : '#ffe7a0'; ctx.fillRect(-4, -4, 8, 8);
        ctx.restore();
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
      const eu = div.querySelector('.eu-aqui'), [ex, ey] = centro(c.pos.x, c.pos.y);
      eu.style.left = ex / cv.width * 100 + '%'; eu.style.top = ey / cv.height * 100 + '%';
    };
    desenhar();
    clearInterval(timerMapa);
    timerMapa = setInterval(() => { if (!$('mapa-grande')) { clearInterval(timerMapa); return; } desenhar(); }, 400);
    $('btn-mapa').classList.add('ativo');
    if (abaInicial === 'mundo') aba('mundo', ZONAS[zonaInicial] ? zonaInicial : c.zona);
  }
  // ---------- o que dá para fazer aqui: botão com o que está ao lado (tecla E) e dica ao passar o mouse ----------
  const GENTE = { bigorna: ['o Ferreiro', 'armas e aprimorar'], armoreiro: ['o Armoreiro Torin', 'armadura pesada'], escultor: ['o Escultor Gael', 'arcos e cajados'], artesa: ['a Artesã Lira', 'couro, tecido e capas'], joalheiro: ['a Joalheira Vera', 'anéis e amuletos'], vendedor: ['a Mercadora Ilsa', 'poções e venda'] };
  const nomeRegiao = (pt) => { const Z = ZONAS[pt.para] || {}; return pt.fimDungeon ? 'Sair da dungeon' : (Z.dungeon ? 'Entrar em ' : 'Ir para ') + (Z.nome || pt.para); };
  const nivelRegiao = (pt) => { const Z = ZONAS[pt.para] || {}; return Z.dungeon ? (Z.faixaMin ? `Nv ${FAIXAS_DUNGEON[Z.faixaMin].min}+` : 'escolha o nível') : Z.faixa ? `Nv ${Z.faixa[0]} a ${Z.faixa[1]}` : ''; };
  function descrever(o) {
    if (o.monstro) { const i = REGRAS.MONSTROS[o.monstro.tipo], d = (i.nivel || 1) - (personagem?.nivel || 1); return { verbo: 'Lutar com ' + i.nome, extra: `Nv ${i.nivel}`, risco: d > 4 ? 'alto' : d < -5 ? 'baixo' : 'bom' }; }
    if (o.portal) return { verbo: nomeRegiao(o.portal), extra: nivelRegiao(o.portal) };
    if (o.tipo === 'teleporte') return { verbo: 'Usar o teleporte', extra: 'ir para outra cidade' };
    if (o.tipo === 'veio') return o.veio?.cheio === false ? null : { verbo: 'Minerar', extra: REGRAS.MATERIAIS[o.veio?.tipo]?.nome || '' };
    if (o.tipo === 'bau') return { verbo: 'Abrir o baú', extra: '' };
    const g = GENTE[o.tipo]; return g ? { verbo: 'Falar com ' + g[0], extra: g[1] } : null;
  }
  let acaoPerto = null;
  function procurarPerto(c) {
    const lista = [], por = (o, x, y, peso, ate) => { const d = hexDist(c.pos, { x, y }); if (d >= 1 && d <= ate) lista.push({ ...o, x, y, nota: d + peso }); };
    for (const b of c.baus || []) if (!b.aberto && b.livre !== false) por({ tipo: 'bau', bau: b }, b.x, b.y, -1, 3);
    for (const t of [...Object.keys(GENTE), 'teleporte']) if (c[t]) por({ tipo: t }, c[t].x, c[t].y, 0, 2);
    for (const pt of c.portais || []) por({ portal: pt }, pt.x, pt.y, 0.5, 2);
    for (const v of c.veios || []) if (v.cheio) por({ tipo: 'veio', veio: v }, v.x, v.y, 0.6, 1);
    return lista.sort((a, b) => a.nota - b.nota)[0] || null;
  }
  function atualizarAcao() {
    const c = cena(), bt = $('hud-acao'); if (!bt) return;
    const livre = c && c.pos && c.monstros && !c.emCombate && !c.iniciandoCombate && !c.atravessando && !c.andando && !c.minerando && !c.abrindoBau && !document.querySelector('.painel-lateral, #mapa-grande');
    const o = livre ? procurarPerto(c) : null, d = o && descrever(o);
    acaoPerto = d ? o : null;
    bt.hidden = !d; $('botoes').classList.toggle('com-acao', !!d);
    if (!d) return;
    const html = `<kbd>E</kbd><span><b>${escapar(d.verbo)}</b>${d.extra ? `<small>${escapar(d.extra)}</small>` : ''}</span>`;
    if (bt.dataset.html !== html) { bt.dataset.html = html; bt.innerHTML = html; }
  }
  function agir() {
    const c = cena(); atualizarAcao();
    const o = acaoPerto; if (!c || !o) return;
    c.alvoCombate = null; c.marcarAlvo?.(null);
    if (o.portal) c.irPara({ x: o.portal.x, y: o.portal.y });
    else c.interagir({ tipo: o.tipo, x: o.x, y: o.y, veio: o.veio, bau: o.bau });
    $('hud-acao').hidden = true;
  }
  // só no mouse: diz o que o clique vai fazer antes de clicar
  let dicaEm = 0;
  function dicaDoMouse(c, ptr) {
    const agora = performance.now(); if (agora - dicaEm < 70) return; dicaEm = agora;
    let el = $('dica-mundo');
    const some = () => { if (el) el.hidden = true; if (c.game.canvas) c.game.canvas.style.cursor = ''; };
    if (!ptr || ptr.wasTouch || ptr.isDown || c.emCombate || c.iniciandoCombate) { some(); return; }
    const casa = telaParaIso(ptr.worldX, ptr.worldY), outro = c.outroEm(casa.x, casa.y), m = !outro && (c.monstroNoPonto(ptr.worldX, ptr.worldY) || c.monstroEm(casa.x, casa.y));
    let d = null;
    if (outro) d = { verbo: 'Ver ' + (outro.dados?.nome || 'jogador'), extra: outro.dados?.nivel ? 'Nv ' + outro.dados.nivel : '' };
    else if (m) d = descrever({ monstro: m });
    else {
      const o = c.objetoNoPonto(ptr.worldX, ptr.worldY) || c.objetoEm(casa.x, casa.y), pt = !o && (c.portais || []).find((q) => q.x === casa.x && q.y === casa.y);
      d = o ? descrever(o) : pt ? descrever({ portal: pt }) : null;
    }
    if (!d) { some(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'dica-mundo'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
    const html = `<b>${escapar(d.verbo)}</b>${d.extra ? `<small class="${d.risco || ''}">${escapar(d.extra)}</small>` : ''}`;
    if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; }
    const ev = ptr.event, x = ev?.clientX || 0, y = ev?.clientY || 0;
    el.hidden = false; c.game.canvas.style.cursor = 'pointer';
    const w = el.offsetWidth, l = Math.min(innerWidth - w - 8, x + 16);
    el.style.transform = `translate(${Math.round(l)}px, ${Math.round(Math.max(6, y - 34))}px)`;
  }
  function esconderDica() { const el = $('dica-mundo'); if (el) el.hidden = true; }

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

  return { ligar, abrirChat: () => abrirChat(), aviso, chat, sistema, rankingDano, registrarCombateLoot, alternarMapa, fecharMapa, regiaoIdeal, faixaTxt, agir, dicaDoMouse, esconderDica };
})();
