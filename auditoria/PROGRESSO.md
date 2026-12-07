# Progresso das correções

A memória do trabalho entre uma vez e outra (`PROMPT-CORRECOES.md`, "Rodando sem supervisão"). Uma entrada curta por rodada: o que mudou, os números antes e depois, onde estão as capturas, o que falta. O estado de cada critério fica na tabela; as rodadas vêm depois, da mais nova para a mais antiga.

## Estado dos critérios

| Fase | Critério | Antes | Agora | Meta | Estado |
|---|---|---|---|---|---|
| 0 | Porto: cota dos lugares contra o real (Lidar DGT) | até 70 m abaixo | máx. 0,5 m | < 5 m | cumprido |
| 0 | Porto: pontos de rua > 10 m abaixo do satélite (`relevo-dsm.py porto`) | 52% | 0,3% (2 pontos; o Lidar mostra que o jogo está certo e o satélite mede a superfície) | 0% | cumprido |
| 1 | Porto: erro mediano de cota nas ruas, contra o Lidar (`relevo-comparar.py porto`) | 9,8 m | 0,09 m | ≤ 0,5 m | cumprido |
| 1 | Porto: pontos de rua com erro > 2 m | 78,4% | 0,2% | ≤ 3% | cumprido |
| 1 | Porto: trechos planos com > 5% de rampa no jogo | 47,1% | 0% | ≤ 1% | cumprido |
| 1 | Rio: erro mediano de cota nas ruas (`relevo-comparar.py rio`) | 1,75 m | 0,12 m | ≤ 0,5 m | cumprido |
| 1 | Rio: pontos de rua com erro > 2 m | 47% | 0,8% | ≤ 3% | cumprido |
| 1 | Rio: trechos planos com > 5% de rampa | 7,8% | 0% | ≤ 1% | cumprido |
| 1 | Rio: ladeiras reais achatadas | 43% | 0% | ≤ 5% | cumprido |
| 1 | Água afundada (`agua-afundada.ts`, corpos com a superfície > 3 m abaixo da margem) | Porto 538 corpos em 211 blocos; Rio 376 blocos | Porto 3 corpos de 4 m; Rio 2 de 3 m | 0 | quase: no Porto, um é o lago da Pedreira Jaime Ribeiro (um lago de pedreira fica mesmo abaixo da borda) e dois são retalhos de rio com menos de 0,1 ha; no Rio, 0,1 ha no Maracanã e 3,1 ha em São Gonçalo, fora do Lidar. Fica como está |
| 1 | Degraus entre o mar e a água com nível próprio (`degraus-agua.ts`, nova) | Porto 19,7 km; Rio 34,2 km (no mapa da rodada 2) | Porto 0,09 km; Rio 0,08 km | 0 | cumprido |
| 1 | Ruas de carro abaixo da água (`ruas-inundadas.ts`) | 67,4 km / 9,6 km | Rio 0,3 km / Porto 0,0 km | 0 | cumprido no Porto; Rio 0,3 km em 10 blocos (o resto da Portuguesa e de Cocotá, na Ilha do Governador) |
| 1 | Cursos d'água a céu aberto presentes (`cursos-agua.ts`) | só os que têm área | Porto 99,5% de 241 km; Rio 96,9% de 581 km | ≥ 95% | cumprido |
| 1 | Paquetá no mapa | fora | dentro, com lugar na viagem rápida | dentro | cumprido |
| 1 | Orla de Leixões, Ribeira, Gaia, Centro de Niterói, Caju, Praça XV contra a ortofoto (`pares/f1o-*-top.jpg`) | cais inundados ou barranco de grama | contorno igual ao da foto, nada inundado, muro de cais | contorno igual | cumprido (o desenho do porto de Leixões é mais simples que o real) |

**Fase 0: cumprida e publicada (A Invicta 0.14.0).**

**Fase 1 e empacotamento: cumpridos e publicados (A Invicta 0.15.0, Cidade Maravilhosa 0.7.0).**

| Emp. | Mapa do Rio (`niteroi`, já com Paquetá) | 340 MB (383 com Paquetá) | 149,1 MB | ≤ 150 MB | cumprido |
| Emp. | Mapa do Porto (`completo`) | 127,9 MB | 51,3 MB | ≤ 60 MB | cumprido |
| Emp. | Nada mudou de lugar (`construcao.ts`, emendas entre blocos) | 0 | 0 | 0 | cumprido |
| Emp. | Site inteiro depois das áreas novas do Rio | não cabe | 200 MB de mapas hoje | ≤ 700 MB | a medir quando a Zona Oeste e São Gonçalo entrarem |

| 2 | Cruzamentos em desnível com 5 m ou mais (`cruzamentos-desnivel.py`) | Rio 7%, Porto 12% | Rio 98,3% (1.592 de 1.620), Porto 98,1% (1.354 de 1.380) | ≥ 97% | cumprido |
| 2 | Tabuleiros de rua com rampa > 12% (`construcao.ts`) | Rio 53%, Porto 48% | Rio 0,3% (9 de 3.399), Porto 0,1% (2 de 1.523) | ≤ 2% | cumprido |
| 2 | Ponte Rio–Niterói, vão central (`pontes-altura.py rio`) | 14 m | 72,2 m (gabarito de 60 m do OSM e a viga) | 72 m | cumprido |
| 2 | Arcos da Lapa (captura `pares/f2-rio.jpg`) | parede de dois andares com janelas | duas ordens de arcos, 17,6 m, o bonde por cima | duas ordens, 17 m, bonde | cumprido (a cor ainda é cinza claro, não o branco caiado) |
| 2 | Pontes do Douro contra o Lidar de superfície (`pontes-mds.py`, nova) | Luiz I 53,6 contra ~63, Infante com pilares | Arrábida −2,7 m; Luiz I sup. −2,5; Maria Pia +2,7; São João −0,4; Freixo 0,0; Infante 76,2 no meio contra 76,4 (−3,3 na mediana da metade central) | a menos de 3 m | cumprido no essencial (a Infante desce um pouco cedo para as pontas) |
| 2 | Passagens inferiores a pé | descartadas | Porto 254, Rio 134 (só onde passam por baixo de uma via) | presentes | cumprido |

**Fase 2: cumprida e publicada (A Invicta 0.16.0, Cidade Maravilhosa 0.8.0).**

**Área nova do Rio (Zona Oeste e São Gonçalo inteiro): medida e publicada (Cidade Maravilhosa 0.9.0).** A Fase 3 ficou para o fim (pedido do dono); a seguir vem a Fase 4.

