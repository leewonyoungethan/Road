// All game content. Text is [Korean, English].
// Optic descriptions may use {a} {b}: they are filled from `v[level-1]`.

export const HEX = 3.7;            // distance between neighbouring buoys
export const OPTIC_R = 0.95;       // how close a beam must pass to be caught by an optic
export const ARENA = { a: 33, b: 21.5 }; // spawn ellipse
export const LAST_NIGHT = 15;
export const BENCH = 6;
export const MAX_LEVEL = 3;
export const MAX_ANCHORS = 16;

export const SLOTS = (() => {
  const s = [];
  for (let ring = 1; ring <= 3; ring++)
    for (let q = -ring; q <= ring; q++)
      for (let r = -ring; r <= ring; r++)
        if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === ring)
          s.push({ q, r, ring, x: HEX * (q + r / 2), z: HEX * (Math.sqrt(3) / 2) * r });
  s.forEach((a, i) => {
    a.i = i;
    a.near = [];
    s.forEach((b, j) => { if (i !== j && Math.hypot(a.x - b.x, a.z - b.z) < HEX * 1.05) a.near.push(j); });
    const ang = ((Math.atan2(a.z, a.x) * 180 / Math.PI) + 360) % 60;
    a.axis = ang < 1 || ang > 59;
  });
  return s;
})();

export const RARITY = ['common', 'uncommon', 'rare'];
export const COST = { common: 5, uncommon: 8, rare: 12 };
export const RELIC_COST = { common: 10, uncommon: 15, rare: 22 };

