/**
 * Controles dos jogos de voxel em terceira pessoa (Fortim, Bordada): teclado e mouse (o mouse vira a
 * câmera com o ponteiro travado), controle (analógico esquerdo anda, direito olha) e toque (analógico
 * na esquerda, arrastar na direita olha, botões com data-touch="ação").
 *
 * Cada jogo passa o seu mapa de teclas (código → ação) e o do controle (botão → ação). Ações especiais:
 * 'use' é o clique esquerdo / gatilho direito / botão de usar no toque; 'alt' é o clique direito /
 * gatilho esquerdo. Cada aperto aparece uma vez em `pressed`; o que está segurado responde em `held`.
 */
const DEAD = 0.18;

export function createInput({ canvas, touchRoot, keys, pad: padMap = {}, lookScale = 1.6 }) {
  const down = new Set(),
    pressed = new Set();
  const look = { dx: 0, dy: 0 };
  const mouse = { left: false, right: false };
  const touch = { move: null, look: null };
  const pad = { buttons: new Set(), mx: 0, mz: 0, lx: 0, ly: 0 };
  let enabled = false,
    mode = 'mouse';
  const state = { sens: 1, invert: false };

  const press = action => {
    if (!down.has(action)) pressed.add(action);
    down.add(action);
  };
  addEventListener('keydown', e => {
    const action = keys[e.code];
    if (!action) return;
    if (enabled || action === 'pause') e.preventDefault();
    if (e.repeat) return;
    mode = 'mouse';
    press(action);
  });
  addEventListener('keyup', e => {
    const action = keys[e.code];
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
      pressed.add('use');
    } else if (e.button === 2) {
      mouse.right = true;
      pressed.add('alt');
    }
  });
  addEventListener('mouseup', e => {
    if (e.button === 0) mouse.left = false;
    else if (e.button === 2) mouse.right = false;
  });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('mousemove', e => {
    if (!enabled) return;
    if (locked() || mouse.right) {
      look.dx += e.movementX || 0;
      look.dy += e.movementY || 0;
    }
  });
  addEventListener(
    'wheel',
    e => {
      if (!enabled) return;
      pressed.add(e.deltaY > 0 ? 'wheelDown' : 'wheelUp');
    },
    { passive: true }
  );

  /* toque */
  if (touchRoot) {
    const stick = touchRoot.querySelector('.stick');
    const knob = stick?.querySelector('i');
    touchRoot.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' || !enabled) return;
      mode = 'touch';
      const t = e.target.closest('[data-touch]');
      if (t) {
        press(t.dataset.touch);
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
        look.dx += (e.clientX - touch.look.x) * lookScale;
        look.dy += (e.clientY - touch.look.y) * lookScale;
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
          down.delete(b.dataset.touch);
        }
    };
    touchRoot.addEventListener('pointerup', end);
    touchRoot.addEventListener('pointercancel', end);
  }

  /* controle: botões pelo número do Gamepad API (0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 Select,
     9 Start, 10 L3, 11 R3, 12-15 setas) */
  let padPrev = new Set();
  function pollPad() {
    const gp = navigator.getGamepads?.().find(g => g && g.connected);
    if (!gp) return;
    const ax = i => (Math.abs(gp.axes[i] || 0) > DEAD ? gp.axes[i] : 0);
    pad.mx = ax(0);
    pad.mz = ax(1);
    pad.lx = ax(2);
    pad.ly = ax(3);
    const now = new Set();
    for (const [i, action] of Object.entries(padMap)) if (gp.buttons[i]?.pressed) now.add(action);
    if (now.size || pad.mx || pad.mz || pad.lx || pad.ly) mode = 'pad';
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
        if (locked()) document.exitPointerLock?.();
      }
    },
    get enabled() {
      return enabled;
    },
    locked,
    /** Lê um quadro: movimento, olhar (delta), o que está segurado e o que foi apertado agora. */
    sample(dt) {
      pollPad();
      const has = a => down.has(a) || pad.buttons.has(a) || (a === 'use' && mouse.left) || (a === 'alt' && mouse.right);
      let mx = (has('right') ? 1 : 0) - (has('left') ? 1 : 0) + pad.mx;
      let mz = (has('back') ? 1 : 0) - (has('fwd') ? 1 : 0) + pad.mz;
      if (touch.move) {
        mx += touch.move.x;
        mz += touch.move.y;
      }
      const sens = 0.0024 * state.sens;
      const dYaw = -look.dx * sens - pad.lx * 2.6 * dt * state.sens,
        dPitch = -look.dy * sens * (state.invert ? -1 : 1) - pad.ly * 2 * dt * state.sens;
      look.dx = look.dy = 0;
      const out = { mx, mz, dYaw, dPitch, held: has, pressed: new Set(pressed), stick: Math.hypot(pad.mx, pad.mz) };
      pressed.clear();
      return out;
    },
    clear() {
      pressed.clear();
      look.dx = look.dy = 0;
    }
  };
}
