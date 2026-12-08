# Cidade Maravilhosa: histórico de versões

A versão do jogo fica em `games.config.js` (campo `version`), no formato `MAIOR.MENOR.CORREÇÃO`.

## [0.26.0] — por publicar

### Melhorado
- **O carregamento sem a página parada:** os gráficos preparam-se todos de uma vez, em paralelo, antes do primeiro
  quadro, com o progresso no botão de entrar; o menu já não fica 15 a 25 s sem responder (a lista dos locais
  iniciais parecia não carregar) e entra-se no jogo uns 6 a 10 s mais cedo.

### Novo
- **Coberturas de vidro**: as palas e as coberturas grandes (600 a 8000 m²: gares, terminais) de vidro em caixilhos
  brancos, com mais pilares brancos; as enormes de chapa clara.
- **As arquibancadas por trás** (o Sambódromo): a estrutura de betão à vista, as arcadas escuras por baixo e os mastros
  dos holofotes, em vez de uma parede lisa.

### Corrigido
- Menos prédios de habitação com cara de escritório (Santa Teresa): os de habitação do OSM nunca, os outros altos fora
  do Centro menos vezes.
- As fachadas viradas para passeios largos e praças passam a contar como fachadas de rua (as montras e os letreiros
  não apareciam lá).

## [0.25.0] — 2026-12-08

O acabamento do Shopping Aldeia ao lado das fotos (oitava e última iteração da prova de conceito).

### Melhorado
- **A gente lá dentro** com a luz das luminárias do shopping (ficava escura, com a sombra do telhado).
- **A entrada em arco do norte** mais a leste, onde as fotos da rua a mostram, com o hall até à praça de nordeste.
- **A fachada de oeste junto do tambor** como na foto da esquina: a janela alta em arco ao lado dele e as faixas de
  vidro a seguir.

## [0.24.0] — 2026-12-08

O cinema, os sanitários e o elevador do Shopping Aldeia (sétima iteração da prova de conceito).

### Novo
- **O elevador panorâmico** na praça de sudeste: anda sozinho do 1.º piso ao terraço e volta, para em cada piso com a
  porta aberta; entra-se, sobe-se e sai-se (do estacionamento às lojas a pé).
- **O Cine Aldeia** no 3.º piso (não chegava a aparecer): a bilheteira com o painel aceso, as filas com fita, a
  bombonnière com a vitrine e a máquina das pipocas, os cartazes acesos e as portas das sete salas.
- **Os sanitários** em cada piso de lojas: a frente de azulejo com o pictograma, os lavatórios com espelho e as
  cabines.
- **A praça de alimentação** com pendentes acesos por cima das mesas e vasos com plantas à beira da esplanada.
- **Totens com o diretório** nas praças de cada piso (o que há no piso, o cinema e a praça de alimentação no 3.º, o
  elevador para o estacionamento, os sanitários).

## [0.23.0] — 2026-12-08

O Shopping Aldeia mais leve (sexta iteração da prova de conceito).

### Melhorado
- **Desempenho:** perto e dentro do shopping o jogo pesa agora no máximo cerca de 2 ms a mais por quadro (antes eram
  até 11 ms): o interior em pedaços que só se desenham perto e à vista, a gente lá dentro limitada às 50 mais perto do
  piso da câmara e sem sombra, os carros dos pisos cobertos só quando se está nesse piso, e sem as sombras do sol lá
  dentro (o telhado tapa-as).

### Corrigido
- As escadas rolantes têm patamar nas duas pontas: ao sair delas no 2.º e no 3.º piso já não se cai no átrio.

## [0.22.0] — 2026-12-08

O Shopping Aldeia de noite (quinta iteração da prova de conceito).

### Novo
- **As montras e os panos de vidro acesos por dentro** de noite, com luz quente (mais fraca nos pisos de
  estacionamento, e umas lojas mais acesas do que outras); o tambor da esquina aceso de cima a baixo.
- **A fachada iluminada:** projetores ao pé das fachadas da Rua Barão de São Francisco e do norte, e os postes do
  terraço acendem o chão.

## [0.21.0] — 2026-12-08

O estacionamento do Shopping Aldeia (quarta iteração da prova de conceito).

### Novo
- **Carros estacionados** nos dois pisos cobertos e no terraço (mais cheios em baixo); como os da rua, pode-se
  entrar num e sair com ele.