| 4 | Rio: edificações do IPP com prédio no jogo e a altura delas (`alturas-ipp.ts`, nova, 15.865 de amostra) | 62,5% presentes; altura certa em 14,6% | 95,0% presentes; altura certa em 90,3% (com as projeções do IPP por cima dos prédios do OSM) | ≥ 90% com altura de dado real | cumprido |
| 4 | Rio: prédios altos de verdade (≥ 25 m) que saem com < 13 m | 27,8% | 7,0% | ≤ 20% | cumprido |
| 4 | Fachadas de azulejo no Rio (`chao.py rio`) | 7,5% | 0,0% | ≤ 0,5% | cumprido |
| 4 | Prédios dentro de favela com estilo de favela (`favelas.py`) | 18% | 99,9% (403.926 de 404.234), com os limites oficiais no gerador | ≥ 90% | cumprido |
| 4 | Prédios fora de favela com estilo de favela | 1,9% | 0,9% (20.967 de 2.437.056; a medida apanha a Baixada a oeste da baía, onde não há limites oficiais e as regras de adivinhar voltaram) | ≤ 1% | cumprido |
| 4 | Porto: altura pelo Lidar da DGT (superfície − terreno) nos prédios sem altura nem andares no OSM (`heights.ts`) | regra pelo tipo e pela área | 140.412 de 161.925 prédios; nos 81 prédios do OSM com altura e sem andares, 72% a menos de 1,5 m ou 15% (viés −0,3 m); os andares do OSM, onde há, acertam 83% e ficam | dado real | cumprido |
| 4 | Marcos ao lado de uma foto real (capturas `trabalho/caps/f4/`) | caixas | Porto: Clérigos por andares com a pirâmide, Sé e Serra do Pilar com as cúpulas, Câmara com a torre, São Bento com a mansarda, Casa da Música em poliedro, Bolsa com a cúpula de vidro, Dragão em taça. Rio: Catedral em tronco de cone com os vitrais, Candelária com a cúpula e as torres, Theatro com a cúpula, Central, Arcos, Maracanã em taça, Sambódromo com as arquibancadas em degraus | reconhecível de qualquer ângulo | cumprido no essencial (as fachadas ainda são as genéricas: o pormenor fino fica para a Fase 6) |
| 4 | Portos e infraestrutura | nada | linhas elétricas (Porto 736 km, Rio 1.037 km), gruas (28 e 11), navios nos cais de carga, tanques, silos, chaminés e faróis | presentes | cumprido |

**Fase 4: cumprida e publicada (A Invicta 0.18.0, Cidade Maravilhosa 0.10.0).** A seguir: a Fase 5 (malhas e montagem); a 3 fica para o fim.

| 5 | Porto: prédios no chão com a faixa por dentro (`construcao.ts`; a medida passou a contar só os prédios no chão: as coberturas e os prédios sobre passagens ficam por cima da via) | 8.149 (5,0%) | 331 (0,204%) | até 0,2% | deixado para depois da Fase 3 (o dono, 07/12) |
| 5 | Porto: telhados abaixo do terreno vizinho | 17.466 | 0 | 0 | cumprido |
| 5 | Porto: prédios com mais de 10 m de desnível sem embasamento (a medida conta a fundação à vista sem o soco de pedra) | 26.492 | 0 (os 740 com mais de 10 m têm embasamento em degraus) | 0 | cumprido |
| 5 | Porto: árvores na pista, no trilho ou dentro de prédio | 8.345 | 127 de 1.256.148 (0,010%) | até 0,05% | cumprido |
| 5 | Porto: objetos de rua na pista ou dentro de prédio | 16.361 | 75 de 130.361 (0,058%) | até 0,1% | cumprido |
| 5 | Porto: trechos de rua com mais de 8% de inclinação de través | 151.226 | 0 | até 0,5% | cumprido |
| 5 | Porto: degraus nas emendas entre blocos | 0 | 0 | 0 | cumprido |
| 5 | Rio: prédios no chão com a faixa por dentro | 3.461 | 5.708 de 3.342.142 (0,17%) | até 0,2% | cumprido |
| 5 | Rio: telhados abaixo do terreno vizinho | 9.197 | 817 (quase todas partes no ar do IPP em encosta) | 0 | deixado para depois da Fase 3 (o dono, 07/12) |
| 5 | Rio: prédios com mais de 10 m de desnível sem embasamento | 6.132 | 0 (os 6.779 com mais de 10 m têm embasamento) | 0 | cumprido |
| 5 | Rio: árvores na pista, no trilho ou dentro de prédio | 64.915 | 894 de 15.281.770 (0,006%) | até 0,05% | cumprido |
| 5 | Rio: objetos de rua na pista ou dentro de prédio | 35.426 | 235 de 808.077 (0,029%) | até 0,1% | cumprido |
| 5 | Rio: trechos de rua com mais de 8% de inclinação de través | 72.852 | 0 | até 0,5% | cumprido |
| 5 | Rio: degraus nas emendas entre blocos | 0 | 0 | 0 | cumprido |

**Fase 5: fechada pelo dono (07/12) com o que foi feito; o que falta (os telhados enterrados do Rio, os prédios do Porto na faixa) fica para depois da Fase 3, porque os modelos 3D vão mudar esta geometria.** A seguir: a Fase 6.

As fases seguintes entram na tabela quando começarem. **Plano do dono (06/12):** depois da Fase 6, uma auditoria nova e uma segunda volta do protocolo (fases 0, 1, 2, 4, 5 e 6 com os números novos); na segunda volta, depois das fases 1, 2, 4, 5 e 6 dela, mecânicas novas (armas de fogo com mira em primeira e terceira pessoa, entrar e sair do carro com animação, física dos veículos parecida com a do GTA, atropelar e brigar no soco com pedestres, interiores de todos os pontos turísticos e de interesse, casas seguras, aviões nos aeroportos só para ver a taxiar, descolar, voar e aterrar, e um helicóptero para o jogador voar por cima da cidade); a Fase 3 fica para o fim de tudo, quando houver modelos 3D em condições (ver `PROMPT-CORRECOES.md`, "Depois da Fase 6").

## Perguntas ao dono

(nenhuma por enquanto; a publicação da Fase 1 e do empacotamento foi autorizada e feita em 06/12)

## Rodadas

### 06/12 — Comparar com o mundo real (pedido do dono)

