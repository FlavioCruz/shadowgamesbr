/**
 * O jogo: telas (menu, história, contra bots, multijogador, arsenal, escolha de classe, briefing, pausa,
 * resultado), o laço da simulação e do desenho, e as três formas de jogar. No menu, uma partida de bots
 * roda no fundo.
 *
 * Partida (app.run): { kind: 'story'|'skirmish'|'multi', world, me, match | mission, sync, classTime }.
 */
import { createLoop } from '../../shared/arcade/loop.js';
import { createAudio } from '../../shared/arcade/audio.js';
import { el } from '../../shared/dom.js';
import { formatNumber, durationLabel } from '../../shared/format.js';
import { reportError } from '../../shared/telemetry.js';
import { SOUNDS } from './sounds.js';
import { profile, save, settingsStore, classLevel, currentKit, addXp } from './state.js';
import { CLASSES, CLASS_IDS, TEAMS } from './config/classes.js';
import { ARENAS, arenaById } from './config/maps.js';
import { MISSIONS, CHAPTERS, SPEAKERS, STORY_DIFFICULTY, missionOpen } from './config/story.js';
import { DIFFICULTY, DIFFICULTY_IDS, BOT_NAMES } from './config/enemies.js';
import { XP, unlockList, unlockedAt, sanitizeKit } from './config/progression.js';
import { buildMap } from './core/tiles.js';
import { createWorld } from './core/world.js';
import { createSoldier, equip, blankInput } from './core/actor.js';
import { createBrain, brainProfile } from './core/bot.js';
import { createMatch, MODES, RESPAWN_SECONDS } from './core/match.js';
import { buildMissionMap, createMission } from './core/mission.js';
import { createRenderer } from './render/renderer.js';
import { createFx } from './render/fx.js';
import { createInput } from './input.js';
import { createHud, boardTable } from './ui/hud.js';
import { createArsenal, createDeployPicker, itemName } from './ui/arsenal.js';
import { net, onNet, createRoom, joinRoomCode, leave as leaveRoom, setSettings, updateMe, sendAll, sendTo, MAX_PLAYERS } from './net/session.js';
import { createSync } from './net/sync.js';
import { t } from './i18n.js';

const $ = id => document.getElementById(id);
const OVERLAYS = ['menu', 'story', 'skirmish', 'multi', 'arsenal', 'deploy', 'brief', 'pause', 'results'];
const audio = createAudio(settingsStore, SOUNDS);
const renderer = createRenderer($('view'));
const input = createInput({ canvas: $('view'), renderer, touchRoot: $('touch') });
const hud = createHud();
const cross = el('div', 'cross', { 'aria-hidden': 'true' });
document.body.append(cross);

const app = { screen: 'menu', run: null, demo: null, paused: false, deploy: null, time: 0, hitT: 0, killT: 0 };
const myName = () => profile.name || t('Recruta {id}', { id: net.pid.slice(0, 3).toUpperCase() });
const meInfo = () => ({ name: myName(), cls: profile.cls, level: classLevel(profile.cls), paint: profile.paint[profile.cls] });

/* ---------- telas ---------- */
function show(screen) {
  app.screen = screen;
  for (const id of OVERLAYS) $(id).hidden = id !== screen;
  const playing = !screen && !!app.run;
  input.setEnabled(playing);
  document.body.classList.toggle('playing', playing);
  $('touch').hidden = !(playing && (input.mode === 'touch' || matchMedia('(pointer: coarse)').matches));
  if (screen === 'menu') renderMenu();
  if (screen === 'story') renderStory();
  if (screen === 'skirmish') renderSkirmish();
  if (screen === 'arsenal') arsenal.render();
}
document.body.addEventListener('click', e => {
  const b = e.target.closest('[data-go]');
  if (!b) return;
  audio.unlock();
  audio.play('click');
  if (b.dataset.go === 'multi') return openMulti();
  show(b.dataset.go);
});

/* ---------- sons do mundo (mais baixo longe da câmera) ---------- */
const lastSound = {};
function worldSound(name, src) {
  if (!SOUNDS[name] || !app.run) return;
  const now = performance.now();
  if (now - (lastSound[name] || 0) < 30) return;
  let vol = 1;
  if (src && typeof src.x === 'number' && !src.local) {
    const d = Math.hypot(src.x - (renderer.cam.x + renderer.view.w / 2), src.y - (renderer.cam.y + renderer.view.h / 2));
    vol = Math.max(0, 1 - d / 1300);
    if (vol < 0.06) return;
  }
  lastSound[name] = now;
  audio.play(name, { volume: SOUNDS[name].volume * vol });
}

