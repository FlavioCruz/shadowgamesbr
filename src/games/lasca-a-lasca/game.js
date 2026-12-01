/**
 * Lasca a Lasca: liga o mundo, a tela e os controles e cuida do ciclo do jogo. A pé, arranca lascas da
 * árvore na mira até a carga encher; de veículo, arranca a árvore inteira; nos dois casos a madeira vai
 * para o funil da fábrica, que a transforma em palitos (e dinheiro).
 */
import { createLoop } from '../../shared/arcade/loop.js';
import { createAudio } from '../../shared/arcade/audio.js';
import { createStore } from '../../shared/arcade/storage.js';
import { TOOLS, BAGS, SPECIES, FACTORY_SPOT, PALITOS_PER_KG } from './config.js';
import * as E from './economy.js';
import { state, loadState, saveState, resetState } from './state.js';
import { createForest } from './world/forest.js';
import { scene, camera, canvas, render, updateSky } from './render/scene.js';
import './render/ground.js';
import { updateForestView, updateTreeAnimations, fallTree, liftTree } from './render/forestView.js';
import { buildFactory } from './render/models.js';
import { setTool, animateHands } from './render/hands.js';
import { burstChips, burstLanding, puffSmoke, updateParticles } from './render/particles.js';
import { createControls } from './game/controls.js';
import { createPlayer } from './game/player.js';
import { createGarage } from './game/garage.js';
import { buy } from './game/shopItems.js';
import { kgLabel } from './game/units.js';
import { createHud } from './ui/hud.js';
import { createShop } from './ui/shop.js';
import { createScreens } from './ui/screens.js';
import { SOUNDS, TOOL_SOUND } from './sounds.js';
import { heightAt } from './world/terrain.js';

const STEP = 1 / 60;
const HUD_EVERY = 0.1; // s
const SAVE_EVERY = 10;
const REGROW_EVERY = 2;
const SMOKE_EVERY = 0.7;
const CHIPS_EVERY = 0.12;
const FLOAT_EVERY = 0.45;
const INCOME_WINDOW = 3; // s de média da renda mostrada
const CHIMNEY = new THREE.Vector3(-5, 12, -2);
const VEHICLE_DEPOSIT_REACH = 5; // o veículo é grande: descarrega um pouco mais longe

/* ---------- mundo e estado ---------- */
loadState();
const forest = createForest();
forest.importChanges(state.trees);
const offline = state.savedAt ? E.offlineProgress(state, (Date.now() - state.savedAt) / 1000) : null;
scene.add(buildFactory());
const garage = createGarage();
for (const id of Object.keys(state.vehicles)) garage.spawn(id);
const player = createPlayer(state.player);
setTool(TOOLS[state.tool].id);

/* ---------- controles, som e telas ---------- */
const controls = createControls({ canvas, touch: document.getElementById('touch') }),
  { input } = controls,
  audio = createAudio(createStore('lascaALasca.som', 1, { muted: false }), SOUNDS),
  hud = createHud(),
  shop = createShop({ state, onBuy: buyItem, onUse: useVehicle, onToggle: open => (open ? controls.releaseLock() : null) }),
  screens = createScreens({ onPlay: play, onReset: resetGame });
if (offline) screens.showOffline(offline);
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch-on');
addEventListener('touchstart', () => document.body.classList.add('touch-on'), { once: true, passive: true });

let mode = 'start',
  driving = state.driving ? garage.get(state.driving) : null,
  aim = null, // { tree, distance } na mira (a pé) ou a árvore na frente da garra (de veículo)
  hasRipped = false,
  wasLocked = false,
  lockLostAt = -Infinity;
const ESC_ECHO_MS = 300; // o Esc que soltou o mouse pode chegar também como tecla: não despausa de novo
const timers = { hud: 0, save: 0, regrow: 0, smoke: 0, chips: 0, float: 0, toolSound: 0 },
  gathered = { kg: 0 },
  income = { rate: 0, lastEarned: state.earned };

/* ---------- modos ---------- */
function play() {
  audio.unlock();
  screens.hide();
  mode = 'play';
  input.setCaptureKeys(true);
  if (!document.body.classList.contains('touch-on')) controls.requestLock();
}
function pause() {
  if (mode !== 'play') return;
  mode = 'pause';
  input.setCaptureKeys(false);
  input.releaseAll();
  controls.releaseLock();
  screens.show('pause');
  save();
}
function resetGame() {
  resetState();
  location.reload();
}
document.addEventListener('pointerlockchange', () => {
  // Esc com o ponteiro travado solta o mouse: vira pausa (a não ser que a loja esteja aberta)
  if (wasLocked && !controls.isLocked() && mode === 'play' && !shop.open) {
    lockLostAt = performance.now();
    pause();
  }
  wasLocked = controls.isLocked();
});
document.addEventListener('visibilitychange', () => document.hidden && pause());
addEventListener('pagehide', save);

