'use strict';
// 잉크 궤적 — 지워져 가는 스케치북 세계에서, 그린 궤적대로 날아가는 잉크로 싸우는 액션 플랫포머

const T = 32;
const ROWS = 17;
const VIEW_W = 960;
const VIEW_H = ROWS * T;      // 544

const EMPTY = 0, GROUND = 1, BRICK = 2, QBLOCK = 3, USED = 4;
const SOLID = new Set([GROUND, BRICK, QBLOCK, USED]);

const GRAV = 2000, JUMP_V = 760, MAX_FALL = 950;
const UNIT_X = 80, UNIT_Y = 40;   // 그래프 1칸 = 가로 80px, 세로 40px
const BULLET_RANGE = 720;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let scale = 1;

// ---------- 유틸 ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = Math.random;
const ri = (a, b) => a + Math.floor(rng() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function rrect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

// ---------- 소리 ----------
let actx = null;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
function tone(freq, dur, type = 'square', vol = 0.06, slideTo = 0, delay = 0) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
const sfx = {
  jump: () => tone(330, 0.16, 'square', 0.035, 660),
  shoot: () => tone(880, 0.06, 'triangle', 0.025, 440),
  hit: () => tone(240, 0.05, 'square', 0.03, 160),
  coin: () => { tone(988, 0.07, 'square', 0.035); tone(1319, 0.18, 'square', 0.035, 0, 0.07); },
  bump: () => tone(160, 0.08, 'triangle', 0.08),
  stomp: () => tone(500, 0.12, 'square', 0.05, 120),
  kill: () => tone(420, 0.15, 'square', 0.04, 90),
  hurt: () => tone(300, 0.3, 'triangle', 0.08, 80),
  heart: () => [660, 880, 1175].forEach((f, i) => tone(f, 0.12, 'triangle', 0.07, 0, i * 0.07)),
  part: () => [784, 988, 1319, 1568].forEach((f, i) => tone(f, 0.12, 'triangle', 0.06, 0, i * 0.06)),
  boss: () => [110, 104, 98, 92].forEach((f, i) => tone(f, 0.35, 'sawtooth', 0.05, 0, i * 0.3)),
  bossShot: () => tone(200, 0.12, 'sawtooth', 0.025, 400),
  bell: () => { tone(1320, 0.5, 'sine', 0.06); tone(1980, 0.3, 'sine', 0.03); },
  slam: () => tone(70, 0.35, 'sawtooth', 0.08, 40),
  clear: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'square', 0.05, 0, i * 0.12)),
  over: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.08, 0, i * 0.2)),
};

// ---------- 스테이지 테마 ----------
const STAGES = [
  { name: '종이배 항구', sky: ['#8fd8ff', '#e4f7ff'], hills: ['#9fc8e8', '#6fa6d6'], grass: '#4fb3d9', dirt: '#e9dcc0', sun: 'rgba(255,255,230,.85)',
    deco: ['⛵', '~', '✦', '~'], boss: { pats: ['aim', 'hop', 'wave', 'spout', 'dive'], name: '종이 고래', sym: '~', color: '#6ec3ff', dark: '#2f78b8' } },
  { name: '잠든 시계탑', sky: ['#4b3f7a', '#f2a679'], hills: ['#7a5c8f', '#5a4170'], grass: '#c8955a', dirt: '#6b4a3a', sun: 'rgba(255,230,180,.7)',
    deco: ['☾', '✦', '⚙', '✧'], boss: { pats: ['ring', 'aim', 'spiral', 'chime', 'swoop'], name: '태엽 부엉이', sym: '⚙', color: '#d9a35b', dark: '#8a5f2a' } },
  { name: '거꾸로 숲', sky: ['#7fe0c4', '#f0ffe0'], hills: ['#4f9e6b', '#357d52'], grass: '#3fae5a', dirt: '#8a5a34', sun: 'rgba(255,255,220,.7)',
    deco: ['♣', '✿', '♠', '❀'], boss: { pats: ['hop', 'aim', 'roots', 'seeds', 'summon'], name: '뿌리 거인', sym: '♣', color: '#5fbf6a', dark: '#2f7d3a' } },
  { name: '별사탕 사막', sky: ['#ff9fc8', '#ffe6b0'], hills: ['#ffc58a', '#f0a070'], grass: '#ffb0d0', dirt: '#f3c98b', sun: 'rgba(255,250,220,.9)',
    deco: ['✦', '★', '✧', '✶'], boss: { pats: ['ring', 'wave', 'dash', 'freeze', 'sandfall'], name: '모래시계 뱀', sym: '✦', color: '#ffb84d', dark: '#b8741d' } },
  { name: '마지막 페이지', sky: ['#efe9dc', '#d4ccbb'], hills: ['#c9c1b0', '#aaa192'], grass: '#2e2e3a', dirt: '#f6f1e6', sun: 'rgba(40,40,60,.12)',
    deco: ['✎', '✕', '?', '…'], boss: { pats: ['aim', 'erase', 'spiral', 'roots', 'freeze', 'dive', 'chime', 'sandfall', 'swoop', 'seeds'], name: '지우개 왕', sym: '✕', color: '#ff6b9a', dark: '#a3205c' } },
];
const stageOf = (lvl) => STAGES[(lvl - 1) % STAGES.length];
const loopOf = (lvl) => Math.floor((lvl - 1) / STAGES.length);

// ---------- 수식 파츠 ----------
// term: 지금까지의 식에 더함 · wrap: 지금까지의 식 전체를 감쌈(합성) · multi: 탄알 개수
const PARTS = {
  x:      { kind: 'term', label: 'x',       f: t => t,                   desc: '비스듬히 위로 올라가는 직선' },
  negx:   { kind: 'term', label: '−x',      f: t => -t,                  desc: '비스듬히 아래로 내려가는 직선' },
  sin:    { kind: 'term', label: 'sin x',   f: Math.sin,                 desc: '위아래로 출렁이는 물결' },
  cos:    { kind: 'term', label: 'cos x',   f: Math.cos,                 desc: '아래로 먼저 내려가는 물결' },
  sin3:   { kind: 'term', label: 'sin 3x',  f: t => Math.sin(3 * t),     desc: '촘촘하게 떨리는 잔물결' },
  lob:    { kind: 'term', label: '−x²/4',   f: t => -t * t / 4,          desc: '포물선으로 떨어지는 곡선. x와 함께 쓰면 수류탄!' },
  rise:   { kind: 'term', label: 'x²/4',    f: t => t * t / 4,           desc: '점점 가파르게 솟아오르는 곡선' },
  two:    { kind: 'wrap', label: '2·□',     w: v => 2 * v,  fmt: s => `2(${s})`,   desc: '지금까지의 식을 2배로 크게' },
  half:   { kind: 'wrap', label: '½·□',     w: v => v / 2,  fmt: s => `½(${s})`,   desc: '지금까지의 식을 절반으로 납작하게' },
  wsin:   { kind: 'wrap', label: 'sin(□)',  w: Math.sin,    fmt: s => `sin(${s})`, desc: '식 전체를 sin 안에 넣기 — 무엇이든 −1~1 사이 물결로' },
  wsq:    { kind: 'wrap', label: '□²',      w: v => v * v,  fmt: s => `(${s})²`,   desc: '식 전체를 제곱 — 아래로 내려가던 것도 위로' },
  abs:    { kind: 'wrap', label: '|□|',     w: Math.abs,    fmt: s => `|${s}|`,    desc: '절댓값 — 아래로 가는 부분을 위로 튕겨 올림' },
  neg:    { kind: 'wrap', label: '−□',      w: v => -v,     fmt: s => `−(${s})`,   desc: '식 전체를 위아래로 뒤집기' },
  mirror: { kind: 'multi', label: '±',      desc: '위아래로 뒤집은 탄알을 하나 더 쏨 (탄알 피해 ×0.7)' },
  spread: { kind: 'multi', label: '3갈래',  desc: '+½x, −½x 로 벌어지는 탄알 2개를 더 쏨 (탄알 피해 ×0.6)' },
};
const UPGRADES = {
  dmg:    { label: '피해 +1',    desc: '모든 탄알의 피해가 1 늘어나요' },
  rate:   { label: '연사 +25%',  desc: '더 빨리 쏠 수 있어요' },
  slot:   { label: '파츠 슬롯 +1', desc: '수식에 파츠를 하나 더 끼울 수 있어요' },
  heart:  { label: '최대 하트 +1', desc: '최대 하트가 늘고 모두 회복해요' },
  pierce: { label: '관통 +1',    desc: '탄알이 적 하나를 더 뚫고 지나가요' },
  speed:  { label: '탄속 +20%',  desc: '탄알이 더 빨리 날아가요' },
};

function buildWeapon(list) {
  let f = () => 0, s = '0', empty = true, mirror = false, spread = false;
  for (const id of list) {
    const p = PARTS[id];
    if (p.kind === 'term') {
      const g = f, pf = p.f;
      f = empty ? pf : (t => g(t) + pf(t));
      if (empty) s = p.label;
      else s = p.label.startsWith('−') ? `${s} − ${p.label.slice(1)}` : `${s} + ${p.label}`;
      empty = false;
    } else if (p.kind === 'wrap') {
      const g = f, w = p.w;
      f = t => w(g(t));
      s = p.fmt(s);
    } else if (id === 'mirror') mirror = true;
    else if (id === 'spread') spread = true;
  }
  let fns = [{ fn: f, k: 1 }];
  if (spread) fns = [{ fn: f, k: 0.6 }, { fn: t => f(t) + t / 2, k: 0.6 }, { fn: t => f(t) - t / 2, k: 0.6 }];
  if (mirror) fns = fns.flatMap(o => [{ fn: o.fn, k: o.k * 0.7 }, { fn: t => -o.fn(t), k: o.k * 0.7 }]);
  const simple = !/[+−]/.test(s.slice(1)) && !s.includes(' ');
  let text = 'y = ' + (mirror ? (simple ? '±' + s : `±(${s})`) : s);
  if (spread) text += '  ⟨3갈래⟩';
  return { fns: fns.map(o => ({ ...o, f0: o.fn(0) || 0 })), text };
}

// ---------- 레벨 생성 ----------
let L = null;

function genLevel(lvl) {
  rng = mulberry32((Date.now() ^ (lvl * 7919)) >>> 0);
  const loop = loopOf(lvl), diff = lvl + loop * 2;
  const heights = [];
  const coins = [], enemies = [], bricks = [], chests = new Map(), signs = [];
  let h = 13;
  const flat = (n) => { for (let i = 0; i < n; i++) heights.push(h); };

  flat(14);
  if (lvl === 1) {
    signs.push({ col: 2.5, row: h - 4, lines: ['← → 이동', 'Space 점프'] });
    signs.push({ col: 7, row: h - 4, lines: ['X 발사', 'F 궤적 공방'] });
    signs.push({ col: 11.5, row: h - 4, lines: ['★ 블록을 머리로', '쿵! = 궤적 파츠'] });
  }

  const slime = (col) => enemies.push({ type: 'slime', x: col * T, y: h * T - 22, w: 26, h: 22, hp: 2 + loop, vx: (rng() < 0.5 ? -1 : 1) * (55 + diff * 5), phase: rng() * 6 });
  const bat = (col) => enemies.push({ type: 'bat', hx: col * T, x: col * T, y: (h - ri(4, 6)) * T, by: (h - ri(4, 6)) * T, w: 26, h: 18, hp: 2 + loop, phase: rng() * 6, range: ri(40, 90) });
  const turret = (col) => enemies.push({ type: 'turret', x: col * T + 3, y: h * T - 30, w: 26, h: 30, hp: 4 + loop * 2, cd: 1.5 + rng(), phase: 0 });

  const segments = {
    coinsRun() {
      const s = heights.length, n = ri(6, 9); flat(n);
      for (let i = 1; i < n - 1; i++) coins.push({ x: (s + i + 0.5) * T, y: (h - 2) * T + 8 });
    },
    pit() {
      flat(2);
      const w = ri(2, Math.min(4, 2 + Math.floor(diff / 2)));
      const s = heights.length;
      for (let i = 0; i < w; i++) heights.push(-1);
      for (let i = 0; i < w; i++) coins.push({ x: (s + i + 0.5) * T, y: (h - 4) * T });
      flat(3);
    },
    step() { h = clamp(h + pick([-2, -1, 1, 2]), 10, 14); flat(ri(4, 6)); },
    platform() {
      const s = heights.length, n = ri(9, 11); flat(n);
      const px = s + 3, w = ri(3, 4), py = h - 4;
      for (let i = 0; i < w; i++) { bricks.push({ c: px + i, r: py }); coins.push({ x: (px + i + 0.5) * T, y: (py - 1) * T + 8 }); }
    },
    slimes() {
      const s = heights.length, n = ri(9, 12); flat(n);
      const cnt = Math.min(1 + Math.floor(diff / 2), 3);
      for (let i = 0; i < cnt; i++) slime(s + 3 + i * 3);
    },
    bats() {
      const s = heights.length, n = ri(10, 12); flat(n);
      const cnt = Math.min(1 + Math.floor(diff / 3), 3);
      for (let i = 0; i < cnt; i++) bat(s + 4 + i * 3);
    },
    turret() {
      const s = heights.length, n = ri(10, 12); flat(n);
      turret(s + n - 3);
      if (diff >= 3) slime(s + 4);
    },
  };
  const names = lvl === 1 ? ['coinsRun', 'pit', 'step', 'platform', 'slimes', 'bats']
    : ['coinsRun', 'pit', 'step', 'platform', 'slimes', 'bats', 'turret', 'turret'];

  // 궤적 상자: 아래에서 머리로 치면 파츠가 나와요
  function chestSeg() {
    const s = heights.length, n = ri(9, 11);
    flat(n);
    const c = s + Math.floor(n / 2), r = h - 4;
    chests.set(c + ',' + r, { c, r, opened: false });
    if (rng() < 0.6) { bricks.push({ c: c - 1, r }); bricks.push({ c: c + 1, r }); }
    if (diff >= 2) (rng() < 0.5 ? bat : slime)(s + n - 2);
  }

  const chestCount = 2 + (lvl >= 3 ? 1 : 0);
  for (let g = 0; g < chestCount; g++) {
    const k = ri(2, 3) + (lvl > 1 ? 1 : 0);
    for (let i = 0; i < k; i++) segments[pick(names)]();
    chestSeg();
  }
  segments[pick(names)]();
  segments.coinsRun();
  flat(4);

  // 보스 방
  h = 13;
  const a0 = heights.length;
  flat(30);
  const arena = { c0: a0, h, plats: [[a0 + 6, h - 4, 4], [a0 + 20, h - 4, 4], [a0 + 13, h - 7, 4]] };
  for (const [c, r, w] of arena.plats) for (let i = 0; i < w; i++) bricks.push({ c: c + i, r });

  const cols = heights.length;
  const tiles = new Uint8Array(cols * ROWS);
  const set = (c, r, t) => { if (c >= 0 && c < cols && r >= 0 && r < ROWS) tiles[r * cols + c] = t; };
  heights.forEach((hh, c) => { if (hh >= 0) for (let r = hh; r < ROWS; r++) set(c, r, GROUND); });
  bricks.forEach(b => set(b.c, b.r, BRICK));
  chests.forEach(q => set(q.c, q.r, QBLOCK));

  for (const e of enemies) { e.alive = true; e.dead = 0; e.hit = 0; e.max = e.hp; }
  return {
    lvl, cols, tiles, heights, chests, signs, arena,
    coins: coins.map(c => ({ ...c, taken: false, phase: rng() * 6 })),
    enemies,
    spawn: { x: 2 * T + 5, y: heights[2] * T - 28 },
    theme: stageOf(lvl), loop,
  };
}