/* ---------- menu e configurações ---------- */
function renderMenu() {
  const s = profile.stats;
  $('stats').replaceChildren(
    ...[
      [t('Tempo jogado'), durationLabel(s.playSeconds)],
      [t('Abates'), formatNumber(s.kills)],
      [t('Mortes'), formatNumber(s.deaths)],
      [t('Tiros na cabeça'), formatNumber(s.heads)],
      [t('Partidas'), formatNumber(s.matches)],
      [t('Vitórias'), formatNumber(s.wins)],
      [t('Missões cumpridas'), `${profile.story.done.length} / ${MISSIONS.length}`],
      ...CLASS_IDS.map(c => [CLASSES[c].n, t('Nível {n}', { n: classLevel(c) })])
    ].flatMap(([k, v]) => [el('dt', '', {}, k), el('dd', '', {}, v)])
  );
  $('optName').value = profile.name;
  $('optVolume').value = Math.round(audio.volume * 100);
  $('optVolumeOut').textContent = `${$('optVolume').value}%`;
  $('optShake').checked = profile.settings.shake;
  $('optNumbers').checked = profile.settings.damageNumbers;
}
$('optName').addEventListener('change', () => {
  profile.name = $('optName').value.trim().slice(0, 16);
  save();
});
$('optVolume').addEventListener('input', () => {
  audio.unlock();
  audio.setVolume($('optVolume').value / 100);
  $('optVolumeOut').textContent = `${$('optVolume').value}%`;
});
$('optVolume').addEventListener('change', () => audio.play('pickup'));
$('optShake').addEventListener('change', () => settingsStore.update({ shake: $('optShake').checked }));
$('optNumbers').addEventListener('change', () => settingsStore.update({ damageNumbers: $('optNumbers').checked }));
function paintMute() {
  $('muteBtn').textContent = audio.muted ? '🔇' : '🔊';
  $('muteBtn').setAttribute('aria-label', audio.muted ? t('Ligar o som') : t('Desligar o som'));
}
$('muteBtn').addEventListener('click', () => {
  audio.toggleMute();
  paintMute();
});
$('pauseBtn').addEventListener('click', () => togglePause());
paintMute();

const arsenal = createArsenal($('arsenalBody'), { onChange: () => net.role && updateMe(meInfo()) });
const picker = createDeployPicker($('deployBody'), { onChange: () => net.role && updateMe(meInfo()) });

/** Abre a escolha de classe; go() ao confirmar, back() ao voltar. */
function openDeploy(title, go, back) {
  app.deploy = { go, back };
  $('deployTitle').textContent = title;
  picker.render();
  show('deploy');
}
$('deployGo').addEventListener('click', () => {
  audio.unlock();
  const d = app.deploy;
  app.deploy = null;
  d?.go();
});
$('deployBack').addEventListener('click', () => {
  const d = app.deploy;
  app.deploy = null;
  d?.back();
});

/* ---------- história ---------- */
function renderStory() {
  const sel = $('storyDiff');
  sel.replaceChildren(...Object.entries(STORY_DIFFICULTY).map(([id, d]) => el('option', '', { value: id }, d.n)));
  sel.value = profile.story.difficulty;
  sel.onchange = () => {
    profile.story.difficulty = sel.value;
    save();
  };
  $('chapters').replaceChildren(
    ...CHAPTERS.map((ch, i) =>
      el(
        'div',
        'chapter',
        {},
        el('h3', '', {}, t('Capítulo {n}: {name}', { n: i + 1, name: ch.n })),
        el('p', 'small', {}, ch.d),
        el(
          'div',
          'missions',
          {},
          ...MISSIONS.filter(m => m.ch === i).map(m => {
            const done = profile.story.done.includes(m.id),
              open = missionOpen(profile.story.done, m.id);
            return el(
              'button',
              `mission${done ? ' done' : ''}`,
              { type: 'button', 'data-mission': m.id, ...(open ? {} : { disabled: '' }) },
              el('small', '', {}, m.id),
              el('b', '', {}, m.n),
              el('span', '', {}, done ? t('Concluída ✓') : open ? t('Disponível') : t('Bloqueada'))
            );
          })
        )
      )
    )
  );
}
$('chapters').addEventListener('click', e => {
  const b = e.target.closest('[data-mission]');
  if (!b || b.disabled) return;
  audio.unlock();
  chooseMission(MISSIONS.find(m => m.id === b.dataset.mission));
});
function chooseMission(m) {
  openDeploy(
    t('Missão {id}: {name}', { id: m.id, name: m.n }),
    () => briefing(m),
    () => show('story')
  );
}
function briefing(m) {
  $('briefChapter').textContent = t('Capítulo {n}: {name}', { n: m.ch + 1, name: CHAPTERS[m.ch].n });
  $('briefTitle').textContent = `${m.id} · ${m.n}`;
  $('briefLines').replaceChildren(...m.briefing.map(([who, text]) => dialogLine(who, text)));
  $('briefGo').onclick = () => startStory(m);
  show('brief');
}
const dialogLine = (who, text) => el('p', 'line', {}, el('b', '', { style: `color:${SPEAKERS[who]?.color || '#fff'}` }, SPEAKERS[who]?.n || who), ' ', t(text));

