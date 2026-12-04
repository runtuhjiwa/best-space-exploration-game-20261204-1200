// Planets, the station and the starfield: drawing the map so each world reads
// as a place — banded gas giants, cratered rock, ringed ice — plus the scan
// and harvest answers the player waits for.

import { WORLD_WIDTH, WORLD_HEIGHT } from './world.js';

export const SCAN_RANGE = 190; // px from a planet's edge
export const HARVEST_RANGE = 70;

// Draw the deep-space backdrop: nebula wash, twinkling stars, faint grid.
export function drawBackdrop(ctx, system, time) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  for (const n of system.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 10, n.x, n.y, n.r);
    g.addColorStop(0, n.hue + '55');
    g.addColorStop(1, n.hue + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const s of system.stars) {
    const a = 0.45 + 0.4 * Math.sin(time * 1.5 + s.twinkle);
    ctx.fillStyle = s.warm ? `rgba(255, 220, 170, ${a})` : `rgba(220, 235, 255, ${a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint survey grid: the map is a chart, not just a picture.
  ctx.strokeStyle = 'rgba(90, 130, 190, 0.07)';
  ctx.lineWidth = 1;
  for (let x = 80; x < WORLD_WIDTH; x += 80) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD_HEIGHT); ctx.stroke();
  }
  for (let y = 80; y < WORLD_HEIGHT; y += 80) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD_WIDTH, y); ctx.stroke();
  }
}

// One planet: sphere shading, kind-specific markings, rings, and — once it
// has been scanned — a label naming what it holds.
export function drawPlanet(ctx, p, time) {
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(p.x, p.y, p.r * 0.6, p.x, p.y, p.r * 1.5);
  glow.addColorStop(0, p.color + '44');
  glow.addColorStop(1, p.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r * 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Body with a terminator: lit on one side, dark on the other. A harvested
  // world is drawn dimmer, so the map itself shows what is left to take.
  const dim = p.harvested ? 0.55 : 1;
  ctx.save();
  ctx.globalAlpha = dim;
  const body = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.1, p.x, p.y, p.r);
  body.addColorStop(0, p.accent);
  body.addColorStop(0.55, p.color);
  body.addColorStop(1, '#0a0d18');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fill();

  // Kind markings: bands for gas, craters for rock, swirls for jungle.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.clip();
  if (p.kind === 'gas' || p.kind === 'desert') {
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = p.r * 0.14;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(p.x, p.y + i * p.r * 0.36, p.r * 1.1, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else if (p.kind === 'rocky' || p.kind === 'volcanic' || p.kind === 'relic') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    const craters = [[-0.3, -0.2, 0.18], [0.25, 0.3, 0.14], [0.1, -0.35, 0.11], [-0.05, 0.25, 0.09]];
    for (const [cx, cy, cr] of craters) {
      ctx.beginPath();
      ctx.arc(p.x + cx * p.r, p.y + cy * p.r, cr * p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (p.kind === 'volcanic') {
      ctx.fillStyle = 'rgba(255, 120, 40, 0.75)';
      ctx.beginPath();
      ctx.arc(p.x + p.r * 0.3, p.y - p.r * 0.1, p.r * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (p.kind === 'ice' || p.kind === 'crystal') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(p.x - p.r * 0.7, p.y + (i - 1) * p.r * 0.4);
      ctx.lineTo(p.x + p.r * 0.7, p.y + (i - 1) * p.r * 0.4 + p.r * 0.2);
      ctx.stroke();
    }
  } else {
    // Jungle: blotches of green canopy.
    ctx.fillStyle = 'rgba(20, 80, 40, 0.35)';
    ctx.beginPath(); ctx.ellipse(p.x - p.r * 0.25, p.y - p.r * 0.1, p.r * 0.4, p.r * 0.22, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(p.x + p.r * 0.3, p.y + p.r * 0.3, p.r * 0.3, p.r * 0.18, -0.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.restore(); // end the harvested-dim save so rings and labels stay bright

  if (p.ringed) {
    ctx.strokeStyle = p.accent + 'aa';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r * 1.6, p.r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Scan pulse expanding from a freshly scanned world.
  if (p.scanPulse > 0) {
    ctx.strokeStyle = `rgba(90, 220, 255, ${p.scanPulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r + (1 - p.scanPulse) * 70, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Name under every planet; resource line once it has been scanned.
  ctx.textAlign = 'center';
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#e8f0ff';
  ctx.fillText(p.name.toUpperCase(), p.x, p.y + p.r + 18);
  if (p.scanned) {
    ctx.font = '12px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = p.harvested ? '#8fa8cc' : '#ffd25e';
    const label = p.harvested ? `${p.resource} — depleted` : `${p.resource} · ${p.yield} ${p.unit}`;
    ctx.fillText(label, p.x, p.y + p.r + 34);
  } else {
    ctx.font = '11px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#6d84a8';
    ctx.fillText('? unscanned — press E in range', p.x, p.y + p.r + 34);
  }
}

// Haven Station: a ringed dock the ship refuels at.
export function drawStation(ctx, station, time) {
  const spin = time * 0.25;
  ctx.save();
  ctx.translate(station.x, station.y);
  ctx.strokeStyle = '#7fa8d8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, station.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#16233d';
  ctx.beginPath();
  ctx.arc(0, 0, station.r - 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(spin);
  ctx.fillStyle = '#ffd25e';
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.fillRect(-2, -station.r - 6, 4, 12);
    ctx.restore();
  }
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#e8f0ff';
  ctx.fillText(station.name.toUpperCase(), station.x, station.y + station.r + 18);
  ctx.font = '11px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#6d84a8';
  ctx.fillText('dock here to refuel (R)', station.x, station.y + station.r + 34);
}

// Drifting asteroids, tumbling slowly.
export function drawAsteroids(ctx, asteroids, dt) {
  for (const a of asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.angle += a.spin * dt;
    if (a.x < -20) a.x = WORLD_WIDTH + 20;
    if (a.x > WORLD_WIDTH + 20) a.x = -20;
    if (a.y < -20) a.y = WORLD_HEIGHT + 20;
    if (a.y > WORLD_HEIGHT + 20) a.y = -20;
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    ctx.fillStyle = '#6b6258';
    ctx.strokeStyle = '#3d3831';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-a.r, -a.r * 0.4);
    ctx.lineTo(-a.r * 0.3, -a.r);
    ctx.lineTo(a.r * 0.7, -a.r * 0.5);
    ctx.lineTo(a.r, a.r * 0.4);
    ctx.lineTo(a.r * 0.2, a.r);
    ctx.lineTo(-a.r * 0.8, a.r * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

// The route line from the ship to its autopilot target.
export function drawRoute(ctx, from, to) {
  ctx.save();
  ctx.setLineDash([6, 8]);
  ctx.strokeStyle = 'rgba(120, 200, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#78c8ff';
  ctx.beginPath();
  ctx.arc(to.x, to.y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
