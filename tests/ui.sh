#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
scratch="$(mktemp -d "${TMPDIR:-/tmp}/crew-ui.XXXXXX")"
trap 'rm -rf "$scratch"' EXIT
swiftc -module-cache-path "$scratch/cache" tests/ui.swift -o "$scratch/ui" -framework Cocoa -framework WebKit
"$scratch/ui"
"$scratch/ui" --live
