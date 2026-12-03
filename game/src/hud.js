// The race HUD laid over the corners of the screen, clear of the road: lap and position top
// left with the timing tower under them, money top right, map bottom left, speed dial bottom
// right, and big centre callouts for the lights, GO, laps, drifts and the finish.
import { LAPS } from './config.js';
import { createMinimap } from './minimap.js';
import { createSpeedometer } from './speedometer.js';
import { cssColor, formatMoney, formatTime, ordinal } from './format.js';
import { lapDisplay } from './race.js';

export function createHud() {
  const $ = (id) => document.getElementById(id);
  const root = $('hud');
  const minimap = createMinimap($('minimap'));
  const speedo = createSpeedometer($('speedo'));
  const callout = $('callout');
  const sub = $('callout-sub');
  const toasts = $('toasts');
  let calloutTimer = 0;
  let money = 0;
  let shownMoney = 0;

  function show(visible) {
    root.classList.toggle('hidden', !visible);
  }

  function setTrack(track, roundText) {
    minimap.setTrack(track);
    $('hud-track').textContent = `${track.def.name} · ${roundText}`;
  }

  function setMoney(value, instant = false) {
    money = value;
    if (instant) shownMoney = value;
  }

  /** A big centre word for a while: lights, GO!, FINAL LAP, FINISH. */
  function flash(text, subtitle = '', seconds = 1.4, kind = '') {
    callout.textContent = text;
    callout.className = `callout show ${kind}`;
    sub.textContent = subtitle;
    sub.className = subtitle ? 'callout-sub show' : 'callout-sub';
    calloutTimer = seconds;
  }

  /** A small rising line by the money: drift cash, best lap. */
  function toast(text, kind = '') {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = text;
    toasts.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  function update(race, dt) {
    const player = race.player;
    const b = player.body;
    $('hud-lap').innerHTML = `<small>LAP</small>${lapDisplay(race, player)}<small>/${race.laps ?? LAPS}</small>`;
    $('hud-pos').innerHTML = `<small>POS</small>${player.place}<small>/${race.cars.length}</small>`;
    $('hud-time').textContent = formatTime(race.time);
    $('hud-best').textContent = formatTime(player.bestLap);
    const lapTime = race.phase === 'countdown' ? 0 : race.time - player.lapStart;
    $('hud-laptime').textContent = formatTime(player.crossings >= 1 ? lapTime : race.time);

    // Timing tower: everyone in order with the gap to the car ahead.
    const order = [...race.cars].sort((x, y) => x.place - y.place);
    const rows = order.map((car, k) => {
      let gap = '';
      if (k > 0) {
        const ahead = order[k - 1];
        const dist = ahead.progress - car.progress;
        const pace = Math.max(20, car.body.speed);
        gap = car.finished ? 'FIN' : `+${(dist / pace).toFixed(1)}`;
      } else gap = car.finished ? 'FIN' : 'LEADER';
      return `<div class="row ${car.isPlayer ? 'me' : ''}"><b>${car.place}</b><i style="background:${cssColor(car.color)}"></i><span>${car.name}</span><em>${gap}</em></div>`;
    });
    $('tower').innerHTML = rows.join('');

    shownMoney += (money - shownMoney) * Math.min(1, dt * 4);
    if (Math.abs(money - shownMoney) < 1) shownMoney = money;
    $('hud-money').textContent = formatMoney(shownMoney + race.driftCash);

    const kmh = Math.abs(b.forwardSpeed) * 3.6;
    speedo.draw(kmh, b.nitro / (b.stats.nitroTank ?? 1), b.boosting, b.forwardSpeed < -0.5);
    minimap.draw(race.cars, player);

    $('wrongway').classList.toggle('show', player.wrongWay > 1.2 && race.phase === 'racing');
    // The light row stays up for a moment of green after the start.
    if (race.phase === 'racing' && race.time > 1.5 && $('lights').classList.contains('show')) setLights(0, false);

    if (calloutTimer > 0) {
      calloutTimer -= dt;
      if (calloutTimer <= 0) {
        callout.className = 'callout';
        sub.className = 'callout-sub';
      }
    }
  }

  /** The five start lights as a row of HUD lamps too, so they read in any camera angle. */
  function setLights(n, green) {
    const lamps = $('lights').children;
    for (let k = 0; k < lamps.length; k += 1) {
      lamps[k].className = green ? 'lamp green' : k < n ? 'lamp red' : 'lamp';
    }
    $('lights').classList.toggle('show', n > 0 || green);
  }

  return { show, setTrack, setMoney, flash, toast, update, setLights, ordinal };
}
