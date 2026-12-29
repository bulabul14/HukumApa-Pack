// HukumApa: halaman menu panel kiri (Terakhir dibaca, Favorit, Perpustakaanku, Peraturan, Putusan MK, Putusan Pengadilan, Peraturan Daerah).
// Semuanya digambar di #lembar. I berisi data dan alat dari app.js; Forum dan Opini ada di komunitas.js.
window.buatHalaman = I => {
  const { el, esc, link } = I, LANGKAH = 60;
  const lipat = '<svg class="ik" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>';
  const MATA = '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>';
  // Pilihan tiap halaman diingat selama tab ini terbuka.
  const S = {}, st = n => S[n] || (S[n] = { q: '', tahun: '', jenis: '', n: LANGKAH });
  const kepala = (judul, ket) => '<h1>' + esc(judul) + '</h1><p class="ks">' + ket + '</p>';
  const kotakCari = (ph, q) => '<label class="lm-c">' + I.ikn('cari', 17) + '<input type="search" data-cari placeholder="' + esc(ph) + '" aria-label="' + esc(ph) + '" value="' + esc(q) + '" autocomplete="off" spellcheck="false"></label>';
  // Pilihan yang belum punya isi tetap terlihat tetapi tidak bisa dibuka.
  const pilih = (kunci, semua, isi, kini) => '<span class="lm-s' + (kini ? ' on' : '') + (isi.length ? '' : ' mati') + '"><select data-s="' + kunci + '" aria-label="' + esc(semua) + '"' + (isi.length ? '' : ' disabled title="Belum ada isinya"') + '><option value="">' + esc(semua) + '</option>' + isi.map(x => { const [v, t] = Array.isArray(x) ? x : [x, x]; return '<option value="' + esc(v) + '"' + (String(v) === String(kini) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>' + lipat + '</span>';
  const chip = (kunci, kini, daftar) => '<div class="lm-j" role="group" aria-label="Saring jenis">' + daftar.map(([v, t, n]) => '<button type="button" class="cj1" data-j="' + kunci + '" data-v="' + esc(v) + '" aria-pressed="' + (kini === v) + '">' + esc(t) + ' <small>' + n.toLocaleString('id-ID') + '</small></button>').join('') + '</div>';
  // judul dan ket adalah teks biasa dan di-escape di sini. HTML yang sudah aman (sorotan hasil cari) harus ditandai: { html }.
  const teksHtml = x => x && x.html !== undefined ? x.html : esc(x);
  const baris = (ke, judul, ket, kanan = '', alat = '') => '<li class="lb"><a href="' + esc(ke) + '"><span><b>' + teksHtml(judul) + '</b><i>' + teksHtml(ket) + '</i></span>' + kanan + '</a>' + alat + '</li>';
  const daftar = (xs, gambar, n, kosong) => xs.length ? '<ul class="lm-l">' + xs.slice(0, n).map(gambar).join('') + '</ul>' + (xs.length > n ? '<button type="button" class="tb" data-lagi>Tampilkan lebih banyak (' + (xs.length - n).toLocaleString('id-ID') + ' lagi)</button>' : '') : '<div class="lm-k">' + kosong + '</div>';
  const kosongCari = '<b>Tidak ada yang cocok.</b><p>Coba kata lain, atau <button type="button" class="tl" data-ulang>hapus pencarian dan saringan</button>.</p>';
  const tahunDari = xs => [...new Set(xs.flatMap(r => String(r.tahun || '').match(/\d{4}/g) || []))].sort().reverse();
  const cocokTahun = (r, t) => !t || String(r.tahun || '').includes(t);

  /* Peraturan: "6 2023", "6/2023", dan "uu no 6 tahun 2023" mencari nomor dan tahun persis. */
  const JENIS = { uu: 'Undang-Undang', 'undang-undang': 'Undang-Undang', perpu: 'Peraturan Pemerintah Pengganti Undang-Undang', perppu: 'Peraturan Pemerintah Pengganti Undang-Undang', pp: 'Peraturan Pemerintah', 'peraturan pemerintah': 'Peraturan Pemerintah', perpres: 'Peraturan Presiden', 'peraturan presiden': 'Peraturan Presiden', pmk: 'Peraturan Mahkamah Konstitusi', 'peraturan mk': 'Peraturan Mahkamah Konstitusi' };
  function cariReg(xs, teks) {
    const q = I.rbNorm(teks).trim(), toks = q.split(/\s+/).filter(Boolean);
    if (!toks.length) return [xs, []];
    const m = q.match(/^(uu|undang-undang|perpu|perppu|pp|peraturan pemerintah|perpres|peraturan presiden|pmk|peraturan mk)?\s*(?:no(?:mor)?\.?)?\s*(\d+[a-z]?)\s*(?:\/|\s|tahun)\s*(?:tahun\s*)?(\d{4})$/);
    if (m) return [xs.filter(r => String(r.nomor).toLowerCase() === m[2] && String(r.tahun) === m[3] && (!m[1] || JENIS[m[1]] === r.jenis)), []];
    const inti = r => I.rbNorm([r.singkatan, r.judul, r.nomor, r.tahun].join(' ')), skor = new Map();
    const ada = xs.filter(r => toks.every(t => I.rbHay(r).includes(t)));
    for (const r of ada) skor.set(r, toks.every(t => inti(r).includes(t)) ? 0 : 1);
    return [ada.slice().sort((a, b) => skor.get(a) - skor.get(b)), toks];
  }
  function cariPutusan(xs, teks) {
    const semua = I.kata(teks), inti = semua.filter(t => !I.KATA_UMUM.has(t)), cari = inti.length ? inti : semua;
    return !cari.length ? xs : xs.filter(r => { const k = I.kataPutusan(r); return cari.every(t => k.some(x => /^\d+$/.test(t) ? x === t : x.startsWith(t))); });
  }
  const angka = x => parseInt(x, 10) || 0, tahunAkhir = r => angka((String(r.tahun).match(/\d{4}/g) || []).pop());
  const URUT = ['UU', 'PP', 'Perpres', 'Perppu', 'UUD', 'Peraturan MK'];
  const terbaru = (a, b) => tahunAkhir(b) - tahunAkhir(a) || (URUT.indexOf(I.rbJenis(a)) + 99) % 99 - (URUT.indexOf(I.rbJenis(b)) + 99) % 99 || angka(b.nomor) - angka(a.nomor);
  const NAMA_J = { UUD: 'UUD 1945' };
  // Status selalu ditulis di daftar ini, supaya peraturan yang sudah dicabut langsung terlihat.
  function status(r) {
    if (r.jenis_dokumen) return '<em>' + esc(r.hasil || '') + '</em>';
    const k = I.rbKelas(r.status), t = k === 'dicabut' ? ['cabut', 'Dicabut'] : k === 'pengubah' ? ['ubah', 'Pengubah'] : /perubahan|diubah/i.test(r.status) ? ['ubah', 'Berlaku, diubah'] : /sebagian/i.test(r.status) ? ['ubah', 'Sebagian dicabut'] : ['ok', 'Berlaku'];
    return '<em class="tx-' + t[0] + '" title="' + esc(r.status) + '">' + t[1] + '</em>';
  }
  const namaReg = r => r.nomor ? I.nomorPendek(r) : r.singkatan;
  const ketReg = r => r.judul + (r.singkatan && r.nomor && r.singkatan !== r.judul && r.singkatan !== I.nomorPendek(r) ? ' (' + r.singkatan + ')' : '');
  const barisPeraturan = toks => r => baris(I.terpasang(r.slug) ? link(r.slug, I.letak(r.slug)) : '#rincian/' + r.slug, { html: I.rbHi(namaReg(r), toks) }, { html: I.rbHi(ketReg(r), toks) }, status(r));
  const barisMk = r => baris(I.terpasang(r.slug) ? link(r.slug, I.letak(r.slug)) : '#putusan-mk/' + r.slug, 'Putusan MK ' + r.nomor, [I.judulMk(r), r.tanggal].filter(Boolean).join(', '), status(r));

  /* PDF milik pengguna. Memilih berkas membuka formulir keterangannya; beberapa berkas diisi bergiliran. */
  const jenisDok = d => /^putusan/i.test(d.jenis) ? 'putusan' : d.jenis || 'Lainnya';
  const pensil = '<svg class="ik" width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19z"/></svg>';
  const barisDok = (d, q) => { const toks = I.rbNorm(q).split(/[\s/]+/).filter(Boolean); return '<li class="lb"><button type="button" data-dok="' + d.id + '" title="Buka PDF"><span><b>' + I.rbHi(I.namaDok(d), toks) + '</b><i>' + I.rbHi(I.ketDok(d), toks) + '</i></span><em>PDF milikmu</em></button><button type="button" class="ab" data-ubah-dok="' + d.id + '" title="Ubah atau hapus" aria-label="Ubah atau hapus ' + esc(I.namaDok(d)) + '">' + pensil + '</button></li>'; };
  // F: formulir yang sedang terbuka. antre = berkas yang belum disimpan, id = dokumen yang sedang diubah.
  let F = null;
  const bukaForm = f => { F = f; ulang(f ? '[name=jenis]' : '[data-cari]'); };
  const berikut = (antre, dari) => bukaForm(antre.length ? { antre, dari, v: {} } : null);
  // Semua isian teks bebas dan boleh kosong, untuk peraturan maupun putusan.
  const ISIAN = [['jenis', 'Jenis', 'Misalnya Peraturan Menteri atau Putusan', 200], ['nomor', 'Nomor', '', 200], ['tahun', 'Tahun', '', 50], ['nama', 'Nama', '', 500], ['tentang', 'Tentang', '', 1000],
    ['singkatan', 'Singkatan', '', 200], ['lembaran', 'Lembaran atau berita negara/daerah', 'Misalnya LN 2021 No. 45', 500], ['tautan', 'Tautan asal', 'https://', 2000]];
  function formulir() {
    if (!F) return '';
    return '<form class="dk" data-form-dok><h2>' + (F.id ? 'Ubah keterangan' : 'Tambah PDF') + (F.dari > 1 ? ' <small>' + (F.dari - F.antre.length + 1) + ' dari ' + F.dari + '</small>' : '') + '</h2><p class="ks">' + esc(F.id ? F.berkas : F.antre[0].name) + '</p>'
      + '<div class="dk-b">' + ISIAN.map(([n, t, ph, maks]) => '<label class="f-' + n + '">' + t + '<input name="' + n + '" value="' + esc(F.v[n] || '') + '" placeholder="' + ph + '" maxlength="' + maks + '" autocomplete="off" spellcheck="false"></label>').join('') + '</div>'
      + '<div class="dk-t"><button class="ai-go">Simpan</button><button type="button" class="tb" data-batal>' + (F.antre && F.antre.length > 1 ? 'Lewati' : 'Batal') + '</button>' + (F.id ? '<button type="button" class="tb" data-hapus-dok>Hapus PDF</button>' : '') + '<small>Semua boleh dikosongkan. Hanya disimpan di komputer ini.</small></div></form>';
  }
  async function simpanForm(f) {
    const w = F, v = Object.fromEntries(ISIAN.map(([n]) => [n, f.elements[n].value.trim()]));
    if (w.sibuk) return; w.sibuk = true; w.v = v;
    const ok = w.id ? await I.gantiDok(w.id, v) : await I.tambahDok(w.antre[0], v); w.sibuk = false;
    if (!ok || F !== w) return;
    if (w.id) bukaForm(null); else berikut(w.antre.slice(1), w.dari);
  }

  /* ---------- Tiap halaman: susun() membuat kepala dan kotak carinya, isi() daftarnya ---------- */
  const HAL = {
    terakhir: { isi() { const xs = I.terakhir(); return kepala('Terakhir dibaca', 'Tersimpan di komputer ini saja. Riwayatnya bisa dihapus di <a href="#setelan/data">Setelan</a>.') + daftar(xs, r => baris(link(r.slug, I.letak(r.slug)), r.jenis_dokumen ? r.singkatan : r.judul, I.ketBaca(r), I.stBaca(r)), 40, '<b>Belum ada yang dibaca.</b><p>Peraturan dan putusan yang kamu buka akan muncul di sini.</p>'); } },
    favorit: { isi() { const xs = I.favorit(); return kepala('Favorit', 'Pasal dan putusan yang kamu beri bintang.') + daftar(xs, f => baris(link(f.s, f.p), f.n, f.k, '', '<button type="button" class="ab fv" data-lepas="' + esc(f.s) + ' ' + esc(f.p) + '" aria-pressed="true" title="Hapus dari favorit" aria-label="Hapus ' + esc(f.n) + ' dari favorit">' + I.ikn('bintang', 17) + '</button>'), 500, '<b>Belum ada favorit.</b><p>Saat membaca, tekan bintang di samping nomor pasal. Untuk putusan, pakai menu ⋯ di atas bacaan.</p>'); } },
    beranda: {
      susun(s) {
        const xs = [...I.daftar(), ...I.putusan(), ...I.dokumen()];
        return kepala('Perpustakaanku', 'Peraturan dan putusan yang sudah ada di komputer ini, bisa dibaca tanpa internet.') + '<div class="lm-b">' + kotakCari('Cari di perpustakaanku', s.q) + pilih('tahun', 'Semua tahun', tahunDari(xs), s.tahun)
          + '<label class="lm-t" title="Tambah PDF sendiri"><svg class="ik" width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><input type="file" data-pdf accept="application/pdf,.pdf" multiple aria-label="Tambah PDF sendiri"></label></div>' + formulir() + '<div data-isi></div>';
      },
      isi(s) {
        const rg = cariReg(I.daftar().filter(r => cocokTahun(r, s.tahun)), s.q), pt = cariPutusan(I.putusan().filter(r => cocokTahun(r, s.tahun)), s.q).sort((a, b) => I.tanggalAngka(b) - I.tanggalAngka(a));
        const jn = jenisAda(rg[0]), kl = new Map(), dk = I.cariDok(s.q).filter(d => cocokTahun(d, s.tahun));
        if (pt.length) jn.push(['putusan', 'Putusan', pt.length]);
        for (const d of dk) { const j = jenisDok(d), sm = t => String(t).toLowerCase() === j.toLowerCase(), x = jn.find(y => sm(y[0]) || sm(y[1])); if (x) x[2]++; else jn.push([j, j === 'putusan' ? 'Putusan' : j, 1]); kl.set(d, x ? x[0] : j); }
        if (s.jenis && !jn.some(x => x[0] === s.jenis)) s.jenis = '';
        const reg = s.jenis === 'putusan' ? [] : rg[0].filter(r => !s.jenis || I.rbJenis(r) === s.jenis), xs = [...dk.filter(d => !s.jenis || kl.get(d) === s.jenis), ...(s.q ? reg : reg.slice().sort(terbaru)), ...(!s.jenis || s.jenis === 'putusan' ? pt : [])];
        if (!I.daftar().length && !I.putusan().length && !I.dokumen().length) { const semua = [...I.katalog().peraturan, ...I.katalog().putusan]; return '<div class="lm-k"><b>Perpustakaanmu masih kosong.</b><p>Pilih menurut jenis, tahun, atau topik, atau unduh semuanya sekaligus. Perlu internet sekali, sesudah itu semuanya bisa dibaca tanpa internet. PDF milikmu sendiri bisa ditambahkan dengan tombol +.</p><p><a class="ai-go" href="#paket">Pilih peraturan</a> <button type="button" class="tb" data-unduh="' + esc(semua.map(r => r.slug).join(' ')) + '">Unduh semua (' + I.uk(semua.reduce((n, r) => n + r.ukuran, 0)) + ')</button></p></div>'; }
        const g = barisPeraturan(rg[1]); return chip('jenis', s.jenis, [['', 'Semua', rg[0].length + pt.length + dk.length], ...jn]) + daftar(xs, r => r.berkas && r.id ? barisDok(r, s.q) : r.jenis_dokumen ? barisMk(r) : g(r), s.n, kosongCari);
      }
    },
    peraturan: {
      susun(s) { const xs = I.katalog().peraturan; return kepala('Peraturan', xs.length.toLocaleString('id-ID') + ' peraturan di database HukumApa. <a href="#direktori">Cari di direktori semua peraturan pusat</a>') + '<div class="lm-b">' + kotakCari('Cari judul, nomor, atau singkatan', s.q) + pilih('tahun', 'Semua tahun', tahunDari(xs), s.tahun) + '</div><div data-isi></div>'; },
      isi(s) {
        const [rs, toks] = cariReg(I.katalog().peraturan.filter(r => cocokTahun(r, s.tahun)), s.q), jn = jenisAda(rs);
        if (s.jenis && !jn.some(x => x[0] === s.jenis)) s.jenis = '';
        const xs = rs.filter(r => !s.jenis || I.rbJenis(r) === s.jenis);
        return chip('jenis', s.jenis, [['', 'Semua', rs.length], ...jn]) + daftar(s.q ? xs : xs.slice().sort(terbaru), barisPeraturan(toks), s.n, I.katalog().peraturan.length ? kosongCari : '<b>Katalog belum ada.</b><p>Sambungkan internet, lalu buka lagi aplikasinya.</p>');
      }
    },
    'putusan-mk': {
      susun(s) { const xs = I.putusanMk(); return kepala('Putusan MK', xs.length.toLocaleString('id-ID') + ' putusan pengujian undang-undang. Putusan lain bisa dicari di <a href="https://www.mkri.id/perkara/persidangan/putusan">situs MK ↗</a>') + '<div class="lm-b">' + kotakCari('Cari nomor putusan atau undang-undang yang diuji', s.q) + pilih('tahun', 'Semua tahun', tahunDari(xs), s.tahun) + '</div><div data-isi></div>'; },
      isi(s) {
        const ada = cariPutusan(I.putusanMk().filter(r => cocokTahun(r, s.tahun)), s.q), n = new Map(); for (const r of ada) n.set(r.hasil, (n.get(r.hasil) || 0) + 1);
        if (s.jenis && !n.has(s.jenis)) s.jenis = '';
        const xs = ada.filter(r => !s.jenis || r.hasil === s.jenis).sort((a, b) => I.tanggalAngka(b) - I.tanggalAngka(a));
        return chip('jenis', s.jenis, [['', 'Semua', ada.length], ...[...n].sort((a, b) => b[1] - a[1]).map(([h, k]) => [h, h, k])]) + daftar(xs, barisMk, s.n, I.putusanMk().length ? kosongCari : '<b>Belum ada putusan.</b><p>Sambungkan internet, lalu buka lagi aplikasinya.</p>');
      }
    },
    'putusan-pengadilan': {
      susun(s) {
        const xs = I.putusanPn(), nilai = k => [...new Set(xs.map(r => r[k]).filter(Boolean))].sort();
        return kepala('Putusan Pengadilan', 'Yurisprudensi dan putusan penting.') + kotakCari('Cari nomor perkara, pokok perkara, atau pasal', s.q)
          + '<div class="lm-f">' + pilih('pengadilan', 'Semua pengadilan', nilai('pengadilan'), s.pengadilan) + pilih('tingkat', 'Semua tingkat', nilai('tingkat'), s.tingkat) + pilih('perkara', 'Semua jenis perkara', nilai('perkara'), s.perkara) + pilih('tahun', 'Semua tahun', tahunDari(xs), s.tahun) + pilih('hasil', 'Filter lain', nilai('hasil'), s.hasil) + '</div><div data-isi></div>';
      },
      isi(s) {
        const xs = I.putusanPn(), q = s.q.trim();
        const ada = cariPutusan(xs.filter(r => cocokTahun(r, s.tahun) && ['pengadilan', 'tingkat', 'perkara', 'hasil'].every(k => !s[k] || r[k] === s[k])), q);
        return daftar(ada, r => baris(I.terpasang(r.slug) ? link(r.slug) : '#' + r.slug, r.nomor, [r.pengadilan, r.perkara, r.tanggal, r.pokok || r.judul].filter(Boolean).join(', '), status(r)), s.n,
          xs.length ? kosongCari : '<b>Belum ada putusan pengadilan di HukumApa.</b><p>Isinya sedang disiapkan. Sementara ini, ' + (q ? 'lanjutkan mencari “' + esc(q) + '” di ' : 'cari di ') + '<a href="https://putusan3.mahkamahagung.go.id/' + (q ? 'search.html?q=' + encodeURIComponent(q) : '') + '">Direktori Putusan Mahkamah Agung ↗</a>.</p>');
      }
    },
    perda: {
      susun(s) {
        if (!PETA) { muatPeta(); return kepala('Peraturan Daerah', 'Memuat peta…'); }
        const pv = PETA.prov.isi, p = pv.find(x => x[0] === s.prov), kb = p ? PETA.kab[p[0]].isi : [], k = kb.find(x => x[0] === s.kab), g = p ? PETA.kab[p[0]] : PETA.prov;
        const nama = x => x[1], mata = '<button type="button" class="mt1" data-mata aria-pressed="' + !!s.tutup + '" title="' + (s.tutup ? 'Tampilkan peta' : 'Sembunyikan peta') + '" aria-label="' + (s.tutup ? 'Tampilkan peta' : 'Sembunyikan peta') + '"><svg class="ik" width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">' + MATA + (s.tutup ? '<path d="M4 4l16 16"/>' : '') + '</svg></button>';
        const peta = s.tutup ? '<div class="pt-t">' + mata + '</div>' : '<div class="pt1"><div class="pt-a">' + (p ? '<button type="button" class="mt1 tk" data-indo>‹ Indonesia</button><b id="ptNama">' + esc(k ? nama(k) + ' dipilih' : nama(p)) + '</b>' : '<b id="ptNama"></b>') + '<span></span>' + mata + '</div>'
          + '<svg viewBox="0 0 ' + (+g.w || 0) + ' ' + (+g.h || 0) + '" role="group" aria-label="' + (p ? 'Peta kabupaten dan kota di ' + esc(nama(p)) : 'Peta provinsi') + '">' + g.isi.map(x => '<path d="' + esc(x[2]) + '" data-w="' + esc(x[0]) + '" tabindex="0" role="button" aria-label="' + esc(x[1]) + '"' + (x[0] === s.kab ? ' class="on"' : '') + '><title>' + esc(x[1]) + '</title></path>').join('') + '</svg><small>Batas wilayah: BPS (2020) lewat HDX, CC BY 3.0 IGO. Digambar sederhana, bukan acuan batas resmi.</small></div>';
        return kepala('Peraturan Daerah', p ? esc(nama(p)) + '. Klik kabupaten atau kota untuk menyaring perda.' : s.tutup ? 'Pilih wilayah lewat filter.' : 'Pilih provinsi di peta atau lewat filter.') + kotakCari('Cari judul, nomor, atau isi perda', s.q) + peta
          + '<div class="lm-f">' + pilih('prov', 'Semua provinsi', pv.map(x => [x[0], x[1]]).sort((a, b) => a[1].localeCompare(b[1], 'id')), s.prov) + pilih('kab', 'Semua kabupaten/kota', kb.map(x => [x[0], x[1]]).sort((a, b) => a[1].localeCompare(b[1], 'id')), s.kab) + pilih('tema', 'Semua tema', [], '') + pilih('tahun', 'Semua tahun', tahunDari(semuaPerda()), s.tahun) + pilih('lain', 'Filter lain', [], '') + '</div><div data-isi></div>';
      },
      isi(s) {
        if (!PETA) return '';
        const p = PETA.prov.isi.find(x => x[0] === s.prov), k = p && PETA.kab[p[0]].isi.find(x => x[0] === s.kab), w = k ? k[1] : p ? 'Provinsi ' + p[1] : '';
        const q = s.q.trim().toLowerCase(), xs = semuaPerda().filter(r => cocokTahun(r, s.tahun) && (k ? r.wilayah === k[0] : !p || r.wilayah.split('.')[0] === p[0])
          && q.split(/\s+/).every(t => [r.sebutan, r.singkatan, r.judul].join(' ').toLowerCase().includes(t)))
          .sort((a, b) => b.tahun - a.tahun || a.daerah.localeCompare(b.daerah, 'id') || a.nomor - b.nomor);
        return daftar(xs, r => baris(I.terpasang(r.slug) ? link(r.slug, I.letak(r.slug)) : '#rincian/' + r.slug, r.sebutan, r.judul, status(r)), s.n,
          '<b>Belum ada perda' + (w ? ' ' + esc(w) : '') + (q ? ' yang cocok' : '') + ' di HukumApa.</b><p>Cari di <a href="https://peraturan.go.id/perda">peraturan.go.id ↗</a>.</p>');
      }
    }
  };
  const semuaPerda = () => I.katalog().peraturan.filter(r => r.jenis === 'Peraturan Daerah' && r.wilayah);
  function jenisAda(xs) {
    const n = new Map(); for (const r of xs) n.set(I.rbJenis(r), (n.get(I.rbJenis(r)) || 0) + 1);
    return [...n].sort((a, b) => (URUT.indexOf(a[0]) + 99) % 99 - (URUT.indexOf(b[0]) + 99) % 99).map(([j, k]) => [j, NAMA_J[j] || j, k]);
  }

  /* Peta 38 provinsi dan 514 kabupaten/kota: data/peta.json (alat/susun_peta.py). */
  let PETA = null, petaJalan = null;
  function muatPeta() { petaJalan = petaJalan || fetch('data/peta.json').then(r => r.json()).then(d => { PETA = d; if (kini === 'perda') gambar(kini); }).catch(() => { petaJalan = null; }); }

  let kini = '', bagian = '';
  function gambar(nama, sub = '') {
    const pindah = nama !== kini || sub !== bagian; kini = nama; bagian = sub;
    if (nama === 'forum' || nama === 'opini') { window.KOMUNITAS.gambar(nama, sub, I); return; }
    const h = HAL[nama], s = st(nama), f = document.activeElement;
    if (!h) return;
    // Selama pengguna mengetik di halaman yang sama, kotak carinya tidak dibuat ulang.
    if (pindah) F = null;
    if (pindah || !(F || f && el.contains(f) && f.matches('[data-cari]'))) el.innerHTML = h.susun ? h.susun(s) : h.isi(s);
    isi();
  }
  function isi() { const w = el.querySelector('[data-isi]'); if (w) w.innerHTML = HAL[kini].isi(st(kini)); }
  const milikku = () => HAL[kini] && !el.hidden;
  let t;
  el.addEventListener('input', e => { if (!milikku() || !e.target.matches('[data-cari]')) return; clearTimeout(t); t = setTimeout(() => { const s = st(kini); s.q = e.target.value; s.n = LANGKAH; isi(); }, 130); });
  el.addEventListener('keydown', e => {
    if (!milikku()) return;
    if (e.key === 'Escape' && e.target.matches('[data-cari]') && e.target.value) { e.preventDefault(); e.target.value = st(kini).q = ''; isi(); }
    else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-w]')) { e.preventDefault(); wilayah(e.target.dataset.w); }
  });
  el.addEventListener('submit', e => { if (!e.target.matches('[data-form-dok]')) return; e.preventDefault(); simpanForm(e.target); });
  el.addEventListener('change', e => {
    if (milikku() && e.target.matches('[data-pdf]')) { const xs = [...e.target.files]; if (xs.length) berikut(xs, xs.length); return; }
    if (!milikku() || !e.target.matches('[data-s]')) return;
    const s = st(kini), k = e.target.dataset.s; s[k] = e.target.value; s.n = LANGKAH; if (k === 'prov') s.kab = '';
    if (kini === 'perda') ulang('[data-s="' + k + '"]'); else { e.target.parentElement.classList.toggle('on', !!s[k]); isi(); }
  });
  function ulang(fokus) { el.innerHTML = HAL[kini].susun(st(kini)); isi(); const b = fokus && el.querySelector(fokus); if (b) b.focus({ preventScroll: true }); }
  function wilayah(kode) { const s = st('perda'); if (!s.prov) { s.prov = kode; s.kab = ''; ulang('[data-indo]'); } else { s.kab = s.kab === kode ? '' : kode; ulang('[data-w="' + kode + '"]'); } }
  el.addEventListener('pointerover', e => { const w = e.target.closest && e.target.closest('[data-w]'), n = I.$('ptNama'); if (w && n && !st('perda').kab) n.textContent = w.getAttribute('aria-label'); });
  el.addEventListener('click', e => {
    if (!milikku()) return;
    const s = st(kini), b = e.target.closest('button,[data-w]'); if (!b) return;
    if (b.dataset.w) wilayah(b.dataset.w);
    else if (b.dataset.j) { s[b.dataset.j] = b.dataset.v; s.n = LANGKAH; isi(); const c = el.querySelector('.cj1[aria-pressed=true]'); if (c) c.focus({ preventScroll: true }); }
    else if ('lagi' in b.dataset) { s.n += LANGKAH * 2; isi(); }
    else if ('ulang' in b.dataset) { S[kini] = null; ulang('[data-cari]'); }
    else if ('indo' in b.dataset) { s.prov = s.kab = ''; ulang('[data-mata]'); }
    else if ('mata' in b.dataset) { s.tutup = !s.tutup; ulang('[data-mata]'); }
    else if (b.dataset.dok) I.bukaDok(b.dataset.dok);
    else if (b.dataset.ubahDok) { const d = I.dokumen().find(x => x.id === +b.dataset.ubahDok); if (d) { bukaForm({ id: d.id, berkas: d.berkas, v: { ...d } }); el.querySelector('.dk').scrollIntoView({ block: 'nearest' }); } }
    else if ('batal' in b.dataset) { if (F && F.antre) berikut(F.antre.slice(1), F.dari); else bukaForm(null); }
    else if ('hapusDok' in b.dataset) { if (!b.dataset.yakin) { b.dataset.yakin = 1; b.textContent = 'Tekan lagi untuk menghapus'; setTimeout(() => { if (b.isConnected) { delete b.dataset.yakin; b.textContent = 'Hapus PDF'; } }, 4000); } else { const id = F.id; I.hapusDok(id).then(ok => { if (ok) bukaForm(null); }); } }
    else if (b.dataset.lepas !== undefined) { const i = b.dataset.lepas.indexOf(' '); I.ubahFavorit(b.dataset.lepas.slice(0, i), b.dataset.lepas.slice(i + 1)); }
  });
  return { gambar };
};
