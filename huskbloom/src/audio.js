// All sound is synthesised: punchy effects and a dance-like score that fills in as the run heats up.
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33];
export class Audio {
  constructor() { this.ctx = null; this.vol = { master: 0.8, music: 0.7, sfx: 0.8 }; this.mood = 'title'; this.heat = 0; this.isle = 0; this.last = {}; this.voices = 0; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = (this.ctx = new C()), g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.12; comp.connect(c.destination);
    this.master = g(1, comp); this.duck = g(1, this.master); this.mlp = c.createBiquadFilter(); this.mlp.type = 'lowpass'; this.mlp.frequency.value = 18000; this.mlp.connect(this.duck); this.music = g(1, this.mlp); this.sfx = g(1, this.master);
    const len = 1.8 * c.sampleRate, ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const q = i / len; lp += (Math.random() * 2 - 1 - lp) * (0.7 - 0.5 * q); d[i] = lp * (1 - q) ** 3; } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; this.rev.connect(g(0.6, this.duck)); this.music.connect(g(0.35, this.rev)); this.sfx.connect(g(0.14, this.rev));
    const nb = (this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.setVol(); this.next = c.currentTime + 0.1; this.n = 0; setInterval(() => this.sched(), 50);
  }
  setVol(v) { Object.assign(this.vol, v || {}); if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.vol.master, t, 0.05); this.music.gain.setTargetAtTime(this.vol.music * 0.9, t, 0.05); this.sfx.gain.setTargetAtTime(this.vol.sfx, t, 0.05); }
  suspend(x) { if (this.ctx) x ? this.ctx.suspend() : this.ctx.resume(); }
  muffle(on) { if (this.ctx) this.mlp.frequency.setTargetAtTime(on ? 650 : 18000, this.ctx.currentTime, on ? 0.08 : 0.25); }
  tone(f, t, d, v, type = 'sine', out = this.sfx, o = {}) {
    if (out === this.sfx && this.voices > 46) return; const c = this.ctx, a = c.createOscillator(), g = c.createGain(); a.type = type; a.frequency.setValueAtTime(f, t); if (o.to) a.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + (o.slide || d)); if (o.det) a.detune.value = o.det;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + (o.att || 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + d); let n = a;
    if (o.lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.Q.value = o.q || 1; q.frequency.setValueAtTime(o.lp, t); if (o.lp2) q.frequency.exponentialRampToValueAtTime(o.lp2, t + d); a.connect(q); n = q; } n.connect(g); g.connect(out); a.start(t); a.stop(t + d + 0.03); this.voices++; a.onended = () => { this.voices--; g.disconnect(); };
  }
  hiss(t, d, v, f0, f1, q = 1, type = 'bandpass', out = this.sfx) {
    if (out === this.sfx && this.voices > 46) return; const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + d + 0.02); this.voices++; s.onended = () => { this.voices--; g.disconnect(); };
  }
  bell(f, t, v, d = 1.4, out = this.sfx) { for (const [m, a, k] of [[1, 1, 1], [2, 0.35, 0.6], [3.01, 0.2, 0.35]]) this.tone(f * m, t, d * k, v * a, 'sine', out); }
  ok(k, ms) { const n = performance.now(); if (n - (this.last[k] || 0) < ms) return false; this.last[k] = n; return true; }
  key() { return [62, 64, 59][this.isle % 3]; }
  play(e, x = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return; const t = this.ctx.currentTime, R = Math.random, K = this.key();
    switch (e) {
      case 'kill': { if (x.r > 0.9) { if (this.ok('killb', 50)) { this.tone(190, t, 0.22, 0.3, 'sine', this.sfx, { to: 45 }); this.hiss(t, 0.18, 0.2, 1500, 200, 0.7); } } if (!this.ok('kill', 42)) return; const now = performance.now(); this.st = now - (this.lk || 0) < 420 ? Math.min(14, (this.st || 0) + 0.5) : 0; this.lk = now; this.tone(mtof(K + 12 + PENTA[this.st | 0]), t, 0.11, 0.06, 'triangle'); this.tone(420 + R() * 120, t, 0.07, 0.11, 'sine', this.sfx, { to: 130 }); this.hiss(t, 0.06, 0.09, 2600, 900, 0.8); break; }
      case 'hit': if (this.ok('hit', 48)) this.hiss(t, 0.035, x.c ? 0.13 : 0.06, 3400, 1600, 1.2); break;
      case 'lance': if (this.ok('lance', 60)) { this.tone(1250, t, 0.13, 0.055, 'sawtooth', this.sfx, { to: 260, lp: 3600 }); this.hiss(t, 0.1, 0.07, 6500, 1800, 0.8); } break;
      case 'lob': if (this.ok('lob', 80)) this.tone(300, t, 0.14, 0.07, 'sine', this.sfx, { to: 620 }); break;
      case 'seedboom': if (this.ok('sb', 60)) { this.tone(150, t, 0.28, 0.32, 'sine', this.sfx, { to: 42 }); this.hiss(t, 0.24, 0.2, 1400, 160, 0.6); this.tone(mtof(K + 12), t, 0.15, 0.05, 'triangle'); } break;
      case 'boom': if (this.ok('boom', 70)) { this.tone(110, t, 0.4, x.big ? 0.5 : 0.3, 'sine', this.sfx, { to: 32 }); this.hiss(t, 0.38, 0.24, 900, 80, 0.6, 'lowpass'); } break;
      case 'arc': if (this.ok('arc', 80)) { this.hiss(t, 0.11, 0.11, 7000, 2400, 1.5); this.tone(1900, t, 0.08, 0.035, 'square', this.sfx, { to: 500, lp: 4000 }); } break;
      case 'strike': case 'sky': if (this.ok('sky', 70)) { this.hiss(t, 0.22, 0.14, 5000, 400, 0.7); this.tone(90, t, 0.26, 0.24, 'sine', this.sfx, { to: 38 }); this.tone(mtof(K + 24), t, 0.2, 0.03, 'triangle'); } break;
      case 'petals': if (this.ok('pet', 110)) this.hiss(t, 0.16, 0.06, 1800, 5200, 1.4); break;
      case 'vine': if (this.ok('vine', 90)) { this.hiss(t, 0.2, 0.11, 500, 1800, 1); this.tone(140, t, 0.16, 0.12, 'triangle', this.sfx, { to: 260 }); } break;
      case 'gem': { if (!this.ok('gem', 32)) return; const now = performance.now(); this.gs = now - (this.lg || 0) < 260 ? Math.min(14, (this.gs || 0) + 0.34) : 0; this.lg = now; this.tone(mtof(K + 24 + PENTA[this.gs | 0]), t, 0.1, 0.04); break; }
      case 'coin': this.tone(mtof(K + 28), t, 0.08, 0.05, 'triangle'); this.tone(mtof(K + 33), t + 0.05, 0.2, 0.05, 'triangle'); break;
      case 'wake': if (x.k === 'buds') { [0, 4, 7, 12, 16, 19].forEach((n, i) => this.bell(mtof(K + 12 + n), t + i * 0.06, 0.08)); } else if (x.k === 'trees' && this.ok('wake', 90)) { this.hiss(t, 0.3, 0.07, 900, 4200, 0.8); this.bell(mtof(K + 24 + PENTA[(R() * 5) | 0]), t, 0.03, 0.8); } break;
      case 'dash': this.hiss(t, 0.2, 0.2, 700, 3600, 0.9); this.tone(260, t, 0.16, 0.07, 'triangle', this.sfx, { to: 680 }); break;
      case 'dashready': this.tone(mtof(K + 24), t, 0.06, 0.025); break;
      case 'hurt': this.tone(200, t, 0.3, 0.4, 'sawtooth', this.sfx, { to: 50, lp: 1200 }); this.hiss(t, 0.22, 0.3, 1600, 150, 0.7); break;
      case 'level': [0, 4, 7, 12].forEach((n, i) => this.tone(mtof(K + 12 + n), t + i * 0.045, 0.3, 0.08, 'triangle')); break;
      case 'card': this.hiss(t, 0.07, 0.1, 2400, 5200, 1); this.tone(mtof(K + 12 + PENTA[x.i || 0]), t, 0.12, 0.05, 'triangle'); break;
      case 'take': this.tone(mtof(K + 12), t, 0.2, 0.1, 'triangle'); this.tone(mtof(K + 19), t + 0.05, 0.3, 0.1, 'triangle'); this.hiss(t, 0.2, 0.08, 1500, 7000, 1); break;
      case 'evo': [0, 7, 12, 16, 19, 24, 28].forEach((n, i) => { this.bell(mtof(K + n), t + i * 0.07, 0.1, 2); this.tone(mtof(K + n), t + i * 0.07, 0.5, 0.06, 'sawtooth', this.sfx, { lp: 2600 }); }); this.tone(60, t, 0.9, 0.4, 'sine', this.sfx, { to: 30 }); break;
      case 'chest': [0, 4, 7, 11, 12, 16, 19, 23, 24].forEach((n, i) => this.tone(mtof(K + n), t + i * 0.075, 0.22, 0.07, 'square', this.sfx, { lp: 2400 })); break;
      case 'reel': this.tone(mtof(K + 12 + PENTA[(x.i || 0) % 15]), t, 0.05, 0.045, 'square', this.sfx, { lp: 2500 }); break;
      case 'pick': [7, 12, 16].forEach((n, i) => this.tone(mtof(K + 12 + n), t + i * 0.05, 0.2, 0.07, 'triangle')); break;
      case 'ready': [0, 7, 12, 19].forEach((n, i) => this.bell(mtof(K + 12 + n), t + i * 0.05, 0.06, 1.2)); break;
      case 'burst': this.tone(70, t, 1.1, 0.6, 'sine', this.sfx, { to: 28 }); this.hiss(t, 0.9, 0.34, 500, 7000, 0.5); this.hiss(t + 0.05, 0.9, 0.25, 4000, 150, 0.5); [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.bell(mtof(K + 12 + n), t + i * 0.025, 0.075, 2)); this.dip(0.35, 0.8); break;
      case 'mile': [0, 4, 7, 12, 16, 12, 19, 24].forEach((n, i) => this.bell(mtof(K + 12 + n), t + i * 0.09, 0.08, 1.8)); break;
      case 'wave': case 'boss': for (const n of e === 'boss' ? [-36, -24, -18] : [-24, -12]) this.tone(mtof(K + n), t, e === 'boss' ? 2.4 : 1.1, 0.26, 'sawtooth', this.sfx, { lp: 700, lp2: 120, att: 0.06 }); this.hiss(t, e === 'boss' ? 1.6 : 0.7, 0.18, 300, 1400, 0.8); break;
      case 'roar': case 'atk': if (this.ok('roar', 300)) this.tone(130, t, 0.6, 0.2, 'sawtooth', this.sfx, { to: 52, lp: 900, att: 0.05 }); break;
      case 'stomp': this.tone(95, t, 0.4, 0.4, 'sine', this.sfx, { to: 30 }); this.hiss(t, 0.3, 0.18, 600, 100); break;
      case 'charge': if (this.ok('chg', 100)) this.hiss(t, 0.4, 0.2, 300, 2200, 0.7); break;
      case 'spit': if (this.ok('spit', 110)) this.tone(520, t, 0.12, 0.05, 'triangle', this.sfx, { to: 190 }); break;
      case 'graze': this.tone(mtof(K + 31), t, 0.1, 0.05); break;
      case 'bossdown': this.tone(80, t, 2.2, 0.7, 'sine', this.sfx, { to: 24 }); this.hiss(t, 2, 0.4, 3000, 80, 0.5); [0, 4, 7, 12, 16, 19, 24, 28].forEach((n, i) => this.bell(mtof(K + n), t + 0.5 + i * 0.1, 0.1, 3)); this.dip(0.1, 2.2); break;
      case 'revive': [0, 7, 12, 16, 19, 24].forEach((n, i) => this.bell(mtof(K + n), t + i * 0.05, 0.1, 2.4)); break;
      case 'over': [0, -3, -7, -12].forEach((n, i) => this.tone(mtof(K + n), t + i * 0.28, 1.1, 0.14, 'triangle')); this.dip(0.05, 1.5); break;
      case 'win': [0, 4, 7, 12, 11, 12, 16, 19, 24].forEach((n, i) => { this.bell(mtof(K + 12 + n), t + i * 0.13, 0.1, 2.6); this.tone(mtof(K + n), t + i * 0.13, 0.5, 0.05, 'sawtooth', this.sfx, { lp: 2200 }); }); break;
      case 'combo': this.tone(mtof(K + 19), t, 0.15, 0.06, 'square', this.sfx, { lp: 3000 }); this.tone(mtof(K + 24), t + 0.07, 0.3, 0.06, 'square', this.sfx, { lp: 3000 }); break;
      case 'hover': if (this.ok('hov', 30)) this.tone(mtof(K + 24), t, 0.05, 0.025, 'triangle'); break;
      case 'click': this.tone(mtof(K + 12), t, 0.09, 0.08, 'triangle'); this.hiss(t, 0.03, 0.07, 3000, 1500); break;
      case 'buy': [12, 16, 19, 24].forEach((n, i) => this.tone(mtof(K + n), t + i * 0.05, 0.2, 0.07, 'triangle')); break;
      case 'no': this.tone(mtof(K - 12), t, 0.14, 0.1, 'square', this.sfx, { lp: 800 }); break;
      case 'ach': [12, 16, 19, 24, 28].forEach((n, i) => this.bell(mtof(K + n), t + i * 0.07, 0.05, 1.6)); break;
    }
  }
  dip(to, d) { const g = this.duck.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, 0.02); g.setTargetAtTime(1, t + d * 0.5, d * 0.25); }

  // ---- score
  sched() { const c = this.ctx; if (!c || c.state !== 'running') return; if (this.next < c.currentTime - 1) this.next = c.currentTime + 0.05; while (this.next < c.currentTime + 0.18) { const bpm = this.mood === 'title' ? 96 : this.mood === 'boss' ? 158 : [140, 146, 152][this.isle % 3], s = 60 / bpm / 4; this.bar(this.n++, this.next, s); this.next += s; } }
  bar(n, t, s) {
    const M = this.music, st = n % 16, b = (n / 16) | 0, bar = b % 8, K = this.key() - 12, title = this.mood === 'title', boss = this.mood === 'boss', h = title ? 0 : boss ? 1 : this.heat;
    const maj = [[0, [0, 4, 7, 11]], [-5, [-1, 2, 7, 11]], [-3, [0, 4, 9, 12]], [-7, [0, 5, 9, 12]], [0, [0, 4, 7, 14]], [-5, [2, 7, 11, 14]], [-7, [0, 5, 9, 16]], [-5, [-1, 5, 7, 11]]], min_ = [[-3, [0, 4, 9, 12]], [-7, [0, 5, 9, 12]], [0, [0, 4, 7, 12]], [-5, [-1, 2, 7, 11]], [-3, [0, 4, 9, 16]], [-7, [-3, 0, 5, 9]], [2, [2, 5, 9, 12]], [4, [-4 + 12, 11, 4, 2]]];
    const [root, ch] = (boss ? min_ : maj)[bar], f = (x) => mtof(K + x), sw = st % 2 ? s * 0.12 : 0, T = t + sw;
    if (title) {
      const mel = [[16, 0, 19, 0, 23, 0, 19, 16], [14, 0, 19, 0, 23, 21, 0, 19], [16, 0, 21, 0, 24, 0, 23, 21], [17, 0, 21, 0, 24, 0, 28, 0], [26, 0, 23, 0, 19, 0, 23, 0], [26, 0, 23, 19, 0, 14, 0, 19], [21, 0, 24, 0, 28, 0, 24, 21], [19, 0, 17, 0, 14, 0, 11, 0]][bar];
      if (st % 2 === 0 && mel[st / 2]) this.bell(f(mel[st / 2] + 12), T, 0.045, 1.5, M); if (st === 0) { ch.forEach((x, i) => this.tone(f(x + 12), t + i * 0.03, s * 15, 0.028, 'triangle', M, { att: 0.08 })); this.tone(f(root - 12), t, s * 14, 0.1, 'sine', M, { att: 0.02 }); } if (st % 4 === 2) this.tone(f(ch[(st >> 2) % 4] + 12), T, s * 2.4, 0.028, 'triangle', M); return;
    }
    // drums
    if (st % 4 === 0) { this.tone(155, t, 0.17, 0.42, 'sine', M, { to: 46, slide: 0.07 }); this.hiss(t, 0.012, 0.1, 4000, 2000, 1, 'highpass', M); } if ((h > 0.25 || boss) && (st === 4 || st === 12)) { this.hiss(t, 0.14, 0.15, 1900, 1100, 0.6, 'bandpass', M); this.tone(210, t, 0.08, 0.1, 'triangle', M, { to: 120 }); }
    if (st % 4 === 2) this.hiss(T, 0.055, 0.075, 9000, 7800, 0.8, 'highpass', M); else if (h > 0.4) this.hiss(T, 0.022, 0.035, 9500, 8800, 0.8, 'highpass', M); if (boss && st === 14) this.hiss(T, 0.09, 0.1, 2200, 1500, 0.7, 'bandpass', M);
    // bass bounces off the kick
    if (st % 4 === 2 || (h > 0.35 && st % 4 === 3) || (boss && st % 2 === 0)) this.tone(f(root - 12 + (st === 14 ? 7 : 0)), T, s * 1.5, 0.19, 'sawtooth', M, { lp: 420 + h * 700, lp2: 160, q: 3 });
    // stabs and arpeggio
    if ([0, 3, 6, 10, 12].includes(st) && b % 16 >= (h > 0.3 ? 0 : 4)) for (const x of ch.slice(0, 3)) for (const d of [-7, 7]) this.tone(f(x + 12), T, s * (st === 0 ? 2.6 : 1.5), 0.017 + h * 0.008, 'sawtooth', M, { lp: 900 + h * 2400, lp2: 500, det: d });
    if (h > 0.15) { const A = [0, 1, 2, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2, 3, 1, 2]; this.tone(f(ch[A[st]] + 24), T, s * 1.3, 0.018 + h * 0.016, 'square', M, { lp: 1500 + h * 2600 }); }
    const mel = boss ? [[12, 0, 0, 16, 0, 0, 21, 0], [19, 0, 17, 0, 16, 0, 12, 0], [14, 0, 0, 16, 0, 0, 19, 0], [23, 0, 21, 0, 19, 0, 14, 0], [24, 0, 0, 21, 0, 0, 16, 0], [21, 0, 19, 0, 17, 0, 16, 0], [14, 0, 17, 0, 21, 0, 24, 0], [23, 0, 20, 0, 16, 0, 20, 0]][bar] : [[16, 0, 19, 24, 0, 23, 19, 0], [21, 0, 19, 0, 14, 0, 0, 0], [16, 0, 19, 24, 0, 26, 28, 0], [24, 0, 21, 0, 0, 0, 19, 21], [23, 0, 19, 16, 0, 19, 23, 0], [26, 0, 23, 0, 19, 0, 0, 0], [21, 24, 0, 28, 0, 24, 21, 0], [19, 0, 23, 0, 26, 0, 0, 0]][bar];
    if (st % 2 === 0 && mel[st / 2] && (b % 16 >= 8 || boss)) { this.tone(f(mel[st / 2] + 12), T, s * 2.6, 0.04, 'triangle', M); this.tone(f(mel[st / 2] + 12), T, s * 2.2, 0.018, 'sawtooth', M, { lp: 3200, det: 6 }); }
    if (st === 0 && b % 8 === 0) this.hiss(t, 1.3, 0.09, 9000, 4000, 0.5, 'highpass', M);
  }
}
