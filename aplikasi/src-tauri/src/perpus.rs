//! Perpustakaan di komputer pengguna: satu berkas SQLite berisi teks peraturan dan indeks pencarian.
use crate::katalog::{Entri, Hasil};
use flate2::{read::GzDecoder, write::GzEncoder, Compression};
use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use serde_json::{Map, Value};
use std::io::{Read, Write};
use std::path::Path;

pub struct Perpus {
    db: Connection,
}

#[derive(Serialize)]
pub struct Temuan {
    slug: String,
    singkatan: String,
    anchor: String,
    nomor: String,
    letak: String,
    kutipan: String,
}

#[derive(Serialize)]
pub struct HasilCari {
    pub jumlah: i64,
    temuan: Vec<Temuan>,
}

/// Pencarian lintas pasal hanya untuk peraturan; putusan dicari di dalam pembacanya.
const BUKAN_PUTUSAN: &str = "json_extract(u.info,'$.jenis_dokumen') IS NULL";

/// Peraturan pengubah yang isinya sudah masuk ke peraturan induk: tampil di bawah naskah induknya.
const PENGUBAH: &str = "coalesce(json_extract(u.info,'$.status') LIKE 'Sudah masuk%', 0)";

fn e(x: rusqlite::Error) -> String {
    format!("Perpustakaan di komputer ini bermasalah: {x}")
}

impl Perpus {
    pub fn buka(berkas: &Path) -> Hasil<Self> {
        Self::siapkan(Connection::open(berkas).map_err(e)?)
    }

