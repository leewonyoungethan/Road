export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const cross = (ax, ay, bx, by) => ax * by - ay * bx;
// Proper intersection of segments ab and cd; returns the point or null.
export function segHit(a, b, c, d) {
  const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
  const den = cross(rx, ry, sx, sy);
  if (Math.abs(den) < 1e-9) return null;
  const t = cross(c.x - a.x, c.y - a.y, sx, sy) / den, u = cross(c.x - a.x, c.y - a.y, rx, ry) / den;
  const e = 1e-6;
  if (t <= e || t >= 1 - e || u <= e || u >= 1 - e) return null;
  return { x: a.x + rx * t, y: a.y + ry * t };
}
export function segments(pts, closed) {
  const s = [];
  for (let i = 0; i + 1 < pts.length; i++) s.push([pts[i], pts[i + 1]]);
  if (closed && pts.length > 2) s.push([pts[pts.length - 1], pts[0]]);
  return s;
}
export function selfCrossings(segs) {
  const out = [];
  for (let i = 0; i < segs.length; i++) for (let j = i + 2; j < segs.length; j++) {
    const h = segHit(segs[i][0], segs[i][1], segs[j][0], segs[j][1]);
    if (h) out.push(h);
  }
  return out;
}
export function crossingsBetween(A, B) {
  const out = [];
  for (const s of A) for (const t of B) { const h = segHit(s[0], s[1], t[0], t[1]); if (h) out.push(h); }
  return out;
}
// Non-zero winding: the heart of a pentagram counts as inside.
export function inside(p, pts) {
  let w = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const c = cross(b.x - a.x, b.y - a.y, p.x - a.x, p.y - a.y);
    if (a.y <= p.y) { if (b.y > p.y && c > 0) w++; } else if (b.y <= p.y && c < 0) w--;
  }
  return w !== 0;
}
export function segCircle(a, b, c) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / l2));
  return Math.hypot(a.x + dx * t - c.x, a.y + dy * t - c.y) < c.r;
}
