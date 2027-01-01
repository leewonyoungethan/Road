import { Game } from './sim/sim.js';
import { SLOTS, OPTICS, RELICS, ENEMIES, OMENS, KEEPERS, TIDES, START_OPTICS, LOG, logNeed, ACHIEVEMENTS, LAST_NIGHT, MAX_ANCHORS } from './sim/data.js';
import { hashSeed } from './sim/rng.js';
import { World } from './render/world.js';
import { Audio } from './audio.js';
import { TX, JOURNAL } from './ui/text.js';
import { icon } from './ui/icons.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const KEY = 'beamkeeper.v1', bridge = window.steamBridge || null;

// ------------------------------------------------------------------ saved state
const blankMeta = () => ({ lv: 0, xp: 0, runs: 0, wins: 0, best: 0, bestNight: 0, kills: 0, ships: 0, ach: {}, seenE: {}, seenR: {}, flags: {}, keeperWins: {}, tide: 0, tips: {}, daily: {} });
const S = { set: { lang: (navigator.language || 'ko').startsWith('ko') ? 0 : 1, master: 0.8, music: 0.7, sfx: 0.8, quality: 2, shake: 1, flash: 1, nums: 1, toggle: 0 }, meta: blankMeta(), run: null };
try { const d = JSON.parse((bridge?.load ? bridge.load() : localStorage.getItem(KEY)) || 'null'); if (d) { Object.assign(S.set, d.set); S.meta = Object.assign(blankMeta(), d.meta); S.run = d.run || null; } } catch { /* a damaged save starts fresh */ }
const save = () => { try { const t = JSON.stringify(S); if (bridge?.store) bridge.store(t); else localStorage.setItem(KEY, t); } catch { /* storage may be unavailable */ } };
const L = (a) => a[S.set.lang] ?? a[0];
const T = (k, v) => { let s = L(TX[k]); if (v) for (const q in v) s = s.replace(`{${q}}`, v[q]); return s; };
const opticDesc = (id, lv) => { const v = OPTICS[id].v[lv - 1]; return L(OPTICS[id].desc).replace('{a}', v.a).replace('{b}', v.b); };
const fmt = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'k' : Math.round(n).toLocaleString('en-US'));

// ------------------------------------------------------------------ globals
const world = new World($('#gl'));
world.quality(S.set.quality); world.shakeAmt = S.set.shake; world.flashAmt = S.set.flash;
const audio = new Audio(); audio.setVol(S.set);
const fx = $('#fx'), cx = fx.getContext('2d'), ui = $('#ui');
const IMG = world.icons(Object.keys(OPTICS)); let FACES = null;
let g = null, screen = 'title', paused = false, speed = 1, slow = 0, nums = [], omen = 'calm', sel = null, drag = null, preAim = 0.6, usingTouch = false, unlockedNow = [], ended = false;
const mouse = { x: innerWidth * 0.7, y: innerHeight * 0.5, down: false, aim: 0.3, foc: false };
const pv = { segs: [], lit: [] };
const canvasSize = () => { const r = Math.min(devicePixelRatio || 1, 2); fx.width = innerWidth * r; fx.height = innerHeight * r; cx.setTransform(r, 0, 0, r, 0, 0); };
canvasSize();
addEventListener('resize', () => { world.resize(); canvasSize(); });

// ------------------------------------------------------------------ progress
const unlockedOptics = () => START_OPTICS.concat(LOG.slice(0, S.meta.lv).filter((x) => x[0] === 'o').map((x) => x[1]));
const lockedRelics = () => new Set(LOG.slice(S.meta.lv).filter((x) => x[0] === 'r').map((x) => x[1]));
const unlockedRelics = () => Object.keys(RELICS).filter((r) => !lockedRelics().has(r));
function ach(id) {
  if (S.meta.ach[id]) return; S.meta.ach[id] = 1; save(); bridge?.achieve?.(id); audio.play('ach');
  const d = document.createElement('div'); d.className = 'ach'; d.innerHTML = `${icon('star')}<div><small>${T('achGot')}</small><br><b>${L(ACHIEVEMENTS[id].name)}</b></div>`; $('#toast').append(d); setTimeout(() => d.remove(), 5200);
}
function addXp(n) {
  const m = S.meta; m.xp += n;
  while (m.lv < LOG.length && m.xp >= logNeed(m.lv)) { m.xp -= logNeed(m.lv); unlockedNow.push(LOG[m.lv]); m.lv++; }
  if (m.lv >= LOG.length) ach('fulllog');
}
function checkAch() {
  const s = g.stats, m = S.meta;
  if (s.maxSegs >= 40) ach('segs40'); if (s.maxChain >= 8) ach('chain8'); if (s.bestDps >= 5000) ach('dps5k'); if (s.bestDps >= 50000) ach('dps50k');
  if (g.pearls >= 100) ach('rich'); if (g.relics.length >= 12) ach('relic12'); if (g.optics.some((o) => o.lv === 3)) ach('level3');
  if (m.kills >= 1000) ach('kills1k'); if (m.kills >= 20000) ach('kills20k'); if (s.ships) ach('ship1'); if (s.ships >= 5) m.flags.ships5 = 1; if (m.ships >= 50) ach('ship50');
}

// ------------------------------------------------------------------ events out of the simulation
function pump() {
  for (const e of g.events) {
    world.event(e);
    switch (e.t) {
      case 'num': if (S.set.nums && e.v >= 1) { if (nums.length > 90) nums.shift(); nums.push({ x: e.x + (Math.random() - 0.5), y: 1 + e.r, z: e.z, v: fmt(e.v), t: 0, big: e.big }); } break;
      case 'kill': audio.play('kill', e); S.meta.kills++; S.meta.seenE[e.type] = (S.meta.seenE[e.type] || 0) + 1; if (e.elite) slow = Math.max(slow, 0.1); break;
      case 'bossdead': audio.play('bossdead'); slow = 1.5; ach({ kraken: 'kraken', leviathan: 'leviathan', eye: 'eye' }[e.type]); S.meta.flags.boss1 = 1; audio.boss = false; break;
      case 'boss': audio.play('boss'); audio.boss = true; banner(L(ENEMIES[e.e.type].name), L(ENEMIES[e.e.type].desc)); break;
      case 'night': audio.play('horn'); banner(T('night', { n: e.n }), e.boss ? '' : g.omen !== 'calm' ? L(OMENS[g.omen].name) : ''); break;
      case 'ship': audio.play('ship'); tip('h_ship', 9); break;
      case 'shipsafe': audio.play('shipsafe'); S.meta.ships++; nums.push({ x: 0, y: 4, z: 1, v: '+' + e.p, t: 0, big: true, pearl: true }); break;
      case 'relic': audio.play('relic'); S.meta.seenR[e.id] = 1; break;
      case 'over': audio.play('over'); break;
      case 'dawn': break;
      default: audio.play(e.t, e);
    }
  }
  g.events.length = 0;
}

