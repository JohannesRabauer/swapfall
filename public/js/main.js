// Screens, input and everything around the board.
import * as G from './game.js';
import { Stage } from './stage.js';
import * as A from './art.js';
import { t, num, setLang, getLang } from './i18n.js';
import * as series from './series.js';
import * as snd from './audio.js';
import { GOALS, reached, unlockedHats, unlockedTrims } from './goals.js';

const $ = (id) => document.getElementById(id);
const esc = (x) => String(x).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------- saved data (the game also runs without storage) ----------
const KEY = 'swapfall.v1';
const save = { lang: null, muted: false, music: true, hat: 'tophat', knot: 0, knotMax: 0, best: 0, bestFloor: 0, goals: {}, seen: {}, hats: {}, daily: {}, rooms: {}, run: null };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* blocked or broken: start fresh */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* fine */ } };
setLang(series.getLang(save.lang)); save.muted = series.getMuted(save.muted);

const media = matchMedia('(prefers-reduced-motion: reduce)');
const stage = new Stage($('board'), { reduced: () => media.matches, words: t });
let s = null, screen = 'title', isDaily = false, undoState = null, undoLeft = true, trick = null, duel = null, extra = null;
let sel = null, holdDown = false, session = 0, hint = '', hotHint = true, newGoals = [];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// ---------- starting ----------
function begin(state) {
  session++; stopDemo();
  s = state; undoState = null; sel = null; holdDown = false; closeSheet(); screen = 'play';
  document.body.classList.toggle('duel', s.mode === 'duel');
  stage.showMoves = true; stage.set(s); layout(); refresh(); snd.startMusic(); announce();
  $('board').focus({ preventScroll: true });
}
function startRun(daily = false) {
  isDaily = daily; undoLeft = true; trick = null; duel = null;
  const seed = daily ? `daily-${today()}` : `run-${Date.now()}-${Math.random()}`;
  begin(daily ? G.newRun({ seed, unlocked: G.TRIMS }) : G.newRun({ seed, hat: save.hat, knot: save.knot, unlocked: unlockedTrims(save.goals) }));
  intro(); keepRun();
}
function resumeRun() {
  const r = save.run; isDaily = r.isDaily; undoLeft = r.undoLeft; trick = r.trick; duel = null;
  begin(r.s); undoState = null;
  if (s.phase === 'cleared') showOffers(); else intro();
}
function keepRun() { save.run = s && s.mode === 'run' && s.phase !== 'over' ? { s, isDaily, undoLeft, trick } : null; store(); }
function startDuel() { duel = { wins: [0, 0], trims: [[], []], first: 0, room: null, rooms: ['draft', 'carousel', 'wax'].sort(() => Math.random() - 0.5) }; startBout(); }
function startBout() { begin(G.newDuel({ seed: `duel-${Date.now()}-${Math.random()}`, trims: duel.trims, first: duel.first, room: duel.room })); intro(); }

// ---------- the scene behind the menu: dolls play among themselves ----------
let demoOn = 0;
function stopDemo() { demoOn++; stage.quiet = false; }
async function demo() {
  const me = ++demoOn, wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
  stage.quiet = true; stage.showMoves = false; stage.onTally = null;
  while (me === demoOn) {
    const d = G.newRun({ seed: `demo${Math.random()}`, hat: save.hat, unlocked: G.TRIMS });
    d.floor = [1, 4, 5, 6][Math.floor(Math.random() * 4)]; G.enterFloor(d); d.crown = null; d.quota = 999; d.thread = 99; d.hats[0].stitches = d.hats[0].max = 9; stage.set(d);
    if (media.matches) return;
    for (let n = 0; n < 14 && me === demoOn; n++) {
      await wait(900); if (me !== demoOn) return;
      let best = null; for (const a of G.legalActions(d)) { const p = G.preview(d, a), v = (p.safe ? 9 : 0) + p.ko + Math.random() * 0.5; if (!best || v > best.v) best = { a, v }; }
      if (!await stage.play(G.act(d, best.a), d)) return;
    }
  }
}

// ---------- playing ----------
async function doAct(a) {
  if (screen !== 'play' || stage.busy || !s || s.phase !== 'play') return;
  const mine = session;
  if (s.mode === 'run') undoState = G.clone(s);
  const before = G.clone(s);
  sel = null; stage.choice = null; hint = ''; $('banner').classList.remove('show');
  const top = s.mode === 'run' ? Math.max(0, ...G.legalActions(s).map((x) => G.preview(s, x)).filter((p) => p.safe).map((p) => p.ko)) : 99;
  const ev = G.act(s, a);
  const tally = ev.find((e) => e.t === 'tally');
  if (s.mode === 'run' && tally && tally.n > (trick?.n || 1)) trick = { n: tally.n, before, a };
  const topMove = s.mode === 'run' && tally && tally.n >= top && !ev.some((e) => e.t === 'hurt');
  if (topMove) s.stats.tops = (s.stats.tops || 0) + 1;
  if (ev.some((e) => e.t === 'cleared') && s.room) save.rooms[s.room] = 1;
  if (navigator.vibrate && !save.muted && tally) { try { navigator.vibrate(ev.some((e) => e.t === 'hurt') ? 60 : tally.n >= 3 ? 30 : 8); } catch { /* not allowed */ } }
  if (a.k === 'jump') save.seen.jump = 1;
  if (a.k === 'walk') save.seen.walk = 1;
  if (tally?.n) save.seen.ko = (save.seen.ko || 0) + 1;
  if (!isDaily || s.phase !== 'over') keepRun();
  const news = reached(s, ev, save.rooms).filter((g) => !save.goals[g]);
  for (const g of news) { save.goals[g] = 1; if (g === 'win') save.knotMax = Math.max(save.knotMax, 1); const gl = GOALS.find((x) => x.id === g); if (gl.trim && !isDaily && !s.unlocked.includes(gl.trim)) s.unlocked.push(gl.trim); }
  if (s.mode === 'run' && !isDaily && s.won && s.floor === G.LAST_FLOOR && s.phase === 'cleared') save.knotMax = Math.max(save.knotMax, Math.min(G.MAX_KNOT, s.knot + 1));
  store(); $('undoBtn').disabled = true; stage.onTally = () => { refresh(true); if (topMove && tally.n >= 3 && tally.n < 6) stage.pop(t('topMove'), 3.5, 1.75, 0.46, '#9fe0b8', 1); };
  const done = await stage.play(ev, s);
  if (!done || mine !== session) return;
  const more = s.phase === 'play';
  if (more) news.forEach(goalToast); else if (news.length) snd.sfx.goal();
  newGoals = more ? [] : news;
  refresh(); announce();
  if (s.phase === 'cleared') {
    showOffers();
  } else if (s.phase === 'over') s.mode === 'duel' ? duelOver() : showEnd(false);
}
function undo() {
  if (!undoLeft || !undoState || stage.busy || s.mode !== 'run') { snd.sfx.denied(); return; }
  s = undoState; undoState = null; undoLeft = false; session++;
  closeSheet(); screen = 'play'; stage.set(s); snd.sfx.select(); hint = t('c_undo'); keepRun(); refresh();
}
async function takeOffer(o) {
  if (screen !== 'offers' || s.phase !== 'cleared') return;
  snd.sfx.stitch(); undoState = null;
  G.choose(s, o); session++;
  begin(s); intro(); keepRun();
}

