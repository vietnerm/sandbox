# Daily Log — 2026-12-11

## Phiên 62 — Owner-driven: mở GĐ5 Appliance OS (PROMPT.MD §11 + chỉ thị owner)

> Owner nhắn trực tiếp 2026-12-11: **"anh nghĩ là phân tích và làm luôn GD5 nha"**
> → quyết hướng A của #294 (mở GĐ5). `date -u +%F` = 2026-12-11 → thư mục
> `journal/2026-12-11/` mới. Bắt đầu từ main `cc119aa` (Phiên 61 close-out,
> PR #299 squash 2026-12-10T17:0x). Đây là phiên owner-driven — vẫn chạy đúng
> chu trình SBG Pha A→E, nhưng Pha D thay bằng việc owner chỉ thị.

### Pha A — Đồng bộ + kế hoạch nhánh

- Sync (§1 Bước 1): main ff-only `cc119aa`; 0 PR mở; issue mở: #294 (p2 —
  bị owner quyết ngay trong phiên), #279 (p3 flake monitor), #8 (p2 CVE-track);
  CI main @ `cc119aa` 4/4 success; runs push @ `cc119aa`: ci + unicode-guard
  success.
- SBG `MODE=plan` → `journal/2026-12-11/branch/plan.md`: không halt; 3 nhánh
  kế hoạch (PR A không-G7; PR B ci.yml G7; PR C PROMPT.MD G7).

### Pha B/C — PR đang mở

- Không có PR mở nào khi bắt đầu → không có việc B1–B4.

### Pha D — Việc mới trong ngày (theo chỉ thị owner: phân tích + làm luôn GĐ5)

## Phân tích GĐ5 (chốt phương án)

- **mkosi + Debian bookworm** chốt (chi tiết `journal/2026-12-11/research.md`):
  systemd 252 ≥ 244 (`Delegate=cpu cpuset io memory pids` — §5), kernel 6.1
  LTS đúng dòng watchlist, `passt` có package trên bookworm (đã fetch
  packages.debian.org — 0.0~git20230309), pattern pin D46 tái dùng.
- Alpine loại (OpenRC — không systemd user manager → delegation §5 không đạt);
  NixOS loại (toolchain phức tạp, khó ép ≤ 300 MB từ pipeline rootless — D74).
- Format `gpt_ext4` + `Bootable=yes` (raw GPT — `dd` được); squashfs+verity
  residual nếu cần co size.
