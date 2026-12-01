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
## Phiên 52b — merge (close-out)
- CI @ `64088cb`: 8/8 check-runs `success` (build-test, console, kvm, perf, scan).
- SCR RETEST comment đăng (PR #274): local retest PASS + CI xanh thật + 2 mutant caught.
- SIA AUDIT comment đăng: verdict `audit:pass`, 4 low (docs/follow-up, không chặn).
- PR #274 draft → ready (GraphQL `markPullRequestReadyForReview`).
- Squash merge: `ee77917` (match-head `64088cb5925d5bbd06951dcba9dd4124208e7b61`).
- Issue #273 auto-close (state=closed, reason=completed, 2026-12-01T04:12:24Z).
- Branch `feat/scheduler-ui-sync` deleted (HTTP 204).
- Remote chỉ còn `main`. Local main synced `ee77917`.

Ngày mai    : wire `stack_up` action vào `sandbox stack up` (cmd/sandbox/stack.go)
              — hiện fireAction trả "not yet implemented" (UI vẫn cho tạo schedule
              stack_up, recordRun ghi error). Follow-up tự nhiên sau PR #274.
Trạng thái  : DAY PASS — PR #274 merged `ee77917`, #273 auto-closed, branch deleted
================================

# Phiên 53 — SDDA — extract internal/stack + wire scheduler stack_up

## Sync
- Pull main `f4548a4` (Phiên 52 kết). Env reset giữa lượt → re-clone + tải
  Go 1.23.4; base đã có Phiên 52 (ee77917 feat + f4548a4 chore).
- 0 PR mở; 1 issue mở (#8 CVE p2). GĐ4 XONG, Track M xong (M4 chờ owner).
- Phát hiện gap: Phiên 52 scheduler `ActionStackUp` vẫn trả "not yet
  implemented"; stack logic nằm trong `cmd/sandbox` (package main) → daemon
  không import được. Roadmap M9M section (line 953) + GĐ4 header (line 690)
  stale.

## Issue xử lý
- #(mới mở) `feat(scheduler): wire stack_up via internal/stack package +
  stale roadmap` — D90.

## Development
- Nhánh: `feat/stack-up-wire`
- **Extract** `minictd/internal/stack/stack.go` (mới): types + functions
  exported (Parse/TopoSort/Up/Down/Ps/WaitForReady/Cleanup/validators),
  nhận `contract.Runtime`. `Ps` trả `[]StatusRow`.
- **CLI**: `git rm cmd/sandbox/stack.go stack_test.go`; `main.go` thin wrapper
  (4 call site → `stack.*`, Ps → `emitJSON(rows)`).
- **Scheduler** `scheduler.go`: `ActionStackUp` → `stack.Parse` + `stack.Up
  (ctx, sc.server.store, sf)` (không còn "not yet implemented").
- **Test** `internal/stack/stack_test.go` (move 16 + stubRuntime + TestPsReturnsRows
  = 17). `scheduler_test.go`: TestSchedulerTriggerStackUp đổi assertion +
  TestSchedulerTriggerStackUpNoImage (wired end-to-end qua Store).
- **Docs** roadmap: GĐ4 "HIỆN TẠI" → "XONG (#257)"; M9M section → "Built-in
  Cron Scheduler (XONG — Phiên 52–53)" + banner D89/D90.

## Validation
- `go build ./...` OK; `go vet ./...` OK; `gofmt -l` sạch.
- `go test ./internal/stack/` PASS (17 case incl. hang-server timeout).
- `go test ./...` toàn minictd PASS (cmd/sandbox refactor OK, server OK).
- `tools/check-docs.sh` PASS (D1–D4).
- Evidence: `journal/2026-12-01/evidence/stack-up-wire.txt`.

## CVE Check
- Refactor không chạm namespace/syscall — chỉ move code + wire call tới Store
  API có sẵn. Watchlist unchanged (#8 host-side). CI cve-daily chạy trước merge.

=== SDDA REPORT — 2026-12-01 (Phiên 53) ===
Issue xử lý : #(mới mở) extract internal/stack + wire stack_up + stale roadmap
PR mở       : #(mới mở) feat/stack-up-wire — CI: chờ run
CVE check   : 0 CVE mới ảnh hưởng (refactor, không ns/syscall)
Escape test : go test ./... PASS toàn minictd; check-docs PASS
Host        : unchanged
Perf        : code MOVE (không thêm mới) — binary/rss không đổi
Daily-log   : journal/2026-12-01/daily-log.md (Phiên 53)
## Phiên 53b — merge (close-out)
- CI @ `6de3a93`: 8/8 check-runs `success`.
- SCR RETEST comment đăng (PR #277): stack 17 case + scheduler 2 new + cmd/sandbox refactor + full suite PASS.
- SIA AUDIT comment đăng: `audit:pass`, 3 low (stack_down no enum follow-up; stack.Up sync 120s; Ps API breaking internal only).
- PR #277: draft → ready (GraphQL) → squash merge `2853d30`.
- Issue #276 auto-close (completed, 2026-12-01T09:18:41Z).
- Branch `feat/stack-up-wire` deleted (HTTP 204).
- Remote chỉ còn `main` + owner KEEP. Local main synced `2853d30`.

Ngày mai    : M4 cluster chờ owner duyệt (design-only); GĐ5 Appliance OS chờ
              owner. Fallback: `ActionStackDown` enum + async stack.Up nếu
              cần cron dọn stack / stack lớn.
Trạng thái  : DAY PASS — PR #277 merged `2853d30`, #276 auto-closed, branch deleted
================================