// rot: the player chooses the direction (12 steps of 30°)
export const OPTICS = {
  mirror: {
    r: 'common', rot: true, color: [0.75, 0.9, 1],
    name: ['거울', 'Mirror'],
    desc: ['빛을 정한 방향으로 꺾고 {a}% 강하게 만든다.', 'Turns the beam to the direction you set and makes it {a}% stronger.'],
    v: [{ a: 35 }, { a: 80 }, { a: 170 }],
  },
  lens: {
    r: 'common', color: [1, 0.92, 0.7],
    name: ['렌즈', 'Lens'],
    desc: ['통과하는 빛을 {a}% 강하게 만든다.', 'Light passing through becomes {a}% stronger.'],
    v: [{ a: 70 }, { a: 150 }, { a: 310 }],
  },
  prism: {
    r: 'common', color: [1, 0.6, 0.95],
    name: ['프리즘', 'Prism'],
    desc: ['빛을 세 갈래로 나눈다. 갈래마다 위력 {a}%.', 'Splits the beam into three, each at {a}% power.'],
    v: [{ a: 60 }, { a: 85 }, { a: 125 }],
  },
  wide: {
    r: 'common', color: [1, 0.85, 0.5],
    name: ['갓등', 'Floodlamp'],
    desc: ['빛의 폭을 {b}배로 넓히고 {a}% 강하게 만든다.', 'Makes the beam {b}x wider and {a}% stronger.'],
    v: [{ a: 20, b: 2.2 }, { a: 60, b: 2.7 }, { a: 140, b: 3.3 }],
  },
  ruby: {
    r: 'common', color: [1, 0.3, 0.18],
    name: ['홍옥', 'Ruby'],
    desc: ['빛이 {a}% 강해지고, 닿은 적을 3초간 불태운다 (초당 피해의 {b}%).', 'Beam is {a}% stronger and sets foes ablaze for 3s ({b}% of its damage per second).'],
    v: [{ a: 25, b: 40 }, { a: 60, b: 65 }, { a: 130, b: 100 }],
  },
  sapphire: {
    r: 'common', color: [0.3, 0.6, 1],
    name: ['청옥', 'Sapphire'],
    desc: ['빛이 {a}% 강해지고, 닿은 적을 {b}% 느리게 한다.', 'Beam is {a}% stronger and slows foes by {b}%.'],
    v: [{ a: 25, b: 35 }, { a: 60, b: 45 }, { a: 130, b: 55 }],
  },
  bell: {
    r: 'common', color: [1, 0.78, 0.35],
    name: ['종 부표', 'Bell Buoy'],
    desc: ['빛을 받는 동안 0.8초마다 울려 주변에 빛 위력 {a}%의 충격을 준다.', 'While lit, tolls every 0.8s, hitting everything nearby for {a}% of the beam.'],
    v: [{ a: 130 }, { a: 230 }, { a: 420 }],
  },
  splitter: {
    r: 'uncommon', rot: true, color: [0.8, 1, 0.95],
    name: ['반거울', 'Half-Mirror'],
    desc: ['빛을 그대로 통과시키면서 정한 방향으로도 보낸다. 각각 위력 {a}%.', 'Lets the beam through and also sends a copy where you point it, each at {a}% power.'],
    v: [{ a: 90 }, { a: 120 }, { a: 170 }],
  },
  topaz: {
    r: 'uncommon', color: [1, 0.95, 0.35],
    name: ['황옥', 'Topaz'],
    desc: ['빛이 {a}% 강해지고, 닿은 적에게서 번개가 근처 {b}마리로 튄다.', 'Beam is {a}% stronger and arcs lightning to {b} nearby foes.'],
    v: [{ a: 25, b: 2 }, { a: 60, b: 3 }, { a: 130, b: 5 }],
  },
  emerald: {
    r: 'uncommon', color: [0.25, 1, 0.55],
    name: ['취옥', 'Emerald'],
    desc: ['빛이 {a}% 강해지고, 닿은 적이 받는 피해가 점점 늘어난다 (최대 {b}%).', 'Beam is {a}% stronger; foes it touches take more and more damage (up to {b}%).'],
    v: [{ a: 25, b: 50 }, { a: 60, b: 90 }, { a: 130, b: 160 }],
  },
  seeker: {
    r: 'uncommon', color: [1, 0.5, 0.35],
    name: ['쫓는 눈', 'Seeking Eye'],
    desc: ['빛을 가장 가까운 적에게 저절로 꺾고 {a}% 강하게 만든다.', 'Bends the beam to the nearest foe by itself and makes it {a}% stronger.'],
    v: [{ a: 15 }, { a: 60 }, { a: 140 }],
  },
  ember: {
    r: 'uncommon', color: [1, 0.65, 0.3],
    name: ['여운등', 'Afterglow'],
    desc: ['빛이 떠난 뒤에도 {b}초 동안 같은 빛을 위력 {a}%로 계속 내보낸다.', 'After you look away, keeps shining the same beam for {b}s at {a}% power.'],
    v: [{ a: 90, b: 2.5 }, { a: 130, b: 4 }, { a: 190, b: 6 }],
  },
  orb: {
    r: 'uncommon', color: [0.7, 0.75, 1],
    name: ['수정구', 'Crystal Orb'],
    desc: ['빛을 여섯 방향으로 흩뿌린다. 갈래마다 위력 {a}%.', 'Scatters the beam in six directions, each at {a}% power.'],
    v: [{ a: 42 }, { a: 62 }, { a: 95 }],
  },
  vortex: {
    r: 'uncommon', color: [0.5, 0.45, 1],
    name: ['소용돌이', 'Whirlpool'],
    desc: ['빛을 받으면 주변 적을 끌어당기고, 통과한 빛은 {a}% 강해진다.', 'While lit, drags nearby foes toward it. Light passing through is {a}% stronger.'],
    v: [{ a: 30, b: 1 }, { a: 70, b: 1.4 }, { a: 150, b: 1.9 }],
  },
  storm: {
    r: 'rare', color: [0.65, 0.85, 1],
    name: ['번개병', 'Storm Jar'],
    desc: ['빛을 받으면 1초마다 무작위 적 {b}마리에게 빛 위력 {a}%의 벼락을 내린다.', 'While lit, strikes {b} random foes every second for {a}% of the beam.'],
    v: [{ a: 170, b: 3 }, { a: 260, b: 4 }, { a: 400, b: 6 }],
  },
  sun: {
    r: 'rare', color: [1, 0.8, 0.3],
    name: ['태양석', 'Sunstone'],
    desc: ['통과하는 빛의 최종 위력을 {a}배로 만든다.', 'Multiplies the final power of light passing through by {a}.'],
    v: [{ a: 1.6 }, { a: 2.1 }, { a: 3 }],
  },
  gate: {
    r: 'rare', color: [0.75, 0.45, 1],
    name: ['빛의 문', 'Light Gate'],
    desc: ['들어온 빛이 다른 모든 문에서도 나온다. 위력 {a}%. 문이 하나뿐이면 그냥 강해진다.', 'Light that enters also leaves every other Gate at {a}% power. A lone Gate just strengthens it.'],
    v: [{ a: 115 }, { a: 150 }, { a: 210 }],
  },
  kaleido: {
    r: 'rare', color: [1, 0.55, 0.8],
    name: ['만화경', 'Kaleidoscope'],
    desc: ['빛을 일곱 갈래의 부채꼴로 펼친다. 갈래마다 위력 {a}%.', 'Fans the beam into seven rays, each at {a}% power.'],
    v: [{ a: 55 }, { a: 80 }, { a: 120 }],
  },
  crown: {
    r: 'rare', color: [1, 0.85, 0.4],
    name: ['왕관석', 'Crownstone'],
    desc: ['이웃한 모든 장치의 위력을 {a}% 높인다. 빛은 그냥 지나간다.', 'Neighbouring optics are {a}% more powerful. Light passes through untouched.'],
    v: [{ a: 30 }, { a: 50 }, { a: 85 }],
  },
};

