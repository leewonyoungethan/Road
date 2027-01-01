# STORMLING · 꼬마폭풍

배고픈 아기 폭풍이 되어 떠 있는 섬의 왕국을 통째로 삼키는 액션 로그라이트. 모델, 음악, 효과음을 모두 코드로 만듭니다 (three.js / WebGL2).

- 작은 꽃부터 시작해 나무, 집, 성까지 삼키며 F0 → F5로 성장
- 빨아들인 잔해를 적에게 던져 공격, 레벨업마다 카드 3장 중 하나 선택, 일정 조건에서 진화
- 섬 5개와 거대 보스 5마리, 끝없는 모드와 평화 모드, 영구 강화, 폭풍 종류, 업적
- 키보드+마우스, 게임패드, 터치 / 한국어, 영어

## 조작

| | 키보드+마우스 | 게임패드 |
|---|---|---|
| 이동 | WASD / 방향키 | 왼쪽 스틱 |
| 잔해 던지기 | 마우스로 조준하고 누르기 | 오른쪽 스틱, RT |
| 대시 | Space | A |
| 필살기 | Q | Y |
| 일시정지 | Esc | Start |

## 만들기

```bash
npm install
npm run build      # dist/index.html 하나로 완성. 브라우저로 열면 바로 실행
npm test           # 실제 클릭과 키 입력으로 하는 전체 테스트 (Playwright 필요)
npm run balance    # 봇으로 난이도 점검
npm run package -- win32 x64   # release/ 에 데스크톱 앱 생성 (linux, darwin도 가능)
```

`store/` 에 스팀 상점용 그림, [STEAM.md](STEAM.md) 에 상점 문구와 출시 순서가 있습니다. 사용한 오픈소스는 [CREDITS.md](CREDITS.md) 참고.
