# Salin dulu zcc dan zar ke /tmp, dan syms.txt ke /tmp lalu jalankan stub.py.
cd "$(dirname "$0")/../../src-tauri"
CC_x86_64_apple_darwin=/tmp/zcc AR_x86_64_apple_darwin=/tmp/zar CARGO_TARGET_X86_64_APPLE_DARWIN_LINKER=/tmp/zcc CARGO_TARGET_DIR=${CARGO_TARGET_DIR:-/tmp/target-mac} timeout 580 cargo build --release --target x86_64-apple-darwin --features tauri/custom-protocol > /tmp/mac.log 2>&1