// Relics. `s` adds to run stats, everything else is a flag checked in sim.js.
export const RELICS = {
  polish:   { r: 'common', icon: 'star', s: { power: 0.18 }, name: ['광택 헝겊', 'Polishing Cloth'], desc: ['빛의 위력 +18%.', 'Beam power +18%.'] },
  wick:     { r: 'common', icon: 'flame', s: { width: 0.3 }, name: ['굵은 심지', 'Thick Wick'], desc: ['빛의 폭 +30%.', 'Beam width +30%.'] },
  oilcan:   { r: 'common', icon: 'drop', s: { oil: 0.6 }, name: ['고래기름', 'Whale Oil'], desc: ['등유 최대치와 회복 속도 +60%.', 'Oil capacity and recovery +60%.'] },
  gear:     { r: 'common', icon: 'gear', s: { focus: 0.7 }, name: ['황동 톱니', 'Brass Gear'], desc: ['집중할 때 위력이 70%p 더 오른다.', 'Focus adds a further 70% power.'] },
  ward:     { r: 'common', icon: 'shield', s: { hp: 30 }, name: ['소금 부적', 'Salt Ward'], desc: ['최대 내구도 +30, 즉시 30 회복.', 'Max health +30 and heal 30 now.'] },
  chart:    { r: 'common', icon: 'wave', s: { slow: 0.08 }, name: ['조석표', 'Tide Chart'], desc: ['모든 적이 8% 느려진다.', 'All foes move 8% slower.'] },
  diver:    { r: 'common', icon: 'pearl', s: { income: 4 }, name: ['해녀의 망사리', "Diver's Net"], desc: ['새벽마다 진주 +4.', '+4 pearls every dawn.'] },
  jar:      { r: 'common', icon: 'jar', s: { interest: 4 }, name: ['저금 항아리', 'Savings Jar'], desc: ['이자 한도 +4 (진주 10개당 1개).', 'Interest cap +4 (1 per 10 pearls held).'] },
  gull:     { r: 'common', icon: 'bird', name: ['갈매기 친구', 'Loyal Gull'], desc: ['갈매기가 1초마다 가까운 적을 기본 위력 200%로 쫀다.', 'A gull pecks a nearby foe every second for 200% base power.'] },
  coin:     { r: 'common', icon: 'coin', name: ['행운의 동전', 'Lucky Coin'], desc: ['새벽마다 새로고침 2번 무료.', 'Two free rerolls every dawn.'] },
  flags:    { r: 'common', icon: 'flag', name: ['신호 깃발', 'Signal Flags'], desc: ['배가 60% 빠르고, 구조하면 진주 +6.', 'Ships sail 60% faster and pay +6 pearls.'] },
  tinder:   { r: 'common', icon: 'flame', name: ['부싯깃', 'Tinderbox'], desc: ['불타는 피해 +80%.', 'Burn damage +80%.'] },
  ice:      { r: 'common', icon: 'snow', name: ['빙산 조각', 'Iceberg Shard'], desc: ['느려진 적이 받는 피해 +25%.', 'Slowed foes take +25% damage.'] },
  spyglass: { r: 'common', icon: 'eye', name: ['망원경', 'Spyglass'], desc: ['멀리 있는 적에게 주는 피해 +35%.', 'Distant foes take +35% damage.'] },
  harpoon:  { r: 'common', icon: 'hook', name: ['낡은 작살', 'Old Harpoon'], desc: ['등대 가까이 온 적에게 주는 피해 +45%.', 'Foes close to the lighthouse take +45% damage.'] },
  glove:    { r: 'common', icon: 'gear', s: { mirror: 0.5 }, name: ['유리공 장갑', "Glazier's Gloves"], desc: ['거울과 반거울의 위력 +50%.', 'Mirrors and Half-Mirrors are 50% more powerful.'] },

  fork:     { r: 'uncommon', icon: 'wave', s: { hop: 0.12 }, name: ['소리굽쇠', 'Tuning Fork'], desc: ['빛이 장치를 거칠 때마다 위력 +12% (누적).', 'Each optic a beam passes adds 12% power, compounding.'] },
  converge: { r: 'uncommon', icon: 'star', name: ['교차점', 'Crossing Point'], desc: ['여러 빛이 겹치면 추가 빛 하나당 피해 +15%.', 'Foes hit by several beams take +15% per extra beam.'] },
  blackp:   { r: 'uncommon', icon: 'pearl', s: { direct: 0.9 }, name: ['흑진주', 'Black Pearl'], desc: ['아무 장치도 거치지 않은 빛의 위력 +90%.', 'Light that has touched no optic is 90% stronger.'] },
  tooth:    { r: 'uncommon', icon: 'hook', name: ['상어 이빨', 'Shark Tooth'], desc: ['체력 15% 아래의 적은 즉사 (우두머리 제외).', 'Foes under 15% health die at once (not bosses).'] },
  glass:    { r: 'uncommon', icon: 'bolt', name: ['폭풍 유리', 'Storm Glass'], desc: ['적이 죽을 때 15% 확률로 근처에 벼락.', 'Kills have a 15% chance to call lightning nearby.'] },
  candle:   { r: 'uncommon', icon: 'flame', name: ['마지막 촛불', 'Last Candle'], desc: ['내구도가 절반 아래면 위력 +70%.', 'Below half health, beam power +70%.'] },
  compass:  { r: 'uncommon', icon: 'compass', name: ['나침반', 'Compass Rose'], desc: ['등대에서 곧게 뻗은 여섯 축 위의 장치 위력 +30%.', 'Optics on the six straight lines from the lighthouse are 30% more powerful.'] },
  lonely:   { r: 'uncommon', icon: 'eye', name: ['외딴섬', 'Lonely Isle'], desc: ['이웃이 없는 장치 위력 +40%.', 'Optics with no neighbour are 40% more powerful.'] },
  choir:    { r: 'uncommon', icon: 'bell', name: ['합창단', 'Choir'], desc: ['이웃이 셋 이상인 장치 위력 +45%.', 'Optics with three or more neighbours are 45% more powerful.'] },
  comb:     { r: 'uncommon', icon: 'heart', name: ['인어의 빗', "Mermaid's Comb"], desc: ['20마리를 처치할 때마다 내구도 2 회복.', 'Heal 2 for every 20 kills.'] },
  map:      { r: 'uncommon', icon: 'compass', name: ['보물 지도', 'Treasure Map'], desc: ['유물을 고를 때 선택지 +1.', 'One more choice whenever you pick a relic.'] },
  chain:    { r: 'uncommon', icon: 'anchor', s: { anchor: 2 }, name: ['무거운 닻줄', 'Anchor Chain'], desc: ['장치를 2개 더 띄울 수 있다.', 'Float two more optics.'] },
  monocle:  { r: 'uncommon', icon: 'eye', name: ['수집가의 외알안경', "Collector's Monocle"], desc: ['떠 있는 장치 종류마다 위력 +7%.', '+7% power for each different optic afloat.'] },
  keg:      { r: 'uncommon', icon: 'flame', name: ['화약통', 'Powder Keg'], desc: ['불타던 적은 죽을 때 폭발한다.', 'Burning foes explode when they die.'] },
  shatter:  { r: 'uncommon', icon: 'snow', name: ['서리 심장', 'Frost Heart'], desc: ['느려진 적은 죽을 때 얼음 파편 6개를 쏜다.', 'Slowed foes burst into six ice shards when they die.'] },
  echo:     { r: 'uncommon', icon: 'bell', s: { flareCd: 0.35 }, name: ['메아리 소라', 'Echo Shell'], desc: ['섬광 대기시간 -35%.', 'Flare recharges 35% faster.'] },
  bellow:   { r: 'uncommon', icon: 'drop', name: ['풀무', 'Bellows'], desc: ['적을 처치하면 등유 3 회복.', 'Each kill restores 3 oil.'] },
  brass:    { r: 'uncommon', icon: 'shield', name: ['따개비 갑옷', 'Barnacle Plate'], desc: ['장치가 고장 나지 않고, 등대가 받는 피해 -1.', 'Optics cannot be knocked out. The lighthouse takes 1 less damage per hit.'] },

  hall:     { r: 'rare', icon: 'star', name: ['거울의 방', 'Hall of Mirrors'], desc: ['빛이 같은 장치를 두 번까지 거칠 수 있다.', 'Beams may pass the same optic twice.'] },
  second:   { r: 'rare', icon: 'flame', name: ['두 번째 태양', 'Second Sun'], desc: ['반대편으로도 위력 70%의 빛을 쏜다.', 'Also shine a 70% beam out the back.'] },
  eclipse:  { r: 'rare', icon: 'moon', s: { mult: 0.7 }, name: ['일식 반지', 'Eclipse Ring'], desc: ['최종 위력 +70%. 최대 내구도가 절반이 된다.', 'Final power +70%. Max health is halved.'] },
  scales:   { r: 'rare', icon: 'pearl', name: ['황금 저울', 'Golden Scales'], desc: ['가진 진주 1개당 위력 +1.5% (최대 +90%).', '+1.5% power per pearl held (up to +90%).'] },
  levscale: { r: 'rare', icon: 'shield', name: ['용의 비늘', 'Dragon Scale'], desc: ['정예와 우두머리에게 주는 피해 +50%.', 'Elites and bosses take +50% damage.'] },
  sand:     { r: 'rare', icon: 'jar', name: ['멈춘 모래시계', 'Stopped Hourglass'], desc: ['섬광을 쓰면 4초 동안 모든 적이 거의 멈춘다.', 'After a flare, all foes nearly stop for 4s.'] },
  feather:  { r: 'rare', icon: 'bird', name: ['불사조 깃', 'Phoenix Feather'], desc: ['무너질 때 한 번, 절반의 내구도로 되살아난다.', 'Once, rise again at half health instead of falling.'] },
  midas:    { r: 'rare', icon: 'coin', name: ['가라앉은 왕관', 'Sunken Crown'], desc: ['적이 진주를 떨어뜨릴 확률 2배.', 'Foes are twice as likely to drop a pearl.'] },
  worms:    { r: 'rare', icon: 'eye', name: ['야광충', 'Sea Sparkle'], desc: ['꺼진 장치도 가까운 적에게 위력 30%의 빛을 쏜다.', 'Unlit optics shine a 30% beam at the nearest foe by themselves.'] },
  sunheart: { r: 'rare', icon: 'heart', name: ['태양의 심장', 'Heart of the Sun'], desc: ['한 밤 동안 처치한 적 1마리당 위력 +1% (최대 +100%).', '+1% power per kill this night (up to +100%).'] },
};

