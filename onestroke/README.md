# 일필휘지 (ONE STROKE)

그은 선이 그대로 검이 되는 수묵화 액션 로그라이트. 이미지·음원 파일 없이 그림과 소리를 모두 코드로 만듭니다.

## 바로 하기
`dist/index.html` 파일 하나가 게임 전체입니다. 최신 크롬·엣지에서 열면 됩니다.

| | 마우스·키보드 | 게임패드 | 터치 |
|---|---|---|---|
| 이동 | WASD | 왼쪽 스틱 | 왼쪽 아래 끌기 |
| 획 | 왼쪽 버튼을 누른 채 그리고 떼기 | RT + 오른쪽 스틱 | 오른쪽에 그리기 |
| 구르기 | Space | A | 步 |
| 일필휘지 | Q / 오른쪽 버튼 | Y / LB | 筆 |

## 필법
긋는 모양이 곧 기술입니다. 길고 곧은 선은 검기를 날리고, 번개꼴은 벼락을, 소용돌이는 흡인을, 모난 고리는 결계를, 팔자는 더 큰 봉인을 부릅니다. 하나는 숨겨져 있습니다. 맞기 직전에 구르면 시간이 멎고(찰나), 공격하는 적을 베면 피해가 두 배입니다(맞베기).

우두머리는 일곱입니다. 각 계절의 첫 우두머리를 쓰러뜨리면 다음 여정부터 다른 우두머리가 나올 수 있고, 둘 이상 쓰러뜨리면 일곱을 연달아 상대하는 **병풍** 모드가 열립니다.

## 길동무·한붓 시험·난장
여정을 시작할 때 까치, 삽살개, 새끼 해태, 금두꺼비, 새끼 구미호 가운데 하나를 데려갑니다. 계절이 바뀔 때마다 자랍니다. 갈림길에는 규칙이 바뀌는 **이변의 폭** 7가지와, 과녁을 한 획으로 모두 잇는 **한붓 시험**이 나옵니다. 연격으로 기운을 채우면 5초 동안 먹이 마르지 않는 **난장**이 터집니다. 벤 적은 날아가 다른 적을 쓰러뜨립니다.

## 개발
```bash
npm install
npm run build          # dist/index.html
npm run dev            # http://localhost:5180
npm test               # 봇이 여정을 끝까지 플레이 (Playwright 필요)
npm run e2e            # 실제 마우스·키보드·터치 입력으로 튜토리얼부터 확인
npm run desktop        # Electron으로 실행
npm run package:win    # release/OneStroke-win32-x64
```
글자를 추가했다면 `python3 tools/subset_fonts.py <원본 TTF 폴더>`로 글꼴을 다시 만들어야 합니다.

## 스팀에 올리기
1. Steamworks에서 앱을 만들고 받은 번호를 `steam_appid.txt`에 적습니다.
2. `steam/achievements.csv`대로 도전과제를 등록합니다.
3. `npm run package:win` 후 `release/OneStroke-win32-x64`를 SteamPipe로 올립니다. 실행 파일은 `OneStroke.exe`입니다.
4. `steam/`의 이미지·영상·문안(`store_page.md`)으로 상점을 채웁니다.

`steam_appid.txt`가 없으면 스팀 연동 없이 실행됩니다.

## 구조
`game.js` 전투 · `moves.js` 필법 인식 · `enemies.js`, `bosses.js` 적 · `pets.js` 길동무 · `run.js` 여정 · `data.js` 기술과 문구 · `gl.js` 수묵 셰이더 · `landscape.js` 산수화 생성 · `art.js`, `brush.js` 캐릭터 · `audio.js` 국악풍 음악과 효과음 · `ui.js` 화면

## 글꼴
East Sea Dokdo, Gowun Batang, Yuji Boku (SIL OFL 1.1, `assets/licenses`)
