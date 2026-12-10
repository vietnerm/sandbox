# Daily Log — 2026-12-10

## Phiên 60 — Orchestrator (PROMPT.MD §11)

> `date -u +%F` lúc bắt đầu = 2026-12-10 (16:31 UTC) → thư mục
> `journal/2026-12-10/` mới. Bắt đầu từ main `2b4b4f7` (Phiên 59 close-out,
> PR #297 squash 2026-12-09). Phiên 59 đã chạy trọn vẹn ngày 09-12 UTC.

### Pha A — Đồng bộ + kế hoạch nhánh

- Sync (§1 Bước 1): main ff-only tới `2b4b4f7`; 0 PR mở; 3 issue mở không đổi
  (#8 p2 CVE-track, #279 p3 flake, #294 p2 đề-xuất-roadmap chờ owner); CI main
  @ `2b4b4f7` 7/7 success (check/cve/clean/scan/build-test/console/kvm).
  Scheduled runs @ `2b4b4f7` 10-12 UTC: unicode-clean-daily 02:42, cve-daily
  03:37, research-log 04:32 — toàn success (không nudge, không mở issue CVE).
- SBG `MODE=plan` → `journal/2026-12-10/branch/plan.md`: remote chỉ còn `main`
  + `fix/console-utf8-files-stage1` (owner KEEP — `98230bf`, §0.4). Không halt.

### Pha B/C — PR đang mở

- Không có PR mở nào → không có việc B1–B4, không gộp (giống Phiên 56–59).

### Pha D — Việc mới trong ngày

## Issue xử lý
- #294 — đề xuất cập nhật roadmap sau GĐ4 — status: **đang chờ owner** (comments
  tổng cộng chỉ có 1 comment bot 2026-12-08; chưa có quyết định A/B/C → giữ
  nguyên trạng thái mở, §8 "chờ owner duyệt thì chỉ làm tài liệu thiết kế").
- #279 — flaky test-minictd — status: monitor. Kể từ merge PR #285, main có
  **4 run `ci`**: @ `61aec62` (09:06 12-08), @ `6abc318` (09:53 12-08), @
  `c4edc96` (16:47 12-08), @ `2b4b4f7` (17:29 12-09) — **toàn bộ success** →
  vẫn chưa có flake kế tiếp để đo root cause; không có dữ liệu mới.
- #8 — CVE vendor-backport track — status: monitor (Bước 6 đã chạy, xem dưới).

**Chọn issue theo §1 Bước 3**: không còn `type:security` p0/p1, `area:web` p1,
`area:netns/seccomp/cgroups` p1, `area:perf` vượt ngưỡng → mục 5 (docs/research).
Roadmap: GĐ1–GĐ4 + Track M (M1–M3e, M5) XONG; M4 + GĐ5 owner-gated; mọi việc
còn lại chờ quyết định #294 → research bắt buộc (Bước 4) + CVE + validation,
**không tự chế việc mới**.

## Research (Bước 4)
- Chủ đề: **SECCOMP user notification (SECCOMP_RET_USER_NOTIF) — supervisor-
  mediation không root**, mảnh cuối của bộ 5 blueprint anti-abuse/isolation
  cho #294 hướng B (56 quota, 57 băng thông, 58 TTL, 59 Landlock). 2 nguồn
  thật (đã fetch):
  1. Kernel seccomp_filter docs — RET_USER_NOTIF (5.0), NEW_LISTENER fd,
     NOTIF_RECV/SEND spoof val/errno, ADDFD (5.9/5.14) inject fd nguyên tử,
     WAIT_KILLABLE_RECV; vDSO caveat; filter fd gắn filter không task.
  2. seccomp_unotify(2) — TOCTOU: pid reuse → NOTIF_ID_VALID; con trỏ phải
     copy sang supervisor rồi verify lại; **không ghi memory target**;
     USER_NOTIF_FLAG_CONTINUE chỉ dùng advisory (attacker sửa được args khi
     bị chặn); deadlock supervisor tự mediator → thread riêng; pattern an toàn
     cho privileged-syscall mediation.
- Áp dụng minict: `notify_mediate[]` additive trong RunSpec (default off);
  supervisor nằm trong minictd **ngoài domain tenant** (cùng bài học 57/58);
  cài filter NEW_LISTENER tại điểm pre-exec (cùng điểm Landlock); dev kernel
  5.10 có base NOTIF nhưng không ADDFD → suite env-gated SKIP; KHÔNG dùng
  CONTINUE cho enforce. Chi tiết: `journal/2026-12-10/research.md`.
- Không phát hiện rủi ro bảo mật mới → không mở issue security.

## Development
- Không code runtime/control-plane (mọi mục kỹ thuật còn lại owner-gated — #294
  chờ owner). Thay đổi: `journal/2026-12-10/**` + 1 dòng ledger.
- Perf: N/A — không đụng runtime; binary/rss không đổi (chỉ journal/docs).

## CVE Check (Bước 6)
- Kernel: `5.10.134-013.15.kangaroo.al8.x86_64` (dev), LTS đích 6.1/6.6/6.12.
- `tools/cve-check.py` (watchlist đối chiếu): EXIT=0, **toàn bộ 22 entry là
  known-from-watchlist, 0 CVE mới chưa track** — `journal/2026-12-10/cve/p60.md|.json`.
- `tools/cve-kernel.py --kernels "<k>,6.1,6.6,6.12" --watchlist
  docs/cve-watchlist.md --discover-days 2`: **1 CVE NEW "discovered"** —
  CVE-2026-96237 (7.5 HIGH, published 2026-10-13) — triage: note của tool +
  NVD ranges cho thấy đây là CVE **.NET** (không phải kernel), **not affected**
  trên cả 4 kernel mục tiêu (5.10 dev, 6.1, 6.6, 6.12); .NET không có trong
  rootfs minict (alpine busybox + debian base) → **không track vào watchlist,
  không ảnh hưởng sandbox** — `journal/2026-12-10/cve/p60-kernel.md|.json`.
- Ảnh hưởng sandbox: không (dev-kernel upstream-range các CVE cũ là host-side,
  vendor al8 backport chưa xác minh — triage giữ nguyên Phiên 56).
- Hành động: watchlist giữ nguyên; **không CVE ≥ 8.0 với tới sandbox → không
  mở p0** (luật issue #56); không merge-block (§6).

## Validation "không bị nhiễm" (Bước 7)
- `make test-escape`: **PASS — 10 suites, 0 FAIL**; đếm theo case-line:
  **136 PASS + 13 SKIP env-gated (cg 6, phần còn lại env-blocked theo dev env)**
  = 149 case tổng theo roadmap — raw case-line giống hệt p58/p59 (136/13).
  Evidence: `journal/2026-12-10/evidence/p60-escape.txt`.
- `make test-web`: **PASS 9/9** — `journal/2026-12-10/evidence/p60-web.txt`.
- `make test-minictd`: không chạy được trên máy dev (thiếu Go ≥ 1.23) — lấy từ
  CI của đúng SHA `2b4b4f7` (nguồn ghi rõ theo PROMPT.MD B2): check-run
  `build-test` = success (run 2026-12-09T17:29).
- Host baseline (`journal/2026-12-10/evidence/p60-host-baseline.txt`) so với
  Phiên 58/59: passwd `21d5de2d…` / bash `223fe856…` / sudo `50d54256…` —
  **tất cả không đổi** (lần thứ 3 liên tiếp sudo ổn định ở giá trị
  platform-rebuild đã giải trình Phiên 56); shadow = permission denied
  (container dev, như mọi phiên).
- Listener (`p60-listeners.txt`): đúng 6 port infra đã ghi từ Phiên 40
  (12600/19001/12700/19005/19006/81) — không listener lạ. → không mở p0,
  không dừng dev.

## PR
- PR duy nhất của phiên: `chore(ledger): Phiên 60 close-out` — draft → ready
  sau khi CI xanh — journal/2026-12-10/** (plan/research/cve/evidence/daily-log
  mục Phiên 60) + docs/branch-ledger.md.
- Merge: có (squash, --match-head-commit, sau CI xanh; PR chỉ đụng journal/** +
  docs/** → G3/G4/G6 exempt theo SBG §3; G7 không đụng).

## Kế hoạch phiên sau
- #294: vẫn chờ owner — nếu quyết A/B/C thì cập nhật roadmap + làm theo mục
  mới; nếu không, lặp chu trình bắt buộc (research + CVE + validation).
  Chủ đề research gợi ý nếu trống: pidfd_getfd (fd acquisition cho supervisor)
  hoặc user_namespaces user-max/sysctl tuning — hoàn thiện pattern supervisor
  của user-notify (Phiên 60).
- #279: mỗi phiên kiểm run `ci` mới trên main — flake kế tiếp sẽ lộ marker
  `running MD71` ở cuối log → đo root cause thật.
- #8: monitor vendor al8 advisory cho 4 CVE 68169/68181/68184/68190.

=== SDDA REPORT — 2026-12-10 (Phiên 60) ===
Issue xử lý : #294 chờ owner (0 comment mới); #279 monitor (4 run ci — 0 flake); #8 monitor
PR mở       : chore(ledger): Phiên 60 close-out — CI: chờ run — draft: yes→ready
CVE check   : 1 CVE NEW discovered (CVE-2026-96237 .NET, 7.5 — not affected mọi kernel mục tiêu, không track) — 0 ảnh hưởng sandbox — 0 p0
Escape test: PASS (10 suites, 0 FAIL; 136 PASS / 13 SKIP env-gated / 149 case)
Host        : unchanged (passwd/bash/sudo — lần thứ 3 liên tiếp không đổi; shadow denied = container)
Perf        : N/A — không đụng runtime (journal/docs only)
Daily-log   : journal/2026-12-10/daily-log.md
Ngày mai    : chờ owner (#294) — nếu trống: research pidfd_getfd + CVE daily + #279 theo dõi
Trạng thái  : DAY PASS — 0 PR backlog, chu trình bắt buộc (research/CVE/validation) đầy đủ
================================
