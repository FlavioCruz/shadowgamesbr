# Ruína Arcana — a história (rascunho para refinar)

Este é o texto que está no jogo (`config/story.js`), com o mundo, os personagens e as ideias para continuar.
É um primeiro rascunho: nomes, falas e a ordem das missões podem mudar à vontade.

## O mundo

**Valmira** é um reino de vales, florestas e montanhas. Há cem anos, **Tenébrio** — o maior bruxo das trevas
da história, expulso da Academia Real por ler os livros que ela trancava — escreveu o **Grimório de Cinzas** e
o leu no meio da capital. O resultado foi a **Ruína**: cidades inteiras derrubadas, florestas queimadas, rios
fora do leito. Tenébrio não morreu: virou cinza e entrou no livro. Desde então a magia é proibida, e a
**Ordem do Martelo** (cavaleiros) caça quem a pratica.

Os poucos bruxos que sobraram vivem escondidos. A magia é estudada em cinco escolas (como na tradição antiga):

| Escola       | O que faz                                                            |
| ------------ | -------------------------------------------------------------------- |
| Destruição   | fogo, raio e lâminas — derruba casas e muralhas                     |
| Alteração    | água, gelo, terra e força — mexe na matéria                         |
| Conjuração   | chama aliados de outro plano e dobra o espaço                       |
| Restauração  | cura, escudos e proteção                                            |
| Ilusão       | atordoa, desarma, assusta, some de vista                            |

Cada escola tem cinco graus (Novato, Aprendiz, Adepto, Especialista, Mestre). As magias começam fracas — uma
fagulha, um corte de vento — e o aprendiz só chega às grandes (Meteoro, Maremoto, Guilhotina Celeste) usando a
escola até dominá-la.

### Os feitiços

Todo feitiço sai da varinha com um **encantamento** falado, em latim de bruxo (inventado para o jogo): é o
que aparece na barra, no grimório, embaixo da mira de quem conjura e em cima da cabeça dos outros bruxos. Os
nomes seguem a tradição dos bruxos: *feitiço* (Feitiço Escudo, Feitiço Desarmador), *azaração* (Azaração do
Pesadelo) e *maldição* (as das trevas).

| Escola      | Alguns encantamentos                                                                          |
| ----------- | --------------------------------------------------------------------------------------------- |
| Destruição  | Scintillo (faísca), Scindo (corte), Ignifrago (explosão), Fulgura (relâmpago), Caelum Ruat (meteoro), Dimidio (guilhotina) |
| Alteração   | Aquafluo (água), Impulsio (repulsor), Elevo (levitação), Frigesco (gelo), Murus Surgat (muralha), Mare Surgat (maremoto) |
| Conjuração  | Custos Argenteus (lobo de prata), Lapis Vivat (estátua animada), Armatura Vivat (armadura animada), Transvolo (passo), Exsulo (banir) |
| Restauração | Sanesco (cura), Clipeus (escudo), Purgo (contrafeitiço), Restituo (reconstruir), Resurgam (renascer) |
| Ilusão      | Attonitus (atordoar), Exarmo (desarmar), Taceant (silêncio), Caecitas (cegueira), Formido (pavor) |

### As Artes das Trevas

Só o vilão (e o campo livre) usa. São 35, sete em cada uma das cinco escolas, em todos os graus, e sobem de
nível com elas; o vilão também sabe todos os feitiços comuns — o que o lado bom sabe, ele sabe. No grimório
dele, as das trevas vêm primeiro.

