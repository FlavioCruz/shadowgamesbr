/** A tela da loja: abas, a lista de itens (de game/shopItems.js) e os cliques de compra. */
import { el, wireActions } from '../../../shared/dom.js';
import { money } from '../../../shared/format.js';
import { TABS, shopItems } from '../game/shopItems.js';
import { t } from '../i18n.js';

const $ = id => document.getElementById(id);
const ACTION_LABEL = { owned: t('Comprado'), use: t('Usar'), max: t('Máximo') };

export function createShop({ state, onBuy, onUse, onToggle }) {
  const panel = $('shop'),
    list = $('shopList'),
    tabs = panel.querySelector('.tabs');
  let current = TABS[0].id;

  for (const tab of TABS) tabs.append(el('button', 'tab', { type: 'button', role: 'tab', 'data-act': 'tab', 'data-tab': tab.id }, tab.name));
  wireActions(panel, {
    tab: button => {
      current = button.dataset.tab;
      render();
    },
    buy: button => onBuy(button.dataset.key),
    use: button => onUse(button.dataset.key)
  });
  $('closeShop').addEventListener('click', () => toggle(false));

  function render() {
    for (const tab of tabs.children) tab.setAttribute('aria-selected', String(tab.dataset.tab === current));
    list.replaceChildren(...shopItems(current, state).map(itemNode));
  }

  function itemNode(item) {
    const affordable = item.status === 'buy' && state.money >= item.cost,
      action = item.status === 'buy' ? 'buy' : item.status === 'use' ? 'use' : '',
      price = item.status === 'buy' ? money(item.cost) : ACTION_LABEL[item.status];
    return el(
      'button',
      `item ${item.status}${affordable ? ' affordable' : ''}`,
      { type: 'button', 'data-act': action, 'data-key': item.key, ...(item.status === 'owned' ? { disabled: '' } : {}) },
      el('span', 'title', {}, el('b', '', {}, item.title), item.level ? el('small', 'level', {}, item.level) : ''),
      el('span', 'price', {}, price),
      el('small', 'desc', {}, item.desc)
    );
  }

  function toggle(open = panel.hidden) {
    panel.hidden = !open;
    if (open) render();
    onToggle(open);
  }

  /** Assinatura do que está na tela: só redesenha quando algo mudou (um clique nunca cai num botão sendo trocado). */
  let shownSignature = '';
  const signature = () => current + shopItems(current, state).map(i => `${i.key}${i.status}${i.cost}${i.level}${state.money >= i.cost}`).join('|');

  return {
    toggle,
    render,
    get open() {
      return !panel.hidden;
    },
    /** Atualiza preços e o que dá para comprar (chamado de tempos em tempos com a loja aberta). */
    refresh() {
      if (panel.hidden) return;
      const now = signature();
      if (now !== shownSignature) render();
      shownSignature = now;
    }
  };
}
