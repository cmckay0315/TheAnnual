#!/usr/bin/env bash
# Builds the pages as plain files in out/ for Firebase Hosting. The /api routes are moved aside for
# the build (they run on App Hosting) and put back afterwards.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
mv app/api "$tmp/api"
trap 'rm -rf app/api; mv "$tmp/api" app/api' EXIT
rm -rf out
STATIC_EXPORT=1 npx next build
