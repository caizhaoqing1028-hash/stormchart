// Every sound is synthesised with Web Audio, so the game loads no audio file: a ship's bell for a
// find, a splash, a foghorn as each ship sails, timber cracking on a wreck, a dull thud for a false
// sighting and a rising chime for the harbour made safe.

let ctx = null;
let muted = false;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, { type = 'sine', gain = 0.2, attack = 0.005, at = 0, glide = 0 } = {}) {
  const a = audio();
  if (!a || muted) return;
  const t0 = a.currentTime + at;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + glide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.2, at = 0, low = 400, high = 4000 } = {}) {
  const a = audio();
  if (!a || muted) return;
  const t0 = a.currentTime + at;
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(high, t0);
  f.frequency.exponentialRampToValueAtTime(low, t0 + dur);
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t0);
}

/** A ship's bell: struck partials, brighter as the chain grows. */
export function bellForFind(chain = 1) {
  const base = 660 * Math.pow(1.122, Math.min(chain - 1, 5));
  tone(base, 1.4, { gain: 0.22, type: 'sine' });
  tone(base * 2.76, 0.6, { gain: 0.07, type: 'sine' });
  tone(base * 5.4, 0.25, { gain: 0.03, type: 'triangle' });
  noise(0.35, { gain: 0.08, at: 0.02, low: 300, high: 2500 });
}

export function foghorn() {
  tone(98, 1.2, { type: 'sawtooth', gain: 0.07, attack: 0.15 });
  tone(147, 1.2, { type: 'sawtooth', gain: 0.04, attack: 0.15 });
}

export function timberCrack() {
  noise(0.5, { gain: 0.35, low: 120, high: 1800 });
  tone(70, 0.6, { type: 'square', gain: 0.12, glide: -30 });
  noise(0.9, { gain: 0.18, at: 0.15, low: 200, high: 900 });
}

export function falseThud() {
  tone(140, 0.18, { type: 'triangle', gain: 0.25, glide: -60 });
}

export function lampLit() {
  tone(392, 0.5, { type: 'triangle', gain: 0.08 });
  tone(523, 0.7, { type: 'triangle', gain: 0.08, at: 0.12 });
}

export function harbourSafe() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.9, { gain: 0.12, at: i * 0.14 }));
}

export function harbourClosed() {
  [392, 330, 262].forEach((f, i) => tone(f, 0.9, { type: 'sawtooth', gain: 0.06, at: i * 0.22 }));
}

export function tick() {
  tone(1200, 0.05, { type: 'square', gain: 0.03 });
}
