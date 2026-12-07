// Emberfield Derby — every tuning number, colour and team in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle, inside the stands. Goals sit on its left/right edges. */
export const PITCH = { x: 90, y: 84, width: 1100, height: 552 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A full match, in real seconds; the clock shows it scaled to 90 minutes. */
export const MATCH_SECONDS = 150;

/** Goal mouth height, in pitch units. */
export const GOAL_HEIGHT = 150;

export const TEAMS = {
  home: {
    name: 'Emberfield Foxes',
    short: 'FOX',
    shirt: '#f59e0b',
    trim: '#7c2d12',
    shorts: '#1f2937',
    socks: '#f59e0b',
  },
  away: {
    name: 'Harbor Gulls',
    short: 'GUL',
    shirt: '#0ea5a5',
    trim: '#134e4a',
    shorts: '#f8fafc',
    socks: '#0ea5a5',
  },
};

/** 5-a-side: 1 keeper, 2 defenders, 2 forwards. x/y are pitch fractions. */
export const FORMATION = [
  { role: 'GK', x: 0.05, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.28 },
  { role: 'DF', x: 0.24, y: 0.72 },
  { role: 'FW', x: 0.44, y: 0.32 },
  { role: 'FW', x: 0.44, y: 0.68 },
];

export const PLAYER = {
  radius: 15,
  walkSpeed: 205,
  sprintSpeed: 295,
  accel: 1500,
  staminaMax: 100,
  sprintDrain: 26,
  staminaRegen: 13,
  kickRadius: 30,
  dribbleOffset: 24,
};

export const BALL = {
  radius: 9,
  friction: 0.62,
  stopSpeed: 8,
  passSpeed: 520,
  shootSpeed: 780,
  maxSpeed: 950,
  trapRadius: 26,
};

export const AI = {
  /** How close an outfield chaser gets before it can take the ball. */
  chaseRadius: 34,
  /** Shoot when this close to the opposing goal. */
  shootRange: 330,
  /** Pass when an opponent is this close to the carrier. */
  pressureRadius: 78,
  /** Keeper comes off the line when the ball is this close. */
  keeperRush: 260,
  /** Reaction delay, in seconds, before a team re-plans. */
  thinkInterval: 0.22,
};

export const PALETTE = {
  stand: '#16202e',
  standRow: '#1d2c3f',
  crowdA: '#f2c94c',
  crowdB: '#e5534b',
  crowdC: '#4fc3f7',
  crowdD: '#f8fafc',
  grassA: '#2f9e44',
  grassB: '#2a8f3d',
  line: 'rgba(255,255,255,0.92)',
  goalNet: 'rgba(255,255,255,0.85)',
  goalPost: '#f8fafc',
  panel: 'rgba(10,16,26,0.88)',
  panelEdge: '#f59e0b',
  text: '#f8fafc',
  muted: '#aab4c2',
  gold: '#f2c94c',
  shadow: 'rgba(0,0,0,0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Best result kept in this browser only. */
export const BEST_KEY = 'emberfield-derby.best';
