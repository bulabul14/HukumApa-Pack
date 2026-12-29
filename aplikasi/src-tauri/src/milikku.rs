//! PDF yang ditambahkan pengguna sendiri ke Perpustakaanku. Berkas dan keterangannya hanya ada di komputer ini:
//! tidak ada perintah di sini yang memakai jaringan.
use crate::katalog::Hasil;
use crate::Aplikasi;
use rusqlite::{params, Connection, OptionalExtension, Row};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::path::Path;
use tauri::{ipc::InvokeBody, Manager, State};

pub const TABEL: &str = "CREATE TABLE IF NOT EXISTS dokumen(id INTEGER PRIMARY KEY AUTOINCREMENT, jenis TEXT NOT NULL, nama TEXT NOT NULL,
    nomor TEXT NOT NULL, tahun TEXT NOT NULL, tentang TEXT NOT NULL, singkatan TEXT NOT NULL, lembaran TEXT NOT NULL, tautan TEXT NOT NULL,
    berkas TEXT NOT NULL, ukuran INTEGER NOT NULL, sha256 TEXT NOT NULL UNIQUE, ditambah TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);";
const UKURAN_MAKS: usize = 300 << 20;

/// Semuanya teks bebas dan boleh kosong.
#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default)]
pub struct Keterangan {
    jenis: String,
    nama: String,
    nomor: String,
    tahun: String,
    tentang: String,
    singkatan: String,
    lembaran: String,
    tautan: String,
}

/// Yang dikirim bersama PDF baru: keterangannya dan nama berkas asalnya.
#[derive(Deserialize)]
struct Baru {
    #[serde(flatten)]
    k: Keterangan,
    #[serde(default)]
    asal: String,
}

#[derive(Serialize)]
pub struct Dokumen {
    id: i64,
    #[serde(flatten)]
    k: Keterangan,
    berkas: String,
    ukuran: i64,
    ditambah: String,
}

fn e(x: rusqlite::Error) -> String {
    format!("Perpustakaan di komputer ini bermasalah: {x}")
}

fn rapikan(k: Keterangan) -> Keterangan {
    let r = |s: String, maks: usize| -> String {
        let s: String = s.chars().map(|c| if c.is_control() { ' ' } else { c }).collect();
        s.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(maks).collect()
    };
    Keterangan {
        jenis: r(k.jenis, 200),
        nama: r(k.nama, 500),
        nomor: r(k.nomor, 200),
        tahun: r(k.tahun, 50),
        tentang: r(k.tentang, 1000),
        singkatan: r(k.singkatan, 200),
        lembaran: r(k.lembaran, 500),
        tautan: r(k.tautan, 2000),
    }
}

/// "Permenaker 5 Tahun 2021 - Tata Cara ….pdf", aman untuk Mac dan Windows. Tanpa keterangan apa pun, nama asalnya dipakai.
fn nama_berkas(k: &Keterangan, asal: &str) -> String {
    let tahun = if k.tahun.is_empty() { String::new() } else { format!("Tahun {}", k.tahun) };
    let nomor = [&k.jenis, &k.nomor, &tahun].into_iter().filter(|x| !x.is_empty()).cloned().collect::<Vec<_>>().join(" ");
    let sebutan = [&k.nama, &k.tentang, &k.singkatan].into_iter().find(|x| !x.is_empty()).cloned().unwrap_or_default();
    let mut n = [nomor, sebutan].into_iter().filter(|x| !x.is_empty()).collect::<Vec<_>>().join(" - ");
    if n.is_empty() {
        n = asal.get(..asal.len().saturating_sub(4)).filter(|_| asal.to_lowercase().ends_with(".pdf")).unwrap_or(asal).to_string();
    }
    let n: String = n.chars().map(|c| if c.is_alphanumeric() || " ()-".contains(c) { c } else { '-' }).take(110).collect();
    let n = Some(n.trim()).filter(|x| !x.is_empty()).unwrap_or("PDF");
    format!("{}{n}.pdf", if perangkat_windows(n) { "PDF-" } else { "" })
}

/// Nama yang dipakai Windows untuk perangkat, misalnya NUL atau COM1, tidak bisa menjadi nama berkas.
fn perangkat_windows(n: &str) -> bool {
    let n = n.to_uppercase();
    let port = |x: &str| n.strip_prefix(x).is_some_and(|a| a.chars().count() == 1 && a.chars().all(|c| "0123456789¹²³".contains(c)));
    ["CON", "PRN", "AUX", "NUL"].contains(&n.as_str()) || port("COM") || port("LPT")
}

