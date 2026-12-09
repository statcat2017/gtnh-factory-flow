#!/usr/bin/env bash
# Runs ON THE SERVER as gtnh (sudoers: /bin/systemctl only).
# activate <short-sha> [shared-file...]: unpack, relink current, restart.
set -eu
DEPLOY_PATH="${DEPLOY_PATH:-/opt/gtnh-app}"
sha="$1"
release="${DEPLOY_PATH}/releases/${sha}"
tar -xzf "${release}/release.tgz" -C "${release}"
# Shared files survive releases; the release dir gets symlinks if shared has any.
ln -sfn "${release}" "${DEPLOY_PATH}/current.tmp"
mv -T "${DEPLOY_PATH}/current.tmp" "${DEPLOY_PATH}/current"
bash ${DEPLOY_PATH}/shared/relink-datasets.sh
export DEPLOY_PATH
sudo /bin/systemctl restart gtnh-flow.service
# The release's own activate helper is kept for the rollback script.
printf '#!/usr/bin/env bash\nexec bash %s/infra-activate "$@"\n' "$release" > "/dev/null" 2>/dev/null || true
echo "activated ${sha}"