- **O terraço** com os lugares pintados, os postes de luz e as setas; vê-se de cima.
- **A sinalização:** o nome do piso nos pilares perto da rampa, as placas verdes da saída em cada piso e no terraço,
  e a cancela com o totem dos bilhetes à entrada.

### Corrigido
- A rampa em hélice é lisa (parecia uma escada) e tem um patamar à chegada ao terraço: o carro já não cai para a volta
  de baixo ao sair dela.

## [0.20.0] — 2026-12-08

O Shopping Aldeia com gente (terceira iteração da prova de conceito).

### Novo
- **Gente lá dentro:** quem anda no corredor de cada piso (nos dois sentidos, a contornar os átrios) e pára às
  montras, quem sobe e desce nas escadas rolantes, clientes dentro das lojas, filas nos balcões e gente sentada às
  mesas da praça de alimentação e à espera à porta do cinema.
- **O burburinho** de dentro do shopping.
- **O teto:** caixotões ao longo dos corredores e, por cima de cada átrio, uma cúpula de luz com nervuras.
- **Lojas mais variadas:** cada uma com a sua cor ao fundo e paredes de lado em tons diferentes, montras com estrado,
  manequins e produtos, e recheio próprio nos cafés, livrarias, farmácias e barbearias.

### Corrigido
- As árvores da mata do morro, a leste, já não entram no shopping (uma aparecia na praça de alimentação).

## [0.19.0] — 2026-12-08

O Shopping Aldeia mais parecido com o da rua (segunda iteração da prova de conceito).

### Novo
- **A fachada da Rua Barão de São Francisco:** o embasamento de granito sobe até ao segundo piso, com janelas em
  grelha; por cima, pilastras creme salientes e panos de vidro verde-azulado em grelha entre elas; na ponta sul as
  pilastras passam acima da platibanda, ligadas por treliças de aço.
- **Palmeiras-imperiais** no passeio da fachada e sebes em canteiros de granito encostadas ao embasamento.
- **O tambor da esquina** nas proporções das fotos: o térreo de granito com janelas altas e a porta, vasos com
  árvores, a faixa saliente do letreiro, a cornija funda e o tambor de vidro em grelha por cima.
- **A entrada do norte:** um pórtico de granito com o arco, o letreiro por cima e o átrio até ao corredor.
- **A saída de veículos** na ponta sul da fachada de oeste: o pórtico branco com a placa, as faixas no chão e o
  corredor de betão até à rampa.

### Corrigido
- A rampa em hélice já não atravessa as lajes: cada piso tem o buraco dela, com a parede à volta nos pisos de lojas e
  o parapeito nos de estacionamento, aberto onde a rampa chega; as saídas para os pisos de estacionamento e para o
  terraço ficam todas do mesmo lado, viradas para o piso.
- Os carros que entram pela saída de veículos já não chegam aos corredores das lojas.
- O shopping faz sombra (o sol já não entra pelo telhado).

## [0.18.0] — 2026-12-08

O shopping de Vila Isabel por dentro e por fora (primeira iteração da prova de conceito).

### Novo
- **Shopping Aldeia** (o shopping da Rua Barão de São Francisco, com nome inventado): a fachada de granito bordô com o
  corpo creme, as pilastras, as faixas de vidro e a fileira de janelas; o tambor de vidro da esquina com o letreiro; a
  entrada em semicírculo da Barão de São Francisco.
- **Por dentro, a pé:** três pisos de lojas com o corredor em anel à volta de uma ilha de lojas, praças redondas com
  átrios e escadas rolantes, lojas com letreiro e vitrines, lojas âncora, a praça de alimentação e o cinema no 3.º
  piso.
- **Estacionamento:** dois pisos cobertos e o terraço, com pilares, vagas pintadas e a rampa em hélice desde a rua.

## [0.17.0] — 2026-12-08

A cidade transitável: as passagens inferiores, os becos e os rios à vista.

### Novo
- **Rios com corrente**: a água dos córregos, dos canais e dos rios estreitos corre rio abaixo.
- **Espuma na arrebentação**: faixas de espuma vêm para a praia pela água rasa (Copacabana, Ipanema, Leblon).

### Corrigido
- **Taludes em grama e viadutos na altura**: as valas e os aterros das vias expressas eram rampas de calçada lisa, e os
  viadutos longos (a Linha Vermelha em São Cristóvão) iam rente ao chão entre os cruzamentos; agora os taludes são
  gramados e os viadutos sobem pelo menos 5,5 m.
