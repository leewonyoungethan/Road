// All tunable content lives here. Text is [en, ko].
export const MAXLVL = 6;

// ---------- weapons ----------
// lv(l) returns the stats for level l (1..6). `evo` is the passive that unlocks the evolution.
export const WEAPONS = {
  beams: { icon: 'flashlight', color: 0xfff0b0, evo: 'lens', name: ['High Beams', '하이빔'], evoName: ['Second Sun', '두 번째 태양'],
    desc: ['A cone of light that sears everything ahead.', '앞쪽의 모든 것을 태우는 원뿔형 빛.'],
    evoDesc: ['The cone doubles in width and sets the dark on fire.', '빛의 폭이 두 배가 되고 어둠에 불을 붙인다.'],
    lv: l => ({ dps: 21 + l * 9, range: 38 + l * 4, spread: 0.16 + l * 0.022 }) },
  nails: { icon: 'crosshair', color: 0xffc46b, evo: 'ammo', name: ['Roof Nailgun', '루프 네일건'], evoName: ['Nailstorm', '못 폭풍'],
    desc: ['Auto-aims at the closest threat. Fast and precise.', '가장 가까운 적을 자동 조준한다. 빠르고 정확하다.'],
    evoDesc: ['Nails pierce everything and never stop coming.', '못이 모든 것을 관통하며 멈추지 않고 쏟아진다.'],
    lv: l => ({ dmg: 8 + l * 1.4, cd: 0.44 - l * 0.03, n: 1 + (l >= 3) + (l >= 5), pierce: 0 + (l >= 4) }) },
  saws: { icon: 'disc-3', color: 0xc8e4ff, evo: 'turbo', name: ['Hubcap Saws', '휠캡 톱날'], evoName: ['Buzzkill', '버즈킬'],
    desc: ['Razor hubcaps that ricochet off the guard rails.', '가드레일에 튕겨 다니는 면도날 휠캡.'],
    evoDesc: ['Giant blades that bounce forever and grow with speed.', '끝없이 튕기고 속도에 비례해 커지는 거대 톱날.'],
    lv: l => ({ dmg: 15 + l * 5, cd: 2.1 - l * 0.12, n: 1 + (l >= 2) + (l >= 4) + (l >= 6), life: 2.6 + l * 0.25 }) },
  tail: { icon: 'flame', color: 0xff7a2a, evo: 'tank', name: ['Tailpipe Inferno', '배기구 화염'], evoName: ['Dragon Tail', '용의 꼬리'],
    desc: ['Your exhaust torches whatever is chasing you.', '뒤쫓아오는 것들을 배기 화염으로 불태운다.'],
    evoDesc: ['The flame sweeps in a full circle around the car.', '화염이 차 주위를 한 바퀴 휩쓴다.'],
    lv: l => ({ dps: 74 + l * 32, range: 16 + l * 2.2, burn: 4 + l * 2 }) },
  tesla: { icon: 'zap', color: 0x8fd0ff, evo: 'battery', name: ['Tesla Antenna', '테슬라 안테나'], evoName: ['Stormcaller', '폭풍 소환자'],
    desc: ['Lightning leaps from shadow to shadow.', '그림자에서 그림자로 번개가 튄다.'],
    evoDesc: ['Every arc calls a thunderbolt from the sky.', '번개가 튈 때마다 하늘에서 벼락이 떨어진다.'],
    lv: l => ({ dmg: 19 + l * 5.5, cd: 1.5 - l * 0.1, chain: 2 + l }) },
  fireworks: { icon: 'rocket', color: 0xff6ad5, evo: 'bore', name: ['Festival Rockets', '축제 폭죽'], evoName: ['Grand Finale', '그랜드 피날레'],
    desc: ['Homing rockets that burst into colour.', '유도 폭죽이 화려하게 터진다.'],
    evoDesc: ['Each burst splits into five more.', '폭발할 때마다 다섯 발로 갈라진다.'],
    lv: l => ({ dmg: 13 + l * 4, cd: 2.4 - l * 0.13, n: 1 + (l >= 3) + (l >= 5), r: 4.4 + l * 0.32 }) },
  stereo: { icon: 'speaker', color: 0x9a7bff, evo: 'magnet', name: ['Car Stereo', '카 스테레오'], evoName: ['Drop the Bass', '베이스 드롭'],
    desc: ['A bass pulse that damages and shoves everything near.', '주변 모든 것을 때리고 밀어내는 베이스 파동.'],
    evoDesc: ['Enemies are pulled in, then blown away.', '적을 끌어당긴 다음 날려버린다.'],
    lv: l => ({ dmg: 50 + l * 20, cd: 1.8 - l * 0.09, r: 13 + l * 1.3 }) },
  mirror: { icon: 'sparkles', color: 0xffffff, evo: 'dice', name: ['Mirror Ball', '미러볼'], evoName: ['Disco Inferno', '디스코 인페르노'],
    desc: ['Rotating rays of light sweep the whole road.', '회전하는 광선이 도로 전체를 훑는다.'],
    evoDesc: ['Twice the rays. Every ray can crit for triple.', '광선이 두 배. 모든 광선이 3배 치명타를 낼 수 있다.'],
    lv: l => ({ dmg: 11 + l * 4, n: 2 + (l >= 2) + (l >= 4) + (l >= 6), range: 20 + l * 2.2, spin: 1.7 + l * 0.12 }) },
  flares: { icon: 'cone', color: 0xff3d3d, evo: 'kit', name: ['Road Flares', '도로 조명탄'], evoName: ['Daybreak', '데이브레이크'],
    desc: ['Tosses flares that leave burning pools of light.', '불타는 빛 웅덩이를 남기는 조명탄을 던진다.'],
    evoDesc: ['Huge pools of dawn that heal you while you stand in them.', '안에 있으면 체력이 회복되는 거대한 새벽빛 웅덩이.'],
    lv: l => ({ dps: 19 + l * 8, cd: 3.1 - l * 0.2, n: 1 + (l >= 3) + (l >= 5), r: 4.6 + l * 0.35, life: 3.4 + l * 0.2 }) },
  shotgun: { icon: 'ghost', color: 0x7dffcf, evo: 'bar', name: ['Riding Shotgun', '조수석 유령'], evoName: ["Hell's Bestie", '지옥의 단짝'],
    desc: ['A friendly ghost in the passenger seat. Armed.', '조수석에 앉은 친절한 유령. 무장 상태.'],
    evoDesc: ['Your friend invited friends. Fires in every direction.', '친구가 친구를 데려왔다. 사방으로 발사한다.'],
    lv: l => ({ dmg: 19 + l * 7, cd: 1.4 - l * 0.09, pellets: 5 + l, range: 22 + l * 1.5 }) },
};

