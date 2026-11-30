// Simulador de balanceamento do Continente Nevado: UMA temporada (o começo do jogo).
// O motor e o modelo do jogador ficam em scripts/sim/. Para várias temporadas seguidas,
// com novos invernos, use scripts/balance-long.mjs.
//
// Uso: node scripts/balance.mjs [ativo|meio|idle] [minutos] [--summary | --json]
//      CRYSTALS=10 node scripts/balance.mjs …  simula uma temporada começando com 10 cristais
import { makeSim, PROFILES, state, replaceState, E } from './sim/engine.mjs';

const profileName = process.argv[2] || 'ativo';
const P = PROFILES[profileName];
const MINUTES = +(process.argv[3] || 45);

// CRYSTALS=10 simula a 2ª temporada: começa com os cristais e com o ganho total que os gerou
const START_CRYSTALS = +(process.env.CRYSTALS || 0);
replaceState({ crystals: START_CRYSTALS, totalEarned: START_CRYSTALS ? E.totalForCrystals(START_CRYSTALS) : 0 });
// 1ª temporada: quando o novo inverno libera; nas seguintes: quando ele já dobra os cristais
const prestigeTarget = Math.max(1, START_CRYSTALS);
const sim = makeSim(profileName);
let prestigeAt = null;
const { log } = sim.runSeason({
  maxSeconds: MINUTES * 60,
  maxJump: 2, // passos curtos: o momento do prestígio é medido com precisão
  stop: (t) => {
    if (prestigeAt === null && E.prestigeGain() >= prestigeTarget) prestigeAt = t;
    return false;
  }
});

/* ---------- relatório ---------- */
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const fmt = (n) => (n < 1000 ? n.toFixed(n < 10 ? 2 : 0) : n.toExponential(2));
const fam = (k) => k.replace(/ #[0-9]+$/, '').replace(/^(Motor|Linha|Botas) [0-9]+$/, '$1');
if (process.argv.includes('--summary')) {
  const seen = new Set();
  let pn = 0, maxN = 0, nN = 0, pa = 0, maxA = 0, nA = 0;
  for (const e of log) {
    if (e.t > 900) break;
    nA++; maxA = Math.max(maxA, e.t - pa); pa = e.t;
    const f = fam(e.k);
    if (!seen.has(f)) { seen.add(f); nN++; maxN = Math.max(maxN, e.t - pn); pn = e.t; }
  }
  const inc = (m) => { const e = [...log].reverse().find((x) => x.t <= m * 60); return e ? fmt(e.inc) : '0'; };
  console.log(`${profileName.padEnd(6)} 15min: ${String(nA).padStart(4)} compras (maior pausa ${mmss(maxA)}), ${String(nN).padStart(3)} novidades (maior pausa ${mmss(maxN)}) · renda 5/15/30/45 min: ${inc(5)} / ${inc(15)} / ${inc(30)} / ${inc(45)} · prestígio: ${prestigeAt !== null ? mmss(prestigeAt) : '—'}`);
  process.exit(0);
}
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ profile: profileName, log, earned: state.earned, prestigeAt }));
  process.exit(0);
}
console.log(`perfil: ${profileName} (atividade ${P.activity}) · ${MINUTES} min`);
let prev = 0;
for (const e of log) {
  console.log(`${mmss(e.t).padStart(6)}  +${mmss(e.t - prev).padStart(5)}  ${e.k.padEnd(36)} renda ${fmt(e.inc)}/s`);
  prev = e.t;
}
console.log(`\ncompras nos primeiros 15 min: ${log.filter((e) => e.t <= 900).length} · ganho na temporada: ${fmt(state.earned)}`);
console.log(`primeiro prestígio disponível: ${prestigeAt !== null ? mmss(prestigeAt) : 'não alcançado'}`);
