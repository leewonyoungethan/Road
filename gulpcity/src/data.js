// Balance tables and all player-facing text. Every string is [ko, en].
export let LANG = 0;
export const setLang = (l) => { LANG = l === 'en' ? 1 : 0; };
export const L = (a) => (Array.isArray(a) ? a[LANG] : a);

// Weapons: base dmg, n (count), cd (seconds), a (area in body-heights). lv[] = what each level adds.
export const WEAPONS = {
  claw: { icon: 'claw', c: '#ffcf5a', name: ['발톱 난무', 'Claw Frenzy'], desc: ['앞쪽을 크게 할퀸다', 'Rake everything in front of you'], evoName: ['공간참', 'Rift Claws'], evoDesc: ['할퀼 때마다 거대한 참격파가 날아간다', 'Every swipe launches giant crescents'], evo: 'rage', base: { dmg: 13, n: 1, cd: 0.52, a: 1.0 }, lv: [{ dmg: 5 }, { a: 0.18, dmg: 3 }, { cd: -0.1, dmg: 4 }, { dmg: 9, a: 0.15 }] },
  spikes: { icon: 'spikes', c: '#ff5f7d', name: ['등가시 일제사격', 'Spine Volley'], desc: ['적을 추적하는 가시를 쏜다', 'Fire homing spines from your back'], evoName: ['초신성 가시', 'Supernova Spines'], evoDesc: ['가시가 명중하면 폭발한다', 'Spines explode on impact'], evo: 'metab', base: { dmg: 12, n: 3, cd: 1.7, a: 1 }, lv: [{ n: 1, dmg: 3 }, { n: 1, cd: -0.2 }, { dmg: 8, n: 1 }, { n: 2, dmg: 5 }] },
  bolt: { icon: 'bolt', c: '#ffe14d', name: ['천둥뿔', 'Thunder Horns'], desc: ['적 사이를 튀는 번개를 내리친다', 'Chain lightning leaps between targets'], evoName: ['폭풍의 왕', 'Storm King'], evoDesc: ['하늘에서 벼락이 쉴 새 없이 쏟아진다', 'The sky itself never stops striking'], evo: 'furnace', base: { dmg: 16, n: 3, cd: 1.5, a: 1 }, lv: [{ n: 1, dmg: 4 }, { cd: -0.2, n: 1 }, { dmg: 12 }, { n: 2, dmg: 6, cd: -0.15 }] },
  magma: { icon: 'magma', c: '#ff7a1f', name: ['용암 발자국', 'Magma Steps'], desc: ['걸을 때마다 불타는 웅덩이를 남긴다', 'Every footstep leaves burning magma'], evoName: ['걸어다니는 화산', 'Walking Volcano'], evoDesc: ['발자국이 분화하며 폭발한다', 'Footsteps erupt'], evo: 'legs', base: { dmg: 7, n: 1, cd: 0.5, a: 0.42 }, lv: [{ dmg: 3, a: 0.06 }, { dmg: 4 }, { a: 0.12, dmg: 2 }, { dmg: 7, a: 0.08 }] },
  brood: { icon: 'egg', c: '#ffdf9a', name: ['아기 괴수단', 'Baby Brood'], desc: ['알에서 나온 새끼들이 함께 싸운다', 'Hatchlings fight at your side'], evoName: ['괴수 유치원', 'Kaiju Kindergarten'], evoDesc: ['새끼들이 커지고 불을 뿜는다', 'The babies grow up and breathe fire'], evo: 'heart', base: { dmg: 10, n: 2, cd: 0.75, a: 1 }, lv: [{ n: 1 }, { dmg: 6, cd: -0.1 }, { n: 1, dmg: 4 }, { n: 2, dmg: 5 }] },
  rubble: { icon: 'rock', c: '#c9b79a', name: ['잔해 위성', 'Rubble Orbit'], desc: ['건물 잔해가 몸 주위를 돈다', 'Boulders orbit around you'], evoName: ['행성의 고리', 'Planetary Ring'], evoDesc: ['두 겹의 바위 고리가 모든 것을 갈아버린다', 'A double ring grinds everything'], evo: 'hide', base: { dmg: 11, n: 2, cd: 0.35, a: 1.15 }, lv: [{ n: 1 }, { dmg: 5, a: 0.15 }, { n: 1, dmg: 4 }, { n: 1, dmg: 8 }] },
  laser: { icon: 'eye', c: '#ff3f6e', name: ['분노의 안광', 'Laser Eyes'], desc: ['눈에서 레이저로 일직선을 훑는다', 'Sweep a line with eye lasers'], evoName: ['멸망의 프리즘', 'Doom Prism'], evoDesc: ['세 갈래 레이저가 동시에 회전한다', 'Three beams sweep at once'], evo: 'crit', base: { dmg: 20, n: 1, cd: 2.5, a: 1 }, lv: [{ dmg: 9 }, { cd: -0.35, a: 0.15 }, { dmg: 13 }, { dmg: 12, cd: -0.4 }] },
  roar: { icon: 'roar', c: '#c08bff', name: ['초음파 포효', 'Sonic Roar'], desc: ['주변을 밀어내는 충격파를 지른다', 'A shockwave that shoves everything back'], evoName: ['세계의 비명', 'World Scream'], evoDesc: ['포효가 세 번 메아리치며 적탄을 지운다', 'Echoes three times and erases bullets'], evo: 'gene', base: { dmg: 18, n: 1, cd: 3.4, a: 1.7 }, lv: [{ dmg: 8, a: 0.2 }, { cd: -0.5 }, { dmg: 12, a: 0.25 }, { dmg: 14, cd: -0.5 }] },
  acid: { icon: 'acid', c: '#a8f03a', name: ['산성 침', 'Acid Spit'], desc: ['바닥을 녹이는 산성 침을 뱉는다', 'Lob acid that melts the ground'], evoName: ['산성 폭우', 'Acid Monsoon'], evoDesc: ['거대한 산성비가 주변에 쏟아진다', 'A downpour of corrosive rain'], evo: 'glutton', base: { dmg: 8, n: 2, cd: 2.2, a: 0.6 }, lv: [{ n: 1 }, { dmg: 4, a: 0.1 }, { n: 1, dmg: 3 }, { n: 1, dmg: 7 }] },
  quake: { icon: 'tail', c: '#e8b070', name: ['꼬리 지진', 'Tail Quake'], desc: ['땅에서 바위 가시가 줄지어 솟는다', 'Lines of stone spikes erupt'], evoName: ['대륙 분쇄', 'Continental Rift'], evoDesc: ['사방으로 지각이 갈라진다', 'The crust splits in every direction'], evo: 'jump', base: { dmg: 21, n: 1, cd: 2.6, a: 0.5 }, lv: [{ dmg: 8 }, { n: 1 }, { dmg: 11, cd: -0.3 }, { n: 1, dmg: 10 }] },
  frost: { icon: 'frost', c: '#9fefff', name: ['서리 오라', 'Frost Aura'], desc: ['주변 적을 얼리고 느리게 한다', 'Chill and slow everything nearby'], evoName: ['절대영도', 'Absolute Zero'], evoDesc: ['얼어붙은 적이 얼음 파편으로 터진다', 'Frozen foes shatter into shards'], evo: 'regen', base: { dmg: 5, n: 1, cd: 0.45, a: 1.15 }, lv: [{ a: 0.15, dmg: 1.5 }, { dmg: 3 }, { a: 0.2, dmg: 2 }, { dmg: 5, a: 0.15 }] },
  meteor: { icon: 'star', c: '#ffae3d', name: ['유성 소환', 'Meteor Call'], desc: ['하늘에서 운석을 떨어뜨린다', 'Drop meteors from the sky'], evoName: ['대멸종', 'Extinction'], evoDesc: ['운석이 끝없이 쏟아진다', 'The meteor shower never ends'], evo: 'luck', base: { dmg: 34, n: 1, cd: 3.2, a: 0.85 }, lv: [{ dmg: 12 }, { n: 1 }, { dmg: 18, a: 0.15 }, { n: 1, dmg: 14, cd: -0.4 }] },
};
export const PASSIVES = {
  rage: { icon: 'fist', c: '#ff5a4a', name: ['폭발하는 근육', 'Raging Muscle'], desc: ['모든 피해 +{v}%', 'All damage +{v}%'], v: 12 },
  metab: { icon: 'clock', c: '#5ad1ff', name: ['초고속 대사', 'Hyper Metabolism'], desc: ['공격 속도 +{v}%', 'Attack speed +{v}%'], v: 9 },
  furnace: { icon: 'flame', c: '#4de8ff', name: ['뱃속 용광로', 'Belly Furnace'], desc: ['브레스 충전과 위력 +{v}%', 'Breath charge and power +{v}%'], v: 20 },
  legs: { icon: 'leg', c: '#7ee08a', name: ['튼튼한 다리', 'Thunder Thighs'], desc: ['이동 속도 +{v}%', 'Move speed +{v}%'], v: 8 },
  heart: { icon: 'heart', c: '#ff5f8a', name: ['두 번째 심장', 'Second Heart'], desc: ['최대 체력 +{v}', 'Max HP +{v}'], v: 25 },
  hide: { icon: 'shield', c: '#b0a08a', name: ['강철 비늘', 'Iron Scales'], desc: ['받는 피해 -{v}%', 'Damage taken -{v}%'], v: 8 },
  crit: { icon: 'target', c: '#ffcf3d', name: ['포식자의 눈', 'Predator Eye'], desc: ['치명타 확률 +{v}%', 'Crit chance +{v}%'], v: 8 },
  gene: { icon: 'dna', c: '#b57bff', name: ['거대화 유전자', 'Giant Gene'], desc: ['공격 범위 +{v}%', 'Attack area +{v}%'], v: 10 },
  glutton: { icon: 'fork', c: '#ffa94d', name: ['끝없는 식욕', 'Endless Hunger'], desc: ['경험치 +{v}%, 흡수 범위 증가', 'XP +{v}%, wider pickup'], v: 10 },
  jump: { icon: 'slam', c: '#ff9a3d', name: ['지진 점프', 'Quake Jump'], desc: ['내려찍기 위력과 범위 +{v}%', 'Slam power and radius +{v}%'], v: 22 },
  regen: { icon: 'plus', c: '#6ee0a0', name: ['도마뱀 재생', 'Lizard Regen'], desc: ['초당 체력 {v} 회복', 'Regenerate {v} HP per second'], v: 0.7 },
  luck: { icon: 'clover', c: '#8fe04a', name: ['행운의 꼬리', 'Lucky Tail'], desc: ['DNA와 보물 확률 +{v}%', 'DNA and treasure +{v}%'], v: 15 },
};
export const MAXLV = 5, SLOTS = 5;
export const wstat = (id, lv, evo) => { const w = WEAPONS[id], s = { ...w.base }; for (let i = 0; i < lv - 1 && i < w.lv.length; i++) for (const k in w.lv[i]) s[k] += w.lv[i][k]; if (evo) { s.dmg *= 1.8; s.cd *= 0.82; } return s; };
export const lvText = (id, lv) => { const d = WEAPONS[id].lv[lv - 2], b = WEAPONS[id].base; if (!d) return ''; const o = []; if (d.n) o.push(LANG ? `+${d.n} count` : `개수 +${d.n}`); if (d.dmg) o.push((LANG ? 'Damage +' : '피해 +') + Math.round((d.dmg / b.dmg) * 100) + '%'); if (d.a) o.push((LANG ? 'Area +' : '범위 +') + Math.round((d.a / b.a) * 100) + '%'); if (d.cd) o.push((LANG ? 'Cooldown ' : '재사용 ') + Math.round((d.cd / b.cd) * 100) + '%'); return o.join(' · '); };

