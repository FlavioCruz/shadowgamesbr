/**
 * O HUD: vida e mana, a barra das seis magias (com a recarga e a falta de mana), o objetivo, a barra do
 * chefe, a lista de abates, os avisos, as falas pelo rádio, o placar (Tab) e, num canvas por cima, as
 * plaquinhas de vida dos inimigos, os números de dano e a seta do objetivo.
 */
import * as THREE from 'three';
import { spellById, schoolById } from '../config/spells.js';
import { t } from '../i18n.js';

const $ = id => document.getElementById(id);
const hex = c => '#' + c.toString(16).padStart(6, '0');

export function createHud() {
  const slotsEl = $('slots');
  const canvas = $('overlay');
  const ctx = canvas.getContext('2d');
  let slotKey = '';
  const floats = [];
  const radioQueue = [];
  let radioT = 0;
  const v = new THREE.Vector3();

  function buildSlots(a) {
    const key = a.spells.join(',');
    if (key === slotKey) return;
    slotKey = key;
    slotsEl.replaceChildren(
      ...a.spells.map((id, i) => {
        const s = spellById(id);
        const li = document.createElement('li');
        li.className = 'slot';
        li.dataset.slot = i;
        li.style.color = hex(schoolById(s.school).color);
        li.innerHTML = `<span class="key">${i + 1}</span><span class="gem"></span><b></b><span class="cd"></span>`;
        // na barra, o encantamento (como se fala); o nome do feitiço fica na dica
        li.querySelector('b').textContent = s.inc || s.n;
        li.title = s.inc ? `${s.inc} — ${s.n}` : s.n;
        li.addEventListener('pointerdown', e => {
          e.stopPropagation();
          api.onSlot?.(i);
        });
        return li;
      })
    );
  }

  function update(me, dt) {
    if (!me) return;
    buildSlots(me);
    $('hpBar').style.width = `${Math.max(0, (me.hp / me.maxHp) * 100)}%`;
    $('manaBar').style.width = `${Math.max(0, (me.mana / me.maxMana) * 100)}%`;
    $('hpText').textContent = Math.ceil(Math.max(0, me.hp));
    $('manaText').textContent = Math.floor(me.mana);
    [...slotsEl.children].forEach((li, i) => {
      const s = spellById(me.spells[i]);
      li.classList.toggle('on', i === me.slot);
      const cd = me.cds[s.id] || 0;
      li.querySelector('.cd').style.height = cd > 0 ? `${Math.min(100, (cd / s.cd) * 100)}%` : '0';
      li.classList.toggle('nomana', me.mana < (s.kind === 'channel' ? s.mana * 0.15 : s.mana));
    });
    const st = me.st;
    const tags = [];
    if (st.burn > 0) tags.push(['🔥', t('Pegando fogo')]);
    if (st.wet > 0) tags.push(['💧', t('Molhado')]);
    if (st.slow > 0) tags.push(['❄', t('Lento')]);
    if (st.stun > 0) tags.push(['✦', t('Tonto')]);
    if (st.silence > 0) tags.push(['✖', t('Sem conjurar')]);
    if (st.barrier > 0) tags.push(['◯', t('Barreira')]);
    if (st.ward > 0) tags.push(['✧', t('Égide')]);
    if (st.invis > 0) tags.push(['◌', t('Invisível')]);
    if (st.revive > 0) tags.push(['✚', t('Renascer')]);
    if (st.undying > 0) tags.push(['☠', t('Pacto das Cinzas')]);
    if (st.bleed > 0) tags.push(['🩸', t('Sangrando')]);
    if (st.sleep > 0) tags.push(['☾', t('Dormindo')]);
    if (st.phyl > 0) tags.push(['◆', t('Filactério')]);
    if (me.body) tags.push(['☠', t('Corpo das Cinzas')]);
    const html = tags.map(([i, n]) => `<span>${i} ${n}</span>`).join('');
    if ($('status').innerHTML !== html) $('status').innerHTML = html;
    document.body.classList.toggle('burning', st.burn > 0);
    // rádio
    if (radioT > 0) {
      radioT -= dt;
      if (radioT <= 0) nextRadio();
    }
  }

  function feed(html, mine = false) {
    const li = document.createElement('li');
    li.innerHTML = html;
    if (mine) li.className = 'me';
    $('feed').prepend(li);
    while ($('feed').children.length > 5) $('feed').lastChild.remove();
    setTimeout(() => li.remove(), 6000);
  }
  function toast(text) {
    const d = document.createElement('div');
    d.textContent = text;
    $('toasts').append(d);
    setTimeout(() => d.remove(), 2400);
  }
  function radio(lines, speakers) {
    for (const l of lines) radioQueue.push({ ...l, sp: speakers[l.who] });
    if (radioT <= 0) nextRadio();
  }
  function nextRadio() {
    const l = radioQueue.shift();
    if (!l) {
      $('radio').hidden = true;
      return;
    }
    $('radio').hidden = false;
    $('radioWho').textContent = l.sp?.n || '';
    $('radioWho').style.color = l.sp?.color || '';
    $('radioText').textContent = l.text;
    radioT = Math.max(4, l.text.length * 0.065);
  }
  function clearRadio() {
    radioQueue.length = 0;
    radioT = 0;
    $('radio').hidden = true;
  }
  function damageNumber(p, amount, color = '#ffffff') {
    floats.push({ p: [...p], text: String(Math.round(amount)), t: 0.9, color, vy: 1.4 });
  }
  function text3d(p, text, color = '#e8c26a') {
    floats.push({ p: [...p], text, t: 1.4, color, vy: 0.8 });
  }
  /** O encantamento que o jogador acabou de falar, embaixo da mira. */
  function incant(text, color) {
    const el = $('incant');
    if (!el) return;
    el.textContent = text + '!';
    el.style.color = hex(color);
    el.classList.remove('show');
    void el.offsetWidth; // recomeça a animação
    el.classList.add('show');
  }

  /** Desenha as plaquinhas, os números e a seta do objetivo. */
  function draw(camera, actors, me, marker, dt, showNumbers = true) {
    const w = (canvas.width = innerWidth),
      h = (canvas.height = innerHeight);
    ctx.clearRect(0, 0, w, h);
    const project = (x, y, z) => {
      v.set(x, y, z).project(camera);
      return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, front: v.z < 1 };
    };
    ctx.font = '700 12px Nunito, sans-serif';
    ctx.textAlign = 'center';
    for (const a of actors) {
      if (!a.alive || a === me || (a.st.invis > 0 && a.team !== me?.team)) continue;
      const d = Math.hypot(a.x - camera.position.x, a.y - camera.position.y, a.z - camera.position.z);
      if (d > 60) continue;
      const s = project(a.x, a.y + a.h + 0.45, a.z);
      if (!s.front || s.x < 0 || s.x > w || s.y < 0 || s.y > h) continue;
      const friend = me && a.team === me.team && a.team !== -1;
      const bw = a.boss ? 0 : Math.max(26, 46 - d * 0.4);
      if (a.kind === 'wizard' || d < 30) {
        ctx.fillStyle = friend ? '#9fd8ff' : '#ffffff';
        ctx.globalAlpha = Math.max(0.35, 1 - d / 60);
        if (a.kind === 'wizard') ctx.fillText(a.name, s.x, s.y - 8);
      }
      if (bw && a.hp < a.maxHp) {
        ctx.globalAlpha = Math.max(0.4, 1 - d / 60);
        ctx.fillStyle = 'rgba(0,0,0,.6)';
        ctx.fillRect(s.x - bw / 2 - 1, s.y - 4, bw + 2, 6);
        ctx.fillStyle = friend ? '#5ab8ff' : '#e0484a';
        ctx.fillRect(s.x - bw / 2, s.y - 3, (bw * Math.max(0, a.hp)) / a.maxHp, 4);
      }
      ctx.globalAlpha = 1;
    }
    // números de dano
    ctx.font = '800 16px Nunito, sans-serif';
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.t -= dt;
      f.p[1] += f.vy * dt;
      if (f.t <= 0) {
        floats.splice(i, 1);
        continue;
      }
      if (!showNumbers && /^\d+$/.test(f.text)) continue;
      const s = project(...f.p);
      if (!s.front) continue;
      ctx.globalAlpha = Math.min(1, f.t * 2);
      ctx.fillStyle = '#000';
      ctx.fillText(f.text, s.x + 1, s.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, s.x, s.y);
    }
    ctx.globalAlpha = 1;
    // objetivo
    if (marker) {
      const s = project(marker.x, marker.y, marker.z);
      let x = s.x,
        y = s.y;
      const pad = 40;
      const off = !s.front || x < pad || x > w - pad || y < pad || y > h - pad;
      if (!s.front) {
        x = w - x;
        y = h - pad;
      }
      x = Math.max(pad, Math.min(w - pad, x));
      y = Math.max(pad, Math.min(h - pad, y));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = 'rgba(232,194,106,.9)';
      ctx.strokeStyle = '#2a1a08';
      ctx.lineWidth = 2;
      ctx.fillRect(-7, -7, 14, 14);
      ctx.strokeRect(-7, -7, 14, 14);
      ctx.restore();
      ctx.font = '800 12px Nunito, sans-serif';
      ctx.fillStyle = '#f6e8c0';
      const dist = Math.round(Math.hypot(marker.x - camera.position.x, marker.z - camera.position.z));
      ctx.fillText(off ? `${dist} m` : `${marker.label ? marker.label + ' · ' : ''}${dist} m`, x, y + 24);
    }
  }

  function board(title, rows, meId) {
    $('boardTitle').textContent = title;
    $('boardTable').innerHTML =
      `<tr><th>${t('Bruxo')}</th><th>${t('Abates')}</th><th>${t('Quedas')}</th><th>${t('Dano')}</th></tr>` +
      rows.map(r => `<tr class="${r.id === meId ? 'me' : ''}"><td>${escapeHtml(r.name)}</td><td>${r.kills}</td><td>${r.deaths}</td><td>${Math.round(r.dmg)}</td></tr>`).join('');
  }

  const api = { update, feed, toast, radio, clearRadio, damageNumber, text3d, incant, draw, board, buildSlots: a => ((slotKey = ''), buildSlots(a)), onSlot: null };
  return api;
}

export const escapeHtml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
