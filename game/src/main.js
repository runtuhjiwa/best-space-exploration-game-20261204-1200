// Starlight Surveyor — game loop and rules.
// Pilot a survey ship across a seeded star map: scan worlds to reveal what
// they hold, harvest their resources, watch the fuel gauge, and dock at Haven
// Station to refuel. Survey all 8 worlds and bank 120 minerals to complete
// the mission. Run out of fuel away from the station, or lose the hull to
// asteroids, and the mission ends.

import { buildStarSystem, nearestPlanet, WORLD_WIDTH, WORLD_HEIGHT } from './world.js';
import { createShip, updateShip, drawShip, SHIP_SCAN_COST } from './ship.js';
import { drawBackdrop, drawPlanet, drawStation, drawAsteroids, drawRoute, SCAN_RANGE, HARVEST_RANGE } from './planets.js';
import { drawHud, drawOverlay } from './hud.js';
import { createInput } from './input.js';
import { playScan, playHarvest, playDock, playAlarm, playWin, playClick, toggleMute } from './audio.js';
import { applyShot } from './shots.js';

const GOAL_MINERALS = 120;
const DOCK_RANGE = 70;
const ASTEROID_DAMAGE = 15;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 1;
const shot = params.get('shot') || '';

function newGame() {
  const system = buildStarSystem(seed);
  const ship = createShip(system.station.x + 60, system.station.y - 40);
  return {
    system,
    ship,
    phase: 'title', // title | playing | complete | stranded | wrecked
    paused: false,
    elapsed: 0,
    log: [],
    hint: 'Fly to a world and press E to scan it.',
    scanFlash: 0,
    lowFuelWarned: false,
  };
}

let state = newGame();
const input = createInput(canvas);

// Read-only debug hook for automated play-tests: window.__surveyor.state
// exposes the live game state (phase, ship, log) without changing the game.
Object.defineProperty(window, '__surveyor', {
  value: { get state() { return state; } },
});

