# Ruína Arcana: histórico de versões

A versão do jogo fica em `games.config.js` (campo `version`), no formato `MAIOR.MENOR.CORREÇÃO`.

## [0.7.0] — 2026-12-09

O bruxo das trevas do tamanho da lenda.

### Novo
- **22 feitiços das trevas novos**: agora são 35, sete por escola e em todos os graus. Maldição Quebra-Ossos,
  Relâmpago Negro, Serpente de Fogo Maldito, Maldição Murchadora, Corrente Negra, Maldição Sufocante, Voo de
  Fumaça Negra, Cova Aberta, Cães das Sombras, Gaiola de Ossos, Sombra Viva, Espectros Famintos, Fenda do
  Vazio, Sangue por Magia, Sacrifício, Colheita de Almas, Círculo Profano, Filactério, Maldição da Loucura,
  Maldição do Desespero, Sono da Morte e Espelho Traidor.
- Novas invocações: cães das sombras, a sombra viva (com a forma de Tenébrio) e espectros encapuzados.
- **O Corpo das Cinzas**: anos de feitiços no próprio corpo deixam Tenébrio muito mais forte que qualquer
  bruxo — o triplo da vida, o dobro da mana, leva 55% do dano, magias 30% mais fortes, recargas 30% mais
  curtas, mais velocidade e pulo, cura e se livra dos efeitos ruins mais depressa. Solta cinza e brasa roxa,
  e quem cai perto dele faz os outros soldados fugirem.
- **Desmoronar**: o que perde o apoio (o andar de cima de uma casa, a ponta de uma torre) se parte em pedaços
  que caem cada um por si, e o pedaço grande que bate forte no chão se parte de novo e solta pó. Árvore
  cortada continua caindo inteira.
- **Levitação que arromba**: o pedaço arremessado quebra o que acerta, com a força do material de que é feito
  — pedra arromba muro de pedra, madeira só quebra madeira, reboco e palha — e um buraco do tamanho do pedaço.

### Mudou
- **Missões do vilão longas e de arrasar**: de quatro a sete passos cada (70 no total, eram 35), com ondas
  maiores de soldados e lugares que vão abaixo de verdade — Pedravale, o acampamento da guarda, Trigal e
  Moinhos, o forte do barão, Rocaferro e a Fortaleza do Martelo, a torre do Arquimago, o acampamento do rei, a
  ponte e a torre do lago, o Vau, o Paço Real e Valmira inteira. Os chefes da campanha dele têm 60% mais vida;
  os soldados, a de sempre.
- **Tenébrio começa Especialista** em todas as escolas (era Aprendiz): o melhor aluno da Academia já chega com
  30 das 35 maldições. Cada missão da campanha tem um nível mínimo, e ele vira Mestre depois de escrever a
  última página do Grimório de Cinzas.
- A varinha do começo do vilão só tem Artes das Trevas (com o Fogo Maldito para a primeira vila), e no
  grimório dele as das trevas vêm primeiro.
- Os magos inimigos e a sombra viva também sabem lançar as maldições.

### Corrigido
- O objetivo "Derrube as forjas" de Rocaferro terminava na hora (procurava o tipo de construção errado).

## [0.6.0] — 2026-12-08

Feitiços de varinha, as Artes das Trevas e a campanha do vilão.

### Novo
- **Campanha do vilão, O Senhor das Cinzas**: 13 missões em 6 capítulos, cem anos antes da história do
  aprendiz. Você é Tenébrio, o maior bruxo das trevas da história, que escreveu o Grimório de Cinzas e quer
  ver tudo virar cinza. Tem grimório e progresso próprios e já começa Aprendiz em todas as escolas. Na tela da
  história, escolha entre O Aprendiz e O Senhor das Cinzas.
- **13 feitiços das trevas**, espalhados pelas cinco escolas e só do vilão (e do campo livre): Maldição
  Dilacerante, Fogo Maldito, Maldição do Fim, Ruína, Toque de Cinza, Nuvem de Trevas, Erguer os Mortos, Colosso
  de Cinzas, Dreno de Vida, Pacto das Cinzas, Maldição do Tormento, Maldição da Submissão e Sol Negro.
- **Encantamentos**: todo feitiço tem o seu (Scintillo, Exarmo, Clipeus, Surgite Cineres…), que aparece na
  barra, no grimório, embaixo da mira e em cima dos bruxos que conjuram perto de você.
- Novos inimigos e chefes: magos da Academia (desarmam e atordoam), Capitã Brites, Barão Godino, Dom Rodrigo,
  Arquimago Ambrósio, Dona Inês e o jovem Alarico.

