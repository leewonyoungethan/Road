# 스팀 출시 순서

본인 계정으로 직접 해야 하는 일이다.

1. Steamworks 가입, 본인 확인과 세금 정보 입력, 앱 등록비 100달러 결제
2. 앱을 만들고 받은 App ID를 `desktop/steam.json` 의 `appId` 에 넣고 `npm run pack:win` 다시 실행
3. `store/achievements.md` 대로 도전 과제 등록 (아이콘은 따로 필요)
4. Steam Cloud > Auto-Cloud: 루트 `WinAppDataRoaming`, 하위 경로 `Titanling/saves`, 패턴 `titanling.json`
5. `store/images`, `store/screenshots`, `store/trailer.mp4`, `store/store-page.md` 로 상점 페이지 작성
6. 콘텐츠 설문에서 AI 사용을 사실대로 표시 (코드, 그래픽, 음악, 문구를 AI로 제작함)
7. "TITANLING" 상표가 이미 쓰이는지 확인
8. 실제 윈도우 PC 여러 대에서 성능과 게임패드 확인
9. 상점 페이지 심사, 최소 2주 공개, 빌드 심사 후 출시
