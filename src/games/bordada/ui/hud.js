/**
 * O HUD da Bordada: o estado do seu navio (casco, água no porão, tripulação, velas), o pano e a
 * velocidade, a rosa dos ventos, a recarga de cada bordo, a munição escolhida, o objetivo, a lista dos
 * navios e, num canvas por cima, os nomes e as barras dos navios e a marca de onde a bordada vai cair.
 */
import * as THREE from 'three';
import { SHOTS } from '../config/ships.js';
import { shipStatus } from '../core/ship.js';
import { t } from '../i18n.js';

const $ = id => document.getElementById(id);
export const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const SAIL_NAMES = () => [t('Velas recolhidas'), t('Meia vela'), t('Todo o pano')];

export function createHud() {
  const canvas = $('overlay');
  const ctx = canvas.getContext('2d');
  const v = new THREE.Vector3();
  const api = { onShot: null };
  $('shots').replaceChildren(
    ...SHOTS.map((s, i) => {
      const li = document.createElement('li');
      li.className = 'shot';
      li.innerHTML = `<span class="key">${i + 1}</span><b></b>`;
      li.querySelector('b').textContent = s.n;
      li.title = s.d;
      li.addEventListener('pointerdown', e => {
        e.stopPropagation();
        api.onShot?.(s.id);
      });
      return li;
    })
  );

  function update(b, me, extra) {
    if (!me) return;
    const st = shipStatus(me);
    const bar = (id, k) => ($(id).style.width = `${Math.max(0, Math.min(1, k)) * 100}%`);
    bar('hullBar', st.hull);
    bar('waterBar', st.water);
    bar('crewBar', st.crew);
    bar('sailBar', st.sails);
    $('crewText').textContent = Math.round(me.crew);
    $('shipName').textContent = me.name;
    $('waterBox').classList.toggle('alert', st.water > 0.45);
    $('sailSet').textContent = SAIL_NAMES()[Math.round(me.sail * 2)];
    $('speed').textContent = t('{n} nós', { n: (Math.abs(me.speed) * 1.94).toFixed(1) });
    $('repairing').hidden = !me.repairing;
    $('fireAboard').hidden = !me.fire.burning.size;
    // vento relativo ao navio
    const rel = b.wind[0] - me.yaw;
    $('windArrow').style.transform = `rotate(${(-rel * 180) / Math.PI + 180}deg)`;
    $('windStr').textContent = [t('brisa'), t('vento'), t('ventania')][b.wind[1] < 0.6 ? 0 : b.wind[1] < 0.95 ? 1 : 2];
    // recarga dos bordos
    for (const [side, id] of [
      [-1, 'reloadPort'],
      [1, 'reloadStbd']
    ]) {
      const left = me.reload[String(side)];
      $(id).style.width = `${(1 - left / me.reloadTime) * 100}%`;
      $(id).parentElement.classList.toggle('ready', left <= 0);
      $(id).parentElement.classList.toggle('aim', extra.side === side);
    }
    [...$('shots').children].forEach((li, i) => li.classList.toggle('on', SHOTS[i].id === extra.shot));
    $('objective').innerHTML = extra.objective || '';
    $('boardBar').hidden = !extra.boarding;
    if (extra.boarding) $('boardBar').querySelector('i').style.width = `${(1 - extra.boarding.t / 4) * 100}%`;
    // a lista dos navios
    const rows = b.ships
      .filter(s => s.alive)
      .sort((a, c) => a.team - c.team)
      .map(s => {
        const ss = shipStatus(s);
        const k = Math.max(0, 1 - ss.water) * (s.sinking ? 0 : 1);
        return `<li class="t${s.team}${s === me ? ' me' : ''}${s.struck ? ' struck' : ''}"><span>${escapeHtml(s.name)}</span><i style="width:${Math.round(k * 100)}%"></i></li>`;
      })
      .join('');
    if (rows !== api.lastRows) $('fleet').innerHTML = api.lastRows = rows;
  }

  function toast(text, kind = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.innerHTML = text;
    $('toasts').append(el);
    setTimeout(() => el.classList.add('out'), 2800);
    setTimeout(() => el.remove(), 3400);
    while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
  }
  function banner(title, sub = '') {
    const el = $('banner');
    el.querySelector('b').textContent = title;
    el.querySelector('small').textContent = sub;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }

  /** Os nomes e barras dos navios e a marca da mira. */
  function draw(camera, b, me, aim) {
    const w = (canvas.width = innerWidth),
      h = (canvas.height = innerHeight);
    ctx.clearRect(0, 0, w, h);
    const project = (x, y, z) => {
      v.set(x, y, z).project(camera);
      return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, front: v.z < 1 };
    };
    ctx.textAlign = 'center';
    for (const s of b.ships) {
      if (!s.alive || s === me) continue;
      const d = Math.hypot(s.x - camera.position.x, s.z - camera.position.z);
      if (d > 420) continue;
      const top = s.info.H * 0.5 - s.draft * 0.5;
      const p = project(s.x, s.y + top + 2, s.z);
      if (!p.front || p.x < -50 || p.x > w + 50 || p.y < 0 || p.y > h) continue;
      const friend = me && s.team === me.team;
      ctx.globalAlpha = Math.max(0.45, 1 - d / 420);
      ctx.font = '800 13px Nunito, sans-serif';
      ctx.fillStyle = '#000';
      const label = s.struck ? `${s.name} ⚐` : s.name;
      ctx.fillText(label, p.x + 1, p.y - 7);
      ctx.fillStyle = s.struck ? '#d8d8d8' : friend ? '#8fd0ff' : '#ff9a8a';
      ctx.fillText(label, p.x, p.y - 8);
      const st = shipStatus(s);
      const bw = 54;
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillRect(p.x - bw / 2 - 1, p.y - 3, bw + 2, 9);
      ctx.fillStyle = friend ? '#5ab8ff' : '#ff6a4a';
      ctx.fillRect(p.x - bw / 2, p.y - 2, bw * Math.max(0, 1 - st.water), 3);
      ctx.fillStyle = '#e8d080';
      ctx.fillRect(p.x - bw / 2, p.y + 2, bw * st.crew, 2);
      ctx.globalAlpha = 1;
    }
    // a mira: um anel na água onde a bordada cai
    if (aim && aim.point) {
      const c = project(aim.point[0], aim.point[1], aim.point[2]);
      if (c.front) {
        ctx.strokeStyle = aim.inArc ? 'rgba(255,230,160,.9)' : 'rgba(255,120,100,.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, 16, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(c.x - 22, c.y);
        ctx.lineTo(c.x - 10, c.y);
        ctx.moveTo(c.x + 10, c.y);
        ctx.lineTo(c.x + 22, c.y);
        ctx.stroke();
        if (aim.dist) {
          ctx.font = '700 11px Nunito, sans-serif';
          ctx.fillStyle = ctx.strokeStyle;
          ctx.fillText(`${Math.round(aim.dist)} m`, c.x, c.y + 22);
        }
      }
    }
  }

  return Object.assign(api, { update, draw, toast, banner });
}