    fn siapkan(db: Connection) -> Hasil<Self> {
        db.pragma_update(None, "journal_mode", "WAL").map_err(e)?;
        let versi: i64 = db.query_row("PRAGMA user_version", [], |r| r.get(0)).map_err(e)?;
        if versi > 1 {
            return Err("Perpustakaan ini dibuat oleh HukumApa versi lebih baru. Perbarui aplikasinya.".into());
        }
        if versi == 0 {
            db.execute_batch(
                "BEGIN;
                 CREATE TABLE peraturan(slug TEXT PRIMARY KEY, versi INTEGER NOT NULL, sha256 TEXT NOT NULL,
                   info TEXT NOT NULL, isi BLOB NOT NULL, dipasang TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
                 CREATE TABLE pasal(id INTEGER PRIMARY KEY, slug TEXT NOT NULL REFERENCES peraturan(slug),
                   anchor TEXT NOT NULL, nomor TEXT NOT NULL, letak TEXT NOT NULL);
                 CREATE INDEX pasal_slug ON pasal(slug);
                 CREATE VIRTUAL TABLE pasal_cari USING fts5(teks, letak, penjelasan,
                   tokenize='unicode61 remove_diacritics 2', prefix='3 4');
                 CREATE TABLE setelan(kunci TEXT PRIMARY KEY, nilai TEXT NOT NULL);
                 PRAGMA user_version=1;
                 COMMIT;",
            )
            .map_err(e)?;
        }
        Ok(Perpus { db })
    }

    pub fn setelan(&self, kunci: &str) -> Hasil<Option<String>> {
        self.db
            .query_row("SELECT nilai FROM setelan WHERE kunci=?", [kunci], |r| r.get(0))
            .optional()
            .map_err(e)
    }

    pub fn simpan_setelan(&self, kunci: &str, nilai: Option<&str>) -> Hasil<()> {
        match nilai {
            Some(n) => self.db.execute("INSERT OR REPLACE INTO setelan VALUES(?,?)", [kunci, n]),
            None => self.db.execute("DELETE FROM setelan WHERE kunci=?", [kunci]),
        }
        .map(|_| ())
        .map_err(e)
    }

    /// Info katalog tiap peraturan yang terpasang, ditambah waktu pemasangannya (`dipasang`, UTC).
    pub fn terpasang(&self) -> Hasil<Vec<Value>> {
        let mut q = self.db.prepare_cached("SELECT info, dipasang FROM peraturan ORDER BY slug").map_err(e)?;
        let baris = q.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))).map_err(e)?;
        baris
            .map(|b| {
                let (info, dipasang) = b.map_err(e)?;
                let mut v: Value = serde_json::from_str(&info).map_err(|x| x.to_string())?;
                v["dipasang"] = dipasang.into();
                Ok(v)
            })
            .collect()
    }

    /// Pasang atau perbarui satu peraturan. Semua langkah dalam satu transaksi: kalau gagal, versi lama tetap utuh.
    pub fn pasang(&mut self, entri: &Entri, isi: &[u8]) -> Hasil<()> {
        let d: Value = serde_json::from_slice(isi).map_err(|_| format!("Isi {} tidak bisa dibaca.", entri.slug))?;
        if d["slug"] != entri.slug.as_str() {
            return Err(format!("Isi berkas tidak cocok dengan {}.", entri.slug));
        }
        let mut pasal = Vec::new();
        for p in larik(&d["batang"]) {
            pasal.push(baris_pasal(p, &["Batang tubuh".to_string()]));
        }
        kumpulkan(&d["isi"], &mut Vec::new(), &mut pasal);
        if pasal.is_empty() {
            return Err(format!("{} tidak memuat satu pasal pun.", entri.slug));
        }
        let mut gz = GzEncoder::new(Vec::new(), Compression::default());
        gz.write_all(isi).map_err(|x| x.to_string())?;
        let gz = gz.finish().map_err(|x| x.to_string())?;
        let info = serde_json::to_string(entri).map_err(|x| x.to_string())?;

        let tx = self.db.transaction().map_err(e)?;
        hapus_dalam(&tx, &entri.slug).map_err(e)?;
        tx.execute(
            "INSERT INTO peraturan(slug,versi,sha256,info,isi) VALUES(?,?,?,?,?)",
            params![entri.slug, entri.versi, entri.sha256, info, gz],
        )
        .map_err(e)?;
        {
            let mut a = tx.prepare_cached("INSERT INTO pasal(slug,anchor,nomor,letak) VALUES(?,?,?,?)").map_err(e)?;
            let mut b = tx
                .prepare_cached("INSERT INTO pasal_cari(rowid,teks,letak,penjelasan) VALUES(?,?,?,?)")
                .map_err(e)?;
            for p in &pasal {
                a.execute(params![entri.slug, p.anchor, p.nomor, p.letak]).map_err(e)?;
                b.execute(params![tx.last_insert_rowid(), p.teks, p.letak, p.penjelasan]).map_err(e)?;
            }
        }
        tx.commit().map_err(e)
    }

    pub fn hapus(&mut self, slug: &str) -> Hasil<()> {
        let tx = self.db.transaction().map_err(e)?;
        hapus_dalam(&tx, slug).map_err(e)?;
        tx.commit().map_err(e)
    }

    /// Kembalikan ruang bekas peraturan yang sudah dihapus ke komputer. Indeks FTS5 masih menyimpan kata yang
    /// dihapus sampai disusun ulang, dan berkas SQLite tidak mengecil tanpa VACUUM.
    pub fn padatkan(&self) -> Hasil<()> {
        self.db.execute_batch("INSERT INTO pasal_cari(pasal_cari) VALUES('rebuild'); VACUUM; PRAGMA wal_checkpoint(TRUNCATE);").map_err(e)
    }

    pub fn baca(&self, slug: &str) -> Hasil<String> {
        let gz: Vec<u8> = self
            .db
            .query_row("SELECT isi FROM peraturan WHERE slug=?", [slug], |r| r.get(0))
            .optional()
            .map_err(e)?
            .ok_or("Peraturan ini belum diunduh.")?;
        let mut s = String::new();
        GzDecoder::new(&gz[..]).read_to_string(&mut s).map_err(|x| x.to_string())?;
        Ok(s)
    }

    /// Cari di semua pasal yang terpasang. Tanda [[ dan ]] di kutipan mengapit kata yang cocok.
    pub fn cari(&self, teks: &str, batas: u32) -> Hasil<HasilCari> {
        let (nomor, sisa) = pisah_nomor(teks);
        let fts = kueri_fts(&sisa);
        if fts.is_empty() && nomor.is_none() {
            return Ok(HasilCari { jumlah: 0, temuan: vec![] });
        }
        let peta = |r: &rusqlite::Row| {
            Ok(Temuan {
                slug: r.get(0)?,
                singkatan: r.get::<_, Option<String>>(1)?.unwrap_or_default(),
                anchor: r.get(2)?,
                nomor: r.get(3)?,
                letak: r.get(4)?,
                kutipan: r.get(5)?,
            })
        };
        let kolom = "p.slug, json_extract(u.info,'$.singkatan'), p.anchor, p.nomor, p.letak";
        // "pasal 28E" = nomor; kata selain itu dicari di nama peraturannya ("pasal 5 kuhp").
        if let Some(n) = nomor {
            let nama = format!("%{}%", sisa.trim().replace(['%', '_'], ""));
            let syarat = "json_extract(u.info,'$.jenis_dokumen') IS NULL AND p.nomor = ?1 COLLATE NOCASE AND (json_extract(u.info,'$.singkatan') || ' ' ||
                json_extract(u.info,'$.judul') || ' uu ' || coalesce(json_extract(u.info,'$.nomor'),'') || '/' ||
                json_extract(u.info,'$.tahun')) LIKE ?2";
            let jumlah = self
                .db
                .query_row(
                    &format!("SELECT count(*) FROM pasal p JOIN peraturan u USING(slug) WHERE {syarat}"),
                    [&n, &nama],
                    |r| r.get(0),
                )
                .map_err(e)?;
            let mut q = self
                .db
                .prepare(&format!(
                    "SELECT {kolom}, substr(c.teks,1,240) FROM pasal p JOIN peraturan u USING(slug)
                     JOIN pasal_cari c ON c.rowid=p.id WHERE {syarat}
                     ORDER BY {PENGUBAH}, CAST(json_extract(u.info,'$.tahun') AS INTEGER) DESC, p.id LIMIT ?3"
                ))
                .map_err(e)?;
            let temuan = q
                .query_map(params![n, nama, batas], peta)
                .map_err(e)?
                .collect::<Result<_, _>>()
                .map_err(e)?;
            return Ok(HasilCari { jumlah, temuan });
        }
        let jumlah = self
            .db
            .query_row(
                &format!(
                    "SELECT count(*) FROM pasal_cari JOIN pasal p ON p.id=pasal_cari.rowid JOIN peraturan u USING(slug)
                     WHERE pasal_cari MATCH ? AND {BUKAN_PUTUSAN}"
                ),
                [&fts],
                |r| r.get(0),
            )
            .map_err(e)?;
        let mut q = self
            .db
            .prepare(&format!(
                "SELECT {kolom}, snippet(pasal_cari,-1,'[[',']]','…',32)
                 FROM pasal_cari JOIN pasal p ON p.id=pasal_cari.rowid JOIN peraturan u USING(slug)
                 WHERE pasal_cari MATCH ? AND {BUKAN_PUTUSAN} ORDER BY bm25(pasal_cari,4.0,6.0,1.0) * (CASE WHEN {PENGUBAH} THEN 0.5 ELSE 1 END) LIMIT ?"
            ))
            .map_err(e)?;
        let temuan = q
            .query_map(params![fts, batas], peta)
            .map_err(e)?
            .collect::<Result<_, _>>()
            .map_err(e)?;
        Ok(HasilCari { jumlah, temuan })
    }
}

