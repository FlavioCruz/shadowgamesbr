/**
 * A bancada do posto: créditos, a refinaria, o depósito (kg de minério refinado de cada tipo) e três abas:
 * a ordem de serviço do nível (as peças pedidas, o que falta minerar e o botão Entregar), as peças (cada uma
 * com o que gasta: minério refinado ou outras peças) e o equipamento (minério e créditos).
 */
import { el, wireActions } from '../../../shared/dom.js';
import { durationLabel } from '../../../shared/format.js';
import { RECIPES, ORES } from '../config.js';
import * as M from '../mining.js';
import { kgLabel } from '../units.js';
import { oreChip, creditsLabel } from './hud.js';
import { t } from '../i18n.js';

const $ = id => document.getElementById(id);

/** O nome de uma ordem (os pedidos livres, depois da última da lista, são numerados). */
export const orderName = order => (order.free ? t('Pedido livre nº {n}', { n: order.number }) : order.client);

export function createBench({ state, gear, onCraft, onMake, onDeliver, onToggle }) {
  const panel = $('bench'),
    storage = $('storage'),
    list = $('benchList'),
    tabs = [...panel.querySelectorAll('.tab')];
  let current = 'ordem';
  wireActions(panel, {
    tab: button => {
      current = button.dataset.tab;
      render();
    },
    craft: button => onCraft(button.dataset.id),
    make: button => onMake(button.dataset.id),
    deliver: () => onDeliver()
  });
  $('closeBench').addEventListener('click', () => toggle(false));

  /** Um ingrediente: minério (kg, com a bolinha da cor) ou peça (quantidade), verde se já tem. */
  function costChip(key, amount, done = false) {
    const ore = !!ORES[key],
      have = ore ? state.storage[key] || 0 : state.parts[key] || 0,
      tone = done ? '' : have >= amount - 1e-9 ? 'have' : 'need';
    if (ore) return oreChip(key, `${kgLabel(Math.min(amount, have))} / ${kgLabel(amount)}`, tone);
    return el('span', `chip ${tone}`, {}, `${M.partById(key).n} ${Math.min(amount, have)}/${amount}`);
  }

  function render() {
    for (const tab of tabs) tab.setAttribute('aria-selected', String(tab.dataset.tab === current));
    $('benchCredits').textContent = creditsLabel(state.credits);
    const queue = M.bagWeight(state.refinery);
    $('benchRefinery').textContent = queue > 0 ? t('Refinaria: {kg} na fila · {time}', { kg: kgLabel(queue), time: durationLabel(M.refineryEta(state, gear())) }) : t('Refinaria parada');
    const stored = M.ORE_ORDER.filter(ore => state.storage[ore] > 0.0005);
    storage.replaceChildren(...(stored.length ? stored.map(ore => oreChip(ore, kgLabel(state.storage[ore]))) : [el('small', 'empty', {}, t('Vazio: traga minério na mochila e passe perto da refinaria.'))]));
    list.replaceChildren(...(current === 'ordem' ? orderNodes() : current === 'pecas' ? partNodes() : RECIPES.map(recipeNode)));
  }

  function orderNodes() {
    const order = M.orderAt(state.level),
      missing = M.missingOres(state),
      ready = M.canDeliver(state);
    const lines = Object.entries(order.items).map(([id, n]) => {
      const have = state.parts[id] || 0;
      return el('span', `line${have >= n ? ' done' : ''}`, {}, el('span', '', {}, M.partById(id).n), el('b', '', {}, `${Math.min(have, n)}/${n}`));
    });
    const missingList = Object.entries(missing);
    return [
      el(
        'div',
        `recipe order${ready ? ' ready' : ''}`,
        {},
        el('small', '', {}, t('Nível {n} · Ordem de serviço', { n: state.level + 1 })),
        el('b', '', {}, orderName(order)),
        ...(order.text ? [el('small', 'desc', {}, order.text)] : []),
        el('div', 'lines', {}, ...lines),
        el('span', 'credits-chip', {}, t('Pagamento: {credits}', { credits: creditsLabel(order.pay) })),
        el('button', 'btn sm', { type: 'button', 'data-act': 'deliver', ...(ready ? {} : { disabled: '' }) }, t('Entregar ordem'))
      ),
      el(
        'div',
        'recipe',
        {},
        el('b', '', {}, t('O que fazer')),
        missingList.length
          ? el('div', 'cost', {}, el('small', 'desc', {}, t('Falta minerar (refinado):')), ...missingList.map(([ore, kg]) => oreChip(ore, kgLabel(kg), 'need')))
          : el('small', 'desc', {}, ready ? t('Tudo pronto: entregue a ordem.') : t('O minério já basta (ou está na refinaria): faça as peças na aba Peças.'))
      )
    ];
  }

  function partNodes() {
    return M.partsShown(state).map(part =>
      el(
        'div',
        `recipe${M.hasInputs(state, part.cost) ? ' ready' : ''}`,
        {},
        el('b', '', {}, part.n, ' ', el('span', 'count', {}, `×${state.parts[part.id] || 0}`)),
        el('div', 'cost', {}, ...Object.entries(part.cost).map(([key, amount]) => costChip(key, amount))),
        el('button', 'btn sm', { type: 'button', 'data-act': 'make', 'data-id': part.id, ...(M.hasInputs(state, part.cost) ? {} : { disabled: '' }) }, t('Fazer'))
      )
    );
  }

  function recipeNode(recipe) {
    const done = state.crafted.includes(recipe.id),
      ready = !done && M.hasMaterials(state, recipe),
      cost = Object.entries(recipe.cost).map(([ore, kg]) => costChip(ore, kg, done));
    if (recipe.credits) cost.push(el('span', `chip ${done ? '' : state.credits >= recipe.credits ? 'have' : 'need'}`, {}, creditsLabel(recipe.credits)));
    return el(
      'div',
      `recipe${done ? ' done' : ready ? ' ready' : ''}`,
      {},
      el('b', '', {}, recipe.n),
      el('small', 'desc', {}, recipe.d),
      el('div', 'cost', {}, ...cost),
      done
        ? el('span', 'made', {}, t('Feito ✓'))
        : el('button', 'btn sm', { type: 'button', 'data-act': 'craft', 'data-id': recipe.id, ...(ready ? {} : { disabled: '' }) }, t('Fabricar'))
    );
  }

  function toggle(open = panel.hidden) {
    panel.hidden = !open;
    if (open) render();
    onToggle(open);
  }

  /** Redesenha só quando algo visível mudou (a refinaria anda devagar: um clique nunca cai num botão sendo trocado). */
  let shown = '';
  const signature = () =>
    JSON.stringify([current, state.level, state.credits, state.parts, state.crafted, Object.entries(state.storage).map(([ore, kg]) => [ore, Math.floor(kg * 2)]), Math.ceil(M.refineryEta(state, gear()) / 15)]);

  return {
    toggle,
    render,
    refresh() {
      if (panel.hidden) return;
      const now = signature();
      if (now !== shown) render();
      shown = now;
    },
    show(tab) {
      current = tab;
      if (!panel.hidden) render();
    },
    get open() {
      return !panel.hidden;
    }
  };
}
