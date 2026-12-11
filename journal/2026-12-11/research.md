# Phiên 62 — Research + Phân tích GĐ5 Appliance OS (owner chỉ thị "phân tích và làm luôn GĐ5" 2026-12-11)

> Owner trả lời #294 ngày 2026-12-11 (trực tiếp trên chat): chọn **hướng A — mở
> GĐ5 (Appliance OS)**. Đây là phiên owner-driven (không phải cron), `date -u`
> = 2026-12-11 → thư mục `journal/2026-12-11/` (§10). Nền research có sẵn:
> `journal/2026-12-08/research.md` (mkosi vs mkrootfs).

## Nguồn (fetch thật 2026-12-11)

1. **packages.debian.org — passt**: có ở **bookworm** `0.0~git20230309.7c7625d-1`
   và **trixie** `0.0~git20250503.587980c-2+deb13u1` (amd64). → không cần build
   pasta từ source trong image.
2. **systemd/mkosi (GitHub, main)** — repo tự build mkosi bằng mkosi:
   - `mkosi.conf`: sections hiện đại `[Distribution] [Build] [Output] [Content]
     [Runtime]`; `Format=directory`; `Bootable=yes` (qua drop-in
     `mkosi.conf.d/bootable.conf` khi `Format=disk|directory` + x86-64);
     `Packages=` multiline; `Autologin=yes`; `KernelCommandLine=` multiline;
     `RemoveFiles=`; `CacheDirectory=mkosi.cache`; `OutputDirectory=mkosi.output`.
   - `mkosi.conf.d/debian.conf`: `[Match] Distribution=debian` + `[Distribution]
     Release=...` — drop-in theo distro.
   - `mkosi.postinst`: chạy trong chroot, thao tác image qua
     `systemctl --root="$BUILDROOT"` (vd mask lvm2-monitor).
