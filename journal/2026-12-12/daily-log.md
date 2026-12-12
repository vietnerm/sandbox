# Daily Log — 2026-12-12

## Phiên 65 — Orchestrator (PROMPT.MD §11, cron 2026-12-13 00:30 +08)

> `date -u +%F` = 2026-12-12 → thư mục ngày mới (Phiên 62–64 dùng 2026-12-11, §10).
> Bắt đầu từ main `fbd8fe5` (Phiên 64 close-out, gồm fix mkosi #306).

### Pha A — Đồng bộ + kế hoạch nhánh

- Sync: main ff-only `fbd8fe5`; PR mở: #302 (head `6fe1887` không đổi), #303
  (head `2bacb58` không đổi), 0 review owner mới; issue mở: #279, #8 (0 comment
  mới từ Phiên 55/p60); CI main 7/7 success → SBG MODE=plan: không halt.
- plan.md Phiên 65: KEEP #302/#303 (G7 + §0.4), KEEP `fix/console-utf8-files-stage1`
  (owner, không PR); dọn nhánh local dư `fix/appliance-mkosi-schema` (đã squash
  `1cca156` ở Phiên 64, remote đã xoá — DELETE_MERGED cục bộ).
- Ghi chú môi trường: instance này không có `gh` CLI → mọi thao tác GitHub qua
  REST API (`curl` + token từ task) — PROMPT §11 luật chung đã cho phép REST
  fallback; lệnh merge squash `PUT /pulls/<n>/merge` với `sha` head 40-hex.

### Pha B/C — PR đang mở (audit — KHÔNG merge: G7)

- Head #302/#303 không đổi từ Phiên 63/64, 0 review owner → **verdict KEEP được
  mang sang** (§11 Pha C cho phép mang verdict khi diff head = rỗng), không đăng
  comment mới (không có dữ kiện mới — tránh noise).
- Trạng thái CI trên head: #302 = `appliance` failure (6 check khác success) —
  đúng dự đoán follow-up Phiên 64 (3 dòng workflow của PR: `pip install mkosi`
  PyPI-fail + `-U` ×2); #303 = 5/5 success, chờ owner approve G7.
- Sau merge #306, đỏ của #302 **chỉ còn** phần workflow trong PR — sửa thuộc
  branch owner, agent không tự push (§0.4).
- Pha C: không có PR nào đủ cổng → không gộp gì.

### Pha D — Research + CVE + validation (0 code PR — GĐ5(e) chờ owner)

- Roadmap GĐ5: (a)–(d), (f) Xong (Phiên 62 + 64); (e) block-on-owner #302; (g)
  block-on-(e). Không còn việc agent-side khả thi không speculative → ngày
  research-only, giữ precedent Phiên 63.
- **Research 1 — systemd-sysupdate vs script A/B (GĐ5-d)** (`research.md`):
  sysupdate ra đời systemd 251 (5/2022); Debian bookworm (252) **không build**
  (manpages bookworm 302-fallback → trixie; filelist systemd-container bookworm
  0 file sysupdate/updatectl); trixie (257) ship trong `systemd-container` +
  `sysupdated` client không đặc quyền (LWN). ⇒ `appliance-update.sh` tự viết là
  bắt buộc trên bookworm (D74 thoả — không phát minh lại vì distro thiếu tool);
  migration path sang sysupdate khi rebase trixie (partition slot B phải tạo lúc
  build qua systemd-repart; sysupdate vẫn experimental upstream).
