#!/usr/bin/env bash
# ONE-TIME provisioning, run by an interactive sudo session on the server
# (runbook). Everything after this is CI; the gtnh user needs nothing else.
set -eu
install -m 644 infra/gtnh-flow.service /etc/systemd/system/gtnh-flow.service
grep -q "gtnh.statcat.co.uk" /etc/caddy/Caddyfile || cat infra/caddy-site.caddy >> /etc/caddy/Caddyfile
systemctl daemon-reload
systemctl enable --now gtnh-flow.service 2>/dev/null || systemctl enable gtnh-flow.service
caddy fmt --overwrite /etc/caddy/Caddyfile >/dev/null 2>&1 || true
systemctl reload caddy
echo "unit + caddy site installed"
