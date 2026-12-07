// Emberfield Derby's rules and state, with no drawing and no browser in it:
// two 5-a-side teams, a ball with real physics, dribbling, passing, shooting,
// stamina, keepers, goals, kickoffs and a match clock. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react
// (sounds, banners) without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns.
import { AI, BALL, FORMATION, GOAL_HEIGHT, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAMS } from './config.js';

export const EVENT_KICK = 1;
export const EVENT_PASS = 2;
export const EVENT_SHOOT = 4;
export const EVENT_GOAL_HOME = 8;
export const EVENT_GOAL_AWAY = 16;
export const EVENT_BOUNCE = 32;
export const EVENT_KICKOFF = 64;
export const EVENT_FULLTIME = 128;
export const EVENT_TRAP = 256;

const GOAL_TOP = PITCH.y + (PITCH.height - GOAL_HEIGHT) / 2;
const GOAL_BOTTOM = GOAL_TOP + GOAL_HEIGHT;

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function createWorld(random) {
  const players = [];
  for (let t = 0; t < 2; t += 1) {
    const team = t === 0 ? 'home' : 'away';
    const attackDir = t === 0 ? 1 : -1;
    for (let i = 0; i < 5; i += 1) {
      const slot = FORMATION[i];
      const fx = slot.x * PITCH.width;
      const x = team === 'home' ? PITCH.x + fx : PITCH.x + PITCH.width - fx;
      players.push({
        index: players.length,
        team,
        role: slot.role,
        number: i + 1,
        homeX: x,
        homeY: PITCH.y + slot.y * PITCH.height,
        x,
        y: PITCH.y + slot.y * PITCH.height,
        vx: 0,
        vy: 0,
        tx: x,
        ty: PITCH.y + slot.y * PITCH.height,
        stamina: PLAYER.staminaMax,
        tackleCd: 0,
        stumble: 0,
        sprinting: false,
        speed: 0,
      });
    }
  }

  const ball = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2, vx: 0, vy: 0, z: 0, vz: 0, owner: -1, lastKicker: -1, freeTimer: 0 };
  const state = {
    players,
    ball,
    phase: 'kickoff',
    phaseTimer: 1.0,
    elapsed: 0,
    scoreHome: 0,
    scoreAway: 0,
    shotsHome: 0,
    shotsAway: 0,
    passesHome: 0,
    passesAway: 0,
    possessionHome: 0,
    possessionAway: 0,
    controlled: 4,
    scorer: -1,
    kickoffTeam: 'home',
    thinkTimer: 0,
    goalFlash: 0,
  };

  function resetPositions(kickoffTeam) {
    for (const p of players) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
      p.tx = p.homeX;
      p.ty = p.homeY;
      p.stamina = PLAYER.staminaMax;
      p.tackleCd = 0;
    }
    // Kickoff team takes the centre; the other side stands off.
    const mid = PITCH.x + PITCH.width / 2;
    const midY = PITCH.y + PITCH.height / 2;
    const takers = players.filter((p) => p.team === kickoffTeam && p.role === 'FW');
    takers[0].x = mid - (kickoffTeam === 'home' ? 26 : -26);
    takers[0].y = midY;
    takers[1].x = mid + (kickoffTeam === 'home' ? 30 : -30);
    takers[1].y = midY + 40;
    ball.x = mid;
    ball.y = midY;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    ball.owner = takers[0].index;
    ball.lastKicker = -1;
    ball.freeTimer = 0;
    state.scorer = -1;
    state.phase = 'kickoff';
    state.phaseTimer = 1.0;
    state.kickoffTeam = kickoffTeam;
    state.controlled = kickoffTeam === 'home' ? takers[0].index : nearestHomeToBall();
  }

  function nearestHomeToBall() {
    let best = -1;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team !== 'home' || p.role === 'GK') continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) { bestD = d; best = p.index; }
    }
    return best;
  }

  function goalTarget(team) {
    return team === 'home'
      ? { x: PITCH.x + PITCH.width + 30, y: PITCH.y + PITCH.height / 2 }
      : { x: PITCH.x - 30, y: PITCH.y + PITCH.height / 2 };
  }

  function openTeammate(carrier) {
    let best = null;
    let bestScore = -Infinity;
    for (const p of players) {
      if (p.team !== carrier.team || p.index === carrier.index) continue;
      const forward = carrier.team === 'home' ? p.x - carrier.x : carrier.x - p.x;
      let nearestFoe = Infinity;
      for (const foe of players) {
        if (foe.team === carrier.team) continue;
        nearestFoe = Math.min(nearestFoe, dist(p.x, p.y, foe.x, foe.y));
      }
      const score = forward * 1.4 + nearestFoe * 1.1 + random() * 60;
      if (score > bestScore) { bestScore = score; best = p; }
    }
    return best;
  }

  function kickBall(from, tx, ty, speed, lift) {
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * speed;
    ball.vy = (dy / len) * speed;
    ball.z = 0;
    ball.vz = lift;
    ball.owner = -1;
    ball.lastKicker = from.index;
    ball.freeTimer = 0.3;
  }

  function doPass(carrier, aim) {
    const mate = openTeammate(carrier);
    if (mate === null) return 0;
    let tx = mate.x + mate.vx * 0.25;
    let ty = mate.y + mate.vy * 0.25;
    if (aim !== null) {
      // A click aims the pass: pick the teammate nearest that point.
      let best = mate;
      let bestD = dist(aim.x, aim.y, mate.x, mate.y);
      for (const p of players) {
        if (p.team !== carrier.team || p.index === carrier.index) continue;
        const d = dist(aim.x, aim.y, p.x, p.y);
        if (d < bestD) { bestD = d; best = p; }
      }
      tx = best.x + best.vx * 0.25;
      ty = best.y + best.vy * 0.25;
    }
    kickBall(carrier, tx, ty, BALL.passSpeed, 0);
    if (carrier.team === 'home') state.passesHome += 1; else state.passesAway += 1;
    return EVENT_PASS;
  }

  function doShoot(shooter) {
    const target = goalTarget(shooter.team);
    const goalDist = dist(shooter.x, shooter.y, target.x, target.y);
    // Long shots are less accurate: some miss the mouth and hit the wall.
    const spread = (random() - 0.5) * (40 + goalDist * 0.22);
    let aimY = target.y + spread;
    if (goalDist > 240 && random() < 0.2) {
      aimY = target.y + (random() < 0.5 ? -1 : 1) * (GOAL_HEIGHT / 2 + 12 + random() * 42);
    }
    aimY = clamp(aimY, PITCH.y + 12, PITCH.y + PITCH.height - 12);
    kickBall(shooter, target.x, aimY, BALL.shootSpeed, 130 + random() * 90);
    if (shooter.team === 'home') state.shotsHome += 1; else state.shotsAway += 1;
    return EVENT_SHOOT;
  }

  /** Where an AI player wants to be, given who has the ball. */
  function plan() {
    const carrier = ball.owner >= 0 ? players[ball.owner] : null;
    for (const p of players) {
      if (p.team === 'home' && p.index === state.controlled) continue;
      const ownGoalX = p.team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
      const attacking = carrier !== null && carrier.team === p.team;
      if (p.role === 'GK') {
        const rush = carrier !== null && carrier.team !== p.team
          && dist(ball.x, ball.y, ownGoalX, PITCH.y + PITCH.height / 2) < AI.keeperRush;
        p.sprinting = rush;
        // A shot on its way: cut to where the ball will cross the line.
        const shotInbound = ball.owner === -1 && Math.hypot(ball.vx, ball.vy) > 350
          && ((p.team === 'home' && ball.vx < 0) || (p.team === 'away' && ball.vx > 0));
        if (shotInbound) {
          const t = (ownGoalX - ball.x) / ball.vx;
          const yAt = clamp(ball.y + ball.vy * t, GOAL_TOP + 8, GOAL_BOTTOM - 8);
          p.tx = ownGoalX + (p.team === 'home' ? 14 : -14);
          p.ty = yAt;
          p.sprinting = true;
        } else if (rush) { p.tx = ball.x; p.ty = ball.y; }
        else {
          p.tx = ownGoalX + (p.team === 'home' ? 16 : -16);
          p.ty = clamp(ball.y, GOAL_TOP + 10, GOAL_BOTTOM - 10);
        }
        continue;
      }
      if (ball.owner === -1) {
        // Loose ball: the nearest two of each team chase it, the rest hold shape.
        const foes = players.filter((q) => q.team === p.team && q.role !== 'GK')
          .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
        p.sprinting = foes[0] === p;
        if (foes[0] === p || foes[1] === p) { p.tx = ball.x; p.ty = ball.y; }
        else { p.tx = p.homeX + (ball.x - (PITCH.x + PITCH.width / 2)) * 0.25; p.ty = p.homeY; }
        continue;
      }
      if (attacking) {
        p.sprinting = false;
        if (p.index === carrier.index) {
          const target = goalTarget(p.team);
          p.tx = target.x;
          p.ty = target.y + (random() - 0.5) * 40;
        } else {
          // Support: push up, spread wide, stay open.
          const dir = p.team === 'home' ? 1 : -1;
          p.tx = clamp(p.homeX + dir * 190 + (ball.x - (PITCH.x + PITCH.width / 2)) * 0.3, PITCH.x + 30, PITCH.x + PITCH.width - 30);
          p.ty = clamp(p.homeY + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.35, PITCH.y + 30, PITCH.y + PITCH.height - 30);
        }
      } else {
        // Defending: the nearest chases, the rest fall back goal-side of the ball.
        const defenders = players.filter((q) => q.team === p.team && q.role !== 'GK')
          .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
        p.sprinting = defenders[0] === p;
        if (defenders[0] === p) { p.tx = ball.x; p.ty = ball.y; }
        else {
          const dir = p.team === 'home' ? -1 : 1;
          p.tx = clamp(ball.x + dir * 130, PITCH.x + 30, PITCH.x + PITCH.width - 30);
          p.ty = clamp(p.homeY * 0.6 + ball.y * 0.4, PITCH.y + 30, PITCH.y + PITCH.height - 30);
        }
      }
    }
  }

  function movePlayer(p, dt) {
    if (p.stumble > 0) {
      p.stumble -= dt;
      p.vx = 0;
      p.vy = 0;
      p.speed = 0;
      return;
    }
    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const d = Math.hypot(dx, dy);
    const want = p.sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;    let speed = Math.min(want, d * 6);
    if (d < 4) speed = 0;
    const targetVx = d > 0 ? (dx / d) * speed : 0;
    const targetVy = d > 0 ? (dy / d) * speed : 0;
    p.vx += clamp(targetVx - p.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
    p.vy += clamp(targetVy - p.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
    p.x = clamp(p.x + p.vx * dt, PITCH.x + 12, PITCH.x + PITCH.width - 12);
    p.y = clamp(p.y + p.vy * dt, PITCH.y + 12, PITCH.y + PITCH.height - 12);
    p.speed = Math.hypot(p.vx, p.vy);
  }

  function aiAct(autoHome) {
    const carrier = ball.owner >= 0 ? players[ball.owner] : null;
    if (carrier === null) return 0;
    if (carrier.team === 'home' && carrier.index === state.controlled && !autoHome) return 0;
    let events = 0;
    const goal = goalTarget(carrier.team);
    const goalDist = dist(carrier.x, carrier.y, goal.x, goal.y);
    let nearestFoe = Infinity;
    for (const foe of players) {
      if (foe.team !== carrier.team) nearestFoe = Math.min(nearestFoe, dist(carrier.x, carrier.y, foe.x, foe.y));
    }
    if (goalDist < AI.shootRange && random() < 0.55) events |= doShoot(carrier);
    else if (nearestFoe < AI.pressureRadius && random() < 0.55) events |= doPass(carrier, null);
    else if (random() < 0.008) events |= doPass(carrier, null);
    return events;
  }

  function tackle() {
    const carrier = ball.owner >= 0 ? players[ball.owner] : null;
    if (carrier === null) return 0;
    let events = 0;
    for (const foe of players) {
      if (foe.team === carrier.team || foe.tackleCd > 0) continue;
      if (dist(foe.x, foe.y, ball.x, ball.y) < AI.chaseRadius) {
        foe.tackleCd = 0.9;
        // A tackle is a contest, not a guarantee: a failed lunge leaves the
        // tackler stumbling while the carrier keeps the ball.
        if (random() < 0.62) {
          if (random() < 0.5) {
            // The ball pops loose for anyone to chase.
            ball.owner = -1;
            const angle = random() * Math.PI * 2;
            ball.vx = Math.cos(angle) * 170;
            ball.vy = Math.sin(angle) * 170;
            ball.freeTimer = 0.25;
          } else {
            ball.owner = foe.index;
            ball.lastKicker = carrier.index;
            ball.freeTimer = 0;
            state.controlled = foe.team === 'home' ? foe.index : state.controlled;
          }
          carrier.tackleCd = 0.4;
          events |= EVENT_TRAP;
        } else {
          foe.stumble = 0.55;
        }
        break;
      }
    }
    return events;
  }

  function stepBall(dt) {
    let events = 0;
    if (ball.owner >= 0) {
      const owner = players[ball.owner];
      const dir = owner.team === 'home' ? 1 : -1;
      const moving = Math.hypot(owner.vx, owner.vy) > 20;
      const bx = moving ? owner.x + (owner.vx / Math.hypot(owner.vx, owner.vy)) * PLAYER.dribbleOffset
        : owner.x + dir * PLAYER.dribbleOffset;
      const by = moving ? owner.y + (owner.vy / Math.hypot(owner.vx, owner.vy)) * PLAYER.dribbleOffset : owner.y;
      ball.x = bx;
      ball.y = by;
      ball.z = 0;
      ball.vx = 0;
      ball.vy = 0;
      return events;
    }
    ball.freeTimer = Math.max(0, ball.freeTimer - dt);
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 0) {
      const next = Math.max(0, speed - BALL.friction * speed * dt * 3.2 - 12 * dt);
      ball.vx = (ball.vx / speed) * next;
      ball.vy = (ball.vy / speed) * next;
      if (next < BALL.stopSpeed) { ball.vx = 0; ball.vy = 0; }
    }
    // Shot arc: the ball rises and falls back to the grass.
    if (ball.z > 0 || ball.vz !== 0) {
      ball.z += ball.vz * dt;
      ball.vz -= 520 * dt;
      if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
    }
    // Top and bottom touchlines bounce.
    if (ball.y < PITCH.y + BALL.radius) { ball.y = PITCH.y + BALL.radius; ball.vy = Math.abs(ball.vy) * 0.55; events |= EVENT_BOUNCE; }
    if (ball.y > PITCH.y + PITCH.height - BALL.radius) { ball.y = PITCH.y + PITCH.height - BALL.radius; ball.vy = -Math.abs(ball.vy) * 0.55; events |= EVENT_BOUNCE; }
    // Goal lines: inside the mouth is a goal, outside it the line is a wall.
    if (ball.x < PITCH.x + BALL.radius) {
      if (ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM && ball.z < 46) return EVENT_GOAL_AWAY;
      ball.x = PITCH.x + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.55;
      events |= EVENT_BOUNCE;
    }
    if (ball.x > PITCH.x + PITCH.width - BALL.radius) {
      if (ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM && ball.z < 46) return EVENT_GOAL_HOME;
      ball.x = PITCH.x + PITCH.width - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.55;
      events |= EVENT_BOUNCE;
    }
    // A loose ball is trapped by the nearest player who reaches it; keepers
    // cover more ground with a dive.
    if (ball.freeTimer <= 0) {
      let best = null;
      let bestD = Infinity;
      for (const p of players) {
        const reach = p.role === 'GK' ? BALL.trapRadius + 12 : BALL.trapRadius;
        const d = dist(p.x, p.y, ball.x, ball.y);
        if (d < reach && d < bestD) { bestD = d; best = p; }
      }
      if (best !== null) {
        ball.owner = best.index;
        ball.vx = 0;
        ball.vy = 0;
        ball.z = 0;
        ball.vz = 0;
        if (best.team === 'home') state.controlled = best.index;
        events |= EVENT_TRAP;
      }
    }
    return events;
  }

  function scoreGoal(forHome) {
    if (forHome) state.scoreHome += 1; else state.scoreAway += 1;
    state.scorer = ball.lastKicker;
    state.phase = 'goal';
    state.phaseTimer = 2.6;
    state.goalFlash = 1;
    return forHome ? EVENT_GOAL_HOME : EVENT_GOAL_AWAY;
  }

  function endMatch() {
    state.phase = 'fulltime';
    state.phaseTimer = 0;
    return EVENT_FULLTIME;
  }

  /**
   * One fixed step. `move` is the human player's normalised steering, `sprint`
   * whether they hold sprint, `actions` the ACTION_* flags, `aim` a click point
   * (or null) that steers a pass. `autoHome` lets a caller drive the home team
   * with the AI too (screenshot autopilot).
   */
  function step(dt, move, sprint, actions, aim, autoHome) {
    let events = 0;
    if (state.phase === 'fulltime') return events;

    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = 'play';
        events |= EVENT_KICKOFF;
      }
    } else if (state.phase === 'goal') {
      state.phaseTimer -= dt;
      state.goalFlash = Math.max(0, state.goalFlash - dt * 0.5);
      if (state.phaseTimer <= 0) {
        resetPositions(state.scoreHome + state.scoreAway > 0
          ? (state.scorer >= 0 && players[state.scorer].team === 'home' ? 'away' : 'home')
          : state.kickoffTeam);
        // The side that conceded restarts: the scorer's team just scored, so
        // the other team kicks off.
        events |= EVENT_KICKOFF;
      }
      // Celebrating players idle; the ball rests in the net.
      return events;
    }

    if (state.phase === 'play') {
      state.elapsed += dt;
      if (ball.owner >= 0 && players[ball.owner].team === 'home') state.possessionHome += dt;
      else if (ball.owner >= 0) state.possessionAway += dt;
      if (state.elapsed >= MATCH_SECONDS) {
        state.elapsed = MATCH_SECONDS;
        return endMatch() | events;
      }
    }

    // Human control: the controlled Fox chases the input vector.
    const controlled = players[state.controlled];
    if (controlled && state.phase === 'play') {
      if (autoHome) {
        const pilot = autopilotMove(controlled);
        controlled.tx = pilot.x;
        controlled.ty = pilot.y;
        controlled.sprinting = false;
      } else {
        const speed = sprint && controlled.stamina > 1 ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
        controlled.sprinting = sprint && controlled.stamina > 1 && (move.x !== 0 || move.y !== 0);
        controlled.tx = controlled.x + move.x * 60;
        controlled.ty = controlled.y + move.y * 60;
        controlled._speed = speed;
        if (controlled.sprinting) controlled.stamina = Math.max(0, controlled.stamina - PLAYER.sprintDrain * dt);
        else controlled.stamina = Math.min(PLAYER.staminaMax, controlled.stamina + PLAYER.staminaRegen * dt);
      }
    }

    // AI re-plans on a beat; the carrier acts on it too.
    state.thinkTimer -= dt;
    if (state.thinkTimer <= 0) {
      state.thinkTimer = AI.thinkInterval;
      plan();
      if (state.phase === 'play') events |= aiAct(autoHome);
    }

    // The human's one-shot actions.
    if (state.phase === 'play' && ball.owner === state.controlled) {
      if (actions & 2) events |= doShoot(controlled); // ACTION_SHOOT
      else if (actions & 1) events |= doPass(controlled, aim); // ACTION_PASS
    }

    // Move everyone (the controlled player uses its own speed).
    for (const p of players) {
      if (p.team === 'home' && p.index === state.controlled && !autoHome) {
        if (p.stumble > 0) {
          p.stumble -= dt;
          p.vx = 0; p.vy = 0; p.speed = 0;
        } else {
          const dx = p.tx - p.x;
          const dy = p.ty - p.y;
          const d = Math.hypot(dx, dy);
          const speed = p._speed || PLAYER.walkSpeed;
          const stepSpeed = Math.min(speed, d * 8);
          if (d > 2) {
            p.vx = (dx / d) * stepSpeed;
            p.vy = (dy / d) * stepSpeed;
          } else { p.vx = 0; p.vy = 0; }
          p.x = clamp(p.x + p.vx * dt, PITCH.x + 12, PITCH.x + PITCH.width - 12);
          p.y = clamp(p.y + p.vy * dt, PITCH.y + 12, PITCH.y + PITCH.height - 12);
          p.speed = Math.hypot(p.vx, p.vy);
        }
      } else {
        movePlayer(p, dt);
      }
      if (p.tackleCd > 0) p.tackleCd -= dt;
    }

    events |= stepBall(dt);
    if (events & EVENT_GOAL_HOME) events |= scoreGoal(true);
    else if (events & EVENT_GOAL_AWAY) events |= scoreGoal(false);
    else if (state.phase === 'play') events |= tackle();

    // Auto-switch control to the Fox nearest the ball when it changes hands.
    if (ball.owner >= 0 && players[ball.owner].team === 'home' && ball.owner !== state.controlled) {
      state.controlled = ball.owner;
    } else if (ball.owner === -1 && !autoHome) {
      const near = nearestHomeToBall();
      if (near !== state.controlled && dist(players[near].x, players[near].y, ball.x, ball.y) < 190) {
        state.controlled = near;
      }
    }
    return events;
  }

  /** The autopilot's steering for one player: chase the ball, or shoot/pass. */
  function autopilotMove(p) {
    if (ball.owner === p.index) {
      const goal = goalTarget(p.team);
      const goalDist = dist(p.x, p.y, goal.x, goal.y);
      if (goalDist < AI.shootRange * 0.8) return { x: goal.x, y: goal.y };
      return { x: ball.x + (goal.x - p.x) * 0.1, y: p.y + (goal.y - p.y) * 0.15 };
    }
    if (ball.owner === -1) return { x: ball.x, y: ball.y };
    const carrier = players[ball.owner];
    if (carrier.team === p.team) {
      const dir = p.team === 'home' ? 1 : -1;
      return { x: clamp(p.homeX + dir * 190, PITCH.x + 30, PITCH.x + PITCH.width - 30), y: p.homeY };
    }
    return { x: ball.x, y: ball.y };
  }

  resetPositions('home');
  return { state, reset: () => resetPositions('home'), step, nearestHomeToBall, goalTarget };
}
