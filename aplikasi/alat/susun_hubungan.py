#!/usr/bin/env python3
"""Susun ui/data/hubungan.json: peraturan pelaksana (aturan turunan), dasar hukum, dan tanggal pengundangan.

Pakai: python3 alat/susun_hubungan.py <mentah.json> <folder prototipe>/data ui/data/direktori.json ui/data/hubungan.json

mentah.json = hasil membaca halaman https://peraturan.go.id/id/<jenis>-no-<nomor>-tahun-<tahun>:
  {"diambil": "YYYY-MM-DD", "P": {"<kode>": ["<sebutan>", "<tentang>"]},
   "R": {"<kode>": {"t": [kode pelaksana], "d": [kode dasar hukum]}}}
Status dan tanggal di situs itu tidak dipakai karena sering keliru; tanggal dibaca dari naskah di HukumApa.
Hubungan "melaksanakan" juga dibaca dari konsideran Menimbang peraturan yang teksnya sudah ada di HukumApa,
karena catatan peraturan.go.id sering belum lengkap.

Keluaran: {diambil, P: [[sebutan, tentang, kode]], R: {kode: {i: [ditetapkan, diundangkan, lembaran negara], t: [[nomor P, "Pasal 81"?]], d: [nomor P], m: [kode yang dilaksanakan],
  w: [[kode undang-undang lama, "184"]]}}}. w = pasal penutup yang menyatakan aturan turunan undang-undang lama masih berlaku.
"""
import json, pathlib, re, sys

mentah, data, direktori, keluar = map(pathlib.Path, sys.argv[1:5])
baca = lambda p: json.loads(p.read_text("utf-8"))
M, D = baca(mentah), baca(direktori)
JENIS = {"UU": "uu", "PP": "pp", "Perpu": "perpu", "Perpres": "perpres"}
NAMA = {"uu": "Undang-Undang", "pp": "Peraturan Pemerintah", "perpu": "Peraturan Pemerintah Pengganti Undang-Undang", "perpres": "Peraturan Presiden"}
KODE = {v: k for k, v in NAMA.items()}
kode = lambda j, n, t: f"{j}-no-{str(n).lower()}-tahun-{t}"
# Kode di situs itu kadang bertanda hubung ganda ("permenkeu-no-89--tahun-2025"); untuk mencocokkan, samakan dulu.
rapi = lambda k: re.sub(r"-+", "-", k)

dicabut = set()
dikenal = {}   # kode -> (sebutan, tentang) dari direktori JDIH BPK
for r in D["rows"]:
    j = JENIS.get(D["jenis"][r[0]]["singkat"])
    if j:
        if any(D["tipe"][x[0]] == "Dicabut dengan" for x in r[6]):
            dicabut.add(kode(j, r[2], r[3]))
        dikenal[kode(j, r[2], r[3])] = (f"{NAMA[j]} Nomor {r[2]} Tahun {r[3]}", r[4])

KECIL = {"dan", "atau", "yang", "di", "ke", "dari", "atas", "untuk", "dengan", "tentang", "dan/atau", "bagi", "pada", "dalam", "oleh", "serta", "menjadi", "kepada", "terhadap", "sebagai"}
def judul(t):
    t = re.sub(r"^((tentang|rpmk)\s+)+", "", re.sub(r"\s+", " ", t).strip(), flags=re.I)
    t = re.sub(r"^Riteria\b", "Kriteria", t)   # salah ketik di situs sumber
    return " ".join(k.lower() if i and k.lower() in KECIL else k for i, k in enumerate(t.split(" ")))

P, letak, tanpa_nama = [], {}, set()
def nomor(k):
    r = rapi(k)
    if r not in letak:
        s, t = dikenal.get(r) or M["P"].get(k) or (None, None)
        if not s:
            tanpa_nama.add(r)
            return None
        letak[r] = len(P)
        P.append([re.sub(r"\s+", " ", s).strip(), judul(t), k if k in M["P"] else r])
    return letak[r]

R = {}
def isi(k):
    return R.setdefault(k, {"t": {}, "d": [], "m": {}})

def hubungkan(induk, turunan, pasal=""):
    """turunan melaksanakan induk."""
    n = nomor(turunan)
    if n is None or induk == turunan:
        return
    a = isi(induk)["t"]
    a[n] = a.get(n) or pasal
    if rapi(turunan) in dikenal:
        isi(rapi(turunan))["m"][induk] = pasal or isi(rapi(turunan))["m"].get(induk, "")

for k, r in M["R"].items():
    x = isi(k)
    x["d"] = [n for n in dict.fromkeys(map(nomor, r["d"])) if n is not None]
    for t in r["t"]:
        hubungkan(k, t)

# "untuk melaksanakan ketentuan Pasal 81 dan Pasal 185 huruf b Undang-Undang Nomor 11 Tahun 2020 tentang ..."
SEBUT = r"(Undang-Undang|Peraturan Pemerintah Pengganti Undang-Undang|Peraturan Pemerintah|Peraturan Presiden) Nomor (\d+[A-Z]?) Tahun (\d{4})"
def pasal_datar(nodes):
    for n in nodes or []:
        if n.get("jenis") == "pasal":
            yield n
        else:
            yield from pasal_datar(n.get("isi"))

def semua_teks(x):
    if isinstance(x, str):
        yield x
    elif isinstance(x, list):
        for y in x: yield from semua_teks(y)
    elif isinstance(x, dict):
        for a, y in x.items():
            if a in ("teks", "ayat", "huruf", "angka", "sub", "penutup"): yield from semua_teks(y)

