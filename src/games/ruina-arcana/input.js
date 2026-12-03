/**
 * Controles: teclado e mouse (o mouse vira a câmera com o ponteiro travado; clique conjura), controle
 * (analógico esquerdo anda, direito olha, gatilho conjura) e toque (analógico na esquerda, arrastar na
 * direita olha, botões para conjurar e pular, e a barra de magias).
 *
 * Teclas: WASD anda · Espaço pula · Shift corre · 1 a 6 ou a roda escolhem a magia · clique (segurado
 * nas canalizadas) conjura · E abre o grimório na base · V troca a câmera · Tab placar · Esc pausa.
 * Nas missões com exército: Z avançar até a mira · X segurar a posição · C seguir · G delegar ao capitão.
 */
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
  Numpad1: 'slot0',
  Numpad2: 'slot1',
  Numpad3: 'slot2',
  Numpad4: 'slot3',
  Numpad5: 'slot4',
  Numpad6: 'slot5',
  KeyE: 'book',
  KeyB: 'book',
  KeyV: 'view',
  Tab: 'board',
  Escape: 'pause',
  KeyP: 'pause',
  KeyQ: 'prev',
  KeyR: 'next',
  KeyZ: 'cmdAdvance',
  KeyX: 'cmdHold',
  KeyC: 'cmdFollow',
  KeyG: 'cmdAuto'
};
const DEAD = 0.18;

