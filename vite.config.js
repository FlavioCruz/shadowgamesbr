import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { games, categories, site, gameVersion, similarGames } from './games.config.js';
import { languagePickerHtml } from './src/shared/i18n.js';
import { sentryVitePlugin } from '@sentry/vite-plugin';

// BASE_PATH: caminho onde o site fica publicado.
//   '/'               -> usuario.github.io (repositório usuario.github.io) ou domínio próprio
//   '/jogos/' -> usuario.github.io/jogos/
// No GitHub Actions o valor vem do actions/configure-pages, então não precisa mexer aqui.
const base = `/${(process.env.BASE_PATH || '/').replace(/^\/+|\/+$/g, '')}/`.replace(/\/+/g, '/');

// SITE_URL: endereço completo do site (usado nas tags Open Graph, que exigem URL absoluta).
const siteUrl = (process.env.SITE_URL || `http://localhost:4173${base}`).replace(/\/?$/, '/');

// Versão do site: o "version" do package.json (ver CHANGELOG.md). Cada jogo tem a sua em games.config.js.
const version = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const gameCard = (g) => `
      <article class="card" data-category="${g.category}">
        <a class="thumb" href="./${g.slug}/" tabindex="-1" aria-hidden="true">
          <img src="/${g.image}" alt="" width="640" height="360" loading="lazy">
          <span class="badge">${esc(g.badge)}</span>
        </a>
        <div class="body">
          <h3>${esc(g.title)}</h3>
          <p>${esc(g.description)}</p>
          <p class="meta"><span>${esc(g.controls)}</span> · <span class="ver">v${esc(g.version)}</span></p>
          <a class="btn" href="./${g.slug}/">Jogar</a>
        </div>
      </article>`;

const usedCategories = () => categories.filter((c) => games.some((g) => g.category === c.id));

/** Botões de filtro (links para as seções: sem JavaScript, levam até a categoria). */
const gameFilters = () => {
  const chip = (id, name, count, current = false) =>
    `<a class="chip" href="#${id}" data-filter="${id}" aria-current="${current}"><span>${esc(name)}</span> <span class="count">${count}</span></a>`;
  return `
  <nav class="filters" aria-label="Categorias de jogos">
    ${chip('todos', 'Todos', games.length, true)}
    ${usedCategories().map((c) => chip(c.id, c.name, games.filter((g) => g.category === c.id).length)).join('\n    ')}
  </nav>`;
};

/** Uma seção por categoria, com os cartões dos jogos dela. */
const gameSections = () =>
  usedCategories()
    .map(
      (c) => `
  <section class="category" id="${c.id}" data-category="${c.id}" aria-labelledby="cat-${c.id}">
    <header class="category-head">
      <h2 id="cat-${c.id}">${esc(c.name)}</h2>
      <p>${esc(c.text)}</p>
    </header>
    <div class="games">${games.filter((g) => g.category === c.id).map(gameCard).join('')}
    </div>
  </section>`,
    )
    .join('');

/** "Jogos parecidos" na página de um jogo (os outros da mesma categoria); vazio se não houver. */
const similarLinks = (slug) => {
  const list = similarGames(slug);
  if (!list.length) return '';
  return `<nav class="similar" aria-label="Jogos parecidos"><span>Jogos parecidos:</span> ${list
    .map((g) => `<a href="../${g.slug}/">${esc(g.title)}</a>`)
    .join(' · ')}</nav>`;
};

// Troca {{SITE_NAME}}, {{VERSION}} (do site), {{VERSION:<slug>}} (de um jogo), {{SITE_URL}}, {{BASE}},
// <!--GAMES--> (filtros e seções da inicial), <!--SIMILAR:<slug>--> e <!--LANG--> (seletor de idioma)
// nos HTML antes de o Vite processá-los. Os textos ficam em português: cada página traduz os seus
// para o idioma do navegador (src/shared/i18n.js).
const siteHtml = {
  name: 'site-html',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      html
        .replaceAll('{{SITE_NAME}}', esc(site.name))
        .replace(/\{\{VERSION:([a-z0-9-]+)\}\}/g, (_, slug) => gameVersion(slug))
        .replaceAll('{{VERSION}}', version)
        .replaceAll('{{SITE_URL}}', siteUrl)
        .replaceAll('{{BASE}}', base)
        .replace('<!--GAMES-->', gameFilters() + gameSections())
        .replace(/<!--SIMILAR:([a-z0-9-]+)-->/g, (_, slug) => similarLinks(slug))
        .replaceAll('<!--LANG-->', languagePickerHtml()),
  },
};

// Mapas do código para o Sentry (os erros do site publicado apontam a linha do código original). Só no
// deploy, que tem o SENTRY_AUTH_TOKEN (secret do repositório): os mapas vão para o Sentry e são apagados
// antes de publicar. O nome da versão é o mesmo do Sentry.init (src/shared/telemetry-sentry.js).
const sentryUpload = process.env.SENTRY_AUTH_TOKEN
  ? sentryVitePlugin({
      org: 'shadowgames',
      project: 'shadowgames-web',
      authToken: process.env.SENTRY_AUTH_TOKEN,
      release: { name: `shadowgames@${version}` },
      sourcemaps: { filesToDeleteAfterUpload: ['./dist/**/*.map'] },
      telemetry: false,
    })
  : null;

export default defineConfig({
  base,
  // site com várias páginas: caminhos inexistentes dão 404 (em vez de cair no index.html)
  appType: 'mpa',
  plugins: [siteHtml, sentryUpload].filter(Boolean),
  define: { __APP_VERSION__: JSON.stringify(version) },
  // os mapas das cidades (dezenas de milhares de arquivos, regravados a cada geração), o cache e o trabalho da
  // auditoria não são vigiados: sem isso o servidor de desenvolvimento travava quando o gerador regravava um mapa
  server: { watch: { ignored: ['**/public/a-invicta/**', '**/public/cidade-maravilhosa/**', '**/pipeline/cache/**', '**/auditoria/trabalho/**', '**/dist/**'] } },
  build: {
    sourcemap: sentryUpload ? 'hidden' : false,
    // three r128 inteiro tem ~600 kB minificado; o aviso padrão (500 kB) não ajuda aqui.
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        404: resolve(import.meta.dirname, '404.html'),
        ...Object.fromEntries(games.map((g) => [g.slug, resolve(import.meta.dirname, g.slug, 'index.html')])),
      },
    },
  },
});
