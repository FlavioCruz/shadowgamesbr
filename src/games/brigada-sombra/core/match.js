/**
 * Regras das arenas (contra bots e multijogador): Todos contra todos ou Equipes, limite de abates e de
 * tempo, placar com abates, mortes e assistências, renascer depois de 3 s no ponto mais longe dos
 * inimigos, e o fim da partida.
 *
 * authority: quem conta o placar (no jogo sozinho e no anfitrião). No convidado, o placar chega pela rede
 * (applyScores) e as mortes do próprio soldado vão para o anfitrião.
 */
import { spawnAt } from './actor.js';
import { markers } from './tiles.js';
import { localize } from '../i18n.js';

export const RESPAWN_SECONDS = 3;
export const MODES = {
  dm: { n: 'Todos contra todos', limit: 15 },
  tdm: { n: 'Equipes', limit: 30 }
};
localize(MODES);

export function createMatch(world, settings, { authority = true, onEnd = null, onFeed = null } = {}) {
  const match = {
    mode: settings.mode || 'dm',
    scoreLimit: settings.scoreLimit || MODES[settings.mode || 'dm'].limit,
    timeLimit: settings.timeLimit || 480,
    time: settings.timeLimit || 480,
    over: false,
    winner: null,
    teamScore: [0, 0],
    roster: new Map(),
    feed: [],
    spawns: markers(world.map, 'S'),
    authority
  };

  match.join = a => {
    match.roster.set(a.id, { id: a.id, name: a.name, team: a.team, cls: a.cls, bot: !!a.bot, level: a.level || 1, kills: 0, deaths: 0, assists: 0, score: 0, heads: 0 });
  };
  match.leave = id => match.roster.delete(id);

  /** O melhor ponto para nascer: longe dos inimigos vivos (sorteado entre os três melhores). */
  match.spawnPoint = a => {
    let list = match.spawns;
    if (match.mode === 'tdm') list = list.filter(s => (s.x < world.map.pw / 2) === (a.team === 0));
    const scored = list.map(s => {
      let near = Infinity;
      for (const o of world.actors) if (o.alive && o !== a && o.team !== a.team && o.kind === 'soldier') near = Math.min(near, Math.hypot(o.x - s.x, o.y - s.y));
      return { s, near };
    });
    scored.sort((p, q) => q.near - p.near);
    const top = scored.slice(0, Math.min(3, scored.length));
    return top[Math.floor(world.rng() * top.length)]?.s || { x: world.map.pw / 2, y: 64 };
  };
  match.respawn = a => {
    const s = match.spawnPoint(a);
    spawnAt(a, s.x, s.y);
    world.events.push({ type: 'spawn', actor: a.id });
  };

  match.update = (w, dt) => {
    if (match.over) return;
    if (authority) {
      match.time -= dt;
      if (match.time <= 0) return end();
      for (const a of world.actors) if (a.kind === 'soldier' && !a.alive && a.bot && !a.remote && a.deadT >= RESPAWN_SECONDS) match.respawn(a);
    }
  };

  /** Uma morte aconteceu aqui (meu soldado ou um bot meu). */
  match.onKill = (w, victim, byId, wid, flags) => {
    if (victim.kind !== 'soldier') return;
    if (authority) registerKill(victim.id, byId, wid, !!flags.head, assistsOf(victim, byId));
  };
  /** Assistências: quem tirou 25 ou mais nos últimos 8 s, menos quem matou. */
  const assistsOf = (victim, byId) => [...victim.attackers].filter(([id, r]) => id !== byId && r.dmg >= 25 && world.time - r.t < 8).map(([id]) => id);

  function owner(id) {
    const a = world.byId.get(id);
    return a?.owner || id;
  }
  function registerKill(victimId, byId, wid, head, assists = []) {
    if (match.over) return;
    const v = match.roster.get(victimId),
      killerId = byId && owner(byId),
      k = killerId && match.roster.get(killerId);
    if (!v) return;
    v.deaths++;
    if (k && k !== v) {
      k.kills++;
      k.score++;
      if (head) k.heads++;
      if (match.mode === 'tdm' && k.team !== v.team) match.teamScore[k.team]++;
    } else v.score = Math.max(0, v.score - 1);
    for (const id of assists) {
      const r = match.roster.get(owner(id));
      if (r && r !== k && r !== v) r.assists++;
    }
    const item = { victim: v.name, vteam: v.team, killer: k && k !== v ? k.name : null, kteam: k?.team, wid, head, victimId, killerId: k && k !== v ? k.id : null, assists };
    match.feed.push(item);
    onFeed?.(item);
    if (match.mode === 'dm' && k && k.kills >= match.scoreLimit) end(k.id);
    if (match.mode === 'tdm' && k && match.teamScore[k.team] >= match.scoreLimit) end(k.team);
  }
  match.registerKill = registerKill;

  function end(winner = null) {
    if (match.over) return;
    if (winner === null) {
      if (match.mode === 'tdm') winner = match.teamScore[0] === match.teamScore[1] ? -1 : match.teamScore[0] > match.teamScore[1] ? 0 : 1;
      else {
        const best = match.board()[0];
        winner = best ? best.id : null;
      }
    }
    match.over = true;
    match.winner = winner;
    onEnd?.(match);
  }
  match.end = end;

  /** O placar em ordem (equipes: primeiro por equipe). */
  match.board = () =>
    [...match.roster.values()].sort((p, q) => (match.mode === 'tdm' ? p.team - q.team : 0) || q.score - p.score || q.kills - p.kills || p.deaths - q.deaths);
  /** Ganhou? (para o XP) */
  match.won = id => {
    const r = match.roster.get(id);
    if (!r) return false;
    return match.mode === 'tdm' ? match.winner === r.team : match.winner === id;
  };

  /* ---------- rede ---------- */
  match.snapshot = () => ({ t: Math.round(match.time), ts: match.teamScore, r: [...match.roster.values()].map(r => [r.id, r.name, r.team, r.cls, r.bot ? 1 : 0, r.kills, r.deaths, r.assists, r.score, r.heads, r.level]) });
  match.applySnapshot = s => {
    match.time = s.t;
    match.teamScore = s.ts;
    const seen = new Set();
    for (const [id, name, team, cls, bot, kills, deaths, assists, score, heads, level] of s.r) {
      seen.add(id);
      match.roster.set(id, { id, name, team, cls, bot: !!bot, kills, deaths, assists, score, heads, level });
    }
    for (const id of [...match.roster.keys()]) if (!seen.has(id)) match.roster.delete(id);
  };
  return match;
}
