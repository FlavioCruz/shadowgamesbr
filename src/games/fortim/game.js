/**
 * Fortim: telas, partida e laço. Monta o mundo (gerador → simulação → malhas), põe o construtor ao lado
 * do Coração, lê os controles, move a câmera em terceira pessoa (ou primeira), mira pelo centro da tela,
 * mostra a prévia da peça a construir, roda a simulação em passo fixo, mistura o céu do dia para a
 * noite e desenha o HUD. Modos: campanha (10 noites, salva a cada amanhecer), sem fim, livre e
 * cooperativo (net/).
 */
import * as THREE from 'three';
import { generateFort } from './world/fortgen.js';
import { makeRng } from '../../shared/voxel/noise.js';
import { createScene, defaultQuality, QUALITIES } from '../../shared/voxel/render/scene.js';
import { createChunkView } from '../../shared/voxel/render/chunks.js';
import { createBackdrop } from '../../shared/voxel/render/backdrop.js';
import { uniforms } from '../../shared/voxel/render/materials.js';
import { createFx } from '../../shared/voxel/render/fx.js';
import { snapshot, restore } from '../../shared/voxel/snapshot.js';
import { VOXEL, M, SOLID, PLANT, MATERIALS } from '../../shared/voxel/materials.js';
import { createInput } from '../../shared/voxel/input.js';
import { createAudio } from '../../shared/arcade/audio.js';
import { createGame, SLOTS, REACH, BUILD_REACH, EYE } from './core/sim.js';
import { buildPlayer, buildEnemy, buildHeart, poseHeart, buildTurret, poseModel, disposeModel, createGhost, PLAYER_COLORS } from './render/models.js';
import { createHud, SLOT_INFO, escapeHtml } from './ui/hud.js';
import { MAPS, mapById } from './config/maps.js';
import { PIECES, BUILD_MATS, rotate, pieceById, RESOURCES } from './config/blocks.js';
import { DIFFICULTY, difficultyById, enemyById, CAMPAIGN_NIGHTS } from './config/enemies.js';
import { UPGRADES, maxLevels, noLevels } from './config/upgrades.js';
import { SOUNDS } from './sounds.js';
import { profile, save, settingsStore, loadCampaign, storeCampaign, clearCampaign } from './state.js';
import { t } from './i18n.js';
import * as net from './net/session.js';
import { openCoop, startCoopRun } from './net/coop.js';

const $ = id => document.getElementById(id);
const OVERLAYS = ['menu', 'setup', 'multi', 'pause', 'shop', 'results', 'loading', 'help', 'settings'];
const STEP = 1 / 60;
const KEYS = {
  KeyW: 'fwd',
  ArrowUp: 'fwd',
  KeyS: 'back',
  ArrowDown: 'back',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'jump',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
  Digit1: 'slot0',
  Digit2: 'slot1',
  Digit3: 'slot2',
  Digit4: 'slot3',
  Digit5: 'slot4',
  Digit6: 'slot5',
  KeyQ: 'piecePrev',
  KeyE: 'shop',
  KeyR: 'rotate',
  KeyT: 'material',
  KeyF: 'pieceNext',
  KeyN: 'night',
  KeyV: 'view',
  Tab: 'help',
  Escape: 'pause',
  KeyP: 'pause'
};
const PAD = { 0: 'jump', 1: 'view', 2: 'rotate', 3: 'shop', 4: 'slotPrev', 5: 'slotNext', 7: 'use', 6: 'alt', 9: 'pause', 10: 'sprint', 12: 'pieceNext', 13: 'piecePrev', 14: 'material', 15: 'night', 8: 'help' };

const audio = createAudio(settingsStore, SOUNDS);
const view = createScene($('view'));
const input = createInput({ canvas: $('view'), touchRoot: $('touch'), keys: KEYS, pad: PAD });
const hud = createHud();
hud.onSlot = i => app.run?.me && selectSlot(app.run.me, i);
const touchDevice = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const app = { screen: 'menu', run: null, paused: false, time: 0, shake: 0, hurtT: 0, last: 0, toastT: {} };

/* ------------------------------------------------------------------ telas */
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
    const me = app.run.me;
    const d = Math.hypot(pos[0] - me.x, pos[1] - me.y, pos[2] - me.z);
    if (d > 70) return;
  }
  audio.play(name);
}
function throttled(key, every) {
  const now = performance.now();
  if (now - (app.toastT[key] || 0) < every) return false;
  app.toastT[key] = now;
  return true;
}

function renderMenu() {
  const c = loadCampaign();
  $('continueInfo').textContent = c ? t('Noite {n} de {total} · {map}', { n: c.night + 1, total: CAMPAIGN_NIGHTS, map: mapById(c.map).n }) : t('Nenhuma campanha em andamento');
  $('statsLine').textContent = t('{nights} noites vencidas · {kills} Ocos derrotados · {built} blocos construídos', {
    nights: profile.stats.nights,
    kills: profile.stats.kills.toLocaleString(),
    built: Math.floor(profile.stats.built / 8).toLocaleString()
  });
  show('menu');
}

