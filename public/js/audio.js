// All sound is synthesised. Nothing plays before the first tap or key press.
let ctx = null, master, fx, band, noise;
let muted = false, music = true, timer = null, step = 0, nextAt = 0, heat = 0;

export function unlock() {
  if (!ctx) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch { return; }
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    fx = ctx.createGain(); fx.gain.value = 0.9; fx.connect(master);
    band = ctx.createGain(); band.gain.value = music ? 0.32 : 0; band.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export function setMuted(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.02); }
export function setMusic(m) { music = m; if (ctx) band.gain.setTargetAtTime(m ? 0.32 : 0, ctx.currentTime, 0.05); }
export function suspend() { if (ctx) ctx.suspend(); }

function tone(freq, dur, { type = 'triangle', vol = 0.2, to = freq, delay = 0, out = fx, attack = 0.004 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(out);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
function hiss(dur, { freq = 1200, q = 0.8, vol = 0.2, delay = 0, type = 'bandpass', to = freq, out = fx } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  n.buffer = noise; n.loop = true;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t0); f.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  n.connect(f).connect(g).connect(out);
  n.start(t0); n.stop(t0 + dur + 0.02);
}

const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19];
const note = (n) => 220 * 2 ** (n / 12);
export const sfx = {
  tick: () => tone(900, 0.04, { vol: 0.06, type: 'sine' }),
  select: () => tone(520, 0.05, { vol: 0.07, type: 'sine', to: 640 }),
  jump: () => { tone(260, 0.17, { to: 780, vol: 0.16, type: 'sine' }); hiss(0.14, { freq: 700, to: 2400, vol: 0.05 }); },
  land: () => { tone(180, 0.09, { to: 90, vol: 0.25, type: 'sine' }); hiss(0.05, { freq: 500, vol: 0.12 }); },
  walk: () => { tone(190, 0.06, { to: 130, vol: 0.18, type: 'sine' }); tone(210, 0.06, { to: 140, vol: 0.16, type: 'sine', delay: 0.09 }); },
  shove: () => { hiss(0.16, { freq: 400, to: 1500, vol: 0.16 }); tone(120, 0.12, { to: 70, vol: 0.2 }); },
  fire: (type) => {
    if (type === 'needle') tone(1500, 0.12, { to: 500, vol: 0.09, type: 'sawtooth' });
    else if (type === 'scissors') { hiss(0.05, { freq: 4500, q: 3, vol: 0.22 }); hiss(0.05, { freq: 5500, q: 3, vol: 0.2, delay: 0.07 }); }
    else if (type === 'iron') hiss(0.28, { freq: 2600, to: 900, vol: 0.16 });
    else if (type === 'magnet') tone(90, 0.22, { to: 340, vol: 0.1, type: 'square' });
    else tone(150, 0.12, { to: 60, vol: 0.24, type: 'sine' });
  },
  ko: (i) => { const f = note(SCALE[Math.min(i, SCALE.length - 1)] + 12); tone(f, 0.18, { vol: 0.2 }); tone(f * 2, 0.1, { vol: 0.06, type: 'sine' }); hiss(0.08, { freq: 900, vol: 0.14 }); },
  burst: (i) => { hiss(0.32, { freq: 900 + i * 200, to: 120, vol: 0.4, type: 'lowpass' }); tone(110 + i * 25, 0.25, { to: 40, vol: 0.32, type: 'sine' }); },
  combo: (n) => { for (let i = 0; i < n + 1; i++) tone(note(SCALE[Math.min(i + n - 2, 8)] + 12), 0.24, { vol: 0.13, delay: i * 0.055 }); },
  cheer: (n) => { for (let i = 0; i < 5; i++) hiss(0.22, { freq: 900 + i * 320, to: 1500 + i * 300, q: 2.5, vol: 0.07, delay: 0.1 + i * 0.04 }); [12, 16, 19, 24, 28].slice(0, n - 1).forEach((k, i) => tone(note(k + 12), 0.4, { vol: 0.1, type: 'sine', delay: 0.16 + i * 0.07 })); },
  wind: () => hiss(0.4, { freq: 500, to: 1700, q: 1.6, vol: 0.22 }),
  turn: () => { for (let i = 0; i < 4; i++) tone(note([12, 16, 19, 16][i]), 0.09, { vol: 0.08, type: 'square', delay: i * 0.05 }); },
  clang: () => { tone(1250, 0.4, { vol: 0.12, type: 'square', to: 1230 }); tone(1870, 0.3, { vol: 0.08, type: 'sine' }); },
  thrown: () => { tone(300, 0.26, { to: 900, vol: 0.14 }); tone(900, 0.2, { to: 200, vol: 0.12, delay: 0.2 }); },
  hurt: () => { hiss(0.3, { freq: 1800, to: 300, vol: 0.4, q: 0.4 }); tone(240, 0.4, { to: 70, vol: 0.25, type: 'sawtooth' }); },
  drop: (i) => tone(420 - i * 40, 0.1, { to: 150, vol: 0.12, type: 'sine', delay: i * 0.05 + 0.12 }),
  aim: () => tone(330, 0.05, { vol: 0.04, type: 'square' }),
  crown: () => [0, 4, 7, 12].forEach((n, i) => tone(note(n + 12), 0.16, { vol: 0.09, type: 'square', delay: i * 0.05 })),
  jewel: () => [12, 19, 24, 31].forEach((n, i) => tone(note(n), 0.3, { vol: 0.14, type: 'sine', delay: i * 0.06 })),
  clear: () => [0, 7, 12, 15, 19, 24].forEach((n, i) => tone(note(n), 0.34, { vol: 0.14, delay: i * 0.07 })),
  fall: () => tone(700, 0.6, { to: 110, vol: 0.12, type: 'sine' }),
  over: () => [12, 10, 7, 3, 0].forEach((n, i) => tone(note(n) / 2, 0.4, { vol: 0.2, delay: i * 0.13 })),
  goal: () => [7, 12, 16, 19].forEach((n, i) => tone(note(n + 12), 0.3, { vol: 0.1, type: 'sine', delay: i * 0.08 })),
  denied: () => tone(140, 0.09, { vol: 0.12, type: 'square', to: 110 }),
  stitch: () => { hiss(0.04, { freq: 3000, vol: 0.1 }); tone(660, 0.08, { vol: 0.1, delay: 0.04 }); },
};

