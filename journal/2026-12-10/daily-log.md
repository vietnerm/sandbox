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

---

## Phiên 61 — Orchestrator (PROMPT.MD §11)

> Cron 2026-12-11 01:00 +08 = UTC 2026-12-10 17:00 → `date -u +%F` vẫn là
> **2026-12-10** → cùng thư mục `journal/2026-12-10/` với Phiên 60, thêm mục
> riêng "Phiên 61" (§10: nhiều phiên cùng ngày → cùng thư mục, mỗi phiên một
> mục). Bắt đầu từ main `acbbd65` (Phiên 60 close-out, PR #298 squash
> 2026-12-10T16:46).

### Pha A — Đồng bộ + kế hoạch nhánh

- Sync (§1 Bước 1): main ff-only tới `acbbd65`; 0 PR mở; 3 issue mở không đổi
  (#8 p2 CVE-track, #279 p3 flake, #294 p2 đề-xuất-roadmap chờ owner); CI main
  @ `acbbd65` 4/4 success (scan/build-test/kvm/console); runs push @ `acbbd65`
  16:46 UTC: ci + unicode-guard đều success. Scheduled runs @ `2b4b4f7` ngày
  10-12 UTC: unicode-clean-daily 02:42, cve-daily 03:37, research-log 04:32 —
  toàn success (không nudge, không mở issue CVE mới).
- SBG `MODE=plan` → append mục Phiên 61 vào `journal/2026-12-10/branch/plan.md`:
  remote chỉ còn `main` + `fix/console-utf8-files-stage1` (owner KEEP —
  `98230bf`, §0.4). Không halt.

### Pha B/C — PR đang mở

- Không có PR mở nào → không có việc B1–B4, không gộp (giống Phiên 56–60).

### Pha D — Việc mới trong ngày

## Issue xử lý

- **#294** (p2, chờ owner): 0 comment mới (chỉ bot welcome 2026-12-08) — vẫn
  giữ nguyên trạng thái, không tự quyết hướng A/B/C.
- **#279** (p3, flake monitor): run `ci` push trên main @ `acbbd65`
  (2026-12-10T16:46) = run thứ **5** kể từ merge #285 — toàn success, chưa có
  flake để đo root cause (marker `running MD71` vẫn chờ flake kế tiếp).
- **#8** (p2, CVE-track): monitor vendor al8 advisory cho 4 CVE
  68169/68181/68184/68190 — không thấy advisory mới trong discovery hôm nay.
- Không có issue mới mở từ hôm qua → không có triage gán label mới. Không có
  issue mới khả dụng cho agent (tất cả còn lại owner-gated hoặc monitor-only)
  → phiên này chỉ làm chu trình bắt buộc (research + CVE + validation), không
  phát minh việc mới.

## Research (Bước 4)

Chủ đề: **pidfd_getfd(2)** — fd acquisition cho supervisor (gợi ý từ "Kế hoạch
phiên sau" Phiên 60, hoàn thiện cặp pull/push với user-notify của Phiên 60).
Chi tiết đầy đủ ở `journal/2026-12-10/research.md` (mục Phiên 61). Tóm tắt:

- Nguồn 1 (man7): syscall 5.6 (dev 5.10 CÓ — chạy được cả dev, khác ADDFD
  5.14 env-gated), không glibc wrapper, quyền = PTRACE_MODE_ATTACH_REALCREDS,
  cùng open file description, FD_CLOEXEC mặc định, không cần cooperation của
  target (khác SCM_RIGHTS).
- Nguồn 2 (kernel docs): SECCOMP_IOCTL_NOTIF_ADDFD — chiều push (SETFD đặt số
  fd cụ thể / SEND addfd+reply nguyên tử 5.14), id phải khớp notif id (cặp quy
  tắc TOCTOU của Phiên 60).
- Ứng dụng: pull-side = inventory fd tenant (audit handle lạ); push-side =
  cấp fd whitelist qua mediation; **bề mặt mới**: tenant tự gọi được
  pidfd_getfd vào process cùng userns (5.6 có trên dev) → thêm vào blocklist
  D11 hoặc notify_mediate[] khi bật mode mediated.
- Kết luận: bộ 6 mảnh blueprint anti-abuse (quota/băng thông/TTL/Landlock/
  user-notify/pidfd_getfd) — tất cả additive, chờ owner #294.

## Development

- Không có code/runtime change trong phiên này (tất cả việc phát triển còn lại
  owner-gated qua #294). Chỉ journal + docs/branch-ledger.md.

## CVE Check (Bước 6)

- `tools/cve-check.py --kernel 5.10.134-013.15.kangaroo.al8 --watchlist
  docs/cve-watchlist.md`: **23 entry — tất cả đã track trong watchlist, 0 NEW**
  → `journal/2026-12-10/cve/p61.md|.json`.
- `tools/cve-kernel.py --kernels 5.10.134,6.1,6.6,6.12 --watchlist
  docs/cve-watchlist.md --discover-days 2`: discovery **1 listed** =
  CVE-2026-96237 (.NET, 7.5 — text-match "kernel", thực chất component .NET,
  "not affected" mọi kernel mục tiêu 5.10.134/6.1/6.6/6.12) — giống hệt Phiên
  60, **không track**; 15 entry JSON: 14 origin watchlist + 1 discovered
  → `journal/2026-12-10/cve/p61-kernel.md|.json`.
- 0 CVE ảnh hưởng sandbox, 0 p0, không mở issue. (Hai tool chạy riêng lẻ như
  bài học Phiên 58; cve-kernel truyền --watchlist như SIA low #1.)

## Validation "không bị nhiễm" (Bước 7)

- `make test-escape`: **PASS — 10 suites, 0 FAIL**; đếm theo case-line:
  **136 PASS + 13 SKIP env-gated (cg 6, phần còn lại env-blocked theo dev env)**
  = 149 case — raw case-line giống hệt p58/p59/p60 (136/13).
  Evidence: `journal/2026-12-10/evidence/p61-escape.txt`.
- `make test-web`: **PASS 9/9** — `journal/2026-12-10/evidence/p61-web.txt`.
- `make test-minictd`: không chạy được trên máy dev (thiếu Go ≥ 1.23) — lấy từ
  CI của đúng SHA `acbbd65` (nguồn ghi rõ theo PROMPT.MD B2): check-run
  `build-test` = success (run 2026-12-10T16:46).
- Host baseline (`journal/2026-12-10/evidence/p61-host-baseline.txt`) so với
  Phiên 58/59/60: passwd `21d5de2d…` / bash `223fe856…` / sudo `50d54256…` —
  **tất cả không đổi** (lần thứ 4 liên tiếp sudo ổn định ở giá trị
  platform-rebuild đã giải trình Phiên 56); shadow = permission denied
  (container dev, như mọi phiên).
- Listener (`p61-listeners.txt`): đúng 6 port infra đã ghi từ Phiên 40
  (12600/19001/12700/19005/19006/81) — không listener lạ. → không mở p0,
  không dừng dev.

## PR

- PR duy nhất của phiên: `chore(ledger): Phiên 61 close-out` — draft → ready
  sau khi CI xanh — journal/2026-12-10/** (mục Phiên 61 trong
  plan/research/daily-log + cve/evidence riêng p61-*) + docs/branch-ledger.md.
- Merge: có (squash, --match-head-commit, sau CI xanh; PR chỉ đụng journal/** +
  docs/** → G3/G4/G6 exempt theo SBG §3; G7 không đụng).

## Kế hoạch phiên sau

- #294: vẫn chờ owner — nếu quyết A/B/C thì cập nhật roadmap + làm theo mục
  mới; nếu không, lặp chu trình bắt buộc (research + CVE + validation).
  Chủ đề research gợi ý nếu trống: user_namespaces user-max/sysctl tuning
  (chạm limit userns khi chạy nhiều sandbox song song) hoặc close_range(2)
  fd-hygiene cho tenant (2.34+, khép fd leak sau exec).
- #279: mỗi phiên kiểm run `ci` mới trên main — flake kế tiếp sẽ lộ marker
  `running MD71` ở cuối log → đo root cause thật.
- #8: monitor vendor al8 advisory cho 4 CVE 68169/68181/68184/68190.

=== SDDA REPORT — 2026-12-10 (Phiên 61) ===
Issue xử lý : #294 chờ owner (0 comment mới); #279 monitor (run ci thứ 5 — 0 flake); #8 monitor
PR mở       : chore(ledger): Phiên 61 close-out — CI: chờ run — draft: yes→ready
CVE check   : 0 NEW track (23 entry watchlist; discovery 1 hit = CVE-2026-96237 .NET not affected, giống P60) — 0 ảnh hưởng sandbox — 0 p0
Escape test: PASS (10 suites, 0 FAIL; 136 PASS / 13 SKIP env-gated / 149 case)
Host        : unchanged (passwd/bash/sudo — lần thứ 4 liên tiếp không đổi; shadow denied = container)
Perf        : N/A — không đụng runtime (journal/docs only)
Daily-log   : journal/2026-12-10/daily-log.md (mục Phiên 61)
Ngày mai    : chờ owner (#294) — nếu trống: research user_namespaces user-max tuning + CVE daily + #279 theo dõi
Trạng thái  : DAY PASS — 0 PR backlog, chu trình bắt buộc (research/CVE/validation) đầy đủ
================================
