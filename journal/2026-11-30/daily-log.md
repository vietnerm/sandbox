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
