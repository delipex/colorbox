-- KROMATIKE — etapa 7: nível máximo 50 e até 2 personagens por conta.
-- Cole tudo isto no SQL Editor do projeto Supabase e clique em "Run". NÃO rode de novo: o jogo já aceita nível 60 e 4 personagens, e isto voltaria os limites antigos.

-- 1. Nível máximo passa de 20 para 50
alter table public.personagens drop constraint if exists personagens_nivel_check;
alter table public.personagens add constraint personagens_nivel_check check (nivel between 1 and 50);

-- 2. Até 2 personagens por conta: cada um ocupa uma vaga (1 ou 2)
alter table public.personagens add column if not exists slot smallint not null default 1;
alter table public.personagens drop constraint if exists personagens_slot_check;
alter table public.personagens add constraint personagens_slot_check check (slot in (1, 2));
alter table public.personagens drop constraint if exists personagens_user_id_key;
drop index if exists personagens_user_slot;
create unique index personagens_user_slot on public.personagens (user_id, slot);

-- 3. Região do mundo onde o personagem está
alter table public.personagens add column if not exists zona text not null default 'clareira';
