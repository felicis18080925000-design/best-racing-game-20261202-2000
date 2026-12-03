// The three car bodies, each extruded from its own side profile so they read apart by silhouette:
// Comet GT (low wedge coupe), Brute V8 (tall muscle car with a big wing) and Viper F (open-wheel
// racer with wings and a helmeted driver). Wheels spin and steer, brake lights glow, nitro flames.
import * as THREE from 'three';
import { numberTexture, shadowBlobTexture, softSprite } from './textures.js';

const PROFILES = {
  comet: {
    width: 1.95, length: 4.5, wheelR: 0.36, track: 0.86, axle: 1.45,
    body: [[-2.25, 0.3], [2.25, 0.26], [2.32, 0.46], [1.0, 0.7], [-1.7, 0.84], [-2.3, 0.8]],
    cabin: [[0.95, 0.66], [0.1, 1.16], [-0.85, 1.18], [-1.85, 0.82]], cabinWidth: 1.5,
    wing: { x: -2.05, y: 1.02, span: 1.8, chord: 0.42, posts: 0.2 },
  },
  brute: {
    width: 2.05, length: 4.9, wheelR: 0.42, track: 0.9, axle: 1.6,
    body: [[-2.45, 0.38], [2.45, 0.38], [2.5, 0.98], [1.0, 1.08], [-2.4, 1.12], [-2.5, 0.98]],
    cabin: [[0.95, 1.05], [0.35, 1.68], [-1.25, 1.7], [-1.75, 1.1]], cabinWidth: 1.7,
    wing: { x: -2.25, y: 1.75, span: 2.1, chord: 0.6, posts: 0.6 },
  },
  viper: {
    width: 0.95, length: 4.8, wheelR: 0.42, track: 0.98, axle: 1.65,
    body: [[-2.3, 0.28], [2.55, 0.22], [2.55, 0.38], [0.7, 0.68], [-0.4, 0.95], [-1.5, 1.0], [-2.3, 0.7]],
    cabin: null, cabinWidth: 0,
    wing: { x: -2.15, y: 1.25, span: 1.9, chord: 0.55, posts: 0.5 },
    frontWing: { x: 2.35, span: 2.1 },
  },
};

function extrudeProfile(points, width, material) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], k) => (k === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width - 0.16, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
  geo.translate(0, 0, -(width - 0.16) / 2);
  geo.rotateY(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  return mesh;
}

function addWing(group, wing, material) {
  const plane = new THREE.Mesh(new THREE.BoxGeometry(wing.span, 0.08, wing.chord), material);
  plane.position.set(0, wing.y, wing.x);
  plane.rotation.x = 0.12;
  plane.castShadow = true;
  group.add(plane);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, wing.posts, 0.3), material);
    post.position.set(side * wing.span * 0.3, wing.y - wing.posts / 2, wing.x);
    group.add(post);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, wing.chord + 0.1), material);
    plate.position.set(side * wing.span / 2, wing.y + 0.05, wing.x);
    group.add(plate);
  }
}

let blobTexture = null;
let flameTexture = null;

