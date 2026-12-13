// Autopilots that play the real rules, shared by the screenshot scenes (shots.js) and by the
// offline play-tests: a good angler who casts, hooks on the bite and reels with the tension in
// mind, and a careless one who casts and hooks but never reels, so the fish always gets away.
import { PHASE_BITE, PHASE_HOOKED, PHASE_IDLE } from './world.js';

/** Cast, hook on the bite, reel while the line is safe, let go before it snaps. */
export function goodPilot(state) {
  const input = { move: 0, cast: false, castX: 0, hook: false, reel: false };
  if (state.phase === PHASE_IDLE) {
    input.cast = true;
    input.castX = state.anglerX + 240;
  } else if (state.phase === PHASE_BITE) {
    input.hook = true;
  } else if (state.phase === PHASE_HOOKED) {
    input.reel = state.hook.tension < state.hook.tensionMax * 0.62;
  }
  return input;
}

/** Casts and hooks, but never reels: every hooked fish swims off, so the day ends at zero. */
export function badPilot(state) {
  const input = { move: 0, cast: false, castX: 0, hook: false, reel: false };
  if (state.phase === PHASE_IDLE) {
    input.cast = true;
    input.castX = state.anglerX + 240;
  } else if (state.phase === PHASE_BITE) {
    input.hook = true;
  }
  return input;
}

/** Reels flat out and never lets go: the line snaps on the first strong fish. */
export function snapPilot(state) {
  const input = goodPilot(state);
  if (state.phase === PHASE_HOOKED) input.reel = true;
  return input;
}
