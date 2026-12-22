-- KROMATIKE — etapas 4 e 5, tudo de uma vez.
-- Nível, XP, matizes, inventário, equipamentos e profissões do personagem.
-- Cole no SQL Editor do Supabase e clique em "Run". Pode rodar mais de uma vez sem problema.

alter table public.personagens
  add column if not exists nivel         int   not null default 1  check (nivel between 1 and 20),
  add column if not exists xp            int   not null default 0  check (xp >= 0),
  add column if not exists pontos_livres int   not null default 0  check (pontos_livres >= 0),
  add column if not exists matizes       jsonb not null default '{}'::jsonb,
  add column if not exists inventario    jsonb not null default '{"materiais": {}, "itens": []}'::jsonb,
  add column if not exists equipados     jsonb not null default '{}'::jsonb,
  add column if not exists profissoes    jsonb not null default '{"minerador": {"nivel": 1, "xp": 0}, "ferreiro": {"nivel": 1, "xp": 0}}'::jsonb;
