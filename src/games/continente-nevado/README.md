# Continente Nevado

Jogo incremental em primeira pessoa: um continente de 1.000 × 1.000 km coberto por 1,7 milhão de km³ de neve. Você escava, leva a neve até a fábrica, vende bonecos de neve e compra ferramentas, veículos e uma frota automática.

## Como rodar

Este jogo faz parte do site Jardim Nevado. Na raiz do projeto rode `npm run dev` e abra
http://localhost:5173/continente-nevado/. O three.js r128 e os efeitos de pós-processamento vêm do pacote npm
`three@0.128.0`; o arquivo `three-global.js` os expõe na variável global `THREE`, como na versão original
que usava CDN. Os caminhos abaixo são relativos a esta pasta (o antigo `js/` virou a própria pasta, e
`css/style.css` virou `style.css`).

## Arquitetura

As dependências vão de cima para baixo: `main` → `game`/`input`/`ui` → `render` → `world` → `config`/`core`. Os módulos de mundo e de configuração não sabem nada de desenho nem de interface.

```
continente-nevado/index.html (na raiz do site)   marcação da interface
style.css             estilos
boot.js               confere o WebGL e carrega main.js
three-global.js       THREE global a partir do npm
./
  main.js             ponto de entrada: carrega o save, monta o mundo, laço de quadros
  core/               utilidades sem dependências
    math.js           clamp, lerp, smoothstep
    noise.js          ruído procedural determinístico (n2, fbm, hash2)
    format.js         números, dinheiro, volumes e distâncias em pt-BR
    dom.js            atalho $ para elementos
    diagnostics.js    caixa de erros na tela e detecção de falha de shader
  config/
    constants.js      tamanho do mapa, posições da base, duração do dia
    catalog.js        ferramentas, trenós, veículos, frota e decorações (preços e atributos)
  world/              o mundo como dados, sem gráficos
    terrain.js        relevo do chão e espessura natural da neve; volume total
    snowField.js      o que foi escavado (camadas esparsas), desmoronamento e rastros
  game/               regras do jogo
    state.js          estado salvo + jogador, veículo e câmera
    economy.js        produção da fábrica, preços, venda e renda
    persistence.js    salvar/carregar no localStorage (versão, cópia de segurança, migração)
    offline.js        ganhos com o jogo fechado ou a aba em segundo plano
    weather.js        nevascas
    player.js         andar, afundar, pular, colidir, pegadas
    vehicleControl.js entrar, sair, chamar e dirigir veículos
    digging.js        escavar a pé e com veículos
    actions.js        voltar à base, teletransportar, vender, recomeçar, novo inverno (prestígio)
    simulation.js     ordem de tudo o que acontece em um quadro
  input/
    inputState.js     estado das teclas e do toque (lido pela simulação)
    bindings.js       liga teclado, mouse, toque e botões às ações
  render/             tudo o que é desenhado
    renderer.js       renderizador, cena, câmeras, luzes, pós-processamento
    origin.js         origem flutuante (precisão numa área de 1.000 km)
    materials.js      materiais, texturas em canvas e funções para montar modelos
    terrainMesh.js    terreno em 7 anéis de detalhe + shader da neve
    sky.js            céu, sol, lua, estrelas, aurora, nuvens, ciclo de dia e noite
    decor.js          árvores, cercas, vilarejos, acampamentos, gelo (instanciados)
    base.js           fábrica, hangar, árvore de Natal, estátuas, estruturas da frota
    postos.js         postos de coleta
    vehicleModels.js  modelos 3D dos 7 veículos
    fleet.js          unidades da frota circulando pela base
    chests.js         baús enterrados
    snowman.js        modelo do boneco de neve
    viewmodel.js      braços, ferramenta e volante na frente da câmera
    particles.js      neve espirrada e flocos caindo
  ui/
    toast.js          avisos e números flutuantes
    juice.js          contador animado, pulos, faíscas e textos saindo do HUD
    sound.js          efeitos sonoros sintetizados (Web Audio) e mudo
    welcome.js        "Enquanto você estava fora"
    hud.js            painéis, setas e dica do rodapé
    shop.js           loja e compras
    minimap.js        minimapa
```

