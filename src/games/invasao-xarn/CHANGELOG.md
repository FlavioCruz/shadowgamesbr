# Invasão Xarn: histórico de versões

Até a 0.3.0 o jogo se chamava Invasão Vandull (e a facção, Vandull).

A versão do jogo fica em `games.config.js` (campo `version`), no formato `MAIOR.MENOR.CORREÇÃO`.
A base comum dos jogos de arcade (`src/shared/arcade/`) tem as mudanças registradas no CHANGELOG da raiz.

## [0.4.0] — 2026-12-02

### Mudou
- **O jogo agora se chama Invasão Xarn** e a frota inimiga são os **Xarn**: o nome antigo lembrava demais uma
  facção de outro jogo. O endereço passou a ser `/invasao-xarn/`; quem chega pelo antigo (`/invasao-vandull/`)
  é levado para o novo, e os recordes de quem já jogou continuam lá.

## [0.3.0] — 2026-12-01

### Novo
- **Idiomas**: o jogo fala o idioma do navegador (português do Brasil, português de Portugal, inglês, espanhol, francês e italiano), com um seletor
  de idioma no menu. Menus, ajuda, avisos, caças e inimigos traduzidos.
- Os recordes mostram o nome do caça no idioma da página (os novos guardam qual caça foi usado).

## [0.2.0] — 2026-12-01

### Novo
- **Cápsulas de bônus**: inimigos abatidos às vezes soltam uma cápsula; passe por cima para pegar.
  - Armas por 18 s: **tiro duplo** (2), **tiro triplo** em leque (3), **canhão** (C: tiro grande que atravessa
    até duas naves) e **torpedos** (T: perseguem o inimigo mais perto e explodem em área).
  - **Tiro rápido** (R) por 18 s, carga de **escudo** (◈, até 3) e **vida extra** (+1).
  - A arma especial aparece no placar com o tempo que falta, e se perde quando a nave cai.
  - O menu ganhou o quadro "Bônus", com cada cápsula e o que ela faz.
- Na invasão as cápsulas caem até o chão: ande por baixo delas para pegar.
- O saqueador pirata sempre solta uma cápsula.

## [0.1.0] — 2026-12-01

Primeira versão.

### Novo
- No estilo dos invasores do espaço: 45 naves Vandull (**Ceifador**, **Lâmina** e **Enxame**) descem em formação,
  marchando de lado e cada vez mais rápido conforme sobram menos. Se chegarem ao chão, é o fim.
- **Rochas de proteção** que se desfazem com os tiros dos dois lados e com as naves que descem por cima delas.
- O **saqueador pirata** cruza o alto da tela de vez em quando e vale pontos-surpresa.
- Ondas seguintes começam mais embaixo e atiram mais rápido.
- **4 caças** para escolher, inspirados em caças famosos de Star Citizen (desenhos próprios): **Gládio**
  (equilibrado, dois canhões nas asas), **Vespa** (pesado, escudo extra e tiro em leque), **Flecha** (o mais rápido)
  e **Sabre** (furtivo, tiro pesado que atravessa a primeira nave). O caça escolhido fica salvo.
- Teclado (setas/WASD, Espaço, Esc), controle de videogame e botões de toque no celular (em pé ou deitado).
- 3 vidas, vida extra por pontos, os 5 melhores resultados salvos no navegador, pausa e som que liga e desliga.
