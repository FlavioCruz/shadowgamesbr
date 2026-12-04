/**
 * Rali de Terra: telas, corrida e laço. Gera a etapa (world/track.js), desenha (render/), põe os carros
 * no grid, lê os controles (teclado, controle ou toque), segue o carro com a câmera (que treme nas
 * batidas e nos pousos), solta a poeira, a lama e a água das rodas e marca o chão, toca o motor, o barulho
 * dos pneus e a trilha (music.js), mostra o painel (velocidade, marcha, posição, volta, tempo e a
 * diferença para o recorde) e o minimapa.
 * Modos: campeonato (seis etapas, pontos), contra o relógio (com o fantasma do recorde), corrida rápida
 * e multijogador (net/).
 */
import * as THREE from 'three';
import { generateStage } from './world/track.js';
import { createRace } from './core/race.js';
import { yawOf, rot } from './core/car.js';
import { buildStage } from './render/stage.js';
import { buildCar, poseCar, poseGhost, disposeCar, wheelWorld } from './render/cars.js';
import { createParticles } from './render/particles.js';
import { createMarks } from './render/marks.js';
import { createMusic } from './music.js';
import { createScene, defaultQuality } from '../../shared/voxel/render/scene.js';
import { uniforms } from '../../shared/voxel/render/materials.js';
import { createAudio } from '../../shared/arcade/audio.js';
import { GRIP } from './world/track.js';
import { STAGES, CAR_INFO, RIVALS, POINTS, DIFFICULTY, stageById, difficultyById } from './config/stages.js';
import { SOUNDS } from './sounds.js';
import { profile, save, settingsStore } from './state.js';
import { t } from './i18n.js';
import { openMulti } from './net/race.js';

const $ = id => document.getElementById(id);
const OVERLAYS = ['menu', 'champ', 'trial', 'quick', 'multi', 'pause', 'results', 'loading', 'help', 'settings'];
const audio = createAudio(settingsStore, SOUNDS);
const music = createMusic(() => app.actx);
/** Troca a música (só depois do primeiro toque/tecla: antes disso o navegador não deixa tocar). */
function musicTo(name) {
  app.wantMusic = name;
  if (app.actx) music.play(name);
}
const musicVolume = () => music.setVolume(profile.settings.muted ? 0 : (profile.settings.music ?? 0.5));
const view = createScene($('view'));
view.camera.far = 2400;
view.camera.updateProjectionMatrix();
const app = { screen: 'menu', run: null, time: 0, last: 0, keys: new Set(), touch: {} };
export const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = sec => {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const m = Math.floor(sec / 60),
    s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
};
export { fmt };
const ordinal = n => t('{n}º', { n });

function show(screen) {
  app.screen = screen;
  for (const id of OVERLAYS) $(id).hidden = id !== screen;
  $('hud').hidden = !app.run || (screen !== 'play' && screen !== 'pause');
  $('touch').hidden = screen !== 'play' || !matchMedia('(pointer: coarse)').matches;
  document.body.classList.toggle('playing', screen === 'play');
  music.duck(!!app.run && screen !== 'play');
}

