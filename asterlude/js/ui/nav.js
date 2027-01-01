// Gamepad + arrow-key navigation: everything pressable (DOM buttons and stars) is one spatial field.
import { audio } from './audio.js';
export class Nav {
  constructor(app) { this.app = app; this.on = false; this.cur = null; this.prev = {}; this.rep = 0; }
  mouse() { if (this.on) { this.on = false; this.app.sky.pad = false; this.mark(null); document.body.classList.remove('pad'); } }
  reset() { if (this.on) { this.mark(null); this.cur = null; setTimeout(() => this.on && !this.cur && this.pickFirst(), 30); } }
  list() {
    const a = this.app, out = [], root = a.modals.length ? '#modal' : '#stage';
    document.querySelectorAll(`${root} [data-act]:not([disabled]), ${root} input`).forEach(el => { if (a.modals.length || !el.closest('#modal')) { const r = el.getBoundingClientRect(); if (r.width && r.height) out.push({ el, x: (r.left + r.width / 2 - a.ox) / a.k, y: (r.top + r.height / 2 - a.oy) / a.k }); } });
    if (!a.modals.length && a.sky.enabled) for (const v of a.sky.vis.values()) out.push({ id: v.id, x: v.x, y: v.y }); return out;
  }
  pickFirst() { const l = this.list(); const c = l.find(c => c.id) || l.find(c => c.el?.classList.contains('main')) || l[0]; if (c) this.mark(c); }
  mark(c) {
    document.querySelector('.navd')?.classList.remove('navd'); this.cur = c; const s = this.app.sky; if (!c) return;
    if (c.el) { c.el.classList.add('navd'); c.el.scrollIntoView?.({ block: 'nearest' }); s.hover = 0; const t = c.el.closest('[data-tip]'); t ? this.app.showTip(t) : this.app.hideTip(); } else { s.hover = 0; s.ptr.down = false; s.move(c.x, c.y); this.app.starTip(c.id); } audio.hover();
  }
  enable() { if (!this.on) { this.on = true; this.app.sky.pad = true; document.body.classList.add('pad'); } }
  dir([dx, dy]) {
    const was = this.on; this.enable(); if (!was || !this.cur || (this.cur.el && !document.contains(this.cur.el))) return this.pickFirst();
    if (this.cur.el?.type === 'range' && dx) { this.cur.el.value = +this.cur.el.value + dx * 0.05; this.cur.el.dispatchEvent(new Event('input', { bubbles: true })); return; }
    let o = this.cur; if (o.id) { const v = this.app.sky.vis.get(o.id); if (v) o = { ...o, x: v.x, y: v.y }; } let b = null, bs = 1e9;
    for (const c of this.list()) { if ((c.el && c.el === o.el) || (c.id && c.id === o.id)) continue; const x = c.x - o.x, y = c.y - o.y, al = x * dx + y * dy, pr = Math.abs(x * dy - y * dx); if (al < 6) continue; const s = al + pr * 2.2; if (s < bs) { bs = s; b = c; } } if (b) this.mark(b);
  }
  accept() { const c = this.cur; if (!c) { this.pickFirst(); return true; } if (c.id) { if (!this.app.sky.enabled) return false; this.app.sky.press(c.id); return true; } if (!document.contains(c.el)) { this.cur = null; return false; } c.el.click(); return true; }
  poll(dt) {
    const g = (navigator.getGamepads?.() || []).find?.(Boolean); if (!g) return; const B = i => g.buttons[i]?.pressed, a = this.app, hit = i => B(i) && !this.prev[i];
    const ax = g.axes[0] || 0, ay = g.axes[1] || 0; let d = B(14) ? [-1, 0] : B(15) ? [1, 0] : B(12) ? [0, -1] : B(13) ? [0, 1] : Math.hypot(ax, ay) > 0.55 ? (() => { const l = Math.hypot(ax, ay); return [ax / l, ay / l]; })() : null;
    if (d) { this.rep -= dt; if (this.rep <= 0) { a.wake(); this.dir(d); this.rep = this.held ? 0.14 : 0.32; this.held = true; } } else { this.rep = 0; this.held = false; }
    const S = a.sky, play = S.enabled && !a.modals.length; if (hit(0)) { a.wake(); this.enable(); S.fast = true; this.accept(); } if (hit(1)) { play && S.path.length ? S.undo() : a.back(); } if (play) { if (hit(7)) S.grab(); if (hit(2)) a.do('cast'); if (hit(3)) a.do('turn'); if (hit(4)) a.do('deck'); if (hit(5)) a.do('patterns'); } if (hit(9)) a.modals.length ? a.back() : a.do('pause');
    g.buttons.forEach((b, i) => { this.prev[i] = b.pressed; });
  }
}
