// Text is [ko, en]. Inline tags: <l> light, <r> resonance, <x> multiplier, <d> dust, <k> keyword, <c0..4> colours.
export const FIELD = { x0: 350, y0: 165, x1: 1570, y1: 790 };
export const COLORS = [
  { id: 'azure', name: ['청색', 'Azure'], hex: '#6fb6ff', rgb: [0.36, 0.66, 1.0] },
  { id: 'pearl', name: ['백색', 'Pearl'], hex: '#eef0ff', rgb: [0.88, 0.9, 1.0] },
  { id: 'gold', name: ['금색', 'Gold'], hex: '#ffc95c', rgb: [1.0, 0.72, 0.24] },
  { id: 'crimson', name: ['홍색', 'Crimson'], hex: '#ff6b6b', rgb: [1.0, 0.3, 0.28] },
  { id: 'violet', name: ['자색', 'Violet'], hex: '#c68bff', rgb: [0.68, 0.38, 1.0] },
];
// l/r: base light & resonance at level 1. gl/gr: growth per level. per: resonance per star beyond min.
export const PATTERNS = [
  { id: 'spark', name: ['불티', 'Spark'], l: 10, r: 1, gl: 15, gr: 1, per: 0, desc: ['별 1~3개를 잇는 짧은 선', 'An open line of 1–3 stars'] },
  { id: 'river', name: ['강줄기', 'River'], l: 25, r: 2, gl: 20, gr: 1, per: 1, min: 5, desc: ['별 4개 이상을 잇는 열린 선. 6번째 별부터 하나마다 공명 +1', 'An open line of 4+ stars. +1 Resonance per star past the 5th'] },
  { id: 'triangle', name: ['삼각', 'Triangle'], l: 25, r: 3, gl: 20, gr: 2, per: 0, desc: ['별 3개를 잇고 처음 별로 돌아와 닫기', 'A closed loop of 3 stars'] },
  { id: 'kite', name: ['방패연', 'Kite'], l: 40, r: 3, gl: 25, gr: 2, per: 0, desc: ['교차 없이 별 4개로 닫은 고리', 'A closed loop of 4 stars, no crossings'] },
  { id: 'crown', name: ['왕관', 'Crown'], l: 55, r: 4, gl: 30, gr: 2, per: 0, desc: ['교차 없이 별 5개로 닫은 고리', 'A closed loop of 5 stars, no crossings'] },
  { id: 'wheel', name: ['수레바퀴', 'Wheel'], l: 75, r: 5, gl: 35, gr: 3, per: 1, min: 6, desc: ['교차 없이 별 6개 이상으로 닫은 고리. 7번째 별부터 하나마다 공명 +1', 'A closed loop of 6+ stars, no crossings. +1 Resonance per star past the 6th'] },
  { id: 'knot', name: ['매듭', 'Knot'], l: 40, r: 4, gl: 25, gr: 2, per: 0, desc: ['스스로 교차하는 열린 선', 'An open line that crosses itself'] },
  { id: 'butterfly', name: ['나비', 'Butterfly'], l: 50, r: 5, gl: 30, gr: 2, per: 0, desc: ['스스로 1~2번 교차하는 닫힌 고리', 'A closed loop that crosses itself 1–2 times'] },
  { id: 'starburst', name: ['별꽃', 'Starburst'], l: 90, r: 8, gl: 45, gr: 4, per: 0, desc: ['스스로 3번 이상 교차하는 닫힌 고리. 오각별이 대표적이다', 'A closed loop that crosses itself 3+ times — like a pentagram'] },
];
export const PAT = Object.fromEntries(PATTERNS.map((p, i) => [p.id, i]));
export const HARMONIES = {
  mono: { name: ['단색 화음', 'Monochrome'], l: 20, r: 3, desc: ['실에 꿴 별 3개 이상이 모두 같은 색', 'All 3+ threaded stars share one colour'] },
  spectrum: { name: ['무지개 화음', 'Spectrum'], l: 30, r: 4, desc: ['다섯 색을 모두 꿰기', 'Thread all five colours'] },
  ascent: { name: ['상승 화음', 'Ascent'], l: 20, r: 3, desc: ['별 4개 이상을 밝기 순서대로 꿰기 (오름/내림)', 'Thread 4+ stars in strictly rising or falling brightness'] },
};
export const TYPES = {
  giant: { name: ['거성', 'Giant'], desc: ['<l>빛 +30</l>', '<l>+30 Light</l>'] },
  pulsar: { name: ['맥동성', 'Pulsar'], desc: ['<r>공명 +4</r>', '<r>+4 Resonance</r>'] },
  binary: { name: ['쌍성', 'Binary'], desc: ['<k>한 번 더</k> 발동한다', 'Triggers <k>one more time</k>'] },
  nova: { name: ['초신성', 'Nova'], desc: ['<x>공명 ×1.5</x>. 그린 뒤 4분의 1 확률로 <k>소멸</k>한다', '<x>×1.5 Resonance</x>. 1 in 4 chance to be <k>destroyed</k> after the cast'] },
  ghost: { name: ['유령성', 'Ghost'], desc: ['이 별로 가는 실은 길이를 쓰지 않는다. <l>빛 +10</l>', 'Thread drawn to this star costs no length. <l>+10 Light</l>'] },
  jewel: { name: ['보석성', 'Jewel'], desc: ['발동할 때 <d>별가루 +1</d>', '<d>+1 Stardust</d> when triggered'] },
  prism: { name: ['프리즘', 'Prism'], desc: ['<k>모든 색</k>으로 취급한다', 'Counts as <k>every colour</k>'] },
  dark: { name: ['암흑성', 'Dark star'], desc: ['고리 안에 <k>가두면</k> <x>공명 ×1.5</x>', '<x>×1.5 Resonance</x> when <k>enclosed</k> by a loop'] },
};
export const TYPE_IDS = Object.keys(TYPES);