// ------------------------------------------------------------------ small UI helpers
let bannerT; function banner(a, b) { const n = $('#banner'); n.innerHTML = `<div><h1>${a}</h1>${b ? `<p>${b}</p>` : ''}</div>`; clearTimeout(bannerT); bannerT = setTimeout(() => (n.innerHTML = ''), 2900); }
let hintT; function tip(k, secs = 11, v) { if (S.meta.tips[k]) return; S.meta.tips[k] = 1; showHint(T(k, v), secs); }
function showHint(t, secs) { const h = $('#hint'); h.hidden = false; h.textContent = t; h.style.animation = 'none'; void h.offsetWidth; h.style.animation = ''; clearTimeout(hintT); hintT = setTimeout(() => (h.hidden = true), secs * 1000); }
const tipEl = $('#tip');
function showTip(el) { const [k, id, lv] = el.dataset.tip.split(':'); let h = ''; if (k === 'r') h = `<b class="${RELICS[id].r}">${L(RELICS[id].name)}</b>${L(RELICS[id].desc)}`; if (k === 'o') h = `<b>${L(OPTICS[id].name)}</b>${opticDesc(id, +lv)}`; if (k === 't') h = T(id); tipEl.innerHTML = h; tipEl.hidden = false; const r = el.getBoundingClientRect(), w = tipEl.offsetWidth, hh = tipEl.offsetHeight; tipEl.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right + 10 + w > innerWidth ? r.left - w - 10 : r.right + 10)) + 'px'; tipEl.style.top = Math.max(8, Math.min(innerHeight - hh - 8, r.top)) + 'px'; }
document.addEventListener('pointerover', (e) => { const t = e.target.closest?.('[data-tip]'); if (t) showTip(t); else tipEl.hidden = true; if (e.target.closest?.('button')) audio.play('hover'); });
const modal = (html, cls = '') => { const m = document.createElement('div'); m.className = 'modal ' + cls; m.innerHTML = html; $('#modals').append(m); tipEl.hidden = true; return m; };
const closeModals = () => { $('#modals').innerHTML = ''; };
const on = (el, f) => el && el.addEventListener('click', (e) => { audio.start(); audio.play('click'); f(e); });
const pips = (n) => `<span class="lv">${'<i></i>'.repeat(n)}</span>`;
const pearl = (n, c = '') => `<span class="pearl num ${c}">${icon('pearl')} ${n}</span>`;

// Keeper portraits: a lamp-lit silhouette with each keeper's own hat and colour.
function face(id) {
  const c = KEEPERS[id].look.map((v) => Math.round(v * 255)).join(','), C = `rgb(${c})`, D = '#0b1825';
  const head = { haru: `<path d="M34 40q16-14 32 0l4 5H30z" fill="${D}"/><path d="M36 38q14-16 28 0z" fill="${C}"/><circle cx="50" cy="24" r="3.500" fill="${C}"/>`, glass: `<path d="M31 62q-5-36 19-36t19 36l-6-4q1-18-13-18T37 58z" fill="${C}"/><circle cx="43" cy="47" r="6" fill="none" stroke="${C}" stroke-width="2.500"/><circle cx="57" cy="47" r="6" fill="none" stroke="${C}" stroke-width="2.500"/>`, merchant: `<path d="M22 39h56l-9-5-4-13q-15-6-30 0l-4 13z" fill="${D}"/><path d="M32 34h36v4H32z" fill="${C}"/>`, storm: `<path d="M28 66q-6-44 22-46 28 2 22 46l-9-8q2-22-13-24-15 2-13 24z" fill="${D}"/><path d="M54 8l-9 13h6l-3 9 10-13h-6z" fill="${C}"/>`, twins: `<path d="M36 40q14-17 28 0l-3-1q-11-8-22 0z" fill="${C}"/><circle cx="29" cy="42" r="6" fill="${C}"/><circle cx="71" cy="42" r="6" fill="${C}"/>`, automaton: `<rect x="35" y="30" width="30" height="9" rx="3" fill="${D}"/><rect x="48" y="17" width="4" height="13" fill="${C}"/><circle cx="50" cy="15" r="4" fill="${C}"/>` }[id];
  const sk = id === 'automaton' ? '#9fb0bb' : '#d8a883', eyes = id === 'automaton' ? `<circle cx="44" cy="48" r="3.500" fill="${C}"/><circle cx="56" cy="48" r="3.500" fill="${C}"/>` : '<circle cx="44.500" cy="49" r="1.700" fill="#1a1210"/><circle cx="55.500" cy="49" r="1.700" fill="#1a1210"/>';
  return `<svg class="face" viewBox="0 0 100 100"><defs><radialGradient id="k${id}" cx=".72" cy=".25"><stop offset="0" stop-color="${C}" stop-opacity=".85"/><stop offset="1" stop-color="${D}"/></radialGradient><clipPath id="c${id}"><circle cx="50" cy="50" r="46"/></clipPath></defs><circle cx="50" cy="50" r="46" fill="url(#k${id})"/><g clip-path="url(#c${id})"><path d="M14 104q4-32 36-32t36 32z" fill="#16303f"/><path d="M36 76q14 10 28 0l2 7q-16 9-32 0z" fill="${C}"/><rect x="44" y="60" width="12" height="15" fill="${sk}"/><path d="M36 46q0 21 14 21t14-21q0-12-14-12T36 46z" fill="${sk}"/><path d="M50 34q14 0 14 12 0 21-14 21 9-8 9-20 0-9-9-13z" fill="#fff" opacity=".2"/>${eyes}<path d="M46 59q4 2.500 8 0" stroke="#1a1210" stroke-width="1.600" fill="none"/>${head}</g><circle cx="50" cy="50" r="46" fill="none" stroke="${C}" stroke-width="2"/></svg>`;
}

