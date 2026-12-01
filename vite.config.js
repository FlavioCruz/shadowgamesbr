import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { games, site, gameVersion } from './games.config.js';

// BASE_PATH: caminho onde o site fica publicado.
//   '/'               -> usuario.github.io (repositório usuario.github.io) ou domínio próprio
//   '/jogos/' -> usuario.github.io/jogos/
// No GitHub Actions o valor vem do actions/configure-pages, então não precisa mexer aqui.
const base = `/${(process.env.BASE_PATH || '/').replace(/^\/+|\/+$/g, '')}/`.replace(/\/+/g, '/');

// SITE_URL: endereço completo do site (usado nas tags Open Graph, que exigem URL absoluta).
const siteUrl = (process.env.SITE_URL || `http://localhost:4173${base}`).replace(/\/?$/, '/');

// Versão única do site e do jogo: o "version" do package.json (ver CHANGELOG.md).
const version = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const gameCards = () =>
  games
    .map(
      (g) => `
      <article class="card">
        <a class="thumb" href="./${g.slug}/" tabindex="-1" aria-hidden="true">
          <img src="/${g.image}" alt="" width="640" height="360" loading="lazy">
          <span class="badge">${esc(g.badge)}</span>
        </a>
        <div class="body">
          <h2>${esc(g.title)}</h2>
          <p>${esc(g.description)}</p>
          <p class="meta">${esc(g.controls)} · <span class="ver">v${esc(g.version)}</span></p>
          <a class="btn" href="./${g.slug}/">Jogar</a>
        </div>
      </article>`,
    )
    .join('');

// Troca {{SITE_NAME}}, {{VERSION}} (do site), {{VERSION:<slug>}} (de um jogo), {{SITE_URL}}, {{BASE}} e <!--GAMES-->
// nos HTML antes de o Vite processá-los.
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
        .replace('<!--GAMES-->', gameCards()),
  },
};

export default defineConfig({
  base,
  // site com várias páginas: caminhos inexistentes dão 404 (em vez de cair no index.html)
  appType: 'mpa',
  plugins: [siteHtml],
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: {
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
