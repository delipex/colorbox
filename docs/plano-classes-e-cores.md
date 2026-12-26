# KROMATIKE: plano de classes, subclasses e elementos (versão 8, no jogo)

Gerado por `node docs/arvores-dados.js`. Não editar aqui: mudar os dados e gerar de novo. Versão para ler: `docs/arvores.html`.

**Situação em 22/12/2026:** aprovado e aplicado nas 4 classes, com as 144 imagens. **Aplicado sem teste, a pedido do Felipe: os testes ficam para quando ele pedir.** Os 11 reforços da versão 8 (Violeta do Arquimago, Anil do Guardião da Caça e Violeta do Olho de Falcão) também não foram medidos. A versão 1 (pintar skills) foi recusada e está em `git stash`.

## Decidido pelo Felipe
- Cada classe tem 2 subclasses no nível 20, e cada uma evolui no nível 50.
- A subclasse limita o personagem a 2 elementos, que são os das habilidades dela.
- Subclasse meio a meio: o jogador pode usar um elemento, o outro ou os dois, com skills mistas.
- Cada skill tem elemento fixo e mecânica própria. Cada elemento se comporta de um jeito.

## Como ficou
- Base com 4 skills neutras e 1 de cada elemento. Ao escolher a subclasse ficam as neutras e as dos 2 elementos dela, e as outras 2 fecham.
- Cada subclasse tem 14 skills: 5 de um elemento, 5 do outro e 4 mistas (níveis 30, 41, 57 e 60).
- Com um elemento só já dá para encher a barra: 5 da subclasse e 2 da base.
- Skill mista soma a cor mais forte inteira e 60% da outra. Por isso dividir pontos não prejudica.
- Os 2 elementos da subclasse sempre têm sinergia (+6%), em qualquer par.
- Toda skill com cor sai no máximo 1 vez por turno. Só os golpes neutros básicos repetem.

## Consertos na conta do jogo (o "hoje" abaixo é o jogo antes desta versão)
- Postura de Guarda: hoje multiplica a vida duas vezes (nível 60: 422 de escudo contra golpe de 85). Passa a 8% da vida.
- Runa de Escudo: mesmo defeito. Passa a 12% da vida.
- Destruidor: a passiva de +25% em alvo abaixo de 40% de vida está escrita, mas nunca foi programada.
- Energia do monstro: ele só ataca 1 vez por turno, então tirar energia quase não muda o golpe. O frio passa a tirar também 10% da força.
- Monstros batem igual até o nível 10 e sobem aos poucos até o 40: comum +40%, minichefe +25%, chefe +15%.
- Cura e escudo próprios de chefe e minichefe caem aos poucos até a metade no nível 40. Hoje alguns se recuperam mais rápido do que o Guardião e o Tecelão batem, e a luta não acaba.
- Invisível: hoje nenhum chefe te acerta. Passa a esconder só de quem está a mais de 2 casas. De perto, o golpe sai 30% mais fraco.
- Raid com 3 ou 4 jogadores: bate até 80% mais forte e o golpe especial também pega quem está a até 2 casas do alvo. Hoje só um jogador apanha, e tanque e curandeiro não fazem falta.
- Mestre das Lâminas: sai o roubo de vida da passiva (hoje 12%). Ele se curava quase tanto quanto apanhava.
- Execução (Cumprir a sentença): deixa de derrubar chefe na hora.
- Custo em vida passa a ser porcentagem. Número fixo não pesava nada no nível 60.

## Ferramentas
docs/prototipo/numeros.js é a tabela. montar.js grava as skills em src/regras.js (depois, rodar `node supabase/montar-funcao.js`). arte/skills/todas.js desenha as imagens. medir.js (comuns, minis e chefes), chefes.js (chefe a chefe), grupo.js (raids em grupo) e valeskill.js (valor de cada skill) medem.
- Depois do nível 60 são 20 skills para escolher 6. No total, 160 skills e 160 imagens.
- Pontos de cor: livres nos 4 elementos até o 20. Na escolha, os pontos dos elementos que fecharam voltam. Depois, a divisão é entre os 2 elementos.

## Elementos
- **Rubro (Brasa):** Explode. Brasas queimam a cada turno. Com 5, explodem, e quem está em volta leva 60% da explosão. Dano rápido, em grupo. Algumas skills gastam a sua própria vida.
- **Áureo (Selo):** Escolhe e protege. Só um inimigo fica selado por vez, e você bate 15% mais nele. Algumas skills quebram o selo em troca de escudo ou dano. Foco em um alvo e sobrevivência.
- **Anil (Frio):** Controla o tabuleiro. Cada frio tira 1 de energia e 10% da força do golpe. Com 3, congela: o alvo perde o turno e fica 2 turnos sem poder congelar. Chefe congelado bate pela metade. Pouco dano, muito controle.
- **Violeta (Veneno):** Desgasta e engana. As doses somam até 10, ignoram escudo e não somem sozinhas. Inimigo imune passa a sofrer metade. Também teleporta e cria cópias. Dano lento em alvo forte, e difícil de ser pego.

