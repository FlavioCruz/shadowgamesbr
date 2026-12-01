// Simulador do modo Níveis: joga cada nível do começo (com as mãos, dinheiro × multiplicador do
// nível) até limpar a neve, com o mesmo robô comprador do modo Infinito (scripts/sim/engine.mjs).
// Diferenças do Infinito: a neve acaba (o volume vem do próprio jogo, world/level.js), a distância
// até a fábrica cresce com o campo e o robô vende o funil quando a fábrica não dá conta.
//
// Uso: node scripts/balance-levels.mjs [ativo|meio|idle] [--detalhe N] [--json]
import { makeSim, PROFILES, state, replaceState, E } from './sim/engine.mjs';
import { mode } from '../src/games/continente-nevado/config/mode.js';
import { LEVELS, LEVEL_DONE } from '../src/games/continente-nevado/config/levels.js';
import { setLevel, setMultiMap } from '../src/games/continente-nevado/world/level.js';
import { SNOWMAN_VOLUME } from '../src/games/continente-nevado/config/constants.js';
import { UPGRADES as U, DECORATIONS, TOOLS, VEHICLES } from '../src/games/continente-nevado/config/catalog.js';

mode.id = 'niveis';
const profileName = process.argv.find((a) => PROFILES[a]) || 'ativo';
const detail = process.argv.includes('--detalhe') ? +process.argv[process.argv.indexOf('--detalhe') + 1] : 0;
const DT = 1;

/** Joga o nível n. Devolve tempo, compras e o equipamento no fim. */
export function playLevel(n, profile = profileName, players = 1) {
  const L = n === 'multi' ? setMultiMap() : setLevel(n);
  mode.id = n === 'multi' ? 'multi' : 'niveis';
  replaceState({ lv: n === 'multi' ? 1 : n, started: true });
  // distância média de uma viagem: da porta da fábrica até o meio do campo
  const digDist = Math.abs(L.z1 - L.spawn.z) + L.L / 2;
  const sim = makeSim(profile, { digDist, players });
  const target = L.total * LEVEL_DONE;
  let t = 0, mined = 0, hop = 0;
  const log = [];
  while (mined < target && t < 6 * 3600) {
    const { best } = sim.choose();
    // um passo: coleta (limitada pela neve que falta), fábrica e venda do funil
    const sup = Math.min(sim.supplyNow(), (L.total - mined) / DT);
    mined += sup * DT;
    hop += sup * DT;
    const use = Math.min(hop, E.facRate() * DT);
    hop -= use;
    let v = (use / SNOWMAN_VOLUME) * E.mval() * E.incomeMult();
    // o funil passou de 1 minuto de fábrica: vende tudo como neve crua
    if (hop > E.facRate() * 60 + 1) {
      v += (hop / SNOWMAN_VOLUME) * DECORATIONS[0].v * U.hopperSale * E.incomeMult();
      hop = 0;
    }
    state.money += v;
    state.earned += v;
    t += DT;
    if (best && state.money >= best.cost) {
      state.money -= best.cost;
      best.apply();
      log.push({ t, k: best.k });
    }
  }
  const tool = TOOLS[state.tool].n,
    vehs = VEHICLES.filter((V, i) => state.own[i]).map((V) => V.n),
    fleet = state.help.reduce((a, b) => a + b, 0);
  return { n, name: L.def.n, side: L.W + '×' + L.L, total: L.total, t, log, tool, veh: vehs[vehs.length - 1] || '—', fleet, earned: state.earned, done: mined >= target };
}

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const vol = (v) => (v < 1e4 ? Math.round(v) + ' m³' : v.toExponential(2) + ' m³');
if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('balance-levels.mjs')) {
  const rows = [];
  let total = 0;
  const multi = process.argv.includes('--multi');
  for (const n of multi ? [1, 2, 3, 4] : LEVELS.map((L, i) => i + 1)) {
    const r = multi ? playLevel('multi', profileName, n) : playLevel(n);
    if (multi) r.name = `Geleira, ${n} jogador${n > 1 ? 'es' : ''}`;
    rows.push(r);
    total += r.t;
    if (!process.argv.includes('--json'))
      console.log(
        `${String(n).padStart(2)} ${r.name.padEnd(24)} ${String(r.side).padStart(5)} m  ${vol(r.total).padStart(11)}  ${r.done ? mmss(r.t).padStart(6) : ' >6h  '}  ${String(r.log.length).padStart(4)} compras · ${r.tool} · ${r.veh} · frota ${r.fleet}`
      );
    if (detail === n) for (const e of r.log) console.log(`      ${mmss(e.t).padStart(6)}  ${e.k}`);
  }
  if (process.argv.includes('--json')) console.log(JSON.stringify(rows.map(({ log, ...r }) => r)));
  else console.log(`total: ${mmss(total)} (perfil ${profileName})`);
}