function tileAt(c, r) {
  if (c < 0 || c >= L.cols) return GROUND;
  if (r < 0 || r >= ROWS) return EMPTY;
  return L.tiles[r * L.cols + c];
}
function setTile(c, r, t) { if (c >= 0 && c < L.cols && r >= 0 && r < ROWS) L.tiles[r * L.cols + c] = t; }
const solid = (c, r) => SOLID.has(tileAt(c, r));
const solidAt = (x, y) => solid(Math.floor(x / T), Math.floor(y / T));

// ---------- 게임 상태 ----------
const G = {
  state: 'title', score: 0, coins: 0, hearts: 5, maxHearts: 5,
  found: 0, kills: 0, time: 0, banner: 0,
  inv: [], equip: [], slots: 3, dmg: 1, rate: 1, pierce: 0, bspeed: 1,
  weapon: buildWeapon([]), forgeReturn: null,
  best: +(localStorage.getItem('inktrail-best') || 0),
};
const P = { x: 0, y: 0, w: 22, h: 28, vx: 0, vy: 0, onGround: false, facing: 1, inv: 0, coyote: 0, jumpBuf: 0, run: 0, squash: 1, cd: 0, recoil: 0 };
let checkpoint = { x: 0, y: 0 };
let camX = 0, shake = 0;
let B = null;                         // 보스
const bullets = [], ebullets = [], particles = [], popups = [], bumps = new Map();

function startLevel(lvl) {
  L = genLevel(lvl);
  P.x = L.spawn.x; P.y = L.spawn.y; P.vx = P.vy = 0; P.inv = 0; P.facing = 1; P.cd = 0;
  checkpoint = { ...L.spawn };
  camX = 0; B = null; warns.length = 0; hazards.length = 0;
  bullets.length = 0; ebullets.length = 0; particles.length = 0; popups.length = 0; bumps.clear();
  G.found = 0; G.kills = 0; G.time = 0; G.banner = 2.8;
  G.state = 'play';
  showOverlay(null);
}
function newGame() {
  Object.assign(G, { score: 0, coins: 0, hearts: 5, maxHearts: 5,
    inv: ['x', 'sin'], equip: [], slots: 3, dmg: 1, rate: 1, pierce: 0, bspeed: 1 });
  G.weapon = buildWeapon(G.equip);
  startLevel(1);
}

// ---------- 입력 ----------
const keys = {};
let jumpPressed = false;
const isJumpKey = (c) => c === 'Space' || c === 'ArrowUp' || c === 'KeyW' || c === 'KeyZ';
addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  audio();
  if (isJumpKey(e.code)) jumpPressed = true;
  if ((e.code === 'KeyP' || e.code === 'Escape') && (G.state === 'play' || G.state === 'pause')) togglePause();
  else if (e.code === 'Escape' && G.state === 'forge') closeForge();
  if (e.code === 'KeyF') {
    if (G.state === 'play' || G.state === 'pause') openForge(G.state === 'pause' ? 'pause' : 'play');
    else if (G.state === 'forge') closeForge();
  }
  if (e.code === 'Enter') {
    if (G.state === 'clear') openReward();
    else if (G.state === 'over') newGame();
    else if (G.state === 'title') newGame();
  }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (G.state === 'play') togglePause(); });
const touch = { left: false, right: false, jump: false, fire: false };
const leftHeld = () => keys.ArrowLeft || keys.KeyA || touch.left;
const rightHeld = () => keys.ArrowRight || keys.KeyD || touch.right;
const jumpHeld = () => keys.Space || keys.ArrowUp || keys.KeyW || keys.KeyZ || touch.jump;
const fireHeld = () => keys.KeyX || keys.KeyJ || keys.KeyK || touch.fire;

function bindTouch(id, k) {
  const el = document.getElementById(id);
  const on = (e) => { e.preventDefault(); audio(); if (k === 'jump' && !touch.jump) jumpPressed = true; touch[k] = true; el.classList.add('on'); };
  const off = (e) => { e.preventDefault(); touch[k] = false; el.classList.remove('on'); };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off);
  el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
}
bindTouch('tLeft', 'left'); bindTouch('tRight', 'right'); bindTouch('tJump', 'jump'); bindTouch('tFire', 'fire');
if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
  document.body.classList.add('touch');
  document.getElementById('tPause').style.display = 'block';
}
document.getElementById('tPause').addEventListener('click', () => { if (G.state === 'play' || G.state === 'pause') togglePause(); });

// ---------- 오버레이 ----------
const overlays = ['title', 'clear', 'over', 'pause', 'reward', 'forge'].reduce((o, id) => (o[id] = document.getElementById(id), o), {});
function showOverlay(id) { for (const k in overlays) overlays[k].classList.toggle('show', k === id); }
function updateBest() {
  if (G.score > G.best) { G.best = G.score; localStorage.setItem('inktrail-best', G.best); }
  document.getElementById('best').textContent = G.best ? `최고 점수: ${G.best}` : '';
}
updateBest();
document.getElementById('startBtn').addEventListener('click', () => { audio(); newGame(); });
document.getElementById('nextBtn').addEventListener('click', openReward);
document.getElementById('retryBtn').addEventListener('click', () => newGame());
document.getElementById('homeBtn').addEventListener('click', goHome);
document.getElementById('resumeBtn').addEventListener('click', togglePause);
document.getElementById('quitBtn').addEventListener('click', goHome);
document.getElementById('forgeBtn').addEventListener('click', () => openForge('pause'));
document.getElementById('forgeDone').addEventListener('click', closeForge);
function goHome() { updateBest(); G.state = 'title'; showOverlay('title'); }
function togglePause() {
  if (G.state === 'play') { G.state = 'pause'; showOverlay('pause'); }
  else if (G.state === 'pause') { G.state = 'play'; showOverlay(null); }
}

// --- 보상 (로그라이크) ---
function rollRewards() {
  const out = [];
  const partIds = Object.keys(PARTS).filter(id => id !== 'x');
  const upIds = Object.keys(UPGRADES).filter(id => !(id === 'slot' && G.slots >= 6));
  const used = new Set();
  while (out.length < 3) {
    const isPart = Math.random() < 0.6;
    const id = isPart ? partIds[Math.floor(Math.random() * partIds.length)] : upIds[Math.floor(Math.random() * upIds.length)];
    const key = (isPart ? 'p:' : 'u:') + id;
    if (used.has(key)) continue;
    used.add(key); out.push({ isPart, id });
  }
  return out;
}
function openReward() {
  if (G.state !== 'clear') return;
  G.state = 'reward';
  const box = document.getElementById('cards'); box.innerHTML = '';
  for (const r of rollRewards()) {
    const b = document.createElement('button');
    b.className = 'card' + (r.isPart ? '' : ' up');
    if (r.isPart) {
      const p = PARTS[r.id];
      const kind = p.kind === 'term' ? '궤적 파츠 · 항' : p.kind === 'wrap' ? '궤적 파츠 · 합성' : '궤적 파츠 · 탄알 수';
      b.innerHTML = `<span class="k">${kind}</span><span class="big">${p.label}</span><span class="d">${p.desc}</span>`;
    } else {
      const u = UPGRADES[r.id];
      b.innerHTML = `<span class="k">강화</span><span class="big" style="font-style:normal;font-family:inherit;font-size:22px">${u.label}</span><span class="d">${u.desc}</span>`;
    }
    b.addEventListener('click', () => { takeReward(r); openForge('next'); });
    box.appendChild(b);
  }
  showOverlay('reward');
}
function takeReward(r) {
  sfx.part();
  if (r.isPart) { G.inv.push(r.id); return; }
  switch (r.id) {
    case 'dmg': G.dmg += 1; break;
    case 'rate': G.rate *= 1.25; break;
    case 'slot': G.slots = Math.min(6, G.slots + 1); break;
    case 'heart': G.maxHearts += 1; G.hearts = G.maxHearts; break;
    case 'pierce': G.pierce += 1; break;
    case 'speed': G.bspeed *= 1.2; break;
  }
}

// --- 궤적 공방 ---
function openForge(ret) {
  G.forgeReturn = ret;
  G.state = 'forge';
  document.getElementById('forgeDone').textContent = ret === 'next' ? `스테이지 ${L.lvl + 1} 출발 ▶` : '완료';
  renderForge();
  showOverlay('forge');
}
function closeForge() {
  G.weapon = buildWeapon(G.equip);
  if (G.forgeReturn === 'next') { G.hearts = Math.min(G.maxHearts, G.hearts + 1); startLevel(L.lvl + 1); }
  else if (G.forgeReturn === 'pause') { G.state = 'pause'; showOverlay('pause'); }
  else { G.state = 'play'; showOverlay(null); }
}
function chip(id, eq) {
  const p = PARTS[id];
  const b = document.createElement('button');
  b.className = 'chip' + (p.kind === 'wrap' ? ' wrap' : p.kind === 'multi' ? ' multi' : '') + (eq ? ' eq' : '');
  b.textContent = p.label; b.title = p.desc;
  return b;
}
function renderForge() {
  G.weapon = buildWeapon(G.equip);
  document.getElementById('formula').textContent = G.weapon.text;
  document.getElementById('slotLab').textContent = `장착 ${G.equip.length}/${G.slots}`;
  const eqBox = document.getElementById('equipped'), invBox = document.getElementById('inventory');
  eqBox.innerHTML = ''; invBox.innerHTML = '';
  G.equip.forEach((id, i) => {
    const b = chip(id, true);
    b.addEventListener('click', () => { G.inv.push(G.equip.splice(i, 1)[0]); renderForge(); });
    eqBox.appendChild(b);
  });
  if (!G.equip.length) eqBox.innerHTML = '<span class="none">비어 있음 — y = 0 (똑바로 날아가요)</span>';
  const order = { term: 0, wrap: 1, multi: 2 };
  const inv = G.inv.map((id, i) => ({ id, i })).sort((a, b) => order[PARTS[a.id].kind] - order[PARTS[b.id].kind] || a.id.localeCompare(b.id));
  inv.forEach(({ id, i }) => {
    const b = chip(id, false);
    if (G.equip.length >= G.slots) b.style.opacity = 0.45;
    b.addEventListener('click', () => {
      if (G.equip.length >= G.slots) return;
      G.equip.push(G.inv.splice(i, 1)[0]); sfx.coin(); renderForge();
    });
    invBox.appendChild(b);
  });
  if (!G.inv.length) invBox.innerHTML = '<span class="none">없음 — ★ 상자를 치거나 보스를 잡아 모아요</span>';
  drawPreview();
}
function drawPreview() {
  const cv = document.getElementById('preview'), c = cv.getContext('2d');
  const W = cv.width, H = cv.height, ox = 40, oy = H / 2;
  const k = (W - ox - 10) / BULLET_RANGE;           // 화면 px → 미리보기 px
  c.clearRect(0, 0, W, H);
  c.fillStyle = '#fffaf0'; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(80,120,200,.18)'; c.lineWidth = 1;
  for (let gx = 0; gx <= BULLET_RANGE; gx += UNIT_X) { c.beginPath(); c.moveTo(ox + gx * k, 0); c.lineTo(ox + gx * k, H); c.stroke(); }
  for (let gy = -6; gy <= 6; gy++) { c.beginPath(); c.moveTo(0, oy - gy * UNIT_Y * k); c.lineTo(W, oy - gy * UNIT_Y * k); c.stroke(); }
  c.strokeStyle = 'rgba(42,36,64,.55)'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(0, oy); c.lineTo(W, oy); c.moveTo(ox, 0); c.lineTo(ox, H); c.stroke();
  c.fillStyle = 'rgba(42,36,64,.7)'; c.font = 'italic 13px serif'; c.fillText('x', W - 14, oy - 6); c.fillText('y', ox + 6, 14);
  // 캐릭터 표시
  c.fillStyle = '#2d2f8a'; c.beginPath(); c.arc(ox - 21, oy + 2, 9, 0, Math.PI * 2); c.moveTo(ox - 21, oy - 16); c.lineTo(ox - 29, oy); c.lineTo(ox - 13, oy); c.fill();
  const colors = BULLET_COLORS;
  G.weapon.fns.forEach((o, i) => {
    c.strokeStyle = colors[i % colors.length]; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath();
    let started = false;
    for (let s = 0; s <= BULLET_RANGE; s += 3) {
      const v = o.fn(s / UNIT_X) - o.f0;
      const px = ox + s * k, py = oy - v * UNIT_Y * k;
      if (!isFinite(py) || py < -50 || py > H + 50) { if (started) break; continue; }
      if (!started) { c.moveTo(px, py); started = true; } else c.lineTo(px, py);
    }
    c.stroke();
  });
}

function levelClear() {
  G.state = 'clear';
  const bonus = 300 + L.lvl * 100;
  G.score += bonus;
  sfx.clear();
  document.getElementById('clearTitle').textContent = `${String(L.lvl).padStart(2, '0')} ${L.theme.name} 돌파!`;
  document.getElementById('clearStats').innerHTML =
    `${L.theme.boss.name} 격파 · 쓰러뜨린 적 <b>${G.kills}</b><br>` +
    `찾은 궤적 상자 <b>${G.found}</b> · 모은 코인 <b>${G.coins}</b><br>` +
    `걸린 시간 <b>${G.time.toFixed(1)}초</b> · 보너스 <b>+${bonus}</b> · 점수 <b>${G.score}</b>`;
  updateBest();
  setTimeout(() => { if (G.state === 'clear') showOverlay('clear'); }, 1600);
}
function gameOver() {
  G.state = 'over';
  sfx.over();
  document.getElementById('overStats').innerHTML =
    `스테이지 <b>${L.lvl}</b> ${L.theme.name} · 점수 <b>${G.score}</b><br>무기: <i>${G.weapon.text}</i><br>괜찮아요, 다시 해 봐요!`;
  updateBest();
  setTimeout(() => showOverlay('over'), 700);
}