/* configurações */
function setupOptions() {
  const s = profile.settings;
  $('optVolume').value = Math.round(s.volume * 100);
  $('optQuality').value = s.quality || defaultQuality();
  $('optSens').value = Math.round(s.sens * 100);
  $('optInvert').checked = !!s.invert;
  $('optFov').value = s.fov;
  $('optFirst').checked = !!s.firstPerson;
  $('optShake').checked = !!s.shake;
  $('optName').value = profile.name;
  const apply = () => {
    s.volume = $('optVolume').value / 100;
    s.quality = $('optQuality').value;
    s.sens = $('optSens').value / 100;
    s.invert = $('optInvert').checked;
    s.fov = +$('optFov').value;
    s.firstPerson = $('optFirst').checked;
    s.shake = $('optShake').checked;
    profile.name = $('optName').value.trim().slice(0, 16);
    input.state.sens = s.sens;
    input.state.invert = s.invert;
    view.setQuality(s.quality);
    audio.setMuted?.(s.muted);
    save();
  };
  for (const id of ['optVolume', 'optQuality', 'optSens', 'optInvert', 'optFov', 'optFirst', 'optShake', 'optName']) $(id).onchange = apply;
  $('colors').replaceChildren(
    ...PLAYER_COLORS.map((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch' + (i === profile.color ? ' on' : '');
      b.style.background = '#' + c.toString(16).padStart(6, '0');
      b.setAttribute('aria-label', t('Cor {n}', { n: i + 1 }));
      b.onclick = () => {
        profile.color = i;
        save();
        [...$('colors').children].forEach((x, j) => x.classList.toggle('on', j === i));
      };
      return b;
    })
  );
  input.state.sens = s.sens;
  input.state.invert = s.invert;
  view.setQuality(s.quality || defaultQuality());
}

/* escolha do mapa e da dificuldade */
function openSetup(mode) {
  const cfg = mode === 'campanha' ? profile.campaign : mode === 'semfim' ? profile.endless : profile.free;
  $('setupTitle').textContent = { campanha: t('Campanha'), semfim: t('Sem fim'), livre: t('Modo livre') }[mode];
  $('setupText').textContent = {
    campanha: t('Dez noites. De dia você junta material e constrói; à noite, os Ocos atacam o Coração. O progresso fica salvo a cada amanhecer.'),
    semfim: t('Noites sem fim, cada uma mais forte. Quantas o seu forte aguenta?'),
    livre: t('Material sem fim e todas as peças. Os Ocos só vêm quando você chamar (tecla N).')
  }[mode];
  $('maps').replaceChildren(
    ...MAPS.map(m => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'card' + (m.id === cfg.map ? ' on' : '');
      const best = profile.best[m.id];
      b.innerHTML = `<b>${escapeHtml(m.n)}</b><small>${escapeHtml(m.d)}</small>${mode === 'semfim' && best ? `<em>${escapeHtml(t('Recorde: {n} noites', { n: best }))}</em>` : ''}`;
      b.onclick = () => {
        cfg.map = m.id;
        save();
        [...$('maps').children].forEach(x => x.classList.toggle('on', x === b));
      };
      return b;
    })
  );
  $('diffRow').hidden = mode === 'livre';
  $('difficulty').replaceChildren(
    ...DIFFICULTY.map(d => {
      const o = document.createElement('option');
      o.value = d.id;
      o.textContent = d.n;
      return o;
    })
  );
  $('difficulty').value = cfg.difficulty || 'normal';
  $('difficulty').onchange = () => {
    cfg.difficulty = $('difficulty').value;
    save();
  };
  const saved = mode === 'campanha' ? loadCampaign() : null;
  $('setupContinue').hidden = !saved;
  if (saved) $('setupContinue').textContent = t('Continuar: noite {n} · {map}', { n: saved.night + 1, map: mapById(saved.map).n });
  $('setupGo').textContent = saved ? t('Começar de novo') : t('Começar');
  $('setupContinue').onclick = () => startRun('campanha', { map: saved.map, difficulty: saved.difficulty }, saved);
  $('setupGo').onclick = () => {
    if (saved && !confirm(t('Começar de novo apaga a campanha salva. Continuar?'))) return;
    if (mode === 'campanha') clearCampaign();
    startRun(mode, { map: cfg.map, difficulty: cfg.difficulty || 'normal' });
  };
  show('setup');
}

/* ------------------------------------------------------------------ partida */
/**
 * Monta a partida. kind: 'campanha' | 'semfim' | 'livre'. saved: campanha gravada. opts.coop: a parte
 * da rede (net/coop.js) — com ela, quem não é anfitrião não manda no mundo.
 */
