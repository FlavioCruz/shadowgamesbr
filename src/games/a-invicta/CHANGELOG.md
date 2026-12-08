# A Invicta: histórico de versões

A versão do jogo fica em `games.config.js` (campo `version`), no formato `MAIOR.MENOR.CORREÇÃO`.

## [0.26.0] — por publicar

### Melhorado
- **O carregamento sem a página parada:** os gráficos preparam-se todos de uma vez, em paralelo, antes do primeiro
  quadro, com o progresso no botão de entrar; o menu já não fica 15 a 25 s sem responder (a lista dos locais
  iniciais parecia não carregar) e entra-se no jogo uns 6 a 10 s mais cedo.

### Novo
- **Coberturas de vidro**: as palas e as coberturas das gares e do aeroporto (600 a 8000 m²) de vidro em caixilhos
  brancos (reflete o céu por cima, deixa passar a luz por baixo), com mais pilares brancos; as enormes de chapa clara.
- Menos azulejo nos prédios altos fora do coração da Baixa (o azulejo fica nas casas antigas estreitas) e as
  palmeiras inteiras só na marginal.
- **O Paço Episcopal** ao lado da Sé em reboco branco com as cantarias de granito (era granito escuro de ponta a ponta).
- **Cúpulas nas esquinas** dos prédios altos de ardósia da Baixa (a Avenida dos Aliados, Sá da Bandeira): a torre
  redonda no canto entre duas ruas, com o tambor de janelas, a cornija, a cúpula de ardósia e a lanterna; também nas
  esquinas cortadas e redondas.

### Corrigido
- As fachadas viradas para passeios largos e praças (como os Aliados) passam a contar como fachadas de rua (as
  montras, as trapeiras e as cúpulas não apareciam lá).
- Menos prédios de habitação com cara de escritório (o centro de Gaia): os de habitação do OSM nunca, os outros
  menos vezes.

## [0.25.0] — 2026-12-08

A cidade transitável: as passagens inferiores, as passagens por baixo dos prédios e os rios à vista.

### Novo
- **Rios com corrente**: a água dos ribeiros e dos rios estreitos corre rio abaixo.
- **Espuma na rebentação**: faixas de espuma vêm para a praia pela água rasa (Matosinhos, a Foz).

### Corrigido
- **Taludes em relva**: as valas e os aterros das autoestradas (a VCI, os nós das Antas) eram rampas de calçada
  lisa; agora são relvados.
- **Passagens inferiores que fechavam a estrada**: onde uma via passa por cima de um túnel raso (as autoestradas e as
  ruas por cima das passagens inferiores), o chão abria-se e o carro parava, com os muros do túnel atravessados na
  pista. Agora a via de cima tem chão e o túnel passa por baixo dela.
- **Ruas que acabavam numa parede**: as passagens por baixo dos prédios (as entradas das ilhas, as ruas que atravessam
  um prédio) estão abertas, e os muros que cortavam uma via têm o vão do portão.
- **Rampas dos viadutos aos degraus**: o carro já não salta nas rampas dos viadutos e das pontes.
- **Pontes que acabavam em cima da via de baixo**: o aterro do acesso invadia a faixa por baixo (nós de autoestrada,
  acessos ao aeroporto); as pontes curtas passam agora por cima dela inteira.
- **Rios que pareciam calçada**: os ribeiros, as valas e os rios estreitos aparecem como água ao longo do curso (o Rio
  Febros, o Rio Tinto, o Rio Torto), e a beira da água deixou de sair aos degraus.
- **Caminhos dos jardins rompidos** pelo chão nas encostas (o Palácio de Cristal).
- **Menos trânsito e menos peões**: 45 carros à volta (eram 70) e menos gente a pé, quase ninguém longe dos prédios e
  menos ainda de noite.

## [0.24.0] — 2026-12-08

Gente sentada nos bancos, comboios em toda a cidade e trânsito onde se vê.

### Novo
- **Noite com as ruas acesas**: a luz de todos os candeeiros chega ao chão também ao longe, há candeeiros nas ruas
  de paralelepípedo e de peões do centro histórico, o céu da cidade tem o brilho alaranjado e quase nenhuma estrela,
  e os carros do trânsito andam de faróis acesos.
