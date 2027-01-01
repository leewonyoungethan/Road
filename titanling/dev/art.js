// Driver for dev/play.mjs: renders the key art used for the icon and the Steam capsules.
const only = (process.env.ONLY || '').split(',').filter(Boolean);
await p.evaluate(() => {
  window.__manual = true; const g = dev.g; dev.ui.fade = (f) => f(); dev.R.setQuality('ultra'); dev.ui.h.fade.remove(); g.save.set.numbers = false; g.ach = () => {};
  g.startRun({ kaiju: 'rekko', stage: 0, seed: 21, skipIntro: true }); dev.ui.hide(); dev.ui.h.hud.hidden = true; for (let i = 0; i < 20; i++) dev.frame(1 / 60);
  g.stXp = g.goal * 0.8; g.w = { claw: { lv: 1 }, spikes: { lv: 1 } }; g.p.x = 10.5; g.p.z = 10.5; g.boss = null; g.bossDone = true; for (let i = 0; i < 90; i++) { g.p.inv = 9; g.p.h = 7; g.p.x = 10.5; g.p.z = 10.5; dev.frame(1 / 60); }
  const near = g.world.solids.filter((q) => q.live && q.z > g.p.z + 1.5 && q.z < g.p.z + 40 && Math.abs(q.x - g.p.x) < 30); for (const q of near) g.world.damage(q, 1e6, 0, 99, 'x'); for (let i = 0; i < 260; i++) { g.p.inv = 9; g.p.x = g.p.z = 10.5; g.p.h = 7; for (const e of [...g.enemies]) if (e.type !== 'civ') { g.pools.kill(e.it); if (e.sub) g.pools.kill(e.sub); g.enemies.splice(g.enemies.indexOf(e), 1); } g.queue = 0; dev.frame(1 / 60); } g.nums.length = 0;
  window.pose = (o) => { const C = g.cam, P = g.p; g.camera = () => { const a = o.az, e = o.el; C.fov = o.fov || 34; C.aspect = innerWidth / innerHeight; const t = [P.x + Math.cos(a) * (o.ox || 0), P.h * o.ty, P.z - Math.sin(a) * (o.ox || 0)]; C.position.set(t[0] + Math.sin(a) * Math.cos(e) * o.d, t[1] + Math.sin(e) * o.d, t[2] + Math.cos(a) * Math.cos(e) * o.d); C.lookAt(...t); C.updateProjectionMatrix(); C.updateMatrixWorld(); dev.U.uCam.value.copy(C.position); dev.U.uFocus.value.set(P.x, P.h * 0.5, P.z); dev.U.uCut.value = 0; g.camD = o.d; g.env.follow({ x: P.x, y: 0, z: P.z }, o.d * 1.2, o.d); };
    g.bot = { input: { mx: 0, mz: 0, aim: o.aim ?? 0.4, breath: !!o.beam, slam: false, dash: false, device: 'bot' }, think() {} }; P.breath = 100; P.firing = false; for (let i = 0; i < (o.n || 50); i++) { P.inv = 9; P.x = 10.5; P.z = 10.5; P.yaw = o.yaw ?? 0.4; P.h = 7; P.breath = 100; g.kj.st.roar = o.beam ? 0 : 0.3; g.kj.st.look = 0; g.combo = 0; g.queue = 0; g.nums.length = 0; if (i % 14 === 3) g.fx.boom(P.x + (Math.random() - 0.5) * 26, 2 + Math.random() * 3, P.z - 12 - Math.random() * 12, 3.5); dev.frame(1 / 60); if (g.state === 'levelup') { g.state = 'play'; dev.ui.hide(); dev.ui.h.hud.hidden = true; } } g.R.fx.shock = 0; g.R.fx.dof = 0; dev.R.resize(); dev.draw(); };
  window.logo = (on, css) => { document.getElementById('lg')?.remove(); dev.ui.h.nums.style.display = 'none'; dev.ui.h.toasts.innerHTML = ''; dev.ui.h.call.innerHTML = ''; if (!on) return; document.documentElement.lang = 'en'; const d = document.createElement('div'); d.id = 'lg'; d.style.cssText = 'position:fixed;' + css; d.innerHTML = '<h1 class="logo" style="font-size:1em;display:inline-block"><span>TITAN</span><span>LING</span></h1>'; document.getElementById('ui').append(d); };
});
const A = { // name: [w, h, pose, logo css]
  icon: [512, 512, { az: 0.05, el: 0.1, d: 11.5, ty: 0.76, yaw: 0.35, fov: 26 }, null],
  header_capsule: [920, 430, { az: 0.1, el: 0.04, d: 19, ty: 0.56, ox: -4.6, yaw: 0.45, fov: 30 }, 'left:40px;top:86px;font-size:138px'],
  small_capsule: [462, 174, { az: 0.1, el: 0.02, d: 13, ty: 0.72, ox: -4.4, yaw: 0.45, fov: 26 }, 'left:16px;top:22px;font-size:72px'],
  main_capsule: [1232, 706, { az: 0.1, el: 0.06, d: 22, ty: 0.52, ox: -4.2, yaw: 0.45, fov: 32 }, 'left:50px;top:180px;font-size:180px'],
  vertical_capsule: [748, 896, { az: 0.15, el: 0.06, d: 27, ty: 0.64, yaw: 0.4, fov: 34 }, 'left:90px;top:36px;font-size:168px'],
  library_capsule: [600, 900, { az: 0.15, el: 0.06, d: 30, ty: 0.64, yaw: 0.4, fov: 34 }, 'left:62px;top:50px;font-size:140px'],
  library_hero: [1920, 620, { az: 0.05, el: 0.08, d: 24, ty: 0.55, ox: -5, yaw: -0.6, aim: -0.7, beam: 1, fov: 32, n: 70 }, null],
};
for (const [k, [w, h, o, css]] of Object.entries(A)) { if (only.length && !only.includes(k)) continue; await p.setViewportSize({ width: w, height: h }); await p.evaluate(([o, css]) => { pose(o); logo(!!css, css); }, [o, css]); await shot(k); }