/* ---------- contra bots ---------- */
const LIMITS = [5, 10, 15, 20, 30, 40, 50];
const TIMES = [180, 300, 480, 600, 900];
function select(id, label, options, value, onChange) {
  const s = el('select', '', { id }, ...options.map(([v, n]) => el('option', '', { value: String(v) }, n)));
  s.value = String(value);
  s.addEventListener('change', () => onChange(s.value));
  return el('div', 'opt', {}, el('label', '', { for: id }, label), s);
}
function arenaForm(sk, onChange, prefix) {
  return [
    select(prefix + 'Map', t('Mapa'), ARENAS.map(a => [a.id, a.n]), sk.map, v => onChange({ map: v })),
    select(prefix + 'Mode', t('Modo'), Object.entries(MODES).map(([id, m]) => [id, m.n]), sk.mode, v => onChange({ mode: v })),
    select(prefix + 'Bots', t('Bots'), Array.from({ length: 10 }, (_, i) => [i, String(i)]), sk.bots, v => onChange({ bots: +v })),
    select(prefix + 'Diff', t('Dificuldade dos bots'), DIFFICULTY_IDS.map(id => [id, DIFFICULTY[id].n]), sk.difficulty, v => onChange({ difficulty: v })),
    select(prefix + 'Limit', t('Meta de abates'), LIMITS.map(n => [n, String(n)]), sk.limit, v => onChange({ limit: +v })),
    select(prefix + 'Time', t('Tempo'), TIMES.map(s => [s, t('{n} min', { n: s / 60 })]), sk.time, v => onChange({ time: +v }))
  ];
}
function renderSkirmish() {
  const sk = profile.skirmish;
  if (!sk.bots) sk.bots = 1;
  $('skirmishForm').replaceChildren(
    ...arenaForm(
      sk,
      changes => {
        Object.assign(sk, changes);
        if (sk.bots < 1) sk.bots = 1;
        save();
      },
      'sk'
    )
  );
}
$('skirmishGo').addEventListener('click', () => {
  audio.unlock();
  openDeploy(t('Escolha a classe'), () => startSkirmish(), () => show('skirmish'));
});

/* ---------- partidas nas arenas ---------- */
const BOT_LEVEL = { recruta: 5, soldado: 15, veterano: 30, elite: 45 };
/** Um kit sorteado entre o que a classe libera no nível. */
function randomKit(cls, level) {
  const open = unlockedAt(cls, level),
    pick = list => list[Math.floor(Math.random() * list.length)];
  return sanitizeKit(cls, level, { p: pick(open.primary), s: pick(open.secondary), e: pick(open.equipment), k: Math.random() < 0.6 ? pick(open.perk) : null });
}
function makeBots(count, difficulty, teams, startIndex = 0) {
  const names = [...BOT_NAMES].sort(() => Math.random() - 0.5),
    level = BOT_LEVEL[difficulty] || 15;
  return Array.from({ length: count }, (_, i) => {
    const cls = CLASS_IDS[Math.floor(Math.random() * CLASS_IDS.length)];
    return { id: `bot${startIndex + i + 1}`, name: names[i % names.length], cls, bot: true, level, paint: Math.floor(Math.random() * 3), team: teams ? teams(i) : 11 + startIndex + i, kit: randomKit(cls, level) };
  });
}

function startSkirmish() {
  const sk = profile.skirmish,
    tdm = sk.mode === 'tdm';
  const bots = makeBots(sk.bots, sk.difficulty, tdm ? i => (i % 2 === 0 ? 1 : 0) : null);
  beginArena({ kind: 'skirmish', settings: { ...sk, scoreLimit: sk.limit, timeLimit: sk.time }, roster: [{ id: 'me', name: myName(), team: tdm ? 0 : 10, cls: profile.cls, level: classLevel(profile.cls) }, ...bots], myId: 'me', authority: true });
}

