// node pack.mjs win32|linux|darwin : builds the game and wraps it with Electron into release/
import { packager } from '@electron/packager'; import { execFileSync } from 'child_process'; import fs from 'fs'; import path from 'path';
const platform = process.argv[2] || 'win32', stage = 'release/app'; execFileSync(process.execPath, ['build.mjs'], { stdio: 'inherit' });
fs.rmSync(stage, { recursive: true, force: true }); fs.mkdirSync(stage + '/game', { recursive: true });
for (const f of ['main.cjs', 'preload.cjs', 'steam.json', 'icon.png']) fs.copyFileSync('desktop/' + f, `${stage}/${f}`);
for (const f of ['index.html', 'game.js', 'game.css']) fs.copyFileSync('dist/' + f, `${stage}/game/${f}`);
fs.copyFileSync('THIRD_PARTY.md', stage + '/THIRD_PARTY.md');
const pkg = JSON.parse(fs.readFileSync('package.json')); fs.writeFileSync(stage + '/package.json', JSON.stringify({ name: 'titanling', productName: 'Titanling', version: pkg.version, main: 'main.cjs' }));
const os = { win32: 'win64', linux: 'linux64', darwin: 'osx' }[platform], sw = 'node_modules/steamworks.js'; // only ship the native library for this platform
if (fs.existsSync(sw)) { const d = `${stage}/node_modules/steamworks.js`; fs.mkdirSync(d + '/dist', { recursive: true }); for (const f of ['index.js', 'package.json', 'LICENSE']) fs.copyFileSync(`${sw}/${f}`, `${d}/${f}`); fs.cpSync(`${sw}/dist/${os}`, `${d}/dist/${os}`, { recursive: true }); }
const out = await packager({ dir: stage, out: 'release', name: 'Titanling', platform, arch: 'x64', overwrite: true, prune: false, asar: { unpack: '**/*.{node,dll,so,dylib}' }, icon: 'desktop/icon', appCopyright: 'Titanling', electronVersion: JSON.parse(fs.readFileSync('node_modules/electron/package.json')).version });
for (const d of out) { const L = path.join(d, 'locales'); if (fs.existsSync(L)) for (const f of fs.readdirSync(L)) if (!/^(en-US|ko)\.pak$/.test(f)) fs.rmSync(path.join(L, f)); console.log('packed', d); }
