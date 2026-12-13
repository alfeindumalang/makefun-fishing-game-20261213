// The game's rules and state, with no drawing and no browser in it: the angler, the cast line,
// the fish swimming below, the bite, the reeling fight, the day's catch log, the shop and the
// day clock. step() advances one fixed step and returns what happened as bit flags, so the
// caller can react without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns, except the small catch-log entries.
import { DAY_SECONDS, FIELD, SHOP, SPECIES, TARGET_VALUE } from './config.js';

export const PHASE_IDLE = 'idle';
export const PHASE_WAITING = 'waiting';
export const PHASE_BITE = 'bite';
export const PHASE_HOOKED = 'hooked';
export const PHASE_CAUGHT = 'caught';
export const PHASE_ESCAPED = 'escaped';

export const EVENT_BITE = 1;
export const EVENT_HOOK = 2;
export const EVENT_CATCH = 4;
export const EVENT_ESCAPE = 8;
export const EVENT_SNAP = 16;
export const EVENT_OVER = 32;

const ANGLER_SPEED = 280;
const ANGLER_MIN_X = 70;
const ANGLER_MAX_X = 1210;
const CAST_MIN_X = 180;
const CAST_MAX_X = 1240;
const BITE_WINDOW = 1.5;
const CAUGHT_PAUSE = 1.4;
const ESCAPED_PAUSE = 1.4;
const HOOK_START_DIST = 100;
const HOOK_ESCAPE_DIST = 130;
const REEL_RATE = 20;
const TENSION_REEL = 18;
const TENSION_DECAY = 30;
const AMBIENT_FISH = 9;

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function createWorld(random) {
  const ambient = [];
  for (let index = 0; index < AMBIENT_FISH; index += 1) {
    ambient.push({ x: 0, y: 0, vx: 0, size: 0, species: 0, wiggle: 0 });
  }
  const hook = { species: 0, dist: 0, tension: 0, tensionMax: 100, stamina: 100, surgeT: 0, surgeOn: false };
  const bobber = { x: 0, y: 0, dip: 0 };
  const state = {
    phase: PHASE_IDLE,
    elapsed: 0,
    timeLeft: DAY_SECONDS,
    dayValue: 0,
    coins: 0,
    caughtCount: 0,
    log: [],
    message: '',
    messageUntil: 0,
    anglerX: 180,
    castX: 0,
    bobber,
    biteIn: 0,
    biteWindow: 0,
    hook,
    splash: 0,
    splashX: 0,
    upgrades: { bait: false, rod: false, scent: false },
    shopOpen: false,
    over: false,
    win: false,
    ambient,
  };

  function seedAmbient() {
    for (let index = 0; index < ambient.length; index += 1) {
      const fish = ambient[index];
      fish.x = random() * FIELD.width;
      fish.y = FIELD.waterY + 60 + random() * 320;
      fish.vx = (random() < 0.5 ? -1 : 1) * (14 + random() * 26);
      fish.size = 26 + random() * 26;
      fish.species = Math.floor(random() * SPECIES.length);
      fish.wiggle = random() * Math.PI * 2;
    }
  }

  function reset() {
    state.phase = PHASE_IDLE;
    state.elapsed = 0;
    state.timeLeft = DAY_SECONDS;
    state.dayValue = 0;
    state.coins = 0;
    state.caughtCount = 0;
    state.log.length = 0;
    state.message = '';
    state.messageUntil = 0;
    state.anglerX = 180;
    state.castX = 0;
    bobber.x = 0;
    bobber.y = 0;
    bobber.dip = 0;
    state.biteIn = 0;
    state.biteWindow = 0;
    hook.species = 0;
    hook.dist = 0;
    hook.tension = 0;
    hook.tensionMax = 100;
    hook.stamina = 100;
    hook.surgeT = 0;
    hook.surgeOn = false;
    state.splash = 0;
    state.upgrades.bait = false;
    state.upgrades.rod = false;
    state.upgrades.scent = false;
    state.shopOpen = false;
    state.over = false;
    state.win = false;
    seedAmbient();
  }

  function showMessage(text, seconds) {
    state.message = text;
    state.messageUntil = state.elapsed + seconds;
  }

  function biteDelay() {
    const base = 2 + random() * 3;
    return state.upgrades.bait ? base * 0.65 : base;
  }

  function rollSpecies() {
    let total = 0;
    const weights = [];
    for (let index = 0; index < SPECIES.length; index += 1) {
      let weight = SPECIES[index].weight;
      if (state.upgrades.bait && SPECIES[index].value >= 12000) weight *= 1.6;
      if (state.upgrades.scent && SPECIES[index].id === 'arwana') weight *= 3;
      weights.push(weight);
      total += weight;
    }
    let pick = random() * total;
    for (let index = 0; index < SPECIES.length; index += 1) {
      pick -= weights[index];
      if (pick <= 0) return index;
    }
    return 0;
  }

  /** Put the line in the water at `x` (a cast). Returns false when the rod is busy. */
  function castAt(x) {
    if (state.phase !== PHASE_IDLE || state.over || state.shopOpen) return false;
    state.castX = clamp(x, CAST_MIN_X, CAST_MAX_X);
    bobber.x = state.castX;
    state.phase = PHASE_WAITING;
    state.biteIn = biteDelay();
    return true;
  }

  function startHook() {
    hook.species = rollSpecies();
    hook.dist = HOOK_START_DIST;
    hook.tension = 0;
    hook.tensionMax = state.upgrades.rod ? 140 : 100;
    hook.stamina = 100;
    hook.surgeT = 0.6 + random() * 1.2;
    hook.surgeOn = false;
    state.phase = PHASE_HOOKED;
  }

  function clockText() {
    const left = Math.max(0, Math.ceil(state.timeLeft));
    const minutes = Math.floor(left / 60);
    const seconds = left % 60;
    return minutes + ':' + (seconds < 10 ? '0' : '') + seconds;
  }

  function catchFish() {
    const species = SPECIES[hook.species];
    state.dayValue += species.value;
    state.coins += species.value;
    state.caughtCount += 1;
    state.log.push({ name: species.name, value: species.value, clock: clockText() });
    state.splash = 1;
    state.splashX = bobber.x;
    showMessage('Tertangkap! ' + species.name + ' +' + species.value.toLocaleString('id-ID'), CAUGHT_PAUSE);
    state.phase = PHASE_CAUGHT;
    state.biteWindow = CAUGHT_PAUSE;
    return EVENT_CATCH;
  }

  function loseFish(escaped) {
    const species = SPECIES[hook.species];
    state.splash = 0.6;
    state.splashX = bobber.x;
    showMessage(
      escaped ? species.name + ' lepas... terlalu jauh!' : 'Tali putus! ' + species.name + ' kabur!',
      ESCAPED_PAUSE,
    );
    state.phase = PHASE_ESCAPED;
    state.biteWindow = ESCAPED_PAUSE;
    return escaped ? EVENT_ESCAPE : EVENT_SNAP;
  }

  /** Buy a shop item with earned coins. Returns true when the purchase went through. */
  function buy(itemId) {
    if (state.over) return false;
    let item = null;
    for (let index = 0; index < SHOP.length; index += 1) {
      if (SHOP[index].id === itemId) item = SHOP[index];
    }
    if (item === null || state.upgrades[itemId] || state.coins < item.price) return false;
    state.coins -= item.price;
    state.upgrades[itemId] = true;
    showMessage(item.name + ' dibeli!', 2);
    return true;
  }

  /**
   * One fixed step. `input` is { move, cast, castX, hook, reel }. With `harmless` set (the title
   * screen's backdrop) the lake lives but the clock never runs and nothing bites or scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;

    // The lake itself always moves: ambient fish, the bobber's bob, the splash fading.
    for (let index = 0; index < ambient.length; index += 1) {
      const fish = ambient[index];
      fish.x += fish.vx * dt;
      fish.wiggle += dt * 6;
      if (fish.vx > 0 && fish.x > FIELD.width + 60) fish.x = -60;
      else if (fish.vx < 0 && fish.x < -60) fish.x = FIELD.width + 60;
    }
    if (state.splash > 0) state.splash = Math.max(0, state.splash - dt * 0.8);
    if (state.phase === PHASE_WAITING || state.phase === PHASE_BITE || state.phase === PHASE_HOOKED) {
      bobber.y = FIELD.waterY + 6 + Math.sin(state.elapsed * 3.1) * 2 + bobber.dip;
    }
    if (state.message !== '' && state.elapsed > state.messageUntil) state.message = '';

    if (harmless || state.shopOpen || state.over) return events;

    // The angler walks the pier.
    if (input && input.move) {
      state.anglerX = clamp(state.anglerX + input.move * ANGLER_SPEED * dt, ANGLER_MIN_X, ANGLER_MAX_X);
    }

    // The day clock runs out: the day is scored.
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.over = true;
      state.win = state.dayValue >= TARGET_VALUE;
      state.phase = PHASE_IDLE;
      return events | EVENT_OVER;
    }

    if (state.phase === PHASE_IDLE) {
      if (input && input.cast) castAt(input.castX || state.anglerX + 240);
      return events;
    }

    if (state.phase === PHASE_WAITING) {
      state.biteIn -= dt;
      if (state.biteIn <= 0) {
        state.phase = PHASE_BITE;
        state.biteWindow = BITE_WINDOW;
        bobber.dip = 9;
        events |= EVENT_BITE;
      }
      return events;
    }

    if (state.phase === PHASE_BITE) {
      state.biteWindow -= dt;
      if (input && input.hook) {
        bobber.dip = 0;
        startHook();
        events |= EVENT_HOOK;
      } else if (state.biteWindow <= 0) {
        bobber.dip = 0;
        state.phase = PHASE_IDLE;
        showMessage('Ikan pergi... lempar lagi!', 1.6);
      }
      return events;
    }

    if (state.phase === PHASE_HOOKED) {
      const species = SPECIES[hook.species];
      hook.surgeT -= dt;
      if (hook.surgeT <= 0) {
        hook.surgeOn = !hook.surgeOn;
        hook.surgeT = hook.surgeOn ? 0.5 + random() * 0.7 : 0.9 + random() * 1.4;
      }
      const tired = 0.45 + 0.55 * (hook.stamina / 100);
      const pull = (hook.surgeOn ? 8 : 2.5) * species.strength * tired;
      const reeling = input && input.reel;
      const reelRate = REEL_RATE * (state.upgrades.rod ? 1.25 : 1);
      if (reeling) {
        hook.dist -= reelRate * dt;
        hook.tension += TENSION_REEL * dt;
        hook.stamina = Math.max(0, hook.stamina - 6 * dt);
        if (hook.surgeOn) hook.tension += 10 * species.strength * dt;
      } else {
        hook.tension -= TENSION_DECAY * dt;
      }
      hook.dist += pull * dt;
      hook.tension = clamp(hook.tension, 0, hook.tensionMax + 40);
      bobber.dip = hook.surgeOn ? 6 : 2;
      if (hook.tension >= hook.tensionMax) return events | loseFish(false);
      if (hook.dist <= 0) return events | catchFish();
      if (hook.dist >= HOOK_ESCAPE_DIST) return events | loseFish(true);
      return events;
    }

    if (state.phase === PHASE_CAUGHT || state.phase === PHASE_ESCAPED) {
      state.biteWindow -= dt;
      if (state.biteWindow <= 0) {
        bobber.dip = 0;
        state.phase = PHASE_IDLE;
      }
      return events;
    }

    return events;
  }

  reset();
  return { state, reset, step, castAt, buy, clockText };
}
