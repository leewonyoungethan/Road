// All game content. Text is stored next to the numbers it describes: [ko, en].

export const RUN = { length: 720, bossTimes: [210, 420, 630], slots: 6, passiveSlots: 6 };

// ---------------------------------------------------------------- weapons
// `lv` holds what each level after the first adds. Multiplicative keys are fractions (0.25 = +25%).
export const WEAPONS = {
  headlight: { n: ['헤드라이트', 'Headlights'], d: ['전방을 비춰 그림자를 태운다. 차가 향하는 곳이 곧 조준점.', 'Burn whatever is in front of you. Where you point the car is where you aim.'], col: '#ffe9b0', evo: ['xenon', 'supernova'],
    s: { dmg: 27, area: 17, half: 0.44 }, lv: [{ dmg: 0.25 }, { area: 0.15 }, { half: 0.22, dmg: 0.1 }, { dmg: 0.3 }, { area: 0.15, half: 0.15 }] },
  taillight: { n: ['브레이크등', 'Taillights'], d: ['뒤쪽에 붉은 빛을 쏜다. 쫓아오는 적을 느리게 만든다.', 'Red light behind you. Slows whatever is chasing.'], col: '#ff3b2f', evo: ['bumper', 'redgiant'],
    s: { dmg: 25, area: 12.5, half: 0.5, slow: 0.35 }, lv: [{ dmg: 0.3 }, { area: 0.18 }, { dmg: 0.3, slow: 0.12 }, { half: 0.25 }, { dmg: 0.4, area: 0.12 }] },
  underglow: { n: ['언더글로우', 'Underglow'], d: ['차 밑 네온이 가까이 온 적을 계속 태운다.', 'Neon under the chassis burns anything close.'], col: '#38f5c8', evo: ['turbo', 'corona'],
    s: { dmg: 21, area: 5.4 }, lv: [{ area: 0.15 }, { dmg: 0.35 }, { area: 0.15 }, { dmg: 0.35 }, { area: 0.2, dmg: 0.2 }] },
  siren: { n: ['경광등', 'Siren'], d: ['빨강과 파랑 광선이 차를 중심으로 회전한다.', 'Red and blue beams sweep around the car.'], col: '#4f7bff', evo: ['radio', 'redalert'],
    s: { dmg: 34, area: 12, count: 2, half: 0.17 }, lv: [{ dmg: 0.25 }, { area: 0.18 }, { count: 1 }, { dmg: 0.3 }, { half: 0.3, area: 0.1 }] },
  hazard: { n: ['비상등', 'Hazard Lights'], d: ['깜빡일 때마다 주황색 충격파가 적을 밀어낸다.', 'Each blink sends out an amber shockwave that shoves enemies back.'], col: '#ff9a1f', evo: ['capacitor', 'strobe'],
    s: { dmg: 34, area: 9.5, cd: 3 }, lv: [{ dmg: 0.3 }, { area: 0.2 }, { cd: -0.18 }, { dmg: 0.4 }, { cd: -0.18, area: 0.1 }] },
  flare: { n: ['조명탄', 'Flare Gun'], d: ['적 무리에 조명탄을 던져 땅을 불태운다.', 'Lobs flares into crowds and leaves the ground burning.'], col: '#ff5a6e', evo: ['magnet', 'meteor'],
    s: { dmg: 26, area: 3.6, cd: 2.7, count: 1, dur: 3 }, lv: [{ count: 1 }, { dmg: 0.25 }, { area: 0.2, dur: 0.2 }, { count: 1 }, { dmg: 0.3, cd: -0.15 }] },
  sparks: { n: ['드리프트 스파크', 'Drift Sparks'], d: ['드리프트하는 동안 관통하는 불꽃을 흩뿌린다.', 'Sprays piercing sparks for as long as you drift.'], col: '#ffb347', evo: ['tires', 'dragontail'],
    s: { dmg: 13, count: 2, cd: 0.09, pierce: 2 }, lv: [{ dmg: 0.25 }, { count: 1 }, { pierce: 2 }, { dmg: 0.35 }, { count: 1, dmg: 0.15 }] },
  firetrail: { n: ['불타는 타이어', 'Burnout'], d: ['달린 자리에 불길이 남는다.', 'Leaves a trail of fire wherever you drive.'], col: '#ff6a1a', evo: ['tank', 'hellway'],
    s: { dmg: 22, area: 1.7, dur: 2.6 }, lv: [{ dmg: 0.25 }, { dur: 0.3 }, { area: 0.2 }, { dmg: 0.35 }, { dur: 0.3, area: 0.15 }] },
  tesla: { n: ['테슬라 안테나', 'Tesla Antenna'], d: ['가까운 적에게 번개가 튀며 연쇄된다.', 'Lightning jumps from enemy to enemy.'], col: '#8fd8ff', evo: ['battery', 'stormchaser'],
    s: { dmg: 34, area: 13, cd: 1.1, count: 4 }, lv: [{ count: 2 }, { dmg: 0.3 }, { cd: -0.15 }, { count: 2, area: 0.12 }, { dmg: 0.4 }] },
  mirrorball: { n: ['미러볼', 'Mirrorball'], d: ['사방으로 꿰뚫는 광선을 쏜다. 분위기는 덤.', 'Fires piercing rays in every direction. Mood included.'], col: '#ff7bf2', evo: ['dice', 'saturday'],
    s: { dmg: 24, area: 17, cd: 0.95, count: 2 }, lv: [{ count: 1 }, { dmg: 0.3 }, { cd: -0.15 }, { count: 1 }, { dmg: 0.35, count: 1 }] },
  fireflies: { n: ['반딧불이', 'Fireflies'], d: ['알아서 적을 찾아가 쏘는 반딧불이 친구들.', 'Friendly fireflies that hunt on their own.'], col: '#c8ff5a', evo: ['freshener', 'milkyway'],
    s: { dmg: 27, area: 15, count: 3, cd: 0.5 }, lv: [{ count: 1 }, { dmg: 0.3 }, { count: 1 }, { dmg: 0.3, cd: -0.15 }, { count: 2 }] },
  horn: { n: ['경적', 'Horn'], d: ['앞쪽으로 음파를 쏴 기절시키고 껍질을 깬다.', 'A blast ahead that stuns and cracks shells.'], col: '#fff2d6', evo: ['bumper', 'trumpet'],
    s: { dmg: 60, area: 12, half: 0.66, cd: 2.8 }, lv: [{ dmg: 0.3 }, { area: 0.18 }, { cd: -0.18 }, { dmg: 0.35, half: 0.2 }, { cd: -0.15, area: 0.12 }] },
  speedcam: { n: ['과속 카메라', 'Speed Camera'], d: ['카메라를 떨어뜨린다. 적이 다가오면 플래시가 터진다.', 'Drops cameras that flash when something gets close.'], col: '#e8f1ff', evo: ['lens', 'paparazzi'],
    s: { dmg: 62, area: 6.5, cd: 3.6, dur: 14, count: 1 }, lv: [{ dmg: 0.25 }, { area: 0.18 }, { cd: -0.2 }, { dmg: 0.35 }, { cd: -0.2, area: 0.12 }] },
  sunstrike: { n: ['태양 위성', 'Solar Satellite'], d: ['궤도에서 모은 햇빛을 적이 가장 몰린 곳에 내리꽂는다.', 'Drops stored sunlight from orbit where the crowd is thickest.'], col: '#fff6c2', evo: ['xenon', 'daybreak'],
    s: { dmg: 110, area: 4.4, cd: 4.6, count: 1 }, lv: [{ dmg: 0.25 }, { cd: -0.15 }, { area: 0.2 }, { count: 1 }, { dmg: 0.4, cd: -0.1 }] },
};
export const EVOS = {
  supernova: { of: 'headlight', n: ['초신성', 'Supernova'], d: ['헤드라이트에 죽은 적이 폭발한다.', 'Enemies killed by the headlights explode.'], m: { dmg: 1.7, area: 1.15, half: 1.15 } },
  redgiant: { of: 'taillight', n: ['적색거성', 'Red Giant'], d: ['붉은 빛이 적을 끌어당겨 태운다.', 'The red light drags enemies in and burns them.'], m: { dmg: 2, area: 1.25, half: 1.25 } },
  corona: { of: 'underglow', n: ['코로나', 'Corona'], d: ['빨리 달릴수록 더 넓고 뜨겁게 타오른다.', 'Burns wider and hotter the faster you go.'], m: { dmg: 1.7, area: 1.3 } },
  redalert: { of: 'siren', n: ['적색경보', 'Red Alert'], d: ['광선이 두 개 늘고 훨씬 빨리 돈다.', 'Two more beams, spinning much faster.'], m: { dmg: 1.45, area: 1.15, half: 1.25 }, a: { count: 2 } },
  strobe: { of: 'hazard', n: ['스트로브 종말', 'Strobe Apocalypse'], d: ['쉴 새 없이 점멸하며 맞은 적을 기절시킨다.', 'Blinks relentlessly and stuns whatever it hits.'], m: { dmg: 1.4, area: 1.25, cd: 0.5 } },
  meteor: { of: 'flare', n: ['유성우', 'Meteor Shower'], d: ['조명탄이 운석처럼 떨어져 폭발한다.', 'Flares fall like meteors and explode on impact.'], m: { dmg: 1.6, area: 1.35, cd: 0.8 }, a: { count: 2 } },
  dragontail: { of: 'sparks', n: ['용의 꼬리', "Dragon's Tail"], d: ['부스트와 하이빔 중에도 불꽃이 쏟아진다.', 'Sparks also pour out while boosting and during High Beam.'], m: { dmg: 1.8 }, a: { count: 2, pierce: 3 } },
  hellway: { of: 'firetrail', n: ['지옥행 고속도로', 'Highway to Hell'], d: ['더 넓고 오래 타며, 불길이 적의 발을 묶는다.', 'Wider, longer, and the fire holds enemies in place.'], m: { dmg: 1.9, area: 1.5, dur: 1.6 } },
  stormchaser: { of: 'tesla', n: ['폭풍 추적자', 'Storm Chaser'], d: ['번개가 화면 끝까지 연쇄된다.', 'Lightning chains to the edge of the screen.'], m: { dmg: 1.6, area: 1.35, cd: 0.8 }, a: { count: 8 } },
  saturday: { of: 'mirrorball', n: ['토요일 밤의 열기', 'Saturday Night'], d: ['무지개 광선이 두 배. 치명타 확률도 크게 오른다.', 'Twice the rays, in every colour, with far more crits.'], m: { dmg: 1.4, area: 1.2 }, a: { count: 5 } },
  milkyway: { of: 'fireflies', n: ['은하수', 'Milky Way'], d: ['반딧불이 떼가 별의 강이 된다.', 'The swarm becomes a river of stars.'], m: { dmg: 1.5, area: 1.3, cd: 0.75 }, a: { count: 6 } },
  trumpet: { of: 'horn', n: ['심판의 나팔', 'Last Trumpet'], d: ['경적이 전방위로 울려 퍼진다.', 'The blast goes out in every direction.'], m: { dmg: 1.8, area: 1.2, half: 9 } },
  paparazzi: { of: 'speedcam', n: ['파파라치', 'Paparazzi'], d: ['한 번에 세 대. 플래시가 세 번씩 터진다.', 'Three at a time, and each one flashes three times.'], m: { dmg: 1.1, area: 1.15 }, a: { count: 2 } },
  daybreak: { of: 'sunstrike', n: ['여명', 'Daybreak'], d: ['햇빛 기둥이 적을 쫓아다니며 태운다.', 'The pillar of sunlight chases enemies down.'], m: { dmg: 1.25, area: 1.25 } },
};

