# Research — 2026-12-08 (Phiên 56)

## Vấn đề

GĐ4 DoD đạt 2026-11-30 (Phiên 49, #257); manifest §8 ghi rõ "trước khi mở GĐ5 phải
dừng và hỏi owner" và Track M chỉ còn M4 (chờ owner duyệt). Việc kỹ thuật còn lại
không owner-gated trong repo là nghiên cứu chuẩn bị cho hướng kế tiếp owner sẽ quyết:
**GĐ5 Appliance OS** (image ≤ 300 MB, health/update, tài liệu từ máy trắng) và lớp
nền tảng agent mục 1 — chống lạm dụng: **quota CPU/RAM/disk/băng thông, TTL, giới hạn
số sandbox** ("BẮT BUỘC trước khi public bất cứ thứ gì", roadmap "Lớp nền tảng agent").
Máy dev hiện tại: kernel 5.10.134 al8, **cgroups v1** (`/proc/self/cgroup` đo hôm nay),
uid 1001, không KVM — mọi đề xuất phải có phương án degraded cho host v1.

## Nguồn

1. **rootlesscontaine.rs — cgroup v2 delegation** (https://rootlesscontaine.rs/getting-started/common/cgroup2):
   non-root mặc định chỉ được delegate `memory` + `pids`; muốn `cpu`/`cpuset`/`io` cần
   systemd drop-in `/etc/systemd/system/user@.service.d/delegate.conf` với
   `Delegate=cpu cpuset io memory pids` + re-login/reboot. Kernel 4.15+ (khuyến nghị
   5.2+), systemd ≥ 244 (244+ cho delegate cpuset). Host không có v2 → chỉ còn
   process-granularity qua `ulimit`/`cpulimit`.
2. **systemd.resource-control(5)** (https://www.freedesktop.org/software/systemd/man/systemd.resource-control.html):
   `Delegate=` vẽ ranh giới sở hữu — cây cgroup trên unit do systemd host quản, cây
   dưới unit do tiến trình của unit tự quản (minictd ghi `memory.max`/`cpu.max`/
   `pids.max` trực tiếp vào subtree của mình, không cần daemon đặc quyền).
   `DelegateSubgroup=` (v254) đặt subgroup cho PID 1. Lưu ý an toàn của man page:
   "controller delegation to less privileged code is only safe on the unified
   hierarchy" — v1 **từ chối** delegate cho service non-root ngay cả khi yêu cầu.
3. **systemd/mkosi** (https://github.com/systemd/mkosi): builder appliance image —
   wrapper quanh `dnf --installroot`/`apt`/`pacman`/`zypper`; định dạng
   gpt/btrfs/**squashfs**/verity/luks; hỗ trợ debian/fedora/opensuse/ubuntu;
   `mkosi-initrd` build initrd từ distro packages; tích hợp kernel-install (UKI).

## Tóm tắt 5–10 dòng (vấn đề / giải pháp đã có / trade-off / áp dụng cho minict)

- **Vấn đề**: minict hiện không có quota tài nguyên per-instance (roadmap chỉ ghi
  "quota" trong DoD GĐ3 nhưng chưa hiện thực), TTL và giới hạn số sandbox cũng chưa
  có; GĐ5 cần image appliance ≤ 300 MB boot thẳng vào user thường có sẵn pasta +
  cgroup delegation.
- **Giải pháp đã có**: (a) rootless quota chuẩn ngành = cgroup v2 delegation của
  systemd (rootlesscontaine.rs + podman cùng pattern); (b) appliance image = mkosi
  (distro packages → squashfs/verity) hoặc thủ công như `mkrootfs.sh` của minict
  (busybox rootfs đã có ở GĐ1).
- **Trade-off**: delegation yêu cầu **host chuẩn bị trước** (drop-in systemd +
  re-login) — đúng mô hình "điều kiện tiên quyết kiểu manifest §5", không phải việc
  của runtime; host chỉ có v1 (như máy dev hôm nay) → không có quota
  container-granularity rootless, phải fallback RLIMIT (`RLIMIT_AS`/`RLIMIT_NPROC`)
  mức process, kém chính xác hơn; mkosi sinh image theo distro packages → khó ép
  ≤ 300 MB và mất kiểm soát tối giản so với mkrootfs.sh tự chủ; squashfs/verity của
  mkosi là điểm đáng mượn (read-only + integrity).
- **Áp dụng cho minict**: khi owner mở lớp anti-abuse — minictd tạo 1 subgroup
  cgroup v2 per-instance trong subtree được delegate (uid daemon sở hữu, zero-root),
  ghi `memory.max`/`cpu.max`/`pids.max` theo RunSpec (field additive, mặc định tối
  thiểu D74: không set → không đụng); TTL + max-sandboxes là logic thuần của daemon
  (Store, không đụng core runtime); host v1 → warn + fallback ulimit ghi rõ trong
  status. GĐ5: so mkosi (deterministic, nhược: distro-heavy) vs mở rộng mkrootfs.sh
  (kiểm soát tối giản, khớp mục tiêu ≤ 300 MB + busybox rootfs sẵn có); chốt chỉ
  khi owner mở GĐ5.

## Không phát hiện rủi ro bảo mật mới

3 nguồn đều là cơ chế đã biết, không CVE/lỗ hổng mới liên quan sandbox. Không mở
issue `type:security` (PROMPT.MD Bước 4).

---

# Phiên 57 — Research (Bước 4): băng thông per-sandbox rootless (chuẩn bị quyết định owner — hướng B #294)

> Tiếp mạch Phiên 56 (cgroup v2 delegation = quota CPU/RAM/pids). Phần còn thiếu của
> lớp anti-abuse là **băng thông + TTL**. Chủ đề hôm nay: giới hạn băng thông
> per-sandbox không root, không Docker, trên veth mà minict đã tạo sẵn (GĐ2 netns).

## Nguồn (2, đã fetch thật hôm nay)

1. **tc-tbf(8) — Linux manual page** (https://man7.org/linux/man-pages/man8/tc-tbf.8.html):
   TBF (Token Bucket Filter) là qdisc **pure shaper** — tự ép tốc độ, không drop trước
   tham số `rate`; tham số chính: `rate`, `burst/buffer` (byte phép "đi nhanh" ngắn
   hạn), `latency`/`limit`, `peakrate`+`minburst`, `mpu`. Ràng buộc vật lý: burst tối
   thiểu = `rate/HZ` (10mbit cần ≥ 10 KB); kernel chỉ có thể throttle theo jiffy →
   với rate rất thấp (≤ ~1mbit) cần `peakrate`+`minburst` mới chính xác. Lệnh mẫu:
   `tc qdisc add dev eth0 handle 10: root tbf rate 0.5mbit burst 5kb latency 70ms`.
2. **Cloud Foundry silk-release — docs/03-bandwidth-limiting.md**
   (https://github.com/cloudfoundry/silk-release/blob/develop/docs/03-bandwidth-limiting.md):
   hệ production thật giới hạn băng thông per-container trên veth: chiều **vào**
   container = tbf **egress trên host-side veth** (peer của veth container); chiều
   **ra** = redirect ingress của host-side veth sang 1 thiết bị **IFB** per-container
   bằng `mirred`, rồi tbf egress trên IFB. Lý do bắt buộc đặt phía host: **đặt limit
   trong netns container thì tenant có quyền bỏ nó** (sandbox có CAP_NET_ADMIN trong
   netns riêng) — đúng mô hình threat model của minict.

## Tóm tắt 5–10 dòng (vấn đề / giải pháp đã có / trade-off / áp dụng cho minict)

- **Vấn đề**: quota băng thông per-sandbox cho lớp anti-abuse (hướng B của #294);
  ràng buộc: rootless, không Docker, tenant (sandbox) **không được tự bỏ limit**.
- **Giải pháp đã có**: tbf qdisc trên veth — chuẩn ngành, dùng thật ở Cloud Foundry
  silk (per-container, nhiều năm production); không cần root ở phía minictd vì
  minictd sở hữu host-side veth ngay khi setup netns (GĐ2).
- **Trade-off**: (a) shape (tbf) mượt nhưng chiều "tenant ra" phải đi qua IFB
  per-sandbox = thêm 1 thiết bị/instance → đụng ngân sách RSS/disk tối giản của
  minict; (b) policing (`tc filter ... police`) drop thừa, không cần IFB, rẻ hơn
  nhưng bursty (drop tức thời thay vì đệm); (c) đặt tbf **trong** netns sandbox (tenant có
  CAP_NET_ADMIN) chỉ dùng được như best-effort/hình phạt tự nguyện — silk ghi rõ
  lý do bảo mật phải để phía host.
- **Áp dụng cho minict** (khi owner chọn hướng B): RunSpec thêm field additive
  `egress_mbit`/`ingress_mbit` (mặc định unset → không đụng gì, đúng kiểu D74);
  minictd set trên **host-side veth**: ingress-limit = `tbf` egress (đơn giản, không
  thêm thiết bị); egress-limit = `police` ingress (không IFB — giữ "nhẹ") hoặc IFB+tbf
  nếu cần shape mượt; TTL/max-sandboxes vẫn là logic Store của daemon (Phiên 56).
  Host-side tbf/police chạy được dưới uid daemon vì netns+veth thuộc userns của
  minictd — zero-root, không phá guardrail §0.
- **Không phát hiện rủi ro bảo mật mới** → không mở issue security (Bước 4 luật).

---

# Phiên 58 — Research (Bước 4): TTL per-sandbox (mảnh cuối của bộ anti-abuse — chuẩn bị #294 hướng B)

> Phiên 56: quota CPU/RAM/pids (cgroup v2 delegation); Phiên 57: băng thông (tbf/police).
> Phiên 58 hoàn thiện mảnh thứ ba: **TTL — giới hạn thời gian sống của sandbox**.

## Nguồn (2, đã fetch thật hôm nay)

1. **firejail-profile(5)** (https://manpages.debian.org/testing/firejail/firejail-profile.5.en.html):
   chỉ thị profile `timeout hh:mm:ss` — "Kill the sandbox automatically after the time
   has elapsed". TTL được khai báo **trong profile của sandbox**, nhưng người thực thi
   là tiến trình supervisor firejail (cha) — tenant bên trong không có quyền hủy
   đồng hồ. (Trang man7 firejail(1) là bản cũ, không có mục này — đã đối chiếu.)
2. **systemd.service — RuntimeMaxSec=** (https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html):
   trần wall-clock cho service unit; hết hạn → service bị terminate và vào trạng thái
   failure; mặc định "infinity"; service Type=notify có thể xin gia hạn qua
   `EXTEND_TIMEOUT_USEC`; không áp dụng cho Type=oneshot.

## Tóm tắt 5–10 dòng (vấn đề / giải pháp đã có / trade-off / áp dụng cho minict)

- **Vấn đề**: TTL per-sandbox cho lớp anti-abuse (hướng B #294) — sandbox không được
  chạy vô hạn, đồng hồ phải nằm **ngoài** tầm với của tenant (cùng threat model với
  băng thông Phiên 57: silk-record lý do host-side).
- **Giải pháp đã có**: (a) firejail — supervisor (tiến trình cha) giữ timer, hết hạn
  tự kill sandbox, TTL khai trong profile; (b) systemd — RuntimeMaxSec trên unit,
  hệ init tự giám sát, vào failure state khi hết hạn.
- **Trade-off**: timer trong daemon (pattern firejail) = zero host-dependency, kiểm
  soát đầy đủ, nhưng phải tự viết đúng (reaper loop của minictd đã có sẵn cho
  stop/stack — tận dụng được); RuntimeMaxSec (pattern systemd) = logic đã được thử
  thách nhiều năm nhưng cần user manager + 1 unit/sandbox (nặng hơn, thêm điều kiện
  tiên quyết kiểu manifest §5 như cgroup delegation Phiên 56).
- **Áp dụng cho minict**: RunSpec field additive `ttl_sec` (mặc định unset =
  infinity, đúng kiểu D74); minictd reaper ghi deadline lúc start, hết hạn:
  SIGTERM sandbox PID1 → grace (theo convention stop hiện có) → SIGKILL, status
  instance chuyển `ttl_expired` trong Store. Tenant không thể hủy — timer sống trong
  daemon ngoài netns/userns. GĐ5 (nếu owner mở): appliance có user manager sẵn →
  document RuntimeMaxSec làm lựa chọn phụ trong thiết kế.
- **Không phát hiện rủi ro bảo mật mới** → không mở issue security (Bước 4 luật).