export const KAIJU = {
  rekko: { name: ['레꼬', 'Rekko'], title: ['불도마뱀 왕자', 'The Lizard Prince'], start: 'spikes', hp: 100, sp: 1, dmg: 1, breath: ['원자 브레스', 'Atomic Breath'], fev: ['원자 풍차', 'ATOMIC PINWHEEL'], perk: ['균형 잡힌 파괴왕. 브레스 충전 +20%', 'Balanced wrecker. Breath charges 20% faster'], cost: 0, mod: { breath: 0.2 } },
  mochi: { name: ['모찌', 'Mochi'], title: ['대재앙 고양이', 'Calamity Cat'], start: 'bolt', hp: 80, sp: 1.16, dmg: 1, breath: ['태양빛 냥빔', 'Solar Meow-Beam'], fev: ['하늘 냥펀치', 'SKY PAW SMASH'], perk: ['빠르고 날카롭다. 치명타 +12%', 'Fast and sharp. Crit +12%'], cost: 400, mod: { crit: 0.12 } },
  bolder: { name: ['볼더', 'Bolder'], title: ['움직이는 산', 'The Walking Mountain'], start: 'rubble', hp: 150, sp: 0.9, dmg: 1.05, breath: ['늪지 광선', 'Swamp Ray'], fev: ['데굴데굴 대굴욕', 'ROLLING MOUNTAIN'], perk: ['느리지만 단단하다. 받는 피해 -15%', 'Slow but solid. Takes 15% less damage'], cost: 800, mod: { armor: 0.15 } },
  lotl: { name: ['로틀', 'Lotl'], title: ['분홍 빙하기', 'The Pink Ice Age'], start: 'frost', hp: 95, sp: 1.05, dmg: 0.95, breath: ['빙하 숨결', 'Glacier Breath'], fev: ['빙하기 도래', 'INSTANT ICE AGE'], perk: ['잘린 팔도 자란다. 초당 체력 1 회복', 'Regrows anything. Heals 1 HP per second'], cost: 1500, mod: { regen: 1 } },
  nova: { name: ['노바', 'Nova'], title: ['별을 삼킨 용', 'Star-Eater Dragon'], start: 'meteor', hp: 90, sp: 1.08, dmg: 1.15, breath: ['은하 포효', 'Galaxy Howl'], fev: ['별똥별 소나기', 'STARFALL'], perk: ['이야기 모드를 클리어하면 해금. 피해 +15%', 'Clear the story to unlock. Damage +15%'], cost: -1, mod: {} },
};
export const SKINS = { // palette overrides, unlocked by titles
  rekko: [{}, { body: '#f0503c', dark: '#a82838', belly: '#ffd9a0', spot: '#c83040', plate: '#ffd23f', breath: '#ffb03a', breath2: '#ff3d12' }, { body: '#5a6ad8', dark: '#33409a', belly: '#dfe8ff', spot: '#4552b8', plate: '#9fefff' }],
  mochi: [{}, { body: '#5a5068', dark: '#3a3248', belly: '#f2ecff', spot: '#453c56', plate: '#ffd23f' }, { body: '#c9d4e2', dark: '#8a9ab4', belly: '#ffffff', spot: '#8a9ab4', plate: '#5a8fff' }],
  bolder: [{}, { body: '#8fb0c8', dark: '#566f8a', belly: '#eef6ff', plate: '#d85a4a', spot: '#4f6a86' }, { body: '#b08ad0', dark: '#6f4f94', belly: '#f4e6ff', plate: '#ffb03a', spot: '#70509a' }],
  lotl: [{}, { body: '#ffe7a0', dark: '#ffc85a', belly: '#fffbe8', plate: '#ff7a4a', spot: '#ffcf6a' }, { body: '#8a7cff', dark: '#5f50e0', belly: '#e8e4ff', plate: '#5ff0d8', spot: '#6a5af0' }],
  nova: [{}, { body: '#f4f0ff', dark: '#b8a8e8', belly: '#ffe0a0', plate: '#ff8cf2', spot: '#cabaf4' }, { body: '#262233', dark: '#120f1c', belly: '#ff6a4a', plate: '#ff4a3a', spot: '#4a2030', breath: '#ff9a4a', breath2: '#ff2a1a' }],
};
export const SKIN_COST = [0, 300, 700];

