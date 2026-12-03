/**
 * O Arsenal (classes, especialização e os três kits de cada classe) e a escolha rápida de classe e kit
 * antes de cada partida e ao renascer.
 */
import { el, wireActions } from '../../../shared/dom.js';
import { CLASSES, CLASS_IDS, ABILITIES, ABILITY_TIERS, PAINTS, paintOf, rankFor } from '../config/classes.js';
import { WEAPONS, PERKS, weaponBars } from '../config/weapons.js';
import { unlockedAt, unlockList, nextUnlocks, levelInfo, MAX_LEVEL, KITS_PER_CLASS } from '../config/progression.js';
import { profile, save, classLevel, currentKit } from '../state.js';
import { t } from '../i18n.js';

const SLOTS = [
  { key: 'p', type: 'primary', n: t('Arma principal') },
  { key: 's', type: 'secondary', n: t('Arma secundária') },
  { key: 'e', type: 'equipment', n: t('Equipamento') },
  { key: 'k', type: 'perk', n: t('Vantagem') }
];
const MOVES = { single: t('pulo simples'), double: t('pulo duplo'), jet: t('mochila a jato') };

/** O nome de um item do cronograma de desbloqueio. */
export function itemName(cls, item) {
  if (item.type === 'perk') return PERKS[item.id].n;
  if (item.type === 'ability') return t('{name} nível {n}', { name: ABILITIES[CLASSES[cls].ability].n, n: ['I', 'II', 'III', 'IV'][item.id] });
  if (item.type === 'paint') return t('Pintura {name}', { name: PAINTS[item.id].n });
  return WEAPONS[item.id].n;
}
const TYPE_NAMES = { primary: t('Principal'), secondary: t('Secundária'), equipment: t('Equipamento'), perk: t('Vantagem'), ability: t('Habilidade'), paint: t('Pintura') };

/** Barrinhas dos números de uma arma. */
function statBars(w) {
  const b = weaponBars(w),
    row = (name, v) => el('div', 'stat', {}, el('span', '', {}, name), el('i', '', { style: `--v:${Math.round(v * 100)}%` }));
  return el('div', 'stats', {}, row(t('Dano'), b.dmg), row(t('Por segundo'), b.dps), row(t('Alcance'), b.range), row(t('Precisão'), b.accuracy), row(t('Carregador'), b.mag));
}