- **Pessoas sentadas e à espera**: um terço dos lugares dos bancos tem alguém sentado, e nas paragens há quem espere
  o autocarro, sentado ou de pé.
- **Peões nas ruas de peões e nos jardins**: Santa Catarina, as Flores e os caminhos dos parques deixaram de estar
  vazios; há mais gente nas ruas de mais movimento.
- **Entrar no carro**: o jogador vai até à porta do condutor e senta-se ao volante antes de arrancar.
- **Autocarro com traseira a sério**: o vidro com o número da linha, a tampa do motor, os farolins e a matrícula; o
  interior vê-se mais escuro pelos vidros, como de dia.
- **Retrovisores** arredondados nos carros, e a cabina do metro e do comboio vista pelo para-brisas, com o letreiro
  aceso no nariz.

### Corrigido
- **Comboios e metro em toda a cidade**: só apareciam perto de onde o jogo começava, e sumiam sempre que um bloco
  do mapa carregava. Agora há composições nas linhas perto de onde se está.
- **Trânsito nas autoestradas e pontes**: a Ponte da Arrábida e as vias rápidas ficavam vazias; os carros entram
  agora nas vias perto, pela importância de cada uma, e há mais carros (70 à volta do jogador; eram 60).
- **Carros estacionados** em cima dos muros das rampas dos túneis e por baixo dos viadutos.
- **Socalcos nas praças em declive** (Miragaia): os caminhos pedonais seguem o chão.
- **Palmeiras** só junto ao mar (havia uma fila ao pé do Dragão).
- **Água onde não devia**: o mar via-se em qualquer buraco abaixo do nível do mar (as rampas dos túneis fundos);
  agora só há mar no mar.
- **Passagens subterrâneas para peões** ficam debaixo do chão, com a entrada em escada (eram valas abertas no passeio).
- **Telhados** com a cor da telha velha vista de cima (eram de um laranja vivo) e a **relva** menos amarela.
- **Mais coberturas planas e de zinco** no centro (a telha cobria o dobro da área real vista de cima) e as copas das
  árvores vistas do alto.

## [0.23.0] — 2026-12-07

Os túneis de volta, degraus de verdade, o autocarro novo e o metro, o elétrico e o comboio novos.

### Novo
- **Autocarro novo**: carroçaria arredondada, janelas com caixilhos, portas, letreiro aceso e, pelos vidros, os bancos
  e os varões amarelos.
- **Crianças** entre os peões.
- **Metro, elétrico e comboio novos**: o metro amarelo e branco com o nariz arredondado, o pantógrafo e as portas;
  o elétrico histórico grená e creme, com caixilhos de madeira, a caixa do destino e o trólei; as carruagens do comboio
  com as portas e o salão à vista pelas janelas.

### Corrigido
- **Túneis**: o de Ceuta e os outros estavam partidos (por cima do terreno, a fechar as ruas de cima, e com um degrau
  na boca que o carro não passava). Agora passam por baixo da cidade e atravessam-se de carro.
- **Escadas com degraus de granito**: as escadas (os Guindais, o Codeçal, a Vitória) eram rampas lisas com riscas;
  agora têm os degraus (pela contagem do mapa, ou um a cada 17 cm de altura), e sobe-se degrau a degrau.

## [0.22.0] — 2026-12-07

Pessoas a sério nos passeios e as praias do Atlântico com areia clara.

### Novo
- **Pessoas modeladas**: os peões e o próprio jogador deixaram de ser bonecos de cilindros. São pessoas com corpo,
  cara, cabelo e roupa a sério (homens e mulheres de várias idades), que andam, param e correm com movimentos
  captados de pessoas reais.

### Corrigido
- **As praias de Matosinhos, da Foz e de Gaia** com areia clara até à água (eram castanhas e gretadas, como o lodo
  das margens do Douro).
- **A praia ao sol** já não escurece o céu.
- **Coberturas e passadiços no alto**: vistos de baixo, só se viam as bordas, como barras soltas no céu.

## [0.21.0] — 2026-12-07

A Baixa em granito, campos de jogos e capim.