export const LAB = {
  power: { icon: 'fist', c: '#ff5a4a', name: ['태초의 힘', 'Primal Power'], desc: ['피해 +6%', 'Damage +6%'], max: 8, cost: (l) => 60 + l * l * 45 },
  vital: { icon: 'heart', c: '#ff5f8a', name: ['거대한 심장', 'Massive Heart'], desc: ['최대 체력 +10', 'Max HP +10'], max: 8, cost: (l) => 50 + l * l * 35 },
  skin: { icon: 'shield', c: '#b0a08a', name: ['두꺼운 가죽', 'Thick Skin'], desc: ['받는 피해 -3%', 'Damage taken -3%'], max: 6, cost: (l) => 80 + l * l * 60 },
  speed: { icon: 'leg', c: '#7ee08a', name: ['준비 운동', 'Warm-up'], desc: ['이동 속도 +3%', 'Move speed +3%'], max: 5, cost: (l) => 70 + l * l * 60 },
  haste: { icon: 'clock', c: '#5ad1ff', name: ['빠른 신경', 'Quick Nerves'], desc: ['공격 속도 +3%', 'Attack speed +3%'], max: 6, cost: (l) => 90 + l * l * 70 },
  brain: { icon: 'fork', c: '#ffa94d', name: ['성장 호르몬', 'Growth Hormone'], desc: ['경험치 +4%', 'XP +4%'], max: 6, cost: (l) => 80 + l * l * 60 },
  furnace: { icon: 'flame', c: '#4de8ff', name: ['예열된 목구멍', 'Preheated Throat'], desc: ['브레스 충전 +8%', 'Breath charge +8%'], max: 5, cost: (l) => 80 + l * l * 60 },
  greed: { icon: 'dna', c: '#b57bff', name: ['DNA 수집가', 'DNA Collector'], desc: ['DNA +8%', 'DNA +8%'], max: 6, cost: (l) => 70 + l * l * 55 },
  reroll: { icon: 'dice', c: '#ffd23f', name: ['변덕', 'Fickle Genes'], desc: ['새로고침 +1', '+1 reroll per run'], max: 4, cost: (l) => 120 + l * 160 },
  egg: { icon: 'egg', c: '#ffdf9a', name: ['조기 부화', 'Early Hatch'], desc: ['레벨 +1로 시작', 'Start with +1 level'], max: 3, cost: (l) => 250 + l * 350 },
  revive: { icon: 'plus', c: '#6ee0a0', name: ['불사조 세포', 'Phoenix Cells'], desc: ['판마다 1번 부활', 'Revive once per run'], max: 1, cost: () => 1200 },
};