/* ------------------------------------------------------------------ menus */
function renderMenu() {
  const c = profile.champ;
  $('champInfo').textContent = c ? t('Etapa {n} de {total}', { n: c.stage + 1, total: STAGES.length }) : t('Seis etapas contra sete rivais');
  musicTo('menu');
  show('menu');
}
function carPicker(el, value, onPick) {
  el.replaceChildren(
    ...CAR_INFO.map(c => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'card' + (c.id === value ? ' on' : '');
      b.dataset.car = c.id;
      b.innerHTML = `<b>${escapeHtml(c.n)}</b><small>${escapeHtml(c.d)}</small>`;
      b.onclick = () => {
        onPick(c.id);
        [...el.children].forEach(x => x.classList.toggle('on', x === b));
      };
      return b;
    })
  );
}
function select(id, options, value, onChange) {
  $(id).replaceChildren(
    ...options.map(([v, n]) => {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = n;
      return o;
    })
  );
  $(id).value = String(value);
  $(id).onchange = () => onChange($(id).value);
}
function openChamp() {
  const c = profile.champ;
  carPicker($('champCars'), c?.car || profile.car, id => ((profile.car = id), save()));
  select('champDiff', DIFFICULTY.map(d => [d.id, d.n]), c?.difficulty || profile.difficulty, v => ((profile.difficulty = v), save()));
  $('champCars').hidden = !!c;
  $('champDiffRow').hidden = !!c;
  $('champStandings').replaceChildren(...standingRows(c));
  $('champStage').textContent = c ? t('Próxima: {stage}', { stage: stageById(STAGES[c.stage].id).n }) : '';
  $('champGo').textContent = c ? t('Correr a etapa {n}', { n: c.stage + 1 }) : t('Começar o campeonato');
  $('champReset').hidden = !c;
  $('champGo').onclick = () => {
    if (!profile.champ) {
      profile.champ = { stage: 0, points: Object.fromEntries([myName(), ...RIVALS].map(n => [n, 0])), car: profile.car, difficulty: profile.difficulty };
      save();
    }
    const ch = profile.champ;
    startRace({ kind: 'champ', stage: STAGES[ch.stage].id, car: ch.car, rivals: RIVALS.length, difficulty: ch.difficulty });
  };
  $('champReset').onclick = () => {
    if (!confirm(t('Abandonar o campeonato e começar outro?'))) return;
    profile.champ = null;
    save();
    openChamp();
  };
  show('champ');
}
function standingRows(c) {
  if (!c) return [];
  return Object.entries(c.points)
    .sort((a, b) => b[1] - a[1])
    .map(([n, p], i) => {
      const li = document.createElement('li');
      li.className = n === myName() ? 'me' : '';
      li.innerHTML = `<span>${i + 1}. ${escapeHtml(n)}</span><b>${p}</b>`;
      return li;
    });
}
function openTrial() {
  $('trialStages').replaceChildren(
    ...STAGES.map(s => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'card';
      b.dataset.stage = s.id;
      const best = profile.best[s.id];
      b.innerHTML = `<b>${escapeHtml(s.n)}</b><small>${escapeHtml(s.d)}</small><em>${best ? escapeHtml(t('Recorde: {t}', { t: fmt(best.time) })) : ''}</em>`;
      b.onclick = () => startRace({ kind: 'trial', stage: s.id, car: profile.car, rivals: 0 });
      return b;
    })
  );
  carPicker($('trialCars'), profile.car, id => ((profile.car = id), save()));
  show('trial');
}
function openQuick() {
  const q = profile.quick;
  select('quickStage', STAGES.map(s => [s.id, s.n]), q.stage, v => ((q.stage = v), save()));
  select('quickRivals', [1, 2, 3, 4, 5, 6, 7].map(n => [n, String(n)]), q.rivals || 5, v => ((q.rivals = +v), save()));
  select('quickDiff', DIFFICULTY.map(d => [d.id, d.n]), profile.difficulty, v => ((profile.difficulty = v), save()));
  carPicker($('quickCars'), profile.car, id => ((profile.car = id), save()));
  $('quickGo').onclick = () => startRace({ kind: 'quick', stage: q.stage, car: profile.car, rivals: q.rivals || 5, difficulty: profile.difficulty });
  show('quick');
}
function setupOptions() {
  const s = profile.settings;
  $('optName').value = profile.name;
  $('optVolume').value = Math.round(s.volume * 100);
  $('optMusic').value = Math.round((s.music ?? 0.5) * 100);
  $('optQuality').value = s.quality || defaultQuality();
  const apply = () => {
    profile.name = $('optName').value.trim().slice(0, 16);
    s.volume = $('optVolume').value / 100;
    s.music = $('optMusic').value / 100;
    s.quality = $('optQuality').value;
    view.setQuality(s.quality);
    musicVolume();
    save();
  };
  for (const id of ['optName', 'optVolume', 'optMusic', 'optQuality']) $(id).onchange = apply;
  $('optMusic').oninput = apply;
  view.setQuality(s.quality || defaultQuality());
}
const myName = () => profile.name || t('Você');

/* ------------------------------------------------------------------ corrida */
/**
 * cfg: { kind ('champ' | 'trial' | 'quick' | 'multi'), stage, car, rivals, difficulty, laps }
 * opts.net: a parte da rede (multijogador).
 */
