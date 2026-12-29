"""Susun ui/data/peta.json (peta provinsi dan kabupaten/kota) dari paket npm @nusawilayah/geo-data.

Pakai: npm pack @nusawilayah/geo-data, buka arsipnya, lalu python3 alat/susun_peta.py <folder>/package/dist ui/data/peta.json
Batas wilayah: BPS (2020) lewat HDX, CC BY 3.0 IGO. Atribusinya wajib tampil di bawah peta.
"""
import json, math, sys
from pathlib import Path


def luas(c):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(c, c[1:]))) / 2


def cincin(f):
    g = f['geometry']
    return [p for poli in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']) for p in poli]


def sederhana(c, tol):
    """Douglas-Peucker tanpa rekursi."""
    pakai, tumpuk = {0, len(c) - 1}, [(0, len(c) - 1)]
    while tumpuk:
        a, b = tumpuk.pop()
        (x1, y1), (x2, y2) = c[a], c[b]
        p = math.hypot(x2 - x1, y2 - y1)
        jauh, ke = 0, None
        for i in range(a + 1, b):
            x, y = c[i]
            d = abs((x2 - x1) * (y1 - y) - (x1 - x) * (y2 - y1)) / p if p else math.hypot(x - x1, y - y1)
            if d > jauh:
                jauh, ke = d, i
        if jauh > tol:
            pakai.add(ke)
            tumpuk += [(a, ke), (ke, b)]
    return [c[i] for i in sorted(pakai)]


def peta(berkas, lebar, tinggi, kecil):
    fs = json.loads(berkas.read_text())['features']
    semua = [(luas(c), c) for f in fs for c in cincin(f)]
    besar = max(a for a, _ in semua)
    # Bingkai mengikuti daratan utama; pulau kecil yang jauh di luar bingkai tidak digambar.
    utama = [q for a, c in semua if a > besar * kecil for q in c]
    x0, x1 = min(q[0] for q in utama), max(q[0] for q in utama)
    y0, y1 = min(q[1] for q in utama), max(q[1] for q in utama)
    s = min(lebar / (x1 - x0), tinggi / (y1 - y0))
    w, h = (x1 - x0) * s, (y1 - y0) * s
    isi = []
    for f in fs:
        cs = sorted(cincin(f), key=luas, reverse=True)
        d = ''
        for i, c in enumerate(cs):
            t = [((x - x0) * s, (y1 - y) * s) for x, y in c]
            if i and (luas(t) < .6 or any(x < -8 or y < -8 or x > w + 8 or y > h + 8 for x, y in t)):
                continue
            t = [(round(x, 1), round(y, 1)) for x, y in (sederhana(t, .35) if len(t) > 8 else t)]
            if len(t) > 3:
                d += 'M' + 'L'.join(f'{x:g} {y:g}' for x, y in t[:-1]) + 'Z'
        isi.append([f['properties']['kode'], f['properties']['nama'], d])
    return {'w': round(w), 'h': round(h), 'isi': sorted(isi)}


if __name__ == '__main__':
    asal, ke = Path(sys.argv[1]), Path(sys.argv[2])
    hasil = {'prov': peta(asal / 'provinsi.geojson', 720, 280, 0), 'kab': {b.stem: peta(b, 720, 260, .02) for b in sorted((asal / 'kabupaten').glob('*.geojson'))}}
    kosong = [n for p in [hasil['prov'], *hasil['kab'].values()] for _, n, d in p['isi'] if not d]
    ke.write_text(json.dumps(hasil, ensure_ascii=False, separators=(',', ':')))
    print(len(hasil['prov']['isi']), 'provinsi,', sum(len(p['isi']) for p in hasil['kab'].values()), 'kabupaten/kota,', ke.stat().st_size // 1024, 'KB; tanpa gambar:', kosong)