// ---------- passives (5 levels) ----------
export const PASSIVES = {
  lens:    { icon: 'aperture', color: 0xfff0b0, name: ['Wide Lens', '광각 렌즈'], desc: ['+10% area & range', '범위 +10%'] },
  ammo:    { icon: 'layers', color: 0xffc46b, name: ['Ammo Belt', '탄띠'], desc: ['+1 projectile at levels 1, 3, 5. +4% fire rate', '1·3·5레벨에 투사체 +1. 발사 속도 +4%'] },
  turbo:   { icon: 'gauge', color: 0xc8e4ff, name: ['Turbo', '터보'], desc: ['+6% top speed, faster build-up', '최고 속도 +6%, 가속 증가'] },
  tank:    { icon: 'fuel', color: 0xff7a2a, name: ['Nitro Tank', '니트로 탱크'], desc: ['+15% nitro gain & capacity', '니트로 획득·용량 +15%'] },
  battery: { icon: 'battery-charging', color: 0x8fd0ff, name: ['Fat Battery', '대용량 배터리'], desc: ['Weapons recharge 7% faster', '무기 재충전 7% 빨라짐'] },
  bore:    { icon: 'bomb', color: 0xff6ad5, name: ['Big Bore', '빅 보어'], desc: ['+11% damage', '피해량 +11%'] },
  magnet:  { icon: 'magnet', color: 0x9a7bff, name: ['Sub Magnets', '서브우퍼 자석'], desc: ['+25% pickup radius, +6% XP', '획득 범위 +25%, 경험치 +6%'] },
  dice:    { icon: 'dices', color: 0xffffff, name: ['Lucky Dice', '행운의 주사위'], desc: ['+6% crit chance, better luck', '치명타 확률 +6%, 행운 증가'] },
  kit:     { icon: 'wrench', color: 0xff3d3d, name: ['Repair Kit', '수리 키트'], desc: ['+12 max HP, +0.35 HP/s', '최대 체력 +12, 초당 회복 +0.35'] },
  bar:     { icon: 'shield', color: 0x7dffcf, name: ['Bull Bar', '불바'], desc: ['+2 armour, +30% ram damage', '방어력 +2, 충돌 피해 +30%'] },
};

