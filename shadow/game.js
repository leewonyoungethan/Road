import { W, H, PLAYER, LEVELS, objectAt, sunPos, computeShadows, shadowSurfaces, clampLight } from './levels.js';

const $ = (id) => document.getElementById(id);
const cv = $('c'), ctx = cv.getContext('2d');
const sh = document.createElement('canvas'), sctx = sh.getContext('2d');
const tex = document.createElement('canvas'), tctx = tex.getContext('2d');

// ---------------------------------------------------------------- layout
let dpr = 1, cw = 0, ch = 0, scale = 1, ox = 0, oy = 0;
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  cw = innerWidth; ch = innerHeight;
  for (const c of [cv, sh, tex]) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
  if (document.body.classList.contains('touch')) { // thumbs float over the wall, so use the whole screen
    const sa = safeArea(), top = sa.t + 50, side = Math.max(sa.l, sa.r, 10);
    scale = Math.min((cw - 2 * side) / W, (ch - top - sa.b - 6) / H);
    ox = (cw - W * scale) / 2; oy = top + (ch - top - sa.b - H * scale) * 0.35;
  } else {
    scale = Math.min(cw / (W + 20), ch / (H + 40));
    ox = (cw - W * scale) / 2; oy = (ch - H * scale) / 2 + Math.min(14, ch * 0.02);
  }
  buildTexture();
}
function safeArea() {
  const cs = getComputedStyle($('safe')), n = (k) => parseFloat(cs[k]) || 0;
  return { t: n('paddingTop'), r: n('paddingRight'), b: n('paddingBottom'), l: n('paddingLeft') };
}
const toWorld = (c) => c.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
const screenToWorld = (px, py) => ({ x: (px - ox) / scale, y: (py - oy) / scale });
const view = () => ({ x0: -ox / scale, y0: -oy / scale, x1: (cw - ox) / scale, y1: (ch - oy) / scale });

function rnd(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }
function buildTexture() { // plaster wall: bricks + speckle, drawn once per resize
  const r = rnd(7), v = view();
  tctx.setTransform(1, 0, 0, 1, 0, 0);
  tctx.clearRect(0, 0, tex.width, tex.height);
  toWorld(tctx);
  tctx.strokeStyle = 'rgba(60,40,30,0.35)'; tctx.lineWidth = 1.2;
  const bh = 36, bw = 92;
  for (let y = Math.floor(v.y0 / bh) * bh; y < v.y1; y += bh) {
    tctx.beginPath(); tctx.moveTo(v.x0, y); tctx.lineTo(v.x1, y); tctx.stroke();
    const off = (Math.round(y / bh) % 2) * bw / 2;
    for (let x = Math.floor(v.x0 / bw) * bw + off; x < v.x1; x += bw) { tctx.beginPath(); tctx.moveTo(x, y); tctx.lineTo(x, y + bh); tctx.stroke(); }
  }
  for (let i = 0; i < 2600; i++) {
    const x = v.x0 + r() * (v.x1 - v.x0), y = v.y0 + r() * (v.y1 - v.y0);
    tctx.fillStyle = r() < 0.5 ? 'rgba(70,45,30,0.18)' : 'rgba(255,240,220,0.12)';
    tctx.fillRect(x, y, 1 + r() * 2.5, 1 + r() * 2.5);
  }
}

// ---------------------------------------------------------------- audio
let ac = null;
function beep(freq, dur = 0.12, type = 'sine', vol = 0.08, slide = 0) {
  try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
  } catch { /* audio unavailable */ }
}

// ---------------------------------------------------------------- save
const SAVE_KEY = 'shadowstep.v1';
let save = { unlocked: 0, stars: {} };
try { save = { ...save, ...JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') }; } catch { /* ignore */ }
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ } };

// ---------------------------------------------------------------- state
let li = 0, level = LEVELS[0], light, shadows = [], surfaces = [];
let player, stars, t = 0, mode = 'title', dragging = null, touchedLight = false, clearTimer = 0, flash = 0, particles = [];
const keys = { left: false, right: false, jump: false };
let jumpBuffer = 0, coyote = 0;

