# Lasca a Lasca: histórico de versões

A versão do jogo fica em `games.config.js` (campo `version`), no formato `MAIOR.MENOR.CORREÇÃO`.
A base 3D comum (`src/shared/three/`) tem as mudanças registradas no CHANGELOG da raiz.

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