export const ENEMIES = {
  minnow:  { hp: 15, spd: 3.1, r: 0.5, dmg: 2, cost: 1, from: 1, group: [5, 8], name: ['그림자 치어', 'Shade Fry'], desc: ['떼로 몰려온다. 넓은 빛에 약하다.', 'Comes in schools. Weak to wide light.'] },
  eel:     { hp: 55, spd: 2.4, r: 0.65, dmg: 5, cost: 4, from: 2, group: [2, 4], name: ['먹장어', 'Ink Eel'], desc: ['구불구불 헤엄쳐 겨누기 어렵다.', 'Weaves as it swims, hard to hold in the beam.'] },
  jelly:   { hp: 75, spd: 1.35, r: 0.95, dmg: 6, cost: 5, from: 3, group: [2, 3], name: ['등롱 해파리', 'Lantern Jelly'], desc: ['죽으면 새끼 셋으로 갈라진다.', 'Splits into three young when it dies.'] },
  jellet:  { hp: 16, spd: 2.2, r: 0.5, dmg: 2, cost: 0, from: 99, group: [1, 1], name: ['새끼 해파리', 'Jellet'], desc: ['갓 갈라져 나온 새끼.', 'Freshly split and hungry.'] },
  crab:    { hp: 120, spd: 1.5, r: 1.0, dmg: 9, cost: 8, from: 4, group: [1, 2], armor: 5, name: ['갑주게', 'Plate Crab'], desc: ['약한 빛은 껍데기가 튕겨낸다. 장치를 찾아가 고장 낸다.', 'Its shell shrugs off weak beams. Hunts your optics and knocks them out.'] },
  ray:     { hp: 72, spd: 4.4, r: 0.95, dmg: 6, cost: 7, from: 5, group: [1, 3], name: ['밤가오리', 'Night Ray'], desc: ['빠르게 맴돌다 갑자기 달려든다.', 'Circles fast, then dives without warning.'] },
  angler:  { hp: 185, spd: 1.3, r: 1.25, dmg: 11, cost: 13, from: 6, group: [1, 1], name: ['초롱아귀', 'Dread Angler'], desc: ['가까워지면 무섭게 돌진한다.', 'Lunges once it is close.'] },
  squid:   { hp: 105, spd: 2.0, r: 0.9, dmg: 6, cost: 11, from: 7, group: [1, 2], name: ['먹물오징어', 'Gloom Squid'], desc: ['먹물을 뿌려 그 안의 적이 받는 피해를 절반으로 줄인다.', 'Spreads ink. Foes inside take half damage.'] },
  worm:    { hp: 85, spd: 2.7, r: 0.8, dmg: 6, cost: 9, from: 8, group: [2, 3], name: ['심연충', 'Abyss Worm'], desc: ['물 밑으로 다가와 등대 가까이에서 솟아오른다.', 'Swims beneath the light and surfaces near the lighthouse.'] },
  turtle:  { hp: 360, spd: 1.05, r: 1.5, dmg: 14, cost: 15, from: 9, group: [1, 1], name: ['바위거북', 'Reefback'], desc: ['빛을 몸으로 막아 뒤따르는 적을 지킨다.', 'Blocks light with its body, shielding whatever follows.'] },
  siren:   { hp: 190, spd: 1.8, r: 0.8, dmg: 10, cost: 15, from: 11, group: [1, 1], name: ['세이렌', 'Siren'], desc: ['노래로 등대의 빛을 제 쪽으로 끌어당긴다. 비추면 멈춘다.', 'Her song drags your beam toward her. Light silences her.'] },
  ghost:   { hp: 460, spd: 1.5, r: 1.5, dmg: 18, cost: 20, from: 12, group: [1, 1], name: ['유령선', 'Ghost Ship'], desc: ['멀리서 도깨비불을 쏜다. 불덩이는 빛으로 떨어뜨릴 수 있다.', 'Fires wisps from afar. Your light can burn them down.'] },
  wisp:    { hp: 10, spd: 4.6, r: 0.5, dmg: 5, cost: 0, from: 99, group: [1, 1], name: ['도깨비불', 'Wisp'], desc: ['유령선의 포탄.', 'Shot from a Ghost Ship.'] },
  tentacle:{ hp: 70, spd: 0, r: 0.95, dmg: 5, cost: 0, from: 99, group: [1, 1], name: ['크라켄의 팔', 'Kraken Arm'], desc: ['솟아오른 뒤 7초 안에 베지 않으면 내려친다.', 'Slams down unless cut within 7 seconds.'] },
  kraken:  { hp: 1900, spd: 0.9, r: 2.6, dmg: 30, cost: 0, from: 99, group: [1, 1], boss: true, name: ['크라켄', 'The Kraken'], desc: ['팔을 베면 본체도 크게 다친다.', 'Cutting an arm wounds the body too.'] },
  leviathan:{ hp: 9000, spd: 5.2, r: 1.9, dmg: 24, cost: 0, from: 99, group: [1, 1], boss: true, name: ['레비아탄', 'Leviathan'], desc: ['바다를 휘감으며 조여 온다. 머리가 약점이다.', 'Coils around the sea, ever tighter. The head is its weak point.'] },
  eye:     { hp: 60000, spd: 1.2, r: 2.9, dmg: 16, cost: 0, from: 99, group: [1, 1], boss: true, name: ['심연의 눈', 'The Abyssal Eye'], desc: ['눈을 감으면 빛이 통하지 않는다. 떴을 때 쏟아부어라.', 'Light cannot reach it while shut. Pour everything in when it opens.'] },
};

