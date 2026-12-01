# D89 — Built-in scheduler: console UI sync + toggle/run-now

> **Ngày:** 2026-12-01 · **Phiên:** 52 · **Nhánh:** `feat/scheduler-ui-sync`
> **Liên quan:** issue #269 v2 (commit `9788a6b` — built-in scheduler thay proxy M9M)

## Vấn đề

Commit `9788a6b` thay proxy M9M bằng **built-in scheduler** trong daemon
(`scheduler.go`): cron 5-field stdlib, `Schedule` struct có `Action`
(run/stop/remove/stack_up) + `Image`/`Cmd`/`sandbox_name`/`stack_file`,
handlers dùng `s.scheduler` (không proxy). Nhưng **console UI
`schedules.tsx` vẫn là code thời M9M proxy** — chưa sync:

- Header/comment vẫn nói "M9M Scheduler", "manage M9M workflow schedules
  via daemon proxy".
- Bắt lỗi "M9M not configured (set --m9m-url on daemon)" — flag `--m9m-url`
  đã bị xoá; scheduler built-in luôn chạy.
- `Schedule` interface UI có field `workflow`/`interval` — backend không có.
- Thiếu field backend: `action`, `image`, `cmd`, `sandbox_name`, `stack_file`.
- Form tạo chỉ gửi `name`/`cron`/`workflow`/`enabled` → schedule tạo ra
  không có action, không bao giờ fire.
- Không có toggle enable/disable; không có "Run Now".

## Quyết định

**Sync toàn bộ UI với backend + thêm 2 operation còn thiếu (toggle +
run-now) thay vì revert UI về proxy.** Lý do: built-in scheduler là hướng
đúng (manifest §3 "core nhỏ" — Go stdlib, không phụ thuộc ngoài), việc thiếu
chỉ là UI chưa theo kịp code.

