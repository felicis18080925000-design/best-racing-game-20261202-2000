// The chase camera: sits behind and above the car, lags a little in corners so a slide shows,
// widens its field of view with speed and nitro, shakes on scrapes and bumps, and sweeps in from
// the front of the car during the start lights.
import * as THREE from 'three';

export function createChaseCamera(camera) {
  const state = { yaw: 0, ready: false, shake: 0, fov: 60 };
  const look = new THREE.Vector3();

  /** mode: 'grid' (intro sweep, t = seconds into the countdown), 'race', or 'orbit' (menus). */
  function update(car, dt, mode, t = 0) {
    const b = car.body;
    if (!state.ready) {
      state.yaw = b.h;
      state.ready = true;
    }
    if (mode === 'orbit' || mode === 'podium') {
      // A slow turn round the car. On the podium the car sits left of centre, beside the results.
      const a = t * 0.25 + (mode === 'podium' ? b.h + 2.2 : 0);
      const r = mode === 'podium' ? 10.5 : 9;
      camera.position.set(b.x + Math.sin(a) * r, mode === 'podium' ? 2.5 : 2.6, b.z + Math.cos(a) * r);
      const shift = mode === 'podium' ? 3.6 : 0;
      look.set(b.x + Math.cos(a) * shift, 0.9, b.z - Math.sin(a) * shift);
      camera.fov = 45;
      camera.updateProjectionMatrix();
      camera.lookAt(look);
      return;
    }
    // Follow the direction of travel more than the nose, so a drift shows the car sideways.
    const travel = b.speed > 4 ? Math.atan2(b.vx, b.vz) : b.h;
    let target = b.h + wrap(travel - b.h) * 0.55;
    let dy = wrap(target - state.yaw);
    state.yaw += dy * Math.min(1, dt * 5);

    const speedK = Math.min(1, b.speed / 70);
    let dist = 6.4 + speedK * 1.8;
    let height = 2.35 + speedK * 0.35;
    let yaw = state.yaw;
    if (mode === 'grid') {
      // From a low shot ahead of the car round to the chase position as the lights come on.
      const k = Math.min(1, t / 4);
      const e = k * k * (3 - 2 * k);
      yaw = state.yaw + Math.PI * (1 - e) * 0.85;
      dist = 6 + (dist - 6) * e;
      height = 1.4 + (height - 1.4) * e;
    }
    camera.position.set(b.x - Math.sin(yaw) * dist, height, b.z - Math.cos(yaw) * dist);
    look.set(b.x + Math.sin(state.yaw) * 4, 1.1, b.z + Math.cos(state.yaw) * 4);

    state.shake = Math.max(state.shake * Math.exp(-dt * 6), b.scrape * 0.25, b.bump * 0.35);
    b.bump = Math.max(0, b.bump - dt * 4);
    if (state.shake > 0.01) {
      camera.position.x += (Math.random() - 0.5) * state.shake;
      camera.position.y += (Math.random() - 0.5) * state.shake * 0.6;
    }
    const fov = 60 + speedK * 14 + (b.boosting ? 8 : 0);
    state.fov += (fov - state.fov) * Math.min(1, dt * 3);
    camera.fov = state.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(look);
  }

  function reset() {
    state.ready = false;
    state.fov = 60;
  }

  return { update, reset, state };
}

function wrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
