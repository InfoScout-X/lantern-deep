// Run state and rules: depths, the keeper, sentries, pickups, the clock.
// Pure logic — no canvas here — so Node tests can play whole runs headless.

import {
  LEVELS, PLAYER_SPEED, LANTERN_RADIUS, OIL_RADIUS_BONUS, OIL_SECONDS,
  HINT_COST, HINT_SECONDS, SENTRY_PENALTY, CHALK_LIMIT, GEM_SCORE, KEY_SCORE,
} from './config.js';
import { makeRng, shuffle, pick } from './random.js';
import { DIRS, idx, cellX, cellY, generateMaze, bfsDistances, bfsPath, deadEnds, farthestCell, canStep } from './maze.js';

export const SCREEN = { TITLE: 'title', PLAY: 'play', CLEAR: 'clear', OVER: 'over', WIN: 'win' };

export function createRun(seed = 1) {
  const run = {
    seed, screen: SCREEN.TITLE, levelIndex: 0, score: 0, totalSteps: 0,
    totalGems: 0, catches: 0, hintsUsed: 0, stars: [], elapsed: 0,
    message: '', messageT: 0, paused: false, muted: false,
    level: null, events: [],
  };
  startLevel(run, 0);
  return run;
}

// A gate bars the good road; its brass key hides in a dead end you can
// reach without crossing the gate, so the detour is always possible.
// The gate must sit on a bridge edge of the good road: with it shut the
// exit is unreachable (loops cannot bypass it), yet the key stays
// reachable. Returns the key cell, or -1 if this maze has no such spot.
function placeGate(maze, start, exit, optimalPath, rng) {
  const optimal = optimalPath.length - 1;
  if (optimal <= 14) return -1;
  const mid = Math.floor(optimal * 0.62);
  const order = [...Array(optimal).keys()].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  for (const at of order) {
    if (at < 4 || at > optimal - 4) continue;
    maze.gate = { a: optimalPath[at], b: optimalPath[at + 1] };
    const reach = bfsDistances(maze, start, false);
    if (reach[exit] !== -1) continue; // a loop slips past this spot
    const spots = deadEnds(maze).filter((c) => reach[c] > 6 && c !== exit);
    if (!spots.length) continue;
    spots.sort((a, b) => reach[b] - reach[a]);
    return spots[Math.floor(rng() * Math.min(3, spots.length))];
  }
  maze.gate = null; // never lock a maze we cannot open
  return -1;
}

