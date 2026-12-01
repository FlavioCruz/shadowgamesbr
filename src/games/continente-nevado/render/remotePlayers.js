/**
 * Os outros jogadores da sala: um boneco (casaco na cor do jogador, nome em cima) que anda e cava, e o
 * veículo de cada um, com o motorista quando ele está dirigindo. As posições chegam ~12 vezes por
 * segundo; aqui o movimento é suavizado entre elas.
 */
import { VEHICLES } from '../config/catalog.js';
import { scene } from './renderer.js';
import { place } from './origin.js';
import { person } from './fleet.js';
import { buildVeh, animateVehicle } from './vehicleModels.js';
import { net, PLAYER_COLORS } from '../net/session.js';
import { addOutline } from './toon.js';

const others = new Map(); // pid → { g, rig, tag, veh, vehId, s: posição suavizada, walk, dig }
function nameTag(text, color) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(19,32,59,0.85)';
  x.beginPath();
  x.roundRect(4, 8, 248, 48, 22);
  x.fill();
  x.fillStyle = '#' + color.toString(16).padStart(6, '0');
  x.beginPath();
  x.arc(30, 32, 10, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#fff';
  x.font = '700 28px Fredoka, Nunito, sans-serif';
  x.textBaseline = 'middle';
  x.fillText(text.slice(0, 14), 50, 33);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
  s.scale.set(2.4, 0.6, 1);
  s.renderOrder = 10;
  return s;
}
function make(pid) {
  const info = net.players.get(pid) || { name: 'Jogador', color: 1 },
    col = PLAYER_COLORS[info.color % 4],
    g = addOutline(person(col)),
    tag = nameTag(info.name, col);
  tag.position.y = 3;
  g.add(tag);
  scene.add(g);
  const o = { g, rig: g.userData.rig, tag, veh: null, vehId: -1, s: null, walk: 0, dig: 0, name: info.name };
  others.set(pid, o);
  return o;
}
function drop(pid, o) {
  scene.remove(o.g);
  if (o.veh) scene.remove(o.veh.g);
  others.delete(pid);
}
const lerpA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
/** A cada quadro: cria/remove bonecos, suaviza as posições e anima. */
export function updateRemotePlayers(dt, t) {
  for (const [pid, o] of others) if (!net.poses.has(pid) || !net.role) drop(pid, o);
  if (!net.role) return;
  const k = Math.min(1, dt * 10);
  for (const [pid, { p }] of net.poses) {
    if (pid === net.me.pid) continue;
    const o = others.get(pid) || make(pid);
    const info = net.players.get(pid);
    if (info && info.name !== o.name) {
      // trocou de nome: refaz a etiqueta
      o.g.remove(o.tag);
      o.tag = nameTag(info.name, PLAYER_COLORS[info.color % 4]);
      o.tag.position.y = 3;
      o.g.add(o.tag);
      o.name = info.name;
    }
    if (!o.s) o.s = { ...p };
    const s = o.s,
      px = s.x,
      pz = s.z;
    for (const key of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'vp', 'vr']) if (p[key] !== undefined) s[key] = s[key] === undefined ? p[key] : s[key] + (p[key] - s[key]) * k;
    s.yaw = lerpA(s.yaw ?? p.yaw, p.yaw, k);
    if (p.vyaw !== undefined) s.vyaw = lerpA(s.vyaw ?? p.vyaw, p.vyaw, k);
    // boneco: some quando está dentro do veículo (o motorista aparece no veículo)
    o.g.visible = !p.inV;
    if (!p.inV) {
      place(o.g, s.x, s.y, s.z);
      o.g.rotation.y = s.yaw;
      const v = Math.hypot(s.x - px, s.z - pz) / Math.max(dt, 1e-3);
      o.walk += dt * Math.min(v, 8) * 2.2;
      o.dig += ((p.dig ? 1 : 0) - o.dig) * Math.min(1, dt * 6);
      const sw = Math.sin(o.walk) * Math.min(1, v / 1.5);
      o.rig.legL.rotation.x = sw * 0.7;
      o.rig.legR.rotation.x = -sw * 0.7;
      o.rig.armL.rotation.x = -sw * 0.5;
      o.rig.armR.rotation.x = sw * 0.5 * (1 - o.dig) + Math.sin(t * 9) * 0.9 * o.dig;
    }
    // veículo do jogador (parado ou dirigindo)
    if (p.cur >= 0 && p.vx !== undefined) {
      if (o.vehId !== p.cur) {
        if (o.veh) scene.remove(o.veh.g);
        o.veh = buildVeh(VEHICLES[p.cur].id, { driver: true });
        addOutline(o.veh.g, Math.max(0.12, VEHICLES[p.cur].len * 0.04));
        o.vehId = p.cur;
        scene.add(o.veh.g);
      }
      place(o.veh.g, s.vx, s.vy, s.vz);
      o.veh.g.rotation.set(s.vp || 0, s.vyaw || 0, s.vr || 0, 'YXZ');
      if (o.veh.driver) o.veh.driver.root.visible = !!p.inV;
      animateVehicle(o.veh, dt, p.inV ? p.sp || 0 : 0, !!(p.inV && p.dig), 0, t);
    } else if (o.veh) {
      scene.remove(o.veh.g);
      o.veh = null;
      o.vehId = -1;
    }
  }
}
