// Mouse and keyboard: clicks land on plots and panel buttons, keys pick
// tools and seeds, Space ends the day, P pauses, M mutes.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;
  let hover = { x: -1, y: -1 };

  function toLocal(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    click = toLocal(event);
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointermove', (event) => {
    hover = toLocal(event);
  });
  canvas.addEventListener('pointerleave', () => {
    hover = { x: -1, y: -1 };
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === ' ') {
      actions |= ACTION_END_DAY;
      event.preventDefault();
    } else if (event.key.toLowerCase() === 'p' || event.key === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (event.key.toLowerCase() === 'm') {
      actions |= ACTION_MUTE;
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
  });

  /** Keys held down right now (checked fresh each frame). */
  function pressed(key) {
    return keys.has(key);
  }

  /** One-shot actions since the last call, plus the click that caused them. */
  function takeActions() {
    const taken = actions;
    const takenClick = click;
    actions = 0;
    click = null;
    return { actions: taken, click: takenClick, hover };
  }

  function mouse() {
    return hover;
  }

  return { pressed, takeActions, mouse };
}
