// Driver for dev/play.mjs: renders one trailer segment as JPEG frames plus a log of sound cues. SEG=0..n OUT=dir
const fs = (await import('fs')).default, seg = +process.env.SEG, out = process.env.OUT; fs.mkdirSync(out, { recursive: true });
const SEGS = [
  { k: 'rekko', stage: 0, warm: 4, n: 120, cap: 'YOU ARE A VERY SMALL KAIJU', lv: 0, calm: 1 }, { k: 'mochi', stage: 1, warm: 14, n: 120, cap: 'EAT THE CITY', lv: 12, calm: 1 },
  { k: 'bolder', stage: 2, warm: 42, n: 120, cap: 'GROW. MUTATE. EVOLVE.', lv: 28 }, { k: 'lotl', stage: 0, warm: 300, until: 'g.boss', n: 120, cap: 'FIGHT GIANT BOSSES', lv: 16, post: 6 },
  { k: 'nova', stage: 3, warm: 50, n: 120, cap: 'BECOME THE DISASTER', lv: 44 }, { k: 'rekko', stage: 3, warm: 300, until: 'g.boss', n: 120, cap: '', lv: 50, post: 7 },
]; const s = SEGS[seg]; const cdp = null;
await p.evaluate((s) => {
  const st = document.createElement('style'); st.textContent = '*,*:before,*:after{animation:none!important;transition:none!important}#call,#toasts,#news,#hint,#banner,#abil kbd{display:none!important}#cap{position:fixed;left:0;right:0;bottom:17%;text-align:center;font:400 4.6em Num;color:#fff;-webkit-text-stroke:.16em #20143a;paint-order:stroke fill}'; document.head.append(st);
  window.__manual = true; const g = dev.g; dev.ui.fade = (f) => f(); dev.R.setQuality('high'); g.ach = () => {}; dev.ui.hide(); dev.ui.h.hud.hidden = false; g.startRun({ kaiju: s.k, stage: s.stage, seed: 31, skipIntro: true }); dev.bot(); g.revives = 99;
  window.cues = []; window.fr = -1; const o = dev.audio.play.bind(dev.audio); dev.audio.play = (n, q) => { if (fr >= 0) cues.push([fr / 30, n, q || {}]); return o(n, q); };
  const pick = () => { if (dev.ui.screen === 'levelup') { const c = dev.ui.lv, sc = (o) => (o.kind === 'evo' ? 100 : 0) + (g.w[o.id] || g.ps[o.id] ? 8 : 0) + (o.kind === 'weapon' ? 5 : 0) + Math.random() * 4, b = c.opts.slice().sort((a, b) => sc(b) - sc(a))[0]; dev.ui.hide(); dev.ui.h.hud.hidden = false; c.cb.pick(b); } };
  window.step = () => { for (let i = 0; i < 2; i++) { if (s.calm) g.p.breath = 0; dev.frame(1 / 60); pick(); } }; for (let i = 0; i < s.lv; i++) g.gainXp(g.need - g.xp + 0.01); g.stXp = 0; const u = s.until && new Function('g', 'return ' + s.until);
  for (let i = 0; i < s.warm * 30; i++) { step(); g.p.hp = Math.max(g.p.hp, g.S.hp * 0.6); if (u && u(g)) break; } for (let i = 0; i < (s.post || 0) * 30; i++) step(); g.p.breath = 100; if (s.cap) { const d = document.createElement('div'); d.id = 'cap'; d.textContent = s.cap; document.getElementById('ui').append(d); }
}, s);
for (let i = 0; i < s.n; i++) { await p.evaluate((i) => { fr = i; step(); dev.draw(); document.getElementById('cap')?.style.setProperty('opacity', Math.min(1, i / 8, (100 - i) / 8)); }, i); await p.screenshot({ path: `${out}/${String(seg * 1000 + i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 }); }
fs.writeFileSync(`${out}/cues${seg}.json`, JSON.stringify(await p.evaluate(() => cues))); console.log('segment', seg, 'done');
