[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/InfoScout-X/lantern-deep/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/InfoScout-X/lantern-deep/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Lantern Deep

An original maze game in eight depths, built for the make.fun
"Make the best maze game" bounty. No libraries, no network requests, no
external assets — one canvas, plain ES modules, WebAudio synth sounds.

You are the keeper. Each depth is a fresh seeded maze, timed and counted:
reach the green EXIT before the lamp oil — the clock — runs out. Your
lantern lights the corridors around you and the map fills in as you walk,
both on the board and in the side panel, with the explored share counted.

## How to play

Open `game/index.html` from any static server (or run `node serve.ts`
and open http://localhost:8080). Add `?seed=N` to replay a run.

- **Move**: WASD / arrow keys (hold to glide, turns queue at cell centres),
  or click any cell and the keeper walks the shortest road there.
- **H**: compass hint — the road to the exit glows for a few seconds (-5s).
- **C**: drop or lift a chalk mark (14 per depth) so a wrong turn is yours
  to remember, not repeat.
- **P / Esc**: pause. **M**: mute. **R**: restart the depth (-200 score).
  **Enter / click**: start, next depth, descend again.

## The depths

1. **The Threshold** — a plain 13×9 maze: learn the lantern and the clock.
2. **Candle Rows** — loops appear, and the first sentry starts its patrol.
   Caught means back to the start and -8 seconds.
3. **The Locked Turn** — a brass gate bars the good road; its key hides in
   a dead end you must detour to first.
4. **Twin Wells** — paired portals pour you across the maze; a shortcut
   if you plan it, a trap if you stumble in.
5. **The Long Dark** — bigger, more loops, faster sentries.
6. **Sentry Garden** — three sentries, six gems in the dead ends.
7. **The Cartographer** — 25×17; the map panel earns its keep.
8. **Lantern Deep** — 27×17, four sentries, everything at once.

Dead ends are worth the risk: river-gems (+150) and lamp oil (brighter
light and +9s) hide there. Each depth is scored on steps against the best
road, time to spare, and gems — up to three stars a depth, 24 in all.
Run out of time and the lantern goes out; retry the depth and go again.

## Files

- `game/index.html` — the page; everything it loads is under `game/`.
- `game/src/config.js` — depths, tuning, palette.
- `game/src/random.js` — seeded RNG; one seed, one run.
- `game/src/maze.js` — recursive-backtracker generation with braiding,
  BFS solving, dead ends, gate edges.
- `game/src/world.js` — rules: keeper, sentries, gates, wells, clock,
  score. Pure logic, playable headless in Node tests.
- `game/src/render.js` — the paper maze, lantern light, filling map.
- `game/src/input.js`, `game/src/audio.js` — keys/mouse, synth sounds.
- `game/src/shots.js` — screenshot staging that drives the real rules.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  the output and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game (title, gate depth,
  sentry garden, the far side).

MIT licensed; see `LICENSE`. Screenshots are real renders of the game
itself, staged by `game/src/shots.js` driving the actual rules.
