# Cinturão Perdido: histórico de versões

A versão do jogo fica em `games.config.js` (campo `version`), no formato `MAIOR.MENOR.CORREÇÃO`.
A base comum dos jogos de arcade (`src/shared/arcade/`) tem as mudanças registradas no CHANGELOG da raiz.

## [0.1.0] — 2026-12-01

Primeira versão.

### Novo
- No estilo Asteroids: gire, acelere (a nave desliza) e atire num campo de rochas que dá a volta nas bordas da tela.
  Cada rocha atingida se parte em pedaços menores.
- **Ondas** com cada vez mais rochas, e mais rápidas.
- **Hiperespaço** (Shift ou X): salta para um lugar qualquer, com recarga.
- Inimigos: piratas **Caveira** (zigue-zague, tiro mirado) e **Corsário** (canhoneira resistente, tiro a esmo) que
  atravessam o campo, e o caçador Vandull **Lâmina**, que persegue você a partir da onda 3.
- A tela acompanha o formato do aparelho (deitado ou em pé), sem faixas pretas.
- **4 caças** para escolher, inspirados em caças famosos de Star Citizen (desenhos próprios): **Gládio**
  (equilibrado, dois canhões nas asas), **Vespa** (pesado, escudo extra e tiro em leque), **Flecha** (o mais rápido)
  e **Sabre** (furtivo, tiro pesado que atravessa a primeira nave). O caça escolhido fica salvo.
- Teclado (setas/WASD, Espaço, Esc), controle de videogame e botões de toque no celular (em pé ou deitado).
- 3 vidas, vida extra por pontos, os 5 melhores resultados salvos no navegador, pausa e som que liga e desliga.
