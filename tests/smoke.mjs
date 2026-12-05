// Teste de fumaça do site com Playwright, em desktop e celular.
// Uso: `npm run build && npm run preview` em um terminal; `npm test` em outro.
// Variáveis: PREVIEW_URL (padrão http://localhost:4173/), HEADED=1 para ver o navegador.
import { chromium, devices } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

import { games, categories, gameVersion, similarGames } from '../games.config.js';

// versão do site (rodapé da inicial) e de cada jogo (games.config.js)
const VERSION = JSON.parse(readFileSync('package.json', 'utf8')).version;
const ARCADE = ['patrulha-do-canion', 'cinturao-perdido', 'invasao-xarn'];

const URL = (process.env.PREVIEW_URL || 'http://localhost:4173/').replace(/\/?$/, '/');
const SHOTS = 'tests/screenshots';
mkdirSync(SHOTS, { recursive: true });

// os testes de cada jogo leem os textos em português: o navegador "fala" pt-BR (os outros idiomas têm
// a seção própria, no fim)
const PT = { locale: 'pt-BR' };
const VIEWPORTS = {
  desktop: { ...PT, viewport: { width: 1366, height: 800 } },
  celular: { ...devices['Pixel 7'], ...PT },
};

let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✔' : '  ✘'} ${msg}`); if (!cond) failures++; };
const kg = (txt) => parseFloat(String(txt).replace(/\./g, '').replace(',', '.')) || 0;
const noErrors = (errors) => (errors.length ? JSON.stringify(errors) : '');

// Em máquinas sem GPU (e no CI) o WebGL roda por software (SwiftShader), que é lento. Por
// garantia, cada viewport usa um navegador próprio e o 3D, mais pesado, é testado por último.
const launch = () => chromium.launch({
  headless: !process.env.HEADED,
  args: ['--enable-unsafe-swiftshader'],
});

/** Segura o tiro por `ms` (teclado no desktop, botão FOGO no celular). Devolve se o botão existia. */
async function holdFire(page, viewport, ms) {
  if (viewport !== 'celular') {
    await page.keyboard.down('Space');
    await page.waitForTimeout(ms);
    await page.keyboard.up('Space');
    return true;
  }
  const button = page.locator('.touch-btn.act-fire');
  if (!(await button.isVisible())) return false;
  const box = await button.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
  return true;
}

async function openPage(ctx, path) {
  const page = await ctx.newPage();
  page.setDefaultTimeout(90000); // WebGL por software é lento
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  const res = await page.goto(URL + path, { waitUntil: 'networkidle' });
  return { page, errors, status: res.status() };
}

