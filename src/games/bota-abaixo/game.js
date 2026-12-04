/**
 * Bota-Abaixo: a obra em 3D (o quarteirão que você demole com as ferramentas), a cidade em volta que as
 * equipes vão derrubando sozinhas, a loja (equipes, ferramentas, melhorias), o mapa com a Terra ficando
 * cinza, as etapas (da sua rua até a Antártida), o tempo fora do jogo e a Nova Terra.
 */
import * as THREE from 'three';
import { createSite, toolById } from './core/site.js';
import * as E from './core/economy.js';
import { STAGES, STAGE_START, TOTAL_BUILDINGS, CREWS, TOOLS, UPGRADES } from './config/economy.js';
import { GROUND, SIZE, BUILDING } from './world/block.js';
import { progressMoment } from './world/globe.js';
import { createGlobe } from './render/globe.js';
import { createSkyline } from './render/skyline.js';
import { createToolView } from './render/tools.js';
import { createScene, defaultQuality } from '../../shared/voxel/render/scene.js';
import { createChunkView } from '../../shared/voxel/render/chunks.js';
import { uniforms } from '../../shared/voxel/render/materials.js';
import { createFx } from '../../shared/voxel/render/fx.js';
import { createAudio } from '../../shared/arcade/audio.js';
import { VOXEL, M, PALETTE } from '../../shared/voxel/materials.js';
import { money, formatNumber, durationLabel } from '../../shared/format.js';
import { SOUNDS } from './sounds.js';
import { profile, save, wipe, settingsStore } from './state.js';
import { t } from './i18n.js';

const $ = id => document.getElementById(id);
const OVERLAYS = ['menu', 'help', 'settings', 'offline', 'victory', 'loading'];
const audio = createAudio(settingsStore, SOUNDS);
const view = createScene($('view'));
const app = { screen: 'menu', mode: 'obra', run: null, time: 0, last: 0, shake: 0, saveT: 10, hudT: 0, shopT: 0, buyN: 1, tab: 'crews', globe: null, next: null };
const g = () => profile.game;
export const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const count = n => formatNumber(Math.floor(n));
const CENTER = [(SIZE / 2) * VOXEL, (GROUND + 1) * VOXEL, (SIZE / 2) * VOXEL];
const HOLD_DELAY = 0.14;

function show(screen) {
  app.screen = screen;
  for (const id of OVERLAYS) $(id).hidden = id !== screen;
  const playing = screen === 'play';
  $('hud').hidden = !playing;
  document.body.classList.toggle('playing', playing);
  document.body.classList.toggle('map', playing && app.mode === 'mapa');
}
function toast(html, kind = 'info') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.innerHTML = html;
  $('toasts').append(el);
  setTimeout(() => el.classList.add('out'), 2600);
  setTimeout(() => el.remove(), 3200);
  while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
}
function banner(title, sub = '') {
  const b = $('banner');
  b.innerHTML = `<b>${escapeHtml(title)}</b>${sub ? `<small>${escapeHtml(sub)}</small>` : ''}`;
  b.classList.remove('show');
  void b.offsetWidth;
  b.classList.add('show');
}
const stageName = i => t(STAGES[i].n);
/** Quanto do planeta já foi abaixo, em %; só chega a 100% quando a última construção cai. */
function planetPct(gm) {
  const f = gm.won ? 1 : Math.min(0.99999, E.planetFraction(gm));
  return (f * 100).toFixed(f < 0.01 ? 4 : f > 0.9999 && !gm.won ? 3 : 2) + '%';
}

/* ------------------------------------------------------------------ a obra */
async function newBlock() {
  const old = app.run;
  const i = E.stageIndex(g());
  const theme = STAGES[i].theme;
  const seed = (g().block * 7919 + g().planets * 104729 + i * 3301 + 17) >>> 0;
  if (old) endRun();
  $('blockMsg').hidden = false;
  await new Promise(r => requestAnimationFrame(() => setTimeout(r, 20)));
  let fx = null;
  const site = createSite({
    theme,
    seed,
    hooks: {
      shard: (x, y, z, m, cause) => fx?.shard(x, y, z, m, cause),
      bodySpawn: b => fx?.bodySpawn(b),
      bodyRemove: b => fx?.bodyRemove(b)
    }
  });
  fx = createFx(view.scene, site.world, () => view.camera);
  const run = {
    site,
    theme,
    fx,
    chunks: createChunkView(site.world, view.scene),
    tools: createToolView(view.scene),
    cam: { yaw: 0.6, pitch: 0.5, dist: theme === 'arranhaceu' ? 120 : theme === 'metropole' ? 95 : 72, focus: new THREE.Vector3(CENTER[0], CENTER[1] + (theme === 'arranhaceu' ? 22 : 8), CENTER[2]) },
    hold: null,
    aim: null,
    acc: 0,
    clearT: 0
  };
  view.setSky(theme === 'polo' ? 'nublado' : theme === 'velho' ? 'tarde' : 'dia');
  app.run = run;
  if (app.skyline.theme() !== theme) app.skyline.build(theme, i + 1 + g().planets * 13);
  app.skyline.setRemaining(1 - E.stageProgress(g()).f);
  // espera as malhas (até 2 s)
  const t0 = performance.now();
  await new Promise(resolve => {
    const tick = () => {
      if (app.run !== run) return resolve();
      run.chunks.update(run.cam.focus, 220, 0.05, 16);
      if (run.chunks.progress() >= 0.98 || performance.now() - t0 > 2500) resolve();
      else setTimeout(tick, 30);
    };
    tick();
  });
  $('blockMsg').hidden = true;
  renderTools();
}
function endRun() {
  const run = app.run;
  if (!run) return;
  run.chunks.dispose();
  run.fx.dispose();
  run.tools.clear();
  app.run = null;
}