function handleKeys() {
  if (input.take('pause') && performance.now() - lockLostAt > ESC_ECHO_MS) {
    if (shop.open) shop.toggle(false);
    else if (mode === 'play') pause();
    else play();
  }
  if (input.take('confirm') && mode !== 'play' && document.activeElement?.tagName !== 'BUTTON') play();
  if (mode !== 'play') return;
  if (input.take('shop')) shop.toggle();
  if (input.take('vehicle')) toggleVehicle();
}

/* ---------- a pé ---------- */
function walk(dt, now) {
  player.look(controls.takeLook());
  player.update(dt, { move: controls.move(), run: input.isDown('run'), jump: input.isDown('jump') }, forest, now);
  const eye = player.eye(),
    { yaw, pitch } = player.body;
  camera.position.set(eye.x, eye.y, eye.z);
  camera.rotation.set(pitch, yaw, 0);
  aim = forest.pick(eye, player.aim(), TOOLS[state.tool].reach, heightAt, now);
  if (aim && input.isDown('act') && !shop.open) rip(dt, now, eye);
}

/** Arranca madeira da árvore na mira até a carga encher; se a árvore acabar, ela cai. */
function rip(dt, now, eye) {
  const room = E.bagCapacity(state) - state.carried;
  if (room <= 1e-9) return;
  const tree = aim.tree,
    taken = forest.take(tree, Math.min(E.ripRate(state) * dt, room), now);
  state.carried += taken;
  gathered.kg += taken;
  hasRipped = true;
  const direction = player.aim(),
    hit = { x: eye.x + direction.x * aim.distance, y: eye.y + direction.y * aim.distance, z: eye.z + direction.z * aim.distance };
  if ((timers.chips += dt) > CHIPS_EVERY) {
    timers.chips = 0;
    burstChips(hit, 2 + Math.min(6, state.tool));
  }
  const [sound, every] = TOOL_SOUND[TOOLS[state.tool].kind];
  if ((timers.toolSound += dt) > every) {
    timers.toolSound = 0;
    audio.play(sound);
  }
  if (tree.felledAt) treeDown(tree);
}

function treeDown(tree) {
  aim = null;
  audio.play('creak');
  hud.float(`${SPECIES[tree.kind].n} derrubado!`, 'good');
  fallTree(tree, player.body, landing => {
    burstLanding(landing);
    audio.play('fall');
  });
}

/* ---------- veículos ---------- */
function toggleVehicle() {
  if (driving) {
    const spot = garage.exitSpot(driving);
    player.placeAt(spot.x, spot.z, driving.yaw);
    driving = null;
    state.driving = null;
    markDriving();
    return;
  }
  const near = garage.nearest(player.body.x, player.body.z);
  if (!near) return;
  driving = near;
  state.driving = near.id;
  markDriving();
  audio.play('engine');
}

function drive(dt, now) {
  controls.takeLook(); // de veículo o mouse não gira a câmera
  garage.drive(driving, dt, controls.move(), forest, now);
  const cargo = state.vehicles[driving.id],
    capacity = E.vehicleCapacity(state, driving.def),
    { pulled, targets } = garage.pull(driving, dt, input.isDown('act') && !shop.open, forest, now, { load: cargo.load, capacity, pullTime: E.vehiclePullTime(state, driving.def) });
  aim = targets.length ? { tree: targets[0] } : null;
  for (const tree of pulled) {
    const wood = forest.uproot(tree, now);
    cargo.load += wood;
    liftTree(tree, garage.loadPoint(driving));
    hud.float(`+${kgLabel(wood)}`, 'good');
    audio.play('pull');
  }
  garage.showLoad(driving, cargo.load, capacity);
  garage.chaseCamera(driving, dt);
}
/* dentro do veículo a mira do centro some (a câmera é de terceira pessoa) */
const markDriving = () => document.body.classList.toggle('driving', !!driving);

/** Pede um veículo comprado: ele aparece estacionado do lado da fábrica (e o jogador sobe se estiver perto). */
function useVehicle(key) {
  const id = key.split(':')[1];
  if (driving?.id !== id) garage.spawn(id);
  shop.toggle(false);
  hud.float('Seu veículo está na garagem, ao lado da fábrica', 'good');
}

/* ---------- fábrica ---------- */
function unloadAtFactory() {
  const distance = (x, z) => Math.hypot(x - FACTORY_SPOT.x, z - FACTORY_SPOT.z);
  if (driving) {
    const cargo = state.vehicles[driving.id];
    if (cargo.load > 0 && distance(driving.x, driving.z) < FACTORY_SPOT.deposit + VEHICLE_DEPOSIT_REACH) deposit(cargo.load, () => (cargo.load = 0));
  } else if (state.carried > 0 && distance(player.body.x, player.body.z) < FACTORY_SPOT.deposit) deposit(state.carried, () => (state.carried = 0));
}
function deposit(kg, empty) {
  state.stock += kg;
  empty();
  hud.float(`+${kgLabel(kg)} no funil`, 'good');
  audio.play('deposit');
}

