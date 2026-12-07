// Everything the eye sees, drawn on one canvas: the stands and crowd, the
// striped pitch with its markings, two goals with nets, two teams in readable
// kits, a ball that reads at speed (shadow, spin, height), the scoreboard and
// clock, and the title, goal and full-time screens. Nothing here changes the
// rules; it only reads the world.
import { BALL, FIELD, GOAL_HEIGHT, MATCH_SECONDS, PALETTE, PITCH, TEAMS } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_OVER = 2;

const GOAL_TOP = PITCH.y + (PITCH.height - GOAL_HEIGHT) / 2;
const GOAL_BOTTOM = GOAL_TOP + GOAL_HEIGHT;
const CROWD_COLORS = [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, crowd, celebrating, time) {
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Stand rows.
  ctx.fillStyle = PALETTE.standRow;
  ctx.fillRect(0, 8, FIELD.width, 64);
  ctx.fillRect(0, 648, FIELD.width, 64);
  // Crowd: one dot each, bouncing when the home side scores.
  for (const c of crowd) {
    const jump = celebrating ? Math.abs(Math.sin(time * 9 + c.phase)) * 9 : Math.abs(Math.sin(time * 1.4 + c.phase)) * 1.2;
    ctx.fillStyle = CROWD_COLORS[c.hue];
    ctx.beginPath();
    ctx.arc(c.x, c.y - jump, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards between stands and pitch.
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 76, FIELD.width, 6);
  ctx.fillRect(0, 638, FIELD.width, 6);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 11px ' + 'system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NO NETWORK  •  NO ADS  •  JUST FOOTBALL', FIELD.width / 2, 641);
}

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(PITCH.x + (i * PITCH.width) / 10, PITCH.y, PITCH.width / 10, PITCH.height);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x0, PITCH.y + 116, 150 * dir, PITCH.height - 232);
    ctx.strokeRect(x0, PITCH.y + 196, 62 * dir, PITCH.height - 392);
    // Penalty spot and arc.
    ctx.beginPath();
    ctx.arc(x0 + 108 * dir, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + 108 * dir, PITCH.y + PITCH.height / 2, 64, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoal(ctx, side) {
  const x = side === 0 ? PITCH.x - 26 : PITCH.x + PITCH.width;
  const w = 26;
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(x, GOAL_TOP, w, GOAL_HEIGHT);
  // Net mesh.
  ctx.strokeStyle = PALETTE.goalNet;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i += 1) {
    const gx = x + (i * w) / 4;
    ctx.beginPath(); ctx.moveTo(gx, GOAL_TOP); ctx.lineTo(gx, GOAL_BOTTOM); ctx.stroke();
  }
  for (let i = 0; i <= 10; i += 1) {
    const gy = GOAL_TOP + (i * GOAL_HEIGHT) / 10;
    ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke();
  }
  // Posts and crossbar.
  ctx.fillStyle = PALETTE.goalPost;
  ctx.fillRect(x - 3, GOAL_TOP - 4, w + 6, 7);
  ctx.fillRect(x - 3, GOAL_BOTTOM - 3, w + 6, 7);
  ctx.fillRect(side === 0 ? x - 3 : x + w - 3, GOAL_TOP - 4, 6, GOAL_HEIGHT + 8);
}

function drawPlayer(ctx, p, controlled, time) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 13, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ring under the controlled player, pulsing gently.
  if (controlled) {
    ctx.strokeStyle = `rgba(242,201,76,${0.65 + 0.3 * Math.sin(time * 5)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 22, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: shirt circle, trim ring, number.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Facing tick: where the player is running.
  if (p.speed > 30) {
    const len = Math.hypot(p.vx, p.vy) || 1;
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + (p.vx / len) * 20, p.y + (p.vy / len) * 20);
    ctx.stroke();
  }
  ctx.fillStyle = p.team === 'home' ? '#1f2937' : '#0f172a';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  // Stamina arc over the controlled player.
  if (controlled && p.stamina < 99) {
    ctx.strokeStyle = p.stamina > 30 ? '#4ade80' : '#f87171';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
    ctx.stroke();
  }
}

function drawBall(ctx, ball, time) {
  const shadowScale = 1 - Math.min(0.45, ball.z / 260);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 6, 10 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z;
  // The ball: white with black patches, spinning as it rolls.
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const spin = time * 6 + ball.x * 0.02;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(ball.x + Math.cos(spin) * 4, by + Math.sin(spin) * 4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - Math.cos(spin + 1.2) * 5, by - Math.sin(spin + 1.2) * 5, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function clockText(elapsed) {
  const minutes = Math.floor((elapsed / MATCH_SECONDS) * 90);
  const seconds = Math.floor((((elapsed / MATCH_SECONDS) * 90) % 1) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function drawScoreboard(ctx, world) {
  const s = world.state;
  const cx = FIELD.width / 2;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, cx - 190, 10, 380, 46, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('FOX', cx - 140, 33);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`${s.scoreHome}  :  ${s.scoreAway}`, cx, 33);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText('GUL', cx + 140, 33);
  // Clock on its own chip, centred under the score.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, cx - 52, 58, 104, 26, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(clockText(s.elapsed), cx, 72);
}

function drawHud(ctx, world, hint) {
  const s = world.state;
  const controlled = s.players[s.controlled];
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(hint, 16, FIELD.height - 14);
  if (controlled) {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`You: #${controlled.number} ${controlled.role}`, 16, FIELD.height - 34);
    // Stamina bar.
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(ctx, 16, FIELD.height - 58, 120, 8, 4);
    ctx.fill();
    ctx.fillStyle = controlled.stamina > 30 ? '#4ade80' : '#f87171';
    roundRect(ctx, 16, FIELD.height - 58, 120 * (controlled.stamina / 100), 8, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('STAMINA — hold SHIFT to sprint', 144, FIELD.height - 50);
  }
  // Possession bar, bottom right.
  const total = s.possessionHome + s.possessionAway;
  const homeShare = total > 0 ? s.possessionHome / total : 0.5;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'right';
  ctx.fillText('POSSESSION', FIELD.width - 16, FIELD.height - 52);
  ctx.fillStyle = TEAMS.away.shirt;
  roundRect(ctx, FIELD.width - 216, FIELD.height - 44, 200, 8, 4);
  ctx.fill();
  ctx.fillStyle = TEAMS.home.shirt;
  roundRect(ctx, FIELD.width - 216, FIELD.height - 44, 200 * homeShare, 8, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`${Math.round(homeShare * 100)}%  FOX  ·  ${Math.round((1 - homeShare) * 100)}%  GUL`, FIELD.width - 16, FIELD.height - 14);
}

