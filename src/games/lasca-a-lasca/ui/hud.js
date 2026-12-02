/**
 * O placar durante o jogo: dinheiro e renda, a carga (a pé ou do veículo), a fábrica (e os ajudantes), a
 * meta atual, a árvore na mira, avisos, os números que sobem do centro da tela ("+12 g") e os avisos do
 * alto da tela (conquistas, metas, árvores douradas).
 */
import { money, formatNumber } from '../../../shared/format.js';
import { kgLabel } from '../game/units.js';
import { t } from '../i18n.js';

const $ = id => document.getElementById(id);
const FLOAT_LIFE_MS = 900;
const TOAST_MS = 4200;
const TOASTS_MAX = 3;

export function createHud() {
  const nodes = Object.fromEntries(
    ['money', 'income', 'loadName', 'load', 'loadBar', 'stock', 'factoryRate', 'ready', 'readyRow', 'sellBtn', 'rawBtn', 'target', 'targetName', 'targetWood', 'prompt', 'floats', 'goal', 'goalText', 'goalCount', 'goalBar', 'goalPrize', 'toasts', 'crewRow', 'crew'].map(id => [id, $(id)])
  );
  const shown = {},
    cross = $('cross');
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
      text('factoryRate', t('{n} palitos/s', { n: formatNumber(view.palitosPerSecond) }));
      nodes.readyRow.hidden = view.auto;
      text('ready', `${formatNumber(view.readyPalitos)} (${money(view.readyValue)})`);
      nodes.sellBtn.disabled = view.readyValue <= 0;
      nodes.rawBtn.disabled = view.stock <= 0;
      text('rawBtn', view.stock > 0 ? t('Vender madeira crua ({value})', { value: money(view.rawValue) }) : t('Vender madeira crua'));
      this.target(view.target);
      text('prompt', view.prompt || '');
      nodes.crewRow.hidden = !view.crew;
      if (view.crew) text('crew', t('{n} trabalhando · {kg}/s', { n: view.crew.count, kg: kgLabel(view.crew.supply) }));
      this.goal(view.goal);
    },
    /** A meta atual: texto, andamento e o prêmio. */
    goal(goal) {
      text('goalText', goal.text);
      text('goalCount', goal.count);
      text('goalPrize', money(goal.prize));
      nodes.goalBar.style.setProperty('--fill', Math.min(1, goal.progress).toFixed(3));
    },
    /** Aviso que aparece no alto da tela e some sozinho (conquista, meta cumprida, árvore dourada). */
    toast(title, detail = '', tone = '') {
      const node = document.createElement('div');
      node.className = `toast ${tone}`;
      node.append(Object.assign(document.createElement('b'), { textContent: title }));
      if (detail) node.append(Object.assign(document.createElement('span'), { textContent: detail }));
      nodes.toasts.append(node);
      while (nodes.toasts.children.length > TOASTS_MAX) nodes.toasts.firstChild.remove();
      setTimeout(() => node.remove(), TOAST_MS);
    },
    target(target) {
      nodes.target.hidden = !target;
      if (!target) return;
      text('targetName', target.name);
      text('targetWood', t('{wood} de {max}', { wood: kgLabel(target.wood), max: kgLabel(target.maxWood) }));
      nodes.target.querySelector('i').style.width = `${(100 * target.wood) / target.maxWood}%`;
    },
    /** A mira pisca: a ferramenta acabou de pegar na madeira. */
    pulseCross() {
      cross.classList.remove('hit');
      void cross.offsetWidth; // recomeça a animação mesmo no meio da anterior
      cross.classList.add('hit');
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
