#!/usr/bin/env bash
# minict-health — appliance health check (GĐ5 DoD 2, roadmap mục (c)).
# 5 checks: kernel >= 6.1, pasta binary, cgroup v2 unified + delegated
# subtree writable, minictd /healthz 200 over the unix socket (token auth,
# same as the console per D-series audit), console static served from --ui-dir.
#
# Exit != 0 → minict-health.service (user unit) fails → visible via
# `systemctl --user status minict-health` / journald. Runs at boot
# (OnBootSec=1min, after minictd.service) and every 5 min via timer.
set -uo pipefail

fail=0
pass() { printf 'MINICT-HEALTH: PASS %s\n' "$1"; }
failc() { printf 'MINICT-HEALTH: FAIL %s (%s)\n' "$1" "${2:-}"; fail=$((fail+1)); }

# ---- 1) kernel >= 6.1 (manifest §5) --------------------------------------
kmaj=$(uname -r | cut -d- -f1 | cut -d. -f1)
kmin=$(uname -r | cut -d- -f1 | cut -d. -f2)
if [ "${kmaj:-0}" -gt 6 ] || { [ "${kmaj:-0}" -eq 6 ] && [ "${kmin:-0}" -ge 1 ]; }; then
    pass "kernel >= 6.1 ($(uname -r))"
else
    failc "kernel >= 6.1" "$(uname -r)"
fi

# ---- 2) pasta available (§5 user-space networking) ------------------------
if command -v pasta >/dev/null 2>&1; then
    pass "pasta present ($(pasta --version 2>/dev/null | head -1))"
else
    failc "pasta binary" "not on PATH"
fi

# ---- 3) cgroups v2 unified + delegated subtree writable ------------------
cgfs=$(stat -fc %T /sys/fs/cgroup 2>/dev/null || echo unknown)
sub="/sys/fs/cgroup/user.slice/user-$(id -u).slice"
if [ "$cgfs" = "cgroup2fs" ] && [ -d "$sub" ] && [ -w "$sub" ]; then
    pass "cgroup v2 unified + delegated subtree writable ($sub)"
else
    failc "cgroup v2 delegation" "fs=$cgfs sub=$sub writable=$([ -w "$sub" ] && echo yes || echo no)"
fi

# ---- 4) minictd /healthz 200 via unix socket (token auth) ----------------
# Retry a few times: at boot the timer may fire right after minictd.service
# reached "active" (Type=simple) before the listener accepted its first call.
sock="$HOME/.local/state/minictd/minictd.sock"
tok="$HOME/.config/minictd/token"
code=000
for _ in 1 2 3; do
    code=$(curl -fsS -o /dev/null -w '%{http_code}' --max-time 5 \
        --unix-socket "$sock" -H "Authorization: Bearer $(cat "$tok" 2>/dev/null)" \
        http://localhost/healthz 2>/dev/null || echo 000)
    [ "$code" = "200" ] && break
    sleep 2
done
if [ "$code" = "200" ]; then
    pass "minictd /healthz 200 (unix socket)"
else
    failc "minictd /healthz" "code=$code sock=$sock"
fi

# ---- 5) console static served from --ui-dir ------------------------------
if [ -f "$HOME/console/index.html" ]; then
    pass "console static present"
else
    failc "console static" "$HOME/console/index.html missing"
fi

if [ "$fail" -eq 0 ]; then
    printf 'MINICT-HEALTH: PASS all 5 checks\n'
    exit 0
fi
printf 'MINICT-HEALTH: FAIL (%d check(s) failed)\n' "$fail"
exit 1