- **Passagens inferiores que fechavam a pista**: onde uma via passa por cima de um túnel raso (as vias expressas e as
  ruas por cima das passagens inferiores), o chão abria-se e o carro parava, com os muros do túnel atravessados na
  pista. Agora a via de cima tem chão e o túnel passa por baixo dela.
- **Ruas que acabavam numa parede**: as passagens por baixo dos prédios estão abertas, os becos das favelas passam
  entre as casas, e os muros que cortavam uma rua têm o vão do portão.
- **Rampas dos viadutos em degraus**: o carro já não pula nas rampas dos viadutos e das pontes.
- **Pontes que acabavam em cima da pista de baixo**: o aterro do acesso invadia a pista por baixo; as pontes curtas
  passam agora por cima dela inteira.
- **Prédios em cima das pistas**: em viadutos como o da Transolímpica, em Magalhães Bastos, o tabuleiro vinha também
  como uma edificação da base da Prefeitura, à altura dele, e o carro batia nela; essas edificações saíram.
- **Rios que pareciam calçada**: os córregos, os canais e os rios estreitos aparecem como água ao longo do curso, e os
  que correm entre as pistas de uma avenida (o Maracanã, o Joana, o canal do Leblon) já não ficam debaixo das calçadas.
  A beira da água deixou de sair em degraus.
- **Caminhos dos parques rompidos** pelo chão nas encostas.
- **Menos trânsito e menos pedestres**: 60 carros em volta (eram 90) e menos gente a pé, quase ninguém longe dos
  prédios e menos ainda de noite.

## [0.16.0] — 2026-12-08

Gente sentada nos bancos, o bonde de Santa Teresa, o metrô na superfície e trânsito onde se vê.

### Novo
- **Noite com as ruas acesas**: a luz de todos os postes chega ao chão também ao longe, há postes nas ruas de
  paralelepípedo e de pedestres, o céu da cidade tem o brilho alaranjado e quase nenhuma estrela, e os carros do
  trânsito andam de faróis acesos.
- **Pessoas sentadas e à espera**: um terço dos lugares dos bancos tem alguém sentado, e nos pontos de ônibus há
  quem espere, sentado ou de pé.
- **Pedestres nas ruas de pedestres e nas praças**: o Saara, as ruas do Centro e os caminhos dos parques deixaram de
  estar vazios; há mais gente nas ruas de mais movimento.
- **Entrar no carro**: o jogador vai até a porta do motorista e se senta ao volante antes de arrancar.
- **O bonde de Santa Teresa** amarelo e aberto dos lados, com os bancos de madeira de lado a lado e o trólei (antes
  aparecia um VLT na linha dele).
- **Ônibus com traseira de verdade**: o vidro com o número da linha, a tampa do motor, as lanternas e a placa; o
  interior aparece mais escuro pelos vidros, como de dia.
- **Retrovisores** arredondados nos carros, e a cabine do metrô e do trem vista pelo para-brisa, com o letreiro aceso.
- **Ar-condicionado nas janelas** dos prédios de apartamentos, como nas ruas da Tijuca, do Grajaú e de Copacabana.

### Corrigido
- **O metrô na superfície** (a Linha 2, perto do Maracanã) aparecia como trem da SuperVia; agora são carros de
  metrô, compridos e sem pantógrafo, na cor da linha.
- **Trens, metrô e VLT em toda a cidade**: só apareciam perto de onde o jogo começava, e sumiam sempre que um bloco do
  mapa carregava.
- **Trânsito nas vias expressas e pontes**: os carros entram agora nas vias perto, pela importância de cada uma, e há
  mais carros nas ruas (90 à volta do jogador; eram 60).
- **Carros estacionados** em cima dos muros das rampas dos túneis e embaixo dos viadutos.
- **Degraus nas praças em declive**: os caminhos de pedestres seguem o chão.
- **Água onde não devia**: o mar aparecia em qualquer buraco abaixo do nível do mar (a passagem da estação do
  Catete virava um canal); agora só há mar no mar.
- **Passagens subterrâneas para pedestres** ficam debaixo do chão, com a entrada em escada (eram valas abertas na
  calçada).
- **Fiação nas avenidas dos subúrbios** também (antes só nas ruas menores), e os **telhados** de telha com a cor da
  telha velha vista de cima.
- **Árvores de rua do tamanho das de verdade** e em quase todas as ruas (Ipanema, Leblon e Copacabana tinham ruas
  inteiras sem nenhuma), também junto às fachadas; vistas do alto, as copas fecham-se por cima das ruas.
