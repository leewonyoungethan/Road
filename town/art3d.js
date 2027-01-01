// 3D 그림: 블록 캐릭터와 마을 세트를 three.js로 그려 각 칸의 canvas에 복사한다. 렌더러는 하나만 쓴다.
import * as T from './vendor/three.module.min.js';
const { CAST, SCENES } = Town, TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
R.setPixelRatio(1); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.22;
await Promise.race([Promise.all([document.fonts.load('40px "Black Han Sans"', '마을회의이제없음헬스'), document.fonts.load('40px Jua', '마을')]), new Promise(r => setTimeout(r, 1800))]).catch(() => {});
const rnd = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

// ---------- 기본 부품 ----------
const mats = new Map(), geos = new Map();
const memo = (m, k, f) => { let v = m.get(k); if (!v) m.set(k, v = f()); return v; };
const mat = (c, o = {}) => memo(mats, c + JSON.stringify(o), () => new T.MeshStandardMaterial({ color: c, roughness: .62, metalness: 0, ...o }));
const glow = (c, i = 1) => mat(c, { emissive: c, emissiveIntensity: i });
function rbox(w, h, d, r = .12) {
  return memo(geos, `b${w},${h},${d},${r}`, () => {
    r = Math.min(r, w / 2, h / 2, d / 2); const n = 7, g = new T.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, nm = g.attributes.normal, uv = g.attributes.uv, hs = .5 / n, per = (n + 1) ** 2, v = new T.Vector3(), q = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); q.set(Math.sign(v.x) * Math.max(0, Math.abs(v.x) - hs), Math.sign(v.y) * Math.max(0, Math.abs(v.y) - hs), Math.sign(v.z) * Math.max(0, Math.abs(v.z) - hs)).normalize();
      const x = (w / 2 - r) * Math.sign(v.x) + q.x * r, y = (h / 2 - r) * Math.sign(v.y) + q.y * r, z = (d / 2 - r) * Math.sign(v.z) + q.z * r, f = Math.floor(i / per);
      p.setXYZ(i, x, y, z); nm.setXYZ(i, q.x, q.y, q.z);
      uv.setXY(i, f < 2 ? (f ? .5 + z / d : .5 - z / d) : f === 5 ? .5 - x / w : .5 + x / w, f === 2 || f === 3 ? .5 - z / d : .5 + y / h);
    }
    return g;
  });
}
const mesh = (g, m, x = 0, y = 0, z = 0, sh = 1) => { const o = new T.Mesh(g, typeof m === 'string' ? mat(m) : m); o.position.set(x, y, z); o.castShadow = sh > 0; o.receiveShadow = true; return o; };
const B = (w, h, d, m, x, y, z, r = .06) => mesh(rbox(w, h, d, r), m, x, y, z);
const S = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = mesh(memo(geos, 's' + r, () => new T.SphereGeometry(r, 20, 14)), m, x, y, z); o.scale.set(sx, sy, sz); return o; };
const C = (a, b, h, m, x, y, z, n = 20) => mesh(memo(geos, `c${a},${b},${h},${n}`, () => new T.CylinderGeometry(a, b, h, n)), m, x, y, z);
const Blob = (r, m, x, y, z) => mesh(memo(geos, 'i' + r, () => new T.IcosahedronGeometry(r, 1)), m, x, y, z);
const G = (...a) => { const g = new T.Group(); a.flat(9).forEach(x => x && g.add(x)); return g; };
const put = (o, x, y, z, s = 1, ry = 0) => { o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = ry; return o; };
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
const text = (x, s, px, X, Y, col, st, sw = 10) => { x.font = `${px}px "Black Han Sans",Jua,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; if (st) { x.strokeStyle = st; x.lineWidth = sw; x.strokeText(s, X, Y); } x.fillStyle = col; x.fillText(s, X, Y); };

// ---------- 얼굴 (머리 원통 앞면에 붙는 그림) ----------
const faces = new Map();
function faceTex(m, who) {
  return memo(faces, m + who, () => tex(320, 256, x => {
    const mon = who === 'monster', K = '#1a1420', ex = mon ? 50 : 42, ey = 104, my = 172, both = f => { f(-1); f(1); };
    x.lineCap = x.lineJoin = 'round'; x.strokeStyle = K; x.fillStyle = K; x.lineWidth = 9;
    const el = (X, Y, a, b, c = K) => { x.fillStyle = c; x.beginPath(); x.ellipse(X, Y, a, b, 0, 0, TAU); x.fill(); };
    const ln = (...p) => { x.strokeStyle = K; x.beginPath(); x.moveTo(p[0], p[1]); p.length === 6 ? x.quadraticCurveTo(p[2], p[3], p[4], p[5]) : x.lineTo(p[2], p[3]); x.stroke(); };
    const eye = (s = 1) => both(k => { if (mon) { el(160 + k * ex, ey, 30, 30 * s, '#fff'); el(160 + k * ex - k * 4, ey + 3, 13, 15 * s); el(160 + k * ex - k * 4 + 5, ey - 3, 5, 5, '#fff'); } else { el(160 + k * ex, ey, 14, 23 * s); el(160 + k * ex + 5, ey - 9 * s, 5, 6 * s, '#fff'); } });
    const wide = () => both(k => { el(160 + k * ex, ey, 31, 33, K); el(160 + k * ex, ey, 25, 27, '#fff'); el(160 + k * ex, ey, 9, 10); });
    const brow = (a, b) => { x.lineWidth = 11; both(k => ln(160 + k * (ex - 24), ey - 40 + a, 160 + k * (ex + 22), ey - 40 + b)); x.lineWidth = 9; };
    const blush = () => { x.globalAlpha = .5; both(k => el(160 + k * (ex + 34), ey + 42, 20, 11, '#ff6f86')); x.globalAlpha = 1; };
    const open = (w, h, y = my) => { x.fillStyle = '#7d1730'; x.beginPath(); x.moveTo(160 - w, y - 8); x.quadraticCurveTo(160, y - 2, 160 + w, y - 8); x.quadraticCurveTo(160 + w * .8, y + h, 160, y + h); x.quadraticCurveTo(160 - w * .8, y + h, 160 - w, y - 8); x.fill(); x.lineWidth = 7; x.stroke(); x.fillStyle = '#ff7c8d'; x.beginPath(); x.ellipse(160, y + h * .72, w * .5, h * .25, 0, 0, TAU); x.fill(); x.lineWidth = 9; };
    const drop = (X, Y) => { x.fillStyle = '#6fd2ff'; x.beginPath(); x.moveTo(X, Y - 18); x.quadraticCurveTo(X + 16, Y + 8, X, Y + 14); x.quadraticCurveTo(X - 16, Y + 8, X, Y - 18); x.fill(); };
    switch (m) {
      case 'love': both(k => { const X = 160 + k * ex; x.fillStyle = '#ff2c62'; x.beginPath(); x.moveTo(X, ey + 30); x.bezierCurveTo(X - 52, ey - 8, X - 24, ey - 42, X, ey - 14); x.bezierCurveTo(X + 24, ey - 42, X + 52, ey - 8, X, ey + 30); x.fill(); }); blush(); open(28, 32); break;
      case 'huss': case 'run': { el(160 - ex, ey, mon ? 26 : 15, mon ? 26 : 23, K); el(160 - ex + 5, ey - 9, 5, 6, '#fff'); ln(160 + ex - 20, ey - 14, 160 + ex + 20, ey); ln(160 + ex - 20, ey + 14, 160 + ex + 20, ey); brow(8, -8); x.fillStyle = '#7d1730'; x.beginPath(); x.ellipse(160, my + 10, 27, 22, 0, 0, TAU); x.fill(); x.stroke(); drop(160 - ex - 50, ey - 10); drop(160 + ex + 56, ey - 34); break; }
      case 'dance': case 'happy': both(k => ln(160 + k * ex - 20, ey + 8, 160 + k * ex, ey - 26, 160 + k * ex + 20, ey + 8)); blush(); open(32, 36); break;
      case 'nervous': case 'awkward': eye(); brow(-6, 8); ln(132, my + 4, 146, my - 14, 160, my + 2); ln(160, my + 2, 174, my + 16, 188, my); drop(160 + ex + 48, ey - 24); break;
      case 'scared': wide(); brow(-16, 6); x.fillStyle = '#7d1730'; x.beginPath(); x.ellipse(160, my + 14, 34, 26, 0, 0, TAU); x.fill(); x.stroke(); drop(160 + ex + 52, ey - 20); break;
      case 'shock': wide(); x.fillStyle = '#7d1730'; x.beginPath(); x.ellipse(160, my + 14, 18, 27, 0, 0, TAU); x.fill(); x.stroke(); break;
      case 'sad': eye(.85); brow(-14, 6); ln(134, my + 14, 160, my - 14, 186, my + 14); break;
      case 'cry': both(k => { x.fillStyle = '#7fdcff'; x.fillRect(160 + k * ex - 11, ey + 6, 22, 110); ln(160 + k * ex - 20, ey, 160 + k * ex, ey + 18, 160 + k * ex + 20, ey); }); brow(-14, 6); x.fillStyle = '#7d1730'; x.beginPath(); x.moveTo(130, my + 26); x.quadraticCurveTo(160, my - 34, 190, my + 26); x.closePath(); x.fill(); x.stroke(); break;
      case 'angry': eye(.85); brow(16, -12); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(128, my - 6, 64, 26, 10); x.fill(); x.lineWidth = 7; x.stroke(); ln(160, my - 6, 160, my + 20); break;
      case 'smug': case 'sneaky': case 'hungry': both(k => { el(160 + k * ex, ey + 4, mon ? 30 : 23, mon ? 28 : 21, '#fff'); el(160 + k * ex + 7, ey + 9, 10, 12); }); x.fillStyle = m === 'x' ? K : 'rgba(0,0,0,0)'; x.lineWidth = 14; both(k => ln(160 + k * ex - 28, ey - 12 - k * -2, 160 + k * ex + 28, ey - 12)); x.lineWidth = 9; brow(4, -14); ln(128, my - 2, 168, my + 30, 198, my - 16); if (m === 'hungry') drop(192, my + 20); break;
      case 'blank': both(k => { x.lineWidth = 6; x.strokeStyle = K; x.beginPath(); for (let a = 0; a < 14; a += .3) x.lineTo(160 + k * ex + Math.cos(a) * a * 2, ey + Math.sin(a) * a * 2); x.stroke(); }); x.lineWidth = 9; ln(144, my + 4, 160, my - 8, 176, my + 4); break;
      case 'ghost': both(k => el(160 + k * ex, ey, 19, 30, '#15233f')); el(160, my + 10, 15, 21, '#15233f'); break;
      case 'eating': both(k => ln(160 + k * ex - 22, ey - 18, 160 + k * ex, ey - 48, 160 + k * ex + 22, ey - 18)); break;
      default: eye(); blush(); ln(130, my - 4, 160, my + 26, 190, my - 4);
    }
    if (mon && !['eating', 'scared', 'shock', 'cry'].includes(m)) both(k => { x.fillStyle = '#fff'; x.strokeStyle = K; x.lineWidth = 5; x.beginPath(); x.moveTo(160 + k * 22 - 11, my + 4); x.lineTo(160 + k * 22, my + 34); x.lineTo(160 + k * 22 + 11, my + 4); x.closePath(); x.fill(); x.stroke(); });
  }));
}

// ---------- 인물 ----------
const SK = { minji: '#ffd3ac', junho: '#f3b27c', dusik: '#c97f4b', granny: '#f9cfa5', chief: '#eeb384', huss: '#f7c796', monster: '#8f55e6' };
const headG = new T.LatheGeometry([[0, -.62], [.5, -.62], [.64, -.56], [.72, -.42], [.73, 0], [.72, .42], [.64, .56], [.5, .62], [0, .62]].map(a => new T.Vector2(...a)), 36);
const faceG = new T.CylinderGeometry(.742, .742, 1.06, 24, 1, true, -1.02, 2.04);
const shirt = {
  minji: x => { bg(x, '#ffe27a'); x.fillStyle = '#ff5f57'; x.fillRect(0, 150, 256, 106); x.strokeStyle = '#e0304a'; x.lineWidth = 16; x.beginPath(); x.moveTo(70, 0); x.lineTo(140, 92); x.moveTo(186, 0); x.lineTo(112, 92); x.stroke(); x.fillStyle = '#e0304a'; x.fillRect(116, 84, 18, 90); x.fillRect(140, 84, 14, 64); },
  junho: x => { bg(x, '#f7f0df'); for (let i = 0; i < 8; i++) { x.fillStyle = '#e65347'; x.fillRect(0, i * 34, 256, 13); } x.fillStyle = '#3c70d8'; x.fillRect(28, 110, 200, 146); x.fillRect(38, 0, 32, 120); x.fillRect(186, 0, 32, 120); x.fillStyle = '#2a55ad'; x.fillRect(88, 140, 80, 58); x.fillStyle = '#ffd24a'; x.fillRect(44, 104, 20, 20); x.fillRect(192, 104, 20, 20); },
  dusik: x => { bg(x, '#fff'); x.fillStyle = SK.dusik; x.beginPath(); x.ellipse(128, 0, 66, 58, 0, 0, TAU); x.fill(); x.fillRect(0, 0, 26, 120); x.fillRect(230, 0, 26, 120); text(x, '헬스', 78, 128, 142, '#ff3d2e', '#1a1420', 12); },
  granny: x => { bg(x, '#e53b8b'); times(16, i => { const X = (i * 71) % 250, Y = (i * 47) % 250; x.fillStyle = i % 2 ? '#ffe27a' : '#fff'; times(5, k => { x.beginPath(); x.arc(X + Math.cos(k * 1.257) * 10, Y + Math.sin(k * 1.257) * 10, 8, 0, TAU); x.fill(); }); x.fillStyle = '#ff8a2e'; x.beginPath(); x.arc(X, Y, 6, 0, TAU); x.fill(); }); x.fillStyle = '#8a1f58'; x.fillRect(122, 0, 12, 256); },
  chief: x => { bg(x, '#fff'); x.fillStyle = '#b8752c'; x.fillRect(0, 0, 92, 256); x.fillRect(164, 0, 92, 256); x.fillStyle = '#1f8f5a'; x.beginPath(); x.moveTo(114, 0); x.lineTo(142, 0); x.lineTo(154, 150); x.lineTo(128, 184); x.lineTo(102, 150); x.fill(); x.fillStyle = '#ffd24a'; x.beginPath(); x.arc(46, 76, 17, 0, TAU); x.fill(); },
  huss: x => { bg(x, '#1f49d8'); times(40, i => { x.fillStyle = 'rgba(255,255,255,.75)'; x.fillRect(rnd(i) * 250, rnd(i + 70) * 250, 4, 4); }); x.fillStyle = '#163bb5'; x.fillRect(50, 168, 156, 88); text(x, '후스후스', 52, 128, 112, '#ffd21f', '#0d2270', 8); x.fillStyle = '#ffd21f'; x.fillRect(92, 0, 11, 68); x.fillRect(153, 0, 11, 68); },
  monster: x => { bg(x, '#8f55e6'); x.fillStyle = '#d4bbff'; x.beginPath(); x.ellipse(128, 168, 84, 88, 0, 0, TAU); x.fill(); x.fillStyle = '#ff3d2e'; x.beginPath(); x.moveTo(110, 0); x.lineTo(146, 0); x.lineTo(138, 34); x.lineTo(160, 130); x.lineTo(128, 164); x.lineTo(96, 130); x.lineTo(118, 34); x.fill(); },
};
const bg = (x, c) => { x.fillStyle = c; x.fillRect(0, 0, 999, 999); };
const LOOK = { minji: ['#ffe27a', '#ff5f57', '#fff'], junho: ['#f7f0df', '#3c70d8', '#6b3f22'], dusik: [SK.dusik, '#29263a', '#ff3d2e'], granny: ['#ffa3cd', '#6a45a0', '#26a895'], chief: ['#fff', '#7b5a36', '#1a1420'], huss: ['#1f49d8', '#1a3db8', '#fff'], monster: ['#8f55e6', '#6a35c0', '#6a35c0'] };
const hairs = {
  minji: () => { const H = '#1f1830'; return [S(.8, H, 0, .16, -.08, 1.02, .82, 1), B(1.5, 1.9, .42, H, 0, -.5, -.6, .18), B(.3, 1.6, .5, H, -.76, -.36, .02, .14), B(.3, 1.6, .5, H, .76, -.36, .02, .14), times(5, i => { const o = B(.34, .44, .22, H, -.52 + i * .26, .42 - Math.abs(i - 2) * .05, .68 - Math.abs(i - 2) * .1, .1); o.rotation.y = (i - 2) * .32; return o; }), put(G(times(5, k => S(.15, '#ff4b45', Math.cos(k * 1.257) * .17, Math.sin(k * 1.257) * .17, 0, 1, 1, .6)), S(.11, '#ffd24a', 0, 0, .07)), .66, .5, .46, 1, .7)]; },
  junho: () => { const H = '#6a3b1c', st = '#f2c04e'; return [S(.79, H, 0, .1, -.1, 1, .78, 1), times(6, i => { const o = B(.3, .36, .24, H, -.56 + i * .22, .36, .64 - Math.abs(i - 2.5) * .1, .08); o.rotation.set(0, (i - 2.5) * .25, (i % 2 ? .25 : -.2)); return o; }), C(1.32, 1.38, .1, st, 0, .52, 0, 32), C(.62, .78, .5, '#ffd46b', 0, .8, 0, 28), C(.8, .82, .17, '#e0392f', 0, .64, 0, 28)]; },
  dusik: () => { const H = '#15121f'; return [S(.77, H, 0, .2, -.1, 1, .74, .98), times(9, i => { const o = mesh(memo(geos, 'spk', () => new T.ConeGeometry(.24, .62, 5)), H, -.5 + (i % 3) * .5, .78 - (i > 5 ? .12 : 0), .34 - Math.floor(i / 3) * .4); o.rotation.set(-.15 * Math.floor(i / 3), i, -(i % 3 - 1) * .45); return o; }), C(.77, .77, .22, '#ff3d2e', 0, .34, 0, 32), B(.5, .18, .1, '#ff3d2e', .72, .26, -.5), B(.44, .16, .1, '#ff3d2e', .8, .06, -.5)]; },
  granny: () => [times(30, i => { const a = i * 2.4, y = .08 + (i % 5) * .17, r = Math.sqrt(Math.max(.05, 1 - ((y - .05) / .95) ** 2)) * .72; const X = Math.cos(a) * r, Z = Math.sin(a) * r; return Z > .34 && y < .4 ? null : S(.25, i % 3 ? '#efeaf7' : '#d3cae2', X, y + .1, Z - .06); }), times(5, i => S(.2, '#f7f3fc', -.48 + i * .24, .52, .52 - Math.abs(i - 2) * .07)), [-1, 1].map(k => { const o = mesh(memo(geos, 'tor', () => new T.TorusGeometry(.245, .04, 10, 28)), '#d8312a', k * .29, .1, .8); o.rotation.y = k * .3; return o; }), B(.14, .05, .05, '#d8312a', 0, .12, .86)],
  chief: () => [S(.77, '#e8e8ee', 0, .05, -.1, 1, .8, 1), S(.8, '#189256', 0, .3, -.03, 1, .74, 1), C(.81, .81, .16, '#0f6f40', 0, .33, 0, 32), (() => { const o = C(.66, .7, .09, '#189256', 0, .3, .58, 28); o.scale.set(1, 1, .8); o.rotation.x = .16; return o; })(), S(.2, '#ffd24a', 0, .58, .68, 1, 1, .4), [-1, 1].map(k => { const o = S(.24, '#fff', k * .2, -.16, .74, 1.25, .5, .6); o.rotation.z = -k * .3; return o; })],
  huss: () => [S(.8, '#2450e0', 0, .3, -.02, 1, .82, 1), C(.82, .82, .34, '#1a3db8', 0, .36, 0, 32), (() => { const sh = new T.Shape(); [[.02, .3], [-.18, -.04], [-.02, -.04], [-.08, -.3], [.18, .06], [.02, .06], [.1, .3]].forEach((a, i) => i ? sh.lineTo(...a) : sh.moveTo(...a)); return mesh(new T.ExtrudeGeometry(sh, { depth: .06, bevelEnabled: false }), '#ffd21f', 0, .38, .8); })(), S(.2, '#fff', 0, 1, 0)],
  monster: () => [[-1, 1].map(k => { const o = mesh(memo(geos, 'horn', () => new T.ConeGeometry(.23, .8, 14)), '#ffcf3f', k * .58, .76, 0); o.rotation.z = -k * .5; return o; }), times(3, i => { const o = mesh(memo(geos, 'tuf', () => new T.ConeGeometry(.16, .5, 6)), '#3a2416', -.14 + i * .14, .8, .1); o.rotation.z = (1 - i) * .5; return o; })],
};
const crownO = () => G(C(.56, .52, .22, mat('#ffc928', { metalness: .55, roughness: .28 }), 0, 0, 0, 24), times(7, i => { const a = i / 7 * TAU, o = mesh(memo(geos, 'crn', () => new T.ConeGeometry(.16, .42, 4)), mat('#ffc928', { metalness: .55, roughness: .28 }), Math.cos(a) * .47, .28, Math.sin(a) * .47); return [o, S(.07, i % 2 ? '#ff3d6e' : '#3fc8ff', Math.cos(a) * .48, .52, Math.sin(a) * .48)]; }));
const people = new Map(), CFG = {};
// 직접 만든 주민 등록
function define(id, c) {
  CFG[id] = c; SK[id] = c.skin; LOOK[id] = [c.top, c.pants, '#fff'];
  shirt[id] = x => { bg(x, c.top); x.fillStyle = 'rgba(0,0,0,.14)'; x.fillRect(0, 216, 256, 40); x.fillRect(96, 0, 64, 22); const s = c.text || ''; if (s) text(x, s, Math.min(96, 230 / Math.max(1, s.length)), 128, 124, '#fff', '#1a1420', 12); };
  for (const k of [...people.keys()]) if (k.includes(id)) people.delete(k);
}
function person(id, face = id, ghost = false) {
  return memo(people, [id, face, ghost] + '', () => {
    const [sl, pt, sh] = LOOK[face], skin = SK[face], hand = SK[id], top = face === 'dusik' ? 1.25 : 1, mo = face === 'monster';
    const limb = (x, y, h, a, b, w, f) => { const g = G(B(w, h * .72, w, a, 0, -h * .32, 0, .13), B(w * 1.02, h * .36, w * 1.02, b, 0, -h * .83, f ? .08 : 0, .14)); g.position.set(x, y, 0); return g; };
    const root = new T.Group(), body = new T.Group(), head = new T.Group();
    const tm = new T.MeshStandardMaterial({ map: tex(256, 256, shirt[face]), roughness: .7 });
    const torso = mesh(rbox(1.5 * top, 1.5, .84 * (mo ? 1.2 : 1), .16), tm, 0, 2.05, 0);
    const aL = limb(-(.75 * top + .31), 2.66, 1.5, sl, hand, .58 * (top > 1 ? 1.2 : 1)), aR = limb(.75 * top + .31, 2.66, 1.5, sl, hand, .58 * (top > 1 ? 1.2 : 1));
    const lL = limb(-.38, 1.32, 1.36, pt, sh, .68, 1), lR = limb(.38, 1.32, 1.36, pt, sh, .68, 1);
    const fm = new T.MeshStandardMaterial({ map: faceTex('calm', face), transparent: true, roughness: .7, alphaTest: .02 }), fa = mesh(faceG, fm, 0, 0, 0, 0);
    const maw = G(S(.56, '#5d0f26', 0, 0, 0, 1.12, .86, .6), times(7, i => { const a = -.95 + i * .32, o = mesh(memo(geos, 'tth', () => new T.ConeGeometry(.1, .24, 6)), '#fff', Math.sin(a) * .56, .34 - Math.abs(a) * .1, .3 - Math.abs(a) * .1); o.rotation.x = Math.PI; return o; }), times(5, i => mesh(geos.get('tth'), '#fff', -.4 + i * .2, -.36 + Math.abs(i - 2) * .05, .3)), [-1, 1].map(k => { const g = G(B(.3, .9, .3, '#3c70d8', 0, -.35, 0, .1), B(.34, .24, .46, '#fff', 0, -.88, .08, .1)); g.position.set(k * .2, -.02, .3); g.rotation.x = -1; g.userData.leg = k; return g; })); maw.position.set(0, -.28, .5); maw.visible = false;
    const cr = crownO(); cr.position.y = { minji: .9, junho: 1.14, dusik: 1.02, granny: .98, chief: .96, monster: .78, huss: 1 }[CFG[face] ? CFG[face].hair : face]; cr.visible = false;
    const ball = G(S(.44, mat('#f07a1e', { roughness: .8 }), 0, 0, 0), [0, 1].map(k => { const o = mesh(memo(geos, 'seam', () => new T.TorusGeometry(.442, .016, 6, 32)), '#2a1408', 0, 0, 0); o.rotation.y = k * Math.PI / 2; return o; })); ball.visible = false;
    head.add(mesh(headG, skin), fa, maw, cr, G(hairs[CFG[face] ? CFG[face].hair : face]())); head.position.y = 3.42; if (mo) head.scale.set(1.18, 1.06, 1.14);
    body.add(torso, aL, aR, head);
    if (id === 'monster' && face !== id) { const t = G(times(5, i => S(.2 - i * .018, '#8f55e6', .5 + i * .22, 1.2 + i * i * .07, -.5 - i * .05))); body.add(t); }
    root.add(body, lL, lR, ball); if (mo) root.scale.setScalar(1.1);
    if (ghost) {
      lL.visible = lR.visible = false; const sheet = mesh(new T.CylinderGeometry(.62, 1.05, 1.5, 24, 1, true), '#fff', 0, 1.3, 0); body.add(sheet); torso.material = mat('#fff');
      const tri = mesh(new T.ConeGeometry(.34, .5, 3), '#fff', 0, .52, .74); tri.rotation.x = .1; tri.scale.z = .2; head.add(tri);
      root.traverse(o => { if (o.isMesh && o !== fa) { const c = o.material.clone(); if (c.map) c.map = null; c.color.lerp(new T.Color('#d8efff'), .55); c.transparent = true; c.opacity = .74; c.emissive = new T.Color('#5fa8ff'); c.emissiveIntensity = .22; c.side = T.DoubleSide; o.material = c; o.castShadow = false; } });
      [aL, aR].forEach(a => a.traverse(o => { if (o.isMesh) o.material.color.set('#eef8ff'); }));
    }
    root.userData = { body, head, aL, aR, lL, lR, fm, maw, cr, ball, face, base: root.scale.x, hy: head.scale.y };
    return root;
  });
}
// 표정과 동작. t는 초
function pose(o, m, t, i, o2 = {}) {
  const u = o.userData, { body, head, aL, aR, lL, lR } = u; u.fm.map = faceTex(m, u.face); u.maw.visible = m === 'eating'; u.cr.visible = !!o2.king; u.ball.visible = m === 'huss'; head.position.z = 0;
  const arm = (out, fwd, out2 = out, fwd2 = fwd) => { aL.rotation.set(-fwd, 0, -out); aR.rotation.set(-fwd2, 0, out2); }, s = Math.sin, p = i * 1.7;
  body.position.set(0, s(t * 2.4 + p) * .025, 0); body.rotation.set(0, 0, 0); head.rotation.set(0, s(t * 1.1 + p) * .07, 0); lL.rotation.set(0, 0, 0); lR.rotation.set(0, 0, 0); body.scale.set(1, 1, 1); let y = 0, x = 0;
  arm(.08, s(t * 2 + p) * .07, .08, -s(t * 2 + p) * .07);
  switch (m) {
    case 'love': arm(-.25, 1.1); body.rotation.z = s(t * 3 + p) * .05; head.rotation.z = s(t * 3 + p) * .1; break;
    case 'happy': y = Math.abs(s(t * 5 + p)) * .22; arm(2.5 + s(t * 10) * .15, 0); break;
    case 'huss': { const q = t * 7.5 + p, d = Math.abs(s(q)); u.ball.position.set(1.15, .46 + d * 1.35, .95); u.ball.rotation.set(t * 6, t * 3, 0); body.rotation.set(.2, s(q / 2) * .16, 0); body.position.y = -.1 + d * .07; arm(.55, -.1 + s(q / 2) * .25, .12, .55 + d * .6); lL.rotation.x = -.22 + s(q / 2) * .1; lR.rotation.x = .24; head.rotation.x = -.12 - d * .05; head.scale.y = u.hy * (1 + d * .025); break; }
    case 'run': { const q = t * 15; lL.rotation.x = s(q) * .95; lR.rotation.x = -s(q) * .95; aL.rotation.x = -s(q) * 1.1; aR.rotation.x = s(q) * 1.1; body.rotation.x = .24; y = Math.abs(s(q)) * .14; break; }
    case 'dance': { const q = t * 6.5 + p; y = Math.abs(s(q)) * .16; body.rotation.set(0, s(q / 2) * .45, s(q) * .09); i % 2 ? arm(2.5 + s(q) * .35, 0, .6, .7) : arm(.7, .6, 2.5 - s(q) * .35, 0); head.rotation.z = s(q) * .14; lL.rotation.x = s(q) * .22; lR.rotation.x = -s(q) * .22; break; }
    case 'scared': x = s(t * 42) * .025; if (o2.run) { lL.rotation.x = s(t * 11) * .8; lR.rotation.x = -s(t * 11) * .8; arm(2.6 + s(t * 15) * .25, .2); body.rotation.x = .12; } else arm(-.2, 2.3); break;
    case 'shock': arm(1.25 + s(t * 16) * .05, .2); head.position.z = .05; x = s(t * 36) * .012; break;
    case 'sad': head.rotation.x = .3; arm(.02, .1); break;
    case 'cry': head.rotation.x = .22; arm(-.3, 2.25); body.rotation.x = .08 + s(t * 9) * .025; break;
    case 'angry': arm(.5, -.1, o2.side > 0 ? .5 : 1.5, 0); if (o2.side > 0) aL.rotation.set(0, 0, -1.5); else aR.rotation.z = 1.5 + s(t * 9) * .07; body.rotation.x = .06; break;
    case 'smug': arm(.62, -.25); head.rotation.x = -.14; break;
    case 'sneaky': arm(-.28, 1.25 + s(t * 7) * .1); body.rotation.x = .13; break;
    case 'hungry': arm(.25, 1.35 + s(t * 4) * .1); body.rotation.x = .1; break;
    case 'blank': head.rotation.z = .22 + s(t * 1.5) * .08; arm(.1, 0, -.1, 2.4); break;
    case 'awkward': case 'nervous': arm(.1, 0, .25, 2.5); head.rotation.z = -.1; break;
    case 'eating': { const c = s(t * 9); head.rotation.x = -.16 + c * .07; arm(-.15, 1.15); body.scale.set(1.06 + c * .02, 1 - c * .015, 1.08); u.maw.children.forEach(l => { if (l.userData.leg) l.rotation.x = -1 + s(t * 13 + l.userData.leg * 1.5) * .45; }); break; }
    case 'ghost': y = .45 + s(t * 2.2 + p) * .14; arm(.12, 1.15 + s(t * 2) * .1); break;
    case 'calm': if (o2.ghost) { y = .45 + s(t * 2.2 + p) * .14; arm(.12, 1.15); } break;
  }
  if (o2.ghost && m !== 'calm' && m !== 'ghost') y = .45 + s(t * 2.2 + p) * .14;
  o.userData.off = [x, y];
}
const goneSign = id => memo(people, 'gone' + id, () => G(B(.26, 2.2, .26, '#8a5527', 0, 1.1, 0), mesh(rbox(2, 1.15, .2, .08), new T.MeshStandardMaterial({ map: tex(400, 230, x => { bg(x, '#d9a05c'); x.fillStyle = '#c48a46'; times(3, i => x.fillRect(0, 50 + i * 62, 400, 7)); text(x, CAST[id].name, 82, 200, 78, '#fff', '#3a2010', 16); text(x, '이제 없음', 58, 200, 165, '#ffe04a', '#3a2010', 14); }), roughness: .8 }), 0, 2.2, .04)));
const shoes = () => memo(people, 'shoes', () => { const a = B(.42, .3, .62, '#fff', -.35, .16, .3, .12), b = B(.42, .3, .62, '#fff', .4, .22, 0, .12); a.rotation.y = .7; b.rotation.set(0, -.5, 1.2); return G(a, b); });

// ---------- 마을 세트 ----------
const ground = (c, o) => { const g = mesh(new T.PlaneGeometry(90, 70), mat(c, { roughness: .95, ...o }), 0, 0, -6, 0); g.rotation.x = -Math.PI / 2; return g; };
const tree = (x, z, s, a = '#3fae3c', b = '#57c84c') => put(G(C(.26, .38, 2.2, '#7b4a25', 0, 1.1, 0, 10), Blob(1.35, a, 0, 3, 0), Blob(1, b, -.9, 2.6, .3), Blob(1.05, b, .9, 2.8, .1), Blob(.95, b, .1, 4, .1)), x, 0, z, s, x);
const roofG = (() => { const s = new T.Shape(); s.moveTo(-2.2, 0); s.lineTo(0, 1.5); s.lineTo(2.2, 0); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: 3.5, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 2 }); g.translate(0, 0, -1.75); return g; })();
const house = (x, z, s, wall, roof, lit, ry = 0) => { const w = lit ? glow('#ffd25a', 1.3) : mat('#8fdcff', { roughness: .15 }), win = X => G(B(1, 1, .1, '#fff', X, 1.75, 1.52), B(.78, .78, .12, w, X, 1.75, 1.54), B(.08, .8, .14, '#fff', X, 1.75, 1.55), B(.8, .08, .14, '#fff', X, 1.75, 1.55)); return put(G(B(3.8, 2.8, 3, wall, 0, 1.4, 0), B(4, .35, 3.2, '#a8a39b', 0, .17, 0), mesh(roofG, roof, 0, 2.8, 0), B(.95, 1.75, .1, '#7c4a26', 0, .98, 1.53), S(.07, '#ffd24a', .3, .95, 1.62), win(-1.22), win(1.22), B(.5, 1.1, .5, '#b5523e', 1.1, 4, -.5)), x, 0, z, s, ry); };
const flowers = (n, cols, f) => cols.map((c, k) => { const m = new T.InstancedMesh(memo(geos, 'fl', () => new T.SphereGeometry(.13, 8, 6)), mat(c), n), d = new T.Object3D(); times(n, i => { const [x, z] = f(i + k * 99); d.position.set(x, .22, z); d.scale.set(1, .7, 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); m.frustumCulled = false; return m; });
const cloud = (x, y, z, s) => { const m = mat('#fff', { emissive: '#fff', emissiveIntensity: .35 }), o = put(G(S(1.2, m, 0, 0, 0, 1.3, .8, 1), S(1, m, 1.4, -.1, 0, 1.2, .7, 1), S(.9, m, -1.4, -.15, 0, 1.2, .7, 1)), x, y, z, s); o.traverse(q => q.castShadow = false); return o; };
const plane = (w, h, t, x, y, z) => mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, roughness: .8, transparent: true }), x, y, z, 0);
const room = (wall, floor, stripe) => { const t = tex(512, 512, x => { bg(x, wall); x.fillStyle = stripe; times(9, i => x.fillRect(i * 60, 0, 6, 512)); }), f = tex(512, 512, x => { bg(x, floor); x.fillStyle = 'rgba(0,0,0,.16)'; times(9, i => x.fillRect(0, i * 60, 512, 5)); times(18, i => x.fillRect((i * 173) % 512, Math.floor(i / 2) * 60, 5, 60)); }); f.wrapS = f.wrapT = T.RepeatWrapping; f.repeat.set(4, 4); const g = mesh(new T.PlaneGeometry(40, 40), new T.MeshStandardMaterial({ map: f, roughness: .55 }), 0, 0, 6, 0); g.rotation.x = -Math.PI / 2; return [mesh(new T.PlaneGeometry(26, 22), new T.MeshStandardMaterial({ map: t, roughness: .9 }), 0, 11, -4, 0), g, B(26, .5, .2, stripe, 0, .25, -3.9)]; };
const extra = (x, z, sh, pt, sk = '#ffcf3f') => { const g = G(B(1.5, 1.5, .8, sh, 0, 2.05, 0, .14), B(.56, 1.5, .56, sk, -1.06, 1.95, 0), B(.56, 1.5, .56, sk, 1.06, 1.95, 0), B(.68, 1.3, .68, pt, -.38, .66, 0), B(.68, 1.3, .68, pt, .38, .66, 0), put(mesh(headG, sk), 0, 3.42, 0), put(mesh(faceG, new T.MeshStandardMaterial({ map: faceTex('calm', 'x'), transparent: true }), 0, 0, 0, 0), 0, 3.42, 0)); return put(g, x, 0, z, .72); };
const DAY = { sky: ['#3aa4ff', '#c8ecff'], hemi: ['#d6efff', '#7bbf5a', 1.55], sun: ['#fff3d6', 2.7, -5, 10, 8], fog: ['#c8ecff', 24, 60] };
const SETS = {
  night: { sky: ['#0a1040', '#4540a8'], hemi: ['#a3aeff', '#4a4890', 1.9], sun: ['#aebcff', 1.5, 5, 10, 7], pt: ['#ffce6e', 60, 0, 4.9, -.4], fog: ['#3a3894', 18, 48], make: () => [ground('#3b7a52'), B(9, .06, 60, '#56547a', 0, .02, -4), times(7, i => B(.35, .03, 1.5, '#ffe07a', 0, .06, 7 - i * 4)), house(-5.6, -7, 1.15, '#8d80c9', '#3a2f7d', 1, .25), house(5.8, -7.5, 1.2, '#a07fbf', '#4d2b6d', 1, -.25), house(0, -15, 1.15, '#7f86cf', '#33307d', 1), tree(-3.3, -4.5, .8, '#1f6a55', '#2a8164'), tree(9.6, -5, 1, '#1f6a55', '#2a8164'), C(.09, .13, 5, '#23223a', 0, 2.5, -1.3, 10), C(.16, .42, .35, '#23223a', 0, 5.15, -1.3, 12), S(.26, glow('#ffe9a8', 2), 0, 4.92, -1.3), S(1.5, glow('#fff3c4', .9), 6.8, 11.5, -26), times(50, i => S(.07, glow('#fff', 1), -24 + rnd(i) * 48, 7 + rnd(i + 60) * 16, -30))] },
  love: { sky: ['#ff7fa8', '#ffe2b0'], hemi: ['#ffe3ee', '#8ccf68', 1.6], sun: ['#ffe0b8', 2.5, -4, 8, 8], fog: ['#ffd2c0', 20, 55], make: () => [ground('#6fcb4f'), tree(-5.6, -3.6, 1.25, '#ff9cc2', '#ffc0da'), tree(5.7, -3.8, 1.3, '#ff9cc2', '#ffc0da'), tree(-9, -9, 1.5, '#ff8ab6', '#ffb0d0'), tree(9.5, -10, 1.5, '#ff8ab6', '#ffb0d0'), tree(-2.5, -13, 1.2, '#ff9cc2', '#ffc0da'), S(3, glow('#fff0b8', .8), 0, 6.5, -32), put(G(B(3, .2, .8, '#b87333', 0, 1, 0), B(3, .7, .16, '#b87333', 0, 1.6, -.35), B(.2, 1, .7, '#5d3a20', -1.2, .5, 0), B(.2, 1, .7, '#5d3a20', 1.2, .5, 0)), 0, 0, -3.5), flowers(50, ['#ff4d7d', '#ffe04a', '#fff'], i => [-9 + rnd(i) * 18, rnd(i + 7) < .25 ? 1.3 + rnd(i + 30) * 4 : -1.2 - rnd(i + 30) * 7])], fall: '#ffc4dc' },
  grave: { sky: ['#4f9fc8', '#ffe6b8'], hemi: ['#dff0ff', '#6aa85a', 1.5], sun: ['#ffe2b0', 2.4, -6, 8, 7], fog: ['#d8e6d0', 20, 50], make: () => [ground('#5fb04a'), S(2.3, '#79c95a', 1.85, -.2, -2.4, 1.15, .95, 1), B(1, 1.9, .34, '#b9c0ca', -.25, .95, -1.7, .2), B(1.3, .25, .6, '#8e97a5', -.25, .12, -1.7), plane(.8, 1.3, tex(160, 260, x => text(x, '안녕', 74, 80, 110, '#5d6675')), -.25, 1.1, -1.51), tree(-5.5, -4, 1.3), tree(6.5, -5.5, 1.4), tree(-1.5, -12, 1.4), tree(4, -14, 1.5), flowers(14, ['#fff', '#ffe04a'], i => [-6 + rnd(i) * 12, -1 - rnd(i + 4) * 3]), cloud(-7, 9, -24, 1.4), cloud(7, 11, -26, 1.6)] },
  meet: { ...DAY, make: () => [ground('#5fce4a'), B(16, .08, 9, '#f0d49a', 0, .03, -1, .03), house(-7, -8, 1.15, '#fff1d4', '#e0573e', 0, .3), house(7, -8, 1.15, '#ffe3e0', '#3f8fe0', 0, -.3), tree(-3.8, -11, 1.6), tree(3.8, -11, 1.6), tree(0, -13, 2), B(.2, 5.8, .2, '#8a5527', -3.3, 2.9, -2.8), B(.2, 5.8, .2, '#8a5527', 3.3, 2.9, -2.8), plane(5, 1.15, tex(640, 148, x => { x.fillStyle = '#ffd21f'; x.beginPath(); x.roundRect(4, 4, 632, 140, 24); x.fill(); x.lineWidth = 8; x.strokeStyle = '#1a1420'; x.stroke(); text(x, '마을 회의', 96, 320, 78, '#fff', '#1a1420', 20); }), 0, 5.6, -2.7), times(14, i => { const o = mesh(memo(geos, 'flag', () => new T.ConeGeometry(.24, .5, 3)), ['#ff3d4f', '#ffd21f', '#35a7ff', '#4fd35a'][i % 4], -6.5 + i, 6.9 - Math.sin(i / 13 * Math.PI) * .6, -3); o.rotation.x = Math.PI; o.scale.z = .2; return o; }), extra(-4.7, -4.3, '#8b5fd6', '#2f4f9a'), extra(-2.3, -5, '#e04848', '#333'), extra(2.3, -5, '#e88a2e', '#2f4f9a'), extra(4.7, -4.3, '#35a06a', '#5a3a1a'), cloud(-9, 12, -28, 1.7), cloud(8, 13, -30, 2)] },
  revive: { sky: ['#06263c', '#0e6a78'], hemi: ['#7ff0ff', '#0d4a5a', 1.5], sun: ['#c8ffff', 1.6, -3, 11, 7], pt: ['#4dfff0', 70, 0, 1.6, 2], fog: ['#0e5a68', 14, 40], make: () => [ground('#14525e'), C(1.9, 2.1, .5, '#7e8ba0', 0, .1, 0, 32), C(1.6, 1.6, .54, glow('#56fff0', 1.3), 0, .1, 0, 32), times(10, i => { const a = i / 10 * TAU; return put(B(.8, .55, .5, i % 2 ? '#96a3b8' : '#6c7a90', 0, 0, 0, .1), Math.cos(a) * 2.15, .28, Math.sin(a) * 2.15, 1, -a + Math.PI / 2); }), (() => { const o = mesh(new T.CylinderGeometry(1.5, 1.55, 16, 32, 1, true), new T.MeshBasicMaterial({ color: '#8ffff4', transparent: true, opacity: .11, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }), 0, 8, 0, 0); o.receiveShadow = false; return o; })(), times(8, i => { const k = i % 2 ? 1 : -1, h = 3 + rnd(i) * 5; return B(1.5, h, 1.5, '#0d3d4c', k * (4.5 + rnd(i + 3) * 4), h / 2, -3 - i, .2); }), times(6, i => { const o = mesh(memo(geos, 'oct', () => new T.OctahedronGeometry(.5)), glow('#3fe8dc', .9), (i % 2 ? 1 : -1) * (3.2 + rnd(i) * 2), .6, -1.5 - i * .8); o.scale.y = 1.8; return o; })], rise: '#b8fff8' },
  forget: { sky: ['#8a6be8', '#ffd0ec'], hemi: ['#f2dcff', '#6fc0c8', 1.6], sun: ['#fff0e0', 2.1, 5, 9, 8], fog: ['#dcb8ee', 18, 46], make: () => [ground('#7fd07a'), (() => { const o = C(5.6, 5.6, .08, mat('#4fc8ea', { roughness: .08, metalness: .15 }), 0, .03, -1.5, 48); o.scale.set(1.25, 1, .95); return o; })(), C(1.5, 1.7, .36, '#e6d3b8', 0, .1, 0, 24), B(7, 6, 2.5, '#8d7fc0', 0, 3, -8.5, .8), B(4, 8, 2.5, '#7c6eb2', -4.5, 4, -9.5, .8), B(4, 7, 2.5, '#7c6eb2', 4.5, 3.5, -9.5, .8), B(2.2, 6.2, .5, glow('#dff6ff', .45), 0, 3.1, -7.1, .24), S(1, glow('#fff', .5), -.8, .3, -6.4, 1.2, .6, .8), S(1, glow('#fff', .5), .9, .3, -6.4, 1.2, .6, .8), times(6, i => put(G(C(.62, .62, .06, '#3fa85a', 0, .1, 0, 18), i % 2 ? times(6, k => { const a = k / 6 * TAU, o = S(.2, '#ff8fc8', Math.cos(a) * .2, .34, Math.sin(a) * .2, .6, 1.3, .6); return o; }) : null), [-3.6, 3.4, -4.8, 4.9, -2.5, 2.6][i], .02, [.6, .2, -2.8, -2.4, -4, -4.2][i])), tree(-7.5, -4, 1.2, '#b58cf0', '#d3b2ff'), tree(7.5, -4, 1.2, '#b58cf0', '#d3b2ff')] },
  mask: { sky: ['#5a1026', '#5a1026'], hemi: ['#ffd9c8', '#7a2a2a', 1.5], sun: ['#ffe6c4', 2.2, -3, 9, 9], pt: ['#ffb25a', 30, 0, 5, 1], make: () => [room('#b32d3c', '#8a4a28', '#8f1f30'), B(13, .22, 1, '#6b3519', 0, 3.6, -3.4), B(13, .22, 1, '#6b3519', 0, 5.6, -3.4), times(12, i => { const m = ['calm', 'happy', 'sad', 'angry', 'love', 'shock'][(i * 5) % 6], g = G(mesh(headG, ['#ffcf3f', '#ff8a5a', '#7fd6a4', '#9fd0ff', '#f6e7d0', '#d8a0ff'][i % 6]), mesh(faceG, new T.MeshStandardMaterial({ map: faceTex(m, 'x'), transparent: true }), 0, 0, 0, 0)); return put(g, -4.6 + (i % 6) * 1.84, i < 6 ? 4.3 : 6.3, -3.3, .85); }), B(2.2, 3.3, .2, mat('#ffc928', { metalness: .4, roughness: .3 }), 0, 1.7, -3.6, .1), B(1.8, 2.9, .24, mat('#c4f0ff', { roughness: .05, metalness: .3, emissive: '#7fc8e0', emissiveIntensity: .25 }), 0, 1.7, -3.56, .1), (() => { const o = C(4.6, 4.6, .06, '#e8b23a', 0, .03, 0, 40), q = C(4.2, 4.2, .08, '#3a7fd0', 0, .03, 0, 40); return [o, q]; })()] },
  crown: { sky: ['#7a1020', '#7a1020'], hemi: ['#ffeccc', '#8a3a2a', 1.6], sun: ['#fff0c8', 2.6, -4, 9, 9], pt: ['#ffd24a', 40, 0, 6, 1], make: () => [room('#7f46c8', '#b98b4a', '#6a35ae'), B(3, .1, 20, '#e0263c', 0, .06, 6), B(3.5, .1, 20, '#ffc928', 0, .03, 6), C(2.9, 3.1, .3, '#ffc928', 0, .02, -.8, 40), C(2.7, 2.9, .36, '#e0263c', 0, .04, -.8, 40), B(3, 5.5, .5, mat('#ffc928', { metalness: .45, roughness: .3 }), 0, 2.9, -2.6, .2), B(2.4, 4.8, .56, '#e0263c', 0, 2.8, -2.56, .2), [-1, 1].map(k => [S(.32, mat('#ffc928', { metalness: .45, roughness: .3 }), k * 1.4, 5.8, -2.6), B(.5, 1.8, 1.6, mat('#ffc928', { metalness: .45, roughness: .3 }), k * 1.5, 1, -2, .15), C(.5, .6, 9, '#f6efe0', k * 4.6, 4.5, -2.6, 20), C(.75, .75, .5, '#ffc928', k * 4.6, .25, -2.6, 20), times(4, i => B(.5, 9, .5, '#c41f35', k * (5.6 + i * .48), 5.5, -3 + (i % 2) * .25, .24))])] },
  steal: { sky: ['#e08a3a', '#e08a3a'], hemi: ['#fff0d6', '#a8642e', 1.6], sun: ['#fff0cc', 2.5, 4, 9, 9], make: () => [room('#f2b25e', '#a8652e', '#d99544'), B(3, 2.6, .2, '#fff', -3.1, 4.6, -3.85), B(2.6, 2.2, .24, glow('#7fd4ff', .5), -3.1, 4.6, -3.82), B(.14, 2.3, .3, '#fff', -3.1, 4.6, -3.8), B(2.7, .14, .3, '#fff', -3.1, 4.6, -3.8), B(4.4, .2, 1, '#7b4422', 3, 3.9, -3.4), times(5, i => G(C(.28, .28, .7, ['#ff5f57', '#5fd38a', '#ffd24a', '#b98cff', '#5fb8ff'][i], 1.4 + i * .8, 4.35, -3.4), C(.3, .3, .14, '#fff', 1.4 + i * .8, 4.75, -3.4))), B(4.4, 2, 1.1, '#d8753a', 3, 1, -3.2), B(4.6, .22, 1.3, '#fff0d8', 3, 2.1, -3.2), times(3, i => G(S(.85, '#6a2f20', -5 + i * 1.5, .75, -2.9, 1, 1, 1), C(.55, .6, .2, '#8a432e', -5 + i * 1.5, 1.52, -2.9))), C(.62, .62, .9, '#b87333', 0, .45, .5, 24), times(26, i => S(.15, ['#ff3d6e', '#ffd21f', '#3fd38a', '#a86bff', '#35a7ff'][i % 5], Math.cos(i * 2.4) * (.1 + (i % 4) * .1), 1.06 + Math.floor(i / 7) * .22, .5 + Math.sin(i * 2.4) * (.1 + (i % 4) * .1))), (() => { const o = C(.56, .56, 1.15, new T.MeshStandardMaterial({ color: '#dff6ff', transparent: true, opacity: .32, roughness: .05 }), 0, 1.48, .5, 28); o.castShadow = false; return o; })(), C(.6, .6, .2, '#ff3d4f', 0, 2.14, .5, 28), S(.14, '#ffd24a', 0, 2.3, .5)] },
  santa: { sky: ['#0c2450', '#6f9fe0'], hemi: ['#d0e2ff', '#a8c0e8', 1.6], sun: ['#dfe8ff', 1.7, 5, 10, 8], pt: ['#ffc46a', 40, 0, 5, 1.5], fog: ['#7fa6dc', 18, 46], make: () => [ground('#f2f8ff'), house(-6.5, -7, 1.2, '#c9805a', '#fff', 1, .3), house(6.5, -7, 1.2, '#8fa0d8', '#fff', 1, -.3), times(6, i => { const x = [-4, 4, -9.5, 9.5, -2.5, 3][i], z = [-3.5, -3.5, -6, -6, -12, -12][i]; return put(G(C(.25, .3, .8, '#6b3f22', 0, .4, 0, 8), times(3, k => [mesh(memo(geos, 'pn' + k, () => new T.ConeGeometry(1.5 - k * .38, 1.5, 9)), '#1f8f5a', 0, 1.4 + k * .95, 0), mesh(memo(geos, 'ps' + k, () => new T.ConeGeometry(.95 - k * .24, .9, 9)), '#fff', 0, 1.76 + k * .95, 0)]), S(.2, glow('#ffe04a', 1.2), 0, 4.25, 0)), x, 0, z, 1.05); }), times(15, i => S(.14, glow(['#ff4d4d', '#ffe04a', '#5dff8a', '#5dc8ff'][i % 4], 1.6), -7 + i, 7.6 - Math.sin(i / 14 * Math.PI) * 1.1, -4)), santa(), times(40, i => S(.06, glow('#fff', .8), -22 + rnd(i) * 44, 8 + rnd(i + 60) * 14, -29))], fall: '#fff' },
  court: { sky: ['#141b4a', '#5a58b8'], hemi: ['#a9b4ff', '#4a4a7a', 1.9], sun: ['#dbe2ff', 1.9, 4, 10, 8], pt: ['#fff0c0', 45, -3, 6, 2], fog: ['#4a49a0', 20, 50], make: () => [ground('#56605e'), B(13, .06, 15, '#d06a3c', 0, .02, -.5), B(5, .07, 7, '#2f66c8', 0, .03, -2.5), (() => { const o = mesh(new T.TorusGeometry(2.5, .06, 6, 48), '#fff', 0, .07, 1, 0); o.rotation.x = -Math.PI / 2; return o; })(), B(.3, 6, .3, '#39405a', 0, 3, -5.9), B(3.6, 2.3, .16, '#fff', 0, 6.1, -5.5), B(1.3, .9, .18, '#e0392f', 0, 5.8, -5.48), B(1.1, .7, .2, '#fff', 0, 5.8, -5.46), (() => { const o = mesh(new T.TorusGeometry(.5, .06, 8, 28), '#ff5a1e', 0, 5.3, -4.8); o.rotation.x = Math.PI / 2; return o; })(), mesh(new T.CylinderGeometry(.5, .32, .8, 12, 3, true), new T.MeshStandardMaterial({ color: '#fff', wireframe: true }), 0, 4.9, -4.8, 0), times(18, i => B(.95, 2.5, .2, i % 2 ? '#8a4b3c' : '#7a3f33', -8.5 + i, 1.25, -7, .06)), house(-7, -11, 1.3, '#b58ad0', '#4a2f7d', 1, .2), house(7, -11, 1.3, '#d08a8a', '#6b2b4d', 1, -.2), times(16, i => S(.13, glow(['#ff5dbb', '#ffe04a', '#5dffb0', '#5dc8ff'][i % 4], 1.8), -7.5 + i, 7.9 - Math.sin(i / 15 * Math.PI) * .9, -7)), [-1, 1].map(k => [C(.1, .14, 7, '#2b3048', k * 5.4, 3.5, -3.5, 10), B(1.3, .7, .3, glow('#fff6d8', 1.6), k * 5.2, 7, -3.4)]), S(1.4, glow('#fff3c4', .9), 6, 13, -30), times(40, i => S(.07, glow('#fff', 1), -24 + rnd(i) * 48, 9 + rnd(i + 60) * 15, -32))] },
  party: { sky: ['#2a0f5a', '#c43aa8'], hemi: ['#ffc8f4', '#5a3aa8', 1.9], sun: ['#fff', 1.9, -4, 10, 8], pt: ['#ff5ad0', 60, 0, 6, 2], fog: ['#7a2a9a', 20, 46], make: () => [ground('#3a2468'), times(130, i => { const x = i % 10, z = Math.floor(i / 10); return B(1.3, .12, 1.3, glow(['#ff4fa8', '#35c8ff', '#ffe04a', '#8a5bff', '#4fe08a'][(x * 2 + z * 3) % 5], .35), -5.85 + x * 1.3, .03, -4 + z * 1.3, .05); }), [-1, 1].map(k => [B(1.9, 4, 1.6, '#1f1b33', k * 4.9, 2, -4.6), [1.1, 2.9].map(y => [C(.66, .66, .1, '#55506e', k * 4.9, y, -3.78), C(.4, .4, .14, '#15121f', k * 4.9, y, -3.76)]).flat().map(o => { o.rotation.x = Math.PI / 2; return o; })]), B(5, 1.5, 1.2, '#3b2f78', 0, .75, -5), times(2, i => C(.55, .55, .1, '#111', -1.1 + i * 2.2, 1.55, -5)), extra(0, -6.2, '#ffe04a', '#333', '#7fd6a4'), extra(-7.3, -3.2, '#ff6fb0', '#333'), extra(7.3, -3.2, '#35c8ff', '#333'), S(1, mat('#e8f0ff', { metalness: .6, roughness: .15, flatShading: true }), 0, 7.9, -3), C(.04, .04, 8, '#ccc', 0, 12.5, -3, 6), times(18, i => S(.17, glow(['#ff5dbb', '#ffe04a', '#5dffb0', '#5dc8ff'][i % 4], 1.8), -8.5 + i, 7 - Math.sin(i / 17 * Math.PI) * 1.2, -5)), plane(4.6, 1.3, tex(560, 160, x => text(x, '다 같이 파티', 92, 280, 84, '#fff', '#ff2c9c', 20)), 0, 5.2, -5.4)], fall: '#ffe04a' },
  town: { ...DAY, make: () => [ground('#5fce4a'), B(5, .06, 70, '#4b5260', 0, .02, -6), times(11, i => B(.3, .03, 1.7, '#ffe04a', 0, .06, 8 - i * 4)), [-1, 1].map(k => B(1.2, .2, 70, '#d9d4c8', k * 3.1, .08, -6)), house(-7.5, -6, 1.3, '#fff1d4', '#e0573e', 0, .45), house(7.5, -6, 1.3, '#ffd9e0', '#3f8fe0', 0, -.45), house(-8, -15, 1.4, '#d8f0ff', '#f0a02e', 0, .4), house(8, -15, 1.4, '#fff6b8', '#4fae5a', 0, -.4), house(0, -30, 1.8, '#ffe3c4', '#b04ad0', 0), tree(-5, -2.8, 1), tree(5, -2.8, 1), tree(-5, -11, 1.2), tree(5, -11, 1.2), tree(-13, -9, 1.7), tree(13, -9, 1.7), tree(-4, -24, 1.6), tree(4.5, -24, 1.6), cloud(-11, 12, -34, 2), cloud(10, 15, -36, 2.4), cloud(0, 19, -38, 2), flowers(30, ['#ff4d7d', '#ffe04a', '#fff'], i => [(i % 2 ? 1 : -1) * (4.2 + rnd(i) * 7), 2.5 - rnd(i + 3) * 9])] },
};
function santa() { const r = '#e0263c', g = G(B(2, 1.9, 1.3, r, 0, 2.1, 0, .4), B(2.04, .26, 1.34, '#1a1420', 0, 1.72, 0), B(.46, .36, 1.4, '#ffd24a', 0, 1.72, 0), B(.72, 1.2, .72, r, -.45, .6, 0), B(.72, 1.2, .72, r, .45, .6, 0), B(.76, .4, .86, '#1a1420', -.45, .2, .05), B(.76, .4, .86, '#1a1420', .45, .2, .05), put(mesh(headG, '#ffd0ac'), 0, 3.6, 0), put(mesh(faceG, new T.MeshStandardMaterial({ map: faceTex('calm', 'x'), transparent: true }), 0, 0, 0, 0), 0, 3.65, 0), S(.66, '#fff', 0, 3.15, .32, 1.1, .8, .8), S(.13, '#ff7f6a', 0, 3.6, .78), C(.8, .8, .26, '#fff', 0, 4.12, 0, 28), (() => { const o = mesh(new T.ConeGeometry(.72, 1.3, 20), r, 0, 4.8, 0); o.rotation.z = -.22; return o; })(), S(.22, '#fff', .2, 5.42, 0), B(.62, 1.5, .62, r, -1.3, 2.1, 0), (() => { const o = B(.62, 1.5, .62, r, 1.28, 2.7, .1); o.rotation.z = 2.5; return o; })(), S(1.25, '#a8642e', 1.7, 2.9, -.9, 1, 1.15, .9), C(.3, .5, .5, '#8a4d20', 1.5, 4.3, -.8, 12)); return put(g, 0, .2, -3.4, 1.42); }

// ---------- 그리기 ----------
const scene = new T.Scene(), hemi = new T.HemisphereLight(), sun = new T.DirectionalLight(), pt = new T.PointLight('#fff', 0, 30, 1.8), cam = new T.PerspectiveCamera(32, 4 / 3, .1, 120), actors = new T.Group();
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 10, bottom: -6, near: 1, far: 34 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 3; scene.add(hemi, sun, sun.target, pt, actors);
const fogO = new T.Fog('#fff', 20, 60), bits = new T.InstancedMesh(new T.SphereGeometry(.09, 6, 5), new T.MeshBasicMaterial({ color: '#fff' }), 46), D = new T.Object3D(); bits.frustumCulled = false; scene.add(bits);
const sets = new Map(); let cur = null;
function useSet(n) {
  if (cur && cur.n === n) return cur; if (cur) scene.remove(cur.g);
  cur = memo(sets, n, () => { const d = SETS[n], g = G(d.make()); g.updateMatrixWorld(true); g.traverse(o => { o.matrixAutoUpdate = false; }); return { n, d, g, sky: tex(4, 256, (x, w, h) => { const q = x.createLinearGradient(0, 0, 0, h * .78); q.addColorStop(0, d.sky[0]); q.addColorStop(1, d.sky[1]); x.fillStyle = q; x.fillRect(0, 0, w, h); }) }; });
  const d = cur.d; scene.add(cur.g); scene.background = cur.sky; hemi.color.set(d.hemi[0]); hemi.groundColor.set(d.hemi[1]); hemi.intensity = d.hemi[2]; sun.color.set(d.sun[0]); sun.intensity = d.sun[1]; sun.position.set(d.sun[2], d.sun[3], d.sun[4]);
  if (d.pt) { pt.color.set(d.pt[0]); pt.intensity = d.pt[1]; pt.position.set(d.pt[2], d.pt[3], d.pt[4]); } else pt.intensity = 0;
  const f = d.fog || ['#000', 300, 400]; fogO.color.set(f[0]); fogO.near = f[1]; fogO.far = f[2]; scene.fog = fogO; bits.visible = !!(d.fall || d.rise); if (bits.visible) bits.material.color.set(d.fall || d.rise); return cur;
}
const XS = { 1: [0], 2: [-1.75, 1.75], 3: [-2.75, 0, 2.75], 4: [-3.25, -1.1, 1.1, 3.25] };
const lift = { revive: .42, crown: .2, forget: .28 };
function cast(p, o, t) {
  actors.clear(); if (!p.who) return; const n = p.who.length;
  p.who.forEach((id, i) => {
    if (!id) return; const st = o.after.c[id], be = o.before.c[id], m = o.mood[id] || 'calm', X = XS[n][i], Y = lift[p.scene] || 0;
    if (m === 'gone') return void actors.add(put(goneSign(id), X, Y, 0)); if (m === 'eaten') return void actors.add(put(shoes(), X, Y, 0));
    const ghost = !be.alive && !be.gone && (p.scene !== 'revive' || p.free), a = person(id, st.face, ghost), run = m === 'run' || (m === 'scared' && o.ev.some(e => e.t === 'flee')), k = Math.sign(X);
    pose(a, m, t, i, { king: o.after.king === id || (o.before.king === id && m === 'shock'), ghost, run, side: k });
    const [x, y] = a.userData.off; a.position.set(X + x, Y + y + (ghost && p.scene === 'grave' && i === 1 && n === 2 ? 1.35 : 0), ghost && p.scene === 'grave' && i === 1 && n === 2 ? -1.7 : n === 4 ? (i % 2 ? -.35 : .25) : 0);
    a.rotation.y = -k * (run ? -.75 : m === 'love' ? .55 : m === 'smug' ? .1 : .3); actors.add(a);
  });
}
const V = new T.Vector3(), L = new T.Vector3();
function frame(d, w, h, t) {
  let set = d.p ? d.p.scene : d.set; const c = useSet(set), as = w / h; cam.aspect = as; cam.fov = 32;
  if (d.p) cast(d.p, d.o, t); else if (d.face) { actors.clear(); const a = person(d.face); pose(a, d.mood || 'calm', calm ? 0 : t, 0); a.position.set(0, 0, 0); a.rotation.y = -.25; actors.add(a); } else if (d.cover) coverCast(as, t); else actors.clear();
  const tan = Math.tan(16 * Math.PI / 180);
  if (d.face) { V.set(0, 3.3, 8.3); L.set(0, 2.72, 0); }
  else if (d.cover) { const tall = as < .9; V.set(s1(t * .25) * .5, tall ? 3.8 : 3.2, tall ? 19 : 15); L.set(0, tall ? 4.4 : 3.9, 0); }
  else if (d.reel) { // 세로 화면: 넓게 시작해서 주인공에게 다가간다
    const n = d.p.who.length || 1, W = [0, 4.2, 6.6, 8.6, 9][n], e = t - d.t0, k = calm ? 0 : Math.min(1, Math.max(0, (e - .7) / 1.3)), q = k * k * (3 - 2 * k), fx = d.fx == null ? 0 : d.fx, far = W / as / 2 / tan, near = 4.8 / as / 2 / tan; const z = far + (Math.min(near, far) - far) * q * .8 - e * .05;
    V.set(fx * q * .8 + 1.2 * (1 - q) * .6, 3.7 - q * .3, z); L.set(fx * q * .85, 2.3 + q * .35, 0);
  } else { V.set(s1(t * .5 + (d.i || 0)) * .12, 3.4, 11.7); L.set(0, 2.68, 0); if (d.thumb) { V.z = 10.5; L.y = 2.4; } if (d.empty) { V.set(0, 4, 15); L.set(0, 3.3, 0); } }
  cam.position.copy(V); cam.lookAt(L); cam.updateProjectionMatrix();
  if (bits.visible) { for (let i = 0; i < 46; i++) { const r = c.d.rise, sp = .35 + rnd(i) * .5, f = ((rnd(i + 9) * 9 + (r ? 1 : -1) * t * sp) % 9 + 9) % 9; D.position.set((rnd(i + 20) - .5) * (r ? 2.8 : 15) + (r ? 0 : Math.sin(t + i) * .3), f, r ? (rnd(i + 50) - .5) * 2.6 : -4 + rnd(i + 50) * 8); D.scale.set(1, r ? 1 : .6, 1); D.updateMatrix(); bits.setMatrixAt(i, D.matrix); } bits.instanceMatrix.needsUpdate = true; }
  R.setViewport(0, 0, w, h); R.setScissor(0, 0, w, h); R.setScissorTest(true); R.render(scene, cam);
}
const s1 = x => calm ? 0 : Math.sin(x);
function coverCast(as, t) {
  actors.clear(); const tall = as < .9, W = tall ? 1 : Math.min(1, as / 1.6);
  [['monster', 0, .9, 'hungry', 0, 1.15], ['junho', -2.6, -.6, 'scared', .25, 1], ['minji', 2.6, -.6, 'scared', -.25, 1], ['granny', -4.9, -.2, 'sneaky', .5, 1], ['chief', 4.6, -.2, 'angry', -.5, 1], ['huss', tall ? 1.5 : 6.7, tall ? 4.4 : -1, 'huss', -.5, tall ? .58 : 1]].forEach(([id, x, z, m, ry, s], i) => { const a = person(id); pose(a, m, t, i, { side: Math.sign(x) }); if (tall && Math.abs(x) > 4) { x *= .52; z = 1.3; s *= .9; } else if (tall) { x *= .8; z = -3; } const [ox, oy] = a.userData.off; a.scale.setScalar(a.userData.base * s); a.position.set(x * W + ox, oy, z); a.rotation.y = ry; actors.add(a); });
}
// 표지에서 바꾼 크기를 되돌린다
const resetScale = () => people.forEach(p => { if (p.userData.base) p.scale.setScalar(p.userData.base); });

// canvas 등록: html()이 돌려준 문자열을 넣으면 화면에 나타날 때 그려진다
const reg = new Map(); let uid = 0, bw = 0, bh = 0;
const html = (d, cls = '') => { const k = ++uid; reg.set(k + '', { d, born: performance.now(), done: '' }); return `<canvas class="c3 ${cls}" data-d="${k}" aria-hidden="true"></canvas>`; };
function draw(cv, r, now) {
  const dpr = Math.min(devicePixelRatio || 1, 2), q = r.d.cover || r.d.reel ? Math.min(dpr, 1.5) : dpr; let w = Math.round(cv.clientWidth * q), h = Math.round(cv.clientHeight * q); const lim = 1600 / Math.max(w, h, 1600); w = Math.max(2, Math.round(w * lim)); h = Math.max(2, Math.round(h * lim));
  if (w > bw || h > bh) { bw = Math.max(bw, w); bh = Math.max(bh, h); R.setSize(bw, bh, false); }
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const t = now / 1000; if (r.d.reel && r.d.t0 == null) r.d.t0 = t; frame(r.d, w, h, calm ? .6 : t); if (r.d.cover) resetScale();
  cv.getContext('2d').drawImage(R.domElement, 0, bh - h, w, h, 0, 0, w, h); r.done = cv.clientWidth + 'x' + cv.clientHeight;
}
let turn = 0, rest = 0, cost = 8;
function loop(now) {
  requestAnimationFrame(loop); if (now < rest) return; const all = [...document.querySelectorAll('canvas.c3')], first = [], live = []; const modal = !document.getElementById('show').hidden;
  for (const c of all) { const r = reg.get(c.dataset.d); if (!r || !c.clientWidth || (modal && !r.d.reel)) continue; if (r.done !== c.clientWidth + 'x' + c.clientHeight) { const b = c.getBoundingClientRect(); if (b.bottom > -200 && b.top < innerHeight + 200) first.push([c, r]); } else if (r.d.live && !calm) live.push([c, r]); }
  if (uid % 50 === 0 || reg.size > 300) { const on = new Set(all.map(c => c.dataset.d)); reg.forEach((v, k) => { if (!on.has(k) && now - v.born > 3000) reg.delete(k); }); }
  const pri = c => c.closest('#pv,#drag,#reel') ? 0 : 1; first.sort((a, b) => pri(a[0]) - pri(b[0])); // 지금 보고 있는 것 먼저
  const t0 = performance.now(); let n = 0; while (first.length && performance.now() - t0 < 24) { draw(...first.shift(), now); n++; }
  if (!n) for (let i = 0; i < live.length && performance.now() - t0 < 9; i++) { draw(...live[turn++ % live.length], now); n++; }
  if (n) { const d = performance.now() - t0; cost = cost * .9 + d / n * .1; if (cost > 22) rest = now + d * 2.5; }
}
requestAnimationFrame(loop);

// 말풍선·효과 글자 위치: 3D 좌표를 320x240 그림 좌표로
const pc = new T.PerspectiveCamera(32, 4 / 3, .1, 100); pc.position.set(0, 3.4, 11.7); pc.lookAt(0, 2.68, 0); pc.updateMatrixWorld(); pc.updateProjectionMatrix();
const at = (x, y, z = 0) => { const v = new T.Vector3(x, y, z).project(pc); return [(v.x + 1) * 160, (1 - v.y) * 120]; };
function over(p, o, clean) {
  const n = p.who.length, Y = lift[p.scene] || 0; let s = '', b = '';
  p.who.forEach((id, i) => {
    const X = XS[n][i], f = at(X, Y), u = at(X, Y + 4.3), w = n === 4 ? 66 : n === 3 ? 84 : 100;
    if (!id) { if (!clean) s += Art.empty(f[0], f[1], SCENES[p.scene].labels && SCENES[p.scene].labels[i]); return; }
    s += `<rect data-slot="${i}" x="${f[0] - w / 2}" y="${u[1]}" width="${w}" height="${f[1] - u[1] + 8}" fill="transparent"/>`;
    const gh = !o.before.c[id].alive && p.scene !== 'revive', hi = gh ? (p.scene === 'grave' && i ? 1.5 : .5) : 0;
    if (o.say[id]) b += Art.bubble(f[0], Math.max(30, at(X, Y + 4.55 + hi)[1]), o.say[id]);
  });
  return Art.svg(s + (o.fx && o.fx !== 'spark' ? Art.fx(o.fx) : o.fx ? Art.fx('spark') : '') + b, '0 0 320 240', 'class="ov" preserveAspectRatio="xMidYMid slice"');
}
window.A3 = {
  card: n => html({ set: n, empty: 1 }), portrait: id => html({ face: id, set: 'town' }),
  panel: (p, o, i) => html({ p, o, i, live: 1 }) + over(p, o), thumb: (p, o) => html({ p, o, thumb: 1 }),
  define, reel: (p, o) => { const e = o.ev.find(x => x.a), k = e ? p.who.indexOf(e.a) : -1; return html({ p, o, reel: 1, live: 1, fx: k < 0 ? 0 : XS[p.who.length][k] * (e.b && p.who.includes(e.b) ? .45 : 1) }); }, cover: () => html({ cover: 1, set: 'town', live: 1 }),
};
