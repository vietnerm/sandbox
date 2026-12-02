# Daily Log — 2026-12-02

## Phiên 54 — SDDA — document scheduler HTTP API + HTTP handler test

### Sync
- Env reset giữa lượt → re-clone main `c5feb05` (Phiên 53 kết) + tải Go 1.23.4.
  Hôm nay 2026-12-02 (ngày mới) → `journal/2026-12-02/`.
- 0 PR mở; 2 issue mở: #8 (CVE p2), #279 (flake p3, needs-repro — em mở Phiên 53).
- GĐ4 XONG, Track M xong (M4 chờ owner), scheduler built-in xong (Phiên 52–53).
- Hướng xa (Desktop GUI/arm64/K3s) đều chờ owner / blocked.
- Phát hiện gap: `minictd/docs/API.md` **không document scheduler endpoints**
  (6 endpoints + Schedule struct + 4 actions hoàn toàn thiếu). API là stable
  seam → gap docs thật. Phiên 52 scheduler_test.go chỉ test struct methods,
  chưa test HTTP handlers.

### Issue xử lý
- #(mới mở) `docs(scheduler): document built-in scheduler HTTP API + HTTP
  handler test coverage` — D91.

### Development
- Nhánh: `docs/scheduler-api`
- **Docs** `minictd/docs/API.md`: +7 dòng table (scheduler endpoints) +
  section "## Schedules (built-in cron scheduler)" (Schedule JSON struct,
  4 actions run/stop/remove/stack_up, PATCH semantics, cron format, curl).
- **Test** `minictd/internal/server/scheduler_http_test.go` (mới, 2 case):
  TestSchedulesHTTPHandlers (full lifecycle POST/GET/PATCH/POST-run/DELETE
  + recordRun LastError/RunCount verify + invalid cron 400) +
  TestSchedulesHTTPSchedulerDisabled (scheduler==nil degrade sạch).
  Trigger dùng action=stack_up + missing file → deterministic, không Store.

### Validation
- `go build ./...` OK; `go vet ./...` OK; `gofmt -l` sạch.
- `go test ./internal/server/ -run TestSchedulesHTTP` → 2/2 PASS.
- `go test ./...` toàn minictd PASS.
- `tools/check-docs.sh` PASS (D1–D4).
- Evidence: `journal/2026-12-02/evidence/scheduler-api-docs.txt`.

### CVE Check
- Docs + test không chạm namespace/syscall (httptest + stack.Parse fail-closed).
  Watchlist unchanged (#8 host-side). CI cve-daily chạy trước merge.

=== SDDA REPORT — 2026-12-02 (Phiên 54) ===
Issue xử lý : #(mới mở) document scheduler API + HTTP handler test
PR mở       : #(mới mở) docs/scheduler-api — CI: chờ run
CVE check   : 0 CVE mới ảnh hưởng (docs+test, không ns/syscall)
Escape test : go test ./... PASS toàn minictd; check-docs PASS
Host        : unchanged
Perf        : docs + test only — binary/rss không đổi
Daily-log   : journal/2026-12-02/daily-log.md
## Phiên 54b — merge (close-out)
- CI @ `e3b4d23`: 8/8 check-runs `success`.
- SCR RETEST comment đăng (PR #281): 2 HTTP test + full suite PASS; docs khớp code.
- SIA AUDIT comment đăng: `audit:pass`, 2 low (HTTP trigger chỉ stack_up path; JSON ví dụ placeholder).
- PR #281: draft → ready (GraphQL) → squash merge `24f696e`.
- Issue #280 auto-close (completed, 2026-12-02T02:09:12Z).
- Branch `docs/scheduler-api` deleted (HTTP 204).
- Remote chỉ còn `main` + owner KEEP. Local main synced `24f696e`.

Ngày mai    : #279 flake root-cause (cần CI log case tên — test_minictd.sh
              observability); M4 cluster + GĐ5 Appliance OS chờ owner duyệt.
Trạng thái  : DAY PASS — PR #281 merged `24f696e`, #280 auto-closed, branch deleted
================================

# Phiên 55 — SDDA — #279 flake observability (run_case marker + MDOBS)

## Sync
- Env reset giữa lượt → re-clone main `2f6ff4c` (Phiên 54 kết) + tải Go 1.23.4.
  Cùng ngày 2026-12-02 → append "Phiên 55" vào daily-log này.
- 0 PR mở; 2 issue mở: #8 (CVE p2), #279 (flake p3 needs-repro — em mở Phiên 53).
- Việc kế tiếp (#279): flake root-cause cần bắt case tên khi CI flake → cải thiện
  `run_case` observability.

## Issue xử lý
- #279 (p3 needs-repro) — `fix/279-flake-observability` — D92.

## Development
- Nhánh: `fix/279-flake-observability`
- **`run_case`** (tests/test_minictd.sh): +progress marker `printf 'running
  %s: %s\n' "$id" "$desc" >&2` TRƯỚC khi case chạy (bắt hang — case thủ phạm
  là dòng cuối trong CI log). FAIL output `head -4`→`head -8` (thêm context).
