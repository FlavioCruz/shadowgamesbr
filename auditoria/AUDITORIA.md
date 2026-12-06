# Auditoria das cidades: A Invicta (Porto) e Cidade Maravilhosa (Rio)

Feita em 06/12/2026 sobre o que está publicado: A Invicta 0.13.1 (mapa `a-invicta/completo`, 1.558 blocos) e Cidade Maravilhosa 0.6.0 (mapa `cidade-maravilhosa/niteroi`, 4.940 blocos).

O jogo foi comparado com dados públicos e imagens reais, e a construção dos mapas foi verificada bloco a bloco. Este arquivo lista o que está errado, com a medida de cada erro e onde ele nasce no código. O pedido de correção para o modelo que vai consertar está em `PROMPT-CORRECOES.md`, na raiz.

## Resumo: os erros, do mais grave para o menos grave

**Quebram o mapa (corrigir antes de qualquer trabalho gráfico):**

1. **O relevo do Porto desabou.** Em 598 pontos de rua sorteados, o jogo está mais de 10 m abaixo do satélite em 52% e mais de 40 m abaixo em 23%. O chão dos Clérigos está a 7,8 m (o real, medido no Lidar da DGT, é 78,0 m). É uma regressão da 0.13.0/0.13.1. Ver A1.
2. **Todo lago, açude e rio em altitude foi afundado até o nível do mar**, abrindo crateras: 481 m num açude da Floresta da Tijuca, 107 m no lago do Jardim de Arca d'Água. São 376 blocos afetados no Rio e 232 no Porto. Ver A3.
3. **Viadutos e pontes não têm altura.** Dos cruzamentos em desnível, só 7% (Rio) e 12% (Porto) têm no jogo vão para passar por baixo; nos outros o viaduto está colado no chão e cruza a via de baixo em nível. A Ponte Rio–Niterói tem 14 m de vão livre contra 72 m reais. Ver B.
4. **O relevo do Rio erra mais de 2 m em 47% dos pontos de rua** (contra o levantamento a laser oficial): morros habitados rebaixados em até 45 m e baixadas levantadas. Copacabana está sobre um degrau de 9–13 m com rampa até a areia. Ver A2.
5. **Cais, portos e orlas inundados.** No Porto de Leixões o terminal de contêineres está debaixo d'água, com prédios dentro do mar; no Centro de Niterói o mar cobre a orla da Praça Arariboia até a primeira fila de prédios. Ver A4.

**Faltam partes inteiras da cidade:**

6. **Metrô subterrâneo**: 52 km no Rio (Linhas 1 e 4 inteiras, 24 estações) e 25 km no Porto (11 estações) não existem no jogo, nem os acessos na rua. Ver D.
7. **BRT do Rio**: 195 km de corredores exclusivos descartados. Ver D.
8. **Aeroportos**: nenhuma pista, pátio ou avião (Galeão, Santos Dumont, Jacarepaguá, Afonsos, Francisco Sá Carneiro). Ver D.
9. **Rios, canais e mangue**: dos 500 km de cursos d'água a céu aberto no Rio e 330 km no Porto, só aparecem os que também estão desenhados como área (o Douro, as lagoas); córregos, ribeiras, canais e valas ficam de fora. Ver A5.
10. **Barcas, teleféricos, navios, guindastes, linhas de alta tensão**: ausentes. Ver D e F.
11. **Favelas**: dentro dos limites oficiais da Prefeitura, só 18% dos prédios têm aparência de favela. Ver F.
12. **Altura dos prédios**: só 5% dos prédios do Rio têm altura real; a regra que adivinha o resto erra 79% dos prédios altos. Ver F.

**Comportamento:**

13. **Trânsito e transporte**: um único modelo de carro, no máximo 60 carros, ninguém para em semáforo nem em ponto; trens só param nas pontas da linha; o metrô de superfície do Rio aparece como trem, e o Trem do Corcovado, o VLT e o bonde de Santa Teresa usam o módulo do metro do Porto. Não dá para embarcar em nada. Ver E.

**Malhas e montagem:**

14. Ruas inclinadas de lado, rampas de viaduto acima de 20%, prédios invadindo a rua, árvores na pista e dentro de prédios, telhados abaixo do terreno, costa serrilhada. Ver G.

**Gráficos (o "low poly"):**

15. O jogador é feito de 13 caixas; pedestre com 1 mil triângulos; trem com 850; três espécies de árvore; telhados lisos sem nada em cima; gramado entre todos os prédios do Rio e chão cinza nu no Porto; sem fiação aérea, placas, canteiros centrais, faixas de ônibus; céu e mar escuros demais. Ver H.

**O que está certo e deve ser preservado:** o traçado das ruas e a posição dos prédios batem com as fotos aéreas; as emendas entre blocos não têm nenhum degrau (0 erros em 6.498 blocos); a Ponte Luiz I, o Cristo, o MAC e o bondinho têm modelo próprio; as cotas das pontes altas do Douro estão perto das reais.

## Como foi medido

| O que | Fonte | Ferramenta (em `auditoria/ferramentas/`) |
|---|---|---|
| O que existe na cidade real | OpenStreetMap (extratos da Geofabrik já no cache) | `osm-extrair.py`, `osm-inventario.py` |
| O que existe no jogo | os blocos de `public/<jogo>/<escala>/` | `jogo-extrair.ts` |
| Relevo real do Rio | Modelo Digital de Terreno Lidar 2019 da Prefeitura (5 m) | `relevo-pontos.py`, `relevo-amostra.ts`, `relevo-lidar-rio.py`, `relevo-comparar.py` |
| Relevo do Porto | Copernicus GLO-30 do cache (inclui prédios: é um teto) | `relevo-dsm.py` |
| Lagos afundados | os blocos | `agua-afundada.ts` |
| Pontes e cruzamentos em desnível | OSM × tabuleiros dos blocos | `pontes-altura.py`, `cruzamentos-desnivel.py` |
| Linhas e estações | OSM × grafo dos blocos | `linhas.py`, `estacoes.py` |
| Malhas (prédios, ruas, árvores, relevo) | os blocos | `construcao.ts` |
| Ruas debaixo d'água | os blocos | `ruas-inundadas.ts` |
| Favelas | limites oficiais da Prefeitura do Rio | `favelas.py` |
| Altura dos prédios | prédios do OSM com altura real (importação IPP) | `alturas-predios.ts` |
| Chão e estilos | os blocos | `chao.py` |
| Polígonos dos modelos | o código | `triangulos.ts` |
| Fotos de rua | Mapillary (CC BY-SA), token em `pipeline/cache/mapillary-token.txt` | `fotos-mapillary.py`, `fotos-encostar.py`, `captura-rua.mjs`, `pares-rua.py` |
| Fotos aéreas | Prefeitura do Rio (mosaico 2025, 0,57 m) e DGT (ortofotos 2021) | `ortofotos.py`, `captura-aerea.mjs`, `pares-aereo.py` |

Fontes abertas encontradas nesta auditoria, que também servem para corrigir:

- **Prefeitura do Rio**, `https://pgeo3.rio.rj.gov.br/arcgis/rest/services`:
  - `Cartografia/Modelo_Digital_de_Terreno__Lidar_2019__escala_1_10_000_` (terreno sem prédios, 5 m);
  - `Imagens/Mosaico_2025` (foto aérea);
  - `Transporte_Trafego/Transporte_publico` (metrô com o campo `flg_metro_superficie`, SuperVia, VLT, bonde, teleféricos, barcas, aeroportos);
  - `Hosted/Limites_de_Favelas` (1.010 polígonos);
  - `Hosted/cet_rio_semaforo_geolocated_2021_2023` (4.644 semáforos);
  - `Meio_Ambiente/Hidrografia` e `SIG_Floresta_2018`.
- **Data.Rio / IPP**: a base de edificações com altura que originou as 91 mil alturas do OSM (`https://wiki.openstreetmap.org/wiki/Rio_de_Janeiro/Import_IPP_Buildings`, CC BY 4.0).
- **DGT (Portugal)**: ortofotos em `https://cartografia.dgterritorio.gov.pt/ortos2021/service` (WMS, camada `Ortos2021-RGB`). O levantamento Lidar é gratuito, mas exige cadastro no Centro de Dados Geográficos da DGT, `https://cdd.dgterritorio.gov.pt/`: o dono do projeto precisa criar a conta. As coleções que interessam são `MDT-2m` (terreno sem prédios, para o relevo) e `MDS-2m` (superfície com prédios; a diferença entre as duas dá a altura de cada prédio), em GeoTIFF, EPSG:3763.

Limites desta auditoria:

- O Street View do Google não foi usado (os termos não permitem). O Mapillary cobre bem avenidas e mal ruas de bairro: 56 pontos tiveram foto; a comparação de rua é uma amostra, não a cidade inteira.
- As medições automáticas cobrem 100% dos blocos. As comparações visuais cobrem 16 áreas por cidade vistas de cima e cerca de 30 pontos por cidade no nível da rua.
- Não há profundidade pública em metros para a maioria das estações de metrô. O que os dados dizem com certeza é se o trecho é túnel, superfície, trincheira ou elevado, e a camada (`layer`). Ver D.
- Para o Porto, a medida do desabamento feita na auditoria usa o satélite como teto e as cotas conhecidas dos lugares. Depois disso o dono criou a conta na DGT e mandou baixar o terreno Lidar para `pipeline/cache/porto/lidar/`; `relevo-lidar-porto.py` lê esses blocos, e a comparação do Porto contra o terreno real passa a ser a medida de partida da correção.
- Não foi verificado: interiores, áudio, multijogador, desempenho, as escalas menores dos mapas.

## A. Relevo

### A1. Porto: o relevo desabou (regressão)

**Causa (confirmada no código):** o passo que tira os prédios do relevo do satélite (`withoutBuildings` em `pipeline/cidade/terrain.ts`, introduzido na 0.13.0) termina com uma regra feita para Copacabana: nos pixels com prédio e menos de 10% de inclinação, o chão não pode subir mais de 1% a partir do chão firme mais próximo (o bloco da "envoltória", variável `env`). A regra vale para o mapa inteiro. Num planalto, o chão firme mais baixo ao alcance é a margem do rio, e 1% de subida em 800 m dá 8 m: é a cota dos Clérigos no jogo. As ruas e praças, que não são pixel de prédio, ficam na cota do satélite, e por isso viram cristas entre quarteirões afundados.

| Lugar | Chão no mapa publicado | Chão no mapa piloto (gerado antes) | Real (Lidar da DGT) |
|---|---|---|---|
| Torre dos Clérigos | 7,8 m | 84,5 m | 78,0 m |
| Sé | 21,5 m | 76,8 m | 76,1 m |
| Estação de São Bento | 20,9 m | 59,9 m | 56,8 m |
| Casa da Música | 21,8 m | 83,9 m | 85,6 m |
| Avenida dos Aliados | 47,8 m | 71,9 m | 66,7 m |
| Cais da Ribeira | 11,6 m | 13,6 m | 3,5 m |
| Estádio do Dragão | 22,2 m | 138,1 m | a medir (bloco ainda não baixado em 06/12) |
| Hospital de São João | 98,3 m | 140,2 m | a medir |

As cotas reais foram lidas no terreno Lidar da DGT (`relevo-lidar-porto.py --ponto`), depois que o dono criou a conta e o download começou. O mapa piloto, gerado antes da regressão, fica a poucos metros do real; o publicado está 19 a 70 m abaixo. No Cais da Ribeira é o contrário: o jogo está 8 m acima do cais.

- Em 598 pontos de rua sorteados, o jogo fica abaixo do satélite: mediana de 11 m; mais de 5 m em 61%; mais de 10 m em 52%; mais de 20 m em 38%; mais de 40 m em 23%; pior caso 123 m (Travessa de Antero de Quental: 21 m no jogo, 145 m no satélite).
- O relevo ficou **invertido** no centro: no perfil oeste–leste dos Aliados o jogo tem 31 m, sobe a 68 m no eixo da avenida e cai a 13 m. A avenida virou uma crista e os quarteirões afundaram. Do chão, a câmera na avenida vê os telhados dos quarteirões abaixo dela.
- Visto do alto, o fundo do centro são morros nus cinzentos e cor de areia, com ruas em espiral e prédios empoleirados (`evidencias/porto-aliados-obliqua.png`).
- As estações mostram o mesmo: Carolina Michaelis a 39 m (real 103), João de Deus a 21 m (102), Câmara de Gaia a 14 m (94), Campanhã a 11 m (74), Coimbrões a 23 m (89).
- A oeste da Rotunda da Boavista o chão cai de 86 m (a rotunda, na cota certa) para 14 m em cerca de 100 m: a Casa da Música e os quarteirões vizinhos estão no fundo de uma bacia de 70 m.
- Em Gaia (41.1046, -8.5907) o resultado é uma encosta nua de dezenas de metros com as ruas rasgadas em lascas escuras e prédios pendurados (`evidencias/porto-gaia-ruas-rasgadas.png`).
- **É a primeira coisa que o jogador vê:** no ponto de partida da Avenida dos Aliados ele nasce numa colina facetada de lajotas, com um banco caído na encosta e a textura esticada; a calçada passa na altura das sacadas dos prédios afundados, e a grade da sacada atravessa o passeio (`evidencias/porto-partida-aliados.jpg`).

### A2. Rio: relevo contra o levantamento a laser oficial

Em 380 pontos de rua sorteados no município do Rio:

- Erro mediano de cota 1,75 m; erro médio quadrático 7,6 m; 10% dos pontos erram mais de 10,4 m; pior caso 70,6 m.
- Erram mais de 1 m: 69%. Mais de 2 m: 47%. Mais de 3 m: 36%. Mais de 5 m: 25%. Mais de 10 m: 11%.
- **Morros habitados rebaixados** (27% dos pontos estão mais de 2 m abaixo do real): Rua Orica 12,5 m no jogo e 57,0 m no real; Rua Cachoeira do Mato 13,9 e 51,3; Rua Sebastião Caldas 21,9 e 57,5. É a mesma regra do 1% de `withoutBuildings`: onde o morro habitado tem menos de 10% de inclinação, o casario é rebaixado até a envoltória que vem da baixada.
- **Baixadas levantadas** (19% estão mais de 2 m acima): onde a cota real é menor que 10 m, o jogo está em média 1,15 m acima, e 26% erram mais de 2 m.
- **Relevo que não existe**: dos 243 trechos realmente planos (menos de 2% de rampa), 7,8% têm mais de 5% no jogo e 4,5% mais de 8%. Exemplo: Rua Barata Ribeiro (Copacabana) está a 14,0 m com 22% de rampa; o real é 3,5 m e plano. As quadras de Copacabana estão a 9–13 m e a Avenida Atlântica desce de 10 m a 1 m até a areia.
- **Ladeiras achatadas**: dos 42 trechos realmente íngremes (mais de 8%), 43% têm menos de 4% no jogo.

### A3. Água em altitude afundada até o nível do mar

`terrain.ts` força toda área de água para a cota zero (`WATER_LEVEL`). Qualquer lago, açude, tanque de parque ou rio desenhado como área que não esteja no nível do mar vira um poço.

| | Rio | Porto |
|---|---|---|
| Blocos com água afundada | 376 | 232 |
| Células de água com paredão de mais de 5 m ao lado | 37.974 | 33.891 |
| Mais de 15 m | 10.542 | 15.324 |
| Mais de 50 m | 3.877 | 7.476 |

Piores casos (profundidade do poço; latitude, longitude):

- Rio: 568 m (-22.95213, -43.28375); 481 m, um açude na Floresta da Tijuca (-22.96904, -43.29428); 420 m; 411 m; 396 m; 362 m; em Niterói 211 m (-22.91648, -43.0436).
- Porto: 281 m (41.18303, -8.50861); 176 m (41.20637, -8.53706); 170 m (41.11532, -8.60052); 157 m (41.15955, -8.58861); 107 m no lago do Jardim de Arca d'Água (41.1736, -8.61448).

De perto, o lago de Arca d'Água é um poço de paredes verticais com a textura esticada (`evidencias/porto-lago-arca-dagua.png`). No açude da Tijuca a câmera cai num "mar" debaixo da montanha (`evidencias/rio-acude-tijuca.png`).

**Achado durante a Fase 1 (06/12), depois da primeira correção:** degraus na superfície da água (`degraus-agua.ts`). A água de maré ficava ao nível do mar só abaixo de 1,5 m, mas o Lidar mede a superfície na hora do voo (o Douro a 2,85 m em Gaia, as docas de Leixões a 2 m). Pedaços do Douro e das docas viravam lagos a 2–3 m ao lado do mar a 0, e o degrau aparece de cima como uma linha tracejada no meio do rio. Porto, no mapa gerado em 06/12: 19,7 km de borda de água com degrau acima de 1 m (8,9 km de 1–2 m; 10,2 km de 2–4 m), em 116 blocos; os piores são a doca de Leixões e o Douro na Ribeira e em Gaia.

**Achado durante a Fase 1 (06/12):** a cache do relevo Copernicus (`dem-<escala>`) não era refeita quando a bbox da escala crescia. O Rio passou a ir até Paquetá (-22,735), mas o relevo em cache acabava em -22,765; o terreno ao norte copiava a última fila dele, que corta Paquetá, e fazia uma faixa de terra de 650 m de largura no mar, de Paquetá até à borda do mapa (e outra a leste, de São Gonçalo para o norte).

### A4. Linha de costa, cais e portos

- **Leixões**: o terminal de contêineres e os cais do lado sul estão debaixo d'água; há prédios dentro do mar. O passo que marca o mar pela linha de costa (`seaFromCoast`) inunda os cais mapeados como píer ou área portuária.
- **Centro de Niterói**: a orla inteira da Praça Arariboia está inundada. O mar chega à primeira fila de prédios, cobrindo a avenida da orla, o terminal rodoviário e a praça; há árvores dentro d'água e a estação das barcas é um bloco solto no mar (`evidencias/rio-aereo-niteroi.jpg`). O passo que marca o mar pela linha de costa inunda tudo o que está abaixo de 3 m e ligado à água.
- **Rio (Caju)**: o cais do porto é um barranco de grama com uma fila de árvores; não há muro de cais.
- **Margens do Douro**: encostas lisas cor de areia, sem muros de cais nem vegetação (já anotado no `CONTEXTO.md` como pendente).
- A linha de costa aparece em dentes de serra (os degraus da grelha de 4 m).
- **Ruas debaixo d'água** (`ruas-inundadas.ts`): 67,4 km em 129 blocos no mapa do Rio e 9,6 km em 35 blocos no do Porto.
  - Rio, pelos bairros mais afetados: Jardim Imbuí 7,7 km; Porto do Rosa 6,7; Porto Novo 6,3; Boa Vista 5,4; Barreto 5,1; Neves 4,4; Boaçu 4,1; Gradim 3,1; Porto Velho 2,9; Piratininga 2,2; Itaoca 2,1; Camboinhas 1,8; São Lourenço 1,3; Centro de Niterói 1,1; Ponta d'Areia 1,1. Quase tudo fica em Niterói e São Gonçalo, nas baixadas da orla da baía e das lagoas.
  - Porto: Matosinhos Sul 1,2 km; Anémona 1,0; São Pedro da Afurada 1,0; Leixões 0,8; Monte da Luz 0,7; Reboleira 0,7; Massarelos 0,7; Cantareira 0,3; Passeio Alegre 0,2.
- Os píeres (377 no Rio, 92 no Porto) e quebra-mares (30 no Porto) entram no cache mas `readOsm` não os usa.

### A5. Rios, canais e mangue

O gerador só usa água desenhada como área. O que os dados têm como linha fica de fora:

| A céu aberto | Rio | Porto |
|---|---|---|
| Rios | 260 km | 160 km |
| Córregos e ribeiras | 143 km | 167 km |
| Canais | 41 km | 1 km |
| Valas | 56 km | 4 km |

Parte dos quilômetros de rio é o eixo de rios que também têm área (o Douro, o Leça na foz) e por isso aparecem; córregos, ribeiras, canais e valas quase nunca têm área. Exemplo: o Canal do Mangue, na Avenida Francisco Bicalho, é um canteiro com árvores no jogo.

Também ficam de fora 56 áreas de mangue e brejo no Rio (`natural=wetland`).

### A6. Degraus no relevo

- Porto: 981.020 células (4,0%) têm mais de 3 m de degrau entre pontos vizinhos a 4 m de distância, fora de rocha e água; 136.296 têm mais de 6 m; 23.829 mais de 10 m. Parte é real (as escarpas do Douro), mas a maior parte vem do relevo desabado.
- Rio: 645.728 células (0,84%) com mais de 3 m; 31.181 com mais de 6 m; 5.612 com mais de 10 m.

## B. Viadutos, pontes e túneis

