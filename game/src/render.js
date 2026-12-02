// Sunny Sprout Garden — everything the eye sees: the sky and beds, plants
// at every stage of growth, the watering can in hand, the seed and harvest
// inventories, and the season's calendar. It also owns the hit-testing, so
// clicks land where the drawing says they do.
import {
  CROPS, CROP_ORDER, DAYS_PER_SEASON, FIELD, FONT, GOAL_COINS, PALETTE,
  PLOT_COLS, PLOT_ROWS, SEASONS, TOOLS, TOTAL_DAYS,
} from './config.js';
import { featuredCrop, seasonOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The garden beds: x, y, width, height and the gap between them. */
const GARDEN = { x: 16, y: 72, width: 864, height: 600, gap: 12 };
const PLOT_W = (GARDEN.width - (PLOT_COLS - 1) * GARDEN.gap) / PLOT_COLS;
const PLOT_H = (GARDEN.height - (PLOT_ROWS - 1) * GARDEN.gap) / PLOT_ROWS;
/** The side panel with tools, seeds and the harvest basket. */
const PANEL = { x: 896, y: 72, width: 368, height: 632 };

export function plotRect(index) {
  const col = index % PLOT_COLS;
  const row = Math.floor(index / PLOT_COLS);
  return {
    x: GARDEN.x + col * (PLOT_W + GARDEN.gap),
    y: GARDEN.y + row * (PLOT_H + GARDEN.gap),
    width: PLOT_W,
    height: PLOT_H,
  };
}

function inside(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Where the tool buttons, seed rows and action buttons sit in the panel. */
export function panelLayout() {
  const tools = [];
  for (let i = 0; i < 4; i += 1) {
    tools.push({ id: ['plant', 'water', 'harvest', 'clear'][i], x: PANEL.x + 12 + i * 89, y: PANEL.y + 34, width: 80, height: 56 });
  }
  const seeds = [];
  CROP_ORDER.forEach((id, i) => {
    seeds.push({ id, x: PANEL.x + 12, y: PANEL.y + 138 + i * 46, width: 344, height: 40 });
  });
  return {
    tools,
    seeds,
    sell: { x: PANEL.x + 12, y: PANEL.y + 472, width: 164, height: 44 },
    endDay: { x: PANEL.x + 188, y: PANEL.y + 472, width: 168, height: 44 },
    start: { x: FIELD.width / 2 - 130, y: 470, width: 260, height: 56 },
  };
}

/** What a click at (x, y) hits, or null. `screen` is the current screen. */
export function hitTest(x, y, screen) {
  if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
    const layout = panelLayout();
    if (inside(layout.start, x, y)) return { kind: 'start' };
    return null;
  }
  if (screen !== SCREEN_PLAY) return null;
  for (let i = 0; i < PLOT_COLS * PLOT_ROWS; i += 1) {
    if (inside(plotRect(i), x, y)) return { kind: 'plot', index: i };
  }
  const layout = panelLayout();
  for (const tool of layout.tools) if (inside(tool, x, y)) return { kind: 'tool', id: tool.id };
  for (const seed of layout.seeds) {
    if (inside(seed, x, y)) {
      const buy = { x: seed.x + seed.width - 62, y: seed.y + 5, width: 54, height: 30 };
      if (inside(buy, x, y)) return { kind: 'buy', id: seed.id };
      return { kind: 'seed', id: seed.id };
    }
  }
  if (inside(layout.sell, x, y)) return { kind: 'sell' };
  if (inside(layout.endDay, x, y)) return { kind: 'endday' };
  return null;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.round(FIELD.width * scale);
    canvas.height = Math.round(FIELD.height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }
  fit();
  window.addEventListener('resize', fit);

  function text(str, x, y, size, color, align = 'left', weight = '600') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function drawWateringCan(x, y, scale, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#5b8dd9';
    roundRect(ctx, -14, -8, 26, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#3f6fb5';
    ctx.fillRect(8, -4, 16, 5);
    ctx.beginPath();
    ctx.moveTo(24, -4);
    ctx.lineTo(32, 4);
    ctx.lineTo(24, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4fc3f7';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(30 + i * 3, 10 + i * 4, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#3f6fb5';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-6, -12, 9, Math.PI, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawLeaf(x, y, size, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, size, size * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** A plant at ripeness 0..1: sprout, leaves, buds, then its ripe fruit. */
  function drawPlant(plot, rect, ripeness, golden) {
    const cx = rect.x + rect.width / 2;
    const base = rect.y + rect.height - 26;
    const crop = plot.crop ? CROPS[plot.crop.id] : null;
    if (!crop) return;
    const id = plot.crop.id;
    const h = 22 + ripeness * 64;
    ctx.strokeStyle = PALETTE.leaf;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, base);
    ctx.lineTo(cx, base - h);
    ctx.stroke();
    if (ripeness < 0.25) {
      drawLeaf(cx - 10, base - 10, 13, -0.6, PALETTE.leafLight);
      drawLeaf(cx + 10, base - 10, 13, 0.6, PALETTE.leafLight);
      return;
    }
    drawLeaf(cx - 15, base - h * 0.45, 17, -0.7, PALETTE.leaf);
    drawLeaf(cx + 15, base - h * 0.55, 17, 0.7, PALETTE.leafLight);
    drawLeaf(cx - 12, base - h * 0.8, 14, -0.5, PALETTE.leafLight);
    drawLeaf(cx + 12, base - h * 0.75, 14, 0.5, PALETTE.leaf);
    if (ripeness < 0.6) {
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(cx, base - h - 5, 6, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (id === 'radish') {
      ctx.fillStyle = PALETTE.radish;
      ctx.beginPath();
      ctx.arc(cx, base - 14, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 6, base - 20, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'lettuce') {
      ctx.fillStyle = PALETTE.lettuce;
      ctx.beginPath();
      ctx.arc(cx, base - 16, 23, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6db33f';
      ctx.beginPath();
      ctx.arc(cx - 7, base - 23, 9, 0, Math.PI * 2);
      ctx.arc(cx + 8, base - 11, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'tomato') {
      ctx.fillStyle = PALETTE.tomato;
      for (const [dx, dy] of [[-14, -20], [12, -28], [0, -13]]) {
        ctx.beginPath();
        ctx.arc(cx + dx, base + dy, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id === 'pumpkin') {
      ctx.fillStyle = PALETTE.pumpkin;
      ctx.beginPath();
      ctx.ellipse(cx, base - 14, 25, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c96a12';
      ctx.lineWidth = 2;
      for (const dx of [-9, 0, 9]) {
        ctx.beginPath();
        ctx.ellipse(cx + dx, base - 14, 5, 17, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (ripeness >= 1) {
      ctx.fillStyle = 'rgba(46,36,24,0.55)';
      roundRect(ctx, cx - 32, rect.y + 6, 64, 20, 10);
      ctx.fill();
      text('READY', cx, rect.y + 17, 12, '#fff', 'center', '800');
    }
    if (golden) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `16px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('✦', cx + 26, rect.y + 22);
    }
  }

  function drawPlot(plot, index, selected, hover) {
    const rect = plotRect(index);
    const wet = plot.moisture > 0;
    ctx.fillStyle = wet ? PALETTE.soilWet : PALETTE.soil;
    roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i += 1) {
      const y = rect.y + (rect.height / 4) * i;
      ctx.beginPath();
      ctx.moveTo(rect.x + 10, y);
      ctx.lineTo(rect.x + rect.width - 10, y);
      ctx.stroke();
    }
    if (wet) {
      ctx.fillStyle = 'rgba(79,195,247,0.35)';
      roundRect(ctx, rect.x + 6, rect.y + rect.height - 22, rect.width - 12, 14, 7);
      ctx.fill();
      text('💧 moist', rect.x + rect.width / 2, rect.y + rect.height - 14, 11, '#cfeeff', 'center');
    }
    if (plot.crop) {
      const crop = CROPS[plot.crop.id];
      const ripe = Math.min(1, plot.crop.growth / crop.days);
      drawPlant(plot, rect, ripe, plot.golden);
      text(`${crop.name} ${plot.crop.growth}/${crop.days}d`, rect.x + rect.width / 2, rect.y + rect.height - 40, 12, '#fff', 'center');
    } else if (plot.weed) {
      ctx.fillStyle = PALETTE.weed;
      for (const [dx, dy] of [[-14, -8], [8, -14], [0, -4], [-4, -20]]) {
        ctx.beginPath();
        ctx.ellipse(rect.x + rect.width / 2 + dx, rect.y + rect.height - 30 + dy, 7, 16, dx / 20, 0, Math.PI * 2);
        ctx.fill();
      }
      text('WEED — clear it!', rect.x + rect.width / 2, rect.y + 18, 12, '#ffe9b8', 'center', '800');
    } else {
      text('empty bed', rect.x + rect.width / 2, rect.y + rect.height / 2, 13, 'rgba(255,255,255,0.45)', 'center');
    }
    if (hover) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 12);
      ctx.stroke();
    }
    if (selected) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      roundRect(ctx, rect.x + 2, rect.y + 2, rect.width - 4, rect.height - 4, 10);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawTopBar(state, best) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 56);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 56, FIELD.width, 3);
    text('☀ Sunny Sprout Garden', 16, 29, 22, PALETTE.ink, 'left', '800');
    // The season calendar: four seasons, seven day-dots each, today in gold.
    const calX = 330;
    SEASONS.forEach((season, s) => {
      const x0 = calX + s * 132;
      text(season, x0 + 4, 13, 11, seasonOf(state.day) === s ? PALETTE.accent : PALETTE.muted, 'left', '800');
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const day = s * DAYS_PER_SEASON + d + 1;
        const cx = x0 + 8 + d * 17;
        const cy = 36;
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        if (day < state.day) {
          ctx.fillStyle = PALETTE.leaf;
          ctx.fill();
        } else if (day === state.day) {
          ctx.fillStyle = PALETTE.gold;
          ctx.fill();
          ctx.strokeStyle = PALETTE.ink;
          ctx.lineWidth = 2;
          ctx.stroke();
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.strokeStyle = PALETTE.panelEdge;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    });
    text(`Day ${state.day}/${TOTAL_DAYS}`, 868, 20, 14, PALETTE.ink, 'left', '800');
    text(`🪙 ${state.coins}`, 868, 42, 15, PALETTE.ink, 'left', '800');
    text(`Goal ${GOAL_COINS}`, 1000, 20, 14, PALETTE.muted, 'left');
    const goalW = 150;
    ctx.fillStyle = '#e8dcc0';
    roundRect(ctx, 1000, 30, goalW, 12, 6);
    ctx.fill();
    ctx.fillStyle = state.coins >= GOAL_COINS ? PALETTE.leaf : PALETTE.gold;
    roundRect(ctx, 1000, 30, goalW * Math.min(1, state.coins / GOAL_COINS), 12, 6);
    ctx.fill();
    text(`Best ${best}`, 1170, 29, 13, PALETTE.muted, 'left');
  }

  function drawPanel(state, selection, hover) {
    const layout = panelLayout();
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 14);
    ctx.stroke();
    text('TOOLS', PANEL.x + 12, PANEL.y + 18, 13, PALETTE.muted, 'left', '800');
    const toolNames = { plant: '🌱 Plant', water: '💧 Water', harvest: '🧺 Pick', clear: '⛏ Clear' };
    layout.tools.forEach((rect, i) => {
      const id = ['plant', 'water', 'harvest', 'clear'][i];
      const active = selection.tool === id;
      ctx.fillStyle = active ? '#ffe9b8' : '#ffffff';
      roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 10);
      ctx.fill();
      ctx.strokeStyle = active ? PALETTE.accent : PALETTE.panelEdge;
      ctx.lineWidth = active ? 3 : 1.5;
      roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 10);
      ctx.stroke();
      if (id === 'water') drawWateringCan(rect.x + 40, rect.y + 26, 0.8, -0.2);
      else text(toolNames[id], rect.x + 40, rect.y + 28, 13, PALETTE.ink, 'center');
      const hint = { plant: 'keys 1-4', water: 'key W', harvest: 'key H', clear: 'key X' }[id];
      text(hint, rect.x + 40, rect.y + 46, 10, PALETTE.muted, 'center');
    });
    text('SEEDS — click a row to plant it, Buy for +1', PANEL.x + 12, PANEL.y + 118, 13, PALETTE.muted, 'left', '800');
    layout.seeds.forEach((row) => {
      const crop = CROPS[row.id];
      const active = selection.tool === 'plant' && selection.seed === row.id;
      const featured = featuredCrop(state.day) === row.id;
      ctx.fillStyle = active ? '#ffe9b8' : '#ffffff';
      roundRect(ctx, row.x, row.y, row.width, row.height, 9);
      ctx.fill();
      ctx.strokeStyle = active ? PALETTE.accent : PALETTE.panelEdge;
      ctx.lineWidth = active ? 2.5 : 1;
      roundRect(ctx, row.x, row.y, row.width, row.height, 9);
      ctx.stroke();
      text(`${crop.name} · ${crop.days}d · sells ${crop.sell}`, row.x + 10, row.y + 14, 13, PALETTE.ink, 'left', '700');
      text(`own ${state.seeds[row.id] ?? 0} · ${crop.blurb}${featured ? ' · ★ 2× TODAY' : ''}`, row.x + 10, row.y + 30, 11, featured ? PALETTE.accent : PALETTE.muted, 'left');
      ctx.fillStyle = PALETTE.leaf;
      roundRect(ctx, row.x + row.width - 62, row.y + 5, 54, 30, 7);
      ctx.fill();
      text(`Buy ${crop.cost}`, row.x + row.width - 35, row.y + 21, 12, '#fff', 'center', '800');
    });
    text('HARVEST BASKET', PANEL.x + 12, PANEL.y + 336, 13, PALETTE.muted, 'left', '800');
    CROP_ORDER.forEach((id, i) => {
      const y = PANEL.y + 360 + i * 24;
      const crop = CROPS[id];
      const count = state.basket[id] ?? 0;
      const value = count * (featuredCrop(state.day) === id ? crop.sell * 2 : crop.sell);
      text(`${crop.name}`, PANEL.x + 12, y, 13, PALETTE.ink, 'left');
      text(`× ${count}`, PANEL.x + 150, y, 13, PALETTE.ink, 'left');
      text(count > 0 ? `worth ${value} 🪙` : '—', PANEL.x + 210, y, 13, count > 0 ? PALETTE.accent : PALETTE.muted, 'left');
    });
    const total = CROP_ORDER.reduce((sum, id) => sum + (state.basket[id] ?? 0), 0);
    let basketCoins = 0;
    for (const id of CROP_ORDER) {
      basketCoins += (state.basket[id] ?? 0) * (featuredCrop(state.day) === id ? CROPS[id].sell * 2 : CROPS[id].sell);
    }
    text(`Basket value now: ${basketCoins} 🪙 (${total} crops)`, PANEL.x + 12, PANEL.y + 456, 13, PALETTE.ink, 'left', '700');
    ctx.fillStyle = total > 0 ? PALETTE.accent : '#c9b98f';
    roundRect(ctx, layout.sell.x, layout.sell.y, layout.sell.width, layout.sell.height, 10);
    ctx.fill();
    text('💰 Sell basket', layout.sell.x + layout.sell.width / 2, layout.sell.y + 23, 14, '#fff', 'center', '800');
    ctx.fillStyle = '#2e7d32';
    roundRect(ctx, layout.endDay.x, layout.endDay.y, layout.endDay.width, layout.endDay.height, 10);
    ctx.fill();
    text('🌙 End Day (Space)', layout.endDay.x + layout.endDay.width / 2, layout.endDay.y + 23, 14, '#fff', 'center', '800');
    text('Watered soil grows crops overnight and stays', PANEL.x + 12, PANEL.y + 536, 12, PALETTE.muted, 'left');
    text('moist into tomorrow. Weeds block beds — clear', PANEL.x + 12, PANEL.y + 554, 12, PALETTE.muted, 'left');
    text('them with the trowel. P pauses · M mutes.', PANEL.x + 12, PANEL.y + 572, 12, PALETTE.muted, 'left');
    if (hover) {
      const hit = hitTest(hover.x, hover.y, SCREEN_PLAY);
      if (hit && hit.kind === 'plot') {
        const rect = plotRect(hit.index);
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 3;
        roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 12);
        ctx.stroke();
      }
    }
  }

  function drawParticles(particles) {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'drop') {
        ctx.fillStyle = PALETTE.water;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = PALETTE.gold;
        ctx.font = `14px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('✦', p.x, p.y);
      } else {
        ctx.fillStyle = p.color ?? PALETTE.gold;
        ctx.font = `800 15px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(p.label, p.x, p.y);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawMessage(message) {
    if (!message) return;
    ctx.fillStyle = 'rgba(46,36,24,0.82)';
    const w = Math.min(760, ctx.measureText(message).width + 40);
    roundRect(ctx, FIELD.width / 2 - w / 2, FIELD.height - 34, w, 26, 13);
    ctx.fill();
    text(message, FIELD.width / 2, FIELD.height - 20, 13, '#fff', 'center');
  }

  function drawOverlay(title, lines, buttonLabel) {
    ctx.fillStyle = 'rgba(30,45,25,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, FIELD.width / 2 - 330, 120, 660, 420, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, FIELD.width / 2 - 330, 120, 660, 420, 18);
    ctx.stroke();
    text(title, FIELD.width / 2, 175, 34, PALETTE.ink, 'center', '800');
    lines.forEach((line, i) => {
      text(line, FIELD.width / 2, 225 + i * 30, 16, PALETTE.ink, 'center');
    });
    const layout = panelLayout();
    ctx.fillStyle = PALETTE.accent;
    roundRect(ctx, layout.start.x, layout.start.y, layout.start.width, layout.start.height, 12);
    ctx.fill();
    text(buttonLabel, FIELD.width / 2, layout.start.y + 29, 18, '#fff', 'center', '800');
  }

  function draw(state, screen, best, selection, particles, hover, muted) {
    // Sky and grass.
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.sky);
    sky.addColorStop(0.6, '#dff3d8');
    sky.addColorStop(1, PALETTE.grass);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 640, FIELD.width, 80);
    drawTopBar(state, best);
    state.plots.forEach((plot, index) => {
      drawPlot(plot, index, false, false);
    });
    drawPanel(state, selection, screen === SCREEN_PLAY ? hover : null);
    drawParticles(particles);
    if (screen === SCREEN_PLAY && selection.tool === 'water' && hover && hover.x > 0) {
      drawWateringCan(hover.x, hover.y - 10, 1, -0.35);
    }
    if (muted) text('🔇 muted', FIELD.width - 16, FIELD.height - 20, 12, PALETTE.muted, 'right');
    drawMessage(state.message);
    if (screen === SCREEN_TITLE) {
      drawOverlay('☀ Sunny Sprout Garden', [
        'Grow a garden through four seasons in 28 days.',
        'Plant seeds, water the beds, pick ripe crops and sell them.',
        `Reach ${GOAL_COINS} coins by the end of Winter to win the season.`,
        'Radishes are quick, pumpkins are rich — and each season',
        'pays double for one crop. Watch the calendar up top!',
      ], '▶ Start gardening');
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('Paused', ['Take a breath. The garden waits for you.', 'Press P or click to keep gardening.'], '▶ Resume');
    } else if (screen === SCREEN_OVER) {
      const total = state.coins + CROP_ORDER.reduce((s, id) => s + (state.basket[id] ?? 0) * CROPS[id].sell, 0);
      drawOverlay(state.won ? '🏆 Season Complete — You Win!' : '🍂 Season Over', [
        state.won
          ? `Your garden earned ${total} coins — past the ${GOAL_COINS} goal!`
          : `You finished with ${total} coins — the goal was ${GOAL_COINS}.`,
        `Harvested ${state.harvested} crops · planted ${state.planted} · watered ${state.watered} times.`,
        `Best purse so far: ${Math.max(best, total)} coins.`,
        'Try a new season: plant for the featured crop and',
        'keep every bed watered so nothing sleeps a day.',
      ], '↻ Play again');
    }
  }

  return { draw, fit };
}