/* ------------------------------------------------------------------ mira e ferramentas */
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const passable = m => m && m !== M.leaves && m !== M.log && m !== M.water;
function pick(clientX, clientY) {
  const run = app.run;
  if (!run) return null;
  const rect = $('view').getBoundingClientRect();
  ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(ndc, view.camera);
  const o = ray.ray.origin,
    d = ray.ray.direction;
  // a câmera costuma estar fora da grade (acima dela): o raio começa onde entra na caixa do quarteirão
  const w = run.site.world;
  const max = [w.sx * VOXEL, w.sy * VOXEL, w.sz * VOXEL];
  let t0 = 0,
    t1 = 600;
  for (const [oo, dd, hi] of [
    [o.x, d.x, max[0]],
    [o.y, d.y, max[1]],
    [o.z, d.z, max[2]]
  ]) {
    if (Math.abs(dd) < 1e-9) {
      if (oo < 0 || oo > hi) return null;
      continue;
    }
    let a = (0 - oo) / dd,
      b = (hi - oo) / dd;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
  }
  if (t0 > t1) return null;
  const s = t0 + 1e-4;
  return w.raycast(o.x + d.x * s, o.y + d.y * s, o.z + d.z * s, d.x, d.y, d.z, t1 - s + 1, passable);
}
const currentTool = () => toolById(g().tool);
/** Usa a ferramenta no ponto da tela. Devolve se fez alguma coisa. */
function useAt(x, y, held = false) {
  const run = app.run;
  if (!run || app.mode !== 'obra') return false;
  const hit = pick(x, y);
  const tool = currentTool();
  if (!hit || !BUILDING[hit.mat]) {
    if (!held) audio.play('nao');
    return false;
  }
  const ok = run.site.use(tool.id, hit, held);
  if (ok) {
    if (tool.id === 'dinamite') audio.play('pavio');
    if (tool.id === 'bola') audio.play('balanco');
  }
  return ok;
}

const drag = { id: null, x: 0, y: 0, sx: 0, sy: 0, moved: 0, t: 0, button: 0, pinch: null, points: new Map(), camera: false };
function bindPointer() {
  const cv = $('view');
  cv.addEventListener('pointerdown', e => {
    if (app.screen !== 'play') return;
    audio.unlock?.();
    drag.points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (drag.points.size === 2) {
      const [a, b] = [...drag.points.values()];
      drag.pinch = Math.hypot(a.x - b.x, a.y - b.y);
      if (app.run) app.run.hold = null;
      drag.camera = true;
      return;
    }
    Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0, t: app.time, button: e.button, camera: e.button === 2 || app.mode === 'mapa' });
    if (app.mode === 'mapa' && app.globe) {
      app.globe.view.dragging = true;
      app.globe.view.auto = false;
    }
    try {
      cv.setPointerCapture(e.pointerId);
    } catch {
      /* tudo bem */
    }
  });
  cv.addEventListener('pointermove', e => {
    if (app.screen !== 'play') return;
    const run = app.run;
    if (!drag.points.has(e.pointerId)) {
      // sem botão: só mostra a mira
      if (e.pointerType === 'mouse') app.hover = { x: e.clientX, y: e.clientY };
      return;
    }
    drag.points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (drag.points.size === 2 && drag.pinch) {
      const [a, b] = [...drag.points.values()];
      const dd = Math.hypot(a.x - b.x, a.y - b.y);
      zoom(drag.pinch / dd);
      drag.pinch = dd;
      return;
    }
    if (e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy));
    app.hover = { x: e.clientX, y: e.clientY };
    if (run?.hold) {
      run.hold.x = e.clientX;
      run.hold.y = e.clientY;
      return;
    }
    if (drag.moved > 8) drag.camera = true;
    if (!drag.camera) return;
    if (app.mode === 'mapa' && app.globe) {
      app.globe.view.yaw += dx * 0.006;
      app.globe.view.tilt = Math.max(-1.2, Math.min(1.2, app.globe.view.tilt + dy * 0.005));
    } else if (run) {
      run.cam.yaw -= dx * 0.006;
      run.cam.pitch = Math.max(0.08, Math.min(1.4, run.cam.pitch + dy * 0.005));
    }
  });
  const up = e => {
    const was = drag.points.has(e.pointerId);
    drag.points.delete(e.pointerId);
    if (drag.points.size < 2) drag.pinch = null;
    if (app.globe) app.globe.view.dragging = false;
    const run = app.run;
    if (!was || e.pointerId !== drag.id) return;
    drag.id = null;
    if (run?.hold) {
      run.hold = null;
      return;
    }
    if (!drag.camera && drag.moved <= 8 && e.type === 'pointerup' && drag.button === 0 && app.mode === 'obra') useAt(e.clientX, e.clientY);
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', () => (app.hover = null));
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => zoom(e.deltaY > 0 ? 1.1 : 0.9), { passive: true });
  addEventListener('keydown', e => {
    if (app.screen !== 'play') return;
    const run = app.run;
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= TOOLS.length) {
      const tl = TOOLS[n - 1];
      if (g().tools.includes(tl.id)) setTool(tl.id);
    } else if (e.code === 'KeyM') toggleMap();
    else if (e.code === 'KeyL') toggleShop();
    else if (e.code === 'Escape') leaveToMenu();
    else if (run && app.mode === 'obra') {
      const step = 3;
      const fwd = [-Math.sin(run.cam.yaw), -Math.cos(run.cam.yaw)],
        right = [Math.cos(run.cam.yaw), -Math.sin(run.cam.yaw)];
      const mv = (a, k) => {
        run.cam.focus.x = Math.max(0, Math.min(SIZE * VOXEL, run.cam.focus.x + a[0] * k));
        run.cam.focus.z = Math.max(0, Math.min(SIZE * VOXEL, run.cam.focus.z + a[1] * k));
      };
      if (e.code === 'KeyW' || e.code === 'ArrowUp') mv(fwd, step);
      else if (e.code === 'KeyS' || e.code === 'ArrowDown') mv(fwd, -step);
      else if (e.code === 'KeyA' || e.code === 'ArrowLeft') mv(right, -step);
      else if (e.code === 'KeyD' || e.code === 'ArrowRight') mv(right, step);
      else if (e.code === 'KeyQ') run.cam.yaw += 0.15;
      else if (e.code === 'KeyE') run.cam.yaw -= 0.15;
      else if (e.code === 'PageUp') run.cam.focus.y = Math.min(90, run.cam.focus.y + 3);
      else if (e.code === 'PageDown') run.cam.focus.y = Math.max(3, run.cam.focus.y - 3);
    }
  });
}
function zoom(k) {
  if (app.mode === 'mapa' && app.globe) app.globe.view.zoom = Math.max(1.8, Math.min(6, app.globe.view.zoom * k));
  else if (app.run) app.run.cam.dist = Math.max(14, Math.min(220, app.run.cam.dist * k));
}
function setTool(id) {
  if (!g().tools.includes(id)) return;
  g().tool = id;
  audio.play('clique');
  renderTools();
}

