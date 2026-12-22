#!/usr/bin/env bash
# Phase gates from the build plan, section 9.4. Run before every phase sign-off:
#   npm run gates
# Automated here: gate 1 (scanner), gate 2 (banned CSS), gate 3 (tokens), plus a type check.
# Manual, recorded in the phase report: gate 4 silhouette, gate 5 squint, gate 6 swap, gate 7 fact check.
set -u
cd "$(dirname "$0")/.."

SCANNER=".claude/skills/avoid-ai-design/scripts/detect.mjs"
PINNED="2b7c71836b06cdf6b3d73265b56490c1b75ad5aa"
fail=0

step() { printf '\n== %s ==\n' "$1"; }

step "Build"
npm run build --silent || { echo "build failed"; exit 1; }

# The remaining checks only read files, so they run side by side; each one's output prints in order.
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT

types() { npx astro check; }

scan_source() {
  local bad=0 head
  if [ ! -f "$SCANNER" ]; then
    echo "Scanner missing. Install it at the pinned commit:"
    echo "  git clone https://github.com/funboy322/avoid-ai-design .claude/skills/avoid-ai-design"
    echo "  git -C .claude/skills/avoid-ai-design checkout $PINNED"
    return 1
  fi
  head="$(git -C .claude/skills/avoid-ai-design rev-parse HEAD 2>/dev/null)"
  if [ "$head" != "$PINNED" ]; then
    echo "Scanner is at $head, not the reviewed commit $PINNED. Re-scan it before trusting it."
    bad=1
  fi
  node "$SCANNER" src/ || bad=1
  return $bad
}

scan_built() {
  [ -f "$SCANNER" ] || return 1
  # the scanner skips a folder named dist, so the pages are passed one by one
  mapfile -t pages < <(find dist -name '*.html')
  node "$SCANNER" "${pages[@]}"
}

built() { node scripts/check-built.mjs; }

names=(types scan_source scan_built built)
titles=("Type check (astro check)" "Gate 1: avoid-ai-design scanner, source" "Gate 1: scanner, built pages (focus ring, shipped typefaces, reduced motion)" "Gates 2 and 3: banned CSS, token colours, two families")
pids=()
for n in "${names[@]}"; do
  "$n" >"$out/$n" 2>&1 &
  pids+=($!)
done
for i in "${!names[@]}"; do
  wait "${pids[$i]}"
  code=$?
  step "${titles[$i]}"
  cat "$out/${names[$i]}"
  [ "$code" -eq 0 ] || fail=1
done

step "Result"
if [ "$fail" -ne 0 ]; then
  echo "FAILED: fix the items above before signing off the phase."
  exit 1
fi
echo "Automated gates pass. Still to do by eye: silhouette, squint, swap and fact check (plan 9.4, gates 4 to 7)."
