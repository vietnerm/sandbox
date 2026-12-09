# Research — 2026-12-09

## Phiên 59 — Landlock LSM: confinement filesystem rootless (bổ trợ seccomp/capdrop)

> Bối cảnh: #294 đang chờ owner quyết định hướng sau GĐ4. Bộ 3 anti-abuse đã
> research xong ở Phiên 56 (quota cgroup v2 delegation), 57 (băng thông tc-tbf),
> 58 (TTL). Phiên 59 research thêm **lớp isolation filesystem** — mảnh ghép
> defense-in-depth cho hướng B (anti-abuse): Landlock LSM, rootless hoàn toàn,
> không đụng Docker/cgroups, đúng triết lý "nhẹ" của minict.

### Nguồn 1 — Kernel Landlock userspace API (docs.kernel.org, đã fetch)

`https://docs.kernel.org/userspace-api/landlock.html`

- 3 syscall: `landlock_create_ruleset` → `landlock_add_rule` (PATH_BENEATH /
  NET_PORT) → `landlock_restrict_self` (sau `prctl(PR_SET_NO_NEW_PRIVS)`).
- Rights: `handled_access_fs` (EXECUTE, READ/WRITE_FILE, READ_DIR, REMOVE_*,
  MAKE_*, REFER — ABI 2, TRUNCATE — ABI 3, IOCTL_DEV — ABI 5, RESOLVE_UNIX —
  ABI 9) + `handled_access_net` (BIND/CONNECT_TCP — ABI 4, UDP — ABI 10) +
  scope (ABSTRACT_UNIX_SOCKET, SIGNAL — ABI 6, namespace/capability permissions
  — ABI 12).
- Rootless: **mọi process không đặc quyền tự restrict được chính mình**; policy
  không thể gỡ (irreversible, chỉ cộng thêm), **sống qua execve** (với
  NO_NEW_PRIVS) và **kế thừa qua clone()** cho mọi thread/con cháu.
- Layer stacking: nhiều ruleset xếp lớp — access chỉ được khi **mọi layer** đều
  cho phép → sandbox con chỉ có thể chặt hơn cha, không mở được.
- Ptrace: process sandboxed chỉ ptrace được process nằm trong sub-domain.
- Caveat quan trọng: **fd mở TRƯỚC `restrict_self` không bị hạn chế**; rule chỉ
  ràng buộc thao tác mở mới. Bind mount propagate rules, **OverlayFS thì không**
  (mỗi layer/merge dir là hierarchy riêng — phải rule theo path người dùng thấy).

### Nguồn 2 — landrun (github.com/zouuup/landrun, đã fetch) + landlock(7)

`https://github.com/zouuup/landrun` — CLI sandbox thuần Landlock ("firejail
nhẹ, bake vào kernel"), không root, không container:

- Flags: `--ro/--rox/--rw/--rwx <path>` (PATH_BENEATH), `--bind-tcp/
  --connect-tcp <port>` (ABI v4+), `--bind-udp/--connect-udp` (ABI v10+),
  `--unix <socket>` (ABI v9+), `--add-exec`, `--ldd` (auto whitelist libs),
  `--best-effort` (chạy được cả trên kernel cũ, bỏ qua quyền kernel không hỗ
  trợ thay vì fail), `--unrestricted-network/filesystem`.
- Yêu cầu: kernel ≥ 5.13 có Landlock trong `/sys/kernel/security/lsm`; TCP
  cần ≥ 6.7 (ABI 4), UDP ≥ 7.2 (ABI 10); target ABI v11, degrade về v1.
- Limitations ghi rõ: chỉ PATH_BENEATH; TCP không áp cho Multipath-TCP (kernel
  bug); fd mở trước sandbox không bị ràng buộc; **setuid/setgid không thể
  lên đặc quyền bên trong** (NO_NEW_PRIVS cực mạnh — sudo/pkexec chết trong
  sandbox); IPC scope chặn abstract-Unix-socket/signal ra ngoài domain.
- man7 landlock(7): IPC scoping **không hỗ trợ exception** qua add_rule — muốn
  thông IPC phải thiết kế domain lồng nhau từ đầu.

### Trade-off và áp dụng cho minict

| Khía cạnh | Giá trị cho minict |
|---|---|
| Rootless | 100% — không capability, không setuid, uid ≥ 1000 dùng được (§0) |
| Nhẹ | 3 syscall + ruleset fd; đo được `cold_start_ms` — dự kiến < 1 ms thêm |
| Layer | Cộng chồng với seccomp blocklist + capdrop + netns; tenant **không gỡ được** (khác hạn chế netns-internal của Phiên 57) |
| Thứ tự | `create_ruleset → add_rule → prctl(NNP) → restrict_self` **trước pivot_root/execve**, không mở fd thừa trước đó; dùng `O_CLOEXEC` |
| ABI detect | `landlock_create_ruleset(NULL,0,VERSION)` → skip env-gated nếu < 5.13 (máy dev 5.10 sẽ SKIP — đúng pattern suite cg) |
| RunSpec (additive) | `landlock_ro[]`, `landlock_rw[]` (path), optional `landlock_bind_tcp[]/connect_tcp[]`; unset = không áp (backward-compat, GĐ5/hướng B) |
| Lợi ích chính | Defense-in-depth khi tenant có path host bind-mount vào (vị trí /dev, /proc nhạy cảm); chặn ghi ngoài rootfs kể cả khi mount setup lỗi; setuid-escape bị triệt tiêu |

Không phát hiện rủi ro bảo mật mới → không mở issue security.

### Kết luận phiên

Bộ 4 mảnh anti-abuse/isolation đã có blueprint đầy đủ cho quyết định owner
#294: quota (56) + băng thông (57) + TTL (58) + Landlock fs-confinement (59).
Tất cả đều additive theo RunSpec, env-gated khi kernel cũ, không phá baseline
149 case. Chờ owner mở hướng B/GĐ5 để hiện thực hoá từng mảnh thành PR riêng
(1 issue/PR luật §1 Bước 3).
