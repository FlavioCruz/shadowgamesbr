/**
 * Implosão: telas, a câmera que gira em volta do prédio, pôr e tirar cargas (clique ou toque), o atraso
 * de cada uma, a contagem regressiva, a demolição (core/demolition.js) e o resultado com as estrelas.
 * Modos: as fases (em ordem, liberadas com pelo menos uma estrela) e o modo livre (cargas à vontade).
 */
import * as THREE from 'three';
import { generateSite, GROUND, TARGET } from './world/site.js';
import { createDemolition } from './core/demolition.js';
import { LEVELS, CHARGES, FREE, DELAYS, levelById } from './config/levels.js';
import { makeRng } from '../../shared/voxel/noise.js';
import { createScene, defaultQuality } from '../../shared/voxel/render/scene.js';
import { createChunkView } from '../../shared/voxel/render/chunks.js';
import { uniforms } from '../../shared/voxel/render/materials.js';
import { createFx } from '../../shared/voxel/render/fx.js';
import { createAudio } from '../../shared/arcade/audio.js';
import { VOXEL, SOLID, M } from '../../shared/voxel/materials.js';
import { SOUNDS } from './sounds.js';
import { profile, save, settingsStore } from './state.js';
import { t } from './i18n.js';

const $ = id => document.getElementById(id);
const OVERLAYS = ['menu', 'levels', 'free', 'results', 'loading', 'help', 'settings'];
const audio = createAudio(settingsStore, SOUNDS);
const view = createScene($('view'));
const app = { screen: 'menu', run: null, time: 0, last: 0, shake: 0 };
export const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pct = v => `${Math.round(v * 100)}%`;

function show(screen) {
  app.screen = screen;
  for (const id of OVERLAYS) $(id).hidden = id !== screen;
  $('hud').hidden = screen !== 'play';
  document.body.classList.toggle('playing', screen === 'play');
}
function toast(text, kind = 'info') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.innerHTML = text;
  $('toasts').append(el);
  setTimeout(() => el.classList.add('out'), 2300);
  setTimeout(() => el.remove(), 2900);
  while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
}

/* ------------------------------------------------------------------ menus */
function renderMenu() {
  const stars = LEVELS.reduce((n, l) => n + (profile.stars[l.id] || 0), 0);
  $('starsTotal').textContent = t('{n} de {max} estrelas', { n: stars, max: LEVELS.length * 3 });
  show('menu');
}
const unlockedLevel = i => i === 0 || (profile.stars[LEVELS[i - 1].id] || 0) > 0;
function openLevels() {
  $('levelList').replaceChildren(
    ...LEVELS.map((l, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lvl';
      b.disabled = !unlockedLevel(i);
      b.dataset.level = l.id;
      const s = profile.stars[l.id] || 0;
      b.innerHTML = `<small>${i + 1}</small><b>${escapeHtml(l.n)}</b><span class="stars">${'★'.repeat(s)}${'☆'.repeat(3 - s)}</span><em>${escapeHtml(t('{n} cargas', { n: l.charges }))}</em>`;
      b.onclick = () => startLevel(l);
      return b;
    })
  );
  show('levels');
}
function openFree() {
  $('freeList').replaceChildren(
    ...FREE.map(f => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lvl';
      b.innerHTML = `<b>${escapeHtml(f.n)}</b>`;
      b.onclick = () => startLevel({ ...f, id: 'free-' + f.id, d: t('Cargas à vontade, nenhum vizinho por perto.'), neighbors: [], charges: 99, par: 99 }, true);
      return b;
    })
  );
  show('free');
}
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
}

