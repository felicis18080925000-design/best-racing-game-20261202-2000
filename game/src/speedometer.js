// The speed dial in the HUD corner: a 0-300 km/h arc that fills orange to red, the needle, big
// digital km/h, the gear, and the nitro tank as a blue arc round the inside.

const MAX_KMH = 300;
const START = Math.PI * 0.75;
const SWEEP = Math.PI * 1.5;

export function gearFor(kmh) {
  const limits = [0, 55, 95, 135, 175, 215];
  let gear = 1;
  for (let g = 0; g < limits.length; g += 1) if (kmh > limits[g]) gear = g + 1;
  const lo = limits[gear - 1];
  const hi = limits[gear] ?? 320;
  return { gear: Math.min(6, gear), rpm: Math.min(1, (kmh - lo) / (hi - lo)) };
}

export function createSpeedometer(canvas) {
  const ctx = canvas.getContext('2d');

  function draw(kmh, nitro, boosting, reverse) {
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2 + 6;
    const r = w / 2 - 14;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(8,10,16,0.72)';
    ctx.beginPath();
    ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
    ctx.fill();

    // Track and fill.
    ctx.lineCap = 'butt';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, START, START + SWEEP);
    ctx.stroke();
    const k = Math.min(1, kmh / MAX_KMH);
    const grad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
    grad.addColorStop(0, '#ffcf3a');
    grad.addColorStop(0.6, '#ff7a1a');
    grad.addColorStop(1, '#ff2a3a');
    ctx.strokeStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, START, START + SWEEP * k);
    ctx.stroke();

    // Ticks and numbers every 50.
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let v = 0; v <= MAX_KMH; v += 25) {
      const a = START + (SWEEP * v) / MAX_KMH;
      const major = v % 50 === 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = major ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
      ctx.lineTo(cx + Math.cos(a) * (r - (major ? 20 : 15)), cy + Math.sin(a) * (r - (major ? 20 : 15)));
      ctx.stroke();
      if (major) ctx.fillText(String(v), cx + Math.cos(a) * (r - 34), cy + Math.sin(a) * (r - 34));
    }

    // Nitro tank.
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(80,160,255,0.2)';
    ctx.beginPath();
    ctx.arc(cx, cy, r - 50, START, START + SWEEP);
    ctx.stroke();
    ctx.strokeStyle = boosting ? '#9fe0ff' : '#3fa0ff';
    ctx.beginPath();
    ctx.arc(cx, cy, r - 50, START, START + SWEEP * Math.min(1, nitro));
    ctx.stroke();

    // Needle.
    const a = START + SWEEP * k;
    ctx.strokeStyle = '#ff3b30';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(a) * 12, cy - Math.sin(a) * 12);
    ctx.lineTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6));
    ctx.stroke();

    // Digital speed and gear.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold italic 46px sans-serif';
    ctx.fillText(String(Math.round(kmh)), cx, cy + 30);
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('KM/H', cx, cy + 58);
    const { gear } = gearFor(kmh);
    ctx.fillStyle = '#ffb21f';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(reverse ? 'R' : String(gear), cx, cy - 18);
    ctx.fillStyle = boosting ? '#9fe0ff' : 'rgba(120,190,255,0.9)';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('NITRO', cx, cy + 78);
  }

  return { draw };
}