// ------------------------------------------------------------------ screens
function go(s) {
  screen = s; drag = null; sel = null; world.drag = null; $('#pop').hidden = true;
  $('#title').hidden = s !== 'title'; $('#hud').hidden = s !== 'night'; $('#build').hidden = s !== 'build'; $('#relics').hidden = !(s === 'night' || s === 'build');
  ui.classList.toggle('building', s === 'build'); ui.classList.remove('dragging');
  world.showSlots = s === 'build'; world.titleTo = s === 'title' ? 1 : 0; world.dawnTo = s === 'build' || s === 'win' ? 1 : 0; world.buildTo = s === 'build' ? 1 : 0;
  audio.mood = s === 'night' ? 'night' : s === 'over' ? 'over' : 'dawn'; if (s !== 'night') { audio.boss = false; audio.beam(false); $('#hint').hidden = true; }
  nums.length = 0;
}
function title() {
  g = null; closeModals(); go('title'); world.build = 0;
  $('#title').innerHTML = `<h1>${T('title')}</h1><div class="en">${T('sub')}</div><nav>
    ${S.run ? `<button data-a="cont">${T('cont')}<small>${T(S.run.phase === 'win' ? 'win' : 'night', { n: S.run.night })}</small></button>` : ''}
    <button data-a="play">${T('play')}</button><button data-a="daily">${T('daily')}<small>${new Date().toISOString().slice(0, 10)}</small></button>
    <button data-a="log">${T('log')}<small>${S.meta.lv}/${LOG.length}</small></button><button data-a="settings">${T('settings')}</button>${bridge ? `<button data-a="quit">${T('quit')}</button>` : ''}</nav>
    <div class="foot">${S.meta.best ? `${T('best')} <span class="num">${S.meta.best.toLocaleString()}</span> · ` : ''}v1.0</div>`;
  const A = { cont: resume, play: keepers, daily: () => begin(daily()), log: logbook, settings, quit: () => bridge.quit() };
  $$('#title [data-a]').forEach((b) => on(b, () => A[b.dataset.a]()));
}
const keeperOpen = (k) => !KEEPERS[k].need || S.meta.flags[KEEPERS[k].need];
function daily() {
  const d = new Date().toISOString().slice(0, 10), h = hashSeed('beamkeeper' + d), ks = Object.keys(KEEPERS);
  return { seed: h, keeper: ks[h % ks.length], tide: 0, daily: d, optics: Object.keys(OPTICS), relics: Object.keys(RELICS) };
}
function keepers() {
  let k = S.set.keeper && keeperOpen(S.set.keeper) ? S.set.keeper : 'haru', tide = Math.min(S.set.tide || 0, S.meta.tide);
  const m = modal('<div class="sheet"></div>');
  const draw = () => {
    const K = KEEPERS[k], open = keeperOpen(k);
    $('.sheet', m).innerHTML = `<h2>${T('choose')}</h2><p></p><div class="keepers">${Object.keys(KEEPERS).map((id) => `<button class="keeper ${id === k ? 'sel' : ''} ${keeperOpen(id) ? '' : 'locked'}" data-k="${id}">${face(id)}<b>${keeperOpen(id) ? L(KEEPERS[id].name) : T('locked')}</b></button>`).join('')}</div>
      <div class="kd"><div>${open ? `<h3>${L(K.name)}</h3><p style="margin:.4em 0;max-width:36em">${L(K.desc)}</p><p style="color:var(--mut)">${T('startWith')}: ${K.start.map(([o, l]) => `<span data-tip="o:${o}:${l}"><img src="${IMG[o]}" alt="" style="width:2.6em;vertical-align:middle"> ${L(OPTICS[o].name)}</span>`).join(', ')}</p>` : `<h3>${T('locked')}</h3><p>${T('unlockBy', { u: L(K.unlock) })}</p>`}</div>
      <div><div class="tide"><button class="btn" data-d="-1" ${tide <= 0 ? 'disabled' : ''} aria-label="-">−</button><div style="text-align:center"><small>${T('tide')}</small><br><b class="num">${tide}</b></div><button class="btn" data-d="1" ${tide >= S.meta.tide || tide >= 10 ? 'disabled' : ''} aria-label="+">+</button></div><small style="display:block;max-width:16em;margin-top:.4em;color:var(--mut)">${L(TIDES[tide])}${tide >= S.meta.tide && tide < 10 ? `<br>${T('tideLock')}` : ''}</small></div></div>
      <div class="row end"><button class="btn" data-x="back">${T('back')}</button><button class="btn go" data-x="go" ${open ? '' : 'disabled'}>${T('begin')}</button></div>`;
    $$('[data-k]', m).forEach((b) => on(b, () => { k = b.dataset.k; draw(); }));
    $$('[data-d]', m).forEach((b) => on(b, () => { tide += +b.dataset.d; draw(); }));
    on($('[data-x=back]', m), closeModals);
    on($('[data-x=go]', m), () => { S.set.keeper = k; S.set.tide = tide; begin({ seed: (Math.random() * 2 ** 32) >>> 0, keeper: k, tide, optics: unlockedOptics(), relics: unlockedRelics() }); });
  };
  draw();
}
function begin(o) {
  closeModals(); audio.start(); ended = false; unlockedNow = []; g = new Game(o); S.meta.runs++; S.run = g.toJSON(); save();
  world.build = 0; world.dawn = Math.min(world.dawn, 0.5);
  const go1 = () => startNight();
  if (!S.meta.tips.story) {
    S.meta.tips.story = 1; $('#title').hidden = true; const d = document.createElement('div'); d.id = 'story';
    d.innerHTML = `<div>${L(TX.story).map((l, i) => `<p style="animation-delay:${0.3 + i * 1.5}s">${l}</p>`).join('')}<p style="animation-delay:5s"><small>${T('storySkip')}</small></p></div>`; ui.append(d);
    d.addEventListener('click', () => { d.style.opacity = 0; d.style.pointerEvents = 'none'; setTimeout(() => d.remove(), 1200); go1(); }, { once: true });
  } else go1();
}
function resume() {
  closeModals(); audio.start(); ended = false; unlockedNow = [];
  try { g = Game.fromJSON(S.run); } catch { S.run = null; save(); title(); return; }
  if (g.phase === 'win') { victory(); return; }
  if (g.night === 1) startNight(); else toBuild(true);
}
function startNight() {
  g.startNight(omen); omen = 'calm'; go('night'); mouse.foc = false; hudStatic(); speed = S.set.speed || 1;
  if (g.night === 1) { tip('h_aim', 9); setTimeout(() => screen === 'night' && tip('h_mirror', 10, { o: L(OPTICS[g.optics[0]?.id || 'mirror'].name) }), 9500); setTimeout(() => screen === 'night' && tip('h_focus', 9), 20000); } else if (g.night === 2) tip('h_flare', 10);
}
function endNight() {
  checkAch(); ach('first_dawn'); const n = g.night - 1, m = S.meta; m.bestNight = Math.max(m.bestNight, n);
  addXp(8 + n * 2 + (n % 5 ? 0 : 25)); if (n >= 10) m.flags.night10 = 1; if (n >= 20) ach('endless20'); if (n >= 30) ach('endless30');
  if (n % 5 === 0 && g.report.hurt === 0) ach('flawless');
  S.run = g.toJSON(); save(); audio.play(g.phase === 'win' ? 'win' : 'dawn');
  if (g.phase === 'win') { onWin(); setTimeout(() => victory(), 1500); go('win'); } else toBuild();
}
function onWin() {
  const m = S.meta; m.wins++; m.flags.win = 1; m.keeperWins[g.keeper] = 1; if (!g.daily) m.tide = Math.max(m.tide, Math.min(10, g.tide + 1)); if (g.tide >= 3) m.flags.tide3 = 1; if (g.tide >= 5) ach('tide5'); if (g.tide >= 10) ach('tide10');
  if (!g.stats.flares) ach('noflare'); if (g.stats.maxOptics <= 4) ach('three'); if (Object.keys(KEEPERS).every((k) => m.keeperWins[k])) ach('allkeepers'); addXp(80); save();
}