const actionAt = (cell) => G.legalActions(s).find((a) => a.to === cell) || null;
function choose(a, sound = true) {
  if (sel && a && sel.k === a.k && sel.to === a.to) return;
  sel = a;
  if (a) {
    const p = G.preview(s, a), i = s.active, extraCells = [];
    for (const e of p.ev) if (e.t === 'burst') extraCells.push(...e.cells);
    stage.choice = { a, pre: { safe: p.safe, hat: p.state.hats[i].cell, extra: extraCells, doomed: new Set(p.ev.filter((e) => e.t === 'ko').map((e) => e.id)) } };
    stage.info = null;
    if (sound) snd.sfx.select();
    hint = !p.safe ? t('c_unsafe') : p.ko && s.mode === 'run' ? t('c_ko', { n: p.ko }) : ''; hotHint = !p.safe;
    $('live').textContent = t('ariaMove', { kind: a.k === 'jump' ? t('ariaJump', { type: t(`t_${G.dollById(s, a.id).type}`) }) : t(a.k === 'walk' ? 'ariaWalk' : 'ariaWait'), r: G.rowOf(a.to) + 1, c: G.colOf(a.to) + 1, note: t(p.safe ? 'ariaSafe' : 'ariaUnsafe') }) + (p.ko ? ` ${t('c_ko', { n: p.ko })}` : '');
  } else { stage.choice = null; hint = ''; hotHint = true; }
  refresh();
}
const canPlay = () => screen === 'play' && s && s.phase === 'play' && !stage.busy;

const board = $('board');
function pointAt(e, sound) {
  const c = stage.cellAt(e.clientX, e.clientY);
  const a = c >= 0 ? actionAt(c) : null;
  const d = c >= 0 ? G.dollAt(s, c) : null;
  if (a && a.k !== 'wait') choose(a, sound);
  else { choose(null); const other = d && G.hatOn(s, d.id) < 0 ? d.id : null; if (stage.info !== other) { stage.info = other; refresh(); } }
  return { c, a, d };
}
let waitArmed = false;
board.addEventListener('pointerdown', (e) => {
  e.preventDefault(); document.body.classList.remove('keys'); snd.unlock(); snd.startMusic(); board.focus({ preventScroll: true });
  if (stage.busy) { stage.hurry(); return; }
  if (!canPlay()) return;
  holdDown = true; try { board.setPointerCapture(e.pointerId); } catch { /* synthetic event */ }
  pointAt(e, true);
});
board.addEventListener('pointermove', (e) => { if (!canPlay()) return; if (e.pointerType === 'mouse' || holdDown) pointAt(e, false); });
board.addEventListener('pointerup', (e) => {
  if (!holdDown) return; holdDown = false;
  if (!canPlay()) return;
  const { a, c, d } = pointAt(e, false);
  if (a && a.k !== 'wait') { waitArmed = false; doAct(a); return; }
  if (a && a.k === 'wait') { // staying put needs a second press, it is rarely what you want
    if (waitArmed) { waitArmed = false; doAct(a); } else { waitArmed = true; hint = t('c_wait'); refresh(); }
    return;
  }
  waitArmed = false;
  if (d && s.crown?.on === d.id) { hint = t('c_crown'); refresh(); }
  if (c >= 0 && !d) { snd.sfx.denied(); }
});
board.addEventListener('pointercancel', () => { holdDown = false; if (canPlay()) choose(null); });
board.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && canPlay() && !holdDown) { stage.info = null; choose(null); } });
board.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());

