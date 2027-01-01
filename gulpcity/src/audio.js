// All sound is synthesised: SFX are rendered once into buffers, music is a live layered sequencer.
import { clamp, rand, pick } from './util.js';
const SR = 44100;
const noise = () => Math.random() * 2 - 1;
const env = (t, a, d, c = 4) => (t < a ? t / a : Math.exp(-(t - a) * c / d));
class LP { constructor() { this.y = 0; this.z = 0; } run(x, k) { this.y += (x - this.y) * k; this.z += (this.y - this.z) * k; return this.z; } }
const lpk = (f) => 1 - Math.exp((-2 * Math.PI * f) / SR);

const SFX = {
  crunch: [0.42, 3, () => { const l = new LP(), l2 = new LP(); let gate = 0, hold = 0; return (t) => { if (--hold < 0) { hold = rand(120, 900); gate = Math.random() < 0.6 ? rand(0.3, 1) : 0.08; } return (l.run(noise(), lpk(2600 * Math.exp(-t * 6) + 350)) * 2.6 * gate + l2.run(noise(), lpk(160)) * 7) * env(t, 0.002, 0.3, 5); }; }],
  break: [0.7, 3, () => { const l = new LP(); let ph = 0, g = 1, h = 0; return (t) => { if (--h < 0) { h = rand(200, 1800); g = Math.random() < 0.5 ? 1 : 0.25; } ph += (90 * Math.exp(-t * 9) + 34) / SR; return Math.tanh((Math.sin(ph * 6.283) * 1.3 * Math.exp(-t * 8) + l.run(noise(), lpk(1500 * Math.exp(-t * 5) + 220)) * 3 * g * Math.exp(-t * 5.5)) * 1.3); }; }],
  boom: [1.3, 3, () => { const l = new LP(), l2 = new LP(); let ph = 0; return (t) => { ph += (120 * Math.exp(-t * 14) + 30) / SR; return Math.tanh((Math.sin(ph * 6.283) * 1.7 * Math.exp(-t * 4.5) + l.run(noise(), lpk(3200 * Math.exp(-t * 7) + 130)) * 3.4 * Math.exp(-t * 3.6) + l2.run(noise(), lpk(90)) * 9 * Math.exp(-t * 2.6)) * 1.25); }; }],
  collapse: [2.2, 2, () => { const l = new LP(), l2 = new LP(); let g = 0, h = 0; return (t) => { if (--h < 0) { h = rand(300, 3000); g = rand(0.2, 1); } const e = Math.min(1, t * 6) * Math.exp(-t * 1.7); return Math.tanh((l.run(noise(), lpk(900 * Math.exp(-t * 1.5) + 160)) * 4 * g + l2.run(noise(), lpk(70)) * 12) * e * 1.3); }; }],
  step: [0.28, 2, () => { const l = new LP(); let ph = 0; return (t) => { ph += (95 * Math.exp(-t * 26) + 38) / SR; return Math.tanh((Math.sin(ph * 6.283) * 1.5 + l.run(noise(), lpk(420)) * 1.5) * Math.exp(-t * 15)); }; }],
  slam: [1.1, 2, () => { const l = new LP(), l2 = new LP(); let ph = 0; return (t) => { ph += (150 * Math.exp(-t * 15) + 28) / SR; return Math.tanh((Math.sin(ph * 6.283) * 2.3 * Math.exp(-t * 4.4) + l.run(noise(), lpk(2000 * Math.exp(-t * 10) + 150)) * 3 * Math.exp(-t * 6) + l2.run(noise(), lpk(60)) * 10 * Math.exp(-t * 3)) * 1.4); }; }],
  swipe: [0.24, 3, () => { let b = 0, l = 0; return (t) => { const f = 700 + 2600 * Math.sin(t / 0.24 * 3.14); const q = 0.35, k = 2 * Math.sin(Math.PI * f / SR); l += k * b; const h = noise() - l - q * b; b += k * h; return b * 0.5 * Math.sin(t / 0.24 * 3.14) ** 1.5; }; }],
  eat: [0.2, 4, (v) => { let ph = 0; const f0 = 280 + v * 40; return (t) => { const g = t < 0.07 ? 1 : t < 0.09 ? 0 : 0.9; ph += (f0 + (t < 0.09 ? t * 4500 : (0.2 - t) * 2600)) / SR; return Math.sin(ph * 6.283) * 0.6 * g * env(t, 0.004, 0.2, 2.4) + noise() * 0.12 * g * Math.exp(-t * 30); }; }],
  gem: [0.16, 1, () => { let a = 0, b = 0; return (t) => { a += 1046 / SR; b += 2093 / SR; return (Math.sin(a * 6.283) * 0.5 + Math.sin(b * 6.283) * 0.3) * env(t, 0.002, 0.14, 5); }; }],
  hurt: [0.4, 2, () => { let ph = 0; const l = new LP(); return (t) => { ph += (340 * Math.exp(-t * 6) + 90) / SR; const s = (ph % 1) * 2 - 1; return l.run(Math.tanh(s * 2 + noise() * 0.5), lpk(1400)) * env(t, 0.004, 0.35, 4) * 1.2; }; }],
  shot: [0.14, 3, () => { let ph = 0; return (t) => { ph += (1300 * Math.exp(-t * 28) + 160) / SR; return (Math.sign(Math.sin(ph * 6.283)) * 0.3 + noise() * 0.35 * Math.exp(-t * 50)) * env(t, 0.001, 0.12, 5); }; }],
  cannon: [0.5, 2, () => { const l = new LP(); let ph = 0; return (t) => { ph += (170 * Math.exp(-t * 20) + 45) / SR; return Math.tanh((Math.sin(ph * 6.283) * 1.4 + l.run(noise(), lpk(1700 * Math.exp(-t * 14) + 200)) * 3) * Math.exp(-t * 9) * 1.4); }; }],
  missile: [0.55, 2, () => { const l = new LP(); return (t) => l.run(noise(), lpk(600 + 2800 * t)) * 1.8 * Math.sin(Math.min(1, t / 0.55) * 3.14) ** 0.7; }],
  zap: [0.32, 3, () => { let ph = 0, f = 900; return (t) => { if (Math.random() < 0.012) f = rand(300, 3800); ph += f / SR; return (Math.sign(Math.sin(ph * 6.283)) * 0.4 + noise() * 0.5) * env(t, 0.001, 0.28, 4) * (Math.random() < 0.9 ? 1 : 0.2); }; }],
  ice: [0.5, 2, () => { const fs = [2100, 2960, 3710, 4870], p = [0, 0, 0, 0]; return (t) => { let s = 0; fs.forEach((f, i) => { p[i] += f / SR; s += Math.sin(p[i] * 6.283) * Math.exp(-t * (7 + i * 3)); }); return s * 0.17 + noise() * 0.14 * Math.exp(-t * 24); }; }],
  splat: [0.34, 2, () => { const l = new LP(); return (t) => l.run(noise(), lpk(500 + 1700 * Math.abs(Math.sin(t * 55)))) * 2.2 * env(t, 0.004, 0.3, 5); }],
  level: [1.0, 1, () => { const N = [523, 659, 784, 1046, 1318]; return (t) => { let s = 0; N.forEach((f, i) => { const u = t - i * 0.065; if (u > 0) s += (Math.sin(u * f * 6.283) + Math.sin(u * f * 12.566) * 0.35) * Math.exp(-u * 5); }); return s * 0.24; }; }],
  burp: [0.75, 2, () => { let ph = 0, l = 0, b = 0; return (t) => { const f = (105 - 45 * t) * (1 + 0.16 * Math.sin(t * 190) + 0.1 * Math.sin(t * 71)); ph += f / SR; const s = ((ph % 1) * 2 - 1) + noise() * 0.25, k = 2 * Math.sin(Math.PI * (430 + 260 * Math.sin(t * 5)) / SR); l += k * b; b += k * (s - l - 0.35 * b); return Math.tanh(l * 2.4) * Math.min(1, t * 30) * Math.min(1, (0.75 - t) * 6) * 0.9; }; }],
  boing: [0.45, 2, () => { let ph = 0; return (t) => { ph += (170 + 420 * Math.sin(Math.min(1, t * 3.2) * 1.57) + 60 * Math.sin(t * 95) * Math.exp(-t * 5)) / SR; return Math.sin(ph * 6.283 + Math.sin(ph * 12.566) * 0.6) * 0.5 * env(t, 0.004, 0.42, 4); }; }],
  slurp: [0.6, 2, () => { let b = 0, l = 0; return (t) => { const k = 2 * Math.sin(Math.PI * (300 + 2200 * (t / 0.6) ** 2 + 120 * Math.sin(t * 170)) / SR); l += k * b; const h = noise() - l - 0.25 * b; b += k * h; return b * 0.4 * Math.sin((t / 0.6) * 3.14); }; }],
  evolve: [2.0, 1, () => { const N = [261, 329, 392, 523, 659, 784, 1046]; return (t) => { let s = 0; N.forEach((f, i) => { const u = t - i * 0.09; if (u > 0) { const v = f * (1 + 0.004 * Math.sin(u * 35)); s += (((u * v) % 1) - 0.5) * 0.5 * Math.exp(-u * 2) + Math.sin(u * v * 6.283) * 0.6 * Math.exp(-u * 1.8); } }); return Math.tanh(s * 0.5); }; }],
  ui: [0.07, 1, () => (t) => Math.sin(t * 880 * 6.283) * 0.4 * env(t, 0.002, 0.06, 5)],
  click: [0.13, 1, () => (t) => (Math.sin(t * 660 * 6.283) + Math.sin(t * 990 * 6.283) * 0.6) * 0.35 * env(t, 0.002, 0.11, 5)],
  buy: [0.5, 1, () => (t) => { const f = t < 0.08 ? 988 : 1318; return (Math.sin(t * f * 6.283) + 0.4 * Math.sin(t * f * 12.566)) * 0.35 * env(t, 0.002, 0.45, 4); }],
  siren: [1.6, 1, () => { let ph = 0; return (t) => { ph += (620 + 260 * Math.sin(t * 7.8)) / SR; return Math.tanh(Math.sin(ph * 6.283) * 1.8) * 0.28 * Math.sin(Math.min(1, t / 1.6) * 3.14) ** 0.4; }; }],
  warn: [0.3, 1, () => (t) => Math.tanh(Math.sin(t * 740 * 6.283) * 2) * 0.3 * (t < 0.1 || (t > 0.15 && t < 0.25) ? 1 : 0)],
  charge: [1.0, 1, () => { let ph = 0; return (t) => { ph += (90 + 900 * t * t) / SR; return (Math.sin(ph * 6.283) * 0.5 + (((ph * 2) % 1) - 0.5) * 0.3 + noise() * 0.12 * t) * Math.min(1, t * 3) * (t > 0.92 ? (1 - t) / 0.08 : 1); }; }],
  beam: [1.0, 1, () => { let a = 0, b = 0; const l = new LP(); return (t) => { a += 82 / SR; b += 123.4 / SR; const w = Math.round(a); return Math.tanh(((a % 1) - 0.5) * 1.2 + ((b % 1) - 0.5) * 0.9 + l.run(noise(), lpk(2600)) * 2.2) * 0.7; }; }],
};
function roar(f0, dur, grit) { // throat-like: FM growl through moving formants
  const n = (dur * SR) | 0, o = new Float32Array(n); let ph = 0, b1 = 0, l1 = 0, b2 = 0, l2 = 0, sub = 0, am = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, u = t / dur; const f = f0 * (0.75 + 0.75 * Math.sin(Math.min(1, u * 1.25) * 3.14) ** 0.8) * (1 + 0.03 * Math.sin(t * 38)); am += (24 + 16 * Math.sin(t * 5)) / SR; ph += (f * (1 + grit * 0.5 * Math.sin(am * 6.283))) / SR; sub += f * 0.5 / SR; let s = ((ph % 1) * 2 - 1) * 0.8 + Math.sin(sub * 6.283) * 0.7 + noise() * 0.5 * grit;
    const e = Math.min(1, t * 12) * Math.min(1, (1 - u) * 3.2); const F1 = 380 + 500 * Math.sin(u * 3.14), F2 = 1000 + 1000 * Math.sin(u * 3.14); let k = 2 * Math.sin(Math.PI * F1 / SR); l1 += k * b1; b1 += k * (s - l1 - 0.3 * b1); k = 2 * Math.sin(Math.PI * F2 / SR); l2 += k * b2; b2 += k * (s - l2 - 0.3 * b2); o[i] = Math.tanh((b1 * 1.1 + b2 * 0.55 + Math.sin(sub * 6.283) * 0.6) * e * 1.3); }
  return o;
}
const VOICE = { rekko: [115, 1.5, 0.9], mochi: [330, 1.1, 0.35], bolder: [75, 1.7, 1], lotl: [260, 1.0, 0.5], nova: [150, 1.5, 0.8], boss: [58, 2.1, 1.1], mecha: [92, 1.8, 1.5] };

