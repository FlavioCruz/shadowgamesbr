/**
 * Uma partida de arena (contra bots ou multijogador): todos contra todos, dois times ou duelo. Placar,
 * relógio, renascer na base depois de alguns segundos (com proteção) e o fim pelo limite de abates ou
 * pelo tempo. As bases são os círculos mágicos do mapa: é nelas que se troca de magias.
 */
import { VOXEL } from '../../../shared/voxel/materials.js';
import { t, localize } from '../i18n.js';

const V = VOXEL;
export const RESPAWN = 4;
export const MODES = {
  ffa: { n: 'Todos contra todos', limit: 15, teams: false },
  times: { n: 'Times', limit: 25, teams: true },
  duelo: { n: 'Duelo', limit: 5, teams: true, duel: true },
  exercitos: { n: 'Batalha de exércitos', limit: 999, teams: true, armies: true }
};
localize(Object.values(MODES), ['n']);

export function createMatch(sim, opts) {
  const { info } = sim;
  const mode = MODES[opts.mode] || MODES.ffa;
  const m = {
    mode: opts.mode,
    def: mode,
    limit: opts.limit ?? mode.limit,
    time: opts.seconds ?? 480,
    clock: 0,
    over: false,
    winner: null,
    teamScore: [0, 0],
    players: [] // { id, name, team, kills, deaths, dmg }
  };
  const bases = info.places.bases;

  /** A base de um time (no todos contra todos, a mais longe dos inimigos vivos). */
  m.baseFor = a => {
    if (!bases.length) return null;
    if (mode.teams) return bases[Math.max(0, Math.min(bases.length - 1, a.team))];
    let best = bases[0],
      bd = -1;
    for (const b of bases) {
      let near = Infinity;
      for (const o of sim.actors) if (o.alive && o !== a && o.kind === 'wizard') near = Math.min(near, Math.hypot(o.x - b.x * V, o.z - b.z * V));
      const score = near + Math.random() * 8;
      if (score > bd) (bd = score), (best = b);
    }
    return best;
  };
  m.basePos = b => [b.x * V + 0.25, b.y * V, b.z * V + 2.2];
  m.atBase = a => {
    for (const b of bases) {
      if (mode.teams && b.team !== a.team) continue;
      if (Math.hypot(a.x - b.x * V, a.z - b.z * V) < b.r * V) return b;
    }
    return null;
  };
  m.spawn = a => {
    const b = m.baseFor(a);
    const p = b ? m.basePos(b) : [info.spawns[0].x * V, info.spawns[0].y * V, info.spawns[0].z * V];
    const ang = Math.random() * Math.PI * 2;
    sim.place(a, p[0] + Math.cos(ang) * 1.5, p[1] + 0.5, p[2] + Math.sin(ang) * 1.5);
    a.alive = true;
    a.hp = a.maxHp;
    a.mana = a.maxMana;
    a.st.burn = a.st.stun = a.st.slow = a.st.fear = a.st.frenzy = a.st.silence = 0;
    a.st.spawnShield = 2.5;
    a.deadFor = 0;
    a.cds = {};
    // olha para o centro do mapa
    const cx = (info.W * V) / 2,
      cz = (info.D * V) / 2;
    a.yaw = a.input.yaw = Math.atan2(-(cx - a.x), -(cz - a.z));
  };
  m.join = (a, name) => {
    m.players.push({ id: a.id, name: name || a.name, team: a.team, kills: 0, deaths: 0, dmg: 0 });
  };
  m.row = id => m.players.find(p => p.id === id);

  m.onKill = (victim, killer) => {
    if (m.over) return;
    const v = m.row(victim.id);
    if (v) v.deaths++;
    if (killer && killer !== victim) {
      const k = m.row(killer.id);
      if (k) k.kills++;
      if (mode.teams && killer.team !== victim.team && killer.team >= 0 && killer.team < 2) m.teamScore[killer.team]++;
    } else if (!mode.teams && v) v.kills = Math.max(0, v.kills - 1); // queda sozinho tira um ponto
    check();
  };
  function check() {
    if (mode.teams) {
      const i = m.teamScore.findIndex(s => s >= m.limit);
      if (i >= 0) end({ team: i });
    } else {
      const top = [...m.players].sort((a, b) => b.kills - a.kills)[0];
      if (top && top.kills >= m.limit) end({ id: top.id });
    }
  }
  function end(winner) {
    if (m.over) return;
    m.over = true;
    if (!winner) {
      if (mode.teams) winner = m.teamScore[0] === m.teamScore[1] ? { draw: true } : { team: m.teamScore[0] > m.teamScore[1] ? 0 : 1 };
      else {
        const sorted = [...m.players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
        winner = sorted[0] && (!sorted[1] || sorted[0].kills > sorted[1].kills) ? { id: sorted[0].id } : { draw: true };
      }
    }
    m.winner = winner;
  }
  m.end = end;
  m.won = a => !!m.winner && (m.winner.id === a.id || (m.winner.team != null && m.winner.team === a.team));

  /** Passo do relógio, dos renascimentos e do dano dos pedaços nas pontuações. */
  /** Batalha de exércitos: soldados (e máquinas) de pé de cada lado. */
  m.armyCount = team => sim.actors.filter(a => a.army && a.alive && a.team === team).length;
  m.update = dt => {
    if (m.over) return;
    m.clock += dt;
    if (mode.armies && m.clock > 3) {
      const blue = m.armyCount(0),
        red = m.armyCount(1);
      m.teamScore = [blue, red];
      if (!blue || !red) end({ team: blue ? 0 : 1 });
      else if (m.clock >= m.time) end(blue === red ? { draw: true } : { team: blue > red ? 0 : 1 });
      if (m.over) return;
    }
    for (const a of sim.actors) {
      if (a.kind !== 'wizard' || a.remote) continue;
      const row = m.row(a.id);
      if (row) row.dmg = a.stats.dmg;
      if (!a.alive && a.deadFor >= RESPAWN && (a.bot || a.autoRespawn)) m.spawn(a);
    }
    if (m.clock >= m.time) end(null);
  };

  m.board = () => [...m.players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  m.info = me => {
    const left = Math.max(0, Math.ceil(m.time - m.clock));
    const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (mode.armies) return `${t('Azul')} ${t('{n} soldados', { n: m.teamScore[0] })} × ${t('{n} soldados', { n: m.teamScore[1] })} ${t('Vermelho')} · ${clock}`;
    if (mode.teams) return `${t('Azul')} ${m.teamScore[0]} × ${m.teamScore[1]} ${t('Vermelho')} · ${clock}`;
    const row = me ? m.row(me.id) : null;
    const top = m.board()[0];
    return `${row ? t('{k} abates', { k: row.kills }) : ''} · ${t('líder: {n} ({k})', { n: top?.name ?? '-', k: top?.kills ?? 0 })} · ${clock}`;
  };
  return m;
}