### Mudou
- **Valmira, a capital, ficou muito maior**: quarteirões em grade (cerca de 100 sobrados), avenidas dos quatro
  portões até a praça, catedral, igreja de bairro, duas praças de mercado e mais torres na muralha. A missão
  Valmira de pé reconstrói o miolo da cidade, em volta da catedral.
- Nomes no jeito dos bruxos: Feitiço Escudo, Feitiço Desarmador, Azaração do Pesadelo; lobo e urso de prata,
  estátua e armadura animadas, fera de fogo. As falas de Alarico citam os encantamentos.

## [0.5.0] — 2026-12-05

Voxel bem pequeno: o mundo em 0,1 m.

### Novo
- **Detalhe do mundo Extremo (voxel de 0,1 m)**, o novo padrão no computador, e **Ultra (0,125 m)**. Fino
  (0,25 m) e Normal (0,5 m) continuam nas opções; celular e multijogador seguem em 0,5 m.
- **Níveis de detalhe**: perto da câmera, o voxel fino; mais longe, o mesmo mundo desenhado com voxels 2, 4 e
  8 vezes maiores. Com 0,1 m, a tela tem menos triângulos do que tinha com 0,25 m.
- As construções saem do mesmo desenho do 0,25 m, com portas, janelas e chaminés no tamanho certo.

### Corrigido
- Fogo e explosão em copa de árvore travavam o quadro com voxel fino (a conferência das folhas soltas).
- Pedaço solto grande demais para cair era procurado de novo a cada voxel vizinho.

### Sabido
- O mapa em 0,1 m usa de 0,6 a 1,2 GB de memória e demora mais para carregar; o Cometa ainda dá um tranco.
  Quem tiver máquina mais fraca pode escolher Fino (0,25 m) em Opções → Detalhe do mundo.

## [0.4.0] — 2026-12-04

Magias novas, primeira pessoa de verdade e muralhas que fecham.

### Novo
- **26 magias novas** (de 34 para 60), em todas as escolas:
  - Destruição: Runa Explosiva (armadilha no chão), Trovão (raio do céu que atordoa), Anel de Fogo, Chuva de
    Fogo (sete pedras em chamas) e Cometa (cratera de 16 metros, Mestre).
  - Alteração: Pedregulho (arremesso em arco), Pele de Pedra, Abismo (cratera debaixo do alvo), Raízes
    (prendem os pés), Nevasca (congela, apaga fogo e cobre de neve) e Tornado (anda, levanta gente e entulho).
  - Conjuração: Arqueiro Espectral, Banir (some com invocação e ilusão), Troca (troca de lugar com o alvo),
    Urso Espiritual, Portal (entrada e saída) e Cavaleiro Espectral.
  - Restauração: Purificar, Reflexo (devolve flecha, pedra e magia), Luz Sagrada (cura aliado, queima cinza),
    Santuário (círculo de cura) e Grande Reconstrução (raio de 9 m, bem mais rápida).
  - Ilusão: Silêncio (ninguém conjura), Pesadelo, Cegueira e Encantar (o inimigo luta do seu lado).
- Os bots, Vésper e Corvina usam as magias novas.
- **Primeira pessoa**: o braço com a varinha aparece na tela, balança ao andar, dá um tranco ao conjurar e a
  ponta brilha na cor da magia. A tecla V lembra a escolha; no toque, botão VISÃO.

### Corrigido
- **Muralhas abertas**: as torres de canto apagavam a ponta da muralha encostada nelas (sobrava um vão), e os
  portões da cidade eram só um buraco. Agora a muralha fecha nas torres, os portões têm arco com grade
  levadiça e o portão do castelo tem pedra por cima.
- O aríete travava embaixo de galho de árvore baixo; agora arrebenta o que o prende.
- Raízes: quem está preso não escapa pulando.

## [0.3.0] — 2026-12-04

Mundo mais detalhado, vilas para reconstruir e a história dobrou de tamanho.

### Novo
- **Voxel de 0,25 m** (antes 0,5 m): quatro vezes mais detalhe na parede, oito vezes no volume. Opção
  "Detalhe do mundo" nas configurações: Fino (padrão no computador) ou Normal (padrão no celular). O
  multijogador usa sempre o Normal.
- **Construções novas, desenhadas em metros**: casas de enxaimel com janelas de verdade (caixilho, vidro,
  peitoril, venezianas e floreiras), portas com batente, lanterna e degrau, beirais, cumeeira, chaminés com
  lareira, sacadas nos sobrados e móveis dentro (mesa, banco, cama, barril, caixote, prateleira, tapete).
