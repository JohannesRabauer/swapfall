// node tools/sim.js [runs] [bot,bot] [knot] : how far do the bots get?
import { newRun, act, choose, clone, legalActions, isSafe, TRIMS, START_TRIMS } from '../public/js/game.js';
import { BOTS, rng } from './bots.js';
const runs = Number(process.argv[2]) || 100;
const names = (process.argv[3] || 'masher,beginner,careful,greedy,planner').split(',');
const knot = Number(process.argv[4]) || 0;
const hat = process.argv[5] || 'tophat';
const q = (l, p) => [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * p)];
for (const n of names) {
  const res = []; const fl = {}; const cause = {}; let ko = {}; let safe = 0, opts = 0, cnt = 0, naps = 0;
  const t0 = Date.now();
  for (let i = 0; i < runs; i++) {
    const s = newRun({ seed: 'sim' + i, knot, hat, unlocked: n === 'beginner' ? START_TRIMS : TRIMS });
    const r = rng(i * 77 + 5);
    while (s.phase !== 'over' && s.turns < 600) {
      if (s.phase === 'cleared') { const f = (fl[s.floor] ||= []); f.push([s.floorStats.turns, s.thread, s.floorStats.hits]); choose(s, s.offers.includes('mend') && s.hats[0].stitches < 2 ? 'mend' : s.offers[0]); continue; }
      if (cnt % 7 === 0) { const l = legalActions(s); opts += l.length - 1; safe += l.filter((a) => isSafe(s, 0, a)).length; naps += s.dolls.filter((d) => d.doze).length; }
      cnt++;
      act(s, BOTS[n](s, r));
      ko[s.lastTurn.n] = (ko[s.lastTurn.n] || 0) + 1;
    }
    res.push(s); cause[s.cause] = (cause[s.cause] || 0) + 1;
  }
  const T = res.map((s) => s.turns), S = res.map((s) => s.hats[0].score), F = res.map((s) => s.floor);
  console.log(`\n${n}: turns ${q(T, .1)}/${q(T, .5)}/${q(T, .9)} max ${q(T, 1)} | floor ${q(F, .1)}/${q(F, .5)}/${q(F, .9)} max ${q(F, 1)} | score ${q(S, .1)}/${q(S, .5)}/${q(S, .9)} | won ${res.filter((s) => s.won).length}/${runs} | ${JSON.stringify(cause)} | ${Date.now() - t0}ms`);
  console.log(`  options ${(opts / Math.ceil(cnt / 7)).toFixed(1)} safe ${(safe / Math.ceil(cnt / 7)).toFixed(1)} naps ${(naps / Math.ceil(cnt / 7)).toFixed(2)} ko/turn ${JSON.stringify(Object.fromEntries(Object.entries(ko).map(([k, v]) => [k, +(v / cnt).toFixed(2)])))}`);
  console.log('  ' + Object.entries(fl).map(([f, l]) => `F${f}: n${l.length} turns ${(l.reduce((a, b) => a + b[0], 0) / l.length).toFixed(1)} left ${(l.reduce((a, b) => a + b[1], 0) / l.length).toFixed(1)}`).join(' | '));
}