export function createInput({ canvas, touchRoot }) {
  const down = new Set(),
    pressed = new Set();
  const look = { dx: 0, dy: 0 };
  const mouse = { left: false, right: false };
  const touch = { move: null, look: null, cast: false };
  const pad = { active: false, buttons: new Set(), mx: 0, mz: 0, lx: 0, ly: 0 };
  let enabled = false,
    mode = 'mouse';
  const state = { sens: 1, invert: false };

  const press = action => {
    if (!down.has(action)) pressed.add(action);
    down.add(action);
  };
  addEventListener('keydown', e => {
    const action = KEYS[e.code];
    if (!action) return;
    if (enabled || action === 'pause') e.preventDefault();
    if (e.repeat) return;
    mode = 'mouse';
    press(action);
  });
  addEventListener('keyup', e => {
    const action = KEYS[e.code];
    if (action) down.delete(action);
  });
  addEventListener('blur', () => {
    down.clear();
    mouse.left = mouse.right = false;
  });
  const locked = () => document.pointerLockElement === canvas;
  canvas.addEventListener('mousedown', e => {
    if (!enabled) return;
    mode = 'mouse';
    if (!locked()) {
      try {
        const r = canvas.requestPointerLock?.();
        r?.catch?.(() => {});
      } catch {
        /* sem trava de ponteiro: segue com o arrastar */
      }
    }
    if (e.button === 0) {
      mouse.left = true;
      pressed.add('cast');
    } else if (e.button === 2) mouse.right = true;
  });
  addEventListener('mouseup', e => {
    if (e.button === 0) mouse.left = false;
    else if (e.button === 2) mouse.right = false;
  });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('mousemove', e => {
    if (!enabled) return;
    if (locked() || mouse.left || mouse.right) {
      look.dx += e.movementX || 0;
      look.dy += e.movementY || 0;
    }
  });
  addEventListener(
    'wheel',
    e => {
      if (!enabled) return;
      pressed.add(e.deltaY > 0 ? 'next' : 'prev');
    },
    { passive: true }
  );

  /* toque: analógico à esquerda, olhar arrastando à direita */
  if (touchRoot) {
    const stick = touchRoot.querySelector('.stick');
    const knob = stick?.querySelector('i');
    touchRoot.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' || !enabled) return;
      mode = 'touch';
      const t = e.target.closest('[data-touch]');
      if (t) {
        const what = t.dataset.touch;
        if (what === 'cast') {
          touch.cast = true;
          pressed.add('cast');
        } else press(what);
        t.classList.add('on');
        t.dataset.pid = e.pointerId;
        return;
      }
      if (e.clientX < innerWidth * 0.42 && !touch.move) {
        touch.move = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 };
        if (stick) {
          stick.hidden = false;
          stick.style.left = e.clientX + 'px';
          stick.style.top = e.clientY + 'px';
        }
      } else if (!touch.look) touch.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try {
        touchRoot.setPointerCapture(e.pointerId);
      } catch {
        /* alguns navegadores recusam: tudo bem */
      }
    });
    touchRoot.addEventListener('pointermove', e => {
      if (touch.move?.id === e.pointerId) {
        const dx = e.clientX - touch.move.x0,
          dy = e.clientY - touch.move.y0;
        const l = Math.hypot(dx, dy),
          max = 46;
        const k = l > max ? max / l : 1;
        touch.move.x = (dx * k) / max;
        touch.move.y = (dy * k) / max;
        if (knob) knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      } else if (touch.look?.id === e.pointerId) {
        look.dx += (e.clientX - touch.look.x) * 1.6;
        look.dy += (e.clientY - touch.look.y) * 1.6;
        touch.look.x = e.clientX;
        touch.look.y = e.clientY;
      }
    });
    const end = e => {
      if (touch.move?.id === e.pointerId) {
        touch.move = null;
        if (stick) stick.hidden = true;
        if (knob) knob.style.transform = '';
      }
      if (touch.look?.id === e.pointerId) touch.look = null;
      for (const b of touchRoot.querySelectorAll('[data-touch].on'))
        if (b.dataset.pid == e.pointerId) {
          b.classList.remove('on');
          if (b.dataset.touch === 'cast') touch.cast = false;
          else down.delete(b.dataset.touch);
        }
    };
    touchRoot.addEventListener('pointerup', end);
    touchRoot.addEventListener('pointercancel', end);
  }

  /* controle */
  let padPrev = new Set();
  function pollPad() {
    const gp = navigator.getGamepads?.().find(g => g && g.connected);
    if (!gp) return;
    const ax = i => (Math.abs(gp.axes[i] || 0) > DEAD ? gp.axes[i] : 0);
    const btn = i => !!gp.buttons[i]?.pressed;
    pad.mx = ax(0);
    pad.mz = ax(1);
    pad.lx = ax(2);
    pad.ly = ax(3);
    const now = new Set();
    if (btn(0)) now.add('jump');
    if (btn(7) || btn(6)) now.add('cast');
    if (btn(4)) now.add('prev');
    if (btn(5)) now.add('next');
    if (btn(10)) now.add('sprint');
    if (btn(3)) now.add('book');
    if (btn(1)) now.add('view');
    if (btn(9)) now.add('pause');
    if (btn(8)) now.add('board');
    if (btn(12)) now.add('cmdAdvance');
    if (btn(13)) now.add('cmdHold');
    if (btn(14)) now.add('cmdFollow');
    if (btn(15)) now.add('cmdAuto');
    if (now.size || pad.mx || pad.mz || pad.lx || pad.ly) {
      pad.active = true;
      mode = 'pad';
    }
    for (const b of now) if (!padPrev.has(b)) pressed.add(b);
    pad.buttons = now;
    padPrev = now;
  }

  return {
    state,
    get mode() {
      return mode;
    },
    enable(on) {
      enabled = on;
      if (!on) {
        down.clear();
        mouse.left = mouse.right = false;
        touch.cast = false;
        if (locked()) document.exitPointerLock?.();
      }
    },
    get enabled() {
      return enabled;
    },
    locked,
    /** Lê um quadro: movimento, olhar (delta), botões; cada aperto conta uma vez. */
    sample(dt) {
      pollPad();
      const has = a => down.has(a) || pad.buttons.has(a);
      let mx = (has('right') ? 1 : 0) - (has('left') ? 1 : 0) + pad.mx;
      let mz = (has('back') ? 1 : 0) - (has('fwd') ? 1 : 0) + pad.mz;
      if (touch.move) {
        mx += touch.move.x;
        mz += touch.move.y;
      }
      const sens = 0.0024 * state.sens;
      let dYaw = -look.dx * sens - pad.lx * 2.6 * dt * state.sens,
        dPitch = -look.dy * sens * (state.invert ? -1 : 1) - pad.ly * 2 * dt * state.sens;
      look.dx = look.dy = 0;
      const out = {
        mx,
        mz,
        dYaw,
        dPitch,
        jump: has('jump'),
        sprint: has('sprint') || Math.hypot(pad.mx, pad.mz) > 0.92,
        cast: mouse.left || touch.cast || pad.buttons.has('cast'),
        castStart: pressed.has('cast'),
        zoom: mouse.right,
        pressed: new Set(pressed)
      };
      pressed.clear();
      return out;
    },
    clear() {
      pressed.clear();
      look.dx = look.dy = 0;
    }
  };
}
