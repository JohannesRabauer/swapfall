// Felt, thread and buttons: everything is drawn in units of one board square.
// Dolls stand on (0,0) and grow upwards (negative y); hats sit with their brim on (0,0).

export const INK = '#2a2430';
export const CREAM = '#f7eed8';
export const RED = '#c8281e';
export const BLUE = '#2450b8';
export const HAT_COLORS = { tophat: '#2f5fd0', bowler: '#d63d86', fez: '#8e2f3c', witch: '#6a4bb0', propeller: '#e08a1e' };

/** Where the hat rests on each doll. */
export const HEAD = { needle: 0.76, scissors: 0.7, iron: 0.56, cushion: 0.52, spring: 0.68, magnet: 0.62, thimble: 0.6 };
export const COLORS = { needle: '#7fa9bd', scissors: '#5b9c74', iron: '#8f88bd', cushion: '#e79aa6', spring: '#e6b845', magnet: '#a8639c', thimble: '#c39a55' };

const TAU = Math.PI * 2;
function shade(hex, k) {
  const [r, g, b] = hex[0] === '#' ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) : hex.match(/\d+/g).map(Number);
  const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
/** A patch of felt: soft fill, dark edge, a line of cream stitches just inside. */
function felt(g, path, color, stitch = true) {
  g.beginPath(); path(g);
  g.fillStyle = color; g.fill();
  g.lineWidth = 0.035; g.strokeStyle = shade(color, -0.45); g.stroke();
  if (stitch) {
    g.save(); g.clip();
    g.setLineDash([0.055, 0.04]); g.lineWidth = 0.1; g.strokeStyle = shade(color, 0.42);
    g.globalAlpha *= 0.55; g.stroke();
    g.setLineDash([]); g.lineWidth = 0.065; g.globalAlpha /= 0.55; g.strokeStyle = color; g.stroke();
    g.restore();
    g.beginPath(); path(g); g.lineWidth = 0.035; g.strokeStyle = shade(color, -0.45); g.stroke();
  }
}
const rr = (x, y, w, h, r) => (g) => g.roundRect(x, y, w, h, r);
const ell = (x, y, a, b) => (g) => g.ellipse(x, y, a, b, 0, 0, TAU);

function eyes(g, y, gap, r, o) {
  for (const s of [-1, 1]) {
    const x = s * gap;
    if (o.dead) {
      g.strokeStyle = INK; g.lineWidth = 0.035; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - r * 0.7, y - r * 0.7); g.lineTo(x + r * 0.7, y + r * 0.7); g.moveTo(x + r * 0.7, y - r * 0.7); g.lineTo(x - r * 0.7, y + r * 0.7); g.stroke();
    } else if (o.doze) {
      g.strokeStyle = INK; g.lineWidth = 0.03; g.lineCap = 'round';
      g.beginPath(); g.arc(x, y, r * 0.8, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    } else {
      g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      g.lineWidth = 0.018; g.strokeStyle = INK; g.stroke();
      let dx = (o.look?.x || 0) * r * 0.45, dy = (o.look?.y || 0) * r * 0.45;
      if (o.dizzy) { dx = Math.cos((o.t || 0) * 7 + s) * r * 0.45; dy = Math.sin((o.t || 0) * 7 + s) * r * 0.45; }
      g.fillStyle = INK; g.beginPath(); g.arc(x + dx, y + dy, r * 0.52, 0, TAU); g.fill();
    }
  }
}
function mouth(g, y, o, w = 0.07) {
  g.strokeStyle = INK; g.lineWidth = 0.03; g.lineCap = 'round'; g.beginPath();
  if (o.dead || o.dizzy) { g.ellipse(0, y, w * 0.45, w * 0.55, 0, 0, TAU); g.fillStyle = INK; g.fill(); return; }
  if (o.worn) g.arc(0, y - 0.03, w, 0.15 * Math.PI, 0.85 * Math.PI);
  else if (o.aiming) { g.moveTo(-w, y + 0.015); g.lineTo(w, y - 0.015); }
  else g.arc(0, y + w, w, 1.2 * Math.PI, 1.8 * Math.PI);
  g.stroke();
}
function feet(g, gap, color) {
  g.fillStyle = color;
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * gap, -0.03, 0.085, 0.05, 0, 0, TAU); g.fill(); }
}

