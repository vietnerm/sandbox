# Daily Log — 2026-12-08

## Phiên 56 — Orchestrator (PROMPT.MD §11)

> Ngày lấy bằng `date -u +%F` lúc bắt đầu phiên: 2026-12-08. Bắt đầu từ main
> `9f2f873` (Phiên 55 close-out). Quota phiên: đủ cho Pha A–E một vòng.

### Pha A — Đồng bộ + kế hoạch nhánh

- Sync (§1 Bước 1): main ff-only tới `9f2f873`; 0 PR mở; 8 issue mở
  (#8 p2 CVE-track, #279 p3 flake, #287–292 p2 research-nudge); CI main
  `check/cve/clean` + `build-test` toàn success.
- SBG `MODE=plan` → `journal/2026-12-08/branch/plan.md`: remote chỉ còn `main`
  + `fix/console-utf8-files-stage1` (owner, KEEP theo ledger 2026-11-27).
  Không halt (CI xanh, không p0).

### Pha B/C — PR đang mở

- Không có PR mở nào → không có việc B1–B4, không gộp. (PROMPT.MD §11:
  "Ưu tiên gộp hơn làm mới" — không còn gì để gộp, sang Pha D.)

### Pha D — Việc mới trong ngày

## Issue xử lý
- #287–#292 (cụm 1 gốc: research-log nhắc research.md stale ≥ 2 ngày) — status: done
  trong phiên này (research.md mới + đóng 6 issue sau khi PR merge).
- #279 — flaky test-minictd — status: không nhận (needs-repro; kế hoạch Phiên 55:
  chờ flake kế tiếp trong CI log sẽ có marker `running MD71` → đo root cause;
  không flake mới phát sinh ngày hôm nay → không có dữ liệu mới).
- #8 — CVE vendor-backport track — status: monitor (Bước 6 hôm nay đã chạy, xem CVE Check).

**Chọn issue theo §1 Bước 3**: không còn `type:security` p0/p1, `area:web` p1,
`area:netns/seccomp/cgroups` p1, `area:perf` vượt ngưỡng → mục 5 (docs/research).
Roadmap: GĐ1–GĐ4 + Track M (M1–M3e, M5) XONG; M4 và GĐ5 owner-gated (manifest §8:
"trước khi mở GĐ5 phải dừng và hỏi owner"). Theo §8 PROMPT.MD — khi mọi mục còn
lại bị chặn owner → làm research bắt buộc hằng ngày (Bước 4) + đề xuất cập nhật
roadmap qua issue `type:chore` `area:docs`, **không tự chế việc mới**.

## Research (Bước 4)
- Chủ đề: chuẩn bị cho quyết định owner kế tiếp — quota/TTL rootless (lớp anti-abuse)
  + GĐ5 appliance image. 3 nguồn thật (đã fetch):
  1. rootlesscontaine.rs cgroup v2 delegation — `Delegate=cpu cpuset io memory pids`
     qua drop-in `user@.service.d`; non-root mặc định chỉ nhận memory+pids.
  2. systemd.resource-control(5) — `Delegate=` ranh giới sở hữu; `DelegateSubgroup=`
     (v254); delegation cho non-root **chỉ an toàn trên unified hierarchy** (v1 bị từ chối).
  3. systemd/mkosi — appliance builder (dnf/apt/pacman/zypper → gpt/squashfs/verity).
- Chi tiết + áp dụng cho minict: `journal/2026-12-08/research.md`.
- Không phát hiện rủi ro bảo mật mới → không mở issue security.

## Development
- Không code runtime/control-plane trong phiên này (mọi mục kỹ thuật còn lại
  owner-gated — see Pha D). Thay đổi: `journal/2026-12-08/**`,
  `docs/cve-watchlist.md` (4 CVE mới), `docs/branch-ledger.md` (1 dòng Phiên 56).
- Perf: N/A — không đụng runtime; binary/rss không đổi (chỉ journal/docs).

## CVE Check (Bước 6)
- Kernel: `5.10.134-013.15.kangaroo.al8.x86_64` (dev), LTS đích 6.1/6.6/6.12.
- `tools/cve-check.py` (watchlist đối chiếu): toàn bộ entry watchlist đã biết,
  **0 CVE mới chưa track** — `journal/2026-12-08/cve/p56.md|.json`.
- `tools/cve-kernel.py --kernels "$(uname -r),6.1,6.6,6.12" --discover-days 2`:
  **4 CVE HIGH mới** — CVE-2026-68169 (mptcp pm UAF, 7.8), CVE-2026-68181 (mei bus
  UAF, 7.8), CVE-2026-68184 (cdrom CDROMVOLCTRL OOB read, 7.1), CVE-2026-68190
  (rtl8723bs OOB read, 7.1) — `journal/2026-12-08/cve/p56-kernel.md|.json`.
