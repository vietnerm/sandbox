# SBG plan — 2026-12-15 (Phiên 71, MODE=plan)

> Chạy: bắt đầu 2026-12-15T03:45 UTC (user prompt "tùy em quyết định"), bị gián
> đoạn ở Pha A (chỉ sync + state check, 0 artifact); cron 2026-12-16 00:30 +08 =
> 2026-12-15T16:30 UTC **tiếp tục từ Pha A** theo luật quota §11 (điểm sạch,
> 0 nhánh/PR dở). Ngày UTC của phiên: 2026-12-15 (một thư mục, không cộng ngày).

## Halt check (§0.6)
- CI main `917e8ba` (merge ledger p70): ci #829 + unicode-guard #460 success
  (push 2026-12-14T17:20Z); scheduled mới nhất: research-log #27 success
  (2026-12-14T18:02Z), cve-daily #33 success (17:00Z), unicode-clean-daily #26
  success (14:58Z) → KHÔNG halt. Scheduled của 2026-12-15 chưa fire lúc kiểm
  (16:32 UTC — scheduler trễ quen thuộc ~14–15h; dự kiến ~17:00Z cve-daily,
  ~18:02Z research-log) — sẽ ghi nhận lại ở Pha E nếu đã xuất hiện.
- 0 issue `type:security` `priority:p0` mở (chỉ #279 p3, #8 p2) → KHÔNG halt.
- Host baseline: đã đo Pha D — flip về bộ pin cũ, phân loại benign theo
  D93/D94 (mtime 0 file sau boot, kernel/listeners/shadow bất biến) → KHÔNG halt.

## Nhánh ≠ main (MODE=plan — chỉ xét, không gộp/xoá)

| branch | ahead/behind | PR | quyết định | lý do |
|---|---|---|---|---|
| feat/appliance-gd5-ci-job | 1/9 | #302 | KEEP | G7 (.github/workflows) + CI đỏ (job appliance fail — 3 dòng workflow chỉ owner sửa: pip mkosi git-URL + bỏ `-U` ×2); head `6fe1887` không đổi từ p63 → verdict SCR/SIA mang sang; 0 comment/review mới sau 2026-12-15T03:45Z (REST 16:32Z) |
| feat/gd5-current-phase-prompt | 1/9 | #303 | KEEP | G7 (PROMPT.MD §8) chờ owner approve; head `2bacb58` không đổi từ p63 |
| fix/console-utf8-files-stage1 | 1/63 | (owner branch, không PR mở) | KEEP | Nhánh owner; không đụng |

## Quyết định kỳ vọng (MODE=apply cuối phiên)
- MERGE: chỉ PR ledger `chore/ledger-2026-12-15-p71` (journal 2026-12-15 +
  ledger, miễn G3/G4/G6). DELETE_MERGED: nhánh ledger sau khi gộp.
- KEEP: 3 nhánh trên (lần thứ 8 liên tiếp cho #302/#303). DROP: 0.

## Ghi chú
- Owner im lặng từ 2026-12-11 trên #302/#303 (0 comment/review sau mốc p70).
- #279: ci #829 @ `917e8ba` success → 17/17 success từ merge #285, 0 flake.
- #8: 0 thay đổi (upd 2026-11-17).
- Research kế hoạch (p70 chuyển sang): `--offline=` của mkosi v20.2 trong CI
  sandbox — xong ở `research.md` (code-verified 2 upstream: mkosi v20.2 +
  systemd v252/v255); kết luận: default RepartOffline=yes đủ cho CI không
  đặc quyền, runtime v252 không dính flag, checklist v2 thêm mtools + ghim
  RepartOffline=yes.
- Host baseline: flip về bộ cũ (21d5de2d/223fe856/50d54256) — D94 phân loại
  benign pool-revert, re-pin, counter reset.