export function drawDoll(g, type, o = {}) {
  const c = COLORS[type];
  g.save(); g.lineJoin = 'round';
  switch (type) {
    case 'needle': {
      feet(g, 0.1, shade(c, -0.5));
      // the needle it throws, as a tail of steel and thread
      g.strokeStyle = '#e9edf0'; g.lineWidth = 0.04; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0.27, -0.08); g.lineTo(0.27, -0.62); g.stroke();
      g.strokeStyle = shade(c, -0.55); g.lineWidth = 0.014; g.beginPath(); g.moveTo(0.295, -0.08); g.lineTo(0.295, -0.6); g.stroke();
      g.strokeStyle = BLUE; g.strokeStyle = '#d9b14a'; g.lineWidth = 0.02; g.beginPath(); g.moveTo(0.27, -0.14); g.quadraticCurveTo(0.42, -0.2, 0.33, -0.34); g.stroke();
      felt(g, (p) => { p.moveTo(-0.17, -0.06); p.lineTo(-0.19, -0.6); p.quadraticCurveTo(-0.18, -0.8, 0, -0.8); p.quadraticCurveTo(0.18, -0.8, 0.19, -0.6); p.lineTo(0.17, -0.06); p.closePath(); }, c);
      if (!o.worn) eyes(g, -0.58, 0.08, 0.075, o);
      mouth(g, -0.4, o, 0.06);
      badge(g, type, 0, -0.2, 0.1, c);
      break;
    }
    case 'scissors': {
      g.lineWidth = 0.055; g.strokeStyle = shade(c, -0.35);
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.14, -0.1, 0.1, 0.085, s * 0.3, 0, TAU); g.stroke(); }
      const snip = o.aiming ? 0.12 + Math.sin((o.t || 0) * 9) * 0.05 : 0.1;
      g.strokeStyle = '#dfe5e8'; g.lineWidth = 0.05; g.lineCap = 'round';
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.2, -0.4); g.lineTo(s * (0.36 + snip * 0.3), -0.62 + snip * 0.6); g.stroke(); }
      felt(g, (p) => { p.moveTo(0, -0.74); p.quadraticCurveTo(0.26, -0.74, 0.25, -0.5); p.quadraticCurveTo(0.24, -0.3, 0.13, -0.16); p.lineTo(-0.13, -0.16); p.quadraticCurveTo(-0.24, -0.3, -0.25, -0.5); p.quadraticCurveTo(-0.26, -0.74, 0, -0.74); }, c);
      if (!o.worn) eyes(g, -0.54, 0.095, 0.08, o);
      mouth(g, -0.39, o);
      badge(g, type, 0, -0.25, 0.08, c);
      break;
    }
    case 'iron': {
      if (o.aiming) for (let i = 0; i < 3; i++) {
        const k = ((o.t || 0) * 0.9 + i / 3) % 1;
        g.fillStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; g.beginPath(); g.arc(0.3 + k * 0.08, -0.3 - k * 0.35, 0.04 + k * 0.07, 0, TAU); g.fill();
      }
      g.fillStyle = '#d8dde2'; g.strokeStyle = shade(c, -0.55); g.lineWidth = 0.03;
      g.beginPath(); g.roundRect(-0.36, -0.14, 0.72, 0.12, 0.05); g.fill(); g.stroke();
      felt(g, (p) => { p.moveTo(-0.33, -0.13); p.quadraticCurveTo(-0.32, -0.58, 0, -0.6); p.quadraticCurveTo(0.32, -0.58, 0.33, -0.13); p.closePath(); }, c);
      if (!o.worn) eyes(g, -0.42, 0.1, 0.082, o);
      mouth(g, -0.27, o, 0.08);
      badge(g, type, 0.0, -0.18, 0.045, c);
      break;
    }
    case 'cushion': {
      const puff = o.lit ? 1 + 0.05 * Math.sin((o.t || 0) * 16) : 1;
      g.scale(puff, puff);
      const pins = [[-0.24, -0.46, -0.36, -0.62, '#f1c84b'], [0.24, -0.46, 0.37, -0.6, '#4fa3a0'], [-0.33, -0.28, -0.47, -0.32, '#fff'], [0.33, -0.28, 0.47, -0.33, '#e9e3d0']];
      for (const [a, b, x, y, col] of pins) {
        g.strokeStyle = '#7b7682'; g.lineWidth = 0.018; g.beginPath(); g.moveTo(a, b); g.lineTo(x, y); g.stroke();
        g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 0.012; g.beginPath(); g.arc(x, y, 0.035, 0, TAU); g.fill(); g.stroke();
      }
      feet(g, 0.16, shade(c, -0.5));
      felt(g, ell(0, -0.29, 0.35, 0.265), c);
      g.strokeStyle = shade(c, -0.25); g.lineWidth = 0.018;
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.03, -0.55); g.quadraticCurveTo(s * 0.26, -0.3, s * 0.06, -0.03); g.stroke(); }
      if (!o.worn) eyes(g, -0.37, 0.1, 0.085, o);
      mouth(g, -0.21, o, 0.075);
      if (o.lit) { // burning fuse
        g.strokeStyle = INK; g.lineWidth = 0.025; g.beginPath(); g.moveTo(0, -0.54); g.quadraticCurveTo(0.1, -0.66, 0.02, -0.72); g.stroke();
        g.fillStyle = '#ffb52e'; star(g, 0.02, -0.74, 0.08 + 0.03 * Math.sin((o.t || 0) * 23), 0.035, 7, (o.t || 0) * 5); g.fill();
        g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(0.02, -0.74, 0.03, 0, TAU); g.fill();
      }
      break;
    }
    case 'spring': {
      g.strokeStyle = '#8b8894'; g.lineWidth = 0.05; g.lineCap = 'round';
      const sag = o.aiming ? Math.sin((o.t || 0) * 10) * 0.015 : 0;
      for (let i = 0; i < 4; i++) {
        const y = -0.05 - i * (0.085 + sag);
        g.beginPath(); g.ellipse(0, y, 0.18 - i * 0.012, 0.045, -0.12, 0, TAU); g.stroke();
        g.strokeStyle = i % 2 ? '#8b8894' : '#b9b6c0';
      }
      felt(g, ell(0, -0.52, 0.24, 0.22), c);
      if (!o.worn) eyes(g, -0.56, 0.09, 0.08, o);
      mouth(g, -0.42, o);
      break;
    }
    case 'magnet': {
      felt(g, (p) => { p.moveTo(-0.32, -0.12); p.lineTo(-0.32, -0.38); p.arc(0, -0.36, 0.32, Math.PI, 0); p.lineTo(0.32, -0.12); p.lineTo(0.13, -0.12); p.lineTo(0.13, -0.3); p.arc(0, -0.28, 0.13, 0, Math.PI, true); p.lineTo(-0.13, -0.12); p.closePath(); }, c, false);
      g.fillStyle = '#e4e7ea'; g.strokeStyle = shade(c, -0.55); g.lineWidth = 0.025;
      for (const x of [-0.33, 0.12]) { g.beginPath(); g.roundRect(x, -0.16, 0.21, 0.15, 0.02); g.fill(); g.stroke(); }
      if (o.aiming) {
        g.strokeStyle = '#fff3b0'; g.lineWidth = 0.025; g.beginPath();
        const j = Math.sin((o.t || 0) * 30) * 0.03;
        g.moveTo(-0.13, -0.05); g.lineTo(-0.05, -0.09 + j); g.lineTo(0.04, -0.03 - j); g.lineTo(0.13, -0.06); g.stroke();
      }
      if (!o.worn) eyes(g, -0.5, 0.1, 0.08, o);
      mouth(g, -0.37, o, 0.06);
      break;
    }
    case 'thimble': {
      feet(g, 0.13, shade(c, -0.55));
      felt(g, (p) => { p.moveTo(-0.28, -0.05); p.lineTo(-0.23, -0.5); p.quadraticCurveTo(-0.2, -0.64, 0, -0.64); p.quadraticCurveTo(0.2, -0.64, 0.23, -0.5); p.lineTo(0.28, -0.05); p.closePath(); }, o.armor === false ? '#a9927a' : c, o.armor === false);
      if (o.armor !== false) {
        g.fillStyle = shade(c, -0.28);
        for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(-0.19 + i * 0.076 + (r % 2) * 0.02, -0.17 - r * 0.07, 0.017, 0, TAU); g.fill(); }
        g.fillStyle = shade(c, 0.35); g.beginPath(); g.roundRect(-0.29, -0.1, 0.58, 0.06, 0.03); g.fill();
        g.globalAlpha *= 0.5; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-0.14, -0.45, 0.03, 0.1, 0.15, 0, TAU); g.fill(); g.globalAlpha *= 2;
      } else { g.strokeStyle = INK; g.lineWidth = 0.02; g.beginPath(); g.moveTo(0.1, -0.6); g.lineTo(0.03, -0.5); g.lineTo(0.12, -0.42); g.stroke(); }
      if (!o.worn) eyes(g, -0.46, 0.09, 0.078, o);
      mouth(g, -0.31, o);
      break;
    }
  }
  g.restore();
}

