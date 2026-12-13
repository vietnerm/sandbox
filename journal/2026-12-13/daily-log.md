# Daily Log — 2026-12-13

## Phiên 67 — Orchestrator (cron 2026-12-14 00:30 +08; ngày UTC `2026-12-13`)

### Pha A — Đồng bộ + kế hoạch nhánh

- Sync main `61fb235` (PR #309 ledger Phiên 66 — phiên trước cron 2026-12-13
  01:00 +08 đã đóng; phiên này đánh số **67**).
- Issue mở: #302/#303 (PR-G7 chờ owner), #279 (CI flake watch), #8 (kernel
  advisory watch) — **0 issue mới**, 0 comment/review owner mới trên #302/#303
  (REST 2026-12-13T16:35Z). Heads không đổi: #302 `6fe1887`, #303 `2bacb58`.
- SBG **MODE=plan** → `branch/plan.md`: 3 nhánh KEEP (G7/chờ owner; lần
  thứ 4 liên tiếp cho #302/#303 — SBG không tự DROP, §0.4), halt check PASS
  (CI main `61fb235` 4 workflow xanh).

### Pha B/C — PR đang mở

- Không có PR agent gộp được: #302 CI đỏ (3 dòng workflow chỉ owner sửa
  được — pip mkosi PyPI fail + `-U` ×2), #303 chờ owner approve G7. Verdict
  SCR/SIA @ p63 mang sang (head SHA không đổi — xác minh lại bằng REST).
- 0 vòng B1/B2/B3 cần chạy lại; không comment mới trên PR (tránh spam owner —
  đã có follow-up p63/p64).

### Pha D — Việc mới (research-only, GĐ5 (e) vẫn block-on-owner)

