// Goals teach better play; each one unlocks something that changes how you play.
import { START_TRIMS, LAST_FLOOR, ROOMS } from './game.js';

export const GOALS = [
  { id: 'triple', hat: 'bowler' },
  { id: 'crown', hat: 'fez' },
  { id: 'chain', hat: 'witch' },
  { id: 'jumpy', trim: 'ribbon' },
  { id: 'shove', trim: 'buckle' },
  { id: 'clean', trim: 'lining' },
  { id: 'score', trim: 'spool' },
  { id: 'five', hat: 'propeller' },
  { id: 'rooms', hat: 'cowboy' },
  { id: 'win', knots: true },
];

/** Goals reached by the turn that produced `ev`, given the state after it. `rooms` holds the special rooms cleared so far. */
export function reached(s, ev, rooms = {}) {
  if (s.mode !== 'run') return [];
  const out = [];
  const tally = ev.find((e) => e.t === 'tally');
  const clear = ev.find((e) => e.t === 'cleared');
  if (tally) {
    if (tally.n >= 4) out.push('triple');
    if (tally.n >= 6) out.push('five');
    if (tally.bursts >= 2) out.push('chain');
    if (tally.shoved >= 1) out.push('shove');
  }
  if (clear) {
    if (s.floor === 4) out.push('crown');
    if (s.floor === LAST_FLOOR) out.push('win');
    if (s.floor >= 2 && s.floorStats.walks === 0) out.push('jumpy');
    if (s.floor >= 3 && clear.clean && clear.thread >= 4) out.push('clean');
  }
  if (ROOMS.every((r) => rooms[r])) out.push('rooms');
  if (s.hats[0].score >= 5000) out.push('score');
  return out;
}
export const unlockedHats = (done) => ['tophat', ...GOALS.filter((g) => g.hat && done[g.id]).map((g) => g.hat)];
export const unlockedTrims = (done) => [...START_TRIMS, ...GOALS.filter((g) => g.trim && done[g.id]).map((g) => g.trim)];
