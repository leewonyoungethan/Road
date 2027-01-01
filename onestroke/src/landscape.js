// Composes one unique painting per panel: a shader wash (mountains, mist, water) plus brushed foreground.
import { Painter } from './brush.js';
import { RNG, TAU, hex } from './util.js';
import { ARENA_W as AW, ARENA_H as AH } from './const.js';

const ink = (a = 1) => `rgba(24,22,26,${a})`;
const LOOK = [
  { c1: hex(0x6f8d7a), c2: hex(0xd98f95), c3: hex(0xf6e3c0), moon: 0 },
  { c1: hex(0x3f8a86), c2: hex(0x6f9b62), c3: hex(0xffffff), moon: 0 },
  { c1: hex(0xa8572f), c2: hex(0xd9a050), c3: hex(0xd8482c), moon: 1 },
  { c1: hex(0x6a7f9c), c2: hex(0x9aa7b8), c3: hex(0x2a2620), moon: 1 },
];

// --- motifs ----------------------------------------------------------------
function branch(p, x, y, a, len, w, depth, tips, o) {
  const pts = [x, y], n = 5; let cx = x, cy = y, ca = a;
  for (let i = 0; i < n; i++) { ca += p.r.range(-1, 1) * o.bend; cx += Math.cos(ca) * (len / n); cy += Math.sin(ca) * (len / n); pts.push(cx, cy); if (depth < 2) tips.push([cx, cy, depth]); }
  p.s(pts, w, { c: o.col || ink(0.92), dry: 0.42, i: 0.02, o: 0.85 });
  if (w > 14) p.s(pts.map((v, i) => v + (i % 2 ? -w * 0.2 : w * 0.15)), w * 0.5, { c: ink(0.5), dry: 0.7, i: 0.02, o: 0.8 });
  if (depth <= 0) return;
  const kids = o.kids || 3;
  for (let i = 0; i < kids; i++) { const k = p.r.int(1, n) * 2; branch(p, pts[k], pts[k + 1], ca + p.r.sign() * p.r.range(0.45, 1.15), len * p.r.range(0.45, 0.7), w * 0.52, depth - 1, tips, o); }
}
function plumTree(p, x, y, dir, s) {
  const tips = []; branch(p, x, y, dir > 0 ? -0.75 : -2.4, 560 * s, 62 * s, 3, tips, { bend: 0.5, kids: 3 });
  for (const [tx, ty, d] of tips) { const n = d === 0 ? p.r.int(1, 2) : p.r.int(0, 2); for (let i = 0; i < n; i++) { const X = tx + p.r.range(-20, 20), Y = ty + p.r.range(-20, 20), r = p.r.range(8, 15) * s * 1.15; blossom(p, X, Y, r, p.r.pick(['#d4485a', '#e0808c', '#eaa3a8', '#c93a48'])); } }
}
function blossom(p, x, y, r, col) {
  const a0 = p.r.range(0, TAU), c = p.c, full = p.r.next() > 0.25;
  c.fillStyle = col;
  for (let i = 0; i < (full ? 5 : 3); i++) { const a = a0 + (i / 5) * TAU; c.globalAlpha = p.r.range(0.55, 0.9); c.beginPath(); c.ellipse(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, r * 0.68, r * 0.58, a, 0, TAU); c.fill(); }
  c.globalAlpha = 0.9; c.strokeStyle = ink(0.8); c.lineWidth = 1.1; if (full) for (let i = 0; i < 7; i++) { const a = a0 + (i / 7) * TAU; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6); c.stroke(); } c.globalAlpha = 1;
}
function pine(p, x, y, s, lean = 0.25) {
  const pts = [x, y], n = 7; let cx = x, cy = y; const tips = [];
  for (let i = 1; i <= n; i++) { cx += Math.sin(i * 1.5 + lean * 9) * 34 * s + lean * 40 * s; cy -= 82 * s; pts.push(cx, cy); if (i > 2) tips.push([cx, cy, i]); }
  p.s(pts, 46 * s, { c: ink(0.9), dry: 0.45, i: 0.01, o: 0.7 }); p.s(pts.map((v, i) => (i % 2 ? v : v + 8 * s)), 20 * s, { c: 'rgba(140,70,40,.55)', dry: 0.7, i: 0, o: 0.8 });
  for (const [tx, ty, i] of tips) for (const d of [-1, 1]) { if (p.r.next() < 0.2) continue; const L = (210 - i * 18) * s * p.r.range(0.7, 1.1), ex = tx + d * L, ey = ty + p.r.range(-24, 20) * s; p.s([tx, ty, tx + d * L * 0.5, ty + 12 * s, ex, ey], 11 * s, { c: ink(0.85), dry: 0.3 }); for (let k = 0.35; k <= 1; k += 0.22) needles(p, tx + d * L * k, ty + (ey - ty) * k - 6 * s, 52 * s); }
  needles(p, cx, cy - 8 * s, 64 * s);
}
function needles(p, x, y, r) {
  const c = p.c; c.save(); c.translate(x, y); c.scale(1, 0.5);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(40,62,52,.42)'); g.addColorStop(1, 'rgba(40,62,52,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
  c.strokeStyle = ink(0.8); for (let i = 0; i < 34; i++) { const a = -Math.PI * p.r.range(-0.08, 1.08), l = r * p.r.range(0.65, 1); c.lineWidth = p.r.range(0.9, 2.2); c.beginPath(); c.moveTo(Math.cos(a) * l * 0.12, Math.sin(a) * l * 0.12); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); c.stroke(); } c.restore();
}
function bamboo(p, x, y, h, w, a) {
  let cx = x, cy = y, ca = a; const seg = h / 7;
  for (let i = 0; i < 7; i++) { ca += p.r.range(-0.02, 0.03); const nx = cx + Math.sin(ca) * seg, ny = cy - Math.cos(ca) * seg; p.s([cx, cy, (cx + nx) / 2, (cy + ny) / 2, nx, ny], w, { c: p.col || ink(0.72), dry: 0.3, i: 0.03, o: 0.03 }); p.s([nx - w * 0.7, ny, nx, ny + 3, nx + w * 0.7, ny - 1], 4, { c: ink(0.95) });
    if (i > 1) for (let k = 0; k < p.r.int(1, 3); k++) { const d = p.r.sign(), bx = nx + d * p.r.range(30, 110), by = ny - p.r.range(-10, 50); p.s([nx, ny, bx, by], 3, { c: ink(0.85) }); for (let m = 0; m < 5; m++) { const la = (d > 0 ? 0.55 : 2.6) + p.r.range(-0.7, 0.7), l = p.r.range(50, 105); p.s([bx, by, bx + Math.cos(la) * l * 0.5, by + Math.sin(la) * l * 0.42, bx + Math.cos(la) * l, by + Math.sin(la) * l * 0.8 + 8], p.r.range(9, 15), { c: p.r.next() < 0.65 ? ink(p.r.range(0.6, 0.95)) : 'rgba(40,92,70,.8)', i: 0.35, o: 0.8 }); } }
    cx = nx; cy = ny - 4; }
}
function lotus(p, x, y, r) {
  const c = p.c, t = p.r.range(-0.2, 0.2); c.save(); c.translate(x, y); c.rotate(t); c.scale(1, 0.42);
  const g = c.createRadialGradient(0, 0, r * 0.1, 0, 0, r); g.addColorStop(0, 'rgba(36,84,72,.35)'); g.addColorStop(0.85, 'rgba(26,62,58,.72)'); g.addColorStop(1, 'rgba(20,40,44,.5)'); c.fillStyle = g; c.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU, k = r * (0.93 + 0.07 * Math.sin(a * 7 + x)); c.lineTo(Math.cos(a) * k, Math.sin(a) * k); } c.fill();
  c.strokeStyle = ink(0.55); for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9); c.stroke(); } c.restore();
  if (p.r.next() < 0.5) { const fx = x + p.r.range(-r, r) * 0.5, fy = y - r * p.r.range(0.7, 1.3); p.s([x, y, (x + fx) / 2 + 10, (y + fy) / 2, fx, fy], 5, { c: ink(0.7), i: 0, o: 0 }); for (const a of [-1.1, 1.1, -0.65, 0.65, 0]) { const l = r * 0.52; p.s([fx, fy + 6, fx + Math.sin(a) * l * 0.7, fy - Math.cos(a) * l * 0.5, fx + Math.sin(a) * l * 0.85, fy - Math.cos(a) * l], l * 0.46, { c: p.r.pick(['rgba(214,96,120,.75)', 'rgba(232,140,156,.8)']), i: 0.5, o: 0.7 }); } }
}
function maple(p, x, y, dir, s) {
  const tips = []; branch(p, x, y, dir > 0 ? -1.05 : -2.1, 620 * s, 58 * s, 3, tips, { bend: 0.35, kids: 3 }); const c = p.c;
  for (const [tx, ty, d] of tips) for (let i = 0; i < (d === 0 ? 7 : 4); i++) { const X = tx + p.r.range(-46, 46), Y = ty + p.r.range(-36, 36); c.fillStyle = p.r.pick(['#b8331c', '#cf5a22', '#de8a2c', '#8f2417', '#d9482a']); c.globalAlpha = p.r.range(0.5, 0.92); const r = p.r.range(6, 15) * s * 1.2, a = p.r.range(0, TAU); c.beginPath(); for (let k = 0; k < 10; k++) { const q = a + (k / 10) * TAU, l = k % 2 ? r * 0.45 : r; c.lineTo(X + Math.cos(q) * l, Y + Math.sin(q) * l); } c.fill(); c.globalAlpha = 1; }
}
function pavilion(p, x, y, s, hut) {
  const c = p.c; c.save(); c.translate(x, y); c.scale(s, s);
  for (const px of [-80, -28, 28, 80]) p.s([px, 0, px, -70], 7, { c: 'rgba(120,40,30,.9)', i: 0, o: 0 }); p.s([-104, 0, 104, 2], 9, { c: ink(), i: 0, o: 0 }); p.s([-96, -22, 96, -21], 4, { c: ink(0.8), i: 0, o: 0 });
  const roof = (w, y0, h) => { p.f([-w, y0 - 8, -w * 0.72, y0 - 10, -w * 0.4, y0 - h, w * 0.4, y0 - h, w * 0.72, y0 - 10, w, y0 - 8, w * 0.8, y0 + 8, 0, y0 + 12, -w * 0.8, y0 + 8], 'rgba(40,48,54,.94)'); for (let i = -6; i <= 6; i++) p.s([i * w * 0.06, y0 - h + 4, i * w * 0.125, y0 + 8], 2, { c: 'rgba(210,205,190,.5)' }); p.s([-w * 0.42, y0 - h, w * 0.42, y0 - h], 9, { c: ink(), i: 0, o: 0 }); };
  roof(146, -74, 44); if (!hut) { for (const px of [-40, 0, 40]) p.s([px, -118, px, -140], 6, { c: 'rgba(120,40,30,.9)', i: 0, o: 0 }); roof(100, -142, 42); } c.restore();
}
function pagoda(p, x, y, s, n = 5) { const c = p.c; c.save(); c.translate(x, y); c.scale(s, s); for (let i = 0; i < n; i++) { const w = 70 - i * 10, y0 = -i * 58; p.f([-w * 0.6, y0, -w * 0.55, y0 - 40, w * 0.55, y0 - 40, w * 0.6, y0], ink(0.35), { l: 3, lc: ink(0.9) }); p.f([-w * 1.25, y0 - 42, -w * 0.5, y0 - 58, w * 0.5, y0 - 58, w * 1.25, y0 - 42, 0, y0 - 36], ink(0.9)); } p.s([0, -n * 58, 0, -n * 58 - 50], 5, { c: ink() }); c.restore(); }
function rock(p, x0, y, s0) {
  const s = s0 * p.r.range(0.75, 1.15), fl = p.r.sign(), x = 0, c = p.c; c.save(); c.translate(x0, 0); c.scale(fl * p.r.range(0.85, 1.25), 1);
  p.f([x - 120 * s, y, x - 100 * s, y - 70 * s, x - 40 * s, y - 120 * s, x + 30 * s, y - 96 * s, x + 96 * s, y - 50 * s, x + 120 * s, y], 'rgba(60,60,66,.32)');
  for (const q of [[-120, 0, -100, -70, -40, -122, 30, -98], [20, -100, 90, -56, 122, 0], [-30, -118, -10, -60, -34, -6], [40, -84, 50, -44, 36, -4]]) p.s(q.map((v, i) => (i % 2 ? y : x) + v * s), 20 * s, { c: ink(0.88), dry: 0.55, i: 0.1 });
  for (let i = 0; i < 9; i++) p.s([x - 90 * s + i * 22 * s, y - 60 * s + Math.abs(i - 4) * 10 * s, x - 84 * s + i * 22 * s, y - 8 * s], 11 * s, { c: ink(0.45), dry: 0.7 });
  c.restore();
}
function boat(p, x, y, s) { const c = p.c; c.save(); c.translate(x, y); c.scale(s, s); p.f([-70, -12, -50, 10, 40, 12, 78, -18, 44, -4, -40, -2], ink(0.9)); p.s([26, 4, 20, -50], 4, { c: ink() }); p.f([-16, -6, -12, -34, 6, -34, 12, -6], ink(0.75)); p.e(-3, -40, 20, 6, ink(0.95)); p.s([6, -24, 60, -78], 2.4, { c: ink(0.8), i: 0, o: 0 }); c.restore(); }
function birds(p, x, y, n, s) { for (let i = 0; i < n; i++) { const X = x + i * 42 * s * (i % 2 ? 1 : -1) * 0.6 + p.r.range(-8, 8), Y = y + Math.abs(i) * 15 * s; p.s([X - 20 * s, Y - 7 * s, X - 7 * s, Y - 11 * s, X, Y, X + 8 * s, Y - 11 * s, X + 22 * s, Y - 5 * s], 5 * s, { c: ink(0.85), i: 0.4, o: 0.4 }); } }
function reeds(p, x, y, n, s, col) { for (let i = 0; i < n; i++) { const X = x + p.r.range(-130, 130) * s, h = p.r.range(90, 210) * s, l = p.r.range(-50, 70) * s; p.s([X, y, X + l * 0.3, y - h * 0.6, X + l, y - h], 5 * s, { c: ink(p.r.range(0.4, 0.85)), i: 0, o: 0.8 }); if (col && i % 2) p.s([X + l, y - h, X + l * 1.3, y - h - 34 * s], 13 * s, { c: col, dry: 0.5, i: 0.3 }); } }
function grass(p, n, y0) { for (let i = 0; i < n; i++) { const x = p.r.range(40, AW - 40), y = p.r.range(y0, AH - 30); for (let k = 0; k < 4; k++) p.s([x + k * 5, y, x + k * 7 - 8 + p.r.range(-8, 8), y - p.r.range(14, 40)], 3.4, { c: ink(0.45), i: 0, o: 0.9 }); } }
function crane(p, x, y, s) { const c = p.c; c.save(); c.translate(x, y); c.scale(s, s); p.s([-10, 0, -60, -44, -120, -50], 30, { c: ink(0.75), dry: 0.5, i: 0.1 }); p.s([6, -2, 40, -58, 96, -74], 26, { c: ink(0.75), dry: 0.5, i: 0.1 }); p.s([-54, 14, 0, 2, 44, -2, 84, -12], 15, { c: ink(0.45), i: 0.3 }); p.s([-50, 14, -110, 30], 4, { c: ink() }); p.e(86, -13, 6, 5, '#c8321f'); p.s([90, -12, 116, -10], 4, { c: ink(), i: 0 }); c.restore(); }

