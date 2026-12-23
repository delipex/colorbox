-- KROMATIKE — etapa 13 (23/12/2026): segurança, parte 2. Rodar DEPOIS que o jogo novo (b124 em diante) estiver no ar.
-- O navegador deixa de ler a ficha completa dos outros: sobra só o que aparece no mapa e no ranking.
begin;
revoke all on public.personagens from public, anon;
revoke select, truncate, references, trigger, delete on public.personagens from authenticated;
grant select (id, nome, classe, nivel, xp, x, y, zona, slot, aparencia, matizes, profissoes, visto_em) on public.personagens to authenticated;
commit;
