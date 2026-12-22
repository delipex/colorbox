-- KROMATIKE — etapa 9: aparência escolhida na criação (sexo, pele e cabelo).
-- Cole no SQL Editor do projeto Supabase e clique em "Run". Pode rodar mais de uma vez.
alter table public.personagens add column if not exists aparencia jsonb;
alter table public.personagens drop constraint if exists personagens_aparencia_check;
alter table public.personagens add constraint personagens_aparencia_check check (aparencia is null or pg_column_size(aparencia) < 400);
grant insert (nome, classe, slot, aparencia) on public.personagens to authenticated;
