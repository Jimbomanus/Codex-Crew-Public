#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
scratch="$(mktemp -d "${TMPDIR:-/tmp}/crew-shell.XXXXXX")"
trap 'rm -rf "$scratch"' EXIT
mkdir -p "$scratch/sessions"
swiftc -D CREW_CHECK -module-cache-path "$scratch/cache" native/*.swift tests/OverlayCheck.swift -o "$scratch/check"
CODEX_HOME="$scratch" "$scratch/check"
