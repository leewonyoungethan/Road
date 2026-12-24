const KEY = 'dawnchaser.save';
export const defaults = () => ({ v: 1, sparks: 0, garage: {}, cars: { ember: 1 }, car: 'ember', mid: 0, maxMid: 0, ach: {}, hints: 0, stats: { runs: 0, wins: 0, kills: 0, dist: 0, score: 0 }, daily: { day: '', score: 0 }, run: null, set: { lang: (navigator.language || 'en').startsWith('ko') ? 'ko' : 'en', master: .8, music: .7, sfx: .8, quality: matchMedia('(pointer:coarse)').matches ? 1 : 2, shake: 1, flash: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1, numbers: 1, mirror: 1, keys: null } });
// The desktop build keeps its save in a file (for Steam Cloud); the browser build uses localStorage.
export function load() {
  const d = defaults(); let raw = null; try { raw = window.desktop ? window.desktop.load() : localStorage.getItem(KEY); } catch { }
  if (!raw) return d; try { const s = JSON.parse(raw); return { ...d, ...s, garage: { ...s.garage }, cars: { ember: 1, ...s.cars }, stats: { ...d.stats, ...s.stats }, daily: { ...d.daily, ...s.daily }, set: { ...d.set, ...s.set }, ach: { ...s.ach } }; } catch { return d; }
}
export function store(s) { const raw = JSON.stringify(s); try { window.desktop ? window.desktop.save(raw) : localStorage.setItem(KEY, raw); } catch { } }
