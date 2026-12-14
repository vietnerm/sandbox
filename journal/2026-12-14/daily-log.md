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