/* ------------------------------------------------------------------ eventos da obra */
/** Um "+R$" que sobe da obra. Com `key`, junta ao que ainda está subindo do mesmo prédio. */
function floater(pos, value, color = '#ffd24a', key = null) {
  const list = (app.floaters ||= []);
  const same = key != null && list.find(f => f.key === key && f.t > 0.8);
  if (same) {
    same.value += value;
    same.text = '+' + money(same.value);
    return;
  }
  list.push({ p: new THREE.Vector3(...pos), value, text: '+' + money(value), color, t: 1.4, key });
  if (list.length > 30) list.shift();
}
function handleEvents(run) {
  const site = run.site;
  const gm = g();
  const manual = STAGES[E.stageIndex(gm)].manual;
  for (const e of site.events) {
    const pos = e.x != null ? [e.x, e.y, e.z] : null;
    if (e.t === 'hit') {
      const big = e.tool === 'bola' || e.big;
      run.fx.burst('dust', pos, big ? 26 : 6, 0xc8bca8, big ? 2.4 : 0.9);
      if (e.tool === 'bola') {
        audio.play('bola');
        shake(0.5);
      } else audio.play(e.tool === 'britadeira' ? 'britadeira' : e.tool === 'garra' ? 'garra' : 'marreta');
      if (e.tool === 'garra' || e.tool === 'britadeira') run.fx.burst('spark', pos, 3, 0xffd080, 0.4);
    } else if (e.t === 'swing') run.tools.swing(e.from, [e.x, e.y, e.z]);
    else if (e.t === 'boom') {
      run.fx.burst('fire', pos, 8, 0xffc060, 0.8);
      run.fx.burst('spark', pos, 16, 0xffd080, 1);
      run.fx.burst('dust', pos, 30, 0xc8bca8, 2.4);
      run.fx.lightFlash(pos, 0xffc080, 6);
      audio.play('explosao');
      shake(0.6);
    } else if (e.t === 'beam') {
      run.tools.beam(e.x, e.z, e.top, toolById('raio').radius);
      run.fx.burst('spark', [e.x, CENTER[1] + 1, e.z], 10, 0x8af4ff, 1.2);
      audio.play('raio');
    } else if (e.t === 'impact') {
      const k = Math.min(3, Math.sqrt(e.size || 100) / 25);
      run.fx.burst('dust', pos, Math.round(14 + k * 26), 0xc4baa8, 2.5 + k * 2.5);
      if (k > 0.6) run.fx.burst('smoke', pos, Math.round(4 + k * 8), 0xd0c8b8, 2.5 + k * 2);
      audio.play(k > 1 ? 'desabar' : 'marreta');
      shake(Math.min(1.1, 0.2 + k * 0.3));
    } else if (e.t === 'crush' || e.t === 'crumble') {
      run.fx.burst('smoke', pos, 26, 0xd8d0c0, 5);
      run.fx.burst('dust', pos, 34, 0xc4baa8, 5);
      audio.play('desabar');
    } else if (e.t === 'rubble') {
      if (Math.random() < 0.3) audio.play('entulho');
    } else if (e.t === 'chunk') {
      const v = E.handsVoxels(gm, e.share);
      gm.stats.voxels += e.share;
      if (v > 0) {
        const b = site.buildings[e.id - 1];
        const p = app.lastHit || [((b.x0 + b.x1) / 2) * VOXEL, 6, ((b.z0 + b.z1) / 2) * VOXEL];
        floater(p, v, '#ffd24a', 'b' + e.id);
        if (Math.random() < 0.4) audio.play('moeda');
      }
    } else if (e.t === 'down') {
      if (!manual) {
        const r = E.handsBuilding(gm);
        floater([e.x, e.y + 4, e.z], r.money, '#7aff9a');
        toast(t('Prédio abaixo! +{v}', { v: money(r.money) }), 'good');
        if (r.stage != null) stageReached(r.stage);
      } else if (run.theme === 'polo') toast(t('Mais um pedaço da estação foi abaixo!'), 'good');
      audio.play('predio');
    } else if (e.t === 'clear') {
      if (manual) {
        E.handsBuilding(gm);
        if (gm.won) setTimeout(victory, 2200);
      } else {
        const v = E.handsBlock(gm);
        banner(t('Quarteirão limpo!'), '+' + money(v));
        audio.play('quarteirao');
        run.clearT = 3.2;
      }
    }
    if (pos && (e.t === 'hit' || e.t === 'boom')) app.lastHit = [pos[0], pos[1] + 1, pos[2]];
  }
  site.events.length = 0;
}
function shake(k) {
  if (profile.settings.shake) app.shake = Math.max(app.shake, k);
}
/** Uma etapa nova começou (pelas equipes ou pela obra). */
function stageReached(i) {
  const s = STAGES[i];
  if (!s) return;
  audio.play('etapa');
  banner(t('Nova etapa: {s}', { s: stageName(i) }), s.manual ? t('A última construção do planeta. As equipes não vão até lá: é com você.') : t('Cada prédio agora vale {v}', { v: money(E.buildingValue(g(), i)) }));
  if (app.skyline && app.run && app.skyline.theme() !== s.theme) app.skyline.build(s.theme, i + 1 + g().planets * 13);
  app.mapDirty = true;
  // na Antártida o quarteirão de agora dá lugar à estação
  if (s.manual) setTimeout(() => app.screen === 'play' && newBlock(), 2500);
  save();
}

