# shadowgames

Site estático da shadowgames, feito com [Vite](https://vite.dev) e JavaScript puro:

| Página        | O que é                                                        |
| ------------- | -------------------------------------------------------------- |
| `/`           | Página inicial com um cartão para cada jogo                    |
| `/continente-nevado/` | **Continente Nevado** (Three.js 0.128): idle incremental em primeira pessoa |
| `404.html`    | Página de “não encontrado” com link para a inicial             |

O progresso fica no `localStorage` do navegador. O modo Infinito usa a chave `continenteNevado.v1` (a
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
de horas fora (ganhos offline) e o novo inverno (prestígio), o aviso de “sem WebGL”, a 404 e todos os
links internos. Os screenshots ficam em
`tests/screenshots/`.

### Testes de unidade e balanceamento

```bash
npm run test:unit   # números (1.25K, 4.80M…), save, ganhos offline, prestígio e a curva do Continente Nevado
npm run balance     # resumo da curva do Continente Nevado em 3 perfis de jogador (ativo, meio-termo, idle)
npm run balance:long # várias temporadas seguidas, com novo inverno (onde a progressão trava?)
npm run balance:niveis # modo Níveis: quanto tempo leva para limpar cada um dos 10 níveis (-- --multi: a sala com 1 a 4 jogadores)
```

O simulador (`scripts/balance.mjs`) usa os próprios arquivos do jogo; veja o README em
`src/games/continente-nevado/` para as metas e como ajustar os preços.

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
continente-nevado/index.html  página do jogo
games.config.js               lista de jogos (vira páginas no build e cartões na inicial)
vite.config.js                base path, várias entradas, troca de {{SITE_NAME}}/{{SITE_URL}}/{{BASE}}
scripts/                      imagens (make-assets) e simulador de balanceamento (balance)
tests/                        teste no navegador (smoke) e testes de unidade (unit)
public/                       arquivos copiados como estão (favicon, og, img)
src/home/                     JS e CSS da inicial
src/shared/                   CSS do site, neve decorativa, 404
src/games/continente-nevado/
  boot.js          testa o WebGL, prepara o THREE global e carrega o jogo
  three-global.js  monta a variável global THREE a partir do npm (ver abaixo)
  main.js, config/, core/, world/, game/, input/, render/, ui/   código do jogo
  README.md        arquitetura do jogo (escrita pelo autor)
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

O site e o jogo têm **uma versão só**: o `"version"` do `package.json` (hoje veja o topo do
`CHANGELOG.md`). Ela aparece no rodapé do site, na tela inicial e na loja do jogo, na caixa de erros
(para você saber de qual versão veio um erro reportado) e é gravada no save.

Não confunda com o `SAVE_VERSION` em `game/persistence.js`: esse é a versão do **formato** do save e só
muda quando a estrutura do save muda (com uma conversão em `migrate()`).

Para publicar uma versão nova:

1. Escreva o que mudou no topo do `CHANGELOG.md`.
2. Rode os testes (`npm run test:unit`, e `npm run build` + `npm run preview` + `npm test`).
3. Suba o número e crie a tag de uma vez (o npm faz o commit e a tag `vX.Y.Z`):
   ```bash
   npm version patch   # correção: 1.1.0 -> 1.1.1
   npm version minor   # novidade:  1.1.0 -> 1.2.0
   npm version major   # quebra:    1.1.0 -> 2.0.0
   ```
4. Envie o código e a tag: `git push --follow-tags`. O GitHub publica sozinho.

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

## Adicionar um novo jogo

Os links entre páginas são relativos (`./continente-nevado/`, `../`), então qualquer jogo novo funciona em qualquer
base path. Para adicionar, por exemplo, “Pista de Gelo”:

1. **Crie a página** `pista-de-gelo/index.html` (copie a de um jogo existente como modelo). Mantenha:
   `lang="pt-BR"`, `<title>`, `meta description`, as tags `og:*` usando `{{SITE_URL}}pista-de-gelo/`,
   o favicon `/favicon.svg`, as fontes, e um link `<a href="../">← Todos os jogos</a>`.
2. **Crie o código** em `src/games/pista-de-gelo/` e aponte o `<script type="module" src="/src/games/pista-de-gelo/main.js">`
   da página para ele. Importe o CSS dentro do JS (`import './style.css'`). Dependências do npm
   (`npm install nome`) funcionam com `import` normal.
3. **Registre o jogo** em `games.config.js`:
   ```js
   { slug: 'pista-de-gelo', title: 'Pista de Gelo', badge: 'Novo',
     description: 'Uma frase curta sobre o jogo.', controls: 'Teclado', image: 'img/pista-de-gelo.jpg' },
   ```
   Isso já cria a entrada no build (`build.rollupOptions.input`) e o cartão na página inicial.
4. **Imagens:** coloque uma miniatura 16:9 (ex.: 1280×720) em `public/img/pista-de-gelo.jpg` e uma imagem OG
   1200×630 em `public/og/pista-de-gelo.png`. Dá para gerar as duas acrescentando o jogo em
   `scripts/make-assets.mjs`.
5. **Save:** use uma chave de `localStorage` própria e única (ex.: `'pistaDeGelo.v1'`) e guarde uma versão
   do formato junto, como em `src/games/continente-nevado/game/persistence.js`.
6. **Teste:** acrescente o jogo em `tests/smoke.mjs` (cartões da inicial, links e uma seção própria) e rode `npm run build`,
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
