# Fratura: histórico de versões

A versão do jogo fica em `games.config.js` (campo `version`), no formato `MAIOR.MENOR.CORREÇÃO`.
A base 3D comum (`src/shared/three/`) tem as mudanças registradas no CHANGELOG da raiz.

## [0.1.0] — 2026-12-02

Primeira versão.

### Novo
- **Mineração manual em 3D, em primeira pessoa**, numa lua de poeira com crateras, um céu de estrelas e um
  gigante gasoso com anéis no horizonte. Gravidade baixa: os pulos são longos.
- **O laser de mineração**: mire numa rocha e segure o gatilho. A carga sobe conforme a potência (roda do mouse,
  ou Q e E) e a dureza da rocha, e balança mais nas rochas instáveis. Deixe a carga na **faixa verde** até a
  fratura encher e a rocha racha em fragmentos. Acima da faixa entra a **sobrecarga**: passando do tempo, a
  rocha estoura, empurra você para trás e perde a maior parte do minério. A rocha esquenta (laranja, depois
  branca) e pisca em vermelho na sobrecarga; faíscas, som e um medidor de carga ao lado da mira.
- **Quatro rochas** (arenito perto do posto, basalto, granito e obsidiana longe), cada uma com 2 ou 3
  minérios dentro, cada um com a sua massa e **pureza**. Sete minérios: ferro, cobre, quartzo, titânio, prata,
  ouro e lumenita (que brilha). Rocha quebrada volta depois de alguns minutos, com outro minério.
- **Feixe trator**: puxa os fragmentos (botão direito ou C) para a mochila, que tem limite de peso.
- **O posto**: passando pela refinaria a mochila é descarregada e o minério é refinado pela pureza (massa ×
  pureza). Na **bancada** (B) dá para fabricar 12 peças: mochilas maiores, o Scanner de mão (mostra os
  minérios, a pureza, a faixa certa e a potência sugerida), três cabeças de laser (Faísca II abre o granito;
  Faísca III, a obsidiana; Lança Solar), estabilizador, feixe trator longo, botas de salto, amortecedor de
  sobrecarga, a Bússola de veios (aponta a rocha com ouro ou lumenita mais perto) e o Núcleo de fusão, que
  acende o posto.
- Configurações (volume, sensibilidade, gráficos) e estatísticas na tela de início e na pausa; controles de
  toque com botões de potência; o jogo em seis idiomas, como os outros.
