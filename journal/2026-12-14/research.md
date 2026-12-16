# Research — 2026-12-14 (Phiên 69)

## Phiên 69 — repart.d(5) systemd v252 (bookworm): keys cho A/B drop-in (chuỗi p65→p68)

**Vấn đề**: p68 chốt hướng A/B first-boot qua drop-in `/usr/lib/repart.d/70-root-b.conf`
(`Type=root`, `CopyBlocks=auto`) nhưng chưa đối chiếu keys với **systemd 252.39
(bookworm)** — drop-in có thể vô tình dùng keys chỉ có ở v28 (phiên bản mkosi
build research p67). Cần xác nhận keys khả dụng ở v252 trước khi viết config.

**Nguồn mới (2)**:
1. man `repart.d.xml` tag v252 upstream
   (raw.githubusercontent.com/systemd/systemd/v252/man/repart.d.xml)
2. unit `systemd-repart.service.in` tag v252 upstream
   (raw.githubusercontent.com/systemd/systemd/v252/units/systemd-repart.service.in)

**Kết quả — keys tồn tại ở v252** (tra từng key trong man):
- `Type=` — có (identifiers: `root`, `esp`, `usr`, `swap`, `home`, `var`…);
  default `linux-generic`.
- **`CopyBlocks=` — có, hỗ trợ `auto`**: "source to copy from is automatically
  picked up from the running system (or the image specified with --image=).
  A partition that matches both the configured partition type … and the
  currently mounted directory appropriate for that partition type"; gọi là
  "self-replicating systems" — đúng use-case A/B của GĐ5(e).
