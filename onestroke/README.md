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
`game.js` 전투 · `enemies.js`, `bosses.js` 적 · `run.js` 여정 · `data.js` 기술과 문구 · `gl.js` 수묵 셰이더 · `landscape.js` 산수화 생성 · `art.js`, `brush.js` 캐릭터 · `audio.js` 국악풍 음악과 효과음 · `ui.js` 화면

## 글꼴
East Sea Dokdo, Gowun Batang, Yuji Boku (SIL OFL 1.1, `assets/licenses`)