## Reações do nível 50
- **Purgação (Rubro + Áureo):** Quando brasas explodem num alvo selado, você cura 2% da vida.
- **Vapor (Rubro + Anil):** Fogo e frio no mesmo alvo soltam vapor: ele perde 2 de alcance e bate 15% mais fraco.
- **Febre (Rubro + Violeta):** Quando brasas explodem, o veneno do alvo se espalha para os vizinhos.
- **Cristal (Áureo + Anil):** Congelar um alvo selado dá a você escudo de 12% da vida.
- **Eclipse (Áureo + Violeta):** Se o selado morrer, o selo e o veneno pulam para o inimigo mais perto.
- **Pântano (Anil + Violeta):** Cada frio que você aplica também vira 1 dose de veneno.

## Lâmina
Rápida, ataca pelas costas.

### Base
| Nível | Skill | Elemento | O que faz | Números |
|---|---|---|---|---|
| 1 | Corte | Neutra | Golpe forte, melhor pelas costas | 3 energia · pode repetir · alcance 1 · dano 10 a 14 |
| 1 | Avanço | Neutra | Surge nas costas do inimigo | 2 energia · 1 vez por turno · alcance 1 a 4 · dano 5 a 8 |
| 1 | Corte em brasa | Rubro | Golpe que deixa 2 brasas | 3 energia · 1 vez por turno · alcance 1 · dano 9 a 12 |
| 1 | Ferida marcada | Áureo | Corte leve que sela o alvo | 3 energia · 1 vez por turno · alcance 1 · dano 10 a 14 |
| 1 | Corte gelado | Anil | Corte leve que deixa 2 de frio | 3 energia · 1 vez por turno · alcance 1 · dano 9 a 12 |
| 1 | Passo sombrio | Violeta | Teleporta até 4 casas, e o próximo golpe leva 2 doses | 2 energia · 1 vez por turno · alcance 1 a 4 |
| 4 | Faca em brasa | Rubro | Arremessa uma faca que deixa 1 brasa | 2 energia · 1 vez por turno · alcance 1 a 3 · dano 6 a 9 |
| 8 | Redemoinho | Neutra | Acerta todos em volta | 4 energia · pode repetir · em volta · dano 10 a 15 |
| 10 | Rasteira gelada | Anil | O alvo não anda no próximo turno e fica com 1 de frio | 3 energia · espera 2 turnos · alcance 1 · dano 11 a 14 |
| 12 | Postura de luz | Áureo | Ganha escudo e o próximo golpe sai 25% mais forte | 2 energia · espera 2 turnos · escudo 11 a 16 |
| 14 | Aparar | Neutra | O próximo golpe vem 40% mais fraco e parte dele volta | 2 energia · espera 2 turnos |
| 16 | Mordida sombria | Violeta | Deixa 1 dose e cura você por parte do dano | 3 energia · 1 vez por turno · alcance 1 · dano 15 a 20 |

### Duelista, depois Mestre das Lâminas (Rubro + Áureo)
Escolhe um inimigo, incendeia e finaliza de frente.

