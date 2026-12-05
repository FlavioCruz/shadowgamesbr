/**
 * Tradução do site e dos jogos para o idioma do navegador.
 *
 * O texto original, em português do Brasil, é a própria chave: t('Loja') devolve 'Shop' em inglês.
 * Cada página registra os seus dicionários (addTranslations) antes de usar t(); o que faltar continua em
 * português e fica anotado em window.__i18nMissing (os testes conferem que a lista fica vazia).
 *
 * Idiomas: pt-BR (original), pt-PT, en, es, fr, it. Ordem de escolha: ?lang= no endereço (fica guardado),
 * a escolha guardada antes e a lista de idiomas do navegador. Nenhum deles serve → inglês.
 *
 * O HTML das páginas é traduzido por translatePage(): textos soltos um a um; frases com marcação no meio
 * ("Segure <b>F</b> para arrancar") de uma vez, pelo HTML de dentro. translate="no" deixa o texto de um
 * elemento como está (nomes de teclas, a logo); os atributos de acessibilidade dele ainda são traduzidos.
 */
export const LANGUAGES = [
  { id: 'pt-BR', name: 'Português (Brasil)' },
  { id: 'pt-PT', name: 'Português (Portugal)' },
  { id: 'en', name: 'English' },
  { id: 'es', name: 'Español' },
  { id: 'fr', name: 'Français' },
  { id: 'it', name: 'Italiano' }
];
export const SOURCE = 'pt-BR';
const FALLBACK = 'en';
/** Ordem das traduções em cada entrada dos dicionários: { 'original': [en, es, fr, it] }. */
export const COLUMNS = ['en', 'es', 'fr', 'it'];
const STORAGE_KEY = 'shadowgames.lang';

/** O idioma da lista para uma etiqueta do navegador ("pt-br", "en-US", "fr"…), ou null. */
export function matchLanguage(tag) {
  const lower = String(tag || '').toLowerCase(),
    [base, region] = lower.split('-');
  if (base === 'pt') return !region || region === 'br' ? 'pt-BR' : 'pt-PT'; // Portugal, Angola, Moçambique… usam a norma europeia
  return LANGUAGES.some(l => l.id === base) ? base : null;
}

/** Escolhe o idioma (sem tocar no navegador: dá para testar). */
export function pickLanguage({ requested = null, saved = null, browser = [] } = {}) {
  for (const tag of [requested, saved, ...browser]) {
    const id = matchLanguage(tag);
    if (id) return id;
  }
  return FALLBACK;
}

const storage = {
  get() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  },
  set(id) {
    try {
      localStorage.setItem(STORAGE_KEY, id);
      return true;
    } catch {
      return false;
    }
  }
};

function detect() {
  if (typeof document === 'undefined') return SOURCE; // Node (testes): o texto original
  const requested = matchLanguage(new URLSearchParams(location.search).get('lang'));
  if (requested) storage.set(requested);
  return pickLanguage({ requested, saved: storage.get(), browser: navigator.languages?.length ? navigator.languages : [navigator.language] });
}

export const lang = detect();
const column = COLUMNS.indexOf(lang);
const table = new Map();
const missing = new Set();

/**
 * Registra traduções. entries: { 'texto original': [en, es, fr, it] }; portugal: { 'texto original':
 * 'versão de Portugal' } só com o que muda (o resto fica como no Brasil). Num jogo escrito em português de
 * Portugal (A Invicta), o original já é o de Portugal e brazil traz o que muda para o Brasil.
 */
export function addTranslations(entries, portugal = {}, brazil = {}) {
  if (lang === 'pt-PT') for (const [source, text] of Object.entries(portugal)) table.set(source, text);
  if (lang === SOURCE) for (const [source, text] of Object.entries(brazil)) table.set(source, text);
  if (column < 0) return;
  for (const [source, texts] of Object.entries(entries)) table.set(source, texts[column]);
}

function noteMissing(text) {
  if (missing.has(text)) return;
  missing.add(text);
  if (typeof window !== 'undefined') window.__i18nMissing = [...missing];
}

const fill = (text, params) => text.replace(/\{(\w+)\}/g, (match, key) => (key in params ? params[key] : match));

/** O texto no idioma da página. params preenche os {nomes} do texto: t('{n} palitos', { n: 3 }). */
export function t(text, params) {
  let out = text;
  const found = table.get(text);
  if (found !== undefined) out = found;
  else if (lang !== SOURCE && lang !== 'pt-PT') noteMissing(text);
  return params ? fill(out, params) : out;
}

