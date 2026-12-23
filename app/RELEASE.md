# 10초 전의 나 — 안드로이드 출시 가이드

게임 본체는 `../loop/index.html` 입니다. 이 폴더(`app/`)는 그 게임을 안드로이드 앱으로 감싸는 Capacitor 프로젝트입니다.
게임을 고친 뒤에는 아래 명령으로 앱에 다시 넣으면 됩니다.

## 준비물

- Node.js 24 이상
- JDK 21
- Android SDK (Android Studio를 설치하면 함께 들어옵니다)

## 1. 테스트용 APK 만들기

```bash
npm install
```

```bash
npm run apk
```

결과물: `android/app/build/outputs/apk/debug/app-debug.apk` — 폰에 옮겨 설치해 볼 수 있습니다.

## 2. 출시용 서명 키 만들기 (한 번만)

이 키는 앱의 신분증입니다. **잃어버리거나 남에게 보여 주면 안 되고, 저장소에 올리면 안 됩니다.** 안전한 곳에 백업해 두세요.

```bash
keytool -genkeypair -v -keystore ~/upload-key.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

그다음 `android/keystore.properties` 파일을 만들고(이 파일은 `.gitignore`에 들어 있어 커밋되지 않습니다) 아래처럼 채웁니다.

```
storeFile=/home/나/upload-key.jks
storePassword=키스토어 비밀번호
keyAlias=upload
keyPassword=키 비밀번호
```

## 3. 스토어용 번들(AAB) 만들기

```bash
npm run bundle
```

결과물: `android/app/build/outputs/bundle/release/app-release.aab` — 이 파일을 Play Console에 올립니다.

새 버전을 올릴 때마다 `android/app/build.gradle`의 `versionCode`를 1씩 올리고, `versionName`(예: 1.1)도 바꿔 주세요.

## 4. Play Console에서 할 일

1. Google Play 개발자 계정 등록 (1회 등록비 25달러).
2. 앱 만들기 → 이름 "10초 전의 나", 게임, 무료.
3. **Play 앱 서명** 사용(기본값). 위에서 만든 키는 "업로드 키"가 됩니다.
4. 스토어 등록정보: 짧은 설명, 긴 설명, 아이콘 512×512 (`../loop/icon-512.png`), 그래픽 이미지 1024×500, 휴대폰 스크린샷 2장 이상.
5. 앱 콘텐츠:
   - 개인정보처리방침 URL: `../loop/privacy.html`을 웹에 올린 주소
   - 데이터 보안: "수집하거나 공유하는 데이터 없음" (진행 기록은 기기 안에만 저장됨)
   - 광고: 없음
   - 콘텐츠 등급 설문: 폭력·선정성 없음 → 전체이용가 수준
   - 타깃 연령층
6. **개인 계정이면 프로덕션 출시 전에 비공개 테스트가 필요합니다.** 테스터 12명 이상이 14일 동안 참여해야 프로덕션 신청이 열립니다. 가족·친구의 구글 계정을 모아 두세요.
7. 비공개 테스트 → 프로덕션 순서로 AAB를 올리고 검토를 기다립니다.

## 참고

- 앱 안에는 제목 글꼴(Black Han Sans)이 들어 있어 인터넷 없이도 돌아갑니다. 본문 글꼴은 안드로이드 기본 한글 글꼴(Noto Sans CJK)을 씁니다.
- 아이콘과 스플래시 원본은 `assets/`에 있고, 바꾼 뒤 `npx @capacitor/assets generate --android`로 다시 만듭니다.
- iOS 앱은 Mac과 Xcode가 있어야 만들 수 있습니다 (`npx cap add ios`).
