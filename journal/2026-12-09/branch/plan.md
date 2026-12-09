# Branch Plan — 2026-12-09 (SBG MODE=plan, Phiên 59)

> SBG `MODE=plan` lúc bắt đầu Phiên 59, `date -u +%F` = 2026-12-09, main
> `c4edc96` (Phiên 58 close-out). Kiểm tra halt (§0.6): CI main @ `c4edc96`
> 7/7 success (check/cve/clean/kvm/console/build-test/scan) — xanh; không có
> issue `type:security` `priority:p0` mở; host baseline phiên trước unchanged
> → **không halt**.

## Thu thập (SBG §2)

- `git fetch --prune` + API branches: remote chỉ có 2 nhánh — `main` `c4edc96`,
  `fix/console-utf8-files-stage1` `98230bf`.
- PR mở: **0** (`GET /pulls?state=open` = []).
- Nhánh local leftover `chore/ledger-2026-12-08-p57`, `chore/ledger-2026-12-08-p58`
  (đã squash-merge thành `6abc318`/`c4edc96`): xoá local, remote không đụng.

## Quyết định

| branch | ahead/behind | PR | CI | retest | audit | quyết định | lý do |
|---|---|---|---|---|---|---|---|
| fix/console-utf8-files-stage1 | 1/51 | không có PR mở (PR #217 cũ MERGED) | n/a | n/a | n/a | **KEEP** | nhánh owner — commit `98230bf` "owner local fixes, stage 1" (author owner, 2026-11-27), §0.4 cấm xoá nhánh có commit của người; ledger KEEP từ 2026-11-27. Review lại: 2026-12-16 hoặc khi owner mở PR mới |
| chore/ledger-2026-12-09-p59 (nhánh của phiên này) | 0/n | sẽ mở trong Pha E | sẽ chạy | n/a (journal/docs-only → G3/G4/G6 exempt) | n/a | MERGE theo kế hoạch | PR close-out chỉ đụng `journal/**` + `docs/branch-ledger.md` → SBG §3 miễn G3/G4/G6; G7 không đụng file nhạy cảm |

## MODE=apply (Pha E, dự kiến)

1. MERGE PR close-out Phiên 59 (squash, `--match-head-commit` <head SHA>).
2. DELETE_MERGED: xoá `chore/ledger-2026-12-09-p59` sau khi xác minh.
3. Không DROP nào (không có nhánh rác).
4. Kỳ vọng cuối: remote = `main` + `fix/console-utf8-files-stage1` (owner KEEP).

> Không gộp/xoá gì ở MODE=plan — mọi thực thi chờ Pha E.