const DIRS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], KeyW: [-1, 0], KeyS: [1, 0], KeyA: [0, -1], KeyD: [0, 1] };
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  snd.unlock(); document.body.classList.add('keys');
  const dir = DIRS[e.code];
  if (screen !== 'play') {
    const list = [...$('overlay').querySelectorAll('button:not(:disabled)')];
    if (dir && list.length) {
      e.preventDefault(); const from = document.activeElement;
      if (!list.includes(from)) { list[0].focus(); return; }
      const b = from.getBoundingClientRect(); const near = steer(list.filter((x) => x !== from).map((x) => { const q = x.getBoundingClientRect(); return { x, dr: q.top + q.height / 2 - b.top - b.height / 2, dc: q.left + q.width / 2 - b.left - b.width / 2 }; }), dir);
      if (near) near.x.focus(); return;
    }
    if (/^Digit[1-3]$/.test(e.code) && screen === 'offers') { const o = s.offers?.[Number(e.code[5]) - 1]; if (o) takeOffer(o); }
    if (e.code === 'Escape') { if (screen === 'pause') goOn(); else if (screen === 'sub') extra?.(); }
    if (e.code === 'KeyM') toggleMute();
    if (e.code === 'KeyR' && screen === 'end') startRun(isDaily);
    if (e.code === 'KeyU' && screen === 'end') undo();
    return;
  }
  if (e.code === 'KeyM') toggleMute();
  else if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); showPause(); }
  else if (e.code === 'KeyU' || e.code === 'Backspace') { e.preventDefault(); undo(); }
  else if (dir) {
    e.preventDefault();
    if (stage.busy) { stage.hurry(); return; }
    if (!canPlay()) return;
    const from = sel ? sel.to : s.hats[s.active].cell;
    const list = G.legalActions(s).filter((a) => a.to !== from).map((x) => ({ x, dr: G.rowOf(x.to) - G.rowOf(from), dc: G.colOf(x.to) - G.colOf(from) }));
    const near = steer(list, dir); if (near) choose(near.x); else snd.sfx.denied();
  } else if (e.code === 'Enter' || e.code === 'Space') {
    if (document.activeElement?.tagName === 'BUTTON') return;
    e.preventDefault(); if (e.repeat) return;
    if (stage.busy) { stage.hurry(); return; }
    if (sel) doAct(sel); else snd.sfx.denied();
  }
});
function steer(list, [r, c]) { // nearest thing roughly in the pressed direction
  let best = null;
  for (const o of list) {
    const along = o.dr * r + o.dc * c, side = Math.abs(o.dr * c) + Math.abs(o.dc * r);
    if (along <= 0.01 || side > along * 3.01) continue;
    const v = along + side * 1.6; if (!best || v < best.v) best = { ...o, v };
  }
  return best;
}

