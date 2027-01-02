export const RELICS=[
 {id:'claw',r:0,ko:['매의 발톱','갈고리 사거리 +30%, 감기 속도 +15%'],en:['Falcon Talon','Hook range +30%, reel speed +15%'],f:m=>{m.hookR*=1.3;m.reel*=1.15}},
 {id:'wing',r:1,ko:['학의 날개','공중 점프 +1'],en:['Crane Wing','+1 air jump'],f:m=>{m.airJumps++}},
 {id:'bell',r:1,ko:['번개 방울','베기 적중 시 20% 확률로 다른 모든 심장에 벼락'],en:['Thunder Bell','Strikes have a 20% chance to call lightning on every other heart'],f:m=>{m.thunder+=.2}},
 {id:'fang',r:0,ko:['호랑이 이빨','속도에서 오는 피해 +30%'],en:['Tiger Fang','Damage from speed +30%'],f:m=>{m.speed+=.3}},
 {id:'club',r:0,ko:['도깨비 방망이','모든 피해 +18%'],en:['Goblin Club','All damage +18%'],f:m=>{m.dmg*=1.18}},
 {id:'pouch',r:0,ko:['복주머니','최대 체력 +2, 즉시 2 회복'],en:['Lucky Pouch','Max health +2 and heal 2'],f:(m,p)=>{m.maxHp+=2;p&&(p.hp+=2)}},
 {id:'ember',r:0,ko:['불씨 노리개','연격 1회당 피해 +3%p'],en:['Ember Charm','+3% damage per combo hit'],f:m=>{m.combo+=.03}},
 {id:'sling',r:0,ko:['돌팔매 줄','되받아친 바위 피해 2배'],en:['Stone Sling','Reflected boulders deal double damage'],f:m=>{m.reflect*=2}},
 {id:'scale',r:0,ko:['용의 비늘','급강하 가속 +45%'],en:['Dragon Scale','Dive acceleration +45%'],f:m=>{m.dive*=1.45}},
 {id:'shoe',r:0,ko:['구름 신발','구름 갈고리 +2회'],en:['Cloud Shoes','+2 cloud hooks'],f:m=>{m.clouds+=2}},
 {id:'mochi',r:1,ko:['달토끼 떡','돌나비를 베면 30% 확률로 1 회복'],en:['Moon Rabbit Cake','Cutting a stone moth has a 30% chance to heal 1'],f:m=>{m.miniHeal+=.3}},
 {id:'drum',r:0,ko:['신명나는 북','필살 게이지 획득 +50%'],en:['Spirit Drum','Ultimate charge +50%'],f:m=>{m.ult*=1.5}},
 {id:'lens',r:1,ko:['천리경','맹공 발동 속도 200 → 160km/h'],en:['Far-Seer Lens','Critical speed threshold 200 → 160 km/h'],f:m=>{m.crit=Math.min(m.crit,200)-40}},
 {id:'whiteclaw',r:1,ko:['백호의 발톱','맹공 피해 배수 +0.6'],en:['White Tiger Claw','Critical multiplier +0.6'],f:m=>{m.critMul+=.6}},
 {id:'ginseng',r:1,ko:['천년 산삼','25초마다 1 회복'],en:['Thousand-Year Ginseng','Heal 1 every 25 seconds'],f:m=>{m.regen=m.regen?m.regen*.6:25}},
 {id:'shell',r:1,ko:['거북 등껍질','사냥마다 보호막 2겹'],en:['Tortoise Shell','2 shields every hunt'],f:(m,p)=>{m.shield+=2;p&&(p.shield=(p.shield??0)+2)}},
 {id:'phoenix',r:2,ko:['불사조 깃털','쓰러지면 한 번 되살아난다'],en:['Phoenix Feather','Revive once when you fall'],f:m=>{m.revive++}},
 {id:'cliff',r:1,ko:['벼랑 끝 부적','체력 2 이하일 때 피해 +70%'],en:['Cliffside Talisman','+70% damage at 2 health or less'],f:m=>{m.lowHp+=.7}},
 {id:'pinwheel',r:1,ko:['바람개비','땅에 닿지 않을수록 피해 증가 (최대 +60%)'],en:['Pinwheel','Damage grows while airborne (up to +60%)'],f:m=>{m.airDmg+=.6}},
 {id:'barb',r:0,ko:['가시 갈고리','거신에 갈고리를 걸면 가까운 심장에 피해 60'],en:['Barbed Hook','Hooking a colossus deals 60 to a nearby heart'],f:m=>{m.hookDmg+=60}},
 {id:'firework',r:1,ko:['구슬 폭죽','구슬을 베면 가까운 심장에 피해 90'],en:['Orb Firework','Cutting an orb deals 90 to a nearby heart'],f:m=>{m.orbBurst+=90}},
 {id:'rhythm',r:0,ko:['장단 소고','연격 유지 +3초, 연속 베기 한계 +2'],en:['Rhythm Drum','Combo lasts +3s, +2 chained strikes before recoil'],f:m=>{m.comboT+=3;m.pogo+=2}},
 {id:'snow',r:1,ko:['첫눈','사냥의 첫 베기 피해 5배'],en:['First Snow','First strike of each hunt deals 5x'],f:m=>{m.firstHit+=4}},
 {id:'quake',r:0,ko:['지진 짚신','급강하 착지가 커지고 가까운 심장에 피해'],en:['Quake Sandals','Dive landings grow and hurt nearby hearts'],f:m=>{m.slam++}},
 {id:'sun',r:2,ko:['해의 조각','피해 +30%, 속도 피해 +30%'],en:['Shard of the Sun','+30% damage and +30% speed damage'],f:m=>{m.dmg*=1.3;m.speed+=.3}},
 {id:'moon',r:2,ko:['달의 조각','공중 점프 +1, 구름 갈고리 +2, 감기 +30%'],en:['Shard of the Moon','+1 air jump, +2 cloud hooks, +30% reel'],f:m=>{m.airJumps++;m.clouds+=2;m.reel*=1.3}}];
