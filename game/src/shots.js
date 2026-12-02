// Deterministic ?shot= staging: builds exact garden scenes used for the
// dossier screenshots, so every render of a given seed looks identical.

import { CROPS, GRID, SEASON_DAYS } from './config.js';
import { startSeason } from './game.js';
import { createCalendar } from './calendar.js';
import { makeRng } from './rng.js';

// A tidy mid-season morning: beds at several stages, some watered, a weed,
// a crow on the tomatoes and the basket already filling up.
function stagePlay(world) {
  const g = world.grid;
  const set = (i, state, crop, stage, moisture, weed = false) => {
    const c = g[i];
    c.state = state;
    if (crop >= 0) { c.crop = crop; c.stage = stage; c.progress = stage; c.moisture = moisture; }
    c.weed = weed;
    c.pecked = 0;
  };
  // row 1: radishes maturing, lettuce sprouting
  set(0, 'tilled', -1, 0, 0);
  set(1, 'planted', 0, 2, 1);
  set(2, 'planted', 0, 1, 0.4);
  set(3, 'planted', 1, 3, 1);
  set(4, 'planted', 1, 1, 0.2);
  set(5, 'grass', -1, 0, 0);
  // row 2: tomatoes (crow target), carrots, pumpkin
  set(6, 'grass', -1, 0, 0);
  set(7, 'planted', 3, 2, 1);
  set(8, 'planted', 3, 1, 0.8, true);
  set(9, 'planted', 2, 3, 0.6);
  set(10, 'planted', 5, 0, 1);
  set(11, 'tilled', -1, 0, 0);
  // row 3: sunflowers tall, carrots young, one mature tomato
  set(12, 'planted', 4, 2, 1);
  set(13, 'planted', 4, 1, 0.5);
  set(14, 'tilled', -1, 0, 0);
  set(15, 'planted', 2, 2, 0.9);
  set(16, 'planted', 1, 3, 1);
  set(17, 'grass', -1, 0, 0);
  // row 4: radishes ready to pull — the combo row
  set(18, 'planted', 0, 3, 1);
  set(19, 'planted', 0, 3, 1);
  set(20, 'planted', 0, 2, 0.7);
  set(21, 'grass', -1, 0, 0);
  set(22, 'planted', 2, 1, 0.3, true);
  set(23, 'planted', 1, 2, 0.9);

  world.calendar.day = 4;
  world.calendar.seasonDays = SEASON_DAYS;
  world.calendar.dayTime = 0.32;
  world.calendar.weather = 'sun';
  world.calendar.report = 'Day 4 — bright sun · 5 crops grew · 2 weeds sprouted · a crow is pecking!';
  world.calendar.reportTimer = 2.6;
  world.gold = 47;
  world.score = 96;
  world.water = 5;
  world.tool = 1; // watering can in hand
  world.cursor = { x: 1, y: 1 };
  world.basket = { radish: 3, lettuce: 1, carrot: 0, tomato: 0, sunflower: 0, pumpkin: 0 };
  world.sown = { radish: 6, lettuce: 3, carrot: 2, tomato: 1, sunflower: 1, pumpkin: 1 };
  world.combo = { count: 0, timer: 0, lastTile: -1 };
  world.crow = { tile: 7, age: 0.4, flying: 0 };
  world.crow.hop = 1.2;
}

// The harvest moment: two radishes just pulled, the ×1.5 combo popup alive.
function stageHarvest(world) {
  stagePlay(world);
  const radish = CROPS[0];
  world.combo = { count: 2, timer: 2.1, lastTile: 19 };
  world.tool = 8; // harvest basket in hand
  world.cursor = { x: 1, y: 3 };
  world.particles.spawn(268 + 1 * 108 + 54, 150 + 3 * 108 + 40, 'spark', 14, { spread: 110, hue: radish.hue });
  world.particles.float(268 + 1 * 108 + 54, 150 + 3 * 108 - 22, '+21g ×1.5', '#f4b942');
  world.particles.spawn(268 + 3 * 108 + 54, 150 + 3 * 108 + 40, 'leaf', 6, { spread: 80, hue: radish.leaf });
}

// Season's end ledger.
function stageEnd(world) {
  startSeason(world, () => createCalendar(makeRng((world.seed ^ 0x51ed270b) >>> 0)));
  world.screen = 'end';
  world.calendar.day = SEASON_DAYS;
  world.score = 946;
  world.gold = 512;
  world.stats = { harvested: 28, planted: 34, watered: 71, tilled: 24, shooed: 4, wilted: 2 };
  world.basket = { radish: 9, lettuce: 6, carrot: 5, tomato: 4, sunflower: 3, pumpkin: 1 };
  world.sown = { radish: 11, lettuce: 7, carrot: 6, tomato: 5, sunflower: 3, pumpkin: 2 };
}

const STAGES = { play: stagePlay, harvest: stageHarvest, end: stageEnd };

export function setShot(world, name) {
  world.shot = name;
  if (name === 'title') { world.screen = 'title'; return; }
  const stage = STAGES[name];
  if (!stage) return;
  startSeason(world, () => createCalendar(makeRng((world.seed ^ 0x51ed270b) >>> 0)));
  stage(world);
  world.frozen = true;
}

// In shot mode the day clock never moves; a gentle sway keeps it alive
// visually but is driven by a fixed virtual clock so renders are identical.
export function shotTime(world, frame) {
  return world.frozen ? frame / 60 : world.time;
}
