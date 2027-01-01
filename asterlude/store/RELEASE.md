# 스팀 출시 순서

1. **Steamworks 가입**: partner.steamgames.com에서 본인 확인, 세금과 계좌 정보, 게임당 등록비 납부. 이 단계만은 본인이 직접 해야 합니다. 금액과 대기 기간은 가입 화면의 최신 안내를 따르세요.
2. **이름 확인**: 스팀 검색에서는 같은 이름을 찾지 못했지만 상표 조사는 하지 않았습니다. 내려는 나라의 상표 검색(한국은 KIPRIS)을 먼저 하세요.
3. **App ID 넣기**: 발급된 번호를 `package.json`의 `steamAppId`에 넣고 다시 빌드합니다. `0`이면 스팀 기능 없이 그대로 실행됩니다.
4. **빌드**: `npm ci` 다음 `npm run build:win`, `npm run build:linux`. macOS는 맥에서 `npm run build:mac`을 실행하고 Apple 서명과 공증을 거쳐야 합니다.
5. **업로드**: SteamPipe로 `dist/Asterlude-win32-x64`, `dist/asterlude-linux-x64`를 각각의 디포에 올립니다. 실행 파일은 `Asterlude.exe`와 `asterlude`입니다.
6. **업적**: `achievements.csv`의 API 이름 27개를 그대로 등록합니다. 업적 아이콘은 직접 준비해야 합니다.
7. **스팀 클라우드**: Auto-Cloud에 다음 경로와 `*.json`을 등록합니다.
   - Windows: `WinAppDataRoaming` / `Asterlude/saves`
   - Linux: `LinuxXdgConfigHome` / `Asterlude/saves`
   - macOS: `MacAppSupport` / `Asterlude/saves`
8. **상점 페이지**: 문구는 `STORE_PAGE.md`, 이미지와 예고편은 이 폴더에 있습니다.
9. **AI 사용 고지**: 이 게임의 코드, 그림, 음악, 글은 AI로 만들었습니다. 스팀 콘텐츠 설문의 AI 항목에 그대로 적어야 합니다.
10. **출시 전 직접 확인**: Windows 실기기 실행, 내장 그래픽 성능, 실제 게임패드, 스팀 오버레이, 처음 하는 사람 몇 명의 반응.

| 파일 | 스팀 항목 | 크기 |
| --- | --- | --- |
| header_capsule.png | Header Capsule | 920×430 |
| small_capsule.png | Small Capsule | 462×174 |
| main_capsule.png | Main Capsule | 1232×706 |
| vertical_capsule.png | Vertical Capsule | 748×896 |
| library_capsule.png | Library Capsule | 600×900 |
| library_header.png | Library Header | 920×430 |
| library_hero.png | Library Hero | 3840×1240 |
| library_logo.png | Library Logo | 1280×720 |
| page_background.png | Page Background | 1438×810 |
| screenshots/ | Screenshots | 1920×1080 |
| trailer_ko.mp4, trailer_en.mp4 | Trailer | 1920×1080, 30 fps |
