/**
 * A "máquina de fliperama": liga tela, controles, som, save e telas a um jogo e cuida do ciclo
 * menu → jogo ⇄ pausa → fim de jogo. Cada jogo só descreve as próprias regras.
 *
 * Um jogo é um objeto com:
 *   slug       identificador (também a chave do save)
 *   view       { width, height, adaptive? } tamanho lógico da tela (ver screen.js)
 *   help       linhas de ajuda dos controles, para o menu
 *   foes       ids dos inimigos que aparecem (factions.js), para o menu
 *   touch      botões de toque (ver touch.js)
 *   background cor de fundo do canvas
 *   createRun(env) → partida: { update(dt), render(ctx, time), hud(), over, score }
 *     env = { fighter, view, input, audio, sprites, banner }
 */
import './arcade.css';
import { createLoop } from './loop.js';
import { startTelemetry, frameMeter } from '../telemetry.js';
import { createScreen } from './screen.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createStore, recordScore, bestScore } from './storage.js';
import { createSprites } from './sprites.js';
import { createStarfield } from './effects.js';
import { createTouchControls, watchTouchDevice } from './touch.js';
import { createArcadeUi } from './ui.js';
import { FIGHTERS, fighterById } from './fighters.js';

const SAVE_VERSION = 1;
const storeKey = slug => `arcade.${slug}`;

/** Jogo que mudou de nome (game.legacySlugs): os recordes guardados com o nome antigo vêm para o novo. */
function adoptLegacyScores(game) {
  try {
    if (localStorage.getItem(storeKey(game.slug)) !== null) return;
    const legacy = (game.legacySlugs || []).map(slug => localStorage.getItem(storeKey(slug))).find(Boolean);
    if (legacy) localStorage.setItem(storeKey(game.slug), legacy);
  } catch {
    // sem acesso ao localStorage: começa sem recordes
  }
}
const MENU_STAR_DRIFT = 18; // unidades/s que o céu do menu rola
const RESTART_GUARD_MS = 900; // logo depois de morrer, um Espaço ainda apertado não recomeça o jogo

export function startArcade(game) {
  startTelemetry({ game: game.slug });
  const root = document.getElementById('arcade');
  const meter = frameMeter({ game: game.slug });
  let lastFrame = performance.now();
  adoptLegacyScores(game);
  const store = createStore(storeKey(game.slug), SAVE_VERSION, { fighter: FIGHTERS[0].id, scores: [] }),
    settings = createStore('arcade.settings', SAVE_VERSION, { muted: false }),
    audio = createAudio(settings),
    input = createInput();
  let mode = 'menu',
    run = null,
    time = 0,
    overSince = 0;

  const ui = createArcadeUi(root, {
    game,
    store,
    audio,
    handlers: { play: startRun, resume: resume, menu: showMenu, pause: pauseRun, mute: toggleMute }
  });
  const screen = createScreen({ canvas: ui.canvas, stage: ui.stage, container: ui.stageWrap, ...game.view }),
    sprites = createSprites(screen.view),
    menuSky = createStarfield({ count: 160, seed: 3 });
  createTouchControls(ui.touchArea, input, game.touch);
  watchTouchDevice(root);

  const fighter = () => fighterById(store.get().fighter);

  function setMode(next) {
    mode = next;
    input.setCaptureKeys(next === 'play');
    input.releaseAll();
    ui.show(next);
  }

  function startRun() {
    if (mode === 'over' && performance.now() - overSince < RESTART_GUARD_MS) return;
    audio.unlock();
    ui.hud.reset();
    run = game.createRun({ fighter: fighter(), view: screen.view, input, audio, sprites, banner: ui.banner });
    audio.play('start');
    setMode('play');
  }
  function pauseRun() {
    if (mode === 'play') setMode('pause');
  }
  function resume() {
    if (mode === 'pause') setMode('play');
  }
  function showMenu() {
    ui.refreshMenu();
    setMode('menu');
  }
  function toggleMute() {
    audio.unlock();
    audio.toggleMute();
    ui.refreshMute();
  }

  function finishRun() {
    const result = recordScore(store.get().scores, { score: run.score, fighter: fighter().id, fighterName: fighter().name, at: Date.now() });
    store.update({ scores: result.scores });
    ui.showGameOver({ score: run.score, scores: result.scores, rank: result.rank });
    audio.play('gameOver');
    overSince = performance.now();
    setMode('over');
  }

  /** Teclas de controle das telas: confirmar começa, pausa alterna. */
  function handleScreenKeys() {
    if (input.take('pause')) {
      if (mode === 'play') pauseRun();
      else if (mode === 'pause') resume();
    }
    if (input.take('confirm') && ui.shouldConfirm()) {
      if (mode === 'menu' || mode === 'over') startRun();
      else if (mode === 'pause') resume();
    }
  }

  function update(dt) {
    time += dt;
    input.pollGamepads();
    handleScreenKeys();
    if (mode === 'play') {
      run.update(dt);
      if (run.over) finishRun();
    } else menuSky.scroll(0, MENU_STAR_DRIFT * dt, screen.view);
    input.endStep();
  }

  function render() {
    const now = performance.now();
    meter((now - lastFrame) / 1000);
    lastFrame = now;
    screen.beginFrame(game.background);
    if (run && mode !== 'menu') {
      run.render(screen.ctx, time);
      ui.hud.update(run.hud(), { bestSoFar: bestScore(store.get().scores), design: fighter().design });
    } else menuSky.draw(screen.ctx, screen.view, time);
  }

  // aba escondida ou janela sem foco no meio do jogo: pausa
  document.addEventListener('visibilitychange', () => document.hidden && pauseRun());
  addEventListener('blur', pauseRun);
  addEventListener('pointerdown', () => audio.unlock(), { once: true });
  addEventListener('keydown', () => audio.unlock(), { once: true });

  setMode('menu');
  createLoop({ update, render }).start();
}
