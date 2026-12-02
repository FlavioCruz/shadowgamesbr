# Continente Nevado

Jogo incremental em primeira pessoa: um continente de 1.000 × 1.000 km coberto por 1,7 milhão de km³ de neve. Você escava, leva a neve até a fábrica, vende bonecos de neve e compra ferramentas, veículos e ajudantes que cavam sozinhos.

Três modos (escolhidos na tela inicial; cada um com o seu save):

- **Infinito:** o continente inteiro, sem fim, com novos invernos e Cristais de Gelo.
- **Níveis:** 10 lugares (`config/levels.js`), cada um com mapa próprio: chão, relevo e limites do tema. A neve
  passa no máximo 2 m da altura da partida (`TOP_MAX` em `world/level.js`); o resto do volume fica num fundo
  afundado no formato do tema (rampa e piso plano nos lugares construídos, vale, bacia, planície e calhas nos naturais)
  (`world/level.js`) e o cenário (`render/levelScene.js`), com a fábrica pequena na borda sul. Limpar 99,5% da
  neve conclui o nível (`game/levelProgress.js`, que mede a neve no próprio terreno). Cada nível libera mais
  equipamento na loja e multiplica o dinheiro dos seguintes. Não neva e os buracos do nível inteiro são salvos, comprimidos.

## Como rodar

Este jogo faz parte do site shadowgames. Na raiz do projeto rode `npm run dev` e abra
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
    mode.js           modo de jogo (Infinito ou Níveis), pelo endereço ou pelo último jogado
    levels.js         os 10 níveis: tamanho, profundidade e o que cada um libera
    areas.js          nomes: camadas da neve, regiões do continente, áreas de cada mapa
  world/              o mundo como dados, sem gráficos
    terrain.js        relevo do chão e espessura natural da neve; volume total
    snowField.js      o que foi escavado (camadas esparsas), desmoronamento, neve solta e desabamentos, rastros
    level.js          modo Níveis: mapa de cada nível (área, neve, relevo, chão do tema, limites)
    ice.js            formações de gelo em pedaços: onde ficam, golpes, colunas que caem, o que foi quebrado
  game/               regras do jogo
    state.js          estado salvo + jogador, veículo e câmera
    economy.js        produção da fábrica, preços, venda e renda
    persistence.js    salvar/carregar no localStorage (versão, cópia de segurança, migração)
    offline.js        ganhos com o jogo fechado ou a aba em segundo plano
    weather.js        nevascas (só no Infinito)
    levelProgress.js  modo Níveis: neve que falta (por área), estruturas da base afinando o nível, nível limpo
    iceGame.js        golpes no gelo, pedaços soltos e coleta, achados congelados, veículos triturando
    areas.js          marcos: região nova, camada nova, área do mapa limpa
    feel.js           tremor da câmera e lascas
    player.js         andar, afundar, pular, colidir, pegadas
    vehicleControl.js entrar, sair, chamar e dirigir veículos
    digging.js        escavar a pé e com veículos
    helpers.js        ajudantes: cada um anda até a neve, cava até encher a bolsa e leva para a fábrica
    actions.js        voltar à base, teletransportar, vender, recomeçar, novo inverno (prestígio)
    simulation.js     ordem de tudo o que acontece em um quadro
  net/
    transport.js      conexões entre navegadores (PeerJS/WebRTC): criar sala com código e entrar
    session.js        a sala: o que é de todos e de cada um, escavações, posições, compras, entrada e saída
  input/
    inputState.js     estado das teclas e do toque (lido pela simulação)
    bindings.js       liga teclado, mouse, toque e botões às ações
  render/             tudo o que é desenhado
    renderer.js       renderizador, cena, câmeras, luzes, pós-processamento
    origin.js         origem flutuante (precisão numa área de 1.000 km)
    materials.js      materiais e formas (reexporta a base 3D comum: src/shared/three/materials.js)
    terrainMesh.js    terreno em 7 anéis de detalhe + shader da neve
    sky.js            céu, sol, lua, estrelas, aurora, nuvens, ciclo de dia e noite
    decor.js          árvores, cercas, vilarejos, acampamentos, gelo (instanciados)
    base.js           fábrica, hangar, árvore de Natal, estátuas, estruturas da frota
    postos.js         postos de coleta
    vehicleModels.js  modelos 3D dos 12 veículos
    driver.js         motorista sentado no veículo do jogador
    fleet.js          os ajudantes no mundo (modelos, animação, a carga que levam)
    toon.js           visual de desenho (a implementação é a base 3D comum: src/shared/three/toon.js)
    lod.js            detalhe por distância (pinheiros aos milhares)
    backdrop.js       cordilheiras no horizonte
    levelScene.js     modo Níveis: o cenário de cada nível (casas, escola, lojas, porto, cabanas…)
    iceRender.js      gelo (material estilizado, rachaduras), pedaços, lascas, achados, neve desabando
    chests.js         baús enterrados
    snowman.js        modelo do boneco de neve
    viewmodel.js      braços e ferramentas animadas em primeira pessoa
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

