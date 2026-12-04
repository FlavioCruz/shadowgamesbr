/**
 * Bordada: telas, batalha e laço. Monta o mar (ilhas de voxels), põe os navios, lê os controles (pano,
 * leme, bordadas, munição, reparo, abordagem, ordens da frota), gira a câmera em volta do seu navio, acha
 * onde a bordada vai cair (a mira na água), roda a simulação em passo fixo e desenha o HUD.
 * Modos: campanha (seis missões e o estaleiro), batalha rápida e multijogador (net/).
 */
import * as THREE from 'three';
import { generateSea, SEA_Y } from './world/sea.js';
import { createBattle } from './core/battle.js';
import { shipStatus, toWorld, angleDiff } from './core/ship.js';
import { makeRng } from '../../shared/voxel/noise.js';
import { createScene, defaultQuality } from '../../shared/voxel/render/scene.js';
import { createChunkView } from '../../shared/voxel/render/chunks.js';
import { uniforms } from '../../shared/voxel/render/materials.js';
import { createFx } from '../../shared/voxel/render/fx.js';
import { createInput } from '../../shared/voxel/input.js';
import { createAudio } from '../../shared/arcade/audio.js';
import { VOXEL } from '../../shared/voxel/materials.js';
import { createOcean } from './render/ocean.js';
import { createShipView } from './render/shipview.js';
import { createHud, escapeHtml } from './ui/hud.js';
import { SHIPS, SHOTS, UPGRADES, DIFFICULTY, shipById } from './config/ships.js';
import { MISSIONS, SEAS, missionById, seaById } from './config/missions.js';
import { SOUNDS } from './sounds.js';
import { profile, save, settingsStore } from './state.js';
import { t } from './i18n.js';
import { openMulti } from './net/battle.js';

const $ = id => document.getElementById(id);
const OVERLAYS = ['menu', 'campaign', 'brief', 'quick', 'multi', 'pause', 'results', 'loading', 'help', 'settings'];
const STEP = 1 / 60;
const KEYS = {
  KeyW: 'sailUp',
  ArrowUp: 'sailUp',
  KeyS: 'sailDown',
  ArrowDown: 'sailDown',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyQ: 'firePort',
  KeyE: 'fireStbd',
  Space: 'fire',
  Digit1: 'shot0',
  Digit2: 'shot1',
  Digit3: 'shot2',
  Digit4: 'shot3',
  KeyR: 'repair',
  KeyF: 'board',
  KeyZ: 'cmdFollow',
  KeyX: 'cmdAttack',
  KeyC: 'cmdHold',
  Tab: 'help',
  Escape: 'pause',
  KeyP: 'pause'
};
const PAD = { 0: 'fire', 1: 'board', 2: 'repair', 3: 'shotNext', 4: 'firePort', 5: 'fireStbd', 7: 'use', 6: 'alt', 9: 'pause', 12: 'sailUp', 13: 'sailDown', 14: 'cmdFollow', 15: 'cmdAttack', 8: 'help' };

const audio = createAudio(settingsStore, SOUNDS);
const view = createScene($('view'));
view.camera.far = 2000;
view.camera.updateProjectionMatrix();
const input = createInput({ canvas: $('view'), touchRoot: $('touch'), keys: KEYS, pad: PAD });
const hud = createHud();
hud.onShot = id => app.run && (app.run.shot = id);
const touchDevice = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const app = { screen: 'menu', run: null, paused: false, time: 0, shake: 0, last: 0, throttle: {} };

function show(screen) {
  app.screen = screen;
  for (const id of OVERLAYS) $(id).hidden = id !== screen;
  const playing = screen === 'play';
  $('hud').hidden = !app.run;
  $('touch').hidden = !playing || !touchDevice;
  input.enable(playing);
  document.body.classList.toggle('playing', playing);
}
function sound(name, pos = null) {
  if (pos && app.run?.me) {
    const d = Math.hypot(pos[0] - app.run.me.x, pos[2] - app.run.me.z);
    if (d > 600) return;
    if (d > 200 && name === 'canhao') name = 'longe';
  }
  audio.play(name);
}
const throttled = (k, ms) => {
  const now = performance.now();
  if (now - (app.throttle[k] || 0) < ms) return false;
  app.throttle[k] = now;
  return true;
};

/* ------------------------------------------------------------------ menus */
function renderMenu() {
  const c = profile.campaign;
  $('campaignInfo').textContent = t('{done} de {total} missões · {gold} de ouro', { done: c.done.length, total: MISSIONS.length, gold: c.gold.toLocaleString() });
  $('statsLine').textContent = t('{sunk} navios afundados · {captured} capturados · {wins} vitórias', profile.stats);
  show('menu');
}

function select(id, options, value, onChange) {
  const el = $(id);
  el.replaceChildren(
    ...options.map(([v, label]) => {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = label;
      return o;
    })
  );
  el.value = String(value);
  el.onchange = () => onChange(el.value);
}