// ---------- hud ----------
const crossed = (n, max) => Array.from({ length: max }, (_, i) => `<i class="${i < n ? '' : 'gone'}"></i>`).join('');
function refresh(quick = false) {
  if (!s) return;
  const run = s.mode === 'run';
  if (run) {
    const h = s.hats[0];
    $('floorName').textContent = s.floor <= G.LAST_FLOOR ? t('floorOf', { n: s.floor, m: G.LAST_FLOOR }) : t('floor', { n: s.floor });
    $('themeName').textContent = [s.crown ? t('freshCrown').replace('!', '') : '', s.cfg.theme ? t(`theme_${s.cfg.theme}`) : '', s.room ? t(`room_${s.room}`) : ''].filter(Boolean).join(', ');
    const have = s.crown ? s.crown.max - s.crown.jewels : Math.min(s.ko, s.quota), want = s.crown ? s.crown.max : s.quota;
    $('goalBar').style.width = `${(have / want) * 100}%`; $('goalText').textContent = `${have}/${want}`;
    $('goal').setAttribute('aria-label', s.crown ? t('jewels', { n: s.crown.jewels }) : t('knockouts', { n: have, m: want }));
    const th = Math.max(0, s.thread); $('threadNum').textContent = th; $('threadBox').classList.toggle('low', s.phase === 'play' && s.thread <= 1); $('threadBox').setAttribute('aria-label', t('thread', { n: th }));
    drawThread(th);
    $('stitches').innerHTML = crossed(h.stitches, h.max); $('stitches').setAttribute('aria-label', t('stitches', { n: h.stitches }));
    $('score').textContent = num(h.score);
    snd.setHeat(s.floor + (s.thread <= 2 ? 2 : 0));
  } else {
    s.hats.forEach((h, i) => { const el = $(`side${i}`); el.classList.toggle('now', s.phase === 'play' && s.active === i); el.children[0].innerHTML = `${series.ICONS[`player${i + 1}`]}${t(`p${i}`)}`; el.children[1].innerHTML = Array.from({ length: h.max }, (_, k) => `<u class="${k < h.stitches ? '' : 'gone'}"></u>`).join(''); el.children[2].textContent = t('points', { n: num(h.score) }); });
    $('duelScore').textContent = t('match', { a: duel.wins[0], b: duel.wins[1] }); $('duelRound').textContent = s.round > G.DUEL_ROUNDS ? t('overtime') : t('round', { n: s.round, m: G.DUEL_ROUNDS });
    snd.setHeat(3 + s.round);
  }
  $('undoBtn').hidden = !run; $('undoBtn').disabled = !undoLeft || !undoState; $('undoBtn').setAttribute('aria-label', undoLeft ? t('undoLabel') : t('undoUsed')); $('undoBtn').title = $('undoBtn').getAttribute('aria-label');
  if (!quick) { drawCard(); coach(); }
}
function drawThread(n) {
  const g = $('spool').getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 72, 72); g.translate(36, 36);
  const w = 7 + Math.min(12, n) * 1.7;
  g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = A.INK;
  const box = (x, y, bw, bh, c) => { g.beginPath(); g.roundRect(x, y, bw, bh, 4); g.fillStyle = c; g.fill(); g.stroke(); };
  box(-8, -26, 16, 52, '#d6924a'); if (n) { box(-w, -20, w * 2, 40, '#fff6e0'); g.lineWidth = 2.5; for (let y = -13; y < 18; y += 7) { g.beginPath(); g.moveTo(-w + 2, y); g.lineTo(w - 2, y + 3); g.stroke(); } g.lineWidth = 4; }
  for (const y of [-31, 21]) box(-24, y, 48, 10, '#d6924a');
}
function crisp(c, w, h) { const d = Math.min(devicePixelRatio || 1, 2.5); c.width = w * d; c.height = h * d; const g = c.getContext('2d'); g.scale(d, d); return g; }
/** Little 5x5 or 7x7 map: blue buttons are the walk, red crosses the attack. */
function drawPattern(canvas, type, attack, size = 84) {
  const g = crisp(canvas, size, size), n = 7, u = size / n;
  const st = { walls: [], holes: [], dolls: [], hats: [], crown: null }, me = 24;
  for (let i = 0; i < 49; i++) { g.fillStyle = (G.rowOf(i) + G.colOf(i)) % 2 ? '#f1dfb8' : '#fff6e0'; g.fillRect(G.colOf(i) * u, G.rowOf(i) * u, u, u); }
  if (attack) {
    const goal = { needle: 27, scissors: 40, iron: 25, magnet: 25, spring: 29, cushion: 25, thimble: 25 }[type], from = { iron: 22, magnet: 22 }[type] ?? { needle: 21, scissors: 16 }[type] ?? me;
    g.strokeStyle = A.RED; g.lineWidth = u * 0.24; g.lineCap = 'round';
    for (const c of G.attackCells(st, type, from, goal) || []) { const x = (G.colOf(c) + 0.5) * u, y = (G.rowOf(c) + 0.5) * u, k = u * 0.24; g.beginPath(); g.moveTo(x - k, y - k); g.lineTo(x + k, y + k); g.moveTo(x + k, y - k); g.lineTo(x - k, y + k); g.stroke(); }
    dot(from);
  } else {
    for (const c of G.walkCells({ ...st }, { type, cell: me })) { g.fillStyle = A.BLUE; g.beginPath(); g.arc((G.colOf(c) + 0.5) * u, (G.rowOf(c) + 0.5) * u, u * 0.32, 0, 7); g.fill(); }
    dot(me);
  }
  function dot(c) { g.save(); g.translate((G.colOf(c) + 0.5) * u, (G.rowOf(c) + 1.05) * u); g.scale(u * 2.3, u * 2.3); A.drawDoll(g, type, { worn: false }); g.restore(); }
}
let cardKey = '';
function drawCard() {
  const h = s.hats[s.active], info = stage.info && G.dollById(s, stage.info), w = info || G.dollById(s, h.on), enemy = !!info;
  const key = [getLang(), w?.id, w?.patience, enemy, w?.dizzy, w?.doze, s.active, s.crown?.on].join();
  if (key === cardKey) return; cardKey = key;
  $('card').classList.toggle('enemy', enemy);
  $('pattern').hidden = !w;
  $('pattern').parentElement.classList.toggle('none', !w);
  if (!w) { $('cardTop').textContent = ''; $('cardName').textContent = t('headless'); $('cardText').textContent = t('headlessText'); return; }
  drawPattern($('pattern'), w.type, enemy);
  $('cardTop').textContent = t(enemy ? 'aims' : 'you'); $('cardName').textContent = t(`t_${w.type}`);
  const more = enemy ? (s.crown?.on === w.id ? t('crownInfo') : w.dizzy ? t('dizzyInfo') : w.doze ? t('dozeInfo') : '') : w.patience <= 1 ? t('lastTurn') : '';
  $('cardText').innerHTML = `${esc(t(`${enemy ? 'a' : 'w'}_${w.type}`))}${more ? ` <span class="warn">${esc(more)}</span>` : ''}`;
}
function coach() {
  const el = $('coach'), h = s.hats[s.active], w = G.dollById(s, h.on);
  let text = hint, hot = !!hint && hotHint;
  if (!text && s.phase === 'play') {
    if (s.mode === 'duel') text = s.room && s.round <= 2 ? `${t('turnOf', { p: t(`p${s.active}`) })} ${t(`rs_${s.room}`)}` : `${t('turnOf', { p: t(`p${s.active}`) })} ${s.active === s.order[0] ? t('first', { p: t(`p${s.order[1]}`) }) : t('second')}`;
    else if (!w) { text = t('c_headless'); hot = true; }
    else if (s.thread <= 0) { text = t('c_threadout'); hot = true; }
    else if (w.patience <= 1) { text = t('c_patience'); hot = true; }
    else if (s.thread <= 2 && (s.crown ? s.crown.jewels : s.quota - s.ko) > 1) { text = t('c_threadlow'); hot = true; }
    else if ((save.seen.ko || 0) < 14 && s.floor <= 3) {
      if (s.turns === 0) text = t('c_start');
      else if (s.turns === 1 && s.stats.kos) text = t('c_start2');
      else if (s.floor === 1) text = t('c_moves');
      else if (s.floor === 2) text = t('c_thread');
    }
    if (!text && s.mode === 'run' && s.lastTurn?.n >= G.REWIND && (save.seen.wind || 0) < 3) { text = t('c_rewind'); save.seen.wind = (save.seen.wind || 0) + 1; }
    if (!text && s.room && s.floorStats?.turns < 3) text = t(`rs_${s.room}`);
    if (!text && s.holes.length && s.floor === 3 && s.floorStats.turns < 3) text = t('c_hole');
  }
  el.textContent = text; el.classList.toggle('hot', hot);
}
let bannerTimer = 0;
function intro() {
  if (s.turns) $('toasts').innerHTML = '';
  const c = s.cfg; let a = '', b = '';
  if (s.phase !== 'play') return;
  if (s.room) { a = t(`room_${s.room}`); b = t(`rd_${s.room}`); }
  else if (s.crown) { a = t('freshCrown'); b = t('freshCrownText', { n: s.crown.jewels }); }
  else if (c.theme) { a = t(`theme_${c.theme}`); b = t('themeText', { n: s.quota }); }
  else if (s.mode === 'run' && s.floor > 1 && c.fresh) { a = t('fresh', { name: t(`t_${c.fresh}`) }); b = t(`w_${c.fresh}`); }
  const el = $('banner'); clearTimeout(bannerTimer); el.classList.remove('show');
  if (!a) return;
  el.innerHTML = `<strong>${esc(a)}</strong><span>${esc(b)}</span>`; el.classList.add('show');
  bannerTimer = setTimeout(() => el.classList.remove('show'), s.room ? 5200 : 2600);
}
function announce() {
  if (!s || s.phase !== 'play') return;
  const h = s.hats[s.active], w = G.dollById(s, h.on);
  $('live').textContent = w ? t('ariaTurn', { type: t(`t_${w.type}`), r: G.rowOf(h.cell) + 1, c: G.colOf(h.cell) + 1, n: G.legalActions(s).length - 1, danger: t(!G.preview(s, { k: 'wait', to: h.cell }).safe ? 'ariaDanger' : 'ariaCalm') }) : `${t('headless')} ${t('headlessText')}`;
}
function toast(title, text) {
  const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = `<b>${esc(title)}</b>${esc(text)}`; $('toasts').append(el); setTimeout(() => el.remove(), 3600);
}
const goalLines = () => newGoals.map((id) => `<p class="won"><b>${esc(t('goalDone', { goal: t(`g_${id}`) }))}</b><br>${esc(t('unlocks', { what: reward(GOALS.find((g) => g.id === id)) }))}</p>`).join('');
const reward = (g) => (g.hat ? t(`hat_${g.hat}`) : g.trim ? t(`trim_${g.trim}`) : t('newKnots'));
function goalToast(id) { const g = GOALS.find((x) => x.id === id); snd.sfx.goal(); toast(t('goalDone', { goal: t(`g_${id}`) }), t('unlocks', { what: reward(g) })); }