/** Um bonequinho da classe com a pintura (canvas pequeno). */
export function classPortrait(cls, paint = 0, size = 56) {
  const c = el('canvas', 'portrait', { width: size * 2, height: size * 2, 'aria-hidden': 'true' }),
    g = c.getContext('2d'),
    pal = paintOf(cls, paint);
  g.scale(size / 28, size / 28);
  g.translate(28, 54);
  g.fillStyle = pal.body;
  g.fillRect(-9, -36, 18, 18);
  g.fillRect(-7, -18, 5, 18);
  g.fillRect(2, -18, 5, 18);
  g.fillStyle = pal.trim;
  g.beginPath();
  g.arc(0, -42, 8, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = pal.visor;
  g.fillRect(1, -45, 7, 5);
  g.fillStyle = '#2b2f3a';
  g.fillRect(-2, -30, 26, 5);
  if (cls === 'blindado') (g.fillStyle = pal.body), g.beginPath(), g.arc(-3, -34, 8, 0, Math.PI * 2), g.fill();
  if (cls === 'batedor') (g.fillStyle = pal.trim), g.fillRect(-16, -35, 7, 15);
  if (cls === 'engenheiro') (g.fillStyle = pal.trim), g.fillRect(-15, -34, 6, 14), g.fillRect(-13, -50, 2, 16);
  return c;
}

/* ---------- arsenal ---------- */
export function createArsenal(root, { onChange } = {}) {
  let cls = profile.cls,
    kitIndex = profile.kitSel[cls];
  wireActions(root, {
    cls: b => {
      cls = b.dataset.id;
      kitIndex = profile.kitSel[cls];
      render();
    },
    kit: b => {
      kitIndex = +b.dataset.i;
      profile.kitSel[cls] = kitIndex;
      save();
      render();
      onChange?.();
    },
    pick: b => {
      const kit = profile.kits[cls][kitIndex];
      kit[b.dataset.slot] = b.dataset.id === '' ? null : b.dataset.id;
      profile.kitSel[cls] = kitIndex;
      save();
      render();
      onChange?.();
    },
    paint: b => {
      profile.paint[cls] = +b.dataset.i;
      save();
      render();
      onChange?.();
    },
    use: () => {
      profile.cls = cls;
      save();
      render();
      onChange?.();
    }
  });

  function render() {
    const c = CLASSES[cls],
      info = levelInfo(profile.xp[cls]),
      open = unlockedAt(cls, info.level),
      kit = profile.kits[cls][kitIndex],
      ab = ABILITIES[c.ability],
      tier = ABILITY_TIERS[open.ability];
    const tabs = el(
      'nav',
      'tabs classes',
      { role: 'tablist' },
      ...CLASS_IDS.map(id =>
        el(
          'button',
          'tab',
          { type: 'button', role: 'tab', 'data-act': 'cls', 'data-id': id, 'aria-selected': String(id === cls) },
          classPortrait(id, profile.paint[id], 22),
          el('span', '', {}, CLASSES[id].n),
          el('small', '', {}, t('Nv. {n}', { n: classLevel(id) }))
        )
      )
    );
    const head = el(
      'div',
      'class-head',
      {},
      classPortrait(cls, profile.paint[cls], 56),
      el(
        'div',
        '',
        {},
        el('h3', '', {}, c.n, ' ', el('small', 'rank', {}, rankFor(info.level))),
        el('p', 'small', {}, c.d),
        el('p', 'small', {}, t('Vida {hp} · velocidade {speed} · {move}', { hp: c.hp, speed: c.speed, move: MOVES[c.move] })),
        el('p', 'small', {}, el('b', '', {}, ab.n), ' (Q): ', ab.d, ' ', t('Recarga {s} s.', { s: Math.round(ab.cd * tier.cd) }))
      ),
      el(
        'div',
        'level',
        {},
        el('b', '', {}, t('Nível {n}', { n: info.level }), ' ', el('small', '', {}, `/ ${MAX_LEVEL}`)),
        el('div', 'bar xp', {}, el('i', '', { style: `width:${info.max ? 100 : Math.round((info.into / info.need) * 100)}%` })),
        el('small', '', {}, info.max ? t('Especialização completa') : t('{a} / {b} XP', { a: info.into, b: info.need })),
        profile.cls === cls ? el('span', 'badge', {}, t('Classe em uso')) : el('button', 'btn sm', { type: 'button', 'data-act': 'use' }, t('Usar esta classe'))
      )
    );
    const kits = el(
      'nav',
      'tabs kits',
      {},
      ...Array.from({ length: KITS_PER_CLASS }, (_, i) =>
        el('button', 'tab', { type: 'button', 'data-act': 'kit', 'data-i': i, 'aria-selected': String(i === kitIndex) }, t('Kit {n}', { n: i + 1 }), i === profile.kitSel[cls] ? el('small', '', {}, t('em uso')) : '')
      )
    );
    const slots = SLOTS.map(slot => {
      const all = slot.type === 'primary' ? c.primaries : unlockList(cls).filter(it => it.type === slot.type).map(it => it.id);
      const levelOf = id => unlockList(cls).find(it => it.type === slot.type && it.id === id)?.level ?? 1;
      const options = all.map(id => {
        const ok = open[slot.type].includes(id),
          name = slot.type === 'perk' ? PERKS[id].n : WEAPONS[id].n;
        return el(
          'button',
          `opt-item${kit[slot.key] === id ? ' on' : ''}${ok ? '' : ' locked'}`,
          { type: 'button', 'data-act': 'pick', 'data-slot': slot.key, 'data-id': id, ...(ok ? {} : { disabled: '', title: t('Libera no nível {n}', { n: levelOf(id) }) }) },
          name,
          ok ? '' : el('small', '', {}, t('nível {n}', { n: levelOf(id) }))
        );
      });
      if (slot.type === 'perk') options.unshift(el('button', `opt-item${!kit.k ? ' on' : ''}`, { type: 'button', 'data-act': 'pick', 'data-slot': 'k', 'data-id': '' }, t('Nenhuma')));
      const chosen = kit[slot.key];
      const detail = chosen && slot.type !== 'perk' ? statBars(WEAPONS[chosen]) : chosen ? el('p', 'small', {}, PERKS[chosen].d) : '';
      return el('div', 'slot', {}, el('h4', '', {}, slot.n), el('div', 'opts-row', {}, ...options), detail);
    });
    const paints = el(
      'div',
      'slot',
      {},
      el('h4', '', {}, t('Pintura')),
      el(
        'div',
        'opts-row',
        {},
        ...PAINTS.map((p, i) => {
          const ok = open.paint.includes(i);
          return el(
            'button',
            `opt-item paint${profile.paint[cls] === i ? ' on' : ''}${ok ? '' : ' locked'}`,
            { type: 'button', 'data-act': 'paint', 'data-i': i, ...(ok ? {} : { disabled: '' }) },
            el('i', 'swatch', { style: `background:${paintOf(cls, i).body}` }),
            p.n
          );
        })
      )
    );
    const track = el(
      'details',
      'track',
      {},
      el('summary', '', {}, t('Especialização: o que cada nível libera')),
      el(
        'ol',
        '',
        {},
        ...unlockList(cls).map(it => el('li', it.level <= info.level ? 'done' : '', {}, el('b', '', {}, t('Nível {n}', { n: it.level })), ' ', el('span', 'type', {}, TYPE_NAMES[it.type]), ' ', itemName(cls, it)))
      )
    );
    const next = nextUnlocks(cls, info.level, 2);
    const nextLine = next.length ? el('p', 'small next', {}, t('Próximo: {item} no nível {n}', { item: itemName(cls, next[0]), n: next[0].level })) : '';
    root.replaceChildren(tabs, head, nextLine, kits, el('div', 'slots', {}, ...slots, paints), track);
  }
  return { render, setClass: id => ((cls = id), (kitIndex = profile.kitSel[id]), render()) };
}

/* ---------- escolha rápida (antes da partida e ao renascer) ---------- */
export function createDeployPicker(root, { onChange } = {}) {
  wireActions(root, {
    cls: b => {
      profile.cls = b.dataset.id;
      save();
      render();
      onChange?.();
    },
    kit: b => {
      profile.kitSel[profile.cls] = +b.dataset.i;
      save();
      render();
      onChange?.();
    }
  });
  function render() {
    const cls = profile.cls;
    const classes = el(
      'div',
      'deploy-classes',
      {},
      ...CLASS_IDS.map(id =>
        el(
          'button',
          `deploy-class${id === cls ? ' on' : ''}`,
          { type: 'button', 'data-act': 'cls', 'data-id': id },
          classPortrait(id, profile.paint[id], 30),
          el('b', '', {}, CLASSES[id].n),
          el('small', '', {}, t('Nv. {n}', { n: classLevel(id) }))
        )
      )
    );
    const kits = el(
      'div',
      'deploy-kits',
      {},
      ...profile.kits[cls].map((kit, i) =>
        el(
          'button',
          `deploy-kit${i === profile.kitSel[cls] ? ' on' : ''}`,
          { type: 'button', 'data-act': 'kit', 'data-i': i },
          el('b', '', {}, t('Kit {n}', { n: i + 1 })),
          el('small', '', {}, [WEAPONS[kit.p].n, WEAPONS[kit.s].n, WEAPONS[kit.e].n, kit.k ? PERKS[kit.k].n : null].filter(Boolean).join(' · '))
        )
      )
    );
    root.replaceChildren(el('p', 'small', {}, CLASSES[cls].d), classes, kits, el('p', 'small', {}, t('Monte os kits no Arsenal, no menu principal.')));
  }
  return { render };
}
export { currentKit };