| Nível | Skill | Elemento | O que faz | Números |
|---|---|---|---|---|
| 20 | Estocada | Áureo | Avança em linha. No selado, o crítico é certo | 4 energia · 1 vez por turno · alcance 1 a 4 · dano 26 a 34 |
| 20 | Roda de fogo | Rubro | Gira e deixa 1 brasa em cada um em volta | 4 energia · 1 vez por turno · em volta · dano 22 a 30 |
| 24 | Lâmina acesa | Rubro | Por 2 turnos, seus golpes neutros também deixam 1 brasa | 1 energia · espera 3 turnos |
| 28 | Golpe justo | Áureo | Quebra o selo e ganha escudo | 3 energia · 1 vez por turno · alcance 1 · dano 28 a 38 · escudo 48 |
| 30 | Corte solar | Rubro + Áureo | Deixa 1 brasa. Se o alvo estiver selado, deixa 2 | 3 energia · 1 vez por turno · alcance 1 · dano 30 a 40 |
| 33 | Contragolpe | Áureo | Ganha um pouco de escudo. Quem te bater de perto apanha e fica selado | 2 energia · espera 2 turnos · escudo 14 a 19 |
| 38 | Sangue quente | Rubro | Gasta 3% da vida e ganha 5 de energia | 0 energia · espera 2 turnos |
| 41 | Cinzas sagradas | Rubro + Áureo | Por 3 turnos, o fogo no selado vira escudo para você | 1 energia · espera 3 turnos |
| 44 | Guarda do duelo | Áureo | Por 2 turnos, colado no selado, você sofre 25% menos dano dele | 2 energia · espera 3 turnos |
| 50 | Dança carmesim | Rubro | Três golpes seguidos, 1 brasa em cada | 5 energia · espera 2 turnos · alcance 1 · dano 24 a 32 por golpe |
| 50 | Cumprir a sentença | Áureo | Selado com menos de 25% de vida cai na hora. Chefe leva 50% a mais | 5 energia · espera 2 turnos · alcance 1 · dano 80 a 100 |
| 54 | Ferro quente | Rubro | Gasta 3 brasas do alvo, que sofre 20% a mais por 2 turnos | 3 energia · espera 2 turnos · alcance 1 · dano 47 a 64 |
| 57 | Espada do sol | Rubro + Áureo | Corta uma linha de 4 casas: 2 brasas em todos e selo no primeiro | 5 energia · espera 2 turnos · alcance 1 a 4 · dano 80 a 109 |
| 60 | Juízo em chamas | Rubro + Áureo | Explode as brasas do selado na hora e cura você por brasa | 6 energia · espera 2 turnos · alcance 1 · dano 108 a 144 |

### Sombra, depois Ceifador (Anil + Violeta)
Envenena, prende e some até o alvo cair.

| Nível | Skill | Elemento | O que faz | Números |
|---|---|---|---|---|
| 20 | Golpe peçonhento | Violeta | Aplica 3 doses de uma vez | 4 energia · 1 vez por turno · alcance 1 · dano 22 a 30 |
| 20 | Arpão de gelo | Anil | Puxa o alvo até você e deixa 1 de frio | 3 energia · 1 vez por turno · alcance 1 a 4 · dano 26 a 34 |
| 24 | Rastro de gelo | Anil | Anda até 4 casas, congela o caminho e o próximo golpe sai 50% mais forte | 2 energia · 1 vez por turno · alcance 1 a 4 |
| 28 | Duplo | Violeta | Deixa uma cópia que leva o próximo golpe | 2 energia · espera 3 turnos |
| 30 | Gelo negro | Anil + Violeta | Golpe com 1 de frio e 2 doses | 4 energia · 1 vez por turno · alcance 1 · dano 37 a 50 |
| 33 | Lâmina oculta | Violeta | Pelas costas, dobra as doses que o alvo já tem | 4 energia · 1 vez por turno · alcance 1 · dano 41 a 53 |
| 38 | Passo na neve | Anil | Desliza até 5 casas. Se parar no gelo, o próximo golpe sai 60% mais forte | 1 energia · 1 vez por turno · alcance 1 a 5 |
| 41 | Reflexo no gelo | Anil + Violeta | Teleporta até 5 casas e deixa gelo e uma cópia no lugar | 3 energia · espera 3 turnos · alcance 1 a 5 |
| 44 | Estilhaço | Anil | No congelado, bate 60% mais forte e fere os vizinhos, mas quebra o gelo | 4 energia · espera 2 turnos · alcance 1 · dano 63 a 81 |
| 50 | Dança das sombras | Violeta | Acerta em volta com 1 dose e você fica invisível | 4 energia · 1 vez por turno · em volta · dano 48 a 64 |
| 50 | Beijo do inverno | Anil | Congela na hora quem já tem frio | 4 energia · espera 3 turnos · alcance 1 a 3 · dano 69 a 89 |
| 54 | Morte anunciada | Violeta | Aplica 2 doses. Se o alvo cair em 2 turnos, você ganha 5 de energia | 3 energia · espera 3 turnos · alcance 1 a 4 · dano 34 a 47 |
| 57 | Névoa fria | Anil + Violeta | Por 2 turnos, quem fica nela leva frio e veneno. Você fica invisível | 5 energia · espera 2 turnos · alcance 4 · dano 80 a 103 |
| 60 | Ceifa | Anil + Violeta | Gasta todas as doses num golpe só, 50% mais forte no congelado | 6 energia · espera 2 turnos · alcance 1 · dano 120 a 156 |

## Guardião
Aguenta e abre caminho.

