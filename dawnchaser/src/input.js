export const DEFAULT_KEYS = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], brake: ['KeyS', 'ArrowDown'], hook: ['Space'], nitro: ['KeyW', 'ArrowUp'], dash: ['ShiftLeft', 'ShiftRight'], pause: ['Escape', 'KeyP'] };
const NAMES = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Shift', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Escape: 'Esc', ControlLeft: 'Ctrl' };
let LAYOUT = null; navigator.keyboard?.getLayoutMap?.().then(m => { LAYOUT = m; }).catch(() => { }); // so AZERTY shows Q, not A
export const keyName = c => NAMES[c] || LAYOUT?.get(c)?.toUpperCase() || c.replace(/^Key|^Digit/, '');
export class Input {
  constructor(el) {
    this.down = new Set(); this.keys = structuredClone(DEFAULT_KEYS); this.dashEdge = false; this.mouse = false; this.touch = { x: 0, id: null, nitro: false, brake: false, hook: false }; this.isTouch = matchMedia('(pointer:coarse)').matches; this.pad = null; this.prev = []; this.onUi = () => { }; this.capture = null; if (this.isTouch) this.device = 'touch'; this.onTouch = () => { };
    addEventListener('keydown', e => { if (this.capture) { e.preventDefault(); const f = this.capture; this.capture = null; f(e.code); return; } if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (e.repeat) { if (e.code.startsWith('Arrow')) this.onUi(e.code, true); return; } this.setTouch(false); this.device = 'key'; if (this.keys.dash.includes(e.code)) this.dashEdge = true; this.down.add(e.code); this.onUi(e.code, false); });
    addEventListener('keyup', e => this.down.delete(e.code)); addEventListener('blur', () => { this.down.clear(); this.mouse = false; this.touch = { x: 0, id: null, nitro: false, brake: false, hook: false }; }); el.addEventListener('mousedown', e => { if (e.button === 0 && !this.isTouch) this.mouse = true; }); addEventListener('mouseup', () => { this.mouse = false; });
    const T = this.touch; el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; this.setTouch(true); this.device = 'touch'; const T = this.touch; if (T.id === null) { T.id = e.pointerId; T.ox = e.clientX; T.x = 0; } }); addEventListener('pointermove', e => { const T = this.touch; if (e.pointerId === T.id) { T.x = Math.max(-1, Math.min(1, (e.clientX - T.ox) / 46)); if (Math.abs(e.clientX - T.ox) > 60) T.ox = e.clientX - Math.sign(e.clientX - T.ox) * 60; } }); const up = e => { const T = this.touch; if (e.pointerId === T.id) { T.id = null; T.x = 0; } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  setTouch(v) { if (this.isTouch !== v) { this.isTouch = v; this.onTouch(v); } }
  rumble(strong, weak, ms) { if (this.device === 'pad') this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => { }); }
  is(a) { return this.keys[a].some(k => this.down.has(k)); }
  poll() { // gamepad edges become UI codes
    const g = [...(navigator.getGamepads?.() || [])].find(Boolean); this.pad = g || null; if (!g) return; const b = g.buttons.map(x => x.pressed), ax = [g.axes[0] || 0, g.axes[1] || 0], v = [...b, ax[0] < -.6, ax[0] > .6, ax[1] < -.6, ax[1] > .6], n = b.length, edge = i => v[i] && !this.prev[i];
    if (v.some(Boolean)) { this.device = 'pad'; this.setTouch(false); } if (this.capture && v.some((_, i) => edge(i))) { const f = this.capture; this.capture = null; this.prev = v; f(null); return; } if (edge(2) || edge(1) || edge(4) || edge(5)) this.dashEdge = true; if (edge(9)) this.onUi('Start'); if (edge(2)) this.onUi('KeyX'); if (edge(0)) this.onUi('Enter'); if (edge(1)) this.onUi('Back'); if (edge(3)) this.onUi('KeyR'); if (edge(14) || edge(n)) this.onUi('ArrowLeft'); if (edge(15) || edge(n + 1)) this.onUi('ArrowRight'); if (edge(12) || edge(n + 2)) this.onUi('ArrowUp'); if (edge(13) || edge(n + 3)) this.onUi('ArrowDown'); this.prev = v;
  }
  read() {
    const g = this.pad, T = this.touch; let x = (this.is('right') ? 1 : 0) - (this.is('left') ? 1 : 0), nitro = this.is('nitro') || T.nitro, brake = this.is('brake') || T.brake, hook = this.is('hook') || T.hook || this.mouse; if (T.id !== null) x += T.x;
    if (g) { const a = g.axes[0] || 0; if (Math.abs(a) > .14) x += Math.sign(a) * ((Math.abs(a) - .14) / .86) ** 1.2; if (g.buttons[14]?.pressed) x -= 1; if (g.buttons[15]?.pressed) x += 1; hook ||= !!g.buttons[0]?.pressed; nitro ||= g.buttons[7]?.value > .3; brake ||= g.buttons[6]?.value > .3; }
    const dash = this.dashEdge; this.dashEdge = false; return { x, nitro, brake, dash, hook };
  }
}