export async function buildRun(cfg, opts = {}) {
  endRun();
  show('loading');
  await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
  const st = stageById(cfg.stage);
  const track = generateStage({ ...st, size: 900 });
  view.setSky(st.sky || 'dia');
  const quality = profile.settings.quality || defaultQuality();
  const stage = buildStage(view.scene, track, { renderer: view.renderer, quality });
  const fx = createParticles(view.scene, quality === 'leve' ? 1600 : 3600);
  const marks = createMarks(view.scene, quality === 'leve' ? 2500 : 6000);
  const best = cfg.kind !== 'multi' ? profile.best[st.id] : null;
  const race = createRace(track, { laps: cfg.laps ?? st.laps ?? 2, ghost: best?.ghost || null });
  const run = { cfg, st, track, stage, fx, marks, race, models: new Map(), live: true, cam: { mode: profile.settings.camera || 0, pos: new THREE.Vector3(), look: new THREE.Vector3(), yaw: null, shake: 0 }, best, splits: [], emitAcc: new Map(), airT: 0, ...opts };
  app.run = run;
  return run;
}
async function startRace(cfg) {
  const run = await buildRun(cfg);
  const r = run.race;
  const diff = difficultyById(cfg.difficulty);
  const n = cfg.rivals ?? 0;
  const order = [...Array(n).keys()];
  // o jogador larga atrás no campeonato (a IA na frente) e no meio na corrida rápida
  const myGrid = cfg.kind === 'trial' ? 0 : Math.min(n, Math.floor(n / 2) + 1);
  const colors = [0xd8382a, 0x2f62c8, 0x3a8a4a, 0xf0b030, 0x8a3ac8, 0xe86a2a, 0x2ac8c8, 0xe8e8e8];
  const cars = ['hatch', 'seda', 'picape', 'buggy'];
  let k = 0;
  for (let i = 0; i <= n; i++) {
    if (i === myGrid) run.me = r.addCar(cfg.car, { local: true, name: myName(), color: colors[0] });
    else {
      const j = order[k++];
      r.addCar(cars[(j + 1) % 4], { ai: true, name: RIVALS[j % RIVALS.length], skill: diff.skill * (0.95 + ((j * 37) % 10) / 100), color: colors[(j + 1) % colors.length] });
    }
  }
  if (!run.me) run.me = r.addCar(cfg.car, { local: true, name: myName(), color: colors[0] });
  beginPlay(run);
}
export function beginPlay(run) {
  for (const c of run.race.cars) {
    const m = buildCar(c);
    view.scene.add(m.group);
    run.models.set(c.id, m);
  }
  if (run.race.ghost) {
    run.ghostModel = buildCar(run.me, true);
    view.scene.add(run.ghostModel.group);
  }
  $('stageName').textContent = run.st.n;
  app.last = performance.now();
  show('play');
  startEngine();
  musicTo('race');
}
export function endRun() {
  const run = app.run;
  if (!run) return;
  run.live = false;
  for (const m of run.models.values()) disposeCar(m);
  if (run.ghostModel) disposeCar(run.ghostModel);
  run.stage.dispose();
  run.fx.dispose();
  run.marks.dispose();
  app.run = null;
  stopEngine();
}
export function leaveToMenu() {
  if (app.run?.net) app.run.net.leave();
  endRun();
  renderMenu();
}

/* ------------------------------------------------------------------ controles */
function readInput(run) {
  const k = app.keys;
  const tc = app.touch;
  const inp = { throttle: 0, brake: 0, steer: 0, handbrake: false };
  if (k.has('ArrowUp') || k.has('KeyW') || tc.gas) inp.throttle = 1;
  if (k.has('ArrowDown') || k.has('KeyS') || tc.brake) inp.brake = 1;
  if (k.has('ArrowLeft') || k.has('KeyA') || tc.left) inp.steer -= 1;
  if (k.has('ArrowRight') || k.has('KeyD') || tc.right) inp.steer += 1;
  if (k.has('Space') || tc.hand) inp.handbrake = true;
  const gp = navigator.getGamepads?.().find(g => g && g.connected);
  if (gp) {
    const ax = Math.abs(gp.axes[0]) > 0.12 ? gp.axes[0] : 0;
    if (ax) inp.steer = ax;
    if (gp.buttons[7]?.value > 0.05) inp.throttle = gp.buttons[7].value;
    if (gp.buttons[6]?.value > 0.05) inp.brake = gp.buttons[6].value;
    if (gp.buttons[0]?.pressed || gp.buttons[2]?.pressed) inp.handbrake = true;
    if (gp.buttons[3]?.pressed && !app.padY) resetMe(run);
    app.padY = gp.buttons[3]?.pressed;
    if (gp.buttons[9]?.pressed && !app.padStart) togglePause(true);
    app.padStart = gp.buttons[9]?.pressed;
  }
  return inp;
}
function resetMe(run) {
  if (!run.me || run.me.done || run.race.time < 0) return;
  run.race.reset(run.me);
}

