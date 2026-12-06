# Contexto do projeto (para começar uma conversa nova)

Este arquivo resume o trabalho feito até 05/12/2026. Ele serve para retomar o projeto numa conversa nova com
um assistente de IA que não viu o histórico. Cole-o no começo da conversa ou peça ao assistente para lê-lo
(`CONTEXTO.md`, na raiz do repositório). Os detalhes técnicos de cada parte ficam no `README.md`, nos
`CHANGELOG.md` e nos comentários do código.

## O que é

- **shadowgames**: site estático com jogos de navegador (Vite, JavaScript/TypeScript, Three.js 0.128).
- **Publicação**: GitHub Pages, repositório `FlavioCruz/shadowgamesbr`, endereço
  https://flaviocruz.github.io/shadowgamesbr/. O deploy é automático a cada push em `main` (`.github/workflows/deploy.yml`).
- **Pasta local**: `C:\Users\Admin\shadowgames`.
- **Jogos** (em `games.config.js`, cada um com versão própria e `src/games/<slug>/CHANGELOG.md`):
  - A Invicta (o projeto atual)
  - Continente Nevado
  - Lasca a Lasca
  - Bota-Abaixo
  - Fratura
  - Brigada Sombra
  - Ruína Arcana
  - Bordada
  - Fortim
  - Implosão
  - Rali de Terra
  - três de arcade: Patrulha do Cânion, Cinturão Perdido e Invasão Xarn
- **Branch `voxel-025`**: guarda a Ruína Arcana com voxel de 0,25 m. Em `main`, o padrão é 0,1 m.

## Regras de trabalho (combinadas com o dono do projeto)

- **Push**: fazer commit local. Push e repositório remoto só com autorização. Para A Invicta, o dono pediu
  push assim que cada versão estiver funcional ("sobe" = push para publicar).
- **Commits**: mensagem em português, terminando com a linha `Co-Authored-By` do assistente. Nunca pôr o
  e-mail do dono em comandos ou em pedidos a serviços externos.
- **Versões**: cada jogo tem a sua em `games.config.js`; o site usa a do `package.json` e o `CHANGELOG.md` da
  raiz. As tags são `vX.Y.Z` para o site e `<slug>-vX.Y.Z` para cada jogo.
- **Idiomas**: tudo é escrito em português. Todo texto novo precisa de tradução (en, es, fr, it, mais pt-PT),
  e `node tests/i18n.mjs` confere. A mesma frase em jogos diferentes tem de ter a mesma tradução.
  A Invicta é a exceção: escrita em português de Portugal, com sobreposições `BRASIL`.
- **Segredos**: nunca pedir o segredo da organização do Sentry nem a Secret Key da Metered.
  - Ainda falta o dono mandar o nome da app e a apiKey pública da Metered, para o TURN do multijogador
    (`METERED` em `src/shared/net/rooms.js`).
  - O `SENTRY_AUTH_TOKEN` é o dono quem põe no GitHub.
