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
