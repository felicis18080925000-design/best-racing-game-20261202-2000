// Arcade car dynamics on the flat: engine, brakes and drag along the car; tyres that can only
// hold so much sideways force, so a car turned in too fast slides wide (brake before the corner);
// a handbrake that breaks traction for drifts, which refill nitro; grass that slows; barriers
// that scrape; and cars that bump each other.
import { TRACK_WIDTH, WALL_OFFSET } from './config.js';

const CAR_RADIUS = 1.5;
const OFFROAD_LATERAL = TRACK_WIDTH / 2 + 1.4;
const WALL_LIMIT = WALL_OFFSET - 1.1;

/** Car stats after the garage upgrades: { engine, tires, nitro } levels 0..3. */
export function tunedStats(base, upgrades = { engine: 0, tires: 0, nitro: 0 }) {
  return {
    ...base,
    maxSpeed: base.maxSpeed * (1 + 0.04 * upgrades.engine),
    accel: base.accel * (1 + 0.08 * upgrades.engine),
    grip: base.grip * (1 + 0.07 * upgrades.tires),
    nitroTank: 1 + 0.25 * upgrades.nitro,
  };
}

export function createCarBody(stats, pose) {
  return {
    stats,
    x: pose.x, z: pose.z, h: pose.heading,
    vx: 0, vz: 0,
    steer: 0, speed: 0, forwardSpeed: 0, slip: 0,
    lateralAccel: 0, longAccel: 0,
    trackIndex: pose.i, s: 0, lateral: 0,
    offRoad: false, braking: false, boosting: false,
    nitro: 0.35 * (stats.nitroTank ?? 1), drifting: false, driftTime: 0,
    scrape: 0, bump: 0,
  };
}

