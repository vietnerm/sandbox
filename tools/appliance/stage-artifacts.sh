#!/usr/bin/env bash
# stage-artifacts.sh — copy build artifacts into the mkosi SOURCE DIR so the
# postinst script can see them inside the mkosi sandbox (issue #305 follow-up).
#
# Why: mkosi >= v25 runs scripts in a sandbox that mounts ONLY the source dir
# (the directory containing mkosi.conf = tools/appliance/) at /work/src
# ($SRCDIR) and replaces script paths with /work/postinst — the repo root is
# NOT reachable (mkosi v27.1 __init__.py run_postinst_scripts, verified in CI
# round 4). bin/minict, minictd binaries, the console export and the unit
# template must therefore be staged next to mkosi.conf before `mkosi build`.
# Legacy mkosi (<= v24) executed scripts in place inside the repo tree; the
# postinst falls back to repo-relative paths when $SRCDIR is unset — staging
# is harmless there (unused).
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
stage="$root/tools/appliance/stage"

test -f "$root/sandbox/minict"      || { echo "stage: missing sandbox/minict — run make build first"; exit 1; }
test -f "$root/minictd/bin/minictd" || { echo "stage: missing minictd/bin/minictd — run make -C minictd first"; exit 1; }
test -f "$root/console/out/index.html" || { echo "stage: missing console/out — run make console first"; exit 1; }

rm -rf "$stage"
mkdir -p "$stage/bin" "$stage/console"
cp "$root/sandbox/minict" "$stage/bin/"
cp "$root/minictd/bin/minictd" "$stage/bin/"
if [[ -f "$root/minictd/bin/minict-exec" ]]; then
    cp "$root/minictd/bin/minict-exec" "$stage/bin/"
fi
cp -r "$root/console/out/." "$stage/console/"
cp "$root/minictd/deploy/minictd.service.in" "$stage/"

echo "stage-artifacts: $(find "$stage" -type f | wc -l) files staged under tools/appliance/stage"
