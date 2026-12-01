/** A loja: lista de itens por aba, o que acontece ao comprar cada um e os avisos de novidade. */
import { $ } from '../core/dom.js';
import { money, volume, formatNumber } from '../core/format.js';
import { TOOLS, SLEDS, VEHICLES, FLEET, WALKERS, HELPER_SPEED as HS, DECORATIONS, UPGRADES as U, PRESTIGE, VEHICLE_UPGRADES as VU, PERKS, FOOT_UPGRADES as FU } from '../config/catalog.js';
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
  sellStock,
  incomeMult,
  prestigeGain,
  crystalsFor,
  totalForCrystals,
  nextCrystalAt,
  vLevel,
  vSpeed,
  vTopSpeed,
  vCap,
  vRate,
  vUpCost,
  decoName,
  decoCost,
  decoValue,
  fleetRate,
  hUnitRate,
  hLevel,
  hPace,
  hSpeed,
  hDig,
  helpSpeedCost,
  offlineHours,
  fLevel,
  fUpCost,
  payMode,
  unlocked,
  unlockLevel,
  toolRate,
  sledCap
} from '../game/economy.js';
import { save } from '../game/persistence.js';
import { callVehicle, fwdXZ } from '../game/vehicleControl.js';
import { cvs } from '../render/renderer.js';
import { buildTool } from '../render/viewmodel.js';
import { syncFleet } from '../render/fleet.js';
import { buildPostos } from '../render/postos.js';
import { toast } from './toast.js';
import { ui } from './hud.js';
import { sfx } from './sound.js';
import { burst, pop } from './juice.js';
import { newWinter } from '../game/actions.js';
import { isMapMode } from '../config/mode.js';
import { isClient, netBuy } from '../net/session.js';

/* o modo Níveis não tem inverno (o prêmio é o multiplicador de cada nível) */
const TABS = isMapMode() ? ['pe', 'veic', 'frota', 'fab'] : ['pe', 'veic', 'frota', 'fab', 'inv'];
let tab = 'pe';