- `SizeMinBytes=`/`SizeMaxBytes=` — có (default min 10M, không max; min 4096B).
- `Weight=` — có (default 1000, phân phối elastic theo trọng số).
- `Priority=` — có (drop partition không fit khi thiếu chỗ).
- `PaddingWeight=`/`PaddingMinBytes=`/`PaddingMaxBytes=` — có ("useful if empty
  space shall be left for later additions" — dùng chừa free space cho B).
- `GrowFileSystem=`, `Flags=`, `NoAuto=`, `ReadOnly=` — có.
→ **Không key nào trong thiết kế A/B cần v28** — drop-in viết cho 252 viết được
ngay, không cần guard phiên bản.

**Kết quả — pattern A/B first-boot là pattern chính thống của v252**: chính man
v252 có ví dụ riêng "Create B partitions in an A/B Verity setup, if missing":
ship chỉ A-set (root 512M cố định + verity 64M), B-set tạo first boot bằng
symlink đến definition của A (`ln -s 50-root.conf /usr/lib/repart.d/70-root-b.conf`).
→ Hướng p67/p68 không phải hack, là documented use-case.

**Semantics quan trọng xác nhận được từ man** (ảnh hưởng thiết kế):
- `CopyBlocks=` chỉ có tác dụng khi partition **mới tạo**; partition đã tồn tại
  không bao giờ bị ghi đè ("existing data is never overwritten") → idempotent,
  reboot an toàn, không phá slot đang chạy.
- Copy ghi vào đĩa **trước khi** cập nhật partition table → "partition either
  doesn't exist or exists fully populated" — atomic, không có trạng thái dở dang.
- Source `auto` phải multiple-of-512 và non-empty; partition mới được tạo
  "as least as big as required to fit the data in" (data size = thêm minimum
  size cho allocation) → B tự lớn đủ chứa A, không cần đo trước.
- Matching: definition files sort theo filename, gán lần lượt theo Type UUID;
  definition nào không có partition tương ứng = tạo mới (append cuối bảng).

**Unit v252 upstream khớp đúng unit bookworm 252.39 đã đọc ở p68**:
`DefaultDependencies=no`, `After=initrd-usr-fs.target`,
`Before=initrd-root-fs.target shutdown.target`, 10 điều kiện
`ConditionDirectoryNotEmpty=|/usr/lib/repart.d` (+ `/usr/local/lib`, `/etc`,
`/run`, `/sysroot/…`, `/sysusr/…`), `ExecStart=systemd-repart --dry-run=no`;
comment trong unit: "The tool returns 77 if there's no existing GPT partition
table" (exit 76/77 không phải lỗi, khớp ghi chép p68).

**Hệ quả thiết kế cho GĐ5(e)** (tinh chỉnh tiếp p67/p68):
1. **Cách sạch nhất — không ship slot B trong image**: `mkosi.repart/` chỉ có
   `50-root.conf` (A). Drop-in B (`70-root-b.conf`: `Type=root`,
   `CopyBlocks=auto`, không SizeMaxBytes) đặt vào `mkosi.extra/usr/lib/repart.d/`
   — build-time repart không thấy (né EPERM `--root=` p67), runtime initrd thấy
   → first boot: tạo B + clone A nguyên khối, **không cần script tự viết** nếu
   initrd có systemd-repart.
2. Image ship nhỏ thật: stat ≈ du ≈ A — **tự giải quyết caveat sparse
   stat-vs-du của p66/p67 cho slot B** (vấn đề chỉ còn ở chính A nếu A sparse
   do `--size=auto`); size-gate DoD (g) vẫn ghi cả stat + du.
3. **Bắt buộc chừa free space**: B tạo first boot cần chỗ trống trên disk.
   `--size=auto` build-time = tổng SizeMinBytes các definition build (chỉ A) →
   phải thêm `PaddingMinBytes=` ~ kích thước A vào definition A để disk có
   trailing free space bằng đúng nửa disk (A/B 50/50).
4. Điều kiện tiên quyết còn lại (log-first khi job `appliance` chạy được sau
   merge #302): initrd mkosi bookworm có `systemd-repart` + unit chạy trong
   initrd window. Fallback giữ nguyên p68: script tạo partition + dd + fsck.

**Trade-off**: nếu initrd không có systemd-repart → phải fallback script (p68)
hoặc thêm `InitrdPackages=` mkosi (cần xác minh với mkosi 20.2/noble mà owner
dùng — dev/log-first). Symlink-pattern của man không áp dụng được cho mình vì
A của mkosi có SizeMinBytes ≠ SizeMaxBytes (elastic) — dùng definition riêng
cho B (không symlink) để kiểm soát `CopyBlocks=auto` + padding.

**Áp dụng cho minict**: giữ nguyên BLOCKED-ON-OWNER — thiết kế A/B đã đủ chặt
(3 nguồn upstream v252 khớp nhau), chờ merge #302 thì verify log-first; khi
đó tick DoD (g) bằng stat+du và xác nhận initrd-repart.

## Phiên 70 — `--size=auto` + padding (repart v252 code) + mkosi v20.2 disk build; erratum cho hướng first-boot của p69

**Vấn đề**: p69 thiết kế "không-ship-B" còn 2 điều kiện chưa chốt: (a) `--size=auto`
của systemd-repart có tính `PaddingMinBytes=` vào tổng disk không (điều kiện chừa
free space 50/50 cho slot B); (b) giả định "initrd có systemd-repart thì clone
tự chạy" chưa được kiểm chứng ở mức code. Đồng thời cần xác nhận hành vi của
mkosi **v20.2** (phiên bản owner dùng trên noble) khi `Format=disk`.

**Nguồn mới (3)**:
1. man `systemd-repart.xml` tag v252 (raw.githubusercontent.com/…/v252/man/systemd-repart.xml)
2. `src/partition/repart.c` tag v252 (repo tải về local, 5977 dòng — đường dẫn
   v252 là `src/partition/`, chưa phải `src/repart/` như v28)
3. mkosi `v20.2` `mkosi/__init__.py` (repo tải về local, 3612 dòng)

**(a) `--size=auto` CÓ tính padding — chứng minh bằng code v252**:
- `determine_auto_size()` (repart.c:5734): `sum = round_up(GPT_METADATA_SIZE
  (1044 KiB), 4096)` + `Σ partition_min_size_with_padding(c, p)` cho mọi
  partition chưa `dropped`.
- `partition_min_size_with_padding()` (:467) = `partition_min_size() +
  partition_min_padding()` — `partition_min_padding()` (:459) trả về
  `padding_min` nếu cấu hình (= `PaddingMinBytes=`), mặc định 0.
- `partition_min_size()` (:404) = `MAX(size_min, HARD_MIN_SIZE, copy_blocks_size
  (partition mới), fs minimal nếu Format=)`.
→ **Công thức build-time**: `disk = 1M GPT + Σ(SizeMinBytes + PaddingMinBytes)`
  (round 4K). Đặt A `SizeMinBytes=2G PaddingMinBytes=2G` → disk ≈ 4G + GPT,
  trailing free đúng 2G cho B. ✓ Thiết kế 50/50 khả thi, không cần override
  tổng size.

**(b) ERRATUM quan trọng — `CopyBlocks=auto` KHÔNG clone được trong initrd
window của v252**:
- `resolve_copy_blocks_auto()` (repart.c:4702): nguồn `auto` được tìm bằng
  `find_backing_devno("/", root, …)` cho type root — **chỉ "/"**, không
  `/sysroot` (arg_root chỉ có khi truyền `--root=`); `--root=` mode thì refuse
  EPERM (khớp p67); không `--root=`/`--image=` → `restrict_devno = -1` (free).
- Unit `systemd-repart.service` v252 chạy **Before=initrd-root-fs.target** —
  tức TRƯỚC khi /sysroot được mount làm root; lúc đó "/" của môi trường initrd
  là tmpfs initrd, KHÔNG backed bởi partition GPT root trên disk → blkid không
  tìm được GPT type UUID → resolve FAIL.
→ **p69 ghi "không cần script tự viết nếu initrd có systemd-repart" là SAI cho
  v252-initrd**: clone qua initrd-repart chết ở source resolution, bất kể
  initrd có binary hay không.

**Thiết kế v2 — clone chạy ở ROOT runtime, không initrd** (thay hướng p68/p69):
- Ship trong image (qua `mkosi.extra/`) 3 file:
  1. `usr/lib/repart.d/60-root-a.conf` — `[Partition] Type=root` (definition
     RỖNG ràng buộc, đúng thứ tự filename TRƯỚC file B) — matching v252: "first
     definition file with the same type UUID" gán cho partition A hiện có →
     no-op (A tồn tại, không size_min → không grow);
  2. `usr/lib/repart.d/70-root-b.conf` — `[Partition] Type=root
     CopyBlocks=auto` (không SizeMinBytes → min = copy_blocks_size = kích thước
     A; tạo trong free area trailing);
  3. `usr/lib/systemd/system/repart-slot-b.service` — one-shot
     `After=local-fs.target` (root context, KHÔNG initrd-oriented):
     `ExecStart=systemd-repart --dry-run=no`; enable qua `mkosi.postinst`.
- Tại sao phải CÓ definition A: nếu runtime chỉ có 1 definition root-type (B),
  theo matching algorithm của man v252 definition đó sẽ gán cho **A hiện có**
  (chỉ grow, không tạo gì) → B KHÔNG BAO GIỜ được tạo. 2 definition đúng thứ tự
  = điều kiện bắt buộc.
- Root runtime: "/" = partition A mount → `find_backing_devno("/")` resolve
  đúng A; repart viết lại GPT giữ nguyên A + thêm B trong free area; copy ghi
  trước khi update table (atomic, p69) → an toàn cho root đang chạy.
- Idempotent: boot 2 — A→60, B→70 (B tồn tại, no-op) → service không làm gì.
- Bonus: **bỏ luôn câu hỏi "initrd có systemd-repart?" của p68** — clone chạy
  từ root FS (systemd 252 có sẵn binary + unit tự viết), script tự dd+fsck
  (p68 fallback) hạ xuống phương án C.

**(c) mkosi v20.2 `Format=disk` — xác nhận bằng source**:
- `make_image()` (mkosi202.py:2570): `systemd-repart --empty=allow
  --size=auto --dry-run=no --offline=<yes/no> --seed … <staging/output.img>`
  (+`--empty=create` nếu output chưa tồn tại), definitions =
  `config.repart_dirs` (tức `mkosi.repart/`) + bind `--root context.root`
  (:2709) → CopyFiles trong definition resolve từ rootfs tree mkosi chuẩn bị.
- **KHÔNG có config ghi đè tổng size** (`--size=`/`OutputSize` không tồn tại
  trong v20.2 — `config.runtime_size` chỉ dùng lúc `mkosi boot`, :3122) → chừa
  free space BẮT BUỘC qua `PaddingMinBytes=` trong definition.
- **v20.2 yêu cầu systemd-repart ≥ 254 trên build host** (:2190
  `check_systemd_tool(... version="254")`) — noble (systemd 255) OK; ảnh runtime
  dùng repart 252 (bookworm) là chuyện khác, đã verify keys ở p69.
- Template default khi KHÔNG có `mkosi.repart/`: `00-esp.conf` (ESP 512M,
  `CopyFiles=/efi:/ CopyFiles=/boot:/`) + `10-root.conf` (`Type=root
  Format=<fs của distro> CopyFiles=/ Minimize=guess`) → ảnh hiện tại của
  appliance (main chưa có mkosi.repart) = ảnh MINIMAL không free space.
  → Khi thêm `mkosi.repart/` PHẢI tự viết lại cả ESP definition (mất default
  khi repart_dirs được set) + root definition giữ `CopyFiles=/ Format=ext4`,
  bỏ `Minimize=guess` (dùng SizeMinBytes cố định — tree > 2G thì build fail,
  log-first sẽ cho biết tree thực).

**Áp dụng cho minict (GĐ5(e))** — checklist cấu hình khi owner merge #302:
1. `tools/appliance/mkosi.repart/00-esp.conf` (mirror default 512M) +
   `50-root.conf` (`Type=root Format=ext4 CopyFiles=/ SizeMinBytes=2G
   PaddingMinBytes=2G`).
2. `tools/appliance/mkosi.extra/usr/lib/repart.d/60-root-a.conf` + `70-root-b.conf`.
3. `tools/appliance/mkosi.extra/usr/lib/systemd/system/repart-slot-b.service`
   (one-shot After=local-fs) + enable trong `mkosi.postinst`.
4. Size-gate DoD (g): stat + du cả 2 (file disk sparse do `--empty=create`
   ftruncate — stat ≈ 4.5G, du ≈ A+ESP; gate theo du, ghi cả hai).
5. Log-first khi job appliance chạy: tree rootfs < 2G? unit clone chạy OK?
   `lsblk`/`partx` serial log 2 partition root?

**Trade-off**: unit chạy root trên appliance (đã chấp nhận từ p68 — constraint
rootless áp cho runtime minict, không chặn tool bảo trì); so script-tự-viết:
repart xử lý alignment/atomic/fs-less raw copy, ít code hơn nhiều; so
initrd-repart: hoạt động trên v252 (initrd-repart clone không hoạt động trên
v252 như chứng minh ở (b)).

**Nguồn đã mở**: man systemd-repart.xml v252; repart.c v252 (:404,:459,:467,
:4702,:4549,:5734); mkosi v20.2 __init__.py (:2190,:2570,:2647,:2709,:2740,:3122);
tools/appliance/mkosi.conf (main).
