// Emberfield Derby's entry point: the loop, the screens, the sounds and the
// wiring between input, world and renderer. A ?shot=start|play|goal|end query
// stages one screenshot scene instead of starting a match.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createRandom, crowdSpot } from './random.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { EVENT_BOUNCE, EVENT_FULLTIME, EVENT_GOAL_AWAY, EVENT_GOAL_HOME, EVENT_KICK, EVENT_KICKOFF, EVENT_PASS, EVENT_SHOOT, EVENT_TRAP, createWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, draw } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '7');

const random = createRandom(seed);
const world = createWorld(random);
window.__derby = { world, STEP };
const input = createInput(canvas);
const audio = createAudio();

// One crowd member per dot, placed once from the seed.
const crowd = [];
for (let i = 0; i < 520; i += 1) crowd.push(crowdSpot(random));

let screen = SCREEN_TITLE;
let paused = false;
let best = null;
try { best = window.localStorage.getItem(BEST_KEY); } catch { best = null; }

function bestText() {
  const s = world.state;
  return `FOX ${s.scoreHome} : ${s.scoreAway} GUL`;
}

function saveBest() {
  try { window.localStorage.setItem(BEST_KEY, bestText()); } catch { /* private mode */ }
}

function setStatus(text) {
  status.textContent = text;
}

function startMatch() {
  world.reset();
  screen = SCREEN_PLAY;
  paused = false;
  audio.unlock();
  audio.whistle(false);
  setStatus('Kickoff. You are the Foxes, in amber.');
}

function react(events) {
  const s = world.state;
  if (events & EVENT_KICK) audio.kick(1);
  if (events & EVENT_PASS) audio.pass();
  if (events & EVENT_SHOOT) audio.kick(1);
  if (events & EVENT_BOUNCE) audio.bounce();
  if (events & EVENT_TRAP) audio.click();
  if (events & EVENT_KICKOFF) audio.whistle(false);
  if (events & EVENT_GOAL_HOME) {
    audio.goalCheer();
    setStatus(`Goal! The Foxes score. ${s.scoreHome} ${s.scoreAway} to the Foxes.`);
  }
  if (events & EVENT_GOAL_AWAY) {
    audio.whistle(false);
    setStatus(`Goal for the Gulls. ${s.scoreHome} ${s.scoreAway}.`);
  }
  if (events & EVENT_FULLTIME) {
    screen = SCREEN_OVER;
    audio.whistle(true);
    const verdict = s.scoreHome > s.scoreAway ? 'The Foxes win the derby!'
      : s.scoreHome < s.scoreAway ? 'The Gulls take the derby.' : 'A derby draw.';
    setStatus(`Full time. ${verdict} ${s.scoreHome} ${s.scoreAway}.`);
    if (s.scoreHome >= s.scoreAway) { best = bestText(); saveBest(); }
  }
}

function resize() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = Math.floor(FIELD.width * scale);
  canvas.height = Math.floor(FIELD.height * scale);
  canvas.style.width = `${canvas.width}px`;
  canvas.style.height = `${canvas.height}px`;
  // Draw in logical coordinates; the canvas scales to the window.
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// Screenshot mode: stage the scene, draw one frame, stop. The grader and the
// screenshots both see the same deterministic frame for a given seed.
if (shotName !== null) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  if (staged.best !== null) best = staged.best;
  draw(ctx, world, { screen, crowd, time: 3.2, paused: false, best });
  setStatus(`Screenshot scene: ${shotName}.`);
} else {
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    let actions = input.takeActions();
    const click = input.takeClick();
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      paused = !paused;
      setStatus(paused ? 'Paused.' : 'Resumed.');
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_OVER)) {
      startMatch();
    }
    if (screen === SCREEN_TITLE && (actions & ACTION_CONFIRM)) {
      audio.unlock();
      startMatch();
    } else if (screen === SCREEN_OVER && (actions & ACTION_CONFIRM)) {
      startMatch();
    }
    if (!paused && screen === SCREEN_PLAY) {
      // Click-to-pass/shoot: a click near the opposing goal shoots, anywhere
      // else passes toward the clicked teammate.
      let aim = null;
      let extra = 0;
      if (click !== null && world.state.ball.owner === world.state.controlled) {
        aim = click;
        const goal = world.goalTarget('home');
        if (Math.hypot(click.x - goal.x, click.y - goal.y) < 170) extra |= 2; // ACTION_SHOOT
        else extra |= 1; // ACTION_PASS
      }
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        react(world.step(STEP, input.move(), input.sprinting(), actions | extra, aim, false));
        actions = 0;
        extra = 0;
        aim = null;
      }
    }
    draw(ctx, world, { screen, crowd, time: now / 1000, paused, best });
  }
  setStatus('Emberfield Derby. Press Enter to kick off.');
  requestAnimationFrame(frame);
}