- **Menos telhados de telha** nos subúrbios e nas favelas (de cima são lajes cinzentas) e a beira das praias pela linha
  da costa.

## [0.15.0] — 2026-12-07

Os túneis de volta, a Escadaria Selarón, degraus de verdade, o ônibus novo e o metrô, o VLT e o trem novos.

### Novo
- **Ônibus novo**: carroceria arredondada, janelas com caixilhos, portas, letreiro aceso e, pelos vidros, os bancos e
  os balaústres amarelos.
- **Crianças** entre os pedestres.
- **Metrô, VLT e trem novos**: os carros com a frente arredondada, o pantógrafo, as portas e o salão à vista pelas
  janelas, nas cores de cada linha.

### Corrigido
- **Túneis**: o Marcello Alencar, o Rebouças, o Santa Bárbara e os outros estavam quebrados (por cima do terreno,
  fechando as ruas de cima, e com um degrau na boca que o carro não passava). Agora passam por baixo da cidade e
  dá para atravessá-los de carro.
- **Escadas com degraus**: as escadarias eram rampas lisas com riscas; agora têm os degraus (pela contagem do mapa,
  ou um a cada 17 cm de altura), e o jogador sobe degrau a degrau.
- **A Escadaria Selarón** com os 215 degraus em mosaico colorido (vermelho, amarelo, verde e azul) e as muretas
  forradas de azulejos.

## [0.14.0] — 2026-12-07

Pessoas de verdade nas calçadas, os Arcos da Lapa e menos palmeiras.

### Novo
- **Pessoas modeladas**: os pedestres e o próprio jogador deixaram de ser bonecos de cilindros. São pessoas com
  corpo, rosto, cabelo e roupa de verdade (homens e mulheres de várias idades, como a população do Rio), que andam,
  param e correm com movimentos capturados de pessoas reais.

### Corrigido
- **Arcos da Lapa**: sem as janelas e a casa que apareciam por cima e dentro dos arcos; agora brancos, como os reais.
- **Palmeiras** só perto do mar: a Zona Norte e o interior quase não têm mais (a Penha tinha a avenida cheia delas).
- **A praia ao sol** não escurece mais o céu.
- **Coberturas e passarelas no alto**: vistas de baixo, só apareciam as bordas, como barras soltas no céu.

## [0.13.0] — 2026-12-07

Campos de jogos, camelôs nas ruas de comércio e capim.

### Novo
- **Campos de jogos** com a sinalização: futebol com o gramado listrado, as linhas e as áreas; tênis; quadra
  poliesportiva.
- **Capim** nos gramados, de perto.
- **Ciclofaixas** pintadas nas ruas onde existem, com a faixa amarela do meio nas ciclovias, e **remendos** no
  asfalto.
- **Camelôs** também nas calçadas das ruas de comércio.
- **Barcos nas marinas** (a Glória, a Urca, Niterói): lanchas e veleiros amarrados aos píeres.
- **O mar turquesa** junto às praias (Copacabana, Ipanema): era azul-marinho até a areia.
- **Guarda-sóis coloridos** com cadeiras nas praias de Copacabana, Ipanema, Leblon e Barra.
- **Prédios sobre pilotis**: muitos prédios de apartamentos com o térreo aberto, as colunas e a portaria de vidro
  recuada (dá para passar por baixo).

### Mudado
- **As árvores das calçadas** maiores (oitis, amendoeiras, figueiras), e **os parques** com mais árvores.
- **Os telhados grandes de telha** em naves paralelas, com as cumeeiras.
- **Os caminhos asfaltados** em asfalto, com a faixa tracejada onde são compartilhados com as bicicletas (a Lagoa).
- **Letreiros grandes** nas lojas das ruas de comércio.
- **Postes de luz modernos** (colunas altas com braço) fora do Centro histórico e nas pontes.
- **Os carros estacionados** de luzes apagadas (à noite pareciam todos andando).
- **Mais leve**: os carros estacionados ao longe numa versão simplificada (o jogo roda mais rápido).

## [0.12.0] — 2026-12-07

Quintais, fiação, as árvores do Rio e chuva.

### Novo
- **Chuva**: o tempo muda sozinho (sol, céu nublado, chuva) e a tecla **Y** muda o tempo; com chuva o chão fica
  molhado, aparecem poças e a rua espelha as luzes dos carros e dos postes.
