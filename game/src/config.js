// Ember Isle — every number the game balances on, in one place.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TILE = 48;
export const WORLD_COLS = 50;
export const WORLD_ROWS = 38;
export const STEP = 1 / 60;
export const DAY_LENGTH = 180; // seconds per full day/night cycle
export const DAY_FRACTION = 0.55; // share of the cycle that is full daylight
export const DUSK_FRACTION = 0.12; // share spent fading into night
export const PLAYER_SPEED = 178;
export const PLAYER_RADIUS = 15;
export const GATHER_RANGE = 80;
export const GATHER_TIME = 0.45; // seconds of work per hit on a node
export const ATTACK_RANGE = 78;
export const ATTACK_ARC = Math.PI * 0.75;
export const ATTACK_COOLDOWN = 0.38;
export const HUNGER_DRAIN = 100 / 260; // hunger points lost per second
export const STARVE_DPS = 2.5;
export const CAMPFIRE_LIGHT = 260;
export const CAMPFIRE_WARMTH = 215;
export const CAMPFIRE_FUEL = 150; // seconds of burn per refuel
export const CAMPFIRE_REFUEL_WOOD = 2;
export const SHELTER_HEAL = 220; // radius inside which the shelter heals
export const SHELTER_HEAL_RATE = 4; // health per second near a shelter
export const CAMPFIRE_HEAL_RATE = 2; // health per second near a lit campfire
export const WOLF_HP = 30;
export const WOLF_SPEED = 134;
export const WOLF_DAMAGE = 8;
export const WOLF_ATTACK_RANGE = 34;
export const WOLF_ATTACK_COOLDOWN = 1.0;
export const BEST_KEY = 'ember-isle-best-days';
// What each build costs, in inventory items.
export const COSTS = {
  campfire: { wood: 5, stone: 3 },
  shelter: { wood: 8, fiber: 4 },
  wall: { wood: 3 },
  spikes: { wood: 2, stone: 1 },
};
// What each resource node gives when its hits run out.
export const NODE_YIELD = {
  tree: { wood: 3 },
  rock: { stone: 3 },
  bush: { berry: 2, fiber: 1 },
  fiber: { fiber: 2 },
};
export const NODE_HP = { tree: 3, rock: 4, bush: 2, fiber: 1 };
// Hotbar slots, in order: the axe is a tool, the rest are used from the inventory.
export const HOTBAR = ['axe', 'berry', 'meat', 'torch'];