function openCampaign() {
  const c = profile.campaign;
  $('gold').textContent = c.gold.toLocaleString();
  // missões
  $('missions').replaceChildren(
    ...MISSIONS.map((m, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mission' + (c.done.includes(m.id) ? ' done' : '');
      b.disabled = i > 0 && !c.done.includes(MISSIONS[i - 1].id);
      b.dataset.mission = m.id;
      b.innerHTML = `<small>${i + 1}</small><b>${escapeHtml(m.n)}</b><span>${escapeHtml(m.g)}</span><em>💰 ${m.reward}</em>`;
      b.onclick = () => openBrief(m);
      return b;
    })
  );
  // estaleiro: navios
  $('yard').replaceChildren(
    ...SHIPS.map(s => {
      const li = document.createElement('li');
      const own = c.owned.includes(s.id);
      li.className = 'ship' + (c.ship === s.id ? ' on' : '');
      li.innerHTML = `<b>${escapeHtml(s.n)}</b><small>${escapeHtml(s.d)}</small><span class="specs">${escapeHtml(t('{g} canhões · {c} homens · {v} nós', { g: s.guns * 2, c: s.crew, v: Math.round(s.speed * 1.94) }))}</span>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn sm' + (own ? ' alt' : '');
      if (own) {
        btn.textContent = c.ship === s.id ? t('No comando') : t('Comandar');
        btn.disabled = c.ship === s.id;
        btn.onclick = () => {
          c.ship = s.id;
          save();
          openCampaign();
        };
      } else {
        btn.textContent = `💰 ${s.gold}`;
        btn.disabled = c.gold < s.gold;
        btn.onclick = () => {
          c.gold -= s.gold;
          c.owned.push(s.id);
          c.ship = s.id;
          save();
          sound('ouro');
          openCampaign();
        };
      }
      li.append(btn);
      return li;
    })
  );
  // estaleiro: melhorias
  $('upgrades').replaceChildren(
    ...UPGRADES.map(u => {
      const lv = c.upgrades[u.id] || 0;
      const li = document.createElement('li');
      li.className = 'up';
      li.innerHTML = `<div><b>${escapeHtml(u.n)}</b> <small class="lv">${'●'.repeat(lv)}${'○'.repeat(u.cost.length - lv)}</small><p>${escapeHtml(u.d)}</p></div>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn sm';
      if (lv >= u.cost.length) {
        btn.textContent = t('Máximo');
        btn.disabled = true;
      } else {
        btn.textContent = `💰 ${u.cost[lv]}`;
        btn.disabled = c.gold < u.cost[lv];
        btn.onclick = () => {
          c.gold -= u.cost[lv];
          c.upgrades[u.id] = lv + 1;
          save();
          sound('ouro');
          openCampaign();
        };
      }
      li.append(btn);
      return li;
    })
  );
  select('campaignDiff', DIFFICULTY.map(d => [d.id, d.n]), c.difficulty, v => {
    c.difficulty = v;
    save();
  });
  show('campaign');
}
function openBrief(m) {
  $('briefTitle').textContent = m.n;
  $('briefText').textContent = m.d;
  $('briefGoal').textContent = m.g;
  $('briefShip').textContent = t('Você comanda: {ship}', { ship: shipById(profile.campaign.ship).n });
  $('briefGo').onclick = () => startMission(m);
  show('brief');
}
function openQuick() {
  const q = profile.quick;
  select('quickSea', SEAS.map(s => [s.id, s.n]), q.sea, v => ((q.sea = v), save()));
  select('quickShip', SHIPS.map(s => [s.id, s.n]), q.ship, v => ((q.ship = v), save()));
  select('quickAllies', [0, 1, 2, 3].map(n => [n, String(n)]), q.allies, v => ((q.allies = +v), save()));
  select('quickEnemies', [1, 2, 3, 4, 5, 6].map(n => [n, String(n)]), q.enemies, v => ((q.enemies = +v), save()));
  select('quickDiff', DIFFICULTY.map(d => [d.id, d.n]), q.difficulty, v => ((q.difficulty = v), save()));
  show('quick');
}
function setupOptions() {
  const s = profile.settings;
  $('optVolume').value = Math.round(s.volume * 100);
  $('optQuality').value = s.quality || defaultQuality();
  $('optSens').value = Math.round(s.sens * 100);
  $('optInvert').checked = !!s.invert;
  $('optShake').checked = !!s.shake;
  $('optName').value = profile.name;
  const apply = () => {
    s.volume = $('optVolume').value / 100;
    s.quality = $('optQuality').value;
    s.sens = $('optSens').value / 100;
    s.invert = $('optInvert').checked;
    s.shake = $('optShake').checked;
    profile.name = $('optName').value.trim().slice(0, 16);
    input.state.sens = s.sens;
    input.state.invert = s.invert;
    view.setQuality(s.quality);
    save();
  };
  for (const id of ['optVolume', 'optQuality', 'optSens', 'optInvert', 'optShake', 'optName']) $(id).onchange = apply;
  input.state.sens = s.sens;
  input.state.invert = s.invert;
  view.setQuality(s.quality || defaultQuality());
}