function beginArena({ kind, settings, roster, myId, authority, snapshot }) {
  endRun();
  const map = buildMap(arenaById(settings.map)),
    fx = createFx();
  const world = createWorld({ map, fx, sound: worldSound });
  world.isClient = !authority;
  const tdm = settings.mode === 'tdm';
  const run = { kind, world, settings, classTime: {}, playTime: 0, over: false, tdm, xpMult: kind === 'skirmish' ? DIFFICULTY[settings.difficulty]?.xp || 1 : 1 };
  const match = createMatch(world, { mode: settings.mode, scoreLimit: settings.scoreLimit, timeLimit: settings.timeLimit }, {
    authority,
    onEnd: () => finishArena(run),
    onFeed: item => {
      hud.feed({ ...item, tdm }, myName());
      if (kind === 'multi' && net.role === 'host') sendAll({ t: 'feed', item, m: match.snapshot() });
    }
  });
  run.match = match;
  world.rules = match;
  for (const m of map.markers) if (m.ch === 'h' || m.ch === 'a') world.addPickup(m.ch, m.x, m.y);
  const mine = roster.find(r => r.id === myId) || { team: tdm ? 0 : 10 };
  const me = createSoldier({ id: myId, name: myName(), cls: profile.cls, kit: currentKit(profile.cls), paint: profile.paint[profile.cls], team: mine.team, level: classLevel(profile.cls), local: true });
  world.add(me);
  world.localId = myId;
  run.me = me;
  for (const r of roster) {
    if (r.id === myId) match.join(me);
    else if (r.bot && authority) {
      const b = createSoldier({ id: r.id, name: r.name, cls: r.cls, kit: r.kit || randomKit(r.cls, r.level), paint: r.paint, team: r.team, level: r.level, bot: true });
      b.ai = createBrain({ difficulty: settings.difficulty, profile: brainProfile(b) });
      world.add(b);
      match.join(b);
      match.respawn(b);
    } else match.join(r);
  }
  if (snapshot) match.applySnapshot(snapshot);
  if (kind === 'multi') {
    run.sync = createSync({
      world,
      match,
      isHost: authority,
      onFeed: item => hud.feed({ ...item, tdm }, myName()),
      onEnd: () => finishArena(run),
      onGive: k => world.applyPickup(me, { kind: k })
    });
    net.inMatch = true;
  }
  match.respawn(me);
  renderer.setMap(map);
  renderer.snap(me);
  app.run = run;
  app.paused = false;
  hud.show(true);
  show(null);
  hud.toast(kind === 'multi' ? t('Sala {code} · {mode}', { code: net.code, mode: MODES[settings.mode].n }) : `${arenaById(settings.map).n} · ${MODES[settings.mode].n}`);
  portraitHint();
}
/** No celular em pé, sugere deitar a tela (cabe mais mapa). */
function portraitHint() {
  if (matchMedia('(pointer: coarse) and (orientation: portrait)').matches) hud.toast(t('Deite o celular para ver mais do mapa'));
}

function respawnMe(run) {
  const me = run.me,
    cls = profile.cls;
  equip(me, cls, currentKit(cls), classLevel(cls), profile.paint[cls]);
  run.match.respawn(me);
}

/** Fim da partida na arena: XP para as classes usadas (pelo tempo com cada uma) e o resultado. */
function finishArena(run) {
  if (run.over) return;
  run.over = true;
  const match = run.match,
    me = run.me,
    r = match.roster.get(me.id) || { kills: 0, assists: 0, heads: 0, deaths: 0 },
    won = match.won(me.id);
  const total = Math.round((r.kills * XP.kill + r.assists * XP.assist + r.heads * XP.headshot) * run.xpMult + XP.matchEnd + (won ? XP.win : 0));
  const gains = splitXp(run, total);
  Object.assign(profile.stats, {
    kills: profile.stats.kills + r.kills,
    deaths: profile.stats.deaths + r.deaths,
    heads: profile.stats.heads + r.heads,
    matches: profile.stats.matches + 1,
    wins: profile.stats.wins + (won ? 1 : 0)
  });
  save();
  if (net.role === 'host' && run.kind === 'multi') {
    sendAll({ t: 'end', m: match.snapshot(), winner: match.winner });
    net.inMatch = false;
    setSettings(net.settings);
  }
  if (net.role === 'client') net.inMatch = false;
  worldSound(won ? 'victory' : 'death');
  setTimeout(() => {
    if (app.run !== run) return;
    const title = match.mode === 'tdm' ? (match.winner === -1 ? t('Empate') : t('{team} venceu!', { team: TEAMS[match.winner]?.n || '' })) : won ? t('Vitória!') : t('Fim de partida');
    const actions = [];
    if (run.kind === 'multi') actions.push(['btn', t('Voltar à sala'), () => (endRun(), openMulti())]);
    else actions.push(['btn', t('Jogar de novo'), () => openDeploy(t('Escolha a classe'), () => startSkirmish(), () => (endRun(), show('skirmish')))]);
    actions.push(['btn alt', t('Menu principal'), () => (endRun(true), show('menu'))]);
    showResults(title, [el('p', '', {}, t('{k} abates · {d} mortes · {a} assistências', { k: r.kills, d: r.deaths, a: r.assists })), ...gainLines(gains)], boardTable(match, me.id), actions);
  }, 1600);
}

/** Divide o XP entre as classes usadas, pelo tempo jogado com cada uma. */
function splitXp(run, total) {
  const time = run.classTime,
    sum = Object.values(time).reduce((a, b) => a + b, 0) || 1;
  if (!Object.keys(time).length) time[run.me.cls] = 1;
  const gains = [];
  for (const [cls, secs] of Object.entries(time)) {
    const amount = Math.round((total * secs) / sum);
    if (amount <= 0) continue;
    const before = classLevel(cls),
      levels = addXp(cls, amount);
    gains.push({ cls, amount, before, after: classLevel(cls), levels });
  }
  return gains;
}
function gainLines(gains) {
  const lines = [];
  for (const g of gains) {
    lines.push(el('p', 'xp', {}, el('b', '', {}, CLASSES[g.cls].n), ` +${formatNumber(g.amount)} XP`, g.levels.length ? ` · ${t('nível {a} → {b}', { a: g.before, b: g.after })}` : ''));
    const unlocked = unlockList(g.cls).filter(it => it.level > g.before && it.level <= g.after);
    for (const it of unlocked) lines.push(el('p', 'unlock', {}, t('Liberado: {item}', { item: itemName(g.cls, it) })));
  }
  if (gains.some(g => g.levels.length)) audio.play('levelUp');
  return lines;
}
function showResults(title, lines, board, actions) {
  $('resultTitle').textContent = title;
  $('resultLines').replaceChildren(...lines);
  $('resultBoard').replaceChildren(...(board ? [el('table', 'board', {}, board)] : []));
  $('resultActions').replaceChildren(
    ...actions.map(([cls, label, fn]) => {
      const b = el('button', cls, { type: 'button' }, label);
      b.addEventListener('click', () => {
        audio.play('click');
        fn();
      });
      return b;
    })
  );
  hud.show(false);
  show('results');
}