// ---------------------------------------------------------------- passives (per level)
export const PASSIVES = {
  xenon: { n: ['제논 전구', 'Xenon Bulb'], st: { dmg: 0.1 } },
  lens: { n: ['광각 렌즈', 'Wide Lens'], st: { area: 0.08 } },
  capacitor: { n: ['축전기', 'Capacitor'], st: { haste: 0.09 } },
  battery: { n: ['대용량 배터리', 'Big Battery'], st: { dur: 0.15 } },
  turbo: { n: ['터보차저', 'Turbocharger'], st: { speed: 0.06 } },
  tires: { n: ['세미슬릭 타이어', 'Semi-slicks'], st: { drift: 0.15 } },
  bumper: { n: ['강철 범퍼', 'Steel Bumper'], st: { armor: 1, ram: 0.2 } },
  tank: { n: ['보조 연료통', 'Spare Tank'], st: { hp: 0.15 } },
  freshener: { n: ['방향제', 'Air Freshener'], st: { regen: 0.35 } },
  magnet: { n: ['자석 안테나', 'Magnet Antenna'], st: { magnet: 0.35 } },
  dice: { n: ['털 주사위', 'Fuzzy Dice'], st: { luck: 0.1, crit: 0.04 } },
  radio: { n: ['라디오', 'Car Radio'], st: { xp: 0.08, bolts: 0.08 } },
};
export const STAT_TEXT = {
  dmg: ['피해량', 'damage'], area: ['범위', 'area'], half: ['광선 폭', 'beam width'], cd: ['재사용 시간', 'cooldown'], count: ['개수', 'count'], dur: ['지속 시간', 'duration'], slow: ['둔화', 'slow'], pierce: ['관통', 'pierce'],
  haste: ['발동 속도', 'fire rate'], speed: ['최고 속도', 'top speed'], drift: ['드리프트 충전', 'drift charge'], armor: ['방어', 'armor'], ram: ['충돌 피해', 'ram damage'], hp: ['최대 내구도', 'max health'], regen: ['초당 수리', 'repair per sec'],
  magnet: ['획득 범위', 'pickup range'], luck: ['행운', 'luck'], crit: ['치명타 확률', 'crit chance'], xp: ['경험치', 'XP'], bolts: ['볼트 획득', 'bolts'],
};
export const FLAT = new Set(['count', 'pierce', 'armor', 'regen']);

