#!/usr/bin/env bash
# After unpacking a release: public/datasets must point at the shared volume
# (the next release dir starts empty, and datasets stay out of git).
set -eu
DEPLOY_PATH="${DEPLOY_PATH:-/opt/gtnh-app}"
for dir in "${DEPLOY_PATH}/releases"/*/; do
  mkdir -p "${dir}public"
  ln -sfn "${DEPLOY_PATH}/shared/datasets" "${dir}public/datasets"
done
