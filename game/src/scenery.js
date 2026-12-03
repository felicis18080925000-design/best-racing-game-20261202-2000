// Everything around the circuit: the sky dome and sun, lights and fog, the ground, the sea,
// trees, grandstands on the main straight, city blocks and street lamps for the night race, and
// distant hills. Placement keeps clear of the track using its own locate().
import * as THREE from 'three';
import { WALL_OFFSET } from './config.js';
import { crowdTexture, groundTexture, softSprite, windowsTexture } from './textures.js';

function skyDome(theme) {
  const uniforms = {
    top: { value: new THREE.Color(theme.skyTop) },
    horizon: { value: new THREE.Color(theme.skyHorizon) },
    sunColor: { value: new THREE.Color(theme.sunColor) },
    sunDir: { value: new THREE.Vector3(...theme.sunDir).normalize() },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunColor; uniform vec3 sunDir; varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(horizon, top, pow(h, 0.55));
        float sun = max(dot(normalize(vDir), sunDir), 0.0);
        col += sunColor * (pow(sun, 900.0) * 3.0 + pow(sun, 12.0) * 0.35);
        if (vDir.y < 0.0) col = horizon;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), material);
  mesh.renderOrder = -1;
  return mesh;
}

/** True when (x, z) is far enough from the circuit to put something there. */
function clearOfTrack(track, x, z, margin) {
  const at = track.locate(x, z, -1);
  const dx = x - track.x[at.i];
  const dz = z - track.z[at.i];
  return Math.hypot(dx, dz) > WALL_OFFSET + margin;
}

function addTrees(group, track, theme, rng) {
  if (theme.treeCount === 0) return;
  const b = track.bounds;
  const spread = 160;
  const positions = [];
  let tries = 0;
  while (positions.length < theme.treeCount && tries < theme.treeCount * 6) {
    tries += 1;
    const x = rng.range(b.minX - spread, b.maxX + spread);
    const z = rng.range(b.minZ - spread, b.maxZ + spread);
    if (clearOfTrack(track, x, z, 5 + rng() * 10)) positions.push([x, z, 0.75 + rng() * 0.6, rng() * Math.PI]);
  }
  const dummy = new THREE.Object3D();
  const parts = theme.trees === 'pine'
    ? [
      { geo: new THREE.CylinderGeometry(0.35, 0.5, 4, 6).translate(0, 2, 0), color: 0x5a3d26 },
      { geo: new THREE.ConeGeometry(3.4, 7, 8).translate(0, 6.5, 0), color: 0x2b6a33 },
      { geo: new THREE.ConeGeometry(2.6, 5.5, 8).translate(0, 9.5, 0), color: 0x347a3a },
    ]
    : [
      { geo: new THREE.CylinderGeometry(0.28, 0.45, 9, 6).translate(0, 4.5, 0).applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0.12, 0, 0, 0)), color: 0x8a6a48 },
      { geo: new THREE.ConeGeometry(4.2, 1.6, 7).translate(0, 9.2, 0), color: 0x3f8f3a },
      { geo: new THREE.IcosahedronGeometry(1.0, 0).translate(0, 8.8, 0), color: 0x6b4a2a },
    ];
  for (const part of parts) {
    const mesh = new THREE.InstancedMesh(part.geo, new THREE.MeshStandardMaterial({ color: part.color, roughness: 0.9, flatShading: true }), positions.length);
    positions.forEach(([x, z, s, r], k) => {
      dummy.position.set(x, 0, z);
      dummy.scale.setScalar(s);
      dummy.rotation.set(0, r, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

/** Two covered grandstands along the outside of the main straight, full of fans. */
function addGrandstands(group, track, theme) {
  const crowd = new THREE.MeshStandardMaterial({ map: crowdTexture(), roughness: 0.9 });
  const frame = new THREE.MeshStandardMaterial({ color: theme.trees === 'city' ? 0x2a2e3a : 0xdfe3ea, roughness: 0.6 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xd8302a, roughness: 0.5, side: THREE.DoubleSide });
  for (const [s0, side] of [[-70, 1], [30, 1], [-20, -1]]) {
    const pose = track.poseAt((s0 + track.length) % track.length, side * (WALL_OFFSET + 9));
    const stand = new THREE.Group();
    stand.position.set(pose.x, 0, pose.z);
    // Local +z (rows climbing back) points away from the track: the driver's left is heading + 90°.
    stand.rotation.y = pose.heading + (side > 0 ? Math.PI / 2 : -Math.PI / 2);
    const length = 46;
    for (let row = 0; row < 6; row += 1) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(length, 1.1, 1.6), row % 2 ? frame : crowd);
      step.position.set(0, 0.55 + row * 1.1, row * 1.6);
      step.castShadow = true;
      step.receiveShadow = true;
      stand.add(step);
      const fans = new THREE.Mesh(new THREE.PlaneGeometry(length, 1.1), crowd);
      fans.position.set(0, 1.4 + row * 1.1, row * 1.6 - 0.81);
      fans.rotation.y = Math.PI;
      stand.add(fans);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(length, 9, 0.5), frame);
    back.position.set(0, 4.5, 9.8);
    stand.add(back);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(length + 2, 0.4, 12), roofMat);
    roof.position.set(0, 10.5, 4.2);
    roof.rotation.x = -0.12;
    roof.castShadow = true;
    stand.add(roof);
    for (const x of [-length / 2, 0, length / 2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 10.5, 0.5), frame);
      post.position.set(x, 5.25, -0.6);
      stand.add(post);
    }
    group.add(stand);
  }
}

