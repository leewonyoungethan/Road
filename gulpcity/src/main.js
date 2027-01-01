import * as THREE from 'three';
import { Renderer } from './render.js'; import { Env } from './env.js'; import { Pools, U } from './material.js'; import { registerPrefabs } from './prefabs.js'; import { World } from './world.js'; import { Particles } from './particles.js'; import { Fx } from './fx.js'; import { AudioSys } from './audio.js'; import { Input } from './input.js'; import { UI } from './ui.js'; import { Game } from './game.js'; import { loadSave, writeSave } from './save.js'; import { spawnUnit } from './enemies.js'; import { eatSnack } from './snacks.js'; import { Bot } from './bot.js'; import { L } from './data.js';

async function boot() {
  const canvas = document.getElementById('view'), load = document.getElementById('load');
  const save = loadSave(); let R;
  try { R = new Renderer(canvas); } catch (e) { load.textContent = L(['이 기기에서는 3D 그래픽(WebGL2)을 켤 수 없어요', 'This device cannot start WebGL2 graphics']); return; }
  await Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1500))]); await new Promise((r) => setTimeout(r, 30));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.8, 2200), env = new Env(scene, R.r), pools = new Pools(scene); registerPrefabs(pools);
  const light = new THREE.PointLight('#fff', 0, 40, 1.6); scene.add(light); const world = new World(scene, pools, env), parts = new Particles(scene), fx = new Fx(scene, parts), input = new Input(canvas), audio = new AudioSys(save.set), ui = new UI(document.getElementById('ui'));
  const g = new Game({ scene, cam, env, pools, world, parts, fx, input, audio, ui, save, R, light, Color: THREE.Color }); ui.bind(g, input, audio, save);
  R.onQuality = (q) => { parts.mul = q.particles; world.maxDebris = 260 * q.particles; if (env.sun.shadow.mapSize.x !== q.shadow) { env.sun.shadow.mapSize.set(q.shadow, q.shadow); env.sun.shadow.map?.dispose(); env.sun.shadow.map = null; } }; if (/Mobi|Android|iPhone|iPad/.test(navigator.userAgent) && save.runs === 0 && save.set.autoQ) save.set.quality = 'low'; R.setQuality(save.set.quality);
  ui.title(); let last = performance.now(), slow = 0, seen = 0;
  const frame = (dt) => { U.uTime.value += dt; input.poll(); if (R.resize()) { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } g.update(dt); ui.frame(dt); };
  const draw = () => R.render(scene, cam, g.camD || 20);
  const loop = (t) => { requestAnimationFrame(loop); if (window.__manual) return; const raw = (t - last) / 1000; last = t; const dt = Math.min(0.05, Math.max(0.0001, raw)); frame(dt); draw();
    // step quality down automatically if the machine cannot hold ~40 fps
    if (save.set.autoQ && document.visibilityState === 'visible') { seen++; if (seen > 120) { slow = slow * 0.985 + (raw > 0.027 ? 1 : 0) * 0.015; if (slow > 0.75) { const o = ['low', 'medium', 'high', 'ultra'], i = o.indexOf(save.set.quality); if (i > 0) { save.set.quality = o[i - 1]; R.setQuality(save.set.quality); writeSave(); } slow = 0; seen = 0; } } } };
  requestAnimationFrame(loop); requestAnimationFrame(() => { load.classList.add('off'); setTimeout(() => load.remove(), 500); });
  addEventListener('pointerdown', () => audio.init()); addEventListener('keydown', () => audio.init()); document.addEventListener('visibilitychange', () => { if (document.hidden && g.state === 'play' && !g.bot) ui.pause(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
  if (DEV) window.dev = { g, ui, R, frame, draw, save, input, audio, THREE, U, spawn: spawnUnit, snack: eatSnack, bot: () => (g.bot = new Bot()) };
  window.ready = true;
}
boot();
