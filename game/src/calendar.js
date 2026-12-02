// The season calendar and day cycle: weather rolls, the dawn report (growth,
// weeds, crows) and the day timer the player races against.

import { SEASON_DAYS, DAY_SECONDS, WEEDS_PER_DAWN, CROW_CHANCE } from './config.js';
import { advanceNight } from './crops.js';
import { rngPick } from './rng.js';

export function createCalendar(rng) {
  return {
    day: 1,
    seasonDays: SEASON_DAYS,
    dayTime: 0,            // 0..1 through the current day
    weather: 'sun',        // sun | cloud | rain
    tomorrowWeather: 'sun',
    report: null,          // one-line morning report shown at dawn
    reportTimer: 0,
  };
}

// Roll the next day's weather: mostly sun, sometimes a free rainy day.
export function rollWeather(rng) {
  const r = rng();
  if (r < 0.18) return 'rain';
  if (r < 0.38) return 'cloud';
  return 'sun';
}

// The whole night in one call: crops grow, weeds seed, a crow may land.
// Returns the morning report for the HUD.
export function dawn(calendar, world, rng) {
  // weeds favour bare, neglected ground; a planted bed is sometimes crowded
  const weedRoll = (cell) => (cell.state === 'planted' ? rng() < 0.16 : false);
  const summary = advanceNight(world.grid, calendar.weather, weedRoll);
  const bare = world.grid.filter((c) => c.state === 'grass' || c.state === 'tilled');
  const weedCount = Math.min(WEEDS_PER_DAWN, bare.length);
  for (let i = 0; i < weedCount; i++) {
    const cell = bare[Math.floor(rng() * bare.length)];
    if (cell && !cell.weed) { cell.weed = true; summary.weeded++; }
  }
  world.crow = null;
  let crowTile = null;
  if (calendar.day >= 2 && rng() < CROW_CHANCE) {
    const planted = world.grid.filter((c) => c.state === 'planted' && c.stage < 3);
    if (planted.length) {
      crowTile = rngPick(rng, planted);
      crowTile.pecked = 0;
      world.crow = { tile: world.grid.indexOf(crowTile), age: 0, flying: 0 };
    }
  }
  for (const cell of world.grid) {
    if (!world.crow || world.grid.indexOf(cell) !== world.crow.tile) cell.pecked = 0;
  }
  calendar.report = morningLine(calendar, summary, summary.weeded, crowTile);
  calendar.reportTimer = 3.4;
  world.stats.wilted += summary.wilted;
  return summary;
}

function morningLine(calendar, summary, weeds, crowTile) {
  const bits = [`Day ${calendar.day} — ${calendar.weather === 'rain' ? 'rain swept the beds' : calendar.weather === 'cloud' ? 'a soft grey morning' : 'bright sun'}`];
  if (summary.grew) bits.push(`${summary.grew} crop${summary.grew > 1 ? 's' : ''} grew`);
  if (weeds) bits.push(`${weeds} weed${weeds > 1 ? 's' : ''} sprouted`);
  if (summary.wilted) bits.push(`${summary.wilted} crop${summary.wilted > 1 ? 's' : ''} wilted`);
  if (crowTile) bits.push('a crow is pecking!');
  return bits.join(' · ');
}

// Fixed-step day progress; sleeps (N) fast-forward to the evening edge.
export function tickDay(calendar, dt) {
  calendar.dayTime += dt / DAY_SECONDS;
  const done = calendar.dayTime >= 1;
  if (done) calendar.dayTime = 1;
  return done;
}

export function endOfDay(calendar, world, rng) {
  if (calendar.day >= calendar.seasonDays) return 'season-end';
  calendar.tomorrowWeather = rollWeather(rng);
  calendar.day += 1;
  calendar.dayTime = 0;
  calendar.weather = calendar.tomorrowWeather;
  dawn(calendar, world, rng);
  return 'new-day';
}
