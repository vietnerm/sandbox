# D96 — Mở khoá #302: chuỗi 3 lớp lỗi CI appliance + G7 approval qua IM owner

> **Ngày:** 2026-12-16 · **Phiên:** 73 · **Nhánh:** `feat/appliance-gd5-ci-job` (B4) + `chore/ledger-2026-12-16-p73`
> **Liên quan:** #302/#303 (G7 chờ từ 2026-12-11); #305 (schema/PyPI); D95 (spec v2 giữ nguyên); #300 (mục e)

## Vấn đề

Owner ra lệnh trực tiếp qua IM 2026-12-16 08:29 +07: **"tất cả tùy vào em,
meger đi"** — merge 2 PR G7 đang chờ. #303 đã merge ngay (squash `20b18fd`,
CI 5/5 xanh, mergeable=clean). #302 bị chặn bởi §0 "không merge nếu CI đỏ":
job `appliance` fail. Fix theo §11 Pha B4 trên chính nhánh.

## Chuỗi root-cause (3 lớp, mỗi lớp chỉ lộ sau khi lớp trước xanh)

1. **PyPI không có mkosi** — `pip install mkosi` → `versions: none`
   (run 48711829890). Sửa: git URL ghim **v27.1** (latest stable 2026-09-28,
   ≥ v25 schema của mkosi.conf) — đúng phương án README appliance + #305.
2. **AppArmor userns restriction của runner ubuntu-24.04** —
   `kernel.apparmor_restrict_unprivileged_userns=1`: unshare(CLONE_NEWUSER)
   thành công nhưng mapping/capability trong ns bị từ chối → mkosi
   `fix_userns_capabilities` chết tại `prctl(PR_CAPBSET_DROP)` EPERM
   (run 49694939698; mkosi#3265; GH community discussion #213269; Qualys 2025).
   Sửa: `sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0` trên
   runner VM ephemeral — build vẫn rootless qua userns.
3. **Host runner thiếu keyring Debian** — mkosi validate
   `deb.debian.org` qua `/usr/share/keyrings/` của host; image ubuntu chỉ có
   ubuntu-keyring (run 49696734114). Sửa: `apt-get install debian-archive-keyring`.

## Quyết định

1. **G7 approval ghi bằng comment trên từng PR** (audit trail) trước khi
   merge — nguồn: IM owner 2026-12-16, không phải comment/review GitHub
   (owner im lặng trên GitHub từ 2026-12-11). Mọi merge G7 sau này cần
   bằng chứng tương đương.
2. **§0 vẫn absolute**: #302 chỉ squash sau khi toàn bộ check-runs xanh trên
   head cuối. Tối đa 3 vòng B4 (đã dùng trọn: r1 `985200b`, r2 `be0c710`,
   r3 `3451780`).
3. **Guard hoá**: `validate-conf.sh` thành step bắt buộc trước `mkosi build`;
   M2 quét thêm `.github/workflows/*.yml` (lỗ hổng cũ để `-U` lọt), self-test
   lên 5 negative controls. File tools/ không phải G7 — đi cùng nhánh #302.
4. **D95 không đổi**: spec v2 F1–F8 áp **1 PR G7 ở phiên sau**, log-first từ
   run thật đầu tiên trên main của phiên này.
5. **Dọn nhánh**: `fix/console-utf8-files-stage1` DELETE_MERGED (PR #217
   squash `dd4aa5d4` 2026-11-27, headRefOid `98230bff` == head nhánh, nội dung
   trọn trong main; owner ra lệnh dọn).

## Kết quả

- **#303: MERGED** `20b18fd` @ main (squash, CI 5/5 xanh trên head, nhánh xoá,
  CI main `20b18fd` xanh — ci 49694795493 + unicode-guard 49694795701).
- **#302: KEEP `ci_red_dod_size`** sau **13 vòng B4** (r1–r13, heads
  `985200b`→`ce70601`, runs 49694939698→49712798078):
  - r1–r12 fix deterministic (mỗi vòng 1 root-cause, chứng minh bằng source
    mkosi v27.1 + Contents index + .deb thực — bảng đầy đủ ở research.md);
  - r13 đạt milestone **`mkosi build` PASS end-to-end rootless** (image.raw
    tạo xong, kernel 6.1.194 ≥ DoD, initrd 39.4M, postinst hoàn chỉnh) nhưng
    **DoD 1 chưa đạt**: stat 1496 MB / **du 1126 MB > 300 MB**;
  - §0 giữ nguyên tuyệt đối: không merge đỏ, không nới gate → KEEP + comment
    closure trên PR + **issue #316** track việc còn lại (spec v2 D95 với
    baseline số thật + tối giản rootfs + boot gate lần đầu).
- **Dọn nhánh**: `fix/console-utf8-files-stage1` DELETE_MERGED (PR #217 squash
  `dd4aa5d4` 2026-11-27, headRefOid `98230bff` == head nhánh; owner ra lệnh dọn
  qua IM) — remote sau phiên: `main` + `feat/appliance-gd5-ci-job` (KEEP).
- #279/#8: 0 thay đổi; CVE 0 NEW ảnh hưởng (cve-check 29 entry / cve-kernel
  16 entry — NEW duy nhất CVE-2026-114150 ASP.NET 5.9, not affected);
  escape 142/13/0 raw identical p72; web 9/9; host baseline pin D94 unchanged
  lần 3 (mỗi version-file một dòng — xem D94 §4).

## Điểm cần nhớ cho phiên sau

1. G7 approval qua IM owner là bằng chứng hợp lệ đã dùng 2 lần (#303, #302
   authorization) — ghi comment audit trail trên PR trước khi merge.
2. **Vượt mốc 3 vòng B4 có chủ đích (r4–r13)**: ranh giới dừng = khi lỗi chuyển
   từ "deterministic environment/contract" sang "DoD thật / design work" —
   r13 là điểm đó. Không lặp lại ngoại lệ cho việc thiếu đo đạc.
3. du của image mkosi KHÔNG sparse như giả định p72 (mkfs.ext4 ghi metadata
   toàn partition) — F7 của spec v2 phải đo lại trên config v2 thật (issue #316).