3. **minictd/deploy/** (D47, issue #91): `minictd.service.in` template
   (@HOME@/@BINDIR@ placeholder) + `install.sh` render + linger steps;
   rootless notes: user manager only, --autostart heal tại boot.
4. **minictd code**: `/healthz` endpoint có sẵn (internal/server/ui.go),
   `--ui-dir` serve console static (cmd/minictd/main.go:49).

## Phân tích lựa chọn distro

| Phương án | Kernel | systemd user manager | Delegate= (§5) | pasta pkg | Đánh giá |
|---|---|---|---|---|---|
| **Debian bookworm** | 6.1 LTS ✓ | systemd 252 ✓ | `Delegate=cpu cpuset io memory pids` ✓ (≥ 244 cho cpuset) | passt 0.0~git20230309 ✓ | **CHỐT** — stable, tái dùng pattern pin D46, kernel đúng dòng watchlist |
| Alpine | 6.x ✓ | OpenRC — KHÔNG systemd user manager | ✗ (§5 yêu cầu systemd user slice delegation) | passt có (community) | loại — vi phạm §5 |
| NixOS | mới ✓ | systemd ✓ | ✓ | gói riêng | loại — toolchain Nix phức tạp, khó ép ≤ 300 MB từ pipeline rootless (D74) |
| mkosi + Fedora | 6.x ✓ | systemd ✓ | ✓ | passt ✓ | phương án phụ — track sau nếu owner muốn (release cycle nhanh hơn) |

## Thiết kế appliance (a→g, roadmap đã ghi)

- **Format**: `Format=gpt_ext4` + `Bootable=yes` (raw GPT: ESP + ext4 root) —
  flash được (`dd`) lên máy trắng / boot trong qemu. squashfs+verity dùng
  sau nếu cần co size (residual, ghi rõ).
- **Size mục tiêu**: bookworm base (~80 MB chưa kernel) + linux-image-amd64
  (~70-90 MB) + systemd + passt + minict* + console out (~2-5 MB) → ext4
  ~250-300 MB. Ngưỡng ≤ 300 MB DoD — đo thật ở PR (e).
- **User**: `lab` uid 1000 (group kvm nếu image có kvm gid — udev rules xử lý
  runtime), tạo bằng `useradd` trong `mkosi.postinst` (chroot) + mật khẩu qua
  `chpasswd` (đổi được sau boot). Không mkosi.passwd (giảm phụ thuộc format
  version) — postinst là nguồn sự thật duy nhất.
- **Tự chạy lúc boot** (DoD 1): linger file `/var/lib/systemd/linger/lab`
  (tạo khi build) + render `minictd.service.in` →
  `/home/lab/.config/systemd/user/minictd.service` + symlink
  `default.target.wants/minictd.service` (user-manager enable — `systemctl
  --root` không biết enable user units). Token file tạo khi build (0600).
- **Delegation §5**: drop-in `/etc/systemd/system/user@.service.d/delegate.conf`
  `[Service] Delegate=cpu cpuset io memory pids` (rootlesscontaine.rs pattern,
  Phiên 56).
- **Health check** (DoD 2a): `tools/appliance/minict-health.sh` — 5 kiểm:
  kernel ≥ 6.1 (uname), pasta binary, cgroup v2 unified + ghi được subtree
  delegate, `minictd /healthz` HTTP 200 (unix socket qua curl --unix-socket),
  console out/index.html tồn tại. Chạy qua systemd --user unit oneshot
  (`minict-health.service`) + timer 5 phút; exit ≠ 0 → unit failed → nhìn thấy
  qua `systemctl --user status`.
- **Update** (DoD 2b): `tools/appliance/appliance-update.sh URL SHA256` —
  tải bundle tar.zst (minict, minictd, minict-exec, console/) → verify sha256
  (fail-closed, pattern fetch-* D37/D46) → backup bin cũ sang .prev → swap →
  restart unit → health lại; health fail → rollback .prev + restart.
  Không framework update (D74).
- **CI (e)**: job `appliance` trên runner `ubuntu-24.04` (kvm job — có
  `/dev/kvm`): pip install mkosi + apt qemu-system-x86 → `mkosi -U build` →
  `mkosi -U qemu` boot qua KVM → health check PASS qua serial. Đụng
  `.github/workflows/**` → **G7: chỉ merge khi owner review approve**. Máy dev
  không build được (không bwrap/kvm/root) → `blocked-on-dev-env`, precedent
  GĐ4 #191.
- **Patch-level kernel**: Debian backport CVE-by-CVE không bump số phiên —
  đúng mô hình cve-watchlist "trong dải upstream → kiểm advisory DSA";
  image build mỗi lần nhận dòng bookworm stable mới nhất (apt update khi
  build). Residual: nếu Debian chưa đạt 6.1.190 (stable point CVE-2026-98432),
  ghi rõ trong PR + docs — không block GĐ5 (mô hình vendor backport như al8).

## Không phát hiện rủi ro bảo mật mới

Nguồn đều là cơ chế đã biết (mkosi/apt/Debian); image appliance không mở bề
mặt mạng mới (minictd bind 127.0.0.1, console static không token nhưng cùng
listener đã audit D-series). Không mở issue `type:security`.

---

# Phiên 63 — Cài mkosi kiểu gì? Root cause CI đỏ PR #302 (GĐ5 mục e)

Câu hỏi thực tế: job `appliance` (PR #302) đỏ ngay step "install mkosi + qemu"
với `python3 -m pip install --user --break-system-packages mkosi` →
`ERROR: Could not find a version that satisfies the requirement mkosi (from
versions: none)`. Cần chẩn đoán và phương án sửa đúng cho workflow CI.

## Nguồn 1 — systemd/mkosi README (github.com/systemd/mkosi, fetch 2026-12-11)

mkosi **không phân phối qua PyPI** (error "from versions: none" khớp). Trang
chính thức liệt kê các cách cài hợp lệ:

1. **Package manager của distro** (yêu cầu mkosi ≥ v16): Ubuntu 24.04 noble
   có package `mkosi` riêng (Launchpad: source `mkosi` trong noble).
2. **Chạy thẳng từ repo git**: clone systemd/mkosi + symlink shim `bin/mkosi`
   vào `~/.local/bin` (kèm các companion `mkosi-sandbox`, `mkosi-initrd`,
   `mkosi-addon`).
3. **pipx/pip từ git URL** (không phải PyPI): `pipx install
   git+https://github.com/systemd/mkosi.git` — tương đương venv
   `pip install git+https://github.com/systemd/mkosi.git`.
4. **Zipapp**: `tools/generate-zipapp.sh` → `builddir/mkosi` chạy được mọi nơi
   (python self-contained).

Ngoài ra: **OBS upstream repos** cho Debian/Ubuntu — package build từ latest
main, enable repo rồi `apt install mkosi`.

## Nguồn 2 — Ubuntu noble (Launchpad + manpages.ubuntu.com)

noble có package `mkosi` (trang man `mkosi.1` của noble tồn tại) — apt cài
được nhưng **thấp hơn yêu cầu "mkosi v25+" mà `tools/appliance/mkosi.conf`
và README appliance ghi rõ**. Nếu dùng apt: phải verify `mkosi -U build`
thật trên đúng phiên bản đó trước khi tin config chạy.

## Đối chiếu với config Phiên 62

- `mkosi.conf` dùng `[Distribution]/[Output] Format=gpt_ext4 + Bootable/
  [Content] Packages + KernelCommandLine/[Host] QemuKvm` — schema hiện đại;
  comment file ghi "mkosi v25+" (pattern từ systemd/mkosi repo).
- Kết luận: nguồn cài phải cho ra **v25+** → pip-from-git (latest v27.x) là
  khớp nhất; apt noble (24.3) rủi ro lệch schema directive giữa các bản.

## Khuyến nghị cho PR #302 (theo thứ tự ưu tiên)

1. **pip từ git URL** (1 dòng sửa, giữ quyền user):
   `python3 -m pip install --user --break-system-packages "mkosi @ git+https://github.com/systemd/mkosi.git"`
   — đúng latest, khớp v25+, không thêm repo/key phụ.
2. **OBS upstream repo** — apt từ repo upstream của dự án: version ổn định,
   nhưng thêm bước enable repo + key trên runner.
3. **`sudo apt-get install -y mkosi`** — đơn giản nhất, noble có 24.3, nhưng
   lệch yêu cầu v25+ → chỉ dùng nếu config được hạ tương thích/verify thật.

## Side-findings khi audit PR #302

- `tools/appliance/README.md` dòng "mkosi (pip install mkosi)" — **stale**,
  giả định PyPI lan từ scaffold Phiên 62; nên sửa cùng PR fix workflow.
- Body PR #302 ghi "Closes #300" — #300 đã được đóng bởi PR #301; GitHub sẽ
  không tự làm gì nhưng nên đổi "refs #300" cho chính xác.
- Log CI còn warning `Restore cache failed … go.sum` (setup-go `cache: true`
  mà root không có go.sum) — vô hại với kết quả, sửa khi tiện.

## Kết luận

Root cause duy nhất của G2 đỏ: cài mkosi từ nhầm nguồn (PyPI đã bỏ mkosi).
Sửa 1 dòng step install là đủ để step đó xanh; các step sau (`mkosi -U build`,
size gate, boot qemu KVM + serial health gate) sẽ chạy thật lần đầu sau khi
sửa — nếu còn lỗi cấu hình mkosi sẽ lộ ở đó, xử lý tiếp theo log. Không có
rủi ro bảo mật mới: chỉ thay đổi nguồn cài tool build-side trên runner,
không đổi runtime appliance hay bề mặt mạng.
