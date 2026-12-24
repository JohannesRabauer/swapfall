// Draws a game state on a canvas and plays event lists as quick slapstick.
// It never decides anything: rules live in game.js.
import { N, CELLS, rowOf, colOf, dangerCells, hatOn, jumpTargets, walkCells, dollById, floorConfig, RING, WINDS } from './game.js';
import * as A from './art.js';
import { sfx } from './audio.js';

const ease = (k) => 1 - (1 - k) ** 3;
const PACE = 1.5; // normal playback; a tap during it fast-forwards
const back = (k) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
const lerp = (a, b, k) => a + (b - a) * k;

export class Stage {
  constructor(canvas, { quiet = false, reduced = () => false, words = () => '', zoom = 1 } = {}) {
    Object.assign(this, { canvas, g: canvas.getContext('2d'), quiet, reduced, words, zoom });
    this.dolls = new Map(); this.hats = []; this.bits = []; this.pops = []; this.shots = [];
    this.s = null; this.gen = 0; this.speed = PACE; this.busy = false; this.time = 0; this.shake = 0; this.freeze = 0;
    this.showMoves = true; this.choice = null; this.info = null; this.drop = null; this.markFade = 1; this.live = true; this.flash = 0; this.punch = 0; this.joy = 0;
    this.tweens = new Set(); this.last = 0;
    this.loop = (now) => { if (!this.live) return; this.frame(now); requestAnimationFrame(this.loop); };
    requestAnimationFrame(this.loop);
  }
  destroy() { this.live = false; this.gen++; for (const t of this.tweens) t.done(); this.tweens.clear(); }
  sound(name, ...a) { if (!this.quiet) sfx[name]?.(...a); }