/* ---------- história ---------- */
function startStory(m) {
  endRun();
  const map = buildMissionMap(m),
    fx = createFx(),
    world = createWorld({ map, mode: 'story', fx, sound: worldSound });
  const me = createSoldier({ id: 'me', name: myName(), cls: profile.cls, kit: currentKit(profile.cls), paint: profile.paint[profile.cls], team: 0, level: classLevel(profile.cls), local: true });
  world.add(me);
  world.localId = 'me';
  const run = { kind: 'story', world, me, classTime: {}, playTime: 0, over: false, xpMult: 1 };
  const mission = createMission(world, m, { difficulty: profile.story.difficulty, onEnd: () => finishStory(run) });
  run.mission = mission;
  world.rules = mission;
  mission.spawnPlayer(me);
  renderer.setMap(map);
  renderer.snap(me);
  app.run = run;
  app.paused = false;
  hud.show(true);
  show(null);
  hud.toast(`${m.id} · ${m.n}`);
  portraitHint();
}
function finishStory(run) {
  if (run.over) return;
  run.over = true;
  const ms = run.mission,
    m = ms.mission,
    first = !profile.story.done.includes(m.id);
  const total = ms.xp + (first ? XP.missionFirst : XP.mission) + (ms.boss ? XP.boss : 0);
  if (first) profile.story.done.push(m.id);
  const best = profile.story.best[m.id];
  if (!best || ms.time < best) profile.story.best[m.id] = Math.round(ms.time);
  Object.assign(profile.stats, { kills: profile.stats.kills + ms.kills, deaths: profile.stats.deaths + ms.deaths, missions: profile.stats.missions + 1 });
  const gains = splitXp(run, total);
  save();
  setTimeout(() => {
    if (app.run !== run) return;
    const next = MISSIONS[MISSIONS.indexOf(m) + 1];
    const actions = [];
    if (next) actions.push(['btn', t('Próxima missão'), () => (endRun(), chooseMission(next))]);
    actions.push(['btn alt', t('Jogar de novo'), () => (endRun(), chooseMission(m))]);
    actions.push(['btn alt', t('Menu principal'), () => (endRun(true), show('menu'))]);
    showResults(
      t('Missão cumprida!'),
      [
        ...m.ending.map(([who, text]) => dialogLine(who, text)),
        el('p', '', {}, t('{k} inimigos · {d} mortes · {time}', { k: ms.kills, d: ms.deaths, time: durationLabel(ms.time) })),
        ...gainLines(gains),
        ...(!next && first ? [el('p', 'unlock', {}, t('Fim da campanha (por enquanto). Obrigado por jogar!'))] : [])
      ],
      null,
      actions
    );
  }, 2200);
}

/* ---------- pausa ---------- */
function togglePause(force) {
  if (!app.run || app.run.over) return;
  const open = force ?? app.screen !== 'pause';
  if (open) {
    app.paused = app.run.kind !== 'multi';
    $('pauseNote').textContent = app.run.kind === 'multi' ? t('A partida continua enquanto o menu está aberto.') : '';
    $('pauseClass').hidden = app.run.kind === 'story';
    show('pause');
  } else {
    app.paused = false;
    show(null);
  }
}
$('resume').addEventListener('click', () => togglePause(false));
$('quit').addEventListener('click', () => {
  const kind = app.run?.kind;
  endRun(kind !== 'multi');
  if (kind === 'multi') openMulti();
  else show(kind === 'story' ? 'story' : 'menu');
});
const classChange = () =>
  openDeploy(
    t('Trocar classe ou kit'),
    () => {
      const run = app.run;
      if (run && !run.me.alive) respawnMe(run);
      else hud.toast(t('A nova classe vale quando você renascer'));
      app.paused = false;
      show(null);
    },
    () => togglePause(true)
  );
$('pauseClass').addEventListener('click', classChange);
$('changeClass').addEventListener('click', () => {
  if (app.run && app.run.kind !== 'story') classChange();
});

/** Termina a partida atual (sair da sala, se pedir). */
function endRun(leaveNet = false) {
  if (app.run) {
    app.run.over = true;
    app.run = null;
  }
  hud.show(false);
  if (leaveNet && net.role) leaveRoom();
}

