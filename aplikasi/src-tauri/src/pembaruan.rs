//! Pembaruan aplikasi: periksa versi baru di GitHub, lalu unduh, verifikasi, dan pasang hanya bila pengguna setuju.
//! Berkas yang tanda tangannya tidak cocok dengan kunci di tauri.conf.json tidak pernah dipasang.
use crate::katalog::Hasil;
use serde::Serialize;
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_updater::{Update, UpdaterExt};

/// Versi baru yang terakhir ditemukan; hanya versi yang sudah ditunjukkan ke pengguna yang bisa dipasang.
#[derive(Default)]
pub struct Tersedia(Mutex<Option<Update>>);

#[derive(Serialize)]
pub struct VersiBaru {
    versi: String,
    catatan: String,
}

#[derive(Clone, Serialize)]
struct Unduhan {
    selesai: usize,
    jumlah: Option<u64>,
}

#[tauri::command]
pub async fn periksa_aplikasi(app: AppHandle, tersedia: State<'_, Tersedia>) -> Hasil<Option<VersiBaru>> {
    let galat = |x| format!("Versi baru aplikasi tidak bisa diperiksa: {x}");
    let pemeriksa = app.updater_builder().timeout(Duration::from_secs(30)).build().map_err(galat)?;
    let baru = pemeriksa.check().await.map_err(galat)?;
    let info = baru.as_ref().map(|u| VersiBaru { versi: u.version.clone(), catatan: u.body.clone().unwrap_or_default() });
    *tersedia.0.lock().unwrap_or_else(|x| x.into_inner()) = baru;
    Ok(info)
}

/// Dipanggil hanya dari tombol Perbarui. Bila berhasil, aplikasi terbuka ulang dan perintah ini tidak kembali.
#[tauri::command]
pub async fn perbarui_aplikasi(app: AppHandle, tersedia: State<'_, Tersedia>, versi: String) -> Hasil<()> {
    let baru = tersedia.0.lock().unwrap_or_else(|x| x.into_inner()).clone();
    let mut baru = baru.filter(|u| u.version == versi).ok_or("Versi ini sudah tidak tersedia. Periksa lagi.")?;
    // macOS menjalankan aplikasi dari folder Unduhan lewat salinan sementara yang tidak bisa diganti.
    #[cfg(target_os = "macos")]
    if std::env::current_exe().is_ok_and(|p| p.to_string_lossy().contains("/AppTranslocation/")) {
        return Err("Pindahkan HukumApa ke folder Applications, buka lagi dari sana, lalu perbarui.".into());
    }
    baru.timeout = Some(Duration::from_secs(20 * 60));
    let mut selesai = 0;
    let isi = baru
        .download(
            |n, jumlah| {
                selesai += n;
                let _ = app.emit("unduhan-aplikasi", Unduhan { selesai, jumlah });
            },
            || {},
        )
        .await
        .map_err(|x| format!("Pembaruan tidak terunduh atau tanda tangannya tidak cocok, jadi tidak dipasang: {x}"))?;
    // Di Windows, pemasang menutup aplikasi ini lalu membukanya lagi sendiri.
    baru.install(isi).map_err(|x| format!("Pembaruan tidak bisa dipasang; versi lama tetap dipakai: {x}"))?;
    app.restart()
}
