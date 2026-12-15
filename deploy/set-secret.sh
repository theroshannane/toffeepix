#!/usr/bin/env bash
# Saves keys on the server without showing them, then restarts the app once.
# Works from any folder. In a terminal it asks with a hidden prompt; elsewhere (for example the
# Claude app's ! prompt) it opens a macOS box with hidden typing.
#
# Usage: deploy/set-secret.sh NAME [NAME ...]
#   e.g. ~/Downloads/uci/deploy/set-secret.sh GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET GITHUB_CLIENT_ID GITHUB_CLIENT_SECRET
# Names: FAL_KEY, GEMINI_API_KEY, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET,
#        GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET,
#        APPLE_CLIENT_ID, APPLE_TEAM_ID, APPLE_KEY_ID
# A key file instead of a paste: deploy/set-secret.sh APPLE_PRIVATE_KEY ~/Downloads/AuthKey_ABC123.p8
set -euo pipefail

[ $# -ge 1 ] || { echo "Usage: deploy/set-secret.sh NAME [NAME ...]"; exit 1; }
# Follows a link to this script, so a shortcut in another folder finds deploy/.env.deploy too.
SELF="$0"; [ -L "$SELF" ] && SELF="$(readlink "$SELF")"
HERE="$(cd "$(dirname "$SELF")" && pwd)"
[ -f "$HERE/.env.deploy" ] && . "$HERE/.env.deploy"
HOST="${UCI_HOST:?Set UCI_HOST in deploy/.env.deploy (see deploy/env.deploy.example)}"
KEY="${UCI_SSH_KEY:?Set UCI_SSH_KEY in deploy/.env.deploy}"

# Prints the value, or fails if the person cancels. IDs are shown as typed; secrets stay hidden.
ask() {
  local name="$1" note="${2:-}" value hide=" with hidden answer"
  [[ "$name" == *_ID ]] && hide=""
  if [ -t 0 ]; then
    [ -n "$note" ] && echo "$note" >&2
    read -rsp "Paste $name (hidden), then Enter: " value
    echo >&2
  elif command -v osascript >/dev/null; then
    value=$(osascript -e "activate" -e "with timeout of 1800 seconds" \
      -e "text returned of (display dialog \"${note}Paste $name\" default answer \"\"$hide with title \"ToffeePix: save a key\")" \
      -e "end timeout") || return 1
  else
    echo "Run this in a terminal so it can ask for $name." >&2
    return 1
  fi
  printf '%s' "$value"
}

PAYLOAD=""
if [ $# -eq 2 ] && [ -f "$2" ]; then
  [[ "$1" =~ ^[A-Z][A-Z0-9_]*$ ]] || { echo "Bad name: $1"; exit 1; }
  # Only the base64 body of a key file is kept: no header lines, no line breaks. The app puts the rest back.
  PAYLOAD="$1=$(grep -v -- "-----" "$2" | tr -d '\r\n ')"$'\n'
else
  for NAME in "$@"; do
    [[ "$NAME" =~ ^[A-Z][A-Z0-9_]*$ ]] || { echo "Bad name: $NAME"; exit 1; }
    NOTE=""
    for _ in 1 2 3; do
      VALUE=$(ask "$NAME" "$NOTE") || { echo "Cancelled. Nothing was saved."; exit 1; }
      VALUE="${VALUE#"${VALUE%%[![:space:]]*}"}"
      VALUE="${VALUE%"${VALUE##*[![:space:]]}"}"
      [ -n "$VALUE" ] && break
      NOTE="That was empty. Click in the box, press Cmd+V, then OK. "
    done
    [ -n "$VALUE" ] || { echo "Nothing entered for $NAME. Nothing was saved."; exit 1; }
    [[ "$VALUE" != *[[:space:]]* ]] || { echo "$NAME has a space in it. Copy it again. Nothing was saved."; exit 1; }
    PAYLOAD+="$NAME=$VALUE"$'\n'
  done
fi

# On the server: replace each NAME= line in stack.conf, then restart once.
REMOTE='set -euo pipefail
umask 077
cd "${UCI_DIR:-/opt/uci}"
cp stack.conf stack.conf.new
while IFS= read -r line; do
  [ -n "$line" ] || continue
  name=${line%%=*}
  grep -v "^$name=" stack.conf.new > stack.conf.tmp || true
  printf "%s\n" "$line" >> stack.conf.tmp
  mv stack.conf.tmp stack.conf.new
done
mv stack.conf.new stack.conf
${UCI_RESTART:-docker compose --env-file stack.conf up -d --wait web worker}'

if [ -n "${UCI_LOCAL_TEST_DIR:-}" ]; then
  printf '%s' "$PAYLOAD" | UCI_DIR="$UCI_LOCAL_TEST_DIR" UCI_RESTART=true bash -c "$REMOTE"
else
  printf '%s' "$PAYLOAD" | ssh -i "$KEY" -o BatchMode=yes "$HOST" "bash -c $(printf '%q' "$REMOTE")"
fi
echo "Saved: $(printf '%s' "$PAYLOAD" | cut -d= -f1 | tr '\n' ' ')- the app has restarted."
