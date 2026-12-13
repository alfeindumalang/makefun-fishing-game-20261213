// Keyboard and pointer input. Held keys give a steering direction; one-shot presses (start or
// restart, pause, shop) are queued as bit flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice. Pointer clicks are queued with their client
// coordinates (the caller turns them into playfield coordinates); holding the pointer or Space
// reels the line in.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOP = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SHOP = new Set(['KeyB']);
const BUY_KEYS = new Map([['Digit1', 0], ['Digit2', 1], ['Digit3', 2], ['Numpad1', 0], ['Numpad2', 1], ['Numpad3', 2]]);

export function createInput(target) {
  let left = false;
  let right = false;
  let reelKey = false;
  let pointerHeld = false;
  let actions = 0;
  let buyIndex = -1;
  const clicks = [];

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      reelKey = true;
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (SHOP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SHOP;
    } else if (BUY_KEYS.has(event.code)) {
      if (!event.repeat) buyIndex = BUY_KEYS.get(event.code);
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (CONFIRM.has(event.code)) reelKey = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    reelKey = false;
    pointerHeld = false;
  });
  target.addEventListener('pointerdown', (event) => {
    pointerHeld = true;
    actions |= ACTION_CONFIRM;
    clicks.push({ x: event.clientX, y: event.clientY });
  });
  target.addEventListener('pointerup', () => {
    pointerHeld = false;
  });
  target.addEventListener('pointercancel', () => {
    pointerHeld = false;
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** True while Space or the pointer is held down: reel the line in. */
    reelHeld() {
      return reelKey || pointerHeld;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The queued pointer clicks since the last call, in client coordinates. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    /** The shop item (0, 1, 2) a number key asked to buy since the last call, or -1. */
    takeBuy() {
      const taken = buyIndex;
      buyIndex = -1;
      return taken;
    },
  };
}
