/**
 * Traduções do Bota-Abaixo (as do site vêm junto). Primeiro import da página: registra os dicionários e
 * traduz o HTML antes de o jogo montar a interface. Os módulos do jogo pegam t() daqui.
 * Cada entrada: 'original em pt-BR': [en, es, fr, it]. PORTUGAL: só o que muda em pt-PT.
 */
import { addTranslations, translatePage } from '../../shared/i18n.js';
import '../../shared/i18n-site.js';

export { t, localize, lang } from '../../shared/i18n.js';

export const ENTRIES = {};

export const PORTUGAL = {};

addTranslations(ENTRIES, PORTUGAL);
if (typeof document !== 'undefined') translatePage();