export function startLevel(run, levelIndex) {
  const def = LEVELS[levelIndex];
  const rng = makeRng(run.seed * 7919 + levelIndex * 104729 + 17);
  // Depths that promise a gate regenerate until the maze can hold one.
  let maze, start, far, exit, optimalPath, optimal, keyCell = -1;
  for (let attempt = 0; attempt < 24; attempt++) {
    maze = generateMaze(def.cols, def.rows, rng, def.braid);
    start = idx(maze, 0, def.rows - 1);
    far = farthestCell(maze, start);
    exit = far.cell;
    optimalPath = bfsPath(maze, start, exit);
    optimal = optimalPath.length - 1;
    keyCell = def.gate ? placeGate(maze, start, exit, optimalPath, rng) : -1;
    if (!def.gate || keyCell >= 0) break;
  }

  const ends = shuffle(rng, deadEnds(maze).filter((c) => c !== start && c !== exit && c !== keyCell));
  const dist = far.dist;
  const gems = new Set(ends.slice(0, def.gems));
  const oilCells = new Set();
  for (const c of ends.slice(def.gems)) {
    if (oilCells.size >= def.oil) break;
    if (dist[c] > optimal * 0.3) oilCells.add(c);
  }

  // Twin wells: two portals far apart; stepping in one pours you out the other.
  let portals = null;
  if (def.portal) {
    // Wells sit in dead ends only: stepping in is always a choice,
    // never something the road to the exit forces on you.
    const wells = deadEnds(maze).filter((c) =>
      dist[c] > optimal * 0.35 && c !== exit && c !== keyCell && !gems.has(c) && !oilCells.has(c));
    if (wells.length >= 2) {
      const a = pick(rng, wells);
      const fromA = bfsDistances(maze, a);
      let b = a;
      for (const c of wells) if (fromA[c] > fromA[b]) b = c;
      if (b !== a && fromA[b] > optimal * 0.5) portals = { a, b };
    }
  }

  const sentries = [];
  for (let s = 0; s < def.sentries; s++) {
    const home = pick(rng, [...Array(maze.cols * maze.rows).keys()].filter((c) => dist[c] > optimal * 0.55 && c !== exit));
    sentries.push({
      cell: home, x: cellX(maze, home), y: cellY(maze, home),
      path: [], speed: 2.1 + levelIndex * 0.22 + s * 0.15, wait: rng() * 1.5, rng: makeRng(run.seed + levelIndex * 31 + s * 977),
    });
  }

  run.levelIndex = levelIndex;
  run.level = {
    def, maze, start, exit, optimal, keyCell, gems, oilCells, portals,
    sentries, chalk: new Set(), explored: new Uint8Array(def.cols * def.rows),
    player: { cell: start, x: cellX(maze, start), y: cellY(maze, start), dir: 1, movingTo: -1, invuln: 0, portalCd: 0 },
    steps: 0, gemsGot: 0, hasKey: false, gateOpen: !maze.gate,
    timeLeft: Math.round(optimal * 1.05 + 26), timeTotal: Math.round(optimal * 1.05 + 26),
    oilT: 0, hintPath: null, hintT: 0, hintCd: 0, autoPath: [], trail: [start],
    clearInfo: null,
  };
  revealAround(run);
  return run.level;
}

export function lanternRadius(run) {
  return LANTERN_RADIUS + (run.level.oilT > 0 ? OIL_RADIUS_BONUS : 0);
}

function revealAround(run) {
  const L = run.level, r = lanternRadius(run), p = L.player;
  const x0 = Math.max(0, Math.floor(p.x - r - 1)), x1 = Math.min(L.maze.cols - 1, Math.ceil(p.x + r + 1));
  const y0 = Math.max(0, Math.floor(p.y - r - 1)), y1 = Math.min(L.maze.rows - 1, Math.ceil(p.y + r + 1));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (Math.hypot(x - p.x, y - p.y) <= r) L.explored[idx(L.maze, x, y)] = 1;
  }
}

export function exploredShare(run) {
  const e = run.level.explored;
  let n = 0;
  for (let i = 0; i < e.length; i++) n += e[i];
  return n / e.length;
}

function say(run, text) { run.message = text; run.messageT = 2.6; }
function emit(run, kind) { run.events.push(kind); }

/** Queue a step in direction d (0..3); returns true if the way is open. */
export function queueStep(run, d) {
  const L = run.level, p = L.player;
  if (run.screen !== SCREEN.PLAY || p.movingTo !== -1) return false;
  p.dir = d;
  if (!canStep(L.maze, p.cell, d, L.gateOpen || L.hasKey)) {
    if (L.maze.gate && !L.gateOpen) say(run, 'A brass gate. It wants a key.');
    emit(run, 'bump');
    return false;
  }
  p.movingTo = idx(L.maze, cellX(L.maze, p.cell) + DIRS[d].dx, cellY(L.maze, p.cell) + DIRS[d].dy);
  return true;
}

/** Mouse: walk the shortest known road to a clicked cell. */
export function walkTo(run, cell) {
  const L = run.level;
  // Holding the brass key, roads may plan through the gate: it opens
  // the moment the keeper reaches it.
  const blocked = L.portals ? new Set([L.portals.a, L.portals.b]) : null;
  const path = bfsPath(L.maze, L.player.cell, cell, L.gateOpen || L.hasKey, blocked)
    || bfsPath(L.maze, L.player.cell, cell, L.gateOpen || L.hasKey);
  if (!path || path.length < 2) return false;
  L.autoPath = path.slice(1);
  return true;
}

