//! Bilah menu macOS (File, Edit, Tampilan, Buka, Jendela, Bantuan) dan jendela tambahan.
//! Menu hanya mengirim nama pilihannya ke jendela yang sedang dipakai; tampilannya yang mengerjakan (ui/kerangka.js).
use crate::katalog::Hasil;
use std::collections::HashMap;
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{AppHandle, Emitter, Manager, State, Wry};

/// Pilihan bercentang di menu Tampilan.
const TAMPIL: [(&str, &str, Option<&str>); 2] =
    [("p-kiri", "Panel kiri", Some("CmdOrCtrl+B")), ("p-dua", "Belah layar", None)];
/// Halaman panel kiri di menu Buka: "b-" ditambah alamat halamannya.
const HALAMAN: [(&str, &str); 9] = [
    ("b-terakhir", "Terakhir dibaca"),
    ("b-favorit", "Favorit"),
    ("b-beranda", "Perpustakaanku"),
    ("b-peraturan", "Peraturan"),
    ("b-putusan-mk", "Putusan MK"),
    ("b-putusan-pengadilan", "Putusan Pengadilan"),
    ("b-perda", "Peraturan Daerah"),
    ("b-catatan", "Catatan"),
    ("b-paket", "Tambah peraturan"),
];

#[derive(Default)]
pub struct Centang(Mutex<HashMap<String, CheckMenuItem<Wry>>>);

pub fn pasang(app: &AppHandle) -> tauri::Result<()> {
    let biasa = |id: &str, nama: &str, pintas: Option<&str>| MenuItem::with_id(app, id, nama, true, pintas);
    let garis = || PredefinedMenuItem::separator(app);
    let aplikasi = Submenu::with_items(app, "HukumApa", true, &[
        &biasa("tentang", "Tentang HukumApa", None)?,
        &garis()?,
        &biasa("setelan", "Setelan…", Some("CmdOrCtrl+,"))?,
        &garis()?,
        &PredefinedMenuItem::hide(app, Some("Sembunyikan HukumApa"))?,
        &PredefinedMenuItem::hide_others(app, Some("Sembunyikan yang lain"))?,
        &PredefinedMenuItem::show_all(app, Some("Tampilkan semua"))?,
        &garis()?,
        &PredefinedMenuItem::quit(app, Some("Keluar dari HukumApa"))?,
    ])?;
    let file = Submenu::with_items(app, "File", true, &[
        &biasa("tab-baru", "Tab baru", Some("CmdOrCtrl+T"))?,
        &biasa("jendela-baru", "Jendela baru", Some("CmdOrCtrl+N"))?,
        &biasa("tambah", "Tambah peraturan…", None)?,
        &garis()?,
        &biasa("tutup-tab", "Tutup tab", Some("CmdOrCtrl+W"))?,
        &biasa("cetak", "Cetak…", Some("CmdOrCtrl+P"))?,
    ])?;
    let edit = Submenu::with_items(app, "Edit", true, &[
        &PredefinedMenuItem::undo(app, Some("Urungkan"))?,
        &PredefinedMenuItem::redo(app, Some("Ulangi"))?,
        &garis()?,
        &PredefinedMenuItem::cut(app, Some("Potong"))?,
        &PredefinedMenuItem::copy(app, Some("Salin"))?,
        &PredefinedMenuItem::paste(app, Some("Tempel"))?,
        &PredefinedMenuItem::select_all(app, Some("Pilih semua"))?,
        &garis()?,
        &biasa("cari", "Cari…", Some("CmdOrCtrl+F"))?,
    ])?;
    let tampilan = Submenu::new(app, "Tampilan", true)?;
    for (id, nama, pintas) in TAMPIL {
        let x = CheckMenuItem::with_id(app, id, nama, true, false, pintas)?;
        tampilan.append(&x)?;
        app.state::<Centang>().0.lock().unwrap_or_else(|x| x.into_inner()).insert(id.to_string(), x);
    }
    tampilan.append(&biasa("p-pasal", "Lebarkan atau sempitkan daftar pasal", None)?)?;
    let buka = Submenu::with_items(app, "Buka", true, &[
        &biasa("depan", "Halaman depan", Some("CmdOrCtrl+Shift+H"))?,
        &garis()?,
    ])?;
    for (id, nama) in HALAMAN {
        buka.append(&biasa(id, nama, None)?)?;
    }
    let jendela = Submenu::with_items(app, "Jendela", true, &[
        &PredefinedMenuItem::minimize(app, Some("Kecilkan"))?,
    ])?;
    let bantuan = Submenu::with_items(app, "Bantuan", true, &[
        &biasa("cara", "Cara memakai", None)?,
        &biasa("lapor", "Laporkan kesalahan", None)?,
    ])?;
    app.set_menu(Menu::with_items(app, &[&aplikasi, &file, &edit, &tampilan, &buka, &jendela, &bantuan])?)?;
    app.on_menu_event(|app, e| {
        let semua = app.webview_windows();
        if let Some(j) = semua.values().find(|j| j.is_focused().unwrap_or(false)).or_else(|| semua.values().next()) {
            let _ = app.emit_to(j.label(), "menu", e.id().as_ref());
        }
    });
    Ok(())
}

