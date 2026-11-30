// The screenshot scenes behind ?shot=title|day|build|night. Each one plays the real rules
// forward from a fresh game with a simple autopilot, so the frame is what real play looks
// like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { contextAt, createGame, placeBuilding, say, stepGame } from './game.js';
import { addItems } from './inventory.js';
import { setClockTo } from './daynight.js';
import { spawnWolves } from './enemies.js';
import { nearestCampfire } from './buildings.js';
import { nearestNode } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const DAY_SECONDS = 45;
const BUILD_SECONDS = 90; // stays inside full daylight (night begins at 121 s), so no wolves

/** Move toward the nearest resource and work it; swing at any wolf in reach. */
function autopilot(game) {
  const player = game.player;
  let wolf = null;
  let wolfD = 95;
  for (const w of game.wolves) {
    const d = Math.hypot(w.x - player.x, w.y - player.y);
    if (d < wolfD) {
      wolfD = d;
      wolf = w;
    }
  }
  if (wolf) {
    return {
      move: { x: 0, y: 0 }, aim: { x: wolf.x, y: wolf.y }, confirm: true,
      interact: false, interactHeld: false, use: false, build: false, craft: false, digit: -1, click: null,
    };
  }
  const context = contextAt(game);
  const node = context && context.action === 'gather'
    ? context.target
    : nearestNode(game.world, player.x, player.y, 900);
  if (!node) return idleControls(game);
  const dx = node.x - player.x;
  const dy = node.y - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 70) {
    return {
      move: { x: 0, y: 0 }, aim: { x: node.x, y: node.y }, confirm: false,
      interact: false, interactHeld: true, use: false, build: false, craft: false, digit: -1, click: null,
    };
  }
  return {
    move: { x: dx / dist, y: dy / dist }, aim: { x: node.x, y: node.y }, confirm: false,
    interact: false, interactHeld: false, use: false, build: false, craft: false, digit: -1, click: null,
  };
}

function idleControls(game) {
  return {
    move: { x: 0, y: 0 }, aim: { x: game.player.x, y: game.player.y - 10 }, confirm: false,
    interact: false, interactHeld: false, use: false, build: false, craft: false, digit: -1, click: null,
  };
}

function runFor(game, seconds, driver) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepGame(game, driver(game), STEP);
    if (game.over) break;
  }
}

function stageDay(game) {
  runFor(game, DAY_SECONDS, autopilot);
  return { game, screen: SCREEN_PLAY };
}

/** Try each candidate spot in turn until one takes the building; returns true on success. */
function placeAt(game, kind, spots) {
  const s = game.world.spawn;
  for (const [dx, dy] of spots) {
    if (placeBuilding(game, kind, s.x + dx, s.y + dy) === null) return true;
  }
  return false;
}

const CAMP_SPOTS = {
  campfire: [[70, 60], [110, 20], [30, 100], [150, 110]],
  shelter: [[-90, 80], [-140, 30], [-40, 120], [-160, 110]],
  // The two walls must come from spots far apart: buildings keep 64 px between them.
  wall: [[140, -20], [230, 40], [60, -110], [200, -70]],
};

function stageBuild(game) {
  // Gather until the camp can be raised, then build it near the spawn clearing and walk
  // back to it, so the frame shows the camp standing with its builder beside it.
  let campDone = false;
  runFor(game, BUILD_SECONDS, (g) => {
    if (campDone) {
      const fire = nearestCampfire(g.buildings, g.player.x, g.player.y, 1e9);
      const tx = fire ? fire.x : g.world.spawn.x;
      const ty = fire ? fire.y : g.world.spawn.y;
      const dx = tx - g.player.x;
      const dy = ty - g.player.y;
      const d = Math.hypot(dx, dy);
      if (d > 130) {
        return {
          move: { x: dx / d, y: dy / d }, aim: { x: tx, y: ty }, confirm: false,
          interact: false, interactHeld: false, use: false, build: false, craft: false, digit: -1, click: null,
        };
      }
      return idleControls(g);
    }
    const inv = g.inv;
    const ready = inv.wood >= 20 && inv.stone >= 6 && inv.fiber >= 6;
    if (ready) {
      const kinds = g.buildings.map((b) => b.kind);
      const have = (kind) => kinds.filter((k) => k === kind).length;
      let ok = true;
      if (have('campfire') < 1) ok = placeAt(g, 'campfire', CAMP_SPOTS.campfire) && ok;
      if (have('shelter') < 1) ok = placeAt(g, 'shelter', CAMP_SPOTS.shelter) && ok;
      if (have('wall') < 1) ok = placeAt(g, 'wall', CAMP_SPOTS.wall) && ok;
      if (have('wall') < 2) ok = placeAt(g, 'wall', CAMP_SPOTS.wall) && ok;
      campDone = ok;
      return idleControls(g);
    }
    return autopilot(g);
  });
  setClockTo(game.clock, 0.48); // late afternoon light, camp and shelter standing
  return { game, screen: SCREEN_PLAY };
}

function stageNight(game) {
  addItems(game.inv, { wood: 30, stone: 12, fiber: 10, berry: 4, meat: 2 });
  placeAt(game, 'campfire', CAMP_SPOTS.campfire);
  placeAt(game, 'shelter', CAMP_SPOTS.shelter);
  placeAt(game, 'wall', CAMP_SPOTS.wall);
  placeAt(game, 'spikes', [[150, 60], [210, 100], [90, 130], [60, 150]]);
  const s = game.world.spawn;
  game.player.x = s.x;
  game.player.y = s.y;
  game.player.torchOut = true;
  game.inv.torch = 1;
  setClockTo(game.clock, 0.78); // deep night
  game.wasNight = true; // the night already began; no extra wolves on the first step
  spawnWolves(game, 3);
  // Let the wolves close in and the fire flicker for a few seconds.
  runFor(game, 4, autopilot);
  say(game, 'Night falls — wolves approach! Get to the fire!');
  return { game, screen: SCREEN_PLAY };
}

/**
 * Set `game` to the named scene (day, build, night; any other name is title) and return the
 * screen to draw over it.
 */
export function stageShot(name, seed) {
  const game = createGame(seed);
  if (name === 'day') return stageDay(game);
  if (name === 'build') return stageBuild(game);
  if (name === 'night') return stageNight(game);
  return { game, screen: SCREEN_TITLE };
}