export const OMENS = {
  calm:   { icon: 'moon', name: ['고요한 밤', 'Still Night'], bad: ['평범한 밤이다.', 'An ordinary night.'], good: ['추가 보상 없음', 'No extra reward'] },
  fog:    { icon: 'wave', pearls: 8, name: ['짙은 안개', 'Thick Fog'], bad: ['빛이 닿는 거리 -35%', 'Beams reach 35% less far'], good: ['진주 +8', '+8 pearls'] },
  swarm:  { icon: 'pearl', pearls: 9, name: ['검은 조류', 'Black Tide'], bad: ['적이 60% 많고 20% 약하다', '60% more foes, 20% weaker'], good: ['진주 +9', '+9 pearls'] },
  giants: { icon: 'shield', pearls: 9, name: ['거인의 밤', 'Night of Giants'], bad: ['적이 적지만 크고 2배 튼튼하다', 'Fewer foes, but huge and twice as tough'], good: ['진주 +9', '+9 pearls'] },
  blood:  { icon: 'drop', relic: 1, name: ['붉은 달', 'Blood Moon'], bad: ['적이 30% 빠르고 20% 튼튼하다', 'Foes are 30% faster and 20% tougher'], good: ['유물 1개 선택', 'Choose a relic'] },
  convoy: { icon: 'flag', ships: 2, name: ['피난 선단', 'Refugee Convoy'], bad: ['적이 25% 많다', '25% more foes'], good: ['배 2척이 더 온다', 'Two more ships arrive'] },
  storm:  { icon: 'bolt', pearls: 11, name: ['뇌우', 'Thunderstorm'], bad: ['7초마다 벼락이 장치 하나를 고장 낸다', 'Every 7s lightning knocks out an optic'], good: ['진주 +11', '+11 pearls'] },
  dry:    { icon: 'flame', pearls: 7, name: ['메마른 등유', 'Dry Lamp'], bad: ['집중을 쓸 수 없다', 'Focus is unavailable'], good: ['진주 +7', '+7 pearls'] },
  hunt:   { icon: 'hook', relic: 1, name: ['포식자의 밤', "Predators' Night"], bad: ['정예 2마리가 더 나타난다', 'Two extra elites appear'], good: ['유물 1개 선택', 'Choose a relic'] },
};