// ---------------------------------------------------------------- relics: run-defining rules
export const RELICS = {
  speedo: { n: ['고장난 속도계', 'Broken Speedometer'], d: ['빨리 달릴수록 피해량 증가 (최대 +60%)', 'The faster you drive, the more damage you deal (up to +60%)'] },
  glass: { n: ['유리 섀시', 'Glass Chassis'], d: ['피해량 +60%, 최대 내구도 -40%', '+60% damage, -40% max health'] },
  bloodfuel: { n: ['그림자 연료', 'Shadow Fuel'], d: ['하이빔 중 처치 시 내구도 1 회복', 'Kills during High Beam repair 1 health'] },
  overcharge: { n: ['과충전 회로', 'Overcharged Circuit'], d: ['하이빔 피해량 +50%, 지속 시간 +40%', 'High Beam deals +50% damage and lasts 40% longer'] },
  echo: { n: ['쌍둥이 빛', 'Twin Light'], d: ['하이빔이 뒤쪽으로도 나간다', 'High Beam also fires behind you'] },
  ashcloud: { n: ['잿더미 폭발', 'Volatile Ash'], d: ['처치한 적이 18% 확률로 폭발', 'Enemies have an 18% chance to explode on death'] },
  roadrage: { n: ['보복 운전', 'Road Rage'], d: ['충돌로 처치할 때마다 6초간 피해량 +3% (최대 +75%)', 'Each ram kill gives +3% damage for 6s (up to +75%)'] },
  blackbox: { n: ['블랙박스', 'Black Box'], d: ['파괴되면 내구도 50%로 한 번 부활', 'Come back once with 50% health'] },
  mothlamp: { n: ['끈적한 빛', 'Sticky Light'], d: ['헤드라이트를 받은 적이 35% 느려진다', 'Enemies in your headlights are 35% slower'] },
  longnight: { n: ['긴 밤', 'Long Night'], d: ['적 +25%, 경험치 +35%', '+25% enemies, +35% XP'] },
  fork: { n: ['갈림길', 'Fork in the Road'], d: ['레벨업 선택지 +1', '+1 choice on every level up'] },
  chrome: { n: ['크롬 도금', 'Chrome Plating'], d: ['8초 동안 안 맞으면 다음 피해 1회 무효', 'After 8s unharmed, the next hit is blocked'] },
  solar: { n: ['태양광 패널', 'Solar Panel'], d: ['120마리 처치마다 섬광이 화면을 뒤덮는다', 'Every 120 kills, a flash scorches the whole screen'] },
  towhook: { n: ['견인 고리', 'Tow Hook'], d: ['3단계 하이빔 발동 시 모든 경험치를 끌어온다', 'A tier 3 High Beam pulls in every ember on the map'] },
  ghostplate: { n: ['유령 번호판', 'Ghost Plates'], d: ['드리프트 중 받는 피해 -50%', 'Take 50% less damage while drifting'] },
  plow: { n: ['제설 삽날', 'Snowplow'], d: ['충돌 피해 +150%, 충돌해도 속도가 줄지 않는다', '+150% ram damage and ramming never slows you'] },
  insomnia: { n: ['불면증', 'Insomnia'], d: ['1분마다 피해량 +4%', '+4% damage for every minute survived'] },
  cruise: { n: ['크루즈 컨트롤', 'Cruise Control'], d: ['모든 무기의 발동 속도 +25%', 'All weapons fire 25% faster'] },
};

