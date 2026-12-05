/**
 * As configurações, guardadas no navegador (chave própria, com versão do formato).
 */
const KEY = 'aInvicta.v1';

export interface Settings {
  v: 1;
  volume: number;
  /** Raio de blocos à volta (1 = 3 × 3, 2 = 5 × 5, 3 = 7 × 7). */
  range: number;
  /** Escala da resolução (0,67 / 0,85 / 1). */
  scale: number;
  /** Sensibilidade do rato (0,3 a 2,5). */
  sens: number;
  fps: boolean;
  /** Último lugar de partida escolhido. */
  start: string;
}

const DEFAULTS: Settings = { v: 1, volume: 0.7, range: 2, scale: 1, sens: 1, fps: false, start: 'ribeira' };

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw || raw.v !== 1) return { ...DEFAULTS };
    const s = { ...DEFAULTS, ...raw } as Settings;
    s.volume = Math.max(0, Math.min(1, Number(s.volume) || 0));
    s.range = [1, 2, 3].includes(s.range) ? s.range : 2;
    s.scale = [0.67, 0.85, 1].includes(s.scale) ? s.scale : 1;
    s.sens = Math.max(0.3, Math.min(2.5, Number(s.sens) || 1));
    s.fps = !!s.fps;
    s.start = typeof s.start === 'string' ? s.start : DEFAULTS.start;
    return s;
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* navegação privada sem armazenamento: fica só nesta visita */
  }
}
