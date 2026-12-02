/**
 * Fratura: liga o mundo, a tela e os controles e cuida do ciclo do jogo. Mire numa rocha e segure o laser:
 * a carga sobe com a potência (roda do mouse ou Q/E); deixe-a na faixa verde até a rocha quebrar. Na
 * sobrecarga o minério queima e, se demorar, a rocha estoura: some de vez e deixa uma cratera. Puxe os
 * fragmentos com o feixe trator, leve a mochila ao posto (a refinaria refina aos poucos, pela pureza),
 * faça as peças da ordem de serviço do nível na bancada, entregue e use os créditos no equipamento.
 */
import { t } from './i18n.js';
import { createLoop } from '../../shared/arcade/loop.js';
import { createAudio } from '../../shared/arcade/audio.js';
import { createStore } from '../../shared/arcade/storage.js';
import { ROCKS, ORES, LASER, TRACTOR, BASE, WORLD, RECIPES, CRATER, REFINERY } from './config.js';
import * as M from './mining.js';
import { state, loadState, saveState, resetState } from './state.js';
import { createRockField, rockCenter, raySphere } from './world/rocks.js';
import { heightAt, addCrater } from './world/terrain.js';
import { camera, canvas, render, updateSky, renderer } from './render/scene.js';
import { showCraters } from './render/ground.js';
import { buildRocks, updateRocks, focusRock, heatRock } from './render/rockView.js';
import { buildBase, animateBase } from './render/base.js';
import { showLaser, showTractor, animateTool, kickTool, setLaserHead } from './render/tool.js';
import { sparkAt, burnAt, shatter, addFragmentMesh, removeFragmentMesh, updateFragments, updateEffects, fragmentRadius } from './render/effects.js';
import { applyQuality, defaultQuality } from './render/quality.js';
import { createControls } from './game/controls.js';
import { createPlayer } from './game/player.js';
import { createHud } from './ui/hud.js';
import { createBench, orderName } from './ui/bench.js';
import { createScreens } from './ui/screens.js';
import { kgLabel, percent } from './units.js';
import { durationLabel } from '../../shared/format.js';
import { creditsLabel } from './ui/hud.js';
import { SOUNDS } from './sounds.js';
import { frameMeter, tagGpu } from '../../shared/telemetry.js';

const STEP = 1 / 60;
const HUD_EVERY = 0.1;
const SAVE_EVERY = 10;
const REGROW_EVERY = 2;
const COMPASS_EVERY = 0.5;
const SOUND_EVERY = { laser: 0.1, inWindow: 0.45, overcharge: 0.2, tractor: 0.16, full: 1.2, burn: 0.12 };
const PULL_DONE = 1.1; // m dos olhos: o fragmento entra na mochila
const FRAGMENT_AIM = 0.5; // m de folga na mira dos fragmentos
const BURST_PUSH = 5; // m/s do empurrão quando a rocha estoura perto
const ESC_ECHO_MS = 300;

/* ---------- mundo e estado ---------- */
loadState();
const field = createRockField();
field.importChanges(state.rocks);
field.regrow(Date.now());
for (const [x, z, r, depth] of state.craters) addCrater({ x, z, r, depth });
showCraters(state.craters.map(([x, z, r]) => ({ x, z, r })));
buildRocks(field);
updateRocks(field);
buildBase();
let gear = M.gearOf(state.crafted);
setLaserHead(state.crafted);
// a refinaria trabalhou com o jogo fechado
const offlineRefined = state.savedAt ? M.runRefinery(state, gear, Math.min((Date.now() - state.savedAt) / 1000, REFINERY.offlineHours * 3600)) : {};
const player = createPlayer(state.player);
const loose = []; // fragmentos soltos no mundo
for (const f of state.loose) dropFragment({ ...f, y: heightAt(f.x, f.z) + 0.3, vx: 0, vy: 0, vz: 0 });

