# Phiên 67 — Sparse image mkosi/repart: stat vs du, và quy tắc size-gate DoD (g)

Câu hỏi (continuation p66): drop-in slot-B qua `mkosi.repart/` có phình size
image thật không (p66 caveat "placeholder `_empty` phình stat-size ảnh ~2×
nếu không sparse")? DoD (g) gate ≤ 300 MB phải đo bằng gì? Kiểm chứng bằng
cách đọc source cả hai repo (mkosi 27.1/28~devel cài trong sandbox + systemd
main raw fetch) + demo đo cục bộ. Không build được image thật trên máy dev
(bwrap/kvm) — đúng giới hạn đã ghi p63/p64.

## Nguồn 1 — mkosi main `__init__.py` (venv 28~devel, grep trực tiếp)

- Đường disk: `make_disk_image` → **dùng `context.config.repart_dirs` khi có**
  (line 3992: `if context.config.repart_dirs: return ...`) → `mkosi.repart/`
  drop-in áp dụng thật cho `Format=disk` (khớp mkosi #1228 "disk=repart").
- Gọi `systemd-repart --empty=allow --size=auto --dry-run=no
  --offline={yes,no} --root=/buildroot` (+`--empty=create` nếu output chưa
  tồn tại) — **mkosi không bao giờ truyền `--discard`** (grep "discard" = 0
  hit) → repart chạy default.
- Kích thước image = do definitions quyết định: `--size=auto` bên repart.

## Nguồn 2 — systemd main `src/repart/repart.c` (raw fetch 2026-12-13)

- `--size=auto` → `determine_auto_size()` → tổng `partition_min_size()` từng
  definition (`SizeMinBytes`; khi không khai = DEFAULT_MIN_SIZE) → arg_size.
- `resize_backing_fd()` (line ~12960): **default `arg_discard = true`** (line
  177) → nhánh `if (!arg_discard) fallocate(...)` bị **skip** → đi thẳng
  `ftruncate(writable_fd, arg_size)` → **file image sparse**. Chỉ
  `--discard=no` mới fallocate (du ≈ stat) — mkosi không dùng.
- Partition temp files cũng `ftruncate` (sparse); còn có
  `fallocate(FALLOC_FL_PUNCH_HOLE|KEEP_SIZE)` (line 5377) — repart chủ động
  đục lỗ vùng đã zero.
- **`CopyBlocks=auto`** (line 2496-2503): copy partition cùng GPT type từ
  chính thiết bị đang thao tác → pattern A/B first-boot: build slot B nhỏ,
  boot đầu tiên repart (service) clone root sang slot B. Ràng buộc bảo mật
  (line ~10694): `CopyBlocks=auto` **refuse với `--root=`** (EPERM), chỉ chạy
  chế độ block device / `--image=` loopback — tức runtime trên disk thật OK.

## Nguồn 3 — demo đo cục bộ (measurement rule, KHÔNG phải chạy repart)

Sparse file 2 GiB (truncate) + 1 MiB data thật ở giữa:
```
stat -c %s  (apparent) : 2048.0 MB
du -h        (blocks)  :    1.0 MB
du --apparent-size     : 2048.0 MB
```

## Kết luận + áp dụng cho minict

1. **p66 caveat chỉ đúng một nửa**: placeholder slot B phình **stat-size**
   (apparent), KHÔNG phình du (blocks thật). Image mkosi disk mặc định sparse
   → `du` nhỏ hơn `stat` đúng bằng vùng placeholder chưa ghi.
2. **Quy tắc đo DoD (g)**: ghi CẢ HAI số vào PR — `stat -c %s` (ngân sách
   layout, phải ≤ dung lượng flash mục tiêu) và `du -sh` (nội dung thật).
   Gate ≤ 300 MB đặt trên **cả hai** khi slot B build-time giữ nhỏ.
3. **Thiết kế A/B không cần placeholder to build-time** (resolves D74
   migration plan + p66): (i) build: root slot A + ESP, **không slot B** hoặc
   slot B `SizeMinBytes` nhỏ (vd 64 MB); (ii) runtime: drop-in
   `/usr/lib/repart.d/10-root-b.conf` (`Type=root`, same type,
   `CopyBlocks=auto`, `Weight`/`SizeMinBytes` full) — lần boot đầu
   `systemd-repart.service` clone slot A → slot B; (iii) update sau đó bằng
   sysupdate vào slot B (p65: bookworm không có sysupdate → script A/B tự
   viết dùng `dd` vào slot B đã clone, không cần tạo partition lúc update).
   Trade-off: first boot chậm thêm ~ thời gian copy 1×image (~s giây- phút,
   one-time); nếu không muốn, để sysupdate/lazy — không slot B tới update
   đầu (script tự viết phải tự tạo partition — phức tạp hơn, không khuyến
   nghị).
4. Không rủi ro bảo mật mới: toàn bộ build-side measurement + runtime
   partition growth là pattern chuẩn systemd (repart first-boot), không mở
   bề mặt mạng, không đụng rootless runtime của minict.

---

# Phiên 68 — First-boot repart khả thi trên bookworm? (unit + package filelist)

Câu hỏi (kế hoạch p67): pattern A/B first-boot qua `systemd-repart.service`
+ `/usr/lib/repart.d/` chạy được trên Debian **bookworm** không — p65 đã chốt
bookworm thiếu **sysupdate**; repart thì sao?

## Nguồn 1 — Debian bookworm filelist package `systemd` (252.39, packages.debian.org)

`/bookworm/amd64/systemd/filelist` có:
- **`/bin/systemd-repart`** — binary có mặt trong package systemd mặc định
  (không cần systemd-container như trixie-sysupdate case p65);
- `/lib/systemd/system/systemd-repart.service` + wants vào **cả**
  `initrd-root-fs.target.wants` lẫn `sysinit.target.wants`;
- `man/man5/repart.d.5.gz` + `man/man8/systemd-repart.8.gz`.
→ **Erratum/supplement p65**: bookworm thiếu **sysupdate** (đúng), nhưng có
đủ **repart** — mảnh partition-logic của A/B vẫn dùng được native.

## Nguồn 2 — unit `systemd-repart.service` của bookworm (sources.debian.org 252.39-1~deb12u2)

- `DefaultDependencies=no`, `After=initrd-usr-fs.target`,
  `Before=initrd-root-fs.target` — unit **hướng initrd** (window root CHƯA
  mount — copy block an toàn); `ConditionDirectoryNotEmpty=|/usr/lib/repart.d`
  (+ sysroot/sysusr variant) + `ConditionVirtualization=!container`;
  `ExecStart=/usr/bin/systemd-repart --dry-run=no` — không truyền --root:
  repart tự định vị root block device (exit 76 nếu không tìm thấy — unit
  SuccessExitStatus xử lý, có sẵn SuccessExitStatus=77 cho no-GPT).
- Hệ quả: nếu appliance dùng **systemd-initrd** (mkosi `Bootable=yes` +
  mkosi-initrd), drop-in `/usr/lib/repart.d/10-root-b.conf`
  (`Type=root`, `CopyBlocks=auto`, `Weight`/`SizeMinBytes` full slot) được
  xử lý trong window an toàn → clone slot A→B trước mount.
- Nếu initrd là initramfs-tools (không có systemd): repart không chạy được ở
  initrd → 2 fallback: (i) `appliance-update.sh` tự tạo partition + dd clone
  + fsck verify ở lần update đầu (live-copy của root đang mount — rủi ro
  inconsistent, mitigate bằng fsck slot B + boot-test; run như root qua
  systemd system unit — rootless constraint là cho runtime minict, không
  chặn tool bảo trì appliance); (ii) systemd-initrd cho riêng bước này.
- **Verify khi job `appliance` chạy thật (log-first)**: kiểm initrd mkosi
  sinh ra có `/usr/bin/systemd-repart` không; thiếu thì thêm package/bin
  vào `mkosi.initrd/` config. Drop-in runtime đặt vào image qua
  `mkosi.extra/usr/lib/repart.d/` (mkosi.repart/ là build-time, khác).

## Kết luận + áp dụng

- **p67 pattern giữ nguyên, giờ được phép trên bookworm**: build-time chỉ
  root slot A + ESP (slot B nhỏ/không) → first-boot repart clone → update
  script ghi slot B bằng dd. sysupdate vẫn không có trên bookworm → script
  A/B tự viết vẫn cần (D74 giữ nguyên), nhưng phần partition-handling thì
  ủy quyền cho repart thay vì sfdisk tự viết.
- Câu trả lời hai phép thử manifest §3: pattern này làm appliance boot được
  + update được với layout chuẩn GPT; không thêm bề mặt mạng.