// ---------- relics ----------
export const RELICS = {
  speedo:  { icon: 'circle-gauge', cost: 60, name: ['Cracked Speedometer', '깨진 속도계'], desc: ['Speed boosts your damage 50% more.', '속도에 따른 피해 증가가 50% 더 커진다.'] },
  fuzzy:   { icon: 'dice-5', cost: 55, name: ['Fuzzy Dice', '복슬복슬 주사위'], desc: ['One extra choice on every level up.', '레벨 업 선택지가 하나 늘어난다.'] },
  dashcam: { icon: 'camera', cost: 50, name: ['Dashcam', '블랙박스'], desc: ['Close calls strike 4 enemies with lightning.', '아슬아슬한 회피 시 적 4마리에게 번개가 친다.'] },
  coffee:  { icon: 'coffee', cost: 50, name: ['Black Coffee', '블랙커피'], desc: ['+40% fire rate while the Night is within 160 m.', '밤이 160m 안에 있으면 발사 속도 +40%.'] },
  baby:    { icon: 'baby', cost: 60, name: ['Baby on Board', '아기가 타고 있어요'], desc: ['Take half damage below 35% HP.', '체력 35% 미만일 때 받는 피해 절반.'] },
  pine:    { icon: 'tree-pine', cost: 45, name: ['Pine Freshener', '소나무 방향제'], desc: ['Heal 3 HP every 25 kills.', '25마리 처치마다 체력 3 회복.'] },
  plates:  { icon: 'rectangle-ellipsis', cost: 80, name: ['Stolen Plates', '훔친 번호판'], desc: ['Cheat death once with 50% HP.', '죽음을 한 번 피하고 체력 50%로 부활한다.'] },
  spare:   { icon: 'life-buoy', cost: 50, name: ['Spare Tyre', '스페어타이어'], desc: ['+1 swerve charge.', '급회피 횟수 +1.'] },
  cables:  { icon: 'cable', cost: 55, name: ['Jumper Cables', '점퍼 케이블'], desc: ['Nitro electrocutes everything near you.', '니트로 사용 중 주변 적을 감전시킨다.'] },
  rage:    { icon: 'angry', cost: 60, name: ['Road Rage', '로드 레이지'], desc: ['Every ram kill: +1% damage this run (max 40%).', '들이받아 처치할 때마다 이번 판 피해 +1% (최대 40%).'] },
  toll:    { icon: 'ticket', cost: 40, name: ['Toll Pass', '하이패스'], desc: ['+60% scrap.', '고철 획득 +60%.'] },
  moonroof:{ icon: 'moon-star', cost: 50, name: ['Moon Roof', '문루프'], desc: ['+100% damage while airborne. More ramps.', '공중에서 피해 +100%. 점프대가 늘어난다.'] },
  rear:    { icon: 'flip-horizontal-2', cost: 50, name: ['Rear-View Mirror', '백미러'], desc: ['+45% damage to enemies behind you.', '뒤에 있는 적에게 피해 +45%.'] },
  mixtape: { icon: 'cassette-tape', cost: 55, name: ['Mixtape', '믹스테이프'], desc: ['Levelling up detonates a huge nova.', '레벨 업 시 거대한 폭발이 일어난다.'] },
  cursed:  { icon: 'skull', cost: 35, name: ['Cursed Ornament', '저주받은 장식'], desc: ['+35% damage. The Night runs 6% faster.', '피해 +35%. 밤이 6% 빨라진다.'] },
  leadfoot:{ icon: 'footprints', cost: 50, name: ['Lead Foot', '납덩이 발'], desc: ['+15% top speed. Your brakes are gone.', '최고 속도 +15%. 브레이크가 사라진다.'] },
  piggy:   { icon: 'piggy-bank', cost: 45, name: ['Swear Jar', '욕 저금통'], desc: ['Taking damage drops scrap.', '피해를 입으면 고철이 떨어진다.'] },
  lantern: { icon: 'lamp', cost: 65, name: ['Storm Lantern', '폭풍 랜턴'], desc: ['Elite kills push the Night back 150 m.', '정예 처치 시 밤을 150m 밀어낸다.'] },
};

