-- KROMATIKE — etapa 14 (23/12/2026): chat com nome conferido. Rodar ANTES de publicar o jogo novo (b125). Pode rodar mais de uma vez.
-- Quem escreve pede ao banco; o banco põe o nome da ficha e entrega no canal "px-chat", em que o navegador só escuta.
begin;
create table if not exists public.chat_limite (
  user_id uuid primary key references auth.users (id) on delete cascade,
  saldo   numeric not null default 5,
  em      timestamptz not null default now()
);
alter table public.chat_limite enable row level security;
revoke all on public.chat_limite from public, anon, authenticated;

-- Devolve vazio quando a mensagem saiu, ou o motivo. Até 5 mensagens seguidas; depois, uma a cada 1,5 segundo por conta.
create or replace function public.px_falar(quem uuid, texto text, onde text default 'global', matiz text default 'neutro') returns text
language plpgsql security definer set search_path='' as $$
declare dono uuid := (select auth.uid()); quem_fala text; t text; s numeric;
begin
  select p.nome into quem_fala from public.personagens p where p.id=quem and p.user_id=dono;
  if quem_fala is null then return 'Personagem não encontrado.'; end if;
  -- sem quebras de linha nem caracteres invisíveis que embaralham o texto dos outros
  t := left(btrim(regexp_replace(left(coalesce(texto,''),600), '[\u0001-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]+', ' ', 'g')), 120);
  if t = '' then return 'Mensagem vazia.'; end if;
  insert into public.chat_limite(user_id) values(dono) on conflict do nothing;
  select least(5, l.saldo + greatest(0, extract(epoch from clock_timestamp()-l.em)) / 1.5) into s from public.chat_limite l where l.user_id=dono for update;
  if s < 1 then return 'Você está mandando mensagens rápido demais. Espere um pouco.'; end if;
  update public.chat_limite set saldo=s-1, em=clock_timestamp() where user_id=dono;
  perform realtime.send(jsonb_build_object('id',quem,'nome',quem_fala,'texto',t,
    'cor',case when matiz in ('rubro','aureo','anil','violeta') then matiz else 'neutro' end,
    'canal',case when onde='party' then 'party' else 'global' end), 'chat', 'px-chat', true);
  return null;
end $$;
revoke all on function public.px_falar(uuid,text,text,text) from public, anon;
grant execute on function public.px_falar(uuid,text,text,text) to authenticated;

-- Só leitura: sem regra de gravação, nenhum navegador consegue mandar nada direto neste canal.
drop policy if exists "ouvir o chat" on realtime.messages;
create policy "ouvir o chat" on realtime.messages for select to authenticated
  using (realtime.topic() = 'px-chat' and extension = 'broadcast');
commit;
