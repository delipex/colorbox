-- KROMATIKE — etapa 6: só o servidor grava progresso.
-- Pode rodar mais de uma vez sem problema.

-- Estado que só o servidor usa: luta em andamento, recarga de monstros e veios.
alter table public.personagens
  add column if not exists estado_servidor jsonb not null default '{}'::jsonb;

-- O navegador perde o direito de gravar qualquer coluna...
revoke insert, update, delete on public.personagens from anon, authenticated;

-- ...menos o mínimo: criar o personagem (nome e classe) e atualizar a posição no mapa.
grant insert (nome, classe) on public.personagens to authenticated;
grant update (x, y) on public.personagens to authenticated;

-- A função do servidor usa a chave secreta (service_role), que continua podendo gravar tudo.
