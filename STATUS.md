# 토스 주문 태블릿 작업 상태
기준일: 2026-12-26.

## 읽기·갱신
- 세션 시작에는 아래 작업 표에서 해당 행만 선택하고 근거 문서를 필요할 때 읽는다.
- 아래 행은 독립 작업 경계다. `대기`는 이 표에서 새 구현을 착수하지 않았다는 뜻이다. 다른 세션·운영 프로세스의 중단이나 기능 미구현을 뜻하지 않는다.
- 착수/중단/완료/인계 때 해당 행의 상태·범위·다음 행동·근거만 갱신한다. 실제 진행 중인 다른 세션은 별도로 확인한다.
- 코드 존재, 과거 보고서, 이번 검증, 제안/미검증을 구분한다. 전체 로그·테스트 수를 복사하지 않는다.

## 작업 표
| 작업 | 상태 | 범위·공유 파일 | 다음 행동·근거 |
|---|---|---|---|
| WebView·테마·세션 | 대기 | `app/src/main/assets/`, `MainActivity.java`, `IdleRefresh.java`; 설정 공유 | [README](README.md)의 현재 동작, [UI-REVIEW](UI-REVIEW.md), 관련 `scripts/check-*.mjs` |
| Android 설정·키오스크 | 대기 | `AdminActivity.java`, `SettingsStore.java`, `Rooms.java`, manifest | [KIOSK](KIOSK.md), `scripts/tests/`. 현재 기기 권한은 별도 확인 |
| 업데이트·배포 | 대기 | `UpdateManager.java`, `UpdatePolicy.java`, `app/build.gradle`, `scripts/publish-update.ps1` | 아래 배포 제약과 [VERIFICATION](VERIFICATION.md) 확인 |
| 현황판·상태 보고 | 대기 | `status-server/`, `StatusReporter.java`, `StatusPolicy.java` | [status-server/README.md](status-server/README.md), `scripts/check-status-server.mjs` |

Java 경로는 `app/src/main/java/kr/dogdive/roomorder/`를 기준으로 한다. MainActivity·설정·Gradle을 여러 세션이 동시에 수정하지 않는다.

## 확정된 배포 제약
- 배포 버전: versionName 2.7.18 / versionCode 37. `app/build.gradle`와 현재 Git 커밋을 다시 확인한 후 작업한다.
- **다음 신규 배포는 versionCode 38 이상**을 사용한다. 2.7.9(28)와 2.7.15(34)는 철회됐고 번호를 다시 쓰지 않는다.
- 업데이트 저장소는 `QuerTeal/RoomOrder`이고 설정은 `gradle.properties`의 `roomorder.updateRepo`다. 이전 저장소 `RoomOrder-releases`는 이전을 마치고 삭제됐다.
- 배포는 앱 자체 업데이트로만 한다(Google Play를 쓰지 않는다).
- 새 버전은 `scripts/publish-update.ps1 -Test`로 게시하고 테스트용 태블릿에서 확인한다. 최신 지정은 사용자가 요청할 때만 한다. 최신으로 지정하면 매장 태블릿이 새벽 3~5시에 설치한다.
- Play 프로텍트가 새 APK 설치를 막을 수 있다. 에뮬레이터에서 통과해도 실물 태블릿에서는 확인창이 뜰 수 있으므로 테스트용 태블릿에서 먼저 확인한다.
- GitHub의 최신 버전 주소는 변경 뒤 약 2분 동안 이전 버전을 줄 수 있다.
- 현황판 서버는 `status-server`에서 직접 배포한다. push와 앱 게시로는 바뀌지 않는다.
- 기존 서명 키를 유지한다. 사용자가 요청한 배포 작업에서만 Releases·설치 대상·서명을 확인하고 게시한다.
- Git worktree 목록에 기존 체크아웃이 있으므로 격리 작업 전 소유·변경 상태를 확인한다.

## 미확인·기존 증거의 경계
- 매장 태블릿 8대가 모두 2.7.18인 것을 2026-12-26 현황판 데이터로 확인했다. 이후 상태는 현황판에서 다시 본다.
- `버전 지정` 설치는 개발용 앱에서만 확인했다. 운영 앱에서는 2.7.19 이상을 시험 게시할 때 확인한다.
- [VERIFICATION](VERIFICATION.md)은 버전별 실물·에뮬레이터·모의 요청 결과를 구분한다. 최신 코드 전체의 재검증으로 해석하지 않는다.
- 실제 토스 세션 만료 시간, 장시간 대기, 실제 주문·결제·POS 접수는 각 보고서의 확인 범위를 따른다.
- 장바구니가 같은 테이블의 다른 기기와 공유된다는 기존 실물 기록이 있다. 현장 시험의 방·자동 정리 설정을 먼저 확인한다.

## 추가 인계의 읽기 조건
[CLAUDE.md](CLAUDE.md)에 실기기/CDP 제약과 P11 시스템 바에 관한 후속 항목이 있다.
해당 영역을 착수할 때 원문과 최신 파일을 대조한다. P11 시스템 바 항목은 2026-10-17 이후 다시 확인하지 않았다.
여기에는 중복 작업 목록을 만들지 않고 원문을 연결한다. 확인한 항목을 실제로 착수할 때만 위 작업 행을 갱신한다.

## 작업 행에 남길 인계 정보
상태는 `대기 / 진행 / 중단 / 완료`를 사용한다. 진행 시 목표, 담당 세션 ID 또는 식별자, 수정 파일 범위, 의존/공유 파일, 다음 행동을 적는다.
검증 후에는 대상 커밋 또는 변경 파일·버전, 날짜·환경·명령·결과, 증거 경로, 미확인 범위를 적는다.
완료 행은 결과 문서 링크와 미확인 사항만 남겨 줄이고 상세 이력은 기존 검증 문서에 둔다.
