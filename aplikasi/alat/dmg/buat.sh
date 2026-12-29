#!/bin/bash
# Buat .dmg HukumApa dengan jendela "seret ke Applications". Hanya jalan di Mac.
# Pakai: buat.sh <HukumApa.app> <keluaran.dmg>
# Gambar latar disunting di latar.svg, lalu latar.png (660x440) dan latar@2x.png (1320x880) dibuat ulang darinya.
set -euo pipefail
sini=$(cd "$(dirname "$0")" && pwd)
lingkungan=$(mktemp -d)
trap 'rm -rf "$lingkungan"' EXIT
python3 -m venv "$lingkungan"
"$lingkungan/bin/pip" install --quiet dmgbuild==2.0.0
rm -f "$2"
"$lingkungan/bin/dmgbuild" -s "$sini/pengaturan.py" -D aplikasi="$1" -D folder="$sini" HukumApa "$2"