export function makeLandscape(renderer, chapter, seed) {
  const r = new RNG(seed), L = LOOK[chapter], waterY = r.range(0.60, 0.74), moon = L.moon && r.chance(0.8);
  const spec = { seed: [r.next(), r.next(), r.next() * 7, r.next()], a: [r.int(5, 7), r.range(0.30, 0.44), [0.35, 0.7, 0.55, 1][chapter] * r.range(0.8, 1.1), waterY], c1: L.c1, c2: L.c2, c3: L.c3, moon: [r.range(0.2, 0.8), r.range(0.1, 0.18), moon ? r.range(0.06, 0.1) : 0, chapter === 2 ? 0.85 : 0.95] };
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH; const p = new Painter(cv.getContext('2d'), seed ^ 0x5bd1, 0, 1.3);
  const side = r.sign(), ex = side > 0 ? -20 : AW + 20, ox = side > 0 ? AW - 260 : 260, wy = waterY * AH;
  const k = r.int(0, 2);
  if (chapter === 0) { (k ? pavilion(p, ox + side * r.range(-260, 0), wy + 26, r.range(0.9, 1.25), k === 2) : pine(p, ox, wy + 90, 0.78, -side * 0.2)); birds(p, AW * r.range(0.35, 0.65), 170, 5, 1); rock(p, ox - side * 40, AH - 50, 1.5); plumTree(p, ex, r.range(AH * 0.72, AH), side, r.range(1.1, 1.35)); if (k === 1) boat(p, AW * 0.5, wy + 190, 1); grass(p, 12, wy + 260); }
  if (chapter === 1) { for (let i = 0; i < 13; i++) lotus(p, r.range(120, AW - 120), r.range(wy + 130, AH - 60), r.range(60, 150)); for (let i = 0; i < 6; i++) bamboo(p, (side > 0 ? 30 : AW - 30) + side * i * r.range(34, 58), AH + 40, AH * r.range(0.85, 1.15), r.range(16, 30), side * r.range(0.02, 0.12)); if (k) pavilion(p, ox, wy + 20, 1, true); else boat(p, ox - side * 200, wy + 130, 1.3); crane(p, AW * 0.5 + side * r.range(0, 300), 230, 1.1); reeds(p, ox, AH + 10, 14, 1.3); }
  if (chapter === 2) { if (k === 0) pagoda(p, ox, wy + 20, 0.95); else if (k === 1) pavilion(p, ox, wy + 24, 1.1); else pine(p, ox, wy + 110, 0.85, -side * 0.25); birds(p, AW * 0.5, 210, 9, 1.1); rock(p, ox, AH - 40, 1.7); maple(p, ex, AH * r.range(0.8, 1), side, 1.25); reeds(p, ox - side * 330, AH + 10, 22, 1.25, 'rgba(196,140,60,.8)'); grass(p, 10, wy + 240); }
  if (chapter === 3) { if (k < 2) pagoda(p, ox, wy + 20, 1.1, 5); else pavilion(p, ox, wy + 24, 1.1); const t = []; branch(p, ex, AH * 0.95, side > 0 ? -0.9 : -2.24, 640, 60, 3, t, { bend: 0.5, kids: 3 }); pine(p, ox + side * 130, AH - 30, 1.0, -side * 0.2); rock(p, AW * 0.5, AH - 30, 1.3); birds(p, AW * 0.5, 190, 4, 1); for (const [x, y] of t) if (r.chance(0.25)) blossom(p, x, y, 11, '#c8321f'); }
  // signature seal
  const c = p.c, sx = side > 0 ? AW - 110 : 70, sy = 80; c.fillStyle = '#b92b1c'; c.globalAlpha = 0.9; c.fillRect(sx, sy, 46, 46); c.globalAlpha = 1; c.globalCompositeOperation = 'destination-out'; c.font = '38px OSHanja'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('畫', sx + 23, sy + 25); c.globalCompositeOperation = 'source-over';
  renderer.landscape(spec, cv); return spec;
}
