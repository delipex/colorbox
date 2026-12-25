-- Etapa 18: "O reino recupera a cor", a meta da semana de todos os jogadores juntos.
-- Uma linha por personagem e por semana, com o total de pinceladas dele. Só o servidor grava.
-- Quem está dentro do jogo lê só a soma e os cinco primeiros, por px_reino. Não toca em mapa, passos nem luta.
begin;

create table if not exists public.reino (
  semana int not null,
  personagem uuid not null, -- sem ligação com a ficha: excluir um personagem não apaga o que ele já pintou
  pontos int not null check (pontos between 1 and 5000),
  em timestamptz not null default now(),
  primary key (semana, personagem)
);
-- a meta fica guardada na primeira pincelada da semana, para não mudar no meio
create table if not exists public.reino_semanas (
  semana int primary key,
  meta int not null check (meta > 0)
);
alter table public.reino enable row level security;
alter table public.reino_semanas enable row level security;
revoke all on public.reino, public.reino_semanas from anon, authenticated;
grant select, insert, update, delete on public.reino, public.reino_semanas to service_role;

-- Tamanho da meta: 250 por pessoa que ajudou de verdade (30 ou mais) na semana anterior, nunca menos que 70% do que foi feito nela,
-- com mínimo de 1000. O mínimo é o mesmo de REGRAS.REINO.MINIMO.
create or replace function public.px_reino_meta(s int) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select meta from public.reino_semanas where semana = s),
    (select greatest(1000, (round(greatest(250 * count(*) filter (where pontos >= 30), 0.7 * coalesce(sum(pontos), 0)) / 50) * 50)::int)
       from public.reino where semana = s - 1)
  );
$$;

-- As últimas quatro semanas (total, quantos ajudaram e a meta) e os cinco que mais pintaram na semana s
create or replace function public.px_reino(s int) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'semana', s,
    'semanas', (select jsonb_object_agg(x.w, jsonb_build_object('t', x.t, 'p', x.p, 'meta', public.px_reino_meta(x.w))) from (
      select g.w, coalesce(sum(r.pontos), 0) as t, count(r.personagem) filter (where r.pontos >= 30) as p
        from generate_series(s - 3, s) as g(w) left join public.reino r on r.semana = g.w group by g.w) x),
    'top', (select coalesce(jsonb_agg(jsonb_build_object('nome', y.nome, 'classe', y.classe, 'nivel', y.nivel, 'pontos', y.pontos) order by y.pontos desc, y.em), '[]'::jsonb) from (
      select p.nome, p.classe, p.nivel, r.pontos, r.em from public.reino r join public.personagens p on p.id = r.personagem
       where r.semana = s order by r.pontos desc, r.em limit 5) y)
  );
$$;

-- n é o total da pessoa na semana, não uma soma: repetir o envio não conta duas vezes
create or replace function public.px_reino_somar(s int, quem uuid, n int, atual int) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.reino_semanas (semana, meta) values (s, public.px_reino_meta(s)) on conflict do nothing;
  insert into public.reino as r (semana, personagem, pontos) values (s, quem, n)
    on conflict (semana, personagem) do update set pontos = greatest(r.pontos, excluded.pontos), em = now();
  return public.px_reino(atual);
end $$;

revoke all on function public.px_reino_meta(int), public.px_reino(int), public.px_reino_somar(int, uuid, int, int) from public, anon, authenticated;
grant execute on function public.px_reino(int) to authenticated, service_role;
grant execute on function public.px_reino_meta(int), public.px_reino_somar(int, uuid, int, int) to service_role;
commit;