export async function buildRun(kind, cfg, saved = null, opts = {}) {
  endRun();
  show('loading');
  $('loadText').textContent = t('Gerando o mundo…');
  $('loadBar').style.width = '5%';
  await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
  const spec = mapById(cfg.map);
  const { world, info } = generateFort(spec);
  $('loadBar').style.width = '22%';
  if (saved?.world) restore(world, saved.world);
  if (opts.snapshot) restore(world, opts.snapshot);
  const rng = makeRng((spec.seed * 31 + 7 + (saved?.night || 0) * 101 + Math.floor(Math.random() * 1e6)) >>> 0);
  const fx = createFx(view.scene, world, () => view.camera);
  const run = {
    kind,
    cfg,
    spec,
    world,
    info,
    fx,
    models: new Map(),
    turretModels: new Map(),
    cam: { yaw: 0, pitch: -0.2, smoothY: 0, dist: 4.4, first: profile.settings.firstPerson },
    acc: 0,
    live: true,
    stats: { kills: 0, built: 0 },
    coop: opts.coop || null
  };
  const free = kind === 'livre';
  const plan = new Map();
  if (saved?.plan) for (let i = 0; i < saved.plan.length; i += 2) plan.set(saved.plan[i], saved.plan[i + 1]);
  run.sim = createGame({
    world,
    info,
    rng,
    mode: kind,
    difficulty: cfg.difficulty,
    authority: opts.authority !== false,
    send: opts.send,
    stock: free ? { madeira: 1e6, pedra: 1e6, ferro: 1e6, terra: 1e6, cristal: 0 } : saved?.stock || { madeira: 30, pedra: 20, ferro: 0, terra: 10, cristal: 4 },
    levels: free ? maxLevels() : saved?.levels || noLevels(),
    night: saved?.night || 0,
    plan,
    heartHp: saved?.heartHp,
    firstId: opts.firstId,
    hooks: fxHooks(run)
  });
  if (free) run.sim.free = true;
  for (const tt of saved?.turrets || []) run.sim.addTurret(tt[0], tt[1], tt[2], { hp: tt[3] });
  run.chunks = createChunkView(world, view.scene);
  run.backdrop = createBackdrop(view.scene, info);
  run.heart = buildHeart();
  run.heart.group.position.set(run.sim.heart.x, run.sim.heart.y, run.sim.heart.z);
  view.scene.add(run.heart.group);
  run.ghost = createGhost(view.scene);
  run.lantern = new THREE.PointLight(0xffc878, 0, 16, 2);
  view.scene.add(run.lantern);
  run.lampLights = Array.from({ length: 5 }, () => {
    const l = new THREE.PointLight(0xffc35a, 0, 13, 2);
    view.scene.add(l);
    return l;
  });
  run.lampT = 0;
  app.run = run;
  return run;
}

/** Espera as malhas perto do Coração ficarem prontas (barra de carregamento). */
export function waitChunks(run) {
  return new Promise(resolve => {
    $('loadText').textContent = t('Montando o terreno…');
    const pos = new THREE.Vector3(run.sim.heart.x, run.sim.heart.y, run.sim.heart.z);
    const tick = () => {
      if (app.run !== run) return resolve(false);
      run.chunks.update(pos, Math.min(view.state.view, 90), 0.05, 12);
      const p = run.chunks.progress();
      $('loadBar').style.width = `${22 + p * 78}%`;
      if (p >= 0.97) resolve(true);
      else setTimeout(tick, 30);
    };
    tick();
  });
}

export function addMe(run, o = {}) {
  const me = run.sim.addPlayer({ name: profile.name || t('Construtor'), color: profile.color, local: true, ...o });
  run.me = me;
  me.piece = 'parede';
  me.mat = run.kind === 'livre' ? 'pedra' : 'madeira';
  run.cam.yaw = 0;
  return me;
}

async function startRun(kind, cfg, saved = null) {
  const run = await buildRun(kind, cfg, saved);
  addMe(run);
  if (!(await waitChunks(run))) return;
  beginPlay(run);
  if (!profile.seenHelp) {
    profile.seenHelp = true;
    save();
    setTimeout(() => hud.toast(t('<b>Tab</b> mostra os controles a qualquer hora'), 'info'), 1500);
  }
  if (kind === 'campanha' && !saved) hud.banner(t('Dia 1'), t('Junte madeira e pedra e levante as paredes antes da noite'));
  else if (saved) hud.banner(t('Dia {n}', { n: run.sim.night + 1 }), t('O forte está como você deixou'));
  else if (kind === 'livre') hud.banner(t('Modo livre'), t('Construa à vontade. N chama uma onda de Ocos.'));
  else hud.banner(t('Sem fim'), t('Quantas noites o seu forte aguenta?'));
}

export function beginPlay(run) {
  app.paused = false;
  app.last = performance.now();
  show('play');
}

export function endRun() {
  const run = app.run;
  if (!run) return;
  run.live = false;
  for (const m of run.models.values()) disposeModel(m);
  for (const m of run.turretModels.values()) disposeModel(m);
  run.chunks.dispose();
  run.backdrop?.dispose?.();
  run.fx.dispose();
  view.scene.remove(run.heart.group, run.lantern, ...run.lampLights);
  run.ghost.hide();
  app.run = null;
}

/* ------------------------------------------------------------------ efeitos */
function fxHooks(run) {
  return {
    shard: (x, y, z, m, cause) => run.fx.shard(x, y, z, m, cause),
    ignite: () => {},
    bodySpawn: b => run.fx.bodySpawn(b),
    bodyRemove: b => run.fx.bodyRemove(b),
    bodySettle: () => {},
    bodyImpact: (b, speed) => {
      if (speed > 5 && throttled('impact', 140)) sound('pancada', b.pos);
    }
  };
}
function shake(k, p) {
  if (!profile.settings.shake || !app.run?.me) return;
  const me = app.run.me;
  const d = p ? Math.hypot(p[0] - me.x, p[1] - me.y, p[2] - me.z) : 0;
  app.shake = Math.max(app.shake, k * Math.max(0, 1 - d / 40));
}

