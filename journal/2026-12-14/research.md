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
