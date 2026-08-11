#!/usr/bin/env bash
# Exporte les images Docker locales (construites via docker-compose) et les importe dans le
# containerd interne de k3s, qui ne partage pas le meme magasin d'images que Docker Desktop.
# A relancer a chaque fois qu'une image est reconstruite.
set -euo pipefail

IMAGES=(
  "dxc-auth-service:latest"
  "dxc-accounts-service:latest"
  "dxc-payments-service:latest"
  "dxc-cards-service:latest"
  "dxc-loans-service:latest"
  "dxc-web-app:k8s"
  "dxc-web-frontend:latest"
)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TAR_DIR="$SCRIPT_DIR/.image-tars"
mkdir -p "$TAR_DIR"

for img in "${IMAGES[@]}"; do
  name="${img//[:\/]/_}"
  echo "==> docker save $img"
  docker save "$img" -o "$TAR_DIR/$name.tar"
done

echo "==> import into k3s (WSL Ubuntu)"
for img in "${IMAGES[@]}"; do
  name="${img//[:\/]/_}"
  wsl -d Ubuntu -u root -- k3s ctr images import "/mnt/c/Users/MSI/Desktop/DXC/k8s/.image-tars/$name.tar"
done

echo "Done."
