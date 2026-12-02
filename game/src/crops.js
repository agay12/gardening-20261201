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
  cell.moisture = 0.35;      // planting waters the seed in a little
  cell.dryDays = 0;
  cell.weed = false;
}

export function water(cell) {
  cell.moisture = 1;
  cell.dryDays = 0;
}

// One night passes: every bed grows, dries, weeds spread, neglect bites.
// Returns a summary the calendar uses for the morning report.
export function advanceNight(cells, weather, weedAt) {
  let grew = 0, wilted = 0;
  for (const cell of cells) {
    if (cell.state === 'wilted') continue;
    if (weather === 'rain') cell.moisture = 1;
    else cell.moisture = Math.max(0, cell.moisture - 0.55);
    if (cell.state !== 'planted') continue;
    const thirsty = cell.moisture < 0.3;
    if (cell.weed || thirsty) {
      cell.dryDays += 1;
      if (cell.dryDays >= WILT_DAYS) { cell.state = 'wilted'; wilted += 1; }
    } else {
      cell.dryDays = 0;
      cell.progress += 1;
      cell.stage = Math.min(3, Math.floor(cell.progress));
      grew += 1;
    }
    if (cell.stage < 3 && weedAt) weedAt(cell);   // weeds only trouble young beds
  }
  return { grew, wilted };
}
