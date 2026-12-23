# Paket Hukum

Teks peraturan perundang-undangan Indonesia dalam bentuk data (bukan PDF), untuk dibaca lewat aplikasi HukumApa.

Isi repositori:

- `paket/katalog.json`: daftar paket dan peraturan, nomor versi, ukuran, sidik SHA-256, dan tautan PDF resmi.
- `paket/<nama>-v<versi>.json.gz`: teks satu peraturan per pasal, penjelasan, dan riwayat perubahannya.
- `semua.hukumapa`: semuanya dalam satu berkas, untuk dipasang tanpa internet lewat "Pasang dari berkas".

Alamat katalog untuk aplikasi:

```
https://raw.githubusercontent.com/bulabul14/paket-hukum/main/paket/katalog.json
```

Bila isi peraturan berubah, nomor versinya naik dan berkas barunya ditambahkan di samping yang lama. Berkas lama jangan dihapus atau ditimpa, karena aplikasi yang belum memuat katalog terbaru masih memakainya.

**Ini bukan naskah resmi.** Teks diolah dari PDF, sebagian lewat pengenalan huruf otomatis, dan digabung dengan perubahannya agar mudah dibaca, jadi bisa memuat kesalahan. Untuk keperluan hukum, periksa PDF resmi yang ditautkan di setiap peraturan.
