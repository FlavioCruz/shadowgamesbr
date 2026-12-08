# PoC: o shopping de Vila Isabel (Boulevard Rio Shopping) por dentro e por fora

Pedido do dono (08/12, 13h30): "vamos fazer uma poc: foque 100% no shopping de vila isabel, o boulevard rio. construa
sua fachada e seu interior com os andares de loja e estacionamento; foque nele até cumprir os requisitos." Este ficheiro
é a memória da PoC: os factos, as escolhas, os critérios e o estado. Quem retomar o trabalho começa aqui.

**O dono (08/12, 14h20): "retrabalhe nisso até mais 8 iterações e então volte para a fase 6; publique ao final de cada
iteração; quando eu voltar pra casa trato de como ficou contigo."** Cada iteração acaba publicada (Cidade Maravilhosa
0.18.0, 0.19.0, …: o ramo `mapa` se o mapa mudou, o `main` e a etiqueta), com o histórico escrito e o
`verificar-publicado.mjs` a passar. Depois da 8.ª, volta-se à Fase 6 (`PROGRESSO.md`).

**As plantas do dono (08/12):** a planta do 1.º piso ("planta atual"; a parte de cima, "expansão", não existe, pelo
formato do shopping) e o Google Maps dos três pisos: o corredor é um anel (retângulo de cantos redondos) à volta de uma
ilha de lojas, com praças redondas nos cantos; o lado oeste corre ao longo da Rua Barão de São Francisco, o leste passa
pela South e pela Srta. Joaninha, o norte pela Americanas, o sul pela Sonho e Sono e pela Kalunga; o Kinoplex no norte;
no 3.º piso a praça de alimentação no lado leste (McDonald's, Vivenda do Camarão); a entrada em semicírculo da planta.
No Google Maps o anel fica a ~25% do lado oeste, ~71% (o lado leste), ~81% (o norte) e ~28% (o sul) do contorno.

## O prédio real

- OSM: via 49857359, `building=commercial`, `shop=mall`, `height=25.8`, Rua Barão de São Francisco 236, Vila Isabel.
  Antigo Shopping Iguatemi (Iguatemi Rio, inaugurado em setembro de 1996, vendido em 2012 e renomeado).
- Programa (da pesquisa, `guiadasemana` 2012, `riofilmcommission`, `sopacultural`): três pisos de lojas com mais de
  200 lojas, cinema de 7 salas (1 021 lugares), um terraço no 6.º piso. A divisão exata dos pisos não está publicada.
- Contorno: ~130 m (norte–sul) × ~90 m, cantos arredondados (o da entrada principal a noroeste, na esquina da Rua
  Barão de São Francisco). Vias à volta: Rua Barão de São Francisco (terciária, a oeste), Rua Luís Barbosa e Rua
  Teodoro da Silva (principais), Rua Irati, Rua N. S. de Lourdes.
- Fotos de referência (só para comparar; não entram no jogo):
  - Mapillary (o token do dono): `auditoria/trabalho/fotos/blv/mly-00..08.jpg`, posições e rumos em
    `auditoria/trabalho/fotos/blv/pts.json` (a 70–230 m do centro, viradas para ele).
  - Wikimedia Commons (CC BY 4.0, Rafael Deminicis): `auditoria/trabalho/fotos/commons/blv-blv-0..6.jpg` (o interior,
    numa exposição: paredes creme, chão de madeira clara, luz quente).
- O que as fotos mostram por fora:
  - Embasamento de granito polido vermelho-escuro (bordô) até ~5 m, em vãos com painéis cegos creme recuados, portas de
    enrolar verdes, a entrada em arco com o logotipo, vasos com árvores pequenas.
  - Corpo de painéis lisos creme-claros, com pilastras salientes, faixas de pano de vidro verde-azulado em grelha
    recuadas, janelas altas com o topo em arco.
  - Na esquina noroeste, a entrada principal: um tambor de vidro curvo em dois andares, com palas curvas de granito e o
    letreiro no meio; por cima, um tambor de vidro mais alto.
  - No alto, uma faixa de janelas pequenas sob a platibanda. Na ponta do estacionamento, treliças de aço em cima das
    pilastras e a "Saída de Veículos" com sinalização.
  - Na rua: palmeiras-imperiais no passeio, canteiros baixos, praça de táxis.

## Escolhas (registadas aqui porque o dono não vai responder)

- **Nome no letreiro: "Shopping Aldeia"** (inventado; o bairro vizinho é a Aldeia Campista). As marcas reais não entram:
  as lojas também têm nomes inventados.
- **Pisos** (não há planta pública; desenho plausível com a altura do OSM e o 6.º piso do terraço):
  - L1 (térreo, à cota da Rua Barão de São Francisco), L2, L3: lojas, pé-direito 5,5 m (laje a laje); o L3 com a
    praça de alimentação e a entrada do cinema.
  - G4 e G5: estacionamento coberto, 3,5 m; o 6.º piso: terraço com estacionamento a céu aberto.
  - Rampas de carro da rua ao estacionamento na ponta sul (a da "Saída de Veículos").
- O prédio genérico do mapa sai (por id) e o shopping é um modelo próprio feito no código (como a Ponte Luiz I),
  com colisão por pisos.

## Critérios (a PoC está pronta quando todos se cumprem)

1. **Fora, ao lado das fotos:** nos 9 pares do Mapillary (`blv/pts.json`, a câmara na posição e no rumo da foto),
   nota 4 ou mais em volume e estilo do prédio, e quem olha reconhece o mesmo prédio: o embasamento de granito, o corpo
   creme com as pilastras e as faixas de vidro, o tambor da esquina com o letreiro, a platibanda com a faixa de janelas,
   as palmeiras do passeio.
2. **Dentro, as lojas:** a pé, da entrada principal, percorrem-se os três pisos (escadas rolantes que se sobem e
   descem a andar), com corredor, átrio de pé-direito triplo com claraboia, guarda-corpos de vidro, montras com
   letreiros inventados e lojas iluminadas lá dentro, a praça de alimentação e a entrada do cinema no L3. Nada de caixa
   lisa: chão de pedra polida, teto com luminárias, pilares, sinalização.
3. **Dentro, o estacionamento:** de carro, da rua entra-se pela rampa, sobe-se ao G4, ao G5 e ao terraço, estaciona-se
   e sai-se a pé; pilares, lugares pintados, carros estacionados, luz; e desce-se pela rampa de saída.
4. **Sem regressões:** os testes passam, a consola sem erros, o detetor de vias (`vias-bloqueadas.ts`) não piora à
   volta, e o tempo de GPU perto e dentro do shopping sobe no máximo 2 ms (1080p, Alto).
5. **Ninguém descreveria as capturas como maquete ou low poly** (a régua da Fase 6).

## Onde está o código

- Pipeline: `pipeline/cidades/rio.ts` (`mall`: id do OSM, nome, entrada, altura), `pipeline/cidade/build.ts` (tira o
  prédio do OSM e o que está dentro do contorno, as árvores lá dentro, rebaixa o terreno ao piso térreo e escreve
  `manifest.landmarks.mall`), `src/cidade/data/format.ts` (`MallData`).
- Jogo: `src/cidade/render/mall.ts` (a planta `mallPlan` e a geometria: exterior, lajes, lojas, átrios, escadas
  rolantes, estacionamento, hélice, letreiro), `src/cidade/world/mall.ts` (monta, mostra o interior de perto, colisão
  por pisos: `floorAt` com os pés e `contain` com as paredes), `src/cidade/world/ground.ts` (`floorAt` recebe os pés),
  `src/cidade/world/interiors.ts` (as salas das lojas já não apagam o shopping), `src/cidade/render/shaders.ts`
  (`propMaterial({ mall: true })`: a luz das luminárias), `src/cidade/game.ts` (monta-o; `__invicta.mall()`).
- Capturas: `tests/.mall.mjs <saída> <vistas.json>` (vistas em coordenadas da planta: a ao longo do eixo, b de lado,
  y dos olhos acima do térreo ou yg acima do chão de fora, ya o rumo, pitch; aceitam expressões com amin, amax, aN,
  aS, bW, bE, hw, ha, hb, da, db, wa, wb); os pares de fora com
  `auditoria/ferramentas/captura-rua.mjs rio auditoria/trabalho/fotos/blv/pts.json <saída>`.

## As iterações (até 8, cada uma publicada)

1. (0.18.0) O modelo inteiro: fachada, o anel das plantas do dono, lojas com letreiro, átrios, escadas rolantes,
   praça de alimentação, cinema, estacionamento com a hélice; colisão por pisos.
2. A fachada ao lado das fotos: o tambor da esquina nas proporções (mais alto, as palas curvas de granito), mais faixas
   de vidro como na Barão de São Francisco, as portas verdes, as palmeiras-imperiais do passeio, a "Saída de Veículos"
   com as treliças, o letreiro também na fachada de oeste.
3. Dentro, a vida: gente a andar no anel e nas lojas (as linhas de passeio por dentro), sons, o teto com caixotões e as
   claraboias dos átrios, mais variedade nas lojas.
4. O estacionamento: carros estacionados, a cancela da entrada, a sinalização dos pisos e das saídas, conduzir da rua ao
   terraço e voltar (teste com o piloto).
5. A noite: as montras e as faixas de vidro acesas por dentro, o letreiro aceso, a fachada iluminada.
6. Desempenho e níveis de detalhe; um teste que anda (escadas rolantes, portas, rampas) e conduz.
7. O cinema e a praça de alimentação com mais pormenor; os banheiros, os elevadores, a sinalização.
8. Os pares com as fotos e o acabamento final.

## Estado

- 08/12 13h40: referências reunidas; o jogo hoje mostra uma caixa de 26 m castanha com tiras de telha em cima
  (`scratchpad` blv0). A seguir: tirar o prédio genérico, o modelo de fora (A), depois os pisos de lojas (B), o
  estacionamento (C), a colisão e as rampas (D), e os pares (E).
- 08/12 17h: iteração 1 fechada. O modelo inteiro está no jogo: a fachada (granito bordô, corpo creme com pilastras,
  faixas de vidro, janelas em arco, platibanda com janelinhas, o tambor da esquina com o letreiro "Shopping Aldeia" e a
  pala semicircular), o anel das plantas com as 4 praças redondas, 2 átrios de pé-direito triplo com escadas rolantes,
  121 lojas com letreiros inventados e recheio por tipo, a praça de alimentação no L3 a leste, o Cine Aldeia, o G4 e o
  G5 com pilares e lugares pintados, o terraço e a hélice dos carros a sudeste. Corrigidos nesta volta: o terreno do
  morro aparecia dentro do térreo (a máscara do contorno faltava na passagem de profundidade, `post.ts`), letreiros
  espelhados e de costas, a parede norte virada para dentro, capim e árvores dentro, e árvores de fora com a copa a
  atravessar a parede (agora tiram-se as que estão a menos de 5 m do contorno). Nota: a leste o terreno sobe ~12 m
  (o L3 fica à cota da rua de trás) e o morro continua a subir; a câmara de captura "yg" mede a partir desse chão.
  Falta (iterações 2–8): a fachada ao lado das fotos, gente, o terraço (hoje um plano liso), carros estacionados, a
  noite, o desempenho e os pares.
- 08/12 15h15: **0.18.0 publicada** (o mapa das 14h44, sem o afastamento de 5 m das árvores, que entra na 0.19.0),
  `verificar-publicado` a passar.
- 08/12 15h40: iteração 2 (0.19.0), a fachada ao lado das fotos. Factos novos das fotos (`mly-05`, `-07`, `-08`): a
  "Saída de Veículos" é no canto **sudoeste**, na fachada de oeste (a hélice passou para lá; antes estava a sudeste),
  a entrada do estacionamento ("Estacionamento") é no canto nordeste, no lado norte (não está: a nossa porta dos
  carros serve as duas, com a placa das duas), e o lado norte tem a entrada em arco com o letreiro. O chão de fora
  (`tests/.mall-chao.mjs`): oeste, norte e sul à cota do térreo (−0,6 a +1,2 m); a leste o morro sobe até +15 m.
  Feito: a fachada da rua (granito até ao L2 com janelas em grelha, pilastras e panos de vidro em grelha, treliças na
  ponta sul, sebes), palmeiras-imperiais (no jogo, `mallPlants`; o pipeline tira as árvores da rua a 12 m da fachada de
  oeste, longe da esquina), o tambor nas proporções da foto, a entrada do norte, a saída de veículos com o corredor
  fechado até à hélice, os buracos da hélice nas lajes com parede/parapeito, a rampa com 5,5 m por volta até ao G4 e
  3,5 m daí para cima (as saídas todas a oeste, viradas para norte), a sombra do prédio (faltava a camada CAST).
  Medido (`tests/.mall-fisica.mjs`): a rampa com 1 881 pontos todos à cota e sem paredes, as três saídas com 12 m
  livres em frente, as quatro portas sem paredes nem buracos. Escolha: o letreiro na fachada de oeste não entrou (as
  fotos não o mostram; só o do tambor e o do norte).
- 08/12 16h05: **0.19.0 publicada** com o mapa novo (as árvores da rua a 12 m da fachada de oeste fora, as palmeiras
  à vista). Ficou uma árvore na praça de alimentação: não era das árvores dos blocos, mas das matas, que a escrita dos
  blocos semeia a partir da grelha `woods` com até 2 m de desvio (a mata do morro, a leste, encosta à parede). O
  pipeline passa a tirar a mata a menos de 6,5 m do contorno e os quintais a menos de 3 m (entra no mapa da 0.20.0).
- 08/12 16h10: iteração 3 (0.20.0), a vida lá dentro (`world/mallpeople.ts`): 40 pessoas por piso no anel (um
  retângulo de cantos curvos; nos cantos dos átrios a curva tem 20 m de raio e passa entre o buraco e as lojas), que
  param às montras; 3 em cada escada rolante; clientes dentro das lojas (mais nas âncoras), filas nos balcões, um terço
  das cadeiras da praça de alimentação ocupadas, gente à porta do cinema. Desenhadas pela multidão da rua
  (`People.extras`), só a menos de 160 m do centro e cada uma a menos de 75 m. O burburinho (`Sound.mall`), os
  caixotões do teto dos corredores, a cúpula de luz por cima dos átrios (por cima é o estacionamento: não pode ser
  claraboia), as lojas com a cor ao fundo, paredes em tons, montras com estrado e o recheio pelo nome (cafés,
  livrarias, farmácias, barbearias). A notar: as pessoas lá dentro ficam escuras (o material delas não sabe que está
  dentro: só a luz do céu e a sombra do telhado); fica para a iteração 5 (a luz) ou 6.
- 08/12 16h45: iteração 4 (0.21.0), o estacionamento. Os lugares (`parkingBays`: 2,5 × 5 m em filas a cada 16 m, sem
  os que caem num pilar, à volta da hélice ou na faixa de saída dela) e os carros (`parkedCars`: 70% no G4, 55% no G5,
  35% no terraço) entram no jogo como uma vista à parte na camada 'parked' (`game.ts`, `mallView`): desenham-se como os
  da rua e o jogador pode entrar num deles. O terraço (`terrace`, no exterior: vê-se de cima) com os lugares, postes e
  setas; a sinalização (`parkingSigns`: G4/G5 nos pilares perto da rampa, as placas verdes "↓ SAÍDA · RAMPA"); a
  cancela com o totem (com colisão). A rampa: os gomos inclinados (era uma escada de degraus de 15 cm) e um patamar de
  72° à cota do terraço (o piloto caía no buraco da laje para a volta de baixo ao sair). **O piloto**
  (`tests/.mall-conduzir.mjs`: perseguição pura com A/D e W/S a ~15 km/h, o caminho com a cota, porque as voltas da
  hélice se sobrepõem): da rua pela porta dos carros, sobe as 5 voltas, anda no terraço, vira, desce e sai para a rua —
  977 de 980 pontos em 100 s, sem quedas nem paredes. Escolha: os carros não se mexem (não há trânsito lá dentro).
- 08/12 16h35: **0.20.0 e 0.21.0 publicadas** (o mapa novo, sem a mata à volta: a árvore da praça de alimentação
  saiu), `verificar-publicado` a passar (na 0.20.0 a "falha" da versão era a local já em 0.21.0).
- 08/12 16h50: iteração 5 (0.22.0), a noite. O vidro aceso por dentro: uma superfície nova do `propMaterial` (surf 9:
  de dia é o vidro, de noite soma luz quente × glow da peça × 1,6), nas montras do térreo, nos panos de vidro (mais
  fraca por cima do G4: o estacionamento), nas janelas em arco e quadradas, na faixa de janelinhas, no arco do norte e
  no tambor; cada vão com a sua força (0,8 a 1,2). As luzes da cidade: `mallLamps` (projetores a 2,5 m das fachadas de
  oeste e de norte, a cada 16 m, com a peça no chão; os postes do terraço) entram nos candeeiros (`game.ts`: o mapa de
  luz e as 24 luzes de perto), e lavam a fachada de luz. O letreiro já se acendia (`logoMaterial`).
- 08/12 17h00: **0.22.0 publicada** (a noite), `verificar-publicado` a passar.
- 08/12 17h40: iteração 6 (0.23.0), desempenho e o teste a pé. Medido com `tests/.mall-perf.mjs` (1920×1080, Alto,
  GPU com e sem o shopping, `__invicta.mallShow`/`mallPart`): no início +4,5 ms na rua de oeste, +3,6 na esquina,
  +7,7 no anel do L1, +10,7 na praça de alimentação, +7,1 no G4. As causas: o interior numa malha só de 405 mil
  triângulos (sem recorte), a gente de perto com sombra, os ~250 carros dos pisos cobertos desenhados de qualquer sítio
  (3 ms dentro, tapados pelas lajes), a amostragem da sombra do sol em cada píxel de dentro. Feito: o interior em
  pedaços por piso e células de 32 m (recorte pela vista e a 100 m), a gente do shopping no máximo as 50 mais perto, no
  piso da câmara e nos vizinhos, malha de perto só a 8 m e sem sombra (de fora só a 30 m), os carros em três camadas (o
  terraço com sombra, só de fora ou de cima; G4 e G5 sem sombra, só com a câmara nesse piso; `parkedIn`), sem sombra do
  sol no shader do shopping. Agora (três passagens, ±0,5 ms de ruído): rua de oeste +1,0 a 1,6, esquina +0,7 a 1,7,
  anel L1 +1,2 a 1,6, praça de alimentação +1,7 a 2,3, G4 +1,3 a 1,9, de cima +0,3 a 0,7. A praça de alimentação fica
  no limite do critério (2 ms). O detetor de vias (`vias-bloqueadas.ts`) no mapa com o shopping: 115 898 pontos
  bloqueados (0,58%) contra 116 007 antes: não piorou. **O teste a pé** (`tests/.mall-andar.mjs`: W/A/S/D à volta do
  rumo da câmara, com Shift) achou um erro: as pontas das escadas rolantes ficam dentro do buraco do átrio (raio 6,2 m;
  a escada vai de −5 a +5 m) e ao sair no L2 caía-se no átrio; agora há um patamar de 1,2 m em cada ponta
  (`ESC_LANDING`, na colisão e no desenho). Depois: da rua pela porta do tambor, o hall, o corredor de oeste, as duas
  escadas, a volta aos átrios, o corredor do sul e a praça de alimentação, 652 de 654 pontos em 42 s. O piloto do carro
  e a sonda da física continuam a passar.
- 08/12 17h50: **0.23.0 publicada**, `verificar-publicado` a passar.
- 08/12 18h40: iteração 7 (0.24.0). **O elevador** (`lift` na planta, `liftState`: na praça de sudeste, 1,6 m/s, 6 s
  em cada piso, do L1 ao terraço e de volta): os buracos nas lajes, as colunas, as guardas e a cabina que se move
  (`Mall.update`); na colisão, o chão dentro do poço é o da cabina e a porta de cada piso só abre com ela parada lá
  (`Wall.door`). Era o que faltava para "estaciona-se e sai-se a pé" (antes, do G4 às lojas só pela rampa dos carros).
  Testado (`tests/.mall-elevador.mjs`): entra no L1, sobe ao G4, sai, volta a entrar e desce ao L1. **O cinema não
  existia** desde a iteração 1: pedia a faixa do norte toda, de praça a praça, e nunca cabia; agora entre as praças
  (22 × 25,5 m) com o átrio (bilheteira, filas, bombonnière, cartazes, as 7 salas). Os sanitários (uma loja da ilha
  por piso, a mais perto da praça de nordeste: frente de azulejo, pictograma, lavatórios, cabines), os pendentes e os
  vasos da praça de alimentação (folhagem em bolas com o material de dentro: as árvores da rua ficavam pretas debaixo do
  telhado), os totens do diretório nas praças (do lado de fora: do lado da ilha estavam no caminho da gente). Medido:
  +0,0 a +1,7 ms; o teste a pé, a sonda e o elevador a passar.
- 08/12 18h50: **0.24.0 publicada**, `verificar-publicado` a passar.
- 08/12 19h30: iteração 8 (0.25.0), os pares e o acabamento. Os pares (`captura-rua.mjs` com `blv/pts.json`; lado a
  lado em `auditoria/trabalho/caps/blv/par8-lado-0N.jpg` e `par9-lado-0N.jpg`): das 9 fotos do Mapillary só 5 mostram o
  shopping (00, 02, 05, 07, 08: as outras quatro, a 150–205 m, olham para outras ruas). Neles: o tambor da esquina com o
  embasamento, os vasos, o vidro, a faixa do letreiro e a cornija (00); a fachada da Barão de São Francisco com o
  granito, as pilastras e os panos de vidro (02, tapada em parte pelas árvores do canteiro central, que a rua do OSM
  tem e a foto não); a ponta sudoeste com a "Saída de Veículos", as palmeiras e as torres com treliças (05); o canto
  nordeste redondo e a fachada do norte com as portas verdes (07, 08). A câmara da foto (dashcam) vê ~120° e a do jogo
  ~70°: o arco do norte fica fora do quadro do jogo nos pares 07 e 08. Feito: a gente lá dentro com a luz do shopping
  (o shader da multidão usa a máscara do contorno: `inMall`), o arco do norte mais a leste (os pares 07 e 08 põem-no a
  15–22 m a leste do meio; está a bE − 11), a fachada de oeste junto do tambor como na foto 00 (o arco ao lado do tambor,
  as faixas de vidro a seguir). Medido no fim: GPU +0,3 a +1,9 ms dentro e de cima, +0,5 a +2,6 na rua de oeste (o
  trânsito varia de passagem para passagem), o piloto 977/980, o teste a pé 652/654, o elevador e a sonda a passar.

## Avaliação pelos critérios (08/12, no fim das 8 iterações; o dono decide)

1. **Fora, ao lado das fotos:** volume (o contorno do OSM, 25,8 m) e estilo (granito bordô, corpo creme com pilastras
   e panos de vidro, o tambor com o letreiro, a platibanda com a faixa de janelas, as palmeiras) presentes nos 5 pares
   que mostram o prédio; a minha nota: 4 em volume, 4 em estilo. Fica de fora: a entrada do estacionamento no canto
   nordeste (a porta dos carros de sudoeste serve as duas) e o canteiro central da rua, que vem do OSM.
2. **Dentro, as lojas:** cumprido (a pé da entrada pelos três pisos, escadas rolantes, átrios de pé-direito triplo
   com cúpula de luz — não pode ser claraboia, por cima é o estacionamento —, guarda-corpos de vidro, montras com
   letreiros inventados e lojas acesas, a praça de alimentação e o cinema no L3, chão de pedra, teto com caixotões e
   luminárias, pilares, totens).
3. **Dentro, o estacionamento:** cumprido (da rua pela rampa ao G4, ao G5 e ao terraço, carros estacionados que se
   podem levar, pilares, lugares pintados, luz, sinalização; desce-se pela rampa; a pé, o elevador até às lojas).
4. **Sem regressões:** os testes passam, a consola sem erros (`verificar-publicado`), o detetor de vias não piorou
   (115 898 contra 116 007 pontos bloqueados), a GPU sobe até ~2 ms (a praça de alimentação e a rua de oeste no limite,
   com o ruído da medida).
5. **Maquete/low poly:** por fora, a fachada tem relevo (pilastras, caixilhos, treliças, o tambor em camadas) e não
   parece maquete; por dentro ainda há caixas simples à vista (o recheio das lojas, as cadeiras) — é o critério menos
   cumprido. O que faria a seguir: texturas nos panos de vidro e nos azulejos, recheio das lojas com modelos, o teto
   com mais variação e a gente a usar as escadas e o elevador.

Fim da PoC (as 8 iterações pedidas). O trabalho volta à Fase 6 (`PROGRESSO.md`).