/* ---------- itens de cada aba (dados) ---------- */
/** Modo Níveis: item que só é liberado num nível mais adiante. */
const lockText = (kind, i) => '🔒 nível ' + unlockLevel(kind, i);
const it = (k, title, desc, cost, st, lvl = '') => ({ k, title, desc, cost, st, lvl });
const sec = text => ({ sec: text });
/** Itens de uma aba. No modo Níveis, o que o nível ainda não libera nem aparece. */
function tabItems(t) {
  const out = tabItemsAll(t).filter(x => x.st !== 'lock');
  // aba vazia no começo de um nível: avisa quando o primeiro item chega
  const kind = { veic: 'veh', frota: 'fleet' }[t];
  if (kind && !out.some(x => !x.sec)) return [sec(`Ainda não há ${t === 'veic' ? 'veículos' : 'frota'} neste nível: chegam a partir do nível ${unlockLevel(kind, 0)}.`)];
  return out;
}
function tabItemsAll(t) {
  if (t === 'pe') {
    const ns = SLEDS[state.sled + 1],
      fMult = k => Math.pow(FU[k].mult, fLevel(k));
    return [
      // melhorias a pé (sem teto): valem para qualquer ferramenta e trenó
      sec(`Melhorias a pé: ${TOOLS[state.tool].n} · ${volume(toolRate())}/s · trenó ${volume(sledCap())}`),
      ...FU.map((u, k) =>
        it(`fup:${k}`, u.n, `+${Math.round((u.mult - 1) * 100)}% por nível: ${u.d}. Hoje: ×${fMult(k).toFixed(fMult(k) < 10 ? 2 : 0)}.`, fUpCost(k), 'buy', 'nível ' + fLevel(k))
      ),
      sec('Ferramentas'),
      // a atual e as próximas (as antigas somem para a lista não crescer)
      ...TOOLS.map((x, i) =>
        i >= Math.max(1, state.tool)
          ? it('tool:' + i, x.n, `${x.d} ${volume(x.rate * fMult(0))}/s · raio ${formatNumber(x.r)} m`, x.c, i <= state.tool ? 'own' : unlocked('tool', i) ? 'buy' : 'lock', unlocked('tool', i) ? '' : lockText('tool', i))
          : null
      ).filter(Boolean),
      sec('Carga e roupa'),
      ns && !unlocked('sled', state.sled + 1)
        ? it('sled', ns.n, `Carrega ${volume(ns.v * fMult(1))} de neve (hoje: ${volume(sledCap())}).`, ns.c, 'lock', lockText('sled', state.sled + 1))
        : it('sled', ns ? ns.n : 'Trenó', ns ? `Carrega ${volume(ns.v * fMult(1))} de neve (hoje: ${volume(sledCap())}).` : 'O maior trenó que existe.', ns ? ns.c : 0, ns ? 'buy' : 'max', SLEDS[state.sled].n),
      it('boots', 'Botas de neve', 'Afunda menos e anda mais rápido na neve fofa.', bootCost(), state.boots >= U.boots.max ? 'max' : 'buy', 'nível ' + state.boots)
    ];
  }
  if (t === 'veic') {
    const out = [];
    // melhorias do veículo em uso (motor, caçamba, ferramenta), sem teto
    if (state.cur >= 0) {
      const i = state.cur,
        V = VEHICLES[i];
      out.push(sec(`Melhorias: ${V.n}`));
      VU.forEach((u, k) => {
        const lv = vLevel(i, k),
          now = k === 0 ? `${formatNumber(vSpeed(i))} m/s (máxima: ${formatNumber(vTopSpeed(i))} m/s)` : k === 1 ? volume(vCap(i)) : volume(vRate(i)) + '/s',
          pct = Math.round((u.mult - 1) * 100),
          desc = lv >= u.max ? `Na velocidade máxima: ${formatNumber(vSpeed(i))} m/s.` : `+${pct}% por nível: ${u.d}. Hoje: ${now}.`;
        out.push(it(`vup:${i}:${k}`, u.n, desc, vUpCost(i, k), lv >= u.max ? 'max' : 'buy', isFinite(u.max) ? `nível ${lv}/${u.max}` : `nível ${lv}`));
      });
      out.push(sec('Garagem'));
    }
    VEHICLES.forEach((v, i) => {
      const d = state.own[i]
        ? `${v.d} ${volume(vRate(i))}/s · carga ${volume(vCap(i))} · ${formatNumber(vSpeed(i))} m/s · alcance ${formatNumber(v.r)} m`
        : `${v.d} ${volume(v.rate)}/s · carga ${volume(v.cap)} · ${formatNumber(v.sp)} m/s · alcance ${formatNumber(v.r)} m`;
      out.push(
        state.own[i]
          ? it('call:' + i, v.n, d, 0, 'act', state.cur === i ? 'Chamar aqui' : 'Usar este')
          : it('veh:' + i, v.n, d, v.c, unlocked('veh', i) ? 'buy' : 'lock', unlocked('veh', i) ? '' : lockText('veh', i))
      );
    });
    return out;
  }
  if (t === 'frota') {
    const out = [
      sec(
        `Saem da fábrica, cavam a neve de verdade até encher a bolsa e voltam para descarregar no funil. Até ${FLEET[0].max} de cada tipo; a melhoria Velocidade faz todos do tipo andarem, cavarem e descarregarem mais rápido (+${Math.round((HS.mult - 1) * 100)}% por nível, até a velocidade máxima). Continuam trabalhando com o jogo fechado.`
      )
    ];
    FLEET.forEach((f, i) => {
      const n = state.help[i],
        open = unlocked('fleet', i),
        walker = i < WALKERS,
        each = hUnitRate(i),
        d = walker
          ? `Anda a ${formatNumber(hSpeed(i))} m/s, cava ${volume(hDig(i))}/s e leva ${volume(f.bag)} por viagem: ~${volume(each)}/s cada${n > 1 ? `, ~${volume(fleetRate(i))}/s com os ${n}` : ''}.`
          : `Estrutura da base: suga ${volume(each)}/s do continente inteiro.`;
      out.push(it('help:' + i, f.n, d, helpCost(i), !open ? 'lock' : n >= f.max ? 'max' : 'buy', open ? `${n}/${f.max}` : lockText('fleet', i)));
      if (open && n > 0) {
        const lv = hLevel(i);
        out.push(
          it(
            'hsp:' + i,
            `${HS.n}: ${f.n}`,
            lv >= HS.max ? `Na velocidade máxima (×${formatNumber(hPace(i))}).` : `+${Math.round((HS.mult - 1) * 100)}% de ritmo para todos deste tipo (hoje ×${formatNumber(hPace(i))}).`,
            helpSpeedCost(i),
            lv >= HS.max ? 'max' : 'buy',
            `nível ${lv}/${HS.max}`
          )
        );
      }
    });
    return out;
  }
  if (t === 'fab') {
    const nd = state.deco + 1;
    return [
      it('deco', decoName(nd), `Cada boneco passa a valer ${money(decoValue(nd))} (hoje: ${money(mval())}).`, decoCost(nd), 'buy', decoName(state.deco)),
      it('motor', 'Motor turbo', `+${Math.round((U.motor.mult - 1) * 100)}% de velocidade na fábrica. Hoje: ${volume(facRate())}/s.`, motorCost(), state.motor >= U.motor.max ? 'max' : 'buy', 'nível ' + state.motor),
      it('lines', 'Nova linha de produção', `Multiplica por ${formatNumber(U.lines.mult)} a neve que a fábrica processa.`, lineCost(), state.lines >= U.lines.max ? 'max' : 'buy', state.lines + 1 + ' linha' + (state.lines ? 's' : '')),
      it('auto', 'Vendedor automático', 'Vende os bonecos assim que ficam prontos (também com o jogo fechado).', U.auto, state.auto ? 'own' : 'buy'),
      it('posto', 'Posto de coleta aqui', 'Constrói um posto onde você está. Descarregue nele de qualquer lugar do continente.', postoCost(), state.postos.length >= U.posto.max ? 'max' : 'buy', state.postos.length + ' postos'),
      it('det', 'Detector de baús', 'Mostra a direção do baú enterrado mais próximo.', U.det, state.det ? 'own' : 'buy'),
      it('tele', 'Teletransporte de carga', 'Aperte R para mandar a carga para a fábrica de onde estiver.', U.tele, state.tele ? 'own' : 'buy')
    ];
  }
  if (t === 'inv') return winterItems();
  return [];
}
function winterItems() {
  const owned = state.crystals || 0,
    total = state.totalEarned || 0,
    gain = prestigeGain(),
    now = incomeMult(),
    after = 1 + (owned + gain) * PRESTIGE.bonus,
    next = nextCrystalAt(),
    first = owned === 0 && (state.prestiges || 0) === 0;
  const out = [
    {
      html: `<div class="winter">
        <div class="wrow"><span>Cristais de Gelo</span><b>❄ ${formatNumber(owned)}</b></div>
        <div class="wrow"><span>Bônus de renda</span><b>×${now.toFixed(1)}</b></div>
        <div class="wrow"><span>Ganho em todos os invernos</span><b>${money(total)}</b></div>
        <div class="wrow"><span>Ganho nesta temporada</span><b>${money(state.earned)}</b></div>
        <div class="wrow"><span>Invernos completados</span><b>${formatNumber(state.prestiges || 0)}</b></div>
        <p>Um novo inverno soterra o continente de novo e recomeça tudo (dinheiro, ferramentas, veículos, frota e fábrica). Você fica com os Cristais de Gelo: cada um soma +${Math.round(PRESTIGE.bonus * 100)}% a toda a renda, para sempre.</p>
        <p>Os cristais vêm de tudo o que você já ganhou, somando todos os invernos: ${formatNumber(PRESTIGE.k)} com ${money(PRESTIGE.min)}, ${formatNumber(PRESTIGE.k * 2)} com ${money(totalForCrystals(PRESTIGE.k * 2))}, ${formatNumber(PRESTIGE.k * 3)} com ${money(totalForCrystals(PRESTIGE.k * 3))}… Cada novo inverno dá os que ainda faltam.</p>
        <p class="mut">A frota e a fábrica continuam trabalhando com o jogo fechado, por até ${offlineHours()} h.</p>
        <div class="perks"><b>Lembranças do inverno</b> <span class="mut">(permanentes, liberadas pelos cristais)</span>
        ${PERKS.map(p => `<div class="perk ${(state.crystals || 0) >= p.at ? 'on' : ''}"><span>${(state.crystals || 0) >= p.at ? '✔' : '❄ ' + formatNumber(p.at)}</span> ${p.n}</div>`).join('')}</div>
      </div>`
    }
  ];
  if (gain >= 1)
    out.push(it('winter', 'Começar um novo inverno', `Ganha +${formatNumber(gain)} cristal${gain > 1 ? 'is' : ''}: renda ×${now.toFixed(1)} → ×${after.toFixed(1)}. O próximo cristal vem com ${money(next)} no total.`, 0, 'act', '+' + formatNumber(gain) + ' ❄'));
  else {
    // barra do último limiar alcançado até o próximo
    const prev = owned > 0 ? totalForCrystals(Math.max(crystalsFor(), owned)) : 0,
      f = Math.min(1, Math.max(0, (total - prev) / Math.max(1, next - prev)));
    const title = first
      ? `Primeiro inverno com ${money(PRESTIGE.min)} ganhos no total`
      : `Próximo cristal com ${money(next)} ganhos no total`;
    out.push({
      html: `<div class="winter locked"><b>${title}</b>
        <div class="bar"><i style="width:${(f * 100).toFixed(1)}%"></i></div>
        <span class="mut">Faltam ${money(Math.max(0, next - total))} de ganho (dinheiro gasto também conta).</span></div>`
    });
  }
  return out;
}

