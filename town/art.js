// 그림: 인물·장면을 SVG 문자열로 만든다. 인물 원점은 발 가운데, 위쪽이 음수.
(function (root) {
  const K = '#2a1838', W = 2.6;
  const p = (d, f, s = K, w = W, x = '') => `<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${x}/>`;
  const c = (x, y, r, f, s = 'none', w = W) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
  const e = (x, y, a, b, f, s = 'none', w = W) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
  const r = (x, y, w, h, f, rx = 0, s = 'none', sw = W) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
  const line = (d, s = K, w = W) => p(d, 'none', s, w);
  const t = (x, y, s, str, f = K, x2 = '') => `<text x="${x}" y="${y}" font-size="${s}" text-anchor="middle" fill="${f}" font-family="Jua,sans-serif" ${x2}>${str}</text>`;
  const g = (tr, s, cls = '') => `<g transform="${tr}"><g class="${cls}">${s}</g></g>`;
  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const rnd = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

  const SKIN = { minji: '#ffd9bd', junho: '#f2bd92', dusik: '#dd9a6c', granny: '#f6cfae', chief: '#eebd97', monster: '#9a6be0' };
  const DARK = { minji: '#f2b797', junho: '#d99a6e', dusik: '#bb784d', granny: '#dcab88', chief: '#cf966f', monster: '#7447ba' };

  // ---------- 표정 ----------
  function face(m, mon) {
    const dx = mon ? 15 : 12, y = -80; let s = '';
    const eye = (k, ry = 5.2) => c(k * dx, y, 0, '') + e(k * dx, y, mon ? 5.4 : 4, ry, K) + c(k * dx + 1.5, y - 2, 1.5, '#fff');
    const both = f => f(-1) + f(1);
    const wide = k => c(k * dx, y, 7.5, '#fff', K, 2) + c(k * dx, y, 2.6, K);
    const brow = (a, b, h = 11) => both(k => line(`M${k * (dx - 6)} ${y - h + a}L${k * (dx + 5)} ${y - h + b}`, K, 3));
    const blush = (f = '#ff7f8e') => both(k => e(k * (dx + 8), y + 10, 5.5, 3.4, f).replace('/>', ' opacity=".55"/>'));
    const mo = y + 15;
    switch (m) {
      case 'love': s = both(k => p(`M${k * dx} ${y + 7}c-10-7-9-14-4-14q3 0 4 4q1-4 4-4c5 0 6 7-4 14z`, '#ff3d6e', K, 1.8)) + blush() + p(`M-8 ${mo - 2}q8 12 16 0z`, '#8c2340', K, 2); break;
      case 'happy': s = both(k => line(`M${k * dx - 5} ${y + 2}q5-8 10 0`, K, 3)) + blush() + p(`M-8 ${mo - 2}q8 12 16 0z`, '#8c2340', K, 2); break;
      case 'nervous': case 'awkward': s = both(k => eye(k)) + brow(-2, 2) + line(`M-7 ${mo + 1}q3-4 6 0t7 0`) + p(`M${dx + 13} ${y - 12}q7 9 0 11q-7-2 0-11z`, '#8fe0ff', K, 1.6); break;
      case 'scared': s = both(wide) + brow(-4, 3, 13) + p(`M-9 ${mo + 6}q9-16 18 0q-9 4-18 0z`, '#8c2340', K, 2) + both(k => line(`M${k * 30} ${y - 26}l${k * 6}-8`, '#8fe0ff', 3)); break;
      case 'shock': s = both(wide) + e(0, mo + 3, 5, 8, '#8c2340', K, 2); break;
      case 'sad': s = both(k => eye(k, 4.4)) + brow(-4, 3) + line(`M-6 ${mo + 4}q6-7 12 0`); break;
      case 'cry': s = both(k => line(`M${k * dx - 5} ${y}q5 6 10 0`, K, 3) + p(`M${k * dx - 3} ${y + 5}h6l2 22h-10z`, '#8fe0ff', 'none', 0, 'opacity=".9"')) + brow(-4, 3) + p(`M-7 ${mo + 5}q7-12 14 0z`, '#8c2340', K, 2); break;
      case 'angry': s = both(k => eye(k, 4.4)) + brow(4, -3) + p(`M-9 ${mo + 5}q9-10 18 0z`, '#fff', K, 2); break;
      case 'smug': case 'sneaky': case 'hungry': s = both(k => p(`M${k * dx - 6} ${y - 1}h12q-2 8-6 8t-6-8z`, '#fff', K, 2) + c(k * dx + 2, y + 2.6, 2.4, K)) + brow(1, -3, 9) + line(`M-8 ${mo}q9 8 17-4`, K, 3) + (m === 'hungry' ? p(`M7 ${mo + 1}q5 9 0 11q-5-2 0-11z`, '#8fe0ff', K, 1.5) : ''); break;
      case 'blank': s = both(k => line(`M${k * dx} ${y}m-4 0a4 4 0 1 1 4 4a2 2 0 1 1 0-4`, K, 2.2)) + e(0, mo + 1, 4, 3, '#8c2340', K, 2) + t(30, y - 24, 22, '?', '#fff', `stroke="${K}" stroke-width="5" paint-order="stroke"`); break;
      case 'ghost': s = both(k => e(k * dx, y, 4.5, 7, K)) + e(0, mo + 2, 4, 5, K); break;
      case 'eating': s = both(k => line(`M${k * dx - 6} ${y - 1}q6-8 12 0`, K, 3)); break;
      default: s = both(k => eye(k)) + blush() + line(`M-5 ${mo}q5 5 10 0`);
    }
    return s;
  }

  // ---------- 머리 ----------
  const HEAD = {
    minji: m => p('M-34-80c-3-36 18-44 34-44s37 8 34 44c0 14 2 22-3 28h-62c-5-6-3-14-3-28z', '#33233f') + skull('minji') + face(m) + p('M-29-82c0-20 8-30 29-31c21 1 29 11 29 31c-7-4-12-9-14-16c-10 9-27 14-44 16z', '#33233f') + line('M-14-116q10-6 22-3', '#6b4f7d', 3) + many(5, i => c(25 + 6 * Math.cos(i * 1.257), -106 + 6 * Math.sin(i * 1.257), 4.6, '#ff5a4d', K, 1.5)) + c(25, -106, 3.4, '#ffd24a'),
    junho: m => p('M-30-84c-2-20 10-30 30-30s32 10 30 30l-3 10h-54z', '#7a4524') + skull('junho') + face(m) + p('M-28-86q4-10 12-8q6-6 14-1q8-5 14 1q10-2 16 8v-8h-56z', '#7a4524') + p('M-46-96q46-16 92 0q-4 9-46 8t-46-8z', '#f3c25a') + p('M-25-99c2-22 12-27 25-27s23 5 25 27q-25-8-50 0z', '#ffd777') + p('M-25-99q25-8 50 0l-1-7q-24-7-48 0z', '#e2493b', K, 2) + line('M-10-119q8 5 20 0M-38-94q10-4 18-5M22-98q10 1 16 4', '#d39a35', 2),
    dusik: m => skull('dusik', 31) + p('M-28-92q4-20 28-20t28 20z', '#c98557', 'none', 0) + face(m) + p('M-32-96q32-11 64 0v9q-32-11-64 0z', '#ff4f3b') + p('M31-94l16-8l-4 10l7 7l-19-1z', '#ff4f3b') + line('M-10-115q4-6 3-9M0-116v-9M10-115q-3-5-2-9', K, 3) + line('M-17-60q17 9 34 0', '#bb784d', 2),
    granny: m => many(11, i => { const a = Math.PI * (1.08 + .84 * -i / 10 * -1) ; return c(Math.cos(a) * 30, -84 + Math.sin(a) * 30, 12, i % 2 ? '#d9d3e6' : '#eeeaf6', K, 2); }) + many(5, i => c(-22 + i * 11, -104, 12, i % 2 ? '#eeeaf6' : '#e2dcee')) + skull('granny') + line('M-26-70q3 3 6 2M26-70q-3 3-6 2', '#c48a69', 2) + face(m) + many(2, i => c(i ? 12 : -12, -80, 10.5, 'rgba(255,255,255,.18)', '#d8453a', 2.6)) + line('M-2-81q2-2 4 0', '#d8453a') + many(5, i => c(-20 + i * 10, -106, 8, i % 2 ? '#f6f3fb' : '#e2dcee', K, 1.6)),
    chief: m => p('M-30-76q-6-14 2-24h56q8 10 2 24z', '#eee') + skull('chief') + face(m) + p('M0-67q-8-7-20 2q9 7 20 1q11 6 20-1q-12-9-20-2z', '#fff', K, 2) + p('M-30-95c0-22 12-28 30-28s30 6 30 28q-30-7-60 0z', '#1f9a63') + p('M-31-95q31-10 62 0q8 6 14 7q-20 2-45-2t-45 2q6-1 14-7z', '#177a4d') + c(0, -109, 8, '#ffd24a', K, 2) + p('M0-104v-6q-6 0-6-5q6 0 6 5q0-5 6-5q0 5-6 5', '#1f9a63', '#1f9a63', 1.6),
    monster: m => p('M-27-104q-15-9-13-26q14 6 23 17z', '#ffd24a') + p('M27-104q15-9 13-26q-14 6-23 17z', '#ffd24a') + p('M-39-76c0-28 16-40 39-40s39 12 39 40c0 20-14 28-39 28s-39-8-39-28z', '#9a6be0') + p('M-30-58q30 16 64-6q-6 16-34 16q-20 0-30-10z', '#7447ba', 'none', 0) + e(-16, -104, 10, 4, '#c3a1f5') + p('M-9-118q-9-12 3-17q-2 6 6 6q12 1 7 12q-8-4-16-1z', '#4a3320', K, 2) + face(m, 1) + (m === 'eating' ? '' : p('M-7-64l3.500 8l3.500-7zM4-63l3 7l4-8z', '#fff', K, 1.6)),
  };
  function skull(id, w = 28) { return e(-w, -78, 5, 7, SKIN[id], K) + e(w, -78, 5, 7, SKIN[id], K) + p(`M${-w}-84c0-20 12-27 ${w}-27s${w} 7 ${w} 27c0 22-12 31-${w} 31s${-w}-9-${w}-31z`, SKIN[id]) + p(`M${-w + 5}-66q${w} 14 ${2 * w - 8}-6q-5 18-${w - 3} 18q-16 0-${w - 3}-12z`, DARK[id], 'none', 0, 'opacity=".55"'); }

  // ---------- 몸 ----------
  const legs = (f, sh) => p('M-14-22h11v20h-11z', f) + p('M3-22h11v20h-11z', f) + p('M-18 0q0-8 9-8h7v8z', sh) + p('M18 0q0-8-9-8h-7v8z', sh);
  function arms(m, sl, sk, x = 21) {
    const up = m === 'scared' || m === 'shock' || m === 'happy', ang = m === 'angry';
    const A = k => { const q = up ? `M${k * x}-46q${k * 16}-4 ${k * 17}-22` : (ang && k > 0) ? `M${x}-44q14 2 24-6` : m === 'sneaky' || m === 'love' ? `M${k * x}-44q${k * 10} 14 ${-k * 11} 16` : `M${k * x}-45q${k * 10} 8 ${k * 7} 22`;
      const end = up ? [k * (x + 17), -69] : (ang && k > 0) ? [x + 26, -51] : m === 'sneaky' || m === 'love' ? [k * (x - 12), -28] : [k * (x + 7), -22];
      return line(q, K, 13) + line(q, sl, 8.5) + c(end[0], end[1], 6, sk, K, 2.2); };
    return A(-1) + A(1);
  }
  const BODY = {
    minji: (m, k) => legs('#fff3e4', '#ff5a4d') + p('M-15-54h30l10 36q-25 9-50 0z', '#ff6f5e') + p('M-15-54h30l3 16q-18 6-36 0z', '#ffe07a') + line('M0-53l-5 12M0-53l7 20M0-53l2 24', '#d8324a', 3) + arms(m, '#ffe07a', k, 16),
    junho: (m, k) => legs('#3d62b5', '#5d3a20') + p('M-19-52q19-8 38 0l2 34q-21 7-42 0z', '#f6efe0') + p('M-15-38h30l5 20q-20 7-40 0z', '#4a78d0') + line('M-13-38v-14M13-38v-14', '#4a78d0', 5) + r(-7, -33, 14, 9, '#7ba3ee', 2, K, 1.8) + arms(m, '#f6efe0', k, 18),
    dusik: (m, k) => legs('#3a3350', '#fff') + p('M-29-50q29-12 58 0q3 18-9 32h-40q-12-14-9-32z', '#fff') + p('M-13-53q13 12 26 0', DARK.dusik) + t(0, -25, 11, '헬스', '#ff4f3b') + arms(m, SKIN.dusik, k, 27).replace(/stroke-width="13"/g, 'stroke-width="17"').replace(/stroke-width="8.5"/g, 'stroke-width="12.5"'),
    granny: (m, k) => legs('#6a4b93', '#3bb0a0') + p('M-19-52q19-8 38 0l5 36q-24 8-48 0z', '#6a4b93') + p('M-19-52q19-8 38 0l2 26q-21 7-42 0z', '#e0418a') + many(7, i => c(-14 + (i * 9) % 30, -46 + (i * 7) % 18, 2.8, i % 2 ? '#ffd24a' : '#fff')) + line('M0-53v25', K, 2) + arms(m, '#ffb3cf', k, 18),
    chief: (m, k) => legs('#8a6a45', K) + p('M-20-52q20-8 40 0l4 34q-24 8-48 0z', '#fff') + p('M-20-52q10-5 14-5l2 38q-12 1-20-1zM20-52q-10-5-14-5l-2 38q12 1 20-1z', '#c9853d') + p('M-3-54h6l3 18l-6 6l-6-6z', '#d8324a', K, 1.8) + arms(m, '#fff', k, 19),
    monster: (m, k) => p('M-19-18h13v18h-17q-2-8 4-18zM19-18h-13v18h17q2-8-4-18z', '#7447ba') + p('M-26-54q26-12 52 0q12 24 3 40q-29 12-58 0q-9-16 3-40z', '#9a6be0') + e(0, -26, 18, 15, '#d6c0f7') + p('M-4-51h8l4 20l-8 9l-8-9z', '#ff4f3b', K, 2) + p('M-5-51h10l-2 6h-6z', '#d8324a', K, 2) + arms(m, '#9a6be0', k, 24),
  };
  const TOP = { minji: -121, junho: -122, dusik: -113, granny: -117, chief: -121, monster: -116 };
  const crown = f => g(`translate(0 ${TOP[f]})`, p('M-20 4l-5-22l13 9l12-16l12 16l13-9l-5 22q-20-6-40 0z', '#ffd24a') + c(-25, -18, 3, '#ff4f3b', K, 1.5) + c(0, -23, 3.4, '#43c6ff', K, 1.5) + c(25, -18, 3, '#ff4f3b', K, 1.5) + line('M-17-1q17-5 34 0', '#d9992c', 2.4));

  function person(id, o = {}) {
    const f = o.face || id, m = o.mood || 'calm', fake = f !== id;
    if (m === 'gone') return p('M-4 0v-46h8v46z', '#a06a3c') + p('M-34-74h68v30h-68z', '#d79a5b') + t(0, -62, 11, CASTN(id)) + t(0, -49, 11, '이제 없음', '#a3222f');
    if (m === 'eaten') return e(0, -2, 34, 7, 'rgba(0,0,0,.25)') + g('translate(-10 0) rotate(-14)', p('M-12 0q0-9 9-9h7v9z', '#ff5a4d')) + g('translate(16 -1) rotate(20)', p('M-12 0q0-9 9-9h7v9z', '#ff5a4d')) + many(3, i => g(`translate(${-20 + i * 20} ${-30 - (i % 2) * 14})`, c(0, 0, 10 - i, '#fff', K, 2)));
    let s;
    if (m === 'ghost' || o.ghost) s = `<g opacity=".88">` + p('M-22-56q22-12 44 0q10 24 6 44q-7 12-13 1q-7 12-15 1q-8 11-15-1q-7 10-12-1q-4-22 5-44z', '#e8f4ff') + p('M0-54l-12 12M0-54l12 12M-12-42q12 8 24 0', 'none', '#a9c3e0', 2.4) + HEAD[f](m === 'calm' ? 'ghost' : m) + p('M-15-104h30l-15-17z', '#fff', K, 2) + '</g>';
    else {
      s = (id === 'monster' && fake ? p('M14-20q34 8 30-22q-2-9-9-5q4 15-21 11z', '#9a6be0') : '') + BODY[f](m, SKIN[id]) + HEAD[f](m);
      if (fake) s += line(`M${f === 'monster' ? -36 : -28}-66q-6-4-5-14`, '#fff', 2) + line('M-27-58q5-5 10-3M27-58q-5-5-10-3', K, 1.8);
      if (m === 'eating') s += g('translate(0 -58)', p('M-30-6q30-16 60 0q2 32-30 34q-32-2-30-34z', '#8c2340', K, 3) + p('M-28-7l7 9l7-12l7 10l7-11l7 11l7-10l7 12l7-9q-28-14-56 0z', '#fff', K, 1.8) + g('translate(0 14)', line('M-7 0q-2 20-9 26M7 0q3 18 10 25', K, 11) + line('M-7 0q-2 20-9 26M7 0q3 18 10 25', '#4a78d0', 7) + e(-17, 29, 8, 5, '#ff5a4d', K, 2) + e(18, 28, 8, 5, '#ff5a4d', K, 2)));
    }
    return s + (o.king ? crown(f) : '');
  }
  const CASTN = id => root.Town.CAST[id].name;

  // ---------- 배경 ----------
  const defs = `<defs>${[['night', '#1a2260', '#5a4fb5'], ['love', '#ff8f8a', '#ffd9a0'], ['grave', '#2f7f93', '#bfe0b0'], ['meet', '#59c0e8', '#d9f4e6'], ['revive', '#0e3f56', '#1f9a98'], ['forget', '#8b78d8', '#f2c6e8'], ['mask', '#8f1f3c', '#d1413f'], ['crown', '#ffb52e', '#fff0a8'], ['steal', '#e8863a', '#ffd28a'], ['santa', '#12315e', '#6fa9dc'], ['beam', '#eaffff', '#56f0e0']].map(([i, a, b]) => `<linearGradient id="g-${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join('')}<radialGradient id="g-glow"><stop offset="0" stop-color="#fff2b0" stop-opacity=".95"/><stop offset="1" stop-color="#fff2b0" stop-opacity="0"/></radialGradient></defs>`;
  const sky = n => r(0, 0, 320, 240, `url(#g-${n})`);
  const house = (x, y, s, wall, roof, lit) => `<g transform="translate(${x} ${y}) scale(${s})">` + r(-32, -32, 64, 32, wall) + r(10, -32, 22, 32, 'rgba(20,10,50,.18)') + p('M-46-28q12-32 46-34q34 2 46 34q-14-7-23-3q-11-5-23-1q-11-4-23 1q-12-4-23 3z', roof, 'none', 0) + line('M-30-42q30-16 60 0M-38-33q38-14 76 0', 'rgba(255,255,255,.18)', 2.5) + r(-20, -22, 15, 13, lit) + line('M-12.500-22v13M-20-15.500h15', 'rgba(60,20,40,.5)', 1.6) + r(8, -24, 14, 24, 'rgba(60,20,40,.55)', 2) + '</g>';
  const hill = (y, a, f) => p(`M0 ${y}q50-${a} 110-${a * .3}t110-${a * .2}t100-${a * .5}v240h-320z`, f, 'none', 0);
  const tree = (x, y, s, a, b) => `<g transform="translate(${x} ${y}) scale(${s})">` + p('M-5 0q3-30-2-54h14q-6 24-1 54z', '#5b3524', 'none', 0) + c(-20, -62, 24, b) + c(18, -60, 26, b) + c(-2, -84, 28, a) + c(-24, -74, 16, a) + c(-8, -94, 10, 'rgba(255,255,255,.22)') + '</g>';
  const BG = {
    night: () => sky('night') + many(22, i => c(rnd(i) * 320, rnd(i + 50) * 95, .8 + rnd(i + 9) * 1.3, '#fff')) + c(252, 46, 58, 'url(#g-glow)') + c(252, 46, 22, '#fff3c4') + c(245, 40, 4, '#f0dc9c') + c(259, 52, 3, '#f0dc9c') + hill(138, 34, '#38368c') + house(62, 154, .85, '#4d4596', '#2b2568', '#ffcf5a') + house(160, 148, .7, '#4d4596', '#2b2568', '#ffcf5a') + house(262, 158, .95, '#5a4ea6', '#2f2872', '#ffcf5a') + r(0, 152, 320, 24, '#2a2763') + many(13, i => e(12 + i * 25, 160 + (i % 2) * 7, 13, 7, i % 3 ? '#4a4492' : '#5b53a6')) + r(0, 174, 320, 66, '#473f92') + p('M90 240q30-44 40-66h60q10 30 50 66z', '#6a5cb8', 'none', 0) + e(160, 207, 84, 16, 'rgba(255,226,140,.28)') + r(157, 92, 5, 108, '#211c50') + p('M147 92h25l-5-16h-15z', '#211c50', 'none', 0) + c(160, 92, 34, 'url(#g-glow)') + e(159.5, 92, 7, 5, '#fff3c4'),
    love: () => sky('love') + c(160, 92, 40, '#fff0b8') + c(160, 92, 62, 'rgba(255,240,184,.35)') + hill(150, 30, '#f2848e') + hill(172, 20, '#d85f86') + tree(28, 196, 1.35, '#ffc2d6', '#ff9cbd') + tree(298, 192, 1.15, '#ffc2d6', '#ff9cbd') + r(0, 186, 320, 54, '#7fbf62') + e(160, 190, 190, 14, '#95d074') + many(26, i => { const x = rnd(i) * 320, y = 194 + rnd(i + 70) * 42; return c(x, y, 3.4, ['#fff', '#ffe07a', '#ff6f9a'][i % 3]) + c(x, y, 1.3, '#f2a02e'); }) + many(14, i => `<ellipse class="petal" style="animation-delay:${-i * .7}s" cx="${rnd(i + 5) * 320}" cy="${rnd(i + 31) * 170}" rx="4" ry="2.4" fill="#fff0f5"/>`),
    grave: () => sky('grave') + c(66, 50, 20, '#fff6d4') + hill(132, 40, '#4b9a94') + hill(160, 28, '#3c8a72') + r(0, 180, 320, 60, '#4f9f5e') + p('M150 206c4-52 34-66 72-66s68 14 72 66z', '#7cc46c', 'none', 0) + p('M222 140c38 0 68 14 72 66h-36c4-30-8-56-36-66z', '#58a457', 'none', 0) + many(9, i => line(`M${166 + i * 13} ${190 - (i % 3) * 14}l2-6l3 6`, '#3f8a4a', 2)) + r(128, 158, 20, 46, '#c9ced6', 4) + r(140, 158, 8, 46, '#a5adb9', 3) + many(3, i => line(`M137 ${168 + i * 9}v5`, '#6d7687', 2.4)) + tree(20, 190, 1, '#2f8a6a', '#23715a') + line('M4 110q-6 40 2 60M30 118q4 30-2 52M44 110q8 30 2 50', '#2f8a6a', 3),
    meet: () => sky('meet') + e(70, 44, 32, 9, '#fff') + e(258, 62, 38, 10, '#fff') + hill(140, 28, '#8ad09a') + tree(160, 192, 2, '#3fa85c', '#2c8a4c') + house(36, 184, .85, '#ffe9c4', '#b0603a', '#8a5a3a') + house(288, 184, .85, '#ffe9c4', '#b0603a', '#8a5a3a') + r(0, 182, 320, 58, '#e8c184') + e(160, 186, 190, 10, '#f2d39c') + line('M20 62q140 46 280 0', '#7a3b2a', 2.4) + many(6, i => { const x = 42 + i * 47, y = 73 + Math.sin((i + .5) / 6 * Math.PI) * 11; return e(x, y + 10, 9, 11, i % 2 ? '#ff5a4d' : '#ffd24a') + r(x - 5, y - 2, 10, 4, '#7a3b2a'); }) + r(104, 20, 112, 30, '#ffd24a', 4, K, 2.4) + t(160, 41, 18, '마을 회의'),
    revive: () => sky('revive') + many(16, i => c(rnd(i + 3) * 320, rnd(i + 90) * 170, 1 + rnd(i) * 2.2, '#9ffff0')) + p('M0 0h60q-6 60-26 100t-34 90zM320 0h-60q6 60 26 100t34 90z', '#0a2f42', 'none', 0) + r(0, 190, 320, 50, '#0c4a56') + e(160, 196, 140, 14, '#14636a') + p('M104 0h112l-14 206h-84z', 'url(#g-beam)', 'none', 0, 'opacity=".55"') + many(7, i => `<circle class="rise" style="animation-delay:${-i * .5}s" cx="${122 + rnd(i) * 76}" cy="${190}" r="${2 + rnd(i + 4) * 3}" fill="#eaffff"/>`),
    forget: () => sky('forget') + c(244, 54, 26, '#fff4e0') + hill(128, 50, '#a593e4') + hill(150, 30, '#8a7ad0') + p('M128 60q20 60 14 130h40q-10-60 6-130z', '#e6f2ff', 'none', 0) + line('M142 74q8 50 8 110M166 74q-2 60 4 110', '#b6cff5', 3) + p('M96 70q40-30 84-6q30-10 44 14q-20 40-40 20q-30-20-50 2q-30 6-38-30z', '#6e5eb8', 'none', 0) + r(0, 186, 320, 54, '#6fc4d8') + e(160, 190, 180, 10, '#a8e6ec') + many(5, i => e([30, 78, 250, 292, 212][i], [212, 228, 226, 206, 234][i], 18, 5, '#4fae82')) + many(3, i => g(`translate(${[30, 250, 292][i]} ${[208, 222, 202][i]})`, p('M0 2q-14-6-11-14q7 2 7 7q-1-9 4-13q5 4 4 13q0-5 7-7q3 8-11 14z', '#ffb7dc', K, 1.5))) + e(160, 208, 54, 9, '#c9b8a8') + e(160, 206, 54, 9, '#e6d8c6'),
    mask: () => sky('mask') + many(8, i => r(i * 42, 0, 3, 190, 'rgba(0,0,0,.13)')) + r(0, 66, 320, 7, '#5c1228') + r(0, 128, 320, 7, '#5c1228') + many(6, i => g(`translate(${34 + i * 50} ${i % 2 ? 34 : 36})`, e(0, 0, 15, 19, ['#fff2dc', '#ff8a4d', '#7fc6a4', '#ffd24a', '#c59bf0', '#fff2dc'][i], K, 2) + line('M-8-5q4-4 7 0M1-5q4-4 7 0', K, 2.4) + (i % 2 ? p('M-7 6q7 10 14 0z', '#8c2340', K, 1.8) : line('M-6 9q6-6 12 0')) + c(-9, 3, 2.6, '#ff5a4d') + c(9, 3, 2.6, '#ff5a4d'))) + many(2, i => g(`translate(${i ? 292 : 28} 102)`, e(0, 0, 13, 17, i ? '#7fc6a4' : '#c59bf0', K, 2) + c(-5, -3, 2.4, K) + c(5, -3, 2.4, K) + line('M-5 7h10'))) + r(126, 82, 68, 104, '#ffd24a', 30, K, 2.4) + r(133, 89, 54, 92, '#bfe9f5', 25) + p('M144 150l28-46h10l-36 58z', 'rgba(255,255,255,.6)', 'none', 0) + r(0, 186, 320, 54, '#6b2a2a') + e(160, 208, 140, 18, '#e8a33d') + e(160, 208, 122, 14, '#c2402f'),
    crown: () => sky('crown') + many(12, i => p(`M160 120L${160 + Math.cos(i * .5236) * 300} ${120 + Math.sin(i * .5236) * 300}L${160 + Math.cos(i * .5236 + .26) * 300} ${120 + Math.sin(i * .5236 + .26) * 300}z`, 'rgba(255,255,255,.34)', 'none', 0)) + p('M0 0h78q-4 90-40 120q-10 40-8 90h-30zM320 0h-78q4 90 40 120q10 40 8 90h30z', '#c42a3e', 'none', 0) + p('M30 0q0 80-22 130M56 0q-4 70-28 110M290 0q0 80 22 130M264 0q4 70 28 110', 'none', '#961c30', 4) + p('M0 0h320v16q-20 18-40 0q-20 18-40 0q-20 18-40 0q-20 18-40 0q-20 18-40 0q-20 18-40 0q-20 18-40 0q-20 18-40 0z', '#e2493b', 'none', 0) + r(0, 200, 320, 40, '#a8641e') + e(160, 212, 104, 18, '#7d4512') + e(160, 206, 104, 18, '#e2493b') + e(160, 204, 86, 13, '#ff6f5e'),
    steal: () => sky('steal') + r(0, 0, 320, 16, '#8a4a1e') + many(5, i => r(i * 78, 16, 7, 170, '#a85c24')) + r(36, 42, 58, 50, '#8fd6f0', 4, '#8a4a1e', 5) + line('M65 42v50M36 67h58', '#8a4a1e', 4) + r(214, 66, 90, 7, '#8a4a1e') + many(4, i => r(220 + i * 21, 46, 15, 20, ['#ff6f5e', '#7fc6a4', '#fff2dc', '#c59bf0'][i], 4, K, 2)) + r(0, 180, 320, 60, '#b86a2c') + many(4, i => r(0, 190 + i * 14, 320, 2, 'rgba(0,0,0,.13)')) + many(3, i => g(`translate(${[18, 302, 286][i]} ${[194, 196, 184][i]}) scale(${[1, 1.1, .8][i]})`, p('M-18-44q-20 24 0 46h36q20-22 0-46z', '#6a2f22') + p('M-20-46h40v-8h-40z', '#854032') + line('M-15-34q-6 12-2 24', '#b06a52', 3))),
    santa: () => sky('santa') + c(56, 44, 18, '#fff8dc') + hill(140, 34, '#4f83bd') + many(4, i => g(`translate(${[24, 120, 214, 300][i]} ${[176, 168, 168, 178][i]}) scale(${[1.2, .8, .8, 1.3][i]})`, p('M0-70l26 34h-12l18 30h-64l18-30h-12z', '#1f7a5c', 'none', 0) + p('M0-70l12 16q-12 8-24 0zM-14-36q14 9 28 0l6 9q-20 10-40 0z', '#fff', 'none', 0) + c(0, -72, 5, '#ffd24a'))) + r(0, 174, 320, 66, '#dcedfb') + e(90, 178, 150, 12, '#f4faff') + e(270, 180, 120, 11, '#f4faff') + g('translate(160 122) scale(1.15)', p('M34-4q34-10 36-44q-22-26-40 2z', '#a8642e') + p('M-30 20q-6-44 10-60h40q16 16 10 60z', '#e2353b') + r(-30, -8, 60, 8, K) + r(-7, -11, 14, 14, '#ffd24a', 2, K, 2) + c(0, -52, 20, '#ffd9bd', K) + p('M-20-54q-2 34 20 36q22-2 20-36q-10 12-20 8q-10 4-20-8z', '#fff') + c(-7, -56, 2.4, K) + c(7, -56, 2.4, K) + c(0, -50, 4, '#ff8f7a', K, 1.5) + p('M-21-62q4-28 26-28q22 2 24 22q-10-6-12-8q3 6 4 14z', '#e2353b') + c(29, -68, 6, '#fff', K, 2) + r(-24, -67, 48, 9, '#fff', 4.5, K, 2)) + many(26, i => `<circle class="petal" style="animation-delay:${-i * .4}s" cx="${rnd(i + 5) * 320}" cy="${rnd(i + 31) * 200}" r="${1.4 + rnd(i) * 1.6}" fill="#fff"/>`),
  };
  const FRONT = {
    revive: () => p('M104 200h112v26q-56 12-112 0z', '#7f8ca0') + many(4, i => line(`M${118 + i * 26} ${204 + (i % 2) * 8}h16`, '#566176', 2.4)) + e(160, 200, 56, 9, 'none', K).replace('fill="none"', 'fill="#9fb0c4" fill-opacity=".25"'),
    steal: () => g('translate(160 208)', p('M-20-42q-8 20-4 42h48q4-22-4-42z', 'rgba(220,245,255,.75)') + many(11, i => c(-15 + (i % 4) * 10, -6 - Math.floor(i / 4) * 10, 5.4, ['#ff5a7a', '#ffd24a', '#5fd3a6', '#b98cff'][i % 4], K, 1.3)) + r(-22, -50, 44, 9, '#ff6f5e', 4, K)),
  };

  const SX = { 1: [160], 2: [92, 228], 3: [60, 160, 260], 4: [45, 122, 198, 275] }, SC = { 1: 1.12, 2: 1.06, 3: .9, 4: .72 };
  function bubble(x, y, str) { const w = str.length * 13 + 18, X = Math.max(w / 2 + 4, Math.min(316 - w / 2, x)); return `<g class="bub">${p(`M${X - w / 2 + 9} ${y - 26}h${w - 18}q9 0 9 9v6q0 9-9 9h${-(w / 2) + 9 + (X - x) + 7}l-7 9l-3-9h${-(w / 2) + 9 - (X - x) + 0 - 4}q-9 0-9-9v-6q0-9 9-9z`, '#fff', K, 2.2)}${t(X, y - 9, 14, str)}</g>`; }
  const heart = (x, y, s, f) => g(`translate(${x} ${y}) scale(${s})`, p('M0 8c-18-12-15-24-7-24q5 0 7 7q2-7 7-7c8 0 11 12-7 24z', f, K, 2));
  const FX = {
    chomp: () => g('translate(160 50) rotate(-8)', p('M-62 0l-10-14l18-2l-2-18l20 8l12-16l14 14l18-12l6 18l22-2l-8 16l14 12l-20 6l-2 16l-20-6l-14 12l-12-12l-20 6z', '#ffd24a', K, 3) + t(-5, 6, 24, '꿀꺽!', '#d8242f'), 'boom'),
    hearts: () => many(5, i => `<g class="floaty" style="animation-delay:${-i * .5}s">${heart(122 + i * 19, 74 - (i % 2) * 24, .7 + (i % 3) * .25, i % 2 ? '#ff3d6e' : '#ff86a8')}</g>`),
    broken: () => heart(160, 74, 1.5, '#ff6f92') + line('M157 53l8 11l-10 8l7 13', K, 3.4),
    spark: () => many(8, i => g(`translate(${(i % 2 ? 238 : 22) + rnd(i) * 60} ${34 + rnd(i + 20) * 110}) scale(${.7 + rnd(i + 3)})`, p('M0-9l2.500 6.500l6.500 2.500l-6.500 2.500l-2.500 6.500l-2.500-6.500l-6.500-2.500l6.500-2.500z', '#fff', '#ffd24a', 1.6), 'tw')),
    boot: () => g('translate(160 74) rotate(-6)', r(-46, -17, 92, 34, '#d8242f', 7, '#fff', 3) + t(0, 9, 23, '추방', '#fff'), 'boom'),
    sack: () => g('translate(160 40)', r(-54, -16, 108, 32, '#e2353b', 7, '#fff', 3) + t(0, 8, 21, '잡아간다!', '#fff'), 'boom'),
  };

  // 새 장면·새 주민은 3D 전용이라, 3D가 안 되는 기기에서는 비슷한 그림을 빌려 쓴다
  BG.court = BG.night; BG.party = BG.crown;
  const alias = (id, as) => { for (const o of [HEAD, BODY, TOP, SKIN, DARK]) o[id] = o[as]; }; alias('huss', 'dusik'); ['c1', 'c2', 'c3'].forEach(c => alias(c, 'junho'));
  const shout = (str, f, k) => () => many(3, i => `<g style="animation-delay:${i * .28}s" class="huf">${t([62, 160, 258][i], [60, 40, 60][i], 27, str[i], f, `stroke="${K}" stroke-width="7" paint-order="stroke" stroke-linejoin="round" style="font-family:'Black Han Sans',Jua"`)}</g>`);
  FX.huss = shout(['후스!', '후스!', '후스!'], '#ffe11f'); FX.party = shout(['둠칫', '', '둠칫'], '#ff8ad8');
  FX.ko = () => g('translate(212 30) rotate(-5)', r(-66, -19, 132, 38, '#1f6fe8', 8, '#fff', 3) + t(0, 9, 24, '날아감!', '#fff'), 'boom');

  // 한 칸 전체. p={scene,who}, o=엔진 결과 한 칸
  function panel(pn, o, opt = {}) {
    if (!pn.scene) return '';
    const S = root.Town.SCENES[pn.scene], n = pn.who.length || S.slots; let s = BG[pn.scene](), says = '';
    pn.who.forEach((id, i) => {
      const x = SX[n][i], sink = pn.scene === 'revive' ? -8 : pn.scene === 'crown' ? -8 : pn.scene === 'forget' ? -6 : 0, y = (n === 3 ? 226 : 218) + sink;
      if (!id) { if (!opt.clean) s += `<g transform="translate(${x} ${y})" class="empty">` + p('M-24-4q-4-44 10-50a25 25 0 1 1 28 0q14 6 10 50z', 'rgba(255,255,255,.2)', '#fff', 2.6, 'stroke-dasharray="7 7"') + (S.labels ? t(0, -20, 12.5, S.labels[i], '#fff', `stroke="${K}" stroke-width="3.5" paint-order="stroke"`) : '') + '</g>'; return; }
      const st = o.after.c[id], be = o.before.c[id], m = o.mood[id] || 'calm';
      const ghost = !be.alive && !be.gone && !(pn.scene === 'revive');
      const kingNow = o.after.king === id || (o.before.king === id && m === 'shock');
      const lift = pn.scene === 'grave' && i === 1 ? -44 : 0, fl = ghost ? -6 : 0;
      s += (m !== 'gone' && m !== 'eaten' ? e(x, y + 1, 30 * SC[n], 6, 'rgba(20,10,40,.28)') : '') + `<g transform="translate(${x} ${y + (ghost ? lift : lift * .5) + fl}) scale(${SC[n] * (ghost && lift ? .85 : 1)})" data-slot="${i}"><g class="ch m-${ghost ? 'ghost' : m}">${person(id, { face: st.face, mood: m, ghost, king: kingNow && m !== 'eaten' })}</g></g>`;
      if (o.say[id]) says += bubble(x, y - (n === 3 ? 121 : 140) + (ghost ? lift : 0), o.say[id]);
    });
    return s + (FRONT[pn.scene] ? FRONT[pn.scene]() : '') + (o.fx && !opt.clean ? FX[o.fx]() : '') + says;
  }
  const svg = (inner, vb = '0 0 320 240', x = '') => `<svg viewBox="${vb}" ${x} aria-hidden="true">${inner}</svg>`;
  const portrait = id => svg(g('translate(0 0)', person(id)), id === 'monster' || id === 'dusik' ? '-50 -140 100 146' : '-48 -138 96 144');

  // 표지: 달밤의 마을
  function cover(tall) {
    const H = (x, y, s, w = '#f7d9a0', f = '#b04a36') => house(x, y, s, w, f, '#fff0a0');
    return svg(`<defs><linearGradient id="g-cov" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b4a52"/><stop offset=".6" stop-color="#2b9a86"/><stop offset="1" stop-color="#ffd07a"/></linearGradient></defs>` +
      r(-400, -200, 1800, 800, 'url(#g-cov)') + many(40, i => c(rnd(i) * 1400 - 200, rnd(i + 50) * 200 - 60, 1 + rnd(i + 9) * 1.8, '#fff8d8')) + c(760, 120, 130, 'url(#g-glow)') + c(760, 120, 56, '#fff3c4') + c(742, 104, 9, '#f0dc9c') + c(776, 138, 7, '#f0dc9c') +
      p('M-400 360q150-150 320-60t300-70t320 60t260-60t600 90v500h-1800z', '#2a8577', 'none', 0) + p('M-400 420q200-110 420-40t380-50t360 50t640-20v400h-1800z', '#1c6a62', 'none', 0) +
      H(120, 420, 1.5) + H(290, 400, 1.15, '#f2c98c', '#8d5a34') + H(700, 400, 1.2, '#f2c98c', '#8d5a34') + H(880, 424, 1.6) + H(500, 384, 1, '#e8b878', '#a2443a') +
      tree(30, 440, 1.7, '#ff9f4a', '#e5702e') + tree(980, 440, 1.8, '#ff9f4a', '#e5702e') + tree(400, 410, 1.1, '#ffb95e', '#ec8236') + tree(610, 410, 1.1, '#ffb95e', '#ec8236') +
      p('M-400 436q400-34 900-20t900 10v300h-1800z', '#0f4f4c', 'none', 0) + p('M290 720q110-190 180-302h60q70 112 180 302z', '#d9a860', 'none', 0) +
      (tall ? [['granny', 385, 'sneaky'], ['chief', 615, 'angry'], ['junho', 448, 'scared'], ['minji', 552, 'shock']] : [['granny', 190, 'sneaky'], ['junho', 320, 'scared'], ['minji', 680, 'shock'], ['chief', 810, 'angry']]).map(([id, x, m], i) => [id, x, m, tall ? (i < 2 ? 470 : 405) : 540]).map(([id, x, m, y]) => e(x, y + 1, tall ? 28 : 50, tall ? 5 : 9, 'rgba(0,0,0,.3)') + g(`translate(${x} ${y}) scale(${tall ? .9 : 1.5})`, person(id, { mood: m }), 'ch m-' + m)).join('') +
      e(500, tall ? 523 : 556, tall ? 50 : 84, tall ? 8 : 13, 'rgba(0,0,0,.35)') + g(tall ? 'translate(500 522) scale(1.2)' : 'translate(500 554) scale(2)', person('monster', { mood: 'smug' }), 'ch m-calm') +
      many(12, i => `<circle class="floaty" style="animation-delay:${-i * .6}s" cx="${80 + i * 78}" cy="${360 + rnd(i) * 150}" r="3" fill="#ffe98a"/>`), tall ? '335 0 330 690' : '100 20 800 560', 'preserveAspectRatio="xMidYMax slice"');
  }
  const empty = (x, y, l) => `<g transform="translate(${x} ${y}) scale(1.35)" class="empty">` + p('M-24-4v-46h12q-8-26 12-26t12 26h12v46z', 'rgba(255,255,255,.22)', '#fff', 2.6, 'stroke-dasharray="7 7"') + (l ? t(0, -24, 13, l, '#fff', `stroke="${K}" stroke-width="3.5" paint-order="stroke"`) : '') + '</g>';
  root.Art = { empty, bubble, fx: n => FX[n](), panel, person, portrait, svg, defs, cover, bg: n => svg(BG[n]() + (FRONT[n] ? FRONT[n]() : '')) };
})(typeof window !== 'undefined' ? window : globalThis);
