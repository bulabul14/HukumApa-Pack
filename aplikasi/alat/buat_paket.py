#!/usr/bin/env python3
"""Membuat berkas paket HukumApa dari data prototipe.

Pakai: buat_paket.py <folder data> <folder keluaran> [--sebelum katalog-lama.json] [--satu-berkas semua.hukumapa]

Keluaran: katalog.json + satu berkas .json.gz per peraturan. Nomor versi naik
hanya bila isi peraturan berubah dibanding katalog lama. Berhenti dengan galat
bila ada peraturan tanpa tautan PDF resmi atau tidak masuk paket mana pun.
"""
import argparse, gzip, hashlib, json, re, sys, zipfile
from datetime import date
from pathlib import Path

import bukti

FORMAT = 1
# Nama yang tidak boleh ikut terbit, satu per baris. Berkasnya hanya ada di komputer pengelola, tidak di GitHub.
BERKAS_NAMA = Path(__file__).with_name("nama-pribadi.txt")
NAMA_PRIBADI = BERKAS_NAMA.read_text().split("\n") if BERKAS_NAMA.exists() else []
NAMA_PRIBADI = [n.strip() for n in NAMA_PRIBADI if n.strip()]
if not NAMA_PRIBADI:
    print("Peringatan: alat/nama-pribadi.txt tidak ada, jadi nama pribadi tidak diperiksa.", file=sys.stderr)
BPK = "https://peraturan.bpk.go.id/Details/%d"
BPK_KHUSUS = {"uud-1945": 101646, "perubahan-uud-1945": 101646}

SINGKAT = {"Undang-Undang": "UU", "Peraturan Pemerintah": "PP", "Peraturan Presiden": "Perpres"}

