# 빛지기 · BEAMKEEPER

등대의 빛 한 줄기를 거울과 프리즘으로 꺾고, 쪼개고, 키워서 밤바다의 괴물을 막는 로그라이트.

![BEAMKEEPER](steam/art/main_capsule_1232x706.png)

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

| | 마우스·키보드 | 게임패드 |
|---|---|---|
| 조준 | 마우스 | 왼쪽 스틱 |
| 집중 | 왼쪽 버튼 누르고 있기 | 트리거 |
| 섬광 | Space | A |
| 장치 놓기·돌리기 | 끌어 놓기, 휠 | 커서 |
| 전체 화면 | F11 | |

## 명령

| | |
|---|---|
| `npm test` | 규칙 검사 |
| `npm run playtest` | 브라우저로 실제 흐름 검사 |
| `npm run balance -- 32 0.6 haru 0` | 봇으로 난이도 측정 (판 수, 실력, 등대지기, 조류) |
| `npm run package -- win32` | 데스크톱 빌드 (`win32`, `darwin`, `linux`) |
| `npm run font` | 글을 바꾼 뒤 글꼴 다시 담기 (Python, fonttools, brotli) |
| `npm run screens` | 상점 스크린샷 |
| `node tools/art.mjs` / `tools/trailer.mjs` / `tools/steam-files.mjs` | 상점 그림, 영상, 도전과제 아이콘 |

화면 도구는 Playwright가 필요하다. GitHub Actions의 "BEAMKEEPER desktop builds"로도 세 운영체제 빌드를 만들 수 있다.

## 구조

`src/sim`은 화면 없이 도는 규칙, `src/render`는 그래픽, `src/audio.js`는 합성 소리와 음악, `src/main.js`는 화면 흐름과 입력이다.
콘텐츠와 수치는 전부 `src/sim/data.js`에 있다. 스팀 출시 준비는 [`steam/RELEASE_CHECKLIST.md`](steam/RELEASE_CHECKLIST.md).

외부 저작물 표기는 `THIRD_PARTY.txt`.
