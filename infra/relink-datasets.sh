#!/usr/bin/env bash
# After every release, public/datasets must point at the shared volume:
# the next release directory starts empty. Run by activate after unpacking.
set -eu
DEPLOY_PATH="${DEPLOY_PATH:-/opt/gtnh-app}"
for dir in "${DEPLOY_PATH}/releases"/*/; do
  mkdir -p "${dir}public"
  ln -sfn "${DEPLOY_PATH}/shared/datasets" "${dir}public/datasets"
done
