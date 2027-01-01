import { clamp } from './core.js';
// Everything you hear is synthesised here. The conductor also owns the heartbeat clock.
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
// one song per zone: bpm, root, chords (semitones from root), arp feel
const SONGS = [
  { bpm: 84, root: 60, ch: [[0, 4, 7, 11, 14], [9, 12, 16, 19, 23], [5, 9, 12, 16, 19], [7, 11, 14, 17, 21]], arp: [0, 2, 4, 3, 1, 2, 4, 2], tone: 'triangle' },
  { bpm: 88, root: 57, ch: [[0, 3, 7, 10, 14], [5, 8, 12, 15, 19], [8, 12, 15, 19, 22], [7, 10, 14, 17, 19]], arp: [0, 1, 2, 4, 2, 1, 3, 2], tone: 'triangle' },
  { bpm: 92, root: 62, ch: [[0, 3, 7, 10, 14], [10, 14, 17, 21, 24], [8, 12, 15, 19, 22], [10, 14, 17, 19, 22]], arp: [0, 2, 1, 3, 2, 4, 3, 1], tone: 'square' },
  { bpm: 96, root: 64, ch: [[0, 4, 7, 11, 16], [2, 6, 9, 14, 18], [9, 12, 16, 19, 23], [7, 11, 14, 18, 21]], arp: [4, 2, 3, 1, 4, 3, 2, 0], tone: 'sine' },
  { bpm: 102, root: 61, ch: [[0, 4, 7, 11, 14], [4, 8, 11, 14, 18], [9, 13, 16, 20, 23], [5, 9, 12, 16, 17]], arp: [0, 4, 2, 4, 1, 4, 3, 4], tone: 'sine' },
  { bpm: 110, root: 55, ch: [[0, 3, 7, 12, 15], [0, 3, 8, 12, 15], [1, 5, 8, 13, 17], [7, 11, 14, 17, 19]], arp: [0, 1, 0, 2, 0, 3, 2, 1], tone: 'sawtooth' },
  { bpm: 118, root: 58, ch: [[0, 3, 7, 10, 15], [8, 12, 15, 19, 22], [3, 7, 10, 14, 19], [10, 14, 17, 22, 26]], arp: [0, 2, 4, 2, 3, 1, 4, 2], tone: 'triangle' },
  { bpm: 126, root: 60, ch: [[0, 4, 7, 12, 16], [7, 11, 14, 19, 23], [9, 12, 16, 21, 24], [5, 9, 12, 17, 21]], arp: [0, 2, 4, 2, 1, 3, 4, 3], tone: 'sawtooth' },
];
export class Audio {
  constructor() {
    this.ctx = null; this.vol = { master: 0.8, music: 0.7, sfx: 0.9 }; this.song = 0; this.next = 0; this.stp = 0; this.fever = false; this.intensity = 0; this.pulse = 0; this.last = 0; this.period = 1.4;
    this.t0 = performance.now() / 1000; this.muted = false; this.onPulse = null; this.q = []; this.useCtx = false; this.chord = SONGS[0].ch[0]; this.duck = 1; this.nextPulseAt = 0;
  }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    let c; try { c = this.ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.16;
    this.master = c.createGain(); this.master.connect(lim); lim.connect(c.destination);
    this.mus = c.createGain(); this.fx = c.createGain(); this.mus.connect(this.master); this.fx.connect(this.master);
    const len = c.sampleRate * 2.4, ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; this.revG = c.createGain(); this.revG.gain.value = 0.4; this.rev.connect(this.revG); this.revG.connect(this.master);
    this.musRev = c.createGain(); this.musRev.gain.value = 0.35; this.mus.connect(this.musRev); this.musRev.connect(this.rev); this.fxRev = c.createGain(); this.fxRev.gain.value = 0.16; this.fx.connect(this.fxRev); this.fxRev.connect(this.rev);
    const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    // drill loop
    this.dr = {}; const dg = this.dr.g = c.createGain(); dg.gain.value = 0; const bp = this.dr.bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.1; const ns = c.createBufferSource(); ns.buffer = n; ns.loop = true; ns.connect(bp); bp.connect(dg); ns.start();
    const o = this.dr.o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 90; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; const og = c.createGain(); og.gain.value = 0.34; o.connect(lp); lp.connect(og); og.connect(dg); o.start(); dg.connect(this.fx);
    // jet loop
    this.jt = {}; const jg = this.jt.g = c.createGain(); jg.gain.value = 0; const jl = this.jt.f = c.createBiquadFilter(); jl.type = 'lowpass'; jl.frequency.value = 600; const jn = c.createBufferSource(); jn.buffer = n; jn.loop = true; jn.playbackRate.value = 0.7; jn.connect(jl); jl.connect(jg); jg.connect(this.fx); jn.start();
    // wind above ground
    this.wd = c.createGain(); this.wd.gain.value = 0; const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 0.6; const wn = c.createBufferSource(); wn.buffer = n; wn.loop = true; wn.playbackRate.value = 0.4; wn.connect(wf); wf.connect(this.wd); this.wd.connect(this.fx); wn.start();
    this.volume(); this.next = 0;
  }
  volume() { if (!this.ctx) return; const t = this.ctx.currentTime, v = this.vol; this.master.gain.setTargetAtTime(this.muted ? 0 : v.master * 0.9, t, 0.03); this.mus.gain.setTargetAtTime(v.music * 1.15 * this.duck, t, 0.15); this.fx.gain.setTargetAtTime(v.sfx, t, 0.03); }
  setMuted(m) { this.muted = m; this.volume(); }
  setDuck(d) { if (this.duck !== d) { this.duck = d; this.volume(); } }
  now() {
    const run = !!this.ctx && this.ctx.state === 'running' && this.ctx.currentTime > 0;
    if (run !== this.useCtx) { this.useCtx = run; this.next = 0; this.q.length = 0; }
    return run ? this.ctx.currentTime : performance.now() / 1000 - this.t0;
  }
  setSong(i) { this.want = clamp(i, 0, SONGS.length - 1); }
  // call once per frame; returns the heartbeat state
  tick(silent) {
    const t = this.now(); if (!this.next || t > this.next + 0.5) { this.next = t + 0.06; this.q.length = 0; this.nextPulseAt = this.next; }
    while (this.next < t + 0.14) {
      const s = this.stp % 16; if (s === 0 && this.want !== undefined && this.want !== this.song) { this.song = this.want; this.stp = 0; }
      const S = SONGS[this.song], sp = 60 / S.bpm / 4, beatLen = this.fever ? 4 : 8;
      if (s % beatLen === 0) { this.q.push(this.next); this.period = sp * beatLen; this.nextPulseAt = this.next + this.period; }
      if (this.useCtx && !silent) this.play(S, this.stp, this.next, sp);
      this.next += sp; this.stp++;
    }
    let hit = false; while (this.q.length && this.q[0] <= t) { this.last = this.q.shift(); hit = true; }
    const since = t - this.last, upcoming = (this.q.length ? this.q[0] : this.nextPulseAt) - t;
    this.beat = Math.exp(-since * 4.5) + 0.35 * Math.exp(-Math.pow((since - 0.2) * 14, 2));
    return { hit, since, upcoming, phase: clamp(since / this.period, 0, 1), err: Math.min(since, Math.max(0, upcoming)) };
  }
  env(g, t, a, peak, d, sus = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sus), t + a + d); }
  osc(type, f, t, dur, vol, out, { a = 0.004, to = 0, cut = 0, det = 0 } = {}) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); o.detune.value = det; this.env(g, t, a, vol, dur); if (cut) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(cut, t); l.frequency.exponentialRampToValueAtTime(Math.max(80, cut * 0.3), t + dur); o.connect(l); l.connect(g); } else o.connect(g); g.connect(out); o.start(t); o.stop(t + a + dur + 0.05); }
  nz(t, dur, vol, out, { type = 'bandpass', f = 1000, to = 0, q = 1, a = 0.002 } = {}) { const c = this.ctx, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur); b.Q.value = q; this.env(g, t, a, vol, dur); n.connect(b); b.connect(g); g.connect(out); n.start(t, Math.random() * 0.5); n.stop(t + a + dur + 0.05); }
  play(S, step, t, sp) {
    const s = step % 16, bar = (step / 16) | 0, ch = S.ch[bar % S.ch.length], m = this.mus, I = this.intensity; this.chord = ch; this.root = S.root;
    // heartbeat: lub-dub
    const lub = this.fever ? s % 4 === 0 : s % 8 === 0, dub = this.fever ? s % 4 === 1 : s % 8 === 2;
    if (lub) { this.osc('sine', 105, t, 0.3, 0.95, m, { to: 38 }); this.nz(t, 0.04, 0.12, m, { type: 'lowpass', f: 900 }); }
    if (dub) this.osc('sine', 82, t, 0.22, 0.5, m, { to: 36 });
    if (s === 0) { // pad
      for (const k of [0, 1, 2, 3]) for (const d of [-7, 7]) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = mtof(S.root - 12 + ch[k]); o.detune.value = d; l.type = 'lowpass'; l.frequency.setValueAtTime(300, t); l.frequency.linearRampToValueAtTime(700 + I * 900, t + sp * 8); l.frequency.linearRampToValueAtTime(350, t + sp * 17); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + sp * 4); g.gain.linearRampToValueAtTime(0.0001, t + sp * 18); o.connect(l); l.connect(g); g.connect(m); o.start(t); o.stop(t + sp * 18.5); }
    }
    if (s % 8 === 0 || (I > 0.3 && (s === 6 || s === 11)) || (I > 0.7 && s % 4 === 2)) this.osc('triangle', mtof(S.root - 24 + ch[0]), t, sp * 3, 0.36, m, { cut: 500 });
    const a = S.arp[(step >> 1) % 8];
    if (s % 2 === 0 && (I > 0.25 || (step * 7) % 5 < 3)) { const n = mtof(S.root + 12 + ch[a]), v = S.tone === 'sawtooth' ? 0.05 : S.tone === 'square' ? 0.045 : 0.12; this.osc(S.tone, n, t, 0.34, v * (0.8 + I * 0.5), m, { cut: 2600 }); this.osc(S.tone, n, t + sp * 3, 0.26, v * 0.35, m, { cut: 1500 }); }
    // melody phrase
    const mel = [4, -1, -1, 3, -1, -1, 4, -1, 2, -1, -1, 1, -1, 2, -1, -1]; if ((bar % 4) > 1 || I > 0.5) { const k = mel[(s + (bar % 3) * 3) % 16]; if (k >= 0) { this.osc('sine', mtof(S.root + 24 + ch[k]), t, 0.55, 0.075, m); this.osc('triangle', mtof(S.root + 24 + ch[k]), t, 0.3, 0.03, m); } }
    if (I > 0.15 && s % 4 === 2) this.nz(t, 0.05, 0.05 + I * 0.05, m, { type: 'highpass', f: 7500 });
    if (I > 0.45 && s % 2 === 1) this.nz(t, 0.03, 0.04, m, { type: 'highpass', f: 9500 });
    if ((I > 0.55 || this.fever) && s % 8 === 4) { this.nz(t, 0.14, 0.24, m, { f: 1700, q: 0.8 }); this.osc('triangle', 210, t, 0.1, 0.14, m, { to: 120 }); }
    if (this.fever) { this.osc('square', mtof(S.root + 24 + ch[step % 5]), t, 0.1, 0.035, m, { cut: 4200 }); if (s % 4 === 2) this.osc('sawtooth', mtof(S.root - 12 + ch[0]), t, 0.16, 0.14, m, { cut: 1400 }); }
  }
  // ---- effects ----
  get ok() { return this.ctx && this.ctx.state === 'running'; }
  note(i) { const c = this.chord, r = this.root || 60; return mtof(r + 12 + c[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)); }
  drill(on, load, hard) { if (!this.ok) return; const t = this.ctx.currentTime; this.dr.g.gain.setTargetAtTime(on ? (load ? 0.2 : 0.09) : 0, t, 0.03); this.dr.o.frequency.setTargetAtTime(on ? (load ? 78 - hard * 5 : 128) : 50, t, 0.05); this.dr.bp.frequency.setTargetAtTime(load ? 750 + hard * 260 : 1900, t, 0.05); }
  jet(on) { if (!this.ok) return; const t = this.ctx.currentTime; this.jt.g.gain.setTargetAtTime(on ? 0.3 : 0, t, 0.05); this.jt.f.frequency.setTargetAtTime(on ? 950 : 300, t, 0.1); }
  wind(v) { if (!this.ok) return; this.wd.gain.setTargetAtTime(v, this.ctx.currentTime, 0.4); }
  play1(fn) { if (this.ok) fn(this.ctx.currentTime, this.fx); }
  bite(h) { this.play1((t, o) => { this.nz(t, 0.09, 0.2, o, { type: 'lowpass', f: 1100 + Math.random() * 700 + h * 300, to: 240 }); }); }
  clink(k) { this.play1((t, o) => { const f = 1500 + k * 260 + Math.random() * 200; this.osc('triangle', f, t, 0.08, 0.1, o); this.osc('sine', f * 2.7, t, 0.05, 0.05, o); }); }
  breakOre(k) { this.play1((t, o) => { this.nz(t, 0.16, 0.25, o, { type: 'highpass', f: 2200 }); [0, 1, 2].forEach(i => this.osc('sine', this.note(k + i * 2 + 2), t + i * 0.045, 0.32, 0.14, o)); }); }
  pick(k) { this.play1((t, o) => { const f = this.note(k); this.osc('sine', f, t, 0.16, 0.13, o); this.osc('triangle', f * 2, t, 0.07, 0.05, o); }); }
  sell(k) { this.play1((t, o) => { const f = this.note(Math.min(24, k)); this.osc('triangle', f, t, 0.13, 0.14, o); this.osc('sine', f * 3, t, 0.05, 0.05, o); }); }
  cash() { this.play1((t, o) => { [0, 2, 4, 7, 9].forEach((n, i) => this.osc('triangle', this.note(n + 5), t + i * 0.06, 0.4, 0.14, o)); this.nz(t + 0.1, 0.3, 0.1, o, { type: 'highpass', f: 6000 }); }); }
  blast(power, good) { this.play1((t, o) => { this.osc('sine', 150, t, 0.4 + power * 0.1, 0.75, o, { to: 32 }); this.nz(t, 0.35, 0.5, o, { type: 'lowpass', f: 2600, to: 150 }); if (good) [0, 2, 4].forEach((n, i) => { this.osc('sawtooth', this.note(n + 5 + Math.min(10, power * 2)), t + i * 0.015, 0.4, 0.06, o, { cut: 4500 }); this.osc('sine', this.note(n + 10), t + i * 0.03, 0.5, 0.09, o); }); }); }
  fizz() { this.play1((t, o) => { this.nz(t, 0.16, 0.16, o, { f: 1400, to: 300 }); this.osc('square', 130, t, 0.12, 0.06, o, { to: 70, cut: 900 }); }); }
  boom(s = 1) { this.play1((t, o) => { this.osc('sine', 110, t, 0.8 * s, 0.9, o, { to: 24 }); this.nz(t, 0.9 * s, 0.75, o, { type: 'lowpass', f: 3200, to: 70 }); this.nz(t, 0.12, 0.35, o, { type: 'highpass', f: 1800 }); }); }
  hurt() { this.play1((t, o) => { this.osc('sawtooth', 220, t, 0.25, 0.22, o, { to: 70, cut: 1400 }); this.nz(t, 0.12, 0.25, o, { f: 600 }); }); }
  land(v) { this.play1((t, o) => this.nz(t, 0.1, clamp(v * 0.025, 0.04, 0.4), o, { type: 'lowpass', f: 420 })); }
  step() { this.play1((t, o) => this.nz(t, 0.05, 0.05, o, { type: 'lowpass', f: 700 + Math.random() * 400 })); }
  jump() { this.play1((t, o) => this.osc('sine', 240, t, 0.14, 0.1, o, { to: 420 })); }
  ui(k = 0) { this.play1((t, o) => { this.osc('sine', [660, 880, 330][k], t, 0.07, 0.1, o); if (k === 1) this.osc('sine', 1320, t + 0.05, 0.1, 0.08, o); }); }
  buy() { this.play1((t, o) => { [0, 2, 4, 5].forEach((n, i) => this.osc('triangle', this.note(n + 5), t + i * 0.055, 0.3, 0.14, o)); this.nz(t, 0.08, 0.14, o, { f: 3000 }); }); }
  warp() { this.play1((t, o) => { this.osc('sine', 180, t, 0.9, 0.22, o, { to: 1500 }); this.osc('triangle', 90, t, 0.9, 0.16, o, { to: 760 }); this.nz(t, 0.9, 0.2, o, { f: 400, to: 5200, a: 0.3 }); }); }
  chest() { this.play1((t, o) => { [0, 1, 2, 3, 4, 5, 7, 9].forEach((n, i) => { this.osc('triangle', this.note(n + 4), t + i * 0.075, 0.5, 0.12, o); this.osc('sine', this.note(n + 9), t + i * 0.075, 0.6, 0.06, o); }); }); }
  feverOn() { this.play1((t, o) => { this.nz(t, 0.7, 0.3, o, { f: 500, to: 8000, a: 0.4 }); [0, 2, 4, 5, 7, 9, 10].forEach((n, i) => this.osc('sawtooth', this.note(n + 5), t + i * 0.05, 0.5, 0.07, o, { cut: 5000 })); this.osc('sine', 60, t + 0.38, 0.8, 0.8, o, { to: 30 }); }); }
  squeak() { this.play1((t, o) => { this.osc('square', 900, t, 0.1, 0.05, o, { to: 1500, cut: 4000 }); this.osc('square', 1300, t + 0.1, 0.1, 0.05, o, { to: 800, cut: 4000 }); }); }
  zap() { this.play1((t, o) => { this.osc('sawtooth', 1800, t, 0.16, 0.1, o, { to: 200, cut: 5000 }); this.nz(t, 0.12, 0.16, o, { type: 'highpass', f: 3500 }); }); }
  whale() { this.play1((t, o) => { for (const [f, d, s] of [[180, 0, 2.6], [240, 1.4, 2.4], [150, 3, 3]]) { this.osc('sine', f, t + d, s, 0.3, o, { a: 0.5, to: f * 1.7 }); this.osc('triangle', f * 2, t + d, s, 0.08, o, { a: 0.6, to: f * 3.1 }); } }); }
  burst(s) { this.play1((t, o) => this.nz(t, 0.2, 0.2 * s, o, { f: 900, to: 300 })); }
}
