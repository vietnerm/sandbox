# D87 — #99: MD25b wake negative control — kill webproxy để có port tối deterministic (Phiên 51)

## Bối cảnh

SIA PR #98 finding #2 (low): mutant m3 (Wake bỏ dial, luôn trả true) chỉ bị Go unit
`TestWakePortStates` (port tối) bắt; MD25 assert trên port mà webproxy GIỮ nên luôn
ready — m3 không thể đỏ ở tầng e2e. Issue đề xuất thêm e2e khi "webproxy chưa ready
hoặc port không serve", với điều kiện phải deterministic không flaky.

## Vấn đề thiết kế đo được

Wake = TCP dial 127.0.0.1:<port> (1s). Trên host, port đó luôn có listener khi
instance running (webproxy binds ngay khi Run/Start, không phụ thuộc payload có
serve hay không) ⇒ KHÔNG có trạng thái tối tự nhiên để e2e đo được. Cách duy nhất
deterministic: **tự tay tắt listener** — kill webproxy của instance, khi đó dial bị
refuse ngay (không race thời gian, khác kiểu "đợi chưa ready" dễ flaky).

## Giải pháp chọn — MD25b (case tự chứa, 2 pha chống-vacuous)

1. Instance riêng `md-wake-dark` (webport=$WEB_PORT_T, payload sleep — wake True
   không cần payload serve vì webproxy bind listener host-side ngay khi Run).
   Tái dùng $WEB_PORT_T SAU khi MD25 đã remove md-t ⇒ gate S6 collision ngầm xác
   nhận port đã freed.
2. Pha 1 (True, default False trong `.get`): chặn mutant đối xứng "wake luôn false"
   (mutant đó cũng sẽ đỏ MD25 cũ, nhưng giữ tại chỗ để 2 pha đều tự đứng).
3. Pha 2: `pkill -TERM/-KILL -f -- "webproxy.py .*--port $WEB_PORT_T$"` — `--port`
   là argv CUỐI của webproxy (spawnProxies dựng --root/--sock/--port theo thứ tự)
   ⇒ trailing anchor không match port khác, không match sock path, không đụng
   payload shim. Kill xong port tối ⇒ wake 200 + ports[port]==False (default True
   trong `.get` — key phải tồn tại và đúng giá trị False, chống map thiếu key).
4. Remove + wake 404 (hygiene, khớp pattern MD25).

## Kiểm chứng (evidence/wake-negative-control.txt)

- Code thật: suite xanh PASS=68 SKIP=9 FAIL=0 (make path + standalone path).
- Mutant m3 (Wake luôn true, vá routes.go): MD25b **FAIL** — bắt được; MD25 PASS —
  xác nhận đúng claim issue. make test-minictd còn cho biết unit
  TestWakePortStates chặn mutant trước cả suite (routes_test.go:226) — giữ unit
  làm chốt chính, e2e là negative control như issue đề nghị.

## Hai phép thử (manifest §3)

1. **Có thật?** Mutant m3 đỏ qua MD25b (e2e) — đo được trong evidence §2; revert → xanh.
2. **Bỏ được?** Xoá case MD25b + 1 tên trong cleanup list → suite như main; không đụng
   daemon/runtime/contract (chỉ tests/).

## Phạm vi

tests/test_minictd.sh (+33/-1: case mới + tên trong API-remove hygiene loop #234-lesson).
Chỉ thêm 1 case e2e, không sửa Wake/daemon — đúng đề xuất "giữ unit làm chốt chính".
