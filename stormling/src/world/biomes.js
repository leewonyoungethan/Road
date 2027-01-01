// Prefabs (how pieces assemble into destructible things) and the five islands.
const PI = Math.PI;
// part: [piece, x, y, z, ry, sx, sy, sz, tint, rx, rz]
const P = (n, x = 0, y = 0, z = 0, ry = 0, s = 1, tint, rx = 0, rz = 0) => Array.isArray(s) ? [n, x, y, z, ry, s[0], s[1], s[2], tint, rx, rz] : [n, x, y, z, ry, s, s, s, tint, rx, rz];
const ROOFS = [0xe8553d, 0xf07f3c, 0x4f8fd6, 0x8a5fc0, 0x3fae8c, 0xe0456a];

function house(n, floors, k, roofTint, wallTint) {
  const o = [], H = 3, L = 4 * n, th = Math.atan2(2.1, 2);
  for (let i = 0; i < n; i++) o.push(P('floor', -L / 2 + 2 + i * 4, -0.25, 0, 0, [1.06, 1, 1.06]));
  for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
    const x = -L / 2 + 2 + i * 4, y = 0.1 + f * H;
    o.push(P(f === 0 && i === Math.floor(n / 2) ? k.door : k.wall, x, y, 2, 0, 1, wallTint), P(k.wall, x, y, -2, PI, 1, wallTint));
  }
  for (let f = 0; f < floors; f++) { const y = 0.1 + f * H; o.push(P(k.wall, L / 2, y, 0, PI / 2, 1, wallTint), P(k.wall, -L / 2, y, 0, -PI / 2, 1, wallTint)); }
  const y = 0.1 + floors * H;
  o.push(P(k.gable, L / 2, y, 0, PI / 2, 1, wallTint), P(k.gable, -L / 2, y, 0, -PI / 2, 1, wallTint));
  for (let i = 0; i < n; i++) { const x = -L / 2 + 2 + i * 4; o.push(P(k.roof, x, y + 1.02, 1.17, 0, 1, roofTint, th), P(k.roof, x, y + 1.02, -1.17, PI, 1, roofTint, th)); if (k.ridge) o.push(P(k.ridge, x, y + 2.06, 0, 0, 1, roofTint)); }
  if (k.chimney) o.push(P('chimney', L / 2 - 1.1, y + 0.9, -0.8));
  return o;
}
const MED = { wall: 'w_win', door: 'w_door', gable: 'w_gable', roof: 'roof', ridge: 'ridge', chimney: 1 };
const LOG = { wall: 'logwall', door: 'logdoor', gable: 'loggable', roof: 'snowroof', chimney: 1 };
function pagoda(floors, tint) { const o = []; let y = 0, s = 1; o.push(P('floor', 0, -0.2, 0, 0, [1.4, 1.5, 1.4])); for (let f = 0; f < floors; f++) { for (let i = 0; i < 4; i++) o.push(P(f === 0 && i === 0 ? 'jdoor' : 'jwall', Math.sin(i * PI / 2) * 2 * s, y + 0.3, Math.cos(i * PI / 2) * 2 * s, i * PI / 2, [s, 1, s])); for (let i = 0; i < 4; i++) o.push(P('jroof', 0, y + 3.2, 0, i * PI / 2, [s, 1, s], tint)); y += 3.7; s *= 0.87; } o.push(P('jtop', 0, y + 1, 0)); return o; }
function towerP(n, roof, tint, wt) { const o = []; for (let i = 0; i < n; i++) o.push(P('tower', 0, i * 4, 0, i * 1.7, 1, wt)); o.push(P('towertop', 0, n * 4, 0, 0, 1, wt)); if (roof) o.push(P('spire', 0, n * 4 + 0.7, 0, 0, 1, tint)); return o; }
const shift = (parts, x, y, z, ry = 0) => parts.map((p) => { const c = Math.cos(ry), s = Math.sin(ry), q = p.slice(); q[1] = p[1] * c + p[3] * s + x; q[2] = p[2] + y; q[3] = -p[1] * s + p[3] * c + z; q[4] = p[4] + ry; return q; });
function pyramid(n) { const o = []; for (let l = 0; l < n; l++) { const m = n - l, y = l * 2.4; for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) if (l === n - 1 || i === 0 || j === 0 || i === m - 1 || j === m - 1) o.push(P('pyrblock', (i - (m - 1) / 2) * 4, y, (j - (m - 1) / 2) * 4)); } o.push(P('pyrcap', 0, n * 2.4, 0)); return o; }
function igloo() { const o = []; for (let r = 0; r < 4; r++) { const a = r * 0.37, rad = 2.4 * Math.cos(a), y = 2.4 * Math.sin(a), n = [11, 10, 8, 4][r]; for (let i = 0; i < n; i++) { const t = (i / n) * PI * 2 + r * 0.3; if (r < 2 && Math.abs(Math.sin(t / 2)) < 0.22) continue; o.push(P('iceblock', Math.sin(t) * rad, y, Math.cos(t) * rad, t, 1, 0, -a * 0.9)); } } o.push(P('igloodoor', 0, 0, 2.8)); return o; }
function castleWall(n, wt) { const o = []; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 4; o.push(P('stonewall', x, 0, 0, 0, [1, 1, 1.6], wt), P('stonewall', x, 3, 0, 0, [1, 1, 1.6], wt), P('merlon', x, 6.1, 0, 0, 1, wt)); } return o; }

