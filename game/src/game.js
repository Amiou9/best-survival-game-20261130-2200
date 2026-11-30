// Ember Isle's rules, with no drawing and no browser in it: the clock, hunger, gathering,
// building, wolves and messages. stepGame advances one fixed step and returns what happened
// as bit flags, so the caller can react without the game knowing about screens or sound.
import {
  ATTACK_RANGE, CAMPFIRE_FUEL, CAMPFIRE_HEAL_RATE, CAMPFIRE_REFUEL_WOOD, CAMPFIRE_WARMTH,
  COSTS, DAY_LENGTH, GATHER_RANGE, HUNGER_DRAIN, NODE_HP, NODE_YIELD, SHELTER_HEAL, SHELTER_HEAL_RATE,
  STARVE_DPS,
} from './config.js';
import { createWorld, nearestNode, removeNode, tileAt, TILE_WATER, TILE_SAND } from './world.js';
import { createPlayer, movePlayer, tryAttack, gatherStep, useSelected, tickPlayer } from './player.js';
import { createInventory, addItems, canAfford, payCost, craftTorch } from './inventory.js';
import { createClock, advanceClock, daylightAt, isNight } from './daynight.js';
import {
  createBuilding, nearestBuilding, nearestCampfire, updateBuildings, spikesDamage, BUILDING_RADIUS,
} from './buildings.js';
import { spawnWolves, updateWolves, damageWolf } from './enemies.js';
import { createRandom } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_HURT = 1;
export const EVENT_OVER = 2;
export const EVENT_DAY = 4;

const BUILD_ORDER = ['campfire', 'shelter', 'wall', 'spikes'];

export function createGame(seed) {
  const rng = createRandom(seed);
  const world = createWorld(rng);
  const game = {
    rng,
    world,
    player: createPlayer(world.spawn.x, world.spawn.y),
    inv: createInventory(),
    clock: createClock(),
    buildings: [],
    wolves: [],
    messages: [],
    day: 1,
    wolvesKilled: 0,
    gathered: 0,
    built: 0,
    over: false,
    buildMenu: false,
    buildChoice: 'campfire',
    contextAction: null,
    contextTarget: null,
    nightSpawned: false,
    wasNight: false,
    regrow: [], // harvested berry bushes that grow back after a while
    sfx: [],
  };
  game.onPlayerHurt = (text) => say(game, text);
  return game;
}

export function say(game, text) {
  game.messages.push({ text, t: 4.5 });
  if (game.messages.length > 4) game.messages.shift();
}

function sfx(game, name) {
  game.sfx.push(name);
}

/** Place a building through the real rules: ground, cost and spacing all checked. */
export function placeBuilding(game, kind, x, y) {
  return tryPlace(game, kind, x, y);
}

function tryPlace(game, kind, x, y) {
  if (!canAfford(game.inv, COSTS[kind])) return 'Not enough resources.';
  const { world } = game;
  const tile = tileAt(world, x, y);
  if (tile === TILE_WATER || tile === TILE_SAND) return 'Too close to the shore.';
  const near = nearestBuilding(game.buildings, x, y, 64);
  if (near) return 'Too close to another building.';
  const node = nearestNode(world, x, y, 24);
  if (node) return 'Something grows there.';
  payCost(game.inv, COSTS[kind]);
  game.buildings.push(createBuilding(kind, x, y));
  game.built += 1;
  sfx(game, 'build');
  return null;
}

/** What the E key does right now: gather, cook, or refuel — the nearest one wins. */
export function contextAt(game) {
  const { player, world } = game;
  const fire = nearestCampfire(game.buildings, player.x, player.y, 95);
  if (fire && fire.lit && game.inv.meat > 0) return { action: 'cook', target: fire };
  if (fire && !fire.lit && game.inv.wood >= CAMPFIRE_REFUEL_WOOD) return { action: 'refuel', target: fire };
  const node = nearestNode(world, player.x, player.y, GATHER_RANGE);
  if (node) return { action: 'gather', target: node };
  return null;
}

function doCook(game, fire) {
  game.inv.meat -= 1;
  game.inv.cooked += 1;
  sfx(game, 'cook');
  say(game, 'Roasted meat over the fire. (+1 cooked meat)');
}

function doRefuel(game, fire) {
  game.inv.wood -= CAMPFIRE_REFUEL_WOOD;
  fire.fuel = CAMPFIRE_FUEL;
  fire.lit = true;
  sfx(game, 'build');
  say(game, 'Campfire refuelled.');
}

/**
 * One fixed step. `controls` carries the frame's input: move {x,y}, aim {x,y} in world
 * coordinates, and edge flags confirm, interact, interactHeld, use, build, craft, digit.
 */
