// All tunable content. Text pairs are [Korean, English].
const pct = (a, l) => a[Math.min(l, a.length) - 1];
const S = (id, c, r, n, v, d) => ({ id, c, r, n, v, max: v ? v[0].length : 1, d: l => d(...(v || []).map(a => pct(a, l))) });
// r: 0 common, 1 rare, 2 legendary, 3 duo
export const SKILLS = [
  S('ember', 'red', 0, ['불씨', 'Ember'], [[60, 110, 160]], a => [`획에 맞은 적이 3초간 불타 공격력의 ${a}% 피해를 입습니다.`, `Stroke hits ignite enemies for ${a}% damage over 3s.`]),
  S('wildfire', 'red', 0, ['들불', 'Wildfire'], [[2, 2.7, 3.4]], a => [`획이 지나간 자리에 ${a}초간 불길이 남습니다.`, `Your stroke leaves a trail of fire for ${a}s.`]),
  S('cracker', 'red', 0, ['폭죽', 'Firecracker'], [[90, 140, 190]], a => [`불타는 적이 쓰러지면 폭발해 ${a}% 피해를 줍니다.`, `Burning enemies explode on death for ${a}% damage.`]),
  S('dancheong', 'red', 1, ['단청', 'Dancheong'], [[25, 45, 65]], a => [`불타는 적에게 주는 피해 +${a}%.`, `+${a}% damage to burning enemies.`]),
  S('beacon', 'red', 1, ['봉화', 'Beacon'], [[50, 85, 120]], a => [`봉인 피해 +${a}%. 봉인된 적은 모두 불타오릅니다.`, `Seals deal +${a}% damage and ignite everything inside.`]),
  S('phoenix', 'red', 2, ['주작', 'Vermilion Bird'], null, () => ['쓰러질 때 체력 3으로 되살아나며 불바다를 일으킵니다. 장마다 한 번.', 'Once per chapter, revive with 3 health in a storm of fire.']),
  S('thunder', 'blue', 0, ['벼락', 'Thunderclap'], [[90, 140, 190]], a => [`한 획에 3번째 적중마다 벼락이 떨어져 ${a}% 피해를 줍니다.`, `Every 3rd hit in a stroke calls lightning for ${a}% damage.`]),
  S('chain', 'blue', 0, ['연쇄', 'Chain'], [[1, 2, 3]], a => [`벼락이 주변 적 ${a}명에게 더 튑니다. 획의 첫 적중도 벼락을 부릅니다.`, `Lightning jumps to ${a} more enemies. The first hit of a stroke also calls it.`]),
  S('static', 'blue', 1, ['감전', 'Static'], [[20, 35, 50]], a => [`벼락에 맞은 적은 잠시 기절하고 3초간 피해를 ${a}% 더 받습니다.`, `Lightning stuns briefly and makes enemies take +${a}% damage for 3s.`]),
  S('tailwind', 'blue', 0, ['순풍', 'Tailwind'], [[25, 40, 55]], a => [`획을 그은 뒤 2초간 이동 속도 +${a}%, 먹 회복 +${a * 2}%.`, `For 2s after a stroke: +${a}% speed, +${a * 2}% ink recovery.`]),
  S('storm', 'blue', 1, ['먹구름', 'Storm Cloud'], [[3, 4, 5]], a => [`봉인한 자리에 ${a}초간 번개를 내리는 먹구름이 생깁니다.`, `Seals leave a storm cloud that strikes for ${a}s.`]),
  S('dragon', 'blue', 2, ['청룡', 'Azure Dragon'], null, () => ['한 획으로 5번 이상 적중하면 청룡이 그 획을 따라 날며 220% 피해를 줍니다.', 'Strokes with 5+ hits summon a dragon that flies the same path for 220% damage.']),
  S('quake', 'yellow', 0, ['낙석', 'Rockfall'], [[60, 95, 130]], a => [`획이 끝나는 곳에 충격파가 일어 ${a}% 피해를 주고 기절시킵니다.`, `Strokes end in a shockwave: ${a}% damage and a stun.`]),
  S('ward', 'yellow', 1, ['호신부', 'Talisman'], [[20, 15, 10]], a => [`피해를 한 번 막아 주는 부적. ${a}초마다 다시 생깁니다.`, `A talisman blocks one hit. Returns every ${a}s.`]),
  S('goldust', 'yellow', 0, ['금가루', 'Gold Dust'], [[25, 50, 75]], a => [`엽전 획득 +${a}%. 엽전을 주우면 금빛 파편이 날아가 적을 맞힙니다.`, `+${a}% coins. Picking one up launches a golden shard at an enemy.`]),
  S('mountain', 'yellow', 1, ['태산', 'Great Mountain'], [[4, 7, 10]], a => [`남은 체력 하나마다 피해 +${a}%.`, `+${a}% damage for each remaining heart.`]),
  S('vein', 'yellow', 0, ['지맥', 'Ley Line'], [[1, 1.5, 2]], a => [`봉인이 적을 중심으로 끌어당기고 ${a}초간 기절시킵니다. 봉인 피해 +25%.`, `Seals pull enemies together and stun for ${a}s. +25% seal damage.`]),
  S('qilin', 'yellow', 2, ['황금 기린', 'Golden Qilin'], null, () => ['가진 엽전 4개마다 피해 +1% (최대 70%). 방을 깰 때마다 엽전 +15.', '+1% damage per 4 coins held (max 70%). +15 coins per cleared panel.']),
  S('frost', 'white', 0, ['서리', 'Frost'], [[1.2, 1.7, 2.2]], a => [`획에 맞은 적이 느려집니다. 세 번 겹치면 ${a}초간 얼어붙습니다.`, `Stroke hits chill. Three stacks freeze for ${a}s.`]),
  S('shatter', 'white', 0, ['쇄빙', 'Shatter'], [[50, 90, 130]], a => [`얼어붙은 적에게 주는 피해 +${a}%. 쓰러지면 얼음 조각이 터집니다.`, `+${a}% damage to frozen enemies, who burst into ice shards.`]),
  S('blank', 'white', 1, ['여백의 미', 'Beauty of Space'], [[6, 9, 12]], a => [`5초 동안 맞지 않을 때마다 피해 +${a}% (5번까지). 맞으면 사라집니다.`, `+${a}% damage every 5s unharmed (5 stacks). Lost when hit.`]),
  S('erase', 'white', 1, ['지우개', 'Erasure'], [[10, 15, 20]], a => [`체력이 ${a}% 이하로 떨어진 적을 즉시 지웁니다. (우두머리 제외)`, `Instantly erase enemies below ${a}% health (not bosses).`]),
  S('blizzard', 'white', 0, ['눈보라', 'Blizzard'], [[1.2, 1.8, 2.4]], a => [`봉인된 적이 ${a}초간 얼어붙습니다. 봉인 피해 +20%.`, `Seals freeze everything inside for ${a}s. +20% seal damage.`]),
  S('baekho', 'white', 2, ['백호', 'White Tiger'], null, () => ['7초마다 백호가 나타나 가장 붐비는 곳을 할퀴어 300% 피해를 줍니다.', 'Every 7s a white tiger mauls the thickest crowd for 300% damage.']),
  S('bleed', 'black', 0, ['번짐', 'Bleed'], [[18, 36, 54]], a => [`획의 굵기 +${a}%.`, `+${a}% stroke width.`]),
  S('pool', 'black', 0, ['먹웅덩이', 'Ink Pool'], [[30, 50, 70]], a => [`쓰러진 적이 먹웅덩이를 남깁니다. 적은 느려지고, 안에 서면 먹이 초당 ${a} 차오릅니다.`, `Kills leave ink pools that slow enemies and refill ${a} ink/s while you stand in them.`]),
  S('echo', 'black', 1, ['잔상', 'Afterimage'], [[30, 45, 60]], a => [`0.5초 뒤 같은 획이 한 번 더 그어져 ${a}% 피해를 줍니다.`, `Your stroke repeats after 0.5s for ${a}% damage.`]),
  S('dense', 'black', 0, ['농묵', 'Dense Ink'], [[15, 30, 45]], a => [`획 피해 +${a}%.`, `+${a}% stroke damage.`]),
  S('inkstone', 'black', 0, ['벼루', 'Inkstone'], [[20, 40, 60]], a => [`최대 먹 +${a}.`, `+${a} maximum ink.`]),
  S('splash', 'black', 0, ['먹물 튀김', 'Spatter'], [[3, 4, 5]], a => [`적이 쓰러지면 먹물 ${a}방울이 튀어 45% 피해를 줍니다.`, `Kills fling ${a} ink drops for 45% damage each.`]),
  S('hyeonmu', 'black', 2, ['현무', 'Black Tortoise'], null, () => ['그림자가 맞은편에서 내 획을 그대로 따라 그어 70% 피해를 줍니다.', 'A shadow mirrors every stroke from the opposite side for 70% damage.']),
  S('crit', 'neutral', 0, ['예리한 붓끝', 'Keen Tip'], [[8, 16, 24]], a => [`치명타 확률 +${a}%.`, `+${a}% critical chance.`]),
  S('rhythm', 'neutral', 0, ['장단', 'Rhythm'], [[4, 8, 12]], a => [`한 획에서 적중할 때마다 쌓이는 추가 피해 +${a}%.`, `Each consecutive hit in a stroke adds +${a}% more damage.`]),
  S('step', 'neutral', 0, ['버선발', 'Light Steps'], [[8, 16, 24]], a => [`이동 속도 +${a}%.`, `+${a}% move speed.`]),
  S('flow', 'neutral', 0, ['샘솟는 먹', 'Wellspring'], [[15, 30, 45]], a => [`먹 회복 속도 +${a}%.`, `+${a}% ink recovery.`]),
  S('sealer', 'neutral', 0, ['도장 장인', 'Seal Carver'], [[35, 70, 105]], a => [`봉인 피해 +${a}%.`, `+${a}% seal damage.`]),
  S('spirit', 'neutral', 1, ['신명', 'Ecstasy'], [[25, 50, 75]], a => [`일필휘지 기운이 ${a}% 더 빨리 찹니다.`, `One Stroke charges ${a}% faster.`]),
  S('renew', 'neutral', 1, ['회춘', 'Renewal'], [[55, 45, 35]], a => [`적을 ${a}명 쓰러뜨릴 때마다 체력 1 회복.`, `Heal 1 for every ${a} kills.`]),
  // brush techniques
  S('hand', 'neutral', 0, ['필법 수련', 'Calligraphy Drills'], [[35, 70, 105]], a => [`필법 효과 +${a}%.`, `Brush techniques are ${a}% stronger.`]),
  S('moment', 'neutral', 1, ['찰나의 눈', 'Eye of the Instant'], [[60, 110, 160]], a => [`찰나가 더 오래 이어지고, 다음 획의 피해 +${a}%.`, `Perfect dodges slow time longer and the next stroke deals +${a}%.`]),
  S('m_line', 'red', 1, ['화룡점정', 'Dotting the Eye'], null, () => ['일자로 그으면 불붙은 검기 세 줄기가 날아가고, 맞은 적이 모두 불탑니다.', 'Straight strokes launch three burning waves and ignite all they hit.']),
  S('m_zig', 'blue', 1, ['뇌전필', 'Thunder Script'], null, () => ['번개꼴의 벼락이 적 2명에게 더 튑니다.', 'Zigzag lightning jumps to 2 more enemies.']),
  S('m_spiral', 'white', 1, ['회오리눈', 'Whiteout'], null, () => ['소용돌이가 터지며 안의 적을 모두 얼립니다.', 'Spirals freeze everything when they burst.']),
  S('m_tri', 'yellow', 1, ['결계석', 'Ward Stones'], null, () => ['세모 결계가 9초간 이어집니다.', 'Triangle wards last 9s.']),
  S('m_eight', 'black', 1, ['태극', 'Taegeuk'], null, () => ['팔자의 두 고리가 한 번 더 그어져 120% 피해를 줍니다.', 'Figure eights draw both loops again for 120% damage.']),
  // duo: need two skills in each colour
  S('d_rb', ['red', 'blue'], 3, ['천벌', 'Heaven’s Wrath'], null, () => ['벼락이 적을 불태우고, 불타는 적에게는 벼락이 두 배로 아픕니다.', 'Lightning ignites, and deals double to burning enemies.']),
  S('d_ry', ['red', 'yellow'], 3, ['용암', 'Magma'], null, () => ['획이 끝나는 곳이 갈라져 4초간 용암이 끓습니다.', 'The ground where your stroke ends boils with magma for 4s.']),
  S('d_rw', ['red', 'white'], 3, ['증기', 'Steam'], null, () => ['불과 얼음이 만나면 터집니다. 얼어붙은 적이 불타면 220% 폭발.', 'Fire meets ice: an enemy both burning and frozen erupts for 220%.']),
  S('d_rk', ['red', 'black'], 3, ['묵염', 'Black Flame'], null, () => ['적이 쓰러진 자리에 검은 불꽃이 3초간 타오릅니다.', 'Kills leave black flames burning for 3s.']),
  S('d_by', ['blue', 'yellow'], 3, ['자석', 'Lodestone'], null, () => ['모든 엽전이 끌려오고, 주울 때마다 벼락이 떨어집니다.', 'Coins fly to you, and each one calls down lightning.']),
  S('d_bw', ['blue', 'white'], 3, ['우박', 'Hailstorm'], null, () => ['벼락이 적을 곧바로 얼립니다.', 'Lightning freezes what it strikes.']),
  S('d_bk', ['blue', 'black'], 3, ['먹번개', 'Ink Lightning'], null, () => ['적중 횟수와 상관없이 모든 획이 벼락을 두 번 더 부릅니다.', 'Every stroke that hits calls two extra bolts.']),
  S('d_yw', ['yellow', 'white'], 3, ['만년설', 'Eternal Snow'], null, () => ['3초마다 한기를 내뿜어 가까운 적을 얼립니다.', 'Every 3s a wave of cold freezes nearby enemies.']),
  S('d_yk', ['yellow', 'black'], 3, ['토룡', 'Earth Dragon'], null, () => ['획의 시작과 중간에서도 충격파가 일어납니다. 충격파 피해 +40%.', 'Shockwaves also erupt at the start and middle of strokes. +40% shockwave damage.']),
  S('d_wk', ['white', 'black'], 3, ['수묵', 'Ink and Void'], null, () => ['맞지 않고 5초를 버티면 다음 획이 두 배 굵고 반드시 치명타입니다.', 'After 5s unharmed, your next stroke is twice as wide and always crits.']),
];
export const SK = Object.fromEntries(SKILLS.map(s => [s.id, s]));
export const COLORS = ['red', 'blue', 'yellow', 'white', 'black'];
export const COLOR_NAME = { red: ['적 · 불', 'Red · Fire'], blue: ['청 · 벼락', 'Blue · Thunder'], yellow: ['황 · 대지', 'Yellow · Earth'], white: ['백 · 서리', 'White · Frost'], black: ['흑 · 먹', 'Black · Ink'], neutral: ['문방사우', 'Scholar’s Tools'] };
export const COLOR_GLYPH = { red: '赤', blue: '靑', yellow: '黃', white: '白', black: '黑', neutral: '文' };
export const RARITY = [['범상', 'Common'], ['희귀', 'Rare'], ['전설', 'Legendary'], ['합', 'Union']];

