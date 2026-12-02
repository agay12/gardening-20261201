// Game orchestration: the fixed-step update, input plumbing, screen flow
// (title → play → season end), day/night pacing and restart.

import { GRID, CROPS } from './config.js';
import { moveCursor, act, refillCan, tickCombo, setTool } from './world.js';
import { tickDay, endOfDay, dawn } from './calendar.js';
import { updateCrow, resolveCrow } from './pests.js';
import { makeGrid } from './crops.js';
import { makeRng } from './rng.js';

const STEP = 1 / 60;

// (Re)start a fresh season. Called from main.js with the wired subsystems.
export function startSeason(world, calendarFactory) {
  world.grid = makeGrid();
  world.calendar = calendarFactory();
  world.crow = null;
  world.gold = 30;
  world.score = 0;
  world.water = world.waterMax;
  world.tool = 0;
  world.cursor = { x: 2, y: 1 };
  world.combo = { count: 0, timer: 0, lastTile: -1 };
  world.basket = Object.fromEntries(CROPS.map((c) => [c.key, 0]));
  world.sown = Object.fromEntries(CROPS.map((c) => [c.key, 0]));
  world.stats = { harvested: 0, planted: 0, watered: 0, tilled: 0, shooed: 0, wilted: 0 };
  world.particles.clear();
  world.screen = 'play';
  world.paused = false;
  dawn(world.calendar, world, makeRng(world.seed ^ 0x9e3779b9));
}

function makeFreshGrid() {
  // small local re-build to avoid a circular import with crops.js
  const cells = [];
  for (let y = 0; y < GRID.rows; y++)
    for (let x = 0; x < GRID.cols; x++)
      cells.push({ x, y, state: 'grass', crop: -1, stage: 0, progress: 0, moisture: 0, weed: false, dryDays: 0, pecked: 0 });
  return cells;
}

export function update(world, input, dtRaw, ctxHooks) {
  // one-shot button intents arrive from input.poll()
  world.particles.update(dtRaw);
  world.time += dtRaw;

  if (input.startPressed) {
    if (world.screen === 'title') { startSeason(world, ctxHooks.makeCalendar); world.audio.chime(); }
    else if (world.screen === 'end') { startSeason(world, ctxHooks.makeCalendar); }
  }
  if (input.restartPressed && world.screen === 'end') startSeason(world, ctxHooks.makeCalendar);
  if (world.screen !== 'play') return;
  if (input.pausePressed) { world.paused = !world.paused; world.audio.ui(); }
  if (world.paused) return;

  if (input.toolSelected !== null) setTool(world, input.toolSelected);
  if (input.moveX || input.moveY) {
    moveCursor(world, input.moveX, input.moveY);
    ctxHooks.onCursorMove?.(world);
  }
  if (input.pointerTile === 'well') refillCan(world);
  else if (typeof input.pointerTile === 'number' && input.actPressed) {
    const col = input.pointerTile % GRID.cols;
    const row = Math.floor(input.pointerTile / GRID.cols);
    world.cursor = { x: col, y: row };
    act(world, input.pointerTile);
  } else if (input.actPressed) {
    act(world, null);
  }

  updateCrow(world, dtRaw);
  tickCombo(world, dtRaw);
  if (world.calendar.reportTimer > 0) world.calendar.reportTimer -= dtRaw;

  const dayOver = tickDay(world.calendar, dtRaw) || input.sleepPressed;
  if (dayOver) {
    const eaten = resolveCrow(world);
    if (eaten) ctxHooks.onCropLost?.(world, eaten);
    const result = endOfDay(world.calendar, world, makeRng((world.seed + world.calendar.day * 7919) >>> 0));
    if (result === 'season-end') {
      world.screen = 'end';
      world.audio.fanfare();
    } else {
      world.audio.chime();
      ctxHooks.onDawn?.(world);
    }
  }
}
