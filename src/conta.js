/*!
 * © 2026 KROMATIKE. Todos os direitos reservados (Leis 9.609/98 e 9.610/98).
 * Código, textos, regras e arte não podem ser copiados, redistribuídos nem usados para treinar, ajustar ou alimentar modelos de IA,
 * nem para mineração de texto e dados, sem autorização escrita do titular. Uso pelo titular e por ferramentas que ele autorizar: permitido.
 * All rights reserved. No AI training, no text and data mining, no copying without written permission. The rights holder expressly
 * reserves these rights, including under art. 4(3) of EU Directive 2019/790. Use by the owner and tools the owner authorizes is permitted.
 */
// Conta: login, criação de conta e criação de personagem.
// O jogador usa só usuário e senha. Por baixo, o Supabase recebe um e-mail interno
// (usuario@jogadores.reino), por isso "Confirm email" precisa estar desligado no Supabase.

const CLASSES = [
  { id: 'guardiao', nome: 'Guardião', papel: 'Linha de frente e proteção', cor: 'anil' },
  { id: 'lamina',   nome: 'Lâmina',   papel: 'Dano de perto e mobilidade', cor: 'violeta' },
  { id: 'atirador', nome: 'Atirador', papel: 'Dano à distância e campo', cor: 'rubro' },
  { id: 'tecelao',  nome: 'Tecelão',  papel: 'Magia, cura e controle', cor: 'aureo' },
];

// Regras de usuário e senha (as mesmas mostradas na tela)
const REGRAS_CONTA = {
  usuario: [
    ['3 a 16 caracteres', (u) => u.length >= 3 && u.length <= 16],
    ['começa com letra', (u) => /^[a-z]/.test(u)],
    ['só letras minúsculas, números e _', (u) => /^[a-z0-9_]*$/.test(u) && u.length > 0],
  ],
  senha: [
    ['8 a 64 caracteres', (s) => s.length >= 8 && s.length <= 64],
    ['pelo menos uma letra', (s) => /[A-Za-zÀ-ÿ]/.test(s)],
    ['pelo menos um número', (s) => /[0-9]/.test(s)],
    ['diferente do usuário', (s, u) => s.length > 0 && s.toLowerCase() !== (u || '').toLowerCase()],
  ],
};
const retrato = (classe, cor, dir = 'S') => `arte/boneco3d/${classe}-${cor}-${dir}.png?v=b17`;
const VAGAS = 4; // personagens por conta (até 4 classes)
const logo = (sub) => '<div class="logo"><img class="marca-px" src="arte/logo/kromatike.png?v=b117" alt="Kromatike" width="344" height="136"><div class="reino-px">O Reino sem Cores</div><p>'+sub+'</p><span class="beta">beta</span></div>';
// olho em pixel do campo de senha (aberto mostra, riscado esconde)
const OLHO = '<svg viewBox="0 0 13 9" width="26" height="18" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M4 0h5v1H4zM2 1h2v1H2zM9 1h2v1H9zM1 2h1v1H1zM11 2h1v1h-1zM0 3h1v3H0zM12 3h1v3h-1zM1 6h1v1H1zM11 6h1v1h-1zM2 7h2v1H2zM9 7h2v1H9zM4 8h5v1H4zM5 3h3v3H5z"/><path class="risco" fill="currentColor" d="M1 8h2v1H1zM3 7h1v1H3zM4 6h1v1H4zM8 2h1v1H8zM9 1h1v1H9zM10 0h2v1h-2z"/></svg>';