/* ------------------------------------------------------------------ fase */
async function startLevel(level, free = false) {
  endRun();
  show('loading');
  await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
  const { world, info } = generateSite(level);
  view.setSky(level.sky || 'dia');
  const fx = createFx(view.scene, world, () => view.camera);
  const run = { level, free, world, info, fx, chunks: createChunkView(world, view.scene), kind: 'dinamite', selected: null, cam: { yaw: 0.7, pitch: 0.42, dist: 0 }, countdown: 0, markers: new Map(), live: true };
  run.demo = createDemolition({
    world,
    info,
    level,
    free,
    rng: makeRng((Date.now() & 0xffff) + 7),
    hooks: {
      shard: (x, y, z, m, cause) => fx.shard(x, y, z, m, cause),
      bodySpawn: b => fx.bodySpawn(b),
      bodyRemove: b => fx.bodyRemove(b)
    }
  });
  const c = info.center * VOXEL;
  run.focus = new THREE.Vector3(c, (GROUND + 1) * VOXEL + Math.min(info.height - GROUND, 60) * VOXEL * 0.45, c);
  run.cam.dist = Math.max(30, (info.height - GROUND) * VOXEL * 1.25 + 14);
  // a área-alvo: um retângulo verde no chão
  const z = info.zone;
  const w = (z.x1 - z.x0) * VOXEL,
    d = (z.z1 - z.z0) * VOXEL;
  const zoneGeo = new THREE.PlaneGeometry(w, d);
  zoneGeo.rotateX(-Math.PI / 2);
  run.zone = new THREE.Mesh(zoneGeo, new THREE.MeshBasicMaterial({ color: 0x5aff7a, transparent: true, opacity: 0.18, depthWrite: false }));
  run.zone.position.set(((z.x0 + z.x1) / 2) * VOXEL, (GROUND + 1) * VOXEL + 0.04, ((z.z0 + z.z1) / 2) * VOXEL);
  run.zone.renderOrder = 3;
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 0.1, d)), new THREE.LineDashedMaterial({ color: 0x8aff9a, dashSize: 0.8, gapSize: 0.5 }));
  edge.computeLineDistances();
  run.zone.add(edge);
  view.scene.add(run.zone);
  app.run = run;
  // espera as malhas
  await new Promise(resolve => {
    const tick = () => {
      if (app.run !== run) return resolve();
      run.chunks.update(run.focus, 160, 0.05, 12);
      if (run.chunks.progress() >= 0.98) resolve();
      else setTimeout(tick, 30);
    };
    tick();
  });
  $('levelName').textContent = level.n;
  $('levelGoal').textContent = level.d;
  updatePanel();
  show('play');
  app.last = performance.now();
}
function endRun() {
  const run = app.run;
  if (!run) return;
  run.live = false;
  run.chunks.dispose();
  run.fx.dispose();
  view.scene.remove(run.zone);
  for (const m of run.markers.values()) view.scene.remove(m);
  app.run = null;
}

/* marcadores das cargas */
const markerGeo = { dinamite: new THREE.CylinderGeometry(0.09, 0.09, 0.55, 8), corte: new THREE.BoxGeometry(0.7, 0.5, 0.08) };
const markerMat = { dinamite: new THREE.MeshPhongMaterial({ color: 0xd8382a, emissive: 0x401008 }), corte: new THREE.MeshPhongMaterial({ color: 0xf0c040, emissive: 0x403008 }) };
function syncMarkers(run) {
  const ids = new Set(run.demo.charges.map(c => c.id));
  for (const [id, m] of run.markers)
    if (!ids.has(id) || run.demo.charges.find(c => c.id === id)?.fired) {
      view.scene.remove(m);
      run.markers.delete(id);
    }
  for (const c of run.demo.charges) {
    if (c.fired || run.markers.has(c.id)) continue;
    const g = new THREE.Group();
    if (c.kind === 'dinamite')
      for (let i = 0; i < 3; i++) {
        const s = new THREE.Mesh(markerGeo.dinamite, markerMat.dinamite);
        s.position.x = (i - 1) * 0.19;
        g.add(s);
      }
    else g.add(new THREE.Mesh(markerGeo.corte, markerMat.corte));
    g.position.set((c.x + 0.5 + c.nx * 0.62) * VOXEL, (c.y + 0.5 + c.ny * 0.62) * VOXEL, (c.z + 0.5 + c.nz * 0.62) * VOXEL);
    g.lookAt(g.position.x + c.nx, g.position.y + c.ny, g.position.z + c.nz);
    view.scene.add(g);
    run.markers.set(c.id, g);
  }
}