/* ---------- controles, som, configurações e telas ---------- */
const $ = id => document.getElementById(id);
const config = createStore('fratura.config', 1, { sensitivity: 1, quality: defaultQuality() });
applyQuality(config.get().quality);
const controls = createControls({ canvas, touch: $('touch'), sensitivity: () => config.get().sensitivity }),
  { input } = controls,
  audio = createAudio(createStore('fratura.som', 1, { muted: false, volume: 0.8 }), SOUNDS),
  hud = createHud(),
  bench = createBench({ state, gear: () => gear, onCraft: craftItem, onMake: makePart, onDeliver: deliverOrder, onToggle: open => (open ? controls.releaseLock() : null) }),
  screens = createScreens({ onPlay: play, onReset: resetGame, config, audio, onQuality: applyQuality });
screens.showStats(state);
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch-on');
addEventListener('touchstart', () => document.body.classList.add('touch-on'), { once: true, passive: true });

let mode = 'start',
  aim = null, // { rock, distance, point }: a rocha na mira
  fragmentAim = null, // o fragmento na mira do feixe trator
  firing = false,
  pulling = false,
  wasLocked = false,
  leaving = false,
  lockLostAt = -Infinity,
  shake = 0,
  compass = null;
const drills = new Map(), // id da rocha → carga, fratura e sobrecarga (esfriam sozinhas)
  timers = { hud: 0, save: 0, regrow: 0, compass: 0, laser: 0, inWindow: 0, overcharge: 0, tractor: 0, full: 0, burn: 0, bench: 0 };

/* ---------- modos ---------- */
function play() {
  audio.unlock();
  screens.hide();
  mode = 'play';
  state.started = true;
  const refinedAway = M.ORE_ORDER.filter(ore => offlineRefined[ore] > 0.01).map(ore => `${kgLabel(offlineRefined[ore])} ${ORES[ore].n}`);
  if (refinedAway.length) {
    hud.toast(t('A refinaria trabalhou enquanto você estava fora'), refinedAway.join(' · '), 'good');
    for (const ore of Object.keys(offlineRefined)) delete offlineRefined[ore];
  }
  input.setCaptureKeys(true);
  if (!document.body.classList.contains('touch-on')) controls.requestLock();
}
function pause() {
  if (mode !== 'play') return;
  mode = 'pause';
  input.setCaptureKeys(false);
  input.releaseAll();
  controls.releaseLock();
  screens.showStats(state);
  screens.show('pause');
  save();
}
function resetGame() {
  leaving = true;
  resetState();
  location.reload();
}
document.addEventListener('pointerlockchange', () => {
  if (wasLocked && !controls.isLocked() && mode === 'play' && !bench.open) {
    lockLostAt = performance.now();
    pause();
  }
  wasLocked = controls.isLocked();
});
/* aba escondida: o navegador para o laço; na volta, a refinaria conta o tempo que passou */
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = Date.now();
    pause();
  } else if (hiddenAt) {
    M.runRefinery(state, gear, Math.min((Date.now() - hiddenAt) / 1000, REFINERY.offlineHours * 3600));
    hiddenAt = 0;
  }
});
addEventListener('pagehide', () => leaving || save());

$('pauseBtn').addEventListener('click', pause);
const muteBtn = $('muteBtn');
const paintMute = () => {
  muteBtn.textContent = audio.muted ? '🔇' : '🔊';
  muteBtn.setAttribute('aria-label', audio.muted ? t('Ligar o som') : t('Desligar o som'));
};
muteBtn.addEventListener('click', () => {
  audio.unlock();
  audio.toggleMute();
  paintMute();
});
paintMute();

const nearBench = () => Math.hypot(player.body.x - BASE.bench.x, player.body.z - BASE.bench.z) < BASE.benchReach;

function handleKeys(dt) {
  if (input.take('pause') && performance.now() - lockLostAt > ESC_ECHO_MS) {
    if (bench.open) bench.toggle(false);
    else if (mode === 'play') pause();
    else play();
  }
  if (input.take('confirm') && mode !== 'play' && document.activeElement?.tagName !== 'BUTTON') play();
  if (mode !== 'play') return;
  if (input.take('bench') && (bench.open || nearBench())) bench.toggle();
  // potência do laser: roda do mouse (passos) ou segurando Q/E (ou os botões na tela)
  const turns = controls.takeWheel(),
    hold = (input.isDown('powerUp') ? 1 : 0) - (input.isDown('powerDown') ? 1 : 0),
    before = state.power;
  state.power = Math.min(1, Math.max(0, state.power + turns * LASER.powerStep + hold * LASER.powerRate * dt));
  if (turns && state.power !== before) audio.play('power', { from: 400 + state.power * 600, to: 420 + state.power * 600 });
}

