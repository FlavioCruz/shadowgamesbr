# Implosão: histórico de versões

A versão do jogo fica em `games.config.js` (campo `version`), no formato `MAIOR.MENOR.CORREÇÃO`.

## [0.1.2] — 2026-12-04

### Corrigido
- Os cortes (serra, lâmina) voltaram a derrubar: na versão anterior do site, uma mudança na base de voxels
  comum fazia o corte não tirar nada.

## [0.1.1] — 2026-12-04

### Corrigido
- Nas configurações, as opções de qualidade (Leve, Média, Alta) ficavam em português nos outros idiomas.
- Por dentro: o peso e o desabamento agora vêm da base de voxels comum (a mesma do Bota-Abaixo), mais rápidos;
  para quem joga, tudo continua igual.

## [0.1.0] — 2026-12-04

Primeira versão.

### Novo
- **Quebra-cabeça de demolição em 3D**: cada fase é um prédio de blocos (concreto e tijolo velho) que tem que
  ir abaixo dentro da área verde, sem arranhar os vizinhos.
- **Duas cargas**: dinamite (estoura um pilar) e carga de corte (uma cunha reta). Clique ou toque no prédio
  para pôr; clique de novo (ou + e −) para mudar o atraso de cada uma. Contagem regressiva e detonação em
  sequência.
- **O prédio cai de verdade**: cada material só alcança uma distância a partir de um apoio (concreto 3,5 m,
  tijolo 2 m) — um pilar sozinho não segura o prédio; quando o centro de massa sai da base que sobrou, o que
  está acima tomba para o lado do corte (a chaminé deita na direção certa); os andares que batem no chão se
  esmagam e o entulho escorre até assentar.
- **Dez fases** com três estrelas cada (derrubar dentro da área; usar até a meta de cargas; sem estrago nos
  vizinhos e quase tudo na área): chaminés, galpão, caixa-d'água, prédios, torres e um arranha-céu de 16
  andares. A próxima fase abre com uma estrela na anterior.
- **Modo livre**: cinco prédios e cargas à vontade.
- Câmera que gira em volta do canteiro (arrastar, roda ou pinça), mouse ou toque, e o jogo em português,
  inglês, espanhol, francês e italiano.
