// Dev-only: deterministic capture. A virtual clock drives the game, timers, CSS animation and an OfflineAudioContext.
import { Audio } from './audio.js';
export function virtual(app, seconds) {
  const off = new OfflineAudioContext(2, Math.ceil(seconds * 44100), 44100); let V = 0; const base = performance.now(), q = []; let id = 1e6;
  const ctx = new Proxy(off, { get(t, k) { if (k === 'currentTime') return V; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } });
  window.setTimeout = (f, ms = 0) => { q.push({ at: V + ms / 1000, f, id: ++id }); return id; }; performance.now = () => base + V * 1000; const raf = []; window.requestAnimationFrame = f => { raf.push(f); return 0; };
  app.manual = true; const a = (app.a = new Audio(ctx)); app.G.a = a; app.applyOpt(); const seen = new WeakMap();
  return {
    a, step(dt) { V += dt; app.frame(dt); a.tick(0.2); for (const e of q.filter(e => e.at <= V)) { q.splice(q.indexOf(e), 1); e.f(); } for (const f of raf.splice(0)) f(performance.now()); for (const an of document.getAnimations()) { if (!seen.has(an)) { seen.set(an, V); an.pause(); } const t = (V - seen.get(an)) * 1000, end = an.effect.getComputedTiming().endTime; if (t >= end) { an.finish(); } else an.currentTime = t; } },
    async wav() { const b = await off.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), o = new DataView(new ArrayBuffer(44 + L.length * 4)), w = (p, s) => [...s].forEach((c, i) => o.setUint8(p + i, c.charCodeAt(0))); w(0, 'RIFF'); o.setUint32(4, 36 + L.length * 4, true); w(8, 'WAVEfmt '); o.setUint32(16, 16, true); o.setUint16(20, 1, true); o.setUint16(22, 2, true); o.setUint32(24, 44100, true); o.setUint32(28, 176400, true); o.setUint16(32, 4, true); o.setUint16(34, 16, true); w(36, 'data'); o.setUint32(40, L.length * 4, true); let pk = 0; for (let i = 0; i < L.length; i++) { pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); o.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); o.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); } let s = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { pk, data: btoa(s) }; },
  };
}