- **No jogo:** o painel do mapa (M) abre o sítio onde se está no Google Maps (satélite), no Street View e no Google Earth (virados para onde olha a câmara), no Mapillary, no OpenStreetMap, no Bing e no Apple Maps, noutro separador. Nada desses serviços entra no jogo.
- **O dono pediu que eu compare as ruas, os prédios e os pontos turísticos com o Street View.** Escolha (a confirmar com ele): as imagens do Google não podem ser tiradas de forma automática nem usadas para corrigir outro mapa (os termos do Google Maps Platform proíbem usar o conteúdo deles para criar ou melhorar uma base de dados de mapas, e este prompt já proibia as imagens do Google); a comparação automática faz-se com o Mapillary (CC BY-SA, a mesma ideia: fotos de rua com posição e rumo), as fotos do Wikimedia Commons para os marcos e os ortofotos oficiais (DGT 2021, Rio 2025) para o aéreo. O botão do Street View no jogo serve para o dono olhar ele mesmo.
- **Primeira volta no Porto** (27 pares Mapillary × jogo, mesma posição e rumo, `trabalho/pares/f5/porto-rua-*.jpg`): o traçado das ruas, a largura e o calçamento batem na maioria (Aliados, Clérigos com a passadeira e o semáforo, Ribeira, Flores, Matosinhos); o que não bate: as fachadas são genéricas (a Avenida dos Aliados não tem as cúpulas e os frontões dos prédios reais), a Estação de São Bento e a igreja dos Congregados não se reconhecem ao nível da rua, a cobertura de vidro da estação do Aeroporto é só uma laje, a avenida junto ao Estádio do Dragão tem rampas brancas estranhas, e na Trindade o jogo mostra uma praça onde há um caminho com um muro de granito. Isto é matéria da Fase 6 (os pares com nota de 0 a 5).
- **Marcos do Porto ao nível da rua** (9 fotos Mapillary viradas para cada marco, `trabalho/marcos-rua-porto.json`, `pares/f5/porto-marcos-*.jpg`): a Torre dos Clérigos aparece no fim da Rua dos Clérigos com a silhueta certa (sem o barroco); a Sé com o largo e a torre medieval batem no traçado (sem as ameias); a Ponte Luiz I e a Ribeira vistas do cais de Gaia batem bem; a torre da Câmara, vista dos Aliados, parece um prédio moderno (falta o relógio, o coruchéu e a cantaria: a fazer na Fase 6). O "candeeiro no céu" da captura do cais da Ribeira é uma cabine do teleférico de Gaia, que o jogo tem.

### 06–07/12 — Fase 5: malhas e montagem (fechada pelo dono; publicada: A Invicta 0.19.0, Cidade Maravilhosa 0.11.0)

- **Arrumação final dos blocos** (`pipeline/cidade/tidy.ts`, novo): numa grelha de 1 m por bloco (a faixa das vias de carros com a conta de `construcao.ts`, os trilhos e as plantas dos prédios no chão, também dos blocos vizinhos), as árvores soltas e os objetos de rua em cima de uma célula ocupada passam para a célula livre mais perto, até 3 m (de preferência com uma célula de folga, porque as vias gravadas ficam arredondadas), ou saem; os que ficam à beira da faixa também se afastam se houver lugar com folga; as matas deixam de ter classe nos pontos cuja célula de 4 m toca uma via ou um prédio. Porto: 24 mil afastados, 4 mil tirados, 31 mil pontos de mata.
- **As vias cabem entre as fachadas** (`pipeline/cidade/fit.ts`, novo, antes do relevo): cada troço entre dois vértices do OSM fica com a largura do ponto mais apertado entre as paredes dos dois lados (menos 0,8 m), com mínimos por classe (2,4 m nas vielas, 2 m nos acessos), e a via divide-se onde a largura muda; os acessos que entram nos prédios param na parede (pontos a cada 2 m, com nós próprios); as pontas sem saída recuam até a faixa ficar fora do prédio, sem passar de um cruzamento. Porto: 11.368 vias estreitadas, 5.796 cortadas ou recuadas.
- **Coberturas** (`building=roof`, carport, canopy: bombas de gasolina, portagens, cais de autocarros): laje de betão de 0,6 m no alto, sobre pilares nos cantos, por cima do canto mais alto do terreno; eram caixas cheias do chão que os carros atravessavam.
- **Encosta:** o chão do prédio fica a meio do desnível (até 6 m acima do canto mais baixo) e por baixo dele há um embasamento de pedra (acima de 3 m, em dois degraus); a fachada conta os andares a partir do rés-do-chão. Nenhum telhado abaixo do terreno à volta: pelo menos 2 m de parede acima do canto mais alto.
- **Inclinação de través:** os cantos da faixa ficam no máximo a 6% do eixo (com a grelha de 4 m, a borda das ruas estreitas lia o vértice de fora, na encosta); os passeios ficam com a diferença. Tentei antes alargar o aplanamento do terreno 3 m para fora da faixa: o través caiu pouco (25.000 → 23.100) e os degraus do relevo quase dobraram; desfeito.
- **A medida (`construcao.ts`)** passou a: contar só os prédios no chão como ocupando o chão e como "com a faixa por dentro" (as coberturas e os prédios sobre uma passagem estão por cima da via); separar os prédios com mais de 10 m de desnível sem embasamento à vista (`base10sem`); ler o terreno dos blocos vizinhos para os prédios que passam a borda (antes ficava preso à borda e dava 4 telhados enterrados que não existiam).
- **Capturas:** `trabalho/caps/f5/rua-*.png` (as ruas do Porto ao nível do chão, sem terreno a sair da faixa), `porto-ribeira-obl.png`, `porto-cobertura-obl.png`.

### 06/12 — Fase 4: construções (publicada: A Invicta 0.18.0, Cidade Maravilhosa 0.10.0)