// ---------- cars ----------
export const CARS = {
  ember:   { weapon: 'beams', hp: 100, top: 1, handling: 1, ram: 1, color: 0xe8502e, cost: 0, name: ['Ember', '엠버'], desc: ['Your first car. Still starts. Mostly.', '당신의 첫 차. 아직 시동은 걸린다. 대체로.'], trait: ['+10% XP', '경험치 +10%'], mod: { xp: .1 } },
  sal:     { weapon: 'shotgun', hp: 150, top: .93, handling: .85, ram: 1.8, color: 0xe0a82e, cost: 300, name: ['Big Sal', '빅 살'], desc: ['A tow truck with a grudge.', '원한을 품은 견인차.'], trait: ['+80% ram damage, +3 armour', '충돌 피해 +80%, 방어력 +3'], mod: { armor: 3 } },
  viper:   { weapon: 'nails', hp: 75, top: 1.12, handling: 1.2, ram: .9, color: 0x2f6bff, cost: 500, name: ["Viper '77", "바이퍼 '77"], desc: ['Too fast to be scared.', '겁먹기엔 너무 빠르다.'], trait: ['+1 swerve charge', '급회피 횟수 +1'], mod: { dash: 1 } },
  taxi:    { weapon: 'mirror', hp: 95, top: 1, handling: 1.05, ram: 1, color: 0xffc400, cost: 700, name: ['Taxi 13', '택시 13'], desc: ['The meter is still running.', '미터기는 아직 돌아가고 있다.'], trait: ['+50% scrap, +10% crit', '고철 +50%, 치명타 +10%'], mod: { scrap: .5, crit: .1 } },
  icecream:{ weapon: 'stereo', hp: 115, top: .95, handling: .9, ram: 1.1, color: 0xff9ec7, cost: 900, name: ['Mister Softie', '미스터 소프티'], desc: ['The jingle never stops. Neither do you.', '트럭 노래는 멈추지 않는다. 당신도.'], trait: ['+20% area, +1 HP/s', '범위 +20%, 초당 회복 +1'], mod: { area: .2, regen: 1 } },
  hearse:  { weapon: 'tail', hp: 105, top: 1.04, handling: .95, ram: 1.2, color: 0x4a3f63, cost: 0, unlock: 'boss1', name: ['The Late Shift', '심야 영구차'], desc: ['It drove for the Night once.', '한때 밤을 위해 달렸던 차.'], trait: ['+50% damage while the Night is within 220 m', '밤이 220m 안에 있으면 피해 +50%'], mod: { nightborn: 1 } },
};