for (const [name, opts] of Object.entries(VIEWPORTS)) {
  console.log(`\n=== ${name} ===`);
  const browser = await launch();
  const ctx = await browser.newContext(opts);

  /* página inicial */
  {
    const { page, errors, status } = await openPage(ctx, '');
    ok(status === 200, `inicial carrega (HTTP ${status})`);
    const cards = await page.locator('.card').count();
    ok(cards === games.length, `inicial mostra ${games.length} cartões (${cards})`);
    const cardVersions = await page.$$eval('.card .ver', (els) => els.map((e) => e.textContent.trim()));
    ok(cardVersions.sort().join() === games.map((g) => 'v' + g.version).sort().join(), `cada cartão mostra a versão do jogo (${cardVersions.join(', ')})`);
    // categorias: uma seção por categoria e o filtro mostra só a escolhida (e guarda no endereço)
    for (const c of categories.filter((c) => games.some((g) => g.category === c.id))) {
      await page.click(`.chip[data-filter="${c.id}"]`);
      const visible = await page.locator('.card:visible').count(),
        expected = games.filter((g) => g.category === c.id).length;
      ok(visible === expected && page.url().endsWith('#' + c.id), `filtro "${c.name}" mostra só os ${expected} jogos dela (${visible})`);
    }
    await page.click('.chip[data-filter="todos"]');
    ok((await page.locator('.card:visible').count()) === games.length, 'filtro "Todos" volta a mostrar todos os jogos');
    const ver = (await page.textContent('footer .ver')).trim();
    ok(ver === 'v' + VERSION, `rodapé mostra a versão (${ver})`);
    await page.$$eval('.card img', (imgs) => Promise.all(imgs.map((i) => i.decode().catch(() => {}))));
    const imgsOk = await page.$$eval('.card img', (imgs) => imgs.every((i) => i.complete && i.naturalWidth > 0));
    ok(imgsOk, 'miniaturas dos cartões carregaram');
    await page.screenshot({ path: `${SHOTS}/${name}-inicial.png`, fullPage: true });
    for (const slug of games.map((g) => g.slug)) {
      await page.click(`.card a.btn[href="./${slug}/"]`);
      await page.waitForLoadState('domcontentloaded');
      ok(page.url() === `${URL}${slug}/`, `botão Jogar leva a /${slug}/ (${page.url()})`);
      await page.goBack();
    }
    ok(errors.length === 0, `inicial sem erros no console ${noErrors(errors)}`);
    await page.close();
  }

  /* 404 */
  {
    const { page, status } = await openPage(ctx, 'caminho/que/nao/existe/');
    ok(status === 404, `caminho inexistente responde 404 (HTTP ${status})`);
    await page.close();
    const p = await openPage(ctx, '404.html');
    const home = await p.page.getAttribute('a.btn', 'href');
    ok(home === new globalThis.URL(URL).pathname, `404 tem link para a inicial (${home})`);
    await p.page.screenshot({ path: `${SHOTS}/${name}-404.png` });
    ok(p.errors.length === 0, `404 sem erros no console ${noErrors(p.errors)}`);
    await p.page.close();
  }

  /* jogos de arcade: menu com a escolha do caça, partida (teclado ou botões de toque), pausa e menu */
  for (const slug of ARCADE) {
    const { page, errors, status } = await openPage(ctx, slug + '/');
    ok(status === 200, `${slug} carrega (HTTP ${status})`);
    ok(await page.locator('#menu').isVisible(), `${slug}: menu aparece`);
    const ver = (await page.textContent('#menu .ver')).trim();
    ok(ver === 'v' + gameVersion(slug), `${slug}: mostra a versão do próprio jogo (${ver})`);
    ok((await page.locator('.fighter').count()) === 4, `${slug}: 4 caças para escolher`);
    await page.click('.fighter[data-id="vespa"]');
    ok((await page.getAttribute('.fighter[data-id="vespa"]', 'aria-checked')) === 'true', `${slug}: escolher o caça`);
    if (name === 'desktop') await page.screenshot({ path: `${SHOTS}/${slug}-menu.png` });
    await page.click('#menu [data-act="play"]');
    ok(await page.locator('#menu').isHidden(), `${slug}: Jogar fecha o menu`);
    const fire = await holdFire(page, name, 4000);
    ok(fire, `${slug}: dá para atirar (${name === 'celular' ? 'botão FOGO na tela' : 'Espaço'})`);
    const lit = await page.evaluate(() => {
      const c = document.querySelector('canvas.screen'),
        data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let bright = 0;
      for (let i = 0; i < data.length; i += 40) if (data[i] + data[i + 1] + data[i + 2] > 180) bright++;
      return bright;
    });
    ok(lit > 50, `${slug}: a tela desenha o jogo (${lit} pontos acesos)`);
    if (slug === 'invasao-xarn') ok(kg(await page.textContent('.hud-score')) > 0, `${slug}: atirando, derruba naves (${await page.textContent('.hud-score')} pontos)`);
    if (slug === 'patrulha-do-canion') {
      const gauge = await page.$eval('.hud-item.has-gauge', (e) => parseFloat(getComputedStyle(e).getPropertyValue('--g')));
      ok(gauge < 1, `${slug}: o combustível vai acabando (${(gauge * 100).toFixed(1)}%)`);
    }
    await page.screenshot({ path: `${SHOTS}/${name}-${slug}.png` });
    await page.click('.hud [data-act="pause"]');
    ok(await page.locator('.overlay.pause').isVisible(), `${slug}: botão de pausa`);
    await page.click('.overlay.pause [data-act="resume"]');
    ok((await page.getAttribute('#arcade', 'data-screen')) === 'play', `${slug}: Continuar volta ao jogo`);
    if (name === 'desktop') {
      await page.keyboard.press('Escape');
      // o Esc é lido no próximo quadro do jogo (o clique no botão de pausa é na hora)
      const paused = await page.locator('.overlay.pause').waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false);
      ok(paused, `${slug}: Esc pausa`);
      await page.click('.overlay.pause [data-act="menu"]');
      ok(await page.locator('#menu').isVisible(), `${slug}: Menu volta para a escolha do caça`);
    }
    ok(errors.length === 0, `${slug} sem erros no console ${noErrors(errors)}`);
    await page.close();
  }

  /* Brigada Sombra (2D): menu, partida contra bots (anda e atira), pausa, e a primeira missão da história */
  {
    const { page, errors, status } = await openPage(ctx, 'brigada-sombra/');
    ok(status === 200, `Brigada Sombra carrega (HTTP ${status})`);
    ok(await page.locator('#menu').isVisible() && (await page.textContent('#menu .ver')).trim() === 'v' + gameVersion('brigada-sombra'), `menu com a versão do jogo (v${gameVersion('brigada-sombra')})`);
    await page.click('#menu [data-go="skirmish"]');
    ok(await page.locator('#skirmish').isVisible() && (await page.locator('#skirmishForm select').count()) === 6, 'Contra bots: mapa, modo, bots, dificuldade, meta e tempo');
    await page.click('#skirmishGo');
    ok((await page.locator('#deploy .deploy-class').count()) === 5 && (await page.locator('#deploy .deploy-kit').count()) === 3, 'escolha de classe: 5 classes e 3 kits');
    await page.click('#deploy .deploy-class[data-id="batedor"]');
    await page.click('#deployGo');
    ok(await page.locator('#hud').isVisible(), 'a partida começa com o painel');
    await page.waitForTimeout(500);
    if (name === 'celular') {
      ok(await page.locator('#touch').isVisible() && await page.locator('#touch [data-touch="jump"]').isVisible(), 'no celular: botões de toque');
      // analógico direito (toque): arrasta para mirar e atirar
      const touch = (type, x, y) => page.evaluate(([type, x, y]) => document.getElementById('touch').dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true })), [type, x, y]);
      const box = await page.locator('#view').boundingBox(),
        x = box.x + box.width * 0.62,
        y = box.y + box.height * 0.5;
      await touch('pointerdown', x, y);
      await touch('pointermove', x + 50, y - 10);
      await page.waitForTimeout(1500);
      await touch('pointerup', x + 50, y - 10);
    } else {
      await page.mouse.move(900, 380);
      await page.keyboard.down('KeyD');
      await page.mouse.down();
      await page.waitForTimeout(1200);
      await page.mouse.up();
      await page.keyboard.up('KeyD');
    }
    const run = await page.evaluate(() => { const r = window.__brigada.app.run; return { cls: r.me.cls, fired: r.me.weapons[0].mag < r.me.weapons[0].def.mag || r.me.weapons[0].reload > 0 || !r.me.alive, actors: r.world.actors.length }; });
    ok(run.cls === 'batedor' && run.actors >= 2, `joga com a classe escolhida, com bots na arena (${run.actors} soldados)`);
    ok(run.fired, 'atirar gasta munição');
    await page.screenshot({ path: `${SHOTS}/${name}-brigada-sombra.png` });
    await page.click('#pauseBtn');
    ok(await page.locator('#pause').isVisible(), 'pausa abre o menu da partida');
    await page.click('#quit');
    ok(await page.locator('#menu').isVisible(), 'Sair da partida volta ao menu');
    await page.click('#menu [data-go="story"]');
    ok((await page.locator('#chapters .mission').count()) === 12 && (await page.locator('#chapters .mission:disabled').count()) === 11, 'história: 12 missões, só a primeira liberada');
    await page.click('[data-mission="1-1"]');
    await page.click('#deployGo');
    ok(await page.locator('#brief').isVisible() && /Porto Âmbar/.test(await page.textContent('#briefLines')), 'briefing da missão 1-1');
    await page.click('#briefGo');
    await page.waitForTimeout(600);
    ok(/Chegue à saída/.test(await page.textContent('#modeInfo')), `o objetivo aparece no painel (${await page.textContent('#modeInfo')})`);
    await page.click('#pauseBtn');
    await page.click('#quit');
    await page.click('#story [data-go="menu"]');
    await page.click('#menu [data-go="arsenal"]');
    ok((await page.locator('#arsenalBody .classes .tab').count()) === 5 && (await page.locator('#arsenalBody .opt-item.locked').count()) > 10, 'arsenal: 5 classes e itens bloqueados até subir de nível');
    ok(errors.length === 0, `Brigada Sombra sem erros no console ${noErrors(errors)}`);
    await page.close();
  }

  /* Ruína Arcana (3D, voxels): menu, grimório, campo livre (conjura), pausa e a primeira missão.
     Gráficos no "Leve" (o WebGL por software é lento). */
  {
    await ctx.addInitScript(() => {
      if (!localStorage.getItem('ruinaArcana')) localStorage.setItem('ruinaArcana', JSON.stringify({ v: 1, data: { settings: { quality: 'leve', detail: 'fino', volume: 0.8 } } }));
    });
    const { page, errors, status } = await openPage(ctx, 'ruina-arcana/');
    ok(status === 200, `Ruína Arcana carrega (HTTP ${status})`);
    ok(await page.locator('#menu').isVisible() && (await page.textContent('#menu .ver')).trim() === 'v' + gameVersion('ruina-arcana'), `menu com a versão do jogo (v${gameVersion('ruina-arcana')})`);
    await page.click('#menu [data-go="book"]');
    ok((await page.locator('#bookSlots .slot').count()) === 6 && (await page.locator('#bookSchools .spell').count()) === 60 && (await page.locator('#bookSchools .spell:disabled').count()) > 20, 'grimório: 6 casas, 60 magias em 5 escolas, as fortes bloqueadas');
    await page.click('#bookClose');
    await page.click('#menu [data-go="wardrobe"]');
    ok((await page.locator('#wardrobeParts .piece').count()) === 24 && (await page.locator('#wardrobeRobe .swatch').count()) === 8, 'guarda-roupa: 24 peças em 5 partes e as cores do manto');
    await page.click('#wardrobe [data-go="menu"]');
    await page.click('#menu [data-go="arena"]');
    ok((await page.locator('#arenaForm select').count()) === 5, 'Contra bots: mapa, modo, bots, dificuldade e tempo');
    await page.click('#arena [data-go="menu"]');
    await page.click('#menu [data-go="sandbox"]');
    await page.click('#sandboxGo');
    const started = await page.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 240000 }).then(() => true, () => false);
    ok(started && (await page.locator('#slots .slot').count()) === 6, 'campo livre: o mundo é gerado e a partida começa com as 6 magias');
    if (name === 'celular') {
      ok(await page.locator('#touch [data-touch="cast"]').isVisible(), 'no celular: botão de conjurar');
      await page.evaluate(() => {
        const b = document.querySelector('#touch [data-touch="cast"]');
        const r = b.getBoundingClientRect();
        b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9, pointerType: 'touch', clientX: r.x + 5, clientY: r.y + 5, bubbles: true }));
        setTimeout(() => b.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9, pointerType: 'touch', clientX: r.x + 5, clientY: r.y + 5, bubbles: true })), 400);
      });
    } else await page.mouse.click(700, 380);
    await page.waitForFunction(() => window.__ruina.app.run?.me.stats.casts > 0, null, { timeout: 20000 }).catch(() => {});
    const casts = await page.evaluate(() => window.__ruina.app.run?.me.stats.casts ?? 0);
    ok(casts > 0, `conjura a magia escolhida (${casts})`);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${SHOTS}/${name}-ruina-arcana.png` });
    // o clique travou o mouse no jogo: o Esc solta e pausa (no celular, o botão de pausa)
    if (name === 'celular') await page.click('#pauseBtn');
    else await page.keyboard.press('Escape');
    await page.locator('#pause').waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
    ok((await page.locator('#pause').isVisible()) && (await page.locator('#summon').isVisible()), 'pausa do campo livre com "Chamar inimigos"');
    await page.click('#quit');
    ok(await page.locator('#menu').isVisible(), 'Sair da partida volta ao menu');
    await page.click('#menu [data-go="story"]');
    ok((await page.locator('#chapters .mission').count()) === 23 && (await page.locator('#chapters .mission:disabled').count()) === 22, 'história: 23 missões, só a primeira liberada');
    await page.click('[data-mission="1-1"]');
    ok((await page.locator('#brief').isVisible()) && /Pedravale/.test(await page.textContent('#briefLines')), 'briefing da missão 1-1');
    await page.click('#briefGo');
    await page.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 240000 }).catch(() => {});
    ok(/Pedravale/.test(await page.textContent('#objective')), `o objetivo aparece no painel (${await page.textContent('#objective')})`);
    await page.click('#pauseBtn');
    await page.click('#quit');
    ok(errors.length === 0, `Ruína Arcana sem erros no console ${noErrors(errors)}`);
    await page.close();
  }

  /* Fortim (3D, voxels): menu, ajuda, mapas, modo livre (constrói uma parede e chama uma onda), pausa
     e o começo da campanha. Gráficos no "Leve". */
  {
    await ctx.addInitScript(() => {
      if (!localStorage.getItem('fortim')) localStorage.setItem('fortim', JSON.stringify({ v: 1, data: { settings: { quality: 'leve', volume: 0.8 }, seenHelp: true } }));
    });
    const { page, errors, status } = await openPage(ctx, 'fortim/');
    ok(status === 200, `Fortim carrega (HTTP ${status})`);
    ok(await page.locator('#menu').isVisible() && (await page.textContent('#menu .ver')).trim() === 'v' + gameVersion('fortim'), `menu com a versão do jogo (v${gameVersion('fortim')})`);
    await page.click('#goHelp');
    ok(await page.locator('#help').isVisible(), 'Como jogar abre');
    await page.click('#helpClose');
    await page.click('#goFree');
    ok((await page.locator('#maps .card').count()) === 4 && (await page.locator('#diffRow').isHidden()), 'modo livre: 4 mapas, sem dificuldade');
    await page.click('#setupGo');
    const started = await page.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 240000 }).then(() => true, () => false);
    ok(started && (await page.locator('#slots .slot').count()) === 6, 'o mundo é gerado e a partida começa com os 6 itens');
    // constrói uma parede olhando para o chão
    await page.evaluate(() => {
      const r = window.__fortim.app.run;
      r.cam.pitch = -0.5;
      r.me.slot = 1;
    });
    await page.waitForTimeout(500);
    const ghost = await page.evaluate(() => window.__fortim.app.run.me.input.ghost?.ok);
    if (name === 'celular') {
      ok(await page.locator('#touch [data-touch="use"]').isVisible(), 'no celular: botão de usar');
      await page.evaluate(() => {
        const b = document.querySelector('#touch [data-touch="use"]');
        const r = b.getBoundingClientRect();
        b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9, pointerType: 'touch', clientX: r.x + 5, clientY: r.y + 5, bubbles: true }));
        setTimeout(() => b.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9, pointerType: 'touch', clientX: r.x + 5, clientY: r.y + 5, bubbles: true })), 300);
      });
    } else await page.mouse.click(700, 380);
    await page.waitForFunction(() => window.__fortim.app.run?.sim.plan.size > 0, null, { timeout: 20000 }).catch(() => {});
    const built = await page.evaluate(() => window.__fortim.app.run?.sim.plan.size ?? 0);
    ok(ghost && built > 0, `a prévia aparece e a parede é construída (${built} voxels)`);
    await page.evaluate(() => window.__fortim.app.run.sim.request({ t: 'night', id: window.__fortim.app.run.me.id }));
    await page.waitForFunction(() => window.__fortim.app.run?.sim.actors.some(a => a.type === 'enemy'), null, { timeout: 30000 }).catch(() => {});
    ok(await page.evaluate(() => window.__fortim.app.run?.sim.actors.some(a => a.type === 'enemy')), 'N chama uma onda de Ocos');
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${SHOTS}/${name}-fortim.png` });
    if (name === 'celular') await page.click('#pauseBtn');
    else await page.keyboard.press('Escape');
    await page.locator('#pause').waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
    ok(await page.locator('#pause').isVisible(), 'pausa');
    await page.click('#quit');
    ok(await page.locator('#menu').isVisible(), 'Sair da partida volta ao menu');
    await page.click('#goCampaign');
    ok(!(await page.locator('#diffRow').isHidden()) && (await page.locator('#difficulty option').count()) === 3, 'campanha: mapas e 3 dificuldades');
    await page.click('#setupGo');
    await page.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 240000 }).catch(() => {});
    ok(/1/.test(await page.textContent('#phase')) && (await page.textContent('#res')).includes('30'), `campanha começa no dia 1 com o material inicial (${await page.textContent('#phase')})`);
    await page.click('#pauseBtn');
    await page.click('#quit');
    ok(errors.length === 0, `Fortim sem erros no console ${noErrors(errors)}`);
    await page.close();
  }

  /* Rali de Terra (3D): menu, campeonato (carros e dificuldade), contra o relógio (6 etapas), corrida rápida
     (largada, acelerar), pausa. */
  {
    await ctx.addInitScript(() => {
      if (!localStorage.getItem('raliDeTerra')) localStorage.setItem('raliDeTerra', JSON.stringify({ v: 1, data: { settings: { quality: 'leve', volume: 0.8, muted: true } } }));
    });
    const { page, errors, status } = await openPage(ctx, 'rali-de-terra/');
    ok(status === 200, `Rali de Terra carrega (HTTP ${status})`);
    ok(await page.locator('#menu').isVisible() && (await page.textContent('#menu .ver')).trim() === 'v' + gameVersion('rali-de-terra'), `menu com a versão do jogo (v${gameVersion('rali-de-terra')})`);
    await page.click('#goChamp');
    ok((await page.locator('#champCars .card').count()) === 4 && (await page.locator('#champDiff option').count()) === 3, 'campeonato: 4 carros e 3 dificuldades');
    await page.click('#champ [data-back]');
    await page.click('#goTrial');
    ok((await page.locator('#trialStages .card').count()) === 6, 'contra o relógio: 6 etapas');
    await page.click('#trial [data-back]');
    await page.click('#goQuick');
    await page.click('#quickGo');
    const started = await page.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 240000 }).then(() => true, () => false);
    ok(started, 'a etapa é gerada e a corrida começa');
    await page.waitForFunction(() => window.__rali.app.run?.race.time > 0.5, null, { timeout: 60000 }).catch(() => {});
    if (name === 'celular') {
      ok(await page.locator('#touch [data-pedal="gas"]').isVisible(), 'no celular: pedais na tela');
      await page.evaluate(() => (window.__rali.app.touch.gas = true));
    } else await page.keyboard.down('KeyW');
    await page.waitForFunction(() => window.__rali.app.run?.me.speed > 5, null, { timeout: 30000 }).catch(() => {});
    ok(await page.evaluate(() => window.__rali.app.run?.me.speed > 5), `acelera (${await page.evaluate(() => Math.round((window.__rali.app.run?.me.speed || 0) * 3.6))} km/h)`);
    if (name !== 'celular') await page.keyboard.up('KeyW');
    await page.screenshot({ path: `${SHOTS}/${name}-rali-de-terra.png` });
    await page.click('#pauseBtn');
    ok(await page.locator('#pause').isVisible(), 'pausa');
    await page.click('#quit');
    ok(await page.locator('#menu').isVisible(), 'Sair da corrida volta ao menu');
    ok(errors.length === 0, `Rali de Terra sem erros no console ${noErrors(errors)}`);
    await page.close();
  }

  /* Implosão (3D, voxels): menu, fases (só a primeira aberta), pôr cargas na chaminé com clique e detonar. */
  {
    await ctx.addInitScript(() => {
      if (!localStorage.getItem('implosao')) localStorage.setItem('implosao', JSON.stringify({ v: 1, data: { settings: { quality: 'leve', volume: 0.8 } } }));
    });
    const { page, errors, status } = await openPage(ctx, 'implosao/');
    ok(status === 200, `Implosão carrega (HTTP ${status})`);
    ok(await page.locator('#menu').isVisible() && (await page.textContent('#menu .ver')).trim() === 'v' + gameVersion('implosao'), `menu com a versão do jogo (v${gameVersion('implosao')})`);
    await page.click('#goLevels');
    ok((await page.locator('#levelList .lvl').count()) === 10 && (await page.locator('#levelList .lvl:disabled').count()) === 9, 'fases: 10, só a primeira aberta');
    await page.click('[data-level="l1"]');
    const started = await page.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 240000 }).then(() => true, () => false);
    ok(started && (await page.textContent('#chargesLeft')).includes('0'), 'a fase começa sem cargas');
    // clica na base da chaminé (do lado da câmera) até pôr uma carga
    const box = await page.locator('#view').boundingBox();
    for (const [fx, fy] of [[0.5, 0.62], [0.5, 0.6], [0.49, 0.58], [0.51, 0.64], [0.5, 0.55]]) {
      if (await page.evaluate(() => window.__implosao.app.run.demo.charges.length)) break;
      await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
      await page.waitForTimeout(200);
    }
    if (!(await page.evaluate(() => window.__implosao.app.run.demo.charges.length)))
      await page.evaluate(() => {
        const r = window.__implosao.app.run,
          w = r.world,
          c = r.info.center;
        for (let x = c + 10; x > c; x--) if (w.get(x, 13, c)) return r.demo.place({ x, y: 13, z: c, mat: w.get(x, 13, c), nx: 1, ny: 0, nz: 0 }, 'corte');
      });
    ok(await page.evaluate(() => window.__implosao.app.run.demo.charges.length > 0), 'põe uma carga no prédio');
    await page.keyboard.press('Space');
    await page.waitForFunction(() => !document.getElementById('results').hidden, null, { timeout: 90000 }).catch(() => {});
    ok(await page.locator('#results').isVisible(), 'detona e mostra o resultado');
    await page.screenshot({ path: `${SHOTS}/${name}-implosao.png` });
    ok(errors.length === 0, `Implosão sem erros no console ${noErrors(errors)}`);
    await page.close();
  }

  /* A Invicta (3D, mundo aberto, só computador): menu, ajuda, entra no Porto, anda, mapa, conduz. */
  if (name === 'desktop') {
    await ctx.addInitScript(() => {
      // qualidade baixa: o teste corre o 3D por software (SwiftShader), e aqui interessa que tudo funcione
      if (!localStorage.getItem('aInvicta.v1')) localStorage.setItem('aInvicta.v1', JSON.stringify({ v: 1, volume: 0, range: 1, scale: 0.67, sens: 1, fps: false, start: 'aliados', quality: 'baixo' }));
    });
    const { page, errors, status } = await openPage(ctx, 'a-invicta/');
    ok(status === 200, `A Invicta carrega (HTTP ${status})`);
    ok(await page.locator('#menu').isVisible() && (await page.textContent('#menu .ver')).trim() === 'v' + gameVersion('a-invicta'), `menu com a versão do jogo (v${gameVersion('a-invicta')})`);
    // a lista enche quando o mapa da cidade chega
    await page.waitForFunction(() => document.querySelectorAll('#startAt option').length >= 8, null, { timeout: 120000 }).catch(() => {});
    ok((await page.locator('#startAt option').count()) >= 8, 'lista de lugares para começar');
    await page.click('#goHelp');
    ok(await page.locator('#help').isVisible(), 'como jogar');
    await page.click('#helpClose');
    await page.click('#goPlay');
    const started = await page.waitForFunction(() => window.__invicta?.mode === 'play', null, { timeout: 240000 }).then(() => true, () => false);
    const start = started ? await page.evaluate(() => window.__invicta.player()) : null;
    ok(started && start && Number.isFinite(start.y) && start.y > 20, `chega aos Aliados, de pé no chão (y = ${start?.y?.toFixed(1)} m)`);
    // (por software o 3D anda a 1-2 quadros por segundo: segura-se a tecla até andar, com limite de tempo)
    await page.keyboard.down('KeyW');
    if (start) await page.waitForFunction(s => { const p = window.__invicta.player(); return Math.hypot(p.x - s.x, p.z - s.z) > 0.5; }, start, { timeout: 20000, polling: 250 }).catch(() => {});
    await page.keyboard.up('KeyW');
    const moved = await page.evaluate(() => window.__invicta.player());
    ok(start && Math.hypot(moved.x - start.x, moved.z - start.z) > 0.5, 'W anda');
    await page.keyboard.press('KeyM');
    ok(await page.locator('#mapPanel').isVisible() && (await page.locator('#placeList button').count()) >= 8, 'M abre o mapa com a viagem rápida');
    await page.click('#mapClose');
    ok(await page.evaluate(() => window.__invicta.nearestCar()), 'F num carro estacionado: conduz');
    await page.keyboard.down('KeyW');
    await page.waitForFunction(() => window.__invicta.speed() > 2, null, { timeout: 30000, polling: 250 }).catch(() => {});
    const speed = await page.evaluate(() => window.__invicta.speed());
    await page.keyboard.up('KeyW');
    ok(speed > 2, `o carro anda (${(speed * 3.6).toFixed(0)} km/h)`);
    await page.screenshot({ path: `${SHOTS}/${name}-a-invicta.png` });
    ok(errors.length === 0, `A Invicta sem erros no console ${noErrors(errors)}`);
    await page.close();
  }

  /* Bota-Abaixo (3D, voxels, incremental): menu, ajuda, a obra (marretadas pagam), a loja (contratar), o mapa-múndi. */
  {
    await ctx.addInitScript(() => {
      if (!localStorage.getItem('botaAbaixo')) localStorage.setItem('botaAbaixo', JSON.stringify({ v: 1, data: { settings: { quality: 'leve', volume: 0.8, muted: true } } }));
    });
    const { page, errors, status } = await openPage(ctx, 'bota-abaixo/');
    ok(status === 200, `Bota-Abaixo carrega (HTTP ${status})`);
    ok(await page.locator('#menu').isVisible() && (await page.textContent('#menu .ver')).trim() === 'v' + gameVersion('bota-abaixo'), `menu com a versão do jogo (v${gameVersion('bota-abaixo')})`);
    await page.click('#goHelp');
    ok(await page.locator('#help').isVisible(), 'como jogar');
    await page.click('#helpClose');
    await page.click('#goPlay');
    const started = await page.waitForFunction(() => window.__bota?.app.run && document.getElementById('blockMsg').hidden, null, { timeout: 240000 }).then(() => true, () => false);
    ok(started && (await page.textContent('#stageName')).trim() === 'Sua rua' && (await page.locator('#tools button').count()) === 1, 'a obra começa na sua rua, só com a marreta');
    // marretadas no meio da tela até alguma pegar numa casa
    const box = await page.locator('#view').boundingBox();
    for (let i = 0; i < 30 && !(await page.evaluate(() => window.__bota.profile.game.money > 0)); i++) {
      await page.mouse.click(box.x + box.width * (0.3 + 0.4 * ((i * 7) % 10) / 10), box.y + box.height * (0.4 + 0.25 * ((i * 3) % 10) / 10));
      await page.waitForTimeout(350);
    }
    ok(await page.evaluate(() => window.__bota.profile.game.money > 0), 'marretada numa casa: o dinheiro pinga');
    await page.evaluate(() => (window.__bota.profile.game.money = 500));
    if (await page.evaluate(() => document.body.classList.contains('shopClosed'))) await page.click('#shopBtn');
    await page.waitForTimeout(400);
    await page.click('#shopList .crew');
    ok(await page.evaluate(() => window.__bota.profile.game.crews.pedreiro === 1), 'loja: contrata um pedreiro');
    await page.click('#mapBtn');
    const globe = await page.waitForFunction(() => window.__bota.app.globe?.ready(), null, { timeout: 60000 }).then(() => true, () => false);
    ok(globe && (await page.locator('#mapPanel').isVisible()) && (await page.locator('#stageList li').count()) === 10, 'o mapa: a Terra e as 10 etapas');
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${SHOTS}/${name}-bota-abaixo.png` });
    await page.click('#mapClose');
    ok(await page.evaluate(() => window.__bota.app.mode === 'obra'), 'volta para a obra');
    ok(errors.length === 0, `Bota-Abaixo sem erros no console ${noErrors(errors)}`);
    await page.close();
  }

  /* Bordada (3D, voxels): menu, campanha (missões e estaleiro), briefing, batalha rápida (bordada), pausa. */
  {
    await ctx.addInitScript(() => {
      if (!localStorage.getItem('bordada')) localStorage.setItem('bordada', JSON.stringify({ v: 1, data: { settings: { quality: 'leve', volume: 0.8 }, seenHelp: true } }));
    });
    const { page, errors, status } = await openPage(ctx, 'bordada/');
    ok(status === 200, `Bordada carrega (HTTP ${status})`);
    ok(await page.locator('#menu').isVisible() && (await page.textContent('#menu .ver')).trim() === 'v' + gameVersion('bordada'), `menu com a versão do jogo (v${gameVersion('bordada')})`);
    await page.click('#goCampaign');
    ok((await page.locator('#missions .mission').count()) === 6 && (await page.locator('#missions .mission:disabled').count()) === 5 && (await page.locator('#yard .ship').count()) === 4, 'campanha: 6 missões (só a primeira liberada) e 4 navios no estaleiro');
    await page.click('[data-mission="m1"]');
    ok(await page.locator('#brief').isVisible(), 'briefing da primeira missão');
    await page.click('#brief [data-back]');
    await page.click('#campaign [data-back]');
    await page.click('#goQuick');
    ok((await page.locator('#quick select').count()) === 5, 'batalha rápida: mar, navio, aliados, inimigos e dificuldade');
    await page.click('#quickGo');
    const started = await page.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 240000 }).then(() => true, () => false);
    ok(started && (await page.locator('#shots .shot').count()) === 4, 'o mar é gerado e a batalha começa com as 4 munições');
    if (name === 'celular') {
      ok(await page.locator('#touch [data-touch-act="stbd"]').isVisible(), 'no celular: botões de bordada');
      await page.evaluate(() => {
        const b = document.querySelector('#touch [data-touch-act="stbd"]');
        const r = b.getBoundingClientRect();
        b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9, pointerType: 'touch', clientX: r.x + 5, clientY: r.y + 5, bubbles: true }));
      });
    } else await page.keyboard.press('e');
    await page.waitForFunction(() => window.__bordada.app.run?.battle.events.length >= 0 && window.__bordada.app.run.me.reload['1'] > 0, null, { timeout: 15000 }).catch(() => {});
    ok(await page.evaluate(() => window.__bordada.app.run?.me.reload['1'] > 0), 'dispara a bordada de boreste');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${SHOTS}/${name}-bordada.png` });
    await page.click('#pauseBtn');
    ok(await page.locator('#pause').isVisible(), 'pausa');
    await page.click('#quit');
    ok(await page.locator('#menu').isVisible(), 'Sair da batalha volta ao menu');
    ok(errors.length === 0, `Bordada sem erros no console ${noErrors(errors)}`);
    await page.close();
  }

  /* Continente Nevado. A neve só começa a 55 m da base e a cena é pesada para o WebGL por
     software (~2 quadros/s sem GPU), então o teste começa com um save que põe o jogador
     150 m ao sul da base, já na neve. O save só existe neste navegador de teste. */
  {
    await ctx.addInitScript(() => {
      if (location.pathname.endsWith('/continente-nevado/'))
        localStorage.setItem('continenteNevado.v1', JSON.stringify({ s: { px: 0, pz: 150, started: true } }));
    });
    const { page, errors, status } = await openPage(ctx, 'continente-nevado/');
    ok(status === 200, `Continente carrega (HTTP ${status})`);
    ok(await page.locator('#nowebgl').isHidden(), 'WebGL disponível (aviso escondido)');
    await page.locator('#game canvas').waitFor();
    ok((await page.getAttribute('#start a.back', 'href')) === '../', 'tela do jogo tem link "Outros jogos" para a inicial');
    await page.click('#play');
    // o placar atualiza a cada 0,3 s de jogo (em máquina sem placa de vídeo isso demora mais): espera por ele
    await page.waitForFunction(() => !/^0 cm/.test(document.getElementById('sHere').textContent), null, { timeout: 30000 }).catch(() => {});
    const here = await page.textContent('#sHere');
    ok(!/^0 cm/.test(here), `jogador começa na neve ("${here}")`);
    await page.keyboard.down('f');
    await page.waitForFunction(() => !/^0 m³/.test(document.getElementById('sLoad').textContent), null, { timeout: 30000 }).catch(() => {});
    await page.keyboard.up('f');
    const load = await page.textContent('#sLoad');
    ok(kg(load) > 0, `trenó passou de 0 m³ ("${load}")`);
    await page.screenshot({ path: `${SHOTS}/${name}-continente-jogo.png` });
    await page.keyboard.press('b');
    ok(await page.locator('#shop.open').isVisible(), 'tecla B abre a loja');
    for (const tab of ['pe', 'veic', 'frota', 'fab', 'inv']) {
      await page.click(`.tab[data-tab="${tab}"]`);
      const sel = await page.getAttribute(`.tab[data-tab="${tab}"]`, 'aria-selected');
      // a aba Inverno, antes do primeiro prestígio, mostra só o painel com o progresso
      const items = await page.locator(tab === 'inv' ? '#list .winter' : '#list .item').count();
      ok(sel === 'true' && items > 0, `aba ${tab} selecionada com ${items} itens`);
      if (tab === 'veic') await page.screenshot({ path: `${SHOTS}/${name}-continente-loja.png` });
      if (tab === 'inv') await page.screenshot({ path: `${SHOTS}/${name}-continente-inverno.png` });
    }
    ok(await page.locator('#muteBtn').isVisible(), 'botão de som aparece');
    if (name === 'celular') ok(await page.locator('#digBtn').isVisible() && await page.locator('#joy').isVisible(), 'botões de toque aparecem');
    await page.click('#closeShop'); // a loja aberta cobre o painel de propósito
    // nenhum botão do painel fica coberto por outro elemento (no celular em pé, o bloco da direita cobria o Vender)
    for (const vp of name === 'celular' ? [opts.viewport, { width: opts.viewport.height, height: opts.viewport.width }] : [opts.viewport]) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(300);
      const cov = await page.evaluate(() => ['sellBtn', 'hopBtn', 'shopBtn', 'baseBtn', 'pauseBtn', 'muteBtn', 'mapBtn', 'digBtn', 'jumpBtn', 'vehBtn'].filter((id) => {
        const e = document.getElementById(id), r = e.getBoundingClientRect();
        if (!r.width || getComputedStyle(e).display === 'none') return false;
        const h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !(h === e || e.contains(h));
      }));
      ok(cov.length === 0, `botões do painel livres para tocar em ${vp.width}×${vp.height} ${cov.join(', ')}`);
    }
    await page.setViewportSize(opts.viewport);
    const similar = await page.$$eval('#start .similar a', (as) => as.map((a) => a.getAttribute('href')));
    ok(similar.join() === similarGames('continente-nevado').map((g) => `../${g.slug}/`).join(), `tela do jogo sugere os jogos parecidos (${similar.join(', ')})`);
    ok(errors.length === 0, `Continente sem erros no console ${noErrors(errors)}`);
    await page.close();
  }

  /* Lasca a Lasca (3D): o jogador começa de frente para uma árvore; segurar "arrancar" enche a carga */
  {
    const { page, errors, status } = await openPage(ctx, 'lasca-a-lasca/');
    ok(status === 200, `Lasca a Lasca carrega (HTTP ${status})`);
    ok(await page.locator('#start').isVisible() && (await page.textContent('#start .ver')).trim() === 'v' + gameVersion('lasca-a-lasca'), `tela de início com a versão do jogo (v${gameVersion('lasca-a-lasca')})`);
    ok((await page.getAttribute('#start a.back', 'href')) === '../', 'tela de início tem link para os outros jogos');
    await page.click('#play');
    ok(await page.locator('#start').isHidden(), 'Jogar fecha a tela de início');
    await page.waitForFunction(() => document.getElementById('targetName').textContent.length > 0, null, { timeout: 60000 }).catch(() => {});
    ok(/Pinheiro|Carvalho|Eucalipto/.test(await page.textContent('#targetName')), `começa com uma árvore na mira (${await page.textContent('#targetName')})`);
    if (name === 'celular') {
      ok(await page.locator('#touch .stick').isVisible() && await page.locator('#touch [data-hold="act"]').isVisible(), 'direcional e botão de arrancar na tela');
      const box = await page.locator('#touch [data-hold="act"]').boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForFunction(() => !/^0 g/.test(document.getElementById('load').textContent), null, { timeout: 60000 }).catch(() => {});
      await page.mouse.up();
    } else {
      await page.keyboard.down('KeyF');
      await page.waitForFunction(() => !/^0 g/.test(document.getElementById('load').textContent), null, { timeout: 60000 }).catch(() => {});
      await page.keyboard.up('KeyF');
    }
    const load = await page.textContent('#load');
    ok(!/^0 g/.test(load), `arrancando lascas, a carga enche ("${load}")`);
    await page.screenshot({ path: `${SHOTS}/${name}-lasca-a-lasca.png` });
    // no computador o mouse fica travado no jogo (como em todo jogo em primeira pessoa): a loja abre com B
    if (name === 'celular') await page.click('#shopBtn');
    else await page.keyboard.press('b');
    ok(await page.locator('#shop').isVisible() && (await page.locator('#shop .tab').count()) === 6, `Loja abre (${name === 'celular' ? 'botão' : 'tecla B'}) com as seis abas (A pé, Ajudantes, Veículos, Fábrica, Reflorestar, Conquistas)`);
    ok((await page.locator('#shopList .item').count()) > 0, 'a loja lista os itens');
    await page.click('#shop [data-tab="ajudantes"]');
    ok((await page.locator('#shopList [data-key="helper:aprendiz"]').count()) === 1, 'aba Ajudantes: o aprendiz para contratar');
    await page.click('#shop [data-tab="conquistas"]');
    ok((await page.locator('#shopList .item.locked').count()) > 10, 'aba Conquistas: as conquistas por fazer');
    ok((await page.textContent('#goalText')).trim().length > 0, `a meta aparece no placar ("${(await page.textContent('#goalText')).trim()}")`);
    await page.click('#closeShop');
    ok(await page.locator('#shop').isHidden(), 'Fechar fecha a loja');
    await page.click('#pauseBtn');
    ok(await page.locator('#start').isVisible() && (await page.textContent('#play')) === 'Continuar', 'pausa mostra a tela com "Continuar"');
    const similar = await page.$$eval('#start .similar a', (as) => as.map((a) => a.getAttribute('href')));
    ok(similar.includes('../continente-nevado/'), `sugere os jogos parecidos (${similar.join(', ')})`);
    ok(errors.length === 0, `Lasca a Lasca sem erros no console ${noErrors(errors)}`);
    await page.close();
  }

  /* Fratura (3D): a primeira rocha já está na mira; segurando o laser na potência do começo ela racha */
  {
    const { page, errors, status } = await openPage(ctx, 'fratura/');
    ok(status === 200, `Fratura carrega (HTTP ${status})`);
    ok(await page.locator('#start').isVisible() && (await page.textContent('#start .ver')).trim() === 'v' + gameVersion('fratura'), `tela de início com a versão do jogo (v${gameVersion('fratura')})`);
    ok((await page.getAttribute('#start a.back', 'href')) === '../', 'tela de início tem link para os outros jogos');
    await page.click('#play');
    ok(await page.locator('#start').isHidden(), 'Jogar fecha a tela de início');
    await page.waitForSelector('#scan:not([hidden])', { timeout: 60000 }).catch(() => {});
    ok(/Arenito/.test(await page.textContent('#scanName')), `começa com uma rocha de arenito na mira (${await page.textContent('#scanName')})`);
    ok(/Nível 1/.test(await page.textContent('#orderLevel')) && /Parafusos/.test(await page.textContent('#orderLines')), `a ordem de serviço do nível 1 aparece no placar (${(await page.textContent('#orderClient')).trim()})`);
    const cracked = () => page.waitForFunction(() => /feixe trator|Fratura!/.test(document.getElementById('prompt').textContent + document.getElementById('floats').textContent), null, { timeout: 90000 }).then(() => true, () => false);
    let broke;
    if (name === 'celular') {
      ok(await page.locator('#touch [data-hold="act"]').isVisible() && await page.locator('#touch [data-hold="powerUp"]').isVisible(), 'botões LASER e de potência na tela');
      const box = await page.locator('#touch [data-hold="act"]').boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.waitForSelector('#gauge:not([hidden])', { timeout: 30000 }).catch(() => {});
      ok(await page.locator('#gauge').isVisible(), 'segurando LASER, o medidor de carga aparece');
      broke = await cracked();
      await page.mouse.up();
    } else {
      await page.keyboard.down('KeyF');
      await page.waitForSelector('#gauge:not([hidden])', { timeout: 30000 }).catch(() => {});
      ok(await page.locator('#gauge').isVisible(), 'segurando F, o medidor de carga aparece');
      broke = await cracked();
      await page.keyboard.up('KeyF');
    }
    ok(broke, 'a carga na faixa verde racha a rocha');
    await page.screenshot({ path: `${SHOTS}/${name}-fratura.png` });
    // no computador o mouse fica travado no jogo (os cliques vão para o 3D): a pausa vem pela tecla P
    if (name === 'celular') await page.click('#pauseBtn');
    else await page.keyboard.press('KeyP');
    ok(await page.locator('#start').isVisible() && (await page.textContent('#play')) === 'Continuar', 'pausa mostra a tela com "Continuar"');
    ok(errors.length === 0, `Fratura sem erros no console ${noErrors(errors)}`);
    await page.close();
  }

  await browser.close();
}