const Rl = (id, g, n, d) => ({ id, g, n, d });
export const RELICS = [
  Rl('claw', '虎', ['호랑이 발톱', 'Tiger Claw'], ['방마다 첫 획의 피해가 두 배.', 'The first stroke in each panel deals double damage.']),
  Rl('feather', '鵲', ['까치 깃털', 'Magpie Feather'], ['이동 속도 +10%. 구르기 대기 시간 -35%.', '+10% speed. Dodge recharges 35% faster.']),
  Rl('pouch', '福', ['복주머니', 'Lucky Pouch'], ['희귀한 화제가 더 자주 나옵니다.', 'Rarer inscriptions appear more often.']),
  Rl('rope', '結', ['금줄', 'Sacred Rope'], ['방마다 첫 피해를 막습니다.', 'Blocks the first hit in each panel.']),
  Rl('hairpin', '玉', ['옥비녀', 'Jade Hairpin'], ['치명타 확률 +6%, 치명타 피해 +50%.', '+6% critical chance, +50% critical damage.']),
  Rl('dropper', '硯', ['청자 연적', 'Celadon Dropper'], ['먹 회복 +25%.', '+25% ink recovery.']),
  Rl('hat', '冠', ['낡은 갓', 'Old Gat'], ['최대 체력 +1, 체력 2 회복.', '+1 maximum health and heal 2.']),
  Rl('stick', '墨', ['먹 한 자루', 'Ink Stick'], ['최대 먹 +30.', '+30 maximum ink.']),
  Rl('pole', '鳥', ['솟대', 'Spirit Pole'], ['획을 그리는 동안 시간이 더 느리게 흐르고 먹이 새지 않습니다.', 'Time runs slower while drawing and ink no longer drains.']),
  Rl('fan', '扇', ['합죽선', 'Folding Fan'], ['획으로 벤 탄환이 적에게 되돌아갑니다.', 'Projectiles cut by your stroke fly back at enemies.']),
  Rl('mirror', '鏡', ['청동 거울', 'Bronze Mirror'], ['정예와 우두머리에게 주는 피해 +20%.', '+20% damage to elites and bosses.']),
  Rl('bell', '鈴', ['무당 방울', 'Shaman Bells'], ['연격이 2초 더 이어지고, 연격 10마다 피해 +5% (최대 30%).', 'Combos last 2s longer. +5% damage per 10 combo (max 30%).']),
  Rl('persimmon', '柿', ['홍시', 'Ripe Persimmon'], ['장터나 쉼터에 들를 때마다 체력 1 회복.', 'Heal 1 whenever you visit a market or rest.']),
  Rl('drumstick', '鼓', ['북채', 'Drumstick'], ['한 획으로 4명 이상 베면 먹 30 회복.', 'Strokes that hit 4+ enemies refund 30 ink.']),
  Rl('scar', '怒', ['도깨비 뿔', 'Goblin Horn'], ['피해를 입으면 3초간 피해 +100%.', 'After taking a hit, +100% damage for 3s.']),
  Rl('norigae', '環', ['노리개', 'Norigae'], ['봉인 피해 +35%. 고리가 조금 덜 닫혀도 봉인됩니다.', '+35% seal damage. Loops close more forgivingly.']),
  Rl('crowfoot', '烏', ['삼족오', 'Three-Legged Crow'], ['방을 시작할 때 일필휘지 기운이 최소 50%.', 'Start each panel with at least 50% One Stroke.']),
  Rl('gourd', '酒', ['호리병', 'Gourd Bottle'], ['체력이 2 이하일 때 피해 +45%.', '+45% damage at 2 health or less.']),
  Rl('ledger', '錢', ['장부', 'Merchant’s Ledger'], ['장터 가격 -25%, 즉시 엽전 +40.', 'Market prices -25%, and +40 coins now.']),
  Rl('album', '帖', ['법첩', 'Copybook'], ['필법 효과 +40%.', 'Brush techniques are 40% stronger.']),
  Rl('bamboo', '竹', ['죽비', 'Bamboo Clapper'], ['맞베기 피해가 두 배에서 세 배로.', 'Counters deal triple damage instead of double.']),
  Rl('mayfly', '蝶', ['하루살이 나비', 'Mayfly'], ['찰나 6번마다 체력 1 회복.', 'Every 6 perfect dodges heal 1.']),
  Rl('fuse', '爆', ['화약 심지', 'Powder Fuse'], ['먹독, 석등, 범종의 위력 +80%.', 'Ink jars, lanterns and bells are 80% stronger.']),
  Rl('knot', '雙', ['매듭', 'Twin Knot'], ['모든 화제 등급의 상한 +1… 대신 지금 무작위 화제 둘이 한 단계 오릅니다.', 'Two random inscriptions gain a level right now.']),
];
RELICS.find(r => r.id === 'knot').d[0] = '무작위 화제 둘이 지금 한 단계 오릅니다.';
export const RL = Object.fromEntries(RELICS.map(r => [r.id, r]));

