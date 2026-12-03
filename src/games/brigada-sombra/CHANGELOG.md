# Brigada Sombra: histórico de versões

A versão do jogo fica em `games.config.js` (campo `version`), no formato `MAIOR.MENOR.CORREÇÃO`.

## [0.2.0] — 2026-12-03

Os gráficos foram refeitos do zero, com muito mais detalhe.

### Mudou
- **Cenário com material de verdade**: cada lugar tem o seu acabamento (painéis de metal com rebites, ferro
  enferrujado com escorridos, arenito em camadas, rocha, concreto, a carne dos ninhos Xarn), com textura,
  quinas iluminadas, sombra nos cantos, plataformas com treliça e espinhos de metal. Os detalhes vêm do mapa:
  canos, lâmpadas, barris, placas, caixotes, cactos, ossos, casulos, cristais, estalactites e cabos.
- **Fundo em várias camadas** que se movem em velocidades diferentes (céu, montanhas, prédios, fábricas,
  cavernas, o casco da nave), com nuvens, estrelas e luzes piscando ao longe.
- **Luz e sombra**: os lugares escuros ficam escuros de verdade e se acendem com as lâmpadas, cristais,
  frestas, ácido, tiros, clarões de disparo, explosões e o jato da mochila; cada lugar tem a sua cor de luz e
  um leve tom de cor e vinheta na tela.
- **Clima**: chuva, goteiras, brasas, esporos, poeira e hologramas conforme o lugar, e névoa nas camadas do
  fundo.
- **Ácido** com a superfície ondulando, bolhas e brilho.
- **Soldados com volume**: contorno, sombra no chão, armadura com degradê e placas, capacete com brilho e
  visor, botas e joelheiras, arma com acabamento. Poeira ao correr e ao cair.
- **Xarn com volume**: drones com casco iluminado e antenas, rastejadores com placas na carapaça.
- **Tiros e explosões**: traçantes com rastro que some para trás, plasma e sinalizador com rastro de energia,
  explosões com bola de fogo, fumaça e destroços.

## [0.1.0] — 2026-12-03

Primeira versão.

### Novo
- **Tiroteio de plataforma em 2D com a mira no mouse**: correr, pular (mais alto segurando), agachar, descer
  das plataformas, atirar, recarregar, trocar de arma, jogar granada e usar a habilidade da classe. Tiro na
  cabeça tira 1,5×; explosões empurram (dá para pular com o foguete). A vida volta sozinha depois de um tempo
  sem levar dano.
- **Cinco classes**, cada uma com vida, velocidade, jeito de pular e habilidade (Q):
  - Assalto: pulo duplo e Adrenalina (atira e corre mais rápido).
  - Batedor: mochila a jato e Impulso (um arranque que atravessa o tiroteio).
  - Blindado: muita vida e o Escudo de energia (segura os tiros de frente).
  - Atirador: mira mais firme agachado, câmera que enxerga mais longe e Camuflagem.
  - Engenheiro: pulo duplo e a Torreta, que atira sozinha.
- **52 armas**: 6 principais por classe (do Fuzil padrão ao Lança-chamas, Canhão de trilho, Besta de plasma,
  Arco elétrico…), 5 secundárias, 5 equipamentos (granadas de fragmentação, impulso, adesiva e de pulso, e a
  mina) e 5 vantagens.
- **Três kits por classe**, montados no Arsenal (principal, secundária, equipamento e vantagem), e a escolha
  de classe e kit antes de cada partida e ao renascer.
- **Especialização de 50 níveis em cada classe**: a experiência ganha jogando com a classe libera as armas
  melhores (a última principal de cada classe fica para o nível 50), equipamentos, vantagens, três degraus da
  habilidade, pinturas da armadura e as patentes, de Recruta a Sombra.
- **História**: a campanha contra os Xarn em 4 capítulos e 12 missões (chegar à saída, religar a torre de
  rádio, proteger a nave de resgate, destruir alvos e três chefes: o Escavador, a Capitã Rasga e a
  Matriarca), com briefing, falas pelo rádio, pontos de controle e três dificuldades. O texto da história está
  em `HISTORIA.md`.
- **Contra bots**: quatro arenas (Simulador, Refinaria, Cânion Rubro e Hangar Xarn), Todos contra todos ou
  Equipes, até 9 bots em quatro dificuldades (Recruta, Soldado, Veterano e Elite). Os bots andam pelo mapa com
  um grafo de navegação (andar, cair, descer e pular), miram com erro e atraso conforme a dificuldade, jogam
  granada, usam a habilidade e buscam vida.
- **Multijogador**: sala com código de 4 números (até 8 pessoas, mais os bots do anfitrião), nas mesmas regras
  das arenas. Cada jogador decide o dano que leva; o anfitrião roda os bots, o placar, o relógio e as caixas.
- Controle (dois analógicos) e toque (dois analógicos na tela e botões), além de teclado e mouse.
- Traduzido para inglês, espanhol, francês, italiano e português de Portugal.
