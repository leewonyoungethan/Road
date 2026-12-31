import { Sim, xpNeed } from './core/sim.js';
import { Bot } from './core/bot.js';
import { clamp, damp, todaySeed, RNG, TAU } from './core/util.js';
import { RUN, WEAPONS, EVOS, PASSIVES, RELICS, ENEMIES, MAPS, MAP_KEYS, MAP_UNLOCK, CARS, CAR_KEYS, GARAGE, EXTRA_STAT, NIGHTS, ACHIEVEMENTS, STAT_TEXT, FLAT } from './core/data.js';
import { Save } from './core/save.js';
import { View } from './render/view.js';
import { Audio } from './audio/audio.js'; import { LOGO } from './name.js';
import { Input, keyName } from './ui/input.js';
import { icon } from './ui/icons.js';
import { T, L, setLang, isKo } from './ui/strings.js';
import art from './art.js';

const $ = (s, r = document) => r.querySelector(s), ui = $('#ui'), hud = $('#hud'), toast = $('#toast'), fade = $('#fade');
const save = new Save(), D = save.d, S = D.set;
if (!S.lang) S.lang = (navigator.language || 'ko').startsWith('ko') ? 'ko' : 'en';
setLang(S.lang);
const coarse = matchMedia('(pointer: coarse)').matches; if (S.quality === null) S.quality = coarse ? 1 : 2; if (coarse) document.body.classList.add('touch');

let view, audio = null, sim = null, bot = null, state = 'title', focus = [], fi = -1, onBack = null, lockT = 0, timeScale = 1, banked = null, acc = {}, last = 0, preDaily = null, extraKeys = null;
const input = new Input(S);
const fmt = (n) => Math.round(n).toLocaleString('en-US'), mmss = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const pct = (v) => (v > 0 ? '+' : '') + Math.round(v * 100) + '%';
const nameOf = (id) => L((WEAPONS[id] || PASSIVES[id] || RELICS[id] || EVOS[id]).n);
const sfx = (k, e) => audio?.sfx(k, e);
const wallet = () => `<span class="wallet">${icon('bolt')}${fmt(D.bolts)}</span>`;

// ------------------------------------------------------------------ set-up
function quality() { const q = [{ scale: 0.6, msaa: 0, shadows: false, particles: 0.4 }, { scale: 0.8, msaa: 2, shadows: true, particles: 0.7 }, { scale: 1, msaa: 4, shadows: true, particles: 1 }, { scale: Math.min(2, devicePixelRatio || 1) * (devicePixelRatio > 1 ? 1 : 1.25), msaa: 4, shadows: true, particles: 1 }][S.quality]; view.apply({ ...q, shake: S.shake, numbers: S.numbers, bright: S.bright, flash: S.flash }); }
function boot() {
  try { view = new View($('#gl')); } catch (e) { fade.classList.add('off'); ui.innerHTML = `<div class="scr over"><div class="hd"><h2>WebGL 2</h2><p>${isKo() ? '이 기기에서 3D 그래픽을 시작할 수 없습니다. 그래픽 드라이버와 하드웨어 가속 설정을 확인해 주세요.' : 'Could not start 3D graphics. Please check your graphics driver and hardware acceleration.'}</p></div></div>`; throw e; }
  view.resize(innerWidth, innerHeight); quality(); addEventListener('resize', () => view.resize(innerWidth, innerHeight));
  const wake = () => { if (!audio) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; audio = new Audio(new C({ latencyHint: 'interactive' })); audio.setVol(S); audio.startCar(); music(); } if (audio.c.state === 'suspended') audio.c.resume(); };
  for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, wake, { passive: true }); if (globalThis.desktop) wake(); addEventListener('gamepadconnected', wake);
  if (coarse) input.mode = 'touch'; input.bindTouch($('#touchArea'), $('#stick'), $('#tdrift')); input.onMenu = menuKey; input.onBlur = () => { if (state === 'run') pause(); }; document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'run') pause(); });
  scene(); title(); save.checkAch(); requestAnimationFrame(frame); setTimeout(() => fade.classList.add('off'), 150);
}
/** The parked car behind every menu, with eyes just outside the light. */
function scene(map = D.map, car = D.car) {
  sim = new Sim({ seed: 4242, map, car }); const c = sim.car, r = new RNG(9); c.a = -0.35; c.x = 0.5; sim.night = 1;
  for (let i = 0; i < 34; i++) { const a = r.range(0, TAU), d = r.range(11, 25), da = Math.abs(((a - c.a + Math.PI * 3) % TAU) - Math.PI); if (da < 0.75) continue; const e = sim.spawn(r.pick(['shade', 'shade', 'stalker', 'skitter', 'husk', 'charger']), Math.cos(a) * d, Math.sin(a) * d); e.spawnT = 0; e.mv = 0.15; e.spd = 0; e.a = Math.atan2(-e.z, -e.x); }
  view.begin(sim, D.paint[car]); view.menu = 1;
}
const CAMS = { title: { a: 0.62, r: 8.6, h: 1.75, ty: 1.25, fov: 38, off: 2.3 }, garage: { a: 0.85, r: 7.4, h: 2.3, ty: 0.9, fov: 38, off: 2.0 } };
const portrait = () => innerWidth < innerHeight;
function cam(k) { const c = { ...CAMS[k] }; if (portrait()) { c.off = 0; c.ty = k === 'garage' ? 0.1 : 0.9; c.r *= 1.05; } view.menuCam = c; }
function music() { if (!audio) return; const inRun = !['title', 'route', 'garage', 'codex', 'ach', 'settings'].includes(state) && sim && !view.menu; if (!inRun) { audio.play('menu'); audio.intensity(0.6); return; } if (sim.dawnT >= 0) { audio.play('dawn'); audio.intensity(1.2); return; } const b = sim.bosses[0]; audio.play(b ? (b.k === 'eclipse' ? 'final' : 'boss') : sim.mapId); audio.intensity(sim.dead ? 0 : b ? 2.6 : clamp(0.45 + sim.t / 170 + (sim.car.hb > 0 ? 0.3 : 0), 0, 2.4)); }