- **Oficinas que funcionam**: ferraria (forja acesa, coifa, bigorna, tina), padaria (forno de cúpula), taverna
  (balcão, mesas, placa), carpintaria (pilha de toras, cavalete), celeiro (palheiro, escada, feno), moinho de
  vento, poço, barracas de feira com toldo listrado e uma igreja com torre, sino, rosácea e bancos. As
  chaminés soltam fumaça e a forja solta faísca — só enquanto estão inteiras.
- **Missão de reconstrução**: a vila começa arruinada (buracos, telhado queimado, madeira virada carvão); a
  seta aponta a casa mais estragada e, conforme as casas ficam de pé com a magia Reconstruir, os moradores
  voltam para elas. Dá para reconstruir sob ataque.
- **Moradores** (aldeões e aldeãs): passeiam perto de casa e fogem de quem ataca.
- **Capítulo 5 — As cinzas de Pedravale**: a volta para a vila queimada, "Pedra sobre pedra" (reconstruir
  Pedravale) e "A noite dos mantos cinza" (defender e reconstruir ao mesmo tempo).
- **Capítulo 6 — O Lago de Prata** (mapa novo): Remanso em chamas, o acampamento da margem e o duelo com
  Corvina, a discípula de Vésper, na Torre Afogada.
- **Capítulo 7 — Valmira** (mapa novo, a capital): incêndios na cidade, a defesa do Paço Real, o Arauto de
  Cinzas (chefe final) e "Valmira de pé", a reconstrução da capital.
- Inimigos novos: os Cinzentos (seguidores de Vésper, espada que queima), Corvina (maga de gelo e raio) e o
  Arauto de Cinzas (gigante de cinza: fogo não faz nada, gelo e água sim).

### Mudado
- Árvores, arbustos, pedras, plantações e cercas redesenhados no voxel fino.
- Fragmentos, poeira, fumaça e chamas proporcionais ao tamanho do voxel.

## [0.2.0] — 2026-12-03

Cercos, exércitos, cooperativo e o guarda-roupa.

### Novo
- **Exército sob o seu comando**: guerreiros, arqueiros, cavaleiros, besteiros, catapultas e aríete aliados.
  Ordens: **Z** avançar até a mira, **X** segurar a posição, **C** seguir você, **G** delegar ao capitão (que
  decide sozinho para onde ir). No toque, botões próprios.
- **Máquinas de cerco**: a catapulta arremessa pedras em arco (quebram muralha aos poucos) e o aríete anda até o
  alvo e arrebenta o que é construção na frente (o terreno ele contorna). Madeira: queimam.
- **Missão 2-3, "O cerco do forte"**: o ataque ao Forte do Barão com o exército — besteiros nas ameias, portão
  para arrombar, pátio para tomar e o barão no fim.
- **Missão 4-1, "O cerco de Rocaferro"** (as do capítulo 4 viraram 4-2 a 4-4): defender a fortaleza do
  exército do Conclave. O castelo tem integridade (muralhas, torres e portão, incluindo o estrago das suas
  magias) e a missão fracassa se ela cair demais. Missões agora podem fracassar ("Tentar de novo").
- **Magia Reconstruir** (Restauração, Aprendiz): segure e mire — o que foi destruído volta ao estado original,
  bloco por bloco, de baixo para cima (o mundo guarda o original de cada pedaço que muda). Na 4-1 ela vem
  emprestada, mesmo sem o nível.
- **Batalha de exércitos** (contra bots): dois exércitos, cada um com o seu bruxo comandante; ganha quem
  acabar com o exército do outro (ou tiver mais soldados quando o tempo acaba).
- **Multijogador cooperativo**: na sala, escolha Batalha (arena) ou Cooperativo — uma missão da história,
  todos do mesmo lado; o anfitrião roda a missão e qualquer um dá ordens ao exército.
- **Guarda-roupa**: 24 peças em cinco partes (cabeça, tronco, braços, pernas, pés), do traje de bruxo à
  armadura leve (couro, gambeson), média (cota de malha, brigantina) e pesada (placas). Armadura segura corte e
  golpe (e um pouco de magia), mas deixa mais lento e a mana volta mais devagar. Na história as peças aparecem
  com as missões; nos outros modos vale tudo. Vitrine 3D, e os bots também se vestem.