/* ------------------------------------------------------------------ batalha */
/**
 * Monta a batalha. spec: { sea, sky, amp, wind, difficulty }. opts.authority = false no multijogador
 * para quem não é o anfitrião.
 */
export async function buildRun(kind, spec, opts = {}) {
  endRun();
  show('loading');
  $('loadText').textContent = t('Gerando o mar…');
  $('loadBar').style.width = '5%';
  await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
  const sea = generateSea(spec.sea);
  $('loadBar').style.width = '35%';
  view.setSky(spec.sky || 'dia');
  const fx = createFx(view.scene, sea.world, () => view.camera);
  const battle = createBattle({ sea, rng: makeRng((spec.sea.seed * 13 + Date.now()) >>> 0), difficulty: spec.difficulty, amp: spec.amp ?? 1, windDir: spec.wind?.[0], windStr: spec.wind?.[1], authority: opts.authority !== false, hooks: { shard: (x, y, z, m, cause) => fx.shard(x, y, z, m, cause) } });
  const run = {
    kind,
    spec,
    battle,
    fx,
    views: new Map(),
    ocean: createOcean(view.scene),
    chunks: createChunkView(sea.world, view.scene),
    cam: { yaw: 0, pitch: -0.22, dist: 1, zoom: 0 },
    shot: 'bala',
    acc: 0,
    live: true,
    stats: { sunk: 0, captured: 0, shots: 0 },
    flashT: 0,
    ...opts
  };
  run.ocean.amp = spec.amp ?? 1;
  run.flash = new THREE.PointLight(0xd8e8ff, 0, 600, 1);
  view.scene.add(run.flash);
  app.run = run;
  return run;
}
export function waitChunks(run) {
  return new Promise(resolve => {
    $('loadText').textContent = t('Montando as ilhas…');
    const me = run.me || run.battle.ships[0];
    const pos = new THREE.Vector3(me ? me.x : run.battle.center, SEA_Y, me ? me.z : run.battle.center);
    let n = 0;
    const tick = () => {
      if (app.run !== run) return resolve(false);
      run.chunks.update(pos, Math.min(view.state.view, 160), 0.05, 12);
      for (const s of run.battle.ships) viewOf(run, s).update(0.016, view.camera.position, run.fx, 0);
      const p = run.chunks.progress();
      $('loadBar').style.width = `${35 + p * 65}%`;
      if ((p >= 0.97 && n > 6) || n > 400) resolve(true);
      else setTimeout(tick, 30);
      n++;
    };
    tick();
  });
}
function viewOf(run, s) {
  let v = run.views.get(s.id);
  if (!v) {
    v = createShipView(view.scene, s);
    run.views.set(s.id, v);
  }
  return v;
}
const at = (b, f) => [f[0] * b.info.size, f[1] * b.info.size];

async function startMission(m) {
  const c = profile.campaign;
  const run = await buildRun('campanha', { ...m, difficulty: c.difficulty });
  run.mission = m;
  const b = run.battle;
  const [px, pz] = at(b, m.player.at);
  const me = b.addShip(c.ship, { team: 0, x: px, z: pz, yaw: m.player.yaw, name: profile.name || t('Seu navio'), player: 0, upgrades: c.upgrades });
  run.me = me;
  m.allies.forEach((a, i) => b.addShip(a.cls, { team: 0, x: px + Math.sin(m.player.yaw) * 30 * (i + 1), z: pz + Math.cos(m.player.yaw) * 30 * (i + 1), yaw: m.player.yaw, ai: { follow: me.id, order: 'follow', slot: i + 1 }, name: allyName(i), upgrades: c.upgrades }));
  if (m.escort) {
    const [ex, ez] = at(b, m.escort.at);
    run.escort = b.addShip(m.escort.cls, { team: 0, x: ex, z: ez, yaw: m.player.yaw, ai: { goto: at(b, m.escort.to), noFire: true }, name: m.escort.name, sail: 1 });
    run.port = at(b, m.escort.to);
  }
  run.late = [];
  for (const e of m.enemies) {
    if (e.late) {
      run.late.push(e);
      continue;
    }
    spawnEnemy(run, e);
  }
  run.time = 0;
  if (!(await waitChunks(run))) return;
  beginPlay(run);
  hud.banner(m.n, m.g);
}
function spawnEnemy(run, e) {
  const b = run.battle;
  const [x, z] = at(b, e.at);
  const s = b.addShip(e.cls, { team: 1, x, z, yaw: Math.atan2(-(b.center - x), -(b.center - z)), ai: { maxSail: e.slow }, pirate: e.pirate, name: e.name || pirateName(b.ships.length) });
  if (e.target) run.target = s;
  if (e.boss) run.boss = s;
  return s;
}
const PIRATES = ['Garra', 'Corvo', 'Maré Alta', 'Tubarão', 'Fúria', 'Sombra', 'Arpão', 'Lâmina', 'Caveira', 'Tormenta'];
const ALLIES = ['Gaivota', 'Estrela', 'Aurora', 'Coragem'];
const pirateName = i => PIRATES[i % PIRATES.length];
const allyName = i => ALLIES[i % ALLIES.length];

