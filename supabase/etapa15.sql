-- KROMATIKE — etapa 15 (23/12/2026): convites de Party e de troca com nome conferido. Rodar DEPOIS da 14 e ANTES de publicar o b126.
-- Usa o mesmo canal "px-chat". Passos, mapa, chamada de dungeon e luta não passam por aqui.
begin;
alter table public.chat_limite add column if not exists saldo_grupo numeric not null default 12, add column if not exists em_grupo timestamptz not null default now();

-- Devolve vazio quando saiu, ou o motivo. Até 12 avisos seguidos; depois, um por segundo por conta.
create or replace function public.px_grupo(quem uuid, para uuid[], tipo text, sala uuid default null, membros jsonb default null) returns text
language plpgsql security definer set search_path='' as $$
declare dono uuid := (select auth.uid()); p public.personagens; s numeric; alvo uuid;
begin
  select * into p from public.personagens x where x.id=quem and x.user_id=dono;
  if p.id is null then return 'Personagem não encontrado.'; end if;
  if tipo is null or tipo not in ('convite','aceite','sync_party','sair','voltei','troca') or para is null or cardinality(para) not between 1 and 3
    or (membros is not null and (tipo<>'sync_party' or jsonb_typeof(membros)<>'array' or pg_column_size(membros)>2000)) then return 'Pedido inválido.'; end if;
  insert into public.chat_limite(user_id) values(dono) on conflict do nothing;
  select least(12, l.saldo_grupo + greatest(0, extract(epoch from clock_timestamp()-l.em_grupo))) into s from public.chat_limite l where l.user_id=dono for update;
  if s < 1 then return 'Muitos convites seguidos. Espere um pouco.'; end if;
  update public.chat_limite set saldo_grupo=s-1, em_grupo=clock_timestamp() where user_id=dono;
  foreach alvo in array para loop
    perform realtime.send(jsonb_strip_nulls(jsonb_build_object('tipo',tipo,'de',p.id,'para',alvo,'nome',p.nome,'nivel',p.nivel,'classe',p.classe,'zona',p.zona,'sala',sala,'membros',membros)), 'grupo', 'px-chat', true);
  end loop;
  return null;
end $$;
revoke all on function public.px_grupo(uuid,uuid[],text,uuid,jsonb) from public, anon;
grant execute on function public.px_grupo(uuid,uuid[],text,uuid,jsonb) to authenticated;
commit;
