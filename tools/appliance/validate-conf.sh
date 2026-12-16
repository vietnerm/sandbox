#!/usr/bin/env bash
# validate-conf.sh — fail-fast guard cho tools/appliance/mkosi.conf (issue #305).
#
# Bối cảnh: scaffold GĐ5 (Phiên 62, PR #301) nhập 3 schema/flag sai khiến job
# `appliance` (PR #302) sẽ fail lần đầu: Format=gpt_ext4 (không hợp lệ từ mkosi
# v20 trở lên), flag `-U` (không tồn tại — "unrecognized arguments: -U", kiểm
# thực trên v20.2 lẫn v28), section deprecation v25+ ([Host]→[Runtime],
# QemuKvm→KVM, Bootable/CacheDirectory đổi section). Script chặn tái phạm ở
# build-time: `make appliance` chạy nó trước `mkosi build`.
#
# Kiểm:
#   M1  mkosi.conf không chứa Format=gpt_ext4      (→ dùng `disk`)
#   M2  không invocation mkosi nào mang cờ -U (Makefile, tools/appliance/**,
#       docs/appliance.md, và TỪ 2026-12-16 cả .github/workflows/*.yml — hole
#       từng để `-U` lọt vào job appliance của PR #302; PR đó merge với G7
#       owner approval qua IM 2026-12-16 sau khi B4 fix đúng lỗi này)
#   M3  mkosi.conf không dùng section [Host] hay QemuKvm (deprecation v25+)
#   M4  mkosi.conf đủ key bắt buộc sau migrate (Format=disk, Bootable, KVM=yes,
#       console= trên KernelCommandLine — v24 đã bỏ console mặc định)
#   --self-test  negative controls: sample sai phải bị bắt toàn bộ
#
# Usage: bash tools/appliance/validate-conf.sh [--self-test]
set -uo pipefail
FAIL=0

bad() { echo "FAIL $1: $2"; FAIL=1; }

run_checks() { # <repo-root>
    local root="$1" conf="$1/tools/appliance/mkosi.conf" f
    if [[ ! -f "$conf" ]]; then
        bad M0 "no mkosi.conf under $root/tools/appliance"
        return
    fi

    # M1 — format hợp lệ (v20+ chỉ nhận `disk`)
    grep -qE '^[[:space:]]*Format=gpt_ext4\b' "$conf" && \
        bad M1 "Format=gpt_ext4 không hợp lệ trên mkosi >= v20 — dùng Format=disk"

    # M2 — flag -U không tồn tại trong mkosi (v20.2 và v28 đều vậy).
    # Regex chặt: chỉ bắt invocation thật `mkosi [-f ...] -U ...`, không bắt
    # câu văn chứa cả từ "mkosi" và "-U" ở hai đầu dòng.
    for f in "$root/Makefile" "$root/docs/appliance.md" \
             "$root"/.github/workflows/*.yml \
             "$root"/tools/appliance/*.md "$root"/tools/appliance/*.sh \
             "$conf"; do
        [[ -f "$f" ]] || continue
        # bỏ qua chính script này: source của nó chứa sample âm tính cho
        # --self-test (dòng printf), không phải config thật
        [[ "$(readlink -f "$f")" == "$(readlink -f "${BASH_SOURCE[0]}")" ]] && continue
        if grep -nE 'mkosi[[:space:]]+(-[A-Za-z][[:space:]]+)*-U([[:space:]]|$)' "$f" >/dev/null; then
            bad M2 "cờ -U không tồn tại trong mkosi — '$(basename "$f")' dòng \
$(grep -nE 'mkosi[[:space:]]+(-[A-Za-z][[:space:]]+)*-U([[:space:]]|$)' "$f" | head -1 | cut -d: -f1): dùng 'mkosi build'/'mkosi qemu'"
        fi
    done

    # M3 — deprecation schema v25+
    grep -qE '^[[:space:]]*\[Host\]' "$conf" && \
        bad M3 "[Host] đổi tên thành [Runtime] từ mkosi v25"
    grep -qE '^[[:space:]]*QemuKvm=' "$conf" && \
        bad M3 "QemuKvm= deprecated — dùng KVM= trong [Runtime]"

    # M4 — key bắt buộc sau migrate
    grep -qE '^[[:space:]]*Format=disk' "$conf" || \
        bad M4 "mkosi.conf thiếu Format=disk"
    grep -qE '^[[:space:]]*Bootable=' "$conf" || \
        bad M4 "mkosi.conf thiếu Bootable= (nay thuộc [Content])"
    grep -qE '^[[:space:]]*KVM=yes' "$conf" || \
        bad M4 "mkosi.conf thiếu KVM=yes trong [Runtime]"
    grep -qE '^[[:space:]]*console=' "$conf" || \
        bad M4 "mkosi.conf thiếu console= trên KernelCommandLine (v24 đã bỏ console mặc định)"
}

if [[ "${1:-}" == "--self-test" ]]; then
    # Negative controls trên sample trong tempdir — không đụng repo thật.
    t="$(mktemp -d)"
    mkdir -p "$t/tools/appliance" "$t/.github/workflows"
    printf '[Output]\nFormat=gpt_ext4\nBootable=yes\n\n[Host]\nQemuKvm=yes\n' \
        > "$t/tools/appliance/mkosi.conf"
    printf 'appliance:\n\tcd tools/appliance && mkosi -U build\n' > "$t/Makefile"
    printf '      - run: cd tools/appliance && mkosi -U build\n' \
        > "$t/.github/workflows/ci.yml"
    out="$(run_checks "$t" 2>&1)"
    grep -q "FAIL M1" <<<"$out" || { echo "self-test: M1 missed gpt_ext4"; FAIL=1; }
    grep -q "FAIL M2" <<<"$out" || { echo "self-test: M2 missed -U"; FAIL=1; }
    grep -q "ci.yml" <<<"$out" || { echo "self-test: M2 missed workflow YAML scan"; FAIL=1; }
    grep -q "FAIL M3" <<<"$out" || { echo "self-test: M3 missed QemuKvm/[Host]"; FAIL=1; }
    grep -q "FAIL M4" <<<"$out" || { echo "self-test: M4 missing-key check missed"; FAIL=1; }
    rm -rf "$t"
    if [[ $FAIL -eq 0 ]]; then
        echo "validate-conf self-test: PASS (5 negative controls caught)"
    else
        echo "validate-conf self-test: FAIL"
    fi
    exit "$FAIL"
fi

run_checks "$(cd "$(dirname "$0")/../.." && pwd)"
if [[ $FAIL -eq 0 ]]; then
    echo "validate-conf: PASS"
else
    echo "validate-conf: FAIL"
fi
exit "$FAIL"
