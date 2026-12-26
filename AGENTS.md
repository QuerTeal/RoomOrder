# 토스 주문 태블릿 개발 진입
## 시작
- [STATUS.md](STATUS.md)의 작업 행을 선택한 뒤 그 영역의 문서만 읽는다.
- 수정 전 `git status --short`와 현재 브랜치/HEAD를 확인한다.
- 같은 체크아웃의 공유 파일을 동시에 수정하지 않는다. 별도 worktree는 사용자가 요청했거나 동시 수정 격리가 필요할 때 검토한다.

## 다른 도구의 인계
- 실제 테이블·기기/CDP 검사·배포 작업 전에는 [CLAUDE.md](CLAUDE.md)의 관련 제약·인계 항목만 확인한다.
- CLAUDE.md의 운영 상태·미해결 사항은 원문을 유지하고 실제 파일/기기로 재확인한다. 동일 내용을 이곳에 복사하지 않는다.

## 작업별 읽기
| 작업 | 먼저 볼 코드 | 필요한 문서·검증 |
|---|---|---|
| 웹 배치·테마 | `app/src/main/assets/tablet.js`, `theme.js`, `interaction.js` | [README](README.md)의 화면, [UI-REVIEW](UI-REVIEW.md), 관련 `scripts/check-*.mjs` |
| 미조작·세션·복구 | `IdleRefresh.java`, `MainActivity.java`, `cart-maintenance.js`, `session-state.js` | README의 확정 동작, [VERIFICATION](VERIFICATION.md)의 해당 버전 |
| 설정·키오스크 | `AdminActivity.java`, `SettingsStore.java`, `Rooms.java` | [KIOSK](KIOSK.md), `scripts/tests/` |
| 업데이트·배포 | `UpdateManager.java`, `UpdatePolicy.java`, `scripts/publish-update.ps1` | STATUS의 배포 제약, README의 업데이트, VERIFICATION의 철회 기록 |
| 현황판·상태 보고 | `status-server/src/`, `StatusReporter.java`, `StatusPolicy.java` | [status-server/README.md](status-server/README.md), `scripts/check-status-server.mjs` |

Java 경로 기준은 `app/src/main/java/kr/dogdive/roomorder/`이다.

## 유지할 계약
- 토스 원본 상품·옵션·주문 컨트롤을 유지하며 주문 요청을 자동 재전송하지 않는다.
- 방별 WebView 프로세스·저장 경로와 PIN·방·설정의 업데이트 보존을 유지한다.
- 실제 테이블의 장바구니는 다른 기기와 공유될 수 있다. 개발 검증은 격리 환경으로 시작하고 현장 검증 범위를 별도로 확인한다.
- `tablet-release.jks`, `signing.properties`와 비밀 값은 문서·커밋·배포 묶음에 넣지 않는다.
- 버전·서명·업데이트 저장소 변경 전 STATUS의 제약과 해당 검증 기록을 확인한다.

## 검증
- 소스·정책 검사: `pwsh -File scripts/check-source.ps1`.
- 빌드/산출물 검증은 배포 변경 때 README의 개발 및 빌드를 따른다.
- WebView·기기 검사는 관련 `scripts/check-*.mjs`만 선택한다. 과거 VERIFICATION 전체를 시작 컨텍스트로 읽지 않는다.

## 인계와 문서 갱신
- 작업 시작·중단·완료 때 해당 작업 행만 갱신한다. 다른 세션의 행이나 변경 파일을 덮어쓰지 않는다.
- README는 구조·확정 동작 변경 때, 검증 기록은 실제 검증 후에 갱신한다.
- 검증 기록에 날짜, 대상 버전/커밋, 환경, 명령, 결과, 미확인 범위와 증거 경로를 남긴다.
- 전체 과거 보고서·로그·생성물·다른 체크아웃을 처음부터 읽지 않는다. 관련 링크가 있을 때만 연다.
- 이 안내는 진입 경로·공통 제약·검증 방식이 바뀔 때 갱신한다.