/* ---------- desenho ---------- */
function itemHtml(x) {
  if (x.sec) return `<div class="sec">${x.sec}</div>`;
  if (x.html) return x.html;
  const p = x.st === 'own' ? 'Comprado' : x.st === 'max' ? 'Máximo' : x.st === 'act' || x.st === 'lock' ? x.lvl : money(x.cost);
  const cls = [x.st === 'own' || x.st === 'max' || x.st === 'lock' ? 'owned' : '', x.st === 'lock' ? 'locked' : '', x.st === 'act' ? 'act' : '', x.k === 'winter' ? 'prestige' : ''].join(' ');
  return `<button class="item ${cls}" data-k="${x.k}" data-cost="${x.st === 'buy' ? x.cost : x.st === 'act' ? 0 : -1}"><span><b>${x.title}</b>${x.lvl && x.st !== 'act' && x.st !== 'lock' ? `<span class="lvl">${x.lvl}</span>` : ''}</span><span class="price">${p}</span><small>${x.desc}</small></button>`;
}
export function renderShop() {
  winterArmed = false; // redesenhar a loja (outra aba, abrir de novo) desarma a confirmação
  $('list').innerHTML = tabItems(tab).map(itemHtml).join('');
  refreshShop();
}

/* ---------- o que dá para comprar agora (selos e aviso de novidade) ---------- */
const everAffordable = new Set();
const LEVEL = { deco: () => state.deco, sled: () => state.sled, lines: () => state.lines };
// melhoria de veículo: cada nível novo conta como novidade
const levelOf = k =>
  LEVEL[k] ? LEVEL[k]() : k.startsWith('vup:') ? state.vup[+k.split(':')[1] * 3 + +k.split(':')[2]] : k.startsWith('fup:') ? fLevel(+k.split(':')[1]) : k.startsWith('hsp:') ? hLevel(+k.split(':')[1]) : '';
