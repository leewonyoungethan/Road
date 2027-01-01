// Everything you hear is synthesised: plucked strings (Karplus-Strong), janggu, daegeum, jing.
import { RNG, clamp } from './util.js';
const mtof = m => 440 * 2 ** ((m - 69) / 12);
const SCENES = {
  menu: { root: 50, scale: [0, 2, 5, 7, 9], bpm: 66, drum: 0, seed: 7, flute: 1 },
  ch0: { root: 50, scale: [0, 2, 5, 7, 9], bpm: 104, drum: 1, seed: 21, flute: 0.6 },
  ch1: { root: 45, scale: [0, 3, 5, 7, 10], bpm: 108, drum: 1, seed: 34, flute: 0.8 },
  ch2: { root: 48, scale: [0, 2, 5, 7, 10], bpm: 112, drum: 1, seed: 55, flute: 0.6 },
  ch3: { root: 47, scale: [0, 3, 5, 7, 10], bpm: 116, drum: 1, seed: 89, flute: 0.9 },
  boss: { root: 45, scale: [0, 1, 5, 7, 8], bpm: 138, drum: 2, seed: 13, flute: 0.3 },
  final: { root: 43, scale: [0, 1, 5, 7, 10], bpm: 146, drum: 2, seed: 144, flute: 0.8 },
};
const RHY = [[0, 3, 6, 8, 9], [0, 4, 6, 9, 11], [0, 2, 3, 6, 9], [0, 6, 8, 9, 10], [0, 3, 5, 6, 9, 11], [0, 6, 9]];