// ---------------------------------------------------------------- enemies
export const ENEMIES = {
  shade: { n: ['그림자', 'Shade'], d: ['가장 흔한 놈. 하지만 절대 혼자 오지 않는다.', 'The most common kind. Never alone.'], hp: 13, spd: 5.6, dmg: 7, r: 0.75, xp: 1, eye: '#ff4d5e', lit: '#6b2a8c' },
  skitter: { n: ['스멀이', 'Skitter'], d: ['작고 빠르다. 지그재그로 달려든다.', 'Small, fast, and never runs straight.'], hp: 8, spd: 11, dmg: 5, r: 0.55, xp: 1, eye: '#ffb13d', lit: '#8c4a1e' },
  husk: { n: ['허깨비', 'Husk'], d: ['느리지만 단단하다. 들이받으면 차가 손해다.', 'Slow and solid. Ramming it hurts you more.'], hp: 60, spd: 3.9, dmg: 12, r: 1.35, xp: 5, eye: '#ff3a3a', lit: '#7a1f3d', heavy: 1 },
  moth: { n: ['등불나방', 'Lamp Moth'], d: ['빛에 끌린다. 부딪히면 헤드라이트가 잠시 어두워진다.', 'Drawn to light. Dims your headlights when it hits.'], hp: 16, spd: 9, dmg: 4, r: 0.7, xp: 2, eye: '#b9fff0', lit: '#4a8f8a', fly: 1 },
  stalker: { n: ['응시자', 'Stalker'], d: ['빛을 받으면 얼어붙는다. 눈을 떼면 무섭게 빠르다.', 'Freezes in the light. Terrifyingly fast out of it.'], hp: 46, spd: 13.5, dmg: 13, r: 0.8, xp: 4, eye: '#ffffff', lit: '#8a93ad' },
  spitter: { n: ['침뱉이', 'Spitter'], d: ['멀찍이서 어둠 덩어리를 뱉는다.', 'Keeps its distance and spits clots of darkness.'], hp: 30, spd: 5, dmg: 8, r: 0.85, xp: 3, eye: '#d06bff', lit: '#5a2c9c' },
  charger: { n: ['뿔짐승', 'Gorer'], d: ['멈춰 서서 겨눈 뒤 일직선으로 돌진한다.', 'Stops, takes aim, and charges in a straight line.'], hp: 52, spd: 5.5, dmg: 13, r: 1.1, xp: 5, eye: '#ff7a2e', lit: '#7d3b22', heavy: 1 },
  splitter: { n: ['불어난 것', 'Brood'], d: ['죽으면 스멀이 셋으로 갈라진다.', 'Breaks into three skitters when it dies.'], hp: 44, spd: 4.8, dmg: 9, r: 1.05, xp: 3, eye: '#ffe14d', lit: '#7c6a1f' },
  shell: { n: ['껍질', 'Carapace'], d: ['껍질이 빛을 막는다. 들이받거나 하이빔, 경적으로 깨자.', 'Its shell blocks light. Ram it, or use High Beam or the horn.'], hp: 55, spd: 5, dmg: 11, r: 1.1, xp: 5, eye: '#5cc8ff', lit: '#2b5c84', shell: 1 },
  tick: { n: ['폭탄벌레', 'Blister'], d: ['가까이 오면 부풀어 터진다. 주변 적도 함께 날아간다.', 'Swells and bursts when close. Takes its friends with it.'], hp: 24, spd: 8.4, dmg: 22, r: 0.8, xp: 3, eye: '#ff2f7d', lit: '#8c1f4a' },
  // bosses
  stag: { n: ['검은 사슴', 'The Black Stag'], d: ['숲의 주인. 뿔이 땅에 끌리면 피할 준비를 하자.', 'Lord of the forest. When it lowers its antlers, move.'], hp: 2600, spd: 6.4, dmg: 24, r: 2.7, xp: 0, eye: '#ff3b2f', lit: '#5b2338', boss: 1, heavy: 1 },
  mother: { n: ['어미나방', 'Mother Moth'], d: ['날개 가루가 모든 빛을 먹어치운다.', 'The dust from her wings eats every light.'], hp: 2500, spd: 7.5, dmg: 18, r: 2.6, xp: 0, eye: '#a8ffe9', lit: '#3f7f86', boss: 1, heavy: 1, fly: 1 },
  convoy: { n: ['유령 트럭', 'The Phantom Rig'], d: ['운전석은 비어 있다. 경적 소리가 들리면 이미 늦었다.', 'Nobody at the wheel. If you hear the horn, it is too late.'], hp: 3000, spd: 17, dmg: 28, r: 2.8, xp: 0, eye: '#ffd27a', lit: '#46505e', boss: 1, heavy: 1 },
  widow: { n: ['가로등 과부', 'The Lamplight Widow'], d: ['꺼진 가로등을 다리 삼아 걷는다.', 'Walks on legs made of dead streetlights.'], hp: 2800, spd: 6, dmg: 20, r: 2.7, xp: 0, eye: '#ff6bd6', lit: '#5a2c66', boss: 1, heavy: 1 },
  eclipse: { n: ['월식', 'The Eclipse'], d: ['이것이 하늘에 있는 한 아침은 오지 않는다.', 'Morning will not come while it hangs in the sky.'], hp: 9500, spd: 4.6, dmg: 26, r: 4.2, xp: 0, eye: '#ffb03a', lit: '#5c1530', boss: 1, heavy: 1, fly: 1 },
};
export const ENEMY_KEYS = Object.keys(ENEMIES);

