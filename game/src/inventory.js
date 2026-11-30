// The castaway's pack: counts of everything gathered, and what it can pay for.
export function createInventory() {
  return { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0, cooked: 0, torch: 0 };
}

export function addItems(inv, items) {
  for (const key of Object.keys(items)) {
    inv[key] = (inv[key] ?? 0) + items[key];
  }
}

export function canAfford(inv, cost) {
  return Object.keys(cost).every((key) => (inv[key] ?? 0) >= cost[key]);
}

export function payCost(inv, cost) {
  for (const key of Object.keys(cost)) inv[key] -= cost[key];
}

/** A torch is 1 wood + 1 fiber, wrapped and lit: it widens the light at night. */
export function craftTorch(inv) {
  if (inv.wood < 1 || inv.fiber < 1) return false;
  inv.wood -= 1;
  inv.fiber -= 1;
  inv.torch += 1;
  return true;
}

export function totalCarried(inv) {
  return inv.wood + inv.stone + inv.berry + inv.fiber + inv.meat + inv.cooked + inv.torch;
}
