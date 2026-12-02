# Daily Log — 2026-12-02

## Phiên 54 — SDDA — document scheduler HTTP API + HTTP handler test

### Sync
- Env reset giữa lượt → re-clone main `c5feb05` (Phiên 53 kết) + tải Go 1.23.4.
  Hôm nay 2026-12-02 (ngày mới) → `journal/2026-12-02/`.
- 0 PR mở; 2 issue mở: #8 (CVE p2), #279 (flake p3, needs-repro — em mở Phiên 53).
- GĐ4 XONG, Track M xong (M4 chờ owner), scheduler built-in xong (Phiên 52–53).
- Hướng xa (Desktop GUI/arm64/K3s) đều chờ owner / blocked.
- Phát hiện gap: `minictd/docs/API.md` **không document scheduler endpoints**
  (6 endpoints + Schedule struct + 4 actions hoàn toàn thiếu). API là stable
  seam → gap docs thật. Phiên 52 scheduler_test.go chỉ test struct methods,
  chưa test HTTP handlers.

### Issue xử lý
- #(mới mở) `docs(scheduler): document built-in scheduler HTTP API + HTTP
  handler test coverage` — D91.

### Development
- Nhánh: `docs/scheduler-api`
- **Docs** `minictd/docs/API.md`: +7 dòng table (scheduler endpoints) +
  section "## Schedules (built-in cron scheduler)" (Schedule JSON struct,
  4 actions run/stop/remove/stack_up, PATCH semantics, cron format, curl).
- **Test** `minictd/internal/server/scheduler_http_test.go` (mới, 2 case):
  TestSchedulesHTTPHandlers (full lifecycle POST/GET/PATCH/POST-run/DELETE
  + recordRun LastError/RunCount verify + invalid cron 400) +
  TestSchedulesHTTPSchedulerDisabled (scheduler==nil degrade sạch).
  Trigger dùng action=stack_up + missing file → deterministic, không Store.

### Validation
- `go build ./...` OK; `go vet ./...` OK; `gofmt -l` sạch.
- `go test ./internal/server/ -run TestSchedulesHTTP` → 2/2 PASS.
- `go test ./...` toàn minictd PASS.
- `tools/check-docs.sh` PASS (D1–D4).
- Evidence: `journal/2026-12-02/evidence/scheduler-api-docs.txt`.

### CVE Check
- Docs + test không chạm namespace/syscall (httptest + stack.Parse fail-closed).
  Watchlist unchanged (#8 host-side). CI cve-daily chạy trước merge.

=== SDDA REPORT — 2026-12-02 (Phiên 54) ===
Issue xử lý : #(mới mở) document scheduler API + HTTP handler test
PR mở       : #(mới mở) docs/scheduler-api — CI: chờ run
CVE check   : 0 CVE mới ảnh hưởng (docs+test, không ns/syscall)
Escape test : go test ./... PASS toàn minictd; check-docs PASS
Host        : unchanged
Perf        : docs + test only — binary/rss không đổi
Daily-log   : journal/2026-12-02/daily-log.md
Ngày mai    : #279 flake root-cause (cần CI log case tên); M4/GĐ5 chờ owner.
Trạng thái  : DAY PARTIAL — code xong, push + PR mở, chờ CI/SCR/SIA/merge
================================