export function handleEvents(run, list = run.sim.events) {
  const me = run.me;
  for (const e of list) {
    const pos = e.x != null ? [e.x, e.y, e.z] : null;
    switch (e.t) {
      case 'kill':
        run.fx.burst('dust', pos, 18, 0x3a3436, 1.2);
        run.fx.burst('ember', pos, 14, 0xff7a2a, 1);
        if (e.crystal) {
          hud.float(pos, `+${e.crystal} 💎`, '#7fe6ff', 1.4, 1.3);
          sound('cristal', pos);
        }
        if (e.by === me?.id) run.stats.kills++;
        break;
      case 'hurt':
        if (e.id === me?.id) {
          app.hurtT = 0.25;
          if (e.cause !== 'fire' || throttled('burn', 400)) sound('dor');
          shake(0.25);
        } else if (run.sim.byId.get(e.id)?.type === 'enemy' && profile.settings.numbers) hud.float(pos, String(e.dmg), e.cause === 'stakes' ? '#ffd07a' : '#ffffff', 1.5, 0.7);
        break;
      case 'hitE':
        app.hitT = 0.15;
        sound('acerto', pos);
        break;
      case 'heart':
        if (throttled('heart', 500)) {
          sound('coracao');
          if (throttled('heartToast', 6000)) hud.toast(t('O Coração está sendo atacado!'), 'bad');
        }
        break;
      case 'boom':
        run.fx.explode(pos, e.r, e.fire ? 0xff8a3a : 0xffc060, e.big);
        sound(e.r > 1.5 ? 'explosao' : 'pequena', pos);
        shake(e.r > 1.5 ? 0.9 : 0.3, pos);
        break;
      case 'dig':
        if (e.id === me?.id) {
          const m = MATERIALS[e.m];
          const wood = m && (m.key.includes('log') || m.key === 'planks' || m.key === 'birch' || m.key === 'gate');
          sound(wood ? 'madeira' : m && m.hard > 3 ? 'pedra' : 'cavar');
          run.fx.burst('dust', pos, 4, m ? m.color : 0x998877, 0.5);
        }
        break;
      case 'tooHard':
        if (e.id === me?.id) {
          sound('duro');
          run.fx.burst('spark', pos, 6, 0xffe0a0);
          if (throttled('hard', 2500)) hud.toast(t('A ferramenta não quebra isso: melhore na Oficina (E, perto do Coração)'), 'info');
        }
        break;
      case 'built':
        sound('construir', pos);
        run.fx.burst('dust', pos, 10, 0xc8b090, 1.2);
        if (e.id === me?.id) run.stats.built += 1;
        break;
      case 'cant':
        if (e.id === me?.id && throttled('cant' + e.why, 1500)) {
          hud.toast(hud.whyText(e.why), 'info');
          sound('duro');
        }
        break;
      case 'repair':
        run.fx.burst('heal', pos, 6, 0xffe08a, 1);
        if (throttled('repair', 120)) sound('conserto', pos);
        break;
      case 'shot':
        if (e.type === 'arrow') sound(e.owner == null ? 'balista' : 'besta', pos);
        else if (e.type === 'orb') sound('pequena', pos);
        break;
      case 'thud':
        run.fx.burst('dust', pos, 3, 0xb0a090, 0.4);
        break;
      case 'bash':
        if (throttled('bash', 180)) sound('pancada', pos);
        run.fx.burst('dust', pos, 5, 0x8a7a6a, 0.8);
        break;
      case 'collapse':
        sound('desabar', pos);
        shake(0.5, pos);
        break;
      case 'dust':
        run.fx.burst('dust', pos, 3, 0x7a6248, 0.7);
        break;
      case 'emerge':
        sound('terra', pos);
        shake(0.6, pos);
        hud.toast(t('Um Cavador saiu da terra perto do Coração!'), 'bad');
        break;
      case 'spawn':
        if (e.kind === 'colosso') hud.banner(t('Um Colosso!'), t('Ele arromba qualquer parede e joga pedras'));
        break;
      case 'turretDown':
        run.fx.burst('dust', pos, 16, 0x7a5530, 1.2);
        sound('desabar', pos);
        hud.toast(t('Uma balista caiu'), 'bad');
        break;
      case 'night':
        hud.banner(t('Noite {n}', { n: e.n }), e.n >= 5 && e.n % 5 === 0 && run.kind === 'campanha' ? t('Algo grande vem com eles…') : t('Os Ocos saem das fendas'));
        sound('noite');
        break;
      case 'wave':
        if (e.i > 0) {
          hud.toast(t('Onda {i} de 3', { i: e.i + 1 }), 'bad');
          sound('onda');
        }
        break;
      case 'dawn':
        hud.banner(t('Amanheceu'), t('Noite {n} vencida: +{bonus} 💎', { n: e.n, bonus: e.bonus }));
        sound('dia');
        profile.stats.nights++;
        onDawn(run);
        break;
      case 'day':
        hud.toast(t('Dia {n}: junte material, conserte e prepare-se', { n: e.n }), 'info');
        break;
      case 'callNight':
        hud.toast(e.bonus ? t('A noite vem mais cedo: +{n} 💎', { n: e.bonus }) : t('A noite vem mais cedo'), 'info');
        break;
      case 'bought':
        sound('compra');
        break;
      case 'down':
        if (e.id === me?.id) hud.toast(t('Você caiu! Volta no Coração em instantes.'), 'bad');
        else hud.toast(t('{name} caiu', { name: escapeHtml(e.name || '') }), 'bad');
        break;
      case 'pour':
        run.fx.burst('splash', pos, 8, 0x8ac8ff, 1.2);
        if (throttled('pour', 160)) sound('agua', pos);
        break;
      case 'lost':
        setTimeout(() => finish(run, false), 1800);
        sound('derrota');
        break;
      case 'won':
        setTimeout(() => finish(run, true), 2400);
        sound('vitoria');
        break;
    }
  }
  if (list === run.sim.events) list.length = 0;
}

