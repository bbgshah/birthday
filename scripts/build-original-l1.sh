#!/usr/bin/env bash
set -euo pipefail

# Last revision where the original birthday room lived in src/room.ts.
revision=8ef8a82c819cb70af67937f2a1d2abe121374c8d
repo=$(git rev-parse --show-toplevel)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

git archive "$revision" | tar -x -C "$work"
mv "$work/src/room.ts" "$work/src/legacy-room.ts"
cp "$repo/legacy/legacy-room.ts" "$work/src/legacy-room.ts"
sed -i "s|import('./room')|import('./legacy-room')|" "$work/src/main.ts"
cp "$repo/scripts/original-l1-entry.ts.txt" "$work/src/archive-entry.ts"
sed -i ':a;N;$!ba;s|<script data-goatcounter=[^<]*</script>||;s|/src/main.ts|/src/archive-entry.ts|' "$work/index.html"

(
  cd "$work"
  npm ci --no-audit --no-fund
  npm run build -- --base=./
)
mkdir -p "$repo/dist/original-l1"
cp -R "$work/dist/." "$repo/dist/original-l1/"
