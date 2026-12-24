// Cut paper with a dark ink outline, light from the top left. Everything is drawn in units of one board square.
// Dolls stand on (0,0) and grow upwards (negative y); hats sit with their brim on (0,0).

export const INK = '#2b1b33';
export const CREAM = '#fff6e0';
export const RED = '#d0281c';
export const BLUE = '#2450b8';
export const FONT = 'Rockwell, "Rockwell Nova", "Roboto Slab", "Noto Serif", Cambria, Georgia, serif';
export const HAT_COLORS = { tophat: '#3f63c8', bowler: '#c8324f', fez: '#8e2f5c', witch: '#6a4bb0', propeller: '#e08a1e', cowboy: '#a5673a' };
export const DUEL_COLORS = ['#c8324f', '#1f6f96'];

/** Where the hat rests on each doll. */
export const HEAD = { needle: 0.76, scissors: 0.7, iron: 0.56, cushion: 0.52, spring: 0.68, magnet: 0.62, thimble: 0.6 };
export const COLORS = { needle: '#58b3da', scissors: '#56ad66', iron: '#9a86dc', cushion: '#f393ae', spring: '#f5c13d', magnet: '#c05fae', thimble: '#d6924a' };

/** Every kind has three cloths: same family of colour, but no two neighbours alike. */
const TINTS = {
  needle: ['#58b3da', '#8a9cf2', '#45c0bd'], scissors: ['#56ad66', '#94bf43', '#3b9a7a'], iron: ['#9a86dc', '#bd9ceb', '#7d74cb'], cushion: ['#f393ae', '#f9b39b', '#e57bb6'],
  spring: ['#f5c13d', '#f3a23d', '#f1dc6b'], magnet: ['#c05fae', '#dc6a96', '#a25fc4'], thimble: ['#d6924a', '#e3b255', '#b97f5b'],
};
const TAU = Math.PI * 2;
const LINE = 0.042;
export function shade(hex, k) {
  const [r, g, b] = hex[0] === '#' ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) : hex.match(/\d+/g).map(Number);
  const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