/** A cada amanhecer: grava a campanha (o mundo, o que foi construído, recursos, melhorias). */
function onDawn(run) {
  const s = run.sim;
  if (run.kind === 'semfim') {
    const best = profile.best[run.cfg.map] || 0;
    if (s.night > best) {
      profile.best[run.cfg.map] = s.night;
      hud.toast(t('Recorde neste mapa: {n} noites!', { n: s.night }), 'good');
    }
  }
  save();
  if (run.kind !== 'campanha' || s.over || run.coop) return;
  setTimeout(() => saveCampaign(run), 400);
}
function saveCampaign(run) {
  const s = run.sim;
  if (!run.live || s.over) return;
  const plan = [];
  for (const [k, m] of s.plan) plan.push(k, m);
  const ok = storeCampaign({
    map: run.cfg.map,
    difficulty: run.cfg.difficulty,
    night: s.night,
    stock: s.stock,
    levels: s.levels,
    heartHp: Math.round(s.heart.hp),
    turrets: s.turrets.map(tt => [tt.vx, tt.vy, tt.vz, Math.round(tt.hp)]),
    plan,
    world: snapshot(run.world),
    savedAt: Date.now()
  });
  hud.toast(ok ? t('Progresso salvo') : t('Não deu para salvar: o navegador está sem espaço'), ok ? 'good' : 'bad');
}

function finish(run, won) {
  if (app.run !== run || !run.live) return;
  const s = run.sim;
  profile.stats.kills += run.stats.kills;
  profile.stats.built += s.built;
  if (won) profile.stats.wins++;
  save();
  if (run.kind === 'campanha' && !run.coop && won) clearCampaign();
  const lines = [
    t('Noites vencidas: {n}', { n: s.night }),
    t('Ocos derrotados: {n}', { n: s.kills }),
    t('Blocos construídos: {n}', { n: Math.floor(s.built / 8) })
  ];
  const title = won ? t('O forte resistiu!') : t('O Coração se apagou');
  const sub = won ? t('Dez noites, e o Coração ainda brilha. Os Ocos voltam para as fendas.') : run.kind === 'campanha' && !run.coop && loadCampaign() ? t('Dá para tentar de novo a partir do último amanhecer.') : t('Os Ocos tomaram o forte.');
  const actions = [];
  if (!won && run.kind === 'campanha' && !run.coop && loadCampaign()) actions.push([t('Tentar de novo do amanhecer'), () => startRun('campanha', run.cfg, loadCampaign())]);
  if (!run.coop) actions.push([t('Jogar de novo'), () => (run.kind === 'campanha' ? openSetup('campanha') : startRun(run.kind, run.cfg))]);
  actions.push([t('Menu'), () => leaveToMenu()]);
  showResults(title, sub, lines, actions);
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
export function leaveToMenu() {
  if (app.run?.coop) app.run.coop.leave();
  endRun();
  renderMenu();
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
  else view.renderer.render(view.scene, view.camera);
}

function selectSlot(me, i) {
  me.slot = (i + SLOTS.length) % SLOTS.length;
  sound('clique');
}

function playFrame(run, dt) {
  const me = run.me;
  const sim = run.sim;
  const playing = app.screen === 'play' && !app.paused;
  const frozen = !playing && !run.coop;
  const inp = input.sample(dt);
  if (playing) {
    const c = run.cam;
    c.yaw += inp.dYaw;
    c.pitch = Math.max(-1.4, Math.min(1.35, c.pitch + inp.dPitch));
    Object.assign(me.input, { yaw: c.yaw, pitch: c.pitch, mx: inp.mx, mz: inp.mz, jump: inp.held('jump'), sprint: inp.held('sprint'), use: inp.held('use') });
    if (inp.pressed.has('use')) me.input.usePressed = true;
    for (let i = 0; i < 6; i++) if (inp.pressed.has('slot' + i)) selectSlot(me, i);
    const building = SLOTS[me.slot] === 'construir';
    if (inp.pressed.has('wheelDown')) building ? cyclePiece(run, 1) : selectSlot(me, me.slot + 1);
    if (inp.pressed.has('wheelUp')) building ? cyclePiece(run, -1) : selectSlot(me, me.slot - 1);
    if (inp.pressed.has('slotNext')) selectSlot(me, me.slot + 1);
    if (inp.pressed.has('slotPrev')) selectSlot(me, me.slot - 1);
    if (inp.pressed.has('pieceNext')) cyclePiece(run, 1);
    if (inp.pressed.has('piecePrev')) cyclePiece(run, -1);
    if (inp.pressed.has('material')) cycleMaterial(run);
    if (inp.pressed.has('rotate') || (building && inp.pressed.has('alt'))) {
      me.rot = (me.rot + 1) & 3;
      sound('clique');
    }
    if (inp.pressed.has('view')) c.first = !c.first;
    if (inp.pressed.has('night')) callNight(run);
    if (inp.pressed.has('shop')) openShop(run);
    if (inp.pressed.has('help')) openHelp();
    if (inp.pressed.has('pause') && performance.now() - (app.lockLostAt || 0) > 500) togglePause(true);
  } else {
    me.input.mx = me.input.mz = 0;
    me.input.use = false;
    me.input.usePressed = false;
    me.input.jump = false;
  }
  me.slotName = SLOTS[me.slot];
  updateCamera(run, dt);
  aim(run);
  updateGhost(run);
  if (!frozen) {
    run.acc += dt;
    let n = 0;
    while (run.acc >= STEP && n++ < 5) {
      run.acc -= STEP;
      sim.step(STEP);
      run.coop?.step(STEP);
      me.input.usePressed = false;
    }
    if (n >= 5) run.acc = 0;
    handleEvents(run);
  }
  drawWorld(run, dt);
  hud.update(sim, me, dt, sim.free);
  hud.draw(view.camera, sim, me, dt, sim.phase === 'day' && sim.clock < 40);
  $('cross').classList.toggle('hit', (app.hitT -= dt) > 0);
  document.body.classList.toggle('hurt', (app.hurtT -= dt) > 0);
  $('respawn').hidden = me.alive;
  if (!me.alive) $('respawnText').textContent = t('Você caiu. Voltando no Coração…');
  profile.stats.playSeconds += dt;
}

function cyclePiece(run, dir) {
  const me = run.me;
  const open = PIECES.filter(p => pieceOpen(run, p));
  const i = open.findIndex(p => p.id === me.piece);
  me.piece = open[(i + dir + open.length) % open.length].id;
  if (SLOTS[me.slot] !== 'construir') me.slot = 1;
  sound('clique');
}
function cycleMaterial(run) {
  const me = run.me;
  const open = BUILD_MATS.filter(m => !m.night || run.sim.free || run.kind !== 'campanha' || m.night <= run.sim.night + 1);
  const i = open.findIndex(m => m.id === me.mat);
  me.mat = open[(i + 1) % open.length].id;
  if (SLOTS[me.slot] !== 'construir') me.slot = 1;
  sound('clique');
}
const pieceOpen = (run, p) => !p.night || run.sim.free || run.kind !== 'campanha' || p.night <= run.sim.night + 1;

function callNight(run) {
  const s = run.sim;
  if (s.phase === 'day' || s.free) s.request({ t: 'night', id: run.me.id });
}

/* ------------------------------------------------------------------ câmera e mira */
function updateCamera(run, dt) {
  const me = run.me,
    c = run.cam,
    cam = view.camera;
  c.smoothY += (me.y - c.smoothY) * Math.min(1, dt * (Math.abs(me.y - c.smoothY) > 2 ? 30 : 12));
  const pivot = [me.x, c.smoothY + (c.first ? EYE : 1.65), me.z];
  const f = [-Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), -Math.cos(c.yaw) * Math.cos(c.pitch)];
  const right = [Math.cos(c.yaw), 0, -Math.sin(c.yaw)];
  let pos;
  if (c.first) pos = pivot;
  else {
    const dist = c.dist,
      side = 0.9;
    const want = [pivot[0] - f[0] * dist + right[0] * side, pivot[1] - f[1] * dist + 0.35, pivot[2] - f[2] * dist + right[2] * side];
    const d = [want[0] - pivot[0], want[1] - pivot[1], want[2] - pivot[2]];
    const len = Math.hypot(...d);
    const hit = run.world.raycast(pivot[0], pivot[1], pivot[2], d[0] / len, d[1] / len, d[2] / len, len + 0.3);
    const k = hit ? Math.max(0.15, hit.dist - 0.3) / len : 1;
    pos = [pivot[0] + d[0] * k, pivot[1] + d[1] * k, pivot[2] + d[2] * k];
  }
  cam.position.set(pos[0], pos[1], pos[2]);
  cam.rotation.set(c.pitch, c.yaw, 0);
  if (app.shake > 0) {
    cam.position.x += (Math.random() - 0.5) * app.shake * 0.4;
    cam.position.y += (Math.random() - 0.5) * app.shake * 0.4;
    app.shake = Math.max(0, app.shake - dt * 2.5);
  }
  const fov = profile.settings.fov;
  if (Math.abs(cam.fov - fov) > 0.1) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
}

