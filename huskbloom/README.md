# 만개 · HUSKBLOOM

잿빛 섬을 뛰어다니며 수백 마리를 쓸어버리고, 적이 쓰러진 자리마다 꽃을 피우는 액션 로그라이트.

![HUSKBLOOM](steam/art/main_capsule_1232x706.png)

## 바로 해 보기

```bash
npm install
```

```bash
npm run build
```

그다음 `dist/index.html`을 브라우저로 연다. 파일 하나에 다 들어 있다. 데스크톱 앱으로 열려면:

```bash
npm run desktop
```

## 조작

| | 키보드·마우스 | 게임패드 | 터치 |
|---|---|---|---|
| 이동 | WASD, 화살표 | 왼쪽 스틱 | 끌기 |
| 구르기 | Space | A | 구르기 단추 |
| 만개 (필살기) | E | X | 꽃 단추 |
| 멈춤 | Esc | Start | 멈춤 단추 |

공격은 자동이다.

## 명령

| | |
|---|---|
| `npm test` | 규칙 검사 |
| `npm run playtest` | 브라우저로 실제 흐름 검사 (키보드, 패드, 터치) |
| `npm run balance -- 8 0.6 saemi 0` | 봇으로 난이도 측정 (판 수, 실력, 정원사, 난이도) |
| `npm run package -- win32` | 데스크톱 빌드 (`win32`, `darwin`, `linux`) |
| `npm run font` | 글을 바꾼 뒤 글꼴 다시 담기 (Python, fonttools, brotli) |
| `npm run shots` | 상점 스크린샷 |
| `node tools/art.mjs`, `node tools/steam-files.mjs` | 상점 그림, 도전과제 아이콘 |

화면 도구는 Playwright가 필요하다. `src/sim.js`는 화면 없이 도는 규칙이고, 콘텐츠와 수치는 `src/data.js`에 있다.
스팀 출시 준비는 [`steam/RELEASE_CHECKLIST.md`](steam/RELEASE_CHECKLIST.md), 외부 저작물 표기는 `THIRD_PARTY.txt`.
