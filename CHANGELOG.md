# Histórico de versões

O site e o jogo têm uma versão só, a do `package.json`, no formato
[versionamento semântico](https://semver.org/lang/pt-BR/) `MAIOR.MENOR.CORREÇÃO`:

- **MAIOR** (2.0.0): mudança que quebra algo para quem já joga (ex.: save que não dá para migrar).
- **MENOR** (1.2.0): novidade ou mudança de jogabilidade/balanceamento.
- **CORREÇÃO** (1.1.1): conserto sem mudar como o jogo funciona.

A versão aparece no rodapé do site, na tela inicial e na loja do jogo, e na caixa de erros.
Cada versão publicada tem uma tag no git (`v1.1.0`). Como publicar uma versão nova: veja o README.

## [1.1.1] — 2026-11-30

### Mudou
- **Novo inverno (prestígio) progressivo:** os Cristais de Gelo vêm de tudo o que já foi ganho, somando
  todos os invernos (10 cristais com R$ 4M, 20 com R$ 16M, 30 com R$ 36M…), e cada inverno dá só os que
  ainda faltam. Antes a conta usava só a temporada atual, sempre com o mesmo mínimo de R$ 4M: dava para
  repetir o inverno a cada poucos minutos. Ninguém perde cristais que já tem.
- A aba Inverno mostra o ganho em todos os invernos e o "próximo cristal em R$ X", com barra de progresso;
  o aviso de inverno disponível volta a aparecer a cada vez.
- A confirmação do novo inverno não expira mais em poucos segundos: fica armada até você confirmar,
  trocar de aba ou fechar a loja (o botão mostra "Confirmar").
- **Nevasca:** em vez de uma parede de névoa (e o farol mais forte), o ar fica turvo aos poucos: névoa leve
  na cor da luz do momento (clara de dia, escura à noite), céu velado, leve desfoque e menos contraste.
- **Neve no continente** aparece em m³ por extenso (os últimos dígitos descem a cada pazada; antes só mudava
  a cada milhão de m³) e o painel mostra também quanto você já tirou.

### Corrigido
- Baús encontrados não contavam como ganho (agora contam para a temporada e para os cristais).
- Save do jogo original: o ganho da economia antiga fica só como histórico (`legacyEarned`), sem virar cristais.

### Novo
- `#nevasca` no fim do endereço abre o jogo já numa nevasca (para ver o visual).

## [1.1.0] — 2026-11-30

### Mudou
- **Veículos em terceira pessoa:** a câmera fica fixa atrás e acima do veículo e acompanha a direção dele;
  a distância cresce com o tamanho (da moto à Fortaleza). O mouse não gira mais a câmera dentro do veículo,
  e o painel/volante em primeira pessoa e a mira do centro da tela não aparecem enquanto se dirige.
- **Neve enchendo os buracos:** a taxa caiu para 1% do que era (de 0,004 para 0,00004 m/s; na nevasca,
  10× isso). Os buracos escavados agora duram muito mais. Avisos de nevasca falam da visibilidade.

### Novo
- Número de versão visível no site e no jogo, guardado também no save (campo `app`).
- Saves reais de cada versão em `tests/fixtures/` e testes de retrocompatibilidade.

### Corrigido
- Save vindo do **jogo original** (antes da 1.0.0) trazia o "ganho na temporada" da economia antiga, o que
  daria centenas de Cristais de Gelo no primeiro novo inverno. Agora a temporada recomeça na conversão
  (o histórico fica no total de ganhos); dinheiro e compras continuam intactos.

## [1.0.0] — 2026-11-29

Primeira versão publicada em https://flaviocruz.github.io/shadowgamesbr/.

- Site da **shadowgames** só com o **Continente Nevado**.
- Continente Nevado como idle incremental: ganhos offline (até 8 h), novo inverno (prestígio) com
  Cristais de Gelo, economia rebalanceada com simulador, números 1.25K/4.80M/12.4B/1T/22AA, contador
  animado, partículas, selos de novidade na loja e sons com botão de mudo.
- Save robusto: formato versionado com hora, migração, cópia de segurança e valores sanitizados.

## Antes da publicação

- **0.4.0** — o site passa a se chamar shadowgames.
- **0.3.0** — Continente Nevado vira idle incremental (offline, prestígio, juice, rebalanceamento).
- **0.2.0** — entra o Continente Nevado.
- **0.1.0** — site com Jardim Nevado 3D e 2D (removidos na 1.0.0; continuam no histórico do git).
