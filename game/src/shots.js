// The screenshot scenes behind ?shot=start|play|harvest|end. Each one plays
// the real rules forward from a fresh world with a simple autopilot — sell
// what is ripe, clear the weeds, plant whatever pays best per day in this
// season, water every bed — so the frame is what a real game looks like and
// the same seed always gives the same frame.
import { CROPS, CROP_ORDER, PLOT_COLS, PLOT_ROWS } from './config.js';
import { EVENT_OVER, sellPrice } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_PLANTS = ['radish', 'lettuce', 'tomato', 'radish', 'lettuce', 'tomato', 'pumpkin', 'radish', 'lettuce', 'tomato'];
const PLAY_DAYS = 13;
const HARVEST_DAYS = 16;

/** Best crop to plant today: highest sale price per day it takes to grow. */
function bestCropToday(world) {
  const { state } = world;
  let best = null;
  let bestValue = 0;
  for (const id of CROP_ORDER) {
    const crop = CROPS[id];
    const value = sellPrice(id, state.day) / crop.days;
    if (value > bestValue && state.coins >= crop.cost) {
      best = id;
      bestValue = value;
    }
  }
  return best;
}

/** One morning of gardening: pick, clear, sell, plant, water, then night.
 *  The basket is sold only every third morning, so ripe crops pile up in
 *  it between market days — the harvest inventory stays visible. */
function autopilotDay(world) {
  const { state } = world;
  for (let i = 0; i < state.plots.length; i += 1) {
    const plot = state.plots[i];
    if (plot.crop && plot.crop.growth >= CROPS[plot.crop.id].days) world.harvestPlot(i);
  }
  for (let i = 0; i < state.plots.length; i += 1) {
    if (state.plots[i].weed) world.clearPlot(i);
  }
  if (state.day % 3 === 0) world.sellBasket();
  for (let i = 0; i < state.plots.length; i += 1) {
    const plot = state.plots[i];
    if (plot.crop || plot.weed) continue;
    // Every fourth bed grows quick radishes for steady cash; the rest grow
    // whatever pays best per day in this season.
    const cropId = i % 4 === 0 ? 'radish' : bestCropToday(world);
    if (!cropId) break;
    if ((state.seeds[cropId] ?? 0) <= 0) world.buySeed(cropId);
    world.plantPlot(i, cropId);
  }
  for (let i = 0; i < state.plots.length; i += 1) {
    if (state.plots[i].crop) world.waterPlot(i);
  }
  return world.endDay();
}

function runDays(world, days) {
  for (let day = 0; day < days; day += 1) {
    if (autopilotDay(world) & EVENT_OVER) break;
  }
}

/** Pick everything ripe on every second bed, without selling: the frame
 *  shows the harvest basket full and ripe crops still waiting to be picked,
 *  as a gardener sees them before market day. */
function morningPick(world) {
  const { state } = world;
  for (let i = 0; i < state.plots.length; i += 1) {
    if (i % 2 !== 0) continue;
    const plot = state.plots[i];
    if (plot.crop && plot.crop.growth >= CROPS[plot.crop.id].days) world.harvestPlot(i);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it, the
 * best purse to show and the tool the gardener is holding in the frame.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    runDays(world, PLAY_DAYS);
    morningPick(world);
    return { screen: SCREEN_PLAY, best: world.state.coins, selection: { tool: 'water', seed: 'tomato' } };
  }
  if (name === 'harvest') {
    runDays(world, HARVEST_DAYS);
    morningPick(world);
    return { screen: SCREEN_PLAY, best: world.state.coins, selection: { tool: 'harvest', seed: 'pumpkin' } };
  }
  if (name === 'end') {
    runDays(world, 40);
    return { screen: SCREEN_OVER, best: world.state.coins, selection: { tool: 'water', seed: 'radish' } };
  }
  // start: a fresh morning, beds already sown and half watered, can in hand.
  const { state } = world;
  for (let i = 0; i < START_PLANTS.length; i += 1) {
    const cropId = START_PLANTS[i];
    const index = i * 2 < PLOT_COLS * PLOT_ROWS ? i * 2 : i;
    if ((state.seeds[cropId] ?? 0) <= 0) world.buySeed(cropId);
    world.plantPlot(index, cropId);
    if (i % 2 === 0) world.waterPlot(index);
  }
  state.message = 'A fresh season. Plant, water, pick — and mind the calendar!';
  return { screen: SCREEN_TITLE, best: 0, selection: { tool: 'water', seed: 'radish' } };
}
