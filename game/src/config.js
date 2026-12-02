// Sunny Sprout Garden — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A season lasts this many days; four seasons make one game. */
export const DAYS_PER_SEASON = 7;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASONS.length;

/** Coins the gardener starts with, and the purse that wins the season. */
export const START_COINS = 20;
export const GOAL_COINS = 1000;

/** How many plots the garden holds: 5 columns by 4 rows. */
export const PLOT_COLS = 5;
export const PLOT_ROWS = 4;

/** Days a watering stays in the soil before it dries out. */
export const MOISTURE_DAYS = 2;

/** Chance a weed sprouts on a plot overnight (per plot, each night). */
export const WEED_CHANCE = 0.08;

/** Chance a planted crop turns out golden and pays double at harvest. */
export const GOLDEN_CHANCE = 0.06;

/** A crop: how long it takes, what its seed costs, what it sells for, and
 *  the season that rewards it (its harvest pays double then). */
export const CROPS = {
  radish: { name: 'Radish', days: 2, cost: 2, sell: 6, season: 0, key: '1', blurb: 'Fast and cheap' },
  lettuce: { name: 'Lettuce', days: 3, cost: 3, sell: 9, season: 3, key: '2', blurb: 'Hardy in Winter' },
  tomato: { name: 'Tomato', days: 5, cost: 5, sell: 16, season: 1, key: '3', blurb: 'Summer star' },
  pumpkin: { name: 'Pumpkin', days: 8, cost: 8, sell: 30, season: 2, key: '4', blurb: 'Slow, rich harvest' },
};
export const CROP_ORDER = ['radish', 'lettuce', 'tomato', 'pumpkin'];

/** The tools the gardener picks from: plant (with a seed), water, harvest, clear. */
export const TOOLS = {
  plant: { name: 'Plant', key: '1-4' },
  water: { name: 'Watering Can', key: 'W' },
  harvest: { name: 'Harvest Basket', key: 'H' },
  clear: { name: 'Trowel (clear weed)', key: 'X' },
};

export const PALETTE = {
  sky: '#bfe6f2',
  skyWarm: '#ffe9b8',
  grass: '#7ec850',
  grassDark: '#5da83c',
  soil: '#7a5230',
  soilDark: '#5d3d22',
  soilWet: '#4e3018',
  bed: '#8b5e34',
  panel: '#fff8e7',
  panelEdge: '#d9c08a',
  ink: '#2e2418',
  muted: '#7a6a52',
  accent: '#e2703a',
  gold: '#f2c94c',
  water: '#4fc3f7',
  leaf: '#3f9e4d',
  leafLight: '#7ed957',
  tomato: '#e5534b',
  radish: '#d6336c',
  pumpkin: '#f08c1e',
  lettuce: '#8fce5a',
  weed: '#4a7c2f',
  white: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best purse is kept between visits (this browser only). */
export const BEST_KEY = 'sunny-sprout-garden.best';