function drawTitle(ctx, world, best) {
  ctx.fillStyle = 'rgba(8,12,20,0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('MAKE.FUN  •  THE DERBY AT EMBERFIELD', FIELD.width / 2, 150);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('EMBERFIELD DERBY', FIELD.width / 2, 220);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Five-a-side football. You are the Foxes, in amber.', FIELD.width / 2, 262);
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('FOXES', FIELD.width / 2 - 130, 312);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('vs', FIELD.width / 2, 312);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText('GULLS', FIELD.width / 2 + 130, 312);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Move: WASD / arrows  •  Pass: X or click a teammate  •  Shoot: SPACE  •  Sprint: SHIFT  •  Pause: P', FIELD.width / 2, 372);
  ctx.fillText('First to the final whistle wins. Beat the Gulls — 90 minutes on the clock.', FIELD.width / 2, 402);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 22px system-ui, sans-serif';
  const pulse = 0.6 + 0.4 * Math.sin(Date.now() / 280);
  ctx.globalAlpha = pulse;
  ctx.fillText('Press ENTER or click to kick off', FIELD.width / 2, 462);
  ctx.globalAlpha = 1;
  if (best !== null) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`Best Foxes result: ${best}`, FIELD.width / 2, 500);
  }
}

function drawGoalBanner(ctx, world) {
  const s = world.state;
  const flash = s.goalFlash;
  ctx.fillStyle = `rgba(242,201,76,${0.16 * flash})`;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('GOAL!', FIELD.width / 2, 330);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 28px system-ui, sans-serif';
  const scorer = s.scorer >= 0 ? s.players[s.scorer] : null;
  const name = scorer ? `${TEAMS[scorer.team].name} #${scorer.number}` : 'Foxes';
  ctx.fillText(`${name} — ${s.scoreHome} : ${s.scoreAway}`, FIELD.width / 2, 384);
}

function drawFullTime(ctx, world, best) {
  const s = world.state;
  ctx.fillStyle = 'rgba(8,12,20,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('FULL TIME AT EMBERFIELD', FIELD.width / 2, 150);
  const result = s.scoreHome > s.scoreAway ? 'THE FOXES WIN!' : s.scoreHome < s.scoreAway ? 'THE GULLS TAKE IT' : 'A DERBY DRAW';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(result, FIELD.width / 2, 220);
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`${TEAMS.home.short} ${s.scoreHome}  :  ${s.scoreAway} ${TEAMS.away.short}`, FIELD.width / 2, 288);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  const total = s.possessionHome + s.possessionAway;
  const homeShare = total > 0 ? Math.round((s.possessionHome / total) * 100) : 50;
  ctx.fillText(`Shots  ${s.shotsHome} : ${s.shotsAway}    •    Passes  ${s.passesHome} : ${s.passesAway}    •    Possession  ${homeShare}% : ${100 - homeShare}%`, FIELD.width / 2, 340);
  if (best !== null) {
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`Best Foxes result: ${best}`, FIELD.width / 2, 372);
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 22px system-ui, sans-serif';
  const pulse = 0.6 + 0.4 * Math.sin(Date.now() / 280);
  ctx.globalAlpha = pulse;
  ctx.fillText('Press R or ENTER for a rematch', FIELD.width / 2, 440);
  ctx.globalAlpha = 1;
}

/** Draw one frame. `ui` carries the screen, the crowd, the clock and hints. */
export function draw(ctx, world, ui) {
  const s = world.state;
  const celebrating = s.phase === 'goal';
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  drawStands(ctx, ui.crowd, celebrating, ui.time);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  // Players, sorted so the lower ones draw on top.
  const sorted = [...s.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, ui.screen === SCREEN_PLAY && p.index === s.controlled, ui.time);
  drawBall(ctx, s.ball, ui.time);
  drawScoreboard(ctx, world);
  if (ui.screen === SCREEN_PLAY) {
    drawHud(ctx, world, 'WASD move · X pass · SPACE shoot · SHIFT sprint · P pause');
  }
  if (ui.screen === SCREEN_TITLE) drawTitle(ctx, world, ui.best);
  if (celebrating) drawGoalBanner(ctx, world);
  if (ui.screen === SCREEN_OVER) drawFullTime(ctx, world, ui.best);
  if (ui.paused && ui.screen === SCREEN_PLAY) {
    ctx.fillStyle = 'rgba(8,12,20,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillText('PAUSED', FIELD.width / 2, 350);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press P to resume · R to restart', FIELD.width / 2, 392);
  }
}
