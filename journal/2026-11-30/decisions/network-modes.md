# D88 — #221 Phần 1: network mode none|egress (spec.network) (Phiên 51c)

## Bối cảnh

Owner (#221): instance chỉ ra Internet khi khai `pasta_ports` (pasta chỉ gắn khi có
port) — người dùng phải khai port giả để có egress. Cần bật/tắt Internet RÕ RÀNG.

## Thiết kế chọn

`RunSpec.Network` (field contract sẵn có nhưng TRƯỚC ĐÂY bị ignore với note):
- `"none"` — loopback-only (D17) tường minh. + `pasta_ports` khai thêm = CONFLICT,
  fail-closed 4xx (pasta không làm được inbound-only) — không im lặng bỏ qua.
- `"egress"` — gắn pasta LUÔN, không cần port: Internet + DNS với đúng default
  fail-closed của #220 (`pastaArgs` 0 fwds render `-t none -u none -T none -U none
  --no-map-gw`). Muốn cả inbound khai thêm `pasta_ports` (hai khai báo độc lập).
- `""` — legacy: pasta iff `pasta_ports` (spec/template cũ giữ nguyên hành vi).
- Giá trị khác ("host", "bridge"…) — fail-closed 400 `ErrInvalidSpec` (mapErr):
  docker-parity strings chưa bao giờ được honor, im lặng nhận = config vô nghĩa.
- Điểm gắn: `networkPlan()` resolve TRƯỚC mọi state/dir churn ở cả Run và Start
  (Start re-validate — spec có thể ghi bởi daemon cũ). Resolver bake (D42) chuyển
  gate `len(fwds)>0` → `attach` (egress cần DNS dù 0 port). `attach` nếu pasta chết
  vẫn fail-closed R4 (D34, không đổi).
- spec.json mang field sẵn; NHƯNG carry-over sang `template:<n>` phải LÀM TƯỜNG
  MINH theo pattern D59 (seccomp posture): template-runtime kế thừa Network từ
  tspec khi request không khai (request wins) — đo được trên CI: không có carry-over
  ⇒ template saved với egress boot loopback-only (MD75 đỏ "template lost
  network=egress" trên runner). Stack: +1 field + validateNetworkStack mirror.
- Inspect: `HostConfig.NetworkMode` + `NetworkSettings.Ports` (docker shape,
  HostIp 127.0.0.1/0.0.0.0 theo #220) — display-only từ spec.json.

## Đo được trong phiên (sai lầm đã sửa — bỏ vào evidence)

Route-check TRONG sandbox qua `/proc/net/route` là env-dependent: dev 5.10 mount
/proc EPERM warn-only (README limitation), còn `ip route` chết vì seccomp blocklist
chặn AF_NETLINK (D11, by design). Đổi sang assert HOST-SIDE: file `pasta-pid` chỉ
ghi khi spawnPasta attach thành công — readiness loop của nó verify default route
trong ns qua /proc/<pid>/net/route HOST-side (chạy mọi nơi). Run 2xx ở egress tự nó
là bằng chứng route (spawnPasta fail-closed D34).

## Kiểm chứng

- MD74 (mọi nơi): unknown 4xx + none+ports conflict 4xx + none boots KHÔNG pasta
  (không pasta-pid) + template mang none. PASS dev.
- MD75 (env-gated tun như MD47-49): egress 0-port boots (Run 2xx = route proof) +
  pasta-pid tồn tại + resolv.conf bake + template mang egress. SKIP dev (no tun),
  CI runner chạy thật.
- Mutant-NET (networkPlan accept-all): MD74 đỏ "unknown network accepted" — bắt
  được. Revert → xanh.
- Suite PASS=69 SKIP=10 FAIL=0; go test ./... 5 packages PASS; perf-check PASS
  2.42/1244/2.05 (cold path không đổi — pasta attach out-of-band).

## Hai phép thử (manifest §3)

1. **Có thật?** Không có mode rõ ràng trước đó — đo được: pasta chỉ gắn khi có port
   (spawn site gate `len(fwds)>0`), egress bắt buộc khai port giả; mutant-NET đỏ
   chứng minh validation sống.
2. **Bỏ được?** Revert = spec.network quay lại ignore-note (docker-parity legacy);
   0 đụng C shim; contract thêm 2 field optional (PortBinding, NetworkMode) không
   phá caller cũ.