const m2f = (m) => 440 * 2 ** ((m - 69) / 12);
// prog: chord roots (midi) + quality; scale degrees for the lead
const SONGS = {
  title: { bpm: 104, prog: [[48, 'maj7'], [45, 'm7'], [53, 'maj7'], [55, 'dom']], lead: [0, 2, 4, 7, 9], style: 'bounce', k: 60 },
  cove: { bpm: 126, prog: [[48, 'maj'], [55, 'maj'], [57, 'm7'], [53, 'maj7']], lead: [0, 2, 4, 7, 9], style: 'bounce', k: 72 },
  blossom: { bpm: 132, prog: [[50, 'm7'], [46, 'maj7'], [48, 'maj'], [45, 'm7']], lead: [0, 3, 5, 7, 10], style: 'drive', k: 74 },
  dunes: { bpm: 122, prog: [[52, 'maj'], [53, 'maj'], [52, 'maj'], [50, 'm7']], lead: [0, 1, 4, 5, 7, 8, 10], style: 'tribal', k: 76 },
  neon: { bpm: 138, prog: [[45, 'm7'], [41, 'maj7'], [48, 'maj'], [43, 'maj']], lead: [0, 3, 5, 7, 10], style: 'synth', k: 69 },
  boss: { bpm: 152, prog: [[40, 'm7'], [40, 'm7'], [43, 'maj'], [42, 'maj']], lead: [0, 2, 3, 7, 8, 11], style: 'boss', k: 64 },
};
const CH = { maj: [0, 4, 7, 12], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dom: [0, 4, 7, 10] };

