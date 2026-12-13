# SBG plan — 2026-12-13 (Phiên 67, MODE=plan)

## Halt check (§0.6)
- CI main `61fb235`: ci #816 + unicode-guard #451 + cve-daily #32 + unicode-clean-daily #25 toàn success → KHÔNG halt.
- 0 issue `type:security` `priority:p0` mở → KHÔNG halt.
- Host baseline: chưa đo hôm nay (sẽ đo ở Pha D, sau khi đo mới chốt) — p65/p66 8 lần liên tiếp unchanged.

## Nhánh ≠ main (MODE=plan — chỉ xét, không gộp/xoá)

| branch | ahead/behind | PR | CI | retest | audit | quyết định | lý do |
|---|---|---|---|---|---|---|---|
| feat/appliance-gd5-ci-job | 1/6 | #302 | appliance job ĐỎ @ `6fe1887` (pip mkosi PyPI fail + `-U` ×2 — 3 dòng workflow chỉ owner sửa được; 5 job còn lại xanh) | SCR PASS @6fe1887 (p63, mang sang — head không đổi) | SIA pass (p63 comment PR) | KEEP | G7 (.github/workflows) + CI đỏ cần owner sửa; head không đổi từ p63 → verdict mang sang |
| feat/gd5-current-phase-prompt | 1/6 | #303 | 5/5 xanh @ `2bacb58` | SCR PASS @2bacb58 (p63, mang sang) | SIA pass (p63) | KEEP | G7 (PROMPT.MD §8) — chờ owner review approve; head không đổi từ p63 |
| fix/console-utf8-files-stage1 | 1/60 | (owner branch, không PR mở) | — | — | — | KEEP | Nhánh owner; upstream có PR #291 đóng (owner tự quản); không đụng |

## Quyết định kỳ vọng (MODE=apply cuối phiên)
- MERGE: chỉ PR ledger `chore(ledger-2026-12-13-p67)` (journal + ledger, miễn G3/G4/G6 — chỉ còn G1/G2/G5/G7).
- DELETE_MERGED: nhánh ledger sau khi gộp.
- KEEP: 3 nhánh trên (nguyên nhân G7/chờ owner — lần KEEP thứ 4 liên tiếp của #302/#303; SBG không tự DROP vì thuộc §0.4 nhánh chờ người).
- DROP: 0.

## Ghi chú
- Owner im lặng từ 2026-12-11 trên cả #302 (0 review, 0 comment mới sau 2026-12-12) và #303 (0 review) — xác minh lại qua REST API lúc 16:35 UTC.
- #279: 14 run `ci` trên main từ merge #285 (`ac51e88`) toàn success, 0 flake (mới: ci #816 @ `61fb235`).
- #8: 0 comment mới — advisory al8 chưa thấy công bố.

---

# SBG plan addendum — Phiên 68 (MODE=plan, cron 01:00 +08, ~25 phút sau p67)

## Halt check (§0.6)
- CI main `780c152`: ci #819 + unicode-guard #453 success (cve-daily #32,
  unicode-clean-daily #25 trên `61fb235` cũng success) → KHÔNG halt.
- 0 issue `type:security` `priority:p0`; host baseline sẽ đo lại ở Pha D.

## Nhánh ≠ main (MODE=plan)

| branch | ahead/behind | PR | quyết định | lý do |
|---|---|---|---|---|
| feat/appliance-gd5-ci-job | 1/7 | #302 | KEEP | G7 + CI đỏ chờ owner sửa 3 dòng workflow; head `6fe1887` không đổi từ p63 → verdict SCR/SIA mang sang |
| feat/gd5-current-phase-prompt | 1/7 | #303 | KEEP | G7 (PROMPT.MD) chờ owner approve; head `2bacb58` không đổi từ p63 |
| fix/console-utf8-files-stage1 | 1/61 | (owner) | KEEP | Nhánh owner, không đụng |

## Quyết định kỳ vọng (MODE=apply cuối phiên)
- MERGE: chỉ PR ledger `chore/ledger-2026-12-13-p68` (journal + ledger,
  miễn G3/G4/G6). DELETE_MERGED: nhánh ledger sau gộp. KEEP: 3 nhánh trên
  (lần thứ 5 liên tiếp cho #302/#303). DROP: 0.

## Ghi chú
- Owner: 0 comment/review mới sau 2026-12-12 (REST 2026-12-13T17:00Z);
  #279: run ci #819 mới trên `780c152` success → 15/15 success từ merge #285;
  #8: 0 thay đổi.
