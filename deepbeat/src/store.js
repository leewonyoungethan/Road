// Saves: small JSON in localStorage, dug terrain in IndexedDB. Both fail soft.
const K = 'deepbeat.';
const mem = {};
export const kv = {
  get(k, d) { try { const s = localStorage.getItem(K + k); return s ? JSON.parse(s) : d; } catch { return mem[k] ?? d; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem(K + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { delete mem[k]; try { localStorage.removeItem(K + k); } catch { /* private mode */ } },
};
let db = null;
const open = () => db || (db = new Promise((res) => { try { const r = indexedDB.open('deepbeat', 1); r.onupgradeneeded = () => r.result.createObjectStore('t'); r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null); } catch { res(null); } }));
export async function saveEdits(map, stamp) {
  const d = await open(); if (!d) return false; const ids = new Int32Array(map.size), data = new Int8Array(map.size * 8000); let i = 0; for (const [k, v] of map) { ids[i] = k; data.set(v, i * 8000); i++; }
  return new Promise((res) => { try { const t = d.transaction('t', 'readwrite'); t.objectStore('t').put({ ids, data, stamp }, 'edits'); t.oncomplete = () => res(true); t.onerror = t.onabort = () => res(false); } catch { res(false); } });
}
export async function loadEdits(stamp) {
  const d = await open(); if (!d) return null;
  return new Promise((res) => { try { const r = d.transaction('t').objectStore('t').get('edits'); r.onsuccess = () => { const v = r.result; if (!v || v.stamp !== stamp) return res(null); const m = new Map(); v.ids.forEach((k, i) => m.set(k, v.data.slice(i * 8000, i * 8000 + 8000))); res(m); }; r.onerror = () => res(null); } catch { res(null); } });
}
