// Unified mouse / keyboard / touch / gamepad input.
import { clamp } from './util.js';
export class Input {
  constructor(el) {
    this.el = el; this.k = {}; this.mx = 0; this.my = 0; this.draw = false; this.just = {}; this.mode = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'; this.stick = null; this.pen = null; this.pad = null; this.cur = { x: 0, y: 0 }; this.move = { x: 0, y: 0 }; this.pb = {};
    const key = (e, d) => { if (e.target?.tagName === 'INPUT') return; if (d && !this.k[e.code]) this.just[e.code] = true; this.k[e.code] = d; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) && this.playing) e.preventDefault(); if (d && /^(Key|Arrow|Space)/.test(e.code)) this.mode = 'mouse'; };
    addEventListener('keydown', e => key(e, true)); addEventListener('keyup', e => key(e, false));
    addEventListener('blur', () => { this.k = {}; this.draw = false; this.cancel = true; });
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* synthetic event */ }
      if (e.pointerType === 'touch') { this.mode = 'touch'; const left = e.clientX < innerWidth * 0.4 && e.clientY > innerHeight * 0.3; if (left && !this.stick) this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; else if (!this.pen) { this.pen = { id: e.pointerId }; this.mx = e.clientX; this.my = e.clientY; this.draw = true; } return; }
      this.mode = 'mouse'; this.mx = e.clientX; this.my = e.clientY; if (e.button === 0) this.draw = true; if (e.button === 2) this.just.Ult = true;
    });
    const mv = e => { if (this.stick && e.pointerId === this.stick.id) { const s = this.stick; s.dx = e.clientX - s.x; s.dy = e.clientY - s.y; const l = Math.hypot(s.dx, s.dy); if (l > 56) { s.x += s.dx * (1 - 56 / l); s.y += s.dy * (1 - 56 / l); s.dx *= 56 / l; s.dy *= 56 / l; } return; } if (e.pointerType === 'touch' && (!this.pen || e.pointerId !== this.pen.id)) return; if (e.pointerType !== 'touch' && (Math.abs(e.movementX) + Math.abs(e.movementY) > 0)) this.mode = 'mouse'; this.mx = e.clientX; this.my = e.clientY; if (this.draw && e.getCoalescedEvents) this.trail = (this.trail || []).concat(e.getCoalescedEvents().map(q => [q.clientX, q.clientY])); };
    el.addEventListener('pointermove', mv);
    const up = e => { if (this.stick && e.pointerId === this.stick.id) { this.stick = null; return; } if (e.pointerType === 'touch') { if (this.pen && e.pointerId === this.pen.id) { this.pen = null; this.draw = false; } return; } if (e.button === 0 || e.type === 'pointercancel') this.draw = false; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  press(c) { const v = this.just[c]; this.just[c] = false; return !!v; }
  poll(dt) {
    const k = this.k; let x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), y = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
    if (this.stick) { x = this.stick.dx / 50; y = this.stick.dy / 50; }
    const g = navigator.getGamepads ? [...navigator.getGamepads()].find(p => p && p.connected) : null; this.rx = this.ry = 0; this.pad = g || null;
    if (g) {
      const dz = (a, b) => { const l = Math.hypot(a, b); return l < 0.18 ? [0, 0] : [(a / l) * Math.min(1, (l - 0.18) / 0.76), (b / l) * Math.min(1, (l - 0.18) / 0.76)]; };
      const [lx, ly] = dz(g.axes[0] || 0, g.axes[1] || 0), [rx, ry] = dz(g.axes[2] || 0, g.axes[3] || 0), B = i => !!g.buttons[i]?.pressed || (g.buttons[i]?.value || 0) > 0.4;
      const names = { 0: 'PadA', 1: 'PadB', 2: 'PadX', 3: 'PadY', 4: 'PadLB', 6: 'PadLT', 9: 'PadStart', 12: 'PadUp', 13: 'PadDown', 14: 'PadLeft', 15: 'PadRight' };
      for (const i in names) { const d = B(+i); if (d && !this.pb[i]) { this.just[names[i]] = true; this.mode = 'pad'; } this.pb[i] = d; }
      const dr = B(7) || B(5); if (Math.hypot(lx, ly) > 0.2 || Math.hypot(rx, ry) > 0.2 || dr) this.mode = 'pad';
      if (this.mode === 'pad') { if (lx || ly) { x = lx; y = ly; } this.rx = rx; this.ry = ry; this.draw = dr; }
      for (const [n, v] of [['PadLeft', lx < -0.6], ['PadRight', lx > 0.6], ['PadUp', ly < -0.6], ['PadDown', ly > 0.6]]) { if (v && !this.pb['s' + n]) this.just[n] = true; this.pb['s' + n] = v; }
    }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.move.x = clamp(x, -1, 1); this.move.y = clamp(y, -1, 1); return dt;
  }
}
