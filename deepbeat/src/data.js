// Balance tables and text. Text pairs are [Korean, English].
export const lang = { cur: 'ko' };
export const t = (ko, en) => lang.cur === 'ko' ? ko : en;
export const tp = (a) => Array.isArray(a) ? a[lang.cur === 'ko' ? 0 : 1] : a;

export const LAYER_NAMES = [['포슬 흙층', 'Crumble Soil'], ['호박 사암층', 'Amber Sandstone'], ['버섯 빛동굴', 'Glowcap Caverns'], ['수정 성단', 'Crystal Cluster'], ['불씨 암반', 'Ember Bedrock'], ['심장 껍질', 'Heart Shell'], ['별의 심장', 'The Heart']];
export const ORE_NAMES = { copper: ['구리', 'Copper'], quartz: ['석영', 'Quartz'], iron: ['철', 'Iron'], amber: ['호박', 'Amber'], silver: ['은', 'Silver'], lumite: ['빛버섯석', 'Lumite'], gold: ['금', 'Gold'], amethyst: ['자수정', 'Amethyst'], ruby: ['루비', 'Ruby'], sunstone: ['태양석', 'Sunstone'], starmetal: ['별쇠', 'Starmetal'], heartgem: ['두근석', 'Heartgem'] };
export const PRISM_NAME = ['무지개 원석', 'Prism'];
export const HARD = [1, 2.2, 4.6, 9, 17, 30];

export const UPS = [
  { id: 'drill', max: 11, base: 45, g: 2.35, icon: 'drill', name: ['드릴', 'Drill'], desc: ['더 단단한 땅을 더 빨리 판다', 'Cuts harder rock, faster'] },
  { id: 'blast', max: 8, base: 70, g: 2.9, icon: 'heart', name: ['두근 발파', 'Beat Blast'], desc: ['발파 범위와 위력이 커진다', 'Bigger, stronger blasts'] },
  { id: 'batt', max: 10, base: 35, g: 2.35, icon: 'bolt', name: ['배터리', 'Battery'], desc: ['한 번에 더 오래 판다', 'Dig longer per trip'] },
  { id: 'bag', max: 10, base: 40, g: 2.35, icon: 'bag', name: ['배낭', 'Backpack'], desc: ['광석을 더 많이 담는다', 'Carry more ore'] },
  { id: 'jet', max: 6, base: 80, g: 3.5, icon: 'jet', name: ['제트팩', 'Jetpack'], desc: ['더 빠르고 배터리를 덜 쓴다', 'Faster climb, less energy'] },
  { id: 'suit', max: 7, base: 75, g: 3.2, icon: 'suit', name: ['탐사복', 'Suit'], desc: ['체력이 늘고 열기를 막는다', 'More health, resists heat'] },
  { id: 'bomb', max: 6, base: 120, g: 3.1, icon: 'bomb', name: ['콩알 폭탄', 'Bean Bombs'], desc: ['들고 가는 폭탄이 늘고 커진다', 'More and bigger bombs'] },
  { id: 'scan', max: 5, base: 60, g: 3.9, icon: 'wave', name: ['파동 청진기', 'Pulse Scope'], desc: ['두근 파동이 비추는 거리가 늘어난다', 'The pulse reveals ore further away'] },
  { id: 'mag', max: 5, base: 55, g: 3.9, icon: 'magnet', name: ['자석', 'Magnet'], desc: ['더 먼 광석을 끌어당긴다', 'Pulls ore from further away'] },
];
export const upCost = (u, l) => { const c = u.base * Math.pow(u.g, l); const m = Math.pow(10, Math.max(0, Math.floor(Math.log10(c)) - 1)); return Math.round(c / m / 5 * 10) * 5 / 10 * m | 0; };

