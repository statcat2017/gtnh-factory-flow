#!/usr/bin/env bash
# Server-side helper the CI calls after relinking: restart the unit.
set -eu
sudo /bin/systemctl restart gtnh-flow.service