- Triage (Bước 2): 0 issue mới; #279: 14 run `ci` trên main từ merge #285
  (`ac51e88`) toàn **success**, 0 flake (mới: ci #816 @ `61fb235`); #8: 0
  thay đổi (0 comment, advisory al8 chưa công bố).
- Research (Bước 4): **sparse image mkosi/repart — stat vs du, quy tắc
  size-gate DoD (g)** (`research.md` mục Phiên 67):
  - mkosi 27.1/28~devel (venv trong sandbox): disk dùng `mkosi.repart/` khi
    có (line 3992); gọi `systemd-repart --empty=allow/--empty=create
    --size=auto`, không truyền `--discard`.
  - systemd main `src/repart/repart.c`: `--size=auto` = tổng
    `partition_min_size()` (= `SizeMinBytes` mỗi definition); default
    `arg_discard=true` → **ftruncate = sparse** (fallocate chỉ khi
    `--discard=no`); partition temp files cũng ftruncate; có PUNCH_HOLE chủ
    động. `CopyBlocks=auto` = clone partition cùng GPT type (runtime block
    device; refuse `--root=` EPERM).
  - Kết luận: placeholder slot B phình **stat** (apparent) chứ không phình
    `du`; demo đo: sparse 2 GiB + 1 MiB data → stat 2048 MB, du 1.0 MB.
  - Áp dụng: gate DoD (g) = ghi cả hai số; A/B không cần placeholder to
    build-time — slot B nhỏ + first-boot repart drop-in `/usr/lib/repart.d/`
    `CopyBlocks=auto` clone → update script A/B chỉ `dd` vào slot B (resolves
    migration plan D74 + p66); trade-off first boot chậm 1×copy, one-time.
  - Nguồn: mkosi source (venv) + systemd raw main 2026-12-13 + demo cục bộ.
- CVE check (Bước 6): cve-check 23 entry **toàn watchlist 0 NEW**;
  cve-kernel 14 entry (toàn watchlist), discovery 2 ngày **0 hit** —
  identical p65/p66 (`cve/p67.md|.json`, `cve/p67-kernel.md|.json`); không
  mở issue security.
- Validation (Bước 7): escape 10 suites **136 PASS/13 SKIP/0 FAIL** — raw
  identical p58→p66 `evidence/p67-escape.txt`; web **9/9**
  (`evidence/p67-web.txt`); host baseline **unchanged lần 9 liên tiếp**
  (passwd `21d5de2d…`, bash `223fe856…`, sudo `50d54256…`, shadow DENIED
  như thường) + listeners 6 port infra (`evidence/p67-host-baseline.txt`).

### Pha E — SBG MODE=apply

- MERGE: 0. DROP: 0. DELETE_MERGED: 0 (chỉ nhánh ledger này gộp hôm nay).
  Remote kỳ vọng: `main` + 3 nhánh KEEP (2 G7-owner + owner-utf8).
- Nhánh `chore/ledger-2026-12-13-p67`: journal Phiên 67 (plan/research/cve
  p67×4/evidence p67×3/daily-log) + ledger +1 dòng → PR → CI → squash →
  xoá → verify CI main (kết quả thật ghi trong ledger).

### Kế hoạch phiên sau

- Như p65/p66: chờ owner (#302 3 dòng workflow + G7 #302/#303). Sau merge
  #302: job `appliance` lần đầu — log-first; boot-gate `console=ttyS0,115200`
  fallback `console=hvc0` (p64); size-gate = stat + du (p67); tick DoD (g).
- Research tiếp (nếu vẫn block): xác thực runtime first-boot repart
  (`/usr/lib/repart.d/` + `CopyBlocks=auto`) bằng cách đọc
  `systemd-repart.service` unit upstream + `repart.d(5)` first-boot section;
  hoặc monitor thuần.

=== SDDA REPORT — 2026-12-13 (Phiên 67, orchestrator) ===
Issue xử lý : 0 issue mới; #279/#8 monitor 0 thay đổi
PR mở      : #302 — CI: appliance failure (chờ owner) — G7 KEEP; #303 — CI: 5/5 — G7 chờ owner approve
CVE check  : 0 CVE mới (cve-check 23 entry; cve-kernel 14 entry, discovery 0 hit)
Escape test: PASS (136/13/0 — raw identical p58→p66)
Host       : unchanged lần 9 (listeners 6 port infra)
Perf       : không chạm runtime (research-only)
Research   : sparse stat-vs-du + CopyBlocks=auto first-boot A/B (mkosi+repart.c source)
Daily-log  : journal/2026-12-13/daily-log.md
Trạng thái : GĐ5 (e) BLOCKED-ON-OWNER — vòng §11 trơn (DAY PASS)
================================

---

## Phiên 68 — Orchestrator (cron 2026-12-14 01:00 +08; ~25 phút sau p67; cùng ngày UTC 2026-12-13)

### Pha A — Đồng bộ + kế hoạch nhánh

- Sync main `780c152` (ledger Phiên 67 vừa merge) — phiên này đánh số **68**,
  cùng thư mục `journal/2026-12-13/` (§10: nhiều phiên một ngày dùng chung).
- 0 issue mới; owner: 0 comment/review mới trên #302/#303 (REST
  2026-12-13T17:00Z); heads không đổi `6fe1887`/`2bacb58`.
- SBG MODE=plan → `branch/plan.md` addendum Phiên 68: 3 KEEP như p67 (lần
  thứ 5 liên tiếp cho #302/#303); halt check PASS (ci #819 + unicode-guard
  #453 xanh trên `780c152`).

### Pha B/C — PR đang mở

- Không có PR gộp được: #302 đỏ chờ owner (3 dòng workflow), #303 G7 chờ
  owner approve. Verdict p63 mang sang (head không đổi). 0 vòng B1–B3, 0
  comment mới.

### Pha D — Việc mới (research-only)

- Monitor: #279 — 15 run `ci` trên main từ merge #285 toàn success (mới:
  #819 @ `780c152`); #8 — 0 thay đổi.
- Research (Bước 4): **first-boot repart khả thi trên bookworm** (nghiên cứu
  `research.md` mục Phiên 68):
  - Sửa/supplement p65: Debian bookworm package `systemd` 252.39 **CÓ ship
    `/bin/systemd-repart`** + unit `systemd-repart.service` + man
    `repart.d(5)` — chỉ thiếu **sysupdate** (kết luận D74 giữ nguyên: script
    A/B tự viết vẫn cần cho việc update bundle).
  - Unit bookworm 252.39 (sources.debian.org): initrd-oriented
    (`DefaultDependencies=no`, `After=initrd-usr-fs.target`,
    `Before=initrd-root-fs.target`), `ConditionDirectoryNotEmpty=|/usr/lib/repart.d`,
    `ExecStart=systemd-repart --dry-run=no` (exit 76/77 không phải lỗi).
  - Áp dụng: appliance mkosi bookworm + Bootable=yes → drop-in
    `/usr/lib/repart.d/10-root-b.conf` (`CopyBlocks=auto`) xử lý trong
    window root chưa mount → clone A→B an toàn; drop-in đặt vào image qua
    `mkosi.extra/usr/lib/repart.d/` (khác `mkosi.repart/` build-time);
    verify log-first khi job appliance chạy: initrd có systemd-repart?
    Fallback nếu initrd không systemd: script update tự tạo partition + dd
    + fsck verify (rootless constraint áp cho runtime minict, không chặn
    tool bảo trì appliance chạy root trong system unit).
  - Nguồn: packages.debian.org filelist + sources.debian.org unit 252.39 +
    systemd main unit (fetch p68).
- CVE check (Bước 6): cve-check 23 entry toàn watchlist **0 NEW**;
  cve-kernel 14 entry (toàn watchlist), discovery 2 ngày **0 hit** —
  identical p65→p67 (`cve/p68.md|.json`, `cve/p68-kernel.md|.json`).
- Validation (Bước 7): escape 10 suites **136 PASS/13 SKIP/0 FAIL** (raw
  identical p58→p67) `evidence/p68-escape.txt`; web **9/9**
  (`evidence/p68-web.txt`); host baseline **unchanged lần 10** (passwd
  `21d5de2d…`, bash `223fe856…`, sudo `50d54256…`) + listeners 6 port infra
  (`evidence/p68-host-baseline.txt`).

### Pha E — SBG MODE=apply

- MERGE: 0. DROP: 0. DELETE_MERGED: 0 (chỉ nhánh ledger). Remote kỳ vọng:
  `main` + 3 nhánh KEEP.
- Nhánh `chore/ledger-2026-12-13-p68`: journal Phiên 68 (plan addendum/
  research addendum/cve p68×4/evidence p68×3/daily-log +1 mục) + ledger +1
  dòng → PR → CI → squash → xoá → verify CI main (kết quả thật trong ledger).

### Kế hoạch phiên sau

- Như p65–p68: chờ owner (#302 + G7 #302/#303). Sau merge #302: job
  `appliance` lần đầu — log-first; boot-gate serial; size-gate stat+du (p67);
  initrd có repart? (p68); tick DoD (g).
- Research nếu vẫn block: đọc `repart.d(5)` bookworm (252) đối chiếu drop-in
  keys được hỗ trợ ở v252 (`CopyBlocks=auto`, `Weight=`, `SizeMinBytes`) —
  đảm bảo drop-in dùng keys có sẵn trên 252, không phải keys mới của v28.

=== SDDA REPORT — 2026-12-13 (Phiên 68, orchestrator) ===
Issue xử lý : 0 issue mới; #279/#8 monitor 0 thay đổi
PR mở      : #302 — CI: appliance failure (chờ owner) — G7 KEEP; #303 — CI: 5/5 — G7 chờ owner approve
CVE check  : 0 CVE mới (cve-check 23 entry; cve-kernel 14 entry, discovery 0 hit)
Escape test: PASS (136/13/0 — raw identical p58→p67)
Host       : unchanged lần 10 (listeners 6 port infra)
Perf       : không chạm runtime (research-only)
Research   : first-boot repart trên bookworm — binary + unit CÓ ship 252.39 (initrd-oriented); erratum p65
Daily-log  : journal/2026-12-13/daily-log.md
Trạng thái : GĐ5 (e) BLOCKED-ON-OWNER — vòng §11 trơn (DAY PASS)
================================
