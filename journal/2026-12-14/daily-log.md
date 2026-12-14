# Daily Log — 2026-12-14

## Phiên 69 — Orchestrator (cron 2026-12-15 00:30 +08 = 2026-12-14 16:30 UTC; ~23.5h sau p68; ngày UTC mới)

### Pha A — Đồng bộ + kế hoạch nhánh

- Sync main `4a92e42` (ledger Phiên 68 vừa merge) — phiên này đánh số **69**,
  thư mục ngày mới `journal/2026-12-14/` (ngày thật `date -u +%F`).
- 0 issue mới (chỉ #279 p3, #8 p2); owner: 0 comment/review mới trên #302/#303
  (REST 2026-12-14T16:31–16:32Z, mốc so sánh 2026-12-13T17:00Z); heads không
  đổi `6fe1887`/`2bacb58`.
- SBG MODE=plan → `branch/plan.md` Phiên 69: 3 nhánh KEEP (#302 lần KEEP thứ 6,
  #303 lần thứ 6); halt check PASS (ci #822 + unicode-guard #455 success trên
  `4a92e42`; unicode-clean-daily #26 success 2026-12-14T14:58Z).

### Pha B/C — PR đang mở

- Không có PR gộp được: #302 đỏ chờ owner (3 dòng workflow: pip mkosi git-URL +
  bỏ `-U` ×2 — chỉ owner sửa được, `.github/workflows` là G7), #303 G7 chờ
  owner approve. Verdict p63 mang sang (head không đổi). 0 vòng B1–B3, 0
  comment mới.

### Pha D — Việc mới (research-only)

- Monitor: #279 — 16 run `ci` trên main từ merge #285 (`ac51e88`) toàn success
  (mới: #822 @ `4a92e42`), 0 flake; #8 — 0 thay đổi (upd 2026-11-17).
- Research (Bước 4): **repart.d(5) systemd v252 (bookworm) — keys A/B drop-in**
  (`research.md` mục Phiên 69):
  - Đối chiếu từng key với man `repart.d.xml` tag v252 upstream: `Type=`,
    **`CopyBlocks=` (có `auto` — "self-replicating systems")**,
    `SizeMinBytes=`/`SizeMaxBytes=`, `Weight=`, `Priority=`,
    `PaddingMinBytes=`/`PaddingWeight=`, `GrowFileSystem=` — **tất cả có ở
    v252, không cần key mới của v28** → drop-in p68 hợp lệ trên bookworm
    252.39 viết ngay không cần guard phiên bản.
  - Pattern A/B first-boot là **documented use-case trong chính man v252**
    (ví dụ "Create B partitions in an A/B Verity setup, if missing" — ship chỉ
    A-set, B-set first boot qua symlink definition A) → hướng p67/p68 chính
    thống, không phải hack.
  - Semantics xác nhận: `CopyBlocks=` chỉ có tác dụng khi partition mới tạo
    (partition đã tồn tại không bao giờ bị ghi đè → idempotent/reboot-safe);
    copy ghi trước khi cập nhật partition table (atomic — "either doesn't
    exist or exists fully populated"); partition mới "as least as big as
    required to fit the data in" → B tự lớn đủ chứa A.
  - Unit `systemd-repart.service.in` @ v252 khớp đúng unit bookworm 252.39 p68
    (initrd-oriented, `ConditionDirectoryNotEmpty=|/usr/lib/repart.d`,
    `ExecStart=systemd-repart --dry-run=no`; exit 76/77 không phải lỗi).
  - Hệ quả thiết kế: cách sạch = **không ship slot B** trong image —
    `mkosi.repart/` chỉ có A; drop-in B trong `mkosi.extra/usr/lib/repart.d/`
    (né EPERM `--root=` build-time p67) → first boot tạo B + clone A nguyên
    khối, image ship stat ≈ du ≈ A (**tự giải quyết caveat sparse stat-vs-du
    của p66/p67 cho slot B**); bắt buộc chừa free space cho B qua
    `PaddingMinBytes=` ~ kích thước A (50/50). Điều kiện còn lại: initrd có
    systemd-repart (log-first khi job `appliance` chạy); fallback script p68.
- **Host baseline ĐỔI — điều tra + phân loại (D93)**: cả 3 hash khác p68
  (passwd `21d5de2d…`→`23f61ac8…`, bash `223fe856…`→`9c5c8755…`,
  sudo `50d54256…`→`ca45d302…`) sau chuỗi unchanged ×10. Điều tra: container
  boot 16:29:57Z (tái tạo trước cron); mtime cả 3 file đều trước boot
  (passwd 2026-12-04 = build image; bash 2026-03-08, sudo 2026-09-29 = build
  time package); kernel host không đổi `5.10.134-013.15.kangaroo.al8`;
  listeners 6 port infra không đổi; shadow DENIED như thường → **benign:
  platform rebuild image sandbox giữa p68 và p69**, không phải tamper; không
  mở issue security; **re-pin baseline p69** (chi tiết
  `decisions/D93-baseline-image-rebuild.md`); chuỗi đếm reset = lần 1.
- CVE check (Bước 6): cve-check 23 entry toàn watchlist **0 NEW** (so set JSON
  p68↔p69: 0 new/0 gone); cve-kernel 14 entry (toàn watchlist), discovery 2
  ngày **0 hit** (0 CRITICAL/0 HIGH; control kernel-cpe-119d 6362) — identical
  p65→p68 (`cve/p69.md|.json`, `cve/p69-kernel.md|.json`); không mở issue
  security.
- Validation (Bước 7): escape 10 suites **0 FAIL** — tally summary 142
  PASS/13 SKIP (raw identical cấu trúc p58→p68: isolation 38, seccomp 25,
  netns 7, alpine 9, debian 8+1 SKIP, isolation-2 38, cve-tool 4, pasta 5+6
  SKIP, web-stack 8, cg 0+6 SKIP) `evidence/p69-escape.txt`; web **9/9**
  (`evidence/p69-web.txt`); host baseline **đổi — phân loại benign D93, re-pin
  lần 1** (`evidence/p69-host-baseline.txt`).

### Pha E — SBG MODE=apply

- MERGE: 0. DROP: 0. DELETE_MERGED: 0 (chỉ nhánh ledger này gộp hôm nay).
  Remote kỳ vọng: `main` + 3 nhánh KEEP (2 G7-owner + owner-utf8).
- Nhánh `chore/ledger-2026-12-14-p69`: journal Phiên 69 (plan/research/cve
  p69×4/evidence p69×3/decision D93/daily-log) + ledger +1 dòng → PR → CI →
  squash → xoá → verify CI main (kết quả thật ghi trong ledger).

### Kế hoạch phiên sau

- Như p65–p69: chờ owner (#302 3 dòng workflow + G7 #302/#303). Sau merge
  #302: job `appliance` lần đầu — log-first; boot-gate serial
  (`console=ttyS0,115200` fallback `hvc0`); size-gate stat + du (p67); initrd
  có repart? (p68); tick DoD (g).
- Research nếu vẫn block: `PaddingMinBytes=`/`PaddingWeight=` hành vi ở v252
  + mkosi 20.2 `--size=auto` có tính padding vào tổng disk không (điều kiện
  chừa free space 50/50 cho B — thiết kế D-69 nghiên cứu hôm nay); hoặc
  monitor thuần.

=== SDDA REPORT — 2026-12-14 (Phiên 69, orchestrator) ===
Issue xử lý : 0 issue mới; #279/#8 monitor 0 thay đổi
PR mở      : #302 — CI: appliance failure (chờ owner) — G7 KEEP; #303 — CI: 5/5 — G7 chờ owner approve
CVE check  : 0 CVE mới (cve-check 23 entry; cve-kernel 14 entry, discovery 0 hit)
Escape test: PASS (142/13/0 — raw identical cấu trúc p58→p68)
Host       : baseline ĐỔI — benign (platform image rebuild, D93); re-pin lần 1
Perf       : không chạm runtime (research-only)
Research   : repart.d(5) v252 — keys A/B đủ (CopyBlocks=auto…); pattern A/B first-boot documented; image không-ship-B giải sparse caveat
Daily-log  : journal/2026-12-14/daily-log.md
Trạng thái : GĐ5 (e) BLOCKED-ON-OWNER — vòng §11 trơn (DAY PASS)
================================

---

## Phiên 70 — Orchestrator (cron 2026-12-15 01:00 +08 = 2026-12-14 17:00 UTC; ~30 phút sau p69; cùng ngày UTC 2026-12-14)

### Pha A — Đồng bộ + kế hoạch nhánh

- Sync main `01e4cd9` (ledger Phiên 69 vừa merge) — phiên đánh số **70**,
  cùng thư mục `journal/2026-12-14/` (§10: nhiều phiên một ngày dùng chung).
- 0 issue mới; owner: 0 comment/review mới trên #302/#303 (REST
  2026-12-14T17:08Z, mốc so sánh 16:32Z); heads không đổi `6fe1887`/`2bacb58`.
- SBG MODE=plan → `branch/plan.md` addendum Phiên 70: 3 KEEP (#302/#303 lần
  thứ 7 liên tiếp); halt check PASS (ci #825 + #826 + unicode-guard #457 +
  #458 trên `01e4cd9` — 2 push-trigger kép cùng commit, attempt=1, toàn
  success — + cve-daily #33 schedule 17:00Z success).

### Pha B/C — PR đang mở

- Không có PR gộp được: #302 đỏ chờ owner (3 dòng workflow), #303 G7 chờ
  owner approve. Verdict p63 mang sang (head không đổi). 0 vòng B1–B3, 0
  comment mới.

### Pha D — Việc mới (research-only)

- Monitor: #279 — 18 run `ci` trên main từ merge #285 (`ac51e88`) toàn success
  (mới: #825 + #826 trên `01e4cd9` — 2 push-trigger kép cùng commit, không
  flake, không retry-fail); #8 — 0 thay đổi (upd 2026-11-17).
- Research (Bước 4): **`--size=auto` + padding + erratum first-boot**
  (`research.md` mục Phiên 70, code-verified):
  - **(a)** `determine_auto_size()` v252 (repart.c:5734) = `1M GPT +
    Σ partition_min_size_with_padding()` mà hàm đó = `partition_min_size() +
    partition_min_padding()` → **`--size=auto` CÓ tính `PaddingMinBytes=`** →
    công thức: `disk = ~1M + Σ(SizeMinBytes + PaddingMinBytes)` — thiết kế
    50/50 (A 2G + padding 2G) chốt được, không cần override tổng size.
  - **(b) ERRATUM p69**: `resolve_copy_blocks_auto()` v252 (:4702) tìm nguồn
    `auto` bằng `find_backing_devno("/")` — **chỉ "/"**, không `/sysroot`;
    unit initrd chạy `Before=initrd-root-fs.target` = trước khi root mount →
    trong initrd "/" là tmpfs initrd, không backed GPT → resolve FAIL →
    **clone CopyBlocks=auto không chạy được qua initrd-repart trên v252**
    bất kể initrd có binary. Ghi chú "không cần script" của p69 SAI cho
    v252-initrd.
  - **Thiết kế v2 — clone ở ROOT runtime**: ship 3 file qua `mkosi.extra/`:
    `usr/lib/repart.d/60-root-a.conf` (`Type=root` rỗng — phải có, nếu không
    definition B sẽ match A hiện có và chỉ grow, B không bao giờ được tạo),
    `usr/lib/repart.d/70-root-b.conf` (`Type=root CopyBlocks=auto`), unit
    one-shot `repart-slot-b.service` `After=local-fs.target` +
    `ExecStart=systemd-repart --dry-run=no` (root context — "/" = A → resolve
    đúng; idempotent boot 2: A→60, B→70 no-op). **Bỏ câu hỏi "initrd có
    systemd-repart?" của p68**; script dd+fsck hạ phương án C.
  - **(c) mkosi v20.2** (source): `make_image()` = `systemd-repart
    --empty=allow --size=auto --dry-run=no --offline=… ` + `--definitions
    mkosi.repart/` + `--root context.root`; **không có config override tổng
    size** (chỉ `--size=auto`); **yêu cầu repart ≥254 trên build host** (noble
    255 OK — ảnh runtime 252 riêng, keys đã verify p69); khi set
    `mkosi.repart/` MẤT default template → phải tự viết `00-esp.conf` (512M
    `CopyFiles=/efi:/ CopyFiles=/boot:/`) + `50-root.conf` (`CopyFiles=/
    Format=ext4`, bỏ `Minimize=guess`); main hiện KHÔNG có mkosi.repart →
    ảnh minimal không free space.
- CVE check (Bước 6): cve-check 23 entry **0 NEW** (0/0 so p69); cve-kernel
  14 entry (toàn watchlist), discovery 2 ngày **0 hit** — identical
  p65→p69 (`cve/p70.md|.json`, `cve/p70-kernel.md|.json`); không mở issue
  security.
- Validation (Bước 7): escape 10 suites **142 PASS/13 SKIP/0 FAIL** (raw
  identical p69/p68) `evidence/p70-escape.txt`; web **9/9**
  (`evidence/p70-web.txt`); host baseline **unchanged lần 1 trên pin mới D93**
  (passwd `23f61ac8…`, bash `9c5c8755…`, sudo `ca45d302…`) + listeners 6 port
  infra + shadow DENIED như thường (`evidence/p70-host-baseline.txt`).

### Pha E — SBG MODE=apply

- MERGE: 0. DROP: 0. DELETE_MERGED: 0 (chỉ nhánh ledger này gộp hôm nay).
  Remote kỳ vọng: `main` + 3 nhánh KEEP (2 G7-owner + owner-utf8).
- Nhánh `chore/ledger-2026-12-14-p70`: journal Phiên 70 (plan addendum/
  research addendum/cve p70×4/evidence p70×3/daily-log +1 mục) + ledger +1
  dòng → PR → CI → squash → xoá → verify CI main (kết quả thật ghi trong
  ledger).

### Kế hoạch phiên sau

- Như p65–p70: chờ owner (#302 3 dòng workflow + G7 #302/#303). Sau merge
  #302 áp checklist cấu hình v2 (mkosi.repart 00-esp + 50-root
  `PaddingMinBytes=2G`; mkosi.extra 60/70-root drop-in + unit
  `repart-slot-b.service`; size-gate stat + du; log-first tree < 2G?).
- Research nếu vẫn block: `--offline=yes/no` của mkosi v20.2 trong CI sandbox
  (offline=yes dùng bind mounts thay block device — ảnh hưởng gì với
  definitions dùng CopyFiles=) hoặc monitor thuần.

=== SDDA REPORT — 2026-12-14 (Phiên 70, orchestrator) ===
Issue xử lý : 0 issue mới; #279/#8 monitor 0 thay đổi
PR mở      : #302 — CI: appliance failure (chờ owner) — G7 KEEP; #303 — CI: 5/5 — G7 chờ owner approve
CVE check  : 0 CVE mới (cve-check 23 entry; cve-kernel 14 entry, discovery 0 hit)
Escape test: PASS (142/13/0 — raw identical p68/p69)
Host       : unchanged lần 1 trên pin mới D93 (listeners 6 port infra)
Perf       : không chạm runtime (research-only)
Research   : --size=auto có tính PaddingMinBytes (code v252); ERRATUM p69 — CopyBlocks=auto không chạy trong initrd v252; thiết kế v2 root-runtime clone + mkosi v20.2 disk facts
Daily-log  : journal/2026-12-14/daily-log.md
Trạng thái : GĐ5 (e) BLOCKED-ON-OWNER — vòng §11 trơn (DAY PASS)
================================