// ---------- enemies ----------
// hp/dmg are leg-1 values; the director scales them.
export const ENEMIES = {
  hound:   { hp: 16, dmg: 8, r: 1.1, spd: 13, xp: 1, cost: 1 },
  moth:    { hp: 6, dmg: 4, r: .7, spd: 15, xp: 1, cost: .45, fly: 1 },
  crow:    { hp: 14, dmg: 8, r: 1, spd: 26, xp: 1, cost: 1.3, fly: 1 },
  ticker:  { hp: 22, dmg: 20, r: 1.1, spd: 15, xp: 2, cost: 2 },
  rider:   { hp: 58, dmg: 14, r: 1.3, spd: 20, xp: 4, cost: 4 },
  spitter: { hp: 44, dmg: 9, r: 1.3, spd: 16, xp: 4, cost: 4 },
  hollow:  { hp: 120, dmg: 16, r: 2, spd: 14, xp: 7, cost: 7 },
  ox:      { hp: 95, dmg: 24, r: 2.1, spd: 38, xp: 6, cost: 6 },
  stalker: { hp: 380, dmg: 20, r: 2.6, spd: 11, xp: 18, cost: 16 },
};

// ---------- legs ----------
export const LEGS = [
  { biome: 'pines',  len: 9000, name: ['Pinewood Mile', '솔숲 국도'], pool: ['hound', 'moth', 'crow'], late: ['ticker'], boss: 'hearse' },
  { biome: 'coast',  len: 9800, name: ['The Drowned Causeway', '물에 잠긴 둑길'], pool: ['hound', 'moth', 'crow', 'spitter'], late: ['rider', 'ticker'], boss: 'undertow' },
  { biome: 'city',   len: 10600, name: ['Dead Signal City', '신호 끊긴 도시'], pool: ['hound', 'rider', 'crow', 'ticker', 'spitter'], late: ['hollow'], boss: 'signal' },
  { biome: 'mesa',   len: 11400, name: ['Bonefield Mesa', '뼈의 황야'], pool: ['hound', 'ox', 'moth', 'rider', 'hollow'], late: ['stalker'], boss: 'giant' },
  { biome: 'dawn',   len: 12000, name: ['The Last Bridge', '마지막 다리'], pool: ['hound', 'crow', 'rider', 'ox', 'spitter', 'ticker', 'hollow'], late: ['stalker'], boss: 'night' },
];

export const BOSSES = {
  hearse:   { hp: 5000, r: 3.2, name: ['THE HEARSE', '영구차'], sub: ['It has an empty seat for you', '당신을 위한 빈자리가 있다'] },
  undertow: { hp: 18000, r: 3, name: ['THE UNDERTOW', '언더토우'], sub: ['The sea learned to run', '바다가 달리는 법을 배웠다'] },
  signal:   { hp: 50000, r: 3.6, name: ['THE SIGNAL', '시그널'], sub: ['Please do not adjust your set', '화면을 조정하지 마십시오'] },
  giant:    { hp: 95000, r: 4, name: ['OLD MILEPOST', '늙은 이정표'], sub: ['It has been walking since the first road', '첫 길이 생긴 날부터 걸어왔다'] },
  night:    { hp: 170000, r: 6, name: ['THE NIGHT', '밤'], sub: ['It has always been the Night', '처음부터 밤이었다'] },
};

// ---------- route modifiers, offered in pairs at rest stops ----------
export const ROUTES = {
  main:  { icon: 'route', name: ['Main Highway', '큰길'], desc: ['Nothing special. Which is special, tonight.', '특별할 것 없는 길. 오늘 밤엔 그게 특별하다.'] },
  swarm: { icon: 'bug', name: ['Infested Pass', '들끓는 고개'], desc: ['+45% enemies, each worth 15% more XP', '적 +45%, 마리당 경험치 +15%'], spawn: 1.45, xp: .15 },
  scrap: { icon: 'coins', name: ['Scrapyard Road', '폐차장 길'], desc: ['Double scrap, twice the traffic', '고철 두 배, 교통량 두 배'], scrap: 1, traffic: 2 },
  ramps: { icon: 'trending-up', name: ['Broken Overpass', '무너진 고가'], desc: ['Ramps everywhere, more nitro', '점프대 가득, 니트로 증가'], ramps: 3.2, nitro: .4 },
  fast:  { icon: 'chevrons-right', name: ['Downhill Run', '내리막길'], desc: ['+12% speed. The Night is faster too.', '속도 +12%. 밤도 더 빨라진다.'], speed: .12, night: 1.1 },
  elite: { icon: 'crown', name: ['King’s Road', '왕의 길'], desc: ['Three times the elites. Each drops a chest.', '정예 세 배. 각각 상자를 떨어뜨린다.'], elites: 3 },
  calm:  { icon: 'cloud-moon', name: ['Quiet Back Road', '조용한 뒷길'], desc: ['-30% enemies. Repairs turn up more often.', '적 -30%. 수리 부품이 훨씬 자주 나온다.'], spawn: .7, heals: 3 },
};

