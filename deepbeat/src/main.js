import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Game, loadEdits } from './game.js';
import { UI } from './ui.js';
import { Input } from './input.js';
import { U } from './world.js';
import { t, UPS, HARD } from './data.js';
import { layerAt } from './core.js';
import { kv } from './store.js';

const q = new URLSearchParams(location.search), canvas = document.getElementById('view'), load = document.getElementById('load'), ui = new UI(document.getElementById('ui'));
const fail = (s) => { load.querySelector('p').textContent = s; load.querySelector('span').hidden = true; };
function boot() {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch { fail(t('이 기기에서는 WebGL2를 쓸 수 없어서 게임을 켤 수 없어요. 브라우저의 하드웨어 가속을 켜 주세요.', 'WebGL2 is not available here. Please turn on hardware acceleration.')); return; }
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.localClippingEnabled = true;
  const cam = new THREE.PerspectiveCamera(40, 1, 0.06, 1400), input = new Input(canvas), game = new Game(renderer, cam, ui, input);
  // soft studio reflections for ore and metal
  const env = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), eb = (c, k, p, s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(...p); env.add(m); };
  env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: 0x3a3f66, side: THREE.BackSide }))); eb(0xfff0d8, 9, [0, 9, 0], [7, 0.2, 7]); eb(0xff9ab0, 5, [9, 2, 2], [0.2, 4, 5]); eb(0x8fd8ff, 5, [-9, 2, -2], [0.2, 4, 5]); eb(0xffe0a0, 4, [1, 1, 9], [5, 3, 0.2]); game.scene.environment = pm.fromScene(env, 0.03).texture; game.scene.environmentIntensity = 0.3;
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(renderer, rt), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.5, 0.65, 0.9);
  const final = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uTime: U.uTime, uFever: U.uFever, uRes: { value: new THREE.Vector2() }, uBeat: U.uBeat }, vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v; uniform sampler2D tDiffuse; uniform float uTime,uFever,uBeat; uniform vec2 uRes;
    vec3 aces(vec3 x){const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
    void main(){vec2 p=v-.5; float r2=dot(p,p); vec2 o=p*r2*(.006+.02*uFever); vec3 c=vec3(texture2D(tDiffuse,v-o).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v+o).b); c=max(c,0.)*1.12; c*=1.-r2*.55; float mx=max(c.r,max(c.g,c.b)); if(mx>.8)c*=(.8+(mx-.8)/(1.+(mx-.8)*.55))/mx; c=aces(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.16+.25*uFever); c+=vec3(.02,.008,.035)*(1.-l)*.6; c=pow(max(c,0.),vec3(1./2.2)); float n=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*60.,vec2(12.9898,78.233)))*43758.5453); gl_FragColor=vec4(c+(n-.5)*.012,1.);}` });
  const rp = new RenderPass(game.scene, cam); comp.addPass(rp); comp.addPass(bloom); comp.addPass(final);
  let scale = 1, mode = 'auto', lvl = 2; const LV = [{ px: 0.62, sh: 0, gr: 0.35, b: 1 }, { px: 0.85, sh: 1024, gr: 0.7, b: 1 }, { px: 1, sh: 2048, gr: 1, b: 1 }, { px: 1.5, sh: 2048, gr: 1, b: 1 }];
  const size = () => { const w = innerWidth, h = innerHeight; ui.scale(input.touch ? 1 : Math.max(1, Math.min(3, w / 1280, h / 720))); const dpr = Math.min(devicePixelRatio || 1, LV[lvl].px > 1 ? 1.5 : 1) * Math.min(1, LV[lvl].px) * scale; cam.aspect = w / h; cam.updateProjectionMatrix(); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); final.uniforms.uRes.value.set(w * dpr, h * dpr); game.fx.u.uH.value = h * dpr * 0.9; };
  const setLvl = (n) => { lvl = Math.max(0, Math.min(3, n)); const L = LV[lvl]; game.shadows = L.sh > 0; if (L.sh && game.sun.shadow.mapSize.x !== L.sh) { game.sun.shadow.mapSize.set(L.sh, L.sh); game.sun.shadow.map && game.sun.shadow.map.dispose(); game.sun.shadow.map = null; } game.decor.density = L.gr; game.decor.force = true; game.fx.scale = lvl ? 1 : 0.6; size(); };
  ui.onQuality = (m) => { if (m === mode) return; mode = m; setLvl(m === 'low' ? 0 : m === 'mid' ? 1 : m === 'high' ? 3 : 2); }; if (q.get('q')) { ui.set.q = q.get('q'); } addEventListener('resize', size); setLvl(2); ui.bind(game);
  if (matchMedia('(pointer:coarse)').matches || q.has('touch')) { input.setupTouch(document.getElementById('ui')); size(); if (mode === 'auto') setLvl(1); }
  ui.onStart = async (o) => { let edits = null; if (o.load) { edits = await loadEdits(o.load.stamp); if (!edits) { o.load.gone = []; o.load.pos = null; } } else if (!o.sandbox) kv.del('run'); game.begin({ ...o, edits }); input.enabled = true; input.lock(); game.audio.start(); };
  input.onUnlock = () => { if (game.playing && !game.cine && !game.paused && !game.over) ui.pause(); };
  document.addEventListener('visibilitychange', () => { const h = document.hidden; if (h) { if (game.playing && !game.cine && !game.paused) ui.pause(); game.save(); } game.audio.setMuted(h); });
  const resume = () => { if (game.audio.ctx) game.audio.start(); }; addEventListener('pointerdown', resume); addEventListener('keydown', resume);
  const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => { game.save(); return {}; });
  game.setTitle(true); ui.title(); let last = performance.now(), ready = false, acc = 0, n = 0;
  const loop = (now) => {
    requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (raw <= 0) return; if (window.__manual) return; step(raw);
    if (ready && mode === 'auto' && !document.hidden) { acc += raw; if (++n >= 90) { const ft = acc / n; acc = 0; n = 0; if (ft > 0.024 && lvl > 0) setLvl(lvl - 1); else if (ft > 0.03 && scale > 0.6) { scale -= 0.15; size(); } } }
  };
  const step = (dt) => {
    game.frame(dt); if (!ready) { const k = game.world.done / game.world.total; load.querySelector('i').style.width = k * 100 + '%'; if (k < 1) return; { ready = true; load.style.opacity = 0; setTimeout(() => load.remove(), 650); } }
    renderer.shadowMap.autoUpdate = lvl > 1 || (Math.floor(now0++) % 2 === 0); comp.render(dt);
  }; let now0 = 0;
  window.DB = { game, ui, step, renderer, comp, setLvl, THREE, UPS, HARD, layerAt, ready: () => ready }; requestAnimationFrame(loop);
}
Promise.race([document.fonts ? document.fonts.ready : 0, new Promise(r => setTimeout(r, 1500))]).then(boot);
