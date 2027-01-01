// A rough automatic player, used to sanity-check pacing. Runs inside the page.
window.bot = function (budget) {
  const g = DB.game, p = g.pl, T3 = DB.THREE, v = new T3.Vector3(), out = [];
  let tt = 0, trips = 0, lastS = 0, cur = null, curT = 0, lastSpot = null, seen = -1;
  const t0 = performance.now();
  g.ui.relicPick = (t, l, f) => f(l[0]);
  g.ui.shop = () => {};
  g.save = async () => {};
  const face = (q) => {
    v.subVectors(q, p.eye).normalize();
    const u = v.dot(p.up);
    p.pitch = Math.asin(Math.max(-1, Math.min(1, u)));
    v.addScaledVector(p.up, -u);
    if (v.lengthSq() > 1e-4) p.fwd.copy(v).normalize();
  };
  const weight = (u) => g.price(u) * (u.id === 'drill' ? 0.5 : 1);
  const shop = () => {
    for (let k = 0; k < 40; k++) {
      const c = DB.UPS.filter(u => g.up[u.id] < u.max && g.price(u) <= g.money).sort((a, b) => weight(a) - weight(b));
      if (!c.length) break;
      g.buy(c[0]);
    }
  };
  const line = (tag) => `${tag} ${(g.stats.time / 60).toFixed(1)}m trips ${trips} $${g.stats.earned} depth ${(90 - p.pos.length()).toFixed(1)} up ${JSON.stringify(g.up)} ores ${g.stats.ores} deaths ${g.stats.deaths} finale ${g.finale.state} combo ${g.stats.bestCombo} relics ${g.relics.length}`;
  while (performance.now() - t0 < budget && !g.flags.won) {
    const sh = g.roomObj.find(o => o.shrine && !o.done), L = sh ? sh.rm.layer : 5;
    const can = g.strength() / DB.HARD[L] > 0.4;
    if (!p.zeroG && !g.shrineRun && (g.cargoN >= g.cap || g.energy < 12 || g.time - tt > 150)) {
      trips++; tt = g.time; g.stats.time += 22;
      g.goHome();
      p.pos.copy(g.camp.hopper.position).addScaledVector(p.up, 0.5);
      for (let i = 0; i < 400 && (g.cargoN || g.energy < g.maxE - 1); i++) g.frame(1 / 30);
      shop();
      if (lastSpot && g.canWarp()) p.pos.copy(lastSpot);
      else { p.pos.set(0, 90.5, 12); g.stats.time += 8; }
      p.vel.set(0, 0, 0); cur = null;
      continue;
    }
    lastSpot = p.pos.clone();
    if (!cur || curT > 9 || !g.ores.active.has(cur.key)) {
      curT = 0; cur = null;
      let b = 1e9;
      for (const n of g.ores.active.values()) {
        if (n.type === 14 || n.bad) continue;
        const d = Math.hypot(n.x - p.eye.x, n.y - p.eye.y, n.z - p.eye.z), ly = DB.layerAt(Math.hypot(n.x, n.y, n.z));
        if (g.strength() / DB.HARD[ly] < 0.35) continue;
        const s = d - ly * 2.5 + Math.random() * 2;
        if (d < 15 && s < b) { b = s; cur = n; }
      }
    }
    const want = sh && can && trips - lastS >= (L === 0 ? 2 : 3);
    let goal;
    if (g.shrineRun) goal = g.shrineRun.mode === 'fight' && g.actors.list.length ? g.actors.list[0].p : g.shrineRun.p;
    else if (p.zeroG) {
      const live = g.finale.thorns.filter(t => !t.dead);
      goal = live.length ? live[0].p : g.finale.boss.position;
    } else if (want) goal = sh.p;
    else if (!sh || !cur) goal = new T3.Vector3(0, 0, 0.1);
    else goal = new T3.Vector3(cur.x, cur.y, cur.z);
    if (Math.hypot(p.pos.x, p.pos.z) < 11 && p.pos.y > 84) goal = new T3.Vector3(0, 84, 15);
    if (cur && curT > 8.5) cur.bad = true;
    face(goal);
    g.input.k.KeyW = !g.shrineRun && (!p.zeroG || p.pos.distanceTo(goal) > 4);
    g.input.dig = true;
    g.input.k.Space = !p.zeroG && goal.length() > p.pos.length() + 1.5;
    if (g.bs && g.bs.err < 0.06 && g.time > (g.blastCd || 0) + 0.3) g.input.blast = true;
    if (g.use && /깨우기|상자/.test(g.use.s)) {
      g.input.hit.KeyE = true;
      if (/깨우기/.test(g.use.s)) lastS = trips;
    }
    if (g.fever >= 100) g.input.hit.KeyQ = true;
    g.frame(1 / 30);
    curT += 1 / 30;
    const n = g.shrines.reduce((a, b) => a + b, 0);
    if (n !== seen) { seen = n; out.push(line('shrine ' + n)); }
  }
  g.input.dig = false; g.input.k = {};
  out.push(line('end'));
  return out;
};