export const ACH = {
  first: [['첫 걸음마', 'Baby Steps'], ['첫 건물을 무너뜨린다', 'Topple your first building'], 30], combo100: [['멈출 수 없어', 'Unstoppable'], ['100 콤보 달성', 'Reach a 100 combo'], 60], combo500: [['재앙 그 자체', 'Force of Nature'], ['500 콤보 달성', 'Reach a 500 combo'], 200],
  boss1: [['게 잡는 날', 'Crab Season'], ['집게대왕 격파', 'Defeat King Pincher'], 80], boss2: [['고철 처리', 'Scrap Dealer'], ['오니-07 격파', 'Defeat ONI-07'], 120], boss3: [['낚시 성공', 'Gone Fishing'], ['모래아귀 격파', 'Defeat Sandmaw'], 160], boss4: [['진짜는 나야', 'The Real One'], ['메카꿀꺽 격파', 'Defeat Mecha-Gulp'], 300],
  evo1: [['진화의 맛', 'Taste of Evolution'], ['무기를 진화시킨다', 'Evolve a weapon'], 80], evo3: [['완전체', 'Final Form'], ['한 판에 무기 3개 진화', 'Evolve 3 weapons in one run'], 250], eat200: [['뷔페', 'All You Can Eat'], ['한 판에 200명 냠냠', 'Swallow 200 snacks in one run'], 80],
  slam5: [['도미노', 'Dominoes'], ['내려찍기 한 번에 건물 3채 붕괴', 'Topple 3 buildings with one slam'], 120], tower: [['랜드마크 수집가', 'Landmark Collector'], ['랜드마크 10개 파괴', 'Destroy 10 landmarks'], 120], money: [['보험사의 악몽', 'Insurance Nightmare'], ['한 판 피해액 100억 달성', 'Cause 10 billion in damage in a run'], 200], nohit: [['무적의 아기', 'Untouchable'], ['보스를 맞지 않고 격파', 'Beat a boss without being hit'], 200],
  fever: [['통제 불능', 'Out of Control'], ['거대화 폭주를 처음 발동한다', 'Trigger your first rampage'], 50], throw50: [['투포환 국가대표', 'Olympic Shot Putter'], ['물건을 50번 던진다', 'Throw 50 things'], 120], pig: [['저금통 털이', 'Piggy Bank Heist'], ['황금 돼지를 잡는다', 'Catch a golden pig'], 120], mission20: [['동네 심부름꾼', 'Errand Monster'], ['돌발 미션 20개 성공', 'Complete 20 street missions'], 200],
  picky: [['편식 금지', 'Not a Picky Eater'], ['이상한 간식 5종을 모두 먹는다', 'Eat all five crazy snacks'], 150], feast: [['뷔페 사장님 눈물', 'Buffet Bankruptcy'], ['보너스 타임에 간식 30개를 먹는다', 'Catch 30 foods in one snack rain'], 150],
  kills2000: [['방위군 해체', 'Disarmament'], ['누적 2,000 유닛 격파', 'Destroy 2,000 units in total'], 150], all: [['괴수 대잔치', 'Monster Party'], ['모든 괴수 해금', 'Unlock every kaiju'], 300], endless10: [['끝나지 않는 간식시간', 'Endless Snack Time'], ['무한 모드 10분 생존', 'Survive 10 minutes in Endless'], 200], danger3: [['매운맛', 'Extra Spicy'], ['위험도 3에서 클리어', 'Clear on Danger 3'], 400], danger5: [['멸종급 재앙', 'Extinction Event'], ['위험도 5에서 클리어', 'Clear on Danger 5'], 1000],
};