function affordableByTab() {
  const out = {};
  for (const t of TABS) {
    if (t === 'inv') {
      out[t] = prestigeGain() >= 1 ? ['winter'] : [];
      continue;
    }
    out[t] = tabItems(t)
      .filter(x => x.st === 'buy' && state.money >= x.cost)
      .map(x => x.k);
  }
  return out;
}
let lastCount = -1;
export function refreshShop() {
  for (const b of $('list').querySelectorAll('.item')) {
    const c = +b.dataset.cost;
    b.disabled = c < 0 || state.money < c;
  }
  const by = affordableByTab();
  let total = 0,
    fresh = false;
  for (const t of TABS) {
    const keys = by[t];
    total += keys.length;
    const tb = document.querySelector(`.tab[data-tab="${t}"]`);
    if (tb) tb.dataset.n = keys.length ? keys.length : '';
    for (const k of keys) {
      // "novidade" = item que nunca tinha ficado ao alcance nesta sessão (um tier novo de frota,
      // a próxima decoração, trenó ou linha…). Comprar mais um do mesmo não toca o aviso.
      const id = k + ':' + levelOf(k);
      if (!everAffordable.has(id)) {
        everAffordable.add(id);
        fresh = true;
      }
    }
  }
  const sb = $('shopBtn');
  sb.dataset.n = total ? total : '';
  if (fresh && lastCount >= 0 && !$('shop').classList.contains('open')) {
    sfx.unlock();
    pop(sb);
  }
  lastCount = total;
}

