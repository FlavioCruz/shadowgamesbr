import { startTelemetry, log } from './telemetry.js';
import './i18n-site.js';
import { translatePage } from './i18n.js';
import './site.css';
import './notfound.css';
import { addSnow } from './snow.js';

translatePage();
startTelemetry();
log('warn', 'página não encontrada', { path: location.pathname });
addSnow();
