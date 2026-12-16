# Daily Log — 2026-12-15

## Phiên 71 — Orchestrator (bắt đầu 2026-12-15T03:45 UTC theo user prompt "tùy em quyết định", bị gián đoạn ở Pha A — chỉ sync + state check, 0 artifact; cron 2026-12-16 00:30 +08 = 16:30 UTC **tiếp tục từ Pha A** theo luật quota §11; ~23.5h sau p70; ngày UTC mới)

### Pha A — Đồng bộ + kế hoạch nhánh

- Sync main `917e8ba` (ledger Phiên 70 vừa merge) — phiên đánh số **71**,
  thư mục ngày mới `journal/2026-12-15/` (ngày thật `date -u +%F`).
- 0 issue mới (chỉ #279 p3, #8 p2); owner: 0 comment/review mới trên #302/#303
  (REST 2026-12-15T03:45Z + 16:32Z, mốc so sánh 2026-12-14T17:15Z); heads không
  đổi `6fe1887`/`2bacb58`; remote = `main` + 3 nhánh KEEP.
- SBG MODE=plan → `branch/plan.md` Phiên 71: 3 nhánh KEEP (#302/#303 lần thứ 8
  liên tiếp); halt check PASS (ci #829 + unicode-guard #460 success trên
  `917e8ba`; scheduled mới nhất research-log #27 18:02Z + cve-daily #33 17:00Z
  + unicode-clean-daily #26 14:58Z (2026-12-14) toàn success; scheduled của
  12-15 chưa fire lúc kiểm 16:32–16:49Z — scheduler trễ ~14–15h như các ngày
  trước).

### Pha B/C — PR đang mở

- Không có PR gộp được: #302 đỏ chờ owner (3 dòng workflow: pip mkosi git-URL +
  bỏ `-U` ×2 — chỉ owner sửa được, `.github/workflows` là G7), #303 G7 chờ
  owner approve. Verdict p63 mang sang (head không đổi). 0 vòng B1–B3, 0
  comment mới.

### Pha D — Việc mới (research-only + baseline event)

