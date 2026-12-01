# D90 — Extract internal/stack + wire scheduler stack_up

> **Ngày:** 2026-12-01 · **Phiên:** 53 · **Nhánh:** `feat/stack-up-wire`
> **Liên quan:** Phiên 52 (#274, D89) — built-in scheduler; Track M M2 (#203, D76)

## Vấn đề

Phiên 52 land built-in scheduler với action `stack_up`, nhưng `fireAction`
cho `ActionStackUp` chỉ trả `"not yet implemented"` — scheduler không deploy
stack.json được. Hơn nữa, logic stack orchestration (parse, topoSort, Up/Down
với ready check, cleanup) nằm trong `cmd/sandbox/stack.go` (`package main`),
nên daemon (`internal/server`) không import được → không thể reuse.

## Quyết định

**Extract stack orchestration ra `minictd/internal/stack`** (package shared,
nhận `contract.Runtime`) rồi wire scheduler `stack_up` vào `stack.Up`.
Một path orchestration cho cả CLI (`sandbox stack up`) và scheduler (cron →
deploy). Không duplicate logic.

### Extract — `minictd/internal/stack/stack.go` (mới)
- Types: `StackFile`, `ServiceDef`, `ReadyDef`, `StatusRow` (exported).
- Functions: `Parse`, `TopoSort`, `Up`, `Down`, `Ps`, `WaitForReady`,
  `Cleanup`, `ValidatePastaPorts`, `ValidateNetwork`, `ValidateReady`.
- Constants: `PastaHostMin/Max`, `PastaNsMin/Max`, `PastaCap`.
- `Ps` trả `[]StatusRow` (không còn gọi `emitJSON` — caller render).
- Tất cả nhận `contract.Runtime`: CLI truyền `HTTPClient`, scheduler truyền
  `*minict.Store` — transport-agnostic, unit-testable với stub.

### CLI — `cmd/sandbox/stack.go` xóa, `main.go` thin wrapper
- `git rm stack.go stack_test.go`.
- `main.go`: +import `internal/stack`; 4 call site `parseStack→stack.Parse`,
  `stackUp→stack.Up`, `stackDown→stack.Down`, `stackPs→stack.Ps` + `emitJSON(rows)`.

### Scheduler — `scheduler.go` wire `stack_up`
```go
case ActionStackUp:
    if s.StackFile == "" { return error "stack_file required" }
    sf, err := stack.Parse(s.StackFile)   // parse + validate fail-closed
    if err != nil { return wrap parse }
    if err := stack.Up(ctx, sc.server.store, sf); err != nil { return wrap }
    return nil
```
`fireAction` truyền `sc.server.store` (daemon's own Store) làm Runtime —
stack.Up gọi `store.Run` cho từng service theo topoSort + ready check +
rollback cleanup khi fail. `recordRun` (D89) vẫn ghi `LastError`/`RunCount`.

### Test — `internal/stack/stack_test.go` (move 16 test + stubRuntime + 1 mới)
- Move toàn bộ stack_test.go sang package `stack`, đổi tên hàm exported
  (`parseStack→Parse`, `topoSort→TopoSort`, `validatePastaPortsStack→
  ValidatePastaPorts`, `waitForReady→WaitForReady`, `stackUp→Up`,
  `stackDown→Down`, `stackPastaHostMin→PastaHostMin`...).
- `stubRuntime` move sang package stack.
- +`TestPsReturnsRows`: Ps trả rows (không còn emitJSON).
- Scheduler test: `TestSchedulerTriggerStackUp` đổi assertion (giờ stack.Parse
  fail trên file thiếu → LastError chứa "stack", không còn "not yet
  implemented"). +`TestSchedulerTriggerStackUpNoImage`: valid stack.json
  image="" → stack.Up → Store.Run reject "Image is required" → RunCount=1,
  LastError chứa "Image" (chứng minh path scheduler→Parse→Up→Store wired,
  deterministic, không tạo sandbox thật).

### Docs — roadmap
- GĐ4 header "HIỆN TẠI" → "XONG — DoD đạt 2026-11-30 Phiên 49, #257".
- M9M section → "Built-in Cron Scheduler (XONG — thay M9M-riêng, Phiên 52–53)"
  + banner ghi #274/D89 (Phiên 52) + D90 (Phiên 53 stack_up wired).

## Trade-off

- **Refactor package move** (risk medium): code logic không đổi, chỉ đổi
  package + export tên. Test move theo, stubRuntime move theo. 16 test cũ +
  1 mới = 17 test PASS. CLI build OK (`go build ./cmd/sandbox`).
- **`Ps` API đổi** (trả rows thay vì gọi emitJSON): breaking cho caller nội
  bộ — chỉ `cmd/sandbox/main.go` gọi, đã update. Không breaking API daemon
  (scheduler không expose Ps).
- **Scheduler stack_up chạy trong daemon process** (không HTTP roundtrip):
  `stack.Up` gọi `store.Run` trực tiếp. Nếu 1 service fail → cleanup rollback
  (Stop+Remove các service đã start). `recordRun` ghi `LastError`. Timeout
  120s (fireAction context). Không concurrent issue: scheduler tick +
  Trigger đều qua `recordRun` (mutex).
- **Không wire `stack_down` action**: scheduler chỉ có `stack_up` (cron
  deploy). `stack_down` không có action enum tương ứng — nếu cần sau, thêm
  `ActionStackDown` + `stack.Down`. Hiện `ActionRemove` dọn single sandbox;
  stack down thủ công qua CLI `sandbox stack down`.

## Hai phép thử manifest §3
1. **"Thêm internal/stack + wire stack_up, minict/minictd còn nhẹ không?"** →
   Có. Code logic MOVE (không thêm mới) — `internal/stack` ~450 dòng từ
   cmd/sandbox. Scheduler +12 dòng (stack_up case). `go build` binary không
   phình (logic cũ + mới = cùng lượng code, chỉ đổi chỗ). Daemon RSS không
   đổi (scheduler only, không runtime path mới).
2. **"Bỏ wire stack_up đi, core còn hữu dụng không?"** → Có. Scheduler vẫn
   run/stop/remove (D89). `stack_up` trở lại "not yet implemented" — không
   break gì. CLI `sandbox stack up` vẫn hoạt động (dùng internal/stack).
   Core daemon không phụ thuộc stack_up wiring.

## Kiểm chứng
- `go build ./...` OK; `go vet ./...` OK; `gofmt -l` sạch.
- `go test ./internal/stack/` → PASS (17 case incl. hang-server timeout).
- `go test ./internal/server/ -run 'TestScheduler|TestStack'` → PASS
  (TestSchedulerTriggerStackUp mới assertion + TestSchedulerTriggerStackUpNoImage).
- `go test ./...` toàn minictd → tất cả package PASS (cmd/sandbox refactor OK).
- `tools/check-docs.sh`: PASS (D1–D4).
- Evidence: `journal/2026-12-01/evidence/stack-up-wire.txt`.

## Ghi nhận môi trường
- Env reset giữa lượt lần nữa → re-clone + tải lại Go 1.23.4; base @ `f4548a4`
  (Phiên 52 đã trên main). PAT owner (cấp Phiên 52) dùng push/issue/PR.
- CVE check: refactor không chạm namespace/syscall (chỉ move code + wire call
  tới Store API có sẵn). CI cve-daily chạy trước merge.
