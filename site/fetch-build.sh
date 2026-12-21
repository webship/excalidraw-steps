#!/usr/bin/env bash
# Copies the whiteboard's official build out of its official image into a folder, then makes it self-contained
# (site/localize-build.js): the fonts from the site itself, no page-view counter. The folder is then served as plain
# files, by any web server.
#
#   site/fetch-build.sh <folder>
#
# Settings (environment):
#   WHITEBOARD_IMAGE  the image to copy the build from (excalidraw/excalidraw:latest, the one the project publishes)
#   PULL_TRIES        how many times a failed pull is tried (5: on a slow network a layer may time out)
#
# Needs: docker (or a docker-compatible CLI) and Node.js.
set -euo pipefail

SITE_SCRIPTS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST="${1:?Give the folder to copy the build into.}"
IMAGE="${WHITEBOARD_IMAGE:-excalidraw/excalidraw:latest}"
TRIES="${PULL_TRIES:-5}"

if ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
  for i in $(seq 1 "$TRIES"); do
    if docker pull "$IMAGE" </dev/null; then break; fi
    [ "$i" = "$TRIES" ] && { echo "Could not pull $IMAGE." >&2; exit 1; }
    echo "The pull of $IMAGE failed; trying again ($((i + 1)) of $TRIES)." >&2
  done
fi

CID="$(docker create "$IMAGE")"
trap 'docker rm -f "$CID" >/dev/null 2>&1 || true' EXIT
rm -rf "$DEST.tmp"
mkdir -p "$(dirname "$DEST")"
docker cp "$CID:/usr/share/nginx/html" "$DEST.tmp" >/dev/null
rm -rf "$DEST"
mv "$DEST.tmp" "$DEST"
chmod -R a+rX "$DEST"
node "$SITE_SCRIPTS/localize-build.js" "$DEST"
echo "The whiteboard's build of $IMAGE ($(docker image inspect "$IMAGE" --format '{{index .RepoDigests 0}}' 2>/dev/null || echo "$IMAGE")) is in $DEST."
