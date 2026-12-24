import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../public/js/game.js';
import { BOTS, rng } from '../tools/bots.js';

const blank = (dolls, hatOn = 0, extra = {}) => {
  const s = G.newRun({ seed: 1 });
  s.floor = 5; s.walls = []; s.holes = []; s.quota = 99; s.thread = 9; s.crown = null;
  s.dolls = dolls.map(([type, r, c], i) => ({ id: i + 1, type, cell: G.at(r, c), patience: 3, dizzy: 0, atk: null, lit: false, armor: type === 'thimble', doze: false }));
  s.hats[0].on = s.dolls[hatOn].id; s.hats[0].cell = s.dolls[hatOn].cell; s.hats[0].fresh = false;
  Object.assign(s, extra);
  for (const d of s.dolls) {
    if (d.id === s.hats[0].on) continue;
    const cells = G.attackCells(s, d.type, d.cell, s.hats[0].cell);
    if (cells) d.type === 'cushion' ? (d.lit = true, d.atk = { cells: [], from: d.cell, cell: s.hats[0].cell, hat: 0 }) : (d.atk = { cells, from: d.cell, cell: s.hats[0].cell, hat: 0 });
  }
  return s;
};
const jumpTo = (s, r, c) => G.legalActions(s).find((a) => a.k === 'jump' && a.to === G.at(r, c));
const walkTo = (s, r, c) => G.legalActions(s).find((a) => a.k === 'walk' && a.to === G.at(r, c));

test('the promise: a safe move exists on every one of thousands of boards', () => {
  let boards = 0;
  const floors = new Set();
  for (const [bot, runs] of [['masher', 250], ['beginner', 110], ['greedy', 22]]) {
    for (let i = 0; i < runs; i++) {
      const hat = Object.keys(G.HATS)[i % 5];
      const s = G.newRun({ seed: `${bot}${i}`, hat, knot: i % 6, unlocked: G.TRIMS });
      const r = rng(i + 1);
      while (s.phase !== 'over' && s.turns < 250) {
        if (s.phase === 'cleared') { G.choose(s, s.offers[Math.floor(r() * s.offers.length)]); continue; }
        boards++; floors.add(s.floor);
        assert.ok(G.hasSafeMove(s, 0), `${bot} ${i} turn ${s.turns} floor ${s.floor}`);
        if (s.hats[0].on === null) assert.ok(G.jumpTargets(s, 0).length, 'a headless hat always sees a head');
        G.act(s, BOTS[bot](s, r));
      }
    }
  }
  assert.ok(boards > 5000, `only ${boards} boards`);
  assert.ok(floors.size > 12, 'reaches the endless floors too');
});

test('the promise also holds for both hats at the start of every duel round', () => {
  let boards = 0;
  for (let i = 0; i < 120; i++) {
    const trims = [[G.TRIMS[i % 8]], [G.TRIMS[(i + 3) % 8]]];
    const s = G.newDuel({ seed: `duel${i}`, first: i % 2, trims }), r = rng(i);
    while (s.phase === 'play' && s.round < 40) {
      if (s.active === s.order[0]) { boards++; assert.ok(G.hasSafeMove(s, 0) && G.hasSafeMove(s, 1), `duel ${i} round ${s.round}`); }
      G.act(s, BOTS[i % 3 ? 'beginner' : 'masher'](s, r));
    }
    assert.equal(s.phase, 'over'); assert.ok(s.winner === 0 || s.winner === 1);
  }
  assert.ok(boards > 500);
});

test('what the board announces is exactly what lands', () => {
  for (let i = 0; i < 60; i++) {
    const s = G.newRun({ seed: `mark${i}`, unlocked: G.TRIMS }), r = rng(i);
    while (s.phase === 'play' && s.turns < 40) {
      const red = G.dangerCells(s), p = G.preview(s, { k: 'wait', to: s.hats[0].cell });
      const hit = new Set(p.ev.flatMap((e) => (e.t === 'fire' ? e.shots.flatMap((x) => x.cells) : e.t === 'burst' ? e.cells : [])));
      if (G.wearerOf(s, 0)?.type !== 'cushion') assert.deepEqual([...hit].sort(), [...red].sort());
      else for (const c of red) assert.ok(hit.has(c));
      G.act(s, BOTS.beginner(s, r));
    }
  }
});

test('the first turn is a visible success: any way off the red row knocks out two or three', () => {
  const s = G.newRun({ seed: 'opening' });
  for (const a of G.legalActions(s).filter((x) => !G.dangerCells(s).has(x.to))) {
    const p = G.preview(s, a);
    assert.ok(p.safe && p.ko >= 2, JSON.stringify(a));
  }
});

test('a jump leaves the old head in the line of fire, and taking a head cancels its shot', () => {
  const s = blank([['needle', 3, 3], ['needle', 3, 0], ['needle', 0, 3]]);
  const p = G.preview(s, jumpTo(s, 0, 3));
  assert.equal(p.ko, 1); assert.ok(p.safe);
  assert.ok(!G.preview(s, { k: 'wait', to: s.hats[0].cell }).safe);
});

test('jumps need a clear line; feather, rubber and ribbon bend that rule', () => {
  const s = blank([['iron', 3, 0], ['iron', 3, 3], ['iron', 3, 6], ['iron', 4, 2]]);
  assert.ok(jumpTo(s, 3, 3)); assert.equal(jumpTo(s, 3, 6), undefined); assert.equal(jumpTo(s, 4, 2), undefined);
  s.hats[0].trims = ['feather']; assert.ok(jumpTo(s, 3, 6));
  s.hats[0].trims = ['ribbon']; assert.ok(jumpTo(s, 4, 2));
  const b = blank([['iron', 3, 0], ['iron', 1, 4]]); // up to (0,3), then down to (1,4)
  assert.equal(jumpTo(b, 1, 4), undefined); b.hats[0].trims = ['rubber']; assert.ok(jumpTo(b, 1, 4));
});

