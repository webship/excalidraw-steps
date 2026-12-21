#!/usr/bin/env bash
# Builds the test site of the pack in a DDEV project: the whiteboard's official build, copied out of its official
# image and made self-contained (site/fetch-build.sh), served as plain files by the web container. The whiteboard has
# no server side, no database and no accounts: everything a person draws stays in their browser. The test suite's
# default site.
#
# Settings (environment):
#   PROJECT_NAME      the DDEV project (excalidrawsteps): the site is https://<PROJECT_NAME>.ddev.site
#   SITE_DIR          the project's folder (../excalidraw-site beside this repository)
#   MEMORY_LIMIT      the web container's memory cap (512m)
#   WHITEBOARD_IMAGE  the image the build comes from (excalidraw/excalidraw:latest)
#   COUNTS_ONLY       1: build nothing; print what the site serves (its files and a fingerprint of each), one per line
#                     (a run leaves them as they were)
#   GITHUB_ENV        on GitHub Actions: LAUNCH_URL is written there for the next steps
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PROJECT_NAME="${PROJECT_NAME:-excalidrawsteps}"
SITE_DIR="${SITE_DIR:-$REPO_DIR/../excalidraw-site}"
MEMORY_LIMIT="${MEMORY_LIMIT:-512m}"
SITE_URL="https://${PROJECT_NAME}.ddev.site"

mkdir -p "$SITE_DIR"
SITE_DIR="$(cd "$SITE_DIR" && pwd)"

if [ "${COUNTS_ONLY:-}" = "1" ]; then
  echo "files $(find "$SITE_DIR/public" -type f | wc -l)"
  (cd "$SITE_DIR/public" && sha256sum index.html manifest.webmanifest)
  echo "front page $(curl -fsk -o /dev/null -w '%{http_code}' "$SITE_URL/")"
  exit 0
fi

cd "$SITE_DIR"
if command -v ddev >/dev/null; then
  EXISTING="$(ddev describe "$PROJECT_NAME" -j </dev/null 2>/dev/null | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['approot'])" || true)"
  if [ -n "$EXISTING" ] && [ "$EXISTING" != "$SITE_DIR" ]; then
    echo "A DDEV project named $PROJECT_NAME already lives at $EXISTING. Choose another PROJECT_NAME, or delete that project first." >&2
    exit 1
  fi
fi

# The build, as plain files in the docroot.
"$REPO_DIR/site/fetch-build.sh" "$SITE_DIR/public"

# A project of plain files: no database, the docroot served by nginx.
ddev config --project-type=php --docroot=public --project-name="$PROJECT_NAME" --omit-containers=db \
  --webserver-type=nginx-fpm </dev/null

# A memory cap, so a build on a shared machine never takes more than its share.
cat > .ddev/docker-compose.memory.yaml <<YAMLEOF
services:
  web:
    mem_limit: ${MEMORY_LIMIT}
YAMLEOF

ddev start -y </dev/null

for i in $(seq 1 60); do
  if curl -fsk "$SITE_URL/" | grep -q 'id="root"'; then
    break
  fi
  [ "$i" = 60 ] && { echo "The whiteboard did not answer at $SITE_URL." >&2; ddev logs -s web </dev/null | tail -40 >&2; exit 1; }
  sleep 2
done

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
echo "Built the whiteboard at $SITE_URL"
