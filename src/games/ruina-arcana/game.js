/**
 * Ruína Arcana: telas, partida e laço. Monta o mundo (gerador → simulação → malhas), põe o jogador e os
 * outros personagens, lê os controles, move a câmera em terceira pessoa (ou primeira), mira pelo centro
 * da tela, roda a simulação em passo fixo e desenha o HUD. Modos: história, contra bots, campo livre e
 * multijogador (net/).
 */
import * as THREE from 'three';
import { generateWorld } from '../../shared/voxel/gen.js';
import { makeRng } from '../../shared/voxel/noise.js';
import { createScene, defaultQuality, QUALITIES } from '../../shared/voxel/render/scene.js';
import { createChunkView } from '../../shared/voxel/render/chunks.js';
import { createLodChunkView } from '../../shared/voxel/render/lodchunks.js';
import { createBackdrop } from '../../shared/voxel/render/backdrop.js';
import { uniforms } from '../../shared/voxel/render/materials.js';
import { createFx } from '../../shared/voxel/render/fx.js';
import { buildModel, poseModel, disposeModel, ROBES, TEAM_ROBES } from './render/actors.js';
import { createViewModel } from './render/viewmodel.js';
import { createSim } from './core/sim.js';
import { createMission } from './core/mission.js';
import { createMatch, MODES as MATCH_MODES, RESPAWN } from './core/match.js';
import { eyeY } from './core/actors.js';
import { groundBelow } from '../../shared/voxel/physics.js';
import { createInput } from './input.js';
import { createHud, escapeHtml } from './ui/hud.js';
import { openBook } from './ui/book.js';
import { createAudio } from '../../shared/arcade/audio.js';
import { SOUNDS } from './sounds.js';
import { profile, save, settingsStore, myLevels, myUnlocked, sideOf, addXp, raiseVillain, MODES } from './state.js';
import { ARENAS, arenaById, STORY_MAPS } from './config/maps.js';
import { MISSIONS, CHAPTERS, CAMPAIGNS, SPEAKERS, missionById, nextMission, missionOpen, campaignOf } from './config/story.js';
import { SPELLS, SCHOOL_IDS, spellById, DEFAULT_LOADOUT, DARK_LOADOUT } from './config/spells.js';
import { DIFFICULTY, DIFFICULTY_IDS, BOT_NAMES, DARK_BODY } from './config/creatures.js';
import { unlocked, XP, levelInfo, titleFor, totalLevel } from './config/progression.js';
import { VOXEL, MATERIALS, setVoxelSize } from '../../shared/voxel/materials.js';
import { t, localize } from './i18n.js';
import * as net from './net/session.js';
import { createSync } from './net/sync.js';
import { localKill, announceEnd, prepare as prepareNet, startNetMatch } from './net/play.js';
import { openMultiScreen } from './ui/multi.js';
import { openWardrobe } from './ui/wardrobe.js';
import { PIECES, PARTS, pieceOpen, DEFAULT_OUTFIT } from './config/outfit.js';

const $ = id => document.getElementById(id);
const OVERLAYS = ['menu', 'story', 'arena', 'sandbox', 'multi', 'book', 'wardrobe', 'brief', 'pause', 'results', 'loading'];
const STEP = 1 / 60;
const audio = createAudio(settingsStore, SOUNDS);
const view = createScene($('view'));
const input = createInput({ canvas: $('view'), touchRoot: $('touch') });
const hud = createHud();
hud.onSlot = i => app.run?.me && (app.run.me.input.slot = i); // toque na barra de magias
const touchDevice = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
/**
 * Detalhe do mundo: voxel de 0,1 m (extremo), 0,125 m (ultra), 0,25 m (fino) ou 0,5 m (normal, celular e
 * multijogador — a rede e o aparelho mais fraco da sala agradecem). Escala = voxels por 0,5 m.
 */
const DETAIL_SCALE = { normal: 1, fino: 2, ultra: 4, extremo: 5 };
const defaultDetail = () => (touchDevice ? 'normal' : 'extremo');
const worldScale = kind => (kind === 'multi' ? 1 : DETAIL_SCALE[profile.settings.detail || defaultDetail()] || 1);
/** Escolhe o tamanho do voxel e gera o mundo (os mapas são desenhados em unidades de 0,5 m). */
function makeWorld(spec, kind) {
  const scale = worldScale(kind);
  setVoxelSize(0.5 / scale);
  return generateWorld({ ...spec, scale, detailed: true });
}

/** Malhas do mundo: com voxel bem fino, em níveis de detalhe (longe, voxels maiores). */
function chunkView(world) {
  return VOXEL < 0.2 ? createLodChunkView(world, view.scene, { levels: VOXEL < 0.11 ? 3 : 2 }) : createChunkView(world, view.scene);
}

const app = { screen: 'menu', run: null, demo: null, paused: false, time: 0, bookFrom: null, shake: 0, hurtT: 0 };
const ROBE_NAMES = localize(['Anil', 'Vinho', 'Musgo', 'Ametista', 'Âmbar', 'Mar', 'Ameixa', 'Fuligem'].map(n => ({ n })), ['n']).map(x => x.n);

/* ------------------------------------------------------------------ telas */

function show(screen) {
  app.screen = screen;
  for (const id of OVERLAYS) $(id).hidden = id !== screen;
  const playing = screen === 'play';
  $('hud').hidden = !playing && !(app.run && screen === 'book' && app.run.live);
  $('touch').hidden = !playing || !touchDevice;
  document.body.classList.toggle('playing', playing);
  document.body.classList.toggle('touch', touchDevice);
  input.enable(playing);
  if (screen === 'menu') renderMenu();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go]');
  if (!b) return;
  audio.unlock();
  sound('clique');
  const go = b.dataset.go;
  if (go === 'menu') show('menu');
  else if (go === 'story') openStory();
  else if (go === 'arena') openArena();
  else if (go === 'sandbox') openSandbox();
  else if (go === 'multi') openMulti();
  else if (go === 'book') openBookScreen('menu');
  else if (go === 'wardrobe') openWardrobe({ profile, save, show, sound, robeNames: ROBE_NAMES });
});

function sound(name, pos = null, from = null) {
  if (!SOUNDS[name]) return;
  let vol = 1;
  const me = app.run?.me;
  if (pos && me) {
    const d = Math.hypot(pos[0] - me.x, pos[1] - me.y, pos[2] - me.z);
    vol = Math.max(0, 1 - d / 70);
    if (vol <= 0.02) return;
  }
  if (from && from !== me) vol *= 0.6;
  audio.play(name, { volume: SOUNDS[name].volume * vol });
}

