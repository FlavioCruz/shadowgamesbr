/** Nevascas: de tempos em tempos a neve cai muito mais rápido e a visibilidade cai. */
import { toast } from '../ui/toast.js';
export const weather = { blizzard: 0, next: 150 + Math.random() * 120 };
export function updateWeather(dt) {
  if (weather.blizzard > 0) {
    weather.blizzard -= dt;
    if (weather.blizzard <= 0) toast('A nevasca passou.');
  } else if ((weather.next -= dt) <= 0) {
    weather.blizzard = 40;
    weather.next = 200 + Math.random() * 160;
    toast('Nevasca! A neve vai encher os buracos depressa.', 'warn');
  }
}
