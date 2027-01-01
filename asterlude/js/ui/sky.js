// The living sky: star sprites, thread drawing, scoring choreography.
import { K, PALETTES } from './gl.js';
import { COLORS, TYPES, TYPE_IDS, PATTERNS, HARMONIES } from '../core/data.js';
import { dist, inside } from '../core/geom.js';
import { MYTH } from '../core/myths.js';
import { SPIRITS, pose, tilt } from '../core/spirits.js';
import { audio } from './audio.js';
import { L, num, rnum } from './i18n.js';
const WHITE = [1, 1, 1], lerp = (a, b, k) => a + (b - a) * k, ease = k => 1 - Math.pow(1 - k, 3), rand = (a, b) => a + Math.random() * (b - a);
const hexrgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
const hsl = h => { const f = n => { const k = (n + h / 30) % 12; return 0.52 - 0.46 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };
const POLE = { x: 960, y: 560 };

export class Sky {
  constructor(r, dom, set) {
    this.r = r; this.dom = dom; this.set = set; this.vis = new Map(); this.path = []; this.closed = false; this.parts = []; this.segs = []; this.movers = []; this.hover = 0; this.ptr = { x: 960, y: 500, down: false }; this.enabled = false; this.show = false; this.time = 0; this.litT = 0.2; this.flare = null; this.shake = 0; this.demo = null; this.run = null; this.motes = []; this.hintClose = false; this.spirits = []; this.wish = null; this.wishT = 6; this.beams = null; this.crack = 0; this.body = 1; this.hint = null;
    for (let i = 0; i < 46; i++) this.motes.push({ x: rand(-200, 2120), y: rand(560, 1060), s: rand(2, 6), p: rand(0, 9), v: rand(0.3, 1) });
  }
  // ── setup
  attach(run) { this.run = run; this.clear(); }
  clear() { for (const v of this.vis.values()) v.el?.remove(); this.vis.clear(); this.path = []; this.closed = false; this.dom.svg.innerHTML = ''; this.flare = null; this.spirits = this.spirits.filter(s => s.bye); this.wish = null; this.wishT = rand(5, 9); this.beams = null; this.crack = 0; this.body = 1; this.hint = null; }
  star(id) { return this.run.byId.get(id); }
  spawn(ids, how = 'fall') { ids.forEach((id, i) => { const s = this.star(id); if (!s || this.vis.has(id)) return; const el = document.createElement('div'); el.className = 'slabel'; this.dom.labels.append(el); const v = { id, s, ph: (id * 0.37) % 1, a: 0, k: 1, pulse: 0, born: this.time + (how === 'fall' ? i * 0.07 : i * 0.02), how, el, off: how === 'turn' ? 1 : 0 }; this.vis.set(id, v); this.label(v); if (how === 'fall') setTimeout(() => this.streak(s), i * 70); }); }
  streak(s) { const a = rand(-0.5, 0.5) + 2.2; for (let i = 0; i < 9; i++) this.parts.push({ x: s.x + Math.cos(a) * -i * 16, y: s.y - Math.sin(a) * i * 20, vx: 0, vy: 0, l: 0.35 + (9 - i) * 0.03, m: 0.6, z: 11 - i, c: COLORS[s.c].rgb, k: K.GLOW }); }
  label(v) { const s = v.s, hid = this.run.S.hidden.includes(s.id); v.hid = hid; v.el.className = 'slabel' + (hid ? ' hid' : ''); v.el.style.setProperty('--c', COLORS[s.c].hex); v.el.innerHTML = hid ? '?' : `${s.v}${s.t ? `<i>${L(TYPES[s.t].name)}</i>` : ''}`; }
  relabel() { for (const v of this.vis.values()) this.label(v); }
  remove(ids, how = 'burn') {
    ids.forEach((id, i) => { const v = this.vis.get(id); if (!v) return; this.vis.delete(id); v.el.remove(); const c = COLORS[v.s.c].rgb;
      if (how === 'turn') this.movers.push({ x: v.x, y: v.y, t: 0, d: 1.1, c, z: 30 + v.s.v * 2, prm: v.prm });
      else if (how === 'hole') this.movers.push({ x: v.x, y: v.y, t: -i * 0.1, d: 0.9, c, z: 40, prm: v.prm, hole: this.run.S.obstacle });
      else { const n = how === 'nova' ? 40 : 10; for (let j = 0; j < n; j++) { const a = rand(0, 6.28), q = rand(20, how === 'nova' ? 460 : 120); this.parts.push({ x: v.x, y: v.y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, l: rand(0.4, 1.2), m: 1.2, z: rand(3, 9), c, k: K.GLOW, d: 2.5 }); } } });
  }
  turnFx() { for (let i = 0; i < 90; i++) { const a = rand(0, 6.28), q = 150 + 1100 * Math.sqrt(Math.random()); this.movers.push({ x: POLE.x + Math.cos(a) * q, y: POLE.y + Math.sin(a) * q, t: -rand(0, 0.25), d: rand(0.9, 1.5), c: COLORS[i % 5].rgb, z: 6, faint: 1 }); } this.rotV = 1; }

  // ── input (stage coordinates)
  hit(x, y, rad = 58) { let b = 0, bd = rad; for (const v of this.vis.values()) { const d = Math.hypot(v.x - x, v.y - y); if (d < bd) { bd = d; b = v.id; } } return b; }
  move(x, y) {
    this.ptr.x = x; this.ptr.y = y; const h = this.enabled || this.peek ? this.hit(x, y, this.ptr.down ? 46 : 58) : 0;
    if (h !== this.hover) { this.hover = h; if (h && !this.ptr.down) audio.hover(); this.onhover?.(h); }
    if (this.ptr.down && this.enabled && h && h !== this.ptr.last) { this.ptr.last = h; this.ptr.dragged = true; this.press(h, true); }
  }
  down(x, y) { const w = this.wish; if (w && this.enabled) { const d = Math.hypot(w.x - x, w.y - y), s = this.hit(x, y), v = s && this.vis.get(s); if (d < 95 && (!v || d < Math.hypot(v.x - x, v.y - y) + 20)) { this.grab(); return true; } } this.ptr.down = true; this.ptr.dragged = false; this.ptr.last = 0; this.ptr.x = x; this.ptr.y = y; const h = this.hit(x, y); if (this.enabled && h) { this.ptr.last = h; this.press(h); return true; } return false; }
  up() { this.ptr.down = false; }
  press(id, drag) {
    const p = this.path, i = p.indexOf(id), last = p.length - 1;
    if (!this.closed && i === 0 && p.length > 2) { const why = this.run.canLink(p, id); if (why) return this.refuse(why, id); this.closed = true; audio.star(this.star(id)); audio.tickUp(p.length + 3, 0); this.pulse(id); this.changed(); return; }
    if (i >= 0) { if (drag && !(i === last - 1 && !this.closed)) return; if (i === last && !this.closed) { if (drag) return; p.pop(); } else { p.length = i + 1; this.closed = false; } audio.click(); this.changed(); return; }
    if (this.closed) return this.refuse('closed', id);
    if (p.length) { const why = this.run.canLink(p, id); if (why) return this.refuse(why, id); }
    p.push(id); this.pulse(id); audio.star(this.star(id)); this.spark(id); this.changed();
  }
  undo() { if (this.closed) this.closed = false; else this.path.pop(); audio.click(); this.changed(); }
  reset() { this.path = []; this.closed = false; this.changed(); }
  pulse(id, k = 1) { const v = this.vis.get(id); if (v) v.pulse = k; }
  spark(id) { const v = this.vis.get(id); if (!v) return; const c = COLORS[v.s.c].rgb; for (let i = 0; i < 12; i++) { const a = rand(0, 6.28), q = rand(40, 200); this.parts.push({ x: v.x, y: v.y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, l: rand(0.25, 0.6), m: 0.6, z: rand(2, 6), c, k: K.GLOW, d: 4 }); } }
  refuse(why, id) { audio.deny(); this.onrefuse?.(why, this.star(id)); }
  changed() { this.shape = null; this.enc = []; if (this.closed) this.enc = this.run.S.sky.filter(i => !this.path.includes(i) && inside(this.star(i), this.path.map(j => this.star(j)))); this.drawFill(); this.onchange?.(); }
  drawFill() { const p = this.path.map(i => this.star(i)); this.dom.svg.innerHTML = this.closed && p.length > 2 ? `<path d="M${p.map(s => `${s.x},${s.y}`).join('L')}Z" fill="${COLORS[p[0].c].hex}" fill-opacity=".09" fill-rule="nonzero"/>` : ''; }

  // ── spirits, shooting stars, the eclipse
  wake(pid, x, y, pts) { const s = { pid, x, y, age: pts ? 0 : 99, act: 0, rgb: hsl(SPIRITS[pid].hue), pts, slot: this.spirits.length, ph: rand(0, 60), dir: x > 960 ? -1 : 1, rot: 0, x0: x, y0: y }; this.spirits.push(s); if (pts) audio.spirit(pid); return s; }
  farewell() { for (const s of this.spirits) if (!s.bye) { s.bye = 0.001; s.act = 1; } }
  grab() { const w = this.wish; if (!w) return; this.wish = null; this.wishT = rand(10, 18); this.burst(w.x, w.y, [1, 0.86, 0.5], 46, 420); this.burst(w.x, w.y, [0.6, 0.8, 1], 20, 260); this.wave(w.x, w.y, 0.35); audio.wish(); this.onwish?.(w.x, w.y); }
  shatter() { const o = this.ob || { x: 960, y: 300 }; if (this.run.S.night !== 2) return; this.body = 0; audio.shatter(); this.r.u.flash = 0.9; this.shake = 1; this.wave(o.x, o.y, 1.2); for (let i = 0; i < 5; i++) this.burst(o.x + rand(-90, 90), o.y + rand(-90, 90), [[1, 0.8, 0.45], [1, 0.5, 0.35], [0.8, 0.6, 1], [1, 1, 1], [1, 0.9, 0.6]][i], 60, 900); }
  drawSpirit(s, x, y, size, a, morph) {
    const r = this.r, q = SPIRITS[s.pid], t = this.time + s.ph, P = pose(q, t), c = s.rgb, rt = s.rot + s.dir * tilt(q), cs = Math.cos(rt), sn = Math.sin(rt), at = ([px, py]) => { const X = px * s.dir * size, Y = py * size; return [x + X * cs - Y * sn, y + X * sn + Y * cs]; };
    const N = P.map((p, i) => { const o = at(p); if (morph < 1 && s.pts) { const m = s.pts[i % s.pts.length], k = ease(Math.max(0, morph)); return [lerp(m.x, o[0], k), lerp(m.y, o[1], k)]; } return o; });
    if (morph > 0.3) for (const b of q.b) { const o = at(b), z = b[2] * size * 1.9; r.add(K.GLOW, o[0], o[1], z, z, 0, c, a * b[3] * 0.3 * morph); }
    const w = Math.max(5, size * 0.072); for (const [i, j] of q.e) r.line(N[i][0], N[i][1], N[j][0], N[j][1], w, c, a * 0.72, c, i); const z = Math.max(5, size * 0.085); for (const n of N) { r.add(K.GLOW, n[0], n[1], z, z, 0, [1, 1, 1], a); }
  }
  spiritFrame(dt) {
    const t = this.time; for (let i = this.spirits.length - 1; i >= 0; i--) {
      const s = this.spirits[i], ox = s.x; s.age += dt; s.act *= Math.exp(-dt * 1.7); let size, a, morph = 1;
      if (s.bye) { s.bye += dt; s.x += s.dir * dt * (260 + 900 * s.bye); s.y -= dt * (160 + 520 * s.bye); size = 120 + 60 * s.bye; a = Math.max(0, 1 - s.bye / 2.4); if (s.bye > 2.4) { this.spirits.splice(i, 1); continue; } }
      else {
        const u = t * 0.16 + s.ph, hx = 960 + 540 * Math.sin(u + s.slot * 2.1), hy = 300 + 150 * Math.sin(u * 1.7 + s.slot * 1.3) + s.slot * 26; const big = Math.max(0, Math.min(1, (3.1 - s.age) / 0.9)); morph = Math.min(1, s.age / 0.75);
        const gx = s.x0 + s.dir * 210 * Math.max(0, s.age - 0.5), gy = s.y0 - 130 * Math.max(0, s.age - 0.5) * 0.8; if (s.age < 3.1) { s.x = lerp(hx, Math.max(420, Math.min(1500, gx)), ease(big)); s.y = lerp(hy, Math.max(230, gy), ease(big)); } else { s.x += (hx - s.x) * Math.min(1, dt * 1.4); s.y += (hy - s.y) * Math.min(1, dt * 1.4); }
        size = lerp(74, 215, ease(big)) * (1 + s.act * 0.75); a = lerp(0.5, 1.15, Math.max(big, s.act)); const vx = (s.x - ox) / Math.max(dt, 0.001); if (s.age > 3 && Math.abs(vx) > 14) s.dir = Math.sign(vx);
      }
      s.rot = lerp(s.rot, s.dir * -0.16 * (s.bye || s.age < 2.6 ? 1 : 0.3) + 0.06 * Math.sin(t * 1.1 + s.ph), 0.08); this.drawSpirit(s, s.x, s.y, size, a, morph);
      if (Math.random() < dt * (s.bye || s.age < 3 || s.act > 0.2 ? 46 : 5)) this.parts.push({ x: s.x - s.dir * size * rand(0, 1.3), y: s.y + rand(-0.3, 0.3) * size, vx: rand(-20, 20), vy: rand(-10, 30), l: rand(0.5, 1.3), m: 1.3, z: rand(3, 8), c: s.rgb, k: K.GLOW, d: 1 });
    }
  }
  wishFrame(dt) {
    const S = this.run?.S; if (!this.show || !S || S.phase !== 'night') { this.wish = null; return; }
    let w = this.wish; if (!w) { if (!this.enabled || !(S.wishes > 0) || this.nowish) return; this.wishT -= dt; if (this.wishT > 0) return; const d = Math.random() < 0.5 ? 1 : -1; w = this.wish = { d, t: 0, T: 4.4, y0: rand(200, 360), h: rand(60, 200), x: 0, y: 0 }; audio.whoosh(); this.onwishcome?.(w); }
    w.t += dt; const k = w.t / w.T; if (k >= 1) { this.wish = null; this.wishT = rand(8, 14); return; } const px = w.x, py = w.y; w.x = 960 - w.d * 690 + w.d * 1380 * k; w.y = w.y0 + w.h * k * k + 14 * Math.sin(w.t * 5); const a = Math.min(1, k * 8, (1 - k) * 8), an = Math.atan2(w.h * 2 * k, w.d * 1380);
    const r = this.r, c = [1, 0.84, 0.46]; r.add(K.STREAK, w.x - Math.cos(an) * 190, w.y - Math.sin(an) * 190, 215, 46, an, c, a * 1.2); r.add(K.STAR, w.x, w.y, 92, 92, this.time * 2, c, a, [0.3, 1.5, 0], 2); r.add(K.RING, w.x, w.y, 58 + 8 * Math.sin(this.time * 7), 58 + 8 * Math.sin(this.time * 7), 0, [1, 0.95, 0.8], a * 0.8, [0.03, 0, 0]);
    if (px) this.parts.push({ x: w.x, y: w.y, vx: rand(-60, 60), vy: rand(-20, 90), l: rand(0.4, 1), m: 1, z: rand(3, 7), c, k: K.GLOW, d: 1.5 });
  }
  // ── popups
  pop(x, y, html, cls = '', life = 900) { const e = document.createElement('div'); e.className = 'pop ' + cls; e.innerHTML = html; e.style.left = x + 'px'; e.style.top = y + 'px'; this.dom.fx.append(e); setTimeout(() => e.remove(), life); }
  burst(x, y, c, n, sp, tx, ty) { for (let i = 0; i < n; i++) { const a = rand(0, 6.28), q = rand(sp * 0.2, sp); this.parts.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, l: rand(0.6, 1.3), m: 1.3, z: rand(3, 10), c, k: K.GLOW, d: 2.2, tx, ty }); } }
  wave(x, y, a = 1) { this.w = { x, y, r: 0, a }; }

  wait(ms) { const sp = this.fast ? 6 : this.set().speed; return new Promise(r => setTimeout(r, window.__instant ? 0 : ms / sp)); }
  tier(text, lv) { const e = document.createElement('div'); e.className = 'tier t' + lv; e.innerHTML = `<b>${text}</b>`; this.dom.fx.append(e); setTimeout(() => e.remove(), 1700); }
  // Plays one cast. ui: {setLR, bump(uid), cardPos(uid), name(text), score(v)}
  async play(out, ui) {
    const r = out.r, ev = r.ev, mot = this.set().motion; this.enabled = false; this.fast = false; this.hover = 0;
    const pts = r.path.map(s => ({ x: s.x, y: s.y, c: s.c, id: s.id })), cx = pts.reduce((a, p) => a + p.x, 0) / pts.length, cy = pts.reduce((a, p) => a + p.y, 0) / pts.length; this.flare = { pts, closed: r.closed, k: 0.6 }; this.path = []; this.closed = false;
    ui.setLR(ev[0].light, ev[0].res, 1); audio.tickUp(0, 1); await this.wait(260);
    let n = 0, xn = 0; const beat = () => Math.max(34, 175 * Math.pow(0.93, n));
    for (const e of ev.slice(1)) {
      n++; const S = e.sid && this.vis.get(e.sid); let x = cx, y = cy;
      if (S) { x = S.x; y = S.y; if (e.k === 'star') { S.pulse = 1.3; this.spark(e.sid); } }
      if (e.k === 'harm') { this.pop(960, 210, `<b>${L(HARMONIES[e.id].name)}</b><l>+${e.l}</l> <r>+${e.r}</r>`, 'harm', 1300); [0, 1, 2].forEach(i => setTimeout(() => audio.tickUp(4 + i * 2, 1), i * 60)); }
      else if (e.k === 'weave') { e.pts.forEach(p => this.burst(p.x, p.y, [1, 0.6, 0.8], 14, 200)); this.pop(e.pts[0].x, e.pts[0].y - 20, `${L('엮기', 'Weave')}${e.pts.length > 1 ? ' ×' + e.pts.length : ''} <r>+${e.r}</r>`, 'harm', 1200); audio.res(5); }
      else if (e.k === 'spirit') { const q = this.spirits.filter(o => o.pid === e.spirit && !o.bye).sort((a, b) => a.act - b.act)[0]; if (q) { q.act = 1; x = q.x; y = q.y; } this.pop(x, y - 70, `${e.x ? `<x>×${rnum(e.x)}</x>` : ''}${e.l ? `<l>+${rnum(e.l)}</l>` : ''}${e.r ? `<r>+${rnum(e.r)}</r>` : ''}${e.dust ? '<d>+1</d>' : ''}`, 'big' + (e.x ? ' mult' : ''), 1100); audio.spirit(e.spirit); if (e.x) { this.shake = 0.5; this.r.u.flash = 0.12; } await this.wait(150); }
      else if (e.k === 'dull') { this.pop(x, y - 46, '—', 'dim'); audio.deny(); }
      else if (e.k === 'dust') { this.pop(x, y - 60, '<d>+1</d>', 'big'); audio.coin(); }
      else {
        const own = e.uid && ui.bump(e.uid, !!e.x); let px = x, py = y - 48; if (e.uid && !S && own) { px = own.x; py = own.y; }
        if (e.x) { this.pop(px, py, `<x>×${rnum(e.x)}</x>`, 'big mult'); audio.mult(xn++); this.shake = Math.min(1, 0.35 + xn * 0.12); this.r.u.flash = 0.10; } else { const t = (e.l ? `<l>+${rnum(e.l)}</l>` : '') + (e.r ? ` <r>+${rnum(e.r)}</r>` : ''); if (t) this.pop(px + rand(-8, 8), py, t, ''); e.r ? audio.res(n % 14) : audio.tickUp(n, S ? S.s.c : 2); }
      }
      this.flare.k = Math.min(1.7, this.flare.k + 0.07); ui.setLR(e.light, e.res, e.x ? 2 : e.r ? 1 : 0); await this.wait(e.x ? beat() * 1.5 : beat());
    }
    await this.wait(260);
    if (r.void) { ui.voided(r.void); audio.deny(); this.shake = 0.5; this.flare.k = 0.2; await this.wait(900); }
    else {
      const big = Math.min(1, 0.35 + r.total / Math.max(1, this.run.S.target) * 0.65); this.flare.k = 2.4; this.shake = mot ? big : 0; this.wave(cx, cy, big); this.r.u.flash = 0.18 + 0.4 * big; audio.boom(0.5 + big * 0.5); audio.addPhrase(out.rec);
      for (const p of pts) this.burst(p.x, p.y, COLORS[p.c].rgb, Math.round(14 + 22 * big), 500, 190, 330); ui.total(r.total, L(out.rec.name), cx, cy); ui.score(out.before, out.before + r.total); this.litT = this.litFor(out.before + r.total);
      const q = r.total / Math.max(1, this.run.S.target), lv = q >= 2 ? 4 : q >= 1 ? 3 : q >= 0.6 ? 2 : q >= 0.34 ? 1 : 0; if (lv) this.tier([0, L('눈부셔요!', 'Dazzling!'), L('황홀해요!', 'Spectacular!'), L('별바다!!', 'Sea of Stars!!'), L('초신성!!!', 'SUPERNOVA!!!')][lv], lv); if (lv > 2) for (let i = 0; i < lv * 3; i++) setTimeout(() => this.burst(rand(380, 1540), rand(150, 640), COLORS[i % 5].rgb, 34, 520), i * 90);
      if (this.run.S.night === 2 && this.body) { const o = this.ob || { x: 960, y: 300 }; this.beams = { pts, t: 0, x: o.x, y: o.y }; this.burst(o.x, o.y, [1, 0.8, 0.5], 40, 520); }
      await this.wait(330); const sp = SPIRITS[out.spirit], s = this.wake(out.spirit, cx, cy, pts); this.flare.k = 0.3; this.pop(Math.max(620, Math.min(1300, cx)), Math.min(800, cy + 150), `<b>${L(sp.name)}</b><em>${L(sp.desc)}</em>`, 'woke', 2100); ui.woke?.(out.spirit); await this.wait(1150);
    }
    for (const q of out.notes) { const o = ui.bump(q.uid); if (o) this.pop(o.x, o.y, q.dust ? `<d>+${q.dust}</d>` : L(q.t), 'harm', 1200); q.dust ? audio.coin() : audio.card(); await this.wait(320); }
    if (out.toll) { this.pop(960, 760, `<d>-${out.toll}</d>`, 'big'); ui.refresh(); }
    this.flare = null; this.path = []; this.closed = false; this.enc = []; this.dom.svg.innerHTML = '';
    if (out.destroyed.length) { audio.destroy_(); this.remove(out.destroyed, 'nova'); } this.remove(out.removed.filter(i => !out.destroyed.includes(i)));
    if (out.swallowed.length) { this.remove(out.swallowed, 'hole'); audio.curse(); await this.wait(500); } ui.refresh();
  }
  litFor(score) { return 0.5 + 0.6 * Math.min(1, score / Math.max(1, this.run?.S.target || 1)); }

  // ── frame
  update(dt) {
    const r = this.r, u = r.u, S = this.run?.S, t = this.time += dt, set = this.set(), mot = set.motion;
    u.lit += (this.litT - u.lit) * (1 - Math.exp(-dt * 1.8)); u.flash *= Math.exp(-dt * 5); u.par[0] += ((this.ptr.x - 960) / 960 * (mot ? 1 : 0) - u.par[0]) * 0.04; u.par[1] += (-(this.ptr.y - 540) / 540 * (mot ? 1 : 0) - u.par[1]) * 0.04;
    if (this.rotV) { u.rot += this.rotV * dt * 0.9; this.rotV = Math.max(0, this.rotV - dt * 0.8); } else u.rot += dt * 0.0015;
    if (this.w) { this.w.r += dt * 1.1; this.w.a *= Math.exp(-dt * 1.5); u.wave = mot ? this.w : null; if (this.w.r > 1.6) this.w = u.wave = null; }
    this.shake *= Math.exp(-dt * 6); if (this.shake < 0.02) this.shake = 0; const sh = set.shake ? this.shake * 13 : 0; this.sx = Math.sin(t * 71) * sh; this.sy = Math.cos(t * 83) * sh;
    const mc = hexrgb(PALETTES[r.palI % 8].mote); for (const m of this.motes) { const x = m.x + Math.sin(t * 0.3 * m.v + m.p) * 60, y = m.y + Math.sin(t * 0.5 * m.v + m.p * 2) * 26; r.add(K.GLOW, x, y, m.s * 2, m.s * 2, 0, mc, (0.25 + 0.35 * Math.sin(t * m.v + m.p * 5)) * 0.8); }
    if (this.demo) this.demoFrame(dt);
    if (this.show && S?.night === 2 && S.phase !== 'select') { this.crack += (Math.min(1, S.phase === 'night' ? (S.score / S.target) : 1) - this.crack) * (1 - Math.exp(-dt * 2)); if (!S.obstacle && this.body > 0.01) { const z = 330 * (1 + 0.012 * Math.sin(t * 1.3)); r.add(K.ECLIPSE, 960, 300, z, z, 0, [1, 0.38, 0.14], this.body, [this.crack * (this.enabled ? 1 : 1.1), this.beams ? Math.max(0, 0.6 - this.beams.t) : 0, 0]); } }
    this.spiritFrame(dt); this.wishFrame(dt);
    if (this.beams) { const B = this.beams; B.t += dt; if (B.t > 0.9) this.beams = null; else for (const p of B.pts) r.line(p.x, p.y, lerp(p.x, B.x, Math.min(1, B.t * 5)), lerp(p.y, B.y, Math.min(1, B.t * 5)), 20, COLORS[p.c].rgb, 1.2 * (1 - B.t / 0.9), [1, 0.9, 0.7], 0); }
    if (this.hint && this.enabled && S?.castNo === 0) { const H = this.hint, p = this.path, ok = p.every((v, i) => v === H[i]); if (ok && !this.closed) { for (let i = 0; i < H.length; i++) { const a = this.star(H[i]), b = this.star(H[(i + 1) % H.length]); if (a && b && i >= p.length - 1) r.line(a.x, a.y, b.x, b.y, 17, [1, 0.62, 0.14], 0.5 + 0.2 * Math.sin(t * 4 - i), [1, 0.62, 0.14], i); } const n = this.star(H[p.length % H.length]), q = (t * 0.9) % 1; if (n) { r.add(K.RING, n.x, n.y, 34 + q * 60, 34 + q * 60, 0, [1, 0.6, 0.12], (1 - q) * 1.4, [0.07, 0, 0]); r.add(K.RING, n.x, n.y, 44, 44, 0, [1, 0.6, 0.12], 1.1, [0.05, 0, 0]); } } }
    const ob = this.show && S?.obstacle; this.ob = ob && { ...ob, r: lerp(this.ob?.r || ob.r * 0.4, ob.r, 0.05) }; u.hole = ob?.kind === 'hole' ? { x: ob.x, y: ob.y, r: this.ob.r * 0.9, a: 1 } : null;
    if (ob?.kind === 'moon') r.add(K.MOON, ob.x, ob.y, this.ob.r * 1.18, this.ob.r * 1.18, 0, [0.9, 0.93, 1], 1, null, 1);
    if (this.show && S) {
      // earlier constellations
      for (const c of S.old) { const P = c.pts, n = P.length; for (let i = 0; i < n - (c.closed ? 0 : 1); i++) { const a = P[i], b = P[(i + 1) % n]; r.line(a[0], a[1], b[0], b[1], 7, COLORS[a[2]].rgb, 0.3, COLORS[b[2]].rgb, i); } for (const p of P) r.add(K.GLOW, p[0], p[1], 15, 15, 0, COLORS[p[2]].rgb, 0.5); }
      const gale = S.phase === 'night' && this.run.curse('gale'); if (gale) for (const id of S.sky) { const s = this.star(id); s.x = s.hx + Math.sin(t * 0.55 + id * 1.7) * 52; s.y = s.hy + Math.cos(t * 0.43 + id * 2.3) * 40; } if (gale && this.closed) this.drawFill();
      const p = this.path, last = p.length && !this.closed ? this.star(p[p.length - 1]) : null, drawing = this.enabled; const len = last ? this.run.pathLength(p, false) : 0, left = this.run.threadMax - len;
      if (last && drawing) { // rubber band and reach
        const h = this.hover && this.hover !== last.id ? this.star(this.hover) : null, tx = h ? h.x : this.ptr.x, ty = h ? h.y : this.ptr.y, d = dist(last, { x: tx, y: ty }), bad = h ? !!this.run.canLink(p, h.id) : d > left, k = Math.min(1, left / Math.max(1, d)); const c = bad ? [1, 0.25, 0.25] : COLORS[last.c].rgb;
        if (!this.pad || h) r.line(last.x, last.y, last.x + (tx - last.x) * (h ? 1 : k), last.y + (ty - last.y) * (h ? 1 : k), 8, c, 0.42, h ? COLORS[h.c].rgb : c, 0);
        if (left < 1100) r.add(K.RING, last.x, last.y, left, left, 0, [0.5, 0.7, 1], 0.16, [2.2 / Math.max(60, left), 0, 0]);
      }
      const F = this.flare; for (let i = 0; i + 1 < (F ? F.pts : p).length + (F ? F.closed : this.closed ? 1 : 0); i++) { const q = F ? F.pts : p.map(j => this.star(j)), a = q[i], b = q[(i + 1) % q.length]; r.line(a.x, a.y, b.x, b.y, F ? 13 + F.k * 7 : 14, COLORS[a.c].rgb, F ? 0.75 + F.k * 0.45 : 1, COLORS[b.c].rgb, i); }
      for (const v of this.vis.values()) {
        const s = v.s, age = t - v.born; if (v.off > 0) { v.off = Math.max(0, v.off - dt / 1.1); const an = -ease(v.off) * 1.15 * v.off, dx = s.x - POLE.x, dy = s.y - POLE.y, c = Math.cos(an), q = Math.sin(an), nx = POLE.x + dx * c - dy * q, ny = POLE.y + dx * q + dy * c; if (v.x != null) this.seg(v.x, v.y, nx, ny, COLORS[s.c].rgb, 0.5); v.x = nx; v.y = ny; } else { v.x = s.x; v.y = s.y; }
        v.a = Math.max(0, Math.min(1, age * 3)); v.pulse *= Math.exp(-dt * 5); const on = p.includes(v.id), en = this.enc?.includes(v.id), hov = this.hover === v.id, out = last && drawing && !on && this.run.cost(last, s) > left; v.k = lerp(v.k, out ? 0.34 : 1, 0.15); const dull = S.curseColor === s.c && s.t !== 'prism' && this.run.curse('blight');
        const base = 46 + s.v * 3.6 + (s.t === 'giant' ? 16 : 0), z = base * (1 + v.pulse * 0.55 + (hov ? 0.14 : 0) + (on ? 0.1 : 0)) * (0.5 + 0.5 * v.a), ty = s.t ? TYPE_IDS.indexOf(s.t) + 1 : 0; v.prm = ty * 10 + s.c;
        if (v.hid) { r.add(K.CLOUD, v.x, v.y, 74, 58, 0, [0.5, 0.56, 0.8], v.a, null, v.ph); if (on || hov) r.add(K.RING, v.x, v.y, 44, 44, 0, WHITE, 0.6, [0.03, 0, 0]); }
        else r.add(K.STAR, v.x, v.y, z, z, 0, dull ? [0.35, 0.35, 0.38] : COLORS[s.c].rgb, v.a * v.k * (dull ? 0.5 : 1), [v.ph, (on ? 1.25 : 0.92) + v.pulse * 0.9, hov && drawing ? 0.9 : on ? 0.35 : 0], v.prm);
        if (en) r.add(K.RING, v.x, v.y, 40 + 4 * Math.sin(t * 4), 40 + 4 * Math.sin(t * 4), 0, [0.7, 0.9, 1], 0.55, [0.035, 0, 0]);
        if (on && p[0] === v.id && drawing && !this.closed && p.length > 2 && !this.run.canLink(p, v.id)) { const q = (t * 0.8) % 1; r.add(K.RING, v.x, v.y, 30 + q * 50, 30 + q * 50, 0, [1, 0.9, 0.6], 1 - q, [0.05, 0, 0]); }
        const X = v.x.toFixed(1), Y = (v.y + 27 + base * 0.1).toFixed(1); if (v.lx !== X || v.ly !== Y) { v.lx = X; v.ly = Y; v.el.style.transform = `translate(${X}px,${Y}px) translate(-50%,0)`; } const o = (set.numbers || hov || on) ? (v.a * (out ? 0.3 : 1)).toFixed(2) : '0'; if (v.lo !== o) { v.lo = o; v.el.style.opacity = o; }
      }
    }
    for (let i = this.movers.length - 1; i >= 0; i--) { const m = this.movers[i]; m.t += dt; if (m.t < 0) continue; const k = m.t / m.d; if (k >= 1) { this.movers.splice(i, 1); continue; } let x, y; if (m.hole) { const a = k * 5, q = Math.pow(1 - k, 1.4), dx = (m.x - m.hole.x) * q, dy = (m.y - m.hole.y) * q; x = m.hole.x + dx * Math.cos(a) - dy * Math.sin(a); y = m.hole.y + dx * Math.sin(a) + dy * Math.cos(a); } else { const a = k * k * 1.3, dx = m.x - POLE.x, dy = m.y - POLE.y; x = POLE.x + dx * Math.cos(a) - dy * Math.sin(a); y = POLE.y + dx * Math.sin(a) + dy * Math.cos(a); } const f = Math.sin(Math.min(1, (1 - k) * 1.4) * 1.57) * (m.faint ? Math.min(1, k * 6) * 0.6 : 1); if (m.px != null) this.seg(m.px, m.py, x, y, m.c, f * 0.6); m.px = x; m.py = y; r.add(K.GLOW, x, y, m.z, m.z, 0, m.c, f); }
    for (let i = this.segs.length - 1; i >= 0; i--) { const g = this.segs[i]; g.l -= dt; if (g.l <= 0) { this.segs[i] = this.segs[this.segs.length - 1]; this.segs.pop(); continue; } r.line(g.a, g.b, g.c, g.d, 4, g.q, g.o * g.l / 0.7); }
    for (let i = this.parts.length - 1; i >= 0; i--) { const q = this.parts[i]; q.l -= dt; if (q.l <= 0) { this.parts[i] = this.parts[this.parts.length - 1]; this.parts.pop(); continue; } const f = Math.exp(-dt * (q.d || 0)); q.vx *= f; q.vy *= f; if (q.tx != null && q.l < q.m * 0.72) { const k = 1 - Math.exp(-dt * 7); q.x += (q.tx - q.x) * k; q.y += (q.ty - q.y) * k; } q.x += q.vx * dt; q.y += q.vy * dt; r.add(q.k, q.x, q.y, q.z * 2, q.z * 2, 0, q.c, Math.min(1, q.l / q.m * 1.6)); }
  }
  seg(a, b, c, d, q, o) { if (this.segs.length < 2500) this.segs.push({ a, b, c, d, q, o, l: 0.7 }); }
  // title screen: the sky draws itself
  demoFrame(dt) {
    const d = this.demo, r = this.r, t = this.time; if (!d.st) { d.st = []; d.next = 0.6; d.con = []; for (let i = 0; i < 26; i++) { let b, bd = -1; for (let k = 0; k < 12; k++) { const q = { x: rand(700, 1840), y: rand(80, 760) }; if (q.x < 1180 && q.y < 350) continue; let m = 999; for (const o of d.st) m = Math.min(m, dist(o, q)); if (m > bd) { bd = m; b = q; } } d.st.push({ ...b, c: i % 5, v: 1 + Math.floor(rand(0, 9)), ph: Math.random() }); } }
    d.next -= dt; if (d.next < 0) { d.next = 5; if (d.con.length > 1) d.con.shift(); const s = d.st[Math.floor(rand(0, 26))], n = Math.floor(rand(4, 7)), P = [s]; while (P.length < n) { const l = P[P.length - 1], c = d.st.filter(q => !P.includes(q)).sort((a, b) => dist(a, l) - dist(b, l)); P.push(c[Math.floor(rand(0, 3))]); } const closed = Math.random() < 0.6; d.con.push({ P, t: 0, closed }); audio.addPhrase({ pts: P.map(q => [q.x, q.y, q.c, q.v]), closed, pid: n }); }
    for (const c of d.con) { c.t += dt; if (!d.still && c.t > 3.2 && !c.woke && this.spirits.length < 5) { c.woke = 1; c.t = 17; const pid = Math.floor(rand(0, 9)), cx = c.P.reduce((a, q) => a + q.x, 0) / c.P.length, cy = c.P.reduce((a, q) => a + q.y, 0) / c.P.length, s = this.wake(pid, cx, cy, c.P); s.slot = this.spirits.length % 3; setTimeout(() => { s.bye ||= 0.001; }, 13000); } const fade = Math.min(1, Math.max(0, (19 - c.t) / 2)); const n = c.P.length - (c.closed ? 0 : 1); for (let i = 0; i < n; i++) { const k = Math.min(1, Math.max(0, c.t * 1.7 - i)); if (k <= 0) break; const a = c.P[i], b = c.P[(i + 1) % c.P.length]; r.line(a.x, a.y, a.x + (b.x - a.x) * ease(k), a.y + (b.y - a.y) * ease(k), 13, COLORS[a.c].rgb, 0.85 * fade, COLORS[b.c].rgb, i); } }
    for (const s of d.st) r.add(K.STAR, s.x, s.y, 46 + s.v * 3.5, 46 + s.v * 3.5, 0, COLORS[s.c].rgb, 0.95, [s.ph, 1, 0], s.c);
  }
}