/* ------------------------------------------------------------------ loja */
const SHOP = { crews: [], tools: [], upgrades: [] };
function buildShop() {
  const mk = (cls, html, onclick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'item ' + cls;
    b.innerHTML = html;
    b.onclick = onclick;
    return b;
  };
  SHOP.crews = CREWS.map((c, idx) => {
    const el = mk('crew', `<span class="ic">${c.icon}</span><span class="tx"><b>${escapeHtml(t(c.n))}</b><small class="rate"></small></span><span class="pr"><em class="cost"></em><small class="own"></small></span>`, () => buyCrew(c));
    const tier = mk('tier', `<span class="ic">⬆️</span><span class="tx"><b>${escapeHtml(t('Equipe melhor: {n}', { n: t(c.n) }))}</b><small>${escapeHtml(t('O dobro de prédios por segundo'))}</small></span><span class="pr"><em class="cost"></em><small class="need"></small></span>`, () => {
      if (E.buyTier(g(), c.id)) {
        audio.play('compra');
        refreshShop(true);
      } else audio.play('nao');
    });
    return { c, idx, el, tier };
  });
  SHOP.tools = TOOLS.filter(tl => tl.cost > 0).map(tl => ({
    tl,
    el: mk('tool', `<span class="ic">${tl.icon}</span><span class="tx"><b>${escapeHtml(t(tl.n))}</b><small>${escapeHtml(t(tl.d))}</small></span><span class="pr"><em class="cost"></em></span>`, () => {
      if (E.buyTool(g(), tl.id)) {
        audio.play('compra');
        toast(t('Ferramenta nova: {n}', { n: t(tl.n) }), 'good');
        renderTools();
        refreshShop(true);
      } else audio.play('nao');
    })
  }));
  SHOP.upgrades = UPGRADES.map(u => ({
    u,
    el: mk('up', `<span class="ic">⭐</span><span class="tx"><b>${escapeHtml(t(u.n))}</b><small>${escapeHtml(t(u.d))}</small></span><span class="pr"><em class="cost"></em></span>`, () => {
      if (E.buyUpgrade(g(), u.id)) {
        audio.play('compra');
        refreshShop(true);
      } else audio.play('nao');
    })
  }));
  for (const b of document.querySelectorAll('[data-tab]'))
    b.onclick = () => {
      app.tab = b.dataset.tab;
      refreshShop(true);
    };
  for (const b of document.querySelectorAll('[data-buy]'))
    b.onclick = () => {
      app.buyN = b.dataset.buy === 'max' ? 'max' : +b.dataset.buy;
      refreshShop(true);
    };
}
function buyCrew(c) {
  const gm = g();
  const n = app.buyN === 'max' ? Math.max(1, E.crewAffordable(gm, c)) : app.buyN;
  if (E.buyCrew(gm, c.id, n)) {
    audio.play('compra');
    if (E.owned(gm, c.id) === n) toast(t('Equipe contratada: {n}', { n: t(c.n) }), 'good');
    refreshShop(true);
  } else audio.play('nao');
}
let shopKey = '';
function refreshShop(force = false) {
  const gm = g();
  const list = $('shopList');
  for (const b of document.querySelectorAll('[data-tab]')) b.classList.toggle('on', b.dataset.tab === app.tab);
  for (const b of document.querySelectorAll('[data-buy]')) b.classList.toggle('on', String(app.buyN) === b.dataset.buy);
  $('buyRow').hidden = app.tab !== 'crews';
  // quais itens aparecem (muda a lista só quando precisa)
  const items = [];
  if (app.tab === 'crews') {
    for (const s of SHOP.crews) {
      if (!E.crewVisible(gm, s.idx)) continue;
      items.push(s.el);
      const nt = E.nextTier(gm, s.c);
      if (nt && E.owned(gm, s.c.id) >= nt.at * 0.6) items.push(s.tier);
    }
  } else if (app.tab === 'tools') {
    for (const s of SHOP.tools) if (!gm.tools.includes(s.tl.id) && (gm.earned >= s.tl.cost * 0.1 || s === SHOP.tools.find(x => !gm.tools.includes(x.tl.id)))) items.push(s.el);
  } else for (const s of SHOP.upgrades) if (!gm.upgrades.includes(s.u.id) && gm.earned >= s.u.cost * 0.1) items.push(s.el);
  const key = app.tab + ':' + items.length + ':' + items.map(x => SHOP.crews.findIndex(s => s.el === x || s.tier === x)).join(',');
  if (force || key !== shopKey) {
    shopKey = key;
    list.replaceChildren(...items);
    if (!items.length) {
      const p = document.createElement('p');
      p.className = 'muted small empty';
      p.textContent = app.tab === 'tools' && gm.tools.length === TOOLS.length ? t('Você já tem todas as ferramentas.') : app.tab === 'upgrades' && gm.upgrades.length === UPGRADES.length ? t('Todas as melhorias compradas.') : t('Junte mais dinheiro para ver o que vem.');
      list.append(p);
    }
  }
  // preços e estados
  for (const s of SHOP.crews) {
    const c = s.c;
    const n = app.buyN === 'max' ? Math.max(1, E.crewAffordable(gm, c)) : app.buyN;
    const cost = E.crewCost(gm, c, n);
    s.el.querySelector('.cost').textContent = money(cost) + (n > 1 ? ` (×${n})` : '');
    s.el.querySelector('.own').textContent = t('{n} na equipe', { n: E.owned(gm, c.id) });
    s.el.querySelector('.rate').textContent = t('{r} prédios/s cada', { r: formatNumber(E.crewUnitRate(gm, c)) });
    s.el.classList.toggle('poor', gm.money < cost);
    const nt = E.nextTier(gm, c);
    if (nt) {
      s.tier.querySelector('.cost').textContent = money(nt.cost);
      s.tier.querySelector('.need').textContent = E.owned(gm, c.id) >= nt.at ? '' : t('com {n} na equipe', { n: nt.at });
      s.tier.classList.toggle('poor', gm.money < nt.cost || E.owned(gm, c.id) < nt.at);
    }
  }
  for (const s of SHOP.tools) {
    s.el.querySelector('.cost').textContent = money(s.tl.cost);
    s.el.classList.toggle('poor', gm.money < s.tl.cost);
  }
  for (const s of SHOP.upgrades) {
    s.el.querySelector('.cost').textContent = money(s.u.cost);
    s.el.classList.toggle('poor', gm.money < s.u.cost);
  }
  // aviso na aba quando dá para comprar algo novo
  const canTool = SHOP.tools.some(s => !gm.tools.includes(s.tl.id) && gm.money >= s.tl.cost);
  const canUp = SHOP.upgrades.some(s => !gm.upgrades.includes(s.u.id) && gm.money >= s.u.cost);
  document.querySelector('[data-tab="tools"]').classList.toggle('dot', canTool);
  document.querySelector('[data-tab="upgrades"]').classList.toggle('dot', canUp);
  $('shopBtn').classList.toggle('dot', canTool || canUp);
}
function toggleShop(force) {
  const open = force ?? document.body.classList.contains('shopClosed');
  document.body.classList.toggle('shopClosed', !open);
  audio.play('clique');
}
function renderTools() {
  const gm = g();
  $('tools').replaceChildren(
    ...TOOLS.filter(tl => gm.tools.includes(tl.id)).map(tl => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tool' + (tl.id === gm.tool ? ' on' : '');
      b.title = t(tl.d);
      b.innerHTML = `<span>${tl.icon}</span><em>${escapeHtml(t(tl.n))}</em><kbd>${TOOLS.indexOf(tl) + 1}</kbd>`;
      b.onclick = () => setTool(tl.id);
      return b;
    })
  );
}

