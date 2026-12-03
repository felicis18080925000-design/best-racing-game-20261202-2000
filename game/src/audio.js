// Synthesised sound, no audio files: an engine note that climbs through the gears, tyre squeal
// in a slide, a scrape on the barriers, the start-light beeps and a finish fanfare.

export function createAudio() {
  let ctx = null;
  let engine = null;
  let squeal = null;
  let master = null;
  let muted = false;

  function start() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);

    // Engine: two detuned saws through a low-pass filter.
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const a = ctx.createOscillator();
    const b = ctx.createOscillator();
    a.type = 'sawtooth';
    b.type = 'square';
    a.connect(filter);
    b.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    a.start();
    b.start();
    engine = { a, b, filter, gain };

    // Squeal: looping noise through a band-pass.
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1800;
    band.Q.value = 6;
    const sg = ctx.createGain();
    sg.gain.value = 0;
    src.connect(band);
    band.connect(sg);
    sg.connect(master);
    src.start();
    squeal = { gain: sg, band };
  }

  /** rpm 0..1 within the gear, load 0..1 throttle, on = engine audible at all. */
  function setEngine(rpm, load, on) {
    if (!engine) return;
    const t = ctx.currentTime;
    const f = 55 + rpm * 150;
    engine.a.frequency.setTargetAtTime(f, t, 0.05);
    engine.b.frequency.setTargetAtTime(f * 0.5 * 1.01, t, 0.05);
    engine.filter.frequency.setTargetAtTime(500 + load * 1400 + rpm * 800, t, 0.08);
    engine.gain.gain.setTargetAtTime(on && !muted ? 0.07 + load * 0.08 : 0, t, 0.1);
  }

  function setSqueal(level) {
    if (!squeal) return;
    squeal.gain.gain.setTargetAtTime(muted ? 0 : Math.min(0.12, level * 0.12), ctx.currentTime, 0.05);
  }

  function beep(freq, duration, type = 'square', volume = 0.15) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(volume, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    o.connect(g);
    g.connect(master);
    o.start();
    o.stop(ctx.currentTime + duration);
  }

  function fanfare() {
    [523, 659, 784, 1047].forEach((f, k) => setTimeout(() => beep(f, 0.35, 'triangle', 0.2), k * 140));
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  return { start, setEngine, setSqueal, beep, fanfare, toggleMute };
}