- **Base de edificações do IPP** (Prefeitura do Rio, "Edificações (2013)", restituição 1:2.000, CC BY 4.0): achada no ArcGIS Online da Prefeitura (`https://services5.arcgis.com/mgrvZxGU0bSJbVld/arcgis/rest/services/Quadras_Lotes_Edificacoes/FeatureServer/0`), 2.295.829 polígonos com ALTURA, BASE, TOPO e o Tipo (edificação, edificação em favela, as projeções dos andares de cima, construção, ruína, telheiro...). Novo `pipeline/baixar_ipp_edificacoes.py` (páginas de 2.000, retoma) e `pipeline/cidade/ipp.ts`: entra antes do Overture; os prédios do OSM sem altura ganham a do IPP, os polígonos novos entram com a altura e a marca de favela (que decide o estilo de favela antes das regras); ficam de fora ruínas, fundações, telheiros, marquises. Crédito no manifesto.
- **Azulejo no Rio**: só em 2% dos sobrados do Centro (era 7,5% dos prédios baixos da cidade inteira).
- **Nada na areia**: na praia, o que é pequeno e sem nome vira quiosque; o que passa de 120 m² some.
- **Infraestrutura**: tanques, silos, chaminés, faróis e caixas d'água do OSM (área ou ponto) viram estruturas redondas com a altura da tag ou a típica (no Porto eram 60 tanques e 99 chaminés que não existiam).
- **Cúpulas**: `roof:shape=dome`/`onion` deixam de ser cone e viram cúpula (a altura negativa do campo da agulha marca a cúpula; o formato dos blocos não muda). As torres da Sé e a igreja da Serra do Pilar ficam com as cúpulas (`trabalho/pares/marcos-teste.jpg`).
- **Favelas:** novo `pipeline/baixar_favelas_rio.py` (os 1.010 limites oficiais da Prefeitura, `Hosted/Limites_de_Favelas`, para o cache) e `favelaLimits` em `rio.ts`: dentro deles o estilo é de favela; onde a cidade tem os limites oficiais, as regras de adivinhar e a marca do IPP deixam de decidir.
- **Erros do IPP achados nas capturas dos marcos do Rio** (`trabalho/pares/marcos-rio.jpg`): (1) o prédio do OSM ficava com a altura mais alta dos polígonos do IPP dentro dele, e a estação da Central do Brasil inteira virou uma caixa da altura da torre; agora vale a do maior polígono. (2) As projeções do IPP (os andares de cima recuados) subiam do chão e faziam agulhas e lajes no ar em volta do Theatro Municipal; agora ficam por cima da base onde caem (`min_height`), e as que mal passam dela (casas de máquinas) saem.
- **Altura pelo Lidar no Porto** (`pipeline/cidade/heights.ts`, novo): o MDS e o MDT da DGT dentro de cada planta, a cada 2 m, a 1 m das paredes; vale o percentil 60 da diferença, só nos prédios sem altura e sem andares no OSM. Escolhido contra os 616 prédios do Porto com altura explícita: o percentil 80 ficava 1,2 m acima (58% bons), o 50 e o 60 sem viés; os andares (3,2 m cada) acertam 83% e o Lidar 66% nos mesmos prédios, por isso os andares ficam onde há (muitas alturas do OSM vêm dos andares, a referência favorece-os). Na encosta, o topo vai para a cota do telhado medida (`lidar:roof`), com 2 m de parede acima do canto mais alto: com a altura acima do "chão" do prédio, 2.150 telhados ficavam abaixo do terreno de cima; agora 101 (eram 260 antes do Lidar). As leituras de agulha (mais de 20 m numa planta estreita) ficam de fora. As agulhas do `construcao.ts` subiram de 125 para 219 com as chaminés e os tanques da infraestrutura (só 17 vêm do Lidar ou das regras). Capturas: `trabalho/caps/f4/porto-*.png`.
- **Marcos mapeados em 3D no OSM:** as partes de um prédio herdam o nome dele (para o estilo dos marcos), e com o nome vinha o mínimo de altura do marco: as partes da Torre dos Clérigos (40, 50, 60 e 75 m, por andares) e a igreja inteira viravam uma caixa de 66 m. Agora a altura explícita do OSM vale por cima do mínimo e do máximo do marco (as alturas do IPP e do Lidar não contam como explícitas). A pirâmide e a cúpula usam `roof:height` e as paredes param abaixo dela. A torre fica em andares com a pirâmide no topo.
- **Sólidos de forma própria** (o `bowl` negativo do marco, sem mudar o formato): o tronco de cone da Catedral do Rio (no OSM chama-se "Catedral de São Sebastião", e a regra do marco nunca a apanhava; as 200 lajes inclinadas do OSM faziam um cone em degraus; agora o contorno com o topo a 0,31 da base, as medidas das partes do OSM, e os quatro vitrais da base ao topo) e o poliedro branco de faces inclinadas da Casa da Música (a cobertura da estação de autocarros com o mesmo nome fica de fora pelo tipo). As claraboias (`window=skylight`) viram cúpula de vidro acima do telhado (o Pátio das Nações da Bolsa era uma caixa de metal).
- **Publicado** em 06/12 (commit 121c88cc, etiquetas `a-invicta-v0.18.0` e `cidade-maravilhosa-v0.10.0`; o ramo `mapa` antes). `verificar-publicado.mjs` no site: as duas versões carregam, o jogador anda, o carro anda, sem erros. `typecheck`, `test:unit`, `i18n` e `build` passam.
- **Medidas finais no Rio** (o mapa publicado): altura do IPP 90,3% (alta real que sai baixa 7,0%); favela dentro 99,9%, fora 0,9%. Porto (`construcao.ts`): telhados abaixo do terreno de cima 129 (eram 260 antes do Lidar), agulhas 219 (as chaminés e tanques novos), emendas 0.
- **Telhados com vida:** filas de painéis solares nos terraços (um terço dos armazéns, alguns prédios baixos) e piscina na cobertura de um quarto dos prédios de apartamentos altos, ao lado da casa das máquinas (pormenores novos `solar` e `pool`); a telha com seis idades (nova, antiga, acastanhada, desbotada, com musgo) e não só o brilho. Erro achado nas capturas: o jogo agrupava os pormenores em 10 tipos fixos e qualquer tipo novo virava trapeira (os painéis saíam como trapeiras de 40 m); agora são tantos grupos quantos tipos.
- **Projeções do IPP dentro dos prédios do OSM** (as torres e a cúpula da Candelária, as coberturas recuadas): entram como partes por cima do prédio (com a mesma regra que tira as casas de máquinas); antes ficavam de fora. As partes de um prédio assentam no chão dele (na encosta ficavam a flutuar acima do telhado).
- **Favelas fora do município:** com os limites oficiais, as regras de adivinhar tinham deixado de valer no mapa todo, e Niterói, São Gonçalo e a Baixada (sem limites oficiais) ficavam sem favelas; agora os limites decidem onde há a base do IPP e as regras continuam fora dela.
- **Linhas elétricas** (`pipeline/cidade/power.ts`, novo; `src/cidade/gen/wires.ts`, novo): as linhas aéreas do OSM (`power=line` e `minor_line`) com um apoio em cada vértice, torre de treliça de aço nas de alta tensão (28 a 45 m pela tensão) e poste de betão de 9 m nas de baixa, com o braço de través à linha, e os cabos de braço a braço em catenária. Os cabos vão numa secção nova e opcional dos blocos (`wires`, 18; os mapas e o jogo antigos ignoram-na), os apoios nos pormenores. Porto: 5.889 apoios, 736 km de linha (`trabalho/caps/f4/energia-torre-obl.png`).
- **Gruas dos portos:** as `man_made=crane` do OSM (menos os pórticos de barcos) viram grua de pórtico de cais de 35 m (ou a altura da tag), laranja e branca, com a lança para o lado mais baixo à volta (a água) quando a grua é um ponto, ou de través à linha quando é linha. Porto: 28 (as de Leixões e as antigas de Miragaia no Douro; `trabalho/caps/f4/porto-gruas*.png`).
- **Partes do IPP a flutuar** (achado na captura do Theatro): as projeções do IPP contavam como partes que cobrem o prédio, e o prédio com metade da planta coberta por elas deixava de ser desenhado; as projeções ficavam no ar. Na amostra do Centro, 1.649 de 3.193 partes elevadas sem nada por baixo. Agora não contam para a cobertura.
- **Navios:** junto de cada grupo de três ou mais gruas (um cais de carga), um navio de carga de 150 m com contentores, amarrado ao longo do cais, do lado da água, afastado até o casco caber inteiro na água (a grelha do terreno põe às vezes o cais 50 m para dentro). As gruas desenhadas como linha apontam a lança para o lado da água (antes metade apontava para terra, conforme o sentido da linha). Porto: um navio em Leixões (`trabalho/caps/f4/porto2-navios-obl.png`).
- **Bancadas** (`building=grandstand`): em degraus de 0,9 m, a subir da frente (1,5 m) até ao topo atrás, com a frente virada para as outras bancadas à volta (o relvado, a Passarela do Sambódromo). Eram caixas escuras.
- **Cúpulas da Candelária:** as projeções do IPP numa igreja com a planta redonda ou octogonal levam cúpula (o tambor da Candelária era um octógono de topo plano).
- **Marcos do Porto, como estão** (`trabalho/pares/marcos-porto.jpg`): Clérigos e Bolsa ainda são caixas; a Câmara tem a torre; São Bento tem a mansarda; o Dragão é a taça. A captura da Casa da Música caiu dentro de uma árvore.