// name -> (rng) => { tier, r, parts, xpMul }
const one = (tier, r, ...names) => (g) => ({ tier, r, parts: [P(g.pick(names), 0, 0, 0)] });
export const PREFABS = {
  tuft: one(0, 0.3, 'tuft'), flower: one(0, 0.3, 'flower_r', 'flower_y', 'flower_w', 'flower_p', 'flower_b'), mushroom: one(0, 0.3, 'mushroom'), pumpkin: one(0, 0.4, 'pumpkin'), cabbage: one(0, 0.3, 'cabbage'), wheat: one(0, 0.35, 'wheat'),
  stone: one(0, 0.4, 'stone'), bucket: one(0, 0.3, 'bucket'), pot: one(0, 0.4, 'pot'), sack: one(0, 0.4, 'sack'), cactus_s: one(0, 0.4, 'cactus_s'), present: (g) => ({ tier: 0, r: 0.5, parts: [P('present', 0, 0, 0, 0, 1, g.pick([0xff5a4a, 0x4fae5a, 0x4a8fe0, 0xffffff]))] }), paperlamp: one(0, 0.4, 'paperlamp'),
  bush: one(1, 0.8, 'bush', 'bush', 'berrybush'), barrel: one(1, 0.5, 'barrel'), crate: one(1, 0.6, 'crate'), fence: one(1, 1.1, 'fence'), fence_r: one(1, 1.1, 'fence_r'), sign: one(1, 0.5, 'sign'), grave: one(1, 0.4, 'gravestone'), scarecrow: one(1, 0.6, 'scarecrow'), lamp: one(1, 0.4, 'lamp'), lantern: one(1, 0.5, 'lantern'), hay: one(1, 0.9, 'hay'), snowman: one(1, 0.7, 'snowman'), brazier: one(1, 0.6, 'brazier'), goldpile: one(1, 0.8, 'goldpile'),
  rock: one(1, 1, 'rock'), rock_sand: one(1, 1, 'rock_sand'), rock_lava: one(1, 1, 'rock_lava'), icerock: one(1, 1, 'icerock'),
  tree: one(2, 1.4, 'tree', 'tree', 'tree2'), tree_au: one(2, 1.4, 'tree_au', 'tree2'), appletree: one(2, 1.4, 'appletree'), birch: one(2, 1, 'birch'), pine: one(2, 1.3, 'pine'), pine_s: one(2, 1.3, 'pine_s'), pine_d: one(2, 1.3, 'pine_d', 'deadtree', 'deadtree'), cherry: one(2, 1.5, 'tree_ch', 'tree_ch', 'tree_ch2'), cactus: one(2, 0.8, 'cactus'), palm: one(2, 1, 'palm'), bamboo: one(2, 0.9, 'bamboo'),
  cart: one(2, 1.6, 'cart'), well: one(2, 1.4, 'well'), stall: (g) => ({ tier: 2, r: 1.9, parts: [P('stall', 0, 0, 0, 0, 1, g.pick([0xffffff, 0xffe0d0, 0xe0f0ff]))] }), haystack: one(2, 1.6, 'haystack'), spike: one(2, 1.3, 'spike'), banner: (g) => ({ tier: 2, r: 0.6, parts: [P('banner', 0, 0, 0, 0, 1.3, g.pick([0xe83a3a, 0x3a6fe8, 0xa04ae0]))] }),
  crystal: (g) => ({ tier: 2, r: 1.2, xpMul: 2, parts: [P(g.pick(['crystal_b', 'crystal_p']), 0, 0, 0, 0, 1.3)] }), crystal_r: () => ({ tier: 2, r: 1.2, xpMul: 2, parts: [P('crystal_r', 0, 0, 0, 0, 1.4)] }),
  chest: () => ({ tier: 1, r: 1, kind: 'chest', parts: [P('chest', 0, 0, 0, 0, 1.4)] }),
  cottage: (g) => ({ tier: 3, r: 4, parts: house(1, 1, MED, g.pick(ROOFS), g.pick([0xffffff, 0xffeedd, 0xf2f6ff])) }),
  cottage2: (g) => ({ tier: 3, r: 5, parts: house(2, 1, MED, g.pick(ROOFS), g.pick([0xffffff, 0xffeedd, 0xf2f6ff])) }),
  house: (g) => ({ tier: 4, r: 5.5, parts: house(2, 2, MED, g.pick(ROOFS), g.pick([0xffffff, 0xffe8d0])) }),
  boulder: one(3, 2.4, 'boulder'), mesa: one(4, 3, 'mesa'),
  barn: () => ({ tier: 4, r: 6, parts: (() => { const o = []; for (let i = 0; i < 2; i++) { const x = -2 + i * 4; o.push(P('barnwall', x, 0, 4, 0), P('barnwall', x, 0, -4, PI)); } for (const s of [-1, 1]) for (let i = 0; i < 2; i++) o.push(P('barnwall', s * 4, 0, -2 + i * 4, s * PI / 2)); for (const s of [-1, 1]) o.push(P('w_gable', s * 4, 4, 0, s * PI / 2, [2, 1.6, 1], 0xe86a55)); const th = Math.atan2(3.4, 4.2); for (let i = 0; i < 2; i++) for (const s of [0, PI]) o.push(P('roof', -2.2 + i * 4.4, 5.75, s ? -2.2 : 2.2, s, [1, 1, 1.85], 0x8a93a5, th)); return o; })() }),
  silo: one(4, 2, 'silo'),
  windmill: () => ({ tier: 4, r: 3.5, spin: [9, 10, 11, 12], parts: [P('floor', 0, -0.2, 0, 0, 1.6), P('millbody', 0, 0, 0, 0, 1), P('millbody', 0, 3.4, 0, 0, [0.82, 1, 0.82]), P('millbody', 0, 6.8, 0, 0, [0.67, 0.85, 0.67]), P('spire', 0, 9.6, 0, 0, [0.95, 0.65, 0.95], 0xe8553d), P('crate', 2.6, 0, 2.4), P('sack', 3.4, 0, 1.6, 0, 1.4), P('sack', -3.2, 0, 1.9, 1, 1.4), P('barrel', -2.7, 0, 2.6), ...[0, 1, 2, 3].map((i) => P('blade', 0, 9.2, 2.7, 0, [1, 1, 1], 0xffffff, 0, i * PI / 2))] }),
  church: () => ({ tier: 5, r: 9, kind: 'landmark', parts: [...shift(house(4, 2, MED, 0x4f7fd0, 0xffffff), 1, 0, 0, 0), ...shift([P('stonewall', 0, 0, 2.2), P('stonewall', 0, 0, -2.2, PI), P('stonewall', 2.2, 0, 0, PI / 2), P('stonewall', -2.2, 0, 0, -PI / 2), P('stonewall', 0, 3, 2.2), P('stonewall', 0, 3, -2.2, PI), P('stonewall', 2.2, 3, 0, PI / 2), P('stonewall', -2.2, 3, 0, -PI / 2), P('stonewall', 0, 6, 2.2), P('stonewall', 0, 6, -2.2, PI), P('stonewall', 2.2, 6, 0, PI / 2), P('stonewall', -2.2, 6, 0, -PI / 2), P('floor', 0, 9, 0, 0, 1.25), ...[[-2, -2], [2, -2], [-2, 2], [2, 2]].map(([x, z]) => P('column', x, 9.3, z, 0, [0.5, 0.75, 0.5])), P('bell', 0, 10, 0, 0, 1.5), P('floor', 0, 12.9, 0, 0, 1.3), P('spire', 0, 13.2, 0, PI / 4, [1.25, 1.5, 1.25], 0x4f7fd0)], -10, 0, 0)] }),
  castle: (g) => ({ tier: 5, r: 17, kind: 'landmark', parts: castleParts(0xffffff, 0x4a78d8) }),
  castle_d: (g) => ({ tier: 5, r: 17, kind: 'landmark', parts: castleParts(0x8a7f95, 0xd8382e) }),
  tower: (g) => ({ tier: 4, r: 3, parts: towerP(2, true, g.pick(ROOFS), 0xffffff) }), tower_d: () => ({ tier: 4, r: 3, parts: towerP(2, true, 0xc8342c, 0x8a7f95) }),
  wall_d: () => ({ tier: 3, r: 4.4, parts: castleWall(2, 0x8a7f95) }), forge: () => ({ tier: 3, r: 2.4, parts: [P('forge'), P('crate', 2.2, 0, 1), P('goldpile', -2, 0, 1.2)] }),
  keep_d: (g) => ({ tier: 4, r: 5, parts: house(2, 2, { wall: 'stonewall', door: 'stonewall', gable: 'w_gable', roof: 'roof', ridge: 'ridge', chimney: 1 }, 0xb8322c, 0x9a8ea5) }),
  mudhouse: (g) => { const t = g.pick([0xffffff, 0xffe2c8, 0xffeed8]), o = [P('floor', 0, -0.2, 0, 0, 1.08, 0xf0cf9a)], up = g.chance(0.4); for (let f = 0; f < (up ? 2 : 1); f++) { for (let i = 0; i < 4; i++) o.push(P(i || f ? 'mudwall' : 'muddoor', Math.sin(i * PI / 2) * 1.9, f * 3.3, Math.cos(i * PI / 2) * 1.9, i * PI / 2, 1, t)); o.push(P('mudroof', 0, f * 3.3 + 3, 0, 0, 1, t)); } if (g.chance(0.5)) o.push(P('dome', 0, up ? 6.6 : 3.3, 0, 0, 0.85, g.pick([0x49c5c9, 0xffc44d, 0xf0785a]))); return { tier: up ? 4 : 3, r: 3.6, parts: o }; },
  tent: (g) => ({ tier: 2, r: 2.5, parts: [P('tent', 0, 0, 0, 0, 1, g.pick([0xe8553d, 0x3fa8b5, 0xffffff, 0xf0a53c]))] }),
  obelisk: one(4, 1.3, 'obelisk'), column: one(3, 1, 'column'), statue: () => ({ tier: 4, r: 2, parts: [P('statue', 0, 0, 0, 0, 1.6)] }), pyramid: () => ({ tier: 5, r: 15, kind: 'landmark', parts: pyramid(6) }), pyramid_s: () => ({ tier: 4, r: 7, parts: pyramid(3) }),
  cabin: () => ({ tier: 3, r: 4, parts: house(1, 1, LOG) }), cabin2: () => ({ tier: 4, r: 5, parts: house(2, 1, LOG) }), lodge: () => ({ tier: 5, r: 11, kind: 'landmark', parts: [...house(4, 2, LOG), ...shift(house(2, 2, LOG), 0, 0, 5.5, PI / 2), ...shift(towerP(3, true, 0xdff0ff, 0xcfe2f5), -11, 0, 0)] }), igloo: () => ({ tier: 3, r: 3.2, parts: igloo() }),
  icetower: () => ({ tier: 4, r: 3, parts: towerP(2, true, 0x8fd8ff, 0xd5ecff) }),
  jhouse: (g) => ({ tier: 3, r: 3.6, parts: pagoda(1, g.pick([0x4a5f9a, 0x3f8f86, 0x8a4560])) }), pagoda: (g) => ({ tier: 4, r: 3.8, parts: pagoda(3, g.pick([0x4a5f9a, 0x3f8f86, 0xb8405a])) }), pagoda_big: () => ({ tier: 5, r: 9, kind: 'landmark', parts: pagoda(6, 0x4560b0).map((p) => { const q = p.slice(); for (const i of [1, 2, 3]) q[i] *= 1.9; for (const i of [5, 6, 7]) q[i] *= 1.9; return q; }) }),
  torii: () => ({ tier: 3, r: 3.6, parts: [P('torii_post', -2.7), P('torii_post', 2.7), P('torii_top', 0, 5.5, 0)] }), bridge: () => ({ tier: 3, r: 3.4, parts: [P('bridge')] }),
};
function castleParts(wt, rt) {
  const o = []; for (const [x, z] of [[-11, -11], [11, -11], [-11, 11], [11, 11]]) o.push(...shift(towerP(3, true, rt, wt), x, 0, z));
  for (const [x, z, r] of [[0, -11, 0], [11, 0, PI / 2], [-11, 0, PI / 2]]) o.push(...shift(castleWall(5, wt), x, 0, z, r));
  for (const s of [-1, 1]) o.push(...shift(castleWall(2, wt), s * 7, 0, 11));
  for (let f = 0; f < 4; f++) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) o.push(P('stonewall', Math.sin(i * PI / 2) * 4 + Math.cos(i * PI / 2) * 2 * s, f * 3, Math.cos(i * PI / 2) * 4 - Math.sin(i * PI / 2) * 2 * s, i * PI / 2, 1, wt));
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) o.push(P('merlon', Math.sin(i * PI / 2) * 4 + Math.cos(i * PI / 2) * 2 * s, 12, Math.cos(i * PI / 2) * 4 - Math.sin(i * PI / 2) * 2 * s, i * PI / 2, 1, wt));
  o.push(...shift(towerP(1, true, rt, wt), 0, 12, 0)); for (const s of [-1, 1]) o.push(P('banner', s * 3, 0, 12.5, 0, 1.6, rt));
  return o;
}

