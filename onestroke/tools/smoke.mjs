import { open } from './h.mjs'; const S = process.env.S; const { b, p, errs } = await open();
const step = (n, dt = 1 / 60) => p.evaluate(([n, dt]) => { __app.manual = true; for (let i = 0; i < n; i++) { __app.skipDraw = i < n - 1; __app.frame(dt); } __app.skipDraw = false; }, [n, dt]); const shot = async n => { await p.evaluate(() => __app.frame(1e-4)); await p.screenshot({ path: `${S}/${n}.jpg`, type: 'jpeg', quality: 85 }); };
await p.waitForTimeout(1900); await shot('s_title');
await p.evaluate(() => { __dev.save.tut = true; __app.auto = __dev.makeBot(1); __app.manual = true; __app.newRun({ seed: 4242 }); }); await step(3); await step(60); await shot('s_start'); await step(200); await shot('s_f1');
// catch a drawing frame
for (let i = 0; i < 200; i++) { await step(2); if (await p.evaluate(() => __app.G.S && __app.G.S.len > 350)) break; } await shot('s_draw'); await step(9); await shot('s_dash'); await step(8); await shot('s_hit');
console.log(await p.evaluate(() => [__app.mode, __app.G.killed, __app.G.foes.length, __app.run.d.hp, __app.G.parts.length])); await b.close(); console.log('errors', errs.length);
