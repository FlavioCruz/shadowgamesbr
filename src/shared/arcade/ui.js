/**
 * Telas dos jogos de arcade (DOM): menu com a escolha do caça, placar durante o jogo, pausa e fim de
 * jogo. A página traz o título, a descrição e o link para os outros jogos; o resto é montado aqui.
 */
import { FIGHTERS, fighterStats, fighterById } from './fighters.js';
import { t, lang } from './i18n.js';
import { FACTIONS, ENEMIES } from './factions.js';
import { paintIcon } from './sprites.js';
import { bestScore } from './storage.js';
import { el, actionButton, wireActions } from '../dom.js';
import { POWERUPS, createCapsule, drawCapsule, powerupName } from './powerups.js';

const MAX_LIFE_ICONS = 5;
const formatScore = value => Math.floor(value).toLocaleString(lang);

const button = actionButton;
const isTyping = element => element && /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(element.tagName);

export function createArcadeUi(root, { game, store, audio, handlers }) {
  const stage = buildStage(root),
    menu = buildMenu(root.querySelector('#menu'), { game, store, audio, handlers }),
    pause = buildPause(root, handlers),
    over = buildGameOver(root, handlers),
    hud = buildHud(stage.hud, handlers, audio),
    overlays = { menu: menu.overlay, pause, over: over.overlay };

  return {
    ...stage,
    hud,
    /** Mostra uma das telas ('menu', 'pause', 'over') ou nenhuma ('play'). */
    show(screen) {
      for (const [name, overlay] of Object.entries(overlays)) overlay.hidden = name !== screen;
      root.dataset.screen = screen;
      overlays[screen]?.querySelector('[data-focus]')?.focus({ preventScroll: true });
    },
    banner: (text, tone = '') => showBanner(stage.banner, text, tone),
    showGameOver: summary => over.fill(summary),
    refreshMenu: () => menu.refresh(),
    refreshMute: () => root.querySelectorAll('[data-act="mute"]').forEach(b => paintMute(b, audio.muted)),
    /** Enter/Espaço fora de um botão (que já tem o próprio clique). */
    shouldConfirm: () => !isTyping(document.activeElement)
  };
}

/* ---------- palco: canvas, placar e faixa de avisos ---------- */
function buildStage(root) {
  const canvas = el('canvas', 'screen', { 'aria-label': t('Tela do jogo') }),
    hud = el('div', 'hud'),
    banner = el('div', 'banner', { 'aria-live': 'polite' }),
    stage = el('div', 'stage', {}, canvas, hud, banner),
    stageWrap = el('div', 'stage-wrap', {}, stage),
    touchArea = el('div', 'touch', { 'aria-hidden': 'true' });
  root.prepend(stageWrap, touchArea);
  return { canvas, stage, stageWrap, touchArea, hud, banner };
}

function showBanner(node, text, tone) {
  node.textContent = text;
  node.className = `banner ${tone}`;
  void node.offsetWidth; // reinicia a animação
  node.classList.add('show');
}