// ---------- sheets ----------
let mini = null, redraw = null;
function sheet(name, html) {
  mini?.destroy(); mini = null;
  screen = name; clearTimeout(bannerTimer); $('banner').classList.remove('show');
  const o = $('overlay'); o.className = name; o.innerHTML = html; o.scrollTop = 0;
  $('app').inert = true;
  o.querySelectorAll('[data-hat]').forEach((c) => hatIcon(c, c.dataset.hat));
  o.querySelectorAll('[data-trim]').forEach((c) => { const g = crisp(c, 62, 62); g.translate(31, 31); g.scale(54, 54); A.drawTrimIcon(g, c.dataset.trim); });
  o.querySelectorAll('[data-room]').forEach((c) => { const g = crisp(c, 62, 62); g.translate(31, 31); g.scale(54, 54); A.drawRoomIcon(g, c.dataset.room); });
  document.body.classList.toggle('menu', !s);
}
function closeSheet() { mini?.destroy(); mini = null; redraw = null; $('overlay').innerHTML = ''; $('overlay').className = ''; $('app').inert = false; document.body.classList.remove('menu'); }
const on = (sel_, fn) => $('overlay').querySelectorAll(sel_).forEach((b) => b.addEventListener('click', (e) => { snd.unlock(); snd.sfx.tick(); fn(e.currentTarget); }));
const focusFirst = (q) => { const b = $('overlay').querySelector(q); if (b) b.focus({ preventScroll: true }); };
function hatIcon(c, kind, trims = [], locked = false) {
  const w = c.clientWidth || 62, h = c.clientHeight || 62, g = crisp(c, w, h);
  g.translate(w / 2, h * 0.86); const k = Math.min(w, h) * 1.28; g.scale(k, k); if (locked) g.filter = 'grayscale(1) brightness(.35)'; A.drawHat(g, kind, { look: { x: 0.4, y: 0.4 }, trims });
}
const btn = (id, text, cls = '', more = '') => `<button class="gs-btn ${cls}" id="${id}" type="button" ${more}>${text}</button>`;
const iconBtn = (id, svg, label, cls = '') => `<button class="gs-btn icon ${cls}" id="${id}" type="button" aria-label="${esc(label)}" title="${esc(label)}">${svg}</button>`;

