# Research — 2026-12-01 (Phiên 52)

## Chủ đề: sync console Schedules UI với built-in scheduler + toggle/run-now

Issue: console UI `schedules.tsx` lệch backend `scheduler.go` (xem
`decisions/scheduler-ui-sync.md` D89). Research xoay quanh pattern cron
scheduler built-in (Go stdlib) + REST contract cho toggle/run-now, đối chiếu
với các scheduler phổ biến.

### Nguồn 1 — robfig/cron (Go cron library de-facto)
- Link: https://github.com/robfig/cron
- Tóm tắt: thư viện Go phổ biến nhất cho cron; hỗ trợ cả 5-field chuẩn Vixie
  và cú pháp mở rộng (`@hourly`, `1-5`, `*/15`, descriptors). Parser tách
  field, mỗi field accept `*`, `*/N`, comma-list, range. Match theo
  minute/hour/day/month/weekday.
- Áp dụng minict: `scheduler.go` đã chọn **phiên bản rút gọn stdlib**
  (5-field, `*`/`*/N`/comma/number — không range, không `@alias`). Đủ cho
  preset (every-5min, hourly, daily, weekly) + nhập tay; tránh thêm phụ thuộc
  (manifest §3 "không phát minh lại" nhưng cũng "không thêm phụ thuộc" —
  stdlib đủ). Trade-off: UI phải hướng dẫn cú pháp (preset + human desc) vì
  không có descriptor thân thiện. Đã thêm `cronHuman()` tiếng Việt cho 4
  pattern phổ biến.
- Bài học: toggle enable + run-now không có tương đương trực tiếp trong
  robfig/cron (library chỉ fire theo lịch); đây là layer quản lý riêng — đặt
  ở Scheduler (Update/Trigger) thay vì parser.

### Nguồn 2 — Kubernetes CronJob API (pattern REST cho cron management)
- Link: https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/
  · https://kubernetes.io/docs/reference/generated/kubernetes-api/v1.31/#cronjob-v1-batch
- Tóm tắt: CronJob có `spec.schedule` (cron 5-field), `spec.suspend` (bool —
  toggle tạm dừng), `status.lastScheduleTime`, `status.lastSuccessfulTime`,
  và `spec.concurrencyPolicy`. Trigger thủ công = tạo Job từ CronJob
  (`kubectl alpha cronjob create job`). Patch `suspend` qua API để toggle.
- Áp dụng minict: contract REST tương đồng — `PATCH /v1/schedules/{id}`
  toggle `enabled` (≈ K8s `suspend` đảo ngược), `POST /v1/schedules/{id}/run`
  trigger (≈ tạo Job thủ công). `last_run`/`next_run`/`last_error`/`run_count`
  ≈ K8s status fields. Không lấy `concurrencyPolicy` (scheduler gọi Store
  Stop+Remove trước Run cho action=run → recreate, không chạy song song);
  ghi rõ trong comment.
- Trade-off: K8s lưu status riêng (`.status`), minict gộp vào cùng `Schedule`
  struct (đơn giản hơn, JSON 1 cấp, đủ cho quy mô hiện tại). Nếu sau cần history
  dài → tách `ScheduleStatus` + log file (chưa cần).

### Kết luận
- Built-in stdlib 5-field cron là đủ; không cần phụ thuộc ngoài.
- REST pattern PATCH-suspend + POST-trigger hợp chuẩn (K8s tương tự); UI
  toggle + run-now là UX trực tiếp của 2 endpoint đó.
- `last_error`/`run_count` trên cùng struct → UI hiện trạng thái lần fire
  cuối mà không cần bảng history riêng (v1 đủ).