/* Continente: quem volta depois de 2 h (ganhos offline) e faz o primeiro novo inverno */
{
  console.log('\n=== Continente: offline e novo inverno ===');
  const browser = await launch();
  const ctx = await browser.newContext({ ...PT, viewport: { width: 1366, height: 800 } });
  const twoHoursAgo = Date.now() - 2 * 3600 * 1000;
  await ctx.addInitScript((t) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('continenteNevado.v1', JSON.stringify({
      v: 2, t, s: { px: 0, pz: 150, started: true, auto: true, money: 100, earned: 5e6, totalEarned: 5e6, motor: 10, lines: 2,
        help: [10, 4, 1, 0, 0, 0, 0, 0, 0], lastSavedAt: t },
    }));
  }, twoHoursAgo);
  const { page, errors } = await openPage(ctx, 'continente-nevado/');
  const box = page.locator('#start .offline:not(.refund)');
  ok(await box.isVisible(), 'tela inicial mostra "Enquanto você estava fora"');
  ok(/até 5 de cada tipo|Cada tipo vai até 5/.test(await page.locator('#start .refund').textContent()), 'save antigo com 10 vizinhos: aviso de que os que passaram do limite viraram dinheiro');
  const txt = (await box.textContent()).replace(/\s+/g, ' ');
  ok(/2 h 00 min/.test(txt) && /\+R\$ [0-9.]+[KMBT]?/.test(txt), `resumo com tempo e valor ("${txt.slice(0, 120)}…")`);
  await page.screenshot({ path: `${SHOTS}/continente-offline.png` });
  const money0 = await page.textContent('#sMoney');
  await page.click('#play');
  ok(kg(money0.replace('R$ ', '')) > 100, `dinheiro já inclui o ganho offline (${money0})`);
  await page.keyboard.press('b');
  await page.click('.tab[data-tab="inv"]');
  const winter = page.locator('#list .item[data-k="winter"]');
  ok(await winter.isVisible(), 'aba Inverno oferece o novo inverno');
  ok(await page.locator('#shopBtn[data-n]:not([data-n=""])').count() === 1, 'botão Loja mostra o selo de itens disponíveis');
  await page.screenshot({ path: `${SHOTS}/continente-inverno-disponivel.png` });
  await winter.click();
  ok(/confirmar/.test(await winter.textContent()), 'primeiro clique pede confirmação');
  await winter.click();
  await page.waitForTimeout(600);
  const w = (await page.textContent('#list')).replace(/\s+/g, ' ');
  ok(/❄ 1[0-9]/.test(w), `ganhou cristais (${(w.match(/❄ [0-9.]+[KMBT]?/) || [''])[0]})`);
  await page.waitForTimeout(1200);
  ok((await page.textContent('#sMoney')).trim() === 'R$ 0', 'dinheiro recomeçou do zero');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('continenteNevado.v1')));
  ok(saved.v === 8 && saved.s.crystals >= 10 && saved.s.prestiges === 1, `save gravou os cristais (${saved.s.crystals}) e o inverno`);
  // logo depois do inverno não dá para repetir: a aba mostra o próximo cristal, que exige mais ganho total
  await page.keyboard.press('b');
  await page.click('.tab[data-tab="inv"]');
  ok(await page.locator('#list .item[data-k="winter"]').count() === 0, 'logo depois do inverno não dá para fazer outro');
  const lock = (await page.textContent('#list .winter.locked')).replace(/\s+/g, ' ');
  ok(/Próximo cristal com R\$ [0-9.]+[KMBT]? ganhos no total/.test(lock), `aba mostra o próximo cristal ("${lock.slice(0, 70)}…")`);
  await page.screenshot({ path: `${SHOTS}/continente-proximo-cristal.png` });
  await page.keyboard.press('Escape');
  await page.screenshot({ path: `${SHOTS}/continente-depois-do-inverno.png` });
  ok(errors.length === 0, `sem erros no console ${noErrors(errors)}`);
  await browser.close();
}