function showTitle() {
  session++; s = null; duel = null; stage.gen++; snd.setHeat(0); document.body.classList.remove('duel');
  const hats = Object.keys(G.HATS), own = unlockedHats(save.goals);
  let look = save.hat;
  const draw = () => {
    const has = own.includes(look), g = GOALS.find((x) => x.hat === look);
    const d = save.daily[today()], mine = save.hats[look];
    const won = mine && mine.knot >= 0 ? `, ${t(mine.knot ? 'hatCrown' : 'hatCrown0', { n: mine.knot })}` : '';
    const records = [save.best ? t('record', { score: num(save.best), floor: save.bestFloor }) : '', d ? t('dailyDone', { score: num(d) }) : ''].filter(Boolean).join(' · ');
    sheet('title', `<div class="gs-card title"><div class="L"><h1 class="gs-title">Swapfall</h1><p class="gs-tag">${esc(t('tagline'))}</p><gs-legal game="swapfall"></gs-legal>
      <div class="hatpick">${iconBtn('hp', '‹', t('prevHat'))}<canvas id="hatShow" aria-hidden="true"></canvas><div class="txt"><strong>${esc(t(`hat_${look}`))}</strong><p>${esc(has ? t(`hd_${look}`) : t('locked', { goal: t(`g_${g.id}`) }))}</p>${mine ? `<p class="gs-note">${esc(t('hatRecord', { score: num(mine.best) }) + won)}</p>` : ''}</div>${iconBtn('hn', '›', t('nextHat'))}</div>
      ${save.knotMax ? `<div class="hatpick"><button class="gs-btn icon" id="kp" type="button" aria-label="${esc(t('prevKnot'))}" ${save.knot ? '' : 'disabled'}>−</button><div class="txt c"><strong>${esc(t('knots', { n: save.knot }))}</strong><p>${esc(t(`knot${save.knot}`))}</p></div><button class="gs-btn icon" id="kn" type="button" aria-label="${esc(t('nextKnot'))}" ${save.knot < save.knotMax ? '' : 'disabled'}>+</button></div>` : ''}</div>
      <div class="R">${save.run ? btn('res', esc(t('resumeRun')), 'main') : ''}${btn('go', esc(t('play')), save.run ? '' : 'main', has ? '' : 'disabled')}
      <div class="gs-row">${btn('duel', esc(t('two')))}${btn('daily', esc(t('daily')))}</div>
      <div class="gs-row">${btn('coll', `${esc(t('goals'))} ${Object.keys(save.goals).length}/${GOALS.length}`)}${btn('help', esc(t('help')))}</div>
      ${records ? `<p class="gs-note">${esc(records)}</p>` : ''}${foot(true)}</div></div>`);
    hatIcon($('hatShow'), look, G.HATS[look].trims, !has); bindFoot();
    const turn = (n) => { look = hats[(hats.indexOf(look) + n + hats.length) % hats.length]; if (own.includes(look)) { save.hat = look; store(); } draw(); focusFirst(n > 0 ? '#hn' : '#hp'); };
    on('#hp', () => turn(-1)); on('#hn', () => turn(1));
    on('#kp', () => { save.knot--; store(); draw(); focusFirst('#kp:not(:disabled), #kn'); }); on('#kn', () => { save.knot++; store(); draw(); focusFirst('#kn:not(:disabled), #kp'); });
    on('#go', () => startRun(false)); on('#res', resumeRun); on('#daily', () => startRun(true)); on('#duel', duelIntro); on('#coll', () => showGoals(showTitle)); on('#help', () => showHelp(showTitle));
    redraw = draw;
  };
  draw(); demo(); focusFirst('.main');
}
const NOTE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l10-2v12"/><ellipse cx="6.500" cy="18" rx="2.500" ry="2.200" fill="currentColor"/><ellipse cx="16.500" cy="15" rx="2.500" ry="2.200" fill="currentColor"/></svg>';
const foot = (more = false) => `<div class="gs-foot"><span class="gs-lang"><button data-l="de" type="button" lang="de" aria-label="Deutsch" aria-pressed="${getLang() === 'de'}">DE</button><button data-l="en" type="button" lang="en" aria-label="English" aria-pressed="${getLang() === 'en'}">EN</button></span>${iconBtn('tSound', save.muted ? series.ICONS.soundOff : series.ICONS.soundOn, t(save.muted ? 'soundOff' : 'soundOn'))}${iconBtn('tMusic', NOTE, t(save.music ? 'musicOn' : 'musicOff'), save.music ? '' : 'off')}${more ? btn('more', esc(t('more'))) : ''}</div>`;
function bindFoot() {
  on('[data-l]', (b) => { setLang(b.dataset.l); series.setLang(b.dataset.l); save.lang = b.dataset.l; store(); applyLang(); redraw?.(); focusFirst(`[data-l="${b.dataset.l}"]`); });
  on('#tSound', () => { toggleMute(); redraw?.(); focusFirst('#tSound'); }); on('#tMusic', () => { save.music = !save.music; snd.setMusic(save.music); store(); redraw?.(); focusFirst('#tMusic'); });
  on('#more', () => series.openMoreGames('swapfall', getLang()));
}
function applyLang() {
  document.documentElement.lang = getLang(); document.title = t('pageTitle'); document.querySelector('meta[name=description]').content = t('metaDesc');
  document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = t(e.dataset.t); });
  board.setAttribute('aria-label', t('boardLabel')); $('menuBtn').setAttribute('aria-label', t('pause')); $('menuBtn').innerHTML = series.ICONS.pause; muteLabel(); cardKey = ''; if (s) refresh();
}
const muteLabel = () => { $('muteBtn').innerHTML = save.muted ? series.ICONS.soundOff : series.ICONS.soundOn; $('muteBtn').setAttribute('aria-label', t(save.muted ? 'soundOff' : 'soundOn')); };
function toggleMute() { save.muted = !save.muted; series.setMuted(save.muted); snd.setMuted(save.muted); store(); muteLabel(); }

function showPause() {
  if (screen !== 'play') return;
  const draw = () => {
    sheet('pause', `<div class="gs-card"><h2 class="gs-title">${esc(t('pause'))}</h2>${btn('on', esc(t('resume')), 'main')}<div class="gs-row">${btn('re', esc(t('restart')))}${btn('qu', esc(t('menu')))}</div>${btn('help', esc(t('help')))}${foot()}</div>`);
    bindFoot(); on('#on', goOn); on('#re', () => (s.mode === 'duel' ? startDuel() : startRun(isDaily))); on('#qu', showTitle); on('#help', () => showHelp(() => { screen = 'play'; showPause(); }));
    redraw = draw;
  };
  draw(); focusFirst('#on');
}
function goOn() { closeSheet(); screen = 'play'; refresh(); if (s.phase === 'cleared') { showOffers(); return; } board.focus({ preventScroll: true }); }

