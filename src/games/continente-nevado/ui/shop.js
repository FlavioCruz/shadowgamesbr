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
import { t } from '../i18n.js';

/* o modo Níveis não tem inverno (o prêmio é o multiplicador de cada nível) */
const TABS = isMapMode() ? ['pe', 'veic', 'frota', 'fab'] : ['pe', 'veic', 'frota', 'fab', 'inv'];
let tab = 'pe';

/* ---------- itens de cada aba (dados) ---------- */
/** Modo Níveis: item que só é liberado num nível mais adiante. */
const lockText = (kind, i) => t('🔒 nível {n}', { n: unlockLevel(kind, i) });
const levelText = n => t('nível {n}', { n });
const percent = mult => Math.round((mult - 1) * 100);
const it = (k, title, desc, cost, st, lvl = '') => ({ k, title, desc, cost, st, lvl });
const sec = text => ({ sec: text });
/** Itens de uma aba. No modo Níveis, o que o nível ainda não libera nem aparece. */
function tabItems(id) {
  const out = tabItemsAll(id).filter(x => x.st !== 'lock');
  // aba vazia no começo de um nível: avisa quando o primeiro item chega
  const kind = { veic: 'veh', frota: 'fleet' }[id];
  if (kind && !out.some(x => !x.sec)) {
    const n = unlockLevel(kind, 0);
    return [sec(id === 'veic' ? t('Ainda não há veículos neste nível: chegam a partir do nível {n}.', { n }) : t('Ainda não há frota neste nível: chega a partir do nível {n}.', { n }))];
  }
  return out;
}
function tabItemsAll(id) {
  if (id === 'pe') {
    const ns = SLEDS[state.sled + 1],
      fMult = k => Math.pow(FU[k].mult, fLevel(k));
    return [
      // melhorias a pé (sem teto): valem para qualquer ferramenta e trenó
      sec(t('Melhorias a pé: {tool} · {rate}/s · trenó {cap}', { tool: TOOLS[state.tool].n, rate: volume(toolRate()), cap: volume(sledCap()) })),
      ...FU.map((u, k) =>
        it(`fup:${k}`, u.n, t('+{pct}% por nível: {text}. Hoje: ×{mult}.', { pct: percent(u.mult), text: u.d, mult: fMult(k).toFixed(fMult(k) < 10 ? 2 : 0) }), fUpCost(k), 'buy', levelText(fLevel(k)))
      ),
      sec(t('Ferramentas')),
      // a atual e as próximas (as antigas somem para a lista não crescer)
      ...TOOLS.map((x, i) =>
        i >= Math.max(1, state.tool)
          ? it('tool:' + i, x.n, t('{text} {rate}/s · raio {r} m', { text: x.d, rate: volume(x.rate * fMult(0)), r: formatNumber(x.r) }), x.c, i <= state.tool ? 'own' : unlocked('tool', i) ? 'buy' : 'lock', unlocked('tool', i) ? '' : lockText('tool', i))
          : null
      ).filter(Boolean),
      sec(t('Carga e roupa')),
      ns && !unlocked('sled', state.sled + 1)
        ? it('sled', ns.n, sledText(ns, fMult(1)), ns.c, 'lock', lockText('sled', state.sled + 1))
        : it('sled', ns ? ns.n : t('Trenó'), ns ? sledText(ns, fMult(1)) : t('O maior trenó que existe.'), ns ? ns.c : 0, ns ? 'buy' : 'max', SLEDS[state.sled].n),
      it('boots', t('Botas de neve'), t('Afunda menos e anda mais rápido na neve fofa.'), bootCost(), state.boots >= U.boots.max ? 'max' : 'buy', levelText(state.boots))
    ];
  }
  if (id === 'veic') {
    const out = [];
    // melhorias do veículo em uso (motor, caçamba, ferramenta), sem teto
    if (state.cur >= 0) {
      const i = state.cur,
        V = VEHICLES[i];
      out.push(sec(t('Melhorias: {vehicle}', { vehicle: V.n })));
      VU.forEach((u, k) => {
        const lv = vLevel(i, k),
          now = k === 0 ? t('{speed} m/s (máxima: {top} m/s)', { speed: formatNumber(vSpeed(i)), top: formatNumber(vTopSpeed(i)) }) : k === 1 ? volume(vCap(i)) : volume(vRate(i)) + '/s',
          desc = lv >= u.max ? t('Na velocidade máxima: {speed} m/s.', { speed: formatNumber(vSpeed(i)) }) : t('+{pct}% por nível: {text}. Hoje: {now}.', { pct: percent(u.mult), text: u.d, now });
        out.push(it(`vup:${i}:${k}`, u.n, desc, vUpCost(i, k), lv >= u.max ? 'max' : 'buy', isFinite(u.max) ? t('nível {n}/{max}', { n: lv, max: u.max }) : levelText(lv)));
      });
      out.push(sec(t('Garagem')));
    }
    VEHICLES.forEach((v, i) => {
      const stats = state.own[i] ? { rate: vRate(i), cap: vCap(i), speed: vSpeed(i) } : { rate: v.rate, cap: v.cap, speed: v.sp },
        d = t('{text} {rate}/s · carga {cap} · {speed} m/s · alcance {r} m', { text: v.d, rate: volume(stats.rate), cap: volume(stats.cap), speed: formatNumber(stats.speed), r: formatNumber(v.r) });
      out.push(
        state.own[i]
          ? it('call:' + i, v.n, d, 0, 'act', state.cur === i ? t('Chamar aqui') : t('Usar este'))
          : it('veh:' + i, v.n, d, v.c, unlocked('veh', i) ? 'buy' : 'lock', unlocked('veh', i) ? '' : lockText('veh', i))
      );
    });
    return out;
  }
  if (id === 'frota') {
    const out = [
      sec(
        t(
          'Saem da fábrica, cavam a neve de verdade até encher a bolsa e voltam para descarregar no funil. Até {max} de cada tipo; a melhoria Velocidade faz todos do tipo andarem, cavarem e descarregarem mais rápido (+{pct}% por nível, até a velocidade máxima). Continuam trabalhando com o jogo fechado.',
          { max: FLEET[0].max, pct: percent(HS.mult) }
        )
      )
    ];
    FLEET.forEach((f, i) => {
      const n = state.help[i],
        open = unlocked('fleet', i),
        walker = i < WALKERS,
        each = hUnitRate(i),
        trip = { speed: formatNumber(hSpeed(i)), dig: volume(hDig(i)), bag: volume(f.bag), each: volume(each), total: volume(fleetRate(i)), n },
        d = walker
          ? n > 1
            ? t('Anda a {speed} m/s, cava {dig}/s e leva {bag} por viagem: ~{each}/s cada, ~{total}/s com os {n}.', trip)
            : t('Anda a {speed} m/s, cava {dig}/s e leva {bag} por viagem: ~{each}/s cada.', trip)
          : t('Estrutura da base: suga {rate}/s do continente inteiro.', { rate: volume(each) });
      out.push(it('help:' + i, f.n, d, helpCost(i), !open ? 'lock' : n >= f.max ? 'max' : 'buy', open ? `${n}/${f.max}` : lockText('fleet', i)));
      if (open && n > 0) {
        const lv = hLevel(i);
        out.push(
          it(
            'hsp:' + i,
            `${HS.n}: ${f.n}`,
            lv >= HS.max ? t('Na velocidade máxima (×{pace}).', { pace: formatNumber(hPace(i)) }) : t('+{pct}% de ritmo para todos deste tipo (hoje ×{pace}).', { pct: percent(HS.mult), pace: formatNumber(hPace(i)) }),
            helpSpeedCost(i),
            lv >= HS.max ? 'max' : 'buy',
            t('nível {n}/{max}', { n: lv, max: HS.max })
          )
        );
      }
    });
    return out;
  }
  if (id === 'fab') {
    const nd = state.deco + 1,
      postos = state.postos.length;
    return [
      it('deco', decoName(nd), t('Cada boneco passa a valer {price} (hoje: {now}).', { price: money(decoValue(nd)), now: money(mval()) }), decoCost(nd), 'buy', decoName(state.deco)),
      it('motor', t('Motor turbo'), t('+{pct}% de velocidade na fábrica. Hoje: {rate}/s.', { pct: percent(U.motor.mult), rate: volume(facRate()) }), motorCost(), state.motor >= U.motor.max ? 'max' : 'buy', levelText(state.motor)),
      it('lines', t('Nova linha de produção'), t('Multiplica por {n} a neve que a fábrica processa.', { n: formatNumber(U.lines.mult) }), lineCost(), state.lines >= U.lines.max ? 'max' : 'buy', state.lines ? t('{n} linhas', { n: state.lines + 1 }) : t('1 linha')),
      it('auto', t('Vendedor automático'), t('Vende os bonecos assim que ficam prontos (também com o jogo fechado).'), U.auto, state.auto ? 'own' : 'buy'),
      it('posto', t('Posto de coleta aqui'), t('Constrói um posto onde você está. Descarregue nele de qualquer lugar do continente.'), postoCost(), postos >= U.posto.max ? 'max' : 'buy', postos === 1 ? t('1 posto') : t('{n} postos', { n: postos })),
      it('det', t('Detector de baús'), t('Mostra a direção do baú enterrado mais próximo.'), U.det, state.det ? 'own' : 'buy'),
      it('tele', t('Teletransporte de carga'), t('Aperte R para mandar a carga para a fábrica de onde estiver.'), U.tele, state.tele ? 'own' : 'buy')
    ];
  }
  if (id === 'inv') return winterItems();
  return [];
}
/** Próximo trenó: quanto leva (com o Reforço) e quanto o atual leva. */
const sledText = (sled, reinforce) => t('Carrega {v} de neve (hoje: {now}).', { v: volume(sled.v * reinforce), now: volume(sledCap()) });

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
        <div class="wrow"><span>${t('Cristais de Gelo')}</span><b>❄ ${formatNumber(owned)}</b></div>
        <div class="wrow"><span>${t('Bônus de renda')}</span><b>×${now.toFixed(1)}</b></div>
        <div class="wrow"><span>${t('Ganho em todos os invernos')}</span><b>${money(total)}</b></div>
        <div class="wrow"><span>${t('Ganho nesta temporada')}</span><b>${money(state.earned)}</b></div>
        <div class="wrow"><span>${t('Invernos completados')}</span><b>${formatNumber(state.prestiges || 0)}</b></div>
        <p>${t('Um novo inverno soterra o continente de novo e recomeça tudo (dinheiro, ferramentas, veículos, frota e fábrica). Você fica com os Cristais de Gelo: cada um soma +{pct}% a toda a renda, para sempre.', { pct: Math.round(PRESTIGE.bonus * 100) })}</p>
        <p>${t('Os cristais vêm de tudo o que você já ganhou, somando todos os invernos: {k1} com {m1}, {k2} com {m2}, {k3} com {m3}… Cada novo inverno dá os que ainda faltam.', {
          k1: formatNumber(PRESTIGE.k),
          m1: money(PRESTIGE.min),
          k2: formatNumber(PRESTIGE.k * 2),
          m2: money(totalForCrystals(PRESTIGE.k * 2)),
          k3: formatNumber(PRESTIGE.k * 3),
          m3: money(totalForCrystals(PRESTIGE.k * 3))
        })}</p>
        <p class="mut">${t('A frota e a fábrica continuam trabalhando com o jogo fechado, por até {h} h.', { h: offlineHours() })}</p>
        <div class="perks"><b>${t('Lembranças do inverno')}</b> <span class="mut">${t('(permanentes, liberadas pelos cristais)')}</span>
        ${PERKS.map(p => `<div class="perk ${(state.crystals || 0) >= p.at ? 'on' : ''}"><span>${(state.crystals || 0) >= p.at ? '✔' : '❄ ' + formatNumber(p.at)}</span> ${p.n}</div>`).join('')}</div>
      </div>`
    }
  ];
  const winterGain = { gain: formatNumber(gain), now: now.toFixed(1), after: after.toFixed(1), next: money(next) };
  if (gain >= 1)
    out.push(
      it(
        'winter',
        t('Começar um novo inverno'),
        gain > 1
          ? t('Ganha +{gain} cristais: renda ×{now} → ×{after}. O próximo cristal vem com {next} no total.', winterGain)
          : t('Ganha +{gain} cristal: renda ×{now} → ×{after}. O próximo cristal vem com {next} no total.', winterGain),
        0,
        'act',
        '+' + formatNumber(gain) + ' ❄'
      )
    );
  else {
    // barra do último limiar alcançado até o próximo
    const prev = owned > 0 ? totalForCrystals(Math.max(crystalsFor(), owned)) : 0,
      f = Math.min(1, Math.max(0, (total - prev) / Math.max(1, next - prev)));
    const title = first ? t('Primeiro inverno com {money} ganhos no total', { money: money(PRESTIGE.min) }) : t('Próximo cristal com {money} ganhos no total', { money: money(next) });
    out.push({
      html: `<div class="winter locked"><b>${title}</b>
        <div class="bar"><i style="width:${(f * 100).toFixed(1)}%"></i></div>
        <span class="mut">${t('Faltam {money} de ganho (dinheiro gasto também conta).', { money: money(Math.max(0, next - total)) })}</span></div>`
    });
  }
  return out;
}

/* ---------- desenho ---------- */
function itemHtml(x) {
  if (x.sec) return `<div class="sec">${x.sec}</div>`;
  if (x.html) return x.html;
  const p = x.st === 'own' ? t('Comprado') : x.st === 'max' ? t('Máximo') : x.st === 'act' || x.st === 'lock' ? x.lvl : money(x.cost);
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
  for (const id of TABS) {
    if (id === 'inv') {
      out[id] = prestigeGain() >= 1 ? ['winter'] : [];
      continue;
    }
    out[id] = tabItems(id)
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
  for (const id of TABS) {
    const keys = by[id];
    total += keys.length;
    const tb = document.querySelector(`.tab[data-tab="${id}"]`);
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
    toast(t('Nova ferramenta: {tool}', { tool: TOOLS[i].n }), 'gold');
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
    toast(t('{vehicle} chegou! Chegue perto e aperte E.', { vehicle: VEHICLES[i].n }), 'gold');
  } else if (a === 'fup') {
    if (!pay(fUpCost(i))) return;
    state.fup = [...(state.fup || [0, 0])];
    state.fup[i]++;
    toast(t('{name} nível {n}', { name: FU[i].n, n: fLevel(i) }), 'gold');
  } else if (a === 'vup') {
    const kk = +c;
    if (!state.own[i] || !pay(vUpCost(i, kk))) return;
    state.vup[i * 3 + kk]++;
    toast(t('{owner}: {name} nível {n}', { owner: VEHICLES[i].n, name: VU[kk].n, n: vLevel(i, kk) }), 'gold');
  } else if (a === 'call') {
    callVehicle(i);
    toggleShop(false);
    return;
  } else if (a === 'help') {
    if (state.help[i] >= FLEET[i].max || !pay(helpCost(i))) return;
    state.help[i]++;
    syncFleet(true);
    toast(
      i < WALKERS ? t('{name} ({n}/{max}) saiu para cavar!', { name: FLEET[i].n, n: state.help[i], max: FLEET[i].max }) : t('{name} entrou em operação sobre a base!', { name: FLEET[i].n }),
      'gold'
    );
  } else if (a === 'hsp') {
    if (!state.help[i] || hLevel(i) >= HS.max || !pay(helpSpeedCost(i))) return;
    state.hsp = [...(state.hsp || Array(FLEET.length).fill(0))];
    state.hsp[i]++;
    toast(t('{owner}: {name} nível {n}', { owner: FLEET[i].n, name: HS.n, n: hLevel(i) }), 'gold');
  } else if (a === 'deco') {
    if (!pay(decoCost(state.deco + 1))) return;
    state.deco++;
    toast(t('Novo modelo: {name}', { name: decoName(state.deco) }), 'gold');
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
    toast(t('Posto de coleta construído!'), 'gold');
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
        btn.querySelector('small').textContent = t('Clique de novo para confirmar. Dinheiro, frota, veículos e fábrica voltam ao início.');
        btn.querySelector('.price').textContent = t('Confirmar');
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
document.querySelectorAll('.tab').forEach(button =>
  button.addEventListener('click', () => {
    tab = button.dataset.tab;
    document.querySelectorAll('.tab').forEach(x => x.setAttribute('aria-selected', x === button));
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
export function openShopTab(id) {
  tab = id;
  document.querySelectorAll('.tab').forEach(x => x.setAttribute('aria-selected', x.dataset.tab === id));
  toggleShop(true);
}
