/** Ponto de entrada: carrega o save, monta o mundo e roda o laço de quadros. */
import { t } from './i18n.js';
import { frameMeter, log, reportError, tag, timing } from '../../shared/telemetry.js';
import { settings } from './core/settings.js';
import { diag, showErr } from './core/diagnostics.js';
import { $ } from './core/dom.js';
import { clamp } from './core/math.js';
import { state, player, ride, view } from './game/state.js';
import { load, save, persistence } from './game/persistence.js';
import { step, frameInfo } from './game/simulation.js';
import { spawnVehicle } from './game/vehicleControl.js';
import { surfaceAt } from './world/snowField.js';
import { bindControls } from './input/bindings.js';
import { renderFrame } from './render/renderer.js';
import { recenterOrigin } from './render/origin.js';
import { env } from './render/sky.js';
import { weather } from './game/weather.js';
import { useFallbackMaterial } from './render/terrainMesh.js';
import { buildPostos } from './render/postos.js';
import { syncFleet } from './render/fleet.js';
import { buildTool } from './render/viewmodel.js';
import { toast } from './ui/toast.js';
import { renderShop } from './ui/shop.js';
import { ui, hudSlow, hudTick, hudSnap } from './ui/hud.js';
import { applyOffline } from './game/offline.js';
import { showOffline } from './ui/welcome.js';
import { unlockAudio } from './ui/sound.js';
import { drawMap, mapTimer, levelMapScales } from './ui/minimap.js';
import { initModeMenu, refundNotice } from './ui/levels.js';
import { measureLevel } from './game/levelProgress.js';
import { mode, isLevels, isMulti, isMapMode } from './config/mode.js';
import { initMultiMenu } from './ui/multiMenu.js';
import { collapseHooks, applyCollapse } from './world/snowField.js';
import { collapseFx } from './render/iceRender.js';
import { feel } from './game/feel.js';
import { netCollapse, onNet } from './net/session.js';
import { sfx } from './ui/sound.js';
import { pause } from './ui/pause.js';
import { lvl } from './world/level.js';
import { setupLevelBase } from './render/base.js';
import { buildLevelScene } from './render/levelScene.js';

load();
// desabamento: a parede cai dentro do buraco (efeito, som, tremor e, no multijogador, para todos)
const collapseFeel = e => {
  collapseFx({ ...e, top: e.h0 + e.h, floor: e.h0 });
  feel.shake = Math.max(feel.shake, Math.min(0.45, 0.12 + e.h * 0.03));
  sfx.crash();
  toast(t('A parede de neve desabou: a neve solta sai bem mais rápido!'), '', 'collapse');
};
collapseHooks.onCollapse = e => {
  collapseFeel(e);
  netCollapse(e);
};
onNet(ev => {
  if (ev.type !== 'collapse') return;
  applyCollapse(ev.e);
  collapseFeel(ev.e);
});
// (só em desenvolvimento: acesso ao estado para os testes de várias janelas; não vai para o site)
if (import.meta.env.DEV)
  Promise.all([import('./net/session.js'), import('./world/snowField.js'), import('./world/ice.js'), import('./game/iceGame.js'), import('./render/fleet.js')]).then(
    ([n, sf, ic, ig, fl]) => (window.__cn = { state, player, view, ride, net: n.net, snowAt: sf.snowAt, surfaceAt: sf.surfaceAt, sf, ice: ic.ice, iceMod: ic, chunks: ig.chunks, units: fl.units })
  );