PAKET = [
 ("dasar", "Konstitusi", "UUD 1945 dalam satu naskah beserta empat naskah perubahannya.",
  "uud-1945 perubahan-uud-1945"),
 ("pidana", "Hukum Pidana", "KUHP, KUHAP, Tipikor, KPK, Narkotika, Psikotropika, TPKS, PKDRT, dan Perlindungan Anak.",
  "kuhp uu-1-2026 uu-20-2025 uu-8-1981 uu-31-1999 uu-20-2001 uu-30-2002 uu-10-2015 uu-19-2019 uu-35-2009 uu-5-1997 uu-12-2022 uu-23-2004 uu-23-2002 uu-35-2014 uu-17-2016"),
 ("peradilan", "Peradilan dan Kehakiman", "Mahkamah Agung, Mahkamah Konstitusi, Peradilan Umum, Agama, Tata Usaha Negara, Kejaksaan, Advokat, dan Notaris.",
  "uu-48-2009 uu-14-1985 uu-5-2004 uu-3-2009 uu-24-2003 uu-8-2011 uu-4-2014 uu-7-2020 uu-2-1986 uu-8-2004 uu-49-2009 uu-7-1989 uu-3-2006 uu-50-2009 uu-5-1986 uu-9-2004 uu-51-2009 uu-18-2003 uu-16-2004 uu-11-2021 uu-2-2014"),
 ("ciptakerja", "UU Cipta Kerja dan PP Turunannya", "UU Cipta Kerja beserta Peraturan Pemerintah pelaksananya, perubahannya, dan penggantinya.",
  "uu-6-2023 pp-5-2021 pp-6-2021 pp-7-2021 pp-8-2021 pp-9-2021 pp-10-2021 pp-11-2021 pp-12-2021 pp-13-2021 pp-14-2021 pp-15-2021 pp-16-2021 pp-17-2021 pp-18-2021 pp-19-2021 pp-20-2021 pp-21-2021 pp-22-2021 pp-23-2021 pp-24-2021 pp-25-2021 pp-26-2021 pp-27-2021 pp-28-2021 pp-29-2021 pp-30-2021 pp-31-2021 pp-32-2021 pp-33-2021 pp-34-2021 pp-35-2021 pp-36-2021 pp-37-2021 pp-38-2021 pp-39-2021 pp-40-2021 pp-41-2021 pp-42-2021 pp-43-2021 pp-44-2021 pp-45-2021 pp-46-2021 pp-47-2021 pp-48-2021 pp-49-2021 pp-64-2021 pp-44-2022 pp-50-2022 pp-55-2022 pp-11-2023 pp-35-2023 pp-39-2023 pp-40-2023 pp-46-2023 pp-51-2023 pp-52-2023 pp-23-2024 pp-28-2024 pp-30-2024 pp-42-2024 pp-6-2025 pp-25-2025 pp-28-2025 pp-45-2025 pp-48-2025 pp-49-2025 pp-3-2026 pp-8-2026 pp-20-2026 pp-23-2026 pp-34-2026 pp-40-2026"),
 ("ketenagakerjaan", "Ketenagakerjaan dan Jaminan Sosial", "Pelindungan Ketenagakerjaan, pekerja migran, BPJS, dan SJSN.",
  "uu-27-2026 uu-13-2003 uu-18-2017 uu-24-2011 uu-40-2004 uu-6-2023 pp-34-2021 pp-35-2021 pp-36-2021 pp-51-2023 pp-49-2025 pp-37-2021 pp-6-2025 perpres-117-2026"),
 ("pajak", "Perpajakan", "UU KUP, PPh, dan PPN beserta semua undang-undang pengubahnya.",
  "uu-6-1983 uu-7-1983 uu-8-1983 uu-7-1991 uu-10-1994 uu-17-2000 uu-36-2008 uu-9-1994 uu-16-2000 uu-28-2007 uu-16-2009 uu-11-1994 uu-18-2000 uu-42-2009 uu-7-2021 uu-11-2020 uu-6-2023 pp-9-2021 pp-49-2021 pp-44-2022 pp-50-2022 pp-55-2022 pp-20-2026 pp-10-2021 pp-35-2023"),
 ("keluarga", "Keluarga, Pendidikan, dan Kesehatan", "Perkawinan, Penghapusan KDRT, Perlindungan Anak, Kesehatan, Jaminan Kesehatan, Rumah Sakit, Haji dan Umrah, serta Sistem Pendidikan Nasional.",
  "uu-1-1974 uu-16-2019 uu-23-2004 uu-23-2002 uu-35-2014 uu-17-2016 uu-17-2023 uu-36-2009 uu-44-2009 uu-8-2019 uu-14-2025 pp-28-2024 pp-47-2021 pp-38-2021 uu-20-2003 perpres-13-2026 perpres-116-2026 perpres-117-2026"),
 ("digital", "Digital, Data, dan Media", "ITE, Pelindungan Data Pribadi, Telekomunikasi, Penyiaran, Pers, Perfilman, Pos, Hak Cipta, dan Keterbukaan Informasi Publik.",
  "uu-11-2008 uu-19-2016 uu-1-2024 uu-27-2022 uu-36-1999 uu-32-2002 uu-33-2009 uu-38-2009 pp-46-2021 uu-40-1999 uu-14-2008 uu-28-2014"),
 ("pemerintahan", "Pemerintahan dan Pemilu", "Pembentukan Peraturan, Pemilu, Pemerintahan Daerah, Desa, Administrasi Pemerintahan, ASN, Pelayanan Publik, Keterbukaan Informasi Publik, Pengadaan Barang/Jasa, Polri, dan Keimigrasian.",
  "uu-7-2017 uu-7-2023 uu-23-2014 uu-2-2015 uu-9-2015 uu-6-2014 uu-3-2024 uu-30-2014 uu-2-2002 uu-5-2026 uu-6-2011 uu-63-2024 uu-16-2012 pp-6-2021 pp-11-2021 pp-48-2021 pp-40-2023 uu-20-2023 uu-25-2009 uu-14-2008 uu-12-2011 uu-15-2019 uu-13-2022 perpres-16-2018 perpres-12-2021 perpres-46-2025 perpres-108-2025"),
 ("usaha", "Usaha dan Investasi", "Perseroan Terbatas, Kepailitan dan PKPU, BUMN, Perbankan, UMKM, Merek, Paten, Hak Cipta, Penanaman Modal, Perdagangan, Perlindungan Konsumen, dan Pengadaan Barang/Jasa.",
  "uu-40-2007 uu-37-2004 uu-19-2003 uu-1-2025 uu-16-2025 uu-7-1992 uu-10-1998 uu-21-2008 uu-4-2023 uu-25-1992 uu-20-2008 uu-25-2007 uu-7-2014 uu-3-2014 uu-5-1999 uu-20-2016 uu-13-2016 uu-33-2014 uu-39-2009 uu-36-2000 uu-44-2007 uu-37-2000 uu-10-2009 uu-18-2025 uu-11-2019 uu-2-1981 uu-6-2023 pp-28-2025 pp-5-2021 pp-7-2021 pp-8-2021 pp-28-2021 pp-46-2023 pp-29-2021 pp-3-2026 pp-39-2021 pp-42-2024 pp-40-2026 pp-40-2021 pp-41-2021 pp-25-2025 pp-23-2026 pp-42-2021 pp-44-2021 uu-8-1999 uu-28-2014 perpres-16-2018 perpres-12-2021 perpres-46-2025"),
 ("tanah", "Pertanahan, Tata Ruang, dan Bangunan", "Pokok Agraria, Reforma Agraria, Penataan Ruang, Pengadaan Tanah, Perumahan, dan Bangunan Gedung.",
  "uu-5-1960 uu-10-2026 uu-26-2007 pp-34-2026 uu-2-2012 uu-1-2011 uu-20-2011 uu-28-2002 uu-6-2017 uu-2-2017 uu-4-2011 uu-41-2009 pp-21-2021 pp-12-2021 pp-13-2021 pp-14-2021 pp-15-2021 pp-16-2021 pp-18-2021 pp-19-2021 pp-39-2023 pp-20-2021 pp-48-2025 pp-43-2021 pp-45-2021 pp-64-2021"),
 ("sda", "Lingkungan dan Sumber Daya Alam", "Lingkungan Hidup, Kehutanan, Minerba, Migas, Energi, Air, Kelautan, dan Perikanan.",
  "uu-32-2009 uu-41-1999 uu-19-2004 uu-18-2013 uu-4-2009 uu-3-2020 uu-2-2025 uu-22-2001 uu-21-2014 uu-30-2009 uu-10-1997 uu-17-2019 uu-32-2014 uu-27-2007 uu-1-2014 uu-31-2004 uu-45-2009 pp-22-2021 pp-23-2021 pp-8-2026 pp-24-2021 pp-45-2025 pp-25-2021 pp-27-2021 pp-11-2023 pp-30-2024"),
 ("pangan", "Pertanian dan Pangan", "Pangan, Perkebunan, Peternakan, Hortikultura, serta perlindungan petani dan nelayan.",
  "uu-18-2012 uu-39-2014 uu-22-2019 uu-29-2000 uu-13-2010 uu-19-2013 uu-7-2016 uu-18-2009 uu-41-2014 uu-41-2009 pp-26-2021 pp-52-2023"),
 ("perhubungan", "Perhubungan", "Lalu Lintas, Jalan, Perkeretaapian, Pelayaran, dan Penerbangan.",
  "uu-22-2009 uu-38-2004 uu-2-2022 uu-23-2007 uu-17-2008 uu-66-2024 uu-1-2009 pp-17-2021 pp-23-2024 pp-30-2021 pp-31-2021 pp-32-2021 pp-33-2021"),
]