export const RELICS = [
  { id: 'twin', icon: 'heart', c: '#ff7a9c', name: ['쌍둥이 박동', 'Twin Beat'], desc: ['두근 발파가 한 번 더 터진다', 'Every beat blast goes off twice'] },
  { id: 'magnet', icon: 'magnet', c: '#6fd0ff', name: ['끌림 심장', 'Lodestone Heart'], desc: ['자석 범위 +80%', 'Magnet range +80%'] },
  { id: 'meteor', icon: 'star', c: '#ffb04a', name: ['유성 착지', 'Meteor Landing'], desc: ['높은 곳에서 떨어지면 구덩이가 파인다. 낙하 피해 없음', 'Hard landings punch craters. No fall damage'] },
  { id: 'greedy', icon: 'bag', c: '#ffd75a', name: ['욕심쟁이 주머니', 'Greedy Pouch'], desc: ['광석이 25% 확률로 두 배', '25% chance of double ore'] },
  { id: 'bombeat', icon: 'bomb', c: '#ff6b5a', name: ['콩닥 폭탄', 'Popping Pulse'], desc: ['박자를 5번 이어 맞힐 때마다 폭탄 세 개', 'Three bombs on every 5th beat in a row'] },
  { id: 'solar', icon: 'bolt', c: '#a8ff7a', name: ['박동 발전기', 'Pulse Dynamo'], desc: ['박자를 맞히면 배터리 +6', 'On-beat blasts restore 6 energy'] },
  { id: 'echo', icon: 'wave', c: '#8fa8ff', name: ['긴 메아리', 'Long Echo'], desc: ['파동이 12m 더 멀리 비춘다', 'The pulse reveals 12 m further'] },
  { id: 'wide', icon: 'drill', c: '#ffe0a8', name: ['왕드릴 날', 'Jumbo Bit'], desc: ['드릴 굵기 +30%', 'Drill width +30%'] },
  { id: 'combo', icon: 'star', c: '#ffc145', name: ['콤보 황금', 'Combo Gold'], desc: ['콤보마다 광석 값 +5% (최대 +100%)', 'Ore is worth +5% per combo, up to +100%'] },
  { id: 'feather', icon: 'jet', c: '#d6f6ff', name: ['깃털 장화', 'Feather Boots'], desc: ['점프가 높아지고 제트팩이 배터리를 절반만 쓴다', 'Jump higher, jetpack uses half the energy'] },
  { id: 'armor', icon: 'suit', c: '#c7a0ff', name: ['수정 갑옷', 'Crystal Armor'], desc: ['체력 +60, 땅속에서도 회복', '+60 health, recover underground'] },
  { id: 'drone', icon: 'drone', c: '#7affd8', name: ['굴착 꼬마 드론', 'Digger Drone'], desc: ['드론이 따라다니며 근처 광석을 캔다', 'A drone mines nearby ore for you'] },
  { id: 'chain', icon: 'bolt', c: '#7ad7ff', name: ['연쇄 번개', 'Chain Lightning'], desc: ['광석을 캐면 옆의 광석 둘에 번개가 튄다', 'Breaking ore zaps two more nearby'] },
  { id: 'ice', icon: 'ice', c: '#b8f0ff', name: ['얼음 주머니', 'Ice Pack'], desc: ['열기를 완전히 막고 벌레가 느려진다', 'Immune to heat, slower critters'] },
  { id: 'craft', icon: 'bag', c: '#ffb98a', name: ['장인의 손', "Artisan's Hand"], desc: ['강화 값 15% 할인', 'Upgrades cost 15% less'] },
  { id: 'clover', icon: 'star', c: '#8dff8a', name: ['행운의 클로버', 'Lucky Clover'], desc: ['무지개 원석이 4배 자주 나온다', 'Prisms are 4x as common'] },
  { id: 'fuse', icon: 'bomb', c: '#ff9a5a', name: ['굵은 심지', 'Fat Fuse'], desc: ['모든 폭발이 40% 커진다', 'All explosions 40% larger'] },
  { id: 'fever', icon: 'heart', c: '#ff5ac0', name: ['식지 않는 열기', 'Lingering Fever'], desc: ['두근두근 타임이 6초 길어진다', 'Fever lasts 6 s longer'] },
];

export const MEMORIES = [
  ['…누구야? 간지러워. 네 발소리, 내 박자랑 똑같다.', '...Who is it? That tickles. Your footsteps keep the same beat as me.'],
  ['나는 아주 오래 웅크리고 있었어. 바깥엔 아직 꽃이 피니?', 'I have been curled up for so long. Do flowers still bloom outside?'],
  ['버섯들은 내 꿈이야. 좋은 꿈을 꾸면 더 밝아져.', 'The mushrooms are my dreams. They glow brighter when I dream well.'],
  ['네가 팔 때마다 조금씩 가벼워져. 나, 움직일 수 있을 것 같아.', 'Every time you dig I feel lighter. I think I could almost move.'],
  ['조심해. 뜨거운 데부터는 가시가 나를 꽉 쥐고 있어.', 'Careful. Below the heat, something with thorns is holding me tight.'],
  ['이제 들려? 나는 별이 아니야. 나는 아직 태어나지 않았어.', 'Can you hear it now? I am not a star. I have not been born yet.'],
];