/** O raio do centro da tela: o voxel mirado (input.hit) e o ponto (input.aim), Ocos inclusive. */
function aim(run) {
  const me = run.me,
    cam = view.camera;
  cam.getWorldDirection(fwd);
  const o = [cam.position.x, cam.position.y, cam.position.z];
  const d = [fwd.x, fwd.y, fwd.z];
  const eye = [me.x, me.y + EYE, me.z];
  // o que fica entre a câmera e o jogador não conta
  const t0 = Math.max(0, (me.x - o[0]) * d[0] + (eye[1] - o[1]) * d[1] + (me.z - o[2]) * d[2]);
  const start = [o[0] + d[0] * t0, o[1] + d[1] * t0, o[2] + d[2] * t0];
  const max = 90;
  const hit = run.world.raycast(start[0], start[1], start[2], d[0], d[1], d[2], max, m => SOLID[m] === 1 || PLANT[m] === 1);
  let dist = hit ? hit.dist : max;
  // um Oco antes da parede?
  for (const a of run.sim.actors) {
    if (a.type !== 'enemy' || !a.alive || a.burrow) continue;
    const rx = a.x - start[0],
      rz = a.z - start[2];
    const along = rx * d[0] + (a.y + a.h * 0.5 - start[1]) * d[1] + rz * d[2];
    if (along < 0 || along > dist) continue;
    const px = start[0] + d[0] * along,
      py = start[1] + d[1] * along,
      pz = start[2] + d[2] * along;
    if (Math.hypot(px - a.x, pz - a.z) < a.r + 0.15 && py > a.y - 0.1 && py < a.y + a.h + 0.1) dist = along;
  }
  me.input.aim = [start[0] + d[0] * dist, start[1] + d[1] * dist, start[2] + d[2] * dist];
  if (hit && hit.dist <= dist + 0.01) {
    hit.dist = Math.hypot(hit.px - eye[0], hit.py - eye[1], hit.pz - eye[2]);
    me.input.hit = hit;
  } else me.input.hit = null;
}

