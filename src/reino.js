/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// KROMATIKE — O reino recupera a cor: quanto cada região cinza já recuperou, quais casas dela estão pintadas e o painel da semana.
// A conta de cada um e os prêmios ficam em REGRAS; a soma de todos vem do banco (supabase/etapa18.sql).
const REINO_COR = (() => {
  const R = REGRAS.REINO, GUARDADO = 'kromatike_reino', FESTA = 'kromatike_reino_festa';
  const semConta = location.search.includes('offline');
  const COR = { clareira: '#8fc46a', bosque: '#6fae5a', margem: '#7db4d8' };
  const PINTADO = { campo: ['#68834a', '#465f36'], bosque: ['#566f3d', '#38532f'], margem: ['#8c8a5c', '#5f6f45'] };
  const num = (n) => Math.round(Number(n) || 0).toLocaleString('pt-BR'), limpo = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pct = (v) => (v >= 1 ? 100 : Math.floor(v * 100));
  let resumo = null, lidoEm = 0, lendo = null;
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* sem armazenamento */ } };
  const lido = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  if (!semConta) { try { resumo = JSON.parse(lido(GUARDADO) || 'null'); } catch (_) { resumo = null; } }

  // ---------- Conta da semana ----------
  function receber(novo) {
    if (!novo?.semanas) return;
    resumo = novo; lidoEm = Date.now();
    guardar(GUARDADO, JSON.stringify(novo));
  }
  // Modo de teste: ?reino=42 (ou 42,100,30: esta semana, a passada e a anterior), mais o que este personagem pintar
  function testar(p) {
    const s = REGRAS.semanaDoReino(), q = (new URLSearchParams(location.search).get('reino') || '0').split(',').map(Number), semanas = {};
    for (let i = 0; i < 4; i++) semanas[s - i] = { t: Math.round((q[i] || 0) / 100 * R.MINIMO) + (i ? 0 : REGRAS.reinoDe(p).total), p: 1, meta: R.MINIMO };
    return { semana: s, semanas, top: [{ nome: p.nome || 'Teste', classe: p.classe, nivel: p.nivel, pontos: REGRAS.reinoDe(p).total }].filter((l) => l.pontos) };
  }
  // Lê a soma de todos. Com pinceladas ainda guardadas na ficha, manda elas junto. No resto, uma leitura simples a cada 5 minutos, no máximo.
  function atualizar(cena, folga = 300000) {
    const p = cena?.personagem, sb = cena?.rede?.sb;
    if (!sb || !p) return Promise.resolve();
    if (lendo) return lendo;
    const r = p.estado_servidor?.reino, falta = r ? r.total - (r.enviado || 0) + (r.antes ? r.antes.total - (r.antes.enviado || 0) : 0) : 0;
    if (Date.now() - lidoEm < (falta > 0 ? Math.min(folga, 60000) : folga)) return Promise.resolve();
    lidoEm = Date.now();
    lendo = (falta > 0 && !cena.emCombate ? SERVIDOR.acao(cena, 'reino') : sb.rpc('px_reino', { s: REGRAS.semanaDoReino() }).then(({ data }) => receber(data))).catch(() => {}).finally(() => { lendo = null; });
    return lendo;
  }
  const conta = (p) => (semConta ? testar(p || window.jogo?.registry?.get('personagem') || {}) : resumo);
  const parte = (zona, p) => (R.REGIOES.includes(zona) ? REGRAS.corDaRegiao(conta(p), zona) : null);
  const premios = (p) => (p ? REGRAS.premiosDoReino(p, conta(p)) : []);

  // ---------- Quais casas já têm cor ----------
  // Cada casa ganha uma posição de 0 a 1: a cor nasce na praça, avança em ondas irregulares e deixa respingos na frente.
  const campos = {};
  function campo(zona) {
    if (campos[zona]) return campos[zona];
    const N = MAP_SIZE, c = Math.floor(N / 2), s = (ZONAS[zona].semente || 1) % 997, v = new Float32Array(N * N);
    const macio = (x, y, e, k) => { const X = Math.floor(x / e), Y = Math.floor(y / e), f = (t) => t * t * (3 - 2 * t), u = f(x / e - X), w = f(y / e - Y), h = (a, b) => sorteCasa(a + s, b + s, k); return (h(X, Y) * (1 - u) + h(X + 1, Y) * u) * (1 - w) + (h(X, Y + 1) * (1 - u) + h(X + 1, Y + 1) * u) * w; };
    const pingos = Array.from({ length: 26 }, (_, i) => ({ x: sorteCasa(i, s, 71) * N, y: sorteCasa(i, s, 72) * N, r: 2.2 + sorteCasa(i, s, 73) * 3.4 }));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let d = Math.hypot((x - c) / c, (y - c) / c) + (macio(x, y, 11, 74) - 0.5) * 0.62 + (macio(x, y, 4, 75) - 0.5) * 0.2;
      for (const g of pingos) { const q = Math.hypot(x - g.x, (y - g.y) * 0.8) / g.r; if (q < 1) d -= 0.34 * Math.sqrt(1 - q * q); }
      v[y * N + x] = d;
    }
    const ordem = Array.from(v.keys()).sort((a, b) => v[a] - v[b]), lugar = new Float32Array(N * N);
    ordem.forEach((i, n) => { lugar[i] = n / ordem.length; });
    return (campos[zona] = lugar);
  }
  const pintada = (zona, x, y, quanto) => quanto > 0 && (quanto >= 1 || campo(zona)[y * MAP_SIZE + x] < quanto);
  // Imagens que a região usa: as duas versões enquanto a cor não fecha, para poder avançar com o mapa aberto
  function sufixos(zona) { const Z = ZONAS[zona] || {}, f = parte(zona); return Z.cidade || Z.colorida ? [''] : f == null ? ['_cinza'] : f >= 1 ? [''] : ['_cinza', '']; }
  const vizinha = (zona) => { const Z = ZONAS[zona] || {}; return Z.cidade || Z.colorida || parte(zona) >= 1 ? '' : '_cinza'; };
  const corMapa = (tema, arvore) => PINTADO[tema]?.[arvore ? 1 : 0];

  // ---------- Dentro do mapa ----------
  // A cada poucos segundos: se a cor avançou, o mapa aberto ganha o pedaço novo; se a região fechou, avisa uma vez.
  function vigiar(cena) {
    if (!cena.sys?.isActive() || cena.emCombate || cena.atravessando) return;
    const f = parte(cena.zona, cena.personagem);
    if (f != null && f > cena.parteCor && (f >= 1 || f - cena.parteCor >= 0.02)) cena.avancarCor(f);
    const s = REGRAS.semanaDoReino(), z = REGRAS.regiaoDoReino(s);
    if (parte(z, cena.personagem) >= 1 && lido(FESTA) !== String(s)) {
      guardar(FESTA, s);
      const minhas = cena.personagem?.estado_servidor?.reino, ajudou = minhas?.semana === s && minhas.total >= R.AJUDA;
      cena.mostrarAviso(`✦ ${ZONAS[z].nome} recuperou toda a cor!`, 6000);
      HUD.sistema(`✦ ${ZONAS[z].nome} recuperou toda a cor! ${ajudou ? 'Seu prêmio está em Missões, na parte Do dia.' : 'Ela fica colorida até a vez dela voltar.'}`);
    }
  }
  function aoEntrar(cena) {
    atualizar(cena).then(() => {
      if (!cena.sys?.isActive()) return;
      vigiar(cena);
      const z = REGRAS.regiaoDoReino(REGRAS.semanaDoReino()), f = parte(cena.zona, cena.personagem);
      if (cena.zona === z && f < 1 && !cena.registry.get('reinoDito')) { cena.registry.set('reinoDito', true); HUD.sistema(`✦ ${pct(f)}% da cor já voltou para ${ZONAS[z].nome}. Toda luta, em qualquer lugar, ajuda a devolver o resto.`); }
    });
  }

  // ---------- Painel ----------
  const falta = () => { const h = Math.ceil((REGRAS.fimDaSemanaReino() - Date.now()) / 36e5); return h >= 48 ? `acaba em ${Math.floor(h / 24)} dias` : h > 1 ? `acaba em ${h} horas` : 'acaba em menos de 1 hora'; };
  const gotas = (n) => `<span class="gota-txt">${n} gotas de cor <i class="gota"></i></span>`;
  const premioTexto = (m, p) => [m.moedas ? `${num(m.moedas * (p.nivel || 1))} moedas` : '', m.pocoes ? `${m.pocoes} poções de vida` : '', m.runa ? 'uma runa' : '', m.gotas ? gotas(m.gotas) : ''].filter(Boolean).join(' + ');
  const barra = (f) => `<div class="reino-barra" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct(f)}"><i style="width:${f * 100}%"></i>${[25, 50, 75].map((n) => `<u style="left:${n}%"></u>`).join('')}</div>`;
  // Cartão em Missões, na parte Do dia
  function cartao(p) {
    const s = REGRAS.semanaDoReino(), z = REGRAS.regiaoDoReino(s), f = parte(z, p), n = premios(p).length;
    return `<div class="card-missao reino-cartao ${n ? 'pronta' : ''}" style="--c:${COR[z]}"><div class="mis-topo"><b>O reino recupera a cor</b><small>${falta()}</small></div>
      <p>Todos os jogadores juntos devolvem a cor a uma região cinza. Nesta semana, <b>${ZONAS[z].nome}</b>: ${pct(f)}%.</p>${barra(f)}
      <div class="mis-rodape"><small class="mis-rec">Você: ${num(REGRAS.reinoDe(p).total)} pinceladas</small><button type="button" data-reino>${n ? 'Receber prêmio' : 'Ver a meta'}</button></div></div>`;
  }
  const mapas = {};
  function retrato(cv, zona, f) {
    const N = MAP_SIZE, m = (mapas[zona] ||= gerarZona(zona).mapa), Z = ZONAS[zona], g = cv.getContext('2d'), W = 6, H = 3;
    const cinza = { campo: ['#6f796d', '#4f5756'], bosque: ['#5c665c', '#454e4a'], margem: ['#85877e', '#5a625c'] }[Z.tema], cor = PINTADO[Z.tema], lista = campo(zona);
    const clarear = (h, k) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
    cv.width = N * W + W / 2; cv.height = N * H;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const t = m[y][x], c = f >= 1 || lista[y * N + x] < f, beira = c && f < 1 && lista[y * N + x] > f - 0.012, k = 0.92 + sorteCasa(x, y, 76) * 0.16;
      const base = t === T.AGUA ? (c ? '#2c6a9c' : '#30455a') : estradaDoCampo(x, y, Z) ? (c ? '#a08555' : '#76726a') : t === T.ARVORE ? (c ? cor : cinza)[1] : t === T.CHAO ? (c ? cor : cinza)[0] : c ? '#c9b27c' : '#8d8a84';
      g.fillStyle = beira ? ['#e8705c', '#f2dc96', '#8db8ea', '#c8a4ee'][(x * 7 + y * 3) & 3] : clarear(base, k);
      g.fillRect(x * W + ((y & 1) ? W / 2 : 0), y * H, W, H);
    }
  }
  function abrir(cena, msg = '') {
    document.querySelectorAll('.painel-lateral').forEach((p) => p.remove());
    if (cena.emCombate) return;
    const painel = document.createElement('div');
    painel.id = 'painel-reino'; painel.className = 'painel-lateral';
    document.body.appendChild(painel);
    const desenhar = () => {
      const p = cena.personagem, s = REGRAS.semanaDoReino(), z = REGRAS.regiaoDoReino(s), c = conta(p), x = c?.semanas?.[s], f = parte(z, p), eu = REGRAS.reinoDe(p), prontos = premios(p), hoje = REGRAS.pinceladasDeHoje(p);
      const V = R.VALE, outras = [1, 2].map((i) => [REGRAS.regiaoDoReino(s + i), i]);
      painel.innerHTML = `
        <div class="cabeca"><div><h2>O reino recupera a cor</h2><small>${ZONAS[z].nome}, ${falta()}</small></div><button class="fechar" aria-label="Fechar">×</button></div>
        ${msg ? `<p class="msg-painel" role="status">${msg}</p>` : ''}
        <div class="reino-tela" style="--c:${COR[z]}"><canvas aria-hidden="true"></canvas><b>${pct(f)}%</b></div>
        ${barra(f)}
        <p class="reino-soma">${x ? `<b>${num(Math.min(x.t, x.meta))}</b> de ${num(x.meta)} pinceladas, de todos os jogadores` : 'Consultando a conta do reino...'}</p>
        <div class="torre-placar"><span><small>Suas nesta semana</small><b>${num(eu.total)}</b></span><span><small>Suas hoje</small><b>${num(hoje)} de ${R.DIA}</b></span></div>
        <ol class="reino-marcos">${R.MARCOS.map((m, i) => { const pego = i < eu.pego, abriu = f >= m.parte; return `<li class="${pego ? 'pego' : abriu ? 'abriu' : ''}"><b>${m.parte * 100}%</b><span>${premioTexto(m, p)}</span><small>${pego ? 'Recebido ✓' : abriu ? (eu.total >= R.AJUDA ? 'Pronto' : `Faltam ${R.AJUDA - eu.total} suas`) : ''}</small></li>`; }).join('')}</ol>
        ${prontos.length ? `<button type="button" class="btn-uso torre-subir" data-pegar>Receber ${prontos.length === 1 ? 'o prêmio' : `os ${prontos.length} prêmios`}${prontos[0].semana < s ? ' (com o da semana passada)' : ''}</button>` : `<p class="nota">Recebe quem deu pelo menos ${R.AJUDA} pinceladas na semana.</p>`}
        <h3>Como ajudar</h3>
        <ul class="reino-vale">${[['Monstro', V.monstro], ['Elite ou minichefe', V.forte], ['Chefe de dungeon', V.chefe], ['Raid ou chefão do mundo', V.gigante], ['Missão do dia', V.missao], ['Andar novo na Torre', V.andar]].map(([t, n]) => `<li><span>${t}</span><b>${n}</b></li>`).join('')}</ul>
        <p class="nota">Vale em qualquer região. Monstro mais de ${R.ABAIXO} níveis abaixo do seu não conta. Em grupo, cada um pinta a sua parte.</p>
        ${c?.top?.length ? `<h3>Quem mais pintou</h3><div class="lista-rank">${c.top.map((l, i) => `<div class="rank-linha ${l.nome === p.nome ? 'eu' : ''}"><span class="rank-pos">${i + 1}º</span><div class="rank-info"><b>${limpo(l.nome)}</b><small>${REGRAS.CLASSES[l.classe]?.nome || ''} · Nv ${Number(l.nivel) || 1}</small></div><strong>${num(l.pontos)}</strong></div>`).join('')}</div>` : ''}
        <h3>As próximas</h3>
        <ul class="reino-vale">${outras.map(([r, i]) => `<li><span>${ZONAS[r].nome}</span><b>${pct(parte(r, p))}%, começa em ${new Date(REGRAS.fimDaSemanaReino() + (i - 1) * 7 * 864e5).toLocaleDateString('pt-BR', { day: 'numeric', month: 'numeric' })}</b></li>`).join('')}</ul>
        <p class="nota">A região guarda a cor que ganhou até a vez dela voltar. Aí o cinza toma tudo de novo.</p>`;
      painel.querySelector('.fechar').onclick = () => painel.remove();
      retrato(painel.querySelector('canvas'), z, f);
      const b = painel.querySelector('[data-pegar]');
      if (b) b.onclick = async () => {
        b.disabled = true;
        const r = await SERVIDOR.acao(cena, 'reino', { op: 'premio' }), g = r.resposta;
        if (r.erro) msg = r.erro;
        else {
          msg = 'Você recebeu ' + [g.moedas ? `${num(g.moedas)} moedas` : '', g.pocoes ? `${g.pocoes} poções de vida` : '', ...g.runas.map((id) => REGRAS.MATERIAIS[id]?.nome || 'uma runa'), g.gotas ? `${g.gotas} gotas de cor` : ''].filter(Boolean).join(', ') + '.';
          HUD.sistema('✦ O reino recupera a cor: ' + msg); cena.salvarProgresso?.(); cena.atualizarHud?.();
        }
        if (painel.isConnected) desenhar();
      };
    };
    desenhar();
    atualizar(cena, 20000).then(() => { if (painel.isConnected) desenhar(); });
  }

  return { contaDeTeste: testar, receber, atualizar, parte, premios, pintada, sufixos, vizinha, corMapa, vigiar, aoEntrar, cartao, abrir, pct, regiao: () => REGRAS.regiaoDoReino(REGRAS.semanaDoReino()) };
})();
