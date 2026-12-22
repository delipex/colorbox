# PLANO DE CONTINUAÇÃO — PRIZMAX

Status atual: `main` + Etapa 1 + ajustes de combate/dungeon/catálogo prontos localmente (aguardando publicação no GitHub/Supabase quando você aprovar).

## Já concluído
- [x] **Etapa 1 — Variantes Raras Endgame & Cidades/Mapas Nv 50–60** (19 zonas, 50 monstros, 22 missões, 3 masmorras temáticas, elites na Serra/Núcleo, Técnica III Nv 58).
- [x] **Limpeza do banco (Etapa 5)** — Removidas contas de teste, sem personagem e GM Nv 50 (preservados os 6 jogadores reais).
- [x] **Escalonamento de DoTs, Curas e Passivas** — Veneno, sangramento, queimaduras, brasas, chamas, armadilhas, invocações, regeneração e curas agora crescem com nível, equipamento e matiz.
- [x] **Sem respawn em Dungeons** — Monstros e veios derrotados/minerados não voltam na mesma incursão; só ao sair/finalizar e entrar de novo.
- [x] **Ajuste de tamanho de raridades/entidades + Catálogo de Itens + Índice de Código** (`arte/catalogo-itens.html`, `docs/catalogo-itens.md`, `MAPA_CODIGO.md`).

## Fila pendente

- [ ] **Etapa 2 — Organização de Drops, Itens Generalistas & Sistema de Runas**
  - Tabelas de drops organizadas por masmorra + drops Mítico/Lendário com cor aleatória em chefes Nv 40+.
  - Itens generalistas de raid/chefe com engaste de **Runas** (atributos + tingimento de cor do item).
  - Atualizar Compêndio e UI da bolsa para exibir/engastar runas.

- [ ] **Etapa 2.5 — Customização & Reforma Visual de Classes/Subclasses *(⚠️ Mostrar prévia para aprovação antes de aplicar no jogo)***
  - Mais estilos de cabelo, mais cores de cabelo e mais tons de pele na criação de personagem.
  - Revisão e melhoria visual dos sprites das 4 classes e subclasses (prévia em página de aprovação antes de entrar no jogo).

- [ ] **Etapa 3 — Batalhas em Grupo Síncronas, Minichefes, Boss Raids (3+) & Otimização de Rede**
  - Combate por turnos em grupo realmente sincronizado na Edge Function `jogo`.
  - Minichefes vagantes e Boss Raids espalhados pelos mapas.
  - Otimização de Realtime por zona (`mundo:<zona>`) e redução de polling no banco para suportar mais jogadores simultâneos no Free Tier.

- [ ] **Etapa 4 — Troca de Itens entre Jogadores (Trade)**
  - Convite, oferta com confirmação mútua e gravação atômica na Edge Function `jogo`.
