// AI 성우: 미리 만들어 둔 음성(voice/)을 꺼내 쓴다. 직접 쓴 글처럼 녹음이 없는 말은 기기 음성으로 읽는다.
(function () {
  let idx = null, who = 'f'; const packs = new Map(), bufs = new Map();
  const ready = fetch('voice/index.json').then(r => r.ok ? r.json() : null).then(j => { idx = j; }).catch(() => {});
  const pack = n => { if (!packs.has(n)) packs.set(n, fetch(`voice/${n}.mp3`).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).catch(() => { packs.delete(n); return null; })); return packs.get(n); };
  // 사람이 남의 얼굴을 쓴 드문 경우는 녹음이 없어서 '○○ 얼굴을 한'을 빼고 읽는다
  const find = (v, s) => idx && (idx[v + '|' + s] || idx[v + '|' + s.replace(/\S+ 얼굴을 한 /g, '')]);
  async function get(v, s) { // AudioBuffer 또는 null
    await ready; const e = find(v, s), ac = Snd.ctx(); if (!e || !ac) return null; const k = e.join();
    if (!bufs.has(k)) bufs.set(k, pack(e[0]).then(b => b && ac.decodeAudioData(b.slice(e[1], e[1] + e[2]))).catch(() => null));
    const b = await bufs.get(k); if (!b) bufs.delete(k); return b;
  }
  let now = null;
  const stop = () => { if (now) { now.onended = null; try { now.stop(); } catch {} now = null; Snd.duck(false); } if (window.speechSynthesis) speechSynthesis.cancel(); };
  const play = b => new Promise(ok => { stop(); const s = Snd.clip(b); if (!s) return ok(); now = s; Snd.duck(true); s.onended = () => { if (now === s) { now = null; Snd.duck(false); } ok(); }; });
  const sys = () => window.speechSynthesis && speechSynthesis.getVoices().find(v => /^ko/i.test(v.lang));
  const read = s => new Promise(ok => { const v = sys(); if (!v) return ok(false); stop(); const u = new SpeechSynthesisUtterance(s); u.voice = v; u.lang = 'ko-KR'; u.rate = 1.15; u.onend = u.onerror = () => ok(true); speechSynthesis.speak(u); setTimeout(() => ok(true), 9000); });
  window.Voice = { get, play, read, stop, sys, get who() { return who; }, set who(v) { who = v === 'm' ? 'm' : 'f'; } };
})();