export const STAGE_TXT = [[['햇살 마을', 'Sunny Cove'], ['알에서 나오니 배가 고프다', 'Fresh from the egg, and hungry']], [['벚꽃 시내', 'Blossom Town'], ['간식이 조금 커졌다', 'The snacks got bigger']], [['황금 사막', 'Golden Dunes'], ['피라미드는 무슨 맛일까', 'What does a pyramid taste like?']], [['네온 메가시티', 'Neon Megacity'], ['인류의 마지막 도시', "Humanity's last city"]]];
export const BOSS_TXT = [[['집게대왕', 'KING PINCHER'], ['해변의 폭군', 'Tyrant of the Beach']], [['오니-07', 'ONI-07'], ['방위군 결전 병기', 'The Defense Force Super Weapon']], [['모래아귀', 'SANDMAW'], ['사막 밑에 사는 것', 'What Lives Beneath']], [['메카꿀꺽', 'MECHA-GULP'], ['너를 본떠 만든 기계', 'Built in Your Image']]];

export const NEWS = {
  start: [[['속보: 해변에서 알 부화… 전문가 "귀엽다"', 'BREAKING: Egg hatches on beach. Experts: "Cute"'], ['이장님 "저 도마뱀 누구 집 거여?"', 'Village chief: "Whose lizard is that?"'], ['파라솔 대여업자, 보험 약관 정독 중', 'Parasol vendor now reading insurance policy']], [['벚꽃 축제 정상 진행… 괴수도 참가', 'Blossom festival proceeds. Kaiju attends'], ['시장 "자판기는 건드리지 말아달라"', 'Mayor: "Please, not the vending machines"'], ['성 지붕 수리 어제 끝났는데', 'Castle roof repairs were finished yesterday']], [['고고학자 "5천 년을 버텼는데…"', 'Archaeologist: "It survived 5,000 years…"'], ['낙타 연합, 중립 선언', 'Camel union declares neutrality'], ['오늘 날씨: 맑음, 곳에 따라 괴수', 'Weather: sunny with a chance of kaiju']], [['부동산 가격 오늘만 98% 하락', 'Property prices down 98% today'], ['메가시티 시민들, 재택근무 전환', 'Megacity switches to remote work'], ['건축가 "다시 지으면 되죠" (눈물)', 'Architect: "We can rebuild" (crying)']]],
  any: [['방위군 "이번엔 진짜 막는다"', 'Defense Force: "This time for sure"'], ['편의점 협회 "왜 항상 우리냐"', 'Store owners: "Why is it always us?"'], ['과학자 "먹을수록 커집니다" 당연한 발견', 'Scientists: it grows when it eats. Groundbreaking'], ['괴수 팬클럽 회원 100만 돌파', 'Kaiju fan club passes 1 million members'], ['어린이들 "한 번만 더 밟아줘요"', 'Local children: "Stomp again!"'], ['건설사 주가 급등', 'Construction stocks soar'], ['보험사 전화 연결 불가', 'Insurance hotline not responding'], ['기상청, 지진 아님 "그냥 걷는 중"', 'Not an earthquake. "It is just walking"'], ['치과의사 "이빨 상태 매우 양호"', 'Dentist: "Excellent teeth"'], ['시청, 도로 공사 계획 전면 취소', 'City cancels all road works, forever']],
  snack: [['식약처 "그건 먹으면 안 됩니다"', 'Food agency: "Please do not eat that"'], ['괴수, 수상한 간식 섭취', 'Kaiju eats suspicious snack'], ['제조사 "부작용은 표시돼 있었다"', 'Maker: "Side effects were on the label"']], feast: [['하늘에서 간식이 내린다… 기상청 당황', 'It is raining snacks. Weather service baffled']],
  fever: [['괴수 거대화! 건축 기준법 무의미', 'Kaiju goes giant. Building codes now meaningless'], ['목격자 "아까보다 크다, 훨씬 크다"', 'Witness: "Bigger. MUCH bigger."']], gold: [['은행 저금통 탈출… 주인 애타게 찾는 중', 'Bank mascot escapes. Owner in tears']], slam: [['방금 그건 지진이 아닙니다', 'That was not an earthquake']], breath: [['하늘이 갑자기 밝아져… "대낮인 줄"', 'Night turns to day. "Pretty, though"']], mark: [['관광 명소 하나 줄어', 'One fewer tourist attraction'], ['랜드마크, 과거형이 되다', 'Landmark now in past tense']], boss: [['두 번째 괴수 출현… 시민들 팝콘 준비', 'Second monster appears. Citizens prepare popcorn']], evo: [['괴수 진화 확인… 전문가 "안 귀엽다"', 'Kaiju evolves. Experts: "Less cute now"']], low: [['괴수 지친 기색… 방위군 환호', 'Kaiju looks tired. Army cheers']],
};
export const MISSIONS = { // goal per stage, t seconds
  snack: { icon: 'fork', c: '#ff8a5a', name: ['시민 꿀꺽', 'Swallow citizens'], goal: [9, 12, 14, 16], t: 20 }, topple: { icon: 'fist', c: '#5fb8ff', name: ['건물 무너뜨리기', 'Topple buildings'], goal: [4, 5, 5, 6], t: 24 },
  throw: { icon: 'grab', c: '#b57bff', name: ['던져서 명중', 'Land your throws'], goal: [3, 4, 5, 6], t: 24 }, combo: { icon: 'flame', c: '#ff5f7d', name: ['콤보 쌓기', 'Stack up combo'], goal: [70, 130, 180, 230], t: 18 },
  gold: { icon: 'pig', c: '#ffb52e', name: ['황금 돼지 잡기', 'Catch the golden pig'], goal: [1, 1, 1, 1], t: 24 },
};
export const SNACKS = { // t = seconds the effect lasts
  chili: { icon: 'chili', c: '#ff4a2a', t: 7, name: ['매운 고추', 'Ghost Pepper'], desc: ['브레스 무한 발사', 'Endless breath'] }, cola: { icon: 'cola', c: '#a8f05a', t: 1.4, name: ['탄산 폭탄', 'Mega Soda'], desc: ['초대형 트림', 'Colossal burps'] },
  jelly: { icon: 'jelly', c: '#ff8ae0', t: 7, name: ['탱탱 젤리', 'Bouncy Jelly'], desc: ['통통 튀며 내려찍기, 무적', 'Bounce-slam, invincible'] }, ice: { icon: 'frost', c: '#8feaff', t: 6, name: ['머리띵 빙수', 'Brain Freeze'], desc: ['모두 얼음! 건드리면 와장창', 'Everyone freezes. Touch to shatter'] },
  pudding: { icon: 'pudding', c: '#ffc85a', t: 5.5, name: ['블랙홀 푸딩', 'Black Hole Pudding'], desc: ['도시를 통째로 흡입', 'Inhale the whole city'] },
};
export const FEAST = { icon: 'burger', c: '#ffb0d0', t: 9.5, goal: 30, name: ['간식 비 받아먹기', 'Catch the snack rain'] };
export const COMBO_TXT = [[30, ['냠냠!', 'YUMMY!']], [100, ['와장창!', 'SMASHING!']], [250, ['대참사!', 'DISASTER!']], [500, ['재난 문자 발송!', 'EVACUATE!']], [900, ['도시 삭제!', 'CITY DELETED!']], [1500, ['지도가 바뀐다!', 'REDRAW THE MAP!']], [2500, ['신화급 재앙!', 'MYTHIC RUIN!']]];

