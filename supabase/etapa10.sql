-- KROMATIKE — etapa 10: pergunta secreta para trocar a senha esquecida.
-- Cole no SQL Editor do projeto Supabase e clique em "Run". Pode rodar mais de uma vez.
-- Só o servidor (service_role) lê e grava: o navegador não tem nenhum acesso a esta tabela.
create table if not exists public.recuperacao (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text not null unique,
  pergunta   text not null,
  sal        text not null,
  resposta   text not null,               -- embaralhada (PBKDF2), nunca o texto
  tentativas int  not null default 0,
  livre_em   timestamptz not null default now()
);
alter table public.recuperacao enable row level security;
revoke all on public.recuperacao from anon, authenticated;
grant select, insert, update, delete on public.recuperacao to service_role;
