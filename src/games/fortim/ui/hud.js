/**
 * O HUD do Fortim: vida, recursos, a barra dos seis itens, a hora (dia/noite e quanto falta), a vida do
 * Coração, a peça escolhida para construir (com o custo), os avisos e, num canvas por cima, as barras de
 * vida dos Ocos, os números de dano, os cristais ganhos e as setas para o Coração e para as fendas.
 */
import * as THREE from 'three';
import { RESOURCES, pieceById, BUILD_MATS, pieceCost } from '../config/blocks.js';
import { SLOTS } from '../core/sim.js';
import { t } from '../i18n.js';

const $ = id => document.getElementById(id);
export const SLOT_INFO = () => [
  { id: 'ferramenta', n: t('Ferramenta'), icon: '⛏️' },
  { id: 'construir', n: t('Construir'), icon: '🧱' },
  { id: 'besta', n: t('Besta'), icon: '🏹' },
  { id: 'martelo', n: t('Martelo'), icon: '🔨' },
  { id: 'bomba', n: t('Bomba'), icon: '💣' },
  { id: 'balde', n: t('Balde'), icon: '🪣' }
];
const fmtTime = s => {
  s = Math.max(0, Math.ceil(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const fmtN = n => (n >= 100 ? Math.floor(n) : Math.floor(n * 10) / 10).toLocaleString();
export const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function createHud() {
  const canvas = $('overlay');
  const ctx = canvas.getContext('2d');
  const floats = [];
  const v = new THREE.Vector3();
  const api = { onSlot: null };

  // barra de itens
  const slotsEl = $('slots');
  slotsEl.replaceChildren(
    ...SLOT_INFO().map((s, i) => {
      const li = document.createElement('li');
      li.className = 'slot';
      li.innerHTML = `<span class="key">${i + 1}</span><span class="icon">${s.icon}</span><b></b>`;
      li.querySelector('b').textContent = s.n;
      li.title = s.n;
      li.addEventListener('pointerdown', e => {
        e.stopPropagation();
        api.onSlot?.(i);
      });
      return li;
    })
  );
  // recursos
  const resEl = $('res');
  resEl.replaceChildren(
    ...RESOURCES.map(r => {
      const li = document.createElement('li');
      li.dataset.res = r.id;
      li.title = r.n;
      li.innerHTML = `<span>${r.icon}</span><b>0</b>`;
      li.style.setProperty('--c', r.color);
      return li;
    })
  );
  const resB = Object.fromEntries([...resEl.children].map(li => [li.dataset.res, li.querySelector('b')]));
  const lastRes = {};

  function update(sim, me, dt, free) {
    if (!me) return;
    $('hpBar').style.width = `${Math.max(0, (me.hp / me.maxHp) * 100)}%`;
    $('hpText').textContent = Math.ceil(Math.max(0, me.hp));
    [...slotsEl.children].forEach((li, i) => li.classList.toggle('on', i === me.slot));
    for (const r of RESOURCES) {
      const val = free ? '∞' : fmtN(sim.stock[r.id] || 0);
      if (lastRes[r.id] !== val) {
        if (lastRes[r.id] !== undefined && !free) {
          resB[r.id].parentElement.classList.remove('bump');
          void resB[r.id].offsetWidth;
          resB[r.id].parentElement.classList.add('bump');
        }
        lastRes[r.id] = val;
        resB[r.id].textContent = val;
      }
    }
    // hora
    const h = sim.heart;
    $('heartBar').style.width = `${Math.max(0, (h.hp / h.max) * 100)}%`;
    $('heartText').textContent = `${Math.ceil(h.hp)} / ${h.max}`;
    $('heartBox').classList.toggle('hit', h.hitT > 0);
    let phase = '',
      clock = '';
    const enemies = sim.actors.filter(a => a.type === 'enemy' && a.alive).length;
    if (sim.phase === 'day') {
      phase = t('Dia {n}', { n: sim.night + 1 });
      clock = sim.clock < 26 ? t('A noite chega em {t}', { t: fmtTime(sim.clock) }) : t('{t} até a noite', { t: fmtTime(sim.clock) });
    } else if (sim.phase === 'night') {
      phase = t('Noite {n}', { n: sim.night + 1 });
      clock = t('Onda {i} de 3 · {n} Ocos', { i: Math.max(1, sim.waveIndex), n: enemies + sim.queue.length });
    } else if (sim.phase === 'dawn') {
      phase = t('Amanhecer');
      clock = t('Noite {n} vencida', { n: sim.night });
    } else {
      phase = t('Modo livre');
      clock = enemies ? t('{n} Ocos', { n: enemies + sim.queue.length }) : t('<kbd>N</kbd> chama uma onda');
    }
    $('phase').textContent = phase;
    $('clock').innerHTML = clock;
    document.body.classList.toggle('night', sim.phase === 'night');
    // peça escolhida
    const building = SLOTS[me.slot] === 'construir';
    $('buildInfo').hidden = !building;
    if (building) {
      const piece = pieceById(me.piece);
      const mat = BUILD_MATS.find(b => b.id === me.mat);
      const ghost = me.input.ghost;
      const cost = ghost?.cost || pieceCost(piece, mat);
      $('pieceName').textContent = piece.n + (piece.mat || piece.turret ? '' : ` · ${mat.n}`);
      $('pieceCost').innerHTML = free
        ? ''
        : Object.entries(cost)
            .map(([r, n]) => {
              const res = RESOURCES.find(x => x.id === r);
              const short = (sim.stock[r] || 0) < n;
              return `<span class="${short ? 'short' : ''}">${res.icon} ${Math.ceil(n)}</span>`;
            })
            .join(' ');
      $('pieceWhy').textContent = ghost && !ghost.ok ? whyText(ghost.why) : '';
    }
  }

  function whyText(why) {
    return (
      {
        recursos: t('Falta material'),
        apoio: t('Sem apoio: precisa de algo por baixo ou de um pilar mais perto'),
        gente: t('Tem alguém no caminho'),
        ocupado: t('Lugar ocupado'),
        longe: t('Longe demais'),
        coracao: t('Muito perto do Coração'),
        bloqueada: t('Ainda não liberada')
      }[why] || ''
    );
  }
  api.whyText = whyText;

  function toast(text, kind = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.innerHTML = text;
    $('toasts').append(el);
    setTimeout(() => el.classList.add('out'), 2600);
    setTimeout(() => el.remove(), 3200);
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
  function float(p, text, color = '#fff', vy = 1.2, life = 1) {
    floats.push({ p: [...p], text, color, vy, t: life });
    if (floats.length > 60) floats.shift();
  }

  /** O canvas por cima: barras dos Ocos, números, setas. */
  function draw(camera, sim, me, dt, showRifts) {
    const w = (canvas.width = innerWidth),
      h = (canvas.height = innerHeight);
    ctx.clearRect(0, 0, w, h);
    const project = (x, y, z) => {
      v.set(x, y, z).project(camera);
      return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, front: v.z < 1 };
    };
    for (const a of sim.actors) {
      if (!a.alive || a === me || a.burrow) continue;
      const d = Math.hypot(a.x - camera.position.x, a.y - camera.position.y, a.z - camera.position.z);
      if (d > 70) continue;
      const s = project(a.x, a.y + a.h + 0.35, a.z);
      if (!s.front || s.x < 0 || s.x > w || s.y < 0 || s.y > h) continue;
      ctx.globalAlpha = Math.max(0.4, 1 - d / 70);
      if (a.type === 'player') {
        ctx.font = '800 13px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000';
        ctx.fillText(a.name, s.x + 1, s.y - 7);
        ctx.fillStyle = '#d8f0ff';
        ctx.fillText(a.name, s.x, s.y - 8);
      }
      if (a.hp < a.maxHp) {
        const bw = a.def?.boss ? 90 : Math.max(24, 44 - d * 0.35);
        ctx.fillStyle = 'rgba(0,0,0,.6)';
        ctx.fillRect(s.x - bw / 2 - 1, s.y - 4, bw + 2, 6);
        ctx.fillStyle = a.type === 'player' ? '#5ac8ff' : '#ff6a3a';
        ctx.fillRect(s.x - bw / 2, s.y - 3, (bw * Math.max(0, a.hp)) / a.maxHp, 4);
      }
      ctx.globalAlpha = 1;
    }
    // balistas danificadas
    for (const tt of sim.turrets) {
      if (tt.hp >= tt.max) continue;
      const s = project(tt.x, tt.y + 1.6, tt.z);
      if (!s.front) continue;
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillRect(s.x - 16, s.y - 3, 32, 5);
      ctx.fillStyle = '#ffd05a';
      ctx.fillRect(s.x - 15, s.y - 2, (30 * tt.hp) / tt.max, 3);
    }
    // números e cristais
    ctx.font = '800 16px Nunito, sans-serif';
    ctx.textAlign = 'center';
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.t -= dt;
      f.p[1] += f.vy * dt;
      if (f.t <= 0) {
        floats.splice(i, 1);
        continue;
      }
      const s = project(...f.p);
      if (!s.front) continue;
      ctx.globalAlpha = Math.min(1, f.t * 2);
      ctx.fillStyle = '#000';
      ctx.fillText(f.text, s.x + 1, s.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, s.x, s.y);
    }
    ctx.globalAlpha = 1;
    // setas: o Coração (quando fora da tela) e as fendas (de dia, perto da noite)
    const arrow = (x, y, z, color, label) => {
      const s = project(x, y, z);
      const pad = 46;
      let sx = s.x,
        sy = s.y;
      const off = !s.front || sx < pad || sx > w - pad || sy < pad || sy > h - pad;
      if (!off) return;
      if (!s.front) {
        sx = w - sx;
        sy = h - sy;
      }
      const cx = w / 2,
        cy = h / 2;
      const ang = Math.atan2(sy - cy, sx - cx);
      const r = Math.min(w, h) / 2 - pad;
      const ax = cx + Math.cos(ang) * r,
        ay = cy + Math.sin(ang) * r;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-8, -9);
      ctx.lineTo(-8, 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      if (label) {
        ctx.font = '800 11px Nunito, sans-serif';
        ctx.fillStyle = color;
        ctx.fillText(label, ax - Math.cos(ang) * 22, ay - Math.sin(ang) * 22 + 4);
      }
    };
    arrow(sim.heart.x, sim.heart.y + 1.5, sim.heart.z, '#7fe6ff', t('Coração'));
    if (showRifts) for (const r of sim.info.rifts) arrow(r.x, r.y + 1, r.z, '#ff7a4a', '');
  }

  return Object.assign(api, { update, draw, toast, banner, float });
}