export function useHint(run) {
  const L = run.level;
  if (run.screen !== SCREEN.PLAY || L.hintCd > 0) return false;
  const path = bfsPath(L.maze, L.player.cell, L.exit, L.gateOpen || L.hasKey)
    || (L.keyCell >= 0 && !L.hasKey ? bfsPath(L.maze, L.player.cell, L.keyCell, false) : null);
  if (!path) { say(run, 'The compass spins. Find the brass key first.'); return false; }
  L.hintPath = path; L.hintT = HINT_SECONDS; L.hintCd = 6;
  L.timeLeft = Math.max(1, L.timeLeft - HINT_COST);
  run.hintsUsed++;
  say(run, `The compass needle settles. (-${HINT_COST}s)`);
  emit(run, 'hint');
  return true;
}

export function dropChalk(run) {
  const L = run.level;
  if (run.screen !== SCREEN.PLAY) return false;
  if (L.chalk.has(L.player.cell)) { L.chalk.delete(L.player.cell); return true; }
  if (L.chalk.size >= CHALK_LIMIT) { say(run, 'No chalk left in the stub.'); return false; }
  L.chalk.add(L.player.cell);
  emit(run, 'chalk');
  return true;
}

function arrive(run) {
  const L = run.level, p = L.player;
  L.steps++; run.totalSteps++;
  L.trail.push(p.cell);
  if (L.gems.has(p.cell)) {
    L.gems.delete(p.cell); L.gemsGot++; run.totalGems++;
    run.score += GEM_SCORE; say(run, `A river-gem. +${GEM_SCORE}`); emit(run, 'gem');
  }
  if (L.oilCells.has(p.cell)) {
    L.oilCells.delete(p.cell); L.oilT = 14; L.timeLeft += OIL_SECONDS;
    say(run, `Lamp oil. Brighter, and +${OIL_SECONDS}s.`); emit(run, 'oil');
  }
  if (p.cell === L.keyCell && !L.hasKey) {
    L.hasKey = true; run.score += KEY_SCORE;
    say(run, 'The brass key. The gate will open now.'); emit(run, 'key');
  }
  if (L.maze.gate && !L.gateOpen && L.hasKey &&
      (p.cell === L.maze.gate.a || p.cell === L.maze.gate.b)) {
    L.gateOpen = true; say(run, 'The brass gate swings wide.'); emit(run, 'gate');
  }
  if (L.portals && p.portalCd <= 0 && (p.cell === L.portals.a || p.cell === L.portals.b)) {
    const other = p.cell === L.portals.a ? L.portals.b : L.portals.a;
    p.cell = other; p.x = cellX(L.maze, other); p.y = cellY(L.maze, other);
    p.portalCd = 1.2; L.autoPath = []; L.trail.push(other);
    say(run, 'The well pours you out the other side.'); emit(run, 'portal');
  }
  if (p.cell === L.exit) finishLevel(run);
}

function finishLevel(run) {
  const L = run.level;
  const timeBonus = Math.round(L.timeLeft) * 10;
  const lean = L.steps <= L.optimal * 1.3;
  const swift = L.timeLeft >= L.timeTotal * 0.35;
  const stars = 1 + (lean ? 1 : 0) + (swift ? 1 : 0);
  run.score += 300 + timeBonus;
  run.stars[run.levelIndex] = stars;
  L.clearInfo = { stars, timeBonus, steps: L.steps, optimal: L.optimal, gems: L.gemsGot, timeLeft: Math.ceil(L.timeLeft) };
  run.screen = run.levelIndex >= LEVELS.length - 1 ? SCREEN.WIN : SCREEN.CLEAR;
  emit(run, 'clear');
}

export function nextLevel(run) {
  if (run.screen === SCREEN.CLEAR) {
    startLevel(run, run.levelIndex + 1);
    run.screen = SCREEN.PLAY;
    say(run, LEVELS[run.levelIndex].name);
  }
}