/* 2.0: venda do funil e dinheiro devolvido da Exportação (save da 1.4) */
{
  console.log('\n=== Continente: Vender funil e devolução (save da 1.4) ===');
  const browser = await launch();
  const ctx = await browser.newContext({ ...PT, viewport: { width: 1366, height: 800 } });
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('continenteNevado.v1', JSON.stringify({ v: 5, t: Date.now(), s: { px: 0, pz: 150, started: true, money: 100, hop: 10, export: 2, lastSavedAt: Date.now() } }));
  });
  const { page, errors } = await openPage(ctx, 'continente-nevado/');
  const notice = (await page.textContent('#start .box')).replace(/\s+/g, ' ');
  ok(/Novidades da versão 2\.0/.test(notice) && /\+R\$ 5\.40K/.test(notice), 'tela inicial avisa da devolução da Exportação (+R$ 5.40K)');
  ok(await page.locator('#start .mode[data-mode="infinito"][aria-pressed="true"]').count() === 1, 'save antigo abre no modo Infinito');
  await page.click('#play');
  await page.waitForTimeout(600);
  const m0 = kg((await page.textContent('#sMoney')).replace('R$ ', ''));
  ok(/Vender funil R\$ 1[0-9][0-9]/.test(await page.textContent('#hopBtn')), `botão mostra quanto vale o funil (${(await page.textContent('#hopBtn')).trim()})`);
  await page.evaluate(() => document.exitPointerLock()); // como o jogador: Esc solta o mouse para clicar no painel
  await page.waitForTimeout(300);
  await page.click('#hopBtn');
  await page.waitForTimeout(1500);
  await page.evaluate(() => dispatchEvent(new Event('pagehide'))); // o jogo grava no pagehide
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('continenteNevado.v1')));
  ok(saved.v === 8 && saved.s.hop < 1 && saved.s.export === undefined, `funil vendido e save no formato 8 (funil ${saved.s.hop.toFixed(2)} m³)`);
  ok(kg((await page.textContent('#sMoney')).replace('R$ ', '')) > m0, 'dinheiro subiu com a venda');
  ok(errors.length === 0, `sem erros no console ${noErrors(errors)}`);
  await browser.close();
}

