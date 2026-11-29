// Teste de fumaça do site com Playwright, em desktop e celular.
// Uso: `npm run build && npm run preview` em um terminal; `npm test` em outro.
// Variáveis: PREVIEW_URL (padrão http://localhost:4173/), HEADED=1 para ver o navegador.
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'node:fs';

const URL = (process.env.PREVIEW_URL || 'http://localhost:4173/').replace(/\/?$/, '/');
const SHOTS = 'tests/screenshots';
mkdirSync(SHOTS, { recursive: true });

const VIEWPORTS = {
  desktop: { viewport: { width: 1366, height: 800 } },
  celular: { ...devices['Pixel 7'] },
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
    ok(cards === 3, `inicial mostra 3 cartões (${cards})`);
    await page.$$eval('.card img', (imgs) => Promise.all(imgs.map((i) => i.decode().catch(() => {}))));
    const imgsOk = await page.$$eval('.card img', (imgs) => imgs.every((i) => i.complete && i.naturalWidth > 0));
    ok(imgsOk, 'miniaturas dos cartões carregaram');
    await page.screenshot({ path: `${SHOTS}/${name}-inicial.png`, fullPage: true });
    for (const slug of ['continente-nevado', 'jardim-3d', 'jardim-2d']) {
      await page.click(`.card a.btn[href="./${slug}/"]`);
      await page.waitForLoadState('domcontentloaded');
      ok(page.url() === `${URL}${slug}/`, `botão Jogar leva a /${slug}/ (${page.url()})`);
      await page.goBack();
    }
    ok(errors.length === 0, `inicial sem erros no console ${noErrors(errors)}`);
    await page.close();
  }

  /* 2D */
  {
    const { page, errors, status } = await openPage(ctx, 'jardim-2d/');
    ok(status === 200, `2D carrega (HTTP ${status})`);
    const box = await page.locator('#cv').boundingBox();
    await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.3);
    await page.mouse.down();
    for (let i = 0; i <= 30; i++) {
      await page.mouse.move(box.x + box.width * (0.1 + 0.8 * i / 30), box.y + box.height * (0.3 + 0.3 * i / 30));
      await page.waitForTimeout(20);
    }
    await page.mouse.up();
    const snow = await page.textContent('#sSnow');
    ok(kg(snow) > 0, `depósito passou de 0 kg ("${snow}")`);
    await page.screenshot({ path: `${SHOTS}/${name}-2d.png`, fullPage: true });
    await page.click('footer a.back');
    await page.waitForLoadState('domcontentloaded');
    ok(page.url() === URL, `link "Todos os jogos" do 2D volta para a inicial (${page.url()})`);
    ok(errors.length === 0, `2D sem erros no console ${noErrors(errors)}`);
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

  /* 3D (por último, ver comentário em launch) */
  {
    const { page, errors, status } = await openPage(ctx, 'jardim-3d/');
    ok(status === 200, `3D carrega (HTTP ${status})`);
    ok(await page.locator('#nowebgl').isHidden(), 'WebGL disponível (aviso escondido)');
    await page.locator('#game canvas').waitFor();
    await page.screenshot({ path: `${SHOTS}/${name}-3d-inicio.png` });
    await page.click('#play');
    await page.keyboard.down('s'); await page.waitForTimeout(2500); await page.keyboard.up('s');
    await page.keyboard.down('Space'); await page.waitForTimeout(3000); await page.keyboard.up('Space');
    await page.waitForTimeout(250);
    const bag = await page.textContent('#sBag');
    ok(kg(bag) > 0, `mochila passou de 0 kg ("${bag}")`);
    await page.screenshot({ path: `${SHOTS}/${name}-3d-jogo.png` });
    await page.keyboard.press('b');
    ok(await page.locator('#shop.open').isVisible(), 'tecla B abre a loja');
    for (const tab of ['tools', 'help', 'mach', 'equip']) {
      await page.click(`.tab[data-tab="${tab}"]`);
      const sel = await page.getAttribute(`.tab[data-tab="${tab}"]`, 'aria-selected');
      const items = await page.locator('#list .item').count();
      ok(sel === 'true' && items > 0, `aba ${tab} selecionada com ${items} itens`);
      if (tab === 'mach') await page.screenshot({ path: `${SHOTS}/${name}-3d-loja.png` });
    }
    if (name === 'celular') ok(await page.locator('#digBtn').isVisible() && await page.locator('#joy').isVisible(), 'botão Escavar e joystick aparecem no toque');
    ok(errors.length === 0, `3D sem erros no console ${noErrors(errors)}`);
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
    await page.click('#play');
    await page.waitForTimeout(1000);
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
    // o jogo mostra seus próprios erros numa caixa vermelha (core/diagnostics.js)
    const errBox = await page.evaluate(() => [...document.body.children].some((d) => d.style.background === 'rgb(91, 26, 26)' && d.style.display !== 'none'));
    ok(!errBox, 'caixa de erros do jogo não apareceu');
    ok(errors.length === 0, `Continente sem erros no console ${noErrors(errors)}`);
    await page.close();
  }

  await browser.close();
}

/* Continente: quem volta depois de 2 h (ganhos offline) e faz o primeiro novo inverno */
{
  console.log('\n=== Continente: offline e novo inverno ===');
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } });
  const twoHoursAgo = Date.now() - 2 * 3600 * 1000;
  await ctx.addInitScript((t) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('continenteNevado.v1', JSON.stringify({
      v: 2, t, s: { px: 0, pz: 150, started: true, auto: true, money: 100, earned: 5e6, motor: 10, lines: 2,
        help: [10, 4, 1, 0, 0, 0, 0, 0, 0], lastSavedAt: t },
    }));
  }, twoHoursAgo);
  const { page, errors } = await openPage(ctx, 'continente-nevado/');
  const box = page.locator('#start .offline');
  ok(await box.isVisible(), 'tela inicial mostra "Enquanto você estava fora"');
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
  ok(saved.v === 2 && saved.s.crystals >= 10 && saved.s.prestiges === 1, `save gravou os cristais (${saved.s.crystals}) e o inverno`);
  await page.screenshot({ path: `${SHOTS}/continente-depois-do-inverno.png` });
  ok(errors.length === 0, `sem erros no console ${noErrors(errors)}`);
  await browser.close();
}

/* aviso sem WebGL: simula um navegador sem WebGL */
{
  console.log('\n=== sem WebGL ===');
  const browser = await launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } });
  await ctx.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...a) {
      return /webgl/i.test(type) ? null : orig.call(this, type, ...a);
    };
  });
  for (const slug of ['jardim-3d', 'continente-nevado']) {
    const { page, errors } = await openPage(ctx, slug + '/');
    ok(await page.locator('#nowebgl').isVisible(), `${slug}: aviso amigável aparece`);
    ok(await page.locator('#start').count() === 0, `${slug}: tela de início some`);
    await page.screenshot({ path: `${SHOTS}/sem-webgl-${slug}.png` });
    ok(errors.length === 0, `${slug}: sem erros no console ${noErrors(errors)}`);
    await page.close();
  }
  await browser.close();
}

/* todos os links e recursos internos respondem 200 */
{
  console.log('\n=== links e recursos ===');
  const browser = await launch();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const seen = new Set();
  for (const path of ['', 'continente-nevado/', 'jardim-3d/', 'jardim-2d/', '404.html']) {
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