/// Tautan asal yang ditulis pengguna. Hanya alamat situs yang dibuka, bukan berkas atau perintah.
fn alamat(tautan: &str) -> Option<String> {
    let t = if tautan.contains("://") { tautan.to_string() } else { format!("https://{tautan}") };
    let u = url::Url::parse(&t).ok()?;
    (["http", "https"].contains(&u.scheme()) && u.host_str()?.contains('.') && u.username().is_empty() && u.password().is_none()).then(|| u.into())
}

fn pdf(isi: &[u8]) -> bool {
    isi[..isi.len().min(1024)].windows(5).any(|w| w == b"%PDF-")
}

fn dari_baris(r: &Row) -> rusqlite::Result<Dokumen> {
    let k = Keterangan { jenis: r.get(1)?, nama: r.get(2)?, nomor: r.get(3)?, tahun: r.get(4)?, tentang: r.get(5)?, singkatan: r.get(6)?, lembaran: r.get(7)?, tautan: r.get(8)? };
    Ok(Dokumen { id: r.get(0)?, k, berkas: r.get(9)?, ukuran: r.get(10)?, ditambah: r.get(11)? })
}

fn daftar(db: &Connection) -> Hasil<Vec<Dokumen>> {
    let mut q = db
        .prepare_cached("SELECT id, jenis, nama, nomor, tahun, tentang, singkatan, lembaran, tautan, berkas, ukuran, ditambah FROM dokumen ORDER BY id DESC")
        .map_err(e)?;
    let r = q.query_map([], dari_baris).map_err(e)?.collect::<Result<_, _>>().map_err(e);
    r
}

fn berkas(db: &Connection, id: i64) -> Hasil<String> {
    let n: Option<String> = db.query_row("SELECT berkas FROM dokumen WHERE id=?", [id], |r| r.get(0)).optional().map_err(e)?;
    let n = n.ok_or("PDF itu sudah tidak ada di Perpustakaanku.")?;
    // Hanya nama berkas di folder pdf/, tidak pernah alamat ke tempat lain.
    if n.contains(['/', '\\', ':']) || n == ".." {
        return Err("Nama berkas PDF-nya tidak sah.".into());
    }
    Ok(n)
}

fn tambah(db: &Connection, folder: &Path, k: Keterangan, asal: &str, isi: &[u8]) -> Hasil<i64> {
    let k = rapikan(k);
    if isi.len() > UKURAN_MAKS {
        return Err("PDF-nya terlalu besar. Paling besar 300 MB.".into());
    }
    if !pdf(isi) {
        return Err("Berkas ini bukan PDF.".into());
    }
    let sidik = Sha256::digest(isi).iter().map(|b| format!("{b:02x}")).collect::<String>();
    let sama: Option<String> = db.query_row("SELECT berkas FROM dokumen WHERE sha256=?", [&sidik], |r| r.get(0)).optional().map_err(e)?;
    if let Some(j) = sama {
        return Err(format!("PDF ini sudah ada di Perpustakaanku: {j}"));
    }
    let gagal = |x: std::io::Error| format!("PDF tidak bisa disimpan: {x}");
    std::fs::create_dir_all(folder).map_err(gagal)?;
    let tujuan = crate::simpan_baru(folder, &nama_berkas(&k, asal), isi).map_err(gagal)?;
    let nama = tujuan.file_name().unwrap_or_default().to_string_lossy().into_owned();
    db.execute(
        "INSERT INTO dokumen(jenis, nama, nomor, tahun, tentang, singkatan, lembaran, tautan, berkas, ukuran, sha256) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
        params![k.jenis, k.nama, k.nomor, k.tahun, k.tentang, k.singkatan, k.lembaran, k.tautan, nama, isi.len() as i64, sidik],
    )
    .map_err(|x| {
        let _ = std::fs::remove_file(&tujuan);
        e(x)
    })?;
    Ok(db.last_insert_rowid())
}

fn ubah(db: &Connection, id: i64, k: Keterangan) -> Hasil<()> {
    let k = rapikan(k);
    berkas(db, id)?;
    db.execute(
        "UPDATE dokumen SET jenis=?, nama=?, nomor=?, tahun=?, tentang=?, singkatan=?, lembaran=?, tautan=? WHERE id=?",
        params![k.jenis, k.nama, k.nomor, k.tahun, k.tentang, k.singkatan, k.lembaran, k.tautan, id],
    )
    .map(|_| ())
    .map_err(e)
}

fn hapus(db: &Connection, folder: &Path, id: i64) -> Hasil<()> {
    match std::fs::remove_file(folder.join(berkas(db, id)?)) {
        Err(x) if x.kind() != std::io::ErrorKind::NotFound => return Err(format!("PDF tidak bisa dihapus. Tutup dulu bila sedang dibuka. ({x})")),
        _ => {}
    }
    db.execute("DELETE FROM dokumen WHERE id=?", [id]).map(|_| ()).map_err(e)
}