export class AudioSys {
  constructor(save) { this.s = save; this.buf = {}; this.last = {}; this.intensity = 0; }
  init() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { this.c = new C({ latencyHint: 'interactive' }); } catch { return; }
    const c = this.c; this.master = c.createGain(); const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.18; this.master.connect(comp); comp.connect(c.destination);
    this.sfx = c.createGain(); this.mus = c.createGain(); this.musLP = c.createBiquadFilter(); this.musLP.type = 'lowpass'; this.musLP.frequency.value = 19000; this.duck = c.createGain(); this.mus.connect(this.musLP); this.musLP.connect(this.duck); this.duck.connect(this.master); this.sfx.connect(this.master);
    const ir = c.createBuffer(2, SR * 1.6, SR); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = noise() * (1 - i / d.length) ** 3.2; } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.28; this.rev.connect(rg); rg.connect(this.master);
    this.nb = c.createBuffer(1, SR, SR); const nd = this.nb.getChannelData(0); for (let i = 0; i < SR; i++) nd[i] = noise();
    const jobs = Object.entries(SFX); const step = () => { const t0 = performance.now(); while (jobs.length && performance.now() - t0 < 7) { const [n, [d, v, f]] = jobs.shift(); this.buf[n] = []; for (let k = 0; k < v; k++) { const g = f(k), b = c.createBuffer(1, (d * SR) | 0, SR), o = b.getChannelData(0); for (let i = 0; i < o.length; i++) o[i] = g(i / SR); for (let i = 0; i < 200 && n !== 'beam'; i++) o[o.length - 1 - i] *= i / 200; this.buf[n].push(b); } } if (jobs.length) setTimeout(step, 4); else for (const k in VOICE) { const r = roar(...VOICE[k]), b = c.createBuffer(1, r.length, SR); b.getChannelData(0).set(r); this.buf['roar_' + k] = [b]; } }; step();
    this.apply(); this.timer = setInterval(() => this.tick(), 60);
  }
  apply() { if (!this.c) return; const s = this.s; this.master.gain.value = s.master; this.sfx.gain.value = s.sfx * 0.9; this.mus.gain.value = s.music * 0.5; }
  play(n, { v = 1, r = 1, pan = 0, gap = 0.03, wet = 0 } = {}) {
    const c = this.c, b = this.buf[n]; if (!c || !b?.length || c.state !== 'running') return; const now = c.currentTime; if (now - (this.last[n] || 0) < gap) return; this.last[n] = now;
    const s = c.createBufferSource(); s.buffer = pick(b); s.playbackRate.value = r * rand(0.95, 1.05); const g = c.createGain(); g.gain.value = v; s.connect(g); let o = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -0.8, 0.8); g.connect(p); o = p; } o.connect(this.sfx); if (wet) { const w = c.createGain(); w.gain.value = wet; o.connect(w); w.connect(this.rev); } s.start(); return s;
  }
  note(n, semi, v) { const c = this.c; if (!c || !this.buf[n]) return; const s = c.createBufferSource(); s.buffer = this.buf[n][0]; s.playbackRate.value = 2 ** (semi / 12); const g = c.createGain(); g.gain.value = v; s.connect(g); g.connect(this.sfx); s.start(); }
  loop(on) { const c = this.c; if (!c || !this.buf.beam) return; if (on && !this.bl) { const s = c.createBufferSource(); s.buffer = this.buf.beam[0]; s.loop = true; const g = c.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.75, c.currentTime + 0.08); s.connect(g); g.connect(this.sfx); s.start(); this.bl = { s, g }; } else if (!on && this.bl) { const { s, g } = this.bl; this.bl = null; g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, 0.07); s.stop(c.currentTime + 0.4); } }
  music(name) { if (this.song === name) return; this.song = name; this.step = 0; this.next = 0; this.mel = null; }
  muffle(on) { if (this.c) this.musLP.frequency.setTargetAtTime(on ? 650 : 19000, this.c.currentTime, 0.12); }
  tick() {
    const c = this.c, S = SONGS[this.song]; if (!S || c.state !== 'running' || this.s.music <= 0) return; const st = 60 / S.bpm / 4; if (!this.next || this.next < c.currentTime) this.next = c.currentTime + 0.06;
    while (this.next < c.currentTime + 0.22) { this.beat(S, this.step, this.next + (this.step % 2 ? st * (S.style === 'bounce' ? 0.16 : 0) : 0), st); this.step++; this.next += st; }
  }
  osc(type, f, t, d, v, { a = 0.005, lp = 0, det = 0, to = 0, rev = 0, pan = 0 } = {}) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); o.detune.value = det; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + d); let n = o; if (lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(lp, t); q.frequency.exponentialRampToValueAtTime(Math.max(120, lp * 0.3), t + d); q.Q.value = 3; o.connect(q); n = q; } n.connect(g); let out = g; if (pan) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; } out.connect(this.mus); if (rev) { const w = c.createGain(); w.gain.value = rev * this.s.music; out.connect(w); w.connect(this.rev); } o.start(t); o.stop(t + d + 0.02); }
  hat(t, d, v, hp = 7000) { const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; s.loop = true; f.type = 'highpass'; f.frequency.value = hp; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d); s.connect(f); f.connect(g); g.connect(this.mus); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.02); }
  beat(S, n, t, st) {
    const q = n % 16, bar = (n / 16) | 0, [root, qual] = S.prog[bar % 4], ch = CH[qual], I = this.intensity, sty = S.style, sec = (bar / 8 | 0) % 4;
    const kick = { bounce: [0, 6, 8], drive: [0, 4, 8, 12], tribal: [0, 3, 6, 10, 12], synth: [0, 4, 8, 12], boss: [0, 2, 6, 8, 10, 14] }[sty], sn = { bounce: [4, 12], drive: [4, 12], tribal: [4, 12, 15], synth: [4, 12], boss: [4, 12] }[sty];
    if (kick.includes(q)) { this.osc('sine', 150, t, 0.2, 0.95, { to: 42, a: 0.002 }); }
    if (sn.includes(q)) { this.hat(t, 0.14, 0.34, 1700); this.osc('triangle', 210, t, 0.1, 0.35, { to: 130 }); if (sty === 'tribal') this.osc('sine', 300, t, 0.13, 0.4, { to: 160 }); }
    if (I > 0.2 ? true : q % 2 === 0) this.hat(t, q % 4 === 2 ? 0.11 : 0.03, (q % 4 === 2 ? 0.14 : 0.07) * (0.6 + I * 0.6));
    if (sty === 'tribal' && [2, 5, 7, 11, 14].includes(q)) this.osc('sine', q % 2 ? 380 : 260, t, 0.12, 0.22, { to: 190 });
    const bp = { bounce: [0, 3, 6, 8, 11, 14], drive: [0, 2, 4, 6, 8, 10, 12, 14], tribal: [0, 3, 6, 8, 11, 14], synth: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15], boss: [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14] }[sty];
    if (bp.includes(q)) { const oct = (q === 6 || q === 14) && sty !== 'boss' ? 12 : 0; this.osc(sty === 'bounce' ? 'triangle' : 'sawtooth', m2f(root - 12 + oct + (q === 11 ? 7 : 0)), t, st * 1.7, sty === 'bounce' ? 0.6 : 0.34, { lp: 500 + I * 900 }); }
    const cp = { bounce: [2, 6, 10, 14], drive: [0, 3, 6, 10], tribal: [0, 8], synth: [0], boss: [0, 3, 6] }[sty];
    if (cp.includes(q)) for (let i = 1; i < 4; i++) this.osc(sty === 'bounce' ? 'square' : 'sawtooth', m2f(root + 12 + ch[i]), t, sty === 'synth' ? st * 15 : sty === 'tribal' ? st * 6 : 0.15, sty === 'synth' ? 0.05 : 0.06, { lp: 1700 + I * 1800, det: i * 6 - 9, rev: 0.35, pan: (i - 2) * 0.4 });
    if (I > 0.35 && (sty === 'synth' || sty === 'drive' || sty === 'boss') ) { const a = ch[(q * 3 + bar) % 4] + 24 + (q % 8 > 4 ? 12 : 0); this.osc('square', m2f(root + a), t, 0.09, 0.045, { lp: 3800, pan: q % 2 ? 0.5 : -0.5, rev: 0.3 }); }
    // melody: an 8-bar motif that is re-rolled every section, so stages never loop verbatim
    if (sec !== 3 || I > 0.5) { if (!this.mel || (bar % 16 === 0 && q === 0 && this.melBar !== bar)) { this.melBar = bar; const mk = () => { const r = []; let d = 2 + (Math.random() * 3 | 0); for (let i = 0; i < 16; i++) { if (i % 2 === 0 ? Math.random() < 0.72 : Math.random() < 0.18) { d += pick([-2, -1, -1, 0, 1, 1, 2]); d = clamp(d, -1, S.lead.length + 3); r.push(d); } else r.push(null); } return r; }; const A = mk(), B = mk(), e = [...A]; for (let i = 10; i < 16; i++) e[i] = B[i]; this.mel = [A, B, A, e]; }
      const d = this.mel[bar % 4][q]; if (d !== null) { const L = S.lead.length, m = S.k + S.lead[((d % L) + L) % L] + 12 * Math.floor(d / L); const ty = { bounce: 'triangle', drive: 'square', tribal: 'triangle', synth: 'sawtooth', boss: 'sawtooth' }[sty]; this.osc(ty, m2f(m), t, st * 2.6, ty === 'triangle' ? 0.24 : 0.085, { a: 0.008, lp: ty === 'triangle' ? 0 : 2800, rev: 0.6 }); if (sty === 'bounce') this.osc('sine', m2f(m + 12), t, st * 1.2, 0.09, { rev: 0.5 }); if (I > 0.6) this.osc(ty, m2f(m), t, st * 2.2, 0.04, { det: 11, lp: 2400, pan: 0.4 }); } }
  }
}