### Base
| Nível | Skill | Elemento | O que faz | Números |
|---|---|---|---|---|
| 1 | Golpe de escudo | Neutra | Bate e empurra 1 casa | 3 energia · pode repetir · alcance 1 · dano 9 a 13 |
| 1 | Muralha | Neutra | Escudo até o próximo turno | 3 energia · 1 vez por turno · escudo 14 a 19 |
| 1 | Escudo incandescente | Rubro | Empurra e deixa 2 brasas | 3 energia · 1 vez por turno · alcance 1 · dano 9 a 12 |
| 1 | Égide | Áureo | Ganha escudo e sela o primeiro que te bater | 3 energia · 1 vez por turno · escudo 12 a 16 |
| 1 | Ressaca | Anil | Puxa 2 casas e deixa 1 de frio | 3 energia · 1 vez por turno · alcance 1 a 4 · dano 9 a 12 |
| 1 | Passo do vazio | Violeta | Surge ao lado do alvo, até 5 casas, com 2 doses | 3 energia · 1 vez por turno · alcance 1 a 5 · dano 8 a 11 |
| 4 | Martelo de luz | Áureo | Golpe que sela o alvo e cura você um pouco. O Templário também cura um aliado | 3 energia · 1 vez por turno · alcance 1 · dano 10 a 14 |
| 8 | Investida | Neutra | Corre em linha reta e bate | 3 energia · 1 vez por turno · alcance 2 a 4 · dano 12 a 16 |
| 10 | Pisão em brasa | Rubro | Acerta todos em volta e deixa 1 brasa em cada um | 4 energia · 1 vez por turno · em volta · dano 13 a 17 |
| 12 | Casco de gelo | Anil | Ganha escudo e congela o chão em volta | 3 energia · espera 2 turnos · escudo 16 a 22 |
| 14 | Desafio | Neutra | O alvo bate 20% mais fraco no próximo turno e vem em você | 2 energia · 1 vez por turno · alcance 1 a 3 · dano 7 a 10 |
| 16 | Grilhão sombrio | Violeta | O alvo não anda no próximo turno e leva 1 dose | 3 energia · espera 2 turnos · alcance 1 a 3 · dano 13 a 18 |

### Templário, depois Paladino (Áureo + Anil)
Luta na frente, protege o grupo e cura batendo.

| Nível | Skill | Elemento | O que faz | Números |
|---|---|---|---|---|
| 20 | Onda | Anil | Empurra 2 casas, deixa 1 de frio e molha o chão | 3 energia · 1 vez por turno · alcance 1 a 2 · dano 25 a 33 |
| 20 | Represália | Áureo | Quebra o selo e bate também com 60% do seu escudo | 3 energia · 1 vez por turno · alcance 1 · dano 33 a 43 |
| 24 | Juramento | Áureo | Por 3 turnos, você sofre 20% menos dano e leva 40% dos golpes de aliados a até 3 casas | 2 energia · espera 3 turnos |
| 28 | Correnteza | Anil | Arrasta todos de uma linha 1 casa até você, com 1 de frio | 3 energia · 1 vez por turno · alcance 1 a 4 · dano 34 a 44 |
| 30 | Golpe glacial | Áureo + Anil | Sela o alvo e deixa 1 de frio | 3 energia · 1 vez por turno · alcance 1 · dano 41 a 55 |
| 33 | Bastião | Áureo | Escudo que devolve 60% do dano de perto | 4 energia · espera 2 turnos · escudo 58 a 77 |
| 38 | Muro de gelo | Anil | Fecha 3 casas por 2 turnos. Inimigo encostado no muro leva 1 de frio | 2 energia · espera 4 turnos · alcance 1 a 4 |
| 41 | Mão consagrada | Áureo + Anil | Cura o mais ferido, você ou aliado a até 2 casas. Quem bater nele leva 1 de frio | 3 energia · espera 3 turnos · cura 32 a 44 |
| 44 | Estandarte | Áureo | Por 3 turnos, você e aliados a até 2 casas sofrem 15% menos, batem 10% mais e recuperam vida | 3 energia · espera 4 turnos · alcance 1 a 3 |
| 50 | Absolvição | Áureo | Escudo enorme em você. Limpa os efeitos ruins seus e dos aliados a até 2 casas | 4 energia · espera 3 turnos · escudo 105 a 140 |
| 50 | Congelar | Anil | Congela na hora quem já tem frio | 4 energia · espera 3 turnos · alcance 1 a 3 · dano 71 a 91 |
| 54 | Geada | Anil | Acerta até 2 casas em volta com 1 de frio e congela o chão | 4 energia · espera 2 turnos · em volta, 2 casas · dano 71 a 93 |
| 57 | Espelho d’água | Áureo + Anil | O próximo golpe vem pela metade, volta inteiro e deixa 2 de frio | 4 energia · espera 3 turnos |
| 60 | Fortaleza de cristal | Áureo + Anil | Fere e congela em volta, somando 70% do seu escudo | 6 energia · espera 3 turnos · em volta · dano 124 a 162 |