- Ràng buộc máy dev: không mkosi/bwrap/kvm/root → `blocked-on-dev-env`,
  verify thật trên CI (precedent GĐ4 #191).

## Issue xử lý

- **#300 mở** (`feat: GĐ5 Appliance OS — mkosi image + health/update + docs
  (a→g)`, label `phase:5` mới tạo) — kế hoạch 7 mục a→g, (a) đã tick xong.
- **#294 đóng** (completed): owner đã quyết hướng A; comment ghi nhận việc
  kèm theo (roadmap + PROMPT.MD §8 + phase label).
- **#279**: run `ci` mới trên main @ `cc119aa` từ merge #285 = run thứ 6 —
  toàn success, chưa có flake (marker `running MD71` vẫn chờ).
- **#8**: monitor — không advisory vendor al8 mới.

## Development (GĐ5 a→g, mục b/c/d/f — code thật)

- `tools/appliance/mkosi.conf` — mkosi v25 config (Debian bookworm, gpt_ext4,
  Bootable, packages, kernel cmdline serial + cgroup v2 + journald forward).
- `tools/appliance/mkosi.postinst` — user lab uid 1000 (kvm group nếu có),
  delegate drop-in §5, linger, render `minictd.service.in` (D47) + symlink
  default.target.wants, binaries + console out, token 0600, health unit/timer.
- `tools/appliance/minict-health.sh` — 5 kiểm DoD 2a (kernel ≥ 6.1, pasta,
  delegation writable, `/healthz` 200 unix-socket + token, console static);
  retry boot-race cho healthz.
- `tools/appliance/appliance-update.sh` — bundle tar.zst sha256 fail-closed,
  A/B swap, restart + health gate, rollback (DoD 2b).
- `tools/appliance/README.md` + `docs/appliance.md` — từ máy trắng → web
  stack (DoD mục 3).
- `Makefile`: targets `appliance` / `appliance-boot` (bài học D83: patch
  byte-level bằng python — MultiEdit corrupt TAB toàn file lần đầu, đã
  restore từ HEAD + chèn lại giữ tab thật; `make -n appliance` parse OK).
- bash -n syntax check 3 script OK; unicode-guard 6+3 file 0 error 0 warning.
- CI job `appliance` (build → boot qemu KVM → serial health gate → size gate
  ≤ 300 MB) viết trong PR B — **G7**.

## CVE Check (Bước 6)

- Lấy kết quả phiên 61 (cùng ngày UTC trước 17:2x) làm baseline + scheduled
  cve-daily 03:37 UTC ngày 11-12 sẽ chạy trên `cc119aa` tự động; chạy lại
  đầy đủ ở phiên cron kế tiếp (journal/2026-12-11/cve/ — riêng).
- 0 CVE p0 mới mở trong phiên (0 issue security mới).

## PR

- **PR A** `feat(appliance): GĐ5 a→g — mkosi scaffold + health/update + docs` —
  roadmap + journal/2026-12-11/** + tools/appliance/** + docs/appliance.md +
  Makefile (không G7).
- **PR B** `ci(appliance): job appliance — build + boot qemu-kvm + serial health gate`
  — `.github/workflows/ci.yml` — **G7 → chờ owner review approve**.
- **PR C** `docs(prompt): §8 giai đoạn hiện tại = GĐ5 (owner 2026-12-11)` —
  `PROMPT.MD` — **G7 → chờ owner review approve**.

## Kế hoạch phiên sau

- Merge PR B/C khi owner approve (G7); theo dõi CI job `appliance` lần đầu
  (mkosi build + boot thật trên runner KVM) — fix theo log nếu cấu hình mkosi
  lệch version.
- Đo image size thật (gate ≤ 300 MB) → tick DoD (g) manifest khi (e)+(f) xanh.
- #279 tiếp tục theo dõi; #8 monitor; CVE daily như thường lệ.

=== SDDA REPORT — 2026-12-11 (Phiên 62, owner-driven) ===
Issue xử lý : #300 mở (GĐ5 a→g, phase:5); #294 đóng (owner quyết hướng A); #279/#8 monitor
Owner directive: "phân tích và làm luôn GĐ5" — phân tích xong + scaffold a/b/c/d/f code thật + PR A/B/C mở
GĐ5 progress: (a) phân tích ✓ · (b) scaffold ✓ · (c) health ✓ · (d) update ✓ · (e) CI job viết xong chờ owner review (G7) · (f) docs ✓ · (g) tick sau CI xanh
CI          : PR A chạy CI thường; PR B/C G7 — KHÔNG tự merge, chờ owner approve
Trạng thái  : ĐANG LÀM GĐ5 — chờ owner review PR B (.github/workflows/ci.yml) + PR C (PROMPT.MD §8)
================================

---

## Phiên 63 — Orchestrator (PROMPT.MD §11, cron 2026-12-12 00:30 +08)

> `date -u +%F` = 2026-12-11 → cùng thư mục `journal/2026-12-11/` với Phiên 62
> (§10: nhiều phiên cùng ngày). Bắt đầu từ main `7a297cb` (PR #301 GĐ5 a→g
> scaffold của Phiên 62, squash 2026-12-11T04:1x).

### Pha A — Đồng bộ + kế hoạch nhánh

- Sync: main ff-only `7a297cb`; PR mở: **#302** (ci appliance, CI ĐỎ),
  **#303** (PROMPT.MD §8, CI xanh); issue mở: #279, #8; CI main @ `7a297cb`
  success (push ci + unicode-guard + scheduled research-log) → SBG
  `MODE=plan`: không halt; `branch/plan.md` Phiên 63: KEEP #302/#303 (PR do
  người tạo + G7), nhánh phiên `chore/ledger-2026-12-11-p63` kế hoạch MERGE.

### Pha B/C — PR đang mở (audit — KHÔNG merge: G7)

- **PR #302 (ci appliance — G2 ĐỎ)**: job `appliance` fail ở step "install
  mkosi + qemu": `pip install mkosi` → `No matching distribution found (from
  versions: none)` — **mkosi không phân phối qua PyPI**. Audit root-cause
  đầy đủ (xem `research.md` Phiên 63): fix khuyến nghị = pip từ git URL
  `mkosi @ git+https://github.com/systemd/mkosi.git` (khớp v25+ config);
  phương án phụ: OBS upstream repo; apt noble (24.3) đơn giản nhưng lệch
  yêu cầu v25+. Side-findings: README appliance "pip install mkosi" stale;
  body "Closes #300" stale (#300 đã đóng bởi #301); warning go.sum cache vô
  hại. → **SIA delta comment trên PR #302** cho owner.
- **PR #303 (PROMPT.MD §8 — G7)**: CI xanh đủ 3 job trên `2bacb58`; diff chỉ
  §8 (giai đoạn hiện tại = GĐ5) khớp quyết định owner 2026-12-11; chưa có
  review của người → G7 chưa thoả → **KEEP, chờ owner approve**. SIA delta
  comment ngắn trên PR.
- Không merge PR nào (cả hai G7-gated, author `vietnerm` — §0.4).

### Pha D — Triage + research + CVE + validation

- Triage: **#279** (2 comments, mới nhất 2026-12-02 — không có flake mới để
  đo; run `ci` trên main tiếp tục toàn success, marker `running MD71` vẫn
  chờ); **#8** (0 comment — không advisory al8 mới); **#300** đã closed
  (PR #301) — body PR #302 ghi "Closes #300" là stale.
- Research: **cài mkosi trên runner ubuntu-24.04** — root cause PR #302 + 4
  họ phương án (distro package / git shim / pipx-pip từ git URL / zipapp /
  OBS repos) + khuyến nghị fix 1 dòng workflow (chi tiết `research.md`
  Phiên 63).
- CVE daily (Bước 6 — bắt buộc): `cve-check.py --kernel $(uname -r)`
  → 24 entry toàn watchlist, **0 NEW** (`cve/p63.md|.json`); `cve-kernel.py
  --kernels "5.10.134,6.1,6.6,6.12" --watchlist --discover-days 2` → 15 entry
  (14 watchlist + 0 discovered — cửa sổ 2 ngày này không hit mới;
  CVE-2026-96237 .NET của p60/p61 rớt khỏi cửa sổ, đã xác nhận not affected
  và không track) (`cve/p63-kernel.md|.json`). 5 CVE "affected (upstream
  range)" trên 5.10.134 không đổi so p61 — triage vendor-al8 theo
  watchlist; không mở issue security.
- Validation: `make test-escape` 10 suites 0 FAIL (136 PASS / 13 SKIP
  env-gated / 149 case-line — raw identical p58→p61); `make test-web` 9/9;
  host baseline unchanged lần 5 liên tiếp (passwd `21d5de2d…`, bash
  `223fe856…`, sudo `50d54256…`; shadow denied = container); listeners 6 port
  infra như cũ. Evidence `evidence/p63-escape.txt`, `p63-web.txt`,
  `p63-host-baseline.txt`.

### Pha E — SBG MODE=apply (nhánh phiên)

- Branch `chore/ledger-2026-12-11-p63`: journal 2026-12-11 append Phiên 63
  (plan/research/daily-log + cve/p63×4 + evidence/p63×3) +
  `docs/branch-ledger.md` +1 dòng Phiên 63; unicode-guard mọi file text
  mới/sửa → PASS; PR → CI xanh → squash merge → xoá nhánh → verify CI main
  (kết quả thật ghi trong ledger dòng này).

### Kế hoạch phiên sau

- PR #302/#303 vẫn chờ owner: sửa mkosi-install (1 dòng, khuyến nghị trong
  `research.md` Phiên 63) + approve G7. Khi owner sửa workflow → CI job
  `appliance` chạy thật lần đầu; theo dõi các step sau (mkosi -U build, size
  gate ≤ 300 MB, boot qemu KVM, serial health gate) — lỗi kế tiếp (nếu có)
  xử lý theo log.
