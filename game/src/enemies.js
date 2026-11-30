// The wolves: they come out at night, hunt the castaway, and leave meat behind.
import { WOLF_ATTACK_COOLDOWN, WOLF_ATTACK_RANGE, WOLF_DAMAGE, WOLF_HP, WOLF_SPEED } from './config.js';
import { blocksMovement } from './buildings.js';
import { isWalkable } from './world.js';

export function createWolf(x, y) {
  return {
    x, y,
    hp: WOLF_HP,
    maxHp: WOLF_HP,
    attackCd: 0,
    flash: 0,
    leaving: false,
    leaveT: 0,
    dir: 0,
    stepPhase: Math.random() * Math.PI * 2,
  };
}

/** Spawn wolves at walkable ground a little way from the player. */
export function spawnWolves(game, count) {
  const { world, player, rng } = game;
  let spawned = 0;
  let guard = 0;
  while (spawned < count && guard < 120) {
    guard += 1;
    const angle = rng() * Math.PI * 2;
    const dist = 420 + rng() * 260;
    const x = player.x + Math.cos(angle) * dist;
    const y = player.y + Math.sin(angle) * dist;
    if (!isWalkable(world, x, y)) continue;
    game.wolves.push(createWolf(x, y));
    spawned += 1;
  }
  return spawned;
}

export function updateWolves(game, dt) {
  const { world, buildings, player, wolves } = game;
  for (let i = wolves.length - 1; i >= 0; i -= 1) {
    const wolf = wolves[i];
    if (wolf.flash > 0) wolf.flash -= dt;
    if (wolf.attackCd > 0) wolf.attackCd -= dt;
    if (wolf.leaving) {
      wolf.leaveT += dt;
      // At dawn the wolves slip back into the forest and fade out.
      wolf.x += Math.cos(wolf.dir) * WOLF_SPEED * 0.6 * dt;
      wolf.y += Math.sin(wolf.dir) * WOLF_SPEED * 0.6 * dt;
      if (wolf.leaveT > 2) wolves.splice(i, 1);
      continue;
    }
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy);
    wolf.dir = Math.atan2(dy, dx);
    wolf.stepPhase += dt * 10;
    if (dist > WOLF_ATTACK_RANGE) {
      const nx = wolf.x + (dx / dist) * WOLF_SPEED * dt;
      const ny = wolf.y + (dy / dist) * WOLF_SPEED * dt;
      if (isWalkable(world, nx, wolf.y) && !blocksMovement(buildings, nx, wolf.y, 14)) wolf.x = nx;
      if (isWalkable(world, wolf.x, ny) && !blocksMovement(buildings, wolf.x, ny, 14)) wolf.y = ny;
    } else if (wolf.attackCd <= 0 && player.invulnerable <= 0) {
      wolf.attackCd = WOLF_ATTACK_COOLDOWN;
      player.health = Math.max(0, player.health - WOLF_DAMAGE);
      player.invulnerable = 0.7;
      game.onPlayerHurt(`A wolf bit you! (-${WOLF_DAMAGE} health)`);
    }
  }
}

/** A wolf hit by the axe takes 12 damage; returns true when it dies. */
export function damageWolf(wolf, amount) {
  wolf.hp -= amount;
  wolf.flash = 0.15;
  return wolf.hp <= 0;
}
