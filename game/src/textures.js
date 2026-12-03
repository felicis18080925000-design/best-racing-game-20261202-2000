// Every texture is painted at load time on a canvas: asphalt, kerbs, the chequered line, grass,
// sand, crowd, lit windows, barrier boards, the finish banner and soft particle sprites. The game
// ships no image files.
import * as THREE from 'three';
import { createRandom } from './random.js';

function canvasOf(w, h, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d'), w, h);
  return canvas;
}

function toTexture(canvas, repeat = true, srgb = true) {
  const tex = new THREE.CanvasTexture(canvas);
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function speckle(ctx, w, h, count, colors, size, rng) {
  for (let i = 0; i < count; i += 1) {
    ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
    ctx.fillRect(rng() * w, rng() * h, size * (0.5 + rng()), size * (0.5 + rng()));
  }
}

export function asphaltTexture(tone) {
  const rng = createRandom(11);
  return toTexture(canvasOf(256, 256, (ctx, w, h) => {
    ctx.fillStyle = tone;
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 5000, ['rgba(255,255,255,0.05)', 'rgba(0,0,0,0.12)', 'rgba(255,255,255,0.03)'], 2, rng);
    // Racing line rubber in the middle third.
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0.25, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.16)');
    g.addColorStop(0.75, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Solid white edge lines and a dashed centre line.
    ctx.fillStyle = 'rgba(245,245,240,0.95)';
    ctx.fillRect(6, 0, 7, h);
    ctx.fillRect(w - 13, 0, 7, h);
    ctx.fillStyle = 'rgba(245,245,240,0.55)';
    ctx.fillRect(w / 2 - 2, 0, 4, h * 0.45);
  }));
}

export function kerbTexture() {
  return toTexture(canvasOf(64, 128, (ctx, w, h) => {
    ctx.fillStyle = '#d8261f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f4f4f0';
    ctx.fillRect(0, 0, w, h / 2);
  }));
}

export function checkerTexture() {
  const tex = toTexture(canvasOf(128, 32, (ctx, w, h) => {
    const n = 16;
    const cell = w / n;
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < n; c += 1) {
        ctx.fillStyle = (r + c) % 2 ? '#111' : '#f5f5f5';
        ctx.fillRect(c * cell, r * cell, cell, cell);
      }
    }
  }), false);
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

export function groundTexture(base, specks) {
  const rng = createRandom(5);
  return toTexture(canvasOf(256, 256, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 4000, specks, 3, rng);
    // Mowing stripes.
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let i = 0; i < 4; i += 1) ctx.fillRect(0, i * 64, w, 32);
  }));
}

export function crowdTexture() {
  const rng = createRandom(21);
  return toTexture(canvasOf(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#3a3f4a';
    ctx.fillRect(0, 0, w, h);
    const colors = ['#ff4d4d', '#ffd23f', '#4dabff', '#ffffff', '#ff8c3a', '#6ee06e', '#d27bff', '#222'];
    for (let y = 4; y < h; y += 10) {
      for (let x = 2; x < w; x += 7) {
        ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
        ctx.fillRect(x + rng() * 2, y + rng() * 2, 4, 5);
        ctx.fillStyle = '#e8c3a0';
        ctx.fillRect(x + 1 + rng(), y - 3, 3, 3);
      }
    }
  }));
}

export function windowsTexture(lit) {
  const rng = createRandom(33);
  return toTexture(canvasOf(128, 256, (ctx, w, h) => {
    ctx.fillStyle = lit ? '#141822' : '#7d8794';
    ctx.fillRect(0, 0, w, h);
    for (let y = 8; y < h - 8; y += 16) {
      for (let x = 8; x < w - 8; x += 14) {
        const on = rng() < 0.55;
        ctx.fillStyle = lit ? (on ? (rng() < 0.5 ? '#ffd88a' : '#9fd7ff') : '#1d2330') : (on ? '#b8d4ea' : '#5b6672');
        ctx.fillRect(x, y, 9, 10);
      }
    }
  }));
}

/** Barrier boards: colour blocks with the circuit's own made-up sponsor words. */
export function barrierTexture(colors, words) {
  return toTexture(canvasOf(512, 64, (ctx, w, h) => {
    const n = words.length;
    for (let i = 0; i < n; i += 1) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect((i * w) / n, 0, w / n, h);
      ctx.fillStyle = i % 2 ? '#ffffff' : '#111111';
      ctx.font = 'bold italic 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(words[i], ((i + 0.5) * w) / n, h / 2 + 2);
    }
  }));
}

export function bannerTexture(title, subtitle) {
  return toTexture(canvasOf(1024, 160, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1b1e2a');
    g.addColorStop(1, '#0c0d13');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Chequered ends.
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        ctx.fillStyle = (r + c) % 2 ? '#111' : '#f2f2f2';
        ctx.fillRect(c * 40, r * 40, 40, 40);
        ctx.fillRect(w - 160 + c * 40, r * 40, 40, 40);
      }
    }
    ctx.fillStyle = '#ffb21f';
    ctx.font = 'bold italic 84px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, w / 2, 62);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(subtitle, w / 2, 128);
  }), false);
}

export function softSprite(inner, outer) {
  return toTexture(canvasOf(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }), false);
}

/** A soft dark oval drawn under every car so it sits on the road. */
export function shadowBlobTexture() {
  return toTexture(canvasOf(64, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.75)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.setTransform(1, 0, 0, 2, 0, 0);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h / 2);
  }), false);
}

/** A big number painted on the car's roof, so rivals can be told apart from above. */
export function numberTexture(number, color) {
  return toTexture(canvasOf(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(number), w / 2, h / 2 + 2);
  }), false);
}
