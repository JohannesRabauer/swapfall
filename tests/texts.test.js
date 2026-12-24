import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { STRINGS, detectLang, setLang, t } from '../public/js/i18n.js';
import { GOALS, reached } from '../public/js/goals.js';
import * as G from '../public/js/game.js';

const dir = new URL('../public/', import.meta.url);
const vars = (x) => [...x.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();

test('both languages have the same keys, no gaps and the same placeholders', () => {
  assert.deepEqual(Object.keys(STRINGS.de).sort(), Object.keys(STRINGS.en).sort());
  for (const k of Object.keys(STRINGS.en)) {
    assert.ok(STRINGS.de[k].trim() && STRINGS.en[k].trim(), k);
    assert.equal(vars(STRINGS.de[k]), vars(STRINGS.en[k]), k);
  }
});
test('every key used in the code exists', () => {
  const src = readFileSync(new URL('js/main.js', dir), 'utf8') + readFileSync(new URL('index.html', dir), 'utf8');
  for (const m of src.matchAll(/\bt\('(\w+)'|data-t="(\w+)"/g)) assert.ok((m[1] || m[2]) in STRINGS.en, m[1] || m[2]);
  for (const x of G.TYPES) for (const p of ['t_', 'w_', 'a_']) assert.ok(p + x in STRINGS.en);
  for (const x of [...G.TRIMS, 'mend']) for (const p of ['trim_', 'd_']) assert.ok(p + x in STRINGS.en);
  for (const x of Object.keys(G.HATS)) assert.ok(`hat_${x}` in STRINGS.en && `hd_${x}` in STRINGS.en);
  for (const x of G.THEMES) assert.ok(`theme_${x}` in STRINGS.en);
  for (const g of GOALS) assert.ok(`g_${g.id}` in STRINGS.en);
});
test('German is detected from de*, everything else is English; German is informal', () => {
  assert.equal(detectLang('de-AT'), 'de'); assert.equal(detectLang('DE'), 'de'); assert.equal(detectLang('fr'), 'en'); assert.equal(detectLang(), 'en');
  for (const [k, x] of Object.entries(STRINGS.de)) assert.doesNotMatch(x, /\b(Ihnen|Ihre?|Ihrem)\b|ae(?=[a-z])|\bfuer\b|\bueber\b/, k);
  setLang('de'); assert.equal(t('floor', { n: 3 }), 'Etage 3');
});
test('every goal can be reached and unlocks something', () => {
  const ids = GOALS.map((g) => g.id);
  assert.ok(GOALS.every((g) => g.hat in G.HATS || G.TRIMS.includes(g.trim) || g.knots));
  const s = { mode: 'run', floor: 9, floorStats: { walks: 0 }, hats: [{ score: 9999 }] };
  const ev = [{ t: 'tally', n: 6, bursts: 2, shoved: 1 }, { t: 'cleared', clean: true, thread: 5 }];
  const got = new Set([...reached(s, ev), ...reached({ ...s, floor: 4 }, ev)]);
  assert.deepEqual([...got].sort(), ids.sort());
});
test('the page asks no other server for anything and uses relative paths', () => {
  const files = ['index.html', 'style.css', ...readdirSync(new URL('js/', dir)).map((f) => `js/${f}`)];
  for (const f of files) {
    const x = readFileSync(new URL(f, dir), 'utf8').replaceAll('http://www.w3.org/2000/svg', '');
    assert.doesNotMatch(x, /https?:\/\//, f); assert.doesNotMatch(x, /(src|href)="\//, f);
  }
  const rules = readFileSync(new URL('js/game.js', dir), 'utf8').replace(/\/\/.*/g, '');
  assert.doesNotMatch(rules, /document|window|Math\.random|Date\b/);
});
