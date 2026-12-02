// Sunny Sprout Garden — the world: plots, crops, water, weeds, days and
// seasons, and the purse. No DOM here, so the rules can be tested on their
// own: createWorld, then plantPlot / waterPlot / harvestPlot / clearPlot /
// sellBasket / endDay, and read state.
import {
  CROPS, CROP_ORDER, DAYS_PER_SEASON, GOAL_COINS, GOLDEN_CHANCE,
  MOISTURE_DAYS, PLOT_COLS, PLOT_ROWS, SEASONS, START_COINS, TOTAL_DAYS,
  WEED_CHANCE,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_PLANTED = 1;
export const EVENT_WATERED = 2;
export const EVENT_HARVESTED = 4;
export const EVENT_SOLD = 8;
export const EVENT_DAY = 16;
export const EVENT_OVER = 32;

/** What season a day belongs to (0 Spring, 1 Summer, 2 Autumn, 3 Winter). */
export function seasonOf(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

/** The crop the season rewards: its harvest pays double while it lasts. */
export function featuredCrop(day) {
  const season = seasonOf(day);
  for (const id of CROP_ORDER) if (CROPS[id].season === season) return id;
  return null;
}

/** What one harvested crop is worth today (double in its featured season). */
export function sellPrice(cropId, day) {
  const crop = CROPS[cropId];
  return crop.sell * (crop.season === seasonOf(day) ? 2 : 1);
}

export function createWorld(random) {
  const plots = [];
  for (let index = 0; index < PLOT_COLS * PLOT_ROWS; index += 1) {
    plots.push({ crop: null, moisture: 0, weed: false, golden: false, justPlanted: 0 });
  }
  const state = {
    day: 1,
    coins: START_COINS,
    seeds: { radish: 3, lettuce: 2, tomato: 1, pumpkin: 0 },
    basket: { radish: 0, lettuce: 0, tomato: 0, pumpkin: 0 },
    plots,
    harvested: 0,
    earned: 0,
    planted: 0,
    watered: 0,
    weedsCleared: 0,
    over: false,
    won: false,
    message: '',
    lastNight: null,
  };

  function plotAt(index) {
    return state.plots[index] ?? null;
  }

  /** Plant a seed on an empty, weed-free plot. Costs one seed from the
   *  inventory (seeds are paid for when bought, never twice). */
  function plantPlot(index, cropId) {
    const plot = plotAt(index);
    const crop = CROPS[cropId];
    if (!plot || !crop || plot.crop || plot.weed) return EVENT_NONE;
    if ((state.seeds[cropId] ?? 0) <= 0) return EVENT_NONE;
    state.seeds[cropId] -= 1;
    plot.crop = { id: cropId, growth: 0 };
    plot.golden = random.next() < GOLDEN_CHANCE;
    plot.justPlanted = 1;
    state.planted += 1;
    state.message = `Planted ${crop.name}. It needs ${crop.days} watered days to ripen.`;
    return EVENT_PLANTED;
  }

  /** Buy one seed of a crop (for the seed inventory). */
  function buySeed(cropId) {
    const crop = CROPS[cropId];
    if (!crop || state.coins < crop.cost) return EVENT_NONE;
    state.coins -= crop.cost;
    state.seeds[cropId] = (state.seeds[cropId] ?? 0) + 1;
    state.message = `Bought a ${crop.name} seed for ${crop.cost} coins.`;
    return EVENT_PLANTED;
  }

  /** Water a plot: its soil stays moist for MOISTURE_DAYS days. */
  function waterPlot(index) {
    const plot = plotAt(index);
    if (!plot || plot.moisture >= MOISTURE_DAYS) return EVENT_NONE;
    plot.moisture = MOISTURE_DAYS;
    state.watered += 1;
    state.message = 'Watered. The soil will stay moist into tomorrow.';
    return EVENT_WATERED;
  }

  /** Pick a ripe crop into the harvest basket. */
  function harvestPlot(index) {
    const plot = plotAt(index);
    if (!plot || !plot.crop) return EVENT_NONE;
    const crop = CROPS[plot.crop.id];
    if (plot.crop.growth < crop.days) return EVENT_NONE;
    state.basket[plot.crop.id] = (state.basket[plot.crop.id] ?? 0) + 1;
    state.harvested += 1;
    const golden = plot.golden;
    plot.crop = null;
    plot.golden = false;
    plot.moisture = 0;
    state.message = golden
      ? `Golden ${crop.name}! Worth double at market.`
      : `Harvested a ${crop.name}. Sell it from the basket.`;
    return EVENT_HARVESTED;
  }

  /** Clear a weed so the plot can be planted again. */
  function clearPlot(index) {
    const plot = plotAt(index);
    if (!plot || !plot.weed) return EVENT_NONE;
    plot.weed = false;
    state.weedsCleared += 1;
    state.message = 'Weed cleared. The bed is ready to plant.';
    return EVENT_PLANTED;
  }

  /** Sell everything in the harvest basket at today's prices. */
  function sellBasket() {
    let total = 0;
    let count = 0;
    for (const id of CROP_ORDER) {
      const amount = state.basket[id] ?? 0;
      if (amount <= 0) continue;
      const price = sellPrice(id, state.day);
      total += amount * price;
      count += amount;
      state.basket[id] = 0;
    }
    if (count === 0) return EVENT_NONE;
    state.coins += total;
    state.earned += total;
    state.message = `Sold ${count} crops for ${total} coins.`;
    return EVENT_SOLD;
  }

  /** Value of the basket right now, at today's prices. */
  function basketValue() {
    let total = 0;
    for (const id of CROP_ORDER) total += (state.basket[id] ?? 0) * sellPrice(id, state.day);
    return total;
  }

  /** How ripe a planted crop is, 0 (just sown) to 1 (ready to pick). */
  function ripeness(plot) {
    if (!plot.crop) return 0;
    return Math.min(1, plot.crop.growth / CROPS[plot.crop.id].days);
  }

  /** End the day: crops on moist soil grow, soil dries a little, weeds may
   *  sprout overnight, and the season turns when its days run out. */
  function endDay() {
    if (state.over) return EVENT_OVER;
    let grew = 0;
    let weeds = 0;
    let ripe = 0;
    for (const plot of state.plots) {
      if (plot.justPlanted > 0) plot.justPlanted -= 1;
      if (plot.crop) {
        if (plot.moisture > 0 && !plot.weed) {
          plot.crop.growth += 1;
          grew += 1;
        }
        if (plot.crop && plot.crop.growth >= CROPS[plot.crop.id].days) ripe += 1;
      }
      if (plot.moisture > 0) plot.moisture -= 1;
      if (!plot.crop && !plot.weed && random.next() < WEED_CHANCE) {
        plot.weed = true;
        weeds += 1;
      }
    }
    state.lastNight = { grew, weeds, ripe };
    if (state.day >= TOTAL_DAYS) {
      state.over = true;
      state.won = state.coins + basketValue() >= GOAL_COINS;
      state.message = state.won
        ? `Season complete! Your garden earned its keep.`
        : `Season complete. The goal was ${GOAL_COINS} coins.`;
      return EVENT_DAY | EVENT_OVER;
    }
    state.day += 1;
    const seasonChanged = (state.day - 1) % DAYS_PER_SEASON === 0;
    const featured = CROPS[featuredCrop(state.day)];
    state.message = seasonChanged
      ? `Day ${state.day} — ${SEASONS[seasonOf(state.day)]} begins! ${featured.name} pays double now.`
      : `Day ${state.day}. ${grew} crops grew overnight${weeds > 0 ? `, ${weeds} weeds sprouted` : ''}.`;
    return EVENT_DAY;
  }

  function reset() {
    const fresh = createWorld(random);
    for (const key of Object.keys(fresh.state)) state[key] = fresh.state[key];
    state.plots = fresh.state.plots;
  }

  return {
    state,
    plotAt,
    plantPlot,
    buySeed,
    waterPlot,
    harvestPlot,
    clearPlot,
    sellBasket,
    basketValue,
    ripeness,
    endDay,
    reset,
  };
}
