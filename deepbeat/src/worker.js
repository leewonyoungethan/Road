import { PN, genPadded, meshPadded, decorate, setPlanet, CN, PAD } from './core.js';
const F = new Int8Array(PN * PN * PN);
let seed = 1;
onmessage = (e) => {
  const m = e.data;
  if (m.seed !== undefined) { seed = m.seed; setPlanet(seed); return; }
  const mixed = genPadded(m.x, m.y, m.z, F);
  const data = new Int8Array(CN * CN * CN);
  let i = 0;
  for (let z = 0; z < CN; z++) for (let y = 0; y < CN; y++) for (let x = 0; x < CN; x++) data[i++] = F[(x + PAD) + (y + PAD) * PN + (z + PAD) * PN * PN];
  const mesh = mixed ? meshPadded(F, m.x, m.y, m.z) : null;
  const decor = mesh ? decorate(mesh, m.x, m.y, m.z, seed) : null;
  const tr = [data.buffer];
  if (mesh) tr.push(mesh.pos.buffer, mesh.nor.buffer, mesh.dep.buffer, mesh.idx.buffer, decor.buffer);
  postMessage({ gen: m.gen, x: m.x, y: m.y, z: m.z, data, mesh, decor }, tr);
};
