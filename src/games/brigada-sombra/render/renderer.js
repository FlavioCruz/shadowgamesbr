/**
 * Desenha a partida num canvas 2D: o fundo em camadas com parallax (backdrop.js), os blocos do mapa
 * pintados com material (tileset.js), ácido brilhando com bolhas, caixas, a sombra de cada um no chão,
 * soldados e inimigos, projéteis, efeitos, a iluminação (lighting.js: escuridão do lugar que as luzes
 * abrem), o clima (weather.js), a correção de cor e a vinheta, nomes e barras de vida, os números de dano.
 * A câmera segue o jogador e olha um pouco para onde ele mira (o Atirador enxerga mais longe).
 */
import { TILE, SOLID, PLATFORM, SPIKES, ACID, cellAt } from '../core/tiles.js';
import { themeOf } from './themes.js';
import { drawSoldier, drawDrone, drawCrawler, drawTurret, drawProp, drawDrill, drawCore, drawPickup, drawProjectile } from './sprites.js';
import { TEAMS } from '../config/classes.js';
import { paintMap } from './tileset.js';
import { buildBackdrop, drawBackdrop } from './backdrop.js';
import { createLighting, withAlpha } from './lighting.js';
import { createWeather } from './weather.js';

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
    backdrop = null,
    weather = null,
    staticLights = [],
    acid = [],
    rails = new Map();
  const lighting = createLighting();
  const steps = new Map(); // id → tempo até a próxima poeira de passo
  let vignette = null;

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
    const painted = paintMap(m, theme);
    tiles = painted.canvas;
    staticLights = painted.lights;
    acid = [];
    for (let cy = 0; cy < m.h; cy++) for (let cx = 0; cx < m.w; cx++) if (m.cells[cy * m.w + cx] === ACID) acid.push([cx * TILE, cy * TILE, cellAt(m, cx, cy - 1) !== ACID]);
    backdrop = buildBackdrop(theme);
    weather = createWeather(theme);
    floats.length = 0;
    rails.clear();
    steps.clear();
  }

  /** O chão (y do topo do bloco) logo abaixo de (x, y), até 200 px; null se não tiver. */
  function groundBelow(x, y) {
    const cx = Math.floor(x / TILE);
    for (let cy = Math.floor((y - 2) / TILE); cy < Math.floor((y + 200) / TILE); cy++) {
      const c = cellAt(map, cx, cy);
      if (c === SOLID || c === PLATFORM) return Math.max(y, cy * TILE);
    }
    return null;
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
    ctx.setTransform(view.scale, 0, 0, view.scale, 0, 0);
    // fundo em camadas
    drawBackdrop(ctx, backdrop, cam, view, map, time);
    ctx.translate(-Math.round((cam.x + cam.sx) * 2) / 2, -Math.round((cam.y + cam.sy) * 2) / 2);
    // blocos
    const sx = Math.max(0, Math.floor(cam.x)),
      sy = Math.max(0, Math.floor(cam.y)),
      sw = Math.min(map.pw - sx, Math.ceil(view.w) + 2),
      sh = Math.min(map.ph - sy, Math.ceil(view.h) + 2);
    if (sw > 0 && sh > 0) ctx.drawImage(tiles, sx, sy, sw, sh, sx, sy, sw, sh);
    // ácido: corpo com degradê, superfície ondulando, bolhas e brilho
    for (const [x, y, surface] of acid) {
      if (x + TILE < cam.x || x > cam.x + view.w || y > cam.y + view.h + 40 || y + TILE < cam.y) continue;
      const top = surface ? y + 9 + Math.sin(time * 3 + x * 0.1) * 2 : y;
      const gr = ctx.createLinearGradient(0, top, 0, y + TILE);
      gr.addColorStop(0, '#6fe84a');
      gr.addColorStop(1, '#1f6a1a');
      ctx.fillStyle = gr;
      ctx.fillRect(x, top, TILE, y + TILE - top);
      if (surface) {
        ctx.fillStyle = '#d4ff9a';
        ctx.fillRect(x, top - 1, TILE, 2);
        for (let b = 0; b < 2; b++) {
          const t = (time * 0.7 + (x * 0.013 + b * 0.5)) % 1;
          const bx = x + ((x * 7 + b * 13) % 26) + 3;
          ctx.fillStyle = `rgba(220,255,170,${0.7 * (1 - t)})`;
          ctx.beginPath();
          ctx.arc(bx, top + 14 - t * 14, 1.5 + t * 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        if ((x / TILE) % 3 === 0) lighting.add(x + TILE / 2, top, 90, '#9cff5a', 0.55 + Math.sin(time * 2 + x) * 0.08);
      }
    }
    o.extras?.(ctx, cam, view);
    // caixas
    for (const p of world.pickups) if (p.active) drawPickup(ctx, p, time);
    // sombra no chão (some com a altura) e poeira de quem corre
    for (const a of world.actors) {
      if (!a.alive || a.x < cam.x - 100 || a.x > cam.x + view.w + 100) continue;
      if (a.kind === 'drone' || (a.kind === 'turret' && a.ceiling)) continue;
      const gy = groundBelow(a.x, a.y);
      if (gy == null) continue;
      const hgt = gy - a.y;
      const k = Math.max(0, 1 - hgt / 160);
      if (k <= 0) continue;
      ctx.fillStyle = `rgba(0,0,0,${0.35 * k})`;
      ctx.beginPath();
      ctx.ellipse(a.x, gy - 1, (a.w * 0.55 + 4) * (0.6 + 0.4 * k), 3.5 * k + 1, 0, 0, Math.PI * 2);
      ctx.fill();
      if (a.kind === 'soldier' && a.onGround && Math.abs(a.vx) > 120) {
        const t = (steps.get(a.id) || 0) - o.dt;
        if (t <= 0) {
          world.fx.step?.(a.x - Math.sign(a.vx) * 6, a.y, theme.material === 'sandstone' ? 'rgba(230,180,120,0.45)' : 'rgba(170,170,180,0.35)');
          steps.set(a.id, 0.12);
        } else steps.set(a.id, t);
      }
    }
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
    // luzes: as fixas do mapa (algumas tremulam), projéteis, efeitos, jogador e olhos dos Xarn
    for (const l of staticLights) {
      if (l.x < cam.x - 200 || l.x > cam.x + view.w + 200 || l.y < cam.y - 200 || l.y > cam.y + view.h + 200) continue;
      let i = l.i;
      if (l.flicker === 1) i *= 0.8 + 0.2 * Math.sin(time * 2.2 + l.x);
      else if (l.flicker === 2) i *= Math.sin(time * 3 + l.x) > 0 ? 1 : 0.4;
      else if (l.flicker === 3) i *= Math.random() < 0.08 ? 0.15 : 1;
      lighting.add(l.x, l.y + (l.cone ? 26 : 0), l.r, l.color, i);
    }
    for (const p of world.projectiles) {
      const k = p.def.kind;
      lighting.add(p.x, p.y, k === 'rocket' || k === 'plasma' || k === 'flare' ? 110 : k === 'flame' ? 70 : 46, p.def.color || '#ffe08a', k === 'bullet' ? 0.35 : 0.8);
    }
    world.fx.lights?.((x, y, r, c, i) => lighting.add(x, y, r, c, i));
    for (const a of world.actors) {
      if (!a.alive) continue;
      if (a.id === o.meId) lighting.add(a.x, a.y - a.h / 2, 170, '#fff2dc', 0.55);
      else if (a.team === 2 || a.kind === 'drone' || a.kind === 'crawler') lighting.add(a.x, a.y - a.h * 0.75, 40, '#ff5adc', 0.45);
      if (a.jetting) lighting.add(a.x, a.y - 10, 70, '#ffb347', 0.7);
      if (a.status?.shield > 0) lighting.add(a.x, a.y - a.h / 2, 70, '#5ad3ff', 0.5);
    }
    for (const p of world.pickups) if (p.active) lighting.add(p.x, p.y - 10, 60, p.kind === 'h' || p.kind === 'hs' ? '#5aff9a' : '#ffd27a', 0.45);
    lighting.render(ctx, view, cam, theme, time);
    // clima (na tela), correção de cor e vinheta
    ctx.save();
    ctx.setTransform(view.scale, 0, 0, view.scale, 0, 0);
    weather.draw(ctx, view, cam, time, o.dt);
    if (theme.grade) {
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = theme.grade;
      ctx.fillRect(0, 0, view.w, view.h);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (!vignette || vignette.w !== Math.round(view.w) || vignette.h !== Math.round(view.h)) {
      const c = document.createElement('canvas');
      c.width = Math.round(view.w);
      c.height = Math.round(view.h);
      const vg = c.getContext('2d');
      const gr = vg.createRadialGradient(c.width / 2, c.height / 2, Math.min(c.width, c.height) * 0.35, c.width / 2, c.height / 2, Math.max(c.width, c.height) * 0.75);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(1, 'rgba(0,0,0,0.45)');
      vg.fillStyle = gr;
      vg.fillRect(0, 0, c.width, c.height);
      vignette = { canvas: c, w: c.width, h: c.height };
    }
    ctx.drawImage(vignette.canvas, 0, 0);
    ctx.restore();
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