/* ---------- menu ---------- */
function buildMenu(overlay, { game, store, audio, handlers }) {
  const slot = overlay.querySelector('[data-slot="menu"]'),
    fighterText = el('p', 'fighter-text'),
    picker = el('div', 'fighters', { role: 'radiogroup', 'aria-label': t('Caças') }),
    scores = el('ol', 'scores-list'),
    play = button('btn-play', t('Jogar'), 'play');
  play.setAttribute('data-focus', '');

  const cards = FIGHTERS.map(fighter => {
    const art = el('canvas', 'fighter-art', { width: 96, height: 96 }),
      bars = el('div', 'bars', {}, ...fighterStats(fighter).map(stat => el('span', 'bar', { style: `--v:${stat.value}` }, el('i'), stat.label))),
      card = el('button', 'fighter', { type: 'button', role: 'radio', 'data-id': fighter.id }, art, el('b', '', {}, fighter.name), el('small', '', {}, fighter.role), bars);
    card.addEventListener('click', () => select(fighter.id));
    picker.append(card);
    return { fighter, card, art };
  });
  picker.addEventListener('keydown', event => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = FIGHTERS.findIndex(f => f.id === store.get().fighter),
      next = FIGHTERS[(index + step + FIGHTERS.length) % FIGHTERS.length];
    select(next.id);
    cards.find(c => c.fighter === next).card.focus();
  });

  function select(id) {
    store.update({ fighter: id });
    refresh();
  }
  function refresh() {
    const chosen = store.get().fighter;
    for (const { fighter, card } of cards) {
      card.setAttribute('aria-checked', String(fighter.id === chosen));
      card.tabIndex = fighter.id === chosen ? 0 : -1;
      if (fighter.id === chosen) fighterText.textContent = fighter.text;
    }
    fillScores(scores, store.get().scores);
  }

  const mute = button('btn-icon', '', 'mute');
  paintMute(mute, audio.muted);
  slot.append(
    el('h2', 'pick-title', {}, t('Escolha seu caça')),
    picker,
    fighterText,
    el('div', 'actions', {}, play, mute),
    el(
      'div',
      'info',
      {},
      el('section', 'info-box', {}, el('h3', '', {}, t('Recordes')), scores),
      el('section', 'info-box', {}, el('h3', '', {}, t('Controles')), el('ul', 'help', {}, ...game.help.map(line => el('li', '', {}, line)))),
      el('section', 'info-box', {}, el('h3', '', {}, t('Inimigos')), buildFoes(game.foes)),
      el('section', 'info-box', {}, el('h3', '', {}, t('Bônus')), buildPowerupLegend())
    )
  );
  wireButtons(overlay, handlers);
  // ícones só depois de a página medir os canvas
  requestAnimationFrame(() => {
    for (const { fighter, art } of cards) paintIcon(art, fighter.design);
    overlay.querySelectorAll('canvas[data-enemy]').forEach(c => paintIcon(c, ENEMIES[c.dataset.enemy].design, { angle: Math.PI }));
    overlay.querySelectorAll('canvas[data-powerup]').forEach(paintCapsuleIcon);
  });
  refresh();
  return { overlay, refresh };
}

function buildFoes(enemyIds) {
  const byFaction = {};
  for (const id of enemyIds) (byFaction[ENEMIES[id].faction] ||= []).push(id);
  return el(
    'div',
    'foes',
    {},
    ...Object.entries(byFaction).map(([faction, ids]) =>
      el(
        'div',
        `foe-row ${faction}`,
        {},
        el('b', '', {}, FACTIONS[faction].name),
        ...ids.map(id => el('span', 'foe', { title: ENEMIES[id].name }, el('canvas', 'foe-art', { width: 30, height: 30, 'data-enemy': id }), ENEMIES[id].name))
      )
    )
  );
}

/** Legenda das cápsulas: a cápsula desenhada (igual à do jogo) e o que ela dá. */
function buildPowerupLegend() {
  return el(
    'div',
    'powerups',
    {},
    el('p', 'mut', {}, t('Inimigos abatidos às vezes soltam cápsulas. Passe por cima para pegar:')),
    ...Object.keys(POWERUPS).map(type => el('span', 'powerup', {}, el('canvas', 'powerup-art', { width: 26, height: 26, 'data-powerup': type }), powerupName(type)))
  );
}
function paintCapsuleIcon(canvas) {
  const pixelRatio = Math.min(2, globalThis.devicePixelRatio || 1),
    size = canvas.clientWidth || 26;
  canvas.width = canvas.height = Math.round(size * pixelRatio);
  const ctx = canvas.getContext('2d');
  ctx.scale(pixelRatio, pixelRatio);
  drawCapsule(ctx, { ...createCapsule(canvas.dataset.powerup, size / 2, size / 2), r: size / 2 - 3 }, 0);
}

function fillScores(list, scores) {
  list.replaceChildren(
    ...(scores.length
      ? scores.map(entry => el('li', '', {}, el('b', '', {}, formatScore(entry.score)), ` · ${fighterLabel(entry)}`))
      : [el('li', 'empty', {}, t('Nenhum ainda. Seja o primeiro!'))])
  );
}

/** O caça de um recorde no idioma da página (recordes antigos só guardavam o nome, em português). */
const fighterLabel = entry => (entry.fighter ? fighterById(entry.fighter).name : entry.fighterName ? t(entry.fighterName) : '');

/* ---------- pausa e fim de jogo ---------- */
function overlayPanel(root, className, ...children) {
  const overlay = el('section', `overlay ${className}`, { hidden: '' }, el('div', 'panel small', {}, ...children));
  root.append(overlay);
  return overlay;
}

function buildPause(root, handlers) {
  const resume = button('btn-play', t('Continuar'), 'resume');
  resume.setAttribute('data-focus', '');
  const overlay = overlayPanel(root, 'pause', el('h2', 'over-title', {}, t('Pausa')), resume, button('btn-ghost', t('Menu'), 'menu'));
  wireButtons(overlay, handlers);
  return overlay;
}

