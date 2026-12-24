// The road's shape is a pure function of distance, so the simulation and the renderer always agree.
// heading() stays bounded: the road wanders, but it always goes east, towards the sunrise.
// World forward is -Z and right is +X, matching three.js; a model facing -Z gets rotation.y = -a.
export class Track {
  constructor(seed) {
    const s = (seed % 1000) * 0.731;
    this.w = [[.34, 1 / 310, s], [.2, 1 / 137, s * 2.1], [.09, 1 / 71, s * 3.7]];
    this.h = [[9, 1 / 260, s * 1.3], [3.2, 1 / 97, s * 2.9]];
    this.STEP = 4; this.px = [0]; this.pz = [0];
  }
  ease(z) { return z < 0 ? 0 : z > 400 ? 1 : z / 400; }
  heading(z) { let a = 0; for (const [m, f, p] of this.w) a += m * Math.sin(z * f + p); return a * this.ease(z); }
  curve(z) { return (this.heading(z + 2) - this.heading(z - 2)) / 4; }
  height(z) { let a = 0; for (const [m, f, p] of this.h) a += m * Math.sin(z * f + p); return a * this.ease(z); }
  // world position of the centre line; dead straight before the start
  center(z, out) {
    if (z <= 0) { out.x = 0; out.z = -z; }
    else {
      const S = this.STEP, i = Math.floor(z / S), px = this.px, pz = this.pz;
      while (px.length <= i + 1) { const k = px.length - 1, a = this.heading((k + .5) * S); px.push(px[k] + Math.sin(a) * S); pz.push(pz[k] - Math.cos(a) * S); }
      const t = z / S - i; out.x = px[i] + (px[i + 1] - px[i]) * t; out.z = pz[i] + (pz[i + 1] - pz[i]) * t;
    }
    out.y = this.height(z); out.a = this.heading(z);
    return out;
  }
  // road space (lateral x, along z, up y) -> world
  at(x, z, y, out) {
    this.center(z, out);
    const c = Math.cos(out.a), s = Math.sin(out.a);
    out.x += x * c; out.z += x * s; out.y += y;
    return out;
  }
}
