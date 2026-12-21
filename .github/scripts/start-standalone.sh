#!/usr/bin/env bash
# The standalone way, without DDEV: the whiteboard's official image on the machine, serving the self-contained copy
# of its own build (site/fetch-build.sh, kept in site/build/), on 127.0.0.1 only, its memory capped.
#
#   .github/scripts/start-standalone.sh          start (or start again)
#   .github/scripts/start-standalone.sh stop     stop it
#
# Settings (environment):
#   APP_PORT          the port (18095)
#   CONTAINER_NAME    the container (whiteboard-steps)
#   MEMORY_LIMIT      its memory cap (256m)
#   WHITEBOARD_IMAGE  the image (excalidraw/excalidraw:latest)
#   GITHUB_ENV        on GitHub Actions: LAUNCH_URL is written there for the next steps
#
# Then: LAUNCH_URL=http://127.0.0.1:18095 npx cucumber-js
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
APP_PORT="${APP_PORT:-18095}"
NAME="${CONTAINER_NAME:-whiteboard-steps}"
MEMORY_LIMIT="${MEMORY_LIMIT:-256m}"
IMAGE="${WHITEBOARD_IMAGE:-excalidraw/excalidraw:latest}"
URL="http://127.0.0.1:${APP_PORT}"

docker rm -f "$NAME" >/dev/null 2>&1 || true
if [ "${1:-}" = "stop" ]; then
  echo "Stopped the whiteboard."
  exit 0
fi

"$REPO_DIR/site/fetch-build.sh" "$REPO_DIR/site/build"
docker run -d --name "$NAME" --memory "$MEMORY_LIMIT" --memory-swap "$MEMORY_LIMIT" \
  -p "127.0.0.1:${APP_PORT}:80" -v "$REPO_DIR/site/build:/usr/share/nginx/html:ro" "$IMAGE" </dev/null >/dev/null

for i in $(seq 1 60); do
  if curl -fs "$URL/" | grep -q 'id="root"'; then
    break
  fi
  [ "$i" = 60 ] && { echo "The whiteboard did not answer at $URL." >&2; docker logs "$NAME" 2>&1 | tail -40 >&2; exit 1; }
  sleep 1
done

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$URL" >> "$GITHUB_ENV"
fi
echo "The whiteboard is at $URL"