export function retryLevel(run) {
  run.score = Math.max(0, run.score - 200);
  startLevel(run, run.levelIndex);
  run.screen = SCREEN.PLAY;
  say(run, 'Again, keeper. The lantern remembers.');
}

function caught(run) {
  const L = run.level, p = L.player;
  run.catches++;
  L.timeLeft = Math.max(1, L.timeLeft - SENTRY_PENALTY);
  p.cell = L.start; p.x = cellX(L.maze, L.start); p.y = cellY(L.maze, L.start);
  p.movingTo = -1; p.invuln = 2.5; L.autoPath = [];
  say(run, `Caught! Back to the threshold. (-${SENTRY_PENALTY}s)`);
  emit(run, 'caught');
}

function moveSentry(run, s, dt) {
  const L = run.level;
  if (s.wait > 0) { s.wait -= dt; return; }
  if (!s.path.length) {
    // Patrol: wander to a far cell; if the keeper is near, hunt instead.
    const near = Math.hypot(s.x - L.player.x, s.y - L.player.y) < 4.5 && L.player.invuln <= 0;
    let target;
    if (near) target = L.player.cell;
    else {
      const dist = bfsDistances(L.maze, s.cell, L.gateOpen);
      const farCells = [];
      for (let i = 0; i < dist.length; i++) if (dist[i] > 8) farCells.push(i);
      target = farCells.length ? pick(s.rng, farCells) : s.cell;
    }
    const path = bfsPath(L.maze, s.cell, target, L.gateOpen);
    s.path = path ? path.slice(1) : [];
    if (!s.path.length) { s.wait = 0.8; return; }
  }
  const next = s.path[0];
  const tx = cellX(L.maze, next), ty = cellY(L.maze, next);
  const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
  const step = s.speed * dt;
  if (d <= step) { s.x = tx; s.y = ty; s.cell = next; s.path.shift(); }
  else { s.x += (dx / d) * step; s.y += (dy / d) * step; }
}

/** Advance the run by dt seconds. heldDir is -1 or 0..3. */
export function update(run, dt, heldDir = -1) {
  if (run.messageT > 0) run.messageT -= dt;
  if (run.screen !== SCREEN.PLAY || run.paused) return;
  const L = run.level, p = L.player;
  run.elapsed += dt;
  L.timeLeft -= dt;
  if (L.oilT > 0) L.oilT -= dt;
  if (L.hintT > 0) L.hintT -= dt;
  if (L.hintCd > 0) L.hintCd -= dt;
  if (p.invuln > 0) p.invuln -= dt;
  if (p.portalCd > 0) p.portalCd -= dt;
  if (L.timeLeft <= 0) {
    L.timeLeft = 0;
    run.screen = SCREEN.OVER;
    emit(run, 'over');
    return;
  }

  if (p.movingTo === -1) {
    if (heldDir >= 0) { L.autoPath = []; queueStep(run, heldDir); }
    else if (L.autoPath.length) {
      const next = L.autoPath[0];
      const d = DIRS.findIndex((dir) =>
        cellX(L.maze, p.cell) + dir.dx === cellX(L.maze, next) &&
        cellY(L.maze, p.cell) + dir.dy === cellY(L.maze, next));
      if (d >= 0 && queueStep(run, d)) L.autoPath.shift();
      else L.autoPath = [];
    }
  }
  if (p.movingTo !== -1) {
    const tx = cellX(L.maze, p.movingTo), ty = cellY(L.maze, p.movingTo);
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
    const step = PLAYER_SPEED * dt;
    if (d <= step) {
      p.x = tx; p.y = ty; p.cell = p.movingTo; p.movingTo = -1;
      arrive(run);
    } else { p.x += (dx / d) * step; p.y += (dy / d) * step; }
  }
  revealAround(run);

  for (const s of L.sentries) {
    moveSentry(run, s, dt);
    if (p.invuln <= 0 && Math.hypot(s.x - p.x, s.y - p.y) < 0.45) { caught(run); break; }
  }
}