function showHelp(backTo) {
  extra = backTo;
  sheet('sub', `<div class="gs-card wide"><h2 class="gs-title">${esc(t('help'))}</h2><ul class="helplist">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<li>${esc(t(`h${n}`))}</li>`).join('')}</ul>
    <div class="dolls">${G.TYPES.map((k) => `<div><canvas data-w="${k}"></canvas><canvas data-a="${k}"></canvas><p><strong>${esc(t(`t_${k}`))}</strong><br><span class="w">${esc(t(`w_${k}`))}</span> <span class="a">${esc(t(`a_${k}`))}</span></p></div>`).join('')}</div>
    <h3>${esc(t('roomsTitle'))}</h3><div class="dolls">${G.ROOMS.map((k) => `<div><canvas data-room="${k}"></canvas><p><strong>${esc(t(`room_${k}`))}</strong><br>${esc(t(`rd_${k}`))}</p></div>`).join('')}</div>
    <p class="gs-note">${esc(t('touch'))} ${esc(t('keys'))}</p>${btn('back', esc(t('back')))}</div>`);
  $('overlay').querySelectorAll('[data-w]').forEach((c) => drawPattern(c, c.dataset.w, false, 52)); $('overlay').querySelectorAll('[data-a]').forEach((c) => drawPattern(c, c.dataset.a, true, 52));
  on('#back', backTo);
}
function showGoals(backTo) {
  extra = backTo;
  sheet('sub', `<div class="gs-card wide"><h2 class="gs-title">${esc(t('goals'))} ${Object.keys(save.goals).length}/${GOALS.length}</h2><ul class="gs-goals">${GOALS.map((g) => `<li class="${save.goals[g.id] ? 'done' : ''}"><div>${esc(t(`g_${g.id}`))}<small>${esc(t('unlocks', { what: reward(g) }))}. ${esc(g.hat ? t(`hd_${g.hat}`) : g.trim ? t(`d_${g.trim}`) : t('wonKnot', { n: 1 }))}</small></div>${g.id === 'rooms' && !save.goals.rooms ? `<b>${G.ROOMS.filter((r) => save.rooms[r]).length}/5</b>` : ''}</li>`).join('')}</ul>${btn('back', esc(t('back')))}</div>`);
  on('#back', backTo); focusFirst('#back');
}

function showOffers() {
  const c = s.offers, doors = c[0].startsWith('door'), last = s.floor === G.LAST_FLOOR, th = Math.max(0, s.thread);
  const bonus = 50 + 10 * th + (s.floorStats.hits ? 0 : 30);
  const bits = [th ? t('bonusThread', { n: th }) : '', s.floorStats.hits ? '' : t('bonusClean')].filter(Boolean).join(', ');
  if (last) { record(); }
  const draw = () => {
    sheet('offers', `<div class="gs-card"><h2 class="gs-title">${esc(last ? t('wonTitle') : t('cleared', { n: s.floor }))}</h2>${last ? `<p>${esc(t('wonText'))}</p>${isDaily ? '' : `<p class="gs-new">${esc(t('wonKnot', { n: Math.min(G.MAX_KNOT, s.knot + 1) }))}</p>`}` : `<p>${esc(t('clearedBonus', { bonus: `+${bonus}` }))}${bits ? ` (${esc(bits)})` : ''}</p>`}${goalLines()}
      <h3>${esc(t(doors ? 'chooseDoor' : 'chooseTrim'))}</h3><div class="offers">${c.map((o) => offerHtml(o)).join('')}</div>${last ? btn('fin', esc(t('finish'))) : ''}</div>`);
    on('.offer', (b) => takeOffer(b.dataset.o)); on('#fin', () => showEnd(true)); redraw = draw;
  };
  draw();
}
function offerHtml(o) {
  const [kind, room, gift] = o.split(':');
  if (kind === 'fall') return btn('fall', esc(t('goDown')), 'offer', `data-o="${o}"`);
  if (kind === 'door') return `<button class="gs-btn offer" type="button" data-o="${o}"><canvas data-room="${room}" aria-hidden="true"></canvas><div><strong>${esc(t(`room_${room}`))}</strong><span>${esc(t(`rd_${room}`))}</span><em>${esc(t(`gift_${gift}`))}</em></div></button>`;
  return `<button class="gs-btn offer" type="button" data-o="${o}"><canvas data-trim="${o}" aria-hidden="true"></canvas><div><strong>${esc(t(`trim_${o}`))}</strong><span>${esc(t(`d_${o}`))}</span></div></button>`;
}

function record() {
  const h = s.hats[0], old = isDaily ? save.daily[today()] || 0 : save.best;
  if (isDaily) save.daily = { [today()]: Math.max(old, h.score) };
  if (h.score > save.best) { save.best = h.score; save.bestFloor = s.floor; }
  if (!isDaily) { const m = (save.hats[h.kind] ||= { best: 0, knot: -1 }); m.best = Math.max(m.best, h.score); if (s.won) m.knot = Math.max(m.knot, s.knot); }
  store(); return old;
}
function showEnd(win) {
  const h = s.hats[0], old = record(), better = h.score > old;
  if (win) save.run = null; store();
  const why = win ? '' : t({ hit: 'overHit', headless: 'overHeadless', thread: 'overThread' }[s.cause]);
  const miss = s.crown ? s.crown.jewels : s.quota - s.ko;
  const near = win ? '' : s.crown ? t('nearJewel', { n: miss }) : miss <= 6 ? t('nearFloor', { n: miss, m: s.floor + 1 }) : '';
  const draw = () => {
    const next = GOALS.find((g) => !save.goals[g.id]);
    sheet('end', `<div class="gs-card end"><div class="L"><h2 class="gs-title">${esc(win ? t('wonTitle') : t('over'))}</h2>${why ? `<p>${esc(why)}</p>` : ''}<p class="gs-result">${num(h.score)}</p>${better ? `<p class="gs-new">${esc(t('newBest'))}</p>` : old > h.score ? `<p>${esc(t('toBest', { n: num(old - h.score) }))}</p>` : ''}${near ? `<p class="near">${esc(near)}</p>` : ''}${goalLines()}
      <div class="stats"><div><b>${s.floor}</b><span>${esc(t('statFloor'))}</span></div><div><b>${s.stats.kos}</b><span>${esc(t('statKos'))}</span></div><div><b>${esc(t('statOf', { a: s.stats.tops || 0, b: s.turns }))}</b><span>${esc(t('statTops'))}</span></div></div>${next && !newGoals.length ? `<p class="gs-note">${esc(t('nearGoal', { goal: t(`g_${next.id}`) }))}</p>` : ''}</div>
      <div class="R">${trick ? `<h3>${esc(t('bestTrick', { n: trick.n }))}</h3><div class="replay"><canvas id="mini" aria-hidden="true"></canvas></div>` : ''}
      ${btn('again', esc(t('again')), 'main')}<div class="gs-row">${btn('qu', esc(t('menu')))}${btn('copy', esc(t('copy')))}</div>${!win && undoLeft && undoState ? btn('und', esc(t('undoEnd'))) : ''}</div></div>`);
    on('#again', () => startRun(isDaily)); on('#qu', showTitle); on('#und', undo);
    on('#copy', async (b) => { const text = t(isDaily ? 'shareDaily' : 'shareRun', { score: num(h.score), floor: s.floor, best: s.stats.best, date: today() }); try { await navigator.clipboard.writeText(text); b.textContent = t('copied'); } catch { b.textContent = t('copyFail'); } });
    if (trick && $('mini').offsetParent) loopTrick(); redraw = draw;
  };
  draw(); focusFirst('#again');
}
async function loopTrick() {
  const m = new Stage($('mini'), { quiet: true, reduced: () => media.matches, words: t }); mini = m;
  m.showMoves = false; m.resize();
  const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
  while (m.live) {
    const st = G.clone(trick.before); st.cfg = trick.before.cfg; m.set(st); await wait(700); if (!m.live) return;
    const ev = G.act(st, trick.a); const cut = ev.findIndex((e) => e.t === 'tally'); await m.play(ev.slice(0, cut + 1), st); await wait(900);
  }
}

// ---------- duel ----------
function duelIntro() {
  const who = (i, k) => `<div class="who"><canvas data-hat="${k}" style="width:100px;height:86px"></canvas><p class="gs-foot"><span class="mark">${series.ICONS[`player${i + 1}`]}</span><b>${esc(t(`p${i}`))}</b></p></div>`;
  const draw = () => { sheet('sub', `<div class="gs-card"><h2 class="gs-title">${esc(t('two'))}</h2><div class="gs-row">${who(0, 'bowler')}${who(1, 'tophat')}</div><p>${esc(t('duelIntro'))}</p><p><b>${esc(t('duelFirst'))}</b></p>${btn('go', esc(t('play')), 'main')}${btn('back', esc(t('back')))}</div>`); on('#go', startDuel); on('#back', showTitle); redraw = draw; };
  extra = showTitle; draw(); focusFirst('#go');
}
function duelOver() {
  const w = s.winner, l = 1 - w; duel.wins[w]++; duel.first = l; snd.sfx.clear();
  const done = duel.wins[w] >= 2, pool = G.TRIMS.filter((x) => x !== 'spool' && !duel.trims[l].includes(x) && !(x === 'buckle' && duel.trims[l].includes('lead')) && !(x === 'lead' && duel.trims[l].includes('buckle')));
  duel.room = duel.rooms[(duel.wins[0] + duel.wins[1] - 1) % 3];
  const three = pool.sort(() => Math.random() - 0.5).slice(0, 3), wk = s.hats[w].kind;
  refresh();
  const draw = () => {
    sheet(done ? 'duelend' : 'duelpick', `<div class="gs-card"><div><canvas data-hat="${wk}" style="height:88px;width:110px"></canvas></div><h2 class="gs-title">${esc(t(done ? 'matchWon' : 'boutWon', { p: t(`p${w}`) }))}</h2><p class="gs-result">${esc(t('match', { a: duel.wins[0], b: duel.wins[1] }))}</p>${done ? `${btn('rem', esc(t('rematch')), 'main')}${btn('qu', esc(t('menu')))}` : `<p>${esc(t('duelRoom', { room: t(`room_${duel.room}`), text: t(`rd_${duel.room}`) }))}</p><h3>${esc(t('loserPicks', { p: t(`p${l}`) }))}</h3><div class="offers">${three.map((o) => offerHtml(o)).join('')}</div>`}</div>`);
    on('#rem', startDuel); on('#qu', showTitle); on('.offer', (b) => { duel.trims[l].push(b.dataset.o); snd.sfx.stitch(); startBout(); }); redraw = draw;
  };
  draw(); focusFirst('#rem');
}

// ---------- frame ----------
function layout() { stage.resize(); if (mini) mini.resize(); }
new ResizeObserver(layout).observe($('boardBox'));
addEventListener('resize', layout);
document.addEventListener('visibilitychange', () => { if (document.hidden) snd.suspend(); else snd.unlock(); });
$('undoBtn').addEventListener('click', undo); $('menuBtn').addEventListener('click', () => { snd.unlock(); if (!stage.busy) showPause(); }); $('muteBtn').addEventListener('click', () => { snd.unlock(); toggleMute(); });
snd.setMuted(save.muted); snd.setMusic(save.music);
applyLang(); showTitle();
if (location.hostname === 'localhost') globalThis.swapfall = { get s() { return s; }, stage, G, doAct, get screen() { return screen; }, get save() { return save; } }; // for playtesting on the own machine only