### Vanguarda, depois Destruidor (Rubro + Violeta)
Quanto mais apanha, mais perigoso fica.

| Nível | Skill | Elemento | O que faz | Números |
|---|---|---|---|---|
| 20 | Rastro de brasas | Rubro | Investida que deixa 1 brasa e o caminho em chamas | 3 energia · 1 vez por turno · alcance 2 a 4 · dano 21 a 30 |
| 20 | Golpe do eclipse | Violeta | Troca de lugar com o alvo e deixa 2 doses | 3 energia · 1 vez por turno · alcance 1 · dano 17 a 23 |
| 24 | Escudo em chamas | Rubro | Escudo. Por 2 turnos, quem te bater de perto leva 2 brasas | 3 energia · espera 2 turnos · escudo 28 a 39 |
| 28 | Sede | Violeta | Cura você por dose que o alvo tem | 3 energia · 1 vez por turno · alcance 1 · dano 30 a 38 |
| 30 | Punho maldito | Rubro + Violeta | 1 brasa e 1 dose, em dobro se você estiver com menos de metade da vida | 3 energia · 1 vez por turno · alcance 1 · dano 39 a 49 |
| 33 | Golpe sangrento | Rubro | Gasta 3% da vida para bater muito forte | 3 energia · 1 vez por turno · alcance 1 · dano 66 a 84 |
| 38 | Véu | Violeta | Escudo. Por 2 turnos, quem te bater de perto leva 2 doses | 3 energia · espera 2 turnos · escudo 31 a 43 |
| 41 | Sangue fervente | Rubro + Violeta | Gasta 3% da vida: 1 brasa e 1 dose em todos em volta | 4 energia · 1 vez por turno · em volta · dano 57 a 75 |
| 44 | Corrente ardente | Rubro | Puxa o alvo pela corrente e deixa 2 brasas | 3 energia · 1 vez por turno · alcance 2 a 4 · dano 34 a 48 |
| 50 | Terremoto | Rubro | Acerta até 2 casas em volta com 2 brasas | 5 energia · espera 2 turnos · em volta, 2 casas · dano 85 a 107 |
| 50 | Ruína | Violeta | Cada 3 doses no alvo fazem ele sofrer 10% a mais, até 30% | 4 energia · espera 2 turnos · alcance 1 · dano 60 a 81 |
| 54 | Sangue ruim | Violeta | Aplica 2 doses e passa para o alvo os efeitos ruins que estão em você | 3 energia · espera 2 turnos · alcance 1 a 3 · dano 41 a 54 |
| 57 | Fogo-fátuo | Rubro + Violeta | Chamas em 7 casas que também envenenam, por 2 turnos | 5 energia · espera 2 turnos · alcance 3 · dano 91 a 121 |
| 60 | Fim do cerco | Rubro + Violeta | Transforma doses em brasas e bate até 50% mais com pouca vida | 6 energia · espera 2 turnos · alcance 1 · dano 146 a 191 |

## Atirador
Longe e com o terreno a favor.

### Base
| Nível | Skill | Elemento | O que faz | Números |
|---|---|---|---|---|
| 1 | Flecha | Neutra | Tiro de média distância | 3 energia · pode repetir · alcance 1 a 5 · dano 8 a 11 |
| 1 | Recuar | Neutra | Anda até 3 casas para trás | 2 energia · 1 vez por turno · alcance 1 a 3 |
| 1 | Flecha incendiária | Rubro | Deixa 1 brasa e chamas na casa | 3 energia · 1 vez por turno · alcance 1 a 5 · dano 7 a 10 |
| 1 | Flecha de luz | Áureo | Sela o alvo e cura você um pouco | 3 energia · 1 vez por turno · alcance 1 a 5 · dano 8 a 11 · cura 5 |
| 1 | Flecha gelada | Anil | Deixa 2 de frio | 3 energia · 1 vez por turno · alcance 1 a 5 · dano 8 a 11 |
| 1 | Flecha de espinho | Violeta | Aplica 2 doses | 3 energia · 1 vez por turno · alcance 1 a 5 · dano 9 a 12 |
| 4 | Salto em chamas | Rubro | Anda até 3 casas e deixa chamas onde estava | 2 energia · espera 2 turnos · alcance 1 a 3 |
| 8 | Tiro de impacto | Neutra | Empurra o alvo 2 casas | 4 energia · 1 vez por turno · alcance 2 a 5 · dano 13 a 16 |
| 10 | Flecha de sombra | Violeta | Deixa 1 dose e diminui o alcance do alvo | 3 energia · 1 vez por turno · alcance 1 a 5 · dano 11 a 15 |
| 12 | Chuva de granizo | Anil | Acerta 7 casas e deixa 1 de frio em cada alvo | 4 energia · espera 2 turnos · alcance 2 a 5 · dano 13 a 17 |
| 14 | Tiro preciso | Neutra | Tiro forte, só de longe | 5 energia · 1 vez por turno · alcance 3 a 6 · dano 24 a 31 |
| 16 | Luz da caçada | Áureo | Cura você um pouco e o próximo tiro sai 30% mais forte | 2 energia · espera 2 turnos · cura 10 a 15 |

