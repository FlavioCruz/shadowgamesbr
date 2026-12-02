/**
 * O SDK do Sentry, num pedaço separado (src/shared/telemetry.js o baixa em paralelo, só no site
 * publicado). Erros, rastros de desempenho (abertura da página, Web Vitals), logs (inclusive os avisos e
 * erros do console) e a gravação da sessão só quando há erro.
 */
import * as Sentry from '@sentry/browser';
import { APP_VERSION, gameVersion } from './version.js';
import { lang } from './i18n.js';

const DSN = 'https://1ab93bd843097e56c5e7c4d4b3399598@o4512529179475968.ingest.de.sentry.io/4512529192517712';
/* no site publicado, uma parte dos rastros (cabe no plano grátis); conferindo localmente, todos */
const TRACES = { production: 0.2, local: 1 };

export function init({ game, local }) {
  Sentry.init({
    dsn: DSN,
    release: `shadowgames@${APP_VERSION}`,
    environment: local ? 'local' : 'production',
    integrations: [
      Sentry.browserTracingIntegration(),
      // grava a sessão para mostrar o que o jogador fez antes de um erro (o texto da tela aparece; os
      // campos de texto, como o nome no multijogador, não)
      Sentry.replayIntegration({ maskAllText: false, maskAllInputs: true, blockAllMedia: false }),
      Sentry.consoleLoggingIntegration({ levels: ['warn', 'error'] })
    ],
    tracesSampleRate: local ? TRACES.local : TRACES.production,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 1,
    dataCollection: { userInfo: false } // sem IP nem identificação de quem joga
  });
  Sentry.setTags({
    game: game || 'site',
    game_version: game ? gameVersion(game) : APP_VERSION,
    lang,
    touch: String(matchMedia('(pointer: coarse)').matches)
  });
  return {
    captureException: (error, attributes = {}) => Sentry.captureException(error, { extra: attributes }),
    log: (level, message, attributes) => (Sentry.logger[level] || Sentry.logger.info)(message, attributes),
    timing: (name, ms, attributes) => Sentry.metrics.distribution(name, ms, { unit: 'millisecond', attributes }),
    tag: (key, value) => Sentry.setTag(key, value),
    frames({ average, worst, long, fps }, attributes) {
      Sentry.metrics.distribution('jogo.tempo_de_quadro', average, { unit: 'millisecond', attributes });
      Sentry.metrics.distribution('jogo.pior_quadro', worst, { unit: 'millisecond', attributes });
      Sentry.metrics.distribution('jogo.fps', fps, { attributes });
      if (long) Sentry.metrics.count('jogo.travadas', long, { attributes });
    }
  };
}
