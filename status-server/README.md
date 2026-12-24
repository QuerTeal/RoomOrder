# 태블릿 상태 서버

태블릿이 1분마다 보내는 상태를 저장하고 현황판을 보여 주는 Cloudflare Worker입니다. 무료 요금제 한도 안에서 동작합니다(태블릿 8대 기준 하루 약 11,500회 요청·쓰기).

저장하는 것: 방 번호, 앱 버전, 자동 정리 상태, 화면 종류(메뉴/장바구니 등), 중단 횟수와 이유, 업데이트 상태. 주소, 장바구니 내용, 주문 정보는 태블릿이 보내지 않습니다. 중단 기록은 30일 뒤 지웁니다.

## 처음 설치

```bash
cd status-server
npm install
npx wrangler login
npx wrangler d1 create roomorder-status
```

출력된 `database_id`를 [wrangler.toml](wrangler.toml)에 넣습니다. 그다음 표를 만들고, 키 두 개를 등록하고, 배포합니다.

```bash
npx wrangler d1 execute roomorder-status --remote --file=schema.sql
npx wrangler secret put REPORT_KEY
npx wrangler secret put ADMIN_KEY
npx wrangler deploy
```

- `REPORT_KEY`: 태블릿이 쓰는 키입니다. 태블릿에서 직접 입력하므로 영문·숫자 16자 정도로 정합니다.
- `ADMIN_KEY`: 현황판을 여는 키입니다. 32자 이상으로 길게 정합니다.
- 두 키는 저장소에 넣지 않습니다.

## 앱 연결

1. 배포 후 나온 주소를 `gradle.properties`의 `roomorder.statusUrl`에 넣습니다. 주소는 비밀이 아닙니다.
2. 앱을 빌드해 게시합니다.
3. 태블릿마다 관리자 설정 → 상태 보고에서 `REPORT_KEY`를 저장합니다.

키가 새면 `npx wrangler secret put REPORT_KEY`로 바꾸고 태블릿마다 다시 저장합니다.

## 현황판

배포 주소를 열고 `ADMIN_KEY`를 입력합니다. 3분 넘게 보고가 없으면 `연결 끊김`으로 표시합니다. 전원 꺼짐, 네트워크 끊김, 주문 화면이 닫힌 경우(관리자 설정 포함)가 해당합니다.