// ---------------------------------------------------------------- maps
const waves = (extra) => [
  { t: 0, n: 26, rate: 1.6, mix: { shade: 1 } },
  { t: 45, n: 44, rate: 2.5, mix: { shade: 1, skitter: 0.5 } },
  { t: 90, n: 62, rate: 3, mix: { shade: 1, skitter: 0.7, moth: 0.25, [extra[0]]: 0.05 } },
  { t: 150, n: 84, rate: 3.8, mix: { shade: 1, skitter: 0.7, husk: 0.12, spitter: 0.1, [extra[0]]: 0.12 } },
  { t: 240, n: 120, rate: 4.8, mix: { shade: 1, skitter: 0.8, husk: 0.2, moth: 0.4, stalker: 0.15, [extra[1]]: 0.2 } },
  { t: 330, n: 155, rate: 5.8, mix: { shade: 0.9, skitter: 1, husk: 0.25, tick: 0.2, spitter: 0.18, [extra[1]]: 0.3 } },
  { t: 430, n: 200, rate: 7, mix: { shade: 0.8, skitter: 1, husk: 0.35, stalker: 0.25, charger: 0.2, shell: 0.25, splitter: 0.2 } },
  { t: 530, n: 250, rate: 8.2, mix: { skitter: 1, husk: 0.5, tick: 0.3, spitter: 0.22, shell: 0.3, charger: 0.25, [extra[0]]: 0.5 } },
  { t: 620, n: 210, rate: 7, mix: { shade: 1, skitter: 1, husk: 0.4, moth: 0.4 } },
  { t: 720, n: 300, rate: 11, mix: { husk: 1, skitter: 1, stalker: 0.4, charger: 0.4, shell: 0.4, tick: 0.4 } },
];
export const MAPS = {
  pine: { n: ['검은숲 국도', 'Blackwood Route'], d: ['오래된 침엽수림. 나무 사이에서 눈이 반짝인다.', 'Old pines, and eyes between them.'], grip: 1, density: 0.5, bosses: ['stag', 'mother', 'eclipse'], waves: waves(['charger', 'stalker']),
    props: [{ k: 'pine', w: 0.5, r: 0.7 }, { k: 'bigpine', w: 0.17, r: 1.1, hard: 1 }, { k: 'stump', w: 0.1, r: 0.6 }, { k: 'rock', w: 0.13, r: 1.3, hard: 1 }, { k: 'bush', w: 0.1, r: 0.6 }, { k: 'sign', w: 0.16, r: 0.4, road: 1 }, { k: 'mailbox', w: 0.12, r: 0.4, road: 1, loot: 1 }, { k: 'lamp', w: 0.24, r: 0.3, road: 1 }, { k: 'post', w: 0.4, r: 0.25, road: 1 }],
    pal: { ground: '#1d2b22', ground2: '#121d1a', road: '#2a2d33', fog: '#0a1420', moon: '#5f86c9', amb: '#131f33', accent: '#7fb0ff' } },
  desert: { n: ['신기루 분지', 'Mirage Basin'], d: ['모래 위라 조금 미끄럽다. 유령 트럭이 다니는 길.', 'Loose sand and a phantom rig on the road.'], grip: 0.78, density: 0.34, bosses: ['convoy', 'stag', 'eclipse'], waves: waves(['splitter', 'tick']), hpMul: 1.12,
    props: [{ k: 'cactus', w: 0.42, r: 0.6 }, { k: 'mesa', w: 0.15, r: 2, hard: 1 }, { k: 'rock', w: 0.18, r: 1.3, hard: 1 }, { k: 'skull', w: 0.07, r: 0.6 }, { k: 'bush', w: 0.18, r: 0.6 }, { k: 'sign', w: 0.2, r: 0.4, road: 1 }, { k: 'barrel', w: 0.16, r: 0.5, road: 1, loot: 1 }, { k: 'post', w: 0.45, r: 0.25, road: 1 }],
    pal: { ground: '#4a3527', ground2: '#33231d', road: '#322e30', fog: '#1c1018', moon: '#c98a6a', amb: '#2b1a22', accent: '#ffa765' } },
  snow: { n: ['화이트아웃 고개', 'Whiteout Pass'], d: ['얼어붙은 길. 잘 미끄러지는 만큼 드리프트도 잘 걸린다.', 'Frozen road. It slides, and so do you.'], grip: 0.5, density: 0.44, bosses: ['mother', 'convoy', 'eclipse'], waves: waves(['shell', 'stalker']), hpMul: 1.25,
    props: [{ k: 'snowpine', w: 0.5, r: 0.7 }, { k: 'icerock', w: 0.18, r: 1.4, hard: 1 }, { k: 'stump', w: 0.08, r: 0.6 }, { k: 'snowman', w: 0.05, r: 0.7, loot: 1 }, { k: 'snowdrift', w: 0.19, r: 0.8 }, { k: 'sign', w: 0.16, r: 0.4, road: 1 }, { k: 'mailbox', w: 0.12, r: 0.4, road: 1, loot: 1 }, { k: 'post', w: 0.5, r: 0.25, road: 1 }],
    pal: { ground: '#7f93ab', ground2: '#5d718c', road: '#454f5e', fog: '#16202f', moon: '#7fa6d9', amb: '#1a2740', accent: '#a9dcff' } },
  city: { n: ['정전 도시', 'Blackout City'], d: ['불이 꺼진 도시. 네온만 살아남았다.', 'The power is out. Only the neon survived.'], grip: 0.92, density: 0.42, bosses: ['widow', 'convoy', 'eclipse'], waves: waves(['stalker', 'shell']), hpMul: 1.4,
    props: [{ k: 'wreck', w: 0.17, r: 1.8, hard: 1 }, { k: 'crate', w: 0.2, r: 0.9 }, { k: 'barrier', w: 0.12, r: 1.1, hard: 1 }, { k: 'shop', w: 0.07, r: 3.2, hard: 1 }, { k: 'neon', w: 0.13, r: 0.7 }, { k: 'vending', w: 0.08, r: 0.8, loot: 1 }, { k: 'hydrant', w: 0.1, r: 0.4 }, { k: 'dumpster', w: 0.13, r: 1.3, hard: 1 }, { k: 'lamp', w: 0.4, r: 0.3, road: 1 }, { k: 'cone', w: 0.3, r: 0.4, road: 1 }, { k: 'vending', w: 0.08, r: 0.8, road: 1, loot: 1 }],
    pal: { ground: '#23232f', ground2: '#191a26', road: '#1d1f29', fog: '#120d1f', moon: '#7a62c9', amb: '#1c1533', accent: '#ff6bd6' } },
};
export const MAP_KEYS = Object.keys(MAPS);

