// Lantern Deep — boot, loop, and the wiring between input, world, sound.
// No libraries, no network, no assets: canvas and WebAudio only.

import { VIEW } from './config.js';
import { SCREEN, createRun, update, nextLevel, retryLevel, useHint, dropChalk, walkTo, exploredShare } from './world.js';
import { draw, cellAtPoint } from './render.js';
import { createInput } from './input.js';
import { playEvent, setMuted } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7; // a friendly first maze
const shot = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');

let run = createRun(seed);
if (shot) stageShot(run, shot);

function startRun() {
  if (run.screen === SCREEN.TITLE) {
    run.screen = SCREEN.PLAY;
    run.message = run.level.def.name;
    run.messageT = 2.6;
  } else if (run.screen === SCREEN.CLEAR) {
    nextLevel(run);
  } else if (run.screen === SCREEN.WIN) {
    run = createRun(seed + 1);
    run.screen = SCREEN.PLAY;
  } else if (run.screen === SCREEN.OVER) {
    retryLevel(run);
  }
}

const input = createInput(canvas, {
  onAnyKey() {
    if (run.screen === SCREEN.TITLE) startRun();
  },
  onKey(code) {
    if (code === 'Enter' || code === 'Space') startRun();
    else if (code === 'KeyH') useHint(run);
    else if (code === 'KeyC') dropChalk(run);
    else if (code === 'KeyP' || code === 'Escape') {
      if (run.screen === SCREEN.PLAY) run.paused = !run.paused;
    } else if (code === 'KeyM') {
      run.muted = !run.muted;
      setMuted(run.muted);
      run.message = run.muted ? 'Sound off.' : 'Sound on.';
      run.messageT = 1.6;
    } else if (code === 'KeyR') {
      if (run.screen === SCREEN.PLAY || run.screen === SCREEN.OVER) retryLevel(run);
    }
  },
  onClick(x, y) {
    if (run.screen !== SCREEN.PLAY) { startRun(); return; }
    const cell = cellAtPoint(run.level, x, y);
    if (cell >= 0) walkTo(run, cell);
  },
});

let last = performance.now();
let clock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;
  update(run, dt, input.heldDir());
  for (const kind of run.events) playEvent(kind);
  run.events.length = 0;
  draw(ctx, run, clock);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hooks for headless verification and screenshots.
window.__probe = {
  get state() { return run; },
  screen: () => run.screen,
  explored: () => exploredShare(run),
};
if (shot) {
  draw(ctx, run, 1.25);
  window.__shotReady = true;
}