function loadLevel(i) {
  li = i; level = LEVELS[i];
  light = { ...level.light };
  t = 0; touchedLight = false; particles = [];
  stars = level.stars.map((s) => ({ ...s, got: false }));
  spawn();
  updateShadows();
  $('lvname').innerHTML = `<b>${i + 1}</b>${level.name}`;
  updateStarCount();
  showHint(level.hint);
  mode = 'play';
  for (const s of ['title', 'select', 'clear']) $(s).classList.remove('on');
}
function spawn() {
  const s = level.ledges[0];
  player = { x: s.x + 40, y: s.y, vx: 0, vy: 0, ground: null, u: 0, face: 1, squash: 0, walk: 0, enter: 0 };
}
function updateStarCount() { $('starcount').textContent = `★ ${stars.filter((s) => s.got).length}/${stars.length}`; }
let hintTimer = 0;
function showHint(text) { $('hint').textContent = text; $('hint').classList.remove('hide'); hintTimer = 9; }

function updateShadows() {
  shadows = computeShadows(level, light, t);
  surfaces = shadowSurfaces(shadows);
}

const door = () => { const g = level.ledges.at(-1); return { x: g.x + g.w - 70, y: g.y - 62, w: 44, h: 62 }; };

// ---------------------------------------------------------------- physics
function step(dt) {
  t += dt;
  const before = new Map(shadows.map((s) => [s.id, s]));
  updateShadows();
  const p = player, hw = PLAYER.w / 2;

  if (mode === 'clear') { p.enter = Math.min(1, p.enter + dt * 2); clearTimer -= dt; if (clearTimer <= 0) showClear(); return; }

  // ride the shadow we stand on (it moves when the light or the prop moves)
  if (p.ground && p.ground.type === 'shadow') {
    const r = shadows[p.ground.id], r0 = before.get(p.ground.id);
    if (r && r0) { p.x = r.x + p.u * r.w; p.y = r.y; }
  }

  const dir = stick && Math.abs(stick.axis) > 0 ? stick.axis : (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const target = dir * PLAYER.speed;
  p.vx += (target - p.vx) * Math.min(1, dt * (p.ground ? 16 : 8));
  if (dir) p.face = Math.sign(dir);

  coyote = p.ground ? 0.09 : coyote - dt;
  jumpBuffer -= dt;
  if (jumpBuffer > 0 && coyote > 0) {
    p.vy = -PLAYER.jumpV; p.ground = null; coyote = 0; jumpBuffer = 0; p.squash = -0.25;
    beep(420, 0.12, 'triangle', 0.05, 1.6);
  }
  if (!keys.jump && p.vy < -200) p.vy += PLAYER.g * dt * 1.2; // short hop when released

  p.vy += PLAYER.g * dt;
  const prevY = p.y;
  p.x = Math.max(hw, Math.min(W - hw, p.x + p.vx * dt));
  p.y += p.vy * dt;

  const wasGround = !!p.ground;
  p.ground = null;
  if (p.vy >= 0) {
    let best = null;
    const test = (x0, x1, y, ref) => {
      if (p.x + hw - 3 > x0 && p.x - hw + 3 < x1 && prevY <= y + 1 && p.y >= y && (!best || y < best.y)) best = { y, ref };
    };
    level.ledges.forEach((l, i) => test(l.x, l.x + l.w, l.y, { type: 'ledge', id: i }));
    for (const s of surfaces) test(s.x0, s.x1, s.y, { type: 'shadow', id: s.id });
    if (best) {
      if (!wasGround && p.vy > 300) { buzz(p.vy > 700 ? 18 : 8); p.squash = 0.3; puff(p.x, best.y, 5); beep(160, 0.08, 'sine', 0.05, 0.7); }
      p.y = best.y; p.vy = 0; p.ground = best.ref;
      if (best.ref.type === 'shadow') { const r = shadows[best.ref.id]; p.u = (p.x - r.x) / r.w; }
    }
  }
  p.squash *= Math.pow(0.001, dt);
  p.walk += Math.abs(p.vx) * dt * 0.06;

  for (const s of stars) {
    if (!s.got && Math.hypot(s.x - p.x, s.y - (p.y - 15)) < 26) {
      s.got = true; updateStarCount(); puff(s.x, s.y, 12, '#ffd98a');
      buzz([20, 40, 20]); beep(880, 0.1, 'sine', 0.06); setTimeout(() => beep(1320, 0.16, 'sine', 0.05), 80);
    }
  }
  const d = door();
  if (p.x + hw > d.x + 8 && p.x - hw < d.x + d.w - 8 && p.y > d.y + 10 && p.y - PLAYER.h < d.y + d.h) win();

  if (p.y > H + 90) { flash = 1; buzz(60); beep(200, 0.35, 'sawtooth', 0.04, 0.3); spawn(); }

  for (const q of particles) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 300 * dt; q.life -= dt; }
  particles = particles.filter((q) => q.life > 0);
  flash = Math.max(0, flash - dt * 2.5);
  if (hintTimer > 0 && (hintTimer -= dt) <= 0) $('hint').classList.add('hide');
}

