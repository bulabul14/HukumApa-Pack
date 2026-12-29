# Jalankan satu skrip uji pada build debug: bash alat/uji/jalan.sh alat/uji/uji41.py [simpan]
# Data uji ada di folder sendiri, jadi perpustakaan HukumApa di komputer ini tidak tersentuh. "simpan" meneruskan data uji sebelumnya.
export DISPLAY=${DISPLAY:-:9} WEBKIT_DISABLE_COMPOSITING_MODE=1 LIBGL_ALWAYS_SOFTWARE=1 XDG_DATA_HOME=/tmp/hukumapa-uji
pkill -f 'debug/hukumapa'; pkill tauri-driver; pkill WebKitWebDriver; sleep 1
[ "$2" = simpan ] || rm -rf /tmp/hukumapa-uji
# Peramban tidak sungguh dibuka; alamatnya dicatat di /tmp/uji-bin/log.
mkdir -p /tmp/uji-bin; : > /tmp/uji-bin/log; printf '#!/bin/sh\necho "$1" >> /tmp/uji-bin/log\n' > /tmp/uji-bin/xdg-open; chmod +x /tmp/uji-bin/xdg-open; export PATH=/tmp/uji-bin:$PATH
# Folder unduhan untuk uji PDF.
export XDG_CONFIG_HOME=/tmp/uji-bin/config; mkdir -p $XDG_CONFIG_HOME /tmp/uji-bin/unduhan; echo 'XDG_DOWNLOAD_DIR="/tmp/uji-bin/unduhan"' > $XDG_CONFIG_HOME/user-dirs.dirs
# Pemasang hanya membawa katalog; uji memakai salinan isi paket di samping biner supaya tidak perlu internet.
D=$(dirname "$0")/../..; cp "$D"/src-tauri/paket/* "${CARGO_TARGET_DIR:-$D/src-tauri/target}"/debug/paket/
(~/.cargo/bin/tauri-driver >/tmp/drv.log 2>&1 &); sleep 1.5; timeout 170 python3 "$1"; h=$?; tail -3 /tmp/drv.log; exit $h