/* ---------- andar, mirar, atirar ---------- */
function walk(dt, now) {
  player.look(controls.takeLook());
  player.update(dt, { move: controls.move(), run: input.isDown('run'), jump: input.isDown('jump') }, field, gear);
  const eye = player.eye(),
    direction = player.aim();
  camera.position.set(eye.x, eye.y, eye.z);
  camera.rotation.set(player.body.pitch + (Math.random() - 0.5) * shake * 0.04, player.body.yaw + (Math.random() - 0.5) * shake * 0.04, 0);
  aim = field.pick(eye, direction, LASER.range);
  fragmentAim = pickFragment(eye, direction);
  const busy = bench.open || mode !== 'play';
  firing = !busy && !!aim && input.isDown('act');
  pulling = !busy && input.isDown('collect');
  if (bench.open && !nearBench()) bench.toggle(false);
  drill(dt, now);
  tractor(dt, eye);
  depositAtBase();
}

function drill(dt, now) {
  const target = aim?.rock;
  if (target && (firing || drills.has(target.id))) {
    if (!drills.has(target.id)) drills.set(target.id, M.freshDrill());
    focusRock(target, field);
    const heat = drills.get(target.id),
      result = M.stepDrill(heat, { rock: target, gear, power: state.power, firing, dt });
    if (firing) {
      if (Math.random() < 0.5) sparkAt(aim.point, heat.zone);
      sound('laser', dt, { from: 140 + state.power * 260, to: 150 + state.power * 280 });
      if (heat.zone === 'ok') sound('inWindow', dt);
      if (heat.zone === 'over') {
        sound('overcharge', dt);
        if (sound('burn', dt)) burnAt(aim.point); // o minério queimando
      }
    }
    if (result) breakRock(target, result === 'burst', now);
  } else if (!firing) focusRock(null, field);
  // as outras rochas esquentadas esfriam
  for (const [id, d] of drills) {
    if (id === target?.id) continue;
    M.stepDrill(d, { rock: field.rocks[id], gear, power: 0, firing: false, dt });
    if (d.charge < 0.005 && d.fracture <= 0) drills.delete(id);
  }
}

/**
 * A rocha quebrou: fragmentos voando, a rocha some e volta depois. Estourou: nenhum minério, a rocha some
 * de vez e o chão afunda numa cratera do tamanho dela.
 */
function breakRock(rock, burst, now) {
  const center = rockCenter(rock),
    fragments = burst ? [] : M.splitContent(M.rockContent(rock), Math.random);
  for (const f of fragments) {
    const a = Math.random() * Math.PI * 2,
      speed = 0.8 + Math.random() * 1.4;
    dropFragment({ ...f, x: center.x + Math.cos(a) * 0.4, y: center.y + 0.3, z: center.z + Math.sin(a) * 0.4, vx: Math.cos(a) * speed, vy: 2.5 + Math.random() * 2, vz: Math.sin(a) * speed });
  }
  drills.delete(rock.id);
  if (burst) {
    field.destroy(rock, now);
    const crater = { x: rock.x, z: rock.z, r: rock.size * CRATER.radius, depth: rock.size * CRATER.depth };
    addCrater(crater);
    state.craters.push([crater.x, crater.z, crater.r, crater.depth]);
    showCraters([crater]);
    for (const f of loose) f.vy = Math.max(f.vy, 0.5); // o que estava em cima pula e cai no buraco
  } else field.mine(rock, now, WORLD.respawn[0] + Math.random() * (WORLD.respawn[1] - WORLD.respawn[0]));
  focusRock(null, field);
  shatter(center, rock.kind, rock.size, burst);
  kickTool();
  if (burst) {
    state.stats.bursts++;
    audio.play('burst');
    shake = 1;
    if (Math.hypot(player.body.x - center.x, player.body.z - center.z) < 5) player.knockBack(center, BURST_PUSH);
    hud.toast(t('A rocha estourou!'), t('Sobrecarga demais: todo o minério se perdeu e a rocha não volta mais.'), 'bad');
  } else {
    state.stats.rocks++;
    audio.play('crack');
    shake = 0.35;
    hud.float(t('Fratura! {n} fragmentos', { n: fragments.length }), 'good');
  }
}