// ---------- garage upgrades ----------
export const GARAGE = {
  power:  { icon: 'swords', max: 5, cost: 60, name: ['Tuned Weapons', '무기 튜닝'], desc: ['+5% damage', '피해량 +5%'] },
  hull:   { icon: 'shield-half', max: 5, cost: 50, name: ['Steel Plating', '강철 장갑'], desc: ['+10 max HP', '최대 체력 +10'] },
  engine: { icon: 'gauge', max: 5, cost: 60, name: ['Engine Block', '엔진 블록'], desc: ['+2% top speed', '최고 속도 +2%'] },
  magnet: { icon: 'magnet', max: 3, cost: 50, name: ['Stronger Magnet', '강력 자석'], desc: ['+15% pickup radius', '획득 범위 +15%'] },
  greed:  { icon: 'coins', max: 4, cost: 70, name: ['Scrap Dealer', '고물상'], desc: ['+10% scrap & sparks', '고철·불씨 +10%'] },
  learn:  { icon: 'graduation-cap', max: 4, cost: 80, name: ['Road Atlas', '도로 지도책'], desc: ['+5% XP', '경험치 +5%'] },
  reroll: { icon: 'refresh-cw', max: 4, cost: 70, name: ['Second Opinion', '다시 생각하기'], desc: ['+1 reroll per run', '판당 다시 뽑기 +1'] },
  banish: { icon: 'ban', max: 3, cost: 80, name: ['Not Tonight', '오늘 밤은 사양'], desc: ['+1 banish per run', '판당 제외 +1'] },
  nitro:  { icon: 'fuel', max: 3, cost: 60, name: ['Nitro Line', '니트로 배관'], desc: ['+10% nitro gain', '니트로 획득 +10%'] },
  head:   { icon: 'milestone', max: 3, cost: 90, name: ['Head Start', '먼저 출발'], desc: ['The Night starts 60 m further back', '밤이 60m 더 뒤에서 출발'] },
  spare:  { icon: 'heart-pulse', max: 1, cost: 400, name: ['One More Mile', '1마일만 더'], desc: ['Revive once per run', '판당 1회 부활'] },
};
export const garageCost = (id, lvl) => Math.round(GARAGE[id].cost * (1 + lvl * 0.9));

// ---------- midnight levels: each adds to all previous ----------
export const MIDNIGHT = [
  ['The road as it was.', '원래의 길.'],
  ['Enemies have +15% HP.', '적 체력 +15%.'],
  ['More elites.', '정예 증가.'],
  ['The Night is 4% faster.', '밤이 4% 빨라진다.'],
  ['Enemies deal +20% damage.', '적 피해 +20%.'],
  ['+20% enemies.', '적 수 +20%.'],
  ['Repairs heal half as much.', '수리 효과 절반.'],
  ['Bosses attack faster.', '보스가 더 빨리 공격한다.'],
  ['Enemies have another +25% HP.', '적 체력 추가 +25%.'],
  ['Rest stops cost 40% more.', '휴게소 가격 +40%.'],
  ['The Night never tires.', '밤은 지치지 않는다.'],
];

