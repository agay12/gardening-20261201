// Crop lifecycle rules: what a bed holds, how stages advance, when a crop
// wilts. Pure state logic — drawing lives in render.js, the calendar calls in.

import { CROPS, STAGES, GRID, WILT_DAYS } from './config.js';

export function makeGrid() {
  const cells = [];
  for (let y = 0; y < GRID.rows; y++) {
    for (let x = 0; x < GRID.cols; x++) {
      cells.push({
        x, y,
        state: 'grass',      // grass | tilled | planted | wilted
        crop: -1,            // index into CROPS
        stage: 0,            // 0 seeded, 1 sprout, 2 growing, 3 mature
        progress: 0,         // growth days accumulated
        moisture: 0,         // 0 dry .. 1 soaked
        weed: false,
        dryDays: 0,          // consecutive dawns it woke up parched
        pecked: 0,           // days a crow has sat on it
      });
    }
  }
  return cells;
}

export const isMature = (cell) => cell.state === 'planted' && cell.stage >= STAGES.length - 1;

export function plant(cell, cropIndex) {
  cell.state = 'planted';
  cell.crop = cropIndex;
  cell.stage = 0;
  cell.progress = 0;
  cell.moisture = 0.6;       // planting waters the seed in properly
  cell.dryDays = 0;
  cell.weed = false;
}

export function water(cell) {
  cell.moisture = 1;
  cell.dryDays = 0;
}

// One night passes: every bed grows, dries, weeds take hold, neglect bites.
// A weed slows growth rather than stopping it, and only parched beds wilt.
export function advanceNight(cells, weather, weedRoll) {
  let grew = 0, wilted = 0, weeded = 0;
  for (const cell of cells) {
    if (cell.state === 'wilted') continue;
    if (weather === 'rain') cell.moisture = 1;
    else cell.moisture = Math.max(0, cell.moisture - 0.3);   // good soil carries ~3 days
    if (cell.state !== 'planted') continue;
    if (cell.weed) cell.moisture = Math.max(0, cell.moisture - 0.15);
    const thirsty = cell.moisture < 0.25;
    if (thirsty) {
      cell.dryDays += 1;
      if (cell.dryDays >= WILT_DAYS) { cell.state = 'wilted'; wilted += 1; }
    } else {
      cell.dryDays = 0;
      cell.progress += cell.weed ? 0.6 : 1;   // weeds crowd, they don't stop growth
      const crop = CROPS[cell.crop];
      cell.stage = cell.progress >= crop.days
        ? 3
        : Math.max(0, Math.min(2, Math.ceil((cell.progress / crop.days) * 3) - 1));
      grew += 1;
    }
    if (!cell.weed && weedRoll && weedRoll(cell)) { cell.weed = true; weeded += 1; }
  }
  return { grew, wilted, weeded };
}
