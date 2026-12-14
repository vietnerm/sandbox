# D93 — Host baseline đổi do platform rebuild image sandbox (không phải tamper)

> **Ngày:** 2026-12-14 · **Phiên:** 69 · **Nhánh:** `chore/ledger-2026-12-14-p69`
> **Liên quan:** host baseline monitor (p58→p68 unchanged ×10); D93 thay baseline
> pin mới cho các phiên sau

## Vấn đề

Phiên 69 đo host baseline: **cả 3 hash đổi** so với p68 (và toàn bộ chuỗi
p58→p68 unchanged ×10):

| file | p58→p68 | p69 |
|---|---|---|
| /etc/passwd | `21d5de2dc39f2ceb` | `23f61ac82566f45d` |
| /bin/bash | `223fe8564b60636b` | `9c5c87555c7f6864` |
| /usr/bin/sudo | `50d54256a2a8b26e` | `ca45d302ab34ce17` |

Theo quy trình, thay đổi baseline là sự kiện `type:security` cần phân loại
tamper hay benign trước khi tiếp tục.

## Điều tra (evidence `evidence/p69-host-baseline.txt`)

- **Uptime**: container boot `2026-12-14T16:29:57Z` — tái tạo ngay trước khi
  cron bắn (16:30 UTC). Sandbox là ephemeral, recycle giữa các phiên là bình
  thường (state chỉ giữ `/home/z/my-project/`).
- **mtime không file nào sau boot**: `/etc/passwd` mtime **2026-12-04 04:45**
  (thời điểm build image), `/bin/bash` 2026-03-08 (build time của package
  Debian), `/usr/bin/sudo` 2026-09-29, `/etc/os-release` 2026-03-02. → Không có
  file nào bị sửa trong phiên; hash mới đến từ **image mới**.
- **dpkg info list** mới nhất cũng 2026-12-04 04:48 — khớp thời điểm build image.
- **Kernel host không đổi**: `5.10.134-013.15.kangaroo.al8.x86_64` (đúng kernel
  watchlist). `os-release` Debian 13 trixie không đổi.
- **Listeners không đổi**: 6 port infra (81, 19005, 19006, 12600, 12700, 19001).
- **shadow DENIED** như thường (container, không root).
- 3 hash đổi **đồng thời** + mtime image-build + recycle đồng thời → pattern của
  một lần platform rebuild/upgrade image sandbox, không phải sửa có chủ đích
  từng file.

## Quyết định

1. Phân loại: **benign — platform image rebuild giữa p68 (2026-12-13T17:10Z)
   và p69 (2026-12-14T16:37Z)**. Không mở issue `type:security` trên repo
   (không phải sự kiện của minict/sandbox repo; không có bằng chứng tamper).
2. **Re-pin baseline từ p69**: passwd `23f61ac82566f45d`, bash
   `9c5c87555c7f6864`, sudo `ca45d302ab34ce17`. Các phiên sau so với pin này;
   chuỗi đếm "unchanged lần N" **reset = lần 1** tính từ p69.
3. Nếu baseline lại đổi mà mtime cho thấy sửa trong phiên (hoặc listeners/shadow
   bất thường) → khi đó mới mở issue `type:security` `priority:p0` theo Bước 4/5.

## Hệ quả

- Monitoring baseline tiếp tục như cũ, chỉ đổi giá trị pin.
- Ghi chú vào daily-log + ledger để phiên sau không nhầm là drift của mình.
