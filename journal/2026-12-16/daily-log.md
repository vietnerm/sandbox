# Daily Log — 2026-12-16

## Phiên 73 — Orchestrator (cron 08:30 +07 = 01:30 UTC; trigger đặc biệt: IM owner "tất cả tùy vào em, meger đi" 08:29 +07)

### Pha A — Sync + SBG plan

- Sync main `39d4fd4` (Phiên 72 close-out, PR #315). PROMPT.MD vẫn `c685056`
  trên main lúc bắt đầu (chưa tính #303).
- GitHub state: #302/#303 head không đổi từ 2026-12-11, 0 comment/review mới
  sau 2026-12-15T03:45Z, 0 issue mới, nhánh remote 3 (2 G7 + owner-utf8).
- Halt check §0.6: CI main `39d4fd4` xanh (ci #835 + unicode-guard #464);
  scheduled 12-15 đủ (cve-daily #34 21:22Z, unicode-clean-daily #27 19:53Z,
  research-log #28 22:16Z); 0 issue security p0 → KHÔNG halt.
- plan.md: #303 MERGE / #302 MERGE-sau-fix / utf8 DELETE_MERGED (MODE=plan).

### Pha B/C — Đưa PR về trạng thái gộp được + gộp (G7 approval = IM owner)

- **G7 approval record**: comment audit trail trên #303 + #302 trước khi apply
  (nguồn: IM owner 2026-12-16 08:29 +07 "tất cả tùy vào em, meger đi" —
  approval human trực tiếp, lần thứ 3 trong repo sau #11/#17).
- **#303 MERGED** squash `20b18fd` ngay (CI 5/5 xanh trên head `2bacb58`,
  mergeable=clean, docs-only +12/-10 → GĐ5 là giai đoạn hiện tại); nhánh
  `feat/gd5-current-phase-prompt` xoá; **CI main sau merge xanh** (ci
  49694795493 + unicode-guard 49694795701 trên `20b18fd`).
- **#302**: B1 sync main (`27408b2`) + B4 fix 13 vòng (bảng đầy đủ ở
  research.md Phiên 73 + evidence/p73-appliance-ci-fix.txt):
  - r1–r12: root-cause chuỗi — pip PyPI không có mkosi (→ git URL v27.1),
    AppArmor userns restriction noble (→ sysctl=0, mkosi#3265), thiếu
    debian-archive-keyring, postinst thiếu exec bit, sandbox contract v25+
    (script tại /work/postinst + $SRCDIR=/work/src → stage-artifacts.sh),
    `sandbox/minict` đúng path, shim useradd bind `/scripts` (run.py:727),
    single-uid userns chown EINVAL (→ first-boot lab-home-own.service),
    pefile = extra `bootable` (→ system-wide python3-pefile), bootctl trên
    noble ở pkg `systemd-boot` (Contents-amd64 verified), EFI binaries của
    bookworm ở pkg `systemd-boot-efi`, mtools/dosfstools cho repart vfat.
  - **r13 milestone: `mkosi build` PASS end-to-end rootless** (run
    49712798078) — image.raw tạo xong, kernel 6.1.194 ≥ DoD 6.1.190, initrd
    39.4M, postinst hoàn chỉnh ("lab user + delegation + lingering + minictd
    unit + console OK").
  - **DoD 1 chặn đúng luật**: stat 1496 MB virtual / **du 1126 MB > 300 MB**
    → không merge đỏ (§0), không nới gate (§6) → **#302 KEEP
    `ci_red_dod_size`**; comment closure trên PR + **issue #316** (spec v2
    D95 với baseline số thật + tối giản rootfs + boot gate lần đầu).
- Lưu ý quy trình: vượt mốc 3 vòng §11 B4 (r4–r13) có chủ đích theo ủy quyền
  owner — ranh giới dừng = khi lỗi chuyển từ deterministic sang DoD thật
  (r13); ghi rõ ở đây + D96 §"Điểm cần nhớ".

### Pha D — Việc mới trong ngày

- Triage: 0 issue mới; #279 (ci main từ `ac51e88` success, mới #835/#836
  `39d4fd4`+`20b18fd`), #8 (0 thay đổi, upd 2026-11-17) — monitor 0 flake.
- Research (30–45 phút thực tế chiếm phần lớn phiên qua B4): "mkosi rootless
  trên runner ubuntu-24.04" — 5 nguồn mới đọc trực tiếp hôm nay (mkosi#3265,
  GH community discussion #213269, Ubuntu security blog/Qualys 2025, source
  mkosi v27.1 ×7 file, mkosi releases API) + 13 run CI thật làm data points;
  nghiên cứu đầy đủ ở `research.md` Phiên 73.
- CVE check (Bước 6): cve-check **29 entry 0 NEW** (`cve/p73.md|.json`);
  cve-kernel **16 entry**, discovery 2 ngày: 1 hit CVE-2026-114150 **NEW**
  (ASP.NET Core, 5.9 MEDIUM) — **not affected** + < 8 → không mở issue
  security theo luật #56 (`cve/p73-kernel.md|.json`).
- Validation (Bước 7): escape **142 PASS/13 SKIP/0 FAIL** (10 suites, raw
  identical p72) `evidence/p73-escape.txt`; web **9/9**
  (`evidence/p73-web.txt`); host baseline **unchanged lần 3 trên pin D94**
  (passwd `21d5de2d…`, bash `223fe856…`, sudo `50d54256…` — đúng 2 bộ build
  đã biết, container boot 01:27 UTC recycle thường lệ ephemeral, mtime 0 file
  sau boot, listeners 6 port infra, shadow DENIED)
  (`evidence/p73-host-baseline.txt`).

### Pha E — SBG MODE=apply (kết thúc phiên)

- MERGE: #303 ✓ + PR ledger này. DELETE_MERGED: nhánh #303 + 
  `fix/console-utf8-files-stage1` ✓ (PR #217 squash `dd4aa5d4`, headRefOid
  `98230bff` khớp). DROP: 0.
- KEEP: `feat/appliance-gd5-ci-job` head `ce70601` — G7 + CI đỏ (DoD size).
- Nhánh `chore/ledger-2026-12-16-p73`: journal Phiên 73 (plan + addendum,
  research, D96, cve p73×4, evidence p73×4, daily-log) + ledger +2 dòng →
  PR → CI → squash → xoá → verify CI main (kết quả thật ghi ledger).

### Kế hoạch phiên sau

- **Issue #316** (mới mở): áp spec v2 D95 F1–F8 thành 1 PR G7 với baseline
  thật (stat 1496M / du 1126M) + tối giản rootfs để du ≤ 300M + boot gate
  lần đầu (qemu + serial health); sau khi appliance xanh → squash #302 với
  G7 approval đã record, xoá nhánh.
- Monitor #279/#8 + scheduled runs của ngày; host baseline theo luật D94 §3.

=== SDDA REPORT — 2026-12-16 (Phiên 73, orchestrator) ===
Issue xử lý : #302/#303 G7 (owner IM approval); issue #316 mới mở (track round-14)
PR mở       : #302 — CI: appliance ĐỎ (DoD size du 1126MB > 300MB) — KEEP; #303 — MERGED 20b18fd
CVE check   : 0 CVE mới ảnh hưởng (cve-check 29 entry; cve-kernel 16 entry, 1 NEW ASP.NET not-affected)
Escape test : PASS (142/13/0 — raw identical p72) + web 9/9
Host        : unchanged lần 3 trên pin D94 (listeners 6 port infra, shadow DENIED)
Perf        : không chạm runtime (CI/workflow-only)
Research    : mkosi v25+ sandbox contract + 13-run fix chain (5 nguồn + source ×7 file)
Daily-log   : journal/2026-12-16/daily-log.md
Trạng thái  : DAY PASS (vòng §11 trơn; #302 KEEP đúng luật — DoD 1 chặn, owner đã có hồ sơ)
================================