test('iron shoves, magnet pulls, and holes swallow', () => {
  const s = blank([['iron', 3, 3], ['scissors', 3, 5]], 0, { holes: [G.at(3, 6)] });
  assert.equal(G.preview(s, walkTo(s, 3, 4)).ko, 1);
  const m = blank([['magnet', 3, 0], ['scissors', 3, 5]]);
  assert.equal(G.dollById(G.preview(m, walkTo(m, 3, 1)).state, 2).cell, G.at(3, 4));
});

test('pincushions burst when left and set each other off', () => {
  const s = blank([['cushion', 3, 3], ['cushion', 3, 4], ['needle', 3, 5], ['needle', 0, 0]]);
  s.dolls.forEach((d) => { d.atk = null; d.lit = false; });
  const p = G.preview(s, jumpTo(s, 0, 0));
  assert.equal(p.ko, 3); assert.equal(p.bursts, 2); assert.ok(p.safe);
});

test('a thimble shrugs off one hit, also for the hat on top', () => {
  const s = blank([['thimble', 3, 3], ['needle', 3, 0]]);
  const p = G.preview(s, { k: 'wait', to: G.at(3, 3) });
  assert.ok(p.safe); assert.equal(G.dollById(p.state, 1).armor, false);
});

test('a head throws you off after three turns, and one turn on the floor is forgiven', () => {
  const s = blank([['iron', 3, 3], ['iron', 0, 0]], 0, { cfg: { pool: { iron: 1 }, pop: 1 } });
  for (let i = 0; i < 3; i++) { s.dolls.forEach((d) => { d.atk = null; d.lit = false; }); G.act(s, { k: 'wait', to: s.hats[0].cell }); }
  assert.equal(s.hats[0].on, null); assert.equal(s.hats[0].stitches, 3);
  s.dolls.forEach((d) => { d.atk = null; d.lit = false; });
  G.act(s, { k: 'wait', to: s.hats[0].cell });
  assert.equal(s.hats[0].stitches, 2); assert.equal(s.cause, 'headless');
});

test('several at once count by the square, and an empty spool costs a stitch per turn', () => {
  const s = blank([['needle', 3, 3], ['needle', 3, 0], ['needle', 3, 6]]);
  s.hats[0].score = 0; s.thread = 0;
  G.act(s, walkTo(s, 1, 3));
  assert.equal(s.hats[0].score, 40); assert.equal(s.hats[0].stitches, 2); assert.equal(s.cause, 'thread');
});

test('the crown loses a jewel per hit, cannot be jumped on, and moves to another head', () => {
  const s = blank([['needle', 3, 3], ['needle', 3, 0], ['needle', 3, 6], ['iron', 6, 0]], 0, { crown: { on: 3, jewels: 2, max: 2 } });
  assert.equal(jumpTo(s, 3, 6), undefined);
  G.act(s, walkTo(s, 1, 3));
  assert.equal(s.crown.jewels, 1); assert.ok(G.dollById(s, s.crown.on)); assert.notEqual(s.crown.on, 3);
});

test('duel: jumping onto the other hat throws it off', () => {
  const s = G.newDuel({ seed: 3 });
  s.dolls = s.dolls.filter((d) => G.hatOn(s, d.id) >= 0);
  const a = G.legalActions(s).find((x) => x.k === 'jump');
  const ev = G.act(s, a);
  assert.ok(ev.some((e) => e.steal)); assert.equal(s.hats[1].on, null); assert.equal(s.hats[0].on, a.id); assert.equal(s.active, 1);
});

test('same seed and moves give the same run, also after saving as JSON', () => {
  const play = (json) => {
    let s = G.newRun({ seed: 'daily-2030-01-01', unlocked: G.TRIMS }); const r = rng(4);
    while (s.phase !== 'over' && s.turns < 60) { if (json) s = JSON.parse(JSON.stringify(s)); if (s.phase === 'cleared') G.choose(s, s.offers[0]); else G.act(s, BOTS.greedy(s, r)); }
    return JSON.stringify(s);
  };
  assert.equal(play(false), play(true));
});

test('skill pays, and careful but dull play does not last for ever', () => {
  const med = {};
  for (const bot of ['masher', 'beginner', 'careful', 'greedy']) {
    const list = [];
    for (let i = 0; i < 30; i++) {
      const s = G.newRun({ seed: `skill${i}`, unlocked: G.TRIMS }), r = rng(i * 3 + 1);
      while (s.phase !== 'over' && s.turns < 500) { if (s.phase === 'cleared') G.choose(s, s.offers[0]); else G.act(s, BOTS[bot](s, r)); }
      assert.equal(s.phase, 'over', `${bot} never lost`);
      list.push([s.hats[0].score, s.turns]);
    }
    med[bot] = [0, 1].map((k) => list.map((x) => x[k]).sort((a, b) => a - b)[15]);
  }
  assert.ok(med.beginner[0] > med.masher[0] * 1.5 && med.careful[0] > med.beginner[0] && med.greedy[0] > med.careful[0] * 1.5, JSON.stringify(med));
  assert.ok(med.beginner[1] >= 10 && med.beginner[1] <= 45, `beginner turns ${med.beginner[1]}`);
});