/** A piece of cut paper: flat colour, one flat shadow towards the bottom right, ink outline. */
function paper(g, path, color, line = LINE) {
  g.beginPath(); path(g); g.fillStyle = shade(color, -0.2); g.fill();
  g.save(); g.clip(); g.translate(-0.055, -0.035); g.beginPath(); path(g); g.fillStyle = color; g.fill(); g.restore();
  g.beginPath(); path(g); g.lineWidth = line; g.strokeStyle = INK; g.stroke();
}
const rr = (x, y, w, h, r) => (g) => g.roundRect(x, y, w, h, r);
const ell = (x, y, a, b) => (g) => g.ellipse(x, y, a, b, 0, 0, TAU);
function line(g, w, color, ...pts) { g.lineWidth = w; g.strokeStyle = color; g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
/** Ink line with a coloured core, for arms, blades and needles. */
function rod(g, w, color, ...pts) { line(g, w + LINE * 1.5, INK, ...pts); line(g, w, color, ...pts); }

function eyes(g, y, gap, r, o) {
  const wide = o.panic || o.gasp ? 1.18 : 1;
  const blink = !o.panic && !o.gasp && !o.dizzy && ((o.t || 0) * 0.31) % 1 > 0.965;
  for (const s of [-1, 1]) {
    const x = s * gap;
    g.lineCap = 'round'; g.strokeStyle = INK;
    if (o.dead) line(g, 0.04, INK, [x - r * 0.7, y - r * 0.7], [x + r * 0.7, y + r * 0.7]), line(g, 0.04, INK, [x + r * 0.7, y - r * 0.7], [x - r * 0.7, y + r * 0.7]);
    else if (o.doze || blink) { g.lineWidth = 0.034; g.beginPath(); g.arc(x, y, r * 0.8, 0.12 * Math.PI, 0.88 * Math.PI); g.stroke(); }
    else {
      g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(x, y, r * wide, 0, TAU); g.fill(); g.lineWidth = 0.026; g.stroke();
      let dx = (o.look?.x || 0) * r * 0.45, dy = (o.look?.y || 0) * r * 0.45;
      if (o.dizzy) { dx = Math.cos((o.t || 0) * 7 + s) * r * 0.45; dy = Math.sin((o.t || 0) * 7 + s) * r * 0.45; }
      g.fillStyle = INK; g.beginPath(); g.arc(x + dx, y + dy, r * (o.panic || o.gasp ? 0.34 : 0.52), 0, TAU); g.fill();
      if (o.aiming || o.brow) { const k = o.aiming ? 1 : o.brow; line(g, 0.036, INK, [x - s * r * 0.95, y - r * (1.05 - 0.35 * k)], [x + s * r * 0.95, y - r * (1.05 + 0.35 * k)]); }
    }
  }
}
function mouth(g, y, o, w = 0.07) {
  g.strokeStyle = INK; g.lineWidth = 0.034; g.lineCap = 'round'; g.beginPath();
  if (o.panic || o.gasp || o.dead) { g.ellipse(0, y + 0.01, w * 0.62, w * (o.panic ? 0.85 : 0.62), 0, 0, TAU); g.fillStyle = INK; g.fill(); return; }
  if (o.dizzy) { g.moveTo(-w, y); g.quadraticCurveTo(-w / 2, y - 0.035, 0, y); g.quadraticCurveTo(w / 2, y + 0.035, w, y); g.stroke(); return; }
  if (o.worn && !o.tired) { // wearing you is bliss
    g.moveTo(-w, y - 0.02); g.quadraticCurveTo(0, y + w * 1.7, w, y - 0.02); g.closePath(); g.fillStyle = '#fffdf6'; g.fill(); g.stroke();
    return;
  }
  if (o.tired) { g.moveTo(-w, y + 0.02); for (let i = 0; i < 4; i++) g.lineTo(-w + ((i + 1) * w) / 2, y + (i % 2 ? 0.02 : -0.02)); }
  else if (o.aiming) { g.moveTo(-w, y + 0.018); g.lineTo(w, y - 0.018); }
  else if (o.doze) g.ellipse(0, y, w * 0.35, w * 0.35, 0, 0, TAU);
  else g.arc(0, y + w, w, 1.2 * Math.PI, 1.8 * Math.PI);
  g.stroke();
}
function cheeks(g, y, gap, o) {
  if (!o.worn) return;
  g.fillStyle = o.tired ? '#e4572e' : '#f0708f'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * gap, y, 0.042, 0.028, 0, 0, TAU); g.fill(); }
}
function feet(g, gap, color) { for (const s of [-1, 1]) paper(g, ell(s * gap + 0.015, -0.035, 0.09, 0.048), color, 0.034); }
/** Two stick arms. The pose tells the mood: down, on the hips, reaching for the hat, or up in the air. */
function arms(g, x, y, o, color) {
  const wave = Math.sin((o.t || 0) * 22) * 0.05;
  for (const s of [-1, 1]) {
    let e = [s * (x + 0.1), y + 0.11], h = [s * (x + 0.07), y + 0.22];
    if (o.panic || o.dead) { e = [s * (x + 0.12), y - 0.06]; h = [s * (x + 0.17) + wave, y - 0.2]; }
    else if (o.gasp) { e = [s * (x + 0.1), y + 0.05]; h = [s * (x + 0.02), y - 0.06]; }
    else if (o.tired) { e = [s * (x + 0.13), y + 0.06]; h = [s * (x + 0.02), y + 0.15]; }
    else if (o.worn) { const b = Math.sin((o.t || 0) * 5) * 0.03; e = [s * (x + 0.11), y + 0.03 + b * s]; h = [s * (x + 0.17), y - 0.07 + b * s]; }
    else if (o.aiming && o.look && s === (o.look.x < 0 ? -1 : 1)) { e = [s * (x + 0.08), y + 0.03]; h = [s * (x + 0.1) + o.look.x * 0.08, y + o.look.y * 0.1]; }
    line(g, 0.058, INK, [s * x, y], e, h);
    g.fillStyle = color; g.beginPath(); g.arc(h[0], h[1], 0.043, 0, TAU); g.fill(); g.lineWidth = 0.028; g.strokeStyle = INK; g.stroke();
  }
}
const SCARVES = ['#f5c13d', '#c8324f', '#fff6e0', '#2f8f87', '#f07a3c', '#6a4bb0'];
/** Something of its own for every doll, so that a row of the same kind is a row of characters. */
function extras(g, o, w, neck, faceY, gap) {
  const v = o.v || 0, col = SCARVES[v % SCARVES.length];
  if (v % 4 === 0) { // scarf
    paper(g, (p) => { p.moveTo(-w, neck - 0.03); p.quadraticCurveTo(0, neck + 0.05, w, neck - 0.03); p.lineTo(w, neck + 0.045); p.quadraticCurveTo(0, neck + 0.13, -w, neck + 0.045); p.closePath(); }, col, 0.03);
    paper(g, rr(w * 0.35, neck + 0.05, 0.075, 0.14, 0.02), col, 0.03);
  } else if (v % 4 === 1) { // bow tie
    paper(g, (p) => { p.moveTo(0, neck + 0.03); p.lineTo(-0.1, neck - 0.03); p.lineTo(-0.1, neck + 0.1); p.lineTo(0.1, neck - 0.03); p.lineTo(0.1, neck + 0.1); p.closePath(); }, col, 0.03);
  } else if (v % 4 === 2) { // patch
    g.save(); g.translate(w * 0.42, neck + 0.09); g.rotate(0.2); paper(g, rr(-0.06, -0.055, 0.12, 0.11, 0.015), col, 0.026); g.restore();
  } else { // buttons
    for (const y of [0.03, 0.13]) { g.fillStyle = col; g.beginPath(); g.arc(0, neck + y, 0.034, 0, TAU); g.fill(); g.lineWidth = 0.026; g.strokeStyle = INK; g.stroke(); }
  }
  if (o.worn || o.dead) return;
  if (v % 5 === 1) { g.lineWidth = 0.026; g.strokeStyle = INK; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * gap, faceY, 0.105, 0, TAU); g.stroke(); } } // glasses
  if (v % 5 === 3) { g.fillStyle = INK; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.05, faceY + 0.115, 0.062, 0.027, s * 0.35, 0, TAU); g.fill(); } } // moustache
}
/** A sprout of thread hair; hidden under your hat. */
function hair(g, y, o) {
  if (o.worn || o.bald) return;
  const v = o.v || 0, sway = Math.sin((o.t || 0) * 2.3) * 0.015;
  for (const a of v % 3 === 0 ? [-0.07, 0, 0.07] : v % 3 === 1 ? [0] : [-0.12, -0.04, 0.05, 0.12]) { g.lineWidth = 0.034; g.lineCap = 'round'; g.strokeStyle = INK; g.beginPath(); g.moveTo(a * 0.6, y + 0.02); g.quadraticCurveTo(a * 1.2, y - 0.05, a * 1.7 + (v % 3 === 1 ? 0.07 : 0) + sway, y - (v % 3 === 1 ? 0.06 : 0.085)); g.stroke(); }
}