// ------------------------------------------------------------------ focus and navigation shared by keyboard and gamepad
function show(html, cls, back, first = 0) { ui.innerHTML = `<section class="scr ${cls}">${html}</section>`; onBack = back; extraKeys = null; refocus(first); lockT = performance.now(); }
function refocus(first) { focus = [...ui.querySelectorAll('.f:not([disabled])')]; focus.forEach((el, i) => { el.addEventListener('mouseenter', () => { if (fi !== i) sfx('hover'); setF(i, false); }); }); fi = -1; if (first !== null) setF(Math.min(first, focus.length - 1), false); }
function setF(i, scroll = true) { focus[fi]?.classList.remove('on'); fi = i; const el = focus[i]; if (!el) return; el.classList.add('on'); if (scroll) el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
function click(sel, fn) { ui.querySelectorAll(sel).forEach((el) => el.addEventListener('click', () => fn(el.dataset.v, el))); }
function menuKey(m, e) {
  if (m === 'full') return globalThis.desktop ? globalThis.desktop.fullscreen() : document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  if (state === 'run') { if (m === 'back' || m === 'pause') if (!(input.mode === 'pad' && m === 'back')) pause(); return; }
  const locked = performance.now() - lockT < 320 && ['level', 'chest', 'relic', 'shop', 'over'].includes(state);
  if (extraKeys?.(m, locked)) return;
  if (m === 'back' || (m === 'pause' && state === 'pause')) { if (onBack) { sfx('back'); onBack(); } return; }
  if (m === 'ok') { if (!locked) { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); focus[fi]?.click(); } e?.preventDefault?.(); return; }
  if (/^n\d$/.test(m)) { const c = [...ui.querySelectorAll('.card:not([disabled])')][+m[1] - 1]; if (c && !locked) c.click(); return; }
  const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[m]; if (!v || !focus.length) return; const cur = focus[fi]; if (!cur) return setF(0);
  if (v[0] && cur.dataset.adj) { cur.dispatchEvent(new CustomEvent('adj', { detail: v[0] })); return; }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = -1, bs = 1e9;
  focus.forEach((el, i) => { if (i === fi) return; const b = el.getBoundingClientRect(); if (!b.width) return; const dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay, al = dx * v[0] + dy * v[1]; if (al < 6) return; const ov = v[0] ? Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)) : Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right)); const s = al + ov * 4 + Math.abs(v[0] ? dy : dx) * 0.4; if (s < bs) { bs = s; best = i; } });
  if (best >= 0) { setF(best); sfx('hover'); }
}
const backBtn = () => `<button class="back" data-v="back">${T('back')}</button>`;
function page(title, body, back, cls = '', first = 0) { show(`<div class="top">${backBtn()}<h2>${title}</h2>${wallet()}</div>${body}`, 'page ' + cls, back, first); $('.back', ui).onclick = () => { sfx('back'); back(); }; }
const go = (fn) => { sfx('click'); fn(); };
function addToast(h, t) { const d = document.createElement('div'); d.innerHTML = `<b>${h}</b>${t}`; toast.append(d); setTimeout(() => d.remove(), 4400); }

