# D95 — Áp cấu hình v2 GĐ5(e) qua một PR G7 duy nhất sau khi #302 merge

> **Ngày:** 2026-12-15 · **Phiên:** 72 · **Nhánh:** `chore/ledger-2026-12-15-p72`
> **Liên quan:** research p65→p72 (spec đầy đủ: `research.md` mục Phiên 72);
> D46/D47 (pin bookworm/unit template); #302 (job appliance, G7, chờ owner)

## Vấn đề

GĐ5(e) BLOCKED-ON-OWNER từ p63: #302 (job appliance) đỏ vì 3 dòng workflow chỉ
owner sửa được. Trong lúc chờ, toàn bộ mảnh research đã đủ (p65 sysupdate,
p66 drop-in, p67 sparse, p68 binary v252, p69 keys v252, p70 auto-size+erratum
+ thiết kế v2, p71 offline) nhưng chưa gom thành spec áp dụng được.

## Quyết định

1. **Spec cấu hình v2 chốt** (nội dung từng file trong `research.md` mục
   Phiên 72): `mkosi.conf` +`RepartOffline=yes`; `mkosi.repart/` 00-esp
   (512M vfat) + 50-root (ext4 2G, `CopyFiles=/`, `PaddingMinBytes=2G`, không
   `Minimize=guess`); payload `mkosi.extra/usr/lib/repart.d/` 60-root-a
   (placeholder) + 70-root-b (`CopyBlocks=auto`); unit
   `repart-slot-b.service` (After=local-fs.target, root context) + symlink
   wants; size-gate **stat (công thức 4.5G ±) + du (≤300M)** đo cả hai.
2. **Áp dụng đúng 1 PR sau khi #302 merge**, không chia nhỏ: F1–F6 (config
   + payload, không G7) + F7/F8 (sửa step ci.yml — G7). Một PR duy nhất để
   main không bao giờ rơi vào trạng thái "config v2 có sẵn nhưng gates cũ
   chặn build" (stat 4.5G sẽ fail gate 300M cũ nếu config vào trước gates).
3. **Log-first khi #302 chạy thật lần đầu** (trước khi áp v2): xác nhận
   build offline + boot-gate serial + size-gate cũ PASS ở ảnh minimal.
4. Nếu job thật cho thấy mkosi ghim version ≠ v20.2: keys repart.d vẫn đứng
   (thuộc systemd-repart v252 của image); chỉ F7/F8 cần đối chiếu lại.

## Hệ quả

- Phiên sau (nếu owner vẫn im lặng): không còn research bài bản nào thiếu —
  ưu tiên chuyển sang monitor thuần + kiểm tra scheduled runs mỗi phiên;
  KHÔNG tự chế việc mới ngoài kế hoạch (§8).
- Khi #302 merge: làm theo spec, PR mới đánh `Closes` issue GĐ5(e) tương ứng
  nếu có, DoD (g) A/B chốt bằng evidence boot thật.
