/** A tela da loja: abas, a lista de itens (de game/shopItems.js) e os cliques de compra. */
import { el, wireActions } from '../../../shared/dom.js';
import { money } from '../../../shared/format.js';
import { TABS, shopItems } from '../game/shopItems.js';
import { t } from '../i18n.js';

const $ = id => document.getElementById(id);
const ACTION_LABEL = { owned: t('Comprado'), use: t('Usar'), max: t('Máximo') };
const INERT = new Set(['owned', 'max', 'done', 'locked', 'info']); // sem clique
const CONFIRM_MS = 4000;

export function createShop({ state, onBuy, onUse, onToggle }) {
  const panel = $('shop'),
    list = $('shopList'),
    tabs = panel.querySelector('.tabs');
  let current = TABS[0].id,
    confirming = null; // { key, until }: o item que pede um segundo clique

  for (const tab of TABS) tabs.append(el('button', 'tab', { type: 'button', role: 'tab', 'data-act': 'tab', 'data-tab': tab.id }, tab.name));
  wireActions(panel, {
    tab: button => {
      current = button.dataset.tab;
      render();
    },
    buy: button => {
      const key = button.dataset.key;
      if (button.dataset.confirm && !(confirming?.key === key && performance.now() < confirming.until)) {
        confirming = { key, until: performance.now() + CONFIRM_MS };
        return render();
      }
      confirming = null;
      onBuy(key);
    },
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
      asking = confirming?.key === item.key && performance.now() < confirming.until,
      price = asking ? t('Tem certeza? Clique de novo') : (item.label ?? (item.status === 'buy' ? money(item.cost) : (ACTION_LABEL[item.status] ?? '')));
    return el(
      'button',
      `item ${item.status}${affordable ? ' affordable' : ''}${asking ? ' asking' : ''}`,
      { type: 'button', 'data-act': action, 'data-key': item.key, ...(item.confirm ? { 'data-confirm': '1' } : {}), ...(INERT.has(item.status) ? { disabled: '' } : {}) },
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
  const signature = () =>
    current + (confirming && performance.now() < confirming.until ? confirming.key : '') + shopItems(current, state).map(i => `${i.key}${i.status}${i.cost}${i.level}${i.title}${i.desc}${state.money >= i.cost}`).join('|');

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
