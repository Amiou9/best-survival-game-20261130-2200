// Drawing only: the game's state and the current screen in, pixels out. The playfield is a
// fixed 1280x720 canvas; the camera follows the castaway across the island. At night a
// darkness layer covers the world, cut open around the player, the torch and every lit fire.
import { CAMPFIRE_LIGHT, CAMPFIRE_WARMTH, COSTS, HOTBAR, TILE, VIEW_H, VIEW_W } from './config.js';
import { daylightAt, phaseName } from './daynight.js';
import { TILE_FOREST, TILE_GRASS, TILE_SAND, TILE_WATER, tileAt } from './world.js';
import { BUILDING_RADIUS } from './buildings.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };
const TILE_COLORS = {
  [TILE_WATER]: ['#2b6cb0', '#2f74bb'],
  [TILE_SAND]: ['#e2c98f', '#dcc184'],
  [TILE_GRASS]: ['#69a84f', '#5f9c46'],
  [TILE_FOREST]: ['#4e7d3a', '#477235'],
};

function barColor(value) {
  if (value > 50) return '#58b368';
  if (value > 25) return '#e8a33d';
  return '#d64545';
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const light = document.createElement('canvas');
  light.width = VIEW_W;
  light.height = VIEW_H;
  const lightCtx = light.getContext('2d');
  const fonts = new Map();

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function cameraFor(game) {
    const p = game.player;
    const maxX = Math.max(0, game.world.width - VIEW_W);
    const maxY = Math.max(0, game.world.height - VIEW_H);
    return {
      x: Math.min(maxX, Math.max(0, p.x - VIEW_W / 2)),
      y: Math.min(maxY, Math.max(0, p.y - VIEW_H / 2)),
    };
  }

  function toWorld(cam, sx, sy) {
    return { x: sx + cam.x, y: sy + cam.y };
  }

  function drawTiles(game, cam) {
    const { world } = game;
    const x0 = Math.max(0, Math.floor(cam.x / TILE));
    const y0 = Math.max(0, Math.floor(cam.y / TILE));
    const x1 = Math.min(world.cols - 1, Math.ceil((cam.x + VIEW_W) / TILE));
    const y1 = Math.min(world.rows - 1, Math.ceil((cam.y + VIEW_H) / TILE));
    const time = game.clock.time;
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        const tile = world.tiles[ty * world.cols + tx];
        const shade = world.shade[ty * world.cols + tx];
        let color = TILE_COLORS[tile][0];
        if (tile === TILE_WATER) {
          const wave = Math.sin(time * 1.4 + tx * 0.7 + ty * 0.9) > 0 ? 1 : 0;
          color = TILE_COLORS[tile][wave];
        } else if (shade > 0.07) {
          color = TILE_COLORS[tile][1];
        }
        context.fillStyle = color;
        context.fillRect(tx * TILE - cam.x, ty * TILE - cam.y, TILE + 1, TILE + 1);
      }
    }
  }

  function drawNode(game, cam, node) {
    const x = node.x - cam.x;
    const y = node.y - cam.y;
    const shakeX = node.shake > 0 ? Math.sin(node.shake * 40) * 2 : 0;
    const sway = Math.sin(game.clock.time * 1.2 + node.phase) * 2;
    if (node.kind === 'tree') {
      context.fillStyle = '#6b4a2b';
      context.fillRect(x - 5 + shakeX, y - 6, 10, 26);
      context.fillStyle = '#2f6b2a';
      context.beginPath(); context.arc(x - 12 + shakeX, y - 16, 17, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#3a7d33';
      context.beginPath(); context.arc(x + 11 + shakeX, y - 14, 15, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#438a39';
      context.beginPath(); context.arc(x + shakeX, y - 30, 16, 0, Math.PI * 2); context.fill();
    } else if (node.kind === 'rock') {
      context.fillStyle = '#7c818c';
      context.beginPath();
      context.moveTo(x - 20 + shakeX, y + 10);
      context.lineTo(x - 12 + shakeX, y - 14);
      context.lineTo(x + 8 + shakeX, y - 18);
      context.lineTo(x + 20 + shakeX, y + 4);
      context.lineTo(x + 12 + shakeX, y + 12);
      context.closePath(); context.fill();
      context.fillStyle = '#9aa0ab';
      context.beginPath(); context.arc(x - 4 + shakeX, y - 8, 7, 0, Math.PI * 2); context.fill();
    } else if (node.kind === 'bush') {
      context.fillStyle = '#3f7d33';
      context.beginPath(); context.arc(x - 9 + shakeX, y + 2, 11, 0, Math.PI * 2); context.fill();
      context.beginPath(); context.arc(x + 9 + shakeX, y + 3, 10, 0, Math.PI * 2); context.fill();
      context.beginPath(); context.arc(x + shakeX, y - 8, 11, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#d64545';
      for (const [bx, by] of [[-8, -2], [6, -6], [0, 4], [11, 4]]) {
        context.beginPath(); context.arc(x + bx + shakeX, y + by, 3, 0, Math.PI * 2); context.fill();
      }
    } else {
      context.strokeStyle = '#a8b545';
      context.lineWidth = 3;
      for (const [ox, lean] of [[-8, -4], [-2, 2], [4, -3], [9, 3]]) {
        context.beginPath();
        context.moveTo(x + ox, y + 8);
        context.quadraticCurveTo(x + ox + lean + sway, y - 4, x + ox + lean * 2 + sway, y - 14);
        context.stroke();
      }
    }
    if (node.hp < node.maxHp) {
      const w = 34;
      context.fillStyle = 'rgba(10,14,24,0.7)';
      context.fillRect(x - w / 2, y - 44, w, 5);
      context.fillStyle = '#ffd166';
      context.fillRect(x - w / 2, y - 44, (w * node.hp) / node.maxHp, 5);
    }
  }

  function drawBuilding(game, cam, b) {
    const x = b.x - cam.x;
    const y = b.y - cam.y;
    if (b.kind === 'campfire') {
      context.fillStyle = '#7c818c';
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        context.beginPath();
        context.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 14, 6, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = '#6b4a2b';
      context.fillRect(x - 14, y - 2, 28, 5);
      context.fillRect(x - 12, y + 3, 24, 5);
      if (b.lit) {
        const flick = Math.sin(b.flicker) * 3;
        context.fillStyle = '#ff6b35';
        context.beginPath();
        context.moveTo(x - 10, y);
        context.quadraticCurveTo(x - 6, y - 22 - flick, x, y - 30 - flick);
        context.quadraticCurveTo(x + 7, y - 20 - flick, x + 10, y);
        context.closePath(); context.fill();
        context.fillStyle = '#ffd166';
        context.beginPath();
        context.moveTo(x - 5, y);
        context.quadraticCurveTo(x - 3, y - 14, x, y - 18);
        context.quadraticCurveTo(x + 4, y - 12, x + 5, y);
        context.closePath(); context.fill();
      } else {
        context.strokeStyle = '#3a3f4a';
        context.lineWidth = 2;
        context.beginPath(); context.moveTo(x - 6, y - 8); context.lineTo(x + 6, y - 14); context.stroke();
      }
    } else if (b.kind === 'shelter') {
      context.fillStyle = '#8a6b45';
      context.beginPath();
      context.moveTo(x - 42, y + 18);
      context.lineTo(x, y - 34);
      context.lineTo(x + 42, y + 18);
      context.closePath(); context.fill();
      context.fillStyle = '#5d4630';
      context.beginPath();
      context.moveTo(x - 12, y + 18);
      context.lineTo(x, y - 8);
      context.lineTo(x + 12, y + 18);
      context.closePath(); context.fill();
    } else if (b.kind === 'wall') {
      context.fillStyle = '#7a5a34';
      context.fillRect(x - 24, y - 18, 48, 34);
      context.strokeStyle = '#5d4630';
      context.lineWidth = 2;
      for (const lx of [-12, 0, 12]) {
        context.beginPath(); context.moveTo(x + lx, y - 18); context.lineTo(x + lx, y + 16); context.stroke();
      }
      context.fillStyle = '#8a6b45';
      context.fillRect(x - 26, y - 20, 52, 5);
    } else {
      context.fillStyle = '#9a7b4f';
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.moveTo(x + i * 16 - 7, y + 12);
        context.lineTo(x + i * 16, y - 14);
        context.lineTo(x + i * 16 + 7, y + 12);
        context.closePath(); context.fill();
      }
    }
    if (b.hp < b.maxHp) {
      const w = 44;
      context.fillStyle = 'rgba(10,14,24,0.7)';
      context.fillRect(x - w / 2, y - (b.kind === 'shelter' ? 44 : 32), w, 5);
      context.fillStyle = '#ffd166';
      context.fillRect(x - w / 2, y - (b.kind === 'shelter' ? 44 : 32), (w * b.hp) / b.maxHp, 5);
    }
  }

  function drawWolf(game, cam, wolf) {
    const x = wolf.x - cam.x;
    const y = wolf.y - cam.y;
    const alpha = wolf.leaving ? Math.max(0, 1 - wolf.leaveT / 2) : 1;
    context.save();
    context.globalAlpha = alpha;
    const bob = Math.sin(wolf.stepPhase) * 2;
    context.translate(x, y + bob);
    context.rotate(wolf.dir);
    context.fillStyle = wolf.flash > 0 ? '#e8e8e8' : '#4a4a55';
    context.beginPath(); context.ellipse(0, 0, 22, 12, 0, 0, Math.PI * 2); context.fill();
    context.beginPath(); context.arc(20, 0, 10, 0, Math.PI * 2); context.fill();
    context.beginPath(); context.moveTo(14, -8); context.lineTo(18, -18); context.lineTo(22, -7); context.closePath(); context.fill();
    context.beginPath(); context.moveTo(14, 8); context.lineTo(18, 18); context.lineTo(22, 7); context.closePath(); context.fill();
    context.strokeStyle = wolf.flash > 0 ? '#e8e8e8' : '#3a3a44';
    context.lineWidth = 5;
    context.beginPath(); context.moveTo(-20, 0); context.quadraticCurveTo(-32, -6, -30, -14); context.stroke();
    context.restore();
    // Eyes face the player: red at night so the threat reads in the dark.
    const night = daylightAt(game.clock) < 0.35;
    context.fillStyle = night ? '#ff5544' : '#1c1c22';
    const ex = x + Math.cos(wolf.dir) * 24;
    const ey = y + Math.sin(wolf.dir) * 24 + bob;
    context.beginPath(); context.arc(ex - 3, ey - 4, 2.2, 0, Math.PI * 2); context.fill();
    context.beginPath(); context.arc(ex - 3, ey + 4, 2.2, 0, Math.PI * 2); context.fill();
    if (wolf.hp < wolf.maxHp) {
      const w = 36;
      context.fillStyle = 'rgba(10,14,24,0.7)';
      context.fillRect(x - w / 2, y - 30, w, 5);
      context.fillStyle = '#d64545';
      context.fillRect(x - w / 2, y - 30, (w * Math.max(0, wolf.hp)) / wolf.maxHp, 5);
    }
  }

  function drawPlayer(game, cam) {
    const p = game.player;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    if (p.invulnerable > 0 && Math.floor(p.invulnerable * 10) % 2 === 0) return; // blink while hurt
    const bob = p.moving ? Math.sin(p.stepPhase) * 2 : 0;
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath(); context.ellipse(x, y + 14, 14, 5, 0, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#2a9d8f';
    context.beginPath(); context.arc(x, y + bob, 15, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#f2c89b';
    context.beginPath(); context.arc(x, y - 4 + bob, 10, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#4a2c14';
    context.beginPath(); context.arc(x, y - 8 + bob, 10, Math.PI, Math.PI * 2); context.fill();
    // The axe, swinging when attacking.
    const swing = p.attackAnim > 0 ? (0.22 - p.attackAnim) / 0.22 : 0;
    const axeAngle = p.dir + (p.attackAnim > 0 ? -1.1 + swing * 2.2 : -0.5);
    const ax = x + Math.cos(axeAngle) * 24;
    const ay = y + Math.sin(axeAngle) * 24 + bob;
    context.strokeStyle = '#6b4a2b';
    context.lineWidth = 4;
    context.beginPath(); context.moveTo(x + Math.cos(p.dir) * 10, y + Math.sin(p.dir) * 10 + bob); context.lineTo(ax, ay); context.stroke();
    context.fillStyle = '#c8ccd4';
    context.beginPath(); context.arc(ax, ay, 6, 0, Math.PI * 2); context.fill();
    if (p.torchOut) {
      const flick = Math.sin(game.clock.time * 9) * 2;
      context.fillStyle = '#ff9f1c';
      context.beginPath(); context.arc(x + Math.cos(p.dir) * 26, y + Math.sin(p.dir) * 26 - 6 + bob + flick * 0.3, 6, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#ffd166';
      context.beginPath(); context.arc(x + Math.cos(p.dir) * 26, y + Math.sin(p.dir) * 26 - 6 + bob, 3.5, 0, Math.PI * 2); context.fill();
    }
    if (p.gatherT > 0 && game.contextTarget) {
      const t = p.gatherT / 0.45;
      context.strokeStyle = '#ffd166';
      context.lineWidth = 4;
      context.beginPath(); context.arc(x, y - 26 + bob, 12, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2); context.stroke();
    }
  }

  function drawGhost(game, cam, mouseWorld) {
    if (!game.buildMenu || !mouseWorld) return;
    const kind = game.buildChoice;
    const ok = canPlaceHere(game, mouseWorld.x, mouseWorld.y);
    const x = mouseWorld.x - cam.x;
    const y = mouseWorld.y - cam.y;
    context.save();
    context.globalAlpha = 0.55;
    context.fillStyle = ok ? '#58b368' : '#d64545';
    context.beginPath();
    context.arc(x, y, BUILDING_RADIUS[kind], 0, Math.PI * 2);
    context.fill();
    context.restore();
    text(kind, x, y - BUILDING_RADIUS[kind] - 8, 15, '#f4f1e6', 'center');
  }

  function canPlaceHere(game, x, y) {
    const tile = tileAt(game.world, x, y);
    if (tile === TILE_WATER || tile === TILE_SAND) return false;
    return true;
  }

  function drawLighting(game, cam) {
    const daylight = daylightAt(game.clock);
    if (daylight >= 0.99) return;
    const alpha = (1 - daylight) * 0.88;
    lightCtx.setTransform(1, 0, 0, 1, 0, 0);
    lightCtx.globalCompositeOperation = 'source-over';
    lightCtx.clearRect(0, 0, VIEW_W, VIEW_H);
    lightCtx.fillStyle = `rgba(5,8,24,${alpha.toFixed(3)})`;
    lightCtx.fillRect(0, 0, VIEW_W, VIEW_H);
    lightCtx.globalCompositeOperation = 'destination-out';
    const hole = (sx, sy, radius) => {
      const gradient = lightCtx.createRadialGradient(sx, sy, radius * 0.25, sx, sy, radius);
      gradient.addColorStop(0, 'rgba(0,0,0,1)');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = gradient;
      lightCtx.beginPath(); lightCtx.arc(sx, sy, radius, 0, Math.PI * 2); lightCtx.fill();
    };
    const p = game.player;
    hole(p.x - cam.x, p.y - cam.y, p.torchOut ? 300 : 185);
    for (const b of game.buildings) {
      if (b.kind === 'campfire' && b.lit) {
        hole(b.x - cam.x, b.y - cam.y, CAMPFIRE_LIGHT + Math.sin(b.flicker) * 12);
      }
    }
    context.drawImage(light, 0, 0);
  }

  function drawBar(x, y, w, h, value, color, label) {
    context.fillStyle = 'rgba(10,14,24,0.72)';
    context.fillRect(x - 6, y - 6, w + 12, h + 12);
    context.fillStyle = '#222838';
    context.fillRect(x, y, w, h);
    context.fillStyle = color;
    context.fillRect(x, y, (w * Math.max(0, value)) / 100, h);
    text(label, x + 6, y + h / 2 + 1, 13, '#f4f1e6', 'left', 'middle');
    text(String(Math.round(value)), x + w - 6, y + h / 2 + 1, 13, '#f4f1e6', 'right', 'middle');
  }

  function drawHud(game, mouseWorld) {
    const p = game.player;
    const inv = game.inv;
    // Day, phase and the sun/moon arc.
    context.fillStyle = 'rgba(10,14,24,0.72)';
    context.fillRect(14, 14, 300, 86);
    text(`Day ${game.clock.day} — ${phaseName(game.clock)}`, 26, 40, 20, '#f4f1e6', 'left');
    const arcX = 270;
    const arcY = 58;
    context.strokeStyle = '#8b93a3';
    context.lineWidth = 2;
    context.beginPath(); context.arc(arcX, arcY, 26, Math.PI, 0); context.stroke();
    const t = (game.clock.time % 180) / 180;
    const angle = Math.PI + t * Math.PI;
    const ox = arcX + Math.cos(angle) * 26;
    const oy = arcY + Math.sin(angle) * 26;
    const night = daylightAt(game.clock) < 0.35;
    context.fillStyle = night ? '#e8e4d0' : '#ffd166';
    context.beginPath(); context.arc(ox, oy, 9, 0, Math.PI * 2); context.fill();
    drawBar(26, 48, 210, 16, p.health, barColor(p.health), 'HP');
    drawBar(26, 74, 210, 16, p.hunger, barColor(p.hunger), 'FOOD');
    // Inventory counts, top right.
    const items = [
      ['wood', '#8a6b45', inv.wood],
      ['stone', '#9aa0ab', inv.stone],
      ['berry', '#d64545', inv.berry],
      ['fiber', '#a8b545', inv.fiber],
      ['meat', '#e88ca0', inv.meat],
      ['cooked', '#b07a3e', inv.cooked],
      ['torch', '#ffd166', inv.torch],
    ];
    let ix = VIEW_W - 14;
    context.textBaseline = 'middle';
    for (let i = items.length - 1; i >= 0; i -= 1) {
      const [name, color, count] = items[i];
      const label = `${name} ${count}`;
      const w = 16 + context.measureText(label).width + 34;
      ix -= w + 6;
      context.fillStyle = 'rgba(10,14,24,0.72)';
      context.fillRect(ix, 14, w, 30);
      context.fillStyle = color;
      context.fillRect(ix + 8, 24, 12, 10);
      text(label, ix + 26, 30, 14, '#f4f1e6', 'left', 'middle');
    }
    // Hotbar, bottom centre.
    const slotW = 64;
    const totalW = HOTBAR.length * slotW + (HOTBAR.length - 1) * 8;
    let hx = (VIEW_W - totalW) / 2;
    const hy = VIEW_H - 78;
    const counts = { axe: '—', berry: inv.berry, meat: inv.meat + inv.cooked, torch: inv.torch };
    const labels = { axe: 'Axe', berry: 'Berry', meat: 'Meat', torch: 'Torch' };
    for (let i = 0; i < HOTBAR.length; i += 1) {
      const slot = HOTBAR[i];
      context.fillStyle = i === p.selected ? 'rgba(255,209,102,0.9)' : 'rgba(10,14,24,0.78)';
      context.fillRect(hx, hy, slotW, slotW);
      context.strokeStyle = i === p.selected ? '#ffd166' : '#3a4152';
      context.lineWidth = 2;
      context.strokeRect(hx + 1, hy + 1, slotW - 2, slotW - 2);
      text(labels[slot], hx + slotW / 2, hy + 22, 13, '#f4f1e6', 'center');
      text(String(counts[slot]), hx + slotW / 2, hy + 44, 16, '#ffd166', 'center');
      text(String(i + 1), hx + 8, hy + 12, 11, '#8b93a3', 'left');
      hx += slotW + 8;
    }
    // What E does right now.
    if (game.contextAction) {
      const label = game.contextAction === 'gather' ? `E — ${gatherLabel(game.contextTarget)}`
        : game.contextAction === 'cook' ? 'E — Roast meat'
        : 'E — Refuel campfire';
      text(label, VIEW_W / 2, hy - 16, 17, '#ffd166', 'center');
    } else if (!game.buildMenu) {
      text('WASD move · E gather · B build · Q eat · Space attack', VIEW_W / 2, hy - 16, 14, '#c9cdd6', 'center');
    }
    // Messages, fading under the top bar.
    let my = 118;
    for (const m of game.messages) {
      context.globalAlpha = Math.min(1, m.t);
      text(m.text, VIEW_W / 2, my, 17, '#f4f1e6', 'center');
      context.globalAlpha = 1;
      my += 24;
    }
    // Build menu.
    if (game.buildMenu) {
      const options = [
        ['campfire', 'Campfire — light, warmth, roast meat'],
        ['shelter', 'Shelter — heal nearby'],
        ['wall', 'Wooden wall — blocks wolves'],
        ['spikes', 'Spikes — wound wolves'],
      ];
      const bw = 400;
      const bx = VIEW_W - bw - 16;
      let by = 120;
      context.fillStyle = 'rgba(10,14,24,0.85)';
      context.fillRect(bx, by, bw, 30 + options.length * 34);
      text('Build  (1-4, click to place, B to close)', bx + 14, by + 20, 15, '#ffd166', 'left');
      by += 30;
      for (let i = 0; i < options.length; i += 1) {
        const [kind, desc] = options[i];
        const cost = Object.entries(COSTS[kind]).map(([k, v]) => `${v} ${k}`).join(' + ');
        const afford = Object.entries(COSTS[kind]).every(([k, v]) => inv[k] >= v);
        if (game.buildChoice === kind) {
          context.fillStyle = 'rgba(255,209,102,0.25)';
          context.fillRect(bx + 6, by + 2, bw - 12, 30);
        }
        text(`${i + 1}. ${desc}`, bx + 14, by + 21, 14, afford ? '#f4f1e6' : '#8b93a3', 'left');
        text(cost, bx + bw - 14, by + 21, 13, afford ? '#ffd166' : '#8b93a3', 'right');
        by += 34;
      }
    }
  }

  function gatherLabel(node) {
    if (!node) return 'Gather';
    if (node.kind === 'tree') return 'Chop tree';
    if (node.kind === 'rock') return 'Mine rock';
    if (node.kind === 'bush') return 'Pick berries';
    return 'Gather fiber';
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (VIEW_W - PANEL.width) / 2;
    const y = (VIEW_H - height) / 2;
    context.fillStyle = 'rgba(16,20,32,0.92)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = '#ffd166';
    context.lineWidth = 2;
    context.strokeRect(x + 2, y + 2, PANEL.width - 4, height - 4);
    text(title, VIEW_W / 2, y + 78, 46, '#ffd166', 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], VIEW_W / 2, y + PANEL.top + index * PANEL.line, 20, '#c9cdd6', 'center');
    }
    text(prompt, VIEW_W / 2, y + height - 38, 22, '#f4f1e6', 'center');
  }

  /** Paint one frame: the island, then the HUD or a panel for the screen the game is on. */
  function draw(game, screen, best, mouseWorld) {
    const cam = cameraFor(game);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#0b0e18';
    context.fillRect(0, 0, VIEW_W, VIEW_H);
    context.save();
    context.beginPath();
    context.rect(0, 0, VIEW_W, VIEW_H);
    context.clip();
    drawTiles(game, cam);
    for (const node of game.world.nodes) drawNode(game, cam, node);
    for (const b of game.buildings) drawBuilding(game, cam, b);
    for (const wolf of game.wolves) drawWolf(game, cam, wolf);
    drawPlayer(game, cam);
    drawGhost(game, cam, mouseWorld);
    context.restore();
    drawLighting(game, cam);
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBER ISLE', [
        'Washed up on a strange island. Survive it.',
        'Gather wood, stone and berries by day.',
        'Build a campfire and a shelter before dark.',
        'At night the wolves come out. Do not be caught hungry.',
        `Best so far: ${best} day${best === 1 ? '' : 's'}.`,
      ], 'Press Space or click to begin');
      return;
    }
    drawHud(game, mouseWorld);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The island waits for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawPanel('You did not survive', [
        `You lasted ${game.clock.day} day${game.clock.day === 1 ? '' : 's'} on Ember Isle.`,
        `${game.wolvesKilled} wolves defeated · ${game.gathered} harvests · ${game.built} things built.`,
        `Best so far: ${best} day${best === 1 ? '' : 's'}.`,
      ], 'Press Space or click to try again');
    }
  }

  return { draw, cameraFor, toWorld };
}