/** A tiny sign on the belly that repeats the doll's lines: + or x. */
function badge(g, type, x, y, r, c) {
  g.strokeStyle = shade(c, -0.55); g.lineWidth = r * 0.42; g.lineCap = 'round'; g.beginPath();
  const k = type === 'scissors' ? r * 0.72 : 0;
  if (k) { g.moveTo(x - k, y - k); g.lineTo(x + k, y + k); g.moveTo(x + k, y - k); g.lineTo(x - k, y + k); }
  else { g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); }
  g.stroke();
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
  const brim = (w, h) => felt(g, ell(0, 0, w, h), shade(c, -0.12), false);
  let eyeY = -0.2, gap = 0.075, r = 0.068;
  switch (kind) {
    case 'bowler':
      felt(g, (p) => { p.moveTo(-0.23, -0.02); p.bezierCurveTo(-0.26, -0.46, 0.26, -0.46, 0.23, -0.02); p.closePath(); }, c);
      g.fillStyle = CREAM; g.beginPath(); g.moveTo(-0.235, -0.1); g.lineTo(0.235, -0.1); g.lineTo(0.235, -0.03); g.lineTo(-0.235, -0.03); g.fill();
      brim(0.34, 0.06); eyeY = -0.2; break;
    case 'fez':
      felt(g, (p) => { p.moveTo(-0.23, 0.02); p.lineTo(-0.17, -0.36); p.quadraticCurveTo(0, -0.4, 0.17, -0.36); p.lineTo(0.23, 0.02); p.quadraticCurveTo(0, 0.07, -0.23, 0.02); }, c);
      g.strokeStyle = '#e8b93c'; g.lineWidth = 0.025; g.beginPath(); g.moveTo(0, -0.38); g.quadraticCurveTo(0.24, -0.42, 0.26 + Math.sin((o.t || 0) * 3) * 0.02, -0.18); g.stroke();
      g.fillStyle = '#e8b93c'; g.beginPath(); g.ellipse(0.26 + Math.sin((o.t || 0) * 3) * 0.02, -0.14, 0.03, 0.06, 0, 0, TAU); g.fill(); eyeY = -0.17; break;
    case 'witch':
      felt(g, (p) => { p.moveTo(-0.22, 0); p.quadraticCurveTo(-0.12, -0.34, -0.02, -0.5); p.quadraticCurveTo(0.1, -0.6, 0.2, -0.5); p.quadraticCurveTo(0.1, -0.48, 0.12, -0.36); p.lineTo(0.22, 0); p.closePath(); }, c);
      g.fillStyle = '#e8b93c'; g.fillRect(-0.205, -0.085, 0.41, 0.05);
      brim(0.4, 0.07); eyeY = -0.19; gap = 0.066; r = 0.06; break;
    case 'propeller': {
      felt(g, (p) => { p.moveTo(-0.24, 0.01); p.bezierCurveTo(-0.24, -0.36, 0.24, -0.36, 0.24, 0.01); p.closePath(); }, c);
      g.save(); g.beginPath(); g.moveTo(-0.24, 0.01); g.bezierCurveTo(-0.24, -0.36, 0.24, -0.36, 0.24, 0.01); g.clip(); g.fillStyle = '#f2e6c4'; g.fillRect(-0.24, -0.4, 0.13, 0.5); g.fillRect(0.11, -0.4, 0.13, 0.5); g.restore();
      g.strokeStyle = INK; g.lineWidth = 0.025; g.beginPath(); g.moveTo(0, -0.26); g.lineTo(0, -0.36); g.stroke();
      const w = 0.2 * Math.cos((o.t || 0) * (o.air ? 40 : 4)); g.fillStyle = '#4c9d6a';
      g.beginPath(); g.ellipse(w / 2, -0.37, Math.abs(w / 2) + 0.02, 0.03, 0, 0, TAU); g.ellipse(-w / 2, -0.37, Math.abs(w / 2) + 0.02, 0.03, 0, 0, TAU); g.fill();
      felt(g, (p) => p.ellipse(0.02, 0.0, 0.3, 0.05, 0, 0, TAU), shade(c, -0.2), false); eyeY = -0.13; break;
    }
    default:
      felt(g, (p) => { p.moveTo(-0.2, 0); p.lineTo(-0.23, -0.44); p.quadraticCurveTo(0, -0.5, 0.23, -0.44); p.lineTo(0.2, 0); p.closePath(); }, c);
      g.fillStyle = '#f2c43d'; g.beginPath(); g.moveTo(-0.206, -0.11); g.lineTo(0.206, -0.11); g.lineTo(0.2, -0.03); g.lineTo(-0.2, -0.03); g.fill();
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
  g.fillStyle = '#f0b91f'; g.fill(); g.lineWidth = 0.035; g.strokeStyle = '#7a4d06'; g.stroke();
  eyes(g, -0.07, 0.075, 0.055, { ...o });
  g.strokeStyle = '#7a4d06'; g.lineWidth = 0.03; g.beginPath(); g.moveTo(-0.15, -0.16); g.lineTo(-0.04, -0.12); g.moveTo(0.15, -0.16); g.lineTo(0.04, -0.12); g.stroke();
  for (let i = 0; i < jewels; i++) {
    const a = jewels === 1 ? 0 : (i / (jewels - 1) - 0.5) * Math.min(0.5, 0.16 * (jewels - 1));
    g.fillStyle = i % 2 ? '#5fd0b4' : '#e85c8c'; g.strokeStyle = '#fff'; g.lineWidth = 0.014;
    star(g, a, -0.36, 0.055, 0.04, 4, Math.PI / 4); g.fill(); g.stroke();
  }
  g.restore();
}