### Mudou
- **A mana cresce com o bruxo**: a soma dos níveis das cinco escolas (0 a 500) aumenta a mana máxima (de 100
  até 500), a velocidade com que ela volta (até 3×) e a vida (de 100 até 200). As magias de Mestre deixam de
  esvaziar a varinha de uma vez.
- Castelos têm portão de madeira; chefes nascem no pátio (não mais em cima da torre).
- Golpes corpo a corpo e flechas/pedras das criaturas agora chegam certo aos outros jogadores no multijogador.

## [0.1.0] — 2026-12-03

Primeira versão.

### Novo
- **Um mundo inteiro destrutível**, feito de voxels de 0,5 m: relevo com colinas, vales, montanhas com neve e
  um anel de serras nas bordas, rios e lagos, florestas de carvalho, bétula e pinheiro, capim e flores, e as
  povoações medievais — vilas com casas de enxaimel e palha, campos de trigo, moinho e poço; cidade murada com
  igreja, feira e taverna; castelo com torre de menagem; acampamento de bandidos; ruínas; torres de bruxo —
  ligadas por estradas, com pontes de tábua. Cada mapa sai da semente (igual em todo navegador).
- **Destruição**: explosões arrancam o que a força vence (pedra acumula dano); lâminas cortam ao longo de um
  plano; o que perde o apoio (árvore cortada no tronco, o andar de cima sem as paredes, a ponta de uma torre)
  se solta e cai como um pedaço sólido, tomba pelo centro de massa e volta para o mundo onde parou. Folhas só
  ficam presas ao próprio tronco.
- **Fogo** que se espalha de voxel em voxel (palha e folha pegam fácil, tábua e tronco demoram), deixa carvão e
  terra queimada e derruba as casas quando a estrutura queima; **água** que escorre, enche crateras na beira
  do rio, apaga o fogo e vira ponte de gelo com a Estaca de Gelo.
- **O bruxo**: câmera em terceira pessoa por cima do ombro (ou primeira pessoa), varinha, seis magias de cada
  vez nas teclas 1 a 6, mana, cura e quedas.
- **33 magias em cinco escolas** (Destruição, Alteração, Conjuração, Restauração e Ilusão), com cinco graus de
  Novato a Mestre: Faísca, Lâmina, Bola de Fogo, Centelha, Corte Cruzado, Bafo de Dragão, Meteoro, Guilhotina
  Celeste, Jato d'Água, Empurrão, Levitação (segura gente e pedaços, arranca a terra e arremessa), Estaca de
  Gelo, Muralha de Pedra, Torrente, Terremoto, Maremoto, Lobo Espiritual, Passo Sombrio, Golem de Pedra,
  Espadas Espectrais, Elemental de Fogo, Curar, Escudo, Círculo de Cura, Barreira, Égide Elemental, Renascer,
  Atordoar, Desarmar, Pavor, Invisibilidade, Sósia e Fúria.
- **Níveis das escolas (0 a 100)**: sobem usando as magias de cada uma; o grau libera as magias e o nível as
  deixa mais fortes. Título do bruxo pela soma dos níveis.
- **Grimório**: as seis magias da varinha. Na história troca na pausa; nas arenas, só na base.
- **História**: 4 capítulos e 12 missões em quatro mapas grandes (ladrões, mercenários, cavaleiros e bruxos do
  Conclave), com chegar, derrotar, derrubar, queimar, apagar incêndio, aguentar ondas e três chefes (mais a
  arquimaga), falas pelo rádio, ponto de recomeço e três dificuldades. O texto está em `HISTORIA.md`.
- **Contra bots**: cinco arenas (Vale do Moinho, Ruínas de Corvalto, Floresta Funda, Passo Gelado e
  Pedra-Alta), todos contra todos, dois times ou duelo, até 9 bots em quatro dificuldades. Os bots andam por um
  caminho quando algo bloqueia, mantêm distância, se curam, se protegem e usam as seis magias que levam.
- **Campo livre**: todas as magias no nível máximo e nenhum inimigo (ou chame alguns pela pausa) para testar a
  destruição à vontade.
- **Multijogador**: sala com código de 4 números, nas mesmas regras das arenas. O anfitrião é o dono do mundo
  (voxels, fogo, água e pedaços que caem) e manda as mudanças; cada um decide o dano que leva. Dá para entrar
  no meio da partida (o mundo vem como está).
- Controle e toque, além de teclado e mouse; qualidade dos gráficos, sensibilidade, campo de visão, primeira
  pessoa, tremor e números de dano nas configurações.
- Traduzido para inglês, espanhol, francês, italiano e português de Portugal.
