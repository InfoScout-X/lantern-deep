// All drawing: the paper maze, lantern light, the filling map, panels.
// Walls are always etched faintly; corridors you have walked fill in warm,
// so the board itself is the map that fills as you go. The side panel
// repeats it small, with the explored share counted.

import {
  VIEW, BOARD, PANEL, INK, PAPER, PAPER_DIM, FLOOR_LIT, FLOOR_SEEN,
  FLOOR_UNSEEN, MUTED, EXIT_GREEN, GEM_TEAL, SENTRY_RED, PORTAL_VIOLET, LEVELS,
} from './config.js';
import { idx, cellX, cellY } from './maze.js';
import { SCREEN, exploredShare, lanternRadius } from './world.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Helvetica Neue", Arial, sans-serif';
const MONO = '"SF Mono", Consolas, monospace';

export function boardGeometry(level) {
  const cell = Math.min(BOARD.w / level.maze.cols, BOARD.h / level.maze.rows);
  const w = cell * level.maze.cols, h = cell * level.maze.rows;
  return { cell, x: BOARD.x + (BOARD.w - w) / 2, y: BOARD.y + (BOARD.h - h) / 2, w, h };
}

export function cellAtPoint(level, px, py) {
  const g = boardGeometry(level);
  const cx = Math.floor((px - g.x) / g.cell), cy = Math.floor((py - g.y) / g.cell);
  if (cx < 0 || cy < 0 || cx >= level.maze.cols || cy >= level.maze.rows) return -1;
  return idx(level.maze, cx, cy);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawMaze(ctx, run, t) {
  const L = run.level, maze = L.maze, g = boardGeometry(L);
  const p = L.player, radius = lanternRadius(run);

  ctx.fillStyle = '#fffdf6';
  roundRect(ctx, g.x - 10, g.y - 10, g.w + 20, g.h + 20, 10);
  ctx.fill();
  ctx.strokeStyle = '#ddd2ba';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Floors: unseen parchment, seen warm, lantern-lit brightest.
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const i = idx(maze, x, y);
    const lit = Math.hypot(x - p.x, y - p.y) <= radius;
    ctx.fillStyle = lit ? FLOOR_LIT : L.explored[i] ? FLOOR_SEEN : FLOOR_UNSEEN;
    ctx.fillRect(g.x + x * g.cell, g.y + y * g.cell, g.cell + 0.5, g.cell + 0.5);
  }

  // Lantern glow over the lit circle.
  const glow = ctx.createRadialGradient(
    g.x + (p.x + 0.5) * g.cell, g.y + (p.y + 0.5) * g.cell, g.cell * 0.4,
    g.x + (p.x + 0.5) * g.cell, g.y + (p.y + 0.5) * g.cell, g.cell * radius);
  glow.addColorStop(0, 'rgba(255,196,86,0.34)');
  glow.addColorStop(1, 'rgba(255,196,86,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(g.x, g.y, g.w, g.h);

  // Trail of where you have walked, and chalk marks.
  ctx.fillStyle = 'rgba(160,120,60,0.35)';
  for (const c of L.trail) {
    ctx.beginPath();
    ctx.arc(g.x + (cellX(maze, c) + 0.5) * g.cell, g.y + (cellY(maze, c) + 0.5) * g.cell, g.cell * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#8a7a5c';
  ctx.lineWidth = Math.max(1.5, g.cell * 0.07);
  for (const c of L.chalk) {
    const cx = g.x + (cellX(maze, c) + 0.5) * g.cell, cy = g.y + (cellY(maze, c) + 0.5) * g.cell, r = g.cell * 0.22;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }

  // Compass hint path.
  if (L.hintPath && L.hintT > 0) {
    ctx.strokeStyle = `rgba(46,125,79,${Math.min(0.9, L.hintT)})`;
    ctx.lineWidth = Math.max(2.5, g.cell * 0.16);
    ctx.setLineDash([g.cell * 0.34, g.cell * 0.22]);
    ctx.beginPath();
    L.hintPath.forEach((c, k) => {
      const cx = g.x + (cellX(maze, c) + 0.5) * g.cell, cy = g.y + (cellY(maze, c) + 0.5) * g.cell;
      if (k === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawPickups(ctx, run, g, t);
  drawWalls(ctx, run, g);
  drawGate(ctx, run, g);
  drawExit(ctx, run, g, t);
  for (const s of L.sentries) drawSentry(ctx, s, g, t);
  drawKeeper(ctx, run, g, t);
}

function drawPickups(ctx, run, g, t) {
  const L = run.level, maze = L.maze;
  const centre = (c) => [g.x + (cellX(maze, c) + 0.5) * g.cell, g.y + (cellY(maze, c) + 0.5) * g.cell];
  for (const c of L.gems) {
    if (!L.explored[c]) continue;
    const [cx, cy] = centre(c), r = g.cell * (0.2 + 0.03 * Math.sin(t * 4 + c));
    ctx.fillStyle = GEM_TEAL;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.75, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.75, cy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(cx - r * 0.25, cy - r * 0.3, r * 0.22, 0, Math.PI * 2); ctx.fill();
  }
  for (const c of L.oilCells) {
    if (!L.explored[c]) continue;
    const [cx, cy] = centre(c), r = g.cell * 0.2;
    ctx.fillStyle = '#c98a2d';
    roundRect(ctx, cx - r * 0.7, cy - r * 0.4, r * 1.4, r * 1.2, r * 0.3); ctx.fill();
    ctx.fillStyle = '#8a5c14';
    ctx.fillRect(cx - r * 0.25, cy - r, r * 0.5, r * 0.6);
  }
  if (L.keyCell >= 0 && !L.hasKey && L.explored[L.keyCell]) {
    const [cx, cy] = centre(L.keyCell), r = g.cell * 0.26;
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = Math.max(2.5, g.cell * 0.11);
    ctx.beginPath(); ctx.arc(cx - r * 0.5, cy, r * 0.55, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy); ctx.lineTo(cx + r * 1.2, cy);
    ctx.moveTo(cx + r * 0.85, cy); ctx.lineTo(cx + r * 0.85, cy + r * 0.5);
    ctx.moveTo(cx + r * 1.2, cy); ctx.lineTo(cx + r * 1.2, cy + r * 0.65);
    ctx.stroke();
  }
  if (L.portals) {
    for (const c of [L.portals.a, L.portals.b]) {
      if (!L.explored[c]) continue;
      const [cx, cy] = centre(c);
      for (let ring = 0; ring < 3; ring++) {
        ctx.strokeStyle = `rgba(122,79,201,${0.85 - ring * 0.25})`;
        ctx.lineWidth = Math.max(2, g.cell * 0.08);
        ctx.beginPath();
        ctx.arc(cx, cy, g.cell * (0.16 + ring * 0.13), t * (1.6 + ring * 0.5), t * (1.6 + ring * 0.5) + Math.PI * 1.45);
        ctx.stroke();
      }
    }
  }
}

function drawWalls(ctx, run, g) {
  const L = run.level, maze = L.maze;
  ctx.strokeStyle = L.def.wall;
  ctx.lineWidth = Math.max(3, g.cell * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const w = maze.walls[idx(maze, x, y)];
    const x0 = g.x + x * g.cell, y0 = g.y + y * g.cell, x1 = x0 + g.cell, y1 = y0 + g.cell;
    if (w & 1) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); }
    if (w & 8) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); }
    if (y === maze.rows - 1 && (w & 4)) { ctx.moveTo(x0, y1); ctx.lineTo(x1, y1); }
    if (x === maze.cols - 1 && (w & 2)) { ctx.moveTo(x1, y0); ctx.lineTo(x1, y1); }
  }
  ctx.stroke();
}

function drawGate(ctx, run, g) {
  const L = run.level, maze = L.maze;
  if (!maze.gate || L.gateOpen) return;
  const ax = cellX(maze, maze.gate.a), ay = cellY(maze, maze.gate.a);
  const bx = cellX(maze, maze.gate.b), by = cellY(maze, maze.gate.b);
  const mx = g.x + ((ax + bx) / 2 + 0.5) * g.cell, my = g.y + ((ay + by) / 2 + 0.5) * g.cell;
  const vertical = ax !== bx;
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = Math.max(3, g.cell * 0.13);
  for (let k = -1; k <= 1; k++) {
    ctx.beginPath();
    if (vertical) { ctx.moveTo(mx + k * g.cell * 0.14, my - g.cell * 0.5); ctx.lineTo(mx + k * g.cell * 0.14, my + g.cell * 0.5); }
    else { ctx.moveTo(mx - g.cell * 0.5, my + k * g.cell * 0.14); ctx.lineTo(mx + g.cell * 0.5, my + k * g.cell * 0.14); }
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5c14';
  ctx.beginPath(); ctx.arc(mx, my, g.cell * 0.13, 0, Math.PI * 2); ctx.fill();
}

function drawExit(ctx, run, g, t) {
  const L = run.level, maze = L.maze;
  const cx = g.x + (cellX(maze, L.exit) + 0.5) * g.cell;
  const cy = g.y + (cellY(maze, L.exit) + 0.5) * g.cell;
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
  ctx.fillStyle = `rgba(46,125,79,${0.16 + pulse * 0.14})`;
  ctx.beginPath(); ctx.arc(cx, cy, g.cell * (0.75 + pulse * 0.22), 0, Math.PI * 2); ctx.fill();
  // The green door itself, with light spilling under it.
  const w = g.cell * 0.58, h = g.cell * 0.78;
  ctx.fillStyle = EXIT_GREEN;
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, g.cell * 0.1); ctx.fill();
  ctx.strokeStyle = '#1d5636';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - w / 2 + 3, cy - h / 2 + 3, w - 6, h - 6);
  ctx.fillStyle = '#ffd977';
  ctx.beginPath(); ctx.arc(cx + w * 0.28, cy, Math.max(2, g.cell * 0.06), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = EXIT_GREEN;
  ctx.font = `700 ${Math.max(11, g.cell * 0.34)}px ${SANS}`;
  ctx.textAlign = 'center';
  // Label above the door, or below it when the exit hugs the top wall.
  ctx.fillText('EXIT', cx, cy - h / 2 - 6 < g.y + 14 ? cy + h / 2 + 16 : cy - h / 2 - 6);
}

function drawSentry(ctx, s, g, t) {
  const cx = g.x + (s.x + 0.5) * g.cell, cy = g.y + (s.y + 0.5) * g.cell;
  const r = g.cell * 0.34;
  ctx.fillStyle = 'rgba(178,58,46,0.16)';
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = SENTRY_RED;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * 0.85, cy + r * 0.8);
  ctx.lineTo(cx - r * 0.85, cy + r * 0.8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(cx, cy + r * 0.05, r * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(cx + Math.sin(t * 2.4) * r * 0.14, cy + r * 0.05, r * 0.16, 0, Math.PI * 2); ctx.fill();
}

function drawKeeper(ctx, run, g, t) {
  const p = run.level.player;
  if (p.invuln > 0 && Math.floor(t * 9) % 2 === 0) return; // blink after a catch
  const cx = g.x + (p.x + 0.5) * g.cell, cy = g.y + (p.y + 0.5) * g.cell;
  const r = g.cell * 0.32;
  const bob = p.movingTo !== -1 ? Math.sin(t * 16) * g.cell * 0.03 : 0;
  ctx.fillStyle = 'rgba(60,44,20,0.25)';
  ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.95, r * 0.8, r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak
  ctx.fillStyle = '#31556e';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.15 + bob);
  ctx.quadraticCurveTo(cx + r, cy - r * 0.2 + bob, cx + r * 0.78, cy + r * 0.95);
  ctx.lineTo(cx - r * 0.78, cy + r * 0.95);
  ctx.quadraticCurveTo(cx - r, cy - r * 0.2 + bob, cx, cy - r * 1.15 + bob);
  ctx.fill();
  // Hood and face
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.55 + bob, r * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#27455a';
  ctx.lineWidth = Math.max(2, g.cell * 0.08);
  ctx.beginPath(); ctx.arc(cx, cy - r * 0.58 + bob, r * 0.52, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
  // Lantern in hand, swinging a little
  const lx = cx + r * 1.05, ly = cy + r * 0.25 + Math.sin(t * 5) * r * 0.08;
  ctx.strokeStyle = '#6b5320';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx + r * 0.5, cy + r * 0.1 + bob); ctx.lineTo(lx, ly - r * 0.3); ctx.stroke();
  ctx.fillStyle = '#3a332a';
  roundRect(ctx, lx - r * 0.26, ly - r * 0.3, r * 0.52, r * 0.66, 3); ctx.fill();
  ctx.fillStyle = '#ffd977';
  roundRect(ctx, lx - r * 0.17, ly - r * 0.18, r * 0.34, r * 0.42, 2); ctx.fill();
}

function stat(ctx, x, y, label, value, color = INK) {
  ctx.textAlign = 'left';
  ctx.fillStyle = MUTED;
  ctx.font = `600 11px ${SANS}`;
  ctx.fillText(label.toUpperCase(), x, y);
  ctx.fillStyle = color;
  ctx.font = `700 25px ${MONO}`;
  ctx.fillText(value, x, y + 27);
}

function drawPanel(ctx, run, t) {
  const L = run.level;
  ctx.fillStyle = '#fffdf6';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12); ctx.fill();
  ctx.strokeStyle = '#ddd2ba'; ctx.lineWidth = 1; ctx.stroke();
  const x = PANEL.x + 22;
  let y = PANEL.y + 34;
  ctx.textAlign = 'left';
  ctx.fillStyle = MUTED;
  ctx.font = `600 11px ${SANS}`;
  ctx.fillText(`DEPTH ${run.levelIndex + 1} OF ${LEVELS.length}`, x, y);
  ctx.fillStyle = INK;
  ctx.font = `italic 700 27px ${SERIF}`;
  ctx.fillText(L.def.name, x, y + 32);

  y += 66;
  const secs = Math.max(0, Math.ceil(L.timeLeft));
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  stat(ctx, x, y, 'Time left', clock, secs <= 15 ? SENTRY_RED : INK);
  stat(ctx, x + 150, y, 'Score', String(run.score));
  y += 58;
  // Clock bar
  ctx.fillStyle = PAPER_DIM;
  roundRect(ctx, x, y, PANEL.w - 44, 8, 4); ctx.fill();
  ctx.fillStyle = secs <= 15 ? SENTRY_RED : L.def.accent;
  roundRect(ctx, x, y, Math.max(6, (PANEL.w - 44) * Math.min(1, L.timeLeft / L.timeTotal)), 8, 4); ctx.fill();

  y += 34;
  stat(ctx, x, y, 'Steps', String(L.steps));
  stat(ctx, x + 150, y, 'Best road', String(L.optimal));
  y += 58;
  stat(ctx, x, y, 'Gems', `${L.gemsGot} / ${L.gemsGot + L.gems.size}`, GEM_TEAL);
  stat(ctx, x + 150, y, 'Brass key', L.maze.gate ? (L.gateOpen ? 'gate open' : L.hasKey ? 'in hand' : 'hidden') : 'no gate', '#8a5c14');

  y += 66;
  ctx.fillStyle = MUTED;
  ctx.font = `600 11px ${SANS}`;
  const share = Math.round(exploredShare(run) * 100);
  ctx.fillText(`MAP FILLED — ${share}%`, x, y);
  drawMinimap(ctx, run, x, y + 10, PANEL.w - 44, 118);

  y += 152;
  ctx.fillStyle = MUTED;
  ctx.font = `13px ${SANS}`;
  const lines = [
    'Move  WASD / arrows, or click a cell',
    'H  compass hint (-5s)    C  chalk mark',
    'P  pause    M  mute    R  restart depth',
    'Reach the green EXIT before the oil',
    'runs out. Sentries send you back.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * 20));

  if (run.message && run.messageT > 0) {
    ctx.fillStyle = 'rgba(34,37,42,0.92)';
    const w = PANEL.w - 44;
    roundRect(ctx, x, PANEL.y + PANEL.h - 58, w, 40, 8); ctx.fill();
    ctx.fillStyle = '#f7f2e7';
    ctx.font = `600 14px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText(run.message, x + w / 2, PANEL.y + PANEL.h - 33, w - 16);
    ctx.textAlign = 'left';
  }
}

function drawMinimap(ctx, run, x, y, w, h) {
  const L = run.level, maze = L.maze;
  const cell = Math.min(w / maze.cols, h / maze.rows);
  const ox = x + (w - cell * maze.cols) / 2, oy = y + (h - cell * maze.rows) / 2;
  ctx.fillStyle = PAPER_DIM;
  ctx.fillRect(ox - 3, oy - 3, cell * maze.cols + 6, cell * maze.rows + 6);
  for (let cy = 0; cy < maze.rows; cy++) for (let cx = 0; cx < maze.cols; cx++) {
    const i = idx(maze, cx, cy);
    ctx.fillStyle = L.explored[i] ? '#fffaf0' : '#d8ccb0';
    ctx.fillRect(ox + cx * cell, oy + cy * cell, cell - 0.4, cell - 0.4);
  }
  ctx.strokeStyle = 'rgba(34,37,42,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let cy = 0; cy < maze.rows; cy++) for (let cx = 0; cx < maze.cols; cx++) {
    const i = idx(maze, cx, cy);
    if (!L.explored[i]) continue;
    const walls = maze.walls[i];
    const x0 = ox + cx * cell, y0 = oy + cy * cell;
    if (walls & 1) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cell, y0); }
    if (walls & 8) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cell); }
  }
  ctx.stroke();
  const dot = (c, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (cellX(maze, c) + 0.5) * cell, oy + (cellY(maze, c) + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(L.exit, EXIT_GREEN, Math.max(3, cell * 0.42));
  if (L.keyCell >= 0 && !L.hasKey && L.explored[L.keyCell]) dot(L.keyCell, '#b8860b', Math.max(2.5, cell * 0.34));
  for (const s of L.sentries) dot(s.cell, SENTRY_RED, Math.max(2.5, cell * 0.34));
  dot(L.player.cell, '#c98a2d', Math.max(3, cell * 0.45));
}

function drawHeader(ctx, run) {
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = `italic 700 40px ${SERIF}`;
  ctx.fillText('Lantern Deep', 28, 56);
  ctx.fillStyle = MUTED;
  ctx.font = `15px ${SANS}`;
  ctx.fillText('Eight depths, one lantern, a map that fills as you walk. Find the green EXIT.', 300, 54);
  ctx.textAlign = 'right';
  ctx.font = `600 13px ${MONO}`;
  ctx.fillStyle = MUTED;
  const stars = run.stars.reduce((a, b) => a + (b || 0), 0);
  ctx.fillText(`seed ${run.seed}   stars ${stars}/${LEVELS.length * 3}`, VIEW.w - 28, 54);
  ctx.textAlign = 'left';
}

function overlay(ctx, title, lines, footer) {
  ctx.fillStyle = 'rgba(247,242,231,0.88)';
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
  const cx = BOARD.x + BOARD.w / 2;
  let y = BOARD.y + 150;
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = `italic 700 58px ${SERIF}`;
  ctx.fillText(title, cx, y);
  y += 52;
  ctx.font = `18px ${SANS}`;
  ctx.fillStyle = '#4a4438';
  for (const line of lines) { ctx.fillText(line, cx, y); y += 30; }
  ctx.font = `700 17px ${SANS}`;
  ctx.fillStyle = '#8a5c14';
  ctx.fillText(footer, cx, y + 26);
  ctx.textAlign = 'left';
}

export function draw(ctx, run, t) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawHeader(ctx, run);
  drawMaze(ctx, run, t);
  drawPanel(ctx, run, t);

  if (run.screen === SCREEN.TITLE) {
    overlay(ctx, 'Lantern Deep', [
      'You are the keeper. Below are eight maze depths,',
      'each timed, each counted, each darker than the last.',
      '',
      'Walk with WASD or arrows — or click a cell and the',
      'keeper takes the shortest road. Your lantern fills',
      'the map as you go; dead ends hide gems and lamp oil.',
      'Brass keys open brass gates. Twin wells pour you',
      'across the maze. Sentries send you back to the start.',
      '',
      'H asks the compass (-5s). C leaves a chalk mark.',
    ], 'Press Enter or click to descend');
  } else if (run.screen === SCREEN.CLEAR && run.level.clearInfo) {
    const c = run.level.clearInfo;
    overlay(ctx, `${run.level.def.name} — clear`, [
      '★'.repeat(c.stars) + '☆'.repeat(3 - c.stars),
      '',
      `Steps ${c.steps}   (best road ${c.optimal})`,
      `Gems ${c.gems}    Time to spare ${c.timeLeft}s (+${c.timeBonus})`,
      `Score ${run.score}`,
    ], 'Press Enter for the next depth');
  } else if (run.screen === SCREEN.OVER) {
    overlay(ctx, 'The lantern goes out', [
      `Depth ${run.levelIndex + 1} — ${run.level.def.name}`,
      `Steps ${run.level.steps} of a best road of ${run.level.optimal}`,
      `Score ${run.score}    Caught ${run.catches} time(s)`,
    ], 'Press R to relight and retry this depth (-200)');
  } else if (run.screen === SCREEN.WIN) {
    const stars = run.stars.reduce((a, b) => a + (b || 0), 0);
    overlay(ctx, 'Out the far side', [
      '★'.repeat(Math.min(24, stars)),
      '',
      `All ${LEVELS.length} depths crossed. Score ${run.score}.`,
      `Total steps ${run.totalSteps}    Gems ${run.totalGems}    Caught ${run.catches}`,
      `Compass hints used ${run.hintsUsed}    Time ${Math.floor(run.elapsed / 60)}:${String(Math.floor(run.elapsed % 60)).padStart(2, '0')}`,
    ], 'Press Enter to descend again on a new seed');
  }
  if (run.paused && run.screen === SCREEN.PLAY) {
    overlay(ctx, 'Paused', ['The lantern waits.'], 'Press P to go on');
  }
}