/* ------------------------------------------------------------------ painel */
function updateHud() {
  const gm = g();
  const sp = E.stageProgress(gm);
  const st = STAGES[sp.i];
  $('money').textContent = money(gm.money);
  const inc = E.income(gm);
  $('income').textContent = inc > 0 ? t('+{v}/s', { v: money(inc) }) : '';
  $('stageName').textContent = stageName(sp.i);
  $('stageCount').textContent = st.manual ? t('A estação polar') : t('{n} de {max} prédios', { n: count(sp.done), max: count(sp.count) });
  $('stageBar').style.width = (sp.f * 100).toFixed(2) + '%';
  const rate = E.crewRate(gm);
  $('stageEta').textContent = rate > 0 && !st.manual ? t('equipes: {r} prédios/s · etapa em {d}', { r: formatNumber(rate), d: durationLabel((sp.count - sp.done) / rate) }) : st.manual ? t('Só no braço') : t('Contrate uma equipe na loja');
  $('planet').textContent = t('Planeta: {p}', { p: planetPct(gm) });
  if (app.run) $('blockLeft').textContent = t('Quarteirão: {n} prédios de pé', { n: app.run.site.remaining() });
  if (app.mode === 'mapa') renderStages();
}
function renderStages() {
  const gm = g();
  const cur = E.stageIndex(gm);
  $('stageList').replaceChildren(
    ...STAGES.map((s, i) => {
      const li = document.createElement('li');
      const done = i < cur || gm.won;
      li.className = done ? 'done' : i === cur ? 'cur' : 'next';
      const f = i === cur && !gm.won ? E.stageProgress(gm).f : done ? 1 : 0;
      li.innerHTML = `<b>${done ? '✔' : i === cur ? '▶' : '·'} ${escapeHtml(stageName(i))}</b><small>${s.manual ? escapeHtml(t('a última construção')) : escapeHtml(t('{n} prédios', { n: count(s.count) }))} · ${Math.floor(f * 100)}%</small>`;
      return li;
    })
  );
  $('planetTotal').textContent = t('{n} de {max} construções do planeta abaixo', { n: count(gm.done), max: count(TOTAL_BUILDINGS) });
}
function toggleMap(force) {
  const on = force ?? app.mode !== 'mapa';
  app.mode = on ? 'mapa' : 'obra';
  document.body.classList.toggle('map', on);
  $('mapPanel').hidden = !on;
  if (on) {
    if (!app.globe) app.globe = createGlobe();
    app.globe.view.auto = true;
    app.mapDirty = true;
    renderStages();
  }
  audio.play('clique');
}