| Escola      | Grau         | Feitiço                  | Encantamento      | O que faz                                                    |
| ----------- | ------------ | ------------------------ | ----------------- | ------------------------------------------------------------ |
| Destruição  | Novato       | Maldição Dilacerante     | Lacero            | cortes invisíveis que fazem sangrar                          |
| Destruição  | Aprendiz     | Maldição Quebra-Ossos    | Ossifrago         | o alvo fica preso no lugar e depois lento                    |
| Destruição  | Adepto       | Relâmpago Negro          | Fulgur Atrum      | raio que pula para cinco inimigos sem enfraquecer            |
| Destruição  | Adepto       | Fogo Maldito             | Ignis Inferus     | jato de fogo mais forte e mais longo                         |
| Destruição  | Especialista | Maldição do Fim          | Nex Aeterna       | raio negro: quem não é chefe (nem bruxo) cai na hora         |
| Destruição  | Especialista | Serpente de Fogo Maldito | Anguis Inferus    | serpente de chamas que caça o inimigo mais perto             |
| Destruição  | Mestre       | Ruína                    | Omnia in Cinerem  | esfera negra que implode numa cratera e deixa o chão em cinza |
| Alteração   | Novato       | Maldição Murchadora      | Marcesco          | o chão seca em volta; o alvo apodrece, sangra e fica lento   |
| Alteração   | Aprendiz     | Toque de Cinza           | Cinis Fias        | desfaz até pedra de muralha, sem fogo; deixa lento            |
| Alteração   | Aprendiz     | Corrente Negra           | Catena Trahat     | arrasta o alvo até os pés de quem conjura                    |
| Alteração   | Adepto       | Nuvem de Trevas          | Tenebrae Veniant  | nuvem que cega e sufoca quem está dentro                      |
| Alteração   | Adepto       | Maldição Sufocante       | Spiritum Aufero   | sem ar: não conjura, se atrapalha com a arma e perde vida    |
| Alteração   | Especialista | Voo de Fumaça Negra      | Fumus Fiam        | vira fumaça e voa 30 m, cegando quem atravessa               |
| Alteração   | Mestre       | Cova Aberta              | Terra Devoret     | a terra engole quem está no ponto mirado e prende            |
| Conjuração  | Novato       | Erguer os Mortos         | Surgite Cineres   | três servos de cinza lutam por você                           |
| Conjuração  | Aprendiz     | Cães das Sombras         | Canes Umbrae      | dois cães negros cuja mordida faz sangrar                    |
| Conjuração  | Adepto       | Gaiola de Ossos          | Carcer Ossium     | costelas de osso prendem o alvo por 12 segundos               |
| Conjuração  | Adepto       | Sombra Viva              | Umbra Surgat      | a sua sombra luta do seu lado com as suas maldições          |
| Conjuração  | Especialista | Espectros Famintos       | Umbrae Esurientes | dois espectros que sugam a vida (e ela cura você)            |
| Conjuração  | Especialista | Fenda do Vazio           | Vorago            | rasgo no espaço que puxa tudo para o centro e explode        |
| Conjuração  | Mestre       | Colosso de Cinzas        | Colossus Cineris  | gigante de cinza e brasa que esmaga muralhas                 |
| Restauração | Novato       | Dreno de Vida            | Vitam Haurio      | o dano que faz, você cura                                     |
| Restauração | Aprendiz     | Sangue por Magia         | Sanguis in Vim    | 30 de vida por 120 de mana                                   |
| Restauração | Aprendiz     | Sacrifício               | Pro Me Morere     | uma invocação sua vira cinza e a vida dela passa para você   |
| Restauração | Adepto       | Colheita de Almas        | Animas Meto       | um pedaço da vida de cada inimigo em volta, e cura você      |
| Restauração | Especialista | Círculo Profano          | Profanum Sit      | cura os seus e machuca os inimigos dentro do círculo         |
| Restauração | Especialista | Pacto das Cinzas         | Non Moriar        | por 10 segundos, a vida não desce de 1                        |
| Restauração | Mestre       | Filactério               | Anima Divisa      | um pedaço da alma numa pedra: quem cai, levanta ali          |
| Ilusão      | Novato       | Maldição da Loucura      | Insanias          | o alvo ataca quem estiver mais perto, amigo ou inimigo       |
| Ilusão      | Aprendiz     | Maldição do Tormento     | Doleas            | o alvo se contorce de dor e não faz nada                      |
| Ilusão      | Adepto       | Maldição do Desespero    | Spes Nulla        | leva mais dano, anda arrastado, perde mana (até chefe)       |
| Ilusão      | Adepto       | Sono da Morte            | Dormiant          | todos em volta dormem até levar dano                         |
| Ilusão      | Especialista | Maldição da Submissão    | Servias           | o alvo passa a servir você até cair                           |
| Ilusão      | Especialista | Espelho Traidor          | Imago Hostis      | uma cópia de sombra do inimigo luta do seu lado              |
| Ilusão      | Mestre       | Sol Negro                | Sol Niger         | todo inimigo em volta foge e fica fraco                       |

