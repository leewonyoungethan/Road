// node town/test.js : 모범 답안 검증 + 더 짧은 풀이 탐색
require('./engine.js'); require('./levels.js');
const { run, SCENES } = Town; let bad = 0;
const perms = (ids, n) => n ? perms(ids, n - 1).flatMap(p => [...ids.filter(i => !p.includes(i)), null].map(i => [...p, i])) : [[]];
for (const l of Levels.all) {
  const r = run(l.ch, l.s), ok = Levels.check(l, r, l.s) && l.s.length <= l.n && l.s.every(p => l.sc.includes(p.scene) && p.who.length === SCENES[p.scene].slots);
  const moves = l.sc.flatMap(sc => perms(l.ch, SCENES[sc].slots).filter(w => w.filter(Boolean).length >= Math.min(2, SCENES[sc].slots)).map(who => ({ scene: sc, who })));
  let front = [[]], min = 0, seen = new Set(), t0 = Date.now();
  for (let d = 1; d <= l.n && !min && front.length < 40000; d++) {
    const nx = []; for (const f of front) { for (const m of moves) { const p = [...f, m], q = run(l.ch, p); if (Levels.check(l, q, p)) { min = d; break; } const k = JSON.stringify([q.end, [...new Set(q.evs.map(e => e.t + e.a + e.b + e.face))].sort()]); if (!seen.has(k)) { seen.add(k); nx.push(p); } } if (min || Date.now() - t0 > 4000) break; } front = nx;
  }
  if (!ok || (min && min > l.n)) bad++;
  console.log(ok ? 'OK ' : 'BAD', l.id, l.t, `칸 ${l.n} 답 ${l.s.length} 최단 ${min || '?'}`, ok ? '' : JSON.stringify(r.evs));
  if (process.argv[2]) r.out.forEach(o => console.log('     ', o.cap));
}
process.exit(bad ? 1 : 0);
