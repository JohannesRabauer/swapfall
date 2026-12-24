// node tools/duelsim.js [n]: length, winners and first-mover balance of a duel round.
import { newDuel, act, legalActions, preview, hasSafeMove } from '../public/js/game.js';
import { rng, beginner } from './bots.js';
const n = Number(process.argv[2]) || 200;
const smart = (s, r) => { let b = null; for (const a of legalActions(s)) { const p = preview(s, a); const v = (p.safe ? 0 : -6) + (p.otherHit ? 4 : 0) + p.ko * 0.7 + r() * 0.3 - (a.k === 'wait' ? 1 : 0); if (!b || v > b.v) b = { a, v }; } return b.a; };
for (const [name, bots] of [['beginner v beginner', [beginner, beginner]], ['smart v beginner', [smart, beginner]], ['smart v smart', [smart, smart]]]) {
  let wins = [0, 0], firstWins = 0, rounds = 0, steals = 0, stuck = 0, by = {};
  for (let i = 0; i < n; i++) {
    const s = newDuel({ seed: 'd' + i, first: i % 2 }), r = rng(i + 9); let g = 0;
    while (s.phase === 'play' && g++ < 200) { if (s.active === s.order[0] && !hasSafeMove(s)) stuck++; const ev = act(s, bots[s.active](s, r)); steals += ev.filter((e) => e.steal).length; }
    wins[s.winner]++; if (s.winner === i % 2) firstWins++; rounds += s.round; const k = s.hats.map((h) => h.stitches).sort().join('-'); by[k] = (by[k] || 0) + 1;
  }
  console.log(name, 'wins', wins, 'first mover', firstWins, 'rounds', (rounds / n).toFixed(1), 'steals', (steals / n).toFixed(1), 'stuck', stuck, JSON.stringify(by));
}