### Novo
- **Campos de jogos** com as marcas: futebol com a relva às riscas, as linhas e as áreas; ténis; polidesportivo.
- **Capim** nas relvas, de perto.
- **Ciclofaixas** pintadas nas ruas onde existem, e **remendos** no asfalto.
- **Barcos nas marinas** (o Freixo, Leixões): lanchas e veleiros amarrados aos passadiços.
- **A água rasa** junto às praias, verde-acinzentada (era azul-escura até à areia).
- **Prédios sobre pilotis**: alguns blocos de habitação com o rés-do-chão aberto, as colunas e a entrada de vidro.

### Mudado
- **A Baixa**: os prédios altos dos Aliados e de Sá da Bandeira em cantaria de granito, muitos com telhado de ardósia;
  o granito mais claro, como o real.
- **Os parques** com mais árvores (a copa quase fechada).
- **Os telhados grandes de telha** em naves paralelas, com as cumeeiras (as caves de Gaia).
- **Os caminhos asfaltados** dos parques em asfalto (eram calçada).
- **Candeeiros modernos** (colunas altas com braço) fora do centro histórico e nas pontes; os de ferro ficam no
  centro.
- **Os carros estacionados** de luzes apagadas (à noite pareciam todos a andar).
- **Mais leve**: os carros estacionados ao longe numa versão simplificada (o jogo corre mais depressa).

## [0.20.0] — 2026-12-07

Quintais, cabos, árvores e chuva.

### Novo
- **Chuva**: o tempo muda sozinho (sol, céu nublado, chuva) e a tecla **Y** muda-o; com chuva o chão molha-se,
  formam-se poças e a rua espelha as luzes dos carros e dos candeeiros.
- **Cercas** do OpenStreetMap: redes de arame, gradis de ferro, rails de proteção nas estradas e sebes.
- **Quintais e lotes**: dentro dos quarteirões, o chão que não é rua, praça nem jardim é um mosaico de quintais de
  cimento, terra batida, mato, ladrilho e calçada (era um cinza liso); junto às ruas, calçada.
- **Fiação aérea** nos bairros de fora do centro: postes de betão com os cabos e os transformadores.
- **Muros, sebes e gradis** na frente das casas recuadas da rua, com o portão; alguns muros com grafites.
- **Lojas** em todo o rés-do-chão de muitos prédios das ruas principais, com letreiros e toldos.
- **Ciclovias** em asfalto vermelho com as linhas, e as **pistas do aeroporto** com as marcas.
- **Candeeiros** nos tabuleiros das pontes.
- **Placas de STOP e de cedência de passagem** nos cruzamentos sem semáforo, e as **placas de direção** azuis nas
  avenidas, antes dos cruzamentos.
- **Sete espécies de árvore**: plátano, tília, magnólia, carvalho, pinheiro-manso, pinheiro-bravo e eucalipto; e
  arbustos nos quintais, alguns floridos.

### Mudado
- **O céu de dia** mais claro, com a névoa de calor e nuvens maiores; a cidade ao longe desfaz-se na cor do céu, sem
  a faixa cinzenta no horizonte.
- **Os passeios** em granito (cubos cinzentos e lajes, alguma calçada branca), sem as ondas de Lisboa; na encosta
  ficam planos, com um muro por baixo (eram rampas).
- **Mais carros estacionados**, dos dois lados das ruas.
- **Os blocos de habitação** fora do centro com pastilha, reboco ou azulejo e varandas (pareciam escritórios).
- **Os telhados** com a telha de idades diferentes, e os pavilhões grandes com cobertura clara; a relva verde.

## [0.19.0] — 2026-12-06

As ruas cabem entre as fachadas.

### Novo
- **Comparar com o mundo real**: no mapa (M), o sítio onde se está abre-se no Google Maps, no Street View e no
  Google Earth (virados para onde olha a câmara), no Mapillary, no OpenStreetMap, no Bing e no Apple Maps.

### Corrigido
- **As ruas cabem entre as fachadas**: nas ruas estreitas da Baixa, da Ribeira e de Miragaia a faixa já não entra
  pelos prédios, e os acessos param à porta da garagem.
- **Nada no meio da rua**: as árvores, os candeeiros, os bancos, as papeleiras e os pilaretes que estavam em cima da
  faixa, dos carris ou dentro dos prédios passam para o passeio.
