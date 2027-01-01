// Persistent profile. Uses the desktop bridge (Electron/Steam) when present, localStorage otherwise.
const KEY = 'gulpcity.v1';
const DEF = () => ({ v: 1, dna: 0, total: 0, kaiju: 'rekko', skin: {}, owned: { rekko: 1 }, skins: {}, lab: {}, ach: {}, danger: 0, dangerMax: 0, cleared: 0, runs: 0, kills: 0, marks: 0, tut: {}, best: {},
  set: { master: 0.8, music: 0.7, sfx: 0.9, quality: 'high', shake: 1, lang: (navigator.language || 'ko').startsWith('ko') ? 'ko' : 'en', auto: true, numbers: true, flash: false, fps: false, autoQ: true } });
const merge = (d, s) => { for (const k in s) { if (d[k] && typeof d[k] === 'object' && typeof s[k] === 'object' && !Array.isArray(s[k])) merge(d[k], s[k]); else d[k] = s[k]; } return d; };
export const save = DEF();
export function loadSave() { let t = null; try { t = window.desktop?.load() || localStorage.getItem(KEY) || localStorage.getItem('titanling.v1'); } catch { /* storage blocked */ } if (t) try { merge(save, JSON.parse(t)); } catch (e) { console.warn('save unreadable, starting fresh', e); } return save; }
export function writeSave() { const t = JSON.stringify(save); try { window.desktop?.save(t); } catch { /* ignore */ } try { localStorage.setItem(KEY, t); } catch { /* ignore */ } }
export function wipeSave() { const s = save.set; for (const k in save) delete save[k]; Object.assign(save, DEF(), { set: s }); writeSave(); }
