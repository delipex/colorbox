-- KROMATIKE — etapa 8: o jogo passa a gravar a vaga do personagem (ao criar) e a região (ao andar).
-- Sem isto o banco recusa a criação (erro 403) e não salva a posição.
-- Cole no SQL Editor do projeto Supabase e clique em "Run". Pode rodar mais de uma vez.
grant insert (nome, classe, slot) on public.personagens to authenticated;
grant update (x, y, zona) on public.personagens to authenticated;