export const BRUSHES = [
  { id: 'basic', cost: 0, n: ['황모필', 'Weasel Brush'], d: ['치우침 없는 붓. 모든 것의 시작.', 'Balanced in every way. Where everyone begins.'], m: {} },
  { id: 'great', cost: 120, n: ['대필', 'Great Brush'], d: ['굵기 +70%, 피해 +40%. 대신 먹을 45% 더 씁니다.', '+70% width and +40% damage, but ink costs 45% more.'], m: { width: 1.7, dmg: 1.4, cost: 1.45 } },
  { id: 'fine', cost: 150, n: ['세필', 'Fine Brush'], d: ['먹 소모 -35%, 치명타 +20%. 대신 가늘고 조금 약합니다.', '35% cheaper ink and +20% critical chance, but thin and slightly weaker.'], m: { width: 0.72, dmg: 0.9, cost: 0.65, crit: 0.2 } },
  { id: 'ring', cost: 200, n: ['환필', 'Ring Brush'], d: ['봉인 피해 +90%, 봉인하면 먹 20 회복. 베는 피해 -20%.', '+90% seal damage and seals refund 20 ink. -20% slash damage.'], m: { dmg: 0.8, loop: 1.9, loopInk: 20 } },
  { id: 'twin', cost: 260, n: ['쌍필', 'Twin Brush'], d: ['획이 반대쪽으로도 함께 뻗어 60% 피해를 줍니다. 피해 -15%.', 'A second stroke extends the opposite way for 60% damage. -15% damage.'], m: { dmg: 0.85, twin: 0.6 } },
  { id: 'return', cost: 320, n: ['비백필', 'Flying-White Brush'], d: ['획을 그은 뒤 왔던 길을 되짚어 돌아오며 70%로 한 번 더 벱니다.', 'After the stroke you flash back along it, cutting again for 70%.'], m: { ret: 0.7, dmg: 0.95 } },
];
export const META = [
  { id: 'hp', max: 2, cost: l => 60 + l * 120, n: ['굳은 다리', 'Steady Legs'], d: l => [`최대 체력 +${l}`, `+${l} maximum health`] },
  { id: 'dmg', max: 5, cost: l => 30 + l * 30, n: ['필력', 'Brush Force'], d: l => [`피해 +${l * 6}%`, `+${l * 6}% damage`] },
  { id: 'ink', max: 4, cost: l => 25 + l * 30, n: ['깊은 벼루', 'Deep Inkstone'], d: l => [`최대 먹 +${l * 8}`, `+${l * 8} maximum ink`] },
  { id: 'regen', max: 4, cost: l => 25 + l * 30, n: ['맑은 물', 'Clear Water'], d: l => [`먹 회복 +${l * 7}%`, `+${l * 7}% ink recovery`] },
  { id: 'gold', max: 3, cost: l => 20 + l * 20, n: ['노잣돈', 'Travel Money'], d: l => [`엽전 ${l * 25}개를 들고 시작`, `Start with ${l * 25} coins`] },
  { id: 'reroll', max: 3, cost: l => 30 + l * 35, n: ['다시 쓰기', 'Redraft'], d: l => [`화제 다시 뽑기 ${l}회`, `${l} inscription rerolls`] },
  { id: 'luck', max: 3, cost: l => 40 + l * 40, n: ['길한 꿈', 'Auspicious Dream'], d: l => [`희귀 화제 확률 +${l * 20}%`, `+${l * 20}% rare chance`] },
  { id: 'ult', max: 3, cost: l => 40 + l * 40, n: ['신명', 'Ecstasy'], d: l => [`일필휘지 충전 +${l * 10}%`, `+${l * 10}% One Stroke charge`] },
  { id: 'heal', max: 2, cost: l => 50 + l * 70, n: ['약초 주머니', 'Herb Pouch'], d: l => [`장을 마칠 때 체력 ${l} 추가 회복`, `Heal ${l} more after each chapter`] },
  { id: 'revive', max: 1, cost: () => 240, n: ['저승 노잣돈', 'Ferryman’s Coin'], d: () => ['여정마다 한 번, 체력 2로 되살아남', 'Once per journey, revive with 2 health'] },
];
// Ascension: each level adds one rule on top of the previous ones
export const ASC = [
  ['담묵', 'Pale Ink', '본래의 여정.', 'The journey as it was meant.'],
  ['농묵 1', 'Dark Ink 1', '적의 체력 +15%.', 'Enemies have +15% health.'],
  ['농묵 2', 'Dark Ink 2', '정예가 더 자주 나타납니다.', 'Elites appear more often.'],
  ['농묵 3', 'Dark Ink 3', '적이 15% 빠릅니다.', 'Enemies are 15% faster.'],
  ['농묵 4', 'Dark Ink 4', '장터 가격 +30%.', 'Market prices +30%.'],
  ['농묵 5', 'Dark Ink 5', '우두머리 체력 +25%.', 'Bosses have +25% health.'],
  ['농묵 6', 'Dark Ink 6', '장이 끝날 때 회복량이 절반.', 'Half healing between chapters.'],
  ['농묵 7', 'Dark Ink 7', '적이 더 많이 나타납니다.', 'More enemies appear.'],
  ['농묵 8', 'Dark Ink 8', '최대 체력 -1.', '-1 maximum health.'],
  ['농묵 9', 'Dark Ink 9', '탄환이 25% 빠릅니다.', 'Projectiles are 25% faster.'],
  ['초묵', 'Burnt Ink', '적의 체력이 다시 +25%.', 'Another +25% enemy health.'],
];

