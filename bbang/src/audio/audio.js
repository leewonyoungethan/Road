import { clamp } from '../core/util.js';
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const MINOR = [0, 2, 3, 5, 7, 8, 10], PHR = [0, 1, 4, 5, 7, 8, 10], DOR = [0, 2, 3, 5, 7, 9, 10], MAJ = [0, 2, 4, 5, 7, 9, 11];
// chords: scale degrees, one per bar. bass / arp / lead: 16 steps, '.' = rest, digits index into the chord (arp) or scale (lead).
export const TRACKS = {
  menu: { bpm: 76, root: 45, sc: MINOR, ch: [0, 0, 5, 5, 2, 2, 6, 6], bass: '0.......0.......', arp: '0.1.2.3.2.1.3.2.', lead: ['7...............', '....9...8.......', '5...............', '................'], k: '................', s: '................', h: '................', pad: 1.25, cut: 700 },
  pine: { bpm: 106, root: 45, sc: MINOR, ch: [0, 0, 5, 6, 0, 0, 3, 4], bass: '0.0.0.0.0.0.0.0.', arp: '0123210312302132', lead: ['4...7...9...8...', '7.......4.......', '5...4...2...1...', '2...............'], k: 'x.......x.......', s: '....x.......x...', h: '..x...x...x...x.', pad: 1, cut: 900 },
  desert: { bpm: 98, root: 40, sc: PHR, ch: [0, 0, 1, 0, 0, 5, 1, 0], bass: '0..0..0.0..0..0.', arp: '0.2.1.3.0.2.3.1.', lead: ['7...8.7.4.......', '4...5.4.1...0...', '7...8...9.8.7...', '4...............'], k: 'x..x..x.x..x....', s: '....x.......x..x', h: 'x.x.x.x.x.x.x.x.', pad: 0.9, cut: 800 },
  snow: { bpm: 112, root: 38, sc: DOR, ch: [0, 4, 6, 3, 0, 4, 2, 3], bass: '0...0.0.0...0.0.', arp: '0231023120313210', lead: ['9.......7.......', '8.......4.......', '7...5...4...2...', '4...............'], k: 'x.....x.x.......', s: '....x.......x...', h: '..x...x...x...xx', pad: 1.15, cut: 1300 },
  city: { bpm: 120, root: 42, sc: MINOR, ch: [0, 0, 3, 3, 5, 5, 6, 4], bass: '..0...0...0...0.', arp: '0.31.20.3.12.03.', lead: ['7.7...9...7.4...', '5.5...4...2.....', '7.7...9...11.9..'.replace('11', 'b.'), '8...7...4.......'], k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', pad: 0.9, cut: 1100 },
  boss: { bpm: 138, root: 40, sc: PHR, ch: [0, 0, 1, 1, 0, 0, 5, 1], bass: '0.00.00.0.00.00.', arp: '0101232301012321', lead: ['7...8...7...4...', '8...7...5...4...', '7...8...a...b...', 'a...8...7.......'], k: 'x...x...x...x.x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', pad: 0.8, cut: 1200 },
  final: { bpm: 148, root: 41, sc: MINOR, ch: [0, 0, 5, 5, 3, 3, 4, 4], bass: '0000000000000000', arp: '0321032103210321', lead: ['7...9...b...9...', '8...7...5...7...', '9...b...e...b...', 'b.a.9.8.7.......'], k: 'x...x...x...x...', s: '....x.......x..x', h: 'x.x.x.x.x.x.x.x.', pad: 1, cut: 1500 },
  dawn: { bpm: 84, root: 45, sc: MAJ, ch: [0, 4, 5, 3, 0, 4, 3, 3], bass: '0.......0...0...', arp: '0.1.2.3.2.3.1.2.', lead: ['4...7...9.......', '8...7...4.......', '9...8...7...4...', '7...............'], k: 'x.........x.....', s: '........x.......', h: '....x.......x...', pad: 1.4, cut: 1800 },
};
export class Audio {
  constructor(ctx) {
    const c = this.c = ctx; this.vol = { master: 0.8, music: 0.7, sfx: 0.8 };
    this.out = c.createGain(); const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 9; lim.attack.value = 0.003; lim.release.value = 0.16; this.out.connect(lim); lim.connect(c.destination);
    this.mus = c.createGain(); this.fx = c.createGain(); this.mFilt = c.createBiquadFilter(); this.mFilt.type = 'lowpass'; this.mFilt.frequency.value = 20000; this.mus.connect(this.mFilt); this.mFilt.connect(this.out); this.fx.connect(this.out);
    const n = c.sampleRate * 2, nb = this.noise = c.createBuffer(1, n, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const L = Math.floor(c.sampleRate * 2.6), ir = c.createBuffer(2, L, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < L; i++) { const u = i / L; lp += ((Math.random() * 2 - 1) - lp) * (0.75 - 0.6 * u); q[i] = lp * Math.pow(1 - u, 2.6); } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.5; this.rev.connect(rg); rg.connect(this.mus); this.revS = c.createConvolver(); this.revS.buffer = ir; const rs = c.createGain(); rs.gain.value = 0.28; this.revS.connect(rs); rs.connect(this.fx);
    this.del = c.createDelay(1.5); this.dfb = c.createGain(); this.dfb.gain.value = 0.36; this.dg = c.createGain(); this.dg.gain.value = 0.3; this.del.connect(this.dfb); this.dfb.connect(this.del); this.del.connect(this.dg); this.dg.connect(this.mus);
    this.duck = c.createGain(); this.duck.connect(this.mus); // everything the kick pumps against
    this.lay = {}; for (const k of ['pad', 'bass', 'arp', 'lead', 'drum']) { const g = this.lay[k] = c.createGain(); g.gain.value = 0; g.connect(k === 'drum' ? this.mus : this.duck); if (k === 'pad' || k === 'lead') g.connect(this.rev); if (k === 'arp' || k === 'lead') g.connect(this.del); }
    this.last = {}; this.track = null; this.step = 0; this.next = 0; this.int = 0; this.gemN = 0; this.gemT = 0; this.setVol();
  }
  setVol(v) { Object.assign(this.vol, v); this.out.gain.value = this.vol.master ** 1.6; this.mus.gain.value = this.vol.music ** 1.6 * 1.6; this.fx.gain.value = this.vol.sfx ** 1.6 * 1.25; }
  // ---------------------------------------------------------------- music
  play(id, at = this.c.currentTime) { if (this.track === id) return; this.track = id; this.tr = TRACKS[id]; this.step = 0; this.next = at + 0.12; this.del.delayTime.setValueAtTime(60 / this.tr.bpm * 0.75, at); }
  /** 0 calm .. 3 full. Layers fade in as the night gets louder. */
  intensity(n, at = this.c.currentTime) { if (Math.abs(n - this.int) < 0.02) return; this.int = n; this.mix(at); }
  mix(at) { const n = this.int, s = (k, v) => this.lay[k].gain.setTargetAtTime(v, at, 0.6); s('pad', 0.17); s('arp', 0.1 + 0.14 * clamp(n, 0, 1)); s('bass', 0.15 * clamp(n * 1.3, 0, 1)); s('drum', 0.5 * clamp(n * 1.2 - 0.15, 0, 1)); s('lead', 0.27 * clamp(n - 0.9, 0, 1)); }
  muffle(on) { this.mFilt.frequency.setTargetAtTime(on ? 520 : 20000, this.c.currentTime, 0.09); }
  pump(until) { if (!this.tr) return; if (this.next < this.c.currentTime - 0.5) this.next = this.c.currentTime + 0.05; while (this.next < until) { this.seq(this.next, this.step); this.next += 60 / this.tr.bpm / 4 * (this.step % 2 ? 0.96 : 1.04); this.step++; } }
  osc(type, f, t, dur, g, dst, o = {}) { const c = this.c, q = c.createOscillator(), e = c.createGain(); q.type = type; q.frequency.setValueAtTime(f, t); if (o.to) q.frequency.exponentialRampToValueAtTime(o.to, t + (o.tt || dur)); if (o.det) q.detune.value = o.det; const a = o.a ?? 0.004; e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + a); if (o.hold) e.gain.setValueAtTime(g, t + dur - (o.r || 0.05)); e.gain.exponentialRampToValueAtTime(0.0001, t + dur); q.connect(e); e.connect(dst); q.start(t); q.stop(t + dur + 0.03); return q; }
  nz(t, dur, g, dst, type, f, q = 0.8, o = {}) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), e = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + dur); b.Q.value = q; e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + (o.a ?? 0.002)); e.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b); b.connect(e); e.connect(dst); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.03); }
  filt(f, q, dst, type = 'lowpass') { const b = this.c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(dst); return b; }
  seq(t, st) {
    const T = this.tr, i = st % 16, bar = Math.floor(st / 16), S = 60 / T.bpm / 4, dg = T.ch[bar % T.ch.length], N = this.int, sc = (d) => T.sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
    const phrase = Math.floor(bar / 8);
    if (i === 0) { const f = this.filt(T.cut * (0.8 + N * 0.35), 0.6, this.lay.pad); f.frequency.setValueAtTime(T.cut * 0.6, t); f.frequency.linearRampToValueAtTime(T.cut * (1 + N * 0.4), t + S * 9); for (const [k, n] of [0, 2, 4, 6].entries()) { const m = T.root + 12 + sc(dg + n); for (const d of [-8, 7]) this.osc('sawtooth', mtof(m), t, S * 17.5, 0.2 * T.pad * (k === 3 ? 0.5 : 1), f, { a: S * 3, det: d, hold: 1, r: S * 3 }); } }
    const bn = T.bass[i]; if (bn !== '.' && N > 0.05) { const m = T.root - 12 + sc(dg) + (phrase % 2 && i === 14 ? 12 : 0) + (N > 1.6 && i % 4 === 2 ? 12 : 0), f = this.filt(300, 5, this.lay.bass); f.frequency.setValueAtTime(260 + N * 330, t); f.frequency.exponentialRampToValueAtTime(130, t + S * 1.7); this.osc('sawtooth', mtof(m + 12), t, S * 1.75, 0.4, f); this.osc('square', mtof(m), t, S * 1.75, 0.34, f); this.osc('sine', mtof(m), t, S * 1.6, 0.55, this.lay.bass); }
    const an = T.arp[i]; if (an !== '.') { const n = [0, 2, 4, 7][+an], up = bar % 4 > 1 ? 12 : 0, f = this.filt(1500 + N * 900 + 600 * Math.sin(st * 0.05), 3, this.lay.arp); this.osc('sawtooth', mtof(T.root + 24 + sc(dg + n) + up * (i % 3 === 0)), t, S * 1.5, 0.5, f); this.osc('square', mtof(T.root + 24 + sc(dg + n)), t, S * 1.1, 0.24, f, { det: 6 }); }
    const ln = T.lead[(bar + (phrase % 2)) % T.lead.length][i]; if (ln && ln !== '.' && bar % 16 > 3 && (N > 0.95 || T === TRACKS.menu || T === TRACKS.dawn)) { const m = T.root + 24 + sc(parseInt(ln, 36)), f = this.filt(2600, 1.5, this.lay.lead); for (const d of [-6, 6]) { const q = this.osc('sawtooth', mtof(m), t, S * 5, 0.42, f, { a: 0.03, det: d }); const v = this.c.createOscillator(), vg = this.c.createGain(); v.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(9, t + S * 3); v.connect(vg); vg.connect(q.detune); v.start(t); v.stop(t + S * 5); } }
    if (N > 0.12) {
      const D = this.lay.drum, fill = bar % 8 === 7 && i >= 12;
      if (T.k[i] === 'x' || (N > 2.3 && i % 4 === 0)) { this.osc('sine', 150, t, 0.3, 0.9, D, { to: 46, tt: 0.06 }); this.nz(t, 0.02, 0.3, D, 'highpass', 2500); const g = this.duck.gain; g.cancelScheduledValues(t); g.setValueAtTime(0.38, t); g.linearRampToValueAtTime(1, t + S * 2.6); }
      if (T.s[i] === 'x' || fill) { this.nz(t, 0.22, fill ? 0.35 + (i - 12) * 0.08 : 0.55, D, 'bandpass', 1900, 0.6); this.osc('triangle', 210, t, 0.1, 0.24, D, { to: 150 }); this.nz(t, 0.35, 0.16, this.rev, 'bandpass', 1500, 0.5); }
      if (T.h[i] === 'x' && N > 0.5) this.nz(t, i % 8 === 6 ? 0.16 : 0.045, 0.17, D, 'highpass', 8200); else if (N > 1.8 && i % 2) this.nz(t, 0.025, 0.08, D, 'highpass', 9500);
      if (i === 0 && bar % 16 === 0 && bar) this.nz(t, 1.6, 0.25, D, 'highpass', 5200);
    }
  }
  // ---------------------------------------------------------------- continuous car sounds
  startCar(at = this.c.currentTime) {
    if (this.car) return; const c = this.c, g = c.createGain(), f = this.filt(500, 1, g), o = [['sawtooth', 1], ['square', 0.5], ['sawtooth', 2.01]].map(([t, m]) => { const q = c.createOscillator(); q.type = t; const w = c.createGain(); w.gain.value = m === 1 ? 0.5 : 0.24; q.connect(w); w.connect(f); q.start(at); return { q, m }; });
    const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; const nf = this.filt(420, 0.7, g, 'bandpass'), ng = c.createGain(); ng.gain.value = 0.2; n.connect(ng); ng.connect(nf); n.start(at); g.gain.value = 0; g.connect(this.fx);
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = 0.8; const sg = c.createGain(); sg.gain.value = 0; const sf = this.filt(1350, 9, sg, 'bandpass'), sf2 = this.filt(2100, 12, sg, 'bandpass'); s.connect(sf); s.connect(sf2); s.start(at); sg.connect(this.fx); sg.connect(this.revS);
    const h = c.createOscillator(), hg = c.createGain(); h.type = 'sawtooth'; h.frequency.value = 110; const h2 = c.createOscillator(); h2.type = 'sawtooth'; h2.frequency.value = 110.9; hg.gain.value = 0; const hf = this.filt(900, 2, hg); h.connect(hf); h2.connect(hf); h.start(at); h2.start(at); hg.connect(this.fx); hg.connect(this.revS);
    this.car = { g, f, o, sg, sf, hg, hf, nf, rpm: 0 };
  }
  carState(c, max, on, at = this.c.currentTime) {
    if (!this.car) return; const q = this.car, u = clamp(c.spd / max, 0, 1.6), gear = Math.min(4, Math.floor(u * 4.2)), r = on ? 0.35 + (u * 4.2 - gear) * 0.5 + gear * 0.09 : 0; q.rpm += (r - q.rpm) * 0.14; const f = 34 + q.rpm * 78, P = (p, v, k = 0.05) => p.setTargetAtTime(v, at, k);
    for (const o of q.o) P(o.q.frequency, f * o.m); P(q.f.frequency, 240 + q.rpm * 900 + (c.boost > 0 ? 900 : 0)); P(q.g.gain, on ? 0.085 + q.rpm * 0.05 : 0, 0.1); const sl = on && c.drift ? clamp(Math.abs(c.slip) * 1.3, 0.15, 1) : 0; P(q.sg.gain, sl * 0.2, 0.04); P(q.sf.frequency, 1050 + sl * 500 + Math.sin(at * 11) * 60, 0.03); P(q.hg.gain, on && c.hb > 0 ? 0.05 + c.hbTier * 0.014 : 0, 0.05); P(q.hf.frequency, 700 + c.hbTier * 500 + Math.sin(at * 30) * 180, 0.03);
  }
  // ---------------------------------------------------------------- one-shots
  lim(k, gap, t) { if (t - (this.last[k] ?? -9) < gap) return false; this.last[k] = t; return true; }
  sfx(k, e = {}, t = this.c.currentTime) {
    const F = this.fx, R = this.revS, r = () => 0.9 + Math.random() * 0.2, both = (fn) => { fn(F); fn(R); };
    switch (k) {
      case 'kill': if (e.elite) { this.osc('sawtooth', 190, t, 0.7, 0.4, F, { to: 38 }); both((d) => this.nz(t, 0.8, 0.3, d, 'lowpass', 2400, 1, { to: 200 })); return; } if (!this.lim(k, 0.035, t)) return; this.nz(t, 0.13 + Math.random() * 0.08, e.src === 'ram' ? 0.3 : 0.12, F, 'bandpass', 2600 * r(), 1.1, { to: 520 }); if (e.src === 'ram') this.osc('sine', 130 * r(), t, 0.13, 0.42, F, { to: 48 }); else this.osc('triangle', 520 * r(), t, 0.09, 0.05, F, { to: 170 }); break;
      case 'gem': { if (!this.lim(k, 0.03, t)) return; this.gemN = t - this.gemT < 0.7 ? Math.min(this.gemN + 1, 19) : 0; this.gemT = t; const p = [0, 2, 4, 7, 9], m = 76 + p[this.gemN % 5] + 12 * Math.floor(this.gemN / 5) * 0.5; this.osc('sine', mtof(m), t, 0.11, 0.09, F); this.osc('triangle', mtof(m + 12), t, 0.05, 0.035, F); break; }
      case 'hurt': this.osc('sawtooth', 160, t, 0.28, 0.4, F, { to: 44 }); this.nz(t, 0.24, 0.5, F, 'lowpass', 1500, 1, { to: 200 }); this.nz(t, 0.35, 0.12, R, 'highpass', 3600); break;
      case 'ram': if (this.lim(k, 0.06, t)) { this.osc('sine', 105 * r(), t, 0.16, 0.45, F, { to: 38 }); this.nz(t, 0.08, 0.2, F, 'lowpass', 1300); } break;
      case 'bump': this.osc('sine', 95, t, 0.25, 0.7, F, { to: 34 }); this.nz(t, 0.28, 0.4, F, 'bandpass', 900, 0.8, { to: 250 }); break;
      case 'smash': if (this.lim(k, 0.05, t)) { this.nz(t, 0.2, 0.32, F, 'bandpass', 1100 * r(), 0.9, { to: 300 }); for (let i = 0; i < 3; i++) this.nz(t + 0.03 + i * 0.035, 0.05, 0.16, F, 'bandpass', 1800 + Math.random() * 1800, 3); } break;
      case 'tier': this.osc('square', [0, 440, 587, 880][e.n], t, 0.12, 0.09, F); this.osc('sine', [0, 880, 1174, 1760][e.n], t + 0.03, 0.22, 0.12, F); break;
      case 'highbeam': both((d) => { this.nz(t, 0.55, 0.32, d, 'bandpass', 500, 1.1, { to: 5200 + e.n * 900, a: 0.03 }); }); this.osc('sawtooth', 82 * (1 + e.n * 0.12), t, 0.5, 0.26, F, { to: 330 * (1 + e.n * 0.2) }); this.osc('sine', 120, t, 0.4, 0.6, F, { to: 36 }); for (const n of [0, 7, 12]) this.osc('sawtooth', mtof(57 + n + (e.n - 1) * 2), t, 0.6, 0.06, R); break;
      case 'level': [0, 4, 7, 12, 16].forEach((n, i) => { both((d) => this.osc('triangle', mtof(69 + n), t + i * 0.055, 0.35, 0.13, d)); this.osc('square', mtof(69 + n), t + i * 0.055, 0.1, 0.03, F); }); break;
      case 'chest': [0, 3, 7, 10, 12, 15, 19, 24].forEach((n, i) => both((d) => this.osc('triangle', mtof(64 + n), t + i * 0.085, 0.4, 0.13, d))); break;
      case 'evo': [0, 7, 12, 16, 19, 24, 28].forEach((n, i) => both((d) => { this.osc('sawtooth', mtof(52 + n), t + i * 0.07, 1.3, 0.07, d); this.osc('sine', mtof(64 + n), t + i * 0.07, 1.1, 0.09, d); })); this.nz(t, 1.4, 0.2, R, 'bandpass', 600, 0.8, { to: 7000, a: 0.5 }); break;
      case 'item': this.osc('triangle', 660, t, 0.12, 0.15, F); this.osc('triangle', 990, t + 0.06, 0.2, 0.15, F); break;
      case 'bolt': if (this.lim(k, 0.05, t)) { this.osc('square', 1560 * r(), t, 0.06, 0.05, F); this.osc('sine', 2340, t + 0.03, 0.1, 0.05, F); } break;
      case 'heal': if (this.lim(k, 0.25, t)) { this.osc('sine', 523, t, 0.25, 0.1, F, { to: 784 }); } break;
      case 'station': [0, 4, 7, 11, 14].forEach((n, i) => both((d) => this.osc('sine', mtof(60 + n), t + i * 0.09, 1.2, 0.12, d))); this.osc('sine', 60, t, 0.8, 0.5, F, { to: 90 }); break;
      case 'bolt2': if (this.lim(k, 0.09, t)) { this.nz(t, 0.12, 0.17, F, 'highpass', 2600, 1.2); this.osc('sawtooth', 1300 * r(), t, 0.09, 0.06, F, { to: 180 }); } break;
      case 'ray': if (this.lim(k, 0.08, t)) this.osc('sawtooth', 1750 * r(), t, 0.13, 0.05, F, { to: 420 }); break;
      case 'ring': this.osc('sine', 260, t, 0.3, 0.17, F, { to: 80 }); this.nz(t, 0.22, 0.09, F, 'bandpass', 900, 1, { to: 300 }); break;
      case 'horn': for (const f of [311, 392]) both((d) => this.osc('sawtooth', f, t, 0.32, 0.12, d, { hold: 1 })); break;
      case 'truckhorn': for (const f of [98, 123.5, 147]) both((d) => this.osc('sawtooth', f, t, 1.3, 0.2, d, { hold: 1, a: 0.05 })); break;
      case 'boom': if (this.lim(k, 0.07, t)) { this.osc('sine', 120 * r(), t, 0.32, 0.36, F, { to: 32 }); this.nz(t, 0.32, 0.22, F, 'lowpass', 1700, 0.8, { to: 160 }); } break;
      case 'sun': this.osc('sine', 70, t, 0.8, 0.55, F, { to: 30 }); both((d) => this.nz(t, 0.7, 0.24, d, 'bandpass', 3600, 0.7, { to: 280 })); break;
      case 'camflash': if (this.lim(k, 0.1, t)) { this.nz(t, 0.03, 0.28, F, 'highpass', 4000); this.osc('sine', 3300, t + 0.02, 0.4, 0.045, F, { to: 5200 }); } break;
      case 'zap': if (this.lim(k, 0.07, t)) this.osc('triangle', 1480 * r(), t, 0.07, 0.05, F, { to: 740 }); break;
      case 'shoot': this.nz(t, 0.16, 0.14, F, 'bandpass', 700, 1, { to: 1700 }); break;
      case 'crack': this.nz(t, 0.09, 0.3, F, 'highpass', 2100); this.osc('square', 900, t, 0.05, 0.1, F, { to: 280 }); break;
      case 'slam': if (this.lim(k, 0.08, t)) { this.osc('sine', 88, t, 0.4, 0.55, F, { to: 28 }); this.nz(t, 0.3, 0.22, F, 'lowpass', 850); } break;
      case 'charge': this.nz(t, 0.5, 0.22, F, 'bandpass', 380, 1.4, { to: 1500 }); break;
      case 'roar': case 'boss': { const L = k === 'boss' ? 2.2 : 1; for (const f of [52, 55.5, 78]) both((d) => this.osc('sawtooth', f * 1.7, t, L, 0.26, d, { to: f * 0.6, a: 0.12 })); both((d) => this.nz(t, L, 0.26, d, 'bandpass', 330, 2.6, { to: 110, a: 0.1 })); break; }
      case 'phase': case 'bossdown': both((d) => { this.osc('sine', 110, t, 2.2, 0.8, d, { to: 22 }); this.nz(t, 2.2, 0.5, d, 'lowpass', 5200, 0.7, { to: 90 }); }); [0, 7, 12, 19].forEach((n, i) => this.osc('sawtooth', mtof(45 + n), t + 0.5 + i * 0.03, 2.4, 0.07, R, { a: 0.3 })); break;
      case 'event': this.osc('sawtooth', 98, t, 1.4, 0.16, R, { to: 92, a: 0.3 }); this.osc('sawtooth', 104, t, 1.4, 0.16, R, { to: 98, a: 0.3 }); break;
      case 'elite': both((d) => this.osc('triangle', 233, t, 0.9, 0.15, d, { to: 110 })); break;
      case 'flash': both((d) => this.nz(t, 1.2, 0.35, d, 'highpass', 900, 0.7, { to: 6000 })); this.osc('sine', 90, t, 0.7, 0.6, F, { to: 30 }); break;
      case 'block': case 'chrome': this.osc('sine', k === 'block' ? 1900 : 1200, t, 0.4, 0.12, F); this.osc('sine', k === 'block' ? 2840 : 1800, t, 0.3, 0.07, F); break;
      case 'dead': both((d) => { this.osc('sawtooth', 220, t, 1.9, 0.35, d, { to: 26 }); this.nz(t, 1.7, 0.5, d, 'lowpass', 3200, 0.7, { to: 90 }); }); break;
      case 'dawn': [0, 4, 7, 11, 14, 19].forEach((n, i) => both((d) => this.osc('sine', mtof(57 + n), t + i * 0.22, 5, 0.12, d, { a: 0.8 }))); this.nz(t, 5, 0.22, R, 'bandpass', 300, 0.6, { to: 6000, a: 2.5 }); break;
      case 'hover': if (this.lim(k, 0.03, t)) this.osc('triangle', 720, t, 0.035, 0.045, F); break;
      case 'click': this.osc('triangle', 500, t, 0.06, 0.14, F, { to: 900 }); this.nz(t, 0.02, 0.1, F, 'highpass', 3000); break;
      case 'back': this.osc('triangle', 620, t, 0.08, 0.12, F, { to: 340 }); break;
      case 'deny': this.osc('square', 150, t, 0.12, 0.09, F); this.osc('square', 120, t + 0.09, 0.14, 0.09, F); break;
      case 'start': this.nz(t, 0.6, 0.2, F, 'bandpass', 180, 2); for (let i = 0; i < 4; i++) this.osc('sawtooth', 48, t + i * 0.13, 0.09, 0.3, F); this.osc('sawtooth', 50, t + 0.55, 0.9, 0.34, F, { to: 120, a: 0.05 }); break;
      case 'buy': this.osc('square', 880, t, 0.07, 0.08, F); this.osc('square', 1318, t + 0.07, 0.25, 0.08, F); this.nz(t, 0.05, 0.14, F, 'highpass', 5000); break;
    }
  }
}
