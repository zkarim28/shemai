#!/bin/zsh
# Double-click me to open Shemai.
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v node >/dev/null; then
  echo "Shemai needs Node.js, which is free. Get the LTS version from https://nodejs.org,"
  echo "install it, then double-click this file again."
  open "https://nodejs.org/en/download"
  read -k 1 "?Press any key to close."
  exit 1
fi
node server/server.mjs --open
