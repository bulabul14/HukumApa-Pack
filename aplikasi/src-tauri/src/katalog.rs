//! Katalog paket dan tempat mengambil berkasnya (bawaan aplikasi atau alamat HTTPS seperti GitHub Releases).
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::io::Read;
use std::path::PathBuf;
use std::time::Duration;
use url::Url;

pub const FORMAT: u32 = 1;
const MAKS_KATALOG: u64 = 16 << 20;
const MAKS_BERKAS: u64 = 32 << 20;
const MAKS_ISI: u64 = 128 << 20;

pub type Hasil<T> = Result<T, String>;

#[derive(Clone, Serialize, Deserialize)]
pub struct Katalog {
    pub format: u32,
    pub terbit: String,
    pub paket: Vec<Paket>,
    pub peraturan: Vec<Entri>,
    /// Putusan pengadilan. Terpisah dari `peraturan` supaya aplikasi lama (sebelum 0.4) mengabaikannya.
    #[serde(default)]
    pub putusan: Vec<Entri>,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct Paket {
    pub id: String,
    pub nama: String,
    pub deskripsi: String,
    pub isi: Vec<String>,
}

/// Satu peraturan atau putusan di katalog. Kolom tampilan (judul, status, dst.) dibawa apa adanya di `lain`.
#[derive(Clone, Serialize, Deserialize)]
pub struct Entri {
    pub slug: String,
    pub versi: u32,
    pub berkas: String,
    pub ukuran: u64,
    pub sha256: String,
    pub pdf: String,
    #[serde(flatten)]
    pub lain: serde_json::Map<String, serde_json::Value>,
}

impl Katalog {
    pub fn urai(teks: &[u8]) -> Hasil<Self> {
        // Periksa nomor format dulu, supaya katalog dari masa depan memberi pesan yang jelas.
        let v: serde_json::Value =
            serde_json::from_slice(teks).map_err(|_| "Katalog tidak bisa dibaca.".to_string())?;
        match v["format"].as_u64() {
            Some(f) if f == FORMAT as u64 => {}
            Some(f) if f > FORMAT as u64 => {
                return Err("Katalog ini memerlukan HukumApa versi lebih baru.".into())
            }
            _ => return Err("Berkas ini bukan katalog HukumApa.".into()),
        }
        let k: Katalog =
            serde_json::from_value(v).map_err(|e| format!("Isi katalog tidak lengkap: {e}"))?;
        for e in k.semua() {
            if !slug_sah(&e.slug) {
                return Err(format!("Katalog memuat nama yang tidak sah: {}", e.slug));
            }
            if !tautan_resmi(&e.pdf) {
                return Err(format!("{} tidak punya tautan PDF resmi yang sah.", e.slug));
            }
        }
        Ok(k)
    }

    pub fn cari(&self, slug: &str) -> Option<&Entri> {
        self.semua().find(|e| e.slug == slug)
    }

    /// Peraturan lalu putusan.
    pub fn semua(&self) -> impl Iterator<Item = &Entri> {
        self.peraturan.iter().chain(&self.putusan)
    }
}

pub fn slug_sah(s: &str) -> bool {
    !s.is_empty() && s.len() < 100 && s.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

/// Hanya situs pemerintah (.go.id) dan Mahkamah Konstitusi yang boleh dibuka sebagai sumber resmi.
pub fn tautan_resmi(alamat: &str) -> bool {
    let Ok(u) = Url::parse(alamat) else { return false };
    let host = u.host_str().unwrap_or("");
    u.scheme() == "https"
        && u.username().is_empty()
        && (host.ends_with(".go.id") || host == "mkri.id" || host.ends_with(".mkri.id"))
}

#[derive(Clone)]
pub enum Sumber {
    Folder(PathBuf),
    Web(Url),
}

impl Sumber {
    pub fn web(alamat: &str) -> Hasil<Self> {
        let u = Url::parse(alamat.trim()).map_err(|_| "Alamat katalog tidak sah.".to_string())?;
        if !aman(&u) {
            return Err("Alamat katalog harus diawali https://".into());
        }
        Ok(Sumber::Web(u))
    }

    pub fn katalog(&self) -> Hasil<Vec<u8>> {
        match self {
            Sumber::Folder(d) => std::fs::read(d.join("katalog.json"))
                .map_err(|e| format!("Katalog bawaan tidak terbaca: {e}")),
            Sumber::Web(u) => ambil(u, MAKS_KATALOG),
        }
    }

    /// Ambil berkas satu peraturan, periksa ukuran dan SHA-256, lalu kembalikan JSON-nya.
    pub fn berkas(&self, e: &Entri) -> Hasil<Vec<u8>> {
        if e.ukuran > MAKS_BERKAS {
            return Err(format!("Berkas {} terlalu besar.", e.slug));
        }
        let data = match self {
            Sumber::Folder(d) => {
                if e.berkas.contains(['/', '\\']) {
                    return Err("Nama berkas paket tidak sah.".into());
                }
                std::fs::read(d.join(&e.berkas)).map_err(|x| format!("{}: {x}", e.berkas))?
            }
            Sumber::Web(u) => {
                // `berkas` boleh nama saja (di sebelah katalog) atau alamat lengkap (rilis lain).
                let a = u.join(&e.berkas).map_err(|_| "Alamat berkas tidak sah.".to_string())?;
                if !aman(&a) {
                    return Err("Alamat berkas harus https.".into());
                }
                ambil(&a, e.ukuran)?
            }
        };
        periksa(e, &data)?;
        buka_gzip(&data)
    }
}

pub fn periksa(e: &Entri, data: &[u8]) -> Hasil<()> {
    let sha: String = Sha256::digest(data).iter().map(|b| format!("{b:02x}")).collect();
    if data.len() as u64 != e.ukuran || !sha.eq_ignore_ascii_case(&e.sha256) {
        return Err(format!(
            "Berkas {} rusak atau berbeda dari katalog, jadi tidak dipasang. Muat ulang katalog lalu coba lagi.",
            e.slug
        ));
    }
    Ok(())
}

pub fn buka_gzip(data: &[u8]) -> Hasil<Vec<u8>> {
    let mut isi = Vec::new();
    flate2::read::GzDecoder::new(data)
        .take(MAKS_ISI + 1)
        .read_to_end(&mut isi)
        .map_err(|_| "Berkas peraturan tidak bisa dibuka.".to_string())?;
    if isi.len() as u64 > MAKS_ISI {
        return Err("Isi berkas peraturan terlalu besar.".into());
    }
    Ok(isi)
}

fn aman(u: &Url) -> bool {
    // http hanya untuk mencoba di komputer sendiri.
    u.scheme() == "https" || (u.scheme() == "http" && matches!(u.host_str(), Some("localhost" | "127.0.0.1")))
}

fn ambil(u: &Url, maks: u64) -> Hasil<Vec<u8>> {
    let agen: ureq::Agent = ureq::Agent::config_builder()
        .timeout_connect(Some(Duration::from_secs(15)))
        .timeout_global(Some(Duration::from_secs(120)))
        .build()
        .into();
    let mut r = agen.get(u.as_str()).call().map_err(|e| match e {
        ureq::Error::StatusCode(404) => format!("Tidak ditemukan di sumber unduhan: {u}"),
        ureq::Error::StatusCode(k) => format!("Sumber unduhan menjawab dengan galat {k}."),
        _ => "Tidak bisa menghubungi sumber unduhan. Periksa sambungan internet.".to_string(),
    })?;
    r.body_mut()
        .with_config()
        .limit(maks + 1)
        .read_to_vec()
        .map_err(|e| format!("Unduhan terputus: {e}"))
}