// ---------- 이펙트 ----------
function burst(x, y, color, n = 12, speed = 220) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, t: 0.5 + Math.random() * 0.4, color, size: 3 + Math.random() * 4 });
  }
}
function popup(text, x, y, color = '#fff', size = 22) { popups.push({ text, x, y, t: 1.3, color, size }); }

// ---------- 플레이어 ----------
function hurt(dir = 0, force = false) {
  if (G.state !== 'play') return;
  if (P.inv > 0 && !force) return;
  G.hearts--; P.inv = 1.4; shake = 0.3;
  sfx.hurt();
  if (dir) { P.vx = dir * 260; P.vy = -380; }
  if (G.hearts <= 0) { G.hearts = 0; gameOver(); }
}

function bump(c, r) {
  const t = tileAt(c, r);
  const key = c + ',' + r;
  bumps.set(key, 0.18);
  if (t !== QBLOCK) { sfx.bump(); return; }
  const ch = L.chests.get(key);
  const bx = (c + 0.5) * T, by = r * T;
  setTile(c, r, USED);
  ch.opened = true;
  G.found++;
  G.score += 100;
  checkpoint = { x: P.x, y: P.y };
  const ids = Object.keys(PARTS);
  const got = ids[Math.floor(Math.random() * ids.length)];
  G.inv.push(got);
  sfx.part();
  burst(bx, by, '#ffd23f', 18); burst(bx, by, '#9fe0ff', 10);
  popup(`궤적 파츠 획득! ${PARTS[got].label}`, bx, by - 24, '#9fe0ff', 22);
  if (G.found === 1 && L.lvl === 1) popup('F 키로 장착해 보세요', bx, by - 54, '#fff', 18);
}

function collideX() {
  const top = Math.floor(P.y / T), bot = Math.floor((P.y + P.h - 0.01) / T);
  if (P.vx > 0) {
    const c = Math.floor((P.x + P.w) / T);
    for (let r = top; r <= bot; r++) if (solid(c, r)) { P.x = c * T - P.w - 0.01; P.vx = 0; return; }
  } else if (P.vx < 0) {
    const c = Math.floor(P.x / T);
    for (let r = top; r <= bot; r++) if (solid(c, r)) { P.x = (c + 1) * T + 0.01; P.vx = 0; return; }
  }
}
function collideY() {
  const l = Math.floor(P.x / T), r = Math.floor((P.x + P.w - 0.01) / T);
  const wasGround = P.onGround;
  P.onGround = false;
  if (P.vy >= 0) {
    const row = Math.floor((P.y + P.h) / T);
    for (let c = l; c <= r; c++) if (solid(c, row)) {
      P.y = row * T - P.h;
      if (!wasGround && P.vy > 300) P.squash = 0.75;
      P.vy = 0; P.onGround = true; return;
    }
  } else {
    const row = Math.floor(P.y / T);
    const hits = [];
    for (let c = l; c <= r; c++) if (solid(c, row)) hits.push(c);
    if (hits.length) {
      P.y = (row + 1) * T; P.vy = 0;
      const cx = P.x + P.w / 2;
      hits.sort((a, b) => Math.abs((a + 0.5) * T - cx) - Math.abs((b + 0.5) * T - cx));
      bump(hits[0], row);
    }
  }
}

function shoot() {
  const ox = P.x + P.w / 2 + P.facing * 12, oy = P.y + 13;
  for (const o of G.weapon.fns) {
    bullets.push({ ox, oy, dir: P.facing, s: 0, fn: o.fn, f0: o.f0, x: ox, y: oy, dmg: G.dmg * o.k, pierce: G.pierce, hits: new Set(), trail: [] });
  }
  P.cd = 0.28 / G.rate;
  P.recoil = 0.08;
  sfx.shoot();
}

// ---------- 업데이트 ----------
function update(dt) {
  G.time += dt;
  G.banner = Math.max(0, G.banner - dt);
  const accel = P.onGround ? 1900 : 1300, maxV = 240;
  const L_ = leftHeld(), R_ = rightHeld();
  if (L_ && !R_) { P.vx -= accel * dt; P.facing = -1; }
  else if (R_ && !L_) { P.vx += accel * dt; P.facing = 1; }
  else {
    const f = (P.onGround ? 1800 : 500) * dt;
    P.vx = Math.abs(P.vx) <= f ? 0 : P.vx - Math.sign(P.vx) * f;
  }
  P.vx = clamp(P.vx, -maxV, maxV);

  if (jumpPressed) { P.jumpBuf = 0.13; jumpPressed = false; }
  P.jumpBuf -= dt;
  P.coyote = P.onGround ? 0.1 : P.coyote - dt;
  if (P.jumpBuf > 0 && P.coyote > 0) {
    P.vy = -JUMP_V; P.jumpBuf = 0; P.coyote = 0; P.onGround = false; P.squash = 1.25;
    sfx.jump();
  }
  let g = GRAV;
  if (P.vy < 0 && !jumpHeld()) g *= 2.6;
  P.vy = Math.min(P.vy + g * dt, MAX_FALL);

  P.x += P.vx * dt; collideX();
  P.y += P.vy * dt; collideY();
  if (P.y < 0) { P.y = 0; if (P.vy < 0) P.vy = 0; }
  P.inv = Math.max(0, P.inv - dt);
  P.cd -= dt; P.recoil = Math.max(0, P.recoil - dt);
  P.squash += (1 - P.squash) * Math.min(1, dt * 12);
  if (P.onGround && Math.abs(P.vx) > 10) P.run += dt * Math.abs(P.vx) / 18;
  if (fireHeld() && P.cd <= 0) shoot();

  if (P.y > VIEW_H + 60) {
    hurt(0, true);
    if (G.state === 'play') {
      P.x = checkpoint.x; P.y = checkpoint.y; P.vx = P.vy = 0;
      popup('조심!', P.x, P.y - 20, '#ffb0b0');
    }
  }

  updateBullets(dt);
  updateEnemies(dt);
  updateEnemyBullets(dt);

  // 코인
  const pcx = P.x + P.w / 2, pcy = P.y + P.h / 2;
  for (const c of L.coins) {
    if (c.taken) continue;
    c.phase += dt * 5;
    if (Math.abs(c.x - pcx) < 20 && Math.abs(c.y - pcy) < 24) {
      c.taken = true; G.coins++; G.score += 10; sfx.coin();
      burst(c.x, c.y, '#ffd23f', 6, 120);
      if (G.coins % 20 === 0) {
        if (G.hearts < G.maxHearts) { G.hearts++; sfx.heart(); popup('하트 +1 ♥', c.x, c.y - 20, '#ff7aa8', 24); }
        else { G.score += 100; popup('코인 20개! +100', c.x, c.y - 20, '#ffe566'); }
      }
    }
  }


  // 보스 방 입장
  const A = L.arena;
  if (!B && P.x > (A.c0 + 2) * T) {
    for (let r = 0; r < A.h; r++) setTile(A.c0 - 1, r, BRICK);
    spawnBoss();
  }
  if (B) { updateBoss(dt); updateHazards(dt); }
}

function updateBullets(dt) {
  const speed = 520 * G.bspeed;
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.trail.push(b.x, b.y); if (b.trail.length > 12) b.trail.splice(0, 2);
    b.s += speed * dt;
    const v = b.fn(b.s / UNIT_X) - b.f0;
    b.x = b.ox + b.dir * b.s;
    b.y = b.oy - v * UNIT_Y;
    let dead = !isFinite(b.y) || b.s > BULLET_RANGE || b.y < -80 || b.y > VIEW_H + 40;
    if (!dead && b.y >= 0 && solidAt(b.x, b.y)) { dead = true; burst(b.x, b.y, '#fff3b0', 4, 80); }
    if (!dead) {
      for (const e of L.enemies) {
        if (!e.alive || b.hits.has(e)) continue;
        if (b.x > e.x - 5 && b.x < e.x + e.w + 5 && b.y > e.y - 5 && b.y < e.y + e.h + 5) {
          damageEnemy(e, b.dmg, b.dir);
          b.hits.add(e);
          if (b.pierce-- <= 0) { dead = true; break; }
        }
      }
    }
    if (!dead && B && B.hp > 0 && B.sink < 0.4 && !b.hits.has(B) && b.x > B.x && b.x < B.x + B.w && b.y > B.y && b.y < B.y + B.h) {
      B.hp -= b.dmg; B.hit = 0.08; b.hits.add(B); sfx.hit();
      burst(b.x, b.y, '#ffffff', 4, 120);
      popups.push({ text: String(Math.round(b.dmg * 10) / 10), x: b.x, y: b.y - 10, t: 0.6, color: '#ffe566', size: 16 });
      if (B.hp <= 0) bossDie();
      if (b.pierce-- <= 0) dead = true;
    }
    if (dead) bullets.splice(i, 1);
  }
}

function damageEnemy(e, dmg, dir) {
  e.hp -= dmg; e.hit = 0.1;
  if (e.type === 'slime') e.x += dir * 4;
  sfx.hit();
  if (e.hp <= 0) killEnemy(e, 60);
}
function killEnemy(e, pts) {
  e.alive = false; e.dead = 0.5;
  G.score += pts; G.kills++;
  sfx.kill();
  const color = e.type === 'bat' ? '#5f7bd6' : e.type === 'turret' ? '#ff7aa8' : '#b78cff';
  burst(e.x + e.w / 2, e.y + e.h / 2, color, 12, 170);
  popup('+' + pts, e.x + e.w / 2, e.y - 10, '#e3d1ff');
  if (Math.random() < 0.35) L.coins.push({ x: e.x + e.w / 2, y: e.y + e.h / 2 - 6, taken: false, phase: 0 });
}

function updateEnemies(dt) {
  for (const e of L.enemies) {
    if (!e.alive) { e.dead -= dt; continue; }
    if (Math.abs(e.x - P.x) > VIEW_W * 1.1) continue;
    e.hit = Math.max(0, e.hit - dt);
    e.phase += dt * 8;
    if (e.type === 'slime') {
      e.x += e.vx * dt;
      const front = e.vx > 0 ? Math.floor((e.x + e.w) / T) : Math.floor(e.x / T);
      const bodyRow = Math.floor((e.y + e.h - 1) / T), feetRow = Math.floor((e.y + e.h + 1) / T);
      if (solid(front, bodyRow) || !solid(front, feetRow)) {
        e.vx = -e.vx;
        e.x = e.vx > 0 ? (front + 1) * T + 0.5 : front * T - e.w - 0.5;
      }
    } else if (e.type === 'bat') {
      e.x = e.hx + Math.sin(e.phase * 0.18) * e.range;
      e.y = e.by + Math.sin(e.phase * 0.5) * 22;
    } else if (e.type === 'turret') {
      e.cd -= dt;
      const dx = P.x + P.w / 2 - (e.x + e.w / 2), dy = P.y + P.h / 2 - (e.y + 8);
      e.aim = Math.atan2(dy, dx);
      if (e.cd <= 0 && Math.abs(dx) < 460) {
        const sp = 170 + L.loop * 30;
        ebullets.push({ x: e.x + e.w / 2 + Math.cos(e.aim) * 14, y: e.y + 8 + Math.sin(e.aim) * 14, vx: Math.cos(e.aim) * sp, vy: Math.sin(e.aim) * sp, r: 7, life: 4, color: '#ff5a8a' });
        e.cd = 2.2 - Math.min(0.8, L.lvl * 0.1);
        sfx.bossShot();
      }
    }
    // 플레이어 충돌
    if (G.state === 'play' && P.x < e.x + e.w && P.x + P.w > e.x && P.y < e.y + e.h && P.y + P.h > e.y) {
      if (P.vy > 0 && P.y + P.h - e.y < 16) {
        P.vy = jumpHeld() ? -JUMP_V * 0.85 : -JUMP_V * 0.55;
        sfx.stomp();
        killEnemy(e, 50);
      } else if (P.inv <= 0) {
        hurt(P.x + P.w / 2 < e.x + e.w / 2 ? -1 : 1);
      }
    }
  }
}

function updateEnemyBullets(dt) {
  for (let i = ebullets.length - 1; i >= 0; i--) {
    const b = ebullets[i];
    b.life -= dt;
    if (b.wave) {
      b.wave.d += Math.abs(b.vx) * dt;
      b.x += b.vx * dt;
      b.y = b.wave.y0 + Math.sin(b.wave.d * b.wave.k) * b.wave.amp;
    } else {
      if (b.freeze) {
        b.age += dt;
        const fz = b.freeze;
        if (!b.held && b.age >= fz.stop) { b.held = true; b.vx = b.vy = 0; b.color = '#ffffff'; }
        if (b.held && b.age >= fz.stop + fz.hold) {
          const a = Math.atan2(P.y + P.h / 2 - b.y, P.x + P.w / 2 - b.x);
          b.vx = Math.cos(a) * fz.sp; b.vy = Math.sin(a) * fz.sp; b.freeze = null; b.color = '#ffb84d';
        }
      }
      b.vy += (b.g || 0) * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
    }
    let dead = b.life <= 0 || b.x < camX - 60 || b.x > camX + VIEW_W + 60 || b.y > VIEW_H + 30 || b.y < -200;
    if (!dead && !b.ghost && b.y > 0 && solidAt(b.x, b.y)) dead = true;
    if (!dead && G.state === 'play') {
      const nx = clamp(b.x, P.x, P.x + P.w), ny = clamp(b.y, P.y, P.y + P.h);
      if ((b.x - nx) ** 2 + (b.y - ny) ** 2 < (b.r - 2) ** 2) {
        if (P.inv <= 0) { hurt(b.vx > 0 ? 1 : -1); dead = true; }
      }
    }
    if (dead) {
      ebullets.splice(i, 1);
      if (b.split && b.life > 0) {           // 씨앗 폭탄: 터지면서 작은 탄으로 갈라짐
        burst(b.x, b.y, '#7ee08a', 8, 150);
        for (let k = 0; k < b.split; k++) {
          const a = -Math.PI * (0.1 + (0.8 * k) / (b.split - 1));
          ebullets.push({ x: b.x, y: b.y - 6, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230, g: 350, r: 6, life: 3, color: '#7ee08a', age: 0 });
        }
      }
    }
  }
}