async function startQuick() {
  const q = profile.quick;
  const s = seaById(q.sea);
  const run = await buildRun('rapida', { ...s, difficulty: q.difficulty, wind: [Math.random() * Math.PI * 2, 0.85] });
  const b = run.battle;
  const c = b.center;
  const me = b.addShip(q.ship, { team: 0, x: c - 130, z: c, yaw: -Math.PI / 2, name: profile.name || t('Seu navio'), player: 0 });
  run.me = me;
  const classes = ['chalupa', 'bergantim', 'fragata', 'galeao'];
  for (let i = 0; i < q.allies; i++) b.addShip(classes[Math.min(3, (i + 1) % 3)], { team: 0, x: c - 160, z: c + (i % 2 ? 1 : -1) * 35 * (1 + Math.floor(i / 2)), yaw: -Math.PI / 2, ai: { follow: me.id, order: 'follow', slot: i + 1 }, name: allyName(i) });
  for (let i = 0; i < q.enemies; i++) {
    const cls = classes[Math.floor(Math.random() * (i === 0 ? 4 : 3))];
    b.addShip(cls, { team: 1, x: c + 130 + (i % 2) * 30, z: c + (i - (q.enemies - 1) / 2) * 38, yaw: Math.PI / 2, ai: {}, pirate: true, name: pirateName(i) });
  }
  if (!(await waitChunks(run))) return;
  beginPlay(run);
  hud.banner(t('Batalha rápida'), t('Afunde ou renda a frota inimiga'));
}

export function beginPlay(run) {
  app.paused = false;
  app.last = performance.now();
  run.cam.yaw = run.me.yaw + 0.6;
  show('play');
  if (!profile.seenHelp) {
    profile.seenHelp = true;
    save();
    setTimeout(() => hud.toast(t('<b>Tab</b> mostra os controles a qualquer hora'), 'info'), 1200);
  }
}
export function endRun() {
  const run = app.run;
  if (!run) return;
  run.live = false;
  for (const v of run.views.values()) v.dispose();
  run.chunks.dispose();
  run.ocean.dispose();
  run.fx.dispose();
  view.scene.remove(run.flash);
  app.run = null;
}
export function leaveToMenu() {
  if (app.run?.net) app.run.net.leave();
  endRun();
  renderMenu();
}

