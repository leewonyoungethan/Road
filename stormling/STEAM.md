# 스팀 출시 안내

## 출시 순서

1. [Steamworks](https://partner.steamgames.com)에서 개발자 등록을 하고 앱 등록비를 냅니다. 본인 확인과 세금 정보가 필요해 계정 주인만 할 수 있습니다.
2. 발급받은 앱 ID를 `desktop/steam_appid.txt` 에 숫자만 적고 `npm run package -- win32 x64` 로 빌드합니다.
3. `release/STORMLING-win32-x64` 폴더를 SteamPipe로 올리고 실행 파일을 `STORMLING.exe` 로 지정합니다.
4. 클라우드 저장: Auto-Cloud 루트 `WinAppDataRoaming`, 하위 폴더 `STORMLING/save`, 패턴 `save.json`.
5. 아래 업적을 같은 API 이름으로 등록합니다.
6. `store/` 의 그림과 아래 문구로 상점 페이지를 채웁니다. 요구 크기는 바뀔 수 있으니 올릴 때 확인하세요.

## 출시 전에 사람이 확인할 것

- 실제 그래픽카드에서 프레임과 발열 (개발 환경에는 GPU가 없어 측정하지 못했습니다)
- 윈도우 실행 파일이 실제 윈도우에서 잘 켜지는지, 스팀 오버레이와 업적
- 스피커와 이어폰으로 음악과 효과음 듣기
- 처음 해보는 사람 몇 명의 플레이. 난이도는 봇으로만 맞췄습니다
- 게임 이름 상표 검색, 예고편 영상, AI 사용 공개 항목 작성 (코드와 아트가 AI로 만들어졌습니다)

## 짧은 설명

**한국어** 배고픈 아기 폭풍이 되어 세상을 통째로 삼키세요! 꽃 한 송이에서 시작해 성까지 집어삼키고, 빨아들인 잔해를 던져 거대한 보스를 쓰러뜨리는 귀여운 파괴 액션 로그라이트.

**English** You are a hungry baby storm. Start with a flower, end with a castle. Swallow whole islands, hurl the wreckage at giant bosses, and grow from a breeze into an F5 in this adorable destruction roguelite.

## 자세한 설명 (English)

**Eat. Grow. Throw a house at someone.**

- **Everything is edible.** Flowers, sheep, trees, rooftops, towers. Buildings come apart piece by piece as you grow from F0 to F5.
- **Your lunch is your ammo.** Whatever you swallow spins around you until you hurl it.
- **Build your storm.** Pick one of three cards at every level: lightning, fire, hail, bees, baby twisters. Max out the right pair to evolve it.
- **Five islands, five giants.** Out-blow the Windmill Titan, the Sand Empress, the Frost Yeti King, the Jade Dragon and Ordon, the Iron King.
- **Just want to relax?** Zen mode is all snacks and no knights.

## 자세한 설명 (한국어)

**먹고, 자라고, 집을 던지세요.**

- **전부 먹을 수 있어요.** 꽃, 양, 나무, 지붕, 탑까지. F0에서 F5로 자라면서 건물을 조각조각 뜯어 삼킵니다.
- **먹은 게 곧 무기.** 삼킨 것은 몸 주위를 돌다가 적에게 날아갑니다.
- **나만의 폭풍.** 레벨업마다 카드 3장 중 하나. 번개, 불꽃, 우박, 벌떼, 꼬마 회오리를 키우고 짝을 맞춰 진화시키세요.
- **섬 다섯 개, 거대 보스 다섯.** 풍차 거인, 모래벌레 여왕, 서리 예티왕, 비취룡, 그리고 강철왕 오르돈.
- **쉬고 싶다면 평화 모드.** 기사 없이 마음껏 먹기만 하면 됩니다.

태그: Action Roguelike, Destruction, Cute, Casual, Bullet Heaven, Physics, Controller, Singleplayer

## 업적

| API 이름 | 한국어 | 설명 | English | Description |
|---|---|---|---|---|
| ACH_FIRST | 첫 한 입 | 무언가를 먹기 | First Bite | Eat something |
| ACH_HOUSE | 집들이 | 집을 통째로 삼키기 | Housewarming | Swallow a whole house |
| ACH_F3 | 무럭무럭 | F3 폭풍 되기 | Growing Up | Reach F3 |
| ACH_F5 | 폭풍의 왕 | F5 폭풍 되기 | Storm King | Reach F5 |
| ACH_COMBO100 | 끝없는 식욕 | 300 연속 먹기 | Bottomless | 300 chain |
| ACH_COMBO300 | 회오리 뷔페 | 1,000 연속 먹기 | Whirlwind Buffet | 1,000 chain |
| ACH_CASTLE | 성 한 그릇 | 섬의 명소 삼키기 | Castle for One | Swallow an island's landmark |
| ACH_EVO | 진화 | 능력 진화시키기 | Evolution | Evolve an ability |
| ACH_PIG | 황금 돼지꿈 | 황금 돼지 먹기 | Golden Dream | Eat a golden pig |
| ACH_B_MILL | 풍차보다 센 바람 | 풍차 거인 격파 | Out-winded | Defeat the Windmill Titan |
| ACH_B_WORM | 모래 낚시 | 모래벌레 여왕 격파 | Sand Fishing | Defeat the Sand Empress |
| ACH_B_YETI | 예티도 날아 | 서리 예티왕 격파 | Yeti Airlines | Defeat the Frost Yeti King |
| ACH_B_DRAGON | 용오름 | 비취룡 격파 | Dragon Spout | Defeat the Jade Dragon |
| ACH_B_KING | 왕좌의 게걸 | 강철왕 격파 | Regime Change | Defeat the Iron King |
| ACH_NOHIT | 태풍의 눈 | 맞지 않고 보스 격파 | Eye of the Storm | Beat a boss without being hit |
| ACH_STARS | 별 헤는 폭풍 | 별 15개 모으기 | Star Collector | Collect 15 stars |
| ACH_EAT5K | 대식가 | 누적 5,000개 먹기 | Big Eater | Eat 5,000 things in total |
| ACH_ENDLESS3 | 끝없는 여행 | 무한 모드 3번째 섬 도달 | Endless Traveller | Reach island 3 in Endless |
