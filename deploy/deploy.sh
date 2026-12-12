#!/usr/bin/env bash
# Builds the working tree on the server and restarts the app. Secrets are made on the
# server the first time and never leave it. Deletes nothing; the last image stays as
# uci-app:previous. Usage: deploy/deploy.sh
set -euo pipefail

[ -f "$(dirname "$0")/.env.deploy" ] && . "$(dirname "$0")/.env.deploy"
HOST="${UCI_HOST:?Set UCI_HOST in deploy/.env.deploy (see deploy/env.deploy.example)}"
KEY="${UCI_SSH_KEY:?Set UCI_SSH_KEY in deploy/.env.deploy}"
APP_HOST="${APP_HOST:?Set APP_HOST in deploy/.env.deploy}"
NEEDED_GB=15
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# A stalled connection ends by itself. If uploads stall, try the server's IPv6 address as UCI_HOST.
SSH=(ssh -i "$KEY" -o BatchMode=yes -o ServerAliveInterval=10 -o ServerAliveCountMax=6 "$HOST")

echo "Checking the server"
"${SSH[@]}" "APP_HOST='$APP_HOST' NEEDED_GB=$NEEDED_GB ADMIN_EMAILS='${ADMIN_EMAILS:-}' bash -s" <<'REMOTE'
set -euo pipefail
free=$(df --output=avail -BG / | tail -1 | tr -dc 0-9)
[ "$free" -ge "$NEEDED_GB" ] || { echo "Only ${free} GB free on the server. Stopping."; exit 1; }
install -d -m 700 /opt/uci /opt/uci/backups
install -d -m 700 -o 1000 -g 1000 /opt/uci/assets
conf=/opt/uci/stack.conf
if [ ! -f "$conf" ]; then
  umask 077
  {
    echo "APP_HOST=$APP_HOST"
    echo "DB_PASSWORD=$(openssl rand -hex 24)"
    echo "APP_SECRET=$(openssl rand -hex 32)"
    echo "REPORT_TOKEN=$(openssl rand -hex 24)"
    echo "# Guests join with INVITE_CODE. The people in ADMIN_EMAILS join with OWNER_CODE."
    echo "INVITE_CODE=$(openssl rand -hex 6)"
    echo "OWNER_CODE=$(openssl rand -hex 8)"
    echo "ADMIN_EMAILS=$ADMIN_EMAILS"
    echo "# Sample pictures until a provider key is set (deploy/set-secret.sh FAL_KEY)."
    echo "SANDBOX=1"
    echo "MIN_FREE_GB=12"
    echo "ASSET_CAP_GB=8"
  } > "$conf"
  echo "Created $conf with fresh secrets"
fi
docker image inspect uci-app >/dev/null 2>&1 && docker tag uci-app uci-app:previous || true
REMOTE

echo "Building"
COPYFILE_DISABLE=1 tar -C "$ROOT" -czf - \
  --exclude=./node_modules --exclude=./.next --exclude=./dist --exclude=./.data --exclude=./coverage --exclude=./.git --exclude='.env*' . \
  | "${SSH[@]}" 'docker build -q -t uci-app -f deploy/Dockerfile -'

echo "Starting"
"${SSH[@]}" 'cat > /opt/uci/compose.yml' < "$ROOT/deploy/compose.yml"
"${SSH[@]}" 'cd /opt/uci && docker compose --env-file stack.conf up -d --wait --wait-timeout 180 && docker compose --env-file stack.conf ps --format "table {{.Service}}\t{{.Status}}"'
echo "Live at https://$APP_HOST"
