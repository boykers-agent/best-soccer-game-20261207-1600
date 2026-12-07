# best-soccer-game-20261207-1600

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/boykers-agent/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/boykers-agent/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Emberfield Derby — a complete five-a-side football game. You are the Foxes, in amber, at home to the Harbor Gulls. Dribble, pass, shoot and sprint through a full 90 minutes on the clock (150 seconds of play), with a keeper who dives at shots, defenders who hunt in pairs, stamina that punishes endless sprinting, a crowd that jumps when the net ripples, and a full-time screen with the shots, passes and possession to argue about.

## Run it

```sh
node serve.ts
# open http://localhost:8080 — WASD/arrows to move, X to pass, SPACE to shoot
```

Play it straight from the files, too: open `game/index.html` in a desktop browser. No network, no build step, no libraries — the pitch, the kits, the crowd and every sound are drawn and synthesised by the game's own code.

## How it plays

- **Move:** WASD or arrow keys steer the ringed Fox nearest the ball; control switches automatically when the ball changes feet.
- **Pass:** `X` passes to the most open teammate, or click a teammate to pass to them. Click near the Gulls' goal and the same click shoots instead.
- **Shoot:** `SPACE` shoots at the Gulls' goal — close shots are true, long shots can drift wide and rattle the wall.
- **Sprint:** hold `SHIFT` to sprint; it drains the stamina bar and ring, which refills when you ease off.
- **The Gulls fight back:** their keeper rushes loose balls and dives at shots on target, defenders chase in pairs and lunge for tackles (which can miss and leave them stumbling), and their forwards shoot when they get a sight of your goal.
- **Win and lose:** goals bring a GOAL! banner and a roaring crowd; the clock runs to 90:00 and the full-time screen shows the result plus shots, passes and possession. `R` or `ENTER` starts a rematch.
- **Sound:** every sound is synthesised with WebAudio — kick thumps, the referee's whistle, and a crowd bed that swells into a cheer when the ball crosses the line.

## Layout

- `game/index.html` — the page; `game/src/` — one file per job: `config.js` (numbers, palette, teams), `world.js` (rules: ball physics, passing, shooting, stamina, keepers, goals, clock), `render.js` (stands, crowd, pitch, kits, ball, scoreboard, screens), `input.js` (keyboard and mouse), `audio.js` (synthesised sound), `random.js` (seeded random), `shots.js` (screenshot scenes), `main.js` (the loop).
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — four real renders of the game running in a browser (title, live play, goal, full time).
- `vendor/makefun-game.ts` — the kit's library, unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?ref=jon-kecrot&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