// Enemy table. t: behaviour, mark: how it must be cut (shown in the codex)
const En = (id, spr, hp, r, sp, val, n, d, x = {}) => ({ id, spr, hp, r, sp, val, n, d, ...x });
export const ENEMIES = Object.fromEntries([
  En('blob', 'blob', 9, 26, 88, 1, ['먹방울', 'Inkling'], ['버려진 먹에서 태어난 잡귀. 그저 다가온다.', 'Born from spilled ink. It simply comes closer.']),
  En('egg', 'egg', 17, 24, 66, 2, ['달걀귀신', 'Egg Ghost'], ['얼굴이 없다. 멈춰 섰다면 곧 달려든다는 뜻.', 'No face at all. If it stops, it is about to lunge.']),
  En('crow', 'crow', 8, 24, 150, 2, ['까마귀', 'Crow'], ['맴돌다가 붉은 선을 따라 내리꽂는다.', 'Circles, then dives along a red line.'], { fly: 1 }),
  En('wisp', 'wisp', 13, 24, 58, 2, ['도깨비불', 'Goblin Fire'], ['멀찍이서 불씨를 던진다.', 'Keeps its distance and throws embers.'], { fly: 1 }),
  En('thorn', 'thorn', 20, 30, 74, 3, ['가시귀', 'Burr Demon'], ['베면 붓이 튕겨 나간다. 반드시 둘러 그려 봉인할 것.', 'Your brush bounces off. It must be sealed inside a loop.'], { loop: 1 }),
  En('toad', 'toad', 30, 38, 0, 3, ['두꺼비', 'Toad'], ['붉은 원 안으로 뛰어내린다.', 'Leaps and lands inside the red circle.']),
  En('drown', 'drown', 24, 26, 96, 3, ['물귀신', 'Drowned One'], ['먹 속에 숨었다가 발밑에서 솟는다.', 'Hides in the ink and rises at your feet.']),
  En('twin', 'twin', 15, 22, 100, 2, ['쌍둥이 동자', 'Twin Spirits'], ['붉은 실로 이어져 있다. 한 획에 함께 베지 않으면 되살아난다.', 'Bound by red thread. Cut both in one stroke, or one revives the other.'], { pair: 1 }),
  En('totem', 'totem', 46, 30, 0, 4, ['성난 장승', 'Angry Totem'], ['움직이지 않고 사방으로 탄환을 뿜는다.', 'Never moves. Spits rings of bullets.']),
  En('fox', 'foxling', 25, 28, 130, 3, ['여우', 'Fox'], ['순간이동하며 부채꼴로 쏜다.', 'Blinks around and fires in fans.']),
  En('scare', 'scare', 40, 30, 46, 4, ['허수아비', 'Scarecrow'], ['까마귀를 계속 불러낸다. 먼저 벨 것.', 'Keeps calling crows. Cut it first.']),
  En('mask', 'mask', 30, 30, 84, 4, ['웃는 탈', 'Laughing Mask'], ['주변 적에게 보호막을 씌운다. 봉인은 보호막을 뚫는다.', 'Shields its neighbours. Seals pierce the shield.'], { fly: 1 }),
  En('reaper', 'reaper', 50, 30, 92, 5, ['저승사자', 'Reaper'], ['나타날 때마다 긴 낫 자국을 긋는다.', 'Draws a long scythe line each time it appears.']),
  En('general', 'general', 76, 36, 62, 6, ['무신', 'Ghost General'], ['갑옷을 입었다. 봉인하면 갑옷이 깨진다.', 'Armoured. A seal shatters the armour.'], { armor: 1 }),
  En('goldie', 'goldie', 46, 28, 215, 6, ['금도깨비', 'Golden Goblin'], ['엽전 자루를 메고 달아난다. 벨 때마다 엽전을 쏟는다.', 'Runs off with a sack of coins. Every cut spills some.'], { flee: 1 }),
  En('snow', 'snow', 36, 26, 78, 4, ['설녀', 'Snow Maiden'], ['얼음 가시를 땅에서 솟게 한다.', 'Raises lines of ice from the ground.'], { fly: 1 }),
].map(e => [e.id, e]));
export const BOSSES = {
  tiger: { id: 'tiger', hp: 1050, r: 74, glyph: '虎', n: ['까치호랑이', 'The Magpie Tiger'], d: ['민화 속에서 웃던 호랑이. 이제는 배가 고프다.', 'It used to grin from folk paintings. Now it is hungry.'] },
  imugi: { id: 'imugi', hp: 2700, r: 62, glyph: '龍', n: ['이무기', 'Imugi, the Unrisen'], d: ['천 년을 기다리고도 용이 되지 못한 것.', 'It waited a thousand years and never became a dragon.'] },
  fox: { id: 'fox', hp: 5800, r: 62, glyph: '狐', n: ['구미호', 'The Nine-Tailed Fox'], d: ['꼬리 아홉 개. 거짓말도 아홉 개.', 'Nine tails, nine lies.'] },
  goblin: { id: 'goblin', hp: 1120, r: 66, glyph: '鬼', n: ['도깨비 대장', 'The Goblin Chief'], d: ['씨름도 지고 내기도 졌다. 남은 건 방망이뿐.', 'It lost at wrestling and lost every bet. Only the club is left.'] },
  turtle: { id: 'turtle', hp: 1950, r: 84, glyph: '龜', n: ['만년거북', 'The Myriad Turtle'], d: ['등딱지는 베이지 않는다. 둘러 그려 깨뜨릴 것.', 'No stroke cuts its shell. Draw a loop around it to crack it.'] },
  troupe: { id: 'troupe', hp: 5800, r: 44, glyph: '舞', n: ['탈놀이패', 'The Mask Troupe'], d: ['다섯 탈, 한 목숨. 관객은 너 하나.', 'Five masks, one life. You are the only audience.'] },
  void: { id: 'void', hp: 11000, r: 30, glyph: '白', n: ['여백', 'The Blank'], d: ['아무것도 그려지지 않은 화가. 너와 같은 붓을 쥐었다.', 'A painter no one ever painted. It holds the same brush as you.'] },
};
export const CHAPTERS = [
  { n: ['봄 — 꽃샘', 'Spring — First Frost'], g: '春', pool: { blob: 10, egg: 5, crow: 4, wisp: 4, thorn: 2 }, intro: ['blob', 'egg', 'crow', 'wisp', 'thorn'], boss: 'tiger', hp: 1 },
  { n: ['여름 — 장마', 'Summer — Long Rain'], g: '夏', pool: { blob: 8, toad: 4, drown: 5, wisp: 4, twin: 4, thorn: 3, totem: 2 }, boss: 'imugi', hp: 2.4 },
  { n: ['가을 — 단풍', 'Autumn — Red Leaves'], g: '秋', pool: { blob: 6, crow: 5, fox: 5, scare: 3, mask: 3, twin: 4, egg: 5, thorn: 3, totem: 2 }, boss: 'fox', hp: 4.7 },
  { n: ['겨울 — 금니', 'Winter — Gold on Indigo'], g: '冬', pool: { blob: 5, reaper: 5, general: 3, snow: 4, mask: 3, crow: 5, drown: 4, twin: 3, thorn: 3 }, boss: 'void', hp: 8.2 },
];

