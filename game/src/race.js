// One race: the grid, the five-light start, lap counting at the line, live positions, lap and
// race times, drift cash, the finish and the results with prize money and cup points.
import { DRIFT_CASH_PER_SECOND, FASTEST_LAP_BONUS, POINTS, PRIZES } from './config.js';
import { createCarBody, resolveCarContacts, stepCar } from './physics.js';
import { createDriver, driveCar, updateMood } from './ai.js';
import { gridPose } from './trackMesh.js';

export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';
export const PHASE_DONE = 'done';

const LIGHT_GAP = 0.75;
const LIGHTS_OUT = LIGHT_GAP * 5 + 0.7;
const COOL_DOWN = 7;

/**
 * entrants: [{ name, color, type, stats, isPlayer, skill }] in grid order (pole first).
 * The race owns each car's physics body and, for rivals, its driver.
 */
export function createRace(track, entrants, laps, rng) {
  const cars = entrants.map((e, slot) => {
    const pose = gridPose(track, slot);
    const body = createCarBody(e.stats, pose);
    body.s = pose.s;
    return {
      ...e, slot, body,
      driver: createDriver(e.skill ?? 1, (slot % 2 === 0 ? 1 : -1) * (1 + rng() * 2), rng),
      crossings: 0, lastS: pose.s, lapStart: 0, lapTimes: [], bestLap: Infinity,
      finished: false, finishTime: 0, progress: pose.s - track.length, place: slot + 1,
      wrongWay: 0,
    };
  });
  const player = cars.find((c) => c.isPlayer);
  const race = {
    track, laps, cars, player,
    phase: PHASE_COUNTDOWN, clock: 0, time: 0, lightsOn: 0, finishOrder: [], doneTimer: 0,
    driftCash: 0, fastestLap: Infinity, fastestLapBy: null, results: null,
  };
  return race;
}