// ---------- the quilt ----------
// Every floor is a different cloth, none of them red, so danger always stands out.
export const CLOTHS = [
  ['#efe4c9', '#d9cba6', 'plain'], ['#dfe7e2', '#b4c9c4', 'dots'], ['#e8e0ee', '#c3b8d4', 'stripes'], ['#f4e3a8', '#dcc67e', 'check'],
  ['#e6ecd0', '#bccd98', 'dots'], ['#d6e4ee', '#a9c3d8', 'check'], ['#efe0cf', '#cbb199', 'stripes'], ['#dcdde3', '#b0b4c2', 'plain'], ['#f3ead2', '#c9b8dd', 'dots'],
];
export function paintCloth(g, u, cloth, x, y, dark) {
  const [a, b, kind] = cloth;
  const col = dark ? b : a;
  g.fillStyle = col; g.fillRect(x, y, u, u);
  g.save(); g.beginPath(); g.rect(x, y, u, u); g.clip();
  g.fillStyle = dark ? 'rgba(255,255,255,.2)' : 'rgba(60,50,30,.07)';
  const n = 6, s = u / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const px = x + i * s, py = y + j * s;
    if (kind === 'dots') { if ((i + j) % 2 === 0) { g.beginPath(); g.arc(px + s / 2, py + s / 2, s * 0.18, 0, TAU); g.fill(); } }
    else if (kind === 'stripes') { if (j === 0 && i % 2 === 0) g.fillRect(px, y, s * 0.6, u); }
    else if (kind === 'check') { if (i % 3 === 0 && j === 0) g.fillRect(px, y, s, u); if (j % 3 === 0 && i === 0) g.fillRect(x, py, u, s); }
    else if ((i * 7 + j * 3) % 4 === 0) g.fillRect(px, py + s * 0.4, s, s * 0.14);
  }
  // soft bulge of a stuffed patch
  const grad = g.createRadialGradient(x + u * 0.42, y + u * 0.36, u * 0.1, x + u / 2, y + u / 2, u * 0.75);
  grad.addColorStop(0, 'rgba(255,255,255,.22)'); grad.addColorStop(0.6, 'rgba(255,255,255,0)'); grad.addColorStop(1, 'rgba(50,35,20,.2)');
  g.fillStyle = grad; g.fillRect(x, y, u, u);
  g.setLineDash([u * 0.09, u * 0.06]); g.lineWidth = u * 0.022; g.strokeStyle = 'rgba(255,253,244,.85)';
  g.strokeRect(x + u * 0.055, y + u * 0.055, u * 0.89, u * 0.89);
  g.restore();
}
export function drawButton(g, r, color, hot) { // a sewing button marks a square you can walk to
  g.beginPath(); g.ellipse(0, r * 0.18, r, r * 0.92, 0, 0, TAU); g.fillStyle = 'rgba(30,20,40,.28)'; g.fill();
  g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = color; g.fill();
  g.lineWidth = r * 0.16; g.strokeStyle = CREAM; g.stroke();
  g.beginPath(); g.arc(0, 0, r * 0.66, 0, TAU); g.lineWidth = r * 0.1; g.strokeStyle = 'rgba(255,255,255,.45)'; g.stroke();
  g.fillStyle = hot ? '#fff' : 'rgba(10,15,45,.75)';
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.arc(x * r * 0.24, y * r * 0.24, r * 0.11, 0, TAU); g.fill(); }
}
export function drawSpool(g, r) {
  for (const [f, y, h, rad] of [['#a77743', -0.46, 0.92, 0.1], ['#7d2f36', -0.3, 0.6, 0.06]]) { g.fillStyle = f; g.beginPath(); g.roundRect(-r * 0.8, y * r * 2, r * 1.6, h * r * 2, rad * r * 2); g.fill(); }
  g.fillStyle = '#2f8076'; g.beginPath(); g.roundRect(-r * 0.62, -r * 0.62, r * 1.24, r * 1.24, r * 0.1); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = r * 0.06;
  for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(-r * 0.62, i * r * 0.14); g.lineTo(r * 0.62, i * r * 0.14 + r * 0.05); g.stroke(); }
  for (const y of [-0.82, 0.62]) { g.fillStyle = '#c99455'; g.beginPath(); g.roundRect(-r * 0.86, y * r, r * 1.72, r * 0.24, r * 0.1); g.fill(); }
}
export function drawHole(g, r) {
  g.save(); g.beginPath();
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, q = r * (i % 2 ? 0.86 : 1.02); g.lineTo(Math.cos(a) * q, Math.sin(a) * q * 0.9); }
  g.closePath(); g.fillStyle = '#17231f'; g.fill(); g.lineWidth = r * 0.1; g.strokeStyle = 'rgba(90,65,35,.8)'; g.stroke();
  g.lineWidth = r * 0.05; g.strokeStyle = CREAM;
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.3; g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r * 0.9); g.lineTo(Math.cos(a) * r * 1.2, Math.sin(a + 0.12) * r * 1.08); g.stroke(); }
  g.restore();
}
