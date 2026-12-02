/**
 * A loja, sem tela: os itens de cada aba (título, descrição, preço, situação) e o que cada compra faz no
 * estado. A tela (ui/shop.js) só desenha e repassa os cliques.
 */
import { TOOLS, BAGS, VEHICLES, FACTORY, STRENGTH, REINFORCE, PALITOS_PER_KG, HELPERS, HELPER_MAX, TRAINING, REFOREST, ACHIEVEMENTS, ACHIEVEMENT_BONUS } from '../config.js';
import * as E from '../economy.js';
import { formatNumber, money } from '../../../shared/format.js';
import { kgLabel } from './units.js';
import { t, localize } from '../i18n.js';

export const TABS = localize(
  [
    { id: 'pe', name: 'A pé' },
    { id: 'ajudantes', name: 'Ajudantes' },
    { id: 'veiculos', name: 'Veículos' },
    { id: 'fabrica', name: 'Fábrica' },
    { id: 'reflorestar', name: 'Reflorestar' },
    { id: 'conquistas', name: 'Conquistas' }
  ],
  ['name']
);
/** As abas com coisas para comprar (as outras só mostram o andamento). */
export const BUY_TABS = ['pe', 'ajudantes', 'veiculos', 'fabrica'];
const level = n => t('nível {n}', { n });
const percent = mult => Math.round((mult - 1) * 100);

/**
 * status: 'buy' (pode comprar), 'owned' (já tem), 'use' (comprado, dá para usar/chamar), 'max',
 * 'done' (conquista feita), 'locked' (ainda não dá), 'info' (só informação).
 * extra: label (texto no lugar do preço), confirm (pede um segundo clique).
 */
const item = (key, title, desc, cost, status, level = '', extra = {}) => ({ key, title, desc, cost, status, level, ...extra });

export function shopItems(tab, state) {
  if (tab === 'pe') return footItems(state);
  if (tab === 'ajudantes') return helperItems(state);
  if (tab === 'veiculos') return vehicleItems(state);
  if (tab === 'reflorestar') return reforestItems(state);
  if (tab === 'conquistas') return achievementItems(state);
  return factoryItems(state);
}

function footItems(state) {
  const tools = TOOLS.map((tool, i) =>
    item(`tool:${i}`, tool.n, t('{text} Arranca {rate}/s.', { text: tool.d, rate: kgLabel(tool.rate) }), tool.c, i <= state.tool ? 'owned' : 'buy', i === state.tool ? t('em uso') : '')
  ).filter((entry, i) => i >= state.tool); // as que ficaram para trás somem
  const bags = BAGS.map((bag, i) => item(`bag:${i}`, bag.n, t('Leva {kg} de madeira.', { kg: kgLabel(bag.cap) }), bag.c, i <= state.bag ? 'owned' : 'buy', i === state.bag ? t('em uso') : '')).filter(
    (entry, i) => i >= state.bag
  );
  return [
    ...tools,
    item(
      'strength',
      t('Força'),
      t('+{pct}% de velocidade para arrancar, a pé e com a garra dos veículos. Hoje: {rate}/s.', { pct: percent(STRENGTH.mult), rate: kgLabel(E.ripRate(state)) }),
      E.strengthCost(state),
      'buy',
      level(state.strength)
    ),
    ...bags,
    item(
      'reinforce',
      t('Reforço da carga'),
      t('+{pct}% de carga, a pé e na caçamba dos veículos. Hoje: {kg}.', { pct: percent(REINFORCE.mult), kg: kgLabel(E.bagCapacity(state)) }),
      E.reinforceCost(state),
      'buy',
      level(state.reinforce)
    )
  ];
}