/* ------------------------------------------------------------------ menu, fora do jogo, vitória */
function renderMenu() {
  const gm = g();
  $('goPlay').querySelector('b').textContent = profile.started ? t('Continuar') : t('Começar a demolir');
  $('menuInfo').textContent = profile.started ? t('{s} · {p} do planeta abaixo', { s: stageName(E.stageIndex(gm)), p: planetPct(gm) }) : t('Comece pela sua rua, com uma marreta.');
  $('planetsInfo').textContent = gm.planets ? t('Terras inteiras postas abaixo: {n} (tudo rende {x}×)', { n: gm.planets, x: E.prestigeMult(gm) }) : '';
  show('menu');
}
async function play() {
  if (!profile.started) {
    profile.started = true;
    save();
  }
  show('play');
  if (!app.run) await newBlock();
  refreshShop(true);
  updateHud();
}
function leaveToMenu() {
  save();
  if (app.mode === 'mapa') toggleMap(false);
  renderMenu();
}
/** Quanto as equipes fizeram com o jogo fechado. */
function checkOffline() {
  if (!profile.started || !profile.seen) return;
  const secs = (Date.now() - profile.seen) / 1000;
  if (secs < 60) return;
  const gm = g();
  const before = E.stageIndex(gm);
  const r = E.offline(gm, secs);
  if (r.buildings < 1) return;
  $('offlineText').textContent = t('Enquanto você esteve fora ({d}), as equipes puseram abaixo {n} prédios e ganharam {v}.', { d: durationLabel(Math.min(secs, 8 * 3600)), n: count(r.buildings), v: money(r.money) });
  $('offlineStage').textContent = E.stageIndex(gm) !== before ? t('Chegaram a uma etapa nova: {s}!', { s: stageName(E.stageIndex(gm)) }) : '';
  $('offlineCap').hidden = secs <= 8 * 3600;
  save();
  show('offline');
}
function victory() {
  const gm = g();
  audio.play('etapa');
  $('victoryStats').replaceChildren(
    ...[t('Construções postas abaixo: {n}', { n: count(gm.done) }), t('Quarteirões limpos com as próprias mãos: {n}', { n: count(gm.stats.blocks) }), t('Prédios derrubados na obra: {n}', { n: count(gm.stats.hands) }), t('Dinheiro ganho nesta Terra: {v}', { v: money(gm.earned) })].map(l => {
      const li = document.createElement('li');
      li.textContent = l;
      return li;
    })
  );
  $('newEarthInfo').textContent = t('Na próxima Terra, tudo rende {x}×.', { x: 1 + (gm.planets + 1) });
  save();
  show('victory');
}