// ---------- achievements (ids map 1:1 to Steam API names) ----------
export const ACHIEVEMENTS = {
  FIRST_KILL:   { icon: 'swords', name: ['Lights On', '라이트 켜'], desc: ['Destroy your first shade.', '첫 그림자를 처치한다.'] },
  BOSS_1:       { icon: 'skull', name: ['Return to Sender', '반송'], desc: ['Defeat The Hearse. Unlocks The Late Shift.', '영구차를 쓰러뜨린다. 심야 영구차 해금.'] },
  BOSS_2:       { icon: 'waves', name: ['High Tide', '만조'], desc: ['Defeat The Undertow.', '언더토우를 쓰러뜨린다.'] },
  BOSS_3:       { icon: 'tv', name: ['Off Air', '방송 종료'], desc: ['Defeat The Signal.', '시그널을 쓰러뜨린다.'] },
  BOSS_4:       { icon: 'milestone', name: ['End of the Line', '길의 끝'], desc: ['Defeat Old Milepost.', '늙은 이정표를 쓰러뜨린다.'] },
  DAWN:         { icon: 'sunrise', name: ['Dawnchaser', '새벽을 쫓는 자'], desc: ['Defeat the Night and see the sunrise.', '밤을 쓰러뜨리고 일출을 본다.'] },
  EVOLVE:       { icon: 'sparkles', name: ['Aftermarket', '애프터마켓'], desc: ['Evolve a weapon.', '무기를 진화시킨다.'] },
  EVOLVE_3:     { icon: 'gem', name: ['Fully Loaded', '풀옵션'], desc: ['Have 3 evolved weapons in one run.', '한 판에 진화 무기 3개를 보유한다.'] },
  KILL_1K:      { icon: 'flame', name: ['Rush Hour', '러시아워'], desc: ['1,000 kills in one run.', '한 판에 1,000마리 처치.'] },
  KILL_50K:     { icon: 'infinity', name: ['Long Haul', '장거리 운전'], desc: ['50,000 kills in total.', '누적 50,000마리 처치.'] },
  REDLINE:      { icon: 'gauge', name: ['Redline', '레드라인'], desc: ['Reach 400 km/h.', '시속 400km에 도달한다.'] },
  CLOSE_10:     { icon: 'wind', name: ['Paint Swap', '스치듯 안녕'], desc: ['10 close calls in a row without being hit.', '피격 없이 아슬아슬 회피 10연속.'] },
  STRIKE:       { icon: 'car-front', name: ['Seven-Ten Split', '스트라이크'], desc: ['Destroy 5 enemies with one launched car.', '날려보낸 차 한 대로 적 5마리 처치.'] },
  NIGHTMARE:    { icon: 'eye', name: ['It Saw You', '눈이 마주쳤다'], desc: ['Touch the Night and escape 250 m away.', '밤에 닿았다가 250m 밖으로 탈출한다.'] },
  AIR:          { icon: 'plane', name: ['Hang Time', '체공 시간'], desc: ['Kill 15 enemies in a single jump.', '한 번의 점프 중 15마리 처치.'] },
  RAM_100:      { icon: 'hammer', name: ['Right of Way', '통행 우선권'], desc: ['100 ram kills in one run.', '한 판에 100마리를 들이받아 처치.'] },
  RICH:         { icon: 'piggy-bank', name: ['Loose Change', '잔돈 부자'], desc: ['Hold 300 scrap.', '고철 300개를 보유한다.'] },
  NO_HIT:       { icon: 'shield-check', name: ['Not a Scratch', '흠집 하나 없이'], desc: ['Beat a boss without taking damage.', '피해 없이 보스를 쓰러뜨린다.'] },
  ALL_CARS:     { icon: 'warehouse', name: ['Full Garage', '꽉 찬 차고'], desc: ['Own every car.', '모든 차를 소유한다.'] },
  MID_5:        { icon: 'moon', name: ['Deeper Dark', '더 깊은 어둠'], desc: ['Win on Midnight 5.', '미드나이트 5에서 승리한다.'] },
  MID_10:       { icon: 'moon-star', name: ['Darkest Before', '가장 어두운 시간'], desc: ['Win on Midnight 10.', '미드나이트 10에서 승리한다.'] },
  ENDLESS:      { icon: 'sun', name: ['Chase the Sun', '태양을 쫓아서'], desc: ['Drive 80 km in one run.', '한 판에 80km를 달린다.'] },
  DAILY:        { icon: 'calendar', name: ['Commuter', '통근자'], desc: ['Finish a daily drive.', '오늘의 드라이브를 마친다.'] },
};