/* ---------- compras e vendas ---------- */
function buyItem(key) {
  const result = buy(state, key);
  if (!result.ok) return audio.play('full');
  audio.play('buy');
  if (result.effect === 'tool') setTool(TOOLS[state.tool].id);
  if (result.effect.startsWith('vehicle:')) {
    garage.spawn(result.effect.split(':')[1]);
    hud.float('Veículo novo na garagem, ao lado da fábrica!', 'good');
  }
  shop.render();
  save();
}
hud.nodes.sellBtn.addEventListener('click', () => {
  if (E.sellPalitos(state) > 0) audio.play('sell');
});
hud.nodes.rawBtn.addEventListener('click', () => {
  if (E.sellRawWood(state) > 0) audio.play('sell');
});
document.getElementById('shopBtn').addEventListener('click', () => mode === 'play' && shop.toggle());
document.getElementById('pauseBtn').addEventListener('click', pause);
const muteBtn = document.getElementById('muteBtn');
const paintMute = () => {
  muteBtn.textContent = audio.muted ? '🔇' : '🔊';
  muteBtn.setAttribute('aria-label', audio.muted ? 'Ligar o som' : 'Desligar o som');
};
muteBtn.addEventListener('click', () => {
  audio.unlock();
  audio.toggleMute();
  paintMute();
});
paintMute();

/* ---------- placar ---------- */
function promptText() {
  if (mode !== 'play') return '';
  if (driving) return state.vehicles[driving.id].load >= E.vehicleCapacity(state, driving.def) ? 'Carga cheia: leve até o funil da fábrica' : 'Segure o clique (ou F) perto de uma árvore para arrancá-la · E desce';
  if (state.carried >= E.bagCapacity(state) - 1e-9) return 'Carga cheia! Leve a madeira até o funil vermelho da fábrica';
  const near = garage.nearest(player.body.x, player.body.z);
  if (near) return `Aperte E para subir: ${near.def.n}`;
  if (!hasRipped) return aim ? 'Segure o clique (ou F) para arrancar lascas' : 'Mire num tronco de árvore';
  if (!controls.isLocked() && !document.body.classList.contains('touch-on') && !shop.open) return 'Clique na tela para olhar com o mouse';
  return '';
}

function hudView() {
  const cargo = driving && state.vehicles[driving.id];
  return {
    money: state.money,
    income: income.rate,
    loadName: driving ? driving.def.n : BAGS[state.bag].n,
    load: cargo ? cargo.load : state.carried,
    capacity: driving ? E.vehicleCapacity(state, driving.def) : E.bagCapacity(state),
    stock: state.stock,
    palitosPerSecond: E.factoryRate(state) * PALITOS_PER_KG,
    auto: state.auto,
    readyPalitos: state.readyPalitos,
    readyValue: state.readyValue,
    rawValue: state.stock * E.rawValuePerKg(),
    target: aim ? { name: SPECIES[aim.tree.kind].n, wood: aim.tree.wood, maxWood: aim.tree.maxWood } : null,
    prompt: promptText()
  };
}

/* ---------- laço ---------- */
function save() {
  saveState({ trees: forest.exportChanges(), player: { x: player.body.x, z: player.body.z, yaw: player.body.yaw, pitch: player.body.pitch } });
}

function everySoMany(name, seconds, dt, action) {
  if ((timers[name] += dt) < seconds) return;
  timers[name] = 0;
  action();
}

function update(dt) {
  const now = Date.now();
  input.pollGamepads();
  handleKeys();
  if (mode === 'play') {
    if (driving) drive(dt, now);
    else walk(dt, now);
    unloadAtFactory();
  }
  E.runFactory(state, dt); // a fábrica trabalha sempre (também na pausa)
  income.rate += ((state.earned - income.lastEarned) / dt - income.rate) * Math.min(1, dt / INCOME_WINDOW);
  income.lastEarned = state.earned;
  everySoMany('regrow', REGROW_EVERY, dt, () => forest.regrow(now));
  everySoMany('save', SAVE_EVERY, dt, save);
  everySoMany('smoke', SMOKE_EVERY, dt, () => puffSmoke(CHIMNEY));
  everySoMany('float', FLOAT_EVERY, dt, () => {
    if (gathered.kg > 0) hud.float(`+${kgLabel(gathered.kg)}`);
    gathered.kg = 0;
  });
  everySoMany('hud', HUD_EVERY, dt, () => {
    hud.update(hudView());
    shop.refresh();
  });
  input.endStep();
}

let lastFrame = performance.now(),
  clock = 0;
function draw() {
  const now = performance.now(),
    dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  clock += dt;
  updateSky(dt);
  updateForestView(forest, camera.position, Date.now(), dt);
  updateTreeAnimations(dt);
  updateParticles(dt);
  animateHands(dt, {
    kind: TOOLS[state.tool].kind,
    acting: mode === 'play' && !driving && !!aim && input.isDown('act'),
    walking: Math.min(1, player.body.speed / 5),
    time: clock,
    visible: !driving
  });
  render(!driving);
}

// primeira imagem: a câmera já nos olhos do jogador (atrás da tela de início)
walk(0, Date.now());
if (driving) garage.chaseCamera(driving, 1);
markDriving();
createLoop({ update, render: draw, step: STEP }).start();
