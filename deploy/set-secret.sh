#!/usr/bin/env bash
# Saves one key on the server without showing it on screen, then restarts the app.
# Usage: deploy/set-secret.sh FAL_KEY
# Also: GEMINI_API_KEY, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET
set -euo pipefail

NAME="${1:?Usage: deploy/set-secret.sh NAME}"
[[ "$NAME" =~ ^[A-Z][A-Z0-9_]*$ ]] || { echo "Bad name: $NAME"; exit 1; }
[ -f "$(dirname "$0")/.env.deploy" ] && . "$(dirname "$0")/.env.deploy"
HOST="${UCI_HOST:?Set UCI_HOST in deploy/.env.deploy (see deploy/env.deploy.example)}"
KEY="${UCI_SSH_KEY:?Set UCI_SSH_KEY in deploy/.env.deploy}"

read -rsp "Paste $NAME (hidden), then Enter: " VALUE
echo
[ -n "$VALUE" ] || { echo "Nothing entered"; exit 1; }
[[ "$VALUE" != *[[:space:]]* ]] || { echo "That has a space in it. Copy the key again."; exit 1; }

printf '%s' "$VALUE" | ssh -i "$KEY" -o BatchMode=yes "$HOST" "NAME=$NAME bash -c '
  set -euo pipefail
  umask 077
  cd /opt/uci
  value=\$(cat)
  grep -v \"^\$NAME=\" stack.conf > stack.conf.new || true
  printf \"%s=%s\n\" \"\$NAME\" \"\$value\" >> stack.conf.new
  mv stack.conf.new stack.conf
  docker compose --env-file stack.conf up -d --wait web worker
'"
echo "$NAME saved. The app has restarted."
