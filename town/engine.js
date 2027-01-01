// 이야기 엔진: 칸(장면 + 인물)을 순서대로 계산해 사건·표정·자막을 만든다. DOM을 모른다.
(function (root) {
  const CAST = {
    minji:  { name: '민지',   bio: '떡집 사장님' },
    junho:  { name: '준호',   bio: '감자 농부' },
    dusik:  { name: '두식',   bio: '마을 헬스왕' },
    granny: { name: '할머니', bio: '소문의 중심' },
    chief:  { name: '이장님', bio: '마이크 담당' },
    huss:   { name: '후스',   bio: '파티 안 가고 훈련하는 애' },
    monster:{ name: '괴물',   bio: '자칭 사람' },
  };
  const SCENES = {
    night:  { name: '밤길',         slots: 2, tip: '괴물이 사람과 단둘이 있으면 잡아먹음. 유령은 산 사람에게 범인을 알려주고, 사람끼리는 소문을 나눔.' },
    love:   { name: '고백',         slots: 2, tip: '둘 다 짝이 없으면 사랑에 빠짐. 정체가 들킨 괴물은 차임.' },
    grave:  { name: '이별',         slots: 2, labels: ['산 사람', '떠난 사람'], tip: '떠난 연인을 보내줘야 새 사랑을 할 수 있음.' },
    meet:   { name: '마을 회의',    slots: 3, tip: '범인 얼굴을 아는 사람이 있으면 그 얼굴을 쫓아냄.' },
    revive: { name: '리스폰 우물',  slots: 1, tip: '죽은 사람이 살아 돌아옴. 누가 먹었는지도 기억함.' },
    forget: { name: '망각의 샘',    slots: 1, tip: '마시면 사랑도 범인도 다 잊음.' },
    mask:   { name: '얼굴 가게',    slots: 2, labels: ['손님', '얼굴 주인'], tip: '왼쪽 손님이 오른쪽 사람의 얼굴을 쓰고 나감.' },
    crown:  { name: '왕 뽑기',      slots: 1, tip: '오늘의 왕이 됨. 왕은 회의에서 쫓겨나지 않음. 왕을 먹으면 그놈이 왕임.' },
    steal:  { name: '사탕 훔치기',  slots: 2, labels: ['도둑', '사탕 주인'], tip: '훔치면 나쁜 짓 1점. 연인 사탕은 선물로 쳐줌.' },
    santa:  { name: '산타의 밤',    slots: 3, tip: '모인 사람 중 나쁜 짓을 제일 많이 한 하나를 잡아감. 잡아먹기도 1점. 동점이면 그냥 감.' },
    court:  { name: '후스 훈련',    slots: 1, tip: '후스 후스 후스! 한 번 할 때마다 빨라짐. 괴물보다 빠르면 안 잡히고, 3번 더 많으면 괴물을 날려버림. 괴물도 훈련할 수 있음.' },
    party:  { name: '파티',         slots: 3, tip: '아는 소문이 다 퍼짐. 대신 노느라 후스 훈련한 건 전부 사라짐.' },
  };

  // 조사 붙이기: j('민지','이/가') -> 민지가
  function j(w, p) {
    const [a, b] = p.split('/'), c = w.charCodeAt(w.length - 1) - 0xac00;
    const f = c >= 0 && c < 11172 ? c % 28 : 0;
    if (a === '으로') return w + (f && f !== 8 ? a : b);
    return w + (f ? a : b);
  }
  const fresh = ids => {
    const s = { king: null, c: {} };
    for (const id of ids) s.c[id] = { id, face: id, alive: true, gone: false, love: null, knows: [], killer: null, bad: 0, huss: 0 };
    return s;
  };
  const copy = s => ({ king: s.king, c: Object.fromEntries(Object.entries(s.c).map(([k, v]) => [k, { ...v, knows: v.knows.slice() }])) });
  const label = c => c.face === c.id ? CAST[c.id].name : `${CAST[c.face].name} 얼굴을 한 ${CAST[c.id].name}`;

  function step(s, scene, who) {
    const mood = {}, ev = []; let cap = '', fx = '';
    const say = {};
    const C = who.map(id => id ? s.c[id] : null);
    for (const c of C) if (c) mood[c.id] = c.gone ? 'gone' : c.alive ? 'calm' : 'ghost';
    const on = C.filter(c => c && !c.gone);
    const E = (t, a, b) => ev.push({ t, a: a && a.id, b: b && b.id, face: a && a.face, bface: b && b.face });
    const N = c => label(c), knows = (a, b) => a.knows.includes(b.face) && a.face !== b.face;
    const learn = (a, f) => { if (f && a.id !== f && a.face !== f && a.id !== 'monster' && !a.knows.includes(f)) { a.knows.push(f); return true; } return false; };
    const away = C.find(c => c && c.gone);
    const [A, B] = C;
    const both = A && B && !A.gone && !B.gone;
    const solo = on[0];

    if (!on.length) cap = away ? `${j(N(away), '은/는')} 이제 마을에 없음.` : '';
    else if (scene === 'night') {
      if (!both) { cap = solo.alive ? `${j(N(solo), '이/가')} 혼자 밤길을 걸음.` : `유령이 된 ${j(N(solo), '이/가')} 떠다님.`; if (solo.alive && solo.id !== 'monster') mood[solo.id] = 'nervous'; }
      else if (A.alive && B.alive) {
        const X = A.id === 'monster' ? A : B.id === 'monster' ? B : null;
        if (X) {
          const Y = X === A ? B : A;
          if (Y.huss - X.huss >= 3) { mood[Y.id] = 'huss'; mood[X.id] = 'shock'; X.gone = true; fx = 'ko'; say[Y.id] = '후스!!!'; cap = `${j(N(Y), '이/가')} 후스 파워로 ${j(N(X), '을/를')} 날려버림.`; E('ko', Y, X); if (s.king === X.id) s.king = null; }
          else if (knows(Y, X) && X.huss <= Y.huss) { mood[Y.id] = 'scared'; mood[X.id] = 'hungry'; say[Y.id] = '너지?!'; cap = `${j(N(Y), '은/는')} 정체를 알아서 바로 도망침.`; E('flee', Y, X); }
          else if (Y.huss > X.huss && X.love !== Y.face) { mood[Y.id] = 'run'; mood[X.id] = 'sad'; say[Y.id] = '후스 후스!'; cap = `${j(N(Y), '이/가')} 너무 빨라서 ${j(N(X), '이/가')} 못 잡음.`; E('outrun', Y, X); }
          else if (X.love === Y.face) { mood[X.id] = 'love'; mood[Y.id] = Y.love === X.face ? 'love' : 'calm'; say[X.id] = '너는 안 먹어'; cap = `${j(N(X), '은/는')} 사랑 때문에 ${j(N(Y), '을/를')} 못 먹음.`; E('spare', X, Y); }
          else {
            Y.alive = false; Y.killer = X.face; learn(Y, X.face); X.bad++;
            mood[X.id] = 'eating'; mood[Y.id] = 'eaten'; fx = 'chomp';
            cap = `${j(N(X), '이/가')} ${j(N(Y), '을/를')} 꿀꺽함.`; E('eat', X, Y);
            if (s.king === Y.id) { s.king = X.id; cap = `${j(N(X), '이/가')} 왕을 꿀꺽하고 왕이 됨.`; E('usurp', X, Y); }
          }
        } else {
          const ab = knows(A, B), ba = knows(B, A);
          if (ab || ba) { const P = ab ? A : B, Q = ab ? B : A; mood[P.id] = 'scared'; mood[Q.id] = 'shock'; say[P.id] = '저리 가!'; say[Q.id] = '나?'; cap = `${j(N(P), '은/는')} ${j(N(Q), '이/가')} 괴물인 줄 알고 도망침.`; E('flee', P, Q); }
          else {
            let told = false;
            for (const [P, Q] of [[A, B], [B, A]]) for (const f of P.knows.slice()) if (learn(Q, f)) {
              told = true; mood[P.id] = 'sneaky'; mood[Q.id] = 'shock'; say[P.id] = `범인은 ${CAST[f].name}`; cap = `${j(N(Q), '은/는')} ${N(P)}에게 소문을 들음.`; E('rumor', P, Q);
            }
            if (!told) { const lov = A.love === B.face && B.love === A.face; mood[A.id] = mood[B.id] = lov ? 'love' : 'happy'; cap = lov ? '둘이 손잡고 밤길을 걸음.' : '오늘 밤은 아무 일도 없음.'; }
          }
        }
      } else if (!A.alive && !B.alive) cap = '유령끼리 밤새 수다 떪.';
      else {
        const G = A.alive ? B : A, L = A.alive ? A : B;
        if (L.id === 'monster') { mood[L.id] = 'scared'; say[G.id] = '나 기억나?'; cap = `${j(N(L), '이/가')} 유령을 보고 기절할 뻔함.`; E('haunt', G, L); }
        else if (learn(L, G.killer)) { mood[L.id] = 'shock'; say[G.id] = `${j(CAST[G.killer].name, '이/가')} 먹음`; cap = `유령 ${j(N(G), '이/가')} ${N(L)}에게 범인을 알려줌.`; E('tell', G, L); }
        else { mood[L.id] = 'sad'; cap = `${j(N(L), '이/가')} 유령 ${j(N(G), '과/와')} 이야기함.`; }
      }
    } else if (scene === 'love') {
      if (!both) { cap = solo.alive ? `${j(N(solo), '이/가')} 혼자 고백 연습을 함.` : `유령 ${j(N(solo), '이/가')} 혼자 꽃밭에 있음.`; }
      else if (A.alive && B.alive) {
        if (A.face === B.face || A.id === B.face || B.id === A.face) { mood[A.id] = mood[B.id] = 'shock'; cap = '똑같은 얼굴이 둘이라 고백이 안 됨.'; E('double', A, B); }
        else if (knows(A, B) || knows(B, A)) { const P = knows(A, B) ? A : B, Q = P === A ? B : A; mood[P.id] = 'scared'; mood[Q.id] = 'sad'; say[P.id] = '괴물이잖아!'; cap = `${j(N(P), '은/는')} 정체를 알아서 ${j(N(Q), '을/를')} 참.`; E('reject', P, Q); }
        else if (A.love === B.face && B.love === A.face) { mood[A.id] = mood[B.id] = 'love'; fx = 'hearts'; cap = '둘은 여전히 사랑함.'; E('still', A, B); }
        else if ((A.love && A.love !== B.face) || (B.love && B.love !== A.face)) {
          const P = A.love && A.love !== B.face ? A : B, Q = P === A ? B : A;
          mood[P.id] = 'awkward'; mood[Q.id] = 'sad'; say[P.id] = '짝이 있어서…'; fx = 'broken';
          cap = `${j(N(P), '은/는')} 짝이 있어서 ${j(N(Q), '을/를')} 거절함.`; E('reject', P, Q);
        } else { A.love = B.face; B.love = A.face; mood[A.id] = mood[B.id] = 'love'; fx = 'hearts'; cap = `${j(N(A), '과/와')} ${j(N(B), '이/가')} 사랑에 빠짐.`; E('love', A, B); E('love', B, A); }
      } else if (!A.alive && !B.alive) { const l = A.love === B.face && B.love === A.face; cap = l ? '둘은 유령이 돼서도 사랑함.' : '유령끼리 꽃구경함.'; if (l) { fx = 'hearts'; E('ghostlove', A, B); } }
      else { const L = A.alive ? A : B, G = L === A ? B : A; if (L.love === G.face) { mood[L.id] = 'sad'; cap = `${j(N(L), '은/는')} 아직도 ${j(N(G), '을/를')} 기다림.`; E('wait', L, G); } else { mood[L.id] = 'scared'; cap = `유령의 고백에 ${j(N(L), '이/가')} 얼어붙음.`; } }
    } else if (scene === 'grave') {
      if (!both) { cap = solo.alive ? `${j(N(solo), '이/가')} 언덕에서 바람을 쐼.` : `유령 ${j(N(solo), '이/가')} 인사를 기다림.`; }
      else if (B.alive) { mood[B.id] = 'awkward'; mood[A.id] = A.alive ? 'awkward' : 'ghost'; say[B.id] = '나 살아있는데'; cap = `${j(N(B), '은/는')} 멀쩡해서 분위기가 이상해짐.`; }
      else if (!A.alive) cap = '유령이 유령을 배웅함.';
      else if (A.love === B.face) { A.love = null; mood[A.id] = 'cry'; cap = `${j(N(A), '은/는')} ${j(N(B), '을/를')} 마음에서 보내줌.`; E('mourn', A, B); }
      else { const k = A.id === 'monster'; mood[A.id] = k ? 'sneaky' : 'sad'; cap = k ? '괴물이 슬픈 척함.' : `${j(N(A), '은/는')} ${j(N(B), '을/를')} 그리워함.`; E(k ? 'croc' : 'grieve', A, B); }
    } else if (scene === 'meet') {
      const L = on.filter(c => c.alive); let hit = null, by = null, imm = null;
      for (const a of L) for (const b of L) if (a !== b && knows(a, b)) { if (s.king === b.id) { imm = imm || [a, b]; } else if (!hit) { hit = b; by = a; } }
      for (const c of L) mood[c.id] = 'calm';
      if (hit) {
        for (const c of L) mood[c.id] = 'angry'; mood[hit.id] = 'shock'; hit.gone = true; say[by.id] = '저 얼굴임!'; fx = 'boot';
        cap = `${j(N(hit), '이/가')} 마을에서 쫓겨남.`; E('expel', by, hit);
        if (s.king === hit.id) s.king = null;
      } else if (imm) { mood[imm[0].id] = 'angry'; mood[imm[1].id] = 'smug'; say[imm[1].id] = '나 왕인데?'; cap = `${j(N(imm[1]), '은/는')} 왕이라서 못 쫓아냄.`; E('immune', imm[0], imm[1]); }
      else { for (const c of L) mood[c.id] = 'awkward'; cap = L.length > 1 ? '아무도 범인을 몰라서 회의가 그냥 끝남.' : '사람이 없어서 회의가 안 열림.'; }
    } else if (scene === 'revive') {
      if (!A.alive) { A.alive = true; A.killer = null; mood[A.id] = 'happy'; say[A.id] = '리스폰!'; fx = 'spark'; cap = `${j(N(A), '이/가')} 리스폰됨.`; E('revive', A); }
      else { mood[A.id] = 'awkward'; cap = `${j(N(A), '은/는')} 안 죽어서 리스폰이 안 됨.`; }
    } else if (scene === 'forget') {
      if (A.alive) { const had = A.love || A.knows.length; A.love = null; A.knows = []; mood[A.id] = 'blank'; say[A.id] = '여긴 어디?'; cap = had ? `${j(N(A), '은/는')} 전부 까먹음.` : `${j(N(A), '은/는')} 까먹을 게 없었음.`; if (had) E('forget', A); }
      else cap = '유령은 물을 못 마심.';
    } else if (scene === 'mask') {
      if (!both) { cap = `${j(N(solo), '이/가')} 얼굴 가게를 구경함.`; }
      else if (!A.alive) cap = '유령은 얼굴을 못 씀.';
      else if (A.face === B.face) { mood[A.id] = 'awkward'; cap = '이미 같은 얼굴임.'; }
      else {
        const before = N(A); A.face = B.face; A.knows = A.knows.filter(f => f !== A.face); mood[A.id] = 'smug'; if (B.alive) mood[B.id] = 'shock'; fx = 'spark';
        cap = A.face === A.id ? `${j(CAST[A.id].name, '이/가')} 원래 얼굴로 돌아옴.` : `${j(before, '이/가')} ${CAST[A.face].name} 얼굴을 쓰고 나옴.`; E('mask', A, B);
      }
    } else if (scene === 'crown') {
      if (A.alive) { s.king = A.id; mood[A.id] = 'smug'; fx = 'spark'; cap = `오늘은 ${j(N(A), '이/가')} 왕임.`; E('crown', A); }
      else cap = '유령은 왕이 못 됨.';
    } else if (scene === 'steal') {
      if (!both) { cap = `${j(N(solo), '이/가')} 사탕 항아리를 지켜봄.`; }
      else if (!A.alive || !B.alive) cap = '유령이 끼어서 사탕이 안 움직임.';
      else if (knows(A, B)) { mood[A.id] = 'scared'; cap = `${j(N(A), '은/는')} 무서워서 못 훔침.`; }
      else if (B.love === A.face) { mood[A.id] = mood[B.id] = 'love'; say[B.id] = '다 가져'; cap = `${j(N(B), '이/가')} 연인 ${N(A)}에게 사탕을 그냥 줌.`; E('gift', B, A); }
      else { A.bad++; mood[A.id] = 'sneaky'; mood[B.id] = 'angry'; say[B.id] = '내 사탕!'; cap = `${j(N(A), '이/가')} ${N(B)}의 사탕을 훔침.`; E('steal', A, B); }
    } else if (scene === 'santa') {
      const L = on.filter(c => c.alive), m = Math.max(0, ...L.map(c => c.bad)), top = L.filter(c => c.bad === m);
      if (m > 0 && top.length === 1) { const t = top[0]; for (const c of L) mood[c.id] = 'happy'; mood[t.id] = 'shock'; t.gone = true; fx = 'sack'; cap = `산타가 제일 나쁜 ${j(N(t), '을/를')} 잡아감.`; E('santa', t); if (s.king === t.id) s.king = null; }
      else { for (const c of L) mood[c.id] = m ? 'nervous' : 'happy'; cap = m ? '나쁜 짓이 동점이라 산타가 헷갈려서 그냥 감.' : '다들 착해서 산타가 선물만 두고 감.'; if (m) E('tie'); else E('gifted'); }
    }
    else if (scene === 'court') {
      if (A.alive) { A.huss++; mood[A.id] = 'huss'; fx = 'huss'; cap = A.huss === 1 ? `${j(N(A), '은/는')} 혼자 훈련함. 후스 후스 후스.` : `${j(N(A), '이/가')} 또 훈련함. 후스 파워 ${A.huss}.`; E('huss', A); }
      else { cap = `유령 ${j(N(A), '은/는')} 공이 손을 통과함.`; }
    } else if (scene === 'party') {
      const L = on.filter(c => c.alive), bad = L.find(a => L.some(b => a !== b && knows(a, b)));
      if (bad) { const X = L.find(b => b !== bad && knows(bad, b)); for (const c of L) mood[c.id] = c === X ? 'awkward' : 'scared'; say[bad.id] = '쟤가 범인임!'; cap = `${j(N(X), '이/가')} 나타나서 파티가 망함.`; E('panic', bad, X); }
      else if (!L.length) cap = '유령들만 춤추는 파티임.';
      else {
        const lost = L.filter(c => c.huss), fs = [...new Set(L.flatMap(c => c.knows))]; let heard = 0;
        for (const c of on) mood[c.id] = 'dance'; for (const c of L) { c.huss = 0; for (const f of fs) if (learn(c, f)) { heard++; E('rumor', L.find(a => a.knows.includes(f) && a !== c), c); } E('party', c); }
        fx = 'party'; cap = heard ? '파티에서 범인 소문이 쫙 퍼짐.' : lost.length ? `${j(N(lost[0]), '은/는')} 노느라 훈련한 게 다 사라짐.` : L.length === 1 ? `${j(N(L[0]), '이/가')} 혼자 파티함.` : '다들 파티하러 나감.'; for (const c of lost) E('softened', c);
      }
    }
    return { mood, ev, cap, fx, say };
  }

  function run(ids, panels) {
    let s = fresh(ids); const out = [], evs = [];
    panels.forEach((p, i) => {
      const before = copy(s); let r = { mood: {}, ev: [], cap: '', fx: '', say: {} };
      if (p && p.scene && p.who.some(Boolean)) {
        if (p.free) for (const id of p.who) { if (id) r.mood[id] = s.c[id].gone ? 'calm' : s.c[id].alive ? 'calm' : 'ghost'; } // 자유 칸: 규칙 없이 연출만
        else r = step(s, p.scene, p.who);
        for (const id of p.who) if (id) { if (p.mood && p.mood[id]) r.mood[id] = p.mood[id]; if (p.say && p.say[id] != null) { if (p.say[id]) r.say[id] = p.say[id]; else delete r.say[id]; } }
      }
      if (p && p.cap) r.cap = p.cap;
      r.ev.forEach(e => { e.p = i; evs.push(e); });
      out.push({ ...r, before, after: copy(s) });
    });
    const find = (t, a, b, from = 0) => evs.find(e => e.t === t && (!a || e.a === a) && (!b || e.b === b) && e.p >= from);
    return { out, evs, end: s, find, has: (...a) => !!find(...a) };
  }
  root.Town = { CAST, SCENES, j, fresh, copy, step, run, label };
})(typeof window !== 'undefined' ? window : globalThis);
