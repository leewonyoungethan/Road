await import('./art3d.js').catch(e => console.warn('3D를 쓸 수 없어 그림으로 보여줍니다', e));
{
  const V = window.A3 || {
    card: Art.bg, portrait: Art.portrait, cover: t => Art.cover(t), thumb: (p, o) => Art.svg(Art.panel(p, o, { clean: 1 }), '0 70 320 160', 'preserveAspectRatio="xMidYMid slice"'),
    panel: (p, o) => Art.svg(Art.panel(p, o), '0 0 320 240', 'preserveAspectRatio="xMidYMid slice"'), reel: (p, o) => Art.svg(Art.panel(p, o, { clean: 1 }), '0 0 320 240', 'preserveAspectRatio="xMidYMid slice"'),
  };
  const { CAST, SCENES, run } = Town, { chapters, all, check } = Levels, $ = i => document.getElementById(i);
  const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), KEY = 'our-town-1';
  let sv = { done: {}, ev: {}, last: '0-0', snd: true, nar: 'f', mine: { t: '', n: 4, p: [] }, cast: {} };
  try { const o = JSON.parse(localStorage.getItem(KEY)); if (o) sv = { ...sv, ...o, mine: { ...sv.mine, ...o.mine } }; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(sv)); } catch {} };
  // 직접 만든 주민
  const addC = id => { const c = sv.cast[id]; CAST[id] = { name: c.name, bio: '새로 온 주민' }; if (window.A3) A3.define(id, c); }; Object.keys(sv.cast).forEach(addC);
  const EV = { huss: '후스 후스 후스', outrun: '후스라서 못 잡음', ko: '후스 파워', party: '파티', panic: '망한 파티', softened: '훈련 물거품', eat: '꿀꺽', spare: '사랑해서 안 먹음', flee: '줄행랑', tell: '유령의 제보', rumor: '소문', haunt: '괴물도 유령은 무서움', love: '사랑', still: '여전히 사랑', reject: '차임', wait: '아직도 기다림', ghostlove: '유령 커플', double: '도플갱어', mourn: '보내줌', grieve: '그리움', croc: '슬픈 척', expel: '추방', immune: '왕이라 무죄', usurp: '왕을 먹으면 왕', revive: '리스폰', forget: '기억 상실', mask: '얼굴 바꾸기', crown: '오늘의 왕', steal: '사탕 도둑', gift: '사탕 선물', santa: '산타가 잡아감', tie: '헷갈린 산타', gifted: '착한 마을' };
  $('defs').innerHTML = Art.defs; const cov = () => { const t = innerHeight > innerWidth * 1.05; if (cov.t === t || (window.A3 && cov.t != null)) return; cov.t = t; const o = $('home').querySelector(':scope>svg'); if (o) o.remove(); $('home').insertAdjacentHTML('afterbegin', V.cover(t)); }; cov(); $('home').classList.add('on'); addEventListener('resize', cov); Snd.on = sv.snd; Voice.who = sv.nar;

  let lv = null, free = false, P = [], undo = [], sel = null, won = false, hint = 0, res = null, view = 'home';
  let more = false, xn = 0; // more: 퍼즐에서도 모든 장면·인물 꺼내기
  const ids = () => free || more ? Object.keys(CAST) : lv.ch, scs = () => free || more ? Object.keys(SCENES) : lv.sc, N = () => free ? sv.mine.n : lv.n + xn;
  const used = () => free ? ids() : [...new Set([...lv.ch, ...P.flatMap(p => p.who.filter(Boolean))])].filter(i => CAST[i]), slots = (sc, fr) => fr ? 4 : SCENES[sc].slots;
  const blank = () => ({ scene: null, who: [] });
  const go = v => { view = v; $('toast').classList.remove('on'); for (const k of ['home', 'map', 'play']) $(k).hidden = k !== v; if (v === 'map') drawMap(); };
  const open = () => true;
  const nextL = () => all.find(l => !sv.done[l.id] && open(l.ci)) || all.find(l => !sv.done[l.id]) || all[0];

  function drawMap() {
    $('chaps').innerHTML = [...chapters].sort((a, b) => (b.first || 0) - (a.first || 0)).map(c => { const o = true, d = c.L.filter(l => sv.done[l.id]).length;
      return `<section class="chap" style="--h:${c.hue}"><h3>${c.c}<small>${d}/${c.L.length}</small></h3><ul>${c.L.map(l => `<li><button data-l="${l.id}" ${o ? '' : 'disabled'} class="${o ? '' : 'un'}">${sv.done[l.id] ? pic(l) : V.card(l.sc[c.L.indexOf(l) % l.sc.length])}<span class="${sv.done[l.id] ? 'ok' : ''}">${o ? l.t : '아직 모르는 이야기'}</span></button></li>`).join('')}</ul></section>`; }).join('') +
      `<section class="chap" style="--h:165"><h3>사건 모음<small>${Object.keys(EV).filter(k => sv.ev[k]).length}/${Object.keys(EV).length}</small></h3><div class="ev">${Object.entries(EV).map(([k, n]) => `<b class="${sv.ev[k] ? '' : 'no'}">${sv.ev[k] ? n : '?'}</b>`).join('')}</div></section>`;
  }
  const pic = l => { const i = l.s.length - 1, r = run(l.ch, l.s); return V.thumb(l.s[i], r.out[i]); };
  $('chaps').onclick = e => { const b = e.target.closest('[data-l]'); if (b) start(all.find(l => l.id === b.dataset.l)); };

  function start(l, panels, keep) {
    lv = l; free = !l; if (!keep) { more = false; xn = 0; } won = false; hint = 0; sel = null; undo = [];
    P = Array.from({ length: N() }, (_, i) => (panels || (free ? sv.mine.p : []))[i] || blank());
    for (const p of P) if (p.scene) p.who = p.who.map(x => CAST[x] ? x : null);
    if (l) { sv.last = l.id; save(); }
    $('chap').textContent = free ? '내 맘대로 만들기' : l.chap; $('bHint').textContent = free ? '아무 이야기' : '힌트';
    $('sign').className = 'sign'; $('play').classList.toggle('free', free); $('play').classList.toggle('many', free || more);
    $('sign').innerHTML = free ? `<small>우리 마을은</small><input id="myT" maxlength="30" aria-label="마을 이야기 제목" placeholder="여기에 제목 쓰기" value="${esc(sv.mine.t)}">` : `<small>우리 마을은</small>${l.t}`;
    if (free) $('myT').oninput = e => { sv.mine.t = e.target.value; save(); };
    $('tray').innerHTML = `<div>${scs().map(s => `<button class="card sc" data-k="sc" data-v="${s}">${V.card(s)}${SCENES[s].name}</button>`).join('')}</div><div>${ids().map(c => `<button class="card ch" data-k="ch" data-v="${c}">${V.portrait(c)}${CAST[c].name}</button>`).join('')}</div><div>${free || more ? '<button id="nC">주민 만들기</button>' : '<button id="nA" class="go">전부 꺼내기</button>'}<button id="nP" aria-label="칸 늘리기">칸 +</button><button id="nM" aria-label="칸 줄이기">칸 −</button>${free ? '<button id="fS" class="hot">쇼츠로 보기</button>' : ''}</div>`;
    { const ch = d => { const n = Math.max(1, Math.min(12, N() + d)); if (n === N()) return; push(); if (free) sv.mine.n = n; else xn = n - lv.n; P = Array.from({ length: n }, (_, i) => P[i] || blank()); update(); }; $('nP').onclick = () => ch(1); $('nM').onclick = () => ch(-1); if (free) $('fS').onclick = () => show(); if ($('nA')) $('nA').onclick = () => { more = true; const u = undo; start(lv, P, 1); undo = u; update(); }; if ($('nC')) $('nC').onclick = () => maker(); }
    tip(free ? '인물을 누르면 표정과 대사를, 자막을 누르면 글을 바꿀 수 있어요.' : l.g || '장면을 누르면 어떤 곳인지 알려줘요.');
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
  // 말풍선 대사를 그 인물의 목소리로
  let lt = 0; const line = async (o, wait) => { const my = ++lt; for (const id in o.say) { const b = Snd.on && await Voice.get(id, o.say[id]); if (wait) await new Promise(r => setTimeout(r, wait)); if (!b || my !== lt || !$('show').hidden) continue; await Voice.play(b); } };
  let sig = [];
  function update(first) {
    const old = res; res = run(used(), P); const b = $('board');
    if (b.children.length !== P.length || first) { b.innerHTML = P.map((_, i) => `<div class="pan" data-i="${i}"></div>`).join(''); sig = []; }
    P.forEach((p, i) => {
      const o = res.out[i], k = JSON.stringify([p, o]); if (sig[i] === k) return; sig[i] = k;
      const d = b.children[i];
      d.innerHTML = p.scene ? `<button class="x" data-x="${i}" aria-label="${i + 1}번 칸 비우기">✕</button>${free ? `<button class="fr ${p.free ? 'on' : ''}" data-f="${i}" aria-pressed="${!!p.free}">${p.free ? '자유 칸' : '규칙 칸'}</button>` : ''}<div class="pic">${V.panel(p, view0(p, o), i)}</div><div class="cap">${o.cap ? esc(o.cap) : free ? '눌러서 자막 쓰기' : SCENES[p.scene].name}</div>` : `<div class="no"><b>${i + 1}</b>장면 놓기</div>`;
    });
    size();
    if (!first) { const ch = res.out.findIndex((o, i) => o.cap && (!old || !old.out[i] || old.out[i].cap !== o.cap)); if (ch >= 0) line(res.out[ch], 450); const fresh = res.out.findIndex((o, i) => o.fx && (!old || !old.out[i] || old.out[i].fx !== o.fx || old.out[i].cap !== o.cap)); Snd.play(fresh >= 0 ? res.out[fresh].fx : 'drop'); }
    let nw = null; for (const e of res.evs) if (!sv.ev[e.t]) { sv.ev[e.t] = 1; nw = e.t; } if (nw && !first) { toast(`새 사건 발견: ${EV[nw]}`); }
    if (free) { sv.mine.p = P; sv.mine.n = P.length; $('fS').disabled = !P.some(p => p.scene && p.who.some(Boolean)); }
    save(); $('bUndo').disabled = !undo.length;
    if (!free && !won && check(lv, res, P)) win();
  }
  const view0 = (p, o) => o.cap || p.free ? o : { ...o, mood: {}, say: {}, fx: '' };
  let tt; const toast = s => { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 1900); if (!won) setTimeout(() => Snd.play('find'), 350); };
  function win() {
    won = true; sv.done[lv.id] = 1; save(); sel = null; marks(); $('sign').classList.add('win');
    setTimeout(() => Snd.play('win'), 300);
    $('conf').innerHTML = Array.from({ length: 46 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${['#ff5a4d', '#ffd24a', '#7fe0a0', '#ff9cc0', '#8fe0ff'][i % 5]};animation-delay:${Math.random() * .8}s"></i>`).join(''); setTimeout(() => $('conf').innerHTML = '', 3600);
    const left = all.filter(l => !sv.done[l.id]).length;
    $('doneT').textContent = left ? '이야기 완성!' : '모든 마을 이야기 완성! 이제 내 맘대로 만들어보세요.';
    $('bNext').textContent = left ? '다음 이야기' : '내 맘대로 만들기';
    setTimeout(() => { if (!won) return; $('tray').hidden = true; $('tip').textContent = ''; $('done').hidden = false; size(); }, 900);
  }

  // ---------- 놓기 ----------
  function place(k, v, i, slot, from) {
    const p = P[i]; if (!p) return false;
    if (k === 'sc') { if (p.scene === v) return false; push(); const n = slots(v, p.free), w = p.who.slice(0, n); while (w.length < n) w.push(null); if (p.who.filter(Boolean).length > w.filter(Boolean).length) for (const id of p.who.slice(n)) { const e = w.indexOf(null); if (id && e >= 0) w[e] = id; } P[i] = { ...p, scene: v, who: w }; update(); return true; }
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
    if (view !== 'play' || !$('show').hidden || !$('sheet').hidden || e.button) return;
    const c = e.target.closest('.card'), pn = e.target.closest('.pan');
    if (c) dg = { k: c.dataset.k, v: c.dataset.v, x: e.clientX, y: e.clientY, card: 1 };
    else if (pn && !e.target.closest('.x,.fr,input')) { const i = +pn.dataset.i, ch = e.target.closest('[data-slot]'); dg = ch ? { k: 'ch', v: P[i].who[+ch.dataset.slot], from: { i, s: +ch.dataset.slot }, x: e.clientX, y: e.clientY } : P[i].scene ? { k: 'pan', from: { i }, x: e.clientX, y: e.clientY } : { k: 'tap', x: e.clientX, y: e.clientY }; }
    if (dg) dg.id = e.pointerId;
  });
  addEventListener('pointermove', e => {
    if (!dg || dg.id !== e.pointerId || dg.k === 'tap') return; const D = $('drag');
    if (!dg.on) { if (Math.hypot(e.clientX - dg.x, e.clientY - dg.y) < 7) return; dg.on = 1; D.innerHTML = dg.k === 'ch' ? V.portrait(dg.v) : V.card(dg.k === 'sc' ? dg.v : P[dg.from.i].scene); D.hidden = false; Snd.play('pick'); if (dg.k === 'sc') tip(`${SCENES[dg.v].name}: ${SCENES[dg.v].tip}`); }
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
    else if (h) { if (sel) place(sel.k, sel.v, h.i, h.s); else if (free && e.target.closest('.cap')) capEd(h.i); else if (free && d.k === 'ch') editor(h.i, d.v); else if (P[h.i].scene) { const s = SCENES[P[h.i].scene]; tip(`${s.name}: ${s.tip}`); } else tip('아래에서 장면을 골라 이 칸에 놓아주세요.'); }
  };
  let lastTap = 0;
  const pickC = (k, v) => { sel = sel && sel.v === v ? null : { k, v }; marks(); Snd.play('pick'); tip(k === 'sc' ? `${SCENES[v].name}: ${SCENES[v].tip}` : `${CAST[v].name}, ${CAST[v].bio}. 놓을 자리를 누르세요.`); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  // 키보드: 카드 선택 후 숫자키로 칸에 놓기
  $('tray').addEventListener('click', e => { const c = e.target.closest('.card'); if (c && e.detail === 0 && Date.now() - lastTap > 300) pickC(c.dataset.k, c.dataset.v); });
  const clearP = i => { push(); P[i] = blank(); update(); Snd.play('off'); };
  // 칸 하나의 규칙을 끄면 네 명까지 아무 연출이나 가능
  const toggle = i => { push(); const p = P[i], f = !p.free, n = slots(p.scene, f), w = p.who.filter(Boolean).slice(0, n); while (w.length < n) w.push(null); P[i] = { ...p, free: f, who: w }; update(); tip(f ? '자유 칸: 규칙 없이 네 명까지 놓고 표정과 대사를 마음대로 정해요.' : '규칙 칸: 놓은 인물에 따라 사건이 저절로 일어나요.'); };
  function capEd(i) { const c = $('board').children[i].querySelector('.cap'); if (!c || c.querySelector('input')) return; const was = P[i].cap || res.out[i].cap; c.innerHTML = '<input maxlength="40" aria-label="자막">'; const q = c.firstChild; q.value = was; q.focus(); q.select(); let end = 0; const ok = () => { if (end++) return; const v = q.value.trim(); push(); P[i] = { ...P[i], cap: v && v !== was ? v : v ? P[i].cap : undefined }; sig[i] = ''; update(); }; q.onblur = ok; q.onkeydown = e => { if (e.key === 'Enter') ok(); e.stopPropagation(); }; }
  const MD = { '': '저절로', calm: '평온', happy: '신남', love: '사랑', sad: '슬픔', cry: '엉엉', angry: '화남', scared: '무서움', shock: '깜짝', smug: '우쭐', sneaky: '음흉', blank: '멍', dance: '춤', huss: '후스 후스', run: '전력질주', eating: '우걱우걱' };
  const shut = () => { $('sheet').hidden = true; $('box').innerHTML = ''; };
  $('sheet').onclick = e => { if (e.target === $('sheet')) shut(); };
  function editor(i, id) {
    const p = P[i]; let m = (p.mood || {})[id] || ''; $('box').innerHTML = `<h3>${esc(CAST[id].name)}</h3><fieldset><legend>표정과 동작</legend><div class="chips">${Object.entries(MD).map(([k, n]) => `<button data-m="${k}" aria-pressed="${k === m}">${n}</button>`).join('')}</div></fieldset><label>말풍선<input id="eS" maxlength="16" placeholder="비우면 말 안 함"></label><div class="row"><button id="eX">칸에서 빼기</button><button id="eO" class="go">완료</button></div>`;
    const was = res.out[i].say[id] || ''; $('eS').value = was; $('sheet').hidden = false;
    $('box').querySelector('.chips').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; m = b.dataset.m; $('box').querySelectorAll('[data-m]').forEach(x => x.setAttribute('aria-pressed', x === b)); };
    $('eO').onclick = () => { push(); const s = $('eS').value.trim(), q = { ...P[i], mood: { ...P[i].mood, [id]: m || undefined }, say: { ...P[i].say } }; if (s !== was) q.say[id] = s; P[i] = q; shut(); update(); };
    $('eX').onclick = () => { push(); P[i] = { ...P[i], who: P[i].who.map(x => x === id ? null : x) }; shut(); update(); };
  }
  function maker(id) {
    id = id || ['c1', 'c2', 'c3'].find(k => !sv.cast[k]);
    const HA = { minji: '긴 머리', junho: '밀짚모자', dusik: '뾰족머리', granny: '뽀글머리', chief: '초록 모자', huss: '비니', monster: '뿔' }, CO = { skin: ['#ffd3ac', '#f3b27c', '#c97f4b', '#8a5230', '#ffcf3f', '#8fe08a', '#8fc8ff'], top: ['#ff4d4d', '#ff9a2e', '#ffd21f', '#35b85a', '#2f7de8', '#8b5bea', '#ff7fc0', '#2a2a35'], pants: ['#29263a', '#2f4f9a', '#7b5a36', '#d8d8e0', '#c0303f', '#2f8a5a'] };
    if (!id) { $('box').innerHTML = `<h3>누구를 바꿀까요?</h3><div class="chips">${['c1', 'c2', 'c3'].map(k => `<button data-c="${k}">${esc(CAST[k].name)}</button>`).join('')}</div>`; $('sheet').hidden = false; $('box').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { $('box').onclick = null; maker(b.dataset.c); } }; return; }
    const was = sv.cast[id], c = { name: '나', hair: 'huss', skin: CO.skin[0], top: CO.top[0], pants: CO.pants[1], text: '', ...was }, nm = { skin: '피부', top: '윗옷', pants: '바지' };
    $('box').innerHTML = `<h3>주민 만들기</h3><div id="pv"></div><label>이름<input id="cN" maxlength="6"></label><fieldset><legend>머리</legend><div class="chips">${Object.entries(HA).map(([k, n]) => `<button data-h="${k}">${n}</button>`).join('')}</div></fieldset>${Object.entries(CO).map(([k, a]) => `<fieldset><legend>${nm[k]}</legend><div class="chips">${a.map((x, n) => `<button class="col" data-k="${k}" data-x="${x}" aria-label="${nm[k]} 색 ${n + 1}" style="background:${x}"></button>`).join('')}</div></fieldset>`).join('')}<label>옷에 쓸 글자<input id="cT" maxlength="4"></label><div class="row"><button id="cX">취소</button><button id="cO" class="go">마을에 추가</button></div>`;
    $('cN').value = c.name; $('cT').value = c.text; $('sheet').hidden = false;
    const pv = () => { if (window.A3) A3.define(id, c); $('pv').innerHTML = V.portrait(id); $('box').querySelectorAll('[data-h]').forEach(b => b.setAttribute('aria-pressed', b.dataset.h === c.hair)); $('box').querySelectorAll('.col').forEach(b => b.setAttribute('aria-pressed', c[b.dataset.k] === b.dataset.x)); }; pv();
    $('box').onclick = e => { const b = e.target.closest('[data-h],[data-x]'); if (!b) return; if (b.dataset.h) c.hair = b.dataset.h; else c[b.dataset.k] = b.dataset.x; pv(); };
    $('cT').oninput = () => { c.text = $('cT').value.trim(); pv(); };
    const fin = ok => { $('box').onclick = null; if (ok) { c.name = $('cN').value.trim() || '나'; sv.cast[id] = c; addC(id); save(); } else if (was) addC(id); shut(); if (ok) { const u = undo; start(lv, P, 1); undo = u; update(true); tip(`${Town.j(c.name, '이/가')} 마을에 이사 왔어요.`); } };
    $('cO').onclick = () => fin(1); $('cX').onclick = () => fin(0);
  }
  $('board').onclick = e => { const f = e.target.closest('[data-f]'); if (f) return toggle(+f.dataset.f); const x = e.target.closest('[data-x]'); if (x) clearP(+x.dataset.x); };
  const back = () => { const u = undo.pop(); if (!u) return; P = JSON.parse(u[0]); if (free) sv.mine.n = u[1]; else xn = u[1] - lv.n; update(); };
  addEventListener('keydown', e => {
    if (!$('show').hidden) { if (e.key === 'Escape') closeShow(); else if (e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); adv(); } return; }
    if (!$('sheet').hidden) { if (e.key === 'Escape' && !$('cX')) shut(); else if (e.key === 'Escape') $('cX').click(); return; }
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
    const big = ['ko', 'outrun', 'usurp', 'immune', 'reject', 'santa', 'expel', 'spare', 'ghostlove', 'eat', 'love'].map(t => res.find(t)).find(Boolean);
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
  function show() {
    const title = '우리 마을은 ' + (free ? sv.mine.t || '이상함' : lv.t);
    const use = P.map((p, i) => i).filter(i => P[i].scene && P[i].who.some(Boolean)); if (!use.length) return;
    shots = use.map(i => ({ title, cap: res.out[i].cap, fx: res.out[i].fx, p: P[i], o: res.out[i] }));
    shots.unshift({ ...shots[0], cap: title, fx: '' }); si = 0; $('show').hidden = false; narB(); shots.forEach(s => Voice.get(Voice.who, s.cap)); frame();
  }
  function frame() {
    const s = shots[si], my = ++tok; clearTimeout(tm); Voice.stop(); const last = si === shots.length - 1;
    $('reel').innerHTML = `<div class="pic">${V.reel(s.p, s.o)}</div><h2></h2><p></p><div id="bars">${shots.map((_, i) => `<i class="${i <= si ? 'on' : ''}"></i>`).join('')}</div>${last ? '<div id="endc"><button class="go" id="bRe">다시 보기</button></div>' : ''}`;
    const h2 = $('reel').querySelector('h2'), cp = $('reel').querySelector('p'); h2.innerHTML = `우리 마을은<br><b>${esc(s.title.slice(7))}</b>`;
    const ws = (si ? s.cap : '').split(' '), lines = []; for (let i = 0; i < ws.length; i += 3) lines.push(ws.slice(i, i + 3)); // 자막은 세 낱말씩, 읽는 낱말을 노랗게
    const word = k => { if (my !== tok || !si) return; const L = Math.floor(k / 3); cp.innerHTML = lines[L].map((w, i) => `<span class="${i === k % 3 ? 'now' : ''}">${esc(w)}</span>`).join(' '); cp.style.animation = k % 3 ? 'none' : ''; }; word(0); const pace = ms => { const n = s.cap.length; let c = 0; if (si) ws.forEach((w, k) => { if (k) setTimeout(() => word(k), ms * c / n); c += w.length + 1; }); }; if (si) Snd.play(s.fx || 'drop');
    if (last) $('bRe').onclick = e => { e.stopPropagation(); si = 0; frame(); };
    const wait = ms => new Promise(r => { tm = setTimeout(r, ms); }), t0 = Date.now(), alive = () => my === tok;
    (async () => {
      const b = Snd.on ? await Promise.race([Voice.get(Voice.who, s.cap), wait(2500)]) : null; if (!alive()) return;
      if (b) { if (s.fx === 'huss' || s.fx === 'chomp') await wait(350); if (!alive()) return; pace(b.duration * 1000); await Voice.play(b); }
      else { pace(ws.length * 400); if (!(Snd.on && await Voice.read(s.cap))) await wait(ws.length * 400 + 500); }
      if (!alive()) return;
      if (si && Snd.on) for (const id in s.o.say) { const q = await Voice.get(id, s.o.say[id]); if (!alive()) return; if (q) await Voice.play(q); if (!alive()) return; }
      await wait(Math.max(300, 1900 - (Date.now() - t0))); if (alive() && !last) { si++; frame(); }
    })();
  }
  const adv = () => { if (si < shots.length - 1) { si++; frame(); } };
  const closeShow = () => { tok++; clearTimeout(tm); Voice.stop(); $('show').hidden = true; lt++; $('reel').innerHTML = ''; };
  $('reel').onclick = adv; $('bClose').onclick = closeShow; Voice.sys();
  const narB = () => { $('bNar').textContent = Voice.who === 'f' ? 'AI 성우: 여자' : 'AI 성우: 남자'; };
  $('bNar').onclick = () => { sv.nar = Voice.who = Voice.who === 'f' ? 'm' : 'f'; save(); narB(); shots.forEach(s => Voice.get(Voice.who, s.cap)); frame(); };

  new ResizeObserver(() => { if (view === 'play') size(); }).observe($('board'));
  const hot = window.claude && window.claude.hot; if (hot) { hot.snapshot(() => ({ v: view, l: free ? null : lv && lv.id, P })); const re = d => { if (d && d.v === 'play') start(d.l ? all.find(l => l.id === d.l) : null, d.P); else if (d && d.v === 'map') go('map'); }; hot.ready ? hot.ready(re) : re(hot.data); }
}
