#!/bin/bash
set -euo pipefail
test -s dist/index.html
node --check ops/aws/service.mjs
# Package compiled assets and only the runtime dependency graph of the Worker.
work=$(mktemp -d)
trap 'rm -f "$work/ops/aws/service.mjs"; rmdir "$work/ops/aws" "$work/ops" "$work"' EXIT
node_modules/.bin/esbuild ops/aws/service.mjs --bundle --platform=node --format=esm --target=node24 --outfile="$work/ops/aws/service.mjs"
node --check "$work/ops/aws/service.mjs"
test -z "$(find dist server/migrations -type l -print -quit)"
tar -czf moonlight.tgz dist server/migrations/*.sql -C "$work" ops/aws/service.mjs