### Decisões que valem saber

- **Estado compartilhado por objetos, não por variáveis soltas.** `state`, `player`, `ride` (veículo), `view` (câmera), `snowState`, `weather`, `env` (luz do dia) são objetos exportados e sempre alterados no lugar. Assim todos os módulos enxergam os mesmos valores sem precisar de getters.
- **O mundo é uma função, e não uma malha salva.** `groundAt(x, z)` e `snowBaseAt(x, z)` calculam relevo e neve em qualquer ponto. Só as escavações são guardadas (`snowField.js`), em pedaços de 64×64 criados sob demanda. Por isso um continente de 1.000 km cabe na memória e no save.
- **Origem flutuante.** Coordenadas de centenas de km perderiam precisão na placa de vídeo. Por isso tudo é desenhado relativo a `origin`, que acompanha o jogador. Use sempre `place(objeto, x, y, z)` com coordenadas do mundo.
- **Desacoplamento mundo → desenho.** O `snowField` avisa que a neve mudou por `onSnowChanged`, e o `terrainMesh` se inscreve nesse aviso. O mundo não importa nada de `render/`.
- **Plano B gráfico.** Se o shader da neve não compilar, o terreno troca para um material simples. Se os efeitos de pós-processamento não carregarem, o jogo desenha sem eles. Erros aparecem numa caixa vermelha na tela.

### Como acrescentar coisas

- **Novo item na loja:** adicione em `config/catalog.js`, mostre em `renderShop()` e trate a compra em `buy()` (ambos em `ui/shop.js`).
- **Novo veículo:** uma entrada em `VEHICLES` (atributos) e um ramo em `buildVeh()` (`render/vehicleModels.js`). A frente do modelo fica em -z, e `seat` é a posição da câmera.
- **Novo tipo de decoração:** monte a geometria com `merge([...])`, crie o `InstancedMesh` em `D` e espalhe com `scat(...)` dentro de `regenDecor()` (`render/decor.js`).

## Idle: economia, offline e prestígio

- **Todos os números da economia** ficam em `config/catalog.js` (`TOOLS`, `SLEDS`, `VEHICLES`, `FLEET`,
  `DECORATIONS`, `UPGRADES`, `PRESTIGE`, `OFFLINE`). As fórmulas estão em `game/economy.js`.
- **Curva:** foi ajustada com o simulador `scripts/balance.mjs` (na raiz do site), que usa estes mesmos
  arquivos. Rode `npm run balance` depois de mexer em qualquer preço. Metas atuais, conferidas também por
  `npm run test:unit`: compras a cada poucos segundos e nenhuma pausa maior que 90 s nos primeiros 15 min,
  e o primeiro novo inverno entre 20 e 45 min.
- **Offline:** o save guarda a hora (`lastSavedAt`). Ao abrir o jogo, ou ao voltar de outra aba, a frota e a
  fábrica produzem o tempo de ausência (até `OFFLINE.hours`) com as mesmas taxas do jogo aberto
  (`idleProduction` em `economy.js`). Escavar à mão não conta.
- **Novo inverno:** cristais = ⌊`k` · √(ganho na temporada / `min`)⌋; cada cristal dá +`bonus` de renda.
  Ficam `crystals`, `prestiges`, `totalEarned` (veja `KEEP_ON_PRESTIGE` em `game/state.js`).
- **Save:** formato `{ v, t, s, f2, c2 }`. Ao mudar o formato, suba `SAVE_VERSION` e acrescente a conversão
  em `migrate()` (`game/persistence.js`). A cópia de segurança (`continenteNevado.v1.bak`) guarda só a economia.
