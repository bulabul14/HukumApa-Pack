# Jalankan satu skrip uji pada build debug: bash alat/uji/jalan.sh alat/uji/uji41.py [simpan]
# Data uji ada di folder sendiri, jadi perpustakaan HukumApa di komputer ini tidak tersentuh. "simpan" meneruskan data uji sebelumnya.
export DISPLAY=${DISPLAY:-:9} WEBKIT_DISABLE_COMPOSITING_MODE=1 LIBGL_ALWAYS_SOFTWARE=1 XDG_DATA_HOME=/tmp/hukumapa-uji
pkill -f 'debug/hukumapa'; pkill tauri-driver; pkill WebKitWebDriver; sleep 1
[ "$2" = simpan ] || rm -rf /tmp/hukumapa-uji
(~/.cargo/bin/tauri-driver >/tmp/drv.log 2>&1 &); sleep 1.5; timeout 100 python3 "$1"; h=$?; tail -3 /tmp/drv.log; exit $h