### 06/12 — Área nova do Rio e o começo da Fase 3 (publicados: A Invicta 0.17.0, Cidade Maravilhosa 0.9.0)

- **A escala `metropole`** (`pipeline/cidades/rio.ts`): o município inteiro (a Zona Oeste com Santa Cruz e Guaratiba: o tamanho deu, não foi preciso cortar), Niterói e São Gonçalo inteiros, até -22,735 ao norte; bbox [-43,80, -23,09, -42,89, -22,735], mapa a 4 m/pixel. Novos lugares: Barra, Recreio, Grumari, Freguesia, Realengo, Bangu, Campo Grande, Barra de Guaratiba, Santa Cruz. O jogo do Rio passa a ler `cidade-maravilhosa/metropole` (`src/games/cidade-maravilhosa/cidade.ts`); a descrição do site com as traduções já foi atualizada.
- **Tamanho e memória:** 262 MB (15.040 blocos), pico de 13,7 GB, 18 min (25 com o recorte do OSM). Mapas do site: ~315 MB (limite 700).
- **Medidas na área nova** (antes de publicar, como pede o prompt): relevo da Zona Oeste contra o Lidar (`rio-oeste`, 273 pontos) mediana 0,10 m, > 2 m 0%, planos com rampa 0%, ladeiras achatadas 5% (1 de 20); no mapa todo: degraus mar/água 0,08 km, corpos afundados 5 pequenos, ruas debaixo d'água 0,4 km, cursos d'água 97,7% de 1.420 km, tabuleiros com rampa > 12% 10 de 5.310, emendas 0. Capturas: `trabalho/pares/metropole.jpg`.
- **BRT e aeroportos** (Fase 3): `highway=busway` vira via só de ônibus (bit 128 das flags da via e do grafo; os carros não entram nem nascem lá); pistas e caminhos de circulação de aeroporto como faixas largas fora do trânsito, pátios calçados. Nova `vias-presentes.ts`: pistas 100% no Rio (17,4 km) e no Porto (3,1 km); BRT 94,4% de 262 km (faltavam os corredores com `access=no` sem `bus=yes`, que o leitor descartava; corrigido, a medir no próximo mapa).
- **Semáforos e trânsito** (Fase 3): nova secção `signals` nos blocos (os semáforos do OSM, ligados no jogo ao cruzamento mais perto); ciclo de 60 s por eixo, os carros param na linha no vermelho e no amarelo; preferência nos cruzamentos sem semáforo (via maior, depois quem vem pela direita); cada carro olha 20 m da rota de verdade (atravessando os troços de 1 m dos cruzamentos do OSM) e não avança mais que o espaço até quem está nela; dois que se bloqueiam, passa o de número menor; sem meia-volta nos becos. Nova `transito.mjs` (batidas pela planta dos veículos, fração a andar, parados há mais de 30 s). Porto, em 2 lugares: de 51 batidas em 90 s (a lógica antiga) para 0 e 6.
- **O dono tirou** os critérios "veículos que cortam o jogador" e "tipos de veículo" (06/12).
- **Servidor de desenvolvimento:** `vite.config.js` deixa de vigiar os mapas e o cache (travava com os 15 mil arquivos novos).
- **BRT depois da correção do leitor:** 100% dos 262 km (as pontes do BRT, 14,5 km, contam pelo tabuleiro de rua; a medida aceita qualquer tabuleiro de rua ali, então é um pouco generosa nas pontes).
- **Trânsito, a última medida** (`transito.mjs`, 5 lugares do Porto, 120 s cada): 0, 7, 0, 11 e 15 batidas (33 em 10 min; com a lógica antiga eram ~25 por minuto); 51% a 74% dos carros a andar, 14 a 20 km/h de média, nenhum parado no fim (os anéis engarrafados desfazem-se: quem está parado há mais de 25 s longe da câmara sai, e não nascem carros enquanto mais de 30% estiverem parados). A distância de seguimento depende do comprimento dos dois (carro 4,4 m, ônibus 12 m).
- **O dono (06/12): a Fase 3 inteira fica para o fim, depois da 6, e as batidas zero ficam para depois.** O que já foi feito dela segue publicado. A seguir: a Fase 4 (construções).

### 06/12 — Fase 2: viadutos, rampas, pontes e passagens