- **Research 2 — serial console boot-gate** (`research.md`): `console=ttyS0` +
  qemu `-nographic` là đường ưu tiên (ISA serial built-in, không đụng initrd);
  `console=hvc0` cần `virtio_console` module trong initrd (Debian build `=m`,
  unix.SE 751827) + 2 device qemu → chỉ là tối ưu sau; `console=` cuối cùng
  trong cmdline nhận output kernel (lima #1659). Sẵn sàng áp dụng ngay khi job
  `appliance` chạy thật lần đầu.
- CVE daily (Bước 6): cve-check 23 entry toàn watchlist **0 NEW** (đã lưu
  `cve/p65.md|.json`); cve-kernel 14 entry (toàn watchlist, "changed in window"
  4 nhưng NVD chưa phân tích CPE — không tính mới), discovery 2 ngày **0 hit**
  (`cve/p65-kernel.md|.json`); không mở issue security → không chặn merge (§6).
- Validation (Bước 7): escape 10 suites **136 PASS/13 SKIP/0 FAIL** — raw
  evidence byte-identical p64 (chỉ timestamp) `evidence/p65-escape.txt`; web
  **9/9** (`evidence/p65-web.txt`); host baseline **unchanged lần 7 liên tiếp**
  (passwd `21d5de2d…`, bash `223fe856…`, sudo `50d54256…`; shadow denied =
  container) + listeners **6 port infra giống hệt p64** (`evidence/p65-host-baseline.txt`).
- Monitor: #279 — 8 run `ci` trên main từ merge #285 toàn success (mới: #804
  `f2013a7`, #807 `1cca156`, #810 `fbd8fe5`), 0 flake để đo, marker `running`
  MD71 tiếp tục giữ line cuối log sạch; #8 — 0 thay đổi advisory.
- Nghi thức: template PR + labels `phase:5`/`area:appliance` có sẵn từ Phiên 62.

### Pha E — SBG MODE=apply

- MERGE: 0. DROP: 0. DELETE_MERGED: 1 local (`fix/appliance-mkosi-schema` —
  dọn ở Pha A). Remote kỳ vọng: `main` + 3 nhánh KEEP (2 G7 owner + 1 owner).
- Nhánh `chore/ledger-2026-12-12-p65`: journal Phiên 65 (plan/research/cve×4/
  evidence×3/daily-log) + ledger +1 dòng → PR → CI → squash → xoá → verify CI
  main (kết quả thật ghi trong ledger).

### Kế hoạch phiên sau

- Chờ owner: sửa 3 dòng workflow #302 (pip git-URL + bỏ `-U` ×2) + approve G7
  cho #302/#303. Sau merge #302: job `appliance` chạy thật lần đầu — theo dõi
  log; nếu boot-gate không thấy output → áp research 2 (`console=ttyS0` cuối
  cmdline + `-nographic`, không thêm hvc0 ngay); đo image size ≤ 300 MB; tick
  DoD (g).
- #279 monitor (`running MD71`); #8 monitor advisory al8; CVE daily thường;
  research tiếp theo: nếu owner vẫn im lặng → chủ đề systemd-repart (slot B
  lúc build) để chuẩn bị migration sysupdate ghi trong research 1.

=== SDDA REPORT — 2026-12-12 (Phiên 65, orchestrator) ===
Issue xử lý : 0 issue mới; #279/#8 monitor 0 thay đổi
PR mở      : #302 — CI: appliance failure (3 dòng workflow chờ owner) — G7 KEEP; #303 — CI: 5/5 xanh — G7 chờ owner approve
CVE check  : 0 CVE mới (cve-check 23 entry toàn watchlist; cve-kernel 14 entry, discovery 0 hit)
Escape test: PASS (136/13/0 — raw identical p64)
Host       : unchanged lần 7 (passwd/bash/sudo hash khớp; listeners 6 port infra)
Perf       : không chạm runtime (research-only)
Research   : systemd-sysupdate (bookworm không có → script A/B bắt buộc; trixie 257 có) + serial console ttyS0 > hvc0
Daily-log  : journal/2026-12-12/daily-log.md
Trạng thái : GĐ5 (e) BLOCKED-ON-OWNER — vòng §11 trơn, research-only ngày hôm nay (DAY PASS)
================================

## Phiên 66 — Orchestrator (PROMPT.MD §11, cron 2026-12-13 01:00 +08)

> `date -u +%F` = 2026-12-12 → cùng thư mục Phiên 65 (§10). Bắt đầu từ main
> `fb8b926` (Phiên 65 close-out).

### Pha A — Đồng bộ + kế hoạch nhánh

- Sync: main ff-only `fb8b926` (0 commit mới trên remote so với cuối Phiên 65);
  PR mở: #302 (head `6fe1887`), #303 (head `2bacb58`) — 0 thay đổi, 0 review
  owner; issue mở: #279, #8 — 0 thay đổi; CI main 4/4 success → SBG MODE=plan
  không halt. plan.md: addendum Phiên 66 (quyết định KEEP không đổi, verdict
  mang sang — head SHA rỗng diff từ Phiên 65).

### Pha B/C — PR đang mở (audit — KHÔNG merge: G7)

- Head #302/#303 không đổi; CI trên head không đổi (#302 appliance failure —
  chờ owner sửa 3 dòng workflow; #303 5/5 xanh chờ approve). 0 comment mới
  (không có dữ kiện mới). Pha C: 0 merge.

### Pha D — Research + CVE + validation (0 code PR — GĐ5(e) chờ owner)

- **Research systemd-repart slot-B lúc build** (`research.md` Phiên 66):
  mkosi output `disk` đã chạy repart từ trước (issue #1228) — slot B là drop-in
  `mkosi.repart/` (`RepartDirectories=`), 3-file chuẩn (00-esp + 10-root label
  `minictos_@v` + 15-empty placeholder đúng cỡ root — nixcademy pattern);
  sysupdate `InstancesMax=2` + MatchPattern theo label; A/B cần GPT
  auto-discovery thay `root=` tĩnh (mkosi #2024); repart build được
  **unprivileged** (repart.d(5)) — khớp rootless; **cẩn trọng**: placeholder
  `_empty` phình stat-size ảnh ~2× nếu không sparse → phải đo `du` + `stat`
  khi tick DoD (g), gate ≤ 300 MB.
- CVE daily (Bước 6): cve-check 23 entry toàn watchlist **0 NEW**; cve-kernel
  14 entry (toàn watchlist), discovery 2 ngày **0 hit** — identical p65
  (`cve/p66.md|.json`, `cve/p66-kernel.md|.json`); không mở issue security.
- Validation (Bước 7): escape 10 suites **136 PASS/13 SKIP/0 FAIL** — raw
  identical p65 (chỉ timestamp) `evidence/p66-escape.txt`; web **9/9**
  (`evidence/p66-web.txt`); host baseline **unchanged lần 8 liên tiếp**
  (passwd `21d5de2d…`, bash `223fe856…`, sudo `50d54256…`) + listeners 6 port
  infra (`evidence/p66-host-baseline.txt`).
- Monitor: #279 — 0 run `ci` mới trên main từ `fb8b926`, 8/8 success; #8 —
  0 thay đổi advisory.

### Pha E — SBG MODE=apply

- MERGE: 0. DROP: 0. DELETE_MERGED: 0 (không nhánh nào gộp hôm nay ngoài
  chính nhánh ledger này). Remote kỳ vọng: `main` + 3 nhánh KEEP.
- Nhánh `chore/ledger-2026-12-12-p66`: journal Phiên 66 (plan addendum/
  research addendum/cve p66×4/evidence p66×3/daily-log) + ledger +1 dòng →
  PR → CI → squash → xoá → verify CI main (kết quả thật ghi trong ledger).

### Kế hoạch phiên sau

- Như Phiên 65: chờ owner (#302 3 dòng workflow + G7 #302/#303). Sau merge
  #302: job `appliance` lần đầu — log-first; boot-gate fallback `console=ttyS0`
  (research p65); đo size ≤ 300 MB; tick DoD (g).
- Research tiếp (nếu vẫn block-on-owner): sparse-behaviour của repart placeholder
  (`15-empty.conf`) — xác thực bằng cách build thử image none+repart-definitions
  trên máy dev (không cần KVM/bwrap cho bước repart) nếu mkosi zipapp khả dụng;
  hoặc quay về monitor thuần nếu không chạy được.

=== SDDA REPORT — 2026-12-12 (Phiên 66, orchestrator) ===
Issue xử lý : 0 issue mới; #279/#8 monitor 0 thay đổi
PR mở      : #302 — CI: appliance failure (chờ owner) — G7 KEEP; #303 — CI: 5/5 — G7 chờ owner approve
CVE check  : 0 CVE mới (cve-check 23 entry; cve-kernel 14 entry, discovery 0 hit)
Escape test: PASS (136/13/0 — raw identical p65)
Host       : unchanged lần 8 (listeners 6 port infra)
Perf       : không chạm runtime (research-only)
Research   : systemd-repart slot-B drop-in (mkosi.repart/ 3-file; InstancesMax=2; sparse size-gate caveat)
Daily-log  : journal/2026-12-12/daily-log.md
Trạng thái : GĐ5 (e) BLOCKED-ON-OWNER — vòng §11 trơn (DAY PASS)
================================