  resize() {
    const box = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 2.5);
    const u = Math.max(12, Math.floor(Math.min(box.width / 7.36, box.height / 7.9, 104)));
    const w = u * 7.36, h = u * 7.9;
    if (this.u === u && this.dpr === dpr) return;
    this.u = u; this.dpr = dpr;
    this.canvas.style.width = `${w}px`; this.canvas.style.height = `${h}px`;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.ox = 0.18 * u; this.oy = 0.72 * u; this.cache = null;
  }
  cellAt(clientX, clientY) {
    const b = this.canvas.getBoundingClientRect();
    const c = Math.floor((clientX - b.left - this.ox) / this.u), r = Math.floor((clientY - b.top - this.oy) / this.u);
    return r < 0 || c < 0 || r >= N || c >= N ? -1 : r * N + c;
  }

  // ---------- syncing ----------
  set(s) {
    this.gen++; for (const t of this.tweens) t.done(); this.tweens.clear();
    this.busy = false; this.shots = []; this.pops = []; this.bits = []; this.trail = this.ring = this.boom = null; this.drop = null; this.markFade = 1; this.speed = PACE; this.freeze = 0;
    this.sync(s);
  }
  sync(s) {
    const cloth = s.mode === 'duel' ? 1 : (s.floor - 1) % A.CLOTHS.length;
    if (this.cloth !== cloth || !this.s || this.s.floor !== s.floor || this.wallKey !== `${s.walls}|${s.holes}`) { this.cloth = cloth; this.cache = null; this.wallKey = `${s.walls}|${s.holes}`; }
    this.s = s;
    const seen = new Set();
    for (const d of s.dolls) {
      seen.add(d.id);
      const v = this.dolls.get(d.id) || this.visual(d);
      Object.assign(v, { x: colOf(d.cell), y: rowOf(d.cell), z: 0, rot: 0, sx: 1, sy: 1, alpha: 1, type: d.type, armor: d.armor, lit: d.lit, dizzy: d.dizzy > 0, doze: d.doze, aiming: !!d.atk, patience: d.patience, dead: false, gasp: 0, gift: !!d.gift });
      this.dolls.set(d.id, v);
    }
    for (const id of [...this.dolls.keys()]) if (!seen.has(id)) this.dolls.delete(id);
    this.hats = s.hats.map((h, i) => Object.assign(this.hats[i] || { sq: 1 }, { on: h.on, x: colOf(h.cell), y: rowOf(h.cell), z: 0, rot: 0, air: false, kind: h.kind, trims: h.trims, lost: h.max - h.stitches, dizzy: false, gone: false }));
    this.crown = s.crown && s.crown.on !== null ? { on: s.crown.on, jewels: s.crown.jewels, z: 0 } : null;
    this.marks = s.phase === 'play' ? dangerCells(s) : new Set(); this.wind = s.room === 'draft' ? s.wind : -1;
    this.moves = s.phase === 'play' ? { jumps: jumpTargets(s), walks: s.hats[s.active].on !== null ? walkCells(s, dollById(s, s.hats[s.active].on)) : [] } : { jumps: [], walks: [] };
  }
  visual(d) { return { id: d.id, x: colOf(d.cell), y: rowOf(d.cell), z: 0, rot: 0, sx: 1, sy: 1, alpha: 1, phase: (d.id * 1.7) % 6, type: d.type }; }

  // ---------- time ----------
  tween(ms, fn) {
    if (globalThis.document?.hidden || !this.live) { fn(1); return Promise.resolve(); }
    return new Promise((resolve) => {
      const t = { k: 0, ms, fn, done: () => { this.tweens.delete(t); resolve(); } };
      this.tweens.add(t); fn(0);
    });
  }
  hurry() { this.speed = 7; }
  frame(now) {
    const raw = Math.min(60, now - (this.last || now)); this.last = now;
    let dt = raw * this.speed;
    this.time += raw / 1000;
    if (this.freeze > 0) { this.freeze -= dt; dt = 0; }
    for (const t of [...this.tweens]) { t.k = Math.min(1, t.k + dt / t.ms); t.fn(t.k); if (t.k >= 1) t.done(); }
    const sec = dt / 1000;
    for (const b of this.bits) { b.x += b.vx * sec; b.y += b.vy * sec; b.vy += b.grav * sec; b.rot += b.vr * sec; b.life -= sec; }
    this.bits = this.bits.filter((b) => b.life > 0);
    for (const p of this.pops) p.age += raw / 1000;
    this.pops = this.pops.filter((p) => p.age < p.life);
    this.shake = Math.max(0, this.shake - raw / 350); this.flash = Math.max(0, this.flash - raw / 400); this.punch = Math.max(0, this.punch - raw / 420); this.joy = Math.max(0, this.joy - raw / 900);
    if (this.u && this.s) this.draw();
  }

  puff(x, y, n, colors = ['#fffdf4', '#f1ead6', '#e6dcc0'], power = 1) {
    if (this.reduced()) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, v = (1 + Math.random() * 3) * power;
      this.bits.push({ x, y: y - 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.6 * power, grav: 7, rot: a, vr: (Math.random() - 0.5) * 14, life: 0.45 + Math.random() * 0.5, r: 0.04 + Math.random() * 0.075, color: colors[i % colors.length], kind: i % 5 === 0 ? 'thread' : 'fluff' });
    }
  }
  confetti(n) {
    if (this.reduced()) return;
    for (let i = 0; i < n; i++) this.bits.push({ x: Math.random() * 7 - 0.5, y: -0.9 - Math.random() * 1.6, vx: (Math.random() - 0.5) * 1.4, vy: 1.6 + Math.random() * 2, grav: 2.2, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16, life: 1.3 + Math.random() * 0.8, r: 0.07 + Math.random() * 0.05, color: ['#c8324f', '#f5c13d', '#3f63c8', '#2f8f87', '#fff6e0'][i % 5], kind: 'strip' });
  }
  pop(text, x, y, size = 0.6, color = A.CREAM, life = 0.95) { this.pops.push({ text, x: Math.max(1.1, Math.min(5.9, x)), y: Math.max(0.2, y), size, color, age: 0, life }); }

  // ---------- playing events ----------
  async play(ev, next) {
    const gen = ++this.gen;
    const ok = () => this.gen === gen && this.live;
    this.busy = true; this.choice = null; this.info = null;
    const calm = this.reduced();
    let kos = 0, falling = null;
    for (let i = 0; i < ev.length && ok(); i++) {
      const e = ev[i];
      switch (e.t) {
        case 'jump': await this.doJump(e); break;
        case 'walk': {
          const v = this.dolls.get(e.id); this.sound('walk');
          await this.tween(150, (k) => { this.put(v, lerp(colOf(e.from), colOf(e.to), ease(k)), lerp(rowOf(e.from), rowOf(e.to), ease(k))); v.z = Math.abs(Math.sin(k * Math.PI * 2)) * 0.12; v.rot = Math.sin(k * 12.5) * 0.08; });
          v.rot = 0; break;
        }
        case 'wait': await this.tween(90, () => {}); break;
        case 'shift': {
          this.sound('shove');
          const list = e.moved.map((m) => ({ v: this.dolls.get(m.id), to: m.to, m })).filter((m) => m.v).map((m) => ({ ...m, x: m.v.x, y: m.v.y }));
          this.ring = { x: colOf(e.center), y: rowOf(e.center), k: 0, inward: e.inward };
          await this.tween(150, (k) => { if (this.ring) this.ring.k = k; for (const m of list) { const still = colOf(m.to) === m.x && rowOf(m.to) === m.y; if (still) m.v.rot = Math.sin(k * 12) * 0.15; else this.put(m.v, lerp(m.x, colOf(m.to), back(k)), lerp(m.y, rowOf(m.to), back(k))); } });
          this.ring = null; for (const m of list) m.v.rot = 0; break;
        }
        case 'drift': {
          this.sound(e.wind === undefined ? 'turn' : 'wind');
          const list = e.moved.map((m) => ({ v: this.dolls.get(m.id), to: m.to })).filter((m) => m.v).map((m) => ({ ...m, x: m.v.x, y: m.v.y }));
          const loose = (e.hats || []).map((c, i) => ({ h: this.hats[i], c })).filter((o) => o.h && o.h.on === null).map((o) => ({ ...o, x: o.h.x, y: o.h.y }));
          this.gust = e.wind; this.markFade = 1;
          await this.tween(230, (k) => { this.spin = e.wind === undefined ? k : 0; for (const m of list) { this.put(m.v, lerp(m.x, colOf(m.to), ease(k)), lerp(m.y, rowOf(m.to), ease(k))); m.v.rot = e.wind === undefined ? 0 : Math.sin(k * Math.PI) * 0.16; } for (const o of loose) { o.h.x = lerp(o.x, colOf(o.c), ease(k)); o.h.y = lerp(o.y, rowOf(o.c), ease(k)); } });
          this.spin = 0; this.gust = undefined; for (const m of list) m.v.rot = 0; break;
        }
        case 'gift': this.sound('stitch'); this.pop(this.words('threadPlus', { n: 2 }), colOf(e.cell) + 0.5, rowOf(e.cell), 0.5, '#ffd34d', 1.1); break;
        case 'courier': break;
        case 'fire': {
          this.shots = e.shots.map((x) => ({ ...x, k: 0 }));
          const kinds = [...new Set(e.shots.map((x) => (x.decree ? 'iron' : x.type)))]; kinds.slice(0, 3).forEach((k) => this.sound('fire', k));
          await this.tween(170, (k) => { this.shots.forEach((x) => { x.k = k; }); });
          this.markFade = 0; break;
        }
        case 'ko': case 'clang': case 'jewel': {
          const batch = [];
          while (i < ev.length && ['ko', 'clang', 'jewel'].includes(ev[i].t)) batch.push(ev[i++]);
          i--;
          let n = 0;
          const jobs = batch.map((b) => {
            const at = [colOf(b.cell), rowOf(b.cell)];
            if (b.t === 'jewel') { this.sound('jewel'); this.pop(this.words('jewel'), at[0] + 0.5, at[1], 0.55, '#ffd34d'); this.puff(at[0], at[1], 14, ['#f0b91f', '#5fd0b4', '#e85c8c'], 1.4); if (this.crown) this.crown.loose = 1; return null; }
            const v = this.dolls.get(b.id); if (!v) return null;
            if (b.t === 'clang') { this.sound('clang'); v.armor = false; this.pop(this.words('bounced'), at[0] + 0.5, at[1], 0.4); return this.tween(160, (k) => { v.rot = Math.sin(k * 18) * 0.2 * (1 - k); }); }
            const wait = n++ * 45;
            return this.tween(wait + 1, () => {}).then(() => { if (ok()) { if (b.worn < 0) { this.sound('ko', kos++); if (kos > 1) this.pop(String(kos), at[0] + 0.5, at[1] + 0.1, 0.42 + kos * 0.07, kos >= 4 ? '#ffd34d' : A.CREAM, 0.6); } return this.fling(v, b, calm); } });
          });
          for (const h of this.hats) if (h.on !== null && batch.some((b) => b.t === 'ko' && b.id === h.on)) h.on = null;
          const down = batch.filter((b) => b.t === 'ko').length;
          if (down >= 2) for (const v of this.dolls.values()) if (!v.dead && !batch.some((b) => b.id === v.id)) { v.gasp = 1; this.tween(620, (k) => { v.gasp = 1 - k; }); }
          if (down >= 4) this.punch = 1;
          if (down >= 3 && !calm) { this.freeze = down >= 4 ? 130 : 70; this.shake = Math.min(1, 0.25 + batch.length * 0.12); }
          await Promise.race([Promise.all(jobs), this.tween(150 + batch.length * 45, () => {})]);
          this.shots = [];
          break;
        }
        case 'burst': {
          this.sound('burst', e.chain); this.markFade = 0;
          const x = colOf(e.cell), y = rowOf(e.cell);
          this.puff(x, y, 26, ['#fffdf4', '#f1ead6', '#e79aa6', '#f1c84b'], 1.7);
          if (!calm) { this.freeze = 45; this.shake = Math.min(1, this.shake + 0.45); }
          this.boom = { x, y, k: 0 };
          await this.tween(130, (k) => { if (this.boom) this.boom.k = k; });
          this.boom = null; break;
        }
        case 'tally': {
          this.onTally?.();
          this.shots = [];
          if (e.n >= 2) {
            this.sound('combo', e.n);
            const key = `combo${Math.min(6, e.n)}`;
            this.pop(`${this.words(key)}`, 3.5, 2.9, Math.min(1.15, 0.6 + e.n * 0.1), '#ffd34d', 0.8);
            if (e.points) this.pop(`+${e.points}`, 3.5, 3.9, 0.55, A.CREAM, 0.8);
            if (e.n >= 3) this.joy = 1;
            if (e.n >= 4) { this.confetti(12 + e.n * 6); this.sound('cheer', e.n); }
            if (e.wound) this.pop(this.words('threadPlus', { n: 1 }), 3.5, 4.75, 0.5, '#9fe0b8', 1.15);
            await this.tween(e.n >= 4 ? 300 : e.n >= 3 ? 170 : 90, () => {});
          } else if (e.points) this.pop(`+${e.points}`, 3.5, 3.4, 0.45, A.CREAM, 0.7);
          break;
        }
        case 'hurt': {
          const h = this.hats[e.hat]; h.lost++; this.sound('hurt'); this.flash = calm ? 0 : 0.8;
          if (!calm) { this.freeze = 110; this.shake = 0.9; }
          this.puff(h.x, h.y, 12, [A.HAT_COLORS[h.kind], A.CREAM]);
          this.pop(this.words(e.why === 'thread' ? 'unravel' : 'ripped'), h.x + 0.5, h.y, 0.55, '#ff9d8a');
          await this.tween(220, (k) => { h.rot = Math.sin(k * 25) * 0.4 * (1 - k); });
          h.rot = 0; break;
        }
        case 'thrown': {
          const h = this.hats[e.hat]; h.on = null; h.air = true; this.sound('thrown');
          this.pop(this.words(e.steal ? 'stolen' : 'thrown'), colOf(e.from) + 0.5, rowOf(e.from) - 0.1, 0.45);
          const x = colOf(e.from), y = rowOf(e.from) - 0.4;
          await this.tween(270, (k) => { h.x = lerp(x, colOf(e.to), k); h.y = lerp(y, rowOf(e.to), k); h.z = Math.sin(k * Math.PI) * 0.9; h.rot = calm ? 0 : k * 6.283; });
          h.rot = 0; h.z = 0; h.air = false; this.sound('land'); break;
        }
        case 'drop': {
          const jobs = e.born.map((b, j) => {
            const v = this.visual(b); v.z = 9; v.armor = true; this.dolls.set(b.id, v); this.sound('drop', j);
            return this.tween(j * 45 + 1, () => {}).then(() => this.tween(210, (k) => { v.z = (1 - k * k) * 5; v.alpha = Math.min(1, k * 2); })).then(() => { this.puff(v.x, v.y + 0.3, 4, ['#d9cfb4'], 0.5); return this.squash(v); });
          });
          if (ev[i + 1]?.t === 'steps') falling = Promise.all(jobs); else await Promise.all(jobs); // land while the others already walk
          break;
        }
        case 'steps': {
          const list = e.steps.map((m) => ({ v: this.dolls.get(m.id), m })).filter((m) => m.v);
          await this.tween(150, (k) => { for (const { v, m } of list) { this.put(v, lerp(colOf(m.from), colOf(m.to), ease(k)), lerp(rowOf(m.from), rowOf(m.to), ease(k))); v.z = Math.sin(k * Math.PI) * 0.18; } }); await falling; break;
        }
        case 'crown': {
          this.sound('crown'); const to = this.dolls.get(e.to), from = this.dolls.get(e.from);
          if (this.crown && to) { const x0 = from ? from.x : 3, y0 = from ? from.y : -1; this.crown.fly = { x: x0, y: y0 }; this.crown.on = null;
            await this.tween(220, (k) => { this.crown.fly = { x: lerp(x0, to.x, k), y: lerp(y0, to.y, k) }; this.crown.z = Math.sin(k * Math.PI) * 0.8; }); this.crown.on = e.to; this.crown.fly = null; this.crown.z = 0; }
          break;
        }
        case 'cleared': {
          this.sound('clear'); this.shots = []; this.markFade = 0;
          await this.tween(260, () => {});
          this.sound('fall'); this.drop = { k: 0 };
          await this.tween(calm ? 250 : 620, (k) => { if (this.drop) this.drop.k = k; }); break;
        }
        case 'over': if (!this.quiet && next.mode === 'run') this.sound('over'); await this.tween(380, () => {}); break;
        case 'aim': if (ok()) { this.sync(next); this.markFade = 0; this.sound('aim'); } await this.tween(110, (k) => { this.markFade = k; }); break;
        case 'pass': break;
      }
    }
    if (!ok()) return false;
    const keep = this.drop;
    this.sync(next); this.drop = next.phase === 'cleared' ? keep : null; this.markFade = 1; this.shots = [];
    this.busy = false; this.speed = PACE;
    return true;
  }
  put(v, x, y) { v.x = x; v.y = y; for (const h of this.hats) if (h.on === v.id) { h.x = x; h.y = y; } }
  async doJump(e) {
    const h = this.hats[e.hat], to = this.dolls.get(e.id), left = this.dolls.get(e.left);
    this.sound('jump'); h.on = null; h.air = true;
    const pts = e.path.length > 1 ? e.path : [e.from, e.to];
    const hy = (id) => (id ? A.HEAD[id.type] - 0.36 : 0);
    const z0 = left ? hy(left) : 0, z1 = hy(to);
    if (left) { left.dizzy = true; left.aiming = false; left.lit = e.lit; }
    to.aiming = false; to.lit = false;
    this.trail = { hat: e.hat, pts, k: 0 };
    await this.tween(130 + Math.min(4, pts.length) * 22, (k) => {
      const p = k * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(p)), f = p - i;
      h.x = lerp(colOf(pts[i]), colOf(pts[i + 1]), f); h.y = lerp(rowOf(pts[i]), rowOf(pts[i + 1]), f);
      h.z = lerp(z0, z1, k) + Math.sin(k * Math.PI) * 0.55; h.rot = this.reduced() ? 0 : Math.sin(k * Math.PI) * 0.5; if (this.trail) this.trail.k = k;
    });
    this.trail = null; h.on = e.id; h.air = false; h.rot = 0; h.z = 0; this.sound('land');
    this.squash(to);
    await this.tween(50, () => {});
  }
  squash(v) { return this.tween(130, (k) => { const q = Math.sin(k * Math.PI) * 0.22; v.sx = 1 + q; v.sy = 1 - q; }); }
  fling(v, b, calm) {
    v.dead = true;
    if (b.how === 'hole') return this.tween(190, (k) => { v.sx = v.sy = 1 - k; v.rot = calm ? 0 : k * 5; if (k >= 1) this.dolls.delete(v.id); });
    this.puff(v.x, v.y, 11);
    const dir = v.x < 3 ? -1 : v.x > 3 ? 1 : v.id % 2 ? 1 : -1, x = v.x;
    if (calm) return this.tween(180, (k) => { v.alpha = 1 - k; if (k >= 1) this.dolls.delete(v.id); });
    return this.tween(420, (k) => { v.x = x + dir * k * 2.4; v.z = Math.sin(k * 2.4) * 1.9 - k * k * 1.2; v.rot = dir * k * 9; v.alpha = 1 - k ** 4; if (k >= 1) this.dolls.delete(v.id); });
  }

  // ---------- drawing ----------
  paintBoard() {
    const { u, dpr } = this; const c = document.createElement('canvas');
    c.width = this.canvas.width; c.height = this.canvas.height;
    const g = c.getContext('2d'); g.scale(dpr, dpr); g.translate(this.ox, this.oy);
    const cloth = A.CLOTHS[this.cloth];
    for (let i = 0; i < CELLS; i++) A.paintCloth(g, u, cloth, colOf(i) * u, rowOf(i) * u, (rowOf(i) + colOf(i)) % 2 === 1, i);
    this.cache = c;
  }
  spot(v) { return [(v.x + 0.5) * this.u, (v.y + 0.86) * this.u - (v.z || 0) * this.u]; }
  draw() {
    const { g, u, dpr, s } = this;
    if (!this.cache) this.paintBoard();
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.scale(dpr, dpr);
    const sh = this.reduced() ? 0 : this.shake * this.shake * u * 0.13;
    if (this.punch > 0 && !this.reduced()) { const z = 1 + Math.sin(this.punch * Math.PI) * 0.035; g.translate(3.68 * u, 4 * u); g.scale(z, z); g.translate(-3.68 * u, -4 * u); }
    g.translate(this.ox + Math.sin(this.time * 71) * sh, this.oy + Math.cos(this.time * 83) * sh);
    this.drawFloor(g, u);
    if (!this.drop) this.drawRoom(g, u);
    if (this.drop) { this.drawActors(g, u); this.drawBits(g, u); this.drawPops(g, u); return; }
    if (this.markFade > 0) this.drawMarks(g, u);
    for (const c of s.holes) { g.save(); g.translate((colOf(c) + 0.5) * u, (rowOf(c) + 0.52) * u); A.drawHole(g, u * 0.36); g.restore(); }
    if (!this.busy) this.drawAim(g, u);
    if (this.showMoves && !this.busy && s.phase === 'play') this.drawMoves(g, u);
    if (this.ring) { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = u * 0.06; g.beginPath(); g.arc((this.ring.x + 0.5) * u, (this.ring.y + 0.6) * u, u * (this.ring.inward ? 2.4 * (1 - this.ring.k) + 0.3 : 0.4 + this.ring.k * 1.1), 0, 6.3); g.stroke(); }
    this.drawActors(g, u);
    this.drawShots(g, u); this.drawBits(g, u); this.drawPops(g, u);
    if (this.flash > 0) { g.fillStyle = `rgba(200,50,30,${this.flash * 0.18})`; g.fillRect(-this.ox, -this.oy, 8 * u, 9 * u); }
  }
  drawFloor(g, u) {
    const c = this.cache;
    if (!this.drop) {
      const w = Math.max(3, u * 0.05), e = u * 0.13;
      g.fillStyle = A.INK; g.beginPath(); g.roundRect(-e - w / 2, -e - w / 2 + u * 0.07, u * 7 + 2 * e + w, u * 7 + 2 * e + w, u * 0.2); g.fill();
      g.fillStyle = '#d6924a'; g.lineWidth = w; g.strokeStyle = A.INK; g.beginPath(); g.roundRect(-e, -e, u * 7 + 2 * e, u * 7 + 2 * e, u * 0.17); g.fill(); g.stroke();
      const d = this.dpr;
      g.drawImage(c, this.ox * d, this.oy * d, 7 * u * d, 7 * u * d, 0, 0, 7 * u, 7 * u);
      g.lineWidth = Math.max(2, u * 0.035); g.strokeRect(0, 0, 7 * u, 7 * u); return;
    }
    const d = this.dpr, k = this.drop.k;
    for (let i = 0; i < CELLS; i++) {
      const x = colOf(i), y = rowOf(i), t0 = ((i * 37) % 49) / 49 * 0.45, q = Math.max(0, Math.min(1, (k - t0) / 0.55));
      if (q >= 1) continue;
      const z = 1 - q * 0.85;
      g.save(); g.globalAlpha = 1 - q; g.translate((x + 0.5) * u, (y + 0.5) * u + q * q * u * 1.2); g.rotate(q * ((i % 3) - 1) * 0.8); g.scale(z, z);
      g.drawImage(c, this.ox * d + x * u * d, this.oy * d + y * u * d, u * d, u * d, -u / 2, -u / 2, u, u); g.restore();
    }
  }
  /** What is special about this room lies on the floor, under everybody's feet. */
  drawRoom(g, u) {
    const { room } = this.s, still = this.reduced(), t = this.time;
    if (room === 'draft' && this.wind >= 0) {
      const [dr, dc] = WINDS[this.wind], q = still ? 0.5 : (t * 0.55) % 1;
      g.save(); g.translate(3.5 * u, 3.5 * u); g.rotate(Math.atan2(dr, dc)); g.lineCap = g.lineJoin = 'round';
      for (const y of [-2.35, 0, 2.35]) {
        g.save(); g.translate((-0.5 + q) * u, y * u); g.globalAlpha = still ? 0.8 : Math.min(1, Math.sin(q * Math.PI) * 1.6) * 0.9;
        const arrow = () => { g.beginPath(); g.moveTo(-1.1 * u, 0); g.lineTo(0.9 * u, 0); g.moveTo(0.45 * u, -0.42 * u); g.lineTo(0.95 * u, 0); g.lineTo(0.45 * u, 0.42 * u); g.stroke(); };
        g.lineWidth = u * 0.27; g.strokeStyle = A.INK; arrow(); g.lineWidth = u * 0.19; g.strokeStyle = '#fffdf6'; arrow(); g.restore();
      }
      g.restore();
    } else if (room === 'carousel') {
      const at = (i) => { const c = RING[((i % 16) + 16) % 16]; return [(colOf(c) + 0.5) * u, (rowOf(c) + 0.5) * u]; };
      g.save(); g.lineJoin = 'round'; g.strokeStyle = 'rgba(43,27,51,.8)'; g.lineWidth = u * 0.9; g.strokeRect(1.5 * u, 1.5 * u, 4 * u, 4 * u); g.strokeStyle = '#8ec9bd'; g.lineWidth = u * 0.82; g.strokeRect(1.5 * u, 1.5 * u, 4 * u, 4 * u);
      g.fillStyle = '#fffdf6'; g.strokeStyle = A.INK; g.lineWidth = u * 0.03;
      const move = this.spin || (still ? 0 : (t * 0.25) % 1);
      for (let i = 0; i < 16; i++) { const [x0, y0] = at(i), [x1, y1] = at(i + 1), x = lerp(x0, x1, move), y = lerp(y0, y1, move); g.save(); g.translate(x, y); g.rotate(Math.atan2(y1 - y0, x1 - x0)); g.beginPath(); g.moveTo(-u * 0.14, -u * 0.2); g.lineTo(u * 0.17, 0); g.lineTo(-u * 0.14, u * 0.2); g.lineTo(-u * 0.05, 0); g.closePath(); g.fill(); g.stroke(); g.restore(); }
      g.restore();
    } else if (room === 'wax') {
      g.save(); g.beginPath(); g.rect(0, 0, 7 * u, 7 * u); g.clip(); g.globalAlpha = 0.5; g.fillStyle = '#fffdf6';
      for (let i = 0; i < 3; i++) { const x = (0.3 + i * 2.3) * u; g.beginPath(); g.moveTo(x + 1.5 * u, 0); g.lineTo(x + 2.0 * u, 0); g.lineTo(x + 0.5 * u - u * 0.6, 7 * u); g.lineTo(x - 0.6 * u, 7 * u); g.fill(); }
      g.globalAlpha = 1; for (let i = 0; i < 5; i++) { const k = still ? 0.5 : (t * 0.5 + i * 0.37) % 1; A.star(g, ((i * 2.7 + 0.8) % 7) * u, ((i * 3.9 + 1.2) % 7) * u, u * 0.2 * Math.sin(k * Math.PI), u * 0.05 * Math.sin(k * Math.PI), 4, 0); g.fill(); }
      g.restore();
    } else if (room === 'hot') {
      g.save(); for (let i = 0; i < 14; i++) { const k = still ? 0.5 : (t * 0.35 + i * 0.283) % 1; g.globalAlpha = 0.75 * (1 - k); g.fillStyle = i % 2 ? '#f07a3c' : '#f5c13d'; g.beginPath(); g.arc((((i * 37) % 70) / 10 + Math.sin(k * 6 + i) * 0.1) * u, (7 - k * 5.5) * u, u * 0.07 * (1 - k * 0.5), 0, 6.3); g.fill(); } g.restore();
    }
  }
  drawMarks(g, u) {
    const pre = this.choice?.pre;
    const cells = pre ? new Set([...this.marks, ...pre.extra]) : this.marks;
    const pulse = this.reduced() ? 0.5 : 0.5 + 0.5 * Math.sin(this.time * 4);
    for (const c of cells) {
      const x = colOf(c) * u, y = rowOf(c) * u, k = this.markFade;
      g.save(); g.globalAlpha = k; g.translate(x + u / 2, y + u / 2);
      const e = u * (0.46 + (1 - k) * 0.12);
      g.fillStyle = `rgba(214,40,28,${0.4 + pulse * 0.1})`; g.beginPath(); g.roundRect(-e, -e, e * 2, e * 2, u * 0.08); g.fill();
      g.strokeStyle = A.RED; g.lineCap = 'round'; g.lineWidth = u * 0.055;
      g.beginPath(); for (const s of [-1, 1]) for (const q of [-1, 1]) { g.moveTo(s * u * 0.41, q * u * 0.41); g.lineTo(s * u * 0.25, q * u * 0.25); }
      g.stroke();
      g.lineWidth = u * 0.045; g.globalAlpha = 0.75 * k; g.beginPath(); g.moveTo(-u * 0.13, -u * 0.13); g.lineTo(u * 0.13, u * 0.13); g.moveTo(u * 0.13, -u * 0.13); g.lineTo(-u * 0.13, u * 0.13); g.stroke();
      g.restore();
    }
  }
  /** Thin red threads show who aims at what; pressing a doll shows its own squares only. */
  drawAim(g, u) {
    const focus = this.info;
    for (const d of this.s.dolls) {
      if (!d.atk || hatOn(this.s, d.id) >= 0) continue;
      const me = focus === d.id;
      const x0 = (colOf(d.cell) + 0.5) * u, y0 = (rowOf(d.cell) + 0.55) * u, x1 = (colOf(d.atk.cell) + 0.5) * u, y1 = (rowOf(d.atk.cell) + 0.55) * u;
      g.save(); g.strokeStyle = A.RED; g.globalAlpha = me ? 1 : focus ? 0.15 : 0.55; g.lineWidth = u * (me ? 0.06 : 0.03);
      g.setLineDash([u * 0.12, u * 0.09]); g.lineDashOffset = this.reduced() ? 0 : -this.time * u * 0.5;
      g.beginPath(); g.moveTo(x0, y0);
      if (d.type === 'needle' || d.type === 'scissors') g.lineTo(x1, y1); else g.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - u * 0.7, x1, y1);
      g.stroke();
      if (me) { g.setLineDash([]); g.lineWidth = u * 0.07; for (const c of d.atk.cells) g.strokeRect((colOf(c) + 0.06) * u, (rowOf(c) + 0.06) * u, u * 0.88, u * 0.88); }
      g.restore();
    }
  }
  drawMoves(g, u) {
    const s = this.s, h = s.hats[s.active], pick = this.choice?.a;
    const color = s.mode === 'duel' ? A.DUEL_COLORS[s.active] : A.BLUE;
    for (const j of this.moves.jumps) {
      const hot = pick && pick.k === 'jump' && pick.id === j.id;
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      const pts = j.path.map((c) => [(colOf(c) + 0.5) * u, (rowOf(c) + 0.62) * u]);
      const line = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
      g.globalAlpha = pick && !hot ? 0.35 : 1;
      g.strokeStyle = 'rgba(255,253,244,.9)'; g.lineWidth = u * (hot ? 0.17 : 0.125); line();
      g.strokeStyle = color; g.lineWidth = u * (hot ? 0.09 : 0.055); g.setLineDash([u * 0.16, u * 0.1]); g.lineDashOffset = this.reduced() ? 0 : -this.time * u * 0.9; line();
      const [x, y] = pts[pts.length - 1];
      g.setLineDash([]); g.beginPath(); g.ellipse(x, y + u * 0.2, u * 0.4, u * 0.17, 0, 0, 6.3); g.fillStyle = hot ? color : 'rgba(255,253,244,.55)'; g.fill(); g.lineWidth = u * 0.055; g.strokeStyle = color; g.stroke();
      g.restore();
    }
    for (const c of this.moves.walks) {
      const hot = pick && pick.k === 'walk' && pick.to === c;
      g.save(); g.globalAlpha = pick && !hot ? 0.5 : 1; g.translate((colOf(c) + 0.5) * u, (rowOf(c) + 0.52) * u);
      A.drawButton(g, u * (hot ? 0.21 : 0.13), color, hot); g.restore();
    }
  }
  drawActors(g, u) {
    const s = this.s, list = [];
    const focus = this.hats[s.active] || this.hats[0];
    for (const v of this.dolls.values()) list.push({ y: v.y, f: () => this.drawDoll(g, u, v, focus) });
    for (const h of this.hats) if (h.on === null || h.air) list.push({ y: h.y + 0.01 + (h.air ? 2 : 0), f: () => this.drawLooseHat(g, u, h) });
    for (const c of this.drop ? [] : s.walls) list.push({ y: rowOf(c), f: () => { g.save(); g.translate((colOf(c) + 0.5) * u, (rowOf(c) + 0.5) * u); A.drawSpool(g, u * 0.4); g.restore(); } });
    list.sort((a, b) => a.y - b.y).forEach((o) => o.f());
    if (s.mode === 'duel' && !this.drop) this.hats.forEach((h, i) => { // round mark and diamond, so nobody has to tell the hats apart by colour
      if (h.air) return; const d = this.dolls.get(h.on); const top = d ? A.HEAD[d.type] * 1.1 + 0.42 : 0.6;
      g.save(); g.translate((h.x + 0.5) * u, (h.y + 0.8 - top - (d?.z || 0)) * u); A.drawPlayerMark(g, i, u * 0.09); g.restore();
    });
    if (this.crown?.fly) { g.save(); g.translate((this.crown.fly.x + 0.5) * u, (this.crown.fly.y + 0.2 - this.crown.z) * u); g.scale(u, u); A.drawCrown(g, this.crown.jewels, { t: this.time }); g.restore(); }
    const pre = this.choice?.pre;
    if (pre && this.choice.a.k !== 'wait') { // ghost of the hat where it would end up
      const h = pre.hat; g.save(); g.globalAlpha = 0.75; const lift = this.choice.a.k === 'jump' ? 0.75 : 0.35;
      g.translate((colOf(h) + 0.5) * u, (rowOf(h) + 0.86 - lift - 0.12) * u); g.scale(u, u); const vis = this.hats[s.active]; A.drawHat(g, vis.kind, { t: this.time, trims: vis.trims, dead: !pre.safe }); g.restore();
      if (!pre.safe) this.warn(g, u, h);
    }
  }
  warn(g, u, c) {
    g.save(); g.translate((colOf(c) + 0.84) * u, (rowOf(c) + 0.16) * u); g.fillStyle = A.RED; g.strokeStyle = A.CREAM; g.lineWidth = u * 0.04;
    g.beginPath(); g.arc(0, 0, u * 0.18, 0, 6.3); g.fill(); g.stroke(); g.fillStyle = A.CREAM; g.font = `900 ${u * 0.28}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 0, u * 0.02); g.restore();
  }
  drawDoll(g, u, v, focus) {
    const s0 = this.s.active;
    const [x, y] = this.spot(v);
    const wearing = this.hats.findIndex((h) => h.on === v.id);
    const doomed = this.choice?.pre?.doomed.has(v.id);
    const drop = this.drop ? this.drop.k : 0;
    g.save(); g.globalAlpha = v.alpha * (1 - drop);
    if (!v.dead) { g.fillStyle = 'rgba(30,20,30,.25)'; g.beginPath(); g.ellipse((v.x + 0.5) * u, (v.y + 0.86) * u, u * 0.3 / (1 + (v.z || 0) * 0.4), u * 0.09, 0, 0, 6.3); g.fill(); }
    if (wearing >= 0 && !this.drop) { // the head you control stands in a spotlight of your colour
      g.beginPath(); g.ellipse((v.x + 0.5) * u, (v.y + 0.86) * u, u * 0.41, u * 0.14, 0, 0, 6.3); g.lineWidth = u * 0.1; g.strokeStyle = A.INK; g.stroke(); g.lineWidth = u * 0.055; g.strokeStyle = this.s.mode === 'duel' ? A.DUEL_COLORS[wearing] : '#ffd34d'; g.stroke();
      if (v.type === 'cushion' && !this.busy) { g.setLineDash([u * 0.1, u * 0.1]); g.globalAlpha = 0.6; g.strokeRect((v.x - 0.96) * u, (v.y - 0.96) * u, u * 2.92, u * 2.92); g.setLineDash([]); g.globalAlpha = 1; }
    }
    const still = this.reduced();
    const breathe = still ? 0 : Math.sin(this.time * 3 + v.phase) * 0.012;
    const tired = wearing >= 0 && v.patience <= 1 && this.s.phase === 'play' && !this.busy;
    const cell = Math.round(v.y) * 7 + Math.round(v.x), nervous = !this.busy && !doomed && wearing < 0 && !v.doze && this.marks?.has(cell);
    const hop = this.joy > 0 && wearing >= 0 && !still ? Math.abs(Math.sin(this.joy * 13)) * 0.2 * this.joy : 0;
    const jig = doomed && !still ? Math.sin(this.time * 40) * 0.03 : tired && !still ? Math.sin(this.time * 30) * 0.018 : 0;
    g.translate(x + jig * u, y - hop * u); if (v.rot) { g.translate(0, -u * 0.35); g.rotate(v.rot); g.translate(0, u * 0.35); }
    g.scale(u * 1.1 * v.sx * (1 - breathe), u * 1.1 * v.sy * (1 + breathe));
    let dx = focus.x - v.x, dy = focus.y - v.y; const len = Math.hypot(dx, dy) || 1;
    const gasp = v.gasp > 0.05 && !v.dead && wearing < 0;
    A.drawDoll(g, v.type, { t: this.time + v.phase, look: { x: dx / len, y: dy / len }, worn: wearing >= 0, dizzy: v.dizzy, doze: v.doze, aiming: v.aiming && !v.dizzy, lit: v.lit, armor: v.armor, dead: v.dead, panic: doomed && !v.dead, gasp, nervous, tired, v: v.id });
    const top = -A.HEAD[v.type];
    if (wearing >= 0) { g.save(); g.translate(0, top + 0.12); if (this.joy > 0 && !still) g.translate(0, -Math.abs(Math.sin(this.joy * 9)) * 0.16 * this.joy); this.hatArt(g, this.hats[wearing], wearing); g.restore(); }
    if (this.crown && this.crown.on === v.id && !this.crown.fly) { g.save(); g.translate(0, top + 0.08); A.drawCrown(g, this.crown.jewels, { t: this.time, look: { x: dx / len, y: dy / len } }); g.restore(); }
    else if (v.dizzy && wearing < 0 && !v.dead) for (let i = 0; i < 3; i++) { const a = this.time * 4 + i * 2.1; g.fillStyle = '#f1c84b'; g.strokeStyle = '#8a6413'; g.lineWidth = 0.012; A.star(g, Math.cos(a) * 0.22, top - 0.06 + Math.sin(a) * 0.05, 0.06, 0.026, 5, a); g.fill(); g.stroke(); }
    else if (v.doze) { g.fillStyle = A.INK; g.font = '900 0.2px sans-serif'; g.fillText('z', 0.18, top - 0.02 + Math.sin(this.time * 2) * 0.02); g.font = '900 0.14px sans-serif'; g.fillText('z', 0.3, top - 0.14); }
    if (v.gift && wearing < 0 && !v.dead) { g.save(); g.translate(-0.02, top - (this.crown?.on === v.id ? 0.42 : 0.14)); A.drawParcel(g, still ? 0.1 : this.time); g.restore(); }
    if (doomed && !v.dead) { g.fillStyle = '#ffd34d'; g.strokeStyle = A.INK; g.lineWidth = 0.034; A.star(g, 0.3, top + 0.02, 0.13, 0.06, 7, this.time * 3); g.fill(); g.stroke(); }
    g.restore();
    if (wearing < 0 && !this.busy && this.showMoves && this.moves.jumps.some((j) => j.id === v.id)) { // an arrow over every head you can take
      const bob = still ? 0 : Math.abs(Math.sin(this.time * 3.5)) * 0.07, hot = this.choice?.a.id === v.id;
      g.save(); g.translate((v.x + 0.5) * u, (v.y + 0.86 - A.HEAD[v.type] * 1.1 - 0.13 - bob - (v.dizzy ? 0.1 : 0) - (v.gift ? 0.3 : 0)) * u); g.scale(u * (hot ? 1.35 : 1), u * (hot ? 1.35 : 1));
      g.beginPath(); g.moveTo(-0.15, -0.16); g.lineTo(0.15, -0.16); g.lineTo(0, 0.03); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 0.09; g.strokeStyle = A.INK; g.stroke(); g.fillStyle = this.s.mode === 'duel' ? A.DUEL_COLORS[s0] : A.BLUE; g.fill(); g.restore();
    }
    if (wearing >= 0 && !this.busy && this.s.phase === 'play' && this.showMoves) this.drawPips(g, u, v, this.hats[wearing]);
  }
  drawPips(g, u, v, h) { // how many turns this head still puts up with you
    const n = Math.max(3, v.patience); const w = 0.15;
    for (let i = 0; i < n; i++) {
      const px = (v.x + 0.5 + (i - (n - 1) / 2) * w) * u, py = (v.y + 0.95) * u;
      g.beginPath(); g.arc(px, py, u * 0.055, 0, 6.3); g.fillStyle = i < v.patience ? (v.patience <= 1 ? A.RED : '#ffd34d') : '#fffdf6'; g.fill(); g.lineWidth = u * 0.028; g.strokeStyle = A.INK; g.stroke();
    }
  }
  hatArt(g, h, i) {
    const f = this.hats.length > 1 ? this.hats[1 - i] : null;
    let look = { x: Math.sin(this.time * 0.9) * 0.7, y: 0.3 };
    const a = this.choice?.a;
    if (a && i === this.s.active) { const dx = colOf(a.to) - h.x, dy = rowOf(a.to) - h.y, l = Math.hypot(dx, dy) || 1; look = { x: dx / l, y: dy / l }; } else if (f) { const l = Math.hypot(f.x - h.x, f.y - h.y) || 1; look = { x: (f.x - h.x) / l, y: (f.y - h.y) / l }; }
    A.drawHat(g, h.kind, { t: this.time, look, lost: h.lost, trims: h.trims, air: h.air, dizzy: h.air && h.on === null && h.z > 0.6, aiming: false });
  }
  drawLooseHat(g, u, h) {
    const i = this.hats.indexOf(h); const k = this.drop ? this.drop.k : 0;
    g.save(); g.fillStyle = 'rgba(30,20,30,.25)'; g.beginPath(); g.ellipse((h.x + 0.5) * u, (h.y + 0.86) * u, u * 0.28, u * 0.08, 0, 0, 6.3); if (!this.drop) g.fill();
    const hop = !h.air && !this.reduced() ? Math.abs(Math.sin(this.time * 5)) * 0.08 : 0;
    g.translate((h.x + 0.5) * u, (h.y + 0.8 - (h.z || 0) - hop) * u); g.rotate(h.rot || 0); g.scale(u * 1.05 * (1 - k * 0.3), u * 1.05 * (1 - k * 0.3)); this.hatArt(g, h, i); g.restore();
  }
  drawShots(g, u) {
    for (const x of this.shots) {
      const k = x.k, cx = (c) => (colOf(c) + 0.5) * u, cy = (c) => (rowOf(c) + 0.5) * u;
      g.save();
      if (!x.decree && (x.type === 'needle' || x.type === 'scissors')) {
        const end = x.cells[x.cells.length - 1], x0 = cx(x.from), y0 = cy(x.from), px = lerp(x0, cx(end), ease(k)), py = lerp(y0, cy(end), ease(k));
        g.strokeStyle = A.RED; g.lineWidth = u * 0.06; g.setLineDash([u * 0.1, u * 0.06]); g.beginPath(); g.moveTo(x0, y0); g.lineTo(px, py); g.stroke(); g.setLineDash([]);
        g.translate(px, py); g.rotate(Math.atan2(cy(end) - y0, cx(end) - x0)); g.lineCap = 'round'; for (const [col, w] of [[A.INK, 0.15], ['#f4f7f8', 0.075]]) { g.strokeStyle = col; g.lineWidth = u * w;
        if (x.type === 'needle') { g.beginPath(); g.moveTo(-u * 0.45, 0); g.lineTo(u * 0.15, 0); g.stroke(); }
        else for (const q of [-1, 1]) { const a = q * (0.15 + Math.abs(Math.sin(k * 14)) * 0.5); g.beginPath(); g.moveTo(-u * 0.12, 0); g.lineTo(Math.cos(a) * u * 0.36, Math.sin(a) * u * 0.36); g.stroke(); } }
      } else {
        for (const c of x.cells) { g.fillStyle = `rgba(255,250,235,${0.75 * (1 - k * 0.5)})`; g.beginPath(); g.arc(cx(c), cy(c), u * (0.12 + k * 0.32), 0, 6.3); g.fill(); g.strokeStyle = A.RED; g.lineWidth = u * 0.05 * (1 - k * 0.5); g.stroke(); }
      }
      g.restore();
    }
    if (this.boom) { const b = this.boom; g.save(); g.translate((b.x + 0.5) * u, (b.y + 0.5) * u); g.globalAlpha = 1 - b.k * 0.6; g.fillStyle = '#fff3cf'; A.star(g, 0, 0, u * (0.6 + b.k * 1.3), u * (0.4 + b.k * 0.9), 11, b.x); g.fill(); g.strokeStyle = A.INK; g.lineWidth = u * 0.06; g.stroke(); g.fillStyle = '#f5a13d'; A.star(g, 0, 0, u * (0.35 + b.k * 0.8), u * (0.22 + b.k * 0.5), 9, b.x + 0.3); g.fill(); g.restore(); }
    if (this.trail) { const h = this.hats[this.trail.hat], p = this.trail.pts[0]; g.save(); g.strokeStyle = A.HAT_COLORS[h.kind]; g.lineWidth = u * 0.05; g.setLineDash([u * 0.1, u * 0.07]); g.beginPath(); g.moveTo((colOf(p) + 0.5) * u, (rowOf(p) + 0.5) * u); g.lineTo((h.x + 0.5) * u, (h.y + 0.6 - h.z) * u); g.stroke(); g.restore(); }
  }
  drawBits(g, u) {
    for (const b of this.bits) {
      g.save(); g.globalAlpha = Math.min(1, b.life * 3); g.translate((b.x + 0.5) * u, (b.y + 0.6) * u); g.rotate(b.rot);
      if (b.kind === 'strip') { g.fillStyle = b.color; g.strokeStyle = A.INK; g.lineWidth = u * 0.02; const w = u * b.r, q = w * (0.3 + 0.7 * Math.abs(Math.cos(b.rot * 1.7))); g.beginPath(); g.rect(-w, -q / 2, w * 2, q); g.fill(); g.stroke(); }
      else if (b.kind === 'thread') { g.strokeStyle = b.color; g.lineWidth = u * 0.03; g.beginPath(); g.arc(0, 0, u * b.r * 1.6, 0, 4); g.stroke(); }
      else { g.fillStyle = b.color; g.strokeStyle = A.INK; g.lineWidth = u * 0.022; g.beginPath(); g.ellipse(0, 0, u * b.r * 1.25, u * b.r, 0, 0, 6.3); g.fill(); g.stroke(); }
      g.restore();
    }
  }
  drawPops(g, u) {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const p of this.pops) {
      const k = Math.min(1, p.age / 0.14), out = Math.max(0, (p.age - p.life + 0.25) / 0.25);
      let size = p.size * u;
      g.save(); g.font = `900 ${size}px ${A.FONT}`;
      const w = g.measureText(p.text).width; if (w > 6.7 * u) { size *= (6.7 * u) / w; g.font = `900 ${size}px ${A.FONT}`; }
      g.globalAlpha = 1 - out; g.translate(p.x * u, (p.y - p.age * 0.25) * u); const z = this.reduced() ? 1 : back(k) || 0.01; g.scale(z, z); if (p.size > 0.6 && !this.reduced()) g.rotate(-0.05);
      g.strokeStyle = A.INK; g.lineWidth = size * 0.26; g.strokeText(p.text, 0, 0); g.fillStyle = p.color; g.fillText(p.text, 0, 0); g.restore();
    }
    g.textAlign = 'start'; g.textBaseline = 'alphabetic';
  }
}
export { floorConfig };
