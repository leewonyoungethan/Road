# 두근별 · DEEPBEAT

살아 있는 작은 별을 심장까지 파 내려가는 1인칭 채굴 모험입니다. `dist/index.html`을 브라우저로 열면 바로 할 수 있습니다.

| 조작 | 키보드 + 마우스 | 게임패드 |
|---|---|---|
| 이동 / 시점 | WASD / 마우스 | 왼쪽 / 오른쪽 스틱 |
| 드릴 / 두근 발파 | 왼쪽 / 오른쪽 버튼 | RT / LT |
| 점프, 제트팩 | Space | A |
| 사용 / 폭탄 / 두근두근 타임 | E / F / Q | X / RB / Y |
| 불빛 놓기 / 집으로 | G / R 꾹 | LB / ↓ |

## 만들기

```bash
npm install
npm run web        # 빌드 후 http://localhost:5173
npm start          # 데스크톱 창으로 실행 (F11 전체 화면, --windowed 창 모드)
npm run package    # release/ 에 Windows, Linux 실행 파일
npm test           # 저장, 모드, 엔딩, 화면, 터치, 게임패드 검사
```

게임 글을 바꾸면 `python3 tools/fonts.py`로 글꼴을 다시 뽑고 빌드합니다. `tools/bot.js`는 이야기를 끝까지 혼자 깨는 검사용 봇입니다.

## 스팀 출시 준비물 (`steam/`)

상점 글(한/영), 캡슐 그림, 라이브러리 그림, 1080p 스크린샷, 예고편, 아이콘이 있습니다. 모두 게임 화면에서 뽑았고 `tools/steam.mjs`로 다시 만들 수 있습니다.

출시하려면 사람이 해야 할 일: Steamworks 가입과 앱 등록비, 상점 등록 정보와 등급 설문, 실제 PC에서 확인, 빌드 올리기, 밸브 검수. Steam 업적과 클라우드 저장은 아직 연결하지 않았습니다(게임 안 업적과 저장은 동작합니다).

모델, 텍스처, 음악, 효과음은 모두 코드로 만듭니다. 글꼴은 Jua와 Pretendard(SIL OFL 1.1), 엔진은 three.js(MIT)입니다.
