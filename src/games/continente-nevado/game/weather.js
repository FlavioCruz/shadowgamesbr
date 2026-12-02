/** Nevascas: de tempos em tempos a neve cai mais forte e o ar fica turvo (névoa leve). */
import { t } from '../i18n.js';
import { toast } from '../ui/toast.js';
import { isMapMode } from '../config/mode.js';
/**
 * blizzard = segundos que faltam da nevasca (0 = sem nevasca);
 * k = intensidade visual de 0 a 1, que sobe e desce aos poucos (entrada e saída suaves).
 */
export const weather = { blizzard: 0, next: 150 + Math.random() * 120, k: 0 };
// #nevasca no fim do endereço abre o jogo já no meio de uma nevasca (para ver/testar o visual)
if (typeof location !== 'undefined' && /nevasca/.test(location.hash)) Object.assign(weather, { blizzard: 40, k: 1 });
export function updateWeather(dt) {
  if (isMapMode()) return; // sem nevasca nos modos de mapa (Níveis e Multijogador)
  if (weather.blizzard > 0) {
    weather.blizzard -= dt;
    if (weather.blizzard <= 0) toast('A nevasca passou.');
  } else if ((weather.next -= dt) <= 0) {
    weather.blizzard = 40;
    weather.next = 200 + Math.random() * 160;
    toast(t('Nevasca! O ar ficou turvo.'), 'warn');
  }
  const target = weather.blizzard > 0 ? 1 : 0;
  weather.k += (target - weather.k) * Math.min(1, dt / 4); // ~4 s para entrar e para sair
}