/* ------------------------------------------------------------------ objetivo */
function objective(run) {
  const b = run.battle;
  const foes = b.ships.filter(s => s.team === 1 && s.alive && !s.sinking && !s.struck);
  const m = run.mission;
  if (!m) return run.net ? t('Afunde ou renda a frota inimiga') : t('Inimigos: {n}', { n: foes.length });
  if (m.goal === 'escort' && run.escort) return `${escapeHtml(m.g)} · ${t('{n} m', { n: Math.round(Math.hypot(run.escort.x - run.port[0], run.escort.z - run.port[1])) })}`;
  if (m.goal === 'fort') return `${escapeHtml(m.g)} · ${t('{n} canhões', { n: b.fortGunsLeft() })}`;
  return `${escapeHtml(m.g)} · ${t('Inimigos: {n}', { n: foes.length + run.late.length })}`;
}
function checkGoal(run) {
  const b = run.battle,
    m = run.mission;
  const me = run.me;
  if (!me.alive || me.sinking || me.struck) return lose(run, me.struck ? t('A sua tripulação se rendeu.') : t('O seu navio foi a pique.'));
  const foes = b.ships.filter(s => s.team === 1 && s.alive && !s.sinking && !s.struck);
  if (!m) {
    if (!foes.length) win(run);
    return;
  }
  if (m.goal === 'escort') {
    if (!run.escort.alive || run.escort.sinking || run.escort.team !== 0) return lose(run, t('O Salineiro afundou.'));
    if (Math.hypot(run.escort.x - run.port[0], run.escort.z - run.port[1]) < 30) return win(run);
  } else if (m.goal === 'fort') {
    if (b.fortGunsLeft() === 0) return win(run);
  } else if (m.goal === 'capture') {
    if (!run.target.alive || run.target.sinking) return lose(run, t('O Santa Prata afundou com o ouro.'));
    if (run.target.team === 0) return win(run);
  } else if (m.goal === 'boss') {
    if (!run.boss.alive || run.boss.sinking || run.boss.team === 0 || run.boss.struck) return win(run);
  } else if (!foes.length && !run.late.length) return win(run);
}
function win(run) {
  if (run.over) return;
  run.over = 'won';
  const m = run.mission;
  profile.stats.wins++;
  let gold = 0;
  const lines = [t('Navios afundados: {n}', { n: run.stats.sunk }), t('Navios capturados: {n}', { n: run.stats.captured })];
  if (m) {
    const c = profile.campaign;
    const first = !c.done.includes(m.id);
    gold = first ? m.reward : Math.round(m.reward * 0.35);
    c.gold += gold;
    if (first) c.done.push(m.id);
    if (m.prize && !c.owned.includes(m.prize)) {
      c.owned.push(m.prize);
      lines.push(t('O {ship} agora é seu!', { ship: shipById(m.prize).n }));
    }
    lines.push(t('Ouro: +{n}', { n: gold }));
  }
  save();
  sound('vitoria');
  setTimeout(() => {
    if (app.run !== run) return;
    const next = m && MISSIONS[MISSIONS.indexOf(m) + 1];
    const actions = [];
    if (m) actions.push([t('Estaleiro e missões'), () => (endRun(), openCampaign())]);
    if (next) actions.push([t('Próxima missão'), () => (endRun(), openBrief(next))]);
    if (!m && !run.net) actions.push([t('Jogar de novo'), () => startQuick()]);
    actions.push([t('Menu'), () => leaveToMenu()]);
    showResults(m && !next ? t('A Maré Negra acabou!') : t('Vitória!'), m ? m.n : t('Batalha rápida'), lines, actions);
  }, 2600);
}
function lose(run, why) {
  if (run.over) return;
  run.over = 'lost';
  save();
  sound('derrota');
  setTimeout(() => {
    if (app.run !== run) return;
    const actions = [];
    if (run.mission) actions.push([t('Tentar de novo'), () => startMission(run.mission)]);
    else if (!run.net) actions.push([t('Jogar de novo'), () => startQuick()]);
    actions.push([t('Menu'), () => leaveToMenu()]);
    showResults(t('Derrota'), why, [t('Navios afundados: {n}', { n: run.stats.sunk })], actions);
  }, 3000);
}
export function showResults(title, sub, lines, actions) {
  $('resultsTitle').textContent = title;
  $('resultsSub').textContent = sub;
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

/* ------------------------------------------------------------------ eventos */
export function handleEvents(run, list) {
  const b = run.battle,
    me = run.me;
  for (const e of list) {
    const pos = e.x != null ? [e.x, e.y ?? SEA_Y, e.z] : null;
    const ship = e.id != null ? b.ships.find(s => s.id === e.id) : null;
    switch (e.t) {
      case 'shot': {
        run.fx.burst('smoke', pos, 6, 0xd8d8d8, 1.4);
        run.fx.burst('fire', pos, 3, 0xffb050, 0.6);
        if (throttled('canhao' + e.owner, 120)) sound('canhao', pos);
        if (e.owner === me?.id) run.stats.shots++;
        if (!b.authority && e.p) b.projectiles.push({ ...e.p, spell: e.p.fire ? { fire: true } : null, delay: 0, life: 6 });
        break;
      }
      case 'gone':
        if (!b.authority) b.projectiles = b.projectiles.filter(p => p.id !== e.id);
        run.fx.projectileGone({ id: e.id });
        break;
      case 'hit':
        run.fx.burst('dust', pos, 10, 0x6a4a2a, 1.4);
        run.fx.burst('spark', pos, 8, 0xffd080);
        if (throttled('hit', 60)) sound('madeira', pos);
        if (e.id === me?.id) shake(0.35, pos);
        if (e.below && e.owner === me?.id && throttled('below', 4000)) hud.toast(t('Rombo abaixo da linha d’água!'), 'good');
        if (e.id === me?.id && e.below && throttled('belowMe', 5000)) hud.toast(t('Estamos fazendo água! <b>R</b> conserta'), 'bad');
        break;
      case 'shard': {
        const s = ship || b.ships.find(x => x.id === e.id);
        if (!s) break;
        const w = toWorld(s, e.v[0] + 0.5, e.v[1] + 0.5, e.v[2] + 0.5);
        run.fx.shard(w[0] / VOXEL - 0.5, w[1] / VOXEL - 0.5, w[2] / VOXEL - 0.5, e.m, 'blast');
        break;
      }
      case 'impact':
        run.fx.burst('dust', pos, 12, 0x9a8a70, 1.6);
        sound('impacto', pos);
        break;
      case 'splash':
        run.fx.burst('splash', pos, 22, 0xeaf6ff, 1.3);
        run.fx.burst('smoke', pos, 3, 0xf0f8ff, 0.8);
        if (throttled('splash', 90)) sound('agua', pos);
        break;
      case 'magazine':
        run.fx.explode(pos, 6, 0xff8a30, true);
        run.fx.burst('smoke', pos, 60, 0x222222, 5);
        sound('paiol', pos);
        shake(1.2, pos);
        hud.toast(e.id === me?.id ? t('O nosso paiol explodiu!') : t('O paiol do {ship} explodiu!', { ship: escapeHtml(ship?.name || '') }), e.id === me?.id ? 'bad' : 'good');
        break;
      case 'mast':
        if (ship) viewOf(run, ship).dropMast(e.fell, e.mast);
        sound('mastro', ship ? [ship.x, SEA_Y, ship.z] : null);
        if (ship && ship !== me && ship.team !== me?.team && throttled('mast', 2000)) hud.toast(t('Mastro derrubado no {ship}!', { ship: escapeHtml(ship.name) }), 'good');
        if (ship === me) hud.toast(t('Perdemos um mastro!'), 'bad');
        break;
      case 'sinking':
        if (ship) {
          sound('afundando', [ship.x, SEA_Y, ship.z]);
          hud.toast(ship === me ? t('Estamos afundando!') : t('O {ship} está afundando', { ship: escapeHtml(ship.name) }), ship.team === me?.team ? 'bad' : 'good');
          if (ship.team !== me?.team) {
            run.stats.sunk++;
            profile.stats.sunk++;
          }
        }
        break;
      case 'sunk':
        if (run.views.has(e.id)) {
          run.views.get(e.id).dispose();
          run.views.delete(e.id);
        }
        break;
      case 'struck':
        if (ship) hud.toast(t('O {ship} arriou a bandeira: aborde para tomá-lo (F)', { ship: escapeHtml(ship.name) }), ship.team === me?.team ? 'bad' : 'good');
        break;
      case 'boarding':
        sound('abordagem');
        if (e.a === me?.id) hud.toast(t('Abordagem! Segurem firme…'), 'info');
        if (e.d === me?.id) hud.toast(t('Estão nos abordando!'), 'bad');
        break;
      case 'captured':
        sound('sino');
        hud.toast(e.team === me?.team ? t('Navio capturado! Agora navega com a gente.') : t('Perdemos um navio para a abordagem!'), e.team === me?.team ? 'good' : 'bad');
        if (e.team === me?.team) {
          run.stats.captured++;
          profile.stats.captured++;
        }
        break;
      case 'repelled':
        hud.toast(e.a === me?.id ? t('A abordagem foi repelida!') : t('Repelimos a abordagem!'), e.a === me?.id ? 'bad' : 'good');
        break;
      case 'ram':
        sound('madeira', pos);
        shake(0.6, pos);
        break;
      case 'aground':
        if (e.id === me?.id && throttled('aground', 2000)) {
          hud.toast(t('Encalhamos! Cuidado com as pedras.'), 'bad');
          shake(0.6);
        }
        break;
      case 'fortFire':
        run.fx.burst('smoke', pos, 8, 0xd0d0d0, 1.6);
        sound('canhao', pos);
        break;
      case 'fortGun':
        run.fx.burst('dust', pos, 20, 0x8a8a8a, 2);
        hud.toast(t('Um canhão do forte calou!'), 'good');
        break;
    }
  }
  list.length = 0;
}
function shake(k, p) {
  if (!profile.settings.shake || !app.run?.me) return;
  const me = app.run.me;
  const d = p ? Math.hypot(p[0] - me.x, p[2] - me.z) : 0;
  app.shake = Math.max(app.shake, k * Math.max(0, 1 - d / 120));
}

/* ------------------------------------------------------------------ laço */
const fwd = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - (app.last || now)) / 1000);
  app.last = now;
  app.time += dt;
  uniforms.uTime.value = app.time;
  const run = app.run;
  if (run && run.live && run.me) playFrame(run, dt);
  else {
    // fundo do menu: o mar girando devagar
    view.camera.position.set(Math.cos(app.time * 0.05) * 60, 14, Math.sin(app.time * 0.05) * 60);
    view.camera.lookAt(0, 4, 0);
    view.renderer.render(view.scene, view.camera);
  }
}

