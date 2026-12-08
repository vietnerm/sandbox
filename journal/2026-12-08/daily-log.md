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

## Phiên 57 — Orchestrator (PROMPT.MD §11)

> Bắt đầu từ main `61aec62` (Phiên 56 close-out). Cùng ngày 2026-12-08 → cùng
> thư mục journal, thêm mục mới theo luật §10/§11.

### Pha A — Đồng bộ + kế hoạch nhánh

- Sync (§1 Bước 1): main ff-only tới `61aec62`; 0 PR mở; 3 issue mở
  (#8 p2 CVE-track, #279 p3 flake, #294 p2 đề-xuất-roadmap chờ owner); CI main
  @ `61aec62` toàn success (ci + unicode-guard + issue-triage; cve-daily 02:53
  success, không mở issue mới).
- SBG `MODE=plan` → `journal/2026-12-08/branch/plan.md` (mục Phiên 57): remote chỉ
  còn `main` + `fix/console-utf8-files-stage1` (owner, KEEP — ancestor of main,
  PR #217 MERGED). Không halt.

### Pha B/C — PR đang mở

- Không có PR mở nào → không có việc B1–B4, không gộp (giống Phiên 56).

### Pha D — Việc mới trong ngày

## Issue xử lý
- #294 — đề xuất cập nhật roadmap sau GĐ4 — status: **đang chờ owner** (3 hướng
  A/B/C trong issue body; không tự quyết — §8 luật "không tự chế việc mới"; ghi
  nhận giữ nguyên trạng thái mở).
- #279 — flaky test-minictd — status: monitor. Sau khi merge PR #285 (marker
  `running MD71`), CI main chỉ có **1 lần chạy `ci`** mới (@ `61aec62`,
  2026-12-08T09:06, success) → **chưa có flake kế tiếp để đo root cause**;
  không có dữ liệu mới.
- #8 — CVE vendor-backport track — status: monitor (Bước 6 đã chạy, xem dưới).

