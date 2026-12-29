# Berkontribusi ke HukumApa

Terima kasih sudah mau membantu. Repositori ini menyimpan teks peraturan perundang-undangan Indonesia yang dipakai aplikasi HukumApa. Tujuannya supaya peraturan bisa dibaca dan dicari sebagai teks, lengkap dengan riwayat perubahannya.

Kamu tidak perlu bisa memprogram. Melaporkan satu salah ketik lewat issue sudah sangat membantu.

| Yang ingin kamu lakukan | Caranya |
| --- | --- |
| Melaporkan salah ketik atau salah baca | [Buat issue](#melaporkan-kesalahan-teks) |
| Meminta peraturan yang belum ada | [Buat issue](#mengusulkan-peraturan-baru) |
| Membetulkan teks sendiri | [Kirim pull request](#membetulkan-teks-sendiri) |
| Menyiapkan teks peraturan baru | [Kirim pull request](#menambah-peraturan-baru) |
| Memakai Gemini, ChatGPT, Claude, atau AI lain | [Ikuti langkah untuk AI](#memakai-ai) |
| Membandingkan teks dengan PDF resmi | [Periksa satu peraturan](#memeriksa-peraturan) |
| Melaporkan masalah aplikasi | [Buat issue](https://github.com/bulabul14/HukumApa-Pack/issues/new), sebutkan versi aplikasi, sistem operasi, dan langkah sampai masalahnya muncul |

## Lewat aplikasi

Sejak versi 0.4.6, isian issue bisa disiapkan dari aplikasi HukumApa:

- **Laporkan**, di sebelah nomor pasal: laporan salah teks. Blok dulu kalimat yang keliru supaya ikut terisi.
- **Minta peraturan atau ikut berkontribusi**, di Perpustakaan dan Setelan: permintaan peraturan dan tawaran bantuan. Di Direktori, buka rincian peraturan yang belum ada teksnya, lalu tekan **Minta peraturan ini**.

Aplikasi hanya membuka halaman issue yang sudah terisi di peramban. Tidak ada yang terkirim sebelum kamu masuk dengan akun GitHub-mu sendiri dan mengirimnya di sana. Namamu di sambutan, catatan, dan sorotan di aplikasi tidak ikut dikirim.

## Bukan naskah resmi

Teks di sini diolah dari PDF, sebagian lewat pengenalan huruf otomatis (OCR), lalu digabung dengan perubahannya. Naskah gabungan itu dibuat agar mudah dibaca dan **bukan naskah resmi**. Acuan setiap perbaikan adalah PDF resmi, bukan situs atau buku lain. Penjelasan lengkapnya ada di [SUMBER.md](SUMBER.md).

## Melaporkan kesalahan teks

[Buat issue baru](https://github.com/bulabul14/HukumApa-Pack/issues/new), satu issue untuk satu peraturan. Beberapa kesalahan dalam peraturan yang sama boleh digabung. Salin format ini:

```text
Judul: Salah teks: UU 27/2022 Pasal 2 ayat (1)

Peraturan      : UU Nomor 27 Tahun 2022
Letak          : Pasal 2 ayat (1) huruf b
Tertulis       : ...
Seharusnya     : ...
Tautan PDF     : ...
Halaman PDF    : ...
```

Tautan PDF resmi bisa dibuka dari tombol **PDF resmi** di aplikasi.

Kadang kejanggalan memang ada di naskah resminya. Kalau PDF resmi berbunyi sama, teksnya tidak diubah.

## Mengusulkan peraturan baru

Periksa dulu [`paket/katalog.json`](paket/katalog.json) dan [daftar issue](https://github.com/bulabul14/HukumApa-Pack/issues) agar tidak dobel. Lalu buat issue berisi:

- jenis, nomor, tahun, dan judul peraturan;
- tautan halamannya di [JDIH BPK](https://peraturan.bpk.go.id), dan di [JDIH Setneg](https://jdih.setneg.go.id) bila ada;
- peraturan yang diubah atau dicabutnya, bila ada;
- alasan singkat mengapa peraturan itu perlu didahulukan.

Kalau kamu mau mengerjakannya sendiri, tulis di issue itu supaya tidak ada dua orang mengerjakan hal yang sama.

## Memeriksa peraturan

Di halaman baca, tiap peraturan punya tingkat bukti:

| Tingkat | Artinya |
| --- | --- |
| Diperiksa manusia | Seseorang membandingkan teksnya dengan PDF resmi |
| Diperiksa otomatis | Lolos pemeriksaan program: ayat, huruf, dan angka berurutan, tidak ada butir kosong atau tanda salah baca yang lazim. Kalimatnya belum dibandingkan oleh manusia |
| Belum ditinjau | Program menemukan tempat yang perlu dilihat manusia. Daftarnya tampil bila keterangannya dibuka |

Saat ini belum ada peraturan yang seluruhnya diperiksa manusia. Untuk membantu:

1. Pilih satu peraturan dan buat issue supaya tidak dikerjakan dua orang. Peraturan yang belum ditinjau paling membutuhkan bantuan.
2. Bandingkan semua pasal dan penjelasannya dengan PDF resmi. Memeriksa sebagian juga berguna, asal bagiannya disebut.
3. Tulis di issue: tanggal, versi teks (kolom `versi` di `paket/katalog.json`), bagian yang diperiksa, kesalahan yang ditemukan, dan nama atau nama pengguna GitHub yang boleh ditampilkan.

Pengelola mencatatnya di `aplikasi/alat/bukti-manusia.json`. Catatan itu gugur bila teks peraturannya berubah, supaya tingkatnya tetap jujur.

## Mengirim pull request

1. Fork repositori ini, lalu clone fork milikmu.
2. Buat branch baru dari `main`, misalnya `perbaiki-uu-27-2022` atau `tambah-pp-10-2026`.
3. Kerjakan satu peraturan per pull request.
4. Kirim pull request ke `main`. Sebutkan tautan PDF resmi, bagian yang diubah, dan nomor issue terkait.

**Yang dikirim adalah teksnya, yaitu `data/<slug>.json`.** Folder `data/` belum ada di repositori ini, jadi buatlah di branch kamu. `<slug>` adalah nama pendek peraturan, misalnya `uu-27-2022` atau `pp-34-2026`.

Lewat situs GitHub, pilih **Add file → Create new file**, lalu ketik nama lengkapnya, misalnya `data/uu-27-2022.json`. Jangan menaruh berkasnya di halaman utama repositori atau di `paket/`. Untuk Peraturan Mahkamah Konstitusi, `<slug>` diawali `peraturan-mk-`, misalnya `peraturan-mk-7-2025`.

Jangan mengubah `paket/`, `semua.hukumapa`, dan `unduh/`. Isinya dibuat dengan alat oleh pengelola, termasuk nomor versi dan sidik SHA-256. Setelah usulanmu diperiksa, pengelola yang memasukkannya ke paket dan menerbitkannya.

### Membetulkan teks sendiri

Contoh untuk UU 27/2022, dijalankan dari folder repositori di Terminal atau Git Bash. Perlu Python 3.9 ke atas.

Satu peraturan bisa punya beberapa berkas di `paket/`. Pakai versi terbaru, yaitu yang tertulis di kolom `berkas` di `paket/katalog.json`. Kalau yang dibuka versi lama, perbaikan sebelumnya ikut hilang.

1. Buka isi paket menjadi teks. Ganti `v4` dengan versi terbaru:

   ```sh
   mkdir -p data
   gunzip -c paket/uu-27-2022-v4.json.gz | python3 -m json.tool --no-ensure-ascii --indent 1 > data/uu-27-2022.json
   ```

2. Commit berkas itu **sebelum** diubah, dengan pesan seperti "Teks awal UU 27/2022".
3. Betulkan teksnya, lalu buat commit kedua. Dengan dua commit, pemeriksa bisa melihat tepat kata mana yang berubah.
4. Pastikan JSON masih sah. Perintah ini tidak menampilkan galat bila berkasnya benar:

   ```sh
   python3 -m json.tool data/uu-27-2022.json > /dev/null
   ```

5. Jalankan [pemeriksa otomatis](#pemeriksa-otomatis).

Jika pasalnya punya `versi`, betulkan juga versi yang bersangkutan. Lihat [riwayat perubahan](#riwayat-perubahan).

### Menambah peraturan baru

1. Unduh PDF resmi dari JDIH Setneg atau JDIH BPK.
2. Catat nomor halamannya di JDIH BPK. Untuk `https://peraturan.bpk.go.id/Details/361779`, nomornya `361779`. Nomor ini wajib karena setiap peraturan harus menaut ke PDF resminya.
3. Salin teksnya dulu, cocokkan dengan PDF, baru susun menjadi `data/<slug>.json` dengan [format di bawah](#format-data). Kalau dibantu AI, ikuti [Memakai AI](#memakai-ai). Cara termudah menyusunnya adalah membuka paket peraturan sejenis seperti pada langkah sebelumnya, lalu mengikuti susunannya.
4. Periksa hasilnya dengan [pemeriksa otomatis](#pemeriksa-otomatis) dan [aturan kualitas](#aturan-kualitas).
5. Di pull request, tulis keterangan untuk katalog: jenis, nomor, tahun, judul, singkatan, status, jumlah pasal, nomor BPK, dan paket yang cocok. Daftar paket ada di bagian `paket` pada `paket/katalog.json`, misalnya `pidana` atau `tanah`.

PDF-nya sendiri tidak perlu dimasukkan ke repositori, cukup tautannya.

## Memakai AI

Panduan ini berlaku untuk Gemini, ChatGPT, Claude, dan AI lain. Tidak ada panduan terpisah untuk tiap AI.

AI boleh membantu, tetapi hasilnya bisa terlihat rapi padahal salah. Penyebab yang paling sering:

- **Lapisan teks PDF-nya rusak.** Banyak PDF hasil pindai menyimpan teks tersembunyi yang salah baca, dan AI bisa memakai teks itu, bukan gambarnya. Contoh nyata dari PDF resmi Peraturan MK 1/2021: di gambar tertulis "huruf", "surat", dan "mengumumkan", tetapi teks tersembunyinya "hun1f", "svrat", dan "mengvmumkan". Urutan katanya di beberapa baris juga teracak.
- **Terlalu banyak halaman sekaligus.** AI mulai meringkas, melompati ayat, atau berhenti di tengah.
- **AI menebak.** Kata yang buram diganti dengan kata yang terasa cocok, atau pasalnya ditulis dari ingatan.
- **Menyalin dan menyusun JSON dalam satu perintah.** Kesalahan baca tertutup oleh susunan yang tampak benar.

Karena itu pekerjaannya dibagi menjadi empat langkah. Jangan digabung.

| Naskahnya | Cara menyalin (langkah 1 dan 2) |
| --- | --- |
| Lebih dari sekitar 20 halaman, sampai ribuan halaman | [Pakai alat](#naskah-panjang-pakai-alat). Semua halaman dibaca otomatis di komputermu |
| Pendek, atau tidak bisa memasang alat | [Pakai AI chat](#langkah-1-siapkan-gambar-halaman), beberapa halaman sekali kirim |

### Naskah panjang: pakai alat

Alat `salin_pdf.py` membaca PDF dari gambarnya, halaman demi halaman, dengan program OCR Tesseract. Alat ini gratis, berjalan tanpa internet, dan tidak memakai AI, jadi tidak meringkas atau mengarang kalimat. UU 6/2023 yang tebalnya 1.127 halaman selesai dalam sekitar 8 menit di komputer 4 inti.

1. Pasang Python 3.9 ke atas, Poppler, dan Tesseract dengan bahasa Indonesia:

   ```sh
   # Mac, dengan Homebrew
   brew install poppler tesseract tesseract-lang

   # Ubuntu, atau Windows lewat WSL
   sudo apt install poppler-utils tesseract-ocr tesseract-ocr-ind
   ```

2. Jalankan dari folder repositori. Simpan PDF-nya di luar folder repositori supaya tidak ikut terkirim:

   ```sh
   python3 aplikasi/alat/salin_pdf.py ~/Downloads/peraturan.pdf
   ```

   Kalau terhenti, jalankan perintah yang sama. Halaman yang sudah selesai dilewati. Untuk mencoba sebagian, tambahkan `--halaman 1-50`.

3. Hasilnya ada di folder `peraturan-salinan` di sebelah PDF:

   | Berkas | Isinya |
   | --- | --- |
   | `semua.txt` | Seluruh teks, dengan tanda `[Halaman N]` |
   | `halaman/` | Teks tiap halaman |
   | `periksa.md` | Halaman yang meragukan dan alasannya, misalnya nomor ayat yang melompat |

Alat ini tetap bisa salah, terutama pada nomor ayat, label huruf, tanda `;` yang terbaca `,`, tabel, dan rumus. Lanjutkan ke [langkah 3](#langkah-3-cocokkan-dengan-gambar), mulai dari halaman di `periksa.md`, lalu halaman lainnya.

**Dengan AI yang bisa membuka folder di komputermu** (misalnya Gemini CLI, Codex, atau Claude Code), pencocokan ratusan halaman tidak perlu dikirim satu per satu. Tempel perintah ini:

```text
Baca bagian "Memakai AI" di CONTRIBUTING.md. Cocokkan salinan di folder
peraturan-salinan dengan gambar halaman PDF-nya.

1. Mulai dari halaman yang tercatat di periksa.md, lalu semua halaman lain berurutan.
2. Kerjakan paling banyak 5 halaman per putaran. Buat gambar halamannya dari PDF, buka
   gambarnya, lalu bandingkan dengan halaman/NNNN.txt. Jangan memakai teks tersembunyi PDF.
3. Betulkan berkas halaman itu hanya bila gambarnya jelas. Kalau ragu, tulis
   [TIDAK TERBACA]. Jangan memperbaiki kata menurut ingatanmu.
4. Setelah tiap putaran, catat nomor halaman yang selesai dan perubahannya di kemajuan.md.
   Lanjutkan sampai semua halaman selesai. Kalau dimulai lagi, baca kemajuan.md dulu.
5. Jangan melaporkan selesai sebelum semua nomor halaman ada di kemajuan.md.
```

Setelah itu jalankan lagi `salin_pdf.py` supaya `semua.txt` memuat perbaikannya. Perbaikanmu di `halaman/` tidak ditimpa.

**Kalau hanya punya AI chat**, kirim halaman yang tercatat di `periksa.md` lebih dulu. Halaman lain bisa kamu baca sendiri di samping PDF. Peraturan yang tebal juga boleh dibagi: tulis di issue bab mana yang kamu kerjakan supaya orang lain bisa mengambil bab lain.

### Langkah 1: siapkan gambar halaman

1. Unduh PDF resmi. Jangan hanya memberi tautan atau nama peraturan, karena AI bisa menjawab dari ingatan.
2. Ubah halamannya menjadi gambar (PNG atau JPG), atau ambil tangkapan layar satu halaman penuh yang hurufnya terbaca jelas. Pastikan halamannya tegak.
3. Kirim **paling banyak 5 halaman** sekali kirim, lalu lanjutkan dengan halaman berikutnya. Batas ini untuk tiap pesan, bukan untuk seluruh peraturan. Untuk halaman yang buram, berisi tabel, atau berisi rumus, kirim satu per satu.

### Langkah 2: salin apa adanya

Mulai percakapan baru, lampirkan gambarnya, lalu tempel perintah ini. Ganti angka halamannya.

```text
Salin teks pada gambar halaman 1 sampai 5 ini huruf demi huruf.

Aturan:
1. Baca dari gambar. Jangan memakai teks tersembunyi di PDF, ingatanmu, atau internet.
2. Jangan meringkas, melompati, memperbaiki ejaan, mengganti kata, atau melanjutkan
   kalimat yang terpotong di akhir halaman. Salah ketik di naskah disalin apa adanya.
3. Kata yang tidak terbaca pasti ditulis [TIDAK TERBACA]. Jangan menebak.
4. Pertahankan semua nomor: BAB, Pasal, ayat (1), huruf a., angka 1.
5. Tulis [Halaman N] sebelum isi tiap halaman.
6. Lewati kop, nomor halaman, dan kata sambung di kaki halaman. Kata yang dipenggal
   di ujung baris disambung kembali.
7. Tulis teks biasa, bukan JSON.
8. Kalau tidak bisa menyelesaikan semua halaman, berhenti dan sebutkan halaman
   terakhir yang selesai.
```

Gabungkan hasil tiap bagian menurut urutan halaman. Kalau AI berhenti, menolak, atau mulai meringkas, kirim ulang satu halaman saja. Gemini kadang menghentikan salinan naskah undang-undang karena mengiranya kutipan karya orang lain. Bila satu halaman pun tetap ditolak, pakai AI lain untuk halaman itu.

### Langkah 3: cocokkan dengan gambar

Buka **percakapan baru**, lebih baik lagi dengan AI yang berbeda. Lampirkan gambar yang sama dan salinannya, lalu tempel:

```text
Bandingkan salinan ini dengan gambar halamannya, kata demi kata.
Jangan menulis ulang salinannya. Buat daftar perbedaan saja:
halaman | letak | di salinan | di gambar

Periksa terutama: ayat, huruf, atau angka yang hilang; nomor pasal, tahun, persen,
dan jumlah uang; tanda ; dan ,; kata "tidak", "dapat", "wajib", "dan", "atau", "dan/atau".
Kalau ragu, tulis RAGU. Kalau tidak ada perbedaan, sebutkan halaman yang sudah diperiksa.
```

Lihat sendiri setiap perbedaan dan setiap `[TIDAK TERBACA]` di PDF resmi, lalu betulkan salinannya. Jawaban AI bahwa "semua sudah sesuai" belum cukup: baca juga sendiri pasal-pasalnya di samping PDF.

### Langkah 4: susun menjadi JSON

Setelah salinannya benar, lampirkan salinan itu dan berkas `CONTRIBUTING.md` ini. Kerjakan satu bab setiap kali supaya jawabannya tidak terpotong.

```text
Susun BAB I dari salinan ini menjadi JSON menurut bagian "Format data" di CONTRIBUTING.md.
Pindahkan teksnya tanpa mengubah satu kata pun. Jangan menulis "..." atau "dan seterusnya".
Contoh di panduan hanya menunjukkan susunan, jangan menyalin isinya.
Keterangan yang tidak ada di salinan jangan dikarang. Sebutkan apa yang belum ada.
Di akhir, sebutkan jumlah pasal dan ayat yang disusun.
```

AI yang bisa membuka folder di komputermu bisa mengerjakan bab-babnya berurutan, dengan satu berkas untuk tiap bab. Gabungkan bab-babnya ke `isi`, cocokkan jumlah pasalnya dengan PDF, lalu jalankan [pemeriksa otomatis](#pemeriksa-otomatis).

Di pull request, sebutkan AI yang dipakai, halaman yang sudah kamu cocokkan sendiri dengan PDF, dan bagian yang masih meragukan. Mengirim beberapa bab yang sudah dicocokkan lebih berguna daripada satu peraturan penuh yang belum diperiksa.

### Untuk AI yang membaca berkas ini

- Ikuti langkah di atas satu per satu. Jangan membuat JSON langsung dari PDF.
- Kalau berkas atau gambarnya tidak bisa kamu buka, katakan. Jangan menulis bunyi pasal dari ingatan.
- Jangan menyatakan teks sudah dibandingkan dengan PDF bila kamu tidak melakukannya.
- Ubah hanya `data/<slug>.json`.

## Format data

Contoh ringkas satu peraturan:

```json
{
 "id": "pp-10-2026",
 "slug": "pp-10-2026",
 "jenis": "Peraturan Pemerintah",
 "nomor": "10",
 "tahun": 2026,
 "judul": "Judul Peraturan",
 "singkatan": "PP Judul Pendek",
 "bpk_id": 123456,
 "lembaran_negara": "Lembaran Negara Republik Indonesia Tahun 2026 Nomor ...",
 "sumber": "Diolah dari salinan resmi (PDF JDIH Kementerian Sekretariat Negara).",
 "status": { "berlaku": true, "catatan": "Berlaku sejak ...", "perubahan": [] },
 "konsideran": {
  "pembuka": ["DENGAN RAHMAT TUHAN YANG MAHA ESA", "PRESIDEN REPUBLIK INDONESIA,"],
  "menimbang": ["bahwa ...;"],
  "mengingat": ["Pasal 5 ayat (2) ...;"],
  "persetujuan": [],
  "memutuskan": "PERATURAN PEMERINTAH TENTANG ..."
 },
 "isi": [
  { "jenis": "bab", "nomor": "I", "judul": "KETENTUAN UMUM", "isi": [
   { "jenis": "pasal", "nomor": "1",
     "ayat": [
      { "nomor": 1, "teks": "Kalimat pembuka ayat:",
        "huruf": [
         { "label": "a", "teks": "butir huruf a; dan" },
         { "label": "b", "teks": "butir huruf b:",
           "angka": [ { "label": "1", "teks": "butir angka 1." } ] }
        ] }
     ],
     "penjelasan": [ { "label": "Ayat (1)", "isi": [ { "teks": "Cukup jelas." } ] } ],
     "riwayat": [] }
  ] }
 ],
 "penjelasan_umum": ["Paragraf pertama.", "Paragraf kedua."],
 "penutup": "Agar setiap orang mengetahuinya, ...",
 "pengesahan": {
  "disahkan": { "tempat": "Jakarta", "tanggal": "...", "jabatan": "PRESIDEN REPUBLIK INDONESIA", "nama": "..." },
  "diundangkan": { "tempat": "Jakarta", "tanggal": "...", "jabatan": "...", "nama": "..." }
 }
}
```

- `isi` bertingkat: `bab`, `bagian`, `paragraf`, lalu `pasal`. Tingkat yang tidak ada di naskah dilewati.
- `"nomor": null` pada ayat berarti pasal itu tidak dibagi menjadi ayat bernomor.
- Label ditulis tanpa tanda baca: `"a"`, bukan `"a."`.
- Kalimat yang muncul setelah daftar huruf ditulis di `penutup` pada ayatnya.
- Daftar yang langsung berada di bawah ayat selalu ditulis di `huruf`, walaupun labelnya angka. Contohnya daftar pengertian di Pasal 1: `"huruf": [ { "label": "1", "teks": "..." } ]`. Aplikasi tidak menampilkan `angka` yang langsung berada di bawah ayat. `angka` hanya dipakai di dalam `huruf`.
- `konsideran.pembuka` wajib diisi. Tanpa itu halaman bacanya gagal dibuka.

### Putusan MK pada pasal

Pasal yang amarnya disebut dalam putusan MK diberi catatan di `riwayat`:

```json
"riwayat": [
 { "jenis": "Diuji MK", "oleh": "Putusan MK No. 62/PUU-XXII/2024", "tanggal": "2 Januari 2025",
   "catatan": "Ringkasan amar.", "efek": "batal", "dasar": "putusan", "tautan": "https://s.mkri.id/..." }
]
```

- `efek`: `batal` (seluruh pasal), `sebagian` (ayat, huruf, atau frasa), atau `syarat` (dimaknai MK).
- `dasar`: berkas MK yang benar-benar dibaca, yaitu `putusan`, `ikhtisar`, `risalah`, atau `anotasi`. Berita dan ingatan bukan dasar.
- `"usang": true` bila pasalnya diubah sesudah putusan itu.

### Riwayat perubahan

Pasal yang pernah berubah punya `versi`, urut dari yang paling lama ke yang paling baru:

```json
"versi": [
 { "status": "asli", "sumber": "UU 1/2023", "berlaku": "2 Jan 2026", "ayat": [] },
 { "status": "diubah", "sumber": "UU 1/2026", "berlaku": "2 Jan 2026", "catatan": "Diubah oleh Pasal ...", "ayat": [] }
]
```

- Isi `ayat` di setiap versi dengan bunyi lengkap versi itu. Contoh di atas dikosongkan supaya pendek.
- `status` berisi `asli`, `diubah`, `disisipkan`, `dihapus`, atau `dicabut`.
- Putusan MK yang mengubah bunyi pasal juga menjadi satu versi (aplikasi 0.4.10): `status` `dimaknai`, `sebagian`, atau `dibatalkan`, `sumber` sama persis dengan `oleh` di `riwayat`, dan `berlaku` berisi tanggal putusan diucapkan. Tulis bunyi sesudah amar. Ayat atau huruf yang dibatalkan diisi `(dibatalkan MK)`; pemaknaan yang tidak bisa disisipkan ke kalimatnya ditulis `[dimaknai MK: “...”]` di akhir ayat; pasal yang dibatalkan seluruhnya memakai `ayat` kosong.
- `ayat` di tingkat pasal harus sama persis dengan `ayat` pada versi terakhir.
- Bunyi lama tidak dihapus, karena pembaca bisa membukanya sebagai riwayat.

Peraturan yang mengubah peraturan lain punya susunan yang lebih rumit. Buat issue dulu supaya caranya bisa dibahas bersama.

## Pemeriksa otomatis

Jalankan dari folder repositori, dengan `<slug>` milikmu:

```sh
python3 aplikasi/alat/bukti.py data uu-27-2022
```

Angka setelah nama peraturan adalah jumlah temuan. `0` berarti tidak ada nomor yang melompat, butir kosong, atau tanda salah baca yang lazim. Lihat setiap temuan di PDF, karena sebagian memang begitu di naskahnya.

Program ini **tidak bisa** mengetahui kata yang salah atau kalimat yang dikarang. Hasil `0` tidak menggantikan pencocokan dengan PDF.

## Aturan kualitas

Periksa ini sebelum mengirim:

- [ ] Teks sudah dibandingkan dengan PDF resmi, termasuk penjelasannya.
- [ ] Nomor pasal, ayat (1), (2), (3), huruf a, b, c, dan angka 1, 2, 3 urut tanpa celah. Label yang melompat biasanya berarti ada butir yang hilang atau menempel ke butir lain. Celah yang memang ada di naskah, misalnya karena pasal dihapus, disebutkan di pull request.
- [ ] Salah baca OCR yang umum sudah dicari: `l`, `I`, dan `1` yang tertukar, `O` dan `0`, `fl.` untuk `f.`, serta `(S)` untuk `(5)`. Betulkan menurut gambar halaman, bukan menurut tebakan.
- [ ] Tidak ada `[TIDAK TERBACA]` atau `...` yang tersisa.
- [ ] Angka dan persen cocok dengan bilangan yang ditulis dengan huruf, misalnya "20% (dua puluh persen)".
- [ ] Rumus dan tabel dicek langsung ke gambar halaman PDF.
- [ ] Tidak ada butir kosong di `menimbang` dan `mengingat`.
- [ ] Kop halaman, nomor halaman, dan kata sambung di kaki halaman tidak ikut masuk.
- [ ] Bunyi peraturan tidak diperbaiki menurut pendapat sendiri. Salah ketik di naskah resmi dibiarkan dan dicatat di pull request.

### Yang tidak boleh dimuat

- **Watermark, nama, logo, atau tautan situs pihak lain** yang menempel di salinan PDF. Pakailah PDF bersih dari JDIH.
- **Ringkasan, anotasi, terjemahan, atau komentar milik orang lain.** Yang dimuat hanya naskah peraturan.
- **Data pribadi**, baik milikmu maupun orang lain, di berkas, issue, maupun pull request. Nama pejabat yang memang tercantum di naskah peraturan boleh dimuat.

Nama dan email di commit Git bisa dilihat semua orang. Kalau tidak ingin email aslimu tampil, pakai [alamat noreply dari GitHub](https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-personal-account-on-github/managing-email-preferences/setting-your-commit-email-address).

## Hak cipta

Menurut Pasal 42 huruf b UU Nomor 28 Tahun 2014 tentang Hak Cipta, tidak ada hak cipta atas peraturan perundang-undangan. Karena itu naskahnya boleh dimuat di sini. Hal itu tidak berlaku untuk tulisan pihak lain tentang peraturan, seperti anotasi dan komentar.

Kode di folder `aplikasi/` berlisensi [GPL-3.0](aplikasi/LICENSE), dan perubahan yang kamu kirim ke folder itu memakai lisensi yang sama. Bagian lain selain naskah peraturan belum mencantumkan lisensi. Dengan mengirim kontribusi, kamu menyatakan berhak mengirimkannya dan setuju kontribusi itu dimuat serta disebarkan bersama HukumApa.