### Caçador, depois Guardião da Caça (Rubro + Anil)
Prepara o terreno e empurra a presa para dentro.

| Nível | Skill | Elemento | O que faz | Números |
|---|---|---|---|---|
| 20 | Armadilha de gelo | Anil | Prende quem pisar e deixa 2 de frio | 2 energia · 1 vez por turno · alcance 1 a 4 · dano 61 |
| 20 | Mina | Rubro | Explode quando pisam, com 2 brasas | 3 energia · 1 vez por turno · alcance 1 a 4 · dano 55 |
| 24 | Poça | Anil | Molha 7 casas por 3 turnos. Nelas, o frio vale em dobro | 1 energia · espera 2 turnos · alcance 1 a 5 |
| 28 | Isca de fogo | Rubro | Puxa os inimigos próximos para um ponto e explode | 4 energia · espera 2 turnos · alcance 1 a 5 · dano 40 a 52 |
| 30 | Flecha térmica | Rubro + Anil | Quem tem frio leva 2 brasas. Quem tem brasa leva 2 de frio | 3 energia · 1 vez por turno · alcance 1 a 5 · dano 41 a 52 |
| 33 | Arpão | Anil | Puxa o alvo 3 casas, até sobre armadilhas, com 1 de frio | 3 energia · 1 vez por turno · alcance 2 a 5 · dano 43 a 56 |
| 38 | Projétil explosivo | Rubro | Acerta o alvo com 1 brasa e fere quem está em volta | 4 energia · 1 vez por turno · alcance 1 a 6 · dano 48 a 63 |
| 41 | Trilha de vapor | Rubro + Anil | Você some, quem está perto fica cego e o próximo tiro sai 40% mais forte | 2 energia · espera 2 turnos |
| 44 | Rede | Anil | Segura o alvo no lugar por 1 turno, com 1 de frio | 3 energia · espera 2 turnos · alcance 1 a 5 · dano 59 a 75 |
| 50 | Prisão de gelo | Anil | Congela o alvo e o chão em volta | 4 energia · espera 3 turnos · alcance 2 a 6 · dano 89 a 118 |
| 50 | Chuva de fogo | Rubro | Acerta 7 casas com 1 brasa e deixa chamas | 6 energia · espera 2 turnos · alcance 2 a 7 · dano 85 a 109 |
| 54 | Pólvora | Rubro | Detona de longe todas as suas armadilhas e chamas | 3 energia · espera 2 turnos |
| 57 | Gêiser | Rubro + Anil | Joga o alvo 2 casas longe, com 1 brasa e 1 de frio | 4 energia · 1 vez por turno · alcance 1 a 5 · dano 93 a 120 |
| 60 | Campo minado | Rubro + Anil | Arma 3 armadilhas em volta do alvo, de fogo e de gelo | 5 energia · espera 2 turnos · alcance 1 a 5 · dano 132 |

### Atirador de Elite, depois Olho de Falcão (Áureo + Violeta)
Um alvo por vez, de muito longe, sem ser visto.