/* ---------- compras ---------- */
// confirmação do novo inverno: fica armada até confirmar, trocar de aba ou fechar a loja (sem prazo)
let winterArmed = false;
/* multijogador: o que é de cada jogador e quanto custa (o anfitrião desconta do caixa da sala) */
const PERSONAL_BUY = ['tool', 'sled', 'boots', 'veh', 'fup', 'vup'];
function personalCost(k) {
  const [a, b, c] = k.split(':'),
    i = +b;
  if (a === 'tool') return TOOLS[i]?.c;
  if (a === 'sled') return SLEDS[state.sled + 1]?.c;
  if (a === 'boots') return bootCost();
  if (a === 'veh') return VEHICLES[i]?.c;
  if (a === 'fup') return fUpCost(i);
  if (a === 'vup') return vUpCost(i, +c);
}
/** O anfitrião liberou a compra pessoal (já pagou): aplica sem descontar. */
export function grantBuy(k) {
  payMode.free = true;
  try {
    buy(k, null, null, true);
  } finally {
    payMode.free = false;
  }
}
export function buy(k, btn, at = null, granted = false) {
  const [a, b, c] = k.split(':'),
    i = +b;
  if (isClient() && !granted && a !== 'call' && a !== 'winter') {
    // quem entrou na sala pede ao anfitrião; ele confere o caixa e responde
    if (PERSONAL_BUY.includes(a)) {
      const cost = personalCost(k);
      if (!(cost <= state.money)) return;
      netBuy(k, cost);
    } else netBuy(k, 0, { x: state.inV ? ride.x : player.x, z: state.inV ? ride.z : player.z, yaw: state.inV ? ride.yaw : 0 });
    sfx.buy();
    return;
  }
  if ((a === 'tool' && !unlocked('tool', i)) || (a === 'veh' && !unlocked('veh', i)) || ((a === 'help' || a === 'hsp') && !unlocked('fleet', i)) || (a === 'sled' && !unlocked('sled', state.sled + 1))) return;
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
    if (state.boots >= U.boots.max || !pay(bootCost())) return;
    state.boots++;
  } else if (a === 'veh') {
    if (state.own[i] || !pay(VEHICLES[i].c)) return;
    state.own[i] = true;
    callVehicle(i);
    toast(VEHICLES[i].n + ' chegou! Chegue perto e aperte E.', 'gold');
  } else if (a === 'fup') {
    if (!pay(fUpCost(i))) return;
    state.fup = [...(state.fup || [0, 0])];
    state.fup[i]++;
    toast(`${FU[i].n} nível ${fLevel(i)}`, 'gold');
  } else if (a === 'vup') {
    const kk = +c;
    if (!state.own[i] || !pay(vUpCost(i, kk))) return;
    state.vup[i * 3 + kk]++;
    toast(`${VEHICLES[i].n}: ${VU[kk].n} nível ${vLevel(i, kk)}`, 'gold');
  } else if (a === 'call') {
    callVehicle(i);
    toggleShop(false);
    return;
  } else if (a === 'help') {
    if (state.help[i] >= FLEET[i].max || !pay(helpCost(i))) return;
    state.help[i]++;
    syncFleet(true);
    toast(FLEET[i].n + (i < WALKERS ? ` (${state.help[i]}/${FLEET[i].max}) saiu para cavar!` : ' entrou em operação sobre a base!'), 'gold');
  } else if (a === 'hsp') {
    if (!state.help[i] || hLevel(i) >= HS.max || !pay(helpSpeedCost(i))) return;
    state.hsp = [...(state.hsp || Array(FLEET.length).fill(0))];
    state.hsp[i]++;
    toast(`${FLEET[i].n}: ${HS.n} nível ${hLevel(i)}`, 'gold');
  } else if (a === 'deco') {
    if (!pay(decoCost(state.deco + 1))) return;
    state.deco++;
    toast('Novo modelo: ' + decoName(state.deco), 'gold');
  } else if (a === 'export-removido') {
  } else if (a === 'motor') {
    if (state.motor >= U.motor.max || !pay(motorCost())) return;
    state.motor++;
  } else if (a === 'lines') {
    if (state.lines >= U.lines.max || !pay(lineCost())) return;
    state.lines++;
  } else if (a === 'auto') {
    if (state.auto || !pay(U.auto)) return;
    state.auto = true;
    sellStock();
  } else if (a === 'posto') {
    if (state.postos.length >= U.posto.max || !pay(postoCost())) return;
    const [fx, fz] = fwdXZ();
    // (no multijogador, o posto sai onde está quem pediu)
    const x = (at ? at.x : state.inV ? ride.x : player.x) + fx * 6,
      z = (at ? at.z : state.inV ? ride.z : player.z) + fz * 6;
    state.postos.push({ x, z });
    buildPostos();
    toast('Posto de coleta construído!', 'gold');
  } else if (a === 'det') {
    if (state.det || !pay(U.det)) return;
    state.det = true;
  } else if (a === 'tele') {
    if (state.tele || !pay(U.tele)) return;
    state.tele = true;
  } else if (a === 'winter') {
    // confirma com um segundo clique: recomeça tudo
    if (!winterArmed) {
      winterArmed = true;
      if (btn) {
        btn.querySelector('small').textContent = 'Clique de novo para confirmar. Dinheiro, frota, veículos e fábrica voltam ao início.';
        btn.querySelector('.price').textContent = 'Confirmar';
      }
      sfx.nope();
      return;
    }
    winterArmed = false;
    if (newWinter()) {
      renderShop();
      ui();
    }
    return;
  }
  // juice da compra
  sfx.buy();
  if (btn) {
    const r = btn.getBoundingClientRect();
    burst(r.right - 40, r.top + r.height / 2, { n: 10, color: '#ffd166', spread: 60 });
  }
  renderShop();
  const nb = $('list').querySelector(`.item[data-k="${k}"]`);
  if (nb) pop(nb, 'bought');
  pop($('sMoney'), 'spend');
  ui();
  save();
}
$('list').addEventListener('click', e => {
  const b = e.target.closest('.item');
  if (b && !b.disabled) buy(b.dataset.k, b);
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
/** Abre a loja direto numa aba. */
export function openShopTab(t) {
  tab = t;
  document.querySelectorAll('.tab').forEach(x => x.setAttribute('aria-selected', x.dataset.tab === t));
  toggleShop(true);
}
