# D97 — #302 round-14→25: đạt DoD 1 (du ≤ 300 MB) + boot gate xanh bằng spec v2 D95 đã-deviate có chủ đích

> **Ngày:** 2026-12-16 · **Phiên:** 74 · **Nhánh:** `feat/appliance-gd5-ci-job`
> (merge qua PR #302, squash `a1fbd5d`) · **Liên quan:** #316, D95, D96, manifest §1/§7 GĐ5

## Vấn đề

#302 KEEP `ci_red_dod_size` sau p73: build mkosi v27.1 rootless PASS nhưng du
1126 MB > 300 MB (DoD 1 manifest §1/§7 GĐ5 — luật owner-authored). Issue #316
giao: áp spec v2 D95 F1–F8 + tối giản rootfs + boot gate lần đầu.

## Quyết định (deviation có ghi hồ sơ so với D95 — mkosi v27.1 ≠ v20.2 giả định
ban đầu; từng key verified trên source v27.1 + linux-image-6.1.0-59 deb thật)

1. **F1 đổi section**: `RepartOffline=yes` nằm ở `[Build]` (v27.1 config.py,
   default True — pin tường minh) + `Environment=SYSTEMD_REPART_MKFS_OPTIONS_
   EXT4="-O ^orphan_file -J size=8"` (orphan_file không mount được trên kernel
   6.1; journal 8M vì fs 1G). shlex quote cho value có space.
2. **F3 đổi kích thước**: root A 2G→**1G** + PaddingMinBytes 1G (metadata/inode
   tables fs 2G ≈ 40M ăn DoD; measured stat 4609 → 2561 MB vẫn trong band sparse;
   A/B semantics giữ nguyên — clone builtin). F7 band đổi theo: 2G+384M..2G+640M.
3. **F6 RỜI BỎ unit tự chế**: builtin `systemd-repart.service` (bookworm 252.39,
   WantedBy=sysinit.target, ConditionPathExists=/usr/lib/repart.d — p68) chạy
   đúng lúc sysinit; unit riêng đua với builtin → freeze r18. validate-conf M5
   giờ BẮT lỗi khi có unit custom (8 negative controls).
4. **Tối giản rootfs** (du 1126 → 271 MB): `WithDocs=no` (v27.1 default True —
   mỗi package bốc doc/man/groff/gtk-doc/info), `WithRecommends=no` (apt.py
   truyền str(None)='none' → apt fallback recommends ON), module **whitelist**
   32 MB (drivers 13 dir + net 5 file + fs 9 + kernel/lib/mm + net 4 — pattern
   file-vs-dir verified từng cái trên linux-image-6.1.0-59 deb; depmod -b regen
   sau trim vì mkosi run_depmod chạy TRƯỚC postinst), rm initramfs-tools trees
   + klibc + /boot config-*/System.map-* (CopyFiles=/boot:/ sẽ clone sang ESP
   −2 phía) + apt state + locale/man/lintian/bug belt, minictd `-ldflags=-s -w`.
5. **Headless user-manager chain** (thay logind linger — Debian drop-in SKIP
   logind không có dbus-daemon; dbus chỉ là Recommends của systemd): dbus package
   (+~2 MB) → user-runtime-dir@1000 + user@1000 symlink vào multi-user.target.
   wants (start trực tiếp, dedupe với logind) → instance drop-in
   `XDG_RUNTIME_DIR=/run/user/1000` (PID1 không đặt env như logind/pam_systemd)
   → `minict-cg-delegate.service` chown user-1000.slice + subtree controllers
   (logind duty không có logind) → health timer OnBootSec=1min; output serial qua
   journald forward_to_console (StandardOutput=console không hợp lệ trên 252).
   Kernel: `console=hvc0` (mkosi v27 qemu attach virtconsole, không tự thêm hvc0)
   + whitelist drivers/char (virtio_console).
6. **Gate v2 giữ nguyên tinh thần DoD**: stat band công thức sparse + du ≤ 300M
   đo CẢ hai; diagnostics (sfdisk dump + debugfs rdump du breakdown) non-blocking
   in-log; boot gate ×2 (boot 2 = repart no-op + health PASS lần 2 — DoD (g)).

## Kết quả (run 49883234020, head `23d03e8`)

6/6 jobs success; du **271 MB ≤ 300**; stat 2561 trong band; health PASS all 5
cả hai boots (97.3s / 97.4s); squash #302 = `a1fbd5d`; #316 closed; SCR + SIA
pass (audit:pass) trước merge; G7 approval IM owner 2026-12-16 record trên PR.

## Hệ quả

- GĐ5(e) milestone hoàn tất: image A/B v2 end-to-end xanh. Còn lại của GĐ5:
  (d) health/update flow đã có appliance-update.sh + repart A/B — cần test
  sysupdate thật; (g) tài liệu; mỗi phiên tiếp tục monitor #279/#8.
- D95 F1–F8 chính thức superseded bởi hồ sơ này (file research.md Phiên 74
  ghi từng verified fact để tái dùng).