/** Traduz os campos de texto (n = nome, d = descrição…) de uma lista ou de um objeto de itens, no lugar. */
export function localize(items, fields = ['n', 'd']) {
  for (const item of Array.isArray(items) ? items : Object.values(items))
    for (const field of fields) if (typeof item[field] === 'string') item[field] = t(item[field]);
  return items;
}

/* ---------- a página ---------- */
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'CANVAS', 'TEMPLATE', 'SELECT', 'TEXTAREA']);
const INLINE = new Set(['B', 'STRONG', 'I', 'EM', 'SPAN', 'KBD', 'SMALL', 'BR', 'CODE', 'SUP', 'SUB', 'MARK', 'U']);
const ATTRIBUTES = ['title', 'aria-label', 'placeholder', 'alt'];
const hasWords = text => /\p{L}{2}/u.test(text);
const squash = text => text.replace(/\s+/g, ' ').trim();

/** Frase com marcação no meio: tem texto próprio e só elementos de frase (sem id) dentro. */
function isPhrase(element) {
  const ownText = [...element.childNodes].some(node => node.nodeType === 3 && hasWords(node.nodeValue));
  if (!ownText || !element.children.length) return false;
  return [...element.querySelectorAll('*')].every(child => INLINE.has(child.tagName) && !child.id);
}

function translateText(node) {
  const text = squash(node.nodeValue);
  if (!hasWords(text)) return;
  const [, lead, , trail] = node.nodeValue.match(/^(\s*)([\s\S]*?)(\s*)$/);
  node.nodeValue = lead + t(text) + trail;
}

function translateElement(element) {
  if (SKIP.has(element.tagName.toUpperCase())) return;
  for (const name of ATTRIBUTES) {
    const value = element.getAttribute(name);
    if (value && hasWords(value)) element.setAttribute(name, t(squash(value)));
  }
  if (element.getAttribute('translate') === 'no') return;
  if (isPhrase(element)) {
    const html = squash(element.innerHTML),
      out = t(html);
    if (out !== html) element.innerHTML = out;
    return;
  }
  for (const node of [...element.childNodes]) {
    if (node.nodeType === 3) translateText(node);
    else if (node.nodeType === 1) translateElement(node);
  }
}

/** Traduz o HTML estático (e o título) da página e liga o seletor de idioma. Em pt-BR não mexe no texto. */
export function translatePage(root = typeof document === 'undefined' ? null : document.body) {
  if (!root) return;
  document.documentElement.lang = lang;
  wireLanguagePickers();
  if (lang === SOURCE && !table.size) return;
  const site = document.querySelector('meta[property="og:site_name"]')?.content;
  document.title = document.title
    .split(' · ')
    .map(part => (part === site ? part : t(part)))
    .join(' · ');
  translateElement(root);
}

/* ---------- seletor de idioma ---------- */
/** O seletor (HTML pronto, sem script): cada página o recebe no lugar de <!--LANG--> (vite.config.js). */
export const languagePickerHtml = () =>
  `<label class="lang-pick" translate="no"><span aria-hidden="true">🌐</span><select data-lang-picker aria-label="Idioma">${LANGUAGES.map(
    l => `<option value="${l.id}">${l.name}</option>`
  ).join('')}</select></label>`;

/* o seletor fica no rodapé de páginas com estilos diferentes: o visual mínimo vem junto com ele */
const PICKER_CSS =
  '.lang-pick{display:inline-flex;align-items:center;gap:4px;font-size:13px;white-space:nowrap}' +
  '.lang-pick select{font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:8px;padding:2px 6px;opacity:.85;cursor:pointer;max-width:13em}' +
  '.lang-pick select:hover,.lang-pick select:focus-visible{opacity:1}.lang-pick option{color:#111;background:#fff}';

function wireLanguagePickers() {
  const pickers = document.querySelectorAll('[data-lang-picker]');
  if (pickers.length) document.head.append(Object.assign(document.createElement('style'), { textContent: PICKER_CSS }));
  for (const select of pickers) {
    select.value = lang;
    select.setAttribute('aria-label', t('Idioma'));
    select.addEventListener('change', () => {
      const url = new URL(location.href);
      if (storage.set(select.value)) url.searchParams.delete('lang');
      else url.searchParams.set('lang', select.value); // sem como guardar: vai no endereço
      if (url.href === location.href) location.reload();
      else location.assign(url.href);
    });
  }
}
