-- Etapa 17: ranking da semana da Torre do Prisma. Uma linha por personagem e por semana, com o andar mais alto.
-- Só o servidor grava. Quem está dentro do jogo pode ler. Não toca em mapa, passos nem luta.
begin;
create table if not exists public.torre (
  semana int not null,
  personagem uuid not null references public.personagens(id) on delete cascade,
  andar int not null check (andar between 1 and 999),
  nivel int not null,
  em timestamptz not null default now(),
  primary key (semana, personagem)
);
create index if not exists torre_ranking on public.torre (semana, andar desc, em);
create index if not exists torre_personagem on public.torre (personagem);

alter table public.torre enable row level security;
revoke all on public.torre from anon, authenticated;
grant select on public.torre to authenticated;
grant select, insert, update, delete on public.torre to service_role;
drop policy if exists "ver a torre" on public.torre;
create policy "ver a torre" on public.torre for select to authenticated using (true);
commit;