/* ---------- fragmentos e feixe trator ---------- */
function dropFragment(fragment) {
  addFragmentMesh(fragment);
  loose.push(fragment);
}
function pickFragment(eye, direction) {
  let best = null;
  for (const f of loose) {
    if ((f.x - eye.x) ** 2 + (f.z - eye.z) ** 2 > (gear.tractor + 1) ** 2) continue;
    const hit = raySphere(eye, direction, f, fragmentRadius(f.kg) + FRAGMENT_AIM);
    if (hit !== null && hit <= gear.tractor && (!best || hit < best.distance)) best = { fragment: f, distance: hit };
  }
  return best?.fragment || null;
}
const bagRoom = () => gear.bag - M.bagWeight(state.bag);

function tractor(dt, eye) {
  if (pulling && fragmentAim && !fragmentAim.pulling) {
    if (fragmentAim.kg <= bagRoom() + 1e-9) fragmentAim.pulling = true;
    else if (sound('full', dt)) hud.float(t('Mochila cheia'), 'bad');
  }
  const speed = TRACTOR.speed * (gear.tractor > TRACTOR.range ? 1.8 : 1);
  for (const f of [...loose]) {
    if (!f.pulling) continue;
    const k = Math.min(1, speed * dt * 2);
    f.x += (eye.x - f.x) * k;
    f.y += (eye.y - 0.4 - f.y) * k;
    f.z += (eye.z - f.z) * k;
    if (Math.hypot(f.x - eye.x, f.y - eye.y, f.z - eye.z) > PULL_DONE) continue;
    if (f.kg > bagRoom() + 1e-9) {
      f.pulling = false; // encheu no caminho: cai de volta
      continue;
    }
    state.bag.push({ ore: f.ore, kg: f.kg, purity: f.purity });
    state.stats.fragments++;
    state.stats.kg += f.kg;
    removeFragmentMesh(f);
    loose.splice(loose.indexOf(f), 1);
    if (fragmentAim === f) fragmentAim = null;
    audio.play('pickup');
    hud.float(`+${kgLabel(f.kg)} ${ORES[f.ore].n}`, 'good');
  }
  if (loose.some(f => f.pulling)) sound('tractor', dt);
}

/* ---------- posto: refinaria, bancada e ordens ---------- */
function depositAtBase() {
  if (!state.bag.length || Math.hypot(player.body.x - BASE.x, player.body.z - BASE.z) > BASE.deposit) return;
  const kg = M.depositBag(state);
  audio.play('deposit');
  hud.toast(t('Mochila descarregada na refinaria'), t('{kg} na fila: fica pronto em {time}', { kg: kgLabel(kg), time: durationLabel(M.refineryEta(state, gear)) }), 'good');
  if (bench.open) bench.render();
  save();
}
/** A refinaria trabalha sempre (também na pausa); avisa quando a fila acaba. */
function refine(dt) {
  const busy = state.refinery.length > 0;
  M.runRefinery(state, gear, dt);
  if (busy && !state.refinery.length) {
    hud.toast(t('Refino pronto'), t('O minério refinado está no depósito da bancada.'), 'good');
    audio.play('deposit');
  }
}
function makePart(id) {
  if (!M.makePart(state, id)) return audio.play('full');
  audio.play('craft', { duration: 0.25 });
  hud.float(`+1 ${M.partById(id).n}`, 'good');
  bench.render();
}
function deliverOrder() {
  const order = M.deliver(state);
  if (!order) return audio.play('full');
  audio.play('craft');
  hud.toast(t('Ordem entregue: +{credits}', { credits: creditsLabel(order.pay) }), t('Nível {n}: {client}', { n: state.level + 1, client: orderName(M.orderAt(state.level)) }), 'gold');
  bench.render();
  save();
}
function craftItem(id) {
  if (!M.craft(state, id)) return audio.play('full');
  gear = M.gearOf(state.crafted);
  setLaserHead(state.crafted);
  audio.play('craft');
  const recipe = M.recipeById(id);
  hud.toast(t('Fabricado: {name}', { name: recipe.n }), id === 'nucleo' ? t('O posto inteiro acendeu. Você completou o equipamento!') : recipe.d, 'gold');
  bench.render();
  save();
}

