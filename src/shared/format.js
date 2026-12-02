/**
 * Formatação de números para a interface, no estilo dos jogos idle:
 * 1.25K, 4.80M, 12.4B, 1T, 22AA, 31BB… (ponto como separador decimal).
 *
 * - abaixo de 1.000: 2 algarismos significativos abaixo de 0.1 (0.05, 0.002), até 2 casas até 10 (0.25,
 *   1.5) e inteiro a partir de 10;
 * - de 1.000 em diante: 3 algarismos significativos (1.25K, 12.4K, 125K) e o sufixo do milhar;
 *   valores exatos ficam sem casas (1T, 2K);
 * - depois de T (10¹²) vêm AA (10¹⁵), BB (10¹⁸), … ZZ, e então AAA, BBB…
 */
import { lang } from './i18n.js';

const NAMED = ['', 'K', 'M', 'B', 'T'];

/** Sufixo do grupo de milhar `i` (0 = nenhum, 1 = K, …, 5 = AA, 6 = BB…). */
export function suffix(i) {
  if (i < NAMED.length) return NAMED[i];
  const n = i - NAMED.length;
  return String.fromCharCode(65 + (n % 26)).repeat(2 + Math.floor(n / 26));
}

function small(a) {
  if (a === 0) return '0';
  if (a < 0.1) return String(+a.toPrecision(2)); // 0.05, 0.002 (o preço de um palito não vira 0)
  if (a < 10) return String(+a.toFixed(a < 1 ? 2 : 1)); // 0.05, 1.5, 2
  return String(Math.floor(a));
}

export const formatNumber = n => {
  n = +n || 0;
  if (!isFinite(n)) return '∞';
  const sign = n < 0 ? '-' : '',
    a = Math.abs(n);
  if (a < 1000) return sign + small(a);
  let tier = Math.floor(Math.log10(a) / 3),
    m = a / Math.pow(1000, tier);
  const digits = m => (Math.abs(m - Math.round(m)) < 1e-9 ? 0 : m < 10 ? 2 : m < 100 ? 1 : 0);
  let s = m.toFixed(digits(m));
  if (parseFloat(s) >= 1000) {
    // 999.96K arredonda para 1000K: sobe para 1.00M
    tier++;
    m = a / Math.pow(1000, tier);
    s = m.toFixed(digits(m));
  }
  return sign + s + suffix(tier);
};
/* o dinheiro dos jogos: real no Brasil, dólar nas Américas e no inglês, euro nos outros */
const CURRENCY = { 'pt-BR': 'R$ ', 'pt-PT': '€ ', en: '$', es: '$', fr: '€ ', it: '€ ' };
export const money = n => (CURRENCY[lang] ?? '$') + formatNumber(n);
export const volume = n => formatNumber(n) + ' m³';
export const distanceLabel = m => (m < 1000 ? Math.round(m) + ' m' : formatNumber(m / 1000) + ' km');
export const depthLabel = m => (m < 1 ? Math.round(m * 100) + ' cm' : m < 1000 ? formatNumber(m) + ' m' : formatNumber(m / 1000) + ' km');
/** Duração curta e legível: "45 s", "12 min", "3 h 05 min". */
export const durationLabel = s => {
  s = Math.max(0, Math.round(s));
  if (s < 60) return s + ' s';
  const m = Math.floor(s / 60);
  if (m < 60) return m + ' min';
  return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min';
};
