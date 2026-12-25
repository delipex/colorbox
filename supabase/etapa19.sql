-- KROMATIKE — etapa 19 (25/12/2026): luta em grupo entregue pronta pelo servidor. Rodar ANTES de publicar o jogo novo (b148).
-- Pode rodar mais de uma vez. Só acrescenta uma permissão de leitura: não muda tabela nem dado de ninguém.
begin;
-- Quem pergunta está convidado para esta luta?
create or replace function public.px_na_luta(topico text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from public.prizmax_salas s
    join public.personagens p on p.user_id = (select auth.uid()) and s.dados->'convites' ? p.id::text
    where s.expira > now() and s.id = case
      when topico ~ '^px-luta-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then substr(topico, 9)::uuid end
  )
$$;
revoke all on function public.px_na_luta(text) from public, anon;
grant execute on function public.px_na_luta(text) to authenticated;

-- Só leitura: sem regra de gravação, nenhum navegador consegue mandar jogada por este canal.
drop policy if exists "ouvir a luta em grupo" on realtime.messages;
create policy "ouvir a luta em grupo" on realtime.messages for select to authenticated
  using (extension = 'broadcast' and realtime.topic() like 'px-luta-%' and public.px_na_luta(realtime.topic()));
commit;