export const EVENTS = [
  { id: 'well', spr: 'drown', n: ['마른 우물', 'The Dry Well'], t: ['우물 바닥에서 누군가 이름을 부릅니다. 당신에게는 이름이 없는데도.', 'Someone calls a name from the bottom of the well. You do not have a name.'],
    o: [{ n: ['손을 내민다 — 체력 1을 잃고 낙관을 얻는다', 'Reach down — lose 1 health, gain a seal'], fx: { hp: -1, relic: 1 } }, { n: ['엽전을 던진다 — 30냥, 체력 2 회복', 'Toss coins — 30 coins, heal 2'], need: 30, fx: { gold: -30, hp: 2 } }, { n: ['지나친다', 'Walk on'], fx: {} }] },
  { id: 'goblin', spr: 'wisp', n: ['도깨비 씨름', 'Goblin Wrestling'], t: ['도깨비가 샅바를 내밉니다. “이기면 두 배, 지면 빈털터리!”', 'A goblin holds out a wrestling sash. “Win and double it, lose and go broke!”'],
    o: [{ n: ['붙어 본다 — 절반의 확률로 엽전 두 배, 아니면 절반을 잃는다', 'Wrestle — even odds to double your coins or lose half'], fx: { gamble: 1 } }, { n: ['메밀묵을 나눠 먹는다 — 엽전 +35', 'Share buckwheat jelly — +35 coins'], fx: { gold: 35 } }] },
  { id: 'mask', spr: 'mask', n: ['주인 없는 탈', 'A Mask Without an Owner'], t: ['탈이 웃고 있습니다. 쓰면 당신도 웃을 수 있을 것 같습니다.', 'The mask is smiling. Put it on, and perhaps you could too.'],
    o: [{ n: ['써 본다 — 전설 화제 하나, 최대 체력 -1', 'Wear it — a legendary inscription, -1 maximum health'], fx: { maxhp: -1, legend: 1 } }, { n: ['내려놓는다 — 무작위 화제 한 단계 상승', 'Set it down — a random inscription gains a level'], fx: { up: 1 } }] },
  { id: 'old', spr: 'p_idle', n: ['늙은 화공', 'The Old Painter'], t: ['“나도 한때 만리도를 그렸지. 어디까지 그렸는지는 잊었네만.”', '“I too once painted the Ten Thousand Miles. I forget how far I got.”'],
    o: [{ n: ['가르침을 청한다 — 화제를 고른다', 'Ask for a lesson — choose an inscription'], fx: { skill: 1 } }, { n: ['먹을 갈아 드린다 — 최대 먹 +12', 'Grind ink for him — +12 maximum ink'], fx: { ink: 12 } }, { n: ['어깨를 주물러 드린다 — 체력 1 회복', 'Rub his shoulders — heal 1'], fx: { hp: 1 } }] },
  { id: 'crows', spr: 'crow', n: ['까마귀 재판', 'Trial of Crows'], t: ['까마귀 아홉 마리가 당신의 죄를 묻습니다. 무슨 죄인지는 말해 주지 않습니다.', 'Nine crows ask for your crime. They will not say which.'],
    o: [{ n: ['유죄 — 정예와 싸우고 낙관을 얻는다', 'Guilty — fight an elite for a seal'], fx: { elite: 1 } }, { n: ['무죄 — 벌금 40냥, 화제를 고른다', 'Not guilty — 40 coin fee, choose an inscription'], need: 40, fx: { gold: -40, skill: 1 } }, { n: ['달아난다 — 체력 1을 잃는다', 'Run — lose 1 health'], fx: { hp: -1 } }] },
  { id: 'peach', spr: 'peach', n: ['천도복숭아', 'The Heavenly Peach'], t: ['구름 사이로 늘어진 가지. 하나만 따면 모를 겁니다.', 'A branch hangs through the clouds. Surely no one would miss one.'],
    o: [{ n: ['하나만 딴다 — 체력 전부 회복', 'Take just one — heal fully'], fx: { hp: 99 } }, { n: ['씨앗을 심는다 — 최대 체력 +1', 'Plant the seed — +1 maximum health'], fx: { maxhp: 1 } }] },
  { id: 'blank', spr: 'v_idle', n: ['그려지지 않은 사람', 'The Unpainted One'], t: ['하얀 갓을 쓴 이가 길을 막습니다. 당신과 똑같이 서 있습니다.', 'A figure in a white gat blocks the road, standing exactly as you stand.'],
    o: [{ n: ['획을 나눈다 — 무작위 화제 하나를 지우고 전설을 얻는다', 'Trade strokes — lose a random inscription, gain a legendary'], need: 'skill', fx: { trade: 1 } }, { n: ['고개를 숙인다 — 엽전 +50', 'Bow — +50 coins'], fx: { gold: 50 } }] },
  { id: 'lantern', spr: 'twin', n: ['풍등', 'Sky Lanterns'], t: ['아이들이 소원을 적고 있습니다. 붓이 하나 모자랍니다.', 'Children are writing wishes. They are one brush short.'],
    o: [{ n: ['붓을 빌려준다 — 낙관을 얻는다', 'Lend your brush — gain a seal'], fx: { relic: 1, next: 1 } , warn: ['다음 싸움을 먹 절반으로 시작합니다.', 'You start the next fight with half ink.'] }, { n: ['소원을 적는다 — 체력 2 회복', 'Write a wish — heal 2'], fx: { hp: 2 } }] },
];

