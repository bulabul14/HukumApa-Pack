// HukumApa: Forum dan Opini.
// Di rilis ini keduanya terkunci (gembok, "Coming soon") karena belum ada server. Tampilannya sudah disiapkan di bawah untuk nanti.
// Untuk melihat rancangannya saat mengembangkan: localStorage.setItem('hukumapa-komunitas', 'buka'), lalu buka lagi halamannya.
// Semua nama, angka, dan tulisan di dalamnya hanya contoh; tidak ada yang tampil selama terkunci.
window.KOMUNITAS = (() => {
  const terbuka = () => { try { return localStorage.getItem('hukumapa-komunitas') === 'buka'; } catch (e) { return false; } };
  const G = {
    api: '<path d="M12 3c1 4 6 5.5 6 11a6 6 0 0 1-12 0c0-2.5 1.2-4 2.5-5 0 2 1 3 2 3 0-3-.5-6 1.5-9z"/>', kom: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', tambah: '<path d="M12 5v14M5 12h14"/>',
    bagi: '<circle cx="6" cy="12" r="2.5"/><circle cx="17" cy="6" r="2.5"/><circle cx="17" cy="18" r="2.5"/><path d="m8.3 10.8 6.4-3.6M8.3 13.2l6.4 3.6"/>', simpan: '<path d="M6 4h12v16l-6-4-6 4z"/>', lapor: '<path d="M5 21V4h13l-3 4.5 3 4.5H5"/>',
    kartu: '<path d="M4 5h16v6H4zM4 13h16v6H4z"/>', ringkas: '<path d="M4 7h16M4 12h16M4 17h16"/>', semat: '<path d="M9 4h6l-1 6 3 3v2H7v-2l3-3-1-6zM12 15v5"/>', gambar: '<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4"/>', bidang: '<path d="M4 4h7l9 9-7 7-9-9zM8 8h.01"/>', orang: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20c1-4 4-6 7.5-6s6.5 2 7.5 6"/>'
  };
  const g = (k, z = 16) => '<svg class="ik" width="' + z + '" height="' + z + '" viewBox="0 0 24 24" aria-hidden="true">' + G[k] + '</svg>';
  // Semua nilai yang nanti datang dari pengguna atau server melewati E sebelum menjadi HTML.
  const E = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const WARNA = { R: '#2E7D5B', N: '#2E7D5B', B: '#B35C00', S: '#1B55B5', D: '#6B2FA0' };
  const foto = h => '<span class="kf" style="background:' + (WARNA[h] || '#62626A') + '">' + E(h) + '</span>';
  const lencana = l => l ? '<span class="kl ' + E(l.toLowerCase()) + '">' + (l === 'Ahli' ? '✓ ' : '') + E(l) + '</span>' : '';
  const orang = (n, l, ket, kanan = '') => '<div class="ko">' + foto([...String(n)][0]) + '<span>' + E(n) + '</span>' + lencana(l) + '<span>' + E(ket) + '</span><i></i>' + kanan + '</div>';
  const NAMA = { api: 'Api', kom: 'Komentar', tambah: 'Ikuti', bagi: 'Bagikan', simpan: 'Simpan', lapor: 'Laporkan' };
  const aksi = (xs, kanan = '') => '<div class="ka">' + xs.map(([k, n]) => '<button type="button" class="' + k + '" data-a="' + k + '" aria-label="' + NAMA[k] + (n ? ', ' + E(n) : '') + '" title="' + NAMA[k] + '">' + g(k) + (n === undefined ? '' : '<b>' + E(n) + '</b>') + '</button>').join('') + '<i></i>' + kanan + '</div>';
  const chip = (xs, on = 0) => xs.map((t, i) => '<button type="button" class="cj1" aria-pressed="' + (i === on) + '">' + E(t) + '</button>').join('');
  const ke = (a, t, k = 'kt') => '<a class="' + k + '" href="#' + E(a) + '">' + E(t) + '</a>';
  const TANYA = [
    { n: 'Rina', l: 'Anggota', w: '2 jam lalu', p: 'UU 27/2026', t: 'Masa percobaan dalam PKWT, masih boleh?', j: 'Dimas · Ahli ketenagakerjaan', a: 24, k: 4 },
    { n: 'Bayu', l: 'Anggota', w: 'kemarin', p: 'KUHP, Pasal 613', t: 'Bagaimana membaca ayat (3) Pasal 613?', a: 3, k: 0 },
    { n: 'Sari', l: 'Kontributor', w: '3 hari lalu', p: 'UU ITE, Pasal 40', t: 'Pemutusan akses internet setelah putusan MK, bagaimana sekarang?', j: 'Nadia · Ahli hukum tata negara', a: 41, k: 7 }];
  const pasal = (t, kanan, k = '', ket = '') => '<div class="kp1 ' + k + '"><b>' + E(t) + (ket ? '<small>' + E(ket) + '</small>' : '') + '</b>' + kanan + '</div>';
  const judul = (j, k) => '<h1>' + E(j) + '</h1><p class="ks">' + E(k) + '</p>';
  let ringkas = false;

  const LAYAR = {
    forum: () => judul('Forum', 'Tanya soal hukum, dijawab pengguna dan ahli. Isi di bawah ini contoh.')
      + '<a class="kk1 kq" href="#forum/tulis">' + foto('K') + '<span class="ki">Apa pertanyaan hukummu?</span><span class="kt u">Tanya</span></a>'
      + '<div class="kr">' + chip(['Untukmu', 'Belum dijawab', 'Diikuti']) + '<i></i><span class="ksw"><button type="button" data-t="kartu" aria-pressed="' + !ringkas + '" title="Tampilan kartu" aria-label="Tampilan kartu">' + g('kartu') + '</button><button type="button" data-t="ringkas" aria-pressed="' + ringkas + '" title="Tampilan ringkas" aria-label="Tampilan ringkas">' + g('ringkas') + '</button></span><button type="button" class="kbd">Semua bidang</button></div>'
      + (ringkas ? '<ul class="lm-l">' + TANYA.map(x => '<li class="lb"><a href="#forum/diskusi"><span><b>' + E(x.t) + '</b><i>' + E(x.p) + ' · ' + E(x.n) + ' · ' + (x.j ? '✓ dijawab ahli' : 'belum dijawab') + '</i></span><span class="kn1">' + g('api') + '<b>' + E(x.a) + '</b>' + g('kom') + '<b>' + E(x.k) + '</b></span></a></li>').join('') + '</ul>'
        : TANYA.map(x => '<article class="kk1">' + orang(x.n, x.l, x.w, '<span class="kx">' + E(x.p) + '</span>') + '<h2><a href="#forum/diskusi">' + E(x.t) + '</a></h2>' + (x.j ? '<div class="kj"><b>✓ Jawaban terbaik · ' + E(x.j) + '</b><p>Contoh jawaban: penjelasan singkat dengan rujukan ke pasalnya tampil di sini… Baca selengkapnya</p></div>' : '<p class="ks">Belum ada jawaban. Jadilah yang pertama menjawab.</p>') + aksi([['api', x.a], ['kom', x.k], ['tambah'], ['bagi']], ke('forum/diskusi', 'Jawab', x.j ? 'kt' : 'kt u')) + '</article>').join('')),
    'forum/diskusi': () => ke('forum', '‹ Forum') + orang('Rina', 'Anggota', '2 jam lalu') + '<h1>Masa percobaan dalam PKWT, masih boleh?</h1><p>Contoh isi pertanyaan: penanya menjelaskan keadaannya di sini, misalnya lama kontrak dan isi perjanjiannya.</p>'
      + pasal('UU 27/2026 · pasal terkait', '<a href="#uu-27-2026">Buka di tab baru</a>') + aksi([['api', 24], ['kom', 4], ['tambah'], ['bagi']])
      + '<h2 class="kh">2 jawaban</h2><div class="kj b"><b>✓ Jawaban terbaik</b>' + orang('Dimas', 'Ahli', '1 jam lalu') + '<p>Contoh jawaban: penjelasan ahli dengan rujukan ke pasalnya.</p>' + aksi([['api', 18], ['kom', 1], ['bagi']]) + '</div>'
      + '<div class="kbl">' + orang('Rina', '', '50 menit lalu') + '<p>Contoh balasan: terima kasih, saya mau tanya lanjutannya.</p></div>'
      + '<div class="kjl">' + orang('Bayu', 'Anggota', '30 menit lalu') + '<p>Contoh jawaban pengguna lain.</p>' + aksi([['api', 2], ['kom', 0], ['bagi'], ['lapor']]) + '</div>'
      + '<form class="kq">' + foto('K') + '<input class="ki" placeholder="Tulis jawabanmu…" aria-label="Tulis jawabanmu"><button class="kt u">Kirim</button></form>',
    'forum/tulis': () => '<form class="kk1 ktl"><div class="kr">' + ke('forum', '✕') + '<i></i><button type="button" class="tl">Draf</button><button class="kt u">Posting</button></div><div class="ktq">' + foto('K') + '<div><button type="button" class="kss">Sebagai kamu ▾</button><input placeholder="Apa pertanyaan hukummu?" aria-label="Pertanyaan" maxlength="200"><textarea rows="2" placeholder="Tambahkan cerita keadaannya kalau perlu." aria-label="Cerita" maxlength="500"></textarea>'
      + pasal('KUHP, Pasal 613', '<button type="button" aria-label="Lepas pasal">✕</button>', 'a', 'Ketentuan Peralihan · disematkan dari Favorit') + '</div></div><div class="kr kal">' + [['semat', 'Sematkan pasal'], ['gambar', 'Gambar'], ['bidang', 'Bidang hukum'], ['orang', 'Tanpa nama']].map(([k, t]) => '<button type="button" title="' + t + '" aria-label="' + t + '">' + g(k, 17) + '</button>').join('') + '<i></i><small>0 / 500</small></div></form>'
      + '<section class="kk1"><div class="kr"><b>Sematkan pasal, peraturan, atau putusan</b><i></i>' + chip(['Favorit', 'Terakhir dibaca', 'Cari']) + '</div><ul class="lm-l">' + [['KUHP, Pasal 613', 'Ketentuan Peralihan', '✓'], ['UU TNI, Pasal 47', 'Jabatan yang dapat diduduki prajurit', '+'], ['Putusan MK 311/PUU-XXIV/2026', 'Pemutusan akses internet dalam UU ITE', '+']].map(([a, b, t]) => '<li class="lb"><button type="button"><span><b>' + E(a) + '</b><i>' + E(b) + '</i></span><em>' + E(t) + '</em></button></li>').join('') + '</ul></section>'
      + '<p class="kw">Jangan tulis nama atau data pribadi orang lain. Jawaban di forum bukan nasihat hukum resmi.</p>',
    'forum/lapor': () => ke('forum/diskusi', '‹ Kembali') + '<h1>Laporkan jawaban ini</h1><p class="ks">Laporan hanya dilihat moderator. Penulis tidak tahu siapa yang melapor.</p><form class="klp">' + ['Isinya keliru atau menyesatkan', 'Menghina, memfitnah, atau melecehkan', 'Memuat data pribadi orang', 'Iklan atau spam', 'Mengaku ahli padahal bukan', 'Lainnya'].map((t, i) => '<label><input type="radio" name="alasan"' + (i ? '' : ' checked') + '>' + t + '</label>').join('') + '<textarea rows="3" placeholder="Catatan untuk moderator (boleh dikosongkan)" aria-label="Catatan untuk moderator"></textarea><button class="kt u">Kirim laporan</button></form>',
    'forum/moderasi': () => '<div class="ko"><h1>Moderasi</h1>' + lencana('Moderator') + '</div><p class="ks">Hanya terlihat oleh moderator dan admin. Isi di bawah ini contoh.</p><div class="kr">' + chip(['Menunggu 3', 'Disembunyikan', 'Selesai']) + '</div>'
      + [['Isinya keliru atau menyesatkan', 'Jawaban · 3 laporan · 20 menit lalu', 'Contoh: jawaban yang dilaporkan tampil di sini.'], ['Memuat data pribadi orang', 'Pertanyaan · 1 laporan · 1 jam lalu', 'Contoh: pertanyaan yang menyebut identitas orang lain.'], ['Iklan atau spam', 'Komentar · 2 laporan · kemarin', 'Contoh: komentar berisi tawaran jasa.']].map(([a, k, t]) => '<article class="kk1"><b class="tx-cabut">' + E(a) + '</b><small>' + E(k) + '</small><p>' + E(t) + '</p><div class="kr">' + ['Biarkan', 'Sembunyikan', 'Hapus', 'Tegur penulis'].map(x => '<button type="button" class="kt">' + x + '</button>').join('') + '</div></article>').join(''),
    'forum/lencana': () => '<h1>Lencana</h1><p class="ks">Usulan: tingkatan pengguna di forum dan cara mendapatkannya.</p><ul class="lm-l">' + [['Anggota', 'Semua yang punya akun.', 'Bertanya, menjawab, melapor.'], ['Kontributor', 'Jawabannya beberapa kali dipilih sebagai jawaban terbaik.', 'Menyarankan perbaikan pertanyaan dan tautan pasal.'], ['Ahli', 'Identitas dan latar hukumnya sudah diperiksa.', 'Jawabannya ditandai dan tampil lebih atas.'], ['Moderator', 'Ditunjuk admin.', 'Menangani laporan, menyembunyikan dan menghapus.'], ['Admin', 'Pengelola HukumApa.', 'Mengangkat moderator dan memverifikasi ahli.']].map(([l, c, b]) => '<li class="lb kln"><span class="k1">' + lencana(l) + '</span><span><b>' + E(c) + '</b><i>Bisa: ' + E(b) + '</i></span></li>').join('') + '</ul>',
    opini: () => judul('Opini', 'Tulisan para ahli tentang pasal dan putusan. Isi di bawah ini contoh.') + '<div class="kr">' + chip(['Terbaru', 'Penulis diikuti', 'Disimpan']) + '<i></i><button type="button" class="kbd">Semua bidang</button>' + ke('opini/tulis', 'Tulis opini', 'kt u') + '</div>'
      + '<article class="kou">' + orang('Nadia', 'Ahli', '· Hukum tata negara · 6 menit baca') + '<h2><a href="#opini/baca">Pasal 47 UU TNI setelah putusan MK</a></h2><p class="ks">Contoh ringkasan: dua kalimat pembuka tulisan tampil di sini supaya pembaca tahu isinya sebelum membuka.</p>' + aksi([['api', 58], ['kom', 12], ['simpan'], ['bagi']]) + '</article>'
      + [['Dimas', 'Ahli', '· 4 menit baca', 'Sanksi administratif didahulukan: apa artinya', 31, 5], ['Sari', 'Kontributor', '· 5 menit baca', 'Peralihan PKWT ke undang-undang baru', 17, 3]].map(([n, l, k, t, a, m]) => '<article class="kol1">' + orang(n, l, k) + '<h2><a href="#opini/baca">' + E(t) + '</a></h2>' + aksi([['api', a], ['kom', m], ['simpan'], ['bagi']]) + '</article>').join(''),
    'opini/baca': () => ke('opini', '‹ Opini') + '<h1>Pasal 47 UU TNI setelah putusan MK</h1>' + orang('Nadia', 'Ahli', '· 22 Desember 2026 · 6 menit baca') + pasal('UU TNI, Pasal 47 · Putusan MK 238/PUU-XXIII/2025', '<button type="button">Belah dua</button>')
      + '<div class="kis"><p>Contoh paragraf pembuka: penulis menjelaskan persoalan yang dibahas dan mengapa penting bagi pembaca.</p><p>Contoh paragraf isi: uraian pendapat penulis, dengan rujukan yang bisa diklik ke pasal atau pertimbangan putusan.</p><p>Contoh paragraf penutup: kesimpulan penulis dan hal yang masih diperdebatkan.</p></div><p class="kw">Pendapat pribadi penulis, bukan nasihat hukum resmi.</p>' + aksi([['api', 58], ['kom', 12], ['simpan'], ['bagi']]),
    'opini/tulis': () => '<form><div class="kr">' + ke('opini', '✕') + '<i></i><small>Draf tersimpan</small><button type="button" class="kt">Pratinjau</button><button class="kt u">Terbitkan</button></div><input class="kjd" placeholder="Judul opini" aria-label="Judul opini">' + orang('Kamu', 'Kontributor', '· menulis') + '<button type="button" class="kbd lr">+ Sematkan pasal atau putusan yang dibahas</button><div class="kat">' + ['B', 'I', 'Judul', 'Kutip', 'Daftar', 'Tautan'].map(t => '<button type="button">' + t + '</button>').join('') + '</div><textarea class="klb" rows="10" placeholder="Tulis pendapatmu di sini…" aria-label="Isi opini"></textarea></form><p class="kw">Opini bisa ditulis oleh Ahli dan Kontributor. Jangan memuat data pribadi orang lain.</p>'
  };

  function gambar(nama, sub, I) {
    const el = I.$('lembar');
    if (!terbuka()) { el.innerHTML = '<div class="kunci"><h1 class="vh">' + (nama === 'forum' ? 'Forum' : 'Opini') + '</h1>' + I.ikn('gembok', 44) + '<p>Coming soon</p></div>'; return; }
    el.innerHTML = '<div class="kms">' + (LAYAR[nama + (sub ? '/' + sub : '')] || LAYAR[nama])() + '</div>';
    const w = el.firstElementChild;
    w.addEventListener('submit', e => { e.preventDefault(); I.pesan('Ini baru rancangan tampilan, belum tersambung ke server.'); });
    w.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.t) { ringkas = b.dataset.t === 'ringkas'; gambar(nama, sub, I); }
      else if (b.dataset.a === 'lapor') location.hash = '#forum/lapor';
      else if (b.type !== 'submit') I.pesan('Ini baru rancangan tampilan, belum tersambung ke server.');
    });
  }
  return { gambar, terbuka };
})();
