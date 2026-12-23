-- KROMATIKE — etapa 12 (23/12/2026): segurança, parte 1. Rodar ANTES de publicar o jogo novo. Pode rodar mais de uma vez.
-- Só acrescenta: o jogo antigo continua funcionando até a etapa 13.
begin;

-- As próprias fichas completas, só para o dono (lobby).
create or replace function public.px_minhas_fichas() returns setof public.personagens
language sql stable security definer set search_path='' as $$
  select * from public.personagens where user_id=(select auth.uid()) order by criado_em
$$;

-- Qual lugar está valendo para o próprio personagem.
create or replace function public.px_posse(quem uuid) returns text
language sql stable security definer set search_path='' as $$
  select estado_servidor->>'sessao' from public.personagens where id=quem and user_id=(select auth.uid())
$$;

-- O que se vê ao olhar outro jogador: só as peças vestidas e a subclasse. Ouro, mochila, amigos e conta ficam de fora.
create or replace function public.px_ver_jogador(quem uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',p.id,'nome',p.nome,'classe',p.classe,'nivel',p.nivel,'matizes',p.matizes,'aparencia',p.aparencia,'equipados',p.equipados,
    'inventario',jsonb_build_object('materiais','{}'::jsonb,'itens',coalesce((
      select jsonb_agg(i) from jsonb_array_elements(case when jsonb_typeof(p.inventario->'itens')='array' then p.inventario->'itens' else '[]'::jsonb end) i
      where exists(select 1 from jsonb_each_text(p.equipados) e where e.value=i->>'id')),'[]'::jsonb)),
    'estado_servidor',jsonb_build_object('ramo',p.estado_servidor->'ramo','missoes',jsonb_build_object('feitas',coalesce((
      select jsonb_object_agg(f.key,f.value) from jsonb_each(case when jsonb_typeof(p.estado_servidor#>'{missoes,feitas}')='object' then p.estado_servidor#>'{missoes,feitas}' else '{}'::jsonb end) f
      where f.key like 'despertar%'),'{}'::jsonb))))
  from public.personagens p where p.id=quem
$$;
revoke all on function public.px_minhas_fichas(), public.px_posse(uuid), public.px_ver_jogador(uuid) from public, anon;
grant execute on function public.px_minhas_fichas(), public.px_posse(uuid), public.px_ver_jogador(uuid) to authenticated;

-- Erros da pergunta secreta, contados por quem erra e não só pelo e-mail. As chaves chegam embaralhadas: nenhum IP fica guardado.
create table if not exists public.recuperacao_limite (
  chave    text primary key,
  erros    int not null default 0,
  desde    timestamptz not null default now(),
  livre_em timestamptz not null default now()
);
alter table public.recuperacao_limite enable row level security;
revoke all on public.recuperacao_limite from public, anon, authenticated;
grant select, insert, update, delete on public.recuperacao_limite to service_role;

-- Gasta uma tentativa de uma vez só (pedidos ao mesmo tempo não ganham chutes de graça).
-- quem: 5 erros = 1 hora; do 10º em diante, 24 horas. rede: 40 por dia somando todas as contas. conta: 30 por dia somando todo mundo;
-- vem nula quando o pedido sai de um aparelho em que o dono já jogou, então os erros dos outros não prendem o dono.
create or replace function public.px_tentativa(quem text, rede text, conta text) returns jsonb
language plpgsql set search_path='' as $$
declare l public.recuperacao_limite; falta timestamptz; n int; k text;
begin
  delete from public.recuperacao_limite where greatest(desde,livre_em) < now()-interval '30 days';
  foreach k in array array[quem,rede,conta] loop
    continue when k is null;
    insert into public.recuperacao_limite(chave) values(k) on conflict do nothing;
  end loop;
  perform 1 from public.recuperacao_limite where chave in (quem,rede,conta) order by chave for update;
  update public.recuperacao_limite set erros=0, desde=now() where chave in (rede,conta) and desde < now()-interval '24 hours' and livre_em <= now();
  select max(livre_em) into falta from public.recuperacao_limite where chave in (quem,rede,conta) and livre_em > now();
  if falta is not null then return jsonb_build_object('espera',ceil(extract(epoch from falta-now()))); end if;
  update public.recuperacao_limite set erros=erros+1 where chave in (quem,rede,conta);
  update public.recuperacao_limite set livre_em=now()+case when erros>=10 then interval '24 hours' else interval '1 hour' end where chave=quem and (erros=5 or erros>=10);
  update public.recuperacao_limite set livre_em=desde+interval '24 hours' where (chave=rede and erros>=40) or (chave=conta and erros>=30);
  select erros into n from public.recuperacao_limite where chave=quem;
  return jsonb_build_object('n',n);
end $$;

-- Senha trocada: derruba as entradas abertas em todos os aparelhos.
create or replace function public.px_encerrar_sessoes(dono uuid) returns void
language sql security definer set search_path='' as $$ delete from auth.sessions where user_id=dono $$;
revoke all on function public.px_tentativa(text,text,text), public.px_encerrar_sessoes(uuid) from public, anon, authenticated;
grant execute on function public.px_tentativa(text,text,text), public.px_encerrar_sessoes(uuid) to service_role;

-- O navegador grava a própria posição; só valores que existem no mapa.
alter table public.personagens drop constraint if exists personagens_lugar_check;
alter table public.personagens add constraint personagens_lugar_check check (x between 0 and 199 and y between 0 and 199 and zona ~ '^[a-z0-9_]{2,40}$');
commit;
