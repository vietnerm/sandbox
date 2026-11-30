# D86 — #234: md-stub leak fix = pkill theo state-dir stub + assert cuối suite (Phiên 51)

## Bối cảnh

SIA audit PR #232 (#234, low) + quan sát SCR: sau `make test-minictd` (rc=0) còn sống
2 process `md-stub` ("sleep 600") mỗi run. Đo lại trên dev 5.10.134: **6 process** sau
3 runs — leak tái hiện 100%.

## Root cause đo được (khác giả thuyết gốc của issue)

Vòng API-remove trong EXIT trap **đã có** tên `md-stub` trong list (`for n in ... md-stub ...`),
nhưng vô hiệu vì **daemon stub (dp6) bị `kill` ngay trong case MD66** — khi trap chạy,
không còn daemon nào nhận `POST /v1/sandboxes/md-stub/remove`. Catch-all
`pkill -f -- "$STATE"` không khớp argv stub: state-dir của stub là `$WORK/s6-state`
(không phải `$STATE`). Kết hợp 2 điều kiện ⇒ payload sống sót mọi run.

## Giải pháp chọn

1. `pkill -TERM -f -- "$WORK/s6-state"` (TERM) + bản KILL sau `sleep 0.3` — cùng class
   với các pkill pattern per-run-unique sẵn có (RPID/Phiên 16, daemon3/4, ovl, pasta).
   Chọn pattern state-dir thay vì tên "md-stub" để per-run unique (mktemp -d), không
   đụng process trùng tên ngoài suite.
2. Assert cuối trap: `pgrep -f -- "minict .*md-stub"` tìm thấy → `exit 1` (override rc
   suite). Đặt TRONG trap sau các kill vì assert phải xác minh chính cleanup; `exit 1`
   trong EXIT trap đổi rc shell — anti-vacuous tự nhiên: xoá dòng pkill ⇒ assert đỏ
   ngay run kế (đã đo: mutant rc=2).

## Hai phép thử (manifest §3)

1. **Có thật?** Leak đo được 6/6 process, tái hiện mỗi run; mutant tắt pkill → assert
   đỏ rc=2 → assert không vacuous.
2. **Bỏ được?** Chore thuần test-hygiene, không đụng daemon/runtime; xoá 2 dòng pkill +
   assert → hành vi như trước (#234 tái mở). Không có dependency khác vào pattern.

## Lưu ý quy trình (sự cố trong phiên, đã xử lý)

Edit tool chỉnh cleanup đã **expand TAB thật duy nhất của file** (format `stat -c
"%F\t%s\t%Y\t%a"` của LIST md71 — D83 yêu cầu REAL TAB vì busybox stat không interpret
`\t`) thành space → MD71 đỏ 4 runs. Sửa bằng python bytes (không dùng editor cho file
chứa TAB), diff cuối thuần cộng `+20/-0`. Bài học: file chứa TAB thật phải sửa bằng
python/sed bytes, không qua editor round-trip; đã ghi evidence.