/** O lado que a câmera está olhando (-1 bombordo, 1 boreste) e onde a bordada cai. */
function aimAt(run) {
  const me = run.me,
    cam = view.camera;
  cam.getWorldDirection(fwd);
  const o = cam.position;
  let point = null;
  if (fwd.y < -0.002) {
    const k = (SEA_Y - o.y) / fwd.y;
    point = [o.x + fwd.x * k, SEA_Y, o.z + fwd.z * k];
  } else point = [o.x + fwd.x * 400, SEA_Y, o.z + fwd.z * 400];
  let dx = point[0] - me.x,
    dz = point[2] - me.z;
  let dist = Math.hypot(dx, dz);
  const max = 160 * me.shotSpeed;
  if (dist > max) {
    point[0] = me.x + (dx / dist) * max;
    point[2] = me.z + (dz / dist) * max;
    dist = max;
  }
  const nx = Math.cos(me.yaw),
    nz = -Math.sin(me.yaw);
  const side = dx * nx + dz * nz >= 0 ? 1 : -1;
  const cos = ((dx * nx + dz * nz) * side) / Math.max(1, dist);
  return { point, side, dist, inArc: cos > Math.cos(0.55) };
}

function playFrame(run, dt) {
  const me = run.me,
    b = run.battle;
  const playing = app.screen === 'play' && !app.paused;
  const frozen = !playing && !run.net;
  const inp = input.sample(dt);
  const c = run.cam;
  let fireSide = 0;
  if (playing) {
    c.yaw += inp.dYaw;
    c.pitch = Math.max(-0.9, Math.min(0.25, c.pitch + inp.dPitch));
    const ctl = { rudder: inp.mx, sail: me.sail };
    if (inp.pressed.has('sailUp')) ctl.sail = Math.min(1, me.sail + 0.5);
    if (inp.pressed.has('sailDown')) ctl.sail = Math.max(0, me.sail - 0.5);
    if (ctl.sail !== me.sail) sound('vela');
    for (let i = 0; i < 4; i++) if (inp.pressed.has('shot' + i)) (run.shot = SHOTS[i].id), sound('clique');
    if (inp.pressed.has('shotNext')) run.shot = SHOTS[(SHOTS.findIndex(s => s.id === run.shot) + 1) % SHOTS.length].id;
    if (inp.pressed.has('repair')) {
      ctl.repair = !me.repairing;
      hud.toast(ctl.repair ? t('Tripulação no conserto: menos gente nas bombas') : t('Conserto parado'), 'info');
    }
    const aim = aimAt(run);
    run.aim = aim;
    if (inp.pressed.has('use') || inp.pressed.has('fire')) fireSide = aim.side;
    if (inp.pressed.has('firePort')) fireSide = -1;
    if (inp.pressed.has('fireStbd')) fireSide = 1;
    if (fireSide) {
      if (me.reload[String(fireSide)] > 0) {
        if (throttled('loading', 900)) hud.toast(t('Os canhões de {side} ainda estão carregando', { side: fireSide < 0 ? t('bombordo') : t('boreste') }), 'info');
        fireSide = 0;
      }
    }
    ctl.fire = fireSide ? { side: fireSide, aim: aim.point, shot: run.shot } : null;
    if (inp.pressed.has('board')) ctl.board = true;
    for (const [k, order] of [
      ['cmdFollow', 'follow'],
      ['cmdAttack', 'auto'],
      ['cmdHold', 'hold']
    ])
      if (inp.pressed.has(k)) ctl.order = order;
    if (inp.pressed.has('help')) {
      app.paused = !run.net;
      show('help');
    }
    if (inp.pressed.has('pause') && performance.now() - (app.lockLostAt || 0) > 500) togglePause(true);
    if (run.net && !run.net.host) run.net.control(ctl);
    else applyControl(run, me, ctl);
  }
  // simulação
  if (!frozen) {
    run.acc += dt;
    let n = 0;
    while (run.acc >= STEP && n++ < 5) {
      run.acc -= STEP;
      b.step(STEP);
      run.net?.step(STEP);
      run.time = (run.time || 0) + STEP;
    }
    if (n >= 5) run.acc = 0;
    // reforços que chegam depois
    if (run.late?.length) for (const e of run.late.filter(x => run.time > x.late)) (spawnEnemy(run, e), run.late.splice(run.late.indexOf(e), 1), hud.toast(t('Mais um navio da Irmandade no horizonte!'), 'bad'));
    handleEvents(run, b.events);
    if (b.authority && !run.over && (run.goalT = (run.goalT || 0) - dt) <= 0) {
      run.goalT = 0.5;
      if (!run.net) checkGoal(run);
      else run.net.checkEnd?.();
    }
  }
  // câmera em volta do navio
  const L = me.info.L * VOXEL;
  const dist = L * 0.85 + 12;
  const tx = me.x,
    ty = SEA_Y + 3 + L * 0.06,
    tz = me.z;
  const cp = Math.cos(c.pitch);
  const cam = view.camera;
  cam.position.set(tx + Math.sin(c.yaw) * cp * dist, ty - Math.sin(c.pitch) * dist + 2, tz + Math.cos(c.yaw) * cp * dist);
  if (cam.position.y < SEA_Y + 1.5) cam.position.y = SEA_Y + 1.5;
  cam.lookAt(tx, ty, tz);
  cam.rotateX(0.12);
  if (app.shake > 0) {
    cam.position.x += (Math.random() - 0.5) * app.shake * 0.6;
    cam.position.y += (Math.random() - 0.5) * app.shake * 0.6;
    app.shake = Math.max(0, app.shake - dt * 2);
  }
  // tempestade: relâmpagos
  if (run.spec.sky === 'tempestade') {
    run.flashT -= dt;
    if (run.flashT <= 0) {
      run.flashT = 6 + Math.random() * 10;
      run.flash.position.set(me.x + (Math.random() - 0.5) * 300, 200, me.z + (Math.random() - 0.5) * 300);
      run.flash.intensity = 3;
      setTimeout(() => sound('trovao'), 400 + Math.random() * 1200);
    }
    run.flash.intensity *= 0.85;
    if (Math.random() < 0.6) run.fx.burst('splash', [cam.position.x + (Math.random() - 0.5) * 30, cam.position.y + 10, cam.position.z + (Math.random() - 0.5) * 30], 2, 0xb8c8d8, 0.2);
  }
  // desenho
  for (const s of b.ships) viewOf(run, s).update(dt, cam.position, run.fx, app.time);
  run.ocean.follow(cam.position.x, cam.position.z);
  run.fx.update(dt, { ws: { fire: b.isle ? { burning: new Map(), clusters: () => [] } : null, debris: { bodies: [] } }, projectiles: b.projectiles.filter(p => !(p.delay > 0)), effects: [] });
  run.chunks.update(cam.position, view.state.view, dt);
  view.follow(me.x, SEA_Y, me.z, app.time);
  view.renderer.render(view.scene, cam);
  const board = b.boardings.find(x => x.a === me || x.d === me);
  hud.update(b, me, { side: run.aim?.side, shot: run.shot, objective: objective(run), boarding: board });
  hud.draw(cam, b, me, playing ? run.aim : null);
}