export const ACH = [
  ['first', ['첫 삽', 'First Scoop'], ['광석을 처음 캤다', 'Mine your first ore']], ['beat10', ['박자 천재', 'On the Beat'], ['10콤보 달성', 'Reach a 10 combo']], ['beat30', ['심장과 하나', 'One Heart'], ['30콤보 달성', 'Reach a 30 combo']],
  ['fever', ['두근두근 타임', 'Fever Time'], ['두근두근 타임을 처음 켰다', 'Trigger Fever for the first time']], ['rich', ['부자 두더지', 'Rich Mole'], ['누적 10만 원을 벌었다', 'Earn 100,000 in total']], ['mill', ['별 부자', 'Star Tycoon'], ['누적 100만 원을 벌었다', 'Earn 1,000,000 in total']],
  ['prism', ['무지개 사냥꾼', 'Rainbow Hunter'], ['무지개 원석을 캤다', 'Mine a prism']], ['thief', ['잡았다 요놈', 'Gotcha'], ['슬쩍이를 잡았다', 'Catch a Snatcher']], ['boom5', ['폭죽 대잔치', 'Fireworks'], ['폭발 한 번에 광석 8개', 'Break 8 ores with one explosion']],
  ['sh1', ['첫 대답', 'First Answer'], ['첫 맥박석을 깨웠다', 'Wake the first pulse stone']], ['sh3', ['꿈의 한가운데', 'Mid-dream'], ['맥박석 3개를 깨웠다', 'Wake 3 pulse stones']], ['sh6', ['모두 깨어나', 'Wide Awake'], ['맥박석 6개를 깨웠다', 'Wake all 6 pulse stones']],
  ['heart', ['별의 심장', 'The Heart'], ['심장의 방에 들어섰다', 'Enter the heart chamber']], ['born', ['생일 축하해', 'Happy Birthday'], ['별을 깨어나게 했다', 'Let the star be born']], ['extract', ['계약 이행', 'Contract Fulfilled'], ['심장을 꺼냈다', 'Extract the heart']],
  ['space', ['나는 법', 'How to Fly'], ['지상 60m 위까지 날아올랐다', 'Fly 60 m above the ground']], ['relic8', ['보물 상자', 'Treasure Trove'], ['유물 8개를 모았다', 'Collect 8 relics']], ['maxdrill', ['별을 뚫는 드릴', 'Star Piercer'], ['드릴을 최대로 강화했다', 'Max out the drill']],
  ['speed', ['급한 산파', 'Speedy Midwife'], ['60분 안에 별을 깨웠다', 'Free the star within 60 minutes']], ['strange', ['낯선 별의 손님', 'Strange Visitor'], ['낯선 별을 깨웠다', 'Free a strange star']],
];

export const MUTATORS = [
  { id: 'float', name: ['깃털별', 'Feather Star'], desc: ['중력이 절반이다', 'Half gravity'] },
  { id: 'boom', name: ['폭죽별', 'Firecracker Star'], desc: ['폭탄 열매가 다섯 배', 'Five times the boomberries'] },
  { id: 'rich', name: ['황금별', 'Golden Star'], desc: ['광석 값 두 배, 땅도 더 단단하다', 'Double ore value, harder rock'] },
  { id: 'rush', name: ['달음박질별', 'Racing Star'], desc: ['박동이 빠르고 콤보 효과가 두 배', 'Fast heartbeat, double combo power'] },
  { id: 'prism', name: ['무지개별', 'Rainbow Star'], desc: ['무지개 원석이 여섯 배', 'Six times the prisms'] },
  { id: 'hive', name: ['벌레별', 'Hive Star'], desc: ['벌레가 두 배, 잡으면 돈을 떨군다', 'Twice the critters, and they drop cash'] },
];

