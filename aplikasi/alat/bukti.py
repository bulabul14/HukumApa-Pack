#!/usr/bin/env python3
"""Tingkat bukti tiap peraturan: "manusia", "otomatis", atau "belum".

"otomatis" berarti lolos pemeriksaan di berkas ini: nomor pasal, ayat, huruf, dan angka berurutan, tidak ada butir
kosong, dan tidak ada tanda yang lazim muncul karena salah baca. Isi kalimatnya belum dibandingkan dengan PDF resmi
oleh manusia. "manusia" hanya untuk peraturan yang tercatat di bukti-manusia.json, dan catatannya gugur begitu
teks peraturan itu berubah.

Pakai: python3 alat/bukti.py <folder data> [slug ...]    menampilkan temuan
"""
import hashlib, json, re, sys
from pathlib import Path

ANEH = re.compile(r"[\ufffd£¥¢¬¦]|[|]\s*[a-z(]|\b[a-z]+[0-9][a-z]+\b|\bPasa1\b|\bayat \([lI]\)|,,|\(\s*\)")
HURUF = "abcdefghijklmnopqrstuvwxyz"


def urut_huruf(label):
    """a..z lalu aa, bb, cc (atau aa, ab, ac)."""
    m = re.match(r"^([a-z]+)[.)]?$", label)
    if not m: return None
    s = m[1]
    if len(s) == 1: return [HURUF.index(s)]
    if len(s) == 2:
        return [26 + HURUF.index(s[1])] if s[0] == "a" else [26 + HURUF.index(s[0])] if s[0] == s[1] else None


def urut_angka(label):
    m = re.match(r"^\(?(\d+)[.)]?$", label)
    return [int(m[1])] if m else None


def periksa_daftar(butir, kunci, tempat, out):
    sebelum = None
    for x in butir:
        label = str(x.get(kunci) or "").strip()
        teks = json.dumps({k: v for k, v in x.items() if k != kunci}, ensure_ascii=False)
        if label and not re.search(r"\w", re.sub(r'"[a-z_]+":|null', "", teks)):
            out.append(f"{tempat} {label}: kosong")
        n = urut_huruf(label) or urut_angka(label)
        if n is None: continue          # label sisipan (5a, a1) atau tanpa label
        if sebelum and isinstance(n[0], int) and n[0] != sebelum[0] + 1 and n[0] not in (0, 1):
            out.append(f"{tempat} {sebelum[1]} lalu {label}")
        sebelum = (n[0], label)


def periksa(o, tempat="", out=None):
    """Kumpulkan hal yang perlu dilihat di bunyi yang tampil (termasuk versi terakhir)."""
    out = [] if out is None else out
    if isinstance(o, dict):
        if o.get("jenis") == "pasal": tempat = f"Pasal {o.get('nomor')}"
        for k, v in o.items():
            if k in ("versi", "riwayat", "catatan", "sumber", "penjelasan", "status", "blok"): continue
            if isinstance(v, list) and v and all(isinstance(x, dict) for x in v):
                for kunci in ("nomor", "label"):
                    if k in ("ayat", "huruf", "angka", "sub", "sub2") and any(x.get(kunci) for x in v):
                        periksa_daftar(v, kunci, tempat + (f" {k}" if k != "ayat" else " ayat"), out)
            if k == "teks" and isinstance(v, str) and ANEH.search(v):
                out.append(f"{tempat}: tanda aneh “{ANEH.search(v)[0]}”")
            periksa(v, tempat, out)
    elif isinstance(o, list):
        for x in o: periksa(x, tempat, out)
    return out


def sidik(d):
    """Sidik teks yang dibaca manusia: berubah kalau bunyi pasalnya berubah."""
    return hashlib.sha256(json.dumps([d.get("isi"), d.get("batang")], ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:16]


def tingkat(d, manusia, tanggal):
    m = manusia.get(d["slug"])
    if m and m["sidik"] == sidik(d):
        return {"tingkat": "manusia", "tanggal": m["tanggal"], "oleh": m["oleh"], "lingkup": m["lingkup"]}
    t = list(dict.fromkeys(x.strip() for x in periksa(d.get("isi")) + periksa(d.get("batang") or [])))
    return {"tingkat": "belum" if t else "otomatis", "tanggal": tanggal, **({"temuan": t} if t else {})}


if __name__ == "__main__":
    data = Path(sys.argv[1])
    for f in sorted(data.glob("*.json")):
        if f.stem in ("daftar", "direktori") or sys.argv[2:] and f.stem not in sys.argv[2:]: continue
        d = json.loads(f.read_text("utf-8"))
        t = periksa(d.get("isi")) + periksa(d.get("batang") or [])
        print(f.stem, len(t), sidik(d) if sys.argv[2:] else "", *(t if sys.argv[2:] else t[:2]), sep=" | ")
