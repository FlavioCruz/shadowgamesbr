/**
 * Relatórios de erros, logs e desempenho para o Sentry (projeto shadowgames-web), para investigar
 * problemas dos jogos em aparelhos de verdade.
 *
 * Só liga no site publicado: nunca no `npm run dev` nem nos testes em localhost (lá dá para ligar com
 * ?telemetria no endereço, para conferir). O SDK, mais pesado, vem num pedaço separado baixado em
 * paralelo (telemetry-sentry.js): o jogo abre sem esperar por ele, e o que acontecer antes de ele
 * chegar (erros, logs, medidas) fica guardado e é enviado depois.
 *
 * Sem cookies, IP ou dados pessoais: vão o jogo, as versões, o idioma, o aparelho e o que deu errado.
 */
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;
const forced = typeof location !== 'undefined' && new URLSearchParams(location.search).has('telemetria');
/** A telemetria está ligada nesta página? */
export const telemetryOn = typeof window !== 'undefined' && !!import.meta.env?.PROD && (forced || !LOCAL.test(location.hostname));

const MAX_PENDING = 200;
let sdk = null;
const pending = [];
/** Roda já, se o SDK chegou; senão, guarda para quando chegar. */
const whenReady = action => {
  if (!telemetryOn) return;
  if (sdk) action(sdk);
  else if (pending.length < MAX_PENDING) pending.push(action);
};

/**
 * Liga a telemetria da página. game: o slug do jogo (ou nada, nas páginas do site). Chame no começo do
 * ponto de entrada da página.
 * @param {{ game?: string | null }} [options]
 */
export function startTelemetry({ game = null } = {}) {
  if (!telemetryOn || startTelemetry.started) return;
  startTelemetry.started = true;
  // erros de antes de o SDK chegar (ele mesmo pega os de depois)
  const early = event => whenReady(s => s.captureException(event.reason ?? event.error ?? new Error(event.message)));
  addEventListener('error', early);
  addEventListener('unhandledrejection', early);
  import('./telemetry-sentry.js')
    .then(module => {
      removeEventListener('error', early);
      removeEventListener('unhandledrejection', early);
      sdk = module.init({ game, local: forced && LOCAL.test(location.hostname) });
      for (const action of pending.splice(0)) action(sdk);
    })
    .catch(() => (pending.length = 0)); // bloqueador de anúncios, sem rede: o jogo segue sem telemetria
}

/** Log para investigar (level: 'info', 'warn' ou 'error'); attributes viram campos pesquisáveis. */
export const log = (level, message, attributes = {}) => whenReady(s => s.log(level, message, attributes));
/** Um erro tratado pelo jogo (que não chega a quebrar a página), com o contexto de onde aconteceu. */
export const reportError = (error, attributes = {}) => whenReady(s => s.captureException(error, attributes));
/** Uma duração (ms), como o tempo para abrir o 3D ou montar um mapa. */
export const timing = (name, ms, attributes = {}) => whenReady(s => s.timing(name, ms, attributes));
/** Marca que vale para tudo o que a página mandar depois (modo de jogo, qualidade gráfica, placa de vídeo…). */
export const tag = (key, value) => whenReady(s => s.tag(key, value));

/** A placa de vídeo de um contexto WebGL (quando o navegador conta), para separar problemas por GPU. */
export function tagGpu(gl) {
  if (!telemetryOn || !gl) return;
  try {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    tag('gpu', String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).slice(0, 120));
  } catch {
    /* sem informação da placa */
  }
}

const FRAME_REPORT_EVERY = 30; // s entre um resumo e outro
const LONG_FRAME = 0.1; // s: um quadro mais longo que isto é uma travada que o jogador sente
/**
 * Medidor de desempenho do jogo: chame tick(dt) a cada quadro desenhado (dt em segundos). O primeiro
 * quadro vira a medida "tempo até o primeiro quadro"; a cada 30 s vai o tempo médio de quadro e quantas
 * travadas houve. Com a aba escondida (dt muito grande) o quadro não conta.
 */
export function frameMeter(attributes = {}) {
  if (!telemetryOn) return () => {};
  let first = true,
    frames = 0,
    total = 0,
    worst = 0,
    long = 0;
  return dt => {
    if (first) {
      first = false;
      timing('jogo.primeiro_quadro', performance.now(), attributes);
      return;
    }
    if (!(dt > 0) || dt > 2) return;
    frames++;
    total += dt;
    worst = Math.max(worst, dt);
    if (dt > LONG_FRAME) long++;
    if (total < FRAME_REPORT_EVERY) return;
    whenReady(s => s.frames({ average: (total / frames) * 1000, worst: worst * 1000, long, fps: frames / total }, attributes));
    frames = total = worst = long = 0;
  };
}
