# Appliance OS — từ máy trắng đến web stack (GĐ5)

> Giai đoạn 5, manifest §7. Owner mở 2026-12-11 (quyết hướng A của #294).
> Image ≤ 300 MB, boot vào user thường `lab` (uid 1000) đã có sẵn điều kiện
> tiên quyết §5; control plane + console tự chạy dưới user đó.

## 1. Image là gì

- Debian bookworm (kernel 6.1 LTS, systemd 252, `passt`, busybox, curl, zstd)
  đóng bằng **mkosi** — raw GPT (`Format=gpt_ext4`, ESP + ext4 root,
  `Bootable=yes`), flash được bằng `dd` hoặc boot trong qemu. Cấu hình ở
  `tools/appliance/` (xem README của thư mục đó cho chi tiết từng file).
- Khi boot: user manager của `lab` tự start `minictd` (lingering + symlink
  `default.target.wants`):
  - API REST `127.0.0.1:7601` + unix socket
    `~/.local/state/minictd/minictd.sock`
  - console tĩnh (GĐ3) cùng listener qua `--ui-dir`
    (không tiến trình runtime riêng — vẫn ≤ 30 MB RSS control plane)
- cgroup v2 delegation (`Delegate=cpu cpuset io memory pids` trên
  `user@.service`) đã bakes vào image → quota CPU/RAM/pid rootless dùng được
  ngay (pattern rootlesscontaine.rs, `journal/2026-12-08/research.md`).

## 2. Từ máy trắng → web stack

1. **Flash**: `dd if=sandbox-appliance.raw of=/dev/sdX bs=4M status=progress
   oflag=direct` (hoặc boot image trong qemu/KVM: `make appliance-boot`).
2. **Boot + đăng nhập**: user `lab`, mật khẩu `lab` (**đổi ngay**:
   `passwd`; hoặc đổi lúc build `MKOSI_APPLIANCE_PASSWD=...`).
3. **Health check tự động**: user unit `minict-health.timer` chạy mỗi 5 phút
   (lần đầu sau boot 1 phút). Xem kết quả:
   ```bash
   systemctl --user status minict-health
   journalctl --user -u minict-health | grep MINICT-HEALTH
   ```
   5 kiểm: kernel ≥ 6.1 · pasta · cgroup v2 delegation ghi được ·
   `minictd /healthz` = 200 qua unix socket · console static tồn tại.
   Một kiểm FAIL → unit failed → thấy ngay qua `systemctl --user`.
4. **Token API**: `cat ~/.config/minictd/token` (0600, tạo lúc build) —
   dán vào console khi nó hỏi (Bearer header, không cookie — D-series audit).
5. **Tạo instance web stack**: console (cùng listener `127.0.0.1:7601`) hoặc
   CLI/API:
   ```bash
   curl -fsS -H "Authorization: Bearer $(cat ~/.config/minictd/token)" \
        http://127.0.0.1:7601/v1/sandboxes -d '{"template":"..."}'
   ```
   Instance chạy dưới `lab` (rootless tuyệt đối §3): userns + seccomp +
   capdrop; mạng qua pasta (`passt` package có sẵn trong image).
6. **KVM (tùy chọn, workload không tin cậy)**: `/dev/kvm` đọc-ghi cho user
   `lab` khi host có group kvm → backend Firecracker của GĐ4 hoạt động với
   `--backend firecracker`.

## 3. Cập nhật control plane (DoD 2b)

```bash
appliance-update https://.../bundle.tar.zst <SHA256>
```

- Bundle `.tar.zst` chứa `minict`, `minictd`, (tuỳ chọn) `minict-exec`,
  `console/` (static export).
- sha256 kiểm **trước khi** đụng gì (fail-closed — pattern `tools/fetch-*.sh`
  D37/D46); swap A/B (bản cũ giữ `.prev`); restart `minictd.service`; chạy
  `minict-health` — FAIL → tự rollback bản cũ + restart lại. Không framework
  update (D74: không phát minh lại).

## 4. Patch-level kernel (residual đã biết)

Debian backport CVE theo từng CVE mà không bump số phiên — cùng mô hình
`docs/cve-watchlist.md` ("trong dải upstream → kiểm advisory của vendor"). Build image mỗi lần nhận dòng bookworm stable mới nhất (apt update khi
build). Nếu dải CVE nào trong watchlist chưa có advisory Debian tương ứng,
ghi rõ residual trong PR — không block GĐ5 (mô hình vendor backport như al8).

## 5. Trạng thái tính năng (D74)

| Thành phần | Trạng thái |
|---|---|
| mkosi image build (rootless `-U`) | **kế hoạch → thử nghiệm** khi job CI `appliance` xanh lần đầu (build + boot + health gate) |
| Health check (5 kiểm) | thử nghiệm (chạy thật trên CI qua serial gate) |
| appliance-update (A/B + rollback) | thử nghiệm (logic script; e2e update-flow trên CI là residual) |
| Boot máy trắng thật (USB/NVMe) | kế hoạch — cần máy vật lý của owner |
