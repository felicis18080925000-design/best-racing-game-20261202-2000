// Keyboard and mouse. Driving: arrows or WASD, Space handbrake (drift), Shift or N nitro,
// R back on track, Esc or P pause. Mouse driving: hold the left button for throttle, the right
// button to brake, and steer by where the pointer is across the screen.

export function createInput(target) {
  const keys = new Set();
  const pressed = [];
  const mouse = { left: false, right: false, x: 0.5, active: false };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.push(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  target.addEventListener('mousedown', (e) => {
    if (e.button === 0) mouse.left = true;
    if (e.button === 2) mouse.right = true;
    mouse.active = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.left = false;
    if (e.button === 2) mouse.right = false;
  });
  window.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX / window.innerWidth;
  });
  target.addEventListener('contextmenu', (e) => e.preventDefault());

  const any = (...codes) => codes.some((c) => keys.has(c));

  return {
    /** Driving controls for this step. */
    controls() {
      const up = any('ArrowUp', 'KeyW');
      const down = any('ArrowDown', 'KeyS');
      let steer = (any('ArrowLeft', 'KeyA') ? 1 : 0) - (any('ArrowRight', 'KeyD') ? 1 : 0);
      let throttle = up ? 1 : 0;
      let brake = down ? 1 : 0;
      if (mouse.active && (mouse.left || mouse.right)) {
        if (mouse.left) throttle = 1;
        if (mouse.right) brake = 1;
        const off = (0.5 - mouse.x) * 2.6;
        if (steer === 0 && Math.abs(off) > 0.06) steer = Math.max(-1, Math.min(1, off));
      }
      return { throttle, brake, steer, handbrake: any('Space'), nitro: any('ShiftLeft', 'ShiftRight', 'KeyN') };
    },
    /** Key codes pressed since the last call, oldest first. */
    takePressed() {
      return pressed.splice(0, pressed.length);
    },
    mouse,
  };
}
