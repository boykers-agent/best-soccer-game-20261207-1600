// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world, both teams driven by the game's own
// autopilot, so the frame is what a real match looks like and the same seed
// always gives the same frame. No scene is painted by hand.
import { MATCH_SECONDS, STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL_AWAY, EVENT_GOAL_HOME } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const IDLE = { x: 0, y: 0 };

function runFor(world, seconds) {
  let events = 0;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    events = world.step(STEP, IDLE, false, 0, null, true);
    if (events & EVENT_FULLTIME) break;
  }
  return events;
}

function runUntilGoal(world, limitSeconds) {
  const steps = Math.floor(limitSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, IDLE, false, 0, null, true);
    if (events & (EVENT_GOAL_HOME | EVENT_GOAL_AWAY)) return true;
    if (events & EVENT_FULLTIME) return false;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best result to show. Any unknown name is the title scene.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    world.reset();
    // Play until the Foxes score once (or a minute passes), then a few more
    // seconds of open play, so the frame shows a live match with a score.
    runUntilGoal(world, 75);
    if (world.state.phase === 'goal') {
      // Let the celebration finish and the next kickoff settle.
      runFor(world, 4);
    }
    runFor(world, 6);
    return { screen: SCREEN_PLAY, best: null };
  }
  if (name === 'goal') {
    world.reset();
    runUntilGoal(world, 150);
    if (world.state.phase === 'goal') {
      // 0.8 seconds into the celebration: banner up, crowd jumping.
      runFor(world, 0.8);
      return { screen: SCREEN_PLAY, best: null };
    }
    // No goal came in the window: play on and show a live frame instead.
    runFor(world, 6);
    return { screen: SCREEN_PLAY, best: null };
  }
  if (name === 'end') {
    world.reset();
    runFor(world, MATCH_SECONDS + 2);
    const s = world.state;
    return { screen: SCREEN_OVER, best: `FOX ${s.scoreHome} : ${s.scoreAway} GUL` };
  }
  world.reset();
  return { screen: SCREEN_TITLE, best: null };
}
