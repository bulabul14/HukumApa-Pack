# HukumApa

Perpustakaan peraturan perundang-undangan dan putusan MK untuk komputer. Isinya dibaca sebagai teks, bisa dicari, dan tetap terbuka tanpa internet.

> **About HukumApa (English):** HukumApa is a free, open-source (GPL-3.0), offline-first desktop reader for Indonesian legislation (UUD 1945, Undang-Undang, PP, Perpres) and Constitutional Court (*Mahkamah Konstitusi*) decisions, built with Rust and Tauri. It provides fast full-text search, article version history, cross-reference previews, local notes, PDF export, and an optional read-only local MCP server (`hukumapa --mcp`) with zero telemetry.

## Unduh aplikasi

| Komputer | Berkas (v0.5.0) |
| --- | --- |
| Windows 64-bit | [HukumApa_0.5.0_x64-setup.exe](https://github.com/bulabul14/HukumApa-Pack/releases/download/v0.5.0/HukumApa_0.5.0_x64-setup.exe) |
| Mac (Intel & Apple Silicon, macOS 11 ke atas) | [HukumApa_0.5.0_universal.dmg](https://github.com/bulabul14/HukumApa-Pack/releases/download/v0.5.0/HukumApa_0.5.0_universal.dmg) |
| Paket data luring (semua peraturan & putusan) | [semua.hukumapa](https://github.com/bulabul14/HukumApa-Pack/releases/download/v0.5.0/semua.hukumapa) |

Versi 0.5.0, masih prototipe. Semua berkas rilis, sidik SHA-256, dan catatan rilis tersedia di halaman [GitHub Releases](https://github.com/bulabul14/HukumApa-Pack/releases/tag/v0.5.0).

Aplikasi ini belum ditandatangani secara digital, jadi komputer akan menampilkan peringatan saat pertama dibuka. Lanjutkan hanya bila berkasnya kamu unduh dari halaman ini.

- **Windows:** klik **More info**, lalu **Run anyway**. Pasang saat ada internet, karena pemasang mengunduh Microsoft WebView2 bila belum ada.
- **Mac:** buka berkas `.dmg`, pindahkan HukumApa ke folder **Applications**, coba buka sekali, lalu masuk ke **System Settings > Privacy & Security** dan klik **Open Anyway**.

Mulai versi 0.3.0, aplikasi memeriksa versi baru sendiri dan menawarkan tombol **Perbarui**. Tidak ada yang diunduh sebelum tombol itu ditekan, dan pembaruan yang tanda tangannya tidak cocok ditolak. Versi yang lebih lama perlu dipasang ulang sekali dari halaman ini. Di Mac, pindahkan HukumApa ke folder **Applications** dulu supaya bisa diperbarui.

Di dalam aplikasi, buka **Tambah peraturan** dan pilih peraturan yang diperlukan. Bila ada aturan baru atau perubahan, aplikasi memberi tahu saat ada internet.

Putusan MK ada di bagian **Putusan MK** di halaman awal. Katalog saat ini memuat **1.275 peraturan** (termasuk seluruh Undang-Undang tahun 2000 sampai 2026) dan **122 Putusan MK** yang terhubung langsung ke pasal-pasal undang-undang yang diuji.

Peraturan yang sedang dibaca bisa disimpan sebagai PDF atau dicetak lewat **Unduh / Cetak**, seluruhnya atau satu pasal saja. Tiap halamannya diberi label kecil berisi asal unduhan dan tautan ke PDF resmi.

## Fitur pencarian dan riset

- **Pencarian lintas pasal dengan saringan:** mendukung peringkat relevansi BM25, saringan status berlaku, jenis peraturan (`UUD`, `UU`, `Perppu`, `PP`, `Perpres`), dan tahun pengundangan. Di dalam halaman baca, tekan `Ctrl+K` (atau `⌘+K`) lalu ketik nomor pasal (misalnya `27A`) dan tekan `Enter` untuk melompat langsung.
- **Tautan silang dan pratinjau melayang:** rujukan antar-pasal dan antar-peraturan (misalnya `Pasal 27A` atau `UU Nomor 1 Tahun 2023`) otomatis menjadi tautan halus. Arahkan kursor untuk mengintip bunyi pasal tanpa pindah halaman.
- **Perbandingan perubahan tingkat kata:** pada pasal yang memiliki riwayat versi, tekan tombol **Bandingkan** untuk menyorot kata yang dihapus dan ditambahkan dibandingkan versi sebelumnya.
- **Catatan berlabel dan salin sitasi:** tombol **Salin** di tiap pasal menyertakan rujukan peraturan beserta perubahan terakhirnya, dan catatan lokal bisa dikelompokkan dengan **Label / perkara**.
- **Saringan Putusan MK dan tampilan Per UU:** daftar Putusan MK bisa disaring menurut amar dan tahun, atau dikelompokkan berdasarkan undang-undang yang diuji lewat tampilan **Per UU**.

## Integrasi AI lokal (MCP)

HukumApa menyediakan server Model Context Protocol (MCP) baca-saja lewat `hukumapa --mcp` agar perpustakaan SQLite lokal bisa dibaca langsung oleh aplikasi AI seperti Claude Desktop, Cursor, atau Antigravity tanpa internet. Konfigurasi JSON-nya bisa disalin langsung dari halaman **Setelan** di dalam aplikasi. Panduan teknis lengkap ada di [MCP.md](MCP.md).

## Bukan naskah resmi

Teks di sini diolah dari PDF, sebagian lewat pengenalan huruf otomatis, dan digabung dengan perubahannya agar mudah dibaca. Isinya bisa memuat kesalahan. Untuk keperluan hukum, periksa PDF resmi yang ditautkan di setiap peraturan. Asal teksnya dijelaskan di [Sumber dan cara pengolahan](SUMBER.md).

## Data paket

- `paket/katalog.json`: daftar paket, peraturan, dan putusan, nomor versi, ukuran, sidik SHA-256, dan tautan PDF resmi.
- `paket/<nama>-v<versi>.json.gz`: teks satu peraturan per pasal, penjelasan, dan riwayat perubahannya.
- `pembaruan/`: berkas pembaruan aplikasi yang sudah ditandatangani, dibaca oleh aplikasi.
- [`semua.hukumapa`](semua.hukumapa?raw=true): semuanya dalam satu berkas, untuk dipasang tanpa internet lewat **Pasang dari berkas**.

Bila isi peraturan berubah, nomor versinya naik dan berkas barunya ditambahkan di samping yang lama. Berkas lama jangan dihapus atau ditimpa, karena aplikasi yang belum memuat katalog terbaru masih memakainya.

## Kode aplikasi

HukumApa open source. Kode programnya ada di folder [`aplikasi/`](aplikasi/) dan berlisensi [GPL-3.0](aplikasi/LICENSE): siapa pun boleh memakai, mempelajari, dan mengubahnya, dan versi ubahan yang disebarkan wajib tetap terbuka dengan lisensi yang sama. Cara membangunnya ada di [README kode](aplikasi/README.md).

Lisensi itu berlaku untuk isi folder `aplikasi/`. Huruf di dalamnya berlisensi SIL Open Font License.

## Keamanan, privasi, dan tanda tangan kode

- **Privasi:** HukumApa bekerja luring (*offline-first*) tanpa telemetri atau pelacakan. Program ini tidak mengirimkan informasi apa pun ke sistem jaringan lain kecuali diminta langsung oleh pengguna (misalnya mengunduh paket peraturan, memeriksa pembaruan, atau membuka tautan PDF resmi).
- **Tanda tangan kode:** Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/). Rincian kebijakan penandatanganan kode dan privasi ada di [CODE_SIGNING_POLICY.md](CODE_SIGNING_POLICY.md), dan pelaporan kerentanan ada di [SECURITY.md](SECURITY.md).

## Hak cipta

© 2026 KP-Alternatif, AKL Aby, ibnuasyi, dan Novalino, untuk aplikasi HukumApa: program, rancangan tampilan, dan ringkasan yang kami tulis. Naskah peraturan dan putusan adalah dokumen resmi negara dan bukan milik HukumApa.
