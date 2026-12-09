# Daily Log — 2026-12-09

## Phiên 59 — Orchestrator (PROMPT.MD §11)

> `date -u +%F` lúc bắt đầu = 2026-12-09 (17:01 UTC) → thư mục
> `journal/2026-12-09/` mới (lưu ý: cron chạy 2026-12-10 01:00 +08, UTC vẫn
> là 09-12 — ngày lấy theo UTC theo §10). Bắt đầu từ main `c4edc96` (Phiên 58
> close-out). Phiên 58 đã chạy trọn vẹn cùng ngày 2026-12-08 (16:31 UTC) và
> merge PR #296 → main `c4edc96`.

### Pha A — Đồng bộ + kế hoạch nhánh

- Sync (§1 Bước 1): main ff-only tới `c4edc96`; 0 PR mở; 3 issue mở không đổi
  (#8 p2 CVE-track, #279 p3 flake, #294 p2 đề-xuất-roadmap chờ owner); CI main
  @ `c4edc96` 7/7 success (check/cve/clean/kvm/console/build-test/scan).
  Scheduled runs @ `c4edc96`: cve-daily 2026-12-09T03:03 success (không mở
  issue p0 mới), unicode-clean-daily 02:12 success, research-log 04:07 success.
- SBG `MODE=plan` → `journal/2026-12-09/branch/plan.md`: remote chỉ còn `main`
  + `fix/console-utf8-files-stage1` (owner KEEP — commit `98230bf` author owner
  2026-11-27, ahead 1/behind 51, §0.4). Không halt (CI xanh, không p0).

### Pha B/C — PR đang mở

- Không có PR mở nào → không có việc B1–B4, không gộp (giống Phiên 56–58).

### Pha D — Việc mới trong ngày

## Issue xử lý
- #294 — đề xuất cập nhật roadmap sau GĐ4 — status: **đang chờ owner** (comments
  chỉ có 1 comment bot triage; chưa có quyết định A/B/C → giữ nguyên, §8 luật
  "mục chờ owner duyệt thì chỉ làm tài liệu thiết kế").
- #279 — flaky test-minictd — status: monitor. Kể từ merge PR #285 (marker
  `running MD71`), main có **3 run `ci`**: @ `61aec62` (09:06 12-08), @
  `6abc318` (09:53 12-08), @ `c4edc96` (16:47 12-08) — **toàn bộ success** →
  vẫn chưa có flake kế tiếp để đo root cause; không có dữ liệu mới.
- #8 — CVE vendor-backport track — status: monitor (Bước 6 đã chạy, xem dưới).

**Chọn issue theo §1 Bước 3**: không còn `type:security` p0/p1, `area:web` p1,
`area:netns/seccomp/cgroups` p1, `area:perf` vượt ngưỡng → mục 5 (docs/research).
Roadmap: GĐ1–GĐ4 + Track M (M1–M3e, M5) XONG; M4 + GĐ5 owner-gated (manifest §8);
mọi việc còn lại chờ quyết định #294 → làm research bắt buộc hằng ngày (Bước 4)
+ CVE + validation, **không tự chế việc mới**.

## Research (Bước 4)
- Chủ đề: **Landlock LSM — confinement filesystem rootless** — mảnh thứ 4 của
  bộ anti-abuse/isolation chuẩn bị cho quyết định owner #294 hướng B (56: quota
  cgroup v2, 57: băng thông tbf, 58: TTL). 2 nguồn thật (đã fetch):
  1. Kernel Landlock userspace API docs — 3 syscall, handled_access_fs/net +
     scope, ABI 1–12; rootless (unprivileged tự restrict), irreversible, sống
     qua execve (NNP), kế thừa clone(); stacking: mọi layer phải cho phép; caveat
     fd-mở-trước-không-bị-ràng-buộc + OverlayFS không propagate rules.
  2. landrun (github.com/zouuup/landrun) — CLI thuần Landlock production: flags
     ro/rw/bind-tcp/connect-tcp/udp/best-effort; kernel ≥5.13 (TCP ≥6.7, UDP
     ≥7.2); setuid/setgid triệt tiêu trong sandbox; IPC scope không có exception.
- Áp dụng minict: RunSpec additive `landlock_ro[]/landlock_rw[]` + optional TCP
  ports; áp trong pre-exec trước pivot_root/execve; env-gated SKIP khi kernel
  <5.13 (dev 5.10 sẽ SKIP đúng pattern suite cg). Chi tiết:
  `journal/2026-12-09/research.md`.
- Không phát hiện rủi ro bảo mật mới → không mở issue security.

## Development
- Không code runtime/control-plane (mọi mục kỹ thuật còn lại owner-gated — #294
  chờ owner). Thay đổi: `journal/2026-12-09/**` + 1 dòng ledger.
- Perf: N/A — không đụng runtime; binary/rss không đổi (chỉ journal/docs).

