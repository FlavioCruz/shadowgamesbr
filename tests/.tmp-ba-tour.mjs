import { chromium, devices } from 'playwright';
const SHOT = 'C:/Users/Admin/AppData/Local/Temp/claude/838757565bfd39b2/74b16e94-74f8-419c-8a80-bb997d719de1/scratchpad/';
const mobile = process.argv[2] === 'mobile';
const only = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext(mobile ? { ...devices['Pixel 7'], locale: 'pt-BR' } : { locale: 'pt-BR', viewport: { width: 1280, height: 760 } });
await ctx.addInitScript(() => localStorage.setItem('botaAbaixo', JSON.stringify({ v: 1, data: { settings: { quality: 'media', muted: true, volume: 0.8, shake: false } } })));
const page = await ctx.newPage();
const errors = [];
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
page.on('pageerror', e => errors.push(String(e)));
await page.goto('http://localhost:4173/bota-abaixo/');
await page.waitForTimeout(800);
await page.click('#goPlay');
const ready = () => page.waitForFunction(() => window.__bota.app.run && document.getElementById('blockMsg').hidden, null, { timeout: 60000 });
await ready();
const pre = mobile ? 'ba-m' : 'ba-s';
for (let i = 0; i < 10; i++) {
  if (only && !only.includes(i)) continue;
  await page.evaluate(async i => {
    const B = window.__bota;
    B.profile.game.done = B.STAGE_START[i] + (B.STAGES[i].count || 1) * 0.3;
    await B.newBlock();
  }, i);
  await ready();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: SHOT + pre + i + '.png' });
}
console.log(errors.slice(0, 10).join('\n') || 'sem erros');
await browser.close();
