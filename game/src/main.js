// Boot and the one loop. The renderer and scene live here; a race weekend is built by world.js.
// The game moves between title (menus over a slow orbit of your car on the grid), racing
// (countdown, race, cool-down lap), paused, results and the cup ceremony. The world advances in
// fixed 1/60 s steps; the frame draws what is there.
//
// ?shot=<name> stages one of the screenshot scenes (see shots.js) instead of waiting for input.
import * as THREE from 'three';
import { CARS, LAPS, STEP, TRACKS, UPGRADES } from './config.js';
import { applyEnvironment, buildWorld, destroyWorld } from './world.js';
import { poseCarModel } from './carModel.js';
import { createChaseCamera } from './camera.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createMenus } from './menus.js';
import { createAudio } from './audio.js';
import { loadProfile, saveProfile } from './save.js';
import { PHASE_COUNTDOWN, PHASE_DONE, PHASE_FINISHED, PHASE_RACING, stepRace } from './race.js';
import { gearFor } from './speedometer.js';
import { formatMoney, formatTime, ordinal } from './format.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const CHAMPION_BONUS = 10000;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
// ?quality=low: half resolution and no shadow maps, for slow or software-rendered graphics.
const lowQuality = params.get('quality') === 'low';
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowQuality, preserveDrawingBuffer: !!shot });
renderer.setPixelRatio(lowQuality ? 0.5 : Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = !lowQuality;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 4000);
scene.add(camera);
const chase = createChaseCamera(camera);
const hud = createHud();
const audio = createAudio();
const input = createInput(canvas);
let profile = shot ? loadProfileForShot() : loadProfile();

function loadProfileForShot() {
  const p = loadProfile();
  p.money = 18450;
  return p;
}

const game = {
  world: null,
  mode: 'title',
  cup: null,
  trackIndex: 0,
  clockTitle: 0,
};
// Read-only handle for play-testing from the browser console.
window.__sunline = game;
game.info = renderer.info;

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

/** Builds the circuit and the field for a race and puts the cars on the grid. */
function loadRace(trackIndex, seed = (Math.random() * 1e9) | 0) {
  destroyWorld(scene, game.world);
  game.trackIndex = trackIndex;
  game.world = buildWorld(scene, camera, renderer, trackIndex, profile, seed, LAPS);
  applyEnvironment(scene, renderer, game.world.theme);
  chase.reset();
  const round = game.cup ? `Round ${game.cup.round + 1}/${game.cup.rounds}` : 'Quick Race';
  hud.setTrack(game.world.track, round);
  hud.setMoney(profile.money, true);
  hud.setLights(0, false);
  setGantryLights(0, false);
  return game.world;
}

function setGantryLights(n, green) {
  game.world.startLights.forEach((m, k) => m.color.setHex(green ? 0x2bff5a : k < n ? 0xff1a1a : 0x220707));
}

function beginRace(trackIndex) {
  loadRace(trackIndex);
  menus.hide();
  hud.show(true);
  game.mode = 'race';
  audio.start();
}

function startCup() {
  game.cup = {
    round: 0,
    rounds: TRACKS.length,
    table: null,
  };
  beginRace(0);
  game.cup.table = game.world.race.cars.map((c) => ({ name: c.name, color: c.color, isPlayer: c.isPlayer, points: 0 }));
}

function toTitle() {
  game.cup = null;
  game.mode = 'title';
  hud.show(false);
  loadRace(game.trackIndex);
  menus.title(profile);
}

const menus = createMenus({
  startCup,
  startQuick: (k) => {
    game.cup = null;
    beginRace(k);
  },
  chooseCar: (id) => {
    if (!profile.owned.includes(id)) {
      if (profile.money < CARS[id].price) return;
      profile.money -= CARS[id].price;
      profile.owned.push(id);
    }
    profile.car = id;
    saveProfile(profile);
    if (game.mode === 'title') loadRace(game.trackIndex);
  },
  buyUpgrade: (key) => {
    const cost = UPGRADES[key].costs[profile.upgrades[key]];
    if (cost === undefined || profile.money < cost) return;
    profile.money -= cost;
    profile.upgrades[key] += 1;
    saveProfile(profile);
  },
  resume: () => {
    menus.hide();
    input.takePressed();
    game.mode = 'race';
  },
  restart: () => {
    if (game.cup && game.mode === 'results' && game.cup.lastScored === game.cup.round) {
      // Racing a cup round again does not score twice: drop that round's points.
      for (const row of game.cup.lastRows) row.entry.points -= row.points;
      game.cup.lastScored = -1;
    }
    beginRace(game.trackIndex);
  },
  quit: toTitle,
  next: () => {
    if (game.cup) {
      if (game.cup.round + 1 >= game.cup.rounds) {
        showChampion();
        return;
      }
      game.cup.round += 1;
      beginRace(game.cup.round);
    } else toTitle();
  },
});

/** Pays out a finished race and opens the results screen. */
function finishRace() {
  const { race, def } = game.world;
  const res = race.results;
  profile.money += res.total;
  const best = race.player.bestLap;
  if (Number.isFinite(best) && (!profile.bestLaps[def.id] || best < profile.bestLaps[def.id])) profile.bestLaps[def.id] = best;
  if (game.cup) {
    game.cup.lastRows = [];
    for (const row of res.rows) {
      const entry = game.cup.table.find((t) => t.name === row.name);
      entry.points += row.points;
      game.cup.lastRows.push({ entry, points: row.points });
    }
    game.cup.lastScored = game.cup.round;
  }
  saveProfile(profile);
  hud.setMoney(profile.money);
  hud.show(false);
  game.mode = 'results';
  menus.results(res, game.cup, profile);
}