export const BIOMES = [
  { id: 'meadow', ko: '초록 들녘', en: 'Green Vale', boss: 'mill', bossKo: '풍차 거인', bossEn: 'The Windmill Titan',
    ground: 0x72b84c, ground2: 0xa6d263, ground3: 0x4b9a4a, path: 0xe3bf85, field: 0x9a6a3c, rock: 0x9b7c62, rock2: 0xc9a67f, scar: 0x80562f, grass: [0x76bf4c, 0xbfe070], grassAmt: 1,
    sky: [0x2f8fee, 0x9fdcff, 0xfff0d0], fog: 0xbfe4ff, fogD: [260, 900], sun: 0xfff0d2, sunI: 3.3, amb: 0x9cc8ff, amb2: 0x7ba04a, ambI: 1.25, sunDir: [0.55, 0.8, 0.42], cloud: [0xffffff, 0xaecbf2], rim: 0x9fd0ff, lake: 'water', grade: [1.0, 1.0, 1.0],
    small: ['flower', 'flower', 'flower', 'tuft', 'mushroom', 'stone'], mid: ['bush', 'bush', 'rock'], trees: ['tree', 'tree', 'birch', 'appletree'], fieldCrops: ['wheat', 'pumpkin', 'cabbage'], yard: ['barrel', 'crate', 'sack', 'bucket', 'hay', 'scarecrow'], fence: 'fence', lamp: 'lamp', plaza: ['well', 'stall', 'cart'],
    homes: ['cottage', 'cottage', 'cottage2', 'house'], bigs: ['windmill', 'windmill', 'barn', 'silo', 'tower', 'boulder'], landmark: 'castle', landmark2: 'church', folk: ['c_farmer', 'c_woman', 'c_kid'], animals: ['a_sheep', 'a_chick', 'a_cow', 'a_pig', 'a_chick'], dust: [0.72, 0.62, 0.42], leaf: 0x8fd44f, music: 0 },
  { id: 'desert', ko: '황금 사막', en: 'Golden Dunes', boss: 'worm', bossKo: '모래벌레 여왕', bossEn: 'The Sand Empress',
    ground: 0xf7cf88, ground2: 0xffe6ac, ground3: 0xeab06a, path: 0xfbe6bb, field: 0xb87848, rock: 0xb5663d, rock2: 0xeba765, scar: 0xa8602f, grass: [0xc2c75a, 0xe9e07e], grassAmt: 0.12,
    sky: [0x2a9fd8, 0xffd9a0, 0xffc070], fog: 0xffdcb0, fogD: [240, 800], sun: 0xffe2b0, sunI: 3.5, amb: 0xa9c6ff, amb2: 0xd99a55, ambI: 1.15, sunDir: [0.7, 0.62, 0.3], cloud: [0xfff3df, 0xf0b98a], rim: 0xffc890, lake: 'oasis', grade: [1.03, 1.0, 0.95],
    small: ['cactus_s', 'stone', 'pot', 'flower', 'tuft'], mid: ['rock_sand', 'rock_sand', 'bush'], trees: ['cactus', 'palm', 'cactus'], fieldCrops: ['wheat', 'cactus_s', 'cabbage'], yard: ['pot', 'pot', 'barrel', 'sack', 'crate'], fence: 'fence', lamp: 'lamp', plaza: ['well', 'stall', 'cart'],
    homes: ['mudhouse', 'mudhouse', 'mudhouse', 'tent'], bigs: ['pyramid_s', 'obelisk', 'statue', 'mesa', 'column', 'mesa'], landmark: 'pyramid', landmark2: 'pyramid', folk: ['c_nomad', 'c_woman', 'c_nomad'], animals: ['a_camel', 'a_chick', 'a_camel'], dust: [0.95, 0.74, 0.42], leaf: 0xffd98a, music: 1 },
  { id: 'snow', ko: '서리 봉우리', en: 'Frostpeak', boss: 'yeti', bossKo: '서리 예티왕', bossEn: 'The Frost Yeti King',
    ground: 0xe6f1ff, ground2: 0xffffff, ground3: 0xbfd6f2, path: 0xc4b6ae, field: 0xa9c3e0, rock: 0x6d85a8, rock2: 0xb5cce8, scar: 0x8fa3bd, grass: [0xa8cbe0, 0xffffff], grassAmt: 0.1,
    sky: [0x3a6fd0, 0xa8d4ff, 0xffe0ea], fog: 0xcfe2ff, fogD: [230, 800], sun: 0xffe9dc, sunI: 2.7, amb: 0x9ab8ff, amb2: 0x9fb4d8, ambI: 1.35, sunDir: [0.5, 0.6, 0.6], cloud: [0xffffff, 0x9fb9e8], rim: 0xbfe0ff, lake: 'ice', grade: [0.97, 1.0, 1.05], snow: true,
    small: ['stone', 'present', 'bucket', 'stone', 'mushroom'], mid: ['icerock', 'snowman', 'icerock', 'barrel'], trees: ['pine_s', 'pine_s', 'pine_s', 'crystal'], fieldCrops: ['present', 'stone'], yard: ['present', 'snowman', 'barrel', 'crate', 'sack'], fence: 'fence', lamp: 'lamp', plaza: ['well', 'stall', 'cart'],
    homes: ['cabin', 'cabin', 'cabin2', 'igloo', 'igloo'], bigs: ['icetower', 'boulder', 'cabin2', 'icetower'], landmark: 'lodge', landmark2: 'church', folk: ['c_kid', 'c_kid', 'c_woman'], animals: ['a_penguin', 'a_penguin', 'a_deer'], dust: [0.92, 0.96, 1.0], leaf: 0xffffff, music: 2 },
  { id: 'blossom', ko: '벚꽃 군도', en: 'Blossom Isles', boss: 'dragon', bossKo: '비취룡', bossEn: 'The Jade Dragon',
    ground: 0x8fce5f, ground2: 0xcfe878, ground3: 0x63b063, path: 0xe9ddd0, field: 0x6fae7a, rock: 0x8b7488, rock2: 0xcbaebb, scar: 0x80584c, grass: [0x93d862, 0xe0f08a], grassAmt: 0.9,
    sky: [0x6a7be8, 0xffc4dd, 0xffe3c0], fog: 0xffd9e8, fogD: [240, 820], sun: 0xffe0cc, sunI: 3.1, amb: 0xd0b8ff, amb2: 0x9aa860, ambI: 1.25, sunDir: [0.6, 0.55, 0.55], cloud: [0xfff6fb, 0xe8a8d0], rim: 0xffc0e0, lake: 'water', grade: [1.02, 0.99, 1.02], petals: true,
    small: ['flower', 'flower', 'tuft', 'stone', 'paperlamp'], mid: ['bush', 'rock', 'lantern'], trees: ['cherry', 'cherry', 'cherry', 'bamboo', 'bamboo'], fieldCrops: ['wheat', 'cabbage'], yard: ['lantern', 'paperlamp', 'barrel', 'pot'], fence: 'fence_r', lamp: 'lantern', plaza: ['stall', 'bridge', 'well'],
    homes: ['jhouse', 'jhouse', 'jhouse', 'pagoda'], bigs: ['pagoda', 'torii', 'torii', 'pagoda', 'boulder'], landmark: 'pagoda_big', landmark2: 'pagoda_big', folk: ['c_monk', 'c_woman', 'c_kid'], animals: ['a_deer', 'a_chick', 'a_pig'], dust: [0.95, 0.75, 0.8], leaf: 0xffb6d2, music: 3 },
  { id: 'citadel', ko: '불꽃 왕성', en: 'Ember Citadel', boss: 'king', bossKo: '강철왕 오르돈', bossEn: 'Ordon, the Iron King',
    ground: 0xa8766a, ground2: 0xcf9878, ground3: 0x7d5563, path: 0xe2c3a8, field: 0x4a3640, rock: 0x4c3a46, rock2: 0x7e5f64, scar: 0x3a2630, grass: [0xc06a48, 0xffb060], grassAmt: 0.35,
    sky: [0x3a2a6a, 0xff8a5a, 0xffc060], fog: 0xf0987a, fogD: [230, 780], sun: 0xffc896, sunI: 3.3, amb: 0xa890ff, amb2: 0xb0604a, ambI: 1.25, sunDir: [0.72, 0.48, 0.38], cloud: [0xffcaa8, 0xa8507a], rim: 0xff9a70, lake: 'lava', grade: [1.03, 0.98, 1.0], embers: true,
    small: ['stone', 'pot', 'bucket', 'tuft', 'mushroom'], mid: ['rock_lava', 'rock_lava', 'brazier', 'barrel'], trees: ['pine_d', 'pine_d', 'spike', 'crystal_r'], fieldCrops: ['pumpkin', 'grave'], yard: ['barrel', 'crate', 'brazier', 'goldpile', 'banner'], fence: 'fence', lamp: 'brazier', plaza: ['cart', 'banner', 'well'],
    homes: ['keep_d', 'forge', 'wall_d', 'wall_d', 'cottage'], bigs: ['tower_d', 'tower_d', 'spike', 'boulder', 'forge'], landmark: 'castle_d', landmark2: 'castle_d', folk: ['c_woman', 'c_farmer', 'c_kid'], animals: ['a_pig', 'a_chick', 'a_cow'], dust: [0.62, 0.42, 0.38], leaf: 0xff8a4a, music: 4 },
];
