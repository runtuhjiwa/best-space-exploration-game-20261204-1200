// Deterministic screenshot states (?shot=...&seed=1): stage a scene that
// looks like a real moment of play — ship mid-flight, a scan just landed,
// the mission complete — so each screenshot shows a different, complete
// game. The log entries carry fixed clock times so the shots are stable.

function logAt(state, time, text, tone = 'info') {
  state.log.push({ time, text, tone });
}

// launch: the surveyor is underway, one world scanned, autopilot set for
// the next — the richest, most readable frame is the cover.
function shotLaunch(state) {
  const { ship, system } = state;
  state.phase = 'playing';
  state.elapsed = 96; // 01:36
  ship.x = 470;
  ship.y = 300;
  ship.vx = 130;
  ship.vy = -55;
  ship.angle = Math.atan2(ship.vy, ship.vx);
  ship.fuel = 71;
  ship.hull = 100;
  ship.minerals = 22;
  ship.credits = 22;
  ship.target = { x: system.planets[2].x, y: system.planets[2].y };

  const virelia = system.planets[0];
  virelia.scanned = true;
  virelia.harvested = true;

  logAt(state, '00:04', 'Survey launched from Haven Station.');
  logAt(state, '00:04', 'Objective: survey 8 worlds, bank 120 minerals.');
  logAt(state, '00:41', `Scanned ${virelia.name}: ${virelia.resource} ×${virelia.yield}.`, 'good');
  logAt(state, '01:12', `Harvested ${virelia.yield} ${virelia.resource} on ${virelia.name}.`, 'good');
  state.hint = `Autopilot set for ${system.planets[2].name}. Scan with E when in range.`;
  return state;
}

// scan: parked in scan range of a gas giant, the scan just answered —
// the log is filling up and several worlds already show their resources.
function shotScan(state) {
  const { ship, system } = state;
  state.phase = 'playing';
  state.elapsed = 214; // 03:34
  const ostro = system.planets[2];
  ship.x = ostro.x - ostro.r - 120;
  ship.y = ostro.y + 60;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = Math.atan2(ostro.y - ship.y, ostro.x - ship.x);
  ship.fuel = 58;
  ship.hull = 84;
  ship.minerals = 61;
  ship.credits = 101;
  ship.relics = 1;

  const scannedIds = [0, 1, 2, 4];
  for (const id of scannedIds) {
    const p = system.planets[id];
    p.scanned = true;
    p.harvested = id !== 2;
    if (id === 2) p.scanPulse = 0.85;
  }

  logAt(state, '00:04', 'Survey launched from Haven Station.');
  logAt(state, '00:41', `Scanned ${system.planets[0].name}: ${system.planets[0].resource} ×${system.planets[0].yield}.`, 'good');
  logAt(state, '01:12', `Harvested ${system.planets[0].yield} ${system.planets[0].resource} on ${system.planets[0].name}.`, 'good');
  logAt(state, '01:58', 'Asteroid strike! Hull 84%.', 'bad');
  logAt(state, '02:20', `Scanned ${system.planets[1].name}: ${system.planets[1].resource} ×${system.planets[1].yield}.`, 'good');
  logAt(state, '02:47', `Recovered an Ancient relic on ${system.planets[4].name}! +40 credits.`, 'good');
  logAt(state, '03:34', `Scanned ${ostro.name}: ${ostro.resource} ×${ostro.yield}.`, 'good');
  state.hint = `${ostro.name} holds ${ostro.resource}. Press Space to harvest it.`;
  state.scanFlash = 0.6;
  return state;
}

// discovery: the mission is complete — all 8 worlds surveyed, the hold
// full, the log a complete record of the survey.
function shotDiscovery(state) {
  const { ship, system } = state;
  state.phase = 'complete';
  state.elapsed = 486; // 08:06
  ship.x = 640;
  ship.y = 380;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = -Math.PI / 2;
  ship.fuel = 34;
  ship.hull = 92;
  ship.minerals = 128;
  ship.credits = 168;
  ship.relics = 1;

  for (const p of system.planets) {
    p.scanned = true;
    p.harvested = true;
  }

  logAt(state, '00:04', 'Survey launched from Haven Station.');
  logAt(state, '00:41', `Scanned ${system.planets[0].name}: ${system.planets[0].resource} ×${system.planets[0].yield}.`, 'good');
  logAt(state, '01:58', 'Asteroid strike! Hull 84%.', 'bad');
  logAt(state, '02:47', `Recovered an Ancient relic on ${system.planets[4].name}! +40 credits.`, 'good');
  logAt(state, '04:12', 'Docked at Haven Station — tanks full, hull patched.', 'good');
  logAt(state, '05:33', `Scanned ${system.planets[6].name}: ${system.planets[6].resource} ×${system.planets[6].yield}.`, 'good');
  logAt(state, '07:41', `Scanned ${system.planets[7].name}: ${system.planets[7].resource} ×${system.planets[7].yield}.`, 'good');
  logAt(state, '08:06', 'Mission complete! 128 minerals, 168 credits.', 'good');
  state.hint = 'All 8 worlds surveyed. The Outer Reaches are mapped.';
  return state;
}

export function applyShot(shot, state) {
  if (shot === 'launch') return shotLaunch(state);
  if (shot === 'scan') return shotScan(state);
  if (shot === 'discovery') return shotDiscovery(state);
  return state;
}