| Nível | Skill | Elemento | O que faz | Números |
|---|---|---|---|---|
| 20 | Disparo marcador | Áureo | Sela de longe e diminui o alcance do alvo | 3 energia · 1 vez por turno · alcance 1 a 6 · dano 19 a 25 |
| 20 | Flecha do eclipse | Violeta | Ignora escudo e aplica 2 doses | 3 energia · 1 vez por turno · alcance 1 a 6 · dano 23 a 31 |
| 24 | Cortina de fumaça | Violeta | Você fica invisível e o próximo tiro sai 40% mais forte | 1 energia · espera 2 turnos |
| 28 | Mira firme | Áureo | Sem andar neste turno: mais 2 de alcance e crítico certo | 1 energia · espera 2 turnos |
| 30 | Flecha traiçoeira | Áureo + Violeta | Sela o alvo. Se já estiver selado, aplica 3 doses | 3 energia · 1 vez por turno · alcance 1 a 5 · dano 31 a 42 |
| 33 | Rastrear | Áureo | Por 3 turnos, tiros no selado atravessam obstáculos e batem 15% mais | 1 energia · espera 3 turnos |
| 38 | Vulto | Violeta | Foge 3 casas e deixa uma cópia no lugar | 2 energia · espera 3 turnos · alcance 1 a 3 |
| 41 | Olhar do corvo | Áureo + Violeta | Por 3 turnos, mais 1 de alcance e 4% de dano por dose no selado | 2 energia · espera 3 turnos |
| 44 | Tiro de aviso | Áureo | Se o alvo já estiver selado e andar, leva outro tiro | 3 energia · 1 vez por turno · alcance 1 a 6 · dano 33 a 44 |
| 50 | Flecha do horizonte | Áureo | Linha reta de até 10 casas. No selado, o crítico é certo | 5 energia · espera 2 turnos · alcance 1 a 10 · dano 90 a 115 |
| 50 | Nuvem de esporos | Violeta | Por 3 turnos, dá 1 dose por turno a quem ficar em 7 casas | 4 energia · espera 2 turnos · alcance 1 a 6 · dano 64 a 81 |
| 54 | Toxina pura | Violeta | Por 4 turnos, cada dose no alvo dá 3% de chance de crítico | 1 energia · espera 3 turnos |
| 57 | Dois destinos | Áureo + Violeta | Sela dois alvos e deixa 2 doses em cada | 5 energia · espera 2 turnos · alcance 1 a 6 · dano 85 a 110 |
| 60 | Último suspiro | Áureo + Violeta | Cobra o selo e as doses. Se matar, devolve a energia | 6 energia · espera 2 turnos · alcance 1 a 7 · dano 115 a 153 |

## Tecelão
Cura, controla e invoca.

### Base
| Nível | Skill | Elemento | O que faz | Números |
|---|---|---|---|---|
| 1 | Fio de cor | Neutra | Ataque à distância | 3 energia · pode repetir · alcance 1 a 4 · dano 8 a 11 |
| 1 | Restaurar | Neutra | Cura quem está mais ferido: você ou um aliado a até 5 casas | 3 energia · 1 vez por turno · cura 11 a 15 |
| 1 | Fio de fogo | Rubro | Deixa 1 brasa e chamas na casa | 3 energia · 1 vez por turno · alcance 1 a 4 · dano 7 a 10 |
| 1 | Bênção | Áureo | Cura o mais ferido, você ou aliado, e o que sobrar vira escudo | 3 energia · 1 vez por turno · cura 9 a 13 |
| 1 | Fio d’água | Anil | Empurra 1 casa e deixa 1 de frio | 3 energia · 1 vez por turno · alcance 1 a 4 · dano 9 a 12 |
| 1 | Fio de musgo | Violeta | Aplica 2 doses | 3 energia · 1 vez por turno · alcance 1 a 4 · dano 7 a 10 |
| 4 | Raio de luz | Áureo | Ataque à distância que sela o alvo | 3 energia · 1 vez por turno · alcance 1 a 4 · dano 9 a 13 |
| 8 | Drenar | Neutra | Causa dano e cura um quarto dele | 4 energia · 1 vez por turno · alcance 1 a 3 · dano 13 a 16 |
| 10 | Salto do vazio | Violeta | Teleporta até 3 casas, e o próximo golpe leva 1 dose | 2 energia · espera 2 turnos · alcance 1 a 3 |
| 12 | Casulo de gelo | Anil | Escudo. Quem te bater leva 1 de frio | 3 energia · espera 2 turnos · escudo 14 a 19 |
| 14 | Enredar | Neutra | O alvo não anda no próximo turno | 3 energia · espera 2 turnos · alcance 1 a 5 · dano 11 a 15 |
| 16 | Estalo de fogo | Rubro | Explode em 7 casas e deixa 1 brasa em cada alvo | 4 energia · espera 2 turnos · alcance 1 a 4 · dano 16 a 22 |

### Clérigo, depois Sumo Arcanista (Áureo + Anil)
Mantém o grupo de pé e acalma a luta.