/** A prévia da peça: onde ela vai (grade de 1 m), se dá para pôr e quanto custa. */
function updateGhost(run) {
  const me = run.me;
  const sim = run.sim;
  me.input.ghost = null;
  if (SLOTS[me.slot] !== 'construir' || !me.alive || app.screen !== 'play') return run.ghost.hide();
  const hit = me.input.hit;
  if (!hit || hit.dist > BUILD_REACH) return run.ghost.hide();
  const piece = pieceById(me.piece);
  const vx = hit.x + hit.nx,
    vy = hit.y + hit.ny,
    vz = hit.z + hit.nz;
  const ax = Math.floor(vx / 2) * 2,
    az = Math.floor(vz / 2) * 2,
    ay = vy;
  const camRot = Math.round(run.cam.yaw / (Math.PI / 2));
  const rot = (-camRot + me.rot + (piece.id === 'escada' ? 2 : 0)) & 3;
  const res = sim.placement(me, me.piece, me.mat, rot, ax, ay, az);
  me.input.ghost = { ax, ay, az, rot, ok: res.ok, why: res.why, cost: res.cost };
  if (piece.turret) {
    run.ghost.show([], res.ok, null, [(ax + 1) * VOXEL, ay * VOXEL, (az + 1) * VOXEL]);
    return;
  }
  const list = rotate(piece.vox, rot).map(([x, y, z]) => [ax + x, ay + y, az + z]);
  const show = res.voxels?.length ? res.voxels.map(([k]) => run.world.unkey(k)) : list;
  const min = [Infinity, Infinity, Infinity],
    maxv = [-Infinity, -Infinity, -Infinity];
  for (const p of list)
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p[i]);
      maxv[i] = Math.max(maxv[i], p[i]);
    }
  run.ghost.show(show, res.ok, { min, max: maxv });
}

/* ------------------------------------------------------------------ desenho */
const SKY_NIGHT = () => (app.run?.spec.dark ? 'breu' : 'noite');
function drawWorld(run, dt) {
  const sim = run.sim,
    me = run.me;
  // o céu: do dia para o fim da tarde e para a noite (ou da noite para o amanhecer)
  const k = sim.darkness();
  if (sim.phase === 'dawn') view.blendSky(SKY_NIGHT(), 'aurora', 1 - k);
  else if (k < 0.5) view.blendSky('dia', 'tarde', k * 2);
  else view.blendSky('tarde', SKY_NIGHT(), (k - 0.5) * 2);
  // bonecos
  const seen = new Set();
  for (const a of sim.actors) {
    let m = run.models.get(a.id);
    if (!m) {
      m = a.type === 'player' ? buildPlayer(PLAYER_COLORS[a.color % PLAYER_COLORS.length]) : buildEnemy(a.def || enemyById(a.kind));
      view.scene.add(m.group);
      run.models.set(a.id, m);
    }
    seen.add(a.id);
    if (a.type === 'player' && !a.local) a.slotName = SLOTS[a.slot];
    poseModel(m, a, dt, app.time);
    m.group.visible = !a.burrow && !(a === me && (run.cam.first || !a.alive)) && (a.alive || a.type === 'enemy');
  }
  for (const [id, m] of run.models)
    if (!seen.has(id)) {
      disposeModel(m);
      run.models.delete(id);
    }
  // balistas
  const tseen = new Set();
  for (const tt of sim.turrets) {
    let m = run.turretModels.get(tt.id);
    if (!m) {
      m = buildTurret();
      view.scene.add(m.group);
      run.turretModels.set(tt.id, m);
    }
    tseen.add(tt.id);
    m.group.position.set(tt.x, tt.y, tt.z);
    m.head.rotation.y = tt.yaw + Math.PI;
    m.tilt.rotation.x = tt.pitch;
    m.tilt.position.z = (tt.recoil || 0) * 0.12;
  }
  for (const [id, m] of run.turretModels)
    if (!tseen.has(id)) {
      disposeModel(m);
      run.turretModels.delete(id);
    }
  poseHeart(run.heart, sim.heart, app.time);
  // luzes: a lanterna do jogador e as lanternas construídas mais perto
  const dark = sim.darkness();
  run.lantern.position.set(me.x, me.y + 1.9, me.z);
  run.lantern.intensity = 0.15 + dark * 0.95;
  run.lampT -= dt;
  if (run.lampT <= 0) {
    run.lampT = 0.4;
    const xyz = [0, 0, 0];
    const list = [];
    for (const key of sim.lamps) {
      run.world.unkey(key, xyz);
      const x = (xyz[0] + 0.5) * VOXEL,
        y = (xyz[1] + 0.5) * VOXEL,
        z = (xyz[2] + 0.5) * VOXEL;
      list.push([Math.hypot(x - me.x, z - me.z), x, y, z]);
    }
    list.sort((a, b) => a[0] - b[0]);
    run.lampLights.forEach((l, i) => {
      const p = list[i];
      if (!p || p[0] > 70) return void (l.intensity = 0);
      l.position.set(p[1], p[2] + 0.3, p[3]);
      l.intensity = 0.25 + dark * 0.9;
    });
  }
  run.fx.update(dt, { ws: sim.ws, projectiles: sim.projectiles, effects: sim.effects });
  run.chunks.update(view.camera.position, view.state.view, dt);
  view.follow(me.x, me.y, me.z, app.time);
  view.renderer.render(view.scene, view.camera);
}

