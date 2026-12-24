-- Etapa 16: nick só com letras sem acento, de 5 a 14, primeira maiúscula e o resto minúsculo. Vale para nomes novos e antigos.
begin;

-- arruma o que a pessoa digitar (a versão antiga do jogo também passa por aqui)
create or replace function public.px_arrumar_nome() returns trigger language plpgsql set search_path = '' as $$
begin
  new.nome := pg_catalog.regexp_replace(pg_catalog.translate(coalesce(new.nome,''),
    'ÀÁÂÃÄÅàáâãäåÈÉÊËèéêëÌÍÎÏìíîïÒÓÔÕÖòóôõöÙÚÛÜùúûüÇçÑñÝýÿ',
    'AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNnYyy'), '[^A-Za-z]', '', 'g');
  new.nome := pg_catalog.upper(pg_catalog.left(new.nome, 1)) || pg_catalog.lower(pg_catalog.substr(new.nome, 2));
  return new;
end $$;
revoke all on function public.px_arrumar_nome() from public, anon, authenticated;

alter table public.personagens drop constraint if exists personagens_nome_valido;
alter table public.personagens drop constraint if exists personagens_nome_check;
drop trigger if exists px_arrumar_nome on public.personagens;
create trigger px_arrumar_nome before insert or update of nome on public.personagens for each row execute function public.px_arrumar_nome();

-- o nick do Lucas perdeu a última letra no limite antigo de 12
update public.personagens set nome = 'Lucaslivraria' where id = '8eb875a9-cbbe-49bb-90d4-d45e7854baf6' and nome = 'LUCASLIVRARI';
update public.personagens set nome = nome where nome !~ '^[A-Z][a-z]{4,13}$';
alter table public.personagens add constraint personagens_nome_valido check (nome ~ '^[A-Z][a-z]{4,13}$');

-- a lista de amigos guarda o nome junto
update public.personagens p set estado_servidor = jsonb_set(p.estado_servidor, '{amigos}', (
  select jsonb_agg(case when q.id is null then a.v else a.v || jsonb_build_object('nome', q.nome) end order by a.o)
  from jsonb_array_elements(p.estado_servidor->'amigos') with ordinality a(v, o) left join public.personagens q on q.id::text = a.v->>'id'))
where jsonb_typeof(p.estado_servidor->'amigos') = 'array' and exists (
  select 1 from jsonb_array_elements(p.estado_servidor->'amigos') a(v) join public.personagens q on q.id::text = a.v->>'id' where q.nome is distinct from a.v->>'nome');

commit;
