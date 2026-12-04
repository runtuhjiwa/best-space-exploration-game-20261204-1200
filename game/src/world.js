// The star system: a fixed star map of named planets, a home station, drifting
// asteroids and a seeded starfield. Everything is placed by the seeded rng so
// the same seed always builds the same map.

import { makeRng, pick, range, shuffle } from './rng.js';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;

const PLANET_NAMES = [
  'Virelia', 'Keth Minor', 'Ostro', 'Pell', 'Threnody', 'Iskara', 'Vonn', 'Mire',
];

const PLANET_KINDS = [
  { kind: 'rocky', color: '#b0703c', accent: '#d99a5b', resource: 'Iron ore', unit: 'minerals' },
  { kind: 'ice', color: '#9fd4e8', accent: '#d8f2fb', resource: 'Water ice', unit: 'minerals' },
  { kind: 'gas', color: '#d8a24a', accent: '#f2d492', resource: 'Helium-3 gas', unit: 'minerals' },
  { kind: 'crystal', color: '#a78bfa', accent: '#d6c8ff', resource: 'Void crystals', unit: 'minerals' },
  { kind: 'jungle', color: '#4da96b', accent: '#8fd6a4', resource: 'Bio samples', unit: 'minerals' },
  { kind: 'desert', color: '#c98f4e', accent: '#e8bd85', resource: 'Rare sands', unit: 'minerals' },
  { kind: 'relic', color: '#7d8aa0', accent: '#b9c6d8', resource: 'Ancient relic', unit: 'relic' },
  { kind: 'volcanic', color: '#c2452d', accent: '#ff8a5c', resource: 'Magma ore', unit: 'minerals' },
];

// Planet slots spread across the map so the route outwards is a real decision:
// the richest worlds sit farthest from the home station.
const PLANET_SLOTS = [
  { x: 330, y: 210, r: 34 },
  { x: 520, y: 120, r: 26 },
  { x: 700, y: 210, r: 40 },
  { x: 880, y: 130, r: 28 },
  { x: 1040, y: 300, r: 36 },
  { x: 900, y: 480, r: 30 },
  { x: 640, y: 520, r: 44 },
  { x: 380, y: 470, r: 24 },
];

export function buildStarSystem(seed) {
  const rng = makeRng(seed);
  // Shuffle the kinds so each seed deals a different resource map.
  const kinds = shuffle(rng, [...PLANET_KINDS]);

  const planets = PLANET_SLOTS.map((slot, i) => {
    const kind = kinds[i];
    // Richer yields on the far side of the map reward going further.
    const distance = Math.hypot(slot.x - 130, slot.y - 620);
    const richness = 1 + Math.floor(distance / 350);
    return {
      id: i,
      name: PLANET_NAMES[i],
      kind: kind.kind,
      color: kind.color,
      accent: kind.accent,
      resource: kind.resource,
      unit: kind.unit,
      x: slot.x,
      y: slot.y,
      r: slot.r,
      // Hidden until scanned: the scan is what reveals the yield.
      yield: kind.unit === 'relic' ? 1 : Math.round(range(rng, 14, 26) * richness),
      ringed: rng() < 0.35,
      scanned: false,
      harvested: false,
      scanPulse: 0,
    };
  });

  const station = { name: 'Haven Station', x: 130, y: 620, r: 30 };

  const asteroids = [];
  for (let i = 0; i < 14; i++) {
    asteroids.push({
      x: range(rng, 60, WORLD_WIDTH - 60),
      y: range(rng, 60, WORLD_HEIGHT - 60),
      r: range(rng, 6, 14),
      vx: range(rng, -9, 9),
      vy: range(rng, -7, 7),
      spin: range(rng, -1.2, 1.2),
      angle: range(rng, 0, Math.PI * 2),
    });
  }

  const stars = [];
  for (let i = 0; i < 220; i++) {
    stars.push({
      x: rng() * WORLD_WIDTH,
      y: rng() * WORLD_HEIGHT,
      r: range(rng, 0.5, 1.8),
      twinkle: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.25,
    });
  }

  const nebulae = [];
  for (let i = 0; i < 5; i++) {
    nebulae.push({
      x: range(rng, 100, WORLD_WIDTH - 100),
      y: range(rng, 80, WORLD_HEIGHT - 80),
      r: range(rng, 120, 220),
      hue: pick(rng, ['#1d3a6e', '#3a1d5e', '#0e4a4a', '#5e1d3a']),
    });
  }

  return { planets, station, asteroids, stars, nebulae, seed };
}

// The nearest planet within `maxDist` of a point, or null.
export function nearestPlanet(system, x, y, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const p of system.planets) {
    const d = Math.hypot(p.x - x, p.y - y) - p.r;
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}
