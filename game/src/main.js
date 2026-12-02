// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, particles drift, and the renderer paints what is
// there. The game moves between four screens: title, play, paused and
// season over.
//
// ?seed=N fixes the garden's luck. ?shot=start|play|harvest|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, CROPS, CROP_ORDER, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_DAY, EVENT_HARVESTED, EVENT_OVER, EVENT_PLANTED, EVENT_SOLD,
  EVENT_WATERED, createWorld,
} from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, hitTest, plotRect, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best purse then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, scene.selection, [], { x: -1, y: -1 }, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let selection = { tool: 'water', seed: 'radish' };
  let particles = [];
  let accumulator = 0;
  let last = performance.now();
  let messageTimer = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function burst(x, y, kind, count, label, color) {
    for (let i = 0; i < count; i += 1) {
      particles.push({
        x: x + (Math.random() - 0.5) * 50,
        y: y + (Math.random() - 0.5) * 30,
        vx: (Math.random() - 0.5) * 30,
        vy: -20 - Math.random() * 30,
        life: 0.9,
        maxLife: 0.9,
        kind,
        label: i === 0 ? label : undefined,
        color,
      });
    }
  }

  function startGame() {
    world.reset();
    selection = { tool: 'water', seed: 'radish' };
    particles = [];
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water the beds, and reach the goal by Winter.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const total = world.state.coins;
    if (total > best) {
      best = total;
      saveBest(best);
    }
    audio.play(world.state.won ? 'win' : 'day');
    announce(world.state.won
      ? `Season complete, you win with ${total} coins.`
      : `Season over with ${total} coins.`);
  }

  function endDay() {
    const events = world.endDay();
    audio.play('day');
    if (events & EVENT_OVER) endGame();
    else announce(world.state.message);
  }

  function applyClick(hit) {
    if (!hit) return;
    if (hit.kind === 'start') {
      startGame();
      return;
    }
    if (hit.kind === 'tool') {
      selection.tool = hit.id;
      if (hit.id === 'plant' && !selection.seed) selection.seed = 'radish';
      return;
    }
    if (hit.kind === 'seed') {
      selection.tool = 'plant';
      selection.seed = hit.id;
      return;
    }
    if (hit.kind === 'buy') {
      if (world.buySeed(hit.id) & EVENT_PLANTED) audio.play('coin');
      return;
    }
    if (hit.kind === 'sell') {
      if (world.sellBasket() & EVENT_SOLD) audio.play('coin');
      return;
    }
    if (hit.kind === 'endday') {
      endDay();
      return;
    }
    if (hit.kind !== 'plot') return;
    const plot = world.state.plots[hit.index];
    if (!plot) return;
    const plotBox = plotRect(hit.index);
    const cx = plotBox.x + plotBox.width / 2;
    const cy = plotBox.y + plotBox.height / 2;
    if (selection.tool === 'plant') {
      if (world.plantPlot(hit.index, selection.seed) & EVENT_PLANTED) {
        audio.play('plant');
        burst(cx, cy, 'spark', 4);
        announce(world.state.message);
      }
    } else if (selection.tool === 'water') {
      if (world.waterPlot(hit.index) & EVENT_WATERED) {
        audio.play('water');
        burst(cx, cy, 'drop', 8);
        announce(world.state.message);
      }
    } else if (selection.tool === 'harvest') {
      const crop = plot.crop ? CROPS[plot.crop.id] : null;
      if (world.harvestPlot(hit.index) & EVENT_HARVESTED) {
        audio.play('harvest');
        burst(cx, cy, 'spark', 6, crop ? `+1 ${crop.name}` : undefined, '#e2703a');
        announce(world.state.message);
      }
    } else if (selection.tool === 'clear') {
      if (world.clearPlot(hit.index) & EVENT_PLANTED) {
        audio.play('weed');
        burst(cx, cy, 'spark', 4);
        announce(world.state.message);
      }
    }
  }

  function handleKeys() {
    if (input.pressed('w')) selection.tool = 'water';
    else if (input.pressed('h')) selection.tool = 'harvest';
    else if (input.pressed('x')) selection.tool = 'clear';
    for (const id of CROP_ORDER) {
      if (input.pressed(CROPS[id].key)) {
        selection.tool = 'plant';
        selection.seed = id;
      }
    }
  }

  function handleActions() {
    const { actions, click, hover } = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_PAUSE && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
    }
    if (actions & ACTION_END_DAY && screen === SCREEN_PLAY) endDay();
    if (actions & ACTION_CONFIRM && click) {
      const hit = hitTest(click.x, click.y, screen);
      if (screen === SCREEN_PAUSED && !hit) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else {
        applyClick(hit);
      }
    }
    void hover;
  }

  function step(dt) {
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 40 * dt;
      p.life -= dt;
    }
    particles = particles.filter((p) => p.life > 0);
    if (messageTimer > 0) {
      messageTimer -= dt;
      if (messageTimer <= 0) world.state.message = '';
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleKeys();
    handleActions();
    while (accumulator >= STEP) {
      step(STEP);
      accumulator -= STEP;
    }
    const hover = input.mouse();
    renderer.draw(world.state, screen, best, selection, particles, hover, audio.isMuted());
    if (world.state.message && messageTimer <= 0) messageTimer = 4;
  }

  // Leaving the tab pauses a running game rather than letting a day end unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunny Sprout Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