export function drawDoll(g, type, o = {}) {
  const c = TINTS[type][(o.v || 0) % 3], dark = shade(c, -0.42);
  g.save(); g.lineJoin = 'round';
  switch (type) {
    case 'needle': { // a lanky fencer
      feet(g, 0.1, dark);
      const side = o.aiming && o.look?.x < 0 ? -1 : 1, low = o.aiming ? 1 : 0;
      g.save(); g.translate(side * 0.29, -0.3); g.rotate(low ? Math.atan2(o.look.y, o.look.x) * 0.9 + Math.PI / 2 : 0.06 * side);
      rod(g, 0.035, '#f3f6f7', [0, 0.24], [0, -0.38]); line(g, 0.024, INK, [0, 0.13], [0, 0.2]);
      g.lineWidth = 0.032; g.strokeStyle = SCARVES[(o.v || 0) % 6]; g.beginPath(); g.moveTo(0, 0.18); g.quadraticCurveTo(0.13, 0.2, 0.05, 0.34); g.stroke(); g.restore();
      arms(g, 0.16, -0.36, o, c);
      paper(g, (p) => { p.moveTo(-0.16, -0.06); p.lineTo(-0.185, -0.6); p.quadraticCurveTo(-0.18, -0.81, 0, -0.81); p.quadraticCurveTo(0.18, -0.81, 0.185, -0.6); p.lineTo(0.16, -0.06); p.closePath(); }, c);
      hair(g, -0.81, o);
      extras(g, o, 0.17, -0.3, -0.6, 0.085);
      if (!o.worn) eyes(g, -0.6, 0.085, 0.08, o);
      mouth(g, -0.42, o, 0.06); cheeks(g, -0.47, 0.12, o);
      break;
    }
    case 'scissors': { // snips with both hands, stands on its handles
      for (const s of [-1, 1]) { g.lineWidth = 0.1; g.strokeStyle = INK; g.beginPath(); g.ellipse(s * 0.14, -0.11, 0.1, 0.085, s * 0.3, 0, TAU); g.stroke(); g.lineWidth = 0.045; g.strokeStyle = '#f07a3c'; g.stroke(); }
      const snip = o.panic || o.dead ? 0.9 : o.aiming ? 0.35 + Math.abs(Math.sin((o.t || 0) * 5)) * 0.5 : o.worn ? 0.2 : 0.06;
      for (const s of [-1, 1]) rod(g, 0.055, '#f3f6f7', [s * 0.2, -0.36], [s * (0.33 + snip * 0.1), -0.5 - snip * 0.22]);
      paper(g, (p) => { p.moveTo(0, -0.75); p.quadraticCurveTo(0.27, -0.75, 0.26, -0.5); p.quadraticCurveTo(0.24, -0.3, 0.13, -0.16); p.lineTo(-0.13, -0.16); p.quadraticCurveTo(-0.24, -0.3, -0.26, -0.5); p.quadraticCurveTo(-0.27, -0.75, 0, -0.75); }, c);
      hair(g, -0.75, o);
      extras(g, o, 0.17, -0.3, -0.55, 0.1);
      if (!o.worn) eyes(g, -0.55, 0.1, 0.088, o);
      mouth(g, -0.385, o); cheeks(g, -0.43, 0.15, o);
      break;
    }
    case 'iron': { // heavy, steaming, a little pompous
      if (o.aiming || o.tired) for (let i = 0; i < 3; i++) {
        const k = ((o.t || 0) * 0.9 + i / 3) % 1; g.globalAlpha *= 1 - k; g.fillStyle = '#fffdf6'; g.strokeStyle = INK; g.lineWidth = 0.022;
        g.beginPath(); g.arc(0.34 + k * 0.08, -0.32 - k * 0.36, 0.045 + k * 0.06, 0, TAU); g.fill(); g.stroke(); g.globalAlpha /= 1 - k || 1;
      }
      arms(g, 0.28, -0.3, o, c);
      paper(g, (p) => { p.moveTo(-0.33, -0.13); p.quadraticCurveTo(-0.33, -0.6, 0, -0.62); p.quadraticCurveTo(0.33, -0.6, 0.33, -0.13); p.closePath(); }, c);
      paper(g, rr(-0.38, -0.16, 0.76, 0.14, 0.05), '#e6eaed');
      extras(g, { ...o, v: (o.v || 0) % 4 === 3 ? 1 : (o.v || 0) % 4 === 2 ? 2 : o.v }, 0.24, -0.23, -0.44, 0.11);
      if (!o.worn) eyes(g, -0.44, 0.11, 0.09, o);
      mouth(g, -0.285, o, 0.08); cheeks(g, -0.33, 0.19, o);
      break;
    }
    case 'cushion': { // round, cheerful and explosive
      const puff = o.lit ? 1 + 0.06 * Math.sin((o.t || 0) * 16) : 1; g.scale(puff, puff);
      feet(g, 0.16, dark); arms(g, 0.31, -0.3, o, c);
      for (const [a, b, x, y, col] of [[-0.22, -0.46, -0.33, -0.63, '#f5c13d'], [0.22, -0.46, 0.35, -0.61, '#2f8f87'], [0.12, -0.5, 0.16, -0.68, '#fff6e0']]) { if (o.worn && x > 0 && x < 0.2) continue; line(g, 0.026, INK, [a, b], [x, y]); g.fillStyle = col; g.beginPath(); g.arc(x, y, 0.042, 0, TAU); g.fill(); g.lineWidth = 0.026; g.stroke(); }
      paper(g, ell(0, -0.3, 0.36, 0.265), c);
      g.lineWidth = 0.024; g.strokeStyle = dark; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.12, -0.53); g.quadraticCurveTo(s * 0.32, -0.3, s * 0.12, -0.06); g.stroke(); }
      if (!o.worn) eyes(g, -0.37, 0.1, 0.09, o);
      mouth(g, -0.2, o, 0.08); cheeks(g, -0.27, 0.2, o);
      if (o.lit) { // burning fuse
        line(g, 0.034, INK, [0, -0.55], [0.05, -0.64], [0.02, -0.72]);
        g.fillStyle = '#ffb52e'; star(g, 0.02, -0.75, 0.1 + 0.03 * Math.sin((o.t || 0) * 23), 0.045, 7, (o.t || 0) * 5); g.fill(); g.lineWidth = 0.024; g.strokeStyle = INK; g.stroke();
      }
      break;
    }
    case 'spring': { // never quite stands still
      const sag = Math.sin((o.t || 0) * (o.aiming ? 10 : 4)) * (o.aiming ? 0.014 : 0.006);
      for (let i = 0; i < 4; i++) { const y = -0.06 - i * (0.082 + sag); g.beginPath(); g.ellipse(0, y, 0.19 - i * 0.012, 0.05, -0.12, 0, TAU); g.lineWidth = 0.088; g.strokeStyle = INK; g.stroke(); g.lineWidth = 0.034; g.strokeStyle = '#eef1f2'; g.stroke(); }
      arms(g, 0.21, -0.45, o, c);
      paper(g, ell(0, -0.53, 0.25, 0.225), c); hair(g, -0.75, o);
      if (!o.worn) eyes(g, -0.57, 0.095, 0.088, o);
      mouth(g, -0.41, o); cheeks(g, -0.47, 0.16, o);
      if (!o.worn && (o.v || 0) % 2) { g.fillStyle = dark; for (const s of [-1, 1]) for (const q of [0, 0.05]) { g.beginPath(); g.arc(s * (0.14 + q), -0.465 + q * 0.4, 0.014, 0, TAU); g.fill(); } }
      break;
    }
    case 'magnet': { // straddles, crackles, wants everybody close
      arms(g, 0.29, -0.4, o, c);
      paper(g, (p) => { p.moveTo(-0.32, -0.12); p.lineTo(-0.32, -0.38); p.arc(0, -0.36, 0.32, Math.PI, 0); p.lineTo(0.32, -0.12); p.lineTo(0.12, -0.12); p.lineTo(0.12, -0.22); p.arc(0, -0.2, 0.12, 0, Math.PI, true); p.lineTo(-0.12, -0.12); p.closePath(); }, c);
      for (const x of [-0.33, 0.11]) paper(g, rr(x, -0.17, 0.22, 0.16, 0.02), '#e6eaed', 0.036);
      if (o.aiming || o.worn) { const j = Math.sin((o.t || 0) * 30) * 0.03; line(g, 0.06, INK, [-0.1, -0.05], [-0.04, -0.09 + j], [0.04, -0.03 - j], [0.1, -0.06]); line(g, 0.028, '#ffe26a', [-0.1, -0.05], [-0.04, -0.09 + j], [0.04, -0.03 - j], [0.1, -0.06]); }
      if (!o.worn) { hair(g, -0.68, o); eyes(g, -0.5, 0.105, 0.09, o); if ((o.v || 0) % 3 === 1) { g.lineWidth = 0.026; g.strokeStyle = INK; g.beginPath(); g.arc(0.105, -0.5, 0.115, 0, TAU); g.stroke(); line(g, 0.02, INK, [0.2, -0.45], [0.25, -0.25]); } }
      mouth(g, -0.335, o, 0.06); cheeks(g, -0.4, 0.18, o);
      break;
    }
    case 'thimble': { // a knight in very small armour
      feet(g, 0.13, dark); arms(g, 0.23, -0.34, o, c);
      const bare = o.armor === false;
      paper(g, (p) => { p.moveTo(-0.29, -0.05); p.lineTo(-0.235, -0.5); p.quadraticCurveTo(-0.2, -0.65, 0, -0.65); p.quadraticCurveTo(0.2, -0.65, 0.235, -0.5); p.lineTo(0.29, -0.05); p.closePath(); }, bare ? '#c9b49a' : c);
      if (!bare) {
        g.fillStyle = dark; for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(-0.19 + i * 0.076 + (r % 2) * 0.02, -0.17 - r * 0.07, 0.02, 0, TAU); g.fill(); }
        paper(g, rr(-0.31, -0.11, 0.62, 0.08, 0.04), shade(COLORS.thimble, 0.4), 0.034);
      } else line(g, 0.028, INK, [0.1, -0.62], [0.03, -0.5], [0.12, -0.42], [0.05, -0.3]);
      if (!o.worn) { if (!bare) { g.save(); g.fillStyle = '#f07a3c'; g.beginPath(); g.ellipse(0.06, -0.72, 0.055, 0.1, 0.5, 0, TAU); g.fill(); g.lineWidth = 0.03; g.strokeStyle = INK; g.stroke(); g.restore(); } eyes(g, -0.47, 0.095, 0.085, o); }
      mouth(g, -0.31, o); cheeks(g, -0.37, 0.16, o);
      break;
    }
  }
  if (o.nervous && !o.dead) { const k = ((o.t || 0) * 0.8) % 1, y = -HEAD[type] + 0.08 + k * 0.16; g.globalAlpha *= 1 - k * k; g.fillStyle = '#e9f7ff'; g.strokeStyle = INK; g.lineWidth = 0.024; g.beginPath(); g.moveTo(0.23, y - 0.08); g.quadraticCurveTo(0.31, y + 0.04, 0.23, y + 0.05); g.quadraticCurveTo(0.15, y + 0.04, 0.23, y - 0.08); g.fill(); g.stroke(); }
  g.restore();
}
/** The courier's parcel: a reel of thread with little wings. */
export function drawParcel(g, t = 0) {
  g.save(); g.lineJoin = 'round'; const f = 0.05 + Math.abs(Math.sin(t * 9)) * 0.12;
  for (const s of [-1, 1]) paper(g, (p) => { p.moveTo(s * 0.09, 0); p.quadraticCurveTo(s * 0.24, -f - 0.1, s * 0.33, -f); p.quadraticCurveTo(s * 0.24, 0.06, s * 0.09, 0.05); p.closePath(); }, '#fffdf6', 0.03);
  paper(g, rr(-0.1, -0.09, 0.2, 0.18, 0.03), '#ffd34d', 0.034); for (const y of [-0.13, 0.08]) paper(g, rr(-0.14, y, 0.28, 0.06, 0.025), '#c58548', 0.03);
  g.restore();
}