function puff(x, y, n, color = 'rgba(40,30,55,0.8)') {
  for (let i = 0; i < n; i++) particles.push({ x, y, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 150, life: 0.4 + Math.random() * 0.4, color });
}

function win() {
  buzz([30, 60, 30, 60, 80]);
  mode = 'clear'; clearTimer = 0.9; player.vx = 0;
  const got = stars.filter((s) => s.got).length;
  save.stars[li] = Math.max(save.stars[li] || 0, got);
  save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length - 1, li + 1));
  persist();
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.22, 'triangle', 0.05), i * 110));
}
function showClear() {
  if ($('clear').classList.contains('on')) return;
  const got = stars.filter((s) => s.got).length, last = li === LEVELS.length - 1;
  $('clearTitle').textContent = last ? '모든 그림자를 건넜어요!' : `${level.name} 통과!`;
  $('clearStars').textContent = '★'.repeat(got) + '☆'.repeat(stars.length - got);
  $('clearMsg').textContent = got < stars.length ? '빛을 다르게 비추면 다른 길이 보여요. 남은 별을 찾아볼까요?' : '완벽해요!';
  $('btnNext').textContent = last ? '스테이지 목록' : '다음 스테이지 →';
  $('clear').classList.add('on');
}

// ---------------------------------------------------------------- render
function lightOrigin() { return light.type === 'lamp' ? { x: light.x, y: light.y } : sunPos(light); }

function render(time) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#16111d'; ctx.fillRect(0, 0, cv.width, cv.height);
  toWorld(ctx);
  const v = view(), L = lightOrigin();

  // lit wall
  let grad;
  if (light.type === 'lamp') {
    grad = ctx.createRadialGradient(L.x, L.y, 10, L.x, L.y, 820);
    grad.addColorStop(0, '#fff0cf'); grad.addColorStop(0.18, '#ecc996'); grad.addColorStop(0.55, '#a77d5c'); grad.addColorStop(1, '#2b1f2b');
  } else {
    const c = { x: light.cx, y: light.cy };
    grad = ctx.createLinearGradient(L.x, L.y, c.x + (c.x - L.x) * 0.6, c.y + (c.y - L.y) * 0.6);
    grad.addColorStop(0, '#fff2d2'); grad.addColorStop(0.5, '#e7c08c'); grad.addColorStop(1, '#9c6f55');
  }
  ctx.fillStyle = grad; ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.9; ctx.drawImage(tex, 0, 0); ctx.restore();

  // the void under everything
  const vg = ctx.createLinearGradient(0, H - 70, 0, H + 40);
  vg.addColorStop(0, 'rgba(14,9,20,0)'); vg.addColorStop(1, 'rgba(14,9,20,0.95)');
  ctx.fillStyle = vg; ctx.fillRect(v.x0, H - 70, v.x1 - v.x0, v.y1 - H + 70);

  // shadows (drawn as one union so overlaps don't double-darken)
  sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.clearRect(0, 0, sh.width, sh.height);
  toWorld(sctx);
  sctx.fillStyle = '#140e1c'; sctx.shadowColor = '#140e1c'; sctx.shadowBlur = 9 * dpr * scale;
  for (const s of shadows) sctx.fillRect(s.x, s.y, s.w, s.h);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.86; ctx.drawImage(sh, 0, 0); ctx.restore();

  // walkable edges glow faintly
  ctx.save();
  ctx.strokeStyle = 'rgba(176,150,255,0.75)'; ctx.lineWidth = 2; ctx.shadowColor = 'rgba(176,150,255,0.9)'; ctx.shadowBlur = 8 * dpr * scale;
  ctx.beginPath();
  for (const s of surfaces) if (s.y < H + 40) { ctx.moveTo(s.x0, s.y + 1); ctx.lineTo(s.x1, s.y + 1); }
  ctx.stroke(); ctx.restore();

  // projection rays while steering the light
  if (dragging && light.type === 'lamp') {
    ctx.save(); ctx.strokeStyle = 'rgba(255,236,190,0.16)'; ctx.lineWidth = 1; ctx.setLineDash([4, 6]); ctx.beginPath();
    for (const s of shadows) for (const [cx, cy] of [[s.x, s.y], [s.x + s.w, s.y]]) { ctx.moveTo(L.x, L.y); ctx.lineTo(cx, cy); }
    ctx.stroke(); ctx.restore();
  }

  drawLedges();
  drawDoor(time);
  drawProps();
  drawStars(time);
  drawPlayer();
  for (const q of particles) { ctx.globalAlpha = Math.min(1, q.life * 2); ctx.fillStyle = q.color; ctx.fillRect(q.x - 2, q.y - 2, 4, 4); }
  ctx.globalAlpha = 1;
  drawLight(time);

  drawTouchUI(time);
  if (flash > 0) { ctx.fillStyle = `rgba(10,6,14,${flash * 0.6})`; ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0); }
}

