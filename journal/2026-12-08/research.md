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
