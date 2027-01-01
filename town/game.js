{
  const { CAST, SCENES, run } = Town, { chapters, all, check } = Levels, $ = i => document.getElementById(i);
  const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), KEY = 'our-town-1';
  let sv = { done: {}, ev: {}, last: '0-0', snd: true, mine: { t: '', n: 4, p: [] } };
  try { const o = JSON.parse(localStorage.getItem(KEY)); if (o) sv = { ...sv, ...o, mine: { ...sv.mine, ...o.mine } }; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(sv)); } catch {} };
  const EV = { eat: '꿀꺽', spare: '사랑해서 안 먹음', flee: '줄행랑', tell: '유령의 제보', rumor: '소문', haunt: '괴물도 유령은 무서움', love: '사랑', still: '여전히 사랑', reject: '차임', wait: '아직도 기다림', ghostlove: '유령 커플', double: '도플갱어', mourn: '보내줌', grieve: '그리움', croc: '슬픈 척', expel: '추방', immune: '왕이라 무죄', usurp: '왕을 먹으면 왕', revive: '리스폰', forget: '기억 상실', mask: '얼굴 바꾸기', crown: '오늘의 왕', steal: '사탕 도둑', gift: '사탕 선물', santa: '산타가 잡아감', tie: '헷갈린 산타', gifted: '착한 마을' };
  $('defs').innerHTML = Art.defs; const cov = () => { const t = innerHeight > innerWidth * 1.05; if (cov.t === t) return; cov.t = t; const o = $('home').querySelector(':scope>svg'); if (o) o.remove(); $('home').insertAdjacentHTML('afterbegin', Art.cover(t)); }; cov(); addEventListener('resize', cov); Snd.on = sv.snd;

  let lv = null, free = false, P = [], undo = [], sel = null, won = false, hint = 0, res = null, view = 'home';
  const ids = () => free ? Object.keys(CAST) : lv.ch, scs = () => free ? Object.keys(SCENES) : lv.sc, N = () => free ? sv.mine.n : lv.n;
  const blank = () => ({ scene: null, who: [] });
  const go = v => { view = v; $('toast').classList.remove('on'); for (const k of ['home', 'map', 'play']) $(k).hidden = k !== v; if (v === 'map') drawMap(); };
  const open = i => i === 0 || chapters[i - 1].L.filter(l => sv.done[l.id]).length >= 2;
  const nextL = () => all.find(l => !sv.done[l.id] && open(l.ci)) || all.find(l => !sv.done[l.id]) || all[0];

  function drawMap() {
    $('chaps').innerHTML = chapters.map((c, i) => { const o = open(i), d = c.L.filter(l => sv.done[l.id]).length;
      return `<section class="chap" style="--h:${c.hue}"><h3>${c.c}<small>${o ? `${d}/${c.L.length}` : '앞 마을 이야기 2개를 완성하면 열림'}</small></h3><ul>${c.L.map(l => `<li><button data-l="${l.id}" ${o ? '' : 'disabled'} class="${o ? '' : 'un'}">${sv.done[l.id] ? pic(l) : Art.bg(l.sc[0]).replace('0 0 320 240', '0 40 320 160')}<span class="${sv.done[l.id] ? 'ok' : ''}">${o ? l.t : '아직 모르는 이야기'}</span></button></li>`).join('')}</ul></section>`; }).join('') +
      `<section class="chap" style="--h:165"><h3>사건 모음<small>${Object.keys(EV).filter(k => sv.ev[k]).length}/${Object.keys(EV).length}</small></h3><div class="ev">${Object.entries(EV).map(([k, n]) => `<b class="${sv.ev[k] ? '' : 'no'}">${sv.ev[k] ? n : '?'}</b>`).join('')}</div></section>`;
  }
  const pic = l => { const i = l.s.length - 1, r = run(l.ch, l.s); return Art.svg(Art.panel(l.s[i], r.out[i], { clean: 1 }), '0 70 320 160', 'preserveAspectRatio="xMidYMid slice"'); };
  $('chaps').onclick = e => { const b = e.target.closest('[data-l]'); if (b) start(all.find(l => l.id === b.dataset.l)); };

  function start(l, panels) {
    lv = l; free = !l; won = false; hint = 0; sel = null; undo = [];
    P = Array.from({ length: N() }, (_, i) => (panels || (free ? sv.mine.p : []))[i] || blank());
    if (l) { sv.last = l.id; save(); }
    $('chap').textContent = free ? '내 마을 만들기' : l.chap; $('bHint').textContent = free ? '아무 이야기' : '힌트';
    $('sign').className = 'sign'; $('play').classList.toggle('free', free);
    $('sign').innerHTML = free ? `<small>우리 마을은</small><input id="myT" maxlength="30" aria-label="마을 이야기 제목" placeholder="여기에 제목 쓰기" value="${esc(sv.mine.t)}">` : `<small>우리 마을은</small>${l.t}`;
    if (free) $('myT').oninput = e => { sv.mine.t = e.target.value; save(); };
    $('tray').innerHTML = `<div>${scs().map(s => `<button class="card sc" data-k="sc" data-v="${s}">${Art.bg(s)}${SCENES[s].name}</button>`).join('')}</div><div>${ids().map(c => `<button class="card ch" data-k="ch" data-v="${c}">${Art.portrait(c)}${CAST[c].name}</button>`).join('')}${free ? '<button id="nP" aria-label="칸 늘리기">칸 +</button><button id="nM" aria-label="칸 줄이기">칸 −</button><button id="fS" class="hot">쇼츠로 보기</button>' : ''}</div>`;
    if (free) { const ch = d => { const n = Math.max(1, Math.min(8, sv.mine.n + d)); if (n === sv.mine.n) return; push(); sv.mine.n = n; P = Array.from({ length: n }, (_, i) => P[i] || blank()); update(); }; $('nP').onclick = () => ch(1); $('nM').onclick = () => ch(-1); $('fS').onclick = () => show(); }
    tip(free ? '장면과 인물을 마음대로 놓아보세요. 이야기는 알아서 이어져요.' : l.g || '장면을 누르면 어떤 곳인지 알려줘요.');
    $('tray').hidden = false; $('done').hidden = true; go('play'); update(true);
  }
  const tip = s => { $('tip').textContent = s; };
  const snap = () => JSON.stringify(P); const push = () => { undo.push([snap(), N()]); if (undo.length > 60) undo.shift(); };

  function size() {
    const b = $('board'), W = b.clientWidth - 24, H = b.clientHeight - 24, n = P.length, gap = innerWidth < 640 ? 8 : 12; let best = [0, 1]; const fit = h => Math.min((h - 30) / .75, Math.max(h / .9, 200));
    for (let c = 1; c <= n; c++) { const rows = Math.ceil(n / c), w = Math.min((W - gap * (c - 1)) / c, fit((H - gap * (rows - 1)) / rows), 620); if (w > best[0]) best = [w, c]; }
    const w = Math.max(90, Math.floor(best[0]) - 1); const ch = Math.max(30, Math.round(w * .15)); b.style.setProperty('--ch', ch + 'px'); b.style.setProperty('--x', (w < 190 ? 25 : 32) + 'px'); b.style.setProperty('--cf', Math.max(11, Math.min(20, w * .052)) + 'px');
    b.querySelectorAll('.pan').forEach(p => { p.style.width = w + 'px'; p.style.height = Math.round(w * .75 + ch) + 'px'; });
  }
  let sig = [];
  function update(first) {
    const old = res; res = run(ids(), P); const b = $('board');
    if (b.children.length !== P.length || first) { b.innerHTML = P.map((_, i) => `<div class="pan" data-i="${i}"></div>`).join(''); sig = []; }
    P.forEach((p, i) => {
      const o = res.out[i], k = JSON.stringify([p, o]); if (sig[i] === k) return; sig[i] = k;
      const d = b.children[i];
      d.innerHTML = p.scene ? `<button class="x" data-x="${i}" aria-label="${i + 1}번 칸 비우기">✕</button><div class="pic">${Art.svg(Art.panel(p, view0(p, o)), '0 0 320 240', 'preserveAspectRatio="xMidYMid slice"')}</div><div class="cap">${o.cap || SCENES[p.scene].name}</div>` : `<div class="no"><b>${i + 1}</b>장면 놓기</div>`;
    });
    size();
    if (!first) { const fresh = res.out.findIndex((o, i) => o.fx && (!old || !old.out[i] || old.out[i].fx !== o.fx || old.out[i].cap !== o.cap)); Snd.play(fresh >= 0 ? res.out[fresh].fx : 'drop'); }
    let nw = null; for (const e of res.evs) if (!sv.ev[e.t]) { sv.ev[e.t] = 1; nw = e.t; } if (nw && !first) { toast(`새 사건 발견: ${EV[nw]}`); }
    if (free) { sv.mine.p = P; $('fS').disabled = !P.some(p => p.scene && p.who.some(Boolean)); }
    save(); $('bUndo').disabled = !undo.length;
    if (!free && !won && check(lv, res, P)) win();
  }
  const view0 = (p, o) => o.cap ? o : { ...o, mood: {}, say: {}, fx: '' };
  let tt; const toast = s => { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 1900); if (!won) setTimeout(() => Snd.play('find'), 350); };
  function win() {
    won = true; sv.done[lv.id] = 1; save(); sel = null; marks(); $('sign').classList.add('win');
    setTimeout(() => Snd.play('win'), 300);
    $('conf').innerHTML = Array.from({ length: 46 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#ff5a4d', '#ffd24a', '#7fe0a0', '#ff9cc0', '#8fe0ff'][i % 5]};animation-delay:${Math.random() * .8}s"></i>`).join(''); setTimeout(() => $('conf').innerHTML = '', 3600);
    const left = all.filter(l => !sv.done[l.id]).length;
    $('doneT').textContent = left ? '이야기 완성!' : '모든 마을 이야기 완성! 이제 직접 만들어보세요.';
    $('bNext').textContent = left ? '다음 이야기' : '내 마을 만들기';
    setTimeout(() => { if (!won) return; $('tray').hidden = true; $('tip').textContent = ''; $('done').hidden = false; size(); }, 900);
  }

  // ---------- 놓기 ----------
  function place(k, v, i, slot, from) {
    const p = P[i]; if (!p) return false;
    if (k === 'sc') { if (p.scene === v) return false; push(); const n = SCENES[v].slots, w = p.who.slice(0, n); while (w.length < n) w.push(null); if (p.who.filter(Boolean).length > w.filter(Boolean).length) for (const id of p.who.slice(n)) { const e = w.indexOf(null); if (id && e >= 0) w[e] = id; } P[i] = { scene: v, who: w }; update(); return true; }
    if (!p.scene) { tip('먼저 이 칸에 장면을 놓아주세요.'); Snd.play('off'); return false; }
    const had = p.who.indexOf(v); if (slot == null) slot = p.who.indexOf(null) >= 0 ? p.who.indexOf(null) : p.who.length - 1;
    if (had === slot) return false; push(); const w = p.who.slice(), was = w[slot];
    if (had >= 0) w[had] = was; else if (from) { const q = P[from.i].who.slice(); q[from.s] = was && !q.includes(was) ? was : null; P[from.i] = { ...P[from.i], who: q }; }
    w[slot] = v; P[i] = { ...p, who: w }; update(); return true;
  }
  const marks = () => document.querySelectorAll('.card').forEach(c => c.classList.toggle('sel', !!sel && c.dataset.v === sel.v));
  const at = (x, y) => { const el = document.elementFromPoint(x, y), d = el && el.closest('.pan'); if (!d) return null; const i = +d.dataset.i, p = P[i]; let s = null; if (p.scene) { const r = d.getBoundingClientRect(); s = Math.max(0, Math.min(p.who.length - 1, Math.floor((x - r.left) / r.width * p.who.length))); } return { i, s, d }; };
  let dg = null;
  addEventListener('pointerdown', e => {
    if (view !== 'play' || !$('show').hidden || e.button) return;
    const c = e.target.closest('.card'), pn = e.target.closest('.pan');
    if (c) dg = { k: c.dataset.k, v: c.dataset.v, x: e.clientX, y: e.clientY, card: 1 };
    else if (pn && !e.target.closest('.x')) { const i = +pn.dataset.i, ch = e.target.closest('[data-slot]'); dg = ch ? { k: 'ch', v: P[i].who[+ch.dataset.slot], from: { i, s: +ch.dataset.slot }, x: e.clientX, y: e.clientY } : P[i].scene ? { k: 'pan', from: { i }, x: e.clientX, y: e.clientY } : { k: 'tap', x: e.clientX, y: e.clientY }; }
    if (dg) dg.id = e.pointerId;
  });
  addEventListener('pointermove', e => {
    if (!dg || dg.id !== e.pointerId || dg.k === 'tap') return; const D = $('drag');
    if (!dg.on) { if (Math.hypot(e.clientX - dg.x, e.clientY - dg.y) < 7) return; dg.on = 1; D.innerHTML = dg.k === 'ch' ? Art.portrait(dg.v) : Art.bg(dg.k === 'sc' ? dg.v : P[dg.from.i].scene); D.hidden = false; Snd.play('pick'); if (dg.k === 'sc') tip(`${SCENES[dg.v].name}: ${SCENES[dg.v].tip}`); }
    D.style.left = e.clientX + 'px'; D.style.top = e.clientY + 'px'; const h = at(e.clientX, e.clientY); document.querySelectorAll('.pan.over').forEach(x => x.classList.remove('over')); if (h) h.d.classList.add('over');
  });
  const end = e => {
    if (!dg || dg.id !== e.pointerId) return; const d = dg; dg = null; $('drag').hidden = true; document.querySelectorAll('.pan.over').forEach(x => x.classList.remove('over'));
    if (e.type === 'pointercancel') return; const h = at(e.clientX, e.clientY);
    if (d.on) {
      if (d.k === 'pan') { if (h && h.i !== d.from.i) { push(); [P[h.i], P[d.from.i]] = [P[d.from.i], P[h.i]]; update(); } else if (!h) clearP(d.from.i); }
      else if (h) place(d.k, d.v, h.i, h.s, d.from);
      else if (d.from) { push(); const w = P[d.from.i].who.slice(); w[d.from.s] = null; P[d.from.i] = { ...P[d.from.i], who: w }; update(); Snd.play('off'); }
      sel = null; marks();
    } else if (d.card) { pickC(d.k, d.v); d.done = 1; lastTap = Date.now(); }
    else if (h) { if (sel) place(sel.k, sel.v, h.i, h.s); else if (P[h.i].scene) { const s = SCENES[P[h.i].scene]; tip(`${s.name}: ${s.tip}`); } else tip('아래에서 장면을 골라 이 칸에 놓아주세요.'); }
  };
  let lastTap = 0;
  const pickC = (k, v) => { sel = sel && sel.v === v ? null : { k, v }; marks(); Snd.play('pick'); tip(k === 'sc' ? `${SCENES[v].name}: ${SCENES[v].tip}` : `${CAST[v].name}, ${CAST[v].bio}. 놓을 자리를 누르세요.`); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  // 키보드: 카드 선택 후 숫자키로 칸에 놓기
  $('tray').addEventListener('click', e => { const c = e.target.closest('.card'); if (c && e.detail === 0 && Date.now() - lastTap > 300) pickC(c.dataset.k, c.dataset.v); });
  const clearP = i => { push(); P[i] = blank(); update(); Snd.play('off'); };
  $('board').onclick = e => { const x = e.target.closest('[data-x]'); if (x) clearP(+x.dataset.x); };
  const back = () => { const u = undo.pop(); if (!u) return; P = JSON.parse(u[0]); if (free) sv.mine.n = u[1]; update(); };
  addEventListener('keydown', e => {
    if (!$('show').hidden) { if (e.key === 'Escape') closeShow(); else if (e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); adv(); } return; }
    if (view !== 'play' || e.target.tagName === 'INPUT') return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); back(); }
    else if (sel && +e.key >= 1 && +e.key <= P.length) place(sel.k, sel.v, +e.key - 1);
    else if (e.key === 'Escape') { sel = null; marks(); }
  });

  $('bUndo').onclick = back; $('bClear').onclick = () => { if (P.some(p => p.scene)) { push(); P = P.map(blank); update(); } };
  $('bHint').onclick = () => {
    if (free) return random();
    const i = hint % lv.s.length, h = lv.s[i]; hint++;
    tip(`힌트 ${i + 1}/${lv.s.length}. ${i + 1}번 칸은 ${Town.j(SCENES[h.scene].name, '이에요/예요')}. ${h.who.filter(Boolean).map(x => CAST[x].name).join(', ')} 순서로 놓아보세요.`);
  };
  function random() { // 사건이 많이 터지는 이야기를 뽑는다
    const I = ids(), S = scs(), R = a => a[Math.random() * a.length | 0]; let best = null, bs = -1;
    for (let k = 0; k < 400; k++) { const p = Array.from({ length: N() }, () => { const sc = R(S), pool = I.slice(), who = Array.from({ length: SCENES[sc].slots }, () => pool.splice(Math.random() * pool.length | 0, 1)[0]); return { scene: sc, who }; }), r = run(I, p), dull = r.out.filter(o => !o.ev.length).length, s = new Set(r.evs.map(e => e.t)).size * 2 - dull * 3 + Math.random() * 2; if (s > bs || !best) { bs = s; best = p; } }
    push(); P = best; update();
    const big = ['usurp', 'immune', 'reject', 'santa', 'expel', 'spare', 'ghostlove', 'eat', 'love'].map(t => res.find(t)).find(Boolean);
    if (big) { sv.mine.t = res.out[big.p].cap.replace(/\.$/, ''); $('myT').value = sv.mine.t.slice(0, 30); save(); }
  }
  const sndB = () => { $('bSnd').textContent = Snd.on ? '소리 켬' : '소리 끔'; $('bSnd').setAttribute('aria-pressed', Snd.on); }; sndB();
  $('bSnd').onclick = () => { sv.snd = Snd.toggle(); save(); sndB(); };
  $('bGo').onclick = () => start(nextL()); $('bMap').onclick = $('bBack').onclick = () => { won = false; go('map'); }; $('bHome').onclick = () => go('home'); $('bMake').onclick = $('bMake2').onclick = () => start(null);
  if (Object.keys(sv.done).length) $('bGo').textContent = '이어서 하기';
  $('bNext').onclick = () => { const i = all.indexOf(lv), n = all.slice(i + 1).find(l => !sv.done[l.id] && open(l.ci)) || all.find(l => !sv.done[l.id]); n ? start(n) : start(null); };
  $('bKeep').onclick = () => { $('done').hidden = true; $('tray').hidden = false; size(); }; $('bShow').onclick = () => show();

  // ---------- 쇼츠 재생 ----------
  let si = 0, shots = [], tm = 0, tok = 0;
  const voice = () => window.speechSynthesis && speechSynthesis.getVoices().find(v => /^ko/i.test(v.lang));
  function show() {
    const title = '우리 마을은 ' + (free ? sv.mine.t || '이상함' : lv.t);
    const use = P.map((p, i) => i).filter(i => res.out[i].cap && P[i].scene); if (!use.length) return;
    shots = use.map(i => ({ title, cap: res.out[i].cap, fx: res.out[i].fx, pic: Art.svg(Art.panel(P[i], res.out[i], { clean: 1 })), bg: P[i].scene }));
    shots.unshift({ ...shots[0], cap: title, fx: '' }); si = 0; $('show').hidden = false; frame();
  }
  function frame() {
    const s = shots[si], my = ++tok; clearTimeout(tm); if (window.speechSynthesis) speechSynthesis.cancel(); const last = si === shots.length - 1;
    $('reel').innerHTML = `<div class="bg">${Art.bg(s.bg).replace('<svg', '<svg preserveAspectRatio="xMidYMid slice"')}</div><div class="pic">${s.pic}</div><h2></h2><p></p><div id="bars">${shots.map((_, i) => `<i class="${i <= si ? 'on' : ''}"></i>`).join('')}</div>${last ? '<div id="endc"><button class="go" id="bRe">다시 보기</button></div>' : ''}`;
    $('reel').querySelector('h2').textContent = s.title; $('reel').querySelector('p').textContent = si ? s.cap : ''; if (si) Snd.play(s.fx || 'drop');
    if (last) $('bRe').onclick = e => { e.stopPropagation(); si = 0; frame(); };
    const nx = () => { if (my === tok && !last) { si++; frame(); } }, v = Snd.on && voice(), t0 = Date.now();
    if (v) { const u = new SpeechSynthesisUtterance(s.cap); u.voice = v; u.lang = 'ko-KR'; u.rate = 1.15; u.onend = () => { if (my === tok) { clearTimeout(tm); tm = setTimeout(nx, Math.max(350, 1700 - (Date.now() - t0))); } }; speechSynthesis.speak(u); tm = setTimeout(nx, 9000); }
    else tm = setTimeout(nx, 2600);
  }
  const adv = () => { if (si < shots.length - 1) { si++; frame(); } };
  const closeShow = () => { tok++; clearTimeout(tm); if (window.speechSynthesis) speechSynthesis.cancel(); $('show').hidden = true; $('reel').innerHTML = ''; };
  $('reel').onclick = adv; $('bClose').onclick = closeShow; if (window.speechSynthesis) speechSynthesis.getVoices();

  new ResizeObserver(() => { if (view === 'play') size(); }).observe($('board'));
  const hot = window.claude && window.claude.hot; if (hot) { hot.snapshot(() => ({ v: view, l: free ? null : lv && lv.id, P })); const re = d => { if (d && d.v === 'play') start(d.l ? all.find(l => l.id === d.l) : null, d.P); else if (d && d.v === 'map') go('map'); }; hot.ready ? hot.ready(re) : re(hot.data); }
}
