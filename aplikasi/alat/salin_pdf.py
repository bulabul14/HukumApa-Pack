#!/usr/bin/env python3
"""Salin teks PDF peraturan halaman demi halaman, untuk naskah ratusan sampai ribuan halaman.

Tiap halaman dibaca dari gambarnya dengan Tesseract di komputer sendiri, tanpa AI dan tanpa internet, lalu disimpan di
folder <nama pdf>-salinan. Kalau terhenti, jalankan lagi: halaman yang sudah selesai dilewati. Hasilnya tetap harus
dicocokkan dengan PDF. Halaman yang meragukan didahulukan di periksa.md, lengkap dengan gambarnya.

Perlu Poppler (pdftoppm, pdftotext, pdfinfo) dan Tesseract dengan bahasa Indonesia (ind).
Pakai: python3 alat/salin_pdf.py peraturan.pdf [--halaman 1-50]
"""
import argparse, html, json, os, re, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

YAKIN = 60       # keyakinan Tesseract (0-100); kata di bawah ini dicatat
BEDA = 0.10      # bagian kata yang tidak ada di teks tersembunyi PDF
TITIK = 300 / 72  # gambar dibuat 300 dpi, letak kata di PDF memakai 72 titik per inci
LABEL = re.compile(r"\(?(?:\d{1,3}|[a-z]{1,2})[.)]")
SALAH = {"l": "1", "I": "1", "S": "5", "S5": "5", "44": "4", "T": "7"}
LINGK = {**os.environ, "OMP_THREAD_LIMIT": "1"}


def jalan(*p):
    return subprocess.run(p, check=True, capture_output=True, env=LINGK).stdout.decode("utf-8", "replace")


def kata(t):
    return re.findall(r"\w+", t.lower())


def label_tersembunyi(pdf, n, baris):
    """Label di teks tersembunyi PDF yang tidak dilihat Tesseract, dalam bentuk baris tsv."""
    ada = [tuple(map(int, b[6:10])) for b in baris]
    out = []
    pola = r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>'
    for x, y, x2, y2, t in re.findall(pola, jalan("pdftotext", "-bbox", "-f", str(n), "-l", str(n), str(pdf), "-")):
        t = html.unescape(t)
        if not LABEL.fullmatch(t): continue
        x, y, x2, y2 = (float(v) * TITIK for v in (x, y, x2, y2))
        cy = (y + y2) / 2
        if any(l < x2 and x < l + w and a < cy < a + h for l, a, w, h in ada): continue
        # Hanya label di awal baris: ada kata di kanannya, tidak ada kata di kirinya.
        sebaris = [l for l, a, w, h in ada if a - 10 < cy < a + h + 10]
        if sebaris and min(sebaris) > x:
            out.append(["5", "", f"L{len(out)}", "", "", "", str(int(x)), str(int(y)), str(int(x2 - x)), str(int(y2 - y)), "100", t])
    return out


def lompat(semua, out):
    """Betulkan salah baca label yang lazim bila urutannya jelas, lalu catat label yang melompat, misalnya (2) lalu (4)."""
    akhir = {}
    for h in semua:
        h["lompat"] = []
        f = out / "halaman" / f"{h['halaman']:04d}.txt"
        baru = []
        for b in f.read_text("utf-8").splitlines():
            if re.match(r"Pasal \d", b): akhir = {k: v for k, v in akhir.items() if k == ("", True, ".")}
            m = re.match(r"(\(?)(\w{1,3})([.)])(?=\s)", b)
            # Baris berakhiran titik-titik adalah kata sambung di kaki halaman.
            if m and not re.search(r"(\.\.|…)$", b):
                isi = m[2]
                if m[1]:
                    harap = str(akhir.get(("(", True, ")"), 0) + 1)
                    if SALAH.get(isi) == harap: isi = harap
                elif isi in ("C", "Cc") and akhir.get(("", False, m[3])) == 2: isi = "c"
                b = m[1] + isi + b[m.end(2):]
                if re.fullmatch(r"\d{1,3}|[a-z]", isi):
                    jenis = (m[1], isi.isdigit(), m[3])
                    nilai = int(isi) if isi.isdigit() else ord(isi) - 96
                    lama = akhir.get(jenis)
                    if nilai != 1 and lama and nilai > lama + 1 or lama is None and nilai != 1 and jenis != ("", True, "."):
                        tulis = "awal" if lama is None else f"{m[1]}{lama if isi.isdigit() else chr(96 + lama)}{m[3]}"
                        h["lompat"].append(f"{tulis} ke {m[1]}{isi}{m[3]}")
                    akhir[jenis] = nilai
            baru.append(b)
        f.write_text("\n".join(baru) + "\n", "utf-8")


