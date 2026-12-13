// Synthesised sounds, WebAudio only — no files, no network.
// A soft step tick, a gem chime, the gate's brass clunk, a caught sting.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function playEvent(kind) {
  switch (kind) {
    case 'bump': tone(110, 0.07, 'triangle', 0.045, 75); break; // a soft knock, not a buzzer
    case 'gem': tone(880, 0.16, 'sine', 0.09); tone(1318, 0.22, 'sine', 0.07, null, 0.07); break;
    case 'oil': tone(392, 0.18, 'triangle', 0.08, 523); break;
    case 'key': tone(659, 0.12, 'square', 0.04); tone(988, 0.2, 'square', 0.04, null, 0.09); break;
    case 'gate': tone(196, 0.35, 'triangle', 0.12, 98); tone(147, 0.4, 'sine', 0.1, 73, 0.05); break;
    case 'portal': tone(523, 0.3, 'sine', 0.08, 1568); break;
    case 'hint': tone(740, 0.14, 'sine', 0.06, 1108); break;
    case 'chalk': tone(1400, 0.05, 'triangle', 0.03, 900); break;
    case 'caught': tone(220, 0.3, 'sawtooth', 0.07, 110); break;
    case 'clear': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.09, null, i * 0.11)); break;
    case 'over': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, 'triangle', 0.09, null, i * 0.16)); break;
    default: break;
  }
}
