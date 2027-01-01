// All content and numbers. Text is [Korean, English].
export const STAGE_TIME = 180;
export const KEEPERS = {
  saemi: { name: ['새미', 'Saemi'], title: ['정원사', 'The Gardener'], weapon: 'lance', s: { bloom: 0.25 }, desc: ['꽃이 25% 넓게 핀다', 'Flowers bloom 25% wider'] },
  dodam: { name: ['도담', 'Dodam'], title: ['씨앗꾼', 'The Seedsman'], weapon: 'seed', s: { area: 0.2, hp: 30 }, desc: ['공격 범위 +20%, 체력 +30', '+20% area, +30 health'], need: 'stage1', cond: ['첫 번째 섬을 되살리기', 'Revive the first island'] },
  yeon: { name: ['연', 'Yeon'], title: ['여우 길잡이', 'The Fox Guide'], weapon: 'fox', s: { speed: 0.15, dash: 1 }, desc: ['이동 속도 +15%, 구르기 1회 추가', '+15% speed, one extra dash'], need: 'kills3k', cond: ['한 판에 3,000마리 처치', 'Defeat 3,000 in one run'] },
  beon: { name: ['번', 'Beon'], title: ['번개 아이', 'The Storm Child'], weapon: 'arc', s: { crit: 0.15, haste: 0.1 }, desc: ['치명타 +15%, 공격 속도 +10%', '+15% crit, +10% attack speed'], need: 'win', cond: ['세 섬을 모두 되살리기', 'Revive all three islands'] },
};
// Each weapon has five levels (arrays), a partner charm, and a final form.
export const WEAPONS = {
  lance: { icon: 'lance', c: '#ffd75e', name: ['햇살창', 'Sunlance'], evo: 'haste', evoName: ['새벽의 창', 'Dawnbreaker'], evoDesc: ['사방으로 여덟 줄기 햇살을 쏜다', 'Fires eight rays in every direction'],
    dmg: [15, 20, 24, 30, 38], cd: [0.6, 0.56, 0.52, 0.47, 0.42], n: [1, 1, 2, 2, 3], len: [12, 13, 14, 15, 16], w: [0.75, 0.85, 0.9, 1, 1.1], lv: [['겨눈 쪽으로 빛이 꿰뚫는다', 'Light pierces everything you aim at'], ['피해와 폭 증가', 'More damage and width'], ['빛줄기 +1', '+1 ray'], ['더 빠르고 강하게', 'Faster and stronger'], ['빛줄기 +1', '+1 ray']] },
  prism: { icon: 'prism', c: '#8ff0ff', name: ['맴도는 수정', 'Orbit Crystal'], evo: 'area', evoName: ['별무리', 'Constellation'], evoDesc: ['두 겹의 수정이 쉬지 않고 돈다', 'Two rings of crystal that never rest'],
    dmg: [22, 29, 37, 46, 60], n: [2, 3, 3, 4, 5], r: [3, 3.1, 3.4, 3.5, 3.7], sp: [2.9, 3, 3.2, 3.4, 3.7], lv: [['수정이 몸 주위를 돈다', 'Crystals circle you'], ['수정 +1', '+1 crystal'], ['더 넓고 강하게', 'Wider and stronger'], ['수정 +1', '+1 crystal'], ['수정 +1', '+1 crystal']] },
  seed: { icon: 'seed', c: '#a5e65a', name: ['씨앗 폭탄', 'Seed Bomb'], evo: 'might', evoName: ['만발 폭격', 'Carpet of Flowers'], evoDesc: ['터진 자리에서 작은 씨앗이 또 터진다', 'Every blast scatters more blasts'],
    dmg: [32, 40, 48, 60, 76], cd: [1.45, 1.35, 1.3, 1.2, 1.05], n: [1, 1, 2, 2, 3], r: [2.3, 2.6, 2.7, 3, 3.2], lv: [['적 무리로 씨앗을 던져 터뜨린다', 'Lobs exploding seeds into the crowd'], ['피해와 범위 증가', 'More damage and area'], ['씨앗 +1', '+1 seed'], ['피해와 범위 증가', 'More damage and area'], ['씨앗 +1', '+1 seed']] },
  arc: { icon: 'arc', c: '#9fc4ff', name: ['반딧불 번개', 'Firefly Arc'], evo: 'crit', evoName: ['뇌운', 'Thunderhead'], evoDesc: ['번개가 열여섯 번 튀고 땅을 때린다', 'Lightning leaps sixteen times and strikes the ground'],
    dmg: [20, 25, 31, 39, 50], cd: [1.15, 1.1, 1.0, 0.95, 0.85], n: [4, 5, 7, 8, 10], lv: [['가까운 적부터 번개가 튄다', 'Lightning leaps from foe to foe'], ['더 강하게, +1번', 'Stronger, +1 leap'], ['+2번', '+2 leaps'], ['더 강하게, +1번', 'Stronger, +1 leap'], ['+2번', '+2 leaps']] },
  petal: { icon: 'petal', c: '#ff9ec7', name: ['꽃잎 부채', 'Petal Fan'], evo: 'speed', evoName: ['꽃보라', 'Petal Storm'], evoDesc: ['온몸에서 꽃잎이 소용돌이친다', 'Petals spiral out from you without end'],
    dmg: [13, 16, 20, 25, 32], cd: [1.0, 0.95, 0.9, 0.8, 0.7], n: [5, 6, 8, 9, 12], lv: [['꽃잎이 날아갔다 되돌아온다', 'Petals fly out and come back'], ['꽃잎 +1', '+1 petal'], ['꽃잎 +2', '+2 petals'], ['더 빠르게, +1장', 'Faster, +1 petal'], ['꽃잎 +3', '+3 petals']] },
  pillar: { icon: 'pillar', c: '#fff0a0', name: ['하늘 기둥', 'Skyfall'], evo: 'luck', evoName: ['정오', 'High Noon'], evoDesc: ['기둥이 사라지지 않고 적을 쫓는다', 'The pillars stay and hunt'],
    dmg: [50, 62, 75, 92, 115], cd: [1.9, 1.75, 1.6, 1.5, 1.3], n: [1, 2, 2, 3, 4], r: [1.5, 1.6, 1.8, 1.9, 2.1], lv: [['가장 튼튼한 적에게 빛이 내리꽂힌다', 'Light crashes onto the toughest foe'], ['기둥 +1', '+1 pillar'], ['더 넓고 강하게', 'Wider and stronger'], ['기둥 +1', '+1 pillar'], ['기둥 +1', '+1 pillar']] },
  vine: { icon: 'vine', c: '#5fd68a', name: ['가시 덩굴', 'Thornvine'], evo: 'hp', evoName: ['가시나무 숲', 'Briar Wood'], evoDesc: ['덩굴이 모든 방향으로 뻗는다', 'Vines burst out in every direction'],
    dmg: [32, 40, 50, 62, 80], cd: [1.7, 1.6, 1.5, 1.4, 1.25], n: [1, 1, 2, 2, 3], len: [7, 8, 8, 10, 11], lv: [['땅에서 가시가 솟아 적을 묶는다', 'Thorns erupt in a line and hold foes'], ['더 길고 강하게', 'Longer and stronger'], ['덩굴 +1', '+1 vine'], ['더 길고 강하게', 'Longer and stronger'], ['덩굴 +1', '+1 vine']] },
  fox: { icon: 'fox', c: '#ffb357', name: ['여우불', 'Foxfire'], evo: 'magnet', evoName: ['구미호', 'Nine Tails'], evoDesc: ['아홉 마리가 불길을 남기며 달린다', 'Nine foxes run, trailing fire'],
    dmg: [24, 30, 37, 46, 60], n: [1, 2, 2, 3, 4], sp: [15, 16, 17, 19, 21], lv: [['여우 정령이 적을 꿰뚫고 달린다', 'A spirit fox dashes through foes'], ['여우 +1', '+1 fox'], ['더 빠르고 강하게', 'Faster and stronger'], ['여우 +1', '+1 fox'], ['여우 +1', '+1 fox']] },
};
export const CHARMS = {
  might: { icon: 'might', c: '#ff7a5c', s: { might: 0.14 }, name: ['붉은 열매', 'Red Berry'], desc: ['모든 피해 +14%', '+14% damage'] },
  haste: { icon: 'haste', c: '#ffd75e', s: { haste: 0.1 }, name: ['벌새 깃', 'Hummingbird Plume'], desc: ['공격 속도 +10%', '+10% attack speed'] },
  area: { icon: 'area', c: '#8ff0ff', s: { area: 0.11 }, name: ['이슬 렌즈', 'Dew Lens'], desc: ['공격 범위 +11%', '+11% area'] },
  speed: { icon: 'speed', c: '#9be86a', s: { speed: 0.08 }, name: ['바람 신발', 'Wind Shoes'], desc: ['이동 속도 +8%', '+8% move speed'] },
  hp: { icon: 'hp', c: '#ff8fae', s: { hp: 25, regen: 0.35 }, name: ['단단한 뿌리', 'Deep Root'], desc: ['최대 체력 +25, 조금씩 회복', '+25 health, slow healing'] },
  crit: { icon: 'crit', c: '#b9a2ff', s: { crit: 0.09 }, name: ['네잎클로버', 'Clover'], desc: ['치명타 확률 +9%', '+9% crit chance'] },
  luck: { icon: 'luck', c: '#ffe9a0', s: { luck: 0.2, xp: 0.08 }, name: ['별똥별', 'Shooting Star'], desc: ['행운 +20%, 경험치 +8%', '+20% luck, +8% experience'] },
  magnet: { icon: 'magnet', c: '#ffb357', s: { magnet: 0.4, bloom: 0.08 }, name: ['꿀단지', 'Honey Jar'], desc: ['빛씨를 40% 멀리서 끌어온다, 꽃 +8%', '+40% pickup range, +8% bloom'] },
};
export const FOES = {
  wisp: { hp: 13, spd: 2.5, r: 0.5, dmg: 6, xp: 1, name: ['잿방울', 'Ash Drop'] },
  runner: { hp: 11, spd: 4.5, r: 0.45, dmg: 6, xp: 1, name: ['달음이', 'Scamper'] },
  moth: { hp: 9, spd: 3.7, r: 0.5, dmg: 5, xp: 1, fly: 1, name: ['그을음나방', 'Soot Moth'] },
  slime: { hp: 75, spd: 1.9, r: 1, dmg: 11, xp: 4, name: ['잿덩이', 'Ash Lump'] },
  spitter: { hp: 34, spd: 1.9, r: 0.6, dmg: 8, xp: 3, name: ['시든꽃', 'Wilt'] },
  puffer: { hp: 30, spd: 3.1, r: 0.6, dmg: 18, xp: 3, name: ['부풀이', 'Puffer'] },
  beetle: { hp: 62, spd: 2.3, r: 0.8, dmg: 14, xp: 4, name: ['뿔딱정이', 'Horn Beetle'] },
  golem: { hp: 210, spd: 1.55, r: 1.15, dmg: 18, xp: 10, name: ['돌덩이', 'Stone Husk'] },
  stag: { hp: 17000, spd: 2.8, r: 1.6, dmg: 20, xp: 0, boss: 1, name: ['검은 사슴', 'The Hollow Stag'] },
  queen: { hp: 105000, spd: 2.5, r: 1.6, dmg: 20, xp: 0, boss: 1, fly: 1, name: ['나방 여왕', 'The Moth Queen'] },
  titan: { hp: 290000, spd: 1.5, r: 2.4, dmg: 28, xp: 0, boss: 1, name: ['잿더미 거인', 'The Ashen Titan'] },
};
export const STAGES = [
  { boss: 'stag', name: ['벚꽃 섬', 'Blossom Isle'], mix: [[0, 'wisp', 10], [18, 'runner', 4], [45, 'moth', 5], [75, 'slime', 2], [100, 'puffer', 2], [130, 'spitter', 2]] },
  { boss: 'queen', name: ['단풍 섬', 'Maple Isle'], mix: [[0, 'wisp', 7], [0, 'moth', 5], [0, 'runner', 4], [25, 'beetle', 3], [50, 'spitter', 3], [80, 'slime', 3], [115, 'golem', 1.3]] },
  { boss: 'titan', name: ['오로라 섬', 'Aurora Isle'], mix: [[0, 'runner', 7], [0, 'wisp', 5], [0, 'puffer', 3], [0, 'beetle', 3], [25, 'golem', 2], [50, 'moth', 7], [70, 'spitter', 3], [100, 'slime', 4]] },
];
// Lasting upgrades bought with petals between runs.
export const GARDEN = {
  might: { icon: 'might', max: 5, cost: 60, s: { might: 0.06 }, name: ['힘의 나무', 'Tree of Might'], desc: ['피해 +6%', '+6% damage'] },
  hp: { icon: 'hp', max: 5, cost: 40, s: { hp: 10 }, name: ['생명의 나무', 'Tree of Life'], desc: ['체력 +10', '+10 health'] },
  speed: { icon: 'speed', max: 4, cost: 60, s: { speed: 0.03 }, name: ['바람의 나무', 'Tree of Wind'], desc: ['속도 +3%', '+3% speed'] },
  haste: { icon: 'haste', max: 4, cost: 90, s: { haste: 0.04 }, name: ['새벽의 나무', 'Tree of Dawn'], desc: ['공격 속도 +4%', '+4% attack speed'] },
  xp: { icon: 'luck', max: 5, cost: 50, s: { xp: 0.05 }, name: ['별의 나무', 'Tree of Stars'], desc: ['경험치 +5%', '+5% experience'] },
  bloom: { icon: 'bloom', max: 5, cost: 50, s: { bloom: 0.07 }, name: ['꽃의 나무', 'Tree of Flowers'], desc: ['꽃 범위 +7%', '+7% bloom size'] },
  reroll: { icon: 'reroll', max: 4, cost: 80, s: { reroll: 1 }, name: ['선택의 나무', 'Tree of Choice'], desc: ['다시 뽑기 +1', '+1 reroll'] },
  revive: { icon: 'revive', max: 1, cost: 500, s: { revive: 1 }, name: ['봄의 나무', 'Tree of Spring'], desc: ['쓰러져도 한 번 일어난다', 'Rise once after falling'] },
};
export const LEVELS = [
  { name: ['봄바람', 'Spring Breeze'], desc: ['처음이라면 여기부터', 'Start here'], hp: 1, n: 1, dmg: 1, pay: 1 },
  { name: ['거센 바람', 'Hard Wind'], desc: ['적이 많고 튼튼하다. 꽃잎 1.5배', 'More and tougher foes. 1.5x petals'], hp: 1.45, n: 1.2, dmg: 1.3, pay: 1.5 },
  { name: ['잿빛 폭풍', 'Ashen Storm'], desc: ['각오한 사람만. 꽃잎 2.2배', 'Only if you mean it. 2.2x petals'], hp: 1.8, n: 1.35, dmg: 1.5, pay: 2.2 },
];
export const ACH = {
  first: { name: ['첫 꽃', 'First Flower'], desc: ['첫 번째 섬을 되살린다', 'Revive the first island'] },
  stage2: { name: ['단풍이 물들 때', 'When the Maples Turn'], desc: ['두 번째 섬을 되살린다', 'Revive the second island'] },
  win: { name: ['만개', 'Full Bloom'], desc: ['세 섬을 모두 되살린다', 'Revive all three islands'] },
  hard: { name: ['바람을 거슬러', 'Against the Wind'], desc: ['거센 바람에서 승리한다', 'Win on Hard Wind'] },
  storm: { name: ['폭풍이 지나고', 'After the Storm'], desc: ['잿빛 폭풍에서 승리한다', 'Win on Ashen Storm'] },
  evo: { name: ['피어나다', 'Blossomed'], desc: ['무기를 최종 형태로 만든다', 'Reach a final form'] },
  evo3: { name: ['세 송이', 'Three Flowers'], desc: ['한 판에 최종 형태 3개', 'Three final forms in one run'] },
  kills1k: { name: ['쓸어담기', 'Clean Sweep'], desc: ['한 판에 1,000마리 처치', 'Defeat 1,000 in one run'] },
  kills10k: { name: ['폭풍의 눈', 'Eye of the Storm'], desc: ['한 판에 10,000마리 처치', 'Defeat 10,000 in one run'] },
  combo200: { name: ['멈출 수 없어', 'Unstoppable'], desc: ['200연속 처치', 'A 200 combo'] },
  burst60: { name: ['한 방에', 'In One Breath'], desc: ['만개 한 번으로 60마리 처치', 'Defeat 60 with one Full Bloom'] },
  bloom80: { name: ['빈틈없이', 'Every Corner'], desc: ['보스 전에 섬의 70%를 꽃피운다', 'Bloom 70% of an island before its boss'] },
  buds: { name: ['세 봉오리', 'Three Buds'], desc: ['한 섬의 큰 봉오리를 모두 깨운다', 'Wake all three great buds on one island'] },
  nohit: { name: ['나비처럼', 'Like a Butterfly'], desc: ['보스를 한 대도 맞지 않고 이긴다', 'Beat a boss unharmed'] },
  rich: { name: ['꽃잎 부자', 'Petal Hoard'], desc: ['꽃잎을 모두 3,000장 모은다', 'Gather 3,000 petals in total'] },
  endless5: { name: ['끝없는 봄', 'Endless Spring'], desc: ['끝없는 정원에서 다섯 섬을 되살린다', 'Revive five islands in the Endless Garden'] },
};
