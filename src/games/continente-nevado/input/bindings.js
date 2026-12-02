/** Liga teclado, mouse, toque e botões da interface às ações do jogo. */
import { t } from '../i18n.js';
import { $ } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { distanceLabel } from '../core/format.js';
import { state, view } from '../game/state.js';
import { keys, input, isTouch } from './inputState.js';
import { toggleVehicle } from '../game/vehicleControl.js';
import { isLevels, isMulti } from '../config/mode.js';
import { teleport, goBase, sellAction, sellHopperAction, hardReset } from '../game/actions.js';
import { cvs } from '../render/renderer.js';
import { toggleShop } from '../ui/shop.js';
import { pause, openPause, closePause, toMainMenu, startOpen } from '../ui/pause.js';
import { openSettings, closeSettings, settingsOpen, bindSettings } from '../ui/settingsPanel.js';
import { nextMap } from '../ui/minimap.js';
import { isMuted, setMuted, unlockAudio, sfx } from '../ui/sound.js';

export function bindControls() {
  if (isTouch) document.body.classList.add('touch');
  const inShop = e => e.target && e.target.closest && e.target.closest('#shop');
  addEventListener('keydown', e => {
    if (inShop(e) && !['Escape', 'KeyB'].includes(e.code)) return;
    keys[e.code] = true;
    if (e.code === 'KeyF') input.digKey = true;
    if (e.code === 'Space') {
      input.jumpQ = true;
      e.preventDefault();
    }
    if (e.code === 'Escape') {
      // Esc: fecha a loja; senão pausa / continua (o navegador às vezes entrega o mesmo Esc
      // que soltou o mouse, que já abriu a pausa: ignora esse eco). Na tela inicial não faz nada.
      if (settingsOpen()) return void closeSettings();
      if (startOpen()) return;
      if ($('shop').classList.contains('open')) toggleShop(false);
      else if (pause.on) {
        if (performance.now() - pause.at > 300) resume();
      } else if (!document.getElementById('lvlDone')) openPause();
      return;
    }
    if (pause.on) return; // pausado: só o Esc conta
    if (e.code === 'KeyB') toggleShop();
    if (!e.repeat) {
      if (e.code === 'KeyE') toggleVehicle();
      if (e.code === 'KeyM') nextMap();
      if (e.code === 'KeyR') teleport();
      if (e.code === 'KeyH') goBase();
    }
    if (e.code.startsWith('Arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => {
    keys[e.code] = false;
    if (e.code === 'KeyF') input.digKey = false;
  });
  addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
    input.digKey = input.digMouse = input.digTouch = false;
  });
  function look(dx, dy) {
    // no veículo a câmera é fixa, em terceira pessoa (game/simulation.js: chaseCamera)
    if (state.inV) return;
    view.yaw -= dx * 0.0025;
    view.pitch = clamp(view.pitch - dy * 0.0025, -1.5, 1.5);
  }
  function tryLock() {
    if (document.body.classList.contains('touch') || input.lockFail) return;
    try {
      const p = cvs.requestPointerLock();
      if (p && p.catch)
        p.catch(() => {
          input.lockFail = true;
        });
    } catch (e) {
      input.lockFail = true;
    }
  }
  document.addEventListener('pointerlockchange', () => {
    input.locked = document.pointerLockElement === cvs;
    if (!input.locked) {
      input.digMouse = false;
      // o mouse foi solto sem ser pela loja ou por uma janela do jogo: foi o Esc do navegador → pausa
      if (!startOpen() && !$('shop').classList.contains('open') && !document.getElementById('lvlDone') && !document.getElementById('welcome') && !document.hidden) openPause();
    }
  });
  /** Continua o jogo e tenta prender o mouse de novo (se o navegador recusar, um clique na tela prende). */
  function resume() {
    closePause();
    for (const k in keys) keys[k] = false;
    if (document.body.classList.contains('touch') || input.lockFail) return;
    try {
      const p = cvs.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
    cvs.focus();
  }
  $('resumeBtn').addEventListener('click', resume);
  $('menuBtn').addEventListener('click', toMainMenu);
  // Configurações: da pausa (some a pausa enquanto o painel está aberto) e da tela inicial
  $('pauseSettings').addEventListener('click', () => {
    $('pause').hidden = true;
    openSettings(() => {
      $('pause').hidden = false;
      $('resumeBtn').focus();
    });
  });
  $('startSettings').addEventListener('click', () => openSettings(() => $('play').focus()));
  $('pauseBtn').addEventListener('click', () => openPause());
  document.addEventListener('pointerlockerror', () => {
    input.lockFail = true;
  });
  let drag = null;
  cvs.addEventListener('pointerdown', e => {
    cvs.focus();
    if (pause.on) {
      resume(); // clicar no mundo continua o jogo
      return;
    }
    if (input.locked) {
      if (e.button === 0) input.digMouse = true;
      return;
    }
    if (e.pointerType === 'mouse' && !input.lockFail) {
      tryLock();
      if (!input.lockFail) return;
    }
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    try {
      cvs.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  cvs.addEventListener('pointermove', e => {
    if (input.locked) {
      look(e.movementX || 0, e.movementY || 0);
      return;
    }
    if (!drag || drag.id !== e.pointerId) return;
    look((e.clientX - drag.x) * 1.6, (e.clientY - drag.y) * 1.6);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  const pUp = e => {
    if (e.button === 0 || e.type === 'pointercancel') input.digMouse = false;
    if (drag && drag.id === e.pointerId) drag = null;
  };
  cvs.addEventListener('pointerup', pUp);
  cvs.addEventListener('pointercancel', pUp);
  cvs.addEventListener('contextmenu', e => e.preventDefault());
  const joy = $('joy'),
    knob = $('knob');
  let joyId = null;
  const joyMove = e => {
    const r = joy.getBoundingClientRect();
    let dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2;
    const l = Math.hypot(dx, dy),
      m = 50;
    if (l > m) {
      dx *= m / l;
      dy *= m / l;
    }
    input.joyX = dx / m;
    input.joyY = dy / m;
    knob.style.transform = `translate(${dx}px,${dy}px)`;
  };
  joy.addEventListener('pointerdown', e => {
    joyId = e.pointerId;
    joy.setPointerCapture(e.pointerId);
    joyMove(e);
  });
  joy.addEventListener('pointermove', e => {
    if (e.pointerId === joyId) joyMove(e);
  });
  const joyEnd = () => {
    joyId = null;
    input.joyX = input.joyY = 0;
    knob.style.transform = '';
  };
  joy.addEventListener('pointerup', joyEnd);
  joy.addEventListener('pointercancel', joyEnd);
  const hold = (el, on, off) => {
    el.addEventListener('pointerdown', e => {
      on();
      try {
        el.setPointerCapture(e.pointerId);
      } catch (_) {}
      e.preventDefault();
    });
    ['pointerup', 'pointercancel'].forEach(v => el.addEventListener(v, off));
    el.addEventListener('contextmenu', e => e.preventDefault());
  };
  hold(
    $('digBtn'),
    () => (input.digTouch = true),
    () => (input.digTouch = false)
  );
  hold(
    $('jumpBtn'),
    () => {
      input.jumpQ = true;
      keys.Space = true;
    },
    () => {
      keys.Space = false;
    }
  );
  $('vehBtn').addEventListener('click', () => toggleVehicle());
  $('play').addEventListener('click', () => {
    $('start').hidden = true; // fica guardada: o Menu principal da pausa reabre
    toggleShop(false);
    closePause();
    state.started = true;
    tryLock();
    cvs.focus();
  });
  if (state.started) $('play').textContent = t('Continuar');
  $('shopBtn').addEventListener('click', () => toggleShop());
  $('closeShop').addEventListener('click', () => toggleShop(false));
  $('baseBtn').addEventListener('click', () => goBase());
  $('sellBtn').addEventListener('click', sellAction);
  $('hopBtn').addEventListener('click', sellHopperAction);
  $('mapBtn').addEventListener('click', nextMap);
  const muteBtn = $('muteBtn'),
    showMute = () => {
      muteBtn.textContent = isMuted() ? '🔇' : '🔊';
      muteBtn.setAttribute('aria-label', isMuted() ? t('Ligar o som') : t('Desligar o som'));
      muteBtn.setAttribute('aria-pressed', String(isMuted()));
    };
  showMute();
  bindSettings(showMute);
  muteBtn.addEventListener('click', () => {
    setMuted(!isMuted());
    unlockAudio();
    showMute();
    sfx.buy();
  });
  let armed = -1e9;
  // no modo Níveis, recomeçar apaga só o progresso dos níveis (volta ao nível 1)
  const resetLabel = isLevels() ? t('Recomeçar do nível 1') : isMulti() ? t('Recomeçar a Geleira (sala)') : t('Recomeçar do zero');
  $('reset').textContent = resetLabel;
  $('reset').addEventListener('click', () => {
    const r = $('reset');
    if (performance.now() - armed < 3000) {
      hardReset();
      r.classList.remove('arm');
      r.textContent = resetLabel;
      armed = -1e9;
      return;
    }
    armed = performance.now();
    r.classList.add('arm');
    r.textContent = isLevels() ? t('Clique de novo para voltar ao nível 1') : t('Clique de novo para apagar tudo');
    setTimeout(() => {
      r.classList.remove('arm');
      r.textContent = resetLabel;
    }, 3000);
  });
}
