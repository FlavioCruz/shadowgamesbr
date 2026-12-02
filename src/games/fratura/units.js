/** Massa e porcentagem no formato do idioma da página. */
import { lang } from '../../shared/i18n.js';

const decimal = new Intl.NumberFormat(lang, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const whole = new Intl.NumberFormat(lang, { maximumFractionDigits: 0 });

/** "850 g", "4,2 kg", "120 kg". */
export const kgLabel = kg => (kg < 1 ? `${whole.format(kg * 1000)} g` : kg < 100 ? `${decimal.format(kg)} kg` : `${whole.format(kg)} kg`);
/** "62%". */
export const percent = fraction => `${whole.format(fraction * 100)}%`;
