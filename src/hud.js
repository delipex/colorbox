// Interface do mundo (HTML por cima do jogo): retrato com vida e XP, minimapa, barra das 6 habilidades,
// chat, menu e avisos. Pensada primeiro para o celular; no computador ganha mais espaço.

const HUD = (() => {
  const $ = (id) => document.getElementById(id);
  const COR_HAB = { neutra: '#8a857c', rubro: '#d9573f', anil: '#7da6d8', aureo: '#e2c77e', violeta: '#a88ad0' };
  const COR_MINI = { 0: '#5d6a55', 1: '#8a8a8f', 2: '#2f4a33', 3: '#3b5c86', 4: '#c9a04a', 5: '#d8c070', 6: '#f2c14e' };
  let jogo = null, personagem = null, timerAviso = null, timerMini = null, ultimoChat = 0;

  const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cena = () => jogo && jogo.scene.getScene('mundo');

  function ligar(game) {
    jogo = game;
    game.events.on('hud:personagem', atualizarPersonagem);
    game.events.on('hud:online', (n) => { $('hud-online').textContent = `${n} online`; });
    game.events.on('hud:pos', (p) => { $('hud-coord').textContent = `${p.x}, ${p.y}`; });
    game.events.on('hud:aviso', aviso);
    game.events.on('hud:zona', (nome) => { $('hud-zona').textContent = nome; aviso(nome, 1800); });
    $('btn-habilidades').onclick = () => { const c = cena(); if (c) { alternarPainelPersonagem(c); setTimeout(() => document.querySelector('#painel-personagem .kit')?.scrollIntoView({ block: 'start' }), 50); } };
    $('hud-pontos').onclick = () => { const c = cena(); if (c) alternarPainelPersonagem(c); };
    $('btn-chat').onclick = () => { $('hud-chat').classList.toggle('aberto'); if ($('hud-chat').classList.contains('aberto')) $('hud-chat-texto').focus(); };
    $('hud-form-chat').onsubmit = (ev) => { ev.preventDefault(); enviarChat(); };
    clearInterval(timerMini);
    timerMini = setInterval(desenharMinimapa, 400);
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
    $('hud-rosto').style.backgroundImage = p.aparencia ? `url(${VISUAL.imagemURL(p.classe, cor, p.aparencia, 0)})` : `url(arte/boneco3d/${p.classe}-${cor}-S.png)`;
    const subs = REGRAS.subclassesDe(p.classe, p.nivel);
    $('hud-classe').textContent = subs.length ? subs[subs.length - 1].nome : REGRAS.CLASSES[p.classe].nome;
    $('hud-vida').style.width = '100%';
    $('hud-vida-txt').textContent = `${a.vidaMax} / ${a.vidaMax}`;
    const prox = REGRAS.xpParaSubir(p.nivel);
    const max = p.nivel >= REGRAS.NIVEL_MAX;
    $('hud-xp').style.width = (max ? 100 : Math.min(100, 100 * p.xp / prox)) + '%';
    $('hud-xp-txt').textContent = max ? 'nível máximo' : `${p.xp} / ${prox} XP`;
    const pontos = $('hud-pontos');
    pontos.hidden = !p.pontos_livres;
    pontos.textContent = `+${p.pontos_livres}`;
    // barra das 6 habilidades ativas
    $('hud-slots').innerHTML = REGRAS.ativasDe(p).map((id, i) => {
      const h = REGRAS.HABILIDADES[id];
      return `<button class="slot" style="--c:${COR_HAB[h.cor] || COR_HAB.neutra}" data-dica="${escapar(h.nome)} · ${h.custo} energia · ${escapar(h.desc)}">
        <img src="arte/habilidades/${h.icone}.png" alt="${escapar(h.nome)}"><kbd>${i + 1}</kbd></button>`;
    }).join('') + '<button class="slot editar" title="Escolher habilidades" aria-label="Escolher habilidades">+</button>';
    document.querySelectorAll('#hud-slots .slot:not(.editar)').forEach((b) => b.onclick = () => aviso(b.dataset.dica, 5000));
    document.querySelector('#hud-slots .editar').onclick = () => $('btn-habilidades').click();
  }

  function aviso(txt, ms) {
    const el = $('hud-aviso');
    if (!el || !txt) return;
    el.textContent = txt;
    el.classList.add('visivel');
    clearTimeout(timerAviso);
    timerAviso = setTimeout(() => el.classList.remove('visivel'), ms || Math.max(2200, txt.length * 60));
  }

  // minimapa: chão, obstáculos, você (dourado), outros jogadores (branco) e monstros (vermelho)
  function desenharMinimapa() {
    const c = cena(), cv = $('hud-minimapa');
    if (!c || !c.mapa || !cv || !c.pos) return;
    const ctx = cv.getContext('2d'), N = c.mapa.length, R = 16; // mostra 33 x 33 casas em volta
    const t = cv.width / (2 * R + 1);
    ctx.fillStyle = '#16141a'; ctx.fillRect(0, 0, cv.width, cv.height);
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const x = c.pos.x + dx, y = c.pos.y + dy;
      if (x < 0 || y < 0 || x >= N || y >= N) continue;
      ctx.fillStyle = COR_MINI[c.mapa[y][x]] || COR_MINI[0];
      ctx.fillRect((dx + R + ((y & 1) - (c.pos.y & 1)) * 0.5) * t, (dy + R) * t, Math.ceil(t), Math.ceil(t));
    }
    const ponto = (x, y, cor, r) => {
      const dx = x - c.pos.x, dy = y - c.pos.y;
      if (Math.abs(dx) > R || Math.abs(dy) > R) return;
      ctx.fillStyle = cor; ctx.beginPath(); ctx.arc((dx + R + 0.5 + ((y & 1) - (c.pos.y & 1)) * 0.5) * t, (dy + R + 0.5) * t, r, 0, Math.PI * 2); ctx.fill();
    };
    const lista = c.monstros ? (Array.isArray(c.monstros) ? c.monstros : [...c.monstros.values()]) : [];
    for (const m of lista) if (m.vivo && m.pos) ponto(m.pos.x, m.pos.y, '#e0503c', 2.2);
    if (c.outros) for (const o of c.outros.values()) ponto(o.pos.x, o.pos.y, '#f4efe6', 2.4);
    ponto(c.pos.x, c.pos.y, '#f2c14e', 3.4);
  }

  // chat: mensagens na hora, sem histórico guardado
  function chat(msg) {
    const box = $('hud-mensagens');
    if (!box) return;
    const linha = document.createElement('div');
    linha.className = 'msg' + (msg.meu ? ' minha' : '');
    linha.innerHTML = `<b>${escapar(msg.nome)}</b> ${escapar(msg.texto)}`;
    box.appendChild(linha);
    while (box.children.length > 40) box.firstChild.remove();
    box.scrollTop = box.scrollHeight;
    $('hud-chat').classList.add('novo');
    setTimeout(() => $('hud-chat').classList.remove('novo'), 1500);
  }
  function enviarChat() {
    const campo = $('hud-chat-texto');
    const texto = campo.value.trim().slice(0, 120);
    if (!texto) { campo.blur(); return; }
    if (Date.now() - ultimoChat < 1500) { aviso('Calma: espere um instante para mandar outra mensagem.'); return; }
    ultimoChat = Date.now();
    campo.value = '';
    const c = cena();
    c?.rede?.enviarChat(texto);
    chat({ nome: personagem ? personagem.nome : 'Você', texto, meu: true });
  }

  return { ligar, aviso, chat };
})();
