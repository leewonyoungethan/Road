// Persistence. In the desktop build files go through the preload bridge (Steam Cloud friendly); on the web, localStorage.
const mem = {}; const N = typeof window !== 'undefined' && window.asterNative;
export function read(k) { try { const t = N ? N.read(k) : localStorage.getItem('asterlude.' + k) ?? mem[k]; return t ? JSON.parse(t) : null; } catch { return null; } }
export function write(k, v) { const t = JSON.stringify(v); mem[k] = t; try { N ? N.write(k, t) : localStorage.setItem('asterlude.' + k, t); } catch { /* private mode: keep the in-memory copy */ } }
export function remove(k) { delete mem[k]; try { N ? N.remove(k) : localStorage.removeItem('asterlude.' + k); } catch { /* nothing stored */ } }
const DEF = { ver: 1, settings: { lang: (typeof navigator !== 'undefined' && !/^ko/.test(navigator.language || 'ko')) ? 'en' : 'ko', master: 0.8, music: 0.7, sfx: 0.8, speed: 1, shake: true, motion: true, numbers: true, exact: false, quality: 1, autoq: true, fullscreen: false }, ach: {}, seen: {}, wins: {}, depth: 0, tutorial: false, history: [], daily: {}, totals: { runs: 0, wins: 0, casts: 0, best: 0, bestAct: 0, starburst: 0, closed: 0, enclosed: 0, eclipses: 0, weaves: 0 } };
export function loadMeta() { const m = read('meta') || {}; const d = JSON.parse(JSON.stringify(DEF)); return { ...d, ...m, settings: { ...d.settings, ...m.settings }, totals: { ...d.totals, ...m.totals } }; }
export const ACH = [
  { id: 'first', name: ['첫 실마리', 'First Thread'], desc: ['첫 별자리를 그린다', 'Draw your first constellation'] },
  { id: 'eclipse1', name: ['첫 새벽', 'First Dawn'], desc: ['식(蝕)을 하나 넘긴다', 'Survive an Eclipse'] },
  { id: 'act3', name: ['솔숲의 나그네', 'Traveller in the Pines'], desc: ['세 번째 하늘에 닿는다', 'Reach the third sky'], deck: 'mine' },
  { id: 'act5', name: ['소금 위의 발자국', 'Footprints on Salt'], desc: ['다섯 번째 하늘에 닿는다', 'Reach the fifth sky'] },
  { id: 'act8', name: ['세상의 끝', "World's Edge"], desc: ['여덟 번째 하늘에 닿는다', 'Reach the eighth sky'], myth: 'sunbird' },
  { id: 'win', name: ['밤을 되찾은 사람', 'The One Who Returned the Night'], desc: ['여정을 끝까지 마친다', 'Complete a journey'], deck: 'iceDome' },
  { id: 'depth3', name: ['깊은 밤', 'Deep Night'], desc: ['깊이 3 이상에서 여정을 마친다', 'Complete a journey at Depth 3 or deeper'], deck: 'hermit' },
  { id: 'depth8', name: ['바닥 없는 밤', 'Bottomless Night'], desc: ['깊이 8에서 여정을 마친다', 'Complete a journey at Depth 8'] },
  { id: 'weave5', name: ['촘촘한 밤', 'Close-knit Night'], desc: ['한 번에 5번 이상 엮는다', 'Weave 5+ times in one cast'], deck: 'spinner' },
  { id: 'mono5', name: ['한 가지 마음', 'Of One Mind'], desc: ['같은 색 별 5개 이상으로 단색 화음을 이룬다', 'Make a Monochrome harmony with 5+ stars'], deck: 'abbey' },
  { id: 'special10', name: ['별난 별들', 'Strange Stars'], desc: ['특별한 별을 10개 이상 가진다', 'Own 10+ special stars'], deck: 'glass' },
  { id: 'starburst10', name: ['별꽃 만발', 'In Full Bloom'], desc: ['별꽃을 모두 10번 그린다', 'Draw 10 Starbursts in total'], deck: 'broken' },
  { id: 'destroy5', name: ['재에서', 'From Ashes'], desc: ['한 여정에서 별 5개를 소멸시킨다', 'Destroy 5 stars in one journey'], myth: 'phoenix' },
  { id: 'enclose5', name: ['울타리', 'The Fold'], desc: ['한 번에 별 5개를 가둔다', 'Enclose 5 stars in one cast'], myth: 'dragon' },
  { id: 'enclose60', name: ['깊은 그물', 'Deep Net'], desc: ['별을 모두 60개 가둔다', 'Enclose 60 stars in total'], myth: 'kraken' },
  { id: 'score10k', name: ['눈부신 밤', 'Dazzling'], desc: ['한 번에 빛 10,000을 모은다', 'Gather 10,000 light in one cast'], myth: 'queen' },
  { id: 'score100k', name: ['십만 등불', 'A Sky of Lamps'], desc: ['한 번에 빛 100,000을 모은다', 'Gather 100,000 light in one cast'], myth: 'twins' },
  { id: 'nine', name: ['긴 이야기', 'A Long Story'], desc: ['한 번에 별 9개를 꿴다', 'Thread 9 stars in one cast'], myth: 'crane' },
  { id: 'eclipse8', name: ['식을 삼킨 자', 'Eclipse-eater'], desc: ['식(蝕)을 모두 8번 넘긴다', 'Survive 8 Eclipses in total'], myth: 'labyrinth' },
  { id: 'closed60', name: ['고리 짓는 손', 'Loop-maker'], desc: ['닫힌 고리를 모두 60번 그린다', 'Draw 60 closed loops in total'], myth: 'weaver' },
  { id: 'river9', name: ['은하수', 'The River Above'], desc: ['별 8개 이상으로 강줄기를 그린다', 'Draw a River of 8+ stars'], myth: 'mirinae' },
  { id: 'rich', name: ['별가루 부자', 'Made of Stardust'], desc: ['별가루 60개를 가진다', 'Hold 60 Stardust'] },
  { id: 'oneshot', name: ['단 한 획', 'A Single Stroke'], desc: ['그리기 한 번으로 식(蝕)을 넘긴다', 'Survive an Eclipse with a single cast'] },
  { id: 'skips', name: ['꿈길', 'Dreamwalker'], desc: ['한 여정에서 밤을 5번 건너뛴다', 'Skip 5 nights in one journey'], myth: 'reaper' },
  { id: 'scholar', name: ['이야기꾼', 'Storyteller'], desc: ['신화를 30가지 만난다', 'Meet 30 different myths'] },
  { id: 'menagerie', name: ['아홉 정령', 'Nine Spirits'], desc: ['아홉 정령을 모두 깨운다', 'Wake all nine spirits'] },
  { id: 'supernova', name: ['초신성!', 'Supernova!'], desc: ['한 번에 목표의 두 배를 모은다', 'Gather twice the target in one cast'] },
  { id: 'daily', name: ['같은 하늘 아래', 'Under the Same Sky'], desc: ['오늘의 하늘을 플레이한다', "Play a daily sky"] },
  { id: 'endless', name: ['지도 밖으로', 'Off the Map'], desc: ['끝없는 밤에서 열 번째 하늘에 닿는다', 'Reach the tenth sky in endless night'] },
];
export const lockedMyths = meta => ACH.filter(a => a.myth && !meta.ach[a.id]).map(a => a.myth);