export function star(g, x, y, R, r, n, rot = 0) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n, q = i % 2 ? r : R;
    g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.closePath();
}

export function drawHat(g, kind, o = {}) {
  const c = HAT_COLORS[kind] || HAT_COLORS.tophat;
  g.save(); g.lineJoin = 'round';
  const band = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); line(g, 0.024, INK, [x, y], [x + w, y]); };
  const brim = (w, h) => paper(g, ell(0, 0, w, h), shade(c, -0.08));
  let eyeY = -0.2, gap = 0.075, r = 0.068;
  switch (kind) {
    case 'bowler':
      paper(g, (p) => { p.moveTo(-0.23, -0.02); p.bezierCurveTo(-0.26, -0.46, 0.26, -0.46, 0.23, -0.02); p.closePath(); }, c);
      band(-0.225, -0.11, 0.45, 0.08, CREAM);
      brim(0.34, 0.06); eyeY = -0.2; break;
    case 'fez':
      paper(g, (p) => { p.moveTo(-0.23, 0.02); p.lineTo(-0.17, -0.36); p.quadraticCurveTo(0, -0.4, 0.17, -0.36); p.lineTo(0.23, 0.02); p.quadraticCurveTo(0, 0.07, -0.23, 0.02); }, c);
      g.strokeStyle = '#e8b93c'; g.lineWidth = 0.025; g.beginPath(); g.moveTo(0, -0.38); g.quadraticCurveTo(0.24, -0.42, 0.26 + Math.sin((o.t || 0) * 3) * 0.02, -0.18); g.stroke();
      g.fillStyle = '#e8b93c'; g.beginPath(); g.ellipse(0.26 + Math.sin((o.t || 0) * 3) * 0.02, -0.14, 0.03, 0.06, 0, 0, TAU); g.fill(); eyeY = -0.17; break;
    case 'witch':
      paper(g, (p) => { p.moveTo(-0.22, 0); p.quadraticCurveTo(-0.12, -0.34, -0.02, -0.5); p.quadraticCurveTo(0.1, -0.6, 0.2, -0.5); p.quadraticCurveTo(0.1, -0.48, 0.12, -0.36); p.lineTo(0.22, 0); p.closePath(); }, c);
      band(-0.19, -0.1, 0.38, 0.07, '#f5c13d');
      brim(0.4, 0.07); eyeY = -0.19; gap = 0.066; r = 0.06; break;
    case 'propeller': {
      paper(g, (p) => { p.moveTo(-0.24, 0.01); p.bezierCurveTo(-0.24, -0.36, 0.24, -0.36, 0.24, 0.01); p.closePath(); }, c);
      g.save(); g.beginPath(); g.moveTo(-0.24, 0.01); g.bezierCurveTo(-0.24, -0.36, 0.24, -0.36, 0.24, 0.01); g.clip(); g.fillStyle = '#f2e6c4'; g.fillRect(-0.24, -0.4, 0.13, 0.5); g.fillRect(0.11, -0.4, 0.13, 0.5); g.restore();
      g.strokeStyle = INK; g.lineWidth = 0.025; g.beginPath(); g.moveTo(0, -0.26); g.lineTo(0, -0.36); g.stroke();
      const w = 0.2 * Math.cos((o.t || 0) * (o.air ? 40 : 4)); g.fillStyle = '#4c9d6a';
      g.beginPath(); g.ellipse(w / 2, -0.37, Math.abs(w / 2) + 0.02, 0.03, 0, 0, TAU); g.ellipse(-w / 2, -0.37, Math.abs(w / 2) + 0.02, 0.03, 0, 0, TAU); g.fill();
      paper(g, (p) => p.ellipse(0.02, 0.0, 0.3, 0.05, 0, 0, TAU), shade(c, -0.1)); eyeY = -0.13; break;
    }
    case 'cowboy':
      paper(g, (p) => { p.moveTo(-0.22, 0); p.lineTo(-0.2, -0.32); p.quadraticCurveTo(-0.14, -0.46, -0.03, -0.35); p.quadraticCurveTo(0.12, -0.46, 0.19, -0.32); p.lineTo(0.22, 0); p.closePath(); }, c);
      band(-0.205, -0.11, 0.41, 0.07, '#2f8f87');
      paper(g, (p) => { p.moveTo(-0.42, -0.14); p.quadraticCurveTo(-0.3, -0.02, 0, -0.03); p.quadraticCurveTo(0.3, -0.02, 0.42, -0.14); p.quadraticCurveTo(0.36, 0.08, 0, 0.08); p.quadraticCurveTo(-0.36, 0.08, -0.42, -0.14); }, shade(c, 0.1)); eyeY = -0.21; break;
    default:
      paper(g, (p) => { p.moveTo(-0.2, 0); p.lineTo(-0.23, -0.44); p.quadraticCurveTo(0, -0.5, 0.23, -0.44); p.lineTo(0.2, 0); p.closePath(); }, c);
      band(-0.195, -0.12, 0.39, 0.09, '#f5c13d');
      brim(0.34, 0.06); eyeY = -0.27;
  }
  eyes(g, eyeY, gap, r, { ...o, dead: o.dead, dizzy: o.dizzy });
  // open seams for lost stitches
  if (o.lost > 0) {
    g.strokeStyle = CREAM; g.lineWidth = 0.02; g.lineCap = 'round';
    for (let i = 0; i < o.lost; i++) { const x = 0.13 - i * 0.26; g.beginPath(); g.moveTo(x, -0.36); g.lineTo(x + 0.04, -0.3); g.lineTo(x - 0.02, -0.25); g.stroke(); }
  }
  if (o.trims) drawTrims(g, o.trims, kind);
  g.restore();
}
function drawTrims(g, trims, kind) {
  const h = kind === 'tophat' ? 0 : 0.06;
  if (trims.includes('feather')) {
    g.fillStyle = '#4fae83'; g.strokeStyle = '#256b4b'; g.lineWidth = 0.015;
    g.beginPath(); g.moveTo(-0.2, -0.06); g.quadraticCurveTo(-0.42, -0.3, -0.3, -0.58); g.quadraticCurveTo(-0.18, -0.34, -0.2, -0.06); g.fill(); g.stroke();
  }
  if (trims.includes('rubber')) { g.strokeStyle = '#2d2a33'; g.lineWidth = 0.045; g.beginPath(); g.ellipse(0, 0.015, 0.34, 0.055, 0, 0, Math.PI); g.stroke(); }
  if (trims.includes('lead')) { g.fillStyle = '#6e7480'; g.strokeStyle = INK; g.lineWidth = 0.014; g.beginPath(); g.roundRect(0.2, -0.05, 0.1, 0.12, 0.02); g.fill(); g.stroke(); }
  if (trims.includes('buckle')) { g.strokeStyle = '#d9dde2'; g.lineWidth = 0.03; g.strokeRect(-0.05, -0.115 + h * 0.5, 0.1, 0.085); }
  if (trims.includes('ribbon')) { g.strokeStyle = '#ea6fa0'; g.lineWidth = 0.035; g.lineCap = 'round'; g.beginPath(); g.moveTo(0.2, -0.07); g.lineTo(0.33, -0.12); g.lineTo(0.34, 0.06); g.stroke(); }
  if (trims.includes('lining')) { g.strokeStyle = '#ff8a2a'; g.lineWidth = 0.02; g.setLineDash([0.04, 0.03]); g.beginPath(); g.ellipse(0, 0.0, 0.3, 0.045, 0, 0, TAU); g.stroke(); g.setLineDash([]); }
  if (trims.includes('sweatband')) { g.fillStyle = '#fff'; g.fillRect(-0.2, -0.045, 0.4, 0.025); }
  if (trims.includes('spool')) { g.fillStyle = '#e9dcb8'; g.strokeStyle = INK; g.lineWidth = 0.012; g.beginPath(); g.roundRect(-0.3, -0.06, 0.08, 0.1, 0.015); g.fill(); g.stroke(); }
}
/** Big sign for a trim, drawn in a box of 1 x 1 around (0,0). */
export function drawTrimIcon(g, trim) {
  g.save(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 0.045;
  const arrows = (inward) => {
    g.strokeStyle = BLUE; g.lineWidth = 0.055;
    for (let i = 0; i < 4; i++) {
      g.save(); g.rotate(i * Math.PI / 2 + Math.PI / 4); g.beginPath();
      const a = inward ? 0.47 : 0.31, b = inward ? 0.31 : 0.47, d = inward ? 0.08 : -0.08;
      g.moveTo(a, 0); g.lineTo(b, 0); g.moveTo(b + d, -0.07); g.lineTo(b, 0); g.lineTo(b + d, 0.07); g.stroke(); g.restore();
    }
    g.strokeStyle = INK; g.lineWidth = 0.04;
  };
  switch (trim) {
    case 'feather':
      g.fillStyle = '#4fae83'; g.beginPath(); g.moveTo(-0.3, 0.4); g.bezierCurveTo(-0.42, -0.1, 0, -0.42, 0.36, -0.42); g.bezierCurveTo(0.36, 0, 0.1, 0.3, -0.3, 0.4); g.fill(); g.stroke();
      g.strokeStyle = CREAM; g.beginPath(); g.moveTo(-0.36, 0.46); g.quadraticCurveTo(-0.05, 0.02, 0.24, -0.3); g.stroke(); break;
    case 'lead':
      arrows(false); g.fillStyle = '#7b828e'; g.beginPath(); g.moveTo(-0.16, -0.14); g.lineTo(0.16, -0.14); g.lineTo(0.23, 0.2); g.lineTo(-0.23, 0.2); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.arc(0, -0.19, 0.06, 0, TAU); g.stroke(); break;
    case 'buckle':
      arrows(true); g.lineWidth = 0.15; g.strokeStyle = INK; g.beginPath(); g.arc(0, 0.0, 0.15, Math.PI, 0); g.lineTo(0.15, 0.16); g.moveTo(-0.15, 0); g.lineTo(-0.15, 0.16); g.stroke(); g.lineWidth = 0.09; g.strokeStyle = COLORS.magnet; g.stroke(); break;
    case 'rubber':
      g.fillStyle = '#7c4c2c'; g.fillRect(0.32, -0.45, 0.12, 0.9); g.strokeStyle = BLUE; g.lineWidth = 0.075; g.setLineDash([0.12, 0.09]); g.beginPath(); g.moveTo(-0.36, -0.42); g.lineTo(0.3, 0.04); g.lineTo(-0.3, 0.4); g.stroke();
      g.setLineDash([]); g.beginPath(); g.moveTo(-0.13, 0.4); g.lineTo(-0.32, 0.41); g.lineTo(-0.22, 0.24); g.stroke(); break;
    case 'sweatband':
      g.fillStyle = '#fffdf6'; g.beginPath(); g.ellipse(0, 0, 0.42, 0.2, 0, 0, TAU); g.ellipse(0, -0.05, 0.3, 0.1, 0, 0, TAU, true); g.fill(); g.stroke();
      g.strokeStyle = '#2d7a46'; g.lineWidth = 0.075; g.beginPath(); g.moveTo(0.28, 0.2); g.lineTo(0.28, 0.44); g.moveTo(0.16, 0.32); g.lineTo(0.4, 0.32); g.stroke(); break;
    case 'lining':
      g.fillStyle = '#ffb52e'; star(g, 0, 0, 0.46, 0.27, 10, 0.2); g.fill(); g.stroke(); g.fillStyle = '#e4572e'; star(g, 0, 0, 0.26, 0.15, 8, 0); g.fill(); break;
    case 'ribbon':
      g.strokeStyle = '#d63d86'; g.lineWidth = 0.13; g.beginPath(); g.moveTo(-0.2, 0.4); g.lineTo(-0.2, -0.3); g.lineTo(0.24, -0.3); g.stroke(); g.fillStyle = '#d63d86'; g.beginPath(); g.moveTo(0.2, -0.48); g.lineTo(0.44, -0.3); g.lineTo(0.2, -0.12); g.fill(); break;
    case 'spool':
      g.fillStyle = '#e9dcb8'; g.beginPath(); g.roundRect(-0.26, -0.28, 0.52, 0.56, 0.06); g.fill(); g.stroke(); g.lineWidth = 0.025; for (let i = -2; i < 3; i++) { g.beginPath(); g.moveTo(-0.26, i * 0.1); g.lineTo(0.26, i * 0.1 + 0.03); g.stroke(); }
      g.fillStyle = '#b97e42'; g.lineWidth = 0.035; for (const y of [-0.42, 0.28]) { g.beginPath(); g.roundRect(-0.35, y, 0.7, 0.14, 0.05); g.fill(); g.stroke(); } break;
    default: // mend: a big stitch and the needle
      g.strokeStyle = BLUE; g.lineWidth = 0.12; g.beginPath(); g.moveTo(-0.24, -0.24); g.lineTo(0.24, 0.24); g.moveTo(0.24, -0.24); g.lineTo(-0.24, 0.24); g.stroke(); g.strokeStyle = '#8d929c'; g.lineWidth = 0.045; g.beginPath(); g.moveTo(-0.44, 0.44); g.lineTo(0.44, 0.1); g.stroke();
  }
  g.restore();
}
export function drawCrown(g, jewels, o = {}) {
  g.save(); g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-0.25, 0.02); g.lineTo(-0.29, -0.28); g.lineTo(-0.13, -0.15); g.lineTo(0, -0.34); g.lineTo(0.13, -0.15); g.lineTo(0.29, -0.28); g.lineTo(0.25, 0.02); g.quadraticCurveTo(0, 0.08, -0.25, 0.02);
  g.fillStyle = '#f0b91f'; g.fill(); g.lineWidth = 0.035; g.strokeStyle = INK; g.stroke();
  eyes(g, -0.07, 0.075, 0.055, { ...o });
  g.strokeStyle = INK; g.lineWidth = 0.03; g.beginPath(); g.moveTo(-0.15, -0.16); g.lineTo(-0.04, -0.12); g.moveTo(0.15, -0.16); g.lineTo(0.04, -0.12); g.stroke();
  for (let i = 0; i < jewels; i++) {
    const a = jewels === 1 ? 0 : (i / (jewels - 1) - 0.5) * Math.min(0.5, 0.16 * (jewels - 1));
    g.fillStyle = i % 2 ? '#5fd0b4' : '#e85c8c'; g.strokeStyle = '#fff'; g.lineWidth = 0.014;
    star(g, a, -0.36, 0.055, 0.04, 4, Math.PI / 4); g.fill(); g.stroke();
  }
  g.restore();
}

