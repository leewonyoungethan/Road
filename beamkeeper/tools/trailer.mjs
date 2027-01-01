// Gameplay trailer, rendered frame by frame so a slow machine still gives smooth video.
// node tools/trailer.mjs [en|ko] [scene,scene]   needs ffmpeg and tools/screens.mjs run once (it caches the runs).
// Writes steam/trailer/beamkeeper_<lang>.mp4 once every scene exists in release/trailer/.
import { createRequire } from 'module';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'fs';
import { spawn, execFileSync } from 'child_process';
import { tmpdir } from 'os';
const { chromium } = createRequire(process.env.PW_FROM || '/opt/x.js')('playwright');
const at = (p) => new URL('../' + p, import.meta.url).pathname, lang = process.argv[2] || 'en', only = process.argv[3]?.split(',');
const FPS = 30, W = 1920, H = 1080, dir = at(`release/trailer/${lang}/`); mkdirSync(dir, { recursive: true }); mkdirSync(at('steam/trailer'), { recursive: true });
const saves = JSON.parse(readFileSync(tmpdir() + '/beamkeeper-saves.json', 'utf8')), ko = lang === 'ko';
// name, seconds, caption, saved night (0 = title), seconds already played, omen
const SCENES = [
  ['a_title', 5, ['One lighthouse. One beam.', '등대 하나, 빛 한 줄기.'], 0],
  ['b_first', 5, ['Bend it.', '꺾고,'], 1, 9],
  ['c_kraken', 5.5, ['Split it.', '쪼개고,'], 5, 14],
  ['d_build', 5, ['Build your web of light at dawn.', '새벽마다 빛의 그물을 짜라.'], 12],
  ['e_swarm', 4, ['', ''], 8, 17, 'swarm'],
  ['f_leviathan', 5, ['Hold back the deep.', '심연을 막아라.'], 10, 17],
  ['g_storm', 5, ['', ''], 14, 20, 'storm'],
  ['h_eye', 5, ['Fifteen nights.', '열다섯 번의 밤.'], 15, 11],
  ['i_end', 5, null, -1],
];
const fonts = readFileSync(at('src/ui/fonts.css'), 'utf8');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function scene([name, secs, cap, night, pre, omen]) {
  const c = await b.newContext({ viewport: { width: W, height: H }, locale: ko ? 'ko-KR' : 'en-US' }), p = await c.newPage(); p.setDefaultTimeout(120000); p.on('pageerror', (e) => console.log('ERR', name, e.message));
  const N = Math.round(secs * FPS), ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', FPS, '-i', '-', '-vf', `fade=in:0:10,fade=out:${N - 10}:10`, '-c:v', 'libx264', '-crf', '17', '-preset', 'fast', '-pix_fmt', 'yuv420p', dir + name + '.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((r) => ff.on('close', r));
  if (night === -1) {
    await p.setContent(`<style>${fonts}*{margin:0}body{background:#040a12;overflow:hidden;height:100vh;display:grid;place-items:center;font-family:Cinzel}
      .bg{position:absolute;inset:0;background:url(data:image/png;base64,${readFileSync(at('release/art/wide.png')).toString('base64')}) center/cover}.k{position:absolute;inset:0;background:radial-gradient(closest-side,rgba(3,8,16,.72),rgba(3,8,16,.3))}
      .m{position:relative;text-align:center;font-weight:700;font-size:170px;letter-spacing:.045em;line-height:1}.m b{background:linear-gradient(180deg,#fffaf0 20%,#ffd890 62%,#e79a45);-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 4px 4px #000c) drop-shadow(0 0 36px rgba(255,176,84,.6))}
      .m i{display:block;height:7px;margin:26px auto 30px;background:linear-gradient(90deg,transparent,#ff4a3c,#ffb040,#5cff93,#45c4ff,#b07bff,transparent)}.m p{font:400 42px 'Gowun Batang';letter-spacing:0;color:#f6e8c8;text-shadow:0 2px 8px #000}</style>
      <div class="bg"></div><div class="k"></div><div class="m"><b>BEAMKEEPER</b><i></i><p>${ko ? '빛지기 · 등대 로그라이트' : 'A lighthouse roguelite'}</p></div>`);
    await p.evaluate(() => document.fonts.ready);
    for (let i = 0; i < N; i++) { await p.evaluate((q) => { document.querySelector('.bg').style.transform = `scale(${1.02 + q * 0.07})`; document.querySelector('.m i').style.width = Math.min(100, q * 260) + '%'; }, i / N); ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 93 })); }
  } else {
    // Virtual clock: the page only moves when told to.
    await p.addInitScript(() => {
      let now = 1000, q = [], id = 0; window.__go = false; const raf = window.requestAnimationFrame.bind(window), real = performance.now.bind(performance);
      performance.now = () => (window.__go ? now : real()); window.requestAnimationFrame = (f) => (window.__go ? (q.push(f), ++id) : raf((t) => (window.__go ? q.push(f) : f(t))));
      window.__freeze = () => { now = real(); window.__go = true; return new Promise((r) => raf(() => raf(r))); };
      window.__tick = (ms) => { now += ms; const l = q; q = []; for (const f of l) f(now); };
    });
    const url = new URL('../dist/index.html', import.meta.url).href; await p.goto(url); await p.waitForFunction('window.__bk');
    await p.evaluate((run) => {
      const S = window.__bk.S; S.run = run; S.meta.best = 1; S.set.manualq = 1; for (const t of ['story', 'h_aim', 'h_mirror', 'h_focus', 'h_flare', 'h_buy', 'h_preview', 'h_rotate', 'h_ship']) S.meta.tips[t] = 1;
      localStorage.setItem('beamkeeper.v1', JSON.stringify(S));
    }, saves[night] || null);
    await p.reload(); await p.waitForFunction('window.__bk'); await p.evaluate('window.__noBlur=true');
    await p.addStyleTag({ content: `.cap{position:fixed;left:0;right:0;bottom:15%;text-align:center;font:700 64px Cinzel,'Gowun Batang';color:#fff3d6;text-shadow:0 2px 6px #000,0 0 30px #000,0 0 60px #000c;z-index:99;pointer-events:none;opacity:0}.cap.hi{bottom:auto;top:54%}` });
    await p.evaluate(([t, n]) => { const d = document.createElement('div'); d.className = 'cap' + (n === 12 ? ' hi' : ''); d.textContent = t; document.body.append(d); }, [cap[ko ? 1 : 0], night]);
    if (night === 0) await p.evaluate(() => { document.querySelector('#title').style.visibility = 'hidden'; });
    else {
      if (night === 1) await p.evaluate(() => window.__bk.begin({ seed: 5, keeper: 'haru', tide: 0 })); else await p.click('[data-a=cont]');
      await p.waitForTimeout(2500);
      if (night > 1 && night !== 12) await p.click('[data-a=start]');
    }
    await p.evaluate(([night, pre, omen]) => {
      const k = window.__bk, v = k.world, segs = [], lit = [];
      const hit = (s, e) => { const ox = e.x - s.x, oz = e.z - s.z, t = ox * s.dx + oz * s.dz; return t > 0 && t < s.L && Math.abs(ox * s.dz - oz * s.dx) < s.w + e.r; };
      const best = (show) => { const g = k.g; let bs = -1, b = 0; for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2; g.trace(a, false, segs, lit); let s = Math.min(segs.length, 30) * show; for (const e of g.enemies) for (const q of segs) if (hit(q, e)) s += (e.boss ? 4 : 1) / (3 + Math.hypot(e.x, e.z)); if (s > bs) { bs = s; b = a; } } return b; };
      const care = () => { const g = k.g; g.hp = Math.max(g.hp, g.maxHp * 0.7); if (g.boss) g.boss.hp = Math.max(g.boss.hp, g.boss.max * 0.3); };
      let aim = 0.5, want = 0.5;
      if (night && night !== 12) {
        const g = k.g; if (omen) { g.phase = 'build'; g.startNight(omen); }
        for (let i = 0; i < pre * 30; i++) { if (i % 10 === 0) aim = best(0.01); care(); g.step(1 / 30, { aim, focus: false }); g.events.length = 0; }
        want = aim; v.dawn = v.build = v.hurt = v.shake = 0; document.querySelector('#banner').innerHTML = '';
      }
      window.__drive = (i, n) => {
        const t = i / n, c = document.querySelector('.cap'); c.style.opacity = Math.max(0, Math.min(1, (t - 0.08) * 9, (0.95 - t) * 9));
        if (night === 12) { const a = 0.9 + t * 2.1, q = v.project(Math.cos(a) * 7, 0.5, Math.sin(a) * 7); k.mouse.x = q[0]; k.mouse.y = q[1]; }
        else if (night) {
          if (i % 12 === 0) want = best(night < 6 ? 0.3 : 0.06); care(); v.hurt *= 0.5; let d = ((want - aim + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; aim += Math.max(-0.07, Math.min(0.07, d * 0.16));
          const q = v.project(Math.cos(aim) * 12, 0.5, Math.sin(aim) * 12); k.mouse.x = q[0]; k.mouse.y = q[1];
        }
        window.__tick(1000 / 30);
      };
    }, [night, pre || 0, omen]);
    await p.evaluate(() => window.__freeze());
    for (let i = 0; i < 8; i++) await p.evaluate(() => window.__drive(0, 1));
    for (let i = 0; i < N; i++) { await p.evaluate(([i, n]) => window.__drive(i, n), [i, N]); ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 93 })); }
  }
  ff.stdin.end(); await done; await c.close(); console.log('done', name);
}
// The synthesised score, recorded in real time at a tiny window size.
async function music() {
  const c = await b.newContext({ viewport: { width: 320, height: 180 } }), p = await c.newPage(); p.on('pageerror', (e) => console.log('ERR music', e.message));
  await p.addInitScript(() => {
    const conn = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...r) { if (d === this.context.destination && !(this.context instanceof OfflineAudioContext)) { const s = (this.context.__rec ||= this.context.createMediaStreamDestination()); window.__rec = s.stream; conn.call(this, s); } return conn.call(this, d, ...r); };
  });
  await p.goto(new URL('../dist/index.html', import.meta.url).href); await p.waitForFunction('window.__bk'); await p.evaluate('window.__noBlur=true');
  const secs = SCENES.reduce((n, s) => n + s[1], 0) + 1;
  const data = await p.evaluate(async ([saves, secs]) => {
    const k = window.__bk; k.S.meta.tips.story = 1; k.S.set.quality = 0; k.world.quality(0); k.audio.setVol({ master: 1, music: 1, sfx: 0.45 }); k.begin({ seed: 5, keeper: 'haru', tide: 0 });
    const keep = setInterval(() => { k.g.hp = k.g.maxHp; }, 200); await new Promise((r) => setTimeout(r, 1500));
    const rec = new MediaRecorder(window.__rec, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000 }), out = []; rec.ondataavailable = (e) => out.push(e.data); rec.start();
    setTimeout(() => { k.audio.boss = true; }, secs * 420); await new Promise((r) => setTimeout(r, secs * 1000)); const end = new Promise((r) => (rec.onstop = r)); rec.stop(); await end; clearInterval(keep);
    return new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(new Blob(out)); });
  }, [null, secs]);
  writeFileSync(at('release/trailer/music.webm'), Buffer.from(data, 'base64')); await c.close(); console.log('done music');
}
if (only?.includes('music') || (!only && !existsSync(at('release/trailer/music.webm')))) await music();
const todo = SCENES.filter((s) => !only || only.includes(s[0]) || only.includes(s[0][0])); let next = 0;
await Promise.all([0, 1, 2].map(async () => { while (next < todo.length) await scene(todo[next++]); })); await b.close();
if (SCENES.every((s) => existsSync(dir + s[0] + '.mp4')) && existsSync(at('release/trailer/music.webm'))) {
  const secs = SCENES.reduce((n, s) => n + s[1], 0), list = dir + 'list.txt'; writeFileSync(list, SCENES.map((s) => `file '${s[0]}.mp4'`).join('\n'));
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-i', at('release/trailer/music.webm'), '-t', String(secs), '-af', `loudnorm=I=-16:TP=-1.5,afade=in:0:d=1,afade=out:st=${secs - 2.5}:d=2.5`, '-c:v', 'libx264', '-crf', '23', '-preset', 'medium', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', at(`steam/trailer/beamkeeper_${lang}.mp4`)], { stdio: 'inherit' });
  console.log(`steam/trailer/beamkeeper_${lang}.mp4`);
}
