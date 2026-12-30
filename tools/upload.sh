#!/usr/bin/env bash
# Puja ./public al bucket R2 "misterio-ubeda" (fa servir l'API de Cloudflare; cal CLOUDFLARE_ACCOUNT_ID i accés a l'API)
set -euo pipefail
cd "$(dirname "$0")/../public"
ACC="${CLOUDFLARE_ACCOUNT_ID:?cal CLOUDFLARE_ACCOUNT_ID}"
AUTH=()
if [ -n "${CLOUDFLARE_API_TOKEN:-}" ]; then AUTH=(-H "Authorization: Bearer $CLOUDFLARE_API_TOKEN"); fi
find . -type f -printf '%P\n' | xargs -P 6 -I{} sh -c '
  f="$1"; shift
  out=$(curl -s -X PUT --data-binary @"$f" "$@" "https://api.cloudflare.com/client/v4/accounts/'"$ACC"'/r2/buckets/misterio-ubeda/objects/$f")
  case "$out" in *"\"success\":true"*) ;; *) echo "ERROR $f: $out" ;; esac
' _ {} "${AUTH[@]}"
echo "pujat"
