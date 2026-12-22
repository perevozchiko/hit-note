// Checks pitch.wasm on synthetic signals: pure tones, voice-like tones with
// harmonics and vibrato, noise, silence, and the round scoring.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const wasmPath = fileURLToPath(new URL('../web/pitch.wasm', import.meta.url));
const { instance } = await WebAssembly.instantiate(readFileSync(wasmPath), {});
const w = instance.exports;
const mem = () => w.memory.buffer;
let fails = 0;
const check = (ok, msg) => { if (!ok) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
const cents = (f, ref) => 1200 * Math.log2(f / ref);

function run(signal, sr) {
  const n = signal.length;
  new Float32Array(mem(), w.input_ptr(), n).set(signal);
  return w.detect(n, sr);
}
function tone(hz, sr, n, { harm = [1], amp = 0.3, vib = 0, phase0 = 0, noise = 0 } = {}) {
  const out = new Float32Array(n);
  let ph = phase0;
  for (let i = 0; i < n; i++) {
    const f = hz * (1 + vib * Math.sin(2 * Math.PI * 5.5 * i / sr));
    ph += 2 * Math.PI * f / sr;
    let s = 0;
    harm.forEach((a, k) => { s += a * Math.sin((k + 1) * ph); });
    out[i] = amp * s / harm.length + noise * (Math.random() * 2 - 1);
  }
  return out;
}

for (const sr of [44100, 48000]) {
  for (const hz of [82.4, 110, 196, 261.63, 440, 659.3, 987.8]) {
    const f = run(tone(hz, sr, 2048), sr);
    check(f > 0 && Math.abs(cents(f, hz)) < 3, `pure ${hz} Hz @${sr}: ${f.toFixed(2)} Hz (${f ? cents(f, hz).toFixed(2) : '-'} c)`);
  }
  // Voice-like: strong 2nd/3rd harmonics, weak fundamental, a little noise.
  for (const hz of [98, 146.8, 220, 349.2]) {
    const f = run(tone(hz, sr, 2048, { harm: [0.4, 1, 0.8, 0.5, 0.3], noise: 0.01 }), sr);
    check(f > 0 && Math.abs(cents(f, hz)) < 10, `voice-like ${hz} Hz @${sr}: ${f.toFixed(2)} Hz (${f ? cents(f, hz).toFixed(2) : '-'} c)`);
  }
}
check(run(new Float32Array(2048), 48000) === 0, 'silence gives 0');
const noise = new Float32Array(2048).map(() => (Math.random() * 2 - 1) * 0.3);
check(run(noise, 48000) === 0, 'white noise gives 0');
check(run(tone(220, 48000, 2048, { amp: 0.004 }), 48000) === 0, 'very quiet tone counts as silence');

// Timing: one 2048 frame should be cheap enough for every animation frame.
const sig = tone(130, 48000, 2048, { harm: [0.5, 1, 0.7] });
const t0 = performance.now();
for (let i = 0; i < 200; i++) run(sig, 48000);
const ms = (performance.now() - t0) / 200;
check(ms < 4, `detect() takes ${ms.toFixed(2)} ms per frame`);

// Scoring.
function score(arr, win) {
  new Float32Array(mem(), w.cents_ptr(), arr.length).set(arr);
  const s = w.score_take(arr.length, win);
  return { s, abs: w.take_mean_abs(), signed: w.take_mean_signed() };
}
const perfect = score(new Array(60).fill(0), 30);
check(perfect.s > 99.9, `dead on scores ${perfect.s.toFixed(1)}`);
const octave = score(new Array(60).fill(-1203), 30);
check(octave.s > 99 && Math.abs(octave.signed + 3) < 0.01, `octave lower counts: ${octave.s.toFixed(1)}, signed ${octave.signed.toFixed(1)}`);
const sharp = score(new Array(60).fill(35), 30);
check(Math.abs(sharp.s - 50) < 0.1, `35 cents sharp scores ${sharp.s.toFixed(1)}`);
const slide = score([...Array(30).keys()].map((i) => 300 - i * 10).concat(new Array(30).fill(5)), 30);
check(slide.s > 97, `finding the note late is not punished: ${slide.s.toFixed(1)}`);
check(score([], 30).s === 0, 'no voice scores 0');

console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
