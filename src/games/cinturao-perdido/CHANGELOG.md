# Cinturão Perdido: histórico de versões

A versão do jogo fica em `games.config.js` (campo `version`), no formato `MAIOR.MENOR.CORREÇÃO`.
A base comum dos jogos de arcade (`src/shared/arcade/`) tem as mudanças registradas no CHANGELOG da raiz.

## [0.3.1] — 2026-12-02

### Mudou
- Os alienígenas inimigos agora se chamam **Xarn** (antes Vandull, nome que lembrava demais uma facção de outro
  jogo): textos, ajuda e traduções.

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
- No cinturão as cápsulas flutuam devagar, dão a volta na tela e somem depois de 10 s (piscam antes).
- Piratas e caçadores Vandull soltam cápsula com mais frequência que as rochas.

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