(function () {
  if (location.search.includes('offline')) return; // modo de teste: main.js cuida de tudo
  const tela = document.getElementById('tela');
  const cfg = window.CONFIG || {};
  const configurado = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.startsWith('COLE_')
    && cfg.SUPABASE_KEY && !cfg.SUPABASE_KEY.startsWith('COLE_');

  if (!configurado) {
    tela.innerHTML = `
      <div class="caixa">
        <h1>KROMATIKE</h1>
        <p>Falta configurar o servidor.</p>
        <p class="dica">Preencha <code>config.js</code> com a Project URL e a chave publishable do Supabase.</p>
      </div>`;
    return;
  }

  const sb = supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY);

  const emailDe = (usuario) => `${usuario}@jogadores.reino`;
  const el = (html) => { tela.innerHTML = html; tela.style.display = 'flex'; };
  const erro = (msg) => { const e = document.getElementById('erro'); if (e) e.textContent = msg; };

  async function iniciar() {
    // ?entrada: só mostra a tela de entrada (para conferir o visual), sem usar a sessão salva
    if (location.search.includes('entrada')) {
      const qual = new URLSearchParams(location.search).get('entrada') || 'entrar';
      // só para conferir o visual do lobby, com um personagem de exemplo (não salva nada)
      if (qual === 'lobby') return mostrarLobby({ id: 'exemplo' }, [{ id: 'exemplo', nome: 'Aldren', classe: 'guardiao', nivel: 24, matizes: { anil: 20 } }]);
      return mostrarLogin(qual);
    }
    adiantarImagens(ZONA_INICIAL, true); // o que toda região usa
    const { data: { session } } = await sb.auth.getSession();
    if (session) carregarPersonagem(session.user);
    else mostrarLogin();
  }

  function mostrarLogin(aba = 'entrar') {
    const criar = aba === 'criar';
    const lista = (regras) => regras.map(([t]) => `<li>${t}</li>`).join('');
    el(`
      <form class="caixa caixa-entrada" id="form-login" novalidate>
        ${logo('Recupere as cores do reino.')}
        <div class="abas" role="tablist">
          <button type="button" role="tab" data-aba="entrar" class="${criar ? '' : 'ativa'}">Entrar</button>
          <button type="button" role="tab" data-aba="criar" class="${criar ? 'ativa' : ''}">Criar conta</button>
        </div>
        <label>Usuário<input id="usuario" autocomplete="username" maxlength="16" spellcheck="false" autocapitalize="none"></label>
        ${criar ? `<ul class="regras" data-regras="usuario">${lista(REGRAS_CONTA.usuario)}</ul>` : ''}
        <label>Senha<span class="campo-senha"><input id="senha" type="password" autocomplete="${criar ? 'new-password' : 'current-password'}" maxlength="64"><button type="button" class="ver" aria-label="Mostrar senha" aria-pressed="false">${OLHO}</button></span></label>
        ${criar ? `<ul class="regras" data-regras="senha">${lista(REGRAS_CONTA.senha)}</ul>
        <label>Confirmar senha<input id="senha2" type="password" autocomplete="new-password" maxlength="64"></label>` : ''}
        <p id="erro" class="erro" role="alert"></p>
        <button type="submit" class="principal">${criar ? 'Criar conta' : 'Entrar'}</button>
        <p class="dica">${criar ? 'Guarde bem a senha: ainda não há recuperação por e-mail.' : 'Ainda não tem conta? Use a aba Criar conta.'}</p>
      </form>`);

    const form = document.getElementById('form-login');
    const campoU = document.getElementById('usuario'), campoS = document.getElementById('senha');
    form.querySelectorAll('[data-aba]').forEach((b) => b.onclick = () => mostrarLogin(b.dataset.aba));
    form.querySelector('.ver').onclick = (ev) => {
      const botaoVer = ev.currentTarget;
      const mostrar = campoS.type === 'password';
      campoS.type = mostrar ? 'text' : 'password';
      const c2 = document.getElementById('senha2'); if (c2) c2.type = campoS.type;
      botaoVer.setAttribute('aria-pressed', mostrar);
      botaoVer.setAttribute('aria-label', mostrar ? 'Esconder senha' : 'Mostrar senha');
    };
    // regras acendem enquanto a pessoa digita
    const conferir = () => {
      const u = campoU.value.trim().toLowerCase(), s = campoS.value;
      for (const [tipo, regras] of Object.entries(REGRAS_CONTA)) {
        const ul = form.querySelector(`[data-regras="${tipo}"]`); if (!ul) continue;
        [...ul.children].forEach((li, i) => li.classList.toggle('ok', regras[i][1](tipo === 'usuario' ? u : s, u)));
      }
    };
    campoU.addEventListener('input', () => { campoU.value = campoU.value.toLowerCase(); conferir(); });
    campoS.addEventListener('input', conferir);
    campoU.focus();
    mostrarInstalar();

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const usuario = campoU.value.trim().toLowerCase();
      const senha = campoS.value;
      if (!usuario || !senha) return erro('Preencha usuário e senha.');
      if (criar) {
        const falhaU = REGRAS_CONTA.usuario.find(([, f]) => !f(usuario));
        if (falhaU) return erro(`Usuário: ${falhaU[0]}.`);
        const falhaS = REGRAS_CONTA.senha.find(([, f]) => !f(senha, usuario));
        if (falhaS) return erro(`Senha: ${falhaS[0]}.`);
        if (senha !== document.getElementById('senha2').value) return erro('As senhas não são iguais.');
      }
      const botao = form.querySelector('.principal');
      botao.disabled = true;
      erro('Aguarde...');
      if (criar) {
        const { data, error } = await sb.auth.signUp({ email: emailDe(usuario), password: senha });
        botao.disabled = false;
        if (error) return erro(/registered|exists/i.test(error.message) ? 'Esse usuário já existe.' : /weak|password/i.test(error.message) ? 'Senha fraca demais para o servidor.' : 'Não deu para criar: ' + error.message);
        if (!data.session) return erro('Conta criada, mas o servidor pediu confirmação de e-mail. Desligue "Confirm email" no Supabase.');
        return carregarPersonagem(data.user);
      }
      const { data, error } = await sb.auth.signInWithPassword({ email: emailDe(usuario), password: senha });
      botao.disabled = false;
      if (error) return erro('Usuário ou senha incorretos.');
      carregarPersonagem(data.user);
    });
  }

  // depois do login: lobby com as vagas de personagem
  async function carregarPersonagem(user) {
    const { data, error } = await sb.from('personagens').select('*').eq('user_id', user.id).order('criado_em');
    if (error) {
      el(`<div class="caixa caixa-entrada">${logo('Erro ao carregar')}<p class="erro">${error.message}</p>
        <p class="dica">Confira se o SQL do arquivo supabase/schema.sql foi rodado no projeto.</p></div>`);
      return;
    }
    mostrarLobby(user, data || []);
  }

  function mostrarLobby(user, lista) {
    const porVaga = [];
    const extras=[];
    for(const p of lista) {
      if(p.slot>=1 && p.slot<=VAGAS && !porVaga[p.slot-1]) porVaga[p.slot-1]=p;
      else extras.push(p);
    }
    for(let i=0;i<VAGAS;i++) porVaga[i] ||= extras.shift() || null;
    const cartao = (p, v) => {
      if (p) p = REGRAS.normalizar(p);
      if (!p) return `<button type="button" class="vaga vazia" data-criar="${v}"><span class="mais">+</span><strong>Criar personagem</strong><small>vaga ${v}</small></button>`;
      const k = CLASSES.find((x) => x.id === p.classe) || CLASSES[0];
      const a = REGRAS.atributos(p);
      const subs = REGRAS.subclassesDe(p.classe, p.nivel || 1, p);
      const jaEditou = !!p.aparencia?.editado_uma_vez;
      return `<div class="vaga-wrap"><button type="button" class="vaga" data-jogar="${p.id}">
        <img src="${VISUAL.imagemURL(p.classe, a.primaria || 'neutro', VISUAL.aparenciaDe(p), Math.PI / 4)}" alt="">
        <strong>${p.nome}</strong><small>${subs.length ? subs[subs.length - 1].nome : k.nome} · nível ${p.nivel || 1}</small>
        <span class="jogar">Jogar</span></button>
        <div class="vaga-acoes${jaEditou ? ' so-excluir' : ''}">
          ${jaEditou ? '' : `<button type="button" class="btn-editar-char" data-editar="${p.id}" title="Mudar nick e aparência (uso único)">Editar (1x)</button>`}
          <button type="button" class="btn-excluir-char" data-excluir="${p.id}" data-nome="${p.nome}" title="Excluir personagem">Excluir</button>
        </div></div>`;
    };
    el(`
      <div class="caixa caixa-entrada caixa-lobby">
        ${logo('Escolha seu personagem')}
        <div class="vagas">${porVaga.map((p, i) => cartao(p, i + 1)).join('')}</div>
        <p id="erro" class="erro" role="alert"></p>
        <button type="button" class="secundario" id="sair-conta">Sair da conta</button>
      </div>`);
    tela.querySelectorAll('[data-jogar]').forEach((b) => b.onclick = () => entrar(user, lista.find((p) => p.id === b.dataset.jogar)));
    tela.querySelectorAll('[data-editar]').forEach((b) => b.onclick = () => {
      const alvo = lista.find((p) => p.id === b.dataset.editar);
      if (alvo) mostrarEdicao(user, alvo, lista);
    });
    tela.querySelectorAll('[data-criar]').forEach((b) => b.onclick = () => mostrarCriacao(user, Number(b.dataset.criar), lista));
    tela.querySelectorAll('[data-excluir]').forEach((b) => b.onclick = async () => {
      const nomeC = b.dataset.nome || 'este personagem';
      if (!confirm(`Tem certeza que deseja EXCLUIR permanentemente "${nomeC}"? Essa ação não pode ser desfeita.`)) return;
      const dig = prompt(`Digite "${nomeC}" para confirmar a exclusão:`);
      if (dig !== nomeC) { erro('Exclusão cancelada (nome não conferiu).'); return; }
      b.disabled = true;
      erro('Excluindo personagem...');
      try {
        const { data: ses } = await sb.auth.getSession();
        const resp = await fetch(`${cfg.SUPABASE_URL}/functions/v1/${FUNCAO_JOGO.nome}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: cfg.SUPABASE_KEY, Authorization: `Bearer ${ses?.session?.access_token || ''}` },
          body: JSON.stringify({ acao: 'excluirPersonagem', personagem: b.dataset.excluir }),
        });
        const j = await resp.json();
        if (!resp.ok || j.erro) { erro(j.erro || 'Erro ao excluir personagem.'); b.disabled = false; return; }
        carregarPersonagem(user);
      } catch (e) { erro('Falha de conexão ao excluir.'); b.disabled = false; }
    });
    document.getElementById('sair-conta').onclick = async () => { await sb.auth.signOut(); location.reload(); };
    mostrarInstalar();
    if (user.id !== 'exemplo') FUNCAO_JOGO.acordar(cfg.SUPABASE_URL);
    adiantarPersonagens(lista);
  }

  // Enquanto a pessoa escolhe, desenha um personagem por vez, começando pelo último jogado.
  let rodadaLobby = 0;
  async function adiantarPersonagens(lista) {
    const rodada = ++rodadaLobby;
    let ultimo = null; try { ultimo = localStorage.getItem('kromatike_ultimo'); } catch (_) {}
    const ordem = [...lista].sort((a, b) => (b.id === ultimo) - (a.id === ultimo) || (b.nivel || 1) - (a.nivel || 1));
    for (const bruto of ordem) {
      // .scene: sem isso, window.jogo é a <div id="jogo"> da página, que existe sempre
      if (rodada !== rodadaLobby || window.jogo?.scene) return;
      const p = REGRAS.normalizar(bruto);
      adiantarImagens(p.zona);
      await VISUAL.adiantar(p.classe, VISUAL.corPrincipal(p), VISUAL.aparenciaDe(p));
    }
  }

  // Botão de instalar: sempre visível, menos quando o jogo já abriu como aplicativo.
  // Instala na hora se o navegador oferecer (Chrome, Edge); senão (iPhone, Firefox) abre o guia.
  const jaInstalado = () => navigator.standalone === true || ['standalone', 'fullscreen', 'minimal-ui'].some((m) => matchMedia(`(display-mode: ${m})`).matches);
  const CELULAR = '<svg viewBox="0 0 10 14" width="15" height="21" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M1 0h8v1h1v12H9v1H1v-1H0V1h1zM2 2v8h6V2zM4 11v1h2v-1z"/><path fill="currentColor" d="M4 3h2v3h1v1H6v1H4V7H3V6h1z"/></svg>';
  let convite = null;
  window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); convite = ev; });
  window.addEventListener('appinstalled', () => { convite = null; document.getElementById('instalar-app')?.remove(); });
  function mostrarInstalar() {
    const caixa = tela.querySelector('.caixa-lobby, #form-login');
    if (jaInstalado() || !caixa || document.getElementById('instalar-app')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'secundario'; b.id = 'instalar-app'; b.innerHTML = `${CELULAR}<span>${matchMedia('(pointer: coarse)').matches ? 'Instalar no celular' : 'Instalar o jogo'}</span>`;
    b.onclick = async () => {
      if (!convite) { location.href = 'instalar.html'; return; }
      const c = convite; convite = null; await c.prompt(); // se a pessoa recusar, o próximo toque abre o guia
    };
    caixa.insertBefore(b, document.getElementById('sair-conta'));
  }

  function mostrarEdicao(user, personagem, lista = []) {
    const p = REGRAS.normalizar(personagem);
    if (p.aparencia?.editado_uma_vez) return mostrarLobby(user, lista);
    const apBase = VISUAL.aparenciaDe(p);
    const k = CLASSES.find((x) => x.id === p.classe) || CLASSES[0];
    const amostras = (nome, cores) => cores.map((c, i) => `<button type="button" class="amostra" data-${nome}="${c}" style="background:${c}" aria-label="cor ${i + 1}"></button>`).join('');
    const estilos = Object.entries(BONECO.ESTILOS_CABELO).map(([id, n]) => `<button type="button" class="opcao" data-estilo="${id}">${n}</button>`).join('');
    el(`
      <form class="caixa caixa-entrada caixa-criacao" id="form-edicao">
        ${logo(`Editar ${p.nome} · ${k.nome} Nv ${p.nivel || 1}`)}
        <p class="aviso-edicao">⚠️ Atenção: você só pode alterar o nick e a aparência deste personagem <strong>uma única vez</strong>. Depois de salvar, a escolha é permanente e esta opção será removida.</p>
        <div class="criacao">
          <div class="previa"><img id="previa" alt="Prévia do personagem"><small>gire tocando na imagem (visual base sem equipamentos)</small></div>
          <div class="escolhas">
            <label>Nick<input id="nome" value="${p.nome}" minlength="5" maxlength="12" placeholder="5 a 12 letras/números" required></label>
            <div class="grupo"><span>Corpo</span><div class="linha"><button type="button" class="opcao" data-sexo="m">Masculino</button><button type="button" class="opcao" data-sexo="f">Feminino</button></div></div>
            <div class="grupo"><span>Pele</span><div class="linha">${amostras('pele', BONECO.PELES)}</div></div>
            <div class="grupo"><span>Cabelo</span><div class="linha quebra">${estilos}</div><div class="linha">${amostras('corcabelo', BONECO.CORES_CABELO)}</div></div>
          </div>
        </div>
        <p id="erro" class="erro" role="alert"></p>
        <div class="acoes">
          <button type="button" class="secundario" id="voltar-lobby">Voltar</button>
          <button type="submit" class="principal">Salvar (permanente)</button>
        </div>
      </form>`);
    const ap = {
      sexo: apBase.sexo || 'm',
      pele: apBase.pele || BONECO.PELES[0],
      cabelo: { ...(apBase.cabelo || BONECO.KITS[p.classe]?.cabelo || { estilo: 'curto', cor: '#4a3426' }) },
    };
    const VISTAS = [0, Math.PI / 4, Math.PI / 2, Math.PI * 0.75, Math.PI, -Math.PI * 0.75, -Math.PI / 2, -Math.PI / 4];
    let vista = 1;
    const marcar = () => {
      tela.querySelectorAll('[data-sexo]').forEach((b) => b.classList.toggle('ativa', b.dataset.sexo === ap.sexo));
      tela.querySelectorAll('[data-pele]').forEach((b) => b.classList.toggle('ativa', b.dataset.pele === ap.pele));
      tela.querySelectorAll('[data-estilo]').forEach((b) => b.classList.toggle('ativa', b.dataset.estilo === ap.cabelo.estilo));
      tela.querySelectorAll('[data-corcabelo]').forEach((b) => b.classList.toggle('ativa', b.dataset.corcabelo === ap.cabelo.cor));
    };
    const img = document.getElementById('previa');
    const atualizar = () => {
      marcar();
      // Prévia limpa sem equipamentos (apenas corpo base da classe, pele e cabelo)
      img.src = VISUAL.imagemURL(p.classe, 'neutro', { sexo: ap.sexo, pele: ap.pele, cabelo: { ...ap.cabelo } }, VISTAS[vista]);
    };
    img.onclick = () => { vista = (vista + 1) % VISTAS.length; atualizar(); };
    tela.querySelectorAll('[data-sexo]').forEach((b) => b.onclick = () => { ap.sexo = b.dataset.sexo; atualizar(); });
    tela.querySelectorAll('[data-pele]').forEach((b) => b.onclick = () => { ap.pele = b.dataset.pele; atualizar(); });
    tela.querySelectorAll('[data-estilo]').forEach((b) => b.onclick = () => { ap.cabelo = { ...ap.cabelo, estilo: b.dataset.estilo }; atualizar(); });
    tela.querySelectorAll('[data-corcabelo]').forEach((b) => b.onclick = () => { ap.cabelo = { ...ap.cabelo, cor: b.dataset.corcabelo }; atualizar(); });
    document.getElementById('voltar-lobby').onclick = () => mostrarLobby(user, lista);
    document.getElementById('nome')?.addEventListener('input', (ev) => {
      const limpo = ev.target.value.replace(/[^A-Za-zÀ-ÿ0-9]/g, '');
      if (ev.target.value !== limpo) ev.target.value = limpo;
    });
    atualizar();

    document.getElementById('form-edicao').onsubmit = async (ev) => {
      ev.preventDefault();
      const nome = document.getElementById('nome').value.trim();
      if (!/^[A-Za-zÀ-ÿ0-9]{5,12}$/.test(nome)) return erro('Nome com 5 a 12 letras e números (sem espaços ou símbolos).');
      if (!confirm(`Confirmar alterações em "${nome}"? Esta edição é única e permanente — não será possível editar novamente depois.`)) return;
      erro('Salvando alterações...');
      const aparencia = { sexo: ap.sexo, pele: ap.pele, cabelo: { ...ap.cabelo }, editado_uma_vez: true };
      try {
        const { data: ses } = await sb.auth.getSession();
        const resp = await fetch(`${cfg.SUPABASE_URL}/functions/v1/${FUNCAO_JOGO.nome}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: cfg.SUPABASE_KEY, Authorization: `Bearer ${ses?.session?.access_token || ''}` },
          body: JSON.stringify({ acao: 'editarPersonagem', personagem: p.id, dados: { nome, aparencia } }),
        });
        const j = await resp.json();
        if (!resp.ok || j.erro || !j.resposta?.personagem) {
          return erro(j.erro || 'Erro ao salvar alterações.');
        }
        const novaLista = lista.map((item) => (item.id === p.id ? j.resposta.personagem : item));
        mostrarLobby(user, novaLista);
      } catch (e) {
        erro('Falha de conexão ao salvar alterações.');
      }
    };
  }

  function mostrarCriacao(user, vaga = 1, lista = []) {
    adiantarImagens(ZONA_INICIAL);
    const cartoes = CLASSES.map((k, i) => `
      <label class="classe">
        <input type="radio" name="classe" value="${k.id}" ${i === 0 ? 'checked' : ''}>
        <img src="${retrato(k.id, 'neutro', 'SE')}" alt="">
        <strong>${k.nome}</strong><small>${k.papel}</small>
      </label>`).join('');
    const amostras = (nome, cores) => cores.map((c, i) => `<button type="button" class="amostra" data-${nome}="${c}" style="background:${c}" aria-label="cor ${i + 1}"></button>`).join('');
    const estilos = Object.entries(BONECO.ESTILOS_CABELO).map(([k, n]) => `<button type="button" class="opcao" data-estilo="${k}">${n}</button>`).join('');
    el(`
      <form class="caixa caixa-entrada caixa-criacao" id="form-criacao">
        ${logo('A classe define o papel. As cores, o jeito de lutar.')}
        <div class="criacao">
          <div class="previa"><img id="previa" alt="Prévia do personagem"><small>gire tocando na imagem</small></div>
          <div class="escolhas">
            <label>Nome<input id="nome" minlength="5" maxlength="12" placeholder="5 a 12 letras/números" required></label>
            <div class="grupo"><span>Corpo</span><div class="linha"><button type="button" class="opcao" data-sexo="m">Masculino</button><button type="button" class="opcao" data-sexo="f">Feminino</button></div></div>
            <div class="grupo"><span>Pele</span><div class="linha">${amostras('pele', BONECO.PELES)}</div></div>
            <div class="grupo"><span>Cabelo</span><div class="linha quebra">${estilos}</div><div class="linha">${amostras('corcabelo', BONECO.CORES_CABELO)}</div></div>
          </div>
        </div>
        <div class="classes">${cartoes}</div>
        <p id="erro" class="erro" role="alert"></p>
        <button type="submit" class="principal">Entrar no reino</button>
        <button type="button" class="secundario" id="voltar-lobby">Voltar</button>
      </form>`);
    document.getElementById('voltar-lobby').onclick = () => mostrarLobby(user, lista);

    // aparência: começa com um visual ao acaso e o cabelo padrão da classe
    const sorteio = (l) => l[Math.floor(Math.random() * l.length)];
    const ap = { sexo: sorteio(['m', 'f']), pele: sorteio(BONECO.PELES), cabelo: null };
    let cabeloMexido = false;
    const classeAtual = () => document.querySelector('input[name=classe]:checked').value;
    const cabeloAtual = () => ap.cabelo || { ...BONECO.KITS[classeAtual()].cabelo, ...(ap.sexo === 'f' && !cabeloMexido ? { estilo: 'longo' } : {}) };
    const VISTAS = [0, Math.PI / 4, Math.PI / 2, Math.PI * 0.75, Math.PI, -Math.PI * 0.75, -Math.PI / 2, -Math.PI / 4];
    let vista = 1, timer = null;
    const marcar = () => {
      tela.querySelectorAll('[data-sexo]').forEach((b) => b.classList.toggle('ativa', b.dataset.sexo === ap.sexo));
      tela.querySelectorAll('[data-pele]').forEach((b) => b.classList.toggle('ativa', b.dataset.pele === ap.pele));
      const c = cabeloAtual();
      tela.querySelectorAll('[data-estilo]').forEach((b) => b.classList.toggle('ativa', b.dataset.estilo === c.estilo));
      tela.querySelectorAll('[data-corcabelo]').forEach((b) => b.classList.toggle('ativa', b.dataset.corcabelo === c.cor));
    };
    const desenhar = () => {
      const img = document.getElementById('previa'); if (!img) return;
      img.src = VISUAL.imagemURL(classeAtual(), 'neutro', { ...ap, cabelo: cabeloAtual() }, VISTAS[vista]);
    };
    const atualizar = () => { marcar(); desenhar(); };
    // gira sozinho devagar; tocar gira na hora
    const girar = () => { vista = (vista + 1) % VISTAS.length; desenhar(); };
    timer = setInterval(() => { if (!document.getElementById('previa')) { clearInterval(timer); return; } girar(); }, 1400);
    document.getElementById('previa').onclick = girar;
    tela.querySelectorAll('[data-sexo]').forEach((b) => b.onclick = () => { ap.sexo = b.dataset.sexo; atualizar(); });
    tela.querySelectorAll('[data-pele]').forEach((b) => b.onclick = () => { ap.pele = b.dataset.pele; atualizar(); });
    tela.querySelectorAll('[data-estilo]').forEach((b) => b.onclick = () => { cabeloMexido = true; ap.cabelo = { ...cabeloAtual(), estilo: b.dataset.estilo }; atualizar(); });
    tela.querySelectorAll('[data-corcabelo]').forEach((b) => b.onclick = () => { cabeloMexido = true; ap.cabelo = { ...cabeloAtual(), cor: b.dataset.corcabelo }; atualizar(); });
    tela.querySelectorAll('input[name=classe]').forEach((r) => r.onchange = atualizar);
    atualizar();

    document.getElementById('nome')?.addEventListener('input', (ev) => {
      const limpo = ev.target.value.replace(/[^A-Za-zÀ-ÿ0-9]/g, '');
      if (ev.target.value !== limpo) ev.target.value = limpo;
    });
    document.getElementById('form-criacao').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const nome = document.getElementById('nome').value.trim();
      const classe = classeAtual();
      if (!/^[A-Za-zÀ-ÿ0-9]{5,12}$/.test(nome)) return erro('Nome com 5 a 12 letras e números (sem espaços ou símbolos).');
      erro('Criando...');
      const aparencia = { sexo: ap.sexo, pele: ap.pele, cabelo: cabeloAtual(), editado_uma_vez: true };
      let { data, error } = await sb.from('personagens').insert({ nome, classe, slot: vaga, aparencia }).select().single();
      if (error && /aparencia/.test(error.message || '')) ({ data, error } = await sb.from('personagens').insert({ nome, classe, slot: vaga }).select().single());
      if (error) {
        if (error.code === '23505' && /slot|user_id/.test(error.message || '')) return erro('Essa vaga já está ocupada.');
        return erro(error.code === '23505' ? 'Esse nome já está em uso.' : 'Erro: ' + error.message);
      }
      clearInterval(timer);
      entrar(user, data);
    });
  }

  function entrar(user, personagem) {
    try { localStorage.setItem('kromatike_ultimo', personagem.id); } catch (_) {}
    tela.style.display = 'none';
    const rede = criarRede(sb, personagem.id || user.id, personagem);
    iniciarJogo(personagem, rede);

    const botao = document.getElementById('sair');
    botao.style.display = 'inline-block';
    botao.onclick = async () => {
      botao.disabled = true;
      await rede.sair();
      await sb.auth.signOut();
      location.reload();
    };
  }

  iniciar();
})();
