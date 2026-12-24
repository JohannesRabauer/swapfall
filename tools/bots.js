// Bots of different skill. They see only what a player sees.
import { legalActions, preview, clone, act, hasSafeMove, dangerCells, jumpTargets } from '../public/js/game.js';

export function rng(seed) {
  let x = seed | 0;
  return () => { x = (x + 0x6d2b79f5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const any = (r, l) => l[Math.floor(r() * l.length)];
const real = (s) => { const l = legalActions(s).filter((a) => a.k !== 'wait'); return l.length ? l : legalActions(s); };

/** Taps anything that lights up. */
export const masher = (s, r) => any(r, real(s));
/** First run: mostly keeps off the red squares, overlooks them now and then, does not count hits. */
export const beginner = (s, r) => {
  const l = real(s);
  if (r() < 0.22) return any(r, l);
  const red = dangerCells(s);
  const ok = l.filter((a) => !red.has(a.to));
  return any(r, ok.length ? ok : l);
};
/** Dull but careful: any safe move, prefers walking to stay out of trouble. */
export const careful = (s, r) => {
  const ok = real(s).filter((a) => preview(s, a).safe);
  const walks = ok.filter((a) => a.k === 'walk');
  return any(r, walks.length ? walks : ok.length ? ok : legalActions(s));
};
const value = (p) => (p.safe ? 0 : -6) + p.ko + p.jewels * 4;
/** Sees the hits one move ahead. */
export const greedy = (s, r) => {
  let best = null;
  for (const a of real(s)) { const p = preview(s, a); const v = value(p) + (a.k === 'jump' ? 0.3 : 0) + r() * 0.2; if (!best || v > best.v) best = { a, v }; }
  return best.a;
};
/** Thinks one turn further, without knowing who will drop in. */
export const planner = (s, r) => {
  let best = null;
  for (const a of real(s)) {
    const p = preview(s, a);
    let v = value(p) + r() * 0.05;
    if (p.safe) {
      const t = clone(s);
      t.rng = Math.floor(r() * 1e9); // must not peek at the real future
      act(t, a);
      if (t.phase === 'play') { let f = -9; for (const b of real(t)) f = Math.max(f, value(preview(t, b))); v += 0.8 * f; }
      else if (t.phase === 'cleared') v += 6;
    }
    if (!best || v > best.v) best = { a, v };
  }
  return best.a;
};
export const BOTS = { masher, beginner, careful, greedy, planner };
export { hasSafeMove, jumpTargets };