- Tick DoD (g) manifest khi (e)+(f) xanh thật.
- #279 tiếp tục monitor (`running MD71` marker); #8 monitor advisory al8;
  CVE daily như thường lệ.

=== SDDA REPORT — 2026-12-11 (Phiên 63, orchestrator) ===
Issue xử lý : #279/#8 monitor (0 thay đổi); #300 closed (stale "Closes" trong body PR #302)
Pha B/C     : audit 2 PR owner — #302 G2 ĐỎ root-cause pip-mkosi-not-on-PyPI + SIA comment; #303 CI xanh, G7 chờ owner — KHÔNG merge (§0.4 + G7)
Pha D       : research mkosi-install (4 phương án, fix 1 dòng git-URL); CVE 0 track mới (24 + 15 entry); escape 136/13/0 + web 9/9 + host unchanged lần 5
Trạng thái  : GĐ5 BLOCKED-ON-OWNER — #302/#303 chờ owner sửa/approve (G7); vòng §11 vận hành trơn (DAY PASS)
================================

---

## Phiên 64 — Orchestrator (PROMPT.MD §11, cron 2026-12-12 01:00 +08)

> `date -u +%F` = 2026-12-11 → cùng thư mục với Phiên 62/63 (§10). Bắt đầu từ
> main `f2013a7` (Phiên 63 close-out).

