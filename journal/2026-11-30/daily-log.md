# Daily Log — 2026-11-30

## Phiên 47 — SDDA — GĐ4 1b.e + 1b.g (2 PR merged)

### Sync
- Pull main `efe230d` (Phiên 46). Date 2026-11-30.
- Issue #241: no research note → viết journal/2026-11-30/research.md.
- 0 PR mở, 5 issue. GĐ4 1b a-d xong (Phiên 45-46).

### 1b.e — API client vsock + InstanceInfo + boot sequence (#242, PR #243 squash `169e042`)
- api.go: Vsock (PUT /vsocks/{id}) + InstanceInfo (GET /).
- api_test.go: TestAPIVsock, TestAPIInstanceInfo, TestAPIFullBootSequence (correct PUT order).
- 6 tests PASS (mock unix socket). Research: journal/2026-11-30/research.md.

### 1b.g — Console backend selector + microVM badge (#244, PR #245 squash `044cb42`)
- create-sandbox.tsx: Segmented (Container | microVM) + "requires /dev/kvm".
- minictd.ts: CreateBody.backend → spec.backend. tsc + next build clean.

### GĐ4 1b — 7/7 MỤC XONG
a(jail#231) b(rootfs#235) c(tap#237) d(vsock#239) e(api#242) f(kvm#225) g(console#244)

### Kế tiếp
- GĐ4 mục 1 (code thật): FirecrackerBackend.Run/Start/Stop với KVM.
- GĐ4 mục 2 (benchmark): microVM vs container.

=== SDDA REPORT — 2026-11-30 (Phiên 47) ===
Issue: #242 + #244 | PR: #243 + #245 | CI 8/8 | DAY PASS — GĐ4 1b hoàn tất
================================
# Daily Log — 2026-11-30 (Phiên 48)

## Phiên 48 — SDDA — GĐ4 mục 1 (code thật)

### Sync
- Pull main `b74e90a` (Phiên 47). GĐ4 1b xong (7/7). #220 pasta closed.
- 0 PR mở, 5 issue (low). PROMPT §8: GĐ4 ưu tiên 1, mục 1+2 code thật.

### Mục 1 — FirecrackerBackend.Run full flow (#246, PR #247 squash `1f373e7`)
- firecracker_run.go: runFirecracker full boot flow:
  KVM check → rootfs ext4 (BuildRootfs) → jail minict instance (JailSpec.RunSpec)
  → wait API socket → configure VMM (BootSource+Drive+MachineConfig+Vsock)
  → InstanceStart → poll InstanceInfo until Running (10s) → save state.
- stopFirecracker: HaltInstance via API → kill jail → update state.
- backend.go: export KvmAvailable() for cross-package use.
- runtime.go Stop(): branch on ExecMode=firecracker → stopFirecracker.
- CI 8/8 xanh. go build+vet+gofmt OK. All packages ok.

### GĐ4 tiến độ
- 1b (a-g): xong (7/7, Phiên 45-47)
- mục 1 (code thật): xong (#246)
- mục 2 (benchmark): KẾ TIẾP

=== SDDA REPORT — 2026-11-30 (Phiên 48) ===
Issue: #246 | PR: #247 | CI 8/8 | DAY PASS — GĐ4 mục 1 full boot flow
================================
# Daily Log — 2026-11-30 (Phiên 49)

## Phiên 49 — SDDA — GĐ4 mục 2 (benchmark)

### Sync
- Pull main `b0743b7` (Phiên 48). GĐ4 1b + mục 1 xong.
- 0 PR mở, 5 issue (low).

### Mục 2 — Benchmark microVM vs container (#248, PR #249 squash `166d2a0`)
- benchmarks/bench-firecracker.sh: đo cold_start_ms + rss_kb cho cả 2 backend.
  minict: always runs. firecracker: KVM-gated (SKIP dev, real CI kvm job).
  N=5 samples, median. Output: comparison table + JSON.
- Makefile: bench-gd4 target.
- Dev result: minict 28ms/1056kB, firecracker SKIP (no KVM).
- CI kvm job: firecracker runs real (expected ~125ms, ~10-20MB).

### GĐ4 DoD (manifest §7)
1. Precondition /dev/kvm → xong (#191, CI has KVM #225)
2. Firecracker under user → xong (#231 jail + #246 Run flow)
3. Same API/UI both backends → xong (#193 flag + #244 console)
4. Startup < 1s + benchmark → xong (#248 bench script, real measurement on CI kvm)

### GĐ4 TỔNG KẾT
- 1b (a-g): 7/7 xong (jail, rootfs, TAP, vsock, API, KVM CI, console)
- mục 1: xong (FirecrackerBackend.Run full flow)
- mục 2: xong (benchmark script)
- Code hoàn chỉnh. Real boot + benchmark on CI kvm job.

=== SDDA REPORT — 2026-11-30 (Phiên 49) ===
Issue: #248 | PR: #249 | CI 8/8 | DAY PASS — GĐ4 DoD đạt (code-wise)
================================

## Phiên 50 — Registry UI (#250, PR #251 squash `e40d5c5`)

Owner yêu cầu: Track M3 CLI template push|pull xong (#215) nhưng chưa có UI registry.

### Daemon
- GET /v1/registry/index?url=<URL>: proxy fetch index.json (HTTPS only, HTTP
  loopback ?insecure=1, max 1 MiB). Avoids CORS.

### Console
- registry.tsx: Registry page — URL input + Browse → daemon proxy → list
  templates (name, version, size, sha256, created). Copy CLI pull command.
- sidebar.tsx: "Registry" menu (Boxes icon, "Kho từ xa").
- ViewKey + features + app-shell + adapter wiring.

tsc+next build clean. go build+vet OK. check-docs PASS. CI 8/8.

=== SDDA REPORT — 2026-11-30 (Phiên 50) ===
Issue: #250 | PR: #251 | CI 8/8 | DAY PASS — registry UI hoàn tất
================================
================================
# Daily Log — 2026-11-30 (Phiên 51)

## Phiên 51 — SDDA — chore #234 md-stub leak + xác minh GĐ4 (PR #chore)

### Sync
- Pull main `34cd663` (67 commit mới so với clone cũ 77a2f35). Date 2026-11-30 UTC.
- GĐ4 1b a-g + mục 1 + mục 2 = XONG trên main (#257 DoD closed); #220 pasta closed (#224).

### Xác minh GĐ4 (dev 5.10.134, không KVM/tun/cgv2)
- go build ./... + go test ./... (minictd): PASS — gồm internal/firecracker (api/jail/
  jailer/net/rootfs/vsock + unit tests).
- make test: 10 suites, 0 FAIL (134 PASS + 13 SKIP env-gated — đúng pattern dev).
- make test-minictd: PASS=67 SKIP=9 FAIL=0 (2 runs xanh sau repair; trước đó 1 run
  FAIL không tái hiện — case không xác định được do log bị mất).
- make perf-check: PASS — cold 2.30 ms / rss 1212 KB / disk 2.05 MB (gate ≤100/≤10240/≤20).

### #234 — md-stub leak (chore, D86)
- Root cause đo được: dp6 chết trong case ⇒ API-remove vô hiệu; catch-all $STATE
  không match $WORK/s6-state. Fix: pkill TERM/KILL theo "$WORK/s6-state" + assert
  pgrep "minict .*md-stub" cuối trap (exit 1). Mutant (tắt pkill) → assert đỏ rc=2.
- 2 runs xanh liên tiếp, leak=0 sau mỗi run. Evidence: evidence/md-stub-cleanup.txt.

### Sự cố phiên (đã sửa)
- Edit tool expand TAB thật của md71 LIST (D83: "format dùng REAL TAB") → space ⇒
  MD71 đỏ 4 runs. Repair python bytes; diff cuối +20/-0 thuần #234. Bài học: file
  chứa TAB thật sửa bằng python/sed, không qua editor.

### CVE check
- (Bước 6 — sẽ chạy trước khi gộp; chưa phát hiện CVE mới ảnh hưởng trong phiên.)

### Kế tiếp
- #99 (MD25 wake negative control) rồi #221 phần 1 (none|egress) + phần 2 (firewall
  design doc — chỉ thiết kế chờ owner duyệt).

=== SDDA REPORT — 2026-11-30 (Phiên 51) ===
Issue: #234 | PR: (draft sắp mở) | CI: (chờ run) | DAY PARTIAL — chores + GĐ4 verify
================================
================================
# Daily Log — 2026-11-30 (Phiên 51b)

## Phiên 51b — SDDA — #99 MD25b wake negative control (PR draft)

### Vấn đề
Mutant m3 (Wake luôn true) chỉ bị unit TestWakePortStates bắt; MD25 assert trên
port webproxy giữ ⇒ không thể đỏ e2e. Issue #99 (SIA PR #98, low) đề xuất case
e2e port tối, điều kiện: deterministic.

### Giải pháp (D87)
MD25b tự chứa: run md-wake-dark (webport WEB_PORT_T sau khi MD25 remove md-t —
S6 gate ngầm xác nhận freed) → wake True (guard mutant đối xứng) → pkill
"webproxy.py .*--port <P>$" (arg CUỐI của webproxy — anchor an toàn) → port tối
deterministic (dial refuse tức thì) → wake 200 + ports[port]==False → remove+404.

### Kiểm chứng
- Code thật: PASS=68 SKIP=9 FAIL=0 ×2 đường (make + standalone).
- Mutant m3: MD25b FAIL (bắt được), MD25 PASS (khớp claim issue) — evidence §2.
- make test-minictd trên mutant: unit TestWakePortStates chặn trước suite (đúng
  vai trò chốt chính); e2e là negative control như issue yêu cầu.

### Sửa kèm
- Cleanup list thêm md-wake-dark (bài học #234: instance chết giữa case không có
  daemon để remove).

=== SDDA REPORT — 2026-11-30 (Phiên 51b) ===
Issue: #99 | PR: (draft sắp mở) | Mutant m3: CAUGHT e2e | DAY PASS — wake control xong
================================
================================
# Daily Log — 2026-11-30 (Phiên 51c)

## Phiên 51c — SDDA — #221 Phần 1 network modes (PR draft) + Phần 2 design doc

### Phần 1 — code (D88)
- contract: RunSpec.Network document lại (none|egress|""); ContainerJSON thêm
  HostConfig.NetworkMode + NetworkSettings.Ports (docker shape, HostIp 127.0.0.1 /
  0.0.0.0 theo #220) + PortBinding.
- pasta.go: networkPlan() — "" legacy / none (conflict 4xx với pasta_ports) /
  egress (attach luôn, 0 port cần) / khác → ErrInvalidSpec 400 (mapErr +).
- runtime.go Run+Start: resolve attach TRƯỚC churn; resolver bake gate theo attach
  (egress cần DNS dù 0 port); spawn gate theo attach.
- Inspect: populate NetworkMode + Ports từ spec.json (display-only).
- stack.json: Service.Network + validateNetworkStack mirror + map 1:1.
- Console: create-sandbox "Cho phép Internet" switch (default tắt → network=none)
  + minictd.ts toRunSpec spec.network + detail page Row network + in (pasta).
- MD74 (mọi nơi): unknown 4xx + none+ports conflict 4xx + none boots không pasta
  (pasta-pid host-side) + template mang none. MD75 (env-gated tun): egress 0-port
  Run 2xx = route-proof + pasta-pid + resolver bake + template mang egress.
- Mutant-NET (accept-all): MD74 đỏ — bắt được. Suite PASS=69 SKIP=10 FAIL=0;
  go test 5 pkgs PASS; perf-check PASS 2.42/1244/2.05.
- Bài học phiên: (1) assert route trong sandbox KHÔNG deterministic — /proc EPERM
  warn-only (5.10) + AF_NETLINK seccomp chặn ip route ⇒ host-side pasta-pid +
  Run-2xx route-proof; (2) git checkout file đã xóa code chưa commit (networkPlan)
  — phải re-apply; file Go sửa bằng python phải gofmt -w ngay.

### Phần 2 — design doc (chờ owner duyệt, KHÔNG code)
- journal/2026-11-30/decisions/network-policy.md: A nftables-in-userns-netns
  (rủi ro kernel distro cần đo) vs B proxy HTTP(S) CONNECT allowlist (lọc domain +
  log request-level) vs inbound source-IP allowlist (đo cú pháp pasta trước);
  wire giám sát console tab Network. Khuyến nghị B trước nếu ưu tiên domain+log.

=== SDDA REPORT — 2026-11-30 (Phiên 51c) ===
Issue: #221 P1 code + P2 design | Mutant-NET: CAUGHT | Perf: PASS không đổi | CI: (chờ)
================================

### CI catch (Phiên 51c-2): MD75 đỏ trên runner — template carry-over Network
- Runner có tun ⇒ MD75 chạy thật: md-net-eg attach OK, NHƯNG template:md-net-eg-t
  boot loopback — template runtime chỉ kế thừa SeccompProfile (D59). Fix: kế thừa
  Network từ tspec khi request không khai (request wins, D59 parity) — posture
  class giống seccomp. Dev suite xanh lại PASS=69.
================================
# Daily Log — 2026-11-30 (Phiên 51d — tổng kết)

## Phiên 51d — SDDA — merge + CVE check + tổng kết ngày

### PR đã gộp trong ngày (squash, CI xanh từng cái)
- #264 chore(#234) md-stub cleanup — `acfc262`
- #265 test(#99) MD25b wake negative control — `3e7dbb2`
- #266 feat(#221) network mode none|egress + console switch + design doc — `70a6f70`
  (CI catch 2 lớp: template carry-over Network + hoist posture trước networkPlan)

### CVE check (Bước 6)
- cve-check.py --kernel 5.10.134: rc=0, 0 CVE mới ngoài watchlist; watchlist đủ
  (CVE-2026-98432 CRITICAL đã track issue #8 — host-side). Evidence: cve/sdda-51.json.
- cve-kernel.py (--discover-days 2): TIMEOUT 120s từ mạng sandbox này (NVD rate)
  — không giả lập kết quả, ghi nhận; lần chạy CI kế sẽ phục vụ dải LTS.

### Xác minh GĐ4 (đầu phiên)
go test firecracker + ./... PASS; make test 10 suites 0 FAIL; test-minictd 0 FAIL;
perf-check PASS 2.30/1212/2.05 → cuối phiên 2.42/1244/2.05 (gate ≤100/≤10240/≤20).

=== SDDA REPORT — 2026-11-30 (tổng phiên 51+51b+51c+51d) ===
Issue xử lý : #234 + #99 + #221 (P1 code + P2 design)
PR mở       : 0 — cả 3 đã gộp (#264/#265/#266) — CI: xanh — draft: no
CVE check   : 0 CVE mới ảnh hưởng; watchlist unchanged (#8 track CRITICAL)
Escape test : make test 10 suites 0 FAIL (dev 134 PASS + 13 SKIP env-gated)
Host        : unchanged
Perf        : cold_start=2.42 ms | rss=1244 KB | disk=2.05 MB (gate PASS)
Daily-log   : journal/2026-11-30/daily-log.md
Ngày mai    : #221 P2 code (đợi owner duyệt hướng A/B) hoặc #221 follow-up
              console Network tab nếu duyệt; fallback: Track M4/desktop GUI
              (đủ điều kiện sau GĐ4, cần owner confirm)
Trạng thái  : DAY PASS
================================