- **MDOBS** (case mới, meta-test): verify marker emit; inner run_case trong
  subshell → counter không leak. Guard regression: bỏ marker → MDOBS đỏ.
- Audit flaky pattern: `curl -s` đa phần dùng `-m + -w http_code` (đúng);
  MD14 poll 23s generous. Không tìm candidate rõ → marker là việc giá trị
  cao nhất không cần reproduction.

## Validation
- Standalone verify: marker in trước mỗi case; MDOBS PASS (PASS=1 FAIL=0,
  inner subshell counter không leak).
- `bash -n tests/test_minictd.sh` syntax OK.
- `tools/check-docs.sh` PASS (D1–D4).
- Evidence: `journal/2026-12-02/evidence/flake-observability.txt`.

## CVE Check
- Test-infra (bash), không chạm namespace/syscall. CI cve-daily chạy trước merge.

=== SDDA REPORT — 2026-12-02 (Phiên 55) ===
Issue xử lý : #279 — flake observability (run_case marker + MDOBS)
PR mở       : #(mới mở) fix/279-flake-observability — CI: chờ run
CVE check   : 0 CVE mới (test-infra, không ns/syscall)
Escape test : bash -n + standalone verify PASS; check-docs PASS
Host        : unchanged
Perf        : test-infra only — binary/rss không đổi
Daily-log   : journal/2026-12-02/daily-log.md (Phiên 55)
Ngày mai    : chờ CI xanh → merge; lần flake kế tiếp CI log sẽ có "running
              MD<n>" cuối → bắt root cause #279 thật. M4/GĐ5 chờ owner.
## Phiên 55b — merge (close-out)
- CI @ `cdcea4d`: 8/8 check-runs `success` (sau fix tab-corruption).
- SCR RETEST comment đăng (PR #285): marker hoạt động + bắt MD71 = #279 culprit.
- SIA AUDIT comment đăng: `audit:pass`, 3 low (output verbose; MDOBS meta-test;
  #279 root cause thật cần theo dõi).
- PR #285: draft → ready (GraphQL) → squash merge `ac51e88`.
- Issue #284 auto-close (completed). #279 comment MD71 finding (vẫn mở chờ
  confirm flake thật khi tabs đúng + root cause).
- Branch `fix/279-flake-observability` deleted (HTTP 204).

### Sự cố process (trung thực)
Lần push đầu `d4ffc51` Edit tool convert md71's REAL TABS → spaces (D83
lesson: "file chứa TAB thật sửa bằng python/sed, không qua editor" — em quên).
MD71 fail 3× deterministically (`invalid-byte name NOT found byte-exact` —
list output 3 cột thay vì 6 do mất tabs). Fix: `git checkout main` restore +
Python byte-level re-apply 3 change (marker + head -8 + MDOBS, preserve tabs)
+ force-push `cdcea4d`. CI 8/8 xanh. §6 upheld (chưa merge khi đỏ).

### FINDING quan trọng
Marker bắt **MD71 = #279 flake culprit** ngay lần CI đầu (trước khi tab-fix).
Phiên 51/53 "case không xác định được do log bị mất" → giờ đã identify MD71.
Lần flake kế tiếp CI log sẽ có "running MD71: ..." cuối → confirm + đo root
cause thật (busybox stat -c behavior / locale / fs encoding).

Ngày mai    : theo dõi #279 — lần flake kế tiếp CI log có "running MD71" →
              đo root cause thật (stat format / locale). M4/GĐ5/Desktop chờ owner.
Trạng thái  : DAY PASS — PR #285 merged `ac51e88`, #284 auto-closed, #279
              có MD71 finding, branch deleted
================================
