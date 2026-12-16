# appliance/ — GĐ5 Appliance OS (mkosi)

Xây image appliance `sandbox-lab` ≤ 300 MB (raw GPT: ESP + ext4 root) boot vào
user `lab` (uid 1000) với điều kiện tiên quyết §5 có sẵn (kernel 6.1 LTS,
cgroup v2 delegation, pasta, group kvm); minictd + console tĩnh tự chạy dưới
user manager lúc boot (lingering). Kế hoạch a→g: `docs/roadmap.md` mục
"Giai đoạn 5"; phân tích: `journal/2026-12-11/research.md`.

## Cấu trúc

| File | Vai trò |
|---|---|
| `mkosi.conf` | mkosi v25+ config — Debian bookworm, `Format=disk` (raw GPT), `Bootable=yes` ([Content]), packages (linux-image-amd64, systemd, passt, busybox, curl, zstd, tar), kernel cmdline serial + cgroup v2 |
| `mkosi.postinst` | chạy host-side với `$BUILDROOT`: tạo user `lab`, drop-in delegate, linger, render unit `minictd.service.in` (D47), copy binaries + console, token 0600, health unit/timer |
| `minict-health.sh` | health check 5 mục (DoD 2a) — chạy như user unit oneshot + timer 5 phút; CI gate qua serial |
| `appliance-update.sh` | update bundle tar.zst + sha256 fail-closed + A/B rollback (DoD 2b) |

## Build (máy có bubblewrap; rootless qua userns)

```bash
make appliance        # make build + make -C minictd + make console, rồi:
                      # bash tools/appliance/validate-conf.sh && cd tools/appliance && mkosi build
make appliance-boot   # boot qemu (KVM khi có /dev/kvm), health ra serial
```

Yêu cầu builder: Linux userns + bubblewrap + mkosi (cài từ git URL —
`pipx install git+https://github.com/systemd/mkosi.git`; mkosi KHÔNG còn trên
PyPI, issue #305) + openssl. Máy dev ZAI (kernel 5.10, không bwrap, không kvm) **không build
được** → `blocked-on-dev-env`, build + boot test thật trên CI job
`appliance` (ubuntu-24.04 + KVM) — precedent GĐ4 (#191).

Mật khẩu user `lab`: mặc định `lab` — đổi bằng `MKOSI_APPLIANCE_PASSWD=...`
lúc build, hoặc `passwd` sau boot.

## Kết quả mong đợi khi boot

- console serial: journal forward → dòng `MINICT-HEALTH: PASS all 5 checks`
  (CI grep dòng này làm boot gate).
- user manager chạy `minictd` tự động (lingering): API `127.0.0.1:7601` +
  unix socket, console static cùng listener (`--ui-dir`).
- token API: `/home/lab/.config/minictd/token` (0600, tạo lúc build).