/** One fixed step for one car. ctl = { throttle, brake, steer (-1 right .. 1 left), handbrake, nitro }. */
export function stepCar(car, ctl, track, dt) {
  const st = car.stats;
  const tank = st.nitroTank ?? 1;
  car.steer += (ctl.steer - car.steer) * Math.min(1, dt * 9);

  let fx = Math.sin(car.h);
  let fz = Math.cos(car.h);
  let rx = Math.cos(car.h);
  let rz = -Math.sin(car.h);
  let vf = car.vx * fx + car.vz * fz;
  let vr = car.vx * rx + car.vz * rz;
  const vfBefore = vf;

  const where = track.locate(car.x, car.z, car.trackIndex);
  car.trackIndex = where.i;
  car.s = where.s;
  car.lateral = where.lateral;
  car.offRoad = Math.abs(where.lateral) > OFFROAD_LATERAL;

  let top = st.maxSpeed * (car.offRoad ? 0.5 : 1);
  let accel = st.accel;
  car.boosting = ctl.nitro && car.nitro > 0.01 && ctl.throttle > 0 && vf > 2;
  if (car.boosting) {
    top *= 1.22 * st.nitroPower;
    accel *= 1.8 * st.nitroPower;
    car.nitro = Math.max(0, car.nitro - dt * 0.3);
  }

  // Along the car: engine, brakes, reverse, drag.
  car.braking = false;
  if (ctl.throttle > 0 && vf < top) {
    const fade = vf > 0 ? Math.max(0.12, 1 - (vf / top) ** 2) : 1;
    vf += accel * ctl.throttle * fade * dt;
  }
  if (ctl.brake > 0) {
    if (vf > 0.5) {
      vf = Math.max(0, vf - st.brake * ctl.brake * dt);
      car.braking = true;
    } else {
      vf = Math.max(-14, vf - st.accel * 0.6 * ctl.brake * dt);
    }
  }
  if (ctl.handbrake && vf > 0) {
    vf = Math.max(0, vf - 6 * dt);
    car.braking = true;
  }
  if (vf > top) vf -= (vf - top) * 1.6 * dt;
  vf -= vf * (car.offRoad ? 0.9 : 0.05) * dt;
  if (ctl.throttle === 0 && ctl.brake === 0) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 1.6 * dt);

  // Back to world velocity in the old frame, then turn the car.
  car.vx = fx * vf + rx * vr;
  car.vz = fz * vf + rz * vr;
  const speedAbs = Math.abs(vf);
  const grip = st.grip * (car.offRoad ? 0.55 : 1) * (ctl.handbrake ? 0.45 : 1);
  const lock = 1 / (1 + speedAbs * 0.022);
  let yaw = car.steer * st.turn * lock * Math.min(1, speedAbs / 5) * (vf < 0 ? -1 : 1);
  if (ctl.handbrake && speedAbs > 8) {
    // Kick the tail out, but keep the slide catchable: yaw is capped like a car at the limit.
    const most = (grip * 2.4) / Math.max(speedAbs, 4) + 0.45;
    yaw = Math.max(-most, Math.min(most, yaw * 1.3));
  } else {
    const most = (grip * 1.35) / Math.max(speedAbs, 4) + 0.25;
    yaw = Math.max(-most, Math.min(most, yaw));
  }
  car.h += yaw * dt;

  // Tyres pull the velocity round to the new heading, but only up to their grip.
  fx = Math.sin(car.h);
  fz = Math.cos(car.h);
  rx = Math.cos(car.h);
  rz = -Math.sin(car.h);
  vf = car.vx * fx + car.vz * fz;
  vr = car.vx * rx + car.vz * rz;
  const hold = grip * dt;
  vr -= Math.max(-hold, Math.min(hold, vr));
  car.slip = Math.abs(vr);
  vf -= Math.sign(vf) * Math.min(Math.abs(vf), car.slip * 0.45 * dt);
  car.vx = fx * vf + rx * vr;
  car.vz = fz * vf + rz * vr;

  car.x += car.vx * dt;
  car.z += car.vz * dt;
  car.speed = Math.hypot(car.vx, car.vz);
  car.forwardSpeed = vf;
  car.lateralAccel = yaw * vf;
  car.longAccel = (vf - vfBefore) / dt;

  // Drifting: a real slide at speed. It fills the nitro tank.
  car.drifting = car.slip > 3.2 && car.speed > 14 && !car.offRoad;
  if (car.drifting) {
    car.driftTime += dt;
    car.nitro = Math.min(tank, car.nitro + dt * 0.16);
  }

  // Barriers: push back inside, lose the speed going into the wall, and scrape.
  car.scrape = Math.max(0, car.scrape - dt * 3);
  const after = track.locate(car.x, car.z, car.trackIndex);
  if (Math.abs(after.lateral) > WALL_LIMIT) {
    const side = Math.sign(after.lateral);
    const push = Math.abs(after.lateral) - WALL_LIMIT;
    const nx = track.sideX(after.i) * side;
    const nz = track.sideZ(after.i) * side;
    car.x -= nx * push;
    car.z -= nz * push;
    const into = car.vx * nx + car.vz * nz;
    if (into > 0) {
      car.vx -= nx * into * 1.25;
      car.vz -= nz * into * 1.25;
    }
    car.vx *= 1 - 0.9 * dt;
    car.vz *= 1 - 0.9 * dt;
    car.scrape = Math.min(1, 0.4 + car.speed / 50);
    car.wallSide = side;
  }
}

/** Pushes overlapping cars apart and trades their closing speed, heavier cars shoving harder. */
export function resolveCarContacts(cars) {
  for (let a = 0; a < cars.length; a += 1) {
    for (let b = a + 1; b < cars.length; b += 1) {
      const A = cars[a].body;
      const B = cars[b].body;
      const dx = B.x - A.x;
      const dz = B.z - A.z;
      const d = Math.hypot(dx, dz);
      if (d >= CAR_RADIUS * 2 || d < 1e-4) continue;
      const nx = dx / d;
      const nz = dz / d;
      const ma = A.stats.mass;
      const mb = B.stats.mass;
      const overlap = CAR_RADIUS * 2 - d;
      A.x -= nx * overlap * (mb / (ma + mb));
      A.z -= nz * overlap * (mb / (ma + mb));
      B.x += nx * overlap * (ma / (ma + mb));
      B.z += nz * overlap * (ma / (ma + mb));
      const closing = (A.vx - B.vx) * nx + (A.vz - B.vz) * nz;
      if (closing > 0) {
        const impulse = (closing * 1.3) / (ma + mb);
        A.vx -= nx * impulse * mb;
        A.vz -= nz * impulse * mb;
        B.vx += nx * impulse * ma;
        B.vz += nz * impulse * ma;
        A.bump = B.bump = Math.min(1, closing / 8);
      }
    }
  }
}