export const UPG=[
 {id:'hp',icon:'ginseng',max:3,c:[40,90,160],ko:['단단한 몸','최대 체력 +1'],en:['Sturdy Body','Max health +1'],f:(m,n)=>{m.maxHp+=n}},
 {id:'dmg',icon:'fang',max:5,c:[30,60,100,150,220],ko:['날 세우기','모든 피해 +6%'],en:['Whetstone','All damage +6%'],f:(m,n)=>{m.dmg*=1+.06*n}},
 {id:'hook',icon:'barb',max:3,c:[30,70,120],ko:['긴 밧줄','갈고리 사거리 +10%'],en:['Long Rope','Hook range +10%'],f:(m,n)=>{m.hookR*=1+.1*n}},
 {id:'ult',icon:'drum',max:3,c:[40,80,140],ko:['신명','필살 게이지 +15%'],en:['Spirit','Ultimate charge +15%'],f:(m,n)=>{m.ult*=1+.15*n}},
 {id:'cloud',icon:'shoe',max:2,c:[60,130],ko:['구름 걸음','구름 갈고리 +1'],en:['Cloud Step','+1 cloud hook'],f:(m,n)=>{m.clouds+=n}},
 {id:'start',icon:'bundle',max:2,c:[120,260],ko:['길잡이 보따리','유물 1개를 갖고 출발'],en:['Guide Bundle','Start with a relic'],f:()=>{}},
 {id:'reroll',icon:'yut',max:3,c:[50,100,180],ko:['다시 뽑기','유물 다시 뽑기 +1'],en:['Redraw','+1 relic reroll'],f:()=>{}},
 {id:'seed',icon:'pouch',max:3,c:[50,110,200],ko:['넉넉한 주머니','씨앗 획득 +15%'],en:['Deep Pockets','Seeds earned +15%'],f:(m,n)=>{m.gold*=1+.15*n}}];
