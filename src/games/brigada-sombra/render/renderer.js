/**
 * Desenha a partida num canvas 2D: céu e silhuetas com parallax, os blocos do mapa (pré-desenhados numa
 * imagem só), ácido animado, caixas, soldados e inimigos, projéteis, efeitos, nomes e barras de vida, os
 * números de dano e a mira. A câmera segue o jogador e olha um pouco para onde ele mira (o Atirador
 * enxerga mais longe).
 */
import { TILE, SOLID, PLATFORM, SPIKES, ACID, cellAt } from '../core/tiles.js';
import { themeOf } from './themes.js';
import { drawSoldier, drawDrone, drawCrawler, drawTurret, drawProp, drawDrill, drawCore, drawPickup, drawProjectile } from './sprites.js';
import { TEAMS } from '../config/classes.js';

export const VIEW_H = 600;
const MIN_W = 720;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { w: 960, h: VIEW_H, scale: 1 };
  const cam = { x: 0, y: 0, shake: 0, sx: 0, sy: 0 };
  const floats = [];
  let map = null,
    theme = null,
    tiles = null,
    layers = null,
    acid = [],
    rails = new Map();

  function resize() {
    const r = canvas.getBoundingClientRect(),
      dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(2, Math.round(r.width * dpr));
    canvas.height = Math.max(2, Math.round(r.height * dpr));
    view.scale = canvas.height / VIEW_H;
    view.w = canvas.width / view.scale;
    view.h = VIEW_H;
    if (view.w < MIN_W) {
      view.scale = canvas.width / MIN_W;
      view.w = MIN_W;
      view.h = canvas.height / view.scale;
    }
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  /* ---------- o mapa pré-desenhado ---------- */
  function setMap(m) {
    map = m;
    theme = themeOf(m.theme);
    tiles = document.createElement('canvas');
    tiles.width = m.pw;
    tiles.height = m.ph;
    const g = tiles.getContext('2d');
    acid = [];
    const hash = (x, y) => {
      let h = (x * 374761393 + y * 668265263) | 0;
      h = (h ^ (h >>> 13)) * 1274126177;
      return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
    };
    for (let cy = 0; cy < m.h; cy++)
      for (let cx = 0; cx < m.w; cx++) {
        const k = m.cells[cy * m.w + cx],
          x = cx * TILE,
          y = cy * TILE;
        if (k === SOLID) {
          g.fillStyle = theme.rock;
          g.fillRect(x, y, TILE, TILE);
          g.fillStyle = theme.rockDark;
          for (let i = 0; i < 3; i++) {
            const r = hash(cx * 3 + i, cy);
            g.fillRect(x + r * 26, y + hash(cx, cy * 5 + i) * 26, 4 + r * 4, 3);
          }
          if (theme.grid) {
            g.strokeStyle = theme.grid;
            g.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
          }
          const up = cellAt(m, cx, cy - 1) !== SOLID,
            down = cellAt(m, cx, cy + 1) !== SOLID,
            left = cellAt(m, cx - 1, cy) !== SOLID,
            right = cellAt(m, cx + 1, cy) !== SOLID;
          g.fillStyle = 'rgba(0,0,0,0.28)';
          if (down) g.fillRect(x, y + TILE - 4, TILE, 4);
          if (left) g.fillRect(x, y, 3, TILE);
          if (right) g.fillRect(x + TILE - 3, y, 3, TILE);
          if (up && cy > 0) {
            g.fillStyle = theme.top;
            g.fillRect(x, y, TILE, 4);
            g.fillStyle = 'rgba(255,255,255,0.08)';
            g.fillRect(x, y + 4, TILE, 6);
          }
        } else if (k === PLATFORM) {
          g.fillStyle = theme.platDark;
          g.fillRect(x, y + 6, TILE, 4);
          g.fillStyle = theme.plat;
          g.fillRect(x, y, TILE, 6);
          if (cellAt(m, cx - 1, cy) !== PLATFORM) g.fillRect(x + 2, y + 6, 4, 10);
          if (cellAt(m, cx + 1, cy) !== PLATFORM) g.fillRect(x + TILE - 6, y + 6, 4, 10);
        } else if (k === SPIKES) {
          g.fillStyle = '#c9ced8';
          for (let i = 0; i < 4; i++) {
            g.beginPath();
            g.moveTo(x + i * 8, y + TILE);
            g.lineTo(x + i * 8 + 4, y + TILE * 0.45);
            g.lineTo(x + i * 8 + 8, y + TILE);
            g.fill();
          }
        } else if (k === ACID) acid.push([x, y]);
      }
    layers = [makeLayer(theme, 0.22, theme.far, 1), makeLayer(theme, 0.5, theme.near, 2)];
    floats.length = 0;
    rails.clear();
  }

  /* ---------- câmera ---------- */
  function follow(target, aimX, aimY, dt, far = false) {
    if (!map || !target) return;
    const reach = far ? 0.45 : 0.22,
      max = far ? 320 : 150;
    let ox = (aimX - target.x) * reach,
      oy = (aimY - (target.y - 30)) * reach;
    const len = Math.hypot(ox, oy);
    if (len > max) (ox *= max / len), (oy *= max / len);
    const tx = target.x + ox - view.w / 2,
      ty = target.y - 40 + oy - view.h / 2;
    const k = Math.min(1, dt * 7);
    cam.x += (tx - cam.x) * k;
    cam.y += (ty - cam.y) * k;
    clamp();
  }
  function snap(target) {
    if (!map || !target) return;
    cam.x = target.x - view.w / 2;
    cam.y = target.y - 40 - view.h / 2;
    clamp();
  }
  function clamp() {
    if (map.pw <= view.w) cam.x = (map.pw - view.w) / 2;
    else cam.x = Math.max(0, Math.min(map.pw - view.w, cam.x));
    const top = map.closedTop ? 0 : -160;
    if (map.ph - top <= view.h) cam.y = map.ph - view.h;
    else cam.y = Math.max(top, Math.min(map.ph - view.h + 40, cam.y));
  }
  const screenToWorld = (clientX, clientY) => {
    const r = canvas.getBoundingClientRect(),
      k = canvas.width / r.width / view.scale;
    return { x: cam.x + (clientX - r.left) * k, y: cam.y + (clientY - r.top) * k };
  };
  const worldToScreen = (x, y) => {
    const r = canvas.getBoundingClientRect(),
      k = r.width / canvas.width;
    return { x: r.left + (x - cam.x) * view.scale * k, y: r.top + (y - cam.y) * view.scale * k };
  };

  /* ---------- quadro ---------- */
  function render(world, o) {
    const time = o.time;
    cam.shake = Math.max(0, cam.shake - o.dt * 30);
    cam.sx = (Math.random() - 0.5) * cam.shake;
    cam.sy = (Math.random() - 0.5) * cam.shake;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // céu
    const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
    sky.addColorStop(0, theme.sky[0]);
    sky.addColorStop(1, theme.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, 0, 0);
    if (theme.stars) drawStars(ctx, view, cam, time);
    for (const l of layers) {
      const px = -((cam.x * l.par) % l.canvas.width),
        py = view.h - l.canvas.height + 40 - (cam.y - (map.ph - view.h)) * l.par * 0.5;
      for (let x = px - l.canvas.width; x < view.w; x += l.canvas.width) ctx.drawImage(l.canvas, x, py);
    }
    ctx.translate(-Math.round((cam.x + cam.sx) * 2) / 2, -Math.round((cam.y + cam.sy) * 2) / 2);
    // blocos
    const sx = Math.max(0, Math.floor(cam.x)),
      sy = Math.max(0, Math.floor(cam.y)),
      sw = Math.min(map.pw - sx, Math.ceil(view.w) + 2),
      sh = Math.min(map.ph - sy, Math.ceil(view.h) + 2);
    if (sw > 0 && sh > 0) ctx.drawImage(tiles, sx, sy, sw, sh, sx, sy, sw, sh);
    // ácido
    for (const [x, y] of acid) {
      if (x + TILE < cam.x || x > cam.x + view.w) continue;
      ctx.fillStyle = '#3fbf3a';
      ctx.fillRect(x, y + 10, TILE, TILE - 10);
      ctx.fillStyle = '#9cff5a';
      const w = Math.sin(time * 3 + x * 0.1) * 3;
      ctx.fillRect(x, y + 8 + w, TILE, 4);
    }
    o.extras?.(ctx, cam, view);
    // caixas
    for (const p of world.pickups) if (p.active) drawPickup(ctx, p, time);
    // personagens
    for (const a of world.actors) {
      if (!a.alive) continue;
      if (a.x < cam.x - 200 || a.x > cam.x + view.w + 200 || a.y < cam.y - 200 || a.y - a.h > cam.y + view.h + 100) continue;
      drawActor(a, world, o);
    }
    // projéteis (e o rastro dos trilhos que acabaram)
    const now = new Map();
    for (const p of world.projectiles) {
      drawProjectile(ctx, p, time);
      if (p.def.kind === 'rail') now.set(p.sid, p);
    }
    for (const [sid, p] of rails) if (!now.has(sid)) world.fx.beam(p.ox, p.oy, p.x, p.y, p.def.color);
    rails = new Map([...now].map(([sid, p]) => [sid, { ox: p.ox, oy: p.oy, x: p.x, y: p.y, def: p.def }]));
    world.fx.draw(ctx);
    // números
    ctx.textAlign = 'center';
    ctx.font = '700 14px Nunito, sans-serif';
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.life -= o.dt;
      f.y -= o.dt * 40;
      if (f.life <= 0) {
        floats.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.fillStyle = '#000';
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function drawActor(a, world, o) {
    const me = a.id === o.meId,
      time = o.time;
    let alpha = 1;
    if (a.status?.invis > 0) alpha = me ? 0.45 : 0.1;
    if (a.spawnT > 0 && Math.floor(time * 12) % 2) alpha *= 0.5;
    ctx.globalAlpha = alpha;
    if (a.status?.adren > 0) (ctx.shadowColor = '#ff5a3a'), (ctx.shadowBlur = 12);
    const teamColor = o.teams && a.kind === 'soldier' && a.team < 2 ? TEAMS[a.team].color : null;
    switch (a.kind) {
      case 'soldier':
        drawSoldier(ctx, a, { teamColor, time });
        break;
      case 'drone':
        drawDrone(ctx, a, time);
        break;
      case 'crawler':
        drawCrawler(ctx, a, time);
        break;
      case 'turret':
        drawTurret(ctx, a, time, '#c35cff');
        break;
      case 'deploy_turret':
        drawTurret(ctx, a, time, teamColor || '#d8c13f');
        break;
      case 'prop':
        drawProp(ctx, a, time);
        break;
      case 'drill':
        drawDrill(ctx, a, time);
        break;
      case 'core':
        drawCore(ctx, a, time);
        break;
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    const s = a.status;
    if (s?.shield > 0) {
      ctx.strokeStyle = '#9fe6ff';
      ctx.shadowColor = '#5ad3ff';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(a.x + a.face * 4, a.y - a.h / 2, a.h * 0.75, a.face > 0 ? -0.9 : Math.PI - 0.9, a.face > 0 ? 0.9 : Math.PI + 0.9);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    if (s?.emp > 0 && Math.random() < 0.5) {
      ctx.strokeStyle = '#9fe6ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const x = a.x + (Math.random() - 0.5) * a.w,
        y = a.y - Math.random() * a.h;
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 14, y + (Math.random() - 0.5) * 14);
      ctx.stroke();
    }
    if (a.spawnT > 0) {
      ctx.strokeStyle = 'rgba(159,230,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(a.x, a.y - a.h / 2, a.h * 0.7, 0, Math.PI * 2);
      ctx.stroke();
    }
    // nome e vida
    if (me || a.boss) return;
    const hidden = a.status?.invis > 0;
    if (a.kind === 'soldier' && o.labels && !hidden && !a.enemy) {
      ctx.font = '700 11px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillText(a.name, a.x + 1, a.y - a.h - 15);
      ctx.fillStyle = teamColor || (a.team === o.myTeam ? '#9fe6ff' : '#ffffff');
      ctx.fillText(a.name, a.x, a.y - a.h - 16);
    }
    if (a.hp < a.maxHp && !hidden && (a.kind !== 'prop' || a.hp < a.maxHp)) {
      const w = Math.max(24, Math.min(80, a.w * 1.1)),
        y = a.y - a.h - (a.kind === 'soldier' ? 12 : 8);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(a.x - w / 2, y, w, 4);
      ctx.fillStyle = a.team === o.myTeam ? '#5aff9a' : '#ff5a5a';
      ctx.fillRect(a.x - w / 2, y, (w * Math.max(0, a.hp)) / a.maxHp, 4);
    }
  }

  return {
    canvas,
    view,
    cam,
    setMap,
    follow,
    snap,
    render,
    screenToWorld,
    worldToScreen,
    shake(amount) {
      cam.shake = Math.min(18, cam.shake + amount);
    },
    float(x, y, text, color = '#ffffff') {
      if (floats.length < 60) floats.push({ x: x + (Math.random() - 0.5) * 10, y, text, color, life: 0.8 });
    },
    resize
  };
}

/* ---------- fundos ---------- */
function makeLayer(theme, par, color, depth) {
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 420;
  const g = c.getContext('2d');
  g.fillStyle = color;
  let seed = depth * 99 + theme.shape.length;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const H = c.height;
  if (theme.shape === 'city') {
    for (let x = 0; x < c.width; ) {
      const w = 40 + rnd() * 80,
        h = 80 + rnd() * (depth === 1 ? 220 : 140);
      g.fillStyle = color;
      g.fillRect(x, H - h, w, h);
      g.fillStyle = depth === 1 ? 'rgba(255,190,90,0.18)' : 'rgba(255,190,90,0.3)';
      for (let wy = H - h + 10; wy < H - 10; wy += 16) for (let wx = x + 6; wx < x + w - 8; wx += 12) if (rnd() < 0.3) g.fillRect(wx, wy, 5, 7);
      x += w + rnd() * 20;
    }
  } else if (theme.shape === 'mesas') {
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= c.width; x += 60) g.lineTo(x, H - (depth === 1 ? 200 : 110) - (rnd() < 0.3 ? rnd() * 120 : rnd() * 30));
    g.lineTo(c.width, H);
    g.fill();
  } else if (theme.shape === 'cave') {
    for (let x = 0; x < c.width; x += 30 + rnd() * 40) {
      const h = 40 + rnd() * 160;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 18, h);
      g.lineTo(x + 36, 0);
      g.fill();
      if (rnd() < 0.3) {
        g.fillStyle = 'rgba(95,242,255,0.25)';
        g.fillRect(x + 10, H - 30 - rnd() * 200, 6, 10);
        g.fillStyle = color;
      }
    }
    g.fillRect(0, H - 60, c.width, 60);
  } else if (theme.shape === 'ribs') {
    for (let x = 0; x < c.width; x += 150) {
      g.fillRect(x, 0, 26, H);
      g.beginPath();
      g.ellipse(x + 75, 0, 90, 120, 0, 0, Math.PI);
      g.fill();
      g.fillStyle = 'rgba(195,92,255,0.25)';
      g.fillRect(x + 8, 40, 10, H - 80);
      g.fillStyle = color;
    }
  } else if (theme.shape === 'factory') {
    for (let x = 0; x < c.width; ) {
      const w = 60 + rnd() * 90,
        h = 90 + rnd() * 160;
      g.fillRect(x, H - h, w, h);
      if (rnd() < 0.5) g.fillRect(x + w * 0.3, H - h - 60, 14, 60);
      g.fillRect(x, H - h + 30, c.width, 6);
      x += w + 10 + rnd() * 30;
    }
  } else {
    for (let x = 0; x < c.width; x += 80) {
      const h = 100 + rnd() * 200;
      g.fillRect(x, H - h, 60, h);
      g.strokeStyle = 'rgba(90,200,255,0.12)';
      g.strokeRect(x + 0.5, H - h + 0.5, 59, h);
    }
  }
  return { canvas: c, par };
}
function drawStars(ctx, view, cam, time) {
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 70; i++) {
    const x = (((i * 97.3 - cam.x * 0.05) % view.w) + view.w) % view.w,
      y = (i * 53.7) % (view.h * 0.6);
    ctx.globalAlpha = 0.3 + 0.4 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  ctx.globalAlpha = 1;
}
