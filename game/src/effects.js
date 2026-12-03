// What makes speed and grip visible without sound: black skid marks laid by sliding or locked
// tyres, tyre smoke in a drift, sparks off the barriers, wind streaks past the camera at speed,
// and confetti over the line at the finish.
import * as THREE from 'three';
import { softSprite } from './textures.js';

const MAX_SKIDS = 4000;
const SMOKE = 140;
const SPARKS = 400;
const STREAKS = 70;
const CONFETTI = 500;

function createSkids(scene) {
  const positions = new Float32Array(MAX_SKIDS * 4 * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  const index = new Uint32Array(MAX_SKIDS * 6);
  for (let k = 0; k < MAX_SKIDS; k += 1) index.set([k * 4, k * 4 + 2, k * 4 + 1, k * 4 + 1, k * 4 + 2, k * 4 + 3], k * 6);
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);
  let next = 0;
  return {
    mesh,
    add(ax, az, bx, bz, w) {
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz) || 1;
      const nx = (-dz / len) * w;
      const nz = (dx / len) * w;
      const o = next * 12;
      const y = 0.08;
      positions.set([ax + nx, y, az + nz, ax - nx, y, az - nz, bx + nx, y, bz + nz, bx - nx, y, bz - nz], o);
      next = (next + 1) % MAX_SKIDS;
      geo.attributes.position.needsUpdate = true;
    },
  };
}

function createSmoke(scene) {
  const tex = softSprite('rgba(235,235,235,0.85)', 'rgba(220,220,220,0)');
  const puffs = [];
  for (let k = 0; k < SMOKE; k += 1) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
    sprite.visible = false;
    scene.add(sprite);
    puffs.push({ sprite, life: 0, max: 1, vx: 0, vy: 0, vz: 0 });
  }
  let next = 0;
  return {
    emit(x, z, vx, vz, rng, tint) {
      const p = puffs[next];
      next = (next + 1) % SMOKE;
      p.life = p.max = 0.9 + rng() * 0.7;
      p.sprite.position.set(x + (rng() - 0.5) * 0.6, 0.4, z + (rng() - 0.5) * 0.6);
      p.vx = vx * 0.25 + (rng() - 0.5) * 2;
      p.vz = vz * 0.25 + (rng() - 0.5) * 2;
      p.vy = 0.8 + rng() * 0.8;
      p.sprite.material.color.setHex(tint);
      p.sprite.visible = true;
    },
    update(dt) {
      for (const p of puffs) {
        if (p.life <= 0) continue;
        p.life -= dt;
        const k = 1 - p.life / p.max;
        p.sprite.position.x += p.vx * dt;
        p.sprite.position.y += p.vy * dt;
        p.sprite.position.z += p.vz * dt;
        p.sprite.scale.setScalar(1.2 + k * 4.5);
        p.sprite.material.opacity = Math.max(0, (1 - k) * 0.55);
        if (p.life <= 0) p.sprite.visible = false;
      }
    },
  };
}