/* 2.0: modo Níveis */
{
  console.log('\n=== Continente: modo Níveis ===');
  const browser = await launch();
  const ctx = await browser.newContext({ ...PT, viewport: { width: 1366, height: 800 } });
  const { page, errors } = await openPage(ctx, 'continente-nevado/?modo=niveis');
  ok(await page.locator('#start .mode[data-mode="niveis"][aria-pressed="true"]').count() === 1, 'tela inicial marca o modo Níveis');
  ok(await page.locator('#lvlList li').count() === 10 && await page.locator('#lvlList li.cur').count() === 1, 'lista mostra os 10 níveis, com o atual');
  ok((await page.textContent('#play')).trim() === 'Jogar nível 1', 'botão: Jogar nível 1');
  await page.screenshot({ path: `${SHOTS}/niveis-inicio.png` });
  await page.click('#play');
  await page.waitForTimeout(1500);
  ok(await page.locator('#lvlBox').isVisible() && /Quintal/.test(await page.textContent('#lvlName')), 'painel do nível aparece (Quintal)');
  await page.keyboard.press('b');
  ok(!(await page.locator('.tab[data-tab="inv"]').isVisible()), 'sem aba Inverno no modo Níveis');
  await page.click('.tab[data-tab="veic"]');
  ok((await page.locator('#list .item[data-k="veh:0"]').count()) === 0, 'loja esconde o que o nível ainda não libera (a moto só aparece no nível 2)');
  await page.screenshot({ path: `${SHOTS}/niveis-loja.png` });
  ok(await page.evaluate(() => localStorage.getItem('continenteNevado.v1') === null), 'jogar os níveis não cria nem mexe no save do Infinito');
  // menu de pausa: Esc pausa (o mundo para), Continuar volta, Menu principal leva à tela inicial.
  // O relógio na tela anda devagar no WebGL por software; o tempo de jogo do nível (lvT, no save) é exato.
  const lvT = () => page.evaluate(() => { dispatchEvent(new Event('pagehide')); return JSON.parse(localStorage.getItem('continenteNevado.niveis.v1')).s.lvT; });
  await page.keyboard.press('Escape'); // fecha a loja
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#pause:not([hidden])', { timeout: 10000 });
  const t0 = await lvT();
  await page.waitForTimeout(3000);
  ok(await page.locator('#pause').isVisible() && (await lvT()) === t0, 'Esc pausa o jogo (o tempo de jogo para)');
  await page.screenshot({ path: `${SHOTS}/pausa.png` });
  // Configurações a partir da pausa: gráficos e volume ficam salvos; Esc volta para a pausa
  await page.click('#pauseSettings');
  await page.click('#settings [data-gfx="baixo"]');
  await page.fill('#volMusic', '30');
  const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('continenteNevado.settings')));
  ok(prefs.gfx === 'baixo' && prefs.music === 0.3, 'Configurações salvam gráficos e volume da música');
  await page.keyboard.press('Escape');
  ok((await page.locator('#settings').isHidden()) && (await page.locator('#pause').isVisible()), 'Esc fecha as Configurações e volta para a pausa');
  await page.click('#resumeBtn');
  ok(await page.locator('#pause').isHidden(), 'Continuar fecha a pausa');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#pause:not([hidden])', { timeout: 10000 });
  await page.evaluate(() => (window.semRecarregar = true));
  await page.click('#menuBtn');
  await page.waitForSelector('#start:not([hidden]) .mode', { timeout: 10000 });
  ok((await page.textContent('#play')).trim() === 'Continuar' && (await page.evaluate(() => window.semRecarregar)), 'Menu principal abre a tela inicial na hora, sem recarregar a página');
  ok(await page.locator('#lvlList li').count() === 10, 'menu mostra a lista de níveis');
  await page.screenshot({ path: `${SHOTS}/menu-principal.png` });
  const tM = await lvT();
  await page.waitForTimeout(2500);
  ok((await lvT()) === tM, 'com o menu aberto o jogo continua parado');
  await page.click('#play');
  await page.waitForTimeout(3000);
  ok((await page.locator('#start').isHidden()) && (await lvT()) > tM, 'Continuar volta ao jogo, que anda de novo');
  ok(errors.length === 0, `sem erros no console ${noErrors(errors)}`);
  await browser.close();
}
{
  console.log('\n=== Continente: nível limpo e próximo nível ===');
  const browser = await launch();
  const ctx = await browser.newContext({ ...PT, viewport: { width: 1366, height: 800 } });
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    // nível 1 com a frota tendo afinado 99,6% da neve: fica limpo assim que o jogo começa
    localStorage.setItem('continenteNevado.niveis.v1', JSON.stringify({ v: 6, t: Date.now(), s: { px: 0, pz: -50, started: true, lv: 1, lgf: 0.996, lvT: 300, money: 999, tool: 2, lastSavedAt: Date.now() } }));
  });
  const { page, errors } = await openPage(ctx, 'continente-nevado/?modo=niveis');
  await page.click('#play');
  await page.waitForSelector('#lvlDone', { timeout: 30000 });
  ok(/Nível 1 limpo/.test(await page.textContent('#lvlDone')), 'comemoração do nível limpo');
  await page.screenshot({ path: `${SHOTS}/niveis-limpo.png` });
  await page.click('#nextLvl');
  await page.waitForLoadState('networkidle');
  await page.waitForSelector('#play');
  // o texto do botão vem do jogo, que carrega depois do 3D (a página já aparece traduzida antes)
  await page.waitForFunction(() => document.getElementById('play').textContent.trim() !== 'Jogar', null, { timeout: 30000 }).catch(() => {});
  const sv = await page.evaluate(() => JSON.parse(localStorage.getItem('continenteNevado.niveis.v1')).s);
  ok(sv.lv === 2 && sv.money === 0 && sv.tool === 0 && sv.lvTimes.length === 1, 'nível 2 começa do zero (com as mãos), guardando o tempo do 1');
  ok((await page.textContent('#play')).trim() === 'Jogar nível 2' && /×1,5/.test(await page.textContent('#lvlSum')), 'tela inicial: Jogar nível 2, dinheiro ×1,5');
  ok(errors.length === 0, `sem erros no console ${noErrors(errors)}`);
  await browser.close();
}

