/**
 * O tempo: sol, céu nublado ou chuva. Muda sozinho a cada 3 horas do jogo (3 minutos), com a chance de chuva da
 * cidade (City.weather), e nunca na primeira volta: o jogo abre com sol. O céu fecha-se em ~40 s, a chuva começa
 * quando o céu já está quase fechado, o chão molha-se em ~25 s de chuva e seca devagar (~4 min). Os valores vão para
 * os uniformes partilhados (shared.overcast, rain, wet), que o céu, a luz, a névoa e o chão leem.
 */
import { shared } from '../render/shaders.ts';

export type Sky3 = 0 | 1 | 2;
export const WEATHER_NAMES = ['sol', 'céu nublado', 'chuva'] as const;

const approach = (v: number, target: number, rate: number, dt: number) => (v < target ? Math.min(target, v + rate * dt) : Math.max(target, v - rate * dt));

export class Weather {
  state: Sky3 = 0;
  overcast = 0;
  rain = 0;
  wet = 0;
  private timer = 0;
  private turn = 0;
  private chance: number;
  /** chance: a parte das mudanças que trazem chuva (o mesmo para o céu nublado sem chuva). */
  constructor(chance = 0.25) {
    this.chance = chance;
  }

  /** Muda já para um estado; `instant`: sem transição (para as capturas). */
  set(state: Sky3, instant = false): void {
    this.state = state;
    this.timer = 0;
    if (instant) {
      this.overcast = state >= 1 ? 1 : 0;
      this.rain = state === 2 ? 1 : 0;
      this.wet = state === 2 ? 1 : 0;
      this.apply();
    }
  }

  update(dt: number): void {
    this.timer += dt;
    if (this.timer > 180) {
      this.timer = 0;
      // a primeira volta fica sempre com o tempo do começo
      if (this.turn++ > 0) {
        const r = Math.random();
        this.state = r < this.chance ? 2 : r < this.chance * 2 ? 1 : 0;
      }
    }
    this.overcast = approach(this.overcast, this.state >= 1 ? 1 : 0, 1 / 40, dt);
    const raining = this.state === 2 && this.overcast > 0.7;
    this.rain = approach(this.rain, raining ? 1 : 0, raining ? 1 / 15 : 1 / 8, dt);
    this.wet = this.rain > 0.15 ? Math.min(1, this.wet + (dt / 25) * this.rain) : Math.max(0, this.wet - dt / 240);
    this.apply();
  }

  private apply(): void {
    shared.overcast.value = this.overcast;
    shared.rain.value = this.rain;
    shared.wet.value = this.wet;
  }
}
