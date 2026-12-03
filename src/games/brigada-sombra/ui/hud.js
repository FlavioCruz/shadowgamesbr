/**
 * O painel da partida: vida, classe e habilidade (embaixo à esquerda), arma e munição (embaixo à
 * direita), placar ou objetivo e relógio (em cima), barra do chefe, lista de abates, rádio (falas da
 * história), avisos, contagem para renascer e o placar completo (Tab).
 */
import { el } from '../../../shared/dom.js';
import { CLASSES, ABILITIES, TEAMS, rankFor } from '../config/classes.js';
import { WEAPONS } from '../config/weapons.js';
import { SPEAKERS } from '../config/story.js';
import { ENEMIES } from '../config/enemies.js';
import { t } from '../i18n.js';

const $ = id => document.getElementById(id);
const clock = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

/** Nome curto de quem matou com o quê (arma, queda, ácido…). */
export function causeName(wid) {
  if (WEAPONS[wid]) return WEAPONS[wid].n;
  return { queda: t('queda'), acido: t('ácido'), espinhos: t('espinhos'), fogo: t('fogo'), mordida: t('mordida'), raio: t('raio'), escavador: ENEMIES.escavador.n }[wid] || '';
}

export function createHud() {
  const root = $('hud'),
    cache = new Map();
  const set = (id, value, prop = 'textContent') => {
    const key = id + prop;
    if (cache.get(key) === value) return;
    cache.set(key, value);
    if (prop === 'width') $(id).style.width = value;
    else $(id)[prop] = value;
  };
  let radioT = 0,
    radioQueue = [];

  function showRadio() {
    const next = radioQueue.shift();
    if (!next) return void ($('radio').hidden = true);
    const sp = SPEAKERS[next.speaker];
    $('radioWho').textContent = sp?.n || '';
    $('radioWho').style.color = sp?.color || '#fff';
    $('radioText').textContent = t(next.text);
    $('radio').hidden = false;
    radioT = Math.max(4, next.text.length * 0.07);
  }

  return {
    show(on) {
      root.hidden = !on;
      if (!on) {
        radioQueue = [];
        $('radio').hidden = true;
        $('feed').replaceChildren();
        $('toasts').replaceChildren();
        $('board').hidden = true;
        cache.clear();
      }
    },
    /** Uma vez por quadro. */
    update({ me, dt, mode, match, mission, boss, level, respawnIn, nearConsole }) {
      if (radioT > 0) {
        radioT -= dt;
        if (radioT <= 0) showRadio();
      }
      if (!me) return;
      const hp = Math.max(0, Math.ceil(me.hp));
      set('hpText', String(hp));
      set('hpBar', `${Math.max(0, (me.hp / me.maxHp) * 100)}%`, 'width');
      $('hpBar').classList.toggle('low', me.hp < me.maxHp * 0.3);
      set('clsName', CLASSES[me.cls].n);
      set('clsLevel', ` · ${t('Nv. {n}', { n: level })} · ${rankFor(level)}`);
      const ab = me.ability,
        abDef = ABILITIES[ab.id];
      set('abilityName', ab.cd > 0 ? `${abDef.n} ${Math.ceil(ab.cd)} s` : abDef.n);
      set('abilityBar', `${ab.cd > 0 ? (1 - ab.cd / (ab.max || abDef.cd)) * 100 : 100}%`, 'width');
      const ws = me.weapons[me.slot];
      set('weaponName', ws.def.n);
      set('magText', String(ws.mag));
      set('reserveText', ws.reserve === Infinity ? '/ ∞' : `/ ${ws.reserve}`);
      $('reloadBar').hidden = !(ws.reload > 0);
      if (ws.reload > 0) $('reloadBar').firstElementChild.style.width = `${(1 - ws.reload / ws.reloadTime) * 100}%`;
      set('equipText', me.equip ? `${WEAPONS[me.equip.id].n} ×${me.equip.count}` : '');
      // em cima
      let info = '';
      if (match) {
        const time = clock(match.time);
        if (match.mode === 'tdm') info = `${TEAMS[0].n} ${match.teamScore[0]} × ${match.teamScore[1]} ${TEAMS[1].n} · ${t('meta {n}', { n: match.scoreLimit })} · ${time}`;
        else {
          const board = match.board(),
            mine = match.roster.get(me.id),
            pos = board.findIndex(r => r.id === me.id) + 1;
          info = `${t('Abates: {n} / {limit}', { n: mine?.kills || 0, limit: match.scoreLimit })} · ${t('{n}º lugar', { n: pos || '-' })} · ${time}`;
        }
      } else if (mission) info = mission.objectiveText();
      set('modeInfo', info);
      $('bossBar').hidden = !boss;
      if (boss) {
        set('bossName', boss.name);
        $('bossBar').querySelector('i').style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      }
      $('interactHint').hidden = !nearConsole;
      $('respawn').hidden = respawnIn === null || respawnIn === undefined;
      if (respawnIn !== null && respawnIn !== undefined) set('respawnText', mode === 'story' ? t('Voltando ao ponto de controle…') : respawnIn > 0 ? t('Renascendo em {n}…', { n: Math.ceil(respawnIn) }) : t('Pronto para renascer'));
      $('changeClass').hidden = mode === 'story';
    },
    feed(item, meName) {
      const li = el('li', item.killer === meName || item.victim === meName ? 'mine' : '');
      const name = (n, team) => el('b', '', team !== undefined && team < 2 && item.tdm ? { style: `color:${TEAMS[team].color}` } : {}, n);
      if (item.killer) li.append(name(item.killer, item.kteam), ` ${item.head ? '🎯 ' : ''}[${causeName(item.wid)}] `, name(item.victim, item.vteam));
      else li.append(name(item.victim, item.vteam), ` [${causeName(item.wid) || t('saiu do mapa')}]`);
      const list = $('feed');
      list.prepend(li);
      while (list.children.length > 5) list.lastChild.remove();
      setTimeout(() => li.remove(), 6000);
    },
    radio(speaker, text) {
      radioQueue.push({ speaker, text });
      if ($('radio').hidden || radioT <= 0) showRadio();
    },
    toast(text, kind = '') {
      const n = el('div', `toast ${kind}`, {}, text);
      $('toasts').append(n);
      setTimeout(() => n.remove(), 2600);
    },
    /** Placar completo (Tab, e no fim da partida). */
    board(show, match, meId) {
      $('board').hidden = !show;
      if (!show || !match) return;
      $('boardTitle').textContent = match.mode === 'tdm' ? `${TEAMS[0].n} ${match.teamScore[0]} × ${match.teamScore[1]} ${TEAMS[1].n}` : t('Placar');
      $('boardTable').replaceChildren(boardTable(match, meId));
    }
  };
}

/** A tabela do placar (também usada no resultado). */
export function boardTable(match, meId) {
  const head = el('tr', '', {}, ...[t('Nome'), t('Classe'), t('Abates'), t('Mortes'), t('Assist.'), t('Pontos')].map(h => el('th', '', {}, h)));
  const rows = match.board().map(r =>
    el(
      'tr',
      r.id === meId ? 'me' : '',
      match.mode === 'tdm' ? { style: `--team:${TEAMS[r.team]?.color || '#fff'}` } : {},
      el('td', 'name', {}, r.name, r.bot ? el('small', '', {}, ' BOT') : ''),
      el('td', '', {}, CLASSES[r.cls]?.n || ''),
      el('td', '', {}, String(r.kills)),
      el('td', '', {}, String(r.deaths)),
      el('td', '', {}, String(r.assists)),
      el('td', '', {}, String(r.score))
    )
  );
  return el('tbody', '', {}, head, ...rows);
}
