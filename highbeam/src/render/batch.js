import * as THREE from 'three';
/** Growable-free instanced mesh: three vec4 per instance, refilled every frame. */
export class Batch {
  constructor(geo, mat, cap, names = ['iA', 'iB', 'iC']) {
    const g = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); if (geo.index) g.setIndex(geo.index);
    this.a = names.map((n) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; });
    this.d = this.a.map((b) => b.array); this.cap = cap; this.n = 0; g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.g = g;
  }
  add(a0, a1, a2, a3, b0, b1, b2, b3, c0, c1, c2, c3) {
    if (this.n >= this.cap) return; const i = this.n++ * 4, [A, B, C] = this.d;
    A[i] = a0; A[i + 1] = a1; A[i + 2] = a2; A[i + 3] = a3; B[i] = b0; B[i + 1] = b1; B[i + 2] = b2; B[i + 3] = b3; C[i] = c0; C[i + 1] = c1; C[i + 2] = c2; C[i + 3] = c3;
  }
  flush(keep) { for (const b of this.a) { b.clearUpdateRanges(); b.addUpdateRange(0, this.n * 4); b.needsUpdate = true; } this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; if (!keep) this.n = 0; }
}
export const quad = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