### Pha A — Đồng bộ + kế hoạch nhánh

- Sync: main ff-only `f2013a7`; PR mở: #302 (head `6fe1887` không đổi), #303
  (head `2bacb58` không đổi), 0 review owner mới; issue mở: #279, #8; CI main
  4/4 success → SBG MODE=plan: không halt; plan.md Phiên 64: KEEP #302/#303
  (owner PR + G7), thêm nhánh kế hoạch `fix/appliance-mkosi-schema` (#305) +
  nhánh ledger.

### Pha B/C — PR đang mở (audit — KHÔNG merge: G7)

- Head #302/#303 không đổi từ Phiên 63, 0 review → không có gì retest/merge.
- **Follow-up audit #302** (comment mới): xác minh tiếp sau fix pip sẽ fail ở
  2 điểm nữa — cờ `mkosi -U` ("unrecognized arguments: -U") và
  `Format=gpt_ext4` ("'gpt_ext4' is not a valid OutputFormat") — toàn bộ
  kiểm chứng thực chạy trên mkosi 28~devel (chi tiết `research.md` Phiên 64).
- Báo owner: chỉ còn cần sửa 3 dòng workflow sau khi #306 merge.

### Pha D — Issue mới + fix + research + CVE + validation

- **Issue #305 mở** (phase:5): 3 schema/flag defect của scaffold Phiên 62
  block job `appliance` — D1 `Format=gpt_ext4` invalid (v20.2+v28 chỉ nhận
  `disk`), D2 cờ `-U` không tồn tại, D3 deprecation v25+ (`[Host]`→`[Runtime]`,
  `QemuKvm`→`KVM`, `Bootable`→`[Content]`, `CacheDirectory`→`[Build]`).
- **PR #306** `fix(appliance): mkosi schema v25+ …` (Closes #305):
  `mkosi.conf` migrate schema v25+; `Makefile` bỏ `-U` + guard vào
  `make appliance` (sửa byte-level giữ TAB — bài học D83);
  `tools/appliance/validate-conf.sh` mới (M1–M4 + `--self-test` 4 negative
  controls; 2 lần bug guard tự bắt chính nó → siết regex + loại
  BASH_SOURCE khỏi quét — ghi trong SCR); README appliance + docs/appliance.md
  đồng bộ (`disk`, git-URL, bỏ `-U`).
- SCR @ `5df9d24`: escape 136/13/0 + web 9/9 + `mkosi summary` exit 0 **0
  warning** + guard PASS + `make -n` OK → PASS; SIA: pass, 2 low (guard không
  phủ workflow G7 — đã báo #302; guard không nằm trong CI build-test — chấp
  nhận, không churn check-docs/meta-test) + erratum noble mkosi 20.2-1 →
  label `audit:pass`.
- **CI #306 8/8 → squash `1cca156` → xoá nhánh; #305 auto-close.**
- Erratum record: mkosi noble = 20.2-1 (manpages.ubuntu.com) — Phiên 63 ghi
  "24.3" thiếu nguồn; khuyến nghị pip-from-git giữ nguyên, càng chắc.
- Triage: #279 (0 comment mới — monitor), #8 (0 comment mới — monitor).
- CVE daily (Bước 6): cve-check 24 entry toàn watchlist **0 NEW**
  (`cve/p64.md|.json`); cve-kernel 15 entry (14 watchlist + 0 discovered)
  — bảng **identical** p63 cả hai tool (`cve/p64-kernel.md|.json`); không mở
  issue security.
- Validation: escape 10 suites 0 FAIL (136 PASS/13 SKIP — raw identical
  p58→p63) + web 9/9 + host baseline unchanged lần 6 liên tiếp (passwd
  `21d5de2d…`, bash `223fe856…`, sudo `50d54256…`) + listeners 6 port infra.
  Evidence `evidence/p64-escape.txt`, `p64-web.txt`, `p64-host-baseline.txt`,
  `p64-mkosi-guard.txt` (chuỗi mkosi/guard đầy đủ).

### Pha E — SBG MODE=apply

- MERGE #306 (squash `1cca156`, CI 8/8, nhánh xoá). Nhánh
  `chore/ledger-2026-12-11-p64`: journal Phiên 64 + cve/p64×4 + evidence/p64×4
  + ledger +2 dòng → PR → CI → squash → xoá → verify CI main (kết quả thật
  ghi trong ledger).

### Kế hoạch phiên sau

- Chờ owner: sửa 3 dòng workflow PR #302 (pip git-URL + bỏ `-U` ×2) +
  approve G7 cho #302/#303. Sau merge #302: CI job `appliance` chạy thật lần
  đầu — monitor log, xử lý lỗi kế tiếp (nếu có) theo log; đo image size
  ≤ 300 MB; tick DoD (g).
- Boot-gate serial nếu không thấy output: thêm `console=hvc0` (v24
  virtconsole — research Phiên 64).
- #279 monitor (`running MD71`); #8 monitor advisory al8; CVE daily thường.

=== SDDA REPORT — 2026-12-11 (Phiên 64, orchestrator) ===
Issue xử lý : #305 mở→đóng (PR #306 merge `1cca156`); #279/#8 monitor 0 thay đổi
Pha B/C     : 0 thay đổi trên #302/#303 (G7 chờ owner); follow-up audit #302: cờ -U + gpt_ext4 sẽ fail tiếp — owner cần sửa 3 dòng workflow
Pha D       : fix mkosi schema v25+ + guard validate-conf.sh (mkosi summary 0 warning trên v28); CVE 0 track mới (24+15, identical p63); escape 136/13/0 + web 9/9 + host unchanged lần 6
Trạng thái  : GĐ5 (e) UNBLOCKED repo-side — còn chờ owner sửa workflow #302 + approve G7; vòng §11 trơn (DAY PASS)
================================
