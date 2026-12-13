// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and day over, with the little shop as an
// overlay on play.
//
// ?seed=N fixes the fish and the weather. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, FIELD, SHOP, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BITE, EVENT_CATCH, EVENT_OVER, EVENT_SNAP, PHASE_BITE, PHASE_IDLE } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SHOP, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SHOP_BUTTON, SHOP_CLOSE, SHOP_ROWS } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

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
    // Storage can be off (private windows): the best day then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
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
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each catch.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Memancing. Capai target sebelum senja.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.dayValue > best) {
      best = world.state.dayValue;
      saveBest(best);
    }
    announce(world.state.win ? 'Menang! Hari berakhir.' : 'Hari berakhir di bawah target.');
  }

  function inside(rect, point) {
    return point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;
  }

  /** A click while playing: the shop's buttons, or the water to cast, or the bite to hook. */
  function handleClick(point) {
    if (screen !== SCREEN_PLAY) return;
    if (world.state.shopOpen) {
      if (inside(SHOP_CLOSE, point)) {
        world.state.shopOpen = false;
        announce('Toko ditutup.');
        return;
      }
      for (let index = 0; index < SHOP_ROWS.length; index += 1) {
        if (inside(SHOP_ROWS[index], point) && world.buy(SHOP[index].id)) {
          announce(SHOP[index].name + ' dibeli.');
        }
      }
      return;
    }
    if (inside(SHOP_BUTTON, point)) {
      world.state.shopOpen = true;
      announce('Toko dibuka. Waktu hari dijeda.');
      return;
    }
    if (world.state.phase === PHASE_BITE) {
      // A click during the bite hooks the fish (the step below reads the held reel state).
      return;
    }
    if (world.state.phase === PHASE_IDLE && point.y > FIELD.waterY) {
      world.castAt(point.x);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const buyIndex = input.takeBuy();
    // The click that starts the game must not also cast the line in the same frame.
    const startedHere = (screen === SCREEN_TITLE || screen === SCREEN_OVER) && (actions & ACTION_CONFIRM) !== 0;
    if (world.state.shopOpen && buyIndex >= 0 && buyIndex < SHOP.length) {
      if (world.buy(SHOP[buyIndex].id)) announce(SHOP[buyIndex].name + ' dibeli.');
    }
    if (actions & ACTION_SHOP && screen === SCREEN_PLAY) {
      world.state.shopOpen = !world.state.shopOpen;
      announce(world.state.shopOpen ? 'Toko dibuka.' : 'Toko ditutup.');
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_CONFIRM && screen === SCREEN_PLAY && !world.state.shopOpen) {
      if (world.state.phase === PHASE_IDLE) world.castAt(world.state.anglerX + 240);
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY && !world.state.shopOpen) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Memancing lagi.');
    }
    if (startedHere) {
      input.takeClicks();
      return;
    }
    for (const click of input.takeClicks()) {
      handleClick(renderer.toLogical(click.x, click.y));
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { move: 0, cast: false, castX: 0, hook: false, reel: false }, true);
      return;
    }
    const hookNow = world.state.phase === PHASE_BITE && input.reelHeld();
    const events = world.step(
      STEP,
      { move: input.direction(), cast: false, castX: 0, hook: hookNow, reel: input.reelHeld() },
      false,
    );
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_CATCH) announce(world.state.message);
    else if (events & EVENT_SNAP) announce(world.state.message);
    else if (events & EVENT_BITE) announce('Strike! Tekan Spasi atau klik!');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the day run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('Memancing di Danau Senja. Tekan Spasi atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
