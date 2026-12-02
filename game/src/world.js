// The garden's state and every verb the player can perform on it. One tile is
// acted on per input: the tool decides what happens (till, water, plant,
// harvest), and the world records gold, score, seed pouch and basket.

import {
  CROPS, GRID, TOOLS, WATER_MAX, START_GOLD, COMBO_WINDOW, COMBO_MULT_MAX,
} from './config.js';
import { makeGrid, plant, water, isMature } from './crops.js';

export function createWorld(seed, audio, particles) {
  return {
    seed,
    screen: 'title',
    grid: makeGrid(),
    calendar: null,
    crow: null,
    gold: START_GOLD,
    score: 0,
    water: WATER_MAX,
    waterMax: WATER_MAX,
    tool: 0,                     // index into TOOLS
    cursor: { x: 2, y: 1 },      // tile cursor
    combo: { count: 0, timer: 0, lastTile: -1 },
    basket: Object.fromEntries(CROPS.map((c) => [c.key, 0])),
    sown: Object.fromEntries(CROPS.map((c) => [c.key, 0])),
    stats: { harvested: 0, planted: 0, watered: 0, tilled: 0, shooed: 0, wilted: 0 },
    audio, particles,
    paused: false,
    time: 0,
    hint: '',
  };
}

const tileOf = (world) => world.grid[world.cursor.y * GRID.cols + world.cursor.x];
const centre = (tile) => ({ x: 268 + tile.x * 108 + 54, y: 150 + tile.y * 108 + 54 });

export function act(world, tileIndex = null, toolOverride = null) {
  const tool = toolOverride ?? TOOLS[world.tool];
  const tile = tileIndex === null ? tileOf(world) : world.grid[tileIndex];
  if (!tile) return false;
  const p = world.particles;
  const c = centre(tile);

  // A crow on this bed can always be shooed, whatever is in hand.
  if (world.crow && world.grid[world.crow.tile] === tile) {
    world.crow.flying = 0.001;
    world.audio.shoo();
    p.spawn(c.x, c.y - 20, 'feather', 10, { spread: 90, life: 0.9 });
    p.float(c.x, c.y - 50, 'shoo!', '#2f2b33');
    world.stats.shooed++;
    world.crow = null;
    return true;
  }

  const name = tool.key;
  if (name === 'hoe') {
    if (tile.state === 'grass') {
      tile.state = 'tilled'; tile.weed = false; world.stats.tilled++;
      world.audio.dig(); p.spawn(c.x, c.y + 24, 'dirt', 10, { spread: 70 });
      return true;
    }
    if (tile.weed) {
      tile.weed = false; world.audio.pluck();
      p.spawn(c.x, c.y + 10, 'leaf', 8, { spread: 80, hue: '#8db255' });
      p.float(c.x, c.y - 30, 'weeded', '#5d8a3a');
      return true;
    }
    if (tile.state === 'wilted') {
      tile.state = 'tilled'; tile.crop = -1; world.audio.dig();
      p.spawn(c.x, c.y + 20, 'dirt', 8, { spread: 60 });
      return true;
    }
    world.hint = 'the hoe works bare grass, weeds or a withered crop';
    world.audio.deny();
    return false;
  }

  if (name === 'can') {
    if (tile.state !== 'planted' && tile.state !== 'tilled') {
      world.hint = 'water a tilled bed or a growing crop'; world.audio.deny(); return false;
    }
    if (world.water <= 0) { world.hint = 'the can is empty — refill at the well'; world.audio.deny(); return false; }
    water(tile); world.water--; world.stats.watered++;
    world.audio.splash();
    p.spawn(c.x, c.y - 14, 'drop', 12, { spread: 40, vy: -40 });
    p.float(c.x, c.y - 40, 'watered', '#4a9ecf');
    return true;
  }

  if (name.startsWith('seed')) {
    const cropIndex = Number(name.slice(4));
    const crop = CROPS[cropIndex];
    if (tile.state !== 'tilled' || tile.crop >= 0) {
      world.hint = 'plant seeds in a tilled, empty bed'; world.audio.deny(); return false;
    }
    if (world.gold < crop.cost) { world.hint = 'not enough gold for that seed'; world.audio.deny(); return false; }
    world.gold -= crop.cost;
    plant(tile, cropIndex);
    world.sown[crop.key]++; world.stats.planted++;
    world.audio.pluck();
    p.spawn(c.x, c.y + 16, 'dirt', 6, { spread: 40 });
    p.float(c.x, c.y - 26, `−${crop.cost}g`, '#a06b3c');
    return true;
  }

  if (name === 'harvest') {
    if (!isMature(tile)) {
      world.hint = 'only a fully grown crop can be harvested'; world.audio.deny(); return false;
    }
    const crop = CROPS[tile.crop];
    world.combo.count = world.combo.timer > 0 ? world.combo.count + 1 : 1;
    world.combo.timer = COMBO_WINDOW;
    world.combo.lastTile = world.grid.indexOf(tile);
    const mult = Math.min(COMBO_MULT_MAX, 1 + 0.5 * (world.combo.count - 1));
    const gain = Math.round(crop.value * mult);
    world.gold += gain; world.score += gain;
    world.basket[crop.key]++; world.stats.harvested++;
    world.audio.harvest(world.combo.count);
    p.spawn(c.x, c.y - 10, 'spark', 16, { spread: 110, hue: crop.hue });
    p.spawn(c.x, c.y + 16, 'leaf', 8, { spread: 90, hue: crop.leaf });
    p.float(c.x, c.y - 54, `+${gain}g${mult > 1 ? ` ×${mult.toFixed(1)}` : ''}`, mult > 1 ? '#f4b942' : '#4f9e46');
    tile.state = 'tilled'; tile.crop = -1; tile.stage = 0; tile.progress = 0; tile.moisture = 0.4;
    return true;
  }
  return false;
}

export function refillCan(world) {
  if (world.water >= world.waterMax) { world.audio.deny(); return false; }
  world.water = world.waterMax;
  world.audio.splash();
  world.particles.spawn(1176, 600, 'drop', 14, { spread: 60, vy: -80 });
  world.particles.float(1176, 560, 'can refilled', '#4a9ecf');
  return true;
}

export function moveCursor(world, dx, dy) {
  const nx = Math.max(0, Math.min(GRID.cols - 1, world.cursor.x + dx));
  const ny = Math.max(0, Math.min(GRID.rows - 1, world.cursor.y + dy));
  world.cursor.x = nx; world.cursor.y = ny;
}

export function tickCombo(world, dt) {
  if (world.combo.timer > 0) {
    world.combo.timer -= dt;
    if (world.combo.timer <= 0) { world.combo.timer = 0; world.combo.count = 0; }
  }
}

export function setTool(world, index) {
  if (index >= 0 && index < 9) {
    world.tool = index;
    world.audio.ui();
  }
}

export function totalBasket(world) {
  return Object.values(world.basket).reduce((a, b) => a + b, 0);
}