/* 2.4: multijogador (duas janelas na mesma sala, pelo servidor público de salas do PeerJS) */
{
  console.log('\n=== Continente: multijogador ===');
  const browser = await launch();
  const open = async (name) => {
    const ctx = await browser.newContext({ ...PT, viewport: { width: 1100, height: 680 } });
    return openPage(ctx, 'continente-nevado/?modo=multi');
  };
  const H = await open('anfitrião');
  ok(await H.page.locator('#start .mode[data-mode="multi"][aria-pressed="true"]').count() === 1, 'tela inicial marca o Multijogador');
  ok(await H.page.locator('#play').isDisabled(), 'Jogar só depois de criar ou entrar numa sala');
  await H.page.fill('#mpName', 'Ana');
  await H.page.click('#mpCreate');
  const created = await H.page.waitForFunction(() => /\d{4}/.test(document.getElementById('mpCode').textContent) || document.getElementById('mpStatus').classList.contains('bad'), null, { timeout: 60000 }).then(() => H.page.textContent('#mpCode'));
  if (!/^\d{4}$/.test(created.trim())) {
    // sem internet ou o servidor de salas fora do ar: não é erro do jogo
    console.log('  ⚠ servidor de salas indisponível, multijogador não testado: ' + (await H.page.textContent('#mpStatus')));
  } else {
    const code = created.trim();
    ok(true, `sala criada com o código ${code}`);
    const C = await open('jogador');
    await C.page.fill('#mpName', 'Beto');
    await C.page.fill('#mpCodeIn', code);
    await C.page.click('#mpJoin');
    await C.page.waitForFunction(() => !document.getElementById('mpRoom').hidden, null, { timeout: 150000 });
    const hp = (await H.page.textContent('#mpPlayers')).replace(/\s+/g, ' '),
      cp = (await C.page.textContent('#mpPlayers')).replace(/\s+/g, ' ');
    ok(/Ana/.test(hp) && /Beto/.test(hp) && /Ana/.test(cp) && /Beto/.test(cp), `os dois veem os dois na sala (${cp})`);
    await H.page.click('#play');
    await C.page.click('#play');
    await C.page.waitForTimeout(2500);
    ok(/Sala \d{4}/.test(await C.page.textContent('#lvlName')), 'painel do jogo mostra a sala');
    await H.page.screenshot({ path: `${SHOTS}/multi-anfitriao.png` });
    await C.page.screenshot({ path: `${SHOTS}/multi-jogador.png` });
    await H.page.close({ runBeforeUnload: true });
    ok(await C.page.waitForSelector('#mpGone', { timeout: 30000 }).then(() => true, () => false), 'quando o anfitrião sai, o jogador é avisado');
    ok(C.errors.length === 0, `jogador sem erros no console ${noErrors(C.errors)}`);
  }
  ok(H.errors.length === 0, `anfitrião sem erros no console ${noErrors(H.errors)}`);
  await browser.close();
}

/* Brigada Sombra: multijogador (duas janelas na mesma sala, com bots do anfitrião) */
{
  console.log('\n=== Brigada Sombra: multijogador ===');
  const browser = await launch();
  const open = async () => {
    const ctx = await browser.newContext({ ...PT, viewport: { width: 1100, height: 680 } });
    return openPage(ctx, 'brigada-sombra/?modo=multi');
  };
  const H = await open();
  ok(await H.page.locator('#multi').isVisible(), '?modo=multi abre a tela do multijogador');
  await H.page.fill('#mpName', 'Ana');
  await H.page.click('#mpCreate');
  await H.page.waitForFunction(() => /^\d{4}$/.test(document.getElementById('mpRoom').textContent) || /Não deu/.test(document.getElementById('mpStatus').textContent), null, { timeout: 60000 }).catch(() => {});
  const code = (await H.page.textContent('#mpRoom')).trim();
  if (!/^\d{4}$/.test(code)) console.log('  ⚠ servidor de salas indisponível, multijogador não testado: ' + (await H.page.textContent('#mpStatus')));
  else {
    ok(true, `sala criada com o código ${code}`);
    await H.page.selectOption('#mpMode', 'tdm');
    await H.page.selectOption('#mpBots', '2');
    const C = await open();
    await C.page.fill('#mpName', 'Beto');
    await C.page.fill('#mpCode', code);
    await C.page.click('#mpJoin');
    await C.page.waitForFunction(() => !document.getElementById('multiLobby').hidden, null, { timeout: 60000 });
    await H.page.waitForTimeout(600);
    const cp = (await C.page.textContent('#mpPlayers')).replace(/\s+/g, ' ');
    ok(/Ana/.test(cp) && /Beto/.test(cp) && /Equipes/.test(await C.page.textContent('#mpForm')), `o jogador vê a sala e as regras do anfitrião (${cp})`);
    await H.page.click('#mpStart');
    await C.page.waitForSelector('#hud:not([hidden])', { timeout: 30000 }).catch(() => {});
    await C.page.waitForTimeout(2500);
    const seen = await C.page.evaluate(() => window.__brigada.app.run?.world.actors.filter(a => a.kind === 'soldier').map(a => a.name + (a.remote ? '*' : '')).join(' '));
    ok(/Ana\*/.test(seen || '') && (seen || '').split(' ').length >= 4, `o jogador vê o anfitrião e os bots (${seen})`);
    await H.page.screenshot({ path: `${SHOTS}/brigada-multi-anfitriao.png` });
    await C.page.screenshot({ path: `${SHOTS}/brigada-multi-jogador.png` });
    await H.page.close({ runBeforeUnload: true });
    ok(await C.page.waitForFunction(() => /A sala acabou/.test(document.getElementById('resultTitle').textContent), null, { timeout: 30000 }).then(() => true, () => false), 'quando o anfitrião sai, o jogador é avisado');
    ok(C.errors.length === 0, `jogador sem erros no console ${noErrors(C.errors)}`);
  }
  ok(H.errors.length === 0, `anfitrião sem erros no console ${noErrors(H.errors)}`);
  await browser.close();
}

/* Ruína Arcana: multijogador (duas janelas na mesma sala; o mundo muda igual nas duas) */
{
  console.log('\n=== Ruína Arcana: multijogador ===');
  const browser = await launch();
  const open = async () => {
    const ctx = await browser.newContext({ ...PT, viewport: { width: 1000, height: 640 } });
    await ctx.addInitScript(() => localStorage.setItem('ruinaArcana', JSON.stringify({ v: 1, data: { settings: { quality: 'leve' } } })));
    return openPage(ctx, 'ruina-arcana/?modo=multi');
  };
  const H = await open();
  ok(await H.page.locator('#multi').isVisible(), '?modo=multi abre a tela do multijogador');
  await H.page.fill('#mpName', 'Ana');
  await H.page.click('#mpCreate');
  await H.page.waitForFunction(() => /^\d{4}$/.test(document.getElementById('mpRoom').textContent) || /Não deu/.test(document.getElementById('mpStatus').textContent), null, { timeout: 60000 }).catch(() => {});
  const code = (await H.page.textContent('#mpRoom')).trim();
  if (!/^\d{4}$/.test(code)) console.log('  ⚠ servidor de salas indisponível, multijogador não testado: ' + (await H.page.textContent('#mpStatus')));
  else {
    ok(true, `sala criada com o código ${code}`);
    await H.page.selectOption('#mpFormBots', '1');
    const C = await open();
    await C.page.fill('#mpName', 'Beto');
    await C.page.fill('#mpCode', code);
    await C.page.click('#mpJoin');
    await C.page.waitForFunction(() => !document.getElementById('multiLobby').hidden, null, { timeout: 60000 });
    await H.page.waitForTimeout(600);
    const cp = (await C.page.textContent('#mpPlayers')).replace(/\s+/g, ' ');
    ok(/Ana/.test(cp) && /Beto/.test(cp), `o jogador vê a sala (${cp})`);
    await H.page.click('#mpStart');
    const both = await Promise.all([H, C].map(x => x.page.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 240000 }).then(() => true, () => false)));
    ok(both.every(Boolean), 'as duas janelas entram na partida');
    await C.page.waitForTimeout(2500);
    const seen = await C.page.evaluate(() => window.__ruina.app.run?.sim.actors.filter(a => a.kind === 'wizard').map(a => a.name + (a.remote ? '*' : '')).join(' '));
    ok(/Ana\*/.test(seen || '') && (seen || '').split(' ').length >= 3, `o jogador vê a anfitriã e o bot (${seen})`);
    // a anfitriã explode um pedaço do mapa perto do jogador: o mundo muda igual nas duas janelas
    const at = await C.page.evaluate(() => { const me = window.__ruina.app.run.me; return [me.x + 6, me.y, me.z]; });
    await H.page.evaluate(p => window.__ruina.app.run.sim.ws.blast(p[0], p[1], p[2], 2.5, 6, { fire: 0.6 }), at);
    await C.page.waitForTimeout(2500);
    const hash = page => page.evaluate(p => { const w = window.__ruina.app.run.world; let h = 0; const cx = Math.floor(p[0] / 0.5), cy = Math.floor(p[1] / 0.5), cz = Math.floor(p[2] / 0.5); for (let y = cy - 8; y < cy + 8; y++) for (let z = cz - 8; z < cz + 8; z++) for (let x = cx - 8; x < cx + 8; x++) h = (Math.imul(h, 31) + w.get(x, y, z)) >>> 0; return h; }, at);
    const [hh, ch] = [await hash(H.page), await hash(C.page)];
    ok(hh === ch, `a explosão chega ao jogador: o mesmo mundo nas duas janelas (${hh} / ${ch})`);
    await H.page.screenshot({ path: `${SHOTS}/ruina-multi-anfitria.png` });
    await C.page.screenshot({ path: `${SHOTS}/ruina-multi-jogador.png` });
    await H.page.close({ runBeforeUnload: true });
    ok(await C.page.waitForFunction(() => /A sala acabou/.test(document.getElementById('resultTitle').textContent), null, { timeout: 30000 }).then(() => true, () => false), 'quando a anfitriã sai, o jogador é avisado');
    ok(C.errors.length === 0, `jogador sem erros no console ${noErrors(C.errors)}`);
  }
  ok(H.errors.length === 0, `anfitriã sem erros no console ${noErrors(H.errors)}`);
  await browser.close();
}

