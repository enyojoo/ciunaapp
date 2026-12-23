#!/usr/bin/env bash
# Run on finland-caddy-proxy (not Cloud Shell). Same VM as easner yc-relay; different port and host.
#   curl -sS http://127.0.0.1:8081/health
set -euo pipefail

if [[ "$(hostname)" != *finland* ]] && [[ "${BB_RELAY_FORCE:-}" != "1" ]]; then
  echo "This is meant for finland-caddy-proxy. Set BB_RELAY_FORCE=1 to override."
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
sudo apt-get update -qq
if ! command -v node >/dev/null 2>&1; then
  sudo apt-get install -y nodejs
fi
NODE_BIN="$(command -v node)"
echo "node: $NODE_BIN $($NODE_BIN -v)"

sudo useradd --system --home /opt/bb-relay --shell /usr/sbin/nologin bbrelay 2>/dev/null || true
sudo mkdir -p /opt/bb-relay

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
if [[ -f "$SCRIPT_DIR/server.mjs" ]]; then
  sudo cp "$SCRIPT_DIR/server.mjs" /opt/bb-relay/server.mjs
else
  echo "server.mjs not next to this script"
  exit 1
fi

if [[ ! -f /opt/bb-relay/relay.env ]]; then
  SECRET="$(openssl rand -hex 32)"
  sudo tee /opt/bb-relay/relay.env >/dev/null << EOF
BB_RELAY_SECRET=${SECRET}
BB_RELAY_PORT=8081
BB_RELAY_BIND=127.0.0.1
EOF
  echo "Generated BB_RELAY_SECRET. Put the same value on Vercel as BITBANKER_RELAY_SECRET:"
  echo "$SECRET"
else
  echo "Keeping existing /opt/bb-relay/relay.env"
fi

sudo tee /etc/systemd/system/bb-relay.service >/dev/null << EOF
[Unit]
Description=Ciuna Bitbanker API relay
After=network.target

[Service]
Type=simple
User=bbrelay
WorkingDirectory=/opt/bb-relay
EnvironmentFile=/opt/bb-relay/relay.env
ExecStart=${NODE_BIN} /opt/bb-relay/server.mjs
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

sudo chown -R bbrelay:bbrelay /opt/bb-relay
sudo chmod 600 /opt/bb-relay/relay.env
sudo chmod 755 /opt/bb-relay/server.mjs
sudo systemctl daemon-reload
sudo systemctl enable --now bb-relay
sudo systemctl restart bb-relay
sleep 1
curl -sS http://127.0.0.1:8081/health
echo

python3 << 'PY'
from pathlib import Path
p = Path("/etc/caddy/Caddyfile")
text = p.read_text()
if "bb-relay.ciuna.com" in text:
    print("Caddy already has bb-relay.ciuna.com")
else:
    block = """
bb-relay.ciuna.com {
    reverse_proxy 127.0.0.1:8081
}

"""
    text = text.rstrip() + "\n" + block
    print("appended bb-relay.ciuna.com to Caddyfile")

stamp = "header_up x-easner-client-ip {http.request.remote.host}"
if "api.ciuna.com" in text and stamp not in text:
    needle = "api.ciuna.com {"
    i = text.find(needle)
    j = text.find("reverse_proxy", i)
    k = text.find("{", j)
    if i >= 0 and j > i and k > j:
        text = text[: k + 1] + "\n        " + stamp + text[k + 1 :]
        print("stamped x-easner-client-ip on api.ciuna.com")
    else:
        print("could not find api.ciuna.com reverse_proxy to stamp")
p.write_text(text)
PY

sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
echo "Caddy reloaded. DNS: bb-relay.ciuna.com A 35.228.130.12 (no GEO)."
echo "Vercel: BITBANKER_RELAY_URL=https://bb-relay.ciuna.com"
echo "Vercel: BITBANKER_RELAY_SECRET=<from relay.env above>"
echo "Bitbanker allowlist IP: 35.228.130.12"
