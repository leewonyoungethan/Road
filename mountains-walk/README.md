# 산이 걷는다 · Mountains Walk

갈고리 두 개로 날아다니며 걸어 다니는 산 여섯을 잠재우는 3D 액션 로그라이트.
A 3D action roguelite: swing on two hooks and put six walking mountains back to sleep.

![산신](assets/cards/king.webp)

## 바로 하기

브라우저 버전은 빌드가 필요 없습니다. 이 폴더를 정적 서버로 열면 됩니다.

```bash
npx serve .
```

데스크톱 앱은 `desktop/` 폴더에서 만듭니다. 결과물은 `desktop/dist/` 에 생깁니다.

```bash
cd desktop && npm install
```

```bash
npm run win
```

`npm run linux`, `npm run mac` 도 있습니다. 실행 파일은 인터넷 연결 없이 동작합니다.

## 조작

| 동작 | 키보드·마우스 | 게임패드 |
|---|---|---|
| 이동 | WASD | 왼쪽 스틱 |
| 갈고리 (꾹 누르기) | 우클릭 / E | RT |
| 베기 | 좌클릭 / J | X |
| 점프, 공중 점프 | Space | A |
| 급강하, 구르기 | Shift | B |
| 필살기 | Q | Y |
| 심장 바라보기, 정자에서 쉬기 | R / 휠클릭 | LB |
| 벽 타기 | 벽으로 이동 (Space 도약, Shift 놓기) | 왼쪽 스틱 |
| 연 펴기 | 공중에서 Space 꾹 | A 꾹 |
| 연 썰매 | 비탈에서 Shift 꾹 | B 꾹 |
| 지도 | M / Tab | Select |

휴대폰에서는 화면 버튼이 나타납니다.

## 어떤 게임인가

- **자유 여정**: 여섯 지역이 하나로 이어진 3km 땅. 어느 절벽이든 기어오르고, 방패연으로 활공하고, 비탈을 썰매로 내려가고, 헤엄칩니다. 여섯 산을 어떤 순서로 잠재워도 되고, 산마다 새 능력을 빌려줍니다. 유물 상자 26개와 꼬마 도깨비 62마리가 숨어 있고, 정자에서 쉬거나 지도로 날아갑니다. 낮과 밤이 흐르고 자동으로 저장됩니다.
- **설명 없는 첫걸음**: 꽃밭에서 눈을 뜨면 지형이 차례로 점프, 갈고리, 베기, 급강하를 꺼내게 만듭니다. 글 안내는 없고, 머뭇거릴 때만 작은 버튼 그림이 뜹니다. 끝에서 평범해 보이던 산이 일어납니다.
- **속도가 곧 피해량입니다.** 갈고리로 속도를 모아 시속 200km를 넘기면 맹공이 터집니다.
- **거신 여섯**: 현무, 돌하르방, 이무기, 구름고래, 백호, 산신. 몸을 타고 오르며 빛나는 심장을 벱니다.
- **아슬아슬!**: 돌진하는 거신을 스쳐 지나가면 시간이 느려지고 필살기가 찹니다.
- 잠든 거신은 꽃산이 되고, 그 자리에서 봄이 번집니다.
- 사냥 여정(유물 선택), 사냥터(보스 재도전), 끝없는 산, 각성 단계, 산신당 강화, 칼 4종, 목도리 6종, 업적 21개.

배포하기 전에 `node tools/stamp.mjs` 를 한 번 돌리면 브라우저가 옛 파일을 섞어 쓰지 않습니다.

## 만들어진 방식

| 폴더 | 내용 |
|---|---|
| `src/` | 게임 코드 (three.js, 번들링 없음) |
| `tools/bake.mjs` | 거신과 지형을 SDF로 조각해 `assets/*.txt` 으로 굽습니다 |
| `tools/audio.py` | 음악 7곡(곡마다 잔잔한 층과 격렬한 층)과 효과음 44개를 합성합니다 |
| `tools/icons.mjs`, `tools/icons.models.mjs` | 유물과 검 37종을 입체로 조각해 메뉴 그림으로 뽑습니다 |
| `tools/ui.py` | 메뉴의 한지, 먹붓, 나무, 단청, 도장 질감 |
| `tools/tex.py`, `tools/clouds.py` | 텍스처와 구름 |
| `desktop/` | Electron 데스크톱 앱 |

모델, 텍스처, 음악, 효과음은 모두 이 저장소의 코드로 만들었습니다. 외부 에셋은 쓰지 않았습니다.

## Steam 상점 소개 초안

**짧은 소개 (KR)** 시속 300km로 날아 걸어 다니는 산의 심장을 베세요. 갈고리 두 개, 산만 한 수호신 여섯, 그리고 봄을 되찾는 액션 로그라이트.

**Short description (EN)** Fly at 300 km/h and strike the heart of a walking mountain. Two hooks, six colossal guardians from Korean folklore, and an action roguelite about bringing back spring.

**태그** Action Roguelike · Boss Rush · 3D Platformer · Fast-Paced · Colorful · Mythology · Controller

출시 전에 사람이 해야 할 일: Steamworks 등록과 수수료, 상점 이미지와 트레일러, 여러 그래픽카드에서의 실기기 테스트, 등급 분류.

## 라이선스

- three.js: MIT (`vendor/LICENSE`)
- 글꼴 East Sea Dokdo, Do Hyeon, Black Han Sans: SIL Open Font License 1.1 (`fonts/LICENSE-*.txt`). 필요한 글자만 남긴 부분 글꼴입니다.
- Electron: MIT (데스크톱 빌드에 고지문이 함께 들어갑니다)
