// ---------- Porta de entrada da Edge Function "jogo" ----------
// Confere quem está pedindo, carrega o personagem do banco, executa a ação
// com as MESMAS regras do jogo e grava o resultado. O navegador nunca grava progresso.

const MAPA = gerarMapa();
const LISTA_MONSTROS = listaMonstros(MAPA);
const LISTA_VEIOS = listaVeios(MAPA);

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function responder(corpo, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const url = Deno.env.get('SUPABASE_URL');
    // Projetos novos usam SUPABASE_SECRET_KEYS; os antigos, SUPABASE_SERVICE_ROLE_KEY
    let chave = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!chave) {
      try { const ks = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); chave = ks.default || Object.values(ks)[0]; } catch (_) { /* sem chaves */ }
    }
    if (!chave) return responder({ erro: 'Servidor sem chave secreta configurada.' }, 500);
    const admin = createClient(url, chave, { auth: { persistSession: false } });

    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: auth } = await admin.auth.getUser(token);
    const user = auth?.user;
    if (!user) return responder({ erro: 'Sessão expirada. Entre de novo.' }, 401);

    const { acao, dados } = await req.json();
    const { data: linha, error: erroLer } = await admin.from('personagens').select('*').eq('user_id', user.id).single();
    if (erroLer || !linha) return responder({ erro: 'Personagem não encontrado.' }, 404);

    const p = REGRAS.normalizar(linha);
    const r = ACOES.executar(p, acao, dados || {}, {
      mapa: MAPA, monstros: LISTA_MONSTROS, veios: LISTA_VEIOS,
      agora: Date.now(), rnd: Math.random,
      novaSemente: () => crypto.getRandomValues(new Uint32Array(1))[0],
    });
    if (r.erro) return responder({ erro: r.erro }, 400);

    const atualizar = {};
    for (const campo of ACOES.CAMPOS) atualizar[campo] = p[campo];
    const { error: erroGravar } = await admin.from('personagens').update(atualizar).eq('user_id', user.id);
    if (erroGravar) return responder({ erro: 'Não consegui salvar: ' + erroGravar.message }, 500);

    return responder({ personagem: atualizar, resposta: r.resposta });
  } catch (e) {
    return responder({ erro: 'Erro no servidor: ' + (e?.message || String(e)) }, 500);
  }
});