def sumber_uu(teks):
    """'UU 6/2023', 'Perppu 1/2007 (UU 44/2007)', 'UU No. 1 Tahun 2026', 'PP 51/2023' -> [(jenis, nomor, tahun)]"""
    return re.findall(r"\b(UU|PP|Perpres) (?:No\. )?(\d+)(?:/| Tahun )(\d{4})", teks or "")

def kumpul_versi(n, out):
    if isinstance(n, dict):
        for v in n.get("versi") or []:
            for s in sumber_uu(v.get("sumber")):
                out.setdefault(s, None)
        for v in n.values():
            kumpul_versi(v, out)
    elif isinstance(n, list):
        for v in n:
            kumpul_versi(v, out)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("data", type=Path); ap.add_argument("keluar", type=Path)
    ap.add_argument("--sebelum", type=Path)
    ap.add_argument("--satu-berkas", type=Path, help="tulis juga semua peraturan ke satu berkas .hukumapa (untuk flashdisk)")
    a = ap.parse_args()
    baca = lambda p: json.loads(p.read_text("utf-8"))
    daftar = baca(a.data / "daftar.json")
    dirk = baca(a.data / "direktori.json")
    bpk = {(dirk["jenis"][r[0]]["singkat"], str(r[2]), r[3]): r[1] for r in dirk["rows"] if dirk["jenis"][r[0]]["singkat"] in ("UU", "PP", "Perpres")}
    lama = {p["slug"]: p for p in baca(a.sebelum)["peraturan"]} if a.sebelum else {}
    a.keluar.mkdir(parents=True, exist_ok=True)

    lama_putusan = {p["slug"]: p for p in baca(a.sebelum).get("putusan", [])} if a.sebelum else {}

    galat, peraturan = [], []
    manusia = baca(Path(__file__).with_name("bukti-manusia.json"))

    def tulis(d, old):
        """Tulis satu berkas paket; hasilnya kolom katalog tentang berkas itu."""
        mentah = json.dumps(d, ensure_ascii=False, separators=(",", ":"), sort_keys=True).encode()
        if any(n.lower().encode() in mentah.lower() for n in NAMA_PRIBADI):
            galat.append(f"{d['slug']}: memuat nama pribadi")
        gz = gzip.compress(mentah, 9, mtime=0)
        sha = hashlib.sha256(gz).hexdigest()
        versi = 1 if not old else old["versi"] + (old["sha256"] != sha)
        berkas = f"{d['slug']}-v{versi}.json.gz"
        (a.keluar / berkas).write_bytes(gz)
        return {"versi": versi, "berkas": berkas, "ukuran": len(gz), "ukuran_asli": len(mentah), "sha256": sha}

    slugs = {r["slug"] for r in daftar}
    terpakai = set()
    paket = []
    for pid, nama, desk, isi in PAKET:
        isi = isi.split()
        galat += [f"paket {pid}: slug tidak ada: {s}" for s in isi if s not in slugs]
        terpakai |= set(isi)
        paket.append({"id": pid, "nama": nama, "deskripsi": desk, "isi": isi})
    galat += [f"{s}: belum masuk paket" for s in sorted(slugs - terpakai)]

    for r in daftar:
        slug = r["slug"]
        d = baca(a.data.parent / r["file"])
        utama = r.get("bpk_id") or d.get("bpk_id") or BPK_KHUSUS.get(slug) or (r["jenis"] == "Undang-Undang" and bpk.get(("UU", str(r["nomor"]), r["tahun"])))
        # Peraturan yang belum ada di JDIH BPK memakai salinan resmi di JDIH Kementerian Sekretariat Negara.
        naskah = BPK % utama if utama else d.get("pdf_jdih")
        if not naskah:
            galat.append(f"{slug}: tidak punya tautan PDF resmi"); continue
        nama = lambda j, n, t: f"{j} Nomor {n} Tahun {t}"
        pdf = [{"judul": SINGKAT.get(r["jenis"], r["jenis"]) + f' Nomor {r["nomor"]} Tahun {r["tahun"]}' if r["nomor"] else r["singkatan"], "url": naskah, "peran": "naskah"}]
        if not r["perubahan"] or not d.get("mengubah"):
            versi = {}; kumpul_versi(d["isi"], versi)
            for j, n, t in sorted(versi, key=lambda x: (int(x[2]), int(x[1]))):
                i = bpk.get((j, n, int(t)))
                if i and i != utama:
                    pdf.append({"judul": nama(j, n, t), "url": BPK % i, "peran": "pengubah"})
        d["sumber"] = re.sub(rf" (yang dikirim|dari|buatan) ({'|'.join(map(re.escape, NAMA_PRIBADI))})\b", "", d.get("sumber") or "") if NAMA_PRIBADI else d.get("sumber") or ""
        d.update(format=FORMAT, slug=slug, pdf_resmi=pdf)
        peraturan.append({
            **{k: r.get(k) for k in ("slug", "jenis", "nomor", "tahun", "singkatan", "judul", "status", "perubahan", "pasal", "angka")},
            "bpk_id": utama or None, "pdf": naskah, **tulis(d, lama.get(slug))})
        p, dulu = peraturan[-1], lama.get(slug) or {}
        # Tanggal pemeriksaan hanya maju kalau teks atau hasilnya berubah.
        p["bukti"] = bukti.tingkat(d, manusia, (dulu.get("bukti") or {}).get("tanggal", "") if dulu.get("versi") == p["versi"] else date.today().isoformat())
        if not p["bukti"]["tanggal"] or {**p["bukti"], "tanggal": ""} != {**(dulu.get("bukti") or {}), "tanggal": ""}:
            p["bukti"]["tanggal"] = p["bukti"]["tanggal"] if p["bukti"]["tingkat"] == "manusia" else date.today().isoformat()
    # Putusan: data-putusan/*.json di sebelah folder data. Daftarnya terpisah supaya aplikasi lama mengabaikannya.
    putusan = []
    for f in sorted((a.data.parent / "data-putusan").glob("*.json")):
        d = baca(f)
        d["format"] = FORMAT
        if d["slug"] != f.stem or not d.get("pdf_resmi"):
            galat.append(f"{f.name}: slug tidak cocok atau tidak punya tautan PDF resmi"); continue
        putusan.append({**{k: d[k] for k in ("slug", "jenis_dokumen", "jenis", "nomor", "tahun", "tanggal", "singkatan", "judul", "hasil", "pokok")},
                        **({"kategori": d["kategori"]} if "kategori" in d else {}),  # putusan pengadilan: "yurisprudensi" atau "penting"
                        "pdf": d["pdf_resmi"][0]["url"], **tulis(d, lama_putusan.get(d["slug"]))})
    putusan.sort(key=lambda p: -p["tahun"])
    if galat:
        sys.exit("\n".join(galat))
    kat = {"format": FORMAT, "terbit": date.today().isoformat(), "paket": paket, "peraturan": peraturan, "putusan": putusan}
    (a.keluar / "katalog.json").write_text(json.dumps(kat, ensure_ascii=False, indent=1), "utf-8")
    if a.satu_berkas:
        with zipfile.ZipFile(a.satu_berkas, "w") as z:
            for n in ["katalog.json"] + [p["berkas"] for p in peraturan + putusan]:
                z.write(a.keluar / n, n)
    print(len(paket), "paket,", len(peraturan), "peraturan,", len(putusan), "putusan,", sum(p["ukuran"] for p in peraturan + putusan) // 1024, "KB")

if __name__ == "__main__":
    main()