// ---------------------------------------------------------------- cars
export const CARS = {
  dusty: { n: ['더스티', 'Dusty'], d: ['낡았지만 믿음직한 해치백.', 'An old hatchback that has never let you down.'], perk: ['레벨 5마다 피해량 +2%', '+2% damage every 5 levels'], w: 'headlight', hp: 100, spd: 17, turn: 1, st: {}, body: 'hatch', col: '#e8643c', cost: 0 },
  comet: { n: ['코멧', 'Comet'], d: ['빠르고 얇다. 드리프트를 위해 태어났다.', 'Fast and fragile. Born sideways.'], perk: ['드리프트 충전 +35%', '+35% drift charge'], w: 'sparks', hp: 75, spd: 19.5, turn: 1.15, st: { drift: 0.35 }, body: 'sports', col: '#e8edf5', cost: 600 },
  brick: { n: ['브릭', 'Brick'], d: ['길이 없으면 만들면 된다.', 'If there is no road, it makes one.'], perk: ['충돌 피해 +100%, 방어 +1', '+100% ram damage, +1 armor'], w: 'horn', hp: 125, spd: 15.2, turn: 0.86, st: { ram: 1, armor: 1 }, body: 'pickup', col: '#4a7a52', cost: 900 },
  unit9: { n: ['9호차', 'Unit 9'], d: ['마지막 무전은 새벽 3시였다.', 'The last radio call was at 3 AM.'], perk: ['발동 속도 +12%', '+12% fire rate'], w: 'siren', hp: 110, spd: 17.5, turn: 1, st: { haste: 0.12 }, body: 'police', col: '#f2f4f7', cost: 1500 },
  beetle: { n: ['딱정이', 'Beetle'], d: ['트렁크에 반딧불이가 산다.', 'Fireflies live in the trunk.'], perk: ['행운 +20%, 획득 범위 +50%', '+20% luck, +50% pickup range'], w: 'fireflies', hp: 95, spd: 16.5, turn: 1.1, st: { luck: 0.2, magnet: 0.5 }, body: 'beetle', col: '#7fc6a4', cost: 2200 },
  sundae: { n: ['선데이', 'Sundae'], d: ['아이스크림은 녹았지만 음악은 멈추지 않는다.', 'The ice cream melted. The music never stopped.'], perk: ['범위 +20%, 경험치 +10%', '+20% area, +10% XP'], w: 'mirrorball', hp: 125, spd: 14.8, turn: 0.9, st: { area: 0.2, xp: 0.1 }, body: 'van', col: '#ffb8cf', cost: 3000 },
  hearse: { n: ['막차', 'Last Ride'], d: ['손님이 아직 뒤에 타고 있다.', 'The passenger is still in the back.'], perk: ['40마리 처치마다 내구도 3 회복', 'Repairs 3 health every 40 kills'], w: 'taillight', hp: 90, spd: 16.8, turn: 0.95, st: {}, body: 'hearse', col: '#23252e', cost: 4000 },
  volt: { n: ['볼트 88', 'Volt 88'], d: ['시속 88마일에서 무슨 일이 생긴다고 한다.', 'They say something happens at 88.'], perk: ['하이빔 피해량 +30%, 지속 +25%', 'High Beam: +30% damage, +25% duration'], w: 'tesla', hp: 85, spd: 18.5, turn: 1.05, st: {}, body: 'wedge', col: '#b9c2cc', cost: 6000 },
};
export const CAR_KEYS = Object.keys(CARS);