function helperItems(state) {
  const helpers = HELPERS.map(h => {
    const count = E.helpersOf(state, h.id),
      desc = t('{text} Corta {rate}/s e leva {kg} por viagem: uns {supply}/s no funil.', {
        text: h.d,
        rate: kgLabel(E.helperRate(state, h)),
        kg: kgLabel(E.helperBag(state, h)),
        supply: kgLabel(E.helperSupply(state, h))
      });
    return item(`helper:${h.id}`, h.n, desc, E.helperCost(state, h), count >= HELPER_MAX ? 'max' : 'buy', `${count}/${HELPER_MAX}`);
  });
  return [
    ...helpers,
    item(
      'training',
      t('Treino da equipe'),
      t('+{pct}% de velocidade para os ajudantes cortarem e andarem (a Força e o Reforço da carga valem para eles também). A equipe toda leva {supply}/s ao funil.', {
        pct: percent(TRAINING.mult),
        supply: kgLabel(E.crewSupply(state))
      }),
      E.trainingCost(state),
      'buy',
      level(state.training)
    )
  ];
}

function reforestItems(state) {
  const seeds = E.seedsFor(state.earned),
    { meta } = state;
  const info = item(
    'seeds',
    t('Sementes douradas: {n}', { n: formatNumber(meta.seeds) }),
    t('Cada semente dá +{pct}% de renda para sempre. Com as conquistas, a renda está multiplicada por {mult}.', { pct: Math.round(REFOREST.perSeed * 100), mult: formatNumber(E.incomeMultiplier(state)) }),
    0,
    'info'
  );
  const desc = t('Replanta a floresta e recomeça do zero: dinheiro, ferramentas, veículos, ajudantes e fábrica. Ficam as sementes, as conquistas e as estatísticas.'),
    next = t('A próxima semente vem quando o que você ganhou nesta rodada passar de {next}.', { next: money(E.nextSeedAt(state.earned)) });
  const action =
    seeds > 0
      ? item('reforest', t('Reflorestar e ganhar {n} sementes', { n: formatNumber(seeds) }), `${desc} ${next}`, 0, 'buy', '', { label: `+${formatNumber(seeds)} 🌰`, confirm: true })
      : item('reforest', t('Reflorestar'), `${desc} ${next}`, 0, 'locked', '', { label: '🔒' });
  return [info, action];
}

function achievementItems(state) {
  const done = state.meta.achievements;
  const head = item(
    'achievements',
    t('{n} de {total} conquistas', { n: done.length, total: ACHIEVEMENTS.length }),
    t('Cada conquista dá +{pct}% de renda para sempre (hoje: +{now}%).', { pct: Math.round(ACHIEVEMENT_BONUS * 100), now: Math.round(ACHIEVEMENT_BONUS * 100 * done.length) }),
    0,
    'info'
  );
  return [
    head,
    ...ACHIEVEMENTS.map(a => {
      const got = done.includes(a.id);
      return item(`achievement:${a.id}`, a.n, t(a.d, { n: formatNumber(a.at ?? 1), money: money(a.at ?? 0) }), 0, got ? 'done' : 'locked', '', { label: got ? `+${Math.round(ACHIEVEMENT_BONUS * 100)}%` : '🔒' });
    })
  ];
}

function vehicleItems(state) {
  return VEHICLES.map(v => {
    const owned = !!state.vehicles[v.id],
      trees = v.many > 1 ? t('até {n} árvores', { n: v.many }) : t('1 árvore'),
      desc = t('{text} Carga {kg} · {trees} a cada {s} s.', { text: v.d, kg: kgLabel(E.vehicleCapacity(state, v)), trees, s: formatNumber(E.vehiclePullTime(state, v)) });
    return item(`vehicle:${v.id}`, v.n, desc, v.c, owned ? 'use' : 'buy', owned ? (state.driving === v.id ? t('dirigindo') : t('na garagem')) : '');
  });
}