// ------------------------------------------------------------------ dawn
function toBuild(resumed) {
  go('build'); omen = 'calm'; renderBuild();
  if (g.picks.length) setTimeout(pickRelic, resumed ? 100 : 1100); else tipsBuild();
}
function tipsBuild() { tip('h_buy', 14); if (S.meta.tips.h_buy && g.night > 2) tip('h_preview', 12); }
function pickRelic() {
  if (!g || !g.picks.length || $('#modals').children.length) return;
  const p = g.picks[0], m = modal(`<div class="bare"><h2 style="font-size:2em;margin-bottom:.8em">${T('pick')}</h2><div class="picks">${p.map((id, i) => `<button class="card ${RELICS[id].r}" data-i="${i}"><span class="rr">${T('r_' + RELICS[id].r)}</span>${icon(RELICS[id].icon, 'big')}<b>${L(RELICS[id].name)}</b><p>${L(RELICS[id].desc)}</p></button>`).join('')}</div><div style="margin-top:1.4em"><button class="btn" data-i="-1">${T('skip')}</button></div></div>`);
  $$('[data-i]', m).forEach((b) => on(b, () => { g.pickRelic(+b.dataset.i); pump(); closeModals(); commit(); if (g.picks.length) setTimeout(pickRelic, 250); else tipsBuild(); }));
}
const commit = () => { g.recompute(); S.run = g.toJSON(); save(); checkAch(); renderBuild(); };
function renderRelics() { $('#relics').innerHTML = g.relics.map((r) => `<div class="rel ${RELICS[r].r}" data-tip="r:${r}">${icon(RELICS[r].icon)}</div>`).join(''); }
function renderBuild() {
  renderRelics(); const n = g.night, rep = g.report, boss = g.bossOf(n), can = (c) => g.pearls >= c;
  const rc = g.rerollCost(), ac = g.anchorCost();
  $('#build').innerHTML = `<div class="tl"><div class="hp">${icon('heart')}<b class="num">${Math.ceil(g.hp)}</b><small>/ ${g.maxHp}</small></div><div class="bar" id="hpb"><i style="transform:scaleX(${g.hp / g.maxHp});background:linear-gradient(90deg,#e0573d,#ffab6a)"></i></div></div>
  <div class="tr"><div style="font-size:1.7em">${pearl(g.pearls)}</div><button class="chipbtn on" data-a="pause">Esc</button></div>
  <div class="report"><h2>${T('dawn', { n: n - 1 })}</h2>${rep ? `<p>${T('repLine', { k: rep.kills, b: rep.base, i: rep.interest, o: rep.omen ? T('repOmen', { o: rep.omen }) : '' })}</p>` : ''}${n - 2 < JOURNAL.length ? `<p class="jr">“${L(JOURNAL[n - 2])}”</p>` : ''}</div>
  <div class="omens"><h3>${boss ? T('bossnext', { b: L(ENEMIES[boss].name) }) : T('omens')}</h3>${boss ? `<div class="omen sel" style="border-color:#c2503c;background:rgba(60,16,14,.9)">${icon('moon')}<b>${L(ENEMIES[boss].name)}</b><span class="bad">${L(ENEMIES[boss].desc)}</span></div>` : g.omens.map((o) => `<button class="omen ${o === omen ? 'sel' : ''}" data-o="${o}">${icon(OMENS[o].icon)}<b>${L(OMENS[o].name)}</b><span class="bad" ${o === 'calm' ? 'style="color:var(--mut)"' : ''}>${L(OMENS[o].bad)}</span>${o === 'calm' ? '' : `<span class="good">${L(OMENS[o].good)}</span>`}</button>`).join('')}</div>
  <div class="dock"><div class="bench"><h3>${T('bench')} · ${T('afloat')} <b class="num">${g.optics.length}/${g.cap}</b></h3><div class="g">${g.bench.map((o, i) => `<div class="cell ${o ? 'full' : ''}" data-b="${i}" ${o ? `data-tip="o:${o.id}:${o.lv}"` : ''}>${o ? `<img src="${IMG[o.id]}" alt="${L(OPTICS[o.id].name)}">${pips(o.lv)}` : ''}</div>`).join('')}</div></div>
  <div class="shop">${g.shop.map((s, i) => { const c = g.price(s), R = s.kind === 'relic' ? RELICS[s.id] : OPTICS[s.id], up = s.kind === 'optic' && !s.sold && g.canMerge(s.id, s.lv); return `<button class="card ${R.r} ${s.sold ? 'sold' : ''}" data-s="${i}"><span class="rr">${s.kind === 'relic' ? T('relic') : T('r_' + R.r)}</span>${up ? `<span class="up">${T('levelup')}</span>` : ''}${s.kind === 'relic' ? icon(R.icon, 'big') : `<img src="${IMG[s.id]}" alt="">`}<b>${L(R.name)}${s.lv === 2 ? ' II' : ''}</b><p>${s.kind === 'relic' ? L(R.desc) : opticDesc(s.id, s.lv)}</p><span class="cost">${pearl(c, can(c) ? '' : 'poor')}</span></button>`; }).join('')}</div>
  <div class="acts"><div class="sellzone">${T('sell')}</div><button class="btn" data-a="reroll" ${can(rc) ? '' : 'disabled'}>${icon('turn')}<small>${T('reroll')}</small>${rc ? pearl(rc) : `<small>${T('free')} ${g.free}</small>`}</button><button class="btn" data-a="anchor" data-tip="t:anchorTip" ${can(ac) && g.anchors < MAX_ANCHORS ? '' : 'disabled'}>${icon('anchor')}<small>${T('anchor')}</small>${g.anchors < MAX_ANCHORS ? pearl(ac) : ''}</button><button class="btn go" data-a="start">${T('start')}</button></div></div>`;
  $$('[data-o]', $('#build')).forEach((b) => on(b, () => { omen = b.dataset.o; renderBuild(); }));
  $$('[data-s]', $('#build')).forEach((b) => b.addEventListener('click', () => {
    audio.start(); const i = +b.dataset.s, r = g.buy(i); if (r === 'ok') { audio.play('buy'); pump2(); if (g.shop[i].kind === 'optic') { tip('h_preview', 13); if (OPTICS[g.shop[i].id].rot) setTimeout(() => tip('h_rotate', 10), 400); } commit(); } else if (r !== 'no') { audio.play('no'); showHint(T(r), 2.5); }
  }));
  const A = { reroll: () => { g.reroll(); commit(); }, anchor: () => { if (g.buyAnchor()) { audio.play('buy'); commit(); } }, start: () => { if (g.picks.length) pickRelic(); else startNight(); }, pause };
  $$('[data-a]', $('#build')).forEach((b) => on(b, () => A[b.dataset.a]()));
}
function pump2() { for (const e of g.events) if (e.t === 'merge') audio.play('merge'); pump(); }

// ------------------------------------------------------------------ dragging optics around
const slotAt = (x, y) => { const [wx, wz] = world.pick(x, y, 0.5); let b = -1, bd = 1.75; for (const s of SLOTS) { const d = Math.hypot(s.x - wx, s.z - wz); if (d < bd) { bd = d; b = s.i; } } return b; };
const overUI = (x, y) => !!document.elementFromPoint(x, y)?.closest('.dock,.omens,.card,#pop,.btn,.chipbtn,.modal,#relics');
function startDrag(o, x, y) { drag = { o, x0: x, y0: y, moved: false, rot: o.rot }; }
function moveDrag(x, y) {
  if (!drag) return; if (!drag.moved && Math.hypot(x - drag.x0, y - drag.y0) < 7) return;
  if (!drag.moved) { drag.moved = true; ui.classList.add('dragging'); $('#pop').hidden = true; sel = null; tipEl.hidden = true; audio.play('click'); }
  const zone = document.elementFromPoint(x, y), dock = zone?.closest('.dock'); drag.sell = !!zone?.closest('.sellzone'); drag.cell = zone?.closest('[data-b]')?.dataset.b ?? null; drag.dock = !!dock;
  $('.sellzone')?.classList.toggle('over', drag.sell); $$('.cell.over').forEach((c) => c.classList.remove('over')); if (drag.cell !== null) zone.closest('[data-b]').classList.add('over');
  const slot = dock ? -1 : slotAt(x, y), [wx, wz] = world.pick(x, y, 1), gh = $('#ghost'); gh.hidden = !dock; gh.style.left = x + 'px'; gh.style.top = y + 'px'; if (dock) gh.innerHTML = `<img src="${IMG[drag.o.id]}" alt="">`;
  world.drag = { o: drag.o, x: wx, z: wz, slot };
}
function endDrag() {
  const d = drag; drag = null; world.drag = null; $('#ghost').hidden = true; ui.classList.remove('dragging'); if (!d) return;
  if (!d.moved) { if (d.o.slot >= 0) select(d.o); return; }
  const w = d.last; if (d.sell) { g.sell(d.o); audio.play('pearl'); } else if (d.dock) g.stow(d.o, d.cell !== null ? +d.cell : -1); else if (w >= 0) { if (g.place(d.o, w)) { audio.play('place'); world.rings.add(SLOTS[w].x, SLOTS[w].z, 0.4, 2, 0.5, 1, 1, 1, 0.9); } else { audio.play('no'); showHint(T('cap'), 4); } }
  commit();
}
function select(o) {
  sel = o; const p = $('#pop'), rot = OPTICS[o.id].rot; p.hidden = false;
  p.innerHTML = `<h3>${L(OPTICS[o.id].name)} ${'◆'.repeat(o.lv)}</h3><p>${opticDesc(o.id, o.lv)}</p><div class="row">${rot ? `<button class="btn" data-r="-1" aria-label="${T('left')}">${icon('turn', 'flip')}</button><button class="btn" data-r="1" aria-label="${T('right')}">${icon('turn')}</button>` : ''}<button class="btn" data-r="stow">${T('stow')}</button><button class="btn" data-r="sell">${T('sellb')} ${g.sellValue(o)}</button></div>`;
  const s = SLOTS[o.slot], [x, y] = world.project(s.x, 0, s.z), w = p.offsetWidth, h = p.offsetHeight; p.style.left = Math.max(w / 2 + 8, Math.min(innerWidth - w / 2 - 8, x)) + 'px'; p.style.top = Math.max(8, y + 42 + h > innerHeight * 0.66 ? y - h - 62 : y + 42) + 'px';
  $$('[data-r]', p).forEach((b) => on(b, () => { const r = b.dataset.r; if (r === 'stow') { if (!g.stow(o)) { showHint(T('full'), 3); return; } } else if (r === 'sell') { g.sell(o); audio.play('pearl'); } else { rotate(o, +r); return; } p.hidden = true; sel = null; commit(); }));
}
function rotate(o, d) { if (!o || !OPTICS[o.id].rot) return; g.rotate(o, d); audio.play('rotate'); S.run = g.toJSON(); save(); }
const rotTarget = () => { if (drag) return drag.o; const s = slotAt(mouse.x, mouse.y); return (s >= 0 && g.at.get(s)) || sel; };