/* ------------------------------------------------------------------ motor e pneus (som contínuo) */
let engine = null;
function startEngine() {
  stopEngine();
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || profile.settings.muted) return;
    const ctx = (app.actx ||= new AC());
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(ctx.destination);
    // motor: duas serras quase iguais (batimento) e a quadrada uma oitava abaixo, numa saturação leve
    const oscs = ['sawtooth', 'sawtooth', 'square'].map(type => {
      const o = ctx.createOscillator();
      o.type = type;
      return o;
    });
    const mix = ctx.createGain();
    mix.gain.value = 0.5;
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(512);
    for (let i = 0; i < 512; i++) curve[i] = Math.tanh(((i / 511) * 2 - 1) * 2.2);
    shaper.curve = curve;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 600;
    filt.Q.value = 3;
    for (const o of oscs) o.connect(mix);
    mix.connect(shaper).connect(filt).connect(out);
    // pneus: ruído filtrado (pedrinhas, terra rolando, a lama, a água)
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const nsrc = ctx.createBufferSource();
    nsrc.buffer = buf;
    nsrc.loop = true;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.Q.value = 0.8;
    const ng = ctx.createGain();
    ng.gain.value = 0;
    nsrc.connect(nf).connect(ng).connect(ctx.destination);
    for (const o of oscs) o.start();
    nsrc.start();
    engine = { ctx, oscs, filt, out, nsrc, nf, ng };
  } catch {
    engine = null;
  }
}
function stopEngine() {
  if (!engine) return;
  try {
    for (const o of engine.oscs) o.stop();
    engine.nsrc.stop();
    engine.out.disconnect();
    engine.ng.disconnect();
  } catch {
    /* já parado */
  }
  engine = null;
}
// quanto cada piso faz barulho no pneu e em que tom
const TIRE_NOISE = [
  [0.35, 650],
  [0.5, 260],
  [0.9, 1500],
  [0.15, 500],
  [0.8, 2600],
  [0.05, 900]
];
function updateEngine(car, paused) {
  if (!engine) return;
  const now = engine.ctx.currentTime;
  const vol = profile.settings.muted || paused ? 0 : profile.settings.volume;
  const f = 38 + car.rpm * 150;
  engine.oscs[0].frequency.setTargetAtTime(f, now, 0.04);
  engine.oscs[1].frequency.setTargetAtTime(f * 1.008, now, 0.04);
  engine.oscs[2].frequency.setTargetAtTime(f * 0.5, now, 0.04);
  engine.filt.frequency.setTargetAtTime(300 + car.rpm * 2000 * (0.45 + 0.55 * car.input.throttle), now, 0.05);
  engine.out.gain.setTargetAtTime(vol * 0.09 * (0.45 + car.input.throttle * 0.55), now, 0.08);
  // pneus
  let slip = 0,
    on = 0,
    surf = 0;
  for (const w of car.wheels)
    if (w.contact) {
      on++;
      slip += w.slip + Math.min(1, w.wheelspin / 15);
      surf = w.surf;
    }
  const [loud, tone] = TIRE_NOISE[surf];
  const k = on ? Math.min(1, car.speed / 25) * loud * 0.5 + (slip / on) * 0.6 : 0;
  engine.nf.frequency.setTargetAtTime(tone * (0.8 + Math.min(0.6, car.speed / 60)), now, 0.1);
  engine.ng.gain.setTargetAtTime(vol * 0.1 * Math.min(1, k), now, 0.08);
}

/* ------------------------------------------------------------------ eventos */
function handleEvents(run) {
  const r = run.race,
    me = run.me;
  for (const e of r.events) {
    if (e.t === 'go') {
      audio.play('ja');
      $('countdown').textContent = t('JÁ!');
      $('countdown').hidden = false;
      setTimeout(() => ($('countdown').hidden = true), 800);
    } else if (e.id === me?.id && e.t === 'gate') {
      audio.play('portao');
      // diferença para o recorde neste portão
      const tg = run.best?.splits?.[run.splits.length];
      run.splits.push(r.time);
      if (tg != null) flash(r.time - tg);
    } else if (e.id === me?.id && e.t === 'lap') {
      audio.play('volta');
      if (e.lap < r.laps) toast(t('Volta {n} de {total}', { n: e.lap + 1, total: r.laps }));
    } else if (e.t === 'finish' && e.id === me?.id) {
      audio.play('chegada');
      toast(t('Chegada! {pos} lugar · {time}', { pos: ordinal(e.pos), time: fmt(e.time) }));
      setTimeout(() => results(run), 2200);
    } else if (e.t === 'reset' && e.id === me?.id) toast(t('De volta à estrada'));
    else if (e.t === 'crash') {
      audio.play('batida');
      run.cam.shake = Math.min(1.2, run.cam.shake + e.hit);
    }
  }
  r.events.length = 0;
}
function flash(delta) {
  const el = $('delta');
  el.textContent = `${delta < 0 ? '−' : '+'}${Math.abs(delta).toFixed(2)}`;
  el.className = delta < 0 ? 'good' : 'bad';
  el.hidden = false;
  clearTimeout(app.deltaT);
  app.deltaT = setTimeout(() => (el.hidden = true), 2500);
}
function toast(text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  $('toasts').append(el);
  setTimeout(() => el.classList.add('out'), 2200);
  setTimeout(() => el.remove(), 2800);
}

