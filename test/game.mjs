// Runs web/app.js end to end in Node with a stubbed DOM and Web Audio:
// plays a full demo game (synthetic voice) and a "real" game whose fake
// microphone sings each note with a chosen error, then checks the scores.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const wasmBytes = readFileSync(here('../web/pitch.wasm'));
const src = readFileSync(here('../web/app.js'), 'utf8');

let clock = 0; // ms
const els = {};
const listeners = {};
function el(id) {
  if (!els[id]) {
    els[id] = {
      id, hidden: false, textContent: '', className: '', disabled: false, value: '', children: [], dataset: {}, style: {},
      appendChild(c) { this.children.push(c); return c; }, append(...c) { c.forEach((x) => this.children.push(x)); },
      addEventListener(t, f) { (listeners[id + ':' + t] ||= []).push(f); }, focus() {},
      getContext: () => new Proxy({}, {
        // Like a real 2D context: negative radii throw, every number must be finite.
        get: (o, k) => (k in o ? o[k] : (...args) => {
          if (args.some((a) => typeof a === 'number' && !Number.isFinite(a))) throw new TypeError(`${String(k)}: non-finite argument ${args}`);
          if (k === 'arc' && args[2] < 0) throw new RangeError(`arc: negative radius ${args[2]}`);
          if (k === 'ellipse' && (args[2] < 0 || args[3] < 0)) throw new RangeError(`ellipse: negative radius ${args[2]},${args[3]}`);
        }),
        set: (o, k, v) => { o[k] = v; return true; },
      }),
      getBoundingClientRect: () => ({ width: 400, height: 300 }),
    };
    Object.defineProperty(els[id], 'textContent', { get() { return this._t ?? ''; }, set(v) { this._t = v; if (v === '') this.children = []; } });
  }
  return els[id];
}
const fire = (id, t = 'click') => (listeners[id + ':' + t] || []).forEach((f) => f({ preventDefault() {} }));

// ---- Web Audio stub ----
class Param {
  constructor(v) { this.ev = [{ t: 0, v, kind: 'set' }]; }
  set value(v) { this.ev = [{ t: 0, v, kind: 'set' }]; }
  setValueAtTime(v, t) { this.ev.push({ t, v, kind: 'set' }); }
  linearRampToValueAtTime(v, t) { this.ev.push({ t, v, kind: 'lin' }); }
  exponentialRampToValueAtTime(v, t) { this.ev.push({ t, v, kind: 'exp' }); }
  cancelScheduledValues(t) { this.ev = this.ev.filter((e) => e.t < t); }
  at(t) {
    const ev = [...this.ev].sort((a, b) => a.t - b.t);
    let prev = ev[0];
    for (const e of ev) {
      if (e.t <= t) { prev = e; continue; }
      if (e.kind === 'set') break;
      const k = (t - prev.t) / (e.t - prev.t);
      return e.kind === 'exp' ? prev.v * Math.pow(e.v / prev.v, k) : prev.v + (e.v - prev.v) * k;
    }
    return prev.v;
  }
}
const node = (extra = {}) => ({ connect(n) { return n; }, disconnect() {}, start() {}, stop() {}, ...extra });
let ctxRef = null;
let micVoice = null; // (t) => hz or 0, used by the fake microphone
class FakeCtx {
  constructor() { ctxRef = this; this.sampleRate = 48000; this.state = 'running'; this.destination = node(); this.voices = []; }
  get currentTime() { return clock / 1000; }
  resume() { return Promise.resolve(); }
  createPeriodicWave() { return { wave: true }; }
  createOscillator() { const o = node({ frequency: new Param(440), type: 'sine', setPeriodicWave(w) { if (!w) throw new TypeError('no wave'); } }); this.voices.push(o); return o; }
  createGain() { const g = node({ gain: new Param(1) }); return g; }
  createBiquadFilter() { return node({ frequency: new Param(1000), type: 'lowpass' }); }
  createMediaStreamSource() { return node(); }
  createAnalyser() {
    const self = this;
    return node({ fftSize: 2048, smoothingTimeConstant: 0, getFloatTimeDomainData(buf) {
      const t = self.currentTime;
      let hz = 0, amp = 0;
      if (micVoice) { hz = micVoice(t); amp = hz ? 0.3 : 0; }
      else {
        // Demo voice: the sawtooth oscillator and its gain node, found by type.
        const osc = self.voices.find((v) => v.type === 'sawtooth');
        if (osc && self.demoGain) { hz = osc.frequency.at(t); amp = self.demoGain.gain.at(t); }
      }
      for (let i = 0; i < buf.length; i++) {
        const ph = (hz * i / self.sampleRate) % 1;
        buf[i] = amp ? amp * (0.6 * Math.sin(2 * Math.PI * hz * i / self.sampleRate) + 0.4 * (2 * ph - 1)) : 0;
      }
    } });
  }
}
// Capture the demo gain node: the third gain created after the analyser is the voice gain.
// makeVoice() creates: oscillator, filter, gain, ... so the voice gain is two nodes after the oscillator.
for (const k of ['createOscillator', 'createGain', 'createBiquadFilter']) {
  const f = FakeCtx.prototype[k];
  FakeCtx.prototype[k] = function () { const n = f.call(this); (this.order ||= []).push(n); return n; };
}
Object.defineProperty(FakeCtx.prototype, 'demoGain', { get() {
  const i = (this.order || []).findIndex((n) => n.type === 'sawtooth');
  return i >= 0 ? this.order[i + 2] : null;
} });

