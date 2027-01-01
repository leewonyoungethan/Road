// node tools/package.mjs win32|linux|darwin [arch]  →  release/
import { packager } from '@electron/packager'; import { make } from './build.mjs'; import fs from 'node:fs';
const platform = process.argv[2] || 'win32', arch = process.argv[3] || 'x64'; await make({ entry: 'src/main.js', out: 'dist/index.html', minify: true });
const keep = [/^\/?$/, /^\/package\.json$/, /^\/steam_appid\.txt$/, /^\/electron(\/|$)/, /^\/dist$/, /^\/dist\/index\.html$/, /^\/assets$/, /^\/assets\/icon\.png$/, /^\/assets\/licenses(\/|$)/, /^\/node_modules$/, /^\/node_modules\/steamworks\.js(\/|$)/, /^\/node_modules\/@node-rs(\/|$)/];
const out = await packager({ dir: '.', out: 'release', platform, arch, name: 'OneStroke', appVersion: JSON.parse(fs.readFileSync('package.json')).version, icon: 'assets/icon', overwrite: true, asar: { unpack: '**/*.node' }, prune: false, ignore: p => p && !keep.some(r => r.test(p)), extraResource: ['assets/licenses'] });
console.log(out.join('\n'));
