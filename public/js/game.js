// Rules of Swapfall. No DOM, no clock, no Math.random: a state is plain JSON,
// the random generator lives inside it, and every function here is deterministic.

export const N = 7;
export const CELLS = N * N;
export const rowOf = (c) => Math.floor(c / N);
export const colOf = (c) => c % N;
export const at = (r, c) => (r >= 0 && c >= 0 && r < N && c < N ? r * N + c : -1);
export const dist = (a, b) => Math.max(Math.abs(rowOf(a) - rowOf(b)), Math.abs(colOf(a) - colOf(b)));

const ORTH = [[-1, 0], [0, 1], [1, 0], [0, -1]];
const DIAG = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
const ALL = [...ORTH, ...DIAG];
const KNIGHT = [[-2, -1], [-2, 1], [-1, 2], [1, 2], [2, 1], [2, -1], [1, -2], [-1, -2]];

export const TYPES = ['needle', 'scissors', 'iron', 'cushion', 'spring', 'magnet', 'thimble'];
export const TRIMS = ['feather', 'lead', 'rubber', 'sweatband', 'buckle', 'lining', 'ribbon', 'spool'];
export const START_TRIMS = ['feather', 'lead', 'rubber', 'sweatband'];
export const HATS = {
  tophat: { stitches: 3, trims: [] },
  bowler: { stitches: 2, trims: ['lead'] },
  fez: { stitches: 3, trims: ['rubber'], thread: -1 },
  witch: { stitches: 3, trims: ['lining'], patience: -1 },
  propeller: { stitches: 3, trims: ['ribbon'], noDiag: true },
  cowboy: { stitches: 3, trims: ['buckle'], thread: -1 },
};
export const PATIENCE = 3;
export const LAST_FLOOR = 9;
export const MAX_KNOT = 5;
export const DUEL_ROUNDS = 10;
/** Special rooms behind the trapdoors. Each one bends a single rule for one floor. */
export const ROOMS = ['draft', 'carousel', 'wax', 'hot', 'courier'];
export const GIFTS = ['mend', 'thread', 'glue'];
export const REWIND = 4; // this many at once wind one turn of thread back on

// ---------- random ----------