/* ---------------- menu ---------------- */
function renderMenu() {
  $('optName').value = profile.name;
  const levels = myLevels();
  $('stats').innerHTML = [
    [t('Título'), titleFor(totalLevel(levels)).n],
    ...SCHOOL_IDS.map(id => [SPELLS.find(s => s.school === id) && localizeSchool(id), t('nível {n}', { n: levels[id] })]),
    [t('Missões concluídas'), profile.story.done.length + profile.vilao.done.length + ' / ' + MISSIONS.length],
    [t('Partidas'), profile.stats.matches],
    [t('Vitórias'), profile.stats.wins],
    [t('Abates'), profile.stats.kills],
    [t('Quedas'), profile.stats.deaths],
    [t('Voxels destruídos'), profile.stats.destroyed.toLocaleString()]
  ]
    .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`)
    .join('');
}
import { SCHOOLS } from './config/spells.js';
const localizeSchool = id => SCHOOLS.find(s => s.id === id).n;

function setupOptions() {
  const s = profile.settings;
  $('optRobe').innerHTML = ROBES.map((c, i) => `<option value="${i}">${ROBE_NAMES[i]}</option>`).join('');
  $('optRobe').value = profile.robe;
  $('optRobe').addEventListener('change', () => {
    profile.robe = +$('optRobe').value;
    save();
  });
  const qNames = { leve: t('Leve'), media: t('Equilibrado'), alta: t('Bonito') };
  $('optQuality').innerHTML = Object.keys(QUALITIES)
    .map(q => `<option value="${q}">${qNames[q]}</option>`)
    .join('');
  $('optQuality').value = s.quality || defaultQuality();
  $('optQuality').addEventListener('change', () => {
    settingsStore.update({ quality: $('optQuality').value });
    view.setQuality($('optQuality').value);
  });
  view.setQuality(s.quality || defaultQuality());
  $('optDetail').innerHTML = [
    ['extremo', t('Extremo (voxel de 0,1 m)')],
    ['ultra', t('Ultra (voxel de 0,125 m)')],
    ['fino', t('Fino (voxel de 0,25 m)')],
    ['normal', t('Normal (voxel de 0,5 m)')]
  ]
    .map(([v, n]) => `<option value="${v}">${n}</option>`)
    .join('');
  $('optDetail').value = s.detail || defaultDetail();
  $('optDetail').addEventListener('change', () => {
    settingsStore.update({ detail: $('optDetail').value });
    // o fundo do menu já mostra a escolha
    if (app.demo) {
      stopDemo();
      startDemo();
    }
  });
  const range = (id, key, scale, fmt) => {
    $(id).value = Math.round(s[key] * scale);
    $(id + 'Out').textContent = fmt(s[key]);
    $(id).addEventListener('input', () => {
      settingsStore.update({ [key]: $(id).value / scale });
      $(id + 'Out').textContent = fmt(profile.settings[key]);
      if (key === 'volume') audio.setVolume(profile.settings.volume);
      if (key === 'sens') input.state.sens = profile.settings.sens;
    });
  };
  range('optVolume', 'volume', 100, v => Math.round(v * 100) + '%');
  range('optSens', 'sens', 100, v => Math.round(v * 100) + '%');
  range('optFov', 'fov', 1, v => Math.round(v) + '°');
  input.state.sens = s.sens;
  input.state.invert = s.invert;
  for (const [id, key] of [
    ['optInvert', 'invert'],
    ['optFirst', 'firstPerson'],
    ['optShake', 'shake'],
    ['optNumbers', 'numbers']
  ]) {
    $(id).checked = !!s[key];
    $(id).addEventListener('change', () => {
      settingsStore.update({ [key]: $(id).checked });
      input.state.invert = profile.settings.invert;
      if (key === 'firstPerson' && app.run) app.run.cam.first = $(id).checked;
    });
  }
  $('optName').addEventListener('change', () => {
    profile.name = $('optName').value.trim().slice(0, 16);
    save();
  });
  $('muteBtn').addEventListener('click', () => {
    const muted = audio.toggleMute();
    $('muteBtn').textContent = muted ? '🔇' : '🔊';
  });
  $('muteBtn').textContent = s.muted ? '🔇' : '🔊';
  $('pauseBtn').addEventListener('click', () => togglePause());
}

/* ---------------- história ---------------- */
/** A tela da história, numa das campanhas: o aprendiz ('heroi') ou Tenébrio, o vilão ('vilao'). */
function openStory(side = app.storySide || 'heroi') {
  app.storySide = side;
  $('campaigns').replaceChildren(
    ...CAMPAIGNS.map(c => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'campaign' + (c.id === side ? ' on' : '') + (c.id === 'vilao' ? ' dark' : '');
      b.innerHTML = `<b></b><small></small>`;
      b.querySelector('b').textContent = c.n;
      b.querySelector('small').textContent = c.d;
      b.addEventListener('click', () => {
        sound('clique');
        openStory(c.id);
      });
      return b;
    })
  );
  $('storyBook').onclick = () => {
    sound('clique');
    openBookScreen('story', side);
  };
  const done = sideOf(side).done;
  $('storyDiff').innerHTML = ['facil', 'normal', 'dificil'].map(d => `<option value="${d}">${DIFFICULTY[d].n}</option>`).join('');
  $('storyDiff').value = profile.story.difficulty;
  $('storyDiff').onchange = () => {
    profile.story.difficulty = $('storyDiff').value;
    save();
  };
  $('chapters').replaceChildren(
    ...CHAPTERS.map((ch, ci) => [ch, ci])
      .filter(([ch]) => (ch.campaign || 'heroi') === side)
      .map(([ch, ci]) => {
      const sec = document.createElement('section');
      sec.className = 'chapter';
      sec.innerHTML = `<h3></h3><div class="missions"></div>`;
      sec.querySelector('h3').textContent = ch.n;
      for (const m of MISSIONS.filter(x => x.chapter === ci)) {
        const b = document.createElement('button');
        b.type = 'button';
        const ok = done.includes(m.id);
        b.className = 'mission' + (ok ? ' done' : '');
        b.disabled = !missionOpen(m.id, done);
        b.dataset.mission = m.id;
        b.innerHTML = `<small>${m.id}</small><b></b><span></span>`;
        b.querySelector('b').textContent = m.n;
        b.querySelector('span').textContent = ok ? t('Concluída') : b.disabled ? t('Bloqueada') : t('Disponível');
        b.addEventListener('click', () => briefing(m));
        sec.querySelector('.missions').append(b);
      }
      return sec;
    })
  );
  show('story');
}
function briefing(m) {
  $('briefChapter').textContent = CHAPTERS[m.chapter].n;
  $('briefTitle').textContent = `${m.id} · ${m.n}`;
  $('briefLines').replaceChildren(...m.brief.map(lineEl));
  $('briefGo').onclick = () => startStory(m);
  show('brief');
}
function lineEl(l) {
  const p = document.createElement('p');
  p.className = 'line';
  const sp = SPEAKERS[l.who];
  p.innerHTML = `<b style="color:${sp?.color || '#fff'}"></b><span></span>`;
  p.querySelector('b').textContent = sp?.n || '';
  p.querySelector('span').textContent = l.text;
  return p;
}

/* ---------------- arena e campo livre ---------------- */
function select(id, label, options, value, onChange) {
  const wrap = document.createElement('div');
  wrap.className = 'opt';
  wrap.innerHTML = `<label for="${id}"></label><select id="${id}"></select>`;
  wrap.querySelector('label').textContent = label;
  const sel = wrap.querySelector('select');
  sel.innerHTML = options.map(([v, n]) => `<option value="${v}">${escapeHtml(n)}</option>`).join('');
  sel.value = value;
  sel.addEventListener('change', () => onChange(sel.value));
  return wrap;
}
function arenaFields(target, cfg, onChange, withBots = true, multi = false) {
  // a batalha de exércitos é só contra bots (o tamanho do exército vem do número de "bots")
  const modes = Object.entries(MATCH_MODES).filter(([k, m]) => !(multi && m.armies));
  const armies = MATCH_MODES[cfg.mode]?.armies;
  target.replaceChildren(
    select(target.id + 'Map', t('Mapa'), ARENAS.map(a => [a.id, a.n]), cfg.map, v => onChange({ map: v })),
    select(target.id + 'Mode', t('Modo'), modes.map(([k, m]) => [k, m.n]), cfg.mode, v => onChange({ mode: v })),
    ...(withBots
      ? [
          select(target.id + 'Bots', armies ? t('Tamanho dos exércitos') : t('Bots'), [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => [n, armies ? t('{n} soldados por lado', { n: 6 + n * 2 }) : String(n)]), cfg.bots, v => onChange({ bots: +v })),
          select(target.id + 'Diff', t('Dificuldade'), DIFFICULTY_IDS.map(d => [d, DIFFICULTY[d].n]), cfg.difficulty, v => onChange({ difficulty: v }))
        ]
      : []),
    select(target.id + 'Time', t('Tempo'), [5, 8, 12].map(n => [n, t('{n} minutos', { n })]), cfg.minutes, v => onChange({ minutes: +v }))
  );
  const note = document.createElement('p');
  note.className = 'small';
  note.textContent = arenaById(cfg.map).d;
  target.append(note);
}
function openArena() {
  arenaFields($('arenaForm'), profile.arena, ch => {
    Object.assign(profile.arena, ch);
    save();
    openArena();
  });
  $('arenaGo').onclick = () => startArena();
  show('arena');
}
function openSandbox() {
  $('sandboxForm').replaceChildren(
    select('sandboxMap', t('Mapa'), ARENAS.map(a => [a.id, a.n]), profile.sandbox.map, v => {
      profile.sandbox.map = v;
      save();
      openSandbox();
    })
  );
  const note = document.createElement('p');
  note.className = 'small';
  note.textContent = arenaById(profile.sandbox.map).d;
  $('sandboxForm').append(note);
  $('sandboxGo').onclick = () => startSandbox();
  show('sandbox');
}

/* ---------------- grimório ---------------- */
function openBookScreen(from, side) {
  app.bookFrom = from;
  const run = app.run;
  side = side ?? run?.side ?? 'heroi';
  const all = run?.kind === 'sandbox';
  const mine = sideOf(side);
  const loadout = run?.me ? run.me.spells : mine.loadout;
  const note = all
    ? t('Campo livre: todas as magias, no nível máximo.')
    : side === 'vilao'
      ? t('O grimório de Tenébrio: as Artes das Trevas primeiro, e tudo o que o lado bom também sabe. Anos de feitiços no próprio corpo: o triplo da vida de um bruxo, o dobro da mana, metade do dano, magias 30% mais fortes e recargas mais curtas. Começa Especialista e vira Mestre ao terminar o Grimório de Cinzas.')
      : from === 'menu' || from === 'story'
        ? t('Escolha as seis magias da varinha. Use magias de uma escola para ela subir de nível e liberar as próximas.')
        : t('Clique numa casa e depois na magia que vai nela.');
  openBook({
    loadout,
    xp: mine.xp,
    all,
    dark: all || side === 'vilao',
    extra: run?.granted || [],
    note,
    onChange: lo => {
      if (!all) {
        // magia emprestada pela missão não fica salva na varinha
        const open = myUnlocked(side);
        mine.loadout = lo.map((id, i) => (run?.granted?.includes(id) && !open.includes(id) ? mine.loadout[i] : id));
        save();
      }
      if (run?.me) {
        run.me.spells = lo.slice();
        hud.buildSlots(run.me);
        if (run.net) run.sync?.loadout(run.me);
      }
    }
  });
  show('book');
}
$('bookClose').addEventListener('click', () => {
  sound('clique');
  if (app.bookFrom === 'pause') show('pause');
  else if (app.bookFrom === 'play') {
    show('play');
    app.paused = false;
  } else if (app.bookFrom === 'story') openStory();
  else show('menu');
});

/* ------------------------------------------------------------------ partida */

function difficultyRules(id, playerTeam) {
  const d = DIFFICULTY[id] || DIFFICULTY.normal;
  return { difficulty: id, dmgTaken: d.dmgTaken, dmgDone: d.dmgDone, playerTeam };
}

/** Gera o mapa e monta tudo o que a partida precisa (mostra o carregamento). */
async function buildRun(kind, spec, opts = {}) {
  endRun();
  stopDemo();
  show('loading');
  $('loadText').textContent = t('Gerando o mundo…');
  $('loadBar').style.width = '5%';
  await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
  const { world, info } = makeWorld(spec, kind);
  $('loadBar').style.width = '25%';
  view.setSky(spec.sky || 'dia');
  const rng = makeRng((spec.seed * 31 + 7) >>> 0);
  const fx = createFx(view.scene, world, () => view.camera);
  const run = {
    kind,
    spec,
    world,
    info,
    rng,
    fx,
    models: new Map(),
    xp: Object.fromEntries(SCHOOL_IDS.map(s => [s, 0])),
    time: 0,
    acc: 0,
    cam: { yaw: 0, pitch: -0.1, smoothY: 0, dist: 4.2, first: profile.settings.firstPerson, zoom: 0 },
    live: true,
    destroyedBase: 0,
    ...opts
  };
  run.sim = createSim({ world, info, rng, fx: fxHooks(run), rules: opts.rules || {} });
  // experiência: só a do jogador deste navegador (o campo livre não dá)
  run.sim.onXp = (a, school, amount) => {
    if (a === run.me && kind !== 'sandbox' && run.xp[school] != null) run.xp[school] += amount;
  };
  run.chunks = chunkView(world);
  run.backdrop = createBackdrop(view.scene, info);
  app.run = run;
  return run;
}

/** Espera as malhas perto do jogador ficarem prontas (barra de carregamento). */
function waitChunks(run, at) {
  return new Promise(resolve => {
    $('loadText').textContent = t('Montando o terreno…');
    const pos = new THREE.Vector3(...at);
    const tick = () => {
      if (app.run !== run) return resolve(false);
      run.chunks.update(pos, Math.min(view.state.view, 90), 0.05, 12);
      const p = run.chunks.progress();
      $('loadBar').style.width = `${25 + p * 75}%`;
      if (p >= 0.97) resolve(true);
      else setTimeout(tick, 30);
    };
    tick();
  });
}

function addPlayer(run, opts = {}) {
  const sandbox = run.kind === 'sandbox',
    villain = run.side === 'vilao';
  const levels = sandbox ? Object.fromEntries(SCHOOL_IDS.map(s => [s, 100])) : myLevels(run.side);
  const open = unlocked(levels, sandbox, sandbox || villain);
  const fallback = villain ? DARK_LOADOUT : DEFAULT_LOADOUT;
  const spells = sandbox ? profile.loadout.slice() : sideOf(run.side).loadout.map((id, i) => (open.includes(id) ? id : fallback[i]));
  // roupa: na história, só as peças já liberadas; nos outros modos, tudo
  const outfit = { ...profile.outfit };
  if (run.kind === 'story' || (run.coop && run.kind === 'multi'))
    for (const part of PARTS) {
      const p = PIECES.find(x => x.id === outfit[part.id]);
      if (!p || !pieceOpen(p, profile.story.done)) outfit[part.id] = DEFAULT_OUTFIT[part.id];
    }
  const me = run.sim.add(
    Object.assign(createWizardFor(run, { name: villain ? SPEAKERS.tenebrio.n : myName(), team: opts.team ?? 0, robe: villain ? VILLAIN_ROBE : profile.robe, outfit, spells, levels, local: true, body: villain && !sandbox ? DARK_BODY : null }), opts.id != null ? { id: opts.id } : {})
  );
  run.me = me;
  run.sim.player = me;
  return me;
}
import { createWizard } from './core/actors.js';
const createWizardFor = (run, o) => {
  const a = createWizard(o);
  a.teamColors = run.match?.def.teams;
  return a;
};
const myName = () => profile.name || t('Aprendiz');
const VILLAIN_ROBE = 7; // Tenébrio veste fuligem

async function startStory(mission) {
  const spec = STORY_MAPS[mission.map || CHAPTERS[mission.chapter].map];
  const run = await buildRun('story', spec, { rules: difficultyRules(profile.story.difficulty, 0) });
  run.side = campaignOf(mission);
  const me = addPlayer(run);
  const hpScale = profile.story.difficulty === 'facil' ? 0.8 : profile.story.difficulty === 'dificil' ? 1.2 : 1;
  // contra Tenébrio, os soldados caem como sempre (são muitos), mas os campeões do reino aguentam mais
  const bossScale = run.side === 'vilao' ? 1.6 : 1;
  const ms = (run.mission = createMission(run.sim, mission, { hpScale, bossScale, onStep: s => s.text && hud.toast(s.text) }));
  missionStart(run, mission, me, 0);
  // magias que a missão empresta (a Reconstruir no cerco de Rocaferro)
  run.granted = [];
  for (const id of mission.grant || []) {
    if (!me.spells.includes(id)) me.spells[me.spells.length - 1] = id;
    if (!myUnlocked(run.side).includes(id)) run.granted.push(id);
  }
  if (mission.army) ms.spawnArmy(me);
  await waitChunks(run, [me.x, me.y, me.z]);
  if (app.run !== run) return;
  ms.begin(0);
  hud.clearRadio();
  run.missionId = mission.id;
  beginPlay(run);
  for (const id of run.granted) hud.toast(t('Magia emprestada nesta missão: {n}', { n: spellById(id).n }));
}

/**
 * Onde a missão começa: a uma distância do lugar de partida, num ângulo que sai do id da missão (igual em
 * todos os navegadores, para o cooperativo); cada jogador (k) um pouco para o lado.
 */
function missionStart(run, mission, me, k = 0) {
  const startRef = mission.start;
  const place = (run.info.places[startRef.place] || [])[startRef.i ?? 0] || run.info.places.villages[0] || run.info.spawns[0];
  const tx = place.x * VOXEL,
    tz = place.z * VOXEL;
  const seed = [...mission.id].reduce((h, c) => h * 31 + c.charCodeAt(0), 7);
  const ang = ((seed % 628) / 100) + k * 0.12;
  let sx = tx + Math.cos(ang) * (startRef.back || 10),
    sz = tz + Math.sin(ang) * (startRef.back || 10);
  sx = Math.max(10, Math.min(run.info.W * VOXEL - 10, sx));
  sz = Math.max(10, Math.min(run.info.D * VOXEL - 10, sz));
  run.sim.place(me, sx, (run.world.top(Math.floor(sx / VOXEL), Math.floor(sz / VOXEL)) + 2) * VOXEL, sz);
  me.input.yaw = run.cam.yaw = Math.atan2(-(tx - me.x), -(tz - me.z));
}

/**
 * Batalha de exércitos: cada lado nasce na sua base com soldados (o tamanho vem do número de "bots")
 * e uma catapulta. O seu segue você; o inimigo vai atrás do seu exército, comandado pelo capitão.
 */
function spawnArmies(run, size) {
  const sim = run.sim,
    me = run.me;
  const n = 6 + size * 2;
  const mix = k => (k % 10 < 5 ? 'guerreiro' : k % 10 < 8 ? 'arqueiro' : k % 10 < 9 ? 'cavaleiro' : 'besteiro');
  for (const team of [0, 1]) {
    const base = run.info.places.bases[team];
    const leader = team === 0 ? me : sim.actors.find(a => a.kind === 'wizard' && a.team === 1);
    const kinds = Array.from({ length: n }, (_, k) => mix(k));
    if (size >= 3) kinds.push('catapulta');
    kinds.forEach((kind, k) => {
      const ang = k * 2.39996,
        r = 3 + Math.sqrt(k) * 1.5;
      const x = base.x * VOXEL + Math.cos(ang) * r,
        z = base.z * VOXEL + Math.sin(ang) * r;
      const a = sim.spawnCreature(kind, x, (run.world.top(Math.floor(x / VOXEL), Math.floor(z / VOXEL)) + 1) * VOXEL, z, { team });
      a.army = true;
      a.formation = k;
      a.order = team === 0 ? { type: 'follow', leader: me.id } : { type: 'auto' };
      void leader;
    });
  }
  run.mission = null;
  run.battleArmy = true;
  // capitão: vai atrás do centro do exército inimigo (cada lado)
  let cache = { t: -1, c: [null, null] };
  sim.armyGoal = a => {
    if (sim.time - cache.t > 1) {
      cache = { t: sim.time, c: [0, 1].map(team => centroid(sim.actors.filter(b => b.alive && b.team === team && (b.army || b.kind === 'wizard')))) };
    }
    return cache.c[a.team === 0 ? 1 : 0];
  };
}
const centroid = list => {
  if (!list.length) return null;
  let x = 0,
    y = 0,
    z = 0;
  for (const a of list) (x += a.x), (y += a.y), (z += a.z);
  return [x / list.length, y / list.length, z / list.length];
};

/* ---------------- exército (missões de cerco) ---------------- */
const ORDER_NAMES = () => ({ follow: t('seguindo você'), hold: t('segurando a posição'), advance: t('avançando'), auto: t('com o capitão') });
function armyOf(run) {
  return run.sim.actors.filter(a => a.army && a.alive && a.team === run.me.team);
}
function command(run, type) {
  const army = armyOf(run);
  if (!army.length) return;
  if (type === 'auto') run.armyAuto = !run.armyAuto;
  else run.armyAuto = false;
  let aim = run.me.input.aim;
  if (type === 'advance' && !run.aimHit?.voxel && !run.aimHit?.actor) aim = [aim[0], groundBelow(run.world, aim[0], aim[2], aim[1] + 30), aim[2]];
  const order = type === 'auto' && !run.armyAuto ? 'follow' : type;
  for (const a of army) {
    if (order === 'advance') a.order = { type: 'advance', point: [...aim] };
    else if (order === 'hold') a.order = { type: 'hold', point: [a.x, a.y, a.z] };
    else if (order === 'auto') a.order = { type: 'auto' };
    else a.order = { type: 'follow', leader: run.me.id };
    if (a.brain) a.brain.path = null;
  }
  run.armyOrder = order;
  hud.toast(t('Exército: {o}', { o: ORDER_NAMES()[order] }));
  if (order === 'advance') run.fx.ring([aim[0], aim[1] + 0.1, aim[2]], 3, 0x9fd8ff);
  sound('clique');
  run.sync?.command?.(order, aim);
}
function armyPanel(run) {
  const el = $('army');
  const army = run.mission?.army || run.battleArmy;
  const tb = document.querySelector('#touch .tarmy');
  if (tb.hidden === !!army) tb.hidden = !army;
  if (!army) {
    if (!el.hidden) el.hidden = true;
    return;
  }
  el.hidden = false;
  const alive = armyOf(run).length;
  const text = `${t('Exército: {n}', { n: alive })} · ${ORDER_NAMES()[run.armyOrder || 'follow']}`;
  if (el.firstChild?.textContent !== text) {
    el.querySelector('b').textContent = text;
  }
}

async function startArena() {
  const cfg = profile.arena;
  const spec = arenaById(cfg.map);
  const run = await buildRun('arena', spec, { rules: difficultyRules(cfg.difficulty, -99) });
  const mode = cfg.mode;
  run.match = createMatch(run.sim, { mode, seconds: cfg.minutes * 60 });
  const teams = MATCH_MODES[mode].teams;
  const me = addPlayer(run, { team: teams ? 0 : -1 });
  me.autoRespawn = false;
  run.match.join(me, me.name);
  const armies = MATCH_MODES[mode].armies;
  const bots = MATCH_MODES[mode].duel || armies ? 1 : cfg.bots;
  makeBots(run, bots, cfg.difficulty, teams, MATCH_MODES[mode].duel || armies);
  for (const a of run.sim.actors) if (a.kind === 'wizard') run.match.spawn(a);
  if (armies) spawnArmies(run, cfg.bots);
  await waitChunks(run, [me.x, me.y, me.z]);
  if (app.run !== run) return;
  run.cam.yaw = me.input.yaw;
  beginPlay(run);
  hud.toast(MATCH_MODES[mode].n);
}

/** Bots: bruxos com magias sorteadas entre as liberadas no nível que a dificuldade dá. */
function makeBots(run, n, difficulty, teams, duel, startIndex = 0) {
  const lv = { facil: 20, normal: 40, dificil: 65, lendario: 90 }[difficulty] ?? 40;
  const names = BOT_NAMES.slice().sort(() => run.rng() - 0.5);
  for (let i = 0; i < n; i++) {
    const levels = Object.fromEntries(SCHOOL_IDS.map(s => [s, Math.max(0, Math.round(lv + (run.rng() - 0.5) * 30))]));
    const open = unlocked(levels);
    const pick = [];
    const want = [['destruicao', 2], ['alteracao', 1], ['restauracao', 1], ['conjuracao', 1], ['ilusao', 1]];
    for (const [school, k] of want) {
      const options = SPELLS.filter(s => s.school === school && open.includes(s.id)).sort(() => run.rng() - 0.5);
      for (const s of options.slice(0, k)) pick.push(s.id);
    }
    while (pick.length < 6) {
      const id = open[Math.floor(run.rng() * open.length)];
      if (!pick.includes(id)) pick.push(id);
    }
    const team = duel ? 1 : teams ? (i + 1 + startIndex) % 2 : -1;
    // roupa sorteada (mais traje e armadura leve; às vezes pesada)
    const outfit = {};
    for (const part of PARTS) {
      const options = PIECES.filter(p => p.part === part.id);
      const r = run.rng();
      const weight = r < 0.45 ? 'nenhuma' : r < 0.75 ? 'leve' : r < 0.92 ? 'media' : 'pesada';
      const same = options.filter(p => p.weight === weight);
      outfit[part.id] = (same.length ? same : options)[Math.floor(run.rng() * (same.length || options.length))].id;
    }
    const bot = run.sim.add(createWizardFor(run, { name: names[i % names.length] + (i >= names.length ? ' ' + (i + 1) : ''), team, robe: Math.floor(run.rng() * ROBES.length), outfit, spells: pick.slice(0, 6), levels, bot: true }));
    run.match.join(bot, bot.name);
  }
}

async function startSandbox() {
  const spec = arenaById(profile.sandbox.map);
  const run = await buildRun('sandbox', spec, { rules: difficultyRules('normal', 0) });
  const me = addPlayer(run);
  const b = run.info.places.bases[0] || run.info.spawns[0];
  run.sim.place(me, b.x * VOXEL, (b.y || run.world.top(b.x, b.z) + 1) * VOXEL + 0.5, b.z * VOXEL + 3);
  const cx = (run.info.W * VOXEL) / 2,
    cz = (run.info.D * VOXEL) / 2;
  me.input.yaw = run.cam.yaw = Math.atan2(-(cx - me.x), -(cz - me.z));
  await waitChunks(run, [me.x, me.y, me.z]);
  if (app.run !== run) return;
  beginPlay(run);
  hud.toast(t('Campo livre: E troca as magias, Esc chama inimigos'));
}

function beginPlay(run) {
  run.cam.smoothY = run.me.y;
  hud.buildSlots(run.me);
  $('bossBar').hidden = true;
  show('play');
  app.paused = false;
  audio.unlock();
}

/** Encerra a partida atual e libera tudo. */
function endRun() {
  const run = app.run;
  if (!run) return;
  run.live = false;
  for (const [, m] of run.models) {
    view.scene.remove(m.group);
    disposeModel(m);
  }
  run.viewmodel?.dispose();
  run.chunks?.dispose();
  run.backdrop?.dispose();
  run.fx?.dispose();
  if (run.net) net.leave();
  app.run = null;
  hud.clearRadio();
}

/* ---------------- ganchos visuais/sonoros da simulação ---------------- */
function fxHooks(run) {
  const fx = run.fx;
  return {
    shard: (x, y, z, m, cause) => {
      fx.shard(x, y, z, m, cause);
      run.destroyedBase++;
    },
    burst: (k, p, n, c, s) => fx.burst(k, p, n, c, s),
    arc: (pts, c) => fx.arc(pts, c),
    ring: (p, r, c) => fx.ring(p, r, c),
    cone: (o, d, r, c) => fx.cone(o, d, r, c),
    explode: (p, r, c, big) => {
      fx.explode(p, r, c, big);
      sound(big ? 'grande' : 'explosao', p);
      shake(big ? 1 : 0.45, p);
    },
    mark: (p, r, c, life) => fx.mark(p, r, c, life),
    waveSpray: (e, w, h) => fx.waveSpray(e, w, h),
    cutSparks: (list, c) => fx.cutSparks(list, c),
    rebuild: (a, list, c) => {
      fx.rebuild(list, c);
      if (Math.random() < 0.3) sound('cura', [a.x, a.y, a.z], a);
    },
    bodySpawn: b => fx.bodySpawn(b),
    bodyRemove: b => fx.bodyRemove(b),
    bodySettle: () => {},
    bodyImpact: (b, speed) => {
      if (speed > 6 && b.count > 20) {
        sound('queda', b.pos);
        if (b.count > 200) shake(Math.min(0.8, b.count / 1500), b.pos);
        fx.burst('dust', b.pos, Math.min(30, 4 + b.count / 30), 0xb0a090, Math.min(4, 1 + b.count / 400));
      }
    },
    projectileGone: p => fx.projectileGone(p),
    actorAdd: a => {
      const m = buildModel(a);
      view.scene.add(m.group);
      run.models.set(a.id, m);
    },
    restyle: a => {
      const m = run.models.get(a.id);
      if (!m) return;
      view.scene.remove(m.group);
      disposeModel(m);
      const nm = buildModel(a);
      view.scene.add(nm.group);
      run.models.set(a.id, nm);
    },
    actorRemove: a => {
      const m = run.models.get(a.id);
      if (m) {
        view.scene.remove(m.group);
        disposeModel(m);
        run.models.delete(a.id);
      }
    },
    hit: (a, dmg, info) => {
      if (profile.settings.numbers && info.type !== 'fire-tick' && dmg >= 1) hud.damageNumber([a.x, a.y + a.h + 0.2, a.z], dmg, a === run.me ? '#ff8a8a' : info.from === run.me ? '#ffe08a' : '#ffffff');
      if (a === run.me && info.type !== 'fire-tick') {
        app.hurtT = 0.25;
        sound('dano');
      }
      if (info.from === run.me && a !== run.me) {
        app.hitT = 0.15;
        if (info.type !== 'fire-tick') sound('acerto');
      }
    },
    death: a => {
      sound('morte', [a.x, a.y, a.z]);
      fx.burst('magic', [a.x, a.y + 1, a.z], 20, 0x9a7aff);
    },
    text: (a, what) => hud.text3d([a.x, a.y + a.h + 0.5, a.z], what === 'renasceu' ? t('Renasceu!') : what === 'desarmado' ? t('Desarmado!') : what === 'encantado' ? t('Encantado!') : what === 'dormindo' ? t('Dormindo!') : what),
    toast: what => {
      if (what === 'mana') {
        hud.toast(t('Sem mana'));
        sound('semMana');
      } else if (what === 'vida') hud.toast(t('Pouca vida para pagar em sangue'));
      else if (what === 'sacrificio') hud.toast(t('Nenhuma invocação sua por perto'));
    },
    cast: (a, spell) => {
      const name = spell.kind === 'blade' ? 'lamina' : spell.kind === 'beam' ? null : spell.kind === 'summon' ? 'invocar' : spell.id === 'bola' ? 'bola' : spell.kind === 'bolt' ? 'faisca' : null;
      if (name) sound(name, [a.x, a.y, a.z], a);
      // o encantamento: o do jogador embaixo da mira; o dos outros bruxos em cima da cabeça (se perto)
      if (!spell.inc) return;
      const me = run.me;
      if (a === me) hud.incant(spell.inc, spell.color);
      else if (me && Math.hypot(a.x - me.x, a.z - me.z) < 40) hud.text3d([a.x, a.y + a.h + 0.9, a.z], spell.inc + '!', '#' + spell.color.toString(16).padStart(6, '0'));
    },
    sound: (name, p, from) => sound(name, p, from),
    shake: (k, p) => shake(k, p),
    stick: () => {},
    fade: () => {}
  };
}
function shake(k, p) {
  if (!profile.settings.shake) return;
  const me = app.run?.me;
  const d = p && me ? Math.hypot(p[0] - me.x, p[2] - me.z) : 0;
  app.shake = Math.max(app.shake, k * Math.max(0, 1 - d / 60));
}

/* ---------------- eventos da partida ---------------- */
function handleEvents(run) {
  const sim = run.sim;
  for (const e of sim.events.splice(0)) {
    if (e.type !== 'kill') continue;
    const v = e.victim,
      k = e.killer;
    const spell = e.spell ? spellById(e.spell) : null;
    const how = spell ? spell.n : e.cause === 'fall' ? t('queda') : e.spell === 'desabamento' ? t('desabamento') : '';
    const name = a => (a.kind === 'wizard' ? a.name : a.def?.n || a.name);
    if (run.kind === 'multi') {
      // em rede: quem conta o placar e mostra o abate é o anfitrião
      if (!v.remote) localKill(run, v, k, e);
      if (k === run.me && v !== run.me && spell) run.xp[spell.school] += XP.kill;
      if (v === run.me) profile.stats.deaths++;
      if (k === run.me && v !== run.me) profile.stats.kills++;
      continue;
    }
    if (v.kind === 'wizard' || k === run.me || v === run.me || v.boss)
      hud.feed(k && k !== v ? `<b>${escapeHtml(name(k))}</b> → ${escapeHtml(name(v))}${how ? ` <small>(${escapeHtml(how)})</small>` : ''}` : `${escapeHtml(name(v))}${how ? ` <small>(${escapeHtml(how)})</small>` : ''}`, k === run.me || v === run.me);
    if (k === run.me && v !== run.me) {
      sound('abate');
      if (spell && run.kind !== 'sandbox') run.xp[spell.school] += XP.kill;
    }
    if (v === run.me) {
      profile.stats.deaths++;
      run.diedAt = run.time;
    }
    if (k === run.me && v.kind === 'wizard') profile.stats.kills++;
    else if (k === run.me) profile.stats.kills++;
    run.match?.onKill(v, k);
    run.sync?.kill(v, k, e);
    // inimigos da história saem de cena depois de um tempo
    if (v.kind !== 'wizard') setTimeout(() => app.run === run && run.sim.remove(v), 8000);
  }
}

/* ------------------------------------------------------------------ laço */

const fwd = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - (app.last || now)) / 1000);
  app.last = now;
  app.frames = (app.frames || 0) + 1;
  app.fpsT = (app.fpsT || 0) + dt;
  if (app.fpsT >= 1) {
    app.fps = app.frames / app.fpsT;
    app.frames = app.fpsT = 0;
  }
  app.time += dt;
  uniforms.uTime.value = app.time;
  const run = app.run;
  if (run && run.live && run.me) playFrame(run, dt);
  else if (app.demo) demoFrame(dt);
  else view.renderer.render(view.scene, view.camera);
}

function playFrame(run, dt) {
  const me = run.me;
  const sim = run.sim;
  const playing = app.screen === 'play' && !app.paused;
  const frozen = !playing && run.kind !== 'multi' && !run.net;
  // controles
  const inp = input.sample(dt);
  if (playing) {
    const c = run.cam;
    c.yaw += inp.dYaw;
    c.pitch = Math.max(-1.35, Math.min(1.35, c.pitch + inp.dPitch));
    me.input.yaw = c.yaw;
    me.input.pitch = c.pitch;
    me.input.mx = inp.mx;
    me.input.mz = inp.mz;
    me.input.jump = inp.jump;
    me.input.sprint = inp.sprint;
    me.input.cast = inp.cast;
    if (inp.castStart) me.input.castStart = true;
    for (let i = 0; i < 6; i++) if (inp.pressed.has('slot' + i)) me.input.slot = i;
    if (inp.pressed.has('next')) me.input.slot = (me.slot + 1) % me.spells.length;
    if (inp.pressed.has('prev')) me.input.slot = (me.slot + me.spells.length - 1) % me.spells.length;
    if (inp.pressed.has('view')) {
      c.first = !c.first;
      settingsStore.update({ firstPerson: c.first });
      if ($('optFirst')) $('optFirst').checked = c.first;
    }
    // o Esc que solta o mouse travado já abriu a pausa (pointerlockchange): não conta duas vezes
    if (inp.pressed.has('pause') && performance.now() - (app.lockLostAt || 0) > 500) togglePause();
    if (inp.pressed.has('book')) tryBook(run);
    for (const [key, type] of [
      ['cmdAdvance', 'advance'],
      ['cmdHold', 'hold'],
      ['cmdFollow', 'follow'],
      ['cmdAuto', 'auto']
    ])
      if (inp.pressed.has(key)) command(run, type);
    c.zoom += ((inp.zoom ? 1 : 0) - c.zoom) * Math.min(1, dt * 10);
    $('board').hidden = !inp.pressed.has('board') && !(input.locked() && document.querySelector('#board:not([hidden])') && false);
    if (inp.pressed.has('board') || app.boardHold) {
      app.boardHold = true;
    }
  } else {
    me.input.mx = me.input.mz = 0;
    me.input.cast = false;
    me.input.jump = false;
  }
  // a câmera e a mira
  updateCamera(run, dt);
  aim(run);
  // simulação (passo fixo)
  if (!frozen) {
    run.acc += dt;
    let n = 0;
    while (run.acc >= STEP && n++ < 6) {
      run.acc -= STEP;
      run.time += STEP;
      sim.step(STEP);
      if (!run.net || run.net.host) {
        run.match?.update(STEP);
        run.mission?.update(STEP);
      }
      run.sync?.step(STEP);
    }
    if (n >= 6) run.acc = 0;
    handleEvents(run);
    gameRules(run, dt);
  }
  // bonecos
  for (const a of sim.actors) {
    const m = run.models.get(a.id);
    if (!m) continue;
    poseModel(m, a, dt, app.time);
    m.group.visible = !(a === me && run.cam.first) && (a.st.invis <= 0 || a.team === me.team) && !(a === me && run.cam.dist < 0.6);
    if (a.st.invis > 0 && a.team === me.team) m.group.traverse(o => o.isMesh && (o.material.opacity = 0.35));
  }
  if (!frozen) hearthFx(run, run.world, run.info, run.fx, dt);
  // o corpo de Tenébrio solta cinza e brasa roxa
  if (!frozen && me.body && me.alive) {
    if (Math.random() < dt * 9) run.fx.burst('smoke', [me.x + (Math.random() - 0.5) * 0.9, me.y + 0.2 + Math.random() * 1.5, me.z + (Math.random() - 0.5) * 0.9], 1, 0x1a1420, 0.9);
    if (Math.random() < dt * 5) run.fx.burst('ember', [me.x + (Math.random() - 0.5) * 0.7, me.y + 0.3 + Math.random() * 1.6, me.z + (Math.random() - 0.5) * 0.7], 1, 0xa04aff, 0.6);
  }
  // primeira pessoa: o braço com a varinha
  run.viewmodel ||= createViewModel(view.camera);
  run.viewmodel.update(me, run.cam.first && me.alive && !app.camOverride && app.screen === 'play', dt, app.time);
  run.fx.update(dt, sim);
  run.chunks.update(view.camera.position, view.state.view, dt);
  view.follow(me.x, me.y, me.z, app.time);
  view.renderer.render(view.scene, view.camera);
  // HUD
  hud.update(me, dt);
  hud.draw(view.camera, sim.actors, me, run.mission?.marker() || null, dt, profile.settings.numbers);
  $('cross').classList.toggle('hit', (app.hitT -= dt) > 0);
  document.body.classList.toggle('hurt', (app.hurtT -= dt) > 0);
  topInfo(run);
  armyPanel(run);
}

function tryBook(run) {
  if (run.kind === 'sandbox') {
    app.paused = true;
    return openBookScreen('play');
  }
  if (run.kind === 'story') return togglePause(true);
  if (run.match && run.match.atBase(run.me)) {
    if (!run.net) app.paused = false;
    run.me.st.spawnShield = Math.max(run.me.st.spawnShield, 1);
    openBookScreen('play');
  } else hud.toast(t('Só dá para trocar de magias na sua base'));
}

function updateCamera(run, dt) {
  const me = run.me,
    c = run.cam,
    cam = view.camera;
  // câmera livre para fotos e testes (window.__ruina.app.camOverride = { pos, look })
  if (app.camOverride) {
    cam.position.set(...app.camOverride.pos);
    cam.lookAt(...app.camOverride.look);
    return;
  }
  c.smoothY += (me.y - c.smoothY) * Math.min(1, dt * (Math.abs(me.y - c.smoothY) > 2 ? 30 : 12));
  const pivot = [me.x, c.smoothY + (c.first ? me.h * 0.92 : 1.62), me.z];
  const f = [-Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), -Math.cos(c.yaw) * Math.cos(c.pitch)];
  const right = [Math.cos(c.yaw), 0, -Math.sin(c.yaw)];
  let pos;
  if (c.first || !me.alive) {
    pos = c.first ? pivot : [pivot[0] - f[0] * 6, pivot[1] - f[1] * 6 + 2, pivot[2] - f[2] * 6];
  } else {
    const dist = c.dist * (1 - c.zoom * 0.45),
      side = 1.0 * (1 - c.zoom * 0.2);
    const want = [pivot[0] - f[0] * dist + right[0] * side, pivot[1] - f[1] * dist + 0.4, pivot[2] - f[2] * dist + right[2] * side];
    const d = [want[0] - pivot[0], want[1] - pivot[1], want[2] - pivot[2]];
    const len = Math.hypot(...d);
    const hit = run.world.raycast(pivot[0], pivot[1], pivot[2], d[0] / len, d[1] / len, d[2] / len, len + 0.3);
    const k = hit ? Math.max(0.2, hit.dist - 0.3) / len : 1;
    pos = [pivot[0] + d[0] * k, pivot[1] + d[1] * k, pivot[2] + d[2] * k];
  }
  cam.position.set(pos[0], pos[1], pos[2]);
  cam.rotation.set(c.pitch, c.yaw, 0);
  // tremor
  if (app.shake > 0) {
    cam.position.x += (Math.random() - 0.5) * app.shake * 0.5;
    cam.position.y += (Math.random() - 0.5) * app.shake * 0.5;
    app.shake = Math.max(0, app.shake - dt * 2.2);
  }
  const fov = profile.settings.fov * (1 - c.zoom * 0.3);
  if (Math.abs(cam.fov - fov) > 0.1) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
}

/** A mira: o raio do centro da tela até o primeiro obstáculo (o jogador não conta). */
function aim(run) {
  const me = run.me,
    cam = view.camera;
  cam.getWorldDirection(fwd);
  const o = [cam.position.x, cam.position.y, cam.position.z];
  const d = [fwd.x, fwd.y, fwd.z];
  // começa na altura do jogador (o que fica entre a câmera e ele não conta)
  const t0 = Math.max(0, (me.x - o[0]) * d[0] + (eyeY(me) - o[1]) * d[1] + (me.z - o[2]) * d[2]);
  const start = [o[0] + d[0] * t0, o[1] + d[1] * t0, o[2] + d[2] * t0];
  const hit = run.sim.rayHit(start, d, 260, me);
  me.input.aim = hit.point;
  run.aimHit = hit;
}

function topInfo(run) {
  let info = '',
    obj = '';
  if (run.match) info = run.match.info(run.me);
  else if (run.mission) {
    info = `${run.mission.mission.id} · ${run.mission.mission.n}`;
    obj = run.mission.objective();
  } else if (run.kind === 'sandbox') info = t('Campo livre · {n} voxels destruídos', { n: run.destroyedBase.toLocaleString() });
  if ($('modeInfo').textContent !== info) $('modeInfo').textContent = info;
  if ($('objective').textContent !== obj) $('objective').textContent = obj;
  const boss = run.mission?.boss;
  $('bossBar').hidden = !boss || !boss.alive;
  if (boss && boss.alive) {
    $('bossName').textContent = boss.name;
    $('bossBar').querySelector('i').style.width = `${(boss.hp / boss.maxHp) * 100}%`;
  }
  // base
  const atBase = run.match && run.me.alive && run.match.atBase(run.me);
  $('baseHint').hidden = !atBase;
  // morto
  const me = run.me;
  if (!me.alive) {
    const left = Math.max(0, Math.ceil((run.kind === 'story' ? 3 : RESPAWN) - me.deadFor));
    $('respawn').hidden = false;
    $('respawnText').textContent = t('Você caiu · volta em {n} s', { n: left });
  } else $('respawn').hidden = true;
  if (app.boardHold && run.match) {
    $('board').hidden = false;
    hud.board(run.match.def.n, run.match.board(), me.id);
  }
}

/* regras de cada modo (renascer, vitória, derrota) */
function gameRules(run, dt) {
  const me = run.me;
  if (run.radioLines?.length) hud.radio(run.radioLines.splice(0), SPEAKERS);
  if (run.mission) {
    const ms = run.mission;
    if (ms.radio.length) hud.radio(ms.radio.splice(0), SPEAKERS);
    if (!me.alive && me.deadFor > 3) {
      // volta para o ponto em que o passo começou
      const cp = ms.checkpoint || [me.x, me.y + 2, me.z];
      run.sim.place(me, cp[0], cp[1] + 0.5, cp[2]);
      me.alive = true;
      me.hp = me.maxHp;
      me.mana = me.maxMana;
      me.st.burn = 0;
      me.st.spawnShield = 2;
      ms.deaths++;
    }
    if ((ms.state === 'won' || ms.state === 'lost') && !run.ended) {
      run.ended = true;
      if (run.net?.host) announceEnd(run); // cooperativo: avisa os outros
      setTimeout(() => app.run === run && (ms.state === 'won' ? finishStory(run) : failStory(run)), 1200);
    }
  }
  if (run.match) {
    if (!me.alive && me.deadFor > RESPAWN && !run.match.over) run.match.spawn(me);
    if (run.match.over && !run.ended) {
      run.ended = true;
      if (run.net?.host) announceEnd(run);
      setTimeout(() => app.run === run && finishArena(run), 1500);
    }
  }
  if (run.kind === 'sandbox' && !me.alive && me.deadFor > 2) {
    me.alive = true;
    me.hp = me.maxHp;
    me.y += 1;
  }
  profile.stats.playSeconds += dt;
}

/* ---------------- fim de partida ---------------- */
function applyXp(run, bonus = {}) {
  const lines = [];
  if (run.kind === 'sandbox') return lines;
  const side = run.side,
    dark = side === 'vilao';
  const before = myLevels(side);
  for (const s of SCHOOL_IDS) {
    const amount = Math.round((run.xp[s] || 0) + (bonus[s] || 0));
    if (amount > 0) addXp(s, amount, side);
  }
  if (dark) raiseVillain(); // a missão cumprida leva Tenébrio ao nível da próxima
  const after = myLevels(side);
  for (const s of SCHOOL_IDS) {
    const got = Math.round((run.xp[s] || 0) + (bonus[s] || 0));
    if (got <= 0 && after[s] === before[s]) continue;
    let line = got > 0 ? t('{school}: +{xp} de experiência', { school: localizeSchool(s), xp: got }) : localizeSchool(s);
    if (after[s] > before[s]) line += ' · ' + t('nível {n}!', { n: after[s] });
    lines.push(line);
    // magias novas
    for (const sp of SPELLS.filter(x => x.school === s))
      if (unlocked(after, false, dark).includes(sp.id) && !unlocked(before, false, dark).includes(sp.id)) lines.push(t('Nova magia: {n}', { n: sp.inc ? `${sp.inc} (${sp.n})` : sp.n }));
  }
  if (lines.some(l => l.includes('!'))) sound('nivel');
  profile.stats.destroyed += run.destroyedBase;
  save();
  return lines;
}
function showResults(title, lines, actions, boardRows) {
  $('resultTitle').textContent = title;
  $('resultLines').replaceChildren(
    ...lines.map(l => {
      if (l.who) return lineEl(l);
      const p = document.createElement('p');
      p.className = 'line';
      p.textContent = l;
      return p;
    })
  );
  $('resultBoard').innerHTML = boardRows || '';
  $('resultActions').replaceChildren(
    ...actions.map(([label, fn, alt]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn' + (alt ? ' alt' : '');
      b.textContent = label;
      b.addEventListener('click', () => {
        sound('clique');
        fn();
      });
      return b;
    })
  );
  show('results');
}
function finishStory(run) {
  const m = run.mission.mission;
  const done = sideOf(run.side).done;
  const first = !done.includes(m.id);
  if (first) done.push(m.id);
  profile.stats.missions++;
  const lines = applyXp(run, m.reward);
  sound('vitoria');
  const next = nextMission(m.id);
  endRun();
  startDemo();
  showResults(
    t('Missão cumprida: {n}', { n: m.n }),
    [...m.ending, ...(run.mission.integrity != null ? [t('O castelo ficou com {p}% de pé.', { p: Math.round(run.mission.integrity * 100) })] : []), t('Quedas: {n}', { n: run.mission.deaths }), t('Voxels destruídos: {n}', { n: run.destroyedBase.toLocaleString() }), ...lines],
    [...(next ? [[t('Próxima missão'), () => briefing(next)]] : []), [t('Capítulos'), () => openStory(campaignOf(m)), true], [t('Menu'), () => show('menu'), true]]
  );
}
function failStory(run) {
  const m = run.mission.mission;
  const lines = applyXp(run);
  sound('derrota');
  const why = run.mission.lostWhy === 'castle' ? t('O castelo foi destruído demais (ficou com {p}%).', { p: Math.round(run.mission.integrity * 100) }) : '';
  endRun();
  startDemo();
  showResults(t('Missão fracassada: {n}', { n: m.n }), [why, ...lines].filter(Boolean), [[t('Tentar de novo'), () => briefing(m)], [t('Capítulos'), () => openStory(campaignOf(m)), true], [t('Menu'), () => show('menu'), true]]);
}
function finishArena(run) {
  const me = run.me;
  const won = run.match.won(me);
  profile.stats.matches++;
  if (won) profile.stats.wins++;
  const used = SCHOOL_IDS.filter(s => run.xp[s] > 0);
  const bonus = {};
  for (const s of used.length ? used : ['destruicao']) bonus[s] = ((won ? XP.win : 0) + XP.match) / Math.max(1, used.length);
  const lines = applyXp(run, bonus);
  sound(won ? 'vitoria' : 'derrota');
  const rows = run.match
    .board()
    .map(r => `<tr class="${r.id === me.id ? 'me' : ''}"><td>${escapeHtml(r.name)}</td><td>${r.kills}</td><td>${r.deaths}</td><td>${Math.round(r.dmg)}</td></tr>`)
    .join('');
  const board = `<table><tr><th>${t('Bruxo')}</th><th>${t('Abates')}</th><th>${t('Quedas')}</th><th>${t('Dano')}</th></tr>${rows}</table>`;
  const isNet = !!run.net;
  endRun();
  startDemo();
  showResults(won ? t('Vitória!') : run.match.winner?.draw ? t('Empate') : t('Derrota'), lines, isNet ? [[t('Menu'), () => show('menu')]] : [[t('Jogar de novo'), startArena], [t('Menu'), () => show('menu'), true]], board);
}

/* ---------------- pausa ---------------- */
function togglePause(force) {
  const run = app.run;
  if (!run) return;
  if (app.screen === 'pause' && !force) {
    show('play');
    app.paused = false;
    return;
  }
  if (app.screen !== 'play') return;
  app.paused = !run.net;
  $('pauseNote').textContent = run.net ? t('A partida continua enquanto você está aqui.') : run.kind === 'story' ? t('Na história, dá para trocar de magias aqui.') : run.kind === 'sandbox' ? '' : t('Nas arenas, as magias só mudam na base.');
  $('pauseBook').hidden = run.kind === 'arena' || run.kind === 'multi';
  $('pauseBook').textContent = t('Grimório');
  $('summon').hidden = run.kind !== 'sandbox';
  show('pause');
}
$('resume').addEventListener('click', () => {
  sound('clique');
  show('play');
  app.paused = false;
});
$('pauseBook').addEventListener('click', () => {
  sound('clique');
  openBookScreen('pause');
});
$('quit').addEventListener('click', () => {
  sound('clique');
  endRun();
  startDemo();
  show('menu');
});
// campo livre: chamar inimigos para testar
{
  const b = document.createElement('button');
  b.className = 'btn alt';
  b.type = 'button';
  b.id = 'summon';
  b.textContent = t('Chamar inimigos');
  b.addEventListener('click', () => {
    const run = app.run;
    if (!run) return;
    const me = run.me;
    const kinds = ['ladrao', 'ladrao', 'arqueiro', 'guerreiro', 'cavaleiro', 'mago'];
    for (let i = 0; i < 6; i++) {
      const a = me.yaw + (i - 2.5) * 0.25;
      const x = me.x - Math.sin(a) * 26,
        z = me.z - Math.cos(a) * 26;
      run.sim.spawnCreature(kinds[i], x, (run.world.top(Math.floor(x / VOXEL), Math.floor(z / VOXEL)) + 1) * VOXEL, z, { team: 1 });
    }
    show('play');
    app.paused = false;
  });
  $('quit').before(b);
}

/* ------------------------------------------------------------------ fundo do menu */

let demoGen = null;
async function startDemo() {
  if (app.demo || app.run) return;
  const spec = { ...arenaById('vale'), size: [256, 112, 256], seed: 90210, bases: [] };
  const token = (demoGen = {});
  await new Promise(r => setTimeout(r, 50));
  if (demoGen !== token || app.run) return;
  const { world, info } = makeWorld(spec, 'demo');
  const rng = makeRng(5);
  const fx = createFx(view.scene, world, () => view.camera);
  const sim = createSim({ world, info, rng, fx: { shard: fx.shard, bodySpawn: fx.bodySpawn, bodyRemove: fx.bodyRemove, burst: fx.burst, explode: fx.explode } });
  const chunks = chunkView(world);
  const backdrop = createBackdrop(view.scene, info);
  view.setSky('tarde');
  app.demo = { world, info, sim, fx, chunks, backdrop, t: 0, boom: 4 };
}
function stopDemo() {
  demoGen = null;
  const d = app.demo;
  if (!d) return;
  d.chunks.dispose();
  d.backdrop.dispose();
  d.fx.dispose();
  app.demo = null;
}
/**
 * Vida nas casas: fumaça nas chaminés e faísca na forja. Só sai fumaça de chaminé inteira — a casa
 * arruinada fica apagada até alguém reconstruir.
 */
function hearthFx(holder, world, info, fx, dt) {
  if (!holder.hearths) {
    holder.hearths = [];
    for (const list of Object.values(info.places || {}))
      for (const p of list || [])
        for (const b of p.buildings || []) {
          for (const c of b.parts?.chimneys || []) holder.hearths.push({ c, smoke: true });
          if (b.parts?.kind === 'forge') for (const c of b.parts.lamps || []) holder.hearths.push({ c, smoke: false });
        }
  }
  holder.hearthT = (holder.hearthT || 0) - dt;
  if (holder.hearthT > 0 || !holder.hearths.length) return;
  holder.hearthT = 0.22;
  const cam = view.camera.position;
  for (const h of holder.hearths) {
    const [x, y, z] = h.c;
    const px = (x + 0.5) * VOXEL,
      py = y * VOXEL,
      pz = (z + 0.5) * VOXEL;
    if (Math.hypot(px - cam.x, pz - cam.z) > 110) continue;
    if (h.smoke) {
      if (MATERIALS[world.get(x, y - 1, z)]?.kind !== 'solid' || world.get(x, y, z) !== 0) continue;
      if (Math.random() < 0.7) fx.burst('smoke', [px, py + 0.2, pz], 1, 0xa8a49c, 0.35);
    } else if ((world.get(x, y, z) || world.get(x, y - 1, z)) && Math.random() < 0.35) fx.burst('spark', [px, py + 0.3, pz], 2, 0xffa040, 0.3);
  }
}

function demoFrame(dt) {
  const d = app.demo;
  d.t += dt;
  const v = d.info.places.villages[0];
  const cx = v ? v.x * VOXEL : 64,
    cz = v ? v.z * VOXEL : 64,
    cy = v ? v.y * VOXEL : 20;
  const a = d.t * 0.05;
  view.camera.position.set(cx + Math.cos(a) * 34, cy + 16, cz + Math.sin(a) * 34);
  view.camera.lookAt(cx, cy + 2, cz);
  // de vez em quando, uma bola de fogo numa casa
  d.boom -= dt;
  if (d.boom <= 0 && v?.buildings?.length) {
    d.boom = 5 + Math.random() * 4;
    const b = v.buildings[Math.floor(Math.random() * v.buildings.length)];
    const p = [(b.x + b.w / 2) * VOXEL, b.y * VOXEL + 1.5, (b.z + b.d / 2) * VOXEL];
    d.sim.ws.blast(p[0], p[1], p[2], 2.2, 4.5, { fire: 0.7 });
    d.fx.explode(p, 2.2, 0xff6a20);
  }
  d.sim.ws.step(Math.min(dt, 0.05));
  hearthFx(d, d.world, d.info, d.fx, dt);
  d.fx.update(dt, d.sim);
  d.chunks.update(view.camera.position, 120, dt, 6);
  view.follow(cx, cy, cz, app.time);
  view.renderer.render(view.scene, view.camera);
}

/* ------------------------------------------------------------------ multijogador */
const netCtx = () => ({ buildRun, addPlayer, createWizardFor, makeBots, beginPlay, waitChunks, app, hud, sound, show, startDemo, endRun, finishArena, showResults, missionStart });
function openMulti() {
  prepareNet(netCtx());
  openMultiScreen({ show, profile, save, startNet, arenaFields, select, sound });
}
function startNet(cfg) {
  stopDemo();
  return startNetMatch({ ...netCtx(), cfg });
}

/* ------------------------------------------------------------------ início */
export function boot() {
  setupOptions();
  show('menu');
  startDemo();
  requestAnimationFrame(frame);
  addEventListener('keydown', e => {
    if (e.code === 'Escape' && app.screen === 'book' && app.bookFrom === 'play') $('bookClose').click();
  });
  // o navegador solta o mouse travado no Esc (e a tecla nem sempre chega à página): vira pausa
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement) return;
    app.lockLostAt = performance.now();
    if (app.screen === 'play' && app.run) togglePause();
  });
  addEventListener('keyup', e => {
    if (e.code === 'Tab') {
      app.boardHold = false;
      $('board').hidden = true;
    }
  });
  const q = new URLSearchParams(location.search);
  if (q.get('modo') === 'livre') startSandbox();
  else if (q.get('modo') === 'bots') startArena();
  else if (q.get('modo') === 'multi') openMulti();
  window.__ruina = { app, view, profile, startSandbox, startArena, startStory: id => startStory(missionById(id)), MATERIALS, net, createSync };
}
