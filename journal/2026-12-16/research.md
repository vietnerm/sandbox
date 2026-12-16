# Research — 2026-12-16 (Phiên 73)

## Phiên 73 — mkosi rootless trên runner ubuntu-24.04: PyPI→git URL v27.1 + AppArmor userns restriction (B4 fix #302)

> Bối cảnh: owner chỉ thị IM 2026-12-16 "tất cả tùy vào em, meger đi" — merge
> #302 (job `appliance`) được duyệt **sau khi CI xanh**. #302 đỏ từ 2026-12-11;
> 2 comment audit trên PR đã chốt root-cause ban đầu. Phiên này chạy B4 thật
> trên nhánh và phát hiện thêm 1 lớp lỗi thứ 3 (không nằm trong audit cũ).

### Vấn đề chuỗi (3 lớp, mỗi lớp lộ ra sau khi lớp trước xanh)

| vòng | head | bước chết | lỗi |
|---|---|---|---|
| 0 (PR gốc `6fe1887`) | run 48711829890 | install | `pip install mkosi` → `Could not find a version ... (from versions: none)` — mkosi **không còn phân phối trên PyPI** (README appliance + issue #305 đã ghi) |
| 1 (`985200b`) | run 49696734081→49694939698 | `mkosi build` (privilege acquire) | `mkosi 27.1` cài OK + validate-conf PASS + artifacts build xong → `Could not provision user namespace via systemd-nsresourced ([Errno 2] No such file or directory), falling back to unprivileged user namespace` → `fix_userns_capabilities` → `prctl` → **`PermissionError: [Errno 1] Operation not permitted`** |
| 2 (`be0c710`) | run 49696734114 | (đang chạy lúc ghi) | thêm `sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0` |

### Nguồn (5, đã đọc trực tiếp hôm nay)

1. **mkosi#3265** (github.com/systemd/mkosi/issues/3265) — "Issues with
   unprivileged userns disabled": Ubuntu 23.10+ có AppArmor policy khóa userns
   không đặc quyền; mkosi ghi nhận chính xác class lỗi này.
2. **GitHub community discussion #213269** (orgs/community/discussions) —
   runner-hosted ubuntu-24.04 **giữ nguyên** protection
   `kernel.apparmor_restrict_unprivileged_userns=1`; bwrap/mkosi fail đúng
   pattern; workaround = sysctl=0 trên runner.
3. **Ubuntu security blog / Qualys 2025** (qualys.com "three bypasses of
   Ubuntu unprivileged user namespace restrictions") — ngữ nghĩa chính xác của
   restriction: unshare(CLONE_NEWUSER) **vẫn thành công**, nhưng mapping
   đầy đủ trong ns bị từ chối (`unshare -U -r`: "write failed
   /proc/self/uid_map: Operation not permitted") — đúng chỗ mà traceback r1
   chết gián tiếp (prctl sau unshare, không phải tại unshare).
4. **Source mkosi v27.1** `mkosi/sandbox.py` (fetch raw tag v27.1):
   `acquire_privileges()` (:863+) → thử nsresourced varlink (không có trên
   runner → ENOENT) → `unprivileged_userns()` (:789+, fork + write uid_map) →
   `fix_userns_capabilities()` (:280+): `capget` lấy permitted → với MỖI cap
   không nằm trong permitted gọi `prctl(PR_CAPBSET_DROP)` (:315-318) — khi
   userns bị AppArmor cắt quyền, permitted thiếu caps → PR_CAPBSET_DROP cần
   CAP_SETPCAP → EPERM. Nhánh code khớp 100% traceback r1.
5. **mkosi releases** (API github.com/systemd/mkosi/releases/latest) —
   latest stable **v27.1 (2026-09-28)**; dãy tag v24.3→v27.1; apt noble chỉ có
   mkosi 24.3 (< v25 → schema `[Runtime]`/`KVM=` trong mkosi.conf không bảo
   đảm) → loại phương án apt.

### Giải pháp đã áp + trade-off

- **install step**: `python3 -m pip install --user --break-system-packages
  "git+https://github.com/systemd/mkosi.git@v27.1"` — đúng phương án README
  appliance quy định; ghim tag để build reproducible (devel thay đổi hằng
  ngày). Trade-off: phải nâng tag thủ công khi muốn mkosi mới; chấp nhận vì
  mkosi.conf đã ghim schema v25+.
- **sysctl `kernel.apparmor_restrict_unprivileged_userns=0`** trên runner VM:
  runner là máy ephemeral, không ảnh hưởng image产出; build vẫn **rootless**
  (runner user + userns unprivileged đầy đủ in-ns caps). Trade-off: nếu
  GitHub đổi image (bỏ restriction), dòng sysctl thành no-op vô hại.
- **validate-conf.sh guard thêm step + M2 quét `.github/workflows/*.yml`**:
  lỗ hổng để cờ `-U` lọt vào PR #302 (M2 cũ chủ ý bỏ qua workflows vì G7) —
  giờ owner đã duyệt merge, quét luôn để chặn tái phạm; self-test 5 negative
  controls (thêm control ci.yml sample chứa `-U`).
- **Loại**: chạy mkosi bằng sudo/root (phá DoD rootless); apt mkosi 24.3
  (schema cũ hơn config); pipx (không bảo đảm preinstalled trên runner).

### Áp dụng cho minict/GĐ5

- Job `appliance` đạt chuỗi xanh kỳ vọng: sysctl → git URL v27.1 →
  validate-conf → mkosi build (rootless userns) → size gate ≤300 MB →
  `mkosi qemu` (KVM) → grep `MINICT-HEALTH: PASS all 5 checks` trên serial.
- Watch-item boot gate (nếu r2 chết ở bước boot): config ghi sẵn khả năng cần
  `console=hvc0` thêm vào KernelCommandLine (mkosi ≥v24 cấp serial qua
  virtconsole), hoặc kéo dài `timeout 300` — health timer OnBootSec=1min nên
  300s đủ nếu serial forward đúng.
- D95 giữ nguyên: spec v2 (F1–F8) chỉ áp **1 PR G7** ở phiên sau, log-first
  từ run thật của phiên này trên main.

### Kết quả chuỗi vòng B4 (cập nhật cuối phiên)

| vòng | head | run | chết ở | nguyên nhân |
|---|---|---|---|---|
| r1 | `985200b` | 49694939698 | `mkosi build` privilege | AppArmor userns restriction → prctl EPERM |
| r2 | `be0c710` | 49696734114 | `mkosi build` repo sync | host runner thiếu `debian-archive-keyring` |
| r3 | `3451780` | 49697659580 | postinst mode | `mkosi.postinst is not executable` (git mode 100644 từ scaffold #301) |
| r4 | `8791484` | 49698895511 | postinst useradd | `multiple --root options` — mkosi v27 bọc useradd shim `--root /buildroot` |
| r5 | `50e309b` | 49700833383 | stage script | `bin/minict` sai — make build xuất `sandbox/minict` (latent bug postinst gốc) |
| r6 | `1378128` | 49701909941 | postinst useradd | shim detect sai — run.py:727 bind scripts dir tại `/scripts` |
| r7 | `8df68cd` | 49703206208 | postinst chown | single-uid userns → chown uid 1000 EINVAL → first-boot `lab-home-own.service` |
| r8 | `317c051` | 49704644631 | mkosi PE step | `No module named pefile` — extra `bootable` của pyproject |
| r9 | `b953b13` | 49705965549 | PE step lần 2 | sandbox HOME=/ ẩn pip --user → `python3-pefile` system-wide |
| r10 | `67ff902` | 49707362756 | bootloader check | `bootctl not found` — trên noble bootctl ở pkg `systemd-boot` (universe) |
| r11 | `2be70d6` | 49709978344 | bootloader check 2 | rootfs thiếu EFI binaries — bookworm tách vào pkg `systemd-boot-efi` |
| r12 | `708d638` | 49711353339 | repart vfat | `Could not find mcopy binary` — host thiếu `mtools`/`dosfstools` |
| r13 | `ce70601` | 49712798078 | **DoD 1 size gate** | `mkosi build` **PASS end-to-end** — stat 1496MB / du 1126MB > 300MB → KEEP |

Điểm r13 là ranh giới loại lỗi: r1–r12 = lỗi môi trường/contract deterministic
(sửa được bằng chứng thức); r13 = **DoD thật chưa đạt** (tối giản image ≤300MB
— công việc GĐ5 a→g) → dừng tay đúng §0/§6, không nới gate.

Kết quả đo thật đầu tiên của pipeline v1 (baseline cho spec v2 D95):
- stat = 1496 MB virtual (GPT: ESP + root ~1.39G, mkosi default padding)
- du = 1126 MB content (mkfs.ext4 -d ghi metadata+journal+data của partition
  gần đầy — KHÔNG sparse như giả định p72 cho A/B; v2 cần tính lại F7 cho
  khớp số thực này, xem issue #316)
- initrd 39.4M; kernel 6.1.0-58 (6.1.194 ≥ DoD 6.1.190 ✓); systemd 252.39.

Phát hiện quan trọng r4/r5 (đọc source v27.1): postinst chạy tại `/work/postinst`
(dirname gốc mất) + chỉ source dir mount tại `$SRCDIR=/work/src` → mọi file
repo-root (template unit, bin/, console/) phải stage vào source dir trước khi
build. Đã đọc trực tiếp: `mkosi/__init__.py` (run_postinst_scripts:983-1045,
finalize_host_scripts:635-645, finalize_scripts:593-620), `mkosi/sandbox.py`
(fix_userns_capabilities:280-330, unprivileged_userns:789+), `mkosi/run.py`
(:721-727 scripts bind `/scripts`), `mkosi/bootloader.py` (:701-760 bootctl +
EFI binaries checks), `mkosi/installer/__init__.py`, `mkosi/installer/apt.py`
(dpkg_cmd --root=/buildroot), `mkosi.resources/mkosi-tools/**` (tools tree
packages), pyproject.toml (`bootable` extra = pefile).

Quyết định vượt mốc 3 vòng §11 B4 (r4–r13): có chủ đích theo ủy quyền owner IM
"tất cả tùy vào em, merge đi" — r1–r12 chỉ fix deterministic, source-derived;
r13 chạm DoD thật → dừng tay đúng luật, không nới gate, không merge đỏ (§0 giữ
nguyên); chuỗi vòng + log gốc lưu `evidence/p73-appliance-ci-fix.txt` + issue
#316 track việc còn lại.

## Phiên 74 — mkosi v27.1 + Debian bookworm: facts đã verified trên source để tối giản rootfs (issue #316, D97)

Nguồn chính: systemd/mkosi **v27.1** source (config.py, __init__.py, qemu.py,
kmod.py, installer/apt.py, distribution/debian.py, resources/mkosi-initrd),
systemd **v252** units, linux-image-6.1.0-59-amd64 deb contents, CI logs
run 49854444909→49883234020. Mỗi fact dưới đây là thứ được DẶT vào config và
xác nhận bằng run thật (không đoán):

1. **mkosi.repart/ hiện diện = thay toàn bộ default template** (make_disk:
   `if context.config.repart_dirs: definitions = repart_dirs`) — default
   template generate bằng Python (00-esp 512M fixed + 10-root `Minimize=guess`,
   KHÔNG phải static .conf như v20.2) → spec D95 F2/F3 phải tự-complete.
2. **RepartOffline= thuộc [Build]** (config.py:4068, default True), không phải
   [Output] như ghi chú v20.2 cũ.
3. **WithDocs default True** (config.py:3171) — r14 du 732 với docs/màn của
   MỌI package; `WithDocs=no` → apt.py bơm `DPkg::Options::=--path-exclude=`
   cho usr/share/{doc,man,groff,gtk-doc,info} + copyright include.
4. **WithRecommends để trống** → apt.py truyền `APT::Install-Recommends=none`
   (str(None).lower()) — apt fallback ON; r14 log thấy apparmor/dbus/
   firmware-linux-free recommended → pin `WithRecommends=no`.
5. **Environment= parse bằng shlex** (config_make_dict_parser unescape=True):
   value có space PHẢI quote `KEY="-O ^orphan_file -J size=8"` — quote được
   shlex strip. SYSTEMD_REPART_MKFS_OPTIONS_EXT4 được merge vào env của repart
   (mkosi chỉ tự inject khi chưa có trong config.environment).
6. **Copy order**: skeleton (BEFORE install — dpkg dùng được cho exclude) →
   install_distribution → extra trees → postinst; mkosi run_depmod chạy TRƯỚC
   postinst → trim module phải depmod -b regen lại.
7. **Apt debs nằm ngoài image** (package cache dir host-backed, package_
   subdirs archives→archives) — /var/lib/apt/lists là phần ăn du duy nhất liên
   apt; CleanPackageMetadata=auto có thể không chạm khi apt không trong image →
   rm -rf /var/lib/apt trong postinst (deterministic).
8. **Kernel module map**: linux-image-6.1.0-59-amd64 ~270 MB modules;
   `fs/mbcache.ko` + `fs/binfmt_misc.ko` là FILE trực tiếp dưới kernel/fs/
   (pattern dir không bắt được — r18 chứng minh bằng "Unknown symbol
   mb_cache_entry_find_next"); drivers/{rtc,idle,clocksource}, kernel/, 
   security/keys = builtin (không .ko). Whitelist cuối = 32 MB.
9. **qemu serial**: v27 qemu.py non-interactive = `-device virtconsole` +
   KHÔNG tự thêm console=hvc0 (kernel_command_line setting không default) →
   phải `console=hvc0` cuối cmdline + drivers/char (virtio_console.ko).
10. **user@.service = BindsTo user-runtime-dir@%i**; systemd-user-runtime-dir
    CẦN system bus (sd-bus connect fail → exit 1 — r21); Debian drop-in
    systemd-logind.service.d: `ConditionPathExists=|/usr/bin/dbus-daemon
    |dbus-broker` → logind SKIP không có dbus → linger không spawn user
    manager (r20 marker) → chuỗi headless: dbus (+2M) + symlink
    user-runtime-dir@1000/user@1000 vào multi-user + drop-in
    XDG_RUNTIME_DIR (PID1 không set như logind/pam_systemd — r22) +
    minict-cg-delegate (chown user-1000.slice + subtree controllers — r23
    FAIL 'writable=no') → r24 PASS all 5.
11. **sfdisk -d** format: `start= 2048, size= 8192, type=<UUID>` (số có
    padding space; type là UUID, không phải tên) — root = dòng partition CUỐI
    (ESP đầu). debugfs rdump trên runner r16 trống (best-effort diagnostics).
12. **systemd 252 không parse `StandardOutput=console`** (warning "Failed to
    parse output specifier") — relay journald (forward_to_console) đủ.
