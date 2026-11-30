# Research — 2026-11-30 (Phiên 47, GĐ4 1b.e)

## Nguồn 1 — Firecracker vsock device API
- URL: https://github.com/firecracker-microvm/firecracker/blob/main/docs/api_requests.md
- Tóm tắt: PUT /vsocks/{id} với `{guest_cid, guest_port, host_port}` cấu hình vsock device
  cho microVM. Guest CID (Context ID) phải duy nhất per VM (vd. 3, 4, 5...). Guest agent
  listens on `guest_port` (vd. 52). Host connects via `AF_VSOCK` socket.
- Áp dụng: api.go thêm `Vsock(ctx, id, guestCID, guestPort)` method. Backend tạo vsock
  device khi boot microVM — guest agent (PID 1) listens on port 52, daemon connects to
  exec/pty/files.

## Nguồn 2 — Firecracker instance-info GET
- URL: https://github.com/firecracker-microvm/firecracker/blob/main/docs/api_requests.md
- Tóm tắt: GET / trả về `InstanceInfo` JSON: `{state, vcpu_count, mem_size_mib}`. State:
  "Not started", "Running", "Paused". Dùng cho health check sau InstanceStart.
- Áp dụng: api.go thêm `InstanceInfo(ctx)` trả về state. Backend poll sau StartInstance
  đến khi state="Running" (timeout 10s).

## Nguồn 3 — Firecracker boot sequence (full)
- URL: https://raw.githubusercontent.com/firecracker-microvm/firecracker/main/docs/getting-started.md
- Tóm tắt: thứ tự PUT chính xác cho boot:
  1. PUT /boot-source (kernel + boot_args)
  2. PUT /drives/rootfs (ext4 image path)
  3. PUT /machine-config (vcpu, mem)
  4. PUT /network-interfaces/{id} (TAP device) — optional
  5. PUT /vsocks/{id} (guest CID + port) — optional, for guest agent
  6. PUT /logger (unix socket for serial console)
  7. PUT /actions {action_type: "InstanceStart"}
- Thứ tự MATTERS: boot-source trước drives, drives trước machine-config, tất cả trước
  InstanceStart. PUT sai thứ tự → 400 Bad Request.
- Áp dụng: backend.Run thực hiện đúng thứ tự này. Test mock unix socket verify thứ tự.

## Nguồn 4 — Firecracker shutdown (CtrlAltDel vs InstanceHalt)
- URL: https://github.com/firecracker-microvm/firecracker/blob/main/docs/api_requests.md
- Tóm tắt:
  - `CtrlAltDel` action: gửi keyboard interrupt → guest OS graceful shutdown (init
    nhận SIGINT → cleanup → poweroff). Recommended.
  - `InstanceHalt` action: dừng VMM ngay lập tức (như power button). Guest không có
    cơ hội cleanup. Chỉ dùng khi CtrlAltDel không phản hồi.
- Áp dụng: backend.Stop gửi CtrlAltDel đầu tiên (graceful), đợi 5s, nếu process vẫn
  sống → SIGKILL (force). Giống pattern minict Stop (TERM → KILL grace).

## Nguồn 5 — Go unix socket HTTP client (pattern reuse)
- URL: Go stdlib net/http + net.DialContext (existing api.go)
- Tóm tắt: api.go đã dùng `http.Transport.DialContext` để dial unix socket. Pattern
  hoạt động cho cả mock (test unix socket) và thật (Firecracker API socket). Test tạo
  `net.Listen("unix", sock)` + `http.Serve(lis, mux)` → mock API server.
- Áp dụng: api_test.go mở rộng: mock server xử lý tất cả endpoints (boot-source,
  drives, machine-config, network, vsock, actions, logger, instance-info GET). Test
  verify request method + path + body fields.

## Nguồn 6 — Cleanup process leak trong e2e suite (#234, Phiên 51)
- URL: procps pgrep(1)/pkill(1); precedent trong repo: comment "measured leak: 1
  ocireg per suite run" (RPID, Phiên 16), catch-all issue #91, daemon3/4 (MD35/36).
- Tóm tắt: process con spawn trong command-substitution subshell không truyền biến
  về scope trap ⇒ kill theo PID là vô hiệu; pattern argv per-run-unique (mktemp -d)
  là cách duy nhất deterministic. `pkill -f -- PATTERN` match full argv; `--` chặn
  pattern bắt đầu bằng `-`. Daemon chết trước trap ⇒ mọi API-remove của instance
  thuộc daemon đó vô hiệu — phải kill argv-side.
- Áp dụng: stub state-dir `$WORK/s6-state` là per-run unique ⇒ pkill theo đó;
  assert cuối trap bằng pgrep + exit 1 để assert không vacuous.

## Nguồn 7 — Wake negative control: tại sao phải kill webproxy (#99, Phiên 51)
- URL: in-repo — minictd/internal/minict/routes.go (Wake = dialTimeout TCP 1s),
  store.go spawnProxies (argv --root/--sock/--port), tests Go TestWakePortStates;
  SIA PR #98 finding #2.
- Tóm tắt: readiness kiểu TCP-dial (k8s tcpSocket probe pattern) chỉ thấy listener
  host-side, không phân biệt "payload serve" vs "webproxy giữ port" ⇒ với instance
  running, host port LUÔN ready — không có trạng thái tối tự nhiên cho e2e. Cách
  deterministic duy nhất: kill listener (webproxy) theo argv pattern, khi đó dial
  refuse tức thì (không phụ thuộc timeout/race). Chọn kill argv-side thay vì
  "đợi chưa ready" (flaky class) hay listener giả (nc -l sẽ cho True — sai hướng).
- Áp dụng: MD25b 2 pha (True guard + False control) với `.get` default khác nhau
  ở mỗi pha để chống map-thiếu-key; pkill trailing anchor tận dụng --port là arg cuối.

## Nguồn 8 — network mode none|egress + policy design (#221, Phiên 51c)
- URL: pasta(1) bản pin (conf.c fwd_rule_parse — default "auto", cú pháp
  [ADDR/]PORTS, keyword none/auto — đã đo 11-27 #220); OpenAI E2B agent-sandbox
  egress-proxy pattern + podman rootless netavark/pasta wiring (2 nguồn ngoài).
- Tóm tắt: pasta giải quyết egress all-or-nothing (IP-level, không domain-level);
  allowlist domain chỉ làm được ở userspace (HTTP CONNECT proxy) hoặc packet-level
  trong userns-netns (nftables — rủi ro kernel/AppArmor userns cần đo). Owner issue
  #221 chọn đúng 2 hướng này để so sánh. Route-assert trong sandbox không có cách
  chạy-mọi-nơi: /proc EPERM warn-only (5.10) + AF_NETLINK bị seccomp chặn ⇒ assert
  host-side (pasta-pid + spawnPasta readiness) là deterministic duy nhất.
- Áp dụng: networkPlan (D88) + MD74/MD75 + network-policy.md (design chờ duyệt).
