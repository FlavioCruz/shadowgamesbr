/** "Enquanto você estava fora…": resumo dos ganhos offline. */
import { t } from '../i18n.js';
import { $ } from '../core/dom.js';
import { money, volume, formatNumber, durationLabel } from '../core/format.js';
import { offlineHours, hopperValue } from '../game/economy.js';
import { sfx } from './sound.js';
import { burst, floatFrom, centerOf } from './juice.js';

function summaryHtml(off) {
  const away = durationLabel(off.seconds),
    cap = off.capped ? ` <span class="mut">${t('(contam até {h} h)', { h: offlineHours() })}</span>` : '';
  const what = t('Os ajudantes tiraram <b>{snow}</b> de neve e a fábrica moldou <b>{n}</b> bonecos.', { snow: volume(off.mined), n: formatNumber(off.made) });
  const got = off.auto
    ? `<div class="gain">+${money(off.value)}</div>`
    : `<div class="gain">${money(off.value)}</div><p class="mut">${t('em bonecos esperando na fábrica: aperte <b>Vender</b> (ou compre o Vendedor automático).')}</p>`;
  const exp =
    off.hop > 1
      ? `<p class="mut">${t('A neve que a fábrica não deu conta está no funil (<b>{snow}</b>): aperte <b>Vender funil</b> para ganhar <b>{money}</b> por ela.', { snow: volume(off.hop), money: money(hopperValue(off.hop)) })}</p>`
      : '';
  return `<h3>${t('Enquanto você estava fora')}</h3><p>${t('Você ficou fora <b>{time}</b>', { time: away })}${cap}. ${what}</p>${got}${exp}`;
}
/** Comemora a coleta (som, partículas e o valor subindo do dinheiro). */
function celebrate(off) {
  sfx.welcome();
  const [x, y] = centerOf('sMoney');
  burst(x, y, { n: 16, color: '#ffd166', spread: 90 });
  if (off.auto) floatFrom($('sMoney'), '+' + money(off.value));
}

/**
 * Mostra o resumo. Na abertura do jogo ele entra na tela inicial (e comemora ao clicar em
 * Jogar/Continuar); quando o jogador volta de outra aba, aparece numa janelinha própria.
 */
export function showOffline(off) {
  if (!off) return;
  const start = $('start');
  if (start && !start.hidden && !start.querySelector('.offline')) {
    const box = start.querySelector('.box'),
      d = document.createElement('div');
    d.className = 'offline';
    d.innerHTML = summaryHtml(off);
    box.insertBefore(d, box.querySelector('.actions'));
    $('play').addEventListener('click', () => setTimeout(() => celebrate(off), 120), { once: true });
    return;
  }
  document.getElementById('welcome')?.remove();
  const w = document.createElement('div');
  w.className = 'ui';
  w.id = 'welcome';
  w.setAttribute('role', 'dialog');
  w.innerHTML = `<div class="box offline">${summaryHtml(off)}<button class="btn" id="collect">${off.auto ? t('Coletar') : t('Continuar')}</button></div>`;
  document.body.appendChild(w);
  const close = () => {
    w.remove();
    celebrate(off);
  };
  $('collect').addEventListener('click', close);
  $('collect').focus();
}