// ------------------------------------------------------------------ menus
function title(first = 0) {
  state = 'title'; hud.hidden = true; document.body.classList.remove('run'); cam('title'); music();
  show(`<div class="logo">${LOGO[0]}<b>${LOGO[1]}</b><span>${T('tagline')}</span></div><nav class="menu">
    <button class="f big" data-v="route">${T('start')}</button><button class="f" data-v="garage">${T('garage')}</button><button class="f" data-v="codex">${T('codex')}</button><button class="f" data-v="ach">${T('achievements')}</button><button class="f" data-v="settings">${T('settings')}</button>${globalThis.desktop ? `<button class="f" data-v="quit">${T('quit')}</button>` : ''}</nav>
    <div class="foot">${wallet()}<span>${T('wins', D.wins)}</span>${coarse ? '' : `<span>${T('keysMenu')}</span>`}</div>`, 'title', null, first);
  click('.menu button', (v) => go({ route, garage: () => garage('cars'), codex: () => codex('foes'), ach: achievements, settings: () => settings(title), quit: () => globalThis.desktop.quit() }[v]));
}
function route(first) {
  state = 'route'; cam('title'); if (!save.mapOpen(D.map)) D.map = 'pine'; D.nightSel = clamp(D.nightSel, 1, Math.min(10, D.night)); const seed = todaySeed(), db = D.daily[seed];
  page(T('route'), `<div class="routes">${MAP_KEYS.map((m) => { const open = save.mapOpen(m), u = MAP_UNLOCK[m]; return `<button class="rt f ${m === D.map ? 'sel' : ''} ${open ? '' : 'lock'}" data-v="${m}" ${open ? '' : 'data-lock=1'} style="background-image:url(${art['route_' + m]})">${open ? '' : icon('lock')}<div class="lbl"><h3>${L(MAPS[m].n)}</h3><p>${open ? L(MAPS[m].d) : T('lockedMap', L(MAPS[u[0]].n), mmss(u[1]))}</p><small>${D.best[m] ? `${T('cleared')}, ${T('night', D.best[m])}` : D.reach[m] ? T('best', mmss(D.reach[m])) : ''}</small></div></button>`; }).join('')}</div>
    <div class="nightrow"><div><h3>${T('night', D.nightSel)}</h3><div class="nights">${NIGHTS.map((_, i) => `<button class="f ${i + 1 === D.nightSel ? 'sel' : ''}" data-v="${i + 1}" ${i + 1 > D.night ? 'disabled' : ''}>${i + 1}</button>`).join('')}</div><p class="rules">${NIGHTS.slice(D.nightSel === 1 ? 0 : 1, D.nightSel).map((n) => L(n)).join(', ')}</p></div>
    <div style="flex:0 0 auto;display:flex;flex-direction:column;gap:calc(var(--u)*.9);justify-content:center"><button class="btn go f" data-v="go">${T('go')}</button><button class="btn f" data-v="daily">${T('daily')}</button></div></div><p class="rules" style="min-height:0;margin:0;text-align:right">${T('dailyD', db ? fmt(db) : '-')}</p>`, () => title(0), '', first ?? 0);
  if (first === undefined) setF(focus.findIndex((e) => e.dataset.v === 'go'), false);
  click('.rt', (v, el) => { if (el.dataset.lock) return sfx('deny'); if (D.map === v) return; sfx('click'); D.map = v; save.write(); scene(); route(MAP_KEYS.indexOf(v)); });
  click('.nights button', (v) => { sfx('click'); D.nightSel = +v; save.write(); route(MAP_KEYS.length + +v - 1); });
  click('[data-v=go]', () => start({ map: D.map, car: D.car, night: D.nightSel, seed: (Math.random() * 1e9) | 0 }));
  click('[data-v=daily]', () => { const r = new RNG(seed); start({ map: r.pick(MAP_KEYS), car: r.pick(CAR_KEYS), night: 1 + r.int(4), seed, daily: true }); });
}
const PAINTS = [null, '#c8322b', '#2f6fd0', '#e8b23a', '#2b8c6a', '#7a4fc4', '#f2f4f7', '#20242c'];
let pick = null;
function garage(tab, first) {
  state = 'garage'; cam('garage'); pick ||= D.car; const c = CARS[pick], own = D.cars.includes(pick);
  const tabs = `<div class="tabs"><button class="f ${tab === 'cars' ? 'sel' : ''}" data-v="cars">${T('cars')}</button><button class="f ${tab === 'ups' ? 'sel' : ''}" data-v="ups">${T('upgrades')}</button></div>`;
  const back = () => { if (pick !== D.car) { pick = null; scene(); } pick = null; title(1); };
  if (tab === 'cars') {
    const bar = (v, a, b) => `<i><b style="width:${Math.round((v - a) / (b - a) * 100)}%"></b></i>`;
    page(T('garage'), `<div class="gar">${tabs}<div class="carlist">${CAR_KEYS.map((k) => `<button class="f ${k === pick ? 'sel' : ''} ${D.cars.includes(k) ? '' : 'no'}" data-v="${k}">${L(CARS[k].n)}${D.cars.includes(k) ? '' : `<span>${icon('bolt')}${fmt(CARS[k].cost)}</span>`}</button>`).join('')}</div>
      <div class="cardesc"><h2>${L(c.n)}</h2><p>${L(c.d)}</p><p class="perk">${icon('reflector')}${L(c.perk)}</p><p class="perk">${icon(c.w)}${T('startsWith')}: ${nameOf('headlight')}${c.w !== 'headlight' ? ', ' + nameOf(c.w) : ''}</p></div>
      <div class="bars"><span>${T('sHp')}</span>${bar(c.hp, 40, 155)}<span>${T('sSpd')}</span>${bar(c.spd, 12, 20)}<span>${T('sTurn')}</span>${bar(c.turn, 0.6, 1.2)}</div>
      <div class="tools" style="justify-content:flex-start">${own ? (pick === D.car ? `<button class="btn" disabled>${T('driving')}</button>` : `<button class="btn go f" data-v="use">${T('drive')}</button>`) : `<button class="btn go f" data-v="buy" ${D.bolts < c.cost ? 'disabled' : ''}>${T('buyFor', fmt(c.cost))}</button>`}${own ? `<div class="paints">${PAINTS.map((p, i) => `<button class="f ${(D.paint[pick] || null) === p ? 'sel' : ''}" data-v="${i}" aria-label="${T('paint')} ${i + 1}" style="background:${p || c.col}"></button>`).join('')}</div>` : ''}</div></div>`, back, 'clear', first ?? 2 + CAR_KEYS.indexOf(pick));
    click('.carlist button', (v) => { sfx('click'); pick = v; view.setCar(v, D.paint[v]); garage('cars', 2 + CAR_KEYS.indexOf(v)); });
    click('[data-v=use]', () => { sfx('start'); D.car = pick; save.write(); garage('cars'); });
    click('[data-v=buy]', () => { if (save.buyCar(pick)) { sfx('buy'); D.car = pick; save.write(); achToast(save.checkAch()); garage('cars'); } else sfx('deny'); });
    click('.paints button', (v) => { sfx('click'); D.paint[pick] = PAINTS[+v]; save.write(); view.setCar(pick, D.paint[pick]); garage('cars', focus.length - PAINTS.length + +v); });
  } else {
    page(T('garage'), `<div class="gar" style="width:100%">${tabs}<div class="scroll"><div class="ups">${Object.keys(GARAGE).map((k) => { const g = GARAGE[k], l = D.garage[k] || 0, cost = save.cost(k); return `<button class="up f" data-v="${k}">${icon(k)}<b>${L(g.n)}</b><em class="${cost !== null && cost > D.bolts ? 'no' : ''}">${cost === null ? T('max') : fmt(cost)}</em><p>${statLine(g.st)}</p><span class="pips">${Array.from({ length: g.max }, (_, i) => `<i class="${i < l ? 'f1' : ''}"></i>`).join('')}</span></button>`; }).join('')}</div></div><div class="tools" style="justify-content:flex-start"><button class="btn f" data-v="refund">${T('refund')}</button></div></div>`, back, '', first ?? 1);
    click('.up', (v) => { const ok = save.upgrade(v); sfx(ok ? 'buy' : 'deny'); if (ok) garage('ups', fi); });
    click('[data-v=refund]', () => { sfx(save.refund() ? 'buy' : 'deny'); garage('ups', fi); });
  }
  click('.tabs button', (v) => { sfx('click'); garage(v, v === 'cars' ? 0 : 1); });
}
const statLine = (st) => Object.keys(st).map((k) => { const n = L(STAT_TEXT[k] || EXTRA_STAT[k]), v = st[k]; return `${n} ${FLAT.has(k) || k === 'reroll' ? (v > 0 ? '+' : '') + v : pct(v)}`; }).join(', ');
function codex(tab, first = 0) {
  state = 'codex'; const tb = ['foes', 'parts', 'relics'];
  const cell = (on, body) => `<div class="cell ${on ? '' : 'off'}">${body}</div>`;
  const body = tab === 'foes' ? Object.keys(ENEMIES).map((k) => { const n = D.seen[k] || 0; return cell(n, `<img src="${art['foe_' + k]}" alt="" style="${n ? '' : 'filter:brightness(0)'}"><h3>${n ? L(ENEMIES[k].n) : '???'}</h3><p>${n ? L(ENEMIES[k].d) : T('unseen')}</p>${n ? `<small>${T('defeated', fmt(n))}</small>` : ''}`); })
    : tab === 'parts' ? [...Object.keys(WEAPONS).map((k) => { const w = WEAPONS[k], ev = w.evo[1], got = D.evos.includes(ev); return cell(1, `${icon(k)}<h3>${L(w.n)}</h3><p>${L(w.d)}</p><div class="evo">${icon(w.evo[0])}<span>${nameOf(w.evo[0])} → ${got ? L(EVOS[ev].n) : '???'}</span></div>`); }), ...Object.keys(PASSIVES).map((k) => cell(1, `${icon(k)}<h3>${L(PASSIVES[k].n)}</h3><p>${statLine(PASSIVES[k].st)}</p>`))]
      : Object.keys(RELICS).map((k) => { const on = D.relicsSeen.includes(k); return cell(on, `${icon(k)}<h3>${on ? L(RELICS[k].n) : '???'}</h3><p>${on ? L(RELICS[k].d) : T('unseen')}</p>`); });
  page(T('codex'), `<div class="tabs">${tb.map((t) => `<button class="f ${t === tab ? 'sel' : ''}" data-v="${t}">${T(t)}</button>`).join('')}</div><div class="scroll"><div class="grid">${body.join('')}</div></div>`, () => title(2), '', first);
  click('.tabs button', (v) => { sfx('click'); codex(v, tb.indexOf(v)); }); scrollKeys();
}
function achievements() { state = 'ach'; page(`${T('achievements')} <small style="font:700 .55em var(--num);color:var(--dim)">${D.ach.length}/${ACHIEVEMENTS.length}</small>`, `<div class="scroll"><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(calc(var(--u)*25),1fr))">${ACHIEVEMENTS.map(([id, n, d]) => `<div class="cell ${D.ach.includes(id) ? '' : 'off'}"><h3 style="${D.ach.includes(id) ? 'color:var(--amber)' : ''}">${L(n)}</h3><p>${L(d)}</p></div>`).join('')}</div></div>`, () => title(3), '', null); scrollKeys(); }
const scrollKeys = () => { extraKeys = (m) => { const s = $('.scroll', ui); if (s && (m === 'up' || m === 'down')) { s.scrollBy({ top: m === 'up' ? -160 : 160, behavior: 'smooth' }); return true; } return false; }; };
function settings(back, first = 0) {
  const prevState = state; if (state !== 'pause') state = 'settings'; const vol = (v) => Math.round(v * 100) + '%', opt = (a, i) => a[i];
  const rows = {
    master: ['sMaster', vol(S.master), (d) => { S.master = clamp(Math.round((S.master + d * 0.1) * 10) / 10, 0, 1); }], music: ['sMusic', vol(S.music), (d) => { S.music = clamp(Math.round((S.music + d * 0.1) * 10) / 10, 0, 1); }], sfx: ['sSfx', vol(S.sfx), (d) => { S.sfx = clamp(Math.round((S.sfx + d * 0.1) * 10) / 10, 0, 1); }], lang: ['sLang', S.lang === 'ko' ? '한국어' : 'English', () => { S.lang = S.lang === 'ko' ? 'en' : 'ko'; setLang(S.lang); }],
    quality: ['sQuality', opt([T('q0'), T('q1'), T('q2'), T('q3')], S.quality), (d) => { S.quality = (S.quality + d + 4) % 4; }], bright: ['sBright', vol(S.bright), (d) => { S.bright = clamp(Math.round((S.bright + d * 0.1) * 10) / 10, 0.6, 1.8); }], shake: ['sShake', vol(S.shake), (d) => { S.shake = clamp(Math.round((S.shake + d * 0.25) * 4) / 4, 0, 1); }], flash: ['sFlash', vol(S.flash), (d) => { S.flash = clamp(Math.round((S.flash + d * 0.25) * 4) / 4, 0, 1); }], full: ['sFull', '', () => menuKey('full')], fps: ['sFps', S.fps ? T('on') : T('off'), () => { S.fps = !S.fps; }],
    ctl: ['sCtl', opt([T('c0'), T('c1'), T('c2')], S.ctl), (d) => { S.ctl = (S.ctl + d + 3) % 3; }], numbers: ['sNum', S.numbers ? T('on') : T('off'), () => { S.numbers = !S.numbers; }], assist: ['sAssist', vol(S.assist), (d) => { S.assist = clamp(Math.round((S.assist + d * 0.25) * 4) / 4, 0.25, 1); if (sim) sim.assist = S.assist; }],
  };
  const row = (k) => { const [n, v] = rows[k]; return `<button class="row f" data-adj="1" data-v="${k}"><span>${T(n)}</span><b>${v === '' ? '' : `<i>‹</i>${v}<i>›</i>`}</b></button>`; };
  const kr = ['up', 'down', 'left', 'right', 'drift'].map((k) => `<button class="row f" data-key="${k}"><span>${T('k' + k[0].toUpperCase() + k.slice(1))}</span><b>${keyName(S.keys[k])}</b></button>`).join('');
  page(T('settings'), `<div class="scroll"><div class="sets"><div><h3>${T('gSound')}</h3>${['master', 'music', 'sfx', 'lang'].map(row).join('')}</div><div><h3>${T('gVideo')}</h3>${['quality', 'bright', 'shake', 'flash', 'full', 'fps'].map(row).join('')}</div><div><h3>${T('gPlay')}</h3>${['ctl', 'numbers', 'assist'].map(row).join('')}<h3 style="margin-top:1em">${T('sKeys')}</h3>${kr}${back === title ? `<button class="row f" data-reset="1"><span style="color:var(--red)">${T('sReset')}</span></button>` : ''}</div></div></div>`, () => { save.write(); back === title ? title(4) : back(); }, '', first);
  const change = (k, d) => { rows[k][2](d); audio?.setVol(S); quality(); save.write(); sfx('click'); state = prevState === 'pause' ? 'pause' : 'settings'; settings(back, fi); };
  ui.querySelectorAll('[data-adj]').forEach((el) => { el.addEventListener('click', (e) => { const r = el.getBoundingClientRect(); change(el.dataset.v, e.clientX && e.clientX < r.right - r.width * 0.16 && e.clientX > r.right - r.width * 0.45 ? -1 : 1); }); el.addEventListener('adj', (e) => change(el.dataset.v, e.detail)); });
  ui.querySelectorAll('[data-key]').forEach((el) => el.addEventListener('click', () => { $('b', el).textContent = T('press'); setTimeout(() => { input.capture = (c) => { if (c !== 'Escape') { const o = Object.keys(S.keys).find((k) => S.keys[k] === c); if (o) S.keys[o] = S.keys[el.dataset.key]; S.keys[el.dataset.key] = c; save.write(); } settings(back, fi); }; }, 0); }));
  const rs = $('[data-reset]', ui); if (rs) rs.onclick = () => { if (!rs.dataset.sure) { rs.dataset.sure = 1; $('span', rs).textContent = T('sResetQ'); sfx('deny'); } else { save.reset(); location.reload(); } };
}

