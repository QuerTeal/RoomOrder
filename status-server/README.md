# 태블릿 상태 서버

태블릿이 1분마다 보내는 상태를 저장하고 현황판을 보여 주는 Cloudflare Worker입니다. 태블릿 8대는 하루 약 11,500회 보고합니다.

저장하는 것: 기기 코드, 방 번호, 앱 버전, 자동 정리 상태와 중단 이유, 화면 종류(메뉴/장바구니 등), 업데이트 상태, 배터리. 주소, 장바구니 내용, 주문 정보는 태블릿이 보내지 않습니다. 중단 기록은 30일 뒤 지웁니다.

## 처음 설치

```bash
cd status-server
npm install
npx wrangler login
npx wrangler d1 create roomorder-status
```

출력된 `database_id`를 [wrangler.toml](wrangler.toml)에 넣습니다. 그다음 표를 만들고, 배포하고, 관리자 키를 등록합니다.

```bash
npx wrangler d1 execute roomorder-status --remote --file=schema.sql
npx wrangler deploy
npx wrangler secret put ADMIN_KEY
```

`ADMIN_KEY`는 현황판을 여는 키입니다. 누구나 접속할 수 있는 주소이므로 32자 이상의 무작위 값으로 정하고 저장소에 넣지 않습니다. 등록하기 전에는 현황판이 열리지 않습니다.

## 앱 연결

1. 배포 후 나온 주소를 `gradle.properties`의 `roomorder.statusUrl`에 넣습니다. 주소는 비밀이 아닙니다.
2. 앱을 빌드해 게시합니다.
3. 새 버전이 설치된 태블릿은 현황판의 `승인 대기`에 나타납니다. 태블릿의 관리자 설정 → 상태 보고에 나오는 기기 코드와 비교한 뒤 `승인`을 누릅니다. 시험용 기기는 `테스트용으로 승인`을 누르면 방별 상태와 `확인 필요`에서 빠지고 아래에 따로 나옵니다. 승인한 뒤에는 카드의 기기 코드를 눌러 바꿀 수 있습니다.

태블릿은 처음 보고할 때 자기 키를 만들고, 서버는 그 키의 해시만 저장합니다. 기기 코드는 해시의 앞 8자리입니다. 앱 데이터를 지우거나 다시 설치하면 새 기기로 나타나므로 다시 승인하고 이전 항목은 삭제합니다. 승인하지 않은 기기는 20대까지만 받고, 하루 동안 보고가 없으면 지웁니다.

## 현황판

배포 주소를 열고 `ADMIN_KEY`를 입력합니다. `http://`로 열어도 `https://`로 넘어갑니다. 맨 위에 확인이 필요한 방이 나옵니다. 3분 넘게 보고가 없으면 `연결 끊김`으로 표시합니다. 전원 꺼짐, 네트워크 끊김, 주문 화면이 닫힌 경우(관리자 설정 포함)가 해당합니다.

## 지금 업데이트

최신이 아닌 태블릿 카드에 `지금 업데이트` 버튼이 나옵니다(앱 2.7.14부터). 서버는 태블릿의 다음 보고에 버전 번호로만 답하고, 앱은 평소처럼 GitHub 릴리스에서 받아 해시와 서명을 확인합니다. 파일을 받은 뒤 쉬는 중이라고 보고할 때만 설치하며(2.7.18부터는 요청한 버전과 정확히 같을 때만), 실패하면 10분 간격으로 3번까지 시도합니다. 다시 시도하려면 `요청 취소` 후 1분 넘게 기다렸다가 다시 누릅니다. 요청은 하루가 지나면 자동으로 취소됩니다.

테스트용 태블릿 카드에는 `버전 지정` 버튼도 나옵니다(앱 2.7.18부터). 최신으로 지정하지 않은 릴리스를 그 태블릿에만 설치합니다. 시험 릴리스는 `scripts/publish-update.ps1 -Test`로 게시하고, 확인한 뒤 `gh release edit v버전 --prerelease=false --latest`로 최신으로 바꿉니다. 테스트용을 매장용으로 바꾸면 지정한 요청은 취소됩니다.

표 구조가 바뀌기 전에 만든 데이터베이스에는 없는 열과 표만 한 번 추가한 뒤 서버를 배포합니다. `update_at`을 추가하기 전에 걸어 둔 업데이트 요청은 취소됩니다.

```bash
npx wrangler d1 execute roomorder-status --remote --command "ALTER TABLE tablets ADD COLUMN update_code INTEGER NOT NULL DEFAULT 0"
npx wrangler d1 execute roomorder-status --remote --command "ALTER TABLE tablets ADD COLUMN update_name TEXT NOT NULL DEFAULT ''"
npx wrangler d1 execute roomorder-status --remote --command "ALTER TABLE tablets ADD COLUMN update_at INTEGER NOT NULL DEFAULT 0"
npx wrangler d1 execute roomorder-status --remote --file=schema.sql
```

최신 버전은 GitHub에서 1분에 한 번 확인해 데이터베이스에 저장합니다. GitHub이 요청을 제한하면(HTTP 429) 마지막으로 확인한 버전을 보여 주고 1분 뒤 다시 확인합니다.

## 검사

`node scripts/check-status-server.mjs`는 임시 데이터베이스로 서버를 PC에서만 실행해 등록, 승인, 삭제, 입력 검사를 확인합니다.