/* ------------------------------------------------------------------ laço */
const tmpV = new THREE.Vector3();
let aimT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (app.last || now)) / 1000);
  app.last = now;
  app.time += dt;
  uniforms.uTime.value = app.time;
  const gm = g();
  // as equipes trabalham (com o jogo aberto, em qualquer tela)
  if (profile.started && !gm.won) {
    const r = E.advance(gm, dt);
    for (const s of r.stages) stageReached(s);
    gm.stats.time += dt;
  }
  app.saveT -= dt;
  if (app.saveT <= 0 && profile.started) {
    app.saveT = 10;
    save();
  }
  app.hudT -= dt;
  if (app.hudT <= 0 && app.screen === 'play') {
    app.hudT = 0.2;
    updateHud();
    refreshShop();
  }
  const run = app.run;
  const cam = view.camera;
  // a cidade em volta: o que as equipes derrubaram
  if (app.skyline) {
    const fallen = app.skyline.setRemaining(STAGES[E.stageIndex(gm)].manual ? 0 : 1 - E.stageProgress(gm).f);
    if (run) for (const [x, y, z, h] of fallen.slice(0, 6)) run.fx.burst('dust', [x, y + Math.min(6, h * 0.3), z], 10, 0xc8bca8, 4);
    app.skyline.update(dt);
  }
  if (app.mode === 'mapa' && app.globe) {
    const sp = E.stageProgress(gm);
    if (app.mapDirty || Math.floor(app.time * 2) !== app.mapTick) {
      app.mapTick = Math.floor(app.time * 2);
      app.mapDirty = false;
      app.globe.paint(gm.won ? 99 : progressMoment(sp.i, sp.f));
    }
    const w = $('view').clientWidth || innerWidth,
      h = $('view').clientHeight || innerHeight;
    app.globe.render(view.renderer, dt, app.time, w, h);
    if (run) stepSite(run, dt);
    drawFloaters(true);
    return;
  }
  if (!run) {
    const far = 90 * Math.max(1, Math.pow(0.8 / Math.max(0.3, cam.aspect), 0.75));
    cam.position.set(CENTER[0] + Math.cos(app.time * 0.05) * far, 40 * (far / 90), CENTER[2] + Math.sin(app.time * 0.05) * far);
    fogFor(far);
    cam.lookAt(CENTER[0], 10, CENTER[2]);
    app.skyline?.occlude(cam.position, dt);
    view.renderer.render(view.scene, cam);
    return;
  }
  if (app.screen === 'play') {
    // segurando: a britadeira, a garra e o raio repetem os golpes
    const tool = currentTool();
    if (!run.hold && drag.id != null && !drag.camera && tool.rate && drag.button === 0 && app.time - drag.t > HOLD_DELAY && drag.moved <= 8) run.hold = { x: drag.x, y: drag.y, t: 0 };
    if (run.hold) {
      run.hold.t -= dt;
      if (run.hold.t <= 0) {
        run.hold.t = 1 / tool.rate;
        useAt(run.hold.x, run.hold.y, true);
      }
    }
  }
  stepSite(run, dt);
  // quarteirão limpo: o próximo
  if (run.clearT > 0) {
    run.clearT -= dt;
    if (run.clearT <= 0) newBlock();
  }
  // mira
  aimT -= dt;
  if (aimT <= 0) {
    aimT = 0.05;
    const p = run.hold || (app.hover && app.mode === 'obra' ? app.hover : null);
    const hit = p ? pick(p.x, p.y) : null;
    const ok = hit && BUILDING[hit.mat];
    run.tools.setAim(ok ? hit : null, currentTool(), ok ? run.site.buildingAt(hit.x, hit.z) : null);
  }
  run.tools.syncCharges(run.site.charges);
  run.tools.update(dt, app.time);
  // câmera em órbita
  const c = run.cam,
    f = c.focus;
  // tela em pé: a câmera se afasta para a obra caber na largura
  const dist = c.dist * Math.max(1, Math.pow(0.8 / Math.max(0.3, cam.aspect), 0.75));
  cam.position.set(f.x + Math.sin(c.yaw) * Math.cos(c.pitch) * dist, f.y + Math.sin(c.pitch) * dist, f.z + Math.cos(c.yaw) * Math.cos(c.pitch) * dist);
  fogFor(dist);
  if (cam.position.y < (GROUND + 3) * VOXEL) cam.position.y = (GROUND + 3) * VOXEL;
  cam.lookAt(f);
  if (app.shake > 0) {
    cam.position.x += (Math.random() - 0.5) * app.shake;
    cam.position.y += (Math.random() - 0.5) * app.shake;
    app.shake = Math.max(0, app.shake - dt * 1.8);
  }
  run.fx.update(dt, { ws: run.site.ws, projectiles: [], effects: [] });
  run.chunks.update(cam.position, 260, dt);
  view.follow(f.x, f.y, f.z, app.time);
  app.skyline.occlude(cam.position, dt);
  view.renderer.render(view.scene, cam);
  drawFloaters();
}
/** A neblina acompanha a distância da câmera: a obra nunca fica no meio dela, só a cidade lá longe. */
function fogFor(dist) {
  const fog = view.scene.fog;
  fog.near = Math.max(40, dist * 0.8);
  fog.far = dist + 170;
}
function stepSite(run, dt) {
  run.acc += dt;
  let n = 0;
  while (run.acc >= 1 / 60 && n++ < 3) {
    run.acc -= 1 / 60;
    run.site.step(1 / 60);
  }
  if (n >= 3) run.acc = 0;
  handleEvents(run);
}
/** Os números que sobem (+R$) sobre a obra. */
function drawFloaters(clearOnly = false) {
  const cv = $('overlay');
  const w = (cv.width = innerWidth),
    h = (cv.height = innerHeight);
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  const list = app.floaters;
  if (!list?.length) return;
  const dt = 1 / 60;
  ctx.font = '800 15px Nunito, sans-serif';
  ctx.textAlign = 'center';
  for (let i = list.length - 1; i >= 0; i--) {
    const fl = list[i];
    fl.t -= dt;
    fl.p.y += dt * 2.2;
    if (fl.t <= 0) {
      list.splice(i, 1);
      continue;
    }
    if (clearOnly) continue;
    tmpV.copy(fl.p).project(view.camera);
    if (tmpV.z > 1) continue;
    const x = (tmpV.x * 0.5 + 0.5) * w,
      y = (-tmpV.y * 0.5 + 0.5) * h;
    ctx.globalAlpha = Math.min(1, fl.t / 0.5);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,.7)';
    ctx.strokeText(fl.text, x, y);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, x, y);
  }
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------------ início */
function setupOptions() {
  const s = profile.settings;
  // o seletor fica fora da tradução automática da página: as opções vão uma a uma
  for (const o of $('optQuality').options) o.textContent = t(o.textContent);
  $('optVolume').value = Math.round(s.volume * 100);
  $('optQuality').value = s.quality || defaultQuality();
  $('optShake').checked = !!s.shake;
  const apply = () => {
    s.volume = $('optVolume').value / 100;
    s.quality = $('optQuality').value;
    s.shake = $('optShake').checked;
    view.setQuality(s.quality);
    save();
  };
  for (const id of ['optVolume', 'optQuality', 'optShake']) $(id).onchange = apply;
  view.setQuality(s.quality || defaultQuality());
  $('optWipe').onclick = () => {
    if (!confirm(t('Apagar todo o progresso (inclusive as Terras inteiras)? Não dá para desfazer.'))) return;
    wipe();
    endRun();
    app.skyline.build(STAGES[0].theme, 1);
    renderMenu();
  };
}
export function boot() {
  setupOptions();
  bindPointer();
  buildShop();
  app.skyline = createSkyline(view.scene, CENTER);
  app.skyline.build(STAGES[E.stageIndex(g())].theme, E.stageIndex(g()) + 1 + g().planets * 13);
  $('goPlay').onclick = () => play();
  $('goHelp').onclick = () => show('help');
  $('goSettings').onclick = () => show('settings');
  $('helpClose').onclick = () => renderMenu();
  $('settingsClose').onclick = () => renderMenu();
  $('offlineClose').onclick = () => renderMenu();
  $('menuBtn').onclick = () => leaveToMenu();
  $('mapBtn').onclick = () => toggleMap();
  $('mapClose').onclick = () => toggleMap(false);
  $('shopBtn').onclick = () => toggleShop();
  $('shopClose').onclick = () => toggleShop(false);
  $('newEarth').onclick = () => {
    E.newEarth(g());
    save();
    endRun();
    app.skyline.build(STAGES[0].theme, 1 + g().planets * 13);
    banner(t('Nova Terra'), t('Tudo rende {x}×', { x: E.prestigeMult(g()) }));
    play();
  };
  $('stayHere').onclick = () => {
    show('play');
    toggleMap(true);
  };
  $('muteBtn').onclick = () => {
    profile.settings.muted = !profile.settings.muted;
    save();
    $('muteBtn').textContent = profile.settings.muted ? '🔇' : '🔊';
  };
  $('muteBtn').textContent = profile.settings.muted ? '🔇' : '🔊';
  addEventListener('pointerdown', () => audio.unlock?.(), { once: true });
  addEventListener('pagehide', () => profile.started && save());
  document.addEventListener('visibilitychange', () => {
    if (!profile.started) return;
    if (document.hidden) save();
    else {
      // voltou depois de um tempo com a aba escondida (o navegador para o laço): conta o tempo fora
      const secs = (Date.now() - profile.seen) / 1000;
      if (secs > 5) {
        const r = E.offline(g(), secs);
        for (const s of r.stages) stageReached(s);
        if (r.buildings >= 1) toast(t('As equipes puseram abaixo {n} prédios enquanto isso (+{v})', { n: count(r.buildings), v: money(r.money) }), 'good');
      }
      app.last = performance.now();
    }
  });
  if (matchMedia('(max-width: 760px)').matches) document.body.classList.add('shopClosed');
  view.setSky('dia');
  renderMenu();
  checkOffline();
  requestAnimationFrame(frame);
  // o mapa é pesado de montar: adianta quando o navegador estiver à toa
  setTimeout(() => {
    const go = () => {
      app.globe ||= createGlobe();
      app.globe.prepare();
    };
    if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 4000 });
    else go();
  }, 3000);
  window.__bota = { app, profile, E, STAGES, STAGE_START, t, PALETTE, pick, useAt, setTool, newBlock };
}
