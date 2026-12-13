# Deploys and rollback (runbook)

Deploy happens only by CI, from `main`, on push and on dispatch
(`.github/workflows/deploy-site.yml`). Nothing deploys by hand (ADR 0010).

## Layout
- `/opt/gtnh-app/releases/<short-sha>/` — a standalone Next build, immutable.
- `/opt/gtnh-app/current` — symlink to the live release.
- `/opt/gtnh-app/shared/env` — the unit's secrets (see `env.example`).
- `gtnh-flow.service` — our unit; owns the process, restarts itself.

## First-time provisioning (done once, recorded here)
1. Create the `gtnh` user and `/opt/gtnh-app` layout; `sudoers.d/gtnh` grants
   only `/bin/systemctl` and `/usr/sbin/ufw`.
2. As `gtnh`, run `infra/server-setup.sh`'s steps it cannot (unit install +
   Caddy site block append) — the script itself is run by root once.
3. Repo secrets: `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`.

## Deploy
`git push main` (CI-green merge) → build → release dir → restart. Each deploy
deletes its `release.tgz` and keeps the newest three releases. Verify:
`curl https://gtnh.statcat.co.uk/api/version` matches `src/lib/version.ts`
and the dataset manifest answers (AGENTS: after deploy, check /api/version).

## Rollback
From the CI runner or the box (as gtnh):
`bash infra/rollback.sh <short-sha>` — relinks and restarts. Without an
argument it picks the newest release that is not current.

## Access
Current operators: Ben (statcat2017). The second operator is a launch gate
(ADR 0010, ticket 13): the deploy rehearsal must be walked by someone else
using only this runbook.

## Budget
Hetzner VPS shares existing capacity (no new cost). Blob store (R2) is
pennies at this scale. Target stays ≤ ~$25/month (ticket 13 tracks actuals).
