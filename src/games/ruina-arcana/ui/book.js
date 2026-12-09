/**
 * O grimório: as cinco escolas com o nível e o grau de cada uma, todos os feitiços (os bloqueados dizem
 * em que nível abrem) e as seis casas da varinha. Clique numa casa e depois num feitiço para trocar.
 * Cada feitiço aparece pelo encantamento, com o nome embaixo; as Artes das Trevas só com `dark` (o vilão
 * e o campo livre).
 */
import { SCHOOLS, SPELLS, TIERS, SLOTS, spellLevel, spellById } from '../config/spells.js';
import { levelInfo, tierOf } from '../config/progression.js';
import { t } from '../i18n.js';

const $ = id => document.getElementById(id);
const hex = c => '#' + c.toString(16).padStart(6, '0');

/**
 * opts: { loadout (array, alterado no lugar), xp (por escola), all (tudo liberado: campo livre), dark (mostra
 * as Artes das Trevas), extra (magias emprestadas pela missão),
 * note (texto do topo), onChange(loadout) }
 */
export function openBook(opts) {
  const loadout = opts.loadout;
  let pick = 0;
  $('bookNote').textContent = opts.note || '';
  function render() {
    $('bookSlots').replaceChildren(
      ...loadout.map((id, i) => {
        const s = spellById(id);
        const school = SCHOOLS.find(x => x.id === s.school);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'slot' + (i === pick ? ' pick' : '');
        b.style.color = hex(school.color);
        b.innerHTML = `<span class="key">${i + 1}</span><span class="gem"></span><span></span>`;
        b.lastChild.textContent = s.inc || s.n;
        b.title = s.n;
        b.style.setProperty('--c', hex(school.color));
        b.addEventListener('click', () => {
          pick = i;
          render();
        });
        return b;
      })
    );
    $('bookSchools').replaceChildren(
      ...SCHOOLS.map(school => {
        const info = levelInfo(opts.xp[school.id] || 0);
        const level = opts.all ? 100 : info.level;
        const sec = document.createElement('section');
        sec.className = 'school';
        sec.style.color = hex(school.color);
        const tier = TIERS[tierOf(level)];
        sec.innerHTML = `<div class="school-head"><div><h3></h3><p class="small"></p></div><div><div class="small lvl"></div><div class="bar"><i></i></div></div></div><div class="spells"></div>`;
        sec.querySelector('h3').textContent = school.n;
        sec.querySelector('p').textContent = school.d;
        sec.querySelector('.lvl').textContent = opts.all ? t('Nível {n} · {tier}', { n: 100, tier: tier.n }) : info.max ? t('Nível {n} · {tier}', { n: level, tier: tier.n }) : t('Nível {n} · {tier} · {a}/{b}', { n: level, tier: tier.n, a: Math.floor(info.into), b: info.need });
        sec.querySelector('.bar i').style.width = `${opts.all || info.max ? 100 : (info.into / info.need) * 100}%`;
        const list = sec.querySelector('.spells');
        // no grimório do vilão, as Artes das Trevas vêm primeiro
        const list0 = SPELLS.filter(x => x.school === school.id && (opts.dark || !x.dark));
        if (opts.dark && !opts.all) list0.sort((x, y) => (y.dark ? 1 : 0) - (x.dark ? 1 : 0));
        for (const s of list0) {
          const open = level >= spellLevel(s) || (opts.extra || []).includes(s.id);
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'spell' + (loadout.includes(s.id) ? ' equipped' : '') + (s.dark ? ' dark' : '');
          b.disabled = !open;
          const cost = s.kind === 'channel' ? t('{m} de mana por segundo', { m: s.mana }) : t('{m} de mana', { m: s.mana });
          b.innerHTML = `<b></b><i></i><small></small><span class="meta"></span>`;
          b.querySelector('b').textContent = s.inc || s.n;
          b.querySelector('i').textContent = s.dark ? t('{n} · Artes das Trevas', { n: s.n }) : s.n;
          b.querySelector('small').textContent = s.d;
          b.querySelector('.meta').textContent = open ? `${TIERS[s.tier].n} · ${cost}` : t('Abre no nível {n} de {school}', { n: spellLevel(s), school: school.n });
          b.addEventListener('click', () => {
            const at = loadout.indexOf(s.id);
            if (at >= 0 && at !== pick) loadout[at] = loadout[pick]; // troca de lugar
            loadout[pick] = s.id;
            pick = (pick + 1) % SLOTS;
            opts.onChange?.(loadout);
            render();
          });
          list.append(b);
        }
        return sec;
      })
    );
  }
  render();
  return { render };
}
