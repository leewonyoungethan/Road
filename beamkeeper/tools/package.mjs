// Desktop builds. node tools/package.mjs [win32|darwin|linux ...]   (default: this computer's system)
// Output: release/BEAMKEEPER-<platform>-<arch>/  — upload that folder's contents as the Steam depot.
import { packager } from '@electron/packager';
import { existsSync, readFileSync, cpSync, writeFileSync } from 'fs';
const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), pkg = JSON.parse(readFileSync(root + 'package.json', 'utf8'));
if (!existsSync(root + 'dist/index.html')) throw new Error('Run "npm run build" first.');
const want = process.argv.slice(2); if (!want.length) want.push(process.platform);
const keep = [/^\/package\.json$/, /^\/dist($|\/)/, /^\/electron($|\/)/, /^\/steam$/, /^\/steam\/icon\.png$/, /^\/node_modules$/, /^\/node_modules\/steamworks\.js($|\/)/];
for (const platform of want) {
  const sw = { win32: 'win64', darwin: 'osx', linux: 'linux64' }[platform];
  const out = await packager({
    dir: root, out: root + 'release', overwrite: true, platform, arch: platform === 'darwin' ? 'universal' : 'x64', name: pkg.productName,
    executableName: platform === 'linux' ? 'beamkeeper' : pkg.productName, appVersion: pkg.version, appBundleId: 'com.beamkeeper.game', appCategoryType: 'public.app-category.games', icon: root + 'steam/icon',
    asar: { unpack: '**/node_modules/steamworks.js/dist/**' }, prune: false,
    // only the game, the shell, and this platform's Steam library go in
    ignore: (p) => !!p && (!keep.some((r) => r.test(p)) || /steamworks\.js\/dist\/./.test(p) && !p.includes(`/dist/${sw}`)),
    win32metadata: { CompanyName: pkg.author || pkg.productName, FileDescription: pkg.productName, ProductName: pkg.productName },
  });
  for (const dir of out) { cpSync(root + 'THIRD_PARTY.txt', dir + '/THIRD_PARTY.txt'); console.log('built', dir); }
}