fn hapus_dalam(db: &Connection, slug: &str) -> rusqlite::Result<()> {
    db.execute("DELETE FROM pasal_cari WHERE rowid IN (SELECT id FROM pasal WHERE slug=?)", [slug])?;
    db.execute("DELETE FROM pasal WHERE slug=?", [slug])?;
    db.execute("DELETE FROM peraturan WHERE slug=?", [slug])?;
    Ok(())
}

/// Setiap kata harus ada; kata dicocokkan dari awalnya ("curi" menemukan "curian"). "…" = frasa persis.
fn kueri_fts(teks: &str) -> String {
    let mut out = Vec::new();
    for (i, bagian) in teks.split('"').enumerate() {
        let kata: Vec<String> = bagian
            .split(|c: char| !c.is_alphanumeric())
            .filter(|k| !k.is_empty())
            .map(str::to_string)
            .collect();
        if i % 2 == 1 {
            if !kata.is_empty() {
                out.push(format!("\"{}\"", kata.join(" ")));
            }
        } else {
            out.extend(kata.iter().map(|k| format!("\"{k}\"*")));
        }
    }
    out.join(" ")
}

/// "pasal 5 kuhp" -> (Some("5"), "kuhp"); "pencurian" -> (None, "pencurian")
fn pisah_nomor(teks: &str) -> (Option<String>, String) {
    let kata: Vec<&str> = teks.split_whitespace().collect();
    for i in 0..kata.len() {
        let n = kata.get(i + 1).copied().unwrap_or("");
        let nomor = n.starts_with(|c: char| c.is_ascii_digit()) && n.chars().all(|c| c.is_ascii_alphanumeric());
        if kata[i].eq_ignore_ascii_case("pasal") && nomor {
            let sisa = [&kata[..i], &kata[i + 2..]].concat().join(" ");
            return (Some(n.to_string()), sisa);
        }
    }
    (None, teks.to_string())
}