function addCity(group, track, rng) {
  const b = track.bounds;
  const lit = new THREE.MeshStandardMaterial({ map: windowsTexture(true), emissive: 0xffffff, emissiveMap: windowsTexture(true), emissiveIntensity: 0.9, roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x181b24, roughness: 0.9 });
  const spread = 170;
  let placed = 0;
  for (let tries = 0; tries < 900 && placed < 150; tries += 1) {
    const x = rng.range(b.minX - spread, b.maxX + spread);
    const z = rng.range(b.minZ - spread, b.maxZ + spread);
    const w = rng.range(14, 30);
    const d = rng.range(14, 30);
    if (!clearOfTrack(track, x, z, Math.max(w, d) * 0.75 + 6)) continue;
    const h = rng.range(12, 70);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [lit, lit, roofMat, roofMat, lit, lit]);
    tower.material[0].map.repeat.set(1, 1);
    tower.position.set(x, h / 2, z);
    tower.castShadow = true;
    group.add(tower);
    placed += 1;
  }
}

/** Street lamps along the night circuit: emissive heads with a soft glow sprite. */
function addLamps(group, track) {
  const pole = new THREE.MeshStandardMaterial({ color: 0x3a3f4c, roughness: 0.6, metalness: 0.5 });
  const head = new THREE.MeshBasicMaterial({ color: 0xfff1c8 });
  const glow = new THREE.SpriteMaterial({ map: softSprite('rgba(255,220,150,0.9)', 'rgba(255,200,120,0)'), blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const poolMat = new THREE.MeshBasicMaterial({ map: softSprite('rgba(255,214,140,0.75)', 'rgba(255,214,140,0)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const gap = 36;
  for (let s = 0, k = 0; s < track.length; s += gap, k += 1) {
    const side = k % 2 ? 1 : -1;
    const pose = track.poseAt(s, side * (WALL_OFFSET + 1.5));
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 9, 6), pole);
    post.position.set(pose.x, 4.5, pose.z);
    group.add(post);
    const inward = track.poseAt(s, side * (WALL_OFFSET - 2.5));
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.25, 0.6), head);
    lamp.position.set(inward.x, 9, inward.z);
    group.add(lamp);
    const sprite = new THREE.Sprite(glow);
    sprite.position.set(inward.x, 9, inward.z);
    sprite.scale.setScalar(7);
    group.add(sprite);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), poolMat);
    const mid = track.poseAt(s, side * (WALL_OFFSET - 7));
    pool.position.set(mid.x, 0.13, mid.z);
    pool.rotation.x = -Math.PI / 2;
    group.add(pool);
  }
}

function addHills(group, theme, rng, center) {
  const color = theme.trees === 'pine' ? 0x5c7f8f : theme.trees === 'city' ? 0x0c1022 : 0x8a6a9a;
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true, fog: false });
  for (let k = 0; k < 26; k += 1) {
    const angle = (k / 26) * Math.PI * 2 + rng() * 0.2;
    if (theme.water !== null && theme.trees !== 'city' && Math.cos(angle) > 0.2) continue;
    const r = 900 + rng() * 250;
    const h = rng.range(60, 220);
    const hill = new THREE.Mesh(new THREE.ConeGeometry(rng.range(160, 320), h, 6), mat);
    hill.position.set(center.x + Math.cos(angle) * r, h / 2 - 10, center.z + Math.sin(angle) * r);
    group.add(hill);
  }
}

export function buildScenery(track, theme, rng) {
  const group = new THREE.Group();
  group.add(skyDome(theme));

  const hemi = new THREE.HemisphereLight(theme.hemiSky, theme.hemiGround, theme.hemiIntensity);
  group.add(hemi);
  const sun = new THREE.DirectionalLight(theme.sunColor, theme.sunIntensity);
  const dir = new THREE.Vector3(...theme.sunDir).normalize();
  sun.userData.dir = dir;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const cam = sun.shadow.camera;
  cam.left = -60;
  cam.right = 60;
  cam.top = 60;
  cam.bottom = -60;
  cam.near = 1;
  cam.far = 400;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  group.add(sun);
  group.add(sun.target);

  const center = { x: track.bounds.cx, z: track.bounds.cz };
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTexture(theme.ground, theme.groundSpecks), roughness: 1 });
  groundMat.map.repeat.set(160, 160);
  const groundSize = theme.water !== null && theme.trees !== 'city' ? 1400 : 3000;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(groundSize, groundSize), groundMat);
  ground.rotation.x = -Math.PI / 2;
  // Well below the road layers, so coarse depth buffers never let the grass win.
  ground.position.set(center.x, -0.25, center.z);
  ground.receiveShadow = true;
  if (theme.water !== null && theme.trees !== 'city') ground.position.x -= 250;
  group.add(ground);

  if (theme.water !== null) {
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(6000, 6000),
      new THREE.MeshStandardMaterial({ color: theme.water, roughness: 0.15, metalness: 0.4 }),
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(center.x, -0.7, center.z);
    group.add(sea);
  }

  addTrees(group, track, theme, rng);
  addGrandstands(group, track, theme);
  if (theme.trees === 'city') {
    addCity(group, track, rng);
    addLamps(group, track);
  }
  addHills(group, theme, rng, center);

  return { group, sun, hemi };
}
