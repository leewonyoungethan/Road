// node tools/build.mjs <win32|linux|darwin> <x64|universal>
import { packager } from '@electron/packager'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('..', import.meta.url)), pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url))), [platform = process.platform, arch = 'x64'] = process.argv.slice(2);
const keep = { win32: 'win64', linux: 'linux64', darwin: 'osx' }[platform];
const out = await packager({ dir, out: dir + 'dist', overwrite: true, platform, arch, name: platform === 'linux' ? 'asterlude' : 'Asterlude', executableName: platform === 'linux' ? 'asterlude' : undefined, appVersion: pkg.version, electronVersion: pkg.devDependencies.electron, icon: dir + 'electron/icon', appBundleId: 'com.asterlude.game', appCategoryType: 'public.app-category.games', asar: { unpack: '**/*.{node,dll,so,dylib}' }, prune: true, win32metadata: { CompanyName: 'Asterlude', FileDescription: 'Asterlude', ProductName: 'Asterlude' },
  ignore: p => /^\/(dist|test|tools|store|\.git)/.test(p) || (/steamworks\.js\/dist\/(win64|linux64|osx)/.test(p) && !p.includes(keep)) });
console.log(out.join('\n'));
