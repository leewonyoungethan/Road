// Curses are flags read by the engine. `obstacle` bosses put a body into the sky.
export const BOSSES = [
  { id: 'moon', name: ['가로막는 달', 'The Moon Between'], desc: ['하늘 한가운데 달이 떠 있다. 실이 달을 <k>지날 수 없다</k>', 'A moon fills the middle of the sky. Thread <k>cannot pass</k> through it'], min: 1, hue: [0.8, 0.85, 1] },
  { id: 'veil', name: ['장막', 'The Veil'], desc: ['별 5개가 구름에 가려 <k>정체를 숨긴다</k>', 'Five stars are <k>hidden</k> behind cloud until threaded'], min: 1, hue: [0.5, 0.55, 0.7] },
  { id: 'gale', name: ['돌개바람', 'The Gale'], desc: ['별들이 바람에 <k>떠밀려 다닌다</k>', 'The stars <k>drift</k> in the wind'], min: 1, hue: [0.5, 0.9, 0.85] },
  { id: 'shears', name: ['가위', 'The Shears'], desc: ['실 길이가 <k>3분의 1 줄어든다</k>', 'Thread is <k>one third shorter</k>'], min: 1, hue: [0.9, 0.5, 0.5] },
  { id: 'blight', name: ['빛바램', 'The Fading'], desc: ['한 가지 색의 별이 <k>힘을 잃는다</k>', 'Stars of one colour are <k>powerless</k>'], min: 1, hue: [0.6, 0.6, 0.6] },
  { id: 'impatient', name: ['성급한 새벽', 'The Hasty Dawn'], desc: ['그리기 <k>-1</k>', '<k>−1 Cast</k>'], min: 1, hue: [1, 0.6, 0.35] },
  { id: 'frost', name: ['얼어붙은 하늘', 'The Frozen Sky'], desc: ['하늘을 <k>돌릴 수 없다</k>', 'The sky <k>cannot be turned</k>'], min: 1, hue: [0.5, 0.85, 1] },
  { id: 'warden', name: ['파수꾼', 'The Warden'], desc: ['같은 문양은 하룻밤에 <k>한 번만</k> 빛난다', 'Each pattern shines only <k>once</k> this night'], min: 2, hue: [1, 0.85, 0.4] },
  { id: 'cutter', name: ['매듭 끊는 자', 'The Knotcutter'], desc: ['앞서 그린 별자리와 <k>엮을 수 없다</k>', 'Thread <k>cannot cross</k> your earlier constellations'], min: 2, hue: [1, 0.4, 0.55] },
  { id: 'thirst', name: ['목마름', 'The Thirst'], desc: ['문양의 기본 빛과 공명이 <k>절반</k>', 'Pattern base Light and Resonance are <k>halved</k>'], min: 2, hue: [0.9, 0.7, 0.4] },
  { id: 'toll', name: ['뱃삯 받는 자', 'The Toll-taker'], desc: ['꿴 별 하나마다 <d>별가루 1</d>을 낸다', 'Pay <d>1 Stardust</d> for each star threaded'], min: 2, hue: [0.8, 0.7, 0.3] },
  { id: 'hollow', name: ['텅 빈 자', 'The Hollow'], desc: ['<k>닫힌 고리</k>만 빛난다', 'Only <k>closed loops</k> shine'], min: 2, hue: [0.55, 0.4, 0.8] },
  { id: 'mute', name: ['침묵', 'The Hush'], desc: ['그릴 때마다 신화 하나가 <k>잠든다</k>', 'One myth falls <k>asleep</k> each cast'], min: 3, hue: [0.5, 0.5, 0.65] },
  { id: 'tyrant', name: ['폭군', 'The Tyrant'], desc: ['별 <k>5개 이상</k>을 꿰어야 빛난다', 'Only threads of <k>5+ stars</k> shine'], min: 3, hue: [1, 0.35, 0.2] },
];
export const FINALS = [
  { id: 'devourer', name: ['밤을 먹는 자', 'The Devourer'], desc: ['검은 구멍이 실을 막고, 그릴 때마다 <k>자라나</k> 별을 삼킨다', 'A black hole blocks your thread, <k>grows</k> each cast and swallows stars'], final: 1, hue: [1, 0.55, 0.2] },
  { id: 'unweaver', name: ['푸는 자', 'The Unweaver'], desc: ['그리기 전마다 모은 빛의 <k>4분의 1</k>을 풀어 버린다', 'Unravels <k>a quarter</k> of your gathered light before each cast'], final: 1, hue: [0.7, 0.45, 1] },
];
export const BOSS = Object.fromEntries([...BOSSES, ...FINALS].map(b => [b.id, b]));