## A campanha do vilão — O Senhor das Cinzas (cem anos antes)

Você é **Tenébrio**, expulso da Academia Real, com a jovem **Vésper** como discípula (é por isso que, cem
anos depois, ela quer abrir o livro de novo). O objetivo dele é um só: ver tudo virar cinza. Tem o seu
próprio grimório e progresso, separados dos do aprendiz.

Ele foi o melhor aluno que a Academia já teve, e o jogo trata ele assim: começa **Especialista** em todas as
escolas (30 das 35 maldições já na mão, e a varinha só com Artes das Trevas) e cada missão tem um nível
mínimo, que sobe de 60 a 96. Ele vira **Mestre** depois de escrever a última página do Grimório de Cinzas
(Capítulo V), quando abrem a Ruína, a Cova Aberta, o Colosso, o Filactério e o Sol Negro; terminada a
campanha, fica no nível 100.

**O Corpo das Cinzas.** Antes da expulsão, Tenébrio passou anos lançando feitiços no próprio corpo. Ele é muito
mais forte que qualquer bruxo: o triplo da vida, o dobro da mana (que volta duas vezes mais rápido), leva só
55% do dano, as magias batem 30% mais forte, as recargas são 30% mais curtas, anda e pula mais, sara quatro
vezes mais rápido e se livra de lentidão, atordoamento e afins na metade do tempo. Cinza e brasa roxa saem
dele o tempo todo, e quem cai perto dele faz os outros soldados fugirem de medo. Por isso o reino manda
muita gente: soldados aos montes (com a vida de sempre) e campeões que aguentam mais (os chefes da campanha
dele têm 60% mais vida).

**Missões de arrasar.** As missões dele são longas (de quatro a sete passos, 70 no total) e os lugares caem
de verdade: vila, acampamento, forte, cidade, torre e ponte vão abaixo até sobrar no máximo a metade — às
vezes um décimo. E, em todo o jogo, o que perde o apoio desmorona em pedaços (e se parte de novo ao bater no chão), em vez
de cair inteiro.

Personagens: **Vésper, a discípula**; **Alarico, o aluno** (o queridinho da Academia, que sobrevive e jura
acabar com a Ruína); **Capitã Brites** (a guarda de Pedravale); **Barão Godino** (avô de Ulrico); **Dom
Rodrigo, o Campeão do Rei**; **Arquimago Ambrósio** (o diretor da Academia, que assinou a expulsão); **Dona
Inês, a Arquimaga da Corte**; e **o Grimório de Cinzas**, que fala com quem o escreveu.

### Capítulo I — O expulso (mapa: Vale de Pedravale)

1. **O primeiro incêndio** — pôr fogo em Pedravale inteira (Ignis Inferus e Lacero), vencer a guarda, não
   deixar uma parede de pé, aguentar os reforços do vale e derrubar a torre de vigia que pediu ajuda.
2. **Os mortos do vale** — no cemitério debaixo das ruínas, erguer os mortos (Surgite Cineres) e aguentar
   quatro ondas da guarda; depois levar os mortos até o acampamento da guarda, arrasá-lo e vencer a Capitã
   Brites.

### Capítulo II — O ouro e o medo (mapa: Baronia)

1. **Trigal em chamas** — queimar a colheita do Barão Godino (medo sai mais barato que ouro), derrubar o que
   sobrou de Trigal, arrasar Moinhos, moinho por moinho, e vencer a cavalaria do barão.