- Monitor: #279 — 19 run `ci` trên main từ merge #285 (`ac51e88`) toàn success
  (mới: #829 @ `917e8ba`, attempt=1), 0 flake; #8 — 0 thay đổi (upd 2026-11-17).
- Research (Bước 4): **`--offline=` của systemd-repart — build disk không
  loop/root** (`research.md` Phiên 71, code-verified 2 upstream):
  - mkosi v20.2 (config.py:1745): `[Output] RepartOffline=` **default True**
    ("Build disk images without using loopback devices"); `make_image()`
    (:2571) truyền `--offline=` + sandbox `devices=not offline` (bind staging/
    root/definitions); `RepartOffline=no` **die với non-root** (:3534); yêu
    cầu repart build host **≥ v254** (:2190) — khớp: `--offline` mới có từ
    v254 (v252 repart.c: **0 match "offline"**).
  - systemd v255 (build host noble): offline=yes → bỏ loop, ghi fs vào
    **temp file thường** rồi copy/reflink vào image (comment gốc "run in
    containers and without needing root privileges", :3578+); populate
    `CopyFiles=` qua **cây staging + option `--root=` của mkfs** (context_mkfs
    :4782+), ma trận `mkfs_supports_root_option` = ext2/3/4|btrfs|vfat|xfs
    (mkfs-util.c:46) → **ext4 root + vfat ESP populate được offline**; vfat
    dùng **mtools `mcopy`** (:104) → watch-item CI mới: runner cần `mtools`.
  - Runtime v252 không dính flag (clone slot B chạy mode block-device mặc định
    ở root context) — mọi kết luận p69/p70 về v252 giữ nguyên. Áp dụng:
    checklist v2 **thêm `mtools` + ghim `RepartOffline=yes` tường minh**.
- **Host baseline ĐỔI lần 2 trong 3 phiên**: cả 3 hash **flip về bộ cũ**
  (passwd `21d5de2d…`, bash `223fe856…`, sudo `50d54256…` = pin p58→p68),
  khác pin D93 (23f61ac8…/9c5c8755…/ca45d302… đo p69+p70). Forensic
  (`evidence/p71-host-baseline.txt`): boot 16:29:56Z, mtime 0 file sau boot —
  passwd mtime **2026-12-04 04:45:21 trùng từng giây mtime build D93** (2 image
  khác nội dung cùng mtime → pipeline ghim mtime; **hash mới là dấu hiệu
  version, mtime chỉ để loại trừ sửa trong phiên**); kernel/listeners 6 port/
  shadow DENIED/process 12 bất biến → **benign — pool image không đồng nhất**
  (revert/đa node), không phải tamper. Decision **D94**: re-pin bộ cũ, counter
  reset = 1; luật mới: hash flip giữa 2 bộ đã biết = pool drift, chỉ mở issue
  security khi hash ngoài 2 bộ đã biết / mtime trong phiên / listeners-shadow
  bất thường. Không mở issue security.
- CVE check (Bước 6): cve-check 23 entry **0 NEW** (set identical p70 —
  `cve/p71.md|.json`); cve-kernel 14 entry (5.10.134 + 3 line), discovery 2
  ngày **0 hit** — identical p65→p70 (`cve/p71-kernel.md|.json`); không mở
  issue security.
- Validation (Bước 7): escape 10 suites **142 PASS/13 SKIP/0 FAIL** (7 SKIP
  env + 6 SKIP cg; raw identical p69/p68) `evidence/p71-escape.txt`; web
  **9/9** (`evidence/p71-web.txt`).

### Pha E — SBG MODE=apply

- MERGE: 0 (ngoài PR ledger này). DROP: 0. DELETE_MERGED: chỉ nhánh ledger
  sau khi gộp. Remote kỳ vọng: `main` + 3 nhánh KEEP (2 G7-owner + owner-utf8).
- Nhánh `chore/ledger-2026-12-15-p71`: journal Phiên 71 (plan/research/
  D94/cve p71×4/evidence p71×3/daily-log) + ledger +1 dòng → PR → CI →
  squash → xoá → verify CI main (kết quả thật ghi trong ledger).

### Kế hoạch phiên sau

- Như p65→p71: chờ owner (#302 3 dòng workflow + G7 #302/#303). Sau merge
  #302 áp checklist cấu hình v2 (đã bổ sung: `mtools` trên runner + ghim
  `[Output] RepartOffline=yes`; mkosi.repart 00-esp + 50-root
  `PaddingMinBytes=2G`; mkosi.extra 60/70-root drop-in + unit
  `repart-slot-b.service`; size-gate stat + du; log-first tree < 2G?).
- Nếu vẫn block: soạn **spec cấu hình v2 hoàn chỉnh** (nội dung từng file
  `mkosi.repart/00-esp.conf`, `50-root.conf`, `mkosi.extra/usr/lib/repart.d/
  60-root-a.conf`, `70-root-b.conf`, `repart-slot-b.service` + gate size-gate)
  trong journal thành bản sẵn-sánh-dán khi #302 merge; hoặc research mkosi
  sandbox (bwrap) cho bước repart — quyền user-ns cần trên runner.

=== SDDA REPORT — 2026-12-15 (Phiên 71, orchestrator) ===
Issue xử lý : 0 issue mới; #279/#8 monitor 0 thay đổi
PR mở      : #302 — CI: appliance failure (chờ owner) — G7 KEEP; #303 — CI: 5/5 — G7 chờ owner approve
CVE check  : 0 CVE mới (cve-check 23 entry; cve-kernel 14 entry, discovery 0 hit)
Escape test: PASS (142/13/0 — raw identical p69/p68)
Host       : ĐỔI — benign (pool image revert về build cũ, D94); re-pin lần 1
Perf       : không chạm runtime (research-only)
Research   : --offline= mkosi v20.2 × systemd v252/v255 — CI build disk không loop/root là default (RepartOffline=yes); CopyFiles= populate offline qua mkfs --root=; vfat cần mtools; runtime v252 không dính flag
Daily-log  : journal/2026-12-15/daily-log.md
Trạng thái : GĐ5 (e) BLOCKED-ON-OWNER — vòng §11 trơn (DAY PASS)
================================

---

## Phiên 72 — Orchestrator (cron 2026-12-16 01:00 +08 = 2026-12-15 17:00 UTC; ~1 giờ sau p71; cùng ngày UTC — append vào cùng thư mục)

### Pha A — Đồng bộ + kế hoạch nhánh

- Sync main `afa5c61` (ledger Phiên 71 vừa merge) — phiên đánh số **72**.
- 0 issue mới (chỉ #279 p3, #8 p2); owner: 0 comment/review mới trên #302/#303
  (REST 2026-12-15T17:09Z, mốc so sánh 16:32Z); heads không đổi
  `6fe1887`/`2bacb58`; remote = `main` + 3 nhánh KEEP.
- SBG MODE=plan → `branch/plan.md` addendum Phiên 72: 3 nhánh KEEP (#302/#303
  lần thứ 9 liên tiếp); halt check PASS (ci #832 3-jobs success + unicode-guard
  #462 trên `afa5c61`; scheduled của 12-15 chưa fire lúc kiểm 17:09Z — trễ
  scheduler như các ngày trước).

### Pha B/C — PR đang mở

- Không có PR gộp được: #302 đỏ chờ owner (3 dòng workflow — G7), #303 G7 chờ
  owner approve. Verdict p63 mang sang (head không đổi). 0 vòng B1–B3, 0
  comment mới.

### Pha D — Việc mới (spec cấu hình v2)

- Monitor: #279 — run `ci` trên main từ merge #285 toàn success (mới: #832 +
  #462 trên `afa5c61`); #8 — 0 thay đổi (upd 2026-11-17).
- **Spec cấu hình v2 GĐ5(e) hoàn chỉnh** (`research.md` mục Phiên 72 + decision
  **D95**): hợp nhất p65→p71 thành 8 mục sẵn-sánh-dán — F1 `RepartOffline=yes`
  ghim tường minh; F2 `mkosi.repart/00-esp.conf` (512M vfat); F3
  `50-root.conf` (ext4 2G + `PaddingMinBytes=2G`, bỏ `Minimize=guess`); F4/F5
  payload `usr/lib/repart.d/` 60-placeholder + 70 `CopyBlocks=auto`; F6 unit
  `repart-slot-b.service` (After=local-fs.target, root context) + symlink
  wants; F7 size-gate v2 = stat công thức (1M + 512M + 2G + 2G band ±) **+
  du ≤ 300M** đo cả hai; F8 apt runner thêm `dosftools` + `mtools` (p71:
  mcopy cho vfat offline populate). **Áp 1 PR duy nhất sau khi #302 merge**
  (G7 vì đụng ci.yml) — config vào trước gates cũ sẽ fail stat 4.5G; log-first
  khi #302 chạy thật lần đầu trước khi áp v2.
- CVE check (Bước 6): cve-check 23 entry **0 NEW** (set identical p71 —
  `cve/p72.md|.json`); cve-kernel 14 entry, discovery 2 ngày **0 hit** —
  identical p65→p71 (`cve/p72-kernel.md|.json`); không mở issue security.
- Validation (Bước 7): escape 10 suites **142 PASS/13 SKIP/0 FAIL** (raw
  identical p69/p71) `evidence/p72-escape.txt`; web **9/9**
  (`evidence/p72-web.txt`); host baseline **unchanged lần 2 trên pin D94**
  (passwd `21d5de2d…`, bash `223fe856…`, sudo `50d54256…`) + listeners 6 port
  infra + shadow DENIED + mtime 0 file sau boot (`evidence/p72-host-baseline.txt`).

### Pha E — SBG MODE=apply

- MERGE: 0 (ngoài PR ledger này). DROP: 0. DELETE_MERGED: chỉ nhánh ledger
  sau khi gộp. Remote kỳ vọng: `main` + 3 nhánh KEEP (2 G7-owner + owner-utf8).
- Nhánh `chore/ledger-2026-12-15-p72`: journal Phiên 72 (plan addendum/
  research spec v2/D95/cve p72×4/evidence p72×3/daily-log +1 mục) + ledger
  +1 dòng → PR → CI → squash → xoá → verify CI main (kết quả thật ghi trong
  ledger).

### Kế hoạch phiên sau

- Monitor thuần: chờ owner (#302 3 dòng + G7 #302/#303); mỗi phiên kiểm
  scheduled runs của ngày (cve-daily/research-log/unicode-clean — hôm nay
  vẫn chưa fire lúc 17:20Z, trễ ~14–15h như mọi ngày) và host baseline
  (pin D94; hash ngoài 2 bộ đã biết mới flag — D94 §3).
- Khi #302 merge: log-first job appliance thật → áp spec v2 theo D95 (1 PR
  G7: F1–F8). Research đã phủ đủ chuỗi p65→p72 — không mở đề tài mới ngoài
  kế hoạch (§8).

=== SDDA REPORT — 2026-12-15 (Phiên 72, orchestrator) ===
Issue xử lý : 0 issue mới; #279/#8 monitor 0 thay đổi
PR mở      : #302 — CI: appliance failure (chờ owner) — G7 KEEP; #303 — CI: 5/5 — G7 chờ owner approve
CVE check  : 0 CVE mới (cve-check 23 entry; cve-kernel 14 entry, discovery 0 hit)
Escape test: PASS (142/13/0 — raw identical p69/p71)
Host       : unchanged lần 2 trên pin mới D94 (listeners 6 port infra)
Perf       : không chạm runtime (research/spec-only)
Research   : spec cấu hình v2 GĐ5(e) hoàn chỉnh (F1–F8 ready-to-paste) + D95 áp 1 PR G7 duy nhất sau #302
Daily-log  : journal/2026-12-15/daily-log.md
Trạng thái : GĐ5 (e) BLOCKED-ON-OWNER — vòng §11 trơn (DAY PASS)
================================