/* ---------- placar ---------- */
function sound(name, dt, changes) {
  if ((timers[name] += dt) < SOUND_EVERY[name]) return false;
  timers[name] = 0;
  audio.play(name, changes);
  return true;
}

function scanView() {
  if (!aim) return null;
  const { rock } = aim,
    def = ROCKS[rock.kind],
    lines = [];
  if (!M.reachable(gear, rock.kind)) lines.push({ text: t('Laser fraco demais para esta rocha: faça uma cabeça de laser melhor na bancada.'), tone: 'bad' });
  if (gear.scanner) {
    for (const c of rock.content) lines.push({ ore: c.ore, text: t('{kg} · pureza {purity}', { kg: kgLabel(c.kg), purity: percent(c.purity) }) });
    const [low, high] = M.windowOf(gear, rock.kind);
    lines.push({ text: t('Faixa certa {low} a {high} · potência sugerida {power}', { low: percent(low), high: percent(high), power: percent(M.idealPower(gear, rock.kind)) }) });
  } else lines.push({ text: t('Faça o Scanner de mão na bancada para ver o minério dentro.') });
  return { name: t('{rock} · {size} m', { rock: def.n, size: (rock.size * 2).toFixed(1) }), lines };
}

function gaugeView() {
  const d = aim && drills.get(aim.rock.id);
  if (!d || (!firing && d.charge < 0.01)) return null;
  return { charge: d.shown, window: M.windowOf(gear, aim.rock.kind), fracture: d.fracture, zone: d.zone };
}

/** A rocha com ouro ou lumenita mais perto (Bússola de veios). */
function updateCompass() {
  const missing = Object.entries(M.missingOres(state)).sort((a, b) => b[1] - a[1]);
  if (!gear.compass || !missing.length) return (compass = null);
  let best = null;
  for (const [ore] of missing)
    for (const rock of field.rocks) {
      if (rock.minedAt || !M.reachable(gear, rock.kind) || !rock.content.some(c => c.ore === ore)) continue;
      const d = Math.hypot(rock.x - player.body.x, rock.z - player.body.z);
      if (!best || d < best.d) best = { rock, d, ore };
    }
  if (!best) return (compass = null);
  const target = Math.atan2(-(best.rock.x - player.body.x), -(best.rock.z - player.body.z));
  compass = { target, text: `${ORES[best.ore].n} · ${Math.round(best.d)} m` };
}

function promptText() {
  if (mode !== 'play' || bench.open) return '';
  if (bagRoom() < 0.05) return t('Mochila cheia! Volte ao posto para refinar o minério');
  if (nearBench()) return t('Aperte B para abrir a bancada');
  if (fragmentAim) return t('Segure o botão direito (ou C) para puxar o fragmento');
  if (!controls.isLocked() && !document.body.classList.contains('touch-on')) return t('Clique na tela para olhar com o mouse');
  if (aim && !firing && state.stats.rocks + state.stats.bursts === 0) return t('Segure o clique (ou F) para carregar a rocha com o laser');
  if (firing && state.stats.rocks < 3) return t('Roda do mouse (ou Q e E): deixe a carga na faixa verde até a rocha quebrar');
  if (!aim && state.stats.rocks === 0) return t('Mire numa rocha: as de arenito, perto do posto, são as mais fáceis');
  if (loose.length && state.stats.fragments === 0) return t('Puxe os fragmentos com o feixe trator (botão direito ou C)');
  if (state.bag.length && state.stats.refined === 0 && !state.refinery.length && bagRoom() < gear.bag * 0.5) return t('Leve o minério até o posto: a refinaria fica ao lado do domo');
  if (M.canDeliver(state)) return t('A ordem está pronta: entregue na bancada (B)');
  return '';
}

