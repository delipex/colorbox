-- Execute uma vez com a função jogo atualizada. O histórico fica fora da API pública.
begin;
set local lock_timeout = '5s';
create schema if not exists px_privado;
revoke all on schema px_privado from public, anon, authenticated;
create table if not exists px_privado.bolsas_v1(
  personagem uuid primary key, inventario jsonb not null, equipados jsonb, criado timestamptz default now()
);
revoke all on px_privado.bolsas_v1 from public, anon, authenticated;
do $m$
declare
  p record; i jsonb; j jsonb; lista jsonb; base jsonb; attrs jsonb;
  cor text; chave text; bonus numeric; potencia int; total int:=0; mudados int:=0;
begin
  for p in select id,inventario,equipados,estado_servidor from public.personagens
    where exists(select 1 from jsonb_array_elements(inventario->'itens') as t(it)
      where left(it->>'id',4)='drp_' and not(it ?| array['codigo','receita','reliquia','generalista']))
    order by id for update
  loop
    if coalesce((p.estado_servidor#>>'{combate,inicio}')::bigint,0)>extract(epoch from now())*1000-1800000 then
      raise exception 'Combate recente. Tente novamente após a partida.';
    end if;
    insert into px_privado.bolsas_v1(personagem,inventario,equipados) values(p.id,p.inventario,p.equipados);
    lista:='[]'::jsonb;
    for i in select it from jsonb_array_elements(p.inventario->'itens') with ordinality as t(it,n) order by n
    loop
      j:=i;
      if left(i->>'id',4)='drp_' and not(i ?| array['codigo','receita','reliquia','generalista']) then
        if i ?| array['runa','baseEngaste'] then raise exception 'Engaste inesperado'; end if;
        cor:=coalesce(i->>'matiz',i->>'cor',i#>>'{visual,cor}','neutro');
        if cor not in ('rubro','aureo','anil','violeta','neutro','') then raise exception 'Cor desconhecida'; end if;
        potencia:=greatest(5,(i#>>'{atributos,matiz}')::int);
        base:=coalesce(i->'atributos','{}'::jsonb)-'matiz';
        attrs:=base;
        j:=(i-array['matiz','cor','conjunto'])||jsonb_build_object(
          'nome',regexp_replace(i->>'nome',' (de Brasaforte|de Solária|da Maré|de Vespéria)( |$)',' do Vazio\2'),
          'generalista',true,'baseEngaste',base,'potenciaRuna',potencia);
        if cor in ('rubro','aureo','anil','violeta') then
          chave:=case cor when 'rubro' then 'dano' when 'aureo' then 'vida' when 'anil' then 'reducao' else 'critico' end;
          bonus:=case cor when 'rubro' then 0.04 when 'aureo' then 32 else 0.03 end;
          attrs:=base||jsonb_build_object('matiz',potencia,chave,coalesce((base->>chave)::numeric,0)+bonus);
          j:=j||jsonb_build_object('matiz',cor,'cor',cor,'runa','runa_'||cor);
        else cor:='neutro';
        end if;
        if jsonb_typeof(j->'visual')='object' then j:=jsonb_set(j,'{visual,cor}',to_jsonb(cor)); end if;
        j:=jsonb_set(j,'{atributos}',attrs);
        if j is null or (j-array['matiz','cor','conjunto','runa','potenciaRuna','baseEngaste','generalista','atributos','nome','visual'])
          is distinct from (i-array['matiz','cor','conjunto','atributos','nome','visual']) then raise exception 'Peça divergente'; end if;
        total:=total+1;
      end if;
      lista:=lista||jsonb_build_array(j);
    end loop;
    if jsonb_array_length(lista)<>jsonb_array_length(p.inventario->'itens') then raise exception 'Quantidade divergente'; end if;
    update public.personagens set inventario=jsonb_set(p.inventario,'{itens}',lista) where id=p.id;
    mudados:=mudados+1;
  end loop;
  if total<>0 and (total<>50 or mudados<>4) then raise exception 'Escopo mudou. % itens em % bolsas',total,mudados; end if;
end $m$;
select count(*) as bolsas_com_backup from px_privado.bolsas_v1;
commit;