def warisan(d, sendiri):
    """Pasal penutup: "peraturan pelaksanaan dari Undang-Undang Nomor 11 Tahun 2020 ... masih tetap berlaku"."""
    w = {}
    for p in pasal_datar(d["isi"]):
        t = re.sub(r"\s+", " ", " ".join(semua_teks(p.get("ayat"))))
        for m in re.finditer(r"peraturan pelaksana(?:an)?(?:nya)?\b([^;]*?)(?:masih|tetap|masih tetap) (?:tetap )?berlaku", t, re.I):
            for s in re.finditer(r"(?<!Pengganti )Undang-Undang Nomor (\d+) Tahun (\d{4})", m[1]):
                antara = m[1][:s.start()]
                k = kode("uu", s[1], s[2])
                if k != sendiri and not re.search(r"(perubahan|diubah|mengubah)[^,;]*$", antara, re.I):
                    w.setdefault(k, str(p["nomor"]))
    # Hanya undang-undang yang dicabut oleh peraturan ini sendiri, bukan yang sekadar diubah atau disebut.
    isinya = [re.sub(r"\s+", " ", " ".join(semua_teks(p.get("ayat")))) for p in pasal_datar(d["isi"])]
    def dicabut_di_sini(k):
        _, _, n, _, t = k.split("-")
        return any(re.search(rf"Nomor {n} Tahun {t}\b", x) and re.search(r"dicabut|tidak berlaku", x) for x in isinya)
    return [[a, b] for a, b in w.items() if dicabut_di_sini(a)]

hitung = 0
for r in baca(data / "daftar.json"):
    j = KODE.get(r["jenis"])
    if not j or not r.get("nomor"):
        continue
    sendiri = kode(j, r["nomor"], r["tahun"])
    if str(r["status"]).lower().startswith("dicabut") and "sebagian" not in r["status"]:
        dicabut.add(sendiri)
    dikenal.setdefault(sendiri, (f"{r['jenis']} Nomor {r['nomor']} Tahun {r['tahun']}", r["judul"]))
    naskah = baca(data.parent / r["file"])
    k = naskah.get("konsideran") or {}
    sah = naskah.get("pengesahan") or {}
    dasar = []
    for t in k.get("mengingat") or []:
        m = re.match(SEBUT, re.sub(r"\s+", " ", t))
        if m:
            dasar.append(kode(KODE[m[1]], m[2], m[3]))
    x = isi(sendiri)
    x["i"] = [(sah.get(a) or {}).get("tanggal") or "" for a in ("disahkan", "diundangkan")] + [naskah.get("lembaran_negara") or ""]
    if dasar:   # naskahnya sendiri lebih dipercaya daripada catatan situs
        x["d"] = [n for n in dict.fromkeys(map(nomor, dasar)) if n is not None]
    if j == "uu":
        x["w"] = warisan(naskah, sendiri)
        continue
    for t in k.get("menimbang") or []:
        t = re.sub(r"\s+", " ", t)
        # Berhenti di "perlu menetapkan"/"tentang Perubahan" supaya nama peraturannya sendiri tidak ikut terbaca.
        m = re.search(r"\bmelaksanakan (.*?)(?:,? perlu (?:menetapkan|mengatur|membentuk|dilakukan)|$)", t)
        if not m:
            continue
        awal = 0
        for s in re.finditer(SEBUT, m[1]):
            antara = m[1][awal:s.start()]
            awal = s.end()
            if re.search(r"(perubahan|penetapan)[^,;]*$", antara, re.I) or re.search(r"(diubah|dicabut|ditetapkan)[^,;]*$", antara, re.I):
                continue
            p = re.findall(r"Pasal \d+[A-Z]*(?: (?:angka|ayat|huruf) \(?\w+\)?)*", antara)
            hubungkan(kode(KODE[s[1]], s[2], s[3]), sendiri, ", ".join(dict.fromkeys(p)) if len(p) <= 12 else f"{len(p)} ketentuan, mulai {p[0]}")
            hitung += 1

URUT = ["Undang-Undang", "Peraturan Pemerintah Pengganti", "Peraturan Pemerintah", "Peraturan Presiden", "Keputusan Presiden", "Peraturan Menteri", "Peraturan"]
def urut(n):
    s = P[n][0]
    th = re.findall(r"Tahun (\d{4})", s)
    return (next((i for i, u in enumerate(URUT) if s.startswith(u)), 9), -int(th[-1]) if th else 0, int((re.search(r"Nomor \D*(\d+)", s) or [0, 0])[1]), s)
if tanpa_nama:
    print("Tidak punya nama, dilewati:", ", ".join(sorted(tanpa_nama)))
hasil = {}
for k, x in sorted(R.items()):
    y = {}
    if any(x.get("i") or []): y["i"] = x["i"]
    if x["t"]: y["t"] = [[n, x["t"][n]] if x["t"][n] else n for n in sorted(x["t"], key=urut)]
    if x["d"]: y["d"] = x["d"]
    if x["m"]: y["m"] = [[a, b] if b else a for a, b in x["m"].items()]
    # Undang-undang yang hanya diubah tetap punya daftarnya sendiri; yang diwariskan hanya dari yang sudah dicabut.
    w = [a for a in x.get("w", []) if a[0] in dicabut]
    if w: y["w"] = w
    if y: hasil[k] = y
teks = json.dumps({"diambil": M["diambil"], "P": P, "R": hasil}, ensure_ascii=False, separators=(",", ":"))
keluar.write_text(teks, "utf-8")
print(len(hasil), "peraturan,", sum("t" in x for x in hasil.values()), "punya aturan turunan,", sum(len(x.get("t", [])) for x in hasil.values()), "hubungan,", hitung, "dari konsideran,", len(teks) // 1024, "KB")
