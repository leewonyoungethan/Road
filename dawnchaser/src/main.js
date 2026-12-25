import { Run, KMH } from './sim/game.js';
import { CARS, GARAGE, garageCost, LEGS, BOSSES } from './sim/data.js';
import { botInput, botChoose } from './sim/bot.js';
import { View } from './render/view.js'; import { Audio } from './audio.js'; import { UI } from './ui.js'; import { Input, keyName, DEFAULT_KEYS } from './input.js';
import { load, store, defaults } from './save.js'; import { t, tx, setLang } from './i18n.js';

class App {
  constructor() {
    this.save = load(); setLang(this.save.set.lang); this.input = new Input(document.querySelector('#gl')); if (this.save.set.keys) this.input.keys = { ...structuredClone(DEFAULT_KEYS), ...this.save.set.keys }; this.audio = new Audio(); this.view = new View(document.querySelector('#gl')); this.ui = new UI(this); this.input.onUi = (c, rep) => this.key(c, rep); this.input.onTouch = v => document.body.classList.toggle('touch', v); this.applySet(); this.look = this.save.car; for (const id in this.save.ach) window.desktop?.achieve(id); // unlocks earned while Steam was away
    addEventListener('resize', () => { this.view.resize(); if (this.mode === 'play' || this.paused) this.hud(); }); const wake = () => this.audio.start(); addEventListener('pointerdown', wake); addEventListener('keydown', wake); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); this.audio.c?.suspend(); } else this.audio.c?.resume(); }); addEventListener('blur', () => this.pause());
    const hold = (id, on, off) => { const b = document.querySelector(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); on(); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, () => off?.()); }; hold('#tNitro', () => this.input.touch.nitro = true, () => this.input.touch.nitro = false); hold('#tDash', () => this.input.dashEdge = true); hold('#tPause', () => this.pause());
    window.AudioEngine = Audio; this.home(); this.last = performance.now(); this.fps = 60; const loop = n => { requestAnimationFrame(loop); this.frame(Math.min(.1, (n - this.last) / 1000)); this.last = n; }; if (!window.__manual) requestAnimationFrame(loop);
  }
  today() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
  persist() { store(this.save); }
  applySet() { const s = this.save.set; this.audio.setVol({ master: s.master, music: s.music, sfx: s.sfx }); const o = this.view.opt, q = o.quality !== s.quality; o.shake = s.shake; o.flash = s.flash; o.mirror = !!s.mirror; o.quality = s.quality; if (q) this.view.resize(); }
  dress(mode) { this.mode = mode; this.input.dashEdge = false; document.body.className = (mode === 'play' ? 'play ' : '') + (this.input.isTouch ? 'touch' : ''); document.querySelector('#tNitro').textContent = t('kNitro'); document.querySelector('#tDash').textContent = t('kDash'); document.body.style.cursor = mode === 'play' && !this.paused ? 'none' : ''; }
  // ------------------------------------------------------------ flow
  backdrop(car) { const r = new Run({ seed: 7, car }); r.p.v = r.refV = 50; r.p.x = 2; r.drain(); this.demo = r; this.view.start(r); this.view.menuDawn = undefined; }
  home() { this.run = null; this.paused = false; this.ui.hud.innerHTML = ''; this.ui.g.clearRect(0, 0, 9999, 9999); this.dress('menu'); this.backdrop(this.save.car); this.view.menuDawn = .57; this.audio.song = 0; this.audio.level = 0; this.audio.boss = false; this.audio.muffle(false); this.ui.title(); }
  play(daily) { const s = this.save; if (s.run) { const old = Run.load(s.run); if (old) { this.run = old; this.finish(1); } s.run = null; } let seed = Math.random() * 1e9 | 0; if (daily) { seed = 0; for (const c of this.today()) seed = seed * 31 + c.charCodeAt(0) | 0; seed = Math.abs(seed); } const r = new Run({ seed, car: s.car, garage: { ...s.garage }, midnight: s.mid, daily: !!daily }); r.day = this.today(); this.start(r); }
  cont() { const r = Run.load(this.save.run); if (!r) { this.save.run = null; this.persist(); return this.ui.title(); } this.start(r); this.audio.song = r.leg % 5; this.ask(); }
  start(run) { this.run = run; this.demo = null; run.paid ||= 0; run.paidKills ||= 0; this.asked = null; this.wait = 0; this.view.menuDawn = undefined; this.view.start(run); this.paused = false; this.dress('play'); this.ui.clear(); this.hud(); this.hintT = 0; this.hintI = this.save.hints ? 99 : 0; this.audio.muffle(false); this.handle(run.drain()); }
  hud() { const m = this.view.mirrorCss; this.ui.buildHud({ ...m, on: this.view.opt.mirror }); }
  pause(force) { if (this.mode !== 'play' || this.paused || !this.run || this.run.pending && !force) return; this.paused = true; this.ui.sure = 0; this.ui.pause(); this.audio.muffle(true); document.body.style.cursor = ''; }
  resume() { this.paused = false; this.ui.clear(); this.audio.muffle(false); this.dress('play'); if (this.run.pending) this.asked = null; else this.view.slowT = .8; } // eases back in
  // opens the screen for whatever the simulation is waiting on
  ask() {
    const r = this.run, k = r.pending?.type; this.asked = r.pending; this.lock = performance.now() + ({ level: 300, chest: 450, stop: 650 }[k] || 0); if (!k) { this.ui.clear(); this.audio.muffle(false); this.dress('play'); return; } document.body.style.cursor = ''; if (k === 'level') { this.audio.muffle(true); this.ui.level(r); } else if (k === 'chest') { this.audio.muffle(true); this.ui.chest(r); } else if (k === 'stop') { this.dress('stop'); this.ui.hud.innerHTML = ''; this.audio.level = 0; this.audio.boss = false; this.keep(); this.ui.stop(r); }
    else if (k === 'dead' || k === 'win') { this.dress(k); this.wait = k === 'win' ? 3.2 : 1.9; this.ui.clear(); if (k === 'win') { this.audio.song = 5; this.audio.level = 2; this.audio.boss = false; } else { this.audio.level = 0; this.audio.boss = false; } }
  }
  keep() { this.save.run = this.run.save(); this.persist(); }
  finish(quit) { // results and payout; safe to call more than once per run (endless continues)
    const r = this.run, s = this.save, sp = r.sparks() - (r.paid || 0); r.paid = r.sparks(); s.sparks += sp; s.stats.kills += r.kills - (r.paidKills || 0); r.paidKills = r.kills; s.run = null; if (!r.counted) { r.counted = 1; s.stats.runs++; } if (r.won && !r.wonCounted) { r.wonCounted = 1; s.stats.wins++; if (r.mid >= s.maxMid && s.maxMid < 10) s.maxMid = r.mid + 1; } s.hints = 1; if (s.stats.kills >= 50000) this.achieve('KILL_50K'); const best = r.score > s.stats.score; s.stats.score = Math.max(s.stats.score, Math.floor(r.score)); s.stats.dist = Math.max(s.stats.dist, r.p.z); if (r.daily) { if (!quit) this.achieve('DAILY'); const d = r.day || this.today(); if (s.daily.day !== d || s.daily.score < r.score) s.daily = { day: d, score: Math.floor(r.score) }; } this.persist(); return { sparks: sp, best };
  }
  achieve(id) { if (this.save.ach[id]) return; this.save.ach[id] = 1; this.ui.toast(id); this.audio.fx('ach'); window.desktop?.achieve(id); if (id === 'BOSS_1') this.save.cars.hearse = 1; if (Object.keys(CARS).every(c => this.save.cars[c])) { if (!this.save.ach.ALL_CARS) this.achieve('ALL_CARS'); } this.persist(); }
  key(c, rep) {
    const K = this.input.keys, esc = c === 'Start' || K.pause.includes(c) || c === 'Escape' && !Object.values(K).flat().includes(c);
    if (this.mode === 'play' && !this.paused && (!this.run.pending || esc)) { if (esc && !rep) this.pause(1); return; }
    if (this.paused && (esc || c === 'Back')) { if (this.setOpen) this.action('closeset'); else this.resume(); return; }
    if (!this.paused && this.run?.pending?.type === 'level') { if (/^Digit[1-4]$/.test(c)) return this.action('pick', c.slice(5) - 1); if (c === 'KeyR') return this.action('reroll'); if (c === 'KeyX') { const f = this.ui.cur; if (f?.dataset.a === 'pick') this.action('ban', f.dataset.v); return; } }
    if (c === 'Back' || c === 'Escape' || c === 'Start') { if (this.setOpen) return this.action('closeset'); if (this.mode === 'garage' || this.mode === 'menu' && !this.ui.ui.querySelector('.title')) return this.home(); return; } this.ui.nav(c);
  }
  action(a, v) {
    const r = this.run, s = this.save, u = this.ui, A = this.audio; A.start(); if (performance.now() < (this.lock || 0)) return; this.input.capture = null; const ok = b => { A.fx(b ? 'pick' : 'deny'); return b; };
    switch (a) {
      case 'cont': A.fx('pick'); return this.cont(); case 'play': case 'daily': A.fx('pick'); if (s.run && u.fresh !== a) { u.fresh = a; return u.title('[data-a=' + a + ']'); } return this.play(a === 'daily'); case 'leave': A.fx('ui'); this.keep(); return this.home(); case 'again': A.fx('pick'); return this.play(r?.daily); case 'home': A.fx('ui'); return this.home(); case 'quit': return window.desktop?.quit();
      case 'mid': s.mid = Math.max(0, Math.min(s.maxMid, s.mid + +v)); this.persist(); A.fx('ui'); u.title(); return u.focus(u.ui.querySelector(`[data-a=mid][data-v="${v}"]`));
      case 'garage': A.fx('pick'); this.look = s.car; this.run = null; u.hud.innerHTML = ''; this.dress('garage'); this.backdrop(this.look); this.view.menuDawn = .57; A.song = 0; A.level = 0; A.muffle(false); return u.garage('cars'); case 'tab': A.fx('ui'); return u.garage(v); case 'look': A.fx('ui'); this.look = v; this.backdrop(v); this.view.menuDawn = .57; return u.garage('cars');
      case 'pickcar': A.fx('pick'); s.car = this.look; this.persist(); return u.garage('cars', '#cta'); case 'buycar': { const c = CARS[this.look]; if (ok(s.sparks >= c.cost && !s.cars[this.look] && !c.unlock)) { s.sparks -= c.cost; s.cars[this.look] = 1; s.car = this.look; A.fx('evolve'); this.persist(); if (Object.keys(CARS).every(c => s.cars[c])) this.achieve('ALL_CARS'); } return u.garage('cars', '#cta'); }
      case 'tuneup': { const l = s.garage[v] | 0, c = garageCost(v, l); if (l < GARAGE[v].max && s.sparks >= c) { s.sparks -= c; s.garage[v] = l + 1; A.fx('buy'); this.persist(); } else A.fx('deny'); return u.garage('tune', '#t-' + v); } case 'refund': { let c = 0; for (const k in s.garage) for (let i = 0; i < s.garage[k]; i++) c += garageCost(k, i); s.sparks += c; s.garage = {}; A.fx('buy'); this.persist(); return u.garage('tune'); }
      case 'records': A.fx('ui'); return u.records(); case 'settings': A.fx('ui'); this.setOpen = 1; u.wipe = 0; return u.settings(this.paused ? 'pause' : 'title'); case 'closeset': A.fx('ui'); this.setOpen = 0; return this.paused ? u.pause() : u.title();
      case 'fullscreen': if (window.desktop) window.desktop.fullscreen(); else document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => { }); return;
      case 'bind': { const b = u.ui.querySelector('#s-' + v + ' .v'); b.textContent = t('press'); this.input.capture = c => { if (c && (c !== 'Escape' || v === 'pause')) { const K = this.input.keys; for (const k in K) if (k !== v) { const rest = K[k].filter(x => x !== c); if (rest.length) K[k] = rest; else { K[k] = K[v]; } } K[v] = [c]; s.set.keys = K; this.persist(); } u.settings(u.from, '#s-' + v); }; return; }
      case 'wipe': if (!u.wipe) { u.wipe = 1; return u.settings('title', '[data-a=wipe]'); } u.wipe = 0; { const set = s.set; this.save = { ...defaults(), set }; } this.look = 'ember'; this.persist(); this.setOpen = 0; return this.home();
      case 'resume': A.fx('ui'); return this.resume(); case 'abandon': if (!u.sure) { u.sure = 1; return u.pause(); } this.finish(1); return this.home();
      case 'pick': if (ok(r.choose(+v))) { this.handle(r.drain()); this.ask(); } return; case 'reroll': if (ok(r.reroll())) u.level(r); return; case 'ban': if (ok(r.banish(+v))) u.level(r); return; case 'take': A.fx('pick'); r.resolve(); return this.ask();
      case 'buyrelic': ok(r.buy('relic', +v)) && (A.fx('buy'), this.keep()); return u.stop(r, '#r' + v); case 'repair': ok(r.buy('repair')) && (A.fx('buy'), this.keep()); r.drain(); return u.stop(r, '#rep'); case 'tune': ok(r.buy('tune')) && (A.fx('buy'), this.keep()); return u.stop(r, '#tun');
      case 'road': if (r.depart(v)) { A.fx('nitro'); this.dress('play'); this.hud(); u.clear(); this.handle(r.drain()); this.ask(); } return; case 'endless': if (r.goEndless()) { this.view.dawnS = 1; this.ask(); } return;
    }
    if (a.startsWith('set-')) { const k = a.slice(4), S = s.set, d = +v || 0; if (['master', 'music', 'sfx', 'shake'].includes(k)) S[k] = d ? Math.max(0, Math.min(1, +(S[k] + d * .1).toFixed(1))) : S[k] >= 1 ? 0 : +(S[k] + .1).toFixed(1); else if (k === 'quality') S.qset = 1, S[k] = d ? Math.max(0, Math.min(3, S[k] + d)) : (S[k] + 1) % 4; else if (k === 'lang') { S.lang = S.lang === 'ko' ? 'en' : 'ko'; setLang(S.lang); if (this.run) this.hud(); } else S[k] = S[k] ? 0 : 1; this.applySet(); if (this.run && k === 'mirror') this.hud(); this.persist(); A.fx('ui'); u.settings(u.from, '#s-' + k); }
  }
  // ------------------------------------------------------------ events -> sound, text
  handle(evs) {
    const r = this.run, A = this.audio, U = this.ui, V = this.view, S = this.save.set; for (const e of evs) {
      V.handle(e, r); const rum = { hurt: [.9, .5, 180], ram: [.5, .3, 90], crash: [.8, .6, 160], nitro: [.2, .5, 140], land: [.6, .2, 120], bossdead: [1, 1, 600], caught: [1, .6, 400], evolve: [.5, .8, 300] }[e.t]; if (rum && S.shake) this.input.rumble(...rum); switch (e.t) {
        case 'hit': if (S.numbers && e.d >= 1) { const q = V.project(e.x + (Math.random() - .5), e.y + .8, e.z); if (q) U.num(q.x, q.y, e.d >= 1e6 ? (e.d / 1e6).toFixed(1) + 'M' : e.d >= 10000 ? (e.d / 1000).toFixed(0) + 'k' : String(Math.round(e.d)), e.crit ? { c: '#ffd23f', z: 31, life: .7 } : { z: Math.min(26, 15 + e.d * .05) }); } break;
        case 'kill': A.fx(e.elite ? 'elitekill' : 'kill'); break; case 'shoot': A.fx(e.w); break; case 'bass': A.fx('bass'); break; case 'firework': A.fx('burst'); break; case 'boom': if (['barrel', 'ticker', 'launch', 'mixtape', 'revive'].includes(e.src)) A.fx('boom'); break; case 'ram': A.fx('ram'); break; case 'crash': A.fx('crash'); if (e.ram) U.num(innerWidth / 2, innerHeight * .42, t('strike'), { big: 1, z: 44, c: '#ffb02e', life: .8, vx: 0 }); break;
        case 'close': A.fx('close', e.n); U.num(innerWidth / 2, innerHeight * .46, `${t('close')} ×${e.n}`, { big: 1, z: 30 + Math.min(16, e.n * 2), c: '#8ff0ff', life: .9, vx: 0 }); break; case 'hurt': A.fx('hurt'); if (r.p.hp < r.p.max * .3) U.dj('low'); break; case 'nitro': case 'dash': case 'jump': case 'land': case 'scrape': case 'heal': case 'can': case 'coin': case 'level': case 'evolve': case 'chest': case 'dead': case 'ox': case 'caw': case 'spit': case 'tick': A.fx(e.t); break; case 'rev': A.fx('warn'); break; case 'slam': A.fx('slam'); break;
        case 'xp': this.xpN = performance.now() - (this.xpT || 0) < 500 ? Math.min(20, (this.xpN || 0) + 1) : 0; this.xpT = performance.now(); A.fx('xp', this.xpN); break; case 'revive': A.fx('evolve'); break; case 'caught': A.fx('caught'); U.big(t('caught'), '', '#ff5a7f'); break; case 'elite': U.big(t('elite'), '', '#ffc24a'); A.fx('warn'); break;
        case 'leg': { const L = LEGS[e.i % 5]; A.song = e.i % 5; A.level = 1; A.boss = false; U.big(tx(L.name), `${e.i + 1} / ${r.endless ? '∞' : 5}`); U.dj(r.endless ? 'endless' : 'leg' + e.i); break; } case 'boss': A.boss = true; A.fx('boss'); U.big(tx(BOSSES[e.id].name), tx(BOSSES[e.id].sub), '#ff7a9a'); U.dj('boss'); break; case 'phase': A.fx('boss'); break; case 'bossdead': A.boss = false; A.level = 1; A.fx('bossdead'); break; case 'ach': if (e.id.startsWith('BOSS') || e.id === 'DAWN' || !this.save.ach[e.id]) this.achieve(e.id); break;
      }
    }
    if (r && r.evolved >= 1) this.achieve('EVOLVE'); if (r && r.evolved >= 3) this.achieve('EVOLVE_3');
  }
  hints(dt) {
    if (this.hintI > 5) return; const pad = this.input.device === 'pad', K = k => pad ? { left: t('stick'), right: '', nitro: 'RT', dash: 'X' }[k] : keyName(this.input.keys[k][0]), touch = this.input.isTouch, H = [touch ? 'ht1' : 'h1', 'h2', touch ? 'ht3' : 'h3', touch ? 'ht4' : 'h4', 'h5'], at = [1.5, 10, 24, 42, 60]; this.hintT += dt; const i = at.findLastIndex(x => this.hintT > x), on = i >= 0 && this.hintT < at[i] + 7; if (this.hintOn !== (on ? i : -1)) { this.hintOn = on ? i : -1; this.ui.hint(on ? t(H[i], { left: K('left'), right: K('right'), nitro: K('nitro'), dash: K('dash') }) : ''); } if (this.hintT > 68) { this.hintI = 99; this.save.hints = 1; this.persist(); }
  }
  // steps graphics down on slow machines, unless the player chose a level themselves
  autoQuality(real) {
    if (window.__manual || this.save.set.qset || document.hidden || this.save.set.quality < 1) return; this.qn = (this.qn || 0) + 1; this.qt = (this.qt || 0) + real; if (this.qt < 4) return; const fps = this.qn / this.qt; this.qn = this.qt = 0; if (!this.qwarm) { this.qwarm = 1; return; } /* loading */ this.qbad = fps < 34 ? (this.qbad || 0) + 1 : 0; if (this.qbad >= 2) { this.qbad = 0; this.save.set.quality--; this.applySet(); if (this.mode === 'play') this.hud(); this.persist(); }
  }
  // ------------------------------------------------------------ main loop
  frame(real) {
    this.autoQuality(real);
    this.input.poll(); const V = this.view, A = this.audio; let mode = this.mode, run = this.run || this.demo, dt = 0;
    if (mode === 'play') {
      if (!this.paused && !run.pending) {
        dt = real; if (V.freeze > 0) { V.freeze -= real; dt = real * .06; } if (V.slowT > 0) { V.slowT -= real; dt *= .3; } const inp = this.bot ? botInput(run) : this.input.read(); const n = Math.max(1, Math.round(dt * 100)); for (let i = 0; i < n && !run.pending; i++) run.step(dt / n, i ? { ...inp, dash: false } : inp); // small equal steps: the same game at 30 and 240 fps this.handle(run.drain());
        if (!run.boss) A.level = run.enemies.length > 34 || run.leg > 1 ? 2 : 1; if (run.night < 80 && !this.nearSaid) { this.nearSaid = 1; this.ui.dj('near'); } if (run.night > 250) this.nearSaid = 0; this.hints(dt);
      }
      if (run.pending && this.asked !== run.pending) this.ask(); mode = this.mode; if (mode === 'play') this.ui.tick(run, this.paused || run.pending ? 0 : real);
    } else if (this.demo) { const p = run.p; dt = mode === 'garage' ? real * .5 : real; p.v = run.refV = mode === 'garage' ? 18 : 52; p.z += p.v * dt; p.x = mode === 'garage' ? 0 : 2 + Math.sin(V.t * .4) * 1.4; p.vx = mode === 'garage' ? 0 : Math.cos(V.t * .4) * .56; }
    else if (mode === 'win') { run.p.z += 55 * real; run.p.x *= .99; run.p.v = run.refV = 55; dt = real; } else if (mode === 'dead') dt = real * .25; if (mode === 'dead') { run.refV = 0; run.p.v = 0; run.p.boosting = false; }
    if (this.wait > 0) this.ui.numbers(real); if (this.wait > 0 && (this.wait -= real) <= 0) { this.lock = performance.now() + 500; const res = this.finish(); res.canEndless = run.pending?.type === 'win'; this.ui.hud.innerHTML = ''; this.ui.g.clearRect(0, 0, 9999, 9999); this.ui.results(run, res); }
    A.engine(run.p.v, run.p.boosting, mode === 'play' && !this.paused && !run.pending); V.frame(run, dt, mode, real);
  }
}
window.addEventListener('DOMContentLoaded', () => { const go = () => { window.app = new App(); window.game = { Run, botInput, botChoose }; }; (document.fonts?.load ? Promise.race([Promise.all(['900 italic 40px BC', '700 20px BC', '20px BHS', '700 20px GA'].map(f => document.fonts.load(f, 'A가'))), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve()).then(go, go).catch(e => { console.error(e); document.body.innerHTML = '<p style="padding:12vh 8vw;font-size:22px">DAWNCHASER needs WebGL 2. Please update your graphics driver or browser.<br>WebGL 2가 필요합니다. 그래픽 드라이버나 브라우저를 업데이트해 주세요.</p>'; }); });
export { App, Run, botChoose };
