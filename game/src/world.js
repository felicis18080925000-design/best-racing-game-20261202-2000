// Builds one race weekend into the scene: the circuit, its scenery and lights, the six cars with
// their models, the race itself and the effects, and tears the previous one down.
import * as THREE from 'three';
import { CARS, PLAYER_COLOR, PLAYER_NAME, RIVALS, TRACKS } from './config.js';
import { THEMES } from './themes.js';
import { buildTrack } from './track.js';
import { buildTrackMeshes } from './trackMesh.js';
import { buildScenery } from './scenery.js';
import { createCarModel } from './carModel.js';
import { tunedStats } from './physics.js';
import { createRace } from './race.js';
import { createEffects } from './effects.js';
import { createRandom } from './random.js';

/**
 * The six entrants in grid order: the rivals first, the player starting from the back. Rivals
 * bring better-tuned cars to the later circuits, so the garage matters as the cup goes on.
 */
export function entrantsFor(profile, trackIndex) {
  const rivals = RIVALS.map((r, k) => ({
    name: r.name, color: r.color, type: r.car, isPlayer: false, skill: r.skill, number: k + 2,
    stats: tunedStats(CARS[r.car], { engine: trackIndex, tires: trackIndex, nitro: 1 }),
  }));
  const player = {
    name: PLAYER_NAME, color: PLAYER_COLOR, type: profile.car, isPlayer: true, skill: 1, number: 1,
    stats: tunedStats(CARS[profile.car], profile.upgrades),
  };
  return [...rivals, player];
}

function disposeTree(object) {
  object.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      for (const key of ['map', 'emissiveMap']) if (m[key]) m[key].dispose();
      m.dispose();
    }
  });
}

export function buildWorld(scene, camera, renderer, trackIndex, profile, seed, laps) {
  const def = TRACKS[trackIndex];
  const theme = THEMES[def.theme];
  const rng = createRandom(seed);
  const group = new THREE.Group();

  const track = buildTrack(def);
  const meshes = buildTrackMeshes(track, theme);
  group.add(meshes.group);
  const scenery = buildScenery(track, theme, createRandom(seed + 7));
  group.add(scenery.group);
  scene.fog = new THREE.Fog(theme.fog, theme.fogNear, theme.fogFar);
  scene.background = new THREE.Color(theme.fog);
  renderer.toneMappingExposure = theme.exposure;

  const race = createRace(track, entrantsFor(profile, trackIndex), laps, rng);
  for (const car of race.cars) {
    car.model = createCarModel(car.type, car.color, car.number);
    group.add(car.model.root);
    if (def.theme === 'night') {
      const beam = new THREE.SpotLight(0xfff2d0, car.isPlayer ? 60 : 25, 70, 0.5, 0.6, 1.2);
      beam.position.set(0, 1.0, 1.8);
      beam.target.position.set(0, 0, 20);
      car.model.root.add(beam, beam.target);
    }
  }

  // Effects live in the world group; the wind streaks hang off the camera.
  for (const child of [...camera.children]) camera.remove(child);
  const effects = createEffects(group, camera, createRandom(seed + 3));
  effects.setTrack(track, def.theme === 'night' ? 0x9aa0b0 : 0xeeeeee);

  scene.add(group);
  return { def, theme, track, race, group, effects, sun: scenery.sun, startLights: meshes.startLights };
}

export function destroyWorld(scene, world) {
  if (!world) return;
  scene.remove(world.group);
  disposeTree(world.group);
}

/** Environment reflections for the car paint, rendered once from the sky colours. */
export function applyEnvironment(scene, renderer, theme) {
  const envScene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(10, 32, 16);
  const colors = [];
  const pos = geo.attributes.position;
  const top = new THREE.Color(theme.skyTop);
  const hor = new THREE.Color(theme.skyHorizon);
  const ground = new THREE.Color(theme.hemiGround);
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i) / 10;
    const c = y > 0 ? hor.clone().lerp(top, Math.pow(y, 0.6)) : hor.clone().lerp(ground, Math.min(1, -y * 3));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  envScene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0.02);
  if (scene.environment) scene.environment.dispose();
  scene.environment = rt.texture;
  pmrem.dispose();
  geo.dispose();
}
