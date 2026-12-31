// Builds the desktop apps into release/. usage: node tools/package.mjs [win32|linux|darwin ...]
import { packager } from '@electron/packager'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
execFileSync('node', ['tools/build.mjs'], { stdio: 'inherit' }); const plats = process.argv.slice(2); if (!plats.length) plats.push('win32', 'linux');
const keep = [/^\/package\.json$/, /^\/electron(\/|$)/, /^\/dist(\/|$)/, /^\/store$/, /^\/store\/icon\.png$/, /^\/node_modules$/, /^\/node_modules\/steamworks\.js(\/|$)/];
const plat = { win32: 'win64', linux: 'linux64', darwin: 'osx' };
for (const p of plats) {
  const out = await packager({ dir: '.', name: 'HIGHBEAM', executableName: 'highbeam', platform: p, arch: 'x64', out: 'release', overwrite: true, asar: { unpack: '**/*.{node,dll,so,dylib}' }, prune: false, icon: 'store/icon', appCopyright: 'HIGHBEAM', win32metadata: { FileDescription: 'HIGHBEAM', ProductName: 'HIGHBEAM' }, ignore: (f) => { if (!f) return false; if (!keep.some((r) => r.test(f))) return true; const m = f.match(/steamworks\.js\/dist\/(win64|linux64|osx)/); return !!m && m[1] !== plat[p]; } });
  fs.copyFileSync('THIRD_PARTY.md', out[0] + '/THIRD_PARTY.md'); console.log(out[0]);
}
