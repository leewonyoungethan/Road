// Persistent profile. Uses localStorage; on desktop Electron persists it in the user data folder (Steam Cloud path).
const KEY = 'onestroke.v1';
const DEF = () => ({ v: 1, ink: 0, meta: {}, brushes: ['basic'], brush: 'basic', asc: 0, ascMax: 0, runs: 0, wins: 0, kills: 0, best: 0, bestDaily: {}, ach: {}, codex: {}, moves: {}, counts: {}, pets: {}, seenSkills: {}, tut: false, gallery: [], run: null,
  opt: { lang: null, master: 0.8, music: 0.7, sfx: 0.9, shake: 1, flash: 1, quality: 1, assist: 0, numbers: 1, hold: 0 } });
export const save = DEF();
let mem = null; // fallback when storage is blocked
export function load() {
  try { const s = localStorage.getItem(KEY); if (s) { const d = JSON.parse(s), b = DEF(); Object.assign(save, b, d, { opt: { ...b.opt, ...(d.opt || {}) } }); } } catch { /* storage unavailable */ }
  if (save.opt.lang == null) save.opt.lang = (navigator.language || 'ko').startsWith('ko') ? 0 : 1;
}
export function store() {
  let s = JSON.stringify(save); mem = s;
  for (let i = 0; i < 4; i++) try { localStorage.setItem(KEY, s); return true; } catch { if (!save.gallery.length) return false; save.gallery.pop(); s = JSON.stringify(save); }
  return false;
}
export function wipe() { const o = save.opt; for (const k in save) delete save[k]; Object.assign(save, DEF(), { opt: o }); store(); }
export const T = p => (Array.isArray(p) ? p[save.opt.lang ? 1 : 0] : p);
