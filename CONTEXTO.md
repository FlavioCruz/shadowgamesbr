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

- **`pipeline/porto/`**: gerador dos mapas, em Node 22.18+ (roda TypeScript direto).
  - `npm run mapa:piloto` gera a zona piloto.
  - `node pipeline/porto/build.ts completo` gera o Grande Porto.
  - Os dados baixados ficam em `pipeline/porto/cache/`, fora do git.
  - A saída vai para `public/a-invicta/<escala>/`: um `chunk_X_Z.bin` por bloco (gzip, formato `INVC`), o
    `manifest.json` e o `map.bin`.
- **`src/games/a-invicta/`**:
  - `data/`: projeção (origem lon -8.611, lat 41.141; x leste, y cima, z sul) e formato dos blocos.
  - `world/`: o chão para colisões (`ground.ts`), a montagem de cada bloco (`chunkview.ts`) e o
    carregamento (`stream.ts`).
  - `render/shaders.ts`: os materiais. Luz física, GGX, sombras, reflexos do céu, nevoeiro e interior mapping.
  - `render/sky.ts`: sol real para o Porto, céu físico com nuvens e o ambiente em cubo.
  - `render/shadows.ts`: sombras em 3 cascatas. Objetos na camada 1 projetam sombra.
  - `render/post.ts`: HDR, SSAO, TAA, bloom, exposição automática, ACES e as presets de qualidade.
  - `render/atlas.ts`: atlas de fachadas pintado em canvas.
  - `render/props.ts`: árvores, candeeiro, carro e boneco. O atributo `surf` diz se é tinta, vidro, metal
    ou folha.
  - `play/`: controles, quem anda, o carro e a câmara.
  - `ui/map.ts`: mapa e minimapa.
  - `game.ts`: liga tudo.
  - Ganchos de teste em `window.__invicta`: `travel`, `look(x, y, z, tx, ty, tz)`, `setHour`, `quality`,
    `nearestCar`, `stats` e outros.
- **Testes**: `tests/a-invicta.mjs` (formato e dados da zona piloto, com os dois tabuleiros da Luiz I) e a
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
  `public/a-invicta/tex/`.
  - O jogo carrega-as em duas texturas em camadas (`render/textures.ts`, constantes TEX).
  - O azulejo é pintado no código.
- **Fachadas:** construídas no shader (`buildingMaterial` em `render/shaders.ts`), vão a vão.
  - Janelas recuadas em relevo, com o interior do quarto atrás do vidro.
  - Molduras de granito, grades, portadas, montras e estores.
  - Estilo próprio da Estação de São Bento (`CELL.estacao`): arcadas, frontões e mansardas com trapeiras.
  - O pipeline dá a cada parede um número inteiro de vãos, faz cornijas e as mansardas
    (`pipeline/porto/buildings.ts`, tabela LANDMARKS).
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
4. Completar os arredores (o Grande Porto inteiro), com técnicas de otimização para o mapa grande.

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
- A secção DETAIL dos blocos, gerada em `pipeline/porto/buildings.ts`.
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
