# herdr_monitor

Vercel + Supabase 기반의 `herdr` 세션 다중 프로젝트 모니터링 대시보드 및 로컬 브릿지입니다.

## 주요 기능
- **`/` (공개 대시보드)**: 로그인 없이 현재 등록된 프로젝트 목록과 세션 현황(live/working/idle 등)을 한눈에 확인
- **`/<프로젝트명>` (개별 모니터링)**: 비밀번호 인증(`ADMIN_PASSWORD` 또는 `config/auth.json`) 후 기존 `monitor-agent`와 동일한 세션 화면/제어 기능 제공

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