function buildGameOver(root, handlers) {
  const points = el('b'),
    record = el('p', 'record'),
    scores = el('ol', 'scores-list'),
    again = button('btn-play', t('Jogar de novo'), 'play');
  again.setAttribute('data-focus', '');
  const overlay = overlayPanel(
    root,
    'over',
    el('h2', 'over-title', {}, t('Fim de jogo')),
    el('p', 'final', {}, t('Pontos') + ' ', points),
    record,
    scores,
    el('div', 'actions', {}, again, button('btn-ghost', t('Trocar de caça'), 'menu')),
    el('a', 'back', { href: '../' }, t('← Todos os jogos'))
  );
  wireButtons(overlay, handlers);
  return {
    overlay,
    fill({ score, scores: list, rank }) {
      points.textContent = formatScore(score);
      record.textContent = rank === 0 ? t('Novo recorde!') : rank > 0 ? t('{n}º melhor resultado', { n: rank + 1 }) : t('Recorde: {score}', { score: formatScore(bestScore(list)) });
      record.classList.toggle('new', rank === 0);
      fillScores(scores, list);
    }
  };
}

/** Botões com data-act chamam handlers[data-act]. */
const wireButtons = (container, handlers) => wireActions(container, handlers);

function paintMute(node, muted) {
  node.textContent = muted ? '🔇' : '🔊';
  node.setAttribute('aria-label', muted ? t('Ligar o som') : t('Desligar o som'));
  node.setAttribute('aria-pressed', String(muted));
}

/* ---------- placar durante o jogo ---------- */
function buildHud(container, handlers, audio) {
  const score = el('span', 'hud-score', {}, '0'),
    best = el('b', '', {}, '0'),
    items = el('div', 'hud-items'),
    lives = el('span', 'hud-lives', { 'aria-label': t('Vidas') }),
    pauseButton = button('hud-btn', 'II', 'pause'),
    mute = button('hud-btn', '', 'mute');
  pauseButton.setAttribute('aria-label', t('Pausa'));
  paintMute(mute, audio.muted);
  container.append(
    el('div', 'hud-left', {}, score, el('small', '', {}, t('Recorde') + ' ', best)),
    items,
    el('div', 'hud-right', {}, lives, pauseButton, mute)
  );
  wireButtons(container, handlers);

  const itemNodes = new Map();
  let lastLives = '',
    shownScore = '',
    shownBest = '';

  function renderItem({ id, label, value, gauge, warn }) {
    if (!itemNodes.has(id)) {
      const node = el('div', 'hud-item', {}, el('small', '', {}, label), el('span', 'value'), el('span', 'gauge', {}, el('i')));
      items.append(node);
      itemNodes.set(id, node);
    }
    const node = itemNodes.get(id);
    node.querySelector('.value').textContent = value ?? '';
    node.classList.toggle('warn', !!warn);
    node.classList.toggle('has-gauge', gauge !== undefined);
    if (gauge !== undefined) node.style.setProperty('--g', gauge.toFixed(3));
  }

  function renderLives(count, shields, design) {
    const key = `${count}|${shields}|${design.id}`;
    if (key === lastLives) return;
    lastLives = key;
    const icons = Array.from({ length: Math.min(count, MAX_LIFE_ICONS) }, () => el('canvas', 'life', { width: 16, height: 16 }));
    lives.replaceChildren(...icons, count > MAX_LIFE_ICONS ? `×${count}` : '', shields > 0 ? el('span', 'shield', { title: t('Escudo') }, '◈'.repeat(shields)) : '');
    lives.setAttribute('aria-label', t('{n} vidas', { n: count }));
    requestAnimationFrame(() => icons.forEach(icon => paintIcon(icon, design)));
  }

  return {
    update(state, { bestSoFar, design }) {
      const scoreText = formatScore(state.score),
        bestText = formatScore(Math.max(bestSoFar, state.score));
      if (scoreText !== shownScore) score.textContent = shownScore = scoreText;
      if (bestText !== shownBest) best.textContent = shownBest = bestText;
      renderLives(state.lives, state.shields, design);
      state.items.forEach(renderItem);
    },
    reset() {
      itemNodes.forEach(node => node.remove());
      itemNodes.clear();
      lastLives = '';
    }
  };
}
