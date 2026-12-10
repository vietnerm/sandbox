# Research — 2026-12-10

## Phiên 60 — SECCOMP user notification (SECCOMP_RET_USER_NOTIF): supervisor-mediation không root

> Bối cảnh: tiếp chuỗi chuẩn bị quyết định owner #294 hướng B (anti-abuse/isolation):
> 56 quota, 57 băng thông, 58 TTL, 59 Landlock. Phiên 60 nghiên cứu mảnh cuối:
> **mediation syscall có đặc quyền qua supervisor** — cách cho phép tenant làm
> việc "cần đặc quyền" (vd. mount bind-dir cụ thể) mà không cấp root, không phá
> blocklist D11.

### Nguồn 1 — Kernel seccomp_filter docs (docs.kernel.org, đã fetch)

`https://docs.kernel.org/userspace-api/seccomp_filter.html`

- `SECCOMP_RET_USER_NOTIF` (kernel 5.0): filter trả action này → syscall bị
  chặn và **gửi sự kiện ra "notify fd"** lấy bằng
  `seccomp(SECCOMP_SET_MODE_FILTER, SECCOMP_FILTER_FLAG_NEW_LISTENER, &prog)`.
- Supervisor `ioctl(SECCOMP_IOCTL_NOTIF_RECV)` nhận `struct seccomp_notif`
  (id cookie, pid, `seccomp_data` — **chỉ giá trị thanh ghi, KHÔNG con trỏ**),
  rồi `NOTIF_SEND` trả `seccomp_notif_resp` (val / error / flags) → spoof kết
  quả hoặc errno.
- `SECCOMP_IOCTL_NOTIF_ADDFD` (5.14): inject fd từ supervisor vào target
  (`SECCOMP_ADDFD_FLAG_SEND` = addfd + reply nguyên tử) → mô phỏng các syscall
  sinh fd (openat, socket) mà không cho target tự làm.
- Flags an toàn: `WAIT_KILLABLE_RECV` (target preempted không hủy notify),
  `RESTART_BEFORE_RECV`.
- Caveat: vDSO làm vài syscall chạy thuần userspace (không qua filter); filter
  fd gắn với **filter chứ không task** — notify của con về cùng fd cha.

### Nguồn 2 — seccomp_unotify(2) (man7, đã fetch)

`https://man7.org/linux/man-pages/man2/seccomp_unotify.2.html`

- Notify fd dùng được với poll/epoll; EOF khi thread cuối của filter chết.
- **TOCTOU là trung tâm của mọi thiết kế supervisor**:
  1. pid trong sự kiện là TID — có thể bị reuse → sau khi mở `/proc/tid/mem`
     hoặc đọc memory, **phải xác minh lại `SECCOMP_IOCTL_NOTIF_ID_VALID`**
     trước khi quyết định;
  2. tham số con trỏ phải copy sang bộ nhớ supervisor (`process_vm_readv`)
     rồi verify id lần nữa trước khi dùng;
  3. **không bao giờ viết vào memory của target**;
  4. syscall bị signal ngắt giữa chừng → dữ liệu đã đọc vô hiệu, phải dọn dẹp.
- `SECCOMP_USER_NOTIF_FLAG_CONTINUE`: cho syscall chạy tiếp thật — **NGUY HIỂM
  cho security**: attacker sửa được argument trong lúc bị chặn → chỉ dùng cho
  diagnostics/advisory, không bao giờ dùng khi enforce.
- ADDFD: 5.9 (ioctl), `SECCOMP_ADDFD_FLAG_SEND` 5.14 (nguyên tử).
- Deadlock: nếu supervisor tự gọi syscall được mediator (vd. emulate accept
  bằng accept của chính mình) → treo; mitigated bằng thread riêng + poll().
- Pattern an toàn đã tổng hợp: copy args → verify id → quyết định → ADDFD/SEND
  nguyên tử; supervisor phải nằm **ngoài** domain bị sandbox.

### Trade-off và áp dụng cho minict

| Khía cạnh | Giá trị cho minict |
|---|---|
| Rootless | 100% — supervisor chỉ cần nằm ngoài domain tenant (minictd side); không capability |
| Thống nhất threat model | Cùng bài học 57/58: **mediator phải nằm ngoài tầm kiểm soát tenant** (minictd daemon), tenant chỉ thấy notify fd cấm đóng/giả |
| Khớp kiến trúc hiện tại | Blocklist D11 deny-based — user-notify là **lớp cho-phép-có-điều-kiện**: thay vì deny cứng mount(), route về minictd để kiểm path/flags rồi spoof kết quả |
| Thứ tự cài | `NEW_LISTENER` khi cài filter pre-exec (cùng điểm Landlock 59); notify fd giữ bởi minictd, không truyền vào tenant |
| ABI gate | 5.10 dev có base NOTIF (5.0) nhưng **không có ADDFD (5.14)** → suite env-gated SKIP như suite cg; CI kvm job (kernel mới) chạy thật |
| RunSpec (additive) | `notify_mediate[]` (danh sách syscall route về supervisor), default off — backward compat, không đụng 149 case hiện có |
| Hiệu năng | Mỗi syscall mediated = 2 ctx-switch + roundtrip fd (~chục µs) → chỉ tính khi bật; cold_start không đổi |
| Điều kiện cứng | KHÔNG dùng CONTINUE cho enforce; mọi quyết định qua copy-args + NOTIF_ID_VALID ×2; không ghi memory target |