function updatePanel() {
  const run = app.run;
  if (!run) return;
  const dm = run.demo;
  $('chargesLeft').textContent = run.free ? t('{n} cargas', { n: dm.charges.length }) : t('Cargas: {n} de {max}', { n: dm.charges.length, max: run.level.charges });
  $('par').textContent = run.free ? '' : t('Meta para ★★: {n}', { n: run.level.par });
  for (const b of document.querySelectorAll('[data-kind]')) b.classList.toggle('on', b.dataset.kind === run.kind);
  const sel = dm.charges.find(c => c.id === run.selected);
  $('selected').hidden = !sel || dm.phase !== 'plan';
  if (sel) $('selDelay').textContent = t('Atraso: {s} s', { s: sel.delay.toLocaleString() });
  $('detonate').disabled = !dm.charges.length || dm.phase !== 'plan' || run.countdown > 0;
}

/* ------------------------------------------------------------------ mira e controles */
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function pick(run, clientX, clientY) {
  const rect = $('view').getBoundingClientRect();
  ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(ndc, view.camera);
  const o = ray.ray.origin,
    dir = ray.ray.direction;
  // a mira passa pelo vidro (dá para pôr carga nos pilares lá dentro)
  return run.world.raycast(o.x, o.y, o.z, dir.x, dir.y, dir.z, 400, m => SOLID[m] === 1 && m !== M.glass);
}
function click(run, x, y) {
  const dm = run.demo;
  if (dm.phase !== 'plan' || run.countdown > 0) return;
  const hit = pick(run, x, y);
  if (!hit) return;
  const near = dm.chargeAt(hit.x + hit.nx * 0.5, hit.y + hit.ny * 0.5, hit.z + hit.nz * 0.5, 1.6);
  if (near) {
    if (run.selected === near.id) dm.setDelay(near.id, 1);
    run.selected = near.id;
    audio.play('clique');
    return updatePanel();
  }
  const res = dm.place(hit, run.kind);
  if (res.ok) {
    run.selected = res.charge.id;
    audio.play('carga');
  } else {
    audio.play('nao');
    toast({ alvo: t('Só no prédio que vai abaixo (concreto ou tijolo velho)'), limite: t('Acabaram as cargas desta fase'), perto: t('Muito perto de outra carga') }[res.why] || '', 'info');
  }
  syncMarkers(run);
  updatePanel();
}
function removeSelected(run) {
  if (!run.selected) return;
  run.demo.remove(run.selected);
  run.selected = null;
  syncMarkers(run);
  updatePanel();
}
function detonate(run) {
  if (!run.demo.charges.length || run.demo.phase !== 'plan' || run.countdown > 0) return;
  run.countdown = 3;
  run.lastBeep = 4;
  updatePanel();
}

