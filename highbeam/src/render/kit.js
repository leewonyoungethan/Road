import * as THREE from 'three';
// Tiny modelling kit: every model in the game is assembled from these parts at load time.
// Vertex attributes: color (rgb) and aPart = (glow, limbPhase, limbAmp, pivotY).
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();

const prim = {
  box: () => new THREE.BoxGeometry(1, 1, 1),
  ball: (d = 0) => new THREE.IcosahedronGeometry(0.5, d),
  cone: (n = 6) => new THREE.ConeGeometry(0.5, 1, n),
  cyl: (n = 7, top = 1) => new THREE.CylinderGeometry(0.5 * top, 0.5, 1, n),
  oct: () => new THREE.OctahedronGeometry(0.5),
  tor: (t = 0.12, n = 12) => new THREE.TorusGeometry(0.5, t, 5, n),
  tri: () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 1, 0, 0], 3)); return g; },
};
/** Extrudes a side profile [[x,y],...] across z; `wt(x,y)` gives the half width at that point, so cabins can taper. */
export function prism(pts, wt) {
  const pos = [], push = (a, b, c) => pos.push(...a, ...b, ...c);
  const L = pts.map(([x, y]) => [x, y, -wt(x, y)]), R = pts.map(([x, y]) => [x, y, wt(x, y)]);
  const ccw = THREE.ShapeUtils.area(pts.map(([x, y]) => new THREE.Vector2(x, y))) > 0; // both the caps and the rim must face outwards whichever way the profile was drawn
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts.map(([x, y]) => new THREE.Vector2(x, y)), [])) {
    const up = (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[b][1] - pts[a][1]) * (pts[c][0] - pts[a][0]) > 0;
    if (up) { push(R[a], R[b], R[c]); push(L[a], L[c], L[b]); } else { push(R[a], R[c], R[b]); push(L[a], L[b], L[c]); }
  }
  for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; if (ccw) { push(L[i], R[j], R[i]); push(L[i], L[j], R[j]); } else { push(L[i], R[i], R[j]); push(L[i], R[j], L[j]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}
/** parts: [shape, {p:[x,y,z], r:[x,y,z], s:[x,y,z]|n, c:'#hex', g:glow, l:[phase, amp, pivotY], j:jitter, d:detail}] */
export function build(parts) {
  const pos = [], nor = [], col = [], prt = []; let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  for (const [shape, o] of parts) {
    let g = shape.isBufferGeometry ? shape.clone() : prim[shape](...(o.d === undefined ? [] : [].concat(o.d)));
    if (g.index) g = g.toNonIndexed();
    if (o.j) { const seen = new Map(), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const k = a.getX(i).toFixed(3) + a.getY(i).toFixed(3) + a.getZ(i).toFixed(3); if (!seen.has(k)) seen.set(k, [rnd() * o.j, rnd() * o.j, rnd() * o.j]); const v = seen.get(k); a.setXYZ(i, a.getX(i) + v[0], a.getY(i) + v[1], a.getZ(i) + v[2]); } }
    const p = o.p || [0, 0, 0], r = o.r || [0, 0, 0], s = o.s === undefined ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s;
    M.compose(V.set(...p), Q.setFromEuler(E.set(...r)), S.set(...s)); g.applyMatrix4(M); g.computeVertexNormals();
    C.set(o.c || '#888'); const l = o.l || [0, 0, 0], n = g.attributes.position.count;
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (let i = 0; i < n; i++) { col.push(C.r, C.g, C.b); prt.push(o.g || 0, l[0], l[1], l[2]); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); out.setAttribute('aPart', new THREE.Float32BufferAttribute(prt, 4));
  return out;
}
export const mirror = (parts) => parts.concat(parts.map(([s, o]) => [s, { ...o, p: [o.p[0], o.p[1], -o.p[2]], r: o.r ? [-o.r[0], -o.r[1], o.r[2]] : undefined, l: o.l ? [o.l[0] + Math.PI, o.l[1], o.l[2]] : undefined }]));