/* ---------- Dari JSON peraturan ke baris indeks ---------- */

struct BarisPasal {
    anchor: String,
    nomor: String,
    letak: String,
    teks: String,
    penjelasan: String,
}

fn larik(v: &Value) -> &[Value] {
    v.as_array().map(Vec::as_slice).unwrap_or(&[])
}

fn str_(m: &Value, k: &str) -> String {
    match &m[k] {
        Value::String(s) => s.clone(),
        Value::Number(n) => n.to_string(),
        _ => String::new(),
    }
}

fn kumpulkan(nodes: &Value, jalur: &mut Vec<String>, out: &mut Vec<BarisPasal>) {
    for n in larik(nodes) {
        if n["jenis"] == "pasal" {
            out.push(baris_pasal(n, jalur));
            continue;
        }
        let (nomor, judul) = (str_(n, "nomor"), str_(n, "judul"));
        let nama = match n["jenis"].as_str() {
            Some("bab") if !nomor.is_empty() => format!("BAB {nomor} · {judul}"),
            Some("buku") => format!("Buku {nomor} · {judul}"),
            _ => judul,
        };
        jalur.push(nama);
        kumpulkan(&n["isi"], jalur, out);
        jalur.pop();
    }
}

fn baris_pasal(p: &Value, jalur: &[String]) -> BarisPasal {
    let nomor = str_(p, "nomor");
    let id = str_(p, "id");
    let mut teks = String::new();
    teks_pasal(p, &mut teks);
    let mut penjelasan = String::new();
    // Penjelasan versi terakhir menggantikan penjelasan asli.
    let akhir = larik(&p["versi"]).iter().rev().find_map(|v| v.get("penjelasan").filter(|x| !larik(x).is_empty()));
    kata_kata(akhir.unwrap_or(&p["penjelasan"]), &mut penjelasan);
    BarisPasal {
        anchor: if id.is_empty() { format!("pasal-{nomor}") } else { id },
        nomor,
        letak: jalur.join(" › "),
        teks,
        penjelasan,
    }
}

fn teks_pasal(p: &Value, out: &mut String) {
    tambah(out, &str_(p, "pembuka"));
    for c in larik(&p["perubahan"]) {
        tambah(out, &str_(c, "instruksi"));
        for x in larik(&c["pasal"]) {
            tambah(out, &format!("Pasal {}", str_(x, "nomor")));
            kata_kata(&x["ayat"], out);
        }
        kata_kata(&c["isi"], out);
    }
    kata_kata(&p["ayat"], out);
    // Butir putusan: alinea dan tabel.
    for b in larik(&p["blok"]) {
        tambah(out, &str_(b, "teks"));
        for sel in larik(&b["tabel"]).iter().flat_map(larik).filter_map(Value::as_str) {
            tambah(out, sel);
        }
    }
}

/// Semua teks di bawah satu simpul, menurut urutan bacanya.
fn kata_kata(v: &Value, out: &mut String) {
    match v {
        Value::Array(a) => a.iter().for_each(|x| kata_kata(x, out)),
        Value::Object(m) => objek(m, out),
        _ => {}
    }
}

fn objek(m: &Map<String, Value>, out: &mut String) {
    for k in ["judul", "teks", "subjudul"] {
        if let Some(Value::String(s)) = m.get(k) {
            tambah(out, s);
        }
    }
    for k in ["ayat", "huruf", "angka", "sub", "sub2", "isi"] {
        if let Some(x) = m.get(k) {
            kata_kata(x, out);
        }
    }
    if let Some(Value::String(s)) = m.get("penutup") {
        tambah(out, s);
    }
}

