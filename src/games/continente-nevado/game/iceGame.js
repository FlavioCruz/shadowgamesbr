/**
 * O gelo no jogo: golpes a pé (no ritmo da animação), veículos triturando, pedaços soltos que caem,
 * quicam e são coletados ao passar perto, achados congelados e o valor extra do gelo na fábrica.
 * Os dados das formações ficam em world/ice.js; o desenho em render/iceRender.js.
 */
import { t } from '../i18n.js';
import { VEHICLES } from '../config/catalog.js';
import { ICE, ICE_ITEMS, ice, iceHooks, hitVoxel, breakVoxel, vCenter, vCoords, iceRay, streamIce, updateIceSupport } from '../world/ice.js';
import { surfaceAt } from '../world/snowField.js';
import { state, player, ride, view } from './state.js';
import { toolRate, sledCap, vCap, vRate, earnings, addIncome, incomeMult } from './economy.js';
import { isClient, netIce, netAct, onNet } from '../net/session.js';
import { feel } from './feel.js';
import { money, volume } from '../core/format.js';
import { toast, floatAt } from '../ui/toast.js';
import { sfx } from '../ui/sound.js';

/** Pedaços soltos no chão (o desenho lê esta lista). */
export const chunks = [];
/** Achados que acabaram de sair do gelo (para o efeito de brilho subindo). */
export const pops = [];
const MAX_CHUNKS = 260;
let mode = null; // quem está quebrando agora: 'foot' | 'veh' | null (null = rede ou desabamento)

/* ---------- pedaço que soltou ---------- */
const _c = [0, 0, 0];
iceHooks.onBreak = (b, v, fell) => {
  const vol = b.vs * b.vs * b.vs;
  // o veículo engole o gelo que ele mesmo tritura, se couber
  if (mode === 'veh' && state.cur >= 0) {
    const room = vCap(state.cur) - state.vc[state.cur];
    if (room >= vol) {
      state.vc[state.cur] += vol;
      state.iceCarry = (state.iceCarry || 0) + vol * (ICE.value - 1);
      return;
    }
  }
  vCenter(b, v, _c);
  const away = mode === 'foot' ? Math.atan2(_c[0] - player.x, _c[2] - player.z) : Math.random() * 6.28,
    push = fell ? 0.6 : 2.2;
  if (chunks.length >= MAX_CHUNKS) chunks.shift();
  chunks.push({
    id: b.key + ':' + v,
    x: _c[0],
    y: _c[1],
    z: _c[2],
    vx: Math.sin(away) * push + (Math.random() - 0.5) * 1.2,
    vy: fell ? 0 : 2.5 + Math.random() * 1.5,
    vz: Math.cos(away) * push + (Math.random() - 0.5) * 1.2,
    rx: Math.random() * 6,
    ry: b.yaw,
    rz: Math.random() * 6,
    spin: (Math.random() - 0.5) * 8,
    s: b.vs,
    vol,
    t: 0,
    rest: false
  });
  if (!ice.remote && mode) netIce('break', b.key, v);
};
iceHooks.onShatter = b => {
  feel.shake = Math.max(feel.shake, Math.min(0.5, 0.08 + b.vs * 0.06));
  sfx.crash();
  toast(t('A formação de gelo despencou e se espatifou!'), 'gold', 'shatter');
};
iceHooks.onItem = b => {
  const it = ICE_ITEMS[b.item];
  vCenter(b, b.core ?? 0, _c);
  pops.push({ x: _c[0], y: _c[1], z: _c[2], t: 0, col: it.col });
  // quem paga é o caixa: no multijogador quem entrou na sala pede ao anfitrião (e só por golpe próprio)
  if (ice.remote) return;
  const v = Math.max(it.min * incomeMult(), earnings.rate * it.secs);
  if (isClient()) netAct('bonus', v);
  else addIncome(v);
  sfx.chest();
  toast(t('Dentro do gelo: {item}! +{money}', { item: it.n, money: money(v) }), 'gold');
  floatAt(_c[0], _c[1] + 1.5, _c[2], '+' + money(v), '#ffd166');
  state.iceFinds = (state.iceFinds || 0) + 1;
};