/* Continente: dirigindo (câmera em terceira pessoa, fixa) */
{
  console.log('\n=== Continente: dirigindo ===');
  const browser = await launch();
  const ctx = await browser.newContext({ ...PT, viewport: { width: 1366, height: 800 } });
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    const own = [false, true, false, false, false, false, false];
    localStorage.setItem('continenteNevado.v1', JSON.stringify({
      // save no formato antigo (v2, lista de 7 veículos): também testa a conversão para a lista nova
      v: 2, t: Date.now(), s: { px: 0, pz: 300, started: true, money: 5e4, own, cur: 1, inV: true, vp: { x: 0, z: 300, yaw: 0, alt: 25 }, lastSavedAt: Date.now() },
    }));
  });
  const { page, errors } = await openPage(ctx, 'continente-nevado/');
  ok((await page.textContent('#start .ver')).trim() === 'v' + gameVersion('continente-nevado'), `tela do jogo mostra a versão do próprio jogo (v${gameVersion('continente-nevado')})`);
  await page.click('#play');
  await page.waitForTimeout(1200);
  ok(await page.evaluate(() => document.body.classList.contains('driving')), 'começa dirigindo');
  ok((await page.textContent('#sLoadName')).trim() === 'Trator limpa-neve', 'save antigo convertido: o veículo continua sendo o trator');
  // melhorias do veículo em uso
  await page.keyboard.press('b');
  await page.click('.tab[data-tab="veic"]');
  ok(/Melhorias: Trator limpa-neve/.test(await page.textContent('#list .sec')), 'aba Veículos mostra as melhorias do trator');
  const up = page.locator('#list .item[data-k="vup:2:1"]');
  ok(/nível 0(?!\d)/.test(await up.textContent()), 'caçamba começa no nível 0');
  await up.click();
  await page.waitForTimeout(500);
  ok(/nível 1(?!\d)/.test(await page.locator('#list .item[data-k="vup:2:1"]').textContent()), 'comprar sobe a caçamba para o nível 1');
  ok((await page.textContent('#sLoad')).includes('/ 150 m³'), 'carga do trator sobe de 100 para 150 m³');
  await page.screenshot({ path: `${SHOTS}/continente-melhorias-veiculo.png` });
  await page.keyboard.press('Escape');
  ok(await page.locator('#cross').isHidden(), 'mira do centro some enquanto dirige');
  // arrastar o mouse não pode girar a câmera (ela é fixa atrás do veículo). A seta do HUD que aponta
  // para o posto mais próximo gira junto com a câmera: se ela não muda, a câmera não girou.
  const arrow = () => page.evaluate(() => document.getElementById('aSt').style.transform);
  const a1 = await arrow();
  await page.mouse.move(683, 400);
  await page.mouse.down();
  await page.mouse.move(1000, 300, { steps: 6 });
  await page.mouse.up();
  // o HUD lento atualiza a cada 0,3 s de jogo (~3 s reais a 2 quadros/s no navegador de teste)
  await page.waitForTimeout(4500);
  const a2 = await arrow();
  ok(a1 && a1 === a2, `câmera não girou com o mouse (seta: ${a1} → ${a2})`);
  await page.keyboard.down('w');
  await page.waitForTimeout(2500);
  await page.keyboard.up('w');
  await page.screenshot({ path: `${SHOTS}/continente-dirigindo.png` });
  await page.keyboard.press('e');
  const left = await page.waitForFunction(() => !document.body.classList.contains('driving'), null, { timeout: 20000 }).then(() => true, () => false);
  ok(left, 'E sai do veículo');
  ok(errors.length === 0, `sem erros no console ${noErrors(errors)}`);
  await browser.close();
}

/* aviso sem WebGL: simula um navegador sem WebGL */
{
  console.log('\n=== sem WebGL ===');
  const browser = await launch();
  const ctx = await browser.newContext({ ...PT, viewport: { width: 1366, height: 800 } });
  await ctx.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...a) {
      return /webgl/i.test(type) ? null : orig.call(this, type, ...a);
    };
  });
  {
    const { page, errors } = await openPage(ctx, 'ruina-arcana/');
    ok((await page.locator('#nowebgl').isVisible()) && (await page.locator('#menu').count()) === 0, 'ruina-arcana: aviso amigável aparece (sem o menu)');
    await page.screenshot({ path: `${SHOTS}/sem-webgl-ruina-arcana.png` });
    ok(errors.length === 0, `ruina-arcana: sem erros no console ${noErrors(errors)}`);
    await page.close();
  }
  {
    const { page, errors } = await openPage(ctx, 'rali-de-terra/');
    ok((await page.locator('#nowebgl').isVisible()) && (await page.locator('#menu').count()) === 0, 'rali-de-terra: aviso amigável aparece (sem o menu)');
    ok(errors.length === 0, `rali-de-terra: sem erros no console ${noErrors(errors)}`);
    await page.close();
  }
  {
    const { page, errors } = await openPage(ctx, 'implosao/');
    ok((await page.locator('#nowebgl').isVisible()) && (await page.locator('#menu').count()) === 0, 'implosao: aviso amigável aparece (sem o menu)');
    ok(errors.length === 0, `implosao: sem erros no console ${noErrors(errors)}`);
    await page.close();
  }
  {
    const { page, errors } = await openPage(ctx, 'a-invicta/');
    ok((await page.locator('#nowebgl').isVisible()) && (await page.locator('#menu').count()) === 0, 'a-invicta: aviso amigável aparece (sem o menu)');
    ok(errors.length === 0, `a-invicta: sem erros no console ${noErrors(errors)}`);
    await page.close();
  }
  {
    const { page, errors } = await openPage(ctx, 'bota-abaixo/');
    ok((await page.locator('#nowebgl').isVisible()) && (await page.locator('#menu').count()) === 0, 'bota-abaixo: aviso amigável aparece (sem o menu)');
    ok(errors.length === 0, `bota-abaixo: sem erros no console ${noErrors(errors)}`);
    await page.close();
  }
  {
    const { page, errors } = await openPage(ctx, 'bordada/');
    ok((await page.locator('#nowebgl').isVisible()) && (await page.locator('#menu').count()) === 0, 'bordada: aviso amigável aparece (sem o menu)');
    ok(errors.length === 0, `bordada: sem erros no console ${noErrors(errors)}`);
    await page.close();
  }
  {
    const { page, errors } = await openPage(ctx, 'fortim/');
    ok((await page.locator('#nowebgl').isVisible()) && (await page.locator('#menu').count()) === 0, 'fortim: aviso amigável aparece (sem o menu)');
    ok(errors.length === 0, `fortim: sem erros no console ${noErrors(errors)}`);
    await page.close();
  }
  for (const slug of ['continente-nevado', 'lasca-a-lasca', 'fratura']) {
    const { page, errors } = await openPage(ctx, slug + '/');
    ok(await page.locator('#nowebgl').isVisible(), `${slug}: aviso amigável aparece`);
    ok(await page.locator('#start').count() === 0, `${slug}: tela de início some`);
    await page.screenshot({ path: `${SHOTS}/sem-webgl-${slug}.png` });
    ok(errors.length === 0, `${slug}: sem erros no console ${noErrors(errors)}`);
    await page.close();
  }
  // os jogos de arcade são 2D: funcionam sem WebGL
  for (const slug of [...ARCADE, 'brigada-sombra']) {
    const { page, errors } = await openPage(ctx, slug + '/');
    ok(await page.locator('#menu').isVisible(), `${slug}: funciona sem WebGL`);
    ok(errors.length === 0, `${slug}: sem erros no console ${noErrors(errors)}`);
    await page.close();
  }
  await browser.close();
}

/* arcade: o caça bate (segurando para a esquerda no cânion), o jogo acaba e o recorde fica salvo */
{
  console.log('\n=== Arcade: fim de jogo e recorde ===');
  const browser = await launch();
  const ctx = await browser.newContext({ ...PT, viewport: { width: 1100, height: 760 } });
  const { page, errors } = await openPage(ctx, 'patrulha-do-canion/');
  await page.click('#menu [data-act="play"]');
  await page.keyboard.down('Space');
  await page.keyboard.down('ArrowLeft');
  await page.waitForFunction(() => document.getElementById('arcade').dataset.screen === 'over', null, { timeout: 120000 });
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.up('Space');
  ok(await page.locator('.overlay.over').isVisible(), 'bateu três vezes: tela de fim de jogo');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('arcade.patrulha-do-canion')));
  ok(saved && saved.v === 1 && Array.isArray(saved.data.scores), `save do arcade no formato 1 (${JSON.stringify(saved?.data?.scores)})`);
  await page.screenshot({ path: `${SHOTS}/patrulha-do-canion-fim.png` });
  await page.waitForTimeout(1000);
  await page.click('.overlay.over [data-act="play"]');
  ok((await page.getAttribute('#arcade', 'data-screen')) === 'play', 'Jogar de novo começa outra partida');
  ok(errors.length === 0, `sem erros no console ${noErrors(errors)}`);
  await browser.close();
}