**Causa:** em `pipeline/cidade/bridges.ts` o tabuleiro vai em linha reta entre as cotas das duas pontas e nunca abaixo de "chão + 0,6 m". Só sobe sobre a água (7 m, ou 9 m se a camada for 2 ou mais). Não existe regra de desnível em terra, e a camada (`layer`) do OSM não é usada para a altura.

Cruzamentos em que uma ponte passa por cima de outra via (sem nó em comum):

| Desnível no jogo | Rio (1.620 cruzamentos) | Porto (1.380) |
|---|---|---|
| 4,5 m ou mais (passa) | 112 (7%) | 164 (12%) |
| 1,5 a 4,5 m | 300 | 252 |
| menos de 1,5 m (em nível) | 1.208 (75%) | 964 (70%) |

A lista completa, com coordenadas, está em `dados/rio-cruzamentos-sem-desnivel.json` e `dados/porto-cruzamentos-sem-desnivel.json`.

Altura livre máxima de cada ponte ou viaduto de rua:

| | Rio | Porto |
|---|---|---|
| menos de 1,5 m (colado no chão) | 1.124 (65 km) | 306 (12 km) |
| 1,5 a 4,5 m | 152 (22 km) | 226 (17 km) |
| 4,5 a 12 m | 237 (59 km) | 95 (13 km) |
| mais de 12 m | 17 (10 km) | 65 (16 km) |

Casos conhecidos:

- **Ponte Rio–Niterói**: cota máxima do tabuleiro 23,6 m e vão livre máximo 13,9 m. O real tem 72 m no vão central de 300 m (gabarito de navegação de cerca de 60 m). No jogo é uma laje fina rente à água.
- **Colados no chão no Rio** (vão livre máximo): Viaduto do Gasômetro 1,2 m; Negrão de Lima (Madureira) 0,9 m; Cascadura 1,2 m; Pavuna 0,8 m; Emílio Baumgart 1,1 m; Brigadeiro Eduardo Gomes 1,0 m. A Linha Vermelha sobre a Avenida Brasil e o Elevado Paulo de Frontin aparecem como pistas no chão.
- **Arcos da Lapa**: aparecem como uma parede comprida de dois andares com fileiras de vãos pequenos, não como as duas ordens de arcos brancos de 17 m; em volta há gramado e um prédio cilíndrico de vidro onde o real é o largo calçado (`evidencias/rio-marcos-1.jpg`).
- **Porto**: os nós da VCI, da A4, da A28 e da Circular Regional cruzam em nível; a VCI, que corre em trincheira, é uma estrada no chão.
- **Douro** (cota máxima do tabuleiro no jogo): Arrábida 66,6 m (real cerca de 70); São João 68,9; Infante 70,4; Maria Pia 59,6; Luiz I superior 53,6 (real cerca de 60) e inferior 11,3; Freixo 30,4. A Ponte do Infante aparece com vários pilares; o real é um arco único.

Rampas e túneis:

- Tabuleiros de rua com trecho acima de 12% de rampa: 1.676 de 3.139 no Rio (53%) e 726 de 1.523 no Porto (48%). Acima de 20%: 906 e 508.
- 115 pontes de corredor de BRT (14,5 km) não existem no jogo, porque a via foi descartada.
- Túneis de rua existem (170 no Rio, 38 km; 217 no Porto, 17 km). Túneis de pedestre e de ciclovia são descartados (9 km no Rio, 9 km no Porto), o que inclui passagens subterrâneas e acessos de estação.

## C. Ruas

- **Largura e faixas são palpite na maior parte**: no Rio só 32% dos quilômetros de rua têm o número de faixas nos dados e 0,3% têm a largura; no Porto, 38% e 3,6%. O resto recebe a largura padrão da classe. Calçada só está descrita em 4% (Rio) e 13% (Porto); o jogo põe calçada fixa de 3 m ou 2,2 m.
- **Classes descartadas**: `busway` (195 km no Rio, 2,7 km no Porto, o metroBus da Boavista), `construction` (24 km no Porto), `corridor`.
- **Canteiro central, faixa de ônibus, ciclofaixa, setas, linha de retenção**: não existem. No Boulevard 28 de Setembro o real tem canteiro central arborizado e duas faixas por sentido; na Presidente Vargas, quatro ou mais faixas com a faixa azul de ônibus; o jogo tem uma pista só, com pouca pintura.
- **Ruas inclinadas de lado**: mais de 8% de inclinação lateral em 151.226 trechos no Porto (537 km, 15% da rede) e 72.852 no Rio (262 km, 2,7%); mais de 15% em 78.844 e 28.250. A rua herda a inclinação do terreno.
- **Lombadas** (3.070 no Rio), radares (279), placas de pare e de preferência (941 no Rio, 1.864 no Porto) existem nos dados e não são usados.
- **Postes de luz**: os dados só têm 3.155 (Rio) e 1.501 (Porto); o jogo gera 256.642 e 78.382 por regra, no modelo de lanterna do Porto, inclusive nos subúrbios do Rio (o real são braços longos em postes de concreto).
- **Calçada do Rio**: pedra portuguesa em ondas em toda rua, inclusive em subúrbio, onde o real é cimento. O Boulevard 28 de Setembro tem as partituras; só Copacabana tem as ondas.

## D. Transporte público: onde fica e em que nível

### Linhas sobre trilhos

