import { PATTERNS } from './data.js';
const ADJ = {
  0: [['푸른', 'Azure'], ['비에 젖은', 'Rain-soaked'], ['새벽의', 'Dawnlit'], ['물결치는', 'Rippling'], ['얼어붙은', 'Frozen']],
  1: [['하얀', 'Pale'], ['눈먼', 'Blind'], ['소금빛', 'Salt-white'], ['고요한', 'Silent'], ['첫눈의', 'First-snow']],
  2: [['금빛', 'Golden'], ['한낮을 꿈꾸는', 'Noon-dreaming'], ['꿀을 훔친', 'Honey-thief'], ['늦여름의', 'Late-summer'], ['불 켜진', 'Lamplit']],
  3: [['붉은', 'Crimson'], ['성난', 'Furious'], ['심장을 쥔', 'Heart-holding'], ['타오르는', 'Burning'], ['마지막 잔의', 'Last-cup']],
  4: [['보랏빛', 'Violet'], ['잠든', 'Sleeping'], ['길 잃은', 'Lost'], ['꿈꾸는', 'Dreaming'], ['이름 없는', 'Nameless']],
  s: [['일곱 빛', 'Many-coloured'], ['축제의', 'Festival'], ['무지개를 삼킨', 'Rainbow-eating']],
};
const NOUN = {
  spark: [['불씨', 'Ember'], ['바늘', 'Needle'], ['눈짓', 'Wink'], ['빗방울', 'Raindrop'], ['가시', 'Thorn'], ['귀뚜라미', 'Cricket']],
  river: [['뱀장어', 'Eel'], ['강', 'River'], ['피리', 'Flute'], ['낚싯대', 'Fishing Rod'], ['철새', 'Migrant Bird'], ['계단', 'Stair'], ['머리카락', 'Lock of Hair']],
  triangle: [['산', 'Mountain'], ['돛', 'Sail'], ['고깔', 'Paper Hat'], ['여우 귀', 'Fox Ear'], ['천막', 'Tent'], ['이빨', 'Tooth']],
  kite: [['연', 'Kite'], ['창문', 'Window'], ['가오리', 'Ray'], ['책', 'Book'], ['등잔', 'Oil Lamp'], ['문', 'Door']],
  crown: [['왕관', 'Crown'], ['집', 'House'], ['종', 'Bell'], ['손바닥', 'Open Palm'], ['주전자', 'Kettle'], ['곰', 'Bear']],
  wheel: [['우물', 'Well'], ['수레바퀴', 'Wheel'], ['고래', 'Whale'], ['호수', 'Lake'], ['거울', 'Mirror'], ['달항아리', 'Moon Jar']],
  knot: [['매듭', 'Knot'], ['고양이 수염', 'Cat Whisker'], ['가위', 'Scissors'], ['리본', 'Ribbon'], ['물음표', 'Question'], ['덩굴', 'Vine']],
  butterfly: [['나비', 'Butterfly'], ['모래시계', 'Hourglass'], ['나방', 'Moth'], ['나비넥타이', 'Bow Tie'], ['물고기', 'Fish'], ['쌍둥이', 'Twins']],
  starburst: [['별꽃', 'Starflower'], ['불가사리', 'Starfish'], ['왕거미', 'Orb Weaver'], ['눈송이', 'Snowflake'], ['심장', 'Heart'], ['폭죽', 'Firework']],
};
const jong = w => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; };
export function nameFor(pid, stars, spectrum, h) {
  const cnt = [0, 0, 0, 0, 0]; stars.forEach(s => cnt[s.c]++);
  const key = spectrum ? 's' : cnt.indexOf(Math.max(...cnt));
  const A = ADJ[key], N = NOUN[PATTERNS[pid].id];
  const a = A[h % A.length], n = N[(h >>> 5) % N.length];
  return [`${a[0]} ${n[0]}자리`, `The ${a[1]} ${n[1]}`];
}
export { jong };