const drag = { id: null, x: 0, y: 0, moved: 0, pinch: null, points: new Map() };
function bindPointer() {
  const cv = $('view');
  cv.addEventListener('pointerdown', e => {
    if (!app.run || app.screen !== 'play') return;
    audio.unlock?.();
    drag.points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (drag.points.size === 2) {
      const [a, b] = [...drag.points.values()];
      drag.pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
    drag.id = e.pointerId;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.moved = 0;
    try {
      cv.setPointerCapture(e.pointerId);
    } catch {
      /* tudo bem */
    }
  });
  cv.addEventListener('pointermove', e => {
    const run = app.run;
    if (!run || !drag.points.has(e.pointerId)) return;
    drag.points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (drag.points.size === 2 && drag.pinch) {
      const [a, b] = [...drag.points.values()];
      const dd = Math.hypot(a.x - b.x, a.y - b.y);
      run.cam.dist = Math.max(12, Math.min(140, run.cam.dist * (drag.pinch / dd)));
      drag.pinch = dd;
      drag.moved = 99;
      return;
    }
    if (e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (drag.moved > 6) {
      run.cam.yaw -= dx * 0.006;
      run.cam.pitch = Math.max(0.05, Math.min(1.35, run.cam.pitch + dy * 0.005));
    }
  });
  const up = e => {
    const run = app.run;
    const was = drag.points.has(e.pointerId);
    drag.points.delete(e.pointerId);
    if (drag.points.size < 2) drag.pinch = null;
    if (!run || !was || e.pointerId !== drag.id) return;
    if (drag.moved <= 6 && e.type === 'pointerup') {
      if (e.button === 2) {
        const hit = pick(run, e.clientX, e.clientY);
        const near = hit && run.demo.chargeAt(hit.x + hit.nx * 0.5, hit.y + hit.ny * 0.5, hit.z + hit.nz * 0.5, 1.6);
        if (near) {
          run.selected = near.id;
          removeSelected(run);
        }
      } else click(run, e.clientX, e.clientY);
    }
    drag.id = null;
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener(
    'wheel',
    e => {
      if (!app.run) return;
      app.run.cam.dist = Math.max(12, Math.min(140, app.run.cam.dist * (e.deltaY > 0 ? 1.1 : 0.9)));
    },
    { passive: true }
  );
  addEventListener('keydown', e => {
    const run = app.run;
    if (!run || app.screen !== 'play') return;
    if (e.code === 'Digit1') setKind('dinamite');
    else if (e.code === 'Digit2') setKind('corte');
    else if (e.code === 'Delete' || e.code === 'Backspace') removeSelected(run);
    else if (e.code === 'Equal' || e.code === 'NumpadAdd') run.selected && (run.demo.setDelay(run.selected, 1), updatePanel());
    else if (e.code === 'Minus' || e.code === 'NumpadSubtract') run.selected && (run.demo.setDelay(run.selected, -1), updatePanel());
    else if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      detonate(run);
    } else if (e.code === 'KeyR') startLevel(run.level, run.free);
    else if (e.code === 'Escape') leave();
    else if (e.code === 'ArrowLeft') run.cam.yaw += 0.15;
    else if (e.code === 'ArrowRight') run.cam.yaw -= 0.15;
  });
}
function setKind(kind) {
  if (!app.run) return;
  app.run.kind = kind;
  audio.play('clique');
  updatePanel();
}
function leave() {
  const run = app.run;
  endRun();
  if (run?.free) openFree();
  else openLevels();
}

/* ------------------------------------------------------------------ eventos e resultado */
function handleEvents(run) {
  const dm = run.demo;
  for (const e of dm.events) {
    const pos = e.x != null ? [e.x, e.y, e.z] : null;
    if (e.t === 'boom') {
      // clarão e poeira clara de obra (não a fumaça escura das explosões de fogo)
      run.fx.burst('fire', pos, 8, 0xffc060, 0.8);
      run.fx.burst('spark', pos, 16, 0xffd080, 1);
      run.fx.burst('dust', pos, 26, 0xc8bca8, 2.2);
      run.fx.lightFlash(pos, 0xffc080, 6);
      audio.play('explosao');
      shake(0.5);
    } else if (e.t === 'fall') {
      if (Math.random() < 0.5) audio.play('rangido');
    } else if (e.t === 'impact') {
      const k = Math.min(3, Math.sqrt(e.size || 100) / 25);
      run.fx.burst('dust', pos, Math.round(18 + k * 30), 0xc4baa8, 2.5 + k * 2.5);
      run.fx.burst('smoke', pos, Math.round(6 + k * 10), 0xd0c8b8, 2.5 + k * 2.5);
      audio.play(k > 1 ? 'desabar' : 'pancada');
      shake(Math.min(1.2, 0.25 + k * 0.35));
    } else if (e.t === 'crush') {
      run.fx.burst('smoke', pos, 30, 0xd8d0c0, 5);
      run.fx.burst('dust', pos, 40, 0xc4baa8, 5);
    } else if (e.t === 'rubble') {
      if (Math.random() < 0.4) audio.play('entulho');
    } else if (e.t === 'done') setTimeout(() => results(run), 900);
  }
  dm.events.length = 0;
}
function shake(k) {
  if (profile.settings.shake) app.shake = Math.max(app.shake, k);
}
function results(run) {
  if (app.run !== run) return;
  const r = run.demo.result;
  const lv = run.level;
  if (!run.free && r.stars > (profile.stars[lv.id] || 0)) profile.stars[lv.id] = r.stars;
  profile.stats.demolished++;
  save();
  audio.play(r.ok ? 'estrela' : 'falhou');
  $('resultsTitle').textContent = run.free ? t('Veio abaixo!') : r.ok ? t('Demolição perfeita!') : t('Não deu certo');
  $('resultStars').textContent = run.free ? '' : '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars);
  const why = [];
  if (r.collapsed < 0.85) why.push(t('Ainda tem muita coisa de pé.'));
  if (r.inZone < 0.8) why.push(t('Muito entulho fora da área verde.'));
  if (r.damage > 0.02) why.push(t('Os vizinhos foram atingidos.'));
  $('resultsSub').textContent = run.free ? '' : r.ok ? (r.stars < 3 ? t('Para mais estrelas: menos cargas, nada nos vizinhos e quase tudo na área.') : t('Três estrelas!')) : why.join(' ');
  $('resultsLines').replaceChildren(
    ...[t('No chão: {v}', { v: pct(r.collapsed) }), t('Dentro da área: {v}', { v: pct(r.inZone) }), t('Estrago nos vizinhos: {v}', { v: pct(r.damage) }), t('Cargas: {n}', { n: r.charges })].map(l => {
      const li = document.createElement('li');
      li.textContent = l;
      return li;
    })
  );
  const idx = LEVELS.indexOf(levelById(lv.id));
  const next = !run.free && LEVELS[idx + 1];
  const acts = [[t('Tentar de novo'), () => startLevel(lv, run.free)]];
  if (next && unlockedLevel(idx + 1)) acts.push([t('Próxima fase'), () => startLevel(next)]);
  acts.push([run.free ? t('Outro prédio') : t('Fases'), () => (endRun(), run.free ? openFree() : openLevels())]);
  $('resultsActions').replaceChildren(
    ...acts.map(([label, fn], i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn' + (i ? ' alt' : '');
      b.textContent = label;
      b.onclick = fn;
      return b;
    })
  );
  show('results');
}

/* ------------------------------------------------------------------ laço */
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (app.last || now)) / 1000);
  app.last = now;
  app.time += dt;
  uniforms.uTime.value = app.time;
  const run = app.run;
  const cam = view.camera;
  if (!run) {
    cam.position.set(Math.cos(app.time * 0.05) * 80, 30, Math.sin(app.time * 0.05) * 80);
    cam.lookAt(0, 10, 0);
    view.renderer.render(view.scene, cam);
    return;
  }
  // contagem regressiva
  if (run.countdown > 0) {
    run.countdown -= dt;
    const n = Math.ceil(run.countdown);
    if (n < run.lastBeep && n > 0) {
      run.lastBeep = n;
      audio.play('bip');
      $('countdown').textContent = n;
      $('countdown').hidden = false;
    }
    if (run.countdown <= 0) {
      $('countdown').hidden = true;
      run.demo.detonate();
      run.selected = null;
      updatePanel();
    }
  }
  if (app.screen === 'play' || app.screen === 'results') {
    // passos fixos
    run.acc = (run.acc || 0) + dt;
    let n = 0;
    while (run.acc >= 1 / 60 && n++ < 4) {
      run.acc -= 1 / 60;
      run.demo.step(1 / 60);
    }
    if (n >= 4) run.acc = 0;
    handleEvents(run);
    syncMarkers(run);
  }
  // câmera em órbita
  const c = run.cam,
    f = run.focus;
  cam.position.set(f.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, f.y + Math.sin(c.pitch) * c.dist, f.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist);
  if (cam.position.y < (GROUND + 2) * VOXEL) cam.position.y = (GROUND + 2) * VOXEL;
  cam.lookAt(f);
  if (app.shake > 0) {
    cam.position.x += (Math.random() - 0.5) * app.shake;
    cam.position.y += (Math.random() - 0.5) * app.shake;
    app.shake = Math.max(0, app.shake - dt * 1.8);
  }
  for (const [id, m] of run.markers) m.scale.setScalar(id === run.selected ? 1.35 + Math.sin(app.time * 8) * 0.12 : 1);
  run.fx.update(dt, { ws: run.demo.ws, projectiles: [], effects: [] });
  run.chunks.update(cam.position, 200, dt);
  view.follow(f.x, f.y, f.z, app.time);
  view.renderer.render(view.scene, cam);
  drawLabels(run);
}
/** O atraso de cada carga escrito em cima dela. */
const v3 = new THREE.Vector3();
function drawLabels(run) {
  const cv = $('overlay');
  const w = (cv.width = innerWidth),
    h = (cv.height = innerHeight);
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  if (run.demo.phase !== 'plan') return;
  ctx.font = '800 12px Nunito, sans-serif';
  ctx.textAlign = 'center';
  for (const ch of run.demo.charges) {
    const m = run.markers.get(ch.id);
    if (!m) continue;
    v3.copy(m.position).project(view.camera);
    if (v3.z > 1) continue;
    const x = (v3.x * 0.5 + 0.5) * w,
      y = (-v3.y * 0.5 + 0.5) * h - 14;
    const label = `${ch.delay.toLocaleString()} s`;
    ctx.fillStyle = ch.id === run.selected ? 'rgba(240,180,60,.95)' : 'rgba(0,0,0,.65)';
    ctx.fillRect(x - 17, y - 10, 34, 15);
    ctx.fillStyle = ch.id === run.selected ? '#1a1206' : '#fff';
    ctx.fillText(label, x, y + 1);
  }
}

