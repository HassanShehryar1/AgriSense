#!/usr/bin/env bash
# Run on the Azure VM from the repo root:  bash deploy/setup.sh your-name.region.cloudapp.azure.com
set -euo pipefail
DOMAIN="${1:?Give your Azure DNS name, without https://}"

# 2 GB swap, so the build does not run out of memory on a 1 GB VM
if [ ! -f /swapfile ]; then
  sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
  sudo mkswap /swapfile && sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

command -v docker >/dev/null || curl -fsSL https://get.docker.com | sudo sh

[ -f deploy/.env ] || printf 'SITE_ADDRESS=%s\nDB_PASSWORD=%s\n' "$DOMAIN" "$(openssl rand -hex 16)" > deploy/.env

# The repo's demo password is public, so choose your own for the cloud copy
read -rsp "New password for the demo accounts (8+ letters/numbers): " PW; echo
[[ "$PW" =~ ^[A-Za-z0-9]{8,}$ ]] || { echo "Use 8 or more letters/numbers only"; exit 1; }
sed -i "s/^DEMO_PASSWORD = .*/DEMO_PASSWORD = \"$PW\"/" backend/scripts/seed_dev.py

C="sudo docker compose -f deploy/docker-compose.prod.yml"
$C up -d --build
echo "Waiting for the API..."
until $C exec -T api python -c "import urllib.request as u; u.urlopen('http://localhost:8000/api/health')" 2>/dev/null; do sleep 3; done
$C exec -T api python -m scripts.seed_dev >/dev/null
git checkout -- backend/scripts/seed_dev.py
echo "Done. Open https://$DOMAIN"