// ---------- 보스 ----------
// 경고(텔레그래프) → 실제 공격. 경고는 빨갛게 깜빡이고, 시간이 지나면 onFire 가 실행돼요.
const warns = [], hazards = [];
function warn(r, dur, onFire, kind = 'rect') { warns.push({ ...r, t: dur, dur, onFire, kind }); }
function hazard(r, dur, kind) { hazards.push({ ...r, t: dur, dur, kind }); }
function updateHazards(dt) {
  for (let i = warns.length - 1; i >= 0; i--) {
    const w = warns[i]; w.t -= dt;
    if (w.t <= 0) { warns.splice(i, 1); if (B && B.hp > 0 && w.onFire) w.onFire(); }
  }
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i]; h.t -= dt;
    if (h.t <= 0) { hazards.splice(i, 1); continue; }
    if (G.state === 'play' && P.x + 3 < h.x + h.w && P.x + P.w - 3 > h.x && P.y + 3 < h.y + h.h && P.y + P.h - 2 > h.y)
      hurt(P.x + P.w / 2 < h.x + h.w / 2 ? -1 : 1);
  }
}

function spawnBoss() {
  const A = L.arena, th = L.theme.boss;
  const hp = Math.round((40 + L.lvl * 18) * (1 + L.loop * 0.6));
  B = { x: (A.c0 + 23) * T, y: -120, w: 84, h: 84, hp, max: hp, vx: 0, vy: 0, onGround: false,
    state: 'intro', timer: 2.0, timer2: 0, sub: 0, hops: 0, air: false, hit: 0, face: -1, ground: A.h * T, th, t: 0, dead: 0,
    spin: 0, sink: 0, fly: false, last: null, enraged: false, count: 0, shakeX: 0 };
  warns.length = 0; hazards.length = 0;
  sfx.boss();
  shake = 0.4;
  popup('보스 등장!', P.x + 200, 160, '#ff8080', 30);
}
function bfire(x, y, ang, sp, opt = {}) {
  ebullets.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: opt.r || 8, life: opt.life || 6,
    color: opt.color || B.th.color, g: opt.g || 0, wave: opt.wave || null, ghost: opt.ghost, split: opt.split, freeze: opt.freeze, age: 0 });
}

function updateBoss(dt) {
  B.t += dt;
  if (B.hp <= 0) {
    B.dead += dt;
    B.sink = Math.max(0, B.sink - dt * 3);
    if (Math.random() < 0.5) burst(B.x + Math.random() * B.w, B.y + Math.random() * B.h, Math.random() < 0.5 ? B.th.color : '#ffd23f', 3, 200);
    return;
  }
  B.hit = Math.max(0, B.hit - dt);
  const A = L.arena;
  const left = (A.c0 + 0.5) * T, right = (L.cols - 1) * T - B.w;
  const phase2 = B.hp < B.max / 2;
  let cx = B.x + B.w / 2, cy = B.y + B.h / 2;
  const pcx = P.x + P.w / 2, pcy = P.y + P.h / 2;

  // 분노 페이즈 진입
  if (phase2 && !B.enraged) {
    B.enraged = true; shake = 0.6; sfx.boss();
    popup(`${B.th.name} 분노!`, cx, B.y - 40, '#ff5a5a', 30);
    for (let i = 0; i < 16; i++) bfire(cx, cy, (i / 16) * Math.PI * 2, 190, { color: '#ff5a5a' });
  }
  if (B.state !== 'dash') B.face = pcx < cx ? -1 : 1;

  // 물리
  if (!B.fly) B.vy = Math.min(B.vy + GRAV * 0.9 * dt, 1200);
  B.y += B.vy * dt;
  B.x += B.vx * dt;
  if (B.x < left || B.x > right) { B.x = clamp(B.x, left, right); if (B.state === 'dash' && B.sub === 2) B.wallHit = true; }
  if (B.fly && B.y < 16) { B.y = 16; if (B.vy < 0) B.vy = 0; }
  if (B.y + B.h >= B.ground) {
    if (B.fly) { B.fly = false; B.air = true; }
    if (B.air) {
      B.air = false; shake = 0.35; sfx.slam();
      const gx = B.x + B.w / 2;
      for (const d of [-1, 1]) bfire(gx + d * 40, B.ground - 10, d > 0 ? 0 : Math.PI, 260 + L.lvl * 10, { r: 10, ghost: true });
      burst(gx, B.ground, '#ffffff', 14, 200);
      B.vx = 0;
    }
    B.y = B.ground - B.h; B.vy = 0; B.onGround = true;
  } else B.onGround = false;
  cx = B.x + B.w / 2; cy = B.y + B.h / 2;

  // 몸통 충돌 (땅속에 숨었을 땐 없음)
  if (B.sink < 0.4 && G.state === 'play' && P.x < B.x + B.w - 6 && P.x + P.w > B.x + 6 && P.y < B.y + B.h && P.y + P.h > B.y + 8)
    hurt(pcx < cx ? -1 : 1);

  const sp = 1 + L.loop * 0.2 + (phase2 ? 0.25 : 0);
  B.shakeX = 0;
  B.timer -= dt;
  switch (B.state) {
    case 'intro':
      if (B.timer <= 0) { B.state = 'idle'; B.timer = 0.8; }
      break;

    case 'idle':
      if (B.onGround) B.vx = B.face * 45;
      if (B.timer <= 0) {
        B.vx = 0;
        const list = B.th.pats.filter(p => p !== B.last);
        B.state = B.last = pick(list);
        B.sub = 0; B.timer = 0.3; B.count = 0;
        B.hops = phase2 ? 3 : 2;
      }
      break;

    // ===== 공통 =====
    case 'hop':
      if (B.onGround && !B.air && B.timer <= 0) {
        if (B.hops-- <= 0) { endPattern(); break; }
        B.vy = -820; B.air = true; B.onGround = false;
        B.vx = clamp((pcx - cx) * 1.0, -340, 340);
        B.timer = 0.25;
      }
      break;
    case 'ring':
      if (B.timer <= 0) {
        const n = 10 + Math.min(10, L.lvl * 2);
        const off = B.sub * 0.3;
        for (let i = 0; i < n; i++) bfire(cx, cy, off + (i / n) * Math.PI * 2, 150 * sp);
        sfx.bossShot();
        B.sub++; B.timer = 0.6 / sp;
        if (B.sub >= (phase2 ? 3 : 2)) endPattern();
      }
      break;
    case 'aim':
      if (B.timer <= 0) {
        const a = Math.atan2(pcy - cy, pcx - cx);
        const n = phase2 ? 5 : 3;
        for (let i = 0; i < n; i++) bfire(cx, cy, a + (i - (n - 1) / 2) * 0.2, 240 * sp);
        sfx.bossShot();
        B.sub++; B.timer = 0.4 / sp;
        if (B.sub >= 3) endPattern();
      }
      break;
    case 'wave':
      if (B.timer <= 0) {
        const amp = 50 + (B.sub % 3) * 20;
        ebullets.push({ x: cx, y: cy, vx: B.face * 200 * sp, vy: 0, r: 8, life: 6, color: '#9fe0ff', age: 0,
          wave: { y0: B.ground - 70 - (B.sub % 2) * 60, amp, k: 0.022, d: B.sub * 9 } });
        sfx.bossShot();
        B.sub++; B.timer = 0.16;
        if (B.sub >= (phase2 ? 14 : 10)) endPattern();
      }
      break;

    // ===== 종이 고래: 물기둥 · 잠수 =====
    case 'spout':
      if (B.timer <= 0) {
        if (B.sub === 0) { sfx.bossShot(); burst(cx, B.y, '#bfe9ff', 10, 200); }
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.5;
        bfire(cx, B.y + 6, a, 380 + Math.random() * 220, { g: 650, color: '#9fe0ff', r: 7, life: 5 });
        B.sub++; B.timer = phase2 ? 0.055 : 0.085;
        if (B.sub >= (phase2 ? 30 : 20)) endPattern();
      }
      break;
    case 'dive':
      B.vx = 0;
      if (B.sub === 0) {
        B.sink = Math.min(1, B.sink + dt * 2.2);
        if (Math.random() < 0.4) burst(cx + (Math.random() - 0.5) * B.w, B.ground, '#bfe9ff', 2, 120);
        if (B.sink >= 1) {
          B.sub = 1;
          B.target = clamp(pcx - B.w / 2, left, right);
          const d = phase2 ? 0.6 : 0.85;
          warn({ x: B.target, y: B.ground - 16, w: B.w, h: 16 }, d, null);
          B.timer = d;
        }
      } else if (B.sub === 1) {
        B.x = B.target;
        if (B.timer <= 0) {
          B.sink = 0; B.vy = -900; B.air = true; B.onGround = false; B.sub = 2;
          shake = 0.3; sfx.slam();
          const n = phase2 ? 9 : 7;
          for (let i = 0; i < n; i++) bfire(B.x + B.w / 2, B.ground - 30, -Math.PI / 2 + (i - (n - 1) / 2) * 0.28, 320, { g: 300, color: '#9fe0ff' });
          burst(B.x + B.w / 2, B.ground, '#bfe9ff', 24, 300);
        }
      } else if (B.onGround && !B.air) {
        if (phase2 && B.count++ < 1) B.sub = 0; else endPattern();
      }
      break;

    // ===== 태엽 부엉이: 태엽 나선 · 종소리 광선 · 급강하 =====
    case 'spiral':
      if (B.sub === 0) { B.sub = 1; B.timer2 = phase2 ? 3.2 : 2.4; B.spin = Math.atan2(pcy - cy, pcx - cx); }
      B.timer2 -= dt;
      if (B.timer <= 0) {
        const arms = phase2 ? 4 : 3;
        for (let k = 0; k < arms; k++) bfire(cx, cy, B.spin + (k * 2 * Math.PI) / arms, 165 * sp, { color: '#ffe08a', r: 7, ghost: true });
        B.spin += 0.21 * B.face; B.timer = 0.085;
        if (B.count++ % 6 === 0) sfx.bossShot();
      }
      if (B.timer2 <= 0) endPattern();
      break;
    case 'chime':
      // 가로 광선: 낮음(점프로 피함) · 중간(가만히 서서 피함) · 높음(발판에서 내려와 피함)
      if (B.timer <= 0) {
        if (B.sub >= (phase2 ? 6 : 4)) { endPattern(); break; }
        const bands = [{ y: B.ground - 22, h: 16 }, { y: B.ground - 66, h: 16 }, { y: B.ground - 172, h: 20 }];
        const k = B.sub === 0 ? 0 : pick([0, 1, 2].filter(i => i !== B.lastBand));
        B.lastBand = k;
        const r = { x: A.c0 * T, y: bands[k].y, w: (L.cols - A.c0) * T, h: bands[k].h };
        warn(r, 0.75, () => { hazard(r, 0.35, 'beam'); sfx.bell(); }, 'band');
        B.sub++; B.timer = phase2 ? 0.62 : 0.78;
      }
      break;
    case 'swoop':
      if (B.sub === 0) { B.fly = true; B.vy = -650; B.vx = 0; B.sub = 1; }
      else if (B.sub === 1) { if (B.y <= 40) { B.vy = 0; B.sub = 2; B.timer = phase2 ? 0.5 : 0.75; } }
      else if (B.sub === 2) {
        B.vx = clamp((pcx - cx) * 2.5, -320, 320); B.vy = 0;
        B.shakeX = (Math.random() - 0.5) * 4;
        if (B.timer <= 0) {
          const tx = pcx - cx, ty = B.ground - (B.y + B.h) + 10, d = Math.hypot(tx, ty) || 1;
          B.vx = (tx / d) * 760 * sp; B.vy = (ty / d) * 760 * sp; B.sub = 3;
          warn({ x: clamp(pcx - B.w / 2, left, right), y: B.ground - 12, w: B.w, h: 12 }, 0.3, null);
        }
      } else if (B.sub === 3 && B.onGround && !B.fly) {
        if (phase2 && B.count++ < 1) B.sub = 0; else endPattern();
      }
      break;

    // ===== 뿌리 거인: 뿌리 물결 · 씨앗 폭탄 · 부하 =====
    case 'roots':
      if (B.sub === 0) {
        rootLine(cx + B.face * 70, B.face, 0.55);
        if (phase2) rootLine(B.face > 0 ? (L.cols - 1) * T - 30 : (A.c0 + 1) * T + 30, -B.face, 1.4);
        sfx.slam();
        B.sub = 1; B.timer = phase2 ? 3.0 : 2.1;
      } else if (B.timer <= 0) endPattern();
      break;
    case 'seeds':
      if (B.timer <= 0) {
        const n = phase2 ? 5 : 3;
        for (let i = 0; i < n; i++) {
          const tx = pcx + (i - (n - 1) / 2) * 95;
          const vy0 = -640, g = 900, flight = 1.45;
          ebullets.push({ x: cx, y: B.y + 10, vx: (tx - cx) / flight, vy: vy0, g, r: 10, life: 5, color: '#8a5a34', split: 6, age: 0 });
        }
        sfx.bossShot();
        B.sub++; B.timer = 1.0;
        if (B.sub >= (phase2 ? 3 : 2)) endPattern();
      }
      break;
    case 'summon':
      if (B.timer <= 0) {
        for (const d of [-1, 1]) {
          const e = { type: 'slime', x: cx + d * 70 - 13, y: B.ground - 22, w: 26, h: 22, hp: 2 + L.loop, vx: d * 80, phase: 0, alive: true, dead: 0, hit: 0 };
          e.max = e.hp;
          e.x = clamp(e.x, (A.c0 + 1) * T, (L.cols - 2) * T);
          L.enemies.push(e);
        }
        burst(cx, B.ground - 20, '#7ee08a', 16, 200);
        endPattern();
      }
      break;

    // ===== 모래시계 뱀: 돌진 · 시간 정지 · 모래 폭포 =====
    case 'dash':
      if (B.sub === 0) {
        B.dashDir = B.face; B.sub = 1; B.timer = phase2 ? 0.55 : 0.75;
        const x0 = B.dashDir > 0 ? B.x : left, x1 = B.dashDir > 0 ? right + B.w : B.x + B.w;
        warn({ x: x0, y: B.ground - B.h, w: x1 - x0, h: B.h }, B.timer, null, 'lane');
      } else if (B.sub === 1) {
        B.vx = 0; B.shakeX = (Math.random() - 0.5) * 8;
        if (B.timer <= 0) { B.sub = 2; B.wallHit = false; }
      } else if (B.sub === 2) {
        B.vx = B.dashDir * 680 * sp;
        if (Math.random() < 0.6) burst(cx - B.dashDir * 40, B.ground - 4, '#f3c98b', 2, 90);
        if (B.wallHit) {
          B.vx = 0; shake = 0.5; sfx.slam();
          const n = phase2 ? 10 : 6;
          for (let i = 0; i < n; i++) bfire((A.c0 + 1 + Math.random() * 28) * T, -10, Math.PI / 2, 60, { g: 420, color: '#ffd23f', r: 7 });
          if (phase2 && B.count++ < 1) B.sub = 0; else endPattern();
        }
      }
      break;
    case 'freeze':
      // 퍼졌다가 멈추고(시간 정지) → 플레이어를 향해 다시 날아오는 탄
      if (B.timer <= 0) {
        const n = phase2 ? 16 : 12, off = Math.random();
        for (let i = 0; i < n; i++) {
          const a = off + (i / n) * Math.PI * 2;
          bfire(cx, cy, a, 270, { color: '#ffe08a', ghost: true, life: 8, freeze: { stop: 0.5 + (B.sub % 2) * 0.15, hold: 0.9, sp: 250 * sp } });
        }
        sfx.bossShot();
        B.sub++; B.timer = 1.1;
        if (B.sub >= (phase2 ? 3 : 2)) endPattern();
      }
      break;
    case 'sandfall':
      if (B.timer <= 0) {
        if (B.sub >= (phase2 ? 3 : 2)) { endPattern(); break; }
        const c0 = A.c0 + 1, n = 28, gw = phase2 ? 3 : 4;
        const pc = Math.floor(pcx / T) - c0;
        const g0 = clamp(pc + ri(-6, 6) - Math.floor(gw / 2), 0, n - gw);
        for (let i = 0; i < n; i++) {
          const x = (c0 + i) * T;
          if (i >= g0 && i < g0 + gw) continue;
          warn({ x: x + 2, y: 0, w: T - 4, h: 26 }, 0.9, () => bfire(x + T / 2, -8, Math.PI / 2, 240, { g: 120, color: '#f3c98b', r: 9 }), 'top');
        }
        warn({ x: (c0 + g0) * T, y: B.ground - 8, w: gw * T, h: 8 }, 1.4, null, 'safe');
        B.sub++; B.timer = 1.7;
      }
      break;

    // ===== 지우개 왕: 세로 지우기 =====
    case 'erase':
      if (B.timer <= 0) {
        if (B.sub >= (phase2 ? 4 : 3)) { endPattern(); break; }
        const xs = [pcx];
        for (let i = 0; i < (phase2 ? 3 : 2); i++) xs.push((A.c0 + 2 + Math.random() * 26) * T);
        for (const x of xs) {
          const r = { x: x - 36, y: 0, w: 72, h: B.ground };
          warn(r, 0.8, () => { hazard(r, 0.4, 'erase'); }, 'col');
        }
        sfx.bossShot();
        B.sub++; B.timer = 1.1;
      }
      break;
  }
  function endPattern() { B.state = 'idle'; B.fly = false; B.sink = 0; B.timer = (phase2 ? 0.6 : 1.1) / (1 + L.loop * 0.2); }
}
// 뿌리가 땅에서 차례로 솟아오르는 물결
function rootLine(x0, dir, delay0) {
  const A = L.arena;
  for (let k = 0; k < 14; k++) {
    const x = x0 + dir * k * 58;
    if (x < (A.c0 + 0.5) * T || x > (L.cols - 0.5) * T) break;
    const r = { x: x - 20, y: B.ground - 70, w: 40, h: 70 };
    warn({ x: x - 20, y: B.ground - 10, w: 40, h: 10 }, delay0 + k * 0.11, () => hazard(r, 0.35, 'root'));
  }
}
function bossDie() {
  B.hp = 0; B.dead = 0; B.fly = false;
  sfx.boss(); shake = 0.8;
  ebullets.length = 0; warns.length = 0; hazards.length = 0;
  for (const e of L.enemies) if (e.alive) killEnemy(e, 0);
  G.score += 500;
  popup(`${B.th.name} 격파! +500`, B.x + B.w / 2, B.y - 20, '#ffe566', 30);
  setTimeout(() => {
    if (G.state !== 'play') return;
    burst(B.x + B.w / 2, B.y + B.h / 2, B.th.color, 50, 400);
    burst(B.x + B.w / 2, B.y + B.h / 2, '#ffd23f', 30, 300);
    B.gone = true;
    levelClear();
  }, 1500);
}

