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

SINGKAT = {"Undang-Undang": "UU", "Peraturan Pemerintah": "PP", "Peraturan Presiden": "Perpres", "Peraturan Mahkamah Konstitusi": "Peraturan MK"}

PAKET = [
 ("dasar", "Konstitusi", "UUD 1945 dalam satu naskah beserta empat naskah perubahannya.",
  "uud-1945 perubahan-uud-1945 uu-11-2005 uu-12-2005"),
 ("pidana", "Hukum Pidana", "KUHP, KUHAP, Tipikor, KPK, Narkotika, Psikotropika, TPKS, PKDRT, dan Perlindungan Anak.",
  "kuhp uu-1-2026 uu-20-2025 uu-8-1981 uu-31-1999 uu-20-2001 uu-30-2002 uu-10-2015 uu-19-2019 uu-35-2009 uu-5-1997 uu-12-2022 uu-23-2004 uu-23-2002 uu-35-2014 uu-17-2016 pp-44-2010 pp-25-2011 pp-40-2013 pp-43-2017 pp-5-2023 uu-46-2009 uu-28-1999 uu-39-1999 uu-44-2008 uu-9-1998 uu-22-2022 uu-5-2021 uu-5-2020 uu-6-2019 uu-10-2019 uu-5-2018 uu-12-2017 uu-13-2015 uu-8-2014 uu-9-2014 uu-10-2014 uu-9-2013 uu-3-2012 uu-5-2012 uu-10-2012 uu-3-2010 uu-5-2010 uu-8-2010 uu-5-2009 uu-14-2009 uu-15-2009 uu-15-2008 uu-40-2008 uu-21-2007 uu-1-2006 uu-5-2006 uu-6-2006 uu-7-2006 uu-8-2006 uu-15-2003 uu-16-2003 uu-25-2003 uu-15-2002 uu-22-2002 uu-11-1980 uu-5-1998 uu-20-1946 pp-27-1983 pp-58-2010 pp-92-2015 pp-32-1999 pp-28-2006 pp-99-2012 perpres-54-2018"),
 ("peradilan", "Peradilan dan Kehakiman", "Mahkamah Agung, Mahkamah Konstitusi, Peradilan Umum, Agama, Tata Usaha Negara, Kejaksaan, Advokat, dan Notaris.",
  "uu-48-2009 uu-14-1985 uu-5-2004 uu-3-2009 uu-24-2003 uu-8-2011 uu-4-2014 uu-7-2020 peraturan-mk-7-2025 uu-2-1986 uu-8-2004 uu-49-2009 uu-7-1989 uu-3-2006 uu-50-2009 uu-5-1986 uu-9-2004 uu-51-2009 uu-18-2003 uu-16-2004 uu-11-2021 uu-2-2014 pp-83-2008 pp-36-2011 pp-94-2012 pp-74-2016 pp-40-2022 pp-44-2024 uu-30-1999 uu-3-2026 uu-8-2021 uu-9-2021 uu-10-2021 uu-31-2014 uu-11-2012 uu-16-2011 uu-18-2011 uu-13-2006 uu-4-2005 uu-5-2005 uu-6-2005 uu-7-2005 uu-4-2004 uu-11-2004 uu-12-2004 uu-13-2004 uu-14-2004 uu-22-2004 uu-27-2004 uu-30-2004 uu-14-2002 uu-26-2000 uu-31-1997 uu-20-1947"),
 ("ciptakerja", "UU Cipta Kerja dan PP Turunannya", "UU Cipta Kerja beserta Peraturan Pemerintah pelaksananya, perubahannya, dan penggantinya.",
  "uu-6-2023 pp-5-2021 pp-6-2021 pp-7-2021 pp-8-2021 pp-9-2021 pp-10-2021 pp-11-2021 pp-12-2021 pp-13-2021 pp-14-2021 pp-15-2021 pp-16-2021 pp-17-2021 pp-18-2021 pp-19-2021 pp-20-2021 pp-21-2021 pp-22-2021 pp-23-2021 pp-24-2021 pp-25-2021 pp-26-2021 pp-27-2021 pp-28-2021 pp-29-2021 pp-30-2021 pp-31-2021 pp-32-2021 pp-33-2021 pp-34-2021 pp-35-2021 pp-36-2021 pp-37-2021 pp-38-2021 pp-39-2021 pp-40-2021 pp-41-2021 pp-42-2021 pp-43-2021 pp-44-2021 pp-45-2021 pp-46-2021 pp-47-2021 pp-48-2021 pp-49-2021 pp-64-2021 pp-44-2022 pp-50-2022 pp-55-2022 pp-11-2023 pp-35-2023 pp-39-2023 pp-40-2023 pp-46-2023 pp-51-2023 pp-52-2023 pp-23-2024 pp-28-2024 pp-30-2024 pp-42-2024 pp-6-2025 pp-25-2025 pp-28-2025 pp-45-2025 pp-48-2025 pp-49-2025 pp-3-2026 pp-8-2026 pp-20-2026 pp-23-2026 pp-34-2026 pp-40-2026"),
 ("ketenagakerjaan", "Ketenagakerjaan dan Jaminan Sosial", "Pelindungan Ketenagakerjaan, pekerja migran, BPJS, dan SJSN.",
  "uu-27-2026 uu-13-2003 uu-18-2017 uu-24-2011 uu-40-2004 uu-6-2023 pp-34-2021 pp-35-2021 pp-36-2021 pp-51-2023 pp-49-2025 pp-37-2021 pp-6-2025 perpres-117-2026 pp-15-2007 pp-50-2012 pp-101-2012 pp-33-2013 pp-82-2013 pp-83-2013 pp-85-2013 pp-86-2013 pp-87-2013 pp-88-2013 pp-76-2015 pp-84-2015 pp-53-2018 pp-22-2022 pp-59-2022 uu-2-2004 uu-7-1981 uu-2-2026 uu-14-2019 uu-15-2016 uu-6-2012 uu-13-2011 uu-11-2009 uu-29-2009 uu-1-2008 uu-2-2005 uu-39-2004 uu-21-2003 uu-1-2000 uu-21-2000 uu-28-2000 uu-1-1970 uu-15-1997 uu-19-1999 uu-20-1999 uu-21-1999 uu-11-1969 uu-23-1948"),
 ("pajak", "Perpajakan", "UU KUP, PPh, dan PPN beserta semua undang-undang pengubahnya.",
  "uu-6-1983 uu-7-1983 uu-8-1983 uu-7-1991 uu-10-1994 uu-17-2000 uu-36-2008 uu-9-1994 uu-16-2000 uu-28-2007 uu-16-2009 uu-11-1994 uu-18-2000 uu-42-2009 uu-7-2021 uu-11-2020 uu-6-2023 pp-9-2021 pp-49-2021 pp-44-2022 pp-50-2022 pp-55-2022 pp-20-2026 pp-10-2021 pp-35-2023 pp-41-2026 pp-134-2000 pp-80-2007 pp-81-2007 pp-27-2008 pp-51-2008 pp-80-2008 pp-18-2009 pp-40-2009 pp-60-2010 pp-79-2010 pp-80-2010 pp-93-2010 pp-94-2010 pp-74-2011 pp-1-2012 pp-31-2012 pp-41-2013 pp-46-2013 pp-47-2013 pp-77-2013 pp-15-2015 pp-18-2015 pp-27-2017 pp-34-2017 pp-36-2017 pp-45-2019 pp-93-2021 pp-9-2022 uu-10-2020 uu-9-2017 uu-11-2016 uu-28-2009 uu-19-2000 uu-20-2000 uu-34-2000 uu-19-1997 pp-58-2023"),
 ("keluarga", "Keluarga, Pendidikan, dan Kesehatan", "Perkawinan, Penghapusan KDRT, Perlindungan Anak, Kesehatan, Jaminan Kesehatan, Rumah Sakit, Haji dan Umrah, serta Sistem Pendidikan Nasional.",
  "uu-1-1974 uu-16-2019 uu-23-2004 uu-23-2002 uu-35-2014 uu-17-2016 uu-17-2023 uu-36-2009 uu-44-2009 uu-8-2019 uu-14-2025 pp-28-2024 pp-47-2021 pp-38-2021 uu-20-2003 perpres-13-2026 perpres-116-2026 perpres-117-2026 pp-54-2007 pp-55-2007 pp-47-2008 pp-18-2009 pp-14-2010 pp-17-2010 pp-66-2010 pp-7-2011 pp-33-2012 pp-101-2012 pp-109-2012 pp-49-2013 pp-82-2013 pp-87-2013 pp-46-2014 pp-61-2014 pp-66-2014 pp-76-2015 pp-84-2015 pp-43-2017 pp-44-2017 pp-53-2018 pp-8-2022 uu-8-2016 uu-12-2012 uu-18-2019 uu-5-2017 uu-11-2022 uu-4-2024 uu-23-2022 uu-4-2019 uu-1-2018 uu-6-2018 uu-3-2017 uu-18-2014 uu-36-2014 uu-38-2014 uu-20-2013 uu-9-2012 uu-19-2011 uu-11-2010 uu-12-2010 uu-9-2009 uu-34-2009 uu-40-2009 uu-52-2009 uu-13-2008 uu-43-2007 uu-3-2005 uu-14-2005 uu-29-2004 uu-13-1998 uu-4-1979 uu-22-1946 uu-7-1984 uu-9-1961 uu-8-1990 pp-9-1975 pp-42-2006 pp-25-2018 pp-10-1983 pp-45-1990"),
 ("digital", "Digital, Data, dan Media", "ITE, Pelindungan Data Pribadi, Telekomunikasi, Penyiaran, Pers, Perfilman, Pos, Hak Cipta, dan Keterbukaan Informasi Publik.",
  "uu-11-2008 uu-19-2016 uu-1-2024 uu-27-2022 uu-36-1999 uu-32-2002 uu-33-2009 uu-38-2009 pp-46-2021 uu-40-1999 uu-14-2008 uu-28-2014 pp-61-2010 pp-82-2012 pp-15-2013 pp-56-2022 uu-28-2026 uu-4-2021 uu-13-2018 pp-71-2019 pp-80-2019 pp-56-2021 perpres-27-2026 perpres-95-2018"),
 ("pemerintahan", "Pemerintahan dan Pemilu", "Pembentukan Peraturan, Pemilu, Pemerintahan Daerah, Desa, Administrasi Pemerintahan, ASN, Pelayanan Publik, Keterbukaan Informasi Publik, Pengadaan Barang/Jasa, Polri, dan Keimigrasian.",
  "uu-7-2017 uu-7-2023 uu-23-2014 uu-2-2015 uu-9-2015 uu-6-2014 uu-3-2024 uu-30-2014 uu-2-2002 uu-5-2026 uu-6-2011 uu-63-2024 uu-16-2012 pp-6-2021 pp-11-2021 pp-48-2021 pp-40-2023 uu-20-2023 uu-25-2009 uu-14-2008 uu-12-2011 uu-15-2019 uu-13-2022 perpres-16-2018 perpres-12-2021 perpres-46-2025 perpres-108-2025 pp-23-2007 pp-68-2008 pp-42-2010 pp-61-2010 pp-43-2012 pp-96-2012 pp-31-2013 pp-43-2014 pp-76-2014 pp-26-2016 pp-27-2016 pp-12-2017 pp-18-2017 pp-38-2017 pp-45-2017 pp-60-2017 pp-61-2017 pp-2-2018 pp-4-2018 pp-52-2018 pp-51-2020 pp-19-2022 pp-1-2023 uu-24-2009 uu-17-2014 uu-16-2017 uu-59-2024 uu-61-2024 uu-64-2024 uu-21-2023 uu-3-2022 uu-6-2020 uu-13-2019 uu-2-2018 uu-10-2016 uu-1-2015 uu-8-2015 uu-5-2014 uu-22-2014 uu-42-2014 uu-17-2013 uu-24-2013 uu-8-2012 uu-2-2011 uu-15-2011 uu-9-2010 uu-17-2009 uu-20-2009 uu-27-2009 uu-43-2009 uu-2-2008 uu-10-2008 uu-12-2008 uu-37-2008 uu-38-2008 uu-39-2008 uu-42-2008 uu-17-2007 uu-22-2007 uu-10-2006 uu-19-2006 uu-23-2006 uu-8-2005 uu-10-2004 uu-20-2004 uu-25-2004 uu-32-2004 uu-12-2003 uu-22-2003 uu-23-2003 uu-31-2002 uu-4-2000 uu-24-2000 uu-25-2000 uu-16-1997 uu-11-1969 uu-7-1978 uu-12-1980 uu-13-1946 pp-16-2026 pp-94-2021 pp-11-2017 pp-17-2020 pp-12-2019 pp-18-2016 pp-72-2019 perpres-95-2018 perpres-54-2018"),
 ("usaha", "Usaha dan Investasi", "Perseroan Terbatas, Kepailitan dan PKPU, BUMN, Perbankan, UMKM, Merek, Paten, Hak Cipta, Penanaman Modal, Perdagangan, Perlindungan Konsumen, dan Pengadaan Barang/Jasa.",
  "uu-40-2007 uu-37-2004 uu-19-2003 uu-1-2025 uu-16-2025 uu-7-1992 uu-10-1998 uu-21-2008 uu-4-2023 uu-25-1992 uu-20-2008 uu-25-2007 uu-7-2014 uu-3-2014 uu-5-1999 uu-20-2016 uu-13-2016 uu-33-2014 uu-39-2009 uu-36-2000 uu-44-2007 uu-37-2000 uu-10-2009 uu-18-2025 uu-11-2019 uu-2-1981 uu-6-2023 pp-28-2025 pp-5-2021 pp-7-2021 pp-8-2021 pp-28-2021 pp-46-2023 pp-29-2021 pp-3-2026 pp-39-2021 pp-42-2024 pp-40-2026 pp-40-2021 pp-41-2021 pp-25-2025 pp-23-2026 pp-42-2021 pp-44-2021 uu-8-1999 uu-28-2014 perpres-16-2018 perpres-12-2021 perpres-46-2025 pp-57-2010 pp-2-2011 pp-43-2011 pp-50-2011 pp-47-2012 pp-52-2012 pp-72-2012 pp-17-2013 pp-65-2014 pp-76-2014 pp-14-2015 pp-24-2015 pp-6-2016 pp-7-2016 pp-13-2016 pp-2-2017 pp-29-2017 pp-52-2018 pp-5-2023 pp-47-2024 pp-34-2025 uu-42-1999 uu-16-2001 uu-4-2026 uu-65-2024 uu-24-2022 uu-25-2022 uu-1-2021 uu-1-2020 uu-24-2019 uu-17-2017 uu-11-2014 uu-20-2014 uu-17-2012 uu-9-2011 uu-10-2011 uu-9-2006 uu-28-2004 uu-18-2002 uu-19-2002 uu-14-2001 uu-15-2001 uu-30-2000 uu-31-2000 uu-32-2000 uu-32-1997 uu-8-1997 uu-7-1994 uu-4-1996 uu-1-1987"),
 ("tanah", "Pertanahan, Tata Ruang, dan Bangunan", "Pokok Agraria, Reforma Agraria, Penataan Ruang, Pengadaan Tanah, Perumahan, dan Bangunan Gedung.",
  "uu-5-1960 uu-10-2026 uu-26-2007 pp-34-2026 uu-2-2012 uu-1-2011 uu-20-2011 uu-28-2002 uu-6-2017 uu-2-2017 uu-4-2011 uu-41-2009 pp-21-2021 pp-12-2021 pp-13-2021 pp-14-2021 pp-15-2021 pp-16-2021 pp-18-2021 pp-19-2021 pp-39-2023 pp-20-2021 pp-48-2025 pp-43-2021 pp-45-2021 pp-64-2021 pp-6-2007 pp-26-2008 pp-15-2010 pp-68-2010 pp-1-2011 pp-25-2012 pp-30-2012 pp-8-2013 pp-9-2014 pp-88-2014 pp-83-2015 pp-14-2016 pp-13-2017 uu-4-2016 uu-4-1996 uu-2-1960 uu-20-1961 perppu-51-1960 pp-24-1997 pp-37-1998 pp-24-2016 perpres-4-2026"),
 ("sda", "Lingkungan dan Sumber Daya Alam", "Lingkungan Hidup, Kehutanan, Minerba, Migas, Energi, Air, Kelautan, dan Perikanan.",
  "uu-32-2009 uu-41-1999 uu-19-2004 uu-18-2013 uu-4-2009 uu-3-2020 uu-2-2025 uu-22-2001 uu-21-2014 uu-30-2009 uu-10-1997 uu-17-2019 uu-32-2014 uu-27-2007 uu-1-2014 uu-31-2004 uu-45-2009 pp-22-2021 pp-23-2021 pp-8-2026 pp-24-2021 pp-45-2025 pp-25-2021 pp-27-2021 pp-11-2023 pp-30-2024 pp-43-2006 pp-60-2007 pp-30-2008 pp-76-2008 pp-46-2009 pp-7-2010 pp-10-2010 pp-12-2010 pp-21-2010 pp-22-2010 pp-23-2010 pp-24-2010 pp-55-2010 pp-62-2010 pp-64-2010 pp-72-2010 pp-78-2010 pp-27-2012 pp-42-2012 pp-54-2012 pp-62-2012 pp-9-2013 pp-61-2013 pp-2-2014 pp-62-2014 pp-71-2014 pp-28-2016 pp-57-2016 pp-7-2017 pp-28-2017 pp-46-2017 pp-52-2022 uu-5-1990 uu-32-2024 uu-16-2023 uu-11-2017 uu-16-2016 uu-26-2014 uu-37-2014 uu-10-2013 uu-11-2013 uu-19-2009 uu-31-2009 uu-18-2008 uu-30-2007 uu-7-2004 uu-17-2004 uu-21-2004 uu-27-2003 uu-20-2002 uu-5-1983 uu-16-1964 perpres-94-2026"),
 ("pangan", "Pertanian dan Pangan", "Pangan, Perkebunan, Peternakan, Hortikultura, serta perlindungan petani dan nelayan.",
  "uu-18-2012 uu-39-2014 uu-22-2019 uu-29-2000 uu-13-2010 uu-19-2013 uu-7-2016 uu-18-2009 uu-41-2014 uu-41-2009 pp-26-2021 pp-52-2023 pp-1-2011 pp-48-2011 pp-25-2012 pp-30-2012 pp-41-2012 pp-95-2012 pp-6-2013 pp-25-2014 pp-47-2014 pp-17-2015 pp-24-2015 pp-13-2016 pp-3-2017 pp-34-2024 uu-21-2019 uu-21-2009 uu-4-2006 uu-16-2006 uu-18-2004 uu-16-1964 perpres-4-2026"),
 ("perhubungan", "Perhubungan", "Lalu Lintas, Jalan, Perkeretaapian, Pelayaran, dan Penerbangan.",
  "uu-22-2009 uu-38-2004 uu-2-2022 uu-23-2007 uu-17-2008 uu-66-2024 uu-1-2009 pp-17-2021 pp-23-2024 pp-30-2021 pp-31-2021 pp-32-2021 pp-33-2021 pp-34-2006 pp-72-2009 pp-5-2010 pp-20-2010 pp-21-2010 pp-8-2011 pp-22-2011 pp-32-2011 pp-37-2011 pp-40-2012 pp-55-2012 pp-62-2013 pp-79-2013 pp-65-2014 pp-74-2014 pp-61-2016 uu-21-2025 uu-21-2013 uu-16-2002 uu-33-1964 uu-34-1964 perpres-27-2026"),
 ("pmn", "Penyertaan Modal Negara di BUMN", "Peraturan Pemerintah tentang penyertaan modal negara, perubahan kepemilikan saham, dan penjualan saham negara di BUMN.",
  "pp-52-2007 pp-53-2007 pp-35-2009 pp-75-2009 pp-77-2009 pp-78-2009 pp-49-2010 pp-63-2010 pp-67-2010 pp-74-2010 pp-75-2010 pp-81-2010 pp-82-2010 pp-85-2010 pp-86-2010 pp-87-2010 pp-88-2010 pp-89-2010 pp-3-2011 pp-4-2011 pp-20-2011 pp-42-2011 pp-53-2011 pp-54-2011 pp-55-2011 pp-58-2011 pp-59-2011 pp-61-2011 pp-62-2011 pp-71-2011 pp-72-2011 pp-73-2011 pp-76-2011 pp-77-2011 pp-78-2011 pp-79-2011 pp-5-2012 pp-6-2012 pp-34-2012 pp-35-2012 pp-36-2012 pp-63-2012 pp-66-2012 pp-67-2012 pp-68-2012 pp-69-2012 pp-70-2012 pp-75-2012 pp-76-2012 pp-86-2012 pp-87-2012 pp-98-2012 pp-104-2012 pp-107-2012 pp-108-2012 pp-110-2012 pp-111-2012 pp-112-2012 pp-113-2012 pp-114-2012 pp-115-2012 pp-116-2012 pp-10-2013 pp-11-2013 pp-12-2013 pp-13-2013 pp-14-2013 pp-16-2013 pp-35-2013 pp-36-2013 pp-37-2013 pp-39-2013 pp-44-2013 pp-50-2013 pp-72-2013 pp-80-2013 pp-81-2013 pp-91-2013 pp-6-2014 pp-7-2014 pp-8-2014 pp-26-2014 pp-72-2014 pp-98-2014 pp-99-2014 pp-100-2014 pp-1-2015 pp-12-2015 pp-25-2015 pp-27-2015 pp-28-2015 pp-29-2015 pp-17-2016 pp-50-2016 pp-62-2016 pp-65-2016 pp-66-2016 pp-67-2016 pp-68-2016 pp-69-2016 pp-70-2016 pp-84-2016 pp-85-2016 pp-86-2016 pp-87-2016 pp-88-2016 pp-89-2016 pp-90-2016 pp-91-2016 pp-92-2016 pp-93-2016 pp-97-2016 pp-98-2016 pp-15-2017 pp-16-2017 pp-47-2017 pp-50-2017 pp-56-2017 pp-57-2017 pp-58-2017 pp-59-2017 pp-62-2017 pp-63-2017 pp-64-2017 pp-6-2018 pp-55-2020 pp-89-2021 pp-32-2022 pp-34-2022 pp-43-2022 pp-45-2022 pp-46-2022 pp-47-2022 pp-48-2022 pp-51-2022 pp-53-2022 pp-54-2022 pp-3-2023 pp-44-2005 pp-72-2016"),
 ("keuangan", "Keuangan Negara, Perbankan, dan Kepabeanan", "Keuangan Negara, Perbendaharaan, BPK, HKPD, Bank Indonesia, OJK, LPS, Asuransi, Pasar Modal, Kepabeanan, dan Cukai.",
  "uu-11-1995 uu-23-1999 uu-21-2011 uu-1-2022 uu-2-2020 uu-13-2020 uu-4-2018 uu-9-2018 uu-1-2016 uu-9-2016 uu-11-2015 uu-34-2014 uu-40-2014 uu-1-2013 uu-3-2011 uu-5-2011 uu-7-2011 uu-23-2011 uu-2-2009 uu-6-2009 uu-7-2009 uu-19-2008 uu-39-2007 uu-15-2006 uu-17-2006 uu-1-2004 uu-3-2004 uu-15-2004 uu-24-2004 uu-33-2004 uu-41-2004 uu-17-2003 uu-24-2002 uu-10-1995 uu-8-1995 uu-32-1997 uu-24-1999 uu-34-1964 pp-36-2023 pp-8-2025 pp-2-2026 pp-21-2026 pp-44-2026"),
 ("pertahanan", "Pertahanan dan Keamanan", "Pertahanan Negara, Tentara Nasional Indonesia, dan Intelijen Negara.",
  "uu-3-2025 uu-67-2024 uu-68-2024 uu-69-2024 uu-70-2024 uu-71-2024 uu-2-2023 uu-3-2023 uu-22-2023 uu-4-2020 uu-12-2020 uu-2-2019 uu-3-2019 uu-5-2019 uu-7-2019 uu-23-2019 uu-3-2018 uu-7-2018 uu-10-2018 uu-11-2018 uu-1-2017 uu-4-2017 uu-14-2017 uu-2-2016 uu-3-2016 uu-5-2016 uu-6-2016 uu-4-2015 uu-7-2015 uu-19-2014 uu-25-2014 uu-29-2014 uu-1-2012 uu-7-2012 uu-15-2012 uu-17-2011 uu-4-2010 uu-6-2010 uu-9-2008 uu-43-2008 uu-18-2007 uu-20-2007 uu-24-2007 uu-47-2007 uu-20-2006 uu-21-2006 uu-34-2004 uu-3-2002 perppu-23-1959"),
 ("daerah", "Peraturan Kedaerahan", "Undang-Undang tentang pembentukan dan pengaturan provinsi, kabupaten, dan kota di Indonesia.",
  "uu-4-2025 uu-5-2025 uu-6-2025 uu-7-2025 uu-8-2025 uu-9-2025 uu-10-2025 uu-11-2025 uu-12-2025 uu-13-2025 uu-2-2024 uu-151-2024 uu-5-2024 uu-6-2024 uu-7-2024 uu-8-2024 uu-9-2024 uu-10-2024 uu-11-2024 uu-12-2024 uu-13-2024 uu-14-2024 uu-15-2024 uu-16-2024 uu-17-2024 uu-18-2024 uu-19-2024 uu-20-2024 uu-21-2024 uu-22-2024 uu-23-2024 uu-24-2024 uu-25-2024 uu-26-2024 uu-27-2024 uu-28-2024 uu-29-2024 uu-30-2024 uu-31-2024 uu-33-2024 uu-34-2024 uu-35-2024 uu-36-2024 uu-37-2024 uu-38-2024 uu-39-2024 uu-40-2024 uu-41-2024 uu-42-2024 uu-43-2024 uu-44-2024 uu-45-2024 uu-46-2024 uu-47-2024 uu-48-2024 uu-49-2024 uu-50-2024 uu-51-2024 uu-52-2024 uu-53-2024 uu-54-2024 uu-55-2024 uu-56-2024 uu-57-2024 uu-58-2024 uu-72-2024 uu-73-2024 uu-74-2024 uu-75-2024 uu-76-2024 uu-77-2024 uu-78-2024 uu-79-2024 uu-80-2024 uu-81-2024 uu-82-2024 uu-83-2024 uu-84-2024 uu-85-2024 uu-86-2024 uu-87-2024 uu-88-2024 uu-89-2024 uu-90-2024 uu-91-2024 uu-92-2024 uu-93-2024 uu-94-2024 uu-95-2024 uu-96-2024 uu-97-2024 uu-98-2024 uu-99-2024 uu-100-2024 uu-101-2024 uu-102-2024 uu-103-2024 uu-104-2024 uu-105-2024 uu-106-2024 uu-107-2024 uu-108-2024 uu-109-2024 uu-110-2024 uu-111-2024 uu-112-2024 uu-113-2024 uu-114-2024 uu-115-2024 uu-116-2024 uu-117-2024 uu-118-2024 uu-119-2024 uu-120-2024 uu-121-2024 uu-122-2024 uu-123-2024 uu-124-2024 uu-125-2024 uu-126-2024 uu-127-2024 uu-128-2024 uu-129-2024 uu-130-2024 uu-131-2024 uu-132-2024 uu-133-2024 uu-134-2024 uu-135-2024 uu-136-2024 uu-137-2024 uu-138-2024 uu-139-2024 uu-140-2024 uu-141-2024 uu-142-2024 uu-143-2024 uu-144-2024 uu-145-2024 uu-146-2024 uu-147-2024 uu-148-2024 uu-149-2024 uu-150-2024 uu-8-2023 uu-9-2023 uu-10-2023 uu-11-2023 uu-12-2023 uu-13-2023 uu-14-2023 uu-15-2023 uu-4-2022 uu-5-2022 uu-6-2022 uu-7-2022 uu-8-2022 uu-9-2022 uu-10-2022 uu-14-2022 uu-15-2022 uu-16-2022 uu-17-2022 uu-18-2022 uu-19-2022 uu-20-2022 uu-21-2022 uu-29-2022 uu-2-2021 uu-14-2014 uu-15-2014 uu-16-2014 uu-2-2013 uu-3-2013 uu-4-2013 uu-5-2013 uu-6-2013 uu-7-2013 uu-8-2013 uu-12-2013 uu-13-2013 uu-14-2013 uu-16-2013 uu-13-2012 uu-20-2012 uu-21-2012 uu-22-2012 uu-23-2012 uu-24-2012 uu-12-2009 uu-13-2009 uu-3-2008 uu-4-2008 uu-5-2008 uu-6-2008 uu-7-2008 uu-8-2008 uu-22-2008 uu-23-2008 uu-24-2008 uu-25-2008 uu-26-2008 uu-27-2008 uu-28-2008 uu-29-2008 uu-30-2008 uu-31-2008 uu-32-2008 uu-33-2008 uu-34-2008 uu-35-2008 uu-45-2008 uu-46-2008 uu-47-2008 uu-48-2008 uu-49-2008 uu-50-2008 uu-51-2008 uu-52-2008 uu-53-2008 uu-54-2008 uu-55-2008 uu-56-2008 uu-1-2007 uu-2-2007 uu-3-2007 uu-4-2007 uu-5-2007 uu-6-2007 uu-7-2007 uu-8-2007 uu-9-2007 uu-10-2007 uu-11-2007 uu-12-2007 uu-13-2007 uu-14-2007 uu-15-2007 uu-16-2007 uu-19-2007 uu-29-2007 uu-31-2007 uu-32-2007 uu-33-2007 uu-34-2007 uu-35-2007 uu-36-2007 uu-37-2007 uu-38-2007 uu-48-2007 uu-11-2006 uu-10-2005 uu-26-2004 uu-1-2003 uu-2-2003 uu-3-2003 uu-4-2003 uu-5-2003 uu-6-2003 uu-7-2003 uu-8-2003 uu-9-2003 uu-10-2003 uu-11-2003 uu-29-2003 uu-30-2003 uu-31-2003 uu-32-2003 uu-33-2003 uu-34-2003 uu-35-2003 uu-36-2003 uu-37-2003 uu-38-2003 uu-39-2003 uu-40-2003 uu-41-2003 uu-4-2002 uu-5-2002 uu-6-2002 uu-7-2002 uu-8-2002 uu-9-2002 uu-10-2002 uu-11-2002 uu-12-2002 uu-13-2002 uu-25-2002 uu-26-2002 uu-27-2002 uu-2-2001 uu-3-2001 uu-4-2001 uu-5-2001 uu-6-2001 uu-7-2001 uu-8-2001 uu-9-2001 uu-10-2001 uu-11-2001 uu-12-2001 uu-13-2001 uu-18-2001 uu-21-2001 uu-5-2000 uu-6-2000 uu-7-2000 uu-8-2000 uu-9-2000 uu-10-2000 uu-11-2000 uu-12-2000 uu-13-2000 uu-14-2000 uu-15-2000 uu-23-2000 uu-27-2000 uu-38-2000 uu-44-1999 uu-12-1950 uu-13-1950"),
 ("apbn", "APBN", "Undang-Undang tentang Anggaran Pendapatan dan Belanja Negara dan pertanggungjawaban pelaksanaannya.",
  "uu-15-2025 uu-17-2025 uu-26-2026 uu-60-2024 uu-62-2024 uu-18-2023 uu-19-2023 uu-26-2022 uu-28-2022 uu-3-2021 uu-6-2021 uu-8-2020 uu-9-2020 uu-12-2019 uu-20-2019 uu-8-2018 uu-12-2018 uu-8-2017 uu-10-2017 uu-15-2017 uu-12-2016 uu-14-2016 uu-18-2016 uu-3-2015 uu-12-2015 uu-14-2015 uu-12-2014 uu-24-2014 uu-27-2014 uu-15-2013 uu-22-2013 uu-23-2013 uu-4-2012 uu-14-2012 uu-19-2012 uu-11-2011 uu-14-2011 uu-22-2011 uu-1-2010 uu-2-2010 uu-7-2010 uu-10-2010 uu-8-2009 uu-23-2009 uu-26-2009 uu-47-2009 uu-16-2008 uu-41-2008 uu-41-2007 uu-45-2007 uu-46-2007 uu-2-2006 uu-14-2006 uu-18-2006 uu-22-2006 uu-1-2005 uu-9-2005 uu-13-2005 uu-6-2004 uu-35-2004 uu-36-2004 uu-14-2003 uu-26-2003 uu-28-2003 uu-1-2002 uu-17-2002 uu-21-2002 uu-29-2002 uu-17-2001 uu-19-2001 uu-2-2000 uu-3-2000 uu-22-2000 uu-33-2000 uu-35-2000"),
 ("kewarganegaraan", "Kewarganegaraan", "Undang-Undang tentang kewarganegaraan, ekstradisi, dan hubungan hukum internasional.",
  "uu-19-2025 uu-5-2023 uu-1-2019 uu-9-2019 uu-13-2017 uu-5-2015 uu-6-2015 uu-13-2014 uu-37-2009 uu-42-2007 uu-12-2006 uu-1-2001 uu-37-1999 uu-1-1979 uu-2-1948"),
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
        # Naskah putusan bisa memuat nama yang sama secara kebetulan (surah, penulis yang dikutip), jadi yang diperiksa hanya keterangannya.
        periksa = json.dumps({k: v for k, v in d.items() if k != "isi"}, ensure_ascii=False).encode() if d.get("jenis_dokumen") else mentah
        if any(n.lower().encode() in periksa.lower() for n in NAMA_PRIBADI):
            galat.append(f"{d['slug']}: memuat nama pribadi")
        # Isi yang sama dengan terbitan lama memakai berkas lama apa adanya, walau dulu ditulis dengan urutan atau kompresi lain.
        terbit = a.sebelum.parent / old["berkas"] if old else None
        if terbit and terbit.exists():
            gz = terbit.read_bytes()
            if hashlib.sha256(gz).hexdigest() == old["sha256"] and json.loads(gzip.decompress(gz)) == json.loads(mentah):
                (a.keluar / old["berkas"]).write_bytes(gz)
                return {k: old[k] for k in ("versi", "berkas", "ukuran", "ukuran_asli", "sha256")}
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