const I = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
export const ICON = {
  drill: I('<path d="M3 9l8-4v14l-8-4z"/><path d="M12.5 6l3 1.2v9.6l-3 1.2zM17 8l2 1v6l-2 1zM20.3 10l2.2 2-2.2 2z"/>'), heart: I('<path d="M12 21C5 15.5 2 12 2 8a5 5 0 0 1 10-1.5A5 5 0 0 1 22 8c0 4-3 7.500-10 13z"/>'), bolt: I('<path d="M13.500 1.500L4 14h6.500L9 22.500 20 9.500h-7z"/>'),
  bag: I('<path d="M8 7V5a4 4 0 0 1 8 0v2h1a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3zm2 0h4V5a2 2 0 0 0-4 0zM8 13v4h8v-4z" fill-rule="evenodd"/>'), jet: I('<path d="M7 2a3 3 0 0 0-3 3v10h6V5a3 3 0 0 0-3-3zm10 0a3 3 0 0 0-3 3v10h6V5a3 3 0 0 0-3-3zM10.500 6h3v4h-3zM5 16.500h4L7 23zM15 16.500h4L17 23z"/>'),
  suit: I('<path d="M12 1.500l9 3.500v6c0 5.500-3.800 9.800-9 11.500C6.800 20.800 3 16.500 3 11V5z"/>'), bomb: I('<path d="M10 8a7.500 7.500 0 1 0 0 15 7.500 7.500 0 0 0 0-15zm4.500-1L17 9.500l1.500-1.500L16 5.500zM18 5l3-3 1 1-3 3z"/>'), wave: I('<circle cx="12" cy="12" r="3"/><path d="M6.300 6.300l1.500 1.500a6 6 0 0 0 0 8.400l-1.500 1.500a8 8 0 0 1 0-11.400zm11.400 0a8 8 0 0 1 0 11.400l-1.500-1.500a6 6 0 0 0 0-8.400zM3 3l1.500 1.500a10.600 10.600 0 0 0 0 15L3 21A12.700 12.700 0 0 1 3 3zm18 0a12.700 12.700 0 0 1 0 18l-1.500-1.500a10.600 10.600 0 0 0 0-15z"/>'),
  magnet: I('<path d="M3 3h6v8a3 3 0 0 0 6 0V3h6v8a9 9 0 0 1-18 0zm2 2v2h2V5zm12 0v2h2V5z" fill-rule="evenodd"/>'), star: I('<path d="M12 1.500l3.200 6.700 7.300 1-5.300 5.100 1.300 7.300L12 18l-6.500 3.600 1.300-7.300L1.500 9.200l7.300-1z"/>'), ice: I('<path d="M11 1h2v4.500l3-2 1 1.700-4 2.600v2.500l2.200-1.300.3-4.700 2 .1-.2 3.500 3.900-2.200 1 1.700-3.900 2.300 3.200 1.600-1 1.800-4.200-2.200L14 12l2.300 1.400 4.200-2.200 1 1.800-3.200 1.600 3.900 2.300-1 1.700-3.900-2.200.2 3.500-2 .1-.3-4.700L13 14v2.500l4 2.600-1 1.700-3-2V23h-2v-4.200l-3 2-1-1.700 4-2.600V14l-2.200 1.300-.3 4.700-2-.1.2-3.500-3.900 2.200-1-1.700L5.700 14.600 2.500 13l1-1.800 4.200 2.200L10 12l-2.300-1.400-4.200 2.200-1-1.800 3.200-1.600L1.800 7.100l1-1.700 3.900 2.200-.2-3.500 2-.1.3 4.700L11 10V7.800L7 5.200l1-1.700 3 2z"/>'), drone: I('<path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM1 5h7v2H1zm15 0h7v2h-7zM3.500 7h2v4H7v2H3.500zm15 0h2v6H17v-2h1.500zM9 18h6l-1 4h-4z" fill-rule="evenodd"/>'),
  coin: I('<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 4l4.500 6-4.500 6-4.500-6z" fill-rule="evenodd"/>'), chest: I('<path d="M3 10a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v1h-7v-1h-4v1H3zm0 3h7v2h4v-2h7v7H3z"/>'), home: I('<path d="M12 2l10 9h-3v10h-5v-6h-4v6H5V11H2z"/>'),
};
export const gemIcon = (c) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12l5 7-11 12L1 10z" fill="${c}"/><path d="M6 3l2.500 7H1zM18 3l-2.500 7H23z" fill="#fff" opacity=".35"/><path d="M8.500 10h7L12 22z" fill="#000" opacity=".14"/><path d="M6 3h12l-2.500 7h-7z" fill="#fff" opacity=".18"/></svg>`;
