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

---

# SBG Branch Plan — 2026-12-08 (Phiên 57, MODE=plan)

Input: `MODE=plan`, `SCOPE=all`, `DATE=2026-12-08`.

## Thu thập

- `git fetch --prune origin` OK; sync main ff-only tới `61aec62` (Phiên 56 close-out).
- Remote branches (REST `GET /branches` + `git ls-remote --heads`):
  - `main` @ `61aec62`
  - `fix/console-utf8-files-stage1` @ `98230bf`
- Open PRs: **0** (REST `GET /pulls?state=open` → `[]`).
- CI `main` @ `61aec62`: `ci` + `unicode-guard` + `issue-triage` (2026-12-08T09:06–09:07)
  → **toàn bộ success**; cve-daily 02:53 success, không mở issue mới.
- Halt conditions (SBG §0.6): CI main xanh; không issue `type:security`
  `priority:p0` (open: #8 p2 CVE-track, #279 p3 flake, #294 p2 chore-đề-xuất);
  host baseline kiểm ở Pha D — kết quả phiên này: **unchanged so với Phiên 56**
  (passwd/bash giữ nguyên; sudo `50d54256` = giá trị đã giải trình platform-rebuild
  của Phiên 56, ổn định; listener = đúng 6 port infra đã ghi từ Phiên 40).
  → **không dừng**.

## Bảng quyết định

| branch | ahead/behind | PR | CI | retest | audit | quyết định | lý do |
|---|---|---|---|---|---|---|---|
| `fix/console-utf8-files-stage1` | 0/0 (ancestor of main) | #217 (MERGED, owner) | n/a | n/a | n/a | **KEEP** | nhánh của **owner** ("owner local fixes stage 1"), đã squash `dd4aa5d` vào main; §0.4: agent không xoá tài sản owner; quyết định KEEP của Phiên 56 (2026-12-08, kế thừa ledger 2026-11-27) giữ nguyên. |

- Không nhánh agent nào trên remote (ledger 2026-12-08 Phiên 56 khớp `git ls-remote`).
- Không PR mở → Pha B/C (PROMPT.MD §11) không có việc; sang Pha D trực tiếp.

## Kế hoạch Pha E (MODE=apply cuối phiên)

- Phiên mở 1 PR `chore(ledger): Phiên 57 close-out` (branch plan Phiên 57 +
  research Phiên 57 + cve/p57* + evidence/p57-* + daily-log Phiên 57 + ledger 1 dòng;
  G3/G4/G6-exempt theo SBG §3 — chỉ đụng `journal/**` + `docs/branch-ledger.md`).
  Sau khi squash-merge → nhánh PR tự xoá; xác minh CI `main` xanh.
- Không DROP nào dự kiến (không nhánh agent, không nhánh rác).
- `remaining_branches` kỳ vọng: `main` + `fix/console-utf8-files-stage1` (KEEP owner).

---

# SBG Branch Plan — 2026-12-08 (Phiên 58, MODE=plan)

Input: `MODE=plan`, `SCOPE=all`, `DATE=2026-12-08`. Bắt đầu từ main `6abc318`
(Phiên 57 close-out); `date -u +%F` = 2026-12-08 (16:31 UTC) → cùng thư mục journal.

## Thu thập

- `git fetch --prune origin` OK; main ff-only `6abc318`.
- Remote branches: `main` @ `6abc318`, `fix/console-utf8-files-stage1` @ `98230bf`.
- Open PRs: **0** (REST `GET /pulls?state=open` → `[]`).
- CI `main` @ `6abc318`: `ci` + `unicode-guard` (09:53 UTC sau merge Phiên 57)
  → **success**; issue-triage (09:07) trên `61aec62` success.
- Halt conditions (SBG §0.6): CI xanh; không `type:security` p0 (open: #8 p2,
  #279 p3, #294 p2); host baseline kiểm ở Pha D — kết quả: **unchanged so với
  Phiên 57** (passwd/bash/sudo giữ nguyên `21d5de2d`/`223fe856`/`50d54256`;
  listener = đúng 6 port infra). → **không dừng**.

## Bảng quyết định

| branch | ahead/behind | PR | CI | retest | audit | quyết định | lý do |
|---|---|---|---|---|---|---|---|
| `fix/console-utf8-files-stage1` | 0/0 (ancestor of main) | #217 (MERGED, owner) | n/a | n/a | n/a | **KEEP** | nhánh owner, giữ nguyên quyết định các phiên trước (§0.4). |

- Không nhánh agent, không PR mở → Pha B/C không có việc; sang Pha D.

## Kế hoạch Pha E (MODE=apply cuối phiên)

- 1 PR `chore(ledger): Phiên 58 close-out` (journal Phiên 58 + ledger 1 dòng;
  G3/G4/G6-exempt — journal/docs-only). Squash-merge → nhánh tự xoá; xác minh CI
  `main` xanh. Không DROP nào dự kiến.
- `remaining_branches` kỳ vọng: `main` + `fix/console-utf8-files-stage1` (KEEP).
