// First journey guidance: short lines that wait for the player to act.
import { L } from './i18n.js';
const el = () => document.querySelector('#coach');
export class Tutorial {
  constructor(app) {
    this.app = app; this.i = -1; const S = () => app.run?.S, sk = app.sky, night = () => S()?.phase === 'night';
    this.steps = [
      { at: [960, 890], when: () => S()?.phase === 'select', t: ['밤을 먹는 자가 별자리를 모두 지웠어요. 남은 별을 이어 밤을 되찾으세요. 먼저 <k>밤을 맞는다</k>를 누르세요.', 'The Devourer erased every constellation. Thread the stars that remain and win back the night. First, press <k>Face the night</k>.'], done: night },
      { at: [960, 90], when: night, t: ['별을 누르고, 가까운 별로 <k>실을 이어 보세요</k>. 누른 채 끌어도 돼요.', 'Press a star, then <k>thread it</k> to one nearby. You can also hold and drag.'], done: () => sk.path.length >= 2 },
      { at: [960, 90], when: night, t: ['별을 <k>셋 이상</k> 이은 다음, <k>처음 별</k>을 다시 눌러 고리를 닫으세요. 실이 모자라면 오른쪽 클릭이나 무르기로 되돌려요.', 'Thread <k>three or more</k>, then press the <k>first star</k> again to close the loop. Right-click or Undo if you run short of thread.'], done: () => sk.closed },
      { at: [960, 90], when: night, t: ['화면 아래를 보세요. <l>빛</l> × <r>공명</r>이 이 별자리의 점수예요. 꿴 별과 고리에 갇힌 별이 빛을 더해요. 이제 <k>그리기</k>!', 'Look at the bottom: <l>Light</l> × <r>Resonance</r> is what this constellation is worth. Threaded and enclosed stars add light. Now <k>Cast</k> it!'], done: () => S()?.castNo > 0 },
      { at: [960, 90], when: () => night() && sk.enabled, t: ['그린 별자리는 밤새 남아 <k>멜로디</k>가 돼요. 새 실로 그 위를 가로지르면 <k>엮기</k>가 되어 <r>공명</r>이 올라요.', 'Your constellation stays all night and becomes <k>a melody</k>. Cross it with a new thread to <k>weave</k> and raise <r>Resonance</r>.'], next: 1 },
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