/* ---------- multijogador ---------- */
function openMulti() {
  $('mpName').value = myName();
  renderLobby();
  show('multi');
}
function renderLobby() {
  const inRoom = !!net.role;
  $('multiJoin').hidden = inRoom;
  $('multiLobby').hidden = !inRoom;
  if (!inRoom) return;
  $('mpRoom').textContent = net.code;
  const tdm = net.settings?.mode === 'tdm';
  $('mpPlayers').replaceChildren(
    ...[...net.players.values()].map(p =>
      el(
        'li',
        p.pid === net.pid ? 'me' : '',
        tdm ? { style: `--team:${TEAMS[p.team]?.color}` } : {},
        el('b', '', {}, p.name),
        ` · ${CLASSES[p.cls]?.n || ''} ${t('Nv. {n}', { n: p.level || 1 })}`,
        p.host ? el('small', 'badge', {}, t('anfitrião')) : '',
        tdm ? el('small', '', {}, ` · ${TEAMS[p.team]?.n}`) : ''
      )
    )
  );
  const host = net.role === 'host';
  if (host) $('mpForm').replaceChildren(...arenaForm(net.settings, changes => setSettings({ ...net.settings, ...changes }), 'mp'));
  else if (net.settings)
    $('mpForm').replaceChildren(
      el('p', 'small', {}, `${arenaById(net.settings.map).n} · ${MODES[net.settings.mode].n} · ${t('{n} bots', { n: net.settings.bots })} · ${DIFFICULTY[net.settings.difficulty].n} · ${t('meta {n}', { n: net.settings.limit })}`)
    );
  $('mpStart').hidden = !host;
  $('mpWait').textContent = host ? t('Até {n} pessoas por sala.', { n: MAX_PLAYERS }) : net.inMatch ? t('Partida em andamento: entrando…') : t('Esperando o anfitrião começar a partida.');
}
$('mpCreate').addEventListener('click', async () => {
  audio.unlock();
  setName($('mpName').value);
  $('mpStatus').textContent = t('Criando a sala…');
  try {
    await createRoom(meInfo(), { ...profile.skirmish });
    $('mpStatus').textContent = '';
    renderLobby();
  } catch (e) {
    $('mpStatus').textContent = t('Não deu para criar a sala: {why}', { why: e.message });
  }
});
$('mpJoin').addEventListener('click', async () => {
  audio.unlock();
  const code = $('mpCode').value.trim();
  if (!/^\d{4}$/.test(code)) return void ($('mpStatus').textContent = t('O código tem 4 números.'));
  setName($('mpName').value);
  $('mpStatus').textContent = t('Entrando na sala {code}…', { code });
  try {
    await joinRoomCode(code, meInfo());
    $('mpStatus').textContent = '';
    renderLobby();
  } catch (e) {
    $('mpStatus').textContent = t('Não deu para entrar: {why}', { why: e.message });
  }
});
$('mpCode').addEventListener('keydown', e => e.key === 'Enter' && $('mpJoin').click());
$('multiBack').addEventListener('click', () => {
  leaveRoom();
  $('mpStatus').textContent = '';
  show('menu');
});
function setName(v) {
  const name = String(v || '').trim().slice(0, 16);
  if (name) {
    profile.name = name;
    save();
  }
}
$('mpStart').addEventListener('click', () => {
  if (net.role !== 'host') return;
  const s = net.settings,
    tdm = s.mode === 'tdm';
  const people = [...net.players.values()];
  if (tdm) people.forEach((p, i) => (p.team = i % 2));
  const roster = people.map((p, i) => ({ id: p.pid, name: p.name, team: tdm ? p.team : 10 + i, cls: p.cls, level: p.level, paint: p.paint }));
  const bots = makeBots(s.bots, s.difficulty, tdm ? i => (people.length + i) % 2 : null, 0).map((b, i) => ({ ...b, team: tdm ? b.team : 20 + i }));
  const full = [...roster, ...bots],
    settings = { ...s, scoreLimit: s.limit, timeLimit: s.time };
  net.matchRoster = full;
  net.matchSettings = settings;
  sendAll({ t: 'start', settings, roster: full.map(({ kit, ...r }) => r) });
  beginArena({ kind: 'multi', settings, roster: full, myId: net.pid, authority: true });
});
onNet(ev => {
  const run = app.run;
  if (ev.type === 'lobby') {
    if (app.screen === 'multi') renderLobby();
  } else if (ev.type === 'joined') {
    if (run?.kind === 'multi') hud.toast(t('{name} entrou na sala', { name: ev.name }));
    if (net.role === 'host' && run?.kind === 'multi' && !run.over) {
      // entrou no meio: vai para a equipe menor
      const tdm = run.tdm,
        counts = [0, 0];
      for (const r of run.match.roster.values()) if (r.team < 2) counts[r.team]++;
      const p = net.players.get(ev.pid),
        team = tdm ? (counts[0] <= counts[1] ? 0 : 1) : 30 + run.match.roster.size;
      p.team = team;
      const entry = { id: ev.pid, name: p.name, team, cls: p.cls, level: p.level, paint: p.paint };
      run.match.join(entry);
      sendTo(ev.pid, { t: 'start', settings: net.matchSettings, roster: [...run.match.roster.values()].map(r => ({ ...r })), m: run.match.snapshot() });
    }
  } else if (ev.type === 'left') {
    if (run?.kind === 'multi') {
      run.sync?.playerLeft(ev.pid);
      if (ev.name) hud.toast(t('{name} saiu da sala', { name: ev.name }));
    }
  } else if (ev.type === 'hostLeft') {
    const wasPlaying = run?.kind === 'multi';
    endRun(true);
    if (wasPlaying) showResults(t('A sala acabou'), [el('p', '', {}, t('O anfitrião saiu do jogo. Crie uma sala nova ou entre em outra.'))], null, [['btn', t('Menu principal'), () => show('menu')]]);
    else {
      $('mpStatus').textContent = t('O anfitrião saiu do jogo. Crie uma sala nova ou entre em outra.');
      renderLobby();
    }
  } else if (ev.type === 'msg') {
    const m = ev.m;
    if (m.t === 'start' && net.role === 'client') {
      const roster = m.roster;
      beginArena({ kind: 'multi', settings: m.settings, roster, myId: net.pid, authority: false, snapshot: m.m });
    } else run?.sync?.onMessage(ev.from, m);
  }
});