function orderView() {
  const order = M.orderAt(state.level),
    missing = M.missingOres(state);
  for (const k of Object.keys(missing)) missing[k] = Math.round(missing[k] * 10) / 10;
  return {
    level: state.level + 1,
    client: orderName(order),
    lines: Object.entries(order.items).map(([id, need]) => ({ name: M.partById(id).n, have: state.parts[id] || 0, need })),
    missing
  };
}

function hudView() {
  const ores = {};
  for (const f of state.bag) ores[f.ore] = (ores[f.ore] || 0) + f.kg;
  for (const k of Object.keys(ores)) ores[k] = Math.round(ores[k] * 10) / 10;
  const relative = compass ? Math.atan2(Math.sin(compass.target - player.body.yaw), Math.cos(compass.target - player.body.yaw)) : 0;
  return {
    bagKg: M.bagWeight(state.bag),
    bagCap: gear.bag,
    bagOres: ores,
    order: orderView(),
    credits: state.credits,
    refinery: state.refinery.length ? { kg: M.bagWeight(state.refinery), eta: M.refineryEta(state, gear) } : null,
    power: state.power,
    gauge: gaugeView(),
    scan: scanView(),
    compass: compass ? { angle: -relative, text: compass.text } : null,
    prompt: promptText()
  };
}

/* ---------- laço ---------- */
function save() {
  saveState({
    rocks: field.exportChanges(),
    player: { x: player.body.x, z: player.body.z, yaw: player.body.yaw, pitch: player.body.pitch },
    loose: loose.map(f => ({ ore: f.ore, kg: f.kg, purity: f.purity, x: f.x, z: f.z }))
  });
}
function everySoMany(name, seconds, dt, action) {
  if ((timers[name] += dt) < seconds) return;
  timers[name] = 0;
  action();
}

function update(dt) {
  const now = Date.now();
  input.pollGamepads();
  handleKeys(dt);
  if (mode === 'play') {
    walk(dt, now);
    state.stats.playSeconds += dt;
  } else firing = pulling = false;
  shake = Math.max(0, shake - dt * 2);
  refine(dt);
  everySoMany('bench', 0.5, dt, () => bench.refresh()); // a refinaria anda: o depósito muda
  everySoMany('regrow', REGROW_EVERY, dt, () => field.regrow(now));
  everySoMany('compass', COMPASS_EVERY, dt, updateCompass);
  everySoMany('save', SAVE_EVERY, dt, save);
  everySoMany('hud', HUD_EVERY, dt, () => hud.update(hudView()));
  input.endStep();
}

let lastFrame = performance.now(),
  clock = 0;
const meter = frameMeter({ game: 'fratura' });
tagGpu(renderer.getContext());
function draw() {
  const now = performance.now(),
    frameTime = (now - lastFrame) / 1000,
    dt = Math.min(0.1, frameTime);
  lastFrame = now;
  meter(frameTime);
  clock += dt;
  updateSky();
  updateRocks(field);
  const d = aim && drills.get(aim.rock.id);
  heatRock(d ? d.charge : 0, d?.zone, clock);
  animateBase(clock, { coreOn: state.crafted.includes('nucleo') });
  showLaser(firing && aim ? aim.point : null, state.power, d?.zone === 'over');
  const pulled = loose.find(f => f.pulling && f.mesh);
  showTractor(pulled ? pulled.mesh.position : pulling && fragmentAim?.mesh ? fragmentAim.mesh.position : null);
  animateTool(dt, { firing, pulling, walking: Math.min(1, player.body.speed / 5), power: state.power, zone: d?.zone, visible: true });
  hud.aimAt(firing ? 'laser' : fragmentAim ? 'fragment' : aim ? 'rock' : '');
  updateEffects(dt);
  updateFragments(loose, dt, clock);
  render(true);
}

// primeira imagem: a câmera já nos olhos do jogador (atrás da tela de início)
walk(0, Date.now());
hud.update(hudView());
createLoop({ update, render: draw, step: STEP }).start();

/* (só em desenvolvimento: acesso ao estado para os testes no navegador; não vai para o site) */
if (import.meta.env?.DEV) window.__fratura = { state, field, player, loose, drills, gear: () => gear, RECIPES };
