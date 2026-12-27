#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [[ "$(uname -m)" != "aarch64" ]]; then
  echo "This setup needs a 64-bit ARM operating system. Check uname -m."
  exit 1
fi
for cmd in docker openssl; do
  command -v "$cmd" >/dev/null || { echo "Missing $cmd. Install it before continuing."; exit 1; }
done
docker compose version >/dev/null 2>&1 || { echo "Docker Compose is missing."; exit 1; }
docker info >/dev/null 2>&1 || { echo "Docker is unavailable. Check that it is running and your user can access it."; exit 1; }

umask 077
config_dir="$HOME/.config/the-eye"
mkdir -p "$config_dir"
chmod 700 "$config_dir"
export VOGUE_ENV_FILE="$config_dir/vogue-browser.env"
if [[ ! -e "$VOGUE_ENV_FILE" ]]; then
  token="$(openssl rand -hex 32)"
  ( set -o noclobber; printf 'VOGUE_GALLERY_SERVICE_TOKEN=%s\n' "$token" > "$VOGUE_ENV_FILE" )
  unset token
  echo "Created a private service password in $VOGUE_ENV_FILE"
else
  grep -q '^VOGUE_GALLERY_SERVICE_TOKEN=.\{24,\}$' "$VOGUE_ENV_FILE" ||
    { echo "The existing password file is invalid. Check it privately."; exit 1; }
  echo "Keeping the existing service password."
fi
chmod 600 "$VOGUE_ENV_FILE"
docker compose -f compose.pi.yml up -d --build
echo "Checking whether Chromium can start..."
ready=0
for attempt in {1..8}; do
  if docker compose -f compose.pi.yml exec -T browser node -e \
    "fetch('http://127.0.0.1:8080/health',{headers:{authorization:'Bearer '+process.env.VOGUE_GALLERY_SERVICE_TOKEN},signal:AbortSignal.timeout(20000)}).then(r=>{if(!r.ok)process.exitCode=1}).catch(()=>{process.exitCode=1})" 2>/dev/null; then
    ready=1
    break
  fi
  sleep 3
done
if [[ "$ready" != 1 ]]; then
  echo "Browser health check failed. Check docker compose -f compose.pi.yml logs."
  exit 1
fi
echo "Browser is ready locally."
echo "Next, connect a Cloudflare Tunnel to http://127.0.0.1:8080."
echo "See PI-SETUP.md for the two settings to add to The Eye."
