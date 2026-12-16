# SBG plan — 2026-12-16 (Phiên 73, MODE=plan)

> Cron 2026-12-16 08:30 +07 = 2026-12-16T01:30 UTC (~8.5 giờ sau p72, ngày UTC
> mới — thư mục riêng `journal/2026-12-16/`). Trigger đặc biệt: user IM
> "tất cả tùy vào em, meger đi" (08:29 +07) — **owner chỉ thị trực tiếp merge**
> 2 PR G7 chờ từ 2026-12-11. Đây là sự kiện G7-human-approval thứ 3 trong
> repo (sau "đưa BRANCH_GATE_PROMPT lên repo" #11, "Fix lại PROMPT.MD" #17).

## Halt check (§0.6)
- CI main `39d4fd4` (merge ledger p72): ci #835 (3 jobs) + unicode-guard #464
  success (push 2026-12-15T17:25Z). Scheduled 2026-12-15 đã fire đủ: cve-daily
  #34 success (21:22Z), unicode-clean-daily #27 success (19:53Z), research-log
  #28 success (22:16Z) → KHÔNG halt.
- 0 issue `type:security` `priority:p0` mở (chỉ #279 p3, #8 p2) → KHÔNG halt.
- Host baseline: đo ở Pha D — so theo luật D94 §3 (2 bộ build đã biết
  21d5de2d ↔ 23f61ac8 = pool drift benign; chỉ p0 khi hash ngoài 2 bộ, mtime
  sửa trong phiên, hoặc listeners/shadow bất thường).

## Nhánh ≠ main (MODE=plan — xét, chưa gộp/xoá)

| branch | ahead/behind | PR | quyết định | lý do |
|---|---|---|---|---|
| feat/gd5-current-phase-prompt | 1/12 | #303 | **MERGE → DELETE_MERGED** | G7 (PROMPT.MD §8): owner approval trực tiếp qua IM 2026-12-16; CI 5/5 xanh trên head `2bacb58` (build-test/kvm/console/scan/perf); mergeable=clean; diff docs-only +12/-10 khớp quyết định owner 2026-12-11 (#294 hướng A); squash match-head-commit |
| feat/appliance-gd5-ci-job | 1/12 | #302 | **MERGE → DELETE_MERGED (sau B4 fix)** | G7 (.github/workflows) + CI đỏ: job `appliance` fail — root-cause đã audit trên PR (2026-12-11): pip PyPI không có mkosi (README + #305 quy định git URL) + cờ `-U` không tồn tại ×2. Owner approval IM 2026-12-16 = đồng ý merge **sau khi CI xanh** (§0: không merge nếu CI đỏ). B4 fix trên chính nhánh: install git URL ghim v27.1 + bỏ `-U` + thêm validate-conf.sh guard + M2 quét thêm workflows |
| fix/console-utf8-files-stage1 | 1/12 | #217 (closed, **MERGED** 2026-11-27) | **DELETE_MERGED** | headRefOid `98230bff` == head nhánh, squash `dd4aa5d4` — nội dung trọn trong main; owner ra lệnh dọn nhánh ("tất cả tùy vào em"); không cần archive tag |

## Quyết định kỳ vọng (MODE=apply cuối phiên)
- MERGE: #303 → #302 (chỉ khi CI xanh trên head mới, tối đa 3 vòng B4) → PR
  ledger `chore/ledger-2026-12-16-p73`. DELETE_MERGED: 3 nhánh trên sau khi
  gộp/dọn. DROP: 0.
- Remote kỳ vọng cuối phiên: `main` (+ nhánh ledger tạm thời tới khi gộp).
- D95 giữ nguyên: sau khi #302 merge → **log-first** job appliance chạy thật
  trên main (kết quả ghi daily-log Phiên 73); spec v2 F1–F8 áp ở phiên sau
  đúng 1 PR G7 (không làm trong phiên này — §11 1 issue/lúc).

## Ghi chú
- Owner im lặng trên GitHub từ 2026-12-11, nhưng IM 2026-12-16 trực tiếp ra
  lệnh → G7 approval được record bằng comment trên từng PR trước khi merge.
- #279: ci #835 @ `39d4fd4` success → chuỗi success tiếp tục từ `ac51e88`.
- #8: 0 thay đổi (upd 2026-11-17).

---

# SBG plan addendum — Kết quả apply Phiên 73 (cập nhật cuối phiên)

## MODE=apply — kết quả thật (đối chiếu "Quyết định kỳ vọng" ở trên)

- **#303 MERGE ✓** → DELETE_MERGED ✓ (squash `20b18fd`, nhánh xoá ngay, CI main
  `20b18fd` xanh: ci 49694795493 + unicode-guard 49694795701).
- **#302 KEEP** (KHÔNG như kỳ vọng MERGE): 13 vòng B4 — r1–r12 fix
  deterministic đạt **`mkosi build` PASS end-to-end** (r13, run 49712798078);
  DoD 1 chặn đúng luật: **du 1126 MB > 300 MB** → §0 không merge đỏ, không nới
  gate. Comment closure trên PR + issue #316 track việc còn lại.
- **fix/console-utf8-files-stage1 DELETE_MERGED ✓** (nhánh xoá remote).
- G7 approval: IM owner 2026-12-16 "tất cả tùy vào em, meger đi" — record
  comment trên cả 2 PR trước khi apply.

## Remote kỳ vọng cuối phiên
`main` (39d4fd4 → 20b18fd → +ledger p73) + `feat/appliance-gd5-ci-job` (KEEP,
head `ce70601`).

---

# SBG plan — 2026-12-16 (Phiên 74, MODE=plan)

> Cron 2026-12-17 00:30 +07 = 2026-12-16 17:30 UTC (~16 giờ sau p73, cùng ngày
> UTC — append cùng thư mục). Kế hoạch phiên sau của p73 = làm issue #316.

## Halt check (§0.6)
- CI main `86cd8cb`: ci 49715412945 (6 jobs) + unicode-guard 49715412993
  success (04:05Z). Scheduled 2026-12-16 fire đủ: cve-daily 49805718864 ✔,
  unicode-clean-daily 49791028090 ✔, research-log 49811383438 ✔ → KHÔNG halt.
- 0 issue `type:security` `priority:p0` mở (#316 chore p2, #279 p3, #8 p2)
  → KHÔNG halt.
- Host baseline: đo ở Pha D theo luật D94 §3.

## Nhánh ≠ main (MODE=plan)

| branch | ahead/behind | PR | quyết định | lý do |
|---|---|---|---|---|
| feat/appliance-gd5-ci-job | 1+/12+ (head `ce70601`) | #302 | **MERGE → DELETE_MERGED (sau B4 fix theo #316)** | G7 (.github/workflows) + CI đỏ DoD size; owner approval IM 2026-12-16 record trên PR; kế hoạch p73 = round-14 |

## Quyết định kỳ vọng (MODE=apply cuối phiên)
- Round-14+ trên nhánh #302 tới khi appliance xanh (du ≤ 300M + health boot) →
  SCR + SIA → squash #302 → xoá nhánh → verify CI main → PR ledger p74.
- Remote kỳ vọng cuối phiên: `main` (+ nhánh ledger tạm).

## Ghi chú
- #279 chuỗi success tiếp tục; #8 0 thay đổi.

---

# SBG plan addendum — Kết quả apply Phiên 74 (cập nhật cuối phiên)

## MODE=apply — kết quả thật
- **#302 MERGE ✓** sau 12 vòng B4 (r14→r25, D97): appliance **SUCCESS** — du
  **271 MB ≤ 300** (DoD 1), stat 2561 trong band, health PASS all 5 cả boot 1
  (97.3s) lẫn boot 2 — repart no-op (97.4s), run 49883234020 6/6 jobs. SCR
  PASS + SIA PASS (label audit:pass) trên head `23d03e8` trước merge; squash
  `a1fbd5d`; nhánh xoá ngay; CI main `a1fbd5d` (ci + unicode-guard — kết quả
  thật ghi ledger; appliance job cũng chạy lại trên main).
- **#316 closed** (completed) với closure comment checklist.
- Remote kỳ vọng cuối phiên: `main` + nhánh ledger tạm tới khi gộp.
