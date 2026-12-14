# SBG plan — 2026-12-14 (Phiên 69, MODE=plan; cron 2026-12-15 00:30 +08 = 2026-12-14 16:30 UTC)

## Halt check (§0.6)
- CI main `4a92e42`: ci #822 + unicode-guard #455 success (push 2026-12-13T17:15Z,
  sau merge ledger p68); unicode-clean-daily #26 success 2026-12-14T14:58Z → KHÔNG halt.
- 0 issue `type:security` `priority:p0` mở (chỉ #279 p3, #8 p2) → KHÔNG halt.
- Host baseline: sẽ đo ở Pha D trước khi chốt.

## Nhánh ≠ main (MODE=plan — chỉ xét, không gộp/xoá)

| branch | ahead/behind | PR | quyết định | lý do |
|---|---|---|---|---|
| feat/appliance-gd5-ci-job | 1/8 | #302 | KEEP | G7 (.github/workflows) + CI đỏ (job appliance fail — 3 dòng workflow chỉ owner sửa: pip mkosi git-URL + bỏ `-U` ×2); head `6fe1887` không đổi từ p63 → verdict SCR/SIA mang sang; 0 comment/review mới sau 2026-12-13T17:00Z (REST 16:32Z) |
| feat/gd5-current-phase-prompt | 1/8 | #303 | KEEP | G7 (PROMPT.MD §8) chờ owner approve; head `2bacb58` không đổi từ p63; CI 5/5 xanh |
| fix/console-utf8-files-stage1 | 1/62 | (owner branch, không PR mở) | KEEP | Nhánh owner; không đụng |

## Quyết định kỳ vọng (MODE=apply cuối phiên)
- MERGE: chỉ PR ledger `chore/ledger-2026-12-14-p69` (journal Phiên 69 + ledger,
  miễn G3/G4/G6). DELETE_MERGED: nhánh ledger sau khi gộp.
- KEEP: 3 nhánh trên (lần thứ 6 liên tiếp cho #302/#303). DROP: 0.

## Ghi chú
- Owner im lặng từ 2026-12-11 trên #302/#303 (0 comment/review sau mốc p68).
- #279: ci #822 @ `4a92e42` success → 16/16 success từ merge #285, 0 flake.
- #8: 0 thay đổi (advisory al8 chưa công bố, upd 2026-11-17).
- Kế hoạch research (p68 chuyển sang): đối chiếu `repart.d(5)` systemd v252
  (bookworm) — keys drop-in dùng được ở 252 (`CopyBlocks=auto`, `Weight=`,
  `SizeMinBytes`…), tránh keys mới của v28.

---

# SBG plan addendum — Phiên 70 (MODE=plan, cron 2026-12-15 01:00 +08 = 2026-12-14 17:00 UTC, ~30 phút sau p69; cùng ngày UTC)

## Halt check (§0.6)
- CI main `01e4cd9`: ci #825 + #826 (2 push-trigger kép cùng commit, attempt=1)
  + unicode-guard #457 + #458 + cve-daily #33 (schedule 17:00Z) toàn success → KHÔNG halt.
- 0 issue `type:security` `priority:p0`; host baseline sẽ đo lại ở Pha D (pin mới D93).

## Nhánh ≠ main (MODE=plan)

| branch | ahead/behind | PR | quyết định | lý do |
|---|---|---|---|---|
| feat/appliance-gd5-ci-job | 1/9 | #302 | KEEP | G7 + CI đỏ chờ owner sửa 3 dòng workflow; head `6fe1887` không đổi từ p63 → verdict SCR/SIA mang sang; 0 comment/review mới sau 2026-12-14T16:32Z (REST 17:08Z) |
| feat/gd5-current-phase-prompt | 1/9 | #303 | KEEP | G7 (PROMPT.MD §8) chờ owner approve; head `2bacb58` không đổi từ p63 |
| fix/console-utf8-files-stage1 | 1/63 | (owner) | KEEP | Nhánh owner, không đụng |

## Quyết định kỳ vọng (MODE=apply cuối phiên)
- MERGE: chỉ PR ledger `chore/ledger-2026-12-14-p70` (journal addendum + ledger,
  miễn G3/G4/G6). DELETE_MERGED: nhánh ledger sau gộp. KEEP: 3 nhánh trên
  (lần thứ 7 liên tiếp cho #302/#303). DROP: 0.

## Ghi chú
- Owner: 0 comment/review mới sau mốc p69 (REST 17:08 UTC).
- #279: 18 run `ci` trên main từ merge #285 (`ac51e88`) toàn success — mới:
  #825 + #826 trên `01e4cd9` (2 push-trigger kép cùng commit, không flake,
  không retry-fail); #8: 0 thay đổi (upd 2026-11-17).
- Research kế hoạch (p69 chuyển sang): `--size=auto` của systemd-repart v252 có
  tính `PaddingMinBytes=` vào tổng disk không; mkosi v20.2 (noble, phiên owner
  dùng) định cỡ disk khi Format=disk thế nào (có truyền `--size=auto`?) → điều
  kiện chừa free space 50/50 cho slot B (thiết kế không-ship-B p69).