const rafs = [];
const errors = [];
const ctxGlobals = {
  document: {
    getElementById: el, createElement: () => el('x' + Math.random()), createTextNode: (t) => ({ t }),
    querySelectorAll: () => [], documentElement: {}, title: '', body: {},
  },
  navigator: { language: 'en-US', mediaDevices: { getUserMedia: async () => ({}) } },
  location: { search: '?debug', href: 'https://x.test/sing-note/' },
  window: { AudioContext: FakeCtx, devicePixelRatio: 1 },
  localStorage: { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = v; } },
  requestAnimationFrame: (f) => rafs.push(f),
  performance: { now: () => clock },
  ResizeObserver: class { observe() {} },
  getComputedStyle: () => ({ fontFamily: 'x' }),
  crypto: { getRandomValues: (a) => { a[0] = 12345; return a; } },
  fetch: async () => ({ arrayBuffer: async () => wasmBytes }),
  WebAssembly: { instantiate: WebAssembly.instantiate.bind(WebAssembly) },
  TextEncoder, TextDecoder, URLSearchParams, btoa, atob, Math, Float32Array, Uint8Array, Uint32Array, Promise, console: { ...console, error: (e) => { errors.push(String((e && e.message) || e)); } }, setTimeout, clearTimeout, Object, Error,
};
new Function(...Object.keys(ctxGlobals), src)(...Object.values(ctxGlobals));
const flush = () => new Promise((r) => setTimeout(r, 0));
async function runFrames(ms, until) {
  for (let s = 0; s < ms; s += 16) {
    clock += 16;
    const fs = rafs.splice(0);
    fs.forEach((f) => f(clock));
    if (until && until()) break;
  }
  await flush();
}
let fails = 0;
const check = (ok, msg) => { if (!ok) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };

await flush(); await flush();
// Demo game.
fire('demo');
await flush(); await flush(); await flush();
check(el('intro').hidden, 'demo starts the game');
const seen = [];
for (let i = 0; i < 60 && el('final').hidden; i++) { await runFrames(1000); seen.push(el('phase').textContent + '/' + el('readout').textContent); }
if (el('final').hidden) console.log(seen.join('\n'));
check(!el('final').hidden, 'demo reaches the final screen');
console.log('     demo total', el('total').textContent, '|', el('rank').textContent, '|', el('rounds').children.map((c) => c.children?.[0]?.textContent ?? '').join(' '));
check(parseFloat(el('total').textContent) > 60, 'demo voice scores well');
check(el('share').hidden, 'no challenge link for a demo');

// "Real" game with a fake mic that sings each target with a fixed error.
const errs = [0, 10, -30, 80, 1200 - 1200 + 5];
let round = 0;
micVoice = null;
fire('again'); // in demo this button starts with the mic
await flush(); await flush(); await flush();
check(el('final').hidden && el('intro').hidden, 'mic game starts');
for (round = 0; round < 5; round++) {
  // Read the current target from the big note label.
  await runFrames(20000, () => el('phase').textContent === 'Listen' && el('flash').hidden);
  const name = el('noteName').textContent;
  const L = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const m = name.match(/^([A-G]♯?)(\d)$/);
  const midi = L.indexOf(m[1]) + (+m[2] + 1) * 12;
  const hz = 440 * Math.pow(2, (midi - 69) / 12) * Math.pow(2, errs[round] / 1200) / (round === 4 ? 2 : 1);
  micVoice = null;
  await runFrames(5000, () => el('phase').textContent === 'Sing!');
  const start = clock / 1000;
  micVoice = (t) => (t > start + 0.3 ? hz : 0);
  await runFrames(9000, () => !el('flash').hidden);
  micVoice = null;
}
await runFrames(4000, () => !el('final').hidden);
if (el('final').hidden) console.log('phase', el('phase').textContent, 'readout', el('readout').textContent, 'flash', el('flash').hidden, 'intro', el('intro').hidden, el('err').textContent);
check(!el('final').hidden, 'mic game reaches the final screen');
const chips = el('rounds').children.map((c) => parseInt(c.children[0].textContent, 10));
console.log('     mic total', el('total').textContent, chips.join(' '));
check(chips[0] >= 98 && chips[1] >= 88 && chips[1] <= 95 && chips[2] >= 50 && chips[2] <= 65 && chips[3] <= 20 && chips[4] >= 96, 'round scores follow the sung error (0, 10, -30, 80 cents, octave below +5)');
check(!el('share').hidden && el('bestNote').textContent.length > 0, 'share offered after a real game');
check(JSON.parse(ctxGlobals.localStorage._m['hitthenote.best']) > 0, 'best score saved');
check(errors.length === 0, 'no errors in any frame: ' + [...new Set(errors)].join(' | '));
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