- **Vão livre** (`pipeline/cidade/clearance.ts`, novo): onde uma ponte cruza outra via sem nó em comum, o topo do tabuleiro fica a pelo menos 5 m (rua), 6 m (trem) ou 3 m (caminho) do que passa por baixo, mais a espessura. As pontas sobem o que for preciso para chegar lá com a rampa do tipo de via (5% nas vias rápidas, 8% nas outras, 3% no trem) e as vias que chegam sobem em aterro. As alturas das pontas propagam-se pela rede das pontes (nenhum troço fica mais íngreme que a rampa).
- **Perfil do tabuleiro**: o envoltório dos mínimos (chão + 0,6 m, água, vão livre) com a rampa máxima, no lugar da média móvel que fazia degraus nas pontas; a folga sobre o chão cresce desde as pontas; a ponta sobre a água fica acima dela; a folga mede-se no chão de verdade (antes de as vias aplainarem o terreno).
- **Gabarito de navegação** (`maxheight:marine` do OSM): a Rio–Niterói sobe a 72 m no vão central.
- **Lidar de superfície no Porto** (o MDS da DGT, com as pontes): a altura do tabuleiro medida ao longo das pontes com 60 m ou mais, só como mínimo (sobre o rio o MDS às vezes lê a água, e o eixo do OSM pode passar ao lado do tabuleiro). Nova `pontes-mds.py`.
- **Correção da Fase 1**: o corte do Lidar debaixo das pontes passou a tirar só o que fica acima do chão dos dois lados (o tabuleiro que o MDT guardou); antes enchia as trincheiras debaixo das pontes (76.384 → 6.621 pixels cortados no Porto).
- **Aquedutos** (`pipeline/cidade/aqueducts.ts`, novo): os Arcos da Lapa (o OSM tem o contorno com `building:part=no`, que o leitor descartava) viram arcaria em duas ordens, 17,6 m (a altura vem de `aqueducts` em `rio.ts`), e o bonde assenta no topo.
- **Passagens inferiores** a pé e de bicicleta: só onde passam por baixo de uma via, 3,6 m abaixo dela, com as rampas de entrada abertas (sem teto à vista).
- **Medidas** (antes → depois): cruzamentos com 5 m ou mais, Rio 7% → 98,3%, Porto 12% → 98,1%; tabuleiros com rampa > 12%, Rio 1.811 → 9, Porto 655 → 2; ruas contra o Lidar sem mudança (medianas 0,12 e 0,09 m); emendas 0. Os degraus do terreno subiram um pouco (os aterros das rampas de acesso).
- **Sobra:** 5 tabuleiros no Porto e 1 no Rio ficam até 2,9 m abaixo do terreno final num trecho (passadiços junto ao rio e uma ponte pedonal ao lado de uma rua mais alta); o Viaduto de Ramalde fica 4,7 m acima do MDS no meio (o real desce no vale; o perfil só sobe com o MDS); a Ponte Móvel de Leça 4,6 m abaixo do MDS (o MDS tem as torres da ponte móvel).
- **Projeto movido** para `D:\coding\shadowgames` a pedido do dono (os caminhos nos documentos atualizados).
- **Publicado** em 06/12 (commit 5292a138, etiquetas `a-invicta-v0.16.0` e `cidade-maravilhosa-v0.8.0`), pela regra nova de publicar quando uma cidade fecha uma fase. `verificar-publicado.mjs` no site: as duas versões novas carregam, o jogador anda e o carro anda. Os mapas publicados são os mesmos que foram medidos acima.
- **Capturas:** `trabalho/pares/f2-porto.jpg` (A28 em Leixões), `f2-rio.jpg` (Arcos da Lapa e a ponte), `f2-douro.jpg`, `f2-passagens.jpg`.

### 06/12 — Publicação da Fase 1 e do formato 5

- O dono autorizou. O trabalho da Fase 2 em curso foi posto de lado (`git stash`), o Porto refeito com o código do commit, o ramo `mapa` enviado e depois o `main` (55778957) com as etiquetas `a-invicta-v0.15.0` e `cidade-maravilhosa-v0.7.0`. O deploy correu bem.
- `verificar-publicado.mjs` no site publicado: os dois jogos carregam com a versão nova, o jogador anda, o carro anda, sem erros no console.
- Auditoria da Fase 1 repetida nos mapas publicados, sem regressão: degraus mar/água 0,09 km (Porto) e 0,08 km (Rio); ruas contra o Lidar com mediana 0,09 m e 0,12 m (> 2 m: 0,2% e 0,8%); ruas debaixo d'água 0,0 e 0,3 km.

### 06/12 — Empacotamento dos blocos (formato 5)

- **O que mudou no formato** (`src/cidade/data/format.ts`, versão 4 → 5; os mapas da versão 4 deixam de abrir):
  - **Relevo:** o resto da previsão (esquerda + cima − diagonal) em 16 bits com volta, em zigue-zague, bytes baixos e altos em planos separados. Exato (o mesmo inteiro de antes).
  - **Matas e parques:** uma classe por ponto do terreno (parque, mata, encosta) com as regras de densidade e de tipo; as árvores nascem na leitura com o sorteio estável do ponto (`woodHash`, o mesmo de `props.ts`). As árvores soltas (OSM e ruas) em 7 bytes; a altura sai do terreno.
  - **Caixas** (muros, muros de cais, pilares): 20 bytes cada em vez de 24 vértices e 36 índices; o worker monta-as (`gen/chunk.ts`) com as mesmas faces.
  - **Vias:** a altura de cada canto como diferença, em cm, para o terreno no mesmo canto (calculada igual dos dois lados), em planos.
  - **Plantas dos prédios:** em colunas (semente de 32 bits no lugar do id de 8 bytes, as medidas em cm, os pontos como diferença para o anterior), cada coluna em planos de bytes.
- **Tamanhos** (antes → depois): Porto 127,9 → 51,3 MB; Rio 383 → 149,1 MB (o publicado, sem Paquetá, tinha 340). No Rio, por parte: árvores 121 → 7,7 MB; relevo 90 → 36,8; plantas 53,5 → 36,6; malhas prontas 49 → 11,6; vias 35 → 20,1.
- **Conferido:** as alturas das vias voltam iguais depois de gravar e ler de novo (254.206 cantos, diferença 0); `construcao.ts` sem nada fora do lugar (emendas 0; as árvores do Porto caíram 5% porque parque e mata sobrepostos já não plantam duas vezes no mesmo ponto); capturas antes e depois iguais (`trabalho/pares/emp-porto.jpg`, `emp-rio.jpg`); os dois jogos carregam, andam e conduzem sem erros (`verificar-publicado.mjs` no servidor local); `typecheck` e `test:unit` passam.
- **Mudança visível:** a variação das fachadas e das cores dos quiosques muda (a semente é outra); as matas ficam com a mesma densidade, noutra disposição.
- **Brotli** (mais uns 13%): não foi preciso; fica para quando o site apertar.
- **Publicação:** junta com a da Fase 1 (as mesmas versões, ainda não publicadas). Ver "Perguntas ao dono".

### 06/12 — Fase 1, rodada 3: o Rio medido, e três erros achados nas capturas

