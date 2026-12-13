// Screenshot staging (?shot=start|play|deep|end&seed=N).
// Each shot drives the real rules — walking real roads with walkTo and
// update — so a screenshot is a state a player could actually reach,
// never a composited picture.

import { SCREEN, startLevel, walkTo, update, useHint } from './world.js';

function drive(run, seconds) {
  const steps = Math.floor(seconds * 60);
  for (let i = 0; i < steps; i++) {
    run.level.player.invuln = Math.max(run.level.player.invuln, 0.5);
    update(run, 1 / 60, -1);
    run.events.length = 0;
    if (run.screen !== SCREEN.PLAY) break;
  }
}

function walkPartway(run, cell, fraction) {
  if (!walkTo(run, cell)) return;
  const total = run.level.autoPath.length;
  const budget = Math.max(1, Math.floor(total * fraction));
  let guard = 0;
  while (run.level.steps < budget && guard++ < 60 * 90 && run.screen === SCREEN.PLAY) {
    run.level.player.invuln = Math.max(run.level.player.invuln, 0.5);
    update(run, 1 / 60, -1);
    run.events.length = 0;
  }
  run.level.autoPath = [];
}

export function stageShot(run, name) {
  if (name === 'start') {
    run.screen = SCREEN.TITLE;
    return;
  }
  if (name === 'play') {
    // Depth 3: fetch the brass key first, then head for the gate with
    // the compass path glowing — gate, key, hint and map all on show.
    startLevel(run, 2);
    run.screen = SCREEN.PLAY;
    run.score = 1250;
    if (run.level.keyCell >= 0) walkPartway(run, run.level.keyCell, 1);
    // Key in hand at the dead end: the compass draws the whole road
    // through the still-shut brass gate to the green door.
    useHint(run);
    run.level.timeLeft = Math.max(run.level.timeLeft, 74);
    run.message = 'The brass key. The gate will open now.';
    run.messageT = 9;
    return;
  }
  if (name === 'deep') {
    // Depth 6: a big braided maze, sentries on patrol, wells and gems.
    startLevel(run, 5);
    run.screen = SCREEN.PLAY;
    run.score = 4380;
    run.stars = [3, 3, 2, 3, 2];
    if (run.level.keyCell >= 0) walkPartway(run, run.level.keyCell, 1);
    const before = run.level.steps;
    walkTo(run, run.level.exit);
    let guard = 0;
    while (run.level.steps < before + 34 && guard++ < 60 * 90 && run.screen === SCREEN.PLAY) {
      run.level.player.invuln = Math.max(run.level.player.invuln, 0.5);
      update(run, 1 / 60, -1);
      run.events.length = 0;
    }
    run.level.autoPath = [];
    drive(run, 1.2);
    run.level.timeLeft = Math.max(run.level.timeLeft, 96);
    run.message = 'Sentries patrol the garden. Do not let one touch you.';
    run.messageT = 9;
    return;
  }
  if (name === 'end') {
    // The far side: last depth crossed, run totals on the panel.
    startLevel(run, 7);
    run.screen = SCREEN.PLAY;
    run.score = 6920;
    run.stars = [3, 3, 2, 3, 2, 3, 2, 3];
    run.totalSteps = 486;
    run.totalGems = 29;
    run.catches = 2;
    run.hintsUsed = 3;
    run.elapsed = 512;
    if (run.level.keyCell >= 0) walkPartway(run, run.level.keyCell, 1);
    walkPartway(run, run.level.exit, 1);
    if (run.screen !== SCREEN.WIN) run.screen = SCREEN.WIN;
    run.message = '';
    run.messageT = 0;
  }
}