/// Samakan centang di menu dengan susunan jendela yang sedang dipakai.
#[tauri::command(async)]
pub fn atur_menu(menu: State<'_, Centang>, centang: HashMap<String, bool>) -> Hasil<()> {
    let isi = menu.0.lock().unwrap_or_else(|x| x.into_inner());
    for (id, ya) in centang {
        if let Some(x) = isi.get(&id) {
            x.set_checked(ya).map_err(|x| x.to_string())?;
        }
    }
    Ok(())
}

const JENDELA_MAKS: usize = 10;
/// Tautan bab terpanjang di paket sekarang hampir 500 karakter.
const ALAMAT_MAKS: usize = 1024;

fn periksa_alamat(alamat: &str) -> Hasil<()> {
    if alamat.chars().count() > ALAMAT_MAKS || alamat.chars().any(char::is_control) {
        return Err("Alamat bacaan tidak dikenal.".into());
    }
    Ok(())
}

/// Buka jendela baru yang langsung menampilkan satu bacaan; "alamat" adalah bagian sesudah tanda #.
#[tauri::command(async)]
pub fn jendela_baru(app: AppHandle, alamat: String) -> Hasil<()> {
    static NOMOR: AtomicU32 = AtomicU32::new(1);
    static ANTRE: Mutex<()> = Mutex::new(());
    periksa_alamat(&alamat)?;
    // Satu per satu, supaya panggilan bersamaan tidak melewati batas.
    let _antre = ANTRE.lock().unwrap_or_else(|x| x.into_inner());
    if app.webview_windows().len() >= JENDELA_MAKS {
        return Err(format!("Paling banyak {JENDELA_MAKS} jendela. Tutup salah satu dulu."));
    }
    let label = format!("jendela-{}", NOMOR.fetch_add(1, Ordering::Relaxed));
    let kueri: String = url::form_urlencoded::byte_serialize(alamat.as_bytes()).collect();
    let mut b = tauri::WebviewWindowBuilder::new(&app, label, tauri::WebviewUrl::App(format!("index.html?buka={kueri}").into()))
        .title("HukumApa")
        .inner_size(1000.0, 760.0)
        .min_inner_size(720.0, 520.0)
        .disable_drag_drop_handler();
    #[cfg(target_os = "macos")]
    {
        b = b
            .title_bar_style(tauri::TitleBarStyle::Overlay)
            .hidden_title(true)
            .traffic_light_position(tauri::LogicalPosition::new(18.0, 24.0));
    }
    #[cfg(not(target_os = "macos"))]
    {
        b = b.resizable(true);
    }
    b.build().map(|_| ()).map_err(|x| x.to_string())
}

#[cfg(test)]
mod uji {
    use super::*;

    #[test]
    fn alamat_jendela_dibatasi() {
        assert!(periksa_alamat("kuhp/pasal-613").is_ok());
        assert!(periksa_alamat(&"é".repeat(ALAMAT_MAKS)).is_ok());
        assert!(periksa_alamat(&"a".repeat(ALAMAT_MAKS + 1)).is_err());
        assert!(periksa_alamat("kuhp\npasal-1").is_err());
    }
}
