// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward from a
// fresh world, steered by the good autopilot (pilot.js), so the frame is what a short game really
// looks like and the same seed always gives the same frame:
// - start: the title over a lake where a line is already in the water and fish swim below.
// - play: mid-day, two fish already logged and a third on the end of the line being reeled in.
// - end: a whole day played well to the dusk summary, log and total value on show.
import { STEP } from './config.js';
import { goodPilot } from './pilot.js';
import { EVENT_OVER, PHASE_HOOKED } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 400;

function runSteps(world, seconds, pilot) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const events = world.step(STEP, pilot ? pilot(world.state) : { move: 0, cast: false, castX: 0, hook: false, reel: false }, false);
    if (events & EVENT_OVER) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best value to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play' || name === 'shop') {
    // Fish until two catches are logged and a third fish is on the line.
    const steps = Math.floor(PLAY_LIMIT_SECONDS / STEP);
    for (let index = 0; index < steps; index += 1) {
      world.step(STEP, goodPilot(world.state), false);
      if (world.state.caughtCount >= 2 && world.state.phase === PHASE_HOOKED) break;
    }
    if (name === 'shop') world.state.shopOpen = true;
    return { screen: SCREEN_PLAY, best: world.state.dayValue };
  }
  if (name === 'end') {
    runSteps(world, END_LIMIT_SECONDS, goodPilot);
    return { screen: SCREEN_OVER, best: world.state.dayValue };
  }
  world.castAt(760);
  runSteps(world, START_SECONDS, null);
  return { screen: SCREEN_TITLE, best: 0 };
}
