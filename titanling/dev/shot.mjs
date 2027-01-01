import { createRequire } from 'module'; import * as esbuild from 'esbuild'; import fs from 'fs';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const [, , entry, out, w = 1280, h = 720] = process.argv; const r = await esbuild.build({ entryPoints: [entry], bundle: true, write: false, format: 'iife' });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', (m) => console.log(m.text().slice(0, 1500))); p.on('pageerror', (e) => console.log('ERR', e.stack));
await p.setContent('<body></body>'); await p.addScriptTag({ content: r.outputFiles[0].text }); await p.waitForFunction('window.ready', null, { timeout: 90000 }).catch(() => console.log('timeout')); await p.screenshot({ path: out }); await b.close();
