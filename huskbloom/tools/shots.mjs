// Store screenshots: node tools/shots.mjs [en|ko] [1,2,..]   → steam/screenshots/<lang>/
import { mkdirSync } from 'fs'; import { launch, open, start, at } from './drive.mjs';
const only = process.argv[3]?.split(',').map(Number), langs = process.argv[2] ? [process.argv[2]] : ['en', 'ko'];
const A = [
  ['saemi', () => { const h = __hb; h.isle(0, 5); h.arm(['lance', 'seed'], []); for (const c of ['might', 'area']) h.g.addCharm(c); h.g.t = 62; h.auto(30 * 22, { god: 1 }); }],
  ['yeon', () => { const h = __hb; h.isle(0, 11); h.arm(['fox', 'prism', 'petal'], ['fox']); h.g.addCharm('magnet'); h.g.t = 105; h.auto(30 * 24, { god: 1 }); h.g.ult = h.g.ultNeed; h.want.burst = true; h.auto(15, { god: 1, show: 0 }); h.clean(); }],
  ['beon', () => { const h = __hb; h.isle(1, 7); h.arm(['arc', 'pillar', 'petal'], []); h.g.addCharm('haste'); h.g.t = 70; h.auto(30 * 30, { god: 1 }); }],
  ['saemi', () => { const h = __hb; h.isle(1, 3); h.arm(['lance', 'vine', 'fox'], ['fox']); h.g.t = 100; h.auto(30 * 30, { god: 1 }); h.g.t = 179.9; h.auto(30 * 6, { god: 1 }); h.clean(); }],
  ['dodam', () => { const h = __hb; h.isle(2, 9); h.arm(['seed', 'prism', 'vine'], ['prism']); h.g.addCharm('area'); h.g.t = 90; h.auto(30 * 32, { god: 1 }); h.g.t = 179.9; h.auto(30 * 7, { god: 1 }); h.clean(); }],
  ['saemi', () => { const h = __hb; h.isle(0, 2); h.g.weapons = []; h.g.addWeapon('lance'); h.g.addWeapon('seed'); h.auto(30 * 30, { god: 1 }); h.clean(); h.cards(); }],
];
const b = await launch(); for (const lang of langs) { mkdirSync(at(`steam/screenshots/${lang}`), { recursive: true }); const todo = A.map((_, i) => i).filter((i) => !only || only.includes(i + 1)); await Promise.all([0, 1, 2].map(async () => { while (todo.length) { const i = todo.shift(), p = await open(b, { locale: lang === 'ko' ? 'ko-KR' : 'en-US' }); await start(p, A[i][0]); await p.evaluate(A[i][1]); await p.waitForTimeout(900); if (i === 5) await p.evaluate(() => document.getAnimations().forEach((a) => { try { a.finish(); } catch { a.cancel(); } })); await p.screenshot({ path: at(`steam/screenshots/${lang}/${i + 1}.jpg`), type: 'jpeg', quality: 92, timeout: 90000 }); await p.context().close(); } })); } await b.close();