- **Coberturas**: as bombas de gasolina, as portagens e os cais de autocarros têm uma laje sobre pilares (eram
  caixas cheias que os carros atravessavam).
- **Casas na encosta**: assentam num embasamento de pedra, com a porta ao nível do rés-do-chão, e nenhum telhado fica
  abaixo do terreno de cima.
- **Ruas direitas de lado**: a faixa já não se inclina de través nas encostas; os passeios acompanham o terreno.

## [0.18.0] — 2026-12-06

Os prédios à altura real, os marcos reconhecíveis e o porto.

### Novo
- **A altura de cada prédio medida do ar**: onde o OpenStreetMap não diz a altura nem os andares, ela vem do
  levantamento a laser da Direção-Geral do Território (a superfície com os prédios menos o terreno), em 140 mil
  prédios. Nas encostas, o telhado fica à cota medida, sem casas enterradas no terreno de cima.
- **Linhas elétricas**: as de alta tensão com as torres de treliça e os cabos, e as de baixa tensão com os postes de
  betão (736 km).
- **O porto**: gruas nos cais de Leixões e de Miragaia e um navio de contentores amarrado em Leixões; os tanques, os
  silos, as chaminés e os faróis do mapa, com a altura certa.
- **Telhados com vida**: painéis solares nos armazéns e em algumas casas, e a telha de várias idades (nova, antiga,
  desbotada, com musgo).
- **Bancadas em degraus** nos campos de futebol, viradas para o relvado.

### Corrigido
- **Torre dos Clérigos**: sobe por andares até à pirâmide, como está no OpenStreetMap (a igreja inteira era uma
  caixa de 66 m).
- **Casa da Música**: o poliedro branco de faces inclinadas, em vez de uma caixa.
- **Palácio da Bolsa**: a cúpula de vidro do Pátio das Nações por cima do telhado.
- **Cúpulas e pirâmides** com a altura do telhado do mapa: as torres da Sé, a igreja da Serra do Pilar.

## [0.17.0] — 2026-12-06

Semáforos.

### Novo
- **Os semáforos funcionam**: nos cruzamentos onde há semáforos de verdade, os carros param na linha no vermelho
  e no amarelo e arrancam no verde, com os dois sentidos do cruzamento a alternar.
- **A pista do Aeroporto Francisco Sá Carneiro**, com os caminhos de circulação e as placas de estacionamento dos
  aviões.

### Corrigido
- **O trânsito bate muito menos**: cada carro trava para quem está no seu caminho, também depois da curva e dentro
  do cruzamento, mantém a distância (maior atrás dos autocarros) e cede a passagem à via maior e a quem vem pela
  direita. Os engarrafamentos sem saída numa rotunda desfazem-se.

## [0.16.0] — 2026-12-06

Os viadutos por cima das ruas.

### Corrigido
- **Os viadutos passam por cima do que cruzam.** A A28 em Leixões, os nós da VCI, da A4 e da Circunvalação e os
  viadutos sobre as linhas de comboio e de metro estavam ao nível da rua; agora 98% dos cruzamentos têm pelo
  menos 5 m por baixo do tabuleiro (eram 12%), com pilares e as rampas de acesso em aterro.
- **Tabuleiros sem degraus**: as pontes sobem e descem com a inclinação de uma estrada, em vez de saltos de metros
  nas pontas.
- **As pontes do Douro à altura real**, medida no levantamento a laser com as pontes (a do Infante a 76 m, a do
  Freixo a 41 m, a da Arrábida a 69 m).
- As trincheiras debaixo das pontes (a linha de Leixões, a VCI) deixaram de ficar meio cheias de terra.

### Novo
- **Passagens inferiores a pé**: os túneis de peões por baixo das avenidas, com as rampas e escadas de entrada.

## [0.15.0] — 2026-12-06

A água no sítio, e um mapa com menos de metade do tamanho.

### Melhorado
- **O mapa pesa 51 MB em vez de 128**: o relevo, as matas, os muros, as ruas e os prédios vão gravados de forma
  mais compacta (as árvores das matas e dos parques nascem no próprio jogo). Os bairros carregam mais depressa,
  sobretudo em ligações lentas.

