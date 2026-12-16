# Research — 2026-12-12 (Phiên 65)

## Chủ đề 1 — Cơ chế update appliance: systemd-sysupdate vs script A/B tự viết (GĐ5-d)

Vì sao: GĐ5 (d) đã chốt `tools/appliance/appliance-update.sh` (bundle tar.zst + sha256
pin + swap A/B + rollback health-gate — Phiên 62). Cần kiểm chứng: có "phát minh lại
bánh xe" không (D74)? systemd đã có `systemd-sysupdate` — nếu dùng được trên Debian
bookworm thì script tự viết là thừa.

**Nguồn 1 — freedesktop systemd-sysupdate(8)**: https://www.freedesktop.org/software/systemd/man/systemd-sysupdate.html
- A/B (thậm chí A/B/C…) update cho partition/file/directory; download→unpack→write vào
  slot rảnh, activate khi xong; nhận bản dở dang qua lần gọi sau (robust against
  incomplete download). Transfer files tại `/usr/lib/sysupdate.d/*.conf`; đi kèm
  systemd-sysupdate-update.service/.timer (download+install định kỳ) và
  -reboot.service/.timer (reboot đêm, tách riêng — đúng pattern "cập nhật tối thiểu"
  của roadmap). Đánh dấu **experimental** ngay trong trang man ("subject to change at
  any given moment"). Ghi chú quan trọng: khi ghi partition, partition phải **tồn tại
  sẵn** (không tự tạo — cần systemd-repart để tạo slot B lúc build/boot).
  Vài option ghi rõ "Added in version 251" → sysupdate **ra đời ở systemd 251**
  (5/2022, khớp Phoronix "Systemd 251 Released With systemd-sysupdate Introduced",
  https://www.phoronix.com/news/systemd-251).

**Nguồn 2 — Debian manpages/packages (kiểm chứng empirical qua HTTP status)**:
- `manpages.debian.org/bookworm/systemd-container/systemd-sysupdate.8.en.html` trả
  **302 redirect** tới trang **trixie** (title giữ "Debian trixie") — manpages.debian.org
  fallback về suite gần nhất có trang đó ⇒ bookworm **không có** trang man này.
- `packages.debian.org/bookworm/amd64/systemd-container/filelist` — 0 file nào chứa
  "sysupdate"/"updatectl" (chỉ machinectl/nspawn/...).
- `manpages.debian.org/trixie/systemd-container/systemd-sysupdate.8.en.html` → **200**:
  trixie (systemd 257) ship systemd-sysupdate(8) + updatectl trong package
  `systemd-container`; systemd 257 thêm service `systemd-sysupdated` cho client
  không đặc quyền (LWN: https://lwn.net/Articles/1001657).
- Khớp lời than trên r/debian (3/2023): "sysupdate went into systemd from version 251
  but it's not on my Debian system" — Debian không build trong bookworm.

**Kết luận áp dụng cho minict**:
1. Bookworm (systemd 252) **không có** sysupdate → `appliance-update.sh` tự viết là
   **bắt buộc**, không phải phát minh lại (D74 thoả); thiết kế bundle tar.zst + sha256
   pin (pattern fetch-* D37/D46) + swap A/B ở mức bundle (minict* + console) — đúng
   mức thấp nhất mà bookworm hỗ trợ.
2. Migration path ghi nhận: khi appliance rebase sang **trixie** (systemd 257),
   thay script bằng sysupdate transfer files (root partition A/B qua systemd-repart
   + bundle component), vẫn giữ nguyên yêu cầu sha256 pin (sysupdate hỗ trợ SHA256=
   trong transfer file). sysupdate còn experimental upstream → chỉ migrate khi đã
   ổn định + image đã có repart slot B lúc build.
3. Điểm cần nhớ nếu sau này dùng sysupdate: partition slot B phải được **tạo lúc
   build** (mkosi.conf Format=disk hiện chỉ có ESP+root) — thêm systemd-repart
   partition lúc build hoặc chuyển sang Format=disk với partition table trống sẵn.

## Chủ đề 2 — Serial console boot-gate cho job `appliance` (contingency p64)

Vì sao: p64 ghi "Boot-gate serial nếu không thấy output: thêm `console=hvc0` (v24
virtconsole)". Kiểm chứng trước khi job CI chạy thật lần đầu.

**Nguồn 3 — unix.SE 751827** (https://unix.stackexchange.com/questions/751827/):
Debian build kernel với `CONFIG_VIRTIO_CONSOLE=m` (module, không built-in) ⇒
`console=hvc0` chỉ hoạt động sớm nếu initrd chứa `virtio_console` (thêm vào
`/etc/initramfs-tools/modules` + `update-initramfs`); QEMU phải có `-device
virtio-serial-pci` + `-device virtconsole,chardev=...`. Khi module có mặt, systemd
tự spawn `serial-getty@hvc0.service`.

**Nguồn 4 — SO 65509347 + ArchWiki serial console + systemd issue #15656**:
- x86 QEMU: ISA serial **built-in**, không cần module → `console=ttyS0` + qemu
  `-nographic` (hoặc `-serial mon:stdio`) là đường ngắn nhất cho boot-log trong CI
  (https://stackoverflow.com/questions/65509347/, https://wiki.archlinux.org/title/Working_with_the_serial_console).
- Kernel console output đi tới **console= cuối cùng** trong cmdline → phải đặt
  `console=ttyS0` sau `console=tty1` nếu cả hai (lima issue #1659 cùng khuyến nghị).
- systemd issue #15656: boot có thể treo khi `console=ttyS0` nhưng máy không có
  serial port thật — không áp dụng cho qemu x86 (luôn có ttyS0).

**Kết luận áp dụng**: nếu boot-gate #302 không thấy output lần chạy đầu:
1. Đường ưu tiên: thêm `console=ttyS0` vào `KernelCommandLine=` của mkosi.conf
   (hoặc append qua mkosi.boot cmdline) + qemu `-nographic` đọc stdout — không đụng
   initrd, không thêm device.
2. `console=hvc0` chỉ là tối ưu sau (đa console song song, low-latency) — phải kèm
   `virtio_console` vào initrd + 2 device qemu; chi phí cấu hình cao hơn.
3. Đặt `console=ttyS0` **cuối** danh sách console= hiện có trong mkosi.conf để nhận
   toàn bộ output kernel.

(Cả hai chủ đề là research-only cho GĐ5(e) chờ owner merge #302 — không mở PR code
ngày hôm nay vì không build/boot được mkosi trên máy dev; chi tiết đã sẵn sàng để
áp dụng ngay khi job CI chạy thật.)


---

# Research — 2026-12-12 (Phiên 66) — systemd-repart: slot B lúc build (chuẩn bị migration sysupdate)

Vì sao: kế hoạch p65 — nếu owner vẫn im lặng, research `systemd-repart` để chuẩn bị
migration sysupdate (khi appliance rebase trixie): partition slot B phải **tồn tại
sẵn lúc build** (p65 Nguồn 1: sysupdate không tự tạo partition).

**Nguồn 1 — mkosi.1.md (main, v26-era, raw.githubusercontent.com/systemd/mkosi)**:
- Output `disk` được sinh **qua systemd-repart** từ trước (issue #1228 "Switching to
  systemd-repart", 10/2022) — mkosi tự chạy repart với `--root=<image-root>` ở cuối
  build. Định nghĩa partition của agent đặt qua setting **`RepartDirectories=`** hoặc
  thư mục **`mkosi.repart/`** ngay tại repo; khi có thư mục này, mkosi bỏ default
  (`00-esp.conf` bootable + root) và dùng trọn bộ của mình → thêm slot B là **drop-in
  config**, không đụng logic build.
- Verity: mkosi parse roothash từ JSON output của repart rồi nhúng vào UKI cmdline.

**Nguồn 2 — nixcademy "NixOS OTA with systemd-sysupdate"** (appliance dùng nguyên
pattern repart+sysupdate; repo mẫu applicative-systems/nixos-appliance-ota-update):
- Pattern slot B: một partition placeholder **`_empty`** (`Type=linux-generic`,
  `SizeMinBytes=SizeMaxBytes=<root-size>`, `SplitName=-`) đặt **trước** partition
  chính → lần update đầu, sysupdate ghi đè placeholder thành slot B.
- Partition label mang version (`Label="…_@v"`) + sysupdate `Target.Type=partition`,
  `InstancesMax=2` (A+B), `ReadOnly=yes`, `MatchPattern` khớp label.

**Nguồn 3 — mkosi issue #2024** (đọc lại với bối cảnh repart): A/B sysupdate cần UKI
biết boot partition nào — roothash/usrhash trên cmdline; hạn chế: `KernelCommandLine=`
tĩnh của mkosi không encode được roothash theo slot → với minict (không UKI, grub +
kernel của Debian), dùng **GPT auto-discovery** (`Type=root`, systemd gpt-auto) hoặc
loader entry theo label thay vì `root=` cố định.

**Nguồn 4 — repart.d(5) (man7)** + systemd.io/BUILDING_IMAGES: repart chạy được
**unprivileged** khi build image cùng owner files ("as an unprivileged user to build
an image of files and directories owned by the same user") — khớp ràng buộc rootless
của minict; systemd.io khuyến nghị image-safe build (keys sinh trên máy boot đầu).

**Kết luận áp dụng cho minict (khi migrate trixie/sysupdate)**:
1. Drop-in `tools/appliance/mkosi.repart/`: `00-esp.conf` + `10-root.conf` (label
   `minictos_@v`, `Type=root`, squashfs/ext4, `Minimize=off`) + `15-empty.conf`
   (placeholder đúng cỡ root, `SplitName=-`) — chuẩn hoá 3-file, giữ Format=disk.
2. **Cẩn trọng size gate ≤ 300 MB**: placeholder `_empty` làm stat-size ảnh raw phình
   gấp ~2 (nếu image không sparse). Phải kiểm sparse-mâcement của repart (mặc định
   ghi sparse) và **đo `du --block-size=1` + `stat` cả hai** khi tick DoD (g); nếu
   không sparse → chỉ bật slot B khi budget disk nới, hoặc slot B size = bundle
   (không phải full root).
3. Chưa làm hôm nay: mkosi trên main vẫn bookworm (không sysupdate) — `mkosi.repart/`
   chỉ có giá trị sau khi rebase trixie; ghi làm TODO trong kế hoạch GĐ5 sau (e).