/** A pool of glowing particles with velocity and gravity: sparks and confetti both use it. */
function createParticles(scene, count, size, additive) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const life = new Float32Array(count);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.PointsMaterial({ size, vertexColors: true, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  for (let k = 0; k < count; k += 1) pos[k * 3 + 1] = -100;
  let next = 0;
  return {
    emit(x, y, z, vx, vy, vz, color, ttl) {
      const k = next;
      next = (next + 1) % count;
      pos.set([x, y, z], k * 3);
      vel.set([vx, vy, vz], k * 3);
      col.set([color.r, color.g, color.b], k * 3);
      life[k] = ttl;
    },
    update(dt, gravity, drag) {
      for (let k = 0; k < count; k += 1) {
        if (life[k] <= 0) continue;
        life[k] -= dt;
        vel[k * 3 + 1] -= gravity * dt;
        for (let a = 0; a < 3; a += 1) {
          vel[k * 3 + a] *= 1 - drag * dt;
          pos[k * 3 + a] += vel[k * 3 + a] * dt;
        }
        if (pos[k * 3 + 1] < 0.05) {
          pos[k * 3 + 1] = 0.05;
          vel[k * 3 + 1] *= -0.3;
        }
        if (life[k] <= 0) pos[k * 3 + 1] = -100;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    },
  };
}

/** Wind streaks fixed to the camera, rushing past faster and brighter with speed. */
function createStreaks(camera, rng) {
  const pos = new Float32Array(STREAKS * 6);
  const seeds = [];
  for (let k = 0; k < STREAKS; k += 1) {
    const a = rng() * Math.PI * 2;
    const r = 2.2 + rng() * 3;
    seeds.push({ x: Math.cos(a) * r * 1.6, y: Math.sin(a) * r * 0.8, z: -rng() * 40 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  camera.add(lines);
  return {
    update(dt, speed, boosting) {
      const k = Math.max(0, (speed - 30) / 45);
      mat.opacity = Math.min(0.55, k * 0.5 + (boosting ? 0.25 : 0));
      const len = 1 + speed * 0.06;
      seeds.forEach((s, i) => {
        s.z += speed * dt * 1.4;
        if (s.z > -1) s.z -= 40;
        pos.set([s.x, s.y, s.z, s.x, s.y, s.z - len], i * 6);
      });
      geo.attributes.position.needsUpdate = true;
    },
  };
}

export function createEffects(scene, camera, rng) {
  const skids = createSkids(scene);
  const smoke = createSmoke(scene);
  const sparks = createParticles(scene, SPARKS, 0.35, true);
  const confetti = createParticles(scene, CONFETTI, 0.5, false);
  const streaks = createStreaks(camera, rng);
  const lastWheel = new Map();
  const sparkColor = new THREE.Color(0xffb347);
  const confettiColors = [0xff3b3b, 0xffd23f, 0x3fa7ff, 0x48e07a, 0xffffff, 0xff7ad9].map((c) => new THREE.Color(c));
  let smokeTint = 0xe8e8e8;

  /** Lays marks and emits smoke and sparks from each car's state; called every fixed step. */
  function stepCars(cars, dt) {
    for (const car of cars) {
      const b = car.body;
      const fx = Math.sin(b.h);
      const fz = Math.cos(b.h);
      const rx = Math.cos(b.h);
      const rz = -Math.sin(b.h);
      const rear = car.model.rearZ + 0.9;
      const half = car.model.halfTrack;
      const wheels = [[b.x + fx * rear + rx * half, b.z + fz * rear + rz * half], [b.x + fx * rear - rx * half, b.z + fz * rear - rz * half]];
      const marking = (b.slip > 2.4 && b.speed > 8 && !b.offRoad) || (b.braking && b.speed > 22 && b.longAccel < -24);
      const prev = lastWheel.get(car);
      if (marking && prev) {
        wheels.forEach(([x, z], k) => skids.add(prev[k][0], prev[k][1], x, z, 0.17));
      }
      lastWheel.set(car, marking ? wheels : null);
      if (b.drifting && rng() < 0.85) {
        const [x, z] = wheels[rng() < 0.5 ? 0 : 1];
        smoke.emit(x, z, b.vx, b.vz, rng, smokeTint);
      }
      // Wheelspin off the line: a puff from both rear tyres as the car launches.
      if (b.longAccel > 9 && b.speed < 16 && b.speed > 0.3 && rng() < 0.3) {
        const [x, z] = wheels[rng() < 0.5 ? 0 : 1];
        smoke.emit(x - fx * 0.8, z - fz * 0.8, -fx * 6, -fz * 6, rng, smokeTint);
      }
      if (b.offRoad && b.speed > 10 && rng() < 0.5) smoke.emit(wheels[0][0], wheels[0][1], b.vx, b.vz, rng, 0xb8a27a);
      if (b.scrape > 0.3 && b.speed > 6) {
        const side = b.wallSide ?? 1;
        const sx = b.x + track(car).sideX * side * 1.0;
        const sz = b.z + track(car).sideZ * side * 1.0;
        for (let n = 0; n < 4; n += 1) {
          sparks.emit(sx + fx * (rng() - 0.5) * 3, 0.5 + rng() * 0.5, sz + fz * (rng() - 0.5) * 3, b.vx * 0.6 + (rng() - 0.5) * 6, 2 + rng() * 4, b.vz * 0.6 + (rng() - 0.5) * 6, sparkColor, 0.4 + rng() * 0.3);
        }
      }
    }
    smoke.update(dt);
    sparks.update(dt, 14, 1.5);
    confetti.update(dt, 2.2, 1.2);
  }

  // The barrier's side direction at the car, filled in by setTrack.
  let trackRef = null;
  function track(car) {
    const i = car.body.trackIndex;
    return { sideX: trackRef.sideX(i), sideZ: trackRef.sideZ(i) };
  }

  function burstConfetti(x, z) {
    for (let n = 0; n < 260; n += 1) {
      const c = confettiColors[Math.floor(rng() * confettiColors.length)];
      confetti.emit(x + (rng() - 0.5) * 18, 8 + rng() * 3, z + (rng() - 0.5) * 18, (rng() - 0.5) * 9, rng() * 6, (rng() - 0.5) * 9, c, 3 + rng() * 3);
    }
  }

  return {
    stepCars,
    burstConfetti,
    updateStreaks: streaks.update,
    setTrack(t, tint) {
      trackRef = t;
      smokeTint = tint;
    },
  };
}
