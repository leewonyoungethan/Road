import { TAU, clamp, wrap, damp } from './util.js';

export function bossInit(sim, e) { e.st = 'chase'; e.stT = 2.2; e.n = 0; e.vx = 0; e.vz = 0; e.beams = []; e.a = Math.atan2(sim.car.z - e.z, sim.car.x - e.x); }

const go = (e, dx, dz, d, v, dt, turn = 4) => {
  e.vx = damp(e.vx, dx / d * v, turn, dt); e.vz = damp(e.vz, dz / d * v, turn, dt);
  if (v > 0.5) e.a = wrap(e.a + wrap(Math.atan2(e.vz, e.vx) - e.a) * Math.min(1, dt * 7));
};
const set = (e, st, t) => { e.st = st; e.stT = t; };
const pack = (sim, e, k, n, r = 6) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; sim.spawn(k, e.x + Math.cos(a) * r, e.z + Math.sin(a) * r); } };

/** One state machine per boss. e.st = state name, e.stT = time left in it, e.n = free counter. */
export function bossThink(sim, e, dt, dx, dz, d) {
  const c = sim.car, rng = sim.rng, rage = e.hp < e.max * 0.5;
  e.rage = rage; e.stT -= dt; e.t = (e.t || 0) + dt;
  if (d > 48) { const [x, z] = sim.ringPos(true, 34); e.x = x; e.z = z; }
  if (e.stun > 0) e.stun = 0;
  const slow = 1 - e.slow * 0.4;
  switch (e.k) {
    case 'stag':
      if (e.st === 'chase') { go(e, dx, dz, d, e.spd * slow, dt); if (e.stT <= 0) { e.n = rage ? 3 : 2; set(e, 'aim', 0.95); sim.emit('roar', { k: e.k }); } }
      else if (e.st === 'aim') { go(e, dx, dz, d, 0, dt, 8); const a = Math.atan2(dz + c.vz * 0.45, dx + c.vx * 0.45); if (e.stT > 0.25) e.dirA = a; e.a = wrap(e.a + wrap(e.dirA - e.a) * Math.min(1, dt * 14)); if (e.stT <= 0) { set(e, 'charge', 0.95); sim.emit('charge', { x: e.x, z: e.z, big: 1 }); } }
      else if (e.st === 'charge') { e.vx = Math.cos(e.dirA) * 33; e.vz = Math.sin(e.dirA) * 33; if (e.stT <= 0) { if (--e.n > 0) set(e, 'aim', 0.55); else set(e, 'stomp', 0.7); } }
      else if (e.st === 'stomp') {
        go(e, dx, dz, d, 0, dt, 9);
        if (e.stT <= 0) { const n = rage ? 22 : 14; for (let i = 0; i < n; i++) sim.shootFoe(e.x, e.z, i / n * TAU, 10, 13, 0.6, 4, e.k); sim.emit('slam', { x: e.x, z: e.z, r: 6 }); pack(sim, e, 'shade', rage ? 14 : 9); set(e, 'chase', rage ? 2.2 : 3.4); }
      }
      break;
    case 'mother':
      if (e.st === 'chase') { // orbit, shedding spirals of spores
        const s = e.n % 2 ? 1 : -1, tx = -dx / d * 13 + -dz / d * s * 8, tz = -dz / d * 13 + dx / d * s * 8;
        const gx = dx + tx, gz = dz + tz, g = Math.hypot(gx, gz) || 1; go(e, gx, gz, g, Math.min(15, g * 2) * slow, dt, 3);
        e.a = wrap(e.a + wrap(Math.atan2(dz, dx) - e.a) * Math.min(1, dt * 8));
        e.sh = (e.sh || 0) - dt; if (e.sh <= 0) { e.sh = rage ? 0.16 : 0.24; e.sp = (e.sp || 0) + 0.52; for (let i = 0; i < (rage ? 3 : 2); i++) sim.shootFoe(e.x, e.z, e.sp + i / (rage ? 3 : 2) * TAU, 8.5, 10, 0.5, 5, e.k); }
        if (e.stT <= 0) { e.n++; if (e.n % 2) set(e, 'swoopaim', 0.7); else { pack(sim, e, 'moth', rage ? 16 : 11, 4); sim.emit('roar', { k: e.k }); set(e, 'chase', 4.5); } }
      } else if (e.st === 'swoopaim') { go(e, -dx, -dz, d, 5, dt); e.dirA = Math.atan2(dz + c.vz * 0.4, dx + c.vx * 0.4); e.a = e.dirA; if (e.stT <= 0) set(e, 'swoop', 1.1); }
      else { e.vx = Math.cos(e.dirA) * 27; e.vz = Math.sin(e.dirA) * 27; e.sh = (e.sh || 0) - dt; if (e.sh <= 0) { e.sh = 0.16; sim.zones.push({ k: 'dust', foe: 1, x: e.x, z: e.z, r: 4, t: 6, T: 6 }); } if (e.stT <= 0) set(e, 'chase', 4.5); }
      break;
    case 'convoy': { // never stops: a lorry with a wide turning circle
      const want = Math.atan2(dz + c.vz * 0.5, dx + c.vx * 0.5), df = wrap(want - e.a), v = e.spd * (rage ? 1.25 : 1) * slow;
      const boost = Math.abs(df) < 0.25 && d < 26 ? 1.45 : 1;
      e.a = wrap(e.a + clamp(df, -1, 1) * (d < 10 ? 0.45 : 1.75) * dt);
      const sp = damp(Math.hypot(e.vx, e.vz), v * boost, 1.6, dt); e.vx = Math.cos(e.a) * sp; e.vz = Math.sin(e.a) * sp;
      if (boost > 1 && e.stT < 1) { sim.emit('truckhorn', { x: e.x, z: e.z }); e.stT = 4.5; }
      e.sh = (e.sh || 2) - dt; if (e.sh <= 0) { e.sh = rage ? 0.8 : 1.3; const bx = e.x - Math.cos(e.a) * 5, bz = e.z - Math.sin(e.a) * 5; if (e.n++ % 3 === 0) sim.zones.push({ k: 'oil', foe: 1, x: bx, z: bz, r: 3.6, t: 9, T: 9 }); else sim.warn(bx, bz, 4.2, 1.1, 20, e.k); }
      if (rage) { e.s2 = (e.s2 || 3) - dt; if (e.s2 <= 0) { e.s2 = 5; pack(sim, e, 'skitter', 9, 4); } }
      break;
    }
    case 'widow':
      if (e.st === 'chase') {
        go(e, dx, dz, d, e.spd * (rage ? 1.35 : 1) * slow, dt); e.sh = (e.sh || 1) - dt;
        if (e.sh <= 0) { e.sh = rage ? 0.5 : 0.8; const l = 0.75; sim.warn(c.x + c.vx * l + rng.range(-3, 3), c.z + c.vz * l + rng.range(-3, 3), 3, 0.8, 18, e.k); }
        if (e.stT <= 0) { e.n++; set(e, e.n % 2 ? 'web' : 'fan', 0.9); sim.emit('roar', { k: e.k }); }
      } else if (e.st === 'web') { go(e, dx, dz, d, 0, dt); if (e.stT <= 0) { for (let i = 0; i < 6; i++) { const a = rng.f() * TAU, r = rng.range(5, 15); sim.zones.push({ k: 'web', foe: 1, x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, r: 4, t: 8, T: 8 }); } pack(sim, e, 'stalker', rage ? 6 : 4, 8); set(e, 'chase', 4.5); } }
      else { go(e, dx, dz, d, 0, dt); e.a = Math.atan2(dz, dx); if (e.stT <= 0) { e.vol = (e.vol || 0) + 1; for (let i = -4; i <= 4; i++) sim.shootFoe(e.x, e.z, e.a + i * 0.17 + (e.vol % 2) * 0.085, 15, 12, 0.5, 4, e.k); if (e.vol % (rage ? 4 : 3) === 0) set(e, 'chase', 4.5); else e.stT = 0.4; } }
      break;
    case 'eclipse': {
      const ph = e.hp > e.max * 0.66 ? 1 : e.hp > e.max * 0.33 ? 2 : 3;
      if (ph !== e.ph3) { e.ph3 = ph; if (ph > 1) { sim.emit('phase', { k: e.k, n: ph }); sim.bullets.length = 0; set(e, 'chase', 1.6); } }
      if (e.st === 'chase') { go(e, dx, dz, d, (d > 9 ? e.spd * (1 + ph * 0.18) : 0) * slow, dt, 2); if (e.stT <= 0) { e.n++; const m = ph === 1 ? ['rings', 'beams'] : ph === 2 ? ['beams', 'rain', 'rings'] : ['beams', 'pull', 'rings', 'rain']; const k = m[e.n % m.length]; set(e, k, { rings: 3, beams: 5.2, rain: 3.4, pull: 3.6 }[k]); e.sh = 0.3; if (k === 'beams') { const n = ph + 1, a0 = rng.f() * TAU; e.spin = (rng.chance(0.5) ? 1 : -1) * (0.42 + ph * 0.09); for (let i = 0; i < n; i++) e.beams.push({ a: a0 + i / n * TAU, len: 38, warm: 1.1, w: 1 }); } sim.emit('roar', { k: e.k }); } }
      else {
        go(e, dx, dz, d, e.st === 'pull' ? 0 : 1.5, dt, 2); e.sh -= dt;
        if (e.st === 'rings' && e.sh <= 0) { e.sh = 0.75; const n = 18 + ph * 4, gap = Math.atan2(dz, dx) + rng.range(-0.8, 0.8); for (let i = 0; i < n; i++) { const a = i / n * TAU; if (Math.abs(wrap(a - gap)) > 0.3) sim.shootFoe(e.x, e.z, a, 10.5, 15, 0.6, 5, e.k); } }
        if (e.st === 'rain' && e.sh <= 0) { e.sh = 0.2; const a = rng.f() * TAU, r = rng.f() * 13; sim.warn(c.x + c.vx * 0.7 + Math.cos(a) * r, c.z + c.vz * 0.7 + Math.sin(a) * r, 3.2, 0.95, 20, e.k); }
        if (e.st === 'pull') { const f = 15 * dt; c.x += (e.x - c.x) / d * f * 0.55; c.z += (e.z - c.z) / d * f * 0.55; if (e.sh <= 0) { e.sh = 0.42; for (let i = 0; i < 5; i++) sim.shootFoe(e.x, e.z, e.t * 1.7 + i / 5 * TAU, 12, 14, 0.55, 4, e.k); } }
        if (e.stT <= 0) { e.beams.length = 0; if (ph > 1) pack(sim, e, rng.pick(['shade', 'skitter', 'moth']), 8 + ph * 2, 7); set(e, 'chase', ph === 3 ? 1.2 : 2); }
      }
      for (const b of e.beams) { // sweeping blades of darkness
        b.warm -= dt; if (b.warm > 0) continue; b.a += e.spin * dt;
        const al = -(dx * -Math.cos(b.a) + dz * -Math.sin(b.a)), ac = Math.abs(dx * Math.sin(b.a) - dz * Math.cos(b.a));
        if (al > 0 && al < b.len && ac < b.w + 0.7) sim.hurt(17, e.k, c.x, c.z);
      }
      break;
    }
  }
  const s = e.k === 'convoy' || e.st === 'charge' || e.st === 'swoop' ? 1 : slow;
  e.x += e.vx * dt * s; e.z += e.vz * dt * s; e.mv = Math.hypot(e.vx, e.vz);
}
