-- Etapa 11 (23/12/2026): curva de XP nova (60 h até o Nv 60).
-- 1) o banco passa a aceitar até o Nv 60 (antes parava no 50, embora o jogo vá até o 60);
-- 2) uma vez só: 1 nível de presente para cada personagem (+3 pontos), com a mesma porcentagem da barra na tabela nova.
-- Tudo ou nada. Rodar de novo não faz nada: se o limite já for 60, para com aviso.
do $$
declare
  velha int[] := array[104,248,392,536,680,992,1304,1616,2217,2240,2896,3552,4366,5229,6210,7800,10000,11000,12100,12200,14400,14500,17300,19800,19900,26100,30800,31000,41800,41900,53600,54400,68700,77600,78200,98600,100000,126500,128000,146500,157500,159000,180500,194000,208500,210500,240000,241500,273500,318000,359000,413000,470500,537000,596000,669000,683000,820000,833000];
  nova  int[] := array[100,240,385,535,705,930,1210,1545,1930,2370,2890,3520,4280,5200,6270,7500,8760,10060,11410,12910,14610,16460,18460,20610,22960,25510,28260,31260,34510,38060,41910,46110,50660,55660,61060,66960,73360,80360,87960,96260,105360,115260,126060,137860,150760,164760,180060,196760,214960,234860,256360,279860,305860,333860,364860,398360,435360,475360,519360];
begin
  if exists (select 1 from pg_constraint where conrelid='public.personagens'::regclass
             and conname='personagens_nivel_check' and pg_get_constraintdef(oid) like '%60%') then
    raise exception 'Etapa 11 já foi aplicada.';
  end if;
  alter table public.personagens drop constraint if exists personagens_nivel_check;
  alter table public.personagens add constraint personagens_nivel_check check (nivel between 1 and 60);
  update public.personagens set
    xp = case when nivel + 1 >= 60 then 0
              else floor(least(xp::numeric / velha[nivel], 0.99) * nova[nivel + 1])::int end,
    pontos_livres = pontos_livres + 3,
    nivel = nivel + 1
  where nivel < 60;
end $$;
select nome, nivel, xp, pontos_livres from public.personagens order by nivel desc, xp desc;