/* ---------- a partida de fundo do menu ---------- */
function startDemo() {
  const def = ARENAS[Math.floor(Math.random() * ARENAS.length)],
    map = buildMap(def),
    world = createWorld({ map, fx: createFx(), sound: () => {} });
  const match = createMatch(world, { mode: 'dm', scoreLimit: 999, timeLimit: 99999 });
  world.rules = match;
  for (const b of makeBots(6, 'veterano', null)) {
    const a = createSoldier({ ...b, kit: b.kit, bot: true });
    a.ai = createBrain({ difficulty: 'veterano', profile: brainProfile(a) });
    world.add(a);
    match.join(a);
    match.respawn(a);
  }
  for (const m of map.markers) if (m.ch === 'h' || m.ch === 'a') world.addPickup(m.ch, m.x, m.y);
  app.demo = { world, map, follow: world.actors[0], switchT: 8 };
  renderer.setMap(map);
  renderer.snap(app.demo.follow);
}

/* ---------- laço ---------- */
function step(dt) {
  app.time += dt;
  const run = app.run;
  if (!run) {
    if (app.demo) app.demo.world.step(dt);
    input.sample(null);
    return;
  }
  if (app.paused) return;
  const me = run.me,
    world = run.world;
  const inp = input.sample(me);
  if (app.screen === null && me.alive) me.input = inp;
  else me.input = { ...blankInput(), aimX: me.input.aimX, aimY: me.input.aimY };
  world.step(dt);
  run.sync?.tick(dt);
  if (me.alive) run.classTime[me.cls] = (run.classTime[me.cls] || 0) + dt;
  run.playTime += dt;
  if (run.kind !== 'story' && !me.alive && !run.over && me.deadT >= RESPAWN_SECONDS && app.screen === null) respawnMe(run);
  handleEvents(run);
}
function handleEvents(run) {
  const world = run.world,
    me = run.me;
  for (const ev of world.events) {
    if (ev.type === 'hurt') {
      if (ev.by === me.id && ev.victim !== me.id) {
        app.hitT = 0.14;
        worldSound(ev.head ? 'headshot' : 'hit');
        if (profile.settings.damageNumbers) renderer.float(ev.x, ev.y - 6, String(Math.round(ev.amount)), ev.head ? '#ffd24a' : '#ffffff');
      } else if (ev.victim === me.id) {
        worldSound('hurt');
        if (profile.settings.shake) renderer.shake(Math.min(6, ev.amount / 6));
        document.body.classList.add('hurt');
        setTimeout(() => document.body.classList.remove('hurt'), 120);
      }
    } else if (ev.type === 'kill') {
      const by = world.byId.get(ev.by);
      if ((ev.by === me.id || by?.owner === me.id) && ev.victim !== me.id) {
        app.killT = 0.3;
        worldSound('kill');
      }
      if (ev.victim === me.id) hud.toast(t('Você caiu'), 'bad');
    } else if (ev.type === 'shake') {
      if (profile.settings.shake) {
        const d = Math.hypot(ev.x - me.x, ev.y - me.y);
        renderer.shake(Math.max(0, ev.amount * (1 - d / 900)));
      }
    } else if (ev.type === 'recoil') {
      if (profile.settings.shake) renderer.shake(ev.amount * 0.12);
    } else if (ev.type === 'radio') {
      hud.radio(ev.speaker, ev.text);
      worldSound('radio');
    } else if (ev.type === 'checkpoint') {
      hud.toast(t('Ponto de controle'), 'good');
      worldSound('checkpoint');
    } else if (ev.type === 'boss') hud.toast(ev.name, 'bad');
    else if (ev.type === 'failed') hud.toast(ev.text, 'bad');
    else if (ev.type === 'objective') hud.toast(t('Proteja a nave até ela decolar!'), 'good');
    else if (ev.type === 'pickup' && ev.actor === me.id) hud.toast(ev.kind === 'a' || ev.kind === 'as' ? t('Munição') : t('Vida'), 'good');
  }
  world.events.length = 0;
}

