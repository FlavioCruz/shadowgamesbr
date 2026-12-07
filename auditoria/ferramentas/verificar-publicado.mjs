// node auditoria/ferramentas/verificar-publicado.mjs [url-base]
// Depois de publicar: abre os dois jogos de cidade no site (por omissão o publicado) e confere que carregam com a
// versão certa, que as pessoas modeladas carregam, que o jogador anda e que um carro anda. Sai com código 1 se algo falhar.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const BASE = (process.argv[2] || 'https://flaviocruz.github.io/shadowgamesbr/').replace(/\/?$/, '/');
const config = readFileSync(new URL('../../games.config.js', import.meta.url), 'utf8');
const version = slug => new RegExp(`slug: '${slug}',\\s*version: '([^']+)'`).exec(config)?.[1];
const JOGOS = [
  { slug: 'a-invicta', key: 'aInvicta.v1', start: 'aliados' },
  { slug: 'cidade-maravilhosa', key: 'cidadeMaravilhosa.v1', start: 'drummond' }
];
let falhas = 0;
const ok = (c, msg) => {
  console.log(`${c ? '  ✔' : '  ✘'} ${msg}`);
  if (!c) falhas++;
};
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const j of JOGOS) {
  console.log(`== ${j.slug} (${BASE})`);
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  // o bloqueio do ponteiro pede um clique de verdade: aqui as ações vêm do script
  page.on('pageerror', e => !/Pointer Lock/i.test(String(e)) && errors.push(String(e)));
  page.on('console', m => m.type() === 'error' && !/X4122|X3595|X4008|X3557|X3550|getProgramInfoLog|favicon/.test(m.text()) && errors.push(m.text().slice(0, 200)));
  await page.addInitScript(([k, s]) => localStorage.setItem(k, JSON.stringify({ v: 1, volume: 0, range: 1, scale: 1, sens: 1, fps: false, start: s, quality: 'alto' })), [j.key, j.start]);
  // sem cache: confere o que está no ar agora
  const res = await page.goto(`${BASE}${j.slug}/?t=${Date.now()}`);
  ok(res?.status() === 200, `carrega (HTTP ${res?.status()})`);
  const menu = await page.waitForFunction(() => window.__invicta?.mode === 'menu', null, { timeout: 180000 }).then(() => true, () => false);
  const ver = menu ? (await page.textContent('#menu .ver'))?.trim() : '';
  ok(ver === 'v' + version(j.slug), `versão no menu ${ver} (esperada v${version(j.slug)})`);
  await page.click('#goPlay');
  const started = await page.waitForFunction(() => window.__invicta?.mode === 'play', null, { timeout: 240000 }).then(() => true, () => false);
  const start = started ? await page.evaluate(() => window.__invicta.player()) : null;
  ok(started && Number.isFinite(start?.y), `entra no jogo (chão a ${start?.y?.toFixed(1)} m)`);
  // as pessoas modeladas (do ramo mapa, como os mapas): carregadas e nas ruas
  if (started) {
    const crowd = await page.waitForFunction(() => window.__invicta.crowd?.()?.kinds > 0 && window.__invicta.crowd().near + window.__invicta.crowd().far > 0 && window.__invicta.crowd(), null, { timeout: 60000, polling: 500 }).then(h => h.jsonValue(), () => null);
    ok(!!crowd, `pessoas modeladas nas ruas${crowd ? ` (${crowd.kinds} pessoas, ${crowd.near + crowd.far} desenhadas)` : ''}`);
  }
  if (start) {
    await page.keyboard.down('KeyW');
    await page.waitForFunction(s => { const p = window.__invicta.player(); return Math.hypot(p.x - s.x, p.z - s.z) > 1; }, start, { timeout: 20000, polling: 250 }).catch(() => {});
    await page.keyboard.up('KeyW');
    const p = await page.evaluate(() => window.__invicta.player());
    ok(Math.hypot(p.x - start.x, p.z - start.z) > 1, 'o jogador anda');
    ok(await page.evaluate(() => window.__invicta.nearestCar()), 'entra num carro estacionado');
    await page.keyboard.down('KeyW');
    await page.waitForFunction(() => window.__invicta.speed() > 3, null, { timeout: 30000, polling: 250 }).catch(() => {});
    const v = await page.evaluate(() => window.__invicta.speed());
    await page.keyboard.up('KeyW');
    ok(v > 3, `o carro anda (${(v * 3.6).toFixed(0)} km/h)`);
  }
  ok(errors.length === 0, `sem erros no console${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
  await page.close();
}
await browser.close();
console.log(falhas ? `${falhas} falha(s)` : 'tudo certo');
process.exit(falhas ? 1 : 0);
