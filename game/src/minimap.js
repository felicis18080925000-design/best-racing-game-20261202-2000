// The circuit map in the HUD corner: the track's own shape, the chequered line, and every car as
// a coloured dot, the player's larger with a halo.
import { cssColor } from './format.js';

export function createMinimap(canvas) {
  const ctx = canvas.getContext('2d');
  let path = null;
  let fit = null;
  let track = null;

  function project(x, z) {
    return [fit.ox + (x - fit.cx) * fit.k, fit.oy + (z - fit.cz) * fit.k];
  }

  function setTrack(t) {
    track = t;
    const pad = 16;
    const w = canvas.width;
    const h = canvas.height;
    const spanX = t.bounds.maxX - t.bounds.minX;
    const spanZ = t.bounds.maxZ - t.bounds.minZ;
    const k = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
    // Screen x = world x and screen y = world z is the view from above, not a mirror image.
    fit = { k, cx: t.bounds.cx, cz: t.bounds.cz, ox: w / 2, oy: h / 2 };
    path = new Path2D();
    for (let i = 0; i <= t.count; i += 1) {
      const j = i % t.count;
      const [px, py] = project(t.x[j], t.z[j]);
      if (i === 0) path.moveTo(px, py);
      else path.lineTo(px, py);
    }
  }

  function point(x, z) {
    return project(x, z);
  }

  function draw(cars, playerCar) {
    if (!track) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 14;
    ctx.stroke(path);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 7;
    ctx.stroke(path);
    ctx.strokeStyle = 'rgba(70,74,86,1)';
    ctx.lineWidth = 4;
    ctx.stroke(path);
    // Start/finish: a chequered tick across the line.
    const [sx, sy] = point(track.x[0], track.z[0]);
    const ang = Math.atan2(track.tz[0], track.tx[0]);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ang);
    for (let r = 0; r < 2; r += 1) {
      for (let c = -2; c < 2; c += 1) {
        ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff';
        ctx.fillRect(r * 3 - 3, c * 3, 3, 3);
      }
    }
    ctx.restore();
    for (const car of cars) {
      if (car === playerCar) continue;
      const [x, y] = point(car.body.x, car.body.z);
      ctx.fillStyle = cssColor(car.color);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    const [px, py] = point(playerCar.body.x, playerCar.body.z);
    ctx.fillStyle = 'rgba(255,90,31,0.35)';
    ctx.beginPath();
    ctx.arc(px, py, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = cssColor(playerCar.color);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  return { setTrack, draw };
}