- **Grades e cercas** do OpenStreetMap: alambrados, gradis de ferro, guard-rails nas vias expressas e cercas vivas.
- **Quintais e lotes**: dentro das quadras, o chão que não é rua, praça nem jardim vira quintal de cimento, terra
  batida, mato, lajota e calçada (era tudo gramado); junto às ruas, calçada.
- **A fiação aérea**: postes de concreto com os cabos de energia, de telefone e de internet e os transformadores, em
  quase todas as ruas fora do Centro.
- **Muros, grades e cercas vivas** na frente das casas recuadas da rua, com o portão; muitos muros com pichação.
- **Comércio** em todo o térreo de muitos prédios das vias principais (Madureira, Penha, Méier), com letreiros e
  toldos.
- **Ciclovias** em asfalto vermelho com as faixas, **avenidas de palmeiras** e as **pistas do aeroporto** com a
  sinalização.
- **Postes de luz** nos tabuleiros das pontes.
- **Camelôs** nas ruas de pedestres: bancas com mercadoria e guarda-sol.
- **Placas de PARE e de dê a preferência** nos cruzamentos sem semáforo, e as **placas de direção** verdes nas
  avenidas, antes dos cruzamentos.
- **As árvores do Rio**: amendoeira, oiti, mangueira, pau-ferro, coqueiro e palmeira-imperial; e arbustos nos
  quintais, com buganvílias.

### Corrigido
- **Os penhascos de granito** (Pão de Açúcar, Corcovado, Dois Irmãos) ficam na rocha nua, cinzenta e com as
  listras escuras da água que escorre, sem mata por cima.
- **O mar** azul-esverdeado (era o verde-escuro do Douro), com a espuma da arrebentação na areia das praias.

### Mudado
- **O céu de dia** mais claro, com a névoa de calor e nuvens maiores; a cidade ao longe se desfaz na cor do céu, sem
  a faixa cinza no horizonte.
- **As calçadas**: as ondas de pedra portuguesa só no calçadão de Copacabana, de Ipanema e do Leblon; na encosta
  ficam planas, com um muro embaixo (eram rampas).
- **Mais carros estacionados**, dos dois lados das ruas.
- **Os telhados** com a telha de idades diferentes, e os galpões grandes com cobertura clara.

## [0.11.0] — 2026-12-06

As ruas cabem entre as fachadas.

### Novo
- **Comparar com o mundo real**: no mapa (M), o lugar onde você está abre no Google Maps, no Street View e no
  Google Earth (virados para onde a câmera olha), no Mapillary, no OpenStreetMap, no Bing e no Apple Maps.

### Corrigido
- **As ruas cabem entre as fachadas**: nas ruas estreitas do Centro e dos morros a pista não entra mais nos prédios,
  e os acessos param no portão da garagem.
- **Nada no meio da rua**: árvores, postes, bancos, lixeiras e balizadores que estavam na pista, nos trilhos ou dentro
  dos prédios vão para a calçada.
- **Coberturas**: postos de gasolina, pedágios e terminais de ônibus ganham uma laje sobre pilares (eram blocos
  maciços que os carros atravessavam).
- **Casas na encosta**: assentam num embasamento de pedra, com a porta no térreo, e nenhum telhado fica abaixo do
  terreno de cima; os andares recuados no alto dos prédios acompanham o prédio.
- **Ruas retas de lado**: a pista não se inclina mais de lado nas encostas; as calçadas acompanham o terreno.

## [0.10.0] — 2026-12-06

Os prédios na altura real, as favelas pelos limites oficiais e os marcos do Centro.

### Novo
- **A altura de cada prédio do município** vem da base de edificações da Prefeitura (Instituto Pereira Passos):
  90% dos prédios ficam a menos de 1,5 m ou 15% da altura real (eram 15%). Os andares recuados no alto dos prédios
  aparecem por cima deles.
- **As favelas pelos limites oficiais da Prefeitura**: 99,9% das casas dentro delas com o estilo de favela, e menos
  de 1% fora.
- **Linhas de transmissão** com as torres e os cabos, e a rede de postes (1.037 km).
- **O porto**: gruas e um navio no cais; os tanques, os silos, as chaminés e os faróis do mapa, com a altura certa.
- **Coberturas com vida**: piscinas nos prédios altos, painéis solares e telhas de várias idades.
- **Arquibancadas em degraus**: o Sambódromo e os campos de futebol.

### Corrigido
- **Catedral Metropolitana**: o tronco de cone de concreto de 75 m com os quatro vitrais, em vez de um cone em
  degraus.
