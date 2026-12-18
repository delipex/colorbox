// Conta: login, criação de conta e criação de personagem.
// O jogador usa só usuário e senha. Por baixo, o Supabase recebe um e-mail interno
// (usuario@jogadores.reino), por isso "Confirm email" precisa estar desligado no Supabase.

const CLASSES = [
  { id: 'guardiao', nome: 'Guardião', papel: 'Tanque ou controle' },
  { id: 'lamina',   nome: 'Lâmina',   papel: 'Corpo a corpo' },
  { id: 'atirador', nome: 'Atirador', papel: 'Distância ou suporte' },
  { id: 'tecelao',  nome: 'Tecelão',  papel: 'Cura ou invocação' },
];

(function () {
  if (location.search.includes('offline')) return; // modo de teste: main.js cuida de tudo
  const tela = document.getElementById('tela');
  const cfg = window.CONFIG || {};
  const configurado = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.startsWith('COLE_')
    && cfg.SUPABASE_KEY && !cfg.SUPABASE_KEY.startsWith('COLE_');

  if (!configurado) {
    tela.innerHTML = `
      <div class="caixa">
        <h1>COLORBOX</h1>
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
    const { data: { session } } = await sb.auth.getSession();
    if (session) carregarPersonagem(session.user);
    else mostrarLogin();
  }

  function mostrarLogin() {
    el(`
      <form class="caixa" id="form-login">
        <h1>COLORBOX</h1>
        <label>Usuário<input id="usuario" autocomplete="username" maxlength="16" required></label>
        <label>Senha<input id="senha" type="password" autocomplete="current-password" minlength="6" required></label>
        <p id="erro" class="erro"></p>
        <button type="submit" data-acao="entrar">Entrar</button>
        <button type="submit" data-acao="criar" class="secundario">Criar conta</button>
        <p class="dica">Usuário: 3 a 16 letras minúsculas, números ou _. Senha: mínimo 6 caracteres.</p>
      </form>`);

    const form = document.getElementById('form-login');
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const acao = ev.submitter?.dataset.acao || 'entrar';
      const usuario = document.getElementById('usuario').value.trim().toLowerCase();
      const senha = document.getElementById('senha').value;
      if (!/^[a-z0-9_]{3,16}$/.test(usuario)) return erro('Usuário inválido. Use 3 a 16 letras minúsculas, números ou _.');
      if (senha.length < 6) return erro('A senha precisa de pelo menos 6 caracteres.');
      erro('Aguarde...');

      if (acao === 'criar') {
        const { data, error } = await sb.auth.signUp({ email: emailDe(usuario), password: senha });
        if (error) return erro(error.message.includes('registered') ? 'Esse usuário já existe.' : 'Não deu para criar: ' + error.message);
        if (!data.session) return erro('Conta criada, mas o Supabase pediu confirmação de e-mail. Desligue "Confirm email" no Supabase.');
        return carregarPersonagem(data.user);
      }
      const { data, error } = await sb.auth.signInWithPassword({ email: emailDe(usuario), password: senha });
      if (error) return erro('Usuário ou senha incorretos.');
      carregarPersonagem(data.user);
    });
  }

  async function carregarPersonagem(user) {
    const { data, error } = await sb.from('personagens').select('*').eq('user_id', user.id).maybeSingle();
    if (error) {
      el(`<div class="caixa"><h1>COLORBOX</h1><p class="erro">Erro ao carregar: ${error.message}</p>
        <p class="dica">Confira se o SQL do arquivo supabase/schema.sql foi rodado no projeto.</p></div>`);
      return;
    }
    if (data) entrar(user, data);
    else mostrarCriacao(user);
  }

  function mostrarCriacao(user) {
    const cartoes = CLASSES.map((c, i) => `
      <label class="classe classe-${c.id}">
        <input type="radio" name="classe" value="${c.id}" ${i === 0 ? 'checked' : ''}>
        <span class="bolinha"></span>
        <strong>${c.nome}</strong><small>${c.papel}</small>
      </label>`).join('');
    el(`
      <form class="caixa" id="form-criacao">
        <h1>Crie seu personagem</h1>
        <label>Nome<input id="nome" maxlength="16" required></label>
        <div class="classes">${cartoes}</div>
        <p id="erro" class="erro"></p>
        <button type="submit">Entrar no reino</button>
      </form>`);

    document.getElementById('form-criacao').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const nome = document.getElementById('nome').value.trim();
      const classe = document.querySelector('input[name=classe]:checked').value;
      if (!/^[A-Za-zÀ-ÿ0-9_ ]{3,16}$/.test(nome)) return erro('Nome com 3 a 16 letras, números, espaço ou _.');
      erro('Criando...');
      const { data, error } = await sb.from('personagens').insert({ nome, classe }).select().single();
      if (error) return erro(error.code === '23505' ? 'Esse nome já está em uso.' : 'Erro: ' + error.message);
      entrar(user, data);
    });
  }

  function entrar(user, personagem) {
    tela.style.display = 'none';
    const rede = criarRede(sb, user.id, personagem);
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