/* ------------------------------------------------------------------ pausa, oficina, ajuda */
function togglePause(force) {
  const run = app.run;
  if (!run) return;
  const open = force ?? app.screen === 'play';
  if (open) {
    app.paused = !run.coop;
    $('pauseInfo').textContent =
      run.kind === 'campanha' && !run.coop ? t('A campanha fica salva a cada amanhecer.') : run.coop ? t('No cooperativo, o jogo não para.') : '';
    show('pause');
  } else {
    app.paused = false;
    app.last = performance.now();
    show('play');
  }
}
function openShop(run) {
  const s = run.sim;
  if (s.free) return hud.toast(t('No modo livre, tudo já vem no máximo'), 'info');
  const near = Math.hypot(run.me.x - s.heart.x, run.me.z - s.heart.z) < 9;
  if (!near) return hud.toast(t('A Oficina fica no Coração: chegue mais perto'), 'info');
  if (s.phase === 'night') return hud.toast(t('A Oficina só abre de dia'), 'info');
  app.paused = !run.coop;
  renderShop(run);
  show('shop');
}
function renderShop(run) {
  const s = run.sim;
  $('shopCrystal').textContent = Math.floor(s.stock.cristal);
  $('upgrades').replaceChildren(
    ...UPGRADES.map(u => {
      const lv = s.levels[u.id] || 0;
      const max = u.cost.length;
      const cost = u.cost[lv];
      const li = document.createElement('li');
      li.className = 'up';
      li.innerHTML = `<span class="icon">${u.icon}</span><div><b>${escapeHtml(u.n)}</b> <small class="lv">${'●'.repeat(lv)}${'○'.repeat(max - lv)}</small><p>${escapeHtml(u.d)}</p></div>`;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn sm';
      if (lv >= max) {
        b.textContent = t('Máximo');
        b.disabled = true;
      } else {
        b.textContent = `💎 ${cost}`;
        b.disabled = s.stock.cristal < cost;
        b.onclick = () => {
          s.request({ t: 'buy', id: run.me.id, up: u.id, cost });
          setTimeout(() => renderShop(run), run.coop && !run.coop.host ? 300 : 0);
        };
      }
      li.append(b);
      return li;
    })
  );
}
function openHelp() {
  if (app.run) app.paused = !app.run.coop;
  show('help');
}

/* ------------------------------------------------------------------ início */
export const gameCtx = () => ({ buildRun, waitChunks, addMe, beginPlay, endRun, handleEvents, showResults, leaveToMenu, app, hud, show, sound, profile, t });

export function boot() {
  setupOptions();
  $('goCampaign').onclick = () => openSetup('campanha');
  $('goEndless').onclick = () => openSetup('semfim');
  $('goFree').onclick = () => openSetup('livre');
  $('goCoop').onclick = () => openCoop(gameCtx());
  $('goSettings').onclick = () => show('settings');
  $('goHelp').onclick = () => show('help');
  for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => (app.run && (b.dataset.back === 'game' || app.screen !== 'settings') ? togglePause(true) : renderMenu());
  $('helpClose').onclick = () => (app.run ? togglePause(false) : renderMenu());
  $('settingsClose').onclick = () => (app.run ? togglePause(true) : renderMenu());
  $('shopClose').onclick = () => togglePause(false);
  $('resume').onclick = () => togglePause(false);
  $('pauseShop').onclick = () => app.run && openShop(app.run);
  $('pauseSettings').onclick = () => show('settings');
  $('pauseHelp').onclick = () => show('help');
  $('quit').onclick = () => leaveToMenu();
  $('pauseBtn').onclick = () => togglePause(true);
  $('muteBtn').onclick = () => {
    profile.settings.muted = !profile.settings.muted;
    audio.setMuted?.(profile.settings.muted);
    save();
    $('muteBtn').textContent = profile.settings.muted ? '🔇' : '🔊';
  };
  $('muteBtn').textContent = profile.settings.muted ? '🔇' : '🔊';
  // toque: itens, peça, material, girar
  for (const b of document.querySelectorAll('[data-touch-act]'))
    b.addEventListener('pointerdown', e => {
      e.stopPropagation();
      const run = app.run;
      if (!run?.me) return;
      const act = b.dataset.touchAct;
      if (act === 'piece') cyclePiece(run, 1);
      else if (act === 'material') cycleMaterial(run);
      else if (act === 'rotate') run.me.rot = (run.me.rot + 1) & 3;
      else if (act === 'shop') openShop(run);
      else if (act === 'night') callNight(run);
      else if (act === 'pause') togglePause(true);
    });
  addEventListener('pointerdown', () => audio.unlock?.(), { once: true });
  addEventListener('keydown', () => audio.unlock?.(), { once: true });
  // o Esc que solta o mouse travado abre a pausa
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && app.screen === 'play' && app.run && !touchDevice) {
      app.lockLostAt = performance.now();
      togglePause(true);
    }
  });
  addEventListener('blur', () => app.screen === 'play' && app.run && !app.run.coop && togglePause(true));
  // a vista de fundo do menu: o céu girando devagar
  view.setSky('tarde');
  view.camera.position.set(0, 30, 0);
  renderMenu();
  requestAnimationFrame(frame);
  window.__fortim = { app, profile, t, QUALITIES, RESOURCES, net, startCoopRun };
}