/* ---------- golpes a pé ---------- */
export const strike = { on: false, phase: 0, target: null };
const IMPACT = 0.45;
/** Chamado pela escavação a pé. dg = segurando o botão; snowT = distância até a neve mirada (ou Infinity). */
export function updateStrike(dt, dg, reach, snowT, T) {
  const cp = Math.cos(view.pitch),
    dx = -Math.sin(view.yaw) * cp,
    dy = Math.sin(view.pitch),
    dz = -Math.cos(view.yaw) * cp;
  const h = iceRay(player.x, player.y + 1.62, player.z, dx, dy, dz, reach, surfaceAt);
  strike.target = h && h.t <= snowT + 0.05 ? h : null;
  if (!strike.target || !dg) {
    strike.on = false;
    strike.phase = 0;
    return strike.target;
  }
  strike.on = true;
  const before = strike.phase;
  strike.phase += dt * ICE.strikeRate;
  if (before < IMPACT && strike.phase >= IMPACT) impact(strike.target, T);
  if (strike.phase >= 1) strike.phase -= 1;
  return strike.target;
}
function impact(h, T) {
  const dmg = (toolRate() * ICE.dmgK) / ICE.strikeRate;
  mode = 'foot';
  let broke = hitVoxel(h.b, h.v, dmg);
  // ferramentas largas (raio > 2 m) acertam também os pedaços em volta
  if (T.r > 2) {
    const r = T.r * 0.4;
    for (let u = 0; u < h.b.n; u++) {
      if (u === h.v || !h.b.alive[u]) continue;
      vCenter(h.b, u, _c);
      if (Math.hypot(_c[0] - h.x, _c[1] - h.y, _c[2] - h.z) < r) broke += hitVoxel(h.b, u, dmg * 0.5);
    }
  }
  mode = null;
  feel.shake = Math.max(feel.shake, broke ? 0.12 : 0.05);
  sfx.ice(broke > 0);
  feel.shards.push({ x: h.x, y: h.y, z: h.z, n: broke ? 10 : 4 });
  if (broke > 2) toast(t('Derrubou {n} pedaços de gelo de uma vez!', { n: broke }), 'gold', 'topple');
}
/** Veículo coletando onde há gelo: tritura os pedaços que estão no raio da ferramenta. */
export function crushIce(px, py, pz, r, dt) {
  const dmg = vRate(state.cur) * ICE.dmgK * dt;
  mode = 'veh';
  let hits = [];
  for (const b of ice.blocks.values()) {
    if (b.gone || b.fall || Math.hypot(b.x - px, b.z - pz) > r + b.nx * b.vs) continue;
    for (let v = 0; v < b.n; v++) {
      if (!b.alive[v]) continue;
      vCenter(b, v, _c);
      if (Math.hypot(_c[0] - px, _c[2] - pz) < r * 0.8 && Math.abs(_c[1] - py) < r + b.vs) hits.push([b, v]);
    }
  }
  if (hits.length) {
    hits = hits.slice(0, 16);
    for (const [b, v] of hits) hitVoxel(b, v, dmg / hits.length);
    if (Math.random() < dt * 6) sfx.ice(false);
  }
  mode = null;
}

/* ---------- pedaços no chão: física simples e coleta ---------- */
let streamT = 9;
export function updateChunks(dt) {
  if ((streamT += dt) > 0.5) {
    streamT = 0;
    streamIce(state.inV ? ride.x : player.x, state.inV ? ride.z : player.z);
  }
  updateIceSupport(dt, surfaceAt);
  const V = state.cur >= 0 ? VEHICLES[state.cur] : null;
  for (let i = chunks.length - 1; i >= 0; i--) {
    const c = chunks[i];
    c.t += dt;
    if (!c.rest) {
      c.vy -= 18 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      c.rx += c.spin * dt;
      c.rz += c.spin * 0.7 * dt;
      const g = surfaceAt(c.x, c.z) + c.s * 0.4;
      if (c.y < g) {
        c.y = g;
        if (Math.abs(c.vy) < 1.5) {
          c.rest = true;
          c.vx = c.vz = c.vy = 0;
        } else {
          c.vy *= -0.32;
          c.vx *= 0.55;
          c.vz *= 0.55;
          c.spin *= 0.5;
        }
      }
    } else if (c.t % 1 < dt) c.y = surfaceAt(c.x, c.z) + c.s * 0.4; // acompanha a neve se cavarem embaixo
    // coleta: andando por perto (a pé) ou encostando o veículo
    if (c.t < 0.35) continue;
    let room = 0,
      near = false;
    if (state.inV && V) {
      near = Math.hypot(c.x - ride.x, c.z - ride.z) < V.len / 2 + V.r * 0.6 + 1.5;
      room = vCap(state.cur) - state.vc[state.cur];
    } else {
      near = Math.hypot(c.x - player.x, c.z - player.z) < 1.7 && Math.abs(c.y - player.y) < 3;
      room = sledCap() - state.bag;
    }
    if (!near) continue;
    if (room < c.vol) {
      toast(c.vol > (state.inV ? vCap(state.cur) : sledCap()) ? t('Pedaço de gelo grande demais para a sua carga: use um trenó maior ou um veículo.') : t('Carga cheia: descarregue na fábrica para pegar o gelo.'), 'warn', 'icefull');
      continue;
    }
    takeChunk(i, true);
  }
  for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].t += dt) > 1.6) pops.splice(i, 1);
}
function takeChunk(i, local) {
  const c = chunks[i];
  chunks.splice(i, 1);
  if (!local) return;
  if (state.inV) state.vc[state.cur] += c.vol;
  else state.bag += c.vol;
  state.iceCarry = (state.iceCarry || 0) + c.vol * (ICE.value - 1);
  sfx.deposit();
  floatAt(c.x, c.y + 0.8, c.z, '+' + volume(c.vol) + ' de gelo', '#bfefff');
  netIce('take', c.id);
}
/** Gelo e neve-equivalente que entram no funil ao descarregar (o gelo vale ICE.value × a neve). */
export function unloadIceBonus() {
  const v = state.iceCarry || 0;
  state.iceCarry = 0;
  return v;
}

/* ---------- multijogador: quebras e coletas dos outros ---------- */
onNet(ev => {
  if (ev.type !== 'ice') return;
  const b = ice.blocks.get(ev.key);
  ice.remote = true;
  try {
    if (ev.op === 'break' && b && b.alive[ev.v]) breakVoxel(b, ev.v, false);
    else if (ev.op === 'take') {
      const i = chunks.findIndex(c => c.id === ev.key);
      if (i >= 0) takeChunk(i, false);
    }
  } finally {
    ice.remote = false;
  }
});
export { vCoords };
