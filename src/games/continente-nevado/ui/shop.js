/** A loja: lista de itens por aba e o que acontece ao comprar cada um. */
import { $ } from '../core/dom.js';
import { money, volume, formatNumber } from '../core/format.js';
import { TOOLS, SLEDS, VEHICLES, FLEET, DECORATIONS } from '../config/catalog.js';
import { state, player, ride } from '../game/state.js';
import {
  pay,
  mval,
  facRate,
  motorCost,
  lineCost,
  helpCost,
  bootCost,
  postoCost,
  sellStock
} from '../game/economy.js';
import { save } from '../game/persistence.js';
import { callVehicle, fwdXZ } from '../game/vehicleControl.js';
import { cvs } from '../render/renderer.js';
import { buildTool } from '../render/viewmodel.js';
import { syncFleet } from '../render/fleet.js';
import { buildPostos } from '../render/postos.js';
import { toast } from './toast.js';
import { ui } from './hud.js';

let tab = 'pe';
function item(k, title, desc, cost, state, lvl = '') {
  const p = state === 'own' ? 'Comprado' : state === 'max' ? 'Máximo' : state === 'act' ? lvl : money(cost);
  return `<button class="item ${state === 'own' || state === 'max' ? 'owned' : ''} ${state === 'act' ? 'act' : ''}" data-k="${k}" data-cost="${state === 'buy' ? cost : state === 'act' ? 0 : -1}"><span><b>${title}</b>${lvl && state !== 'act' ? `<span class="lvl">${lvl}</span>` : ''}</span><span class="price">${p}</span><small>${desc}</small></button>`;
}
export function renderShop() {
  let h = '';
  if (tab === 'pe') {
    h =
      '<div class="sec">Ferramentas</div>' +
      TOOLS.map((t, i) =>
        i ? item('tool:' + i, t.n, `${t.d} ${volume(t.rate)}/s`, t.c, i <= state.tool ? 'own' : 'buy') : ''
      ).join('');
    const ns = SLEDS[state.sled + 1];
    h +=
      '<div class="sec">Carga e roupa</div>' +
      item(
        'sled',
        ns ? ns.n : 'Trenó',
        ns ? `Carrega ${volume(ns.v)} de neve (hoje: ${volume(SLEDS[state.sled].v)}).` : 'Trenó máximo.',
        ns ? ns.c : 0,
        ns ? 'buy' : 'max',
        SLEDS[state.sled].n
      ) +
      item(
        'boots',
        'Botas de neve',
        'Afunda menos e anda mais rápido na neve fofa.',
        bootCost(),
        state.boots >= 5 ? 'max' : 'buy',
        'nível ' + state.boots
      );
  }
  if (tab === 'veic')
    h = VEHICLES.map((v, i) =>
      state.own[i]
        ? item(
            'call:' + i,
            v.n,
            `${v.d} ${volume(v.rate)}/s · carga ${volume(v.cap)} · alcance ${formatNumber(v.r)} m`,
            0,
            'act',
            state.cur === i ? 'Chamar aqui' : 'Usar este'
          )
        : item(
            'veh:' + i,
            v.n,
            `${v.d} ${volume(v.rate)}/s · carga ${volume(v.cap)} · alcance ${formatNumber(v.r)} m`,
            v.c,
            'buy'
          )
    ).join('');
  if (tab === 'frota')
    h =
      '<div class="sec">Saem do hangar da base e trabalham sozinhos, mandando a neve direto para a fábrica</div>' +
      FLEET.map((t, i) =>
        item(
          'help:' + i,
          t.n,
          `+${volume(t.k)}/s cada`,
          helpCost(i),
          'buy',
          state.help[i] ? '× ' + state.help[i] : ''
        )
      ).join('');
  if (tab === 'fab') {
    const nd = DECORATIONS[state.deco + 1];
    h =
      item(
        'deco',
        nd ? nd.n : 'Decoração',
        nd ? `Cada boneco passa a valer ${money(nd.v)} (hoje: ${money(mval())}).` : 'Bonecos lendários.',
        nd ? nd.c : 0,
        nd ? 'buy' : 'max',
        DECORATIONS[state.deco].n
      ) +
      item(
        'motor',
        'Motor turbo',
        `+35% de velocidade na fábrica. Hoje: ${volume(facRate())}/s.`,
        motorCost(),
        state.motor >= 12 ? 'max' : 'buy',
        'nível ' + state.motor
      ) +
      item(
        'lines',
        'Nova linha de produção',
        'Multiplica por 4 a neve que a fábrica processa.',
        lineCost(),
        state.lines >= 22 ? 'max' : 'buy',
        state.lines + 1 + ' linha' + (state.lines ? 's' : '')
      ) +
      item(
        'auto',
        'Vendedor automático',
        'Vende os bonecos assim que ficam prontos.',
        400,
        state.auto ? 'own' : 'buy'
      ) +
      item(
        'posto',
        'Posto de coleta aqui',
        'Constrói um posto onde você está. Descarregue nele de qualquer lugar do continente.',
        postoCost(),
        state.postos.length >= 30 ? 'max' : 'buy',
        state.postos.length + ' postos'
      ) +
      item(
        'det',
        'Detector de baús',
        'Mostra a direção do baú enterrado mais próximo.',
        5000,
        state.det ? 'own' : 'buy'
      ) +
      item(
        'tele',
        'Teletransporte de carga',
        'Aperte R para mandar a carga para a fábrica de onde estiver.',
        2e6,
        state.tele ? 'own' : 'buy'
      );
  }
  $('list').innerHTML = h;
  refreshShop();
}
export function refreshShop() {
  for (const b of $('list').querySelectorAll('.item')) {
    const c = +b.dataset.cost;
    b.disabled = c < 0 || state.money < c;
  }
}

