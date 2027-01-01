import css from './ui.css';
import fBrush from '../assets/brush.woff2'; import fBody from '../assets/body.woff2'; import fBodyB from '../assets/bodyb.woff2'; import fHanja from '../assets/hanja.woff2';
import { Renderer } from './gl.js'; import { buildAtlas, SP } from './art.js'; import { makeLandscape } from './landscape.js'; import { Audio } from './audio.js';
import { Input } from './input.js'; import { Game } from './game.js'; import { renderGame, viewSize } from './view.js'; import { Run, newRun } from './run.js';
import { UI, U } from './ui.js'; import { save, load, store, T } from './save.js';
import { PALS, COL, ARENA_W as AW, ARENA_H as AH } from './const.js'; import { ACHIEVEMENTS, ENEMIES, SK, CHAPTERS } from './data.js'; import { rnd, clamp, TAU, hashStr } from './util.js';

const bin = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
class App {
  async boot() {
    document.head.append(Object.assign(document.createElement('style'), { textContent: css })); load();
    await Promise.all([['OSBrush', fBrush], ['OSBody', fBody], ['OSBody', fBodyB, { weight: '700' }], ['OSHanja', fHanja]].map(async ([n, d, o]) => { const f = new FontFace(n, bin(d), o); await f.load(); document.fonts.add(f); }));
    this.canvas = document.getElementById('gl'); this.r = new Renderer(this.canvas); this.atlas = buildAtlas(); this.r.setAtlas(this.atlas); this.r.pal = PALS[0];
    this.r.onrestore = () => { this.r.setAtlas(this.atlas); if (this.land) makeLandscape(this.r, ...this.land); };
    this.G = new Game(null); this.input = new Input(this.canvas); this.ui = new UI(document.getElementById('ui'), this); this.petals = []; this.wipe = 0; this.mode = 'title'; this.applyOpt(); this.hooks();
    const wake = () => { if (!this.a) this.startAudio(); else if (this.a.ctx.state === 'suspended') this.a.ctx.resume(); }; for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, wake, { passive: true });
    addEventListener('resize', () => this.applyOpt()); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.mode === 'play' && !this.auto) this.pause(); this.a && this.a.ctx.suspend(); } else this.a && this.a.ctx.resume(); });
    this.toTitle(true); this.last = performance.now(); const loop = t => { requestAnimationFrame(loop); if (this.manual) return; const dt = clamp((t - this.last) / 1000, 0, 0.05); this.autoQuality(t - this.last); this.last = t; this.frame(dt); }; requestAnimationFrame(loop);
  }
  startAudio() { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; this.a = new Audio(new C({ latencyHint: 'interactive' })); this.G.a = this.a; this.applyOpt(); this.musicFor(); setInterval(() => this.a && this.a.ctx.state === 'running' && this.a.tick(document.hidden ? 1.5 : 0.18), 40); }
  snd(n, a) { this.a && this.a.fx(n, a); }
  applyOpt() { const o = save.opt; this.r && this.r.resize(innerWidth, innerHeight, o.quality); this.G && Object.assign(this.G.opt, { shake: o.shake, flash: o.flash, assist: o.assist, numbers: o.numbers }); if (this.a) { Object.assign(this.a.vol, { master: o.master, music: o.music, sfx: o.sfx }); this.a.apply(); } document.documentElement.lang = o.lang ? 'en' : 'ko'; document.title = o.lang ? 'ONE STROKE' : '일필휘지 — ONE STROKE'; }
  get inRun() { return !!this.run && this.mode !== 'title'; }
  fullscreen() { if (window.desktop) return window.desktop.fullscreen(); const d = document; d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen?.().catch(() => {}); }
  today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  musicFor() { if (!this.a) return; if (this.mode === 'title') return this.a.play('menu', 0.3); const c = this.run ? this.run.d.chapter % 4 : 0; if (this.mode === 'play' && this.G.cfg?.type === 'boss') return this.a.play(c === 3 ? 'final' : 'boss', 1); this.a.play('ch' + c, this.mode === 'play' ? (this.G.cfg?.type === 'elite' ? 1 : 0.75) : 0.2); }
  setLand(ch, seed) { const k = [ch, seed]; if (this.land && this.land[0] === ch && this.land[1] === seed) return; this.land = k; if (!this.lite) makeLandscape(this.r, ch, seed); }
  theme(ch) { this.ui.root.classList.toggle('winter', ch === 3); }

  // ------------------------------------------------------------ flow
  cover(fn) { if (this.wiping) return; this.wiping = { t: 0, fn, done: false }; this.ui.layer.style.pointerEvents = 'none'; }
  toTitle(first) { const go = () => { this.mode = 'title'; this.run = null; this.G.active = false; this.G.reset(); this.G.practice = false; this.r.clearInk(); this.titleCh = first ? [0, 2, 0, 1][(Math.random() * 4) | 0] : (this.titleCh + 1) % 3; this.setLand(this.titleCh, (Math.random() * 1e6) | 0); this.r.pal = this.G.pal = PALS[this.titleCh]; this.theme(0); this.ui.hint(''); this.ui.title(); this.musicFor(); }; first ? go() : this.cover(go); }
  newRun(o) { if (!save.tut && !o) return this.practice(true); this.run = new Run(newRun(o)); save.runs++; this.enter(); }
  resume() { this.run = new Run(save.run); const p = this.run.d.phase; if (p === 'room') this.enter(); else this.cover(() => { this.mode = 'menu'; this.G.reset(); this.backdrop(); if (p === 'reward') this.afterRoom(); else if (p === 'doors') this.doors(); else this.visit(); this.musicFor(); }); }
  persist() { if (!this.run || this.G.practice) return; this.run.sync(); save.run = this.run.d; store(); }
  backdrop() { const d = this.run.d, ch = d.chapter % 4; this.theme(ch); this.r.pal = this.G.pal = PALS[ch]; this.r.clearInk(); this.setLand(ch, this.run.roomSeed() % 100000); this.G.all = 1; this.G.P = null; this.G.cam.zc = 1; }
  enter() {
    this.persist(); this.cover(() => { const d = this.run.d, ch = d.chapter % 4, G = this.G, cfg = this.run.config(); G.practice = false; d.seen = undefined; this.theme(ch); this.r.clearInk(); this.setLand(ch, this.run.roomSeed() % 100000); this.hpBefore = d.hp; G.start(d, cfg); this.mode = 'play'; this.ui.clear(); this.ui.showHud(true); this.ui.cache = {}; this.musicFor();
      const c = this.run.chap; if (cfg.type === 'boss') { this.ui.banner(T(G.boss.n), T(G.boss.d), G.boss.glyph); save.codex[G.boss.id] = 1; setTimeout(() => this.snd('roar'), 500); } else if (d.step === 0) this.ui.banner(T(c.n), T(G.obj === 'kill' ? U.kill : U[G.obj]), c.g); else if (cfg.type === 'elite') this.ui.banner(T(U.elite), T(U.kill), '鬼'); else this.ui.banner(T(U[G.obj]), '', ''); });
  }
  hooks() {
    const H = this.G.hooks; Object.assign(H, {
      clear: () => this.practiceMode ? null : this.roomClear(), dead: () => this.end(false),
      seal: n => { if (n && !this.G.practice) this.achieve('seal1'); if (n >= 6) this.achieve('loop6'); this.tutSeal = (this.tutSeal || 0) + n; }, multi: n => { if (n >= 5) this.achieve('five'); if (n >= 12) this.achieve('twelve'); }, combo: n => { if (n >= 50) this.achieve('combo50'); if (n >= 120) this.achieve('combo120'); },
      kill: e => { this.achieve('first'); save.kills++; if (!save.codex[e.kind]) { save.codex[e.kind] = 1; if (!this.G.practice && !e.boss) this.ui.toast(`<b>${T(ENEMIES[e.kind].n)}</b>${T(ENEMIES[e.kind].d)}`); if (Object.keys(ENEMIES).every(k => save.codex[k])) this.achieve('codex'); } this.tutKill = (this.tutKill || 0) + 1; }, ult: () => this.achieve('ult'), toast: k => this.ui.toast(`<b>${T(U[k])}</b>`),
      boss: (e, hits) => { this.achieve(e.id); if (!hits) this.achieve('nohit'); if (this.a) this.a.target = 0; }, stroke: () => (this.tutStroke = (this.tutStroke || 0) + 1),
    });
  }
  achieve(id) { if (this.auto || save.ach[id]) return; save.ach[id] = this.today(); const a = ACHIEVEMENTS.find(x => x.id === id); this.ui.toast(`<b>${T(a.n)}</b>${T(a.d)}`, 'ach'); this.snd('ultready'); window.desktop?.achieve?.(id); store(); }
  gained(id) { const k = SK[id], d = this.run.d; if (k.r === 3) this.achieve('union'); if (k.r === 2) this.achieve('legend'); if (!Array.isArray(k.c) && k.c !== 'neutral' && this.run.count(k.c) >= 6) this.achieve('mono'); if (d.gold >= 300) this.achieve('rich'); }
  roomClear() {
    const d = this.run.d; d.panels.push(this.snap(1)); if (d.panels.length > 56) d.panels.shift(); d.score += 200 + d.chapter * 120; if (d.gold >= 300) this.achieve('rich'); d.phase = 'reward'; if (d.endless && ++d.endless > 5) this.achieve('endless');
    this.mode = 'menu'; this.ui.showHud(false); this.musicFor();
    if (d.door.type === 'boss' && d.chapter === 3 && !d.won) { d.won = true; return this.end(true); }
    this.persist(); this.afterRoom();
  }
  afterRoom() {
    const run = this.run, d = run.d, rw = d.door.reward, done = () => { d.offer = null; d.phase = 'doors'; run.next(); this.persist(); this.doors(); }, skill = (c, o, cb) => { const ids = (d.offer ||= run.offer(c, 3, o)); this.persist(); this.ui.reward(ids, id => { if (id) { run.addSkill(id); this.gained(id); } cb(); }, c); };
    if (d.door.type === 'boss') { if (!d.bossHeal) { d.bossHeal = 1; d.hp = Math.min(d.maxHp, d.hp + Math.ceil((2 + (d.meta.heal || 0)) * (d.asc >= 6 ? 0.5 : 1))); } const ids = (d.roffer ||= run.relics(3)); this.persist(); const go = () => skill('any', { luck: 2, legend: false }, () => { d.bossHeal = 0; d.roffer = null; done(); }); if (d.bossRelic) return go(); return this.ui.relicPick(ids, id => { run.addRelic(id); d.bossRelic = 1; this.persist(); const g2 = () => { go(); }; g2(); d.bossRelic = 0; }); }
    if (rw === 'seal') { const ids = (d.roffer ||= run.relics(3)); this.persist(); return this.ui.relicPick(ids, id => { run.addRelic(id); d.roffer = null; done(); }); }
    if (rw === 'gold') { d.gold += 45; this.snd('coin'); this.ui.toast(`<b>+45</b>${T(U.rGold)}`); return skill('any', {}, done); } if (rw === 'hp') { d.maxHp++; d.hp++; this.snd('heal'); this.ui.toast(`<b>${T(U.rHp)}</b>`); d.door = { ...d.door, reward: 'any' }; return skill('any', {}, done); }
    skill(rw || 'any', {}, done);
  }
  doors() { const d = this.run.d; this.mode = 'menu'; const list = (d.doorList ||= this.run.doors()); this.persist(); this.ui.doors(list, k => { d.doorList = null; d.roffer = null; this.run.advance(k); if (['shop', 'rest', 'event'].includes(k.type)) { d.phase = 'visit'; if (d.relics.includes('persimmon') && k.type !== 'event') d.hp = Math.min(d.maxHp, d.hp + 1); this.persist(); this.cover(() => { this.backdrop(); this.visit(); this.musicFor(); }); } else this.enter(); }); }
  visit() {
    const run = this.run, d = run.d, out = () => { d.shopItems = null; d.ev = null; d.offer = null; run.next(); d.phase = 'doors'; this.persist(); this.doors(); }; if (d.door.type === 'shop') { d.shopItems ||= run.shop(); this.persist(); return this.ui.shop(d.shopItems, out); } if (d.door.type === 'rest') return this.ui.rest(out);
    const ev = d.evId ? null : run.event(); void ev; this.ui.event(ev, fx => { const g = this.rngGamble(); if (fx.gold) d.gold = Math.max(0, d.gold + fx.gold); if (fx.hp) d.hp = clamp(d.hp + fx.hp, 1, d.maxHp); if (fx.maxhp) { d.maxHp = Math.max(1, d.maxHp + fx.maxhp); d.hp = clamp(d.hp + Math.max(0, fx.maxhp), 1, d.maxHp); } if (fx.ink) d.inkUp = (d.inkUp || 0) + fx.ink; if (fx.next) d.halfInk = 1; if (fx.up) { const k = run.upRandom(); if (k) { this.ui.toast(`<b>${T(SK[k].n)}</b>${T(U.lv)} ${d.skills[k]}`); this.snd('pick'); } } if (fx.gamble) { const win = g < 0.5; d.gold = win ? d.gold * 2 : Math.floor(d.gold / 2); this.snd(win ? 'pick' : 'hurt'); this.ui.toast(`<b>${d.gold}</b>${T(U.rGold).replace(/45 ?/, '')}`); } if (fx.trade) { const ks = Object.keys(d.skills), k = run.rng.pick(ks); delete d.skills[k]; } run.sync();
      if (fx.elite) { run.advance({ type: 'elite', reward: 'seal' }); return this.enter(); } if (fx.relic) return this.ui.relicPick(run.relics(3), id => { run.addRelic(id); out(); }); if (fx.skill || fx.legend || fx.trade) { const ids = run.offer('any', 3, { legend: !fx.skill }); return this.ui.reward(ids, id => { if (id) { run.addSkill(id); this.gained(id); } out(); }, 'any'); } out(); });
  }
  rngGamble() { const v = this.run.rng.next(); this.run.sync(); return v; }
  async end(won) {
    const d = this.run.d, ink = this.run.inkReward(); this.mode = 'menu'; if (this.G.practice) return this.toTitle(); d.won = won || d.won; if (won) { save.wins++; this.achieve('void'); if (d.asc >= save.ascMax && d.asc < 10 && !d.daily) save.ascMax = d.asc + 1; for (const [n, id] of [[1, 'asc1'], [5, 'asc5'], [10, 'asc10']]) if (d.asc >= n && !d.daily) this.achieve(id); if (d.time < 1200) this.achieve('fast'); d.score += 10000 + Math.max(0, 1800 - d.time) * 5 + d.hp * 500; }
    d.score = Math.round(d.score * (1 + d.asc * 0.1)); this.earned = (d.paid || 0) ? Math.max(0, ink - d.paid) : ink; d.paid = Math.max(d.paid || 0, ink); save.ink += this.earned; save.best = Math.max(save.best, d.score); if (d.daily) save.bestDaily[d.daily] = Math.max(save.bestDaily[d.daily] || 0, d.score);
    if (!won) d.panels.push(this.snap(0.12)); const big = await this.makeScroll(d, 305), sm = await this.makeScroll(d, 120, 0.6); save.gallery = save.gallery.filter(g => g.id !== d.seed); save.gallery.unshift({ id: d.seed, img: sm, won: d.won, n: `${d.panels.length}${save.opt.lang ? ' panels' : '폭'}`, score: d.score, date: this.today() }); save.gallery.length = Math.min(save.gallery.length, 12); save.run = null; store();
    if (won) this.ui.banner(T(U.win), '', '畫'); this.scroll = big; const show = () => { this.ui.result(this.run, { scroll: big, n: d.panels.length, ink: this.earned }); if (this.a) this.a.play('menu', 0.35); }; won ? setTimeout(show, 2600) : show();
  }
  snap(all) { return this.lite ? '' : this.r.snapshot(480, 305, all).toDataURL('image/jpeg', 0.72); }
  async makeScroll(d, h, q = 0.85) { // the whole journey as one handscroll
    h = Math.min(h, Math.floor((15800 / (d.panels.length * 496 + 660)) * 305)); const ims = await Promise.all(d.panels.map(s => new Promise(ok => { const i = new Image(); i.onload = i.onerror = () => ok(i); i.src = s; }))), k = h / 305, w = 480 * k, cap = 330 * k, c = document.createElement('canvas'), pad = 16 * k, n = ims.length; c.width = Math.round(cap * 2 + n * (w + pad)); c.height = Math.round(h + pad * 2); const x = c.getContext('2d'); x.fillStyle = '#ece0c4'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#4c5a48'; x.fillRect(0, 0, c.width, pad * 0.6); x.fillRect(0, c.height - pad * 0.6, c.width, pad * 0.6); x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#1b1a20'; x.font = `${78 * k}px OSBrush`; const t = d.won ? ['만', '리', '도'] : ['일', '필', '휘', '지'], st = (h - 40 * k) / t.length; t.forEach((g, i) => x.fillText(g, cap * 0.5, pad + 20 * k + st * (i + 0.5))); ims.forEach((im, i) => { if (im.width) x.drawImage(im, cap + i * (w + pad), pad, w, h); }); const sx = cap + n * (w + pad) + cap * 0.42; x.fillStyle = '#b92b1c'; x.fillRect(sx - 34 * k, h * 0.5 - 30 * k, 68 * k, 130 * k); x.fillStyle = '#fff3dc'; x.font = `${50 * k}px OSHanja`; x.fillText('一', sx, h * 0.5 + 2 * k); x.fillText('筆', sx, h * 0.5 + 60 * k); x.fillStyle = '#1b1a20'; x.font = `${20 * k}px OSBody`; x.fillText(this.today(), sx, h * 0.5 - 92 * k); x.font = `${34 * k}px OSBrush`; x.fillText(d.score.toLocaleString(), sx, h * 0.5 - 62 * k); return c.toDataURL('image/jpeg', q);
  }
  exportScroll(src) { if (window.self !== window.top) return this.ui.showImage(src); const a = document.createElement('a'); a.href = src; a.download = `onestroke-${this.today()}.jpg`; document.body.append(a); a.click(); a.remove(); }
  goEndless() { const d = this.run.d; d.endless = 1; this.r.clearInk(); d.phase = 'reward'; d.bossHeal = 0; d.roffer = null; this.persist(); this.afterRoom(); }
  finish() { save.run = null; this.run = null; store(); }
  abandon() { this.ui.clear(); this.end(false); }
  pause() { if (this.mode !== 'play' || this.wiping || this.G.state === 'dead') return; this.mode = 'pause'; this.ui.pauseMenu(); this.a && this.a.muffle(true); }
  unpause() { if (this.mode !== 'pause') return; this.mode = 'play'; this.ui.clear(); this.input.draw = false; this.a && this.a.muffle(false); }

  // ------------------------------------------------------------ practice / tutorial
  practice(first) {
    this.cover(() => { const d = newRun({ seed: 7 }); d.skills = {}; d.relics = []; this.run = new Run(d); const G = this.G; this.theme(0); this.r.clearInk(); this.setLand(0, 7); G.start(d, { chapter: 0, step: 0, type: 'battle', obj: 'kill', budget: 0, cap: 0, hp: 1, speed: 0.8, seed: 5, time: 1 }); G.practice = true; G.budget = 1e9; G.spawner = () => {}; this.mode = 'play'; this.ui.clear(); this.ui.showHud(true); this.ui.cache = {}; this.tut = { s: 0, t: 0, first, x: G.P.x }; this.tutKill = this.tutSeal = this.tutStroke = 0; this.musicFor(); });
  }
  tutorial(dt) {
    const t = this.tut, G = this.G, m = this.input.mode, L = (k, e) => (save.opt.lang ? e : k), key = { mouse: [L('<b>WASD</b>로 걸어 보세요.', 'Walk with <b>WASD</b>.'), L('<b>왼쪽 마우스를 누르면</b> 시간이 느려집니다. 요괴 위로 <b>선을 그은 뒤 떼세요.</b>', '<b>Hold the left mouse button</b> to slow time. <b>Draw a line</b> through the spirits, then let go.'), L('<b>Q</b> 키', '<b>Q</b>'), '<b>Space</b>'], touch: [L('화면 <b>왼쪽 아래</b>를 누르고 끌어 걸어 보세요.', 'Drag on the <b>lower left</b> to walk.'), L('<b>오른쪽에 손가락을 대면</b> 시간이 느려집니다. 요괴 위로 <b>선을 그은 뒤 떼세요.</b>', '<b>Touch the right side</b> to slow time. <b>Draw a line</b> through the spirits, then let go.'), L('<b>筆</b> 단추', '<b>筆</b>'), '<b>步</b>'], pad: [L('<b>왼쪽 스틱</b>으로 걸어 보세요.', 'Walk with the <b>left stick</b>.'), L('<b>RT를 누른 채</b> 오른쪽 스틱으로 <b>선을 그은 뒤 떼세요.</b>', '<b>Hold RT</b> and draw with the <b>right stick</b>, then let go.'), L('<b>Y</b> 단추', '<b>Y</b>'), '<b>A</b>'] }[m];
    t.t += dt; const ring = (id, n, r, o = {}) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.4; const e = G.spawn(id, G.P.x + Math.cos(a) * r, G.P.y - 60 + Math.sin(a) * r * 0.7, { free: 1 }); e.sp *= o.sp ?? 0.25; } }, to = s => { t.s = s; t.t = 0; this.tutKill = this.tutSeal = 0; this.snd('pick'); };
    const line = n => { for (let i = 0; i < n; i++) { const e = G.spawn('blob', clamp(G.P.x - 260 + i * 130, 120, AW - 120), clamp(G.P.y - 240, 120, AH - 120), { free: 1 }); e.sp *= 0.15; } }; this.run.d.hp = this.run.d.maxHp;
    if (t.s === 0) { this.ui.hint(key[0]); if (Math.hypot(G.P.x - AW / 2, G.P.y - AH * 0.62) > 130) { to(1); line(5); } }
    else if (t.s === 1) { this.ui.hint(key[1]); if (!G.foes.length && t.t > 1) { to(2); G.ink = G.st.ink; ring('blob', 5, 230); } }
    else if (t.s === 2) { this.ui.hint(L('이번엔 <b>빙 둘러 그려 고리를 닫으세요.</b> 안에 든 적이 모두 봉인됩니다.', 'Now <b>draw a closed loop</b> around them. Everything inside is sealed.')); if (this.tutSeal > 0) { to(3); G.foes.forEach(e => (e.dead = true)); const e = G.spawn('thorn', G.P.x + 260, G.P.y - 60, { free: 1 }); e.sp *= 0.35; } else if (!G.foes.length && t.t > 1) { ring('blob', 5, 230); t.t = 0; } }
    else if (t.s === 3) { this.ui.hint(L('<b>가시귀</b>는 베면 붓이 튕깁니다. <b>둘러 그려야만</b> 쓰러집니다.', 'The <b>Burr Demon</b> deflects your brush. It falls <b>only to a loop</b>.')); if (!G.foes.length && t.t > 1) { to(4); this.run.d.ult = 100; ring('blob', 10, 320, { sp: 0.2 }); ring('egg', 4, 430, { sp: 0.2 }); } }
    else if (t.s === 4) { this.ui.hint(L(`기운이 가득 찼습니다. ${key[2]}를 누르고 <b>마음껏 그리세요.</b>`, `Your spirit is full. Press ${key[2]} and <b>draw to your heart’s content.</b>`)); if (!G.foes.length && t.t > 1) to(5); else if (this.run.d.ult < 100 && !G.S && !G.D && t.t > 6 && G.foes.length) { this.run.d.ult = 100; t.t = 0; } }
    else if (t.s === 5) { this.ui.hint(L(`위험하면 ${key[3]}(으)로 구르세요. 이제 그림을 되찾으러 갑시다.`, `Dodge with ${key[3]} when in danger. Now, let us take the painting back.`)); if (t.t > 3.6) { t.s = 6; save.tut = true; store(); this.ui.hint(''); delete G.spawner; G.practice = false; G.active = false; if (t.first) { this.run = new Run(newRun()); save.runs++; this.enter(); } else this.toTitle(); } }
  }

  // ------------------------------------------------------------ frame
  aim() { const v = this.r.view, b = this.canvas; return (sx, sy) => ({ x: v.x + (sx / b.clientWidth - 0.5) * v.w, y: v.y + (sy / b.clientHeight - 0.5) * v.h }); }
  control(dt) {
    const I = this.input, G = this.G, c = G.ctl, f = this.aim(); I.poll(dt); I.playing = this.mode === 'play'; if (this.auto) { this.auto(G, dt, this); I.just = {}; return; }
    c.move.x = I.move.x; c.move.y = I.move.y; if (I.mode === 'pad') { if (!G.S || !this.pc) { const k = Math.hypot(I.rx, I.ry) > 0.2 ? [I.rx, I.ry] : [G.P?.face || 1, 0]; if (G.P) this.pc = { x: G.P.x, y: G.P.y }; void k; } if (G.S) { const X = Math.hypot(I.rx, I.ry) > 0.15 ? [I.rx, I.ry] : [I.move.x, I.move.y], sp = 1500 * dt; this.pc.x = clamp(this.pc.x + X[0] * sp, 30, AW - 30); this.pc.y = clamp(this.pc.y + X[1] * sp, 30, AH - 30); } c.aim = this.pc || c.aim; c.trail = null; } else { c.aim = f(I.mx, I.my); c.trail = G.S && I.trail ? I.trail.map(p => f(p[0], p[1])) : null; I.trail = null; }
    c.draw = I.draw; if (I.press('Space') || I.press('ShiftLeft') || I.press('PadA')) c.dodge = true; if (I.press('KeyQ') || I.press('Ult') || I.press('PadY') || I.press('PadLB')) c.ult = true; if (I.cancel) { I.cancel = false; if (G.S) { G.ink = Math.min(G.st.ink, G.ink + G.S.used); G.S = null; } } if (I.press('Escape') || I.press('PadStart') || I.press('KeyP')) this.pause();
  }
  menuKeys() { const I = this.input, u = this.ui; I.poll(0); I.playing = false; if (I.press('ArrowUp') || I.press('PadUp')) u.nav(0, -1); if (I.press('ArrowDown') || I.press('PadDown')) u.nav(0, 1); if (I.press('ArrowLeft') || I.press('PadLeft')) u.nav(-1, 0); if (I.press('ArrowRight') || I.press('PadRight')) u.nav(1, 0); if (I.press('PadA')) u.press(); if (I.press('Escape') || I.press('PadB') || (this.mode === 'pause' && I.press('PadStart'))) u.onback && u.onback(); I.just = {}; }
  autoQuality(ms) { // step graphics down once if this machine cannot keep up; the player can raise it again
    const q = (this.fq ||= { t: 0, n: 0 }); if (this.mode !== 'play' || save.opt.qset || this.auto || document.hidden) { q.t = q.n = 0; return; } q.t += ms; q.n++; if (q.t < 4000) return; const av = q.t / q.n; q.t = q.n = 0; if (av > 24 && save.opt.quality > 0.6) { save.opt.quality = save.opt.quality > 0.8 ? 0.8 : 0.6; this.applyOpt(); store(); }
  }
  frame(dt) {
    if (this.r.lost) return; const G = this.G, W = this.wiping;
    if (this.mode === 'play' && !(W && !W.done)) { this.control(dt); if (G.active) { if (G.state === 'fight') this.run.d.time += dt; G.update(dt); if (G.practice && this.tut) this.tutorial(dt); } else G.fxTick(dt, dt); this.ui.tick(G, this.run.d, this.input); } else { this.menuKeys(); if (this.mode !== 'pause') G.fxTick(dt, dt); }
    if (this.skipDraw) { if (W) this.wipeTick(1); return; } G.t += this.mode === 'play' ? 0 : dt; if (this.mode === 'title') this.titleScene(dt); else if (G.P) renderGame(this.r, G, dt); else this.still(dt);
    if (W) { this.wipeTick(dt); } this.r.flush();
  }
  wipeTick(dt) { const W = this.wiping; W.t += dt; if (!W.done) { const k = Math.min(1, W.t / 0.42); if (!this.skipDraw) this.r.overlay(2, [0.09, 0.085, 0.1, 1], k * 1.15 + 0.02); if (k >= 1) { W.done = true; W.t = 0; this.wiping = W; W.fn(); this.ui.layer.style.pointerEvents = ''; this.last = performance.now(); } } else { const k = 1 - Math.min(1, W.t / 0.5); if (!this.skipDraw) this.r.overlay(2, [0.09, 0.085, 0.1, 1], k * 1.15); if (k <= 0) this.wiping = null; } }
  still(dt) { const r = this.r, a = r.canvas.width / r.canvas.height, H = Math.min(AH, AW / a); r.view = { x: AW / 2 + Math.sin(this.G.t * 0.1) * 40, y: AH / 2, w: H * a * 0.92, h: H * 0.92 }; r.time = this.G.t; r.paper({ all: 1, ink: 0 }); this.drift(dt); }
  drift(dt) { const r = this.r, ch = r.pal === PALS[1] ? 1 : r.pal === PALS[2] ? 2 : r.pal === PALS[3] ? 3 : 0, v = r.view; if (this.petals.length < 60) this.petals.push({ x: rnd(-0.1, 1.1), y: this.petals.length < 40 ? rnd(-0.1, 1) : -0.08, r: rnd(TAU), s: rnd(14, 30), v: rnd(0.03, 0.09), p: rnd(9) }); const sp = ['petal', 'leaf', 'maple', 'flake'][ch], cs = [[COL.pink, [0.93, 0.7, 0.73]], [COL.green, [0.4, 0.62, 0.5]], [COL.red, [0.88, 0.55, 0.2]], [[0.92, 0.88, 0.75], [0.7, 0.72, 0.8]]][ch]; for (const p of this.petals) { p.y += p.v * dt; p.x -= (p.v * 0.7 + 0.02 * Math.sin(this.G.t + p.p)) * dt; p.r += dt * (0.5 + 0.5 * Math.sin(p.p)); const q = SP[sp][0]; r.spr(q, v.x + (p.x - 0.5) * v.w, v.y + (p.y - 0.5) * v.h, p.s, (p.s * q.h) / q.w * (0.5 + 0.5 * Math.abs(Math.sin(this.G.t * 1.5 + p.p))), p.r, cs[(p.p | 0) % 2], 0.85, 0, 0, 1); } this.petals = this.petals.filter(p => p.y < 1.1 && p.x > -0.15); }
  titleScene(dt) {
    const r = this.r, G = this.G, t = G.t, a = r.canvas.width / r.canvas.height, H = Math.min(AH * 0.86, (AW * 0.9) / a); r.time = t; r.view = { x: AW / 2 + Math.sin(t * 0.07) * (AW * 0.96 - H * a) * 0.5, y: AH / 2 + Math.sin(t * 0.05) * 30, w: H * a, h: H }; r.paper({ all: 1, ink: 0 }); const v = r.view, x = v.x + v.w * (a > 1 ? 0.24 : 0.2), y = v.y + v.h * (a > 1 ? 0.24 : -0.27), k = 2.1, s = SP.p_idle[Math.floor(t * 5) % 4]; r.spr(SP.shadow[0], x, y + 104, 190, 66, 0, r.pal.ink, 0.4, 0, 0, 1);
    this.ts ||= Array.from({ length: 14 }, () => ({ x, y })); const q = this.ts; q[0].x = x - 16; q[0].y = y - 28; for (let i = 1; i < q.length; i++) { const A = q[i - 1], tx = A.x - 15 - 2 * Math.sin(t * 2 + i * 0.6), ty = A.y + 3 + 9 * Math.sin(t * 2.6 - i * 0.55); q[i].x = tx; q[i].y = ty; } r.ribbon(q, u => 15 * (1 - u * 0.5), COL.red, 1, { kind: 1, byIndex: 1 }); r.spr(s, x, y, s.w * k, s.h * k, 0, COL.red, 1); this.drift(dt); void viewSize; void hashStr; void CHAPTERS;
  }
}
const app = new App(); window.__app = app;
app.boot().catch(e => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<p style="position:fixed;inset:0;display:grid;place-items:center;color:#f4ead4;font:18px serif;text-align:center;padding:2em">이 기기에서는 그림을 펼칠 수 없습니다. WebGL2를 지원하는 최신 브라우저가 필요합니다.<br>This device cannot run the game. A browser with WebGL2 is required.<br><small>${String(e.message).slice(0, 200)}</small></p>`); });