// ---------- the quilt ----------
// Every floor is a different printed cloth, none of them red, so danger always stands out.
export const CLOTHS = [
  ['#fbe9bd', '#f3d58f', 'daisies'], ['#d8efe6', '#a9d9c8', 'dots'], ['#e9e0f7', '#c9b7e8', 'stripes'], ['#fbe6a2', '#f0c95e', 'crowns'],
  ['#e3efc3', '#bcd88b', 'daisies'], ['#d3e8f7', '#a3cbe8', 'check'], ['#f8dfc6', '#eabf93', 'stripes'], ['#e3e6ee', '#b9c2d6', 'stars'], ['#fbeccb', '#d8c4ee', 'crowns'],
];
export function paintCloth(g, u, cloth, x, y, dark, n = 0) {
  const [a, b, kind] = cloth;
  g.save(); g.fillStyle = dark ? b : a; g.fillRect(x, y, u, u); g.beginPath(); g.rect(x, y, u, u); g.clip();
  const print = shade(b, dark ? 0.38 : 0.02); g.fillStyle = g.strokeStyle = print;
  if (kind === 'stripes') for (let i = 0; i < 4; i++) g.fillRect(x + (i + 0.35) * u / 4, y, u * 0.075, u);
  else if (kind === 'check') { for (const k of [0.22, 0.62]) { g.fillRect(x + k * u, y, u * 0.14, u); g.fillRect(x, y + k * u, u, u * 0.14); } }
  else for (const [px, py] of [[0.27, 0.29], [0.74, 0.25], [0.5, 0.56], [0.25, 0.8], [0.76, 0.78]]) {
    const cx = x + (px + ((n * 7) % 5 - 2) * 0.012) * u, cy = y + (py + ((n * 11) % 5 - 2) * 0.012) * u;
    if (kind === 'dots') { g.beginPath(); g.arc(cx, cy, u * 0.055, 0, TAU); g.fill(); }
    else if (kind === 'stars') { star(g, cx, cy, u * 0.085, u * 0.038, 5, n + px * 4); g.fill(); }
    else if (kind === 'crowns') { g.beginPath(); g.moveTo(cx - u * 0.07, cy + u * 0.05); g.lineTo(cx - u * 0.08, cy - u * 0.05); g.lineTo(cx - u * 0.03, cy); g.lineTo(cx, cy - u * 0.07); g.lineTo(cx + u * 0.03, cy); g.lineTo(cx + u * 0.08, cy - u * 0.05); g.lineTo(cx + u * 0.07, cy + u * 0.05); g.fill(); }
    else { for (let i = 0; i < 5; i++) { const q = (i / 5) * TAU + n; g.beginPath(); g.arc(cx + Math.cos(q) * u * 0.05, cy + Math.sin(q) * u * 0.05, u * 0.034, 0, TAU); g.fill(); } g.fillStyle = dark ? b : a; g.beginPath(); g.arc(cx, cy, u * 0.026, 0, TAU); g.fill(); g.fillStyle = print; }
  }
  g.setLineDash([u * 0.09, u * 0.06]); g.lineWidth = u * 0.024; g.strokeStyle = shade(b, -0.22); g.globalAlpha = 0.55;
  g.strokeRect(x + u * 0.05, y + u * 0.05, u * 0.9, u * 0.9);
  g.restore();
}
export function drawButton(g, r, color, hot) { // a sewing button marks a square you can walk to
  g.beginPath(); g.arc(0, r * 0.2, r, 0, TAU); g.fillStyle = INK; g.fill();
  g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = color; g.fill(); g.lineWidth = r * 0.22; g.strokeStyle = INK; g.stroke();
  g.beginPath(); g.arc(0, 0, r * 0.62, 0, TAU); g.lineWidth = r * 0.13; g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke();
  g.fillStyle = hot ? '#fff' : INK;
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.arc(x * r * 0.23, y * r * 0.23, r * 0.12, 0, TAU); g.fill(); }
}
export function drawSpool(g, r) {
  g.save(); g.scale(r, r); g.lineJoin = 'round';
  g.fillStyle = 'rgba(43,27,51,.28)'; g.beginPath(); g.ellipse(0.1, 0.88, 0.95, 0.24, 0, 0, TAU); g.fill();
  const L = 0.1, S = (path, c) => { g.beginPath(); path(g); g.fillStyle = shade(c, -0.2); g.fill(); g.save(); g.clip(); g.translate(-0.16, 0); g.beginPath(); path(g); g.fillStyle = c; g.fill(); g.restore(); g.beginPath(); path(g); g.lineWidth = L; g.strokeStyle = INK; g.stroke(); };
  S(rr(-0.66, -0.66, 1.32, 1.32, 0.1), '#2f8f87');
  g.strokeStyle = '#1d5f5a'; g.lineWidth = 0.06; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(-0.6, i * 0.17); g.lineTo(0.6, i * 0.17 + 0.07); g.stroke(); }
  for (const y of [-0.92, 0.62]) S(rr(-0.88, y, 1.76, 0.3, 0.12), '#d6924a');
  g.restore();
}
export function drawHole(g, r) {
  g.save(); g.beginPath();
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, q = r * (i % 2 ? 0.86 : 1.04); g.lineTo(Math.cos(a) * q, Math.sin(a) * q * 0.9); }
  g.closePath(); g.fillStyle = '#171022'; g.fill(); g.lineWidth = r * 0.13; g.strokeStyle = INK; g.stroke();
  g.fillStyle = '#44345a'; g.beginPath(); g.ellipse(r * 0.08, r * 0.34, r * 0.6, r * 0.3, 0, 0, Math.PI); g.fill();
  g.restore();
}
/** Signs of the special rooms, in a box of 1 x 1 around (0,0). */
export function drawRoomIcon(g, room) {
  g.save(); g.lineJoin = g.lineCap = 'round';
  const S = (path, c, w = 0.05) => { g.beginPath(); path(g); g.fillStyle = c; g.fill(); g.lineWidth = w; g.strokeStyle = INK; g.stroke(); };
  if (room === 'draft') for (const [y, x, e] of [[-0.22, 0.2, 0.13], [0.02, 0.34, 0.15], [0.26, 0.1, 0.11]]) { g.lineWidth = 0.075; g.strokeStyle = BLUE; g.beginPath(); g.moveTo(-0.42, y); g.lineTo(x, y); g.arc(x, y - e, e, Math.PI / 2, -Math.PI * 0.8, true); g.stroke(); }
  if (room === 'carousel') { S((p) => { p.moveTo(-0.42, -0.1); p.lineTo(0, -0.44); p.lineTo(0.42, -0.1); p.closePath(); }, '#c8324f'); for (const x of [-0.28, 0, 0.28]) line(g, 0.06, INK, [x, -0.08], [x, 0.3]); S(rr(-0.42, 0.28, 0.84, 0.12, 0.04), '#f5c13d'); for (const x of [-0.28, 0.28]) S(ell(x, 0.1, 0.1, 0.07), '#fff6e0', 0.04); }
  if (room === 'wax') { S((p) => { p.ellipse(0, 0.12, 0.42, 0.26, 0, 0, TAU); }, '#ffe58a'); line(g, 0.05, '#fffdf6', [-0.2, 0.05], [0.02, 0.0]); star(g, 0.2, -0.22, 0.19, 0.05, 4, 0); g.fillStyle = '#fffdf6'; g.fill(); g.lineWidth = 0.04; g.strokeStyle = INK; g.stroke(); }
  if (room === 'hot') { S((p) => { p.moveTo(0, -0.45); p.quadraticCurveTo(0.08, -0.2, 0.26, -0.08); p.quadraticCurveTo(0.4, 0.4, 0, 0.42); p.quadraticCurveTo(-0.4, 0.4, -0.27, 0); p.quadraticCurveTo(-0.16, 0, -0.14, -0.1); p.quadraticCurveTo(-0.12, -0.3, 0, -0.45); }, '#f07a3c'); S((p) => { p.moveTo(0, 0); p.quadraticCurveTo(0.2, 0.32, 0, 0.35); p.quadraticCurveTo(-0.2, 0.32, 0, 0); }, '#ffd34d', 0.035); }
  if (room === 'courier') { g.scale(1.4, 1.4); drawParcel(g, 0.12); }
  g.restore();
}
/** The mark of each player: a disc and a diamond. */
export function drawPlayerMark(g, i, r) {
  g.beginPath(); if (i) { g.moveTo(0, -r * 1.2); g.lineTo(r * 1.2, 0); g.lineTo(0, r * 1.2); g.lineTo(-r * 1.2, 0); g.closePath(); } else g.arc(0, 0, r, 0, TAU);
  g.fillStyle = DUEL_COLORS[i]; g.fill(); g.lineWidth = r * 0.36; g.strokeStyle = INK; g.stroke();
}