const A = (id, n, d) => ({ id, n, d });
export const ACHIEVEMENTS = [
  A('first', ['첫 획', 'First Stroke'], ['처음으로 적을 벤다', 'Cut your first enemy']),
  A('seal1', ['첫 낙관', 'First Seal'], ['적을 둘러 그려 봉인한다', 'Seal an enemy inside a loop']),
  A('five', ['일필오살', 'Five in One'], ['한 획으로 5명을 벤다', 'Hit 5 enemies with one stroke']),
  A('twelve', ['일필휘지', 'In One Breath'], ['한 획으로 12명을 벤다', 'Hit 12 enemies with one stroke']),
  A('loop6', ['그물', 'The Net'], ['한 번에 6명을 봉인한다', 'Seal 6 enemies at once']),
  A('combo50', ['흥', 'In the Groove'], ['연격 50', 'Reach a 50 combo']),
  A('combo120', ['신명', 'Ecstasy'], ['연격 120', 'Reach a 120 combo']),
  A('ult', ['붓이 가는 대로', 'Let the Brush Go'], ['일필휘지를 쓴다', 'Use One Stroke']),
  A('tiger', ['호랑이도 제 말 하면', 'Speak of the Tiger'], ['까치호랑이를 쓰러뜨린다', 'Defeat the Magpie Tiger']),
  A('imugi', ['천 년의 기다림', 'A Thousand Years'], ['이무기를 쓰러뜨린다', 'Defeat Imugi']),
  A('fox', ['아홉 번째 거짓말', 'The Ninth Lie'], ['구미호를 쓰러뜨린다', 'Defeat the Nine-Tailed Fox']),
  A('void', ['만리도', 'Ten Thousand Miles'], ['여백을 채우고 그림을 완성한다', 'Fill the Blank and finish the painting']),
  A('goblin', ['혹 떼러 왔다가', 'No More Bets'], ['도깨비 대장을 쓰러뜨린다', 'Defeat the Goblin Chief']),
  A('turtle', ['용궁 소식', 'News From the Sea'], ['만년거북을 쓰러뜨린다', 'Defeat the Myriad Turtle']),
  A('troupe', ['막이 내린다', 'Curtain Call'], ['탈놀이패를 쓰러뜨린다', 'Defeat the Mask Troupe']),
  A('moves', ['오체', 'Five Scripts'], ['일자, 번개꼴, 소용돌이, 세모, 팔자를 모두 그린다', 'Draw a straight, zigzag, spiral, triangle and figure eight']),
  A('star', ['별을 그리는 아이', 'Star Painter'], ['숨은 필법을 찾는다', 'Find the secret technique']),
  A('moment', ['찰나', 'The Instant'], ['찰나 30번', '30 perfect dodges']),
  A('counter', ['맞베기', 'Crossed Brushes'], ['공격하는 적을 30번 맞벤다', 'Counter 30 attacking enemies']),
  A('asks', ['해결사', 'At Your Service'], ['한 여정에서 부탁 8개를 들어준다', 'Fulfil 8 requests in one journey']),
  A('rush', ['일곱 폭 병풍', 'Seven-Panel Screen'], ['병풍을 완성한다', 'Complete the Folding Screen']),
  A('nohit', ['티 없는 종이', 'Spotless Paper'], ['우두머리를 한 번도 맞지 않고 쓰러뜨린다', 'Defeat a boss without being hit']),
  A('union', ['합', 'Union'], ['합 화제를 얻는다', 'Acquire a Union inscription']),
  A('legend', ['사신', 'Four Guardians'], ['전설 화제를 얻는다', 'Acquire a legendary inscription']),
  A('mono', ['한 가지 색', 'One Colour'], ['한 계열 화제 6개를 모은다', 'Hold 6 inscriptions of one colour']),
  A('rich', ['만석꾼', 'Landowner'], ['엽전 300개를 모은다', 'Hold 300 coins']),
  A('asc1', ['더 진하게', 'Darker Still'], ['농묵 1단계를 깬다', 'Win at Dark Ink 1']),
  A('asc5', ['새까맣게', 'Pitch Black'], ['농묵 5단계를 깬다', 'Win at Dark Ink 5']),
  A('asc10', ['초묵', 'Burnt Ink'], ['초묵 단계를 깬다', 'Win at Burnt Ink']),
  A('brushes', ['필통', 'Brush Stand'], ['모든 붓을 얻는다', 'Unlock every brush']),
  A('fast', ['속필', 'Swift Hand'], ['20분 안에 완성한다', 'Win in under 20 minutes']),
  A('codex', ['백귀도감', 'Hundred Spirits'], ['모든 요괴를 만난다', 'Meet every spirit']),
  A('pets', ['다섯 길동무', 'Five Companions'], ['길동무 다섯과 모두 떠나 본다', 'Set out with all five companions']),
  A('frenzy', ['난장', 'Frenzy'], ['난장을 벌인다', 'Start a Frenzy']),
  A('trial', ['한붓그리기', 'Single Line'], ['일필 시험을 첫 획에 통과한다', 'Pass a one-stroke trial on the first try']),
  A('goldie', ['자루째로', 'The Whole Sack'], ['금도깨비를 잡는다', 'Catch the Golden Goblin']),
  A('bowl', ['줄줄이', 'Domino'], ['날아간 적으로 한 획에 5명을 쓰러뜨린다', 'Topple 5 enemies with flung bodies from one stroke']),
  A('endless', ['끝없는 두루마리', 'The Endless Scroll'], ['만리도를 넘어 5폭을 더 그린다', 'Paint 5 panels beyond the end']),
];

