// Builds the desktop game: node tools/package.mjs [linux|win32|darwin] [x64|arm64]  ->  release/
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const root = path.resolve(import.meta.dirname, '..'), D = root + '/desktop', [platform = process.platform, arch = 'x64'] = process.argv.slice(2);
execFileSync(process.execPath, [root + '/tools/build.mjs'], { stdio: 'inherit' }); fs.mkdirSync(D + '/game', { recursive: true }); fs.copyFileSync(root + '/dist/index.html', D + '/game/index.html');
if (!fs.existsSync(D + '/node_modules/@electron/packager')) execFileSync('npm', ['install', '--no-audit', '--no-fund'], { cwd: D, stdio: 'inherit', shell: process.platform === 'win32' });
const { packager } = await import(createRequire(D + '/package.json').resolve('@electron/packager'));
const out = await packager({ dir: D, out: root + '/release', name: 'STORMLING', platform, arch, overwrite: true, prune: true, icon: D + '/icon', asar: { unpack: '**/*.{node,dll,so,dylib}' }, appCopyright: '© 2027 STORMLING', win32metadata: { ProductName: 'STORMLING', FileDescription: 'STORMLING' } });
for (const o of out) { fs.copyFileSync(root + '/CREDITS.md', o + '/CREDITS.md'); console.log(o); }
