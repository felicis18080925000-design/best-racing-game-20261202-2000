// The screens around the racing, all DOM over the live 3D scene and all playable with mouse or
// keyboard (arrows move, Enter or Space choose, Esc goes back): title, circuit select, garage
// (buy cars and upgrades with prize money), how to play, pause, race results and the cup
// standings with the champion's trophy at the end.
import { CAR_ORDER, CARS, TRACKS, UPGRADES } from './config.js';
import { buildTrack } from './track.js';
import { cssColor, formatMoney, formatTime, ordinal } from './format.js';

const root = () => document.getElementById('menu');

/** Fills the menu layer. side: dock the panel right so the car shows on the left. */
function el(html, side = false) {
  const box = root();
  box.innerHTML = html;
  box.classList.remove('hidden');
  box.classList.toggle('side', side);
  const first = box.querySelector('button:not([disabled]).primary') ?? box.querySelector('button:not([disabled])');
  if (first) first.focus();
}

function bar(label, value, max) {
  const pct = Math.round((value / max) * 100);
  return `<div class="stat"><span>${label}</span><div class="meter"><i style="width:${pct}%"></i></div></div>`;
}

/** Draws a circuit's outline into a small canvas for the select cards. */
function drawTrackThumb(canvas, def) {
  const t = buildTrack(def);
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const k = Math.min((w - 20) / (t.bounds.maxX - t.bounds.minX), (h - 20) / (t.bounds.maxZ - t.bounds.minZ));
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#fff';
  ctx.beginPath();
  for (let i = 0; i <= t.count; i += 2) {
    const j = i % t.count;
    const x = w / 2 + (t.x[j] - t.bounds.cx) * k;
    const y = h / 2 + (t.z[j] - t.bounds.cz) * k;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#ffb21f';
  ctx.beginPath();
  ctx.arc(w / 2 + (t.x[0] - t.bounds.cx) * k, h / 2 + (t.z[0] - t.bounds.cz) * k, 6, 0, Math.PI * 2);
  ctx.fill();
}

export function createMenus(actions) {
  let back = null;

  window.addEventListener('keydown', (e) => {
    const box = root();
    if (box.classList.contains('hidden')) return;
    const buttons = [...box.querySelectorAll('button:not([disabled])')];
    if (buttons.length === 0) return;
    const at = buttons.indexOf(document.activeElement);
    if (['ArrowDown', 'ArrowRight', 'KeyS', 'KeyD'].includes(e.code)) {
      e.preventDefault();
      buttons[(at + 1) % buttons.length].focus();
    } else if (['ArrowUp', 'ArrowLeft', 'KeyW', 'KeyA'].includes(e.code)) {
      e.preventDefault();
      buttons[(at - 1 + buttons.length) % buttons.length].focus();
    } else if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      (at >= 0 ? buttons[at] : buttons[0]).click();
    } else if (e.code === 'Escape' && back) {
      e.preventDefault();
      back();
    }
  });

  function wire(map) {
    for (const [id, fn] of Object.entries(map)) {
      const b = document.getElementById(id);
      if (b) b.addEventListener('click', fn);
    }
  }

  function title(profile) {
    back = null;
    el(`<div class="panel title">
      <div class="logo"><span>SUNLINE</span><b>GP</b></div>
      <p class="tag">Three circuits. Five rivals. One cup.</p>
      <div class="buttons">
        <button id="m-cup" class="primary">Start the Sunline Cup</button>
        <button id="m-quick">Quick Race</button>
        <button id="m-garage">Garage</button>
        <button id="m-help">How to Play</button>
      </div>
      <p class="bank">Bank <b>${formatMoney(profile.money)}</b> · Car <b>${CARS[profile.car].name}</b> · Cups won <b>${profile.cupsWon}</b></p>
    </div>`);
    wire({ 'm-cup': actions.startCup, 'm-quick': () => trackSelect(profile), 'm-garage': () => garage(profile), 'm-help': () => help(profile) });
  }

  function trackSelect(profile) {
    back = () => title(profile);
    el(`<div class="panel wide">
      <h2>Quick Race</h2>
      <div class="cards">${TRACKS.map((t, k) => `<button class="card" id="m-track-${k}">
        <canvas width="200" height="130" data-track="${k}"></canvas>
        <h3>${t.name}</h3><p>${t.blurb}</p><p class="small">Win ${formatMoney(5000 * t.prizeScale)}</p></button>`).join('')}</div>
      <div class="buttons row"><button id="m-back">Back</button></div>
    </div>`);
    root().querySelectorAll('canvas[data-track]').forEach((c) => drawTrackThumb(c, TRACKS[Number(c.dataset.track)]));
    TRACKS.forEach((_, k) => wire({ [`m-track-${k}`]: () => actions.startQuick(k) }));
    wire({ 'm-back': () => title(profile) });
  }

  function garage(profile) {
    back = () => title(profile);
    const cars = CAR_ORDER.map((id) => {
      const c = CARS[id];
      const owned = profile.owned.includes(id);
      const selected = profile.car === id;
      const label = selected ? 'Selected' : owned ? 'Select' : `Buy ${formatMoney(c.price)}`;
      const disabled = selected || (!owned && profile.money < c.price);
      return `<div class="card car ${selected ? 'on' : ''}">
        <h3>${c.name}</h3><p>${c.blurb}</p>
        ${bar('Top speed', c.maxSpeed, 80)}${bar('Acceleration', c.accel, 22)}${bar('Grip', c.grip, 38)}${bar('Steering', c.turn, 2.8)}
        <button id="m-car-${id}" ${disabled ? 'disabled' : ''}>${label}</button></div>`;
    }).join('');
    const ups = Object.entries(UPGRADES).map(([key, u]) => {
      const level = profile.upgrades[key];
      const cost = u.costs[level];
      const maxed = cost === undefined;
      return `<div class="upgrade"><h4>${u.name} <span>${'■'.repeat(level)}${'□'.repeat(3 - level)}</span></h4><p>${u.blurb}</p>
        <button id="m-up-${key}" ${maxed || profile.money < cost ? 'disabled' : ''}>${maxed ? 'Maxed' : `Upgrade ${formatMoney(cost)}`}</button></div>`;
    }).join('');
    el(`<div class="panel wide">
      <h2>Garage <span class="bankline">Bank ${formatMoney(profile.money)}</span></h2>
      <div class="cards">${cars}</div>
      <div class="upgrades">${ups}</div>
      <div class="buttons row"><button id="m-back" class="primary">Done</button></div>
    </div>`);
    for (const id of CAR_ORDER) wire({ [`m-car-${id}`]: () => { actions.chooseCar(id); garage(profile); } });
    for (const key of Object.keys(UPGRADES)) wire({ [`m-up-${key}`]: () => { actions.buyUpgrade(key); garage(profile); } });
    wire({ 'm-back': () => title(profile) });
  }

  function help(profile) {
    back = () => title(profile);
    el(`<div class="panel">
      <h2>How to Play</h2>
      <table class="keys">
        <tr><td>↑ / W</td><td>Throttle</td></tr>
        <tr><td>↓ / S</td><td>Brake, then reverse</td></tr>
        <tr><td>← → / A D</td><td>Steer</td></tr>
        <tr><td>Space</td><td>Handbrake: throw the car into a drift</td></tr>
        <tr><td>Shift / N</td><td>Nitro (drifting refills it)</td></tr>
        <tr><td>Mouse</td><td>Hold left to drive, right to brake, steer with the pointer</td></tr>
        <tr><td>R</td><td>Back onto the track</td></tr>
        <tr><td>Esc / P</td><td>Pause · M mute</td></tr>
      </table>
      <p>Three laps. Brake <b>before</b> the corner: tyres only hold so much and a car turned in too fast slides wide onto the grass.
      Drifts pay cash and fill nitro. Prize money buys faster cars and upgrades. Win the three-round Sunline Cup on points.</p>
      <div class="buttons row"><button id="m-back" class="primary">Back</button></div>
    </div>`);
    wire({ 'm-back': () => title(profile) });
  }

  function pause() {
    back = actions.resume;
    el(`<div class="panel small">
      <h2>Paused</h2>
      <div class="buttons">
        <button id="m-resume" class="primary">Resume</button>
        <button id="m-restart">Restart race</button>
        <button id="m-quit">Quit to title</button>
      </div></div>`);
    wire({ 'm-resume': actions.resume, 'm-restart': actions.restart, 'm-quit': actions.quit });
  }

  /** The finish screen: classification, earnings, and (in a cup) the standings so far. */
  function results(res, cup, profile) {
    back = null;
    const me = res.player;
    const headline = me.place === 1 ? 'VICTORY!' : me.place <= 3 ? 'PODIUM!' : 'FINISHED';
    const rows = res.rows.map((r) => `<tr class="${r.isPlayer ? 'me' : ''} p${r.place}">
      <td class="pl">${r.place}</td><td><i class="chip" style="background:${cssColor(r.color)}"></i>${r.name}</td>
      <td>${CARS[r.type].name}</td><td>${r.place === 1 ? formatTime(r.time) : `+${r.gap.toFixed(2)}`}</td>
      <td>${formatTime(r.bestLap)}</td><td class="cash">${formatMoney(r.prize)}</td>${cup ? `<td>+${r.points}</td>` : ''}</tr>`).join('');
    let standings = '';
    if (cup) {
      const table = [...cup.table].sort((a, b) => b.points - a.points);
      standings = `<div class="standings"><h4>Cup standings after round ${cup.round + 1}/${cup.rounds}</h4>${table.map((t, k) => `<div class="${t.isPlayer ? 'me' : ''}"><b>${k + 1}</b><i class="chip" style="background:${cssColor(t.color)}"></i>${t.name}<em>${t.points} pts</em></div>`).join('')}</div>`;
    }
    const last = cup && cup.round + 1 >= cup.rounds;
    el(`<div class="panel results">
      <div class="headline p${me.place}"><b>${ordinal(me.place)}</b><span>${headline}</span></div>
      <table class="classification"><tr><th></th><th>Driver</th><th>Car</th><th>Time</th><th>Best lap</th><th>Prize</th>${cup ? '<th>Pts</th>' : ''}</tr>${rows}</table>
      <div class="split">
        <div class="earnings">
          <div><span>Prize money</span><b>${formatMoney(res.prize)}</b></div>
          <div><span>Drift bonus</span><b>${formatMoney(res.driftCash)}</b></div>
          <div><span>Fastest lap ${res.lapBonus ? '(you!)' : `(${res.fastestLapBy})`}</span><b>${formatMoney(res.lapBonus)}</b></div>
          <div class="total"><span>Earned</span><b>${formatMoney(res.total)}</b></div>
          <div class="bank"><span>Bank</span><b>${formatMoney(profile.money)}</b></div>
        </div>${standings}
      </div>
      <div class="buttons row">
        <button id="m-next" class="primary">${cup ? (last ? 'Cup Ceremony' : 'Next Round') : 'Continue'}</button>
        <button id="m-again">Race Again</button>
        <button id="m-garage2">Garage</button>
      </div></div>`, true);
    wire({ 'm-next': actions.next, 'm-again': actions.restart, 'm-garage2': () => garage(profile) });
  }

  function champion(cup, profile) {
    back = null;
    const table = [...cup.table].sort((a, b) => b.points - a.points);
    const place = table.findIndex((t) => t.isPlayer) + 1;
    const won = place === 1;
    el(`<div class="panel results">
      <div class="trophy ${won ? 'gold' : ''}"><div class="cupbowl"></div><div class="cupstem"></div><div class="cupbase"></div></div>
      <div class="headline p${place}"><b>${ordinal(place)}</b><span>${won ? 'SUNLINE CUP CHAMPION' : 'IN THE SUNLINE CUP'}</span></div>
      <div class="standings big">${table.map((t, k) => `<div class="${t.isPlayer ? 'me' : ''}"><b>${k + 1}</b><i class="chip" style="background:${cssColor(t.color)}"></i>${t.name}<em>${t.points} pts</em></div>`).join('')}</div>
      <p class="bank">${won ? `Champion's bonus ${formatMoney(10000)} paid in.` : 'Upgrade in the garage and take the cup next time.'} Bank <b>${formatMoney(profile.money)}</b></p>
      <div class="buttons row"><button id="m-title" class="primary">Back to Title</button></div></div>`, true);
    wire({ 'm-title': actions.quit });
  }

  function hide() {
    root().classList.add('hidden');
    back = null;
  }

  return { title, trackSelect, garage, help, pause, results, champion, hide };
}
