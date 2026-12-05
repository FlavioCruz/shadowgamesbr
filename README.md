# shadowgames

Site estático da shadowgames, feito com [Vite](https://vite.dev) e JavaScript puro:

| Página        | O que é                                                        |
| ------------- | -------------------------------------------------------------- |
| `/`           | Página inicial com um cartão para cada jogo                    |
| `/a-invicta/` | **A Invicta** (Three.js 0.128, TypeScript): mundo aberto no Porto em 3D, feito a partir do OpenStreetMap e do relevo do Copernicus — ruas, prédios com fachada, a Ponte Luiz I com os dois tabuleiros, o Douro, a pé ou de carro, de dia ou de noite, com mapa e viagem rápida |
| `/continente-nevado/` | **Continente Nevado** (Three.js 0.128): idle incremental em primeira pessoa |
| `/lasca-a-lasca/` | **Lasca a Lasca** (Three.js 0.128): incremental em primeira pessoa, fábrica de palitos de dente |
| `/bota-abaixo/` | **Bota-Abaixo** (Three.js 0.128, voxels): incremental de demolição — da marreta na sua rua ao raio orbital, equipes que demolem sozinhas (inclusive com o jogo fechado), dez etapas até a Antártida, um mapa-múndi que fica cinza e a Nova Terra |
| `/fratura/` | **Fratura** (Three.js 0.128): mineração manual em primeira pessoa numa lua, com refino e bancada |
| `/brigada-sombra/` | **Brigada Sombra** (canvas 2D): tiroteio de plataforma com mira no mouse, classes, história, bots e multijogador |
| `/ruina-arcana/` | **Ruína Arcana** (Three.js 0.128, voxels): bruxaria em 3D num mundo quase todo destrutível, história com cercos, bots, batalha de exércitos e multijogador (batalha ou cooperativo) |
| `/rali-de-terra/` | **Rali de Terra** (Three.js 0.128): rali em estradas de terra geradas por semente — lama que afunda e guarda os sulcos, cascalho, riachos e saltos, carros com suspensão por raio, freio de mão e batidas, trilha sonora sintetizada; campeonato, contra o relógio com fantasma, corrida rápida e multijogador |
| `/implosao/` | **Implosão** (Three.js 0.128, voxels): quebra-cabeça de demolição — poucas cargas, o atraso de cada uma e o prédio desaba de verdade (peso por material, tombar, esmagar); 10 fases com estrelas e um modo livre |
| `/bordada/` | **Bordada** (Three.js 0.128, voxels): batalhas navais com navios de blocos — rombos que alagam, mastros que caem, paiol que explode, vento e abordagem. Campanha de corsário com estaleiro, batalha rápida e multijogador em dois times |
| `/fortim/` | **Fortim** (Three.js 0.128, voxels): construção e defesa — de dia junta material e constrói o forte, à noite os Ocos atacam o Coração; o que fica sem apoio desaba. Campanha de 10 noites, sem fim, livre e cooperativo (até 4) |
| `/patrulha-do-canion/` | **Patrulha do Cânion** (canvas 2D): arcade no estilo River Raid |
| `/cinturao-perdido/` | **Cinturão Perdido** (canvas 2D): arcade no estilo Asteroids |
| `/invasao-xarn/` | **Invasão Xarn** (canvas 2D): arcade no estilo dos invasores do espaço |
| `404.html`    | Página de “não encontrado” com link para a inicial             |

A inicial agrupa os jogos por **categoria** (Mundo aberto, Incrementais, Exploração, Ação, Naves de fliperama), com botões de filtro que guardam a
escolha no endereço (`/#naves`); cada jogo diz a sua em `games.config.js` (`category`) e a tela de cada jogo
sugere os outros da mesma categoria ("Jogos parecidos", montado no build pelo marcador `<!--SIMILAR:<slug>-->`).

Os três jogos de arcade usam os mesmos caças (Gládio, Vespa, Flecha e Sabre, inspirados em caças famosos de
Star Citizen, com desenho próprio) contra os Xarn e os Piratas. Cada um guarda o caça escolhido e os 5
melhores resultados em `arcade.<slug>`, e o som ligado/desligado em `arcade.settings`. O Lasca a Lasca guarda o
progresso em `lascaALasca` (com a versão do formato; `meta` é o que passa de uma rodada para a outra no
reflorestamento), o som e o volume em `lascaALasca.som` e as configurações (sensibilidade, gráficos) em
`lascaALasca.config`. O Fratura guarda o progresso em `fratura` (depósito, receitas, mochila, rochas quebradas),
o som em `fratura.som` e as configurações em `fratura.config`. A Brigada Sombra guarda tudo em `brigadaSombra`
(XP e kits de cada classe, missões da história, escolhas das partidas, configurações e estatísticas) e o id do
navegador no multijogador em `brigadaSombra.me`. A Ruína Arcana guarda tudo em `ruinaArcana` (experiência de cada
escola de magia, as seis magias da varinha, roupas e armaduras, missões, escolhas da arena, configurações e
estatísticas) e o id do
navegador no multijogador em `ruinaArcana.me`; `/ruina-arcana/?modo=livre` (ou `bots`, `multi`) abre direto no modo.
O Rali de Terra guarda tudo em `raliDeTerra` (campeonato em andamento, recorde e fantasma de cada etapa, escolhas e
configurações) e o id do multijogador em `raliDeTerra.me`.
A Invicta guarda as definições (volume, distância de visão, resolução, rato, FPS e o último lugar de partida)
em `aInvicta.v1`.
O Implosão guarda as estrelas de cada fase e as configurações em `implosao`.
O Bota-Abaixo guarda tudo em `botaAbaixo` (dinheiro, prédios postos abaixo, equipes, ferramentas, melhorias, Terras
inteiras, configurações e a hora em que você saiu, para as equipes trabalharem enquanto isso).
A Bordada guarda tudo em `bordada` (campanha: missões, ouro, navios e melhorias do estaleiro; escolhas da batalha
rápida e do multijogador, configurações e estatísticas) e o id do multijogador em `bordada.me`.
O Fortim guarda o perfil em `fortim` (nome, cor, configurações, estatísticas e recordes do modo sem fim), a campanha em
andamento em `fortim.campanha` (gravada a cada amanhecer, com o que mudou no mundo) e o id do multijogador em `fortim.me`.

O progresso fica no `localStorage` do navegador. No Continente Nevado, o modo Infinito usa a chave `continenteNevado.v1` (a
mesma da versão original do jogo), então quem já jogava não perde nada; o modo Níveis usa
`continenteNevado.niveis.v1` e o Multijogador `continenteNevado.multi.v1` (a sala, no navegador de quem hospeda;
o nome e o id do jogador ficam em `continenteNevado.jogador`). O último modo jogado fica em
`continenteNevado.modo` e o endereço `/continente-nevado/?modo=niveis` (ou `?modo=multi`) abre direto no modo.

### Multijogador e servidor

O site continua 100% estático. As salas usam WebRTC (pacote `peerjs`): quem cria a sala é o anfitrião e os
outros se conectam direto a ele. O servidor público e gratuito do PeerJS só apresenta os navegadores pelo
código (algumas mensagens por conexão); depois, cada jogador troca ~1 KB/s com o anfitrião, que repassa ~3–4
KB/s para cada um. Limites: a sala fecha quando o anfitrião sai, e em ~10–15% das redes (algumas 4G e redes
corporativas) a conexão direta falha sem um servidor TURN. Para um servidor próprio (WebSocket num
Cloudflare/PartyKit ou numa VPS), basta outra implementação de `net/transport.js`.

Os jogos Jardim Nevado (3D e 2D) saíram do site, mas continuam no histórico do git
(commit `c5906df` e anteriores), caso queira trazê-los de volta.

---

## Rodar no computador

Precisa do [Node.js](https://nodejs.org) 20.19 ou mais novo.

```bash
npm install        # instala as dependências (uma vez só)
npm run dev        # servidor de desenvolvimento: http://localhost:5173
npm run build      # gera o site final na pasta dist/
npm run preview    # serve a pasta dist/ em http://localhost:4173
```

### Testes

Com o `npm run preview` rodando em um terminal, em outro:

```bash
npx playwright install chromium   # só na primeira vez
npm test
```

O teste (`tests/smoke.mjs`) abre as páginas em tamanho de desktop e de celular, confere que não há erros
no console, joga um pouco do Continente Nevado (cava, abre a loja e troca as abas), testa a volta depois
de horas fora (ganhos offline) e o novo inverno (prestígio), o aviso de “sem WebGL”, a 404, cada página
em inglês, espanhol, francês e italiano (sem texto faltando) e todos os links internos. Os screenshots ficam em
`tests/screenshots/`.

### Testes de unidade e balanceamento

```bash
npm run test:unit   # números (1.25K, 4.80M…), save, ganhos offline, prestígio, a curva do Continente Nevado e as traduções
npm run typecheck   # confere os tipos do código em TypeScript (A Invicta e o gerador dos mapas)
npm run balance     # resumo da curva do Continente Nevado em 3 perfis de jogador (ativo, meio-termo, idle)
npm run balance:long # várias temporadas seguidas, com novo inverno (onde a progressão trava?)
npm run balance:niveis # modo Níveis: quanto tempo leva para limpar cada um dos 10 níveis (-- --multi: a sala com 1 a 4 jogadores)
```

O simulador (`scripts/balance.mjs`) usa os próprios arquivos do jogo; veja o README em
`src/games/continente-nevado/` para as metas e como ajustar os preços.

### Mapas das cidades (A Invicta)

Os jogos de cidade usam o mesmo motor (`src/cidade/`) e o mesmo gerador (`pipeline/cidade/`); cada cidade é um
ficheiro de configuração (`pipeline/cidades/<cidade>.ts` para o gerador, `src/games/<jogo>/cidade.ts` para o
jogo). Para gerar um mapa (com o Node 22.18 ou mais novo, que roda o TypeScript direto):

```bash
npm run mapa:piloto                                  # o Porto, zona piloto (Baixa, Ribeira, Sé e Gaia; os testes usam-na)
node pipeline/cidade/build.ts porto completo         # o Grande Porto
node pipeline/cidade/build.ts rio zona-norte         # o Rio: de Vila Isabel ao Méier e ao Jacarezinho
node pipeline/cidade/build.ts rio centro             # o Rio: a Zona Norte e o Centro
node pipeline/cidade/download.ts porto completo      # só baixa e recorta os dados
node scripts/publicar-mapas.mjs --push               # publica no ramo "mapa" as escalas que os jogos usam
```

O OpenStreetMap vem dos extratos da Geofabrik (Portugal, Sudeste do Brasil), recortados localmente por
`pipeline/osm_extract.py` (precisa de `python -m pip install osmium`); sem extrato configurado, vem do Overpass.
No Rio, os prédios que faltam no OSM vêm do Overture Maps (`python -m pip install overturemaps`). O relevo é o
Copernicus GLO-30. Os dados baixados ficam em `pipeline/cache/<cidade>/` e os extratos em `pipeline/cache/osm/`
(fora do git). A saída vai para `public/<jogo>/<escala>/`,
também fora do main: os mapas vivem no ramo `mapa` (um commit só, substituído a cada publicação) e o deploy
copia-o para `public/` antes do build. Cada bloco tem 500 m de lado e é um `chunk_X_Z.bin` comprimido com gzip
(o formato está em `src/cidade/data/format.ts`): o terreno, as vias, as árvores, os postes, as pontes e as
**plantas** dos prédios, que o jogo monta num worker (`src/cidade/gen/`). O `manifest.json` lista os blocos, os
lugares de partida e os bairros, e o `map.bin` é o mapa visto de cima. `npm run test:a-invicta` confere o
formato e os dados gerados (os dois tabuleiros da Luiz I, o leito do rio por baixo, o tamanho total).

### Vitrine de modelos (desenvolvimento)

`npm run dev` e abra http://localhost:5173/dev/vitrine.html para ver cada veículo girando, com rodas,
esteiras, braços e motorista animados (`?v=<id>` escolhe o veículo, `&a=0.7` fixa o ângulo, `&z=1.5` afasta
a câmera, `&driver=0` tira o motorista). A vitrine não vai para o site publicado.

### Imagens

`npm run assets` (com o preview rodando) gera de novo:

- `public/og/*.png`: imagens de compartilhamento (Open Graph) de 1200×630;
- `public/img/*.jpg`: miniaturas dos cartões da inicial, capturadas dos próprios jogos.

`npm run assets -- --og` gera só as imagens OG e não precisa do preview.

---

## Estrutura

```
index.html, 404.html          páginas do site
<slug>/index.html             página de cada jogo
games.config.js               lista de jogos com a versão de cada um (vira páginas no build e cartões na inicial)
vite.config.js                base path, várias entradas, troca de {{SITE_NAME}}/{{VERSION}}/{{VERSION:<slug>}}/{{SITE_URL}}/{{BASE}}
scripts/                      imagens (make-assets) e simulador de balanceamento (balance)
tests/                        teste no navegador (smoke) e testes de unidade (unit, arcade, lasca, fratura, brigada, ruina, fortim, bordada, implosao, rali, bota-abaixo, a-invicta, i18n)
public/                       arquivos copiados como estão (favicon, og, img)
src/home/                     JS e CSS da inicial
src/shared/                   CSS do site, neve decorativa, 404, versões
src/shared/arcade/            base comum dos jogos de arcade (ver "Jogos de arcade" abaixo)
src/shared/three/             base 3D comum (ver "Base 3D comum" abaixo)
src/shared/format.js, noise.js, dom.js   números (1.25K, 4.80M…), ruído e ajudantes de DOM usados por todos
src/shared/net/rooms.js       salas do multijogador (PeerJS, STUN e o TURN da Metered), comuns ao Continente, à Brigada, à Ruína, ao Fortim, à Bordada e ao Rali
src/shared/voxel/             motor de voxels comum (Ruína Arcana, Fortim, Bordada, Implosão, Bota-Abaixo): mundo em pedaços de 32³, gerador de terreno,
                              destruição e apoio, o peso e o desabamento (load.js, collapse.js), pedaços que caem, fogo, água, física de quem anda, malha gulosa num
                              worker (workers de todos), shaders dos materiais, céu com dia e noite, efeitos, controles
                              e a fotografia do que mudou no mundo (salvar e entrar no meio de uma partida)
src/games/lasca-a-lasca/
  main.js, game.js  confere o WebGL e liga tudo (modos, a pé, veículos, fábrica, placar)
  config.js, economy.js, state.js   catálogo e números, fórmulas, save
  world/            terreno e floresta (pura e testável: árvores, mira, queda, rebrota e as douradas)
  game/             controles, jogador, veículos, loja, ajudantes (crew.js) e progresso (conquistas, metas,
                    árvores douradas e reflorestamento: progress.js)
  render/           cena, chão, floresta, modelos, mãos, partículas, ajudantes (crewView.js), gráficos
  ui/               placar, loja, telas, configurações e estatísticas
src/games/ruina-arcana/
  main.js, game.js  confere o WebGL e liga tudo (telas, câmera em terceira pessoa, mira, modos, HUD)
  config/           magias e escolas, criaturas e dificuldade, mapas, história, níveis (o mundo de voxels, o
                    gerador e a destruição ficam em src/shared/voxel/)
  core/             personagens, física do bruxo, magias, inteligência (inimigos, invocações e bots, com
                    caminho por A*), a partida (arena) e a missão (história)
  render/           cena e céu, malha gulosa dos pedaços (num worker), shaders dos materiais, horizonte,
                    bonecos e efeitos (estilhaços, partículas, chamas, luzes do fogo, pedaços soltos)
  net/              sala e sincronização (o anfitrião é o dono do mundo e manda as mudanças)
  ui/               HUD, grimório e a tela do multijogador
  HISTORIA.md       a história (rascunho para refinar)
src/games/rali-de-terra/
  main.js, game.js  telas, campeonato, contra o relógio, corrida rápida, controles (teclado, controle, toque),
                    câmera de perseguição, som do motor e dos pneus, painel e minimapa
  music.js          a trilha (sequenciador WebAudio: as duas músicas compostas e os instrumentos sintetizados)
  config/stages.js  as seis etapas (semente e o que tem em cada uma), carros, rivais, pontos, dificuldade
  world/track.js    a etapa: relevo, estrada (curva suave, aplainada e inclinada), pisos, riachos, saltos,
                    portões, árvores e pedras (puro e testável)
  core/             o carro (corpo rígido com suspensão por raio, pneus de piso solto, lama que afunda e cava
                    sulcos, batidas entre carros) e a corrida (grid, portões em ordem, voltas, posições, IA, fantasma)
  render/           texturas pintadas na hora, chão (terreno, estrada, lama que deforma), cenário (água, serras,
                    árvores, capim, público, portões, largada), carros, partículas e marcas de pneu
  net/              sala (session.js) e a corrida (race.js: cada um dirige o seu, o anfitrião repassa)
src/games/implosao/
  main.js, game.js  telas, câmera em órbita, pôr/tirar cargas com clique ou toque, atraso, contagem, resultado
  config/levels.js  as 10 fases (prédio, área, vizinhos, cargas e meta), as cargas e o modo livre
  world/            o canteiro (prédio de concreto e tijolo velho, vizinhos, área) e o peso (alcance de cada
                    material a partir de um apoio e o tombar quando o centro de massa sai da base)
  core/             a demolição: cargas em sequência, a dobradiça (tombar para o lado do corte), o esmagamento
                    dos andares, o entulho que escorre e a conta das estrelas
src/games/bota-abaixo/
  main.js, game.js  telas, a obra (câmera em órbita, ferramentas com clique ou segurando), loja, mapa, volta
                    depois de um tempo fora, vitória e Nova Terra
  config/economy.js as etapas (da sua rua à Antártida), equipes, ferramentas, melhorias e quanto paga cada coisa
  core/             as contas (economy.js: etapas, equipes, compras, o tempo passando, Nova Terra) e a obra
                    (site.js: as ferramentas, o desabamento e a conta de cada prédio)
  world/            o quarteirão de cada tema (casas, prédios, torres, cidade antiga, estação polar) e o mapa-múndi
                    (contornos dos continentes e a ordem em que cada lugar vai abaixo)
  render/           a cidade em volta (some conforme as equipes avançam), as ferramentas na obra e o globo
src/games/bordada/
  main.js, game.js  telas, campanha e estaleiro, batalha rápida, câmera em volta do navio, mira na água,
                    comandos (pano, leme, bordadas, munição, conserto, abordagem, ordens), objetivos
  config/           navios, munições, melhorias, dificuldade, missões e os mares
  world/            os navios em voxels (casco, convés, portinholas, mastros, velas, paiol) e o mar (ilhas,
                    palmeiras e fortes costeiros com canhões)
  core/             o navio (vento, leme, flutuação pelo volume do porão, rombos, bombas, adernar, afundar,
                    mastros que caem), a batalha (balística, colisões, fortes, abordagem, rendição) e os capitães
  render/           o mar (as mesmas ondas da flutuação, espuma, brilho) e o desenho de cada navio
  net/              sala (session.js) e a batalha em dois times (battle.js: o anfitrião roda tudo)
  ui/hud.js         estado do navio, vento, recarga, munição, lista dos navios e a mira
src/games/fortim/
  main.js, game.js  telas, câmera, mira, prévia da peça, dia e noite no céu, eventos, salvar a campanha
  config/           recursos, peças e o apoio de cada material, Ocos e as noites, melhorias da Oficina, mapas
  world/            o mapa (clareira do Coração, minério, fendas), apoio das construções (o que passa do
                    limite desaba) e o caminho dos Ocos (contornam ou arrombam)
  core/sim.js       a partida sem tela (pura e testável): jogadores, ações, Ocos, balistas, projéteis,
                    pólvora, Coração, ondas e o ciclo do dia
  render/           bonecos, Ocos, Coração, balista e a prévia da construção
  net/              sala (session.js) e cooperativo (coop.js: o anfitrião é o dono do mundo)
  ui/hud.js         HUD e o canvas por cima (barras, números, setas)
src/games/fratura/
  main.js, game.js  confere o WebGL e liga tudo (mirar, laser, feixe trator, posto, bancada, placar)
  config.js         minérios, rochas, laser, receitas da bancada, mapa e jogador
  mining.js         a mineração sem tela (puro e testável): carga, faixa certa, fratura, sobrecarga,
                    fragmentos, refinaria (fila com tempo), peças, ordens de serviço (níveis) e equipamento
  state.js          save
  world/            terreno (dunas, crateras e as crateras das rochas que estouram) e as rochas (posição,
                    tipo, minério, mira, o que volta e o que some de vez)
  game/             controles e jogador
  render/           cena (céu, planeta), chão (com blocos detalhados nas crateras), rochas, posto,
                    ferramenta e feixes, efeitos, gráficos
  ui/               placar, bancada, telas
src/games/brigada-sombra/
  main.js, game.js  telas, laço e as três formas de jogar (história, contra bots, multijogador)
  HISTORIA.md       a história da campanha, os personagens e as missões (para ir refinando)
  config/           classes, armas, especialização (50 níveis), mapas em ASCII, história e inimigos
  core/             a simulação sem tela (pura e testável): blocos, física, movimento, combate, soldados,
                    navegação e cérebro dos bots, inimigos e chefes, regras das arenas e das missões
  net/              sala (session.js) e sincronia da partida (sync.js)
  render/           canvas 2D: câmera, fundos, blocos, soldados e inimigos, efeitos
  ui/               arsenal (kits e especialização), escolha de classe e painel da partida
src/games/patrulha-do-canion/ src/games/cinturao-perdido/ src/games/invasao-xarn/
  main.js          o jogo para a base de arcade (controles, ajuda, inimigos, botões de toque)
  config.js        todos os números do jogo
  run.js           uma partida: as regras
  …                o que é só daquele jogo (cânion, rochas, formação…), separado e testável
  CHANGELOG.md     histórico de versões do jogo
src/cidade/                      motor dos jogos de cidade (TypeScript), o mesmo para todas as cidades
  city.ts, game.ts  o que muda de uma cidade para outra (City) e o jogo que liga tudo (menu, viagem, a pé e de
                    carro, mapa, hora, ganchos de teste)
  data/             projeção (geo.ts: graus para metros, blocos de 500 m) e formato dos blocos e do mapa
  gen/              o gerador partilhado com o Node: monta os prédios a partir das plantas (num worker)
  world/            o chão para andar e conduzir, a montagem de cada bloco, o carregar/descartar à volta do
                    jogador, instâncias, trânsito e transportes, interiores
  render/           shaders (prédios, terreno, ruas, água, céu), luz, sombras, pós-processamento, texturas,
                    modelos (árvores, candeeiros, carros, veículos, pormenores, interiores)
  play/             teclado e rato, quem anda, o carro e a câmara de perseguição
  ui/               mapa e minimapa
src/games/a-invicta/             o Porto: cidade.ts (a configuração), main.ts, i18n.ts, style.css
pipeline/cidade/                 gerador dos mapas das cidades (Node, TypeScript): baixa o OSM e o relevo, monta o
                                terreno (com os perfis das ruas e as cabeceiras das pontes), ruas, plantas dos
                                prédios, pontes e túneis, árvores e o mapa visto de cima, e grava os blocos
pipeline/cidades/                uma configuração por cidade (porto.ts…)
src/games/continente-nevado/
  boot.js          testa o WebGL, prepara o THREE global e carrega o jogo
  three-global.js  monta a variável global THREE a partir do npm (ver abaixo)
  main.js, config/, core/, world/, game/, input/, render/, ui/   código do jogo
  README.md        arquitetura do jogo (escrita pelo autor)
  CHANGELOG.md     histórico de versões do jogo (as anteriores à 2.7.0 do site estão no CHANGELOG da raiz)
.github/workflows/deploy.yml  deploy automático no GitHub Pages
```

---

## Publicar no GitHub Pages

O workflow `.github/workflows/deploy.yml` faz o build com Node 20 e publica com `actions/deploy-pages`
a cada `push` na branch `main`. Ele descobre sozinho o endereço do site, então o mesmo arquivo serve para:

- **`usuario.github.io`** (repositório chamado exatamente `usuario.github.io`): site na raiz, base `/`;
- **qualquer outro nome de repositório** (ex.: `jogos`): site em `usuario.github.io/jogos/`;
- **domínio próprio** configurado no Pages: site na raiz do domínio.

### Passo a passo (organização da shadowgames)

O endereço no github.io é sempre o nome da conta ou organização: `https://NOME.github.io/`.
Como `shadowgames` já pertence a outra organização no GitHub, use uma variação livre
(ex.: `shadowgames-br`). Abaixo, troque `NOME` por ela.

1. **Crie a organização** (grátis): no GitHub, clique na sua foto → **Your organizations** →
   **New organization** → plano **Free**. Em *Organization name*, digite `NOME`; em *This organization
   belongs to*, escolha *My personal account*.
2. **Crie o repositório** dentro da organização: **New repository**, dono `NOME`, nome exatamente
   **`NOME.github.io`**, visibilidade **Public**, e **não** marque README, .gitignore nem licença
   (o repositório precisa nascer vazio).
3. **Envie o projeto** (nesta pasta):
   ```bash
   git remote add origin https://github.com/NOME/NOME.github.io.git
   git push -u origin main
   ```
   Na primeira vez o Windows abre uma janela para entrar na conta do GitHub (Git Credential Manager).
4. No repositório, abra **Settings → Pages** e, em **Build and deployment → Source**, escolha **GitHub Actions**.
5. Vá na aba **Actions**: o workflow “Deploy no GitHub Pages” vai rodar (se ele rodou antes do passo 4 e
   falhou, clique nele e use **Re-run all jobs**). Em 1 a 2 minutos o site está em `https://NOME.github.io/`.

Se preferir usar uma conta pessoal em vez de organização, é igual: o repositório se chama
`SEU-USUARIO.github.io` e o site fica em `https://SEU-USUARIO.github.io/`.

Depois disso, cada `git push` na `main` publica de novo sozinho.

### Testar localmente com um subcaminho

```bash
BASE_PATH=/jogos/ npm run build
npm run preview          # abra http://localhost:4173/jogos/
PREVIEW_URL=http://localhost:4173/jogos/ npm test
```

(No PowerShell: `$env:BASE_PATH='/jogos/'; npm run build`. No Git Bash do Windows, coloque
`MSYS_NO_PATHCONV=1` antes do comando; sem isso o Git Bash transforma `/jogos/` em um caminho
`C:/Program Files/Git/...`.)

---

## Versões e publicação

**Cada jogo tem a sua versão**, e o site tem outra:

- **Jogos:** o campo `version` de cada jogo em `games.config.js` (a fonte única). Cada jogo tem o próprio
  histórico em `src/games/<slug>/CHANGELOG.md`. A versão aparece no cartão da inicial, na tela do jogo e (no
  Continente Nevado) na loja, na caixa de erros e no save. No código: `gameVersion('<slug>')` (de
  `src/shared/version.js`); nos HTML: `{{VERSION:<slug>}}`.
- **Site:** o `"version"` do `package.json`, no rodapé da inicial, com histórico no `CHANGELOG.md` da raiz
  (mudanças do site: página inicial, base de arcade, deploy, jogos que entram ou saem). Até a 2.6.0, site e
  Continente Nevado tinham uma versão só; por isso o histórico antigo do Continente está no da raiz.

Todas seguem `MAIOR.MENOR.CORREÇÃO` (correção 0.1.0 → 0.1.1; novidade → 0.2.0; quebra → 1.0.0). Jogo novo
começa na 0.1.0.

Não confunda com o `SAVE_VERSION` em `game/persistence.js`: esse é a versão do **formato** do save e só
muda quando a estrutura do save muda (com uma conversão em `migrate()`).

Para publicar:

1. Escreva o que mudou no CHANGELOG do jogo (e no da raiz, se o site mudou).
2. Suba a versão do jogo em `games.config.js` (e a do site no `package.json`, se for o caso).
3. Rode os testes (`npm run test:unit`, e `npm run build` + `npm run preview` + `npm test`).
4. Faça o commit e crie uma tag por versão que mudou: `<slug>-vX.Y.Z` para jogos (ex.:
   `cinturao-perdido-v0.2.0`) e `vX.Y.Z` para o site.
5. Envie o código e as tags: `git push --follow-tags` (ou `git push origin main --tags`). O GitHub publica sozinho.

**Saves de todas as versões continuam funcionando.** Em `tests/fixtures/` há saves reais, gravados pelo
código de cada versão (o jogo original, a v1.0.0, a v1.1.0…), e `npm run test:unit` confere que a versão
atual carrega todos sem perder dinheiro, compras, frota, veículos, postos, baús nem buracos escavados.
A cada versão que mexer no save, guarde também um save dela (com o `npm run preview` rodando):

```bash
node scripts/make-save-fixture.mjs http://localhost:4173/continente-nevado/ tests/fixtures/save-vX.Y.Z.json
```

e acrescente o nome na lista de `tests/unit.mjs` (seção "retrocompatibilidade").

---

## Trocar o domínio

**Usar um domínio próprio (ex.: `shadowgames.gg`):**

1. No seu provedor de domínio, crie os registros DNS que o GitHub pede:
   - domínio raiz: registros `A` para `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`;
   - ou um subdomínio (`www`, `jogos`…): registro `CNAME` apontando para `SEU-USUARIO.github.io`.
2. No GitHub, em **Settings → Pages → Custom domain**, digite o domínio e salve. Marque **Enforce HTTPS**
   quando a opção aparecer (pode levar alguns minutos).
3. Rode o workflow de novo (**Actions → Deploy no GitHub Pages → Run workflow**). Ele lê o domínio novo e
   ajusta sozinho o base path (`/`) e as URLs das tags Open Graph.

Não precisa de arquivo `CNAME` no projeto: com deploy por GitHub Actions o domínio fica só nas configurações.

**Mudar de repositório ou de nome:** basta fazer o push no repositório novo; o workflow recalcula o caminho.

**Outro host no futuro (Netlify, Vercel, Cloudflare Pages):** comando de build `npm run build`, pasta de saída
`dist`, e variáveis `BASE_PATH=/` e `SITE_URL=https://seu-endereco/`. Os três servem a `404.html` da raiz
automaticamente.

---

## Jogos de arcade

Os três jogos de arcade (2D, canvas) dividem uma base em `src/shared/arcade/`; cada jogo só escreve as
próprias regras. A base segue as ideias do *Clean Code*: funções pequenas com nomes que dizem o que fazem,
números com nome em `config.js` (nada de número mágico no meio do código), cada módulo com uma responsabilidade
e a lógica separada do desenho (por isso dá para simular partidas inteiras em `tests/arcade.mjs`, sem navegador).

| Módulo | Responsabilidade |
| --- | --- |
| `runner.js` | a "máquina": liga tudo a um jogo e cuida do ciclo menu → jogo ⇄ pausa → fim de jogo |
| `kit.js` | o que toda partida tem: pontos, vidas, escudo, tiros, explosões, renascer e fim de jogo |
| `loop.js`, `screen.js` | laço com passo fixo (120 Hz); canvas com tamanho lógico, nítido em qualquer tela |
| `input.js`, `touch.js` | ações (`left`, `fire`…) vindas do teclado, de um controle ou dos botões de toque |
| `fighters.js`, `factions.js`, `designs.js` | os 4 caças do jogador, os inimigos (Xarn e Piratas) e os desenhos vetoriais deles |
| `sprites.js`, `effects.js`, `weapons.js` | desenho das naves (com cache), partículas, estrelas, tremor, tiros |
| `pilot.js`, `storage.js`, `audio.js`, `ui.js` | vidas e escudo, recordes no navegador, sons sintetizados, telas (menu, placar, pausa) |

Um jogo de arcade é um objeto passado para `startArcade()` (ver o comentário no topo de `runner.js`):
`slug`, `view` (tamanho lógico), `help` e `foes` (para o menu), `touch` (botões de toque) e
`createRun(env)`, que devolve a partida com `update(dt)`, `render(ctx, time)`, `hud()`, `over` e `score`.
Para criar outro, copie a pasta de um deles, troque as regras em `run.js` e os números em `config.js`, e siga
os passos abaixo.

---

## Base 3D comum

Os jogos 3D (Continente Nevado e Lasca a Lasca) dividem uma base em `src/shared/three/`: o THREE global
(`three-global.js`), os materiais e o vocabulário de formas para montar modelos (`materials.js`: `B`, `SP`,
`CY`, `CO`, `RB`, `merge`…), o visual de desenho (`toon.js`: luz em faixas, luz de recorte e contornos) e as
árvores de ilustração (`trees.js`: pinheiros em camadas, com ou sem neve, e árvores de copa em tufos). No
Continente, os arquivos antigos (`render/materials.js`, `render/toon.js`, `core/format.js`…) só reexportam a base.
O Lasca a Lasca também reaproveita da base de arcade os controles por ação, o save versionado e o som sintetizado.

O balanceamento do Lasca a Lasca tem simulador próprio (`npm run balance:lasca`): um jogador ativo que compra o
que se paga mais rápido, usando os números e fórmulas do jogo (com os ajudantes, as conquistas e as metas).
`tests/lasca.mjs` confere a curva (canivete no primeiro minuto e meio, machado entre 5 e 20 min, o primeiro
veículo depois da motosserra e antes de 1 h, o primeiro ajudante nos primeiros 15 min…).

---

## Monitoramento (Sentry)

O site publicado manda para o Sentry (organização `shadowgames`, projeto `shadowgames-web`) os erros, alguns
logs e medidas de desempenho, para investigar problemas em aparelhos de verdade. No `npm run dev` e nos
testes em localhost nada é enviado (`?telemetria` no endereço liga, para conferir localmente).

- `src/shared/telemetry.js` é a parte leve, importada por cada página: `startTelemetry({ game })`, `log()`,
  `reportError()`, `timing()`, `tag()`, `tagGpu()` e `frameMeter()`. O SDK (`telemetry-sentry.js`) vem num
  pedaço separado, baixado em paralelo; o que acontecer antes de ele chegar fica guardado e é enviado depois.
- O que vai: erros com a pilha e os últimos passos (inclusive os avisos e erros do console), o rastro da
  abertura da página com as Web Vitals (20% das visitas), a gravação da sessão só quando há erro, e as medidas
  dos jogos: tempo até o primeiro quadro, tempo médio e pior quadro, FPS e travadas a cada 30 s, tempo para
  montar o mapa de um nível. Marcações: jogo, versão do jogo, idioma, toque, placa de vídeo, modo e gráficos.
- Sem cookies e sem IP (`dataCollection.userInfo: false`); os campos de texto não aparecem na gravação.
- Mapas do código: com o secret `SENTRY_AUTH_TOKEN` no repositório, o deploy gera os mapas, envia para o
  Sentry (`@sentry/vite-plugin` em `vite.config.js`) e os apaga antes de publicar. Sem o secret, o build segue
  sem eles e as pilhas aparecem minificadas.
- Para olhar pelo terminal: `sentry issue list shadowgames/shadowgames-web`, `sentry issue view <ID>`.

---

## Idiomas

O site e os jogos falam o idioma do navegador: português do Brasil (o original), português de Portugal, inglês,
espanhol, francês e italiano; qualquer outro idioma cai no inglês. O seletor de idioma (`<!--LANG-->` no HTML:
no topo da inicial, na tela de início de cada jogo e nas Configurações do Continente) troca e guarda a escolha;
`?lang=fr` no endereço também serve.

- `src/shared/i18n.js` escolhe o idioma, guarda os dicionários e traduz: `t('Loja')` devolve o texto no idioma
  da página (o português é a própria chave) e `t('{n} palitos/s', { n })` preenche os nomes entre chaves.
  `localize(lista)` traduz os campos `n` e `d` das tabelas dos jogos; `translatePage()` traduz o HTML (textos
  soltos um a um, frases com `<b>`/`<kbd>` no meio de uma vez; `translate="no"` deixa um texto como está).
- Dicionários: `src/shared/i18n-site.js` (site e o que é comum), `src/shared/arcade/i18n.js` (base dos jogos de
  arcade) e `src/games/<slug>/i18n.js` (cada jogo). Cada entrada é `'texto original': [en, es, fr, it]`; o
  `PORTUGAL` de cada arquivo tem só o que muda em pt-PT (ecrã, rato, telemóvel…).
- O `i18n.js` do jogo é o primeiro import da página: registra os dicionários e traduz o HTML antes de o resto
  do jogo rodar. Nos jogos 3D, o three.js só é baixado depois.
- `npm run test:i18n` confere as traduções (as quatro colunas, os mesmos `{nomes}` e a mesma marcação do
  original) e se todo `t('…')` do código e todo nome das tabelas tem tradução nos dicionários da página.
  O teste de fumaça abre cada página nos quatro idiomas e falha se sobrar texto sem tradução.

---

## Adicionar um novo jogo

Os links entre páginas são relativos (`./continente-nevado/`, `../`), então qualquer jogo novo funciona em qualquer
base path. Para adicionar, por exemplo, “Pista de Gelo”:

1. **Crie a página** `pista-de-gelo/index.html` (copie a de um jogo existente como modelo). Mantenha:
   `lang="pt-BR"`, `<title>`, `meta description`, as tags `og:*` usando `{{SITE_URL}}pista-de-gelo/`,
   o favicon `/favicon.svg`, as fontes, e um link `<a href="../">← Todos os jogos</a>`.
2. **Crie o código** em `src/games/pista-de-gelo/` e aponte o `<script type="module" src="/src/games/pista-de-gelo/main.js">`
   da página para ele. Importe o CSS dentro do JS (`import './style.css'`). Dependências do npm
   (`npm install nome`) funcionam com `import` normal.
3. **Registre o jogo** em `games.config.js`, começando na versão 0.1.0 e numa categoria (`categories`):
   ```js
   { slug: 'pista-de-gelo', version: '0.1.0', category: 'incrementais', title: 'Pista de Gelo', badge: 'Novo',
     description: 'Uma frase curta sobre o jogo.', controls: 'Teclado', image: 'img/pista-de-gelo.jpg' },
   ```
   Isso já cria a entrada no build (`build.rollupOptions.input`) e o cartão na página inicial, na seção da
   categoria. Mostre a versão na página com `{{VERSION:pista-de-gelo}}`, os jogos parecidos com
   `<!--SIMILAR:pista-de-gelo-->` e crie o `src/games/pista-de-gelo/CHANGELOG.md`.
4. **Imagens:** coloque uma miniatura 16:9 (ex.: 1280×720) em `public/img/pista-de-gelo.jpg` e uma imagem OG
   1200×630 em `public/og/pista-de-gelo.png`. Dá para gerar as duas acrescentando o jogo em
   `scripts/make-assets.mjs`.
5. **Idiomas:** crie `src/games/pista-de-gelo/i18n.js` (copie o de um jogo parecido), importe-o como o
   primeiro import da página e passe os textos do código por `t()`. Ponha `<!--LANG-->` no rodapé da tela de
   início e o jogo em `tests/i18n.mjs` e na seção de idiomas de `tests/smoke.mjs`.
6. **Save:** use uma chave de `localStorage` própria e única (ex.: `'pistaDeGelo.v1'`) e guarde uma versão
   do formato junto, como em `src/games/continente-nevado/game/persistence.js`.
7. **Teste:** acrescente o jogo em `tests/smoke.mjs` (cartões da inicial, links e uma seção própria) e rode `npm run build`,
   `npm run preview` e `npm test`.

Com muitos jogos, a grade de cartões da inicial se reorganiza sozinha. Se um dia ela ficar longa demais,
o lugar de mexer é `gameCards()` em `vite.config.js` (por exemplo, para agrupar por categoria).

---

## Sobre a versão do Three.js

O jogo usa **three 0.128.0** de propósito: é a mesma versão (r128) que a versão original carregava do CDN,
então a luz, as cores e as sombras ficam idênticas. Se um dia valer a pena migrar para uma versão atual,
o que muda:

- **Intensidade das luzes:** a partir da r155 as luzes usam unidades físicas (`useLegacyLights` saiu).
  As luzes `HemisphereLight` e `DirectionalLight` (em `render/renderer.js`) vão parecer mais fracas e precisam ser
  multiplicadas (em geral por algo perto de π) e reajustadas a olho.
- **Cores (colorSpace):** a partir da r152 o renderer usa `outputColorSpace = SRGBColorSpace` e as cores em
  hexadecimal passam por gerenciamento de cor. As texturas desenhadas em canvas precisam de
  `texture.colorSpace = THREE.SRGBColorSpace`, e as cores do terreno feitas com `vertexColors` podem
  ficar mais claras ou lavadas até serem convertidas.
- **Outros detalhes:** `Geometry` já não existe (o jogo já usa só `BufferGeometry`), e o `import` passa a ser
  `three` com o pacote dividido em `three/addons` para extras.

O **Continente Nevado** foi escrito para o three carregado por `<script>` (variável global `THREE`,
com `EffectComposer`, `RenderPass`, `ShaderPass` e `UnrealBloomPass` pendurados nela). O arquivo
`src/games/continente-nevado/three-global.js` monta esse mesmo objeto a partir do pacote npm
(`three` + `three/examples/jsm/postprocessing/*`), então nenhum outro arquivo do jogo precisou mudar.
Numa migração, esses imports passam a ser `three/addons/postprocessing/*`, e o `WebGLMultisampleRenderTarget`
usado no pós-processamento deixa de existir (vira a opção `samples` de um `WebGLRenderTarget` comum).

Recomendação: fazer isso numa branch separada e comparar screenshots lado a lado antes de publicar.
