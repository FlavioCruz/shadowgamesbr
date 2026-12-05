/**
 * As configurações, guardadas no navegador (chave própria, com versão do formato).
 */
let KEY = 'cidade.v1';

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
  /** Qualidade gráfica. */
  quality: 'baixo' | 'medio' | 'alto' | 'ultra';
}

/** Primeira visita: placa integrada (Intel, AMD com o processador) fica no médio; as outras no alto. */
function guessQuality(): Settings['quality'] {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl!.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    if (/intel|uhd|iris|mali|adreno|apple m1|radeon\(tm\) graphics|vega \d graphics/i.test(name)) return 'medio';
    if (/swiftshader|llvmpipe|software/i.test(name)) return 'baixo';
  } catch {
    /* sem informação: fica no alto */
  }
  return 'alto';
}

const DEFAULTS: Settings = { v: 1, volume: 0.7, range: 2, scale: 1, sens: 1, fps: false, start: '', quality: 'alto' };

/** Cada cidade guarda as suas (chave própria, lugar de partida por omissão). */
export function settingsFor(key: string, start: string): void {
  KEY = key;
  DEFAULTS.start = start;
}

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw || raw.v !== 1) return { ...DEFAULTS, quality: guessQuality() };
    const s = { ...DEFAULTS, ...raw } as Settings;
    s.volume = Math.max(0, Math.min(1, Number(s.volume) || 0));
    s.range = [1, 2, 3].includes(s.range) ? s.range : 2;
    s.scale = [0.67, 0.85, 1].includes(s.scale) ? s.scale : 1;
    s.sens = Math.max(0.3, Math.min(2.5, Number(s.sens) || 1));
    s.fps = !!s.fps;
    s.start = typeof s.start === 'string' ? s.start : DEFAULTS.start;
    s.quality = ['baixo', 'medio', 'alto', 'ultra'].includes(s.quality) ? s.quality : guessQuality();
    return s;
  } catch {
    return { ...DEFAULTS, quality: guessQuality() };
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* navegação privada sem armazenamento: fica só nesta visita */
  }
}
