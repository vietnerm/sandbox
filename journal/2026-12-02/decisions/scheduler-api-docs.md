# D91 — Document scheduler HTTP API + HTTP handler test coverage

> **Ngày:** 2026-12-02 · **Phiên:** 54 · **Nhánh:** `docs/scheduler-api`
> **Liên quan:** Phiên 52 (#274, D89) scheduler UI sync; Phiên 53 (#277, D90) stack_up wire

## Vấn đề

Phiên 52–53 land built-in scheduler (6 endpoints + Schedule struct + 4 actions)
nhưng `minictd/docs/API.md` **không document scheduler endpoints** — API.md
chỉ cover 14 Runtime ops + templates/backups/wake. Scheduler endpoints
(`GET/POST /v1/schedules`, `GET /health`, `GET/PATCH/DELETE /v1/schedules/{id}`,
`POST /v1/schedules/{id}/run`) + Schedule struct + actions (run/stop/remove/
stack_up) + PATCH semantics hoàn toàn thiếu. API là "stable seam" per contract
package philosophy → gap docs thật.

Hơn nữa Phiên 52 `scheduler_test.go` chỉ test `Scheduler` struct methods
(Create/Update/Trigger/cron) — **chưa test HTTP handlers**
(`handleSchedulesCreate/Health/Update/Trigger/List/Delete`) ở tầng httptest.

## Quyết định

**Document scheduler API đầy đủ trong API.md + thêm HTTP handler test.**

### Docs — `minictd/docs/API.md`
- +7 dòng table (ListSchedules/CreateSchedule/ScheduleHealth/GetSchedule/
  UpdateSchedule/TriggerSchedule/DeleteSchedule) với endpoint + In + Out/errors.
- +section "## Schedules (built-in cron scheduler, Phiên 52–53)": Schedule
  JSON struct (đầy đủ field + note read-only status), 4 actions (run recreate
  semantics, stop, remove, stack_up → stack.Parse+stack.Up D90), PATCH
  semantics (non-zero overwrites; enabled luôn từ body; cron re-validate),
  cron format (5-field Vixie subset, no ranges/aliases), curl examples
  (list/create/patch/run/delete).

### Test — `minictd/internal/server/scheduler_http_test.go` (mới, 2 case)
- `TestSchedulesHTTPHandlers`: walk full lifecycle HTTP — POST create → GET
  health (running/1) → GET list (1) → PATCH toggle disabled → POST /run
  (trigger) → GET single (recordRun stamp LastError+RunCount=1) → PATCH
  invalid cron (400) → POST create invalid cron (400) → DELETE (204) →
  GET list (0) → DELETE again (404). Trigger dùng action=stack_up +
  missing stack_file → stack.Parse fail deterministic (không Store call).
- `TestSchedulesHTTPSchedulerDisabled`: scheduler==nil → list trả empty
  array, health trả "disabled" (degrade sạch).
- Auth off (token="") → không cần Bearer header. `srv.scheduler = sc` trực
  tiếp (không Start() → không ticker goroutine trong test).

## Trade-off

- **Docs-only + test**: không chạm runtime/code (chỉ API.md + test mới).
  §1 Bước 5 "1 test mới" thoả qua `scheduler_http_test.go` (2 case, chạy
  `make test-minictd`).
- **Trigger test dùng stack_up missing-file** (không action=run/store.Stop):
  tránh phụ thuộc hành vi store.Stop trên missing instance (ErrNotFound?
  idempotent?). Deterministic trên mọi host, không tạo sandbox thật.
- **PATCH enabled-from-body** đã ghi rõ trong docs (D89) — test verify
  toggle false hoạt động (PATCH `{"enabled":false}` → upd.Enabled==false).

## Hai phép thử manifest §3
1. **"Thêm API docs + HTTP test, minict/minictd còn nhẹ không?"** → Có. Docs
   chỉ Markdown (0 code runtime). Test mới ~140 dòng Go (httptest, không dep).
   Binary/rss không đổi.
2. **"Bỏ docs đi, core còn hữu dụng?"** → Có. Scheduler chạy qua code + UI
   (đã có Phiên 52–53). Docs là tham chiếu cho người tích hợp ngoài; core
   không phụ thuộc docs.

## Kiểm chứng
- `go build ./...` OK; `go vet ./...` OK; `gofmt -l` sạch.
- `go test ./internal/server/ -run TestSchedulesHTTP` → 2/2 PASS.
- `go test ./...` toàn minictd → tất cả package PASS.
- `tools/check-docs.sh`: PASS (D1–D4).
- Evidence: `journal/2026-12-02/evidence/scheduler-api-docs.txt`.

## Ghi nhận môi trường
- Env reset giữa lượt → re-clone main `c5feb05` (Phiên 53) + tải Go 1.23.4.
- Hôm nay 2026-12-02 (ngày mới) → `journal/2026-12-02/`.
- CVE check: docs + test không chạm namespace/syscall (test chỉ httptest +
  stack.Parse fail-closed). CI cve-daily chạy trước merge.