// ------------------------------------------------------------------ night HUD
let H = {};
function hudStatic() {
  renderRelics(); const auto = g.keeper === 'automaton', dry = g.omen === 'dry';
  $('#hud').innerHTML = `<div class="tl"><div class="hp">${icon('heart')}<b class="num" id="hpn"></b><small>/ ${g.maxHp}</small></div><div class="bar" id="hpbar"><i class="lag"></i><i></i></div></div>
  <div class="tc"><h2>${T('night', { n: g.night })}</h2><div class="om">${g.omen !== 'calm' ? `${icon(OMENS[g.omen].icon)} ${L(OMENS[g.omen].name)} · ${L(OMENS[g.omen].bad)}` : ''}</div><div class="bar" id="prog"><i></i></div><div id="bossbar" hidden><b></b><div class="bar"><i></i></div></div></div>
  <div class="tr"><div id="prl" style="font-size:1.6em"></div><div style="font-size:.9em;text-shadow:0 1px 3px #000">${T('dps')} <b class="num" id="dps">0</b></div><div class="row" style="justify-content:flex-end"><button class="chipbtn" data-a="speed">${T('speed')} <b id="spd"></b></button><button class="chipbtn" data-a="pause">Esc</button></div></div>
  <div class="bc"><div class="oil"><div style="margin-bottom:.25em">${auto ? T('autoHint') : dry ? T('dryHint') : T('oilHint')}</div>${auto ? '' : '<div class="bar"><i></i></div>'}</div><button class="flare" data-a="flare" aria-label="${T('flare')}">${icon('star')}<kbd>Space</kbd></button></div>
  <button id="touchfocus">${T('focus')}</button>`;
  const q = (s) => $(s, $('#hud'));
  H = { hpn: q('#hpn'), hp: q('#hpbar i:last-child'), lag: q('#hpbar .lag'), prog: q('#prog i'), prl: q('#prl'), dps: q('#dps'), oil: q('.oil .bar i'), oilB: q('.oil'), fl: q('.flare'), boss: q('#bossbar'), bossN: q('#bossbar b'), bossI: q('#bossbar i'), spd: q('#spd') };
  on(q('[data-a=pause]'), pause); on(q('[data-a=speed]'), toggleSpeed); q('[data-a=flare]').addEventListener('pointerdown', (e) => { e.stopPropagation(); flare(); });
  const tf = q('#touchfocus'); tf.addEventListener('pointerdown', (e) => { e.stopPropagation(); mouse.tf = true; tf.classList.add('down'); if (auto) g.flip(); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) tf.addEventListener(k, () => { mouse.tf = false; tf.classList.remove('down'); });
}
function toggleSpeed() { speed = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1; S.set.speed = speed; save(); }
function flare() { if (screen !== 'night' || paused) return; if (!g.flare()) audio.play('no'); }
const put = (el, v) => { if (el && el._v !== v) { el._v = v; el.textContent = v; } };
const sx = (el, v) => { if (el) { const s = `scaleX(${Math.max(0, Math.min(1, v)).toFixed(3)})`; if (el._s !== s) { el._s = s; el.style.transform = s; } } };
function hud() {
  put(H.hpn, Math.ceil(g.hp)); sx(H.hp, g.hp / g.maxHp); sx(H.lag, g.hp / g.maxHp); sx(H.prog, 1 - (g.queue.length + g.enemies.length * 0.5) / Math.max(1, g.total)); if (H.prl._p !== g.pearls) { H.prl._p = g.pearls; H.prl.innerHTML = pearl(g.pearls); }
  put(H.dps, fmt(g.dps)); put(H.spd, speed + 'x'); sx(H.oil, g.oil / g.maxOil); H.oilB.classList.toggle('foc', g.focusing); const p = 1 - g.flareCd / g.flareMax; H.fl.style.setProperty('--p', (p * 100).toFixed(0) + '%'); H.fl.classList.toggle('ready', p >= 1);
  H.boss.hidden = !g.boss; if (g.boss) { put(H.bossN, L(ENEMIES[g.boss.type].name)); sx(H.bossI, g.boss.hp / g.boss.max); }
}
function overlay(dt) {
  cx.clearRect(0, 0, innerWidth, innerHeight); if (!g) return; const u = Math.min(innerWidth / 1280, innerHeight / 720), U = Math.max(0.75, u);
  if (screen === 'night') {
    for (const e of g.enemies) if (!e.dead && !e.boss && !e.sub && e.hp < e.max * 0.99 && (e.max > 60 * g.hpMul || e.elite)) { const [x, y] = world.project(e.x, 1.2 + e.r, e.z), w = (18 + e.r * 14) * U; cx.fillStyle = 'rgba(2,8,14,.75)'; cx.fillRect(x - w / 2 - 1, y - 1, w + 2, 5 * U); cx.fillStyle = e.elite ? '#ff6a4d' : '#f0d9a8'; cx.fillRect(x - w / 2, y, w * Math.max(0, e.hp / e.max), 3 * U); }
    for (const s of g.ships) {
      const [x, y] = world.project(s.x, 2.6, s.z), m = 26 * U, X = Math.max(m, Math.min(innerWidth - m, x)), Y = Math.max(m + 50 * U, Math.min(innerHeight - m, y)); cx.fillStyle = '#9ff0c4';
      if (X !== x || Y !== y) { const a = Math.atan2(y - Y, x - X); cx.save(); cx.translate(X, Y); cx.rotate(a); cx.beginPath(); cx.moveTo(12 * U, 0); cx.lineTo(-7 * U, 8 * U); cx.lineTo(-7 * U, -8 * U); cx.fill(); cx.restore(); } else for (let i = 0; i < 3; i++) { cx.globalAlpha = i < s.hp ? 1 : 0.25; cx.beginPath(); cx.arc(X + (i - 1) * 9 * U, Y, 3 * U, 0, 7); cx.fill(); } cx.globalAlpha = 1;
    }
  }
  cx.textAlign = 'center'; let w = 0;
  for (const n of nums) { n.t += dt; if (n.t > 0.8) continue; nums[w++] = n; const [x, y] = world.project(n.x, n.y + n.t * 1.6, n.z), a = n.t < 0.5 ? 1 : 1 - (n.t - 0.5) / 0.3, p = 1 + 0.5 * Math.max(0, 1 - n.t * 9), s = (n.big ? 19 : 13) * U * p * (n.pearl ? 1.4 : 1); cx.globalAlpha = a; cx.font = `700 ${s}px "Gowun Batang",serif`; cx.lineWidth = 3 * U; cx.strokeStyle = 'rgba(3,8,14,.8)'; cx.strokeText(n.v, x, y); cx.fillStyle = n.pearl ? '#c9f0ff' : n.big ? '#ffd27a' : '#fff6e0'; cx.fillText(n.v, x, y); }
  nums.length = w; cx.globalAlpha = 1;
}

// ------------------------------------------------------------------ menus
function pause() {
  if (paused) { paused = false; closeModals(); audio.suspend(false); return; } if (!(screen === 'night' || screen === 'build') || $('#modals').children.length) return;
  paused = true; audio.beam(false); const night = screen === 'night';
  const m = modal(`<div class="sheet" style="min-width:min(26em,90vw)"><h2>${T('paused')}</h2><p>${night ? T('nightWarn') : ''}</p><div style="display:flex;flex-direction:column;gap:.55em"><button class="btn go" data-a="r">${T('resume')}</button><button class="btn" data-a="s">${T('settings')}</button><button class="btn" data-a="t">${T('toTitle')}</button><button class="btn" data-a="x">${T('abandon')}</button></div><p style="margin-top:1.1em;max-width:30em;font-size:.88em;white-space:normal">${T('ctl')}</p></div>`);
  on($('[data-a=r]', m), pause); on($('[data-a=s]', m), () => settings()); on($('[data-a=t]', m), () => { paused = false; save(); title(); });
  let sure = false; on($('[data-a=x]', m), (e) => { if (!sure) { sure = true; e.target.textContent = T('sure'); return; } paused = false; closeModals(); g.phase = 'over'; finish(false); });
}
function settings() {
  const m = modal('<div class="sheet"></div>'), s = S.set;
  const seg = (k, opts) => `<div class="seg">${opts.map(([v, t]) => `<button class="btn ${s[k] === v ? 'sel' : ''}" data-k="${k}" data-v="${v}">${t}</button>`).join('')}</div>`, yn = (k) => seg(k, [[1, T('on')], [0, T('off')]]), rg = (k) => `<input type="range" min="0" max="1" step="0.05" value="${s[k]}" data-k="${k}" aria-label="${T(k)}">`;
  let sure = false;
  const draw = () => {
    $('.sheet', m).innerHTML = `<h2>${T('settings')}</h2><p></p><div class="set"><span>${T('lang')}</span>${seg('lang', [[0, '한국어'], [1, 'English']])}<span>${T('master')}</span>${rg('master')}<span>${T('music')}</span>${rg('music')}<span>${T('sfx')}</span>${rg('sfx')}<span>${T('quality')}</span>${seg('quality', [[0, T('q0')], [1, T('q1')], [2, T('q2')]])}<span>${T('shake')}</span>${yn('shake')}<span>${T('flash')}</span>${yn('flash')}<span>${T('nums')}</span>${yn('nums')}<span>${T('focusMode')}</span>${seg('toggle', [[0, T('hold')], [1, T('toggle')]])}<span>${T('full2')}</span><div class="seg"><button class="btn" data-f>${T('on')} / ${T('off')}</button></div></div><div class="row end" style="justify-content:space-between">${g ? '<span></span>' : `<button class="btn" data-z>${T(sure ? 'reset2' : 'reset')}</button>`}<button class="btn go" data-c>${T('close')}</button></div>`;
    $$('[data-v]', m).forEach((b) => on(b, () => { s[b.dataset.k] = +b.dataset.v; if (b.dataset.k === 'quality') s.manualq = 1; apply(); draw(); }));
    $$('input', m).forEach((i) => i.addEventListener('input', () => { s[i.dataset.k] = +i.value; apply(); }));
    on($('[data-f]', m), () => { if (bridge?.fullscreen) bridge.fullscreen(); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); });
    on($('[data-c]', m), () => { m.remove(); if (!g) title(); else if (screen === 'build') renderBuild(); else if (screen === 'night') hudStatic(); if (paused && !$('#modals').children.length) paused = false; });
    on($('[data-z]', m), () => { if (!sure) { sure = true; draw(); return; } S.meta = blankMeta(); S.run = null; save(); m.remove(); title(); });
  };
  let q = s.quality; const apply = () => { audio.setVol(s); world.shakeAmt = s.shake; world.flashAmt = s.flash; if (q !== s.quality) { q = s.quality; world.quality(q); } document.documentElement.lang = s.lang ? 'en' : 'ko'; save(); };
  draw();
}
function logbook() {
  const m = modal('<div class="sheet"></div>'); let tab = 'optics'; FACES ||= world.portraits(Object.keys(ENEMIES), ENEMIES); world.resize();
  const it = (img, name, desc, off, cls = '') => `<div class="item ${off ? 'off' : ''}">${img}<div><b class="${cls}">${name}</b><p>${desc}</p></div></div>`;
  const draw = () => {
    const M = S.meta, uo = unlockedOptics(), lr = lockedRelics(); let h = '';
    if (tab === 'optics') h = Object.keys(OPTICS).map((o) => { const k = uo.includes(o); return it(`<img src="${IMG[o]}" alt="">`, k ? L(OPTICS[o].name) : '?', k ? opticDesc(o, 1) : T('unkU'), !k, OPTICS[o].r); }).join('');
    if (tab === 'relics') h = Object.keys(RELICS).map((r) => { const k = !lr.has(r); return it(icon(RELICS[r].icon, RELICS[r].r), k ? L(RELICS[r].name) : '?', k ? L(RELICS[r].desc) : T('unkU'), !k, RELICS[r].r); }).join('');
    if (tab === 'foes') h = Object.keys(ENEMIES).filter((e) => e !== 'jellet').map((e) => { const k = M.seenE[e]; return it(`<img src="${FACES[e]}" alt="">`, k ? `${L(ENEMIES[e].name)} <small style="color:var(--mut)">×${k}</small>` : '?', k ? L(ENEMIES[e].desc) : T('unk'), !k); }).join('');
    if (tab === 'achs') h = Object.keys(ACHIEVEMENTS).map((a) => it(icon('star', M.ach[a] ? 'rare' : ''), L(ACHIEVEMENTS[a].name), L(ACHIEVEMENTS[a].desc), !M.ach[a])).join('');
    if (tab === 'records') h = `<div class="stats">${[['best', M.best], ['bestNight', M.bestNight], ['runs', M.runs], ['wins', M.wins], ['tide', M.tide], ['totKills', M.kills], ['totShips', M.ships], ['dailyBest', M.daily[new Date().toISOString().slice(0, 10)] || 0]].map(([k, v]) => `<span>${T(k)}</span><b class="num">${v.toLocaleString()}</b>`).join('')}</div>`;
    $('.sheet', m).innerHTML = `<h2>${T('log')}</h2><p style="margin-bottom:.4em">${T('logLv', { n: M.lv })}${M.lv < LOG.length ? ` · ${M.xp}/${logNeed(M.lv)}` : ''}</p><div class="tabs">${['optics', 'relics', 'foes', 'achs', 'records'].map((t) => `<button class="btn ${t === tab ? 'sel' : ''}" data-t="${t}">${T(t)}</button>`).join('')}</div><div class="grid">${h}</div><div class="row end"><button class="btn go" data-c>${T('close')}</button></div>`;
    $$('[data-t]', m).forEach((b) => on(b, () => { tab = b.dataset.t; draw(); })); on($('[data-c]', m), closeModals);
  };
  draw();
}
const srcName = (k) => (k === 'direct' ? T('direct') : k === 'flare' ? T('flareS') : OPTICS[k] ? L(OPTICS[k].name) : RELICS[k] ? L(RELICS[k].name) : L((ENEMIES[k] || { name: [k, k] }).name));
function summary() {
  const s = g.stats, tot = { ...s.dmg }; if (g.phase === 'over') for (const k in g.nightDmg) tot[k] = (tot[k] || 0) + g.nightDmg[k];
  const d = Object.entries(tot).sort((a, b) => b[1] - a[1]).slice(0, 6), all = Object.values(tot).reduce((a, b) => a + b, 0) || 1, mm = Math.floor(s.time / 60), ss = String(Math.floor(s.time % 60)).padStart(2, '0');
  return `<div style="display:flex;gap:2.6em;flex-wrap:wrap"><div class="stats">${[['score', g.score().toLocaleString()], ['slain', s.kills], ['ships', s.ships], ['topdps', fmt(s.bestDps)], ['beams', s.maxSegs], ['chain', s.maxChain], ['time', `${mm}:${ss}`]].map(([k, v]) => `<span>${T(k)}</span><b class="num">${v}</b>`).join('')}</div>
  <div class="dist"><h3 style="margin-bottom:.5em">${T('damage')}</h3>${d.map(([k, v]) => `<div><span>${srcName(k)}</span><span class="bar"><i style="transform:scaleX(${v / d[0][1]})"></i></span><span class="num">${Math.round(v / all * 100)}%</span></div>`).join('')}</div></div>
  <div class="row" style="margin-top:.5em">${g.optics.map((o) => `<span class="cell full" data-tip="o:${o.id}:${o.lv}" style="width:3.3em;height:3.3em;cursor:default"><img src="${IMG[o.id]}" alt="">${pips(o.lv)}</span>`).join('')}</div>`;
}
const unlockHtml = () => (unlockedNow.length ? `<h3 style="margin-top:1em">${T('unlocked')}</h3><div class="unl">${unlockedNow.map(([k, id]) => `<div class="item">${k === 'o' ? `<img src="${IMG[id]}" alt="">` : icon(RELICS[id].icon, RELICS[id].r)}<div><b>${L((k === 'o' ? OPTICS : RELICS)[id].name)}</b><p>${k === 'o' ? opticDesc(id, 1) : L(RELICS[id].desc)}</p></div></div>`).join('')}</div>` : '');
function record() { const sc = g.score(), m = S.meta; let nb = false; if (sc > m.best) { m.best = sc; nb = m.runs > 1; } if (g.daily) m.daily[g.daily] = Math.max(m.daily[g.daily] || 0, sc); return nb; }
function finish(won) {
  if (ended) return; ended = true; addXp(5 + Math.floor(g.nightKills / 8)); checkAch(); const nb = record(); S.run = null; save(); go(won ? 'win' : 'over');
  const last = { seed: 0, keeper: g.keeper, tide: g.tide, daily: g.daily };
  const m = modal(`<div class="sheet"><h2>${T(won ? 'win' : 'over')}${nb ? ` <small class="rare" style="font-size:.5em">${T('newbest')}</small>` : ''}</h2><p>${won ? T('winSub') : T('overSub', { n: g.night })}</p>${summary()}${unlockHtml()}<div class="row end"><button class="btn" data-a="t">${T('back')}</button><button class="btn go" data-a="g">${T('again')}</button></div></div>`);
  on($('[data-a=t]', m), title); on($('[data-a=g]', m), () => { if (last.daily) begin(daily()); else begin({ seed: (Math.random() * 2 ** 32) >>> 0, keeper: last.keeper, tide: last.tide, optics: unlockedOptics(), relics: unlockedRelics() }); });
}
function victory() {
  if (!g) return; go('win'); record(); save();
  const m = modal(`<div class="sheet"><h2>${T('win')}</h2><p>${T('winSub')}</p>${summary()}${unlockHtml()}<div class="row end"><button class="btn" data-a="e">${T('endless')}</button><button class="btn go" data-a="f">${T('finish')}</button></div></div>`);
  on($('[data-a=e]', m), () => { closeModals(); unlockedNow = []; g.continueEndless(); S.run = g.toJSON(); save(); toBuild(); }); on($('[data-a=f]', m), () => { closeModals(); finish(true); });
}

