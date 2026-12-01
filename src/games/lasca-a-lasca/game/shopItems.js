/**
 * A loja, sem tela: os itens de cada aba (título, descrição, preço, situação) e o que cada compra faz no
 * estado. A tela (ui/shop.js) só desenha e repassa os cliques.
 */
import { TOOLS, BAGS, VEHICLES, FACTORY, STRENGTH, REINFORCE, PALITOS_PER_KG } from '../config.js';
import * as E from '../economy.js';
import { formatNumber, money } from '../../../shared/format.js';
import { kgLabel } from './units.js';

export const TABS = [
  { id: 'pe', name: 'A pé' },
  { id: 'veiculos', name: 'Veículos' },
  { id: 'fabrica', name: 'Fábrica' }
];

/** status: 'buy' (pode comprar), 'owned' (já tem), 'use' (comprado, dá para usar/chamar), 'max'. */
const item = (key, title, desc, cost, status, level = '') => ({ key, title, desc, cost, status, level });

export function shopItems(tab, state) {
  if (tab === 'pe') return footItems(state);
  if (tab === 'veiculos') return vehicleItems(state);
  return factoryItems(state);
}

function footItems(state) {
  const tools = TOOLS.map((tool, i) =>
    item(`tool:${i}`, tool.n, `${tool.d} Arranca ${kgLabel(tool.rate)}/s.`, tool.c, i <= state.tool ? 'owned' : 'buy', i === state.tool ? 'em uso' : '')
  ).filter((entry, i) => i >= state.tool); // as que ficaram para trás somem
  const bags = BAGS.map((bag, i) => item(`bag:${i}`, bag.n, `Leva ${kgLabel(bag.cap)} de madeira.`, bag.c, i <= state.bag ? 'owned' : 'buy', i === state.bag ? 'em uso' : '')).filter(
    (entry, i) => i >= state.bag
  );
  return [
    ...tools,
    item('strength', 'Força', `+${Math.round((STRENGTH.mult - 1) * 100)}% de velocidade para arrancar, a pé e com a garra dos veículos. Hoje: ${kgLabel(E.ripRate(state))}/s.`, E.strengthCost(state), 'buy', `nível ${state.strength}`),
    ...bags,
    item('reinforce', 'Reforço da carga', `+${Math.round((REINFORCE.mult - 1) * 100)}% de carga, a pé e na caçamba dos veículos. Hoje: ${kgLabel(E.bagCapacity(state))}.`, E.reinforceCost(state), 'buy', `nível ${state.reinforce}`)
  ];
}

function vehicleItems(state) {
  return VEHICLES.map(v => {
    const owned = !!state.vehicles[v.id],
      desc = `${v.d} Carga ${kgLabel(E.vehicleCapacity(state, v))} · ${v.many > 1 ? `até ${v.many} árvores` : '1 árvore'} a cada ${formatNumber(E.vehiclePullTime(state, v))} s.`;
    return item(`vehicle:${v.id}`, v.n, desc, v.c, owned ? 'use' : 'buy', owned ? (state.driving === v.id ? 'dirigindo' : 'na garagem') : '');
  });
}

function factoryItems(state) {
  const next = state.palito + 1,
    perSecond = E.factoryRate(state) * PALITOS_PER_KG;
  return [
    item('palito', E.palitoName(next), `Cada palito passa a valer ${money(E.palitoPrice(next))} (hoje: ${money(E.palitoPrice(state.palito))}).`, E.palitoCost(next), 'buy', E.palitoName(state.palito)),
    item('machine', 'Máquina mais rápida', `+${Math.round((FACTORY.machine.mult - 1) * 100)}% de velocidade. Hoje: ${formatNumber(perSecond)} palitos/s.`, E.machineCost(state), 'buy', `nível ${state.machine}`),
    item('line', 'Nova linha de produção', `Dobra o que a fábrica faz por segundo.`, E.lineCost(state), 'buy', `${state.lines + 1} linha${state.lines ? 's' : ''}`),
    item('auto', 'Vendedor automático', 'Vende os palitos assim que ficam prontos (também com o jogo fechado).', FACTORY.autoSeller, state.auto ? 'owned' : 'buy')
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
