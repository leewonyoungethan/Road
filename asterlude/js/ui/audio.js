// Everything you hear is synthesised here. Constellations become looping phrases over a slow chord bed.
const SCALES = [ // per act: root (midi), pentatonic-ish mode, chord roots (scale steps in semitones)
  { root: 45, sc: [0, 3, 5, 7, 10], ch: [[0, 7, 12, 15], [-4, 3, 8, 12], [-2, 5, 10, 14], [3, 7, 10, 15]] },
  { root: 43, sc: [0, 2, 5, 7, 9], ch: [[0, 7, 9, 14], [-3, 4, 9, 12], [5, 9, 12, 16], [-5, 2, 7, 11]] },
  { root: 47, sc: [0, 3, 5, 7, 10], ch: [[0, 7, 10, 15], [-7, 0, 5, 8], [-4, 3, 8, 12], [-2, 5, 10, 14]] },
  { root: 44, sc: [0, 2, 3, 7, 9], ch: [[0, 7, 14, 15], [5, 9, 12, 15], [-2, 5, 9, 12], [3, 7, 10, 14]] },
  { root: 42, sc: [0, 2, 4, 7, 9], ch: [[0, 7, 11, 16], [-3, 4, 9, 11], [5, 9, 12, 16], [-5, 2, 7, 9]] },
  { root: 46, sc: [0, 2, 5, 7, 10], ch: [[0, 7, 14, 17], [-2, 5, 10, 14], [-5, 2, 7, 12], [3, 10, 14, 17]] },
  { root: 41, sc: [0, 1, 5, 7, 8], ch: [[0, 7, 12, 13], [1, 8, 12, 17], [-4, 3, 8, 12], [-2, 5, 8, 13]] },
  { root: 40, sc: [0, 3, 5, 7, 10], ch: [[0, 7, 12, 19], [-4, 3, 12, 15], [1, 8, 13, 17], [-2, 5, 10, 17]] },
];
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
export class Audio_ {
  constructor() { this.vol = { master: 0.8, music: 0.7, sfx: 0.8 }; this.layers = []; this.act = 0; this.mood = 'title'; this.step = 0; this.ctx = null; this.tension = 0; }
  start(ctx) {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!ctx && !AC) return;
    const c = this.ctx = ctx || new AC({ latencyHint: 'interactive' });
    this.out = c.createDynamicsCompressor(); this.out.threshold.value = -14; this.out.ratio.value = 5; this.out.attack.value = 0.004; this.out.release.value = 0.2;
    this.master = c.createGain(); this.out.connect(this.master); this.master.connect(c.destination);
    this.music = c.createGain(); this.sfx = c.createGain(); this.duck = c.createGain(); this.music.connect(this.duck); this.duck.connect(this.out); this.sfx.connect(this.out);
    this.rev = c.createConvolver(); this.rev.buffer = this._ir(4.2); const rg = c.createGain(); rg.gain.value = 0.55; this.rev.connect(rg); rg.connect(this.out);
    this.mrev = c.createGain(); this.mrev.gain.value = 0.5; this.music.connect(this.mrev); this.mrev.connect(this.rev);
    this.srev = c.createGain(); this.srev.gain.value = 0.35; this.sfx.connect(this.srev); this.srev.connect(this.rev);
    this.delay = c.createDelay(2); this.delay.delayTime.value = 0.36 * 1.5; const fb = c.createGain(); fb.gain.value = 0.36; const lp = c.createBiquadFilter(); lp.frequency.value = 2200; this.delay.connect(lp); lp.connect(fb); fb.connect(this.delay); lp.connect(this.music);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this._water(); this.setVol(); this.next = c.currentTime + 0.15; if (!ctx) this.timer = setInterval(() => this.tick(), 60);
  }
  _ir(len) { const c = this.ctx, n = Math.floor(c.sampleRate * len), b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n, k = 0.55 * (1 - t) + 0.04; lp += (Math.random() * 2 - 1 - lp) * k; d[i] = lp * Math.pow(1 - t, 2.6) * (i < 400 ? i / 400 : 1); } } return b; }
  _water() { const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = 0.5; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.5; const g = c.createGain(); g.gain.value = 0.014; const l = c.createOscillator(); l.frequency.value = 0.11; const lg = c.createGain(); lg.gain.value = 0.008; l.connect(lg); lg.connect(g.gain); s.connect(f); f.connect(g); g.connect(this.music); s.start(); l.start(); }
  setVol(v) { Object.assign(this.vol, v); if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.vol.master ** 1.5, t, 0.03); this.music.gain.setTargetAtTime(this.vol.music ** 1.5 * 1.9, t, 0.03); this.sfx.gain.setTargetAtTime(this.vol.sfx ** 1.5, t, 0.03); }
  suspend(x) { if (this.ctx) x ? this.ctx.suspend?.() : this.ctx.resume?.(); }
  scene(act, mood) { this.act = act % 8; this.mood = mood; if (mood === 'title' || mood === 'night') this.layers = []; }
  get S() { return SCALES[this.act]; }
  // y (165 low pitch … 790) → pitch in the act's scale
  pitch(y) { const n = Math.round((790 - y) / 625 * 11), s = this.S.sc; return this.S.root + 24 + s[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5); }
  addPhrase(rec) { // stars → a 16/32-step loop
    const n = rec.pts.length; const gap = n > 8 ? 1 : n > 5 ? 2 : 3; const len = n * gap > 16 ? 32 : 16; const notes = rec.pts.map((p, i) => ({ s: (i * gap + (rec.pid * 2)) % len, m: this.pitch(p[1]), c: p[2], pan: (p[0] - 960) / 800, v: 0.5 + p[3] / 20 }));
    if (rec.closed) notes.push({ ...notes[0], s: (n * gap + rec.pid * 2) % len, v: 0.45 }); this.layers.push({ notes, len, born: this.step }); if (this.layers.length > 5) this.layers.shift();
  }
  get spb() { return this.mood === 'boss' ? 0.3 : this.mood === 'market' ? 0.33 : 0.36; } // seconds per eighth
  tick(until) {
    const c = this.ctx; if (!c || (c.state !== 'running' && until == null)) return; const ahead = until ?? c.currentTime + 0.25; if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05;
    while (this.next < ahead) { this._step(this.step++, this.next); this.next += this.spb; }
  }
  _step(s, t) {
    const S = this.S, bar = Math.floor(s / 16), ch = S.ch[bar % 4], boss = this.mood === 'boss', mk = this.mood === 'market', ttl = this.mood === 'title';
    if (s % 16 === 0) { const d = this.spb * 16; ch.forEach((n, i) => this._pad(mtof(S.root + 12 + n), t, d, 0.046 - i * 0.004, (i - 1.5) * 0.4, boss ? 900 : 1300)); this._bass(mtof(S.root + ch[0] - (S.root + ch[0] > 44 ? 12 : 0)), t, d * 0.95, boss ? 0.2 : 0.15); }
    if (boss) { if (s % 8 === 0 || s % 16 === 3) this._drum(t, 0.5); if (s % 8 === 4) this._tick(t, 0.05, 1800); if (s % 4 === 2) this._bass(mtof(S.root + ch[0]), t, 0.25, 0.09); }
    if (mk) { const a = [0, 2, 1, 3, 2, 1, 3, 2][s % 8]; this.voice(2, S.root + 24 + ch[a], t, 0.16, (a - 1.5) * 0.3, this.music); if (s % 4 === 0) this._tick(t, 0.03, 5200); if (s % 8 === 4) this._tick(t, 0.06, 2600); }
    if (ttl || (!this.layers.length && !mk)) { const r = ((s * 7919 + bar * 31) % 97) / 97; if (r < (ttl ? 0.3 : 0.13)) this.voice([1, 0, 4][s % 3], S.root + 36 + S.sc[(s * 3 + bar) % 5], t, 0.10, Math.sin(s) * 0.6, this.music, true); }
    for (const l of this.layers) { const age = this.step - l.born, q = s % l.len; for (const n of l.notes) if (n.s === q) this.voice(n.c, n.m, t, 0.12 * n.v * Math.max(0.4, 1 - age / 260), n.pan, this.music, true); }
    if (this.onbeat) { const dt = Math.max(0, t - this.ctx.currentTime) * 1000; if (s % 2 === 0) setTimeout(() => this.onbeat?.(s), dt); }
  }
  _env(g, t, a, d, v) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  _osc(type, f, t, dur, g, det) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (det) o.detune.value = det; o.connect(g); o.start(t); o.stop(t + dur); return o; }
  _pan(p, dest) { const n = this.ctx.createStereoPanner(); n.pan.value = Math.max(-1, Math.min(1, p)); n.connect(dest); return n; }
  _pad(f, t, d, v, pan, cut) { const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.6; lp.frequency.setValueAtTime(cut * 0.45, t); lp.frequency.linearRampToValueAtTime(cut, t + d * 0.5); lp.frequency.linearRampToValueAtTime(cut * 0.45, t + d * 1.2); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * 0.35); g.gain.setValueAtTime(v, t + d * 0.8); g.gain.linearRampToValueAtTime(0, t + d * 1.3); lp.connect(g); g.connect(this._pan(pan, this.music)); for (const x of [-7, 6]) this._osc('sawtooth', f, t, d * 1.32, lp, x); this._osc('triangle', f / 2, t, d * 1.32, lp); }
  _bass(f, t, d, v) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.06, d * 0.3)); g.gain.linearRampToValueAtTime(v * 0.6, t + d * 0.6); g.gain.linearRampToValueAtTime(0.0001, t + d); g.connect(this.music); this._osc('sine', f, t, d + 0.02, g); }
  _drum(t, v) { const g = this.ctx.createGain(); this._env(g, t, 0.004, 0.42, v); g.connect(this.music); const o = this._osc('sine', 110, t, 0.5, g); o.frequency.exponentialRampToValueAtTime(38, t + 0.16); }
  _tick(t, v, f) { this._noise(t, 0.05, v, f, 'bandpass', this.music); }
  _noise(t, d, v, f, type = 'bandpass', dest = this.sfx, f2) { const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.Q.value = 1; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.03, d * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b); b.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + d + 0.02); }
  // One timbre per star colour: azure bell, pearl felt piano, gold kalimba, crimson bowed string, violet glass choir.
  voice(col, midi, t, v, pan, dest, echo) {
    const c = this.ctx, f = mtof(midi), g = c.createGain(), p = this._pan(pan || 0, dest || this.sfx); g.connect(p); if (echo) { const e = c.createGain(); e.gain.value = 0.3; p.connect(e); e.connect(this.delay); }
    if (col === 0) { const mg = c.createGain(); mg.gain.setValueAtTime(f * 2.4, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.9); const o = this._osc('sine', f, t, 1.9, g); const m = this._osc('sine', f * 3.5, t, 1.9, mg); mg.connect(o.frequency); this._env(g, t, 0.003, 1.8, v * 0.8); }
    else if (col === 1) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.7); lp.connect(g); this._osc('triangle', f, t, 1.5, lp, -3); this._osc('triangle', f, t, 1.5, lp, 4); this._osc('sine', f * 2, t, 1.5, lp); this._env(g, t, 0.006, 1.4, v * 0.55); }
    else if (col === 2) { this._osc('sine', f, t, 0.9, g); const h = c.createGain(); this._env(h, t, 0.001, 0.09, 0.5); h.connect(g); this._osc('sine', f * 5.4, t, 0.12, h); this._env(g, t, 0.002, 0.8, v * 1.1); }
    else if (col === 3) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(3200, f * 4); lp.connect(g); for (const x of [-6, 7]) { const o = this._osc('sawtooth', f, t, 1.3, lp, x); const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.2; lg.gain.value = f * 0.006; l.connect(lg); lg.connect(o.frequency); l.start(t + 0.15); l.stop(t + 1.3); } g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.34, t + 0.07); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.25); }
    else { this._osc('sine', f, t, 1.7, g); this._osc('sine', f * 2.003, t, 1.7, g); this._osc('triangle', f * 0.5, t, 1.7, g); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.34, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6); }
  }
  get ok() { return this.ctx && this.ctx.state === 'running'; }
  get now() { return this.ctx.currentTime; }
  // ── effects
  star(s, i = 0) { if (this.ok) this.voice(s.c, this.pitch(s.y), this.now, 0.34, (s.x - 960) / 900, this.sfx); }
  tickUp(i, c = 2) { if (!this.ok) return; const n = Math.min(i, 24), sc = this.S.sc; this.voice(c, this.S.root + 24 + sc[n % 5] + 12 * Math.floor(n / 5), this.now, 0.26, 0, this.sfx); }
  res(i) { if (!this.ok) return; this.tickUp(i + 2, 0); }
  mult(i) { if (!this.ok) return; const t = this.now, S = this.S; [0, 7, 12].forEach((n, k) => this.voice(3, S.root + 24 + n + Math.min(i, 8), t + k * 0.02, 0.3, (k - 1) * 0.3, this.sfx)); this._noise(t, 0.25, 0.10, 700, 'bandpass', this.sfx, 3800); }
  boom(k = 1) { if (!this.ok) return; const t = this.now, S = this.S; const g = this.ctx.createGain(); this._env(g, t, 0.005, 1.1, 0.55 * k); g.connect(this.sfx); const o = this._osc('sine', 130, t, 1.2, g); o.frequency.exponentialRampToValueAtTime(34, t + 0.5); this._noise(t, 1.5, 0.16 * k, 2600, 'lowpass', this.sfx, 200); S.ch[0].forEach((n, i) => this.voice(0, S.root + 36 + n, t + i * 0.045, 0.22 * k, (i - 1.5) * 0.4, this.sfx)); }
  win() { if (!this.ok) return; const t = this.now, S = this.S; for (let i = 0; i < 10; i++) this.voice(i % 2 ? 0 : 1, S.root + 24 + S.sc[i % 5] + 12 * Math.floor(i / 5), t + i * 0.07, 0.26, (i - 5) / 7, this.sfx); this.boom(0.8); }
  lose() { if (!this.ok) return; const t = this.now, S = this.S; [12, 10, 7, 3, 0].forEach((n, i) => this.voice(3, S.root + 12 + n, t + i * 0.28, 0.4, 0, this.sfx)); this._noise(t, 3, 0.12, 900, 'lowpass', this.sfx, 90); }
  turn() { if (!this.ok) return; const t = this.now; this._noise(t, 1.3, 0.16, 300, 'bandpass', this.sfx, 2400); const S = this.S; for (let i = 0; i < 7; i++) this.voice(4, S.root + 36 + S.sc[(6 - i) % 5] + (i < 2 ? 12 : 0), t + i * 0.08, 0.13, (i - 3) / 4, this.sfx); }
  hover() { if (this.ok) this._noise(this.now, 0.03, 0.035, 3800); }
  click() { if (this.ok) { this._noise(this.now, 0.05, 0.12, 1900); this.voice(2, this.S.root + 36, this.now, 0.09, 0, this.sfx); } }
  deny() { if (this.ok) { const g = this.ctx.createGain(); this._env(g, this.now, 0.004, 0.16, 0.14); g.connect(this.sfx); this._osc('triangle', 130, this.now, 0.2, g); this._osc('triangle', 138, this.now, 0.2, g); } }
  coin(i = 0) { if (this.ok) { const t = this.now; this.voice(2, 84 + Math.min(i, 8), t, 0.16, 0, this.sfx); this.voice(2, 91 + Math.min(i, 8), t + 0.06, 0.16, 0, this.sfx); } }
  card() { if (this.ok) { const t = this.now; this._noise(t, 0.14, 0.13, 900, 'bandpass', this.sfx, 2600); this.voice(1, this.S.root + 31, t + 0.03, 0.22, 0, this.sfx); } }
  spirit(i) { if (!this.ok) return; const t = this.now, S = this.S, up = [[0, 2, 4], [0, 1, 2, 3, 4, 6], [4, 2, 5], [0, 3, 1, 4], [0, 2, 3, 5], [-5, -3, 0, 2], [3, 4, 2, 5], [4, 5, 6, 7], [0, 2, 4, 5, 7, 9]][i] || [0, 2, 4]; up.forEach((n, k) => this.voice([2, 0, 3, 0, 2, 4, 3, 4, 2][i], S.root + 24 + S.sc[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5), t + k * 0.085, 0.26, (k / up.length - 0.5) * 0.8, this.sfx)); this._noise(t, 0.9, 0.05, 1200, 'bandpass', this.sfx, 5200); }
  whoosh() { if (this.ok) this._noise(this.now, 1.1, 0.07, 900, 'bandpass', this.sfx, 3600); }
  wish() { if (!this.ok) return; const t = this.now, S = this.S; for (let i = 0; i < 6; i++) this.voice(2, S.root + 36 + S.sc[i % 5] + 12 * Math.floor(i / 5), t + i * 0.055, 0.24, Math.sin(i), this.sfx); }
  shatter() { if (!this.ok) return; const t = this.now; this.boom(1); this._noise(t, 1.6, 0.34, 3800, 'bandpass', this.sfx, 700); this._noise(t + 0.05, 2.4, 0.3, 120, 'lowpass', this.sfx, 60); }
  curse() { if (this.ok) { const t = this.now; this._noise(t, 1.8, 0.2, 160, 'lowpass', this.sfx, 500); [0, 1, 6].forEach((n, i) => this.voice(3, this.S.root + n, t + i * 0.1, 0.45, (i - 1) * 0.5, this.sfx)); } }
  destroy_() { if (this.ok) { const t = this.now; this._noise(t, 0.5, 0.2, 4200, 'highpass'); this.voice(0, 52, t, 0.22, 0, this.sfx); } }
}
export const audio = new Audio_();