// ---------------------------------------------------------------- permanent garage upgrades
export const GARAGE = {
  power: { n: ['발전기', 'Alternator'], st: { dmg: 0.04 }, max: 8, cost: 80 },
  frame: { n: ['보강 프레임', 'Reinforced Frame'], st: { hp: 0.06 }, max: 8, cost: 60 },
  engine: { n: ['엔진 튜닝', 'Engine Tune'], st: { speed: 0.02 }, max: 5, cost: 90 },
  reflector: { n: ['반사판', 'Reflector'], st: { area: 0.03 }, max: 5, cost: 110 },
  relay: { n: ['릴레이', 'Relay'], st: { haste: 0.03 }, max: 5, cost: 130 },
  suspension: { n: ['서스펜션', 'Suspension'], st: { drift: 0.06 }, max: 5, cost: 70 },
  plating: { n: ['장갑판', 'Plating'], st: { armor: 1 }, max: 3, cost: 220 },
  toolbox: { n: ['공구함', 'Toolbox'], st: { regen: 0.15 }, max: 5, cost: 120 },
  charm: { n: ['룸미러 부적', 'Mirror Charm'], st: { luck: 0.05 }, max: 5, cost: 100 },
  tape: { n: ['믹스테이프', 'Mixtape'], st: { xp: 0.03 }, max: 6, cost: 90 },
  toll: { n: ['하이패스', 'Toll Pass'], st: { bolts: 0.1 }, max: 5, cost: 80 },
  reroll: { n: ['유턴', 'U-Turn'], st: { reroll: 1 }, max: 5, cost: 100 },
};
export const EXTRA_STAT = { reroll: ['레벨업 새로고침', 'level-up rerolls'] };

// ---------------------------------------------------------------- difficulty ladder: each night adds one rule on top of the previous ones
export const NIGHTS = [
  ['첫 번째 밤. 길을 익히자.', 'The first night. Learn the road.'],
  ['적 체력 +25%', 'Enemies have +25% health'],
  ['적 이동 속도 +10%', 'Enemies are 10% faster'],
  ['정예가 두 배로 자주 나타난다', 'Elites appear twice as often'],
  ['적 피해량 +30%', 'Enemies deal +30% damage'],
  ['보스 체력 +50%', 'Bosses have +50% health'],
  ['적이 30% 더 많다', '30% more enemies'],
  ['주유소 수리량 절반', 'Stations repair half as much'],
  ['적 체력 +40%', 'Enemies have another +40% health'],
  ['월식이 둘이다', 'There are two Eclipses'],
];

