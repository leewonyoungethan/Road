// Keyboard + mouse, gamepad and touch merged into one action state.
import { clamp } from './util.js';
export class Input {
  constructor(el) {
    this.keys = new Set(); this.mx = 0; this.mz = 0; this.mouse = { x: innerWidth / 2, y: innerHeight / 2, l: false, r: false, moved: 0 }; this.edge = {}; this.device = 'kb'; this.touch = { id: null, x: 0, y: 0, ox: 0, oy: 0, slam: false, dash: false, breath: false }; this.aim = null; this.nav = {};
    addEventListener('keydown', (e) => { if (e.repeat) return; this.keys.add(e.code); this.device = 'kb'; this.edge[e.code] = 1; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'NumpadEnter', 'Tab'].includes(e.code)) e.preventDefault(); this.onKey?.(e.code); });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.mouse.l = this.mouse.r = false; this.onBlur?.(); });
    addEventListener('mousemove', (e) => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) { this.device = 'kb'; } });
    el.addEventListener('mousedown', (e) => { if (e.button === 0) { this.mouse.l = true; this.edge.click = 1; } if (e.button === 2) this.mouse.r = true; }); addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.l = false; if (e.button === 2) this.mouse.r = false; }); addEventListener('contextmenu', (e) => e.preventDefault());
    const t = this.touch; el.addEventListener('touchstart', (e) => { this.device = 'touch'; e.preventDefault(); for (const q of e.changedTouches) if (t.id === null && q.clientX < innerWidth * 0.6) { t.id = q.identifier; t.ox = t.x = q.clientX; t.oy = t.y = q.clientY; } this.onTouch?.(); }, { passive: false });
    el.addEventListener('touchmove', (e) => { e.preventDefault(); for (const q of e.changedTouches) if (q.identifier === t.id) { t.x = q.clientX; t.y = q.clientY; } }, { passive: false }); const end = (e) => { for (const q of e.changedTouches) if (q.identifier === t.id) t.id = null; }; el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  }
  poll() {
    const k = this.keys, h = (...c) => c.some((q) => k.has(q)); let x = (h('KeyD', 'ArrowRight') ? 1 : 0) - (h('KeyA', 'ArrowLeft') ? 1 : 0), z = (h('KeyS', 'ArrowDown') ? 1 : 0) - (h('KeyW', 'ArrowUp') ? 1 : 0); this.aim = null;
    let slam = h('Space'), dash = h('ShiftLeft', 'ShiftRight'), breath = this.mouse.r || h('KeyE', 'KeyK'), atk = this.mouse.l || h('KeyJ'), grab = h('KeyQ', 'KeyF', 'KeyL') || this.mouse.l; if (this.edge.KeyQ || this.edge.KeyF || this.edge.click) this.pGrab = !(grab = true); this.edge = {};
    const t = this.touch; if (t.id !== null) { const R = 52, dx = (t.x - t.ox) / R, dy = (t.y - t.oy) / R, l = Math.hypot(dx, dy); if (l > 0.15) { const m = Math.min(1, l) / l; x = dx * m; z = dy * m; } if (l > 1.25) { t.ox = t.x - (dx / l) * R * 1.25; t.oy = t.y - (dy / l) * R * 1.25; } } grab ||= t.grab; slam ||= t.slam; dash ||= t.dash; breath ||= t.breath;
    const gp = [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected && g.buttons.length >= 10);
    if (gp) {
      const dz = (v) => (Math.abs(v) < 0.2 ? 0 : v), B = (i) => !!gp.buttons[i]?.pressed; const gx = dz(gp.axes[0]), gz = dz(gp.axes[1]), ax = dz(gp.axes[2] || 0), az = dz(gp.axes[3] || 0); if (gx || gz || gp.buttons.some((b) => b.pressed)) this.device = 'pad';
      if (gx || gz) { x = gx; z = gz; } if (B(14)) x = -1; if (B(15)) x = 1; if (B(12)) z = -1; if (B(13)) z = 1; if (ax || az) this.aim = Math.atan2(ax, az); slam ||= B(0); dash ||= B(1) || B(5); breath ||= B(7) || B(6); atk ||= B(3); grab ||= B(2);
      const n = { up: B(12) || gz < -0.6, down: B(13) || gz > 0.6, left: B(14) || gx < -0.6, right: B(15) || gx > 0.6, ok: B(0), back: B(1), start: B(9), alt: B(3) }; for (const q in n) if (n[q] && !this.nav[q]) this.onNav?.(q); this.nav = n; this.pad = gp;
    }
    const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } this.mx = x; this.mz = z; this.mag = clamp(l); this.slam = slam && !this.pSlam; this.dash = dash && !this.pDash; this.grab = grab && !this.pGrab; this.pGrab = grab; this.pSlam = slam; this.pDash = dash; this.breath = breath; this.atk = atk;
  }
  rumble(s, l, ms) { if (this.device === 'pad') try { this.pad?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(s), weakMagnitude: clamp(l) }); } catch { /* unsupported */ } }
  label(a) { return { kb: { grab: '{click}', slam: 'Space', dash: 'Shift', breath: 'E / RMB' }, pad: { grab: 'X', slam: 'A', dash: 'B', breath: 'RT' }, touch: { grab: '✊', slam: '⤓', dash: '»', breath: '●' } }[this.device][a]; }
}
