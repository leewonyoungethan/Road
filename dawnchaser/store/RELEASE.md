# 출시 절차

사람만 할 수 있는 일이 남아 있습니다.

1. **Steamworks 가입**: 본인 확인, 세금·은행 정보, 앱당 등록비. 미성년자는 보호자 명의가 필요합니다.
2. **이름 확인**: "Dawnchaser" 상표를 검색하세요. 비슷한 이름의 게임 "Dawncaster" 가 있습니다.
3. **App ID**: `steam_appid.txt` 에 ID 를 적어 실행 파일 옆에 두면 개발 중 도전 과제를 시험할 수 있습니다. 배포본에는 넣지 않습니다.
4. **빌드 업로드**: `npm run dist:win`, `npm run dist:linux` 후 `release/` 폴더를 각각 Windows/Linux 디포로 SteamPipe 업로드. 실행 파일은 `dawnchaser.exe`, `dawnchaser`.
5. **도전 과제**: `achievements.csv` 의 23개를 같은 API 이름으로 등록 (아이콘은 별도 제작 필요).
6. **Steam Cloud (Auto-Cloud)**: Windows `%APPDATA%/DAWNCHASER/save.json`, Linux `~/.config/DAWNCHASER/save.json`.
7. **상점**: `STEAM_PAGE.md`, `art/`, `screenshots/`, `trailer.mp4`. 업로드 화면에서 현재 이미지 규격을 다시 확인하세요. 생성형 AI 공개 항목은 필수입니다.
8. **실기 확인**: 아래 항목은 개발 환경에 GPU·스피커·Windows·게임패드가 없어 확인하지 못했습니다.
   - Windows 실행, 여러 GPU 와 Steam Deck 의 프레임
   - 실제 스피커로 듣는 음악과 효과음 균형
   - 게임패드와 스팀 오버레이, 도전 과제 해제
   - 사람 10명 이상의 플레이테스트. 난이도는 봇으로만 맞췄습니다.
9. 상점 페이지를 먼저 공개해 찜을 모으고, 데모로 넥스트 페스트에 참가한 뒤 출시하는 순서를 권합니다.
