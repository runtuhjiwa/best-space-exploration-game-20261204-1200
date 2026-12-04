// The survey ship: thrust with drift, fuel burn, docking, and its silhouette.
// Physics are simple Newtonian: thrust accelerates, space drag is tiny, so
// every burn is a decision about where the ship ends up.

export const SHIP_THRUST = 260; // px/s^2 while a thrust key is held
export const SHIP_MAX_SPEED = 300;
export const SHIP_FUEL_BURN = 6; // fuel units per second of thrust
export const SHIP_SCAN_COST = 2; // fuel units per scan ping
export const SHIP_RADIUS = 11;

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2, // nose up at launch
    thrusting: false,
    flame: 0,
    fuel: 100,
    hull: 100,
    minerals: 0,
    credits: 0,
    relics: 0,
    docked: false,
    target: null, // {x, y} autopilot destination from a mouse click
  };
}

// Steer the ship for one frame. `keys` is the live key set; `dt` seconds.
export function updateShip(ship, keys, dt) {
  let ax = 0;
  let ay = 0;
  if (keys.has('arrowup') || keys.has('w')) ay -= 1;
  if (keys.has('arrowdown') || keys.has('s')) ay += 1;
  if (keys.has('arrowleft') || keys.has('a')) ax -= 1;
  if (keys.has('arrowright') || keys.has('d')) ax += 1;

  // Mouse click sets an autopilot target: gentle thrust toward it, and a
  // braking burn as the ship closes in so it does not overshoot the planet.
  if (ship.target) {
    const dx = ship.target.x - ship.x;
    const dy = ship.target.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 14) {
      ship.target = null;
      // Kill most of the drift on arrival so the ship parks at the world.
      ship.vx *= 0.15;
      ship.vy *= 0.15;
    } else {
      const pull = dist < 90 ? 0.35 : 0.7;
      ax += (dx / dist) * pull;
      ay += (dy / dist) * pull;
    }
  }

  const len = Math.hypot(ax, ay);
  ship.thrusting = len > 0 && ship.fuel > 0;
  if (ship.thrusting) {
    ax /= len;
    ay /= len;
    ship.vx += ax * SHIP_THRUST * dt;
    ship.vy += ay * SHIP_THRUST * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP_FUEL_BURN * dt);
    // Face the direction of travel so the drift reads on screen.
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 24) ship.angle = Math.atan2(ship.vy, ship.vx);
    ship.flame = Math.min(1, ship.flame + dt * 8);
  } else {
    ship.flame = Math.max(0, ship.flame - dt * 6);
  }

  // Soft speed cap and a whisper of drag so the ship settles eventually.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
  ship.vx *= 1 - 0.06 * dt;
  ship.vy *= 1 - 0.06 * dt;

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Bounce softly off the map edge instead of leaving the star chart.
  if (ship.x < 16) { ship.x = 16; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > 1264) { ship.x = 1264; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 16) { ship.y = 16; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > 704) { ship.y = 704; ship.vy = -Math.abs(ship.vy) * 0.5; }
}

// Draw the ship: a slim survey dart with a thrust flame and a soft glow.
export function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle + Math.PI / 2);

  if (ship.thrusting && ship.flame > 0.05) {
    const flicker = 0.8 + 0.2 * Math.sin(time * 40);
    const flameLen = 22 * ship.flame * flicker;
    const grad = ctx.createLinearGradient(0, 10, 0, 10 + flameLen);
    grad.addColorStop(0, 'rgba(255, 210, 90, 0.95)');
    grad.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-5, 10);
    ctx.lineTo(0, 10 + flameLen);
    ctx.lineTo(5, 10);
    ctx.closePath();
    ctx.fill();
  }

  // Hull: a pointed survey dart with side fins and a cockpit glint.
  ctx.fillStyle = '#dfe8f5';
  ctx.strokeStyle = '#5a6d8c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(8, 8);
  ctx.lineTo(4, 12);
  ctx.lineTo(0, 8);
  ctx.lineTo(-4, 12);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#59c2ff';
  ctx.beginPath();
  ctx.arc(0, -4, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Soft engine glow on the map so the ship reads at a glance.
  const glow = ctx.createRadialGradient(ship.x, ship.y, 2, ship.x, ship.y, 26);
  glow.addColorStop(0, 'rgba(120, 190, 255, 0.18)');
  glow.addColorStop(1, 'rgba(120, 190, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, 26, 0, Math.PI * 2);
  ctx.fill();
}
