# 테이블 주문 — 통합 Android 태블릿 앱

## 개발 문서 읽기
[AGENTS.md](AGENTS.md)에서 작업 영역을 고르고 [STATUS.md](STATUS.md)의 해당 행만 읽습니다.
이 README는 현재 구조·동작·설치·빌드, [VERIFICATION](VERIFICATION.md)은 날짜별 결과·이전 변경 설명, [UI-REVIEW](UI-REVIEW.md)는 화면 증거, [KIOSK](KIOSK.md)는 전용 기기 설치 안내입니다.
구조·확정 동작 변경 때 README, 작업 인계 때 STATUS, 실제 검증 후 해당 결과 문서만 갱신합니다.

Android 13 가로 태블릿용 앱입니다. **같은 APK 하나**를 모든 태블릿에 설치하고, 관리자 설정에서 1·2·3·5·6·7·8·9번방 중 설치된 방을 선택합니다.

현재 배포 버전은 **2.7.18 (versionCode 37)**입니다(2026-12-26, GitHub 최신 릴리스와 현황판의 매장 태블릿 8대 확인). 기존 통합 앱 위에 설치하면 PIN·방·키오스크·다크모드·미조작 시간·애니메이션 설정을 유지합니다.

## 확정된 동작·설계 결정
- 방별 독립 WebView 프로세스·저장 경로를 사용하고 원본 상품·옵션·주문 동작을 유지합니다. 주문 요청을 자동 재전송하지 않습니다.
- 미조작 자동 정리는 사용 안 함/60/80/100초, 기본 100초입니다. 터치하면 취소하고, 빈 장바구니 확인 후 다음 터치까지 쉽니다. 정리가 중간에 멈추면 터치 없이 최대 3회 다시 시도합니다.
- 쉬는 중인 빈 메뉴 화면에서는 10분 간격으로 같은 방의 원본 QR에 다시 접속합니다. 결제·요청 처리·결과 불확실 상태에서는 보류합니다. 실제 서버 세션 만료 시간이 확인된 값이라는 뜻은 아닙니다.
- 오류 페이지 복구는 현재 페이지 또는 같은 방 QR의 GET 재접속입니다. 주문/장바구니 변경 요청을 다시 보내지 않습니다.
- 애니메이션은 관리자 설정에서 금액·수량 굴림, 주문완료 효과, 담기 버튼 움직임(끔/5/10/20px)을 선택합니다. 기본값은 원본 효과입니다.
- 결정 변경 시 관련 코드·검증을 함께 갱신합니다. 이전 버전의 설명은 VERIFICATION의 ‘과거 README 변경 설명’에서 찾습니다.

## 업데이트·배포
- 업데이트 저장소는 `gradle.properties`의 `roomorder.updateRepo`(`QuerTeal/RoomOrder`)입니다. Google Play 없이 앱이 직접 업데이트합니다.
- 자동 설치는 새벽 3~5시·자동 정리 후 쉬는 중·검증 완료 조건에서만 실행합니다. 현황판에서 `지금 업데이트`를 누르면 시간과 관계없이 쉬는 중일 때 설치합니다. SHA-256·패키지·상위 버전·서명을 확인하며 Android 확인이 필요하면 관리자 화면에서 처리합니다.
- 업데이트 후 화면 복귀에는 기기의 다른 앱 위에 표시 허용 또는 Device Owner 조건이 관련됩니다. 관리자 설정의 앱 업데이트·자동 실행 안내와 KIOSK를 확인합니다.
- **다음 신규 배포는 versionCode 38 이상**이어야 합니다. 배포 제약은 [STATUS](STATUS.md)를 먼저 읽습니다.
- 앱 게시와 현황판 서버 배포는 별개입니다. 서버는 `status-server`에서 `npx wrangler deploy`로 직접 배포하며, GitHub에 push해도 서버는 바뀌지 않습니다.

배포 작업을 요청받으면 기존 키로 `pwsh -File scripts/build.ps1` 빌드 후 `scripts/verify-apks.ps1`로 확인합니다.
게시 도구는 `scripts/publish-update.ps1`이며 `-Test`는 최신 버전을 바꾸지 않는 시험 게시, `-DryRun`은 manifest 생성, `-PreviousRepo owner/name`은 이전 저장소 병행 배포에 사용합니다.
시험 게시한 버전은 현황판의 테스트용 태블릿 카드에서 `버전 지정`으로 설치해 확인한 뒤 `gh release edit v버전 --prerelease=false --latest`로 최신으로 바꿉니다.
서명 키가 제외됐는지 확인합니다. 문서 정비만으로 빌드·게시·기기 설치를 실행하지 않습니다.

## 태블릿 현황판

