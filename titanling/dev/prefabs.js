import * as THREE from 'three'; import { Renderer } from '../src/render.js'; import { Env } from '../src/env.js'; import { Pools, U } from '../src/material.js'; import { registerPrefabs, PROPS, UNITS } from '../src/prefabs.js'; import { makeRng } from '../src/util.js';
const cv = document.createElement('canvas'); document.body.style.margin = 0; document.body.append(cv); cv.style.cssText = 'width:100vw;height:100vh';
const R = new Renderer(cv); R.resize(); const scene = new THREE.Scene(), env = new Env(scene, R.r);
env.apply({ sky: ['#2f8fe8', '#bfeaff'], sunC: '#fff0d0', cloud: '#ffffff', sunDir: [0.5, 0.8, 0.45], sunI: 3.4, hemi: ['#cfeaff', '#8a9a60'], hemiI: 0.9, fog: '#c4ecff', water: ['#0c6fb0', '#39d3d0'], ground: ['#6cc83a', '#93d94a'], sand: '#ffe3a3' }, makeRng(4), 90);
const P = new Pools(scene); registerPrefabs(P); let i = 0; let tris = 0;
const cols = ['#ffe0b0', '#ffb3a0', '#a8d8ff', '#ffffff', '#ffd1e6', '#c8f0c0'].map((c) => new THREE.Color(c));
const names = [...P.map.keys()]; names.forEach((n) => { const c = cols[i % 6]; P.add(n, { x: (i % 15 - 7) * 5, z: Math.floor(i / 15) * 6.5 - 14, y: n === 'heli' || n === 'drone' ? 1.5 : 0.3 * (i > 62), r: c.r, g: c.g, b: c.b }); if (i < 30 || i % 9 === 0) console.log(n, P.map.get(n).src.index.count / 3); i++; });
const cam = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 2000); cam.position.set(0, 42, 52); cam.lookAt(0, 0, 2); cam.updateMatrixWorld(); U.uCam.value.copy(cam.position); U.uFocus.value.set(0, -900, 0);
env.follow(new THREE.Vector3(), 48, 50); R.fx.dof = 0; P.flush(cam, 0); R.render(scene, cam, 50); window.ready = 1;
