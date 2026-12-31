#!/bin/sh
# Launches the desktop app twice with a throwaway profile and checks that it starts, renders and keeps its save. usage: tools/desktop-test.sh <electron binary> [app dir]
D=$(mktemp -d); cat > "$D/t.mjs" <<'J'
import { createRequire } from 'node:module'; import fs from 'node:fs';
const { _electron } = createRequire('/opt/node22/lib/node_modules/')('playwright'); const [bin, app, dir, shot] = process.argv.slice(2);
const launch = () => _electron.launch({ executablePath: bin, args: [...(app ? [app] : []), '--windowed', '--no-sandbox', '--user-data-dir=' + dir, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], timeout: 40000 });
for (const n of [1, 2]) { const a = await launch(), p = await a.firstWindow(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.waitForFunction(() => globalThis.__hb?.state === 'title', null, { timeout: 40000 }); const bolts = await p.evaluate(() => __hb.save.d.bolts); console.log('launch', n, 'bolts', bolts, 'bridge', await p.evaluate(() => !!globalThis.desktop), 'errors', errs.length); if (n === 1) { await p.evaluate(() => { __hb.save.d.bolts = 777; __hb.save.write(); }); await p.waitForTimeout(500); if (shot) await p.screenshot({ path: shot }); } else if (bolts !== 777) { console.log('FAIL: save was lost'); process.exitCode = 1; } const done = new Promise((r) => a.on('close', r)); await p.evaluate(() => desktop.quit()).catch(() => {}); await done; }
J
xvfb-run -a node "$D/t.mjs" "$1" "$2" "$D/profile" "$3"; R=$?; ls "$D/profile" | grep save; rm -r "$D"; exit $R
