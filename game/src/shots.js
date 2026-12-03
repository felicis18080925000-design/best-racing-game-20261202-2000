// The screenshot scenes behind ?shot=<name>. Each builds a real race with a fixed seed and plays
// the real rules forward with the autopilot at the wheel of your car (the same driver code the
// rivals use), then paints the frame twice and sets window.__shotReady. &t=<seconds> overrides
// how long the scene plays first.
//   cover  - Saltmarsh Bay, mid race in the pack
//   start  - Pinecrest Ridge, lights out and the field launching
//   night  - Harbor Lights, on nitro under the lamps
//   finish - the flag at Saltmarsh Bay and the results with prize money
import { STEP } from './config.js';
import { PHASE_DONE } from './race.js';

// Each scene also sets where the career stands (car and garage upgrades), so the shots show
// the three different cars.
const SCENES = {
  cover: { track: 0, seed: 4, seconds: 47, autopilot: { drifty: true }, round: 0, car: 'comet', up: 1 },
  start: { track: 1, seed: 2, seconds: 4.95, autopilot: {}, round: 1, car: 'brute', up: 1 },
  night: { track: 2, seed: 9, seconds: 44, autopilot: { drifty: true }, round: 2, car: 'brute', up: 2 },
  finish: { track: 2, seed: 9, seconds: 400, autopilot: {}, round: 2, car: 'viper', up: 3, untilDone: true },
};

export function stageShot(name, params, g) {
  const scene = SCENES[name] ?? SCENES.cover;
  const t = Number.parseFloat(params.get('t') ?? '');
  const seconds = Number.isFinite(t) ? t : scene.seconds;

  g.game.autopilot = scene.autopilot;
  g.profile.car = scene.car;
  g.profile.owned = ['comet', 'brute', 'viper'];
  g.profile.upgrades = { engine: scene.up, tires: scene.up, nitro: scene.up };
  g.setCup({ round: scene.round, rounds: 3, table: null });
  g.loadRace(scene.track, scene.seed);
  const race = g.game.world.race;
  g.game.cup.table = race.cars.map((c, k) => ({ name: c.name, color: c.color, isPlayer: c.isPlayer, points: scene.round === 0 ? 0 : [14, 8, 13, 5, 3, 16][k] }));
  g.game.mode = 'race';
  g.hud.show(true);

  const steps = Math.round(seconds / STEP);
  const settle = Math.round(2.5 / STEP);
  for (let n = 0; n < steps; n += 1) {
    g.step();
    if (n >= steps - settle) {
      g.updateView(STEP);
    }
    if (scene.untilDone && race.phase === PHASE_DONE && g.game.mode === 'results') {
      // Let the cool-down and confetti play a moment behind the results.
      for (let k = 0; k < 40; k += 1) {
        g.step();
        g.updateView(STEP);
      }
      break;
    }
  }

  let painted = 0;
  function paint() {
    g.render(1 / 60);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}
