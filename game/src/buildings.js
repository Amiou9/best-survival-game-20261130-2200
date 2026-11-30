// What the castaway builds: campfire, shelter, wall and spikes.
import { CAMPFIRE_FUEL } from './config.js';

export const BUILDING_HP = { campfire: 40, shelter: 80, wall: 60, spikes: 40 };
export const BUILDING_RADIUS = { campfire: 26, shelter: 46, wall: 26, spikes: 26 };

export function createBuilding(kind, x, y) {
  return {
    kind,
    x, y,
    hp: BUILDING_HP[kind],
    maxHp: BUILDING_HP[kind],
    fuel: kind === 'campfire' ? CAMPFIRE_FUEL : 0,
    lit: kind === 'campfire',
    flicker: Math.random() * Math.PI * 2,
  };
}

/** The nearest building of any kind within `maxDist` of a point. */
export function nearestBuilding(buildings, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const b of buildings) {
    const d = Math.hypot(b.x - x, b.y - y) - BUILDING_RADIUS[b.kind];
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

export function nearestCampfire(buildings, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const b of buildings) {
    if (b.kind !== 'campfire') continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

/** True when a wall stands in the way of a circle at (x, y) with radius r. */
export function blocksMovement(buildings, x, y, r) {
  for (const b of buildings) {
    if (b.kind !== 'wall') continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < BUILDING_RADIUS.wall + r) return true;
  }
  return false;
}

/** A lit campfire burns fuel; an empty one goes dark until it is refuelled. */
export function updateBuildings(buildings, dt) {
  for (const b of buildings) {
    b.flicker += dt * 7;
    if (b.kind === 'campfire' && b.lit) {
      b.fuel -= dt;
      if (b.fuel <= 0) {
        b.fuel = 0;
        b.lit = false;
      }
    }
  }
}

/** Spikes hurt any wolf standing on them; returns the wolves they wounded. */
export function spikesDamage(buildings, wolves, dt) {
  const hurt = [];
  for (const b of buildings) {
    if (b.kind !== 'spikes') continue;
    for (const wolf of wolves) {
      if (Math.hypot(wolf.x - b.x, wolf.y - b.y) < BUILDING_RADIUS.spikes + 14) {
        wolf.hp -= 10 * dt;
        wolf.flash = 0.1;
        if (!hurt.includes(wolf)) hurt.push(wolf);
      }
    }
  }
  return hurt;
}