export const BLADES=[
 {id:'hwando',ko:['환도','균형 잡힌 기본 검'],en:['Hwando','The balanced blade'],c:'#ffb35a',f:()=>{}},
 {id:'woldo',need:'turtle',ko:['월도','피해 +30%, 연격 유지시간 -1.5초'],en:['Woldo','+30% damage, combo lasts 1.5s less'],c:'#7fd0ff',f:m=>{m.dmg*=1.3;m.comboT-=1.5}},
 {id:'twin',need:'serpent',ko:['쌍칼','피해 -15%, 연격 보너스 2배, 연속 베기 +3'],en:['Twin Blades','-15% damage, double combo bonus, +3 chained strikes'],c:'#ff7ab8',f:m=>{m.dmg*=.85;m.combo*=2;m.pogo+=3}},
 {id:'bolt',need:'king',ko:['벼락검','베기마다 25% 확률로 벼락'],en:['Bolt Blade','25% chance of lightning on strike'],c:'#c9a0ff',f:m=>{m.thunder+=.25}}];
export const SCARF=[{id:'red',c:['#e8402a','#ffb03a'],ko:'불꽃',en:'Flame'},{id:'blue',c:['#2a6ae8','#9fe8ff'],ko:'바다',en:'Sea',a:'a_haru'},{id:'green',c:['#1f9a5a','#e8f07a'],ko:'새순',en:'Sprout',a:'a_first'},{id:'purple',c:['#7a3ad0','#ffb0f0'],ko:'밤하늘',en:'Dusk',a:'a_speed'},{id:'white',c:['#f4f4ff','#8ab0ff'],ko:'눈꽃',en:'Snow',a:'a_tiger'},{id:'gold',c:['#f0b020','#fff6c0'],ko:'해님',en:'Sun',a:'a_king'}];
export const ACH=[
 {id:'a_first',ko:['첫 번째 꽃산','거신을 처음 잠재운다'],en:['First Bloom','Put your first colossus to sleep']},
 {id:'a_haru',ko:['하르방 안녕','돌하르방을 잠재운다'],en:['Goodnight, Grandfather','Put Harubang to sleep']},
 {id:'a_serpent',ko:['승천은 다음에','이무기를 잠재운다'],en:['Not Yet a Dragon','Put the Imugi to sleep']},
 {id:'a_whale',ko:['구름 낚시','구름고래를 잠재운다'],en:['Cloud Fishing','Put the Sky Whale to sleep']},
 {id:'a_tiger',ko:['담배 피우던 시절','백호를 잠재운다'],en:['Once Upon a Tiger','Put the White Tiger to sleep']},
 {id:'a_king',ko:['산신의 꿈','산신을 잠재운다'],en:['The Mountain Dreams','Put the Mountain Spirit to sleep']},
 {id:'a_speed',ko:['바람보다 빠르게','시속 330km로 베기'],en:['Faster than Wind','Strike at 330 km/h']},
 {id:'a_combo20',ko:['신명','20연격'],en:['In the Groove','20-hit combo']},
 {id:'a_combo50',ko:['무아지경','50연격'],en:['Flow State','50-hit combo']},
 {id:'a_nohit',ko:['털끝 하나','한 대도 맞지 않고 사냥 성공'],en:['Untouched','Win a hunt without being hit']},
 {id:'a_reflect',ko:['돌려드립니다','바위를 거신에게 되받아친다'],en:['Return to Sender','Reflect a boulder into a colossus']},
 {id:'a_air',ko:['땅이 뭐더라','30초 동안 땅을 밟지 않기'],en:['What Ground?','Stay airborne for 30 seconds']},
 {id:'a_srank',ko:['명궁 말고 명검','S등급 달성'],en:['Masterpiece','Earn an S rank']},
 {id:'a_fast',ko:['번갯불에 콩','2분 안에 거신 잠재우기'],en:['Quick Nap','Win a hunt within 2 minutes']},
 {id:'a_relic8',ko:['보부상','한 여정에서 유물 8개'],en:['Peddler','Hold 8 relics in one journey']},
 {id:'a_asc3',ko:['세 번 깨어난 산','각성 3단계 완주'],en:['Thrice Awakened','Clear a journey at Awakening 3']},
 {id:'a_endless',ko:['끝없는 길','끝없는 산에서 10마리'],en:['The Endless Road','Beat 10 colossi in Endless']},
 {id:'a_imp10',ko:['숨바꼭질','숨은 꼬마 도깨비 10마리를 찾는다'],en:['Hide and Seek','Find 10 hidden little goblins']},
 {id:'a_impall',ko:['다 찾았다','꼬마 도깨비를 모두 찾는다'],en:['Found You All','Find every little goblin']},
 {id:'a_chests',ko:['보물 지도','온 땅의 유물 상자를 모두 연다'],en:['Treasure Map','Open every relic chest in the land']},
 {id:'a_openall',ko:['모두 꽃산','자유 여정에서 여섯 산을 모두 잠재운다'],en:['All in Bloom','Put all six mountains to sleep in Free Roam']}];
