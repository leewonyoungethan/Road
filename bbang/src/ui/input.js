/** Keyboard, mouse, gamepad and touch, folded into one driving input and a stream of menu actions. */
export class Input {
  constructor(set) {
    this.set = set; this.down = new Set(); this.mouse = { x: 0, y: 0, l: false, r: false }; this.mode = 'key'; this.onMenu = null; this.capture = null; this.touch = { id: null, x: 0, y: 0, ox: 0, oy: 0, drift: false }; this.pad = null; this.prev = []; this.rep = 0;
    addEventListener('keydown', (e) => {
      if (this.capture) { e.preventDefault(); const f = this.capture; this.capture = null; f(e.code); return; }
      if (e.repeat) { if (e.code.startsWith('Arrow')) this.onMenu?.(e.code.slice(5).toLowerCase(), e); return; } this.down.add(e.code); this.mode = 'key';
      const m = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', Escape: 'back', KeyP: 'pause', KeyR: 'reroll', KeyB: 'banish', KeyM: 'mute', F11: 'full' }[e.code] || { [set.keys.up]: 'up', [set.keys.down]: 'down', [set.keys.left]: 'left', [set.keys.right]: 'right', [set.keys.drift]: 'ok' }[e.code] || (/^(Digit|Numpad)[1-5]$/.test(e.code) ? 'n' + e.code.slice(-1) : null);
      if (m) this.onMenu?.(m, e); if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F11'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.down.delete(e.code)); addEventListener('blur', () => { this.down.clear(); this.mouse.l = this.mouse.r = false; this.onBlur?.(); });
    addEventListener('mousemove', (e) => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; }); addEventListener('mousedown', (e) => { if (e.button === 0) this.mouse.l = true; if (e.button === 2) this.mouse.r = true; }); addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.l = false; if (e.button === 2) this.mouse.r = false; }); addEventListener('contextmenu', (e) => e.preventDefault());
  }
  bindTouch(area, stick, drift) {
    this.stick = stick; const t = this.touch, st = (e) => { this.mode = 'touch'; document.body.classList.add('touch'); for (const q of e.changedTouches) if (t.id === null) { t.id = q.identifier; t.ox = q.clientX; t.oy = q.clientY; t.x = t.y = 0; stick.style.cssText = `left:${t.ox}px;top:${t.oy}px;opacity:1`; } e.preventDefault(); };
    area.addEventListener('touchstart', st, { passive: false });
    area.addEventListener('touchmove', (e) => { for (const q of e.changedTouches) if (q.identifier === t.id) { let x = (q.clientX - t.ox) / 52, y = (q.clientY - t.oy) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } t.x = x; t.y = y; stick.firstElementChild.style.transform = `translate(${x * 34}px,${y * 34}px)`; } e.preventDefault(); }, { passive: false });
    const en = (e) => { for (const q of e.changedTouches) if (q.identifier === t.id) { t.id = null; stick.style.opacity = 0; } }; area.addEventListener('touchend', en); area.addEventListener('touchcancel', en);
    drift.addEventListener('touchstart', (e) => { t.drift = true; e.preventDefault(); }, { passive: false }); for (const k of ['touchend', 'touchcancel']) drift.addEventListener(k, () => { t.drift = false; });
  }
  /** Menu events from the gamepad; call once per frame. */
  poll(dt) {
    let p = null; try { p = [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected); } catch { /* blocked by policy */ } this.pad = p; if (!p) return;
    const b = p.buttons.map((q) => q.pressed), ed = (i) => b[i] && !this.prev[i]; if (b.some(Boolean) || Math.hypot(p.axes[0], p.axes[1]) > 0.4) this.mode = 'pad';
    if (ed(0)) this.onMenu?.('ok'); if (ed(1)) this.onMenu?.('back'); if (ed(9)) this.onMenu?.('pause'); if (ed(2)) this.onMenu?.('reroll'); if (ed(3)) this.onMenu?.('banish');
    const d = b[12] || p.axes[1] < -0.6 ? 'up' : b[13] || p.axes[1] > 0.6 ? 'down' : b[14] || p.axes[0] < -0.6 ? 'left' : b[15] || p.axes[0] > 0.6 ? 'right' : null; this.rep -= dt; if (d && (d !== this.pd || this.rep <= 0)) { this.rep = d !== this.pd ? 0.38 : 0.13; this.onMenu?.(d); } this.pd = d; this.prev = b;
  }
  rumble(a, ms) { try { this.mode === 'pad' && this.pad?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: a, weakMagnitude: a * 0.6 }); } catch { /* optional */ } }
  drive(carScreen) {
    const D = this.down, k = this.set.keys, o = { mx: 0, mz: 0, drift: D.has(k.drift) || D.has('ShiftLeft') || D.has('ShiftRight') }; const l = D.has(k.left) || D.has('ArrowLeft'), r = D.has(k.right) || D.has('ArrowRight'), u = D.has(k.up) || D.has('ArrowUp'), d = D.has(k.down) || D.has('ArrowDown');
    if (this.mode === 'touch') { o.mx = this.touch.x; o.mz = this.touch.y; if (Math.hypot(o.mx, o.mz) < 0.2) { o.mx = this.lx || 0; o.mz = this.lz || 0; } else { this.lx = o.mx; this.lz = o.mz; } o.drift = this.touch.drift; return o; }
    if (this.pad && this.mode === 'pad') { const p = this.pad, x = p.axes[0], y = p.axes[1]; if (Math.hypot(x, y) > 0.2) { o.mx = x; o.mz = y; } o.drift = p.buttons[0]?.pressed || p.buttons[5]?.pressed || p.buttons[7]?.value > 0.3; return o; }
    if (this.set.ctl === 1) { const x = this.mouse.x - carScreen[0], y = (this.mouse.y - carScreen[1]) * 1.35, q = Math.hypot(x, y); if (q > 24) { o.mx = x / q; o.mz = y / q; const m = Math.min(1, q / 90); o.mx *= m; o.mz *= m; } o.drift ||= this.mouse.l || this.mouse.r; return o; }
    if (this.set.ctl === 2) { return { wheel: true, steer: (r ? 1 : 0) - (l ? 1 : 0), gas: d ? 0 : u ? 1 : 0.75, drift: o.drift, mx: 0, mz: 0 }; }
    o.mx = (r ? 1 : 0) - (l ? 1 : 0); o.mz = (d ? 1 : 0) - (u ? 1 : 0); const q = Math.hypot(o.mx, o.mz); if (q > 1) { o.mx /= q; o.mz /= q; } return o;
  }
}
export const keyName = (c) => ({ Space: 'Space', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }[c] || c.replace(/^(Key|Digit)/, '').replace('Left', ' L').replace('Right', ' R'));