function drawHazards() {
  for (const w of warns) {
    const x = w.x - camX;
    if (x > VIEW_W || x + w.w < 0) continue;
    const p = 1 - w.t / w.dur;
    const blink = 0.5 + 0.5 * Math.sin(w.t * 28);
    const safe = w.kind === 'safe';
    ctx.fillStyle = safe ? `rgba(120,255,150,${0.25 + 0.2 * blink})` : `rgba(255,60,80,${0.1 + 0.25 * p * (0.6 + 0.4 * blink)})`;
    ctx.fillRect(x, w.y, w.w, w.h);
    if (!safe) {
      ctx.strokeStyle = `rgba(255,60,80,${0.4 + 0.5 * blink})`; ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]); ctx.strokeRect(x + 1, w.y + 1, w.w - 2, w.h - 2); ctx.setLineDash([]);
      if (w.kind === 'col' || w.kind === 'lane') {
        ctx.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * blink})`; ctx.font = '900 26px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('!', x + w.w / 2, w.kind === 'col' ? 120 : w.y + w.h / 2);
      }
    } else {
      ctx.fillStyle = '#d8ffe0'; ctx.font = '900 13px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText('안전!', x + w.w / 2, w.y - 2);
    }
  }
  for (const h of hazards) {
    const x = h.x - camX;
    if (x > VIEW_W || x + h.w < 0) continue;
    const grow = Math.min(1, (h.dur - h.t) / 0.07), fade = Math.min(1, h.t / 0.1);
    ctx.globalAlpha = fade;
    if (h.kind === 'root') {
      const hh = h.h * grow;
      ctx.fillStyle = '#5a3a1e';
      ctx.beginPath(); ctx.moveTo(x, h.y + h.h); ctx.lineTo(x + h.w * 0.3, h.y + h.h - hh); ctx.lineTo(x + h.w * 0.55, h.y + h.h); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + h.w * 0.35, h.y + h.h); ctx.lineTo(x + h.w * 0.7, h.y + h.h - hh * 0.8); ctx.lineTo(x + h.w, h.y + h.h); ctx.fill();
      ctx.fillStyle = '#7ee08a';
      ctx.beginPath(); ctx.ellipse(x + h.w * 0.3, h.y + h.h - hh, 6, 3, -0.6, 0, Math.PI * 2); ctx.fill();
    } else if (h.kind === 'beam') {
      const cy = h.y + h.h / 2, th = h.h * grow;
      ctx.fillStyle = 'rgba(255,210,80,.45)'; ctx.fillRect(x, cy - th, h.w, th * 2);
      ctx.fillStyle = '#fff6c8'; ctx.fillRect(x, cy - th / 2, h.w, th);
    } else if (h.kind === 'erase') {
      ctx.fillStyle = 'rgba(255,140,180,.85)'; ctx.fillRect(x, h.y, h.w, h.h * grow);
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(x + 6, h.y, 8, h.h * grow); ctx.fillRect(x + h.w - 12, h.y, 4, h.h * grow);
      ctx.fillStyle = '#5bc0ff'; ctx.fillRect(x, h.y + h.h * grow - 30, h.w, 30);
    }
    ctx.globalAlpha = 1;
  }
}

function updateFx(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.t -= dt; if (p.t <= 0) { particles.splice(i, 1); continue; }
    p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
  }
  for (let i = popups.length - 1; i >= 0; i--) {
    const p = popups[i]; p.t -= dt; p.y -= 40 * dt;
    if (p.t <= 0) popups.splice(i, 1);
  }
  for (const [k, v] of bumps) { if (v - dt <= 0) bumps.delete(k); else bumps.set(k, v - dt); }
  shake = Math.max(0, shake - dt);
  let target = clamp(P.x - VIEW_W * 0.38, 0, L.cols * T - VIEW_W);
  if (B) target = Math.max(target, L.arena.c0 * T - 16);
  target = Math.min(target, L.cols * T - VIEW_W);
  camX += (target - camX) * Math.min(1, dt * 8);
}

// ---------- 그림: 스케치북 스타일 (종이 · 잉크 외곽선 · 연필 해칭 · 수채화) ----------
const INK = '#2a2440';
const themeIdx = () => STAGES.indexOf(L.theme);
// 월드 x 에 따라 연속적으로 흔들리는 손그림 선
const wob = (wx, k = 1) => (Math.sin(wx * 0.09) * 1.2 + Math.sin(wx * 0.23 + 1.7) * 0.8) * k;
function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

// 종이 결 텍스처 (한 번만 만들기)
const paper = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 150 + Math.random() * 90;
    img.data[i] = v; img.data[i + 1] = v * 0.96; img.data[i + 2] = v * 0.88;
    img.data[i + 3] = Math.random() < 0.55 ? 22 : 0;
  }
  g.putImageData(img, 0, 0);
  g.lineWidth = 1;
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = `rgba(110,90,70,${0.05 + Math.random() * 0.06})`;
    const x = Math.random() * 256, y = Math.random() * 256, a = Math.random() * Math.PI;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 18, y + Math.sin(a) * 18); g.stroke();
  }
  return c;
})();
let paperPat = null;

function inkStroke(w = 2.5, a = 1) { ctx.lineWidth = w; ctx.strokeStyle = a === 1 ? INK : `rgba(42,36,64,${a})`; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }

// ----- 배경 -----
function drawBackground() {
  const th = L.theme;
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // 수채화 번짐
  for (let i = 0; i < 7; i++) {
    const span = VIEW_W + 500;
    const x = (((i * 290 - camX * 0.05) % span) + span) % span - 250;
    const y = 70 + ((i * 83) % 200), r = 110 + (i % 3) * 50;
    const wg = ctx.createRadialGradient(x, y, 10, x, y, r);
    wg.addColorStop(0, i % 2 ? 'rgba(255,255,255,.35)' : hexA(th.hills[0], 0.22));
    wg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = wg; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // 해 / 달
  const sx = VIEW_W - 150 - camX * 0.02;
  ctx.fillStyle = th.sun; ctx.beginPath(); ctx.arc(sx, 92, 40, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx, 92, 40 + wob(G.time * 20) * 0.5, 0, Math.PI * 2); inkStroke(2, 0.25);

  drawProps(themeIdx());
  sketchHills(0.22, VIEW_H - 200, 70, 0.006, th.hills[0], 0.85, 0.2);
  for (let i = 0; i < 6; i++) {
    const span = VIEW_W + 300;
    const x = (((i * 337 - camX * 0.13 + G.time * 7) % span) + span) % span - 150;
    sketchCloud(x, 46 + ((i * 97) % 110), 0.65 + (i % 3) * 0.22, i);
  }
  sketchHills(0.45, VIEW_H - 128, 50, 0.011, th.hills[1], 1, 0.32);
}
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
function sketchCloud(x, y, k, seed) {
  ctx.beginPath();
  ctx.arc(x, y, 22 * k, Math.PI * 0.5, Math.PI * 1.5);
  ctx.arc(x + 24 * k, y - 12 * k, 24 * k, Math.PI * 1.0, Math.PI * 1.9);
  ctx.arc(x + 54 * k, y - 4 * k, 20 * k, Math.PI * 1.3, Math.PI * 0.4);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fill();
  inkStroke(1.8, 0.45);
}
function sketchHills(par, base, amp, freq, color, alpha, inkA) {
  const off = camX * par;
  const yAt = (sx) => { const wx = sx + off; return base - amp * (0.5 + 0.5 * Math.sin(wx * freq)) - amp * 0.4 * Math.sin(wx * freq * 2.7 + 1.3); };
  ctx.save();
  ctx.beginPath(); ctx.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W; x += 8) ctx.lineTo(x, yAt(x));
  ctx.lineTo(VIEW_W, VIEW_H); ctx.closePath();
  ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = 1;
  ctx.clip();
  // 연필 해칭
  ctx.strokeStyle = `rgba(42,36,64,${inkA * 0.35})`; ctx.lineWidth = 1;
  ctx.beginPath();
  const o = (off % 12 + 12) % 12;
  for (let x = -VIEW_H - o; x < VIEW_W; x += 12) { ctx.moveTo(x, VIEW_H); ctx.lineTo(x + 110, VIEW_H - 110); }
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  for (let x = 0; x <= VIEW_W; x += 8) { const y = yAt(x) + wob(x + off, 0.6); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  inkStroke(2, inkA);
}
// 페이지마다 다른 먼 배경 소품
function drawProps(idx) {
  const par = 0.15, off = camX * par;
  ctx.save();
  ctx.lineJoin = 'round';
  if (idx === 0) {               // 종이배 항구: 바다와 종이배
    const sy = VIEW_H - 175;
    ctx.fillStyle = 'rgba(90,170,220,.35)'; ctx.fillRect(0, sy, VIEW_W, VIEW_H - sy);
    ctx.beginPath();
    for (let x = 0; x <= VIEW_W; x += 6) ctx.lineTo(x, sy + Math.sin((x + off) * 0.05 + G.time * 2) * 3);
    inkStroke(1.5, 0.35);
    for (let i = 0; i < 5; i++) {
      const span = VIEW_W + 200, x = (((i * 230 - off) % span) + span) % span - 100;
      const y = sy - 4 + Math.sin(G.time * 2 + i) * 3;
      ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x + 22, y); ctx.lineTo(x + 14, y + 10); ctx.lineTo(x - 14, y + 10); ctx.closePath();
      ctx.fillStyle = '#fffdf6'; ctx.fill(); inkStroke(1.5, 0.6);
      ctx.beginPath(); ctx.moveTo(x - 2, y); ctx.lineTo(x - 2, y - 26); ctx.lineTo(x + 14, y - 4); ctx.closePath(); ctx.fill(); inkStroke(1.5, 0.6);
    }
  } else if (idx === 1) {        // 잠든 시계탑
    for (let i = 0; i < 3; i++) {
      const span = VIEW_W + 400, x = (((i * 420 - off) % span) + span) % span - 200;
      const top = 120 + (i % 2) * 50, w = 70;
      ctx.fillStyle = 'rgba(70,50,100,.45)';
      ctx.beginPath(); ctx.moveTo(x - w / 2, VIEW_H); ctx.lineTo(x - w / 2, top); ctx.lineTo(x, top - 50); ctx.lineTo(x + w / 2, top); ctx.lineTo(x + w / 2, VIEW_H); ctx.closePath(); ctx.fill(); inkStroke(2, 0.3);
      ctx.fillStyle = 'rgba(255,240,200,.8)'; ctx.beginPath(); ctx.arc(x, top + 34, 22, 0, Math.PI * 2); ctx.fill(); inkStroke(2, 0.5);
      const a1 = G.time * 0.5 + i, a2 = G.time * 0.05 + i;
      ctx.beginPath(); ctx.moveTo(x, top + 34); ctx.lineTo(x + Math.cos(a1) * 16, top + 34 + Math.sin(a1) * 16);
      ctx.moveTo(x, top + 34); ctx.lineTo(x + Math.cos(a2) * 10, top + 34 + Math.sin(a2) * 10); inkStroke(2, 0.7);
    }
  } else if (idx === 2) {        // 거꾸로 숲: 위에서 매달린 나무
    for (let i = 0; i < 7; i++) {
      const span = VIEW_W + 300, x = (((i * 170 - off) % span) + span) % span - 150;
      const len = 60 + (i * 37) % 70;
      ctx.fillStyle = 'rgba(90,60,40,.5)'; ctx.fillRect(x - 5, 0, 10, len);
      ctx.beginPath(); ctx.moveTo(x - 40, len - 10); ctx.lineTo(x + 40, len - 10); ctx.lineTo(x, len + 80 + (i % 3) * 20); ctx.closePath();
      ctx.fillStyle = 'rgba(60,150,90,.45)'; ctx.fill(); inkStroke(2, 0.3);
    }
  } else if (idx === 3) {        // 별사탕 사막: 떠다니는 별사탕
    for (let i = 0; i < 6; i++) {
      const span = VIEW_W + 300, x = (((i * 200 - off) % span) + span) % span - 150;
      const y = 150 + (i * 61) % 120 + Math.sin(G.time + i) * 8;
      star(x, y, 18 + (i % 3) * 6, G.time * 0.4 + i);
      ctx.fillStyle = ['rgba(255,150,200,.6)', 'rgba(255,210,120,.6)', 'rgba(170,200,255,.6)'][i % 3]; ctx.fill(); inkStroke(1.8, 0.4);
    }
  } else if (idx === 4) {        // 마지막 페이지: 공책 줄과 지워진 자국
    ctx.strokeStyle = 'rgba(90,130,200,.22)'; ctx.lineWidth = 1;
    ctx.beginPath(); for (let y = 40; y < VIEW_H; y += 28) { ctx.moveTo(0, y); ctx.lineTo(VIEW_W, y); } ctx.stroke();
    ctx.strokeStyle = 'rgba(220,80,90,.3)'; ctx.beginPath(); ctx.moveTo(70, 0); ctx.lineTo(70, VIEW_H); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const span = VIEW_W + 300, x = (((i * 260 - off) % span) + span) % span - 150;
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      ctx.beginPath(); ctx.ellipse(x, 140 + (i * 70) % 160, 70, 26, -0.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
function star(x, y, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot + (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.48 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

// ----- 지형 -----
function drawTile(t, c, r, x, y) {
  const key = c + ',' + r;
  const b = bumps.get(key);
  if (b) y -= Math.sin((b / 0.18) * Math.PI) * 8;
  const th = L.theme;
  const wx = c * T;
  if (t === GROUND) {
    const top = tileAt(c, r - 1) !== GROUND;
    const lft = tileAt(c - 1, r) !== GROUND, rgt = tileAt(c + 1, r) !== GROUND;
    ctx.fillStyle = th.dirt; ctx.fillRect(x, y, T + 0.5, T + 0.5);
    // 깊어질수록 어둡게
    const depth = r - L.heights[c];
    if (depth > 0) { ctx.fillStyle = `rgba(42,36,64,${Math.min(0.22, depth * 0.05)})`; ctx.fillRect(x, y, T + 0.5, T + 0.5); }
    // 연필 해칭
    ctx.strokeStyle = 'rgba(42,36,64,.13)'; ctx.lineWidth = 1;
    ctx.beginPath();
    const h0 = hash(c * 31 + r * 7);
    for (let i = 0; i < 3; i++) {
      const hx = x + 4 + ((h0 * 97 + i * 11) % 22), hy = y + 8 + ((h0 * 53 + i * 9) % 18);
      ctx.moveTo(hx, hy + 5); ctx.lineTo(hx + 5, hy);
    }
    ctx.stroke();
    if (h0 > 0.7) { ctx.fillStyle = 'rgba(42,36,64,.2)'; ctx.beginPath(); ctx.ellipse(x + 10 + h0 * 12, y + 20, 3, 2, 0, 0, Math.PI * 2); ctx.fill(); }
    if (lft || rgt) {
      ctx.beginPath();
      if (lft) { ctx.moveTo(x + wob(wx + r * 13, 0.6), y); ctx.lineTo(x + wob(wx + r * 13 + 20, 0.6), y + T); }
      if (rgt) { ctx.moveTo(x + T + wob(wx + r * 17, 0.6), y); ctx.lineTo(x + T + wob(wx + r * 17 + 20, 0.6), y + T); }
      inkStroke(2.2);
    }
    if (top) {
      // 풀 띠 (물결 모양 아랫면)
      ctx.beginPath();
      ctx.moveTo(x, y + wob(wx));
      for (let i = 4; i <= T; i += 4) ctx.lineTo(x + i, y + wob(wx + i));
      for (let i = T; i >= 0; i -= 4) ctx.lineTo(x + i, y + 10 + Math.sin((wx + i) * 0.35) * 2.2);
      ctx.closePath();
      ctx.fillStyle = th.grass; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(x, y + 1, T, 2);
      // 풀잎
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const gx = x + 4 + hash(c * 3 + i) * 24;
        ctx.moveTo(gx, y + wob(gx + camX)); ctx.lineTo(gx - 2 + hash(c + i) * 4, y - 4 - hash(c * 5 + i) * 4);
      }
      inkStroke(1.5, 0.7);
      // 윗선
      ctx.beginPath();
      ctx.moveTo(x - 0.5, y + wob(wx));
      for (let i = 4; i <= T; i += 4) ctx.lineTo(x + i + (i === T ? 0.5 : 0), y + wob(wx + i));
      inkStroke(2.6);
    }
  } else if (t === BRICK) {
    rrect(ctx, x + 1, y + 1, T - 2, T - 2, 4);
    ctx.fillStyle = '#efc58e'; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, y, T, 6);
    ctx.strokeStyle = 'rgba(42,36,64,.18)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = -T; i < T; i += 6) { ctx.moveTo(x + i, y + T); ctx.lineTo(x + i + T, y); }
    ctx.stroke(); ctx.restore();
    ctx.beginPath(); ctx.moveTo(x + 4, y + 16 + wob(wx, 0.5)); ctx.lineTo(x + T - 4, y + 16 + wob(wx + 9, 0.5)); inkStroke(1.2, 0.45);
    rrect(ctx, x + 1, y + 1, T - 2, T - 2, 4); inkStroke(2.2);
  } else if (t === QBLOCK || t === USED) {
    const open = t === USED;
    rrect(ctx, x + 1, y + 1, T - 2, T - 2, 6);
    ctx.fillStyle = open ? '#cfc6b8' : '#3d3f9e'; ctx.fill();
    if (!open) {
      const glow = 0.55 + 0.45 * Math.sin(G.time * 5 + c);
      const gg = ctx.createRadialGradient(x + T / 2, y + T / 2, 2, x + T / 2, y + T / 2, 26);
      gg.addColorStop(0, `rgba(255,230,120,${0.5 * glow})`); gg.addColorStop(1, 'rgba(255,230,120,0)');
      ctx.fillStyle = gg; ctx.fillRect(x - 10, y - 10, T + 20, T + 20);
      star(x + T / 2, y + T / 2 + 1, 10, Math.sin(G.time * 2 + c) * 0.2);
      ctx.fillStyle = '#ffd84a'; ctx.fill(); inkStroke(1.6);
    } else {
      ctx.beginPath(); ctx.moveTo(x + 8, y + 12); ctx.lineTo(x + T - 8, y + 12); ctx.moveTo(x + 8, y + 20); ctx.lineTo(x + T - 12, y + 20); inkStroke(1.4, 0.3);
    }
    rrect(ctx, x + 1, y + 1, T - 2, T - 2, 6); inkStroke(2.4);
  }
}

// ----- 그림자 -----
function groundBelow(x, y) {
  const c = Math.floor(x / T);
  for (let r = Math.max(0, Math.floor(y / T)); r < ROWS; r++) if (solid(c, r)) return r * T;
  return null;
}
function shadow(x, y, w) {
  const gy = groundBelow(x, y);
  if (gy === null) return;
  const d = clamp((gy - y) / 200, 0, 1);
  ctx.fillStyle = `rgba(42,36,64,${0.22 * (1 - d)})`;
  ctx.beginPath(); ctx.ellipse(x - camX, gy + 1, w * (1 - d * 0.5), 4 * (1 - d * 0.5), 0, 0, Math.PI * 2); ctx.fill();
}

// ----- 적 -----
function drawEnemies() {
  for (const e of L.enemies) {
    if (!e.alive && e.dead <= 0) continue;
    const x = e.x - camX;
    if (x < -40 || x > VIEW_W + 40) continue;
    if (e.alive) shadow(e.x + e.w / 2, e.y + e.h, e.w * 0.55);
    ctx.save();
    if (!e.alive) ctx.globalAlpha = Math.max(0, e.dead * 2);
    const flash = e.hit > 0;
    if (e.type === 'slime') {
      // 번진 잉크 얼룩
      ctx.translate(x + e.w / 2, e.y + e.h);
      if (!e.alive) ctx.scale(1.3, 0.3);
      else { const s = Math.sin(e.phase) * 0.08; ctx.scale(1 + s, 1 - s); }
      ctx.beginPath(); ctx.moveTo(-16, 0);
      ctx.quadraticCurveTo(-19, -14, -10, -21); ctx.quadraticCurveTo(-2, -29, 6, -24);
      ctx.quadraticCurveTo(18, -20, 16, 0);
      ctx.quadraticCurveTo(10, 3, 4, 0); ctx.quadraticCurveTo(-4, 4, -16, 0); ctx.closePath();
      ctx.fillStyle = flash ? '#fff' : '#8a5cf0'; ctx.fill(); inkStroke(2.4);
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(-6, -17, 4, 2.5, -0.5, 0, Math.PI * 2); ctx.fill();
      const d = Math.sign(e.vx) * 2;
      eyes(d, -11, 4.5);
      ctx.beginPath(); ctx.moveTo(-9 + d, -18); ctx.lineTo(-2 + d, -15); ctx.moveTo(9 + d, -18); ctx.lineTo(2 + d, -15); inkStroke(2);
    } else if (e.type === 'bat') {
      // 종이 새
      ctx.translate(x + e.w / 2, e.y + e.h / 2);
      const flap = Math.sin(e.phase * 2.2) * 9;
      ctx.fillStyle = flash ? '#fff' : '#fffaf0';
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(s * 24, -8 - flap); ctx.lineTo(s * 12, 5); ctx.closePath(); ctx.fill(); inkStroke(2);
        ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(s * 12, 5); inkStroke(1, 0.4);
      }
      ctx.beginPath(); ctx.moveTo(-11, 2); ctx.lineTo(0, -10); ctx.lineTo(12, 2); ctx.lineTo(0, 8); ctx.closePath();
      ctx.fillStyle = flash ? '#fff' : '#6f8be8'; ctx.fill(); inkStroke(2);
      ctx.beginPath(); ctx.moveTo(12, 1); ctx.lineTo(18, 3); ctx.lineTo(12, 5); ctx.fillStyle = '#ffb84d'; ctx.fill(); inkStroke(1.4);
      eyes(2, -1, 3);
    } else if (e.type === 'turret') {
      // 잉크를 뱉는 꽃
      ctx.translate(x + e.w / 2, e.y + e.h);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-4, -10, 0, -16); inkStroke(4); ctx.strokeStyle = '#4caf5a'; ctx.lineWidth = 2; ctx.stroke();
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 8, -6, 7, 3, s * 0.4, 0, Math.PI * 2); ctx.fillStyle = '#5cc46a'; ctx.fill(); inkStroke(1.6); }
      ctx.save(); ctx.translate(0, -22); ctx.rotate(e.aim || 0);
      ctx.beginPath(); rrect(ctx, 4, -5, 16, 10, 4); ctx.fillStyle = '#7a2a5c'; ctx.fill(); inkStroke(2);
      ctx.restore();
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2 + e.phase * 0.05;
        ctx.beginPath(); ctx.ellipse(Math.cos(a) * 10, -22 + Math.sin(a) * 10, 7, 5, a, 0, Math.PI * 2);
        ctx.fillStyle = flash ? '#fff' : '#ff6f9c'; ctx.fill(); inkStroke(1.8);
      }
      ctx.beginPath(); ctx.arc(0, -22, 7, 0, Math.PI * 2); ctx.fillStyle = flash ? '#fff' : '#ffd84a'; ctx.fill(); inkStroke(1.8);
      eyes(0, -22, 2.6);
    }
    ctx.restore();
    if (e.alive && e.hp < e.max) {
      rrect(ctx, x, e.y - 11, e.w, 5, 2); ctx.fillStyle = '#fffaf0'; ctx.fill();
      ctx.fillStyle = '#5cc46a'; ctx.fillRect(x + 1, e.y - 10, (e.w - 2) * clamp(e.hp / e.max, 0, 1), 3);
      rrect(ctx, x, e.y - 11, e.w, 5, 2); inkStroke(1.2);
    }
  }
}
function eyes(d, y, r) {
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-r - 0.5 + d, y, r, 0, Math.PI * 2); ctx.arc(r + 0.5 + d, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-r - 0.5 + d * 1.6, y + 1, r * 0.5, 0, Math.PI * 2); ctx.arc(r + 0.5 + d * 1.6, y + 1, r * 0.5, 0, Math.PI * 2); ctx.fill();
}

// ----- 보스 (5종 모두 다른 모습) -----
function drawBoss() {
  if (!B || B.gone) return;
  const x = B.x - camX + B.shakeX, y = B.y, th = B.th;
  if (B.sink < 0.3 && B.hp > 0) shadow(B.x + B.w / 2, B.y + B.h, B.w * 0.6);
  ctx.save();
  if (B.sink > 0) {
    ctx.beginPath(); ctx.rect(x - 80, -200, B.w + 160, B.ground + 200); ctx.clip();
    ctx.beginPath(); ctx.ellipse(x + B.w / 2, B.ground, B.w * 0.7 * (0.6 + 0.4 * Math.sin(B.t * 10)), 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fill(); inkStroke(1.5, 0.5);
  }
  ctx.translate(x + B.w / 2, y + B.h + B.sink * (B.h + 20));
  if (B.enraged && B.hp > 0) {
    const rg = ctx.createRadialGradient(0, -B.h / 2, 10, 0, -B.h / 2, B.w);
    rg.addColorStop(0, `rgba(255,60,80,${0.25 + 0.12 * Math.sin(B.t * 8)})`); rg.addColorStop(1, 'rgba(255,60,80,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, -B.h / 2, B.w, 0, Math.PI * 2); ctx.fill();
  }
  let sx = 1, sy = 1;
  if (B.hp <= 0) { sx = 1 + B.dead * 0.3; sy = Math.max(0.1, 1 - B.dead * 0.6); ctx.translate((Math.random() - 0.5) * 6, 0); }
  else if (B.state === 'dash' && B.sub === 2) { sx = 1.18; sy = 0.86; }
  else if (!B.onGround) { sx = 0.92; sy = 1.08; }
  else { const s = Math.sin(B.t * 4) * 0.035; sx = 1 + s; sy = 1 - s; }
  ctx.scale(sx * B.face, sy);   // +x 쪽이 앞(플레이어 쪽)
  const F = B.hit > 0;
  const col = (c) => (F ? '#ffffff' : c);
  const angry = B.enraged;
  const idx = STAGES.findIndex(s => s.boss === th);
  [bossWhale, bossOwl, bossGiant, bossSnake, bossEraser][idx < 0 ? 0 : idx](col, angry);
  ctx.restore();
}
function bossEye(x, y, r, angry, iris = INK) {
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.15, 0, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); inkStroke(2.2);
  ctx.beginPath(); ctx.arc(x + r * 0.3, y + 1, r * 0.5, 0, Math.PI * 2); ctx.fillStyle = iris; ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * 0.15, y - r * 0.2, r * 0.18, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - r * 1.1, y - r * (angry ? 1.7 : 1.4)); ctx.lineTo(x + r, y - r * (angry ? 1.0 : 1.3)); inkStroke(3.2);
}
function bossWhale(col, angry) {        // 종이접기 고래
  ctx.beginPath(); ctx.moveTo(-44, -26); ctx.lineTo(-72, -62); ctx.lineTo(-62, -30); ctx.lineTo(-74, -6); ctx.closePath();
  ctx.fillStyle = col('#5aaee6'); ctx.fill(); inkStroke(2.6);
  ctx.beginPath(); ctx.moveTo(-48, -8); ctx.lineTo(-30, -64); ctx.lineTo(12, -78); ctx.lineTo(44, -52); ctx.lineTo(50, -14); ctx.lineTo(24, 0); ctx.lineTo(-40, 0); ctx.closePath();
  ctx.fillStyle = col('#7cc4f0'); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-30, -64); ctx.lineTo(12, -78); ctx.lineTo(2, -28); ctx.closePath(); ctx.fillStyle = col('#a9dcfa'); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(24, 0); ctx.lineTo(50, -14); ctx.lineTo(-6, -18); ctx.closePath(); ctx.fillStyle = col('#eaf7ff'); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-48, -8); ctx.lineTo(-30, -64); ctx.lineTo(12, -78); ctx.lineTo(44, -52); ctx.lineTo(50, -14); ctx.lineTo(24, 0); ctx.lineTo(-40, 0); ctx.closePath(); inkStroke(2.8);
  ctx.beginPath(); ctx.moveTo(2, -28); ctx.lineTo(12, -78); ctx.moveTo(2, -28); ctx.lineTo(-30, -64); ctx.moveTo(2, -28); ctx.lineTo(-6, -18); ctx.lineTo(50, -14); inkStroke(1.4, 0.5);
  // 지느러미
  ctx.beginPath(); ctx.moveTo(4, -14); ctx.lineTo(-8, 4); ctx.lineTo(16, -6); ctx.closePath(); ctx.fillStyle = col('#5aaee6'); ctx.fill(); inkStroke(2);
  bossEye(28, -42, 9, angry, '#1f4f8a');
  ctx.beginPath(); ctx.moveTo(30, -18); ctx.quadraticCurveTo(40, -14, 47, -20); inkStroke(2.2);
  if (B.state === 'spout' || B.state === 'intro') {
    ctx.beginPath(); ctx.moveTo(-4, -78); ctx.quadraticCurveTo(-12, -100 - Math.sin(B.t * 12) * 6, -24, -94);
    ctx.moveTo(0, -78); ctx.quadraticCurveTo(8, -104, 22, -96); inkStroke(2.4); ctx.strokeStyle = '#bfe9ff'; ctx.lineWidth = 1.2; ctx.stroke();
  }
}
function bossOwl(col, angry) {          // 태엽 부엉이
  const flap = B.fly ? Math.sin(B.t * 22) * 0.6 : 0;
  for (const s of [-1, 1]) {
    ctx.save(); ctx.translate(s * 34, -48); ctx.rotate(s * (0.25 + flap));
    ctx.beginPath(); ctx.ellipse(0, 12, 14, 30, 0, 0, Math.PI * 2); ctx.fillStyle = col('#a8743c'); ctx.fill(); inkStroke(2.4);
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-6, 26); ctx.moveTo(2, 2); ctx.lineTo(2, 30); inkStroke(1.2, 0.5);
    ctx.restore();
  }
  ctx.beginPath(); ctx.ellipse(0, -42, 38, 42, 0, 0, Math.PI * 2); ctx.fillStyle = col('#d9a35b'); ctx.fill(); inkStroke(2.8);
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 14, -78); ctx.lineTo(s * 32, -98); ctx.lineTo(s * 32, -70); ctx.closePath(); ctx.fillStyle = col('#a8743c'); ctx.fill(); inkStroke(2.4); }
  // 배의 시계판
  ctx.beginPath(); ctx.arc(0, -24, 20, 0, Math.PI * 2); ctx.fillStyle = col('#fff6dc'); ctx.fill(); inkStroke(2.2);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 15, -24 + Math.sin(a) * 15); ctx.lineTo(Math.cos(a) * 18, -24 + Math.sin(a) * 18); inkStroke(1.4, 0.7); }
  const hA = B.t * (angry ? 4 : 1.5), mA = B.t * (angry ? 0.6 : 0.2);
  ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(Math.cos(hA) * 14, -24 + Math.sin(hA) * 14); ctx.moveTo(0, -24); ctx.lineTo(Math.cos(mA) * 9, -24 + Math.sin(mA) * 9); inkStroke(2.2);
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 15, -58, 15, 0, Math.PI * 2); ctx.fillStyle = col('#f3d59a'); ctx.fill(); inkStroke(2); }
  bossEye(-15, -58, 9, angry, angry ? '#c0242f' : '#e08a1f');
  bossEye(15, -58, 9, angry, angry ? '#c0242f' : '#e08a1f');
  ctx.beginPath(); ctx.moveTo(-5, -48); ctx.lineTo(5, -48); ctx.lineTo(0, -38); ctx.closePath(); ctx.fillStyle = '#ffb84d'; ctx.fill(); inkStroke(1.8);
}
function bossGiant(col, angry) {        // 뿌리 거인
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
    ctx.beginPath(); ctx.moveTo(s * (14 + k * 10), -10); ctx.quadraticCurveTo(s * (34 + k * 12), -4, s * (44 + k * 10), 2);
    inkStroke(7); ctx.strokeStyle = col('#7a5230'); ctx.lineWidth = 4; ctx.stroke();
  }
  rrect(ctx, -30, -84, 60, 84, 14); ctx.fillStyle = col('#8c6239'); ctx.fill();
  ctx.save(); ctx.clip();
  ctx.beginPath(); for (let i = -24; i <= 24; i += 9) { ctx.moveTo(i + wob(i * 9, 1), -84); ctx.bezierCurveTo(i + 4, -60, i - 4, -30, i + 2, 0); }
  inkStroke(1.3, 0.4);
  ctx.restore();
  rrect(ctx, -30, -84, 60, 84, 14); inkStroke(2.8);
  const lc = angry ? ['#c9572d', '#e07a3a', '#b8452a'] : ['#4fb35e', '#6fcf75', '#3e9a4e'];
  for (const [cx, cy, r, i] of [[-26, -92, 24, 0], [24, -96, 26, 1], [0, -116, 26, 2]]) {
    ctx.beginPath(); ctx.arc(cx, cy + Math.sin(B.t * 2 + i) * 2, r, 0, Math.PI * 2); ctx.fillStyle = col(lc[i]); ctx.fill(); inkStroke(2.4);
  }
  ctx.beginPath(); ctx.arc(14, -110, 4, 0, Math.PI * 2); ctx.fillStyle = '#ff6f9c'; ctx.fill(); inkStroke(1.4);
  bossEye(-11, -54, 8, angry, '#e8b21f');
  bossEye(13, -54, 8, angry, '#e8b21f');
  ctx.beginPath(); ctx.moveTo(-10, -28); ctx.quadraticCurveTo(2, angry ? -36 : -22, 14, -28); inkStroke(2.6);
}
function bossSnake(col, angry) {        // 모래시계 뱀
  const wig = Math.sin(B.t * 6) * 3;
  const coils = [[0, -10, 46, 12], [wig, -30, 38, 12], [-wig, -48, 30, 11]];
  coils.forEach(([cx, cy, rx, ry], i) => {
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = col(i % 2 ? '#ffcf6a' : '#f0a63c'); ctx.fill(); inkStroke(2.6);
    ctx.beginPath(); for (let k = -rx + 10; k < rx - 6; k += 12) { ctx.moveTo(cx + k, cy - ry + 3); ctx.lineTo(cx + k + 5, cy + ry - 3); } inkStroke(1.6, 0.45);
  });
  // 목과 머리
  ctx.beginPath(); ctx.moveTo(-8, -56); ctx.quadraticCurveTo(4, -70, 14, -70); inkStroke(16); ctx.strokeStyle = col('#ffcf6a'); ctx.lineWidth = 11; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(20, -74, 24, 16, -0.1, 0, Math.PI * 2); ctx.fillStyle = col('#f0a63c'); ctx.fill(); inkStroke(2.6);
  // 머리 위 모래시계
  ctx.save(); ctx.translate(14, -96); ctx.rotate(B.t * (angry ? 2 : 0.6));
  ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(8, -10); ctx.lineTo(-8, 10); ctx.lineTo(8, 10); ctx.closePath(); ctx.fillStyle = col('#fff6dc'); ctx.fill(); inkStroke(2);
  ctx.beginPath(); ctx.moveTo(-4, 7); ctx.lineTo(4, 7); ctx.lineTo(0, 2); ctx.closePath(); ctx.fillStyle = '#e0a040'; ctx.fill();
  ctx.restore();
  bossEye(24, -78, 7, angry, '#2f7d4a');
  if (Math.sin(B.t * 3) > 0.3) { ctx.beginPath(); ctx.moveTo(43, -70); ctx.lineTo(54, -68); ctx.lineTo(58, -72); ctx.moveTo(54, -68); ctx.lineTo(58, -64); ctx.strokeStyle = '#e0324a'; ctx.lineWidth = 2; ctx.stroke(); }
}
function bossEraser(col, angry) {       // 지우개 왕
  ctx.save(); ctx.rotate(Math.sin(B.t * 2) * 0.04);
  rrect(ctx, -42, -80, 84, 52, 10); ctx.fillStyle = col('#ff8fb4'); ctx.fill(); inkStroke(2.8);
  ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(-36, -74, 50, 5);
  rrect(ctx, -46, -34, 92, 34, 4); ctx.fillStyle = col('#4fa8ef'); ctx.fill(); inkStroke(2.8);
  ctx.fillStyle = col('#ffffff'); ctx.fillRect(-46, -22, 92, 9);
  ctx.beginPath(); ctx.moveTo(-46, -22); ctx.lineTo(46, -22); ctx.moveTo(-46, -13); ctx.lineTo(46, -13); inkStroke(1.6);
  ctx.fillStyle = INK; ctx.font = '900 8px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.save(); ctx.scale(B.face, 1); ctx.fillText('E R A S E R', 0, -17.5); ctx.restore();
  bossEye(-14, -56, 9, angry); bossEye(14, -56, 9, angry);
  ctx.beginPath(); ctx.moveTo(-10, -38); ctx.quadraticCurveTo(0, angry ? -44 : -34, 10, -38); inkStroke(2.6);
  // 왕관
  ctx.beginPath(); ctx.moveTo(-22, -80); ctx.lineTo(-24, -98); ctx.lineTo(-12, -88); ctx.lineTo(0, -104); ctx.lineTo(12, -88); ctx.lineTo(24, -98); ctx.lineTo(22, -80); ctx.closePath();
  ctx.fillStyle = col('#ffd84a'); ctx.fill(); inkStroke(2.4);
  ctx.restore();
  // 지우개 가루
  for (let i = 0; i < 4; i++) {
    const t = (B.t * 0.8 + i / 4) % 1;
    ctx.beginPath(); ctx.ellipse(-30 + i * 20, -4 + t * 10, 3, 2, i, 0, Math.PI * 2); ctx.fillStyle = `rgba(255,150,190,${1 - t})`; ctx.fill();
  }
}

// ----- 주인공: 잉크 요정 잉키 -----
function drawPlayer() {
  shadow(P.x + P.w / 2, P.y + P.h, 13);
  if (P.inv > 0 && Math.floor(P.inv * 14) % 2 === 0 && G.state === 'play') return;
  const x = P.x - camX + P.w / 2, y = P.y + P.h;
  let sx = 1 / P.squash, sy = P.squash;
  if (!P.onGround) { const k = clamp(-P.vy / 2500, -0.12, 0.15); sy *= 1 + k; sx *= 1 - k; }
  ctx.save();
  ctx.translate(x, y); ctx.scale(sx * P.facing, sy);
  const step = P.onGround && Math.abs(P.vx) > 10 ? Math.sin(P.run) * 4 : 0;
  // 발
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 6 + s * step, -2, 5.5, 3.5, 0, 0, Math.PI * 2); ctx.fillStyle = '#1c1d4a'; ctx.fill(); inkStroke(1.6); }
  // 목도리 꼬리 (몸 뒤)
  const fl = Math.sin(G.time * 14) * 3;
  ctx.beginPath(); ctx.moveTo(-8, -19); ctx.quadraticCurveTo(-18, -22 + fl, -24, -15 + fl); ctx.lineTo(-20, -12 + fl); ctx.quadraticCurveTo(-14, -15, -8, -14); ctx.closePath();
  ctx.fillStyle = '#ff5a6e'; ctx.fill(); inkStroke(1.8);
  // 잉크 방울 몸
  ctx.beginPath();
  ctx.moveTo(2, -38);
  ctx.bezierCurveTo(8, -30, 15, -22, 14, -13);
  ctx.bezierCurveTo(14, -4, 7, 0, 0, 0);
  ctx.bezierCurveTo(-7, 0, -14, -4, -14, -13);
  ctx.bezierCurveTo(-14, -23, -4, -29, 2, -38);
  ctx.closePath();
  const bg = ctx.createLinearGradient(-14, -38, 14, 0);
  bg.addColorStop(0, '#4a52c8'); bg.addColorStop(1, '#23257a');
  ctx.fillStyle = bg; ctx.fill(); inkStroke(2.4);
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.beginPath(); ctx.ellipse(-7, -19, 2.6, 5, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-4, -27, 1.6, 0, Math.PI * 2); ctx.fill();
  // 목도리
  ctx.beginPath(); ctx.moveTo(-13, -17); ctx.quadraticCurveTo(0, -12, 13, -17); ctx.lineTo(13, -12); ctx.quadraticCurveTo(0, -7, -13, -12); ctx.closePath();
  ctx.fillStyle = '#ff5a6e'; ctx.fill(); inkStroke(1.8);
  // 눈
  for (const [ex, er] of [[3, 4.2], [10, 3.6]]) {
    ctx.beginPath(); ctx.ellipse(ex, -23, er, er * 1.2, 0, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); inkStroke(1.2);
    ctx.beginPath(); ctx.arc(ex + 1.2, -22.5, er * 0.5, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
    ctx.beginPath(); ctx.arc(ex + 0.5, -24, er * 0.2, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,120,150,.6)'; ctx.beginPath(); ctx.ellipse(-1, -17.5, 2.6, 1.6, 0, 0, Math.PI * 2); ctx.fill();
  // 붓
  const rc = P.recoil * 30;
  ctx.save(); ctx.translate(10 - rc, -12); ctx.rotate(-0.35);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(16, 0); inkStroke(4.2); ctx.strokeStyle = '#a8743c'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(16, -3); ctx.quadraticCurveTo(26, 0, 16, 3); ctx.closePath(); ctx.fillStyle = BULLET_COLORS[0]; ctx.fill(); inkStroke(1.6);
  ctx.restore();
  ctx.restore();
}

const BULLET_COLORS = ['#ffcc33', '#4fb0ff', '#ff6fa8', '#4fd17a', '#b48cff', '#ff9a4a'];
function drawBullets() {
  for (const b of bullets) {
    const idx = G.weapon.fns.findIndex(o => o.fn === b.fn);
    const col = BULLET_COLORS[(idx < 0 ? 0 : idx) % BULLET_COLORS.length];
    const n = b.trail.length / 2;
    for (let i = 0; i < b.trail.length - 2; i += 2) {
      const k = (i / 2 + 1) / n;
      ctx.beginPath(); ctx.moveTo(b.trail[i] - camX, b.trail[i + 1]); ctx.lineTo(b.trail[i + 2] - camX, b.trail[i + 3]);
      ctx.strokeStyle = col; ctx.globalAlpha = 0.25 + 0.6 * k; ctx.lineWidth = 1 + 5 * k; ctx.lineCap = 'round'; ctx.stroke();
    }
    if (n) { ctx.beginPath(); ctx.moveTo(b.trail[b.trail.length - 2] - camX, b.trail[b.trail.length - 1]); ctx.lineTo(b.x - camX, b.y); ctx.lineWidth = 6; ctx.stroke(); }
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(b.x - camX, b.y, 5.5, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); inkStroke(2);
    ctx.beginPath(); ctx.arc(b.x - camX - 1.5, b.y - 1.5, 1.8, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  }
  for (const b of ebullets) {
    const x = b.x - camX;
    ctx.beginPath(); ctx.arc(x, b.y, b.r + 3, 0, Math.PI * 2); ctx.fillStyle = hexA(b.color.length === 7 ? b.color : '#ff5a8a', 0.25); ctx.fill();
    ctx.beginPath(); ctx.arc(x, b.y, b.r, 0, Math.PI * 2); ctx.fillStyle = b.color; ctx.fill(); inkStroke(2);
    ctx.beginPath(); ctx.arc(x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.32, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill();
  }
}

function drawFx() {
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.t * 2, 0, 1);
    ctx.beginPath(); ctx.arc(p.x - camX, p.y, p.size * 0.6, 0, Math.PI * 2); ctx.fillStyle = p.color; ctx.fill();
    if (p.size > 4.5) { ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(42,36,64,.5)'; ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const p of popups) {
    ctx.globalAlpha = clamp(p.t * 1.5, 0, 1);
    ctx.font = `900 ${p.size}px system-ui, sans-serif`;
    ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = INK;
    ctx.strokeText(p.text, p.x - camX, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x - camX, p.y);
  }
  ctx.globalAlpha = 1;
}

// 종이 결 + 가장자리 어둡게
function drawPaperOverlay() {
  if (!paperPat) paperPat = ctx.createPattern(paper, 'repeat');
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = paperPat; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.restore();
  const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.45, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.68);
  vg.addColorStop(0, 'rgba(60,40,30,0)'); vg.addColorStop(1, 'rgba(60,40,30,.28)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawSigns() {
  for (const s of L.signs) {
    const x = s.col * T - camX, y = s.row * T;
    if (x < -80 || x > VIEW_W + 80) continue;
    ctx.fillStyle = '#7a4a26'; ctx.fillRect(x - 3, y + 30, 6, 50);
    ctx.fillStyle = '#f3e3c3'; rrect(ctx, x - 62, y - 22, 124, 54, 8); ctx.fill();
    ctx.strokeStyle = '#7a4a26'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#4a2c14'; ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    s.lines.forEach((ln, i) => ctx.fillText(ln, x, y - 6 + i * 20));
  }
  // 보스 방 입구 표시
  const ax = (L.arena.c0 - 3) * T - camX;
  if (!B && ax > -100 && ax < VIEW_W + 100) {
    const y = (L.arena.h - 3) * T;
    ctx.fillStyle = '#5a2a2a'; ctx.fillRect(ax - 3, y + 20, 6, 76);
    ctx.fillStyle = '#2a1520'; rrect(ctx, ax - 56, y - 22, 112, 46, 8); ctx.fill();
    ctx.fillStyle = '#ff6b6b'; ctx.font = '900 18px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('☠ 보스 ☠', ax, y + 1);
  }
}

function drawCoins() {
  for (const c of L.coins) {
    if (c.taken) continue;
    const x = c.x - camX;
    if (x < -20 || x > VIEW_W + 20) continue;
    const w = Math.abs(Math.cos(c.phase)) * 9 + 2;
    const y = c.y + Math.sin(c.phase * 0.6) * 2;
    ctx.fillStyle = '#c98a12'; ctx.beginPath(); ctx.ellipse(x, y, w + 1.5, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(x, y, w, 10.5, 0, 0, Math.PI * 2); ctx.fill();
    if (w > 5) { ctx.fillStyle = '#fff3b0'; ctx.fillRect(x - 1.5, y - 6, 3, 12); }
    ctx.beginPath(); ctx.ellipse(x, y, w + 1.5, 12, 0, 0, Math.PI * 2); inkStroke(1.8);
  }
}

function hudText(txt, x, y, align = 'left', size = 20, color = '#fff') {
  ctx.font = `900 ${size}px system-ui, sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.strokeText(txt, x, y);
  ctx.fillStyle = color; ctx.fillText(txt, x, y);
}
function drawHUD() {
  for (let i = 0; i < G.maxHearts; i++) heart(24 + i * 30, 26, i < G.hearts);
  const cx = 24 + G.maxHearts * 30 + 16;
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(cx, 26, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
  hudText('× ' + G.coins, cx + 14, 26);
  hudText('점수 ' + G.score, VIEW_W - 20, 26, 'right');
  hudText(`${String(L.lvl).padStart(2, '0')} ${L.theme.name}`, VIEW_W - 20, 52, 'right', 15, '#ffe9a8');

  // 무기 수식
  ctx.font = 'italic 900 20px "Times New Roman", serif';
  const wt = G.weapon.text;
  const ww = ctx.measureText(wt).width + 30;
  ctx.save(); ctx.translate(12, VIEW_H - 46); ctx.rotate(-0.015);
  rrect(ctx, 3, 3, ww, 34, 6); ctx.fillStyle = 'rgba(42,36,64,.35)'; ctx.fill();
  rrect(ctx, 0, 0, ww, 34, 6); ctx.fillStyle = '#fffaf0'; ctx.fill(); inkStroke(2.2);
  ctx.fillStyle = 'rgba(255,200,90,.55)'; ctx.fillRect(ww / 2 - 18, -6, 36, 11);
  ctx.restore();
  ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(wt, 27, VIEW_H - 29);
  const newParts = G.inv.length;
  hudText(`F 궤적 공방${newParts ? `  (보유 파츠 ${newParts})` : ''}`, ww + 24, VIEW_H - 29, 'left', 13, newParts ? '#9fe0ff' : '#dde');

  if (B && !B.gone) {
    const w = 460, x = VIEW_W / 2 - w / 2, y = 70;
    hudText(B.th.name, VIEW_W / 2, y - 12, 'center', 18, '#ffd0d0');
    rrect(ctx, x, y, w, 16, 6); ctx.fillStyle = '#fffaf0'; ctx.fill();
    ctx.fillStyle = B.hp < B.max / 2 ? '#ff2d55' : '#ff7a59';
    rrect(ctx, x + 2, y + 2, Math.max(0, (w - 4) * B.hp / B.max), 12, 4); ctx.fill();
    ctx.save(); rrect(ctx, x, y, w, 16, 6); ctx.clip(); ctx.beginPath();
    for (let i = 0; i < w + 16; i += 8) { ctx.moveTo(x + i, y + 16); ctx.lineTo(x + i + 16, y); } inkStroke(1, 0.15); ctx.restore();
    rrect(ctx, x, y, w, 16, 6); inkStroke(2.4);
  }

  if (G.banner > 0) {
    const a = clamp(Math.min(G.banner, 2.8 - G.banner) * 2, 0, 1);
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.moveTo(0, VIEW_H / 2 - 58);
    for (let x = 0; x <= VIEW_W; x += 24) ctx.lineTo(x, VIEW_H / 2 - 60 + (hash(x) * 8));
    for (let x = VIEW_W; x >= 0; x -= 24) ctx.lineTo(x, VIEW_H / 2 + 50 - (hash(x + 7) * 8));
    ctx.closePath(); ctx.fillStyle = 'rgba(255,250,238,.95)'; ctx.fill(); inkStroke(2, 0.6);
    hudText(`STAGE ${String(L.lvl).padStart(2, '0')}${L.loop ? `  (${L.loop + 1}회차)` : ''}`, VIEW_W / 2, VIEW_H / 2 - 25, 'center', 20, '#ffd23f');
    hudText(L.theme.name, VIEW_W / 2, VIEW_H / 2 + 15, 'center', 40);
    ctx.globalAlpha = 1;
  }
}
function heart(x, y, full) {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, 8); ctx.bezierCurveTo(-14, -2, -10, -14, 0, -6); ctx.bezierCurveTo(10, -14, 14, -2, 0, 8);
  ctx.fillStyle = full ? '#ff4d73' : 'rgba(255,250,240,.75)'; ctx.fill();
  if (full) { ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(-5, -4, 2.5, 1.6, -0.6, 0, Math.PI * 2); ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(0, 8); ctx.bezierCurveTo(-14, -2, -10, -14, 0, -6); ctx.bezierCurveTo(10, -14, 14, -2, 0, 8); inkStroke(2.2);
  ctx.restore();
}

function draw() {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawBackground();
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 20, (Math.random() - 0.5) * shake * 20);
  drawSigns();
  const c0 = Math.max(0, Math.floor(camX / T) - 1), c1 = Math.min(L.cols - 1, Math.ceil((camX + VIEW_W) / T) + 1);
  for (let c = c0; c <= c1; c++) {
    for (let r = 0; r < ROWS; r++) {
      const t = L.tiles[r * L.cols + c];
      if (t) drawTile(t, c, r, c * T - camX, r * T);
    }
  }
  drawHazards();
  drawCoins();
  drawEnemies();
  drawBoss();
  drawPlayer();
  drawBullets();
  drawFx();
  ctx.restore();
  drawPaperOverlay();
  if (G.state !== 'title') drawHUD();
}

// ---------- 화면 크기 ----------
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const k = Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H);
  const cw = Math.floor(VIEW_W * k), ch = Math.floor(VIEW_H * k);
  canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
  canvas.width = Math.floor(cw * dpr); canvas.height = Math.floor(ch * dpr);
  scale = canvas.width / VIEW_W;
}
addEventListener('resize', resize);
resize();

// ---------- 메인 루프 ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 1 / 20);
  last = now;
  if (G.state === 'play' || G.state === 'clear' || G.state === 'over') {
    const steps = dt > 1 / 70 ? 2 : 1;
    for (let i = 0; i < steps; i++) {
      if (G.state === 'play') update(dt / steps);
      else { G.time += dt / steps; if (B) updateBoss(dt / steps); }
      updateFx(dt / steps);
    }
  } else if (G.state === 'title') {
    G.time += dt;
    camX += 30 * dt;
    if (camX > L.cols * T - VIEW_W) camX = 0;
  }
  draw();
  requestAnimationFrame(frame);
}
L = genLevel(1);
P.x = -100;
requestAnimationFrame(frame);

window.__mj = { G, P, get L() { return L; }, get B() { return B; }, newGame, startLevel, buildWeapon, openForge, closeForge };
