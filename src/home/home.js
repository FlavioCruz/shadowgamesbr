import { startTelemetry } from '../shared/telemetry.js';
import '../shared/i18n-site.js';
import { translatePage } from '../shared/i18n.js';
import '../shared/site.css';
import './home.css';
import { addSnow } from '../shared/snow.js';

translatePage();
startTelemetry();
addSnow();

/* filtro por categoria: os botões mostram só a seção escolhida (e guardam a escolha no endereço, #naves) */
const chips = [...document.querySelectorAll('.filters [data-filter]')];
const sections = [...document.querySelectorAll('.category')];
const ALL = 'todos';

function showCategory(id) {
  const chosen = chips.some((chip) => chip.dataset.filter === id) ? id : ALL;
  for (const chip of chips) chip.setAttribute('aria-current', String(chip.dataset.filter === chosen));
  for (const section of sections) section.hidden = chosen !== ALL && section.dataset.category !== chosen;
}

for (const chip of chips)
  chip.addEventListener('click', (event) => {
    event.preventDefault();
    history.replaceState(null, '', chip.dataset.filter === ALL ? location.pathname : '#' + chip.dataset.filter);
    showCategory(chip.dataset.filter);
  });
addEventListener('hashchange', () => showCategory(location.hash.slice(1)));
showCategory(location.hash.slice(1) || ALL);