- **Todos os números da economia** ficam em `config/catalog.js` (`TOOLS`, `SLEDS`, `VEHICLES`,
  `VEHICLE_UPGRADES`, `FLEET`, `DECORATIONS`, `UPGRADES`, `PRESTIGE`, `PERKS`, `OFFLINE`). As fórmulas
  estão em `game/economy.js`.
- **Nada tem teto** na economia principal: motor, linhas de produção, decorações (depois da 10ª vêm ✦1, ✦2…),
  Caçamba e Ferramenta dos veículos. Têm fim os itens do começo (ferramentas, trenós, botas, postos), o Motor
  dos veículos (velocidade máxima) e os ajudantes: até 5 de cada tipo (estruturas da base, 1), com a melhoria
  Velocidade (+20% por nível, 5 níveis ≈ 2,5×).
- **Ajudantes de verdade (2.6).** Cada ajudante anda pelo terreno (`game/helpers.js`): escolhe neve no anel
  do tipo em volta da fábrica, cava com `digAt` (os mesmos buracos do jogador), enche a bolsa, volta e
  descarrega no funil. A loja, o ganho offline e o simulador usam a estimativa `hUnitRate` (bolsa ÷ tempo da
  viagem); um teste confere que ela bate com a simulação. No multijogador só o anfitrião simula.
- **A regra que mantém tudo equilibrado.** Uma melhoria que multiplica a renda por *m* e cujo preço sobe
  *g* vezes por nível contribui com ln *m* / ln *g* para o crescimento. Se a soma passa de 1, a economia
  dispara; abaixo de 1, a renda cresce como uma potência do tempo, previsível. Motor (×1,1 por ×1,45), linhas
  (×2 por ×14) e decorações ✦ (×2 por ×20) ficam todos na mesma faixa, por isso a renda vem de
  várias fontes ao mesmo tempo (fábrica ~58%, valor do boneco ~28%, cristais ~15% em ordens de grandeza).
- **Fábrica × ajudantes.** A fábrica processa no máximo `facRate`. O que chega a mais fica no funil, e o botão
  **Vender funil** vende tudo de uma vez por 50% do preço de um boneco sem decoração.
- **Cristais (novo inverno):** possíveis = ⌊10 · (ganho total / R$ 4M)^0,2⌋; cada inverno dá os que faltam,
  e cada cristal soma +10% à renda. O expoente 0,2 vem de uma medida: com o bônus M, o ganho de uma temporada
  de duração fixa cresce como M⁴ (`node scripts/sim/elasticity.mjs`). Com cristais ∝ total^0,2, o ganho fica
  ∝ total^0,8 (< 1): cada temporada é um pouco mais longa que a anterior. Com √ (0,5) as temporadas
  encolhiam até menos de 1 minuto. **Se mudar preços, meça o γ de novo e ajuste o expoente** (≈ 0,8/γ).
- **Lembranças do inverno** (`PERKS`): benefícios de conforto liberados pelos cristais (vendedor desde o
  início, offline de 12 h/24 h, ferramentas iniciais, detector, teletransporte, moto). Não mudam a curva.
- **Simuladores** (na raiz do site): `npm run balance` (começo do jogo, 3 perfis) e `npm run balance:long`
  (várias temporadas seguidas, com novo inverno; `--detalhe N` mostra as compras da temporada N).
  `npm run test:unit` confere as metas: primeiro inverno entre 20 e 45 min, compras frequentes nos primeiros
  15 min, temporadas que não encolhem abaixo de 15 min nem passam de 1h30 e nenhuma linha com teto.
- **Offline:** o save guarda a hora (`lastSavedAt`). Ao abrir o jogo, ou ao voltar de outra aba, a frota, a
  fábrica e a exportação produzem o tempo de ausência (8 h, ou 12/24 h com as lembranças).
- **Save:** formato `{ v, app, t, s, f2, c2 }`. Ao mudar o formato, suba `SAVE_VERSION` e acrescente a
  conversão em `migrate()` (`game/persistence.js`). A cópia de segurança (`continenteNevado.v1.bak`) guarda
  só a economia.
