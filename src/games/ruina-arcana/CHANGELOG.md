# Ruína Arcana: histórico de versões

A versão do jogo fica em `games.config.js` (campo `version`), no formato `MAIOR.MENOR.CORREÇÃO`.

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
