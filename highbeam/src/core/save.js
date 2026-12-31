import { CARS, CAR_KEYS, GARAGE, MAP_UNLOCK, ACHIEVEMENTS, EVOS, MAPS } from './data.js';
const KEY = 'highbeam.save.v1';
const fresh = () => ({ v: 1, bolts: 0, earned: 0, runs: 0, wins: 0, kills: 0, bosses: 0, night: 1, nightSel: 1, car: 'dusty', map: 'pine', cars: ['dusty'], paint: {}, garage: {}, best: {}, reach: {}, evos: [], seen: {}, relicsSeen: [], ach: [], daily: {}, tut: 0, set: { lang: null, master: 0.8, music: 0.7, sfx: 0.8, quality: null, bright: 1, shake: 1, flash: 1, numbers: true, ctl: 0, assist: 1, fps: false, keys: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', drift: 'Space' } } });
const merge = (d, s) => { for (const k in s) if (k in d) { if (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k]) && s[k] && typeof s[k] === 'object') { if (k === 'set' || k === 'keys') merge(d[k], s[k]); else d[k] = s[k]; } else if (d[k] === null || typeof d[k] === typeof s[k]) d[k] = s[k]; } return d; };
/** Player progress. Stored in a file by the desktop build and in localStorage in a browser. */
export class Save {
  constructor() { let raw = null; try { raw = globalThis.desktop?.load() ?? localStorage.getItem(KEY); } catch { /* storage blocked: play without saving */ } this.d = fresh(); if (raw) try { merge(this.d, JSON.parse(raw)); } catch { /* damaged save: start over rather than crash */ } }
  write() { const s = JSON.stringify(this.d); try { if (globalThis.desktop) globalThis.desktop.save(s); else localStorage.setItem(KEY, s); } catch { /* same */ } }
  reset() { const set = this.d.set; this.d = fresh(); this.d.set = set; this.write(); }
  mapOpen(id) { const u = MAP_UNLOCK[id]; return !u || (this.d.reach[u[0]] || 0) >= u[1]; }
  cost(k) { const l = this.d.garage[k] || 0; return l >= GARAGE[k].max ? null : Math.round(GARAGE[k].cost * (1 + l * 0.75)); }
  upgrade(k) { const c = this.cost(k); if (c === null || c > this.d.bolts) return false; this.d.bolts -= c; this.d.garage[k] = (this.d.garage[k] || 0) + 1; this.write(); return true; }
  refund() { let n = 0; for (const k in this.d.garage) for (let l = 0; l < this.d.garage[k]; l++) n += Math.round(GARAGE[k].cost * (1 + l * 0.75)); this.d.garage = {}; this.d.bolts += n; this.write(); return n; }
  buyCar(id) { if (this.d.cars.includes(id) || this.d.bolts < CARS[id].cost) return false; this.d.bolts -= CARS[id].cost; this.d.cars.push(id); this.write(); return true; }
  /** Applies a finished run and reports what is new. `first` is false when an endless continuation is banked after its win was already counted. */
  bank(r, prev) {
    const d = this.d, out = { ach: [], maps: [], cars: [], night: 0, record: false }, open = Object.keys(MAPS).filter((m) => this.mapOpen(m));
    const bonus = Math.round((r.kills / 25 + r.bossKills * 45 + (r.won ? 250 : 0)) * (1 + (r.night - 1) * 0.15)); const total = r.bolts + bonus; const pay = total - (prev?.total || 0);
    d.bolts += pay; d.earned += pay; d.kills += r.kills - (prev?.kills || 0); d.bosses += r.bossKills - (prev?.bossKills || 0); if (!prev) d.runs++;
    if (r.won && !prev?.won) { d.wins++; if (!r.daily) { d.best[r.map] = Math.max(d.best[r.map] || 0, r.night); if (r.night === d.night && d.night <= 10) { d.night++; if (d.night <= 10) out.night = d.nightSel = d.night; } } }
    if (r.daily) { out.record = r.kills > (d.daily[r.seed] || 0); d.daily = { [r.seed]: Math.max(d.daily[r.seed] || 0, r.kills) }; }
    else { out.record = r.time > (d.reach[r.map] || 0) && !!d.reach[r.map]; d.reach[r.map] = Math.max(d.reach[r.map] || 0, r.time); }
    for (const e of r.newEvos) if (!d.evos.includes(e) && EVOS[e]) d.evos.push(e);
    out.maps = Object.keys(MAPS).filter((m) => this.mapOpen(m) && !open.includes(m)); out.ach = this.checkAch(r); out.bonus = bonus; out.total = total; this.write(); return out;
  }
  checkAch(r = null) { const got = []; for (const [id, , , f] of ACHIEVEMENTS) if (!this.d.ach.includes(id) && f(this.d, r)) { this.d.ach.push(id); got.push(id); globalThis.desktop?.achievement?.(id); } if (got.length) this.write(); return got; }
}
export { CAR_KEYS };