function clockText() {
  const mm = String(Math.floor(state.elapsed / 60)).padStart(2, '0');
  const ss = String(Math.floor(state.elapsed % 60)).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function addLog(text, tone = 'info') {
  state.log.push({ time: clockText(), text, tone });
  if (state.log.length > 40) state.log.shift();
}

function startMission() {
  state.phase = 'playing';
  playClick();
  addLog('Survey launched from Haven Station.', 'info');
  addLog('Objective: survey 8 worlds, bank 120 minerals.', 'info');
}

// Scan the nearest world in range: reveal its resource and log the find.
function tryScan() {
  const { ship, system } = state;
  const planet = nearestPlanet(system, ship.x, ship.y, SCAN_RANGE);
  if (!planet) {
    state.hint = 'No world in scan range — fly closer to a planet.';
    return;
  }
  if (planet.scanned) {
    state.hint = `${planet.name} is already surveyed. Harvest it with Space, or move on.`;
    return;
  }
  if (ship.fuel < SHIP_SCAN_COST) {
    state.hint = 'Not enough fuel to run the scanner — dock at Haven Station.';
    playAlarm();
    return;
  }
  ship.fuel -= SHIP_SCAN_COST;
  planet.scanned = true;
  planet.scanPulse = 1;
  state.scanFlash = 1;
  playScan();
  addLog(`Scanned ${planet.name}: ${planet.resource} ×${planet.yield}.`, 'good');
  const remaining = system.planets.filter((p) => !p.scanned).length;
  state.hint = remaining === 0
    ? 'All worlds surveyed! Harvest the rest, then bank 120 minerals.'
    : `${planet.name} holds ${planet.resource}. ${remaining} world${remaining === 1 ? '' : 's'} left to scan.`;
  checkMissionComplete();
}

// Harvest a scanned world in range: take its yield into the cargo hold.
function tryHarvest() {
  const { ship, system } = state;
  const planet = nearestPlanet(system, ship.x, ship.y, HARVEST_RANGE);
  if (!planet) {
    state.hint = 'Nothing to harvest here — get closer to a scanned world.';
    return;
  }
  if (!planet.scanned) {
    state.hint = `${planet.name} is unscanned — press E to scan it first.`;
    return;
  }
  if (planet.harvested) {
    state.hint = `${planet.name} is already depleted.`;
    return;
  }
  planet.harvested = true;
  if (planet.unit === 'relic') {
    ship.relics += 1;
    ship.credits += 40;
    addLog(`Recovered an Ancient relic on ${planet.name}! +40 credits.`, 'good');
  } else {
    ship.minerals += planet.yield;
    ship.credits += planet.yield;
    addLog(`Harvested ${planet.yield} ${planet.resource} on ${planet.name}.`, 'good');
  }
  playHarvest();
  state.hint = `${planet.name} harvested. ${ship.minerals}/${GOAL_MINERALS} minerals banked.`;
  checkMissionComplete();
}

// Dock at Haven Station to refuel and repair the hull.
function tryDock() {
  const { ship, system } = state;
  const d = Math.hypot(ship.x - system.station.x, ship.y - system.station.y);
  if (d > DOCK_RANGE + system.station.r) {
    state.hint = 'Too far from Haven Station to dock — fly to the ringed station.';
    return;
  }
  ship.docked = true;
  ship.fuel = 100;
  ship.hull = Math.min(100, ship.hull + 20);
  ship.vx = 0;
  ship.vy = 0;
  ship.target = null;
  state.lowFuelWarned = false;
  playDock();
  addLog('Docked at Haven Station — tanks full, hull patched.', 'good');
  state.hint = 'Refuelled and repaired. Pick the next world on the chart.';
}

function checkMissionComplete() {
  const { ship, system } = state;
  const surveyed = system.planets.filter((p) => p.scanned).length;
  if (surveyed === 8 && ship.minerals >= GOAL_MINERALS) {
    state.phase = 'complete';
    playWin();
    addLog(`Mission complete! ${ship.minerals} minerals, ${ship.credits} credits.`, 'good');
  }
}

function update(dt) {
  const { ship, system } = state;
  if (state.phase !== 'playing' || state.paused) return;

  state.elapsed += dt;

  // Clicks: a planet click sets an autopilot target; anywhere else, fly there.
  const click = input.takeClick();
  if (click) {
    const planet = nearestPlanet(system, click.x, click.y, 60);
    ship.target = planet ? { x: planet.x, y: planet.y } : click;
    state.hint = planet
      ? `Autopilot set for ${planet.name}. Scan with E when in range.`
      : 'Autopilot set. Thrust keys override it.';
  }

  updateShip(ship, input.keys, dt);

  if (input.wasPressed('e')) tryScan();
  if (input.wasPressed(' ')) tryHarvest();
  if (input.wasPressed('r')) tryDock();
  if (input.wasPressed('m')) toggleMute();

  // Asteroid hits chew the hull; a slow graze still counts.
  for (const a of system.asteroids) {
    const d = Math.hypot(ship.x - a.x, ship.y - a.y);
    if (d < a.r + 10) {
      ship.hull -= ASTEROID_DAMAGE;
      playAlarm();
      addLog(`Asteroid strike! Hull ${Math.max(0, Math.ceil(ship.hull))}%.`, 'bad');
      // Shove the ship clear so one rock cannot hit twice in a frame.
      ship.x += (ship.x - a.x) / (d || 1) * 30;
      ship.y += (ship.y - a.y) / (d || 1) * 30;
      ship.vx *= 0.5;
      ship.vy *= 0.5;
      if (ship.hull <= 0) {
        state.phase = 'wrecked';
        playAlarm();
        addLog('Hull breached — the surveyor is lost.', 'bad');
      }
      break;
    }
  }

  // Fuel: stranded when the tanks run dry away from the station.
  const nearStation = Math.hypot(ship.x - system.station.x, ship.y - system.station.y) < DOCK_RANGE + system.station.r;
  if (ship.fuel <= 0 && !nearStation) {
    state.phase = 'stranded';
    playAlarm();
    addLog('Out of fuel, adrift between the stars.', 'bad');
  } else if (ship.fuel < 20 && !state.lowFuelWarned) {
    state.lowFuelWarned = true;
    playAlarm();
    addLog('Fuel low — return to Haven Station to refuel.', 'bad');
    state.hint = 'FUEL LOW — dock at Haven Station (R) before you run dry.';
  }

  // Scan pulses and flashes decay.
  for (const p of system.planets) {
    if (p.scanPulse > 0) p.scanPulse = Math.max(0, p.scanPulse - dt * 1.2);
  }
  if (state.scanFlash > 0) state.scanFlash = Math.max(0, state.scanFlash - dt * 1.5);
}

function render(time) {
  const { system, ship } = state;
  drawBackdrop(ctx, system, time);
  drawStation(ctx, system.station, time);
  for (const p of system.planets) drawPlanet(ctx, p, time);
  // In a staged ?shot= scene the asteroids hold still, so the screenshot is
  // the same no matter when the headless browser captures the frame.
  drawAsteroids(ctx, system.asteroids, shot ? 0 : 1 / 60);
  if (ship.target) drawRoute(ctx, ship, ship.target);
  drawShip(ctx, ship, time);

  // Scan-range ring around the nearest world, so range reads on screen.
  const near = nearestPlanet(system, ship.x, ship.y, SCAN_RANGE + 60);
  if (near && state.phase === 'playing') {
    ctx.save();
    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = 'rgba(90, 220, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(near.x, near.y, near.r + SCAN_RANGE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawHud(ctx, state);

  if (state.paused && state.phase === 'playing') {
    drawOverlay(ctx, 'PAUSED', [
      'The survey waits. Press P to resume.',
      'Fuel, hull and the clock are all on hold.',
    ], '#8fa8cc');
  } else if (state.phase === 'title') {
    drawOverlay(ctx, 'STARLIGHT SURVEYOR', [
      'A survey ship, a star chart, and eight worlds nobody has mapped.',
      'Scan each world, harvest what it holds, and mind the fuel gauge.',
      'Survey all 8 worlds and bank 120 minerals to complete the mission.',
      '',
      'WASD / arrows — thrust    E — scan    Space — harvest    R — dock',
      'Click a planet to autopilot there.   Press ENTER to launch.',
    ], '#ffd25e');
  } else if (state.phase === 'complete') {
    drawOverlay(ctx, 'MISSION COMPLETE', [
      `All 8 worlds surveyed — ${ship.minerals} minerals, ${ship.credits} credits, ${ship.relics} relic${ship.relics === 1 ? '' : 's'} recovered.`,
      `Charted in ${clockText()} — the Outer Reaches are mapped at last.`,
      '',
      'Press R to fly the survey again.',
    ], '#7ddc8a');
  } else if (state.phase === 'stranded') {
    drawOverlay(ctx, 'OUT OF FUEL', [
      'The surveyor drifts, tanks dry, far from Haven Station.',
      'Fuel is a route decision: short hops, and always keep enough to get home.',
      '',
      'Press R to restart the survey.',
    ], '#ff8a7a');
  } else if (state.phase === 'wrecked') {
    drawOverlay(ctx, 'HULL BREACH', [
      'The asteroids took the surveyor apart.',
      'Give the rocks a wide berth — the hull only patches at the station.',
      '',
      'Press R to restart the survey.',
    ], '#ff8a7a');
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (state.phase === 'title' && (input.wasPressed('enter') || input.wasPressed(' '))) startMission();
  if (state.phase === 'playing' && input.wasPressed('p')) {
    state.paused = !state.paused;
  }
  if ((state.phase === 'complete' || state.phase === 'stranded' || state.phase === 'wrecked') && input.wasPressed('r')) {
    state = newGame();
    state.phase = 'playing';
    addLog('Survey relaunched from Haven Station.', 'info');
  }

  // A staged ?shot= scene is frozen: the ship, fuel and log stay exactly as
  // the shot staged them, so the screenshot is deterministic.
  if (!shot) update(dt);
  render(now / 1000);
  input.endFrame();
  requestAnimationFrame(frame);
}

// Deterministic screenshot states: ?shot=launch|scan|discovery&seed=1
// applyShot stages a finished-looking scene (ship position, scanned worlds,
// log entries) and returns it ready to render.
if (shot) {
  state = applyShot(shot, newGame());
  // Render the staged scene once, synchronously, so a headless screenshot
  // captures the finished frame without waiting on the animation loop.
  render(2.4);
}

requestAnimationFrame(frame);