// ------------------------------------------------------------------ the drive
let opts = null;
function start(o) {
  opts = o; sfx('start'); fade.classList.remove('off');
  setTimeout(() => {
    ui.innerHTML = ''; onBack = null; banked = null; sim = new Sim({ ...o, garage: o.daily ? {} : D.garage, assist: S.assist }); view.menu = 0; view.begin(sim, o.car === D.car || D.cars.includes(o.car) ? D.paint[o.car] : null); view.mc = null; timeScale = 1; state = 'run'; document.body.classList.add('run'); input.lx = 0; input.lz = -1; buildHud(); hud.hidden = false; view.update(0.001, 0.001); fade.classList.add('off'); music(); tut = D.runs === 0 || D.tut < 4 ? { s: D.tut, t: 0, n: 0 } : null;
    banner(`<h2>${o.daily ? T('daily') : L(MAPS[o.map].n)}</h2><p>${T('night', o.night)}</p>`);
  }, 430);
}
let tut = null; const H = {};
function buildHud() {
  hud.innerHTML = `<div id="xp"><i></i></div><div id="lvl"></div><div id="clock"><b></b><div id="nightbar"><i></i>${RUN.bossTimes.map((t) => `<u style="left:${t / RUN.length * 100}%"></u>`).join('')}</div></div><div id="build"></div><div id="cnt"><span>${icon('skull')}<em style="font-style:normal"></em></span><span class="bo">${icon('bolt')}<em style="font-style:normal"></em></span></div><button id="tpause" type="button">II</button>
    <div id="dash"><div id="hp"><div class="t"><span></span><span class="hb"></span></div><div class="bar"><i class="g"></i><i class="v"></i></div></div><div id="spd"><span></span><small>km/h</small></div></div><div id="chg"><i></i></div><div id="boss" hidden><b></b><div><i></i></div></div><div id="arrow" hidden>${`<svg viewBox="0 0 24 24"><path d="M12 2l8 18-8-5-8 5z" fill="currentColor"/></svg>`}<span></span></div><div id="ban"></div><div id="tip" hidden></div><div id="fps"></div>`;
  for (const [k, s] of Object.entries({ xp: '#xp i', lvl: '#lvl', clock: '#clock b', bar: '#nightbar i', build: '#build', kills: '#cnt span em', bolts: '#cnt .bo em', hp: '#hp', hpt: '#hp .t span', hbt: '#hp .hb', hpg: '#hp .g', hpv: '#hp .v', spd: '#spd span', chg: '#chg', chgi: '#chg i', boss: '#boss', bossn: '#boss b', bossi: '#boss i', arrow: '#arrow', arrows: '#arrow svg', arrowt: '#arrow span', ban: '#ban', tip: '#tip', fps: '#fps' })) H[k] = $(s, hud);
  H.marks = [...hud.querySelectorAll('#nightbar u')]; acc = {}; $('#tpause').onclick = pause; $('#tdrift').textContent = T('drift'); drawBuild();
}
function drawBuild() {
  const s = sim; H.build.innerHTML = `<div>${s.weapons.map((w) => `<span class="sl ${w.evo ? 'e' : s.canEvolve(w) ? 'rdy' : ''}">${icon(w.evo ? WEAPONS[w.id].evo[1] : w.id)}${w.evo ? '' : `<b>${w.lvl}</b>`}</span>`).join('')}</div><div>${s.passives.map((p) => `<span class="sl p">${icon(p.id)}<b>${p.lvl}</b></span>`).join('')}</div>${s.relics.length ? `<div>${s.relics.map((r) => `<span class="sl r">${icon(r)}</span>`).join('')}</div>` : ''}`;
}
const put = (k, el, v, prop = 'textContent') => { if (acc[k] !== v) { acc[k] = v; if (prop === 'textContent') el.textContent = v; else el.style[prop] = v; } };
function clockText(t) { let m = 21 * 60 + Math.min(t, RUN.length) / RUN.length * 540; if (!sim.endless && t >= RUN.length && sim.dawnT < 0) m = 29 * 60 + 59; if (sim.endless) return '∞ ' + mmss(t - RUN.length); const h = Math.floor(m / 60) % 24, mi = Math.floor(m % 60); return `${h % 12 || 12}:${String(mi).padStart(2, '0')}`; }
const TIERC = ['#9aa3ad', '#5aa6ff', '#ff9e26', '#ff4fd0'];
function updateHud(real) {
  const s = sim, c = s.car; put('xp', H.xp, `scaleX(${(s.xp / xpNeed(s.level)).toFixed(3)})`, 'transform'); put('lvl', H.lvl, 'LV ' + s.level);
  const ct = clockText(s.t); if (acc.ct !== ct) { acc.ct = ct; const h = 21 + Math.min(s.t, RUN.length) / RUN.length * 9; H.clock.innerHTML = s.endless ? ct : `${ct}<small>${h < 24 ? 'PM' : 'AM'}</small>`; } put('bar', H.bar, (Math.min(1, s.t / RUN.length) * 100).toFixed(1) + '%', 'width'); H.marks.forEach((m, i) => { const dn = i < s.bossIdx; if (m.dn !== dn) { m.dn = dn; m.classList.toggle('dn', dn); } });
  put('k', H.kills, fmt(s.kills)); put('b', H.bolts, fmt(s.boltsRun)); put('hpt', H.hpt, `${Math.ceil(c.hp)} / ${c.max}`); const hp = `scaleX(${Math.max(0, c.hp / c.max).toFixed(3)})`; put('hpg', H.hpg, hp, 'transform'); put('hpv', H.hpv, hp, 'transform'); const low = c.hp < c.max * 0.3; if (acc.low !== low) { acc.low = low; H.hp.classList.toggle('low', low); }
  put('hbt', H.hbt, c.hb > 0 ? 'HIGHBEAM ' + c.hb.toFixed(1) : ''); acc.sp = damp(acc.sp || 0, c.spd * 5.4, 12, real); put('spd', H.spd, String(Math.round(acc.sp)));
  const [sx, sy] = view.project(c.x, 0, c.z), tier = s.tier(); put('cho', H.chg, c.drift && c.charge > 0.05 ? '1' : '0', 'opacity'); if (c.drift) { H.chg.style.left = sx + 'px'; H.chg.style.top = sy + 'px'; const th = [0, 0.6, 1.5, 2.7]; put('chi', H.chgi, `scaleX(${tier === 3 ? 1 : ((c.charge - th[tier]) / (th[tier + 1] - th[tier])).toFixed(2)})`, 'transform'); put('chc', H.chgi, TIERC[tier === 3 ? 3 : tier + 1], 'background'); }
  const b = s.bosses[0]; if (!!b === H.boss.hidden) { H.boss.hidden = !b; } if (b) { put('bn', H.bossn, L(ENEMIES[b.k].n)); const hpb = s.bosses.reduce((a, q) => a + q.hp, 0) / s.bosses.reduce((a, q) => a + q.max, 0); put('bi', H.bossi, `scaleX(${Math.max(0, hpb).toFixed(3)})`, 'transform'); }
  // arrow to the nearest unlit station, or to a dropped chest
  const it = s.items.find((q) => q.k === 'relic' || q.k === 'chest'), tg = it || s.nextStation; let vis = false; if (tg && !s.dead && s.dawnT < 0) { const dx = tg.x - c.x, dz = tg.z - c.z, d = Math.hypot(dx, dz); if (d > 17 && d < 320) { vis = true; const w = innerWidth / 2, h = innerHeight / 2, a = Math.atan2(dz * 0.82, dx), k = Math.min((w * 0.86) / Math.abs(Math.cos(a) || 1e-6), (h * 0.72) / Math.abs(Math.sin(a) || 1e-6)); H.arrow.style.left = w + Math.cos(a) * k + 'px'; H.arrow.style.top = h + Math.sin(a) * k + 'px'; H.arrows.style.transform = `rotate(${a + Math.PI / 2}rad)`; put('ad', H.arrowt, Math.round(d) + 'm'); put('ac', H.arrow, it ? (it.k === 'relic' ? '#c9a2ff' : '#ffb92e') : '#7dffb0', 'color'); } } if (H.arrow.hidden === vis) H.arrow.hidden = !vis;
  if (tut) tutorial(real);
}
function tutorial(dt) {
  const t = tut, s = sim, k = input.mode === 'pad' ? ['L', 'A'] : input.mode === 'touch' ? [isKo() ? '왼쪽 화면' : 'Left side', T('drift')] : S.ctl === 1 ? [T('c1'), isKo() ? '마우스 버튼' : 'Mouse button'] : [['up', 'left', 'down', 'right'].map((q) => keyName(S.keys[q])).join(''), keyName(S.keys.drift)]; t.t += dt;
  const show_ = (txt) => { if (t.txt !== txt) { t.txt = txt; H.tip.textContent = txt || ''; H.tip.hidden = !txt; } }; const next = () => { t.s++; t.t = 0; D.tut = t.s; };
  if (t.s === 0) { show_(T('t1', k[0])); if (t.t > 7 && s.kills > 5) next(); } else if (t.s === 1) { show_(T('t2', k[1])); if (s.car.drift && s.car.charge > 0.25) t.n += dt; if (t.n > 0.4) next(); } else if (t.s === 2) { show_(T('t3')); if (s.car.hb > 0) next(); } else if (t.s === 3) { show_(s.nextStationD < 60 || s.stationsLit ? T('t4') : ''); if (s.stationsLit) next(); } else { show_(''); tut = null; save.write(); }
}
function banner(h, lite = false, cls = '') { H.ban.innerHTML = lite ? `<div class="lite">${h}</div>` : `<div class="sign ${cls}">${h}</div>`; clearTimeout(banner.t); banner.t = setTimeout(() => { if (H.ban) H.ban.innerHTML = ''; }, 2600); }
function events() {
  for (const e of sim.ev) {
    view.handle(e); const k = e.t;
    if (audio) { if (k === 'item') sfx(e.k === 'chest' || e.k === 'relic' ? 'chest' : 'item'); else if (k === 'kill' && e.src === 'dawn') { if (Math.random() < 0.2) sfx('kill', e); } else if (k !== 'gem' || S.sfx) sfx(k, e); }
    if (k === 'kill') D.seen[e.k] = (D.seen[e.k] || 0) + 1;
    else if (k === 'boss') { banner(`<h2>${L(ENEMIES[e.k].n)}</h2><p>${e.k === 'eclipse' ? T('eclipseHint') : T('bossWarn')}</p>`, false, 'warn'); input.rumble(0.7, 500); }
    else if (k === 'event') banner(T({ ring: 'evRing', stampede: 'evStampede', cloud: 'evCloud', ambush: 'evAmbush' }[e.k]), true);
    else if (k === 'elite') banner(T('elite'), true); else if (k === 'dawn') banner(`<h2>${T('dawnCome')}</h2><p>6:00 AM</p>`);
    else if (k === 'hurt') input.rumble(0.6, 160); else if (k === 'highbeam') input.rumble(0.25 + e.n * 0.15, 130); else if (k === 'ram' && e.heavy) input.rumble(0.35, 90);
    else if (k === 'win') setTimeout(() => state === 'run' && result(), 900); else if (k === 'dead') setTimeout(() => sim?.dead && state === 'run' && result(), 2100);
  }
  sim.ev.length = 0;
}
function overlays() { if (sim.dead || sim.dawnT >= 0) { sim.pending = 0; sim.pendingChests.length = 0; sim.pendingRelic = 0; sim.pendingShop = null; return; } if (sim.pendingRelic > 0) relicPick(); else if (sim.pendingChests.length) chest(); else if (sim.pendingShop) shop(); else if (sim.pending > 0) levelUp(); }
function resume() { ui.innerHTML = ''; onBack = null; extraKeys = null; state = 'run'; audio?.muffle(false); hud.classList.remove('ov'); drawBuild(); overlays(); if (state === 'run') { input.mouse.l = input.mouse.r = false; lockT = performance.now(); } }
const hold = (s) => { state = s; audio?.muffle(true); hud.classList.add('ov'); };

