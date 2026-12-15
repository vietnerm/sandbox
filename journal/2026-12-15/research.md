# Research — 2026-12-15 (Phiên 71)

## Phiên 71 — `--offline=` của systemd-repart — build disk image không loop/root
(mkosi v20.2 × systemd v252 runtime × v255 build host) — điều kiện khả thi của
checklist cấu hình v2 GĐ5(e) trên CI runner không đặc quyền

**Bối cảnh**: kế hoạch p70 — checklist cấu hình v2 cho A/B first-boot (mkosi.repart
`00-esp` + `50-root` `PaddingMinBytes=2G`; `mkosi.extra/usr/lib/repart.d/`
60/70-root + unit `repart-slot-b.service`). Câu hỏi còn treo: mkosi v20.2
build Format=disk trong CI sandbox có cần loop device/root không, và
`CopyFiles=` sống sót qua mode đó không.

### Nguồn 1 — systemd/mkosi tag v20.2 (code-verified)

- `mkosi/config.py:1742–1750` — setting `[Output] RepartOffline=` (dest
  `repart_offline`), **default=True**, help: *"Build disk images without using
  loopback devices"* → mkosi v20.2 **mặc định build disk offline**.
- `mkosi/__init__.py:2571–2625` `make_image()` — lệnh:
  `systemd-repart --empty=allow --size=auto --dry-run=no --json=pretty
  --no-pager --offline={yes_no(config.repart_offline)} --seed … [--root root]
  [--definitions d]`; sandbox = `context.sandbox(devices=not repart_offline,
  options=[--bind staging staging, --bind root root, --ro-bind definitions d])`
  → offline=yes ⇒ sandbox **không có quyền device**, cây rootfs + definitions
  được bind vào cho repart đọc.
- `mkosi/__init__.py:3534` — `if not config.repart_offline and os.getuid() != 0:
  die("Must be root to build … RepartOffline=no")` → **RepartOffline=no cấm
  với non-root**; CI không đặc quyền bắt buộc giữ default yes.
- `mkosi/__init__.py:2190` — `check_systemd_tool(config, "systemd-repart",
  version="254", reason="build disk images")` → mkosi v20.2 yêu cầu repart
  **build host ≥ v254** (khớp: `--offline` mới xuất hiện ở v254).
- `mkosi/__init__.py:2638–2675` `make_disk()` — dùng `repart_dirs`
  (`mkosi.repart/`) nếu có, **thay toàn bộ default template**; default template
  tự viết `00-esp.conf` (Type=esp, Format=vfat, `CopyFiles=/boot:/`,
  `CopyFiles=/efi:/`, SizeMin/Max=512M) + `50-root.conf` (Format=<distro fs>,
  `CopyFiles=/`, `Minimize=guess`) — khớp ghi chú p70; call cuối
  `make_image(..., root=context.root, definitions=definitions)`.
- `mkosi/__init__.py:3127` — `--offline=no` hard-code **chỉ dùng ở verb
  `mkosi boot`** (grow disk trước khi boot), không liên quan build CI.

### Nguồn 2 — systemd/systemd tags v252 (runtime) vs v255 (build host noble)

- **v252 `src/partition/repart.c`: 0 match "offline"** (5977 dòng) → flag
  `--offline` **không tồn tại ở v252**. Hệ quả kiến trúc: `--offline` là chuyện
  của **repart trên build host** (noble 255.4 ≥ 254 ✓); **runtime appliance
  (bookworm v252) không bao giờ nhận `--offline`** — clone slot B first-boot
  (thiết kế v2: `repart-slot-b.service` chạy `systemd-repart --dry-run=no`
  ở root context trên block device thật) dùng mode mặc định của v252, không
  bị ảnh hưởng. `CopyFiles=` v252 vẫn nguyên (`config_parse_copy_files`
  :1244/:1488, `do_copy_files` :3228) — đủ cho checklist v2.
- **v255 `repart.c`** — `arg_offline` (:167, default -1 = auto; parse
  `--offline=auto|yes|no` :6884):
  - `partition_target_prepare()` :3578 — khi `arg_offline > 0` **bỏ hẳn
    `loop_device_make()`**, đi thẳng `prepare_temporary_file()`: comment gốc
    *"let's write to a regular file that we copy into the final image so we can
    run in containers and without needing root privileges"*; reflink khi fs hỗ
    trợ. Mode `auto` (-1) thử loop trước, fallback temp-file khi `-ENOENT`/
    `!ERRNO_IS_PRIVILEGE` — **trừ khi partition dùng btrfs subvolume** (bắt
    buộc loop thật).
  - `context_mkfs()` :4782+ — populate khi **không có loop** (offline): dựng
    **cây staging** bằng `partition_populate_directory()` (copy nguồn
    `CopyFiles=` theo `--root`/arg_root — chính là cây rootfs mkosi bind vào)
    rồi `make_filesystem(..., root=staging)` ⇒ mkfs populate qua option
    `--root=`/`-d` của chính mkfs, **không cần mount**.
  - `src/shared/mkfs-util.c:46` `mkfs_supports_root_option()` = `fstype_is_ro()
    || ext2|ext3|ext4|btrfs|vfat|xfs` → **ext4 (50-root `CopyFiles=/`) và vfat
    (ESP `CopyFiles=/efi:/ /boot:/`) đều populate được offline**.
  - `mkfs-util.c:104` `do_mcopy()` — vfat populate dùng **mtools `mcopy -s -p
    -Q -m -i <node>`** ⇒ runner cần gói `mtools`; thiếu → `EPROTONOSUPPORT
    "Could not find mcopy binary."` (watch-item CI mới cho #302 khi job
    appliance chạy thật).

### Trade-off / áp dụng cho minict GĐ5(e)

- **CI (build-time)**: mkosi v20.2 default đủ — unprivileged, không loop,
  không root; chỉ cần `systemd-repart ≥254` (noble 255 ✓), `e2fsprogs`,
  `mtools` (mcopy cho ESP vfat). Checklist v2 giữ nguyên; **thêm 1 dòng vào
  checklist #302: kiểm `mcopy` trên runner trước khi build** (log-first).
- **Runtime (first-boot)**: v252 không có `--offline` — clone slot B chạy mode
  block-device mặc định ở root context; mọi kết luận p69/p70 về v252
  (`CopyBlocks=auto` resolve `find_backing_devno("/")` chỉ ở root runtime,
  `PaddingMinBytes=` tính vào `--size=auto`) giữ nguyên giá trị.
- **Rủi ro còn lại**: mode `auto` (không set RepartOffline) có thể chọn nhánh
  loop nếu runner cho phép loop → hành vi khác offline=yes; checklist v2 nên
  **ghim `[Output] RepartOffline=yes`** (default nhưng ghi tường minh) để build
  deterministic giữa các runner.
- Btrfs subvolume: không dùng trong thiết kế (ext4 root + vfat ESP) — mốc
  "subvolume cần loop" không chạm thiết kế hiện tại.

### Kết luận một dòng

Build disk mkosi v20.2 trên CI không đặc quyền là **khả thi và là default**
(offline = temp-file + mkfs `--root=` populate, không loop); runtime v252
không dính flag này; checklist v2 chỉ cần thêm `mtools` + ghim
`RepartOffline=yes`.
