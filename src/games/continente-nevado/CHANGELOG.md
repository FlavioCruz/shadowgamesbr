# Continente Nevado: histórico de versões

A versão do jogo fica em `games.config.js` (campo `version`). Formato e regras: veja o CHANGELOG da raiz.

Até a 2.6.0, o site e o jogo tinham uma versão só, e o histórico dessas versões (da 1.0.0 à 2.6.0) está no
[CHANGELOG.md da raiz](../../../CHANGELOG.md). As próximas versões do Continente Nevado ficam aqui.

## [2.8.0] — 2026-12-02

### Mudou
- **O dirigível agora é o último e o maior veículo**: trocou de lugar com a fortaleza-mineradora. Está 2,4 vezes
  maior (envelope, aletas e gôndola), ganhou dois motores com hélices nas laterais e passou a ser o mais forte
  (coleta, capacidade e alcance maiores) e o mais caro. A fortaleza fica no penúltimo lugar.
- Quem já tinha comprado um dos dois continua com o mesmo veículo (e as melhorias dele): o save passa para a
  versão 8 e troca as posições na garagem, também nas frotas do multijogador.

### Corrigido
- **A caixa vermelha de erro não aparece mais na tela.** Os erros vão só para o Sentry (com a pilha e os
  últimos passos do jogador); a troca automática para a neve simples quando a placa de vídeo recusa o shader
  continua.

## [2.7.1] — 2026-12-02

### Corrigido
- **Multijogador: amigos em outras redes não conseguiam entrar na sala** ("a sala não respondeu"). Os
  servidores de retransmissão (TURN) que vinham com o PeerJS saíram do ar, e só entrava quem conseguia
  conexão direta com o anfitrião. Agora há um segundo servidor STUN (Cloudflare), o jogo busca um TURN da
  Metered quando ele estiver configurado, e quando a rede não deixa os aparelhos se conectarem o aviso
  aparece na hora (em vez de esperar 15 s).
- Cada tentativa que falha vai para o Sentry com a etapa em que parou e os caminhos de rede encontrados,
  dos dois lados (quem entra e quem criou a sala).

## [2.7.0] — 2026-12-01

### Novo
- **Idiomas**: o jogo fala o idioma do navegador (português do Brasil, português de Portugal, inglês, espanhol, francês e italiano), com um seletor
  de idioma na tela de início e nas Configurações (também na pausa). Loja, placar, avisos, níveis, multijogador, nomes das regiões e as placas da base
  traduzidos; o dinheiro aparece em R$, $ ou €.
- A página traduz a tela de início antes de baixar o 3D (que é o mais pesado).

- **Coletar a neve de verdade** (a pé): com as mãos, o jogador se abaixa, junta a neve em concha, sobe com o
  punhado e joga por cima do ombro, no trenó. Com as pás, a lâmina entra na neve à frente, empurra por baixo,
  sobe com a carga à vista e vira para a direita, despejando (as duas mãos seguram a pá, pela pega e pelo cabo).
  A neve espirra no lugar mirado no momento em que a mão ou a pá pega.
- **Ferramentas motorizadas apontam para a neve mirada**: sopradores e aspirador puxam a neve do lugar mirado até
  o bocal (dá para ver o fio de neve vindo do chão) e os sopradores cospem por trás, para o trenó; a fresa joga
  pedaços para cima; a lança de vapor e o raio levantam vapor da neve derretida.
- **Modo Níveis, a neve cresce para baixo**: a neve passa no máximo 2 m da altura da partida e o resto do volume
  fica num fundo afundado, do formato de cada lugar: o campo de futebol e o estacionamento têm uma rampa reta
  saindo da fábrica até o piso, com muro de arrimo nas bordas; o vale é mais fundo no rio, o lago é uma bacia,
  a planície é ondulada e a geleira tem calhas de até ~80 m. O que fica em volta (estádio, prédios, montanhas)
  aparece desde o começo, e o volume de neve de cada nível é o mesmo de antes.

### Corrigido
- A pá entrava na neve com a lâmina para cima.
- Preços menores que 0,01 apareciam como 0.
- A loja dizia "1 postos" com um posto só.

## [2.6.0] — 2026-12-01

Versão atual. Ajudantes de verdade e visual de desenho animado: veja a entrada 2.6.0 no CHANGELOG da raiz.