// ------------------------------------------------------------------ input
const setMouse = (x, y) => { mouse.x = x; mouse.y = y; };
function down(x, y, btn, target) {
  audio.start(); if (target.closest?.('.modal,#story,#title')) return;
  if (screen === 'night' && !paused) { if (target.closest?.('button')) return; if (btn === 2) { flare(); return; } if (g.keeper === 'automaton') { g.flip(); audio.play('rotate'); return; } if (usingTouch) return; if (S.set.toggle) mouse.foc = !mouse.foc; else mouse.down = true; return; }
  if (screen === 'build' && !paused) {
    const c = target.closest?.('[data-b]'); if (c) { const o = g.bench[+c.dataset.b]; if (o) startDrag(o, x, y); return; }
    if (overUI(x, y)) return; const s = slotAt(x, y), o = s >= 0 && g.at.get(s); if (btn === 2) { rotate(o, 1); return; } if (o) startDrag(o, x, y); else { $('#pop').hidden = true; sel = null; }
  }
}
function move(x, y) { setMouse(x, y); if (drag) moveDrag(x, y); }
function up() { mouse.down = false; if (drag) { drag.last = world.drag ? world.drag.slot : -1; endDrag(); } }
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !usingTouch) { usingTouch = true; ui.classList.add('touch'); } if (e.pointerType === 'mouse' && usingTouch) { usingTouch = false; ui.classList.remove('touch'); } hidePad(); if (e.pointerType === 'touch' && e.target.closest('#touchfocus,.flare')) return; setMouse(e.clientX, e.clientY); mouse.pid = e.pointerId; down(e.clientX, e.clientY, e.button, e.target); });
addEventListener('pointermove', (e) => { if (e.isTrusted) hidePad(); if (e.pointerType === 'touch' && e.pointerId !== mouse.pid) return; move(e.clientX, e.clientY); });
addEventListener('pointerup', (e) => { if (e.pointerType === 'touch' && e.pointerId !== mouse.pid) return; up(); }); addEventListener('pointercancel', up);
addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('dragstart', (e) => e.preventDefault());
addEventListener('wheel', (e) => { if (screen === 'build' && !$('#modals').children.length) rotate(rotTarget(), e.deltaY > 0 ? 1 : -1); }, { passive: true });
addEventListener('keydown', (e) => {
  if (e.repeat) return; const k = e.code; audio.start();
  if (k === 'Escape') { const m = $('#modals').lastElementChild; if (paused && m && $('#modals').children.length > 1) m.querySelector('[data-c]')?.click(); else if (!g && m) closeModals(); else pause(); }
  if (k === 'Space' && screen === 'night' && !paused) { e.preventDefault(); flare(); }
  if (k === 'KeyF' && screen === 'night') toggleSpeed();
  if (k === 'KeyR' && screen === 'build' && !paused) rotate(rotTarget(), e.shiftKey ? -1 : 1);
});
addEventListener('blur', () => { mouse.down = false; if (screen === 'night' && !paused && !window.__noBlur) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'night' && !paused) pause(); });