- **Igreja da Candelária**: as torres e a cúpula.
- **Central do Brasil**: a estação deixou de ser uma caixa da altura da torre do relógio.
- **Theatro Municipal**: a cúpula, sem os blocos soltos no ar em volta.
- **Azulejo português** só em alguns sobrados do Centro (estava em 7,5% dos prédios baixos da cidade inteira).
- **Nada de casa na areia**: na praia, só quiosques.

## [0.9.0] — 2026-12-06

A Zona Oeste e São Gonçalo inteiro.

### Novo
- **A Zona Oeste inteira**: a Barra da Tijuca, o Recreio, Grumari, Jacarepaguá, Realengo, Bangu, Campo Grande,
  Guaratiba e Santa Cruz, com o relevo do levantamento a laser da Prefeitura. Novos lugares na viagem rápida:
  Barra da Tijuca, Recreio, Praia de Grumari, Freguesia, Realengo, Bangu, Campo Grande, Barra de Guaratiba e
  Santa Cruz.
- **São Gonçalo inteiro**, até a divisa com Itaboraí.
- **Os corredores do BRT** (TransOeste, TransCarioca, TransOlímpica e TransBrasil), só para ônibus.
- **As pistas dos aeroportos**: o Galeão, o Santos Dumont e Jacarepaguá, com os caminhos de circulação e os
  pátios.
- **Os semáforos funcionam**: nos cruzamentos com semáforo de verdade, os carros param no vermelho e no amarelo e
  arrancam no verde.

### Corrigido
- **O trânsito bate muito menos**: cada carro freia para quem está no caminho dele, também depois da curva e dentro
  do cruzamento, guarda distância (maior atrás dos ônibus) e dá a vez para a via maior e para quem vem da direita.

## [0.8.0] — 2026-12-06

Os viadutos de verdade, a ponte nas alturas e os Arcos da Lapa.

### Novo
- **Os Arcos da Lapa**: as duas ordens de arcos brancos, com 17,6 m de altura, e o bonde de Santa Teresa
  passando por cima.
- **Passagens subterrâneas** para pedestres por baixo das avenidas, com as rampas e escadas de entrada.

### Corrigido
- **A Ponte Rio–Niterói sobe até 72 m** no vão central, por onde passam os navios, em vez de ficar rente à água.
- **Os viadutos passam por cima das ruas.** A Linha Vermelha, a Linha Amarela, o Elevado do Gasômetro, os
  viadutos de Madureira, Cascadura e da Pavuna e os viadutos sobre a linha do trem estavam colados no chão;
  agora 98% dos cruzamentos têm pelo menos 5 m por baixo do tabuleiro (eram 7%), com pilares e as rampas de
  acesso em aterro.
- **Tabuleiros sem degraus**: as pistas sobem e descem com a inclinação de uma estrada.

## [0.7.0] — 2026-12-06

O relevo de verdade e a água no lugar.

### Novo
- **Paquetá**, no fundo da baía, com o casario, as praias e o cais das barcas. Novo lugar na viagem rápida: Ilha
  de Paquetá.

### Melhorado
- **O mapa pesa 149 MB em vez de 340**, mesmo com Paquetá: o relevo, as matas, os muros, as ruas e os prédios vão
  gravados de forma mais compacta (as árvores das matas e dos parques nascem no próprio jogo). Os bairros carregam
  mais rápido, principalmente em conexões lentas.

### Corrigido
- **O chão da cidade na altura certa.** O relevo vem agora do levantamento a laser da Prefeitura (o terreno de
  5 em 5 metros, sem os prédios, do Instituto Pereira Passos): Copacabana deixou de ficar num degrau de 10 m com
  rampa até a areia, os morros habitados que tinham sido rebaixados voltaram (a Rua Orica, na Penha, a 57 m), e as
  ruas planas ficaram planas. A cota das ruas fica a 12 cm do real, no meio.
- **Lagos, açudes e rios na altura da margem.** O açude da Floresta da Tijuca era um poço de 480 m no meio da
  serra; agora cada lago fica na cota da margem e os rios acompanham o vale.
- **Rios e canais a céu aberto**: o Canal do Mangue, o Maracanã, o Faria-Timbó e os rios de Niterói e São
  Gonçalo que o mapa só tinha como linha (580 km), com a largura de cada um.