export const KEEPERS = {
  haru: {
    name: ['등대지기 하루', 'Haru, the Keeper'], start: [['mirror', 1]], look: [0.95, 0.75, 0.35],
    desc: ['기본에 충실한 등대지기. 집중할 때 위력이 50%p 더 오른다.', 'Steady hands. Focus adds a further 50% power.'],
    s: { focus: 0.5 },
  },
  glass: {
    name: ['유리공 리라', 'Lyra, the Glassblower'], start: [['prism', 2]], look: [1, 0.55, 0.85],
    desc: ['프리즘·수정구·만화경의 위력 +30%. 직접 쏘는 빛은 20% 약하다.', 'Prisms, Orbs and Kaleidoscopes are 30% more powerful. Her direct light is 20% weaker.'],
    s: { split: 0.3, direct: -0.2 }, unlock: ['첫 우두머리를 쓰러뜨리기', 'Defeat your first boss'], need: 'boss1',
  },
  merchant: {
    name: ['밀수꾼 도윤', 'Doyun, the Smuggler'], start: [['lens', 1]], look: [0.45, 0.9, 0.6],
    desc: ['진주 12개로 시작하고 밤마다 배가 1척 더 온다. 최대 내구도 65, 빛의 위력 -15%.', 'Starts with 12 pearls and one more ship each night. Max health 65, 15% less power.'],
    s: { hp: -35, mult: -0.15 }, pearls: 12, unlock: ['한 판에서 배 5척 구조하기', 'Rescue 5 ships in one run'], need: 'ships5',
  },
  storm: {
    name: ['폭풍술사 이네스', 'Ines, the Stormcaller'], start: [['topaz', 1]], look: [0.55, 0.8, 1],
    desc: ['섬광 대기시간 -50%, 섬광이 적 8마리에게 벼락을 내린다. 빛의 위력 +25%, 등유 -40%.', 'Flare recharges 50% faster and strikes 8 foes with lightning. 25% more power, 40% less oil.'],
    s: { flareCd: 0.5, oil: -0.4, mult: 0.25 }, unlock: ['10번째 밤 넘기기', 'Survive night 10'], need: 'night10',
  },
  twins: {
    name: ['쌍둥이 봄과 가을', 'Bom and Gaeul, the Twins'], start: [['splitter', 1]], look: [1, 0.6, 0.4],
    desc: ['빛을 앞뒤로 쏜다. 각각 위력 70%.', 'Shines two opposite beams, each at 70% power.'],
    s: {}, unlock: ['15번째 밤을 넘겨 승리하기', 'Win a run'], need: 'win',
  },
  automaton: {
    name: ['자동인형 7호', 'Clockwork No. 7'], start: [['ember', 1]], look: [0.8, 0.85, 0.9],
    desc: ['빛이 스스로 돈다. 클릭하면 방향이 바뀐다. 위력 +125%, 집중 불가.', 'The beam turns by itself; click to reverse. Power +125%, no Focus.'],
    s: { mult: 1.25 }, unlock: ['조류 3단계에서 승리하기', 'Win at Tide 3'], need: 'tide3',
  },
};

