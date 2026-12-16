# D94 — Host baseline flip về build cũ (pool image không đồng nhất; không phải tamper)

> **Ngày:** 2026-12-15 · **Phiên:** 71 · **Nhánh:** `chore/ledger-2026-12-15-p71`
> **Liên quan:** D93 (re-pin sau platform rebuild p69); host baseline monitor

## Vấn đề

Phiên 71 đo host baseline: **cả 3 hash quay về giá trị TRƯỚC D93** (bằng đúng
pin p58→p68), khác pin D93 đã đo ở p69 + p70:

| file | p69–p70 (pin D93) | p71 | trùng pin p58→p68 |
|---|---|---|---|
| /etc/passwd | `23f61ac82566f45d` | `21d5de2dc39f2ceb` | đúng |
| /bin/bash | `9c5c87555c7f6864` | `223fe8564b60636b` | đúng |
| /usr/bin/sudo | `ca45d302ab34ce17` | `50d54256a2a8b26e` | đúng |

## Điều tra (evidence `evidence/p71-host-baseline.txt`)

- **Uptime**: container boot `2026-12-15T16:29:56Z` — recycle ngay trước khi
  phiên chạy (16:32 UTC). Bình thường với sandbox ephemeral.
- **mtime không file nào sau boot**: `/etc/passwd` mtime **2026-12-04
  04:45:21** — **trùng khớp từng giây với mtime ghi trong D93 cho image build
  23f61ac8**; `/bin/bash` 2026-03-08, `/usr/bin/sudo` 2026-09-29,
  `/etc/os-release` 2026-03-02 (đúng như D93 ghi).
  → Hai image build **khác nội dung nhưng cùng mtime**: pipeline build ghim
  mtime theo manifest, nên **mtime không dùng để phân biệt version image** —
  chỉ dùng để loại trừ "sửa trong phiên" (nhiệm vụ chính của nó vẫn đạt:
  không file nào bị đụng sau boot).
- **Kernel không đổi**: `5.10.134-013.15.kangaroo.al8.x86_64`.
- **Listeners không đổi**: 6 port infra (81, 19005, 19006, 12600, 12700,
  19001). **shadow DENIED** như thường. Process count 12 — bình thường.
- 3 hash đổi **đồng thời** + recycle đồng thời + nội dung == build cũ nguyên
  vẹn (không phải edit riêng lẻ từng file) → **platform pool đang phục vụ
  build image cũ** (rollback hoặc node khác trong pool mang image version cũ).

## Quyết định

1. Phân loại: **benign — pool image không đồng nhất** (p69/p70 dính build mới
   `23f61ac8…`, p71 dính build cũ `21d5de2d…`). Không mở issue
   `type:security` (không có bằng chứng tamper: 0 sửa trong phiên, kernel/
   listeners/shadow/process bất biến).
2. **Re-pin baseline từ p71 về giá trị hiện tại**: passwd `21d5de2dc39f2ceb`,
   bash `223fe8564b60636b`, sudo `50d54256a2a8b26e`. Chuỗi đếm "unchanged
   lần N" **reset = lần 1** tính từ p71.
3. Luật so sánh từ đây: **hash flip giữa 2 build đã biết (21d5de2d ↔
   23f61ac8) được coi là drift pool, không phải sự kiện security**; chỉ mở
   issue `type:security` `priority:p0` khi thấy hash **không thuộc 2 bộ đã
   biết**, hoặc mtime cho thấy sửa trong phiên, hoặc listeners/shadow bất
   thường (D93 §3 + mục này).
4. Bổ sung phương pháp forensic (thay `mtime = dấu hiệu version` của D93):
   mtime chỉ để loại trừ sửa trong phiên; dấu hiệu version là **bộ 3 hash**.

## Hệ quả

- Monitoring baseline tiếp tục; phiên sau so với pin p71 (21d5de2d…).
- Nếu pool lại flip → ghi nhận, không re-pin lại nếu đã thuộc 2 bộ đã biết
  (chỉ đổi pin khi xuất hiện bộ thứ ba).