/* ------------------------------------------------------------------ resultado */
function results(run) {
  if (app.run !== run || run.shown) return;
  run.shown = true;
  const r = run.race,
    me = run.me;
  const order = r.order();
  const pos = order.indexOf(me) + 1;
  profile.stats.races++;
  if (pos === 1 && r.cars.length > 1) profile.stats.wins++;
  const lines = [];
  // recorde (com o fantasma) quando terminou
  if (me.done && run.cfg.kind !== 'multi') {
    const old = profile.best[run.st.id];
    if (!old || me.finishTime < old.time) {
      profile.best[run.st.id] = { time: Math.round(me.finishTime * 100) / 100, car: run.cfg.car, ghost: r.record, splits: run.splits.slice() };
      lines.push(t('Novo recorde da etapa!'));
    }
  }
  const actions = [];
  if (run.cfg.kind === 'champ' && profile.champ) {
    const ch = profile.champ;
    order.forEach((c, i) => {
      const n = c.local ? myName() : c.name;
      ch.points[n] = (ch.points[n] || 0) + (c.done ? POINTS[i] || 0 : 0);
    });
    ch.stage++;
    if (ch.stage >= STAGES.length) {
      const champ = Object.entries(ch.points).sort((a, b) => b[1] - a[1])[0][0];
      lines.push(champ === myName() ? t('Você é o campeão!') : t('{name} levou o campeonato.', { name: champ }));
      if (champ === myName()) profile.stats.titles++;
      $('resultsStandings').replaceChildren(...standingRows(ch));
      profile.champ = null;
      actions.push([t('Menu'), () => leaveToMenu()]);
    } else {
      $('resultsStandings').replaceChildren(...standingRows(ch));
      actions.push([t('Próxima etapa'), () => (endRun(), openChamp())]);
      actions.push([t('Menu'), () => leaveToMenu()]);
    }
  } else {
    $('resultsStandings').replaceChildren();
    if (!run.net) actions.push([t('Correr de novo'), () => startRace(run.cfg)]);
    actions.push([t('Menu'), () => leaveToMenu()]);
  }
  save();
  $('resultsTitle').textContent = run.cfg.kind === 'trial' ? fmt(me.finishTime) : t('{pos} lugar', { pos: ordinal(pos) });
  $('resultsSub').textContent = run.st.n;
  $('resultsTable').replaceChildren(
    ...order.map((c, i) => {
      const tr = document.createElement('tr');
      tr.className = c === me ? 'me' : '';
      tr.innerHTML = `<td>${i + 1}</td><td>${escapeHtml(c.local ? myName() : c.name)}</td><td>${c.done ? fmt(c.finishTime) : '—'}</td>`;
      return tr;
    })
  );
  $('resultsLines').replaceChildren(
    ...lines.map(l => {
      const li = document.createElement('li');
      li.textContent = l;
      return li;
    })
  );
  $('resultsActions').replaceChildren(
    ...actions.map(([label, fn], i) => {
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
const tmpV = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (app.last || now)) / 1000);
  app.last = now;
  app.time += dt;
  uniforms.uTime.value = app.time;
  const run = app.run;
  const cam = view.camera;
  if (!run) {
    cam.position.set(Math.cos(app.time * 0.05) * 60, 25, Math.sin(app.time * 0.05) * 60);
    cam.lookAt(0, 0, 0);
    view.renderer.render(view.scene, cam);
    return;
  }
  const r = run.race,
    me = run.me;
  const playing = app.screen === 'play';
  if (playing || app.screen === 'results' || run.net) {
    if (me && !me.done) Object.assign(me.input, playing ? readInput(run) : { throttle: 0, brake: 0, steer: 0, handbrake: false });
    if (me?.done) Object.assign(me.input, { throttle: 0, brake: 0.3, steer: 0, handbrake: false });
    if (playing || run.net) r.step(dt);
    run.net?.step(dt);
    // contagem regressiva
    if (r.time < 0) {
      const n = Math.ceil(-r.time);
      if (n !== run.lastCount && n <= 3) {
        run.lastCount = n;
        audio.play('bip');
        $('countdown').textContent = n;
        $('countdown').hidden = false;
      }
    }
    handleEvents(run);
  }
  // carros
  for (const c of r.cars) {
    let m = run.models.get(c.id);
    if (!m) {
      m = buildCar(c);
      view.scene.add(m.group);
      run.models.set(c.id, m);
    }
    poseCar(m, c, dt);
  }
  if (run.ghostModel) {
    const g = r.ghostAt(r.time);
    run.ghostModel.group.visible = !!g;
    if (g) poseGhost(run.ghostModel, g, run.track);
  }
  emitWheels(run, dt, cam);
  run.stage.update(cam, dt, app.time, r.cars);
  // câmera de perseguição (atrasa um pouco o giro: dá para ver o carro de lado na derrapagem)
  if (me) {
    const yawCar = yawOf(me);
    if (run.cam.yaw == null) run.cam.yaw = yawCar;
    let dy = yawCar - run.cam.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    run.cam.yaw += dy * Math.min(1, dt * (me.grounded ? 4.5 : 1.5));
    const yaw = run.cam.yaw;
    const back = [Math.sin(yaw), 0, Math.cos(yaw)];
    // pouso: tranco
    if (me.grounded && run.airT > 0.35) {
      run.cam.shake = Math.min(1.2, run.cam.shake + Math.min(0.8, run.airT * 0.5));
      audio.play('pouso');
    }
    run.airT = me.grounded ? 0 : me.airT;
    if (me.bump) {
      run.cam.shake = Math.min(1.2, run.cam.shake + me.bump * 0.6);
      if (me.bump > 0.2 && !me.carHit) audio.play('batida');
      me.bump = 0;
      me.carHit = 0;
    }
    run.cam.shake = Math.max(0, run.cam.shake - dt * 2.2);
    // trepidação do piso (cascalho e costelas da terra)
    const rough = me.grounded ? (GRIP[me.wheels[0].surf].bump || 0) * Math.min(1, me.speed / 25) * 4 : 0;
    const sk = run.cam.shake * run.cam.shake * 0.35 + rough * 0.05;
    const modes = [
      [6.2, 2.2],
      [9.5, 3.4],
      [0, 0]
    ];
    const [dist, h] = modes[run.cam.mode % 3];
    if (run.cam.mode % 3 === 2) {
      // capô
      const f = rot(me.q, [0, 0.95, -0.4]);
      tmpV.set(me.pos[0] + f[0], me.pos[1] + f[1], me.pos[2] + f[2]);
      run.cam.pos.copy(tmpV);
      const ahead = rot(me.q, [0, 0.7, -10]);
      run.cam.look.set(me.pos[0] + ahead[0], me.pos[1] + ahead[1], me.pos[2] + ahead[2]);
    } else {
      const far = dist + Math.min(1.6, me.speed * 0.04);
      tmpV.set(me.pos[0] + back[0] * far, me.pos[1] + h, me.pos[2] + back[2] * far);
      const ground = run.track.height(tmpV.x, tmpV.z) + 1.0;
      if (tmpV.y < ground) tmpV.y = ground;
      run.cam.pos.lerp(tmpV, Math.min(1, dt * 7));
      if (run.cam.pos.distanceToSquared(tmpV) > 900) run.cam.pos.copy(tmpV);
      run.cam.look.set(me.pos[0] - back[0] * 5, me.pos[1] + 0.9, me.pos[2] - back[2] * 5);
    }
    cam.position.copy(run.cam.pos);
    if (sk > 0.001) cam.position.add(tmpV.set((Math.random() - 0.5) * sk, (Math.random() - 0.5) * sk, (Math.random() - 0.5) * sk));
    cam.lookAt(run.cam.look);
    const fov = 66 + Math.min(16, me.speed * 0.28);
    if (Math.abs(cam.fov - fov) > 0.2) {
      cam.fov += (fov - cam.fov) * Math.min(1, dt * 4);
      cam.updateProjectionMatrix();
    }
    updateEngine(me, !playing);
    drawHud(run);
  }
  run.fx.update(dt, cam, view.renderer);
  run.marks.flush();
  view.follow(me ? me.pos[0] : 0, me ? me.pos[1] : 0, me ? me.pos[2] : 0, app.time);
  view.renderer.render(view.scene, cam);
}

/**
 * Poeira, lama, pedrinhas, água e capim saindo das rodas, e as marcas no chão. Quanto sai depende do piso,
 * da velocidade, da derrapagem e de quanto a roda patina (o "rabo de galo" de terra para trás).
 */
const PEBBLE = 0x8a847a,
  CLOD = 0x3a2818,
  WATER = 0xd8ecff,
  LEAF = 0x4a7a2a;
function emitWheels(run, dt, cam) {
  const fx = run.fx;
  for (const c of run.race.cars) {
    const dc = Math.hypot(c.pos[0] - cam.position.x, c.pos[2] - cam.position.z);
    const near = dc < 170;
    const fwd = rot(c.q, [0, 0, -1]);
    for (let i = 0; i < 4; i++) {
      const w = c.wheels[i];
      const key = c.id * 4 + i;
      if (!w.contact || !near) {
        run.marks.add(key, 0, 0, 0, 0);
        continue;
      }
      const p = wheelWorld(c, i);
      const sp = c.speed,
        slip = w.slip,
        spin = Math.min(20, w.wheelspin),
        surf = w.surf;
      // marca no chão (na lama o sulco é de verdade; na água não fica)
      if (surf !== 1 && surf !== 4 && dc < 130) {
        const a = Math.min(0.55, (surf === 3 ? 0.06 : 0.09) * Math.min(1, sp / 8) + slip * 0.9 + spin * 0.025 + (c.input.brake > 0 && sp > 3 ? 0.12 : 0));
        run.marks.add(key, p[0], run.track.height(p[0], p[2], c.hint) + 0.045, p[2], sp > 1 ? a : 0, 0.26, surf === 3 ? 1 : 0);
      } else run.marks.add(key, 0, 0, 0, 0);
      const rear = i >= 2 ? 1 : 0.45;
      const vx = c.vel[0],
        vy = c.vel[1],
        vz = c.vel[2];
      // "rabo de galo": a roda patinando joga o chão para trás e para cima
      const rx = -fwd[0] * (2 + spin * 0.45),
        rz = -fwd[2] * (2 + spin * 0.45);
      const out = (type, rate, color, vxo, vyo, vzo, spread) => {
        const acc = (run.emitAcc.get(key + type) || 0) + rate * dt;
        const n = Math.min(6, Math.floor(acc));
        run.emitAcc.set(key + type, acc - n);
        if (n > 0) fx.emit(type, p[0], p[1] + 0.1, p[2], vxo, vyo, vzo, color, n, spread);
      };
      const g = GRIP[surf];
      if (surf === 0 || surf === 2 || surf === 5) {
        out('dust', rear * (Math.max(0, sp - 3) * 0.55 + slip * 18 + spin * 1.2), g.dust, vx * 0.25, 0.6, vz * 0.25, 1.1);
        if (surf === 2) out('stone', rear * (spin * 2.5 + slip * 14 + sp * 0.25), PEBBLE, vx * 0.5 + rx, 1.8 + spin * 0.12, vz * 0.5 + rz, 1.4);
        else out('stone', rear * (spin * 1.5 + slip * 6), 0x8a6a48, vx * 0.5 + rx, 1.6 + spin * 0.1, vz * 0.5 + rz, 1.2);
      } else if (surf === 1) {
        out('clod', rear * (spin * 3 + sp * 0.45 + slip * 10), CLOD, vx * 0.5 + rx, 2.2 + spin * 0.18, vz * 0.5 + rz, 1.3);
        out('dust', rear * Math.max(0, sp - 8) * 0.12, g.dust, vx * 0.2, 0.4, vz * 0.2, 0.8);
      } else if (surf === 4) {
        if (sp > 2) {
          out('drop', sp * 3.2, WATER, vx * 0.6, 2.4 + sp * 0.08, vz * 0.6, 2.2);
          out('mist', sp * 0.7, 0xe8f4ff, vx * 0.3, 0.8, vz * 0.3, 1.2);
        }
      } else if (surf === 3) {
        out('leaf', rear * (slip * 16 + spin * 2), LEAF, vx * 0.4 + rx * 0.5, 1.6, vz * 0.4 + rz * 0.5, 1.2);
        out('dust', rear * (slip * 6 + Math.max(0, sp - 12) * 0.08), 0x8a8458, vx * 0.2, 0.4, vz * 0.2, 0.8);
      }
      void vy;
    }
    // entrou na água rápido: um barulho de água
    if (c.local && c.wheels[0].contact && c.wheels[0].surf === 4 && !c.inWater && c.speed > 6) audio.play('agua');
    if (c.local) c.inWater = c.wheels[0].contact && c.wheels[0].surf === 4;
  }
}

function drawHud(run) {
  const r = run.race,
    me = run.me;
  $('speed').textContent = Math.round(me.speed * 3.6);
  $('gear').textContent = me.fwdSpeed < -0.5 ? 'R' : me.gear;
  const order = r.order();
  $('position').textContent = r.cars.length > 1 ? `${order.indexOf(me) + 1}/${r.cars.length}` : '';
  $('lap').textContent = r.track.loop ? t('Volta {n}/{total}', { n: Math.min(r.laps, me.lap + 1), total: r.laps }) : t('Portão {n}/{total}', { n: me.gate, total: r.track.gates.length });
  $('time').textContent = fmt(Math.max(0, me.done ? me.finishTime : r.time));
  $('bestTime').textContent = run.best ? t('Recorde {t}', { t: fmt(run.best.time) }) : '';
  const off = me.near ? Math.abs(me.near.d) > r.track.width * 1.6 : false;
  $('warn').hidden = !(off && r.time > 0 && !me.done);
  // minimapa
  const cv = $('minimap');
  const ctx = cv.getContext('2d');
  const W = cv.width,
    H = cv.height;
  ctx.clearRect(0, 0, W, H);
  const k = (W - 16) / r.track.size;
  const px = x => W / 2 + x * k,
    pz = z => H / 2 + z * k;
  ctx.strokeStyle = 'rgba(255,240,210,.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  r.track.path.forEach(([x, z], i) => (i ? ctx.lineTo(px(x), pz(z)) : ctx.moveTo(px(x), pz(z))));
  if (r.track.loop) ctx.closePath();
  ctx.stroke();
  for (const c of r.cars) {
    ctx.fillStyle = c === me ? '#ffd23a' : '#' + new THREE.Color(c.color).getHexString();
    ctx.beginPath();
    ctx.arc(px(c.pos[0]), pz(c.pos[2]), c === me ? 4.5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // próximo portão
  const gi = r.track.gates[me.gate] ?? 0;
  const [gx, gz] = r.track.path[gi];
  ctx.strokeStyle = '#ff7a1a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px(gx), pz(gz), 5, 0, Math.PI * 2);
  ctx.stroke();
}

/* ------------------------------------------------------------------ pausa */
function togglePause(open) {
  const run = app.run;
  if (!run) return;
  if (open && app.screen === 'play') show('pause');
  else if (!open && app.screen === 'pause') {
    app.last = performance.now();
    show('play');
  }
}

export const gameCtx = () => ({ buildRun, beginPlay, endRun, leaveToMenu, show, app, profile, t, fmt, results: run => results(run), myName });

export function boot() {
  setupOptions();
  musicVolume();
  $('goChamp').onclick = () => openChamp();
  $('goTrial').onclick = () => openTrial();
  $('goQuick').onclick = () => openQuick();
  $('goMulti').onclick = () => openMulti(gameCtx());
  $('goHelp').onclick = () => show('help');
  $('goSettings').onclick = () => show('settings');
  for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => renderMenu();
  $('helpClose').onclick = () => (app.run ? togglePause(false) : renderMenu());
  $('settingsClose').onclick = () => (app.run ? show('pause') : renderMenu());
  $('resume').onclick = () => togglePause(false);
  $('pauseHelp').onclick = () => show('help');
  $('pauseSettings').onclick = () => show('settings');
  $('restart').onclick = () => app.run && !app.run.net && startRace(app.run.cfg);
  $('quit').onclick = () => leaveToMenu();
  $('pauseBtn').onclick = () => togglePause(true);
  $('muteBtn').onclick = () => {
    profile.settings.muted = !profile.settings.muted;
    save();
    $('muteBtn').textContent = profile.settings.muted ? '🔇' : '🔊';
    if (profile.settings.muted) stopEngine();
    else if (app.run) startEngine();
    musicVolume();
  };
  $('muteBtn').textContent = profile.settings.muted ? '🔇' : '🔊';
  addEventListener('keydown', e => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && app.screen === 'play') e.preventDefault();
    if (e.repeat) return;
    app.keys.add(e.code);
    const run = app.run;
    if (!run) return;
    if (e.code === 'Escape' || e.code === 'KeyP') togglePause(app.screen === 'play');
    else if (e.code === 'KeyR' && app.screen === 'play') resetMe(run);
    else if (e.code === 'KeyC' && app.screen === 'play') {
      run.cam.mode = (run.cam.mode + 1) % 3;
      profile.settings.camera = run.cam.mode;
      save();
    }
  });
  addEventListener('keyup', e => app.keys.delete(e.code));
  addEventListener('blur', () => {
    app.keys.clear();
    if (app.run && !app.run.net) togglePause(true);
  });
  // toque: pedais e volante
  for (const b of document.querySelectorAll('[data-pedal]')) {
    const k = b.dataset.pedal;
    const on = e => {
      e.preventDefault();
      app.touch[k] = true;
      b.classList.add('on');
    };
    const off = () => {
      app.touch[k] = false;
      b.classList.remove('on');
    };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('pointerleave', off);
  }
  $('touchReset').onclick = () => app.run && resetMe(app.run);
  // o primeiro toque ou tecla libera o áudio (e começa a música)
  const unlockAudio = () => {
    audio.unlock?.();
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC && !app.actx) app.actx = new AC();
      app.actx?.resume?.();
    } catch {
      /* sem áudio */
    }
    if (app.actx && app.wantMusic && music.playing() !== app.wantMusic) {
      musicVolume();
      music.play(app.wantMusic);
    }
  };
  addEventListener('pointerdown', unlockAudio);
  addEventListener('keydown', unlockAudio);
  view.setSky('tarde');
  renderMenu();
  requestAnimationFrame(frame);
  window.__rali = { app, profile, t, STAGES, view };
}