export function boot() {
  setupOptions();
  bindPointer();
  $('goLevels').onclick = () => openLevels();
  $('goFree').onclick = () => openFree();
  $('goHelp').onclick = () => show('help');
  $('goSettings').onclick = () => show('settings');
  for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => renderMenu();
  $('helpClose').onclick = () => renderMenu();
  $('settingsClose').onclick = () => renderMenu();
  for (const b of document.querySelectorAll('[data-kind]')) b.onclick = () => setKind(b.dataset.kind);
  $('detonate').onclick = () => app.run && detonate(app.run);
  $('restart').onclick = () => app.run && startLevel(app.run.level, app.run.free);
  $('leave').onclick = () => leave();
  $('delayUp').onclick = () => app.run?.selected && (app.run.demo.setDelay(app.run.selected, 1), updatePanel());
  $('delayDown').onclick = () => app.run?.selected && (app.run.demo.setDelay(app.run.selected, -1), updatePanel());
  $('removeCharge').onclick = () => app.run && removeSelected(app.run);
  $('muteBtn').onclick = () => {
    profile.settings.muted = !profile.settings.muted;
    save();
    $('muteBtn').textContent = profile.settings.muted ? '🔇' : '🔊';
  };
  $('muteBtn').textContent = profile.settings.muted ? '🔇' : '🔊';
  addEventListener('pointerdown', () => audio.unlock?.(), { once: true });
  view.setSky('dia');
  renderMenu();
  requestAnimationFrame(frame);
  window.__implosao = { app, profile, t, LEVELS, DELAYS, TARGET, CHARGES };
}
