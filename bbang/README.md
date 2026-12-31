# 빵빵 (BBANG BBANG)

헤드라이트가 무기인 탑다운 드라이빙 로그라이트. 드리프트로 빛을 모으고, 놓으면 하이빔이 나간다. 새벽까지 버티면 승리.

## 실행

```bash
npm install
npm start          # 빌드 후 데스크톱 창으로 실행
npm run web        # 브라우저에서 실행
npm test           # 자동 테스트
npm run package    # release/ 에 윈도우, 리눅스 앱 생성
```

빌드에는 글꼴을 줄이기 위해 파이썬의 `fonttools`와 `brotli`가 필요하다 (`pip install fonttools brotli`). 스크린샷과 예고편 도구에는 Playwright와 ffmpeg가 필요하다.

## 조작

| | 키보드 | 게임패드 | 터치 |
| --- | --- | --- | --- |
| 운전 | WASD | 왼쪽 스틱 | 왼쪽 화면 |
| 드리프트 | 스페이스 | A | 드리프트 버튼 |
| 멈춤 | Esc | Start | 멈춤 버튼 |

설정에서 마우스 조작으로 바꾸거나 키를 새로 지정할 수 있다.

## 구조

| 폴더 | 내용 |
| --- | --- |
| `src/core` | 게임 규칙과 수치. 화면 없이도 돌아가서 봇이 밸런스를 시험한다. 수치는 거의 다 `data.js`에 있다 |
| `src/render` | three.js 화면. 모델, 셰이더, 카메라 |
| `src/audio` | 음악과 효과음을 실시간으로 합성 |
| `src/ui` | 문구(한/영), 아이콘, 입력, 스타일 |
| `electron` | 데스크톱 앱. 저장 파일, 스팀 연결 |
| `tools` | 빌드, 패키징, 밸런스, 상점 이미지, 예고편 |
| `store` | 스팀 상점 이미지, 예고편, 문구 |

## 도구

```bash
node tools/balance.mjs 12 pine 1 1 dusty 0   # 봇이 12판 플레이: 맵, 밤, 실력(0~1), 차, 차고 단계
node tools/weapons.mjs                       # 무기별 피해량 비교
node tools/audio.mjs                         # 모든 소리의 크기와 찌그러짐 검사
node tools/ui.mjs out ko 1280 720            # 모든 화면을 지나가며 캡처
node tools/store.mjs                         # 상점 이미지
node tools/trailer.mjs /tmp/trailer          # 예고편 (오래 걸림)
```

## 스팀에 올리려면

1. Steamworks에 가입하고 등록비를 낸 뒤 앱 ID를 받는다.
2. `package.json`의 `steam.appId`에 그 숫자를 넣는다. 0이면 스팀 없이 실행된다.
3. Steamworks에서 업적 24개를 `store/STORE_PAGE.md`의 API 이름 그대로 만든다.
4. 스팀 클라우드는 자동 클라우드로 저장 폴더의 `save.json`을 지정한다. 윈도우는 `%APPDATA%\BBANG BBANG`이다.
5. `npm run package`로 만든 `release/BBANG BBANG-win32-x64`를 SteamPipe로 올린다. 실행 파일은 `bbang.exe`다.
