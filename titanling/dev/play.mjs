// node dev/play.mjs <out-prefix> <script.js> [W H] : open the dev build headless and eval a driver script
import { createRequire } from 'module'; import fs from 'fs'; const { chromium } = createRequire(import.meta.url)('playwright');
const [,, out, script, W = 1280, H = 720] = process.argv; const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: +W, height: +H }, hasTouch: !!process.env.TOUCH, isMobile: !!process.env.TOUCH }); const p = await ctx.newPage(); const errs = new Map(); const log = (m) => { const n = (errs.get(m) || 0) + 1; errs.set(m, n); if (n < 3) console.log('!!', m.slice(0, 900)); };
p.on('pageerror', (e) => log(e.stack || e.message)); p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') ? (/GPU stall|GL Driver/.test(m.text()) || log(m.text())) : console.log(m.text()));
if (process.env.LANG2) await p.addInitScript((l) => localStorage.setItem('titanling.v1', JSON.stringify({ set: { lang: l } })), process.env.LANG2);
await p.goto('file://' + process.cwd() + '/' + (process.env.PAGE || 'dist-dev/index.html')); await p.waitForFunction('window.ready', null, { timeout: 90000 });
const shot = async (n) => { await p.waitForTimeout(120); await p.screenshot({ path: `${out}-${n}.png`, timeout: 90000 }); console.log('shot', n); };
const fn = new (Object.getPrototypeOf(async () => {}).constructor)('p', 'shot', fs.readFileSync(script, 'utf8')); await fn(p, shot); await b.close(); if (errs.size) console.log([...errs].map(([m, n]) => n + 'x ' + m.slice(0, 160)).join('\n'));