function positions(race) {
  const { cars, finishOrder } = race;
  const sorted = [...cars].sort((a, b) => {
    if (a.finished && b.finished) return finishOrder.indexOf(a) - finishOrder.indexOf(b);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((car, k) => { car.place = k + 1; });
  return sorted;
}

/** Lap counting: a crossing is the distance along the lap wrapping from near the end to near 0. */
function trackLaps(race, car, events) {
  const L = race.track.length;
  const s = car.body.s;
  if (car.lastS > L * 0.75 && s < L * 0.25) {
    car.crossings += 1;
    if (car.crossings >= 2) {
      const lap = race.time - car.lapStart;
      car.lapTimes.push(lap);
      car.bestLap = Math.min(car.bestLap, lap);
      if (lap < race.fastestLap) {
        race.fastestLap = lap;
        race.fastestLapBy = car;
      }
    }
    car.lapStart = race.time;
    if (car.crossings > race.laps && !car.finished && race.phase !== PHASE_COUNTDOWN) {
      car.finished = true;
      car.finishTime = race.time;
      race.finishOrder.push(car);
      events.push({ type: 'finish', car });
    } else if (car.isPlayer && car.crossings >= 2) {
      events.push({ type: 'lap', car, lap: car.crossings, final: car.crossings === race.laps });
    }
  } else if (car.lastS < L * 0.25 && s > L * 0.75) {
    car.crossings -= 1;
  }
  car.lastS = s;
  car.progress = (car.crossings - 1) * L + s;
}

/** Settle drift cash when a slide ends: a second or more of drifting pays. */
function settleDrift(race, car, events) {
  const body = car.body;
  if (!body.drifting && body.driftTime > 0) {
    if (body.driftTime > 0.8 && race.phase === PHASE_RACING) {
      const cash = Math.round(body.driftTime * DRIFT_CASH_PER_SECOND / 10) * 10;
      race.driftCash += cash;
      events.push({ type: 'drift', cash, seconds: body.driftTime });
    }
    body.driftTime = 0;
  }
}

/** Advances the race by one fixed step. playerCtl drives the player; null lets the autopilot. */
export function stepRace(race, dt, playerCtl, opts = {}) {
  const events = [];
  race.clock += dt;
  const { track, cars, player } = race;

  if (race.phase === PHASE_COUNTDOWN) {
    const lights = Math.min(5, Math.floor(race.clock / LIGHT_GAP));
    if (lights > race.lightsOn) {
      race.lightsOn = lights;
      events.push({ type: 'light', n: lights });
    }
    if (race.clock >= LIGHTS_OUT) {
      race.phase = PHASE_RACING;
      race.lightsOn = 0;
      events.push({ type: 'go' });
    }
    // Engines rev on the grid but the cars hold still.
    for (const car of cars) car.body.revving = car.isPlayer && playerCtl ? playerCtl.throttle : 0.6;
    return events;
  }

  race.time += dt;
  for (const car of cars) {
    let ctl;
    if (car.isPlayer && playerCtl && !car.finished) ctl = playerCtl;
    else {
      if (!car.isPlayer) updateMood(car.driver, car.progress - player.progress);
      ctl = driveCar(car.driver, car, track, cars, race.time, car.isPlayer ? opts.autopilot ?? {} : {});
    }
    // A short victory run after the flag, then your car coasts to a stop for the ceremony.
    if (car.isPlayer && car.finished && race.time - car.finishTime > 2.5) {
      ctl = { ...ctl, throttle: 0, brake: car.body.speed > 1 ? 0.45 : 0, nitro: false, handbrake: false };
    }
    car.ctl = ctl;
    stepCar(car.body, ctl, track, dt);
  }
  resolveCarContacts(cars);
  for (const car of cars) {
    trackLaps(race, car, events);
    if (car.isPlayer) {
      settleDrift(race, car, events);
      const b = car.body;
      const along = b.vx * track.tx[b.trackIndex] + b.vz * track.tz[b.trackIndex];
      car.wrongWay = along < -3 ? car.wrongWay + dt : 0;
    }
  }
  positions(race);

  if (race.phase === PHASE_RACING && player.finished) race.phase = PHASE_FINISHED;
  if (race.phase === PHASE_FINISHED) {
    race.doneTimer += dt;
    if (race.doneTimer > COOL_DOWN || cars.every((c) => c.finished)) {
      race.phase = PHASE_DONE;
      race.results = buildResults(race);
      events.push({ type: 'results' });
    }
  }
  return events;
}

/** Final classification: finishers by time, the rest by an estimate from their pace. */
function buildResults(race) {
  const L = race.track.length;
  const total = race.laps * L;
  const rows = race.cars.map((car) => {
    let time = car.finishTime;
    if (!car.finished) {
      const covered = Math.max(1, car.progress);
      time = race.time * (total / covered);
    }
    return { car, name: car.name, color: car.color, type: car.type, isPlayer: car.isPlayer, time, bestLap: car.bestLap, finished: car.finished };
  });
  rows.sort((a, b) => a.time - b.time);
  rows.forEach((row, k) => {
    row.place = k + 1;
    row.points = POINTS[k] ?? 0;
    row.prize = Math.round((PRIZES[k] ?? 0) * race.track.def.prizeScale);
    row.gap = k === 0 ? 0 : row.time - rows[0].time;
  });
  const me = rows.find((r) => r.isPlayer);
  const fastest = race.fastestLapBy === race.player;
  return {
    rows,
    player: me,
    prize: me.prize,
    driftCash: race.driftCash,
    lapBonus: fastest ? FASTEST_LAP_BONUS : 0,
    total: me.prize + race.driftCash + (fastest ? FASTEST_LAP_BONUS : 0),
    fastestLap: race.fastestLap,
    fastestLapBy: race.fastestLapBy ? race.fastestLapBy.name : '',
  };
}

export function lapDisplay(race, car) {
  return Math.max(1, Math.min(race.laps, car.crossings));
}