// Gamepad: the stick aims at night; in menus it moves a cursor that clicks and drags like a mouse.
const pad = { on: false, prev: [], x: innerWidth / 2, y: innerHeight / 2, hot: null };
function hidePad() { if (pad.on) { pad.on = false; $('#cursor').hidden = true; } }
function gamepad(dt) {
  const p = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!p) return; const dz = (v) => (Math.abs(v) < 0.18 ? 0 : v), lx = dz(p.axes[0]), ly = dz(p.axes[1]), rx = dz(p.axes[2] || 0), ry = dz(p.axes[3] || 0);
  const b = p.buttons.map((q) => q.pressed), hit = (i) => b[i] && !pad.prev[i], rel = (i) => !b[i] && pad.prev[i]; if (lx || ly || rx || ry || b.some(Boolean)) { pad.on = true; audio.start(); }
  if (!pad.on) { pad.prev = b; return; }
  const night = screen === 'night' && !paused; $('#cursor').hidden = night;
  if (night) { const X = rx || lx, Y = ry || ly; if (Math.hypot(X, Y) > 0.3) { const [cx0, cy0] = world.project(0, 0.5, 0); setMouse(cx0 + X * 300, cy0 + Y * 300 * 0.85); } const f = b[7] || b[5]; if (g.keeper === 'automaton') { if (hit(7) || hit(5)) g.flip(); } else mouse.down = f; if (hit(0) || hit(6) || hit(4)) flare(); if (hit(3)) toggleSpeed(); } else {
    const v = 900 * dt * (innerWidth / 1280); pad.x = Math.max(4, Math.min(innerWidth - 4, pad.x + (lx * Math.abs(lx) + rx * 0.4) * v)); pad.y = Math.max(4, Math.min(innerHeight - 4, pad.y + (ly * Math.abs(ly) + ry * 0.4) * v)); const c = $('#cursor'); c.style.left = pad.x + 'px'; c.style.top = pad.y + 'px'; move(pad.x, pad.y);
    const el = document.elementFromPoint(pad.x, pad.y); if (el !== pad.hot) { pad.hot = el; el?.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); }
    if (hit(0)) { pad.el = el?.closest('button,#story'); down(pad.x, pad.y, 0, el || document.body); } if (rel(0)) { up(); if (pad.el && el?.closest('button,#story') === pad.el) pad.el.click(); } if (screen === 'build') { if (hit(4)) rotate(rotTarget(), -1); if (hit(5)) rotate(rotTarget(), 1); if (hit(3) && !$('#modals').children.length) $('[data-a=start]')?.click(); if (hit(2) && !$('#modals').children.length) $('[data-a=reroll]:not(:disabled)')?.click(); } }
  if (hit(9)) pause(); if (hit(1)) { const m = $('#modals').lastElementChild; if (paused) pause(); else if (!g && m) closeModals(); } pad.prev = b;
}

