# D92 — test_minictd.sh flake observability (run_case progress marker + MDOBS)

> **Ngày:** 2026-12-02 · **Phiên:** 55 · **Nhánh:** `fix/279-flake-observability`
> **Liên quan:** issue #279 (flaky test-minictd, p3 needs-repro — em mở Phiên 53)

## Vấn đề

Issue #279: `make test-minictd` thỉnh thoảng FAIL 1 case trên CI ubuntu-24.04,
rồi PASS ngay khi re-run — không tái hiện deterministic. Phiên 51 daily-log:
"1 run FAIL không tái hiện — case không xác định được do log bị mất". Phiên 53
PR #278 (docs-only) bị flake đúng step `test-minictd`, re-run PASS → xác nhận
flake, nhưng **case tên không bắt được** trong log.

Root cause gap: `run_case` (hàm chung chạy mọi MD case, line 185) chỉ in
verdict line **SAU** khi case trả về. Nếu case **HANG** (không trả về) → không
có dòng nào cho biết case nào đang chạy → log cuối cùng là case trước đó, không
xác định được thủ phạm. Nếu case **FAIL** → verdict line có in case id, nhưng
output chỉ `head -4` (thiếu context).

## Quyết định

**Thêm progress marker vào `run_case` + tăng FAIL output context + thêm
meta-test MDOBS guard regression.**

### `run_case` (tests/test_minictd.sh)
- **+marker** `printf 'running %s: %s\n' "$id" "$desc" >&2` TRƯỚC khi case chạy.
  Stderr (separate từ verdict stdout) → CI log interleaved: nếu case hang,
  "running MD<n>: ..." là dòng cuối → xác định ngay thủ phạm.
- **FAIL output** `head -4` → `head -8`: thêm context quanh flake để root-cause
  không cần re-run.

### MDOBS meta-test (case mới, thoả §1 Bước 5)
```bash
mdobs() {
    local out
    out="$(run_case MOBS_INNER "inner self-test" pass true 2>&1)"
    echo "$out" | grep -q '^running MOBS_INNER:' || return 1
    echo "$out" | grep -q 'MOBS_INNER' || return 1
}
run_case MDOBS "run_case progress marker emitted (#279)" pass mdobs
```
- Inner `run_case` chạy trong `$(...)` subshell → counter PASS/FAIL bump
  KHÔNG leak ra tally ngoài (verify standalone: PASS=1 FAIL=0 đúng).
- Guard regression: nếu marker bị xoá → MDOBS đỏ (grep không match).
- Deterministic: chạy `true` (no daemon, no namespace) → PASS trên mọi host.

## Trade-off

- **Output verbose hơn**: mỗi case giờ có 2 dòng (stderr "running ..." + stdout
  verdict). 75 case = ~150 dòng thay vì ~75. Acceptable cho CI log (debuggability
  > terseness); marker trên stderr nên có thể tách nếu cần.
- **Meta-test (run_case gọi run_case)**: convoluted nhưng an toàn — subshell
  cô lập counter. Là pattern duy nhất verify marker; không có cách nào test
  observation mà không qua run_case.
- **Không fix root cause flake thật** (cần CI reproduction để bắt case tên):
  marker là **enabler** — lần flake kế tiếp CI log sẽ có "running MD<n>" cuối
  → biết case nào → đo root cause. Đây là bước 1 của #279 (triage), không phải
  fix cuối.
- **Audit flaky pattern**: grep `sleep` ngắn + `curl -s` (không -f). Phần lớn
  `curl -s` dùng `-m timeout + -w http_code` (đúng pattern API test, không phải
  #207 health-loop). MD14 poll (10×0.3s = ~23s) generous. Không tìm thấy
  candidate flake rõ → marker là việc giá trị cao nhất không cần reproduction.

## Hai phép thử manifest §3
1. **"Thêm marker + MDOBS, minict/minictd còn nhẹ không?"** → Có. Test
   infrastructure (bash), 0 code runtime. Binary/rss không đổi.
2. **"Bỏ marker đi, core còn hữu dụng?"** → Có. Suite vẫn chạy (marker chỉ
   observability). Core daemon không phụ thuộc.

## Kiểm chứng
- Standalone verify: marker in "running <id>: <desc>" trước mỗi case; pass/fail
  đều có; MDOBS PASS (inner subshell counter không leak, PASS=1 FAIL=0).
- `bash -n tests/test_minictd.sh` syntax OK.
- `tools/check-docs.sh` PASS (D1–D4).
- Evidence: `journal/2026-12-02/evidence/flake-observability.txt`.

## Ghi nhận môi trường
- Env reset giữa lượt → re-clone main `2f6ff4c` (Phiên 54) + tải Go 1.23.4.
  Cùng ngày 2026-12-02 → append "Phiên 55" vào `journal/2026-12-02/daily-log.md`.
- Không chạy full `make test-minictd` local (cần daemon + minict binary + env
  5.10 env-gated) — verify standalone logic + syntax. CI sẽ chạy full suite.
- CVE check: test-infra (bash), không chạm namespace/syscall. CI cve-daily
  chạy trước merge.
