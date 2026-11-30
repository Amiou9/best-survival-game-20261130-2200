// Keyboard and pointer input. Held keys steer; one-shot presses (start, pause, gather,
// eat, build, craft) are queued as bit flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_INTERACT = 4;
export const ACTION_USE = 8;
export const ACTION_BUILD = 16;
export const ACTION_CRAFT = 32;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const INTERACT = new Set(['KeyE']);
const USE = new Set(['KeyQ', 'KeyF']);
const BUILD = new Set(['KeyB']);
const CRAFT = new Set(['KeyT']);
const DIGITS = new Set(['Digit1', 'Digit2', 'Digit3', 'Digit4']);

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  let digit = -1;
  let click = null;
  let mouseX = 0;
  let mouseY = 0;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)) {
      held.add(event.code);
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (INTERACT.has(event.code)) {
      held.add(event.code);
      if (!event.repeat) actions |= ACTION_INTERACT;
    } else if (USE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_USE;
    } else if (BUILD.has(event.code)) {
      if (!event.repeat) actions |= ACTION_BUILD;
    } else if (CRAFT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CRAFT;
    } else if (DIGITS.has(event.code)) {
      digit = Number(event.code.slice(-1)) - 1;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    click = { x: mouseX, y: mouseY };
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  });

  function hasAny(codes) {
    for (const code of codes) if (held.has(code)) return true;
    return false;
  }

  return {
    /** Normalised steering vector from the held movement keys. */
    move() {
      const x = (hasAny(RIGHT) ? 1 : 0) - (hasAny(LEFT) ? 1 : 0);
      const y = (hasAny(DOWN) ? 1 : 0) - (hasAny(UP) ? 1 : 0);
      const length = Math.hypot(x, y);
      if (length < 0.001) return { x: 0, y: 0 };
      return { x: x / length, y: y / length };
    },
    interactHeld() {
      return hasAny(INTERACT);
    },
    /** The mouse position in canvas pixels. */
    mouse() {
      return { x: mouseX, y: mouseY };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last digit key (1-4) pressed, as a 0-based index, or -1. */
    takeDigit() {
      const taken = digit;
      digit = -1;
      return taken;
    },
    /** The last pointer click in canvas pixels, or null. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