### Backend (`scheduler.go` + `m9m_proxy.go` + `server.go`)
1. Thêm field `Schedule`: `Backend` (omitempty, GĐ4), `Network` (omitempty,
   #221), `LastError` (error text của lần fire cuối, "" = OK), `RunCount`
   (số lần fire).
2. `Scheduler.Update(id, patch)` — PATCH phần: non-zero string field ghi đè;
   `Enabled` luôn lấy từ patch (vì bool zero-value mơ hồ khi toggle off);
   cron re-validate + tính lại `NextRun`.
3. `Scheduler.Trigger(id)` — fire `fireAction` ngay (bỏ qua cron + Enabled),
   `recordRun` ghi `LastRun`/`NextRun`/`LastError`/`RunCount`.
4. Refactor `fireAction` → trả `error` (trước là void + log); `tick` + `Trigger`
   đều gọi `recordRun` sau fire → mọi lần fire (cron hay manual) đều có metadata
   nhất quán. `fireAction` truyền `Backend`/`Network` vào `RunSpec`.
5. Routes: `PATCH /v1/schedules/{id}` (`handleSchedulesUpdate`),
   `POST /v1/schedules/{id}/run` (`handleSchedulesTrigger`).

### Frontend (`schedules.tsx` — rewrite)
- Bỏ **mọi** reference M9M → "Built-in cron scheduler — no external process".
- `Schedule` interface match backend (`action`, `image`, `cmd`,
  `sandbox_name`, `stack_file`, `backend`, `network`, `last_run`, `next_run`,
  `last_error`, `run_count`, `created`).
- Form tạo: `name` + `cron` (4 preset + human-readable desc tiếng Việt) +
  action selector (Segmented: Run/Stop/Remove/Stack) + field điều kiện theo
  action (run: image+sandbox+cmd+backend+network; stop/remove: sandbox;
  stack_up: stack file) + validate client-side (thiếu field bắt buộc → toast).
- Card: action badge (màu theo action), target, cron + human desc, next/last
  run, run_count, `last_error` (nếu có, AlertTriangle), toggle on/off (PATCH),
  "Run" now (POST /run, spinner khi in-flight), Delete.
- Health: "Built-in scheduler: running (N schedules)" — không còn "M9M not
  configured".
- `busyId` ngăn double-click toggle/run; `max-h-[28rem] overflow-y-auto` cho
  danh sách dài.

### Test (`scheduler_test.go` — mới, 10 case)
- `TestCronValid` (10 expression), `TestCronMatch` (hourly + */15),
  `TestNextCronTime` (12:30 → 13:00).
- `TestSchedulerCreateListDelete`, `TestSchedulerCreateInvalidCron`
  (mutant: bỏ `cronValid` → đỏ), `TestSchedulerUpdateToggle` (disable +
  đổi cron → NextRun tính lại), `TestSchedulerUpdateInvalidCron` (mutant),
  `TestSchedulerUpdateNotFound`.
- `TestSchedulerTriggerNotFound`, `TestSchedulerTriggerStackUp`
  (stack_up → "not yet implemented", RunCount=1, LastError set),
  `TestSchedulerTriggerRunMissingFields` (run thiếu image → error, RunCount=1).
- Trigger test dùng path trả error **trước** khi chạm Store (stack_up +
  empty-image) → deterministic, không tạo sandbox thật, không phụ thuộc môi
  trường.

## Trade-off

- **PATCH `Enabled` luôn lấy từ body** (không phải merge-on-absent): client
  phải luôn gửi `enabled` trong PATCH. UI luôn gửi → OK; client ngoài dùng
  `*bool` nếu muốn "không đổi". Đánh đổi: đơn giản hoá contract, tránh
  pointer-bool phức tạp cho v1.
- **Không clear field về "" qua PATCH** (non-zero guard): muốn clear → delete
  + recreate. Hiếm gặp cho schedule; giữ code đơn giản.
- **`stack_up` vẫn "not yet implemented"** trong daemon — giữ y nguyên từ
  `9788a6b`; UI vẫn cho tạo schedule stack_up (recordRun ghi error), để sau
  wire vào `sandbox stack up`. Không giấu lỗi.
- **Cron 5-field, không support named alias** (`@hourly`, ranges `1-5`, step
  trong day-of-week). Giữ phạm vi stdlib, đủ cho use case hiện tại (preset
  + thủ công). Mở rộng sau nếu cần.

## Hai phép thử manifest §3
1. **"Thêm sync UI + toggle/run-now, minict/minictd còn nhẹ không?"** → Có.
   Scheduler built-in Go stdlib; thêm ~110 dòng (Update/Trigger/recordRun +
   handlers). UI là console build riêng (static export, daemon RSS không đổi).
   `go build ./...` + `go test ./...` PASS; perf không chạm runtime sandbox
   (scheduler only), cold_start/rss/disk không đổi.
2. **"Bỏ sync UI đi, core còn hữu dụng không?"** → Có. Scheduler chạy qua
   API/CLI (`curl PATCH /v1/schedules/{id}`, `curl -X POST .../run`) không cần
   UI. Core daemon không phụ thuộc UI; UI là tiện ích.

## Kiểm chứng
- `go build ./...` OK; `go vet ./...` OK; `gofmt -l` sạch.
- `go test ./internal/server/ -run 'TestCron|TestScheduler'` → 10/10 PASS.
- `go test ./...` toàn minictd → tất cả package PASS.
- `console`: `tsc --noEmit` exit 0; `next build` "Compiled successfully",
  3 static pages.
- `tools/check-docs.sh`: PASS (D1–D4).
- Evidence: `journal/2026-12-01/evidence/scheduler-ui-sync.txt`.

## Ghi nhận môi trường
- Env sandbox bị reset giữa lượt → `/home/z/sandbox` + Go portable mất; re-clone
  + tải lại Go 1.23.4, re-apply toàn bộ thay đổi (base @ `9788a6b` giống hệt).
  Owner cấp PAT → push + mở issue/PR qua REST API.
- CVE check (Bước 6): scheduler không chạm namespace/syscall, chỉ gọi Store
  API có sẵn; `tools/cve-check.py` chạy trước merge (CI cve-daily).
