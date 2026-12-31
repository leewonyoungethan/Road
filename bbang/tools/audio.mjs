// Renders every track and sound effect offline and reports level, peak and clipping. usage: node tools/audio.mjs [outdir for wav files]
import { createRequire } from 'node:module'; import esbuild from 'esbuild'; import fs from 'node:fs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright'); const out = process.argv[2]; if (out) fs.mkdirSync(out, { recursive: true });
const src = fs.readFileSync('src/audio/audio.js', 'utf8'); const keys = [...new Set([...src.matchAll(/case '(\w+)'/g)].map((m) => m[1]))];
const js = (await esbuild.build({ stdin: { contents: `export * from './src/audio/audio.js'`, resolveDir: '.' }, bundle: true, write: false, format: 'iife', globalName: 'A' })).outputFiles[0].text;
const b = await chromium.launch(); const p = await b.newPage(); await p.addScriptTag({ content: js }); const SR = 44100;
const render = (p, job) => p.evaluate(async ({ track, int, key, n, secs, mix, wav, SR }) => {
  const c = new OfflineAudioContext(2, secs * SR, SR), a = new A.Audio(c); if (track) { a.play(track, 0); a.int = int; a.mix(0); a.pump(secs); }
  if (mix) { a.startCar(0); for (let t = 0; t < secs; t += 0.05) a.carState({ spd: 22, boost: 0, drift: t % 4 > 2, slip: 0.6, hb: 0, hbTier: 0 }, 24, true, t); for (let t = 0; t < secs; t += 0.04) { a.sfx('kill', {}, t); if (Math.random() < 0.5) a.sfx('gem', {}, t); if (Math.random() < 0.15) a.sfx(['boom', 'zap', 'ray', 'bolt2', 'ring'][Math.random() * 5 | 0], {}, t); } a.sfx('highbeam', { n: 3 }, 3); }
  if (key) a.sfx(key, { n: n || 3, elite: false }, 0.05);
  const r = await c.startRendering(), l = r.getChannelData(0), q = r.getChannelData(1); let pk = 0, clip = 0, bad = 0; const W = SR * 0.4 | 0, wins = []; let s = 0; for (let i = 0; i < l.length; i++) { const v = Math.max(Math.abs(l[i]), Math.abs(q[i])); if (v > pk) pk = v; if (v >= 1) clip++; if (!Number.isFinite(v)) bad++; s += (l[i] ** 2 + q[i] ** 2) / 2; if (i % W === W - 1) { wins.push(Math.sqrt(s / W)); s = 0; } }
  let w = null; if (wav) { const u = new Int16Array(l.length * 2); for (let i = 0; i < l.length; i++) { u[i * 2] = Math.max(-1, Math.min(1, l[i])) * 32767; u[i * 2 + 1] = Math.max(-1, Math.min(1, q[i])) * 32767; } const by = new Uint8Array(u.buffer); let z = ''; for (let i = 0; i < by.length; i += 32768) z += String.fromCharCode(...by.subarray(i, i + 32768)); w = btoa(z); }
  const db = (x) => +(20 * Math.log10(x || 1e-9)).toFixed(1); return { peak: db(pk), loud: db(Math.max(...wins)), mean: db(Math.sqrt(wins.reduce((a, x) => a + x * x, 0) / wins.length)), clip, bad, w };
}, { ...job, SR });
const save = (n, r) => { if (!out || !r.w) return; const d = Buffer.from(r.w, 'base64'), h = Buffer.alloc(44); h.write('RIFF'); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); fs.writeFileSync(`${out}/${n}.wav`, Buffer.concat([h, d])); };
const row = (n, r) => console.log(n.padEnd(16), `peak ${r.peak}`.padEnd(12), `loudest ${r.loud}`.padEnd(15), `mean ${r.mean}`.padEnd(12), r.clip ? `CLIP ${r.clip}` : '', r.bad ? `BAD ${r.bad}` : '', r.peak < -50 ? 'SILENT' : '');
const tracks = await p.evaluate(() => Object.keys(A.TRACKS));
const jobs = [...tracks.flatMap((t) => [0.6, 2.5].map((int) => [`${t}-${int}`, { track: t, int, secs: 24, wav: !!out }])), ['busy-fight', { track: tracks[1], int: 2.5, secs: 12, mix: true, wav: !!out }], ...keys.map((k) => [k, { key: k, secs: 2.4 }])];
const res = []; let n = 0; await Promise.all([0, 1, 2, 3].map(async () => { const q = await (await b.newContext()).newPage(); await q.addScriptTag({ content: js }); while (n < jobs.length) { const i = n++; res[i] = await render(q, jobs[i][1]); save(jobs[i][0], res[i]); } }));
jobs.forEach(([k], i) => row(k, res[i]));
await b.close();
