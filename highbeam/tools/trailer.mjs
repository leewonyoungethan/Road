// Films the trailer frame by frame from real game runs driven by the bot, cut to the beat of the game's own music. usage: node tools/trailer.mjs workdir [width height]
import { createRequire } from 'node:module'; import esbuild from 'esbuild'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'); const [dir, W = 1920, H = 1080] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
const FPS = 30, UNIT = 32 * 60 / 148 / 4; // two bars of the music
const bundle = async (e) => (await esbuild.build({ ...e, bundle: true, write: false, format: 'iife', logLevel: 'error' })).outputFiles[0].text;
const js = await bundle({ entryPoints: ['tools/dev-entry.js'] }), ajs = await bundle({ stdin: { contents: `export * from './src/audio/audio.js'`, resolveDir: '.' }, globalName: 'A' }); const font = fs.readFileSync('build/Overpass.ttf.woff2').toString('base64');
const clips = [
  { u: 2, map: 'pine', t0: 5, t: 6, low: 1, int: 0.6, txt: 'The road is only as long as your light.' },
  { u: 1, map: 'pine', t0: 60, t: 25, int: 1.2, seed: 4 }, { u: 1, map: 'pine', t0: 150, t: 20, int: 1.5, seed: 9, txt: 'Your headlights are your weapon.' },
  { u: 1, map: 'desert', car: 'comet', t0: 200, t: 20, until: 'drift', int: 1.8, txt: 'Drift to charge.' }, { u: 1, map: 'desert', car: 'comet', t0: 240, t: 20, until: 'full', int: 2.2, seed: 5, txt: 'Let go.' },
  { u: 1, map: 'pine', t0: 320, t: 25, w: ['tesla', 'mirrorball', 'sparks'], evo: 1, int: 2.5 }, { u: 1, map: 'snow', car: 'beetle', t0: 360, t: 25, w: ['fireflies', 'firetrail', 'sunstrike'], evo: 1, int: 2.5, txt: 'Bolt on anything.' }, { u: 1, map: 'city', car: 'volt', t0: 420, t: 25, w: ['siren', 'speedcam', 'underglow', 'flare'], evo: 1, int: 2.7 },
  { u: 1, map: 'pine', car: 'dusty', t0: 200, t: 5, boss: 'stag', w: ['sparks', 'hazard'], int: 2.7, txt: 'Outrun what lives out there.' }, { u: 1, map: 'desert', car: 'brick', t0: 420, t: 5, boss: 'convoy', w: ['horn', 'flare', 'hazard'], int: 2.8 }, { u: 1, map: 'city', car: 'unit9', t0: 420, t: 5, boss: 'widow', w: ['siren', 'tesla', 'speedcam'], int: 2.8 },
  { u: 1, map: 'snow', car: 'hearse', t0: 640, t: 6, boss: 'eclipse', w: ['mirrorball', 'tesla', 'firetrail', 'sunstrike'], evo: 1, int: 3 }, { u: 2, map: 'pine', car: 'dusty', t0: 640, t: 8, boss: 'eclipse', kill: 1, w: ['mirrorball', 'sparks'], int: 0.8, txt: 'Survive until dawn.' },
  { u: 2, logo: 1, int: 0.6 },
];
let at = 0; for (const c of clips) { c.at = Math.round(at * UNIT * FPS); at += c.u; c.n = Math.round(at * UNIT * FPS) - c.at; }
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const events = []; let next = 0;
const film = async (c, i) => {
  const evf = `${dir}/ev${i}.json`; if (fs.existsSync(evf)) { events.push(...JSON.parse(fs.readFileSync(evf))); return; } // finished clips are kept, so an interrupted run can resume
  const p = await b.newPage({ viewport: { width: +W, height: +H } }); p.on('pageerror', (e) => console.log(i, e.message));
  await p.setContent(`<style>@font-face{font-family:O;font-weight:100 900;src:url(data:font/woff2;base64,${font})}*{margin:0}body{background:#04060a;overflow:hidden;font-family:O}canvas{position:absolute;inset:0}#t{position:absolute;left:0;right:0;bottom:9%;text-align:center;color:#fff;font:700 ${H * 0.052}px O;letter-spacing:-.01em;text-shadow:0 0 ${H * 0.02}px #000,0 0 ${H * 0.006}px #000}#l{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;font:900 ${H * 0.21}px/1 O;letter-spacing:-.045em;color:#fff}#l div b{color:transparent;background:linear-gradient(90deg,#fff8e2 0 25%,#ffd98a 62%,#e59a35 100%);-webkit-background-clip:text;background-clip:text}</style>${c.logo ? '<div id="l"><div>HIGH<b>BEAM</b></div></div>' : '<canvas id="c"></canvas>'}<div id="t">${c.txt || ''}</div>`); await p.evaluate(() => Promise.all([document.fonts.load('900 50px O'), document.fonts.load('700 50px O')]));
  if (!c.logo) { await p.addScriptTag({ content: js }); await p.evaluate(({ o, W, H }) => {
    const s = window.s = new HB.Sim({ seed: o.seed || 7, map: o.map, car: o.car || 'dusty' }), bot = window.bot = new HB.Bot(1), v = window.v = new HB.View(document.getElementById('c')); v.apply({ msaa: 4 }); v.resize(+W, +H); v.begin(s); s.t = o.t0; s.bossIdx = 9;
    for (const w of o.w || []) s.weapons.push({ id: w, lvl: 6, evo: !!o.evo, cd: 0 }); const h = s.weapons.find((w) => w.id === 'headlight'); if (o.t0 > 100) h.lvl = 5; s.recalc();
    window.tick = (draw) => { s.step(1 / 60, bot.think(s, 1 / 60)); s.car.hp = s.car.max; if (!s.bosses.length || o.boss) bot.resolve(s); const ev = s.ev.map((e) => ({ k: e.k ?? e.t, t: e.t, n: e.n, src: e.src, elite: e.elite })); if (draw) { for (const e of s.ev) v.handle(e); v.update(1 / 60, 1 / 60); } s.ev.length = 0; return ev; };
    for (let k = 0; k < o.t * 60; k++) tick(k > o.t * 60 - 90); if (o.boss) { const q = s.spawnBoss(o.boss, s.car.x + 13, s.car.z - 9); if (o.kill) q.hp = 1; for (let k = 0; k < (o.kill ? 1 : 75); k++) tick(true); }
    if (o.until) for (let k = 0; k < 2400 && !(o.until === 'full' ? s.tier() === 3 : s.tier() >= 1); k++) tick(true); if (o.low) { v.menu = 1; v.menuFlick = 1; v.mc = null; v.menuCam = { a: 2.75, r: 9, h: 2.6, ty: 1.2, fov: 44, off: 0 }; for (let k = 0; k < 30; k++) tick(true); }
  }, { o: c, W, H }); }
  const ev = []; for (let f = 0; f < c.n; f++) {
    const r = await p.evaluate(({ f, n, logo, first }) => { const a = Math.min(1, f / 8, (n - 1 - f) / 6 + 0.01); document.getElementById('t').style.opacity = a; if (logo) { document.getElementById('l').style.opacity = Math.min(1, f / 14); document.getElementById('l').style.transform = `scale(${1 + f * 0.0004})`; return []; } if (first) document.getElementById('c').style.opacity = Math.min(1, f / 30); const e = [...tick(true).map((q) => ({ ...q, d: 0 })), ...tick(true).map((q) => ({ ...q, d: 1 / 60 }))]; v.render(); const c = s.car; e.push({ car: { spd: c.spd, boost: c.boost, drift: c.drift, slip: c.slip, hb: c.hb, hbTier: c.hbTier }, id: s.carId }); return e; }, { f, n: c.n, logo: !!c.logo, first: i === 0 });
    for (const e of r) ev.push({ ...e, at: (c.at + f) / FPS + (e.d || 0) }); await p.screenshot({ path: `${dir}/f${String(c.at + f).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 95 });
  }
  fs.writeFileSync(evf, JSON.stringify(ev)); events.push(...ev); console.log('clip', i, 'done', c.n); await p.close();
};
await Promise.all([0, 1, 2, 3].map(async () => { while (next < clips.length) { const i = next++; await film(clips[i], i); } }));
const secs = at * UNIT + 1, p = await b.newPage(); await p.addScriptTag({ content: ajs }); await p.evaluate(() => { window.CARS_SPD = 24; });
const wav = await p.evaluate(async ({ events, clips, secs, FPS }) => {
  const SR = 48000, c = new OfflineAudioContext(2, Math.ceil(secs * SR), SR), a = new A.Audio(c); a.vol.sfx = 0.62; a.vol.music = 0.95; a.setVol(); a.startCar(0); a.play('final', -0.12); a.int = 0; let k = 0;
  for (const q of clips) { const t = q.at / FPS; a.int = q.int; a.mix(t); if (q.kill) a.play('dawn', t + 0.4); a.pump(t + q.n / FPS); k++; }
  const map = new Set(['kill', 'gem', 'hurt', 'ram', 'bump', 'smash', 'tier', 'highbeam', 'boom', 'zap', 'ray', 'ring', 'horn', 'sun', 'camflash', 'bolt2', 'crack', 'slam', 'charge', 'roar', 'boss', 'bossdown', 'truckhorn', 'flash', 'shoot', 'dawn']);
  events.sort((x, y) => x.at - y.at); for (const e of events) { if (e.car) a.carState(e.car, 24, true, e.at); else { const n = map.has(e.t) ? e.t : map.has(e.k) ? e.k : null; if (n) a.sfx(n, e, e.at); } } const end = clips.at(-1).at / FPS; a.carState({ spd: 0, boost: 0, drift: false, slip: 0, hb: 0, hbTier: 0 }, 24, false, end); a.sfx('highbeam', { n: 3 }, end);
  const r = await c.startRendering(), l = r.getChannelData(0), q = r.getChannelData(1), u = new Int16Array(l.length * 2); let pk = 0; for (let i = 0; i < l.length; i++) { const f = Math.min(1, (l.length - i) / SR / 1.5); pk = Math.max(pk, Math.abs(l[i])); u[i * 2] = Math.max(-1, Math.min(1, l[i] * f)) * 32767; u[i * 2 + 1] = Math.max(-1, Math.min(1, q[i] * f)) * 32767; }
  const by = new Uint8Array(u.buffer); let z = ''; for (let i = 0; i < by.length; i += 32768) z += String.fromCharCode(...by.subarray(i, i + 32768)); return { d: btoa(z), pk };
}, { events, clips, secs, FPS });
console.log('audio peak', wav.pk.toFixed(2)); fs.writeFileSync(dir + '/a.raw', Buffer.from(wav.d, 'base64')); await b.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', FPS, '-i', dir + '/f%05d.jpg', '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', dir + '/a.raw', '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', 'store/trailer.mp4'], { stdio: 'inherit' }); console.log('store/trailer.mp4', (fs.statSync('store/trailer.mp4').size / 1e6).toFixed(1) + ' MB');
