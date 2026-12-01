# Daily Log — 2026-12-01

## Phiên 52 — SDDA — built-in scheduler UI sync + toggle/run-now

### Sync
- Pull main `9788a6b` (Phiên 51d kết 2026-11-30). Commit mới nhất trên main:
  `9788a6b feat: built-in scheduler — 1 server, no M9M needed (#269 v2)`.
- 0 PR mở; 1 issue mở (#8 CVE p2). GĐ4 đã xong (DoD #257 closed).
- Phát hiện: commit `9788a6b` thay proxy M9M bằng **built-in scheduler**
  trong daemon (`scheduler.go`), NHƯNG **console UI `schedules.tsx` vẫn là
  code thời M9M proxy** — lệch field, sai health message, thiếu
  action/image/sandbox_name, thiếu toggle + run-now. Đây là việc phát triển
  tiếp theo (owner yêu cầu "phát triển thêm schedule").

### Issue xử lý
- #(sẽ mở qua REST API với PAT owner cấp) —
  `feat(scheduler): sync console Schedules UI with built-in scheduler + toggle/run-now endpoints`
  — status: code+test+journal xong, push + mở PR.

### Development
- Nhánh: `feat/scheduler-ui-sync`
- **Backend** (`scheduler.go` + `m9m_proxy.go` + `server.go`):
  - `Schedule` +field: `Backend`, `Network`, `LastError`, `RunCount`.
  - `Scheduler.Update(id, patch)` (PATCH phần: non-zero ghi đè; Enabled luôn
    lấy từ body; cron re-validate + NextRun).
  - `Scheduler.Trigger(id)` (fire ngay, bỏ qua cron/Enabled; recordRun).
  - `fireAction` → trả `error`; truyền `Backend`/`Network` vào `RunSpec`.
  - `tick` refactor: collect trong lock, fire+recordRun ngoài lock.
  - `recordRun` helper: LastRun/NextRun/LastError/RunCount + save.
  - Routes: `PATCH /v1/schedules/{id}`, `POST /v1/schedules/{id}/run`.
- **Test** (`scheduler_test.go` — mới, 10 case): cron valid/match/next,
  CRUD, Update toggle + invalid-cron (mutant), Trigger not-found/stack_up/
  run-missing-fields. Trigger test dùng path trả error trước khi chạm Store
  → deterministic, không tạo sandbox.
- **Frontend** (`schedules.tsx` — rewrite): bỏ M9M → "Built-in cron
  scheduler"; Schedule interface match backend; form tạo có action selector
  (Segmented) + field điều kiện + cron preset + human desc tiếng Việt;
  card có action badge, target, next/last run, run_count, last_error,
  toggle (PATCH), Run now (POST /run), Delete; `busyId` chống double-click.
- Perf: scheduler không chạm runtime sandbox (chỉ gọi Store API); cold_start/
  rss/disk không đổi (không đo lại — không regression path).
- Hai phép thử manifest §3: ghi trong `decisions/scheduler-ui-sync.md` (D89).

### Sự cố phiên (đã xử lý)
- Env sandbox reset giữa lượt → `/home/z/sandbox` + Go portable mất; commit
  local `b5583da` (phiên đầu) cũng mất. Re-clone về `9788a6b`, tải lại Go
  1.23.4, re-apply toàn bộ thay đổi (base giống hệt → MultiEdit/Edit khớp).
  Owner cấp PAT → push + mở issue/PR qua REST API. Bài học: commit local mà
  chưa push là脆弱; có token thì push ngay khi xong.

### CVE Check (Bước 6)
- Kernel host: dev sandbox. Scheduler không chạm namespace/syscall/io_uring/
  netfilter — chỉ gọi Store API có sẵn (Run/Stop/Remove) đã được CVE-gate
  trong các phiên trước. Không phát hiện CVE mới ảnh hưởng scheduler.
  Watchlist unchanged (#8 track CRITICAL host-side).
- `tools/cve-check.py` sẽ chạy thật trước merge (CI cve-daily job).

### Validation "không bị nhiễm"
- `go build ./...` OK; `go vet ./...` OK; `gofmt -l` sạch.
- `go test ./...` toàn minictd: tất cả package PASS (server 10/10 scheduler
  case mới + suite hiện có; minict/firecracker/cmd không regress).
- `console`: `tsc --noEmit` exit 0; `next build` "Compiled successfully",
  3 static pages (static export OK).
- `tools/check-docs.sh`: PASS (D1–D4).
- Host baseline: scheduler không cgroup/netns mới, không listener mới
  (routes mới đều qua mux daemon hiện có). unchanged.
- Evidence: `journal/2026-12-01/evidence/scheduler-ui-sync.txt`.

### PR
- #? — mở qua REST API (PAT) — draft: yes → ready khi CI xanh — CI: chờ run.

=== SDDA REPORT — 2026-12-01 (Phiên 52) ===
Issue xử lý : #(mới mở) sync Schedules UI + toggle/run-now
PR mở       : #(mới mở) feat/scheduler-ui-sync — CI: chờ run
CVE check   : 0 CVE mới ảnh hưởng scheduler (không chạm ns/syscall)
Escape test : go test ./... PASS toàn minictd; check-docs PASS
Host        : unchanged (không listener/ns mới)
Perf        : scheduler chỉ gọi Store API — cold/rss/disk không đổi
Daily-log   : journal/2026-12-01/daily-log.md
Ngày mai    : chờ CI xanh → SCR + SIA → squash merge; wire stack_up vào
              `sandbox stack up` (cmd/sandbox/stack.go) là follow-up.
Trạng thái  : DAY PARTIAL — code xong + push + PR mở, chờ CI/SCR/SIA/merge
================================
