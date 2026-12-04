# Rali de Terra: histórico de versões

A versão do jogo fica em `games.config.js` (campo `version`), no formato `MAIOR.MENOR.CORREÇÃO`.

## [0.2.0] — 2026-12-04

Cara de jogo de verdade: física dos pisos, batidas entre os carros, visual novo e trilha sonora.

### Novo
- **Pisos soltos de verdade**: na terra e no cascalho o pneu segura menos, deforma antes de segurar e,
  escorregando, ainda segura quase tudo — o carro vai de lado e dá para segurar a derrapagem no acelerador.
  Acelerador demais faz a roda patinar (a tração cai e a terra voa para trás). Pedrinhas e costelas da terra
  fazem a suspensão trabalhar.
- **Lama que afunda e guarda os sulcos**: o pneu afunda (mais com mais peso, e a picape sofre menos), cava o
  barro e empurra a borda para os lados; o sulco fica, e quem vem atrás cai nele. A lama desenhada acompanha
  os sulcos, mais escura e molhada no fundo.
- **Batidas entre os carros**: os carros não se atravessam mais. Quem bate de lado gira, quem bate de frente
  perde velocidade, o mais pesado empurra o mais leve; a câmera treme e a batida faz barulho.
- **Visual novo**: texturas de grama, terra batida, cascalho, lama, areia e rocha (pintadas na hora, sem
  arquivos); a estrada com as faixas socadas das rodas e a leira de pedrinhas na beira; serras no horizonte;
  árvores em camadas, moitas, capim, marcos de beira de estrada e o público atrás da fita nos saltos e na
  largada (pulando quando os carros passam); riachos com água correndo.
- **Carros novos**: carrocerias com o perfil de cada modelo, caixas de roda, vidros, faróis de rali, aerofólio,
  para-barros, pintura de rali com o número nas portas, no capô e no teto, rodas de raios — e a sujeira que
  sobe da parte de baixo conforme o carro anda na terra e na lama (a água lava um pouco).
- **Poeira, lama e água**: nuvens de poeira que crescem e somem devagar, torrões de lama e pedrinhas jogados
  para trás, gotas e névoa nos riachos, pedaços de capim; marcas de pneu no chão (mais fortes derrapando).
- **Trilha sonora** composta para o jogo (sintetizada na hora): "Poeira no Fim de Tarde" no menu e "Estrada
  de Terra", um rock em lá menor, na corrida. Volume da música nas configurações; abaixa na pausa.
- Som dos pneus (terra, cascalho, lama, água), motor mais encorpado, barulho de pouso e de água.

### Mudado
- Câmera de perseguição mais suave (atrasa um pouco o giro: dá para ver o carro de lado na derrapagem),
  afasta com a velocidade e treme nas batidas, nos pousos e no cascalho.

## [0.1.0] — 2026-12-04

Primeira versão.

### Novo
- **Rali em 3D em estradas de terra**: cada etapa sai de uma semente — morros, uma estrada que o terreno
  acompanha (aplainada e inclinada nas curvas), trechos de lama, cascalho, riachos para atravessar, lombadas
  que viram salto, árvores e pedras que não perdoam.
- **Carros com suspensão de verdade**: cada roda é uma mola com amortecedor e o pneu tem aderência limitada,
  diferente em cada piso (a lama e a água seguram, o cascalho e a grama escorregam). Freio de mão para soltar
  a traseira, ré segurando o freio parado e controle no ar nos saltos.
- **Quatro carros**: Faísca (hatch leve, tração dianteira), Trovão (sedã de tração nas quatro), Mula (picape
  forte na lama) e Gafanhoto (buggy de tração traseira que voa nos saltos).
- **Seis etapas**: três circuitos de duas voltas e três especiais de um ponto a outro, com portões em ordem
  (cortar caminho não vale) e o botão de voltar para a estrada.
- **Modos**: campeonato de seis etapas contra sete rivais (pontos 10, 8, 6, 5, 4, 3, 2, 1), contra o relógio
  com o fantasma da sua melhor passagem e a diferença em cada portão, corrida rápida e multijogador para até
  6 pilotos (cada um dirige o seu carro; os carros passam uns pelos outros).
- Painel com velocidade, marcha, posição, volta e tempo, minimapa com o próximo portão, três câmeras, som do
  motor, poeira, lama e água das rodas, controles de teclado, controle e toque, e o jogo em português,
  inglês, espanhol, francês e italiano.
