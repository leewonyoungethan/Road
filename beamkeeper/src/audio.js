// Everything you hear is synthesised here: sea, beam, bells, creatures and a small adaptive score.
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
export class Audio {
  constructor() { this.ctx = null; this.vol = { master: 0.8, music: 0.7, sfx: 0.8 }; this.mood = 'title'; this.heat = 0; this.last = {}; this.boss = false; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = (this.ctx = new C()), g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(c.destination);
    this.master = g(1, comp); this.music = g(1, this.master); this.sfx = g(1, this.master);
    const len = 3.6 * c.sampleRate, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const q = i / len; lp += ((Math.random() * 2 - 1) - lp) * (0.55 - 0.45 * q); d[i] = lp * (1 - q) ** 2.6; } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; g(0.9, this.master); this.rev.connect(g(0.75, this.master));
    this.mrev = g(0.55, this.rev); this.music.connect(this.mrev); this.srev = g(0.28, this.rev); this.sfx.connect(this.srev);
    const nb = (this.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate)), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // sea
    const sea = c.createBufferSource(); sea.buffer = nb; sea.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; this.seaG = g(0.09, this.sfx); sea.connect(f); f.connect(this.seaG); sea.start();
    const lfo = c.createOscillator(), lg = g(0.045, this.seaG.gain); lfo.frequency.value = 0.11; lfo.connect(lg); lfo.start();
    // beam hum
    this.humG = g(0, this.sfx); const hf = (this.humF = c.createBiquadFilter()); hf.type = 'bandpass'; hf.frequency.value = 300; hf.Q.value = 1.2; hf.connect(this.humG);
    this.hum = [110, 165.3, 220.7].map((x) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = x; const q = g(0.22, hf); o.connect(q); o.start(); return o; });
    this.setVol(); this.next = c.currentTime + 0.1; this.stepN = 0; this.timer = setInterval(() => this.sched(), 60);
  }
  setVol(v) { Object.assign(this.vol, v || {}); if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.vol.master, t, 0.05); this.music.gain.setTargetAtTime(this.vol.music, t, 0.05); this.sfx.gain.setTargetAtTime(this.vol.sfx, t, 0.05); }
  suspend(x) { if (this.ctx) x ? this.ctx.suspend() : this.ctx.resume(); }
  beam(on, focus = false, lit = 0, pw = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.humG.gain.setTargetAtTime(on ? 0.035 + (focus ? 0.05 : 0) + Math.min(0.03, lit * 0.006) : 0, t, 0.08);
    this.humF.frequency.setTargetAtTime(260 + lit * 90 + (focus ? 520 : 0) + Math.min(700, pw), t, 0.1);
    this.hum.forEach((o, i) => o.detune.setTargetAtTime((focus ? 500 : 0) + i * 3, t, 0.12));
  }
  // one voice
  tone(f, t, d, v, type = 'sine', out = this.sfx, o = {}) {
    const c = this.ctx, a = c.createOscillator(), g = c.createGain(); a.type = type; a.frequency.setValueAtTime(f, t); if (o.to) a.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + (o.slide || d));
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + (o.att || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    let n = a; if (o.lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = o.lp; a.connect(q); n = q; } n.connect(g); g.connect(out); a.start(t); a.stop(t + d + 0.05);
  }
  hiss(t, d, v, f0, f1, q = 1, type = 'bandpass', out = this.sfx) {
    const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * 3); s.stop(t + d + 0.02);
  }
  bell(f, t, v, d = 2.4, out = this.sfx) { for (const [m, a, k] of [[1, 1, 1], [2.01, 0.5, 0.7], [2.76, 0.35, 0.5], [5.4, 0.18, 0.25]]) this.tone(f * m, t, d * k, v * a, 'sine', out); }
  throttle(k, ms) { const n = performance.now(); if (n - (this.last[k] || 0) < ms) return false; this.last[k] = n; return true; }

  play(e, x = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return; const t = this.ctx.currentTime, R = Math.random;
    switch (e) {
      case 'kill': {
        if (!this.throttle('kill', 38)) return; const b = Math.min(1, x.r / 2);
        this.streak = performance.now() - (this.lastKill || 0) < 500 ? Math.min(14, (this.streak || 0) + 1) : 0; this.lastKill = performance.now();
        const P = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27, 29, 31, 34]; this.tone(mtof(62 + P[this.streak] - b * 12), t, 0.22 + b * 0.2, 0.09, 'triangle'); this.hiss(t, 0.16 + b * 0.3, 0.16 + b * 0.16, 1400 - b * 800, 180, 0.8); if (b > 0.5) this.tone(110, t, 0.4, 0.28, 'sine', this.sfx, { to: 38 }); break;
      }
      case 'pearl': if (this.throttle('pearl', 50)) { this.tone(1568 + R() * 60, t, 0.18, 0.05); this.tone(2349, t + 0.06, 0.25, 0.045); } break;
      case 'hurt': this.tone(150, t, 0.5, 0.5, 'sine', this.sfx, { to: 32 }); this.hiss(t, 0.5, 0.4, 900, 90, 0.7); this.tone(mtof(49), t, 0.7, 0.1, 'sawtooth', this.sfx, { lp: 500 }); break;
      case 'flare': this.hiss(t, 1.3, 0.35, 5000, 200, 0.6); this.tone(60, t, 1.1, 0.5, 'sine', this.sfx, { to: 30 }); for (const m of [62, 69, 74, 78]) this.bell(mtof(m), t, 0.07, 3); break;
      case 'bell': if (this.throttle('bell', 90)) this.bell(mtof([62, 65, 69][(R() * 3) | 0]), t, 0.075, 1.6); break;
      case 'bolt': if (this.throttle('bolt', 60)) { this.hiss(t, 0.28, 0.22, 6000, 500, 0.5, 'highpass'); this.tone(95, t, 0.3, 0.2, 'sine', this.sfx, { to: 40 }); } break;
      case 'arc': if (this.throttle('arc', 90)) this.hiss(t, 0.07, 0.07, 5200, 2600, 3); break;
      case 'boom': if (this.throttle('boom', 70)) { this.hiss(t, 0.4, 0.28, 900, 80, 0.6, 'lowpass'); this.tone(80, t, 0.35, 0.3, 'sine', this.sfx, { to: 34 }); } break;
      case 'shatter': if (this.throttle('sh', 60)) for (let i = 0; i < 4; i++) this.tone(2200 + R() * 2600, t + i * 0.018, 0.14, 0.03); break;
      case 'lit': if (this.throttle('lit', 55)) this.tone(mtof([74, 77, 81, 84, 86][(R() * 5) | 0]), t, 0.3, 0.035); break;
      case 'disable': this.tone(420, t, 0.35, 0.14, 'square', this.sfx, { to: 90, lp: 1400 }); this.hiss(t, 0.25, 0.2, 2500, 400); break;
      case 'repair': this.tone(mtof(74), t, 0.2, 0.06, 'triangle'); this.tone(mtof(81), t + 0.08, 0.3, 0.06, 'triangle'); break;
      case 'slam': this.tone(90, t, 0.6, 0.5, 'sine', this.sfx, { to: 28 }); this.hiss(t, 0.7, 0.35, 700, 120, 0.5); break;
      case 'emerge': if (this.throttle('em', 90)) this.hiss(t, 0.5, 0.22, 300, 1600, 0.8); break;
      case 'roar': this.tone(85, t, 0.9, 0.3, 'sawtooth', this.sfx, { to: 48, lp: 600, att: 0.12 }); break;
      case 'dive': this.tone(700, t, 0.3, 0.06, 'triangle', this.sfx, { to: 260 }); break;
      case 'cannon': this.tone(160, t, 0.35, 0.25, 'sine', this.sfx, { to: 45 }); this.hiss(t, 0.3, 0.16, 800, 150); break;
      case 'song': for (const [m, d] of [[81, 0], [84, 0.5], [79, 1.1]]) this.tone(mtof(m), t + d, 1.2, 0.06, 'sine', this.sfx, { att: 0.3 }); break;
      case 'ink': this.hiss(t, 0.6, 0.2, 500, 140, 0.7); break;
      case 'boss': case 'horn': for (const m of e === 'boss' ? [26, 33, 38] : [38, 45]) this.tone(mtof(m), t, e === 'boss' ? 4 : 2.4, 0.3, 'sawtooth', this.sfx, { lp: e === 'boss' ? 320 : 420, att: 0.35 }); break;
      case 'bossdead': this.tone(70, t, 2.6, 0.6, 'sine', this.sfx, { to: 22 }); this.hiss(t, 2.6, 0.4, 2600, 60, 0.5); for (const [i, m] of [50, 57, 62, 66, 69, 74].entries()) this.bell(mtof(m), t + 0.25 + i * 0.09, 0.09, 4); break;
      case 'charge': this.tone(50, t, 2.5, 0.3, 'sawtooth', this.sfx, { to: 420, lp: 900, att: 1.4 }); break;
      case 'gaze': this.hiss(t, 1, 0.5, 400, 60, 0.4); this.tone(200, t, 1, 0.4, 'sawtooth', this.sfx, { to: 30, lp: 900 }); break;
      case 'interrupt': this.bell(mtof(74), t, 0.14, 1.6); this.hiss(t, 0.5, 0.3, 3000, 300); break;
      case 'ship': this.tone(mtof(45), t, 1.1, 0.2, 'sawtooth', this.sfx, { lp: 520, att: 0.12 }); this.bell(mtof(81), t + 0.3, 0.05, 1); break;
      case 'shipsafe': [62, 66, 69, 74].forEach((m, i) => this.tone(mtof(m + 12), t + i * 0.08, 0.5, 0.08, 'triangle')); break;
      case 'shiphit': this.hiss(t, 0.25, 0.3, 700, 200); break;
      case 'shiplost': [57, 53, 50].forEach((m, i) => this.tone(mtof(m), t + i * 0.16, 0.7, 0.13, 'triangle')); break;
      case 'revive': [50, 57, 62, 69, 74, 81].forEach((m, i) => this.bell(mtof(m), t + i * 0.06, 0.09, 3)); break;
      case 'merge': [69, 74, 78, 81, 86].forEach((m, i) => this.tone(mtof(m), t + i * 0.06, 0.6, 0.085, 'triangle')); this.hiss(t, 0.5, 0.05, 3000, 8000, 2); break;
      case 'relic': [62, 69, 74, 77].forEach((m, i) => this.bell(mtof(m), t + i * 0.1, 0.07, 2.2)); break;
      case 'over': [50, 48, 45, 38].forEach((m, i) => this.tone(mtof(m), t + i * 0.5, 2.4, 0.2, 'sawtooth', this.sfx, { lp: 480, att: 0.1 })); break;
      case 'win': case 'dawn': (e === 'win' ? [62, 66, 69, 74, 78, 81, 86] : [62, 66, 69, 74]).forEach((m, i) => this.bell(mtof(m), t + i * 0.13, 0.08, 3.4)); break;
      case 'hover': if (this.throttle('hov', 30)) this.tone(mtof(86), t, 0.05, 0.02); break;
      case 'click': this.tone(mtof(74), t, 0.09, 0.06, 'triangle'); this.hiss(t, 0.03, 0.06, 3000, 1500); break;
      case 'buy': this.tone(mtof(81), t, 0.14, 0.07, 'triangle'); this.tone(mtof(88), t + 0.07, 0.25, 0.07, 'triangle'); break;
      case 'place': this.hiss(t, 0.2, 0.2, 700, 250); this.tone(mtof(62), t, 0.3, 0.1, 'sine'); break;
      case 'rotate': this.tone(mtof(79), t, 0.06, 0.05, 'triangle'); this.hiss(t, 0.03, 0.05, 2400, 1800, 3); break;
      case 'no': this.tone(mtof(52), t, 0.14, 0.1, 'square', this.sfx, { lp: 700 }); break;
      case 'ach': [74, 78, 81, 86, 90].forEach((m, i) => this.bell(mtof(m), t + i * 0.08, 0.05, 2)); break;
    }
  }

  // ---- score: D minor at night, D major at dawn. Sixteenth-note scheduler.
  sched() {
    const c = this.ctx; if (!c || c.state !== 'running') return; if (this.next < c.currentTime - 1) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.2) {
      const night = this.mood === 'night', bpm = night ? (this.boss ? 126 : 104) : 76, s = 60 / bpm / 4; this.bar(this.stepN, this.next, s); this.stepN++; this.next += s;
    }
  }
  bar(n, t, s) {
    const M = this.music, st = n % 16, bar = Math.floor(n / 16), R = Math.random;
    const N = [[38, [50, 57, 62, 65]], [34, [46, 53, 58, 62]], [41, [53, 57, 60, 65]], [36, [48, 55, 60, 64]], [38, [50, 57, 62, 65]], [31, [43, 55, 58, 62]], [34, [46, 53, 58, 65]], [33, [45, 52, 57, 61]]];
    const D = [[38, [50, 57, 62, 66]], [43, [47, 55, 59, 62]], [35, [47, 54, 59, 62]], [45, [45, 52, 57, 64]], [38, [50, 57, 62, 66]], [42, [49, 54, 57, 61]], [43, [47, 55, 59, 66]], [45, [45, 55, 57, 62]]];
    const night = this.mood === 'night', [root, ch] = (night || this.mood === 'over' ? N : D)[bar % 8], h = this.heat;
    if (st === 0) { for (const m of ch.slice(0, 3)) this.tone(mtof(m), t, s * 17, night ? 0.028 : 0.032, 'sawtooth', M, { lp: night ? 380 + h * 500 : 620, att: s * 5 }); this.tone(mtof(root), t, s * 15, 0.13, 'sine', M, { att: 0.05 }); }
    if (night) {
      const B = this.boss;
      if (st % 4 === 0 && (h > 0.12 || B)) this.tone(98, t, 0.24, 0.3, 'sine', M, { to: 36, slide: 0.12 });
      if ((st === 4 || st === 12) && (h > 0.35 || B)) this.hiss(t, 0.13, 0.11, 1900, 900, 0.8, 'bandpass', M);
      if (st % 2 === 0 && h > 0.2) this.hiss(t, 0.035, st % 4 === 2 ? 0.055 : 0.03, 7800, 6500, 1, 'highpass', M);
      if ([0, 3, 6, 8, 11, 14].includes(st) && (h > 0.06 || B)) this.tone(mtof(root + (st === 11 && bar % 2 ? 7 : 0)), t, s * 1.8, 0.1, 'sawtooth', M, { lp: 210 + h * 620 + (B ? 200 : 0) });
      const A = [0, 2, 1, 3, 2, 1, 3, 2], a = ch[A[(st / 2) | 0] || 0]; if (st % 2 === 0) this.tone(mtof(a + 12 + (h > 0.6 && st % 8 === 6 ? 12 : 0)), t, s * 3.5, 0.026 + h * 0.022, 'triangle', M);
      const mel = [[74, 0, 0, 0, 77, 0, 76, 0], [74, 0, 0, 0, 70, 0, 0, 0], [72, 0, 0, 0, 77, 0, 81, 0], [79, 0, 76, 0, 72, 0, 0, 0], [74, 0, 77, 0, 81, 0, 0, 0], [82, 0, 81, 0, 79, 0, 74, 0], [77, 0, 0, 0, 74, 0, 70, 0], [73, 0, 0, 0, 76, 0, 0, 0]][bar % 8];
      if (st % 2 === 0 && mel[st / 2] && (bar % 16 >= 8 || B)) this.tone(mtof(mel[st / 2]), t, s * 6, 0.045, 'sawtooth', M, { lp: 1300, att: 0.04 });
    } else {
      // dawn & title: a music box over slow chords
      const box = [[78, 0, 81, 0, 86, 0, 81, 78], [79, 0, 83, 0, 86, 0, 83, 0], [78, 0, 83, 0, 86, 0, 90, 0], [88, 0, 86, 0, 85, 0, 81, 0], [78, 0, 81, 0, 86, 0, 93, 0], [90, 0, 85, 0, 81, 0, 78, 0], [79, 0, 83, 0, 88, 0, 86, 0], [85, 0, 81, 0, 76, 0, 81, 0]][bar % 8];
      if (st % 2 === 0 && box[st / 2] && R() > 0.1) { const m = box[st / 2] - (this.mood === 'over' ? 13 : 0); this.bell(mtof(m), t + R() * 0.012, 0.034, 1.9, M); }
      if (st % 4 === 0) this.tone(mtof(ch[(st / 4) % 4] + 12), t, s * 7, 0.03, 'triangle', M, { att: 0.02 });
    }
  }
}
