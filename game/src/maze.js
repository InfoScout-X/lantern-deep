// Maze generation and solving.
// Walls are four bits per cell: 1 north, 2 east, 4 south, 8 west.
// Generation is a recursive backtracker (randomised depth-first carve),
// then "braiding" knocks out a few extra walls so later depths have loops
// and route choice instead of one forced corridor.

import { randInt, shuffle } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, bit: 1, opp: 4, name: 'north' },
  { dx: 1, dy: 0, bit: 2, opp: 8, name: 'east' },
  { dx: 0, dy: 1, bit: 4, opp: 1, name: 'south' },
  { dx: -1, dy: 0, bit: 8, opp: 2, name: 'west' },
];

export const idx = (maze, x, y) => y * maze.cols + x;
export const cellX = (maze, i) => i % maze.cols;
export const cellY = (maze, i) => Math.floor(i / maze.cols);
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;

/** Can you step from cell i in direction d? A locked gate edge says no. */
export function canStep(maze, i, d, gateOpen = true) {
  if (maze.walls[i] & DIRS[d].bit) return false;
  if (!gateOpen && maze.gate && isGateEdge(maze, i, d)) return false;
  return true;
}

export function isGateEdge(maze, i, d) {
  if (!maze.gate) return false;
  const j = idx(maze, cellX(maze, i) + DIRS[d].dx, cellY(maze, i) + DIRS[d].dy);
  return (maze.gate.a === i && maze.gate.b === j) || (maze.gate.b === i && maze.gate.a === j);
}

export function generateMaze(cols, rows, rng, braid = 0) {
  const maze = { cols, rows, walls: new Uint8Array(cols * rows).fill(15), gate: null };
  const seen = new Uint8Array(cols * rows);
  const stack = [0];
  seen[0] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const x = cellX(maze, cur), y = cellY(maze, cur);
    const options = [];
    for (let d = 0; d < 4; d++) {
      const nx = x + DIRS[d].dx, ny = y + DIRS[d].dy;
      if (inBounds(maze, nx, ny) && !seen[idx(maze, nx, ny)]) options.push(d);
    }
    if (!options.length) { stack.pop(); continue; }
    const d = options[randInt(rng, options.length)];
    const next = idx(maze, x + DIRS[d].dx, y + DIRS[d].dy);
    maze.walls[cur] &= ~DIRS[d].bit;
    maze.walls[next] &= ~DIRS[d].opp;
    seen[next] = 1;
    stack.push(next);
  }
  // Braid: remove a share of remaining interior walls to create loops.
  if (braid > 0) {
    const candidates = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = idx(maze, x, y);
      if (x + 1 < cols && (maze.walls[i] & 2)) candidates.push([i, 1]);
      if (y + 1 < rows && (maze.walls[i] & 4)) candidates.push([i, 2]);
    }
    shuffle(rng, candidates);
    const knock = Math.floor(candidates.length * braid);
    for (let k = 0; k < knock; k++) {
      const [i, d] = candidates[k];
      const j = idx(maze, cellX(maze, i) + DIRS[d].dx, cellY(maze, i) + DIRS[d].dy);
      maze.walls[i] &= ~DIRS[d].bit;
      maze.walls[j] &= ~DIRS[d].opp;
    }
  }
  return maze;
}

/** Breadth-first distances from `from`; -1 where unreachable. */
export function bfsDistances(maze, from, gateOpen = true) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [from];
  dist[from] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const x = cellX(maze, cur), y = cellY(maze, cur);
    for (let d = 0; d < 4; d++) {
      if (!canStep(maze, cur, d, gateOpen)) continue;
      const next = idx(maze, x + DIRS[d].dx, y + DIRS[d].dy);
      if (dist[next] === -1) { dist[next] = dist[cur] + 1; queue.push(next); }
    }
  }
  return dist;
}

/** Shortest path (cell list, both ends included) or null.
 *  `blocked` cells are never entered (portals, for click-to-walk),
 *  unless one of them is the destination itself. */
export function bfsPath(maze, from, to, gateOpen = true, blocked = null) {
  if (from === to) return [from];
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [from];
  prev[from] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur === to) break;
    const x = cellX(maze, cur), y = cellY(maze, cur);
    for (let d = 0; d < 4; d++) {
      if (!canStep(maze, cur, d, gateOpen)) continue;
      const next = idx(maze, x + DIRS[d].dx, y + DIRS[d].dy);
      if (blocked && next !== to && blocked.has(next)) continue;
      if (prev[next] === -2) { prev[next] = cur; queue.push(next); }
    }
  }
  if (prev[to] === -2) return null;
  const path = [];
  for (let cur = to; cur !== -1; cur = prev[cur]) path.push(cur);
  return path.reverse();
}

/** Cells with exactly one opening — where gems and keys like to hide. */
export function deadEnds(maze) {
  const out = [];
  for (let i = 0; i < maze.walls.length; i++) {
    let open = 0;
    for (let d = 0; d < 4; d++) if (!(maze.walls[i] & DIRS[d].bit)) open++;
    if (open === 1) out.push(i);
  }
  return out;
}

/** The cell farthest (by walking) from `from` — a fair place for the exit. */
export function farthestCell(maze, from) {
  const dist = bfsDistances(maze, from);
  let best = from;
  for (let i = 0; i < dist.length; i++) if (dist[i] > dist[best]) best = i;
  return { cell: best, distance: dist[best], dist };
}
