/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE — Torre do Prisma: painel, ranking da semana, desenho dos andares e a passagem de um andar para o outro.
// As regras (monstros, bênçãos, prêmios) ficam em REGRAS; quem confere cada luta é o servidor.
const TORRE_PRISMA = (() => {
  const T = REGRAS.TORRE, COR = { rubro: '#e0503c', aureo: '#f2dc96', anil: '#7da6d8', violeta: '#be96e6', cinza: '#b8b2a6' };
  const gotas = (n) => `<span class="gota-txt">${n} <i class="gota"></i><span class="so-leitor">gotas de cor</span></span>`;
  const falta = () => { const h = Math.ceil((REGRAS.fimDaSemanaTorre() - Date.now()) / 36e5); return h >= 48 ? `em ${Math.floor(h / 24)} dias` : h > 1 ? `em ${h} horas` : 'em menos de 1 hora'; };
  const listaBencaos = (b) => Object.entries(b || {}).map(([k, n]) => `<span style="--c:${COR[REGRAS.BENCAOS[k].cor]}">${REGRAS.BENCAOS[k].nome}${n > 1 ? ' x' + n : ''}</span>`).join('');
  const barraVida = (v) => `<div class="torre-vida"><i style="width:${Math.max(2, Math.round(v * 100))}%"></i><b>Vida ${Math.max(1, Math.round(v * 100))}%</b></div>`;
  const botoesBencao = (semana, andar, b) => `<div class="torre-bencaos">${REGRAS.bencaosDoAndar(semana, andar, b).map((k) => { const x = REGRAS.BENCAOS[k]; return `<button type="button" data-bencao="${k}" style="--c:${COR[x.cor] || '#9fd8a8'}"><b>${x.nome}</b><small>${x.desc}</small></button>`; }).join('')}</div>`;

  // ---------- Painel ----------
  function abrir(cena, msg = '', aba = 'subir') {
    document.querySelectorAll('.painel-lateral').forEach((p) => p.remove());
    if (cena.emCombate) return;
    const painel = document.createElement('div');
    painel.id = 'painel-torre'; painel.className = 'painel-lateral';
    document.body.appendChild(painel);
    let ocupado = false;
    const pedir = async (f) => { if (ocupado) return; ocupado = true; painel.querySelectorAll('button:not(.fechar)').forEach((b) => { b.disabled = true; }); try { await f(); } finally { ocupado = false; if (painel.isConnected) desenhar(); } };
    const desenhar = () => {
      const p = cena.personagem, t = REGRAS.torreDe(p), s = t.subida && !t.subida.lutando ? t.subida : null, andar = s?.andar || 1, ini = Math.floor((andar - 1) / 5) * 5 + 1;
      const livre = (p.nivel || 1) >= T.NIVEL, temManto = !!p.estado_servidor?.cosmeticos?.tem?.includes('capa_torre');
      const andares = [4, 3, 2, 1, 0].map((i) => {
        const n = ini + i, A = REGRAS.andarDaTorre(t.semana, n, Math.max(T.NIVEL, p.nivel || 1)), premio = i === 4 && (n / T.MARCO) > (t.marco || 0);
        return `<li class="${n < andar ? 'feito' : n === andar ? 'agora' : ''}" style="--c:${COR[A.cor]}"><b>${n}</b><span class="torre-bichos">${A.tipos.map((m) => `<img src="arte/monstros/${arteMonstro(m)}.png?v=b31" alt="">`).join('')}</span><small>${[...new Set(A.tipos)].map((m) => REGRAS.MONSTROS[m].nome).join(', ')}${A.guardiao ? '<em>Guardião</em>' : ''}</small>${n < andar ? '<i>✓</i>' : premio ? gotas('+' + T.GOTAS) : ''}</li>`;
      }).join('');
      const corpo = !livre ? `<p class="nota">A torre abre no nível ${T.NIVEL}.</p>` : `
        ${s ? `${barraVida(s.vida)}${Object.keys(s.bencaos).length ? `<div class="torre-tem">${listaBencaos(s.bencaos)}</div>` : ''}` : ''}
        ${s?.escolher ? `<p class="torre-pede">Escolha uma bênção para subir ao andar ${andar}</p>${botoesBencao(t.semana, andar - 1, s.bencaos)}` : `<button type="button" class="btn-uso torre-subir" data-subir>${s ? `Enfrentar o andar ${andar}` : 'Começar a subida'}</button>`}
        ${s ? '<button type="button" class="torre-largar" data-largar>Encerrar esta subida</button>' : ''}`;
      painel.innerHTML = `
        <div class="cabeca"><div><h2>Torre do Prisma</h2><small>Recomeça toda segunda, ${falta()}</small></div><button class="fechar" aria-label="Fechar">×</button></div>
        <div class="abas-historia abas-correio"><button data-aba="subir" class="${aba === 'subir' ? 'ativa' : ''}">Subir</button><button data-aba="ranking" class="${aba === 'ranking' ? 'ativa' : ''}">Ranking da semana</button></div>
        ${msg ? `<p class="msg-painel">${msg}</p>` : ''}
        ${aba === 'ranking' ? '<div class="lista-rank" data-rank></div>' : `
        <div class="torre-placar"><span><small>Esta semana</small><b>${t.recorde ? 'Andar ' + t.recorde : 'Ainda não subiu'}</b></span><span><small>Seu melhor</small><b>${t.melhor ? 'Andar ' + t.melhor : '-'}</b></span></div>
        <ol class="torre-andares">${andares}</ol>
        ${corpo}
        <div class="torre-premios"><img src="arte/cosmeticos/capa_torre.png?v=b1" alt=""><div><b>${temManto ? 'Manto do Prisma: já é seu ✓' : `Andar ${T.MANTO}: Manto do Prisma`}</b><small>A cada ${T.MARCO} andares novos na semana: ${gotas(T.GOTAS)}. Os três primeiros do ranking ganham ${T.PODIO.slice(0, 2).map(gotas).join(', ')} e ${gotas(T.PODIO[2])}.</small></div></div>
        <ul class="torre-regras"><li>A vida não volta entre os andares, e não há poção.</li><li>Cura e escudo valem metade lá dentro.</li><li>Da rodada ${T.FURIA_EM} em diante, os golpes dos monstros crescem.</li><li>Perder, fugir ou fechar o jogo no meio da luta encerra a subida. O recorde fica.</li></ul>`}`;
      painel.querySelector('.fechar').onclick = () => painel.remove();
      painel.querySelectorAll('[data-aba]').forEach((b) => b.onclick = () => { aba = b.dataset.aba; msg = ''; desenhar(); });
      const rank = painel.querySelector('[data-rank]'); if (rank) mostrarRanking(cena, rank);
      const ir = (escolha) => pedir(async () => { msg = await subir(cena, escolha) || ''; });
      const bs = painel.querySelector('[data-subir]'); if (bs) bs.onclick = () => ir(null);
      painel.querySelectorAll('[data-bencao]').forEach((b) => b.onclick = () => ir(b.dataset.bencao));
      const bl = painel.querySelector('[data-largar]');
      if (bl) bl.onclick = () => { if (!bl.dataset.certeza) { bl.dataset.certeza = 1; bl.textContent = 'Toque de novo para encerrar'; return; } pedir(async () => { const r = await SERVIDOR.acao(cena, 'torre', { op: 'largar' }); msg = r.erro || 'Subida encerrada. O recorde da semana continua valendo.'; }); };
    };
    desenhar();
    receberPremio(cena).then((txt) => { if (txt && painel.isConnected) { msg = txt; desenhar(); } });
  }

  // ---------- Ranking da semana (1 leitura com cache de 30s, sem passar pela função do servidor) ----------
  let cache = null;
  async function mostrarRanking(cena, alvo) {
    const semana = REGRAS.semanaDaTorre(), sb = cena.rede?.sb, eu = cena.personagem;
    const pintar = (l, antes, aviso) => {
      if (!alvo.isConnected) return;
      const linha = (r, i) => { const p = r.personagens || {}, cor = REGRAS.matizesUsadas(p)[0]?.[0]; return `<div class="rank-linha ${p.nome === eu.nome ? 'eu' : ''}"><span class="rank-pos">${i + 1}º</span><i class="rank-cor" style="background:${COR[cor] || '#8a857c'}"></i><div class="rank-info"><b>${String(p.nome || '?').replace(/</g, '&lt;')}</b><small>${REGRAS.CLASSES[p.classe]?.nome || ''} · Nv ${r.nivel || p.nivel || 1}</small></div><span class="rank-val">Andar ${r.andar}</span></div>`; };
      alvo.innerHTML = aviso ? `<p class="nota">${aviso}</p>` : `${l.length ? l.map(linha).join('') : '<p class="nota">Ninguém subiu ainda nesta semana.</p>'}
        ${antes?.length ? `<p class="torre-pede">Pódio da semana passada</p>${antes.map(linha).join('')}` : ''}
        <p class="nota">Empate: quem chegou primeiro fica na frente.</p>`;
    };
    if (!sb) { const t = REGRAS.torreDe(eu); return pintar(t.recorde ? [{ andar: t.recorde, nivel: eu.nivel, personagens: eu }] : []); }
    if (cache && cache.semana === semana && Date.now() - cache.em < 30000) return pintar(cache.l, cache.antes);
    alvo.innerHTML = '<p class="nota">Consultando a torre...</p>';
    const ler = (s, n) => sb.from('torre').select('andar, nivel, personagens(nome, classe, nivel, matizes)').eq('semana', s).order('andar', { ascending: false }).order('em').limit(n);
    try {
      const [a, b] = await Promise.all([ler(semana, 20), ler(semana - 1, 3)]);
      if (a.error) throw a.error;
      cache = { semana, em: Date.now(), l: a.data || [], antes: b.data || [] };
      pintar(cache.l, cache.antes);
    } catch (_) { pintar([], null, 'Não foi possível carregar o ranking agora.'); }
  }

  // Pódio da semana passada: uma pergunta por semana, só para quem já subiu alguma vez
  async function receberPremio(cena) {
    const v = cena.personagem?.estado_servidor?.torre;
    if (!v || (v.paga || 0) >= REGRAS.semanaDaTorre() - 1 || cena._premioTorre) return '';
    cena._premioTorre = true;
    try {
      const r = await SERVIDOR.acao(cena, 'torre', { op: 'premio' });
      if (!r.resposta?.lugar) return '';
      const txt = `Você ficou em ${r.resposta.lugar}º lugar na Torre do Prisma na semana passada: +${r.resposta.gotas} gotas de cor!`;
      HUD.sistema('🏆 ' + txt);
      return txt;
    } finally { cena._premioTorre = false; }
  }

  // ---------- Subir: a luta abre por cima do mapa, que fica parado e escondido ----------
  async function subir(cena, escolha) {
    if (cena.emCombate || cena.iniciandoCombate || cena.atravessando || document.getElementById('px-troca')) return 'Termine o que está fazendo antes de subir.';
    cena.iniciandoCombate = true;
    let r;
    try { r = await SERVIDOR.acao(cena, 'torre', { op: 'subir', escolha }); } finally { cena.iniciandoCombate = false; }
    if (r.erro) return r.erro;
    if (!cena.sys?.isActive() || cena.atravessando) return '';
    cena.fila = []; cena.proximoAlvo = null; cena.alvoCombate = null; cena.alvoInteracao = null; cena.andando = false; cena.teclas?.clear();
    cena.tweens.killTweensOf(cena.jogador);
    const pj = isoParaTela(cena.pos.x, cena.pos.y);
    cena.jogador.setPosition(pj.x, pj.y + 6); VISUAL.parar(cena.jogador);
    cena.marcasCaminho?.clear(true, true);
    cena.emCombate = true;
    for (const id of ['convite-combate', 'convite-dungeon', 'modal-prologo', 'modal-natal', 'ui-combate']) document.getElementById(id)?.remove();
    document.querySelectorAll('.painel-lateral, .modal-detalhe-item:not(.outro-lugar)').forEach((p) => p.remove());
    cena.scene.sleep('hud');
    HUD.fecharMapa();
    cena.scene.pause(); cena.scene.setVisible(false);
    lutar(cena, r.resposta);
    return '';
  }
  function lutar(cena, r) {
    cena.sementeLuta = r.semente;
    const A = REGRAS.andarDaTorre(r.torre.semana, r.torre.andar, r.torre.nivel);
    cena.scene.launch('combate', { torre: r.torre, cor: A.cor, semente: r.semente, personagem: cena.personagem, tipo: A.tipos[0], tipos: A.tipos, zona: cena.zona, partyTam: 1, rede: cena.rede, mundo: cena, aoTerminar: (res) => terminar(cena, res) });
  }

  // Fim da luta na tela: venceu, escolhe a bênção e já sobe; ou para e continua depois, na mesma semana
  function fimDeLuta(cb, vitoria, gravacao) {
    const p = cb.dados.mundo.personagem, andar = cb.dados.torre.andar, r = gravacao?.resposta, x = r?.torre || {}, t = REGRAS.torreDe(p), s = t.subida;
    const el = document.createElement('div');
    el.className = 'fim-combate fim-torre';
    if (vitoria && s?.escolher) {
      const ganhos = [r.xp ? `+${r.xp} XP` : '', x.gotas ? `+${gotas(x.gotas)}` : '', x.recorde ? 'recorde da semana' : '', r.pinceladas ? `+${r.pinceladas} pinceladas` : ''].filter(Boolean).join(' · ');
      el.innerHTML = `<h2>Andar ${andar} vencido</h2><p>${ganhos}</p>${x.manto ? '<p class="torre-manto"><img src="arte/cosmeticos/capa_torre.png?v=b1" alt=""><b>Manto do Prisma é seu! Vista pela Bolsa.</b></p>' : ''}
        ${barraVida(s.vida)}${Object.keys(s.bencaos).length ? `<div class="torre-tem">${listaBencaos(s.bencaos)}</div>` : ''}
        <p class="torre-pede">Escolha uma bênção e suba ao andar ${s.andar}</p>${botoesBencao(t.semana, andar, s.bencaos)}
        <button type="button" class="torre-largar" data-parar>Parar e continuar depois</button>`;
    } else {
      el.innerHTML = vitoria ? (x.virou ? `<h2>Andar ${andar} vencido</h2><p>A semana virou: a torre mudou e a subida recomeça do andar 1.</p>` : `<h2>Andar não registrado</h2><p>${gravacao?.erro ? 'A conexão falhou no fim da luta. Toque em Continuar para tentar registrar de novo.' : 'O servidor não confirmou esta vitória, então a subida terminou aqui.'}</p>`) + '<button type="button" data-parar>Continuar</button>'
        : `<h2>Fim da subida</h2><p>Você caiu no andar ${andar}.<br>${t.recorde ? `Seu recorde da semana: andar ${t.recorde}.` : 'Vença o andar 1 para entrar no ranking.'}</p><button type="button" data-parar>Continuar</button>`;
    }
    cb.ui.appendChild(el);
    const sair = (b, seguir) => { el.querySelectorAll('button').forEach((q) => { q.disabled = true; }); b.classList.add('escolhida'); cb.dados.aoTerminar({ fim: cb.estado.fim, gravacao, seguir, jogadas: cb.jogadas }); };
    el.querySelectorAll('[data-bencao]').forEach((b) => b.onclick = () => sair(b, b.dataset.bencao));
    const bp = el.querySelector('[data-parar]'); bp.onclick = () => sair(bp, null);
  }

  async function terminar(cena, res) {
    if (!cena.emCombate) return;
    let msg = '';
    if (res.seguir) {
      const r = await SERVIDOR.acao(cena, 'torre', { op: 'subir', escolha: res.seguir });
      if (r.resposta) { cena.scene.stop('combate'); return lutar(cena, r.resposta); }
      msg = r.erro; // não deu para subir agora: volta ao mapa, com a subida guardada
    }
    cena.emCombate = false; cena.iniciandoCombate = false; cena.andando = false; cena.teclas?.clear();
    cena.time.now = Math.max(cena.time.now, cena.scene.get('combate')?.time?.now || 0); // o relógio do mapa parou durante a luta
    cena.scene.stop('combate');
    cena.scene.setVisible(true); cena.scene.resume(); cena.scene.wake('hud');
    cena.sincronizarOutrosPosCombate?.();
    cena.prenderCamera(); cena.aplicarImunidadeAggro(6000);
    if (res.fim !== 'vitoria' || res.gravacao?.erro) { const r = await SERVIDOR.finalizarLuta(cena, res.jogadas, 3); if (r?.erro) msg = 'Não consegui registrar esta luta: ' + r.erro; }
    if (!cena.sys || cena.sys.settings.status >= Phaser.Scenes.SHUTDOWN) return;
    cena.salvarProgresso(); cena.meuNome?.setText(`${cena.personagem.nome} · Nv ${cena.personagem.nivel}`); cena.atualizarHud();
    abrir(cena, msg);
  }

  // ---------- Desenho do andar: céu, corpo da torre e plataforma, em pixels de 2 ----------
  const TOM = {
    rubro: { piso: 'brasa', ceu: ['#16060f', '#3a0f1c', '#7a2422', '#c25a2c'], pedra: ['#8a4a3a', '#5c2c2a', '#35171d'], luz: '#ff9a52', pecas: ['rocha_brasa', 'veio_rubro'] },
    aureo: { piso: 'sol', ceu: ['#1c1220', '#4a2c30', '#96602e', '#e8b04a'], pedra: ['#b08a52', '#7c5a38', '#483222'], luz: '#ffe08a', pecas: ['pedra_sol', 'veio_ambar'] },
    anil: { piso: 'mar', ceu: ['#060d1e', '#10284a', '#23558a', '#6cb0d8'], pedra: ['#5c7a94', '#3a5470', '#1e2f48'], luz: '#a8e4ff', pecas: ['pedra_gelo', 'veio_sal'] },
    violeta: { piso: 'vesp', ceu: ['#0d0718', '#281442', '#54307a', '#a86ec8'], pedra: ['#75608e', '#4a3a66', '#291f40'], luz: '#d8a4ff', pecas: ['pedra_ametista', 'veio_ametista'] },
    cinza: { piso: 'cripta', ceu: ['#0b0b10', '#20222c', '#43485a', '#8d93a6'], pedra: ['#74727c', '#4c4a56', '#2a2932'], luz: '#e4e6f4', pecas: ['pedra_b', 'veio_ferro'] },
  };
  const MARGEM = 64, TOPO = 40, ALTURA = 860; // folga da imagem em volta do tabuleiro
  function carregar(cb) {
    const m = TOM[cb.dados.cor] || TOM.cinza;
    if (!cb.textures.exists('dg_piso_' + m.piso)) cb.load.image('dg_piso_' + m.piso, `arte/dungeon/piso_${m.piso}.png?v=b31`);
    for (const n of m.pecas) if (!cb.textures.exists('c_' + n)) cb.load.image('c_' + n, `arte/cenario/${n}.png?v=b31`);
  }
  const noPalco = (e, x, y) => x >= 0 && y >= 0 && x < e.tamanho && y < e.tamanho && hexDist({ x, y }, { x: 5, y: 5 }) <= 5;
  function ceu(cb, m, chaveT) {
    if (cb.textures.exists(chaveT)) return;
    const W = 900, H = 560, t = cb.textures.createCanvas(chaveT, W, H), g = t.getContext(), rnd = mulberry32(77), grade = g.createLinearGradient(0, H * 0.3, 0, H * 0.66);
    m.ceu.forEach((c, i) => grade.addColorStop(i / (m.ceu.length - 1), c)); g.fillStyle = grade; g.fillRect(0, 0, W, H);
    // brilho atrás da torre
    const halo = g.createRadialGradient(W / 2, H * 0.56, 20, W / 2, H * 0.56, 330); halo.addColorStop(0, m.luz + '55'); halo.addColorStop(1, m.luz + '00'); g.fillStyle = halo; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { const y = rnd() * H * 0.62; g.globalAlpha = (0.25 + rnd() * 0.7) * Math.min(1, 1.6 - y / (H * 0.4)); g.fillStyle = rnd() < 0.3 ? m.luz : '#ffffff'; const q = rnd() < 0.1 ? 2 : 1; g.fillRect(Math.floor(rnd() * W), Math.floor(y), q, q); }
    // mar de nuvens: montes de discos, os de trás mais escuros
    for (let c = 0; c < 4; c++) { const y0 = H * (0.575 + c * 0.032); g.fillStyle = [m.ceu[2], m.ceu[3], m.ceu[3], m.luz][c]; g.globalAlpha = [0.55, 0.4, 0.5, 0.28][c]; for (let i = 0; i < 26; i++) { const x = (i + rnd()) / 26 * W, w = 34 + rnd() * 60, a = 9 + rnd() * 15; for (let d = -Math.floor(a); d < 200; d += d < 0 ? 1 : 200) { const l = Math.floor(d < 0 ? w * Math.sqrt(1 - (d / a) ** 2) : w); g.fillRect(Math.floor(x - l), Math.floor(y0 + d), l * 2, d < 0 ? 1 : H); } } }
    g.globalAlpha = 1; t.refresh();
  }
  function plataforma(cb, m, e, chaveT) {
    if (cb.textures.exists(chaveT)) return;
    const W = e.tamanho * TILE_W + TILE_W / 2 + MARGEM * 2, t = cb.textures.createCanvas(chaveT, W, ALTURA), g = t.getContext();
    const X0 = MARGEM + TILE_W / 2, Y0 = TOPO + TILE_H / 2, centro = (x, y) => ({ x: X0 + (x + (y & 1 ? 0.5 : 0)) * TILE_W, y: Y0 + y * LINHA_H });
    const casas = []; for (let y = 0; y < e.tamanho; y++) for (let x = 0; x < e.tamanho; x++) if (noPalco(e, x, y)) { const q = centro(x, y); casas.push({ x, y, cx: q.x, cy: q.y }); }
    const linhas = (c, f, a = 0) => { for (let dy = -18; dy < 18; dy += 2) { const k = Math.abs(dy + 1), w = Math.round((k <= 9 ? 32 : 32 * (18 - k) / 9) / 2) * 2 - a; if (w > 0) f(c.cx - w, c.cy + dy, w * 2); } };
    const meio = centro(5, 5), baixo = Math.max(...casas.map((c) => c.cy)) + 18, rnd = mulberry32(e.torre.andar * 131 + 7);
    // corpo da torre descendo, com tijolos, janelas acesas e bruma embaixo
    const L = 210, topoT = meio.y + 60;
    for (let x = -L; x < L; x += 2) {
      const f = x / L, curva = Math.sqrt(1 - f * f) * 46;
      g.fillStyle = m.pedra[1]; g.fillRect(meio.x + x, topoT, 2, ALTURA - topoT);
      g.fillStyle = 'rgba(0,0,0,.28)';
      for (let k = 0; k < 24; k++) { const y = topoT + 70 + k * 30 + curva; g.fillRect(meio.x + x, y, 2, 2); if (Math.abs(((Math.asin(f) * 9 + (k & 1) * 0.5) % 1)) < 0.05) g.fillRect(meio.x + x, y - 28, 2, 28); }
    }
    // redonda: clara de um lado, escura nas duas beiradas
    const volta = g.createLinearGradient(meio.x - L, 0, meio.x + L, 0); volta.addColorStop(0, '#000000a8'); volta.addColorStop(0.16, '#00000030'); volta.addColorStop(0.34, m.pedra[0] + 'e0'); volta.addColorStop(0.55, '#00000018'); volta.addColorStop(1, '#000000b8');
    g.globalAlpha = 0.8; g.fillStyle = volta; g.fillRect(meio.x - L, topoT, L * 2, ALTURA - topoT); g.globalAlpha = 1;
    for (let k = 0; k < 3; k++) for (const f of [-0.62, -0.2, 0.24, 0.64]) {
      const x = Math.round((meio.x + f * L) / 2) * 2, y = Math.round((baixo + 50 + k * 128 + Math.sqrt(1 - f * f) * 46 - 40) / 2) * 2, w = Math.round(13 * Math.sqrt(1 - f * f)) * 2;
      g.fillStyle = m.pedra[2]; g.fillRect(x - w / 2 - 4, y - 4, w + 8, 48); g.fillStyle = '#120c14'; g.fillRect(x - w / 2, y, w, 42);
      g.fillStyle = m.luz; g.globalAlpha = 0.85; g.fillRect(x - w / 2 + 2, y + 4, w - 4, 34); g.globalAlpha = 0.35; g.fillStyle = '#ffffff'; g.fillRect(x - 2, y + 8, 4, 26); g.globalAlpha = 1;
      g.fillStyle = m.pedra[2]; g.fillRect(x - w / 2, y + 18, w, 2);
    }
    const bruma = g.createLinearGradient(0, baixo + 60, 0, ALTURA); bruma.addColorStop(0, m.ceu[3] + '00'); bruma.addColorStop(0.75, m.ceu[2] + 'dd'); bruma.addColorStop(1, m.ceu[2]);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = bruma; g.fillRect(0, baixo + 40, W, ALTURA); g.globalCompositeOperation = 'source-over';
    // lateral da plataforma: cada casa desce 34 pontos; a de trás é coberta pela da frente
    for (const c of casas) for (let k = 34; k > 0; k -= 2) { g.fillStyle = k > 26 ? m.pedra[2] : k > 6 ? m.pedra[1] : m.pedra[0]; if (k === 16) g.fillStyle = m.pedra[2]; linhas({ cx: c.cx, cy: c.cy + k }, (x, y, w) => g.fillRect(x, y, w, 2)); }
    // piso: a pedra da dungeon da mesma cor, recortada no formato da plataforma
    const cima = document.createElement('canvas'); cima.width = W; cima.height = ALTURA; const h = cima.getContext('2d');
    for (const c of casas) linhas(c, (x, y, w) => h.fillRect(x, y, w, 2));
    h.globalCompositeOperation = 'source-in';
    const im = cb.textures.get('dg_piso_' + m.piso).getSourceImage(), pat = im?.width > 32 ? h.createPattern(im, 'repeat') : m.pedra[0]; h.fillStyle = pat; h.fillRect(0, 0, W, ALTURA);
    h.globalCompositeOperation = 'source-atop';
    const claro = h.createRadialGradient(meio.x, meio.y, 40, meio.x, meio.y, 380); claro.addColorStop(0, m.luz + '40'); claro.addColorStop(0.55, m.luz + '10'); claro.addColorStop(1, '#00000066'); h.fillStyle = claro; h.fillRect(0, 0, W, ALTURA);
    // anel da beirada e o prisma das quatro cores no centro, deitado no chão
    for (const c of casas) if (hexDist(c, { x: 5, y: 5 }) === 5) { h.fillStyle = 'rgba(0,0,0,.2)'; linhas(c, (x, y, w) => h.fillRect(x, y, w, 2)); }
    const losango = (l, a, f) => { for (let dy = -a; dy < a; dy += 2) { const w = Math.round(l * (1 - Math.abs(dy + 1) / a) / 2) * 2; if (w > 0) f(dy, w); } };
    losango(150, 86, (dy, w) => { h.fillStyle = m.luz; h.globalAlpha = 0.5; h.fillRect(meio.x - w - 4, meio.y + dy, 4, 2); h.fillRect(meio.x + w, meio.y + dy, 4, 2); });
    losango(128, 73, (dy, w) => { h.globalAlpha = 0.24; h.fillStyle = dy < 0 ? '#e0503c' : '#7da6d8'; h.fillRect(meio.x - w, meio.y + dy, w - 1, 2); h.fillStyle = dy < 0 ? '#f2dc96' : '#be96e6'; h.fillRect(meio.x + 1, meio.y + dy, w - 1, 2); });
    h.globalAlpha = 1;
    // rachaduras miúdas, diferentes em cada andar
    for (let i = 0; i < 26; i++) { const c = casas[Math.floor(rnd() * casas.length)]; let x = c.cx + (rnd() - 0.5) * 40, y = c.cy + (rnd() - 0.5) * 18; h.fillStyle = 'rgba(0,0,0,.3)'; for (let k = 0; k < 5; k++) { h.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, 4, 2); x += 4 * (rnd() < 0.5 ? -1 : 1); y += 2; } }
    g.drawImage(cima, 0, 0);
    // fio de luz na beirada de cima
    g.fillStyle = m.luz; g.globalAlpha = 0.55;
    for (const c of casas) { const im2 = c.y & 1; for (const [dx, lado] of [[im2 - 1, -1], [im2, 1]]) if (!noPalco(e, c.x + dx, c.y - 1)) for (let i = 0; i < 16; i++) { const px = lado < 0 ? c.cx - 32 + i * 2 : c.cx + i * 2, py = lado < 0 ? c.cy - 9 - i * 9 / 16 : c.cy - 18 + i * 9 / 16; g.fillRect(px, Math.round(py / 2) * 2, 2, 2); } }
    g.globalAlpha = 1; t.refresh();
  }
  function cenario(cb) {
    const e = cb.estado, cor = cb.dados.cor, m = TOM[cor] || TOM.cinza, kc = 'torre_ceu_' + cor, kp = 'torre_piso_' + cor + '_' + e.torre.andar;
    // só o andar atual fica na memória
    for (const k of cb.textures.getTextureKeys()) if (k.startsWith('torre_piso_') && k !== kp) cb.textures.remove(k);
    ceu(cb, m, kc); plataforma(cb, m, e, kp);
    const o = cb.tela(0, 0), c = cb.tela(5, 5);
    cb.add.image(c.x, c.y - 60, kc).setScale(3).setDepth(-9999);
    cb.add.image(o.x - TILE_W / 2 - MARGEM, o.y - TILE_H / 2 - TOPO, kp).setOrigin(0).setDepth(-9990);
    // cacos de vidro flutuando em volta
    if (!cb.textures.exists('torre_caco')) { const g = cb.make.graphics({ add: false }); g.fillStyle(0xffffff).fillTriangle(6, 0, 0, 10, 6, 22); g.fillStyle(0xcfd4e6).fillTriangle(6, 0, 12, 10, 6, 22); g.generateTexture('torre_caco', 12, 22); g.destroy(); }
    const rnd = mulberry32(e.torre.andar * 17), parado = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    for (let i = 0; i < 12; i++) {
      const a = (i + rnd() * 0.6) / 12 * Math.PI * 2, s = cb.add.image(c.x + Math.cos(a) * (430 + rnd() * 120), c.y + Math.sin(a) * (215 + rnd() * 90), 'torre_caco').setTint([0xe0503c, 0xf2dc96, 0x7da6d8, 0xbe96e6][i % 4]).setScale(0.8 + rnd() * 1.2).setAngle(rnd() * 60 - 30).setAlpha(0.85).setDepth(-9995);
      if (!parado) cb.tweens.add({ targets: s, y: s.y - 10 - rnd() * 14, angle: s.angle + 12, duration: 2200 + rnd() * 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    // obstáculos baixos, na cor do bloco
    for (let y = 0; y < e.tamanho; y++) for (let x = 0; x < e.tamanho; x++) {
      if (!noPalco(e, x, y) || !BLOQUEIA.has(e.casas[y][x])) continue;
      const n = m.pecas[(x * 7 + y * 3) % m.pecas.length], arte = ARTE_CENARIO[n], q = cb.tela(x, y);
      cb.add.ellipse(q.x, q.y + 2, 44, 18, 0x000000, 0.3).setDepth(-8990);
      cb.add.image(q.x, q.y + 6, 'c_' + n).setOrigin(arte.ox, arte.oy).setScale(1.25).setDepth(prof(x, y));
    }
  }

  return { abrir, subir, fimDeLuta, mostrarRanking, carregar, cenario, noPalco, receberPremio };
})();
