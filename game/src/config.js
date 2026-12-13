// Lantern Deep — tuning and palette in one place.
// Eight depths: the maze grows, loops open up (braid), then gates, portals
// and sentries arrive one idea at a time so each depth teaches one thing.

export const VIEW = { w: 1280, h: 720 };
export const BOARD = { x: 28, y: 92, w: 872, h: 600 };
export const PANEL = { x: 924, y: 92, w: 328, h: 600 };

export const PLAYER_SPEED = 6.6;      // cells per second, gliding corner to corner
export const LANTERN_RADIUS = 2.7;    // cells lit around the keeper
export const OIL_RADIUS_BONUS = 1.6;  // extra light while oil burns
export const OIL_SECONDS = 9;         // oil pickup: light + clock
export const HINT_COST = 5;           // seconds a compass hint burns
export const HINT_SECONDS = 3.2;      // how long the hint path glows
export const SENTRY_PENALTY = 8;      // seconds lost when caught
export const CHALK_LIMIT = 14;        // marks you may leave per depth
export const GEM_SCORE = 150;
export const KEY_SCORE = 100;

export const LEVELS = [
  { name: 'The Threshold',   cols: 13, rows: 9,  braid: 0.00, sentries: 0, gate: false, portal: false, gems: 3, oil: 1, wall: '#2b2f36', accent: '#c98a2d' },
  { name: 'Candle Rows',     cols: 15, rows: 11, braid: 0.04, sentries: 1, gate: false, portal: false, gems: 4, oil: 1, wall: '#33302a', accent: '#b4762a' },
  { name: 'The Locked Turn', cols: 17, rows: 11, braid: 0.06, sentries: 1, gate: true,  portal: false, gems: 4, oil: 2, wall: '#2e2a33', accent: '#8a6fc9' },
  { name: 'Twin Wells',      cols: 19, rows: 13, braid: 0.09, sentries: 2, gate: true,  portal: true,  gems: 5, oil: 2, wall: '#24333a', accent: '#2d8a9e' },
  { name: 'The Long Dark',   cols: 21, rows: 13, braid: 0.11, sentries: 2, gate: true,  portal: true,  gems: 5, oil: 2, wall: '#33261f', accent: '#c45a2d' },
  { name: 'Sentry Garden',   cols: 23, rows: 15, braid: 0.13, sentries: 3, gate: true,  portal: true,  gems: 6, oil: 3, wall: '#26332a', accent: '#4d8a4a' },
  { name: 'The Cartographer',cols: 25, rows: 17, braid: 0.16, sentries: 3, gate: true,  portal: true,  gems: 6, oil: 3, wall: '#2a2f45', accent: '#5a72c9' },
  { name: 'Lantern Deep',    cols: 27, rows: 17, braid: 0.18, sentries: 4, gate: true,  portal: true,  gems: 7, oil: 3, wall: '#1f2126', accent: '#d9a441' },
];

export const INK = '#22252a';
export const PAPER = '#f7f2e7';
export const PAPER_DIM = '#e9e0cd';
export const FLOOR_LIT = '#fffaf0';
export const FLOOR_SEEN = '#f3ead6';
export const FLOOR_UNSEEN = '#e3d9c2';
export const MUTED = '#7a7263';
export const EXIT_GREEN = '#2e7d4f';
export const GEM_TEAL = '#1f8a8a';
export const SENTRY_RED = '#b23a2e';
export const PORTAL_VIOLET = '#7a4fc9';