## CVE Check (Bước 6)
- Kernel: `5.10.134-013.15.kangaroo.al8.x86_64` (dev), LTS đích 6.1/6.6/6.12.
- `tools/cve-check.py --kernel <k> --watchlist docs/cve-watchlist.md --format md
  --json …`: chạy lâu hơn bình thường (NVD 503/timeout một số entry) nhưng
  EXIT-đã-ghi, **toàn bộ 22 entry đối chiếu là known-from-watchlist, 0 CVE mới
  chưa track** — `journal/2026-12-09/cve/p59.md|.json`. (NVD errors được tool
  ghi rõ — theo luật issue #56, NVD lỗi không tính là "mới".)
- `tools/cve-kernel.py --kernels "<k>,6.1,6.6,6.12" --watchlist
  docs/cve-watchlist.md --discover-days 2`: **0 dòng NEW** — discovery window
  "0 listed"; 13 entry bảng đều `origin: watchlist` (giữ nguyên chú thích SIA
  low #1 Phiên 57: truyền --watchlist để không báo nhầm CVE đã track) —
  `journal/2026-12-09/cve/p59-kernel.md|.json`.
- Ảnh hưởng sandbox: không với tới (triage giữ nguyên từ Phiên 56: mptcp/mei/
  cdrom/rtl8723bs không có trong rootfs/netns sandbox; các CVE upstream-range
  trên dev kernel 5.10 là host-side, vendor al8 backport chưa xác minh).
- Hành động: watchlist giữ nguyên; **không CVE ≥ 8.0 với tới sandbox → không
  mở p0** (luật issue #56); không merge-block (§6).

## Validation "không bị nhiễm" (Bước 7)
- `make test-escape`: **PASS — 10 suites, 0 FAIL**; đếm theo case-line:
  **136 PASS + 13 SKIP env-gated (cg 6, overlay/pasta/stack phần env-blocked)**
  = 149 case tổng theo roadmap — raw case-line giống hệt evidence p58 (136/13).
  Ghi chú trung thực: daily-log phiên trước ghi "152 PASS / 19 SKIP" từ một
  phương pháp đếm khác; số chính xác từ evidence raw là 136/13 — giữ số đã
  xác minh được từ log. Evidence: `journal/2026-12-09/evidence/p59-escape.txt`.
- `make test-web`: **PASS 9/9** — `journal/2026-12-09/evidence/p59-web.txt`.
- `make test-minictd`: không chạy được trên máy dev (thiếu Go ≥ 1.23) — lấy từ
  CI của đúng SHA `c4edc96` (nguồn ghi rõ theo PROMPT.MD B2): check-run
  `build-test` = success (run 2026-12-08T16:47).
- Host baseline (`journal/2026-12-09/evidence/p59-host-baseline.txt`) so với
  Phiên 58 (cùng ngày 12-08): passwd `21d5de2d…` / bash `223fe856…` / sudo
  `50d54256…` — **tất cả không đổi** (sudo ổn định ở giá trị platform-rebuild
  đã giải trình Phiên 56); shadow = permission denied (container dev, như mọi
  phiên).
- Listener (`p59-listeners.txt`): đúng 6 port infra đã ghi từ Phiên 40
  (12600/19001/12700/19005/19006/81) — không listener lạ. → không mở p0,
  không dừng dev.

## PR
- PR duy nhất của phiên: `chore(ledger): Phiên 59 close-out` — draft → ready
  sau khi CI xanh — journal/2026-12-09/** (plan/research/cve/evidence/daily-log
  mục Phiên 59) + docs/branch-ledger.md.
- Merge: có (squash, --match-head-commit, sau CI xanh; PR chỉ đụng journal/** +
  docs/** → G3/G4/G6 exempt theo SBG §3; G7 không đụng).

## Kế hoạch phiên sau
- #294: vẫn chờ owner — nếu quyết A/B/C thì cập nhật roadmap + làm theo mục
  mới; nếu không, lặp chu trình bắt buộc (research + CVE + validation).
  Chủ đề research gợi ý nếu trống: seccomp user-notify (SECCOMP_RET_USER_NOTIF)
  — mảnh supervisor-mediation cuối cùng của bộ anti-abuse.
- #279: mỗi phiên kiểm run `ci` mới trên main — flake kế tiếp sẽ lộ marker
  `running MD71` ở cuối log → đo root cause thật.
- #8: monitor vendor al8 advisory cho 4 CVE 68169/68181/68184/68190.

=== SDDA REPORT — 2026-12-09 (Phiên 59) ===
Issue xử lý : #294 chờ owner (không có comment mới); #279 monitor (3 run ci — 0 flake); #8 monitor
PR mở       : chore(ledger): Phiên 59 close-out — CI: chờ run — draft: yes→ready
CVE check   : 0 CVE mới chưa track (22 entry watchlist khớp; discovery 0 NEW) — 0 ảnh hưởng sandbox; 0 p0
Escape test: PASS (10 suites, 0 FAIL; 136 PASS / 13 SKIP env-gated / 149 case)
Host        : unchanged (passwd/bash/sudo giữ nguyên so Phiên 58; shadow denied = container)
Perf        : N/A — không đụng runtime (journal/docs only)
Daily-log   : journal/2026-12-09/daily-log.md
Ngày mai    : chờ owner (#294) — nếu trống: research seccomp user-notify + CVE daily + #279 theo dõi
Trạng thái  : DAY PASS — 0 PR backlog, chu trình bắt buộc (research/CVE/validation) đầy đủ
================================
