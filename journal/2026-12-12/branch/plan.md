# SBG Plan — 2026-12-12 (Phiên 65, MODE=plan)

Sync tại `fbd8fe5` (Phiên 64 close-out + fix mkosi schema #306 đã merge). Main CI xanh
7/7 (build-test, check, clean, console, cve, kvm, scan). Không issue security p0 mở.
→ Không dừng (halt = không).

## Bảng xét nhánh

| branch | ahead/behind | PR | CI | retest | audit | quyết định | lý do |
|---|---|---|---|---|---|---|---|
| feat/appliance-gd5-ci-job | 1/4 | #302 (open, G7) | appliance **failure** (6 check khác success) @ `6fe1887` | n/a — verdict giữ từ p63/p64 (head không đổi: 6fe1887) | KEEP | G7 đụng `.github/workflows/**` + CI đỏ job `appliance` (3 dòng workflow: pip-mkosi git-URL + `-U` ×2) — chờ owner sửa + approve; §0.4 PR của owner account (vietnerm), không tự DROP. KEEP lần 3 liên tiếp (p63, p64, p65) → SBG đề xuất: nếu owner không phản hồi tới 3 lần KEEP nữa → nhắc owner qua issue `type:chore`, không DROP |
| feat/gd5-current-phase-prompt | 1/4 | #303 (open, G7) | 5/5 success @ `2bacb58` | n/a — verdict giữ từ p63/p64 (head không đổi) | KEEP | G7 đụng `PROMPT.MD` — CI xanh nhưng chỉ gộp khi có review approve của người; chờ owner. §0.4 không DROP |
| fix/console-utf8-files-stage1 | 1/58 | (không PR mở) | n/a @ `98230bf` | n/a | KEEP | Nhánh owner-side (commit author "Claude", 2026-11-27), không PR, giữ theo precedent ledger từ p60+; không thuộc scope agent |

## Ghi chú Pha B/C

- Cả hai PR G7 có head SHA **không đổi** so với audit p63 (SIA comment) + p64 (follow-up
  #302: cờ `-U` + `gpt_ext4` sẽ fail tiếp cho tới khi owner sửa 3 dòng workflow) →
  **verdict KEEP được mang sang**, không đăng comment mới (không có dữ kiện mới).
- Sau khi #306 merge (Phiên 64), `mkosi.conf` + `Makefile` trên main đã schema v25+;
  đỏ của #302 giờ **chỉ còn** phần workflow của chính PR (pip PyPI fail + `-U` ×2 trong
  bước run). Sửa thuộc branch PR → owner quyết.
- Pha C: không có PR nào đủ cổng G7 → **không gộp gì**. DELETE_MERGED: nhánh local
  `fix/appliance-mkosi-schema` (đã squash `1cca156` ở p64, remote đã xoá) đã dọn cục bộ.

## Kỳ vọng cuối phiên (MODE=apply)

Remote: `main` + 3 nhánh KEEP (như bảng). PR ledger Phiên 65 (`chore/ledger…p65`)
squash rồi nhánh tự xoá.


---

## Addendum Phiên 66 — SBG MODE=plan (cron 01:00 +08, cùng ngày 2026-12-12)

Re-sync tại main `fb8b926` (Phiên 65 close-out, CI main 4/4 success). Head #302
(`6fe1887`) / #303 (`2bacb58`) **không đổi**, 0 review owner mới; #279/#8 0 thay
đổi; remote: `main` + 3 nhánh KEEP như bảng trên. → Không halt, quyết định
**KHÔNG đổi**: #302 KEEP (G7 + CI appliance đỏ — 3 dòng workflow chờ owner),
#303 KEEP (G7 chờ approve), fix/console-utf8 KEEP (owner). Verdict mang sang
(head SHA rỗng diff từ Phiên 65). Pha C: 0 merge. Plan Phiên 66: research
systemd-repart (slot B lúc build — chuẩn bị migration sysupdate theo p65) +
CVE daily p66 + validation p66 + close-out ledger p66.
