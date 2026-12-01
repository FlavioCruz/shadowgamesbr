/** Unidades de madeira para a tela: gramas, kg e toneladas. */
import { formatNumber } from '../../../shared/format.js';

export function kgLabel(kg) {
  if (kg < 1) return `${formatNumber(Math.round(kg * 1000))} g`;
  if (kg < 1000) return `${formatNumber(kg)} kg`;
  return `${formatNumber(kg / 1000)} t`;
}