// A small plucked tune: bass, off-beat chords and a sneaky clarinet that joins in as the run heats up.
const BASS = [0, -5, 0, -5, 3, -2, 3, -2, 5, 0, 5, 0, 7, 2, -5, -1];
const LEAD = [12, null, 15, 14, 12, null, 7, null, 15, null, 19, 17, 15, null, 12, null, 17, null, 20, 19, 17, null, 12, null, 14, 15, 14, 11, 7, null, null, null];
export function setHeat(h) { heat = h; }
export function startMusic() {
  if (!ctx || timer) return;
  nextAt = ctx.currentTime + 0.1; step = 0;
  timer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    if (nextAt < ctx.currentTime - 0.5) nextAt = ctx.currentTime + 0.05;
    while (nextAt < ctx.currentTime + 0.3) {
      const beat = 0.24 - Math.min(heat, 12) * 0.005;
      const delay = Math.max(0, nextAt - ctx.currentTime);
      const bar = Math.floor(step / 4) % 16;
      if (music) {
        if (step % 4 === 0) tone(note(BASS[bar]) / 2, 0.3, { vol: 0.5, delay, out: band });
        if (step % 4 === 2) for (const n of [12, 15, 19]) tone(note(BASS[bar - (bar % 2)] + n), 0.09, { vol: 0.12, delay, out: band });
        const l = LEAD[(step >> 1) % 32];
        if (step % 2 === 0 && l !== null && (step >> 6) % 3 !== 0) tone(note(l), beat * 1.7, { vol: 0.16, delay, type: 'square', out: band, attack: 0.03 });
        if (heat > 3 && step % 2 === 1) hiss(0.03, { freq: 6000, vol: 0.08, delay, out: band });
      }
      nextAt += step % 2 ? beat * 0.8 : beat * 1.2;
      step++;
    }
  }, 90);
}
export function stopMusic() { clearInterval(timer); timer = null; }