export class Audio {
  constructor(ctx) {
    this.ctx = ctx; const c = ctx; this.log = null; this.vol = { master: 0.8, music: 0.7, sfx: 0.9 };
    this.master = c.createGain(); const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
    this.duck = c.createBiquadFilter(); this.duck.type = 'lowpass'; this.duck.frequency.value = 18000;
    this.music = c.createGain(); this.sfx = c.createGain(); this.music.connect(this.duck); this.duck.connect(this.master); this.sfx.connect(this.master); this.master.connect(comp); const lim = c.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 2; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08; const out = c.createGain(); out.gain.value = 0.8; comp.connect(lim); lim.connect(out); out.connect(c.destination);
    this.rev = c.createConvolver(); this.rev.buffer = this.impulse(2.6); this.rs = c.createGain(); this.rs.gain.value = 0.5; this.rev.connect(this.rs); this.rs.connect(this.master);
    this.noise = this.buf(2, (i, sr, r) => r.next() * 2 - 1);
    this.pl = [this.pluckBuf(146.83, 2.6, 0.9965, 0.5), this.pluckBuf(293.66, 2.0, 0.9955, 0.42), this.pluckBuf(587.33, 1.4, 0.993, 0.35)]; this.plHz = [146.83, 293.66, 587.33];
    this.gong = this.buf(4, (i, sr) => { const t = i / sr; let s = 0; for (const [f, a, d] of [[1, 1, 0.8], [1.48, 0.6, 1.1], [1.93, 0.5, 1.4], [2.6, 0.35, 2], [3.41, 0.25, 2.6], [4.17, 0.18, 3.4]]) s += a * Math.sin(6.283 * 82 * f * t + 1.4 * Math.sin(6.283 * 3.1 * t) * Math.exp(-t)) * Math.exp(-t * d); return s * 0.3 * Math.min(1, t * 90); });
    this.scene = null; this.inten = 0; this.target = 0; this.step = 0; this.next = 0; this.last = {}; this.apply();
  }
  apply() { const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.vol.master, t, 0.05); this.music.gain.setTargetAtTime(this.vol.music * 0.75, t, 0.05); this.sfx.gain.setTargetAtTime(this.vol.sfx, t, 0.05); }
  buf(sec, fn) { const sr = this.ctx.sampleRate, b = this.ctx.createBuffer(1, sec * sr, sr), d = b.getChannelData(0), r = new RNG(99); for (let i = 0; i < d.length; i++) d[i] = fn(i, sr, r); return b; }
  impulse(sec) { const sr = this.ctx.sampleRate, b = this.ctx.createBuffer(2, sec * sr, sr), r = new RNG(5); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length, k = 0.5 * (1 - t) ** 1.2 + 0.06; lp += ((r.next() * 2 - 1) - lp) * k; d[i] = lp * (1 - t) ** 3.2 * 0.5; } } return b; }
  pluckBuf(hz, sec, fb, bright) {
    const sr = this.ctx.sampleRate, b = this.ctx.createBuffer(1, sec * sr, sr), d = b.getChannelData(0), P = sr / hz, N = Math.floor(P), fr = P - N, L = new Float32Array(N + 2), r = new RNG(hz | 0); let lp = 0;
    for (let i = 0; i < N + 2; i++) { lp += ((r.next() * 2 - 1) - lp) * bright; L[i] = lp; } const pick = Math.floor(N * 0.18), C = L.slice(); for (let i = 0; i < N + 2; i++) L[i] = C[i] - 0.8 * C[(i + pick) % (N + 2)];
    let w = 0, prev = 0, mx = 0; const len = N + 2;
    for (let i = 0; i < d.length; i++) { const a = L[(w + len - N) % len], c = L[(w + len - N - 1) % len]; const v = a + (c - a) * fr, o = (v * 0.5 + prev * 0.5) * fb; prev = v; L[w] = o; w = (w + 1) % len; d[i] = v; mx = Math.max(mx, Math.abs(v)); }
    const f = sr * 0.05; for (let i = 0; i < d.length; i++) d[i] *= (0.8 / mx) * Math.min(1, (d.length - i) / f); return b;
  }
  // --- voices ---
  g(v, out, rev = 0) { const g = this.ctx.createGain(); g.gain.value = v; g.connect(out); if (rev) { const s = this.ctx.createGain(); s.gain.value = rev; g.connect(s); s.connect(this.rev); } return g; }
  src(b, t, rate, out, off = 0, dur) { const s = this.ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; s.connect(out); dur ? s.start(t, off, dur) : s.start(t, off); return s; }
  pluck(m, t, v, out = this.music, rev = 0.3, bend = 0) { const hz = mtof(m), i = hz < 210 ? 0 : hz < 430 ? 1 : 2, rt = hz / this.plHz[i], s = this.src(this.pl[i], t, rt, this.g(v, out, rev)); if (bend) { s.playbackRate.setValueAtTime(rt * 2 ** (bend / 12), t); s.playbackRate.exponentialRampToValueAtTime(rt, t + 0.09); } return s; }
  nz(t, dur, v, type, f0, f1, q = 1, out = this.sfx, rev = 0, att = 0.003) { const c = this.ctx, f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); const g = this.g(0, out, rev); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); f.connect(g); this.src(this.noise, t, 1, f, Math.random() * 0.9, dur + 0.05); }
  osc(t, dur, v, type, f0, f1, out = this.sfx, rev = 0, att = 0.002) { const c = this.ctx, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); const g = this.g(0, out, rev); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g); o.start(t); o.stop(t + dur + 0.02); }
  kung(t, v, out = this.music) { this.osc(t, 0.34, v, 'sine', 138, 66, out, 0.12); this.nz(t, 0.05, v * 0.3, 'lowpass', 900, 300, 1, out); }
  deok(t, v, out = this.music) { this.nz(t, 0.07, v * 0.8, 'bandpass', 2300, 1500, 2.2, out, 0.1); this.osc(t, 0.06, v * 0.45, 'triangle', 640, 430, out); }
  buk(t, v, out = this.music) { this.osc(t, 0.5, v, 'sine', 105, 48, out, 0.2); this.nz(t, 0.08, v * 0.35, 'lowpass', 500, 120, 1, out); }
  flute(m, t, dur, v) { const c = this.ctx, hz = mtof(m), o = c.createOscillator(), o2 = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), g = this.g(0, this.music, 0.7), f = c.createBiquadFilter(); o.type = 'triangle'; o2.type = 'sine'; o.frequency.setValueAtTime(hz * 0.965, t); o.frequency.exponentialRampToValueAtTime(hz, t + 0.13); o2.frequency.value = hz * 2; l.frequency.value = 5.1; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(hz * 0.013, t + dur * 0.7); l.connect(lg); lg.connect(o.frequency); f.type = 'lowpass'; f.frequency.value = hz * 3.2; const g2 = c.createGain(); g2.gain.value = 0.18; o.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.16); g.gain.setValueAtTime(v, t + dur * 0.65); g.gain.linearRampToValueAtTime(0, t + dur); for (const x of [o, o2, l]) { x.start(t); x.stop(t + dur + 0.05); } this.nz(t, dur * 0.9, v * 0.22, 'bandpass', hz * 2, hz * 2, 3, this.music, 0.3, 0.1); }
  // --- music ---
  play(name, inten = 1) { if (this.log) this.log.push([this.ctx.currentTime, 'M', name, inten]); this.target = inten; if (this.name === name) return; this.name = name; this.scene = SCENES[name]; this.r = new RNG(this.scene.seed); this.motifs = [0, 1, 2].map(() => this.motif()); this.step = 0; this.bar = 0; this.next = this.ctx.currentTime + 0.25; }
  motif() { const r = this.r, rh = r.pick(RHY); let d = r.int(2, 6); return rh.map(s => { d = clamp(d + r.pick([-2, -1, -1, 1, 1, 2, 0]), 0, 10); return [s, d, r.chance(0.3) ? r.pick([-1, 1, -2]) : 0]; }); }
  deg(d) { const s = this.scene.scale; return this.scene.root + 12 * Math.floor(d / 5) + s[((d % 5) + 5) % 5]; }
  tick(ahead = 0.18) {
    if (!this.scene) return; const c = this.ctx; if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + ahead) { this.beat(this.next); const sw = this.step % 3 === 2 ? 0.94 : 1.03; this.next += (60 / this.scene.bpm / 3) * sw; if (++this.step === 12) { this.step = 0; this.bar++; this.inten += (this.target - this.inten) * 0.7; } }
  }
  beat(t) {
    const S = this.scene, s = this.step, b = this.bar, I = this.inten, r = this.r, ph = b % 16, calm = S.drum === 0 || I < 0.35;
    const sec = ph < 4 ? 0 : ph < 8 ? 1 : ph < 12 ? 0 : 2, m = this.motifs[(sec + (b % 4 === 3 ? 1 : 0)) % 3];
    for (const [st, d, bend] of m) if (st === s && !(calm && r.chance(0.25))) { const dd = d + (b % 4 === 1 ? 1 : 0); this.pluck(this.deg(dd) + 12, t, 0.34 + 0.08 * I, this.music, 0.35, bend); if (!calm && s % 6 === 0) this.pluck(this.deg(dd), t + 0.012, 0.2); if (r.chance(0.12)) this.pluck(this.deg(dd + 1) + 12, t + 0.07, 0.14); }
    if (s === 0 || (s === 6 && !calm)) { const root = [0, 0, 3, 0, 2, 0, 3, 1][b % 8]; this.pluck(this.deg(root) - 12, t, 0.5, this.music, 0.2); }
    if (S.flute && s === 0 && (sec === 2 || (sec === 1 && b % 2 === 0)) && r.chance(S.flute)) { const bl = (60 / S.bpm) * 4; this.flute(this.deg(r.int(5, 9)) + 12, t, bl * r.pick([0.9, 1.4, 1.8]), 0.1); }
    if (S.drum && !calm) { const v = 0.3 + 0.28 * I;
      if (S.drum === 1) { const P = b % 4 === 3 ? 'B..b.dB.dkdd' : 'B..k..B.dkd.'; const q = P[s]; if (q === 'B') { this.kung(t, v); this.deok(t, v * 0.7); } if (q === 'k' || q === 'b') this.kung(t, v * 0.75); if (q === 'd') this.deok(t, v * 0.62); if (I > 0.8 && s === 0 && b % 2 === 0) this.buk(t, v * 0.8); }
      else { const P = ['B.dk.dB.dkdd', 'B.dB.dk.dkdd'][b % 2], q = P[s]; if (q === 'B') { this.buk(t, v * 1.15); this.deok(t, v * 0.8); } if (q === 'k') this.kung(t, v); if (q === 'd') this.deok(t, v * 0.7); if (s % 3 === 1 && I > 0.9) this.nz(t, 0.04, v * 0.16, 'highpass', 6000, 7000, 1, this.music); if (s === 0 && b % 8 === 0) this.src(this.gong, t, 1, this.g(0.34, this.music, 0.4)); } }
    else if (S.drum === 0 && s === 0 && b % 4 === 0) this.src(this.gong, t, 1.5, this.g(0.06, this.music, 0.5));
  }
  muffle(on) { if (this._mf === on) return; this._mf = on; const t = this.ctx.currentTime; this.duck.frequency.cancelScheduledValues(t); this.duck.frequency.setTargetAtTime(on ? 620 : 18000, t, on ? 0.05 : 0.09); }
  // --- effects ---
  fx(name, a = 0) {
    const t = this.ctx.currentTime, gap = { kill: 0.02, hit: 0.018, coin: 0.035, burn: 0.12, zap: 0.06, ice: 0.07, shot: 0.05, boom: 0.06 }[name] || 0.01; if (t - (this.last[name] ?? -9) < gap && this.last[name] !== undefined) return; this.last[name] = t;
    if (this.log) this.log.push([t, name, a]); this.sfxAt(name, a, t);
  }
  sfxAt(name, a, t) {
    const X = this.sfx, sc = (this.scene || SCENES.ch0);
    switch (name) {
      case 'hit': { const d = Math.min(a, 15); this.pluck(sc.root + 24 + 12 * Math.floor(d / 5) - 12 + sc.scale[d % 5], t, 0.55, X, 0.45); this.nz(t, 0.1, 0.34, 'bandpass', 3800, 900, 0.9); break; }
      case 'slash': this.nz(t, 0.2 + a * 0.12, 0.42, 'bandpass', 700, 5200, 1.1, X, 0.15, 0.03); this.nz(t, 0.16, 0.2, 'highpass', 4000, 8000, 0.7); break;
      case 'kill': this.nz(t, 0.16, 0.5, 'lowpass', 1500, 180, 2.5); this.osc(t, 0.13, 0.34, 'sine', 230, 70); break;
      case 'seal': this.osc(t, 0.42, 0.95, 'sine', 150, 42, X, 0.3); this.nz(t, 0.09, 0.6, 'lowpass', 2600, 300); this.deok(t + 0.02, 0.5, X); this.pluck(sc.root + 12, t, 0.5, X, 0.6); this.pluck(sc.root + 19, t + 0.03, 0.4, X, 0.6); break;
      case 'shape': this.pluck(sc.root + 31, t, 0.26, X, 0.5); this.pluck(sc.root + 36, t + 0.04, 0.26, X, 0.5); break;
      case 'tech': [0, 2, 4].forEach((d, i) => this.pluck(sc.root + 24 + sc.scale[d], t + i * 0.035, 0.36, X, 0.5)); this.nz(t, 0.25, 0.16, 'bandpass', 900, 4200, 1, X, 0.3, 0.06); break;
      case 'moment': this.osc(t, 0.7, 0.16, 'sine', 1174, 1180, X, 0.7); this.osc(t + 0.02, 0.6, 0.12, 'sine', 1760, 1755, X, 0.7); this.nz(t, 0.35, 0.16, 'bandpass', 5000, 600, 0.8, X, 0.3); this.src(this.gong, t, 2.4, this.g(0.2, X, 0.5)); break;
      case 'counter': this.osc(t, 0.22, 0.34, 'square', 1680, 1100, X, 0.35); this.nz(t, 0.14, 0.6, 'bandpass', 5200, 1200, 1.1, X, 0.2); this.buk(t, 0.9, X); break;
      case 'bell': this.src(this.gong, t, 1.25, this.g(0.85, X, 0.7)); this.osc(t, 2.2, 0.3, 'sine', 196, 194, X, 0.6); this.osc(t, 1.4, 0.14, 'sine', 523, 521, X, 0.6); break;
      case 'whirl': this.nz(t, 0.8, 0.4, 'bandpass', 300, 2600, 1.4, X, 0.3, 0.3); break;
      case 'tier': [0, 1, 2, 3, 4].slice(0, 2 + a).forEach((d, i) => { this.deok(t + i * 0.07, 0.55, X); this.pluck(sc.root + 24 + 12 * Math.floor((d + a) / 5) + sc.scale[(d + a) % 5], t + i * 0.07, 0.34, X, 0.5); }); this.buk(t, 0.7, X); break;
      case 'pop': this.osc(t, 0.09, 0.22, 'sine', 320, 760); break;
      case 'fling': this.nz(t, 0.16, 0.3, 'bandpass', 400, 2200, 1, X, 0.1); this.osc(t, 0.12, 0.4, 'sine', 300, 90); break;
      case 'bowl': this.osc(t, 0.1, 0.5, 'triangle', 700 + 60 * Math.min(a, 12), 240, X, 0.15); this.nz(t, 0.08, 0.4, 'bandpass', 2600, 900, 1); break;
      case 'fever': for (let i = 0; i < 8; i++) { this.deok(t + i * 0.06, 0.6, X); this.pluck(sc.root + 24 + 12 * Math.floor(i / 5) + sc.scale[i % 5], t + i * 0.05, 0.42, X, 0.5); } this.src(this.gong, t, 1.1, this.g(0.6, X, 0.5)); this.buk(t + 0.5, 1, X); break;
      case 'loop': this.pluck(sc.root + 36, t, 0.3, X, 0.6); break;
      case 'draw': this.nz(t, 0.16, 0.13, 'bandpass', 1200, 2400, 0.8, X, 0.1, 0.04); break;
      case 'deny': this.osc(t, 0.1, 0.16, 'triangle', 190, 130); break;
      case 'clank': this.osc(t, 0.25, 0.28, 'square', 1240, 980, X, 0.3); this.osc(t, 0.3, 0.2, 'sine', 2810, 2700, X, 0.3); this.nz(t, 0.06, 0.4, 'highpass', 3000, 5000); break;
      case 'dodge': this.nz(t, 0.18, 0.22, 'bandpass', 500, 1900, 0.9, X, 0, 0.03); break;
      case 'hurt': this.osc(t, 0.5, 0.7, 'sawtooth', 130, 45, X, 0.3); this.src(this.gong, t, 0.9, this.g(0.5, X, 0.3)); this.nz(t, 0.25, 0.5, 'lowpass', 1800, 150); break;
      case 'coin': { const k = (this.ck = ((this.ck || 0) + 1) % 4); this.osc(t, 0.16, 0.12, 'sine', 1560 * [1, 1.12, 1.26, 1.5][k], 1560 * [1, 1.12, 1.26, 1.5][k], X, 0.2); this.osc(t, 0.08, 0.07, 'triangle', 3100, 3100); break; }
      case 'ui': this.osc(t, 0.05, 0.16, 'triangle', 820, 560); this.nz(t, 0.03, 0.12, 'bandpass', 1900, 1500, 3); break;
      case 'hover': this.osc(t, 0.035, 0.05, 'triangle', 1050, 900); break;
      case 'pick': [0, 1, 2, 4, 5, 7].forEach((d, i) => this.pluck(sc.root + 24 + 12 * Math.floor(d / 5) + sc.scale[d % 5] - 12, t + i * 0.05, 0.34, X, 0.5)); break;
      case 'clear': [0, 2, 4, 5, 7, 9, 10].forEach((d, i) => this.pluck(sc.root + 12 + 12 * Math.floor(d / 5) + sc.scale[d % 5], t + i * 0.075, 0.42, X, 0.6)); this.src(this.gong, t + 0.1, 1.5, this.g(0.3, X, 0.5)); break;
      case 'ultready': this.src(this.gong, t, 2, this.g(0.28, X, 0.5)); this.pluck(sc.root + 31, t, 0.3, X, 0.5); break;
      case 'ult': this.src(this.gong, t, 0.75, this.g(0.9, X, 0.6)); this.nz(t, 1.1, 0.3, 'bandpass', 200, 3000, 0.7, X, 0.4, 0.8); break;
      case 'ultend': for (let i = 0; i < 4; i++) this.buk(t + i * 0.06, 0.8 - i * 0.12, X); this.src(this.gong, t, 0.6, this.g(1, X, 0.6)); this.nz(t, 0.6, 0.6, 'lowpass', 3000, 90); break;
      case 'zap': this.nz(t, 0.24, 0.42, 'highpass', 1600, 5200, 1.2, X, 0.25); this.osc(t, 0.2, 0.2, 'sawtooth', 900, 60, X, 0.1); break;
      case 'boom': this.osc(t, 0.4, 0.55, 'sine', 120, 38, X, 0.15); this.nz(t, 0.34, 0.45, 'lowpass', 1400, 90); break;
      case 'burn': this.nz(t, 0.3, 0.12, 'bandpass', 900, 2200, 0.6, X, 0, 0.05); break;
      case 'ice': this.osc(t, 0.3, 0.1, 'sine', 2637, 2600, X, 0.5); this.osc(t + 0.03, 0.3, 0.08, 'sine', 3520, 3500, X, 0.5); this.nz(t, 0.12, 0.12, 'highpass', 6000, 9000); break;
      case 'shot': this.osc(t, 0.12, 0.13, 'sine', 520, 260); this.nz(t, 0.07, 0.1, 'bandpass', 1500, 700, 1); break;
      case 'warn': this.osc(t, 0.2, 0.09, 'triangle', 440, 466, X, 0.1); break;
      case 'block': this.pluck(sc.root + 24, t, 0.4, X, 0.5); this.osc(t, 0.3, 0.2, 'sine', 880, 1320, X, 0.4); break;
      case 'heal': [4, 7, 9].forEach((d, i) => this.osc(t + i * 0.07, 0.3, 0.12, 'sine', mtof(sc.root + 24 + d), mtof(sc.root + 24 + d), X, 0.5)); break;
      case 'roar': this.nz(t, 1.1, 0.7, 'bandpass', 260, 110, 1.4, X, 0.5, 0.12); this.osc(t, 1.0, 0.5, 'sawtooth', 110, 48, X, 0.4, 0.1); this.src(this.gong, t, 0.7, this.g(0.5, X, 0.4)); break;
      case 'slam': this.osc(t, 0.5, 0.85, 'sine', 95, 32, X, 0.25); this.nz(t, 0.3, 0.5, 'lowpass', 900, 80); break;
      case 'bossdie': for (let i = 0; i < 7; i++) this.buk(t + i * 0.13 * (1 - i * 0.04), 0.7, X); this.src(this.gong, t + 0.85, 0.55, this.g(1, X, 0.8)); break;
      case 'die': this.src(this.gong, t, 0.5, this.g(0.9, X, 0.8)); [9, 7, 5, 4, 2, 0].forEach((d, i) => this.pluck(sc.root + 12 + 12 * Math.floor(d / 5) + sc.scale[d % 5], t + 0.25 + i * 0.22, 0.34, X, 0.8)); break;
    }
  }
}
