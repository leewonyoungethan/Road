// 그림자 밟기 — level data + shadow projection (shared by the game and tools/solve.mjs)
//
// The screen is a wall. Props float between the light and the wall at depth `d`
// (distance from the wall). Their shadows land on the wall and are the only
// thing (besides stone ledges) the character can stand on.
//
//  lamp: point light at (x, y) and distance D from the wall.
//        shadow = lamp + (p - lamp) * D / (D - d)   → moves AND scales
//  sun:  directional light on an arc; shadow = p + dir * d  → only slides

export const W = 1000, H = 600;
export const PLAYER = { w: 22, h: 30, speed: 230, jumpV: 560, g: 1800 };

export const LEVELS = [
  {
    name: '등불 하나',
    hint: '등불을 끌어 보세요. 그림자 위로만 걸을 수 있어요.',
    light: { type: 'lamp', D: 400, x: 190, y: 110, region: [120, 60, 880, 380] },
    ledges: [{ x: 0, y: 420, w: 200 }, { x: 800, y: 420, w: 200 }],
    objects: [{ x: 380, y: 392, w: 240, h: 16, d: 250, kind: 'plank' }],
    stars: [{ x: 500, y: 350 }],
  },
  {
    name: '가까울수록 크게',
    hint: '벽에서 먼 물건일수록 그림자가 크게, 많이 움직여요.',
    light: { type: 'lamp', D: 420, x: 820, y: 90, region: [80, 40, 920, 360] },
    ledges: [{ x: 0, y: 470, w: 170 }, { x: 830, y: 300, w: 170 }],
    objects: [
      { x: 222, y: 350, w: 108, h: 16, d: 120, kind: 'box' },
      { x: 318, y: 214, w: 52, h: 12, d: 300, kind: 'plank' },
      { x: 495, y: 279, w: 140, h: 16, d: 120, kind: 'box' },
    ],
    stars: [{ x: 450, y: 300 }],
  },
  {
    name: '해의 각도',
    hint: '해는 그림자를 키우지 않고 밀어낼 뿐이에요. 해를 하늘 위로 끌어 보세요.',
    light: { type: 'sun', cx: 500, cy: 620, r: 560, a: 1.86 * Math.PI, range: [1.08 * Math.PI, 1.92 * Math.PI] },
    ledges: [{ x: 0, y: 440, w: 160 }, { x: 840, y: 440, w: 160 }],
    objects: [
      { x: 170, y: 330, w: 162, h: 14, d: 100, kind: 'plank' },
      { x: 350, y: 300, w: 162, h: 14, d: 160, kind: 'plank' },
      { x: 530, y: 270, w: 162, h: 14, d: 220, kind: 'plank' },
      { x: 710, y: 240, w: 162, h: 14, d: 280, kind: 'plank' },
    ],
    stars: [{ x: 500, y: 280 }, { x: 260, y: 440 }],
  },
  {
    name: '두 그림자의 만남',
    hint: '서로 다른 깊이의 그림자는 등불을 옮기면 가까워지기도 해요.',
    light: { type: 'lamp', D: 400, x: 500, y: 80, region: [60, 40, 940, 330] },
    ledges: [{ x: 0, y: 450, w: 180 }, { x: 820, y: 450, w: 180 }],
    objects: [
      { x: 272, y: 395, w: 255, h: 16, d: 60, kind: 'plank' },
      { x: 735, y: 306, w: 98, h: 14, d: 260, kind: 'plank' },
    ],
    stars: [{ x: 500, y: 360 }],
  },
  {
    name: '나무 그늘',
    hint: '나무의 줄기와 잎은 깊이가 달라요.',
    light: { type: 'sun', cx: 500, cy: 640, r: 600, a: 1.5 * Math.PI, range: [1.06 * Math.PI, 1.94 * Math.PI] },
    ledges: [{ x: 0, y: 470, w: 150 }, { x: 850, y: 230, w: 150 }],
    objects: [
      { x: 75, y: 373, w: 140, h: 24, d: 80, kind: 'leaf' },
      { x: 191, y: 266, w: 130, h: 24, d: 160, kind: 'leaf' },
      { x: 306, y: 159, w: 140, h: 24, d: 240, kind: 'leaf' },
      { x: 431, y: 72, w: 130, h: 24, d: 320, kind: 'leaf' },
      { x: 248, y: 290, w: 16, h: 330, d: 160, kind: 'trunk' },
    ],
    stars: [{ x: 760, y: 170 }, { x: 390, y: 290 }],
  },
  {
    name: '흔들리는 추',
    hint: '움직이는 물건의 그림자는 함께 움직여요. 때를 기다리세요.',
    light: { type: 'lamp', D: 380, x: 500, y: 120, region: [120, 50, 880, 300] },
    ledges: [{ x: 0, y: 430, w: 170 }, { x: 830, y: 430, w: 170 }],
    objects: [
      { x: 230, y: 395, w: 130, h: 14, d: 120, kind: 'plank' },
      { x: 450, y: 360, w: 100, h: 18, d: 200, kind: 'weight', move: { ax: 150, ay: 0, period: 4.2 } },
      { x: 640, y: 395, w: 130, h: 14, d: 120, kind: 'plank' },
    ],
    stars: [{ x: 500, y: 380 }],
  },
  {
    name: '좁은 레일',
    hint: '등불이 레일 위에서만 움직여요. 높이는 바꿀 수 없어요.',
    light: { type: 'lamp', D: 360, x: 300, y: 70, region: [60, 70, 940, 70] },
    ledges: [{ x: 0, y: 500, w: 140 }, { x: 860, y: 330, w: 140 }],
    objects: [
      { x: 242, y: 395, w: 100, h: 14, d: 60, kind: 'plank' },
      { x: 473, y: 268, w: 64, h: 14, d: 150, kind: 'box' },
      { x: 620, y: 167, w: 33, h: 12, d: 240, kind: 'plank' },
      { x: 647, y: 243, w: 107, h: 14, d: 120, kind: 'box' },
    ],
    stars: [{ x: 600, y: 280 }],
  },
  {
    name: '마지막 등불',
    hint: '정답은 하나가 아니에요. 그림자를 타고 건너가도 좋아요.',
    light: { type: 'lamp', D: 420, x: 120, y: 300, region: [60, 40, 940, 420] },
    ledges: [{ x: 0, y: 520, w: 130 }, { x: 870, y: 200, w: 130 }],
    objects: [
      { x: 248, y: 407, w: 115, h: 16, d: 80, kind: 'box' },
      { x: 509, y: 265, w: 55, h: 14, d: 220, kind: 'plank' },
      { x: 495, y: 314, w: 110, h: 16, d: 100, kind: 'box' },
      { x: 672, y: 168, w: 34, h: 12, d: 320, kind: 'plank' },
      { x: 720, y: 210, w: 80, h: 16, d: 150, kind: 'box', move: { ax: 0, ay: 40, period: 5 } },
    ],
    stars: [{ x: 420, y: 250 }, { x: 760, y: 200 }],
  },
];

