#!/usr/bin/env bash
# Rollback (ADR 0010): list releases, relink the named one (default the newest
# that is not current), restart. Demonstrated once after the second deploy.
set -eu
DEPLOY_PATH="${DEPLOY_PATH:-/opt/gtnh-app}"
ls -1 "${DEPLOY_PATH}/releases" | sed 's/^/available: /'
target="${1:-}"
if [ -z "$target" ]; then
  current="$(readlink "${DEPLOY_PATH}/current" | xargs basename)"
  target="$(ls -1 "${DEPLOY_PATH}/releases" | grep -v "${current}" | tail -1)"
fi
test -d "${DEPLOY_PATH}/releases/${target}"
ln -sfn "${DEPLOY_PATH}/releases/${target}" "${DEPLOY_PATH}/current.tmp"
mv -T "${DEPLOY_PATH}/current.tmp" "${DEPLOY_PATH}/current"
sudo /bin/systemctl restart gtnh-flow.service
echo "rolled back to ${target}"
