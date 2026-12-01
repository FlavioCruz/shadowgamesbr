/** Visual de desenho: a implementação é a base 3D comum (src/shared/three/toon.js). */
import { gfx } from '../core/settings.js';
import { setOutlinesVisible } from '../../../shared/three/toon.js';

export { outline, addOutline } from '../../../shared/three/toon.js';

/** Liga ou desliga os contornos conforme o gráfico escolhido (Baixo desliga). */
export function applyOutlineSetting() {
  setOutlinesVisible(gfx().post !== false && gfx().shadow > 0);
}
applyOutlineSetting();
