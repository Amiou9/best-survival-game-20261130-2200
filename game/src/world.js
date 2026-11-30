// The island itself: terrain tiles and the resource nodes that grow on them.
// Terrain codes: 0 water, 1 sand, 2 grass, 3 forest floor.
import { TILE, WORLD_COLS, WORLD_ROWS, NODE_HP } from './config.js';
import { chance, range } from './random.js';

export const TILE_WATER = 0;
export const TILE_SAND = 1;
export const TILE_GRASS = 2;
export const TILE_FOREST = 3;

const NODE_COUNTS = { tree: 26, rock: 14, bush: 12, fiber: 10 };
const NODE_RADIUS = { tree: 20, rock: 22, bush: 16, fiber: 12 };

export function createWorld(rng) {
  const cols = WORLD_COLS;
  const rows = WORLD_ROWS;
  const tiles = new Uint8Array(cols * rows);
  const shade = new Float32Array(cols * rows);
  const cx = cols / 2;
  const cy = rows / 2;
  // A few forest patches: random centres, tiles near one grow trees.
  const patches = [];
  for (let i = 0; i < 7; i += 1) {
    patches.push({ x: range(rng, 6, cols - 6), y: range(rng, 5, rows - 5), r: range(rng, 3.5, 6.5) });
  }
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const dx = (x - cx) / (cols / 2);
      const dy = (y - cy) / (rows / 2);
      const d = Math.sqrt(dx * dx + dy * dy) + (rng() - 0.5) * 0.12;
      let tile = TILE_GRASS;
      if (d > 1.0) tile = TILE_WATER;
      else if (d > 0.88) tile = TILE_SAND;
      else {
        for (const p of patches) {
          const pdx = x - p.x;
          const pdy = y - p.y;
          if (pdx * pdx + pdy * pdy < p.r * p.r) { tile = TILE_FOREST; break; }
        }
      }
      tiles[y * cols + x] = tile;
      shade[y * cols + x] = rng() * 0.14;
    }
  }
  const world = {
    cols,
    rows,
    width: cols * TILE,
    height: rows * TILE,
    tiles,
    shade,
    nodes: [],
    spawn: { x: (cx + 2) * TILE, y: cy * TILE },
    nextNodeId: 1,
  };
  // Scatter the resource nodes on walkable ground, clear of the spawn clearing.
  for (const kind of Object.keys(NODE_COUNTS)) {
    let placed = 0;
    let guard = 0;
    while (placed < NODE_COUNTS[kind] && guard < 400) {
      guard += 1;
      const x = range(rng, TILE * 2, world.width - TILE * 2);
      const y = range(rng, TILE * 2, world.height - TILE * 2);
      const tile = tileAt(world, x, y);
      if (tile === TILE_WATER || tile === TILE_SAND) continue;
      if (kind === 'tree' && tile !== TILE_FOREST && !chance(rng, 0.25)) continue;
      if (kind !== 'tree' && tile === TILE_FOREST && !chance(rng, 0.3)) continue;
      const dx = x - world.spawn.x;
      const dy = y - world.spawn.y;
      if (dx * dx + dy * dy < 130 * 130) continue;
      let crowded = false;
      for (const n of world.nodes) {
        const nx = n.x - x;
        const ny = n.y - y;
        if (nx * nx + ny * ny < 70 * 70) { crowded = true; break; }
      }
      if (crowded) continue;
      world.nodes.push({
        id: world.nextNodeId,
        kind,
        x,
        y,
        hp: NODE_HP[kind],
        maxHp: NODE_HP[kind],
        radius: NODE_RADIUS[kind],
        shake: 0,
        phase: rng() * Math.PI * 2,
      });
      world.nextNodeId += 1;
      placed += 1;
    }
  }
  // A berry bush, a tree and a fiber tuft near the spawn, so the first minutes teach
  // gathering — kept clear of the camp spots the screenshot scenes build on.
  const near = [
    { kind: 'bush', dx: 180, dy: 10 },
    { kind: 'tree', dx: -180, dy: -30 },
    { kind: 'fiber', dx: -20, dy: -180 },
  ];
  for (const n of near) {
    world.nodes.push({
      id: world.nextNodeId,
      kind: n.kind,
      x: world.spawn.x + n.dx,
      y: world.spawn.y + n.dy,
      hp: NODE_HP[n.kind],
      maxHp: NODE_HP[n.kind],
      radius: NODE_RADIUS[n.kind],
      shake: 0,
      phase: rng() * Math.PI * 2,
    });
    world.nextNodeId += 1;
  }
  return world;
}

export function tileAt(world, x, y) {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= world.cols || ty >= world.rows) return TILE_WATER;
  return world.tiles[ty * world.cols + tx];
}

export function isWalkable(world, x, y) {
  return tileAt(world, x, y) !== TILE_WATER;
}

export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const node of world.nodes) {
    const dx = node.x - x;
    const dy = node.y - y;
    const d = Math.sqrt(dx * dx + dy * dy) - node.radius;
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

export function removeNode(world, node) {
  const index = world.nodes.indexOf(node);
  if (index !== -1) world.nodes.splice(index, 1);
}

// A clear patch of ground near a point, for placing the first campfire.
export function clearingNear(world, x, y) {
  return isWalkable(world, x, y) && tileAt(world, x, y) !== TILE_SAND;
}