- **Muros de cais** na Praça XV, no Caju e na orla de Niterói, em vez da rampa até a água.
- A orla do Centro de Niterói, o Porto do Rosa, o Jardim Imbuí e as baixadas de São Gonçalo não ficam mais
  debaixo d'água (eram 67 km de ruas alagadas).

## [0.6.0] — 2026-12-05

Niterói.

### Novo
- **Niterói**, do outro lado da baía: o Centro e a Praça Araribóia, Icaraí, a Boa Viagem, São Francisco,
  Charitas, Piratininga, Itaipu e a Região Oceânica, e o oeste de São Gonçalo. Novos lugares na viagem rápida:
  Niterói, Praia de Icaraí, MAC Niterói, Charitas, Piratininga, Praia de Itaipu, São Gonçalo, Alcântara e a
  Ponte Rio–Niterói (começa no tabuleiro, por cima da baía).
- **O MAC de Niterói**: o disco de Niemeyer sobre o mirante da Boa Viagem, com a faixa de janelas, o espelho de
  água e a rampa.

### Corrigido
- A borda do horizonte já não fica a flutuar nas encostas, junto aos bairros carregados.

## [0.5.0] — 2026-12-05

A Zona Sul e o horizonte.

### Novo
- **A Zona Sul**: o Flamengo, o Catete, Laranjeiras, Botafogo, a Urca e o Pão de Açúcar, Copacabana, Ipanema,
  o Leblon, a Lagoa, o Jardim Botânico, a Gávea, a Rocinha, o Vidigal e São Conrado. Novos lugares na viagem
  rápida: Copacabana, Arpoador, Ipanema, Leblon, Lagoa, Jardim Botânico, Gávea, Rocinha, Vidigal, São Conrado,
  Praia de Botafogo, Urca, Aterro do Flamengo, Laranjeiras e o Cristo Redentor.
- **O Cristo Redentor** no alto do Corcovado: a estátua de braços abertos sobre o pedestal, de frente para a
  baía, iluminada à noite e visível de longe.
- **O bondinho do Pão de Açúcar**: os cabos da Praia Vermelha ao Morro da Urca e daí ao Pão de Açúcar, com as
  cabines de vidro subindo e descendo.
- **Vê-se a cidade até ao horizonte**: para lá dos blocos carregados, o mapa inteiro em menos detalhe (os
  morros com a Mata Atlântica, o casario como um tapete de telhados e os prédios altos com as janelas, acesas
  à noite), em vez da parede de neblina a pouco mais de um quilômetro. Da Penha vê-se a Zona Norte inteira e a
  baía; da Zona Sul, o Corcovado e o Pão de Açúcar.
- **O mar e a Baía de Guanabara até o horizonte**, com as ondas e os reflexos.
- As favelas marcadas como tais no OpenStreetMap (a Rocinha, o Vidigal) ficam com as casas de tijolo e laje.

### Corrigido
- **Os morros com a altura toda**: tudo o que passava de 327 m (a serra da Tijuca, o Sumaré, os altos do
  Grajaú e do Andaraí) ficava achatado nessa altura, com as casas das encostas a flutuar. E os cumes a pique que
  o satélite corta (o Pão de Açúcar, o Corcovado, a Pedra da Gávea, os Dois Irmãos) sobem até a altitude do
  OpenStreetMap.
- **O chão de Copacabana e dos bairros de prédios**: o relevo do satélite mede o topo das coisas, e os
  quarteirões inteiros de prédios viravam lombas de 20 a 35 m (Copacabana subia da areia em rampa). Agora o chão
  é tirado pelos contornos dos prédios, e as planícies ficam planas.
- **O mar**: vem da linha da costa do OpenStreetMap (a Zona Sul e a enseada de Botafogo eram um gramado).
- As praias com areia clara até a água.

### Mudado
- A água já não faz um xadrez ao longe: as ondas são irregulares e acalmam com a distância.

## [0.4.0] — 2026-12-05

A Zona Norte inteira e o Centro.

### Novo
- **A Zona Norte inteira e o Centro**: da Tijuca, do Maracanã e de São Cristóvão ao Centro, à Lapa, a Santa
  Teresa e à Zona Portuária; e do Méier a Madureira, à Penha, à Pavuna e à Ilha do Governador. Novos lugares na
  viagem rápida: Praça Saens Peña, Feira de São Cristóvão, São Januário, Engenhão, Madureira, Igreja da Penha,
  Ilha do Fundão, Galeão, Ilha do Governador, Pavuna, Praça XV, Arcos da Lapa, Central do Brasil, Praça Mauá,
  Santa Teresa e Quinta da Boa Vista.