// ---------------------------------------------------------------- achievements: check(save, run|null)
export const ACHIEVEMENTS = [
  ['first', ['첫 시동', 'Ignition'], ['첫 주행을 마친다', 'Finish your first drive'], (s) => s.runs >= 1],
  ['boss1', ['숲의 주인', 'Trophy'], ['보스를 처치한다', 'Defeat a boss'], (s) => s.bosses >= 1],
  ['dawn', ['아침이 왔다', 'Good Morning'], ['새벽까지 살아남는다', 'Survive until dawn'], (s) => s.wins >= 1],
  ['dawn4', ['네 개의 아침', 'Four Sunrises'], ['모든 지역에서 새벽을 본다', 'See the dawn on every route'], (s) => MAP_KEYS.every((m) => (s.best[m] || 0) >= 1)],
  ['kill500', ['불 켜면 사라져', 'Lights On'], ['한 판에 1,000마리 처치', 'Defeat 1,000 in one drive'], (s, r) => r && r.kills >= 1000],
  ['kill3000', ['광명', 'Enlightenment'], ['한 판에 4,000마리 처치', 'Defeat 4,000 in one drive'], (s, r) => r && r.kills >= 4000],
  ['total20k', ['어둠의 천적', 'Natural Predator'], ['누적 30,000마리 처치', 'Defeat 30,000 in total'], (s) => s.kills >= 30000],
  ['evo1', ['개조 완료', 'Aftermarket'], ['무기를 진화시킨다', 'Evolve a weapon'], (s) => s.evos.length >= 1],
  ['evo3', ['불법 개조', 'Not Street Legal'], ['한 판에 무기 3개를 진화', 'Evolve three weapons in one drive'], (s, r) => r && r.evos >= 3],
  ['evoall', ['튜닝의 끝', 'Full Catalogue'], ['모든 진화를 발견한다', 'Discover every evolution'], (s) => s.evos.length >= Object.keys(EVOS).length],
  ['drift3', ['옆으로 가는 차', 'Sideways'], ['한 판에 3단계 하이빔 30회', 'Fire 30 tier 3 High Beams in one drive'], (s, r) => r && r.tier3 >= 30],
  ['longdrift', ['관성의 법칙', 'Inertia'], ['8초 동안 끊김 없이 드리프트', 'Hold a single drift for 8 seconds'], (s, r) => r && r.longestDrift >= 8],
  ['ram300', ['인간 제설차', 'Roadkill'], ['한 판에 300마리를 들이받아 처치', 'Ram 300 enemies to death in one drive'], (s, r) => r && r.ramKills >= 300],
  ['nohit', ['무사고', 'Clean Record'], ['3분 동안 피해를 받지 않는다', 'Go 3 minutes without taking damage'], (s, r) => r && r.bestNoHit >= 180],
  ['station5', ['단골손님', 'Regular'], ['한 판에 주유소 4곳을 켠다', 'Light up 4 stations in one drive'], (s, r) => r && r.stations >= 4],
  ['bolts5k', ['볼트 부자', 'Nuts and Bolts'], ['볼트를 누적 10,000개 모은다', 'Collect 10,000 bolts in total'], (s) => s.earned >= 10000],
  ['cars4', ['차고가 좁다', 'Getting Crowded'], ['차 4대를 보유한다', 'Own 4 cars'], (s) => s.cars.length >= 4],
  ['cars8', ['수집가', 'Collector'], ['모든 차를 보유한다', 'Own every car'], (s) => s.cars.length >= CAR_KEYS.length],
  ['night5', ['불면의 밤', 'Sleepless'], ['5번째 밤을 넘긴다', 'Clear Night 5'], (s) => s.night > 5],
  ['night10', ['하이빔', 'HIGHBEAM'], ['10번째 밤을 넘긴다', 'Clear Night 10'], (s) => s.night > 10],
  ['endless', ['해가 뜨기 싫다', 'Night Owl'], ['새벽 이후 5분을 더 버틴다', 'Last 5 more minutes after dawn'], (s, r) => r && r.won && r.time >= RUN.length + 300],
  ['lvl60', ['만렙 운전자', 'Veteran'], ['60레벨에 도달한다', 'Reach level 60'], (s, r) => r && r.level >= 60],
  ['daily', ['오늘의 배달', 'Daily Commute'], ['오늘의 주행을 완료한다', 'Finish a Daily Drive'], (s, r) => r && r.daily],
  ['relic6', ['글러브박스 만원', 'Glovebox Full'], ['한 판에 부품 6개를 모은다', 'Hold 6 parts in one drive'], (s, r) => r && r.relics >= 6],
];

// Unlock rule for maps: reach the given run time on the previous one.
export const MAP_UNLOCK = { pine: null, desert: ['pine', 300], snow: ['desert', 360], city: ['snow', 420] };
