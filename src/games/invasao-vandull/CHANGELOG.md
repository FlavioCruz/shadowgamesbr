# Invasão Vandull: histórico de versões

A versão do jogo fica em `games.config.js` (campo `version`), no formato `MAIOR.MENOR.CORREÇÃO`.
A base comum dos jogos de arcade (`src/shared/arcade/`) tem as mudanças registradas no CHANGELOG da raiz.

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