def susun_baris(kata_tsv):
    """Satukan label seperti (1) atau a. dengan kalimatnya. Tesseract sering membaca label sebagai kolom terpisah."""
    potong = {}
    for b in kata_tsv:
        potong.setdefault(tuple(b[1:5]), []).append((int(b[6]), int(b[7]) + int(b[9]) / 2, int(b[9]), b[11]))
    baris = []
    for p in sorted((sorted(p) for p in potong.values()), key=lambda p: (p[0][0], p[0][1])):
        tinggi = sorted(w[2] for w in p)[len(p) // 2]
        # Dibandingkan di ujung yang berdekatan supaya halaman yang sedikit miring tetap cocok.
        calon = [(abs(b[-1][1] - p[0][1]), i) for i, b in enumerate(baris) if b[-1][0] < p[0][0]]
        jarak, i = min(calon, default=(9999, 0))
        if jarak < max(tinggi, 25) * 0.6: baris[i] += p
        else: baris.append(p)
    baris.sort(key=lambda b: b[0][1])
    return "\n".join(" ".join(w[3] for w in b) for b in baris)


def baca(pdf, n, out):
    """Baca satu halaman. Catatan ditulis terakhir, jadi halaman yang terputus akan diulang."""
    catatan = out / "halaman" / f"{n:04d}.json"
    if catatan.exists(): return json.loads(catatan.read_text("utf-8"))
    with tempfile.TemporaryDirectory() as t:
        jalan("pdftoppm", "-r", "300", "-gray", "-png", "-singlefile", "-f", str(n), "-l", str(n), str(pdf), f"{t}/h")
        jalan("tesseract", f"{t}/h.png", f"{t}/h", "-l", "ind", "--psm", "4", "tsv")
        baris = [b.split("\t") for b in Path(f"{t}/h.tsv").read_text("utf-8").splitlines()[1:]]
        baris = [b for b in baris if len(b) > 11 and b[11].strip()]
        tambahan = label_tersembunyi(pdf, n, baris)
        teks = susun_baris(baris + tambahan)
        ragu = [b[11] for b in baris if re.search(r"\w", b[11]) and 0 <= float(b[10]) < YAKIN]
        lapis = set(kata(jalan("pdftotext", "-f", str(n), "-l", str(n), str(pdf), "-")))
        k = kata(teks)
        beda = [x for x in k if x not in lapis] if lapis else []
        alasan = []
        if len(k) < 20: alasan.append("hampir kosong")
        if k and len(ragu) / len(k) > 0.05: alasan.append("banyak kata kurang yakin")
        if k and len(beda) / len(k) > BEDA: alasan.append("berbeda dari teks tersembunyi PDF")
        if alasan: shutil.copy(f"{t}/h.png", out / "gambar" / f"{n:04d}.png")
    (out / "halaman" / f"{n:04d}.txt").write_text(teks + "\n", "utf-8")
    h = {"halaman": n, "alasan": alasan, "ragu": ragu, "label": [b[11] for b in tambahan]}
    catatan.write_text(json.dumps(h, ensure_ascii=False), "utf-8")
    return h


def main():
    a = argparse.ArgumentParser(description="Salin teks PDF peraturan halaman demi halaman.")
    a.add_argument("pdf", type=Path)
    a.add_argument("--halaman", help="misalnya 1-50; bawaannya semua halaman")
    a = a.parse_args()
    kurang = [x for x in ("pdftoppm", "pdftotext", "pdfinfo", "tesseract") if not shutil.which(x)]
    if kurang: sys.exit("Belum terpasang: " + ", ".join(kurang))
    if "ind" not in jalan("tesseract", "--list-langs").split(): sys.exit("Bahasa Indonesia (ind) untuk Tesseract belum terpasang.")
    if not a.pdf.is_file(): sys.exit(f"Berkas tidak ditemukan: {a.pdf}")
    pdf = a.pdf.resolve()
    try: jumlah = int(re.search(r"^Pages:\s+(\d+)", jalan("pdfinfo", str(pdf)), re.M)[1])
    except subprocess.CalledProcessError: sys.exit("PDF tidak bisa dibuka. Mungkin unduhannya terpotong; coba unduh lagi.")
    awal, akhir = 1, jumlah
    if a.halaman:
        m = re.fullmatch(r"(\d+)(?:-(\d+))?", a.halaman)
        if not m: sys.exit("Tulis halaman seperti 1-50.")
        awal, akhir = int(m[1]), min(int(m[2] or m[1]), jumlah)
        if not 1 <= awal <= akhir: sys.exit(f"PDF ini punya halaman 1-{jumlah}.")
    out = pdf.with_name(pdf.stem + "-salinan")
    for f in ("halaman", "gambar"): (out / f).mkdir(parents=True, exist_ok=True)

    with ThreadPoolExecutor(os.cpu_count() or 2) as p:
        for i, _ in enumerate(p.map(lambda n: baca(pdf, n, out), range(awal, akhir + 1)), 1):
            print(f"\r{i}/{akhir - awal + 1} halaman", end="", flush=True)
    print()

    # Ringkasan memuat semua halaman yang sudah pernah dibaca, termasuk dari pemanggilan sebelumnya.
    semua = [json.loads(f.read_text("utf-8")) for f in sorted((out / "halaman").glob("*.json"))]
    lompat(semua, out)
    (out / "semua.txt").write_text("\n".join(
        f"[Halaman {h['halaman']}]\n" + (out / "halaman" / f"{h['halaman']:04d}.txt").read_text("utf-8") for h in semua), "utf-8")
    for h in semua:
        if h["lompat"]: h["alasan"].append("nomor melompat: " + ", ".join(h["lompat"][:8]))
    sulit = [h for h in semua if h["alasan"]]
    md = [f"# Periksa {pdf.name}", "", f"{len(semua)} dari {jumlah} halaman sudah disalin. {len(sulit)} halaman didahulukan.", ""]
    for h in sulit: md.append(f"- [ ] Halaman {h['halaman']}: {', '.join(h['alasan'])}. Kata kurang yakin: {', '.join(h['ragu'][:15]) or '-'}")
    md += ["", "Label yang tidak terlihat di gambar dan diambil dari teks tersembunyi PDF:", ""]
    md += [f"- [ ] Halaman {h['halaman']}: {' '.join(h['label'])}" for h in semua if h["label"]]
    md += ["", "Kata kurang yakin di halaman lain:", ""]
    md += [f"- [ ] Halaman {h['halaman']}: {', '.join(h['ragu'])}" for h in semua if h["ragu"] and not h["alasan"]]
    (out / "periksa.md").write_text("\n".join(md) + "\n", "utf-8")
    print(f"Salinan: {out / 'semua.txt'}\nDahulukan {len(sulit)} halaman: {out / 'periksa.md'}")


if __name__ == "__main__":
    main()
