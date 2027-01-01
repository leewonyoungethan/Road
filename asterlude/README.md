# ASTERLUDE

별을 이어, 밤을 연주하다. 별자리를 그리는 로그라이크 빌더입니다.

떨어진 별 사이에 한정된 길이의 실을 걸어 문양을 만들고, **빛 × 공명**으로 그 밤의 목표를 넘깁니다. 밤 사이 장터에서 신화, 혜성, 성도, 기구를 사서 여덟 하늘을 건넙니다. 그린 별자리에서는 정령이 깨어나 그 밤 동안 돕고, 선율이 되어 음악에 쌓입니다.

## 실행

```bash
npm ci
npm start          # 데스크톱 창
npm run web        # 브라우저: http://localhost:5173
```

## 조작

| | 마우스·키보드 | 게임패드 |
| --- | --- | --- |
| 별 잇기 | 클릭 또는 끌기 | 방향 + A |
| 무르기 | 우클릭, Z | B |
| 그리기 | Space, Enter | X |
| 하늘 돌리기 | R | Y |
| 별똥별 잡기 | 클릭 | RT |
| 내 별 / 문양 | D / F | LB / RB |
| 쉼 | Esc | Start |
| 전체 화면 | F11 | |

## 구조

- `js/core` 규칙. 화면과 무관하고 씨앗으로 완전히 재현됩니다.
- `js/ui` WebGL2 하늘, WebAudio 합성 음악, 화면과 입력. 그림과 소리 파일은 없고 모두 코드로 만듭니다.
- `electron` 데스크톱 창, 파일 저장, 스팀 업적.
- `store` 스팀 상점 이미지, 예고편, 문구, [출시 순서](store/RELEASE.md).

## 검사와 도구

```bash
npm test                                  # 규칙 시험
node test/play.cjs mouse 50               # 실제 브라우저 플레이 (pad, audio도 가능)
node tools/sim.mjs 20 200 lighthouse 0    # 자동 플레이 승률
npm run build:win                         # dist/에 배포본
node tools/store.cjs capsules             # 상점 이미지 다시 만들기
```

`play.cjs`와 `store.cjs`, `trailer.cjs`는 `npm run web`이 켜져 있고 Playwright가 설치돼 있어야 합니다.

글꼴 Hahmlet과 IBM Plex Sans KR은 SIL Open Font License를 따릅니다. 전문은 `fonts/`에 있습니다.
