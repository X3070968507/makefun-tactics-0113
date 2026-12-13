// Tiny synthesized sound effects (WebAudio, no files, no network).
let ctx = null;
export let soundOn = true;
export function toggleSound() { soundOn = !soundOn; return soundOn; }

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (!soundOn) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  } catch { /* audio is decoration; never break the game for it */ }
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move: () => tone(300, 0.12, 'sine', 0.05, 420),
  hit: () => { tone(180, 0.16, 'square', 0.09, 70); tone(90, 0.2, 'sine', 0.14, 45); },
  crit: () => { tone(880, 0.18, 'sawtooth', 0.1, 220); tone(120, 0.25, 'sine', 0.16, 40, 0.02); },
  miss: () => tone(520, 0.14, 'sine', 0.05, 900),
  heal: () => { tone(523, 0.16, 'sine', 0.08); tone(784, 0.22, 'sine', 0.08, null, 0.1); },
  ability: () => { tone(392, 0.14, 'triangle', 0.1); tone(587, 0.2, 'triangle', 0.1, null, 0.09); },
  kill: () => tone(220, 0.4, 'sawtooth', 0.1, 55),
  turn: () => tone(440, 0.09, 'triangle', 0.05),
  victory: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, null, i * 0.14)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, null, i * 0.16)),
};
