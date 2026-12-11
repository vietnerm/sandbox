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

---

# Branch Plan — 2026-12-11 (SBG MODE=plan, Phiên 63 — cron 2026-12-12 00:30 +08)

> SBG `MODE=plan` lúc bắt đầu Phiên 63, `date -u +%F` = 2026-12-11 (cùng thư
> mục journal với Phiên 62 — nhiều phiên cùng ngày, §10). main `7a297cb`
> (PR #301 GĐ5 a→g scaffold, squash Phiên 62). Kiểm tra halt (§0.6): CI main
> @ `7a297cb` success (push ci + unicode-guard + scheduled research-log) —
> xanh; 0 issue `type:security` `priority:p0` mở; host baseline phiên trước
> unchanged (xác minh lại ở Pha D) → **không halt**.

## Thu thập (SBG §2)

- Remote: `main` `7a297cb`, `feat/appliance-gd5-ci-job` `6fe1887` (PR #302),
  `feat/gd5-current-phase-prompt` `2bacb58` (PR #303),
  `fix/console-utf8-files-stage1` `98230bf` (owner KEEP).
- PR mở: #302 (ci appliance — **CI ĐỎ**: job `appliance` step "install mkosi
  + qemu" fail — `pip install mkosi` → "No matching distribution found
  (from versions: none)": PyPI không còn host mkosi; root-cause + khuyến nghị
  đã audit, comment PR), #303 (PROMPT.MD §8 — CI xanh @ `2bacb58`).
- Cả 2 PR author = `vietnerm` (người) → §0.4 cấm xoá nhánh.

## Quyết định

| branch | PR | CI | quyết định | lý do |
|---|---|---|---|---|
| feat/appliance-gd5-ci-job | #302 | ĐỎ (appliance job — pip mkosi) | **KEEP** | PR do người tạo (§0.4) + G7 (`.github/workflows/**`) cần owner approve + G2 đỏ (root-cause đã audit); xem lại: khi owner sửa workflow/approve |
| feat/gd5-current-phase-prompt | #303 | xanh (ci + unicode-guard + perf-guard) | **KEEP** | PR do người tạo (§0.4) + G7 (`PROMPT.MD`) cần owner approve; G1/G2/G5 PASS; xem lại: khi owner review |
| fix/console-utf8-files-stage1 | không có PR mở | n/a | **KEEP** | nhánh owner — như các phiên trước (§0.4, `98230bf`) |
| chore/ledger-2026-12-11-p63 (nhánh phiên này) | sẽ mở trong Pha E | sẽ chạy | MERGE theo kế hoạch | journal/docs-only → miễn G3/G4/G6, không đụng file G7 |

## MODE=apply (Pha E, dự kiến)

1. MERGE PR ledger (squash) sau CI xanh — journal 2026-12-11 (append Phiên 63:
   plan/research/daily-log + cve/p63×4 + evidence/p63×3) + docs/branch-ledger.md.
2. KHÔNG merge #302/#303 (G7 chờ owner approve; #302 còn G2 đỏ).
3. DELETE_MERGED nhánh ledger sau merge.
4. Kỳ vọng cuối: remote = `main` + 2 nhánh G7 của owner + owner KEEP.

> Không gộp/xoá gì ở MODE=plan — mọi thực thi chờ Pha E.


---

# Branch Plan — 2026-12-11 (SBG MODE=plan, Phiên 64 — cron 2026-12-12 01:00 +08)

> SBG `MODE=plan` lúc bắt đầu Phiên 64, `date -u +%F` = 2026-12-11 (phiên thứ 3
> trong ngày — §10). main `f2013a7` (Phiên 63 close-out, PR #304 squash).
> Halt check (§0.6): CI main @ `f2013a7` 4/4 success — xanh; 0 issue
> security p0 mở; host baseline unchanged → **không halt**.

## Thu thập (SBG §2)

- Remote: `main` `f2013a7`, `feat/appliance-gd5-ci-job` `6fe1887` (PR #302 —
  head không đổi sau Phiên 63), `feat/gd5-current-phase-prompt` `2bacb58`
  (PR #303 — không đổi), `fix/console-utf8-files-stage1` `98230bf` (owner).
- PR mở: #302 (CI ĐỎ — root-cause đã audit Phiên 63 + follow-up Phiên 64),
  #303 (CI xanh, G7 chờ owner). **0 review mới** của owner.
- Nhánh kế hoạch thêm trong phiên: `fix/appliance-mkosi-schema` (PR fix cho
  issue #305 — không file G7).

## Quyết định

| branch | PR | CI | quyết định | lý do |
|---|---|---|---|---|
| feat/appliance-gd5-ci-job | #302 | ĐỎ (chưa re-run trên head cũ) | **KEEP** | PR của người (§0.4) + G7; đã audit + 2 comment SIA (root-cause pip + follow-up cờ -U/gpt_ext4); owner cần sửa 3 dòng workflow; xem lại khi owner push/approve |
| feat/gd5-current-phase-prompt | #303 | xanh `2bacb58` | **KEEP** | PR của người (§0.4) + G7 (`PROMPT.MD`) chờ owner review; G1/G2/G5 PASS |
| fix/console-utf8-files-stage1 | không PR | n/a | **KEEP** | nhánh owner (§0.4, `98230bf`) |
| fix/appliance-mkosi-schema (nhánh Phiên 64) | #306 | sẽ chạy | MERGE theo kế hoạch | Closes #305; không file G7; SCR/SIA đầy đủ |
| chore/ledger-2026-12-11-p64 (nhánh Phiên 64) | sẽ mở | sẽ chạy | MERGE theo kế hoạch | journal/docs-only → miễn G3/G4/G6 |

## MODE=apply (Pha E, dự kiến)

1. MERGE #306 (squash) sau CI xanh — fix mkosi schema + guard (Closes #305).
2. MERGE PR ledger (squash) — journal Phiên 64 + cve/p64 + evidence/p64 + ledger.
3. KHÔNG merge #302/#303 (G7). DELETE_MERGED 2 nhánh phiên sau merge.
4. Kỳ vọng cuối: remote = `main` + 2 nhánh G7 owner + owner KEEP.

> Không gộp/xoá gì ở MODE=plan — mọi thực thi chờ Pha E.