tag('modo', mode.id);
tag('graficos', settings.gfx);
if (persistence.loadedFrom === 'cópia de segurança') log('warn', 'save principal ilegível: carregou a cópia de segurança', { modo: mode.id });
if (isMapMode()) {
  const t0 = performance.now();
  setupLevelBase(lvl);
  buildLevelScene(lvl);
  measureLevel();
  timing('continente.montar_mapa', performance.now() - t0, { nivel: String(lvl.n), tema: lvl.theme });
  document.querySelectorAll('.infOnly').forEach(e => (e.hidden = true));
}
// ganhos do tempo em que o jogo ficou fechado (desde o último save)
const offline = state.lastSavedAt ? applyOffline((Date.now() - state.lastSavedAt) / 1000) : null;
recenterOrigin(player.x, player.z, true);
spawnVehicle();
buildPostos();
syncFleet(false);
buildTool();
bindControls();
renderShop();
ui();
hudSnap();
if (state.started) $('play').textContent = t('Continuar');
initModeMenu();
if (isMulti()) initMultiMenu();
levelMapScales();
showOffline(offline);
refundNotice();
// o navegador só deixa tocar som depois de um clique ou tecla
['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, unlockAudio, { capture: true }));

/* Aba em segundo plano: o navegador para o laço de quadros. Ao voltar, conta o tempo fora como
   ganho offline (descontando o pouco que a simulação tenha rodado nesse meio-tempo). */
let hiddenAt = 0,
  hiddenSim = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = Date.now();
    hiddenSim = 0;
    save();
  } else if (hiddenAt) {
    const off = applyOffline((Date.now() - hiddenAt) / 1000 - hiddenSim);
    hiddenAt = 0;
    if (off) {
      ui();
      showOffline(off);
    }
  }
});

/** Corrige posições inválidas (NaN) para o jogo nunca ficar preso numa tela vazia. */
function guardAgainstNaN() {
  if (!isFinite(player.x + player.y + player.z + view.yaw + view.pitch)) {
    Object.assign(player, { x: 0, z: 6, y: surfaceAt(0, 6), vy: 0 });
    view.yaw = 0;
    view.pitch = -0.12;
    state.inV = false;
  }
  if (!isFinite(ride.x + ride.y + ride.z + ride.yaw)) {
    Object.assign(ride, { x: 0, z: -12, y: surfaceAt(0, -12), yaw: 0, speed: 0, pitch: 0, roll: 0 });
  }
  if (!isFinite(state.day)) state.day = 0.33;
}
let last = performance.now(),
  uiT = 0,
  saveT = 0,
  slowT = 0,
  fellBack = false,
  menuDrawn = 0;
const startEl = $('start');
const meter = frameMeter({ game: 'continente-nevado', modo: mode.id });
function frame(now) {
  requestAnimationFrame(frame);
  if (startEl.hidden && !document.hidden) meter((now - last) / 1000); // (com a tela inicial aberta a cena quase não é desenhada)
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (document.hidden) hiddenSim += dt;
  hudTick(dt);
  try {
    guardAgainstNaN();
    // pausado: o mundo para (a cena continua desenhada); no multijogador a sala segue
    if (!pause.on || isMulti()) step(dt, now);
  } catch (e) {
    showErr('step: ' + e.message + ' ' + ((e.stack || '').split('\n')[1] || ''));
    reportError(e, { stage: 'passo do jogo', modo: mode.id });
  }
  if (diag.shaderFail && !fellBack) {
    fellBack = true;
    useFallbackMaterial();
    log('warn', 'a placa de vídeo recusou o shader da neve: modo simples', { graficos: settings.gfx });
    toast(t('Sua placa de vídeo não aceitou a neve detalhada; usando o modo simples.'), 'warn');
  }
  // com a tela inicial aberta (fundo opaco, cobre a cena) a cena só é desenhada nos primeiros quadros
  // (os shaders ficam compilados) e depois para: a máquina fica livre — no multijogador, o anfitrião
  // responde logo a quem entra na sala
  if (startEl.hidden) menuDrawn = 0;
  if (startEl.hidden || menuDrawn++ < 3) renderFrame(now, dt, env.night, weather.k);
  try {
    if ((uiT += dt) > 0.15) {
      uiT = 0;
      ui();
    }
    if ((slowT += dt) > 0.3) {
      slowT = 0;
      hudSlow(frameInfo);
    }
    if ((mapTimer.t += dt) > 0.8) {
      mapTimer.t = 0;
      drawMap();
    }
    if ((saveT += dt) > 10) {
      saveT = 0;
      save();
    }
  } catch (e) {
    showErr('ui: ' + e.message);
  }
}
requestAnimationFrame(frame);
addEventListener('pagehide', save);
