# PLANO DE CONTINUAÇÃO — KROMATIKE

Status atual: **Tudo publicado em produção** (`main` no GitHub Pages + Edge Function `jogo` no Supabase).

## Já concluído e no ar
- [x] **Etapa 1 — Expansão Nv 50–60 & Mapas Vivos** — 19 zonas, 3 dungeons endgame, 4 sub-zonas de fauna por mapa aberto (+45% monstros), nome da sub-zona no HUD, Técnica III (Nv 58), sem respawn em dungeons.
- [x] **Etapa 2 — Arsenal PX (880 itens), Raridades Reais & 12 Runas** — Itens neutros com engaste/remoção na bigorna, escala real por raridade (`Comum` a `Mítico`), Épico só Nv 30+, Lendário/Mítico Nv 40+, conjuntos Nv 55+ exclusivamente Épico+, Boss Raid 100% drop livre, Compêndio atualizado e bags existentes ajustadas.
- [x] **Etapa 2.5 (parcial) — Customização, Ícones & UI** — 12 tons de pele, 16 cores e 10 estilos de cabelo, roupa base da Tecelã/Tecelão refeita, 116 ícones 3D únicos de skills, árvore de ramificação no topo, paredes de dungeon texturizadas, portais maiores, saídas no minimapa/mapa, árvores maiores, só profissão Minerador, nomes 5–12 alfanuméricos.
- [x] **Etapa 3 — Party Síncrona, Minichefes, Boss Raids Gigantes & Rede** — Combate em grupo sincronizado na Edge Function `jogo`, IA multi-alvo, transparência de sprites em combate (`hover` + tecla `T`), ocultação de externos na arena, Minichefes vagantes, Boss Raids gigantes (`2.1x+`, 27k–62k HP) separadas das dungeons, Realtime por zona (`px-mapa-<zona>`), Chat de Party e aba local `Chat | Loot`.
- [x] **Etapa 4 — Trade Atômico** — Convite, oferta, confirmação mútua e gravação atômica na Edge Function `jogo`.
- [x] **Balanceamento & Matemática de Combate** — Escala enxuta de atributos/refino (`+8%/nv`), energia melee base `9`, HP base maior, Bosses 10k+, curva de XP longa, dificuldade progressiva, Anti-Crítico, imunidades temáticas por arquétipo, Tenacidade em Raids e identidade própria para Sangramento (`-30%` cura), Queimadura (`-10%` def) e Veneno (ignora escudo).

## Realmente pendente (confirmar o que você ainda quer)
- [ ] **Reforma visual das 4 classes e subclasses** *(criar página de prévia para você aprovar antes de aplicar no jogo)*.
- [ ] **Ajuste/compensação nos personagens > Nv 30** *(reduzir 10 níveis + entregar na bag Elixir `+10% XP por 3h` + Elmo Lendário de Pato Amarelo Nv 40 com `+10% vida`, `+4% matiz`, sem conjunto)*.
