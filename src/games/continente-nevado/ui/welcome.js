/** "Enquanto você estava fora…": resumo dos ganhos offline. */
import { $ } from '../core/dom.js';
import { money, volume, formatNumber, durationLabel } from '../core/format.js';
import { offlineHours, hopperValue } from '../game/economy.js';
import { sfx } from './sound.js';
import { burst, floatFrom, centerOf } from './juice.js';

function summaryHtml(off) {
  const away = durationLabel(off.seconds),
    cap = off.capped ? ` <span class="mut">(contam até ${offlineHours()} h)</span>` : '';
  const what = `Os ajudantes tiraram <b>${volume(off.mined)}</b> de neve e a fábrica moldou <b>${formatNumber(off.made)}</b> bonecos.`;
  const got = off.auto
    ? `<div class="gain">+${money(off.value)}</div>`
    : `<div class="gain">${money(off.value)}</div><p class="mut">em bonecos esperando na fábrica: aperte <b>Vender</b> (ou compre o Vendedor automático).</p>`;
  const exp = off.hop > 1 ? `<p class="mut">A neve que a fábrica não deu conta está no funil (<b>${volume(off.hop)}</b>): aperte <b>Vender funil</b> para ganhar <b>${money(hopperValue(off.hop))}</b> por ela.</p>` : '';
  return `<h3>Enquanto você estava fora</h3><p>Você ficou fora <b>${away}</b>${cap}. ${what}</p>${got}${exp}`;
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
  w.innerHTML = `<div class="box offline">${summaryHtml(off)}<button class="btn" id="collect">${off.auto ? 'Coletar' : 'Continuar'}</button></div>`;
  document.body.appendChild(w);
  const close = () => {
    w.remove();
    celebrate(off);
  };
  $('collect').addEventListener('click', close);
  $('collect').focus();
}