- **Paquetá com uma faixa de terra no mar:** a cache do relevo Copernicus (`dem-niteroi`) era de quando o mapa acabava em -22,775; ao norte disso o terreno copiava a última fila, que corta Paquetá, e fazia uma faixa de 650 m de largura até à borda do mapa. `fetchDem` agora refaz a cache quando ela não cobre a bbox. Visto de cima (`trabalho/mapa-chao.ts`, nova): a ilha solta no mar.
- **Linhas tracejadas no meio do Douro e das docas:** a água ligada ao mar só ficava ao nível do mar abaixo de 1,5 m, mas o Lidar mede a superfície na hora do voo (o Douro a 2,85 m em Gaia, as docas de Leixões a 2 m). Pedaços viravam lagos a 2–3 m ao lado do mar a 0. Agora a água ligada ao mar por água abaixo de 4 m é maré, e o rio que chega ao mar mais alto desce até ele em 160 m. Nova `degraus-agua.ts`: borda entre o mar e água com nível próprio com degrau > 1 m, Porto 19,7 → 0,09 km, Rio 34,2 → 0,08 km. Os degraus entre dois níveis interiores (2 km no Porto, 11 km no Rio) são córregos de serra a descer, verdadeiros.
- **Pontes dentro do Lidar:** o MDT da DGT guarda o tabuleiro de algumas pontes (a da Arrábida é uma linha de 2 m a 68 m por cima do Douro). Fazia um muro debaixo de água e cristas ao longo dos viadutos em terra. O vão de cada ponte (sem as pontas, que assentam no aterro) sai do Lidar e é refeito a partir do chão dos lados. Porto, degraus de mais de 10 m no terreno: 16.786 → 466; de mais de 6 m: 23.704 → 6.463. Ruas contra o Lidar sem mudança (mediana 0,09 m).
- **Cais do Caju com uma fila de árvores:** a regra que põe mata nas encostas por mapear contava o declive até ao leito como encosta; a beira da água fica de fora. Atrás dos muros de cais, 10 m de chão calçado onde o chão sem dado é mato (o Rio).
- **Rio medido** (antes → agora): ruas contra o Lidar, mediana 1,75 → 0,12 m, > 2 m 47% → 0,8%, planos com rampa 7,8% → 0%, ladeiras achatadas 43% → 0%. Cursos d'água 96,9% de 581 km. Ruas debaixo d'água 67,4 → 0,3 km. Corpos afundados: 2 de 3 m.
- **Construção** (`construcao.ts`), Rio: os degraus de mais de 10 m no terreno subiram de 5.612 para 11.091. Olhei o pior (33 m): é a pedreira do Morro da Providência, que o Lidar mostra a cair de 113 m para 15 m em 20 m; o Copernicus de 30 m alisava estas escarpas. Fica, mas o chão delas é "cidade" e devia ser rocha (anotado para a Fase 6). As ruas molhadas caíram de 18.061 trechos para 92.
- **A olhar ainda (Fase 6):** no Porto a relva tem cor de areia de perto (Arca d'Água, o vale do Leça); o Rio tem `grassTint` e o Porto não.
- **Capturas:** `trabalho/pares/f1-porto.jpg`, `f1-rio-a.jpg`, `f1-rio-b.jpg` (oblíquas) e `f1o-*-top.jpg` (de cima, ao lado da ortofoto).
- **Testes:** `typecheck`, `test:unit` e `build` passam; o teste de fumaça passou nas 396 verificações que correu (A Invicta incluída) e foi cortado pelo meu limite de 25 min na última secção (Continente, que não mudou); `verificar-publicado.mjs` contra o servidor local: os dois jogos carregam com a versão nova, o jogador anda e o carro anda, sem erros.
- **Publicação:** negada (ver "Perguntas ao dono"). Commit 1533d3b9 e etiquetas só locais.

### 06/12 — Fase 1, rodada 2: o Porto com a água nova (e dois erros meus achados e corrigidos)

- **Erro 1, os blocos recortados da costa:** os blocos v03 da DGT junto ao mar vêm recortados (só a terra, com o canto fora da grelha de 1 km). O leitor dava-lhes a chave do quadrado vizinho, que os apagava; na 0.14.0 o buraco era tapado pelo Copernicus pixel a pixel, e com a mistura nova virou uma borda de cobertura no meio da terra (a Rua da Pedra do Cão, em Gaia, a 7 m do real). Corrigido em `lidar.ts` (a chave pelo canto real, e nada fora da extensão do bloco). A transição para o Copernicus passou a valer só onde o Lidar acaba em terra (no mar não há transição), e os buracos internos do Lidar são preenchidos.
- **Erro 2, os rios afundados:** a primeira versão dava um nível só a cada corpo d'água ligado; com os córregos em linha, a rede de rios inteira (Ferreira, Sousa, Leça) ligava-se ao Douro e ao mar e afundava até ao nível do mar a 165 m de altitude. A minha medida por corpo d'água não via, porque exclui o maior corpo ligado à borda. Refeito ponto a ponto: o nível vem do relevo nas células de água (o mínimo 5 × 5, alisado ao longo da água), abaixo de 1,5 m é maré, e os corpos de nível quase constante ficam planos. A `agua-afundada.ts` ganhou a contagem ponto a ponto (água ao nível do mar com a terra toda à volta mais de 6 m acima).
- **Porto agora:** lugares a menos de 0,5 m; ruas contra o Lidar com mediana 0,09 m, > 2 m em 0,2%, máximo 3,3 m (num túnel). Água: 958 lagos e açudes e 304 rios e canais acima do mar; corpos afundados 538 → 2 (3 m); células afundadas ponto a ponto 298, todas no Douro ao pé das escarpas (o rio de maré está mesmo a 0 ali). Cursos d'água 99,9% de 241 km. Ruas debaixo d'água 9,6 → 0,2 km. Muros de cais: 28,6 km. Emendas entre blocos: 0.
- **A seguir:** o Rio (a gerar), as medidas do Rio, as capturas de costa e lagos nas duas cidades, testes e publicação.

### 06/12 — Fase 1, rodada 1: o terreno Lidar do Rio

- **Fonte achada:** a Prefeitura publica o MDT do Lidar 2019 (5 m, município inteiro) como serviço de blocos de elevação em LERC, `https://tiles.arcgis.com/tiles/OlP4dGNtIcnD3RYf/arcgis/rest/services/Painel_de_Monitoramento_3D_Reviver_Centro__23032022__WEL/ImageServer` (nível 15 ≈ 4,4 m no Rio; créditos: Instituto Pereira Passos). O pacote `lerc` (npm, da Esri) decodifica: um bloco sobre Copacabana dá cotas de 0 a 241 m, com os morros.
- **Plano:** baixar os blocos do município para `pipeline/cache/rio/lidar/`, generalizar `lidar.ts` para misturar fontes (Lidar onde houver, Copernicus com a remoção de prédios fora do município, com transição), e medir com `relevo-comparar.py rio`.
- **Feito (código):**
  - `pipeline/baixar_mdt_rio.py`: 2.275 blocos LERC do nível 15 (o município inteiro, já com a Zona Oeste), nenhuma falha. `lerc` entrou nas dependências de desenvolvimento.
  - `lidar.ts` lê as duas fontes (GeoTIFF da DGT e LERC da Prefeitura) e devolve NaN fora da cobertura; `terrain.ts` usa o Lidar onde há e o Copernicus no resto, com 300 m de transição (peso pela distância de chanfro até à borda da cobertura). No Copernicus, a envoltória das planícies passa a rebaixar no máximo 12 m.
  - Água: `osm_extract.py` passa a guardar os cursos d'água em linha (e, para as fases seguintes, mangue, aeroportos, píeres, teleféricos, plataformas, rotas de transporte, guindastes, energia, cercas); `osm.ts` devolve `waterways`; `terrain.ts` rasteriza-os, separa cada corpo d'água e põe ao nível da margem os que não são de maré (um nível nos lagos; um nível que acompanha a margem nos rios que descem). Nova secção opcional `water` nos blocos (o nível por ponto, 16 bits); o jogo desenha-a com o material do mar (`chunkview.ts`), e o horizonte deixa de abrir poços nos lagos.
  - Orla: células debaixo de prédios e de ruas (fora de pontes e túneis) nunca são água, nem pela inundação do mar a partir da costa nem pelas áreas de rio do OSM que passavam por cima da rua do cais.
  - Muros de cais (`pipeline/cidade/quays.ts`): ao longo da costa e das margens, onde a terra urbana fica pelo menos 1,2 m acima da água, um muro do fundo até à altura do cais, com o topo largo a cobrir a rampa da grelha.
  - Paquetá: a escala `niteroi` vai agora até -22,735 de latitude. O Overture estende-se só com a faixa nova (`pipeline/overture_estender.py`, sem repetir prédios).
- **Ferramenta nova:** `cursos-agua.ts` (que parte dos km de rios, córregos e canais a céu aberto aparece como água).
- **A seguir:** gerar o Porto e o Rio com o OSM novo, medir tudo, olhar, publicar.

### 06/12 — Fase 0, rodada 2: o mapa completo do Porto com o Lidar

- **Gerado** o `completo` com os 458 blocos do MDT (a margem incluída): 5112 × 5668 pontos de 4 m; 12,5% da grelha vem do Copernicus, quase tudo mar alto a oeste. Os dois avisos do leitor de TIFF ("ran off the end of the buffer") são inofensivos: os 458 blocos lidos pelo gerador são idênticos aos lidos pelo Python.
- **Lugares** (`cotas-lugares.py`): os 17 a menos de 0,5 m do real (Dragão 102,1 contra 102,1; São João 115,3 contra 115,2; Gondomar 119,6 contra 119,2).
- **Ruas contra o Lidar** (597 pontos): erro mediano 0,09 m (era 9,8); > 2 m em 0,2% (era 78,4%); trechos planos com rampa: 0% (era 47%); ladeiras achatadas 1,7%.
- **Contra o satélite:** > 10 m abaixo em 0,3% (era 52%). Os dois pontos que sobram (A4 em Valongo, Rua Doutor António Granjo em Gaia) estão certos no jogo (215,6 contra 215,7 do Lidar; 37,2 contra 36,1): o satélite mede a superfície e ali há uma trincheira e árvores.
- **Construção** (`construcao.ts`, antes → depois): degraus > 3 m no terreno 981.020 → 87.086; prédios com > 10 m de desnível sob a planta 26.492 → 763; telhados abaixo do terreno 17.466 → 312; ruas inclinadas de lado 537 km → 78 km; tabuleiros com rampa > 20% 508 → 330; emendas entre blocos 0 → 0. Ruas debaixo d'água 9,6 km → 1,5 km (Afurada, Bandeirinha, Massarelos).
- **Não mudou** (é da Fase 1): os lagos afundados ao nível do mar, 254 blocos.
- **Capturas:** `auditoria/trabalho/pares/fase0-antes-depois.jpg` (Aliados, São Bento e VCI do alto, antes e depois) e `fase0-partida.jpg` (o ponto de partida nos Aliados). Sumiram os morros falsos em volta do centro; os Aliados deixaram de ser uma crista; São Bento assenta plana; o jogador nasce na praça em vez de numa colina facetada.
- **Testes:** `typecheck` e `test:unit` passam. A Invicta 0.14.0.
- **Publicado** em 06/12 (commit def29d2, tag `a-invicta-v0.14.0`; ramo `mapa` refeito). O manifesto no ar tem as cotas novas e a atribuição da DGT. Nova `verificar-publicado.mjs`: abriu os dois jogos no site publicado; nos dois carrega com a versão certa, o jogador anda e o carro anda (16 e 15 km/h). O teste de fumaça completo corre em segundo plano.
- **Pendente menor:** a superfície com prédios (MDS-2m, para as alturas da Fase 4) tem 457 de 458 blocos; repetir `dgt_baixar.py MDS-2m` antes da Fase 4.

### 06/12 — Fase 0, rodada 1: o Porto passa a usar o terreno Lidar

- **Decisão:** em vez de só desligar a "envoltória" de `withoutBuildings`, o Porto passou direto para o terreno Lidar da DGT (o MDT de 2 m que o dono mandou baixar), que é a correção da Fase 1 para o Porto. Novo `pipeline/cidade/lidar.ts`: lê os blocos GeoTIFF, reprojeta de EPSG:3763 para a grelha em longitude/latitude que o gerador já usa, com 4 m de passo, e marca o relevo como `bare` (sem a remoção de prédios, a abertura e a correção dos cumes; fica só o desfoque de 1 pixel). Onde não há bloco, usa o Copernicus. A cidade liga-o com `lidar: 'lidar/MDT-2m'` em `pipeline/cidades/porto.ts`.
- **Ferramenta corrigida:** `relevo-lidar-porto.py` tratava o ponto de amarração dos blocos como canto; é o centro do primeiro pixel ("pixel é ponto"). O desvio era de 1 m. Nova `cotas-lugares.py`: as cotas dos lugares do manifesto contra o Lidar.
- **Medida de partida do Porto contra o Lidar** (mapa publicado 0.13.1, 597 pontos de rua): erro mediano 9,8 m; erro > 2 m em 78,4%, > 10 m em 49,1%; 72% abaixo do real; 47,1% dos trechos planos com mais de 5% de rampa.
- **Escala piloto refeita com o Lidar:** os 9 lugares dentro dela ficaram a menos de 0,5 m do real (Clérigos 78,1 contra 78,0; Sé 76,2 contra 76,3; São Bento 56,3 contra 56,7; Casa da Música 85,7 contra 85,6). O tabuleiro de cima da Luiz I passou de 53,6 m para 60,4 m.
- **Rio:** a mesma regra da envoltória rebaixou morros habitados (Rua Orica 12,5 m contra 57 m). Fica para a Fase 1, onde o relevo do Rio vai ser corrigido contra o Lidar da Prefeitura; com essa correção a regra deixa de ser precisa. Não mexi no Rio na Fase 0 para não estragar Copacabana sem ter a correção certa.
- **A seguir:** esperar os blocos da margem (458), gerar o `completo`, medir, testar, publicar.