/** Aplica os comandos de um navio (o do jogador, ou de quem está do outro lado da rede). */
export function applyControl(run, s, ctl) {
  const b = run.battle;
  if (!s.alive || s.sinking || s.struck) return;
  s.rudder += (Math.max(-1, Math.min(1, -ctl.rudder || 0)) - s.rudder) * 0.2;
  if (ctl.sail != null) s.sail = ctl.sail;
  if (ctl.repair != null) s.repairing = ctl.repair;
  if (ctl.fire) b.fire(s, ctl.fire.side, ctl.fire.aim, ctl.fire.shot);
  if (ctl.board) {
    const r = b.board(s);
    if (s === run.me && r !== 'ok') hud.toast({ longe: t('Ninguém para abordar aqui perto'), rapido: t('Rápido demais para abordar: diminua o pano'), ja: t('Já estamos abordando') }[r] || '', 'info');
  }
  if (ctl.order) {
    for (const o of b.ships) if (o.ai?.follow === s.id) o.ai.order = ctl.order;
    if (s === run.me) hud.toast({ follow: t('Frota: em fila atrás de nós'), auto: t('Frota: atacar à vontade'), hold: t('Frota: segurar a posição') }[ctl.order], 'info');
  }
}

/* ------------------------------------------------------------------ pausa */
function togglePause(force) {
  const run = app.run;
  if (!run) return;
  const open = force ?? app.screen === 'play';
  if (open) {
    app.paused = !run.net;
    show('pause');
  } else {
    app.paused = false;
    app.last = performance.now();
    show('play');
  }
}