// ------------------------------------------------------------------ main loop
function preview() {
  // The dragged optic is tried out on its slot so the light can be seen before letting go.
  const d = world.drag, keep = g.optics; let list = keep;
  if (d) { const o = d.o, occ = d.slot >= 0 && g.at.get(d.slot); list = keep.filter((q) => q !== o && q !== occ); if (d.slot >= 0 && (o.slot >= 0 || occ || keep.length < g.cap)) list = [...list, { ...o, slot: d.slot }]; if (occ && o.slot >= 0) list.push({ ...occ, slot: o.slot }); }
  if (!overUI(mouse.x, mouse.y)) { const [x, z] = world.pick(mouse.x, mouse.y, 0.5); if (Math.hypot(x, z) > 1.2) preAim = Math.atan2(z, x); }
  if (d) { g.optics = list; g.cacheOptics(); } const om = g.omen; g.omen = 'calm'; g.trace(preAim, false, pv.segs, pv.lit, true); g.omen = om; if (d) { g.optics = keep; g.cacheOptics(); } g.aim = preAim; return pv.segs;
}
const demo = { a: 0.5, segs: [] };
let last = performance.now(), slowN = 0;
function loop(now) {
  requestAnimationFrame(loop); let dt = Math.min(0.05, (now - last) / 1000); const raw = (now - last) / 1000; last = now; gamepad(dt);
  world.look.set((mouse.x / innerWidth) * 2 - 1, (mouse.y / innerHeight) * 2 - 1); let segs = null, gdt = dt;
  if (!paused && g && screen === 'night') {
    if (slow > 0) { slow -= dt; gdt *= 0.25; } gdt *= speed; const [x, z] = world.pick(mouse.x, mouse.y, 0.5); if (Math.hypot(x, z) > 0.4) mouse.aim = Math.atan2(z, x);
    const input = { aim: mouse.aim, focus: mouse.down || mouse.foc || !!mouse.tf }, steps = Math.max(1, Math.ceil(gdt / 0.022)); for (let i = 0; i < steps && g.phase === 'night'; i++) g.step(gdt / steps, input); if (g.oil <= 0) mouse.foc = false;
    pump(); hud(); audio.heat = Math.min(1, g.enemies.length / 26 + (1 - g.hp / g.maxHp) * 0.3); audio.beam(true, g.focusing, g.optics.reduce((n, o) => n + (o.lit > 0 ? 1 : 0), 0), Math.log2(1 + g.dps) * 30);
    for (const e of g.enemies) if (!S.meta.seenE[e.type]) S.meta.seenE[e.type] = 0;
    if (g.phase === 'over') setTimeout(() => finish(false), 1300), (screen = 'ending'); else if (g.phase !== 'night') endNight();
  }
  if (g && (screen === 'night' || screen === 'ending')) segs = screen === 'ending' ? [] : g.segs; else if (g && screen === 'build') { segs = preview(); world.hover = overUI(mouse.x, mouse.y) ? -1 : slotAt(mouse.x, mouse.y); } else { demo.a += dt * 0.22; const c = Math.cos(demo.a), s = Math.sin(demo.a); segs = demo.segs = [{ x: 0, z: 0, dx: c, dz: s, L: 25, P: 34, w: 0.55, c: [1, 0.86, 0.55], from: -1, to: -1, end: true, n: 0 }]; if (!g) world.island.userData.lens.rotation.y = -demo.a; }
  world.frame(screen === 'night' ? gdt : dt, g, segs, paused); overlay(paused ? 0 : gdt);
  // Step the graphics down once if the machine clearly struggles.
  if (screen === 'night' && !paused) { slowN = raw > 0.034 ? slowN + 1 : Math.max(0, slowN - 2); if (slowN > 150 && S.set.quality > 0 && !S.set.manualq) { S.set.quality--; world.quality(S.set.quality); slowN = 0; save(); } }
}
document.documentElement.lang = S.set.lang ? 'en' : 'ko';
for (const id in S.meta.ach) bridge?.achieve?.(id); // catch up on anything earned while Steam was offline
title(); world.dawn = 0; world.title = 1; world.dawnTo = 0;
window.__bk = { S, SLOTS, get g() { return g; }, set g(v) { g = v; }, world, go, toBuild, startNight, finish, victory, get screen() { return screen; }, mouse, set paused(v) { paused = v; }, renderBuild, begin, audio };
requestAnimationFrame((t) => { last = t; loop(t); $('#boot')?.remove(); });
