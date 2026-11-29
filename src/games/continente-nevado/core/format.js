/** Formatação de números para a interface (pt-BR). */
const COMPACT = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
export const formatNumber = n => {
  n = +n || 0;
  const a = Math.abs(n);
  if (a < 10) return n.toLocaleString('pt-BR', { maximumFractionDigits: a < 1 ? 2 : 1 });
  if (a < 10000) return Math.floor(n).toLocaleString('pt-BR');
  if (a < 1e15) return COMPACT.format(n);
  return n.toExponential(2).replace('.', ',');
};
export const money = n => 'R$ ' + formatNumber(n);
export const volume = n => formatNumber(n) + ' m³';
export const distanceLabel = m => (m < 1000 ? Math.round(m) + ' m' : formatNumber(m / 1000) + ' km');
export const depthLabel = m =>
  m < 1
    ? Math.round(m * 100) + ' cm'
    : m < 1000
      ? formatNumber(m) + ' m'
      : (m / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' km';
