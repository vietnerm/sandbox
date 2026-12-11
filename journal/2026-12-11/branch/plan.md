# Branch Plan — 2026-12-11 (SBG MODE=plan, Phiên 62 — owner-driven)

> SBG `MODE=plan` lúc bắt đầu Phiên 62, `date -u +%F` = 2026-12-11 (cron
> chuyển ngày), main `cc119aa` (Phiên 61 close-out, PR #299 squash
> 2026-12-10T17:0x). Kiểm tra halt (§0.6): CI main @ `cc119aa` 4/4 success
> (scan/build-test/kvm/console) — xanh; 0 issue `type:security` `priority:p0`
> mở; host baseline phiên trước unchanged → **không halt**.

## Chỉ thị owner (khác cron bình thường)

Owner nhắn trực tiếp 2026-12-11: **"anh nghĩ là phân tích và làm luôn GD5 nha"**
→ quyết hướng A của #294: mở GĐ5 Appliance OS. Manifest §8 đã được thỏa mãn
(dừng hỏi owner qua #294 ngày 2026-12-08 → owner trả lời 2026-12-11).

## Thu thập (SBG §2)

- API branches: remote chỉ có 2 nhánh — `main` `cc119aa`,
  `fix/console-utf8-files-stage1` `98230bf`.
- PR mở lúc bắt đầu: **0**.
- Runs push @ `cc119aa` (merge Phiên 61): ci success + unicode-guard success.

## Quyết định

| branch | ahead/behind | PR | CI | retest | audit | quyết định | lý do |
|---|---|---|---|---|---|---|---|
| fix/console-utf8-files-stage1 | 1/55 | không có PR mở | n/a | n/a | n/a | **KEEP** | nhánh owner — commit `98230bf` author owner 2026-11-27, §0.4 cấm xoá; review lại: 2026-12-17 hoặc khi owner mở PR mới |
| feat/appliance-gd5-a-to-g (nhánh phiên này, PR A) | 0/n | sẽ mở trong Pha E | sẽ chạy | n/a (roadmap/journal/docs + Makefile + tools/appliance/** — không đụng file G7) | n/a | MERGE theo kế hoạch | không đụng `.github/workflows/**`, `PROMPT.MD`, `*_PROMPT.md` → không G7; G1–G6 kiểm thường |
| feat/appliance-gd5-ci-job (PR B) | 0/n | sẽ mở | sẽ chạy | n/a | n/a | **MERGE CHỈ KHI OWNER APPROVE** | đụng `.github/workflows/ci.yml` → G7 bắt buộc review người |
| feat/gd5-current-phase-prompt (PR C) | 0/n | sẽ mở | sẽ chạy | n/a | n/a | **MERGE CHỈ KHI OWNER APPROVE** | đụng `PROMPT.MD` → G7 bắt buộc review người |

## MODE=apply (Pha E, dự kiến)

1. MERGE PR A (squash) sau CI xanh — roadmap GĐ5 a→g + journal 2026-12-11 +
   tools/appliance scaffold + docs/appliance.md + Makefile targets.
2. PR B (CI job appliance) + PR C (PROMPT.MD §8): mở draft-ready + **request
   review owner** — KHÔNG tự merge (G7).
3. DELETE_MERGED các nhánh sau merge (PR A); nhánh PR B/C giữ tới khi owner
   approve và merge.
4. Kỳ vọng cuối: remote = `main` + `fix/console-utf8-files-stage1` (owner
   KEEP) + 2 nhánh G7 chờ review.

> Không gộp/xoá gì ở MODE=plan — mọi thực thi chờ Pha E.
