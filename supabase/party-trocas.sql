begin;
create table if not exists public.prizmax_salas (
 id uuid primary key, versao integer not null default 1, dados jsonb not null,
 expira timestamptz not null default now()+interval '30 minutes'
);
alter table public.prizmax_salas enable row level security;
revoke all on public.prizmax_salas from public,anon,authenticated;
grant select,insert,update,delete on public.prizmax_salas to service_role;
create index if not exists prizmax_expira on public.prizmax_salas(expira);
alter table public.personagens add column if not exists revisao_px bigint not null default 0;
create or replace function public.px_revisar() returns trigger language plpgsql set search_path='' as $$
begin new.revisao_px:=old.revisao_px+1; return new; end $$;
drop trigger if exists px_revisar on public.personagens;
create trigger px_revisar before update of inventario,equipados,estado_servidor,nivel,xp,profissoes,matizes,pontos_livres on public.personagens
for each row execute function public.px_revisar();
create or replace function public.px_salvar(sala uuid, versao_atual int, conteudo jsonb, fichas jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare f jsonb; p public.personagens;
begin
 if sala is not null then
   if versao_atual=0 then
     delete from public.prizmax_salas where expira<now();
     insert into public.prizmax_salas(id,dados) values(sala,conteudo);
   else
     update public.prizmax_salas set dados=conteudo,versao=versao+1,
       expira=now()+case when conteudo ? 'fim' then interval '5 minutes' else interval '30 minutes' end
     where id=sala and versao=versao_atual and expira>now();
     if not found then raise exception 'Conflito de sala'; end if;
   end if;
 end if;
 for f in select value from jsonb_array_elements(fichas) order by value->>'id' loop
   p:=jsonb_populate_record(null::public.personagens,f);
   update public.personagens t set inventario=p.inventario,equipados=p.equipados,estado_servidor=p.estado_servidor,
   nivel=p.nivel,xp=p.xp,matizes=p.matizes,pontos_livres=p.pontos_livres,profissoes=p.profissoes,
   zona=coalesce(p.zona,t.zona),x=coalesce(p.x,t.x),y=coalesce(p.y,t.y)
   where t.id=p.id and t.user_id=p.user_id and t.revisao_px=p.revisao_px;
   if not found then raise exception 'Conflito de personagem'; end if;
 end loop;
end $$;
revoke all on function public.px_salvar(uuid,integer,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.px_salvar(uuid,integer,jsonb,jsonb) to service_role;
commit;