# A Invicta: histórico de versões

A versão do jogo fica em `games.config.js` (campo `version`), no formato `MAIOR.MENOR.CORREÇÃO`.

## [0.1.0] — 2026-12-05

Primeira versão, com a zona piloto: a Baixa, a Ribeira, a Sé e Vila Nova de Gaia (cerca de 3,3 × 2,9 km).

### Novo
- **O Porto em 3D a partir de dados abertos**: as ruas, os prédios, as pontes, os túneis, os parques e as
  árvores vêm do OpenStreetMap, e o relevo vem do Copernicus GLO-30. Um gerador (`pipeline/porto/`) transforma
  esses dados em blocos de 500 m, que o jogo carrega à volta do jogador e descarta quando ficam para trás.
- **Pontes que não deformam o terreno**: a Ponte Luiz I tem os dois tabuleiros, o de baixo a uns 9 m, junto ao
  rio, e o de cima a uns 60 m, com o arco. Dá para andar e conduzir nos dois, e o leito do Douro continua lá em
  baixo. As ruas que chegam a uma ponte sobem ou descem até ela. Os túneis têm a entrada aberta.
- **Prédios com fachada**: as janelas, as portas, as varandas e as montras vêm de um atlas de fachadas pintado
  na hora. Há telhados de telha e paredes de várias cores, e as janelas acendem-se à noite.
- **O Douro animado**, com o céu refletido; passeios em calçada, relva, areia e o granito da cidade.
- **A pé ou de carro**: andar, correr, saltar e nadar. F entra no carro estacionado mais perto. O carro tem
  derrapagem com o travão de mão, sente as subidas e bate nos prédios.
- **Dia e noite**: T avança a hora. O sol, a luz, o nevoeiro e os candeeiros acompanham a hora.
- **Mapa e minimapa**: M abre o mapa da cidade com os bairros. Clicar no mapa leva o jogador para esse sítio.
  Há também lugares de partida (Ribeira, Aliados, Luiz I em cima e em baixo, Sé, Gaia).
- **Definições**: volume, distância de visão, resolução, sensibilidade do rato e o contador de FPS.
