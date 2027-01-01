// First journey guidance: short lines that wait for the player to act.
import { L } from './i18n.js';
const el = () => document.querySelector('#coach');
export class Tutorial {
  constructor(app) {
    this.app = app; this.i = -1; const S = () => app.run?.S, sk = app.sky, night = () => S()?.phase === 'night';
    this.steps = [
      { at: [960, 890], when: () => S()?.phase === 'select', t: ['밤을 먹는 자가 별자리를 모두 지웠어요. 남은 별을 이어 밤을 되찾으세요. 먼저 <k>밤을 맞는다</k>를 누르세요.', 'The Devourer erased every constellation. Thread the stars that remain and win back the night. First, press <k>Face the night</k>.'], done: night },
      { at: [960, 90], when: night, t: ['어둠이 별자리를 모두 삼켰어요. <k>금빛 고리</k>가 뜬 별을 누르고, 다음 별로 이어 보세요!', 'The dark swallowed every constellation. Press the star in the <k>golden ring</k>, then thread the next one!'], done: () => sk.path.length >= 2 },
      { at: [960, 90], when: night, t: ['좋아요! 금빛 선을 따라 한 바퀴 돌아 <k>처음 별</k>로 닫으세요. 잘못 이으면 오른쪽 클릭으로 되돌려요.', 'Nice! Follow the golden line around and close the loop on the <k>first star</k>. Right-click to undo.'], done: () => sk.closed },
      { at: [960, 90], when: night, t: ['<l>빛</l> × <r>공명</r>이 점수예요. 이제 <k>그리기</k>를 눌러 별자리를 깨우세요!', '<l>Light</l> × <r>Resonance</r> is your score. Press <k>Cast</k> and wake it up!'], done: () => S()?.castNo > 0 },
      { at: [960, 90], when: () => night() && sk.enabled, t: ['별자리마다 <k>정령</k>이 깨어나 밤새 도와줘요. 아홉 문양에 아홉 정령! 앞서 그린 실을 가로지르면 <k>엮기</k>로 <r>공명</r>도 올라요.', 'Each constellation wakes a <k>spirit</k> that helps all night. Nine patterns, nine spirits! Cross an earlier thread to <k>weave</k> for more <r>Resonance</r>.'], next: 1 },
      { at: [960, 90], when: () => night() && sk.enabled, t: ['별이 마음에 안 들면 <k>하늘 돌리기</k>. 실에 꿴 별은 남고 나머지가 바뀌어요. 목표 빛에 닿을 때까지 그려 보세요.', 'Don’t like these stars? <k>Turn the sky</k>: threaded stars stay, the rest change. Keep casting until you reach the target.'], next: 1 },
      { at: [960, 980], when: () => S()?.phase === 'market', t: ['장터에서 <k>신화</k>를 모으세요. 신화는 매번 저절로 발동하고, 서로 맞물릴수록 강해져요. 별가루 5개마다 이자도 붙어요.', 'Collect <k>myths</k> here. They trigger on every cast and grow stronger together. You also earn interest per 5 Stardust.'], next: 1 },
      { at: [960, 980], when: () => S()?.phase === 'select' && S().night === 2, t: ['세 번째 밤은 <k>식(蝕)</k>이에요. 매번 다른 저주가 걸려요. 미리 읽고 대비하세요.', 'The third night is an <k>Eclipse</k>, with a different curse each time. Read it and prepare.'], next: 1, last: 1 },
    ]; this.next();
  }
  next() { this.i++; this.shown = false; el().hidden = true; const s = this.steps[this.i]; if (!s) { this.app.meta.tutorial = true; this.app.saveMeta(); this.app.tut = null; } }
  poke() { } end() { el().hidden = true; }
  frame() {
    const s = this.steps[this.i]; if (!s) return; if (s.done?.()) return this.next(); const ok = s.when() && !this.app.modals.length && !this.app.busy; if (ok && !this.shown) { this.shown = true; const e = el(); e.hidden = false; e.style.left = s.at[0] + 'px'; e.style.top = s.at[1] + 'px'; e.innerHTML = `<p>${L(s.t)}</p><div>${s.next ? `<button class="btn sm main" data-act="coachnext">${L('알겠어요', 'Got it')}</button>` : ''}<button class="lk" data-act="coachskip">${L('안내 끄기', 'Skip guide')}</button></div>`; } else if (!ok && this.shown) { this.shown = false; el().hidden = true; }
  }
}