function card(c, i, o = {}) {
  let cls = '', n, lv = '', d = '', nt = '';
  if (c.type === 'weapon') { const w = WEAPONS[c.id], evoP = sim.passives.some((p) => p.id === w.evo[0]); n = L(w.n); lv = c.lvl === 1 ? T('fresh') : T('lv', c.lvl); d = c.lvl === 1 ? L(w.d) : `<span class="up1">${statLine(w.lv[c.lvl - 2])}</span>`; nt = `${icon(w.evo[0])}<span>${c.lvl === 6 && evoP ? T('evoReady') : T('evolves', nameOf(w.evo[0]))}</span>`; }
  else if (c.type === 'passive') { cls = 'passive'; n = L(PASSIVES[c.id].n); lv = c.lvl === 1 ? T('fresh') : T('lv', c.lvl); d = `<span class="up1">${statLine(PASSIVES[c.id].st)}</span>`; const ws = sim.weapons.filter((w) => WEAPONS[w.id].evo[0] === c.id); if (ws.length) nt = `${icon(ws[0].id)}<span>${T('evolves', nameOf(ws[0].id))}</span>`; }
  else if (c.type === 'relic') { cls = 'relic'; n = L(RELICS[c.id].n); d = L(RELICS[c.id].d); } else if (c.type === 'evo') { cls = 'warn'; n = L(EVOS[c.id].n); lv = nameOf(c.of); d = L(EVOS[c.id].d); } else if (c.type === 'repair') { cls = 'util'; n = T('repair'); d = T('repairD'); } else { cls = 'util'; n = T('boltsC'); d = T('boltsD'); }
  const ex = o.cost ? `${icon('bolt')}` : ''; return `<button class="card sign f ${cls} ${c.sold ? 'sold' : ''}" data-v="${i}" ${c.sold || o.dis ? 'disabled' : ''}><span class="exit" style="display:flex;gap:.35em;align-items:center">${o.cost ? ex + (c.sold ? T('sold') : c.cost) : o.noExit ? icon('fork') : 'EXIT ' + (i + 1)}</span><div class="h">${icon(c.type === 'bolts' ? 'bolt' : c.id || c.type)}<div><h3>${n}</h3>${lv ? `<div class="lv ${c.lvl === 1 ? 'new' : ''}">${lv}</div>` : ''}</div></div><p>${d}</p>${nt ? `<div class="nt">${nt}</div>` : ''}</button>`;
}
function levelUp(choices = null, first = 0) {
  hold('level'); const ch = choices || sim.rollChoices(); let ban = false;
  show(`<div class="hd"><h2>${T('level')} ${sim.level - sim.pending + 1}</h2><p>${T('pickOne')}</p></div><div class="cards">${ch.map((c, i) => card(c, i)).join('')}</div><div class="tools"><button class="btn f" data-v="rr" ${sim.rerolls ? '' : 'disabled'}>${T('reroll')} ${sim.rerolls}<kbd>R</kbd></button><button class="btn f" data-v="bn" ${sim.banishes ? '' : 'disabled'}>${T('banish')} ${sim.banishes}<kbd>B</kbd></button></div>`, 'over', null, first);
  const rr = () => { const n = sim.reroll(); if (n) { sfx('click'); levelUp(n); } else sfx('deny'); }, bn = () => { if (!sim.banishes) return sfx('deny'); ban = !ban; sfx('click'); $('.hd p', ui).textContent = ban ? T('banishHint') : T('pickOne'); ui.querySelectorAll('.card').forEach((q) => { q.style.filter = ban ? 'saturate(.35) brightness(.8)' : ''; }); };
  click('.card', (i) => { const c = ch[+i]; if (ban) { const n = sim.banish(c); if (n) { sfx('back'); levelUp(n); } return; } sfx('click'); sim.choose(c); resume(); }); click('[data-v=rr]', rr); click('[data-v=bn]', bn); extraKeys = (m) => { if (m === 'reroll') { rr(); return true; } if (m === 'banish') { bn(); return true; } return false; };
}
function chest() { hold('chest'); const got = sim.openChest(), evo = got[0].type === 'evo'; sfx(evo ? 'evo' : 'chest'); if (evo && !D.evos.includes(got[0].id)) { D.evos.push(got[0].id); save.write(); } if (evo) view.shake(0.4); show(`<div class="hd"><h2>${evo ? T('evolved') : T('chest')}</h2></div><div class="cards">${got.map((c, i) => card(c, i, { noExit: 1 })).join('')}</div><div class="tools"><button class="btn go f" data-v="ok">${T('take')}</button></div>`, 'over', null, got.length); const ok = () => { sfx('click'); resume(); }; click('.card,[data-v=ok]', ok); }
const seeRelic = (id) => { if (!D.relicsSeen.includes(id)) D.relicsSeen.push(id); };
function relicPick() { hold('relic'); sim.pendingRelic--; const ch = sim.rollRelics(); if (!ch.length) return resume(); show(`<div class="hd"><h2>${T('relic')}</h2><p>${T('relicD')}</p></div><div class="cards">${ch.map((c, i) => card(c, i)).join('')}</div>`, 'over', null, 0); click('.card', (i) => { sfx('evo'); sim.take(ch[+i]); seeRelic(ch[+i].id); resume(); }); }
function shop(items = null, first = 0) { hold('shop'); if (!items) { sim.pendingShop = null; items = sim.rollShop(); } const leave = () => { sfx('back'); resume(); }; show(`<div class="hd"><h2>${T('shop')}</h2><p>${T('shopD')}</p></div><span class="wallet">${icon('bolt')}${fmt(sim.boltsRun)}</span><div class="cards">${items.map((c, i) => card(c, i, { cost: 1, dis: c.cost > sim.boltsRun })).join('')}</div><div class="tools"><button class="btn go f" data-v="leave">${T('leave')}</button></div>`, 'over', leave, first); const af = items.findIndex((c) => !c.sold && c.cost <= sim.boltsRun); if (af < 0) setF(focus.length - 1, false); click('.card', (i) => { if (sim.buy(items[+i])) { sfx('buy'); if (items[+i].type === 'relic') seeRelic(items[+i].id); shop(items, 0); } else sfx('deny'); }); click('[data-v=leave]', leave); }
function pause() {
  if (state !== 'run' || sim.dead || sim.dawnT >= 0) return; hold('pause'); hud.hidden = true; const s = sim, P = s.P, back = () => { hud.hidden = false; resume(); };
  const st = [['hp', s.car.max], ['dmg', pct(P.dmg - 1)], ['area', pct(P.area - 1)], ['haste', pct(P.haste - 1)], ['dur', pct(P.dur - 1)], ['speed', pct(P.speed - 1)], ['drift', pct(P.drift - 1)], ['armor', P.armor], ['ram', pct(P.ram - 1)], ['regen', P.regen.toFixed(1)], ['magnet', pct(P.magnet - 1)], ['crit', pct(P.crit)], ['luck', pct(P.luck)], ['xp', pct(P.xp - 1)]];
  show(`<div><h2>${T('paused')}</h2><nav class="menu"><button class="f big" data-v="go">${T('resume')}</button><button class="f" data-v="set">${T('settings')}</button><button class="f" data-v="end">${T('giveup')}</button></nav></div><div class="r"><h3>${T('build')}</h3><div class="bl">${s.weapons.map((w) => `<div>${icon(w.evo ? WEAPONS[w.id].evo[1] : w.id)}${nameOf(w.evo ? WEAPONS[w.id].evo[1] : w.id)}<em>${w.evo ? T('max') : w.lvl + '/6'}</em></div>`).join('')}${s.passives.map((p) => `<div>${icon(p.id)}${nameOf(p.id)}<em>${p.lvl}/5</em></div>`).join('')}</div>${s.relics.length ? `<h3>${T('relics')}</h3><div class="bl">${s.relics.map((r) => `<div>${icon(r)}<span>${nameOf(r)}<br><small style="color:var(--dim)">${L(RELICS[r].d)}</small></span></div>`).join('')}</div>` : ''}<h3>${T('stats')}</h3><div class="bl">${st.map(([k, v]) => `<div>${L(STAT_TEXT[k])}<em>${v}</em></div>`).join('')}</div>${s.weapons.some((w) => s.canEvolve(w)) ? `<p style="color:var(--amber)">${T('evoHint')}</p>` : ''}</div>`, 'pause', back, 0);
  click('.menu button', (v) => { if (v === 'go') { sfx('click'); back(); } else if (v === 'set') { sfx('click'); settings(() => { state = 'run'; pause(); }); state = 'pause'; } else { sfx('back'); result(true); } });
}
const achToast = (ids) => { for (const id of ids) { const a = ACHIEVEMENTS.find((q) => q[0] === id); addToast(`${T('achGot')}: ${L(a[1])}`, L(a[2])); } };
function result(quit = false) {
  state = 'over'; hud.hidden = true; document.body.classList.remove('run'); audio?.muffle(false); const r = sim.summary(), prev = banked, b = save.bank(r, prev); banked = { total: b.total, kills: r.kills, bossKills: r.bossKills, won: r.won }; achToast(b.ach);
  const tot = Object.entries(r.dmgBy).sort((a, q) => q[1] - a[1]).slice(0, 9), mx = tot[0]?.[1] || 1, win = sim.dawnT >= 0; const nm = (k) => (WEAPONS[k] ? (sim.weaponEvo(k) ? nameOf(WEAPONS[k].evo[1]) : nameOf(k)) : T('src_' + (k === 'chain2' ? 'chain' : k)));
  const news = [b.record && T('newRecord'), b.night && T('nightUp', b.night), ...b.maps.map((m) => `${T('unlocked')}: ${L(MAPS[m].n)}`)].filter(Boolean);
  show(`<div class="l"><h2>${win ? T('overWin') : quit ? T('overQuit') : T('overDead')}</h2><p>${win ? '' : quit || !r.killedBy ? '' : T('by', L(ENEMIES[r.killedBy]?.n || ['어둠', 'the dark']))}</p><div class="nums"><span>${T('survived')}</span><span>${T('kills')}</span><span>${T('levelW')}</span><span>${T('bolts')}</span><b>${mmss(r.time)}</b><b>${fmt(r.kills)}</b><b>${r.level}</b><b style="color:var(--amber)">+${fmt(b.total - (prev?.total || 0))}</b></div>${news.length ? `<div class="new">${news.map((n) => `<div>${n}</div>`).join('')}</div>` : ''}<div class="bt">${win && !r.daily ? `<button class="btn go f" data-v="endless">${T('endless')}</button>` : `<button class="btn go f" data-v="retry">${T('retry')}</button>`}<button class="btn f" data-v="garage">${T('garage')}</button><button class="btn f" data-v="title">${T('toTitle')}</button></div></div>
    <div class="dmg"><h3>${T('damage')}</h3>${tot.map(([k, v]) => `<div>${icon(WEAPONS[k] ? (sim.weaponEvo(k) ? WEAPONS[k].evo[1] : k) : { ram: 'bumper', station: 'tank', relic: 'relay' }[k] || 'meteor')}<span>${nm(k)}</span><b>${v > 1e6 ? (v / 1e6).toFixed(1) + 'M' : v > 1e4 ? (v / 1e3).toFixed(0) + 'K' : fmt(v)}</b><i style="width:${(v / mx * 100).toFixed(1)}%"></i></div>`).join('')}</div>`, 'res', () => home(), 0);
  const home = (fn = title) => { fade.classList.remove('off'); sfx('click'); setTimeout(() => { state = 'title'; scene(); fn(); fade.classList.add('off'); }, 430); };
  click('.bt button', (v) => { if (v === 'retry') start({ ...opts, seed: opts.daily ? opts.seed : (Math.random() * 1e9) | 0 }); else if (v === 'endless') { sfx('start'); sim.goEndless(); hud.hidden = false; document.body.classList.add('run'); resume(); banner(`<h2>${T('endless')}</h2><p>${T('endlessD')}</p>`); } else home(v === 'garage' ? () => garage('ups') : title); });
}

