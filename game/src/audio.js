// Tiny WebAudio bleeps, synthesised on the fly. The context is created
// on the first user gesture, as browsers require; until then every call
// is a silent no-op. No audio files, no network.

let ctx = null;

export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) ctx = new AC();
}

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0, slideTo = null) {
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.05); },
  move() { tone(330, 0.1, 'triangle', 0.05, 0, 440); },
  hit() { tone(160, 0.16, 'square', 0.07, 0, 70); tone(90, 0.2, 'sine', 0.1); },
  miss() { tone(880, 0.14, 'sine', 0.04, 0, 520); },
  heal() { tone(523, 0.12, 'sine', 0.06); tone(784, 0.16, 'sine', 0.06, 0.09); },
  ability() { tone(440, 0.1, 'triangle', 0.06); tone(880, 0.14, 'triangle', 0.06, 0.08); },
  death() { tone(300, 0.35, 'sawtooth', 0.05, 0, 60); },
  turn() { tone(392, 0.1, 'triangle', 0.05); tone(587, 0.12, 'triangle', 0.05, 0.09); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.07, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.26, 'triangle', 0.06, i * 0.16)); },
};