### Corrigido
- **Os lagos e os rios ficam à altura da margem.** O lago do Jardim de Arca d'Água era um poço de mais de cem
  metros, ao nível do mar no meio do planalto; o mesmo em 538 lagos, tanques e ribeiros do mapa. Agora cada um
  fica à cota da sua margem, e os rios que descem acompanham o vale.
- **Os rios e ribeiros a céu aberto aparecem**: o Leça, o Tinto, o Torto, a ribeira da Granja e as outras linhas
  de água que o mapa só tinha como linha (quase 241 km), com a largura de cada uma.
- **Muros de cais** de cantaria na Ribeira, em Gaia, em Leixões e ao longo do Douro, em vez da rampa clara até à
  água.
- As ruas da Afurada, de Massarelos e da Bandeirinha já não ficam debaixo de água.
- A Rua da Pedra do Cão e a orla de Canidelo já não têm um degrau de sete metros.
- Por baixo das pontes e dos viadutos já não há uma crista de terra ao longo do tabuleiro.

## [0.14.0] — 2026-12-06

O relevo verdadeiro.

### Corrigido
- **O Porto voltou à sua altura.** Na versão anterior o chão dos quarteirões tinha afundado dezenas de metros
  (os Clérigos estavam a 8 m de altitude, a Casa da Música a 22 m), as avenidas tinham virado cristas entre
  quarteirões no fundo e o centro estava cercado de morros nus que não existem. O relevo vem agora do
  levantamento LiDAR da Direção-Geral do Território (o terreno de 2 em 2 metros, já sem prédios): os Clérigos
  a 78 m, a Sé a 76 m, São Bento a 57 m, a Casa da Música a 86 m, cada um a menos de um metro do real.
- As pontes do Douro ficam à altura certa por cima do rio (o tabuleiro de cima da Ponte Luiz I a 60 m).

## [0.13.1] — 2026-12-05

### Corrigido
- A borda do horizonte já não fica a flutuar nas encostas, junto aos bairros carregados.

## [0.13.0] — 2026-12-05

O horizonte.

### Novo
- **Vê-se a cidade até ao horizonte**: para lá dos blocos carregados, o mapa inteiro em menos pormenor (o
  relevo, a mata, o casario como um tapete de telhados e os prédios altos com as janelas, acesas à noite), em
  vez da parede de neblina a pouco mais de um quilómetro. Do alto da Serra do Pilar ou dos Clérigos vê-se o
  Porto e Gaia inteiros, e a foz e o mar ao fundo.
- **O mar e o rio até ao horizonte**, com as ondas e os reflexos.

### Corrigido
- **O chão debaixo dos quarteirões**: o relevo do satélite mede o topo das coisas, e os quarteirões grandes de
  prédios ficavam como lombas de vários metros; agora o chão é tirado pelos contornos dos prédios.
- **O mar pela linha da costa**: o mar da Foz e de Matosinhos vem da linha da costa do OpenStreetMap.

### Mudado
- A água do Douro já não faz um xadrez ao longe: as ondas são irregulares e acalmam com a distância.
- Na qualidade baixa, menos peso: as árvores, os carros estacionados, as varandas e as fachadas em relevo só
  mais perto, menos peões e sem o brilho do sol na lente.

## [0.12.0] — 2026-12-05

O mapa com os bairros e os pontos de interesse.

### Novo
- **O mapa (M) com os bairros e os pontos de interesse**: estações, centros comerciais, estádios, hospitais,
  universidades, museus e teatros, igrejas, jardins e miradouros e monumentos, cada tipo com a sua cor, e a
  legenda.
- **Os estádios em betão**, com o relvado à vista; o Estádio do Dragão voltou a aparecer inteiro (os prédios
  com só algumas partes mapeadas no OpenStreetMap desapareciam).

### Mudado
- As ruas, os passeios e os lancis são montados no navegador: o mapa do Grande Porto ficou com uma fração do
  tamanho.

## [0.11.0] — 2026-12-05

O Grande Porto.

### Novo
- **O Grande Porto inteiro**: o mapa cresce do Centro Histórico e Gaia para o Porto todo, Gaia, Matosinhos, a
  Maia e Gondomar (cerca de 360 km²), com as pontes todas (Arrábida, Infante, São João, Maria Pia, Freixo).
