/** Pequenos ajudantes de DOM comuns aos jogos do site. */

/** Cria um elemento: el('div', 'classe', { atributo: valor }, ...filhos). */
export function el(tag, className, attributes = {}, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

/** Botão com data-act (para um único ouvinte de clique tratar vários botões). */
export const actionButton = (className, label, action) => el('button', className, { type: 'button', 'data-act': action }, label);

/** Cliques em [data-act] dentro de `container` chamam handlers[data-act](elemento). */
export function wireActions(container, handlers) {
  container.addEventListener('click', event => {
    const target = event.target.closest('[data-act]');
    if (target && container.contains(target) && handlers[target.dataset.act]) handlers[target.dataset.act](target);
  });
}
