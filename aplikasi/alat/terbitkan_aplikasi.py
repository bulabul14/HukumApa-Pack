#!/usr/bin/env python3
"""Tanda tangani pemasang lalu susun berkas pembaruan aplikasi di klon repositori HukumApa-Pack.

Pakai: terbitkan_aplikasi.py <klon repo> <kunci-pembaruan.key> <pemasang.exe> <HukumApa.app> --catatan "Yang baru: …"
Versi dibaca dari src-tauri/tauri.conf.json. Butuh perintah `tauri` (npm @tauri-apps/cli) di PATH atau di $TAURI.
Hasil: pembaruan/<versi>/, pembaruan/terbaru.json (dibaca aplikasi), dan unduh/ (dipakai halaman unduh).
Belum commit dan push; periksa dulu. Aplikasi pengguna menawarkan versi ini segera sesudah push.
Pengguna yang sudah memakai versi bernomor sama tidak ditawari hasil bangun ulangnya.
"""
import argparse, datetime, hashlib, json, os, pathlib, shutil, subprocess, tarfile

ALAMAT = "https://raw.githubusercontent.com/bulabul14/HukumApa-Pack/main/pembaruan"
a = argparse.ArgumentParser()
for n in ("repo", "kunci", "exe", "app"):
    a.add_argument(n, type=pathlib.Path)
a.add_argument("--catatan", required=True)
a.add_argument("--folder", help="nama folder di pembaruan/ bila versi yang sama dibangun ulang, misalnya 0.4.1-2")
a = a.parse_args()

akar = pathlib.Path(__file__).resolve().parent.parent
versi = json.loads((akar / "src-tauri/tauri.conf.json").read_text())["version"]
folder = a.folder or versi
tujuan = a.repo / "pembaruan" / folder
if tujuan.exists():
    raise SystemExit(f"{tujuan} sudah ada. Naikkan nomor versi; berkas yang sudah terbit tidak boleh diganti.")
if f"<string>{versi}</string>" not in (a.app / "Contents/Info.plist").read_text():
    raise SystemExit(f"{a.app} bukan versi {versi}.")
tujuan.mkdir(parents=True)

exe = tujuan / "HukumApa-windows-setup.exe"
mac = tujuan / "HukumApa-mac-intel.app.tar.gz"
shutil.copy(a.exe, exe)
with tarfile.open(mac, "w:gz") as t:
    t.add(a.app, "HukumApa.app")


def tanda_tangan(f):
    env = {**os.environ, "TAURI_SIGNING_PRIVATE_KEY_PASSWORD": ""}
    subprocess.run([os.environ.get("TAURI", "tauri"), "signer", "sign", "-f", a.kunci, "--app-version", versi, f],
                   check=True, env=env, stdout=subprocess.DEVNULL)
    sig = f.with_name(f.name + ".sig")
    isi = sig.read_text().strip()
    sig.unlink()
    return isi


terbaru = {
    "version": versi,
    "notes": a.catatan,
    "pub_date": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    "platforms": {
        k: {"signature": tanda_tangan(f), "url": f"{ALAMAT}/{folder}/{f.name}"}
        for k, f in (("darwin-x86_64", mac), ("windows-x86_64", exe))
    },
}
(a.repo / "pembaruan/terbaru.json").write_text(json.dumps(terbaru, indent=1, ensure_ascii=False) + "\n")

unduh = a.repo / "unduh"
shutil.copy(exe, unduh)
z = unduh / "HukumApa-mac-intel.zip"
z.unlink(missing_ok=True)
subprocess.run(["zip", "-qry", z.resolve(), a.app.name], check=True, cwd=a.app.resolve().parent)
(unduh / "SHA256SUMS.txt").write_text("".join(
    f"{hashlib.sha256(f.read_bytes()).hexdigest()}  {f.name}\n" for f in (unduh / exe.name, z)))
print(f"HukumApa {versi} siap di {a.repo}. Ubah nomor versi di README.md, lalu commit dan push.")
