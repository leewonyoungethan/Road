// 소리: 전부 WebAudio로 합성. 배경은 가야금 느낌의 5음계 뜯는 소리.
(function () {
  let ac, out, mus, on = true, timer, step = 0;
  const init = () => { if (ac) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination); mus = ac.createGain(); mus.connect(out); loop(); };
  const tone = (f, at, d, type = 'triangle', v = .2, to, soft) => { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(soft ? mus : out); o.start(t); o.stop(t + d + .02); };
  const noise = (at, d, v, fr) => { if (!ac) return; const n = ac.sampleRate * d | 0, b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = ac.createBufferSource(), g = ac.createGain(), q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = fr; g.gain.value = v; s.buffer = b; s.connect(q).connect(g).connect(out); s.start(ac.currentTime + at); };
  const S = [146.8, 174.6, 196, 220, 261.6, 293.7, 349.2, 392, 440], MEL = [5, -1, 7, 5, 4, -1, 3, -1, 4, 5, 3, -1, 2, -1, 0, -1, 5, -1, 8, 7, 5, -1, 4, 5, 3, -1, 4, 2, 3, -1, -1, -1];
  function loop() { timer = setInterval(() => { if (!on || document.hidden || ac.state !== 'running') return; const m = MEL[step % 32]; if (m >= 0) { tone(S[m], 0, .9, 'triangle', .07, 0, 1); tone(S[m] * 2, 0, .3, 'sine', .025, 0, 1); } if (step % 8 === 0) tone(S[[0, 2, 1, 3][(step >> 3) % 4]] / 2, 0, 1.4, 'sine', .11, 0, 1); if (step % 4 === 2) noise(0, .04, .05, 3000); step++; }, 270); }
  const times8 = f => { for (let i = 0; i < 8; i++) f(i); };
  const huff = at => { if (!ac) return; const d = .2, n = ac.sampleRate * d | 0, b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * Math.sin(i / n * Math.PI) ** .6; const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); q.type = 'bandpass'; q.Q.value = 1.1; q.frequency.setValueAtTime(700, ac.currentTime + at); q.frequency.exponentialRampToValueAtTime(4200, ac.currentTime + at + d); g.gain.value = 1.5; s.buffer = b; s.connect(q).connect(g).connect(out); s.start(ac.currentTime + at); };
  const F = {
    pick: () => tone(520, 0, .08, 'sine', .15, 700), drop: () => { tone(330, 0, .12, 'triangle', .25, 220); noise(0, .05, .2, 1200); }, off: () => tone(400, 0, .14, 'sine', .15, 180),
    chomp: () => { noise(0, .13, .8, 900); noise(.16, .16, .8, 600); tone(150, .3, .3, 'sine', .4, 60); }, hearts: () => [523, 659, 784].forEach((f, i) => tone(f, i * .08, .35, 'sine', .15)),
    broken: () => [440, 392, 311].forEach((f, i) => tone(f, i * .13, .3, 'triangle', .18)), spark: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * .05, .25, 'sine', .11)),
    boot: () => { noise(0, .2, .8, 500); tone(600, .05, .5, 'square', .06, 90); }, sack: () => [0, .12, .24, .36].forEach(d => { tone(2093, d, .1, 'sine', .1); tone(2637, d, .1, 'sine', .07); }),
    huss: () => [0, .3, .6].forEach(d => { huff(d); tone(95, d + .13, .11, 'sine', .5, 55); }), party: () => times8((i) => { tone(60, i * .22, .12, 'sine', .5, 40); noise(i * .22 + .11, .04, .25, 7000); tone([392, 523, 466, 587][i % 4], i * .22, .12, 'square', .05); }), ko: () => { huff(0); noise(.2, .25, .9, 700); tone(300, .2, .9, 'sawtooth', .1, 1800); },
    win: () => [392, 523, 659, 784, 1047].forEach((f, i) => { tone(f, i * .1, .6, 'triangle', .2); tone(f / 2, i * .1, .6, 'sine', .14); }), find: () => [880, 1319].forEach((f, i) => tone(f, i * .09, .4, 'sine', .14)),
  };
  addEventListener('pointerdown', () => { init(); if (ac && ac.state === 'suspended') ac.resume(); }, true);
  window.Snd = {
    ctx: () => (init(), ac), duck: v => mus && mus.gain.setTargetAtTime(v ? .35 : 1, ac.currentTime, .08),
    clip: b => { if (!on || !ac) return null; if (ac.state === 'suspended') ac.resume(); const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = 2.2; s.buffer = b; s.connect(g).connect(out); s.start(); return s; },
    play: n => on && ac && F[n] && F[n](), toggle: () => (on = !on), get on() { return on; }, set on(v) { on = v; } };
})();
