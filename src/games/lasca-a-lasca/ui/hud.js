/**
 * O placar durante o jogo: dinheiro e renda, a carga (a pé ou do veículo), a fábrica, a árvore na mira,
 * avisos e os números que sobem do centro da tela ("+12 g").
 */
import { money, formatNumber } from '../../../shared/format.js';
import { kgLabel } from '../game/units.js';

const $ = id => document.getElementById(id);
const FLOAT_LIFE_MS = 900;

export function createHud() {
  const nodes = Object.fromEntries(
    ['money', 'income', 'loadName', 'load', 'loadBar', 'stock', 'factoryRate', 'ready', 'readyRow', 'sellBtn', 'rawBtn', 'target', 'targetName', 'targetWood', 'prompt', 'floats'].map(id => [id, $(id)])
  );
  const shown = {};
  /** Só mexe no DOM quando o texto muda. */
  function text(id, value) {
    if (shown[id] === value) return;
    shown[id] = value;
    nodes[id].textContent = value;
  }

  return {
    nodes,
    /** view: tudo o que o placar mostra (montado pelo jogo a cada décimo de segundo). */
    update(view) {
      text('money', money(view.money));
      text('income', money(view.income) + '/s');
      text('loadName', view.loadName);
      text('load', `${kgLabel(view.load)} / ${kgLabel(view.capacity)}`);
      nodes.loadBar.style.setProperty('--fill', Math.min(1, view.load / view.capacity).toFixed(3));
      nodes.loadBar.classList.toggle('full', view.load >= view.capacity - 1e-6);
      text('stock', kgLabel(view.stock));
      text('factoryRate', `${formatNumber(view.palitosPerSecond)} palitos/s`);
      nodes.readyRow.hidden = view.auto;
      text('ready', `${formatNumber(view.readyPalitos)} (${money(view.readyValue)})`);
      nodes.sellBtn.disabled = view.readyValue <= 0;
      nodes.rawBtn.disabled = view.stock <= 0;
      text('rawBtn', view.stock > 0 ? `Vender madeira crua (${money(view.rawValue)})` : 'Vender madeira crua');
      this.target(view.target);
      text('prompt', view.prompt || '');
    },
    target(target) {
      nodes.target.hidden = !target;
      if (!target) return;
      text('targetName', target.name);
      text('targetWood', `${kgLabel(target.wood)} de ${kgLabel(target.maxWood)}`);
      nodes.target.querySelector('i').style.width = `${(100 * target.wood) / target.maxWood}%`;
    },
    /** Número subindo do centro da tela. */
    float(label, tone = '') {
      const node = document.createElement('span');
      node.className = `float ${tone}`;
      node.textContent = label;
      node.style.left = `${50 + (Math.random() - 0.5) * 8}%`;
      nodes.floats.append(node);
      setTimeout(() => node.remove(), FLOAT_LIFE_MS);
    }
  };
}
