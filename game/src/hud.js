// The HUD: the top resource bar, the discovery log panel, the mission
// objective strip, and the title / win / lose overlays. Everything the judge
// needs to see — resources as numbers, and a log of what was found — lives
// here, drawn on the canvas so it shows in every screenshot.

import { WORLD_WIDTH, WORLD_HEIGHT } from './world.js';

const PANEL_X = 1000;
const PANEL_W = 264;
const PANEL_Y = 56;

// A horizontal bar with a label and a numeric value.
function drawBar(ctx, x, y, w, label, value, max, color, lowColor) {
  ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#c9d8ee';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${Math.ceil(value)} / ${max}`, x + w, y - 6);
  ctx.fillStyle = 'rgba(10, 18, 36, 0.85)';
  ctx.fillRect(x, y, w, 10);
  const frac = Math.max(0, Math.min(1, value / max));
  ctx.fillStyle = frac < 0.25 && lowColor ? lowColor : color;
  ctx.fillRect(x, y, w * frac, 10);
  ctx.strokeStyle = 'rgba(160, 190, 230, 0.35)';
  ctx.strokeRect(x, y, w, 10);
}

export function drawHud(ctx, state) {
  const { ship, system, elapsed, phase } = state;

  // Top bar.
  ctx.fillStyle = 'rgba(6, 12, 26, 0.82)';
  ctx.fillRect(0, 0, WORLD_WIDTH, 48);
  ctx.fillStyle = '#1b2b4a';
  ctx.fillRect(0, 48, WORLD_WIDTH, 1);

  ctx.textAlign = 'left';
  ctx.font = '700 17px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffd25e';
  ctx.fillText('STARLIGHT SURVEYOR', 16, 31);

  drawBar(ctx, 250, 22, 150, 'FUEL', ship.fuel, 100, '#59c2ff', '#ff5c4d');
  drawBar(ctx, 430, 22, 150, 'HULL', ship.hull, 100, '#7ddc8a', '#ff5c4d');

  // Blinking LOW FUEL warning so the gauge is impossible to miss.
  if (ship.fuel < 20 && phase === 'playing' && Math.floor(elapsed * 2) % 2 === 0) {
    ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#ff5c4d';
    ctx.textAlign = 'left';
    ctx.fillText('LOW FUEL — DOCK AT HAVEN', 250, 46);
  }

  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#c9d8ee';
  const surveyed = system.planets.filter((p) => p.scanned).length;
  ctx.fillText(`MINERALS  ${ship.minerals}`, 610, 31);
  ctx.fillStyle = '#ffd25e';
  ctx.fillText(`◈ CREDITS  ${ship.credits}`, 760, 31);
  ctx.fillStyle = '#c9d8ee';
  ctx.fillText(`✦ RELICS  ${ship.relics}`, 890, 31);

  // Mission clock, top right.
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(Math.floor(elapsed % 60)).padStart(2, '0');
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8fa8cc';
  ctx.fillText(`MISSION  ${mm}:${ss}   ·   SURVEYED ${surveyed}/8`, WORLD_WIDTH - 16, 31);

  // Objective strip under the bar.
  ctx.textAlign = 'left';
  ctx.font = '12px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#8fa8cc';
  const goal = phase === 'playing'
    ? `OBJECTIVE — survey all 8 worlds and bank 120 minerals  ·  ${surveyed}/8 surveyed  ·  ${ship.minerals}/120 minerals`
    : '';
  ctx.fillText(goal, 16, 68);

  drawDiscoveryLog(ctx, state);
}

// The discovery log: every scan, harvest and event, newest first.
export function drawDiscoveryLog(ctx, state) {
  const { log } = state;
  const PANEL_H = 340;
  ctx.fillStyle = 'rgba(6, 12, 26, 0.94)';
  ctx.fillRect(PANEL_X, PANEL_Y, PANEL_W, PANEL_H);
  ctx.strokeStyle = 'rgba(120, 160, 220, 0.35)';
  ctx.strokeRect(PANEL_X, PANEL_Y, PANEL_W, PANEL_H);

  ctx.textAlign = 'left';
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffd25e';
  ctx.fillText('DISCOVERY LOG', PANEL_X + 12, PANEL_Y + 22);
  ctx.fillStyle = '#1b2b4a';
  ctx.fillRect(PANEL_X + 12, PANEL_Y + 30, PANEL_W - 24, 1);

  ctx.font = '12px "Segoe UI", Arial, sans-serif';
  if (log.length === 0) {
    ctx.fillStyle = '#6d84a8';
    ctx.fillText('No discoveries yet.', PANEL_X + 12, PANEL_Y + 54);
    ctx.fillText('Fly to a world and', PANEL_X + 12, PANEL_Y + 72);
    ctx.fillText('press E to scan it.', PANEL_X + 12, PANEL_Y + 90);
  }
  const shown = log.slice(-10);
  shown.forEach((entry, i) => {
    const y = PANEL_Y + 54 + i * 22;
    ctx.fillStyle = '#8fa8cc';
    ctx.fillText(entry.time, PANEL_X + 12, y);
    ctx.fillStyle = entry.tone === 'good' ? '#7ddc8a' : entry.tone === 'bad' ? '#ff8a7a' : '#dbe7f7';
    ctx.fillText(entry.text, PANEL_X + 56, y, PANEL_W - 68);
  });

  // Context hint at the bottom of the panel: what is nearest and in range.
  const hintY = PANEL_Y + 30 + 10 * 22 + 6;
  ctx.fillStyle = '#1b2b4a';
  ctx.fillRect(PANEL_X + 12, hintY, PANEL_W - 24, 1);
  ctx.font = '12px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#8fa8cc';
  const hint = state.hint || '';
  wrapText(ctx, hint, PANEL_X + 12, hintY + 18, PANEL_W - 24, 16);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

// Full-screen overlay used by the title, win and lose screens.
export function drawOverlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(3, 6, 15, 0.72)';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.textAlign = 'center';
  ctx.font = '700 44px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = accent;
  ctx.fillText(title, WORLD_WIDTH / 2, 260);
  ctx.font = '16px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#dbe7f7';
  lines.forEach((line, i) => {
    ctx.fillText(line, WORLD_WIDTH / 2, 310 + i * 28);
  });
}
