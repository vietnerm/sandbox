#!/usr/bin/env bash
# appliance-update — minimal control-plane updater (GĐ5 DoD 2, roadmap mục (d)).
#
# Usage: appliance-update URL SHA256
#   URL    https://... bundle .tar.zst containing: minict, minictd,
#          minict-exec (optional), console/ (static export)
#   SHA256 sha256 of the bundle — fail-closed before any swap
#          (same pin-and-verify pattern as tools/fetch-*.sh, D37/D46).
#
# A/B swap: current binaries + console kept as .prev until health passes;
# rollback restores them when the health check fails after restart.
# No update framework (D74: không phát minh lại) — one script, stdlib tools.
set -euo pipefail

usage() { echo "usage: appliance-update URL SHA256" >&2; exit 2; }
[[ $# -eq 2 ]] || usage
url="$1"
want="$2"

BIN="$HOME/.local/bin"
CONSOLE="$HOME/console"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

# ---- download + verify (fail-closed) --------------------------------------
curl -fsS --max-time 120 -o "$tmp/bundle.tar.zst" "$url"
echo "$want  $tmp/bundle.tar.zst" | sha256sum -c - >/dev/null || {
    echo "appliance-update: sha256 mismatch — abort (nothing touched)" >&2
    exit 1
}
tar -C "$tmp" -xf "$tmp/bundle.tar.zst"

# sanity: bundle must contain the daemon + console entry point
[[ -f "$tmp/minictd" && -f "$tmp/console/index.html" ]] || {
    echo "appliance-update: bundle incomplete (need minictd + console/index.html)" >&2
    exit 1
}

# ---- backup current -------------------------------------------------------
mkdir -p "$tmp/prev"
for b in minict minictd minict-exec; do
    [[ -f "$BIN/$b" ]] && cp "$BIN/$b" "$tmp/prev/$b"
done
[[ -d "$CONSOLE" ]] && cp -r "$CONSOLE/." "$tmp/prev/console/"

# ---- swap ------------------------------------------------------------------
for b in minict minictd minict-exec; do
    [[ -f "$tmp/$b" ]] && install -m 0755 "$tmp/$b" "$BIN/$b"
done
rm -rf "$CONSOLE.new"
cp -r "$tmp/console" "$CONSOLE.new"
[[ -d "$CONSOLE" ]] && mv "$CONSOLE" "$CONSOLE.prev"
mv "$CONSOLE.new" "$CONSOLE"

# ---- restart + health gate (rollback on fail) -----------------------------
systemctl --user restart minictd.service
sleep 2
if "$BIN/minict-health" >/dev/null 2>&1; then
    echo "appliance-update: updated + health PASS"
    rm -rf "$CONSOLE.prev"
else
    echo "appliance-update: health FAILED after update — rolling back" >&2
    for b in minict minictd minict-exec; do
        [[ -f "$tmp/prev/$b" ]] && install -m 0755 "$tmp/prev/$b" "$BIN/$b"
    done
    rm -rf "$CONSOLE"
    mv "$CONSOLE.prev" "$CONSOLE"
    systemctl --user restart minictd.service
    "$BIN/minict-health" || true
    exit 1
fi
