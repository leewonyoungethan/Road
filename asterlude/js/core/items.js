import { PATTERNS, TYPES, COLORS } from './data.js';
// Comets edit stars. mode: pick = choose up to n stars out of a hand of 8; now = resolves at once.
const dye = (i, ko, en) => ({ id: 'dye' + i, kind: 'comet', cost: 3, hue: [212, 232, 42, 2, 272][i], glyph: 'c' + i, name: [`${ko} 혜성`, `${en} Comet`], n: 3, mode: 'pick', desc: [`별을 3개까지 골라 <c${i}>${COLORS[i].name[0]}</c${i}>으로 물들인다`, `Dye up to 3 stars <c${i}>${COLORS[i].name[1]}</c${i}>`], apply: s => { s.c = i; } });
const bless = (t, hue) => ({ id: 'make_' + t, kind: 'comet', cost: 4, hue, glyph: t, name: [`${TYPES[t].name[0]} 혜성`, `${TYPES[t].name[1]} Comet`], n: t === 'giant' || t === 'pulsar' ? 2 : 1, mode: 'pick',
  desc: [`별 ${t === 'giant' || t === 'pulsar' ? 2 : 1}개를 <k>${TYPES[t].name[0]}</k>으로 바꾼다: ${TYPES[t].desc[0]}`, `Turn ${t === 'giant' || t === 'pulsar' ? 'up to 2 stars' : '1 star'} into <k>${TYPES[t].name[1]}</k>: ${TYPES[t].desc[1]}`], apply: s => { s.t = t; } });