| Nível | Skill | Elemento | O que faz | Números |
|---|---|---|---|---|
| 20 | Bruma | Anil | Acerta com 1 de frio e esconde você: quem está a mais de 2 casas não te acha | 3 energia · 1 vez por turno · alcance 4 · dano 19 a 25 |
| 20 | Julgar | Áureo | Sela o alvo. Por 2 turnos, o primeiro golpe nele em cada turno cura você | 3 energia · 1 vez por turno · alcance 1 a 5 · dano 23 a 29 |
| 24 | Barreira prismática | Áureo | Escudo em você e no aliado mais ferido, e limpa efeitos ruins | 3 energia · espera 2 turnos · escudo 38 a 49 |
| 28 | Fonte | Anil | Cura na hora e, por 3 turnos, quem ficar a até 2 casas do centro | 2 energia · espera 3 turnos · alcance 1 a 3 |
| 30 | Água benta | Áureo + Anil | Sela e esfria um inimigo, e cura você e o aliado mais ferido | 3 energia · 1 vez por turno · alcance 1 a 5 · dano 31 a 42 · cura 12 |
| 33 | Prece | Áureo | Cura você e aliados próximos um pouco por turno, por 3 turnos | 2 energia · espera 3 turnos · cura 21 por turno |
| 38 | Maré mansa | Anil | Afasta todos à sua volta 2 casas e deixa 1 de frio | 4 energia · 1 vez por turno · em volta, 3 casas · dano 45 a 59 |
| 41 | Orvalho | Áureo + Anil | Cura você e aliados próximos e congela o chão em volta | 3 energia · espera 2 turnos · cura 41 a 56 |
| 44 | Vínculo | Áureo | Por 3 turnos, cada cura sua também vai pela metade ao aliado mais ferido. Sozinho, vira escudo | 1 energia · espera 3 turnos |
| 50 | Santuário de luz | Áureo | Cura o grupo próximo. Por 2 turnos, a área cura e protege 20% | 5 energia · espera 3 turnos · cura 55 a 77 |
| 50 | Nevasca | Anil | 2 de frio em 7 casas | 5 energia · 1 vez por turno · alcance 1 a 5 · dano 72 a 94 |
| 54 | Inverno calmo | Anil | Tira um inimigo da luta por 1 turno. Chefe só bate pela metade | 3 energia · espera 4 turnos · alcance 1 a 4 |
| 57 | Chuva sagrada | Áureo + Anil | Fere e esfria inimigos na área e cura você e aliados | 5 energia · espera 2 turnos · alcance 4 · dano 110 a 141 · cura 55 |
| 60 | Convergência | Áureo + Anil | Cura o grupo e congela quem está até 3 casas | 6 energia · espera 3 turnos · em volta, 3 casas · dano 128 a 166 · cura 98 |

### Invocador, depois Arquimago Invocador (Rubro + Violeta)
Luta com criaturas e as sacrifica na hora certa.

| Nível | Skill | Elemento | O que faz | Números |
|---|---|---|---|---|
| 20 | Totem de fogo | Rubro | Por 3 turnos, atira no inimigo mais perto com 1 brasa | 4 energia · espera 2 turnos · alcance 1 a 4 · dano 21 a 27 |
| 20 | Espectro | Violeta | Por 3 turnos, persegue o inimigo com 1 dose por turno | 4 energia · espera 2 turnos · alcance 1 a 4 · dano 27 a 33 |
| 24 | Pacto | Violeta | Sua invocação leva o próximo golpe no seu lugar | 1 energia · espera 3 turnos |
| 28 | Sangria | Rubro | Cura você pelo dano, em dobro no alvo com brasas | 4 energia · 1 vez por turno · alcance 1 a 4 · dano 35 a 45 |
| 30 | Fogo maldito | Rubro + Violeta | Deixa 1 brasa e 1 dose | 3 energia · 1 vez por turno · alcance 1 a 4 · dano 35 a 49 |
| 33 | Alimentar | Rubro | Gasta 3% da vida, e as invocações batem 80% mais neste turno | 1 energia · 1 vez por turno |
| 38 | Troca espectral | Violeta | Troca de lugar com uma invocação. O próximo golpe sai 25% mais forte, com 1 dose | 1 energia · 1 vez por turno |
| 41 | Cria da peste | Rubro + Violeta | Corre até o inimigo e explode, com 1 brasa e 1 dose | 3 energia · 1 vez por turno · alcance 1 a 4 · dano 62 a 84 |
| 44 | Olho do abismo | Violeta | Por 3 turnos, fere e dá 1 dose a todos até 3 casas dele | 3 energia · espera 3 turnos · alcance 1 a 4 · dano 33 a 44 |
| 50 | Sentinela | Rubro | Por 3 turnos, atira em área com 1 brasa | 5 energia · espera 3 turnos · alcance 1 a 4 · dano 64 a 81 |
| 50 | Enxame | Violeta | Aplica 2 doses e copia o veneno para os vizinhos | 4 energia · 1 vez por turno · alcance 1 a 5 · dano 68 a 85 |
| 54 | Fênix | Rubro | A próxima invocação que acabar explode e volta uma vez | 1 energia · espera 4 turnos |
| 57 | Quimera | Rubro + Violeta | Funde duas invocações numa só, 50% mais forte, com brasa e dose | 2 energia · espera 3 turnos |
| 60 | Cataclismo | Rubro + Violeta | Acerta 7 casas com 2 brasas e 2 doses. Cada invocação gasta soma 40% | 6 energia · espera 3 turnos · alcance 1 a 5 · dano 140 a 185 |