export const DANGER = [{ hp: 1, dmg: 1, sp: 1, dna: 1 }, { hp: 1.35, dmg: 1.2, sp: 1.15, dna: 1.35 }, { hp: 1.8, dmg: 1.45, sp: 1.3, dna: 1.75 }, { hp: 2.4, dmg: 1.7, sp: 1.45, dna: 2.25 }, { hp: 3.2, dmg: 2, sp: 1.65, dna: 3 }, { hp: 4.5, dmg: 2.4, sp: 1.9, dna: 4 }];

export const T = {
  play: ['파괴 시작', 'START RAMPAGE'], story: ['이야기', 'Story'], endless: ['무한', 'Endless'], daily: ['오늘의 도시', 'Daily City'], free: ['장난감 상자', 'Toy Box'],
  storyD: ['네 도시를 지나 메카꿀꺽을 쓰러뜨려라', 'Cross four cities and take down Mecha-Gulp'], endlessD: ['끝없이 강해지는 방위군을 버텨라', 'Outlast an army that never stops growing'], dailyD: ['하루에 하나, 모두에게 같은 도시', 'One shared city for everyone, every day'], freeD: ['적 없이 마음껏 부수기', 'No enemies. Just smash'],
  lab: ['유전자 연구소', 'Gene Lab'], kaiju: ['괴수 선택', 'Choose Kaiju'], ach: ['업적', 'Achievements'], settings: ['설정', 'Settings'], quit: ['게임 종료', 'Quit'], back: ['돌아가기', 'Back'], danger: ['위험도', 'Danger'],
  pause: ['일시정지', 'Paused'], resume: ['계속하기', 'Resume'], retry: ['다시 하기', 'Retry'], menu: ['메인 메뉴', 'Main Menu'], levelup: ['돌연변이!', 'MUTATION!'], choose: ['하나를 골라 몸에 새기자', 'Pick one to grow'], reroll: ['새로고침', 'Reroll'], skip: ['건너뛰고 회복', 'Skip and heal'], chest: ['유전자 캡슐!', 'GENE CAPSULE!'],
  newW: ['새 능력', 'NEW'], evo: ['진화', 'EVOLUTION'], evoHint: ['진화 재료', 'Evolves with'], dead: ['괴수, 잠들다', 'KAIJU DOWN'], win: ['도시는 이제 없다', 'NO CITIES LEFT'], stageClear: ['도시 완식!', 'CITY DEVOURED!'], bossIn: ['경고', 'WARNING'],
  time: ['생존 시간', 'Time'], dmgCost: ['피해액', 'Damage Bill'], built: ['무너뜨린 건물', 'Buildings'], units: ['격파한 유닛', 'Units'], eaten: ['먹은 간식', 'Snacks'], maxCombo: ['최대 콤보', 'Best Combo'], height: ['최종 키', 'Final Height'], dna: ['획득 DNA', 'DNA Earned'], best: ['최고 기록!', 'NEW RECORD!'],
  master: ['전체 음량', 'Master'], music: ['음악', 'Music'], sfx: ['효과음', 'Effects'], quality: ['그래픽', 'Graphics'], shake: ['화면 흔들림', 'Screen Shake'], lang: ['언어', 'Language'], auto: ['자동 공격', 'Auto Attack'], numbers: ['피해 숫자', 'Damage Numbers'], full: ['전체 화면', 'Fullscreen'], flash: ['번쩍임 줄이기', 'Reduce Flashing'], fps: ['FPS 표시', 'Show FPS'], on: ['켜짐', 'On'], off: ['꺼짐', 'Off'],
  low: ['낮음', 'Low'], medium: ['보통', 'Medium'], high: ['높음', 'High'], ultra: ['최고', 'Ultra'], locked: ['잠김', 'Locked'], select: ['선택', 'Select'], selected: ['선택됨', 'Selected'], unlock: ['해금', 'Unlock'], maxed: ['최대', 'MAX'], owned: ['보유', 'Owned'], skinT: ['색상', 'Colors'], startW: ['시작 능력', 'Starts with'], breathT: ['브레스', 'Breath'],
  hMove: ['이동해서 건물에 몸통박치기!', 'Walk into buildings to smash them!'], hEat: ['작은 건 밟으면 꿀꺽. 먹을수록 커진다', 'Small things get swallowed. Eat to grow'], hSlam: ['{k} 로 점프해서 내려찍기!', '{k} to leap and slam!'], hGrab: ['{k} 로 건물을 뜯거나 물건을 집기', '{k} to rip off a building or grab things'], hThrow: ['{k} 한 번 더! 던져 버리자', '{k} again to hurl it!'], throwN: ['던지기', 'Throw'], click: ['클릭', 'Click'],
  feast: ['간식 타임!', 'SNACK TIME!'], feastWin: ['배 터진다! 돌연변이 +1', 'STUFFED! MUTATION +1'], feastEnd: ['잘 먹었습니다', 'DELICIOUS'], snackN: ['받아먹은 간식 비', 'Snack rain best'],
  fever: ['거대화 폭주!!', 'RAMPAGE!!'], fevL: ['폭주', 'RAMPAGE'], strike: ['스트라이크!', 'STRIKE!'], mission: ['돌발 미션!', 'STREET MISSION!'], misWin: ['미션 성공!', 'MISSION COMPLETE!'], misFail: ['아깝다!', 'SO CLOSE!'], misN: ['성공한 미션', 'Missions'],
  hDash: ['{k} 로 돌진 (무적)', '{k} to charge (invincible)'], hBreath: ['브레스 충전 완료! {k} 꾹 누르기', 'Breath ready! Hold {k}'], hGrow: ['목표: 도시를 먹어 거대해지기', 'Goal: eat the city and grow huge'], hRing: ['충격파는 점프로 피하자', 'Jump over shockwaves'],
  fresh: ['처음부터 지우기', 'Erase All Progress'], sure: ['정말? 한 번 더 누르기', 'Sure? Press again'], close: ['보스까지', 'To boss'], revived: ['부활!', 'REVIVED!'], grow: ['쑥쑥!', 'GROWTH SPURT!'], cont: ['무한 모드로 계속', 'Continue in Endless'], next: ['다음 도시로', 'Next City'], keys: ['조작법', 'Controls'], stats: ['능력치', 'Build'],
  elite: ['정예 부대 출현!', 'ELITE INCOMING!'], air: ['폭격 경보!', 'AIR STRIKE!'], rush: ['대공세!', 'ALL-OUT ATTACK!'], full2: ['완전체가 됐다!', 'FULLY EVOLVED!'],
};