export function stepGame(game, controls, dt) {
  if (game.over) return EVENT_NONE;
  let events = EVENT_NONE;
  const { player, world } = game;

  // The clock: new days, dusk warnings, and the wolves that come with the dark.
  const nightNow = isNight(game.clock);
  if (advanceClock(game.clock, dt)) {
    game.day += 1;
    events |= EVENT_DAY;
    say(game, `Day ${game.day} — the island wakes.`);
    sfx(game, 'day');
  }
  if (nightNow && !game.wasNight) {
    const count = Math.min(2 + game.day, 6);
    const spawned = spawnWolves(game, count);
    if (spawned > 0) {
      say(game, 'Night falls — wolves approach! Get to the fire!');
      sfx(game, 'howl');
    }
  }
  if (!nightNow && game.wasNight) {
    for (const wolf of game.wolves) {
      wolf.leaving = true;
      wolf.dir = Math.atan2(wolf.y - player.y, wolf.x - player.x);
    }
    say(game, 'Dawn breaks. The wolves slip away.');
  }
  game.wasNight = nightNow;

  // Movement and the axe.
  movePlayer(player, world, game.buildings, controls.move.x, controls.move.y, dt);
  tickPlayer(player, dt);
  if (controls.confirm) {
    player.dir = Math.atan2(controls.aim.y - player.y, controls.aim.x - player.x);
    const hit = tryAttack(player, game.wolves);
    if (hit.length > 0) {
      sfx(game, 'swing');
      for (const wolf of hit) {
        if (damageWolf(wolf, 12)) {
          const index = game.wolves.indexOf(wolf);
          if (index !== -1) game.wolves.splice(index, 1);
          game.wolvesKilled += 1;
          addItems(game.inv, { meat: 2 });
          say(game, 'Wolf down! (+2 meat)');
          sfx(game, 'die');
        }
      }
    }
  }

  // Hunger, starvation, and the healing warmth of fire and shelter.
  const nearFire = nearestCampfire(game.buildings, player.x, player.y, CAMPFIRE_WARMTH);
  const litFire = nearFire && nearFire.lit ? nearFire : null;
  const nearShelter = game.buildings.some(
    (b) => b.kind === 'shelter' && Math.hypot(b.x - player.x, b.y - player.y) < SHELTER_HEAL,
  );
  player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN * (litFire ? 0.5 : 1) * dt);
  if (player.hunger <= 0) player.health = Math.max(0, player.health - STARVE_DPS * dt);
  if (litFire) player.health = Math.min(100, player.health + CAMPFIRE_HEAL_RATE * dt);
  if (nearShelter) player.health = Math.min(100, player.health + SHELTER_HEAL_RATE * dt);

  // The E key: gather while held, cook or refuel on a press.
  const context = contextAt(game);
  game.contextAction = context ? context.action : null;
  game.contextTarget = context ? context.target : null;
  if (controls.interact && context && context.action === 'cook') doCook(game, context.target);
  else if (controls.interact && context && context.action === 'refuel') doRefuel(game, context.target);
  if (controls.interactHeld && context && context.action === 'gather') {
    const result = gatherStep(player, context.target, dt);
    if (result === 'hit') sfx(game, 'chop');
    if (result === 'done') {
      const yieldItems = NODE_YIELD[context.target.kind];
      addItems(game.inv, yieldItems);
      game.gathered += 1;
      // Berry bushes grow back after a while, so food never runs out for good.
      if (context.target.kind === 'bush') {
        game.regrow.push({ kind: 'bush', x: context.target.x, y: context.target.y, t: 90 });
      }
      removeNode(world, context.target);
      player.gatherTarget = null;
      const gained = Object.entries(yieldItems).map(([k, v]) => `+${v} ${k}`).join(', ');
      say(game, `Gathered ${gained}.`);
      sfx(game, 'pickup');
    }
  } else if (!controls.interactHeld) {
    player.gatherT = 0;
  }

  // Eat, craft a torch, open the build menu.
  if (controls.use) {
    const message = useSelected(player, game.inv);
    if (message) say(game, message);
    if (message && message.startsWith('Ate')) sfx(game, 'eat');
  }
  if (controls.craft) {
    if (craftTorch(game.inv)) {
      say(game, 'Crafted a torch. (press 4 to hold it)');
      sfx(game, 'build');
    } else say(game, 'A torch needs 1 wood + 1 fiber.');
  }
  if (controls.build) game.buildMenu = !game.buildMenu;
  if (controls.digit >= 0 && controls.digit <= 3) {
    if (game.buildMenu) game.buildChoice = BUILD_ORDER[controls.digit];
    else player.selected = controls.digit;
  }
  if (game.buildMenu && controls.click) {
    const message = placeBuilding(game, game.buildChoice, controls.click.x, controls.click.y);
    if (message) say(game, message);
    else say(game, `Built a ${game.buildChoice}.`);
  }

  // Wolves, spikes, and burning fuel.
  updateWolves(game, dt);
  const spiked = spikesDamage(game.buildings, game.wolves, dt);
  for (const wolf of spiked) {
    if (wolf.hp <= 0) {
      const index = game.wolves.indexOf(wolf);
      if (index !== -1) game.wolves.splice(index, 1);
      game.wolvesKilled += 1;
      addItems(game.inv, { meat: 2 });
      say(game, 'A wolf died on the spikes! (+2 meat)');
    }
  }
  updateBuildings(game.buildings, dt);
  // Harvested berry bushes grow back where they stood.
  for (let i = game.regrow.length - 1; i >= 0; i -= 1) {
    const r = game.regrow[i];
    r.t -= dt;
    if (r.t <= 0) {
      world.nodes.push({
        id: world.nextNodeId, kind: r.kind, x: r.x, y: r.y,
        hp: NODE_HP[r.kind], maxHp: NODE_HP[r.kind], radius: 16, shake: 0, phase: game.rng() * Math.PI * 2,
      });
      world.nextNodeId += 1;
      game.regrow.splice(i, 1);
    }
  }
  for (const b of game.buildings) {
    if (b.kind === 'campfire' && !b.lit && b.fuel === 0 && !b.announcedOut) {
      b.announcedOut = true;
      say(game, 'The campfire went out! Refuel it with 2 wood.');
    }
    if (b.kind === 'campfire' && b.lit) b.announcedOut = false;
  }

  // Messages fade.
  for (let i = game.messages.length - 1; i >= 0; i -= 1) {
    game.messages[i].t -= dt;
    if (game.messages[i].t <= 0) game.messages.splice(i, 1);
  }

  if (player.health <= 0) {
    game.over = true;
    events |= EVENT_OVER;
  }
  return events;
}