export function buy(k) {
  const [a, b] = k.split(':'),
    i = +b;
  if (a === 'tool') {
    if (i <= state.tool || !pay(TOOLS[i].c)) return;
    state.tool = i;
    buildTool();
    toast('Nova ferramenta: ' + TOOLS[i].n, 'gold');
  } else if (a === 'sled') {
    const n = SLEDS[state.sled + 1];
    if (!n || !pay(n.c)) return;
    state.sled++;
  } else if (a === 'boots') {
    if (state.boots >= 5 || !pay(bootCost())) return;
    state.boots++;
  } else if (a === 'veh') {
    if (state.own[i] || !pay(VEHICLES[i].c)) return;
    state.own[i] = true;
    callVehicle(i);
    toast(VEHICLES[i].n + ' chegou! Chegue perto e aperte E.', 'gold');
  } else if (a === 'call') {
    callVehicle(i);
    toggleShop(false);
  } else if (a === 'help') {
    if (!pay(helpCost(i))) return;
    state.help[i]++;
    syncFleet(true);
    toast(FLEET[i].n + (i < 6 ? ' saiu do hangar da base!' : ' entrou em operação sobre a base!'), 'gold');
  } else if (a === 'deco') {
    const d = DECORATIONS[state.deco + 1];
    if (!d || !pay(d.c)) return;
    state.deco++;
    toast('Novo modelo: ' + d.n, 'gold');
  } else if (a === 'motor') {
    if (state.motor >= 12 || !pay(motorCost())) return;
    state.motor++;
  } else if (a === 'lines') {
    if (state.lines >= 22 || !pay(lineCost())) return;
    state.lines++;
  } else if (a === 'auto') {
    if (state.auto || !pay(400)) return;
    state.auto = true;
    sellStock();
  } else if (a === 'posto') {
    if (state.postos.length >= 30 || !pay(postoCost())) return;
    const [fx, fz] = fwdXZ();
    const x = (state.inV ? ride.x : player.x) + fx * 6,
      z = (state.inV ? ride.z : player.z) + fz * 6;
    state.postos.push({ x, z });
    buildPostos();
    toast('Posto de coleta construído!', 'gold');
  } else if (a === 'det') {
    if (state.det || !pay(5000)) return;
    state.det = true;
  } else if (a === 'tele') {
    if (state.tele || !pay(2e6)) return;
    state.tele = true;
  }
  renderShop();
  ui();
  save();
}
$('list').addEventListener('click', e => {
  const b = e.target.closest('.item');
  if (b && !b.disabled) buy(b.dataset.k);
});
document.querySelectorAll('.tab').forEach(t =>
  t.addEventListener('click', () => {
    tab = t.dataset.tab;
    document.querySelectorAll('.tab').forEach(x => x.setAttribute('aria-selected', x === t));
    renderShop();
  })
);
export function toggleShop(v) {
  const o = $('shop').classList.toggle('open', v);
  if (o) {
    renderShop();
    try {
      document.exitPointerLock();
    } catch (e) {}
  } else cvs.focus();
}