function showChampion() {
  const table = [...game.cup.table].sort((a, b) => b.points - a.points);
  if (table[0].isPlayer) {
    profile.money += CHAMPION_BONUS;
    profile.cupsWon += 1;
    saveProfile(profile);
  }
  game.mode = 'champion';
  hud.show(false);
  menus.champion(game.cup, profile);
  const { track } = game.world;
  game.world.effects.burstConfetti(track.x[0], track.z[0]);
}

/** Turns race events into HUD callouts, sounds and effects. */
function handleEvents(events) {
  const { race } = game.world;
  for (const e of events) {
    if (e.type === 'light') {
      hud.setLights(e.n, false);
      setGantryLights(e.n, false);
      audio.beep(440, 0.22);
    } else if (e.type === 'go') {
      hud.setLights(5, true);
      setGantryLights(5, true);
      hud.flash('GO!', '', 1.2, 'go');
      audio.beep(880, 0.6);
    } else if (e.type === 'lap') {
      const last = e.car.lapTimes[e.car.lapTimes.length - 1];
      hud.flash(e.final ? 'FINAL LAP' : `LAP ${e.lap}/${race.laps}`, `Last lap ${formatTime(last)}`, 2, e.final ? 'final' : '');
      if (last <= e.car.bestLap) hud.toast(`Best lap ${formatTime(last)}`, 'purple');
    } else if (e.type === 'finish' && e.car.isPlayer) {
      hud.flash(`${ordinal(e.car.place)}`, `FINISH · ${formatTime(e.car.finishTime)}`, 4, e.car.place === 1 ? 'win' : 'final');
      game.world.effects.burstConfetti(race.track.x[0], race.track.z[0]);
      audio.fanfare();
    } else if (e.type === 'drift') {
      hud.toast(`+${formatMoney(e.cash)} DRIFT ${e.seconds.toFixed(1)}s`, 'gold');
    } else if (e.type === 'results') {
      finishRace();
    }
  }
}

function respawn(car) {
  const { track } = game.world;
  const pose = track.poseAt(track.ds * car.body.trackIndex, 0);
  Object.assign(car.body, { x: pose.x, z: pose.z, h: pose.heading, vx: 0, vz: 0, steer: 0 });
}

function handleKeys() {
  for (const code of input.takePressed()) {
    if (code === 'KeyM') audio.toggleMute();
    if (game.mode === 'race') {
      if (code === 'Escape' || code === 'KeyP') {
        game.mode = 'paused';
        menus.pause();
      } else if (code === 'KeyR' && game.world.race.phase === PHASE_RACING) respawn(game.world.race.player);
    }
  }
}

/** One fixed step of whatever is running. */
function step() {
  const world = game.world;
  if (game.mode === 'title') {
    game.clockTitle += STEP;
    return;
  }
  if (game.mode !== 'race' && game.mode !== 'results' && game.mode !== 'champion') return;
  const { race } = world;
  if (game.mode === 'race' || race.phase !== PHASE_DONE) {
    const ctl = race.phase === PHASE_FINISHED || game.autopilot ? null : input.controls();
    handleEvents(stepRace(race, STEP, ctl, { autopilot: game.autopilot ?? {} }));
  } else {
    // After the flag the field keeps cruising behind the menus.
    stepRace(race, STEP, null);
  }
  world.effects.stepCars(race.cars, STEP);
}

let accumulator = 0;
let last = performance.now();

function render(frameDt) {
  updateView(frameDt);
  renderer.render(scene, camera);
}

/** Moves models, camera, sun, HUD and sound to the current state, without drawing. */
function updateView(frameDt) {
  const world = game.world;
  const { race } = world;
  for (const car of race.cars) poseCarModel(car.model, car.body, frameDt);
  const player = race.player;
  if (game.mode === 'title') chase.update(player, frameDt, 'orbit', game.clockTitle);
  else if (game.mode === 'results' || game.mode === 'champion') chase.update(player, frameDt, 'podium', race.clock);
  else if (race.phase === PHASE_COUNTDOWN) chase.update(player, frameDt, 'grid', race.clock);
  else chase.update(player, frameDt, 'race');
  world.effects.updateStreaks(frameDt, game.mode === 'race' ? player.body.speed : 0, player.body.boosting);

  const dir = world.sun.userData.dir;
  world.sun.position.set(player.body.x + dir.x * 150, dir.y * 150, player.body.z + dir.z * 150);
  world.sun.target.position.set(player.body.x, 0, player.body.z);

  if (game.mode === 'race' || game.mode === 'paused') hud.update(race, frameDt);
  const kmh = player.body.speed * 3.6;
  const { rpm } = gearFor(kmh);
  const rev = race.phase === PHASE_COUNTDOWN ? (player.body.revving ?? 0) * 0.8 : rpm;
  audio.setEngine(rev, player.ctl ? player.ctl.throttle : 0.3, game.mode === 'race');
  audio.setSqueal(game.mode === 'race' ? Math.min(1, player.body.slip / 8) + player.body.scrape * 0.5 : 0);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, MAX_FRAME);
  last = now;
  accumulator += dt;
  handleKeys();
  while (accumulator >= STEP) {
    step();
    accumulator -= STEP;
  }
  render(dt);
}

// Leaving the tab pauses a running race.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.mode === 'race') {
    game.mode = 'paused';
    menus.pause();
  }
});

if (shot) {
  stageShot(shot, params, {
    game, profile, loadRace, hud, menus, step, render, updateView, setGantryLights, finishRace, showChampion,
    setCup: (cup) => { game.cup = cup; },
    setProfile: (p) => { profile = p; },
  });
} else {
  loadRace(0, 1);
  menus.title(profile);
  requestAnimationFrame(frame);
}