export const REGN={valley:{ko:['꽃들판','현무가 거니는 봄'],en:['Blossom Plains','Where the tortoise strolls']},jeju:{ko:['바람 섬','하르방이 지키는 바다'],en:['Isle of Wind','Grandfather watches the sea']},maple:{ko:['단풍골','이무기가 감도는 붉은 골짜기'],en:['Maple Gorge','The ridge-serpent circles here']},snow:{ko:['눈마루','백호의 눈밭'],en:['Snow Reach','The white tiger\'s field']},cloud:{ko:['안개 꽃터','머리 위로 고래가 지나간다'],en:['Mist Gardens','A whale passes overhead']},peak:{ko:['산신 봉우리','모든 길이 여기로 오른다'],en:['Spirit Caldera','Every road climbs here']}};
// what each sleeping mountain lends you
export const BLESS={turtle:{icon:'shell',ko:['등껍질의 가호','보호막 2겹이 생기고, 깨져도 저절로 돌아온다'],en:['Blessing of the Shell','Two shields that grow back on their own'],f:m=>{m.shield+=2;m.shReg=24}},
 harubang:{icon:'quake',ko:['바위 주먹의 가호','피해 +12%, 급강하로 땅을 치면 심장까지 울린다'],en:['Blessing of the Stone Fist','+12% damage, dive landings shake nearby hearts'],f:m=>{m.dmg*=1.12;m.slam++}},
 serpent:{icon:'claw',ko:['긴 비늘의 가호','갈고리가 25% 더 멀리 닿고 더 빨리 감긴다'],en:['Blessing of the Long Scale','Hooks reach and reel 25% further and faster'],f:m=>{m.hookR*=1.25;m.reel*=1.25}},
 whale:{icon:'pinwheel',ko:['고래 숨의 가호','땅에서 급강하를 누른 채 점프하면 하늘로 솟구친다'],en:['Blessing of the Whale\'s Breath','On the ground, hold dive and jump to burst into the sky'],f:m=>{m.gale=1}},
 tiger:{icon:'whiteclaw',ko:['호랑이 발의 가호','1.6배 빠르게 벽을 타고, 기력 +30'],en:['Blessing of the Tiger\'s Paw','Climb 1.6x faster, stamina +30'],f:m=>{m.climb*=1.6;m.stam+=30}},
 king:{icon:'sun',ko:['산신의 가호','피해 +30%, 기력 +50. 이제 온 땅이 네 놀이터다'],en:['Blessing of the Mountain','+30% damage, stamina +50. The whole land is yours to play in'],f:m=>{m.dmg*=1.3;m.stam+=50}}};
