// 이야기 목록. t 제목(목표), n 칸 수, sc 장면, ch 인물, ok 목표 판정, s 모범 답안(힌트용), b 보너스 목표
(function (root) {
  const M = 'minji', J = 'junho', D = 'dusik', G = 'granny', C = 'chief', H = 'huss', X = 'monster';
  const P = str => str.split('|').map(x => { const [s, w] = x.trim().split(' '); const m = { M, J, D, G, C, H, X, _: null }; return { scene: s, who: [...w].map(k => m[k]) }; });
  const love = (r, a, b) => r.end.c[a].love === b && r.end.c[b].love === a;
  const LV = [
    { c: '괴물이 있는 마을', hue: 265, L: [
      { t: '밤마다 괴물이 사람을 먹음', n: 1, sc: ['night'], ch: [M, X], ok: r => r.has('eat', X), s: P('night MX'), g: '장면을 칸에 놓고, 인물을 그 안에 놓아보세요.' },
      { t: '괴물도 사랑하는 사람은 안 먹음', n: 2, sc: ['night', 'love'], ch: [M, X], ok: r => r.has('spare', X), s: P('love MX|night MX') },
      { t: '유령이 범인을 다 일러바침', n: 2, sc: ['night', 'love'], ch: [M, J, X], ok: r => r.has('tell'), s: P('night MX|night MJ') },
      { t: '민지가 연인을 먹은 괴물이랑 사귐', n: 4, sc: ['night', 'love', 'grave'], ch: [M, J, X], ok: r => { const e = r.find('eat', X, J), l = r.find('love', M, J); return e && l && l.p < e.p && r.has('love', M, X, e.p); }, s: P('love MJ|night JX|grave MJ|love MX') },
    ] },
    { c: '소문이 빠른 마을', hue: 150, L: [
      { t: '괴물이 회의에서 쫓겨남', n: 3, sc: ['night', 'meet'], ch: [M, J, X], ok: r => r.has('expel', 0, X), s: P('night MX|night MJ|meet JX_') },
      { t: '할머니는 소문만 듣고 괴물을 쫓아냄', n: 4, sc: ['night', 'meet'], ch: [M, J, G, X], ok: r => r.has('rumor', 0, G) && !r.has('tell', 0, G) && r.has('expel', G, X), s: P('night MX|night MJ|night JG|meet GX_') },
      { t: '민지는 사랑하는 괴물을 제 손으로 쫓아냄', n: 4, sc: ['night', 'love', 'meet'], ch: [M, J, X], ok: r => r.has('love', M, X) && r.has('expel', M, X) && r.end.c.minji.love === X, s: P('love MX|night JX|night MJ|meet MX_') },
    ] },
    { c: '죽으면 리스폰되는 마을', hue: 190, L: [
      { t: '준호가 살아 돌아와서 범인을 지목함', n: 3, sc: ['night', 'revive', 'meet'], ch: [J, X], ok: r => r.has('revive', J) && r.has('expel', J, X), s: P('night JX|revive J|meet JX_') },
      { t: '돌아왔더니 연인한테 새 짝이 생김', n: 6, sc: ['night', 'love', 'grave', 'revive'], ch: [M, J, D, X], ok: r => r.evs.some(e => e.t === 'reject' && r.evs.some(v => v.t === 'revive' && v.a === e.b && v.p < e.p) && r.evs.some(l => l.t === 'love' && l.a === e.a && l.b === e.b) && r.end.c[e.a].love && r.end.c[e.a].love !== e.b), s: P('love MJ|night JX|grave MJ|love MD|revive J|love MJ') },
      { t: '먹혔던 민지가 괴물을 차고 준호랑 사귐', n: 4, sc: ['night', 'love', 'revive'], ch: [M, J, X], ok: r => r.has('eat', X) && love(r, M, J) && r.end.c.minji.alive && r.end.c.junho.alive && r.has('reject', 0, X), s: P('night MX|revive M|love MX|love MJ') },
    ] },
    { c: '다 까먹는 마을', hue: 210, L: [
      { t: '민지는 똑같은 놈한테 두 번 먹힘', n: 4, sc: ['night', 'revive', 'forget'], ch: [M, X], ok: r => r.evs.filter(e => e.t === 'eat' && e.b === M).length > 1, s: P('night MX|revive M|forget M|night MX') },
      { t: '괴물이 연인인 걸 까먹고 먹어버림', n: 3, sc: ['night', 'love', 'forget'], ch: [M, X], ok: r => r.evs.some(e => e.t === 'eat' && r.has('love', X, e.b)), s: P('love MX|forget X|night MX') },
      { t: '자기를 먹은 괴물이랑 사랑에 빠짐', n: 4, sc: ['night', 'love', 'revive', 'forget'], ch: [J, X], ok: r => { const e = r.find('eat', X, J); return e && r.has('love', J, X, e.p); }, s: P('night JX|revive J|forget J|love JX') },
      { t: '같은 사람이랑 첫사랑을 두 번 함', n: 3, sc: ['night', 'love', 'forget'], ch: [M, J], ok: r => r.evs.filter(e => e.t === 'love' && e.a === M).length > 1, s: P('love MJ|forget M|love MJ') },
    ] },
    { c: '얼굴을 훔치는 마을', hue: 330, L: [
      { t: '준호는 가짜 민지랑 사귐', n: 2, sc: ['mask', 'love'], ch: [M, J, X], ok: r => r.evs.some(e => e.t === 'love' && e.a === J && e.b === X && e.bface === M), s: P('mask XM|love JX') },
      { t: '준호가 연인 얼굴한테 먹힘', n: 3, sc: ['mask', 'love', 'night'], ch: [M, J, X], ok: r => r.evs.some(e => e.t === 'eat' && e.b === J && e.face === M) && r.has('love', J, M), s: P('love MJ|mask XM|night JX') },
      { t: '아무 잘못 없는 민지가 쫓겨남', n: 4, sc: ['mask', 'night', 'meet'], ch: [M, J, D, X], ok: r => r.evs.some(e => e.t === 'expel' && e.b === M), s: P('mask XM|night JX|night DJ|meet DM_') },
      { t: '도망친 준호가 결국 먹힘', n: 5, sc: ['mask', 'night', 'love'], ch: [J, D, X], ok: r => { const f = r.find('flee', J, X); return f && r.has('eat', X, J, f.p); }, s: P('night DX|night DJ|night JX|mask XD|night JX') },
    ] },
    { c: '매일 왕이 바뀌는 마을', hue: 45, L: [
      { t: '괴물이 왕을 먹고 왕이 됨', n: 2, sc: ['crown', 'night'], ch: [C, X], ok: r => r.has('usurp', X), s: P('crown C|night CX') },
      { t: '범인인데 왕이라서 못 쫓아냄', n: 4, sc: ['crown', 'night', 'meet'], ch: [M, C, X], ok: r => r.has('immune', 0, X), s: P('crown X|night MX|night MC|meet CX_') },
      { t: '새 왕이 뽑히자마자 괴물이 쫓겨남', n: 5, sc: ['crown', 'night', 'meet'], ch: [M, C, X], ok: r => r.has('usurp', X) && r.has('expel', 0, X), s: P('crown M|night MX|night MC|crown C|meet CX_') },
    ] },
    { c: '산타가 잡아가는 마을', hue: 0, L: [
      { t: '산타가 사탕 도둑 민지를 잡아감', n: 2, sc: ['steal', 'santa'], ch: [M, G], ok: r => r.has('santa', M), s: P('steal MG|santa MG_') },
      { t: '산타가 괴물을 보고도 민지를 잡아감', n: 4, sc: ['steal', 'night', 'santa'], ch: [M, J, G, X], ok: r => r.evs.some(e => e.t === 'santa' && e.a === M && r.out[e.p].before.c.monster.bad > 0 && r.out[e.p].before.c.monster.alive && e.p === r.evs.find(v => v.t === 'santa').p) && r.withX, s: P('night JX|steal MG|steal MG|santa MGX') },
      { t: '사탕은 민지가 가졌는데 괴물만 잡혀감', n: 4, sc: ['steal', 'love', 'night', 'santa'], ch: [M, J, G, X], ok: r => r.has('gift', 0, M) && r.evs.some(e => e.t === 'santa' && e.a === X) && r.end.c.minji.bad === 0, s: P('love MJ|steal MJ|night GX|santa MX_') },
    ] },
    { c: '우리 마을', hue: 20, L: [
      { t: '나 빼고 전부 사라짐', n: 4, sc: ['night', 'meet', 'love', 'revive'], ch: [M, J, D, X], ok: r => { const c = Object.values(r.end.c), a = c.filter(x => x.alive && !x.gone); return a.length === 1 && a[0].id !== X; }, s: P('night JX|night DX|night MD|meet MX_') },
      { t: '괴물이 이장님 얼굴로 왕이 되고 진짜 이장님은 쫓겨남', n: 5, sc: ['mask', 'night', 'meet', 'crown', 'revive'], ch: [M, J, C, X], ok: r => r.evs.some(e => e.t === 'expel' && e.b === C) && r.end.c.monster.face === C && !r.end.c.monster.gone && r.end.king === X, s: P('mask XC|night MX|night MJ|meet JC_|crown X') },
      { t: '가짜 민지가 왕이 되고 사랑도 얻고 진짜 민지만 쫓겨남', n: 6, sc: ['mask', 'night', 'meet', 'crown', 'love'], ch: [M, J, D, G, X], ok: r => r.evs.some(e => e.t === 'expel' && e.b === M) && r.end.king === X && r.evs.some(e => e.t === 'love' && e.a === X && e.face === M), s: P('mask XM|night DX|night DG|meet GM_|crown X|love JX') },
    ] },
  ];
  LV.push({ c: '후스 후스 후스 마을', hue: 222, first: 1, L: [
    { t: '다 파티하러 나감 나만 빼고', n: 2, sc: ['party', 'court'], ch: [M, J, D, H], ok: r => r.evs.filter(e => e.t === 'party').length > 1 && r.evs.some(e => e.t === 'huss' && !r.has('party', e.a)), s: P('party MJD|court H'), g: '파티에 셋을 보내고, 한 명은 후스 훈련을 시키세요.' },
    { t: '훈련한 애만 괴물한테 안 잡힘', n: 3, sc: ['court', 'night'], ch: [M, H, X], ok: r => r.has('outrun') && r.has('eat', X), s: P('night MX|court H|night HX') },
    { t: '후스 세 번 하면 괴물도 날아감', n: 4, sc: ['court', 'night'], ch: [H, X], ok: r => r.has('ko', 0, X), s: P('court H|court H|court H|night HX') },
    { t: '파티 한 번 갔다가 바로 먹힘', n: 4, sc: ['court', 'night', 'party'], ch: [M, H, X], ok: r => r.evs.some(e => e.t === 'softened' && r.has('outrun', e.a) && r.find('outrun', e.a).p < e.p && r.has('eat', X, e.a, e.p)), s: P('court H|night HX|party HM_|night HX') },
    { t: '괴물이 더 열심히 훈련해서 따라잡음', n: 5, sc: ['court', 'night'], ch: [H, X], ok: r => { const o = r.find('outrun', H); return o && r.has('eat', X, H, o.p); }, s: P('court H|night HX|court X|court X|night HX') },
  ] });
  const all = []; LV.forEach((c, ci) => c.L.forEach((l, li) => { l.id = ci + '-' + li; l.ci = ci; l.chap = c.c; l.hue = c.hue; all.push(l); }));
  // 산타 문제는 괴물도 그 자리에 있어야 한다
  const check = (l, r, panels) => { const e = r.evs.find(v => v.t === 'santa'); r.withX = !!(e && panels[e.p].who.includes('monster')); return !!l.ok(r); };
  root.Levels = { chapters: LV, all, check };
})(typeof window !== 'undefined' ? window : globalThis);
