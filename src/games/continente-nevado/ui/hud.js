/** Painéis de números, setas de navegação e a dica no rodapé. */
import { $ } from '../core/dom.js';
import { money, volume, formatNumber, distanceLabel, depthLabel } from '../core/format.js';
import { VEHICLES, SLEDS } from '../config/catalog.js';
import { TOTAL_SNOW } from '../world/terrain.js';
import { snowAt } from '../world/snowField.js';
import { state, player, ride, view } from '../game/state.js';
import { facRate, loadCap, loadNow, earnings, prestigeGain, hopperValue } from '../game/economy.js';
import { weather } from '../game/weather.js';
import { input } from '../input/inputState.js';
import { clock } from '../render/sky.js';
import { chestInfo } from '../render/chests.js';
import { refreshShop } from './shop.js';
import { levelHud } from './levels.js';
import { strike } from '../game/iceGame.js';
import { here, zonePct, zoneName } from '../game/areas.js';
import { LAYERS } from '../config/areas.js';
import { lvl } from '../world/level.js';
import { progress } from '../game/levelProgress.js';
import { counter, pop } from './juice.js';
import { toast } from './toast.js';
import { sfx } from './sound.js';
import { t } from '../i18n.js';

/* dinheiro animado: o número corre até o valor novo em vez de pular */
const moneyCounter = counter($('sMoney'), money);
let lastMoney = 0,
  winterHinted = false;
/** Anda as animações do HUD (chamado a cada quadro). */
export function hudTick(dt) {
  moneyCounter.tick(dt);
}
/** Pula para o valor certo sem animar (depois de carregar, recomeçar etc.). */
export function hudSnap() {
  moneyCounter.set(state.money);
  moneyCounter.snap();
  lastMoney = state.money;
}