fn tambah(out: &mut String, s: &str) {
    if !s.is_empty() {
        if !out.is_empty() {
            out.push(' ');
        }
        out.push_str(s);
    }
}

#[cfg(test)]
mod uji {
    use super::*;
    use crate::katalog::{Katalog, Sumber};
    use std::path::PathBuf;

    fn siap() -> (Sumber, Katalog, Perpus) {
        let s = Sumber::Folder(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("paket"));
        let k = Katalog::urai(&s.katalog().unwrap()).unwrap();
        (s, k, Perpus::siapkan(Connection::open_in_memory().unwrap()).unwrap())
    }

    #[test]
    fn semua_peraturan_terpasang_dan_bisa_dibaca() {
        let (s, k, mut p) = siap();
        for e in k.semua() {
            p.pasang(e, &s.berkas(e).unwrap()).unwrap();
            let d: Value = serde_json::from_str(&p.baca(&e.slug).unwrap()).unwrap();
            assert!(!larik(&d["pdf_resmi"]).is_empty(), "{}", e.slug);
            for x in larik(&d["pdf_resmi"]) {
                assert!(crate::katalog::tautan_resmi(x["url"].as_str().unwrap()));
            }
        }
        let ada = p.terpasang().unwrap();
        assert_eq!(ada.len(), k.semua().count());
        assert!(ada.iter().all(|r| r["dipasang"].as_str().unwrap().len() == 19));
        // Putusan terpasang tetapi tidak ikut di pencarian pasal.
        assert!(p.cari("dissenting", 50).unwrap().temuan.iter().all(|t| !t.slug.starts_with("mk-")));
        assert!(p.cari("pencurian", 10).unwrap().jumlah > 3);
        let r = p.cari("pasal 28E", 10).unwrap();
        assert_eq!(r.temuan[0].slug, "uud-1945");
        let r = p.cari("pasal 476 kuhp", 10).unwrap();
        assert_eq!((r.jumlah, r.temuan[0].anchor.as_str()), (1, "pasal-476"));
        // Masukan aneh tidak boleh menjadi galat sintaks FTS.
        for t in ["\"", "a OR", "*", "NEAR(", "pasal", "pasal pasal 1", "'; --", "\"pidana mati"] {
            p.cari(t, 5).unwrap();
        }
    }

    #[test]
    fn pasang_ulang_tidak_menggandakan_dan_hapus_bersih() {
        let (s, k, mut p) = siap();
        let e = k.cari("uu-27-2022").unwrap();
        let isi = s.berkas(e).unwrap();
        p.pasang(e, &isi).unwrap();
        let n = p.cari("data pribadi", 5).unwrap().jumlah;
        p.pasang(e, &isi).unwrap();
        assert_eq!(p.cari("data pribadi", 5).unwrap().jumlah, n);
        p.hapus(&e.slug).unwrap();
        assert_eq!(p.cari("data pribadi", 5).unwrap().jumlah, 0);
        assert!(p.baca(&e.slug).is_err());
        p.padatkan().unwrap();
        p.pasang(e, &isi).unwrap();
        assert_eq!(p.cari("data pribadi", 5).unwrap().jumlah, n);
    }

    #[test]
    fn berkas_rusak_ditolak_dan_versi_lama_tetap() {
        let (s, k, mut p) = siap();
        let e = k.cari("uu-27-2022").unwrap();
        p.pasang(e, &s.berkas(e).unwrap()).unwrap();
        let mut rusak = e.clone();
        rusak.sha256 = "0".repeat(64);
        assert!(s.berkas(&rusak).is_err());
        assert!(p.pasang(e, b"{\"slug\":\"uu-27-2022\",\"isi\":[]}").is_err());
        assert!(p.baca(&e.slug).is_ok());
    }

    #[test]
    fn tautan_resmi_disaring() {
        use crate::katalog::tautan_resmi as t;
        assert!(t("https://peraturan.bpk.go.id/Details/1"));
        assert!(!t("http://peraturan.bpk.go.id/Details/1"));
        assert!(!t("https://evilgo.id/"));
        assert!(!t("https://bpk.go.id.example.com/"));
        assert!(!t("file:///etc/passwd"));
    }
}
