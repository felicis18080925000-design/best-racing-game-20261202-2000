// The circuit as data: a closed centre-line spline sampled every ~2 m, with each sample's
// position, direction, side normal, signed curvature and distance from the start line, and the
// queries the cars need (where am I along the lap, how far off the centre line, what is ahead).
import * as THREE from 'three';

const SAMPLE_SPACING = 2;
const SEARCH_WINDOW = 24;

export function buildTrack(def) {
  const points = def.points.map(([x, z]) => new THREE.Vector3(x * def.scale, 0, z * def.scale));
  const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal');
  const length = curve.getLength();
  const count = Math.round(length / SAMPLE_SPACING);
  const spaced = curve.getSpacedPoints(count);
  const ds = length / count;

  const x = new Float32Array(count);
  const z = new Float32Array(count);
  const tx = new Float32Array(count);
  const tz = new Float32Array(count);
  const curv = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    x[i] = spaced[i].x;
    z[i] = spaced[i].z;
  }
  for (let i = 0; i < count; i += 1) {
    const a = (i - 1 + count) % count;
    const b = (i + 1) % count;
    const dx = x[b] - x[a];
    const dz = z[b] - z[a];
    const len = Math.hypot(dx, dz) || 1;
    tx[i] = dx / len;
    tz[i] = dz / len;
  }
  // Signed curvature: the change of heading per metre, smoothed over a few samples.
  const raw = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const b = (i + 1) % count;
    const cross = tx[i] * tz[b] - tz[i] * tx[b];
    const dot = tx[i] * tx[b] + tz[i] * tz[b];
    raw[i] = Math.atan2(cross, dot) / ds;
  }
  for (let i = 0; i < count; i += 1) {
    let sum = 0;
    for (let k = -3; k <= 3; k += 1) sum += raw[(i + k + count) % count];
    curv[i] = sum / 7;
  }

  /** Side normal of sample i: the driver's left (forward is (sin h, cos h), so +h turns left). */
  const sideX = (i) => tz[i];
  const sideZ = (i) => -tx[i];

  function wrap(i) {
    return ((i % count) + count) % count;
  }

  function closestIn(px, pz, from, to) {
    let best = from;
    let bestD = Infinity;
    for (let k = from; k <= to; k += 1) {
      const i = wrap(k);
      const d = (px - x[i]) ** 2 + (pz - z[i]) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /**
   * Where a point is on the circuit: nearest sample i, distance s along the lap from the start
   * line, and lateral offset from the centre line (positive to the side normal). hint is the
   * previous answer's i, which keeps the search local and cheap; -1 searches the whole lap.
   */
  function locate(px, pz, hint = -1) {
    const i = hint < 0 ? closestIn(px, pz, 0, count - 1) : closestIn(px, pz, hint - SEARCH_WINDOW, hint + SEARCH_WINDOW);
    const dx = px - x[i];
    const dz = pz - z[i];
    const along = dx * tx[i] + dz * tz[i];
    let s = i * ds + along;
    if (s < 0) s += length;
    if (s >= length) s -= length;
    return { i, s, lateral: dx * sideX(i) + dz * sideZ(i) };
  }

  /** A point `ahead` metres along the lap from sample i, shifted `lateral` metres sideways. */
  function pointAhead(i, ahead, lateral = 0) {
    const j = wrap(i + Math.round(ahead / ds));
    return { x: x[j] + sideX(j) * lateral, z: z[j] + sideZ(j) * lateral, i: j };
  }

  /** Position and heading at distance s along the lap, shifted sideways: used for the grid. */
  function poseAt(s, lateral = 0) {
    const i = wrap(Math.round(s / ds));
    return { x: x[i] + sideX(i) * lateral, z: z[i] + sideZ(i) * lateral, heading: Math.atan2(tx[i], tz[i]), i };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < count; i += 1) {
    minX = Math.min(minX, x[i]);
    maxX = Math.max(maxX, x[i]);
    minZ = Math.min(minZ, z[i]);
    maxZ = Math.max(maxZ, z[i]);
  }

  return {
    def, count, length, ds, x, z, tx, tz, curv,
    sideX, sideZ, wrap, locate, pointAhead, poseAt,
    bounds: { minX, maxX, minZ, maxZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 },
  };
}