주문 화면이 열려 있는 태블릿은 1분마다 방 번호·버전·자동 정리 상태·배터리 등을 상태 서버(Cloudflare Worker)로 보냅니다. 장바구니 내용과 주문 정보는 보내지 않습니다. 새 태블릿은 현황판에서 기기 코드를 확인하고 승인합니다. 설치·승인·업데이트 요청 방법은 [status-server/README.md](status-server/README.md)를 따릅니다.

## 설치 및 사용

1. `releases/unified/dogdive-order.apk`를 태블릿에 복사해 설치합니다.
2. `테이블 주문`을 실행하고 관리자가 사용할 숫자 6자리 PIN을 두 번 입력합니다. 기본 PIN은 없습니다.
3. 실제 설치된 방을 선택하고 저장합니다. 다음 실행부터 해당 방 주문 화면이 열립니다.
4. 앱의 방 번호와 토스 페이지의 테이블 번호가 같은지 확인합니다.
5. `관리자 설정` → PIN 인증 후 방·가로 배치·글자 크기·다크모드·애니메이션을 변경할 수 있습니다.

`releases/room-N.apk`와 `RoomOrder-Android13-v1.0.0.zip`은 이전 방별 버전입니다. 새 통합 버전은 `releases/unified`를 사용합니다. 이전 방별 앱의 설정은 자동 이전되지 않습니다. 기존 다른 서명의 통합 앱(`kr.dogdive.roomorder`)과도 충돌하지 않도록 새 패키지 ID를 사용합니다.

## 화면과 관리자 보호

- 고객 화면: 방 번호, 뒤로, 메뉴 처음으로, 관리자 진입 버튼. 버튼은 최소 64dp, 기본 글자 20sp입니다.
- 방 변경, 원본 배치 전환, 글자 크기, 다크모드, 애니메이션, 페이지 새로고침, PIN 변경은 인증한 관리자만 사용할 수 있습니다.
- PIN은 소금값(salt)을 포함한 PBKDF2 해시로 저장합니다. 5회 실패하면 30초 잠금이 적용됩니다. 설정 화면을 벗어나거나 앱이 재생성되면 다시 인증합니다. 관리자 화면에서 2분 동안 조작이 없어도 자동 잠금됩니다.
- 관리자 화면은 화면 캡처·최근 앱 미리보기를 보호하며 PIN 입력값을 복원하거나 자동 완성하지 않습니다.
- WebView 기본 글자 크기는 120%이고, 관리자는 100·120·140% 중 선택할 수 있습니다.
- 가로 WebView 폭 720 CSS px 이상에서 메뉴·장바구니는 2열, 사진이 있는 상품 상세는 사진·정보를 좌우로 배치합니다. 작은 화면과 확인되지 않은 경로는 원래 배치를 유지합니다.
- 수량·탭 등 웹 터치 영역은 최소 56px, 하단 담기·주문 버튼은 최소 72px입니다. 토스의 기존 버튼과 상품 옵션 동작을 유지합니다.

## 실제 데이터 및 세션

매장명·메뉴·가격·품절·옵션·장바구니·주문내역은 토스 페이지에서 실시간으로 표시합니다. 가짜 메뉴나 고정 매장 문구는 넣지 않습니다. 앱 자체 안내 문구는 Android `strings.xml`, 배포용 방 링크는 `rooms.xml`에서 관리합니다. 문구는 코드나 가로 보정 스크립트에 직접 넣지 않습니다.

하나의 앱 안에서 각 방은 별도 프로세스와 별도 WebView 저장 경로를 사용합니다. 방 전환 시 쿠키와 저장소를 섞지 않습니다. 방 변경이나 메뉴 처음으로 이동은 서버의 주문·장바구니를 취소하지 않습니다. 손님 교체와 주문 마감은 토스 매장 운영 절차에 따릅니다.

인터넷 연결이 필요합니다. 인증서 오류와 HTTP 혼합 콘텐츠는 차단하고, 주문을 자동 재전송하지 않습니다.

종료 감지는 현재 토스 페이지의 번역 데이터·종료 안내·세션 만료 표시를 함께 확인합니다. 메뉴/가격을 읽어 다시 만들거나 주문 API를 호출하지 않습니다. 원본 QR 진입 과정에서 토스가 만료 상태를 갱신하며, 앱이 쿠키나 장바구니 저장소를 일괄 삭제하지 않습니다.

## 키오스크 기능 (2.2.0)

관리자 설정에서 기본 홈 앱을 지정하면 부팅 후 저장한 방이 열리고 홈 버튼으로 현재 주문 화면에 복귀합니다. 화면 켜짐 유지도 켜거나 끌 수 있습니다. 기기 소유자로 등록한 전용 태블릿에서는 홈·최근 앱·알림창을 제한하는 주문 앱 잠금을 지원합니다. PIN 인증 후 잠금 해제와 Android 기기 설정 진입이 가능합니다.