- **Novos lugares na viagem rápida**: Casa da Música, Foz do Douro, Parque da Cidade, Praia de Matosinhos,
  Estádio do Dragão, Hospital de São João, Aeroporto, Maia e Gondomar.
- Os transportes sobre carris com as cores de cada cidade.

## [0.10.1] — 2026-12-05

Mais uma passada nos gráficos.

### Novo
- **Trapeiras** nos telhados de telha virados para a rua, por cima de cada vão (nas casas antigas).
- **Autocarro novo**, de cantos arredondados, com os montantes das janelas e as cavas das rodas.

### Mudado
- Paredes com manchas de humidade e escorridos da chuva; o branco já não estoura ao sol.
- As matas ao longe ficaram mais leves (mais quadros por segundo).
- O mapa do Porto passa a ser recortado do extrato do OpenStreetMap da Geofabrik (já não depende do Overpass).

## [0.10.0] — 2026-12-05

Gráficos: fachadas com volume de verdade, gente na rua e a luz de fim de tarde.

### Novo
- **Fachadas em relevo**: as janelas e portas ganham moldura de granito com filete, peitoril saliente, cornija
  ou frontão por cima, fecho, almofada e portadas abertas de madeira; as lojas ganham pilastras, friso com o
  letreiro e soco. Tudo é geometria (com sombra), desenhada perto da câmara; ao longe fica o desenho do
  shader, no mesmo sítio.
- **Prédios menos "caixote"**: cornija em três degraus, soco de pedra ao longo do passeio, platibanda nos
  terraços, casa das máquinas nos prédios altos, empenas cegas onde o prédio encosta no vizinho e o topo das
  paredes sem meias janelas cortadas pelo telhado.
- **Peões**: gente a andar nos passeios (e alguns parados), com roupa de várias cores.
- **Árvores nos passeios** das avenidas e de algumas ruas; mais carros estacionados.
- **O sol na lente**: brilho e raios quando se olha contra o sol, reflexos na lente, neblina quente no ar,
  nuvens maiores e cor de fim de tarde. O jogo começa às 16h30.
- **O carro por dentro**: pelos vidros veem-se os bancos, os encostos de cabeça, o tablier e o volante.

### Mudado
- O lancil dos passeios ficou mais alto (15 cm).

## [0.9.0] — 2026-12-05

Fachadas com mais relevo.

### Novo
- **Cunhais e cintas**: muitas casas de reboco e azulejo ganham cunhais de granito em relevo nas esquinas
  que dão para a rua e uma cinta de pedra por cima do rés-do-chão, como no Porto antigo (menos "caixote").

### Corrigido
- As matrículas apareciam de pernas para o ar.

## [0.8.0] — 2026-12-05

Um motor para várias cidades e mapas mais leves.

### Mudado
- **Os prédios montam-se no navegador**: os blocos do mapa trazem só as plantas dos prédios (contorno, alturas,
  estilo, que lados dão para a rua) e o jogo monta as paredes, os telhados, as varandas e os letreiros em
  segundo plano, sem engasgar. A zona piloto passou de 27,8 MB para 12,6 MB, o que abre caminho para o Grande
  Porto inteiro.
- **Um motor para várias cidades**: o Porto passou a ser uma configuração do motor (o sol, a partida, as
  marcas inventadas, as matrículas, o átrio de São Bento), para as próximas cidades usarem o mesmo jogo.

## [0.7.0] — 2026-12-05

Interiores.

### Novo
- **Lojas por dentro**: as lojas com letreiro abrem-se quando se chega perto a pé. A montra da porta desaparece
  e lá dentro há um café (balcão, vitrina de bolos, máquina de café, garrafas, mesas), uma mercearia
  (prateleiras com mercadoria, frigorífico, caixa), uma barbearia ou uma loja, conforme o letreiro, com luz
  própria e paredes de verdade.
- **O átrio da Estação de São Bento**: as arcadas da fachada abrem-se e entra-se no átrio, com painéis de
  azulejo azul e branco, friso, teto de vigas de madeira, candeeiros suspensos, bilheteiras, bancos e o relógio.

## [0.6.0] — 2026-12-05

Trânsito, transportes e desempenho.