// ------------------------------------------------------------------ main loop
let fpsT = 0, fpsN = 0, flick = 1, flickT = 0, slowFrames = 0;
function frame(now) {
  requestAnimationFrame(frame); const real = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; input.poll(real);
  if (state === 'run') {
    view.slowmo = Math.max(0, view.slowmo - real); timeScale = damp(timeScale, view.slowmo > 0 ? 0.28 : 1, view.slowmo > 0 ? 25 : 5, real); let dt = Math.min(real, 0.05) * timeScale; const n = Math.max(1, Math.ceil(dt / (1 / 55)));
    const c = sim.car, sc = view.project(c.x, 0, c.z), inp = sim.dawnT >= 0 ? { mx: Math.cos(c.a) * 0.55, mz: Math.sin(c.a) * 0.55, drift: false } : globalThis.__bot ? (bot ||= new Bot(1)).think(sim, dt) : input.drive(sc);
    for (let i = 0; i < n; i++) { sim.step(dt / n, inp); if (sim.pending && i < n - 1) { dt = dt * (i + 1) / n; break; } } events(); view.update(dt, real); updateHud(real); if (sim.pending || sim.pendingRelic || sim.pendingChests.length || sim.pendingShop) overlays();
  } else if (view.menu) { flickT -= real; if (flickT <= 0) { flickT = Math.random() < 0.25 ? 0.05 + Math.random() * 0.1 : 1.5 + Math.random() * 4; flick = flick < 1 ? 1 : Math.random() < 0.6 ? 0.25 : 1; } view.menuFlick = damp(view.menuFlick ?? 1, flick, 40, real); const c = sim.car; sim.beam = { x: c.x, z: c.z, a: c.a, half: 0.44, range: 19, dim: 1, hb: 0 }; view.update(real, real); }
  else view.update(state === 'over' ? real * 0.35 : 0, real);
  view.render();
  if (audio) { audio.carState(sim.car, CARS[sim.carId].spd, state === 'run' && !sim.dead); if (Math.random() < real * 4) music(); audio.pump(audio.c.currentTime + 0.22); }
  if (S.fps && H.fps) { fpsT += real; fpsN++; if (fpsT > 0.5) { H.fps.textContent = Math.round(fpsN / fpsT) + ' fps'; fpsT = fpsN = 0; } } else if (H.fps?.textContent) H.fps.textContent = '';
  // drop one quality step if the machine clearly cannot keep up
  if (state === 'run' && !globalThis.__bot) { slowFrames = real > 0.034 ? slowFrames + 1 : Math.max(0, slowFrames - 2); if (slowFrames > 150 && S.quality > 0) { S.quality--; slowFrames = 0; quality(); save.write(); } }
}
globalThis.__hb = { get sim() { return sim; }, get view() { return view; }, get state() { return state; }, start, save };
boot();