function drawLedges() {
  for (const l of level.ledges) {
    ctx.fillStyle = '#5b4a52'; ctx.fillRect(l.x, l.y, l.w, 20);
    ctx.fillStyle = '#8a7377'; ctx.fillRect(l.x, l.y, l.w, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(l.x, l.y + 20, l.w, 6);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
    for (let x = l.x + 30; x < l.x + l.w; x += 46) { ctx.beginPath(); ctx.moveTo(x, l.y + 4); ctx.lineTo(x, l.y + 20); ctx.stroke(); }
  }
}

function drawDoor(time) {
  const d = door();
  ctx.save();
  ctx.shadowColor = 'rgba(255,214,140,0.9)'; ctx.shadowBlur = (14 + Math.sin(time / 400) * 5) * dpr * scale;
  ctx.fillStyle = '#ffe2a6';
  ctx.beginPath(); ctx.moveTo(d.x, d.y + d.h); ctx.lineTo(d.x, d.y + d.w / 2); ctx.arc(d.x + d.w / 2, d.y + d.w / 2, d.w / 2, Math.PI, 0); ctx.lineTo(d.x + d.w, d.y + d.h); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#4b3a3f'; ctx.lineWidth = 4; ctx.stroke();
}

function drawProps() {
  for (const o0 of level.objects) {
    const o = objectAt(o0, t);
    ctx.save();
    ctx.strokeStyle = 'rgba(60,45,40,0.55)'; ctx.lineWidth = 1;
    if (o.kind === 'weight') {
      const px = o0.x + o0.w / 2; ctx.beginPath(); ctx.moveTo(px, -30); ctx.lineTo(o.x + o.w / 2, o.y); ctx.stroke();
    } else if (o.kind !== 'trunk' && o.kind !== 'leaf') {
      ctx.beginPath(); ctx.moveTo(o.x + 6, o.y); ctx.lineTo(o.x + 6, -30); ctx.moveTo(o.x + o.w - 6, o.y); ctx.lineTo(o.x + o.w - 6, -30); ctx.stroke();
    }
    // nearer the light = drawn a bit lighter so depth reads at a glance
    const depth = o.d / 320, a = 0.55 + depth * 0.3;
    const col = { plank: [176, 126, 82], box: [150, 104, 70], weight: [110, 104, 120], leaf: [92, 140, 88], trunk: [110, 78, 58] }[o.kind] || [150, 110, 80];
    const lit = (k) => `rgba(${col.map((c) => Math.min(255, Math.round(c * k))).join(',')},${a})`;
    if (o.kind === 'leaf') {
      ctx.fillStyle = lit(1);
      ctx.beginPath(); ctx.ellipse(o.x + o.w / 2, o.y + o.h / 2, o.w / 2, o.h / 2 + 4, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = lit(1); ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.fillStyle = lit(1.3); ctx.fillRect(o.x, o.y, o.w, Math.min(4, o.h / 3));
      if (o.kind === 'box') { ctx.strokeStyle = lit(0.7); ctx.strokeRect(o.x + 0.5, o.y + 0.5, o.w - 1, o.h - 1); }
    }
    ctx.restore();
  }
}

function drawStars(time) {
  for (const s of stars) {
    if (s.got) continue;
    const r = 9 + Math.sin(time / 300 + s.x) * 1.2, rot = time / 900;
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(rot);
    ctx.shadowColor = 'rgba(255,210,120,1)'; ctx.shadowBlur = 14 * dpr * scale;
    ctx.fillStyle = '#ffd98a'; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r, a = (i / 10) * Math.PI * 2 - Math.PI / 2; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
}

function drawPlayer() {
  const p = player, w = PLAYER.w, h = PLAYER.h;
  const sq = p.squash, sx = 1 + sq * 0.6, sy = 1 - sq * 0.6;
  const shrink = 1 - p.enter * 0.8;
  ctx.save();
  ctx.translate(p.x, p.y); ctx.scale(sx * shrink, sy * shrink); ctx.globalAlpha = 1 - p.enter * 0.7;
  const bob = p.ground ? Math.abs(Math.sin(p.walk)) * 2 : 0;
  // feet
  ctx.fillStyle = '#1d1526';
  const step = p.ground && Math.abs(p.vx) > 20 ? Math.sin(p.walk) * 4 : 0;
  ctx.fillRect(-7 + step, -5, 6, 5); ctx.fillRect(1 - step, -5, 6, 5);
  // body with warm rim light so it reads on top of dark shadows
  ctx.shadowColor = 'rgba(255,220,160,0.85)'; ctx.shadowBlur = 7 * dpr * scale;
  ctx.fillStyle = '#2a2036';
  ctx.beginPath(); ctx.roundRect(-w / 2, -h - bob, w, h - 3, [11, 11, 6, 6]); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,214,160,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
  // eyes
  ctx.fillStyle = '#fff6e0';
  const ex = p.face * 3;
  ctx.beginPath(); ctx.ellipse(ex - 4, -h + 11 - bob, 2.4, 3.4, 0, 0, Math.PI * 2); ctx.ellipse(ex + 4, -h + 11 - bob, 2.4, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawLight(time) {
  const L = lightOrigin();
  ctx.save();
  if (light.type === 'lamp') {
    const [x0, y0, x1, y1] = level.light.region;
    ctx.strokeStyle = 'rgba(255,236,190,0.22)'; ctx.setLineDash([6, 8]); ctx.lineWidth = 1.5;
    if (y0 === y1) { ctx.setLineDash([]); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(60,45,40,0.6)'; ctx.beginPath(); ctx.moveTo(x0 - 20, y0 - 22); ctx.lineTo(x1 + 20, y0 - 22); ctx.stroke(); }
    else if (dragging) ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    ctx.setLineDash([]);
    // hook + bulb
    ctx.strokeStyle = 'rgba(40,30,30,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L.x, L.y - 22); ctx.lineTo(L.x, L.y - 12); ctx.stroke();
    ctx.fillStyle = '#3b2d2a'; ctx.fillRect(L.x - 8, L.y - 15, 16, 6);
    ctx.shadowColor = 'rgba(255,230,170,1)'; ctx.shadowBlur = 30 * dpr * scale;
    ctx.fillStyle = '#fff6dc'; ctx.beginPath(); ctx.arc(L.x, L.y, 11, 0, Math.PI * 2); ctx.fill();
  } else {
    const [a0, a1] = level.light.range;
    ctx.strokeStyle = 'rgba(255,236,190,0.25)'; ctx.setLineDash([3, 9]); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(light.cx, light.cy, light.r, a0, a1); ctx.stroke(); ctx.setLineDash([]);
    ctx.shadowColor = 'rgba(255,220,140,1)'; ctx.shadowBlur = 40 * dpr * scale;
    ctx.fillStyle = '#fff1c4'; ctx.beginPath(); ctx.arc(L.x, L.y, 22, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,220,150,0.7)'; ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + time / 3000; ctx.beginPath(); ctx.moveTo(L.x + Math.cos(a) * 28, L.y + Math.sin(a) * 28); ctx.lineTo(L.x + Math.cos(a) * 36, L.y + Math.sin(a) * 36); ctx.stroke(); }
  }
  if (!touchedLight && mode === 'play') { // "drag me" pulse until the player first moves the light
    const k = (time / 1200) % 1;
    ctx.shadowBlur = 0; ctx.strokeStyle = `rgba(255,240,200,${0.7 * (1 - k)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(L.x, L.y, 18 + k * 40, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- input
const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'jump', ArrowUp: 'jump', KeyW: 'jump' };
addEventListener('keydown', (e) => {
  const k = KEYMAP[e.code];
  if (k) { e.preventDefault(); if (k === 'jump' && !keys.jump && mode === 'play') jumpBuffer = 0.12; keys[k] = true; }
  if (e.code === 'KeyR' && mode !== 'title') loadLevel(li);
  if (e.code === 'Escape') openSelect();
  if (e.code === 'Enter' && $('clear').classList.contains('on')) next();
});
addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });
addEventListener('blur', () => { keys.left = keys.right = keys.jump = false; });

function moveLight(w) {
  if (light.type === 'lamp') { light.x = w.x - dragging.dx; light.y = w.y - dragging.dy; }
  else {
    let a = Math.atan2(w.y - dragging.dy - light.cy, w.x - dragging.dx - light.cx);
    if (a < 0) a += Math.PI * 2;
    if (a < Math.PI) a = w.x > light.cx ? level.light.range[1] : level.light.range[0];
    light.a = a;
  }
  clampLight(level, light);
}

function buzz(pattern) { try { if (document.body.classList.contains('touch')) navigator.vibrate?.(pattern); } catch { /* not allowed */ } }

// ---- touch: two thumbs.
//  left thumb  → floating stick anywhere on the left 40%: slide = walk (analog), flick up or tap = jump
//  right thumb → the light: grab it directly, or drag anywhere else like a trackpad (finger never hides the lamp)
let stick = null, guide = { moved: false, jumped: false, lit: false };
const STICK_R = 54, LIGHT_GAIN = 1.5;

function startStick(e) {
  stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), axis: 0, travel: 0, armed: true, up: false, hist: [{ t: performance.now(), y: e.clientY }], peak: 0 };
}
function moveStick(e) {
  const k = stick;
  k.travel = Math.max(k.travel, Math.hypot(e.clientX - k.ox, e.clientY - k.oy));
  let dx = e.clientX - k.ox;
  if (Math.abs(dx) > STICK_R) { k.ox += dx - Math.sign(dx) * STICK_R; dx = Math.sign(dx) * STICK_R; } // origin follows the thumb
  k.x = e.clientX; k.y = e.clientY;
  const n = dx / STICK_R, dead = 0.16;
  k.axis = Math.abs(n) < dead ? 0 : Math.sign(n) * (0.35 + 0.65 * (Math.abs(n) - dead) / (1 - dead));
  if (k.axis) guide.moved = true;
  // flick up (fast upward motion) → jump; keeping the thumb up holds the jump high
  const now = performance.now();
  k.hist.push({ t: now, y: e.clientY });
  while (k.hist.length > 1 && now - k.hist[0].t > 140) k.hist.shift();
  if (k.armed && k.hist[0].y - e.clientY > 24) {
    k.armed = false; k.up = true; k.peak = e.clientY; keys.jump = true; if (mode === 'play') jumpBuffer = 0.12; guide.jumped = true; buzz(5);
  } else if (!k.armed) {
    k.peak = Math.min(k.peak, e.clientY);
    if (e.clientY > k.peak + 12) { k.armed = true; k.up = false; keys.jump = false; k.oy = e.clientY; k.hist = []; }
  }
  if (k.armed) k.oy = e.clientY; // vertical origin rides with the thumb, only the flick matters
}
function endStick() {
  const k = stick; stick = null; keys.jump = false;
  if (k && k.travel < 12 && performance.now() - k.t0 < 220 && mode === 'play') { // quick tap → full jump
    jumpBuffer = 0.12; keys.jump = true; guide.jumped = true; setTimeout(() => { if (!stick || !stick.up) keys.jump = false; }, 260);
  }
}

cv.addEventListener('pointerdown', (e) => {
  if (mode !== 'play') return;
  const touch = e.pointerType !== 'mouse';
  const w = screenToWorld(e.clientX, e.clientY), L = lightOrigin();
  const nearPx = Math.hypot(w.x - L.x, w.y - L.y) * scale;
  if (touch) {
    const leftZone = e.clientX < cw * 0.4;
    if (nearPx > 64 && leftZone) { if (!stick) { startStick(e); cv.setPointerCapture(e.pointerId); } return; }
    if (dragging) return; // one finger steers the light at a time
    // direct grab keeps the finger's offset; anywhere else drags relatively (trackpad style)
    dragging = { id: e.pointerId, sx: e.clientX, sy: e.clientY, L0: { ...L }, gain: nearPx <= 64 ? 1 : LIGHT_GAIN, dx: 0, dy: 0 };
    guide.lit = true; buzz(6);
  } else if (light.type === 'lamp') {
    const [x0, y0, x1, y1] = level.light.region;
    const inRegion = w.x > x0 - 40 && w.x < x1 + 40 && w.y > y0 - 40 && w.y < y1 + 40;
    if (nearPx / scale >= 60 && !inRegion) return;
    dragging = { id: e.pointerId, ...(nearPx / scale < 60 ? { dx: w.x - L.x, dy: w.y - L.y } : { dx: 0, dy: 0 }) };
    moveLight(w);
  } else { dragging = { id: e.pointerId, dx: 0, dy: 0 }; moveLight(w); }
  touchedLight = true;
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', (e) => {
  if (stick && e.pointerId === stick.id) return moveStick(e);
  if (dragging && e.pointerId === dragging.id) {
    if (dragging.L0) { // touch: light origin + finger delta
      const g = dragging.gain / scale;
      moveLight({ x: dragging.L0.x + (e.clientX - dragging.sx) * g, y: dragging.L0.y + (e.clientY - dragging.sy) * g });
    } else moveLight(screenToWorld(e.clientX, e.clientY));
    return;
  }
  if (e.pointerType === 'mouse' && mode === 'play') {
    const w = screenToWorld(e.clientX, e.clientY), L = lightOrigin();
    cv.style.cursor = Math.hypot(w.x - L.x, w.y - L.y) < 60 ? 'grab' : 'default';
  }
});
const endPointer = (e) => {
  if (stick && e.pointerId === stick.id) endStick();
  if (dragging && e.pointerId === dragging.id) dragging = null;
};
cv.addEventListener('pointerup', endPointer); cv.addEventListener('pointercancel', endPointer);
cv.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('blur', () => { stick = null; dragging = null; });

function setTouch() {
  if (document.body.classList.contains('touch')) return;
  document.body.classList.add('touch'); resize();
}
addEventListener('touchstart', setTouch, { passive: true });
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');

function drawTouchUI(time) {
  if (!document.body.classList.contains('touch') || mode !== 'play') return;
  ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (stick) {
    const k = stick, kx = k.ox + Math.max(-STICK_R, Math.min(STICK_R, k.x - k.ox)), ky = k.oy + (k.up ? -STICK_R * 0.6 : 0);
    ctx.fillStyle = 'rgba(20,14,28,0.28)'; ctx.strokeStyle = 'rgba(255,236,200,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(k.ox, k.oy, STICK_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = k.up ? 'rgba(255,207,122,0.85)' : 'rgba(255,240,215,0.7)';
    ctx.beginPath(); ctx.arc(kx, ky, 24, 0, Math.PI * 2); ctx.fill();
  }
  if (dragging && dragging.L0) { // show where the steering finger is, tied to the light it moves
    const L = lightOrigin(), lx = ox + L.x * scale, ly = oy + L.y * scale, f = pointerPos.get(dragging.id);
    if (f) {
      ctx.strokeStyle = 'rgba(255,236,190,0.35)'; ctx.setLineDash([3, 7]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(lx, ly); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255,236,190,0.6)'; ctx.beginPath(); ctx.arc(f.x, f.y, 30, 0, Math.PI * 2); ctx.stroke();
    }
  }
  // first-run coaching: ghost thumbs on each side until both hands have been used
  const needLeft = !(guide.moved && guide.jumped), needRight = !guide.lit && !touchedLight;
  if ((needLeft || needRight) && !save.touchCoached) {
    const pulse = 0.55 + 0.45 * Math.sin(time / 380), sa = safeArea();
    ctx.font = '600 13px "Apple SD Gothic Neo","Noto Sans KR",sans-serif'; ctx.textAlign = 'center';
    const ghost = (x, y, text, dx, dy) => {
      const o = ((time / 1400) % 1);
      ctx.globalAlpha = 0.85 * pulse; ctx.fillStyle = 'rgba(20,14,28,0.55)';
      const ly = ch - sa.b - 34;
      ctx.beginPath(); ctx.roundRect(x - 96, ly - 17, 192, 26, 13); ctx.fill();
      ctx.fillStyle = '#fff1d6'; ctx.fillText(text, x, ly + 1);
      ctx.globalAlpha = 0.7 * (1 - o); ctx.fillStyle = 'rgba(255,240,215,0.9)';
      ctx.beginPath(); ctx.arc(x + dx * o, y + dy * o, 18, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    };
    if (needLeft) ghost(sa.l + 110, ch - sa.b - 84, guide.moved ? '위로 튕기거나 톡 = 점프' : '왼손: 밀어서 이동', guide.moved ? 0 : 50, guide.moved ? -40 : 0);
    if (needRight) ghost(cw - sa.r - 130, ch - sa.b - 84, '오른손: 끌어서 빛 옮기기', -40, -40);
  } else if (!save.touchCoached && guide.moved && guide.jumped && (guide.lit || touchedLight)) { save.touchCoached = true; persist(); }
  ctx.restore();
}
const pointerPos = new Map();
addEventListener('pointermove', (e) => pointerPos.set(e.pointerId, { x: e.clientX, y: e.clientY }), true);
addEventListener('pointerdown', (e) => pointerPos.set(e.pointerId, { x: e.clientX, y: e.clientY }), true);
addEventListener('pointerup', (e) => pointerPos.delete(e.pointerId), true);

// fullscreen + landscape lock where the browser allows it (Android); quietly ignored elsewhere
const fsBtn = $('btnFull');
if (fsBtn && document.fullscreenEnabled) {
  fsBtn.hidden = false;
  fsBtn.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape').catch(() => {}); }
    } catch { /* refused */ }
  };
}

// ---------------------------------------------------------------- menus
function openSelect() {
  mode = 'menu';
  const g = $('grid'); g.innerHTML = '';
  LEVELS.forEach((lv, i) => {
    const b = document.createElement('button'), got = save.stars[i];
    b.disabled = i > save.unlocked;
    b.innerHTML = `<div class="n">${i + 1}</div><div class="t">${lv.name}</div><div class="s">${got === undefined ? '&nbsp;' : '★'.repeat(got) + '☆'.repeat(lv.stars.length - got)}</div>`;
    b.onclick = () => loadLevel(i);
    g.appendChild(b);
  });
  for (const s of ['title', 'clear']) $(s).classList.remove('on');
  $('select').classList.add('on');
}
function next() { if (li === LEVELS.length - 1) openSelect(); else loadLevel(li + 1); }
$('btnPlay').onclick = () => loadLevel(Math.min(save.unlocked, LEVELS.length - 1));
$('btnSelect').onclick = openSelect;
$('btnBack').onclick = () => { $('select').classList.remove('on'); if (player) mode = 'play'; else $('title').classList.add('on'); };
$('btnMenu').onclick = openSelect;
$('btnRestart').onclick = () => { if (player) loadLevel(li); };
$('btnRetry').onclick = () => loadLevel(li);
$('btnNext').onclick = next;
if (save.unlocked > 0) $('btnPlay').textContent = '이어하기';

// ---------------------------------------------------------------- loop
addEventListener('resize', resize);
resize();
loadLevel(0); mode = 'title'; $('title').classList.add('on'); $('hint').classList.add('hide');
const boot = (d = {}) => {
  const m = /^#level-(\d+)$/.exec(location.hash);
  const n = m ? parseInt(m[1], 10) - 1 : d.play ? d.li : -1;
  if (n >= 0) loadLevel(Math.max(0, Math.min(LEVELS.length - 1, n)));
};
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
window.claude?.hot?.snapshot?.(() => ({ li, play: mode === 'play' || mode === 'clear' }));

let last = performance.now();
function frame(now) {
  const dt = Math.min(1 / 30, (now - last) / 1000); last = now;
  if (mode === 'play' || mode === 'clear') step(dt);
  else { t += dt; updateShadows(); }
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// test hook for automated checks
window.__shadow = {
  get state() { return { li, mode, player, light, stars, surfaces, ledges: level.ledges }; },
  loadLevel, keys, jump: () => { jumpBuffer = 0.12; }, get stick() { return stick; }, get dragging() { return dragging; },
  setLight: (o) => { Object.assign(light, o); clampLight(level, light); touchedLight = true; },
};