function factoryItems(state) {
  const next = state.palito + 1,
    perSecond = E.factoryRate(state) * PALITOS_PER_KG;
  return [
    item(
      'palito',
      E.palitoName(next),
      t('Cada palito passa a valer {price} (hoje: {now}).', { price: money(E.palitoPrice(next)), now: money(E.palitoPrice(state.palito)) }),
      E.palitoCost(next),
      'buy',
      E.palitoName(state.palito)
    ),
    item(
      'machine',
      t('Máquina mais rápida'),
      t('+{pct}% de velocidade. Hoje: {n} palitos/s.', { pct: percent(FACTORY.machine.mult), n: formatNumber(perSecond) }),
      E.machineCost(state),
      'buy',
      level(state.machine)
    ),
    item('line', t('Nova linha de produção'), t('Dobra o que a fábrica faz por segundo.'), E.lineCost(state), 'buy', state.lines ? t('{n} linhas', { n: state.lines + 1 }) : t('1 linha')),
    item('auto', t('Vendedor automático'), t('Vende os palitos assim que ficam prontos (também com o jogo fechado).'), FACTORY.autoSeller, state.auto ? 'owned' : 'buy')
  ];
}

/**
 * Compra o item `key`. Devolve { ok, effect } — effect diz o que a tela precisa refazer
 * ('tool', 'vehicle:<id>', 'factory'…), ou { ok: false } se não deu.
 */
export function buy(state, key) {
  const [kind, arg] = key.split(':');
  const purchase = PURCHASES[kind];
  if (!purchase) return { ok: false };
  const { cost, can = () => true, apply } = purchase(state, arg);
  if (!can() || !E.pay(state, cost)) return { ok: false };
  return { ok: true, effect: apply() };
}

/** Cada tipo de compra: preço, se pode comprar agora e o que muda no estado (devolve o efeito). */
const PURCHASES = {
  tool: (state, i) => ({
    cost: TOOLS[+i]?.c,
    can: () => Boolean(TOOLS[+i]) && +i > state.tool,
    apply: () => {
      state.tool = +i;
      return 'tool';
    }
  }),
  bag: (state, i) => ({
    cost: BAGS[+i]?.c,
    can: () => Boolean(BAGS[+i]) && +i > state.bag,
    apply: () => {
      state.bag = +i;
      return 'bag';
    }
  }),
  strength: state => ({
    cost: E.strengthCost(state),
    apply: () => {
      state.strength++;
      return 'strength';
    }
  }),
  reinforce: state => ({
    cost: E.reinforceCost(state),
    apply: () => {
      state.reinforce++;
      return 'bag';
    }
  }),
  vehicle: (state, id) => ({
    cost: E.vehicleById(id)?.c,
    can: () => Boolean(E.vehicleById(id)) && !state.vehicles[id],
    apply: () => {
      state.vehicles[id] = { load: 0 };
      return `vehicle:${id}`;
    }
  }),
  helper: (state, id) => {
    const helper = E.helperById(id);
    return {
      cost: helper ? E.helperCost(state, helper) : Infinity,
      can: () => Boolean(helper) && E.helpersOf(state, id) < HELPER_MAX,
      apply: () => {
        state.helpers[id] = E.helpersOf(state, id) + 1;
        return 'crew';
      }
    };
  },
  training: state => ({
    cost: E.trainingCost(state),
    apply: () => {
      state.training++;
      return 'crew';
    }
  }),
  palito: state => ({
    cost: E.palitoCost(state.palito + 1),
    apply: () => {
      state.palito++;
      return 'factory';
    }
  }),
  machine: state => ({
    cost: E.machineCost(state),
    apply: () => {
      state.machine++;
      return 'factory';
    }
  }),
  line: state => ({
    cost: E.lineCost(state),
    apply: () => {
      state.lines++;
      return 'factory';
    }
  }),
  auto: state => ({
    cost: FACTORY.autoSeller,
    can: () => !state.auto,
    apply: () => {
      state.auto = true;
      E.sellPalitos(state); // o que estava pronto é vendido na hora
      return 'factory';
    }
  })
};
