// Hit the Note: a note plays, you sing it back, a face shows how close you are.
// Pitch detection and scoring run in pitch.wasm (src/pitch.cpp); this file
// handles audio, the round flow, drawing, sharing and the challenge link.
// The microphone signal is read only inside this page and never sent anywhere.
{
  const $ = (id) => document.getElementById(id);
  const ru = /^(ru|uk|be|kk)\b/i.test(navigator.language || '');
  const T = ru ? {
    title: 'Попади в ноту', best: 'Рекорд', replay: 'Ещё раз послушать', next: 'Дальше',
    introTitle: 'Звучит нота. Ты поёшь её в ответ.',
    how1: 'Послушай ноту', how2: 'Спой или промычи её и держи', how3: 'Рожица покажет, насколько ты попал',
    start: 'Включить микрофон и начать', privacy: 'Голос обрабатывается прямо на устройстве и никуда не отправляется.',
    askName: 'Как тебя подписать в вызове?', send: 'Отправить', namePh: 'Имя', friend: 'Друг',
    share: 'Вызвать друга', again: 'Новые ноты', rematch: 'Те же ноты ещё раз',
    listen: 'Слушай', sing: 'Пой!', round: 'Нота {r} из {n}',
    spot: 'В точку!', close: 'Очень близко', bitHigh: 'Чуть выше', bitLow: 'Чуть ниже',
    high: 'Выше ноты', low: 'Ниже ноты', none: 'Не слышу тебя',
    liveHigh: 'выше', liveLow: 'ниже', liveOn: 'в ноте', octave: 'на октаву ниже, тоже засчитано', octaveUp: 'на октаву выше, тоже засчитано',
    waiting: 'Пой, я слушаю…', quiet: 'Тихо. Пой громче или ближе к телефону.',
    newBest: 'Новый рекорд!', bestIs: 'Рекорд: {b}%', first: 'Первая попытка. Сможешь чище?',
    win: 'Ты обошёл {n} на {d}!', lose: '{n} впереди на {d}. Реванш?', tie: 'Ничья с {n}!',
    duel: '{n} спел эти 5 нот на {s}%. Сможешь чище?',
    copied: 'Ссылка скопирована', noShare: 'Не получилось скопировать ссылку',
    shareText: 'Я спел 5 нот на {s}%. Те же ноты, твоя очередь:',
    noApi: 'Этот браузер не даёт доступ к микрофону на этой странице. Открой её в Safari или Chrome.',
    denied: 'Доступ к микрофону запрещён. Разреши его в настройках сайта в браузере и нажми кнопку ещё раз.',
    noMic: 'Микрофон не найден. Подключи его и нажми кнопку ещё раз.',
    busy: 'Микрофон занят другим приложением. Закрой его и нажми кнопку ещё раз.',
    failed: 'Не получилось включить микрофон. Нажми кнопку ещё раз.',
    retry: 'Попробовать ещё раз', demo: 'Посмотреть демо без микрофона', demoOn: 'Демо: поёт компьютер', playMic: 'Сыграть с микрофоном',
    ranks: ['Пою в душе', 'Звезда караоке', 'Хорист', 'Солист', 'Абсолютный слух'],
    names: ['До', 'До♯', 'Ре', 'Ре♯', 'Ми', 'Фа', 'Фа♯', 'Соль', 'Соль♯', 'Ля', 'Ля♯', 'Си'],
    cents: 'ц',
  } : {
    title: 'Hit the Note', best: 'Best', replay: 'Hear it again', next: 'Next',
    introTitle: 'A note plays. You sing it back.',
    how1: 'Listen to the note', how2: 'Sing or hum it, and hold it', how3: 'The face shows how close you are',
    start: 'Turn on the mic and start', privacy: 'Your voice is analysed on this device and never sent anywhere.',
    askName: 'Your name for the challenge', send: 'Send', namePh: 'Name', friend: 'A friend',
    share: 'Challenge a friend', again: 'New notes', rematch: 'Same notes again',
    listen: 'Listen', sing: 'Sing!', round: 'Note {r} of {n}',
    spot: 'Spot on!', close: 'So close', bitHigh: 'A little high', bitLow: 'A little low',
    high: 'Too high', low: 'Too low', none: "Didn't hear you",
    liveHigh: 'high', liveLow: 'low', liveOn: 'on the note', octave: 'an octave lower, still counts', octaveUp: 'an octave higher, still counts',
    waiting: 'Sing, I am listening…', quiet: 'Too quiet. Sing louder or closer to the phone.',
    newBest: 'New best!', bestIs: 'Best: {b}%', first: 'First try. Can you sing it cleaner?',
    win: 'You beat {n} by {d}!', lose: '{n} is ahead by {d}. Rematch?', tie: 'A tie with {n}!',
    duel: '{n} sang these 5 notes at {s}%. Can you beat it?',
    copied: 'Link copied', noShare: 'Could not copy the link',
    shareText: 'I sang 5 notes at {s}%. Same notes, your turn:',
    noApi: 'This browser does not allow the microphone on this page. Open it in Safari or Chrome.',
    denied: 'The microphone is blocked. Allow it in the site settings of your browser, then tap the button again.',
    noMic: 'No microphone found. Plug one in and tap the button again.',
    busy: 'Another app is using the microphone. Close it and tap the button again.',
    failed: 'Could not turn on the microphone. Tap the button again.',
    retry: 'Try again', demo: 'Watch a demo without the mic', demoOn: 'Demo: the computer sings', playMic: 'Play with the mic',
    ranks: ['Shower singer', 'Karaoke star', 'Choir voice', 'Lead vocal', 'Perfect pitch'],
    names: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'],
    cents: '¢',
  };
  const LETTERS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const fmt = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
  const pct = (v) => v.toFixed(1);
  if (ru) document.documentElement.lang = 'ru';
  document.title = T.title + (ru ? ': сможешь спеть?' : ': can you sing it back?');
  document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = T[e.dataset.t]; });
  $('name').placeholder = T.namePh;

  const ROUNDS = 5;
  const RANK_AT = [0, 45, 65, 80, 92];
  const rankOf = (s) => { let i = 0; while (i + 1 < RANK_AT.length && s >= RANK_AT[i + 1]) i++; return T.ranks[i]; };

  // ---------- storage (may be missing in private modes) ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('hitthenote.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('hitthenote.' + k, JSON.stringify(v)); } catch { /* ignore */ } },
  };
  let best = store.get('best', 0);
  let plays = store.get('plays', 0);
  const showBest = () => { $('best').textContent = best > 0 ? pct(best) + '%' : '–'; };
  showBest();

  // ---------- seeded notes and the challenge link: ?c=<base64url> ----------
  function mulberry32(a) {
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function notesFor(seed) {
    const rnd = mulberry32(seed);
    const out = [];
    while (out.length < ROUNDS) {
      const m = 55 + Math.floor(rnd() * 13); // G3 .. G4
      if (out.length && Math.abs(m - out[out.length - 1]) < 2) continue;
      out.push(m);
    }
    return out;
  }
  const newSeed = () => (crypto.getRandomValues(new Uint32Array(1))[0] >>> 0);
  const b64 = {
    enc(bytes) { let s = ''; bytes.forEach((b) => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
    dec(str) { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, (c) => c.charCodeAt(0)); },
  };
  function encodeChallenge(seed, score, name) {
    const nb = new TextEncoder().encode(name).slice(0, 32);
    const v = Math.round(score * 10);
    return b64.enc([1, seed >>> 24, (seed >>> 16) & 255, (seed >>> 8) & 255, seed & 255, v >> 8, v & 255, nb.length, ...nb]);
  }
  function decodeChallenge(str) {
    try {
      const b = b64.dec(str);
      if (b[0] !== 1 || b.length < 8) return null;
      const seed = ((b[1] << 24) | (b[2] << 16) | (b[3] << 8) | b[4]) >>> 0;
      const score = ((b[5] << 8) | b[6]) / 10;
      const name = new TextDecoder().decode(b.slice(8, 8 + b[7])).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24);
      if (!(score >= 0 && score <= 100)) return null;
      return { seed, score, name: name || T.friend };
    } catch { return null; }
  }
  const challenge = decodeChallenge(new URLSearchParams(location.search).get('c') || '');
  if (challenge) {
    $('duel').textContent = fmt(T.duel, { n: challenge.name, s: pct(challenge.score) });
    $('duel').hidden = false;
  }

  // ---------- wasm ----------
  let W = null;
  const wasmReady = (async () => {
    const res = fetch('pitch.wasm?v=2');
    const { instance } = WebAssembly.instantiateStreaming
      ? await WebAssembly.instantiateStreaming(res, {}).catch(async () => WebAssembly.instantiate(await (await fetch('pitch.wasm?v=2')).arrayBuffer(), {}))
      : await WebAssembly.instantiate(await (await res).arrayBuffer(), {});
    W = instance.exports;
  })();

  // ---------- audio ----------
  let ctx = null, analyser = null, frame = null, stream = null, wave = null, micSrc = null, voice = null;
  function makeAnalyser() {
    if (analyser) return;
    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0;
    frame = new Float32Array(analyser.fftSize);
  }
  // Demo mode: a synthetic voice, fed only to the analyser (never to the
  // speakers), that slides onto each note with a little vibrato.
  function makeVoice() {
    if (voice) return;
    const osc = ctx.createOscillator(), lp = ctx.createBiquadFilter(), gain = ctx.createGain();
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    osc.type = 'sawtooth'; lp.type = 'lowpass'; lp.frequency.value = 1600;
    gain.gain.value = 0; lfo.frequency.value = 5.5; depth.gain.value = 0;
    lfo.connect(depth).connect(osc.frequency);
    osc.connect(lp).connect(gain).connect(analyser);
    osc.start(); lfo.start();
    voice = { osc, gain, depth };
  }
  function demoSing(midi, round) {
    const t = ctx.currentTime;
    const rnd = mulberry32(G.seed + round * 977);
    const errs = [6, -14, 3, 38, -9];
    const target = hzOf(midi) / (round === 2 ? 2 : 1); // one round sung an octave lower
    const from = target * Math.pow(2, ((rnd() < 0.5 ? -1 : 1) * (150 + rnd() * 120)) / 1200);
    const to = target * Math.pow(2, (errs[round % errs.length] + (rnd() - 0.5) * 6) / 1200);
    voice.osc.frequency.cancelScheduledValues(t);
    voice.osc.frequency.setValueAtTime(from, t + 0.35);
    voice.osc.frequency.exponentialRampToValueAtTime(to, t + 1.1);
    voice.depth.gain.setValueAtTime(to * 0.006, t);
    voice.gain.gain.cancelScheduledValues(t);
    voice.gain.gain.setValueAtTime(0, t);
    voice.gain.gain.setValueAtTime(0.35, t + 0.35);
  }
  function demoHush() { if (voice) { voice.gain.gain.cancelScheduledValues(ctx.currentTime); voice.gain.gain.setValueAtTime(0, ctx.currentTime); } }
  async function startAudio(demo) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw Object.assign(new Error('noApi'), { name: 'NoApi' });
    if (!ctx) ctx = new AC();
    if (ctx.state !== 'running') await ctx.resume().catch(() => {});
    makeAnalyser();
    if (!wave) {
      const re = new Float32Array([0, 1, 0.42, 0.22, 0.12, 0.07, 0.04]);
      wave = ctx.createPeriodicWave(re.map(() => 0), re);
    }
    if (demo) {
      if (micSrc) micSrc.disconnect();
      makeVoice();
      return;
    }
    demoHush();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('noApi'), { name: 'NoApi' });
    if (!stream) {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      micSrc = ctx.createMediaStreamSource(stream);
    }
    micSrc.connect(analyser);
    if (ctx.state !== 'running') await ctx.resume().catch(() => {});
  }
  const hzOf = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function playNote(midi, dur) {
    const t = ctx.currentTime + 0.03;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.setPeriodicWave(wave);
    o.frequency.value = hzOf(midi);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.35);
    g.gain.setValueAtTime(0.16, t + dur - 0.15);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  function chime(good) {
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    const notes = good ? [79, 84, 88] : [67, 64];
    notes.forEach((m, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = hzOf(m);
      const s = t + i * 0.08;
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(0.12, s + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, s + 0.35);
      o.connect(g).connect(ctx.destination);
      o.start(s); o.stop(s + 0.4);
    });
  }

  // ---------- game state ----------
  const G = {
    phase: 'intro', demo: false, seed: 0, notes: [], round: 0, results: [],
    phaseAt: 0, listenUntil: 0, singStart: 0, voicedMs: 0, cents: [], fps: 60,
    lastT: 0, recent: [], trail: [], live: null, quietMs: 0, octaveHint: 0, flashUntil: 0, sharedName: store.get('name', ''),
  };
  const LISTEN_MS = 1500, SING_MAX_MS = 6000, VOICED_TARGET_MS = 2200, WINDOW_MS = 900;

  const dots = $('dots');
  for (let i = 0; i < ROUNDS; i++) dots.appendChild(document.createElement('li'));
  function paintDots() {
    [...dots.children].forEach((li, i) => {
      li.className = i < G.results.length ? (G.results[i].score >= 50 ? 'done' : 'miss') : (i === G.round && G.phase !== 'final' && G.phase !== 'intro' ? 'on' : '');
    });
  }
  function noteLabel(m) {
    const pc = m % 12, oct = Math.floor(m / 12) - 1;
    return { main: LETTERS[pc] + oct, alt: ru ? T.names[pc] : '' };
  }

  function newGame(seed, demo) {
    G.demo = !!demo;
    G.seed = seed >>> 0;
    G.notes = notesFor(G.seed);
    G.round = 0;
    G.results = [];
    $('final').hidden = true;
    $('intro').hidden = true;
    startRound();
  }
  function startRound() {
    const m = G.notes[G.round];
    const l = noteLabel(m);
    $('noteName').textContent = l.main;
    $('noteAlt').textContent = l.alt;
    $('flash').hidden = true;
    G.phase = 'listen';
    G.phaseAt = performance.now();
    G.listenUntil = G.phaseAt + LISTEN_MS + 250;
    G.trail = [];
    G.live = null;
    G.recent = [];
    G.octaveHint = 0;
    $('phase').textContent = T.listen;
    setReadout(fmt(T.round, { r: G.round + 1, n: ROUNDS }), '');
    $('replay').hidden = true;
    $('skip').hidden = true;
    paintDots();
    playNote(m, LISTEN_MS / 1000);
  }
  function startSing() {
    G.phase = 'sing';
    G.singStart = performance.now();
    G.voicedMs = 0;
    G.quietMs = 0;
    G.cents = [];
    $('phase').textContent = G.demo ? T.demoOn : T.sing;
    setReadout(T.waiting, '');
    $('replay').hidden = G.demo;
    if (G.demo) demoSing(G.notes[G.round], G.round);
  }
  function replay() {
    if (G.phase !== 'sing') return;
    G.phase = 'listen';
    G.phaseAt = performance.now();
    G.listenUntil = G.phaseAt + LISTEN_MS + 250;
    G.live = null;
    G.recent = [];
    $('phase').textContent = T.listen;
    $('replay').hidden = true;
    playNote(G.notes[G.round], LISTEN_MS / 1000);
  }
  function endRound() {
    const n = Math.min(G.cents.length, W.max_cents());
    new Float32Array(W.memory.buffer, W.cents_ptr(), n).set(G.cents.slice(0, n));
    const win = Math.max(4, Math.round(WINDOW_MS / 1000 * G.fps));
    const score = W.score_take(n, win);
    const abs = W.take_mean_abs(), signed = W.take_mean_signed();
    const r = { midi: G.notes[G.round], score, abs, signed, heard: n > 0 };
    G.results.push(r);
    G.phase = 'result';
    G.phaseAt = performance.now();
    if (G.demo) demoHush();
    $('replay').hidden = true;
    $('phase').textContent = '';
    let word;
    if (!r.heard) word = T.none;
    else if (abs < 8) word = T.spot;
    else if (abs < 20) word = T.close;
    else if (abs < 45) word = signed > 0 ? T.bitHigh : T.bitLow;
    else word = signed > 0 ? T.high : T.low;
    $('flashScore').textContent = Math.round(score);
    $('flashWord').textContent = word;
    $('flash').hidden = false;
    setReadout(r.heard ? `${signed >= 0 ? '+' : '−'}${Math.round(Math.abs(signed))} ${T.cents}` : '', score >= 50 ? 'good' : 'off');
    if (score >= 90) burst();
    chime(score >= 50);
    paintDots();
    $('skip').hidden = false;
    G.nextAt = performance.now() + 2200;
  }
  function next() {
    if (G.phase !== 'result') return;
    G.round++;
    if (G.round >= ROUNDS) showFinal(); else startRound();
  }
  function showFinal() {
    G.phase = 'final';
    $('skip').hidden = true;
    $('flash').hidden = true;
    const total = G.results.reduce((a, r) => a + r.score, 0) / ROUNDS;
    G.total = total;
    if (!G.demo) { plays++; store.set('plays', plays); }
    $('total').textContent = pct(total);
    $('rank').textContent = rankOf(total);
    const ul = $('rounds');
    ul.textContent = '';
    G.results.forEach((r) => {
      const li = document.createElement('li');
      const b = document.createElement('b');
      b.textContent = Math.round(r.score) + '%';
      li.append(b, document.createTextNode(noteLabel(r.midi).main));
      ul.appendChild(li);
    });
    let msg;
    if (G.demo) msg = T.demoOn;
    else if (total > best) { msg = best > 0 ? T.newBest : T.first; best = total; store.set('best', best); showBest(); }
    else msg = fmt(T.bestIs, { b: pct(best) });
    const dr = $('duelResult');
    if (challenge && G.seed === challenge.seed && !G.demo) {
      const d = total - challenge.score;
      const dTxt = Math.abs(d).toFixed(1) + '%';
      dr.textContent = Math.abs(d) < 0.05 ? fmt(T.tie, { n: challenge.name }) : d > 0 ? fmt(T.win, { n: challenge.name, d: dTxt }) : fmt(T.lose, { n: challenge.name, d: dTxt });
      dr.hidden = false;
    } else dr.hidden = true;
    $('bestNote').textContent = msg;
    $('rematch').hidden = G.demo;
    $('share').hidden = G.demo;
    $('again').textContent = G.demo ? T.playMic : T.again;
    $('ask').hidden = true;
    $('final').hidden = false;
    paintDots();
    $('phase').textContent = '';
    setReadout('', '');
  }

  function setReadout(text, cls) {
    const el = $('readout');
    el.textContent = text || '\u00a0';
    el.className = 'readout' + (cls ? ' ' + cls : '');
  }

  // ---------- per-frame listening ----------
  const median3 = (a) => { const s = a.slice(-3).sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  function listen(now, dt) {
    if (!analyser || !W) return;
    const blocked = G.phase === 'listen' || now < G.listenUntil;
    analyser.getFloatTimeDomainData(frame);
    new Float32Array(W.memory.buffer, W.input_ptr(), frame.length).set(frame);
    const hz = W.detect(frame.length, ctx.sampleRate);
    const voiced = hz > 0 && W.last_clarity() > 0.82;
    if (blocked) return;
    const target = hzOf(G.notes[G.round] ?? 60);
    if (voiced) {
      G.recent.push(hz);
      if (G.recent.length > 5) G.recent.shift();
      const f = median3(G.recent);
      const raw = 1200 * Math.log2(f / target);
      let c = raw;
      while (c >= 600) c -= 1200;
      while (c < -600) c += 1200;
      G.live = c;
      G.octaveHint = raw < -600 ? -1 : raw >= 600 ? 1 : 0;
      if (G.phase === 'sing') {
        G.cents.push(raw);
        G.voicedMs += dt;
        G.quietMs = 0;
      }
    } else {
      G.recent = [];
      G.live = null;
      if (G.phase === 'sing') G.quietMs += W.last_rms() > 0.004 && W.last_rms() < 0.008 ? dt : 0;
    }
    if (G.phase === 'sing') {
      if (G.live != null) {
        const a = Math.abs(G.live);
        const dir = a < 12 ? T.liveOn : G.live > 0 ? T.liveHigh : T.liveLow;
        let txt = `${G.live >= 0 ? '+' : '−'}${Math.round(a)} ${T.cents} · ${dir}`;
        if (G.octaveHint) txt += ` · ${G.octaveHint < 0 ? T.octave : T.octaveUp}`;
        setReadout(txt, a < 25 ? 'good' : a > 80 ? 'off' : '');
      } else if (G.quietMs > 700) setReadout(T.quiet, '');
      const elapsed = now - G.singStart;
      if (G.voicedMs >= VOICED_TARGET_MS || elapsed >= SING_MAX_MS) endRound();
    }
  }

  // ---------- drawing ----------
  const cv = $('view');
  const g2 = cv.getContext('2d');
  let cw = 0, ch = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const r = cv.getBoundingClientRect();
    cw = r.width; ch = r.height;
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
  }
  new ResizeObserver(resize).observe(cv);
  resize();
  const SPAN = 450; // cents shown above and below the target
  const yOf = (c) => ch / 2 - (Math.max(-SPAN, Math.min(SPAN, c)) / SPAN) * (ch / 2 - 34);
  const lerp = (a, b, t) => a + (b - a) * t;
  function mix(c1, c2, t) {
    return `rgb(${Math.round(lerp(c1[0], c2[0], t))},${Math.round(lerp(c1[1], c2[1], t))},${Math.round(lerp(c1[2], c2[2], t))})`;
  }
  const PINK = [255, 92, 138], SUN = [255, 225, 77], MINT = [77, 255, 195];
  const colorFor = (a) => (a < 50 ? mix(MINT, SUN, a / 50) : mix(SUN, PINK, Math.min(1, (a - 50) / 150)));

  let parts = [];
  function burst() {
    const x = cw * 0.72, y = ch / 2;
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2, s = 120 + Math.random() * 380;
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, life: 1, c: [PINK, SUN, MINT][i % 3], r: 3 + Math.random() * 4 });
    }
  }

  function drawFace(x, y, r, a, t) {
    // a: cents away (absolute) or null when silent.
    const silent = a == null;
    const good = silent ? 0.5 : Math.max(0, 1 - a / 120);
    const wob = silent ? 0 : Math.min(1, a / 200) * Math.sin(t / 45) * 0.12;
    g2.save();
    g2.translate(x, y);
    g2.rotate(wob);
    const body = silent ? 'rgb(198,208,255)' : colorFor(a);
    g2.shadowColor = body;
    g2.shadowBlur = silent ? 0 : 26 * good + 6;
    g2.fillStyle = body;
    g2.beginPath(); g2.arc(0, 0, r, 0, Math.PI * 2); g2.fill();
    g2.shadowBlur = 0;
    const ink = '#162a9c';
    g2.strokeStyle = ink; g2.fillStyle = ink; g2.lineCap = 'round'; g2.lineWidth = r * 0.11;
    const ex = r * 0.36, ey = -r * 0.18;
    if (!silent && a < 12) {
      // Delighted: closed arcs for eyes.
      [-1, 1].forEach((s) => { g2.beginPath(); g2.arc(s * ex, ey + r * 0.06, r * 0.16, Math.PI * 1.1, Math.PI * 1.9); g2.stroke(); });
    } else {
      const squint = silent ? 1 : Math.max(0.35, 1 - Math.min(1, a / 250) * 0.65);
      const blink = (Math.floor(t / 2600) % 3 === 0 && (t % 2600) < 120) ? 0.1 : 1;
      [-1, 1].forEach((s) => { g2.beginPath(); g2.ellipse(s * ex, ey, r * 0.1, r * 0.14 * squint * blink, 0, 0, Math.PI * 2); g2.fill(); });
      if (!silent && a > 90) {
        // Worried brows that tilt with the error.
        [-1, 1].forEach((s) => { g2.beginPath(); g2.moveTo(s * (ex - r * 0.16), ey - r * 0.3 + r * 0.08); g2.lineTo(s * (ex + r * 0.12), ey - r * 0.3 - r * 0.04); g2.stroke(); });
      }
    }
    const my = r * 0.32;
    if (silent) {
      g2.beginPath(); g2.moveTo(-r * 0.22, my); g2.lineTo(r * 0.22, my); g2.stroke();
    } else if (a > 160) {
      // Shocked "O".
      g2.beginPath(); g2.ellipse(0, my, r * 0.16, r * 0.2 + Math.sin(t / 70) * r * 0.03, 0, 0, Math.PI * 2); g2.fill();
    } else {
      const smile = (1 - a / 80) * r * 0.32; // positive: smile, negative: frown
      g2.beginPath(); g2.moveTo(-r * 0.32, my); g2.quadraticCurveTo(0, my + smile, r * 0.32, my); g2.stroke();
      if (a < 25) {
        g2.fillStyle = 'rgba(255,92,138,.55)';
        [-1, 1].forEach((s) => { g2.beginPath(); g2.arc(s * r * 0.6, r * 0.14, r * 0.13, 0, Math.PI * 2); g2.fill(); });
      }
    }
    g2.restore();
  }

  function draw(now, dt) {
    g2.setTransform(dpr, 0, 0, dpr, 0, 0);
    g2.clearRect(0, 0, cw, ch);
    const mid = ch / 2;
    const xNow = cw * 0.72;
    // Semitone grid.
    g2.lineWidth = 1;
    for (let c = -400; c <= 400; c += 100) {
      if (!c) continue;
      g2.strokeStyle = 'rgba(255,255,255,.07)';
      g2.beginPath(); g2.moveTo(0, yOf(c)); g2.lineTo(cw, yOf(c)); g2.stroke();
    }
    g2.fillStyle = 'rgba(255,255,255,.28)';
    g2.font = '600 12px ' + getComputedStyle(document.body).fontFamily;
    g2.textAlign = 'left';
    g2.fillText(ru ? 'выше' : 'higher', 12, 22);
    g2.fillText(ru ? 'ниже' : 'lower', 12, ch - 12);
    // Target band and line.
    const band = yOf(-25) - yOf(25);
    const listening = G.phase === 'listen';
    const pulse = listening ? 0.5 + 0.5 * Math.sin(now / 120) : 0;
    g2.fillStyle = `rgba(77,255,195,${0.14 + pulse * 0.16})`;
    g2.fillRect(0, mid - band / 2, cw, band);
    g2.strokeStyle = 'rgba(77,255,195,.9)';
    g2.setLineDash([8, 8]);
    g2.lineWidth = 2;
    g2.beginPath(); g2.moveTo(0, mid); g2.lineTo(cw, mid); g2.stroke();
    g2.setLineDash([]);
    if (listening) {
      const k = ((now - G.phaseAt) % 700) / 700;
      g2.strokeStyle = `rgba(255,225,77,${1 - k})`;
      g2.lineWidth = 3;
      g2.beginPath(); g2.arc(xNow, mid, 20 + k * 70, 0, Math.PI * 2); g2.stroke();
    }

    // Trail of the sung pitch, scrolling left.
    if (G.phase === 'sing' || G.phase === 'result') {
      if (G.phase === 'sing') G.trail.push({ t: now, c: G.live });
      const speed = cw * 0.24; // px per second
      while (G.trail.length && (now - G.trail[0].t) / 1000 * speed > xNow + 20) G.trail.shift();
      const tEnd = G.phase === 'sing' ? now : (G.trail.length ? G.trail[G.trail.length - 1].t : now);
      g2.lineWidth = 6; g2.lineCap = 'round'; g2.lineJoin = 'round';
      let prev = null;
      for (const p of G.trail) {
        if (p.c == null) { prev = null; continue; }
        const x = xNow - (tEnd - p.t) / 1000 * speed, y = yOf(p.c);
        if (prev) {
          g2.strokeStyle = colorFor(Math.abs(p.c));
          g2.beginPath(); g2.moveTo(prev.x, prev.y); g2.lineTo(x, y); g2.stroke();
        }
        prev = { x, y };
      }
    }
    // The face rides on the current pitch.
    const r = Math.max(26, Math.min(44, ch * 0.11));
    const showC = G.phase === 'sing' ? G.live : null;
    const fy = showC == null ? mid : yOf(showC);
    G.faceY = G.faceY == null ? fy : lerp(G.faceY, fy, Math.min(1, dt / 60));
    if (G.phase !== 'result') drawFace(xNow, G.faceY, r, showC == null ? null : Math.abs(showC), now);
    else {
      const last = G.results[G.results.length - 1];
      drawFace(xNow, mid, r, last && last.heard ? last.abs : 300, now);
    }
    if (showC != null && Math.abs(showC) > SPAN) {
      g2.fillStyle = 'rgba(255,92,138,.9)';
      const up = showC > 0, y = up ? 10 : ch - 10;
      g2.beginPath(); g2.moveTo(xNow - 10, y + (up ? 12 : -12)); g2.lineTo(xNow + 10, y + (up ? 12 : -12)); g2.lineTo(xNow, y); g2.fill();
    }
    // Progress of the take.
    if (G.phase === 'sing') {
      const k = Math.min(1, G.voicedMs / VOICED_TARGET_MS);
      g2.fillStyle = 'rgba(255,255,255,.12)'; g2.fillRect(16, ch - 6, cw - 32, 3);
      g2.fillStyle = '#ffe14d'; g2.fillRect(16, ch - 6, (cw - 32) * k, 3);
    }
    // Confetti.
    if (parts.length) {
      const s = dt / 1000;
      parts = parts.filter((p) => (p.life -= s * 0.8) > 0);
      for (const p of parts) {
        p.vy += 600 * s; p.x += p.vx * s; p.y += p.vy * s;
        g2.globalAlpha = Math.max(0, p.life);
        g2.fillStyle = `rgb(${p.c})`;
        g2.fillRect(p.x, p.y, p.r, p.r);
      }
      g2.globalAlpha = 1;
    }
  }

  // One failing frame must not stop the game loop, so each frame is guarded.
  const debug = /[?&]debug\b/.test(location.search);
  let lastErr = '';
  function tick(now) {
    requestAnimationFrame(tick);
    try { step(now); } catch (e) {
      const msg = (e && e.message) || String(e);
      if (msg !== lastErr) { lastErr = msg; console.error(e); if (debug) setReadout('Error: ' + msg, 'off'); }
    }
  }
  function step(now) {
    const dt = G.lastT ? Math.min(100, now - G.lastT) : 16;
    G.lastT = now;
    G.fps = lerp(G.fps, 1000 / Math.max(4, dt), 0.05);
    if (G.phase === 'listen' && now - G.phaseAt >= LISTEN_MS) startSing();
    if (G.phase === 'sing' || G.phase === 'listen') listen(now, dt);
    if (G.phase === 'result' && now >= G.nextAt) next();
    draw(now, dt);
  }
  requestAnimationFrame(tick);

  // ---------- buttons ----------
  async function begin(seed, demo) {
    // Create and resume the audio context inside the tap itself, before any
    // await, so mobile browsers count it as started by the user.
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!ctx && AC) ctx = new AC();
      if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch { /* reported below by startAudio */ }
    const err = $('err');
    err.hidden = true;
    $('start').disabled = true;
    try {
      await wasmReady;
      await startAudio(demo);
      newGame(seed, demo);
    } catch (e) {
      const n = e && e.name;
      err.textContent = n === 'NoApi' ? T.noApi : (n === 'NotAllowedError' || n === 'SecurityError') ? T.denied
        : (n === 'NotFoundError' || n === 'OverconstrainedError') ? T.noMic : n === 'NotReadableError' ? T.busy : T.failed;
      err.hidden = false;
      $('start').textContent = T.retry;
      $('demo').hidden = false;
      $('intro').hidden = false;
      $('final').hidden = true;
    } finally {
      $('start').disabled = false;
    }
  }
  $('start').addEventListener('click', () => begin(challenge ? challenge.seed : newSeed()));
  $('again').addEventListener('click', () => begin(G.demo && challenge ? challenge.seed : newSeed()));
  $('demo').addEventListener('click', () => begin(challenge ? challenge.seed : newSeed(), true));
  $('rematch').addEventListener('click', () => begin(G.seed));
  $('replay').addEventListener('click', replay);
  $('skip').addEventListener('click', next);

  function toast(msg) {
    const t = $('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 2200);
  }
  function shareUrl(name) {
    const base = location.href.split(/[?#]/)[0];
    return base + '?c=' + encodeChallenge(G.seed, G.total, name);
  }
  async function doShare(name) {
    const url = shareUrl(name);
    const text = fmt(T.shareText, { s: pct(G.total) });
    try {
      if (navigator.share) { await navigator.share({ title: T.title, text, url }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text + ' ' + url); toast(T.copied); }
    catch { toast(T.noShare); }
  }
  $('share').addEventListener('click', () => {
    if (!G.sharedName) { $('ask').hidden = false; $('name').focus(); return; }
    doShare(G.sharedName);
  });
  $('ask').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = $('name').value.trim().slice(0, 24);
    G.sharedName = n || T.friend;
    if (n) store.set('name', n);
    $('ask').hidden = true;
    doShare(G.sharedName);
  });
}