fn folder(app: &tauri::AppHandle) -> Hasil<std::path::PathBuf> {
    Ok(app.path().app_data_dir().map_err(|x| x.to_string())?.join("pdf"))
}

#[tauri::command(async)]
pub fn dokumen(a: State<Aplikasi>) -> Hasil<Vec<Dokumen>> {
    daftar(a.perpus().db())
}

/// Badan permintaan: panjang keterangan (4 bita, little-endian), keterangan sebagai JSON, lalu isi PDF.
#[tauri::command(async)]
pub fn tambah_dokumen(app: tauri::AppHandle, a: State<Aplikasi>, request: tauri::ipc::Request) -> Hasil<i64> {
    let InvokeBody::Raw(data) = request.body() else {
        return Err("Berkas tidak terkirim.".into());
    };
    let (b, isi) = urai(data).ok_or("Berkas tidak terkirim utuh.")?;
    tambah(a.perpus().db(), &folder(&app)?, b.k, &b.asal, isi)
}

fn urai(data: &[u8]) -> Option<(Baru, &[u8])> {
    let n = u32::from_le_bytes(data.get(..4)?.try_into().ok()?) as usize;
    let akhir = n.checked_add(4)?;
    Some((serde_json::from_slice(data.get(4..akhir)?).ok()?, data.get(akhir..)?))
}

#[tauri::command(async)]
pub fn ubah_dokumen(a: State<Aplikasi>, id: i64, keterangan: Keterangan) -> Hasil<()> {
    ubah(a.perpus().db(), id, keterangan)
}

#[tauri::command(async)]
pub fn hapus_dokumen(app: tauri::AppHandle, a: State<Aplikasi>, id: i64) -> Hasil<()> {
    hapus(a.perpus().db(), &folder(&app)?, id)
}

/// Isi PDF untuk ditampilkan di tab aplikasi (ui/pdf.js).
#[tauri::command(async)]
pub fn isi_dokumen(app: tauri::AppHandle, a: State<Aplikasi>, id: i64) -> Hasil<tauri::ipc::Response> {
    let n = berkas(a.perpus().db(), id)?;
    let isi = std::fs::read(folder(&app)?.join(n)).map_err(|_| "Berkas PDF-nya tidak ditemukan di komputer ini.".to_string())?;
    Ok(tauri::ipc::Response::new(isi))
}

/// Buka PDF di aplikasi PDF komputer ini.
#[tauri::command(async)]
pub fn buka_dokumen(app: tauri::AppHandle, a: State<Aplikasi>, id: i64) -> Hasil<()> {
    let b = folder(&app)?.join(berkas(a.perpus().db(), id)?);
    if !b.is_file() {
        return Err("Berkas PDF-nya tidak ditemukan di komputer ini.".into());
    }
    crate::buka(b.as_os_str()).map_err(|x| format!("Aplikasi PDF tidak bisa dibuka: {x}"))
}

/// Buka tautan asal peraturan di peramban.
#[tauri::command(async)]
pub fn buka_asal(a: State<Aplikasi>, id: i64) -> Hasil<()> {
    let t: Option<String> = a.perpus().db().query_row("SELECT tautan FROM dokumen WHERE id=?", [id], |r| r.get(0)).optional().map_err(e)?;
    let u = alamat(&t.unwrap_or_default()).ok_or("Tautan asalnya bukan alamat situs yang bisa dibuka.")?;
    crate::buka(u.as_ref()).map_err(|x| format!("Peramban tidak bisa dibuka: {x}"))
}

#[cfg(test)]
mod uji {
    use super::*;

    fn k(jenis: &str, nomor: &str, tahun: &str, tentang: &str) -> Keterangan {
        Keterangan { jenis: jenis.into(), nomor: nomor.into(), tahun: tahun.into(), tentang: tentang.into(), ..Default::default() }
    }

