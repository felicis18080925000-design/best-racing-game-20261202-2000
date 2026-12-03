// The rival drivers. Each one aims at a point ahead on its own line (inside of the next corner),
// works out the fastest speed it can still brake down from for every corner in view, and lifts,
// brakes or uses nitro to match. A gentle catch-up keeps the pack close to the player, and a car
// boxed in behind another moves over to pass. The same code drives the player car for the
// screenshot scenes.
import { TRACK_WIDTH } from './config.js';

const LOOK_LIMIT = 170;

export function createDriver(skill, lane, rng) {
  return { skill, lane, laneNow: lane, wobble: rng ? rng() * 10 : 0, nitroWish: rng ? rng() : 0.5, mood: 1 };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** The highest speed the car can carry now and still make every corner in the next stretch. */
function cornerSpeed(track, body, grip, brake) {
  let best = body.stats.maxSpeed * 1.3;
  const step = 3;
  for (let d = 0; d < LOOK_LIMIT; d += step) {
    const j = track.wrap(body.trackIndex + Math.round(d / track.ds));
    const k = Math.abs(track.curv[j]);
    if (k < 1e-4) continue;
    const vCorner = Math.sqrt(grip / k);
    const allowed = Math.sqrt(vCorner * vCorner + 2 * brake * d);
    if (allowed < best) best = allowed;
  }
  return best;
}

/** Controls for one car this step: { throttle, brake, steer, handbrake, nitro }. */
export function driveCar(driver, car, track, field, time, opts = {}) {
  const body = car.body;
  const st = body.stats;
  const speed = Math.max(0, body.forwardSpeed);

  // Line: the inside of whatever corner is coming, plus this driver's lane.
  const ahead = track.wrap(body.trackIndex + Math.round((20 + speed * 0.8) / track.ds));
  const bend = track.curv[ahead];
  // Curvature is negative in a left-hander, and lateral is positive to the left.
  const inside = Math.max(-1, Math.min(1, -bend * 60)) * TRACK_WIDTH * 0.26;
  let lane = driver.lane + inside + Math.sin(time * 0.3 + driver.wobble) * 0.6;

  // Boxed in: someone slower just ahead on our line, so pull out to pass.
  for (const other of field) {
    if (other === car) continue;
    const ob = other.body;
    let gap = ob.s - body.s;
    if (gap < -track.length / 2) gap += track.length;
    if (gap > track.length / 2) gap -= track.length;
    if (gap > 0 && gap < 16 && Math.abs(ob.lateral - driver.laneNow) < 3) {
      lane = ob.lateral > 0 ? ob.lateral - 4.2 : ob.lateral + 4.2;
    }
  }
  lane = Math.max(-TRACK_WIDTH / 2 + 2, Math.min(TRACK_WIDTH / 2 - 2, lane));
  driver.laneNow += (lane - driver.laneNow) * 0.05;

  const look = 7 + speed * 0.42;
  const target = track.pointAhead(body.trackIndex, look, driver.laneNow);
  const want = Math.atan2(target.x - body.x, target.z - body.z);
  const diff = wrapAngle(want - body.h);
  const steer = Math.max(-1, Math.min(1, diff * 2.6));

  const skill = driver.skill * driver.mood;
  const grip = st.grip * 0.92 * skill;
  const limit = Math.min(st.maxSpeed * (0.9 + 0.1 * skill), cornerSpeed(track, body, grip, st.brake * 0.75));
  let throttle = 0;
  let brake = 0;
  if (speed < limit - 0.5) throttle = 1;
  else if (speed > limit + 1.5) brake = Math.min(1, (speed - limit) / 5);
  else throttle = 0.35;
  if (body.offRoad) throttle = Math.min(throttle, 0.8);

  const straight = limit > st.maxSpeed * 0.98;
  const nitro = !opts.noNitro && straight && body.nitro > 0.25 && driver.nitroWish < 0.75 && speed > 25;
  const handbrake = !!opts.drifty && Math.abs(bend) > 0.022 && speed > 26 && Math.abs(diff) > 0.12;
  return { throttle, brake, steer, handbrake, nitro };
}

/** Catch-up: rivals far ahead of the player ease off, far behind push a little harder. */
export function updateMood(driver, gapToPlayer) {
  const target = gapToPlayer > 80 ? 0.955 : gapToPlayer > 35 ? 0.98 : gapToPlayer < -80 ? 1.05 : gapToPlayer < -30 ? 1.025 : 1;
  driver.mood += (target - driver.mood) * 0.01;
}