export const BN={turtle:{ko:['현무','이끼 낀 큰 거북'],en:['HYEONMU','The Moss-Backed Tortoise']},harubang:{ko:['돌하르방','바다를 지키던 할아버지'],en:['HARUBANG','Grandfather of the Shore']},serpent:{ko:['이무기','용이 되지 못한 산맥'],en:['IMUGI','The Ridge That Would Be Dragon']},whale:{ko:['구름고래','섬을 업은 노래'],en:['SKY WHALE','The Song That Carries Islands']},tiger:{ko:['백호','눈보라의 주인'],en:['BAEKHO','Lord of the Blizzard']},king:{ko:['산신','모든 산의 처음'],en:['SANSHIN','The First of All Mountains']}};
export const ORDER=['turtle','harubang','serpent','whale','tiger','king'];
export const TX={ko:{open:'자유 여정',openS:'잠든 산',onew:'자유 여정 처음부터',onewQ:'정말 처음부터? 한 번 더 누르세요',openD:'여섯 산을 잠재워라. 길도 순서도 네 마음이다.',weave:'땅을 잇는 중',map:'지도',mapH:'정자를 누르면 날아가고, 빈 곳을 누르면 빛기둥이 선다',chests:'유물 상자',imps:'꼬마 도깨비',fruit:'산열매',fruitN:'산열매를 얻었다',pavN:'정자를 찾았다',restT:'쉬어 가는 정자',restH:'체력과 기력이 가득 찼다',tH:'열매 4개 → 최대 체력 +1',tS:'열매 4개 → 기력 +20',sM:'아침까지 쉬기',sN:'밤까지 쉬기',leave:'다시 길 나서기',chestL:'돌나비를 모두 쫓아내면 열린다',race:'고리를 차례로 지나가라!',got:'손에 넣었다',endT:'모든 산이 꽃으로 돌아왔다',endD:'그래도 바람은 불고, 아직 못 가 본 봉우리가 남아 있다.',saveOut:'저장하고 나가기',toMap:'지도 보기',north:'북동남서',title:'산이 걷는다',sub:'갈고리 두 개로, 걸어 다니는 산을 잠재워라',play:'사냥 여정',cont:'사냥 여정 이어하기',hunt:'사냥터',endless:'끝없는 산',shrine:'산신당',ach:'업적',set:'설정',quit:'게임 종료',back:'돌아가기',asc:'각성',ascD:'거신이 더 강하고 빨라진다',seeds:'씨앗',resume:'계속하기',restart:'이 사냥 다시',giveup:'포기하고 나가기',skip:'첫걸음 건너뛰기',walk:'첫걸음 다시 걷기',paused:'잠시 멈춤',pick:'유물을 하나 고르세요',reroll:'다시 뽑기',next:'다음 산으로',clear:'잠들었다',dead:'쓰러졌다',retry:'다시 떠나기',home:'처음으로',time:'시간',maxc:'최대 연격',topsp:'최고 속도',hits:'맞은 횟수',rank:'등급',earned:'얻은 씨앗',win:'모든 산이 잠들었다',winD:'걷던 산들은 다시 꽃산이 되었고, 아이는 삿갓을 벗어 바람에 흔들었다.',loading:'산을 깨우는 중',click:'눌러서 시작',new:'새 기록',unlock:'열림',locked:'여정에서 먼저 잠재우세요',best:'최고 기록',blade:'검',scarf:'목도리',buy:'배우기',max:'완료',common:'평범',rare:'진귀',legend:'전설',
  gfx:'그래픽',low:'낮음',mid:'보통',high:'높음',ultra:'최고',vol:'전체 음량',mus:'음악',sfx:'효과음',sens:'마우스 감도',inv:'상하 반전',shake:'화면 흔들림',lang:'언어',fps:'FPS 표시',auto:'해상도 자동 조절',full:'전체 화면',ctl:'조작법',fov:'시야각',combo:'연격',graze:'아슬아슬!',tb:['갈고리','베기','점프','급강하','필살','심장'],armor:'더 빨라야 깨진다!',reflect:'되받아치기!',revive:'불사조 깃털이 타올랐다',cloudBounce:'구름이 튕겨 올렸다',crit:'맹공',ultReady:'필살 준비!',stagger:'거신이 쓰러졌다! 심장을 노려라',coreL:'심장 파괴',dash:'km/h',
  
  keys:[['이동','WASD','왼쪽 스틱'],['갈고리 (꾹 누르기)','우클릭 / E','RT'],['베기','좌클릭 / J','X'],['점프, 공중 점프','Space','A'],['급강하, 구르기','Shift','B'],['필살기','Q','Y'],['심장 바라보기, 정자에서 쉬기','R / 휠클릭','LB'],['벽 타기','벽으로 이동 (Space 도약, Shift 놓기)','왼쪽 스틱'],['연 펴기','공중에서 Space 꾹','A 꾹'],['연 썰매','비탈에서 Shift 꾹','B 꾹'],['지도','M / Tab','Select'],['일시정지','Esc','Start']],stage:['첫째 산','둘째 산','셋째 산','넷째 산','다섯째 산','마지막 산']},
 en:{open:'Free roam',openS:'Asleep',onew:'Restart free roam',onewQ:'Start over? Press once more',openD:'Put six mountains to sleep. Any road, any order.',weave:'Stitching the land together',map:'Map',mapH:'Press a pavilion to fly there, or anywhere else to raise a beacon',chests:'Relic chests',imps:'Little goblins',fruit:'Mountain fruit',fruitN:'Mountain fruit',pavN:'Pavilion found',restT:'A place to rest',restH:'Health and stamina restored',tH:'4 fruit → max health +1',tS:'4 fruit → stamina +20',sM:'Rest until morning',sN:'Rest until night',leave:'Back on the road',chestL:'Drive off the stone moths to open it',race:'Fly through the rings in order!',got:'Relic found',endT:'Every mountain is in bloom',endD:'The wind still blows, and there are peaks you have not stood on.',saveOut:'Save and leave',toMap:'Open map',north:'NESW',title:'MOUNTAINS WALK',sub:'Two hooks. Six walking mountains. Put them back to sleep.',play:'Hunt journey',cont:'Continue hunt',hunt:'Hunting grounds',endless:'Endless peaks',shrine:'Mountain shrine',ach:'Achievements',set:'Settings',quit:'Quit game',back:'Back',asc:'Awakening',ascD:'Colossi grow stronger and faster',seeds:'Seeds',resume:'Resume',restart:'Restart hunt',giveup:'Abandon and leave',skip:'Skip the first walk',walk:'Replay the first walk',paused:'Paused',pick:'Choose one relic',reroll:'Reroll',next:'On to the next mountain',clear:'sleeps again',dead:'You fell',retry:'Set out again',home:'Main menu',time:'Time',maxc:'Best combo',topsp:'Top speed',hits:'Hits taken',rank:'Rank',earned:'Seeds earned',win:'Every mountain sleeps',winD:'The walking mountains became hills of flowers again, and the child waved a straw hat at the wind.',loading:'Waking the mountains',click:'Press to start',new:'New record',unlock:'Unlocked',locked:'Beat it in a journey first',best:'Best',blade:'Blade',scarf:'Scarf',buy:'Learn',max:'Done',common:'Common',rare:'Rare',legend:'Legendary',
  gfx:'Graphics',low:'Low',mid:'Medium',high:'High',ultra:'Ultra',vol:'Master volume',mus:'Music',sfx:'Effects',sens:'Mouse sensitivity',inv:'Invert Y',shake:'Screen shake',lang:'Language',fps:'Show FPS',auto:'Dynamic resolution',full:'Fullscreen',ctl:'Controls',fov:'Field of view',combo:'COMBO',graze:'Close call!',tb:['Hook','Strike','Jump','Dive','Ult','Heart'],armor:'Go faster to crack it!',reflect:'Returned!',revive:'The phoenix feather burns',cloudBounce:'The clouds toss you back up',crit:'CRITICAL',ultReady:'Ultimate ready!',stagger:'It is down! Strike the heart',coreL:'HEART BROKEN',dash:'km/h',
  
  keys:[['Move','WASD','Left stick'],['Hook (hold)','Right click / E','RT'],['Strike','Left click / J','X'],['Jump, air jump','Space','A'],['Dive, roll','Shift','B'],['Ultimate','Q','Y'],['Face a heart, rest','R / Middle click','LB'],['Climb','Walk into a wall (Space leap, Shift let go)','Left stick'],['Open kite','Hold Space in the air','Hold A'],['Kite sled','Hold Shift on a slope','Hold B'],['Map','M / Tab','Select'],['Pause','Esc','Start']],stage:['First mountain','Second mountain','Third mountain','Fourth mountain','Fifth mountain','The last mountain']}};
