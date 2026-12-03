// Turns the circuit data into meshes: the asphalt ribbon, the verges, red-and-white kerbs on
// the corners, the sponsor-board barriers, the chequered start/finish line, the painted grid and
// the gantry over the line with its five start lights.
import * as THREE from 'three';
import { TRACK_WIDTH, WALL_OFFSET } from './config.js';
import { asphaltTexture, bannerTexture, barrierTexture, checkerTexture, groundTexture, kerbTexture } from './textures.js';

const KERB_WIDTH = 1.6;
const KERB_CURVATURE = 0.0075;
const WALL_HEIGHT = 1.15;

/**
 * A strip along the lap between two lateral offsets (positive = driver's left), lifted to y.
 * u runs 0..1 across, v is distance along divided by vLength. keep(i) can drop segments.
 */
function ribbon(track, from, to, y, vLength, keep = () => true) {
  const pos = [];
  const uv = [];
  const index = [];
  const n = track.count;
  let dist = 0;
  for (let i = 0; i <= n; i += 1) {
    const k = i % n;
    if (i > 0) dist += track.ds;
    const sx = track.sideX(k);
    const sz = track.sideZ(k);
    pos.push(track.x[k] + sx * from, y, track.z[k] + sz * from, track.x[k] + sx * to, y, track.z[k] + sz * to);
    uv.push(0, dist / vLength, 1, dist / vLength);
    if (i < n && keep(k)) {
      const a = i * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** A vertical strip at one lateral offset: the barrier. */
function wall(track, offset, height, vLength) {
  const pos = [];
  const uv = [];
  const index = [];
  const n = track.count;
  let dist = 0;
  for (let i = 0; i <= n; i += 1) {
    const k = i % n;
    if (i > 0) dist += track.ds;
    const px = track.x[k] + track.sideX(k) * offset;
    const pz = track.z[k] + track.sideZ(k) * offset;
    pos.push(px, 0, pz, px, height, pz);
    // The right-hand wall is seen from the other side: run its boards the other way to read.
    const u = (offset < 0 ? -dist : dist) / vLength;
    uv.push(u, 0, u, 1);
    if (i < n) {
      const a = i * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function onCorner(track) {
  return (i) => {
    for (let k = -6; k <= 6; k += 1) if (Math.abs(track.curv[track.wrap(i + k)]) > KERB_CURVATURE) return true;
    return false;
  };
}

/** A flat quad lying on the road at sample i, `along` long and `across` wide. */
function roadDecal(track, i, along, across, material, y = 0.1, lateral = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(across, along), material);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.y = Math.atan2(track.tx[i], track.tz[i]);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(track.x[i] + track.sideX(i) * lateral, y, track.z[i] + track.sideZ(i) * lateral);
  mesh.receiveShadow = true;
  return mesh;
}

function buildGantry(track, theme) {
  const group = new THREE.Group();
  const i = 0;
  group.position.set(track.x[i], 0, track.z[i]);
  // Local +z faces the cars coming up to the line.
  group.rotation.y = Math.atan2(-track.tx[i], -track.tz[i]);
  const span = TRACK_WIDTH + 6;
  const steel = new THREE.MeshStandardMaterial({ color: 0x2b2f3a, roughness: 0.5, metalness: 0.6 });
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 9, 1.1), steel);
    pillar.position.set((side * span) / 2, 4.5, 0);
    pillar.castShadow = true;
    group.add(pillar);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(span + 1.2, 2.6, 1.0), steel);
  beam.position.set(0, 8.2, 0);
  beam.castShadow = true;
  group.add(beam);
  const bannerMat = new THREE.MeshBasicMaterial({ map: bannerTexture('FINISH', `SUNLINE CUP  ·  ${track.def.name.toUpperCase()}`), toneMapped: false });
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(span, 2.4), bannerMat);
  banner.position.set(0, 8.2, 0.52);
  group.add(banner);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(span, 2.4), bannerMat);
  back.position.set(0, 8.2, -0.52);
  back.rotation.y = Math.PI;
  group.add(back);
  // Five start lights hanging under the beam.
  const lights = [];
  const housing = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 });
  for (let k = 0; k < 5; k += 1) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.5), housing);
    const x = (k - 2) * 1.5;
    box.position.set(x, 6.3, 0.1);
    group.add(box);
    const mat = new THREE.MeshBasicMaterial({ color: 0x220707, toneMapped: false });
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), mat);
    lamp.position.set(x, 6.3, 0.36);
    group.add(lamp);
    lights.push(mat);
  }
  void theme;
  return { group, lights };
}

export function buildTrackMeshes(track, theme) {
  const group = new THREE.Group();
  const half = TRACK_WIDTH / 2;

  const asphalt = new THREE.MeshStandardMaterial({ map: asphaltTexture(theme.asphalt), roughness: 0.92, metalness: 0 });
  const road = new THREE.Mesh(ribbon(track, -half, half, 0.06, TRACK_WIDTH), asphalt);
  road.receiveShadow = true;
  group.add(road);

  const vergeTex = groundTexture(theme.verge, theme.vergeSpecks);
  const vergeMat = new THREE.MeshStandardMaterial({ map: vergeTex, roughness: 1 });
  for (const [a, b] of [[half, WALL_OFFSET + 1], [-WALL_OFFSET - 1, -half]]) {
    const verge = new THREE.Mesh(ribbon(track, a, b, 0.02, 12), vergeMat);
    verge.receiveShadow = true;
    group.add(verge);
  }

  const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTexture(), roughness: 0.7 });
  const keep = onCorner(track);
  for (const [a, b] of [[half - 0.2, half + KERB_WIDTH], [-half - KERB_WIDTH, -half + 0.2]]) {
    const kerb = new THREE.Mesh(ribbon(track, a, b, 0.09, 4, keep), kerbMat);
    kerb.receiveShadow = true;
    group.add(kerb);
  }

  const wallMat = new THREE.MeshStandardMaterial({ map: barrierTexture(theme.barrier, theme.words), roughness: 0.6, side: THREE.DoubleSide });
  for (const offset of [WALL_OFFSET, -WALL_OFFSET]) {
    const barrier = new THREE.Mesh(wall(track, offset, WALL_HEIGHT, 24), wallMat);
    barrier.castShadow = true;
    barrier.receiveShadow = true;
    group.add(barrier);
  }

  // Start/finish line and the grid boxes behind it.
  const checker = new THREE.MeshStandardMaterial({ map: checkerTexture(), roughness: 0.8 });
  group.add(roadDecal(track, 0, 3, TRACK_WIDTH, checker, 0.1));
  const paint = new THREE.MeshBasicMaterial({ color: 0xf2f2f2 });
  for (let slot = 0; slot < 6; slot += 1) {
    const pose = gridPose(track, slot);
    group.add(roadDecal(track, pose.i, 0.35, 3.2, paint, 0.1, pose.lateral));
  }

  const gantry = buildGantry(track, theme);
  group.add(gantry.group);

  return { group, startLights: gantry.lights };
}

/** Where grid slot k (0 = pole) sits: staggered pairs behind the line. */
export function gridPose(track, slot) {
  const s = track.length - 9 - slot * 7.5;
  const lateral = slot % 2 === 0 ? 3.6 : -3.6;
  return { ...track.poseAt(s, lateral), lateral, s };
}
