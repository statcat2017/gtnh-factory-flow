#!/usr/bin/env bash
# Runs ON THE SERVER as gtnh (sudoers: /bin/systemctl only).
# activate <short-sha> [shared-file...]: unpack, relink current, restart.
set -eu
DEPLOY_PATH="${DEPLOY_PATH:-/opt/gtnh-app}"
sha="$1"
release="${DEPLOY_PATH}/releases/${sha}"
tar -xzf "${release}/release.tgz" -C "${release}"
# The archive is only needed to unpack this release; rollback runs the unpacked tree.
rm -f "${release}/release.tgz"
# Shared files survive releases; the release dir gets symlinks if shared has any.
ln -sfn "${release}" "${DEPLOY_PATH}/current.tmp"
mv -T "${DEPLOY_PATH}/current.tmp" "${DEPLOY_PATH}/current"
bash ${DEPLOY_PATH}/shared/relink-datasets.sh
export DEPLOY_PATH
sudo /bin/systemctl restart gtnh-flow.service
# Keep the newest three releases: current, the rollback target and one spare.
current="$(readlink -f "${DEPLOY_PATH}/current")"
mapfile -t releases < <(
  find "${DEPLOY_PATH}/releases" -mindepth 1 -maxdepth 1 -type d \
    -printf '%T@ %f\n' | sort -rn | cut -d' ' -f2-
)
for ((i = 3; i < ${#releases[@]}; i++)); do
  old="${DEPLOY_PATH}/releases/${releases[i]}"
  [ "$old" = "$current" ] && continue
  rm -rf -- "$old"
done
# The release's own activate helper is kept for the rollback script.
printf '#!/usr/bin/env bash\nexec bash %s/infra-activate "$@"\n' "$release" > "/dev/null" 2>/dev/null || true
echo "activated ${sha}"