- **O mapa com os bairros e os pontos de interesse**: estações, shoppings, estádios, hospitais, universidades,
  museus e teatros, igrejas, parques e monumentos, cada tipo com a sua cor, e a legenda.
- **Modelos mais fiéis**: o Maracanã com o anel do telhado e a arquibancada aberta sobre o gramado (São Januário
  e o Engenhão também); o Condomínio do Tijolinho, da Rua Mendes Tavares até em frente ao Boulevard Rio Shopping,
  com os blocos de tijolinho aparente em volta da praça; os shoppings com as paredes cegas de concreto; a
  Catedral Metropolitana em cone; as torres de escritórios do Centro.
- **O VLT do Centro**, branco e articulado; o Metrô e os trens com as cores do Rio.

### Mudado
- As ruas, as calçadas e o meio-fio são montados no navegador (os mapas ficaram bem menores).

## [0.3.0] — 2026-12-05

A Zona Norte até o Méier e o Jacarezinho, com os prédios de verdade.

### Novo
- **Até o Méier e o Jacarezinho**: o mapa cresceu para a Zona Norte, de Vila Isabel, Grajaú e Andaraí até o
  Méier, o Engenho Novo, Sampaio, Riachuelo, Rocha e o Jacarezinho. Novos lugares na viagem rápida: Méier,
  Jacarezinho e Engenho Novo.
- **Os prédios de verdade**: os que faltam no OpenStreetMap (três em cada quatro) agora vêm do Overture Maps,
  com o contorno real visto nas imagens de satélite (Microsoft e Google). Acabaram os quarteirões de lotes
  inventados.
- **Favelas**: o Jacarezinho e os morros com casas de tijolo e laje, "puxadinhos" em cima da laje, ferros de
  espera nos cantos e caixas d'água azuis.
- **Telhados de fibrocimento** ondulado em muitas casas.
- **Ônibus novo**, de cantos arredondados, com os montantes das janelas e as caixas de roda.

### Mudado
- Paredes com manchas de umidade e escorridos de chuva; o branco não estoura mais ao sol; a pastilha não
  espelha o céu.
- A mata ao longe ficou mais leve (mais quadros por segundo).

## [0.2.0] — 2026-12-05

Gráficos: prédios com volume, gente na rua e o sol de fim de tarde.

### Novo
- **Prédios de apartamentos de pastilha**: os prédios altos agora têm fachada de pastilha cerâmica colorida,
  varandas de concreto salientes (com parapeito cheio, de vidro ou grade, e as abas dos lados), janelas de
  alumínio com persiana e lojas embaixo.
- **Fachadas em relevo** nos sobrados e casas: molduras, peitoris, cornijas, frontões e venezianas abertas;
  nas lojas, pilastras e friso com o letreiro. Platibanda nos terraços, casa de máquinas e caixa d'água nos
  prédios altos, empenas cegas onde o prédio encosta no vizinho.
- **Pedestres** andando nas calçadas, com roupas de várias cores.
- **Árvores nas calçadas** das avenidas e da maior parte das ruas; mais carros estacionados.
- **O sol na lente**: brilho e raios contra o sol, reflexos na lente, névoa quente, nuvens maiores e cor de
  fim de tarde. O jogo começa às 16h.
- **O carro por dentro**: pelos vidros dá para ver os bancos, o painel e o volante.

### Mudado
- Casas com as cores de verdade do Rio (amarelo, salmão, azul, verde, terracota), em vez de quase tudo
  branco.
- O meio-fio das calçadas ficou mais alto (15 cm).

## [0.1.0] — 2026-12-05

Primeira versão: a zona piloto do Rio de Janeiro.

### Novo
- **Vila Isabel, Grajaú e Andaraí em 3D**, rua a rua, feitos a partir do OpenStreetMap e do relevo de
  satélite: o Boulevard 28 de Setembro, a Praça Barão de Drummond, as ruas do Grajaú ao pé da serra, os
  morros com as casas de tijolo e laje (e a caixa d'água azul em cima) e o Maracanã ali do lado.
- **Tudo o que A Invicta já tem**: andar a pé, pegar um carro estacionado e dirigir, trânsito, ônibus, mapa
  com viagem rápida, dia e noite, luz e sombras realistas, lojas por dentro e propaganda de marcas que não
  existem (com humor carioca).
- **Palmeiras** nas ruas e nas praças, e as placas de carro do Mercosul.
