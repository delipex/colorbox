-- Reino sem cores — banco de dados da etapa 2
-- Cole tudo isto no SQL Editor do seu projeto Supabase e clique em "Run".

create table if not exists public.personagens (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  nome       text not null unique check (char_length(nome) between 3 and 16 and nome ~ '^[A-Za-zÀ-ÿ0-9_ ]+$'),
  classe     text not null check (classe in ('guardiao', 'lamina', 'atirador', 'tecelao')),
  x          int  not null default 28,
  y          int  not null default 28,
  criado_em  timestamptz not null default now()
);

alter table public.personagens enable row level security;

-- Qualquer jogador logado pode ver os personagens (para mostrar nomes).
drop policy if exists "ver personagens" on public.personagens;
create policy "ver personagens" on public.personagens
  for select to authenticated using (true);

-- Cada um só cria o próprio personagem.
drop policy if exists "criar o proprio" on public.personagens;
create policy "criar o proprio" on public.personagens
  for insert to authenticated with check (user_id = (select auth.uid()));

-- Cada um só altera o próprio personagem.
drop policy if exists "alterar o proprio" on public.personagens;
create policy "alterar o proprio" on public.personagens
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Etapas 4 e 5
alter table public.personagens
  add column if not exists nivel         int   not null default 1  check (nivel between 1 and 20),
  add column if not exists xp            int   not null default 0  check (xp >= 0),
  add column if not exists pontos_livres int   not null default 0  check (pontos_livres >= 0),
  add column if not exists matizes       jsonb not null default '{}'::jsonb,
  add column if not exists inventario    jsonb not null default '{"materiais": {}, "itens": []}'::jsonb,
  add column if not exists equipados     jsonb not null default '{}'::jsonb,
  add column if not exists profissoes    jsonb not null default '{"minerador": {"nivel": 1, "xp": 0}, "ferreiro": {"nivel": 1, "xp": 0}}'::jsonb;

-- Etapa 6
-- Estado que só o servidor usa: luta em andamento, recarga de monstros e veios.
alter table public.personagens
  add column if not exists estado_servidor jsonb not null default '{}'::jsonb;

-- O navegador perde o direito de gravar qualquer coluna...
revoke insert, update, delete on public.personagens from anon, authenticated;

-- ...menos o mínimo: criar o personagem (nome e classe) e atualizar a posição no mapa.
grant insert (nome, classe) on public.personagens to authenticated;
grant update (x, y) on public.personagens to authenticated;

-- A função do servidor usa a chave secreta (service_role), que continua podendo gravar tudo.