### Novo
- **Trânsito**: carros e autocarros nas ruas reais (pela direita, respeitam os sentidos únicos, abrandam nas
  curvas e atrás de quem vai à frente, e param se baterem no carro do jogador, que é empurrado).
- **Transportes**: o metro ligeiro (cinco módulos articulados) atravessa a Ponte Luiz I e corre as linhas à
  superfície; os elétricos históricos nas linhas de elétrico e os comboios nas de comboio, de ponta a ponta,
  com paragem e volta nas pontas.

### Mudado
- **Desempenho**: cada tipo de objeto repetido (candeeiros, varandas, árvores de perto e de longe, carros
  estacionados…) é uma só malha para o mundo todo, refeita com o que está ao alcance quando a câmara anda (as
  chamadas de desenho já não crescem com o número de blocos: é a base para o mapa grande); pré-passagem de
  profundidade para os prédios e o terreno; o céu lê a atmosfera do cubo do ambiente; sombras por cascata (os
  objetos pequenos só nas de perto, as árvores muito longe sem sombra, as cascatas de longe refeitas menos
  vezes, filtro mais simples ao longe); menos amostras no SSAO. 60 q/s em 1080p na qualidade Alta numa RTX 3060
  de portátil (a versão anterior ficava pelos 23).
- Varandas com muito menos polígonos.

## [0.5.0] — 2026-12-05

Mais perto de um GTA moderno: começa-se ao volante, carro novo, prédios menos "caixote" e publicidade.

### Novo
- **Começa-se ao volante**, na via em frente à Estação de São Bento, com a câmara de perseguição baixa e
  colada ao carro (volta sozinha para trás dele).
- **Carro novo**: carroçaria lisa (capot, para-brisas, tejadilho e traseira arredondados, cavas das rodas),
  pintura metalizada com verniz e reflexos, vidros escuros com pilares, barra de LED atrás, faróis, luzes de
  travão, matrículas portuguesas, frisos das portas, espelhos e jantes de cinco raios.
- **Varandas de verdade** nas fachadas que dão para a rua: laje de granito com mísulas e grade de ferro.
- **Telhados**: todos os de telha ganham águas inclinadas e beiral saliente; chaminés; nos terraços,
  aparelhos de ar condicionado, antenas e depósitos de água.
- **Lojas**: letreiros com nomes inventados (acesos à noite) e toldos às riscas.
- **Publicidade de marcas que não existem**, com humor do Porto: MUPIs nos passeios e outdoors nos
  terraços, retroiluminados à noite.

### Mudado
- As lojas e as varandas são decididas pelo gerador e lidas pelo shader (as duas partes concordam vão a vão).
- Formato dos blocos: secção nova de pormenores (desenhados em instâncias, só de perto).

## [0.4.0] — 2026-12-05

A rua: mobiliário urbano, reflexos e o rio.

### Novo
- **Passadeiras** zebradas (dos nós de passadeira e dos semáforos do OSM), **semáforos** que mudam de
  vermelho para verde, **abrigos de paragem** com anúncio iluminado, **bancos**, **papeleiras** e
  **pilaretes** de ferro na beira dos passeios da Baixa (baixados à parte do OSM: highway=crossing,
  bus_stop, amenity=bench, waste_basket, barrier=bollard).
- **Reflexos no ecrã (SSR)**: o Douro reflete as margens, a ponte e, à noite, as luzes da cidade; os vidros,
  os azulejos e a pintura dos carros refletem o que está à frente (não só o céu).
- **Azulejo de padrão** pintado numa textura com mipmaps (já não cintila ao longe); alguns prédios em verde ou
  amarelo.

### Mudado
- Asfalto mais escuro, lajes de granito mais escuras, caminhos de paralelos à beira-rio em granito (eram
  calçada branca), muros de suporte em cantaria de granito, a linha de água com limo nas escarpas.
- As lâminas das portadas e os estores deixam de cintilar ao longe.

## [0.3.0] — 2026-12-05

O trecho entre a Estação de São Bento e a Ponte Luiz I em busca do visual de um jogo moderno (continua).

### Mudado
- **Texturas fotográficas** (Poly Haven, CC0) com relevo e rugosidade: asfalto gasto, paralelos de granito,
  calçada portuguesa, lajes, lancis, reboco, cantaria, telha, ardósia, rocha das escarpas, relva e casca de
  plátano, sem repetição visível.
