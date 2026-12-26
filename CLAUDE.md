# RoomOrder (토스 테이블 주문 키오스크 앱)

매장 방마다 둔 Android 13 태블릿(Lenovo P11)에서 토스 테이블 주문 웹페이지를 WebView로 감싸 띄우는 키오스크 앱. 저장소는 **공개** `QuerTeal/RoomOrder`이고 업데이트 릴리스도 이 저장소에서 받는다.

## 패키지·빌드
- 운영 `kr.dogdive.roomorder.tablet`, 개발 `kr.dogdive.roomorder.dev`(테스트는 dev로, 운영 앱 설정은 건드리지 않는다)
- 빌드 `scripts/build.ps1`, 소스 검사 `scripts/check-source.ps1`, 게시 `scripts/publish-update.ps1`(GitHub 릴리스 + `update.json`)
- 버전은 `app/build.gradle`의 versionCode/versionName. 배포 묶음은 `releases/unified/`
- Android 문자열의 `'`는 `\'`로 이스케이프. CRLF 파일은 스크립트 치환 대신 Edit로 수정

## 검사 (CDP)
- `adb forward tcp:9222 localabstract:webview_devtools_remote_<pid>`(에뮬레이터), 9223은 실기기
- `scripts/check-*.mjs`는 `toss-modules.mjs`로 webpack 모듈을 모양으로 찾는다(숫자 id 고정 금지)
- **서버에 GET 이외 요청 금지, 담기·주문 버튼 클릭 금지.** 1번방은 실제 장바구니가 지워진 적이 있어 테스트는 5번방
- 에뮬레이터를 다른 세션이 쓰는 중인지 먼저 확인

## 운영 규칙
- 관리자 PIN은 사용자가 직접 입력하는 원칙. 대화에 나와도 반복하지 않는다
- 자동 업데이트는 03–05시 무인 설치(PackageInstaller `USER_ACTION_NOT_REQUIRED`, `SYSTEM_ALERT_WINDOW` 필요). P11의 `awbms`가 `MY_PACKAGE_REPLACED`를 막아서 결과는 `UpdateResultActivity`로 받는다
- 공개 저장소이므로 비밀값(서명키, `signing.properties`, `local.properties`)은 절대 커밋하지 않는다

## 현재 상태 (2026-12-26)
- 운영 버전 2.7.18(versionCode 37), 다음 배포는 38 이상. 배포 제약은 `STATUS.md`, 기록은 `VERIFICATION.md`, `KIOSK.md`
- 태블릿 현황판과 원격 업데이트는 `status-server/`(Cloudflare Worker, `npx wrangler deploy`로 직접 배포). 관리자 키는 사용자만 입력한다
- 시험 게시는 `publish-update.ps1 -Test`, 최신 지정은 사용자가 요청할 때만
- 미해결(2026-10-17 이후 재확인 안 함): P11 펌웨어가 화면 어디서든 위로 빠르게 쓸면 시스템 바를 띄움 → 앱 설정으로는 못 막음(제조사 수정 / Device Owner 잠금 모드 / 즉시 재숨김 중 선택 대기)