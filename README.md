# herdr_monitor

Vercel 또는 Cloudflare Workers와 Supabase를 사용하는 `herdr` 세션 다중 프로젝트 모니터링 대시보드 및 로컬 브릿지입니다.

## 주요 기능
- **`/` (종합 상황판 Session Desk)**: 3D 프로젝트 허브, 카드, 상태 매트릭스를 로그인 없이 확인하고, 로그인하면 남은 사용량·처리할 항목·이벤트 로그까지 표시. 타워나 카드를 두 번 누르면 비밀번호 입력 후 해당 프로젝트 모니터링으로 이동 (화면 파일: `web/dashboard.*`)
- **`/<프로젝트명>` (개별 모니터링)**: 비밀번호 인증(`ADMIN_PASSWORD` 또는 `config/auth.json`) 후 기존 `monitor-agent`와 동일한 세션 화면/제어 기능 제공
- **채팅 이미지 첨부**: 입력창의 📎 버튼이나 Ctrl+V 로 PNG·JPEG·WebP 를 메시지당 3장까지 첨부. 브라우저에서 긴 변 2000px·1MB 이하로 줄여 보내며 PC 브릿지가 작업 폴더의 `.session-desk-uploads/` 에 저장

## 배포 및 설정
1. **Supabase**: `supabase/schema.sql`을 Supabase SQL Editor에서 실행해 `monitor_kv` 테이블 생성
2. **Vercel 환경변수**:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `BRIDGE_KEY` (브릿지 통신용 비밀키)
   - `ADMIN_PASSWORD` (개별 페이지 로그인 비밀번호, 미설정 시 `config/auth.json` 사용)
3. **로컬 브릿지 실행**:
   ```bash
   node bridge/start.mjs --url https://<your-app>.vercel.app/<project-slug> --workspace <project-dir>
   ```
   (환경변수 `MONITOR_URL`, `BRIDGE_KEY`, `WORKSPACE_DIR` 사용 가능)

### Cloudflare Workers 배포

1. 저장소 루트에서 `npm ci`를 실행하고 Supabase에 `supabase/schema.sql`을 적용합니다. 기존 Supabase를 사용하면 동일한 프로젝트 데이터를 조회합니다.
2. `npx wrangler@4 login`으로 Cloudflare 계정에 로그인합니다. `wrangler.toml`은 `worker/cf-entry.js`를 실행하고 `web/`을 `ASSETS` 바인딩으로 제공합니다. 대시보드와 프로젝트 라우팅은 Vercel과 같은 코드를 사용합니다.
3. 다음 바인딩을 설정합니다. 각 명령의 프롬프트에 값을 입력합니다.

   ```bash
   npx wrangler@4 secret put SUPABASE_URL
   npx wrangler@4 secret put SUPABASE_SERVICE_ROLE_KEY
   npx wrangler@4 secret put BRIDGE_KEY
   npx wrangler@4 secret put ADMIN_PASSWORD
   npx wrangler@4 secret put SESSION_SECRET
   ```

   배포 전에 `npx wrangler@4 secret list`로 같은 Worker에 위 이름이 모두 등록되어 있는지 확인합니다. 누락된 시크릿이 있으면 Wrangler가 배포를 중단합니다. 기존 배포에서 `/api/dashboard`가 `503 storage_not_configured`를 반환하면 Worker에 Supabase 시크릿 두 개가 등록됐는지 확인합니다.

   `BRIDGE_KEY`는 로컬 브릿지와 같은 값으로 설정합니다. `SESSION_SECRET`에는 세션 쿠키 서명에 사용할 별도의 임의 비밀값을 입력합니다. 로컬 Worker를 테스트할 때는 같은 이름을 `.dev.vars`에 지정하고 `npx wrangler@4 dev`를 실행합니다.
4. `npx wrangler@4 deploy`로 배포한 뒤 브릿지의 `MONITOR_URL` 또는 `--url`을 배포된 Worker의 HTTPS 주소로 변경합니다. URL에는 프로젝트 경로를 붙이지 않습니다.

   ```bash
   node bridge/start.mjs --url https://<worker>.<subdomain>.workers.dev --workspace <project-dir>
   ```

## 안티 사용량 캐시

안티 CLI의 [상태줄 설정](https://antigravity.google/docs/cli/statusline/)에서 다음 항목을
`~/.gemini/antigravity-cli/settings.json`에 추가합니다. 아래 스크립트 경로는 배포한
브리지의 실제 절대 경로로 바꿉니다. 기존 상태줄 명령이 있으면 그 명령이 읽는 JSON을
캐시 명령에도 전달하도록 구성합니다.

```json
{
  "statusLine": {
    "type": "command",
    "command": "node \"X:/herdr_server/herdr_monitor/bridge/usage.mjs\" --capture-agy-status",
    "stack_with_default": true
  }
}
```

상태줄 설정을 적용한 안티 세션에서 한도 정보가 들어오면 브리지가 다음 동기화에서
Gemini 5시간·주간 잔량을 읽습니다. 기본 파일 위치는 `%LOCALAPPDATA%/SessionDesk/usage`이며,
사용자 지정 경로를 쓰면 안티 세션과 브리지에 같은 `SESSION_DESK_USAGE_DIR`를 지정합니다.
상태줄이 아직 새 값을 보내지 않으면 마지막 관측값이 표시되며, 리셋 시각이 지나면 갱신 대기로 표시됩니다.

기존 Supabase 프로젝트에서 문서 본문 동기화를 배포하기 전에 `supabase/schema.sql`을 적용합니다. 문서 본문을 포함하는 `monitor_kv`는 서버의 `service_role`로만 접근합니다.