export const ACTS = [
  { name: ['첫 물가', 'First Shore'], sub: ['불 꺼진 나루', 'The unlit landing'] },
  { name: ['갈대 늪', 'Reed Marsh'], sub: ['반딧불도 숨죽인 곳', 'Where even fireflies hush'] },
  { name: ['검은 솔숲', 'Black Pines'], sub: ['나무가 하늘을 기억한다', 'The trees remember the sky'] },
  { name: ['잠긴 도시', 'Drowned City'], sub: ['창문마다 물이 찼다', 'Water in every window'] },
  { name: ['소금 사막', 'Salt Desert'], sub: ['하늘과 땅의 이음매', 'The seam of sky and ground'] },
  { name: ['얼음 바다', 'Ice Sea'], sub: ['오로라의 마지막 숨', 'The last breath of aurora'] },
  { name: ['재의 산', 'Ash Mountain'], sub: ['별이 떨어진 자리', 'Where the stars fell'] },
  { name: ['세상의 끝', "World's Edge"], sub: ['밤을 삼킨 것이 기다린다', 'What ate the night is waiting'] },
];
export const NIGHTS = [['초저녁', 'Dusk'], ['한밤', 'Midnight'], ['식(蝕)', 'Eclipse']];

export const DECKS = [
  { id: 'lighthouse', name: ['등대', 'Lighthouse'], desc: ['매일 밤 하늘 돌리기 <k>+1</k>', '<k>+1 Turn</k> every night'], unlock: null },
  { id: 'mine', name: ['별가루 광산', 'Stardust Mine'], desc: ['<d>별가루 +12</d>로 시작한다', 'Start with <d>+12 Stardust</d>'], unlock: 'act3' },
  { id: 'spinner', name: ['물레방', "Spinner's Loft"], desc: ['엮기 하나마다 공명을 <r>+3</r> 더 준다. 하늘 돌리기 -1', 'Each weave gives <r>+3</r> more Resonance. −1 Turn'], unlock: 'weave5' },
  { id: 'abbey', name: ['붉은 수도원', 'Crimson Abbey'], desc: ['별이 <c3>홍색</c3>, <c2>금색</c2>, <c1>백색</c1>뿐이다', 'Only <c3>Crimson</c3>, <c2>Gold</c2> and <c1>Pearl</c1> stars'], unlock: 'mono5' },
  { id: 'glass', name: ['유리 온실', 'Glasshouse'], desc: ['특별한 별 <k>8개</k>로 시작한다. 이자가 없다', 'Start with <k>8 special stars</k>. No interest'], unlock: 'special10' },
  { id: 'iceDome', name: ['얼음 돔', 'Ice Dome'], desc: ['매일 밤 그리기 <k>+1</k>, 신화 칸 <k>-1</k>', '<k>+1 Cast</k> every night, <k>−1</k> myth slot'], unlock: 'win' },
  { id: 'broken', name: ['깨진 망원경', 'Broken Telescope'], desc: ['색과 밝기가 모두 <k>무작위</k>인 별. 혜성 2개로 시작한다', 'Stars with <k>random</k> colour and brightness. Start with 2 comets'], unlock: 'starburst10' },
  { id: 'hermit', name: ['은자의 오두막', "Hermit's Hut"], desc: ['별이 <k>25개</k>뿐이다. 실 길이 -150', 'Only <k>25 stars</k>. −150 thread'], unlock: 'depth3' },
];
export const DEPTHS = [
  ['본래의 밤', 'The night as it was'],
  ['초저녁에는 별가루 보상이 없다', 'Dusk nights pay no stardust reward'],
  ['목표 빛이 더 빠르게 늘어난다', 'Target light grows faster'],
  ['실 길이 -100', '−100 thread'],
  ['장터 물건값 +1', 'Market prices +1'],
  ['목표 빛이 한층 더 빠르게 늘어난다', 'Target light grows faster still'],
  ['하늘 돌리기 -1', '−1 Turn'],
  ['이자 한도 3', 'Interest is capped at 3'],
  ['식(蝕)이 두 가지 저주를 함께 내린다', 'Eclipses bring two curses at once'],
];
export const OMENS = [
  { id: 'dust', name: ['은빛 이슬', 'Silver Dew'], desc: ['<d>별가루 +10</d>', '<d>+10 Stardust</d>'] },
  { id: 'chart', name: ['낡은 지도', 'Old Map'], desc: ['무작위 문양의 단계 <k>+2</k>', '<k>+2 levels</k> to a random pattern'] },
  { id: 'star', name: ['길 잃은 별', 'Stray Star'], desc: ['무작위 <k>특별한 별</k> 2개를 얻는다', 'Gain 2 random <k>special stars</k>'] },
  { id: 'comet', name: ['꼬리별 둘', 'Twin Tails'], desc: ['무작위 <k>혜성</k> 2개를 얻는다 (빈 칸이 필요)', 'Gain 2 random <k>comets</k> (needs room)'] },
  { id: 'spool', name: ['새 실타래', 'Fresh Spool'], desc: ['다음 밤 동안 실 길이 <k>+600</k>', '<k>+600 thread</k> for the next night'] },
  { id: 'free', name: ['단골 도장', 'Regular’s Stamp'], desc: ['다음 장터의 첫 신화와 혜성이 <d>공짜</d>', 'First wares in the next market are <d>free</d>'] },
];
