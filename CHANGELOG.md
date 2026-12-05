# Histórico de versões do site

Este é o histórico do **site** (página inicial, base comum dos jogos, publicação). Cada jogo tem a sua própria
versão, registrada em `games.config.js`, e o próprio histórico em `src/games/<slug>/CHANGELOG.md`.
Até a 2.6.0, o site e o Continente Nevado tinham uma versão só: as entradas abaixo dela são dos dois.

Formato [versionamento semântico](https://semver.org/lang/pt-BR/) `MAIOR.MENOR.CORREÇÃO`:

- **MAIOR** (2.0.0): mudança que quebra algo para quem já joga (ex.: save que não dá para migrar).
- **MENOR** (1.2.0): novidade ou mudança de jogabilidade/balanceamento.
- **CORREÇÃO** (1.1.1): conserto sem mudar como o jogo funciona.

Cada versão publicada tem uma tag no git: `vX.Y.Z` para o site e `<slug>-vX.Y.Z` para cada jogo.
Como publicar uma versão nova: veja o README.

## [2.27.0] — 2026-12-05

### Novo
- **A Invicta** (0.1.0): o Porto em 3D, rua a rua, feito a partir do OpenStreetMap e do relevo do Copernicus,
  para explorar a pé ou de carro, de dia ou de noite. É o primeiro jogo da nova categoria **Mundo aberto**, e o
  primeiro jogo do site escrito em TypeScript (`npm run typecheck`).
- O gerador dos mapas d'A Invicta (`pipeline/porto/`, `npm run mapa:piloto`).
- Traduções: um jogo pode dar textos próprios do português do Brasil (A Invicta é escrita em português de
  Portugal).

## [2.26.0] — 2026-12-05

### Mudado
- **Ruína Arcana** (0.5.0): voxel de 0,1 m (Extremo, o novo padrão no computador) e de 0,125 m (Ultra), com o
  mundo desenhado em níveis de detalhe: perto, o voxel fino; longe, voxels maiores.
- Base de voxels: a checagem do que fica solto e cai ficou bem mais rápida nas copas de árvore (vale para
  todos os jogos de voxel).

## [2.25.0] — 2026-12-04

### Mudado
- **Ruína Arcana** (0.4.0): 26 magias novas (agora são 60), primeira pessoa com o braço e a varinha na tela,
  muralhas que fecham de verdade (torres encostadas e portões com arco) e o aríete que não trava mais em galho.

### Corrigido
- **Implosão** (0.1.2): na 2.24.0 os cortes paravam de derrubar o prédio (a conta nova do tamanho do voxel
  estragava o corte sem limite). Voltou ao normal.
- Teste do navegador: a história da Ruína agora tem 23 missões.

## [2.24.0] — 2026-12-04

### Mudado
- **Ruína Arcana** (0.3.0): voxel de 0,25 m no computador (0,5 m no celular e no multijogador), construções
  novas e detalhadas com oficinas que funcionam, missões de reconstruir vilas com os moradores voltando e três
  capítulos novos na história (de 13 para 23 missões). Detalhes no histórico do jogo.
- Motor de voxels: o tamanho do voxel agora é configurável por mundo (`setVoxelSize`), com terreno, destruição,
  fogo, água, física e efeitos escalando junto. Os outros jogos continuam em 0,5 m, sem mudança.

## [2.23.0] — 2026-12-04

### Mudado
- **Rali de Terra** (0.2.0): física de verdade nos pisos soltos (derrapagem controlada no acelerador, roda que
  patina, lama que afunda e guarda os sulcos), batidas entre os carros, visual novo (texturas do chão, estrada,
  serras, árvores, público, carros com pintura de rali e sujeira, poeira, lama, água e marcas de pneu) e
  trilha sonora própria para o menu e a corrida.

## [2.22.1] — 2026-12-04

### Corrigido
- Bota-Abaixo (0.1.1): no celular, com a loja aberta, o botão de voltar do mapa ficava embaixo dela.

## [2.22.0] — 2026-12-04

Um jogo novo.

### Novo
- **Bota-Abaixo** (0.1.0), em `/bota-abaixo/`: incremental de demolição em 3D. Comece com uma marreta na sua rua
  e ponha abaixo todas as construções do planeta: a britadeira, a bola de demolição, a garra, a dinamite, a
  implosão e o raio orbital na obra; equipes que demolem sozinhas, mesmo com o jogo fechado; dez etapas do
  bairro até a Antártida e um mapa-múndi que vai ficando cinza. Está na categoria **Incrementais**.

### Mudado
- Base de voxels: o peso (o que fica sem apoio cai) e o desabamento (a dobradiça, o esmagamento em entulho e o
  entulho que escorre) saíram do Implosão e viraram peças comuns, umas dez vezes mais rápidas. O Implosão usa as
  mesmas peças e continua igual para quem joga (Implosão 0.1.1).
- Base de voxels: materiais novos (tintas, asfalto, calçada, vidro espelhado, aço e entulho de tijolo).

### Corrigido
- Implosão: as opções de qualidade nas configurações ficavam em português nos outros idiomas.

## [2.21.0] — 2026-12-04

Um jogo novo.

### Novo
- **Rali de Terra** (0.1.0), em `/rali-de-terra/`: rali em 3D em estradas de terra geradas por semente — lama
  que segura, cascalho que escorrega, riachos e lombadas que viram salto. Carros com suspensão de verdade e
  freio de mão, campeonato de seis etapas, contra o relógio com o fantasma do recorde, corrida rápida e
  multijogador para até 6 pilotos. Está na categoria nova **Corrida**.

## [2.20.0] — 2026-12-04

Um jogo novo.

### Novo
- **Implosão** (0.1.0), em `/implosao/`: quebra-cabeça de demolição em 3D. Com poucas cargas e o atraso certo
  de cada uma, derrube o prédio de blocos dentro da área marcada sem arranhar os vizinhos — o que perde o
  apoio cai, tomba e vira entulho. Dez fases com estrelas e um modo livre. Está na categoria nova
  **Quebra-cabeça**.

### Corrigido
- Base de voxels: o empurrão inicial de um pedaço que cai era ignorado quando o giro era só em volta de um eixo
  (afetava a direção em que uma coisa tombava).

## [2.19.0] — 2026-12-04

Um jogo novo.

### Novo
- **Bordada** (0.1.0), em `/bordada/`: batalhas navais em 3D com navios feitos de blocos. As balas abrem rombos
  de verdade — o porão alaga, o navio aderna e vai a pique —, mastros caem, a metralha derruba a tripulação e o
  paiol explode. Vento, quatro munições, abordagem, uma campanha de corsário com estaleiro, batalha rápida e
  multijogador em dois times. Está na categoria **Ação**.

### Mudou
- Base de voxels: materiais de navio (casco pintado de azul, vela negra) e o desenho das balas de canhão.

## [2.18.0] — 2026-12-03

Um jogo novo.

### Novo
- **Fortim** (0.1.0), em `/fortim/`: construção e defesa em 3D num mundo de blocos. De dia, junte madeira,
  pedra e ferro e levante o forte em volta do Coração; à noite, os Ocos saem das fendas para apagá-lo. O que
  fica sem apoio desaba. Campanha de 10 noites, sem fim, livre e cooperativo para até 4. Está na categoria nova
  **Construção e defesa**.

### Mudou
- O motor de voxels da Ruína Arcana virou base comum em `src/shared/voxel/` (mundo, gerador, destruição, fogo,
  água, física, malhas, céu, efeitos), usada pela Ruína e pelo Fortim. Ganhou materiais novos (minério, placa de
  ferro, portão, lanterna, pólvora, madeira de navio), o céu que passa do dia para a noite, workers de malha
  compartilhados e a fotografia do que mudou no mundo (para salvar e para entrar numa partida em andamento).
  Na Ruína, o ferro ganhou o desenho de chapa com rebites.

## [2.17.0] — 2026-12-03

### Mudou
- **Brigada Sombra 0.2.0**: os gráficos foram refeitos — cenários com textura e acabamento por material,
  fundo em várias camadas com movimento, luz e sombra (lâmpadas, cristais, ácido, tiros e explosões acendem o
  lugar), chuva, brasas, esporos e poeira, soldados e Xarn com volume e rastro luminoso nos tiros (veja o
  CHANGELOG do jogo).

## [2.16.0] — 2026-12-03

### Novo
- **Ruína Arcana 0.2.0**: cercos com exército sob o seu comando (catapultas e aríete), defesa de castelo com
  integridade e a magia Reconstruir, batalha de exércitos contra bots, multijogador cooperativo nas missões e o
  guarda-roupa com armaduras leves, médias e pesadas peça por peça (veja o CHANGELOG do jogo).

## [2.15.0] — 2026-12-03

Um jogo novo.

### Novo
- **Ruína Arcana** (0.1.0), em `/ruina-arcana/`: bruxaria medieval em 3D num mundo de voxels quase todo
  destrutível — fogo que se espalha, lâminas que cortam árvores e paredes, água que escorre e o que perde o
  apoio desaba. 33 magias em cinco escolas (de Novato a Mestre, com nível por escola), história em 4 capítulos
  e 12 missões, arenas contra bots (todos contra todos, times e duelo), campo livre com todas as magias e
  multijogador em sala com código. Está na categoria **Ação**, que ganhou um texto mais geral.

### Mudou
- `three` também é usado como módulo ES (import de `three`) pela Ruína Arcana, sem o objeto global; os outros
  jogos 3D continuam como estavam.

## [2.14.0] — 2026-12-03

Um jogo novo.

### Novo
- **Brigada Sombra** (0.1.0), em `/brigada-sombra/`: tiroteio de plataforma em 2D com a mira no mouse. Cinco
  classes com três kits cada, 50 níveis de especialização por classe que liberam armas melhores, a campanha
  contra os Xarn (4 capítulos, 12 missões e três chefes), partidas contra bots em quatro arenas e multijogador
  em sala com código. Categoria nova na página inicial: **Ação**.

### Mudou
- As salas do multijogador (PeerJS, STUN e o TURN da Metered) saíram do Continente Nevado para
  `src/shared/net/rooms.js`, comuns ao Continente e à Brigada Sombra (cada jogo com o seu prefixo de sala). Para
  quem joga o Continente, nada muda; a chave da Metered, quando chegar, vale para os dois.

## [2.13.0] — 2026-12-02

Um jogo novo e novidades no Lasca a Lasca e no Continente Nevado.

### Novo
- **Fratura** (0.1.0), em `/fratura/`: mineração manual em 3D, em primeira pessoa, numa lua de poeira. Segure a
  carga do laser na faixa certa até a rocha rachar, puxe os fragmentos com o feixe trator, refine pela pureza
  no posto e fabrique o equipamento na bancada. Categoria nova na página inicial: **Exploração**.
- **Lasca a Lasca 0.3.0**: ajudantes que cortam e levam a madeira sozinhos, reflorestamento com Sementes
  douradas, árvores douradas, conquistas, metas com prêmio, configurações e estatísticas (veja o CHANGELOG do
  jogo).
- **Continente Nevado 2.8.0**: o dirigível passa a ser o último, o maior e o mais forte veículo; a caixa
  vermelha de erro não aparece mais na tela (os erros vão só para o Sentry).
- O som comum dos jogos aceita volume (usado nas configurações do Lasca e do Fratura).

### Testes
- `tests/fratura.mjs` (rochas, laser, fragmentos, refino, bancada, save) entra no `npm run test:unit`; o teste
  de fumaça abre o Fratura, racha a primeira rocha (teclado e toque), confere o aviso sem WebGL e os idiomas.
- Lasca: testes dos ajudantes, do reflorestamento, das conquistas e metas; o simulador conta tudo isso.

## [2.12.0] — 2026-12-02

Vandull vira Xarn.

### Mudou
- A facção alienígena dos jogos de nave agora se chama **Xarn** (o nome antigo lembrava demais uma facção de
  outro jogo). **Invasão Vandull** virou **Invasão Xarn** (0.4.0), em `/invasao-xarn/`; o endereço antigo leva
  ao novo e os recordes vêm junto. Patrulha do Cânion e Cinturão Perdido 0.3.1 com o nome novo.
- Continente Nevado 2.7.1: multijogador entre redes diferentes (veja o CHANGELOG do jogo).
- Imagens de compartilhamento e miniaturas dos jogos de nave refeitas com o nome novo.

## [2.11.0] — 2026-12-02

Monitoramento de erros e desempenho.

### Novo
- **Sentry** no site publicado: erros (com a pilha, os últimos passos e a gravação da sessão quando há erro),
  logs e medidas de desempenho de cada jogo (tempo até o primeiro quadro, tempo de quadro, FPS, travadas,
  tempo para montar o mapa de um nível), marcados com o jogo, a versão, o idioma, o aparelho e a placa de
  vídeo. Sem cookies e sem IP. Nada é enviado no desenvolvimento nem nos testes. Detalhes no README.
- O deploy envia os mapas do código para o Sentry quando o repositório tem o secret `SENTRY_AUTH_TOKEN`.
- O rodapé da página inicial diz o que é enviado (relatórios anônimos de erros e desempenho, sem cookies).

### Testes
- O teste de fumaça espera o botão "Jogar nível 2" aparecer (o texto vem do jogo, que agora carrega depois
  de a página já estar traduzida).

## [2.10.0] — 2026-12-01

Os jogos em vários idiomas.

### Novo
- **Idiomas**: o site e os cinco jogos falam o idioma do navegador: português do Brasil, português de Portugal, inglês, espanhol, francês e italiano.
  Navegador em outro idioma → inglês. Um seletor no topo da página inicial, na tela de início de cada jogo e nas
  Configurações do Continente Nevado troca o idioma (a escolha fica guardada; `?lang=en` no endereço também serve).
- Base comum de tradução (`src/shared/i18n.js`): o texto em português é a chave, cada página registra os seus
  dicionários e o HTML é traduzido assim que a página abre. Dinheiro em R$ (Brasil), $ (inglês e espanhol) ou €.
- Versões dos jogos: Continente Nevado 2.7.0 (também com as animações de coletar a neve e, no modo Níveis, a
  neve crescendo para baixo), Lasca a Lasca 0.2.0 (também com o entalhe nas árvores sendo cortadas), Patrulha do
  Cânion, Cinturão Perdido e Invasão Vandull 0.3.0.
- Testes: `tests/i18n.mjs` confere que todo texto tem as quatro traduções, com os mesmos `{nomes}` e a mesma
  marcação do original, e que cada página tem os textos que usa; o teste de fumaça abre cada página em inglês,
  espanhol, francês e italiano e falha se sobrar texto sem tradução.

### Corrigido
- Números menores que 0,01 apareciam como 0 (`src/shared/format.js`).

## [2.9.0] — 2026-12-01

Categorias de jogos e um jogo novo.

### Novo
- **Lasca a Lasca** (0.1.0): incremental em 3D, em primeira pessoa, de uma fábrica de palitos de dente. Detalhes
  no CHANGELOG do jogo.
- **Categorias na página inicial**: os jogos aparecem agrupados (Incrementais, Naves de fliperama), com botões de
  filtro que mostram só a categoria escolhida e guardam a escolha no endereço (ex.: `/#naves`).
- **Jogos parecidos**: a tela de cada jogo sugere os outros da mesma categoria.
- **Base 3D comum** (`src/shared/three/`): THREE global, materiais e formas, visual de desenho (toon e contornos)
  e árvores de ilustração saíram do Continente Nevado para serem usados pelos dois jogos 3D. O Continente segue
  igual (os arquivos antigos reexportam a base). Também passaram para `src/shared/` a formatação de números, o
  ruído e os ajudantes de DOM.
- Testes do Lasca a Lasca (`tests/lasca.mjs`, com a curva de progressão do simulador) e o jogo e o filtro no
  teste de fumaça.

## [2.8.0] — 2026-12-01

Power-ups nos jogos de nave.

### Novo
- **Base de arcade: cápsulas de bônus** (`src/shared/arcade/powerups.js`), usadas pelos três jogos de nave:
  armas por tempo (tiro duplo, tiro triplo, canhão e torpedos que perseguem e explodem em área), tiro rápido,
  escudo e vida extra. O kit da partida resolve sozinho o tiro de cada arma, a explosão dos torpedos e a coleta.
- Patrulha do Cânion, Cinturão Perdido e Invasão Vandull passam para a **0.2.0** (detalhes no CHANGELOG de
  cada jogo). No Patrulha do Cânion, os tanques de combustível não quebram mais com tiro.

## [2.7.0] — 2026-12-01

Três jogos novos de arcade e uma versão para cada jogo.

### Novo
- **Patrulha do Cânion** (0.1.0), no estilo River Raid; **Cinturão Perdido** (0.1.0), no estilo Asteroids; e
  **Invasão Vandull** (0.1.0), no estilo dos invasores do espaço. Os três usam os mesmos 4 caças (Gládio, Vespa,
  Flecha e Sabre, inspirados em caças famosos de Star Citizen, com desenhos próprios) contra os Vandull e os
  Piratas. Detalhes no CHANGELOG de cada jogo.
- **Base comum dos jogos de arcade** (`src/shared/arcade/`): laço com passo fixo, tela nítida em qualquer
  aparelho, teclado + controle + botões de toque, sons sintetizados, recordes, menu com escolha do caça,
  placar, pausa e fim de jogo. Cada jogo só escreve as próprias regras.
- Testes de unidade dos jogos de arcade (`tests/arcade.mjs`, com partidas inteiras simuladas) e os três jogos
  no teste de fumaça (desktop e celular).

### Mudou
- **Cada jogo tem a sua versão** (`games.config.js`), mostrada no cartão da inicial e na tela do jogo, com o
  próprio CHANGELOG. O Continente Nevado continua na 2.6.0; o `package.json` passa a ser só a versão do site.

## [2.6.0] — 2026-12-01

Ajudantes de verdade e um visual de desenho animado mais caprichado (técnicas clássicas de cel shading, sem
usar arte de ninguém). Junta o que seria a 2.5.1.

### Mudou: ajudantes
- **Os ajudantes trabalham de verdade:** cada um que você compra sai da fábrica e anda pelo terreno, escolhe
  um lugar com neve, **cava de verdade** (abre buracos e valas como os seus) até encher a bolsa, volta e
  descarrega no funil. Dá para ver cada um: o vizinho leva um saco nas costas, o robô uma caçamba, o drone a
  neve na barriga e os veículos a caçamba cheia, que basculam ao chegar.
- **Limite por tipo:** até 5 de cada (vizinhos, robôs, tratores, drones, dragas e comboio). As estruturas da
  base (estação orbital, engenho e sol artificial) são uma de cada e continuam sugando o continente inteiro.
- **Velocidade** é a única melhoria deles, por tipo (vale para todos do tipo): +20% por nível para andar,
  cavar e descarregar, até a velocidade máxima no nível 5 (≈ 2,5×). Saem os marcos de ×2 a cada 25 unidades.
- A loja mostra quanto cada ajudante leva por viagem e quanto rende; o ganho com o jogo fechado continua.
- No multijogador, o anfitrião comanda os ajudantes da sala; todos veem os ajudantes e os buracos que eles cavam.
- **Saves antigos:** quem tinha mais que o limite fica com o limite e recebe de volta, em dinheiro, o que pagou
  pelos que sobraram (aviso na tela inicial). Save no formato 7.

### Mudou: visual
- **Luz em faixas:** todos os objetos, veículos, bonecos e o gelo recebem a luz do sol em três faixas suaves
  (sombra, meio-tom e luz), como pintura de desenho animado, em vez de um degradê liso.
- **Luz de recorte:** uma borda clara nos contornos do lado iluminado, que destaca as formas.
- **Contornos:** traço azul-escuro de largura constante em árvores, pedras, gelo, cenário dos níveis,
  bonecos, veículos, prédios e nas mãos em primeira pessoa; some com a distância. Gráfico Baixo desliga.
- **Pinheiros de ilustração:** camadas em saia com pontas caídas e neve escorrendo em pingentes, no lugar dos
  cones empilhados com discos brancos. A árvore de Natal da base ganhou enfeites nas pontas das camadas.
- **Cordilheiras no horizonte:** serras nevadas ao fundo, com sombra nas encostas e perspectiva azulada.
- **Neve com textura:** manchas suaves e marcas de vento perto do jogador, em vez de um branco liso.
- **Neve restante** (do continente ou do nível) no mesmo formato dos outros valores (ex.: 1.73AA m³).
- **Todas as fases refeitas no estilo novo:**
  - **Neve fofa:** neve em almofadas de cantos redondos nos telhados, com pingentes de gelo nos beirais (casas,
    sobrados, igreja, cabanas, celeiro), e também em muros, bancos, carros, ônibus, contêineres, barcos, píeres e
    na estação de pesquisa.
  - **Carros e ônibus novos:** carroceria arredondada, cabine de vidro com colunas, rodas grandes com calota,
    faróis redondos e para-choques. O ônibus escolar ganhou bico do motor, faixa de janelas e placa de pare.
  - **Árvores de copa** em tufos, cada tufo com o seu chapéu de neve. Frutas em montinhos nas barracas da feira.
  - **Arquibancadas** cobertas de verdade, com fundo fechado, colunas na frente e telhado azul nevado.
  - **Torres de gelo** da Geleira em lascas lapidadas e inclinadas, de vários tons, num monte de neve.
  - **Paredões da Geleira** com o pé recortado e o topo arredondado, em vez de um platô de bordas retas.
- **Nuvens:** uma nuvem quase em cima da cabeça some, em vez de cobrir o alto da tela como um lençol.

### Corrigido
- No Vale gelado, no Lago congelado e na Planície branca, o relevo crescia sem limite fora do mapa e criava
  paredes gigantes com bordas retas no céu.
- No Campo de futebol, a rede das traves estava invertida (para dentro do campo): agora desce do travessão para
  trás do gol, branca e sem contorno.
- Chão com pouca neve (grama, gelo do lago e da geleira) estourava em branco puro no sol forte; agora a luz forte
  é contida em todo o chão e a cor aparece.

### Desempenho
- **Pinheiros com detalhe por distância:** o modelo detalhado (com contorno e sombra) só perto; mais longe, um
  modelo simples da mesma silhueta, e sem contorno onde ele já some. O Vale gelado, o Lago e o Infinito voltam
  a rodar quase como na 2.5.0 apesar dos contornos.
- Os modelos não levam mais triângulos invisíveis (de área zero) que só custavam processamento.
- Com a tela inicial aberta, o jogo para de desenhar a cena escondida atrás dela: a máquina fica livre e, no
  multijogador, entrar numa sala ficou quase instantâneo (às vezes a sala "não respondia" em máquinas fracas).

## [2.5.0] — 2026-12-01

Gelo, neve que desaba, lugares com nome e um visual novo.

### Novo
- **Gelo que quebra em pedaços:** formações de gelo (blocos, pilares e seracs) presas na neve, no Infinito e em
  todos os mapas. Mire nelas e segure para **bater**: a cada golpe aparecem rachaduras, e o pedaço solta.
  - **Golpe tático:** quebrar um pedaço da base derruba a coluna inteira de cima. Cada formação tem pontos
    fracos (com rachadura à mostra) que racham 3× mais rápido.
  - Os pedaços caem, quicam e são coletados ao passar perto (ou encostando o veículo). O gelo entregue na
    fábrica **vale o dobro** da neve. Veículos trituram o gelo direto para a caçamba.
  - Tirar a neve de baixo de uma formação faz ela **despencar e se espatifar**.
  - Algumas formações guardam um **achado congelado** no miolo (brilho dourado por dentro): peixe, trenó
    antigo, pinguim, moeda de ouro, mamute bebê…
- **Neve que desaba:** cavar a base de uma parede de neve (por baixo) faz a parte de cima **desabar** dentro do
  buraco, com blocos caindo, estrondo e tremor. A neve que caiu fica solta e sai **2× mais rápido**: derrubar
  paredes rende mais que raspar por cima.
- **Camadas da neve:** Neve fresca, Neve compactada, Neve antiga, Firn, Gelo azul e Gelo milenar. Cada uma tem
  cor própria nas paredes do buraco (com faixas, como um cânion), e chegar numa camada nova é um marco com
  letreiro e prêmio.
- **Regiões com nome no Infinito** ("Vale do Urso Branco", "Colinas de Cristal"…): descobrir uma região nova dá
  letreiro e prêmio. O painel mostra a região e a camada.
- **Áreas de cada mapa** (Quadra, Parquinho, Chafariz, Cais…): o painel mostra a área e quanto dela está limpo;
  limpar uma área inteira dá letreiro e prêmio.

### Mudou
- **Visual novo, inspirado nos jogos do mana.gs** (feito do zero, sem usar arte deles): céu azul mais saturado,
  nuvens fofas de desenho com a base lilás, neve com sombras lilás-azuladas que mostram o relevo, pedras
  marrons com chapéu grosso de neve, cores mais vivas.
- Os bonecos (frota e outros jogadores) ficaram fofos: cabeça grande, olhos de desenho, bochechas, gorro com
  pompom e cachecol. O motorista também ganhou olhos de desenho.

### Corrigido
- Os bonecos da frota e os outros jogadores do multijogador andavam de costas.

## [2.4.0] — 2026-12-01

### Novo
- **Multijogador** (terceiro modo na tela inicial): até 4 jogadores limpam juntos a Geleira eterna, com tudo
  liberado na loja. Quem cria a sala recebe um **código de 4 dígitos**; os amigos entram com ele.
  - Caixa, funil, fábrica, frota, postos e decorações são da sala; ferramenta, trenó, botas e veículos são de
    cada jogador, pagos com o caixa da sala.
  - Cada um anda, dirige e cava no próprio navegador, sem atraso; as escavações chegam aos outros na mesma
    ordem, e todos veem os outros jogadores (casaco na cor de cada um, nome em cima) e os veículos deles.
  - Quem cria a sala é o anfitrião: o jogo dele guarda a sala (e o equipamento de quem já entrou) e a sala
    fecha quando ele sai (os outros são avisados). A conexão é direta entre os navegadores (WebRTC); o
    servidor público do PeerJS só apresenta os jogadores pelo código.
  - Duração medida no simulador: ~50 min com 4 jogadores, ~57 min com 2, ~80 min sozinho.

### Corrigido
- Save dos níveis fundos: a neve meio escavada em colunas de mais de 5 m perdia até meio metro de precisão
  ao carregar; agora fica com 5 cm.

## [2.3.1] — 2026-11-30

### Corrigido
- **Celular deitado (paisagem):** painéis, botões, minimapa, barra do nível, loja, pausa, configurações e menu
  compactos para caber em ~400 px de altura; o joystick não fica mais em cima das informações, a barra do nível
  não cobre a pausa e o som, e o botão Escavar não cobre o minimapa.
- **Celular em pé:** o botão **Vender** não recebia o toque (o bloco invisível da direita ficava por cima);
  agora os blocos do painel deixam o toque passar e um teste confere que nenhum botão fica coberto.
- **Celular em pé:** botões do topo em duas linhas (não cobrem o dinheiro), barra do nível acima do aviso e dos
  controles, linha do funil sem apertar.
- **Menu principal:** Jogar e Configurações ficam sempre à vista no rodapé do menu; no toque, a lista de teclas
  some.

## [2.3.0] — 2026-11-30

Modo Níveis refeito: cada nível é um lugar.

### Mudou
- **Um mapa por nível**, em vez de um pedaço do continente do Infinito: Quintal (casa, cerca, balanço,
  casinha de cachorro), Pátio da escola (prédio, quadra pintada, tabelas, muro), Rua do mercado (lojas,
  barracas, carros, mercado municipal), Praça da vila (chafariz, coreto, igreja, casario), Campo de futebol
  (gramado com as linhas, traves, arquibancadas, refletores), Estacionamento do porto (vagas, carros,
  contêineres, guindastes, mar congelado com barcos e farol), Vale gelado (montanhas com pinheiros, rio
  congelado, cabanas, pontes), Lago congelado (gelo, cabanas de pesca, píeres), Planície branca (turbinas
  eólicas girando, linha de transmissão, celeiros) e Geleira eterna (torres de gelo, paredões, estação de
  pesquisa). O que fica no campo nasce enterrado e aparece conforme a neve é limpa.
- **Fábrica pequena na borda do mapa**, de frente para a neve, e o jogador começa na porta dela. A base do
  Infinito (hangar, árvore de Natal, estátuas) não aparece nos níveis; a frota sai da fábrica.
- Nos níveis fundos a neve começa em rampa (dá para subir e ver o mapa); o barranco da borda ficou baixo.
- **Loja do modo Níveis:** o que o nível ainda não libera não aparece mais.
- **Menu principal** é uma tela própria (fundo de inverno com flocos), não uma janela por cima do jogo.
- **Gelo de verdade:** as manchas brancas do chão do Infinito, que pareciam neve, viraram lagos congelados com
  veios, riscos de reflexo e brilho; o mesmo gelo está no lago, no rio, no mar do porto e na geleira.

## [2.2.0] — 2026-11-30

### Novo
- **Configurações** (na pausa e na tela inicial): volume geral, de efeitos e de música, sem som, e gráficos
  Baixo / Médio / Alto (resolução, sombras e brilho), aplicados na hora e guardados no navegador.
- **Música:** uma trilha ambiente de inverno, gerada no próprio navegador (acordes lentos e sininhos).

### Corrigido
- **Menu principal** da pausa: abre a tela inicial na hora, por cima do jogo parado (antes recarregava a
  página e voltava direto ao jogo). Dali dá para continuar, abrir as Configurações ou trocar de modo.

## [2.1.0] — 2026-11-30

### Novo
- **Menu de pausa:** Esc (ou o botão ⏸, também no celular) pausa o jogo, com **Continuar** e **Menu principal**
  (volta à tela inicial, onde ficam a escolha de modo e a lista de níveis). Pausado, o mundo para; os
  botões do painel (Vender, Vender funil, Loja) continuam funcionando, e clicar na tela também continua.

## [2.0.0] — 2026-11-30

Modos de jogo: o continente infinito de sempre e um modo novo com níveis.

### Novo
- **Escolha de modo** na tela inicial: **Infinito** (o jogo de sempre, com invernos e cristais) ou
  **Níveis**. Cada modo tem o seu save; o progresso de quem já jogava fica no Infinito.
- **Modo Níveis:** 10 mapas fechados, do Quintal (16 × 16 m) à Geleira eterna (3,8 × 3,8 km, 56 m de neve).
  Cada nível é um campo de neve atrás da fábrica, cercado por um barranco; o objetivo é limpar **toda** a neve
  (o painel do topo mostra quanto falta). Todo nível começa do zero, com as mãos.
  - Cada nível libera equipamentos maiores na loja: o Quintal é só na pá, a moto chega no nível 2, o trator
    no 4… e a Fortaleza-mineradora só no 10.
  - Cada nível limpo multiplica o dinheiro dos seguintes por 1,5 (×38 no último).
  - Sem nevasca: o que foi limpo fica limpo, mesmo fechando o jogo. A frota continua limpando offline.
  - Duração medida no simulador (`npm run balance:niveis`): de ~6 min no nível 1 a ~32 min no 10.
- **Vender funil:** um botão no painel da fábrica vende de uma vez toda a neve do funil, como neve crua
  (metade do preço de um boneco sem decoração).
- **Velocidade máxima:** cada veículo tem a sua (2,5× a de fábrica); o Motor para ao chegar nela (nível 7).

### Mudou
- A melhoria **Exportação de neve** saiu (virou o botão Vender funil). O dinheiro gasto nela, e no Motor
  dos veículos acima do nível 7, volta para o jogador ao abrir a versão nova (save no formato 6).

## [1.4.0] — 2026-11-30

A pé ganha uma linha de evolução própria e os veículos ganham motorista.

### Novo
- **10 ferramentas em vez de 5:** entraram a Pá dupla de alumínio, a Fresa de mão, a Lança de vapor, o
  Aspirador criogênico e o Raio de degelo, para a coleta a pé acompanhar o jogo até o fim.
- **10 trenós em vez de 5:** Trenó de esquis largos, Trenó-baú refrigerado, Cápsula polar, Trenó flutuante e
  Bolsa dimensional.
- **Melhorias a pé sem teto:** Força (+25% de coleta por nível) e Reforço do trenó (+40% de carga por nível),
  que valem para qualquer ferramenta e trenó.
- **Ferramentas com vida:** luvas que fecham os dedos ao pegar neve, pás com lâmina curva e neve em cima,
  sopradores com ventoinha girando e tremendo, fresa de mão com rosca, lança de vapor com serpentina
  incandescente, aspirador com líquido criogênico pulsando e raio com anéis de energia girando, cada um com
  suas partículas (flocos, vapor, faíscas).
- **Motorista sentado nos veículos:** de gorro com pompom, cachecol que balança ao vento e luvas no volante
  ou no guidão (as mãos acompanham a direção); inclina nas curvas, olha em volta e pisca.

### Mudou
- Veículos menos quadrados: caixas com cantos arredondados, cascos mais curvos, cabines envidraçadas no
  caminhão, na fresadora, na draga e na fortaleza (para ver o motorista), escotilhas, para-barros, estribos,
  quebra-sol e antenas.
- Saves antigos continuam com a mesma ferramenta (a lista mudou de posição; o save passou para o formato 5).

## [1.3.0] — 2026-11-30

Economia refeita para o jogo ter objetivo depois de muitos invernos.

### Mudou
- **Nada tem teto:** motor, linhas de produção, decorações (depois da Cristal brilhante vêm os níveis ✦1, ✦2…)
  e melhorias de veículo continuam para sempre, com preço geométrico. Antes motor (60), linhas (30),
  decorações (10) e melhorias (5) acabavam, a renda parava de subir e o dinheiro sobrava sem destino.
- **Cristais:** passam a vir de 10 · (ganho total / R$ 4M)^0,2 (antes √). O primeiro inverno é igual (10
  cristais com R$ 4M); depois, 20 com R$ 128M, 30 com R$ 972M, 100 com R$ 400B, 1.000 com R$ 40AA. Antes as
  temporadas encolhiam até menos de 1 minuto; agora ficam entre 20 min e ~1 h, crescendo devagar.
- Quem já tem cristais não perde nenhum: o ganho total é ajustado para o equivalente na conta nova.

### Novo
- **Marcos da frota:** a cada 25 unidades do mesmo tipo, a produção daquele tipo dobra.
- **Exportação de neve:** a neve que sobra no funil é vendida a granel (7,5% do preço do boneco no nível 1,
  até perto de 50%), limitada ao volume que a fábrica processa. Comprar frota nunca é inútil.
- **Lembranças do inverno:** benefícios permanentes liberados pelos cristais (vendedor automático desde o
  início, offline de 12 h e 24 h, Pá larga e Trenó grande, detector, teletransporte, moto).
- Simulador de várias temporadas (`npm run balance:long`) e testes que garantem que as temporadas não
  encolhem nem estagnam.

## [1.2.0] — 2026-11-30

### Novo
- **12 veículos em vez de 7:** entraram o Quadriciclo com lâmina, o Caminhão basculante, a Pá carregadeira
  gigante, a Tuneladora de neve e a Escavadeira de roda de caçambas, entre os que já existiam. Cada etapa
  custa ~3× a anterior (antes eram saltos de 10 a 15×).
- **Melhorias de cada veículo:** Motor (+15% de velocidade), Caçamba (+50% de carga) e Ferramenta (+30% de
  coleta), 5 níveis cada, na aba Veículos.
- Vitrine de modelos para desenvolvimento (`npm run dev` → `/dev/vitrine.html`), fora do site publicado.

### Mudou
- **Modelos dos veículos refeitos**, com rodas de aro e porcas, esteiras com roda dentada e roletes, cabines
  com colunas e retrovisores, grades, faróis cromados, escapamentos curvos, corrimãos, pistões e caçambas
  com dentes.
- **Construções com curvas e detalhes:** fábrica com telhado em abóbada, frontão com janela redonda, porta e
  janelas em arco, colunas, marquise, chaminé com anéis e um boneco de neve mascote; hangar com arco,
  contrafortes, porta de enrolar, claraboia, radar e biruta; postos de coleta em torre com cúpula; postes de
  pescoço curvo com lanterna.
- **Animações:** rodas e esteiras giram com a velocidade, suspensão, lâminas que descem ao coletar,
  escavadeira e pá carregadeira em ciclo de cavar, caçamba basculante que levanta ao descarregar e neve
  que aparece na caçamba; frota com pessoas que andam e cavam, robôs com braço, drones que inclinam e
  veículos que aceleram e freiam; braços em primeira pessoa com pazada em quatro tempos, respiração e
  balanço do passo; bandeiras ondulando, biruta e lanternas ao vento, fumaça da chaminé levada pelo vento,
  enfeites piscando; a câmera desliza ao entrar e sair do veículo.
- Save no formato 3: os veículos passam a ser guardados por identificador. Saves antigos são convertidos
  sozinhos (os veículos que você tinha continuam seus).

### Corrigido
- Itens da loja encolhiam dentro da lista com rolagem e o texto passava por cima do item seguinte
  (aparecia principalmente no celular).

## [1.1.1] — 2026-11-30

### Mudou
- **Novo inverno (prestígio) progressivo:** os Cristais de Gelo vêm de tudo o que já foi ganho, somando
  todos os invernos (10 cristais com R$ 4M, 20 com R$ 16M, 30 com R$ 36M…), e cada inverno dá só os que
  ainda faltam. Antes a conta usava só a temporada atual, sempre com o mesmo mínimo de R$ 4M: dava para
  repetir o inverno a cada poucos minutos. Ninguém perde cristais que já tem.
- A aba Inverno mostra o ganho em todos os invernos e o "próximo cristal em R$ X", com barra de progresso;
  o aviso de inverno disponível volta a aparecer a cada vez.
- A confirmação do novo inverno não expira mais em poucos segundos: fica armada até você confirmar,
  trocar de aba ou fechar a loja (o botão mostra "Confirmar").
- **Nevasca:** em vez de uma parede de névoa (e o farol mais forte), o ar fica turvo aos poucos: névoa leve
  na cor da luz do momento (clara de dia, escura à noite), céu velado, leve desfoque e menos contraste.
- **Neve no continente** aparece em m³ por extenso (os últimos dígitos descem a cada pazada; antes só mudava
  a cada milhão de m³) e o painel mostra também quanto você já tirou.

### Corrigido
- Baús encontrados não contavam como ganho (agora contam para a temporada e para os cristais).
- Save do jogo original: o ganho da economia antiga fica só como histórico (`legacyEarned`), sem virar cristais.

### Novo
- `#nevasca` no fim do endereço abre o jogo já numa nevasca (para ver o visual).

## [1.1.0] — 2026-11-30

### Mudou
- **Veículos em terceira pessoa:** a câmera fica fixa atrás e acima do veículo e acompanha a direção dele;
  a distância cresce com o tamanho (da moto à Fortaleza). O mouse não gira mais a câmera dentro do veículo,
  e o painel/volante em primeira pessoa e a mira do centro da tela não aparecem enquanto se dirige.
- **Neve enchendo os buracos:** a taxa caiu para 1% do que era (de 0,004 para 0,00004 m/s; na nevasca,
  10× isso). Os buracos escavados agora duram muito mais. Avisos de nevasca falam da visibilidade.

### Novo
- Número de versão visível no site e no jogo, guardado também no save (campo `app`).
- Saves reais de cada versão em `tests/fixtures/` e testes de retrocompatibilidade.

### Corrigido
- Save vindo do **jogo original** (antes da 1.0.0) trazia o "ganho na temporada" da economia antiga, o que
  daria centenas de Cristais de Gelo no primeiro novo inverno. Agora a temporada recomeça na conversão
  (o histórico fica no total de ganhos); dinheiro e compras continuam intactos.

## [1.0.0] — 2026-11-29

Primeira versão publicada em https://flaviocruz.github.io/shadowgamesbr/.

- Site da **shadowgames** só com o **Continente Nevado**.
- Continente Nevado como idle incremental: ganhos offline (até 8 h), novo inverno (prestígio) com
  Cristais de Gelo, economia rebalanceada com simulador, números 1.25K/4.80M/12.4B/1T/22AA, contador
  animado, partículas, selos de novidade na loja e sons com botão de mudo.
- Save robusto: formato versionado com hora, migração, cópia de segurança e valores sanitizados.

## Antes da publicação

- **0.4.0** — o site passa a se chamar shadowgames.
- **0.3.0** — Continente Nevado vira idle incremental (offline, prestígio, juice, rebalanceamento).
- **0.2.0** — entra o Continente Nevado.
- **0.1.0** — site com Jardim Nevado 3D e 2D (removidos na 1.0.0; continuam no histórico do git).