export const COMETS = [
  dye(0, '청색', 'Azure'), dye(1, '백색', 'Pearl'), dye(2, '금색', 'Gold'), dye(3, '홍색', 'Crimson'), dye(4, '자색', 'Violet'),
  bless('giant', 20), bless('pulsar', 330), bless('binary', 190), bless('nova', 8), bless('ghost', 160), bless('jewel', 50), bless('prism', 300), bless('dark', 255),
  { id: 'grow', kind: 'comet', cost: 3, hue: 100, glyph: 'up', name: ['자라는 혜성', 'Waxing Comet'], n: 2, mode: 'pick', desc: ['별을 2개까지 골라 밝기를 <l>+3</l>', 'Give up to 2 stars <l>+3 brightness</l>'], apply: s => { s.v = Math.min(15, s.v + 3); } },
  { id: 'collapse', kind: 'comet', cost: 3, hue: 0, glyph: 'x', name: ['무너지는 혜성', 'Collapsing Comet'], n: 2, mode: 'pick', desc: ['별을 2개까지 골라 <k>소멸</k>시킨다', '<k>Destroy</k> up to 2 stars'], destroy: true },
  { id: 'echo', kind: 'comet', cost: 4, hue: 180, glyph: 'two', name: ['메아리 혜성', 'Echo Comet'], n: 1, mode: 'pick', desc: ['별 1개를 그대로 <k>복제</k>한다', '<k>Duplicate</k> 1 star exactly'], dup: true },
  { id: 'fortune', kind: 'comet', cost: 4, hue: 48, glyph: 'dust', name: ['별똥별', 'Falling Star'], mode: 'now', desc: ['<d>별가루</d>가 두 배가 된다 (최대 +20)', 'Double your <d>Stardust</d> (up to +20)'], use: (S, a) => a.dust(Math.min(20, Math.max(0, S.dust))) },
  { id: 'oracle', kind: 'comet', cost: 4, hue: 285, glyph: 'eye', name: ['신탁의 혜성', 'Oracle Comet'], mode: 'now', desc: ['무작위 <k>신화</k> 하나를 얻는다 (빈 칸이 필요)', 'Gain a random <k>myth</k> (needs an empty slot)'], can: (S, a) => a.mythRoom(), use: (S, a) => a.giveMyth() },
  { id: 'cartographer', kind: 'comet', cost: 4, hue: 205, glyph: 'map', name: ['길잡이 혜성', 'Wayfinder Comet'], mode: 'now', desc: ['가장 자주 그린 문양의 단계 <k>+2</k>', '<k>+2 levels</k> to your most-drawn pattern'], use: (S, a) => a.levelUp(S.patCount.indexOf(Math.max(...S.patCount)), 2) },
];
export const CHARTS = PATTERNS.map((p, i) => ({ id: 'chart_' + p.id, kind: 'chart', cost: 3, hue: 200 + i * 14, pat: i, mode: 'now', name: [`${p.name[0]} 성도`, `${p.name[1]} Chart`], desc: [`<k>${p.name[0]}</k> 단계 +1 (<l>빛 +${p.gl}</l>, <r>공명 +${p.gr}</r>)`, `<k>${p.name[1]}</k> +1 level (<l>+${p.gl} Light</l>, <r>+${p.gr} Resonance</r>)`], use: (S, a) => a.levelUp(i, 1) }));
export const ITEM = Object.fromEntries([...COMETS, ...CHARTS].map(i => [i.id, i]));
export const PACKS = [
  { id: 'p_star', kind: 'pack', cost: 4, hue: 50, of: 'star', show: 4, name: ['별 주머니', 'Star Pouch'], desc: ['별 4개 중 <k>1개</k>를 골라 내 별로 삼는다', 'Choose <k>1</k> of 4 stars to add to your stars'] },
  { id: 'p_comet', kind: 'pack', cost: 4, hue: 280, of: 'comet', show: 3, name: ['혜성 주머니', 'Comet Pouch'], desc: ['혜성 3개 중 <k>1개</k>를 골라 바로 쓴다', 'Choose <k>1</k> of 3 comets and use it now'] },
  { id: 'p_chart', kind: 'pack', cost: 4, hue: 205, of: 'chart', show: 4, name: ['성도 묶음', 'Chart Bundle'], desc: ['성도 4장 중 <k>1장</k>을 골라 바로 쓴다', 'Choose <k>1</k> of 4 charts and use it now'] },
  { id: 'p_myth', kind: 'pack', cost: 6, hue: 340, of: 'myth', show: 3, name: ['이야기 보따리', 'Bundle of Tales'], desc: ['신화 3개 중 <k>1개</k>를 고른다', 'Choose <k>1</k> of 3 myths'] },
];
export const PACK = Object.fromEntries(PACKS.map(p => [p.id, p]));
export const TOOLS = [
  { id: 'spoolL', hue: 340, name: ['긴 실패', 'Long Spool'], desc: ['실 길이 <k>+300</k>', '<k>+300 thread</k>'], pass: { thread: 300 }, art: '30,10 70,10 70,20 30,20 p|30,80 70,80 70,90 30,90 p|36,20 64,20 64,80 36,80 p|36,32 64,38|36,46 64,52|36,60 64,66' },
  { id: 'lens', hue: 200, name: ['넓은 렌즈', 'Wide Lens'], desc: ['하늘에 별 <k>+2</k>', '<k>+2 stars</k> in the sky'], pass: { sky: 2 }, art: 'o 44,42,30|66,64 90,90|30,34 42,26' },
  { id: 'crank', hue: 40, name: ['하늘 손잡이', 'Sky Crank'], desc: ['하늘 돌리기 <k>+1</k>', '<k>+1 Turn</k> every night'], pass: { drifts: 1 }, art: 'o 46,54,28|46,54 80,20|80,20 92,26|o 46,54,6' },
  { id: 'glassH', hue: 30, name: ['모래시계', 'Hourglass'], desc: ['그리기 <k>+1</k>', '<k>+1 Cast</k> every night'], pass: { casts: 1 }, art: '24,10 76,10 54,50 76,90 24,90 46,50 p' },
  { id: 'shelf', hue: 20, name: ['넓은 좌판', 'Wider Stall'], desc: ['장터 물건 <k>+1</k>', '<k>+1</k> ware in every market'], pass: { wares: 1 }, art: '12,30 88,30 80,50 20,50 p|20,50 20,92|80,50 80,92|20,70 80,70|o 36,62,5|o 60,62,5' },
  { id: 'scales', hue: 50, name: ['흥정꾼의 저울', "Haggler's Scales"], desc: ['장터 물건값 <d>25% 할인</d>', 'Market prices <d>25% off</d>'], pass: { off: 0.25 }, art: '50,10 50,86|30,90 70,90|16,26 84,26|16,26 6,54 28,54 p|84,26 72,54 94,54 p' },
  { id: 'altar', hue: 310, name: ['이야기 제단', 'Altar of Tales'], desc: ['신화 칸 <k>+1</k>', '<k>+1 myth slot</k>'], pass: { myths: 1 }, art: '14,92 86,92 78,70 22,70 p|30,70 30,40 70,40 70,70 p|50,38 42,24 50,8 58,24 z' },
  { id: 'satchel', hue: 25, name: ['여행 가방', 'Satchel'], desc: ['소지품 칸 <k>+1</k>', '<k>+1 pocket</k>'], pass: { items: 1 }, art: '14,40 86,40 80,88 20,88 p|30,40 34,16 66,16 70,40|44,54 56,54 56,64 44,64 p' },
  { id: 'jar', hue: 48, name: ['별가루 항아리', 'Stardust Jar'], desc: ['이자 한도가 <d>10</d>으로 늘어난다', 'Interest cap rises to <d>10</d>'], pass: { interest: 5 }, art: '34,10 66,10 66,24 82,44 78,86 22,86 18,44 34,24 p|o 40,66,4|o 56,58,4|o 60,74,4' },
  { id: 'loom', hue: 285, name: ['베틀', 'The Loom'], desc: ['엮기 하나마다 <r>공명 +2</r> 더', 'Each weave gives <r>+2</r> more Resonance'], pass: { weave: 2 }, art: '16,10 16,90|84,10 84,90|16,18 84,18|16,82 84,82|30,18 30,82|44,18 44,82|58,18 58,82|72,18 72,82|16,50 84,44' },
  { id: 'catalog', hue: 220, name: ['별 목록', 'Star Catalogue'], desc: ['장터에서 <k>특별한 별</k>도 판다', 'Markets also sell <k>special stars</k>'], pass: { stars: 1 }, art: '18,12 82,12 82,90 18,90 p|30,28 50,28|30,44 70,44|30,60 62,60|o 68,28,5' },
  { id: 'bell', hue: 60, name: ['단골 방울', "Regular's Bell"], desc: ['장터마다 첫 새로고침이 <d>공짜</d>', 'First reroll in each market is <d>free</d>'], pass: { reroll: 1 }, art: '50,10 70,26 76,66 88,76 12,76 24,66 30,26 z|o 50,86,7' },
];
export const TOOL = Object.fromEntries(TOOLS.map(t => [t.id, t]));