- **Não commitar** `src/games/ruina-arcana/render/cutscene.js`: trabalho pausado, fica fora do git.
- **Finais de linha**: alguns arquivos usam CRLF (README, CHANGELOGs, `games.config.js`, `index.html` dos
  jogos), outros usam LF (quase todo o código d'A Invicta e o pipeline). Ao editar, manter o que já estava.
- **Testes**:
  - `npm run typecheck`
  - `npm run test:unit`
  - `npm run build`
  - `npm test`: o smoke, no Playwright, contra `npx vite preview --port 4173`.
- **Capturas de tela**: scripts Playwright temporários em `tests/.algo.mjs` (só assim o `playwright` é
  encontrado), apagados depois. Para A Invicta usar a placa de vídeo, com
  `chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })`.

## A Invicta (o projeto atual)

Mundo aberto no estilo GTA no Grande Porto, feito a partir do OpenStreetMap e do relevo Copernicus GLO-30.
Só para computador, em TypeScript. O pedido original do dono:
- pipeline OSM + relevo em blocos de 500 m;
- pontes que não deformam o terreno, com a Luiz I nos dois tabuleiros (~10 m e ~60 m), e túneis com entrada;
- prédios com atlas de fachadas, monumentos e o Douro animado;
- carregar e descartar blocos à volta do jogador, com menos de 1,5 GB de RAM;
- física, trânsito e uma rádio satírica;
- controles: WASD, F (carro), Espaço, V, C, B, M (mapa e viagem rápida), T (hora), Q/N (rádio) e minimapa;
- "zero placeholders";
- zona piloto [-8.635, 41.132, -8.595, 41.158] e Grande Porto [-8.720, 41.080, -8.500, 41.260].

**Versões publicadas**:
- **0.1.0**: o mundo, andar e conduzir, o mapa.
- **0.2.0**: gráficos novos, a pedido do dono. Ele achou os gráficos "muito aquém" e quer algo "o mais
  realista possível, próximo do GTA 4/5, se der do 6".

### Onde está cada coisa

Desde a 0.8.0 o motor serve para várias cidades: o próximo jogo é o **Rio de Janeiro** (a começar por Vila
Isabel, Grajaú e Andaraí, depois outras zonas) e a seguir **Bruxelas**. Cada cidade é só configuração.

- **`src/cidade/`**: o motor (o mesmo para todas as cidades).
  - `city.ts`: a interface `City` (o que muda de uma cidade para outra: pasta dos dados, sol, partida,
    lojas e cartazes inventados, matrículas `pt`/`br`/`be`, átrios, textos).
  - `game.ts`: liga tudo, `boot(city)`. `i18n.ts`: os textos do motor (pt-PT + BRASIL).
  - `data/`: projeção (`setOrigin`; a origem vem do manifest), formato dos blocos (`format.ts`, com as
    plantas dos prédios `BuildingPlan` e a quantização `quantRing`).
  - `gen/`: o gerador partilhado pelo Node e pelo navegador. `buildings.ts` (`genBuilding`: paredes,
    telhados, pormenores, colisão), `geom.ts`, `mesh.ts`, `chunk.ts` (`generateChunk`) e `worker.ts` (dois
    workers baixam, abrem e montam os blocos fora da linha principal).
  - `world/`: o chão para colisões (`ground.ts`), a montagem de cada bloco (`chunkview.ts`), o
    carregamento (`stream.ts`), instâncias, trânsito, interiores, a Luiz I.
  - `render/`: shaders, céu, sombras, pós-processamento, texturas, árvores, carro, pormenores, veículos.
  - `play/`, `ui/`, `audio.ts`, `settings.ts` (chave por cidade).
  - Ganchos de teste em `window.__invicta`: `travel`, `look(x, y, z, tx, ty, tz)`, `setHour`, `quality`,
    `nearestCar`, `stats`, `gpu`, `timing` e outros.
- **`src/games/cidade-maravilhosa/`**: o jogo do Rio de Janeiro (Cidade Maravilhosa, desde 05/12/2026,
  versão 0.1.0): zona piloto de Vila Isabel, Grajaú e Andaraí (até ao Maracanã), escrito em pt-BR (com
  PORTUGAL), placas do Mercosul, marcas inventadas com humor carioca. O gerador é `pipeline/cidades/rio.ts`:
  favelas (área `residential=informal|irregular_settlement` ou casas pequenas, juntas e na encosta →
  fachada `CELL.tijolo` com laje e caixa d'água azul), lotes preenchidos onde o OSM não tem prédios
  (`pipeline/cidade/fill.ts`), mato nas encostas por mapear (`trees.hillForest`), palmeiras, chão de mato
  (`bareGround`), telhados de telha só em parte (`tileRoofs`). Próximas zonas do Rio a seguir; depois Bruxelas.
- **`src/games/a-invicta/`**: o jogo do Porto. `cidade.ts` (o `City` do Porto), `game.ts` (arranca o motor
  com ele), `i18n.ts`, `main.ts`, `style.css`.
- **`pipeline/cidade/`**: o gerador dos mapas, em Node 22.18+ (roda TypeScript direto).
  - `node pipeline/cidade/build.ts porto piloto` (ou `completo`) gera uma escala;
    `node pipeline/cidade/download.ts porto completo` só baixa.
  - Cada cidade é um ficheiro em **`pipeline/cidades/<cidade>.ts`** (`CityDef` em `pipeline/cidade/city.ts`):
    origem, escalas (bbox), zonas históricas, marcos, paleta, mistura de fachadas, pontes de arco, lugares.
  - Os dados baixados ficam em `pipeline/cache/<cidade>/`, fora do git; as texturas originais em
    `pipeline/cache/tex/`.
  - A saída vai para `public/<jogo>/<escala>/`: um `chunk_X_Z.bin` por bloco (gzip, formato `INVC`), o
    `manifest.json` e o `map.bin`. Os prédios vão como **plantas** (o jogo monta-os): a zona piloto passou de
    27,8 MB para 12,6 MB.
- **Os mapas não vão para o main**: `public/a-invicta/` está no `.gitignore`. `node scripts/publicar-mapas.mjs
  --push` põe todos os mapas gerados no ramo **`mapa`** (um commit só, substituído a cada vez) e o deploy
  copia esse ramo para `public/` antes do build.
- **Texturas fotográficas** (partilhadas pelas cidades): `public/cidade/tex/`, feitas por `pipeline/texturas.py`.
- **Os textos comuns das cidades** (menu, ajuda, definições, mapa) estão no dicionário do motor
  (`src/cidade/i18n.ts`, chaves em pt-PT com BRASIL); cada jogo só tem os seus. O CSS é `src/cidade/ui/style.css`.
- **Testes**: `tests/a-invicta.mjs` (formato e dados da zona piloto, monta os prédios com `generateChunk`) e a
  parte d'A Invicta em `tests/smoke.mjs`.

### Estado em 05/12/2026 (versão 0.4.0)

O dono escolheu o caminho "GTA moderno" (gráficos gerados, não o Google 3D Tiles) e pediu foco no trecho
**Estação de São Bento → Avenida Vimara Peres → Ponte Luiz I**. Feito até agora:

- **Renderização** (`render/post.ts`, `render/shadows.ts`, `render/sky.ts`):
  - HDR, TAA e SSAO;
  - SSR (reflexos no ecrã), bloom, exposição automática e ACES;
  - sombras em 3 cascatas;
  - céu físico com nuvens e ambiente em cubo.
- **Alfa da cena:** leva a fração de luz ambiente (0 a 1), +2 se o objeto se mexe e +4 × o nível de reflexo
  (0 a 14; 15 = rio). O TAA e o SSR leem isto.
- **Texturas fotográficas** do Poly Haven (CC0), preparadas por `pipeline/texturas.py` (Python + Pillow) para
  `public/cidade/tex/`.
  - O jogo carrega-as em duas texturas em camadas (`render/textures.ts`, constantes TEX).
  - O azulejo é pintado no código.
- **Fachadas:** construídas no shader (`buildingMaterial` em `render/shaders.ts`), vão a vão.
  - Janelas recuadas em relevo, com o interior do quarto atrás do vidro.
  - Molduras de granito, grades, portadas, montras e estores.
  - Estilo próprio da Estação de São Bento (`CELL.estacao`): arcadas, frontões e mansardas com trapeiras.
  - O pipeline dá a cada parede um número inteiro de vãos, faz cornijas e as mansardas
    (`pipeline/cidades/porto.ts`, tabela landmarks).
- **Ponte Luiz I:** modelo próprio em `world/luiz.ts`, a partir de `manifest.landmarks.luiz`, que vem do
  pipeline. O pipeline deixou de desenhar a estrutura dela; ficam só o piso e a colisão.
- **Árvores:** procedurais em `render/trees.ts` (plátano e pinheiro-manso), com versão de perto e de longe.
- **Rua:**
  - candeeiros, lanternas de parede, pilaretes, papeleiras, bancos, semáforos e abrigos vão na lista
    `lamps` de cada bloco, com um código nas centenas do ângulo (+100, +200…), separados em
    `world/chunkview.ts`;
  - as passadeiras são faixas da classe `ROAD.crossing`;
  - à noite, os 24 candeeiros mais perto iluminam no shader (`lampPos`), e o carro tem faróis.
- **Desempenho:** 60 q/s em 1080p na RTX 3060 do dono (qualidade Alta e Ultra).

### Pedidos do dono (em ordem), depois da 0.5.0

Referência visual pedida: https://gtalisbon.vercel.app ("Sete Colinas", um GTA de Lisboa em three.js).

1. Cenário o mais realista possível e menos "quadradão", mantendo o ar de GTA (em curso: varandas,
   telhados, beirais e pormenores já feitos).
2. Trânsito e o sistema de transportes junto com ele: autocarros, metro e comboio.
3. Interiores, e publicidade falsa de marcas que não existem em outdoors e afins (a publicidade já está
   feita: `render/details.ts`).
4. Completar os arredores (o Grande Porto inteiro), com técnicas de otimização para o mapa grande. O dono
   escolheu "gerar no navegador": feito para os prédios na 0.8.0 (as vias ainda vão em malha pronta).
5. Tudo modularizado: o próximo jogo é o Rio de Janeiro (Vila Isabel, Grajaú e Andaraí primeiro, no mesmo
   esquema, depois outras zonas) e depois Bruxelas.
6. Continua a querer "menos quadrado": o Sete Colinas está mais bonito. Comparação feita (05/12): eles têm
   luz mais quente com brilho e bloom contra o sol, névoa no horizonte, nuvens grandes, peões a andar,
   carros com vidro transparente e interior, e volumes com relevo de verdade (molduras, cornijas).
7. Reforço (05/12, depois do Rio 0.1.0): os gráficos têm de ser "nível GTA igual o Sete Colinas", e não
   "blocos estranhos estupidamente low poly". O problema é a geometria e os materiais (prédios que são
   caixas, lotes preenchidos iguais), não mais um ajuste de luz. O que conta como pronto e por onde ir está
   em **`PROMPT-GRAFICOS.md`**, na raiz: ler antes de qualquer trabalho nos gráficos.

Notas técnicas da 0.10.0 (A Invicta) e 0.2.0 (Cidade Maravilhosa), a primeira passada do `PROMPT-GRAFICOS.md`:
- **Fachadas em relevo** (`gen/facade.ts`, `render/facade.ts`, `world/facade.ts`): peças em instâncias
  (moldura, loja, varanda, montante, friso, portadas, grades), 9 números por peça, esticadas no shader como
  molduras de 9 partes. O vão de cada janela tem de bater com o do shader das paredes: as regras estão em
  `openingOf()` e em `opening()` (render/shaders.ts), e o que muda por prédio vai no código da fachada
  (`facadeCode`, no 4.º byte da normal das paredes). Desenhadas até 240 m; mais longe fica o shader.
- **Paredes**: `attr.w + 128` = parede cega (empenas meeiras, achadas por `markParty` em gen/chunk.ts, e a
  faixa acima da última fila de janelas). `plan.trim` bits 2-3 = molduras (1 pedra, 2 pintadas).
- **Estilo `CELL.pastilha`** (15): prédios de apartamentos do Rio (pastilha, varandas de concreto, alumínio
  com persiana).
- **Peões** (`world/people.ts`, `render/people.ts`): andam nas arestas do grafo com passeio (o 2.º byte do
  grafo leva a mão única, se há passeio e a meia largura). `__invicta.peds()` e `pedPause()` para capturas.
- **Luz**: brilho do sol na lente no passe final (`flare()` em render/post.ts), neblina quente contra o sol em
  `fogged()`, nuvens maiores, hora de partida 16h-16h30.
- **Capturas de comparação**: `tests/.cap.mjs <porto|rio> <saída> [hora]` (atrás do carro, a pé junto a uma
  loja, do alto, e os tempos da placa); apagar antes de commitar.

Fontes de dados (desde 05/12, depois da 0.10.0 / 0.2.0):
- **OSM sem Overpass**: com `pbf` na definição da cidade, cada escala é recortada localmente do extrato da
  Geofabrik (`pipeline/osm_extract.py`, com pyosmium; os extratos ficam em `pipeline/cache/osm/`: Portugal e o
  Sudeste do Brasil). O Overpass andava sobrecarregado; sem `pbf`, as escalas novas usam ladrilhos fixos de
  0,03°.
- **Overture Maps** (`overture: true`, `pipeline/cidade/overture.ts`): os contornos de prédios da Microsoft e
  do Google que o OSM não tem (no Rio, mais de 3/4 dos prédios). Não trazem altura: `guessFloors` na definição
  da cidade dá os andares pela área. Dentro de praças e parques, um andar (quiosques, coretos).
- **Street View**: o dono pediu para comparar com o Google Street View. Os termos do Google não deixam tirar
  dados das imagens; a alternativa é o Mapillary (CC BY-SA), bairro a bairro (fotos com posição e direção, a
  câmara do jogo no mesmo sítio, ajustar as regras do bairro). Falta o token do Mapillary (do dono), a guardar
  em `pipeline/cache/` (fora do git).

Tamanho dos mapas (o GitHub Pages aceita até 1 GB no site): desde a 0.12.0 / 0.4.0 as ruas também vão em
polilinhas (`SECTION.roadPlans`, montadas por `src/cidade/gen/roads.ts`, com a altura do terreno nos cantos de
cada faixa guardada no bloco); a zona piloto do Porto passou de 12,6 para 6,8 MB. `scripts/publicar-mapas.mjs` só publica a escala que cada jogo usa (o
campo `data` de `src/games/<jogo>/cidade.ts`).

Roteiro das regiões (pedido do dono, 05/12), com push no fim de cada região:
- **Porto**: o Grande Porto (escala `completo`, 271 MB, publicado na 0.11.0); depois a área metropolitana.
  Gerar o completo precisa de `node --max-old-space-size=14000` (o padrão de 4 GB não chega).
- **Rio**: a Zona Norte inteira e o Centro (escala `norte`, 0.4.0, com os pontos de interesse no mapa e modelos
  fiéis: o Maracanã, o Condomínio do Tijolinho em `zones`, os shoppings); a Zona Sul (escala `sul`, 228 MB,
  0.5.0); Niterói e o oeste de São Gonçalo (escala `niteroi`, ~340 MB, 0.6.0, com o MAC); depois o resto de São
  Gonçalo, o que ligar melhor a cidade e, por fim, a Baixada Fluminense, cidade a cidade. Gerar escalas grandes
  precisa de `node --max-old-space-size=20000` (a de Niterói: ~6,5 min). Atenção ao limite de 1 GB do GitHub
  Pages (Porto ~127 MB + Rio ~340 MB em 05/12): a Baixada não cabe. Primeiro passo planeado: gerar as árvores
  das matas e dos parques no navegador (são ~30% dos bytes dos blocos: hoje vão árvore a árvore; o worker pode
  semeá-las pelo tipo de chão do terreno, com o mesmo hash). Depois disso, se não chegar, outro alojamento
  para os blocos.

Notas técnicas da 0.13.0 (A Invicta) e 0.5.0 (Cidade Maravilhosa):
- **Horizonte** (`far.bin`; `src/cidade/data/far.ts`, `pipeline/cidade/far.ts`, `src/cidade/render/far.ts`):
  o mapa inteiro em pouca resolução para lá dos blocos carregados: o relevo numa grelha de 50 m com o tipo de
  chão e o casario baixo (fração coberta, altura e cor dos telhados), e os prédios com 10 m ou mais (ou
  600 m² ou mais) como caixas orientadas com janelas no shader (acesas à noite). Ladrilhos de 2,5 km; uma
  máscara por bloco (textura) esconde o horizonte onde o bloco já está carregado. Com horizonte, o mundo não
  se desfaz na neblina a 1,25 km (`worldFade` desligado, neblina mais rala, `camera.far` 26 km) e o plano de
  água do céu cresce até lá. `node pipeline/cidade/far-from-map.ts <jogo>/<escala>` gera só o far.bin de um
  mapa já gerado (a partir dos blocos).
- **Monumentos** (`render/monuments.ts`, `statues` na definição da cidade → `manifest.landmarks.statues`): o
  Cristo Redentor, sempre na cena.
- **Relevo**: o Copernicus vem em ladrilhos de 1° (vários colados em `fetchDem`); os cumes que o radar corta
  sobem até ao `ele` dos `natural=peak` do OSM (`liftPeaks` em terrain.ts).
- **Relevo Lidar** (desde A Invicta 0.14.0): com `lidar` na definição da cidade, `pipeline/cidade/lidar.ts` lê os
  blocos GeoTIFF do terreno sem prédios (no Porto, o MDT de 2 m da DGT em `pipeline/cache/porto/lidar/MDT-2m`,
  EPSG:3763, "pixel é ponto"), reprojeta para uma grelha de 4 m em longitude/latitude (`lidar-<escala>.json/.bin` no
  cache) e marca-a `bare`: sem `withoutBuildings`, a abertura e `liftPeaks`. Onde não há bloco, fica o Copernicus.
  Desde A Invicta 0.15.0 / Cidade Maravilhosa 0.7.0: duas fontes (`{ kind: 'tiff' }` da DGT; `{ kind: 'lerc' }`, os
  blocos LERC em Web Mercator do Lidar 2019 da Prefeitura do Rio, baixados com `pipeline/baixar_mdt_rio.py`), NaN fora
  da cobertura e mistura com o Copernicus em 300 m só onde o Lidar acaba em terra. O vão das pontes sai do Lidar e é
  refeito do chão dos lados (o MDT da DGT guarda alguns tabuleiros). A cache `dem-<escala>` é refeita se não cobre a
  bbox (quando a escala cresce).
- **Água interior** (desde 0.15.0 / 0.7.0): `inlandWaterLevels` em terrain.ts dá a cada ponto de água o nível da
  margem (o mínimo 5 × 5, alisado); a água ligada ao mar por água abaixo de 4 m é maré (nível do mar), e o rio que
  chega ao mar mais alto desce até ele em 160 m. Os rios e córregos em linha do OSM entram com a largura do tipo. A
  secção `water` dos blocos leva o nível por ponto; `quays.ts` faz os muros de cais. Medidas: `agua-afundada.ts`,
  `degraus-agua.ts`, `cursos-agua.ts`, `ruas-inundadas.ts` e a vista de cima `mapa-chao.ts` em `auditoria/ferramentas/`.
- **Formato 5 dos blocos** (desde 0.15.0 / 0.7.0; os mapas da versão 4 não abrem): relevo com previsão em planos de
  bytes; matas e parques como classe por ponto (`woods`), com as árvores a nascer em `decodeChunk` pelo sorteio
  `woodHash` (o mesmo de `props.ts`); árvores soltas em 7 bytes; caixas simples (`MeshBuilder.boxes`: muros, cais,
  pilares) em 20 bytes, montadas em `gen/chunk.ts`; alturas das vias como diferença para o terreno no canto; plantas
  dos prédios em colunas (o `id` é uma semente de 32 bits). Porto 128 → 51 MB, Rio 383 → 149 MB. Medir com
  `auditoria/ferramentas/tamanho-blocos.ts`.
- `residential=favela` conta como bairro informal; o Overture lê-se linha a linha (o da Zona Sul tem 575 MB).
- Em `look()` de depuração os blocos carregam à volta do **alvo** da câmara, não da câmara.

Notas técnicas da 0.7.0 (interiores):
- **Salas:** `world/interiors.ts`. A colisão própria vai em `ground.rooms`, e o soalho é uma superfície.
- **Geometria:** `render/interiors.ts` (lojas pelo letreiro, átrio de São Bento com painéis de azulejo).
- **A fachada abre-se:** uniformes `cut*` (a porta da loja ou os arcos da estação); a pré-passagem também
  corta.
- **O terreno e as vias não se desenham dentro da sala:** uniformes `room*`.

Notas técnicas da 0.6.0:
- **Trânsito e transportes:** `world/traffic.ts`. O grafo dos blocos é juntado pelos ids do OSM; as linhas de
  carril entram no grafo, com o tipo (RAIL) no campo das faixas.
- **Modelos dos veículos:** `render/vehicles.ts`.
- **Instâncias globais:** `world/instances.ts` (uma malha por tipo, refeita ao alcance da câmara).
- **Pré-passagem de profundidade:** camada PREPASS.
- **Máscara de cascatas:** `userData.cascades`.
- **Perfilador da placa:** `__invicta.gpu()`.
- **Tempos e chamadas:** `__invicta.timing()`.

Notas técnicas da 0.5.0:
- `render/car.ts`: o carro, com os materiais por zona no shader.
- `render/details.ts`: os pormenores e a publicidade.
- A secção DETAIL dos blocos, montada por `src/cidade/gen/buildings.ts`.
- O u das paredes começa num número que identifica a parede (`64 × k`, +32 se dá para a rua); a regra das
  lojas é `shopBay`, a mesma no pipeline e no shader.
- O three r128 não recompila o programa quando aparece a cor por instância: os objetos com cor por
  instância precisam de material próprio (`propTinted`).

### Próximos passos

1. **Muros de cais** de granito verticais ao longo do Douro. O relevo de 30 m arredonda as margens, e elas
   parecem morros claros.
2. **Rua molhada / chuva**, aproveitando o SSR (poças e o reflexo das luzes à noite).
3. **Passeios:** mais objetos (sinais de trânsito, parquímetros, floreiras), letreiros nas lojas e
   toldos.
4. **Carros e peões:** carros melhores, trânsito no grafo do OSM e peões. O boneco ainda é de caixas.
5. **LOD de longe** (a cidade inteira no horizonte), outros monumentos (Clérigos, Sé, Ribeira),
   barcos rabelos, física (Rapier), rádio (Q/N) e o Grande Porto inteiro.

## Auditoria de 06/12/2026 (fidelidade e gráficos)

O dono pediu uma auditoria das duas cidades contra imagens reais e dados públicos e, a partir dela, um prompt para outro modelo corrigir os erros e levar os gráficos ao nível do GTA V (com transporte público, jogador, carros e pedestres). Pediu também:

- usar o transporte como passageiro (no Rio: metrô, trem, VLT, ônibus e barcas; no Porto: metro, comboio, autocarro e elétrico), entrando pela entrada real. Só as barcas têm destino escolhido e viagem acelerada, e há sempre uma à espera na Praça XV, em Arariboia, Charitas, Cocotá e Paquetá; os outros modos andam na velocidade normal, param em todas as paradas e passam a menos de um minuto um do outro (mais ônibus e mais composições);
- trânsito que obedece a semáforos de verdade, sem bater uns nos outros nem cortar o jogador;
- linhas de ônibus e de metrô bem identificadas (no veículo, na parada e no mapa);
- veículos modelados pelos de cada cidade e de cada empresa, nessa ordem;
- no Rio, incluir Paquetá (ficou fora do mapa), a Zona Oeste (quase toda Santa Cruz pode ficar de fora, se ajudar no tamanho) e o resto de São Gonçalo; a Baixada e o resto da área metropolitana do Porto ficam para depois; no Porto, o terreno Lidar cobrindo toda a área já publicada;
- empacotar melhor os blocos antes de crescer (medido: o Rio cai de 340 MB para perto de 140 MB); marcas das empresas de transporte inventadas.

- **`auditoria/AUDITORIA.md`**: os erros, com a medida de cada um, a causa no código e as fontes.
- **`PROMPT-CORRECOES.md`** (raiz): o pedido de correção, em fases, com os critérios de cada uma.
- **`auditoria/ferramentas/`**: as medições, para repetir antes e depois de cada correção. **`auditoria/dados/`**: tabelas de estações, cruzamentos sem desnível, exemplos de malha, pontos das capturas. `auditoria/trabalho/` e as imagens de `auditoria/evidencias/` ficam fora do git.
- **O mais grave:** o mapa publicado do Porto (0.13.1) tem o relevo desabado pelo passo `withoutBuildings` de `pipeline/cidade/terrain.ts` (o chão dos Clérigos a 7,8 m; o real, no Lidar da DGT, é 78 m); toda água em altitude foi afundada ao nível do mar; os viadutos não têm altura em terra; o metrô subterrâneo, o BRT e os aeroportos não existem.
- **Fontes abertas achadas:** a Prefeitura do Rio em `https://pgeo3.rio.rj.gov.br/arcgis/rest/services` (terreno Lidar 2019, mosaico aéreo 2025, transporte, limites de favelas, semáforos) e as ortofotos da DGT em `https://cartografia.dgterritorio.gov.pt/ortos2021/service`. O terreno Lidar da DGT exige conta gratuita: o dono criou a conta e os blocos do Grande Porto (`MDT-2m` e `MDS-2m`) vão para `pipeline/cache/porto/lidar/`, baixados com o DGT CDD Downloader (`python pipeline/cache/dgt_baixar.py` retoma sem pedir nada; usuário e senha em arquivos locais nessa pasta, fora do git).
- **Mapillary:** o token do dono está em `pipeline/cache/mapillary-token.txt` (fora do git).

## Onde fica o histórico da conversa com o Claude Code

- **A conversa inteira**, mensagem por mensagem, é um arquivo JSONL no computador:
  `C:\Users\Admin\.claude\projects\C--Users-Admin\74b16e94-74f8-419c-8a80-bb997d719de1.jsonl`
  - As outras conversas ficam na mesma pasta (`C:\Users\Admin\.claude\projects\C--Users-Admin\`). O nome da
    pasta vem do diretório onde o Claude Code foi aberto (`C:\Users\Admin`).
  - No Claude Code, `claude --resume` (ou `/resume`) lista as conversas e retoma uma delas.
- **A memória que o assistente carrega sozinho** em cada conversa nova:
  `C:\Users\Admin\.claude\projects\C--Users-Admin\memory\`. O índice é o `MEMORY.md`; os arquivos de lá
  guardam as regras acima (push, segredos, versões).
- Estes arquivos ficam só neste computador. Para não perder nada, faça cópia da pasta `C:\Users\Admin\.claude\`.
  Este `CONTEXTO.md` está no GitHub junto com o código.