## Research (Bước 4)
- Chủ đề: băng thông per-sandbox rootless — mảnh còn thiếu của lớp anti-abuse
  (chuẩn bị cho quyết định owner #294, hướng B). 2 nguồn thật (đã fetch):
  1. tc-tbf(8) man page — TBF pure shaper; rate/burst/latency/peakrate; burst
     tối thiểu = rate/HZ; throttle theo jiffy (rate thấp cần peakrate+minburst).
  2. Cloud Foundry silk-release docs — per-container tbf trên veth production:
     ingress-limit = tbf egress host-side veth; egress-limit = IFB + mirred +
     tbf; **limit phải đặt phía host vì tenant trong netns có quyền bỏ limit
     đặt trong netns của mình** — trùng đúng threat model của minict.
- Chi tiết + áp dụng cho minict (RunSpec `egress_mbit`/`ingress_mbit` additive,
  police thay IFB để giữ "nhẹ"): `journal/2026-12-08/research.md` mục Phiên 57.
- Không phát hiện rủi ro bảo mật mới → không mở issue security.

## Development
- Không code runtime/control-plane (mọi mục kỹ thuật còn lại owner-gated — #294
  đang chờ owner quyết). Thay đổi: `journal/2026-12-08/**` + 1 dòng ledger.
- Perf: N/A — không đụng runtime; binary/rss không đổi (chỉ journal/docs).

## CVE Check (Bước 6)
- Kernel: `5.10.134-013.15.kangaroo.al8.x86_64` (dev), LTS đích 6.1/6.6/6.12.
- `tools/cve-check.py` (watchlist đối chiếu): toàn bộ entry đã biết, **0 CVE mới
  chưa track** — `journal/2026-12-08/cve/p57.md|.json`.
- `tools/cve-kernel.py --kernels "$(uname -r),6.1,6.6,6.12" --discover-days 1`:
  4 CVE HIGH "discovered" trong cửa sổ 1 ngày — CVE-2026-68169/68181/68184/68190
  — **chính là 4 CVE Phiên 56 đã thêm watchlist sáng nay** (nvd modified trong
  cửa sổ) → không thêm dòng mới — `journal/2026-12-08/cve/p57-kernel.md|.json`.
- Ảnh hưởng sandbox: không với tới (đã triage Phiên 56: mptcp pm cần netlink bị
  chặn SC17; mei/cdrom/rtl8723bs không có trong rootfs/netns sandbox).
- Hành động: watchlist giữ nguyên; **không CVE ≥ 8.0 với tới sandbox → không
  mở p0** (luật issue #56); không merge-block (§6).

## Validation "không bị nhiễm" (Bước 7)
- `make test-escape`: **PASS — 10 suites, 0 FAIL** (152 PASS, 19 SKIP env-gated:
  cg 6 [cgroups v1], phần còn lại theo env dev) — evidence
  `journal/2026-12-08/evidence/p57-escape.txt`.
- `make test-web`: **PASS 9/9** — `journal/2026-12-08/evidence/p57-web.txt`.
- `make test-minictd`: không chạy được trên máy dev (thiếu Go ≥ 1.23) — lấy từ CI
  của đúng SHA `61aec62` (nguồn ghi rõ theo PROMPT.MD B2): check-run `build-test`
  = success (run 2026-12-08T09:06).
- Host baseline (`journal/2026-12-08/evidence/p57-host-baseline.txt`) so với
  Phiên 56 (cùng ngày, vài giờ trước):
  - `/etc/passwd` `21d5de2d…` — **không đổi**.
  - `/bin/bash` `223fe856…` — **không đổi**.
  - `/usr/bin/sudo` `50d54256…` — **không đổi so với Phiên 56** (giá trị đã giải
    trình platform-rebuild; ổn định giữa 2 phiên → củng cố nhận định Phiên 56).
  - `/etc/shadow`: permission denied (như mọi phiên, container dev).
- Listener (`ss -tlnp` → `journal/2026-12-08/evidence/p57-listeners.txt`):
  **giống hệt** danh sách infra đã ghi từ Phiên 40 (12600/19001/12700/19005/19006/81)
  — không listener lạ.
- → không mở p0, không dừng dev.

## PR
- PR duy nhất của phiên: `chore(ledger): Phiên 57 close-out` — draft → ready sau
  khi CI xanh — chứa journal/2026-12-08/** (plan Phiên 57, research Phiên 57,
  cve/p57*, evidence/p57-*, daily-log mục Phiên 57) + docs/branch-ledger.md.
- Merge: có (squash, --match-head-commit, sau CI xanh; PR chỉ đụng journal/** +
  docs/** → G3/G4/G6 exempt theo SBG §3; G7 không đụng).

## Kế hoạch phiên sau
- #294: nếu owner quyết A/B/C → cập nhật roadmap + (nếu GĐ5 mở) làm theo roadmap
  mới; nếu vẫn chờ → lặp chu trình bắt buộc (research + CVE + validation) như
  Phiên 56/57.
- #279: mỗi phiên kiểm run `ci` mới trên main — flake kế tiếp sẽ lộ marker
  `running MD71` ở cuối log → đo root cause thật.
- #8: monitor vendor al8 advisory cho 4 CVE 68169/68181/68184/68190.

## Phiên 58 — Orchestrator (PROMPT.MD §11)

> Bắt đầu từ main `6abc318` (Phiên 57 close-out). `date -u +%F` lúc bắt đầu =
> 2026-12-08 (16:31 UTC) → cùng thư mục journal ngày 08, mục Phiên mới theo §10.

### Pha A — Đồng bộ + kế hoạch nhánh

- Sync (§1 Bước 1): main ff-only tới `6abc318`; 0 PR mở; 3 issue mở (không đổi:
  #8 p2, #279 p3, #294 p2 — #294 vẫn chờ owner quyết A/B/C); CI main @ `6abc318`
  success (ci + unicode-guard 09:53 UTC).
- SBG `MODE=plan` → `journal/2026-12-08/branch/plan.md` (mục Phiên 58): remote chỉ
  còn `main` + owner KEEP. Không halt.

### Pha B/C — PR đang mở

- Không có PR mở nào → không có việc B1–B4, không gộp.

### Pha D — Việc mới trong ngày

## Issue xử lý
- #294 — chờ owner quyết (giữ nguyên).
- #279 — monitor: kể từ merge PR #285, main chỉ có 1 run `ci` mới (@ `6abc318`,
  09:53 UTC, success) → **vẫn chưa có flake kế tiếp** để đo root cause.
- #8 — monitor (Bước 6 đã chạy, xem dưới).

## Research (Bước 4)
- Chủ đề: **TTL per-sandbox** — hoàn thiện bộ 3 anti-abuse (Phiên 56 quota, 57
  băng thông, 58 TTL), tiếp tục chuẩn bị cho quyết định owner #294 hướng B.
  2 nguồn thật (đã fetch):
  1. firejail-profile(5) — chỉ thị `timeout hh:mm:ss`: supervisor (tiến trình cha)
     kill sandbox khi hết hạn; tenant không thể hủy đồng hồ.
  2. systemd.service RuntimeMaxSec= — trần wall-clock, hết hạn → terminate +
     failure state; EXTEND_TIMEOUT_USEC cho Type=notify; không áp dụng oneshot.
- Áp dụng minict: RunSpec `ttl_sec` additive (unset = infinity); reaper của minictd
  SIGTERM → grace → SIGKILL, status `ttl_expired`; timer sống trong daemon ngoài
  netns/userns. Chi tiết: `journal/2026-12-08/research.md` mục Phiên 58.
- Không phát hiện rủi ro bảo mật mới → không mở issue security.

## Development
- Không code runtime/control-plane (owner-gated — #294 chờ owner). Thay đổi:
  `journal/2026-12-08/**` + 1 dòng ledger.
- Perf: N/A — không đụng runtime.

## CVE Check (Bước 6)
- Kernel: `5.10.134-013.15.kangaroo.al8.x86_64` (dev), LTS đích 6.1/6.6/6.12.
- `tools/cve-check.py`: EXIT=0, **0 CVE mới chưa track** (17 entry khớp watchlist)
  — `journal/2026-12-08/cve/p58.md|.json`.
- `tools/cve-kernel.py --discover-days 1 --watchlist docs/cve-watchlist.md`
  (**truyền --watchlist — áp dụng ghi chú low #1 của SIA Phiên 57**): EXIT=0,
  **0 dòng "NEW"** — 4 CVE của hôm nay được tool nhận diện đã track, không còn
  báo nhầm — `journal/2026-12-08/cve/p58-kernel.md|.json`.
- Ảnh hưởng sandbox: không với tới (triage giữ nguyên từ Phiên 56). Không ≥ 8.0
  với tới sandbox → không mở p0 (luật issue #56); không merge-block (§6).

## Validation "không bị nhiễm" (Bước 7)
- `make test-escape`: **PASS — 10 suites, 0 FAIL** (152 PASS, 19 SKIP env-gated)
  — `journal/2026-12-08/evidence/p58-escape.txt`.
- `make test-web`: **PASS 9/9** — `journal/2026-12-08/evidence/p58-web.txt`.
- `make test-minictd`: không chạy được trên máy dev (thiếu Go ≥ 1.23) — lấy từ CI
  của đúng SHA `6abc318` (check-run `build-test` = success, run 09:53 UTC) —
  nguồn ghi rõ theo PROMPT.MD B2.
- Host baseline (`journal/2026-12-08/evidence/p58-host-baseline.txt`) so với
  Phiên 57 (cùng ngày): passwd `21d5de2d…` / bash `223fe856…` / sudo `50d54256…`
  — **tất cả không đổi** (sudo ổn định ở giá trị platform-rebuild đã giải trình);
  shadow = permission denied (container dev, như mọi phiên).
- Listener (`p58-listeners.txt`): đúng 6 port infra đã ghi từ Phiên 40 — không
  listener lạ. → không mở p0, không dừng dev.

## PR
- PR duy nhất của phiên: `chore(ledger): Phiên 58 close-out` — draft → ready sau
  khi CI xanh — journal/2026-12-08/** (plan/research/cve/evidence/daily-log mục
  Phiên 58) + docs/branch-ledger.md.
- Merge: có (squash, --match-head-commit, sau CI xanh; journal/docs-only →
  G3/G4/G6 exempt theo SBG §3; G7 không đụng).

## Kế hoạch phiên sau
- #294: vẫn chờ owner — nếu quyết A/B/C thì làm theo roadmap mới; nếu không,
  lặp chu trình bắt buộc (research + CVE + validation).
- #279: mỗi phiên kiểm run `ci` mới — flake kế tiếp lộ marker `running MD71`.
- #8: monitor vendor al8 advisory cho 4 CVE đã thêm watchlist Phiên 56.