// Tide levels are cumulative.
export const TIDES = [
  ['기본 난이도', 'The standard sea'],
  ['적 체력 +10%', 'Foes have 10% more health'],
  ['새벽 수입 -2', 'Two fewer pearls each dawn'],
  ['적 속도 +6%', 'Foes are 6% faster'],
  ['정예가 더 자주 나타난다', 'Elites appear more often'],
  ['최대 내구도 -20', 'Max health -20'],
  ['적 체력 +8%', 'Foes have 8% more health'],
  ['우두머리 체력 +15%', 'Bosses have 15% more health'],
  ['상점 가격 +1', 'Everything costs 1 more'],
  ['적 수 +10%', '10% more foes'],
  ['적 체력과 속도 +5%', 'Foes gain 5% health and speed'],
];

// Keeper's log: level n unlocks LOG[n-1]
export const START_OPTICS = ['mirror', 'lens', 'prism', 'wide', 'ruby', 'sapphire', 'bell', 'splitter', 'topaz', 'seeker', 'sun'];
export const LOG = [
  ['o', 'ember'], ['r', 'converge'], ['o', 'orb'], ['r', 'keg'], ['o', 'emerald'], ['r', 'shatter'], ['o', 'storm'],
  ['r', 'choir'], ['o', 'vortex'], ['r', 'sand'], ['o', 'kaleido'], ['r', 'scales'], ['o', 'crown'], ['r', 'worms'],
  ['o', 'gate'], ['r', 'hall'], ['r', 'sunheart'], ['r', 'eclipse'],
];
export const logNeed = (lv) => 60 + lv * 35;

