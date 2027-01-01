// All tunable content: cards, storms, permanent upgrades, enemies.
const C = (id, kind, ko, en, dko, den, o = {}) => ({ id, kind, name: { ko, en }, desc: { ko: dko, en: den }, max: 5, ...o });
export const CARDS = [
  C('hunger', 'p', '폭풍 식욕', 'Big Appetite', '빨아들이는 범위 +14%', 'Suction range +14%'),
  C('swift', 'p', '순풍', 'Tailwind', '이동 속도 +9%', 'Move speed +9%'),
  C('heart', 'p', '폭풍의 심장', 'Storm Heart', '최대 체력 +25, 초당 회복 +0.5', 'Max HP +25, regen +0.5/s'),
  C('heavy', 'p', '묵직한 잔해', 'Heavy Debris', '던지기 피해 +24%', 'Throw damage +24%'),
  C('hoard', 'p', '잔해 수집가', 'Hoarder', '잔해 보유량 +12, 도는 잔해가 적을 때림', 'Carry +12 debris; orbiting debris hurts foes'),
  C('rapid', 'p', '속사', 'Rapid Hurl', '던지는 속도 +18%', 'Throw speed +18%'),
  C('multi', 'p', '산탄 던지기', 'Scatter Shot', '한 번에 던지는 개수 +1', 'Throw +1 piece at once', { max: 3, rare: 1 }),
  C('gust', 'p', '돌풍 질주', 'Gust Dash', '질주 쿨타임 -15%, 질주 충격 +40%', 'Dash cooldown -15%, dash impact +40%'),
  C('greed', 'p', '끝없는 성장', 'Endless Growth', '성장 경험치 +13%', 'Growth +13%'),
  C('crit', 'p', '행운의 바람', 'Lucky Wind', '치명타 확률 +9% (피해 2.2배)', 'Crit chance +9% (x2.2 damage)'),
  C('boom', 'p', '폭발 잔해', 'Blast Debris', '던진 잔해가 폭발 (범위 +, 피해 +)', 'Thrown debris explodes (bigger each level)'),
  C('digest', 'p', '빠른 소화', 'Fast Digestion', '먹을 때마다 체력을 회복', 'Heal a little from everything you eat'),
  C('bolt', 'a', '벼락', 'Thunderbolt', '가까운 적에게 벼락을 내리꽂음', 'Strikes nearby foes with lightning', { col: 0xffe14d, evo: 'crit' }),
  C('fire', 'a', '불길', 'Wildfire', '지나간 자리에 불길을 남김', 'Leaves burning ground behind you', { col: 0xff7a2e, evo: 'heavy' }),
  C('frost', 'a', '서리 파동', 'Frost Nova', '주기적으로 주변을 얼림', 'Periodically freezes everything around', { col: 0x7fe0ff, evo: 'heart' }),
  C('twins', 'a', '꼬마 회오리', 'Little Twisters', '알아서 먹어치우는 동생 회오리를 소환', 'Summons little twisters that eat on their own', { col: 0xbff5e0, evo: 'hunger' }),
  C('hail', 'a', '우박', 'Hailstorm', '적 머리 위로 우박을 쏟아부음', 'Drops heavy hail on foes', { col: 0xb9d8ff, evo: 'boom' }),
  C('bees', 'a', '성난 벌떼', 'Angry Bees', '적을 쫓아가는 벌떼를 품음', 'Carries bees that chase foes', { col: 0xffc72e, evo: 'rapid' }),
  C('wave', 'a', '충격 파도', 'Shock Tide', '파도를 퍼뜨려 탄환을 지우고 밀쳐냄', 'Tidal ring that wipes bullets and knocks back', { col: 0x4da8ff, evo: 'gust' }),
  C('blade', 'a', '바람 칼날', 'Wind Blades', '몸 주위를 도는 날카로운 칼날', 'Razor wind circles around you', { col: 0x9dffd8, evo: 'hoard' }),
];
export const EVOS = {
  bolt: { ko: '천둥의 신', en: 'God of Thunder', dko: '벼락이 적 사이를 튕기며 연쇄 폭발', den: 'Lightning chains between foes' },
  fire: { ko: '불의 재앙', en: 'Firestorm', dko: '하늘에서 운석까지 떨어짐', den: 'Meteors rain from the sky' },
  frost: { ko: '절대영도', en: 'Absolute Zero', dko: '파동이 탄환까지 얼려 부숨, 범위 2배', den: 'Nova shatters bullets, double size' },
  twins: { ko: '회오리 대가족', en: 'Twister Family', dko: '더 크고 더 많은 동생들', den: 'Bigger and more siblings' },
  hail: { ko: '얼음 운석우', en: 'Glacier Fall', dko: '집채만 한 얼음덩이가 쏟아짐', den: 'House-sized ice comes down' },
  bees: { ko: '여왕벌의 군단', en: "Queen's Legion", dko: '벌 2배, 쏘인 적이 폭발', den: 'Twice the bees, stings explode' },
  wave: { ko: '대해일', en: 'Tsunami', dko: '이중 파도가 모든 것을 쓸어버림', den: 'Double tide sweeps everything' },
  blade: { ko: '칼날 폭풍', en: 'Bladestorm', dko: '칼날 2배, 범위 대폭 증가', den: 'Twice the blades, far wider' },
};
export const CARD = Object.fromEntries(CARDS.map((c) => [c.id, c]));
export const STORMS = [
  { id: 'gale', ko: '스톰링', en: 'Stormling', dko: '균형 잡힌 기본 폭풍. 뭐든 잘 먹어요.', den: 'A balanced little storm that eats anything.', a: 0xffffff, b: 0x8fb4e8, start: {}, unlock: null },
  { id: 'ember', ko: '불씨', en: 'Ember', dko: '불길을 가지고 시작. 피해 +15%, 체력 -15', den: 'Starts with Wildfire. Damage +15%, HP -15', a: 0xffd9a0, b: 0xe8553d, el: [0.5, 0.12, 0], start: { fire: 1 }, mod: { dmg: 0.15, hp: -15 }, cost: 300 },
  { id: 'flurry', ko: '눈꽃', en: 'Flurry', dko: '서리 파동으로 시작. 체력 +30, 속도 -6%', den: 'Starts with Frost Nova. HP +30, speed -6%', a: 0xf2fdff, b: 0x5fb8e8, el: [0, 0.14, 0.3], start: { frost: 1 }, mod: { hp: 30, speed: -0.06 }, cost: 500 },
  { id: 'volt', ko: '찌릿', en: 'Volt', dko: '벼락으로 시작. 치명타 +10%', den: 'Starts with Thunderbolt. Crit +10%', a: 0xfff3a0, b: 0x7a5fd8, el: [0.28, 0.2, 0.02], start: { bolt: 1 }, mod: { crit: 0.1 }, cost: 800 },
  { id: 'petal', ko: '꽃바람', en: 'Petal', dko: '꼬마 회오리와 함께 시작. 성장 +10%', den: 'Starts with a Little Twister. Growth +10%', a: 0xffe6f2, b: 0xe878b0, el: [0.22, 0.03, 0.14], start: { twins: 1 }, mod: { xp: 0.1 }, cost: 1200 },
  { id: 'void', ko: '꼬마 블랙홀', en: 'Little Void', dko: '흡입 범위 +35%, 던지기 +20%, 체력 -35', den: 'Suction +35%, damage +20%, HP -35', a: 0x8a6ae8, b: 0x1e1440, el: [0.25, 0.02, 0.5], start: { hunger: 1 }, mod: { suck: 0.35, dmg: 0.2, hp: -35 }, cost: 2500 },
];
export const META = [
  { id: 'hp', ko: '튼튼한 구름', en: 'Sturdy Cloud', dko: '최대 체력 +12', den: 'Max HP +12', max: 8, cost: 40 },
  { id: 'dmg', ko: '억센 팔', en: 'Strong Arm', dko: '던지기 피해 +7%', den: 'Throw damage +7%', max: 8, cost: 50 },
  { id: 'suck', ko: '큰 입', en: 'Big Mouth', dko: '흡입 범위 +4%', den: 'Suction range +4%', max: 6, cost: 60 },
  { id: 'speed', ko: '가벼운 몸', en: 'Light Body', dko: '이동 속도 +3%', den: 'Move speed +3%', max: 5, cost: 60 },
  { id: 'xp', ko: '성장기', en: 'Growth Spurt', dko: '성장 +5%', den: 'Growth +5%', max: 6, cost: 80 },
  { id: 'dash', ko: '재빠른 돌풍', en: 'Quick Gust', dko: '질주 쿨타임 -6%', den: 'Dash cooldown -6%', max: 5, cost: 60 },
  { id: 'ult', ko: '분노 게이지', en: 'Temper', dko: '대격변 충전 +10%', den: 'Cataclysm charge +10%', max: 5, cost: 70 },
  { id: 'luck', ko: '행운', en: 'Luck', dko: '희귀 카드 확률 상승', den: 'Better card rarity', max: 5, cost: 90 },
  { id: 'reroll', ko: '다시 뽑기', en: 'Reroll', dko: '카드 다시 뽑기 +1회', den: '+1 card reroll per run', max: 4, cost: 120 },
  { id: 'gold', ko: '빗방울 수집', en: 'Rain Catcher', dko: '빗방울 획득 +10%', den: 'Raindrops +10%', max: 5, cost: 80 },
  { id: 'head', ko: '빠른 출발', en: 'Head Start', dko: '시작할 때 카드 1장 선택', den: 'Pick a card at the start', max: 2, cost: 400 },
  { id: 'revive', ko: '두 번째 바람', en: 'Second Wind', dko: '한 번 부활 (체력 50%)', den: 'Revive once at 50% HP', max: 1, cost: 900 },
];
// hp is relative to a debris hit at the same tier
export const FOES = {
  spear: { piece: 'c_spear', tier: 1, hp: 1, speed: 5.5, range: 13, cd: 2.6, atk: 'lob', proj: 'p_arrow', dmg: 6, xp: 3, r: 0.5 },
  archer: { piece: 'c_archer', tier: 1, hp: 0.9, speed: 5, range: 22, cd: 2.4, atk: 'shot', proj: 'p_arrow', dmg: 7, xp: 4, r: 0.5 },
  bomber: { piece: 'c_bomber', tier: 2, hp: 1.3, speed: 5, range: 20, cd: 3.4, atk: 'bomb', proj: 'p_bomb', dmg: 11, xp: 12, r: 0.6 },
  knight: { piece: 'c_knight', tier: 2, hp: 3.5, speed: 7, range: 14, cd: 3.6, atk: 'charge', dmg: 11, xp: 16, r: 0.9, resist: 1 },
  mage: { piece: 'c_mage', tier: 3, hp: 2, speed: 5, range: 26, cd: 3, atk: 'orbs', proj: 'p_orb', dmg: 9, xp: 34, r: 0.7 },
  balloon: { piece: 'c_balloon', tier: 3, hp: 3.5, speed: 8, range: 4, cd: 1.5, atk: 'drop', proj: 'p_bomb', dmg: 11, xp: 45, r: 2, fly: 9 },
  golem: { piece: 'c_golem', tier: 4, hp: 8, speed: 5, range: 30, cd: 4, atk: 'rock', proj: 'p_rock', dmg: 15, xp: 130, r: 2, resist: 1 },
  airship: { piece: 'c_airship', tier: 4, hp: 7, speed: 9, range: 34, cd: 3.6, atk: 'volley', proj: 'p_orb', dmg: 10, xp: 140, r: 3, fly: 15 },
};
// per storm tier: [type, weight, scale]
export const WAVES = [
  [['spear', 3, 1], ['archer', 1, 1]], [['spear', 3, 1.1], ['archer', 3, 1.1], ['bomber', 1, 1.1]], [['archer', 3, 1.3], ['bomber', 2, 1.3], ['knight', 2, 1.3]],
  [['knight', 2, 1.9], ['mage', 2, 1.8], ['balloon', 2, 1.1], ['bomber', 2, 1.9]], [['mage', 2, 2.8], ['golem', 2, 1.5], ['airship', 2, 1.1], ['knight', 2, 3]], [['golem', 2, 2.4], ['airship', 2, 1.8], ['knight', 2, 5], ['mage', 2, 4.4]],
];
export const DIFFS = [{ ko: '산들바람', en: 'Breeze', hp: 0.7, dmg: 0.55, n: 0.75, drop: 0.8 }, { ko: '폭풍', en: 'Storm', hp: 1, dmg: 1, n: 1, drop: 1 }, { ko: '대재앙', en: 'Cataclysm', hp: 1.6, dmg: 1.5, n: 1.4, drop: 1.7 }];
export const ACHS = [
  ['first', '첫 한 입', 'First Bite', '무언가를 먹기', 'Eat something'], ['house', '집들이', 'Housewarming', '집을 통째로 삼키기', 'Swallow a whole house'], ['f3', '무럭무럭', 'Growing Up', 'F3 폭풍 되기', 'Reach F3'], ['f5', '폭풍의 왕', 'Storm King', 'F5 폭풍 되기', 'Reach F5'],
  ['combo100', '끝없는 식욕', 'Bottomless', '300 연속 먹기', '300 chain'], ['combo300', '회오리 뷔페', 'Whirlwind Buffet', '1,000 연속 먹기', '1,000 chain'], ['castle', '성 한 그릇', 'Castle for One', '섬의 명소 삼키기', "Swallow an island's landmark"], ['evo', '진화', 'Evolution', '능력 진화시키기', 'Evolve an ability'], ['pig', '황금 돼지꿈', 'Golden Dream', '황금 돼지 먹기', 'Eat a golden pig'],
  ['b_mill', '풍차보다 센 바람', 'Out-winded', '풍차 거인 격파', 'Defeat the Windmill Titan'], ['b_worm', '모래 낚시', 'Sand Fishing', '모래벌레 여왕 격파', 'Defeat the Sand Empress'], ['b_yeti', '예티도 날아', 'Yeti Airlines', '서리 예티왕 격파', 'Defeat the Frost Yeti King'], ['b_dragon', '용오름', 'Dragon Spout', '비취룡 격파', 'Defeat the Jade Dragon'], ['b_king', '왕좌의 게걸', 'Regime Change', '강철왕 격파', 'Defeat the Iron King'],
  ['nohit', '태풍의 눈', 'Eye of the Storm', '맞지 않고 보스 격파', 'Beat a boss without being hit'], ['stars', '별 헤는 폭풍', 'Star Collector', '별 15개 모으기', 'Collect 15 stars'], ['eat5k', '대식가', 'Big Eater', '누적 5,000개 먹기', 'Eat 5,000 things in total'], ['endless3', '끝없는 여행', 'Endless Traveller', '무한 모드 3번째 섬 도달', 'Reach island 3 in Endless'],
].map(([id, ko, en, dko, den]) => ({ id, ko, en, dko, den }));
export const pow = (tier) => 10 * Math.pow(1.75, tier);
export const TUNE = { a: 76, b: 1.3 };
export const need = (L) => TUNE.a * Math.pow(TUNE.b, L - 1);
export const radius = (L, tier) => 1.15 * Math.pow(1.05, L - 1) * Math.pow(1.3, tier);
export const TIER_LV = [1, 4, 8, 12, 16, 20];
