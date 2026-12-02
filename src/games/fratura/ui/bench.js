/**
 * A bancada do posto: o depósito (kg de minério refinado de cada tipo) e as receitas, cada uma com o que
 * custa (em verde o que já tem, em vermelho o que falta) e o botão Fabricar.
 */
import { el, wireActions } from '../../../shared/dom.js';
import { RECIPES } from '../config.js';
import { hasMaterials, ORE_ORDER } from '../mining.js';
import { kgLabel } from '../units.js';
import { oreChip } from './hud.js';
import { t } from '../i18n.js';

const $ = id => document.getElementById(id);

export function createBench({ state, onCraft, onToggle }) {
  const panel = $('bench'),
    storage = $('storage'),
    list = $('recipes');
  wireActions(panel, { craft: button => onCraft(button.dataset.id) });
  $('closeBench').addEventListener('click', () => toggle(false));

  function render() {
    const stored = ORE_ORDER.filter(ore => state.storage[ore] > 0.0005);
    storage.replaceChildren(...(stored.length ? stored.map(ore => oreChip(ore, kgLabel(state.storage[ore]))) : [el('small', 'empty', {}, t('Vazio: traga minério na mochila e passe perto da refinaria.'))]));
    list.replaceChildren(...RECIPES.map(recipeNode));
  }

  function recipeNode(recipe) {
    const done = state.crafted.includes(recipe.id),
      ready = !done && hasMaterials(state, recipe),
      cost = Object.entries(recipe.cost).map(([ore, kg]) => oreChip(ore, `${kgLabel(Math.min(kg, state.storage[ore] || 0))} / ${kgLabel(kg)}`, done ? '' : (state.storage[ore] || 0) >= kg - 1e-9 ? 'have' : 'need'));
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

  return {
    toggle,
    render,
    get open() {
      return !panel.hidden;
    }
  };
}