2. **O forte do barão** — o cerco com doze Cinzentos (os mortos das ruínas, de cinza e ferro), um aríete e uma
   catapulta. O barão implora para ficar com o forte; Tenébrio derruba a torre de menagem e as muralhas.
   Vésper cunha as **moedas cinzentas** — as mesmas que, cem anos depois, pagam os ladrões de Pedravale.

### Capítulo III — A cidade de ferro (mapa: Rocaferro)

1. **As forjas de Rocaferro** — abrir a muralha (Cinis Fias), derrubar as forjas que fazem as espadas do rei,
   reduzir a cidade a entulho, aguentar o contra-ataque da Ordem do Martelo e queimar a vila dos mineiros.
2. **O Campeão do Rei** — arrombar o portão, atravessar o pátio, vencer Dom Rodrigo no duelo e pôr abaixo a
   Fortaleza do Martelo.

### Capítulo IV — A Academia Real (mapa: Picos do Conclave)

1. **As torres da Academia** — derrubar as duas torres de vigia, defendidas por magos que lutam como em duelo
   (Exarmo, Attonitus), e aguentar os mestres que descem dos picos.
2. **O Arquimago** — vencer os mestres na escadaria e Ambrósio na torre maior, e depois pôr a torre abaixo com
   mil anos de livros trancados. O jovem Alarico foge; Tenébrio deixa: quer alguém vivo para contar como foi.

### Capítulo V — O Lago de Prata (mapa: Lago de Prata)

1. **A última página** — proteger a torre do lago por três minutos enquanto o grimório é terminado, e depois
   atravessar e não deixar nada do acampamento do rei. O livro fala pela primeira vez, e Tenébrio passa a saber
   tudo o que está escrito nele: vira Mestre.
2. **Remanso** — arrasar a vila que deu os barcos ao rei, derrubar a ponte e afundar a torre (Terra Devoret):
   a **Torre Afogada**, onde Alarico, cem anos depois, vai jogar o grimório.

### Capítulo VI — A Ruína (mapa: Valmira, a capital)

1. **O Vau** — queimar a vila do rio, não deixar pedra sobre pedra e derrubar a ponte para a capital.
2. **O Paço Real** — o cerco com catorze Cinzentos, duas catapultas e um aríete; vencer Dona Inês (o rei foge
   pelos túneis) e pôr abaixo o Paço e as muralhas.
3. **A Ruína** — abrir as muralhas, derrubar a catedral, reduzir Valmira a cinzas, aguentar a cidade inteira,
   vencer Alarico na praça e terminar o serviço: que não sobre nada. Tenébrio lê a última página, vira cinza e
   entra no livro: "Daqui a cem anos, alguém vai abri-lo de novo." (O Arauto de Cinzas, no fim da campanha do
   aprendiz, é o que sobrou dele.)

## A capital

Valmira é a maior cidade do jogo: muralha de 108 m de lado com torres a cada quarto, quatro portões ligados
por avenidas em cruz até a praça do poço, quarteirões de sobrados (com forjas, padarias e tavernas), a
catedral ao norte da praça, uma igreja de bairro e duas praças de mercado. O Paço Real fica fora das
muralhas, no morro.

## Ideias para refinar

- **Escolhas**: deixar o jogador decidir entre poupar ou não alguns inimigos (Ulrico, Bertrand) e mudar o
  final (a Ordem aceitando ou não os bruxos de volta).
- **Pedravale que muda**: o que o jogador destruiu na vila continuar destruído nas missões seguintes (a
  reconstrução já existe no capítulo 5; falta guardar o estado entre missões).
- **Escolhas do vilão**: poupar ou não Alarico e Ambrósio, com falas diferentes na campanha do aprendiz.
- **Grimórios** escondidos nos mapas que ensinam uma magia antes do nível (recompensa de exploração).
- **Missões secundárias** no mapa aberto: escoltar uma carroça, apagar um incêndio florestal, achar um
  aprendiz perdido.
- **Missão debaixo d'água** no Lago de Prata (gelo para fazer caminhos, maremoto para esvaziar uma caverna).
- **A escola de magia** em Valmira como base depois do capítulo 7 (construir salas, aceitar alunos).