    #[test]
    fn pdf_pengguna() {
        let f = std::env::temp_dir().join(format!("hukumapa-milikku-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&f);
        let db = Connection::open_in_memory().unwrap();
        db.execute_batch(TABEL).unwrap();
        let a = tambah(&db, &f, k("Permenaker", "5", "2021", "  Tata  Cara: \"JKK\"/JKM "), "a.pdf", b"%PDF-1.7 a").unwrap();
        let d = daftar(&db).unwrap();
        assert_eq!((d[0].k.tentang.as_str(), d[0].berkas.as_str()), ("Tata Cara: \"JKK\"/JKM", "Permenaker 5 Tahun 2021 - Tata Cara- -JKK--JKM.pdf"));
        assert_eq!(std::fs::read(f.join(&d[0].berkas)).unwrap(), b"%PDF-1.7 a");
        // Berkas yang sama ditolak; keterangan yang sama dengan isi lain mendapat nama sendiri.
        assert!(tambah(&db, &f, k("Perda", "", "", "x"), "a.pdf", b"%PDF-1.7 a").unwrap_err().contains("sudah ada"));
        let b = tambah(&db, &f, k("Permenaker", "5", "2021", "Tata Cara: \"JKK\"/JKM"), "a.pdf", b"%PDF-1.7 b").unwrap();
        assert_ne!(berkas(&db, a).unwrap(), berkas(&db, b).unwrap());
        assert!(tambah(&db, &f, k("Perda", "", "", "x"), "a.pdf", b"PK zip").is_err());
        assert_eq!(std::fs::read_dir(&f).unwrap().count(), 2);
        // Semua keterangan boleh kosong dan isinya bebas.
        let c = tambah(&db, &f, Keterangan::default(), "SOP kantor.PDF", b"%PDF-c").unwrap();
        assert_eq!(berkas(&db, c).unwrap(), "SOP kantor.pdf");
        ubah(&db, c, k("Qanun apa saja", "12-A/II", "1439 H", "")).unwrap();
        ubah(&db, a, Keterangan { singkatan: "JKK".into(), lembaran: "BN 2021 No. 1".into(), tautan: "jdih.go.id/1".into(), ..k("Perda", "1", "2020", "Baru") }).unwrap();
        let d = daftar(&db).unwrap();
        let x = &d.iter().find(|d| d.id == a).unwrap().k;
        assert_eq!([&x.jenis, &x.tentang, &x.singkatan, &x.lembaran, &x.tautan], ["Perda", "Baru", "JKK", "BN 2021 No. 1", "jdih.go.id/1"]);
        assert!(ubah(&db, 99, k("Perda", "1", "2020", "Baru")).is_err());
        db.execute("UPDATE dokumen SET berkas='../x.pdf' WHERE id=?", [b]).unwrap();
        assert!(berkas(&db, b).is_err() && hapus(&db, &f, b).is_err());
        hapus(&db, &f, a).unwrap();
        assert!(hapus(&db, &f, a).is_err());
        assert_eq!((daftar(&db).unwrap().len(), std::fs::read_dir(&f).unwrap().count()), (2, 2));
        std::fs::remove_dir_all(&f).unwrap();
    }

    #[test]
    fn nama_dan_tautan() {
        // Nama tidak bisa keluar dari folder.
        for n in [nama_berkas(&k("../..", "/", "", "..\\x"), ""), nama_berkas(&Keterangan::default(), "../../é.pdf")] {
            assert!(!n.contains(['/', '\\', ':']) && n.ends_with(".pdf"), "{n}");
        }
        assert_eq!((nama_berkas(&Keterangan::default(), ""), nama_berkas(&Keterangan::default(), "é")), ("PDF.pdf".into(), "é.pdf".into()));
        for (asal, jadi) in [("NUL.pdf", "PDF-NUL.pdf"), ("com1.PDF", "PDF-com1.pdf"), ("lpt².pdf", "PDF-lpt².pdf"), ("COM10.pdf", "COM10.pdf"), ("Konsep.pdf", "Konsep.pdf")] {
            assert_eq!(nama_berkas(&Keterangan::default(), asal), jadi);
        }
        assert_eq!(nama_berkas(&Keterangan { nama: "aux".into(), ..Default::default() }, ""), "PDF-aux.pdf");
        assert_eq!(alamat("jdih.kemnaker.go.id/a b").as_deref(), Some("https://jdih.kemnaker.go.id/a%20b"));
        assert_eq!(alamat("http://a.go.id/x?y=1").as_deref(), Some("http://a.go.id/x?y=1"));
        for x in ["", "file:///etc/passwd", "javascript:alert(1)", "arsip kantor", "smb://a.b/c", "--help", "https://jdih.go.id@jahat.com/x", "a:b@jahat.com"] {
            assert_eq!(alamat(x), None, "{x}");
        }
    }

    #[test]
    fn badan_permintaan() {
        let j = br#"{"jenis":"Perda","asal":"x.pdf"}"#;
        let mut d = (j.len() as u32).to_le_bytes().to_vec();
        d.extend_from_slice(j);
        d.extend_from_slice(b"%PDF-");
        let (b, isi) = urai(&d).unwrap();
        assert_eq!((b.k.jenis.as_str(), b.k.nomor.as_str(), b.asal.as_str(), isi), ("Perda", "", "x.pdf", &b"%PDF-"[..]));
        assert!(urai(&d[..20]).is_none() && urai(b"ab").is_none() && urai(&[255; 8]).is_none());
    }
}
