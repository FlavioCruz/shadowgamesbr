/**
 * Os capitães dos outros navios. Escolhem um alvo (o inimigo mais perto), chegam a uns 70 m e giram para
 * mostrar o bordo carregado; atiram quando o alvo está no arco dos canhões, com um erro que depende da
 * dificuldade. Desviam de ilhas e da borda do mapa. Com o porão enchendo, recolhem os canhões, tapam os
 * rombos e fogem. Os aliados do jogador seguem a ordem dada: em fila atrás dele, atacar ou segurar.
 */
import { angleDiff } from './ship.js';
import { SEA } from '../world/sea.js';

const bearing = (s, x, z) => Math.atan2(-(x - s.x), -(z - s.z));

export function think(s, battle, dt) {
  const ai = s.ai;
  ai.t = (ai.t || 0) - dt;
  const enemies = battle.ships.filter(o => o.alive && !o.sinking && !o.struck && o.team !== s.team);
  const st = battle.status(s);
  // alvo
  let target = null,
    best = Infinity;
  for (const o of enemies) {
    const d = Math.hypot(o.x - s.x, o.z - s.z);
    if (d < best) {
      best = d;
      target = o;
    }
  }
  const leader = ai.follow != null ? battle.ships.find(o => o.id === ai.follow && o.alive) : null;
  const order = ai.order || 'auto';
  let want = s.yaw,
    sail = 1;
  const flee = st.water > 0.55 && !leader;
  s.repairing = st.water > 0.25 || s.breaches > 60;
  if (ai.goto) {
    // mercante: vai direto para o porto, com todo o pano
    want = bearing(s, ai.goto[0], ai.goto[1]);
    sail = 1;
  } else if (flee && target) {
    want = bearing(s, target.x, target.z) + Math.PI;
  } else if (leader && (order === 'follow' || (!target || best > 150) && order !== 'hold')) {
    // em fila atrás do líder
    const slot = ai.slot || 1;
    const back = 30 * slot;
    const tx = leader.x + Math.sin(leader.yaw) * back,
      tz = leader.z + Math.cos(leader.yaw) * back;
    const d = Math.hypot(tx - s.x, tz - s.z);
    want = d > 12 ? bearing(s, tx, tz) : leader.yaw;
    sail = d > 60 ? 1 : d > 20 ? Math.min(1, leader.sail + 0.25) : leader.sail;
  } else if (order === 'hold') {
    sail = 0;
  } else if (target) {
    const b = bearing(s, target.x, target.z);
    if (best > 115) want = b;
    else if (best < 38) want = b + Math.PI * (0.65 * (ai.side || 1));
    else {
      // bordo carregado virado para o alvo
      ai.side ||= Math.random() < 0.5 ? 1 : -1;
      if (s.reload[String(ai.side)] > 1.5 && s.reload[String(-ai.side)] < 0.5) ai.side = -ai.side;
      want = b + (Math.PI / 2) * ai.side;
    }
    sail = best < 90 ? 0.65 : 1;
  } else sail = 0.5;
  // ilhas e borda do mapa: sonda à frente
  const fx = -Math.sin(s.yaw),
    fz = -Math.cos(s.yaw);
  for (const dist of [25, 45, 70]) {
    for (const side of [-0.45, 0, 0.45]) {
      const a = s.yaw + side;
      const px = s.x - Math.sin(a) * dist,
        pz = s.z - Math.cos(a) * dist;
      if (battle.landAt(px, pz) || battle.outside(px, pz, 30)) {
        want = s.yaw + (side <= 0 ? 1 : -1) * 1.2;
        sail = Math.min(sail, dist < 30 ? 0.3 : 0.6);
        break;
      }
    }
  }
  void fx;
  void fz;
  if (battle.outside(s.x, s.z, 60)) want = bearing(s, battle.center, battle.center);
  s.rudder = Math.max(-1, Math.min(1, angleDiff(want, s.yaw) * 2.2));
  s.sail = Math.min(sail, ai.maxSail ?? 1);
  // tiro (o mercante não tem canhão para isso)
  if (!target || flee || ai.noFire) return;
  for (const side of [-1, 1]) {
    if (s.reload[String(side)] > 0) continue;
    const nx = Math.cos(s.yaw) * side,
      nz = -Math.sin(s.yaw) * side; // normal do bordo (para fora)
    const dx = target.x - s.x,
      dz = target.z - s.z;
    const d = Math.hypot(dx, dz);
    const range = 150 * s.shotSpeed;
    if (d > range) continue;
    const cos = (dx * nx + dz * nz) / d;
    if (cos < 0.88) continue;
    // mira: onde o alvo vai estar, mais o erro do capitão
    const flight = d / (75 * s.shotSpeed);
    const err = (1 - battle.diff.aim) * 18 + 3;
    const aim = [
      target.x - Math.sin(target.yaw) * target.speed * flight + (Math.random() - 0.5) * err,
      SEA * 0.5 + 0.8,
      target.z - Math.cos(target.yaw) * target.speed * flight + (Math.random() - 0.5) * err
    ];
    const shot = d < 55 && target.crew > s.crew * 0.8 ? 'metralha' : d > 100 && Math.random() < 0.25 ? 'corrente' : Math.random() < 0.08 ? 'incendiaria' : 'bala';
    battle.fire(s, side, aim, shot);
  }
}