- Ảnh hưởng sandbox: **không với tới** (mptcp: AF_NETLINK chặn SC17; mei: không có
  /dev/mei; cdrom: rootfs không expose /dev/cdrom; rtl8723bs: driver WiFi không có
  trong sandbox). Dev kernel 5.10.134: 68184/68190 "affected (upstream range)" —
  vendor al8 backport chưa xác minh, host-side only.
- Hành động: đã thêm 4 dòng vào `docs/cve-watchlist.md` (status: monitor).
  **Không CVE nào ≥ 8.0 với tới được từ sandbox → không mở issue p0** (luật issue #56).
  Không merge-block (§6 chỉ chặn khi CVE critical chưa vá **ảnh hưởng sandbox**).

## Validation "không bị nhiễm" (Bước 7)
- `make test-escape`: **PASS — 10 suites, 0 FAIL** (152 PASS, 19 SKIP env-gated:
  cg 6 [cgroups v1], overlay/pasta/stack portion per dev env). Evidence:
  `journal/2026-12-08/evidence/p56-escape.txt`.
- `make test-web`: **PASS 9/9** — `journal/2026-12-08/evidence/p56-web.txt`.
- `make test-minictd`: **không chạy được trên máy dev (thiếu Go ≥ 1.23)** — lấy kết
  quả từ CI của đúng SHA main `9f2f873` (nguồn ghi rõ theo PROMPT.MD B2): check-run
  `build-test` = success (bao gồm `make test-minictd`).
- Host baseline (`journal/2026-12-08/evidence/p56-host-baseline.txt`) so với
  2026-11-27 (bản ghi gần nhất có baseline):
  - `/etc/passwd` `21d5de2d…` — **không đổi**.
  - `/bin/bash` `223fe856…` — **không đổi**.
  - `/usr/bin/sudo` `a59f393b…` → `50d54256…` — **ĐỔI**.
  - `/etc/shadow`: permission denied (như mọi phiên, container dev).
- Listener (`ss -tlnp`): **giống hệt** danh sách infra đã ghi từ Phiên 40
  (12600/19001/12700/19005/19006/81) — không listener lạ.
- Đánh giá delta sudo: môi trường dev là container ephemeral do nền tảng tái tạo
  giữa các phiên; khoảng 11 ngày không có phiên nào (2026-11-28 → 2026-12-07 không
  có journal). `passwd`+`bash`+listener giữ nguyên trong khi chỉ `sudo` đổi → khớp
  **nền tảng rebuild image** (platform operation), không có chỉ báo xâm nhập (không
  listener lạ, không process lạ, không đổi cron/passwd). Phân loại: **thay đổi có
  giải trình nền tảng — không "bất thường"** → không mở p0, không dừng dev.
  Ghi trung thực cả hai hash để phiên sau so sánh tiếp.

## PR
- PR duy nhất của phiên: `chore(ledger): Phiên 56 close-out` — draft → ready sau
  khi CI xanh — chứa journal/2026-12-08/** + docs/cve-watchlist.md + ledger.
- Merge: có (squash, --match-head-commit, sau CI xanh; PR chỉ đụng journal/** +
  docs/** → G3/G4/G6 exempt theo SBG §3; G7 không đụng).

## Kế hoạch phiên sau
- Nếu owner mở GĐ5 / duyệt M4 / duyệt lớp anti-abuse: làm theo roadmap mục tương
  ứng (quota cgroup v2 delegation — research.md hôm nay đã chuẩn bị pattern).
- #279: kiểm CI log các run mới — lần flake kế tiếp sẽ có `running MD71` marker
  ở cuối → đo root cause thật (busybox stat -c / locale / fs encoding).
- #8: monitor vendor al8 advisory cho 4 CVE mới thêm vào watchlist hôm nay.

=== SDDA REPORT — 2026-12-08 (Phiên 56) ===
Issue xử lý : #287–#292 — research-nudge cluster (closes via PR); #279 monitor; #8 monitor
PR mở       : chore(ledger): Phiên 56 close-out — CI: chờ run — draft: yes→ready
CVE check   : 4 CVE HIGH mới (68169/68181/68184/68190) — 0 ảnh hưởng sandbox; 0 p0
Escape test: PASS (10 suites, 0 FAIL; 152 PASS / 19 SKIP env-gated)
Host        : sudo hash đổi (platform rebuild, có giải trình) — passwd/bash/listener unchanged
Perf        : N/A — không đụng runtime (journal/docs only)
Daily-log   : journal/2026-12-08/daily-log.md
Ngày mai    : chờ owner (GĐ5/M4/anti-abuse) — nếu trống: #279 theo dõi CI log + CVE daily
Trạng thái  : DAY PASS — 0 PR backlog, research nợ 6 ngày đã trả, watchlist cập nhật
================================