Không phát hiện rủi ro bảo mật mới → không mở issue security.

### Kết luận phiên

Bộ 5 mảnh blueprint anti-abuse/isolation đủ cho quyết định owner #294: quota +
băng thông + TTL + Landlock + user-notify mediation. Tất cả additive, env-gated,
không phá baseline. Chờ owner mở hướng B/GĐ5 → mỗi mảnh thành 1 PR riêng.

---

# Phiên 61 — Research: pidfd_getfd(2) — fd acquisition cho supervisor

> Gợi ý từ "Kế hoạch phiên sau" Phiên 60 (pidfd_getfd: chiều "pull" bổ sung cho
> chiều "push" ADDFD của user-notify). Nguồn: man7 pidfd_getfd(2) + kernel docs
> userspace-api/seccomp_filter (SECCOMP_IOCTL_NOTIF_ADDFD).

## Nguồn 1 — man7 pidfd_getfd(2)

- Công dụng: cấp fd mới trong process gọi, là bản duplicate của `targetfd`
  trong process đích `pidfd` — **cùng open file description** (chia sẻ offset +
  file status flags); fd trả về luôn có `FD_CLOEXEC`.
- Tham số: `(pidfd, targetfd, flags)` — `flags` phải 0 (reserved).
- **Không có glibc wrapper** → gọi qua `syscall(2)`; syscall number x86_64 438.
- Kernel: **5.6** (dev 5.10.134 CÓ — khác ADDFD 5.14 env-gated của Phiên 60).
- Quyền: check **PTRACE_MODE_ATTACH_REALCREDS** (như ptrace) → supervisor
  (parent) getfd từ child là hợp lệ; tenant KHÔNG getfd từ process nó không
  có quyền ptrace.
- Lỗi: EPERM (thiếu ptrace-mode), EBADF (pidfd sai / targetfd không mở),
  EINVAL (flags ≠ 0), EMFILE/ENFILE (limit fd), ESRCH (process chết).
- Khác SCM_RIGHTS: không cần UNIX socket handshake, **không cần cooperation
  của target** — có thể "kéo" fd từ tenant một chiều, dùng cho audit/inspection
  (vd supervisor soi fd tenant đang mở để phát hiện handle trái phép).

## Nguồn 2 — kernel docs: SECCOMP_IOCTL_NOTIF_ADDFD (chiều ngược)

- `SECCOMP_IOCTL_NOTIF_ADDFD`: supervisor **đẩy** fd vào notify process.
  - `id` phải khớp `seccomp_notif.id` (tránh TOCTOU/rewrap — cặp với quy tắc
    copy-args + NOTIF_ID_VALID ×2 của Phiên 60).
  - `newfd_flags` đặt `O_CLOEXEC` trên fd mới trong target.
  - `SECCOMP_ADDFD_FLAG_SETFD`: đặt số fd cụ thể (`newfd`), replace nếu đang mở.
  - `SECCOMP_ADDFD_FLAG_SEND`: addfd + **reply nguyên tử** trong 1 bước (5.14).
- Bộ đôi hoàn chỉnh: `pidfd_getfd` = pull (audit), `NOTIF_ADDFD` = push
  (cấp tài nguyên) — supervisor-mediated I/O không cần SCM_RIGHTS, không root.

## Ứng dụng cho minict (đề xuất additive, chờ owner #294)

| Khía cạnh | Đề xuất |
|---|---|
| Chiều pull (audit) | minictd định kỳ `pidfd_getfd` các fd 0-15 của tenant để inventory handle — phát hiện tenant giữ fd lạ (vd fd trỏ ra host qua leak) |
| Chiều push (mediate) | Khi user-notify chặn syscall cần fd (open host-file whitelist), minictd mở đúng fd rồi NOTIF_ADDFD/SEND trả về — tenant không bao giờ tự open |
| Anti-abuse bề mặt mới | Tenant CÓ THỂ tự gọi pidfd_getfd vào process cùng userns (5.6 có trên dev) → thêm `pidfd_getfd` vào blocklist D11 hoặc route qua notify_mediate[] khi bật mode mediated |
| ABI gate | pidfd_getfd 5.6 ≥ dev 5.10 → pull-side chạy được cả dev; ADDFD push-side vẫn env-gated (5.14, chỉ CI kvm job) |
| fd hygiene | FD_CLOEXEC mặc định: launcher lấy log fd tenant không leak qua exec — bỏ được handshake SCM_RIGHTS hiện tại nếu có |

Không phát hiện rủi ro bảo mật mới cho baseline hiện tại → không mở issue
security. Bề mặt tenant-side (tenant tự getfd) đã được liệt kê để đưa vào
blocklist khi #294 chốt hướng B.

### Kết luận phiên

Bộ 6 mảnh blueprint anti-abuse/isolation: quota + băng thông + TTL + Landlock +
user-notify + pidfd_getfd pull/push. Tất cả additive, env-gated khi thiếu ABI,
không phá baseline. Chờ owner quyết #294.
