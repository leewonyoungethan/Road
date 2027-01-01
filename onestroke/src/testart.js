import { Renderer } from './gl.js'; import { buildAtlas, SP } from './art.js'; import { PALS, COL } from './const.js';
import b from '../assets/brush.woff2'; import h from '../assets/hanja.woff2';
const bin = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
(async () => {
  for (const [n, d] of [['OSBrush', b], ['OSHanja', h]]) { const f = new FontFace(n, bin(d)); await f.load(); document.fonts.add(f); }
  const c = document.getElementById('gl'); c.width = 1920; c.height = 1080; const r = new Renderer(c); window.RR = r; const t = performance.now(); r.setAtlas(buildAtlas()); window.T = performance.now() - t; window.AH = SP._canvas.height;
  window.show = (pi, names, scale = 1) => { r.pal = PALS[pi]; r.view = { x: 800, y: 450, w: 1600 / scale, h: 900 / scale }; r.clearInk(); r.paper({ flat: 1 }); let x = 800 - 780 / scale, y = 450 - 440 / scale, row = 0; for (const n of names) for (const s of SP[n]) { if (x + s.w > 800 + 780 / scale) { x = 800 - 780 / scale; y += row + 4; row = 0; } r.spr(s, x + s.w / 2, y + s.h / 2, s.w, s.h, 0, COL.red); x += s.w + 6; row = Math.max(row, s.h); } r.flush(); };
  window.names = Object.keys(SP).filter(k => k[0] !== '_'); window.ready = 1;
})().catch(e => { window.err = e.stack; });
import { makeLandscape } from './landscape.js';
window.land = (ch, seed) => { const c = document.getElementById('gl'), r = window.RR; r.pal = PALS[ch]; const t = performance.now(); makeLandscape(r, ch, seed); const k = r.snapshot(960, 611, 1); return [k.toDataURL('image/jpeg', .88), performance.now() - t]; };
