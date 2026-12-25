# DAWNCHASER

밤은 살아 있고, 바로 뒤에서 쫓아온다. 새벽까지 다섯 개의 길을 멈추지 않고 달리는 고속 액션 로그라이트.

- **속도가 화력**: 부딪히지 않고 오래 달릴수록 빨라지고, 빠를수록 피해량이 커진다. 느려지면 밤이 따라잡는다.
- **들이받기**: 차 옆을 아슬아슬하게 지나 니트로를 채우고, 니트로로 차를 날려 적을 쓰러뜨린다.
- **빌드**: 무기 10종(각각 진화), 패시브 10종, 유물 18종, 자동차 6대, 갈림길 7종, 보스 5종.
- **반복 플레이**: 휴게소에서 저장 후 이어하기, 차고 업그레이드, 미드나이트 0~10 난이도, 매일 같은 씨드의 오늘의 드라이브, 무한 모드, 도전 과제 23개.
- 한국어·영어, 키보드·게임패드·터치.

## 실행

```bash
npm install
```
```bash
npm run dev
```
브라우저에서 http://localhost:5173. `npm run build` 는 단일 파일 `dist/index.html` 을 만든다 (Python `fonttools`, `brotli` 필요).

| 명령 | 내용 |
|---|---|
| `npm run desktop` | Electron 창으로 실행 |
| `npm run dist:win` / `dist:linux` | `release/` 에 스팀 디포용 빌드 생성 |
| `npm test` | 시뮬레이션 테스트 |
| `node tools/bots.mjs 24 0.5 1` | 봇 밸런스 리포트 (판 수, 실력, 차고 강화 비율, 미드나이트) |
| `npm run uitest` | 메뉴·저장·게임패드 흐름을 실제 키 입력으로 검사 |
| `npm run layout` | 모든 화면을 9개 창 크기와 2개 언어로 열어 잘리거나 겹친 글자를 검사 |
| `npm run soak` | 실제 UI로 한 판을 끝까지 자동 플레이 |
| `npm run store` | 스팀 상점 이미지 생성 |

## 조작

A/D·←/→ 조향 · Space/W 니트로 · S 브레이크 · Shift 급회피 · Esc 일시정지 (설정에서 변경 가능)

## 구조

- `src/sim/` 화면과 무관한 게임 규칙. `data.js` 에 모든 수치와 콘텐츠가 있다. 게임, 테스트, 봇이 같은 코드를 쓴다.
- `src/render/` 절차적 모델·지형·셰이더·이펙트·후처리
- `src/audio.js` 실시간 합성 음악과 효과음
- `src/ui.js`, `src/main.js`, `src/input.js`, `src/save.js`, `src/i18n.js`
- `electron/` 데스크톱 셸, 파일 저장, 스팀 도전 과제
- `store/` 상점 문구, 이미지, 출시 절차