| Linha | Extensão no mapa | Túnel | Elevado | Superfície | Existe no jogo |
|---|---|---|---|---|---|
| **Rio** Metrô Linha 1 (Uruguai – General Osório) | 16,9 km | 16,9 km (camadas -2 e -3) | 0 | 0 | 2% |
| Metrô Linha 2 (Pavuna – Botafogo) | 30,4 km | 8,4 km (trecho comum com a Linha 1) | 5,1 km | 16,7 km | 77%, como trem |
| Metrô Linha 4 (General Osório – Jardim Oceânico) | 11,2 km | 11,2 km (camada -2) | 0 | 0 | 0% |
| SuperVia: Deodoro, Santa Cruz, Japeri, Belford Roxo | 22 a 32 km cada | 0 | 0,3 a 0,4 km | o resto | 100% |
| SuperVia Saracuruna | 25,3 km | 0 | 2,0 km | 23,4 km | 100% |
| VLT Carioca 1 a 4 | 4 a 6,6 km cada | 0,3 km (túnel da Gamboa) | 0 | o resto | 93 a 100% |
| Bonde de Santa Teresa (2 linhas) | 4,5 e 3,3 km | 0 | 0,3 km (Arcos da Lapa, camada 5) | o resto | 100%, como VLT |
| Trem do Corcovado | 3,7 km | 0 | 0,1 km | 3,6 km | 100%, como metrô do Porto |
| Planos inclinados (Santa Marta, Pavão-Pavãozinho, Outeiro da Glória e outros) | 1,2 km | | | | sem veículo |
| **Porto** Metro A, B, C, E, F | 13 a 22 km cada | 1,4 a 5,6 km (camadas -1 a -3) | até 1,3 km | o resto | 79 a 91% |
| Metro D (Vila d'Este – Hospital de São João) | 11,7 km | 6,1 km | 1,0 km (inclui a Luiz I) | 4,6 km | 50% |
| Linhas Rosa e Rubi (em obra nos dados: 55 km de `construction`) | | 21 km em túnel | 9 km em ponte | | 0% |
| CP (Norte, Minho, Douro, Leixões) | 184 km | 8 km | 6 km | o resto | cerca de 90% |
| Elétricos 1, 18 e 22 | 4,7, 4,8 e 2,6 km | 0 | 0 | tudo | 100% |
| Funicular dos Guindais | 0,3 km | 0,1 km | | | sem veículo |

### Estações

As tabelas completas estão em `dados/rio-estacoes.csv` e `dados/porto-estacoes.csv`, com nome, tipo, coordenadas, nível da via, camada, cota da superfície e se a linha existe no jogo.

- **Rio, metrô (41 estações)**:
  - **Subterrâneas (24, nenhuma com a linha do metrô no jogo)**: Uruguai, Saens Peña, São Francisco Xavier, Afonso Pena, Estácio, Praça Onze, Central, Saara/Presidente Vargas, Uruguaiana, Carioca, Cinelândia, Glória, Catete, Largo do Machado, Flamengo, Botafogo, Cardeal Arcoverde, Siqueira Campos, Cantagalo, General Osório, Nossa Senhora da Paz, Jardim de Alah, Antero de Quental, São Conrado. Na camada -3 (as mais fundas nos dados): Botafogo, Cardeal Arcoverde, Siqueira Campos, Cantagalo, General Osório e Uruguaiana.
  - **Superfície (13)**: Cidade Nova, São Cristóvão, Maracanã, Maria da Graça, Del Castilho, Inhaúma, Engenho da Rainha, Thomáz Coelho, Vicente de Carvalho, Coelho Neto, Acari/Fazenda Botafogo, Engenheiro Rubens Paiva, Pavuna.
  - **Elevadas (3)**: Triagem, Irajá, Colégio.
- **Rio, trem (54)**: todas na superfície, menos Manguinhos (elevada, camada 2) e Praça da Bandeira (aterro).
- **Rio, VLT e bonde (101 paradas)**: superfície.
- **Porto, metro (49)**:
  - **Subterrâneas sem linha no jogo (11)**: Aliados, São Bento, Bolhão, Campo 24 de Agosto, Heroísmo, Marquês, Faria Guimarães, Combatentes, Salgueiros, Pólo Universitário, Manuel Leão.
  - **Cobertas ou em túnel curto, com linha no jogo (5)**: Trindade, Campanhã, Estádio do Dragão, Santo Ovídio, Nau Vitória.
  - **Elevada (1)**: Parque Maia. As outras 32 são de superfície.
- **Porto, comboio (24)** e **elétrico (40 paradas)**: superfície.

No jogo não existe plataforma, cobertura de estação, acesso de metrô (102 acessos no Rio e 99 no Porto estão nos dados) nem catenária. Os dados têm 377 plataformas no Rio e 224 no Porto.

Nas capturas das estações (Trindade, Campanhã, Senhora da Hora, Triagem, Méier) só há os trilhos sobre o terreno. No Porto os trilhos estão estendidos sobre as colinas falsas do relevo desabado: o feixe de Campanhã cobre uma corcova, e na Trindade o metrô corre numa encosta nua (`evidencias/porto-marcos-3.jpg`).

### Profundidades e altitudes

- Os dados públicos não trazem profundidade em metros: nenhuma das 276 estações do Rio tem `layer`, `level` ou `ele` no nó; no Porto, 12 de 118.
- O que se sabe de fontes publicadas: no Porto, a estação Hospital de Santo António (Linha Rosa) fica a cerca de 25 m, a Galiza a 20–25 m e a nova estação de São Bento a 25 m; no Rio, a estação Gávea (em obra) fica a 53–57 m.
- Para o resto, usar a camada do OSM como estimativa e marcar como estimativa: camada -1, vala coberta a 8–12 m da rua; -2, 15–20 m; -3, 25–30 m. A cota da superfície de cada estação está nos CSV (vem do satélite; depois de corrigir o relevo, recalcular).
- A Prefeitura do Rio tem o campo oficial `flg_metro_superficie` por estação.

### O que mais falta

- **BRT** (Rio): 195 km de corredores, com 14,5 km em viaduto e 5,8 km em túnel, e as estações.
- **Ônibus**: 1.649 linhas no Rio e 475 no Porto estão nos dados; no jogo os ônibus andam ao acaso. O Rio só tem 2.129 pontos de ônibus no OSM; a Prefeitura tem a camada oficial.
- **Barcas** (Rio): 9 linhas (Praça XV para Arariboia, Charitas, Cocotá e Paquetá), 32 terminais; no Porto, a travessia Afurada–Cais do Ouro. Não há barco nenhum, nem os rabelos do Douro.
- **Teleféricos**: o de Gaia (0,5 km, 3 pilares) e, no Rio, 13 estações e 29 pilares nos dados; só o do Pão de Açúcar existe, posto à mão.
- **Aeroportos**: 10 pistas, 379 caminhos de circulação, 45 pátios e 83 helipontos no Rio; 2 pistas, 53 caminhos e 5 pátios no Porto. No jogo são campos vazios: o Santos Dumont é um gramado com três estradinhas; o do Porto, um campo castanho.

### Área que falta no mapa do Rio (pedido do dono)

- **Paquetá** está fora: a borda norte do mapa é a latitude -22,775 e a ilha fica logo acima. Sem ela, a linha de barca Praça XV–Paquetá não tem destino.
- **A Zona Oeste** (a oeste da longitude -43,42: Barra, Recreio, Jacarepaguá, Bangu, Campo Grande, Santa Cruz, Guaratiba) não está no mapa.
- **O resto de São Gonçalo** (a leste da longitude -42,96) não está no mapa.

No Porto, o mapa publicado cobre a cidade e a parte da área metropolitana à volta (longitude -8,72 a -8,50, latitude 41,08 a 41,26).

## E. Trânsito

Tudo em `src/cidade/world/traffic.ts`:

- Um único modelo de carro para todo o trânsito (só muda a cor); no máximo 60 carros num raio de 260 m, qualquer que seja a via (a Avenida Brasil e uma rua de bairro têm a mesma densidade); 5 ônibus.
- Não há motos, táxis, vans, caminhões, bicicletas.
- Os carros andam ao acaso pelo grafo. Não param em semáforo (3.431 no Rio e 1.506 no Porto estão no mapa como objeto), não dão preferência, não respeitam faixa de pedestre.
- **Relato do dono:** os carros batem uns nos outros e entram na frente do carro dele, batendo nele; não há semáforo funcionando. O código confirma: cada carro só olha 22 m à frente, num corredor estreito na direção em que vai, e não há regra nenhuma para cruzamentos nem para o carro do jogador que vem pela transversal; os semáforos são só postes.
- Os ônibus não param nos pontos nem seguem linha.
- Trens, metrô e VLT: uma ou duas composições por linha perto da câmera; só param e voltam nas pontas da linha carregada, sem parar nas estações.
- **Não dá para usar nenhum transporte como passageiro**: trens, metrô, VLT e ônibus são volumes fechados, sem portas, sem interior e sem colisão para o jogador entrar; não há plataforma, cais nem barca. O dono pediu para usar metrô, trem, VLT, ônibus e barcas no Rio e metro, comboio, autocarro e elétrico no Porto: entrando pela entrada real, escolhendo o destino, com a viagem acelerada e sempre com uma barca à espera em cada terminal.
- **As linhas não se distinguem**: o ônibus tem no lugar do letreiro um retângulo aceso sem texto, todos iguais; não há número nem destino, as paradas não dizem que linhas passam, e o mapa não mostra as linhas nem as estações de cada uma.
- Veículo errado para a linha: o metrô de superfície do Rio sai como trem; o Trem do Corcovado e o VLT usam o módulo do metro do Porto; o bonde de Santa Teresa sai como VLT.
- Pedestres andam pelas calçadas do grafo; como não existe lógica de semáforo, não há travessia sincronizada.

## F. Construções

- **Quantos prédios têm altura real**: no Rio, 69.160 de 1.330.855 (5,2%); no Porto, 18 mil de 160 mil têm andares ou altura nos dados (11%).
- **A regra que adivinha os andares** (`guessFloors` em `pipeline/cidades/rio.ts`), testada nos 69.160 prédios com altura real:
  - erro médio de 5,1 m; acerta até um andar em 50% e até dois em 80%;
  - dos 3.442 prédios realmente altos (25 m ou mais), dá menos de 13 m para 79%;
  - prédios reais de 25–45 m saem em média 22 m mais baixos; os de mais de 45 m, 46 m mais baixos; as casas de menos de 7 m saem 3 m mais altas.
- **Skyline**: só 1,08% dos prédios do Rio têm 25 m ou mais no jogo; na amostra com altura real são 5%.
- **Favelas** (Rio): dos 136.883 prédios dentro dos limites oficiais, 24.763 (18,1%) têm o estilo de favela. O resto sai como casa de reboco (62 mil), prédio de pastilha (39 mil) ou azulejo (9 mil).
  - Visto do alto, o Complexo do Alemão parece um loteamento arrumado: casas espaçadas de telhado vermelho num morro cinza nu com ruas brancas (`evidencias/rio-alemao.png`).
  - Certas, porque o OSM as marca: Rocinha 99,8%, Vidigal 99,4%, Mangueira 99,5%, Santa Marta 93,5%.
  - Erradas: Morro do Alemão 9%, Nova Brasília 18%, Borel 3,8%, Vila Cruzeiro 8,9%, Chapadão 2%, Rio das Pedras 0,7%, Parque Acari 0%.
  - A densidade é baixa: na Rocinha vista de cima há chão marrom entre as casas, onde o real não deixa vão.
- **Faltam prédios**: nas quadras construídas do Rio os prédios cobrem 26,8% do chão. Nas fotos aéreas das mesmas áreas (Tijolinho, Rio Comprido, Madureira, Rocinha) quase não há chão livre: os contornos do Overture, de onde vêm três quartos dos prédios, não cobrem tudo, e o vão vira gramado. A base de edificações do IPP resolve as duas coisas (contorno e altura).
- **Estilos trocados**: 7,5% dos prédios do Rio (cerca de 100 mil) têm fachada de azulejo português, inclusive no Centro de negócios; sobrados do Rio saem com portadas verdes do Porto. Em Ipanema a orla tem torres de vidro escuro onde o real são prédios residenciais brancos com varanda.
- **Telhados**: lisos, de uma cor, sem nada em cima vistos do alto (o real tem caixas d'água, casas de máquinas, piscinas, terraços). A telha é de um laranja-vermelho saturado igual em toda a cidade.
- **Prédios na areia**: em Copacabana e Ipanema há casas de telhado laranja e um prédio grande em U na faixa de areia, no lugar dos quiosques e postos.
- **Central do Brasil**: a torre existe como um prisma alto em degraus, sem o relógio; a praça em frente é gramado.
- **Centro de negócios do Rio**: todas as torres têm a mesma grade escura de janelas; a Candelária e o Theatro Municipal não se distinguem no meio delas.
- **Sambódromo**: a pista é uma faixa de gramado entre caixas cinzentas; não há arquibancadas reconhecíveis nem o arco da Apoteose, e os viadutos ao lado estão no chão.
- **Torre dos Clérigos**: um prisma escuro e fino ao lado de um bloco cinza de 16 andares com janelas em grade e uma pirâmide no topo (`evidencias/porto-marcos-1.jpg`). A torre da Câmara do Porto é outro prisma escuro.
- **Monumentos sem modelo fiel**: Maracanã (um cilindro de concreto com cobertura de textura de camuflagem marrom, o real é branca com nervuras; sem as rampas e os pilares da fachada; gramado sem linhas; o parque aquático e a pista de atletismo não existem; o Maracanãzinho é um cilindro cinza; há um prédio de apartamentos encostado na parede do estádio), Copacabana Palace (uma caixa marrom cega com uma faixa verde, no lugar da fachada branca), Candelária (sem cúpula), Boulevard Rio Shopping (caixa cinza; o real são galpões de telhado vermelho em shed), Casa da Música (caixa poligonal cinza), São Bento (sem a gare de ferro e vidro), torreões dos Aliados (cones lisos), Palácio Duque de Caxias (um anel com um labirinto de ruas no pátio).
- **Portos**: sem navios, guindastes (34 no Porto, 10 no Rio nos dados), tanques (60 e 64), silos.
- **Outros elementos dos dados não usados**: torres e mastros (1.162 no Rio, 591 no Porto) e chaminés (21 e 85), 613 km de linhas de alta tensão com 1.613 torres no Rio e 360 km com 1.017 torres no Porto, cercas (87 e 214 km), defensas (5 e 54 km), sebes, piscinas (2.437 e 1.163), postos de gasolina (186 e 124), faróis.

## G. Malhas e montagem (verificação automática de todos os blocos)

| | Rio | Porto |
|---|---|---|
| Prédios que invadem a faixa da rua | 3.461 | 8.149 (5%) |
| Prédios em cima de trilho | 166 | 46 |
| Pares de prédios sobrepostos | 11.116 | 1.162 |
| Prédios com mais de 3 m de desnível sob a planta | 153.613 (11,5%) | 75.031 (46%) |
| Com mais de 10 m | 6.132 | 26.492 (16%) |
| Prédios com o telhado abaixo do terreno vizinho | 9.197 | 17.466 (10,8%) |
| "Agulhas" (planta de poucos m² e dezenas de metros de altura) | 1.284 | 125 |
| Árvores na pista | 14.218 | 5.935 |
| Árvores dentro de prédio | 50.211 | 2.108 |
| Árvores abaixo do nível da água | 14.538 | 2.642 |
| Objetos de rua (postes, lixeiras) na pista | 10.554 | 7.097 |
| Objetos de rua dentro de prédio | 24.872 | 9.264 |
| Degraus nas emendas entre blocos | 0 | 0 |

Os exemplos com coordenadas de cada tipo estão em `dados/rio-construcao.json` e `dados/porto-construcao.json` (campo `EX`). Os pares sobrepostos e as agulhas incluem partes legítimas de prédio (`building:part`): são um teto, e cada caso precisa ser olhado.

Observado nas capturas:

- **Rua Mendes Tavares (Rio)**: a rua sobe num degrau de terreno que não existe, com um talude de grama e um remendo de calçada solto no lugar dos muros; ao lado, um prédio de azulejo verde e uma torre cilíndrica de concreto. (Na primeira captura apareceram sacadas no ar: era a câmera dentro da planta de um prédio, não um defeito da malha.)
- **Ponte Rio–Niterói, no tabuleiro**: um parapeito de concreto alto e cego dos dois lados tapa a baía; o real tem defensa baixa, postes e placas.
- **Santa Teresa**: o entorno da rua de paralelepípedo são cunhas de grama e barrancos nus, sem os prédios e muros da foto.
- **Avenida Atlântica, do chão**: a pista sobe para o lado dos prédios e a calçada fica inclinada de lado; há um triângulo de grama dentro da pista.
- **Avenida da Boavista**: a pista sobe numa rampa que não existe, entre muros lisos de concreto, sem as árvores da avenida.
- **Azulejo em escala errada**: cada azulejo tem cerca de meio metro (o real tem 14 cm); em Matosinhos, um prédio moderno de granito aparece como prédio de azulejo com portadas vermelhas.
- **Rua comercial do Méier (Dias da Cruz)**: gramado dos dois lados da rua, no lugar das lojas e da calçada.
- **Praça de São Bento**: o terreno aparece facetado em triângulos grandes, vazio, com as ruas como fitas estreitas.
- **Feixe de vias de São Bento**: uma rampa em faixas e terraços.
- **Textura esticada** em encostas íngremes (Boavista).
- **Tubos de queda** desenhados como barras pretas grossas nas fachadas (Lapa).
- **Coluna do poste** grossa demais vista de perto (Centro do Rio).
- **Linhas azul-escuras** no lugar das estradas de serviço do aeroporto do Porto.
- **Reflexo do rio**: faixas de brilho em arcos concêntricos sobre o Douro e a baía.
- **Ruído rosa**: a pichação aparece como um chuvisco de pontos cor-de-rosa sobre vidro escuro (ponto de partida do Boulevard 28 de Setembro).
- **Ponto de partida do Boulevard 28 de Setembro**: o jogador nasce numa esplanada vazia de lajotas, não na rua.
- **Canal do Mangue** (Avenida Francisco Bicalho): não existe; no lugar há um canteiro com árvores.

## H. Gráficos: o que está "low poly"

### Modelos (triângulos)

| Modelo | Triângulos | Observação |
|---|---|---|
| Jogador | 156 | 13 caixas (`person()` em `render/props.ts`) |
| Pedestre | 1.062 | cilindros e esferas, sem rosto nem mãos; braços e pernas rígidos balançando no shader |
| Carro (jogador e todo o trânsito) | 12.130 | um modelo só; carroceria 7.794, roda 1.084 |
| Ônibus | 2.472 | |
| Metrô (módulo) | 456 a 540 | caixas |
| Elétrico | 612 | |
| Trem (carro) | 828 a 864 | |
| Árvore de perto | 288 a 618 | 3 espécies: plátano, pinheiro-manso, palmeira |
| Árvore de longe | 90 a 170 | |
| Poste, semáforo, banco, abrigo de ônibus | 110, 212, 156, 108 | |
| Cristo, MAC | 1.512, 1.728 | |

Como referência, um carro do GTA V tem dezenas de milhares de triângulos, com interior, e um pedestre tem esqueleto, rosto e roupa.

De perto (`evidencias/modelos-rio.jpg`): o jogador é um boneco de blocos, com tronco, cabeça e pernas em caixas; o pedestre é um manequim de membros lisos, sem rosto, com os braços caídos; os carros do trânsito são sedãs simples de superfícies planas.

### Vegetação

- Das 6.246.257 árvores do Rio, 6.237.923 são do mesmo modelo de folhosa; palmeiras são 8.301 (0,13%). Não há coqueiros na orla nem palmeiras imperiais onde as fotos mostram (Lapa, Maracanã, Ipanema).
- No Porto, 589.650 das 1.332.450 árvores são pinheiro-manso; o real das matas da região é pinheiro-bravo e eucalipto.
- As árvores de rua são sorteadas (70% das ruas e 90% das avenidas do Rio; 15% e 70% no Porto), não vêm de dado. Os dados têm 22 mil árvores e 605 alinhamentos no Rio e 20 mil e 880 no Porto; os alinhamentos não são usados.
- De perto, as folhas são cartões grandes de verde claro; vistas do alto, as matas são pirulitos.
- Não há arbustos, capim, sebes, jardins de lote, mangue.
- **Os penhascos de granito viram mata**: o Pão de Açúcar é um cone coberto de árvores, sem a rocha nua que é a sua cara; a regra que planta mata em toda encosta íngreme (`hillForest`) cobre também as paredes de pedra (Corcovado, Urca, Dois Irmãos). Só 0,6% do chão do mapa do Rio é rocha.
- **Cristo Redentor**: a estátua existe, mas está cercada de árvores maiores que o pedestal, sem a plataforma, as escadas e os mirantes; o paredão do Corcovado tem a textura esticada.

### Chão

- **Rio**: nas quadras construídas, 70,8% do chão é grama e 16,5% é pavimento. O que os dados não descrevem vira gramado (`bareGround: 'grass'`), e por isso há um gramado verde-oliva entre todos os prédios, onde o real é quintal cimentado, laje e telhado.
- **Porto**: o inverso. 81% é "cidade", um cinza nu sobre as colinas, sem lotes nem quintais.
- Praças e parques são gramado liso ou chão cor de areia com árvores iguais; faltam caminhos, canteiros, mobiliário. Na rotunda da Boavista o real é copa fechada com o monumento no meio; no jogo é chão castanho com uma teia de caminhos brancos.
- Terreno baldio é gramado.
- O asfalto é escuro e uniforme, com rachaduras em escala grande demais.

### Rua

Nas fotos reais e ausente no jogo:

- fiação aérea, postes de concreto e transformadores (em todas as fotos do Rio);
- placas de trânsito e de direção, letreiros, toldos e fachadas comerciais (Madureira é comércio popular com camelôs e multidão; no jogo é uma avenida limpa com árvores);
- muros com portão, grades, pichação;
- carros estacionados em fila e trânsito denso;
- gradis de parque (Campo de Santana), cercas de ferrovia (Radial Oeste), defensas.

### Luz e água

- O céu é azul-marinho escuro no alto; as fotos reais têm céu claro e enevoado.
- As sombras são quase pretas.
- Visto de cima à mesma hora, o jogo é cerca de 15% mais escuro que a foto aérea.
- O mar e o rio são azul-marinho quase preto; o real é verde-turquesa em Copacabana, com espuma na arrebentação.
- Não há chuva, rua molhada nem variação de tempo.

## I. Tamanho dos mapas

Medido com `tamanho-blocos.ts` numa amostra dos blocos (gzip, como hoje):

| Parte do bloco | Rio (340 MB) | Porto (127 MB) |
|---|---|---|
| Árvores, uma a uma | 36% | 21% |
| Relevo | 24% | 28% |
| Plantas dos prédios | 15% | 6% |
| Malhas prontas (pontes, túneis, muros) | 10% | 23% |
| Ruas | 10% | 14% |
| Grafo do trânsito, objetos de rua, resto | 5% | 8% |

- O mesmo conteúdo em brotli no lugar do gzip: 13% menor no Rio, 19% no Porto.
- Relevo gravado com previsão (a diferença para os vizinhos): de 77 MB para 23 MB no Rio; de 32 MB para 11 MB no Porto.
- Árvores em 7 bytes cada: de 115 MB para 29 MB no Rio; geradas no navegador nas matas e parques, quase nada.
- Ruas sem as alturas dos cantos (lidas do relevo): de 32 MB para 16 MB no Rio.
- Somando, o mapa do Rio cai para algo entre 125 e 150 MB, e o do Porto para perto de 55 MB.

O Sete Colinas, medido no mesmo dia, entrega o mundo inteiro em 16 arquivos que somam 13,4 MB, num formato próprio com previsão. A área dele é pequena (o centro de Lisboa); o ganho para nós está nas mesmas ideias de empacotamento, não em juntar tudo num arquivo.

Estimativa para o Rio com a Zona Oeste, o resto de São Gonçalo e a Baixada (cerca de 2,4 a 3 vezes a área e 1,85 vez a população de hoje): perto de 800 MB no formato atual; por volta de 320 MB com o empacotamento.

## Evidências

Em `auditoria/evidencias/` (fora do git: as fotos de rua são do Mapillary, CC BY-SA, e as aéreas da Prefeitura do Rio e da DGT):

- `*-rua-*.jpg`: foto real à esquerda, jogo à direita, na mesma posição e direção.
- `*-aereo-*.jpg`: foto aérea oficial à esquerda, jogo visto de cima à direita, na mesma área de 641 × 481 m.
- `*-obliqua.png`: o jogo visto do alto em ângulo.

## Fontes consultadas na web

- Ponte Rio–Niterói (vão central de 300 m, 72 m de altura, gabarito de navegação de cerca de 60 m): https://en.wikipedia.com/wiki/Rio-Niteroi_Bridge e https://engenharia360.com/conheca-os-aspectos-tecnicos-da-ponte-rio-niteroi-um-marco-na-engenharia-nacional/
- Profundidade das estações da Linha Rosa do Metro do Porto (Hospital de Santo António, Galiza, São Bento): https://www.noticiasaominuto.com/economia/2610201/metro-do-porto-afina-sinfonia-das-estacoes-da-linha-rosa-ate-julho-de-2025
- Estação Gávea do metrô do Rio (53 a 57 m, em obra): https://diariodorio.com/rio-de-janeiro/mobilidade/2026/11/20/estacao-gavea-sera-a-mais-profunda-do-metro-do-rio-com-57-metros-e-acesso-apenas-por-elevadores.html
- DGT CDD Downloader, ferramenta da comunidade para baixar o Lidar da DGT por área (script de linha de comando e módulo do QGIS): https://github.com/qgispt/dgtcd_downer e https://plugins.qgis.org/plugins/dgt_cdd_downloader/
- Terreno Lidar da DGT: o cadastro e o download são no Centro de Dados Geográficos da DGT, https://cdd.dgterritorio.gov.pt/ ; as coleções (MDT-2m, MDS-2m, MDT-50cm, MDS-50cm, em GeoTIFF, EPSG:3763) e a forma de baixar por área estão descritas em https://www.generic-mapping-tools.org/GMTjl_doc/tutorials/dgt_lidar/tut_dgt_lidar.html e em https://www.dgterritorio.gov.pt/sites/default/files/ficheiros-artigos/Apresentacoes/2025/5-Webinar_LiDAR_15jul2025.pdf
- Importação das edificações do IPP no OpenStreetMap e a licença do Data.Rio: https://wiki.openstreetmap.org/wiki/Rio_de_Janeiro/Import_IPP_Buildings

## Como repetir as medidas

Os dados de trabalho ficam em `auditoria/trabalho/` (fora do git). A partir da raiz do repositório, com o servidor de desenvolvimento em `http://localhost:5174` para as capturas:

```
cd auditoria/trabalho
python ../ferramentas/osm-extrair.py ../../pipeline/cache/osm/sudeste-latest.osm.pbf "-43.42,-23.005,-42.96,-22.775" rio-osm.json
python ../ferramentas/osm-extrair.py ../../pipeline/cache/osm/portugal-latest.osm.pbf "-8.72,41.08,-8.5,41.26" porto-osm.json
node --max-old-space-size=14000 ../ferramentas/jogo-extrair.ts cidade-maravilhosa/niteroi rio-game.json
node --max-old-space-size=12000 ../ferramentas/jogo-extrair.ts a-invicta/completo porto-game.json

python ../ferramentas/osm-inventario.py rio
python ../ferramentas/pontes-altura.py rio
python ../ferramentas/cruzamentos-desnivel.py rio
python ../ferramentas/linhas.py rio
python ../ferramentas/estacoes.py rio ../../pipeline/cache/rio/dem-niteroi.json
python ../ferramentas/chao.py rio
python ../ferramentas/favelas.py
node ../ferramentas/construcao.ts cidade-maravilhosa/niteroi rio-construcao.json
node ../ferramentas/agua-afundada.ts cidade-maravilhosa/niteroi
node ../ferramentas/ruas-inundadas.ts cidade-maravilhosa/niteroi
node ../ferramentas/degraus-agua.ts cidade-maravilhosa/niteroi
node ../ferramentas/cursos-agua.ts cidade-maravilhosa/niteroi ../../pipeline/cache/rio/osm-niteroi.json
node ../ferramentas/mapa-chao.ts cidade-maravilhosa/niteroi -43.1075 -22.7615 1600 paqueta.png
node ../ferramentas/alturas-predios.ts
node ../ferramentas/triangulos.ts

python ../ferramentas/relevo-pontos.py rio 450 -43.158
node ../ferramentas/relevo-amostra.ts cidade-maravilhosa/niteroi rio-terr-ll.json rio-terr-game.json
python ../ferramentas/relevo-lidar-rio.py rio
python ../ferramentas/relevo-comparar.py rio
python ../ferramentas/relevo-pontos.py porto 600 -8.0
node ../ferramentas/relevo-amostra.ts a-invicta/completo porto-terr-ll.json porto-terr-game.json
python ../ferramentas/relevo-dsm.py porto ../../pipeline/cache/porto/dem-completo.json
```

Para o Porto, trocar `rio` por `porto` e o mapa por `a-invicta/completo`. As capturas (`captura-rua.mjs`, `captura-aerea.mjs`, `captura-modelos.mjs`) recebem a cidade, um arquivo de pontos e o prefixo de saída; os arquivos de pontos usados estão em `dados/`.
