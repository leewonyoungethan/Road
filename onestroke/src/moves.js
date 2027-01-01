// Brush techniques: the shape of a stroke decides what it does.
import { TAU, resample, angDiff, clamp } from './util.js';

// g: seal glyph, p: example path for the codex (flat x,y in a 100x60 box)
export const MOVES = [
  { id: 'line', g: '貫', p: [6, 46, 94, 14], n: ['일자', 'Straight'], h: ['길고 곧게 긋는다', 'One long, straight line'], d: ['피해 +50%. 보호막을 꿰뚫고, 획 끝에서 검기가 날아갑니다.', '+50% damage. Pierces shields and sends a blade wave flying past the end.'] },
  { id: 'zig', g: '雷', p: [6, 44, 30, 14, 50, 46, 72, 14, 94, 46], n: ['번개꼴', 'Zigzag'], h: ['세 번 이상 날카롭게 꺾는다', 'Three or more sharp turns'], d: ['꺾인 자리마다 벼락이 떨어집니다.', 'Lightning strikes at every corner.'] },
  { id: 'spiral', g: '渦', spiral: 1, n: ['소용돌이', 'Spiral'], h: ['한 바퀴 반 넘게 돌려 감는다', 'Wind around one and a half times'], d: ['적을 가운데로 빨아들인 뒤 터집니다.', 'Drags enemies to the centre, then bursts.'] },
  { id: 'tri', g: '陣', p: [50, 8, 84, 52, 16, 52, 51, 7], n: ['세모', 'Triangle'], h: ['모난 고리를 닫는다 (세모, 네모)', 'Close a loop with corners (triangle, square)'], d: ['5초간 결계가 남습니다. 탄환을 지우고, 안의 적을 느리게 하며 계속 피해를 줍니다. 안에 서면 먹이 차오릅니다.', 'Leaves a ward for 5s. It erases bullets, slows and hurts enemies inside, and refills your ink while you stand in it.'] },
  { id: 'eight', g: '雙', eight: 1, n: ['팔자', 'Figure Eight'], h: ['고리 두 개를 반대로 이어 그린다', 'Two loops in opposite directions'], d: ['두 고리의 봉인 피해 +70%, 먹 35를 돌려받습니다.', 'Both seals deal +70% damage and 35 ink returns.'] },
  { id: 'star', g: '星', p: [50, 4, 72, 56, 14, 22, 86, 22, 28, 56, 50, 4], secret: 1, n: ['별', 'Star'], h: ['다섯 모서리를 한 획으로', 'Five points in a single stroke'], d: ['화폭 위 모든 적에게 별이 떨어집니다.', 'A star falls on every enemy in the panel.'] },
];
export const MV = Object.fromEntries(MOVES.map(m => [m.id, m]));
export function movePath(m) { // dense example points, 100x60
  const q = []; if (m.spiral) for (let i = 0; i <= 50; i++) { const a = (i / 50) * TAU * 1.9, r = 4 + 24 * (i / 50); q.push([50 + Math.cos(a) * r * 1.25, 30 + Math.sin(a) * r]); }
  else if (m.eight) for (let i = 0; i <= 48; i++) { const a = (i / 48) * TAU + 1.57; q.push([50 + Math.cos(a) * 36, 30 + Math.sin(a * 2) * 20]); } else for (let i = 0; i < m.p.length; i += 2) q.push([m.p[i], m.p[i + 1]]); return q;
}
export function moveSvg(m, hidden) { const q = movePath(m); return `<svg class="mvs" viewBox="0 0 100 60"><polyline points="${hidden ? '' : q.map(p => p.map(v => v.toFixed(1)).join()).join(' ')}"/>${hidden ? '<text x="50" y="42">？</text>' : `<circle cx="${q[0][0].toFixed(1)}" cy="${q[0][1].toFixed(1)}" r="4.5"/>`}</svg>`; }

export function recognize(raw, loops) { // -> { id, corners } ; id null for a free stroke
  const none = { id: null, corners: [] }; if (raw.length < 3) return none; const p = resample(raw, 8), n = p.length; if (n < 12) return none;
  const len = (n - 1) * 8, w = clamp(Math.round((len * 0.035) / 8), 3, 5), head = (a, b) => Math.atan2(p[b].y - p[a].y, p[b].x - p[a].x);
  if (len > 320 && Math.hypot(p[n - 1].x - p[0].x, p[n - 1].y - p[0].y) / len > 0.965) return { id: 'line', corners: [] };
  let turn = 0, abs = 0, prev = head(0, w); for (let i = 1; i + w < n; i++) { const h = head(i, i + w), d = angDiff(prev, h); turn += d; abs += Math.abs(d); prev = h; }
  const bend = []; for (let i = w; i + w < n; i++) bend.push([i, angDiff(head(i - w, i), head(i, i + w))]); bend.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const cs = []; for (const [i, a] of bend) { if (Math.abs(a) < 1) break; if (cs.every(c => Math.abs(c.i - i) > w * 2)) cs.push({ i, a, x: p[i].x, y: p[i].y }); } cs.sort((a, b) => a.i - b.i);
  const T = Math.abs(turn) / TAU, same = cs.length && cs.every(c => Math.sign(c.a) === Math.sign(cs[0].a)), sharp = cs.filter(c => Math.abs(c.a) > 1.75).length;
  if (same && sharp >= 4 && T > 1.3 && cs.length <= 6) return { id: 'star', corners: cs };
  if (loops.length >= 2 && T < 0.75 && abs / TAU > 1.3) return { id: 'eight', corners: cs };
  if (loops.length && same && cs.length >= 2 && cs.length <= 5 && T < 1.35) return { id: 'tri', corners: cs };
  if (T >= 1.45 && abs / TAU < T + 0.6) return { id: 'spiral', corners: [] };
  if (!loops.length && cs.length >= 3 && cs.filter((c, i) => i && Math.sign(c.a) !== Math.sign(cs[i - 1].a)).length >= cs.length - 2) return { id: 'zig', corners: cs };
  return none;
}