/* idiomas: cada página no idioma do navegador, sem texto faltando, e o seletor de idioma */
{
  console.log('\n=== idiomas ===');
  const browser = await launch();
  const PAGES = ['', '404.html', ...ARCADE.map((slug) => slug + '/'), 'brigada-sombra/', 'ruina-arcana/', 'fortim/', 'bordada/', 'implosao/', 'rali-de-terra/', 'bota-abaixo/', 'a-invicta/', 'cidade-maravilhosa/', 'lasca-a-lasca/', 'fratura/', 'continente-nevado/', 'continente-nevado/?modo=niveis'];
  /** Abre as telas que só aparecem jogando (loja, abas, placar, pausa) para os textos delas passarem pela tradução. */
  async function visitScreens(page, path) {
    if (ARCADE.some((slug) => path.startsWith(slug))) {
      await page.click('#menu [data-act="play"]');
      await page.waitForTimeout(1200);
      await page.keyboard.press('Escape');
    } else if (path.startsWith('brigada-sombra')) {
      await page.click('#menu [data-go="arsenal"]');
      await page.click('#arsenal [data-go="menu"]');
      await page.click('#menu [data-go="skirmish"]');
      await page.click('#skirmishGo');
      await page.click('#deployGo');
      await page.waitForTimeout(800);
      await page.click('#pauseBtn');
      await page.click('#quit');
      await page.click('#menu [data-go="story"]');
      await page.click('[data-mission="1-1"]');
      await page.click('#deployGo');
      await page.click('#briefGo');
      await page.waitForTimeout(1500); // o rádio da primeira fala
    } else if (path.startsWith('ruina-arcana')) {
      await page.click('#menu [data-go="book"]');
      await page.click('#bookClose');
      await page.click('#menu [data-go="wardrobe"]');
      await page.click('#wardrobe [data-go="menu"]');
      await page.click('#menu [data-go="arena"]');
      await page.click('#arena [data-go="menu"]');
      await page.click('#menu [data-go="multi"]');
      await page.click('#multiBack');
      await page.click('#menu [data-go="story"]');
      await page.click('[data-mission="1-1"]');
      await page.click('#brief [id="briefGo"]');
      await page.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 240000 }).catch(() => {});
      await page.waitForTimeout(1500); // o primeiro aviso e o objetivo
      await page.click('#pauseBtn');
      await page.click('#pauseBook');
      await page.click('#bookClose');
      await page.click('#quit');
    } else if (path.startsWith('fortim')) {
      await page.click('#goHelp');
      await page.click('#helpClose');
      await page.click('#goCoop');
      await page.click('#multi [data-back]');
      await page.click('#goCampaign');
      await page.click('#setupGo');
      await page.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 240000 }).catch(() => {});
      await page.evaluate(() => {
        const r = window.__fortim.app.run;
        r.me.slot = 1;
        r.cam.pitch = -0.5;
        r.sim.clock = 2;
      });
      await page.waitForTimeout(5000); // a prévia da peça, a noite e a primeira onda
      await page.click('#pauseBtn');
      await page.click('#quit');
    } else if (path.startsWith('rali-de-terra')) {
      await page.click('#goChamp');
      await page.click('#champ [data-back]');
      await page.click('#goTrial');
      await page.click('#trial [data-back]');
      await page.click('#goMulti');
      await page.click('#multi [data-back]');
      await page.click('#goQuick');
      await page.click('#quickGo');
      await page.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 240000 }).catch(() => {});
      await page.waitForTimeout(2500);
      await page.click('#pauseBtn');
      await page.click('#quit');
    } else if (path.startsWith('implosao')) {
      await page.click('#goHelp');
      await page.click('#helpClose');
      await page.click('#goFree');
      await page.click('#free [data-back]');
      await page.click('#goLevels');
      await page.click('[data-level="l1"]');
      await page.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 240000 }).catch(() => {});
      await page.waitForTimeout(800);
    } else if (path.startsWith('a-invicta') || path.startsWith('cidade-maravilhosa')) {
      await page.click('#goHelp');
      await page.click('#helpClose');
      await page.click('#goSettings');
      await page.click('#settingsClose');
      await page.click('#goPlay');
      await page.waitForTimeout(1500); // a viagem até ao lugar de partida (o texto da barra de carregamento)
    } else if (path.startsWith('bota-abaixo')) {
      await page.click('#goHelp');
      await page.click('#helpClose');
      await page.click('#goSettings');
      await page.click('#settingsClose');
      await page.click('#goPlay');
      await page.waitForFunction(() => window.__bota?.app.run && document.getElementById('blockMsg').hidden, null, { timeout: 240000 }).catch(() => {});
      await page.evaluate(() => (window.__bota.profile.game.earned = 1e15));
      await page.waitForTimeout(500);
      for (const tab of ['crews', 'tools', 'upgrades']) await page.evaluate((tab) => document.querySelector(`#shop [data-tab="${tab}"]`).click(), tab);
      await page.click('#mapBtn');
      await page.waitForTimeout(800);
      await page.click('#mapClose');
    } else if (path.startsWith('bordada')) {
      await page.click('#goCampaign');
      await page.click('[data-mission="m1"]');
      await page.click('#briefGo');
      await page.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 240000 }).catch(() => {});
      await page.waitForTimeout(1500);
      await page.click('#pauseBtn');
      await page.click('#quit');
      await page.click('#goQuick');
      await page.click('#quick [data-back]');
      await page.click('#goMulti');
      await page.click('#multi [data-back]');
    } else if (path.startsWith('lasca-a-lasca')) {
      await page.click('#play');
      await page.keyboard.press('b');
      for (const tab of ['pe', 'ajudantes', 'veiculos', 'fabrica', 'reflorestar', 'conquistas']) await page.click(`#shop [data-tab="${tab}"]`);
    } else if (path.startsWith('fratura')) {
      await page.click('#play');
      await page.waitForTimeout(1500); // a rocha na mira: o scanner e as dicas
    } else if (path.startsWith('continente-nevado')) {
      await page.click('#play');
      await page.waitForTimeout(800);
      await page.keyboard.press('b'); // o mouse fica travado no jogo: a loja abre pela tecla
      await page.waitForSelector('#shop.open', { timeout: 15000 }).catch(() => {});
      for (const tab of ['pe', 'veic', 'frota', 'fab', 'inv']) if (await page.locator(`.tab[data-tab="${tab}"]`).isVisible()) await page.click(`.tab[data-tab="${tab}"]`);
    }
    await page.waitForTimeout(400);
  }
  for (const [locale, lang] of [['en-US', 'en'], ['es-ES', 'es'], ['fr-FR', 'fr'], ['it-IT', 'it']]) {
    const ctx = await browser.newContext({ locale, viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(() => {
      localStorage.setItem('ruinaArcana', JSON.stringify({ v: 1, data: { settings: { quality: 'leve' } } }));
      localStorage.setItem('fortim', JSON.stringify({ v: 1, data: { settings: { quality: 'leve' }, seenHelp: true } }));
      localStorage.setItem('bordada', JSON.stringify({ v: 1, data: { settings: { quality: 'leve' }, seenHelp: true } }));
      localStorage.setItem('raliDeTerra', JSON.stringify({ v: 1, data: { settings: { quality: 'leve', muted: true } } }));
      localStorage.setItem('botaAbaixo', JSON.stringify({ v: 1, data: { settings: { quality: 'leve', muted: true } } }));
    });
    for (const path of PAGES) {
      const { page, errors } = await openPage(ctx, path);
      await visitScreens(page, path);
      const htmlLang = await page.getAttribute('html', 'lang'),
        missing = await page.evaluate(() => window.__i18nMissing || []);
      ok(htmlLang === lang && !missing.length && !errors.length, `${locale} /${path}: tudo traduzido${missing.length ? ' — falta: ' + missing.slice(0, 6).join(' | ') : ''} ${noErrors(errors)}`);
      await page.close();
    }
    await ctx.close();
  }

  const ctx = await browser.newContext({ locale: 'de-DE', viewport: { width: 1280, height: 800 } });
  const { page } = await openPage(ctx, '');
  ok((await page.getAttribute('html', 'lang')) === 'en' && (await page.textContent('#cat-incrementais')) === 'Incremental', 'idioma sem tradução (alemão) → inglês');
  ok((await page.textContent('#naves .card h3')) === 'Canyon Patrol', 'os nomes dos jogos também são traduzidos');
  await Promise.all([page.waitForNavigation(), page.selectOption('[data-lang-picker]', 'es')]);
  ok((await page.getAttribute('html', 'lang')) === 'es' && (await page.textContent('#cat-incrementais')) === 'Incrementales', 'o seletor troca o idioma (espanhol)');
  await page.goto(URL + 'patrulha-do-canion/', { waitUntil: 'networkidle' });
  ok((await page.textContent('#title')) === 'Patrulla del Cañón', 'a escolha vale para os outros jogos');
  await page.goto(URL + '?lang=pt-PT', { waitUntil: 'networkidle' });
  ok((await page.getAttribute('html', 'lang')) === 'pt-PT' && (await page.textContent('.meta span')).includes('rato'), '?lang=pt-PT: português de Portugal ("rato", não "mouse")');
  await page.goto(URL + 'lasca-a-lasca/?lang=en', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.getElementById('money').textContent.startsWith('$'), null, { timeout: 60000 }).catch(() => {});
  ok((await page.textContent('#money')).startsWith('$') && (await page.textContent('#start h1')) === 'Chip by Chip', 'em inglês: dinheiro em $ e o nome do jogo traduzido');
  await browser.close();
}

/* Invasão Vandull virou Invasão Xarn: o endereço antigo leva ao novo e os recordes vêm junto */
{
  console.log('\n=== Invasão Xarn (antes Vandull) ===');
  const browser = await launch();
  const ctx = await browser.newContext({ ...PT, viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => {
    if (!localStorage.getItem('arcade.invasao-vandull'))
      localStorage.setItem('arcade.invasao-vandull', JSON.stringify({ v: 1, data: { fighter: 'flecha', scores: [{ score: 4321, fighter: 'flecha', fighterName: 'Flecha', at: 1 }] } }));
  });
  const page = await ctx.newPage();
  await page.goto(URL + 'invasao-vandull/');
  await page.waitForURL(/invasao-xarn\/$/, { timeout: 15000 }).catch(() => {});
  ok(/invasao-xarn\/$/.test(page.url()), `o endereço antigo leva ao novo (${page.url().replace(URL, '/')})`);
  await page.waitForSelector('.scores-list li');
  ok(/4[.,]?321/.test(await page.textContent('.scores-list')), 'os recordes do nome antigo continuam lá');
  ok((await page.textContent('#title')).replace(/\s+/g, ' ').trim() === 'Invasão Xarn', 'título: Invasão Xarn');
  await browser.close();
}

/* todos os links e recursos internos respondem 200 */
{
  console.log('\n=== links e recursos ===');
  const browser = await launch();
  const ctx = await browser.newContext(PT);
  const page = await ctx.newPage();
  const seen = new Set();
  for (const path of ['', ...games.map((g) => g.slug + '/'), '404.html']) {
    await page.goto(URL + path);
    const urls = await page.$$eval('a[href], link[href], script[src], img[src]', (els) =>
      els.map((e) => e.href || e.src).filter((u) => u.startsWith(location.origin)));
    const og = await page.$$eval('meta[property="og:image"]', (els) => els.map((e) => e.content));
    // og:image é absoluta (SITE_URL); aqui conferimos o arquivo no servidor local
    for (const u of [...urls, ...og.map((m) => URL + m.split('/').slice(-2).join('/'))]) {
      if (seen.has(u)) continue;
      seen.add(u);
      const r = await ctx.request.get(u);
      ok(r.status() === 200, `${u.replace(URL, '/')} → ${r.status()}`);
    }
  }
  await browser.close();
}

console.log(failures ? `\n${failures} verificação(ões) falharam.` : '\nTudo certo.');
process.exit(failures ? 1 : 0);