export const gameCtx = () => ({ buildRun, waitChunks, beginPlay, endRun, handleEvents, applyControl, showResults, leaveToMenu, app, hud, show, sound, profile, t, viewOf: s => viewOf(app.run, s) });

export function boot() {
  setupOptions();
  $('goCampaign').onclick = () => openCampaign();
  $('goQuick').onclick = () => openQuick();
  $('goMulti').onclick = () => openMulti(gameCtx());
  $('goHelp').onclick = () => show('help');
  $('goSettings').onclick = () => show('settings');
  $('quickGo').onclick = () => startQuick();
  for (const el of document.querySelectorAll('[data-back]')) el.onclick = () => (el.dataset.back === 'campaign' ? openCampaign() : renderMenu());
  $('helpClose').onclick = () => (app.run ? togglePause(false) : renderMenu());
  $('settingsClose').onclick = () => (app.run ? togglePause(true) : renderMenu());
  $('resume').onclick = () => togglePause(false);
  $('pauseHelp').onclick = () => show('help');
  $('pauseSettings').onclick = () => show('settings');
  $('quit').onclick = () => leaveToMenu();
  $('pauseBtn').onclick = () => togglePause(true);
  $('muteBtn').onclick = () => {
    profile.settings.muted = !profile.settings.muted;
    save();
    $('muteBtn').textContent = profile.settings.muted ? '🔇' : '🔊';
  };
  $('muteBtn').textContent = profile.settings.muted ? '🔇' : '🔊';
  for (const el of document.querySelectorAll('[data-touch-act]'))
    el.addEventListener('pointerdown', e => {
      e.stopPropagation();
      const run = app.run;
      if (!run?.me) return;
      const act = el.dataset.touchAct;
      const me = run.me;
      const ctl = { rudder: 0 };
      if (act === 'sailUp') ctl.sail = Math.min(1, me.sail + 0.5);
      else if (act === 'sailDown') ctl.sail = Math.max(0, me.sail - 0.5);
      else if (act === 'port' || act === 'stbd') {
        const side = act === 'port' ? -1 : 1;
        const aim = aimAt(run);
        ctl.fire = { side, aim: aim.side === side ? aim.point : toWorld(me, me.info.cx + side * 40, me.draft, me.info.z0 + me.info.L / 2), shot: run.shot };
      } else if (act === 'repair') ctl.repair = !me.repairing;
      else if (act === 'board') ctl.board = true;
      else if (act === 'pause') return togglePause(true);
      if (run.net && !run.net.host) run.net.control(ctl);
      else applyControl(run, me, ctl);
    });
  addEventListener('pointerdown', () => audio.unlock?.(), { once: true });
  addEventListener('keydown', () => audio.unlock?.(), { once: true });
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && app.screen === 'play' && app.run && !touchDevice) {
      app.lockLostAt = performance.now();
      togglePause(true);
    }
  });
  addEventListener('blur', () => app.screen === 'play' && app.run && !app.run.net && togglePause(true));
  // o mar do fundo do menu
  view.setSky('tarde');
  app.menuOcean = createOcean(view.scene);
  renderMenu();
  requestAnimationFrame(frame);
  window.__bordada = { app, profile, t, SEA_Y, angleDiff, shipStatus };
}
