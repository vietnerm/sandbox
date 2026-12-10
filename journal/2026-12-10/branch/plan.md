# Branch Plan — 2026-12-10 (SBG MODE=plan, Phiên 60)

> SBG `MODE=plan` lúc bắt đầu Phiên 60, `date -u +%F` = 2026-12-10, main
> `2b4b4f7` (Phiên 59 close-out, PR #297 squash 2026-12-09T17:2x). Kiểm tra
> halt (§0.6): CI main @ `2b4b4f7` 7/7 success (check/cve/clean/scan/build-test/
> console/kvm) — xanh; không có issue `type:security` `priority:p0` mở; host
> baseline phiên trước unchanged → **không halt**.

## Thu thập (SBG §2)

- API branches: remote chỉ có 2 nhánh — `main` `2b4b4f7`,
  `fix/console-utf8-files-stage1` `98230bf`.
- PR mở: **0** (`GET /pulls?state=open` = []).
- Scheduled runs @ `2b4b4f7` ngày 10-12 UTC: unicode-clean-daily 02:42,
  cve-daily 03:37, research-log 04:32 — toàn success (repo sạch unicode, không
  nudge research, không mở issue CVE p0 mới).
- Nhánh local: sạch (chỉ `main`).

## Quyết định

| branch | ahead/behind | PR | CI | retest | audit | quyết định | lý do |
|---|---|---|---|---|---|---|---|
| fix/console-utf8-files-stage1 | 1/53 | không có PR mở (PR #217 cũ MERGED) | n/a | n/a | n/a | **KEEP** | nhánh owner — commit `98230bf` "owner local fixes, stage 1" (author owner, 2026-11-27), §0.4 cấm xoá nhánh có commit của người; ledger KEEP từ 2026-11-27. Review lại: 2026-12-17 hoặc khi owner mở PR mới |
| chore/ledger-2026-12-10-p60 (nhánh của phiên này) | 0/n | sẽ mở trong Pha E | sẽ chạy | n/a (journal/docs-only → G3/G4/G6 exempt) | n/a | MERGE theo kế hoạch | PR close-out chỉ đụng `journal/**` + `docs/branch-ledger.md` → SBG §3 miễn G3/G4/G6; G7 không đụng file nhạy cảm |

## MODE=apply (Pha E, dự kiến)

1. MERGE PR close-out Phiên 60 (squash, `--match-head-commit` <head SHA>).
2. DELETE_MERGED: xoá `chore/ledger-2026-12-10-p60` sau khi xác minh.
3. Không DROP nào (không có nhánh rác).
4. Kỳ vọng cuối: remote = `main` + `fix/console-utf8-files-stage1` (owner KEEP).

> Không gộp/xoá gì ở MODE=plan — mọi thực thi chờ Pha E.

---

# Branch Plan — 2026-12-10 (SBG MODE=plan, Phiên 61)

> SBG `MODE=plan` lúc bắt đầu Phiên 61 (cron 2026-12-11 01:00 +08 = UTC
> 2026-12-10 17:00), `date -u +%F` = 2026-12-10 (cùng ngày với Phiên 60 → cùng
> thư mục `journal/2026-12-10/`, mục riêng "Phiên 61" theo §10), main
> `acbbd65` (Phiên 60 close-out, PR #298 squash 2026-12-10T16:46). Kiểm tra
> halt (§0.6): CI main @ `acbbd65` 4/4 success (scan/build-test/kvm/console) —
> xanh; 0 issue `type:security` `priority:p0` mở; host baseline Phiên 60
> unchanged → **không halt**.

## Thu thập (SBG §2)

- API branches: remote chỉ có 2 nhánh — `main` `acbbd65`,
  `fix/console-utf8-files-stage1` `98230bf`.
- PR mở: **0** (`GET /pulls?state=open` = []).
- Scheduled runs @ `2b4b4f7` ngày 10-12 UTC (trước merge P60): unicode-clean-daily
  02:42, cve-daily 03:37, research-log 04:32 — toàn success.
- Runs push @ `acbbd65` 16:46 UTC: ci success + unicode-guard success.
- Nhánh local: sạch (chỉ `main`).

## Quyết định

| branch | ahead/behind | PR | CI | retest | audit | quyết định | lý do |
|---|---|---|---|---|---|---|---|
| fix/console-utf8-files-stage1 | 1/54 | không có PR mở | n/a | n/a | n/a | **KEEP** | nhánh owner — commit `98230bf` author owner 2026-11-27, §0.4 cấm xoá; ledger KEEP từ 2026-11-27. Review lại: 2026-12-17 hoặc khi owner mở PR mới |
| chore/ledger-2026-12-10-p61 (nhánh của phiên này) | 0/n | sẽ mở trong Pha E | sẽ chạy | n/a (journal/docs-only → G3/G4/G6 exempt) | n/a | MERGE theo kế hoạch | PR close-out chỉ đụng `journal/**` + `docs/branch-ledger.md` → SBG §3 miễn G3/G4/G6; G7 không đụng file nhạy cảm |

## MODE=apply (Pha E, dự kiến)

1. MERGE PR close-out Phiên 61 (squash, `--match-head-commit` <head SHA>).
2. DELETE_MERGED: xoá `chore/ledger-2026-12-10-p61` sau khi xác minh.
3. Không DROP nào (không có nhánh rác).
4. Kỳ vọng cuối: remote = `main` + `fix/console-utf8-files-stage1` (owner KEEP).

> Không gộp/xoá gì ở MODE=plan — mọi thực thi chờ Pha E.
