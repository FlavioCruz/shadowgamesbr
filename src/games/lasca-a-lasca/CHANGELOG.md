# Lasca a Lasca: histórico de versões

A versão do jogo fica em `games.config.js` (campo `version`), no formato `MAIOR.MENOR.CORREÇÃO`.
A base 3D comum (`src/shared/three/`) tem as mudanças registradas no CHANGELOG da raiz.

## [0.3.0] — 2026-12-02

### Novo
- **Ajudantes**: lenhadores que andam pela floresta, escolhem uma árvore, cortam até encher a carga, levam a
  madeira até o funil (contornando a fábrica) e voltam. Cinco tipos (aprendiz com canivete, lenhador com
  machado, serrador, motosserrista e mestre lenhador), até 5 de cada, cada um com a sua ferramenta, a cor da
  camisa e um fardo de toras nas costas que cresce com a carga. Derrubam árvores de verdade (elas caem), e
  perto de você dá para ver o entalhe, as lascas e ouvir os golpes. A Força e o Reforço da carga valem para
  eles pela metade; o **Treino da equipe** deixa todos mais rápidos. Com o jogo fechado, continuam trazendo
  madeira (até 8 h). Aba nova na loja.
- **Reflorestamento**: replanta a floresta e recomeça a rodada em troca de **Sementes douradas** (raiz cúbica
  do que se ganhou na rodada); cada semente dá +10% de renda para sempre. Ficam as sementes, as conquistas, as
  estatísticas e as metas. Aba nova na loja, com confirmação no segundo clique.
- **Árvores douradas**: umas 90 na floresta (sempre as mesmas), com a copa dourada e brilhos subindo. Quem
  derrubar uma (você, um veículo ou um ajudante) ganha 90 s da fábrica rendendo no máximo.
- **20 conquistas**, cada uma com +2% de renda para sempre (aba Conquistas na loja), e aviso no alto da tela.
- **Metas** com prêmio em dinheiro, uma de cada vez, no placar: começam ensinando o jogo (arrancar, levar ao
  funil, comprar o canivete, contratar um ajudante…) e depois viram metas sem fim, cada vez maiores.
- **Configurações** na tela de início e na pausa: volume, sensibilidade do olhar e gráficos (Leve,
  Equilibrado e Bonito: resolução, sombra e até onde a floresta é desenhada). Celular começa no Equilibrado.
- **Estatísticas** de todas as rodadas: tempo jogado, árvores (e douradas), madeira sua e dos ajudantes,
  palitos, dinheiro, reflorestamentos.

### Mudou
- Nova linha de produção um pouco mais barata a partir da quinta (sem isso a curva tinha 9 min sem nenhuma
  compra perto dos 50 min de jogo).
- O resumo de quando o jogo estava fechado conta também a madeira que os ajudantes trouxeram.

### Corrigido
- "Recomeçar do zero" mantinha as árvores cortadas e o lugar do jogador (o save do fechamento da página
  gravava por cima).

## [0.2.0] — 2026-12-01

### Novo
- **Dá para ver a árvore sendo cortada**: no primeiro golpe aparece um entalhe de madeira clara no tronco, na
  altura e do lado onde a ferramenta bate, e ele vai ficando mais fundo conforme a madeira acaba. A árvore treme
  a cada pancada (mais forte com machado do que com as mãos), solta folhas da copa e as lascas pulam para o lado
  de quem corta; a mira pisca a cada golpe. As lascas, o tremor e o som batem junto com a animação das mãos.
- Puxada por um veículo, a árvore treme cada vez mais até sair do chão.
- **Idiomas**: o jogo fala o idioma do navegador (português do Brasil, português de Portugal, inglês, espanhol, francês e italiano), com um seletor
  de idioma na tela de início. A placa da fábrica, o dinheiro ($ ou €) e os nomes das ferramentas acompanham.

### Corrigido
- Preços menores que 0,01 (o do palito simples) apareciam como 0 na loja.

## [0.1.0] — 2026-12-01

Primeira versão.

### Novo
- **Incremental em 3D, em primeira pessoa**: uma floresta de mais de 6 mil árvores (pinheiros, eucaliptos e
  carvalhos) em volta de uma fábrica de palitos de dente, no mesmo visual de desenho do Continente Nevado.
- **Comece com as mãos**: mire num tronco e segure para arrancar lascas. A madeira vai na carga (bolso, sacola,
  cesto, carrinho de mão, carroça, reboque); leve até o funil vermelho da fábrica.
- **Ferramentas**: canivete, formão e martelo, machadinha, machado de lenhador, serrote, motosserra, motosserra
  profissional e serra de corrente dupla, cada uma com o seu jeito de usar nas mãos. **Força** e **Reforço da
  carga** sem teto.
- **Árvores de verdade**: cada árvore tem a sua madeira; quando acaba, ela tomba para o lado e vira toco, depois
  muda, e cresce de novo (a floresta não acaba).
- **Veículos que arrancam a árvore inteira pela raiz**: trator com guincho, arrancadora florestal e cortadeira
  múltipla (várias árvores de uma vez). E sobe e desce; a Força acelera a garra e o Reforço aumenta a caçamba.
- **Fábrica**: transforma a madeira em palitos (10 mil por kg). Melhorias: máquina mais rápida, novas linhas de
  produção e tipos de palito que valem cada vez mais (simples, ponta dupla, envernizado, de festa, de bambu,
  sabor menta, de luxo e depois ✦1, ✦2…). Vendedor automático, ou venda à mão; o que sobra no funil dá para
  vender como madeira crua pela metade do preço.
- **Com o jogo fechado** a fábrica continua processando a madeira do funil (até 8 h), com o resumo na tela de início.
- Teclado e mouse (o ponteiro trava na tela), controle de videogame, e no celular direcional, arrastar para olhar
  e botões de arrancar, pular e veículo. Progresso salvo no navegador.