let lastFrame = performance.now();
function frame() {
  const now = performance.now(),
    dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  // teclas de interface
  if (input.take('pause')) {
    if (app.run && !app.run.over && (app.screen === null || app.screen === 'pause')) togglePause();
  }
  const run = app.run;
  if (!run) {
    const demo = app.demo;
    if (demo) {
      demo.switchT -= dt;
      if (demo.switchT <= 0 || !demo.follow.alive) {
        const alive = demo.world.actors.filter(a => a.alive);
        if (alive.length) demo.follow = alive[Math.floor(Math.random() * alive.length)];
        demo.switchT = 8;
      }
      renderer.follow(demo.follow, demo.follow.x + demo.follow.face * 100, demo.follow.y - 30, dt);
      renderer.render(demo.world, { time: app.time, dt, meId: null, labels: true, myTeam: -1 });
    }
    cross.hidden = true;
    return;
  }
  const me = run.me,
    world = run.world;
  renderer.follow(me, me.input.aimX, me.input.aimY, dt, me.cls === 'atirador');
  renderer.render(world, {
    time: app.time,
    dt,
    meId: me.id,
    labels: run.kind !== 'story',
    teams: run.tdm,
    myTeam: me.team,
    extras: run.kind === 'story' ? (ctx, cam, view) => drawStoryExtras(ctx, run, view) : null
  });
  const boss = run.mission?.boss?.ai?.active && run.mission.boss.alive ? run.mission.boss : null;
  hud.update({
    me,
    dt,
    mode: run.kind,
    match: run.match,
    mission: run.mission,
    boss,
    level: classLevel(me.cls),
    respawnIn: me.alive || run.over ? null : run.kind === 'story' ? 1 : Math.max(0, RESPAWN_SECONDS - me.deadT),
    nearConsole: run.mission?.near && me.alive
  });
  const showBoard = app.screen === null && input.held('board') && run.match;
  hud.board(!!showBoard, run.match, me.id);
  // mira
  const c = input.cursor();
  cross.hidden = !(c && app.screen === null && me.alive);
  if (!cross.hidden) {
    const ws = me.weapons[me.slot],
      gap = 6 + Math.min(26, (ws?.def.spread || 0) * 160 * (me.crouch ? ws.def.crouch : 1) * (me.onGround ? 1 : 1.45));
    cross.style.transform = `translate(${c.x}px, ${c.y}px)`;
    cross.style.setProperty('--gap', `${gap}px`);
    cross.classList.toggle('hit', app.hitT > 0);
    cross.classList.toggle('kill', app.killT > 0);
    cross.classList.toggle('reload', !!(ws && ws.reload > 0));
  }
  app.hitT -= dt;
  app.killT -= dt;
  profile.stats.playSeconds += dt;
}

/** Saída e painel da história, desenhados no mapa. */
function drawStoryExtras(ctx, run, view) {
  const ms = run.mission,
    time = app.time;
  if (ms.exit) {
    const { x, y } = ms.exit;
    ctx.fillStyle = 'rgba(95,242,255,0.18)';
    ctx.fillRect(x - 30, y - 90, 60, 90);
    ctx.strokeStyle = '#5ff2ff';
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 30, y - 90, 60, 90);
    ctx.fillStyle = '#5ff2ff';
    ctx.font = '700 14px Chakra Petch, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t('SAÍDA'), x, y - 98 - Math.abs(Math.sin(time * 3)) * 6);
  }
  if (ms.console) {
    const { x, y } = ms.console;
    ctx.fillStyle = '#3a3f55';
    ctx.fillRect(x - 16, y - 40, 32, 40);
    ctx.fillStyle = ms.progress > 0 ? '#5aff9a' : Math.floor(time * 3) % 2 ? '#ffb03a' : '#7a5a2a';
    ctx.fillRect(x - 11, y - 34, 22, 12);
    if (ms.progress > 0) {
      ctx.strokeStyle = '#5aff9a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y - 64, 14, -Math.PI / 2, -Math.PI / 2 + (ms.progress / ms.mission.objective.seconds) * Math.PI * 2);
      ctx.stroke();
    }
  }
}

const loop = createLoop({ update: step, render: frame, step: 1 / 120 });

/* ---------- começo ---------- */
export function boot() {
  try {
    startDemo();
  } catch (e) {
    reportError(e, { stage: 'partida de fundo' });
  }
  loop.start();
  show('menu');
  // atalho de teste: ?modo=bots | historia | multi
  const mode = new URLSearchParams(location.search).get('modo');
  if (mode === 'bots') show('skirmish');
  else if (mode === 'historia') show('story');
  else if (mode === 'multi') openMulti();
  window.__brigada = { app, profile, net, renderer };
}
