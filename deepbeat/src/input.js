// Keyboard + mouse, gamepad and touch folded into one state object.
export class Input {
  constructor(el) {
    this.el = el; this.k = {}; this.hit = {}; this.mx = this.my = 0; this.dig = this.blast = false; this.locked = false; this.drag = false; this.pad = null; this.tx = this.ty = 0; this.touch = false; this.tb = {}; this.sens = 1; this.inv = false; this.enabled = false; this.fallback = false; this.device = 'kb';
    addEventListener('keydown', (e) => { if (e.repeat) return; if (this.enabled && ['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'F1'].includes(e.code)) e.preventDefault(); this.k[e.code] = true; this.hit[e.code] = true; this.device = 'kb'; });
    addEventListener('keyup', (e) => { this.k[e.code] = false; }); addEventListener('blur', () => { this.k = {}; this.dig = false; });
    el.addEventListener('mousedown', (e) => { if (!this.enabled) return; this.device = 'kb'; if (!this.locked && !this.fallback) { this.lock(); return; } if (e.button === 0) this.dig = true; if (e.button === 2) { this.blast = true; } this.drag = true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.dig = false; this.drag = false; });
    addEventListener('mousemove', (e) => { if (this.enabled && (this.locked || this.fallback)) { const c = (v) => Math.max(-180, Math.min(180, v)); this.mx += c(e.movementX); this.my += c(e.movementY); } });
    addEventListener('contextmenu', (e) => { if (e.target === el) e.preventDefault(); });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (was && !this.locked) { this.dig = false; if (this.onUnlock && this.enabled) this.onUnlock(); } });
    document.addEventListener('pointerlockerror', () => { this.fallback = true; });
    addEventListener('gamepadconnected', () => { this.device = 'pad'; });
  }
  lock() { if (this.touch || this.fallback) return; try { const p = this.el.requestPointerLock({ unadjustedMovement: false }); if (p && p.catch) p.catch((e) => { if (e && e.name !== 'AbortError' && !/exited the lock|user gesture/i.test(e.message || '')) this.fallback = true; }); } catch { this.fallback = true; } }
  unlock() { this.dig = false; this.k = {}; if (this.locked) { const f = this.onUnlock; this.onUnlock = null; document.exitPointerLock(); setTimeout(() => { this.onUnlock = f; }, 120); } }
  setupTouch(root) {
    this.touch = true; this.device = 'touch'; const stick = root.querySelector('#stick'), nub = stick.firstElementChild; let sid = null, lid = null, sx, sy, lx, ly;
    const area = this.el; area.addEventListener('touchstart', (e) => { e.preventDefault(); for (const q of e.changedTouches) { if (q.clientX < innerWidth * 0.42 && sid === null) { sid = q.identifier; sx = q.clientX; sy = q.clientY; stick.style.left = sx + 'px'; stick.style.top = sy + 'px'; stick.classList.add('on'); } else if (lid === null) { lid = q.identifier; lx = q.clientX; ly = q.clientY; } } }, { passive: false });
    area.addEventListener('touchmove', (e) => { e.preventDefault(); for (const q of e.changedTouches) { if (q.identifier === sid) { let x = (q.clientX - sx) / 52, y = (q.clientY - sy) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.tx = x; this.ty = y; nub.style.transform = `translate(${x * 34}px,${y * 34}px)`; } else if (q.identifier === lid) { this.mx += (q.clientX - lx) * 2.1; this.my += (q.clientY - ly) * 2.1; lx = q.clientX; ly = q.clientY; } } }, { passive: false });
    const end = (e) => { for (const q of e.changedTouches) { if (q.identifier === sid) { sid = null; this.tx = this.ty = 0; nub.style.transform = ''; stick.classList.remove('on'); } if (q.identifier === lid) lid = null; } }; area.addEventListener('touchend', end); area.addEventListener('touchcancel', end);
    for (const b of root.querySelectorAll('[data-tb]')) { const n = b.dataset.tb; let px, py; b.addEventListener('touchstart', (e) => { e.preventDefault(); this.tb[n] = true; this.hit['t_' + n] = true; if (n === 'blast') this.blast = true; px = e.changedTouches[0].clientX; py = e.changedTouches[0].clientY; }, { passive: false }); b.addEventListener('touchmove', (e) => { const q = e.changedTouches[0]; this.mx += (q.clientX - px) * 2; this.my += (q.clientY - py) * 2; px = q.clientX; py = q.clientY; e.preventDefault(); }, { passive: false }); const off = () => { this.tb[n] = false; }; b.addEventListener('touchend', off); b.addEventListener('touchcancel', off); }
  }
  poll(dt) {
    const o = { x: 0, y: 0, lx: this.mx * 0.0021 * this.sens, ly: this.my * 0.0021 * this.sens, dig: this.dig || !!this.tb.dig, blast: this.blast, up: this.k.Space || !!this.tb.up, run: this.k.ShiftLeft || this.k.ShiftRight, down: this.k.ControlLeft || this.k.KeyC };
    const h = this.hit; o.use = h.KeyE || h.t_use; o.bomb = h.KeyF || h.t_bomb; o.fever = h.KeyQ || h.t_fever; o.home = this.k.KeyR || !!this.tb.home; o.pause = h.Escape || h.KeyP || h.t_pause; o.map = h.Tab; o.lamp = h.KeyG;
    o.x = (this.k.KeyD || this.k.ArrowRight ? 1 : 0) - (this.k.KeyA || this.k.ArrowLeft ? 1 : 0) + this.tx; o.y = (this.k.KeyW || this.k.ArrowUp ? 1 : 0) - (this.k.KeyS || this.k.ArrowDown ? 1 : 0) - this.ty;
    const p = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; this.menu = null;
    if (p) {
      const dz = (v) => Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84, b = p.buttons.map(x => x.pressed || x.value > 0.35), q = this.pb || [], hit = (i) => b[i] && !q[i]; if (b.some(Boolean) || p.axes.some(a => Math.abs(a) > 0.4)) this.device = 'pad';
      o.x += dz(p.axes[0]); o.y -= dz(p.axes[1]); const rx = dz(p.axes[2]), ry = dz(p.axes[3]); o.lx += rx * Math.abs(rx) * 3.4 * dt * this.sens; o.ly += ry * Math.abs(ry) * 2.6 * dt * this.sens; o.dig = o.dig || b[7]; if (hit(6)) o.blast = true; o.up = o.up || b[0]; o.run = o.run || b[10]; o.use = o.use || hit(2); o.bomb = o.bomb || hit(5); o.fever = o.fever || hit(3); o.home = o.home || b[13]; o.down = o.down || b[1]; o.pause = o.pause || hit(9); o.lamp = o.lamp || hit(4);
      const ax = (i, s) => p.axes[i] * s > 0.6, was = this.pa || {}; const now = { u: b[12] || ax(1, -1), d: b[13] || ax(1, 1), l: b[14] || ax(0, -1), r: b[15] || ax(0, 1) }; this.menu = { u: now.u && !was.u, d: now.d && !was.d, l: now.l && !was.l, r: now.r && !was.r, a: hit(0), b: hit(1) }; this.pa = now; this.pb = b; this.gp = p;
    }
    const l = Math.hypot(o.x, o.y); if (l > 1) { o.x /= l; o.y /= l; } if (this.inv) o.ly = -o.ly; this.mx = this.my = 0; this.hit = {}; this.blast = false; return o;
  }
  rumble(s, d) { const a = this.device === 'pad' && this.gp && this.gp.vibrationActuator; if (a) a.playEffect('dual-rumble', { duration: d, strongMagnitude: s, weakMagnitude: s * 0.7 }).catch(() => {}); }
}