- **Fachadas construídas vão a vão**: janelas recuadas na espessura da parede (o sol entra no vão e os
  ombrais fazem sombra), molduras, peitoris e faixas de granito, caixilhos de madeira com pinázios, grades de
  varanda, portadas, portas almofadadas, montras com mercadoria e estores (alguns com grafíti), cornijas de
  pedra e sujidade junto à rua; as janelas ficam centradas em cada parede.
- **Estação de São Bento**: cantaria rusticada, arcadas no rés-do-chão, janelões com frontão, pilastras e
  mansardas de ardósia com trapeiras.
- **Ponte Luiz I** com modelo próprio: o arco de ferro em crescente, treliçado e contraventado, as vigas do
  tabuleiro de cima, os pilares de treliça, o tabuleiro de baixo pendurado e as torres de granito.
- **Árvores novas**: plátanos e pinheiros-mansos com ramos, casca e copa de folhas que deixam passar a luz e
  mexem com o vento.
- **Noite**: os candeeiros e as lanternas de parede das ruas do centro iluminam o chão e as fachadas; o carro
  tem faróis.

## [0.2.0] — 2026-12-05

Gráficos novos (prévia: o trabalho no realismo continua).

### Mudado
- **Luz física em HDR**: sol no sítio certo para o Porto e a hora, céu com dispersão da atmosfera e nuvens,
  luz do céu e reflexos do céu em todas as superfícies (vidros, azulejos, carros, o Douro), perspetiva aérea.
- **Sombras do sol** em três cascatas, oclusão ambiente (SSAO), bloom, exposição automática, tons ACES e
  antisserrilhado temporal (TAA).
- **Janelas com interior**: atrás do vidro vê-se o quarto (paredes, chão, teto, móveis, cortinas); à noite
  umas acendem-se, e as montras ficam iluminadas.
- **Carro novo**, com carroçaria arredondada, cabine de vidro, faróis e jantes de liga; à chegada há um carro
  ao lado de quem começa a jogar.
- Novo lugar de partida: a **Estação de São Bento**. Nova definição: **Qualidade gráfica** (Baixa, Média,
  Alta, Ultra), escolhida sozinha na primeira visita conforme a placa de vídeo.

## [0.1.0] — 2026-12-05

Primeira versão, com a zona piloto: a Baixa, a Ribeira, a Sé e Vila Nova de Gaia (cerca de 3,3 × 2,9 km).

### Novo
- **O Porto em 3D a partir de dados abertos**: as ruas, os prédios, as pontes, os túneis, os parques e as
  árvores vêm do OpenStreetMap, e o relevo vem do Copernicus GLO-30. Um gerador (`pipeline/porto/`) transforma
  esses dados em blocos de 500 m, que o jogo carrega à volta do jogador e descarta quando ficam para trás.
- **Pontes que não deformam o terreno**: a Ponte Luiz I tem os dois tabuleiros, o de baixo a uns 9 m, junto ao
  rio, e o de cima a uns 60 m, com o arco. Dá para andar e conduzir nos dois, e o leito do Douro continua lá em
  baixo. As ruas que chegam a uma ponte sobem ou descem até ela. Os túneis têm a entrada aberta.
- **Prédios com fachada**: as janelas, as portas, as varandas e as montras vêm de um atlas de fachadas pintado
  na hora. Há telhados de telha e paredes de várias cores, e as janelas acendem-se à noite.
- **O Douro animado**, com o céu refletido; passeios em calçada, relva, areia e o granito da cidade.
- **A pé ou de carro**: andar, correr, saltar e nadar. F entra no carro estacionado mais perto. O carro tem
  derrapagem com o travão de mão, sente as subidas e bate nos prédios.
- **Dia e noite**: T avança a hora. O sol, a luz, o nevoeiro e os candeeiros acompanham a hora.
- **Mapa e minimapa**: M abre o mapa da cidade com os bairros. Clicar no mapa leva o jogador para esse sítio.
  Há também lugares de partida (Ribeira, Aliados, Luiz I em cima e em baixo, Sé, Gaia).
- **Definições**: volume, distância de visão, resolução, sensibilidade do rato e o contador de FPS.