자동 실행은 기본 홈 앱 지정이 필요하고, 기기 잠금이 있으면 먼저 해제해야 합니다. 전용 기기 등록 없는 일반 설치에서는 앱 잠금을 사용할 수 없습니다. 설정·해제·ADB 등록·점검 방법은 [키오스크 설치 안내](KIOSK.md)를 따릅니다.

PIN 분실 시 사용할 공통 복구 PIN은 없습니다. 앱 데이터 초기화는 로컬 설정과 방별 세션을 삭제하므로 매장 관리자 확인 후 진행해야 합니다.

## 개발 및 빌드

JDK 17, Android SDK Platform 36, Build Tools 36.0.0, PowerShell 7, Gradle 9.6.0 Wrapper를 사용합니다. minSdk/targetSdk는 33입니다.

```powershell
pwsh -File .\scripts\check-source.ps1
pwsh -File .\scripts\build.ps1
pwsh -File .\scripts\verify-apks.ps1
```

릴리스 패키지는 `kr.dogdive.roomorder.tablet`, 개발용은 `kr.dogdive.roomorder.dev`입니다. 개발용 앱은 별도로 설치되며 배포 APK에는 WebView 디버깅을 노출하지 않습니다.

`tablet-release.jks`와 `signing.properties`는 업데이트 서명용 비공개 자료입니다. 두 파일은 Git과 배포 묶음에서 제외하고 별도로 백업합니다. 같은 키와 증가한 versionCode로 업데이트합니다.

두 파일이 없으면 `build.ps1`은 빌드를 멈추고 백업 복원을 안내합니다. 새 키로 서명한 APK는 설치된 태블릿을 업데이트할 수 없기 때문입니다. 처음 배포할 때만 `-CreateReleaseKey`를 붙여 새 키를 만듭니다.

주요 파일:

- `app/src/main/java/kr/dogdive/roomorder/AdminActivity.java`: PIN 인증과 관리자 설정
- `SettingsStore.java`: 기본 프로세스의 설정 저장 및 방 프로세스로 전달
- `Rooms.java`: 방별 독립 WebView 프로세스
- `MainActivity.java`: 고객 화면 및 웹 연결
- `IdleRefresh.java`: 미조작 시간·카운트다운·보류 시간 계산
- `Motion.java`: 담기 버튼 움직임 크기 선택지와 기본값
- `UpdateManager.java`, `UpdatePolicy.java`: 업데이트 확인·검증·설치와 시간대/대기 조건
- `StatusReporter.java`, `StatusPolicy.java`: 현황판 상태 보고와 업데이트 요청 받기
- `status-server/`: 현황판 서버와 화면
- `app/src/main/assets/cart-maintenance.js`: 원본 장바구니 삭제 버튼을 통한 순차 정리와 빈 상태 확인
- `app/src/main/assets/tablet.js`: 콘텐츠·이벤트를 복제하지 않는 가로 배치 보정
- `app/src/main/assets/theme.js`: 사진·원본 컨트롤을 유지하는 웹 색상 전환
- `app/src/main/res/values/strings.xml`: 앱 안내 문구
- `app/src/main/res/values/rooms.xml`: 제공받은 8개 원본 링크

## Android Studio MCP

Android Studio MCP 서버 주소: `http://127.0.0.1:64342/stream`.
이 작업 환경에는 `android_studio` 서버로 등록되어 있습니다. `scripts/android-studio-mcp.ps1`은 MCP 초기화·도구 호출·세션 정리를 지원합니다.

```powershell
$argsJson = @{projectPath=$PWD.Path.Replace('\','/');timeout=120000} | ConvertTo-Json -Compress
& .\scripts\android-studio-mcp.ps1 -Tool build_project -ArgumentsJson $argsJson
```

이 IDE 버전의 일반 MCP `execute_run_configuration`은 Android 장치 대신 `<default>` 대상을 선택하여 실패합니다. Android Studio MCP `execute_terminal_command`에서 `pwsh -NoProfile -File scripts/run-android.ps1 -Serial emulator-5554 -BuildRelease`를 실행하는 경로로 빌드·설치·실행을 확인했습니다. 최종 서명 APK까지 설치하려면 `-BuildRelease` 대신 `-InstallRelease`를 사용합니다. 실제 연결된 장치에 맞춰 Serial을 지정하세요.

최신 검증 결과와 실제 기기에서 남은 확인은 `VERIFICATION.md`에 기록합니다. 토스 페이지의 DOM 구조가 바뀌면 가로 보정 업데이트가 필요할 수 있으며 관리자 설정에서 원래 배치로 전환할 수 있습니다.