// boss gauntlet: [chapter look, boss]
export const RUSH = [[0, 'tiger'], [0, 'goblin'], [1, 'turtle'], [1, 'imugi'], [2, 'troupe'], [2, 'fox'], [3, 'void']];
export const ALT = ['goblin', 'turtle', 'troupe'];
export const QUESTS = {
  multi: n => [`한 획으로 ${n}명 베기`, `Hit ${n} with one stroke`], move: n => [`필법 ${n}번 쓰기`, `Use ${n} brush techniques`], parry: n => [`찰나 또는 맞베기 ${n}번`, `${n} perfect dodges or counters`],
  seal: n => [`${n}명 봉인하기`, `Seal ${n} enemies`], nohit: () => ['맞지 않기', 'Take no damage'], fast: n => [`${n}초 안에 끝내기`, `Finish within ${n}s`], prop: n => [`먹독·석등·범종 ${n}개 베기`, `Cut ${n} jars, lanterns or bells`],
};
// strange panels: a twist on a normal fight, shown on its door
export const MODS = {
  gold: { g: '錢', c: '#b98312', n: ['금비 내리는 폭', 'Raining Gold'], d: ['적이 엽전을 세 배로 쏟습니다.', 'Enemies drop three times the coins.'] },
  giant: { g: '巨', c: '#6b4a2c', n: ['거인의 폭', 'Land of Giants'], d: ['적이 적고, 아주 큽니다. 날아가면 볼만합니다.', 'Fewer enemies, but enormous. They fly beautifully.'] },
  swarm: { g: '夜', c: '#3a3550', n: ['백귀야행', 'Night Parade'], d: ['약한 요괴가 끝없이 몰려옵니다. 한 획에 쓸어버리세요.', 'Weak spirits pour in without end. Sweep them in one stroke.'] },
  burst: { g: '爆', c: '#c8321f', n: ['화약고', 'Powder Keg'], d: ['쓰러진 적이 터지며 둘레의 적을 태웁니다.', 'Fallen enemies explode and burn their neighbours.'] },
  frenzy: { g: '興', c: '#b92b1c', n: ['난장판', 'Carnival'], d: ['난장으로 시작하고, 난장 기운이 두 배로 찹니다.', 'Begins in Frenzy, and Frenzy builds twice as fast.'] },
  wind: { g: '疾', c: '#1f5fa8', n: ['질풍', 'Gale'], d: ['적이 훨씬 빠릅니다. 끝내면 엽전 40개를 더 받습니다.', 'Enemies are much faster. Clear it for 40 extra coins.'] },
  jars: { g: '甕', c: '#1b1a20', n: ['먹독 밭', 'Field of Jars'], d: ['먹독과 석등이 가득합니다. 전부 터뜨리세요.', 'Full of ink jars and lanterns. Blow them all up.'] },
};
export const TIER_NAME = [['', ''], ['흥', 'Groove'], ['신바람', 'Exhilaration'], ['신명', 'Ecstasy']];