export const ACHIEVEMENTS = {
  first_dawn:  { name: ['첫 새벽', 'First Dawn'], desc: ['첫 번째 밤을 넘긴다', 'Survive your first night'] },
  kraken:      { name: ['여덟 팔을 꺾다', 'Disarmed'], desc: ['크라켄을 쓰러뜨린다', 'Defeat the Kraken'] },
  leviathan:   { name: ['똬리를 풀다', 'Uncoiled'], desc: ['레비아탄을 쓰러뜨린다', 'Defeat Leviathan'] },
  eye:         { name: ['감기지 않는 빛', 'Unblinking'], desc: ['심연의 눈을 쓰러뜨린다', 'Defeat the Abyssal Eye'] },
  ship1:       { name: ['항구의 빛', 'Safe Harbour'], desc: ['배를 1척 구조한다', 'Rescue a ship'] },
  ship50:      { name: ['모두의 등대', "Everyone's Light"], desc: ['배를 총 50척 구조한다', 'Rescue 50 ships in total'] },
  level3:      { name: ['명장의 솜씨', 'Masterwork'], desc: ['장치를 3단계로 올린다', 'Raise an optic to level 3'] },
  segs40:      { name: ['빛의 그물', 'Web of Light'], desc: ['빛줄기 40개를 동시에 만든다', 'Have 40 beams at once'] },
  chain8:      { name: ['여덟 번의 굴절', 'Eight Bends'], desc: ['빛 하나가 장치 8개를 거치게 한다', 'Pass one beam through 8 optics'] },
  dps5k:       { name: ['작은 태양', 'A Small Sun'], desc: ['초당 피해 5,000을 낸다', 'Deal 5,000 damage per second'] },
  dps50k:      { name: ['두 번째 태양', 'A Second Sun'], desc: ['초당 피해 50,000을 낸다', 'Deal 50,000 damage per second'] },
  flawless:    { name: ['무결한 등대', 'Spotless'], desc: ['우두머리의 밤을 피해 없이 넘긴다', 'Survive a boss night unharmed'] },
  rich:        { name: ['진주왕', 'Pearl Hoarder'], desc: ['진주 100개를 모은다', 'Hold 100 pearls'] },
  relic12:     { name: ['박물관', 'Museum'], desc: ['한 판에 유물 12개를 모은다', 'Hold 12 relics in one run'] },
  noflare:     { name: ['조용한 빛', 'Quiet Light'], desc: ['섬광 없이 승리한다', 'Win without using a flare'] },
  three:       { name: ['적을수록 좋다', 'Less Is More'], desc: ['장치 4개 이하로 승리한다', 'Win with 4 or fewer optics afloat'] },
  kills1k:     { name: ['천 개의 그림자', 'A Thousand Shadows'], desc: ['적을 총 1,000마리 처치한다', 'Defeat 1,000 foes in total'] },
  kills20k:    { name: ['바다를 비우다', 'Empty Sea'], desc: ['적을 총 20,000마리 처치한다', 'Defeat 20,000 foes in total'] },
  endless20:   { name: ['끝나지 않는 밤', 'Endless Night'], desc: ['20번째 밤을 넘긴다', 'Survive night 20'] },
  endless30:   { name: ['새벽은 오지 않는다', 'No Dawn'], desc: ['30번째 밤을 넘긴다', 'Survive night 30'] },
  tide5:       { name: ['거친 바다', 'Rough Seas'], desc: ['조류 5단계에서 승리한다', 'Win at Tide 5'] },
  tide10:      { name: ['대해일', 'The Great Wave'], desc: ['조류 10단계에서 승리한다', 'Win at Tide 10'] },
  allkeepers:  { name: ['등대지기 연맹', 'The Order of Keepers'], desc: ['모든 등대지기로 승리한다', 'Win with every keeper'] },
  fulllog:     { name: ['가득 찬 일지', 'A Full Logbook'], desc: ['일지를 모두 채운다', 'Complete the logbook'] },
};