/** Prop rectangle at time t (props may sway). */
export function objectAt(o, t) {
  if (!o.move) return o;
  const s = Math.sin((t / o.move.period) * Math.PI * 2);
  return { ...o, x: o.x + o.move.ax * s, y: o.y + (o.move.ay || 0) * s };
}

export function sunPos(L) {
  return { x: L.cx + L.r * Math.cos(L.a), y: L.cy + L.r * Math.sin(L.a) };
}

/** Shadows on the wall: axis-aligned rects (uniform scale / translate keep rects rects). */
export function computeShadows(level, light, t = 0) {
  const out = [];
  level.objects.forEach((o0, id) => {
    const o = objectAt(o0, t);
    let x0, y0, x1, y1;
    if (light.type === 'lamp') {
      const k = light.D / (light.D - o.d);
      x0 = light.x + (o.x - light.x) * k; x1 = light.x + (o.x + o.w - light.x) * k;
      y0 = light.y + (o.y - light.y) * k; y1 = light.y + (o.y + o.h - light.y) * k;
    } else {
      const dx = -Math.cos(light.a), dy = -Math.sin(light.a);
      x0 = o.x + dx * o.d; y0 = o.y + dy * o.d; x1 = x0 + o.w; y1 = y0 + o.h;
    }
    out.push({ id, x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
  });
  return out;
}

/** Walkable top edges of the shadow union: each rect's top minus parts buried inside another shadow. */
export function shadowSurfaces(shadows) {
  const segs = [];
  for (const r of shadows) {
    let parts = [[r.x, r.x + r.w]];
    for (const o of shadows) {
      if (o === r || !(o.y < r.y - 1 && o.y + o.h > r.y + 1)) continue;
      const next = [];
      for (const [a, b] of parts) {
        if (o.x + o.w <= a || o.x >= b) { next.push([a, b]); continue; }
        if (o.x > a) next.push([a, o.x]);
        if (o.x + o.w < b) next.push([o.x + o.w, b]);
      }
      parts = next;
    }
    for (const [a, b] of parts) if (b - a > 2) segs.push({ id: r.id, x0: a, x1: b, y: r.y });
  }
  return segs;
}

export function clampLight(level, L) {
  if (L.type === 'lamp') {
    const [x0, y0, x1, y1] = level.light.region;
    L.x = Math.min(x1, Math.max(x0, L.x));
    L.y = Math.min(y1, Math.max(y0, L.y));
  } else {
    const [a0, a1] = level.light.range;
    L.a = Math.min(a1, Math.max(a0, L.a));
  }
  return L;
}
