#!/usr/bin/env bash
# bench-firecracker.sh — GĐ4 mục 2 benchmark: microVM vs container.
#
# Measures cold_start_ms + rss_kb for both backends:
#   - minict (container): POST /v1/run backend=minict → time + VmRSS
#   - firecracker (microVM): POST /v1/run backend=firecracker → time + VmRSS
#     (KVM-gated: SKIP if no /dev/kvm or firecracker/vmlinux not fetched)
#
# Output: comparison table + JSON for docs/perf-baseline.md.
# Exit: 0 always (benchmark, not a gate).
#
# Usage: bash benchmarks/bench-firecracker.sh
# Env: N=5 (sample count), MINICTD_BIN, MINICT_BIN, ROOTFS
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"
MINICT="$REPO/sandbox/minict"
MINICTD="$REPO/minictd/bin/minictd"
MEXEC="$REPO/minictd/bin/minict-exec"
ROOTFS="$REPO/rootfs"
N="${N:-5}"

[[ -x "$MINICT" ]] || make -C "$REPO/sandbox" >/dev/null
[[ -x "$MINICTD" ]] || make -C "$REPO" minictd >/dev/null
[[ -d "$ROOTFS" ]] || bash "$REPO/sandbox/mkrootfs.sh" "$ROOTFS" >/dev/null

WORK="$(mktemp -d)"
STATE="$WORK/state"
TOKEN="bench-fc-$$"
PORT=$(( 17800 + RANDOM % 200 ))

cleanup() {
    kill "$DPID" 2>/dev/null || true
    rm -rf "$WORK"
}
trap cleanup EXIT

# Start daemon
mkdir -p "$STATE"
MINICTD_TOKEN="$TOKEN" "$MINICTD" \
    --listen "127.0.0.1:$PORT" --state-dir "$STATE" \
    --minict-bin "$MINICT" --minict-exec-bin "$MEXEC" \
    --base-rootfs "$ROOTFS" --webproxy "$REPO/tools/webproxy.py" \
    > "$WORK/daemon.log" 2>&1 &
DPID=$!
for _ in $(seq 1 50); do
    curl -s -m 1 -H "Authorization: Bearer $TOKEN" "http://127.0.0.1:$PORT/healthz" >/dev/null 2>&1 && break
    sleep 0.1
done

API="http://127.0.0.1:$PORT"
AUTH="Authorization: Bearer $TOKEN"

# --- measure function ---
# Args: name backend
measure() {
    local name="$1" backend="$2"
    local times="" rss_vals=""

    for i in $(seq 1 "$N"); do
        local inst="${name}-${i}"
        # Remove any leftover
        curl -s -m 5 -X POST -H "$AUTH" "$API/v1/sandboxes/$inst/remove" >/dev/null 2>&1 || true

        local t0 t1 ms
        t0=$(python3 -c "import time; print(time.monotonic_ns())")
        local code
        code=$(curl -s -m 30 -o /dev/null -w '%{http_code}' -X POST -H "$AUTH" -H "Content-Type: application/json" \
            -d "{\"name\":\"$inst\",\"image\":\"base\",\"backend\":\"$backend\",\"cmd\":[\"/bin/sh\",\"-c\",\"sleep 10\"]}" \
            "$API/v1/run")
        t1=$(python3 -c "import time; print(time.monotonic_ns())")
        ms=$(( (t1 - t0) / 1000000 ))

        if [[ "$code" != "200" ]]; then
            echo "    $backend run #$i: HTTP $code (skip)"
            continue
        fi

        # Get PID from inspect
        local pid
        pid=$(curl -s -m 5 -H "$AUTH" "$API/v1/sandboxes/$inst" | python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('State',{}).get('Pid',0))" 2>/dev/null || echo 0)
        local rss=0
        if [[ "$pid" -gt 0 ]]; then
            rss=$(awk '/VmRSS/{print $2}' /proc/$pid/status 2>/dev/null || echo 0)
        fi

        times="$times $ms"
        rss_vals="$rss_vals $rss"

        # Cleanup
        curl -s -m 5 -X POST -H "$AUTH" "$API/v1/sandboxes/$inst/stop" >/dev/null 2>&1 || true
        curl -s -m 5 -X POST -H "$AUTH" "$API/v1/sandboxes/$inst/remove" >/dev/null 2>&1 || true
        sleep 0.2
    done

    # Compute median
    local median_ms median_rss
    median_ms=$(echo "$times" | python3 -c "import sys,statistics; v=[int(x) for x in sys.stdin.read().split() if x]; print(f'{statistics.median(v):.1f}' if v else 'N/A')" 2>/dev/null || echo "N/A")
    median_rss=$(echo "$rss_vals" | python3 -c "import sys,statistics; v=[int(x) for x in sys.stdin.read().split() if x]; print(f'{statistics.median(v):.0f}' if v else 'N/A')" 2>/dev/null || echo "N/A")
    echo "$median_ms $median_rss"
}

echo "=== GĐ4 Benchmark: microVM vs container ($(date '+%F %T')) ==="
echo "N=$N samples per backend"
echo ""

# --- minict (container) ---
echo "Measuring minict (container)..."
MINICT_RESULT=$(measure "bench-ct" "minict")
MINICT_MS=$(echo "$MINICT_RESULT" | awk '{print $1}')
MINICT_RSS=$(echo "$MINICT_RESULT" | awk '{print $2}')
echo "  cold_start: ${MINICT_MS} ms | RSS: ${MINICT_RSS} kB"

# --- firecracker (microVM) ---
KVM_OK=0
[[ -r /dev/kvm ]] && KVM_OK=1
FC_BIN="$REPO/tools/bin/firecracker"
VMLINUX="$REPO/tools/bin/vmlinux"
[[ -x "$FC_BIN" ]] || KVM_OK=0
[[ -f "$VMLINUX" ]] || KVM_OK=0

FC_MS="SKIP"
FC_RSS="SKIP"
if [[ "$KVM_OK" -eq 1 ]]; then
    echo "Measuring firecracker (microVM, KVM available)..."
    FC_RESULT=$(measure "bench-fc" "firecracker" 2>/dev/null || echo "FAIL FAIL")
    FC_MS=$(echo "$FC_RESULT" | awk '{print $1}')
    FC_RSS=$(echo "$FC_RESULT" | awk '{print $2}')
    echo "  cold_start: ${FC_MS} ms | RSS: ${FC_RSS} kB"
else
    echo "Firecracker: SKIP (no /dev/kvm or binary/vmlinux not fetched)"
fi

echo ""
echo "=== Comparison ==="
printf '%-15s %15s %15s\n' "Backend" "cold_start_ms" "rss_kb"
printf '%-15s %15s %15s\n' "minict" "$MINICT_MS" "$MINICT_RSS"
printf '%-15s %15s %15s\n' "firecracker" "$FC_MS" "$FC_RSS"
echo ""
echo "JSON: {\"minict\": {\"cold_start_ms\": $MINICT_MS, \"rss_kb\": $MINICT_RSS}, \"firecracker\": {\"cold_start_ms\": $FC_MS, \"rss_kb\": $FC_RSS}}"
