// The castaway: movement, the axe swing, gathering, and eating.
import {
  ATTACK_ARC, ATTACK_COOLDOWN, ATTACK_RANGE, GATHER_TIME, HOTBAR, PLAYER_RADIUS, PLAYER_SPEED,
} from './config.js';
import { isWalkable } from './world.js';
import { blocksMovement } from './buildings.js';

export function createPlayer(x, y) {
  return {
    x, y,
    dir: -Math.PI / 2, // facing up the screen
    moving: false,
    health: 100,
    hunger: 100,
    attackCd: 0,
    attackAnim: 0,
    gatherT: 0,
    gatherTarget: null,
    selected: 0, // hotbar index
    invulnerable: 0,
    torchOut: false,
    stepPhase: 0,
  };
}

/** Move with axis-separated collision: water and walls stop the player. */
export function movePlayer(player, world, buildings, dx, dy, dt) {
  const length = Math.hypot(dx, dy);
  if (length < 0.001) {
    player.moving = false;
    return;
  }
  const nx = dx / length;
  const ny = dy / length;
  player.dir = Math.atan2(ny, nx);
  player.moving = true;
  player.stepPhase += dt * 9;
  const speed = PLAYER_SPEED * dt;
  const tryX = player.x + nx * speed;
  if (canStand(world, buildings, tryX, player.y)) player.x = tryX;
  const tryY = player.y + ny * speed;
  if (canStand(world, buildings, player.x, tryY)) player.y = tryY;
}

function canStand(world, buildings, x, y) {
  const r = PLAYER_RADIUS;
  if (!isWalkable(world, x - r, y - r) || !isWalkable(world, x + r, y - r)
    || !isWalkable(world, x - r, y + r) || !isWalkable(world, x + r, y + r)) return false;
  return !blocksMovement(buildings, x, y, r);
}

/** Swing the axe at the wolves in front of the player; returns the wolves hit. */
export function tryAttack(player, wolves) {
  if (player.attackCd > 0) return [];
  player.attackCd = ATTACK_COOLDOWN;
  player.attackAnim = 0.22;
  const hit = [];
  for (const wolf of wolves) {
    const dx = wolf.x - player.x;
    const dy = wolf.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > ATTACK_RANGE + 18) continue;
    let angle = Math.atan2(dy, dx) - player.dir;
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    if (Math.abs(angle) < ATTACK_ARC / 2) hit.push(wolf);
  }
  return hit;
}

/** Work on a resource node for one step; returns 'done' when the node is spent. */
export function gatherStep(player, node, dt) {
  player.gatherT += dt;
  node.shake = 0.25;
  if (player.gatherT >= GATHER_TIME) {
    player.gatherT = 0;
    node.hp -= 1;
    return node.hp <= 0 ? 'done' : 'hit';
  }
  return 'working';
}

/** Use the selected hotbar slot; returns a message for the HUD, or null. */
export function useSelected(player, inv) {
  const slot = HOTBAR[player.selected];
  if (slot === 'axe') return 'The axe is for chopping and fighting.';
  if (slot === 'berry') {
    if (inv.berry < 1) return 'No berries left.';
    inv.berry -= 1;
    player.hunger = Math.min(100, player.hunger + 30);
    return 'Ate a berry. (+30 hunger)';
  }
  if (slot === 'meat') {
    if (inv.meat < 1 && inv.cooked < 1) return 'No meat left.';
    if (inv.cooked > 0) {
      inv.cooked -= 1;
      player.hunger = Math.min(100, player.hunger + 45);
      player.health = Math.min(100, player.health + 5);
      return 'Ate roasted meat. (+45 hunger, +5 health)';
    }
    inv.meat -= 1;
    player.hunger = Math.min(100, player.hunger + 12);
    player.health = Math.max(0, player.health - 3);
    return 'Ate raw meat. (+12 hunger, -3 health — cook it next time)';
  }
  if (slot === 'torch') {
    if (inv.torch < 1) return 'No torch. Craft one: 1 wood + 1 fiber (press T).';
    player.torchOut = !player.torchOut;
    return player.torchOut ? 'Torch lit.' : 'Torch put away.';
  }
  return null;
}

export function tickPlayer(player, dt) {
  if (player.attackCd > 0) player.attackCd -= dt;
  if (player.attackAnim > 0) player.attackAnim -= dt;
  if (player.invulnerable > 0) player.invulnerable -= dt;
}