export function ui() {
  moneyCounter.set(state.money);
  // entrou dinheiro de uma vez (venda, baú, vendedor automático): o número dá um pulo
  if (state.money - lastMoney > Math.max(earnings.rate * 2, lastMoney * 0.04) + 1) pop($('sMoney'));
  lastMoney = state.money;
  // avisa toda vez que um novo inverno volta a dar cristais (depois de cada inverno, zera)
  const gain = lvl.on ? 0 : prestigeGain(); // no modo Níveis não há inverno
  if (gain < 1) winterHinted = false;
  else if (!winterHinted) {
    winterHinted = true;
    toast(t('Novo inverno disponível: +{n} Cristais de Gelo. Veja a aba Inverno na loja.', { n: formatNumber(gain) }), 'gold');
    sfx.unlock();
  }
  $('sRate').textContent = money(earnings.rate) + '/s';
  $('sLoadName').textContent = state.inV ? VEHICLES[state.cur].n : SLEDS[state.sled].n;
  const c = loadCap(),
    l = loadNow();
  $('sLoad').textContent = `${volume(l)} / ${volume(c)}`;
  $('sBar').firstElementChild.style.width = Math.min(100, (l / c) * 100) + '%';
  $('sBar').classList.toggle('full', l >= c * 0.98);
  $('sMen').textContent = state.auto ? t('venda automática') : t('{n} bonecos', { n: formatNumber(Math.floor(state.men)) });
  $('sellBtn').disabled = state.men < 1;
  $('sellBtn').textContent = state.men >= 1 ? t('Vender {value}', { value: money(state.stock) }) : t('Vender');
  $('sHop').textContent = volume(state.hop);
  $('hopBtn').disabled = state.hop < 1e-3;
  $('hopBtn').textContent = state.hop >= 1e-3 ? t('Vender funil {value}', { value: money(hopperValue()) }) : t('Vender funil');
  $('sFac').textContent = volume(facRate()) + '/s';
  const rem = lvl.on ? progress.rem : Math.max(0, TOTAL_SNOW - state.remH - state.remP);
  if (lvl.on) $('sContL').textContent = t('Neve no nível');
  levelHud();
  // no mesmo formato dos outros valores (1.25K, 4.80M, 1.73Q…)
  $('sCont').textContent = volume(rem);
  $('sDug').textContent = volume(state.remH + state.remP);
  refreshShop();
}
export function hudSlow(info) {
  // dirigindo, a câmera fica atrás do veículo: a mira do centro da tela não serve
  document.body.classList.toggle('driving', state.inV);
  const inV = state.inV,
    x = inV ? ride.x : player.x,
    z = inV ? ride.z : player.z;
  $('sHere').textContent = depthLabel(snowAt(x, z));
  $('sArea').textContent = lvl.on ? (here.zone >= 0 ? t('{zone} · {pct}% limpa', { zone: zoneName(here.zone), pct: Math.floor(zonePct(here.zone) * 100) }) : lvl.def.n) : here.region ? here.region.n : '-';
  $('sLayer').textContent = here.depth > 0.05 ? `${LAYERS[here.layer].n} · ${depthLabel(here.depth)}` : LAYERS[0].n;
  $('sAlt').textContent = Math.round(inV ? ride.y : player.y) + ' m';
  $('sClock').textContent = clock();
  const cy = inV ? ride.yaw + view.lookYaw : view.yaw,
    arrow = (tx, tz, el) => {
      const b = Math.atan2(-(tx - x), -(tz - z));
      el.style.transform = `rotate(${-(b - cy)}rad)`;
    };
  if (info.near) {
    $('sNear').textContent = info.near.fac ? t('{distance} (fábrica)', { distance: distanceLabel(info.nd) }) : distanceLabel(info.nd);
    arrow(info.near.x, info.near.z, $('aSt'));
  }
  $('chestRow').hidden = !state.det;
  if (state.det) {
    if (chestInfo.nearest) {
      $('sChest').textContent = distanceLabel(chestInfo.nearest.d);
      arrow(chestInfo.nearest.x, chestInfo.nearest.z, $('aCh'));
    } else $('sChest').textContent = t('nenhum por perto');
  }
  const p = $('prompt');
  let tip,
    w = false;
  const l = loadNow(),
    c = loadCap(),
    V = state.cur >= 0 ? VEHICLES[state.cur] : null;
  if (!inV && strike.target) {
    tip = strike.target.b.weak.has(strike.target.v) ? t('Ponto fraco! Segure para bater: racha 3× mais rápido') : t('Segure para bater no gelo · quebre a base e a coluna inteira cai');
  } else if (l >= c * 0.98) {
    const load = { load: inV ? V.n : t('Trenó') };
    tip = state.tele ? t('{load} cheio! Siga a seta até um posto ou a fábrica (ou aperte R)', load) : t('{load} cheio! Siga a seta até um posto ou a fábrica (H volta à base)', load);
    w = true;
  } else if (!inV && V && Math.hypot(player.x - ride.x, player.z - ride.z) < V.len / 2 + V.w / 2 + 5)
    tip = t('Aperte E para entrar: {vehicle}', { vehicle: V.n });
  else if (inV)
    tip = V.fly ? t('Segure clique/F para sugar · W/S acelera · A/D vira · Espaço sobe, X desce · E sai') : t('Segure clique/F para coletar · W/S acelera · A/D vira · E sai');
  else if (state.men >= 1 && !state.auto) {
    tip = t('{n} bonecos prontos: aperte Vender', { n: formatNumber(Math.floor(state.men)) });
    w = true;
  } else if (weather.blizzard > 0) tip = t('Nevasca! Pouca visibilidade: siga as setas do painel');
  else if (!input.locked && !input.lockFail && !document.body.classList.contains('touch'))
    tip = t('Clique na tela para controlar a câmera com o mouse');
  else
    tip = document.body.classList.contains('touch')
      ? t('Mire na neve e segure Escavar')
      : input.lockFail
        ? t('Arraste para olhar · segure F para escavar')
        : t('Mire na neve e segure o clique para escavar');
  p.textContent = tip;
  p.classList.toggle('warn', w);
}
