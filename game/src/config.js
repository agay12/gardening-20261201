// BLOOMSTEAD — all tunable numbers, crop catalogue and the colour palette in
// one place, so balance tweaks never touch the logic files.

export const TITLE = 'BLOOMSTEAD';

export const SEASON_DAYS = 12;      // days in one season (one run)
export const DAY_SECONDS = 46;     // real seconds one garden day lasts
export const DEFAULT_SEED = 20261201;

export const GRID = { cols: 6, rows: 4 };
export const TILE = 108;           // bed tile size in canvas px
export const BOARD = { x: 268, y: 150 };  // top-left of the garden grid

export const WATER_MAX = 8;        // watering-can charges before a well refill
export const START_GOLD = 30;
export const COMBO_WINDOW = 2.6;   // seconds between harvests that chain
export const COMBO_MULT_MAX = 4;
export const WILT_DAYS = 2;        // dry days before a planted crop wilts
export const WEEDS_PER_DAWN = 2;
export const CROW_CHANCE = 0.45;   // chance a crow visits at dawn
export const CROW_EAT_DAYS = 1;    // days a crow may sit before eating
export const SELL_BONUS = 1;       // gold added per basket item at season end

// Crops: growth in days to reach stage 3 (mature). Cheap/fast vs slow/lucrative,
// so the player chooses what the remaining season can actually pay off.
export const CROPS = [
  { key: 'radish',    name: 'Radish',   days: 2, value: 14,  cost: 5,  hue: '#e2556b', leaf: '#63b34f' },
  { key: 'lettuce',   name: 'Lettuce',  days: 3, value: 24,  cost: 9,  hue: '#a8d94f', leaf: '#5aa84a' },
  { key: 'carrot',    name: 'Carrot',   days: 4, value: 38,  cost: 13, hue: '#f08c2e', leaf: '#4f9e46' },
  { key: 'tomato',    name: 'Tomato',   days: 5, value: 62,  cost: 19, hue: '#e04a3a', leaf: '#3f8f45' },
  { key: 'sunflower', name: 'Sunflower',days: 6, value: 95,  cost: 27, hue: '#f6c445', leaf: '#4f9e46' },
  { key: 'pumpkin',   name: 'Pumpkin',  days: 7, value: 150, cost: 42, hue: '#e8862c', leaf: '#3c7f3f' },
];

export const STAGES = ['seeded', 'sprout', 'growing', 'mature'];

export const TOOLS = [
  { key: 'hoe',     name: 'Hoe',           hotkey: '1', tip: 'till soil / clear weed' },
  { key: 'can',     name: 'Watering can',  hotkey: '2', tip: 'water a bed' },
  ...CROPS.map((c, i) => ({ key: `seed${i}`, name: `${c.name} seed`, hotkey: String(3 + i), tip: `plant ${c.name.toLowerCase()} (−${c.cost} gold)` })),
  { key: 'harvest', name: 'Harvest basket', hotkey: '9', tip: 'harvest a mature crop' },
];

// Palette — a warm allotment garden, its own palette, no borrowed look.
export const PAL = {
  skyDayTop: '#9fd7ef', skyDayBot: '#d8efc8',
  skyDuskTop: '#f2a96b', skyDuskBot: '#8f6a9e',
  skyNightTop: '#23305c', skyNightBot: '#3d4a7a',
  grass: '#79b85a', grassDark: '#5d9c48', grassLight: '#8fc96b',
  soilDry: '#b08a5c', soilWet: '#7a5a38',
  tilled: '#a3784b', tilledWet: '#7c5836',
  wood: '#9a6a3f', woodDark: '#7a5330',
  water: '#5aa7d8',
  ink: '#2d2a24', paper: '#fbf3df',
  gold: '#f4b942', good: '#4f9e46', bad: '#c25b4a',
  weed: '#8db255', crow: '#2f2b33',
};

export const LAYOUT = {
  topbar: { x: 0, y: 0, w: 1280, h: 64 },
  calendar: { x: 268, y: 8, w: 470, h: 48 },
  well: { x: 96, y: 620 },          // centre of the well tile, radius 40
  hintbar: { x: 0, y: 694, w: 1280, h: 26 },
};
