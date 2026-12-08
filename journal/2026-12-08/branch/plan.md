# SBG Branch Plan — 2026-12-08 (Phiên 56, MODE=plan)

Input: `MODE=plan`, `SCOPE=all`, `DATE=2026-12-08`.

## Thu thập

- `git fetch --prune origin` OK.
- Remote branches (REST `GET /branches` + `git ls-remote --heads`):
  - `main` @ `9f2f873` (HEAD `9f2f873438a25106044152eadeb221c807e8bae3`)
  - `fix/console-utf8-files-stage1` @ `98230bf`
- Open PRs: **0** (REST `GET /pulls?state=open` → `[]`).
- CI `main` @ `9f2f873`: check-runs `check/cve/clean` × workflow + `build-test` → **toàn bộ success**.
- Halt conditions (SBG §0.6): CI main xanh; không issue `type:security` `priority:p0`
  (open issues: #8 p2, #279 p3, #287–292 p2 chore); host baseline kiểm ở Pha D
  (ghi daily-log). → **không dừng**.

## Bảng quyết định

| branch | ahead/behind | PR | CI | retest | audit | quyết định | lý do |
|---|---|---|---|---|---|---|---|
| `fix/console-utf8-files-stage1` | 0/0 (ancestor of main) | #217 (MERGED, owner) | n/a | n/a | n/a | **KEEP** | nhánh của **owner** ("owner local fixes stage 1"), đã squash `dd4aa5d` vào main; §0.4: agent không xoá tài sản owner trong chu kỳ tự động; ledger đã ghi KEEP 2026-11-27, giữ nguyên quyết định. Owner có thể xoá tay (restore từ PR #217 hoạt động). |

- Không nhánh agent nào sót lại trên remote (ledger 2026-12-02 xác nhận
  "remote chỉ còn main + owner KEEP"; `git ls-remote` hôm nay khớp).
- Không có PR mở → Pha B/C (PROMPT.MD §11) không có việc; sang Pha D trực tiếp.

## Kế hoạch Pha E (MODE=apply cuối phiên)

- Phiên mở 1 PR `chore(ledger): Phiên 56 close-out` (journal/research/cve/ledger,
  G3/G4/G6-exempt). Sau khi squash-merge → nhánh PR tự xoá; xác minh CI `main` xanh.
- Không DROP nào dự kiến (không nhánh agent, không nhánh rác).
- `remaining_branches` kỳ vọng: `main` + `fix/console-utf8-files-stage1` (KEEP owner).
