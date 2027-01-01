# 스팀 출시 체크리스트

## 사람이 직접 해야 하는 일
- [ ] Steamworks 가입, 신원·세금·계좌 확인, 앱 등록비 결제 ([Steam Direct](https://partner.steamgames.com/steamdirect))
- [ ] 결제 후 30일 대기 ([온보딩 문서](https://partner.steamgames.com/doc/gettingstarted/onboarding)), "출시 예정" 페이지 최소 2주 공개 ([출시 문서](https://partner.steamgames.com/doc/store/releasing))
- [ ] "HUSKBLOOM" 상표 검색 (스팀에서 같은 이름은 못 찾았지만 정식 조사는 아님)
- [ ] 가격, 출시일 정하기
- [ ] 게임 플레이 영상 찍기 (실제 PC에서 녹화하는 편이 가장 좋다)
- [ ] 한국에 팔려면 등급분류 확인
- [ ] 콘텐츠 설문에서 AI 사용 밝히기 (`STORE_PAGE.md` 아래쪽)

## 출시 전에 실제 기기로 확인
- [ ] Windows PC에서 `HUSKBLOOM.exe` 실행, 전체 화면(F11, Alt+Enter), 종료 후 저장 유지
- [ ] 내장 그래픽과 일반 그래픽카드에서 프레임 (지금까지는 소프트웨어 렌더링으로만 봄)
- [ ] 소리를 귀로 듣고 음량 균형 맞추기
- [ ] 게임패드, Steam Deck
- [ ] 처음 하는 사람 5~10명에게 시켜 보고 막히는 곳과 난이도 확인

## Steamworks 설정
1. `package.json`의 `steamAppId`를 받은 앱 ID로 바꾼다. 0이면 스팀 없이 실행된다.
2. 도전과제: `ACHIEVEMENTS.md` 표와 `achievements/` 아이콘.
3. 클라우드(Auto-Cloud): 루트 `WinAppDataRoaming`, 폴더 `HUSKBLOOM`, 패턴 `save.json`.
   맥은 `MacAppSupport`, 리눅스는 `LinuxXdgConfigHome`.
4. 실행 파일: Windows `HUSKBLOOM.exe`, macOS `HUSKBLOOM.app`, Linux `huskbloom`.
5. 그래픽: `art/`, 스크린샷: `screenshots/`.
6. 빌드: `npm run package -- win32`, 그다음 `depot/`의 ID를 바꾸고
   `steamcmd +login <계정> +run_app_build <전체 경로>/app_build.vdf +quit`

맥 배포는 Apple 개발자 인증서로 서명과 공증이 필요하다. 처음에는 Windows만 내도 된다.