/** A car model: { root, wheels, steerPivots, brakeMat, flames }. root faces +z. */
export function createCarModel(type, color, number) {
  const p = PROFILES[type];
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.55, metalness: 0.3 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0d1420, roughness: 0.05, metalness: 0.6, clearcoat: 1 });

  const shell = extrudeProfile(p.body, p.width, paint);
  body.add(shell);
  if (p.cabin) body.add(extrudeProfile(p.cabin, p.cabinWidth, glass));

  // A white racing stripe and the race number on the roof or nose.
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, p.length * 0.92), stripeMat);
  const topY = Math.max(...p.body.map(([, y]) => y));
  stripe.position.set(0, (p.cabin ? 0.86 : topY) + 0.07, 0.05);
  if (type !== 'viper') {
    stripe.scale.z = 0.45;
    stripe.position.set(0, (type === 'brute' ? 1.1 : 0.62) + 0.08, 1.6);
    stripe.rotation.x = type === 'comet' ? -0.17 : 0.02;
  }
  body.add(stripe);
  const numMat = new THREE.MeshBasicMaterial({ map: numberTexture(number, '#' + new THREE.Color(color).getHexString()), transparent: true });
  const num = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), numMat);
  num.rotation.x = -Math.PI / 2;
  if (type === 'viper') num.position.set(0, 0.74, 1.2);
  else num.position.set(0, (type === 'brute' ? 1.73 : 1.22) + 0.06, -0.4);
  body.add(num);

  if (p.wing) addWing(body, p.wing, type === 'viper' ? paint : dark);
  if (p.frontWing) {
    const fw = new THREE.Mesh(new THREE.BoxGeometry(p.frontWing.span, 0.07, 0.55), dark);
    fw.position.set(0, 0.22, p.frontWing.x);
    body.add(fw);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.3 }));
    helmet.position.set(0, 1.08, -0.3);
    body.add(helmet);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.2), glass);
    visor.position.set(0, 1.1, -0.12);
    body.add(visor);
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 1.6), paint);
      pod.position.set(side * 0.68, 0.48, -0.5);
      pod.castShadow = true;
      body.add(pod);
    }
  } else {
    // Bumper skirt for the closed cars.
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(p.width + 0.02, 0.16, p.length - 0.2), dark);
    skirt.position.set(0, 0.33, 0);
    body.add(skirt);
  }

  // Lights.
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff6dd });
  const brakeMat = new THREE.MeshBasicMaterial({ color: 0x8a0d0d });
  const front = p.body[1][0];
  const rear = p.body[0][0];
  const lightY = type === 'brute' ? 0.78 : 0.48;
  for (const side of [-1, 1]) {
    if (type !== 'viper') {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.08), headMat);
      head.position.set(side * (p.width / 2 - 0.35), lightY, front + 0.05);
      body.add(head);
    }
    const tail = new THREE.Mesh(new THREE.BoxGeometry(type === 'viper' ? 0.18 : 0.62, 0.13, 0.08), brakeMat);
    tail.position.set(type === 'viper' ? 0 : side * (p.width / 2 - 0.4), type === 'viper' ? 0.5 : lightY + 0.12, rear - 0.07);
    body.add(tail);
  }
  if (type !== 'viper') {
    // Black rear diffuser with twin exhausts.
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(p.width * 0.8, 0.2, 0.1), dark);
    diffuser.position.set(0, 0.32, rear - 0.07);
    body.add(diffuser);
    for (const side of [-0.35, 0.35]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 10).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 1, roughness: 0.3 }));
      pipe.position.set(side, 0.3, rear - 0.1);
      body.add(pipe);
    }
  }

  // Wheels: the front pair sit in steering pivots.
  const tyre = new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.85 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xc9ccd4, roughness: 0.3, metalness: 0.9 });
  const wheels = [];
  const steerPivots = [];
  const halfTrack = (p.width / 2) * (type === 'viper' ? 1 : 0.92) + (type === 'viper' ? p.track * 0.62 : 0);
  for (const [z, front] of [[p.axle, true], [-p.axle, false]]) {
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * halfTrack, p.wheelR, z);
      const wheel = new THREE.Group();
      const width = type === 'viper' ? (front ? 0.36 : 0.5) : 0.3;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(p.wheelR, p.wheelR, width, 18).rotateZ(Math.PI / 2), tyre);
      t.castShadow = true;
      const r = new THREE.Mesh(new THREE.CylinderGeometry(p.wheelR * 0.62, p.wheelR * 0.62, width + 0.02, 6).rotateZ(Math.PI / 2), rim);
      wheel.add(t, r);
      pivot.add(wheel);
      root.add(pivot);
      wheels.push(wheel);
      if (front) steerPivots.push(pivot);
    }
  }

  // Nitro flames out of the back, hidden until boosting.
  if (!flameTexture) flameTexture = softSprite('rgba(140,210,255,1)', 'rgba(40,90,255,0)');
  const flames = [];
  for (const side of type === 'viper' ? [0] : [-0.45, 0.45]) {
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTexture, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    flame.position.set(side, 0.45, rear - 0.5);
    flame.scale.set(0.9, 0.9, 1);
    flame.visible = false;
    root.add(flame);
    flames.push(flame);
  }

  if (!blobTexture) blobTexture = shadowBlobTexture();
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(p.width + 1.0, p.length + 1.2), new THREE.MeshBasicMaterial({ map: blobTexture, transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.13;
  root.add(blob);

  return { root, body, wheels, steerPivots, brakeMat, flames, wheelRadius: p.wheelR, rearZ: rear, halfTrack };
}

/** Moves a model to its car's physics state: position, heading, body roll, wheel spin and steer. */
export function poseCarModel(model, car, dt) {
  model.root.position.set(car.x, 0, car.z);
  model.root.rotation.y = car.h;
  model.body.rotation.z = THREE.MathUtils.clamp(-car.lateralAccel * 0.006, -0.08, 0.08);
  model.body.rotation.x = THREE.MathUtils.clamp(-car.longAccel * 0.0025, -0.05, 0.05);
  const spin = (car.speed / model.wheelRadius) * dt;
  for (const wheel of model.wheels) wheel.rotation.x += spin;
  for (const pivot of model.steerPivots) pivot.rotation.y = car.steer * 0.45;
  model.brakeMat.color.setHex(car.braking ? 0xff2a2a : 0x8a0d0d);
  for (const flame of model.flames) {
    flame.visible = car.boosting;
    if (car.boosting) {
      const f = 0.9 + Math.random() * 0.7;
      flame.scale.set(f, f * 1.2, 1);
    }
  }
}