export function random(s) {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (s, list) => list[Math.floor(random(s) * list.length)];
function pickWeighted(s, pool) {
  const keys = Object.keys(pool);
  let x = random(s) * keys.reduce((n, k) => n + pool[k], 0);
  for (const k of keys) if ((x -= pool[k]) < 0) return k;
  return keys[keys.length - 1];
}
export function hashSeed(text) {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h | 0;
}

// ---------- floors ----------

// quota: dolls to knock out; thread: turns before the hat starts to unravel.
const FLOORS = [
  null,
  { fresh: 'needle', pool: { needle: 1 }, pop: 3, quota: 6, thread: 7 },
  { fresh: 'scissors', pool: { needle: 2, scissors: 2 }, pop: 4, quota: 9, thread: 7 },
  { fresh: 'iron', pool: { needle: 2, scissors: 2, iron: 2 }, pop: 5, quota: 13, thread: 8, holes: 3 },
  { fresh: 'crown', pool: { needle: 2, scissors: 2, iron: 1 }, pop: 5, jewels: 3, thread: 8 },
  { fresh: 'cushion', pool: { needle: 2, scissors: 2, iron: 1, cushion: 3 }, pop: 5, quota: 18, thread: 8 },
  { fresh: 'spring', pool: { needle: 2, scissors: 1, iron: 1, cushion: 1, spring: 3 }, pop: 6, quota: 21, thread: 8, walls: 3 },
  { fresh: 'magnet', pool: { needle: 2, scissors: 2, iron: 1, cushion: 2, spring: 1, magnet: 2 }, pop: 6, quota: 23, thread: 8, holes: 3 },
  { fresh: 'thimble', pool: { needle: 2, scissors: 2, iron: 1, cushion: 2, spring: 1, magnet: 1, thimble: 2 }, pop: 6, quota: 23, thread: 8, walls: 2, holes: 2 },
  { fresh: 'crown', pool: { needle: 2, scissors: 2, iron: 2, cushion: 1, spring: 1, magnet: 1 }, pop: 7, jewels: 6, thread: 11 },
];
// After the ending the workshop goes on for ever; every floor has a theme of its own.
export const THEMES = ['needles', 'fireworks', 'stampede', 'moths', 'armoury'];
const THEME_CFG = {
  needles: { pool: { needle: 4, scissors: 4 }, walls: 3 },
  fireworks: { pool: { cushion: 4, needle: 2, scissors: 2 } },
  stampede: { pool: { spring: 5, needle: 1, iron: 1 }, walls: 2 },
  moths: { pool: { iron: 3, magnet: 3, needle: 1, scissors: 1 }, holes: 7 },
  armoury: { pool: { thimble: 2, cushion: 2, needle: 3, iron: 1 }, holes: 2 },
};

export function floorConfig(floor, knot = 0, room = null) {
  let c;
  if (floor <= LAST_FLOOR) c = { ...FLOORS[floor] };
  else {
    const e = floor - LAST_FLOOR;
    if (e % 5 === 0) c = { ...FLOORS[LAST_FLOOR], fresh: 'crown', pop: 7, jewels: 7 + e / 5, thread: 11 };
    else {
      const theme = THEMES[(e - 1 - Math.floor(e / 5)) % THEMES.length];
      c = { ...THEME_CFG[theme], theme, pop: 7, quota: 26 + Math.floor(2.4 * e), thread: 8 };
    }
  }
  if (room) c.room = room;
  if (room === 'carousel') c.holes = c.walls = 0;
  if (room === 'courier') c.thread -= 3;
  if (knot >= 1) c.thread -= 1;
  if (knot >= 2) c.pop += 1;
  if (knot >= 4 && c.jewels) c.jewels += 1;
  if (knot >= 5 && c.quota) c.quota += 2;
  return c;
}

// ---------- creating a game ----------

const newHat = (kind, trims = []) => ({
  kind, on: null, cell: 24, stitches: HATS[kind].stitches, max: HATS[kind].stitches,
  trims: [...new Set([...HATS[kind].trims, ...trims])], floorTurns: 0, fresh: true, score: 0, kos: 0,
});

export function newRun({ seed = 1, hat = 'tophat', knot = 0, unlocked = START_TRIMS } = {}) {
  const s = {
    mode: 'run', rng: hashSeed(seed), seed, hats: [newHat(hat)], knot, unlocked: [...unlocked],
    floor: 0, dolls: [], nextId: 1, walls: [], holes: [], turns: 0, active: 0, order: [0],
    stats: { kos: 0, best: 0, jumps: 0, walks: 0, hits: 0 }, phase: 'play', cause: null, room: null, wind: 0,
  };
  if (knot >= 3) { s.hats[0].max = Math.min(2, s.hats[0].max); s.hats[0].stitches = s.hats[0].max; }
  enterFloor(s);
  return s;
}

export function newDuel({ seed = 1, trims = [[], []], first = 0, room = null } = {}) {
  const s = {
    mode: 'duel', rng: hashSeed(seed), seed, hats: [newHat('bowler'), newHat('tophat')], knot: 0,
    unlocked: [], floor: 0, dolls: [], nextId: 1, walls: [], holes: [], turns: 0, round: 1,
    order: [first, 1 - first], active: first, stats: { kos: 0, best: 0, jumps: 0, walks: 0, hits: 0 }, phase: 'play', cause: null, room, wind: 1,
  };
  // In a duel both hats are equal; only their looks and the trims they won differ.
  s.hats.forEach((h, i) => { h.stitches = h.max = 3; h.trims = [...trims[i]]; });
  s.cfg = { pool: { needle: 2, scissors: 2 }, pop: 6 };
  s.turnKo = emptyTurn();
  [[at(3, 1), 'needle'], [at(3, 5), 'needle']].forEach(([cell, type], i) => {
    const d = addDoll(s, type, cell);
    s.hats[i].on = d.id; s.hats[i].cell = cell;
  });
  refill(s, []);
  aimAll(s, []);
  return s;
}

const emptyTurn = () => ({ n: 0, bursts: 0, shoved: 0, jewels: 0, by: [0, 0] });

function addDoll(s, type, cell) {
  const d = { id: s.nextId++, type, cell, patience: PATIENCE, dizzy: 0, atk: null, lit: false, armor: type === 'thimble', doze: false };
  s.dolls.push(d);
  return d;
}
const maxPatience = (s, h) => Math.max(1, (s.room === 'hot' ? 1 : PATIENCE + (s.glue ? 1 : 0) + (HATS[h.kind].patience && s.mode === 'run' ? HATS[h.kind].patience : 0)) + (h.trims.includes('sweatband') ? 1 : 0));

export function enterFloor(s, ev = [], room = null, gift = null) {
  s.floor++;
  s.room = room; s.glue = gift === 'glue'; s.wind = room === 'draft' ? Math.floor(random(s) * 4) : 0;
  const c = (s.cfg = floorConfig(s.floor, s.knot, room));
  const h = s.hats[0];
  s.phase = 'play'; s.dolls = []; s.walls = []; s.holes = []; s.ko = 0; s.offers = null;
  s.quota = c.quota || 0;
  s.crown = c.jewels ? { on: null, jewels: c.jewels, max: c.jewels } : null;
  s.thread = c.thread + (h.trims.includes('spool') ? 2 : 0) + (HATS[h.kind].thread || 0) + (gift === 'thread' ? 2 : 0);
  s.floorStats = { turns: 0, walks: 0, hits: 0 };
  s.turnKo = emptyTurn();
  const start = 24;
  for (let i = 0; i < (c.holes || 0) + (c.walls || 0); i++) {
    const free = freeCells(s).filter((x) => dist(x, start) >= 2 && !s.holes.concat(s.walls).some((y) => dist(x, y) < 2));
    const loose = free.length ? free : freeCells(s).filter((x) => dist(x, start) >= 2);
    (i < (c.holes || 0) ? s.holes : s.walls).push(pick(s, loose));
  }
  // You always arrive on the newcomer's own head: that is the safest way to learn it.
  const type = c.fresh && c.fresh !== 'crown' ? c.fresh : pickWeighted(s, c.pool);
  const w = addDoll(s, type, start);
  h.on = w.id; h.cell = start; h.floorTurns = 0; h.fresh = true;
  w.patience = maxPatience(s, h);
  if (s.floor === 1) {
    // The opening: leave this row and the two needles on it hit each other.
    // Two more are still asleep, so there is a safe head to jump to on either side.
    for (const cell of [at(3, 0), at(3, 6)]) addDoll(s, 'needle', cell);
    for (const cell of [at(1, 5), at(5, 1)]) addDoll(s, 'needle', cell).dizzy = 1;
    aimAll(s, ev);
  } else deal(s, ev, () => { if (s.crown) s.crown.on = crownHead(s, start); });
  return s;
}

export function clone(s) {
  return {
    ...s,
    hats: s.hats.map((h) => ({ ...h, trims: [...h.trims] })),
    dolls: s.dolls.map((d) => ({ ...d, atk: d.atk ? { ...d.atk, cells: [...d.atk.cells] } : null })),
    walls: [...s.walls], holes: [...s.holes], order: [...s.order],
    crown: s.crown ? { ...s.crown } : null,
    stats: { ...s.stats }, floorStats: s.floorStats ? { ...s.floorStats } : null,
    turnKo: { ...s.turnKo, by: [...s.turnKo.by] },
  };
}

// ---------- looking at the board ----------

export const dollAt = (s, cell) => s.dolls.find((d) => d.cell === cell) || null;
export const dollById = (s, id) => s.dolls.find((d) => d.id === id) || null;
export const wearerOf = (s, i = s.active) => dollById(s, s.hats[i].on);
export const hatOn = (s, id) => s.hats.findIndex((h) => h.on === id);
const floorHatAt = (s, cell) => s.hats.some((h) => h.on === null && h.cell === cell);
const open = (s, cell) => cell >= 0 && !s.walls.includes(cell) && !s.holes.includes(cell) && !dollAt(s, cell) && !floorHatAt(s, cell);
function freeCells(s) {
  const out = [];
  for (let i = 0; i < CELLS; i++) if (open(s, i)) out.push(i);
  return out;
}

function slide(s, x, dr, dc) {
  for (;;) {
    const y = at(rowOf(x) + dr, colOf(x) + dc);
    if (!open(s, y)) return x;
    x = y;
  }
}
export function walkCells(s, d) {
  const out = [];
  const r = rowOf(d.cell), c = colOf(d.cell);
  if (d.type === 'needle' || d.type === 'scissors') {
    for (const [dr, dc] of d.type === 'needle' ? ORTH : DIAG) {
      for (let k = 1; k < N; k++) {
        const x = at(r + dr * k, c + dc * k);
        if (!open(s, x)) break;
        if (s.room === 'wax' && k > 1) out.pop(); // on wax you only stop where something stops you
        out.push(x);
      }
    }
  } else {
    for (const [dr, dc] of d.type === 'spring' ? KNIGHT : ALL) {
      let x = at(r + dr, c + dc);
      if (!open(s, x)) continue;
      if (s.room === 'wax' && d.type !== 'spring') x = slide(s, x, dr, dc);
      out.push(x);
    }
  }
  return out;
}

/** Heads hat i can reach: [{ id, cell, path }]. The path is the line it flies along. */
export function jumpTargets(s, i = s.active) {
  const h = s.hats[i];
  const has = (t) => h.trims.includes(t);
  const found = new Map();
  const add = (d, path) => {
    if (s.crown && s.crown.on === d.id) return;
    const old = found.get(d.id);
    if (!old || old.path.length > path.length) found.set(d.id, { id: d.id, cell: d.cell, path: [...path, d.cell] });
  };
  const noDiag = s.mode === 'run' && HATS[h.kind].noDiag;
  for (const dir of noDiag ? ORTH : ALL) {
    let [dr, dc] = dir;
    let r = rowOf(h.cell), c = colOf(h.cell), bounced = false, hops = has('feather') ? 1 : 0;
    const path = [h.cell];
    for (let k = 0; k < 2 * N; k++) {
      let x = at(r + dr, c + dc);
      if (x < 0) {
        if (!has('rubber') || bounced || !dr || !dc) break;
        bounced = true;
        if (r + dr < 0 || r + dr >= N) dr = -dr;
        if (c + dc < 0 || c + dc >= N) dc = -dc;
        x = at(r + dr, c + dc);
      }
      r += dr; c += dc;
      if (x === h.cell || s.walls.includes(x)) break;
      const d = dollAt(s, x);
      if (d) {
        add(d, path);
        if (hops-- <= 0) break;
      }
      path.push(x);
    }
  }
  if (has('ribbon')) {
    for (const [dr, dc] of KNIGHT) {
      const x = at(rowOf(h.cell) + dr, colOf(h.cell) + dc);
      const d = x >= 0 && dollAt(s, x);
      if (d) add(d, [h.cell]);
    }
  }
  return [...found.values()];
}

/** Every legal action of hat i. A target square never means two different things. */
export function legalActions(s, i = s.active) {
  const w = wearerOf(s, i);
  const out = jumpTargets(s, i).map((t) => ({ k: 'jump', to: t.cell, id: t.id, path: t.path }));
  if (w) for (const to of walkCells(s, w)) out.push({ k: 'walk', to });
  out.push({ k: 'wait', to: s.hats[i].cell });
  return out;
}

/** The squares doll type `type` standing on `from` would hit when aiming at `target`, or null. */
export function attackCells(s, type, from, target) {
  const r = rowOf(from), c = colOf(from), tr = rowOf(target), tc = colOf(target);
  const ok = (x) => x >= 0 && !s.walls.includes(x);
  const around = (list, a, b) => list.map(([dr, dc]) => at(a + dr, b + dc)).filter(ok);
  switch (type) {
    case 'needle':
    case 'scissors': {
      const dr = Math.sign(tr - r), dc = Math.sign(tc - c);
      const straight = dr === 0 || dc === 0;
      if (type === 'needle' ? !straight : straight || Math.abs(tr - r) !== Math.abs(tc - c)) return null;
      const cells = [];
      for (let k = 1; k < N; k++) {
        const x = at(r + dr * k, c + dc * k);
        if (!ok(x)) break;
        cells.push(x);
      }
      return cells.includes(target) ? cells : null;
    }
    case 'iron': return dist(from, target) <= 3 ? [target, ...around(ORTH, tr, tc)] : null;
    case 'magnet': return dist(from, target) <= 4 ? [target, ...around(DIAG, tr, tc)] : null;
    case 'spring': { const cells = around(KNIGHT, r, c); return cells.includes(target) ? cells : null; }
    case 'cushion': return dist(from, target) <= 1 ? [from, ...around(ALL, r, c)] : null;
    case 'thimble': return dist(from, target) <= 1 ? around(ALL, r, c) : null;
  }
  return null;
}
const burstCells = (s, cell) => [cell, ...ALL.map(([dr, dc]) => at(rowOf(cell) + dr, colOf(cell) + dc)).filter((x) => x >= 0 && !s.walls.includes(x))];

/** All squares that get hit whatever you do with your head, including pincushions set off by others.
 *  Your own pincushion is left out: it only bursts if you stay or jump off, and the preview shows that. */
export function dangerCells(s) {
  if (s.room === 'draft' || s.room === 'carousel') { s = clone(s); drift(s, []); }
  const hit = new Set();
  const burst = new Set();
  for (const d of s.dolls) {
    if (hatOn(s, d.id) >= 0) continue;
    if (d.lit) burst.add(d.id);
    else if (d.atk) d.atk.cells.forEach((x) => hit.add(x));
  }
  const done = new Set();
  for (let more = true; more;) {
    more = false;
    for (const d of s.dolls) {
      if (done.has(d.id) || hatOn(s, d.id) >= 0) continue;
      if (burst.has(d.id) || (d.type === 'cushion' && hit.has(d.cell))) {
        done.add(d.id); more = true;
        burstCells(s, d.cell).forEach((x) => hit.add(x));
      }
    }
  }
  return hit;
}

// ---------- acting ----------

function knockOut(s, d, by, ev, how) {
  s.dolls.splice(s.dolls.indexOf(d), 1);
  const worn = hatOn(s, d.id);
  if (worn < 0) {
    s.turnKo.n++;
    s.turnKo.by[by]++;
    if (d.shoved) s.turnKo.shoved++;
  } else { s.hats[worn].on = null; s.hats[worn].cell = d.cell; }
  if (s.crown && s.crown.on === d.id) { s.crown.jewels--; s.crown.on = null; s.turnKo.jewels++; ev.push({ t: 'jewel', cell: d.cell, left: s.crown.jewels }); }
  if (d.gift && s.mode === 'run' && worn < 0) { s.thread += 2; ev.push({ t: 'gift', cell: d.cell }); }
  ev.push({ t: 'ko', id: d.id, cell: d.cell, how, worn });
}

// Iron: neighbours one square outwards. Magnet: first doll on each line one square closer.
function shift(s, center, inward, by, ev) {
  const moves = [];
  for (const [dr, dc] of ALL) {
    for (let k = 1; k < (inward ? N : 2); k++) {
      const x = at(rowOf(center) + dr * k, colOf(center) + dc * k);
      if (x < 0 || s.walls.includes(x)) break;
      const d = dollAt(s, x);
      if (!d) continue;
      if (inward && k === 1) break;
      const sign = inward ? -1 : 1;
      moves.push([d, at(rowOf(x) + dr * sign, colOf(x) + dc * sign), dr * sign, dc * sign]);
      break;
    }
  }
  const moved = [];
  for (const [d, first, dr, dc] of moves) {
    let to = first;
    if (to < 0 || s.walls.includes(to) || dollAt(s, to) || floorHatAt(s, to)) { moved.push({ id: d.id, to: d.cell, dir: to }); continue; }
    if (s.room === 'wax' && !s.holes.includes(to)) {
      to = slide(s, to, dr, dc);
      const next = at(rowOf(to) + dr, colOf(to) + dc);
      if (s.holes.includes(next)) to = next;
    }
    d.cell = to; d.shoved = true;
    const worn = hatOn(s, d.id);
    if (worn >= 0) s.hats[worn].cell = to;
    moved.push({ id: d.id, to });
  }
  if (moved.length) ev.push({ t: 'shift', center, inward, moved });
  for (const [d] of moves) {
    if (!s.holes.includes(d.cell)) continue;
    const worn = hatOn(s, d.id);
    if (worn >= 0) { // a worn doll tumbles into the hole, the hat stays on the edge
      const edge = landingSpot(s, d.cell);
      knockOut(s, d, by, ev, 'hole');
      s.hats[worn].cell = edge; s.hats[worn].floorTurns = 0;
      ev.push({ t: 'thrown', hat: worn, to: edge, from: d.cell });
    } else knockOut(s, d, by, ev, 'hole');
  }
}

/** Where a hat lands when it comes off: a free square nearby that sees as many heads as possible. */
function landingSpot(s, cell) {
  for (let ring = 1; ring < N; ring++) {
    let best = -1, score = -1;
    for (let x = 0; x < CELLS; x++) {
      if (dist(x, cell) !== ring || !open(s, x)) continue;
      const seen = heads(s, x);
      if (seen > score) { score = seen; best = x; }
    }
    if (best >= 0) return best;
  }
  return cell;
}
function heads(s, cell) {
  let n = 0;
  for (const [dr, dc] of ALL) {
    for (let k = 1; k < N; k++) {
      const x = at(rowOf(cell) + dr * k, colOf(cell) + dc * k);
      if (x < 0 || s.walls.includes(x)) break;
      const d = dollAt(s, x);
      if (d) { if (!s.crown || s.crown.on !== d.id) n++; break; }
    }
  }
  return n;
}

function perform(s, i, a, ev) {
  const h = s.hats[i];
  const w = wearerOf(s, i);
  if (a.k === 'walk') {
    ev.push({ t: 'walk', hat: i, id: w.id, from: w.cell, to: a.to });
    w.cell = h.cell = a.to;
    s.stats.walks++;
    if (s.floorStats) s.floorStats.walks++;
    if (w.type === 'iron') shift(s, a.to, false, i, ev);
    if (w.type === 'magnet') shift(s, a.to, true, i, ev);
  } else if (a.k === 'jump') {
    const d = dollById(s, a.id);
    const from = h.cell;
    if (w) {
      w.dizzy = 1;
      if (w.type === 'cushion' || (h.trims.includes('lining') && w.patience <= 1)) w.lit = true;
      w.patience = PATIENCE;
    }
    const other = hatOn(s, d.id);
    h.on = d.id; h.cell = d.cell; h.fresh = true;
    d.atk = null; d.lit = false; d.doze = false; d.dizzy = 0; d.gift = false;
    d.patience = maxPatience(s, h);
    ev.push({ t: 'jump', hat: i, id: d.id, from, to: d.cell, path: a.path || [from, d.cell], left: w ? w.id : null, lit: !!(w && w.lit) });
    if (other >= 0) {
      const o = s.hats[other];
      o.on = null; o.cell = landingSpot(s, d.cell);
      ev.push({ t: 'thrown', hat: other, to: o.cell, from: d.cell, steal: true });
    }
    s.stats.jumps++;
    if (h.trims.includes('lead')) shift(s, h.cell, false, i, ev);
    if (h.trims.includes('buckle')) shift(s, h.cell, true, i, ev);
  } else ev.push({ t: 'wait', hat: i });
}

export const RING = [8, 9, 10, 11, 12, 19, 26, 33, 40, 39, 38, 37, 36, 29, 22, 15];
export const WINDS = ORTH;
/** Rooms that move everybody after your turn and before the shots land. */
function drift(s, ev) {
  const moved = [];
  if (s.room === 'carousel') {
    const next = (c) => (RING.includes(c) ? RING[(RING.indexOf(c) + 1) % RING.length] : c);
    for (const d of s.dolls) if (RING.includes(d.cell)) { d.cell = next(d.cell); moved.push({ id: d.id, to: d.cell }); }
    s.hats.forEach((h) => { h.cell = next(h.cell); });
    ev.push({ t: 'drift', moved, hats: s.hats.map((h) => h.cell) });
  } else if (s.room === 'draft') {
    const [dr, dc] = WINDS[s.wind];
    const far = (d) => rowOf(d.cell) * dr + colOf(d.cell) * dc;
    const fell = [];
    for (const d of [...s.dolls].sort((a, b) => far(b) - far(a))) {
      if (hatOn(s, d.id) >= 0) continue; // whoever wears you holds on tight
      const to = at(rowOf(d.cell) + dr, colOf(d.cell) + dc);
      if (to < 0 || s.walls.includes(to) || dollAt(s, to) || floorHatAt(s, to)) continue;
      d.cell = to; moved.push({ id: d.id, to });
      if (s.holes.includes(to)) { fell.push(d); s.dolls.splice(s.dolls.indexOf(d), 1); }
    }
    s.dolls.push(...fell);
    ev.push({ t: 'drift', moved, wind: s.wind });
    for (const d of fell) knockOut(s, d, d.atk ? d.atk.hat : s.order[s.order.length - 1], ev, 'hole');
  }
}

function strike(s, ev) {
  drift(s, ev);
  const by = new Map(); // square -> hat that drew the shot there
  const shots = [];
  const queue = [];
  for (const d of s.dolls) {
    if (hatOn(s, d.id) >= 0) continue;
    if (d.lit) queue.push(d);
    else if (d.atk) {
      shots.push({ id: d.id, type: d.type, from: d.atk.from, cells: d.atk.cells, target: d.atk.cell, decree: d.atk.decree });
      for (const x of d.atk.cells) if (!by.has(x)) by.set(x, d.atk.hat);
    }
  }
  if (shots.length) ev.push({ t: 'fire', shots });
  const struck = new Set();
  const gone = [];
  const hatHit = s.hats.map(() => false);
  const hitDoll = (d, hat, how) => {
    if (struck.has(d.id)) return;
    struck.add(d.id);
    const worn = hatOn(s, d.id);
    if (d.armor) { d.armor = false; ev.push({ t: 'clang', id: d.id, cell: d.cell }); return; }
    if (worn >= 0) hatHit[worn] = true;
    if (d.type === 'cushion' && !queue.includes(d)) queue.push(d);
    gone.push([d, hat, how]);
  };
  const sweep = (cells, hatFor, how) => {
    for (const d of [...s.dolls]) if (cells.has(d.cell)) hitDoll(d, hatFor(d.cell), how);
    s.hats.forEach((h, i) => { if (h.on === null && cells.has(h.cell)) hatHit[i] = true; });
  };
  sweep(new Set(by.keys()), (x) => by.get(x), 'shot');
  const flush = () => { for (const [d, hat, how] of gone.splice(0)) knockOut(s, d, hat, ev, how); };
  flush();
  for (let q = 0; q < queue.length; q++) { // chain reactions, one bang after the other
    const d = queue[q];
    const cells = burstCells(s, d.cell);
    const owner = by.get(d.cell) ?? (d.atk ? d.atk.hat : s.order[s.order.length - 1]);
    s.turnKo.bursts++;
    ev.push({ t: 'burst', id: d.id, cell: d.cell, cells, chain: q });
    d.lit = false;
    if (s.dolls.includes(d)) hitDoll(d, owner, 'burst');
    sweep(new Set(cells), () => owner, 'burst');
    flush();
  }
  return hatHit;
}

/** What hat i would suffer from this action: true if it keeps every stitch. */
export function isSafe(s, i, a) {
  const t = clone(s);
  const h = t.hats[i];
  const onFloor = h.on === null;
  perform(t, i, a, []);
  const hit = strike(t, []);
  return !hit[i] && !(onFloor && h.on === null);
}
/** Dry run of an action for previews and bots: the state after the strike plus what happened. */
export function preview(s, a, i = s.active) {
  const t = clone(s);
  const ev = [];
  t.turnKo = emptyTurn();
  const onFloor = t.hats[i].on === null;
  perform(t, i, a, ev);
  const hit = strike(t, ev);
  return { state: t, ev, ko: t.turnKo.n, jewels: t.turnKo.jewels, bursts: t.turnKo.bursts, shoved: t.turnKo.shoved, safe: !hit[i] && !(onFloor && t.hats[i].on === null), otherHit: hit[1 - i] || false };
}

/** Plays one action of the active hat. Mutates s and returns the list of events, in order. */
export function act(s, a) {
  const ev = [];
  if (s.phase !== 'play') return ev;
  const i = s.active;
  perform(s, i, a, ev);
  const pos = s.order.indexOf(i);
  if (pos < s.order.length - 1) { // duel: the other hat still has to act before the shots land
    s.active = s.order[pos + 1];
    ev.push({ t: 'pass', hat: s.active });
    return ev;
  }
  endRound(s, ev);
  return ev;
}

function endRound(s, ev) {
  const hit = strike(s, ev);
  const k = s.turnKo;
  if (k.n > 0) {
    s.hats.forEach((h, i) => { const n = s.mode === 'run' ? (i === 0 ? k.n : 0) : k.by[i]; h.score += 10 * n * n; h.kos += n; });
    s.stats.kos += k.n;
    s.stats.best = Math.max(s.stats.best, k.n);
    if (s.mode === 'run') { s.ko += k.n; s.hats[0].score += 100 * k.jewels; }
  }
  const wound = s.mode === 'run' && k.n >= REWIND ? 1 : 0;
  if (wound) s.thread++;
  ev.push({ t: 'tally', wound, n: k.n, points: s.mode === 'run' ? 10 * k.n * k.n + 100 * k.jewels : 0, bursts: k.bursts, shoved: k.shoved, by: [...k.by], jewels: k.jewels });
  s.hats.forEach((h, i) => {
    const headless = h.on === null && h.floorTurns > 0;
    if (hit[i] || headless) {
      h.stitches--; s.stats.hits++;
      if (s.floorStats) s.floorStats.hits++;
      s.cause = hit[i] ? 'hit' : 'headless';
      ev.push({ t: 'hurt', hat: i, left: h.stitches, why: s.cause });
    }
    const w = dollById(s, h.on);
    if (w && !h.fresh) {
      w.patience--;
      if (w.patience <= 0) {
        h.on = null; h.cell = landingSpot(s, w.cell);
        w.dizzy = 1; w.patience = PATIENCE;
        ev.push({ t: 'thrown', hat: i, to: h.cell, from: w.cell });
      }
    }
    h.fresh = false;
    h.floorTurns = h.on === null ? h.floorTurns + 1 : 0;
  });
  s.turns++;
  for (const d of s.dolls) d.shoved = false;
  s.lastTurn = { ...k };
  s.turnKo = emptyTurn();
  if (s.mode === 'duel') return endDuelRound(s, ev);

  const h = s.hats[0];
  s.floorStats.turns++;
  s.thread--;
  const cleared = s.crown ? s.crown.jewels <= 0 : s.ko >= s.quota;
  if (h.stitches > 0 && cleared) {
    s.phase = 'cleared';
    const bonus = 50 + 10 * Math.max(0, s.thread) + (s.floorStats.hits ? 0 : 30);
    h.score += bonus;
    if (s.crown) h.stitches = Math.min(h.max, h.stitches + 1);
    ev.push({ t: 'cleared', bonus, thread: Math.max(0, s.thread), clean: !s.floorStats.hits, floor: s.floor });
    s.won = s.won || s.floor >= LAST_FLOOR;
    s.offers = makeOffers(s);
    return;
  }
  if (h.stitches > 0 && s.thread < 0) {
    h.stitches--; s.cause = 'thread'; s.floorStats.hits++;
    ev.push({ t: 'hurt', hat: 0, left: h.stitches, why: 'thread' });
  }
  if (h.stitches <= 0) { s.phase = 'over'; ev.push({ t: 'over' }); return; }
  if (s.room === 'draft') s.wind = (s.wind + 1) % 4;
  deal(s, ev);
}

function endDuelRound(s, ev) {
  const [a, b] = s.hats;
  const dead = a.stitches <= 0 || b.stitches <= 0;
  const late = s.round >= DUEL_ROUNDS;
  let winner = null;
  if (dead || late) {
    if (a.stitches !== b.stitches) winner = a.stitches > b.stitches ? 0 : 1;
    else if (a.score !== b.score) winner = a.score > b.score ? 0 : 1;
    else if (dead) { a.stitches = b.stitches = 1; } // both fell with equal points: one more round decides
  }
  if (winner !== null) {
    s.phase = 'over'; s.winner = winner;
    ev.push({ t: 'over', winner });
    return;
  }
  s.round++;
  s.order.reverse();
  s.active = s.order[0];
  if (s.room === 'draft') s.wind = (s.wind + 1) % 4;
  if (s.round === 3) s.cfg.pool.iron = 2;
  if (s.round === 5) { s.cfg.pool.cushion = 3; s.cfg.pop = 7; }
  if (s.round === 7) { s.cfg.pool.spring = 2; s.cfg.pool.magnet = 2; s.cfg.pop = 8; }
  refill(s, ev);
  aimAll(s, ev);
}

// ---------- between floors ----------

/** Not every floor offers a trim: a run ends with about half of them, so builds stay different. */
const sewingFloor = (f) => f <= 2 || f % 2 === 1;
/** The other floors end at two trapdoors: which rule do you bend next, and what do you get for it? */
function makeDoors(s) {
  const h = s.hats[0];
  const rooms = ROOMS.filter((r) => r !== s.room);
  const gifts = GIFTS.filter((g) => g !== 'mend' || h.stitches < h.max);
  return [0, 1].map(() => {
    const room = rooms.splice(Math.floor(random(s) * rooms.length), 1)[0];
    const fit = gifts.filter((g) => g !== 'glue' || room !== 'hot');
    const gift = pick(s, fit);
    gifts.splice(gifts.indexOf(gift), 1);
    if (!gifts.some((g) => g !== 'glue')) gifts.push('thread');
    return `door:${room}:${gift}`;
  });
}
function makeOffers(s) {
  if (!sewingFloor(s.floor)) return makeDoors(s);
  const h = s.hats[0];
  const pool = s.unlocked.filter((t) => !h.trims.includes(t) && !(t === 'buckle' && h.trims.includes('lead')) && !(t === 'lead' && h.trims.includes('buckle')));
  const out = [];
  const want = h.stitches < h.max ? 2 : 3;
  while (out.length < want && pool.length) out.push(pool.splice(Math.floor(random(s) * pool.length), 1)[0]);
  if (h.stitches < h.max) out.push('mend');
  if (!out.length) out.push('mend');
  return out;
}
/** Takes one of the offers and falls to the next floor. */
export function choose(s, offer) {
  const ev = [];
  if (s.phase !== 'cleared' || !s.offers.includes(offer)) return ev;
  const h = s.hats[0];
  const [kind, room, gift] = offer.split(':');
  if (offer === 'mend' || gift === 'mend') h.stitches = Math.min(h.max, h.stitches + 1);
  else if (kind !== 'door' && offer !== 'fall') h.trims.push(offer);
  enterFloor(s, ev, room, gift);
  return ev;
}

// ---------- the dolls' side ----------

/** Drops in new dolls and lets everyone aim. Of a few throws it keeps the first one that leaves a real
 *  choice: several safe moves that do not all achieve the same, and one worth finding. */
function deal(s, ev, crown = () => {}) {
  let best = null;
  for (let i = 0; i < 5; i++) {
    const t = clone(s), e = [];
    const run = () => { refill(s, e); crown(); aimAll(s, e); return richness(s); };
    const score = run();
    const got = { state: { ...s }, e, score };
    if (!best || score > best.score) best = got;
    const { rng } = s;
    if (score >= 4) break;
    Object.assign(s, t, { rng });
  }
  const { rng } = s;
  Object.assign(s, best.state, { rng });
  ev.push(...best.e);
}
function richness(s) {
  const ok = legalActions(s, 0).filter((a) => a.k !== 'wait').map((a) => preview(s, a, 0)).filter((p) => p.safe).map((p) => p.ko + 2 * p.jewels);
  const top = Math.max(0, ...ok);
  return Math.min(3, new Set(ok).size) + (top >= 3 ? 1 : 0) - (ok.length < 2 ? 2 : 0) - (top < 2 ? 1 : 0);
}

function refill(s, ev) {
  const others = s.dolls.filter((d) => hatOn(s, d.id) < 0).length;
  const want = Math.min(4, s.cfg.pop - others);
  const born = [];
  for (let i = 0; i < want; i++) {
    const spots = freeCells(s).filter((x) => s.hats.every((h) => dist(x, h.cell) >= 2));
    if (!spots.length) break;
    const type = pickWeighted(s, s.cfg.pool);
    const d = addDoll(s, type, pick(s, spots));
    born.push({ id: d.id, type, cell: d.cell });
  }
  if (born.length) ev.push({ t: 'drop', born });
}

function crownHead(s, near) {
  const free = s.dolls.filter((d) => hatOn(s, d.id) < 0);
  if (!free.length) return null;
  return free.sort((a, b) => Math.abs(dist(b.cell, near) - 3) < Math.abs(dist(a.cell, near) - 3) ? 1 : -1)[0].id;
}

function targetHat(s, d) {
  if (s.hats.length === 1) return 0;
  const a = dist(d.cell, s.hats[0].cell), b = dist(d.cell, s.hats[1].cell);
  return a === b ? (d.id + s.round) % 2 : a < b ? 0 : 1;
}

function aimAll(s, ev) {
  if (s.crown && s.crown.jewels > 0) {
    const old = s.crown.on;
    if (old === null || !dollById(s, old) || s.floorStats.turns % 3 === 2) {
      const from = dollById(s, old);
      const heir = s.dolls.filter((d) => d.id !== old && hatOn(s, d.id) < 0);
      if (heir.length) {
        const near = from ? from.cell : s.hats[0].cell;
        heir.sort((a, b) => dist(a.cell, near) - dist(b.cell, near) || a.id - b.id);
        s.crown.on = heir[from ? 0 : heir.length - 1].id;
        ev.push({ t: 'crown', to: s.crown.on, from: old });
      }
    }
  }
  if (s.room === 'courier' && s.mode === 'run' && !s.dolls.some((d) => d.gift)) {
    const list = s.dolls.filter((d) => hatOn(s, d.id) < 0 && s.crown?.on !== d.id);
    if (list.length) { const d = pick(s, list); d.gift = true; ev.push({ t: 'courier', id: d.id }); }
  }
  const steps = [];
  for (const d of s.dolls) {
    d.atk = null; d.lit = false; d.doze = false;
    if (hatOn(s, d.id) >= 0) continue;
    if (d.dizzy === 1) { d.dizzy = 2; continue; }
    d.dizzy = 0;
    const hat = targetHat(s, d);
    const goal = s.hats[hat].cell;
    let cells = attackCells(s, d.type, d.cell, goal);
    if (!cells) {
      // Not in range: take the step that brings the hat into range. They never think about each other.
      let best = null;
      for (const x of walkCells(s, d)) {
        const c = attackCells(s, d.type, x, goal);
        const score = (c ? 100 + s.dolls.filter((o) => o !== d && hatOn(s, o.id) < 0 && c.includes(o.cell)).length * 3 : 0) - dist(x, goal) - dist(x, d.cell) * 0.5;
        if (!best || score > best.score) best = { x, c, score };
      }
      if (best && (best.c || dist(best.x, goal) < dist(d.cell, goal))) {
        steps.push({ id: d.id, from: d.cell, to: best.x });
        d.cell = best.x; cells = best.c;
      }
    }
    let decree = false;
    if (!cells && s.crown && s.crown.on === d.id) { cells = attackCells({ ...s }, 'iron', goal, goal); decree = true; }
    if (!cells) continue;
    if (d.type === 'cushion' && !decree) { d.lit = true; d.atk = { cells: [], from: d.cell, cell: goal, hat }; }
    else d.atk = { cells, from: d.cell, cell: goal, hat, decree };
  }
  if (steps.length) ev.push({ t: 'steps', steps });
  makeFair(s, ev);
  ev.push({ t: 'aim' });
}

/** The promise of the game: before every turn each hat has at least one move that costs nothing. */
export function hasSafeMove(s, i = s.active) {
  return legalActions(s, i).some((a) => isSafe(s, i, a));
}
/** Early floors are kinder: they leave more than the one safe move that is always guaranteed. */
const wantedSafe = (s) => (s.mode === 'duel' ? 1 : s.floor === 1 ? 3 : s.floor === 2 ? 2 : 1);
export function countSafe(s, i, cap = 99) {
  let n = 0;
  for (const a of legalActions(s, i)) if (isSafe(s, i, a) && ++n >= cap) break;
  return n;
}
function makeFair(s, ev) {
  for (let i = 0; i < s.hats.length; i++) {
    const h = s.hats[i];
    if (h.on === null && !jumpTargets(s, i).length) {
      // Headless with nobody in sight: a friendly doll drops in next to the hat.
      const spots = freeCells(s).filter((x) => dist(x, h.cell) === 1 && (!(s.mode === 'run' && HATS[h.kind].noDiag) || rowOf(x) === rowOf(h.cell) || colOf(x) === colOf(h.cell)));
      if (spots.length) {
        const d = addDoll(s, pickWeighted(s, s.cfg.pool), spots[0]);
        d.dizzy = 2;
        ev.push({ t: 'drop', born: [{ id: d.id, type: d.type, cell: d.cell }] });
      }
    }
    const want = h.on === null ? 1 : wantedSafe(s);
    for (let guard = 0; guard < 40; guard++) {
      const now = countSafe(s, i, want);
      const armed = s.dolls.filter((d) => d.atk && hatOn(s, d.id) < 0);
      if (now >= want || !armed.length || (now > 0 && armed.length <= 2)) break;
      // Send as few to sleep as possible: the one whose shot blocks the most.
      let nap = null, most = -1;
      for (const d of armed) {
        const keep = [d.atk, d.lit];
        d.atk = null; d.lit = false;
        const n = countSafe(s, i, want);
        [d.atk, d.lit] = keep;
        if (n > most) { most = n; nap = d; }
      }
      nap.atk = null; nap.lit = false; nap.doze = true;
    }
  }
}
