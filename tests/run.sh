#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
for script in web/*.js windows/*.cjs; do
  if [[ -f "$script" ]]; then node --check "$script"; fi
done
echo 'PASS JavaScript and CommonJS syntax'
node tests/scene.test.js
scratch="$(mktemp -d "${TMPDIR:-/tmp}/crew-tests.XXXXXX")"
trap 'rm -rf "$scratch"' EXIT
swiftc -module-cache-path "$scratch/module-cache" native/Feed.swift tests/FeedTests/main.swift -o "$scratch/feed-tests"
"$scratch/feed-tests"
swiftc -module-cache-path "$scratch/module-cache" native/Feed.swift native/main.swift -o "$scratch/CodexCrew" -framework Cocoa -framework WebKit -framework ServiceManagement
echo 'PASS native app compilation'
