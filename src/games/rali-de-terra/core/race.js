/**
 * A corrida: os carros na etapa, a largada, os portões em ordem (cortar caminho não vale: o portão
 * seguinte só conta depois do anterior), as voltas (circuito) ou a chegada (especial), as posições, o
 * tempo, os pilotos da IA e o fantasma (o percurso gravado da sua melhor passagem).
 */
import { createCar, stepCar, resetCar, yawOf, carById, collideCars } from './car.js';

const STEP = 1 / 120;

export function createRace(track, opts = {}) {
  const laps = track.loop ? opts.laps ?? 2 : 1;
  const events = [];
  const emit = e => events.push(e);
  const r = { track, laps, cars: [], time: -3, phase: 'grid', events, finished: [], ghost: opts.ghost || null, record: [] };

  /** Põe um carro no grid: duas filas atrás da largada. */
  r.addCar = (specId, o = {}) => {
    const k = r.cars.length;
    const back = 6 + Math.floor(k / 2) * 9;
    const i = track.loop ? (track.N - Math.round(back / 2)) % track.N : Math.max(0, 4 - 0);
    const [x, z] = track.path[i];
    const [sx, sz] = track.side[i];
    const lateral = (k % 2 ? 1 : -1) * 2.2;
    const car = createCar(carById(specId), { id: k, name: o.name, color: o.color, x: x + sx * lateral, z: z + sz * lateral, y: track.height(x, z) });
    resetCar(car, track, i);
    car.pos[0] = x + sx * lateral - (track.loop ? 0 : track.dir[i][0] * Math.floor(k / 2) * 9);
    car.pos[2] = z + sz * lateral - (track.loop ? 0 : track.dir[i][1] * Math.floor(k / 2) * 9);
    car.pos[1] = track.height(car.pos[0], car.pos[2]) + 1.0;
    car.ai = o.ai ? { skill: o.skill ?? 0.9, line: (Math.random() - 0.5) * 2 } : null;
    car.local = !!o.local;
    car.remote = !!o.remote;
    car.lap = 0;
    car.gate = 0;
    car.done = false;
    car.finishTime = null;
    car.lastGateI = i;
    car.progress = 0;
    r.cars.push(car);
    return car;
  };

  /** O piloto da IA: mira num ponto à frente na estrada e controla a velocidade pela curva que vem. */
  function drive(car) {
    const ai = car.ai;
    const near = car.near || track.nearest(car.pos[0], car.pos[2], car.hint);
    const v = Math.max(5, car.speed);
    const ahead = Math.round((8 + v * 0.55) / 2);
    const N = track.N;
    const ti = track.loop ? (near.i + ahead) % N : Math.min(N - 1, near.i + ahead);
    const [px, pz] = track.path[ti];
    const [sx, sz] = track.side[ti];
    const tx = px + sx * ai.line * 1.2,
      tz = pz + sz * ai.line * 1.2;
    const want = Math.atan2(-(tx - car.pos[0]), -(tz - car.pos[2]));
    let d = yawOf(car) - want;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    car.input.steer = Math.max(-1, Math.min(1, d * 2.4));
    // velocidade: a curva mais fechada dos próximos ~60 m
    let k = 0;
    for (let j = 2; j < 34; j += 2) k = Math.max(k, Math.abs(track.curv[track.loop ? (near.i + j) % N : Math.min(N - 1, near.i + j)]));
    const surf = car.wheels[0].surf;
    const mu = surf === 1 ? 0.55 : surf === 4 ? 0.6 : surf === 2 ? 0.8 : 1;
    const vmax = Math.min(car.spec.top, Math.sqrt((9.81 * mu * 0.95) / Math.max(0.0015, k))) * ai.skill;
    if (car.speed < vmax) {
      car.input.throttle = 1;
      car.input.brake = 0;
    } else {
      car.input.throttle = 0;
      car.input.brake = Math.min(1, (car.speed - vmax) / 6);
    }
    car.input.handbrake = false;
    // preso ou capotado: volta para a estrada
    ai.stuck = car.speed < 1.5 && r.time > 2 ? (ai.stuck || 0) + STEP : 0;
    if (ai.stuck > 2.5 || car.upsideDown || Math.abs(near.d) > track.width * 2.5) {
      resetCar(car, track, near.i);
      ai.stuck = 0;
    }
  }

  /** Portões: o próximo só conta quando o carro passa por ele, dentro da estrada. */
  function gates(car) {
    if (car.done) return;
    const near = car.near;
    if (!near) return;
    const g = track.gates;
    const target = car.gate < g.length ? g[car.gate] : 0; // depois do último portão: a chegada (ponto 0)
    const di = near.i - target;
    const dd = track.loop ? ((di % track.N) + track.N) % track.N : di;
    const passed = (dd >= 0 && dd < 12) || (!track.loop && car.gate >= g.length && near.i >= track.N - 8);
    if (passed && Math.abs(near.d) < track.width + 6) {
      car.lastGateI = target;
      if (car.gate < g.length) {
        car.gate++;
        emit({ t: 'gate', id: car.id, gate: car.gate });
        if (!track.loop && car.gate === g.length) finish(car);
      } else if (track.loop) {
        car.lap++;
        car.gate = 0;
        emit({ t: 'lap', id: car.id, lap: car.lap });
        if (car.lap >= laps) finish(car);
      }
    }
    // progresso para as posições
    const base = car.lap * (g.length + 1) + car.gate;
    car.progress = base * 10000 + (track.loop ? ((near.i - (car.gate ? g[car.gate - 1] : 0) + track.N) % track.N) : near.i);
  }
  function finish(car) {
    car.done = true;
    car.finishTime = r.time;
    r.finished.push(car);
    emit({ t: 'finish', id: car.id, time: r.time, pos: r.finished.length });
  }

  r.reset = car => {
    resetCar(car, track, car.lastGateI ?? car.hint);
    emit({ t: 'reset', id: car.id });
  };

  let acc = 0,
    recT = 0;
  r.step = dt => {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      r.time += STEP;
      if (r.time < 0) {
        // largada: os carros parados no grid (freio)
        for (const c of r.cars) if (c.ai) c.input = { throttle: 0, brake: 0, steer: 0, handbrake: true };
      } else if (r.phase === 'grid') {
        r.phase = 'race';
        emit({ t: 'go' });
      }
      for (const c of r.cars) {
        if (c.remote) {
          // carro de outro navegador: só acompanha os portões (para as posições)
          c.near = track.nearest(c.pos[0], c.pos[2], c.hint);
          c.hint = c.near.i;
          if (r.time >= 0) gates(c);
          continue;
        }
        if (c.ai && r.time >= 0 && !c.done) drive(c);
        if (c.done && c.ai) {
          c.input.throttle = 0;
          c.input.brake = 0.4;
        }
        if (r.time < 0) {
          // no grid: assenta na suspensão, mas não sai do lugar
          c.gridPos ||= [c.pos[0], c.pos[2]];
          stepCar(c, track, STEP);
          c.pos[0] = c.gridPos[0];
          c.pos[2] = c.gridPos[1];
          c.vel[0] = c.vel[2] = 0;
          continue;
        }
        stepCar(c, track, STEP);
        gates(c);
      }
      // batidas entre os carros (depois de todos andarem)
      if (r.time >= 0)
        for (let i = 0; i < r.cars.length; i++)
          for (let k = i + 1; k < r.cars.length; k++) {
            const hit = collideCars(r.cars[i], r.cars[k]);
            if (hit > 0.15 && (r.cars[i].local || r.cars[k].local)) emit({ t: 'crash', hit });
          }
    }
    // gravação do fantasma (só do carro local)
    const me = r.cars.find(c => c.local);
    if (me && r.time >= 0 && !me.done) {
      recT -= dt;
      if (recT <= 0) {
        recT = 0.1;
        r.record.push(Math.round(me.pos[0] * 10) / 10, Math.round(me.pos[1] * 10) / 10, Math.round(me.pos[2] * 10) / 10, Math.round(yawOf(me) * 100) / 100);
      }
    }
    if (r.phase === 'race' && r.cars.filter(c => c.local || c.remote).every(c => c.done)) {
      r.phase = 'done';
      emit({ t: 'done' });
    }
  };
  /** A ordem de corrida. */
  r.order = () => [...r.cars].sort((a, b) => (a.done && b.done ? a.finishTime - b.finishTime : a.done ? -1 : b.done ? 1 : b.progress - a.progress));
  /** Onde o fantasma estava neste instante: [x, y, z, yaw] ou null. */
  r.ghostAt = t => {
    const g = r.ghost;
    if (!g || t < 0) return null;
    const f = t / 0.1;
    const i = Math.floor(f) * 4;
    if (i + 7 >= g.length) return null;
    const k = f - Math.floor(f);
    return [g[i] + (g[i + 4] - g[i]) * k, g[i + 1] + (g[i + 5] - g[i + 1]) * k, g[i + 2] + (g[i + 6] - g[i + 2]) * k, g[i + 3]];
  };
  return r;
}
